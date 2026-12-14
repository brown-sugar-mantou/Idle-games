// V381 穿越重構 M0：存檔 v2→v3 遷移與 isekai 欄位防呆。用法：node tools/qa/isekai_save.mjs <專案根> <版本號>
import { pathToFileURL } from 'node:url';
const [root, ver = '400'] = process.argv.slice(2);
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const m = await import(pathToFileURL(`${root}/src/logic/saveSystem.js`).href + `?v=${ver}`);
const ff = await import(pathToFileURL(`${root}/src/config/featureFlags.js`).href + `?v=${ver}`);
let fail = 0;
const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };

ok(m.SAVE_VERSION === 3, 'SAVE_VERSION = 3');
ok(ff.isFeatureOn('isekai') === false, '旗標預設關閉');

// 1. 舊 v2 存檔：視為已覺醒，職業／裝備不動
const old = m.createInitialState('mage'); old.level = 37; old.saveVersion = 2; delete old.isekai;
old.equipment.weapon = { slot: 'weapon', rarity: 'rare', baseStat: { atk: 10 }, name: 'x' };
const r = m.migrateSave(old);
ok(r.saveVersion === 3, 'v2 → v3');
ok(r.isekai.awakening.stage === 'awakened', '舊檔 stage = awakened');
ok(r.classId === 'mage' && r.level === 37 && r.equipment.weapon?.name === 'x', '舊檔職業／等級／裝備不變');
ok(r.isekai.gender === null && r.isekai.system.id === null, '舊檔性別與系統尚未選（之後只選一次）');

// 2. 存取往返
m.saveGame(r);
const back = m.loadGame();
ok(back && back.isekai && back.isekai.rng.runSeed === r.isekai.rng.runSeed, 'save/load 往返保留 isekai');

// 3. 壞資料防呆
const bad = m.createInitialState('warrior'); bad.saveVersion = 2;
bad.isekai = { gender: 'x', system: { id: '<script>', tier: -5, seed: 'abc' }, awakening: { stage: 'weird', bag: ['ok_id', 5, null, 'BAD ID'], pickedHistory: 'no' }, mastery: { warrior: -3, 'a b': 1, mage: 'z' }, rng: { runSeed: NaN, rollIndex: -1 }, scripts: 'x' };
const b = m.migrateSave(bad).isekai;
ok(b.gender === null && b.system.id === null && b.system.tier === 0 && b.system.seed === 0, '壞 gender／system 回預設');
ok(b.awakening.stage === 'awakened', '壞 stage → awakened（不會卡在無職）');
ok(JSON.stringify(b.awakening.bag) === '["ok_id"]' && b.awakening.pickedHistory.length === 0, 'bag 只留合法 id');
ok(b.mastery.warrior === 0 && !('a b' in b.mastery) && b.mastery.mage === 0, 'mastery 清洗為非負整數與合法 key');
ok(Number.isFinite(b.rng.runSeed) && b.rng.runSeed > 0 && b.rng.rollIndex === 0, 'rng 壞值回預設');
ok(b.scripts && typeof b.scripts.seen === 'object', 'scripts 壞值回空物件');

// 4. 來自更新版本的存檔不動
const fut = m.createInitialState('ranger'); fut.saveVersion = 99; fut.isekai = { custom: 1 };
const f = m.migrateSave(fut);
ok(f.saveVersion === 99, '更新版本存檔不降版');

// 4b. E3：更新版本存檔 → 存檔唯讀（本機不寫入）
ok(m.isSaveReadOnly() === true, 'E3：偵測到較新版本存檔後進入唯讀');
const before = store['desk_diablo_idle_save_v1'];
const w = m.createInitialState('warrior'); w.level = 55;
m.saveGame(w);
ok(store['desk_diablo_idle_save_v1'] === before, 'E3：唯讀時 saveGame 不覆蓋本機存檔');
m.resetSaveReadOnlyForTest();
m.saveGame(w);
ok(store['desk_diablo_idle_save_v1'] !== before, 'E3：解除唯讀後恢復寫入（僅測試用重置）');

// 5. 全新存檔
const fresh = m.createInitialState('warrior');
ok(fresh.saveVersion === 3 && fresh.isekai.awakening.stage === 'awakened', '旗標關閉時新檔 stage = awakened（行為同 V380）');
console.log(fail ? `\n失敗 ${fail} 項` : '\n全部通過');
process.exit(fail ? 1 : 0);
