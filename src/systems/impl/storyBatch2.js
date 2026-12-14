// V398 S6 第 2 批：幸運累積簽到機、點石成金煉成陣、元素異常共振、經驗蓄能壓級鎖。數值對應 src/data/systems/simModels.js。
import { registerImpl } from '../CheatSystemRegistry.js?v=399';
import { luckPct, goldForgeAtkPct, GOLD_FORGE, burstActive } from '../../logic/sysStory2.js?v=399';

const lerp = (a, b, tier) => a + (b - a) * Math.max(0, Math.min(9, tier || 0)) / 9;

// 幸運累積簽到機（onDrop，kind 'item'）：回傳「額外擲幾次」＝幸運值％÷100；擲到更高稀有度就換掉原本的掉落
registerImpl('luck_stack', { hooks: {
  onDrop: (ctx, api) => (ctx.kind === 'item' ? { luckRolls: luckPct(ctx.stacks, api.tier) / 100, track: true } : null),
} });

// 點石成金煉成陣（onDrop kind 'smelt'＝熔煉白藍裝備、modifyStats＝持有金幣轉攻擊％）
registerImpl('gold_forge', { hooks: {
  onDrop: (ctx, api) => (ctx.kind === 'smelt' && GOLD_FORGE.rarities.includes(ctx.rarity) ? { smeltMult: lerp(GOLD_FORGE.smeltMult[0], GOLD_FORGE.smeltMult[1], api.tier) } : null),
  modifyStats: (ctx) => { const p = goldForgeAtkPct(ctx && ctx.gold); return p > 0 ? { atkPct: Math.round(p * 100) / 100 } : null; },
} });

// 元素異常共振（onAttack）：命中疊元素層數，疊滿引發爆破；層數、冷卻由戰鬥場景處理
export const ELEMENT_RESONANCE = { elements: ['burn', 'freeze', 'shock', 'poison'], stacks: [6, 4], burstAtkPct: [90, 180], splashPct: 60, splashTargets: 3, splashRange: 170, icdMs: 5000 };
registerImpl('element_resonance', { hooks: {
  onAttack: (ctx, api) => ({ resonance: { elements: ELEMENT_RESONANCE.elements, stacks: Math.round(lerp(ELEMENT_RESONANCE.stacks[0], ELEMENT_RESONANCE.stacks[1], api.tier)), burstAtkPct: lerp(ELEMENT_RESONANCE.burstAtkPct[0], ELEMENT_RESONANCE.burstAtkPct[1], api.tier), splashPct: ELEMENT_RESONANCE.splashPct, splashTargets: ELEMENT_RESONANCE.splashTargets, splashRange: ELEMENT_RESONANCE.splashRange, icdMs: ELEMENT_RESONANCE.icdMs } }),
} });

// 經驗蓄能壓級鎖（modifyStats）：爆發期間全屬性（攻擊／護甲／生命）加成
registerImpl('xp_bank', { hooks: {
  modifyStats: (ctx) => { const xb = ctx && ctx.isekai && ctx.isekai.xpbank; return burstActive(xb, (ctx && ctx.now) || Date.now()) ? { atkPct: xb.pct, armorPct: xb.pct, hpPct: xb.pct } : null; },
} });
