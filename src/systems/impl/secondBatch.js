// V383 M1b 第二批：把其餘掛鉤各接一個代表系統（擊殺、受傷、死亡、任務、屬性、每幀、離線、施放）。
// 數值對應 src/data/systems/simModels.js；階級 tier 0～9 隨章節成長，封頂值固定。
import { registerImpl } from '../CheatSystemRegistry.js?v=400';

const lerp = (a, b, tier) => a + (b - a) * (Math.max(0, Math.min(9, tier)) / 9);

// 經驗結晶（onKill）：擊殺 2%～3% 機率掉結晶，額外經驗 = 該怪經驗 ×3；每 30 秒最多 1 顆（約每分鐘 2 顆）
export const EXP_CRYSTAL = { chance: [0.02, 0.03], expMult: 3, icdMs: 30000 };
registerImpl('exp_crystal', { hooks: {
  onKill: (ctx, api) => {
    if (!(Math.random() < lerp(EXP_CRYSTAL.chance[0], EXP_CRYSTAL.chance[1], api.tier))) return null;
    if (!api.icd('crystal', EXP_CRYSTAL.icdMs)) return null;
    return { expMult: EXP_CRYSTAL.expMult };
  },
} });

// 荊棘反噬（onDamageTaken）：反彈受到傷害的 20%，單次不超過最大生命 5%
export const THORN = { pct: 20, maxHpPct: 5 };
registerImpl('thorn_reflect', { hooks: {
  onDamageTaken: (ctx) => {
    const dmg = Number(ctx.dmg) || 0, maxHp = Number(ctx.maxHp) || 0;
    if (dmg <= 0 || maxHp <= 0) return null;
    return { reflect: Math.max(1, Math.round(Math.min(dmg * THORN.pct / 100, maxHp * THORN.maxHpPct / 100))) };
  },
} });

// 命運硬幣（onDeath）：戰死時 20%～30% 機率免死，回復 30% 生命；每 10 分鐘最多 1 次
export const FATE_COIN = { chance: [0.20, 0.30], revivePct: 30, icdMs: 600000 };
registerImpl('fate_coin', { hooks: {
  onDeath: (ctx, api) => {
    if (!(Math.random() < lerp(FATE_COIN.chance[0], FATE_COIN.chance[1], api.tier))) return null;
    if (!api.icd('revive', FATE_COIN.icdMs)) return null;
    return { revivePct: FATE_COIN.revivePct };
  },
} });

// 任務獎勵加成（onQuest）：任務資源獎勵（魂晶、粉塵、寵物精華）+20%，不含保護石、符文與裝備
export const QUEST_BONUS = { pct: 20 };
registerImpl('quest_bonus', { hooks: {
  onQuest: (ctx) => (ctx.phase === 'reward' ? { rewardMult: 1 + QUEST_BONUS.pct / 100 } : null),
} });

// 暴擊核心（modifyStats）：暴擊率 +28、暴擊傷害 +25、攻速 −20%（走 statCalc 車道，總暴擊率仍受 85% 上限）
export const CRIT_CORE = { critRate: 28, critDmg: 25, atkSpeedPct: -20 };
registerImpl('crit_core', { hooks: { modifyStats: () => ({ ...CRIT_CORE }) } });

// 護盾發生器（onTick）：脫戰 5 秒後生成 10% 最大生命護盾；每 30 秒最多一次，已有護盾時不疊
export const SHIELD_GEN = { shieldPct: 10, outOfCombatMs: 5000, icdMs: 30000 };
registerImpl('shield_gen', { hooks: {
  onTick: (ctx, api) => {
    if (ctx.shieldActive || (ctx.outOfCombatMs || 0) < SHIELD_GEN.outOfCombatMs) return null;
    if (!api.icd('shield', SHIELD_GEN.icdMs)) return null;
    return { shieldPct: SHIELD_GEN.shieldPct };
  },
} });

// 離線加速鐘（onOffline）：離線金幣與經驗 +15%～+35%（只加金幣與經驗，不影響掉落）
export const OFFLINE_CLOCK = { pct: [15, 35] };
registerImpl('offline_clock', { hooks: {
  onOffline: (ctx, api) => ({ pct: Math.min(OFFLINE_CLOCK.pct[1], lerp(OFFLINE_CLOCK.pct[0], OFFLINE_CLOCK.pct[1], api.tier)) }),
} });

// 冷卻回溯（onSkillCast）：施放技能後 30% 機率讓其他技能冷卻縮短 2 秒；ICD 8 秒（V394：對齊 SYS-19 冷卻節拍器文案，原 10%／1 秒）
export const COOLDOWN_REWIND = { chance: 0.30, refundMs: 2000, icdMs: 8000 };
registerImpl('cooldown_rewind', { hooks: {
  onSkillCast: (ctx, api) => {
    if (!(Math.random() < COOLDOWN_REWIND.chance)) return null;
    if (!api.icd('rewind', COOLDOWN_REWIND.icdMs)) return null;
    return { cdRefundMs: COOLDOWN_REWIND.refundMs };
  },
  // V397：SYS-19 冷卻節拍器的「擊殺」那一半（與施放共用同一個 8 秒內部冷卻）
  onKill: (ctx, api) => {
    if (!(Math.random() < COOLDOWN_REWIND.chance)) return null;
    if (!api.icd('rewind', COOLDOWN_REWIND.icdMs)) return null;
    return { cdRefundMs: COOLDOWN_REWIND.refundMs };
  },
} });
