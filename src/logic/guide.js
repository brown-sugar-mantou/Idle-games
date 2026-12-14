// V360：新手引導的狀態機（純邏輯，不碰畫面）。狀態存在 playStats.guide。
//   idx        目前第幾步（GUIDE_STEPS 的索引）
//   done       已完成的步驟 { id: true }（完成就永久記住，之後怎麼操作都不會退回）
//   base       目前這一步「開始時」的數值快照（相對型的完成條件用，例如「再擊殺 10 隻」）
//   finished   引導結束（完成或略過全部）
//   legacy     老帳號（開始前已有進度），一律不顯示引導
//   collapsed  對話框被收合成一行提示
//   rewarded   已領完成獎勵
import { GUIDE_STEPS, FINISH_REWARD } from '../data/guideSteps.js?v=400';
import { giveReward } from './quests.js?v=400';

const sum = (o) => Object.values(o || {}).reduce((a, v) => a + (Number(v) || 0), 0);

export function snapshot(st) {
  return {
    kills: Number(st.kills) || 0,
    upgrades: sum(st.upgrades),
    enh: Number(st.playStats && st.playStats.enhanceTries) || 0,
    accepted: (st.acceptedQuests || []).length,
    tree: sum(st.skillTree),
    sp: Number(st.skillPoints) || 0,
    stage: Number(st.maxStageReached) || 1,
    stageCur: Number(st.stage) || 1,
    level: Number(st.level) || 1,
  };
}

export function sanitizeGuide(g) {
  const src = (g && typeof g === 'object') ? g : {};
  const done = {};
  if (src.done && typeof src.done === 'object') for (const s of GUIDE_STEPS) if (src.done[s.id]) done[s.id] = true;
  let base = null;
  if (src.base && typeof src.base === 'object') {
    base = {};
    for (const k of ['kills', 'upgrades', 'enh', 'accepted', 'tree', 'sp', 'stage', 'stageCur', 'level']) base[k] = Math.max(0, Number(src.base[k]) || 0);
  }
  return {
    inited: !!src.inited,
    idx: Math.max(0, Math.min(GUIDE_STEPS.length, Math.floor(Number(src.idx)) || 0)),
    done, base,
    finished: !!src.finished, legacy: !!src.legacy, collapsed: !!src.collapsed, rewarded: !!src.rewarded,
  };
}

/** 老帳號判定：開始引導前就已經有明顯進度的人不要再教一次 */
export function isVeteran(st) {
  const ps = st.playStats || {};
  return (Number(ps.playMs) || 0) > 30 * 60 * 1000 || (Number(st.level) || 1) >= 8 || (Number(st.maxStageReached) || 1) >= 3 || (Number(st.kills) || 0) >= 300 || (Number(st.rebirthCount) || 0) > 0;
}

/** 第一次看到這個帳號時決定要不要引導 */
export function ensureGuide(st) {
  if (!st || !st.playStats) return null;
  const g = st.playStats.guide = sanitizeGuide(st.playStats.guide);
  if (!g.inited) {
    g.inited = true;
    if (isVeteran(st)) { g.finished = true; g.legacy = true; g.rewarded = true; }
  }
  return g;
}

export const guideActive = (st) => { const g = st && st.playStats && st.playStats.guide; return !!g && g.inited && !g.finished; };

/**
 * 依目前狀態前進：已經達成的任務步驟自動完成，直到遇到「還沒完成」「要按鈕確認」的步驟。
 * ctx = { st, scene: 'town'|'battle', login: { canClaim } }
 * 回傳 { completed: [步驟 id], finished }
 */
export function advanceGuide(st, ctx) {
  const g = ensureGuide(st);
  const completed = [];
  if (!g || g.finished) return { completed, finished: !!(g && g.finished) };
  for (let guard = 0; guard < GUIDE_STEPS.length + 2; guard++) {
    const step = GUIDE_STEPS[g.idx];
    if (!step) { g.finished = true; break; }
    if (!g.base) g.base = snapshot(st);
    if (step.kind === 'task' && step.done(ctx, g.base)) {
      g.done[step.id] = true; completed.push(step.id); g.idx += 1; g.base = snapshot(st);
      continue;
    }
    break;     // info／finish 要按鈕；task 還沒達成
  }
  return { completed, finished: g.finished };
}

/** 目前步驟的顯示資訊（不改狀態）。active=false 代表沒有要顯示的 */
export function currentGuide(st, ctx) {
  const g = st && st.playStats && st.playStats.guide;
  if (!g || !g.inited || g.finished) return { active: false };
  const step = GUIDE_STEPS[g.idx];
  if (!step) return { active: false };
  const base = g.base || snapshot(st);
  const progress = step.progress ? step.progress(ctx, base) : null;
  const hint = step.hint ? step.hint(ctx, base) : '';
  let mismatch = null;
  if (step.kind === 'task') {
    if (step.where === 'town' && ctx.scene !== 'town') mismatch = 'needTown';
    else if (step.where === 'battle' && ctx.scene !== 'battle') mismatch = 'needBattle';
  }
  return { active: true, step, index: g.idx, total: GUIDE_STEPS.length, progress, hint, mismatch, collapsed: g.collapsed };
}

/** 按「知道了」：info 步驟前進；finish 步驟領獎並結束 */
export function ackGuide(st, ctx, rng = Math.random) {
  const g = ensureGuide(st);
  if (!g || g.finished) return { ok: false };
  const step = GUIDE_STEPS[g.idx];
  if (!step || step.kind === 'task') return { ok: false };
  g.done[step.id] = true; g.idx += 1; g.base = snapshot(st);
  let gave = null;
  if (step.kind === 'finish') {
    g.finished = true;
    if (!g.rewarded) { g.rewarded = true; gave = giveReward(st, FINISH_REWARD, rng); }
  }
  const adv = advanceGuide(st, ctx);
  return { ok: true, step: step.id, gave, finished: g.finished, completed: adv.completed };
}

/** 略過目前這一步（只有 task 可略過） */
export function skipStep(st, ctx) {
  const g = ensureGuide(st);
  if (!g || g.finished) return { ok: false };
  const step = GUIDE_STEPS[g.idx];
  if (!step || step.kind !== 'task') return { ok: false };
  g.done[step.id] = true; g.idx += 1; g.base = snapshot(st);
  advanceGuide(st, ctx);
  return { ok: true, step: step.id };
}

/** 略過全部引導（不給完成獎勵） */
export function skipAllGuide(st) {
  const g = ensureGuide(st);
  if (!g) return false;
  g.finished = true; g.collapsed = false;
  return true;
}

/** 重看引導（設定裡的按鈕）。完成獎勵只領一次，不會重複發 */
export function restartGuide(st) {
  const g = ensureGuide(st);
  if (!g) return false;
  g.finished = false; g.legacy = false; g.idx = 0; g.done = {}; g.base = null; g.collapsed = false;
  return true;
}

export function setGuideCollapsed(st, v) {
  const g = ensureGuide(st);
  if (g) g.collapsed = !!v;
}
