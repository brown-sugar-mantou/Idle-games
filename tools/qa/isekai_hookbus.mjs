// V382 M1：掛鉤分派器的安全規則。用法：node tools/qa/isekai_hookbus.mjs <專案根>
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const u = (p) => pathToFileURL(`${root}/${p}`).href + '?v=400';
globalThis.localStorage = { getItem: () => null };
let query = ''; globalThis.location = { get search() { return query; } };
const { createHookBus, MAX_ERRORS } = await import(u('src/systems/hookBus.js'));
const reg = await import(u('src/systems/CheatSystemRegistry.js'));
const ff = await import(u('src/config/featureFlags.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };

let called = 0;
reg.registerImpl('blood_pact', { hooks: { onAttack: () => { called++; return { heal: 3 }; } } });
reg.registerImpl('crit_core', { hooks: { modifyStats: () => ({ critRate: 5000, atkSpeedPct: -20, bad: NaN, text: 'x' }) } });
reg.registerImpl('mirror_cast', { hooks: { onSkillCast: (c, api) => (api.icd('copy', 6000) ? { copy: true } : null) } });
reg.registerImpl('auto_turret', { hooks: { onTick: (c, api) => (api.acquire('turret', 2) ? { spawned: true } : null) } });
reg.registerImpl('fate_coin', { hooks: { onDeath: () => { throw new Error('boom'); } } });

// 旗標關閉：什麼都不做
let bus = createHookBus(); bus.setActive('blood_pact', 0);
ok(bus.emit('onAttack', {}) === null && called === 0, '旗標關閉：emit 不執行任何系統（行為同 V380）');
query = '?ff=isekai'; ff.resetFeatureFlagCache();
ok(bus.emit('onAttack', {})?.heal === 3 && called === 1, '旗標開啟：emit 執行目前系統');
ok(bus.emit('onKill', {}) === null, '系統沒實作的掛鉤：回傳 null');
let threw = false; try { bus.emit('onNope', {}); } catch { threw = true; } ok(threw, '未知掛鉤名稱會報錯（防打錯字）');
ok(bus.setActive('不存在', 0) === false && bus.getActiveId() === null && bus.emit('onAttack', {}) === null, '未知系統 id：不啟用');

// modifyStats 車道夾制
bus = createHookBus({ force: true }); bus.setActive('crit_core', 3);
const m = bus.collectStatMods({});
ok(m.critRate === 100 && m.atkSpeedPct === -20 && !('bad' in m) && !('text' in m), 'modifyStats：欄位夾在 ±100，NaN 與非數字被濾掉：' + JSON.stringify(m));

// ICD
let clock = 0; bus = createHookBus({ force: true, now: () => clock }); bus.setActive('mirror_cast', 0);
ok(bus.emit('onSkillCast', {})?.copy === true, 'ICD：第一次可觸發');
clock = 3000; ok(bus.emit('onSkillCast', {}) === null, 'ICD：6 秒內不可再觸發');
clock = 6500; ok(bus.emit('onSkillCast', {})?.copy === true, 'ICD：過了 6 秒可再觸發');

// 實體上限
bus = createHookBus({ force: true }); bus.setActive('auto_turret', 0);
const r = [bus.emit('onTick', {}), bus.emit('onTick', {}), bus.emit('onTick', {})];
ok(r[0] && r[1] && r[2] === null && bus.entityCount('turret') === 2, '實體上限：最多 2 座');
bus.release('turret'); ok(bus.emit('onTick', {}) !== null, '實體消失後可再生成');

// 例外不會讓遊戲當掉，連續失敗後停用
bus = createHookBus({ force: true }); bus.setActive('fate_coin', 0);
let ex = false; try { for (let i = 0; i < MAX_ERRORS + 3; i++) bus.emit('onDeath', {}); } catch { ex = true; }
ok(!ex, '系統丟出例外：不外洩、不當機');
ok(bus.stats.errors === MAX_ERRORS && bus.isDisabled('fate_coin'), `連續 ${MAX_ERRORS} 次例外後停用該系統（錯誤 ${bus.stats.errors} 次，之後不再呼叫）`);
console.log(fail ? `\n失敗 ${fail} 項` : '\n全部通過'); process.exit(fail ? 1 : 0);
