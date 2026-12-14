// V338 階段 5：撿取過濾規則、神話重複掉落升級
import { BALANCE } from '../data/balance.js?v=399';
import { MYTHIC_UNIQUES } from '../data/items.js?v=399';

export const RARITY_RANK = { common: 0, magic: 1, rare: 2, legendary: 3, set: 4, mythic: 5 };
export const RULE_SLOTS = 3;

export function defaultRuleSet(i = 0) {
  return { name: `規則 ${i + 1}`, minRarity: 'rare', needAffixes: [], needMode: 'any', keepClass: false, keepPerfect: true };
}

export function defaultDropFilter() {
  return { enabled: false, active: 0, sets: Array.from({ length: RULE_SLOTS }, (_, i) => defaultRuleSet(i)) };
}

/** 修正舊檔／壞資料，回傳可安全使用的規則（就地修改 state.dropFilter） */
export function ensureDropFilter(state) {
  if (!state || typeof state !== 'object') return defaultDropFilter();
  const src = (state.dropFilter && typeof state.dropFilter === 'object') ? state.dropFilter : {};
  const out = defaultDropFilter();
  out.enabled = !!src.enabled;
  out.active = Math.max(0, Math.min(RULE_SLOTS - 1, Math.floor(Number(src.active) || 0)));
  const sets = Array.isArray(src.sets) ? src.sets : [];
  for (let i = 0; i < RULE_SLOTS; i++) {
    const r = (sets[i] && typeof sets[i] === 'object') ? sets[i] : {};
    const d = out.sets[i];
    d.name = typeof r.name === 'string' && r.name ? r.name.slice(0, 12) : d.name;
    d.minRarity = r.minRarity in RARITY_RANK && r.minRarity !== 'mythic' ? r.minRarity : d.minRarity;
    d.needAffixes = Array.isArray(r.needAffixes) ? [...new Set(r.needAffixes.filter((k) => typeof k === 'string').slice(0, 8))] : [];
    d.needMode = r.needMode === 'all' ? 'all' : 'any';
    d.keepClass = !!r.keepClass;
    d.keepPerfect = r.keepPerfect !== false;
  }
  state.dropFilter = out;
  return out;
}

/** 此裝備是否應被規則自動分解（神話永遠保留；寵物不受影響） */
export function filterRejects(item, state) {
  const f = state?.dropFilter;
  if (!f || !f.enabled || !item) return false;
  if (item.rarity === 'mythic' || item.mythicId || item.isPet) return false;
  const rule = f.sets?.[f.active];
  if (!rule) return false;
  const rank = RARITY_RANK[item.rarity] ?? 0;
  const perfectKeep = rule.keepPerfect && rank >= RARITY_RANK.rare && (item.perfectCount || 0) > 0;
  if (rank < (RARITY_RANK[rule.minRarity] ?? 0)) return !perfectKeep;
  if (rule.keepClass) {
    const req = item.classReq || 'all';
    if (req !== 'all' && req !== state.classId) return true;
  }
  if (rule.needAffixes && rule.needAffixes.length) {
    const keys = new Set((item.affixes || []).map((a) => a.key));
    const hit = rule.needMode === 'all' ? rule.needAffixes.every((k) => keys.has(k)) : rule.needAffixes.some((k) => keys.has(k));
    if (!hit && !perfectKeep) return true;
  }
  return false;
}

export function mythicTemplate(id) {
  return MYTHIC_UNIQUES.find((m) => m.id === id) || null;
}

/** 玩家身上（穿戴、背包、金庫）所有同一神話的複本 */
export function findMythicCopies(state, mythicId) {
  const out = [];
  for (const it of Object.values(state?.equipment || {})) if (it && it.mythicId === mythicId) out.push(it);
  for (const it of state?.inventory || []) if (it && it.mythicId === mythicId) out.push(it);
  for (const it of state?.vaultItems || []) if (it && it.mythicId === mythicId) out.push(it);
  return out;
}

/**
 * 掉落的神話若已擁有複本：未滿級的複本升一級（回傳 {action:'upgrade'}），否則轉為獎勵（{action:'dupe'}）。
 * 沒有複本則 {action:'keep'}，呼叫端照常放進背包。
 */
export function resolveMythicDrop(state, item) {
  if (!item || item.rarity !== 'mythic' || !item.mythicId) return { action: 'keep' };
  const P = BALANCE.mythic.perfection;
  const copies = findMythicCopies(state, item.mythicId);
  if (!copies.length) return { action: 'keep' };
  const target = copies.filter((c) => (c.perfection || 1) < P.max).sort((a, b) => (a.perfection || 1) - (b.perfection || 1))[0];
  if (target) {
    target.perfection = Math.min(P.max, (target.perfection || 1) + 1);
    return { action: 'upgrade', target, level: target.perfection };
  }
  state.soulCrystals = (state.soulCrystals || 0) + P.dupeCrystal;
  state.dust = (state.dust || 0) + P.dupeDust;
  return { action: 'dupe', crystals: P.dupeCrystal, dust: P.dupeDust };
}
