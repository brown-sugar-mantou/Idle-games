// V362：死亡邏輯（純函式）。狀態存在 playStats.death：
//   log          最近 10 次死亡 { t, stage, who, boss, dmg, lvGap, mit }
//   stageDeaths  各關累計死亡次數 { '12': 5 }（最多記 100 關）
//   streak       同一關連續死亡 { stage, n, at }（隔太久或過關會歸零）
//   autoRetreat  卡關時是否自動退一關（預設開）
//   retreatFrom  上次自動退關前所在的關卡（面板上「回去再試」用，0＝沒有）
// 原則：放置遊戲不重罰。死亡只會「回到本關第 1 波」，連續卡關時退一關停在那裡刷（關卡不會自動前進，所以退了就會一直刷到玩家自己再選關）。
import { betterGear, cheapestUpgrade } from './advisor.js?v=399';

export const DEATH_LOG_MAX = 10;
export const RETREAT_AFTER = 3;                 // 同一關連續死亡幾次就退關
export const STREAK_WINDOW_MS = 10 * 60 * 1000; // 兩次死亡相隔超過 10 分鐘，連續紀錄歸零
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function sanitizeDeath(d) {
  const src = (d && typeof d === 'object') ? d : {};
  const log = Array.isArray(src.log) ? src.log.filter((x) => x && typeof x === 'object').slice(-DEATH_LOG_MAX).map((x) => ({
    t: Math.max(0, num(x.t)), stage: Math.max(1, Math.min(100, Math.floor(num(x.stage, 1)))), who: String(x.who || '未知').slice(0, 24),
    boss: !!x.boss, dmg: Math.max(0, Math.round(num(x.dmg))), lvGap: Math.max(-300, Math.min(300, Math.round(num(x.lvGap)))), mit: Math.max(0, Math.min(1, num(x.mit))),
  })) : [];
  const stageDeaths = {};
  if (src.stageDeaths && typeof src.stageDeaths === 'object') {
    for (const [k, v] of Object.entries(src.stageDeaths)) {
      const st = Math.floor(Number(k));
      if (st >= 1 && st <= 100 && Object.keys(stageDeaths).length < 100) stageDeaths[String(st)] = Math.max(0, Math.min(99999, Math.floor(num(v))));
    }
  }
  const s = (src.streak && typeof src.streak === 'object') ? src.streak : {};
  return {
    log, stageDeaths,
    streak: { stage: Math.max(0, Math.min(100, Math.floor(num(s.stage)))), n: Math.max(0, Math.min(99, Math.floor(num(s.n)))), at: Math.max(0, num(s.at)) },
    autoRetreat: src.autoRetreat !== false,
    retreatFrom: Math.max(0, Math.min(100, Math.floor(num(src.retreatFrom)))),
  };
}

/** 記錄一次死亡，回傳 { streak, stageDeaths, retreat:{from,to}|null } */
export function recordDeath(state, info = {}, now = Date.now()) {
  const ps = state.playStats;
  const d = ps.death = sanitizeDeath(ps.death);
  const stage = Math.max(1, Math.min(100, Math.floor(num(info.stage, state.stage || 1))));
  ps.deaths = (ps.deaths || 0) + 1;
  d.log.push({ t: now, stage, who: String(info.who || '未知').slice(0, 24), boss: !!info.boss, dmg: Math.round(num(info.dmg)), lvGap: Math.round(num(info.lvGap)), mit: num(info.mit) });
  if (d.log.length > DEATH_LOG_MAX) d.log.splice(0, d.log.length - DEATH_LOG_MAX);
  if (Object.keys(d.stageDeaths).length < 100 || d.stageDeaths[String(stage)] !== undefined) d.stageDeaths[String(stage)] = (d.stageDeaths[String(stage)] || 0) + 1;
  const s = d.streak;
  if (s.stage === stage && now - s.at <= STREAK_WINDOW_MS) s.n += 1; else { s.stage = stage; s.n = 1; }
  s.at = now;
  const nNow = s.n;
  let retreat = null;
  if (d.autoRetreat && s.n >= RETREAT_AFTER && stage > 1) {
    retreat = { from: stage, to: stage - 1 };
    d.retreatFrom = stage;
    s.stage = 0; s.n = 0;               // 退關後重新計算
  }
  return { streak: nNow, stageDeaths: d.stageDeaths[String(stage)] || 0, retreat };
}

/** 過關、換關、手動選關：連續死亡歸零 */
export function resetStreak(state) {
  const d = state.playStats.death = sanitizeDeath(state.playStats.death);
  d.streak = { stage: 0, n: 0, at: 0 };
}

/** 玩家選擇「回去再試」或自己跳回更高的關卡 → 清掉退關記憶 */
export function clearRetreat(state) {
  const d = state.playStats.death = sanitizeDeath(state.playStats.death);
  d.retreatFrom = 0;
}

/**
 * 診斷：回傳 { headline, tips:[{ text, action }] }。action 與 advisor 同形（{type:'drawer',name}｜{type:'map'}）
 */
export function diagnose(state, info = {}, retreat = null) {
  info = info || {};
  const tips = [];
  const who = info.who || '敵人';
  const headline = info.boss ? `被首領【${who}】擊倒` : `被【${who}】擊倒`;
  const lvGap = num(info.lvGap);
  if (lvGap > 3) tips.push({ text: `敵人比你高 ${Math.round(lvGap)} 級：先到低一點的關卡刷經驗，再回來`, action: { type: 'map' } });
  if (num(info.mit) > 0 && num(info.mit) < 0.35) tips.push({ text: `護甲偏低（只擋下 ${Math.round(num(info.mit) * 100)}% 傷害）：換更高護甲的裝備或強化`, action: { type: 'drawer', name: 'gear' } });
  if ((state.skillPoints || 0) > 0) tips.push({ text: `還有 ${state.skillPoints} 點技能點沒用`, action: { type: 'drawer', name: 'tree' } });
  const bg = betterGear(state);
  if (bg.count > 0) tips.push({ text: `背包有 ${bg.count} 件比身上更強的裝備`, action: { type: 'drawer', name: 'bag' } });
  const up = cheapestUpgrade(state);
  if (up && (state.gold || 0) >= up.cost) tips.push({ text: '金幣夠強化屬性了，先花掉', action: { type: 'drawer', name: 'upgrade' } });
  if (!tips.length) tips.push({ text: info.boss ? '首領比你強：先在前一關刷裝備與經驗，變強再挑戰' : '先退一關刷裝備與經驗，變強再回來', action: { type: 'map' } });
  return { headline, tips: tips.slice(0, 4), retreat };
}
