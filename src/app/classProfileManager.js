/**
 * classProfileManager.js
 * 多職業獨立檔案與職業進度同步管理器（純 JS，無 DOM／Phaser 依賴）。
 */

import { CLASSES } from '../data/classes.js?v=400';
import { createInitialState } from '../logic/saveSystem.js?v=400';

export const HERO_ISOLATED_KEYS = [
  'nickname', 'level', 'exp', 'skillPoints', 'skillTree', 'skillSpecs', 'runes', 'autoCastByClass', 'classMechanic', 'activeKeystone', 'imprintedAspects', 'paragonNodes', 'paragonGlyphs', 'glyphLevels', 'glyphXp', 'codexUnlocked',
  'soulCrystals', 'crystalSpent', 'crystalShop', 'peakAlloc', 'abyssTier', 'abyssTierMax', 'rebirthCount', 'gold', 'dust',
  'stage', 'wave', 'maxStageReached', 'kills', 'upgrades',
  'equipment', 'inventory', 'vaultTabs', 'vaultItems', 'vaultRules', 'autoSalvage', 'dropFilter', 'cosmetic',
  'equippedPetId', 'pets', 'unlockedPets', 'petEssence', 'protectStones',
  'bountyProgress', 'acceptedQuests', 'acceptedQuestDefs',
  'potionBuffs', 'sanctumLevels', 'bestDummyDps',
  'claimedAchievements', 'activeTitle', 'maxTowerFloor',
  'guardBlessCdUntil', 'villagerGiftCdUntil',
  'ch1ScoutGiftClaimed', 'ch2SmugglerGiftClaimed', 'ch3ChroniclerGiftClaimed',
  'ch4ForgemasterGiftClaimed', 'ch5ContractorGiftClaimed', 'ch6ShamanGiftClaimed',
  'ch7WitchdoctorGiftClaimed', 'ch8EngineerGiftClaimed', 'ch9PenitentGiftClaimed',
  'ch10WeaverGiftClaimed',
];

export function ensureClassProgress(st) {
  if (!st.classProgress) st.classProgress = {};
  const curId = st.classId || 'warrior';
  for (const cid of Object.keys(CLASSES)) {
    if (!st.classProgress[cid]) {
      st.classProgress[cid] = (cid === curId)
        ? { level: st.level || 1, exp: st.exp || 0 }
        : { level: 1, exp: 0 };
    }
  }
  return st.classProgress;
}

export function syncActiveClassProgress(st) {
  const cp = ensureClassProgress(st);
  const curId = st.classId || 'warrior';
  cp[curId] = { level: st.level || 1, exp: st.exp || 0 };
}

export function deepCloneSafe(val) {
  if (val === undefined) return undefined;
  try { return JSON.parse(JSON.stringify(val)); } catch { return val; }
}

export function createFreshHeroProfile(classId, fallbackNick = '') {
  const base = createInitialState(classId);
  const prof = {};
  for (const k of HERO_ISOLATED_KEYS) {
    if (base[k] !== undefined) prof[k] = deepCloneSafe(base[k]);
  }
  prof.nickname = fallbackNick || '';
  prof.vaultTabs = [[], [], [], []];
  prof.vaultItems = [];
  prof.vaultRules = {};
  prof.unlockedPets = ['pet_c1'];
  prof.bountyProgress = { bossKills: 0, claimed: {} };
  prof.acceptedQuests = [];
  prof.acceptedQuestDefs = {};
  prof.potionBuffs = {};
  prof.sanctumLevels = {};
  prof.bestDummyDps = 0;
  return prof;
}

export function snapshotHeroToProfile(st, cid) {
  if (!st.heroProfiles || typeof st.heroProfiles !== 'object') st.heroProfiles = {};
  const snap = {};
  for (const k of HERO_ISOLATED_KEYS) {
    if (st[k] !== undefined) snap[k] = deepCloneSafe(st[k]);
  }
  st.heroProfiles[cid] = snap;
}

export function applyProfileToState(st, prof, classId) {
  const fresh = createFreshHeroProfile(classId, prof?.nickname || st.nickname || '');
  for (const k of HERO_ISOLATED_KEYS) {
    if (prof && prof[k] !== undefined) {
      st[k] = deepCloneSafe(prof[k]);
    } else if (fresh[k] !== undefined) {
      st[k] = deepCloneSafe(fresh[k]);
    } else {
      delete st[k];
    }
  }
  if (!Array.isArray(st.vaultTabs) || st.vaultTabs.length < 4) {
    st.vaultTabs = [Array.isArray(st.vaultItems) ? [...st.vaultItems] : [], [], [], []];
  }
}

export function switchStateToClass(newClassId, st) {
  const cp = ensureClassProgress(st);
  const oldId = st.classId || 'warrior';
  cp[oldId] = { level: st.level || 1, exp: st.exp || 0 };
  snapshotHeroToProfile(st, oldId);

  st.classId = newClassId;
  if (oldId !== newClassId) {
    const existingProf = st.heroProfiles?.[newClassId];
    if (existingProf) {
      applyProfileToState(st, existingProf, newClassId);
    } else {
      const fresh = createFreshHeroProfile(newClassId, st.nickname || '');
      if (cp[newClassId]?.level > 1) {
        fresh.level = cp[newClassId].level;
        fresh.exp = cp[newClassId].exp || 0;
      }
      st.heroProfiles[newClassId] = fresh;
      applyProfileToState(st, fresh, newClassId);
    }
  }
  cp[newClassId] = { level: st.level || 1, exp: st.exp || 0 };
}
