// V340 階段 6.1／6.2：成長面板與每日／每週任務分頁（由 AchievementTowerModal 呼叫）
import { growthReport, fmtDuration } from '../logic/growth.js?v=399';
import { ensureQuests, questProgress, questDone } from '../logic/quests.js?v=399';
import { QUEST_METRIC_LABEL, DAILY_SLOTS, WEEKLY_SLOTS, DAILY_BONUS, WEEKLY_BONUS } from '../data/questPool.js?v=399';
import { renderLoginPanel } from './LoginRewardUI.js?v=399';

const num = (n) => {
  n = Math.round(Number(n) || 0);
  if (Math.abs(n) >= 1e12) return (n / 1e12).toFixed(2) + ' 兆';
  if (Math.abs(n) >= 1e8) return (n / 1e8).toFixed(2) + ' 億';
  if (Math.abs(n) >= 1e4) return (n / 1e4).toFixed(1) + ' 萬';
  return n.toLocaleString('en-US');
};
const sign = (n) => (n > 0 ? `<span style="color:#4ade80">+${num(n)}</span>` : n < 0 ? `<span style="color:#f87171">${num(n)}</span>` : '<span style="color:#94a3b8">0</span>');

const SLOT_BY_ID = {};
for (const g of [...DAILY_SLOTS, ...WEEKLY_SLOTS]) for (const q of g) SLOT_BY_ID[q.id] = q;

function rewardText(r) {
  const p = [];
  if (r.crystals) p.push(`🔮×${r.crystals}`);
  if (r.protectStones) p.push(`🛡️×${r.protectStones}`);
  if (r.dust) p.push(`💎×${r.dust}`);
  if (r.petEssence) p.push(`✨×${r.petEssence}`);
  if (r.runeTier) p.push(`🔶符文(${r.runeTier}階)`);
  return p.join(' ');
}

export function renderGrowthTab(body, st, dps) {
  const rep = growthReport(st, dps);
  const row = (p) => `
    <tr>
      <td style="padding:5px 8px;color:#fde68a;white-space:nowrap;">${p.label}${p.sinceMs ? `<div style="font-size:10px;color:#64748b;">${fmtDuration(p.sinceMs)}</div>` : ''}</td>
      <td style="padding:5px 8px;text-align:right;">${num(p.kills)}</td>
      <td style="padding:5px 8px;text-align:right;">${num(p.boss)}</td>
      <td style="padding:5px 8px;text-align:right;">${num(p.exp)}</td>
      <td style="padding:5px 8px;text-align:right;">${num(p.gold)}</td>
      <td style="padding:5px 8px;text-align:right;">${num(p.rare)}</td>
      <td style="padding:5px 8px;text-align:right;">${num(p.mythic)}</td>
      <td style="padding:5px 8px;text-align:right;">${fmtDuration(p.playMs)}</td>
    </tr>`;
  const cmp = (c) => c.found
    ? `<div style="padding:8px 10px;border:1px solid rgba(100,116,139,0.4);border-radius:8px;background:rgba(15,23,42,0.6);min-width:150px;">
         <div style="color:#fde68a;font-weight:700;">${c.label}（${fmtDuration(c.sinceMs)}前）</div>
         <div style="font-size:12px;margin-top:4px;line-height:1.7;">
           等級 ${c.levelDelta === null ? '<span style="color:#64748b">換過英雄</span>' : sign(c.levelDelta)}<br>
           戰力指標（DPS） ${c.dpsDelta === null ? '<span style="color:#64748b">換過英雄</span>' : sign(c.dpsDelta)}<br>
           經驗 ${sign(c.exp)}　金幣 ${sign(c.gold)}
         </div></div>`
    : `<div style="padding:8px 10px;border:1px dashed rgba(100,116,139,0.4);border-radius:8px;min-width:150px;color:#64748b;font-size:12px;">${c.label}：資料累積中（每小時記錄一次）</div>`;
  body.innerHTML = `
    <div class="set-section" style="margin-bottom:10px;">
      <div style="color:#cbd5e1;font-size:12px;line-height:1.6;">📈 本次遊玩＝這次開啟網頁以來；今日／本週依<b>本地時間</b>換日（週一換週）。數字為帳號合計（所有英雄）。</div>
    </div>
    <div style="overflow-x:auto;">
      <table style="width:100%;border-collapse:collapse;font-size:12.5px;color:#e2e8f0;">
        <thead><tr style="color:#94a3b8;border-bottom:1px solid rgba(100,116,139,0.4);">
          <th style="padding:5px 8px;text-align:left;">期間</th><th style="padding:5px 8px;text-align:right;">擊殺</th><th style="padding:5px 8px;text-align:right;">首領</th>
          <th style="padding:5px 8px;text-align:right;">經驗</th><th style="padding:5px 8px;text-align:right;">金幣</th><th style="padding:5px 8px;text-align:right;">稀有+</th><th style="padding:5px 8px;text-align:right;">神話</th><th style="padding:5px 8px;text-align:right;">遊玩</th>
        </tr></thead>
        <tbody>${rep.periods.map(row).join('') || '<tr><td colspan="8" style="padding:10px;color:#64748b;">尚無資料</td></tr>'}</tbody>
      </table>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">${rep.compare.map(cmp).join('')}</div>
    <div style="margin-top:12px;font-size:12px;color:#94a3b8;line-height:1.7;">
      目前：Lv.${st.level || 1}・DPS ${num(dps)}・累計擊殺 ${num((st.playStats && st.playStats.kills) || 0)}・累計遊玩 ${fmtDuration((st.playStats && st.playStats.playMs) || 0)}
    </div>`;
}

export function renderQuestsTab(body, st, h) {
  ensureQuests(st);
  const q = st.playStats.quests;
  const section = (kind, title, set, bonus, endsHint) => {
    if (!set) return '';
    const doneN = set.list.filter((x) => set.claimed[x.id]).length;
    const allClaimed = doneN === set.list.length && set.list.length > 0;
    return `
      <div class="set-section" style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:6px;">
          <b style="color:#fde68a;font-size:14px;">${title} <span style="color:#94a3b8;font-weight:400;font-size:11.5px;">（${doneN}/${set.list.length} 已領取・${endsHint}）</span></b>
          <button type="button" class="${allClaimed && !set.bonusClaimed ? 'btn-epic-gold' : 'btn-ghost-sm'}" data-qbonus="${kind}" ${allClaimed && !set.bonusClaimed ? '' : 'disabled'}>
            ${set.bonusClaimed ? '✓ 全勤已領' : '🎁 全勤獎勵'}：${rewardText(bonus)}
          </button>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${set.list.map((x) => {
            const slot = SLOT_BY_ID[x.id];
            const text = slot ? slot.text(x.goal) : `${QUEST_METRIC_LABEL[x.metric] || x.metric} ${x.goal}`;
            const cur = questProgress(st, x), done = questDone(st, x), claimed = !!set.claimed[x.id];
            const pct = Math.round((cur / x.goal) * 100);
            return `<div style="display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:8px;background:rgba(16,13,18,0.9);border:1px solid ${claimed ? 'rgba(34,197,94,0.4)' : (done ? '#f59e0b' : 'rgba(138,102,50,0.35)')};">
              <div style="flex:1;min-width:0;">
                <div style="color:#f8fafc;font-size:13px;">${text}</div>
                <div style="display:flex;align-items:center;gap:8px;margin-top:4px;">
                  <div style="flex:1;height:6px;background:#1e293b;border-radius:999px;overflow:hidden;"><div style="width:${pct}%;height:100%;background:${done ? '#4ade80' : '#f59e0b'};"></div></div>
                  <span style="font-size:10.5px;color:#cbd5e1;min-width:70px;text-align:right;">${cur} / ${x.goal}</span>
                </div>
                <div style="font-size:11px;color:#86efac;margin-top:2px;">獎勵：${rewardText(x.reward)}</div>
              </div>
              <button type="button" class="${done && !claimed ? 'btn-gold-sm' : 'btn-ghost-sm'}" data-qclaim="${kind}:${x.id}" ${done && !claimed ? '' : 'disabled'}>${claimed ? '✓ 已領取' : (done ? '🎁 領取' : '進行中')}</button>
            </div>`;
          }).join('')}
        </div>
      </div>`;
  };
  body.innerHTML = '<div id="login-slot" style="margin-bottom:14px;"></div>' + section('daily', '📅 每日任務', q.daily, DAILY_BONUS, `${q.dayKey} 換日`) + section('weekly', '🗓️ 每週任務', q.weekly, WEEKLY_BONUS, `${q.weekKey} 起一週`)
    + '<div style="font-size:11.5px;color:#94a3b8;line-height:1.7;">任務進度以建立當下的累計值為基準，在線與離線領取的擊殺、掉落都會累計。換日／換週以本地時間為準；已領取不會重複，系統時鐘往回調不會重置任務。</div>';
  renderLoginPanel(body.querySelector('#login-slot'), st, { onClaim: h.onClaimLogin, rerender: h.rerender });
  body.querySelectorAll('[data-qclaim]').forEach((b) => { b.onclick = () => { const [kind, id] = b.dataset.qclaim.split(':'); h.onClaimQuest?.(kind, id); h.rerender?.(); }; });
  body.querySelectorAll('[data-qbonus]').forEach((b) => { b.onclick = () => { h.onClaimQuestBonus?.(b.dataset.qbonus); h.rerender?.(); }; });
}

// V342 階段 7.1：圖鑑分頁
import { CODEX_BOOKS, codexCount, codexEntries } from '../logic/codex.js?v=399';
import { ACHIEVEMENTS } from '../data/achievements.js?v=399';

export function renderCodexTab(body, st, h) {
  const book = h.book || 'monster';
  const hideKnown = !!h.hideKnown;
  const chips = CODEX_BOOKS.map((b) => {
    const c = codexCount(st, b.id);
    return `<button type="button" class="${b.id === book ? 'btn-gold-sm' : 'btn-ghost-sm'}" data-cdx-book="${b.id}" style="padding:2px 8px;font-size:11.5px;">${b.icon} ${b.label} ${c.count}/${c.total}</button>`;
  }).join('');
  const { count, total } = codexCount(st, book);
  const pct = total ? Math.floor((count / total) * 100) : 0;
  const claimed = st.claimedAchievements || {};
  const miles = ACHIEVEMENTS.filter((a) => a.id.startsWith(`x_cdx_${book}_`));
  const milesHtml = miles.map((a) => {
    const done = a.val(st) >= a.goal, got = !!claimed[a.id];
    const r = a.reward;
    const rew = [r.crystals ? `🔮×${r.crystals}` : '', r.protectStones ? `🛡️×${r.protectStones}` : '', r.dust ? `💎×${r.dust}` : '', r.petEssence ? `✨×${r.petEssence}` : '', r.title ? `🎖️【${r.title}】` : ''].filter(Boolean).join(' ');
    return `<div style="display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;background:rgba(16,13,18,0.9);border:1px solid ${got ? 'rgba(34,197,94,0.4)' : (done ? '#f59e0b' : 'rgba(138,102,50,0.35)')};flex:1;min-width:150px;">
      <div style="flex:1;font-size:11.5px;"><b style="color:#f8fafc;">${a.goal}%</b> <span style="color:#86efac;">${rew}</span></div>
      <button type="button" class="${done && !got ? 'btn-gold-sm' : 'btn-ghost-sm'}" data-cdx-claim="${a.id}" ${done && !got ? '' : 'disabled'} style="padding:1px 8px;">${got ? '✓' : (done ? '領取' : '未達成')}</button></div>`;
  }).join('');
  const entries = codexEntries(st, book).filter((e) => !(hideKnown && e.unlocked));
  const cells = entries.map((e) => e.unlocked
    ? `<div title="${e.sub}" style="padding:4px 6px;border:1px solid rgba(250,204,21,0.35);border-radius:6px;background:rgba(30,41,59,0.8);font-size:11.5px;line-height:1.35;"><b style="color:#fde68a;">${e.name}</b>${e.sub ? `<div style="color:#94a3b8;font-size:10px;">${e.sub}</div>` : ''}${e.extra ? `<div style="color:#86efac;font-size:10px;">${e.extra}</div>` : ''}</div>`
    : '<div style="padding:4px 6px;border:1px dashed rgba(100,116,139,0.4);border-radius:6px;color:#475569;font-size:11.5px;text-align:center;">？？？</div>').join('');
  body.innerHTML = `
    <div class="set-section" style="margin-bottom:10px;">
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">${chips}</div>
      <div style="display:flex;align-items:center;gap:8px;"><div style="flex:1;height:8px;background:#1e293b;border-radius:999px;overflow:hidden;"><div style="width:${pct}%;height:100%;background:#f59e0b;"></div></div><b style="color:#fde68a;font-size:12.5px;">${count}/${total}（${pct}%）</b></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">${milesHtml}</div>
      <label style="display:block;margin-top:8px;font-size:12px;color:#cbd5e1;"><input type="checkbox" id="chk-cdx-hide" ${hideKnown ? 'checked' : ''}/> 只看未解鎖</label>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:5px;">${cells || '<div style="color:#64748b;">全部解鎖！</div>'}</div>
    <div style="margin-top:10px;font-size:11.5px;color:#94a3b8;line-height:1.7;">圖鑑解鎖是永久紀錄：裝備被分解、出售或自動撿取過濾掉也算「看過」。怪物／裝備／神話／符文是帳號共用；寵物依英雄。</div>`;
  body.querySelectorAll('[data-cdx-book]').forEach((b) => { b.onclick = () => h.setBook?.(b.dataset.cdxBook); });
  const hk = body.querySelector('#chk-cdx-hide'); if (hk) hk.onchange = () => h.setHide?.(hk.checked);
  body.querySelectorAll('[data-cdx-claim]').forEach((b) => { b.onclick = () => { h.onClaimAchievement?.(b.dataset.cdxClaim); h.rerender?.(); }; });
}

// V342 階段 7.4：外觀分頁（光環、名片外框、稱號顯示於名片）
import { listCosmetics } from '../logic/cosmetics.js?v=399';

export function renderCosmeticTab(body, st, h) {
  const { auras, frames } = listCosmetics(st);
  const hex = (n) => (typeof n === 'number' ? '#' + n.toString(16).padStart(6, '0') : n);
  const card = (c, slot) => `<div class="cos-card ${c.equipped ? 'on' : ''} ${c.unlocked ? '' : 'locked'}">
      <div>${c.img ? `<img src="${c.img}" alt="" style="height:${slot === 'aura' ? 26 : 34}px;vertical-align:middle;margin-right:5px;">` : `<span class="cos-swatch" style="background:${hex(slot === 'aura' ? c.color : c.css)};box-shadow:0 0 8px ${hex(slot === 'aura' ? c.color : c.css)};"></span>`}<b style="color:#fde68a;">${c.name}</b></div>
      <div style="color:#94a3b8;font-size:11px;margin:3px 0 5px;">${c.unlocked ? '已解鎖' : '🔒 ' + c.hint}</div>
      <button type="button" class="${c.equipped ? 'btn-gold-sm' : 'btn-ghost-sm'}" data-cos="${slot}:${c.id}" ${c.unlocked ? '' : 'disabled'} style="padding:1px 10px;">${c.equipped ? '✓ 配戴中（點擊取下）' : '配戴'}</button></div>`;
  body.innerHTML = `
    <div class="set-section" style="margin-bottom:10px;font-size:12px;color:#cbd5e1;line-height:1.7;">🎨 外觀只影響外觀，不會改變任何戰鬥數值。光環顯示在戰鬥中的角色腳下，外框顯示在左上角名片頭像；稱號請到「成就與稱號」分頁配戴，名片會同時顯示稱號、輪迴次數與深淵階級。</div>
    <div style="margin-bottom:6px;color:#fde68a;font-weight:700;">✨ 角色光環（${auras.filter((a) => a.unlocked).length}/${auras.length}）</div>
    <div class="cos-grid">${auras.map((a) => card(a, 'aura')).join('')}</div>
    <div style="margin:12px 0 6px;color:#fde68a;font-weight:700;">🖼️ 名片外框（${frames.filter((a) => a.unlocked).length}/${frames.length}）</div>
    <div class="cos-grid">${frames.map((f) => card(f, 'frame')).join('')}</div>`;
  body.querySelectorAll('[data-cos]').forEach((b) => {
    b.onclick = () => { const [slot, id] = b.dataset.cos.split(':'); const on = (slot === 'aura' ? auras : frames).find((x) => x.id === id)?.equipped; h.onEquipCosmetic?.(slot, on ? '' : id); h.rerender?.(); };
  });
}

// V342 階段 7.2／7.3：週首領與限時挑戰分頁
import { currentWeekly, canStartWeekly, canStartChallenge } from '../logic/instances.js?v=399';
import { WEEKLY, CHALLENGES, CHALLENGE_REWARD } from '../data/instances.js?v=399';
import { MYTHIC_UNIQUES } from '../data/items.js?v=399';

export function renderInstanceTab(body, st, h) {
  const cw = currentWeekly(st);
  const cwOk = canStartWeekly(st);
  const chOk = canStartChallenge(st);
  const cleared = (st.playStats && st.playStats.challenges && st.playStats.challenges.cleared) || {};
  const sec = (ms) => `${(ms / 1000).toFixed(1)} 秒`;
  body.innerHTML = `
    <div class="set-section" style="margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <b style="color:#fde68a;font-size:15px;">👑 本週首領：${cw.def.name}</b>
        <span style="font-size:11.5px;color:#94a3b8;">${cw.weekKey} 起一週・每週前 ${WEEKLY.rewardClears} 次通關有獎勵</span>
      </div>
      <div style="margin:6px 0;font-size:12.5px;color:#e2d5be;line-height:1.7;">專屬機制：${cw.def.desc}<br>專屬掉落：<b style="color:#fb7185;">神話暗金「${(MYTHIC_UNIQUES.find((m) => m.id === cw.def.mythicId) || {}).name || cw.def.mythicId}」</b>（每次通關 ${Math.round(WEEKLY.mythicChance * 100)}%）・首次通關另有魂晶、保護石、符文與專屬外觀<br>首領血量依你的 DPS 換算（約需全力輸出 ${WEEKLY.fightSec} 秒），時限 ${WEEKLY.timeSec} 秒。</div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <button type="button" class="${cwOk.ok ? 'btn-epic-gold' : 'btn-ghost-sm'}" id="btn-weekly-start" ${cwOk.ok ? '' : 'disabled'}>⚔️ 挑戰週首領</button>
        <span style="font-size:12px;color:#cbd5e1;">本週已通關 ${cw.clears}/${WEEKLY.rewardClears}${cw.bestMs ? `・最佳 ${sec(cw.bestMs)}` : ''}${cwOk.ok ? '' : `・🔒 ${cwOk.reason}`}</span>
      </div>
    </div>
    <div style="margin-bottom:6px;color:#fde68a;font-weight:700;">⚔️ 限時挑戰（每種第一次通關：🔮×${CHALLENGE_REWARD.crystals}、🛡️×${CHALLENGE_REWARD.protectStones}、符文 ×${CHALLENGE_REWARD.runeCount}、試煉者外觀）</div>
    <div style="display:flex;flex-direction:column;gap:6px;">
      ${CHALLENGES.map((c) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;background:rgba(16,13,18,0.9);border:1px solid ${cleared[c.id] ? 'rgba(34,197,94,0.4)' : 'rgba(138,102,50,0.35)'};">
        <div style="flex:1;min-width:0;"><b style="color:#f8fafc;">${c.name}</b> <span style="font-size:11px;color:${cleared[c.id] ? '#86efac' : '#94a3b8'};">${cleared[c.id] ? `✓ 已通關・最佳 ${sec(cleared[c.id])}` : '尚未通關'}</span>
        <div style="font-size:12px;color:#cbd5e1;">${c.desc}</div></div>
        <button type="button" class="${chOk.ok ? 'btn-gold-sm' : 'btn-ghost-sm'}" data-chal="${c.id}" ${chOk.ok ? '' : 'disabled'}>挑戰</button></div>`).join('')}
    </div>
    <div style="margin-top:10px;font-size:11.5px;color:#94a3b8;line-height:1.7;">副本中不掉一般戰利品、不計一般統計；死亡或時限到只會返回主城，沒有任何損失。${chOk.ok ? '' : `<br>🔒 ${chOk.reason}`}</div>`;
  body.querySelector('#btn-weekly-start')?.addEventListener('click', () => h.onStart?.('weekly', cw.def.id));
  body.querySelectorAll('[data-chal]').forEach((b) => { b.onclick = () => h.onStart?.('challenge', b.dataset.chal); });
}
