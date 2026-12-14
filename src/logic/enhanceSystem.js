import { BALANCE } from '../data/balance.js?v=400';
import { sysEmit } from '../systems/runtime.js?v=400';

// 裝備與寵物統一強化系統 (v86)；v329 起係數集中在 data/balance.js；V333 加入 +11～+20「突破」與鐵匠費用函式
// 成功率：+1~+5 (100%)、+6 (40%)、+7 (30%)、+8 (20%)、+9 (10%)、+10 (1%)；突破 +11～+20 見 balance.enhance.rates
export const ENHANCE_RATES = BALANCE.enhance.rates;
export const MAX_ENHANCE_LEVEL = BALANCE.enhance.max;
export const SOFT_MAX_ENHANCE = BALANCE.enhance.softMax;

/** 此等級再往上是否屬於突破階段 */
export function isBreakthroughLv(lv = 0) { return lv >= SOFT_MAX_ENHANCE; }

/** 基礎成功率（%，不含保底） */
export function getEnhanceRate(currentLv = 0) {
  if (currentLv >= MAX_ENHANCE_LEVEL) return 0;
  return ENHANCE_RATES[Math.max(0, currentLv)] ?? 1;
}

/** 含連續失敗保底加成的實際成功率（%）；entity 可省略 */
export function getEffectiveEnhanceRate(entity) {
  const lv = entity?.upgradeLevel || 0;
  const base = getEnhanceRate(lv);
  if (!isBreakthroughLv(lv) || base <= 0) return base;
  const b = BALANCE.enhance.breakthrough;
  return Math.min(100, base + Math.min(b.pityCap, (entity?.enhFails || 0) * b.pityStep));
}

/** 強化等級帶來的乘數：+10 以內每級 equipPerLv，突破後每級 breakthrough.equipPerLv */
export function equipEnhanceMult(lv = 0) {
  const e = BALANCE.enhance;
  const l = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, lv || 0));
  return 1 + Math.min(l, SOFT_MAX_ENHANCE) * e.equipPerLv + Math.max(0, l - SOFT_MAX_ENHANCE) * e.breakthrough.equipPerLv;
}
export function petEnhanceMult(lv = 0) {
  const e = BALANCE.enhance;
  const l = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, lv || 0));
  return 1 + Math.min(l, SOFT_MAX_ENHANCE) * e.petPerLv + Math.max(0, l - SOFT_MAX_ENHANCE) * e.breakthrough.petPerLv;
}

export function getEquipEnhanceCost(item, state) {
  const lv = item?.upgradeLevel || 0;
  const c = BALANCE.enhance.equip;
  const br = BALANCE.enhance.breakthrough;
  const over = Math.max(0, lv - SOFT_MAX_ENHANCE + 1);
  const gold = Math.round((c.goldBase * Math.pow(c.goldGrowth, lv) + (item?.level || 1) * c.goldPerItemLevel) * Math.pow(br.goldMult, over));
  const dust = lv >= c.dustFromLv ? Math.round(c.dustBase * Math.pow(c.dustGrowth, lv - (c.dustFromLv - 1)) * Math.pow(br.dustMult, over)) : 0;
  // 穿越重構：強化保底儀等會改變強化金幣（state 沒傳＝不套用；旗標關閉時 sysEmit 回傳 null）
  const _sys = state ? sysEmit(state, 'onEnhance', { phase: 'cost', lv, item }) : null;
  return { gold: Math.round(gold * ((_sys && _sys.goldMult) || 1)), dust };
}

export function getPetEnhanceCost(pet) {
  const lv = pet?.upgradeLevel || 0;
  const c = BALANCE.enhance.pet;
  const br = BALANCE.enhance.breakthrough;
  const over = Math.max(0, lv - SOFT_MAX_ENHANCE + 1);
  const rarMult = c.rarityMult[pet?.rarity] || 1;
  const gold = Math.round(c.goldBase * Math.pow(c.goldGrowth, lv) * rarMult * Math.pow(br.goldMult, over));
  const essence = Math.round((c.essenceBase + lv * c.essencePerLv * rarMult) * Math.pow(br.essenceMult, over));
  return { gold, essence };
}

export function rollEnhance(entity, useProtectStone, gameState) {
  const lv = entity.upgradeLevel || 0;
  if (lv >= MAX_ENHANCE_LEVEL) return { maxed: true };
  const breakthrough = isBreakthroughLv(lv);
  const rate = getEffectiveEnhanceRate(entity);
  const ok = Math.random() * 100 < rate;
  if (gameState && gameState.playStats) gameState.playStats.enhanceTries = (gameState.playStats.enhanceTries || 0) + 1; // V340：每日任務計數
  if (ok) {
    entity.upgradeLevel = lv + 1;
    if (entity.enhFails) entity.enhFails = 0;
    return { ok: true, prevLv: lv, newLv: entity.upgradeLevel, rate, protectedUsed: false, demoted: false, breakthrough };
  }
  if (breakthrough) entity.enhFails = (entity.enhFails || 0) + 1;
  // v322: 保護石只在「+6 以上強化失敗」時消耗（商店說明如此）。
  // 原本在擲骰前就先扣，連強化成功、以及 +5→+6（本來就不會降階）也被白白消耗。
  let protectedUsed = false;
  if (lv >= BALANCE.enhance.protectFromLv && useProtectStone && (gameState?.protectStones || 0) > 0) {
    gameState.protectStones -= 1;
    protectedUsed = true;
  }
  const dChance = breakthrough ? BALANCE.enhance.breakthrough.demoteChance : BALANCE.enhance.demoteChance;
  const dFloor = breakthrough ? BALANCE.enhance.breakthrough.demoteFloor : BALANCE.enhance.demoteFloor;
  let demoted = false;
  // 穿越重構：強化保底儀等可讓這次失敗不降級（旗標關閉或沒有系統時為 null，行為不變）
  const _guard = (gameState && lv >= BALANCE.enhance.protectFromLv && !protectedUsed) ? sysEmit(gameState, 'onEnhance', { phase: 'fail', lv, breakthrough, item: entity }) : null;
  if (lv >= BALANCE.enhance.protectFromLv && !protectedUsed && !(_guard && _guard.noDemote) && Math.random() < dChance) {
    entity.upgradeLevel = Math.max(dFloor, lv - 1);
    demoted = entity.upgradeLevel < lv;
  }
  return { ok: false, prevLv: lv, newLv: entity.upgradeLevel || 0, rate, protectedUsed, demoted, breakthrough };
}

/** 穿越重構：裝備強化失敗後的退款（賭徒籌碼）。旗標關閉或沒有系統時回傳 null、不動任何資源。 */
export function applyEnhanceRefund(gameState, res, cost) {
  if (!gameState || !res || res.ok || res.maxed) return null;
  const r = sysEmit(gameState, 'onEnhance', { phase: 'refund' });
  if (!r || !r.refund) return null;
  const dust = Math.round((cost.dust || 0) * r.refund.dustPct / 100);
  const gold = Math.round((cost.gold || 0) * r.refund.goldPct / 100);
  gameState.dust = (gameState.dust || 0) + dust;
  gameState.gold = (gameState.gold || 0) + gold;
  return { dust, gold };
}

// ---- 鐵匠：詞綴重擲與重鑄費用（V333）----

/** 洗鍊全部詞綴（可鎖定一條）的費用 */
export function getRerollAllCost(item, locked = false) {
  const c = BALANCE.forge.rerollAll;
  const hi = item?.rarity === 'legendary' || item?.rarity === 'set' || item?.rarity === 'mythic' ? c.highRarityMult : 1;
  const base = Math.max(c.minGold, (item?.level || 1) * c.goldPerLv * hi);
  return { gold: Math.round(locked ? base * c.lockMult : base), dust: locked ? c.lockDust : 0 };
}

/** 單條詞綴重擲費用：每件裝備依已重擲次數遞增 */
export function getRerollOneCost(item) {
  const c = BALANCE.forge.rerollOne;
  const n = Math.min(c.countCap, item?.rerollCount || 0);
  const gold = Math.round(Math.max(c.minGold, (item?.level || 1) * c.goldPerLv) * Math.pow(c.growth, n));
  const dust = c.dustBase + c.dustPerCount * n;
  return { gold, dust };
}

/** 重鑄（換新底材）費用 */
export function getReforgeCost(item) {
  const c = BALANCE.forge.reforge;
  const mult = item?.rarity === 'legendary' || item?.rarity === 'set' ? 2 : 1;
  return { gold: Math.round(Math.max(c.minGold, (item?.level || 1) * c.goldPerLv) * mult), dust: Math.round((c.dustBase + (item?.level || 1) * c.dustPerLv) * mult) };
}

/** 重鑄後保留的強化等級 */
export function reforgeKeptLevel(lv = 0) {
  return Math.floor((lv || 0) * BALANCE.forge.reforge.keepPct);
}
