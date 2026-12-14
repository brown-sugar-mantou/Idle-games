// V342 階段 7.1：圖鑑（怪物、裝備、神話、寵物、符文）。帳號層級，存放在 playStats.codex；
// 解鎖紀錄是「看過／拿過」的永久標記，不會因分解、賣出、轉換而消失。里程碑獎勵走成就系統（x_cdx_*）。
import { MONSTER_TEMPLATES } from '../data/monsters.js?v=399';
import { BASE_ITEMS, MYTHIC_UNIQUES, EQUIP_SLOTS, CLASS_REQ_LABELS } from '../data/items.js?v=399';
import { RUNES, RUNE_IDS, RUNE_MAX_TIER, RUNE_TIER_NAMES } from '../data/runes.js?v=399';
import { PET_CATALOG, getPetCodexInfo, codexIds } from '../data/pets.js?v=399';
import { getEndgameBases } from './lootGen.js?v=399';

export const CODEX_BOOKS = [
  { id: 'monster', label: '怪物圖鑑', icon: '👹' },
  { id: 'gear', label: '裝備圖鑑', icon: '🛡️' },
  { id: 'mythic', label: '神話圖鑑', icon: '🌌' },
  { id: 'pet', label: '寵物圖鑑', icon: '🐾' },
  { id: 'rune', label: '符文圖鑑', icon: '🔶' },
];

let _catalog = null;
/** 各圖鑑的完整條目 { id, name, sub } */
export function getCatalog() {
  if (_catalog) return _catalog;
  const monster = Object.values(MONSTER_TEMPLATES).map((t) => ({ id: t.id, name: t.name, sub: t.isBoss ? '首領' : '' }));
  const gear = [];
  for (const slot of Object.keys(BASE_ITEMS)) {
    const seen = new Set();
    for (const b of [...BASE_ITEMS[slot], ...getEndgameBases(slot)]) {
      const id = `${slot}:${b.name}`;
      if (seen.has(id)) continue; seen.add(id);
      gear.push({ id, name: b.name, sub: `${EQUIP_SLOTS[slot]?.label || slot}・${(CLASS_REQ_LABELS[b.classReq || 'all'] || CLASS_REQ_LABELS.all).label}` });
    }
  }
  const mythic = MYTHIC_UNIQUES.map((m) => ({ id: m.id, name: m.name, sub: EQUIP_SLOTS[m.slot]?.label || '' }));
  const pet = PET_CATALOG.map((p) => ({ id: p.id, name: p.name, sub: p.rarity || '' }));
  const rune = [];
  for (const rid of RUNE_IDS) for (let t = 1; t <= RUNE_MAX_TIER; t++) rune.push({ id: `${rid}:${t}`, name: `${RUNES[rid].name}（${RUNE_TIER_NAMES[t] || t + '階'}）`, sub: '' });
  _catalog = { monster, gear, mythic, pet, rune };
  return _catalog;
}

const _idSets = {};
function idSet(book) { return _idSets[book] || (_idSets[book] = new Set(getCatalog()[book].map((e) => e.id))); }

export function sanitizeCodex(c) {
  const src = (c && typeof c === 'object') ? c : {};
  const out = { monster: {}, gear: {}, mythic: {}, rune: {} };
  for (const book of ['monster', 'gear', 'mythic', 'rune']) {
    const m = (src[book] && typeof src[book] === 'object') ? src[book] : {};
    const ids = idSet(book);
    for (const [k, v] of Object.entries(m)) {
      const n = Math.floor(Number(v));
      if (ids.has(k) && Number.isFinite(n) && n > 0) out[book][k] = Math.min(n, 1e9);
    }
  }
  return out;
}

export function ensureCodex(state) {
  if (!state || !state.playStats) return null;
  const ps = state.playStats;
  if (!ps.codex || typeof ps.codex !== 'object' || !ps.codex.monster) ps.codex = sanitizeCodex(ps.codex);
  return ps.codex;
}

// ---- 紀錄（每次擊殺／撿取都會呼叫，保持輕量）----
export function recordMonster(state, id) {
  const c = ensureCodex(state); if (!c || typeof id !== 'string' || !MONSTER_TEMPLATES[id]) return false;
  const first = !c.monster[id]; c.monster[id] = Math.min(1e9, (c.monster[id] || 0) + 1); return first;
}

let _gearLookup = null;
function gearLookup() {
  if (_gearLookup) return _gearLookup;
  _gearLookup = {};
  for (const slot of Object.keys(BASE_ITEMS)) _gearLookup[slot] = [...BASE_ITEMS[slot], ...getEndgameBases(slot)].map((b) => b.name).sort((a, b) => b.length - a.length);
  return _gearLookup;
}
/** 由裝備名稱（含 T2・、遠古・、深淵・ 等前綴）推回底材條目 id；找不到回傳 null */
export function gearEntryId(item) {
  if (!item || !item.slot || item.rarity === 'mythic' || item.mythicId) return null;
  const names = gearLookup()[item.slot]; if (!names) return null;
  const nm = String(item.name || '');
  for (const n of names) if (nm.endsWith(n)) return `${item.slot}:${n}`;
  return null;
}
export function recordGear(state, item) {
  const c = ensureCodex(state); const id = gearEntryId(item);
  if (!c || !id || !idSet('gear').has(id)) return false;
  const first = !c.gear[id]; c.gear[id] = 1; return first;
}
export function recordMythic(state, item) {
  const c = ensureCodex(state); if (!c || !item || !idSet('mythic').has(item.mythicId)) return false;
  const lv = Math.max(1, Math.min(3, Math.floor(Number(item.perfection) || 1)));
  const first = !c.mythic[item.mythicId]; c.mythic[item.mythicId] = Math.max(c.mythic[item.mythicId] || 0, lv); return first;
}
export function recordRune(state, key) {
  const c = ensureCodex(state); if (!c || !idSet('rune').has(key)) return false;
  const first = !c.rune[key]; c.rune[key] = 1; return first;
}

/** 各圖鑑完成度 */
export function codexCount(state, book) {
  const cat = getCatalog()[book];
  if (book === 'pet') { const i = getPetCodexInfo(state?.pets || [], codexIds(state)); return { count: i.count, total: cat.length }; }
  const c = ensureCodex(state) || sanitizeCodex(null);
  return { count: cat.filter((e) => c[book][e.id]).length, total: cat.length };
}
export function codexPct(state, book) {
  const { count, total } = codexCount(state, book);
  return total ? Math.floor((count / total) * 100) : 0;
}

/** 圖鑑頁用：條目與是否解鎖（寵物依英雄的圖鑑） */
export function codexEntries(state, book) {
  const cat = getCatalog()[book];
  if (book === 'pet') { const set = getPetCodexInfo(state?.pets || [], codexIds(state)).unlockedSet; return cat.map((e) => ({ ...e, unlocked: set.has(e.id) })); }
  const c = ensureCodex(state) || sanitizeCodex(null);
  return cat.map((e) => ({ ...e, unlocked: !!c[book][e.id], extra: book === 'mythic' && c.mythic[e.id] ? `完美度 ${'★'.repeat(c.mythic[e.id])}` : (book === 'monster' && c.monster[e.id] ? `擊殺 ${c.monster[e.id]}` : '') }));
}
