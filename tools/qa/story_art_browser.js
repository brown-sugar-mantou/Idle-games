// V395：劇情人物立繪與場景背景插圖（Lv.4 強制劇本＝加文＋斥候場景；Lv.8 覺醒＝老布朗＋戰士覺醒場景）。
// 用法：QA_FF=isekai node tools/qa/story_art_browser.js <S> <BASE>
const { boot } = require('./lib.js');
const [, , S, BASE] = process.argv;
(async () => {
  process.env.QA_FF = process.env.QA_FF || 'isekai';
  let fail = 0; const ok = (v, n) => { console.log(`${v ? 'ok  ' : 'FAIL'} ${n}`); if (!v) fail++; };
  const base = { classId: 'warrior', nickname: 'Art02', characterCreated: true, saveVersion: 3 };
  const cases = [
    { name: 'Lv.4 強制劇本', level: 4, seen: { main_ch0_prologue: true, draw: true, main_isekai_lv02: true }, who: /加文/, portrait: 'gavin', scene: 'lv04' },
    { name: 'Lv.8 覺醒', level: 8, seen: { main_ch0_prologue: true, draw: true, main_isekai_lv02: true, main_isekai_lv04: true, main_isekai_lv06: true }, who: /老布朗|主角內心/, portrait: 'brown', scene: 'awk_warrior', awaken: 'warrior' },
  ];
  for (const c of cases) {
    const bad404 = [];
    const { b, p, errs } = await boot({ S, BASE, seed: { ...base, level: c.level, isekai: { awakening: { stage: 'novice' }, gender: 'm', system: { id: 'crit_core', tier: 0, seed: 1 }, scripts: { seen: c.seen, flags: {} } } }, startBattle: false, waitAfterStart: 5000 });
    p.on('response', (r) => { if (r.status() === 404) bad404.push(r.url().split('/').slice(-2).join('/')); });
    let gotPortrait = null, gotScene = null, shot = false, lastWho = [];
    for (let i = 0; i < 70 && !(gotPortrait && gotScene); i++) {
      const st = await p.evaluate(() => {
        const r = document.querySelector('#isekai-scene'); if (!r) return null;
        const pic = r.querySelector('.is-pic'); const who = r.querySelector('.is-who')?.textContent || '';
        return { who, pic: pic && pic.style.display !== 'none' ? pic.style.backgroundImage : '', bg: r.style.backgroundImage || '', cards: !!r.querySelector('[data-c]') };
      });
      if (st) {
        if (st.cards && c.awaken) { await p.click(`[data-c="${c.awaken}"]`).catch(() => {}); await p.waitForTimeout(400); continue; }
        if (st.who && !lastWho.includes(st.who)) lastWho.push(st.who);
        if (c.who.test(st.who) && st.pic.includes(`/${c.portrait}.webp`) && !gotPortrait) gotPortrait = st.pic;
        if (st.bg.includes(`/${c.scene}.webp`)) gotScene = st.bg;
        if (gotPortrait && gotScene && !shot) { shot = true; await p.waitForTimeout(600); await p.screenshot({ path: `${S}/storyart_${c.scene}.png` }); }
      }
      const nxt = await p.$('#isekai-scene .is-next'); if (nxt) await nxt.click().catch(() => {});
      await p.waitForTimeout(300);
    }
    ok(!!gotPortrait, `${c.name}：出現 ${c.portrait} 立繪（看過的說話者：${lastWho.join('、')}）`);
    ok(!!gotScene, `${c.name}：背景插圖 ${c.scene}`);
    const imgsOk = await p.evaluate(async (names) => Promise.all(names.map((u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i.naturalWidth > 0); i.onerror = () => res(false); i.src = u; }))), [`./assets/story/portraits/${c.portrait}.webp?v=399`, `./assets/story/isekai_scenes/${c.scene}.webp?v=399`]);
    ok(imgsOk.every(Boolean), `${c.name}：圖檔載入成功`);
    ok(bad404.length === 0, `${c.name}：沒有 404` + (bad404.length ? '：' + bad404.join(',') : ''));
    const bad = errs.filter((e) => !/firebase|gstatic|googleapis|net::/i.test(e));
    ok(bad.length === 0, `${c.name}：沒有頁面錯誤` + (bad.length ? '：' + bad.slice(0, 3).join(' | ') : ''));
    await b.close();
  }
  console.log(fail ? `失敗 ${fail}` : '全部通過'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
