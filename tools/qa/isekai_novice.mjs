// V394：無職期技能（B1）、技能點不可花、覺醒補發、離線經驗上限（B6）。用法：node tools/qa/isekai_novice.mjs <專案根> <版本號>
import { pathToFileURL } from 'node:url';
const [root, ver = '400'] = process.argv.slice(2);
globalThis.location = { search: '?ff=isekai' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const imp = (f) => import(pathToFileURL(`${root}/src/${f}`).href + `?v=${ver}`);
const ff = await imp('config/featureFlags.js'); ff.resetFeatureFlagCache();
const sv = await imp('logic/saveSystem.js');
const iso = await imp('logic/isekai.js');
let fail = 0;
const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = () => { const s = sv.createInitialState('warrior'); s.isekai.awakening.stage = 'novice'; return s; };

// ---- B1 ----
let s = mk();
ok(iso.isNoviceStage(s), '新存檔（旗標開）是無職階段');
ok(iso.ensureNoviceSkills(s) === true || s.skillTree.w_rend_slash === 1, '第一次 ensure 會設定技能');
ok(s.skillTree.w_rend_slash === 1 && s.skillTree.w_lunging_strike === 1, '無職期：兩招通用技等級 1');
ok((s.skillTree.w_whirlwind || 0) === 0, '無職期：旋風重斬收起來');
const eq = s.equippedSkillsByClass.warrior;
ok(eq[0] === 'w_rend_slash' && eq[1] === 'w_lunging_strike' && eq.slice(2).every((v) => v === null), '技能欄只有這 2 招');
ok(iso.ensureNoviceSkills(s) === false, '重複 ensure 不再改動（冪等）');
// 玩家亂改也會被矯正
s.skillTree.w_whirlwind = 3; s.equippedSkillsByClass.warrior = ['whirlwind', null, null];
ok(iso.ensureNoviceSkills(s) === true && s.skillTree.w_whirlwind === 0 && s.equippedSkillsByClass.warrior[0] === 'w_rend_slash', '被改動的技能欄會被矯正回來');
ok(iso.noviceBlocksSkillSpend(s) === true, '無職期擋技能點');

// ---- 覺醒 ----
s.isekai.awakening.stage = 'awakened';
ok(iso.ensureNoviceSkills(s) === false, '覺醒後 ensure 不再作用');
ok(iso.noviceBlocksSkillSpend(s) === false, '覺醒後可以花技能點');
iso.restoreAfterAwaken(s);
ok(s.skillTree.w_whirlwind >= 1, '覺醒：旋風重斬還回去');
ok(s.equippedSkillsByClass.warrior.includes('whirlwind'), '覺醒：旋風重斬裝進空格');
const n1 = s.equippedSkillsByClass.warrior.filter((v) => v === 'whirlwind').length;
iso.restoreAfterAwaken(s);
ok(s.equippedSkillsByClass.warrior.filter((v) => v === 'whirlwind').length === n1, '補發不會重複裝備');

// ---- B6 ----
const etn = (l) => 100 * l;   // 假的升級曲線
s = mk(); s.level = 1; s.exp = 0;
const full = [1, 2, 3, 4, 5, 6].reduce((a, l) => a + etn(l), 0) + Math.floor(etn(7) * 0.99);
ok(iso.noviceExpHeadroom(s, etn) === full, `Lv.1 0 經驗：最多可再拿 ${full}（到 Lv.7 的 99%）`);
s.level = 7; s.exp = 0; ok(iso.noviceExpHeadroom(s, etn) === 693, 'Lv.7 0 經驗：693');
s.exp = 693; ok(iso.noviceExpHeadroom(s, etn) === 0, 'Lv.7 已在 99%：0');
s.exp = 699; ok(iso.noviceExpHeadroom(s, etn) === 0, 'Lv.7 超過 99%：不為負');
s.level = 8; ok(iso.noviceExpHeadroom(s, etn) === 0, 'Lv.8（尚未覺醒）：0');
s.isekai.awakening.stage = 'awakened'; ok(iso.noviceExpHeadroom(s, etn) === Infinity, '覺醒後不設上限');

console.log(fail ? `\n失敗 ${fail} 項` : '\n全部通過'); process.exit(fail ? 1 : 0);
