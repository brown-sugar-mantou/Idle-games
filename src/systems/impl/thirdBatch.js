// V385 M1b 第三批：不需要召喚實體的 4 個系統（掉落／強化／受傷／攻擊）。
// 數值對應 src/data/systems/simModels.js；階級 tier 0～9 隨章節成長，封頂值固定。
import { registerImpl } from '../CheatSystemRegistry.js?v=400';

const lerp = (a, b, tier) => a + (b - a) * (Math.max(0, Math.min(9, tier)) / 9);

// 靈魂收割（onKill）：擊殺精英／首領回復最大生命 2%（階級 0～9：1.5%～2%，封頂 2%）
export const SOUL_REAPER = { healPct: [1.5, 2] };
registerImpl('soul_reaper', { hooks: {
  onKill: (ctx, api) => (ctx.elite ? { healPct: Math.min(SOUL_REAPER.healPct[1], lerp(SOUL_REAPER.healPct[0], SOUL_REAPER.healPct[1], api.tier)) } : null),
} });

// 狩獵標記（onAttack）：每次命中精英／首領疊 1 層標記，每層 +3% 傷害，最多 5 層（+15%）
export const HUNT_MARK = { perStackPct: 3, maxStacks: 5 };
registerImpl('hunt_mark', { hooks: {
  onAttack: (ctx) => (ctx.elite ? { huntMark: { perStackPct: HUNT_MARK.perStackPct, maxStacks: HUNT_MARK.maxStacks } } : null),
} });

// 瀕死鎖血核（onDamageTaken）：受傷後生命低於 30% 時，3 秒內護盾（最大生命 15%）＋額外吸血 10%；ICD 45 秒
export const LAST_STAND = { hpBelowPct: 30, shieldPct: 15, lifestealPct: 10, durationMs: 3000, icdMs: 45000 };
registerImpl('last_stand_core', { hooks: {
  onDamageTaken: (ctx, api) => {
    const maxHp = Number(ctx.maxHp) || 0, hpAfter = Number(ctx.hpAfter);
    if (!(maxHp > 0) || !Number.isFinite(hpAfter) || hpAfter <= 0 || hpAfter >= maxHp * LAST_STAND.hpBelowPct / 100) return null;
    if (!api.icd('laststand', LAST_STAND.icdMs)) return null;
    return { lastStand: { shieldPct: LAST_STAND.shieldPct, lifestealPct: LAST_STAND.lifestealPct, durationMs: LAST_STAND.durationMs } };
  },
} });

// 賭徒籌碼（onEnhance，phase 'refund'）：裝備強化失敗時 20% 機率退還該次全部粉塵與一半金幣
export const GAMBLER_CHIP = { chance: 0.20, goldRefundPct: 50 };
registerImpl('gambler_chip', { hooks: {
  onEnhance: (ctx) => (ctx.phase === 'refund' && Math.random() < GAMBLER_CHIP.chance ? { refund: { dustPct: 100, goldPct: GAMBLER_CHIP.goldRefundPct } } : null),
} });
