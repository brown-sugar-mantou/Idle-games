// V388 M1b 第六批：掉落類三個系統（材料翻倍器、幸運骰、氣運偷竊之手）。
// 範圍定義（使用者交給我決定）：「材料」＝符文掉落；每小時有上限；完全不動神話機率與裝備掉落率。
import { registerImpl } from '../CheatSystemRegistry.js?v=399';

const lerp = (a, b, tier) => a + (b - a) * (Math.max(0, Math.min(9, tier)) / 9);

// 材料翻倍器（onDrop，kind 'rune'）：符文掉落沒中時，再額外擲一次（等於符文掉落率約 ×2）；額外擲中的符文每小時最多 6 個
export const MATERIAL_DOUBLER = { capPerHour: [6, 10] };
registerImpl('material_doubler', { hooks: {
  onDrop: (ctx, api) => (ctx.kind === 'rune' ? { extraRoll: true, capPerHour: Math.round(lerp(MATERIAL_DOUBLER.capPerHour[0], MATERIAL_DOUBLER.capPerHour[1], api.tier)) } : null),
} });

// 幸運骰（onDrop，kind 'item'）：每 N 件裝備掉落中，第 N 件保底至少「稀有」品質（N 由 15 隨階級降到 9）。
// 只替換普通／魔法品質的那一件；神話機率與一般掉落率完全不變（保底重擲遇到神話會丟棄再擲）
export const LUCKY_DICE = { every: [15, 9], minRarity: 'rare' };
registerImpl('lucky_dice', { hooks: {
  onDrop: (ctx, api) => {
    if (ctx.kind !== 'item') return null;
    const every = Math.round(lerp(LUCKY_DICE.every[0], LUCKY_DICE.every[1], api.tier));
    return (Number(ctx.sinceLast) || 0) + 1 >= every ? { guarantee: LUCKY_DICE.minRarity, every } : { guarantee: null, every };
  },
} });

// 氣運偷竊之手（onAttack）：普通攻擊命中時 3% 機率偷到東西；每隻怪最多偷 1 次。
// 偷到的是一份小材料（粉塵）或 1 格藥水充能，各一半
export const LUCK_THIEF = { chance: 0.03 };
registerImpl('luck_thief', { hooks: {
  onAttack: (ctx) => (!ctx.stolen && !ctx.isProc && Math.random() < LUCK_THIEF.chance ? { steal: true } : null),
} });

// ===== V389 第七批：召喚類（自律砲台廠、限額亡靈爐）=====
// 掛鉤只回傳設定值；實體由 BattleScene 的 _sysSummons 管理（輕量：1 張發光貼圖＋定時傷害，不做路徑與血條）。
// 兩個系統各有獨立上限 2，全場召喚物（含職業原有召喚）不共用額度。

// 自律砲台廠（onTick）：英雄站樁 3 秒後架設砲台（V394：依劇情「換位置需三秒重新校準」由 1.5 秒改 3 秒），最多 2 座，每座存活 20 秒，每 1.2 秒對 320 像素內最近的怪打 8% 攻擊力；架設間隔 6 秒
export const AUTO_TURRET = { standMs: 3000, cap: 2, lifeMs: 20000, intervalMs: 1200, range: 320, atkPct: 8, buildIcdMs: 6000 };
registerImpl('auto_turret', { hooks: {
  onTick: (ctx, api) => ((Number(ctx.standMs) || 0) >= AUTO_TURRET.standMs && api.icd('build', AUTO_TURRET.buildIcdMs) ? { turret: { ...AUTO_TURRET } } : null),
} });

// 限額亡靈爐（onKill）：擊殺時 30% 機率召喚 1 隻暗影隨從，最多 2 隻，存活 15 秒，每 1.5 秒對最近的怪打 10% 攻擊力
export const UNDEAD_FURNACE = { chance: 0.30, cap: 2, lifeMs: 15000, intervalMs: 1500, range: 360, atkPct: 10 };
registerImpl('undead_furnace', { hooks: {
  onKill: () => (Math.random() < UNDEAD_FURNACE.chance ? { minion: { ...UNDEAD_FURNACE } } : null),
} });

// ===== V390 第八批：鏡像雙重詠 =====
// 鏡像雙重詠（onSkillCast）：施放技能後，把該次技能在 0.95 秒內實際打出的傷害，按目標各複製 45% 再打一次（只複製傷害，
// 不複製回魔、冷卻縮減、召喚、增益等副作用，也不吃第二次護甲減傷）；ICD 6 秒，鏡像本身不會再觸發鏡像。
export const MIRROR_CAST = { pct: 45, windowMs: 950, icdMs: 6000 };
registerImpl('mirror_cast', { hooks: {
  onSkillCast: (ctx, api) => (api.icd('mirror', MIRROR_CAST.icdMs) ? { mirror: { pct: MIRROR_CAST.pct, windowMs: MIRROR_CAST.windowMs } } : null),
} });
