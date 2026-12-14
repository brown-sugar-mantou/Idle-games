// V393 S4：系統委託（systemBounty，純邏輯）。
// 每個已實作的系統有 2 個委託模板（Gemini 文案 bountyTemplates），輪流展開成 24 階；全部完成且 Lv.100 後進入無盡懸賞。
// 一次只有「目前這一階」在計數（從接到那一刻起算，不回溯），達成後 ready＝true，玩家按提示領取（靜默紅點，不彈窗）。
// 旗標 isekai 關閉、或系統沒有對應的目標表時，所有函式都直接略過。
import { isFeatureOn } from '../config/featureFlags.js?v=400';
import SYSTEMS from '../data/story/isekai/systems.js?v=400';
import { BOUNTY_GOALS, BOUNTY_TIERS, BOUNTY_INF_LEVEL, bountyGateLv } from '../data/story/isekai/bountyGoals.js?v=400';

const on = (s) => isFeatureOn('isekai') && !!s?.isekai;
const chapterReached = (s) => Math.max(1, Math.ceil(Math.max(1, s.maxStageReached || s.stage || 1) / 10));

const _sysCache = {};
export function bountySystem(state) {
  const id = state?.isekai?.system?.id;
  if (!id) return null;
  if (_sysCache[id] === undefined) _sysCache[id] = SYSTEMS.find((s) => s.engineId === id) || null;
  return _sysCache[id];
}
export const hasBounty = (state) => { const s = bountySystem(state); return !!s && s.bountyTemplates.every((t) => BOUNTY_GOALS[t.type]); };

// 數量取整：20 以上只留 2 位有效數字（讓畫面上是「120」「2400」而不是「117」「2381」）
function snap(v) {
  if (v < 20) return Math.max(1, Math.round(v));
  const p = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / p) * p;
}
function countOf(g, k, inf = 0) {
  const t = Math.max(0, Math.min(11, k - 1)) / 11;
  let v = g.mode === 'lin' ? g.lo + (g.hi - g.lo) * t : g.lo * Math.pow(g.hi / g.lo, t);
  if (inf > 0) v = g.mode === 'lin' ? g.hi + Math.min(inf, 20) : g.hi * (1 + 0.1 * Math.min(inf, 30));   // 無盡：第 12 次再往上
  return g.mode === 'lin' ? Math.round(v) : snap(v);
}

/** 第 idx 個委託的定義（idx＝已完成階數；≥ BOUNTY_TIERS 時是無盡懸賞，用 inf 決定第幾個）。沒有就回 null。 */
export function bountyDef(state, idx, inf = 0) {
  const sys = bountySystem(state);
  if (!sys || !hasBounty(state)) return null;
  const infinite = idx >= BOUNTY_TIERS;
  const n = infinite ? inf : idx;
  const tpl = sys.bountyTemplates[n % sys.bountyTemplates.length];
  const g = BOUNTY_GOALS[tpl.type];
  const k = infinite ? 12 : Math.floor(idx / sys.bountyTemplates.length) + 1;
  const count = countOf(g, k, infinite ? inf + 1 : 0);
  const fill = (s) => s.replace(/\{count\}/g, String(count)).replace(/\{tier\}/g, String(k));
  const hasTier = /\{tier\}/.test(tpl.title);
  const title = infinite ? `${fill(tpl.title).replace(/・第\s*\d+\s*階/, '')}・無盡 ${inf + 1}` : (hasTier ? fill(tpl.title) : `${tpl.title}・第 ${k} 回`);
  return {
    idx, infinite, type: tpl.type, key: g.key, state: !!g.state, streak: !!g.streak, n: count, title,
    desc: fill(tpl.desc), comment: tpl.comment, pool: tpl.rewardPool, lv: infinite ? BOUNTY_INF_LEVEL : bountyGateLv(idx),
    persona: sys.persona || '', systemName: sys.name,
  };
}

function current(state) {
  const b = state.isekai.bounty;
  return bountyDef(state, b.done >= BOUNTY_TIERS ? BOUNTY_TIERS : b.done, b.inf);
}
const unlocked = (state, d) => (state.level || 1) >= d.lv;
function counting(state) {
  if (!on(state) || state.isekai.awakening?.stage === undefined || !state.isekai.bounty) return null;
  const d = current(state);
  if (!d || state.isekai.bounty.ready || !unlocked(state, d)) return null;
  return d;
}
function finish(state, d) { if (state.isekai.bounty.cur >= d.n) { state.isekai.bounty.cur = d.n; state.isekai.bounty.ready = true; return true; } return true; }

/** 收到一個事件（key 與 sysArc 的計數器同名）。回傳 true＝有進度變化。 */
export function bountyNote(state, key, n = 1) {
  const d = counting(state);
  if (!d || d.state || d.streak || d.key !== key) return false;
  const b = state.isekai.bounty;
  b.cur = Math.min(d.n, (b.cur || 0) + n);
  return finish(state, d);
}
/** 連續無死亡清波（取歷史最大值） */
export function bountyStreak(state, streak) {
  const d = counting(state);
  if (!d || !d.streak) return false;
  const b = state.isekai.bounty;
  if (streak <= (b.cur || 0)) return false;
  b.cur = Math.min(d.n, streak);
  return finish(state, d);
}
/** 讀裝備現況的委託（最高強化等級）。可定期呼叫；強化後也呼叫 */
export function bountyCheckState(state) {
  const d = counting(state);
  if (!d || !d.state) return false;
  const gear = [...Object.values(state.equipment || {}), ...(state.inventory || [])].filter((i) => i && i.slot);
  const v = Math.min(d.n, d.key === 'st_gold' ? Math.max(0, Math.floor(Number(state.gold) || 0)) : Math.max(0, ...gear.map((i) => i.upgradeLevel || 0)));   // V398：st_gold＝持有金幣
  const b = state.isekai.bounty;
  if (v <= (b.cur || 0)) return false;
  b.cur = v;
  return finish(state, d);
}

/** 給畫面用 */
export function bountyView(state) {
  if (!on(state) || !hasBounty(state) || !state.isekai.bounty) return null;
  const b = state.isekai.bounty;
  const d = current(state);
  if (!d) return null;
  const allDone = b.done >= BOUNTY_TIERS;
  const lock = !unlocked(state, d);
  return {
    done: b.done, total: BOUNTY_TIERS, inf: b.inf, infinite: d.infinite, ready: !!b.ready, locked: lock, lockLv: d.lv,
    title: d.title, desc: d.desc, comment: d.comment, cur: Math.min(d.n, b.cur || 0), n: d.n, pool: d.pool, allDone,
  };
}

/** 獎勵（純計算，不改 state）：金幣、粉塵一定有；獎勵池的道具依劇情用語對照發放（見 docs §5） */
export function bountyReward(state, d) {
  const ch = chapterReached(state);
  const i = d.infinite ? BOUNTY_TIERS + (state.isekai.bounty.inf || 0) : d.idx;
  const gold = Math.round(120 * ch * ch * (1 + i / 10));
  const dust = 10 * ch + Math.min(i, 60) * 2;
  const r = { gold, dust, protectStones: 0, soulCrystals: 0, item: null };
  const pick = d.pool[i % d.pool.length] || '';
  if (/保護石/.test(pick)) r.protectStones = /神鑄|高階/.test(pick) ? 3 : 1;
  else if (/強化石/.test(pick)) r.dust += Math.round(5 * ch * (/傳說/.test(pick) ? 8 : /高階/.test(pick) ? 3 : 1));
  else if (/金幣袋/.test(pick)) r.gold += gold;
  else if (/魂晶|靈魂結晶/.test(pick)) r.soulCrystals = 1;
  else r.item = pick;   // 材料／零件類：劇情道具，只顯示不進背包（避免新增上百種材料）
  r.pick = pick;
  return r;
}

/** 玩家領取。回傳 { title, comment, reward, next } 或 null */
export function claimBounty(state) {
  const b = state.isekai?.bounty;
  if (!on(state) || !b || !b.ready) return null;
  const d = current(state);
  if (!d) return null;
  const reward = bountyReward(state, d);
  state.gold = (state.gold || 0) + reward.gold;
  state.dust = (state.dust || 0) + reward.dust;
  if (reward.protectStones) state.protectStones = (state.protectStones || 0) + reward.protectStones;
  if (reward.soulCrystals) state.soulCrystals = (state.soulCrystals || 0) + reward.soulCrystals;
  if (d.infinite) b.inf += 1; else b.done += 1;
  b.cur = 0; b.ready = false;
  return { title: d.title, comment: d.comment, reward, next: current(state) };
}
