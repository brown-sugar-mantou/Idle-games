// V391 S2a：存檔槽。傳統（槽0）與穿越重構（槽1）互不覆蓋。用法：node tools/qa/isekai_slot.mjs <專案根> <版本號>
import { pathToFileURL } from 'node:url';
const [root, ver = '400'] = process.argv.slice(2);
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: (i) => Object.keys(store)[i] ?? null };
globalThis.location = { search: '' };
const imp = (f) => import(pathToFileURL(`${root}/src/${f}`).href + `?v=${ver}`);
const ff = await imp('config/featureFlags.js');
const slot = await imp('logic/saveSlot.js');
const sv = await imp('logic/saveSystem.js');
let fail = 0;
const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };

// 旗標關閉：沿用原本的鍵與雲端文件 ID
ok(slot.getSaveSlot() === 0, '旗標關閉＝槽 0');
ok(slot.localSaveKey() === 'desk_diablo_idle_save_v1', '槽 0 本機鍵不變');
ok(slot.cloudDocId('u1') === 'u1', '槽 0 雲端文件 ID＝uid');
const trad = sv.createInitialState('mage'); trad.level = 55; sv.saveGame(trad);
ok(!!store['desk_diablo_idle_save_v1'], '傳統存檔寫在原本的鍵');

// 旗標開啟：獨立槽
globalThis.location = { search: '?ff=isekai' }; ff.resetFeatureFlagCache();
ok(slot.getSaveSlot() === 1, '旗標開啟＝槽 1');
ok(slot.localSaveKey() === 'desk_diablo_idle_save_v1_isekai', '槽 1 本機鍵獨立');
ok(slot.cloudDocId('u1') === 'u1__isekai', '槽 1 雲端文件 ID 獨立');
ok(sv.loadGame() === null, '穿越槽一開始是空的（看不到傳統存檔）');
const ise = sv.createInitialState('warrior'); ise.level = 3; ise.isekai.awakening.stage = 'novice'; sv.saveGame(ise);
const bi = sv.loadGame();
ok(bi && bi.level === 3 && bi.isekai.awakening.stage === 'novice', '穿越槽存取往返');
ok(JSON.parse(store['desk_diablo_idle_save_v1']).level === 55, '寫穿越槽不影響傳統存檔');

// 切回旗標關閉：傳統存檔仍在
globalThis.location = { search: '' }; ff.resetFeatureFlagCache();
ok(sv.loadGame()?.level === 55 && sv.loadGame()?.classId === 'mage', '切回傳統：存檔完整');
console.log(fail ? `失敗 ${fail}` : '全部通過');
process.exit(fail ? 1 : 0);
