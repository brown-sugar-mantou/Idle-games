import { isNoviceStage } from '../../logic/isekai.js?v=399';
import { CLASSES } from '../../data/classes.js?v=399';
import { identityText, sanitizeEquipped } from '../../logic/cosmetics.js?v=399';
import { COSMETIC_BY_ID } from '../../data/cosmetics.js?v=399';
import { getZoneName, getStageLabel } from '../../data/monsters.js?v=399';
import { formatNum, getExpToNext } from '../../logic/statCalc.js?v=399';

export function updateTopBar(ctx, state, stats) {
  const cls = CLASSES[state.classId] || CLASSES.warrior;
  const avatarEl = document.getElementById('hud-hero-avatar');
  // V394：無職旅人依性別顯示主角頭像；覺醒後回到職業頭像
  const noviceAv = isNoviceStage(state) && (state.isekai?.gender === 'm' || state.isekai?.gender === 'f') ? `./assets/ui/avatar_novice_${state.isekai.gender}.webp?v=399` : null;
  if (avatarEl && (noviceAv || cls.spritePath)) { const want = noviceAv || cls.spritePath; if (avatarEl.getAttribute('src') !== want) avatarEl.src = want; }
  const miniMpBar = document.querySelector('.mini-bar.mp');
  if (miniMpBar) {
    miniMpBar.classList.toggle('warrior', state.classId === 'warrior');
    miniMpBar.classList.toggle('ranger', state.classId === 'ranger');
    miniMpBar.classList.toggle('paladin', state.classId === 'paladin');
    miniMpBar.classList.toggle('necro', state.classId === 'necro');
    miniMpBar.classList.toggle('assassin', state.classId === 'assassin');
  }
  const zoneEl = document.getElementById('minimap-zone-name');
  if (zoneEl) zoneEl.textContent = `${getZoneName(state.stage)}${(state.abyssTier || 0) > 0 ? ` ・ 深淵 T${state.abyssTier}` : ''}`;
  document.getElementById('hud-class-badge').textContent = `${isNoviceStage(state) ? '無職旅人' : cls.name} 等級 ${state.level}`;
  document.getElementById('hud-class-badge').style.borderColor = cls.color;
  // V342：輪迴身份列（稱號・輪迴次數・階級）與名片外框
  const idEl = document.getElementById('hud-identity');
  if (idEl) idEl.textContent = identityText(state);
  const ring = document.querySelector('#hud-top-left .hero-avatar-ring');
  if (ring) {
    const fr = COSMETIC_BY_ID[sanitizeEquipped(state).frame];
    if (fr) { ring.dataset.frame = fr.id; ring.dataset.glow = fr.glow ? '1' : '0'; ring.style.setProperty('--frame-c', fr.css); if (fr.img) { ring.dataset.frameImg = '1'; ring.style.setProperty('--frame-img', `url('${new URL(fr.img, document.baseURI).href}')`);  } else { delete ring.dataset.frameImg; ring.style.removeProperty('--frame-img'); } }
    else { delete ring.dataset.frame; delete ring.dataset.glow; delete ring.dataset.frameImg; ring.style.removeProperty('--frame-c'); ring.style.removeProperty('--frame-img'); }
  }
  document.getElementById('hud-dps').textContent = `秒傷 ${formatNum(stats.dps)}`;
  document.getElementById('hud-gold').textContent = formatNum(state.gold);
  document.getElementById('hud-dust').textContent = formatNum(state.dust);
  document.getElementById('hud-crystals').textContent = formatNum(state.soulCrystals || 0);

  const need = getExpToNext(state.level);
  const expPct = Math.min(100, Math.round((state.exp / need) * 100));
  const fillEl = document.getElementById('diablo-exp-fill');
  const txtEl = document.getElementById('diablo-exp-text');
  if (fillEl) fillEl.style.width = `${expPct}%`;
  if (txtEl) txtEl.textContent = `等級 ${state.level} • 經驗 ${formatNum(state.exp)} / ${formatNum(need)} (${expPct}%)`;

  const sLabel = getStageLabel(state.stage);
  const _stTitle = document.getElementById('hud-stage-title');
  if (_stTitle) _stTitle.textContent = `第 ${sLabel} 關・${getZoneName(state.stage)}${(state.abyssTier || 0) > 0 ? `・T${state.abyssTier}` : ''}`;
  const _wBadge = document.getElementById('hud-wave-badge');
  if (_wBadge) _wBadge.textContent = `難度 ${state.stage} 階${(state.abyssTier || 0) > 0 ? ` ・ 深淵 T${state.abyssTier}` : ''}`;
  const _stNext = document.getElementById('btn-stage-next');
  if (_stNext) _stNext.disabled = state.stage >= 100;
  const _stPrev = document.getElementById('btn-stage-prev');
  if (_stPrev) _stPrev.disabled = state.stage <= 1;

  const spDot = document.getElementById('tree-sp-badge');
  if (spDot) {
    spDot.textContent = state.skillPoints || 0;
    spDot.classList.toggle('hidden', (state.skillPoints || 0) <= 0);
  }

  const mpOrb = document.getElementById('orb-mp');
  const mpLbl = document.getElementById('orb-mp-label');
  if (mpOrb) {
    mpOrb.classList.toggle('orb-warrior', state.classId === 'warrior');
    mpOrb.classList.toggle('orb-ranger', state.classId === 'ranger');
    mpOrb.classList.toggle('orb-paladin', state.classId === 'paladin');
    mpOrb.classList.toggle('orb-necro', state.classId === 'necro');
    mpOrb.classList.toggle('orb-assassin', state.classId === 'assassin');
    mpOrb.title = state.classId === 'warrior' ? '怒氣值' : (state.classId === 'ranger' ? '精力值' : (state.classId === 'paladin' ? '聖能值' : (state.classId === 'necro' ? '魂能值' : (state.classId === 'assassin' ? '影能值' : '魔力值'))));
  }
  if (mpLbl) {
    mpLbl.textContent = state.classId === 'warrior' ? '怒氣' : (state.classId === 'ranger' ? '精力' : (state.classId === 'paladin' ? '聖能' : (state.classId === 'necro' ? '魂能' : (state.classId === 'assassin' ? '影能' : '魔力'))));
  }
  ctx.renderDockSkillSlots(state);
}

export function updateVitals(ctx, { hp, maxHp, mp, maxMp, potions, maxPotions }) {
  const buffWrap = document.getElementById('hud-potion-buffs');
  if (buffWrap && ctx.getState) {
    const b = ctx.getState().potionBuffs || {};
    const nowTs = Date.now();
    const pills = [];
    if ((b.expUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill">🟡 經驗+50% ${Math.ceil((b.expUntil - nowTs)/1000)}s</span>`);
    if ((b.furyUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill fury">🟣 狂暴 ${Math.ceil((b.furyUntil - nowTs)/1000)}s</span>`);
    if ((b.mfUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill mf">🟢 尋寶 ${Math.ceil((b.mfUntil - nowTs)/1000)}s</span>`);
    if ((b.titanUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill titan">🔥 泰坦 ${Math.ceil((b.titanUntil - nowTs)/1000)}s</span>`);
    if ((b.ironUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill iron">🛡️ 鋼鐵 ${Math.ceil((b.ironUntil - nowTs)/1000)}s</span>`);
    if ((b.sageUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill sage">🌟 先知 ${Math.ceil((b.sageUntil - nowTs)/1000)}s</span>`);
    if ((b.tavernUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill tavern">🍖 飽足 ${Math.ceil((b.tavernUntil - nowTs)/1000)}s</span>`);
    if ((b.guardUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill guard">🏰 守備 ${Math.ceil((b.guardUntil - nowTs)/1000)}s</span>`);
    if ((b.beaconUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill beacon">🔥 曙光祝福 ${Math.ceil((b.beaconUntil - nowTs)/1000)}s</span>`);
    if ((b.sporeUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill fury">🍄 孢子狂熱 ${Math.ceil((b.sporeUntil - nowTs)/1000)}s</span>`);
    if ((b.soulUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill">🕯️ 魂火祝福 ${Math.ceil((b.soulUntil - nowTs)/1000)}s</span>`);
    if ((b.lavaUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill beacon">🌋 熔爐狂怒 ${Math.ceil((b.lavaUntil - nowTs)/1000)}s</span>`);
    if ((b.abyssUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill fury">🩸 魔王血契 ${Math.ceil((b.abyssUntil - nowTs)/1000)}s</span>`);
    if ((b.auroraUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill">❄️ 極光祝福 ${Math.ceil((b.auroraUntil - nowTs)/1000)}s</span>`);
    if ((b.emeraldUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill mf">🌿 翠玉生機 ${Math.ceil((b.emeraldUntil - nowTs)/1000)}s</span>`);
    if ((b.stormUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill">⚡ 蒼穹雷霆 ${Math.ceil((b.stormUntil - nowTs)/1000)}s</span>`);
    if ((b.roseUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill beacon">🌹 聖血薔薇 ${Math.ceil((b.roseUntil - nowTs)/1000)}s</span>`);
    if ((b.astralUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill fury">🌌 永恆星辰 ${Math.ceil((b.astralUntil - nowTs)/1000)}s</span>`);
    if ((b.tavernUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill">🍺 酒館飽足 ${Math.ceil((b.tavernUntil - nowTs)/60000)}m</span>`);
    if ((b.guardUntil || 0) > nowTs) pills.push(`<span class="potion-buff-pill mf">🛡️ 衛兵激勵 ${Math.ceil((b.guardUntil - nowTs)/1000)}s</span>`);
    buffWrap.innerHTML = pills.join('');
  }
  const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (mp / Math.max(1, maxMp)) * 100));
  const hpFill = document.getElementById('orb-hp-fill');
  const hpTxt = document.getElementById('orb-hp-text');
  const hpOrb = document.getElementById('orb-hp');
  const mpFill = document.getElementById('orb-mp-fill');
  const mpTxt = document.getElementById('orb-mp-text');
  const potTxt = document.getElementById('potion-count');
  const potBtn = document.getElementById('btn-potion');
  if (hpFill) hpFill.style.height = `${hpPct.toFixed(1)}%`;
  if (hpTxt) hpTxt.textContent = `${formatNum(hp)} / ${formatNum(maxHp)}`;
  if (hpOrb) hpOrb.classList.toggle('low-hp', hpPct > 0 && hpPct < 35);
  if (mpFill) mpFill.style.height = `${mpPct.toFixed(1)}%`;
  if (mpTxt) mpTxt.textContent = `${formatNum(mp)} / ${formatNum(maxMp)}`;
  const mHpFill = document.getElementById('mini-hp-fill');
  const mHpTxt = document.getElementById('mini-hp-text');
  const mMpFill = document.getElementById('mini-mp-fill');
  const mMpTxt = document.getElementById('mini-mp-text');
  if (mHpFill) mHpFill.style.width = `${hpPct.toFixed(1)}%`;
  if (mHpTxt) mHpTxt.textContent = `${formatNum(hp)} / ${formatNum(maxHp)}`;
  if (mMpFill) mMpFill.style.width = `${mpPct.toFixed(1)}%`;
  if (mMpTxt) mMpTxt.textContent = `${formatNum(mp)} / ${formatNum(maxMp)}`;
  if (potTxt) potTxt.textContent = `${potions}`;
  if (potBtn) potBtn.disabled = potions <= 0;
}

export function updateTargetFrameTown(ctx, info) {
  const tf = document.getElementById('target-frame');
  const nameEl = document.getElementById('target-name');
  const stageEl = document.getElementById('target-stage');
  const hpFill = document.getElementById('target-hp-fill');
  const hpText = document.getElementById('target-hp-text');
  if (!tf) return;
  if (!info) {
    tf.classList.add('hidden');
    tf.classList.remove('is-town-npc');
    return;
  }
  tf.classList.remove('hidden', 'is-boss');
  tf.classList.add('is-town-npc');
  if (nameEl) nameEl.textContent = info.title || '主城 NPC';
  if (stageEl) stageEl.textContent = `第 ${(info.chapterIdx ?? 0) + 1} 章・${info.townName || '主城'}`;
  if (hpFill) hpFill.style.width = '100%';
  if (hpText) hpText.textContent = (info.sub || '點擊或按 [F] 互動').replace('[F] ', '');
}

export function updateTargetFrame(ctx, target) {
  const tf0 = document.getElementById('target-frame');
  if (tf0) tf0.classList.remove('is-town-npc');
  const frame = document.getElementById('target-frame');
  if (!frame) return;
  if (!target || target.hp <= 0) {
    frame.classList.add('hidden');
    return;
  }
  frame.classList.remove('hidden');
  frame.classList.toggle('boss', !!target.isBoss);
  const badge = document.getElementById('target-badge');
  const nameEl = document.getElementById('target-name');
  const lvEl = document.getElementById('target-lv');
  const fillEl = document.getElementById('target-hp-fill');
  const txtEl = document.getElementById('target-hp-text');
  if (badge) badge.textContent = target.isBoss ? '💀' : '⚔️';
  if (nameEl) nameEl.textContent = target.name || '深淵怪物';
  if (lvEl) lvEl.textContent = `關卡 ${getStageLabel(target.stage || 1)}`;
  const pct = Math.max(0, Math.min(100, (target.hp / Math.max(1, target.maxHp)) * 100));
  if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
  if (txtEl) txtEl.textContent = `${formatNum(target.hp)} / ${formatNum(target.maxHp)}`;
}

export function updateStageTracker(ctx, { remaining, mapKills = 0, bossEvery = 15, bossEngaged, bossTimeLeft }) {
  const cntEl = document.getElementById('tracker-mob-count');
  const fillEl = document.getElementById('tracker-prog-fill');
  const bossEl = document.getElementById('tracker-boss-line');
  const prog = mapKills % bossEvery;
  if (cntEl) cntEl.textContent = `本批 ${remaining} / 24 隻 (60%基數)・累積 ${mapKills}`;
  const pct = Math.max(0, Math.min(100, (prog / bossEvery) * 100));
  if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
  if (bossEl) {
    if (bossEngaged) {
      bossEl.style.color = '#fb923c';
      bossEl.textContent = `🔥 首領激戰中！（本圖持續刷怪）`;
    } else {
      bossEl.style.color = '#94a3b8';
      bossEl.textContent = `殺完本批自動生成下一批 60% 怪群`;
    }
  }
}

export function applyFloatingLogFilter(ctx) {
  const fl = document.getElementById('floating-log-entries');
  if (!fl) return;
  const f = ctx.activeLogFilter || 'all';
  Array.from(fl.children).forEach((el) => {
    el.classList.toggle('hidden', f !== 'all' && el.dataset.cat !== f);
  });
  fl.scrollTop = fl.scrollHeight;
}

export function addLog(ctx, text, type = 'normal', category = null) {
  const now = new Date();
  const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const line = `[${ts}] ${text}`;
  const cat = category || (
    text.includes('掉落') || text.includes('分解') || text.includes('裝備') || text.includes('強化')
      ? 'loot'
      : (type === 'system' || text.includes('關') || text.includes('技能') || text.includes('職業') ? 'system' : 'combat')
  );

  const container = document.getElementById('log-content');
  if (container) {
    const p = document.createElement('div');
    p.className = `log-entry ${type}`;
    p.textContent = line;
    container.appendChild(p);
    while (container.children.length > 100) container.removeChild(container.firstChild);
    container.scrollTop = container.scrollHeight;
  }

  const fl = document.getElementById('floating-log-entries');
  if (fl) {
    const fp = document.createElement('div');
    fp.className = `log-entry ${type}`;
    fp.dataset.cat = cat;
    fp.textContent = line;
    if (ctx.activeLogFilter && ctx.activeLogFilter !== 'all' && cat !== ctx.activeLogFilter) {
      fp.classList.add('hidden');
    }
    fl.appendChild(fp);
    while (fl.children.length > 80) fl.removeChild(fl.firstChild);
    fl.scrollTop = fl.scrollHeight;
  }
}
