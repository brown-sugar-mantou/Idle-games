// V386 M1b 第四批：擊殺連鎖／連鎖閃電核／毒霧領域／時間減速場 的掛鉤實測（純邏輯層；場景效果見 isekai_systems_boot.js）。
// 用法：node tools/qa/isekai_systems_game4.mjs <專案根> [版本號]
import { pathToFileURL } from 'node:url';
const [root, ver = '399'] = process.argv.slice(2);
const u = (p) => pathToFileURL(`${root}/${p}`).href + `?v=${ver}`;
let query = ''; globalThis.location = { get search() { return query; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ff = await import(u('src/config/featureFlags.js'));
const rt = await import(u('src/systems/runtime.js'));
const sv = await import(u('src/logic/saveSystem.js'));
const m4 = await import(u('src/systems/impl/fourthBatch.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (id, tier = 0) => { const s = sv.createInitialState('warrior'); s.isekai.system = { id, tier, seed: 1 }; s.characterCreated = true; return s; };
const E = (st, hook, ctx = {}) => rt.sysEmit(st, hook, ctx);

ok(E(mk('kill_chain'), 'onKill', {}) === null && E(mk('chain_lightning'), 'onKill', {}) === null && E(mk('poison_mist'), 'onTick', {}) === null
  && E(mk('time_slow'), 'onDamageTaken', { dmg: 999, maxHp: 1000 }) === null, '旗標關閉：4 個系統掛鉤全部不作用');
query = '?ff=isekai'; ff.resetFeatureFlagCache(); rt.bus.clear();

{ const k = E(mk('kill_chain'), 'onKill', {}).killChain; ok(k.perStackPct * k.maxStacks === 20 && k.windowMs === 3000, `擊殺連鎖：最高 +${k.perStackPct * k.maxStacks}% 攻速、${k.windowMs / 1000} 秒斷鏈`); }
{
  let hit = 0; const n = 40000;
  for (let i = 0; i < n; i++) { rt.bus.clear(); if (E(mk('chain_lightning'), 'onKill', {})) hit++; }
  ok(hit / n > 0.23 && hit / n < 0.27, `連鎖閃電核：觸發率 ${(hit / n * 100).toFixed(1)}%（期望 25%）`);
  rt.bus.clear(); const st = mk('chain_lightning'); let c = 0; for (let i = 0; i < 5000; i++) if (E(st, 'onKill', {})) c++;
  ok(c <= 1, `連鎖閃電核：ICD 2 秒內連殺 5000 次最多觸發 1 次（實際 ${c}）`);
  ok(m4.CHAIN_LIGHTNING.targets === 3, '連鎖閃電核：最多 3 個目標');
}
{ const m = E(mk('poison_mist'), 'onTick', {}).mist; ok(m.atkPctPerSec === 8 && m.bossMult === 0.5, '毒霧領域：每秒 8% 攻擊力、首領減半'); }
{
  rt.bus.clear(); const st = mk('time_slow');
  ok(E(st, 'onDamageTaken', { dmg: 50, maxHp: 1000 }) === null, '時間減速場：輕傷不觸發');
  const r = E(st, 'onDamageTaken', { dmg: 130, maxHp: 1000 });
  ok(r && r.timeSlow.slowPct === 30 && r.timeSlow.durationMs === 1500, '時間減速場：重擊觸發減速 30%、1.5 秒');
  ok(E(st, 'onDamageTaken', { dmg: 500, maxHp: 1000 }) === null, '時間減速場：ICD 20 秒內不再觸發');
}
console.log(fail ? `\n${fail} 項失敗` : '\n全部通過'); process.exit(fail ? 1 : 0);
