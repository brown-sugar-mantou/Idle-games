// v274: 公測專用多人共享主城即時同步引擎（TownMultiplayerSync）
// 移除所有假 AI 冒險者，純粹同步 Firebase 真實線上玩家，附可折疊主城表情喊話條
// V354（人多時找得到自己）：只畫「離我最近」的 40 位、只有最近 12 位顯示名牌（其餘滑鼠移上去才顯示）、近身玩家半透明且不吃點擊、
//   站著不動每 20 秒送一次心跳（不然別人 65 秒後就看不到你）、其他玩家與自己同樣 0.56 倍並依版面遮擋排序、可一鍵隱藏其他玩家、小地圖顯示其他玩家的點
import { publishTownPresence, subscribeTownPresence, getCurrentUser } from '../auth/firebase.js?v=399';
import { getHeroAtlasInfo, isAtlasTextureReady, safeQueueAtlas, waitAtlasReady } from '../combat/HeroAnimRouter.js?v=399';
import { selfMarkerEnabled } from '../town/SelfMarker.js?v=399';
import { MP_MAX_VISIBLE, MP_KEEP_EXTRA, MP_LABEL_NEAR, MP_NEAR_FADE, MP_HEARTBEAT_MS, MP_REMOTE_SCALE, pickNearest, needsPublish, labelUids } from './crowdRules.js?v=399';

const CLASS_META = {
  warrior:  { badge: '⚔️', label: '狂戰士', color: '#f97316' },
  ranger:   { badge: '🏹', label: '遊俠',   color: '#4ade80' },
  mage:     { badge: '🔮', label: '秘法師', color: '#38bdf8' },
  paladin:  { badge: '🛡️', label: '聖殿騎士', color: '#fde047' },
  necro:    { badge: '💀', label: '死靈法師', color: '#c084fc' },
  assassin: { badge: '🗡️', label: '暗影刺客', color: '#f43f5e' },
};

const QUICK_EMOTES = [
  { id: 'wave',  label: '👋 揮手', text: '👋 各位冒險者安安！' },
  { id: 'salute',label: '🫡 致敬', text: '🫡 向守護者致敬！' },
  { id: 'cheer', label: '🎉 慶祝', text: '🎉 剛出暗金神裝啦！' },
  { id: 'rally', label: '⚔️ 集結', text: '⚔️ 準備出城刷圖！' },
  { id: 'party', label: '🔥 求組', text: '🔥 有人要一起挑戰 Boss 嗎？' },
  { id: 'trade', label: '💰 交易', text: '💰 鐵匠鋪強化一波！' },
];

export { MP_MAX_VISIBLE, MP_KEEP_EXTRA, MP_LABEL_NEAR, MP_NEAR_FADE, MP_HEARTBEAT_MS, MP_REMOTE_SCALE, pickNearest, needsPublish, labelUids };

export class TownMultiplayerSync {
  constructor(scene, townData) {
    this.scene = scene;
    this.townData = townData;
    this.remoteActors = new Map();
    this._unsub = null;
    this._lastPubAt = 0;
    this._lastPubX = 0;
    this._lastPubY = 0;
    this._pendingChat = '';
    this._pendingUntil = 0;
    this._onlineCount = 1;
    this._destroyed = false;
    this._heroBubble = null;
    this._heroBubbleTimer = null;
    this._loadingAtlases = false;
    this._players = new Map();      // uid -> 最新一筆資料（全部線上玩家，不只畫出來的）
    this._pending = new Set();      // 正在載入職業圖集、尚未建好的 uid
    this._reselectAt = 0;
    this._rankAt = 0;
    this._labelSet = new Set();
    try { this.hideOthers = localStorage.getItem('town_hide_others') === '1'; } catch { this.hideOthers = false; }
  }

  _ensureClassAtlas(cid, onReady) {
    // 與自己的英雄用同一份圖集（getHeroAtlasInfo：v307 新圖集或舊 v66），動畫由 TownScene.registerHeroAnims 註冊
    const s = this.scene;
    const info = getHeroAtlasInfo(cid);
    const key = info.baseKey;
    const probe = `${s.getHeroFramePrefix?.(cid) || 'wf'}_down_walk_0`;
    if (isAtlasTextureReady(s, key, probe)) { s.registerHeroAnims?.(cid); onReady?.(); return; }
    const done = () => { if (this._destroyed) return; s.registerHeroAnims?.(cid); onReady?.(); };
    if (safeQueueAtlas(s, key, info.basePng, info.baseJson)) {
      s.load.once('complete', () => waitAtlasReady(s, key, done));
      if (!s.load.isLoading()) s.load.start();
    } else {
      waitAtlasReady(s, key, done);
    }
  }

  start() {
    this._mountSocialBar();
    const chIdx = this.townData?.chapterIdx || 0;
    subscribeTownPresence(
      chIdx,
      (players) => {
        if (this._destroyed) return;
        this._syncRemotePlayers(players);
      },
      (reason) => { this._mpError = String(reason || 'error'); this._updateOnlineBadge(); }
    ).then((unsub) => {
      if (this._destroyed) { unsub?.(); return; }
      this._unsub = unsub;
    });
  }

  _getClassPrefix(cid) {
    const map = { warrior: 'w', ranger: 'r', mage: 'm', paladin: 'p', necro: 'n', assassin: 'a' };
    return map[cid] || 'w';
  }

  _footOff() { return this.scene.layoutCol?.hero?.footOff ?? 24; }

  _depthAt(x, y) {
    const s = this.scene;
    return s.layoutDepth ? s.layoutDepth.depthFor(x, y + this._footOff()) : y;
  }

  /** 建立一位其他玩家；圖集還沒好時先排隊、回傳 null（好了之後自動補建） */
  _createRemoteActor(info) {
    const s = this.scene;
    const cid = info.classId || 'warrior';
    const hInfo = getHeroAtlasInfo(cid);
    const atlasKey = hInfo.baseKey;
    const pfx = s.getHeroFramePrefix?.(cid) || 'wf';
    const first = `${pfx}_down_walk_0`;
    if (!isAtlasTextureReady(s, atlasKey, first)) {
      if (this._pending.has(info.uid)) return null;
      this._pending.add(info.uid);
      this._ensureClassAtlas(cid, () => {
        this._pending.delete(info.uid);
        if (this._destroyed || this.hideOthers || this.remoteActors.has(info.uid)) return;
        const latest = this._players.get(info.uid);
        if (!latest) return;
        const a = this._createRemoteActor(latest);
        if (a) this.remoteActors.set(info.uid, a);
      });
      return null;
    }
    const meta = CLASS_META[cid] || CLASS_META.warrior;
    const cx = info.x || (this.townData.spawn?.x || 2048);
    const cy = info.y || (this.townData.spawn?.y || 1400);

    const depth = this._depthAt(cx, cy);
    const shadow = (s.textures?.exists?.('fx_glow')
      ? s.add.image(cx, cy + 30, 'fx_glow').setTint(0x000000).setScale(0.74, 0.26).setAlpha(0.40)
      : s.add.ellipse(cx, cy + 30, 44, 17, 0x000000, 0.40))
      .setDepth(Math.max(3, depth - 0.2));
    const body = s.add.sprite(cx, cy, atlasKey, first)
      .setScale(MP_REMOTE_SCALE)
      .setDepth(depth)
      .setInteractive({ useHandCursor: true });
    const actor = {
      uid: info.uid, info: { ...info }, body, shadow, label: null, bubble: null, bubbleUntil: 0,
      tx: cx, ty: cy, _lastBubbleText: '', dir: 'down', hover: false, a: 1,
    };
    body.on('pointerdown', () => this._openPlayerPopover(actor.info));
    body.on('pointerover', () => { actor.hover = true; });
    body.on('pointerout', () => { actor.hover = false; });

    // 名牌比自己的小、顏色偏冷（自己的名牌是金黃色）；預設隱藏，只有最近 12 位與滑鼠移上去的才顯示
    actor.label = s.add.text(cx, cy - 54, `${meta.badge} ${info.name} Lv.${info.level}`, {
      fontFamily: '"Noto Sans TC", sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#bfdbfe',
      backgroundColor: 'rgba(15, 20, 30, 0.72)',
      padding: { x: 5, y: 2 },
    }).setOrigin(0.5).setDepth(cy + 120).setVisible(false);
    return actor;
  }

  _destroyAll() {
    for (const a of this.remoteActors.values()) this._destroyActor(a);
    this.remoteActors.clear();
  }

  /** 依「離我最近」決定畫哪些玩家：建立缺的、移除排名掉出（最近 N+8 名）的 */
  _reselect(force = false) {
    const s = this.scene;
    const nowMs = s.time?.now || Date.now();
    if (!force && nowMs - this._reselectAt < 800) return;
    this._reselectAt = nowMs;
    if (this.hideOthers) { if (this.remoteActors.size) this._destroyAll(); return; }
    const hx = s.hero?.x ?? (this.townData.spawn?.x || 2048);
    const hy = s.hero?.y ?? (this.townData.spawn?.y || 1400);
    const ranked = pickNearest([...this._players.values()], hx, hy, MP_MAX_VISIBLE + MP_KEEP_EXTRA);
    const keep = new Set(ranked.map((p) => p.uid));
    for (const [uid, actor] of [...this.remoteActors.entries()]) {
      if (!keep.has(uid)) { this._destroyActor(actor); this.remoteActors.delete(uid); }
    }
    for (const p of ranked.slice(0, MP_MAX_VISIBLE)) {
      if (this.remoteActors.has(p.uid)) continue;
      const a = this._createRemoteActor(p);
      if (a) this.remoteActors.set(p.uid, a);
    }
  }

  /** 訂閱回呼（也給測試直接餵資料）：players = 目前線上的其他玩家（全部，不限 24） */
  _syncRemotePlayers(players) {
    this._players.clear();
    for (const p of players) if (p?.uid) this._players.set(p.uid, p);
    for (const [uid, actor] of [...this.remoteActors.entries()]) {
      const p = this._players.get(uid);
      if (!p) { this._destroyActor(actor); this.remoteActors.delete(uid); continue; }
      actor.info = { ...p };
      actor.tx = p.x;
      actor.ty = p.y;
      const txt = p.chat || p.emote;
      if (txt && txt !== actor._lastBubbleText) {
        actor._lastBubbleText = txt;
        this._showActorBubble(actor, txt, 3800);
      }
    }
    this._onlineCount = 1 + this._players.size;
    this._reselect(true);
    this._updateOnlineBadge();
  }

  setHideOthers(on) {
    this.hideOthers = !!on;
    try { localStorage.setItem('town_hide_others', this.hideOthers ? '1' : '0'); } catch { /* 忽略 */ }
    this._reselect(true);
  }

  /** 小地圖用：離我最近的其他玩家座標（最多 max 個） */
  getMinimapDots(max = 80) {
    const s = this.scene;
    if (!this._players.size || !s.hero) return [];
    return pickNearest([...this._players.values()], s.hero.x, s.hero.y, max).map((p) => ({ x: p.x, y: p.y }));
  }

  /** 英雄頭上氣泡的高度：開著星星標記時要再往上，避免蓋住星星 */
  _bubbleY() { return selfMarkerEnabled() ? 128 : 78; }

  _showActorBubble(actor, text, durationMs = 3600) {
    const s = this.scene;
    if (actor.bubble?.active) actor.bubble.destroy();
    actor.bubble = s.add.text(actor.body.x, actor.body.y - 96, text, {
      fontFamily: '"Noto Sans TC", sans-serif',
      fontSize: '12px',
      color: '#fef3c7',
      backgroundColor: 'rgba(18, 16, 24, 0.88)',
      padding: { x: 8, y: 4 },
    }).setOrigin(0.5).setDepth(2600);
    actor.bubbleUntil = (s.time?.now || 0) + durationMs;
  }

  showHeroBubble(text, durationMs = 3600) {
    const s = this.scene;
    if (!s.hero) return;
    if (this._heroBubble?.active) this._heroBubble.destroy();
    this._heroBubble = s.add.text(s.hero.x, s.hero.y - this._bubbleY(), text, {
      fontFamily: '"Noto Sans TC", sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#fef08a',
      backgroundColor: 'rgba(20, 16, 12, 0.90)',
      padding: { x: 9, y: 4 },
    }).setOrigin(0.5).setDepth(2700);
    if (this._heroBubbleTimer) this._heroBubbleTimer.remove(false);
    this._heroBubbleTimer = s.time.delayedCall(durationMs, () => {
      if (this._heroBubble?.active) this._heroBubble.destroy();
      this._heroBubble = null;
    });
    this._pendingChat = text;
    this._pendingUntil = (s.time?.now || 0) + durationMs;
    this._publishNow(true);
  }

  cheerAllNearby() {
    // 預留公測全城真人祝福回應事件
  }

  _publishNow(force = false) {
    const s = this.scene;
    if (!s.hero || !getCurrentUser?.()?.uid) return;
    const now = s.time?.now || Date.now();
    const moved = Phaser.Math.Distance.Between(s.hero.x, s.hero.y, this._lastPubX, this._lastPubY);
    if (!needsPublish({ now, lastAt: this._lastPubAt, moved, force })) return;
    this._lastPubAt = now;
    this._lastPubX = s.hero.x;
    this._lastPubY = s.hero.y;
    const st = s.callbacks?.getState?.() || window.__IDLE_ARPG_BRIDGE__?.getState?.() || {};
    const stats = s.callbacks?.getStats?.() || {};
    publishTownPresence(this.townData?.chapterIdx || 0, {
      name: st.nickname || st.heroName || '無名冒險者',
      classId: st.classId || 'warrior',
      level: st.level || 1,
      x: s.hero.x,
      y: s.hero.y,
      dir: s.heroDir || 'down',
      moving: moved >= 24,
      chat: now < this._pendingUntil ? this._pendingChat : '',
      power: Math.round((stats.atk || 20) * 10 + (stats.maxHp || 100)),
    }).then((r) => {
      if (r && !r.ok && r.reason && r.reason !== 'guest' && !this._destroyed) { this._mpError = String(r.reason); this._updateOnlineBadge(); }
      else if (r && r.ok && this._mpError) { this._mpError = ''; this._updateOnlineBadge(); }
    }).catch(() => {});
  }

  update(time, delta) {
    if (this._destroyed) return;
    const dt = Math.min(0.05, (delta || 16) / 1000);
    const s = this.scene;

    if (this._heroBubble?.active && s.hero) {
      this._heroBubble.setPosition(s.hero.x, s.hero.y - this._bubbleY());
    }
    this._publishNow(false);
    this._reselect(false);

    const hx = s.hero?.x ?? 0;
    const hy = s.hero?.y ?? 0;
    if (time - this._rankAt > 250) {   // 名牌名單：離我最近的 12 位（每 250ms 重算一次）
      this._rankAt = time;
      this._labelSet = labelUids([...this.remoteActors.values()].map((a) => ({ uid: a.uid, x: a.body.x, y: a.body.y })), hx, hy);
    }

    for (const actor of this.remoteActors.values()) {
      const b = actor.body;
      if (!b?.active) continue;
      const dx = actor.tx - b.x;
      const dy = actor.ty - b.y;
      const dist = Math.hypot(dx, dy);
      const pfx = this._getClassPrefix(actor.info.classId);
      if (dist > 6) {
        const step = Math.min(dist, Math.max(260, dist * 2.5) * dt);   // 差很遠（傳送、卡頓）時加速追上，不要慢慢漂過去
        b.x += (dx / dist) * step;
        b.y += (dy / dist) * step;
        if (b.setFlipX && Math.abs(dx) > 4) b.setFlipX(dx < 0);
        actor.dir = Math.abs(dx) > Math.abs(dy) ? 'right' : (dy < 0 ? 'up' : 'down');
        const animKey = `${pfx}_${actor.dir}_walk`;
        if (b.anims && s.anims.exists(animKey) && b.anims.currentAnim?.key !== animKey) {
          b.play(animKey, true);
        }
      } else if (b.anims) {
        const idleKey = `${pfx}_${actor.dir}_idle`;
        if (s.anims.exists(idleKey)) { if (b.anims.currentAnim?.key !== idleKey || !b.anims.isPlaying) b.play(idleKey, true); }
        else if (b.anims.isPlaying) b.anims.stop();
      }
      const depth = this._depthAt(b.x, b.y);
      b.setDepth(depth);

      // 近身（離英雄 < 96px）：半透明、不吃點擊 → 人擠在一起時看得到自己、也點得到後面的設施與 NPC
      const near = Math.hypot(b.x - hx, b.y - hy) < MP_NEAR_FADE;
      actor.a += ((near ? 0.42 : 1) - actor.a) * Math.min(1, dt * 8);
      b.setAlpha(actor.a);
      if (actor.shadow?.active) {
        actor.shadow
          .setPosition(b.x, b.y + 30)
          .setDepth(Math.max(3, depth - 0.2))
          .setVisible(!!b.visible && !this.hideOthers)
          .setAlpha(0.40 * actor.a);
      }
      if (b.input) b.input.enabled = !near;
      // 名牌：只有最近 12 位與滑鼠移上去的人顯示
      actor.label.setVisible(this._labelSet.has(actor.uid) || actor.hover).setPosition(b.x, b.y - 54).setDepth(b.depth + 120).setAlpha(near ? 0.6 : 1);
      if (actor.bubble?.active) {
        if (time >= actor.bubbleUntil) {
          actor.bubble.destroy();
          actor.bubble = null;
        } else {
          actor.bubble.setPosition(b.x, b.y - 96);
        }
      }
    }
  }

  _openPlayerPopover(info) {
    const old = document.getElementById('v267-player-popover');
    if (old) old.remove();
    const meta = CLASS_META[info.classId] || CLASS_META.warrior;
    const el = document.createElement('div');
    el.id = 'v267-player-popover';
    el.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:9600;min-width:260px;background:linear-gradient(180deg,#1a171c,#0e0c10);border:1.5px solid #b88a44;border-radius:10px;padding:14px 16px;color:#f3e8d2;box-shadow:0 14px 40px rgba(0,0,0,0.8);font-family:"Noto Sans TC",sans-serif;';
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div style="font-size:15px;font-weight:800;color:${meta.color};">${meta.badge} ${info.name}</div>
        <button id="v267-pop-close" style="background:none;border:none;color:#9ca3af;font-size:16px;cursor:pointer;">✕</button>
      </div>
      <div style="font-size:12px;color:#cbd5e1;margin-bottom:10px;line-height:1.6;">
        職業：<b>${meta.label}</b>　｜　等級：<b>Lv.${info.level || 1}</b><br/>
        綜合戰力：<b>${(info.power || 0).toLocaleString()}</b>
      </div>
      <div style="display:flex;gap:8px;">
        <button id="v267-pop-wave" style="flex:1;padding:6px 8px;border-radius:6px;border:1px solid #854d0e;background:#292018;color:#fde68a;cursor:pointer;font-size:12px;">👋 揮手致意</button>
        <button id="v267-pop-party" style="flex:1;padding:6px 8px;border-radius:6px;border:1px solid #1d4ed8;background:#172554;color:#bfdbfe;cursor:pointer;font-size:12px;">⚔️ 邀請集結</button>
      </div>
    `;
    document.body.appendChild(el);
    el.querySelector('#v267-pop-close')?.addEventListener('click', () => el.remove());
    el.querySelector('#v267-pop-wave')?.addEventListener('click', () => {
      this.showHeroBubble(`👋 向 ${info.name} 揮手致意！`);
      el.remove();
    });
    el.querySelector('#v267-pop-party')?.addEventListener('click', () => {
      this.showHeroBubble(`⚔️ 邀請 ${info.name} 一起出城刷圖！`);
      el.remove();
    });
  }

  _mountSocialBar() {
    this._unmountSocialBar();
    const wrap = document.createElement('div');
    wrap.id = 'v267-town-social-bar';
    // 預設收合在左上角頭像下方，絕不遮擋左下聊天室與底部技能列
    wrap.style.cssText = 'position:fixed;left:16px;top:116px;z-index:8400;display:flex;flex-direction:column;gap:6px;font-family:"Noto Sans TC",sans-serif;max-width:300px;';
    wrap.innerHTML = `
      <button id="v274-social-toggle" type="button" style="align-self:flex-start;display:flex;align-items:center;gap:6px;padding:5px 10px;border-radius:8px;border:1px solid rgba(184,138,68,0.55);background:rgba(15,13,18,0.84);color:#fde68a;font-size:11.5px;font-weight:700;cursor:pointer;backdrop-filter:blur(6px);">
        <span id="v267-online-badge">🏰 主城在線：1 人</span>
        <span style="color:#94a3b8;font-size:10px;">▾ 表情/喊話</span>
      </button>
      <div id="v274-social-body" style="display:none;flex-direction:column;gap:6px;background:rgba(15,13,18,0.90);border:1px solid rgba(184,138,68,0.55);border-radius:10px;padding:8px 10px;backdrop-filter:blur(6px);">
        <div style="display:flex;flex-wrap:wrap;gap:4px;">
          ${QUICK_EMOTES.map((e) => `<button type="button" data-emote="${e.id}" style="padding:3px 7px;border-radius:5px;border:1px solid rgba(184,138,68,0.4);background:#221c18;color:#f3e8d2;font-size:11px;cursor:pointer;">${e.label}</button>`).join('')}
        </div>
        <div style="display:flex;gap:5px;">
          <input id="v267-town-chat-input" type="text" maxlength="36" placeholder="輸入主城頭頂氣泡喊話..." style="flex:1;padding:4px 8px;border-radius:5px;border:1px solid #475569;background:#0f172a;color:#f8fafc;font-size:12px;outline:none;" />
          <button id="v267-town-chat-send" type="button" style="padding:4px 10px;border-radius:5px;border:1px solid #b88a44;background:#451a03;color:#fde68a;font-size:12px;font-weight:700;cursor:pointer;">發送</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    const bodyEl = wrap.querySelector('#v274-social-body');
    // 主城左上角社交列：加兩顆圖示開關（隱藏其他玩家、自己頭上的星星標記），狀態存在 localStorage
    {
      const toggleBtn = wrap.querySelector('#v274-social-toggle');
      const row = document.createElement('div');
      row.id = 'v274-social-row';
      row.style.cssText = 'display:flex;gap:6px;align-items:center;';
      toggleBtn.parentNode.insertBefore(row, toggleBtn);
      row.appendChild(toggleBtn);
      const mk = (id, txt, tip, isOn, onClick) => {
        const b = document.createElement('button');
        b.id = id; b.type = 'button'; b.textContent = txt; b.title = tip; b.dataset.tip = tip;
        b.style.cssText = 'width:30px;height:28px;border-radius:8px;border:1px solid rgba(184,138,68,0.55);background:rgba(15,13,18,0.88);color:#fde68a;font-size:14px;cursor:pointer;padding:0;';
        const paint = () => { b.style.opacity = isOn() ? '1' : '0.42'; b.setAttribute('aria-pressed', isOn() ? 'true' : 'false'); };
        paint();
        b.addEventListener('click', () => { onClick(); paint(); });
        row.appendChild(b);
      };
      mk('v274-hide-others', '👥', '顯示／隱藏其他玩家（人多時用）', () => !this.hideOthers, () => this.setHideOthers(!this.hideOthers));
      mk('v274-self-marker', '⭐', '顯示／隱藏自己頭上的星星標記', () => selfMarkerEnabled(), () => this.scene.selfMarker?.setEnabled(!selfMarkerEnabled()));
    }
    wrap.querySelector('#v274-social-toggle')?.addEventListener('click', () => {
      bodyEl.style.display = bodyEl.style.display === 'none' ? 'flex' : 'none';
    });
    wrap.querySelectorAll('button[data-emote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const em = QUICK_EMOTES.find((x) => x.id === btn.dataset.emote);
        if (em) this.showHeroBubble(em.text);
      });
    });
    const sendChat = () => {
      const inp = wrap.querySelector('#v267-town-chat-input');
      const txt = (inp?.value || '').trim();
      if (!txt) return;
      this.showHeroBubble(`💬 ${txt}`);
      inp.value = '';
    };
    wrap.querySelector('#v267-town-chat-send')?.addEventListener('click', sendChat);
    wrap.querySelector('#v267-town-chat-input')?.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') sendChat();
    });
    this._updateOnlineBadge();
  }

  _updateOnlineBadge() {
    const el = document.getElementById('v267-online-badge');
    if (!el) return;
    // V374：把「為什麼看不到別人」直接寫在徽章上（未登入／規則拒絕／同一帳號），並顯示自己的帳號末 4 碼，兩個分頁一樣就是同一個帳號
    const uid = getCurrentUser?.()?.uid || '';
    const tail = uid ? ` ・帳號 …${uid.slice(-4)}` : '';
    if (!uid) { el.textContent = '🏰 未登入：登入帳號後才看得到其他玩家'; el.title = '遊客不會同步位置'; return; }
    if (this._mpError) {
      const denied = /permission|disabled|insufficient/i.test(this._mpError);
      el.textContent = denied ? `⚠️ 多人同步被拒絕${tail}` : `⚠️ 多人同步連線失敗${tail}`;
      el.title = denied ? '多人同步被拒絕：可能是 Firestore 規則沒有開放 town_presence_ch*，或同一個瀏覽器的另一個分頁登入了別的帳號（登入狀態是共用的）。請確認規則已發布，並用不同瀏覽器／無痕視窗各登入一個帳號，然後重新整理。' : String(this._mpError).slice(0, 120);
      return;
    }
    el.textContent = `🏰 主城在線：${this._onlineCount} 人${tail}`;
    el.title = '兩個分頁若帳號末 4 碼相同，代表登入的是同一個帳號（同一個瀏覽器的登入狀態是共用的），彼此看不到。請用不同瀏覽器或無痕視窗。';
  }

  _unmountSocialBar() {
    document.getElementById('v267-town-social-bar')?.remove();
    document.getElementById('v267-player-popover')?.remove();
  }

  _destroyActor(actor) {
    if (!actor) return;
    actor.body?.destroy();
    actor.shadow?.destroy();
    actor.label?.destroy();
    actor.bubble?.destroy();
    actor.body = null;
    actor.shadow = null;
    actor.label = null;
    actor.bubble = null;
  }

  stop() {
    this._unsub?.();
    this._unsub = null;
    if (this._heroBubbleTimer) {
      this._heroBubbleTimer.remove(false);
      this._heroBubbleTimer = null;
    }
    if (this._heroBubble?.active) this._heroBubble.destroy();
    this._heroBubble = null;
    this._destroyAll();
    this._players.clear();
    this._pending.clear();
  }

  destroy() {
    this._destroyed = true;
    this.stop();
    this._unmountSocialBar();
  }
}
