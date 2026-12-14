// V396 S5：戰士／遊俠／法師專屬線（純邏輯）。各 15 個任務，覺醒後依序出現；每個任務是「導師交代 → 達成條件 → 領獎」三步：
//   ① 解鎖（等級＋章節雙門檻）後出現在左側小卡，玩家點擊才播放導師對白並接下任務（不打斷戰鬥）
//   ② 接下後開始計數（從接到那一刻起算，不回溯）；條件達成後 ready＝true
//   ③ 玩家點擊領取：發獎勵、熟練度累積，進入下一個任務
// 旗標 isekai 關閉、尚未覺醒、不是戰／遊／法時，所有函式都直接略過。
import { isFeatureOn } from '../config/featureFlags.js?v=399';
import ARCS from '../data/story/isekai/classArcs.js?v=399';
import { CLASS_GOALS, MASTERY_FULL, MASTERY_MAX_PCT, SEAL_MASTERY } from '../data/story/isekai/classGoals.js?v=399';

export const CLASS_LINE_IDS = ['warrior', 'ranger', 'mage'];
export const CLASS_QUEST_COUNT = 15;
const MENTOR = { warrior: '老布朗', ranger: '凱菈', mage: '塞拉斯' };
const LINE_NAME = { warrior: '戰士線', ranger: '遊俠線', mage: '法師線' };

const _lines = {};
export function lineOf(classId) {
  if (!_lines[classId]) _lines[classId] = ARCS.filter((u) => u.classId === classId && CLASS_GOALS[u.id]).sort((a, b) => a.seq - b.seq);
  return _lines[classId];
}

const TERM = /^([a-z_0-9]+)(?:#([^@:]+))?(?:@(\d+)(\+)?)?:(\d+)$/;
export function parseClassTerm(s) {
  const m = TERM.exec(String(s).trim());
  return m ? { key: m[1], item: m[2] || null, ch: m[3] != null ? +m[3] : null, plus: !!m[4], n: +m[5] } : null;
}
const goalOfUnit = (u) => CLASS_GOALS[u.id].goal.map((g) => g.split('|').map(parseClassTerm));
const chOk = (t, chapter) => t.ch == null || (t.plus ? (chapter || 0) >= t.ch : chapter === t.ch);

const on = (s) => isFeatureOn('isekai') && !!s?.isekai && s.isekai.awakening?.stage === 'awakened' && !!s.isekai.cls && CLASS_LINE_IDS.includes(s.classId);
const tid = (gi, ti) => `g${gi}t${ti}`;
export const chapterReachedOf = (s) => Math.max(1, Math.ceil(Math.max(1, s.maxStageReached || s.stage || 1) / 10));

export function currentUnit(state) {
  if (!on(state)) return null;
  return lineOf(state.classId)[state.isekai.cls.done] || null;
}
export const gateOf = (u) => ({ lv: u.level, ch: u.objectiveInfo?.chapter?.[0] || 1 });
function unlocked(state, u) { const g = gateOf(u); return (state.level || 1) >= g.lv && chapterReachedOf(state) >= g.ch; }

function activeUnit(state) {
  const u = currentUnit(state);
  const c = state?.isekai?.cls;
  return u && c.started && !c.ready && unlocked(state, u) ? u : null;
}
function evaluate(state, u) {
  const c = state.isekai.cls;
  const ok = goalOf(state, u).every((alts, gi) => alts.some((t, ti) => t && (c.prog[tid(gi, ti)] || 0) >= t.n));
  if (ok) c.ready = true;
  return ok;
}
const goalOf = (state, u) => goalOfUnit(u);

/** 一般事件（key 與系統升階同名）。回傳 true＝有進度變化 */
export function classNote(state, key, n = 1, ctx = {}) {
  const u = activeUnit(state);
  if (!u) return false;
  let changed = false;
  const c = state.isekai.cls;
  goalOfUnit(u).forEach((alts, gi) => alts.forEach((t, ti) => {
    if (!t || t.key !== key || t.item || !chOk(t, ctx.chapter)) return;
    const id = tid(gi, ti);
    if ((c.prog[id] || 0) >= t.n) return;
    c.prog[id] = Math.min(t.n, (c.prog[id] || 0) + n); changed = true;
  }));
  if (changed) evaluate(state, u);
  return changed;
}
/** 取最大值的紀錄（連續擊殺、時間窗內擊殺）。value＝目前的紀錄 */
export function classMax(state, key, value, ctx = {}) {
  const u = activeUnit(state);
  if (!u) return false;
  let changed = false;
  const c = state.isekai.cls;
  goalOfUnit(u).forEach((alts, gi) => alts.forEach((t, ti) => {
    if (!t || t.key !== key || !chOk(t, ctx.chapter)) return;
    const id = tid(gi, ti);
    if (value > (c.prog[id] || 0)) { c.prog[id] = Math.min(t.n, value); changed = true; }
  }));
  if (changed) evaluate(state, u);
  return changed;
}
/** 任務道具：一般怪 6%、精英 25%、首領必掉（同系統升階） */
export function classRollItem(state, ctx = {}, rng = Math.random) {
  const u = activeUnit(state);
  if (!u) return false;
  const p = ctx.boss ? 1 : ctx.elite ? 0.25 : 0.06;
  const c = state.isekai.cls;
  let changed = false;
  goalOfUnit(u).forEach((alts, gi) => alts.forEach((t, ti) => {
    if (!t || t.key !== 'item' || !chOk(t, ctx.chapter) || changed) return;
    const id = tid(gi, ti);
    if ((c.prog[id] || 0) >= t.n) return;
    if (rng() < p) { c.prog[id] = (c.prog[id] || 0) + 1; changed = true; c._lastItem = t.item; }
  }));
  if (changed) evaluate(state, u);
  return changed;
}
export function classTakeItem(state) { const c = state?.isekai?.cls; if (!c || !c._lastItem) return null; const n = c._lastItem; delete c._lastItem; return n; }

/** 給畫面用 */
export function classView(state) {
  if (!on(state)) return null;
  const c = state.isekai.cls;
  const classId = state.classId;
  const line = lineOf(classId);
  if (!line.length) return null;
  const mentor = MENTOR[classId];
  if (c.done >= line.length) return { done: true, total: line.length, count: c.done, lineName: LINE_NAME[classId], mentor, mastery: (state.isekai.mastery[classId] || 0) };
  const u = line[c.done];
  const g = gateOf(u);
  const goal = goalOfUnit(u);
  const rows = goal.map((alts, gi) => {
    const best = alts.map((t, ti) => ({ t, cur: Math.min(t.n, c.prog[tid(gi, ti)] || 0) })).sort((a, b) => b.cur / b.t.n - a.cur / a.t.n)[0];
    return { key: best.t.key, item: best.t.item, ch: best.t.ch, cur: best.cur, n: best.t.n };
  });
  return {
    done: false, id: u.id, idx: c.done + 1, total: line.length, count: c.done, lineName: LINE_NAME[classId], mentor,
    name: u.name, obj: CLASS_GOALS[u.id].obj, gate: g, unlocked: unlocked(state, u), started: !!c.started, ready: !!c.ready,
    rows, cur: rows.reduce((a, r) => a + r.cur, 0), n: rows.reduce((a, r) => a + r.n, 0),
    mastery: state.isekai.mastery[classId] || 0,
  };
}

/** 導師對白（開始任務前播放） */
export function classBriefing(state) {
  const u = currentUnit(state);
  return u ? { id: u.id, title: u.title, lines: u.lines, mentor: MENTOR[state.classId] } : null;
}
/** 接下目前的任務（對白播完後呼叫） */
export function startClassQuest(state) {
  const u = currentUnit(state); const c = state?.isekai?.cls;
  if (!u || !c || c.started || !unlocked(state, u)) return false;
  c.started = true; c.prog = {}; c.ready = false;
  return true;
}

// ---- 獎勵 ----
const BAG = { 小: 1, 中: 3, 大: 10, 特大: 30 };
/** 純計算：這個任務的獎勵（不改 state） */
export function classReward(state, u) {
  const ch = Math.max(1, u.objectiveInfo?.chapter?.[1] || u.objectiveInfo?.chapter?.[0] || 1);
  const r = { gold: 0, dust: 0, protectStones: 0, soulCrystals: 0, mastery: 0, potion: false, titles: [], flags: [], items: [], texts: [] };
  for (const w of u.rewards || []) {
    const raw = w.raw || '';
    switch (w.kind) {
      case 'dust': r.dust += (w.n || 0) * (/傳說/.test(raw) ? 8 : /高階/.test(raw) ? 3 : 1) * ch; break;
      case 'gold': { const m = /金幣袋（(特大|大|中|小)）/.exec(raw); r.gold += (w.n || 1) * (BAG[m?.[1]] || 1) * 120 * ch * ch; break; }
      case 'protectStones': r.protectStones += w.n || 1; break;
      case 'crystals': r.soulCrystals += w.n || 0; break;
      case 'mastery':
        if (w.n) r.mastery += w.n;
        else if (/印記/.test(raw)) r.mastery += SEAL_MASTERY;
        else if (/勳章/.test(raw)) r.flags.push(`medal_${u.id}`);
        break;
      case 'medal': r.flags.push(`medal_${u.id}`); r.texts.push(raw); break;
      case 'potion': r.potion = true; break;
      case 'title': { const m = /「(.+?)」/.exec(raw); r.flags.push(`title_${u.id}`); r.titles.push(m ? m[1] : raw); break; }
      case 'startWeapon': r.items.push({ kind: 'weapon', name: raw.replace(/（.*$/, '') }); break;
      case 'lootBox': r.items.push({ kind: 'legendary', stage: ch * 10 }); break;
      case 'questItem': r.texts.push(raw); break;
      default: break;   // skillPoints：覺醒時已整批補發
    }
  }
  return r;
}

/** 玩家領取。回傳 { unit, reward, next } 或 null（道具由呼叫端依 reward.items 生成） */
export function claimClassQuest(state) {
  const u = currentUnit(state); const c = state?.isekai?.cls;
  if (!u || !c || !c.ready) return null;
  const r = classReward(state, u);
  state.gold = (state.gold || 0) + r.gold;
  state.dust = (state.dust || 0) + r.dust;
  if (r.protectStones) state.protectStones = (state.protectStones || 0) + r.protectStones;
  if (r.soulCrystals) state.soulCrystals = (state.soulCrystals || 0) + r.soulCrystals;
  if (r.mastery) state.isekai.mastery[state.classId] = (state.isekai.mastery[state.classId] || 0) + r.mastery;
  for (const f of r.flags) state.isekai.scripts.flags[f] = true;
  c.done += 1; c.started = false; c.ready = false; c.prog = {};
  return { unit: u, reward: r, next: currentUnit(state) };
}

// ---- 熟練度加成（B4）：單職上限 +8% 攻擊與生命；以一條專屬線全部完成的熟練度為滿值 ----
export function masteryPct(state) {
  if (!isFeatureOn('isekai') || !state?.isekai || state.isekai.awakening?.stage !== 'awakened') return 0;
  const m = (state.isekai.mastery && state.isekai.mastery[state.classId]) || 0;
  return Math.round(MASTERY_MAX_PCT * Math.min(1, m / MASTERY_FULL) * 100) / 100;
}
