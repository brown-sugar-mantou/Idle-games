// V360：每日登入簽到（帳號層級，存放在 playStats.login）。
// 日期一律用「本地日期鍵」(YYYY-MM-DD)，只在日期鍵「變大」時才能再領：系統時鐘往回調不會重複領。
//
// 狀態欄位：
//   lastKey   上次領取的日期鍵（'' ＝ 從沒領過）
//   streak    目前連續領取天數（斷掉後重新從 1 開始）
//   best      歷史最長連續天數
//   total     累計領取次數（七天循環照這個前進：第 total%7+1 天）
//   graceAt   上次使用寬限時的 total（寬限每累積 LOGIN_GRACE_EVERY 次可再用一次）
//   done      只能領一次的里程碑 { '30': true, ... }
import { localDayKey } from './growth.js?v=400';
import { giveReward } from './quests.js?v=400';
import { LOGIN_CYCLE, LOGIN_MILESTONES, LOGIN_GRACE_EVERY } from '../data/loginRewards.js?v=400';

const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const toInt = (v, max = 100000) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));

export function sanitizeLogin(l) {
  const src = (l && typeof l === 'object') ? l : {};
  const done = {};
  if (src.done && typeof src.done === 'object') for (const m of LOGIN_MILESTONES) if (m.once && src.done[String(m.days)]) done[String(m.days)] = true;
  const total = toInt(src.total);
  return {
    lastKey: (typeof src.lastKey === 'string' && KEY_RE.test(src.lastKey)) ? src.lastKey : '',
    streak: toInt(src.streak, 100000),
    best: Math.max(toInt(src.best), toInt(src.streak)),
    total,
    graceAt: (Number.isFinite(Number(src.graceAt)) && Number(src.graceAt) >= 0 && src.graceAt !== null) ? Math.min(total, Math.floor(Number(src.graceAt))) : -1,
    done,
  };
}

/** 兩個日期鍵相差幾天（b − a）。曆法天數，不受夏令時間影響 */
export function dayDiff(a, b) {
  const p = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((p(b) - p(a)) / 86400000);
}

function graceReady(l) {
  return l.graceAt < 0 ? l.total >= LOGIN_GRACE_EVERY : l.total - l.graceAt >= LOGIN_GRACE_EVERY;
}

/**
 * 目前簽到狀況（不改變存檔）。
 * 回傳：{ todayKey, claimedToday, canClaim, day(1..7 今天要領的是第幾天), reward, streakNow(顯示用), streakAfter(領了以後), broken(領了以後連續是否重算), useGrace,
 *        graceReady, nextMilestone:{days,left}|null, total, best }
 */
export function loginStatus(state, ts = Date.now()) {
  const l = sanitizeLogin(state?.playStats?.login);
  const todayKey = localDayKey(ts);
  const gap = l.lastKey ? dayDiff(l.lastKey, todayKey) : null;     // null＝從沒領過
  const claimedToday = gap !== null && gap <= 0;                    // 同一天或時鐘往回調：都不能再領
  const day = (l.total % LOGIN_CYCLE.length) + 1;
  let streakAfter = 1, broken = gap !== null && gap > 1, useGrace = false;
  if (gap === 1) streakAfter = l.streak + 1;
  else if (gap === 2 && graceReady(l)) { streakAfter = l.streak + 1; broken = false; useGrace = true; }
  else if (gap !== null && gap > 0) streakAfter = 1;
  const alive = gap === null ? false : (gap <= 1 || (gap === 2 && graceReady(l)));
  const streakNow = claimedToday ? l.streak : (alive ? l.streak : 0);
  const cur = claimedToday ? l.streak : streakAfter;
  const nm = LOGIN_MILESTONES.find((m) => m.days > cur && !(m.once && l.done[String(m.days)]));
  return {
    todayKey, claimedToday, canClaim: !claimedToday, day, reward: LOGIN_CYCLE[day - 1],
    streakNow, streakAfter, broken: broken && l.streak > 1, useGrace, graceReady: graceReady(l),
    nextMilestone: nm ? { days: nm.days, left: nm.days - cur } : null, total: l.total, best: l.best,
  };
}

/** 領取今天的簽到。回傳 { ok, reason?, day, gave[], streak, milestones:[{days,gave[]}], broke, usedGrace } */
export function claimLogin(state, ts = Date.now(), rng = Math.random) {
  if (!state || !state.playStats) return { ok: false, reason: 'nostate' };
  const l = state.playStats.login = sanitizeLogin(state.playStats.login);
  const st = loginStatus(state, ts);
  if (!st.canClaim) return { ok: false, reason: 'claimed' };
  const gave = giveReward(state, st.reward, rng);
  if (st.useGrace) l.graceAt = l.total + 1;
  const prevStreak = l.streak;
  l.streak = st.streakAfter;
  l.best = Math.max(l.best, l.streak);
  l.total += 1;
  l.lastKey = st.todayKey;
  const milestones = [];
  for (const m of LOGIN_MILESTONES) {
    if (m.days !== l.streak) continue;                         // 剛好達到這個天數才發
    if (m.once && l.done[String(m.days)]) continue;
    if (m.once) l.done[String(m.days)] = true;
    milestones.push({ days: m.days, gave: giveReward(state, m.reward, rng) });
  }
  return { ok: true, day: st.day, gave, streak: l.streak, milestones, broke: st.broken && prevStreak > 1, usedGrace: st.useGrace };
}

/** 紅點用：今天還沒領＝1 */
export function loginClaimable(state, ts = Date.now()) {
  return loginStatus(state, ts).canClaim ? 1 : 0;
}
