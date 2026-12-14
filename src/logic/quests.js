// V340 階段 6.2：每日（5 項）／每週（5 項）任務。帳號層級，存放在 playStats.quests。
// 進度 = 目前累計值 − 建立任務當下的基準值（計數器只增不減）；在線與離線領取的擊殺／掉落都會累計進計數器。
import { localDayKey, localWeekKey } from './growth.js?v=400';
import { sysEmit } from '../systems/runtime.js?v=400';
import { addRune } from './runeSystem.js?v=400';
import { RUNE_IDS } from '../data/runes.js?v=400';
import { DAILY_SLOTS, WEEKLY_SLOTS, DAILY_REWARD, DAILY_BONUS, WEEKLY_REWARD, WEEKLY_BONUS } from '../data/questPool.js?v=400';

/** 各指標取值（playStats 計數器） */
export const METRICS = {
  kills: (ps) => ps.kills || 0,
  boss: (ps) => ps.bossKills || 0,
  clears: (ps) => ps.stageClears || 0,
  rare: (ps) => { const d = ps.drops || {}; return (d.rare || 0) + (d.legendary || 0) + (d.set || 0) + (d.mythic || 0); },
  legend: (ps) => { const d = ps.drops || {}; return (d.legendary || 0) + (d.set || 0) + (d.mythic || 0); },
  enh: (ps) => ps.enhanceTries || 0,
  salv: (ps) => ps.salvaged || 0,
  minutes: (ps) => Math.floor((ps.playMs || 0) / 60000),
};

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 目標放大：輪迴、階級、等級越高，任務目標越大（上限 4 倍，避免離譜） */
export function questScale(state) {
  const rb = Math.min(30, Math.max(0, Number(state?.rebirthCount) || 0));
  const tier = Math.min(16, Math.max(0, Number(state?.abyssTierMax) || 0));
  const lv = Math.min(300, Math.max(1, Number(state?.level) || 1));
  return Math.min(4, 1 + rb * 0.04 + tier * 0.06 + (lv / 300) * 0.5);
}

function buildSet(slots, key, ps, scale, rewardBase) {
  const rnd = mulberry32(hashStr(key));
  const list = slots.map((group) => {
    const q = group[Math.floor(rnd() * group.length)];
    const goal = Math.max(1, Math.round(q.goal * (q.metric === 'minutes' ? 1 : scale) / (q.goal >= 100 ? 10 : 1)) * (q.goal >= 100 ? 10 : 1));
    return { id: q.id, metric: q.metric, goal, base: METRICS[q.metric](ps), reward: { ...rewardBase } };
  });
  return { list, claimed: {}, bonusClaimed: false };
}

export function sanitizeQuests(q) {
  const src = (q && typeof q === 'object') ? q : {};
  const clean = (set) => {
    if (!set || typeof set !== 'object' || !Array.isArray(set.list)) return null;
    const list = set.list.filter((x) => x && typeof x.id === 'string' && METRICS[x.metric] && Number(x.goal) > 0)
      .slice(0, 8).map((x) => ({ id: x.id, metric: x.metric, goal: Math.floor(Number(x.goal)), base: Math.max(0, Number(x.base) || 0), reward: (x.reward && typeof x.reward === 'object') ? x.reward : {} }));
    const claimed = {};
    if (set.claimed && typeof set.claimed === 'object') for (const k of Object.keys(set.claimed)) if (set.claimed[k] && list.some((x) => x.id === k)) claimed[k] = true;
    return { list, claimed, bonusClaimed: !!set.bonusClaimed };
  };
  return { dayKey: typeof src.dayKey === 'string' ? src.dayKey.slice(0, 10) : '', weekKey: typeof src.weekKey === 'string' ? src.weekKey.slice(0, 10) : '', daily: clean(src.daily), weekly: clean(src.weekly) };
}

/**
 * 換日／換週時重新抽任務。只在「日期鍵變大」時才換（系統時鐘往回調不會重置，避免重複領獎）。
 * 回傳 { rolledDaily, rolledWeekly }。
 */
export function ensureQuests(state, ts = Date.now()) {
  if (!state || !state.playStats) return null;
  const ps = state.playStats;
  const q = ps.quests = sanitizeQuests(ps.quests);
  const dk = localDayKey(ts), wk = localWeekKey(ts);
  const scale = questScale(state);
  let rolledDaily = false, rolledWeekly = false;
  if (!q.daily || !q.dayKey || dk > q.dayKey) { q.dayKey = dk; q.daily = buildSet(DAILY_SLOTS, 'D' + dk, ps, scale, DAILY_REWARD); rolledDaily = true; }
  if (!q.weekly || !q.weekKey || wk > q.weekKey) { q.weekKey = wk; q.weekly = buildSet(WEEKLY_SLOTS, 'W' + wk, ps, scale, WEEKLY_REWARD); rolledWeekly = true; }
  return { rolledDaily, rolledWeekly };
}

export function questProgress(state, q) {
  const ps = state?.playStats || {};
  return Math.max(0, Math.min(q.goal, Math.floor(METRICS[q.metric](ps) - q.base)));
}

export function questDone(state, q) { return questProgress(state, q) >= q.goal; }

// 穿越重構：任務獎勵加成等（只放大魂晶、粉塵、寵物精華；保護石與符文不動）。旗標關閉或沒有系統時原樣回傳
function scaleReward(state, r, kind) {
  const sys = sysEmit(state, 'onQuest', { phase: 'reward', kind });
  const m = sys && sys.rewardMult;
  if (!(m > 1)) return r;
  const o = { ...r };
  // 小數部分用機率進位（1 顆魂晶 ×1.2 ＝ 20% 機率變 2 顆），期望值剛好是 +20%
  for (const k of ['crystals', 'dust', 'petEssence']) if (o[k]) { const v = o[k] * m; o[k] = Math.floor(v) + (Math.random() < v - Math.floor(v) ? 1 : 0); }
  return o;
}

export function giveReward(state, r, rng = Math.random) {
  const out = [];
  if (r.crystals) { state.soulCrystals = (state.soulCrystals || 0) + r.crystals; out.push(`🔮魂晶 ×${r.crystals}`); }
  if (r.protectStones) { state.protectStones = (state.protectStones || 0) + r.protectStones; out.push(`🛡️保護石 ×${r.protectStones}`); }
  if (r.dust) { state.dust = (state.dust || 0) + r.dust; out.push(`💎粉塵 ×${r.dust}`); }
  if (r.petEssence) { state.petEssence = (state.petEssence || 0) + r.petEssence; out.push(`✨精華 ×${r.petEssence}`); }
  if (r.runeTier) {
    const id = RUNE_IDS[Math.floor(rng() * RUNE_IDS.length)];
    if (addRune(state, id, r.runeTier)) out.push(`🔶符文 ${id}（${r.runeTier} 階）`);
  }
  return out;
}

/** 領取單項任務獎勵 */
export function claimQuest(state, kind, qid, rng = Math.random) {
  ensureQuests(state);
  const set = state.playStats.quests[kind];
  if (!set) return { ok: false, reason: 'noset' };
  const q = set.list.find((x) => x.id === qid);
  if (!q) return { ok: false, reason: 'unknown' };
  if (set.claimed[qid]) return { ok: false, reason: 'claimed' };
  if (!questDone(state, q)) return { ok: false, reason: 'notdone' };
  set.claimed[qid] = true;
  state.playStats.questsClaimed = (state.playStats.questsClaimed || 0) + 1;
  return { ok: true, gave: giveReward(state, scaleReward(state, q.reward, kind), rng) };
}

/** 全部 5 項領完後的額外獎勵 */
export function claimQuestBonus(state, kind, rng = Math.random) {
  ensureQuests(state);
  const set = state.playStats.quests[kind];
  if (!set) return { ok: false, reason: 'noset' };
  if (set.bonusClaimed) return { ok: false, reason: 'claimed' };
  if (!set.list.every((x) => set.claimed[x.id])) return { ok: false, reason: 'incomplete' };
  set.bonusClaimed = true;
  if (kind === 'daily') state.playStats.dailyFull = (state.playStats.dailyFull || 0) + 1;
  return { ok: true, gave: giveReward(state, scaleReward(state, kind === 'daily' ? DAILY_BONUS : WEEKLY_BONUS, kind), rng) };
}

/** 可領取數量（紅點用）：已完成未領取的任務＋可領的全勤獎勵 */
export function claimableQuestCount(state) {
  const q = state?.playStats?.quests;
  if (!q) return 0;
  let n = 0;
  for (const kind of ['daily', 'weekly']) {
    const set = q[kind];
    if (!set) continue;
    for (const x of set.list) if (!set.claimed[x.id] && questDone(state, x)) n++;
    if (!set.bonusClaimed && set.list.length && set.list.every((x) => set.claimed[x.id])) n++;
  }
  return n;
}
