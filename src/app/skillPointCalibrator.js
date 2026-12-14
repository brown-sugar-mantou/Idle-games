/**
 * skillPointCalibrator.js
 * 純邏輯技能點數校準工具：確保可用技能點與已投入技能樹點數總和不超過角色等級應得上限。
 */

export function calcTotalEarnedSkillPoints(st) {
  const lv = Math.max(1, Number(st?.level || 1));
  return lv; // Lv.1 起始 1 點，每升 1 級獲得 1 點，單一真相來源防洗點溢位
}

export function calcSpentSkillPoints(tree) {
  if (!tree || typeof tree !== 'object') return 0;
  return Object.values(tree).reduce((sum, lv) => sum + Math.max(0, Number(lv || 1) - 1), 0);
}

export function calibrateSkillPoints(st) {
  if (!st) return;
  const totalEarned = calcTotalEarnedSkillPoints(st);
  const spent = calcSpentSkillPoints(st.skillTree || {});
  const maxAllowedRem = Math.max(0, totalEarned - spent);
  if (typeof st.skillPoints !== 'number' || Number.isNaN(st.skillPoints) || st.skillPoints > maxAllowedRem) {
    st.skillPoints = maxAllowedRem;
  }
}
