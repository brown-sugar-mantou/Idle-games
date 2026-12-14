import { recordRune } from './codex.js?v=399';
import { RUNES, RUNE_IDS, RUNE_TIER_MULT, RUNE_MAX_TIER, RUNE_TIER_NAMES, SUPPORT_ROLES } from '../data/runes.js?v=399';

// V336 通用符文：背包（bag）與每職業每技能 1 個的裝備（equipped）。符文鍵 = `${符文id}:${階級}`。
export const RUNE_FUSE_COST = 3;

export function runeKey(id, tier) { return `${id}:${tier}`; }
export function parseRuneKey(key) {
  if (typeof key !== 'string') return null;
  const [id, t] = key.split(':');
  const tier = Math.floor(Number(t));
  if (!RUNES[id] || !(tier >= 1 && tier <= RUNE_MAX_TIER)) return null;
  return { id, tier };
}

/** 取得（並修正壞資料後的）符文狀態；保證 state.runes = { bag:{key:正整數}, equipped:{cid:{skillId:key}} } */
export function ensureRunes(state) {
  if (!state) return { bag: {}, equipped: {} };
  const r = state.runes && typeof state.runes === 'object' && !Array.isArray(state.runes) ? state.runes : {};
  const bag = {};
  for (const [k, v] of Object.entries(r.bag && typeof r.bag === 'object' ? r.bag : {})) {
    const n = Math.floor(Number(v));
    if (parseRuneKey(k) && n > 0 && Number.isFinite(n)) bag[k] = Math.min(n, 99999);
  }
  const equipped = {};
  for (const [cid, m] of Object.entries(r.equipped && typeof r.equipped === 'object' ? r.equipped : {})) {
    if (!m || typeof m !== 'object') continue;
    for (const [sid, k] of Object.entries(m)) {
      if (parseRuneKey(k)) { (equipped[cid] || (equipped[cid] = {}))[sid] = k; }
    }
  }
  state.runes = { bag, equipped };
  return state.runes;
}

export function addRune(state, id, tier, n = 1) {
  const r = ensureRunes(state);
  const k = runeKey(id, tier);
  if (!parseRuneKey(k) || !(n > 0)) return false;
  r.bag[k] = Math.min(99999, (r.bag[k] || 0) + Math.floor(n));
  recordRune(state, k); // V342：圖鑑解鎖
  return true;
}

export function runeFitsRole(id, role) {
  const def = RUNES[id];
  if (!def) return false;
  return def.roles === 'any' || SUPPORT_ROLES.includes(role);
}

/** 符文效果（已乘上階級倍率）；無效鍵回傳 null */
export function runeEffect(key) {
  const p = parseRuneKey(key);
  if (!p) return null;
  const def = RUNES[p.id];
  const m = RUNE_TIER_MULT[p.tier];
  const e = def.effect;
  return {
    dmgPct: (e.dmgPct || 0) * m, cdPct: (e.cdPct || 0) * m, overpowerPct: (e.overpowerPct || 0) * m, luckyPct: (e.luckyPct || 0) * m,
    addStatus: e.addStatus || null,
  };
}

export function runeLabel(key) {
  const p = parseRuneKey(key);
  if (!p) return '';
  return `${RUNES[p.id].icon}${RUNES[p.id].name}・${RUNE_TIER_NAMES[p.tier]}`;
}

/** 裝備符文：從背包拿 1 個；原本裝的放回背包。role 用來檢查是否能裝在該類技能。key=null 代表卸下。 */
export function equipRune(state, cid, skillId, key, role) {
  const r = ensureRunes(state);
  if (!r.equipped[cid]) r.equipped[cid] = {};
  const cur = r.equipped[cid][skillId];
  if (key == null) {
    if (!cur) return { ok: false };
    r.bag[cur] = (r.bag[cur] || 0) + 1;
    delete r.equipped[cid][skillId];
    return { ok: true, removed: cur };
  }
  const p = parseRuneKey(key);
  if (!p || (r.bag[key] || 0) < 1) return { ok: false, reason: 'missing' };
  if (!runeFitsRole(p.id, role)) return { ok: false, reason: 'role' };
  r.bag[key] -= 1;
  if (r.bag[key] <= 0) delete r.bag[key];
  if (cur) r.bag[cur] = (r.bag[cur] || 0) + 1;
  r.equipped[cid][skillId] = key;
  return { ok: true, equipped: key, replaced: cur || null };
}

/** 合成：3 個同符文同階級 → 1 個高一階的隨機符文（階級 4 無法再合成）。rng 可注入以便測試。 */
export function fuseRune(state, key, rng = Math.random) {
  const r = ensureRunes(state);
  const p = parseRuneKey(key);
  if (!p || p.tier >= RUNE_MAX_TIER) return { ok: false, reason: 'maxTier' };
  if ((r.bag[key] || 0) < RUNE_FUSE_COST) return { ok: false, reason: 'count' };
  r.bag[key] -= RUNE_FUSE_COST;
  if (r.bag[key] <= 0) delete r.bag[key];
  const nid = RUNE_IDS[Math.floor(rng() * RUNE_IDS.length) % RUNE_IDS.length];
  const nk = runeKey(nid, p.tier + 1);
  r.bag[nk] = (r.bag[nk] || 0) + 1;
  recordRune(state, nk);
  return { ok: true, result: nk };
}

/** 掉落：首領 10%、小怪 0.5%（尋寶加成最多 ×2.5）；階級由關卡與深淵階級決定。 */
export function rollRuneDrop(stage, isBoss, magicFind = 0, abyssTier = 0, rng = Math.random) {
  const mf = Math.min(2.5, 1 + Math.max(0, Number(magicFind) || 0) / 400);
  const chance = (isBoss ? 0.10 : 0.005) * mf;
  if (rng() >= chance) return null;
  const s = Math.max(1, Number(stage) || 1);
  const t4 = s >= 80 ? 0.02 + Math.min(0.08, (abyssTier || 0) * 0.005) : 0;
  const t3 = s >= 50 ? 0.12 : 0;
  const t2 = s >= 20 ? 0.30 : 0;
  const roll = rng();
  let tier = 1;
  if (roll < t4) tier = 4; else if (roll < t4 + t3) tier = 3; else if (roll < t4 + t3 + t2) tier = 2;
  const id = RUNE_IDS[Math.floor(rng() * RUNE_IDS.length) % RUNE_IDS.length];
  return { id, tier };
}
