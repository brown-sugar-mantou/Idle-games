// V363：主線任務狀態機（純邏輯，不碰畫面）。狀態存在 playStats.story（帳號層級）：
//   stageBest  歷史最高「通關」關卡（只增不減）
//   done       { 任務id: 完成時間 }      active  { 任務id: { base:{目標序號:基準值}, ev:{事件鍵:1}, ready } }
//   flags／lore／seen／titles            queue   待播放的對白 [{ id, q }]（只在主城播，戰鬥中不播）
// 流程：locked → available →（對 giver 說話或自動）active → ready →（對 turnIn 說話或自動）done
import { QUESTS, QUEST_BY_ID, DIALOGUES, LORE } from '../data/story/index.js?v=399';
import { STORY_NPCS } from '../data/story/npcs.js?v=399';
import { codexPct } from './codex.js?v=399';
import { giveReward, METRICS } from './quests.js?v=399';

const QUEUE_MAX = 20;
const STATS = {   // 絕對值型目標（支線的傳聞用）
  rebirth: (st) => num(st.rebirthCount), tier: (st) => num(st.abyssTierMax), tower: (st) => num(st.maxTowerFloor),
  weekly: (st) => num(st.playStats && st.playStats.weeklyClears), challenge: (st) => num(st.playStats && st.playStats.challengeClears),
  codex: (st) => { try { return codexPct(st, 'monster'); } catch { return 0; } },
};
const CLEAN = new WeakSet();
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function sanitizeStory(s) {
  const src = (s && typeof s === 'object') ? s : {};
  const done = {};
  if (src.done && typeof src.done === 'object') for (const id of Object.keys(src.done)) if (QUEST_BY_ID[id]) done[id] = Math.max(1, num(src.done[id], 1));
  const active = {};
  if (src.active && typeof src.active === 'object') {
    for (const id of Object.keys(src.active)) {
      const a = src.active[id];
      if (!QUEST_BY_ID[id] || done[id] || !a || typeof a !== 'object') continue;
      const base = {}; const ev = {};
      if (a.base && typeof a.base === 'object') for (const k of Object.keys(a.base).slice(0, 8)) base[k] = Math.max(0, num(a.base[k]));
      if (a.ev && typeof a.ev === 'object') for (const k of Object.keys(a.ev).slice(0, 12)) if (a.ev[k] && String(k).length <= 40) ev[k] = 1;
      active[id] = { base, ev, ready: !!a.ready };
    }
  }
  const pick = (o, ok, max) => {
    const r = {};
    if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (Object.keys(r).length >= max) break; if (ok(k) && o[k]) r[k] = 1; }
    return r;
  };
  const queue = Array.isArray(src.queue) ? src.queue.filter((x) => x && DIALOGUES[x.id] && QUEST_BY_ID[x.q]).slice(0, QUEUE_MAX).map((x) => ({ id: x.id, q: x.q })) : [];
  return {
    v: 1, inited: !!src.inited,
    stageBest: Math.max(0, Math.min(100, Math.floor(num(src.stageBest)))),
    done, active,
    flags: pick(src.flags, (k) => /^[a-zA-Z0-9_]{1,40}$/.test(k), 200),
    lore: pick(src.lore, (k) => !!LORE[k], 60),
    seen: pick(src.seen, (k) => /^[a-zA-Z0-9_]{1,48}$/.test(k), 300),
    titles: Array.isArray(src.titles) ? [...new Set(src.titles.map((t) => String(t).slice(0, 16)).filter(Boolean))].slice(0, 40) : [],
    tracked: QUEST_BY_ID[src.tracked] ? src.tracked : '',
    queue,
  };
}

const veteranish = (st) => {
  const ps = st.playStats || {};
  return !!(ps.guide && ps.guide.legacy) || num(st.maxStageReached, 1) >= 3 || num(st.rebirthCount) > 0 || num(ps.playMs) > 30 * 60 * 1000 || num(st.level, 1) >= 8;
};

/** 補欄位、併入 stageBest；第一次看到老帳號時「靜默回填」已經走過的任務（照發獎勵、不彈對白） */
export function ensureStory(st) {
  if (!st || !st.playStats) return null;
  let s = st.playStats.story;
  if (!s || !CLEAN.has(s)) { s = st.playStats.story = sanitizeStory(s); CLEAN.add(s); }   // 每個物件只清理一次（呼叫端持有的參照才不會失效）
  s.stageBest = Math.max(s.stageBest, Math.min(100, Math.max(0, num(st.maxStageReached, 1) - 1)));
  if (!s.inited) {
    s.inited = true;
    if (veteranish(st)) backfill(st, s);
  }
  return s;
}

function backfill(st, s) {
  const gave = [];
  for (const q of QUESTS) {
    if (s.done[q.id] || q.kind !== 'main' || num(q.back, 999) > s.stageBest) continue;
    if (q.requires && q.requires.quests && !q.requires.quests.every((id) => s.done[id])) continue;
    gave.push(...finish(st, s, q, Date.now(), true));
  }
  s.backfilled = gave.length;
}

const hasAll = (s, ids) => (ids || []).every((id) => s.done[id]);

export function requiresMet(st, q) {
  const s = st.playStats.story, r = q.requires || {};
  if (r.quests && !hasAll(s, r.quests)) return false;
  if (r.stageBest && s.stageBest < r.stageBest) return false;
  if (r.flags && !r.flags.every((f) => s.flags[f])) return false;
  if (r.rebirth && num(st.rebirthCount) < r.rebirth) return false;
  if (r.tier && num(st.abyssTierMax) < r.tier) return false;
  if (r.class && st.classId !== r.class) return false;
  if (r.guide && !(st.playStats.guide && (st.playStats.guide.finished || st.playStats.guide.legacy))) return false;
  return true;
}

export function questStatus(st, q) {
  const s = st.playStats.story;
  if (s.done[q.id]) return 'done';
  const a = s.active[q.id];
  if (a) return a.ready ? 'ready' : 'active';
  return requiresMet(st, q) ? 'available' : 'locked';
}

/** 單一目標的進度 { cur, goal, done, text } */
export function objectiveState(st, q, i, ctx = {}) {
  const s = st.playStats.story, o = q.objectives[i], a = s.active[q.id] || { base: {}, ev: {} };
  const ps = st.playStats;
  let cur = 0, goal = 1;
  switch (o.type) {
    case 'stage': goal = o.at; cur = Math.min(goal, s.stageBest); break;
    case 'boss': goal = o.chapter * 10; cur = Math.min(goal, s.stageBest); break;
    case 'metric': { goal = o.n; const b = a.base[i] != null ? a.base[i] : METRICS[o.metric](ps); cur = Math.max(0, Math.min(goal, Math.floor(METRICS[o.metric](ps) - b))); break; }
    case 'talk': cur = a.ev[`talk:${o.npc}`] ? 1 : 0; break;
    case 'facility': cur = (o.fns || [o.fn]).some((f) => a.ev[`facility:${f}`]) ? 1 : 0; break;
    case 'visit': cur = a.ev[`visit:${o.key}`] ? 1 : 0; break;
    case 'town': cur = (a.ev[`town:${o.town}`] || ctx.townId === o.town) ? 1 : 0; break;
    case 'level': goal = o.n; cur = Math.min(goal, num(st.level, 1)); break;
    case 'flag': cur = (o.flags || [o.flag]).some((f) => s.flags[f]) ? 1 : 0; break;
    case 'stat': { goal = o.n; cur = Math.min(goal, STATS[o.stat](st)); break; }
    case 'login': goal = o.days; cur = Math.min(goal, num(ps.login && ps.login.total)); break;
    default: break;
  }
  return { cur, goal, done: cur >= goal, text: o.text || '' };
}

export function questProgress(st, q, ctx) { return q.objectives.map((_, i) => objectiveState(st, q, i, ctx)); }

/** 全部任務的狀態（日誌用） */
export function storyList(st, ctx) {
  ensureStory(st);
  return QUESTS.map((q) => ({ q, status: questStatus(st, q), progress: questStatus(st, q) === 'active' || questStatus(st, q) === 'ready' ? questProgress(st, q, ctx) : [] }));
}

/** 事件：在「進行中」的任務上記一筆（talk／facility／town） */
export function noteEvent(st, kind, key) {
  const s = ensureStory(st);
  if (!s) return;
  const k = `${kind}:${key}`;
  for (const id of Object.keys(s.active)) {
    const q = QUEST_BY_ID[id];
    if (q && q.objectives.some((o) => o.type === kind && (o.npc === key || o.fn === key || o.town === key || o.key === key || (o.fns && o.fns.includes(key))))) s.active[id].ev[k] = 1;
  }
}

function queueDialogue(s, qid, kind) {
  const q = QUEST_BY_ID[qid]; const did = q && q.dialogue && q.dialogue[kind];
  if (did && DIALOGUES[did] && s.queue.length < QUEUE_MAX) s.queue.push({ id: did, q: qid });
}

function accept(st, s, q, now, events) {
  const base = {};
  q.objectives.forEach((o, i) => { if (o.type === 'metric') base[i] = METRICS[o.metric](st.playStats); });
  s.active[q.id] = { base, ev: {}, ready: false };
  if (!s.tracked) s.tracked = q.id;
  queueDialogue(s, q.id, 'start');
  events.push({ type: 'accepted', id: q.id });
}

function finish(st, s, q, now, silent, rng = Math.random) {
  delete s.active[q.id];
  s.done[q.id] = now;
  const r = q.reward || {};
  const gave = giveReward(st, r, rng);
  if (r.lore && LORE[r.lore]) { s.lore[r.lore] = 1; gave.push(`📜傳說碎片〈${LORE[r.lore].title}〉`); }
  if (r.title && !s.titles.includes(r.title)) { s.titles.push(r.title); gave.push(`稱號【${r.title}】`); }
  for (const f of q.setFlags || []) s.flags[f] = 1;
  if (r.unlock && /^[a-z0-9_]{1,40}$/.test(r.unlock)) { st.playStats.unlocks = st.playStats.unlocks || {}; st.playStats.unlocks[r.unlock] = true; }
  if (s.tracked === q.id) s.tracked = '';
  if (!silent) queueDialogue(s, q.id, 'done');
  return gave;
}

/**
 * 每秒呼叫：自動接任務、目標達成 → ready、不用回報的任務自動完成。回傳事件 [{type:'accepted'|'ready'|'done', id, gave?}]
 * ctx = { townId, now }
 */
export function advanceStory(st, ctx = {}, rng = Math.random) {
  const s = ensureStory(st); const events = [];
  if (!s) return events;
  const now = ctx.now || Date.now();
  for (let pass = 0; pass < 30; pass++) {
    let changed = false;
    for (const q of QUESTS) {
      if (s.done[q.id]) continue;
      const a = s.active[q.id];
      if (!a) {
        if (!q.giver && requiresMet(st, q)) { accept(st, s, q, now, events); changed = true; }
        continue;
      }
      if (!a.ready && questProgress(st, q, ctx).every((p) => p.done)) { a.ready = true; events.push({ type: 'ready', id: q.id }); changed = true; }
      if (a.ready && !q.turnIn) { events.push({ type: 'done', id: q.id, gave: finish(st, s, q, now, false, rng) }); changed = true; }
    }
    if (!changed) break;
  }
  return events;
}

/** 與劇情 NPC 說話：記事件 → 接任務（giver）→ 交任務（turnIn）→ 連鎖推進。回傳事件陣列（可能是空的） */
export function talkTo(st, npc, ctx = {}, rng = Math.random) {
  const s = ensureStory(st); const events = [];
  if (!s) return events;
  const now = ctx.now || Date.now();
  noteEvent(st, 'talk', npc);
  events.push(...advanceStory(st, ctx, rng));
  for (let round = 0; round < 6; round++) {
    let did = false;
    for (const q of QUESTS) {
      if (s.done[q.id]) continue;
      const a = s.active[q.id];
      if (a && a.ready && q.turnIn && q.turnIn.npc === npc) { events.push({ type: 'done', id: q.id, gave: finish(st, s, q, now, false, rng) }); did = true; }
      else if (!a && q.giver && q.giver.npc === npc && requiresMet(st, q)) { accept(st, s, q, now, events); did = true; }
    }
    if (!did) break;
    events.push(...advanceStory(st, ctx, rng));
  }
  return events;
}

/** 看一眼下一段待播對白（不改狀態）；host 播完再呼叫 ackDialogue */
export function nextDialogue(st) {
  const s = ensureStory(st);
  if (!s || !s.queue.length) return null;
  const e = s.queue[0];
  return { id: e.id, q: e.q, lines: DIALOGUES[e.id].lines, choices: DIALOGUES[e.id].choices || null, seen: !!s.seen[e.id] };
}

export function ackDialogue(st, choiceFlag) {
  const s = ensureStory(st);
  if (!s || !s.queue.length) return null;
  const e = s.queue.shift();
  s.seen[e.id] = 1;
  if (choiceFlag) s.flags[String(choiceFlag).slice(0, 40)] = 1;
  return e;
}

/** 追蹤欄用：目前最該做的一件事。go：{ type:'npc'|'battle'|'gate', ... } */
export function storyFocus(st, ctx = {}) {
  const s = ensureStory(st);
  if (!s) return null;
  const list = QUESTS.filter((q) => !q.requires || !q.requires.class || q.requires.class === st.classId).map((q) => ({ q, status: questStatus(st, q) }));
  const find = (pool) => {                                       // 主線優先；沒有主線可做才顯示支線
    const ready = pool.find((x) => x.status === 'ready' && x.q.turnIn);
    const act = pool.find((x) => x.status === 'active');
    const avail = pool.find((x) => x.status === 'available' && x.q.giver);
    return (s.tracked && pool.find((x) => x.q.id === s.tracked && (x.status === 'active' || x.status === 'ready'))) || ready || act || avail;
  };
  const pick = find(list.filter((x) => x.q.kind === 'main')) || find(list.filter((x) => x.q.kind !== 'main'));
  if (!pick) return null;
  const q = pick.q;
  if (pick.status === 'available') return { q, status: 'available', text: `與${(STORY_NPCS[q.giver.npc] || {}).name || '對方'}交談`, progress: [], go: { type: 'npc', npc: q.giver.npc } };
  if (pick.status === 'ready') return { q, status: 'ready', text: '回報', progress: [], go: { type: 'npc', npc: q.turnIn.npc } };
  const progress = questProgress(st, q, ctx);
  const o = q.objectives[progress.findIndex((p) => !p.done)] || q.objectives[0];
  const p = progress.find((x) => !x.done) || progress[0];
  let go = null;
  if (o.type === 'talk') go = { type: 'npc', npc: o.npc };
  else if (o.type === 'town') go = { type: 'gate', town: o.town };
  else if (o.type === 'stage' || o.type === 'boss' || o.type === 'metric') go = { type: 'battle' };
  else if (o.type === 'facility') go = { type: 'facility', fn: o.fn, fns: o.fns };
  else if (o.type === 'visit') go = { type: 'point', x: o.x, y: o.y, town: o.town };
  return { q, status: 'active', text: p ? p.text : q.journal, progress, cur: p ? p.cur : 0, goal: p ? p.goal : 1, go };
}

export function loreCount(st) { const s = st && st.playStats && st.playStats.story; return s ? Object.keys(s.lore).length : 0; }
export function chapterDoneCount(st, ch) { const s = st.playStats.story; return QUESTS.filter((q) => q.chapter === ch && s.done[q.id]).length; }
