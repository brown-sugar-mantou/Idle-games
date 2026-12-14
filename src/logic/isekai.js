// V381 穿越重構：階段判斷的唯一入口。旗標關閉時永遠回傳 false，行為與 V380 相同。
import { isFeatureOn } from '../config/featureFlags.js?v=399';

export function isNoviceStage(state) {
  return isFeatureOn('isekai') && state?.isekai?.awakening?.stage === 'novice';
}

// ---- V394 B1：無職期 2 招通用技能（不耗技能點）----
// 沿用戰士技能書裡既有的兩招基礎技（不另寫新技能效果）：撕裂重擊＝短冷卻攻擊（2.4 秒）、突進重劈＝位移突進（2.5 秒）。
// 無職期不能把技能點花在職業技能上（技能點照常累積，覺醒時整批可用）。
export const NOVICE_SKILLS = ['w_rend_slash', 'w_lunging_strike'];
const CLASS_STARTER_NODES = { w_whirlwind: 'whirlwind' };
/** 無職階段：固定技能欄為這 2 招，並把戰士起始技（旋風重斬）暫時收起來。回傳是否有改動。 */
export function ensureNoviceSkills(state) {
  if (!isNoviceStage(state)) return false;
  let changed = false;
  state.skillTree = state.skillTree || {};
  for (const id of NOVICE_SKILLS) if ((state.skillTree[id] || 0) !== 1) { state.skillTree[id] = 1; changed = true; }
  for (const node of Object.keys(CLASS_STARTER_NODES)) if ((state.skillTree[node] || 0) !== 0) { state.skillTree[node] = 0; changed = true; }
  state.equippedSkillsByClass = state.equippedSkillsByClass || {};
  const cur = state.equippedSkillsByClass.warrior || [];
  const want = [...NOVICE_SKILLS, ...Array(Math.max(0, (cur.length || 3) - NOVICE_SKILLS.length)).fill(null)];
  if (cur.length !== want.length || want.some((v, i) => cur[i] !== v)) { state.equippedSkillsByClass.warrior = want; changed = true; }
  return changed;
}
/** 覺醒後：把收起來的職業起始技還回去（戰士的旋風重斬放進第一個空格）。 */
export function restoreAfterAwaken(state) {
  state.skillTree = state.skillTree || {};
  for (const node of Object.keys(CLASS_STARTER_NODES)) if ((state.skillTree[node] || 0) < 1) state.skillTree[node] = 1;
  const eq = state.equippedSkillsByClass?.warrior;
  if (Array.isArray(eq) && !eq.includes('whirlwind')) { const i = eq.indexOf(null); if (i >= 0) eq[i] = 'whirlwind'; }
}
/** 無職期不能花技能點（回傳 true＝擋下）。 */
export const noviceBlocksSkillSpend = (state) => isNoviceStage(state);

// ---- V394 B6：無職期離線經驗最多停在 Lv.7 的 99% ----
// 讓「剛好在離線中升到 Lv.8」不會發生：覺醒要在線上親眼看。回傳還能再拿多少經驗（非無職期＝無限）。
export const NOVICE_OFFLINE_CAP_LV = 7;
export function noviceExpHeadroom(state, expToNext) {
  if (!isNoviceStage(state)) return Infinity;
  const lv = Math.max(1, state.level || 1);
  if (lv > NOVICE_OFFLINE_CAP_LV) return 0;
  let room = 0;
  for (let l = lv; l <= NOVICE_OFFLINE_CAP_LV; l++) {
    const full = expToNext(l);
    const lim = l === NOVICE_OFFLINE_CAP_LV ? Math.floor(full * 0.99) : full;
    room += Math.max(0, lim - (l === lv ? (state.exp || 0) : 0));
  }
  return room;
}
