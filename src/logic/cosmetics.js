// V342 階段 7.4／7.5：外觀解鎖判定、配戴、輪迴身份顯示字串
import { AURAS, FRAMES, COSMETIC_BY_ID } from '../data/cosmetics.js?v=400';

export function cosmeticUnlocked(state, c) {
  if (!state || !c || !c.unlock) return false;
  const u = c.unlock;
  if (u.rebirth !== undefined) return (state.rebirthCount || 0) >= u.rebirth;
  if (u.tier !== undefined) return (state.abyssTierMax || 0) >= u.tier;
  if (u.ach) return !!(state.claimedAchievements && state.claimedAchievements[u.ach]);
  if (u.flag) return !!(state.playStats && state.playStats.unlocks && state.playStats.unlocks[u.flag]);
  return false;
}

export function ensureCosmetic(state) {
  if (!state) return { aura: '', frame: '' };
  const c = (state.cosmetic && typeof state.cosmetic === 'object') ? state.cosmetic : {};
  state.cosmetic = { aura: COSMETIC_BY_ID[c.aura] && AURAS.some((a) => a.id === c.aura) ? c.aura : '', frame: COSMETIC_BY_ID[c.frame] && FRAMES.some((f) => f.id === c.frame) ? c.frame : '' };
  return state.cosmetic;
}

/** 設定配戴；空字串＝取下。未解鎖或編號錯誤回傳 false */
export function equipCosmetic(state, slot, id) {
  if (slot !== 'aura' && slot !== 'frame') return false;
  const cos = ensureCosmetic(state);
  if (!id) { cos[slot] = ''; return true; }
  const c = COSMETIC_BY_ID[id];
  if (!c || !(slot === 'aura' ? AURAS : FRAMES).some((x) => x.id === id) || !cosmeticUnlocked(state, c)) return false;
  cos[slot] = id; return true;
}

/** 目前已不符合解鎖條件（例如旗標被清）的外觀自動取下 */
export function sanitizeEquipped(state) {
  const cos = ensureCosmetic(state);
  for (const slot of ['aura', 'frame']) if (cos[slot] && !cosmeticUnlocked(state, COSMETIC_BY_ID[cos[slot]])) cos[slot] = '';
  return cos;
}

/** 輪迴身份字串：稱號、輪迴次數、深淵階級 */
export function identityText(state) {
  const rb = state?.rebirthCount || 0, tier = state?.abyssTierMax || 0, title = state?.activeTitle || '';
  const parts = [];
  if (title) parts.push(`【${title}】`);
  if (rb > 0) parts.push(`↻${rb}`);
  if (tier > 0) parts.push(`T${tier}`);
  return parts.join(' ');
}

/** 所有外觀（含是否解鎖），給外觀分頁使用 */
export function listCosmetics(state) {
  const cos = ensureCosmetic(state);
  return {
    auras: AURAS.map((a) => ({ ...a, unlocked: cosmeticUnlocked(state, a), equipped: cos.aura === a.id })),
    frames: FRAMES.map((f) => ({ ...f, unlocked: cosmeticUnlocked(state, f), equipped: cos.frame === f.id })),
  };
}
