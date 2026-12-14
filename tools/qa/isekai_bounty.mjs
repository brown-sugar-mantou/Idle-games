// V393 S4：系統委託（systemBounty）。用法：node tools/qa/isekai_bounty.mjs <專案根> <版本號>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [root, ver = '399'] = process.argv.slice(2);
globalThis.location = { search: '?ff=isekai' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const imp = (f) => import(pathToFileURL(`${root}/src/${f}`).href + `?v=${ver}`);
const ff = await imp('config/featureFlags.js'); ff.resetFeatureFlagCache();
const sv = await imp('logic/saveSystem.js');
const arc = await imp('logic/sysArc.js');
const bo = await imp('logic/systemBounty.js');
const bg = await imp('data/story/isekai/bountyGoals.js');
const goals = await imp('data/story/isekai/actGoals.js');
const systems = JSON.parse(fs.readFileSync(`${root}/src/data/story/isekai/systems.json`, 'utf8'));
let fail = 0;
const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (sys, lv = 1, maxStage = 1) => { const s = sv.createInitialState('warrior'); s.isekai.awakening.stage = 'awakened'; s.isekai.system = { id: sys, tier: 0, seed: 1 }; s.level = lv; s.maxStageReached = maxStage; s.stage = maxStage; s.equipment = {}; s.inventory = []; return s; };
const ids = Object.keys(goals.ACT_GOALS);

// ---- 資料一致性 ----
let bad = [];
for (const id of ids) {
  const sd = systems.find((s) => s.engineId === id);
  if (!sd) { bad.push(`${id} 找不到系統`); continue; }
  if (sd.bountyTemplates.length !== 2) bad.push(`${id} 模板數 ${sd.bountyTemplates.length}`);
  for (const t of sd.bountyTemplates) {
    const g = bg.BOUNTY_GOALS[t.type];
    if (!g) bad.push(`${id} 類型 ${t.type} 沒有目標`);
    else if (!(g.key in arc.COUNTERS)) bad.push(`${id} ${t.type} 計數器 ${g.key} 未登錄`);
    else if (!(g.hi > g.lo)) bad.push(`${t.type} lo/hi 不合理`);
  }
}
ok(bad.length === 0, `9 個已實作系統各有 2 個模板、類型都有目標、計數器都登錄過${bad.length ? '：' + bad.slice(0, 4).join('；') : ''}`);
ok(ids.every((id) => bo.hasBounty(mk(id))), '18 個系統 hasBounty 皆為 true');
ok(!bo.hasBounty(mk('unknown_sys')), '未實作的系統：沒有委託（略過）');

// ---- 展開 24 階 ----
bad = [];
for (const id of ids) {
  const s = mk(id);
  let prevLv = -1; const last = {};
  for (let i = 0; i < bg.BOUNTY_TIERS; i++) {
    const d = bo.bountyDef(s, i);
    if (!d) { bad.push(`${id} 第 ${i} 階沒有定義`); break; }
    if (/[{}]/.test(d.title + d.desc)) bad.push(`${id} 第 ${i} 階佔位符沒填：${d.title}／${d.desc}`);
    if (d.lv <= prevLv) bad.push(`${id} 等級門檻沒遞增`);
    prevLv = d.lv;
    if (last[d.type] != null && d.n < last[d.type]) bad.push(`${id} ${d.type} 數量倒退`);
    last[d.type] = d.n;
  }
  const first = bo.bountyDef(s, 0), top = bo.bountyDef(s, bg.BOUNTY_TIERS - 2);
  if (first.lv !== 1) bad.push(`${id} 第 1 階不是 Lv.1`);
  if (top.lv > 100) bad.push(`${id} 最後階等級門檻超過 100`);
}
ok(bad.length === 0, `每系統 24 階：佔位符都填好、等級門檻遞增（Lv.1 起）、數量不倒退${bad.length ? '：' + bad.slice(0, 3).join('；') : ''}`);
const d0 = bo.bountyDef(mk('crit_core'), 0), d1 = bo.bountyDef(mk('crit_core'), 1), d2 = bo.bountyDef(mk('crit_core'), 2);
ok(/第 1 階/.test(d0.title) && d1.title.includes('單點破防測試') && /第 1 回/.test(d1.title) && /第 2 階/.test(d2.title), `標題：${d0.title}／${d1.title}／${d2.title}`);
ok(d0.n < d2.n && d0.n === 50 && bo.bountyDef(mk('crit_core'), 22).n === 8000, `暴擊命中第 1 次 ${d0.n}、第 12 次 ${bo.bountyDef(mk('crit_core'), 22).n}`);

// ---- 逐系統完整跑完 24 階＋無盡 ----
const feed = (s, d) => {
  if (d.state) { if (d.key === 'st_gold') s.gold = d.n; else s.equipment = { weapon: { slot: 'weapon', upgradeLevel: d.n } }; return bo.bountyCheckState(s); }
  if (d.streak) { let ch = false; for (let i = 0; i < d.n; i++) ch = arc.noteWave(s, { chapter: 1 }) || ch; return ch; }
  return arc.note(s, d.key, d.n, { chapter: 1 });
};
bad = [];
for (const id of ids) {
  const s = mk(id, 100, 100);
  arc.resetRuntime();
  for (let i = 0; i < bg.BOUNTY_TIERS; i++) {
    const v = bo.bountyView(s);
    const d = bo.bountyDef(s, i);
    if (v.title !== d.title) { bad.push(`${id} 第 ${i} 階標題不符`); break; }
    arc.resetRuntime();
    feed(s, d);
    if (!s.isekai.bounty.ready) { bad.push(`${id} 第 ${i + 1} 階餵滿事件後沒有 ready（${d.type}）`); break; }
    const g0 = s.gold;
    const r = bo.claimBounty(s);
    if (!r || s.gold <= g0 || s.isekai.bounty.ready || s.isekai.bounty.cur !== 0) { bad.push(`${id} 第 ${i + 1} 階領取異常`); break; }
  }
  if (s.isekai.bounty.done !== bg.BOUNTY_TIERS) { bad.push(`${id} 完成階數 ${s.isekai.bounty.done}`); continue; }
  const v = bo.bountyView(s);
  if (!v.infinite || !v.allDone || !/無盡 1/.test(v.title)) bad.push(`${id} 24 階後沒進無盡：${v.title}`);
  const n1 = v.n; arc.resetRuntime(); feed(s, bo.bountyDef(s, bg.BOUNTY_TIERS, 0));
  if (!s.isekai.bounty.ready) bad.push(`${id} 無盡 1 餵滿沒有 ready`);
  bo.claimBounty(s);
  if (s.isekai.bounty.inf !== 1 || s.isekai.bounty.done !== bg.BOUNTY_TIERS) bad.push(`${id} 無盡計數 ${s.isekai.bounty.inf}`);
  const v2 = bo.bountyView(s);
  if (!(v2.infinite && /無盡 2/.test(v2.title))) bad.push(`${id} 無盡 2 標題 ${v2.title}`);
}
ok(bad.length === 0, `18 個系統各自完整跑完 24 階、領取、進入無盡並循環${bad.length ? '：' + bad.slice(0, 4).join('；') : ''}`);

// ---- 規則 ----
{
  // 不受升階幕門檻影響：Lv.1、第 2 幕還沒解鎖的情況下，委託照常計數（暴擊核心第 1 幕已完成之前也是）
  const s = mk('crit_core', 1, 1);
  s.isekai.arc.acts = 3;                       // 升階卡停在需要 Lv.38 的第 4 幕：升階不計數
  arc.noteCrit(s, { chapter: 1 });
  ok(s.isekai.bounty.cur === 1 && !s.isekai.arc.prog.g0t0, '委託不受升階幕解鎖影響（升階鎖定時委託仍計數）');
}
{
  // 不回溯、等級未到不計數
  const s = mk('crit_core', 1, 1);
  s.isekai.bounty.done = 5;                    // 第 6 階（精英暴擊型）：Lv.21
  for (let i = 0; i < 100; i++) arc.noteCrit(s, { chapter: 1, elite: true });
  ok(s.isekai.bounty.cur === 0, '等級未達門檻（Lv.1 < 21）：不計數');
  s.level = 21; arc.noteCrit(s, { chapter: 1, elite: true });
  ok(s.isekai.bounty.cur === 1, '到達門檻後才開始計數（不回溯）');
}
{
  // 暴擊 elite：boss_crit 吃精英＋首領
  const s = mk('crit_core', 100, 100); s.isekai.bounty.done = 1;   // 第 2 階＝單點破防測試（精英／首領暴擊）
  arc.noteCrit(s, { chapter: 1 }); arc.noteCrit(s, { chapter: 1, elite: true }); arc.noteCrit(s, { chapter: 1, boss: true });
  ok(s.isekai.bounty.cur === 2, `精英／首領暴擊才計數（普通暴擊不算）：${s.isekai.bounty.cur}`);
}
{
  // 連勝：死亡歸零但取歷史最大
  const s = mk('death_echo', 100, 100); s.isekai.bounty.done = 1;  // survive_waves lo=8
  arc.resetRuntime();
  for (let i = 0; i < 5; i++) arc.noteWave(s, { chapter: 1 });
  arc.noteDeath();
  for (let i = 0; i < 3; i++) arc.noteWave(s, { chapter: 1 });
  ok(s.isekai.bounty.cur === 5 && !s.isekai.bounty.ready, `連續清波：死亡歸零、紀錄取最大（5）：${s.isekai.bounty.cur}`);
  for (let i = 0; i < 5; i++) arc.noteWave(s, { chapter: 1 });
  ok(s.isekai.bounty.ready, '連續 8 波無死亡達成');
}
{
  // 狀態型：裝備最高強化
  const s = mk('enhance_guard', 100, 100); s.isekai.bounty.done = 1;   // enhance_level lo=6
  s.equipment = { weapon: { slot: 'weapon', upgradeLevel: 4 } };
  arc.checkState(s);
  ok(s.isekai.bounty.cur === 4 && !s.isekai.bounty.ready, '強化等級型：讀現況（+4）');
  s.equipment.weapon.upgradeLevel = 6; arc.checkState(s);
  ok(s.isekai.bounty.ready, '強化等級型：+6 達成');
}
{
  // 旗標關閉：完全不動
  globalThis.location = { search: '' }; ff.resetFeatureFlagCache();
  const s = mk('crit_core', 100, 100);
  const snap = JSON.stringify(s.isekai.bounty);
  arc.noteCrit(s, { chapter: 1 }); arc.note(s, 'crit', 5, {});
  ok(JSON.stringify(s.isekai.bounty) === snap && bo.bountyView(s) === null && bo.claimBounty(s) === null, '旗標關閉：不計數、沒有畫面資料、不能領取');
  globalThis.location = { search: '?ff=isekai' }; ff.resetFeatureFlagCache();
}
{
  // 未領取時不再累計（ready 後鎖住）
  const s = mk('crit_core', 100, 100);
  arc.note(s, 'crit', 50, { chapter: 1 }); const c0 = s.isekai.bounty.cur;
  arc.note(s, 'crit', 50, { chapter: 1 });
  ok(s.isekai.bounty.ready && s.isekai.bounty.cur === c0, 'ready 後鎖住，不繼續累計');
}

// ---- 與升階引擎的整合：本次順手修的 S3 問題 ----
{
  const s = mk('auto_turret', 25, 25); s.isekai.arc.acts = 2;      // 第 3 幕：雙砲台在場清波 ×3（第 2 章）
  arc.resetRuntime();
  for (let i = 0; i < 3; i++) arc.noteWave(s, { chapter: 2, turrets: 2, minions: 0 });
  ok(s.isekai.arc.ready === true, '實戰傳「在場砲台數」：wave_2t 能計數（S3 起實戰一直數不到的問題）');
  const m = mk('undead_furnace', 100, 100); m.isekai.bounty.done = 1;  // minion_uptime 第 1 次 wave_2m ×3
  for (let i = 0; i < 3; i++) arc.noteWave(m, { chapter: 1, minions: 2 });
  ok(m.isekai.bounty.ready === true, '雙隨從在場清波：wave_2m 計數');
  const e = mk('death_echo', 100, 100); e.isekai.bounty.done = 0;      // revenge_kill ×2
  arc.noteKill(e, { chapter: 1, elite: true, echo: true }); arc.noteKill(e, { chapter: 1, elite: true, echo: false }); arc.noteKill(e, { chapter: 1, boss: true, echo: true });
  ok(e.isekai.bounty.ready === true, '殘響增傷下擊殺精英／首領：kill_elite_echo 計數（非殘響不算）');
}

// ---- 獎勵 ----
{
  const s = mk('last_stand_core', 100, 50);
  const mkd = (pool) => ({ idx: 3, infinite: false, pool });
  const a = bo.bountyReward(s, mkd(['鍛造保護石'])), b = bo.bountyReward(s, mkd(['高階強化石'])), c = bo.bountyReward(s, mkd(['金幣袋'])), d = bo.bountyReward(s, mkd(['異界齒輪']));
  ok(a.protectStones === 1 && b.dust > a.dust && c.gold === a.gold * 2 && d.item === '異界齒輪' && !d.protectStones, '獎勵對照：保護石／強化石→粉塵／金幣袋→金幣／材料→劇情道具');
  ok(bo.bountyReward(s, mkd(['神鑄保護石'])).protectStones === 3, '神鑄保護石 ×3');
  const hi = mk('last_stand_core', 100, 100), lo = mk('last_stand_core', 100, 10);
  ok(bo.bountyReward(hi, mkd(['金幣袋'])).gold > bo.bountyReward(lo, mkd(['金幣袋'])).gold * 10, '獎勵依章節縮放（Ch.10 遠高於 Ch.1）');
}

// ---- 存檔 ----
{
  const s = mk('crit_core', 30, 20); s.isekai.bounty = { done: 7, inf: 3, cur: 12, ready: true };
  const back = sv.sanitizeIsekai ? sv.sanitizeIsekai(JSON.parse(JSON.stringify(s.isekai))) : JSON.parse(JSON.stringify(s.isekai));
  ok(JSON.stringify(back.bounty) === JSON.stringify({ done: 7, inf: 3, cur: 12, ready: true }), '存檔來回：委託進度保留');
  const junk = sv.sanitizeIsekai ? sv.sanitizeIsekai({ ...JSON.parse(JSON.stringify(s.isekai)), bounty: { done: 999, inf: -5, cur: 'x', ready: 'yes' } }) : null;
  ok(!junk || (junk.bounty.done === 24 && junk.bounty.inf === 0 && junk.bounty.cur === 0 && junk.bounty.ready === false), '壞資料被夾回合法範圍');
  const old = sv.sanitizeIsekai ? sv.sanitizeIsekai({ awakening: { stage: 'awakened' }, system: { id: 'crit_core', tier: 2, seed: 1 } }) : { bounty: { done: 0 } };
  ok(old.bounty.done === 0 && old.bounty.ready === false, '舊檔沒有 bounty 欄位：從 0 開始');
}

console.log(fail ? `失敗 ${fail}` : '全部通過'); process.exit(fail ? 1 : 0);
