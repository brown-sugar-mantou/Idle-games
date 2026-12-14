// V383 M1b 第二批：8 個系統（擊殺／受傷／死亡／任務／屬性／每幀／離線／施放）的實測（純邏輯層）。
// 用法：node tools/qa/isekai_systems_game2.mjs <專案根> [版本號]
import { pathToFileURL } from 'node:url';
const [root, ver = '399'] = process.argv.slice(2);
const u = (p) => pathToFileURL(`${root}/${p}`).href + `?v=${ver}`;
let query = ''; globalThis.location = { get search() { return query; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ff = await import(u('src/config/featureFlags.js'));
const rt = await import(u('src/systems/runtime.js'));
const sv = await import(u('src/logic/saveSystem.js'));
const sc = await import(u('src/logic/statCalc.js'));
const qs = await import(u('src/logic/quests.js'));
const m2 = await import(u('src/systems/impl/secondBatch.js'));
const { getSimModel } = await import(u('src/data/systems/simModels.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (id, tier = 0, cls = 'warrior') => { const s = sv.createInitialState(cls); s.isekai.system = { id, tier, seed: 1 }; s.characterCreated = true; return s; };
const E = (st, hook, ctx = {}) => rt.sysEmit(st, hook, ctx);

// ===== 旗標關閉：全部無效 =====
{
  const hooks = [['exp_crystal', 'onKill'], ['thorn_reflect', 'onDamageTaken'], ['fate_coin', 'onDeath'], ['quest_bonus', 'onQuest'], ['shield_gen', 'onTick'], ['offline_clock', 'onOffline'], ['cooldown_rewind', 'onSkillCast']];
  ok(hooks.every(([id, h]) => E(mk(id), h, { phase: 'reward', dmg: 100, maxHp: 1000, outOfCombatMs: 99999 }) === null), '旗標關閉：7 個系統掛鉤全部不作用');
  const a = sc.recalcPlayerStats(mk('crit_core')), b = sc.recalcPlayerStats(sv.createInitialState('warrior'));
  ok(a.critRate === b.critRate && a.atkIntervalMs === b.atkIntervalMs, '旗標關閉：暴擊核心不改屬性');
}
query = '?ff=isekai'; ff.resetFeatureFlagCache();

// ===== 經驗結晶（onKill）：機率與 ICD =====
{
  let t = 0; let hit = 0, n = 20000;
  for (let i = 0; i < n; i++) { rt.bus.clear(); const st = mk('exp_crystal', 0); if (E(st, 'onKill', { mob: {} })?.expMult === 3) hit++; }
  const r = hit / n; ok(r > 0.015 && r < 0.025, `經驗結晶 tier 0：掉落率 ${(r * 100).toFixed(2)}%（期望 2%）`);
  rt.bus.clear(); const st = mk('exp_crystal', 9); let got = 0; for (let i = 0; i < 5000; i++) if (E(st, 'onKill', {})) got++;
  ok(got <= 1, `經驗結晶 ICD：同一瞬間連殺 5000 次最多掉 1 顆（實際 ${got}）`);
}
// ===== 荊棘反噬 =====
{
  const st = mk('thorn_reflect');
  ok(E(st, 'onDamageTaken', { dmg: 100, maxHp: 10000 }).reflect === 20, '荊棘反噬：反彈 20%');
  ok(E(st, 'onDamageTaken', { dmg: 5000, maxHp: 1000 }).reflect === 50, '荊棘反噬：單次不超過最大生命 5%（上限 50）');
  ok(E(st, 'onDamageTaken', { dmg: 0, maxHp: 1000 }) === null && E(st, 'onDamageTaken', { dmg: NaN, maxHp: 1000 }) === null, '荊棘反噬：無傷害／非數字不作用');
}
// ===== 命運硬幣 =====
{
  let hit = 0, n = 20000; for (let i = 0; i < n; i++) { rt.bus.clear(); if (E(mk('fate_coin', 0), 'onDeath', {})?.revivePct === 30) hit++; }
  ok(hit / n > 0.17 && hit / n < 0.23, `命運硬幣 tier 0：免死率 ${(hit / n * 100).toFixed(1)}%（期望 20%）`);
  rt.bus.clear(); const st = mk('fate_coin', 9); let rev = 0; for (let i = 0; i < 5000; i++) if (E(st, 'onDeath', {})) rev++;
  ok(rev <= 1, `命運硬幣 ICD：10 分鐘內最多免死 1 次（實際 ${rev}）`);
}
// ===== 任務獎勵加成 =====
{
  const claimOnce = (st) => { qs.ensureQuests(st); st.playStats.kills = 99999999; const q = st.playStats.quests.daily.list[0]; const b = { c: st.soulCrystals || 0, p: st.protectStones || 0 }; const r = qs.claimQuest(st, 'daily', q.id); return { ok: r.ok, dc: (st.soulCrystals || 0) - b.c, dp: (st.protectStones || 0) - b.p, rw: q.reward }; };
  let a = 0, bsum = 0, pa = 0, pb = 0, allOk = true; const N = 4000;
  for (let i = 0; i < N; i++) { const x = claimOnce(sv.createInitialState('warrior')); const y = claimOnce(mk('quest_bonus')); a += x.dc; bsum += y.dc; pa += x.dp; pb += y.dp; allOk = allOk && x.ok && y.ok; }
  ok(allOk, '任務領取成功（有／無系統）');
  ok(bsum / a > 1.15 && bsum / a < 1.25, `任務獎勵加成：魂晶期望值 ×${(bsum / a).toFixed(3)}（期望 1.20；${a} → ${bsum}）`);
  ok(pa === pb, `任務獎勵加成：保護石不放大（${pa} → ${pb}）`);
}
// ===== 暴擊核心（modifyStats）：對照模型 =====
{
  for (const cls of ['warrior', 'ranger', 'mage']) {
    const base = sc.recalcPlayerStats(sv.createInitialState(cls)); const st = mk('crit_core', 0, cls); const w = sc.recalcPlayerStats(st);
    const ratio = w.dps / base.dps; const model = getSimModel('crit_core', cls).dps;
    ok(w.critRate > base.critRate && w.atkIntervalMs > base.atkIntervalMs, `暴擊核心（${cls}）：暴擊率 ${base.critRate}→${w.critRate}，攻擊間隔 ${base.atkIntervalMs}→${w.atkIntervalMs}ms`);
    ok(Math.abs(ratio / model - 1) <= 0.10, `暴擊核心（${cls}）：實測 DPS ×${ratio.toFixed(3)} 與模型 ×${model} 差距 ${(Math.abs(ratio / model - 1) * 100).toFixed(1)}%（容許 10%）`);
    ok(w.critRate <= 85, `暴擊核心（${cls}）：總暴擊率 ${w.critRate}% 仍受 85% 上限`);
  }
}
// ===== 護盾發生器 =====
{
  rt.bus.clear(); const st = mk('shield_gen');
  ok(E(st, 'onTick', { outOfCombatMs: 3000, shieldActive: false }) === null, '護盾發生器：脫戰未滿 5 秒不生成');
  ok(E(st, 'onTick', { outOfCombatMs: 6000, shieldActive: true }) === null, '護盾發生器：已有護盾不疊');
  ok(E(st, 'onTick', { outOfCombatMs: 6000, shieldActive: false })?.shieldPct === 10, '護盾發生器：脫戰 5 秒後生成 10% 護盾');
  ok(E(st, 'onTick', { outOfCombatMs: 6000, shieldActive: false }) === null, '護盾發生器：30 秒內不再生成（ICD）');
}
// ===== 離線加速鐘 =====
{
  const stats = sc.recalcPlayerStats(sv.createInitialState('warrior'));
  const off = (st) => { st.lastSavedAt = Date.now() - 3 * 3600 * 1000; return sv.calcOfflineProgress(st, stats); };
  const a = off(sv.createInitialState('warrior')), b = off(mk('offline_clock', 0)), c = off(mk('offline_clock', 9));
  ok(b.goldEarned / a.goldEarned > 1.14 && b.goldEarned / a.goldEarned < 1.16, `離線加速鐘 tier 0：金幣 ×${(b.goldEarned / a.goldEarned).toFixed(3)}（期望 1.15）`);
  ok(c.goldEarned / a.goldEarned > 1.34 && c.goldEarned / a.goldEarned < 1.36 && c.expEarned / a.expEarned < 1.36, `離線加速鐘 tier 9：金幣 ×${(c.goldEarned / a.goldEarned).toFixed(3)}、經驗 ×${(c.expEarned / a.expEarned).toFixed(3)}（封頂 1.35）`);
  ok(a.kills === c.kills, '離線加速鐘：不改擊殺數（不影響掉落）');
}
// ===== 冷卻回溯 =====
{
  let hit = 0, n = 20000; for (let i = 0; i < n; i++) { rt.bus.clear(); if (E(mk('cooldown_rewind'), 'onSkillCast', {})?.cdRefundMs === 2000) hit++; }
  ok(hit / n > 0.27 && hit / n < 0.33, `冷卻回溯：觸發率 ${(hit / n * 100).toFixed(1)}%（期望 30%）`);
  rt.bus.clear(); const st = mk('cooldown_rewind'); let g = 0; for (let i = 0; i < 5000; i++) if (E(st, 'onSkillCast', {})) g++;
  ok(g <= 1, `冷卻回溯 ICD：8 秒內最多 1 次（實際 ${g}）`);
}
console.log(fail ? `\n失敗 ${fail} 項` : '\n全部通過'); process.exit(fail ? 1 : 0);
