// V391 S2b：開局流程邏輯（性別→序章→抽系統→強制劇本→覺醒）。用法：node tools/qa/isekai_flow.mjs <專案根> <版本號>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [root, ver = '399'] = process.argv.slice(2);
globalThis.location = { search: '?ff=isekai' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const imp = (f) => import(pathToFileURL(`${root}/src/${f}`).href + `?v=${ver}`);
const ff = await imp('config/featureFlags.js'); ff.resetFeatureFlagCache();
const sv = await imp('logic/saveSystem.js');
const fl = await imp('logic/isekaiFlow.js');
const opening = JSON.parse(fs.readFileSync(`${root}/src/data/story/isekai/opening.json`, 'utf8'));
let fail = 0;
const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = () => { const s = sv.createInitialState('warrior'); s.isekai.awakening.stage = 'novice'; s.nickname = '測試者'; s.isekai.rng.runSeed = 12345; return s; };

// 場景順序
let s = mk();
ok(fl.nextScene(s)?.type === 'gender', '第一步：選性別');
ok(fl.setGender(s, 'x') === false && fl.setGender(s, 'f') === true && s.isekai.gender === 'f', '性別只接受 m／f 並寫入');
ok(fl.setGender(s, 'm') === false && s.isekai.gender === 'f', '性別只能選一次');
ok(fl.nextScene(s)?.id === 'main_ch0_prologue', '第二步：序章');
const fx = fl.applyChoice(s, 'main_ch0_prologue', '1');
ok(Array.isArray(fx) && fl.freeRerollsLeft(s) === 1, '序章選 1：獲得 1 次免費重骰');
ok(fl.applyChoice(s, 'main_ch0_prologue', '2') === null, '序章不能重複選');
ok(fl.nextScene(s)?.type === 'draw', '第三步：抽系統');

// 抽系統：決定論、三張不重複、都在池內
const d1 = fl.currentDraw(s), d1b = fl.currentDraw(s);
ok(d1.length === 3 && new Set(d1).size === 3 && d1.every((x) => fl.STORY_POOL.includes(x)), `三張不重複且都在劇情池：${d1}`);
ok(JSON.stringify(d1) === JSON.stringify(d1b), '同一存檔重複查詢結果一致（重新載入不會換牌）');
const d2 = fl.rerollDraw(s);
ok(d2 && d2.length === 3 && d2.every((x) => !d1.includes(x)) || (d2 && d2.length === 3 && d2.filter((x) => d1.includes(x)).length < 3), `重骰後與上一組不同：${d2}`);
ok(JSON.stringify(fl.currentDraw(s)) === JSON.stringify(d2), '重骰結果重新載入後一致');
ok(fl.rerollDraw(s) === null && fl.freeRerollsLeft(s) === 0, '免費重骰只有 1 次');
ok(fl.pickSystem(s, 'not_in_pool') === false, '不在三張內的系統不能選');
const picked = d2[0];
ok(fl.pickSystem(s, picked) && s.isekai.system.id === picked && s.isekai.system.tier === 0, `選定系統 ${picked}`);
ok(fl.pickSystem(s, d2[1]) === false && s.isekai.system.id === picked, '系統只能綁定一次');
// 經過存檔往返
const rt = sv.migrateSave(JSON.parse(JSON.stringify(s)));
rt.isekai.awakening.stage = 'novice';
ok(rt.isekai.system.id === picked && rt.isekai.gender === 'f' && rt.isekai.scripts.seen.main_ch0_prologue, '存檔往返保留性別／序章／系統');

// 強制劇本依等級
s.level = 1; ok(fl.nextScene(s) === null, 'Lv.1：沒有待播場景');
s.level = 2; ok(fl.nextScene(s)?.id === 'main_isekai_lv02', 'Lv.2：強制劇本 1');
const g0 = s.gold || 0, dust0 = s.dust || 0;
ok(fl.applyChoice(s, 'main_isekai_lv02', 'A')?.length > 0 && s.dust === dust0 + 30 && s.isekai.scripts.flags.t_war === 2, 'Lv.2 選 A：武勇 +2、粉塵 +30');
ok(fl.nextScene(s) === null, 'Lv.2 完成後沒有待播');
s.level = 7; // 跳級：依序補播
ok(fl.nextScene(s)?.id === 'main_isekai_lv04', '跳級時依序補播：先 Lv.4');
fl.applyChoice(s, 'main_isekai_lv04', 'B');
ok(s.isekai.scripts.flags.scout_letter === 1 && s.isekai.scripts.flags.t_mag === 2, 'Lv.4 選 B：密信旗標、奧術 +2');
ok(fl.nextScene(s)?.id === 'main_isekai_lv06', '再來 Lv.6');
fl.applyChoice(s, 'main_isekai_lv06', 'A');
ok(s.potionBuffs.eveWarUntil > Date.now(), 'Lv.6 選 A：覺醒前夜增益生效');
s.level = 8;
ok(fl.nextScene(s)?.type === 'awaken', 'Lv.8：覺醒');
const aff = fl.awakenAffinity(s);
ok(Object.values(aff).every((v) => v >= 1 && v <= 3) && aff.warrior >= aff.ranger, `相性 1～3 且武勇傾向最高：${JSON.stringify(aff)}`);
s.level = 7; ok(fl.awaken(s, 'warrior') === false, '未達 Lv.8 不能覺醒');
s.level = 8;
ok(fl.awaken(s, 'paladin') === false, 'P0 不能覺醒成聖騎');
ok(fl.awaken(s, 'mage') === true && s.classId === 'mage' && s.isekai.awakening.stage === 'awakened', '覺醒成法師');
ok(JSON.stringify(s.isekai.awakening.bag.sort()) === JSON.stringify(['ranger', 'warrior']), '未選的兩職留在袋中');
ok(fl.nextScene(s) === null && fl.awaken(s, 'ranger') === false, '覺醒後不再有開局場景、也不能再覺醒');

// 覺醒換裝：戰士占位裝備 → 法師同部位底材，數值不變
{
  const g = mk();
  const w = { slot: 'weapon', name: 'T1・精良生鏽長劍', icon: 'x.png', classReq: 'warrior', rarity: 'rare', baseStat: { key: 'atkFlat', value: 55 }, affixes: [{ key: 'a' }], upgradeLevel: 3 };
  const h = { slot: 'helmet', name: '某頭盔', classReq: 'all', rarity: 'magic', baseStat: { key: 'hpFlat', value: 9 } };
  const m = { slot: 'weapon', name: '獨特神話劍', classReq: 'warrior', rarity: 'mythic', baseStat: { key: 'atkFlat', value: 99 } };
  g.equipment.weapon = w; g.inventory = [h, m];
  const n = fl.convertGearForClass(g, 'mage');
  ok(n === 2 && w.classReq === 'mage' && w.name === 'T1・精良學徒木杖' && w.baseStat.value === 55 && w.upgradeLevel === 3 && w.affixes.length === 1, `一般武器轉成法師底材且數值不變：${w.name}`);
  ok(h.classReq === 'all' && h.name === '某頭盔', '全職通用裝備不動');
  ok(m.classReq === 'mage' && m.name === '獨特神話劍', '專屬名稱裝備保留名稱、只換職業限制');
  ok(fl.convertGearForClass(g, 'mage') === 0, '重複轉換無作用');
}

// 旗標關閉：完全無作用
globalThis.location = { search: '' }; ff.resetFeatureFlagCache();
const o = mk();
ok(fl.nextScene(o) === null && fl.setGender(o, 'm') === false, '旗標關閉：流程完全不動作');

// 文案：每個強制劇本的選項都有對應效果；占位符可替換
globalThis.location = { search: '?ff=isekai' }; ff.resetFeatureFlagCache();
for (const u of opening.forcedScripts) ok(u.choices.every((c) => fl.CHOICE_EFFECTS[u.id]?.[c.key]), `${u.id} 每個選項都有效果定義`);
ok(opening.prologue[0].choices.every((c) => fl.CHOICE_EFFECTS.main_ch0_prologue[c.key]), '序章每個選項都有效果定義');
ok(fl.fillText('嗨 {playerName}，{systemName}', { nickname: '甲' }, { systemName: '暴擊核心' }) === '嗨 甲，暴擊核心', '占位符替換');
for (const a of opening.awakenings) ok(fl.awakeningSceneId(a.id.replace('awk_', '')) === a.id, `覺醒場景 ${a.id} 對得上`);
console.log(fail ? `失敗 ${fail}` : '全部通過');
process.exit(fail ? 1 : 0);
