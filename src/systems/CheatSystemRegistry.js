// V382 穿越重構：開局系統註冊表。資料在 src/data/systems/index.js；效果實作之後以 registerImpl 掛上。
import { SYSTEMS, HOOKS } from '../data/systems/index.js?v=399';

const BY_ID = new Map(SYSTEMS.map((s) => [s.id, s]));
const IMPLS = new Map();

export { HOOKS };
export function listSystems() { return SYSTEMS; }
export function getSystem(id) { return BY_ID.get(id) || null; }
export function registerImpl(id, impl) {
  if (!BY_ID.has(id)) throw new Error(`未知系統：${id}`);
  IMPLS.set(id, impl);
}
export function getImpl(id) { return IMPLS.get(id) || null; }

// 資料自我檢查（測試與開發用）：回傳錯誤字串陣列，空陣列＝通過
export function validateSystems(list = SYSTEMS) {
  const errs = [];
  const ids = new Set(); const ns = new Set();
  const CATS = ['attack', 'defense', 'summon', 'economy', 'story'];
  const KINDS = ['combat', 'economy', 'utility', 'story'];
  for (const s of list) {
    if (!/^[a-z0-9_]{3,40}$/.test(s.id)) errs.push(`${s.n}: id 格式不合法 ${s.id}`);
    if (ids.has(s.id)) errs.push(`${s.n}: id 重複 ${s.id}`); ids.add(s.id);
    if (ns.has(s.n)) errs.push(`編號重複 ${s.n}`); ns.add(s.n);
    if (!s.name || !s.desc || !s.cap) errs.push(`${s.id}: 缺名稱／說明／上限`);
    if (!CATS.includes(s.cat)) errs.push(`${s.id}: cat 不合法 ${s.cat}`);
    if (!KINDS.includes(s.kind)) errs.push(`${s.id}: kind 不合法 ${s.kind}`);
    if (![1, 2, 3].includes(s.rarity)) errs.push(`${s.id}: rarity 不合法`);
    if (!HOOKS.includes(s.hook)) errs.push(`${s.id}: hook 不合法 ${s.hook}`);
    if (s.batch !== s.rarity - 1) errs.push(`${s.id}: batch 應等於 rarity-1`);
  }
  return errs;
}
