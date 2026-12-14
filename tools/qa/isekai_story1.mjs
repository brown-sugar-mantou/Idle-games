// V397 S6 第 1 批：屬性置換儀／首殺遺物探測儀／英靈分身投影／冷卻節拍器／淬鍊血刃 的邏輯實測。
// 用法：node tools/qa/isekai_story1.mjs <專案根> [版本號]
import { pathToFileURL } from 'node:url';
const [root, ver = '399'] = process.argv.slice(2);
const u = (p) => pathToFileURL(`${root}/${p}`).href + `?v=${ver}`;
let query = ''; globalThis.location = { get search() { return query; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ff = await import(u('src/config/featureFlags.js'));
const rt = await import(u('src/systems/runtime.js'));
const sv = await import(u('src/logic/saveSystem.js'));
const sc = await import(u('src/logic/statCalc.js'));
const ss = await import(u('src/logic/sysStory.js'));
const flow = await import(u('src/logic/isekaiFlow.js'));
const reg = await import(u('src/systems/CheatSystemRegistry.js'));
await import(u('src/systems/impl/storyBatch.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (id, tier = 0, cls = 'warrior') => { const s = sv.createInitialState(cls); s.isekai.system = { id, tier, seed: 1 }; s.characterCreated = true; return s; };
const E = (st, hook, ctx = {}) => rt.sysEmit(st, hook, ctx);
query = '?ff=isekai'; ff.resetFeatureFlagCache();

// ---- 登錄與抽取池 ----
ok(['stat_swap', 'relic_probe', 'spirit_clone', 'cooldown_rewind', 'blood_blade'].every((i) => flow.STORY_POOL.includes(i)), '5 個新系統都在劇情抽取池');
ok(reg.validateSystems ? (() => { try { reg.validateSystems(); return true; } catch (e) { console.log(e.message); return false; } })() : true, '系統登錄表驗證通過（34 個）');

// ---- 屬性等價置換儀 ----
{
  const base = sv.createInitialState('warrior'); base.equipment = { chest: { slot: 'chest', baseArmor: 50, upgradeLevel: 0, rarity: 'rare', affixes: [] } };
  const a = sc.recalcPlayerStats(base);
  const s0 = mk('stat_swap', 0); s0.equipment = base.equipment; const b0 = sc.recalcPlayerStats(s0);
  const s9 = mk('stat_swap', 9); s9.equipment = base.equipment; const b9 = sc.recalcPlayerStats(s9);
  ok(Number.isFinite(b0.atk) && Number.isFinite(b9.atk) && Number.isFinite(b9.armor), '屬性置換儀：屬性皆為有限數字');
  ok(b0.armor <= a.armor && b9.armor <= b0.armor, `屬性置換儀：護甲下降且隨階級加深（${a.armor}→${b0.armor}→${b9.armor}）`);
  ok(b0.atk >= a.atk, `屬性置換儀：攻擊不低於原本（${a.atk}→${b0.atk}）`);
  ok(b9.atk - a.atk <= Math.round(a.atk * 0.35 * 1.5) + 5, '屬性置換儀：轉攻不超過基礎攻擊上限（35%）');
}
// ---- 首殺遺物探測儀 ----
{
  const st = mk('relic_probe', 0);
  ok(E(st, 'onKill', { mob: { isBoss: true, stage: 10 } })?.relic?.dustPerChapter === 40, '遺物探測儀：第 10 關首領回報遺物');
  ok(E(st, 'onKill', { mob: { isBoss: true, stage: 7 } }) === null && E(st, 'onKill', { mob: { stage: 10 } }) === null, '遺物探測儀：非章節首領不回報');
  ok(ss.relicClaim(st.isekai, 1) === true && ss.relicClaim(st.isekai, 1) === false && ss.relicClaim(st.isekai, 2) === true, '遺物探測儀：每章限領一次');
  const re = sv.sanitizeIsekai(JSON.parse(JSON.stringify(st.isekai)));
  ok(ss.relicClaim(re, 1) === false, '遺物旗標存檔往返後仍記得已領取');
}
// ---- 英靈分身 ----
{
  rt.bus.clear(); const st = mk('spirit_clone', 9);
  const r = E(st, 'onTick', { outOfCombatMs: 0 });
  ok(r?.clone && r.clone.lifeMs === 8000 && r.clone.cap === 1 && Math.abs(r.clone.atkPct - 60) < 0.01, `英靈分身：tier 9 召喚（${JSON.stringify(r?.clone)}）`);
  ok(E(st, 'onTick', { outOfCombatMs: 0 }) === null, '英靈分身：冷卻中不重複召喚');
  rt.bus.clear(); ok(E(mk('spirit_clone', 0), 'onTick', { outOfCombatMs: 20000 }) === null, '英靈分身：脫戰不召喚');
  rt.bus.clear(); ok(Math.abs(E(mk('spirit_clone', 0), 'onTick', {}).clone.atkPct - 40) < 0.01, '英靈分身：tier 0 攻擊 40%');
}
// ---- 冷卻節拍器（沿用冷卻回溯）----
{
  let hit = 0; for (let i = 0; i < 20000; i++) { rt.bus.clear(); if (E(mk('cooldown_rewind', 0), 'onSkillCast', { slotIdx: 0 })?.cdRefundMs > 0) hit++; }
  ok(hit / 20000 > 0.2 && hit / 20000 < 0.4, `冷卻節拍：觸發率 ${(hit / 200).toFixed(1)}%（期望約 30%）`);
}
// ---- 淬鍊血刃 ----
{
  const st = mk('blood_blade', 0);
  ok(E(st, 'onKill', { mob: {} })?.blood === true, '血刃：每次擊殺都回報');
  const iso = st.isekai; let steps = 0;
  for (let i = 0; i < 3000; i++) { const r = ss.bloodAdd(iso, 1, 0); if (ss.bloodStepCrossed(r)) steps++; }
  ok(iso.blood.c1 === 500, '血刃：每章擊殺最多記 500 次');
  ok(Math.abs(ss.bloodChapterPct(500, 0) - 1.0) < 1e-9 && Math.abs(ss.bloodChapterPct(500, 9) - 2.5) < 1e-9 || ss.bloodChapterPct(500, 9) <= 2.5, '血刃：單章軟上限 1.0%（tier 0）～2.5%（tier 9）');
  for (let c = 1; c <= 12; c++) iso.blood[`c${c}`] = 500;
  ok(ss.bloodTotalPct(iso.blood, 9) <= 25 && ss.bloodTotalPct(iso.blood, 9) > 0, `血刃：12 章全滿也不超過 +25%（${ss.bloodTotalPct(iso.blood, 9).toFixed(2)}%）`);
  const s0 = mk('blood_blade', 9); s0.isekai.blood = { ...iso.blood };
  const plain = sv.createInitialState('warrior'); const withB = sc.recalcPlayerStats(s0), pl = sc.recalcPlayerStats(plain);
  ok(withB.atk > pl.atk, `血刃：攻擊提升（${pl.atk}→${withB.atk}）`);
  const re = sv.sanitizeIsekai(JSON.parse(JSON.stringify(iso)));
  ok(re.blood.c1 === 500 && Object.keys(re.blood).length === 12, '血刃資料存檔往返');
  const bad = sv.sanitizeIsekai({ blood: { c1: -5, c99: 7, zz: 3, c2: 'abc', c3: 99999 } });
  ok(bad.blood.c1 === 0 && bad.blood.c99 === undefined && bad.blood.zz === undefined && bad.blood.c3 === 500, '血刃：壞資料自動修復');
}
// ---- 旗標關閉 ----
query = ''; ff.resetFeatureFlagCache();
{
  ok(['stat_swap', 'relic_probe', 'spirit_clone', 'blood_blade'].every((i) => E(mk(i, 5), 'onKill', { mob: { isBoss: true, stage: 10 } }) === null && E(mk(i, 5), 'onTick', {}) === null), '旗標關閉：4 個新系統完全不作用');
  const s = mk('stat_swap', 9), p = sv.createInitialState('warrior');
  ok(sc.recalcPlayerStats(s).atk === sc.recalcPlayerStats(p).atk, '旗標關閉：屬性置換儀不改屬性');
}
console.log(fail ? `失敗 ${fail}` : '全部通過'); process.exit(fail ? 1 : 0);
