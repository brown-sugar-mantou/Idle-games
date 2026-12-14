// V342 階段 7.2／7.3：週首領與限時挑戰的狀態、開場參數與獎勵（帳號層級，存放在 playStats.weekly / playStats.challenges）
import { localWeekKey } from './growth.js?v=400';
import { addRune } from './runeSystem.js?v=400';
import { RUNE_IDS } from '../data/runes.js?v=400';
import { MYTHIC_UNIQUES } from '../data/items.js?v=400';
import { buildMythicItem } from './lootGen.js?v=400';
import { WEEKLY, WEEKLY_BOSSES, CHALLENGES, CHALLENGE_REWARD, CHALLENGE_MIN_STAGE, weeklyBossForWeek } from '../data/instances.js?v=400';

export function sanitizeInstanceStats(ps) {
  const w = (ps && ps.weekly && typeof ps.weekly === 'object') ? ps.weekly : {};
  const n = (v) => Math.max(0, Math.min(1e9, Math.floor(Number(v) || 0)));
  const ch = (ps && ps.challenges && typeof ps.challenges === 'object') ? ps.challenges : {};
  const cleared = {};
  if (ch.cleared && typeof ch.cleared === 'object') for (const c of CHALLENGES) { const v = Number(ch.cleared[c.id]); if (Number.isFinite(v) && v > 0) cleared[c.id] = Math.floor(v); }
  return {
    weekly: { weekKey: typeof w.weekKey === 'string' ? w.weekKey.slice(0, 10) : '', clears: n(w.clears), bestMs: n(w.bestMs), total: n(w.total) },
    challenges: { cleared },
  };
}

export function ensureInstances(state, ts = Date.now()) {
  if (!state || !state.playStats) return null;
  const ps = state.playStats;
  // 結構正常就原地沿用（呼叫端可能持有 ps.weekly 參照）；壞資料才重建
  if (!ps.weekly || typeof ps.weekly.clears !== 'number' || typeof ps.weekly.weekKey !== 'string' || !ps.challenges || typeof ps.challenges.cleared !== 'object' || !ps.challenges.cleared) {
    const s = sanitizeInstanceStats(ps);
    ps.weekly = s.weekly; ps.challenges = s.challenges;
  }
  const wk = localWeekKey(ts);
  if (!ps.weekly.weekKey || wk > ps.weekly.weekKey) { ps.weekly.weekKey = wk; ps.weekly.clears = 0; ps.weekly.bestMs = 0; }
  return ps;
}

export function currentWeekly(state, ts = Date.now()) {
  ensureInstances(state, ts);
  const w = state.playStats.weekly;
  return { def: weeklyBossForWeek(w.weekKey), weekKey: w.weekKey, clears: w.clears, left: Math.max(0, WEEKLY.rewardClears - w.clears), bestMs: w.bestMs, firstDone: w.clears > 0 };
}

export function canStartWeekly(state) {
  if ((state.maxStageReached || 1) < WEEKLY.minStage) return { ok: false, reason: `需先通關到第 ${WEEKLY.minStage} 關` };
  return { ok: true };
}
export function canStartChallenge(state) {
  if ((state.maxStageReached || 1) < CHALLENGE_MIN_STAGE) return { ok: false, reason: `需先通關到第 ${CHALLENGE_MIN_STAGE} 關` };
  return { ok: true };
}

/** 給戰鬥場景的週首領開場參數（血量依玩家 DPS 估算，所以不同強度的玩家都需要約 fightSec 秒全力輸出） */
export function buildWeeklyRun(state, dps, ts = Date.now()) {
  const cw = currentWeekly(state, ts);
  const stage = Math.min(100, Math.max(10, Math.ceil((state.maxStageReached || 30) / 10) * 10));
  return { kind: 'weekly', id: cw.def.id, name: cw.def.name, tpl: cw.def.tpl, mechanic: cw.def.mechanic, stage, timeSec: WEEKLY.timeSec,
    bossHp: Math.max(1000, Math.round((Number.isFinite(dps) ? Math.max(1, dps) : 1) * WEEKLY.fightSec)), atkMult: WEEKLY.atkMult, desc: cw.def.desc, rule: {} };
}
export function buildChallengeRun(state, id) {
  const c = CHALLENGES.find((x) => x.id === id);
  if (!c) return null;
  const stage = Math.min(100, Math.max(5, Math.floor((state.maxStageReached || 10) * 0.8)));
  return { kind: 'challenge', id: c.id, name: c.name, stage, timeSec: c.timeSec, mobs: c.mobs, rule: { ...c.rule }, desc: c.desc };
}

function runeReward(state, tier, rng) {
  const id = RUNE_IDS[Math.floor(rng() * RUNE_IDS.length)];
  return addRune(state, id, tier) ? `🔶符文 ${id}（${tier} 階）` : null;
}

/**
 * 通關週首領：每週前 rewardClears 次有獎勵；第一次額外給大禮並解鎖外觀旗標。
 * 回傳 { ok, first, gave:[文字], mythic: 物件|null（由呼叫端放進背包／套用重複升級） }
 */
export function claimWeeklyClear(state, clearMs, rng = Math.random, ts = Date.now()) {
  ensureInstances(state, ts);
  const ps = state.playStats, w = ps.weekly;
  const cw = currentWeekly(state, ts);
  ps.weeklyClears = (ps.weeklyClears || 0) + 1;
  w.total += 1;
  if (!w.bestMs || clearMs < w.bestMs) w.bestMs = Math.max(1, Math.floor(clearMs));
  if (w.clears >= WEEKLY.rewardClears) return { ok: true, rewarded: false, first: false, gave: ['本週獎勵次數已用完（仍計入通關紀錄）'], mythic: null };
  const first = w.clears === 0;
  w.clears += 1;
  const gave = [];
  const give = (k, v, label) => { if (v > 0) { state[k] = (state[k] || 0) + v; gave.push(`${label}×${v}`); } };
  if (first) {
    const F = WEEKLY.first;
    give('soulCrystals', F.crystals + F.crystalsPerTier * (state.abyssTierMax || 0), '🔮魂晶');
    give('protectStones', F.protectStones, '🛡️保護石'); give('petEssence', F.petEssence, '✨精華');
    const r = runeReward(state, F.runeTier, rng); if (r) gave.push(r);
    ps.unlocks = ps.unlocks || {}; ps.unlocks.weekly_any = true; ps.unlocks['weekly_' + cw.def.id] = true;
  } else {
    give('soulCrystals', WEEKLY.repeat.crystals, '🔮魂晶');
    const r = runeReward(state, WEEKLY.repeat.runeTier, rng); if (r) gave.push(r);
  }
  let mythic = null;
  if (rng() < WEEKLY.mythicChance) {
    const tpl = MYTHIC_UNIQUES.find((m) => m.id === cw.def.mythicId);
    if (tpl) { mythic = buildMythicItem(tpl, Math.max(41, state.maxStageReached || 41)); gave.push(`🌌專屬神話「${tpl.name}」`); }
  }
  return { ok: true, rewarded: true, first, gave, mythic };
}

/** 通關限時挑戰：每個挑戰第一次通關給獎勵（外觀旗標、魂晶、符文、保護石）；之後只更新最佳時間 */
export function claimChallengeClear(state, id, clearMs, rng = Math.random, ts = Date.now()) {
  ensureInstances(state, ts);
  const c = CHALLENGES.find((x) => x.id === id);
  if (!c) return { ok: false };
  const cl = state.playStats.challenges.cleared;
  const first = !cl[id];
  const ms = Math.max(1, Math.floor(clearMs));
  if (first || ms < cl[id]) cl[id] = ms;
  state.playStats.challengeClears = (state.playStats.challengeClears || 0) + 1;
  const gave = [];
  if (first) {
    const R = CHALLENGE_REWARD;
    state.soulCrystals = (state.soulCrystals || 0) + R.crystals; gave.push(`🔮魂晶×${R.crystals}`);
    state.protectStones = (state.protectStones || 0) + R.protectStones; gave.push(`🛡️保護石×${R.protectStones}`);
    for (let i = 0; i < R.runeCount; i++) { const r = runeReward(state, R.runeTier, rng); if (r) gave.push(r); }
    state.playStats.unlocks = state.playStats.unlocks || {}; state.playStats.unlocks.challenge_any = true; state.playStats.unlocks['challenge_' + id] = true;
  } else gave.push('已通關過，更新最佳時間');
  return { ok: true, first, gave, bestMs: cl[id] };
}

export { WEEKLY, WEEKLY_BOSSES, CHALLENGES };
