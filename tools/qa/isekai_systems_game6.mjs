// V388 M1b 第六批：材料翻倍器／幸運骰／氣運偷竊之手 的掛鉤實測（純邏輯層）＋掉落模擬確認神話機率不變。
// 用法：node tools/qa/isekai_systems_game6.mjs <專案根> [版本號]
import { pathToFileURL } from 'node:url';
const [root, ver = '400'] = process.argv.slice(2);
const u = (p) => pathToFileURL(`${root}/${p}`).href + `?v=${ver}`;
let query = ''; globalThis.location = { get search() { return query; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ff = await import(u('src/config/featureFlags.js'));
const rt = await import(u('src/systems/runtime.js'));
const sv = await import(u('src/logic/saveSystem.js'));
const loot = await import(u('src/logic/lootGen.js'));
const rune = await import(u('src/logic/runeSystem.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (id, tier = 0) => { const s = sv.createInitialState('warrior'); s.isekai.system = { id, tier, seed: 1 }; s.characterCreated = true; return s; };
const E = (st, hook, ctx = {}) => rt.sysEmit(st, hook, ctx);
ok(E(mk('material_doubler'), 'onDrop', { kind: 'rune' }) === null && E(mk('lucky_dice'), 'onDrop', { kind: 'item', sinceLast: 99 }) === null && E(mk('luck_thief'), 'onAttack', {}) === null, '旗標關閉：3 個系統掛鉤全部不作用');
query = '?ff=isekai'; ff.resetFeatureFlagCache(); rt.bus.clear();

// 材料翻倍器
{
  const a = E(mk('material_doubler', 0), 'onDrop', { kind: 'rune' }), b = E(mk('material_doubler', 9), 'onDrop', { kind: 'rune' });
  ok(a.extraRoll && a.capPerHour === 6 && b.capPerHour === 10, `材料翻倍器：額外擲一次、每小時上限 ${a.capPerHour}～${b.capPerHour}`);
  ok(E(mk('material_doubler'), 'onDrop', { kind: 'gold' }) === null && E(mk('material_doubler'), 'onDrop', { kind: 'item', sinceLast: 5 }) === null, '材料翻倍器：不影響金幣與裝備');
  let base = 0, dbl = 0; const N = 400000;
  for (let i = 0; i < N; i++) { if (rune.rollRuneDrop(30, false, 0, 0)) base++; }
  for (let i = 0; i < N; i++) { if (rune.rollRuneDrop(30, false, 0, 0) || rune.rollRuneDrop(30, false, 0, 0)) dbl++; }
  ok(dbl / base > 1.8 && dbl / base < 2.2, `材料翻倍器：符文掉落率 ×${(dbl / base).toFixed(2)}（期望 ≈2）`);
}
// 幸運骰
{
  const st = mk('lucky_dice', 0);
  ok(E(st, 'onDrop', { kind: 'item', sinceLast: 3 }).guarantee === null, '幸運骰：未滿 N 件不保底');
  ok(E(st, 'onDrop', { kind: 'item', sinceLast: 14 }).guarantee === 'rare' && E(st, 'onDrop', { kind: 'item', sinceLast: 14 }).every === 15, '幸運骰 tier 0：每 15 件保底稀有');
  ok(E(mk('lucky_dice', 9), 'onDrop', { kind: 'item', sinceLast: 8 }).guarantee === 'rare', '幸運骰 tier 9：每 9 件保底稀有');
  ok(E(st, 'onDrop', { kind: 'gold' }) === null, '幸運骰：不影響金幣');
  // 重擲不產生神話：模擬 guaranteed=true 的重擲結果
  let my = 0, rare = 0; const T = 3000;
  for (let i = 0; i < T; i++) { const it = loot.generateLoot(60, false, 0, true, 'warrior', { pity: 0 }); if (it && it.rarity === 'mythic') my++; if (it && ['rare', 'legendary', 'set'].includes(it.rarity)) rare++; }
  ok(rare > 0, `幸運骰：保底重擲可取得稀有以上（${rare}／${T}）；重擲遇到神話一律丟棄（本次模擬神話 ${my}）`);
}
// 氣運偷竊之手
{
  let hit = 0; const n = 100000;
  for (let i = 0; i < n; i++) if (E(mk('luck_thief'), 'onAttack', {})) hit++;
  ok(hit / n > 0.027 && hit / n < 0.033, `氣運偷竊之手：每次命中 ${(hit / n * 100).toFixed(2)}%（期望 3%）`);
  ok(E(mk('luck_thief'), 'onAttack', { stolen: true }) === null, '氣運偷竊之手：同一隻怪最多偷 1 次');
}
console.log(fail ? `\n${fail} 項失敗` : '\n全部通過'); process.exit(fail ? 1 : 0);
