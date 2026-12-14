// V387 M1b 第五批：死亡回溯印記／全能適應／寵物共鳴 的掛鉤實測（純邏輯層；場景效果見 isekai_systems_boot.js）。
// 用法：node tools/qa/isekai_systems_game5.mjs <專案根> [版本號]
import { pathToFileURL } from 'node:url';
const [root, ver = '400'] = process.argv.slice(2);
const u = (p) => pathToFileURL(`${root}/${p}`).href + `?v=${ver}`;
let query = ''; globalThis.location = { get search() { return query; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ff = await import(u('src/config/featureFlags.js'));
const rt = await import(u('src/systems/runtime.js'));
const sv = await import(u('src/logic/saveSystem.js'));
const m5 = await import(u('src/systems/impl/fifthBatch.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (id, tier = 0) => { const s = sv.createInitialState('warrior'); s.isekai.system = { id, tier, seed: 1 }; s.characterCreated = true; return s; };
const E = (st, hook, ctx = {}) => rt.sysEmit(st, hook, ctx);
ok(E(mk('death_echo'), 'onDeath', {}) === null && E(mk('adaptive_all'), 'onDamageTaken', {}) === null && E(mk('pet_resonance'), 'onTick', {}) === null, '旗標關閉：3 個系統掛鉤全部不作用');
query = '?ff=isekai'; ff.resetFeatureFlagCache(); rt.bus.clear();
{ const e = E(mk('death_echo'), 'onDeath', {}).echo; ok(e.perStackPct * e.maxStacks === 18, `死亡回溯印記：每章最高 +${e.perStackPct * e.maxStacks}%`); }
{ const a = E(mk('adaptive_all'), 'onDamageTaken', { elem: 'fire' }).adapt; ok(a.type === 'fire' && a.maxPct === 15 && a.perHitPct === 3, '全能適應：依傷害類型、最高 −15%'); ok(E(mk('adaptive_all'), 'onDamageTaken', {}).adapt.type === 'phys', '全能適應：沒有元素視為物理'); }
{ ok(E(mk('pet_resonance'), 'onTick', {}).petCdMult === 0.85, '寵物共鳴：寵物冷卻 ×0.85（−15%）'); }
console.log(fail ? `\n${fail} 項失敗` : '\n全部通過'); process.exit(fail ? 1 : 0);
