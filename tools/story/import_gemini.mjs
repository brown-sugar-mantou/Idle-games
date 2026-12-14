// 穿越重構：Gemini 任務文案匯入器。把 docs/story-source/gemini-w1-w5/*.md 轉成結構化資料，並產出檢查報告。
// 用法：node tools/story/import_gemini.mjs [--root <專案根>] [--check]
//   預設：寫出 src/data/story/isekai/*.js 與 docs/isekai-story-lint.md
//   --check：只檢查、不寫檔，有「錯誤」時結束碼 1（給測試用）
// 解析原則：只做格式轉換與檢查，不改文案內容；任何無法解析的地方都列在報告裡，不猜。
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const root = path.resolve(args.includes('--root') ? args[args.indexOf('--root') + 1] : process.cwd());
const CHECK = args.includes('--check');
const SRC = path.join(root, 'docs/story-source/gemini-w1-w5');
const OUT = path.join(root, 'src/data/story/isekai');

const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);

// ---------- 共用解析 ----------
const clean = (s) => s.replace(/\\([\[\]*_`])/g, '$1').trim();
const stripTicks = (s) => { const m = /^`([\s\S]*)`$/.exec(s.trim()); return m ? m[1] : s; };
const DLG = /^\s*(\d+)\.\s+\*\*\\?\[(.+?)\\?\]\*\*\s*(.+)$/;              // 1. **[旁白]** 文字
const DLG_INLINE = /^\s*\*\s+(?:\*\*)?對話(?:劇本)?(?:\*\*)?：\s*`\[(.+?)\]`\s*(.+)$/; // **對話**：`[莫迪凱]` 「…」
const CHOICE = /^\s*\*\s+\*\*選項\s?([A-Z0-9]+)\*\*：`(.+?)`\s*\*\(Hover：(.+)\)\*/;
const OBJ = /^\s*\*\s+(?:\*\*)?目標(?:\*\*)?：\s*(.+)$/;
const REW = /^\s*\*\s+(?:\*\*)?獎勵(?:\*\*)?：\s*(.+)$/;
const IDLINE = /\*\*ID\*\*：`([^`]+)`(?:｜\*\*觸發\*\*：(.+))?/;
const HDR_A = /^###\s+`([a-z0-9_]+)`｜(.+)$/;                               // ### `sys02_act1`｜Lv.1（序章）｜第 1 幕：《…》→ 升至 `tier 2`
const HDR_B = /^\s*\*\s+\*\*`([a-z0-9_]+)`(?:\s*\/\s*`([a-z0-9_]+)`)?｜(.+?)\*\*(.*)$/;      // * **`necro_c01`｜Lv.8｜覺醒主線 1：《…》**  ／  * **`sys01_act1`｜Lv.1（序章）｜《…》→ `tier 2`**
const HDR_C = /^###\s+\d+\.\s+(.+?)：《(.+?)》(?:\s*\(`([a-z_]+)`\))?\s*$/; // ### 1. Lv.2 強制劇本：《…》 ／ ### 1. 戰士覺醒：《…》(`awk_warrior`)
const HDR_P = /^##\s+一、序章：《(.+?)》/;
const HDR_E = /^###\s+結局\s+([AB])：《(.+?)》（`([a-z_]+)`）/;

function parseHeaderA(id, rest) {
  const parts = rest.split('｜').map((s) => s.trim());
  const u = { id, kind: 'quest', level: null, chapter: null, title: '', tier: null, act: null, rawHeader: rest };
  for (const p of parts) {
    let m;
    if ((m = /^Lv\.(\d+)(?:（(.+?)）)?/.exec(p))) {
      u.level = +m[1];
      if (m[2]) { const c = /Ch\.(\d+)/.exec(m[2]); if (c) u.chapter = +c[1]; else if (/序章/.test(m[2])) u.chapter = 0; }
    } else {
      u.title = p;
      if ((m = /第\s*(\d+)\s*幕/.exec(p))) u.act = +m[1];
      if ((m = /tier\s*(\d+)/.exec(p))) u.tier = +m[1];
      const t = /《(.+?)》/.exec(p); if (t) u.name = t[1];
      const k = /^(覺醒主線|專屬支線)\s*([0-9A-Z]*)/.exec(p); if (k) u.kind = k[1] === '覺醒主線' ? 'classMain' : 'classSide';
    }
  }
  const am = /_act(\d+)$/.exec(id); if (am) u.act = +am[1];
  if (u.act) u.kind = 'systemAct';
  return u;
}

const units = [];                       // 所有任務／劇本／覺醒／結局單元
let cur = null, curFile = '';
const pushUnit = (u, lineNo) => { u.source = `${curFile}:${lineNo}`; u.lines = []; u.choices = []; u.objective = null; u.rewardRaw = null; units.push(u); cur = u; return u; };

const jsonBlocks = [], tables = [];
const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.md')).sort();
for (const f of files) {
  curFile = f; cur = null;
  const lines = fs.readFileSync(path.join(SRC, f), 'utf8').split('\n');
  let inFence = false, fence = [], fenceStart = 0;
  lines.forEach((raw, i) => {
    const ln = i + 1;
    if (/^```/.test(raw)) {
      if (!inFence) { inFence = true; fence = []; fenceStart = ln; } else { inFence = false; jsonBlocks.push({ file: f, line: fenceStart, text: fence.join('\n') }); }
      return;
    }
    if (inFence) { fence.push(raw); return; }
    let m;
    if ((m = HDR_A.exec(raw))) { pushUnit(parseHeaderA(m[1], m[2]), ln); return; }
    if ((m = HDR_B.exec(raw))) {
      const u = pushUnit(parseHeaderA(m[1], m[3]), ln);
      if (m[2]) u.altIds = [m[2]];
      if (!u.act && !/^sys\d+_act\d+$/.test(u.id)) u.phase2 = true;
      return;
    }
    if ((m = HDR_P.exec(raw))) { pushUnit({ id: 'main_ch0_prologue', kind: 'prologue', level: 1, chapter: 0, title: m[1], name: m[1] }, ln); return; }
    if ((m = HDR_E.exec(raw))) { pushUnit({ id: m[3], kind: 'ending', level: null, chapter: 10, title: m[2], name: m[2], endingKey: m[1] }, ln); return; }
    if ((m = HDR_C.exec(raw))) {
      const awk = /覺醒/.test(m[1]);
      const lv = /Lv\.(\d+)/.exec(m[1]);
      pushUnit({ id: m[3] || `tmp_${ln}`, kind: awk ? 'awakening' : 'forcedScript', level: lv ? +lv[1] : (awk ? 8 : null), chapter: null, title: `${m[1]}：${m[2]}`, name: m[2] }, ln);
      return;
    }
    if (!cur) return;
    if ((m = IDLINE.exec(raw))) { cur.id = m[1]; if (m[2]) cur.trigger = clean(m[2]); return; }
    if ((m = OBJ.exec(raw))) { cur.objective = clean(m[1]); return; }
    if ((m = REW.exec(raw))) { cur.rewardRaw = clean(m[1]); return; }
    if ((m = CHOICE.exec(raw))) { cur.choices.push({ key: m[1], text: clean(m[2]), hover: clean(m[3]) }); return; }
    if ((m = DLG.exec(raw))) { const t = clean(m[3]); const sys = /^`/.test(t); cur.lines.push({ speaker: clean(m[2]), text: stripTicks(t), style: sys ? 'system' : undefined }); return; }
    if ((m = DLG_INLINE.exec(raw))) { const t = clean(m[2]).replace(/\s*→\s*升至\s*`tier\s*\d+`。?\s*$/, ''); cur.lines.push({ speaker: clean(m[1]), text: stripTicks(t) }); return; }
    if (/^\s*\|/.test(raw)) tables.push({ file: f, line: ln, cells: raw.split('|').slice(1, -1).map((s) => clean(s)) });
    if (/^\s*\*\s+\*\*(核心意象|結局獎勵)\*\*：/.test(raw)) { const mm = /\*\*(.+?)\*\*：\s*(.+)$/.exec(raw); cur[mm[1] === '核心意象' ? 'imagery' : 'rewardRaw'] = clean(mm[2]); }
  });
}

// 來源標題寫成 `a` / `b`：若 a 已在別處定義（Gemini 筆誤），此段只屬於 b；否則兩者共用同一段文案
for (const u of [...units]) if (u.altIds) {
  const dup = units.some((x) => x !== u && x.id === u.id);
  if (dup) {
    const real = u.altIds[0];
    warn(`來源筆誤：${u.id} 與 ${real} 併寫於同一標題，但 ${u.id} 已另有定義 → 此段只當作 ${real}`);
    u.id = real; delete u.altIds; continue;
  }
  for (const alt of u.altIds) { const c = { ...u, id: alt, altIds: undefined, sharedFrom: u.id }; c.lines = u.lines.map((l) => ({ ...l })); c.choices = u.choices.map((x) => ({ ...x })); units.push(c); }
  warn(`共用任務：${u.id} 與 ${u.altIds.join('、')} 使用同一段文案，需要改寫`);
}

// ---------- 系統（JSON 區塊）----------
const systems = {};
for (const b of jsonBlocks) {
  const t = b.text.trim();
  if (!t.startsWith('[')) continue;
  try {
    const arr = JSON.parse(t);
    for (const s of arr) { if (!s.systemId) continue; if (systems[s.systemId]) err(`系統重複定義：${s.systemId}（${b.file}:${b.line}）`); systems[s.systemId] = s; }
  } catch (e) { err(`JSON 區塊無法解析：${b.file}:${b.line}（${e.message}）`); }
}

// ---------- 開頭承接、交會事件 ----------
const chapterIntros = [], crossNodes = [];
for (const r of tables) {
  const c = r.cells;
  if (c.length === 3 && /^\*{0,2}Ch\.(\d+)\*{0,2}$/.test(c[0].replace(/\s/g, ''))) {
    chapterIntros.push({ chapter: +/Ch\.(\d+)/.exec(c[0])[1], summary: c[1], text: c[2] });
  } else if (c.length >= 6 && /^\d+$/.test(c[0]) && /^Ch\.\d+/.test(c[1])) {
    crossNodes.push({ n: +c[0], chapter: +/Ch\.(\d+)/.exec(c[1])[1], node: c[2], require: c[3].replace(/`/g, ''), text: c[4], reward: c[5], source: `${r.file}:${r.line}` });
  }
}

// ---------- 系統對照（story id → 引擎 id）----------
const SYSTEM_MAP = {
  'SYS-02': 'crit_core', 'SYS-04': 'enhance_guard', 'SYS-10': 'luck_thief', 'SYS-11': 'undead_furnace', 'SYS-14': 'auto_turret',
  'SYS-16': 'death_echo', 'SYS-17': 'offline_clock', 'SYS-18': 'script_preview', 'SYS-24': 'mirror_cast', 'SYS-27': 'last_stand_core',
  'SYS-05': 'stat_swap', 'SYS-09': 'relic_probe', 'SYS-13': 'spirit_clone', 'SYS-19': 'cooldown_rewind', 'SYS-23': 'blood_blade',
  'SYS-06': 'luck_stack', 'SYS-08': 'gold_forge', 'SYS-26': 'element_resonance', 'SYS-25': 'xp_bank',
};
const ENGINE_DONE = new Set(['crit_core', 'enhance_guard', 'luck_thief', 'undead_furnace', 'auto_turret', 'death_echo', 'offline_clock', 'mirror_cast', 'last_stand_core', 'stat_swap', 'relic_probe', 'spirit_clone', 'cooldown_rewind', 'blood_blade', 'luck_stack', 'gold_forge', 'element_resonance', 'xp_bank']);
const EASY = new Set(['SYS-05', 'SYS-09', 'SYS-13', 'SYS-19', 'SYS-23']);
const HARD = new Set(['SYS-07', 'SYS-12', 'SYS-15', 'SYS-22', 'SYS-28', 'SYS-30']);

// ---------- 目標分類 ----------
const OBJ_RULES = [
  ['crit', /暴擊/], ['elite', /精英/], ['boss', /首領|Boss|守護者|錨守|指揮官|執政官|統帥/], ['kill', /擊殺|擊敗|殺/],
  ['enhance', /強化/], ['steal', /竊取|順走|偷/], ['offline', /離線|掛機/], ['scriptChoice', /劇本|交會|抉擇/],
  ['collectItem', /收集|讀取|取得|拾取|修復|護送/], ['timed', /\d+\s*秒內|限時/], ['minion', /暗影隨從|亡靈|骷髏|召喚/], ['turret', /砲台/],
  ['mirror', /鏡像/], ['shield', /瀕死|護盾/], ['lowHp', /低血量|血量低於/], ['noDeath', /無死亡|不死亡/], ['skillUse', /技能/],
  ['echo', /回溯|殘響/], ['clear', /清怪|波/], ['equip', /裝備|穿戴|身穿/],
];
const classifyObjective = (t) => {
  const tags = [];
  for (const [k, re] of OBJ_RULES) if (re.test(t)) tags.push(k);
  const chap = /Ch\.(\d+)(?:[–\-~](\d+))?/.exec(t);
  const items = [...t.matchAll(/「(.+?)」/g)].map((m) => m[1]);
  const compound = /並|或|，/.test(t);
  return { tags, chapter: chap ? [+chap[1], chap[2] ? +chap[2] : +chap[1]] : null, items, compound };
};

// ---------- 獎勵分類 ----------
const REWARD_RULES = [
  [/保護石/, 'protectStones'], [/強化石/, 'dust'], [/金幣袋/, 'gold'], [/魂晶/, 'crystals'], [/熟練度|熟練度點數|印記/, 'mastery'],
  [/技能點/, 'skillPoints'], [/稱號|頭像框/, 'title'], [/藥水|血清|秘藥|靈藥/, 'potion'], [/素材箱|自選/, 'lootBox'],
  [/勳章/, 'medal'], [/卷軸|羅盤|鑰匙|密鑰/, 'utility'], [/長劍|獵弓|法杖|枯木杖|招魂杖|武器/, 'startWeapon'],
];
const classifyReward = (raw) => {
  if (!raw) return [];
  return raw.split(/[、，]/).map((x) => x.trim()).filter(Boolean).map((tok) => {
    const n = /[×+＋]\s*([\d,]+)/.exec(tok);
    const hit = REWARD_RULES.find(([re]) => re.test(tok));
    return { raw: tok.replace(/[。.；;，,\s]+$/, ""), kind: hit ? hit[1] : 'questItem', n: n ? +n[1].replace(/,/g, '') : null };
  });
};

// ---------- 檢查與整理 ----------
const ids = new Map();
for (const u of units) {
  if (/^tmp_/.test(u.id)) err(`缺少 ID：${u.source}（${u.title}）`);
  if (ids.has(u.id)) err(`ID 重複：${u.id}（${ids.get(u.id)}、${u.source}）`); else ids.set(u.id, u.source);
  if (!u.lines.length) warn(`沒有解析到對白：${u.id}（${u.source}）`);
  if (u.objective) u.objectiveInfo = classifyObjective(u.objective);
  u.rewards = classifyReward(u.rewardRaw);
}

const PLACEHOLDERS = new Set(['playerName', 'systemName', 'className', 'target', 'count', 'tier', 'unlocked', 'totalBonus']);
const phSeen = new Map();
const scanPH = (text, where) => { for (const m of String(text).matchAll(/\{(\w+)\}/g)) { phSeen.set(m[1], (phSeen.get(m[1]) || 0) + 1); if (!PLACEHOLDERS.has(m[1])) warn(`未知佔位符 {${m[1]}}：${where}`); } };
for (const u of units) { u.lines.forEach((l) => scanPH(l.text, u.id)); u.choices.forEach((c) => scanPH(c.text, u.id)); }
for (const s of Object.values(systems)) { scanPH(s.intro || '', s.systemId); (s.bountyTemplates || []).forEach((b) => { scanPH(b.title + b.desc, s.systemId); }); }

// 系統弧：每系統 8 幕、tier 2..9、等級遞增、章節與等級表一致
const ACT_LV = [1, 12, 25, 38, 50, 65, 80, 95], ACT_CH = [0, 1, 2, 4, 5, 7, 8, 10];
const acts = units.filter((u) => u.kind === 'systemAct');
const bySys = {};
for (const a of acts) { const m = /^sys(\d+)_act(\d+)$/.exec(a.id); if (!m) { err(`系統幕 ID 格式不符：${a.id}`); continue; } a.systemId = `SYS-${m[1].padStart(2, '0')}`; (bySys[a.systemId] ||= []).push(a); }
for (const [sid, list] of Object.entries(bySys)) {
  list.sort((a, b) => a.act - b.act);
  if (list.length !== 8) err(`${sid} 只有 ${list.length} 幕（應為 8）`);
  list.forEach((a, i) => {
    if (a.act !== i + 1) err(`${sid} 幕編號不連續：${a.id}`);
    if (a.level !== ACT_LV[i]) warn(`${a.id} 等級 ${a.level}，與表定 ${ACT_LV[i]} 不符`);
    if ((a.chapter ?? -1) !== ACT_CH[i]) warn(`${a.id} 章節 ${a.chapter}，與表定 ${ACT_CH[i]} 不符`);
    if (a.tier !== i + 2) err(`${a.id} 升至 tier ${a.tier}，應為 ${i + 2}`);
  });
}
const sysIds = Object.keys(systems).sort();
if (sysIds.length !== 30) err(`系統簡介數量 ${sysIds.length}（應為 30）`);
for (const sid of sysIds) if (!bySys[sid]) err(`${sid} 沒有升階線`);
for (const sid of Object.keys(bySys)) if (!systems[sid]) err(`${sid} 有升階線但沒有系統簡介`);

// 職業線：每職 15 任務、等級遞增
const arcs = units.filter((u) => u.kind === 'classMain' || u.kind === 'classSide');
const byClass = {};
for (const a of arcs) { const m = /^([a-z]+)_c(\d+)$/.exec(a.id); if (!m) { err(`職業任務 ID 格式不符：${a.id}`); continue; } a.classId = m[1]; a.seq = +m[2]; (byClass[m[1]] ||= []).push(a); }
for (const [c, list] of Object.entries(byClass)) {
  list.sort((a, b) => a.seq - b.seq);
  if (list.length !== 15) err(`職業 ${c} 有 ${list.length} 個任務（應為 15）`);
  list.forEach((a, i) => { if (a.seq !== i + 1) err(`職業 ${c} 序號不連續：${a.id}`); if (i && a.level < list[i - 1].level) err(`${a.id} 等級倒退`); });
}

// 對白長度
for (const u of units) {
  if (u.lines.length > 10) warn(`對白過長（${u.lines.length} 句）：${u.id}`);
  u.lines.forEach((l, i) => { if (l.text.length > 160) warn(`單句超過 160 字（${l.text.length}）：${u.id} 第 ${i + 1} 句`); });
}

// 系統委託模板：類型彙整
const bountyTypes = {};
for (const s of Object.values(systems)) for (const b of s.bountyTemplates || []) { (bountyTypes[b.type] ||= []).push(s.systemId); if (!b.rewardPool?.length) warn(`委託模板沒有獎勵池：${s.systemId}/${b.type}`); }

// ---------- 輸出整理 ----------
const objTagCount = {}, rewardKindCount = {}, unmappedRewards = {}, itemNames = {};
for (const u of units) {
  for (const t of u.objectiveInfo?.tags || []) objTagCount[t] = (objTagCount[t] || 0) + 1;
  for (const it of u.objectiveInfo?.items || []) itemNames[it] = (itemNames[it] || 0) + 1;
  for (const r of u.rewards) { rewardKindCount[r.kind] = (rewardKindCount[r.kind] || 0) + 1; if (r.kind === 'questItem') unmappedRewards[r.raw] = (unmappedRewards[r.raw] || 0) + 1; }
}
for (const s of Object.values(systems)) for (const b of s.bountyTemplates || []) for (const x of b.rewardPool || []) { const hit = REWARD_RULES.find(([re]) => re.test(x)); const k = hit ? hit[1] : 'questItem'; rewardKindCount[k] = (rewardKindCount[k] || 0) + 1; if (k === 'questItem') unmappedRewards[x] = (unmappedRewards[x] || 0) + 1; }

const phase2Classes = new Set(['necro', 'assassin', 'paladin']);
const group = (pred) => units.filter(pred);
const strip = (u) => { const { rewardRaw, source, ...rest } = u; return { ...rest, rewardRaw, source }; };
const data = {
  opening: { prologue: group((u) => u.kind === 'prologue').map(strip), forcedScripts: group((u) => u.kind === 'forcedScript').map(strip), awakenings: group((u) => u.kind === 'awakening').map(strip), chapterIntros },
  systems: sysIds.map((sid) => ({ ...systems[sid], engineId: SYSTEM_MAP[sid] || null, engineDone: ENGINE_DONE.has(SYSTEM_MAP[sid]), difficulty: SYSTEM_MAP[sid] ? 'mapped' : EASY.has(sid) ? 'S' : HARD.has(sid) ? 'L' : 'M' })),
  systemActs: acts.map(strip),
  classArcs: arcs.filter((a) => !phase2Classes.has(a.classId)).map(strip),
  crossNodes,
  phase2: { classArcs: arcs.filter((a) => phase2Classes.has(a.classId)).map(strip), endings: group((u) => u.kind === 'ending').map(strip) },
};

const stats = {
  units: units.length, prologue: data.opening.prologue.length, forced: data.opening.forcedScripts.length, awakenings: data.opening.awakenings.length, chapterIntros: chapterIntros.length,
  systems: sysIds.length, acts: acts.length, classArcsP0: data.classArcs.length, classArcsPhase2: data.phase2.classArcs.length, crossNodes: crossNodes.length, endings: data.phase2.endings.length,
  dialogueLines: units.reduce((n, u) => n + u.lines.length, 0), errors: errors.length, warns: warns.length,
};
if (data.opening.forcedScripts.length !== 3) err(`強制劇本應為 3 個，實際 ${data.opening.forcedScripts.length}`);
if (data.opening.awakenings.length !== 3) err(`覺醒儀式應為 3 個，實際 ${data.opening.awakenings.length}`);
if (chapterIntros.length !== 10) err(`章節開頭承接應為 10 段，實際 ${chapterIntros.length}`);
if (crossNodes.length !== 30) warn(`交會事件應為 30 處，實際 ${crossNodes.length}`);
if (data.phase2.endings.length !== 2) err(`結局應為 2 個，實際 ${data.phase2.endings.length}`);
stats.errors = errors.length; stats.warns = warns.length;

const top = (o, n = 40) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
const report = [
  '# 穿越重構・Gemini 文案匯入檢查報告（自動產生）',
  '',
  '產生者：`node tools/story/import_gemini.mjs`；來源：`docs/story-source/gemini-w1-w5/`。請勿手改，重跑即可更新。',
  '',
  '## 1. 數量', '', '| 項目 | 數量 |', '|---|---|',
  ...Object.entries({ 序章: stats.prologue, 強制劇本: stats.forced, 覺醒儀式: stats.awakenings, 章節開頭承接: stats.chapterIntros, 系統簡介: stats.systems, 系統升階幕: stats.acts, '職業任務（戰遊法）': stats.classArcsP0, '職業任務（第二期三職）': stats.classArcsPhase2, 交會事件: stats.crossNodes, 結局: stats.endings, 對白句數: stats.dialogueLines }).map(([k, v]) => `| ${k} | ${v} |`),
  '', `## 2. 結果：錯誤 ${errors.length}、警告 ${warns.length}`, '',
  errors.length ? ['### 錯誤', ...errors.map((e) => `- ${e}`)].join('\n') : '沒有錯誤。', '',
  warns.length ? ['### 警告', ...warns.slice(0, 80).map((e) => `- ${e}`), warns.length > 80 ? `- …另有 ${warns.length - 80} 項` : ''].join('\n') : '沒有警告。', '',
  '## 3. 系統對照與實作狀態', '', '| 劇情 ID | 名稱 | 引擎 ID | 程式狀態 | 難度 |', '|---|---|---|---|---|',
  ...data.systems.map((s) => `| ${s.systemId} | ${s.name} | ${s.engineId || '—'} | ${s.engineId ? (s.engineDone ? '已完成' : '尚未實作') : '尚未實作'} | ${s.difficulty === 'mapped' ? '—' : s.difficulty} |`),
  '', '## 4. 委託模板類型（`systemBounty.type`）', '', '| 類型 | 系統 |', '|---|---|',
  ...top(Object.fromEntries(Object.entries(bountyTypes).map(([k, v]) => [k, v.length])), 80).map(([k]) => `| \`${k}\` | ${[...new Set(bountyTypes[k])].join('、')} |`),
  '', '## 5. 任務目標分類（一條目標可有多個標籤）', '', '| 標籤 | 次數 |', '|---|---|', ...top(objTagCount).map(([k, v]) => `| ${k} | ${v} |`),
  '', `需要特定道具的目標（任務道具名稱，共 ${Object.keys(itemNames).length} 種）：${top(itemNames, 60).map(([k]) => `「${k}」`).join('、')}`,
  '', '## 6. 獎勵分類', '', '| 類別 | 次數 |', '|---|---|', ...top(rewardKindCount).map(([k, v]) => `| ${k} | ${v} |`),
  '', `未對應的獎勵（劇情道具，共 ${Object.keys(unmappedRewards).length} 種；預設只顯示不進背包）：`, '', top(unmappedRewards, 120).map(([k, v]) => `${k}${v > 1 ? `×${v}` : ''}`).join('、'),
  '', '## 7. 佔位符使用', '', top(Object.fromEntries(phSeen)).map(([k, v]) => `\`{${k}}\` ${v} 次`).join('、'), '',
].join('\n');

console.log(JSON.stringify(stats));
for (const e of errors) console.log('錯誤：' + e);
if (!CHECK) {
  fs.mkdirSync(OUT, { recursive: true });
  // 僅輸出 .js 模組作為單一事實來源（瀏覽器與 Node ESM 共用）
  const w = (n, o) => {
    const txt = JSON.stringify(o, null, 1);
    fs.writeFileSync(path.join(OUT, n), `// 由 tools/story/import_gemini.mjs 自動產生，請勿手改\nexport default ${txt};\n`);
  };
  w('opening.js', data.opening); w('systems.js', data.systems); w('systemActs.js', data.systemActs); w('classArcs.js', data.classArcs); w('crossNodes.js', data.crossNodes); w('phase2.js', data.phase2);
  fs.writeFileSync(path.join(root, 'docs/isekai-story-lint.md'), report);
}
process.exit(errors.length ? 1 : 0);
