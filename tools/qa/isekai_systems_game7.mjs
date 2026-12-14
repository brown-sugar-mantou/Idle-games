// V389 M1b 第七批：自律砲台廠／限額亡靈爐 的掛鉤實測（純邏輯層；實體與效能見 isekai_summon_perf.js）。
// 用法：node tools/qa/isekai_systems_game7.mjs <專案根> [版本號]
import { pathToFileURL } from 'node:url';
const [root, ver = '400'] = process.argv.slice(2);
const u = (p) => pathToFileURL(`${root}/${p}`).href + `?v=${ver}`;
let query = ''; globalThis.location = { get search() { return query; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ff = await import(u('src/config/featureFlags.js'));
const rt = await import(u('src/systems/runtime.js'));
const sv = await import(u('src/logic/saveSystem.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (id, tier = 0) => { const s = sv.createInitialState('warrior'); s.isekai.system = { id, tier, seed: 1 }; s.characterCreated = true; return s; };
const E = (st, hook, ctx = {}) => rt.sysEmit(st, hook, ctx);
ok(E(mk('auto_turret'), 'onTick', { standMs: 9999 }) === null && E(mk('undead_furnace'), 'onKill', {}) === null && E(mk('mirror_cast'), 'onSkillCast', {}) === null, '旗標關閉：召喚與鏡像系統掛鉤不作用');
query = '?ff=isekai'; ff.resetFeatureFlagCache(); rt.bus.clear();
{
  const st = mk('auto_turret');
  ok(E(st, 'onTick', { standMs: 500 }) === null, '自律砲台廠：站不到 3 秒不架設');
  const t = E(st, 'onTick', { standMs: 3000 }).turret; ok(t && t.cap === 2 && t.lifeMs === 20000, '自律砲台廠：站樁 3 秒架設，上限 2 座、存活 20 秒');
  ok(E(st, 'onTick', { standMs: 5000 }) === null, '自律砲台廠：架設間隔 6 秒內不再架設');
}
{
  let hit = 0; const n = 50000; for (let i = 0; i < n; i++) if (E(mk('undead_furnace'), 'onKill', {})) hit++;
  ok(hit / n > 0.28 && hit / n < 0.32, `限額亡靈爐：擊殺召喚率 ${(hit / n * 100).toFixed(1)}%（期望 30%）`);
}
{
  rt.bus.clear(); const st = mk('mirror_cast');
  const r = E(st, 'onSkillCast', { slotIdx: 0 });
  ok(r && r.mirror.pct === 45 && r.mirror.windowMs === 950, '鏡像雙重詠：複製 45%、統計視窗 0.95 秒');
  ok(E(st, 'onSkillCast', { slotIdx: 1 }) === null, '鏡像雙重詠：ICD 6 秒內不再觸發');
}
console.log(fail ? `\n${fail} 項失敗` : '\n全部通過'); process.exit(fail ? 1 : 0);
