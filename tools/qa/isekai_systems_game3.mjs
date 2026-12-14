// V385 M1b 第三批：靈魂收割／狩獵標記／瀕死鎖血核／賭徒籌碼 的實測（純邏輯層）。
// 用法：node tools/qa/isekai_systems_game3.mjs <專案根> [版本號]
import { pathToFileURL } from 'node:url';
const [root, ver = '400'] = process.argv.slice(2);
const u = (p) => pathToFileURL(`${root}/${p}`).href + `?v=${ver}`;
let query = ''; globalThis.location = { get search() { return query; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ff = await import(u('src/config/featureFlags.js'));
const rt = await import(u('src/systems/runtime.js'));
const sv = await import(u('src/logic/saveSystem.js'));
const enh = await import(u('src/logic/enhanceSystem.js'));
const m3 = await import(u('src/systems/impl/thirdBatch.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (id, tier = 0, cls = 'warrior') => { const s = sv.createInitialState(cls); s.isekai.system = { id, tier, seed: 1 }; s.characterCreated = true; return s; };
const E = (st, hook, ctx = {}) => rt.sysEmit(st, hook, ctx);

// 旗標關閉
{
  ok(E(mk('soul_reaper'), 'onKill', { elite: true }) === null && E(mk('hunt_mark'), 'onAttack', { elite: true }) === null
    && E(mk('last_stand_core'), 'onDamageTaken', { maxHp: 1000, hpAfter: 10 }) === null && E(mk('gambler_chip'), 'onEnhance', { phase: 'refund' }) === null, '旗標關閉：4 個系統掛鉤全部不作用');
  const st = mk('gambler_chip'); const g0 = st.gold = 1000, d0 = st.dust = 50;
  ok(enh.applyEnhanceRefund(st, { ok: false }, { gold: 100, dust: 10 }) === null && st.gold === g0 && st.dust === d0, '旗標關閉：強化退款不動資源');
}
query = '?ff=isekai'; ff.resetFeatureFlagCache();

// 靈魂收割
{
  const st = mk('soul_reaper', 0);
  ok(E(st, 'onKill', { elite: false }) === null, '靈魂收割：一般怪不回血');
  ok(Math.abs(E(st, 'onKill', { elite: true }).healPct - 1.5) < 1e-9, '靈魂收割 tier 0：精英回 1.5%');
  ok(E(mk('soul_reaper', 9), 'onKill', { elite: true }).healPct === 2, '靈魂收割 tier 9：封頂 2%');
}
// 狩獵標記
{
  const st = mk('hunt_mark');
  ok(E(st, 'onAttack', { elite: false }) === null, '狩獵標記：一般怪不疊標記');
  const r = E(st, 'onAttack', { elite: true }).huntMark;
  ok(r.maxStacks * r.perStackPct === 15, `狩獵標記：最高 +${r.maxStacks * r.perStackPct}%（上限 15%）`);
}
// 瀕死鎖血核
{
  const st = mk('last_stand_core'); rt.bus.clear();
  ok(E(st, 'onDamageTaken', { maxHp: 1000, hpAfter: 500 }) === null, '瀕死鎖血核：生命 50% 不觸發');
  ok(E(st, 'onDamageTaken', { maxHp: 1000, hpAfter: 0 }) === null, '瀕死鎖血核：已經死亡的那一擊不觸發（交給免死系統）');
  const r = E(st, 'onDamageTaken', { maxHp: 1000, hpAfter: 200 });
  ok(r && r.lastStand.shieldPct === 15 && r.lastStand.lifestealPct === 10 && r.lastStand.durationMs === 3000, '瀕死鎖血核：低於 30% 觸發 15% 護盾＋10% 吸血 3 秒');
  ok(E(st, 'onDamageTaken', { maxHp: 1000, hpAfter: 100 }) === null, '瀕死鎖血核：ICD 45 秒內不再觸發');
}
// 賭徒籌碼
{
  let hits = 0; const n = 20000; rt.bus.clear();
  for (let i = 0; i < n; i++) if (E(mk('gambler_chip'), 'onEnhance', { phase: 'refund' })) hits++;
  const rate = hits / n; ok(rate > 0.18 && rate < 0.22, `賭徒籌碼：退款機率 ${(rate * 100).toFixed(1)}%（期望 20%）`);
  ok(E(mk('gambler_chip'), 'onEnhance', { phase: 'cost' }) === null && E(mk('gambler_chip'), 'onEnhance', { phase: 'fail' }) === null, '賭徒籌碼：不干涉強化成本與降級');
  // 實際退款
  const st = mk('gambler_chip'); let refunded = 0, tries = 0, gold = 1000, dust = 100;
  const realRandom = Math.random; Math.random = () => 0; // 強制觸發
  st.gold = 1000; st.dust = 100;
  const r = enh.applyEnhanceRefund(st, { ok: false }, { gold: 200, dust: 20 });
  Math.random = realRandom;
  ok(r && r.gold === 100 && r.dust === 20 && st.gold === 1100 && st.dust === 120, `賭徒籌碼：失敗退還 一半金幣 100＋全部粉塵 20（實際 ${r && r.gold}／${r && r.dust}）`);
  Math.random = () => 0; const s2 = mk('gambler_chip'); s2.gold = 5; s2.dust = 5;
  ok(enh.applyEnhanceRefund(s2, { ok: true }, { gold: 200, dust: 20 }) === null && s2.gold === 5, '賭徒籌碼：強化成功不退款');
  Math.random = realRandom;
}
console.log(fail ? `\n${fail} 項失敗` : '\n全部通過');
process.exit(fail ? 1 : 0);
