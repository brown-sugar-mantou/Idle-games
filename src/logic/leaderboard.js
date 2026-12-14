// V360：榜單的純邏輯。個人最佳記錄在 playStats.records（只增不減），線上榜單只送這份最佳值。
import { BOARDS, BOARD_BY_ID } from '../data/leaderboard.js?v=399';

const toInt = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));

export function sanitizeRecords(r) {
  const src = (r && typeof r === 'object') ? r : {};
  const out = {};
  for (const b of BOARDS) out[b.id] = toInt(src[b.id], b.cap);
  return out;
}

/** 目前的數值（還沒取最大值） */
export function currentValues(st) {
  const ps = (st && st.playStats) || {};
  return {
    tower: Number(st && st.maxTowerFloor) || 0,
    tier: Number(st && st.abyssTierMax) || 0,
    level: Number(st && st.level) || 0,
    rebirth: Number(st && st.rebirthCount) || 0,
    mythic: Object.keys((ps.codex && ps.codex.mythic) || {}).length,
  };
}

/** 把目前數值併進個人最佳；回傳 true 代表有刷新 */
export function updateRecords(st) {
  if (!st || !st.playStats) return false;
  const rec = st.playStats.records = sanitizeRecords(st.playStats.records);
  const cur = currentValues(st);
  let changed = false;
  for (const b of BOARDS) {
    const v = toInt(cur[b.id], b.cap);
    if (v > rec[b.id]) { rec[b.id] = v; changed = true; }
  }
  return changed;
}

/** 需要送上線的榜：個人最佳 > 上次成功送出的值 */
export function pendingPublish(st, sent) {
  const rec = sanitizeRecords(st && st.playStats && st.playStats.records);
  const out = [];
  for (const b of BOARDS) if (rec[b.id] >= (b.min || 1) && rec[b.id] > ((sent && sent[b.id]) || 0)) out.push({ board: b.id, value: rec[b.id] });
  return out;
}

export function fmtBoardValue(boardId, v) {
  const b = BOARD_BY_ID[boardId];
  if (!b) return String(v);
  return b.fmt ? b.fmt(v) : `${v} ${b.unit}`;
}

const fmtTime = (ms) => { const m = Math.floor((ms || 0) / 60000); return m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分鐘`; };
const fmtNum = (n) => {
  n = Math.round(Number(n) || 0);
  if (n >= 1e8) return (n / 1e8).toFixed(2) + ' 億';
  if (n >= 1e4) return (n / 1e4).toFixed(1) + ' 萬';
  return n.toLocaleString('en-US');
};

/** 個人紀錄頁的列（不上傳，只給自己看） */
export function personalRows(st) {
  const ps = (st && st.playStats) || {};
  const rec = sanitizeRecords(ps.records);
  const weekly = ps.weekly || {};
  const rows = [];
  for (const b of BOARDS) rows.push({ icon: b.icon, label: `${b.name}（個人最佳）`, value: fmtBoardValue(b.id, rec[b.id]), board: b.id });
  rows.push({ icon: '⏱️', label: '累計遊玩時間', value: fmtTime(ps.playMs) });
  rows.push({ icon: '⚔️', label: '累計擊殺', value: fmtNum(ps.kills) });
  rows.push({ icon: '👑', label: '累計擊破首領', value: fmtNum(ps.bossKills) });
  rows.push({ icon: '🎯', label: '最高通關關卡', value: `第 ${(st && st.maxStageReached) || 1} 關` });
  rows.push({ icon: '🪵', label: '木樁最高每秒傷害', value: fmtNum(st && st.bestDummyDps) });
  rows.push({ icon: '☀️', label: '最長連續簽到', value: `${(ps.login && ps.login.best) || 0} 天（累計 ${(ps.login && ps.login.total) || 0} 天）` });
  if (weekly.bestMs) rows.push({ icon: '🏹', label: '週首領最快通關', value: `${(weekly.bestMs / 1000).toFixed(1)} 秒` });
  rows.push({ icon: '📖', label: '累計神話掉落', value: `${ps.mythicTotal || 0} 件` });
  return rows;
}

/** 榜單列表整理：過濾黑名單、依分數排序、標記自己、加名次（同分同名次） */
export function arrangeBoard(list, myUid, banned) {
  const ban = banned instanceof Set ? banned : new Set(banned || []);
  const rows = (list || []).filter((x) => x && x.uid && !ban.has(x.uid) && Number.isFinite(Number(x.value)));
  rows.sort((a, b) => (b.value - a.value) || ((a.updatedAtMs || 0) - (b.updatedAtMs || 0)));
  let rank = 0, prev = null, idx = 0;
  return rows.map((r) => { idx++; if (r.value !== prev) { rank = idx; prev = r.value; } return { ...r, rank, mine: r.uid === myUid }; });
}
