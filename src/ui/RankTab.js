// V360：榜單頁（成就視窗「🏆 榜單」分頁與議事廳「榜單」頁共用）。
//   🌐 線上榜單：五個榜的前 50 名、自己的名次；連不上／沒登入／規則未開通時安靜降級並說明原因
//   📒 個人紀錄：只在本機看，永遠可用
import { BOARDS, BOARD_BY_ID, LB_TOP_N } from '../data/leaderboard.js?v=400';
import { personalRows, arrangeBoard, fmtBoardValue, sanitizeRecords } from '../logic/leaderboard.js?v=400';
import { fetchLeaderboard, fetchMyRank, leaderboardState, removeMyLeaderboard } from '../auth/firebase.js?v=400';
import { lbOptIn, setLbOptIn } from '../net/lbSync.js?v=400';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CLASS_ICON = { warrior: '⚔️', paladin: '🛡️', mage: '🔮', necro: '💀', assassin: '🗡️', ranger: '🏹' };
const REASON = {
  guest: '目前是本機離線模式。用 Google 帳號登入後，才能看到與送出線上榜單。',
  'permission-denied': '線上榜單尚未開通：站長需要在 Firebase 後台發布新的 Firestore 規則（見 tools/qa/fbemu/firestore.rules.proposed）。個人紀錄不受影響。',
  'no-firebase': '連不上雲端服務（可能是網路或瀏覽器擋掉）。個人紀錄不受影響。',
};

let activeBoard = 'tower';
let activeSub = 'online';       // online | personal
const cache = {};               // board -> { t, status, reason, list, bans, rank }
const TTL = 30000;

export function renderRankTab(container, st, { rerender } = {}) {
  const live = () => container.isConnected;
  const redraw = () => { if (live()) (rerender ? rerender() : renderRankTab(container, st, { rerender })); };
  const rec = sanitizeRecords(st?.playStats?.records);
  const subs = `<div style="display:flex;gap:6px;margin-bottom:10px;">
    <button type="button" class="${activeSub === 'online' ? 'btn-gold-sm' : 'btn-ghost-sm'}" data-rk-sub="online">🌐 線上榜單</button>
    <button type="button" class="${activeSub === 'personal' ? 'btn-gold-sm' : 'btn-ghost-sm'}" data-rk-sub="personal">📒 個人紀錄</button></div>`;
  let html = subs;

  if (activeSub === 'personal') {
    const rows = personalRows(st);
    html += `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:6px;">${rows.map((r) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:8px;background:rgba(16,13,18,.9);border:1px solid rgba(138,102,50,.35);"><span style="color:#cbd5e1;font-size:12.5px;">${r.icon} ${esc(r.label)}</span><b style="color:#fde68a;font-size:13px;white-space:nowrap;">${esc(r.value)}</b></div>`).join('')}</div>
      <div style="margin-top:10px;font-size:11.5px;color:#94a3b8;line-height:1.7;">個人最佳只增不減：輪迴把等級歸 1 也不會掉。這一頁只存在你的存檔裡，不會上傳。</div>`;
  } else {
    const b = BOARD_BY_ID[activeBoard] || BOARDS[0];
    const chips = BOARDS.map((x) => `<button type="button" class="${x.id === b.id ? 'btn-gold-sm' : 'btn-ghost-sm'}" data-rk-board="${x.id}" style="padding:2px 9px;font-size:12px;">${x.icon} ${x.name}</button>`).join('');
    const c = cache[b.id];
    const fresh = c && Date.now() - c.t < TTL;
    const ls = leaderboardState();
    const mine = rec[b.id];
    html += `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">${chips}</div>
      <div style="font-size:12px;color:#94a3b8;margin-bottom:6px;">${esc(b.desc)}　我的個人最佳：<b style="color:#fde68a;">${esc(fmtBoardValue(b.id, mine))}</b>${c?.rank ? `　我的名次：<b style="color:#86efac;">第 ${c.rank} 名</b>` : ''}</div>`;
    if (!ls.signedIn) html += `<div class="set-section" style="color:#fcd34d;font-size:12.5px;line-height:1.7;">${REASON.guest}</div>`;
    else if (ls.disabled || c?.reason === 'permission-denied') html += `<div class="set-section" style="color:#fcd34d;font-size:12.5px;line-height:1.7;">${REASON['permission-denied']}</div>`;
    else if (!fresh) {
      html += `<div class="set-section" style="color:#cbd5e1;">⏳ 載入榜單中…</div>`;
      if (!c || !c.loading) {
        cache[b.id] = { ...(c || {}), loading: true, t: c?.t || 0 };
        (async () => {
          const r = await fetchLeaderboard(b.id, LB_TOP_N);
          const onBoard = (window.__IDLE_LB_SYNC__?.sent?.[b.id]) || 0;                        // 名次用「已送上榜的值」算，不是本機最新值（還沒送出的新紀錄不算）
          const rank = r.ok && onBoard > 0 && lbOptIn() ? await fetchMyRank(b.id, onBoard) : null;     // 名次 = 比我高分的人數 + 1（同分同名次）
          cache[b.id] = { t: Date.now(), status: r.ok ? 'ok' : 'fail', reason: r.reason || '', list: r.list || [], bans: r.bans || [], rank, loading: false };
          redraw();
        })();
      }
    } else if (c.status !== 'ok') html += `<div class="set-section" style="color:#fcd34d;font-size:12.5px;">${esc(REASON[c.reason] || `讀取失敗（${c.reason || '未知原因'}）`)}</div>`;
    else {
      const rows = arrangeBoard(c.list, ls.uid, c.bans);
      html += rows.length ? `<div style="display:flex;flex-direction:column;gap:4px;">${rows.map((r) => `<div style="display:flex;align-items:center;gap:10px;padding:6px 10px;border-radius:8px;background:${r.mine ? 'rgba(120,80,10,.45)' : 'rgba(16,13,18,.9)'};border:1px solid ${r.mine ? '#fbbf24' : 'rgba(138,102,50,.3)'};">
          <b style="width:34px;text-align:center;color:${r.rank === 1 ? '#fde047' : r.rank === 2 ? '#e2e8f0' : r.rank === 3 ? '#fb923c' : '#94a3b8'};font-size:${r.rank <= 3 ? 17 : 13}px;">${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</b>
          <span style="flex:1;min-width:0;color:#f8fafc;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${CLASS_ICON[r.classId] || '⚔️'} ${esc(r.name)}${r.mine ? ' <span style="color:#fbbf24;">（你）</span>' : ''} <small style="color:#64748b;">Lv.${r.level}</small></span>
          <b style="color:#fde68a;font-size:14px;">${esc(fmtBoardValue(b.id, r.value))}</b></div>`).join('')}</div>`
        : `<div class="set-section" style="color:#94a3b8;">這個榜還沒有人上榜。你的最佳值會在登入狀態下自動送出，成為第一名！</div>`;
    }
    html += `<div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(100,116,139,.3);font-size:12px;color:#cbd5e1;line-height:1.8;">
      <label style="cursor:pointer;"><input type="checkbox" data-rk-optin ${lbOptIn() ? 'checked' : ''}/> 參加線上榜單（公開顯示：暱稱、職業、等級與榜單數值）</label>
      <button type="button" class="btn-ghost-sm" data-rk-remove style="margin-left:8px;padding:1px 9px;">退出並刪除我的榜單紀錄</button><br>
      <span style="color:#94a3b8;">防作弊：伺服器規則限制只增不減、成長速度與上限；站長可封鎖異常帳號。榜單只記「個人最佳」，輪迴不會讓你掉榜。</span></div>`;
  }
  container.innerHTML = html;
  container.querySelectorAll('[data-rk-sub]').forEach((x) => { x.onclick = () => { activeSub = x.dataset.rkSub; redraw(); }; });
  container.querySelectorAll('[data-rk-board]').forEach((x) => { x.onclick = () => { activeBoard = x.dataset.rkBoard; redraw(); }; });
  const opt = container.querySelector('[data-rk-optin]'); if (opt) opt.onchange = () => { setLbOptIn(opt.checked); };
  const rm = container.querySelector('[data-rk-remove]');
  if (rm) rm.onclick = async () => {
    if (!confirm('要退出線上榜單並刪除你在所有榜上的紀錄嗎？（個人紀錄不受影響；之後可以重新勾選參加）')) return;
    setLbOptIn(false); opt && (opt.checked = false);
    const r = await removeMyLeaderboard();
    for (const k of Object.keys(cache)) delete cache[k];
    window.__IDLE_LB_SYNC__?.resetSent?.();
    rm.textContent = r.ok ? '已刪除' : '刪除失敗，請稍後再試';
    setTimeout(redraw, 900);
  };
}
