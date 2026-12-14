// V382 穿越重構：抽開局系統（三選一）。確定性：同一組 (runSeed, rollIndex) 永遠得到同一組結果。
// 規則（見 docs/isekai-systems-30.md §3）：
// - 稀有度只影響機率：常見 60／稀有 30／傳說 10；強度由平衡模擬拉平
// - 三張卡至少 2 種分類；至少 1 張「新手友善」
// - 近 3 輪抽過的系統權重 −50%
// - 重骰：序號 +1，且排除目前已顯示的三張
import { SYSTEMS } from '../data/systems/index.js?v=400';
import { rngFor } from './seededRng.js?v=400';

export const LIVE_BATCH = 0; // 目前上線批次：0＝只有常見（15 個）、1＝＋稀有、2＝＋傳說
export const RARITY_WEIGHT = { 1: 60, 2: 30, 3: 10 };

function weightedPick(rng, pool, weightOf) {
  let total = 0;
  for (const s of pool) total += weightOf(s);
  let r = rng() * total;
  for (const s of pool) { r -= weightOf(s); if (r < 0) return s; }
  return pool[pool.length - 1];
}

export function drawSystemChoices({ runSeed, rollIndex = 0, recent = [], exclude = [], liveBatch = LIVE_BATCH, count = 3, only = null } = {}) {
  const ex = new Set(exclude);
  const rc = new Set((recent || []).slice(-3));
  const onlySet = only ? new Set(only) : null;
  const pool = SYSTEMS.filter((s) => (onlySet ? onlySet.has(s.id) : s.batch <= liveBatch) && !ex.has(s.id));
  const need = Math.min(count, pool.length);
  const rng = rngFor(runSeed, rollIndex);
  // 權重以「稀有度」為單位（60／30／10），同一稀有度內平均分配
  const tierN = { 1: 0, 2: 0, 3: 0 };
  for (const s of pool) tierN[s.rarity]++;
  const wOf = (s) => (RARITY_WEIGHT[s.rarity] / tierN[s.rarity]) * (rc.has(s.id) ? 0.5 : 1);
  let best = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const left = pool.slice(); const pick = [];
    while (pick.length < need) {
      const s = weightedPick(rng, left, wOf);
      pick.push(s); left.splice(left.indexOf(s), 1);
    }
    const cats = new Set(pick.map((s) => s.cat));
    const okCat = need < 3 || cats.size >= 2;
    const okFriendly = pick.some((s) => s.friendly) || !pool.some((s) => s.friendly); // 池內沒有新手友善系統時不強求
    best = pick;
    if (okCat && okFriendly) break;
  }
  return { ids: best.map((s) => s.id), nextRollIndex: rollIndex + 1 };
}
