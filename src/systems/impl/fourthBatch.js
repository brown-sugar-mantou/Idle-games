// V386 M1b 第四批：擊殺連鎖、連鎖閃電核、毒霧領域、時間減速場（戰鬥型，不需要召喚實體）。
// 掛鉤只回傳「設定值」，狀態（層數、計時）放在 BattleScene，方便存檔重進後重置、也方便測試。
import { registerImpl } from '../CheatSystemRegistry.js?v=399';

// 擊殺連鎖（onKill）：3 秒內連續擊殺，每層攻速 +4%，最多 5 層（+20%）；斷鏈歸零
export const KILL_CHAIN = { perStackPct: 4, maxStacks: 5, windowMs: 3000 };
registerImpl('kill_chain', { hooks: { onKill: () => ({ killChain: { ...KILL_CHAIN } }) } });

// 連鎖閃電核（onKill）：擊殺時 25% 機率對附近最多 3 隻怪各造成 60% 攻擊力的閃電傷害；ICD 2 秒
export const CHAIN_LIGHTNING = { chance: 0.25, targets: 3, atkPct: 60, icdMs: 2000 };
registerImpl('chain_lightning', { hooks: {
  onKill: (ctx, api) => {
    if (!(Math.random() < CHAIN_LIGHTNING.chance)) return null;
    if (!api.icd('chain', CHAIN_LIGHTNING.icdMs)) return null;
    return { chain: { targets: CHAIN_LIGHTNING.targets, atkPct: CHAIN_LIGHTNING.atkPct } };
  },
} });

// 毒霧領域（onTick）：每秒對身邊 160 像素內的怪造成 8% 攻擊力毒傷，首領減半
export const POISON_MIST = { atkPctPerSec: 8, radius: 160, bossMult: 0.5 };
registerImpl('poison_mist', { hooks: { onTick: () => ({ mist: { ...POISON_MIST } }) } });

// 時間減速場（onDamageTaken）：受到單次 ≥ 最大生命 12% 的重擊時，300 像素內的怪減速 30%、持續 1.5 秒；ICD 20 秒
export const TIME_SLOW = { heavyHitPct: 12, radius: 300, slowPct: 30, durationMs: 1500, icdMs: 20000 };
registerImpl('time_slow', { hooks: {
  onDamageTaken: (ctx, api) => {
    const dmg = Number(ctx.dmg) || 0, maxHp = Number(ctx.maxHp) || 0;
    if (!(maxHp > 0) || dmg < maxHp * TIME_SLOW.heavyHitPct / 100) return null;
    if (!api.icd('timeslow', TIME_SLOW.icdMs)) return null;
    return { timeSlow: { radius: TIME_SLOW.radius, slowPct: TIME_SLOW.slowPct, durationMs: TIME_SLOW.durationMs } };
  },
} });
