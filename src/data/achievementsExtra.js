// V340 階段 6.6：成就擴充（由數列產生）。與 achievements.js 的原 41 項合計超過 200 項。
// 每個數列：分類、門檻、名稱、描述、取值函式、稱號（索引 → 稱號名）。獎勵依索引遞增。

const ps = (s) => s.playStats || {};
const dr = (s) => ps(s).drops || {};

function distinctMythics(s) {
  const ids = new Set();
  const add = (it) => { if (it && it.mythicId) ids.add(it.mythicId); };
  Object.values(s.equipment || {}).forEach(add);
  (s.inventory || []).forEach(add);
  (s.vaultItems || []).forEach(add);
  for (const id of Object.keys((s.playStats && s.playStats.codex && s.playStats.codex.mythic) || {})) ids.add(id);
  return ids.size;
}
function perfectMythics(s) {
  const ids = new Set();
  const chk = (it) => { if (it && it.mythicId && (it.perfection || 1) >= 3) ids.add(it.mythicId); };
  Object.values(s.equipment || {}).forEach(chk);
  (s.inventory || []).forEach(chk);
  (s.vaultItems || []).forEach(chk);
  return ids.size;
}
function maxSkillLv(s) { let m = 0; for (const v of Object.values(s.skillTree || {})) if (Number.isFinite(v)) m = Math.max(m, v); return m; }
function skillsAt(s, lv) { let n = 0; for (const v of Object.values(s.skillTree || {})) if (Number.isFinite(v) && v >= lv) n++; return n; }
function runesEquipped(s) { let n = 0; for (const m of Object.values((s.runes && s.runes.equipped) || {})) n += Object.keys(m || {}).length; return n; }
function maxEnh(s) {
  let mx = 0;
  for (const it of Object.values(s.equipment || {})) if (it) mx = Math.max(mx, it.upgradeLevel || 0);
  for (const it of (s.inventory || [])) if (it) mx = Math.max(mx, it.upgradeLevel || 0);
  return mx;
}
function maxPetEnh(s) { let mx = 0; for (const p of (s.pets || [])) if (p) mx = Math.max(mx, p.upgradeLevel || 0); return mx; }

const fmt = (n) => (n >= 1e12 ? `${n / 1e12} 兆` : n >= 1e8 ? `${n / 1e8} 億` : n >= 1e4 ? `${n / 1e4} 萬` : n.toLocaleString('en-US'));

// reward(i, n)：第 i 個門檻（共 n 個）的獎勵；越後面越豐厚
function reward(i, n, titleName) {
  const k = n <= 1 ? 1 : i / (n - 1);                   // 0..1
  const r = { crystals: Math.max(1, Math.round(2 * Math.pow(1.5, i * (12 / Math.max(6, n))))) };
  r.dust = Math.round(60 * Math.pow(1.45, i * (10 / Math.max(6, n))));
  if (i % 2 === 1) r.protectStones = 1 + Math.floor(k * 8);
  if (i % 3 === 2) r.petEssence = Math.round(30 + k * 400);
  if (titleName) r.title = titleName;
  return r;
}

import { codexPct } from '../logic/codex.js?v=400';

// 每個數列：{ cat, key, goals, names, desc(goal), val, titles: {索引: 稱號} }
const SERIES = [
  { cat: '狩獵征途', key: 'kills', goals: [10000, 25000, 50000, 100000, 250000, 500000, 1000000],
    names: ['萬魔斬', '血洗深淵', '五萬屠殺', '十萬獵殺', '修羅戰場', '屍山血海', '百萬斬魔'], desc: (g) => `累計擊殺 ${fmt(g)} 隻怪物`, val: (s) => s.kills || 0, titles: { 3: '十萬斬', 6: '百萬屠夫' } },
  { cat: '狩獵征途', key: 'boss', goals: [50, 100, 250, 500, 1000, 2500, 5000],
    names: ['首領獵手', '百首領', '弒君者', '王者終結', '千王之敵', '深淵弒神', '萬王之王'], desc: (g) => `累計擊破 ${fmt(g)} 隻首領`, val: (s) => (s.bountyProgress && s.bountyProgress.bossKills) || 0, titles: { 4: '千首領斬', 6: '弒王無雙' } },
  { cat: '財富經驗', key: 'gold', goals: [1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12],
    names: ['小有積蓄', '百萬富翁', '千萬富豪', '億萬金主', '十億財閥', '百億巨賈', '千億帝國', '兆元深淵'], desc: (g) => `帳號累計獲得 ${fmt(g)} 金幣`, val: (s) => ps(s).totalGold || 0, titles: { 3: '億萬金主', 7: '深淵財神' } },
  { cat: '財富經驗', key: 'exp', goals: [1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12],
    names: ['初窺門徑', '經驗豐富', '身經百戰', '飽經風霜', '歷練無數', '閱歷如海', '智慧結晶', '萬象歸一'], desc: (g) => `帳號累計獲得 ${fmt(g)} 經驗值`, val: (s) => ps(s).totalExp || 0, titles: { 4: '歷練者', 7: '萬象通曉' } },
  { cat: '時光里程碑', key: 'time', goals: [1, 2, 5, 10, 25, 50, 100, 200, 300, 500, 750, 1000],
    names: ['初來乍到', '漸入佳境', '沉迷深淵', '十時征途', '二十五時', '半百時辰', '百時修行', '兩百時苦行', '三百時堅持', '五百時傳奇', '七百五十時', '千時深淵'], desc: (g) => `累計遊玩 ${g} 小時`, val: (s) => Math.floor((ps(s).playMs || 0) / 3600000), titles: { 3: '深淵常客', 6: '百時行者', 9: '五百時傳奇', 11: '千時深淵人' } },
  { cat: '等級里程碑', key: 'level', goals: [10, 25, 50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300],
    names: ['新手上路', '小有所成', '半百英雄', '七五戰士', '百級英雄', '超越極限', '百五十級', '一七五級', '雙百巨擘', '二二五級', '二五〇級', '登峰在望', '滿級傳說'], desc: (g) => `角色等級達 Lv.${g}`, val: (s) => s.level || 1, titles: { 4: '百級英雄', 8: '雙百巨擘', 12: '三百傳說' } },
  { cat: '神裝鍛造', key: 'enh', goals: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    names: ['突破初階', '突破二階', '突破三階', '突破四階', '半程突破', '突破六階', '突破七階', '突破八階', '臨界邊緣', '登峰造極'], desc: (g) => `任意裝備強化達 +${g}`, val: maxEnh, titles: { 4: '突破鍛造師', 9: '登峰鍛神' } },
  { cat: '神裝鍛造', key: 'enhpet', goals: [15, 20], names: ['靈獸昇華', '靈獸登峰'], desc: (g) => `任意寵物強化達 +${g}`, val: maxPetEnh, titles: { 1: '靈獸登峰者' } },
  { cat: '神話收藏', key: 'mythic_owned', goals: [1, 3, 5, 10, 15, 20, 25, 32],
    names: ['神話初見', '神話三件', '神話五件', '神話十件', '神話十五件', '神話廿件', '神話廿五件', '神話全集'], desc: (g) => `擁有（或曾擁有）${g} 種不同的神話暗金`, val: distinctMythics, titles: { 3: '神話收藏家', 7: '神話全集主' } },
  { cat: '神話收藏', key: 'mythic_perfect', goals: [1, 3, 5, 10],
    names: ['完美神話', '三神完美', '五神完美', '十神完美'], desc: (g) => `${g} 種神話暗金達完美度 3`, val: perfectMythics, titles: { 3: '完美主義者' } },
  { cat: '神話收藏', key: 'mythic_drop', goals: [1, 3, 5, 10, 25, 50, 100],
    names: ['降臨', '三度降臨', '五度降臨', '十度降臨', '神話洪流', '神話之雨', '神話百降'], desc: (g) => `累計獲得 ${g} 件神話暗金（含重複）`, val: (s) => ps(s).mythicTotal || 0, titles: { 4: '神話追夢人', 6: '神話宿命' } },
  { cat: '神話收藏', key: 'perfect_aff', goals: [10, 50, 100, 250, 500, 1000],
    names: ['完美初現', '完美五十', '完美百條', '完美二百五', '完美五百', '完美千條'], desc: (g) => `累計撿到 ${g} 條「完美」詞綴`, val: (s) => ps(s).perfectAffixes || 0, titles: { 5: '完美追求者' } },
  { cat: '神話收藏', key: 'leg_drop', goals: [1, 10, 50, 100, 250, 500, 1000],
    names: ['金光初現', '十道金光', '五十件傳奇', '百件傳奇', '傳奇二百五', '傳奇五百', '傳奇千件'], desc: (g) => `累計撿到 ${g} 件傳奇裝備`, val: (s) => dr(s).legendary || 0, titles: { 4: '傳奇獵人' } },
  { cat: '神話收藏', key: 'set_drop', goals: [1, 10, 50, 100, 250, 500],
    names: ['翠光初現', '十套翠綠', '五十件套裝', '百件套裝', '套裝二百五', '套裝五百'], desc: (g) => `累計撿到 ${g} 件套裝裝備`, val: (s) => dr(s).set || 0, titles: { 3: '套裝收集者' } },
  { cat: '深淵輪迴', key: 'rb', goals: [2, 3, 15, 20, 35, 75, 150, 200],
    names: ['二度輪迴', '三度輪迴', '十五度輪迴', '二十度輪迴', '三十五度輪迴', '七十五度輪迴', '百五十度輪迴', '二百度輪迴'], desc: (g) => `完成 ${g} 次深淵輪迴`, val: (s) => s.rebirthCount || 0, titles: { 3: '二十輪迴者', 7: '輪迴之主' } },
  { cat: '深淵階級', key: 'tier', goals: [2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15],
    names: ['二重深淵', '三重深淵', '五重深淵', '六重深淵', '七重深淵', '九重深淵', '十重深淵', '十一重深淵', '十三重深淵', '十四重深淵', '十五重深淵'], desc: (g) => `解鎖深淵階級 T${g}`, val: (s) => s.abyssTierMax || 0, titles: { 4: '七重行者', 10: '近淵之人' } },
  { cat: '技能精通', key: 'skill_max', goals: [5, 10, 15, 20],
    names: ['技藝漸熟', '技藝精湛', '技藝爐火純青', '技藝大成'], desc: (g) => `任一技能達 Lv.${g}`, val: maxSkillLv, titles: { 3: '技藝大師' } },
  { cat: '技能精通', key: 'skill_n20', goals: [1, 3, 6, 12],
    names: ['一技登頂', '三技登頂', '六技登頂', '全面登頂'], desc: (g) => `${g} 個技能（節點）達 Lv.${g >= 1 ? 20 : 20}`, val: (s) => skillsAt(s, 20), titles: { 3: '全能宗師' } },
  { cat: '技能精通', key: 'rune_eq', goals: [1, 3, 6],
    names: ['符文入門', '符文三刻', '符文六刻'], desc: (g) => `同時裝備 ${g} 個符文`, val: runesEquipped, titles: {} },
  { cat: '秘境遠征', key: 'stage', goals: [20, 40, 50, 70, 80, 90],
    names: ['二十關', '四十關', '半程百關', '七十關', '八十關', '九十關'], desc: (g) => `通關至第 ${g} 關`, val: (s) => s.maxStageReached || 1, titles: { 2: '半程英雄' } },
  { cat: '秘境遠征', key: 'tower', goals: [10, 20, 25, 30, 40, 50, 75, 100],
    names: ['十層登塔', '二十層登塔', '二十五層', '三十層', '四十層', '五十層', '七十五層', '百層登頂'], desc: (g) => `無盡深淵塔突破第 ${g} 層`, val: (s) => s.maxTowerFloor || 0, titles: { 5: '塔頂在望', 7: '百層登頂者' } },
  { cat: '秘境遠征', key: 'clears', goals: [100, 500, 1000, 5000, 10000, 50000],
    names: ['百關', '五百關', '千關', '五千關', '萬關', '五萬關'], desc: (g) => `帳號累計通關 ${fmt(g)} 個關卡`, val: (s) => ps(s).stageClears || 0, titles: { 4: '萬關闖將' } },
  { cat: '工匠日常', key: 'tries', goals: [10, 100, 500, 1000, 5000, 10000],
    names: ['鍛造學徒', '百錘', '五百錘', '千錘百鍊', '五千錘', '萬錘'], desc: (g) => `累計強化嘗試 ${fmt(g)} 次`, val: (s) => ps(s).enhanceTries || 0, titles: { 5: '萬錘匠' } },
  { cat: '工匠日常', key: 'salv', goals: [100, 1000, 5000, 10000, 50000],
    names: ['拾荒者', '千件分解', '五千件分解', '萬件分解', '回收大亨'], desc: (g) => `累計分解 ${fmt(g)} 件裝備`, val: (s) => ps(s).salvaged || 0, titles: { 4: '回收大亨' } },
  { cat: '每日任務', key: 'quests', goals: [1, 10, 50, 100, 250, 500],
    names: ['完成首項', '十項達人', '五十項', '百項勤勞', '二百五十項', '五百項'], desc: (g) => `累計領取 ${g} 項每日／每週任務`, val: (s) => ps(s).questsClaimed || 0, titles: { 3: '勤勞冒險者' } },
  { cat: '每日任務', key: 'full', goals: [1, 7, 30, 100],
    names: ['全勤一日', '全勤一週', '全勤一月', '全勤百日'], desc: (g) => `累計 ${g} 次領取每日全勤獎勵`, val: (s) => ps(s).dailyFull || 0, titles: { 2: '月月不缺', 3: '百日不輟' } },
  // V360 每日簽到：累計領取次數與歷史最長連續天數
  { cat: '每日簽到', key: 'login_total', goals: [1, 7, 30, 100, 365],
    names: ['初次簽到', '七日同行', '三十日相伴', '百日相守', '歲月守望'], desc: (g) => `累計簽到 ${g} 天`, val: (s) => (ps(s).login && ps(s).login.total) || 0, titles: { 3: '百日相守者', 4: '歲月守望者' } },
  { cat: '每日簽到', key: 'login_streak', goals: [7, 30, 100, 365],
    names: ['連簽七日', '連簽三十日', '連簽百日', '連簽一年'], desc: (g) => `連續簽到 ${g} 天（歷史最長）`, val: (s) => (ps(s).login && ps(s).login.best) || 0, titles: { 1: '月月簽到', 2: '風雨無阻', 3: '年年如一' } },
  // V342 圖鑑：每本 25／50／75／100%，滿冊有稱號（val = 完成百分比）
  { cat: '圖鑑收藏', key: 'cdx_monster', goals: [25, 50, 75, 100], names: ['怪物初識', '怪物通曉', '怪物專家', '怪物博士'], desc: (g) => `怪物圖鑑完成 ${g}%`, val: (s) => codexPct(s, 'monster'), titles: { 3: '怪物博士' } },
  { cat: '圖鑑收藏', key: 'cdx_gear', goals: [25, 50, 75, 100], names: ['裝備初識', '裝備通曉', '裝備專家', '鑑寶宗師'], desc: (g) => `裝備圖鑑完成 ${g}%`, val: (s) => codexPct(s, 'gear'), titles: { 3: '鑑寶宗師' } },
  { cat: '圖鑑收藏', key: 'cdx_mythic', goals: [25, 50, 75, 100], names: ['神話初識', '神話通曉', '神話專家', '神話鑑賞家'], desc: (g) => `神話圖鑑完成 ${g}%`, val: (s) => codexPct(s, 'mythic'), titles: { 3: '神話鑑賞家' } },
  { cat: '圖鑑收藏', key: 'cdx_pet', goals: [25, 50, 75, 100], names: ['靈獸初識', '靈獸通曉', '靈獸專家', '靈獸圖鑑王'], desc: (g) => `寵物圖鑑完成 ${g}%`, val: (s) => codexPct(s, 'pet'), titles: { 3: '靈獸圖鑑王' } },
  { cat: '圖鑑收藏', key: 'cdx_rune', goals: [25, 50, 75, 100], names: ['符文初識', '符文通曉', '符文專家', '符文賢者'], desc: (g) => `符文圖鑑完成 ${g}%`, val: (s) => codexPct(s, 'rune'), titles: { 3: '符文賢者' } },
  { cat: '極限挑戰', key: 'weekly', goals: [1, 5, 20, 50], names: ['週王初勝', '週王五勝', '週王二十勝', '週王五十勝'], desc: (g) => `累計擊敗週首領 ${g} 次`, val: (s) => ps(s).weeklyClears || 0, titles: { 1: '週王討伐者', 3: '週王剋星' } },
  { cat: '極限挑戰', key: 'chal', goals: [1, 3, 5], names: ['試煉初通', '試煉三通', '試煉全通'], desc: (g) => `通關 ${g} 種限時挑戰`, val: (s) => Object.keys((ps(s).challenges && ps(s).challenges.cleared) || {}).length, titles: { 2: '試煉大師' } },
  { cat: '極限挑戰', key: 'dummy', goals: [1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10],
    names: ['木樁初擊', '十萬傷害', '百萬傷害', '千萬傷害', '億級傷害', '十億傷害', '百億傷害'], desc: (g) => `木樁測試最高每秒傷害達 ${fmt(g)}`, val: (s) => s.bestDummyDps || 0, titles: { 4: '億級輸出', 6: '百億輸出' } },
];

export function buildExtraAchievements() {
  const out = [];
  for (const sr of SERIES) {
    const n = sr.goals.length;
    sr.goals.forEach((goal, i) => {
      out.push({
        id: `x_${sr.key}_${i}`, cat: sr.cat, name: sr.names[i] || `${sr.key} ${i + 1}`, desc: sr.desc(goal), goal,
        val: sr.val, reward: reward(i, n, sr.titles && sr.titles[i]),
      });
    });
  }
  return out;
}
