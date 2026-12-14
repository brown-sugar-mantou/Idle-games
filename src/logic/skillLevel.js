import { BALANCE } from '../data/balance.js?v=400';

// V334 技能等級 10 → 20：Lv.10 以內與舊版完全相同；之後每級只算 slope 級的基礎傷害，並在 Lv.12／14／16／18／20 給里程碑加成
export const SKILL_MAX_LEVEL = BALANCE.skill.maxLevel;
export const SKILL_SOFT_LEVEL = BALANCE.skill.softLevel;

/** 技能傷害公式使用的「有效等級」：Lv.10 以內等於原等級，之後每級 +slope */
export function effSkillLevel(lv = 1) {
  const n = Math.max(0, Math.min(SKILL_MAX_LEVEL, Number(lv) || 0));
  return n <= SKILL_SOFT_LEVEL ? n : SKILL_SOFT_LEVEL + (n - SKILL_SOFT_LEVEL) * BALANCE.skill.slope;
}

/** 目前等級累計的里程碑加成（dmgPct／cdPct／overpowerPct／luckyPct，皆為百分比數字） */
export function skillMilestoneBonus(lv = 1) {
  const out = { dmgPct: 0, cdPct: 0, overpowerPct: 0, luckyPct: 0 };
  for (const m of BALANCE.skill.milestones) {
    if (lv >= m.lv) for (const k of Object.keys(out)) out[k] += m[k] || 0;
  }
  return out;
}
