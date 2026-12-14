// V360：「下一步該做什麼」顧問（純邏輯）。依目前狀態列出建議，由高到低排序。
// 每筆：{ id, prio, icon, text, sub?, action }
//   action：{ type: 'achTab', tab } 開成就視窗某分頁
//           { type: 'drawer', name, facility? } 開抽屜（背包／技能樹／強化／輪迴）；在主城且有 facility 時可「帶我去」
//           { type: 'facility', fn, label } 主城設施（自動巡路）
//           { type: 'key', key } 按鍵提示（G）
// ctx = { st, scene: 'town'|'battle', now }
import { loginStatus } from './loginReward.js?v=399';
import { claimableQuestCount, ensureQuests } from './quests.js?v=399';
import { ACHIEVEMENTS, getClaimableAchievementCount } from '../data/achievements.js?v=399';
import { calcItemPower } from './lootGen.js?v=399';
import { getUpgradeCost, calcRebirthCrystals } from './statCalc.js?v=399';
import { currentWeekly, canStartWeekly, canStartChallenge } from './instances.js?v=399';
import { WEEKLY, CHALLENGES } from '../data/instances.js?v=399';

const UP_LABEL = { atk: '攻擊', hp: '生命', crit: '暴擊', speed: '攻速' };

/** 背包裡比身上更強的裝備（同部位、職業可穿）：回傳 { count, best:{item, gain} } */
export function betterGear(st) {
  let count = 0, best = null;
  const cls = st.classId;
  for (const it of st.inventory || []) {
    if (!it || !it.slot) continue;
    if (it.classReq && it.classReq !== 'all' && it.classReq !== cls) continue;
    let gain = 0;
    try { gain = calcItemPower(it) - calcItemPower(st.equipment ? st.equipment[it.slot] : null); } catch { continue; }   // 壞掉的裝備資料不要讓建議整個掛掉
    if (gain > 0) { count++; if (!best || gain > best.gain) best = { item: it, gain }; }
  }
  return { count, best };
}

/** 最近的未領成就（完成度 ≥ 60%、還沒達成） */
export function nearestAchievement(st) {
  const claimed = st.claimedAchievements || {};
  let best = null;
  for (const a of ACHIEVEMENTS) {
    if (claimed[a.id]) continue;
    const v = Number(a.val(st)) || 0;
    if (v >= a.goal) continue;
    const r = v / a.goal;
    if (r >= 0.6 && (!best || r > best.ratio)) best = { a, ratio: r, left: a.goal - v };
  }
  return best;
}

/** 最便宜的金幣強化 */
export function cheapestUpgrade(st) {
  let best = null;
  for (const k of ['atk', 'hp', 'crit', 'speed']) {
    const lv = (st.upgrades && st.upgrades[k]) || 0;
    const cost = getUpgradeCost(k, lv);
    if (!best || cost < best.cost) best = { key: k, lv, cost };
  }
  return best;
}

export function computeAdvice(st, ctx) {
  const out = [];
  if (!st) return out;
  const now = ctx.now || Date.now();
  const inTown = ctx.scene === 'town';
  try { ensureQuests(st, now); } catch { /* 任務重抽失敗不影響建議 */ }

  const lg = loginStatus(st, now);
  if (lg.canClaim) out.push({ id: 'login', prio: 100, icon: '☀️', text: `領取今日簽到（第 ${lg.day} 天）`, sub: lg.streakNow > 0 ? `連續 ${lg.streakNow} 天，別讓它中斷` : '每天上線都有獎勵', action: { type: 'achTab', tab: 'quest' } });

  const qn = claimableQuestCount(st), an = getClaimableAchievementCount(st);
  if (qn + an > 0) out.push({ id: 'claim', prio: 95, icon: '🎁', text: `有 ${qn + an} 項獎勵可以領取`, sub: [qn ? `${qn} 項任務` : '', an ? `${an} 項成就` : ''].filter(Boolean).join('、'), action: { type: 'achTab', tab: qn ? 'quest' : 'ach' } });

  if ((st.skillPoints || 0) > 0) out.push({ id: 'skill', prio: 90, icon: '🌟', text: `你有 ${st.skillPoints} 點技能點還沒用`, sub: '用掉它，戰力立刻變強', action: { type: 'drawer', name: 'tree' } });

  const bg = betterGear(st);
  if (bg.count > 0) out.push({ id: 'gear', prio: 85, icon: '🛡️', text: `背包有 ${bg.count} 件比身上更強的裝備`, sub: `最多 +${Math.round(bg.best.gain)} 戰力：${bg.best.item.name}`, action: { type: 'drawer', name: 'bag' } });

  const up = cheapestUpgrade(st);
  if (up && (st.gold || 0) >= up.cost) out.push({ id: 'upgrade', prio: 70, icon: '🔨', text: `金幣足夠，強化「${UP_LABEL[up.key]}」到 Lv.${up.lv + 1}`, sub: `需要 ${up.cost.toLocaleString('en-US')} 金幣`, action: { type: 'drawer', name: 'upgrade' } });

  if (canStartWeekly(st).ok) {
    const cw = currentWeekly(st, now);
    if (cw.left > 0) out.push({ id: 'weekly', prio: 65, icon: '👑', text: `本週首領「${cw.def.name}」還有 ${cw.left} 次獎勵`, sub: cw.clears === 0 ? '首次通關有大禮' : `本週已通關 ${cw.clears}/${WEEKLY.rewardClears}`, action: { type: 'achTab', tab: 'instance' } });
  }

  if (canStartChallenge(st).ok) {
    const cleared = (st.playStats && st.playStats.challenges && st.playStats.challenges.cleared) || {};
    const left = CHALLENGES.filter((c) => !cleared[c.id]);
    if (left.length) out.push({ id: 'challenge', prio: 55, icon: '⚔️', text: `限時挑戰「${left[0].name}」尚未通關`, sub: `還有 ${left.length} 種挑戰，首次通關給魂晶與符文`, action: { type: 'achTab', tab: 'instance' } });
  }

  const gain = calcRebirthCrystals(st.maxStageReached || 1, st.abyssTier || 0);
  if (gain >= 12 && gain >= (st.soulCrystals || 0) * 0.2) out.push({ id: 'rebirth', prio: 58, icon: '🌀', text: `已可輪迴：預計 +${gain} 魂晶`, sub: '輪迴會重置等級與關卡，換永久加成；想再推進一陣子也沒關係', action: { type: 'drawer', name: 'rebirth', facility: 'drawer_rebirth', label: '輪迴祭壇' } });

  const na = nearestAchievement(st);
  if (na) out.push({ id: 'ach', prio: 50, icon: '🏆', text: `成就「${na.a.name}」達成 ${Math.floor(na.ratio * 100)}%`, sub: na.a.desc, action: { type: 'achTab', tab: 'ach' } });

  const dq = st.playStats && st.playStats.quests && st.playStats.quests.daily;
  if (dq && dq.list.length) {
    const claimed = dq.list.filter((x) => dq.claimed[x.id]).length;
    if (claimed < dq.list.length) out.push({ id: 'daily', prio: 45, icon: '📅', text: `每日任務 ${claimed}/${dq.list.length} 已領取`, sub: '全部領完還有全勤獎勵', action: { type: 'achTab', tab: 'quest' } });
  }

  out.push(inTown
    ? { id: 'fight', prio: 1, icon: '⚔️', text: '回前線戰鬥，累積經驗與掉落', sub: '按 G 一鍵出城', action: { type: 'key', key: 'G', label: '按 G 出城' } }
    : { id: 'keep', prio: 1, icon: '⚔️', text: '繼續戰鬥：升級、撿裝備、挑戰首領', sub: '背包滿了會自動分解，不用擔心', action: null });
  out.sort((a, b) => b.prio - a.prio);
  return out;
}

export const nextAdvice = (st, ctx) => computeAdvice(st, ctx)[0] || null;
