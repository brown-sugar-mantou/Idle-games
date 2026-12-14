import {createWaveSquad, calcLevelGapExpMult } from '../data/monsters.js?v=399';
import { generateLoot } from './lootGen.js?v=399';
import { ensureDropFilter, defaultDropFilter } from './lootRules.js?v=399';
import { sanitizeGrowth } from './growth.js?v=399';
import { sanitizeQuests } from './quests.js?v=399';
import { sanitizeLogin } from './loginReward.js?v=399';
import { sanitizeGuide } from './guide.js?v=399';
import { sanitizeRecords } from './leaderboard.js?v=399';
import { sanitizeDeath } from './deathLogic.js?v=399';
import { sanitizeStory } from './story.js?v=399';
import { sanitizeManual } from './bossPhases.js?v=399';
import { sanitizeCodex } from './codex.js?v=399';
import { sanitizeInstanceStats } from './instances.js?v=399';
import { BALANCE } from '../data/balance.js?v=399';
import { sysEmit } from '../systems/runtime.js?v=399';
import { ensureRunes } from './runeSystem.js?v=399';
import { localSaveKey } from './saveSlot.js?v=399';


// v329: 存檔結構版本。每次改存檔欄位時 +1，並在 MIGRATIONS 末端加一個「從舊版升到新版」的函式。
// 讀檔（本機、雲端、匯入）一律先經過 migrateSave，舊檔會自動補欄位與換算。
export const SAVE_VERSION = 3;

// V381 E3：讀到比本程式新的存檔版本（舊分頁／舊快取讀到新版雲端檔）時，整個工作階段進入「存檔唯讀」：
// 本機與雲端都不寫入，避免舊客戶端把 v3+ 存檔用舊欄位覆蓋回去；並提示使用者重新整理更新。
let _saveReadOnlyVersion = 0;
export function isSaveReadOnly() { return _saveReadOnlyVersion > 0; }
export function getSaveReadOnlyVersion() { return _saveReadOnlyVersion; }
export function markSaveTooNew(v) {
  if (_saveReadOnlyVersion) return;
  _saveReadOnlyVersion = Number(v) || (SAVE_VERSION + 1);
  try {
    if (typeof document === 'undefined' || document.getElementById('save-readonly-banner')) return;
    const b = document.createElement('div');
    b.id = 'save-readonly-banner';
    b.setAttribute('role', 'alert');
    b.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;background:#7f1d1d;color:#fff;padding:10px 14px;font:14px/1.5 sans-serif;text-align:center;';
    b.textContent = '這份存檔來自較新的遊戲版本，目前為唯讀模式（不會儲存進度）。請按 Ctrl+F5 重新整理，更新到最新版本後再繼續。';
    document.body.appendChild(b);
  } catch { /* 無 DOM（Node 測試）時略過 */ }
}
export function resetSaveReadOnlyForTest() { _saveReadOnlyVersion = 0; }

const DROP_RARITIES = ['common', 'magic', 'rare', 'legendary', 'set', 'mythic', 'pet'];

// v329: 帳號層級遊玩統計（不隨英雄切換；供成長回饋面板、保底與平衡校準使用）
export function createPlayStats() {
  const drops = {};
  for (const r of DROP_RARITIES) drops[r] = 0;
  return { firstPlayedAt: Date.now(), playMs: 0, offlineMs: 0, deaths: 0, bossKills: 0, bossesSinceMythic: 0, totalGold: 0, totalExp: 0, drops, mythicPity: 0, mythicTotal: 0, mythicGaps: [], gearDrops: 0, perfectAffixes: 0, perfectGear: 0, kills: 0, stageClears: 0, enhanceTries: 0, salvaged: 0, questsClaimed: 0, dailyFull: 0, growth: sanitizeGrowth(null), quests: sanitizeQuests(null), login: sanitizeLogin(null), guide: sanitizeGuide(null), records: sanitizeRecords(null), death: sanitizeDeath(null),
    story: sanitizeStory(null), manual: sanitizeManual(null), codex: sanitizeCodex(null), unlocks: {}, weeklyClears: 0, challengeClears: 0, ...sanitizeInstanceStats(null) };
}

export function sanitizePlayStats(ps) {
  const base = createPlayStats();
  const src = (ps && typeof ps === 'object') ? ps : {};
  const num = (v, d) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : d; };
  const out = { ...base };
  out.firstPlayedAt = num(src.firstPlayedAt, base.firstPlayedAt) || base.firstPlayedAt;
  for (const k of ['playMs', 'offlineMs', 'deaths', 'bossKills', 'bossesSinceMythic', 'totalGold', 'totalExp', 'mythicPity', 'mythicTotal', 'gearDrops', 'perfectAffixes', 'perfectGear', 'kills', 'stageClears', 'enhanceTries', 'salvaged', 'questsClaimed', 'dailyFull', 'weeklyClears', 'challengeClears']) out[k] = num(src[k], 0);
  out.growth = sanitizeGrowth(src.growth);
  out.quests = sanitizeQuests(src.quests);
  out.login = sanitizeLogin(src.login);
  out.guide = sanitizeGuide(src.guide);
  out.records = sanitizeRecords(src.records);
  out.death = sanitizeDeath(src.death);
  out.story = sanitizeStory(src.story);
  out.manual = sanitizeManual(src.manual);
  out.codex = sanitizeCodex(src.codex);
  Object.assign(out, sanitizeInstanceStats(src));
  out.unlocks = {};
  if (src.unlocks && typeof src.unlocks === 'object') for (const [k, v] of Object.entries(src.unlocks)) if (v && /^[a-z0-9_]{1,40}$/.test(k) && Object.keys(out.unlocks).length < 100) out.unlocks[k] = true;
  out.mythicGaps = Array.isArray(src.mythicGaps) ? src.mythicGaps.map((n) => Math.floor(Number(n))).filter((n) => Number.isFinite(n) && n >= 0).slice(-30) : [];
  const sd = (src.drops && typeof src.drops === 'object') ? src.drops : {};
  for (const r of DROP_RARITIES) out.drops[r] = num(sd[r], 0);
  return out;
}

// V331：深淵階級。abyssTierMax＝已解鎖的最高階級，abyssTier＝目前選擇（不得超過已解鎖）
export function sanitizeTier(s) {
  const max = BALANCE.tier.max;
  const toI = (v) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  s.abyssTierMax = toI(s.abyssTierMax);
  s.abyssTier = Math.min(toI(s.abyssTier), s.abyssTierMax);
}

// V381（穿越重構 M0）：state.isekai 命名空間。旗標關閉時只是一塊不被讀取的資料，遊戲行為與 V380 相同。
// awakening.stage：'novice'＝無職旅人、'awakened'＝已覺醒（舊檔與旗標關閉時一律 awakened）。
export const AWAKEN_STAGES = ['novice', 'awakened'];
export function createIsekaiState(stage = 'awakened') {
  return {
    gender: null, // 'm' | 'f'，只選一次
    system: { id: null, tier: 0, seed: 0 }, // 開局系統（只領一次）
    awakening: { stage, bag: [], pickedHistory: [] },
    mastery: {}, // 永久職業熟練度 { classId: n }
    rng: { runSeed: (Date.now() % 2147483647) || 1, rollIndex: 0 },
    scripts: { seen: {}, flags: {} },
    arc: { acts: 0, prog: {}, ready: false }, // V392 S3：系統升階（已完成幕數 0～8、目前這幕各目標進度、是否待領取）
    cls: { done: 0, started: false, prog: {}, ready: false }, // V396 S5：專屬線（已完成任務數 0～15、目前任務是否已接下、各目標進度、是否待領取）
    luck: 0, // V398 S6：幸運累積簽到機的累積點數
    xpbank: { on: false, bank: 0, until: 0, pct: 0 }, // V398 S6：經驗蓄能壓級鎖（是否上鎖、已存經驗、爆發結束時間、爆發加成％）
    blood: {}, // V397 S6：淬鍊血刃各章累積擊殺數 { c1: n, ... }
    bounty: { done: 0, inf: 0, cur: 0, ready: false }, // V393 S4：系統委託（一般 24 階已完成數、無盡已完成數、目前這階進度、是否待領取）
  };
}

export function sanitizeIsekai(raw) {
  const base = createIsekaiState('awakened');
  const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  const idStr = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,40}$/.test(v) ? v : null);
  const nonNeg = (v, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 ? n : d; };
  const out = base;
  out.gender = (src.gender === 'm' || src.gender === 'f') ? src.gender : null;
  const sys = (src.system && typeof src.system === 'object') ? src.system : {};
  out.system = { id: idStr(sys.id), tier: Math.min(9, nonNeg(sys.tier, 0)), seed: nonNeg(sys.seed, 0) };
  const aw = (src.awakening && typeof src.awakening === 'object') ? src.awakening : {};
  out.awakening = {
    stage: AWAKEN_STAGES.includes(aw.stage) ? aw.stage : 'awakened',
    bag: Array.isArray(aw.bag) ? aw.bag.map(idStr).filter(Boolean).slice(0, 12) : [],
    pickedHistory: Array.isArray(aw.pickedHistory) ? aw.pickedHistory.map(idStr).filter(Boolean).slice(-50) : [],
  };
  out.mastery = {};
  if (src.mastery && typeof src.mastery === 'object') {
    for (const [k, v] of Object.entries(src.mastery)) if (idStr(k) && Object.keys(out.mastery).length < 20) out.mastery[k] = nonNeg(v, 0);
  }
  const rng = (src.rng && typeof src.rng === 'object') ? src.rng : {};
  out.rng = { runSeed: nonNeg(rng.runSeed, base.rng.runSeed) || base.rng.runSeed, rollIndex: nonNeg(rng.rollIndex, 0) };
  const sc = (src.scripts && typeof src.scripts === 'object') ? src.scripts : {};
  const flagMap = (m) => {
    const o = {};
    if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) if (idStr(k) && v && Object.keys(o).length < 200) o[k] = (v === true ? true : nonNeg(v, 1));
    return o;
  };
  out.scripts = { seen: flagMap(sc.seen), flags: flagMap(sc.flags) };
  const arc = (src.arc && typeof src.arc === 'object') ? src.arc : {};
  out.arc = { acts: Math.min(8, nonNeg(arc.acts, 0)), prog: {}, ready: arc.ready === true };
  const cl = (src.cls && typeof src.cls === 'object') ? src.cls : {};
  out.cls = { done: Math.min(15, nonNeg(cl.done, 0)), started: cl.started === true, prog: {}, ready: cl.ready === true };
  if (cl.prog && typeof cl.prog === 'object') for (const [k, v] of Object.entries(cl.prog)) if (/^g\d{1,2}t\d{1,2}$/.test(k) && Object.keys(out.cls.prog).length < 10) out.cls.prog[k] = Math.min(99999, nonNeg(v, 0));
  const bo = (src.bounty && typeof src.bounty === 'object') ? src.bounty : {};
  out.luck = Math.min(400, nonNeg(src.luck, 0));
  const xb = (src.xpbank && typeof src.xpbank === 'object') ? src.xpbank : {};
  out.xpbank = { on: xb.on === true, bank: Math.min(1e12, nonNeg(xb.bank, 0)), until: nonNeg(xb.until, 0), pct: Math.min(20, Math.max(0, Number(xb.pct) || 0)) };
  out.blood = {};
  if (src.blood && typeof src.blood === 'object') for (const [k, v] of Object.entries(src.blood)) if (/^c([1-9]|1[0-2])$/.test(k)) out.blood[k] = Math.min(500, nonNeg(v, 0));
  out.bounty = { done: Math.min(24, nonNeg(bo.done, 0)), inf: Math.min(100000, nonNeg(bo.inf, 0)), cur: Math.min(99999999, nonNeg(bo.cur, 0)), ready: bo.ready === true };
  if (arc.prog && typeof arc.prog === 'object') for (const [k, v] of Object.entries(arc.prog)) if (/^g\d{1,2}t\d{1,2}$/.test(k) && Object.keys(out.arc.prog).length < 20) out.arc.prog[k] = Math.min(99999, nonNeg(v, 0));
  return out;
}

const MIGRATIONS = [
  // v0 → v1（V329）：加入 saveVersion 與 playStats
  (s) => { s.playStats = sanitizePlayStats(s.playStats); },
  // v1 → v2（V331）：加入深淵階級（舊檔一律從 T0 開始）
  (s) => { s.abyssTier = 0; s.abyssTierMax = 0; },
  // v2 → v3（V381 穿越重構）：加入 isekai 命名空間；舊檔一律視為已覺醒，職業與裝備不動
  (s) => { s.isekai = sanitizeIsekai(s.isekai); s.isekai.awakening.stage = 'awakened'; },
];

export function migrateSave(state) {
  if (!state || typeof state !== 'object') return state;
  let v = Number.isFinite(Number(state.saveVersion)) ? Math.max(0, Math.floor(Number(state.saveVersion))) : 0;
  if (v > SAVE_VERSION) { markSaveTooNew(v); return state; } // 來自更新版本的存檔：不降版、不動它，並進入存檔唯讀
  while (v < SAVE_VERSION) {
    try { MIGRATIONS[v](state); } catch (e) { console.warn(`存檔遷移 v${v}→v${v + 1} 失敗:`, e); }
    v += 1;
  }
  state.saveVersion = SAVE_VERSION;
  state.playStats = sanitizePlayStats(state.playStats);
  sanitizeTier(state);
  state.isekai = sanitizeIsekai(state.isekai);
  return state;
}

export function createInitialState(classId = 'warrior') {
  return {
    saveVersion: SAVE_VERSION,
    playStats: createPlayStats(),
    classId,
    nickname: '',
    characterCreated: false,
    classProgress: null,
    level: 1,
    exp: 0,
    skillPoints: 1,
    skillTree: { w_whirlwind: 1, r_volley: 1, m_meteor: 1, p_hammer: 1, n_skeleton: 1, a_blitz: 1 },
    autoCastByClass: {},
    dropFilter: defaultDropFilter(),
    cosmetic: { aura: '', frame: '' },
    runes: { bag: {}, equipped: {} },
    equippedSkillsByClass: {
      warrior: ['whirlwind', null, null],
      ranger: ['volley', null, null],
      mage: ['meteor', null, null],
      paladin: ['blessed_hammer', null, null],
      necro: ['raise_skeleton', null, null],
      assassin: ['shadow_blitz', null, null],
    },
    soulCrystals: 0,
    crystalSpent: 0,
    crystalShop: {},
    peakAlloc: {},
    abyssTier: 0,
    abyssTierMax: 0,
    isekai: createIsekaiState('awakened'),
    rebirthCount: 0,
    gold: 0,
    dust: 0,
    stage: 1,
    wave: 1,
    maxStageReached: 1,
    kills: 0,
    upgrades: {
      atk: 0,
      hp: 0,
      crit: 0,
      speed: 0,
    },
    equipment: {
      weapon: null,
      helm: null,
      armor: null,
      boots: null,
      ring: null,
      amulet: null,
    },
    inventory: [],
    equippedPetId: 'pet_c1',
    pets: [{ uid: 'starter_pet_1', petId: 'pet_c1', name: '火精靈幼雛', rarity: 'common', school: 'fire', emoji: '🔥', obtainedAt: Date.now() }],
    petEssence: 0,
    protectStones: 0,
    userSettings: null,
    equipmentByClass: null,
    petByClass: null,
    claimedAchievements: {},
    activeTitle: '',
    maxTowerFloor: 0,
    autoSalvage: {
      common: false,
      magic: false,
      rare: false,
      legendary: false,
      set: false,
    },
    lastSavedAt: Date.now(),
  };
}

// v329: 雲端存檔瘦身。Firestore 單一文件上限 1 MiB，1000 小時後 6 個英雄 × 背包／倉庫的最壞情況約 850 KB。
// 去掉兩種純重複資料：① 與 vaultTabs[0] 內容相同的 vaultItems；② 與頂層資料相同的「目前英雄」heroProfiles 副本
// （讀檔後由 main.js 的 snapshotHeroToProfile 重建）。回傳新物件，不改動傳入的 state。
export const CLOUD_DOC_SOFT_LIMIT_BYTES = 950 * 1024;

export function compactForCloud(state) {
  if (!state || typeof state !== 'object') return state;
  const out = { ...state };
  const sameAsTab0 = (obj) => {
    if (!obj || !Array.isArray(obj.vaultTabs) || !Array.isArray(obj.vaultItems)) return false;
    try { return JSON.stringify(obj.vaultItems) === JSON.stringify(obj.vaultTabs[0] || []); } catch { return false; }
  };
  if (sameAsTab0(state)) delete out.vaultItems;
  if (state.heroProfiles && typeof state.heroProfiles === 'object') {
    out.heroProfiles = {};
    for (const [cid, prof] of Object.entries(state.heroProfiles)) {
      if (cid === state.classId) continue;
      const q = { ...prof };
      if (sameAsTab0(prof)) delete q.vaultItems;
      out.heroProfiles[cid] = q;
    }
  }
  return out;
}

// 雲端讀回後還原被省略的別名欄位（vaultItems = vaultTabs[0]）。目前英雄的 heroProfiles 由呼叫端重建。
export function expandFromCloud(state) {
  if (!state || typeof state !== 'object') return state;
  if (Array.isArray(state.vaultTabs) && !Array.isArray(state.vaultItems)) state.vaultItems = state.vaultTabs[0] || [];
  if (state.heroProfiles && typeof state.heroProfiles === 'object') {
    for (const prof of Object.values(state.heroProfiles)) {
      if (prof && Array.isArray(prof.vaultTabs) && !Array.isArray(prof.vaultItems)) prof.vaultItems = prof.vaultTabs[0] || [];
    }
  }
  return state;
}

export function estimateSaveBytes(state) {
  try {
    const s = JSON.stringify(state);
    return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : s.length * 2;
  } catch { return 0; }
}

export function saveGame(state) {
  if (_saveReadOnlyVersion) return; // E3：存檔唯讀（偵測到較新版本的存檔）
  try {
    state.lastSavedAt = Date.now();
    if (!(Number(state.saveVersion) > SAVE_VERSION)) state.saveVersion = SAVE_VERSION;
    localStorage.setItem(localSaveKey(), JSON.stringify(state));
  } catch (e) {
    console.warn('存檔失敗:', e);
  }
}

// v324: 裝備物件的最低完整性（槽位、稀有度、基礎屬性），壞檔裡殘缺的項目一律丟棄
function isValidItem(it) {
  return !!it && typeof it === 'object' && !Array.isArray(it)
    && typeof it.slot === 'string' && typeof it.rarity === 'string'
    && !!it.baseStat && typeof it.baseStat === 'object';
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(localSaveKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // v324: 職業代號防呆（壞檔可能是不存在的職業，會導致找不到職業圖資）
    const VALID_CLASSES = ['warrior', 'ranger', 'mage', 'paladin', 'necro', 'assassin'];
    if (!VALID_CLASSES.includes(parsed.classId)) parsed.classId = 'warrior';
    const base = createInitialState(parsed.classId);
    const merged = {
      ...base,
      ...parsed,
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      equipment: { ...base.equipment, ...(parsed.equipment || {}) },
      autoSalvage: { ...base.autoSalvage, ...(parsed.autoSalvage || {}) },
      skillTree: { w_whirlwind: 1, r_volley: 1, m_meteor: 1, p_hammer: 1, n_skeleton: 1, a_blitz: 1, ...(parsed.skillTree || {}) },
      equippedSkillsByClass: {
        ...base.equippedSkillsByClass,
        ...(parsed.equippedSkillsByClass || {}),
      },
      autoCastByClass: (parsed.autoCastByClass && typeof parsed.autoCastByClass === 'object' && !Array.isArray(parsed.autoCastByClass)) ? parsed.autoCastByClass : {},
      runes: parsed.runes,
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
      characterCreated: !!parsed.characterCreated,
      classProgress: (parsed.classProgress && typeof parsed.classProgress === 'object') ? parsed.classProgress : null,
      // v324: 背包過濾掉殘缺的壞項目（null、缺 slot／rarity／baseStat 會讓讀取 rarity／value 拋錯、遊戲無法啟動）
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory.filter(isValidItem) : [],
      equippedPetId: parsed.equippedPetId !== undefined ? parsed.equippedPetId : 'pet_c1',
      pets: Array.isArray(parsed.pets) && parsed.pets.length ? parsed.pets : [{ uid: 'starter_pet_1', petId: 'pet_c1', name: '火精靈幼雛', rarity: 'common', school: 'fire', emoji: '🔥', obtainedAt: Date.now() }],
      petEssence: parsed.petEssence || 0,
      protectStones: parsed.protectStones || 0,
      userSettings: parsed.userSettings || null,
      equipmentByClass: parsed.equipmentByClass || null,
      petByClass: parsed.petByClass || null,
      claimedAchievements: parsed.claimedAchievements || {},
      activeTitle: parsed.activeTitle || '',
      maxTowerFloor: parsed.maxTowerFloor || 0,
    };
    // v324: 核心數值防呆（壞檔／舊檔可能是 null、字串、負數或 0）：等級與關卡至少為 1，資源不得為負或非有限值
    const toNum = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
    // 已穿戴裝備：只接受物件，壞值（字串、數字）視為未穿戴
    for (const k of Object.keys(merged.equipment)) {
      const e = merged.equipment[k];
      if (e !== null && !isValidItem(e)) merged.equipment[k] = null;
    }
    merged.level = Math.max(1, Math.floor(toNum(parsed.level, base.level)));
    merged.stage = Math.max(1, Math.floor(toNum(parsed.stage, base.stage)));
    merged.maxStageReached = Math.max(merged.stage, Math.floor(toNum(parsed.maxStageReached, base.maxStageReached)));
    merged.wave = Math.max(1, Math.floor(toNum(parsed.wave, base.wave)));
    for (const k of ['exp', 'gold', 'dust', 'soulCrystals', 'crystalSpent', 'rebirthCount']) merged[k] = Math.max(0, toNum(parsed[k], base[k]));
    // v322: 舊版法師技能 void_beam／mana_overload／icicle_rain 已不在技能資料中，舊檔若裝備了就清掉
    const REMOVED_SKILLS = new Set(['void_beam', 'mana_overload', 'icicle_rain']);
    for (const cid of Object.keys(merged.equippedSkillsByClass)) {
      const arr = merged.equippedSkillsByClass[cid];
      if (Array.isArray(arr)) merged.equippedSkillsByClass[cid] = arr.map((s) => (REMOVED_SKILLS.has(s) ? null : s));
    }
    if (!merged.equippedSkillsByClass.mage || merged.equippedSkillsByClass.mage.every((s) => !s)) {
      merged.equippedSkillsByClass.mage = ['meteor', null, null];
    }
    if (!merged.equippedSkillsByClass.paladin || merged.equippedSkillsByClass.paladin.every((s) => !s)) {
      merged.equippedSkillsByClass.paladin = ['blessed_hammer', null, null];
    }
    if (!merged.equippedSkillsByClass.necro || merged.equippedSkillsByClass.necro.every((s) => !s)) {
      merged.equippedSkillsByClass.necro = ['raise_skeleton', null, null];
    }
    if (!merged.equippedSkillsByClass.assassin || merged.equippedSkillsByClass.assassin.every((s) => !s)) {
      merged.equippedSkillsByClass.assassin = ['shadow_blitz', null, null];
    }
    // 相容舊版單一 equippedSkills
    if (Array.isArray(parsed.equippedSkills) && !parsed.equippedSkillsByClass) {
      merged.equippedSkillsByClass.warrior = parsed.equippedSkills;
    }
    // v322: 預設技能樹有 6 項各 1 點（含 p/n/a），原本只扣 3，補算時會少給 3 點
    const freeDefaults = Object.values(base.skillTree).reduce((s, v) => s + v, 0);
    const spent = Math.max(0, Object.values(merged.skillTree).reduce((s, v) => s + v, 0) - freeDefaults);
    if (merged.level - 1 > spent + (merged.skillPoints || 0)) {
      merged.skillPoints = Math.max(0, (merged.level - 1) - spent);
    }
    // 來源檔沒有版本欄位 = 舊版（v0）；base 預設的版本不能蓋過它，否則遷移會被跳過
    merged.saveVersion = parsed.saveVersion;
    merged.playStats = parsed.playStats;
    ensureRunes(merged); // V336：修正壞掉的符文資料
    ensureDropFilter(merged); // V338：撿取過濾規則
    return migrateSave(merged);
  } catch (e) {
    console.warn('讀檔失敗:', e);
    return null;
  }
}

export function calcOfflineProgress(state, computedStats) {
  const now = Date.now();
  const elapsedSec = Math.floor((now - (state.lastSavedAt || now)) / 1000);
  const OFF = BALANCE.offline;
  if (elapsedSec < OFF.minElapsedSec) return null;

  const offTree = state.skillTree?.greed_offline || 0;
  const shopCap = BALANCE.crystalShop.offlineCap;
  const shopLv = Math.max(0, Math.min(shopCap.max, Math.floor(Number(state.crystalShop?.offlineCap) || 0)));
  const capHours = OFF.baseCapHours + offTree * OFF.perTreeLevel.capHours + shopLv * shopCap.perLevel;
  const effRate = Math.min(OFF.maxRate, OFF.baseRate + offTree * OFF.perTreeLevel.rate);
  const cappedSec = Math.min(elapsedSec, capHours * 3600);

  const squad = createWaveSquad(state.stage, 1);
  const sampleMob = squad[0];
  // v322: 屬性異常（NaN／負值）時不要把 NaN 寫進金幣與經驗而污染存檔
  const dps = Number.isFinite(computedStats.dps) ? Math.max(1, computedStats.dps) : 1;
  const timePerKill = Math.max(OFF.minSecPerKill, sampleMob.maxHp / dps + OFF.killOverheadSec);
  const estKills = Math.floor((cappedSec / timePerKill) * effRate);

  if (estKills <= 0) return null;

  const goldFind = Number.isFinite(computedStats.goldFind) ? computedStats.goldFind : 0;
  // 穿越重構：離線加速鐘等（只加金幣與經驗，不影響掉落）。旗標關閉或沒有系統時為 null
  const _offSys = sysEmit(state, 'onOffline', { elapsedSec: cappedSec });
  const _offMult = 1 + (((_offSys && _offSys.pct) || 0) / 100);
  const goldEarned = Math.round(estKills * sampleMob.gold * (1 + goldFind / 100) * _offMult);
  const gapMult = calcLevelGapExpMult(state.level || 1, state.stage || 1);
  const expEarned = Math.round(estKills * sampleMob.exp * (Number.isFinite(computedStats.expMult) ? computedStats.expMult : 1) * OFF.expFactor * gapMult * _offMult);
  // V340 離線掉落箱：每隻離線擊殺擲一次一般掉落（上限 maxRolls 次），與在線同一套機率；撿取過濾規則在領取時生效
  const itemsFound = [];
  const rollCount = Math.min(OFF.maxRolls, estKills);
  const offMf = Number.isFinite(computedStats.magicFind) ? computedStats.magicFind : 0;
  for (let i = 0; i < rollCount; i++) {
    const loot = generateLoot(state.stage, false, offMf, false, state.classId || 'warrior');
    if (loot) itemsFound.push(loot);
  }

  return {
    elapsedSec: cappedSec,
    kills: estKills,
    goldEarned,
    expEarned,
    itemsFound,
  };
}
