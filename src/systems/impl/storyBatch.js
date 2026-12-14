// V397 S6 第 1 批：劇情新系統（屬性等價置換儀、首殺遺物探測儀、英靈分身投影、殺敵淬鍊血刃）。
// 數值對應 src/data/systems/simModels.js 與 docs/isekai-story-integration.md；階級 tier 0～9 線性成長，封頂值固定。
import { registerImpl } from '../CheatSystemRegistry.js?v=400';
import { bloodTotalPct, isChapterBoss } from '../../logic/sysStory.js?v=400';

const lerp = (a, b, tier) => a + (b - a) * Math.max(0, Math.min(9, tier || 0)) / 9;

// 屬性等價置換儀（modifyStats）：護甲打折（−30%～−60%），剩下的護甲按 40%～100% 轉成攻擊力，轉換量不超過基礎攻擊的 35%
export const STAT_SWAP = { armorPct: [-30, -60], armorToAtkPct: [40, 100], capPct: 35 };
registerImpl('stat_swap', { hooks: {
  modifyStats: (ctx, api) => ({ armorPct: lerp(STAT_SWAP.armorPct[0], STAT_SWAP.armorPct[1], api.tier), armorToAtkPct: lerp(STAT_SWAP.armorToAtkPct[0], STAT_SWAP.armorToAtkPct[1], api.tier), armorToAtkCapPct: STAT_SWAP.capPct }),
} });

// 首殺遺物探測儀（onKill）：擊殺章節首領（第 10、20… 關）時回報；是否為該章首次由 main.js 以存檔旗標判斷（每章限一次）
export const RELIC_PROBE = { dustPerChapter: 40, legendary: 1 };
registerImpl('relic_probe', { hooks: {
  onKill: (ctx) => (isChapterBoss(ctx.mob) ? { relic: { dustPerChapter: RELIC_PROBE.dustPerChapter, legendary: RELIC_PROBE.legendary } } : null),
} });

// 英靈分身投影（onTick）：戰鬥中每 18 秒投射 1 位英靈殘影，持續 8 秒，繼承 40%～60% 攻擊，每秒出手一次
export const SPIRIT_CLONE = { everyMs: 18000, lifeMs: 8000, cap: 1, intervalMs: 1000, range: 420, atkPct: [40, 60] };
registerImpl('spirit_clone', { hooks: {
  onTick: (ctx, api) => {
    if ((Number(ctx.outOfCombatMs) || 0) > 6000) return null;   // 沒在打架不浪費冷卻
    if (!api.icd('clone', SPIRIT_CLONE.everyMs)) return null;
    return { clone: { cap: SPIRIT_CLONE.cap, lifeMs: SPIRIT_CLONE.lifeMs, intervalMs: SPIRIT_CLONE.intervalMs, range: SPIRIT_CLONE.range, atkPct: lerp(SPIRIT_CLONE.atkPct[0], SPIRIT_CLONE.atkPct[1], api.tier) } };
  },
} });

// 殺敵淬鍊血刃（onKill 記一次擊殺、modifyStats 給攻擊％）：每章累積、每章軟上限 +1.0%～+2.5%、全局 +25% 紅線
registerImpl('blood_blade', { hooks: {
  onKill: () => ({ blood: true }),
  modifyStats: (ctx, api) => { const p = bloodTotalPct(ctx && ctx.isekai && ctx.isekai.blood, api.tier); return p > 0 ? { atkPct: Math.round(p * 1000) / 1000 } : null; },
} });
