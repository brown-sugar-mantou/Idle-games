// V396 S5：戰遊法專屬線（classArc）。用法：node tools/qa/isekai_class.mjs <專案根> <版本號>
import { pathToFileURL } from 'node:url';
const [root, ver = '399'] = process.argv.slice(2);
globalThis.location = { search: '?ff=isekai' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const imp = (f) => import(pathToFileURL(`${root}/src/${f}`).href + `?v=${ver}`);
const ff = await imp('config/featureFlags.js'); ff.resetFeatureFlagCache();
const sv = await imp('logic/saveSystem.js');
const arc = await imp('logic/sysArc.js');
const ca = await imp('logic/classArc.js');
const goals = await imp('data/story/isekai/classGoals.js');
let fail = 0;
const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (cls = 'warrior', lv = 8, stage = 1) => { const s = sv.createInitialState(cls); s.classId = cls; s.isekai.awakening.stage = 'awakened'; s.isekai.system = { id: 'crit_core', tier: 0, seed: 1 }; s.level = lv; s.maxStageReached = stage; s.stage = stage; return s; };
const kill = (s, ctx = {}, n = 1) => { for (let i = 0; i < n; i++) arc.noteKill(s, { chapter: 1, ...ctx }, () => 0.999); };

// ---- 資料一致性 ----
let bad = [];
for (const cid of ca.CLASS_LINE_IDS) {
  const line = ca.lineOf(cid);
  if (line.length !== 15) bad.push(`${cid} 任務數 ${line.length}`);
  let lastLv = 0;
  for (const u of line) {
    if (u.level < lastLv) bad.push(`${u.id} 等級未遞增`); lastLv = u.level;
    const g = goals.CLASS_GOALS[u.id];
    if (!g) { bad.push(`${u.id} 沒有目標`); continue; }
    for (const grp of g.goal) for (const alt of grp.split('|')) {
      const t = ca.parseClassTerm(alt);
      if (!t) { bad.push(`${u.id} 無法解析 ${alt}`); continue; }
      if (!(t.key in arc.COUNTERS)) bad.push(`${u.id} 計數器 ${t.key} 未登錄`);
      if (t.key === 'item' !== !!t.item) bad.push(`${u.id} item 與道具名不一致 ${alt}`);
    }
    const minCh = u.objectiveInfo?.chapter?.[0] || 1;
    if (g.goal.some((grp) => grp.split('|').some((a) => { const t = ca.parseClassTerm(a); return t.ch != null && !t.plus && t.ch < minCh; }))) bad.push(`${u.id} 章節比解鎖門檻還低`);
  }
}
ok(bad.length === 0, '45 個任務目標：可解析、計數器已登錄、等級遞增、章節合理' + (bad.length ? '：' + bad.join('；') : ''));
let sum = 0; for (const u of ca.lineOf('warrior')) sum += ca.classReward(mk(), u).mastery;
ok(sum === goals.MASTERY_FULL, `戰士線熟練度總和 ${sum} ＝ 滿值 ${goals.MASTERY_FULL}`);
for (const cid of ['ranger', 'mage']) { let t = 0; for (const u of ca.lineOf(cid)) t += ca.classReward(mk(cid), u).mastery; ok(t === goals.MASTERY_FULL, `${cid} 線熟練度總和 ${t}`); }

// ---- 旗標與條件 ----
ff.resetFeatureFlagCache();
let s = mk();
ok(ca.classView(s)?.idx === 1, '覺醒後第 1 個任務出現');
let sNo = mk(); sNo.isekai.awakening.stage = 'novice';
ok(ca.classView(sNo) === null, '無職期不出現');
let sNm = mk('assassin'); ok(ca.classView(sNm) === null, '其他職業（刺客）不出現');
s = mk('warrior', 7); ok(ca.classView(s).unlocked === false && ca.classView(s).gate.lv === 8, 'Lv.7 未解鎖（門檻 Lv.8）');

// ---- C-01 流程 ----
s = mk();
kill(s, {}, 5);
ok((s.isekai.cls.prog.g0t0 || 0) === 0, '還沒接下任務時不計數');
ok(ca.startClassQuest(s) === true && s.isekai.cls.started, '接下任務');
ok(ca.startClassQuest(s) === false, '不能重複接');
kill(s, { chapter: 2 }, 5);
ok((s.isekai.cls.prog.g0t0 || 0) === 0, '第 2 章擊殺不算第 1 章任務');
kill(s, {}, 14);
ok(s.isekai.cls.ready === false && ca.classView(s).cur === 14, '14/15 未完成');
kill(s, {}, 3);
ok(s.isekai.cls.ready === true && ca.classView(s).cur === 15, '15/15 完成、數量不會超過');
kill(s, {}, 3); ok(s.isekai.cls.prog.g0t0 === 15, '待領取時不再計數');
const g0 = s.gold, d0 = s.dust;
const r = ca.claimClassQuest(s);
ok(r && r.unit.id === 'warrior_c01' && s.isekai.cls.done === 1 && !s.isekai.cls.started && !s.isekai.cls.ready, '領取：進到第 2 個任務、需重新接');
ok(s.dust - d0 === 5 && r.reward.items.some((i) => i.kind === 'weapon'), `領取：粉塵 +5、入門武器（粉塵 ${s.dust - d0}）`);
ok(ca.claimClassQuest(s) === null, '不能重複領');

// ---- C-02：技能擊殺精英 ----
s.level = 12; ca.startClassQuest(s);
kill(s, { elite: true }, 5); ok((s.isekai.cls.prog.g0t0 || 0) === 0, '非技能擊殺精英不算');
kill(s, { elite: true, skill: true }, 3); ok(s.isekai.cls.ready, 'C-02：技能擊殺 3 隻精英完成');
const r2 = ca.claimClassQuest(s);
ok(s.isekai.mastery.warrior === 20 && r2.reward.potion, '熟練度 +20、藥水補滿');

// ---- 道具掉落（C-03）----
s.level = 18; s.maxStageReached = 20; s.stage = 20; ca.startClassQuest(s);
arc.noteKill(s, { chapter: 1 }, () => 0); ok((s.isekai.cls.prog.g0t0 || 0) === 0, '道具只在指定章節掉');
arc.noteKill(s, { chapter: 2 }, () => 0.5); ok((s.isekai.cls.prog.g0t0 || 0) === 0, '機率沒中不掉');
arc.noteKill(s, { chapter: 2 }, () => 0); ok(s.isekai.cls.ready && arc.takeLastItem(s) === '焦黑軍籍冊', 'C-03：擊殺掉落「焦黑軍籍冊」完成');
ca.claimClassQuest(s);

// ---- C-05：首領 90 秒（第 3 章）----
s.level = 30; s.maxStageReached = 30; s.stage = 30; ca.claimClassQuest(s);
// 跳過 C-04 直接檢查：C-04 要 2 隻精英（第 2 章以上）
ca.startClassQuest(s); kill(s, { chapter: 3, elite: true }, 2); ok(s.isekai.cls.ready, 'C-04：第 2 章以上 2 隻精英（第 3 章也算）');
ca.claimClassQuest(s);
ca.startClassQuest(s);
arc.noteKill(s, { chapter: 3, boss: true, elite: true, lifeMs: 120000 }, () => 0.999); ok(!s.isekai.cls.ready, 'C-05：首領超過 90 秒不算');
arc.noteKill(s, { chapter: 3, boss: true, elite: true, lifeMs: 60000 }, () => 0.999); ok(s.isekai.cls.ready, 'C-05：90 秒內擊殺首領完成');
ca.claimClassQuest(s);

// ---- 連殺／時間窗 ----
arc.resetRuntime();
s = mk('warrior', 68, 70); s.isekai.cls.done = 10; ca.startClassQuest(s);   // C-11：不死亡連續擊殺 60
kill(s, { chapter: 7 }, 59); arc.noteDeath(); kill(s, { chapter: 7 }, 59);
ok(!s.isekai.cls.ready, 'C-11：死亡後連殺歸零（59 ＋ 死亡 ＋ 59 不算）');
kill(s, { chapter: 7 }, 2); ok(s.isekai.cls.ready, 'C-11：連續 60 隻完成');
arc.resetRuntime();
s = mk('ranger', 68, 70); s.isekai.cls.done = 10; ca.startClassQuest(s);   // 遊俠 C-11：120 秒內 50 隻＋3 精英
const t0 = 1_000_000; for (let i = 0; i < 50; i++) arc.noteKill(s, { chapter: 7, nowMs: t0 + i * 1000 }, () => 0.999);
ok(s.isekai.cls.prog.g0t0 === 50 && !s.isekai.cls.ready, '遊俠 C-11：120 秒內擊殺 50 隻（還差精英）');
kill(s, { chapter: 7, elite: true, nowMs: t0 + 60000 }, 3); ok(s.isekai.cls.ready, '遊俠 C-11：再擊殺 3 隻精英完成');
arc.resetRuntime();
s = mk('ranger', 68, 70); s.isekai.cls.done = 10; ca.startClassQuest(s);
for (let i = 0; i < 50; i++) arc.noteKill(s, { chapter: 7, nowMs: t0 + i * 3000 }, () => 0.999);
ok((s.isekai.cls.prog.g0t0 || 0) <= 41, `遊俠 C-11：每 3 秒 1 隻（120 秒內只有 40 隻）不達標（${s.isekai.cls.prog.g0t0}）`);

// ---- 獎勵細節 ----
const unit = (id) => ca.lineOf(id.split('_')[0]).find((u) => u.id === id);
const rw = (id) => ca.classReward(mk(), unit(id));
ok(rw('warrior_c07').dust === 15 * 3 * 4, `C-07 高階強化石 ×15 ＝ 15×3×第4章 ＝ ${rw('warrior_c07').dust}`);
ok(rw('warrior_c12').dust === 20 * 8 * 8 && rw('warrior_c12').mastery === 40 && rw('warrior_c12').titles[0] === '斷劍繼承者', `C-12 傳說強化石＋印記＋稱號（${rw('warrior_c12').dust}）`);
ok(rw('warrior_c15').soulCrystals === 500 && rw('warrior_c15').titles[0] === '深淵鐵壁', 'C-15 魂晶 500、稱號「深淵鐵壁」');
ok(rw('warrior_c08').items.some((i) => i.kind === 'legendary') && rw('warrior_c08').gold === 2 * 10 * 120 * 25, `C-08 傳說裝備＋大金幣袋×2（${rw('warrior_c08').gold}）`);
ok(rw('warrior_c05').protectStones === 2 && rw('warrior_c05').gold === 3 * 3 * 120 * 9, `C-05 保護石 ×2、中金幣袋 ×3（${rw('warrior_c05').gold}）`);
ok(rw('warrior_c07').flags.includes('medal_warrior_c07'), 'C-07 突破勳章旗標');

// ---- 熟練度加成 ----
s = mk(); ok(ca.masteryPct(s) === 0, '熟練度 0 → 0%');
s.isekai.mastery.warrior = goals.MASTERY_FULL / 2; ok(Math.abs(ca.masteryPct(s) - 4) < 0.01, '一半熟練度 → +4%');
s.isekai.mastery.warrior = 99999; ok(ca.masteryPct(s) === 8, '上限 +8%');
s.isekai.mastery.warrior = 200; s.classId = 'mage'; ok(ca.masteryPct(s) === 0, '熟練度只算目前職業');
globalThis.location = { search: '' }; ff.resetFeatureFlagCache();
s = mk(); s.isekai.mastery.warrior = 435; ok(ca.masteryPct(s) === 0 && ca.classView(s) === null && ca.classNote(s, 'kill', 1, { chapter: 1 }) === false, '旗標關閉：熟練度、專屬線都不作用');
globalThis.location = { search: '?ff=isekai' }; ff.resetFeatureFlagCache();

// ---- 存檔往返 ----
s = mk(); s.isekai.cls = { done: 3, started: true, prog: { g0t0: 7, evil: 9 }, ready: false };
const back = sv.sanitizeIsekai(JSON.parse(JSON.stringify(s.isekai)));
ok(back.cls.done === 3 && back.cls.started && back.cls.prog.g0t0 === 7 && !('evil' in back.cls.prog), '存檔往返：進度保留、非法欄位被丟掉');
ok(sv.sanitizeIsekai({ cls: { done: 999 } }).cls.done === 15 && sv.sanitizeIsekai({}).cls.done === 0, '壞資料夾制、舊檔預設 0');

console.log(fail ? `\n失敗 ${fail} 項` : '\n全部通過'); process.exit(fail ? 1 : 0);
