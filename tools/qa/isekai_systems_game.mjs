// V383 M1b：3 個代表系統接進遊戲後的實測（純邏輯層）：旗標關閉＝完全無效；旗標開啟＝落在模型範圍內。
// 用法：node tools/qa/isekai_systems_game.mjs <專案根> [版本號]
import { pathToFileURL } from 'node:url';
const [root, ver = '400'] = process.argv.slice(2);
const u = (p) => pathToFileURL(`${root}/${p}`).href + `?v=${ver}`;
let query = ''; globalThis.location = { get search() { return query; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ff = await import(u('src/config/featureFlags.js'));
const rt = await import(u('src/systems/runtime.js'));
const enh = await import(u('src/logic/enhanceSystem.js'));
const sv = await import(u('src/logic/saveSystem.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (id, tier = 0) => { const s = sv.createInitialState('warrior'); s.isekai.system = { id, tier, seed: 1 }; s.protectStones = 0; return s; };

// ---- 旗標關閉：完全無效 ----
ok(rt.sysEmit(mk('blood_pact'), 'onAttack', {}) === null, '旗標關閉：吸血契約不作用');
ok(rt.sysEmit(mk('gold_magnet'), 'onDrop', { kind: 'gold' }) === null, '旗標關閉：金幣磁場不作用');
{
  const base = enh.getEquipEnhanceCost({ upgradeLevel: 6, level: 40 });
  const withSys = enh.getEquipEnhanceCost({ upgradeLevel: 6, level: 40 }, mk('enhance_guard'));
  ok(base.gold === withSys.gold, '旗標關閉：強化保底儀不改強化費用');
  let dem = 0; const st = mk('enhance_guard');
  for (let i = 0; i < 4000; i++) { const it = { upgradeLevel: 8 }; const r = enh.rollEnhance(it, false, st); if (!r.ok && r.demoted) dem++; }
  ok(dem > 100, `旗標關閉：高階強化仍會降級（${dem}/4000 次降級，同 V380）`);
}

// ---- 旗標開啟 ----
query = '?ff=isekai'; ff.resetFeatureFlagCache();
// 吸血契約
for (const [tier, want] of [[0, 4], [5, 6.25], [9, 8]]) {
  const r = rt.sysEmit(mk('blood_pact', tier), 'onAttack', { dmg: 100 });
  ok(Math.abs(r.lifestealPct - want) < 0.01, `吸血契約 tier ${tier}：吸血 ${r.lifestealPct.toFixed(2)}%（期望 ${want}%）`);
}
let max = 0; for (let t = 0; t <= 9; t++) max = Math.max(max, rt.sysEmit(mk('blood_pact', t), 'onAttack', {}).lifestealPct);
ok(max <= 8, `吸血契約：任何階級都不超過 8%（最高 ${max.toFixed(2)}）`);
ok(rt.sysEmit(mk('blood_pact', 3), 'onKill', {}) === null, '吸血契約：沒實作的掛鉤不作用');
// 金幣磁場
{
  const g0 = rt.sysEmit(mk('gold_magnet', 0), 'onDrop', { kind: 'gold' }).goldPct, g9 = rt.sysEmit(mk('gold_magnet', 9), 'onDrop', { kind: 'gold' }).goldPct;
  ok(Math.abs(g0 - 10) < 0.01 && Math.abs(g9 - 20) < 0.01, `金幣磁場：tier 0 → +${g0}%、tier 9 → +${g9}%（封頂 20%）`);
  ok(rt.sysEmit(mk('gold_magnet', 9), 'onDrop', { kind: 'item' }) === null, '金幣磁場：不影響裝備掉落');
}
// 強化保底儀
{
  const base = enh.getEquipEnhanceCost({ upgradeLevel: 6, level: 40 });
  const g = enh.getEquipEnhanceCost({ upgradeLevel: 6, level: 40 }, mk('enhance_guard'));
  ok(Math.abs(g.gold / base.gold - 1.5) < 0.001 && g.dust === base.dust, `強化保底儀：強化金幣 ×1.5（${base.gold} → ${g.gold}），粉塵不變`);
  const run = (lv, tier) => { let dem = 0, fail = 0; const st = mk('enhance_guard', tier); for (let i = 0; i < 4000; i++) { const it = { upgradeLevel: lv }; const r = enh.rollEnhance(it, false, st); if (!r.ok) { fail++; if (r.demoted) dem++; } } return { dem, fail }; };
  const a = run(8, 0); ok(a.fail > 500 && a.dem === 0, `強化保底儀：+8 失敗 ${a.fail} 次，降級 ${a.dem} 次`);
  const b = run(12, 0); ok(b.fail > 500 && b.dem > 0, `強化保底儀 tier 0：突破階段（+12）仍會降級（${b.dem}/${b.fail}）`);
  const c = run(12, 4); ok(c.fail > 500 && c.dem === 0, `強化保底儀 tier 4：突破階段也保護（降級 ${c.dem}）`);
  const noSys = sv.createInitialState('warrior'); let d0 = 0; for (let i = 0; i < 4000; i++) { const it = { upgradeLevel: 8 }; const r = enh.rollEnhance(it, false, noSys); if (!r.ok && r.demoted) d0++; }
  ok(d0 > 100, `沒有系統的玩家不受影響（+8 降級 ${d0} 次）`);
  // 沒傳 state（模擬器、舊測試）完全不受影響
  let d1 = 0; for (let i = 0; i < 4000; i++) { const it = { upgradeLevel: 8 }; const r = enh.rollEnhance(it, false, undefined); if (!r.ok && r.demoted) d1++; } ok(d1 > 100, '沒傳 gameState：不受影響');
}
console.log(fail ? `\n失敗 ${fail} 項` : '\n全部通過'); process.exit(fail ? 1 : 0);
