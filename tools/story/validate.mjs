// V363 主線資料檢查器（純 Node）：用法 node tools/story/validate.mjs <專案根>
// 檢查：id 不重複、requires 存在且無環、對白存在、說話者在 npcs.js、mood 白名單、每則 ≤3 句、每段 ≤5 則、單句 ≤40 字、
// 禁用詞、獎勵預算、碎片存在、劇情 NPC 的場景與圖集檔存在、傳說碎片 ≤120 字。
import fs from 'node:fs';
const R = process.argv[2] || process.cwd();
const D = await import(`${R}/src/data/story/index.js?v=363`);
const N = await import(`${R}/src/data/story/npcs.js?v=363`);
const errs = [], warns = [];
const e = (m) => errs.push(m), w = (m) => warns.push(m);

const ids = D.QUESTS.map((q) => q.id);
if (new Set(ids).size !== ids.length) e('任務 id 重複');
for (const q of D.QUESTS) {
  if (!/^(m\d+_\d+|s\d+_\d+|sp_\d+|c_[a-z]+_\d+|e\d+_[AB])$/.test(q.id)) e(`${q.id}: id 格式不符`);
  if (!q.title || q.title.length > 12) e(`${q.id}: 標題空白或超過 12 字`);
  if (!q.journal || q.journal.length > 40) e(`${q.id}: 日誌提要空白或超過 40 字（${(q.journal || '').length}）`);
  for (const r of q.requires?.quests || []) if (!D.QUEST_BY_ID[r]) e(`${q.id}: requires 指向不存在的 ${r}`);
  for (const [k, did] of Object.entries(q.dialogue || {})) if (!D.DIALOGUES[did]) e(`${q.id}: dialogue.${k}=${did} 不存在`);
  for (const k of ['giver', 'turnIn']) if (q[k] && !N.STORY_NPCS[q[k].npc]) e(`${q.id}: ${k}.npc=${q[k].npc} 不在 npcs.js`);
  for (const o of q.objectives) {
    if (!['stage', 'boss', 'metric', 'talk', 'facility', 'town', 'level', 'flag', 'login', 'visit', 'stat'].includes(o.type)) e(`${q.id}: 未知目標類型 ${o.type}`);
    if (o.type === 'talk' && !N.STORY_NPCS[o.npc]) e(`${q.id}: talk 目標的 NPC ${o.npc} 不存在`);
    if (o.type === 'stat' && !['rebirth', 'tier', 'tower', 'weekly', 'challenge', 'codex'].includes(o.stat)) e(`${q.id}: 未知 stat ${o.stat}`);
    if (!o.text) e(`${q.id}: 目標缺少 text`);
  }
  if (q.reward?.lore && !D.LORE[q.reward.lore]) e(`${q.id}: 碎片 ${q.reward.lore} 不存在`);
}
// 無環（requires.quests）
const state = {};
const visit = (id, path) => { if (state[id] === 2) return; if (state[id] === 1) { e(`requires 有環：${[...path, id].join('→')}`); return; } state[id] = 1; for (const r of D.QUEST_BY_ID[id]?.requires?.quests || []) visit(r, [...path, id]); state[id] = 2; };
ids.forEach((id) => visit(id, []));
// 關卡條件隨章節單調遞增
let lastStage = 0;
for (const q of D.QUESTS.filter((x) => x.kind === 'main')) for (const o of q.objectives) { const v = o.type === 'stage' ? o.at : o.type === 'boss' ? o.chapter * 10 : 0; if (v) { if (v < lastStage) e(`${q.id}: 關卡條件 ${v} 小於前一個 ${lastStage}`); lastStage = v; } }
// 對白
const BAN = /命運|天選|勇者|救世主|拯救世界/;
const MOODS = D.MOODS;
for (const [id, d] of Object.entries(D.DIALOGUES)) {
  if (!d.lines?.length) e(`${id}: 沒有對白`);
  if (d.lines.length > 5) e(`${id}: 超過 5 則（${d.lines.length}）`);
  for (const [i, l] of d.lines.entries()) {
    if (l.sp !== 'me' && !N.STORY_NPCS[l.sp]) e(`${id}[${i}]: 說話者 ${l.sp} 不在 npcs.js`);
    if (l.mood && !MOODS.includes(l.mood)) e(`${id}[${i}]: mood ${l.mood} 不在白名單`);
    if (BAN.test(l.t)) e(`${id}[${i}]: 含禁用詞`);
    if (/[,;:!?]/.test(l.t.replace(/\{[^}]*\}/g, ''))) w(`${id}[${i}]: 含半形標點`);
    for (const variant of [l.t.replace(/\{\?[^:}]+:[^|}]+\|([^|}]*)\|([^}]*)\}/g, '$1'), l.t.replace(/\{\?[^:}]+:[^|}]+\|([^|}]*)\|([^}]*)\}/g, '$2')]) {   // 旗標變體：兩種版本都要符合
      const sents = variant.split(/[。！？…—]+/).map((s) => s.trim()).filter(Boolean);
      if (sents.length > 3) e(`${id}[${i}]: 超過 3 句（${sents.length}）`);
      for (const s of sents) if (s.replace(/\{[^}]*\}/g, '王').length > 40) e(`${id}[${i}]: 單句超過 40 字：「${s.slice(0, 14)}…」`);
    }
  }
}
for (const id of Object.keys(D.DIALOGUES)) if (!D.QUESTS.some((q) => Object.values(q.dialogue || {}).includes(id))) w(`${id}: 沒有任務使用`);
for (const l of Object.values(D.LORE)) if (l.text.length > 120) e(`${l.id}: 碎片超過 120 字（${l.text.length}）`);
// 劇情 NPC：圖集檔
for (const [k, n] of Object.entries(N.STORY_NPCS)) {
  if (n.atlas) for (const ext of ['png', 'json']) if (!fs.existsSync(`${R}/${n.atlas.replace('./', '')}.${ext}`)) e(`npc ${k}: 圖集 ${n.atlas}.${ext} 不存在`);
  if (n.atlas && fs.existsSync(`${R}/${n.atlas.replace('./', '')}.json`)) { const j = JSON.parse(fs.readFileSync(`${R}/${n.atlas.replace('./', '')}.json`, 'utf8')); if (!j.frames[n.frame]) e(`npc ${k}: 圖集裡沒有幀 ${n.frame}`); }
  if (n.portrait && !fs.existsSync(`${R}/${n.portrait}`)) w(`npc ${k}: 專屬立繪 ${n.portrait} 尚未提供（用備案）`);
  if (!n.portrait && n.atlas) w(`npc ${k}: 尚無專屬立繪，使用 ${n.frame} 裁切備案`);
}
// 美術清單（V368）：art.js 列出的圖都必須存在於 assets/story；立繪欄位指向的檔案也要存在
{
  const A = await import(`${R}/src/data/story/art.js?v=400`);
  const chk = (kind, id, ext = 'webp') => { if (!fs.existsSync(`${R}/assets/story/${kind}/${id}.${ext}`)) e(`art.js: assets/story/${kind}/${id}.${ext} 不存在`); };
  A.ART.cards.forEach((i) => chk('cards', i)); A.ART.reveals.forEach((i) => chk('reveals', i)); A.ART.frags.forEach((i) => chk('fragments', i));
  (A.ART.elems || []).forEach((i) => chk('ui', `icon_elem_${i}`));
  A.ART.stamps.forEach((i) => chk('ui', `stamp_${i}`)); A.ART.icons.forEach((i) => chk('ui', `icon_${i}`));
  const missingCards = ['prologue', 'ch1'].filter((i) => !A.ART.cards.includes(i)), missingReveal = ['ch1'].filter((i) => !A.ART.reveals.includes(i));
  if (missingCards.length || missingReveal.length) w(`尚未提供：標題卡 ${missingCards.join('、') || '—'}；揭露圖 ${missingReveal.join('、') || '—'}`);
}
// 外觀圖（cosmetics.js 的 img 欄位）必須存在
{
  const Cz = await import(`${R}/src/data/cosmetics.js?v=400`);
  for (const c of [...Cz.AURAS, ...Cz.FRAMES]) if (c.img && !fs.existsSync(`${R}/${c.img.replace('./', '').split('?')[0]}`)) e(`外觀 ${c.id}: 圖 ${c.img} 不存在`);
}
// 支線規則：不給魂晶與符文；粉塵 ≤1500、保護石 ≤2、精華 ≤60
for (const q of D.QUESTS.filter((x) => x.kind === 'side')) { const r = q.reward || {}; if (r.crystals || r.runeTier) e(`${q.id}: 支線不能給魂晶／符文`); if ((r.dust || 0) > 1500 || (r.protectStones || 0) > 2 || (r.petEssence || 0) > 60) e(`${q.id}: 支線獎勵超過上限`); }
// 職業篇／回聲篇：不給魂晶與符文；職業篇每個 ≤1500 粉塵；requires.class 必須是六職業之一
for (const q of D.QUESTS.filter((x) => x.kind === 'class' || x.kind === 'echo')) { const r = q.reward || {}; if (r.crystals || r.runeTier) e(`${q.id}: 職業／回聲不能給魂晶／符文`); if (q.requires?.class && !['warrior', 'ranger', 'mage', 'paladin', 'necro', 'assassin'].includes(q.requires.class)) e(`${q.id}: 未知職業`); if (q.kind === 'class' && (r.dust || 0) > 1500) e(`${q.id}: 職業篇粉塵超過 1500`); if (q.kind === 'echo' && (r.dust || 0) > 12000) e(`${q.id}: 回聲粉塵超過 12000`); }
// 獎勵預算（目前章節範圍；全部 56 個主線完成時：魂晶 ≤80、粉塵 ≤60000、保護石合理）
const sum = (k) => D.QUESTS.reduce((a, q) => a + (q.reward?.[k] || 0), 0);
if (sum('crystals') > 80) e(`魂晶總量 ${sum('crystals')} > 80`);
if (sum('dust') > 150000) e(`粉塵總量 ${sum('dust')} > 150000`);
if (D.QUESTS.reduce((a, q) => a + (q.reward?.runeTier ? 1 : 0), 0) > 6) e('符文超過 6 顆');
console.log(`任務 ${ids.length}、對白 ${Object.keys(D.DIALOGUES).length} 段、碎片 ${Object.keys(D.LORE).length} 片；魂晶 ${sum('crystals')}／粉塵 ${sum('dust')}／保護石 ${sum('protectStones')}`);
warns.forEach((m) => console.log('警告 ' + m));
errs.forEach((m) => console.log('錯誤 ' + m));
console.log(errs.length ? `失敗 ${errs.length} 項` : '全部通過');
process.exit(errs.length ? 1 : 0);
