// V391 S2b：穿越重構開局流程（純邏輯，無 DOM）。
// 流程：選性別 → 序章 → 抽開局系統（三選一）→ Lv.2／4／6 強制劇本 → Lv.8 覺醒選職業。
// 狀態全在 state.isekai（見 saveSystem.sanitizeIsekai）；畫面層是 ui/IsekaiSceneUI.js。
import { isFeatureOn } from '../config/featureFlags.js?v=399';
import { drawSystemChoices } from './systemDraw.js?v=399';
import { BASE_ITEMS } from '../data/items.js?v=399';

export const AWAKEN_LEVEL = 8;
export const AWAKEN_CLASSES = ['warrior', 'ranger', 'mage']; // P0 三職
// 開局可抽到的系統＝劇情 30 系統中已完成實作者（S6 逐批擴充）
export const STORY_POOL = ['crit_core', 'enhance_guard', 'luck_thief', 'undead_furnace', 'auto_turret', 'death_echo', 'offline_clock', 'mirror_cast', 'last_stand_core', 'stat_swap', 'relic_probe', 'spirit_clone', 'cooldown_rewind', 'blood_blade', 'luck_stack', 'gold_forge', 'element_resonance', 'xp_bank'];
export const PROLOGUE_ID = 'main_ch0_prologue';
export const FORCED = [
  { id: 'main_isekai_lv02', level: 2 },
  { id: 'main_isekai_lv04', level: 4 },
  { id: 'main_isekai_lv06', level: 6 },
];
const CLASS_KEY = { warrior: 't_war', ranger: 't_ran', mage: 't_mag' };
const KEY_CLASS = { t_war: 'warrior', t_ran: 'ranger', t_mag: 'mage' };
const AWK_ID = { warrior: 'awk_warrior', ranger: 'awk_ranger', mage: 'awk_mage' };
// 系統對職業的小幅相性（+0.5）
const SYS_AFFINITY = { crit_core: 'ranger', auto_turret: 'ranger', luck_thief: 'ranger', mirror_cast: 'mage', undead_furnace: 'mage', offline_clock: 'mage', enhance_guard: 'warrior', last_stand_core: 'warrior', death_echo: 'warrior' };

// 選項效果（文案 hover 只是說明；實際效果在這裡）。獎勵對照見 docs/isekai-story-integration.md §5
// tend：傾向（武勇 war／警覺 ran／奧術 mag）；dust／gold：發放；flags：旗標；buff：覺醒前夜臨時增益 10 分鐘
export const CHOICE_EFFECTS = {
  main_ch0_prologue: {
    1: { flags: { free_reroll: 1 } },
    2: { gold: 60 },
  },
  main_isekai_lv02: {
    A: { tend: { war: 2 }, dust: 30 },
    B: { tend: { ran: 2 }, gold: 60 },
    C: { tend: { mag: 2 }, dust: 30 },
  },
  main_isekai_lv04: {
    A: { tend: { war: 1, ran: 1 }, flags: { scout_letter: 1, rep_early: 1 } },
    B: { tend: { mag: 2 }, flags: { scout_letter: 1, lore_seal_throne: 1 } },
    C: { tend: { war: 1, ran: 1, mag: 1 }, dust: 50 },
  },
  main_isekai_lv06: {
    A: { tend: { war: 3 }, buff: 'eveWarUntil' },
    B: { tend: { ran: 3 }, buff: 'eveRanUntil' },
    C: { tend: { mag: 3 }, buff: 'eveMagUntil' },
    D: { tend: { war: 1, ran: 1, mag: 1 }, dust: 80 },
  },
};
export const EVE_BUFF_MS = 10 * 60 * 1000;

const on = (state) => isFeatureOn('isekai') && !!state?.isekai;
const seen = (state, id) => !!state.isekai.scripts.seen[id];
const markSeen = (state, id) => { state.isekai.scripts.seen[id] = true; };
const flagN = (state, k) => Number(state.isekai.scripts.flags[k]) || 0;
const addFlag = (state, k, n = 1) => { state.isekai.scripts.flags[k] = Math.min(999, flagN(state, k) + n); };

// 下一個要播放的場景。回傳 null＝目前沒有。
export function nextScene(state) {
  if (!on(state)) return null;
  const iso = state.isekai;
  if (iso.awakening.stage !== 'novice') return null;
  if (!iso.gender) return { type: 'gender', id: 'gender' };
  if (!seen(state, PROLOGUE_ID)) return { type: 'prologue', id: PROLOGUE_ID };
  if (!iso.system.id) return { type: 'draw', id: 'draw' };
  const lv = state.level || 1;
  for (const f of FORCED) if (lv >= f.level && !seen(state, f.id)) return { type: 'forced', id: f.id };
  if (lv >= AWAKEN_LEVEL) return { type: 'awaken', id: 'awaken' };
  return null;
}

export function setGender(state, g) {
  if (!on(state) || state.isekai.gender || (g !== 'm' && g !== 'f')) return false;
  state.isekai.gender = g;
  return true;
}

// 套用一個劇本選項的效果，回傳給畫面顯示的摘要（字串陣列）
export function applyChoice(state, sceneId, key, now = Date.now()) {
  const eff = CHOICE_EFFECTS[sceneId]?.[key];
  if (!on(state) || !eff || seen(state, sceneId)) return null;
  const out = [];
  if (eff.tend) for (const [c, n] of Object.entries(eff.tend)) { addFlag(state, `t_${c}`, n); }
  if (eff.flags) for (const [k, n] of Object.entries(eff.flags)) addFlag(state, k, n);
  if (eff.dust) { state.dust = (state.dust || 0) + eff.dust; out.push(`粉塵 +${eff.dust}`); }
  if (eff.gold) { state.gold = (state.gold || 0) + eff.gold; out.push(`金幣 +${eff.gold}`); }
  if (eff.buff) {
    state.potionBuffs = state.potionBuffs || {};
    state.potionBuffs[eff.buff] = Math.max(now, state.potionBuffs[eff.buff] || 0) + EVE_BUFF_MS;
    out.push('覺醒前夜增益 10 分鐘');
  }
  markSeen(state, sceneId);
  return out;
}

// ---- 開局抽系統 ----
export function currentDraw(state) {
  const iso = state.isekai;
  const base = (rollIndex, exclude = []) => drawSystemChoices({ runSeed: iso.rng.runSeed, rollIndex, exclude, only: STORY_POOL, count: 3 }).ids;
  // 重骰過（draw_alt）：目前這組＝避開上一組之後的新抽法；全由種子推得，重新載入畫面結果一致
  if (flagN(state, 'draw_alt') && iso.rng.rollIndex > 0) return base(iso.rng.rollIndex, base(iso.rng.rollIndex - 1));
  return base(iso.rng.rollIndex);
}
export function freeRerollsLeft(state) { return flagN(state, 'free_reroll'); }
export function rerollDraw(state) {
  if (!on(state) || state.isekai.system.id || freeRerollsLeft(state) < 1 || flagN(state, 'draw_alt')) return null;
  state.isekai.scripts.flags.free_reroll = freeRerollsLeft(state) - 1;
  state.isekai.rng.rollIndex += 1;
  state.isekai.scripts.flags.draw_alt = 1;
  return currentDraw(state);
}
export function pickSystem(state, id) {
  if (!on(state) || state.isekai.system.id) return false;
  if (!currentDraw(state).includes(id)) return false;
  state.isekai.system = { id, tier: 0, seed: state.isekai.rng.rollIndex };
  markSeen(state, 'draw');
  return true;
}

// ---- 覺醒 ----
// 相性 1～3（傾向＋系統小幅加成）；P0 三職全開，玩家自選，相性只是建議
export function awakenAffinity(state) {
  const t = { warrior: flagN(state, 't_war'), ranger: flagN(state, 't_ran'), mage: flagN(state, 't_mag') };
  const top = Math.max(1, ...Object.values(t));
  const sysC = SYS_AFFINITY[state.isekai.system.id];
  const out = {};
  for (const c of AWAKEN_CLASSES) {
    const raw = 1 + 2 * (t[c] / top) * Math.min(1, top / 4) + (sysC === c ? 0.5 : 0);
    out[c] = Math.max(1, Math.min(3, Math.round(raw)));
  }
  return out;
}
export function awakeningSceneId(classId) { return AWK_ID[classId] || null; }
export function awaken(state, classId) {
  if (!on(state) || state.isekai.awakening.stage !== 'novice' || !AWAKEN_CLASSES.includes(classId)) return false;
  if ((state.level || 1) < AWAKEN_LEVEL) return false;
  const aw = state.isekai.awakening;
  aw.stage = 'awakened';
  aw.pickedHistory = [...(aw.pickedHistory || []), classId].slice(-50);
  aw.bag = AWAKEN_CLASSES.filter((c) => c !== classId); // 未被選的留在袋中（P1 擴到 6 職才有隨機性）
  markSeen(state, AWK_ID[classId]);
  state.classId = classId;
  return true;
}

// 覺醒時把「無職期撿到、屬於別職（含占位職業）」的裝備換成新職業同部位的底材：
// 數值（baseStat、詞綴、強化等級）全部保留，只換名稱／圖示／子類／職業限制，所以戰力不變。
// 全職通用（classReq all／空）的裝備不動。回傳轉換件數。
export function convertGearForClass(state, classId) {
  let n = 0;
  const conv = (it) => {
    if (!it || typeof it !== 'object' || !it.slot) return;
    const req = it.classReq || 'all';
    if (req === 'all' || req === classId) return;
    const all = BASE_ITEMS[it.slot] || [];
    const list = all.filter((b) => b.classReq === classId);
    const own = all.filter((b) => b.classReq === req);
    const idx = own.findIndex((b) => it.name && it.name.includes(b.name));
    if (list.length && idx >= 0) { // 一般底材：換成新職業同階的底材
      const tpl = list[Math.min(list.length - 1, idx)];
      it.name = `${it.name.slice(0, it.name.indexOf(own[idx].name))}${tpl.name}`;
      it.icon = tpl.icon;
      if (tpl.subType) it.subType = tpl.subType;
    } // 專屬名稱的裝備（神話、特殊底材）保留名稱與圖示，只換職業限制
    it.classReq = classId;
    n += 1;
  };
  for (const it of Object.values(state.equipment || {})) conv(it);
  for (const it of state.inventory || []) conv(it);
  for (const tab of state.vaultTabs || []) for (const it of tab || []) conv(it);
  return n;
}

// 文案占位符
export function fillText(text, state, extra = {}) {
  const sysName = extra.systemName || '系統';
  const map = { playerName: state?.nickname || '旅人', systemName: sysName, className: extra.className || '無職旅人' };
  return String(text).replace(/\{(playerName|systemName|className)\}/g, (_, k) => map[k]);
}
export const TENDENCY_OF = KEY_CLASS;
