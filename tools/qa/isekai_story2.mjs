// V398 S6 第 2 批：幸運累積簽到機／點石成金煉成陣／元素異常共振／經驗蓄能壓級鎖 的邏輯實測。
// 用法：node tools/qa/isekai_story2.mjs <專案根> [版本號]
import { pathToFileURL } from 'node:url';
const [root, ver = '399'] = process.argv.slice(2);
const u = (p) => pathToFileURL(`${root}/${p}`).href + `?v=${ver}`;
let query = ''; globalThis.location = { get search() { return query; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ff = await import(u('src/config/featureFlags.js'));
const rt = await import(u('src/systems/runtime.js'));
const sv = await import(u('src/logic/saveSystem.js'));
const sc = await import(u('src/logic/statCalc.js'));
const s2 = await import(u('src/logic/sysStory2.js'));
const flow = await import(u('src/logic/isekaiFlow.js'));
const reg = await import(u('src/systems/CheatSystemRegistry.js'));
let fail = 0; const ok = (c, n) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fail++; };
const mk = (id, tier = 0, cls = 'warrior') => { const s = sv.createInitialState(cls); s.isekai.system = { id, tier, seed: 1 }; s.characterCreated = true; return s; };
const E = (st, hook, ctx = {}) => rt.sysEmit(st, hook, ctx);
query = '?ff=isekai'; ff.resetFeatureFlagCache();

ok(['luck_stack', 'gold_forge', 'element_resonance', 'xp_bank'].every((i) => flow.STORY_POOL.includes(i)), '4 個新系統都在劇情抽取池');
ok(reg.validateSystems().length === 0 && reg.listSystems().length === 38, '系統登錄表驗證通過（38 個）');

// ---- 幸運累積簽到機 ----
{
  ok(s2.luckPct(0, 0) === 0 && Math.abs(s2.luckPct(1000, 0) - 60) < 1e-9 && Math.abs(s2.luckPct(1000, 9) - 120) < 1e-9, '幸運：上限 T0 60%、T9 120%');
  ok(Math.abs(s2.luckPct(10, 0) - 10) < 1e-9, '幸運：T0 每點 +1%');
  const iso = mk('luck_stack').isekai;
  for (let i = 0; i < 5; i++) s2.luckStep(iso, i % 2 ? 'rare' : 'common');
  ok(iso.luck === 5, '幸運：沒出傳說就累積（稀有也算沒中）');
  const r = s2.luckStep(iso, 'legendary');
  ok(r.reset && r.had === 5 && iso.luck === 0, '幸運：出傳說歸零並回報累積點數');
  ok(s2.luckStep(iso, 'set').reset && s2.luckStep(iso, 'mythic').reset, '幸運：套裝與神話也算兌現');
  for (let i = 0; i < 1000; i++) s2.luckStep(iso, 'common');
  ok(iso.luck === 400, '幸運：累積點數上限 400');
  const st = mk('luck_stack', 9); st.isekai.luck = 100;
  const e = E(st, 'onDrop', { kind: 'item', stacks: 100 });
  ok(e && e.track && Math.abs(e.luckRolls - 1.2) < 1e-9, `幸運：T9 滿值＝額外擲 1.2 次（${e?.luckRolls}）`);
  ok(E(st, 'onDrop', { kind: 'gold' }) === null, '幸運：只處理裝備掉落');
}
// ---- 點石成金煉成陣 ----
{
  ok(s2.goldForgeAtkPct(0) === 0 && s2.goldForgeAtkPct(-5) === 0 && s2.goldForgeAtkPct(NaN) === 0, '煉成陣：沒金幣／壞值 → 0');
  ok(s2.goldForgeAtkPct(1e6) > s2.goldForgeAtkPct(1e4) && s2.goldForgeAtkPct(1e30) === 35, '煉成陣：金幣越多越高、封頂 35%');
  const st = mk('gold_forge', 0);
  ok(E(st, 'onDrop', { kind: 'smelt', rarity: 'common' })?.smeltMult === 1.2 && E(st, 'onDrop', { kind: 'smelt', rarity: 'magic' })?.smeltMult === 1.2, '煉成陣：T0 白藍熔煉 ×1.2');
  ok(E(st, 'onDrop', { kind: 'smelt', rarity: 'rare' }) === null && E(st, 'onDrop', { kind: 'smelt', rarity: 'legendary' }) === null, '煉成陣：稀有以上不熔煉');
  ok(Math.abs(E(mk('gold_forge', 9), 'onDrop', { kind: 'smelt', rarity: 'common' }).smeltMult - 2) < 1e-9, '煉成陣：T9 ×2.0');
  const poor = mk('gold_forge', 0); poor.gold = 0; const rich = mk('gold_forge', 0); rich.gold = 5e7;
  const a = sc.recalcPlayerStats(poor), b = sc.recalcPlayerStats(rich);
  ok(Number.isFinite(b.atk) && b.atk > a.atk, `煉成陣：金幣多攻擊高（${a.atk}→${b.atk}）`);
  const plain = sv.createInitialState('warrior'); plain.gold = 5e7;
  ok(sc.recalcPlayerStats(plain).atk <= a.atk, '煉成陣：一般存檔不受金幣影響');
}
// ---- 元素異常共振 ----
{
  rt.bus.clear(); const r0 = E(mk('element_resonance', 0), 'onAttack', { dmg: 10 })?.resonance;
  const r9 = E(mk('element_resonance', 9), 'onAttack', { dmg: 10 })?.resonance;
  ok(r0 && r0.stacks === 6 && r9.stacks === 4, `共振：疊層需求 T0=${r0?.stacks}、T9=${r9?.stacks}`);
  ok(r0.burstAtkPct === 90 && r9.burstAtkPct === 180 && r0.icdMs === 5000 && r0.elements.length === 4, '共振：爆破 90%→180% 攻擊、5 秒冷卻、四種元素');
}
// ---- 經驗蓄能壓級鎖 ----
{
  const xb = s2.emptyXpBank();
  ok(s2.bankDeposit(xb, 100, 1000) === 0, '壓級鎖：沒上鎖不存經驗');
  xb.on = true;
  ok(s2.bankDeposit(xb, 1000, 1000) === 1000 && xb.bank === 1000, '壓級鎖：上鎖後存入');
  ok(s2.bankDeposit(xb, 99999, 1000) === 2000 && xb.bank === 3000, '壓級鎖：上限＝升級所需 ×3，超過丟棄');
  ok(s2.bankFill(xb, 1000) === 1, '壓級鎖：蓄滿 100%');
  const half = { on: true, bank: 1500, until: 0, pct: 0 };
  const r = s2.bankRelease(half, 1000, 9, 1000);
  ok(r && r.exp === 1500 && Math.abs(r.pct - 10) < 1e-9 && r.until === 1000 + 600000 && !half.on && half.bank === 0, `壓級鎖：蓄一半 T9 → +${r?.pct}%、10 分鐘`);
  const full = { on: true, bank: 3000, until: 0, pct: 0 }; const rf = s2.bankRelease(full, 1000, 9, 0);
  ok(Math.abs(rf.pct - 20) < 1e-9, '壓級鎖：蓄滿 T9 → +20%');
  const e0 = { on: true, bank: 0, until: 0, pct: 0 };
  ok(s2.bankRelease(e0, 1000, 9)?.pct === 0 && !s2.burstActive(e0), '壓級鎖：沒存到就沒有爆發');
  ok(s2.bankRelease({ on: false, bank: 500, until: 0, pct: 0 }, 1000, 9) === null, '壓級鎖：沒上鎖不能解鎖');
  const st = mk('xp_bank', 9); st.isekai.xpbank = { on: false, bank: 0, until: Date.now() + 60000, pct: 20 };
  const base = sc.recalcPlayerStats(sv.createInitialState('warrior')), buff = sc.recalcPlayerStats(st);
  ok(buff.atk > base.atk && buff.maxHp > base.maxHp, `壓級爆發：攻擊 ${base.atk}→${buff.atk}、生命 ${base.maxHp}→${buff.maxHp}`);
  st.isekai.xpbank.until = Date.now() - 1;
  ok(sc.recalcPlayerStats(st).atk === base.atk, '壓級爆發：到期後無加成');
}
// ---- 存檔 ----
{
  const iso = mk('luck_stack').isekai; iso.luck = 77; iso.xpbank = { on: true, bank: 1234, until: 99, pct: 12.5 };
  const re = sv.sanitizeIsekai(JSON.parse(JSON.stringify(iso)));
  ok(re.luck === 77 && re.xpbank.on === true && re.xpbank.bank === 1234 && re.xpbank.pct === 12.5, '幸運與壓級鎖存檔往返');
  const bad = sv.sanitizeIsekai({ luck: -9, xpbank: { on: 'yes', bank: 'x', until: -1, pct: 999 } });
  ok(bad.luck === 0 && bad.xpbank.on === false && bad.xpbank.bank === 0 && bad.xpbank.pct === 20, '幸運與壓級鎖：壞資料自動修復（爆發 ≤ 20%）');
  ok(sv.sanitizeIsekai(undefined).luck === 0 && sv.sanitizeIsekai(undefined).xpbank.on === false, '舊檔缺欄位自動補預設');
}
// ---- 旗標關閉 ----
query = ''; ff.resetFeatureFlagCache();
{
  const gf = mk('gold_forge', 9); gf.gold = 1e9; const xb = mk('xp_bank', 9); xb.isekai.xpbank = { on: false, bank: 0, until: Date.now() + 60000, pct: 20 };
  const p = sv.createInitialState('warrior');
  ok(E(mk('luck_stack'), 'onDrop', { kind: 'item', stacks: 50 }) === null && E(mk('gold_forge'), 'onDrop', { kind: 'smelt', rarity: 'common' }) === null && E(mk('element_resonance'), 'onAttack', {}) === null, '旗標關閉：三個系統掛鉤不作用');
  ok(sc.recalcPlayerStats(gf).atk === sc.recalcPlayerStats(p).atk && sc.recalcPlayerStats(xb).maxHp === sc.recalcPlayerStats(p).maxHp, '旗標關閉：不改屬性');
}
console.log(fail ? `失敗 ${fail}` : '全部通過'); process.exit(fail ? 1 : 0);
