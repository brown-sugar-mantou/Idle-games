// 技能經濟量測（真實戰鬥、自動施放）：每個職業的每一套一鍵流派（6 格全裝）各掛機 N 秒，記錄
//  ‧ 每格施放次數、CD 利用率、因魔力不足被擋的次數、耗魔
//  ‧ 魔力平均／低於 20% 的時間、總耗魔與總回魔（回魔來源＝自然回復＋普攻＋技能回復）
//  ‧ 每次施放平均命中幾隻怪（1.6 秒內對不同怪的傷害次數）、各格傷害占比（含普攻）
// 環境變數：ECON_BOSS=1 → 場上永遠保持 1 隻首領級怪（isMiniBoss、血量 ×25，被打死立刻換下一隻），量首領戰的施放與魔力；ECON_OUT=檔名 → 結果檔名（預設 econ_result.json）
// 用法：node tools/qa/skill_econ.js <S> <BASE> <seedDir|-> [職業,…] [每套秒數=40] [專案根]
const { boot } = require('./lib.js');
const fs = require('fs');
(async () => {
  const [,, S, BASE, SEEDDIR, CLS, SECS, ROOT] = process.argv;
  const SEED = (!SEEDDIR || SEEDDIR === '-') ? `${ROOT || process.cwd()}/tools/qa/seeds` : SEEDDIR; // 預設用專案內建的各職業種子裝
  const classes = (CLS || 'warrior,ranger,mage,paladin,necro,assassin').split(',');
  const secs = Number(SECS) || 40;
  const CM = await import(`${ROOT || process.cwd()}/src/logic/classMechanics.js?v=400`);
  const PRESETS = { warrior: CM.WARRIOR_D4_PRESETS, ranger: CM.RANGER_D4_PRESETS, mage: CM.MAGE_D4_PRESETS, paladin: CM.PALADIN_D4_PRESETS, necro: CM.NECRO_D4_PRESETS, assassin: CM.ASSASSIN_D4_PRESETS };
  const result = {};
  for (const cid of classes) {
    const f = `${SEED}/seedgear_${cid}.json`; const fb = `${SEED}/seedgear.json`;
    const seed = JSON.parse(fs.readFileSync(fs.existsSync(f) ? f : fb, 'utf8'));
    const { b, p } = await boot({ S, BASE, seed: { ...seed, classId: cid, level: 100, stage: 41, maxStageReached: 60 }, startBattle: true, waitAfterStart: 9000 });
    for (let k = 0; k < 40; k++) { const ok = await p.evaluate(() => !!window.__G.scene.getScenes(true).find((s) => s.scene.key === 'BattleScene')); if (ok) break; await p.waitForTimeout(500); }
    await p.evaluate((bossMode) => { window.__ECON_BOSS = bossMode; }, !!process.env.ECON_BOSS);
    await p.evaluate(() => {
      const sc = window.__G.scene.getScenes(true).find((s) => s.scene.key === 'BattleScene');
      const L = window.__econ = { casts: [], dmg: [], mp: [] };
      const orig = sc.castSkillSlot.bind(sc);
      sc.castSkillSlot = (i, m) => {
        const info = sc.getSlotSkillInfo(i); const r = orig(i, m);
        if (info) { if (r) L.casts.push({ t: sc.time.now, key: info.id, slot: i, cost: info.mpCost, cd: info.cooldownMs, tier: info.tier }); else if (sc.slotCdTimers[i] >= info.cooldownMs && info.mpCost > 0 && sc.playerMp < info.mpCost) L.casts.push({ t: sc.time.now, key: info.id, slot: i, blocked: 1, cost: info.mpCost, cd: info.cooldownMs }); }
        return r;
      };
      const dm = sc.damageMonster.bind(sc);
      sc.damageMonster = (m, dmg, ...rest) => { if (m && m.hp > 0) L.dmg.push({ t: sc.time.now, uid: m.uid, d: dmg }); return dm(m, dmg, ...rest); };
      if (window.__ECON_BOSS) window.__econBoss = setInterval(() => { const alive = sc.monsters.filter((m) => m && m.hp > 0); if (!alive.some((m) => m.isMiniBoss)) { const m = alive[0]; if (m) { m.isMiniBoss = true; m.isElite = true; m.maxHp = (m.maxHp || m.hp) * 25; m.hp = m.maxHp; } } }, 500);
      window.__econTimer = setInterval(() => { L.mp.push(sc.playerMp / Math.max(1, sc.playerMaxMp)); sc.playerHp = sc.playerMaxHp; }, 500);
    });
    result[cid] = {};
    for (const pre of PRESETS[cid]) {
      await p.evaluate(([cid, pre]) => {
        const sc = window.__G.scene.getScenes(true).find((s) => s.scene.key === 'BattleScene'); const g = window.__IDLE_ARPG_BRIDGE__.getState();
        // V371：直接按真正的一鍵流派按鈕（含 treeNodeId 等級、職業機制、關鍵被動），不再手寫 skillTree[技能id]
        const sel = cid === 'mage' ? `.v241-preset-pill[data-preset="${pre.id}"]` : `[data-${cid}-preset="${pre.id}"]`;
        const btn = document.querySelector(sel); if (btn) btn.click(); else console.log('找不到流派按鈕 ' + sel);
        g.skillPoints = 99;
        window.__IDLE_ARPG_BRIDGE__.saveNow?.();
        sc.slotCdTimers = sc.slotCdTimers.map(() => 0); sc.playerMp = sc.playerMaxMp; const L = window.__econ; L.casts = []; L.dmg = []; L.mp = []; L.t0 = sc.time.now;
      }, [cid, pre]);
      await p.waitForTimeout(secs * 1000);
      const r = await p.evaluate(() => {
        const sc = window.__G.scene.getScenes(true).find((s) => s.scene.key === 'BattleScene'); const L = window.__econ; const d = (sc.time.now - L.t0) / 1000;
        const per = {};
        for (const c of L.casts) { const k = `${c.slot}:${c.key}`; const e = per[k] = per[k] || { n: 0, blocked: 0, cost: c.cost, cd: c.cd, tier: c.tier, mobs: 0, dmg: 0, times: [] }; if (c.blocked) e.blocked++; else { e.n++; e.times.push(c.t); } }
        // 傷害歸屬：每筆傷害歸給「最近一次、1.8 秒內」的施放；沒有的算普攻／其他
        const keys = Object.keys(per); let basic = 0, total = 0;
        const casts = L.casts.filter((c) => !c.blocked).sort((a, b) => a.t - b.t);
        const seen = new Map();
        for (const h of L.dmg) {
          total += h.d; let hit = null;
          for (let i = casts.length - 1; i >= 0; i--) { if (casts[i].t <= h.t) { if (h.t - casts[i].t <= 1800) hit = casts[i]; break; } }
          if (!hit) { basic += h.d; continue; }
          const k = `${hit.slot}:${hit.key}`; per[k].dmg += h.d; const sk = `${k}@${hit.t}`; if (!seen.has(sk)) seen.set(sk, new Set()); seen.get(sk).add(h.uid);
        }
        for (const [sk, set] of seen) { const k = sk.split('@')[0]; per[k].mobs += set.size; }
        const ms = L.mp, avg = ms.reduce((a, b) => a + b, 0) / Math.max(1, ms.length);
        const spent = Object.values(per).reduce((a, e) => a + e.n * (e.cost || 0), 0);
        return { d, per, basic, total, mpAvg: avg, mpLow: ms.filter((x) => x < 0.2).length / Math.max(1, ms.length), maxMp: sc.playerMaxMp, regen: sc.getStats().mpRegenPerSec, spent };
      });
      result[cid][pre.id] = { name: pre.name, ...r };
      const tot = r.total || 1;
      console.log(`\n== ${cid} / ${pre.name}  ${r.d.toFixed(0)}s  池${r.maxMp} 回魔${r.regen}/s  魔力平均${(r.mpAvg * 100).toFixed(0)}%  <20%時間${(r.mpLow * 100).toFixed(0)}%  耗魔${(r.spent / r.d).toFixed(1)}/s  普攻傷害占${(r.basic / tot * 100).toFixed(0)}%`);
      for (const [k, e] of Object.entries(r.per)) console.log(`  ${k.padEnd(28)} ${String(e.n).padStart(3)}次 CD${String(e.cd).padStart(6)} 利用率${Math.round(e.n / Math.max(1, Math.floor(r.d * 1000 / e.cd)) * 100)}% 耗${e.cost} 被擋${e.blocked} 平均命中${(e.mobs / Math.max(1, e.n)).toFixed(1)}隻 傷害占${(e.dmg / tot * 100).toFixed(0)}%`);
    }
    await b.close();
  }
  fs.writeFileSync(`${S}/${process.env.ECON_OUT || 'econ_result.json'}`, JSON.stringify(result));
})();
