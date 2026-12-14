import { TOWN_SPLASHES } from '../../data/towns/splashes.js?v=400';
import { CLASSES } from '../../data/classes.js?v=400';
import { formatNum } from '../../logic/statCalc.js?v=400';

export function openClassModal(ctx, isSwitching = false) {
  const modal = document.getElementById('modal-class');
  const grid = document.getElementById('class-select-grid');
  const closeBtn = document.getElementById('btn-close-class-modal');
  if (closeBtn) closeBtn.style.display = isSwitching ? 'inline-block' : 'none';

  grid.innerHTML = '';
  const st = ctx.getState();
  const cp = st.classProgress || {};
  Object.values(CLASSES).forEach((cls) => {
    const lv = (cls.id === st.classId) ? (st.level || 1) : (cp[cls.id]?.level || 1);
    const isCur = cls.id === st.classId;
    const card = document.createElement('div');
    card.className = `class-card ${isCur ? 'selected' : ''}`;
    card.innerHTML = `
      <img src="${cls.spritePath}" alt="${cls.name}" />
      <div class="class-name" style="color:${cls.color}">${cls.name} <span style="color:#fde68a;font-size:12px;">Lv.${lv}</span></div>
      <div class="class-title">${cls.title}</div>
      <p class="class-desc">${cls.desc}</p>
      <div class="class-skill"><strong>專屬技能：${cls.skill.name}</strong><br>${cls.skill.desc}</div>
      <button class="btn-primary" ${isCur ? 'disabled' : ''}>${isCur ? '目前出戰中' : `切換為 ${cls.name} (Lv.${lv})`}</button>
    `;
    card.querySelector('button').addEventListener('click', () => {
      if (isCur) return;
      modal.classList.add('hidden');
      ctx.handlers.onSelectClass(cls.id);
    });
    grid.appendChild(card);
  });

  if (closeBtn) {
    closeBtn.onclick = () => modal.classList.add('hidden');
  }
  modal.classList.remove('hidden');
}

export function showOfflineModal(ctx, report, onClaim) {
  const modal = document.getElementById('modal-offline');
  const body = document.getElementById('offline-summary');
  const mins = Math.floor(report.elapsedSec / 60);
  const hrs = Math.floor(mins / 60);
  const timeStr = hrs > 0 ? `${hrs} 小時 ${mins % 60} 分鐘` : `${mins} 分鐘`;

  body.innerHTML = `
    <p>你離開了 <strong>${timeStr}</strong>，英雄在 深淵戰場持續自動戰鬥：</p>
    <ul class="offline-list">
      <li>擊殺怪物：<strong>${formatNum(report.kills)} 隻</strong></li>
      <li>獲得金幣：<strong style="color:#facc15">+${formatNum(report.goldEarned)}</strong></li>
      <li>獲得經驗：<strong style="color:#38bdf8">+${formatNum(report.expEarned)}</strong></li>
      <li>📦 離線掉落箱：<strong>${report.itemsFound.length} 件</strong>${(() => { const f = report.itemsFound; const rare = f.filter((i) => ['rare', 'legendary', 'set', 'mythic'].includes(i.rarity)).length; const leg = f.filter((i) => ['legendary', 'set', 'mythic'].includes(i.rarity)).length; return f.length ? `（稀有以上 ${rare} 件、傳奇／套裝 ${leg} 件；符合「撿取過濾」以外的會自動分解）` : ''; })()}</li>
    </ul>
  `;
  document.getElementById('btn-claim-offline').onclick = () => {
    modal.classList.add('hidden');
    onClaim();
  };
  modal.classList.remove('hidden');
}

export function showTownSplash(ctx, chapterIdx = 0) {
  const ov = document.getElementById('town-splash-overlay');
  const card = document.getElementById('town-splash-card');
  const bg = document.getElementById('town-splash-bg');
  const badge = document.getElementById('town-splash-badge');
  const title = document.getElementById('town-splash-title');
  const style = document.getElementById('town-splash-style');
  const quote = document.getElementById('town-splash-quote');
  const tip = document.getElementById('town-splash-tip');
  if (!ov || !card) return;

  const cfg = TOWN_SPLASHES[chapterIdx] || TOWN_SPLASHES[0];
  card.className = `town-splash-card ${cfg.themeClass}`;
  if (bg) bg.style.backgroundImage = `url('${cfg.bgUrl}')`;
  if (badge) badge.textContent = cfg.badge;
  if (title) title.textContent = cfg.title;
  if (style) style.textContent = cfg.styleTag;
  if (quote) quote.textContent = cfg.quote;
  if (tip) tip.textContent = cfg.tip;
  ctx.updateTownSplashProgress(0.08);
  ov.classList.remove('hidden', 'fading');
  return cfg;
}

export function updateTownSplashProgress(ctx, ratio) {
  const fill = document.getElementById('town-splash-progress-fill');
  const txt = document.getElementById('town-splash-progress-text');
  const pct = Math.max(0, Math.min(100, Math.round((ratio || 0) * 100)));
  if (fill) fill.style.width = `${pct}%`;
  if (txt) txt.textContent = pct >= 100 ? '✨ 傳送完成，點擊或即將進入主城...' : `傳送陣共鳴中... ${pct}%`;
}

export function hideTownSplash(ctx) {
  const ov = document.getElementById('town-splash-overlay');
  if (!ov || ov.classList.contains('hidden')) return;
  ov.classList.add('fading');
  setTimeout(() => {
    ov.classList.add('hidden');
    ov.classList.remove('fading');
  }, 380);
}
