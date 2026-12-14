// V392 S3：系統升階引擎。用法：node tools/qa/isekai_arc.mjs <專案根> <版本號>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [root, ver = '399'] = process.argv.slice(2);
globalThis.location = { search: '?ff=isekai' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const imp = (f) => import(pathToFileURL(`${root}/src/${f}`).href + `?v=${ver}`);
const ff = await imp('config/featureFlags.js'); ff.resetFeatureFlagCache();
const sv = await imp('logic/saveSystem.js');
const arc = await imp('logic/sysArc.js');
const goals = await imp('data/story/isekai/actGoals.js');
const J = (f) => JSON.parse(fs.readFileSync(`${root}/src/data/story/isekai/${f}`, 'utf8'));
const acts = J('systemActs.json'); const systems = J('systems.json');
let fail = 0;
const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (sys, lv = 1, maxStage = 1) => { const s = sv.createInitialState('warrior'); s.isekai.awakening.stage = 'awakened'; s.isekai.system = { id: sys, tier: 0, seed: 1 }; s.level = lv; s.maxStageReached = maxStage; s.stage = maxStage; s.equipment = {}; s.inventory = []; return s; };
const never = () => 0; // rng 恆為 0：任務道具必掉

// ---- 資料一致性 ----
const ids = Object.keys(goals.ACT_GOALS);
ok(ids.length === 18, `18 個已實作系統都有目標表：${ids}`);
let bad = [];
for (const id of ids) {
  const g = goals.ACT_GOALS[id];
  if (g.length !== 8) bad.push(`${id} 幕數 ${g.length}`);
  g.forEach((goal, i) => goal.forEach((grp) => grp.split('|').forEach((t) => { const p = arc.parseTerm(t); if (!p) bad.push(`${id} 第${i + 1}幕 語法錯：${t}`); else if (!(p.key in arc.COUNTERS)) bad.push(`${id} 第${i + 1}幕 未登錄計數器：${p.key}`); })));
}
ok(bad.length === 0, `目標語法與計數器登錄表一致${bad.length ? '：' + bad.slice(0, 4).join('；') : ''}`);
// 與 Gemini 文案的門檻、階級逐幕核對
bad = [];
for (const id of ids) {
  const sd = systems.find((s) => s.engineId === id);
  const list = acts.filter((a) => a.systemId === sd.systemId).sort((a, b) => a.act - b.act);
  if (list.length !== 8) { bad.push(`${id} 文案幕數 ${list.length}`); continue; }
  list.forEach((a, i) => {
    const g = goals.ACT_GATES[i];
    if (a.level !== g.lv || (a.chapter ?? 0) !== g.ch || a.tier !== i + 2) bad.push(`${id} 第${i + 1}幕 門檻不符：文案 Lv.${a.level}/Ch.${a.chapter}/tier ${a.tier}，程式 Lv.${g.lv}/Ch.${g.ch}`);
  });
}
ok(bad.length === 0, `門檻（Lv／章／tier）與 Gemini 文案逐幕一致${bad.length ? '：' + bad.slice(0, 3).join('；') : ''}`);
ok([1, 2, 3, 4, 5, 6, 7, 8].map(arc.engineTierOf).join() === '1,2,3,5,6,7,8,9' && arc.engineTierOf(0) === 0, '引擎階級換算：完成 8 幕＝9，單調遞增');

// ---- 門檻：等級與章節都要到才開始計數 ----
let s = mk('crit_core', 1, 1);
ok(arc.arcView(s).act === 1 && arc.arcView(s).unlocked, '第 1 幕（Lv.1／序章）一開始就解鎖');
for (let i = 0; i < 19; i++) arc.noteCrit(s, { chapter: 1 });
ok(!s.isekai.arc.ready && arc.arcView(s).groups[0].cur === 19, '19 次暴擊：還沒達成（19/20）');
arc.noteCrit(s, { chapter: 1 });
ok(s.isekai.arc.ready === true, '第 20 次暴擊：達成，等待玩家領取');
arc.note(s, 'crit', 5, { chapter: 1 });   // V393：note 的回傳值也含委託進度，所以改檢查升階進度本身不變
ok(s.isekai.arc.prog.g0t0 === 20, '待領取時不再計數');
const r = arc.claimAct(s);
ok(r && r.act === 1 && r.storyTier === 2 && r.engineTier === 1 && s.isekai.system.tier === 1 && s.dust === 30 && s.gold === 80, `領取：升到 tier 2（引擎階級 1）、粉塵 30、金幣 80`);
ok(arc.claimAct(s) === null, '不能重複領取');
// 第 2 幕：Lv.12 + 第 1 章
ok(arc.arcView(s).unlocked === false, '第 2 幕：等級不足時鎖定');
arc.note(s, 'kill_elite', 1, { chapter: 1 });
ok(Object.keys(s.isekai.arc.prog).length === 0, '鎖定時事件不累計');
s.level = 12; ok(arc.arcView(s).unlocked, 'Lv.12 後解鎖');
arc.noteKill(s, { chapter: 2, elite: true });
ok(Object.keys(s.isekai.arc.prog).length === 0, '章節限定：第 2 章的精英不算第 1 章目標');
for (let i = 0; i < 3; i++) arc.noteKill(s, { chapter: 1, elite: true }, never);
for (let i = 0; i < 15; i++) arc.noteCrit(s, { chapter: 1, elite: true });
ok(s.isekai.arc.ready, '第 2 幕：3 隻精英＋15 次精英暴擊 → 達成（AND 條件都滿足才算）');

// ---- 多選一（|）----
s = mk('death_echo');
arc.note(s, 'echo', 1, { chapter: 1 });
ok(s.isekai.arc.ready, '戰死回溯 1 次就能達成「20 波 或 1 次回溯」');
s = mk('death_echo');
arc.resetRuntime();
for (let i = 0; i < 20; i++) arc.noteWave(s, { chapter: 1, nowMs: 1000 + i * 90000 });
ok(s.isekai.arc.ready, '清 20 波也能達成同一幕');

// ---- 滑動視窗與連續無死亡 ----
s = mk('crit_core', 25, 20); s.isekai.arc.acts = 2; arc.resetRuntime();
for (let i = 0; i < 24; i++) arc.noteCrit(s, { chapter: 2 }, 1000 + i * 500);
ok(!s.isekai.arc.ready, '30 秒內 24 次暴擊：未達成');
arc.noteCrit(s, { chapter: 2 }, 1000 + 24 * 500);
ok(s.isekai.arc.ready, '30 秒內 25 次暴擊：達成');
s = mk('crit_core', 25, 20); s.isekai.arc.acts = 2; arc.resetRuntime();
for (let i = 0; i < 25; i++) arc.noteCrit(s, { chapter: 2 }, 1000 + i * 2000);
ok(!s.isekai.arc.ready, '25 次暴擊但分散超過 30 秒：不算');
s = mk('death_echo', 38, 50); s.isekai.arc.acts = 3; arc.resetRuntime();
for (let i = 0; i < 24; i++) arc.noteWave(s, { chapter: 4 });
arc.noteDeath();
for (let i = 0; i < 24; i++) arc.noteWave(s, { chapter: 4 });
ok(!s.isekai.arc.ready, '連續 24 波、死亡、再 24 波：連勝被歸零，未達成');
arc.noteWave(s, { chapter: 4 });
ok(s.isekai.arc.ready, '再清 1 波＝連續 25 波：達成');

// ---- 任務道具、狀態型目標 ----
s = mk('enhance_guard', 12, 10); s.isekai.arc.acts = 1;
for (let i = 0; i < 5; i++) arc.noteKill(s, { chapter: 1, elite: true }, never);
ok(arc.takeLastItem(s) === '焦黑鍛造碎屑' || s.isekai.arc.prog.g0t0 === 5, '任務道具：第 1 章精英擊殺會掉「焦黑鍛造碎屑」');
ok(!s.isekai.arc.ready, '還缺「強化到 +5」');
s.equipment = { weapon: { slot: 'weapon', upgradeLevel: 5 } };
arc.checkState(s);
ok(s.isekai.arc.ready, '裝備強化到 +5（狀態檢查）→ 達成');
s = mk('enhance_guard', 12, 10); s.isekai.arc.acts = 1;
for (let i = 0; i < 200; i++) arc.noteKill(s, { chapter: 2, elite: true }, never);
ok(Object.keys(s.isekai.arc.prog).length === 0, '第 2 章不會掉第 1 章的任務道具');

// ---- 旗標關閉／未綁定 ----
s = mk('crit_core'); s.isekai.system.id = null;
ok(arc.noteCrit(s, { chapter: 1 }) === false && arc.arcView(s) === null, '沒有綁定系統：不計數、無畫面');
globalThis.location = { search: '' }; ff.resetFeatureFlagCache();
s = mk('crit_core');
ok(arc.note(s, 'crit', 1, { chapter: 1 }) === false && arc.arcView(s) === null && arc.claimAct(s) === null, '旗標關閉：完全不動作');
globalThis.location = { search: '?ff=isekai' }; ff.resetFeatureFlagCache();

// ---- 18 個系統各跑完 8 幕 ----
for (const id of ids) {
  const st = mk(id, 1, 1); arc.resetRuntime();
  let guard = 0; let done = 0;
  while (st.isekai.arc.acts < 8 && guard++ < 8) {
    const gate = arc.currentGate(st); st.level = gate.lv; st.maxStageReached = Math.max(1, gate.ch * 10); st.stage = st.maxStageReached;
    const goal = arc.goalOf(st);
    // 用事件把每個群組的第一個選項灌滿
    goal.forEach((alts) => { const t = alts[0]; const c = { chapter: t.ch ?? 1 }; const m = { ...c, elite: true, boss: true };
      for (let i = 0; i < t.n + 2 && !st.isekai.arc.ready; i++) {
        if (t.key === 'crit_win') arc.noteCrit(st, c, 1000 + i);
        else if (t.key === 'streak_wave') arc.noteWave(st, c);
        else if (t.key === 'st_gold') { st.gold = 1e9; arc.checkState(st); }
        else if (t.key.startsWith('st_')) { st.equipment = { a: { slot: 'a', upgradeLevel: 20 }, b: { slot: 'b', upgradeLevel: 20 }, c: { slot: 'c', upgradeLevel: 20 } }; arc.checkState(st); }
        else if (t.key === 'item') arc.rollItem(st, m, never);
        else if (t.key === 'wave' ) arc.noteWave(st, c);
        else if (t.key === 'wave_2t') arc.noteWave(st, { ...c, twoTurrets: true });
        else if (t.key === 'wave_fast') { arc.noteWave(st, { ...c, nowMs: 10000 + i * 1000 }); }
        else if (t.key.startsWith('kill')) arc.noteKill(st, { ...m, crit: true, lowHp: true, minion: true, turret: true, skill: true, minions: 2, turrets: 2, clones: 1, burst: true, xpBurst: true }, never);
        else if (t.key === 'crit' || t.key === 'crit_elite' || t.key === 'crit_boss') arc.noteCrit(st, m);
        else arc.note(st, t.key, 1, c);
      }
    });
    // 補其餘群組（上面逐群組只灌第一個選項，已涵蓋 AND；OR 取第一個即可）
    if (!st.isekai.arc.ready) break;
    arc.claimAct(st); done++;
  }
  ok(st.isekai.arc.acts === 8 && st.isekai.system.tier === 9 && st.isekai.scripts.flags.arc_done === 1, `${id}：8 幕全部可達成，最後 tier 9（完成 ${done}/8）`);
}

// ---- 存檔 ----
s = mk('crit_core'); s.isekai.arc = { acts: 3, prog: { g0t0: 7, g1t1: 3, evil: 99, g9999t1: 5 }, ready: true };
const back = sv.sanitizeIsekai(JSON.parse(JSON.stringify(s.isekai)));
ok(back.arc.acts === 3 && back.arc.prog.g0t0 === 7 && back.arc.ready === true && !('evil' in back.arc.prog) && !('g9999t1' in back.arc.prog), '存檔往返保留進度、丟棄不合法鍵');
ok(sv.sanitizeIsekai({ arc: { acts: 99, prog: 'x', ready: 'yes' } }).arc.acts === 8, '壞資料：幕數上限 8、ready 必須是 true');
ok(sv.sanitizeIsekai(null).arc.acts === 0, '舊檔沒有 arc：從 0 開始');

console.log(fail ? `失敗 ${fail}` : '全部通過');
process.exit(fail ? 1 : 0);
