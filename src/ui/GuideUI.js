// V360：新手引導對話框＋「下一步」提示列＋介面高亮。畫面全是 DOM，狀態全在 logic/guide.js、logic/advisor.js。
//   大對話框（#guide-dialog）：引路人頭像、步驟標題、文案、進度條、金色主按鈕（帶我去＝自動巡路／知道了）、略過
//   提示列（#guide-chip）：引導收合後或引導結束後，一行顯示「下一步」；點擊前往；▾ 可看其他建議、重看引導、縮成 💡
//   高亮圈（#guide-ring）：圈住要按的介面按鈕
//   主城內的光圈與路線由 TownScene 的 GuideBeacon 負責（host.getTownScene().guideShow／guideWalkTo）
import { ensureGuide, advanceGuide, currentGuide, ackGuide, skipStep, skipAllGuide, restartGuide, setGuideCollapsed, guideActive } from '../logic/guide.js?v=400';
import { computeAdvice } from '../logic/advisor.js?v=400';
import { loginStatus } from '../logic/loginReward.js?v=400';
import { GUIDE_PERSONA, GUIDE_STEP_BY_ID } from '../data/guideSteps.js?v=400';

const CSS = `
#guide-dialog{position:fixed;left:50%;bottom:204px;transform:translateX(-50%);z-index:8600;width:min(800px,94vw);display:flex;gap:0;pointer-events:auto;
  background:linear-gradient(180deg,rgba(32,22,8,.97),rgba(14,11,16,.98));border:2px solid #fbbf24;border-radius:16px;box-shadow:0 0 0 3px rgba(0,0,0,.55),0 10px 40px rgba(0,0,0,.7),0 0 34px rgba(251,191,36,.35);
  animation:gdIn .35s ease-out;font-family:'Noto Sans TC',sans-serif;color:#f1e6cf;}
#guide-dialog.hidden{display:none;}
#guide-dialog.compact{bottom:auto;top:12px;width:auto;max-width:min(940px,95vw);border-radius:999px;animation:none;}
#guide-dialog .gd-compact{display:flex;align-items:center;gap:10px;padding:7px 12px 7px 14px;flex-wrap:nowrap;}
#guide-dialog .gd-ctitle{font-size:15px;color:#fde047;white-space:nowrap;}
#guide-dialog .gd-chint{font-size:13.5px;color:#f5ecd9;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:400px;}
#guide-dialog .gd-compact .gd-prog{margin:0;min-width:120px;}
#guide-dialog .gd-compact .gd-sec{padding:4px 12px;font-size:12px;border-radius:999px;}
@keyframes gdIn{from{opacity:0;transform:translate(-50%,24px);}to{opacity:1;transform:translate(-50%,0);}}
#guide-dialog .gd-portrait{flex:0 0 132px;border-right:1px solid rgba(251,191,36,.25);background:radial-gradient(circle at 50% 70%,rgba(251,191,36,.2),transparent 70%);display:flex;align-items:flex-end;justify-content:center;border-radius:14px 0 0 14px;overflow:hidden;position:relative;}
#guide-dialog .gd-portrait .pic{width:100%;height:170px;background-repeat:no-repeat;background-position:center bottom;image-rendering:auto;}
#guide-dialog .gd-portrait .nm{position:absolute;left:0;right:0;bottom:0;text-align:center;font-size:12px;font-weight:800;color:#fde68a;background:rgba(0,0,0,.55);padding:3px 0;}
#guide-dialog .gd-main{flex:1;padding:12px 16px 12px;min-width:0;}
#guide-dialog .gd-head{display:flex;align-items:center;gap:8px;font-size:12px;color:#d6b873;}
#guide-dialog .gd-badge{background:#b45309;color:#fff;border-radius:999px;padding:1px 10px;font-weight:800;letter-spacing:.5px;}
#guide-dialog .gd-sp{flex:1;}
#guide-dialog .gd-x{background:transparent;border:1px solid rgba(251,191,36,.35);color:#fde68a;border-radius:6px;padding:1px 8px;cursor:pointer;font-size:12px;}
#guide-dialog .gd-title{font-size:21px;font-weight:900;color:#fde047;margin:6px 0 6px;text-shadow:0 2px 6px #000;}
#guide-dialog .gd-body{font-size:15.5px;line-height:1.8;color:#f5ecd9;}
#guide-dialog .gd-body p{margin:0 0 4px;}
#guide-dialog .gd-body b{color:#fbbf24;}
#guide-dialog .gd-prog{display:flex;align-items:center;gap:10px;margin-top:8px;}
#guide-dialog .gd-prog .tr{flex:1;height:10px;border-radius:999px;background:#1e1b16;border:1px solid rgba(251,191,36,.35);overflow:hidden;}
#guide-dialog .gd-prog .tr i{display:block;height:100%;background:linear-gradient(90deg,#f59e0b,#fde047);transition:width .3s;}
#guide-dialog .gd-prog span{font-weight:800;color:#fde68a;font-size:14px;min-width:70px;text-align:right;}
#guide-dialog .gd-hint{margin-top:8px;padding:7px 11px;border-radius:9px;background:rgba(251,191,36,.12);border:1px dashed rgba(251,191,36,.55);color:#fde68a;font-size:14px;font-weight:700;}
#guide-dialog .gd-hint.warn{background:rgba(239,68,68,.14);border-color:rgba(248,113,113,.6);color:#fecaca;}
#guide-dialog .gd-btns{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;}
#guide-dialog .gd-btns button{cursor:pointer;border-radius:10px;font-weight:800;font-family:inherit;}
#guide-dialog .gd-primary{padding:11px 26px;font-size:16px;border:1px solid #fde047;background:linear-gradient(180deg,#f59e0b,#b45309);color:#fff;text-shadow:0 1px 3px #000;box-shadow:0 0 18px rgba(251,191,36,.5);animation:gdPulse 1.6s ease-in-out infinite;}
@keyframes gdPulse{50%{box-shadow:0 0 28px rgba(251,191,36,.95);}}
#guide-dialog .gd-sec{padding:8px 14px;font-size:13px;border:1px solid rgba(148,163,184,.5);background:rgba(30,41,59,.7);color:#cbd5e1;}
#guide-dialog .gd-link{padding:6px 8px;font-size:12px;border:none;background:transparent;color:#94a3b8;text-decoration:underline;}
#guide-chip{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:8500;max-width:min(760px,92vw);font-family:'Noto Sans TC',sans-serif;}
#guide-chip.hidden{display:none;}
#guide-chip .gc-bar{display:flex;align-items:center;gap:8px;padding:6px 8px 6px 12px;border-radius:999px;background:linear-gradient(180deg,rgba(40,28,10,.94),rgba(16,13,18,.96));border:1.5px solid #fbbf24;box-shadow:0 4px 18px rgba(0,0,0,.6),0 0 14px rgba(251,191,36,.3);color:#f5ecd9;}
#guide-chip .gc-tag{font-size:11px;font-weight:900;color:#1c1004;background:#fbbf24;border-radius:999px;padding:2px 9px;white-space:nowrap;}
#guide-chip .gc-ico{font-size:18px;}
#guide-chip .gc-txt{font-size:14px;font-weight:800;color:#fde68a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:360px;}
#guide-chip .gc-sub{font-size:12px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px;}
#guide-chip button{cursor:pointer;font-family:inherit;}
#guide-chip .gc-go{padding:5px 14px;border-radius:999px;border:1px solid #fde047;background:linear-gradient(180deg,#f59e0b,#b45309);color:#fff;font-weight:800;font-size:13px;white-space:nowrap;}
#guide-chip .gc-more{padding:4px 9px;border-radius:999px;border:1px solid rgba(251,191,36,.45);background:transparent;color:#fde68a;font-size:12px;}
#guide-chip .gc-menu{margin-top:6px;border-radius:12px;background:rgba(14,11,16,.97);border:1px solid rgba(251,191,36,.5);padding:6px;box-shadow:0 8px 24px rgba(0,0,0,.65);display:flex;flex-direction:column;gap:3px;}
#guide-chip .gc-menu button{display:flex;align-items:center;gap:8px;text-align:left;padding:6px 10px;border-radius:8px;border:1px solid transparent;background:transparent;color:#f5ecd9;font-size:13px;}
#guide-chip .gc-menu button:hover{background:rgba(251,191,36,.14);border-color:rgba(251,191,36,.4);}
#guide-chip .gc-menu small{color:#94a3b8;display:block;}
#guide-chip .gc-menu hr{border:none;border-top:1px solid rgba(251,191,36,.2);margin:3px 0;width:100%;}
#guide-chip .gc-mini{width:38px;height:38px;border-radius:50%;border:2px solid #fbbf24;background:rgba(30,22,8,.95);font-size:20px;position:relative;box-shadow:0 0 14px rgba(251,191,36,.35);}
#guide-chip .gc-mini i{position:absolute;top:-2px;right:-2px;width:11px;height:11px;border-radius:50%;background:#ef4444;border:2px solid #1c1004;}
#guide-ring{position:fixed;z-index:8700;pointer-events:none;border:3px solid #fde047;border-radius:12px;box-shadow:0 0 0 3px rgba(0,0,0,.5),0 0 22px #f59e0b,inset 0 0 14px rgba(251,191,36,.6);animation:gdRing 1.1s ease-in-out infinite;display:none;}
#guide-ring .tag{position:absolute;left:50%;top:100%;transform:translate(-50%,8px);white-space:nowrap;background:#fbbf24;color:#1c1004;font:900 13px 'Noto Sans TC',sans-serif;padding:3px 10px;border-radius:8px;box-shadow:0 2px 8px #000;}
#guide-ring .tag::before{content:'';position:absolute;left:50%;top:-6px;transform:translateX(-50%);border:6px solid transparent;border-top:0;border-bottom-color:#fbbf24;}
#guide-ring.up .tag{top:auto;bottom:100%;transform:translate(-50%,-8px);}
#guide-ring.up .tag::before{top:auto;bottom:-6px;border-bottom:0;border-top:6px solid #fbbf24;border-bottom-color:transparent;}
@keyframes gdRing{50%{transform:scale(1.07);opacity:.75;}}
#guide-toast{position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:8650;background:linear-gradient(180deg,rgba(20,60,30,.96),rgba(10,30,18,.97));border:1.5px solid #4ade80;color:#bbf7d0;font:800 15px 'Noto Sans TC',sans-serif;padding:8px 20px;border-radius:999px;box-shadow:0 6px 22px rgba(0,0,0,.6);pointer-events:none;animation:gdIn .3s ease-out;}
`;

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export class GuideUI {
  /**
   * host：{ getState, getScene():'town'|'battle', getTownScene(), openAch(tab), openDrawer(name), toggleTown(), save(), log(msg,type), sfx() }
   */
  constructor(host) {
    this.host = host;
    this.sig = ''; this.chipSig = '';
    this.menuOpen = false;
    this.mini = false;
    try { this.mini = localStorage.getItem('idle_arpg_advisor_mini') === '1'; } catch { /* 無痕模式 */ }
    this.persona = null;
    this.adviceBeaconUntil = 0;
    this._timer = null;
    this._toastEl = null;
  }

  mount() {
    if (this.dialog) return;
    const st = document.createElement('style'); st.id = 'guide-ui-css'; st.textContent = CSS; document.head.appendChild(st);
    this.dialog = document.createElement('div'); this.dialog.id = 'guide-dialog'; this.dialog.className = 'hidden'; document.body.appendChild(this.dialog);
    this.chip = document.createElement('div'); this.chip.id = 'guide-chip'; this.chip.className = 'hidden'; document.body.appendChild(this.chip);
    this.ring = document.createElement('div'); this.ring.id = 'guide-ring'; this.ring.innerHTML = '<div class="tag"></div>'; document.body.appendChild(this.ring);
    this._loadPersona();
    this._timer = setInterval(() => this.tick(), 400);
    this._ringTimer = setInterval(() => this._placeRing(), 120);
  }

  async _loadPersona() {
    try {
      const j = await (await fetch(`${GUIDE_PERSONA.atlas}.json?v=p2`)).json();
      const f = j.frames[GUIDE_PERSONA.frame]?.frame; const sz = j.meta?.size;
      if (f && sz) this.persona = { f, sz, url: `${GUIDE_PERSONA.atlas}.png?v=p2` };
    } catch { /* 沒有頭像就用符號 */ }
    this.sig = '';
  }

  _portraitHtml() {
    const p = this.persona;
    if (!p) return `<div class="pic" style="display:flex;align-items:center;justify-content:center;font-size:64px;">🧭</div>`;
    const h = 170, s = h / p.f.h;
    return `<div class="pic" style="background-image:url('${p.url}');background-size:${p.sz.w * s}px ${p.sz.h * s}px;background-position:${-p.f.x * s + (132 - p.f.w * s) / 2}px ${-p.f.y * s}px;"></div>`;
  }

  _ctx(st) {
    return { st, scene: this.host.getScene(), login: loginStatus(st, Date.now()), now: Date.now() };
  }

  toast(msg) {
    this._toastEl?.remove();
    const el = document.createElement('div'); el.id = 'guide-toast'; el.textContent = msg; document.body.appendChild(el);
    this._toastEl = el; setTimeout(() => { if (this._toastEl === el) { el.remove(); this._toastEl = null; } }, 2600);
  }

  /** 解析目前步驟的目標：回傳 { kind:'ui', el, label } | { kind:'facility', fn, label, scene } | { kind:'key', label } | null */
  _resolveTarget(step) {
    const ts = this.host.getTownScene?.();
    const inTown = this.host.getScene() === 'town';
    for (const t of step.target || []) {
      if (t.ui) { const el = document.querySelector(t.ui); if (el && el.getClientRects().length && el.offsetWidth > 0) return { kind: 'ui', el, label: t.label || '' }; }
      else if (t.facility) { if (inTown && ts?.guideFind?.(t.facility)) return { kind: 'facility', fn: t.facility, label: t.label || '', scene: ts }; }
      else if (t.key) return { kind: 'key', label: t.label || `按 ${t.key}` };
    }
    return null;
  }

  _ringOn(el, label) {
    this._ringEl = el; this._ringLabel = label;
  }
  _placeRing() {
    const r = this.ring, el = this._ringEl;
    if (!el || !document.contains(el) || !el.getClientRects().length) { r.style.display = 'none'; return; }
    const b = el.getBoundingClientRect();
    if (b.width < 2) { r.style.display = 'none'; return; }
    r.style.display = 'block';
    r.style.left = (b.left - 6) + 'px'; r.style.top = (b.top - 6) + 'px'; r.style.width = (b.width + 12) + 'px'; r.style.height = (b.height + 12) + 'px';
    r.classList.toggle('up', b.top > window.innerHeight * 0.55);
    const tg = r.querySelector('.tag'); if (tg && tg.textContent !== (this._ringLabel || '點這裡')) tg.textContent = this._ringLabel || '點這裡';
  }

  tick() {
    const st = this.host.getState?.();
    if (!st || !st.playStats) {          // 登出／還在登入畫面：全部收起來，不要蓋在歡迎畫面上
      this.dialog?.classList.add('hidden'); this.chip?.classList.add('hidden'); this._ringOn(null); this.sig = ''; this.chipSig = '';
      window.__IDLE_GUIDE_BUSY__ = false;
      return;
    }
    const g = ensureGuide(st);
    const ctx = this._ctx(st);
    const adv = advanceGuide(st, ctx);
    if (adv.completed.length) {
      this.host.sfx?.();
      const last = GUIDE_STEP_BY_ID[adv.completed[adv.completed.length - 1]];
      this.toast(`✓ 完成：${last?.title || ''}`);
      this.host.save?.();
    }
    const cur = currentGuide(st, ctx);
    const ts = this.host.getTownScene?.();
    let target = null;
    if (cur.active && !cur.collapsed) target = cur.mismatch ? { kind: 'key', label: '按 G' } : this._resolveTarget(cur.step);

    // 光圈／路線
    const busyWin = !!document.querySelector('.v294-multi-win, .modal-overlay:not(.hidden)');
    if (target?.kind === 'ui') {
      // 視窗開著時，只保留「視窗裡面」的高亮（例如傳送陣裡的「繼續作戰」）；外面的按鈕（背包鈕…）不再圈
      const inside = !!target.el.closest('.modal-overlay, .v294-multi-win');
      this._ringOn(busyWin && !inside ? null : target.el, target.label ? `點「${target.label}」` : '點這裡'); ts?.guideClear?.();
    }
    else if (target?.kind === 'facility') { this._ringOn(null); target.scene.guideShow(target.fn, target.label); }
    else {
      this._ringOn(null);
      if (Date.now() > this.adviceBeaconUntil && Date.now() > (window.__IDLE_STORY_BEACON__ || 0)) ts?.guideClear?.();
    }

    // 戰鬥中鎖定目標／首領血條出現在頂端中央：提示列往下讓開
    const tf = document.querySelector('#target-frame:not(.hidden)');
    const topPx = tf ? Math.round(tf.getBoundingClientRect().bottom + 8) : 12;
    if (this._topPx !== topPx) { this._topPx = topPx; this.chip.style.top = topPx + 'px'; this.sig = ''; }
    window.__IDLE_GUIDE_BUSY__ = !!(cur.active && !cur.collapsed);
    this._renderDialog(cur, target, st, ctx);
    this._renderChip(cur, st, ctx);
  }

  _renderDialog(cur, target, st, ctx) {
    const d = this.dialog;
    if (!cur.active || cur.collapsed) { if (!d.classList.contains('hidden')) d.classList.add('hidden'); this.sig = ''; return; }
    const s = cur.step;
    // 有視窗（背包、強化、傳送陣…）開著時，大對話框會蓋住要點的按鈕 → 縮成頂端的一行提示
    const compact = s.kind === 'task' && !!document.querySelector('.v294-multi-win, .modal-overlay:not(.hidden)');
    const sig = [s.id, cur.mismatch, cur.progress?.cur, cur.hint, target?.kind, target?.label, !!this.persona, compact].join('|');
    if (sig === this.sig && !d.classList.contains('hidden')) return;
    this.sig = sig;
    d.classList.toggle('compact', compact);
    d.style.top = compact ? (this._topPx || 12) + 'px' : '';
    const isTask = s.kind === 'task';
    if (compact) {
      const hs = [];
      if (s.inHint && !cur.mismatch) hs.push(`👉 ${s.inHint}`);
      else if (cur.mismatch) hs.push(cur.mismatch === 'needTown' ? '先回主城（按 G）' : '先出城（按 G）');
      else if (target?.kind === 'ui') hs.push(`👉 點亮起的「${target.label || '按鈕'}」`);
      else if (target?.kind === 'key') hs.push(`⌨️ ${target.label}`);
      else if (target?.kind === 'facility') hs.push(`📍 走到「${target.label}」`);
      if (cur.hint) hs.push(cur.hint);
      const pg = cur.progress ? `<div class="gd-prog"><div class="tr"><i style="width:${Math.round(cur.progress.cur / cur.progress.goal * 100)}%"></i></div><span>${cur.progress.cur}/${cur.progress.goal}</span></div>` : '';
      d.innerHTML = `<div class="gd-compact"><span class="gd-badge">新手引導 ${cur.index + 1}/${cur.total}</span><b class="gd-ctitle">${esc(s.title)}</b><span class="gd-chint">${esc(hs.join('　'))}</span>${pg}<button type="button" class="gd-sec" data-gd-skip>略過此步</button></div>`;
      d.classList.remove('hidden');
      d.querySelector('[data-gd-skip]')?.addEventListener('click', () => { skipStep(st, this._ctx(st)); this.host.save?.(); this.sig = ''; this.tick(); });
      return;
    }
    const lines = (s.lines || []).map((l) => `<p>${l}</p>`).join('');
    let hint = '';
    if (cur.mismatch === 'needTown') hint = `<div class="gd-hint warn">這一步要在<b>主城</b>做。先回主城（按 <b>G</b>，或按下面的按鈕）。</div>`;
    else if (cur.mismatch === 'needBattle') hint = `<div class="gd-hint warn">這一步要在<b>前線</b>做。先出城（按 <b>G</b>，或按下面的按鈕）。</div>`;
    else if (target?.kind === 'ui') hint = `<div class="gd-hint">👉 點畫面上<b>亮起的「${esc(target.label || '按鈕')}」</b></div>`;
    else if (target?.kind === 'key') hint = `<div class="gd-hint">⌨️ ${esc(target.label)}</div>`;
    else if (target?.kind === 'facility') hint = `<div class="gd-hint">📍 地上的<b>金色光點</b>就是路線，終點是「${esc(target.label)}」</div>`;
    if (cur.hint) hint += `<div class="gd-hint">${esc(cur.hint)}</div>`;
    const prog = cur.progress ? `<div class="gd-prog"><div class="tr"><i style="width:${Math.round(cur.progress.cur / cur.progress.goal * 100)}%"></i></div><span>${cur.progress.cur} / ${cur.progress.goal} ${cur.progress.unit || ''}</span></div>` : '';
    let primary = '';
    if (!isTask) primary = `<button type="button" class="gd-primary" data-gd-ack>${esc(s.ok || '知道了')}</button>`;
    else if (cur.mismatch) primary = `<button type="button" class="gd-primary" data-gd-town>${cur.mismatch === 'needTown' ? '🏰 回主城（G）' : '⚔️ 出城作戰（G）'}</button>`;
    else if (target?.kind === 'facility') primary = `<button type="button" class="gd-primary" data-gd-walk>🧭 ${esc(s.cta || '帶我去')}</button>`;
    const sec = isTask ? `<button type="button" class="gd-sec" data-gd-skip>略過此步</button>` : '';
    d.innerHTML = `<div class="gd-portrait">${this._portraitHtml()}<div class="nm">${esc(GUIDE_PERSONA.name)}</div></div>
      <div class="gd-main">
        <div class="gd-head"><span class="gd-badge">新手引導 ${cur.index + 1}/${cur.total}</span><span>${esc(GUIDE_PERSONA.name)}說</span><span class="gd-sp"></span><button type="button" class="gd-x" data-gd-fold title="先收起來，需要時再看">▾ 收合</button></div>
        <div class="gd-title">${esc(s.title)}</div><div class="gd-body">${lines}</div>${prog}${hint}
        <div class="gd-btns">${primary}${sec}<button type="button" class="gd-link" data-gd-skipall>跳過全部引導</button></div>
      </div>`;
    d.classList.remove('hidden');
    d.querySelector('[data-gd-ack]')?.addEventListener('click', () => this._ack());
    d.querySelector('[data-gd-skip]')?.addEventListener('click', () => { skipStep(st, this._ctx(st)); this.host.save?.(); this.sig = ''; this.tick(); });
    d.querySelector('[data-gd-skipall]')?.addEventListener('click', () => { if (confirm('要跳過全部新手引導嗎？之後可以在上方「下一步」選單重看。')) { skipAllGuide(st); this.host.save?.(); this.sig = ''; this.tick(); } });
    d.querySelector('[data-gd-fold]')?.addEventListener('click', () => { setGuideCollapsed(st, true); this.host.save?.(); this.sig = ''; this.tick(); });
    d.querySelector('[data-gd-town]')?.addEventListener('click', () => this.host.toggleTown?.());
    d.querySelector('[data-gd-walk]')?.addEventListener('click', () => { if (target?.scene?.guideWalkTo(target.fn)) this.host.sfx?.(); });
  }

  _ack() {
    const st = this.host.getState(); const r = ackGuide(st, this._ctx(st));
    if (r.ok) {
      this.host.sfx?.();
      if (r.gave) { this.host.log?.(`🎓 新手引導完成！獲得 ${r.gave.join('、')}`, 'victory'); this.toast('🎓 新手引導完成！獎勵已入帳'); this.host.refresh?.(); }
      this.host.save?.();
    }
    this.sig = ''; this.tick();
  }

  // ===== 下一步提示列 =====
  _renderChip(cur, st, ctx) {
    const el = this.chip;
    const guideOn = cur.active;
    if (guideOn && !cur.collapsed) { el.classList.add('hidden'); this.chipSig = ''; return; }          // 大對話框顯示中就不重複顯示提示列
    const list = computeAdvice(st, { scene: ctx.scene, now: ctx.now });
    const top = list[0];
    const urgent = list.some((a) => a.prio >= 90);
    const sig = [guideOn ? 'g' + cur.index : 'a', this.mini, this.menuOpen, top?.id, top?.text, top?.sub, urgent, list.slice(0, 5).map((a) => a.id).join(',')].join('|');
    if (sig === this.chipSig && !el.classList.contains('hidden')) return;
    this.chipSig = sig;
    el.classList.remove('hidden');
    if (this.mini && !guideOn) {
      el.innerHTML = `<button type="button" class="gc-mini" data-gc-expand title="${esc(top?.text || '下一步')}">💡${urgent ? '<i></i>' : ''}</button>`;
      el.querySelector('[data-gc-expand]').onclick = () => { this.mini = false; try { localStorage.setItem('idle_arpg_advisor_mini', '0'); } catch { /* 無痕 */ } this.chipSig = ''; this.tick(); };
      return;
    }
    let bar;
    if (guideOn) {
      bar = `<span class="gc-tag">新手引導 ${cur.index + 1}/${cur.total}</span><span class="gc-txt">${esc(cur.step.title)}</span><button type="button" class="gc-go" data-gc-unfold>展開</button>`;
    } else {
      bar = `<span class="gc-tag">下一步</span><span class="gc-ico">${top.icon}</span><span class="gc-txt">${esc(top.text)}</span>${top.sub ? `<span class="gc-sub">${esc(top.sub)}</span>` : ''}${top.action ? `<button type="button" class="gc-go" data-gc-go>${esc(this._goLabel(top, ctx))}</button>` : ''}<button type="button" class="gc-more" data-gc-more>${this.menuOpen ? '▴' : '▾'}</button>`;
    }
    let menu = '';
    if (this.menuOpen && !guideOn) {
      menu = `<div class="gc-menu">${list.slice(0, 5).map((a, i) => `<button type="button" data-gc-i="${i}"><span>${a.icon}</span><span>${esc(a.text)}${a.sub ? `<small>${esc(a.sub)}</small>` : ''}</span></button>`).join('')}<hr>
        <button type="button" data-gc-replay><span>📖</span><span>重看新手引導</span></button>
        <button type="button" data-gc-mini><span>💡</span><span>縮成小圖示（可隨時點開）</span></button></div>`;
    }
    el.innerHTML = `<div class="gc-bar">${bar}</div>${menu}`;
    el.querySelector('[data-gc-unfold]')?.addEventListener('click', () => { setGuideCollapsed(st, false); this.host.save?.(); this.sig = ''; this.tick(); });
    el.querySelector('[data-gc-go]')?.addEventListener('click', () => this._doAdvice(top, ctx));
    el.querySelector('[data-gc-more]')?.addEventListener('click', () => { this.menuOpen = !this.menuOpen; this.chipSig = ''; this.tick(); });
    el.querySelectorAll('[data-gc-i]').forEach((b) => b.addEventListener('click', () => { this.menuOpen = false; this._doAdvice(list[Number(b.dataset.gcI)], ctx); }));
    el.querySelector('[data-gc-replay]')?.addEventListener('click', () => { restartGuide(st); this.menuOpen = false; this.host.save?.(); this.sig = ''; this.chipSig = ''; this.tick(); });
    el.querySelector('[data-gc-mini]')?.addEventListener('click', () => { this.mini = true; this.menuOpen = false; try { localStorage.setItem('idle_arpg_advisor_mini', '1'); } catch { /* 無痕 */ } this.chipSig = ''; this.tick(); });
  }

  _goLabel(a, ctx) {
    const act = a.action; if (!act) return '';
    if (act.facility && ctx.scene === 'town') return '🧭 帶我去';
    if (act.type === 'key') return act.label || '前往';
    return '前往';
  }

  /** 執行建議：主城且有設施 → 自動巡路；否則直接開視窗；按鍵類 → 切換場景 */
  _doAdvice(a, ctx) {
    const act = a && a.action; if (!act) return;
    const ts = this.host.getTownScene?.();
    const inTown = ctx.scene === 'town';
    if (act.type === 'achTab') this.host.openAch?.(act.tab);
    else if (act.type === 'key') this.host.toggleTown?.();
    else if ((act.type === 'drawer' || act.type === 'facility') && inTown && (act.facility || act.fn) && ts?.guideFind?.(act.facility || act.fn)) {
      const fn = act.facility || act.fn;
      ts.guideShow(fn, act.label || ''); this.adviceBeaconUntil = Date.now() + 20000;   // 路線留 20 秒
      ts.guideWalkTo(fn);
    } else if (act.type === 'drawer') this.host.openDrawer?.(act.name);
    this.host.sfx?.();
  }

  /** 供測試／外部：強制重畫 */
  refresh() { this.sig = ''; this.chipSig = ''; this.tick(); }
  isGuideActive() { const st = this.host.getState?.(); return guideActive(st); }
}
