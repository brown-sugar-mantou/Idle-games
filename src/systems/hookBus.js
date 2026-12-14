// V382 穿越重構：11 個掛鉤的事件分派器。遊戲各處只要呼叫 bus.emit('onKill', ctx)，不必知道有哪些系統。
// 安全規則：
//  - 旗標關閉或沒有啟用系統 → 完全不做事（回傳 null），行為與 V380 相同
//  - 系統實作丟出例外 → 吞掉並計數，連續 5 次後本工作階段停用該系統，不會讓遊戲當掉
//  - 內部冷卻（ICD）與實體上限由這裡統一管理，系統不能自己繞過
import { HOOKS, getImpl, getSystem } from './CheatSystemRegistry.js?v=399';
import { isFeatureOn } from '../config/featureFlags.js?v=399';

export const MAX_ERRORS = 5;
export const LANE_CAP_PCT = 100; // modifyStats 單一欄位最多 ±100%（最後仍會再被 statCalc 的總上限壓住）

export function createHookBus({ now = () => Date.now(), force = false } = {}) {
  let active = null; // { id, tier, impl }
  const icdUntil = new Map(); // `${id}:${key}` → 時間
  const errors = new Map();
  const disabled = new Set();
  const entities = new Map(); // `${id}:${kind}` → 目前數量
  const stats = { emits: 0, calls: 0, errors: 0, ms: 0, slow: 0 };

  const enabled = () => force || isFeatureOn('isekai');

  function setActive(id, tier = 0) {
    if (!id || !getSystem(id)) { active = null; return false; }
    active = { id, tier: Math.max(0, Math.min(9, Math.floor(tier))), impl: getImpl(id) };
    return true;
  }
  function clear() { active = null; icdUntil.clear(); entities.clear(); }
  const getActiveId = () => (active ? active.id : null);
  const getActiveTier = () => (active ? active.tier : 0);

  // 內部冷卻：回傳 true＝可觸發並開始冷卻；false＝冷卻中
  function icd(key, ms) {
    if (!active) return false;
    const k = `${active.id}:${key}`, t = now();
    if ((icdUntil.get(k) || 0) > t) return false;
    icdUntil.set(k, t + ms);
    return true;
  }
  // 實體上限：acquire 成功才可生成；release 於實體消失時呼叫
  function acquire(kind, cap) {
    if (!active) return false;
    const k = `${active.id}:${kind}`, n = entities.get(k) || 0;
    if (n >= cap) return false;
    entities.set(k, n + 1); return true;
  }
  function release(kind) {
    if (!active) return;
    const k = `${active.id}:${kind}`;
    entities.set(k, Math.max(0, (entities.get(k) || 0) - 1));
  }
  const entityCount = (kind) => (active ? entities.get(`${active.id}:${kind}`) || 0 : 0);

  function emit(hook, ctx = {}) {
    if (!enabled() || !active || !active.impl) return null;
    if (!HOOKS.includes(hook)) throw new Error(`未知掛鉤：${hook}`);
    if (disabled.has(active.id)) return null;
    const fn = active.impl.hooks && active.impl.hooks[hook];
    if (typeof fn !== 'function') return null;
    stats.emits++;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    try {
      stats.calls++;
      return fn(ctx, { tier: active.tier, now: now(), icd, acquire, release, entityCount });
    } catch (e) {
      stats.errors++;
      const n = (errors.get(active.id) || 0) + 1; errors.set(active.id, n);
      if (n >= MAX_ERRORS) disabled.add(active.id);
      return null;
    } finally {
      const dt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
      stats.ms += dt; if (dt > 2) stats.slow++;
    }
  }

  // modifyStats 專用：收集系統回傳的屬性加成（百分比），每個欄位夾在 ±LANE_CAP_PCT，並濾掉非有限值
  function collectStatMods(ctx = {}) {
    const raw = emit('modifyStats', ctx);
    if (!raw || typeof raw !== 'object') return {};
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
      const n = Number(v);
      if (Number.isFinite(n)) out[k] = Math.max(-LANE_CAP_PCT, Math.min(LANE_CAP_PCT, n));
    }
    return out;
  }

  return { setActive, clear, getActiveId, getActiveTier, emit, collectStatMods, icd, acquire, release, entityCount, stats, isDisabled: (id) => disabled.has(id) };
}
