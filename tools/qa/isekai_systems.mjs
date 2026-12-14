// V382 M1 地基（V398 S6 擴充）：開局系統資料檢查與抽取規則（基礎 30 ＋ S6 劇情新增 8＝38 個）。用法：node tools/qa/isekai_systems.mjs <專案根>
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const u = (p) => pathToFileURL(`${root}/${p}`).href + '?v=399';
const { SYSTEMS, HOOKS } = await import(u('src/data/systems/index.js'));
const reg = await import(u('src/systems/CheatSystemRegistry.js'));
const dr = await import(u('src/logic/systemDraw.js'));
let fail = 0;
const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };

const base = SYSTEMS.filter((s) => s.n <= 30);
const storyAdded = SYSTEMS.filter((s) => s.n > 30);
ok(SYSTEMS.length === 38 && base.length === 30 && storyAdded.length === 8, `共 38 個系統（基礎 ${base.length} ＋ S6 劇情新增 ${storyAdded.length}）`);
ok(HOOKS.length === 11, '共 11 個掛鉤');
const errs = reg.validateSystems(); ok(errs.length === 0, '資料欄位檢查' + (errs.length ? '：' + errs.join('；') : ''));
const by = (list, f) => list.reduce((m, s) => { m[f(s)] = (m[f(s)] || 0) + 1; return m; }, {});
const r = by(SYSTEMS, (s) => s.rarity);
const rb = by(base, (s) => s.rarity);
ok(r[1] === 15 && r[2] === 18 && r[3] === 5 && rb[1] === 15 && rb[2] === 10 && rb[3] === 5, `稀有度 15／18／5（基礎 15／10／5 ＋ S6 稀有 ${storyAdded.length}；實際 ${r[1]}／${r[2]}／${r[3]}）`);
const h = by(SYSTEMS, (s) => s.hook); ok(HOOKS.every((k) => h[k] >= 1), '每個掛鉤至少有 1 個系統：' + JSON.stringify(h));
ok(SYSTEMS.filter((s) => s.friendly).every((s) => s.rarity === 1), '新手友善系統都是常見稀有度');
ok(SYSTEMS.filter((s) => s.batch === 0).length === 15, '首發批次（batch 0）共 15 個');

// 確定性
const a = dr.drawSystemChoices({ runSeed: 12345, rollIndex: 0 }), b = dr.drawSystemChoices({ runSeed: 12345, rollIndex: 0 });
ok(JSON.stringify(a) === JSON.stringify(b), '同一種子與序號：結果相同（重新整理洗不了）');
ok(a.nextRollIndex === 1, '抽完序號 +1');
let diff = 0; for (let i = 0; i < 200; i++) if (JSON.stringify(dr.drawSystemChoices({ runSeed: i, rollIndex: 0 }).ids) !== JSON.stringify(dr.drawSystemChoices({ runSeed: i + 1, rollIndex: 0 }).ids)) diff++;
ok(diff > 150, `不同種子結果不同（${diff}/200）`);

// 規則：5000 次抽取
for (const lb of [0, 2]) {
  let badCat = 0, badFriendly = 0, dup = 0; const cnt = { 1: 0, 2: 0, 3: 0 };
  for (let i = 0; i < 5000; i++) {
    const { ids } = dr.drawSystemChoices({ runSeed: 1000 + i * 7, rollIndex: i % 5, liveBatch: lb });
    const ss = ids.map((id) => reg.getSystem(id));
    if (new Set(ids).size !== 3) dup++;
    if (new Set(ss.map((s) => s.cat)).size < 2) badCat++;
    if (!ss.some((s) => s.friendly)) badFriendly++;
    for (const s of ss) cnt[s.rarity]++;
  }
  ok(dup === 0, `liveBatch=${lb}：三張不重複`);
  ok(badCat === 0, `liveBatch=${lb}：至少 2 種分類（違規 ${badCat}）`);
  ok(badFriendly === 0, `liveBatch=${lb}：至少 1 張新手友善（違規 ${badFriendly}）`);
  if (lb === 0) ok(cnt[2] === 0 && cnt[3] === 0, 'liveBatch=0：只抽到常見');
  else { const t = cnt[1] + cnt[2] + cnt[3]; ok(Math.abs(cnt[1] / t - 0.6) < 0.08 && Math.abs(cnt[2] / t - 0.3) < 0.08 && Math.abs(cnt[3] / t - 0.1) < 0.05, `liveBatch=2：機率接近 60／30／10（${(cnt[1] / t * 100).toFixed(0)}／${(cnt[2] / t * 100).toFixed(0)}／${(cnt[3] / t * 100).toFixed(0)}%）`); }
}
// 重骰排除
const first = dr.drawSystemChoices({ runSeed: 777, rollIndex: 0 });
const re = dr.drawSystemChoices({ runSeed: 777, rollIndex: first.nextRollIndex, exclude: first.ids });
ok(re.ids.every((id) => !first.ids.includes(id)), '重骰：不會再出現上一輪三張');
// 近期懲罰
let withRecent = 0, noRecent = 0; const rid = SYSTEMS[3].id;
for (let i = 0; i < 4000; i++) { if (dr.drawSystemChoices({ runSeed: i, rollIndex: 0 }).ids.includes(rid)) noRecent++; if (dr.drawSystemChoices({ runSeed: i, rollIndex: 0, recent: [rid] }).ids.includes(rid)) withRecent++; }
ok(withRecent < noRecent * 0.85, `近期抽過的系統機率下降（${noRecent} → ${withRecent}）`);
console.log(fail ? `\n失敗 ${fail} 項` : '\n全部通過'); process.exit(fail ? 1 : 0);
