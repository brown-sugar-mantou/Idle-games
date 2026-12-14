// V392 S3：系統升階引擎（純邏輯）。
// 每個開局系統有 8 幕，完成一幕升 1 階（劇情 tier 2～9）。每幕要先達到「等級＋章節」雙門檻才開始計數，
// 目標達成後 ready＝true，由玩家按下提示才播放該幕並升階（所以離線或戰鬥中達成的幕會自動排隊，不會被打斷）。
// 引擎階級（system.tier，0～9）＝round(完成幕數 × 9 / 8)，所以滿 8 幕剛好是 9，數值曲線與既有系統上限不變。
import { isFeatureOn } from '../config/featureFlags.js?v=399';
import { ACT_GATES, ACT_GOALS } from '../data/story/isekai/actGoals.js?v=399';
import { bountyNote, bountyStreak, bountyCheckState } from './systemBounty.js?v=399';
import { classNote, classMax, classRollItem, classTakeItem } from './classArc.js?v=399';

export const ACT_COUNT = 8;
export const engineTierOf = (acts) => Math.max(0, Math.min(9, Math.round(Math.max(0, acts) * 9 / 8)));
export const storyTierOf = (acts) => Math.max(1, Math.min(9, acts + 1));

const on = (s) => isFeatureOn('isekai') && !!s?.isekai;
export const chapterOf = (stage) => Math.max(1, Math.ceil(Math.max(1, stage || 1) / 10));
export const chapterReached = (state) => chapterOf(state.maxStageReached || state.stage || 1);

// 計數器登錄表：所有合法的事件 key（含說明），測試會檢查目標表只用這裡的 key
export const COUNTERS = {
  crit: '暴擊命中', crit_elite: '暴擊命中精英／首領', crit_boss: '暴擊命中首領', crit_win: '30 秒內暴擊',
  kill: '擊殺', kill_elite: '擊殺精英', kill_boss: '擊殺首領', kill_crit: '暴擊擊殺', kill_skill: '技能擊殺',
  kill_lowhp: '低血量擊殺', kill_elite_lowhp: '低血量擊殺精英', kill_boss_lowhp: '低血量擊殺首領',
  kill_minion: '暗影隨從擊殺', kill_turret: '砲台擊殺', kill_elite_2m: '雙隨從在場擊殺精英', kill_boss_2t: '雙砲台在場擊殺首領',
  enhance: '裝備強化', enhance_high: '高階強化（+10 以上）',
  steal: '竊取', steal_elite: '竊取精英', steal_boss: '竊取首領', steal_big: '竊取精英／首領',
  minion_summon: '召喚暗影隨從', turret_deploy: '部署砲台',
  wave: '清除一波', wave_2t: '雙砲台在場清波', wave_2m: '雙隨從在場清波', kill_elite_echo: '殘響增傷下擊殺精英／首領', wave_fast: '60 秒內連續清波', streak_wave: '連續無死亡清波',
  echo: '戰死回溯', offline_claim: '領取離線收益', idle_min: '掛機戰鬥（分鐘）', mirror: '鏡像複製', shield: '瀕死護盾',
  item: '任務道具',
  kill_elite_skill: '技能擊殺精英／首領', boss_fast90: '90 秒內擊殺首領', kill_streak: '不死亡連續擊殺', kill_win120: '120 秒內擊殺',
  clone_summon: '英靈分身降臨', kill_clone: '分身在場擊殺', kill_elite_clone: '分身在場擊殺精英／首領',
  cdr_trigger: '冷卻節拍觸發', cast_boss: '首領戰中施放技能', skill_cast: '施放技能', relic: '挖出首殺遺物',
  luck_drop: '幸運增幅下的裝備掉落', luck_rare: '幸運增幅獲得稀有以上', luck_pity: '幸運值兌現（出傳說）', smelt: '煉成陣熔煉裝備',
  burst: '元素共振爆破', kill_elite_burst: '共振爆破擊殺精英', xp_release: '釋放壓級爆發', kill_xp_elite: '爆發期間擊殺精英／首領', kill_xp_boss: '爆發期間擊殺首領', st_gold: '持有金幣',
  st_enh: '裝備最高強化等級', st_high2: '+10 以上裝備件數', st_equip_high: '身上 +10 以上裝備件數',
};
const STATE_KEYS = new Set(['st_gold', 'st_enh', 'st_high2', 'st_equip_high']);

const TERM = /^([a-z_0-9]+)(?:#([^@:]+))?(?:@(\d+))?:(\d+)$/;
export function parseTerm(s) {
  const m = TERM.exec(String(s).trim());
  if (!m) return null;
  return { key: m[1], item: m[2] || null, ch: m[3] != null ? +m[3] : null, n: +m[4] };
}
// 把「一個目標」解析成群組陣列（群組＝多選一，群組之間要全部達成）
export function parseGoal(goal) {
  return goal.map((g) => g.split('|').map(parseTerm));
}

export function goalOf(state, actIdx = null) {
  const id = state.isekai.system.id;
  const i = actIdx != null ? actIdx : state.isekai.arc.acts;
  const g = ACT_GOALS[id]?.[i];
  return g ? parseGoal(g) : null;
}
export const hasArc = (state) => !!ACT_GOALS[state?.isekai?.system?.id];

export function currentGate(state) {
  const a = state.isekai.arc.acts;
  return a < ACT_COUNT ? ACT_GATES[a] : null;
}
export function isUnlocked(state) {
  const g = currentGate(state);
  return !!g && (state.level || 1) >= g.lv && chapterReached(state) >= g.ch;
}

// 目前可以計數嗎？（旗標開、已綁定有目標表的系統、這幕已解鎖、還沒達成）
function active(state) {
  if (!on(state) || state.isekai.awakening.stage === undefined) return false;
  const arc = state.isekai.arc;
  return hasArc(state) && !arc.ready && arc.acts < ACT_COUNT && isUnlocked(state);
}

const tid = (gi, ti) => `g${gi}t${ti}`;
function termDone(state, term, id) { return (state.isekai.arc.prog[id] || 0) >= term.n; }
function evaluate(state) {
  const goal = goalOf(state);
  if (!goal) return false;
  const ok = goal.every((alts, gi) => alts.some((t, ti) => t && termDone(state, t, tid(gi, ti))));
  if (ok) state.isekai.arc.ready = true;
  return ok;
}

// 收到一個事件。ctx.chapter＝事件發生的章節。回傳 true＝有進度變化。
// V393 S4：同一個事件同時餵給「委託」（不受幕解鎖影響）與「升階目標」
export function note(state, key, n = 1, ctx = {}) {
  const b = bountyNote(state, key, n);
  const k = classNote(state, key, n, ctx);   // V396 S5：專屬線（任務自己判斷是否接下、是否解鎖）
  return arcNote(state, key, n, ctx) || b || k;
}
function arcNote(state, key, n = 1, ctx = {}) {
  if (!active(state)) return false;
  const goal = goalOf(state);
  if (!goal) return false;
  let changed = false;
  goal.forEach((alts, gi) => alts.forEach((t, ti) => {
    if (!t || t.key !== key || t.item || STATE_KEYS.has(t.key)) return;
    if (t.ch != null && ctx.chapter !== t.ch) return;
    const id = tid(gi, ti);
    state.isekai.arc.prog[id] = Math.min(t.n, (state.isekai.arc.prog[id] || 0) + n);
    changed = true;
  }));
  if (changed) evaluate(state);
  return changed;
}

// ---- 需要執行期狀態的特殊計數（不存檔；重新整理後從 0 開始）----
let _critTimes = [];
let _streak = 0;
let _lastWaveAt = 0;
let _killStreak = 0;       // V396：不死亡連續擊殺
let _killTimes = [];       // V396：120 秒內擊殺
export function resetRuntime() { _critTimes = []; _streak = 0; _lastWaveAt = 0; _killStreak = 0; _killTimes = []; }

export function noteCrit(state, ctx = {}, nowMs = Date.now()) {
  let changed = note(state, 'crit', 1, ctx);
  if (ctx.elite || ctx.boss) changed = note(state, 'crit_elite', 1, ctx) || changed;
  if (ctx.boss) changed = note(state, 'crit_boss', 1, ctx) || changed;
  if (!active(state)) return changed;
  _critTimes.push(nowMs);
  while (_critTimes.length && nowMs - _critTimes[0] > 30000) _critTimes.shift();
  goalOf(state)?.forEach((alts, gi) => alts.forEach((t, ti) => {
    if (!t || t.key !== 'crit_win') return;
    if (t.ch != null && ctx.chapter !== t.ch) return;
    const id = tid(gi, ti);
    if (_critTimes.length > (state.isekai.arc.prog[id] || 0)) { state.isekai.arc.prog[id] = Math.min(t.n, _critTimes.length); changed = true; }
  }));
  if (changed) evaluate(state);
  return changed;
}

export function noteDeath() { _streak = 0; _killStreak = 0; }
// 一波清完：ctx { chapter, twoTurrets, nowMs }
export function noteWave(state, ctx = {}) {
  const nowMs = ctx.nowMs || Date.now();
  _streak += 1;
  const fast = _lastWaveAt && nowMs - _lastWaveAt <= 60000;
  _lastWaveAt = nowMs;
  let ch = note(state, 'wave', 1, ctx);
  // V393：實戰傳進來的是在場數量（turrets／minions）；舊的測試傳旗標（twoTurrets），兩種都吃（S3 起 wave_2t 在實戰中一直沒被數到）
  if (ctx.twoTurrets || (ctx.turrets || 0) >= 2) ch = note(state, 'wave_2t', 1, ctx) || ch;
  if (ctx.twoMinions || (ctx.minions || 0) >= 2) ch = note(state, 'wave_2m', 1, ctx) || ch;
  if (fast) ch = note(state, 'wave_fast', 1, ctx) || ch;
  ch = bountyStreak(state, _streak) || ch;
  if (!active(state)) return ch;
  goalOf(state)?.forEach((alts, gi) => alts.forEach((t, ti) => {
    if (!t || t.key !== 'streak_wave') return;
    if (t.ch != null && ctx.chapter !== t.ch) return;
    const id = tid(gi, ti);
    if (_streak > (state.isekai.arc.prog[id] || 0)) { state.isekai.arc.prog[id] = Math.min(t.n, _streak); ch = true; }
  }));
  if (ch) evaluate(state);
  return ch;
}

// 擊殺：依情境同時發出多個 key，並判斷任務道具掉落。
// ctx { chapter, elite, boss, crit, lowHp, minion, turret, skill, minions, turrets }
export function noteKill(state, ctx = {}, rng = Math.random) {
  if (!on(state)) return false;
  const c = { chapter: ctx.chapter };
  let ch = note(state, 'kill', 1, c);
  const e = (k) => { ch = note(state, k, 1, c) || ch; };
  const big = !!(ctx.elite || ctx.boss);
  if (ctx.elite) e('kill_elite');
  if (ctx.boss) { e('kill_boss'); if (!ctx.elite) e('kill_elite'); }
  if (ctx.crit) e('kill_crit');
  if (ctx.skill) e('kill_skill');
  if (ctx.lowHp) { e('kill_lowhp'); if (ctx.elite || ctx.boss) e('kill_elite_lowhp'); if (ctx.boss) e('kill_boss_lowhp'); }
  if (ctx.minion) e('kill_minion');
  if (ctx.turret) e('kill_turret');
  if (big && (ctx.minions || 0) >= 2) e('kill_elite_2m');
  if (ctx.boss && (ctx.turrets || 0) >= 2) e('kill_boss_2t');
  if (big && ctx.echo) e('kill_elite_echo');
  if (ctx.burst && big) e('kill_elite_burst');   // V398 S6：元素共振爆破擊殺
  if (ctx.xpBurst && big) { e('kill_xp_elite'); if (ctx.boss) e('kill_xp_boss'); }   // V398 S6：壓級爆發期間擊殺
  if ((ctx.clones || 0) >= 1) { e('kill_clone'); if (big) e('kill_elite_clone'); }   // V397 S6
  // V396 S5：專屬線用的擊殺事件
  if (big && ctx.skill) e('kill_elite_skill');
  if (ctx.boss && ctx.lifeMs != null && ctx.lifeMs <= 90000) e('boss_fast90');
  _killStreak += 1;
  const nowMs = ctx.nowMs || Date.now();
  _killTimes.push(nowMs);
  while (_killTimes.length && nowMs - _killTimes[0] > 120000) _killTimes.shift();
  ch = classMax(state, 'kill_streak', _killStreak, c) || ch;
  ch = classMax(state, 'kill_win120', _killTimes.length, c) || ch;
  ch = classRollItem(state, ctx, rng) || ch;
  ch = rollItem(state, ctx, rng) || ch;
  return ch;
}

// 任務道具：只在目標指定的章節掉落；一般怪 6%、精英 25%、首領必掉
export function rollItem(state, ctx = {}, rng = Math.random) {
  if (!active(state)) return false;
  const p = ctx.boss ? 1 : ctx.elite ? 0.25 : 0.06;
  let changed = false;
  goalOf(state)?.forEach((alts, gi) => alts.forEach((t, ti) => {
    if (!t || t.key !== 'item') return;
    if (t.ch != null && ctx.chapter !== t.ch) return;
    const id = tid(gi, ti);
    if ((state.isekai.arc.prog[id] || 0) >= t.n || changed) return;
    if (rng() < p) { state.isekai.arc.prog[id] = (state.isekai.arc.prog[id] || 0) + 1; changed = true; state.isekai.arc._lastItem = t.item; }
  }));
  if (changed) evaluate(state);
  return changed;
}
export function takeLastItem(state) { const n = state.isekai.arc._lastItem; delete state.isekai.arc._lastItem; return n || classTakeItem(state) || null; }

// 讀裝備現況的目標（st_*）。可定期呼叫；也在強化後呼叫
export function checkState(state) {
  const bc = bountyCheckState(state);
  if (!active(state)) return bc;
  const gear = [...Object.values(state.equipment || {}), ...(state.inventory || [])].filter((i) => i && i.slot);
  const worn = Object.values(state.equipment || {}).filter(Boolean);
  const lv = (i) => i.upgradeLevel || 0;
  const vals = { st_gold: Math.max(0, Math.floor(Number(state.gold) || 0)), st_enh: Math.max(0, ...gear.map(lv)), st_high2: gear.filter((i) => lv(i) >= 10).length, st_equip_high: worn.filter((i) => lv(i) >= 10).length };
  let changed = false;
  goalOf(state)?.forEach((alts, gi) => alts.forEach((t, ti) => {
    if (!t || !STATE_KEYS.has(t.key)) return;
    const id = tid(gi, ti); const v = Math.min(t.n, vals[t.key] || 0);
    if (v > (state.isekai.arc.prog[id] || 0)) { state.isekai.arc.prog[id] = v; changed = true; }
  }));
  if (changed) evaluate(state);
  return changed || bc;
}

// 給畫面用：目前這幕的狀態
export function arcView(state) {
  if (!on(state) || !hasArc(state)) return null;
  const arc = state.isekai.arc;
  if (arc.acts >= ACT_COUNT) return { done: true, acts: arc.acts, tier: storyTierOf(arc.acts) };
  const gate = currentGate(state);
  const unlocked = isUnlocked(state);
  const goal = goalOf(state);
  const groups = goal.map((alts, gi) => {
    // 多選一：顯示進度最高的那個
    let best = null;
    alts.forEach((t, ti) => {
      const cur = Math.min(t.n, arc.prog[tid(gi, ti)] || 0);
      const frac = cur / t.n;
      if (!best || frac > best.frac) best = { frac, cur, n: t.n, term: t, alts: alts.length };
    });
    const t = best.term;
    return { label: t.item ? `收集「${t.item}」` : COUNTERS[t.key] || t.key, ch: t.ch, cur: best.cur, n: best.n, done: best.cur >= best.n };
  });
  return { done: false, act: arc.acts + 1, ready: !!arc.ready, unlocked, gate, groups, tier: storyTierOf(arc.acts) };
}

// 玩家確認後領取：升階。回傳 { act, storyTier, engineTier, dust, gold } 或 null
export function claimAct(state) {
  const arc = state.isekai?.arc;
  if (!on(state) || !arc || !arc.ready || arc.acts >= ACT_COUNT) return null;
  arc.acts += 1;
  arc.prog = {}; arc.ready = false; delete arc._lastItem;
  const eng = engineTierOf(arc.acts);
  state.isekai.system.tier = eng;
  const dust = 30 * arc.acts;
  const gold = 80 * arc.acts * arc.acts;
  state.dust = (state.dust || 0) + dust;
  state.gold = (state.gold || 0) + gold;
  if (arc.acts >= ACT_COUNT) state.isekai.scripts.flags.arc_done = 1;
  return { act: arc.acts, storyTier: storyTierOf(arc.acts), engineTier: eng, dust, gold };
}
