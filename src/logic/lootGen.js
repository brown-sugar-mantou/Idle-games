import { BALANCE } from '../data/balance.js?v=399';
import { equipEnhanceMult } from './enhanceSystem.js?v=399';
import { EQUIP_SLOTS, RARITIES, BASE_ITEMS, AFFIX_POOL, LEGENDARY_EFFECTS, SET_DEFINITIONS, CLASS_ARCHETYPE_SETS, TEMPERING_MANUALS, MYTHIC_UNIQUES } from '../data/items.js?v=399';

let itemUidCounter = Date.now();

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getChapterNum(stage = 1) {
  return Math.max(1, Math.min(10, Math.floor((Math.max(1, stage) - 1) / 10) + 1));
}

// 10 章逐章掉率與稀有度權重表（硬核耐玩低掉率）
const CHAPTER_LOOT_TABLE = {
  1:  { mobMin: 0.6, mobMax: 1.2, boss: 10, chBoss: 45, wC: 85, wM: 15,   wR: 0,    wL: 0,    wS: 0,    bossR: 2,  chBossR: 12, bossL: 0,   chBossL: 0,    bossS: 0,   chBossS: 0   },
  2:  { mobMin: 0.9, mobMax: 1.8, boss: 14, chBoss: 60, wC: 76, wM: 22,   wR: 2.0,  wL: 0,    wS: 0,    bossR: 5,  chBossR: 18, bossL: 0,   chBossL: 0,    bossS: 0,   chBossS: 0   },
  3:  { mobMin: 1.2, mobMax: 2.4, boss: 18, chBoss: 75, wC: 69, wM: 27,   wR: 4.0,  wL: 0,    wS: 0,    bossR: 9,  chBossR: 26, bossL: 0.3, chBossL: 1.2,  bossS: 0,   chBossS: 0   },
  4:  { mobMin: 1.6, mobMax: 3.2, boss: 22, chBoss: 85, wC: 62, wM: 31.8, wR: 6.0,  wL: 0.15, wS: 0,    bossR: 14, chBossR: 32, bossL: 0.8, chBossL: 2.5,  bossS: 0,   chBossS: 0   },
  5:  { mobMin: 2.0, mobMax: 4.0, boss: 26, chBoss: 100,wC: 55, wM: 36.6, wR: 8.0,  wL: 0.3,  wS: 0.08, bossR: 18, chBossR: 36, bossL: 1.5, chBossL: 3.8,  bossS: 0.5, chBossS: 1.2 },
  6:  { mobMin: 2.5, mobMax: 5.0, boss: 30, chBoss: 100,wC: 48, wM: 41.2, wR: 10.0, wL: 0.6,  wS: 0.20, bossR: 22, chBossR: 40, bossL: 2.4, chBossL: 5.0,  bossS: 0.9, chBossS: 2.0 },
  7:  { mobMin: 3.0, mobMax: 6.0, boss: 35, chBoss: 100,wC: 41, wM: 43.6, wR: 14.0, wL: 1.0,  wS: 0.40, bossR: 26, chBossR: 42, bossL: 3.5, chBossL: 8.0,  bossS: 1.4, chBossS: 3.5 },
  8:  { mobMin: 3.6, mobMax: 7.2, boss: 40, chBoss: 100,wC: 35, wM: 44.8, wR: 18.0, wL: 1.5,  wS: 0.70, bossR: 30, chBossR: 44, bossL: 5.0, chBossL: 11.0, bossS: 2.0, chBossS: 5.0 },
  9:  { mobMin: 4.2, mobMax: 8.5, boss: 45, chBoss: 100,wC: 29, wM: 45.8, wR: 22.0, wL: 2.2,  wS: 1.00, bossR: 34, chBossR: 46, bossL: 6.8, chBossL: 15.0, bossS: 2.8, chBossS: 7.0 },
  10: { mobMin: 5.0, mobMax: 10.0,boss: 50, chBoss: 100,wC: 23, wM: 47.0, wR: 25.8, wL: 2.8,  wS: 1.40, bossR: 38, chBossR: 48, bossL: 8.5, chBossL: 19.0, bossS: 3.6, chBossS: 9.0 },
};

const CLASS_AFFIX_PREF = {
  warrior:  new Set(['bleedDmgPct', 'lifesteal', 'atkSpeedPct', 'critDmg', 'atkFlat', 'atkPct']),
  ranger:   new Set(['pierceDmgPct', 'critRate', 'moveSpeedPct', 'atkSpeedPct', 'dodge']),
  mage:     new Set(['cdrPct', 'maxMpFlat', 'mpRegenFlat', 'chillDmgPct', 'skillRadiusPct', 'critDmg']),
  paladin:  new Set(['armorToAtkPct', 'armorFlat', 'hpFlat', 'hpPct', 'stunDmgPct']),
  necro:    new Set(['cdrPct', 'mpRegenFlat', 'hpFlat', 'hpPct', 'skillRadiusPct', 'magicFind']),
  assassin: new Set(['dodgeHealPct', 'markCritDmgPct', 'dodge', 'critRate', 'critDmg', 'atkSpeedPct']),
};

const ZONE_SLOT_BIAS = {
  1: ['weapon', 'armor', 'boots'],
  2: ['helm', 'gloves', 'boots'],
  3: ['armor', 'offhand', 'amulet'],
  4: ['weapon', 'gloves'],
  5: ['armor', 'ring'],
  6: ['helm', 'armor', 'belt'],
  7: ['weapon', 'gloves', 'amulet'],
  8: ['amulet', 'ring', 'offhand'],
  9: ['armor', 'helm', 'weapon'],
  10: ['ring', 'amulet', 'weapon'],
};

const ZONE_AFFIX_BIAS = {
  1: new Set(['atkFlat', 'hpFlat', 'moveSpeedPct']),
  2: new Set(['dodge', 'goldFind', 'magicFind']),
  3: new Set(['armorFlat', 'hpPct', 'mpRegenFlat']),
  4: new Set(['critDmg', 'bleedDmgPct', 'atkPct']),
  5: new Set(['lifesteal', 'critRate', 'atkPct']),
  6: new Set(['chillDmgPct', 'armorToAtkPct', 'stunDmgPct']),
  7: new Set(['atkSpeedPct', 'lifesteal', 'dodgeHealPct']),
  8: new Set(['cdrPct', 'atkSpeedPct', 'skillRadiusPct']),
  9: new Set(['critRate', 'critDmg', 'lifesteal', 'mpRegenFlat']),
  10: new Set(['cdrPct', 'critRate', 'critDmg', 'atkPct', 'magicFind']),
};

// V331：深淵階級對掉落裝備的倍率（基礎值與詞綴 ×loot^階級）。由 main.js 在換階時設定
let LOOT_TIER = 0;
export function setLootTier(t) { LOOT_TIER = Math.max(0, Math.min(BALANCE.tier.max, Math.floor(Number(t) || 0))); }
export function getLootTier() { return LOOT_TIER; }
const TIER_UNSCALED = new Set(['critRate', 'atkSpeedPct', 'lifesteal', 'dodge', 'cdrPct', 'moveSpeedPct', 'moveAtkSpdPct', 'dodgeHealPct', 'blockHealPct', 'mpRegenFlat', 'killEssence', 'dodgeShadow', 'magicFind', 'goldFind', 'resFire', 'resIce', 'resLightning', 'resPoison', 'resAll']);
// 依階級放大單一屬性值：固定值 × loot^階級、百分比 × (1 + lootPct × 階級)、有上限的屬性不放大
export function tierScaleStat(key, val, tier = LOOT_TIER) {
  if (!tier || !Number.isFinite(val)) return val;
  if (TIER_UNSCALED.has(key)) return val;
  if (/Flat$/.test(key) || key === 'atk' || key === 'hp' || key === 'armor') return Math.round(val * BALANCE.tier.lootJump * Math.pow(BALANCE.tier.loot, tier));
  return Math.round(val * (1 + BALANCE.tier.lootPct * tier));
}

// V338：魔法尋寶遞減（分段邊際遞減；固定值的寶箱獎勵也走同一條曲線）
export function effectiveMagicFind(raw) {
  const M = BALANCE.magicFind;
  const v = Math.max(0, Number(raw) || 0);
  if (!Number.isFinite(v)) return 0;
  const a = Math.min(v, M.knee1);
  const b = Math.max(0, Math.min(v, M.knee2) - M.knee1);
  const c = Math.max(0, v - M.knee2);
  return a + b * M.rate1 + c * M.rate2;
}

// V338：詞綴骰值（含完美判定）。值域 = [min×0.85, max×1.15]（含關卡成長），骰在上緣 top 比例內 → 完美
export function rollAffixValue(a, stage, tier = LOOT_TIER) {
  const grow = (stage - 1) * a.scalePerLvl;
  const raw = randInt(a.min, a.max) + grow;
  const pre = Math.round(raw * (0.85 + Math.random() * 0.3));
  const lo = (a.min + grow) * 0.85, hi = (a.max + grow) * 1.15;
  const frac = hi > lo ? (pre - lo) / (hi - lo) : 0;
  return { value: Math.max(1, tierScaleStat(a.key, pre, tier)), perfect: frac >= BALANCE.perfectAffix.top };
}

// V338：高階底材（階級 ≥ 1 且高關卡才會出現）。每個部位×職業群取最高階底材往上延伸三個版本
const _ENDGAME_CACHE = {};
export function getEndgameBases(slot) {
  if (_ENDGAME_CACHE[slot]) return _ENDGAME_CACHE[slot];
  const list = BASE_ITEMS[slot] || [];
  const byCls = {};
  for (const b of list) {
    const k = b.classReq || 'all';
    if (!byCls[k] || b.baseVal > byCls[k].baseVal) byCls[k] = b;
  }
  const out = [];
  for (const top of Object.values(byCls)) {
    for (const e of BALANCE.endgameBase.prefixes) {
      out.push({ ...top, name: `${e.prefix}${top.name}`, baseVal: Math.round(top.baseVal * e.mult), minTier: e.minTier, endgame: true });
    }
  }
  _ENDGAME_CACHE[slot] = out;
  return out;
}

export function rollRarity(isBoss, magicFindPct = 0, stage = 1) {
  const ch = getChapterNum(stage);
  const cfg = CHAPTER_LOOT_TABLE[ch];
  const mf = Math.max(0, Number(magicFindPct) || 0);
  // 遞減尋寶率曲線（最高約 1.45x 上限，確保傳說/綠裝絕不氾濫）
  const mfMult = 1 + (0.45 * mf) / (mf + 220);
  const isChapterBoss = isBoss && (stage % 10 === 0);

  let wC = cfg.wC;
  let wM = cfg.wM;
  let wR = isChapterBoss ? cfg.chBossR : (isBoss ? cfg.bossR : cfg.wR);
  let wL = isChapterBoss ? cfg.chBossL : (isBoss ? cfg.bossL : cfg.wL);
  let wS = isChapterBoss ? cfg.chBossS : (isBoss ? cfg.bossS : cfg.wS);

  if (isChapterBoss) wC = 0;

  wR *= (1 + (mfMult - 1) * 0.65);
  wL *= mfMult;
  wS *= mfMult;

  const total = wC + wM + wR + wL + wS;
  let roll = Math.random() * total;
  if (roll < wS) return 'set';
  roll -= wS;
  if (roll < wL) return 'legendary';
  roll -= wL;
  if (roll < wR) return 'rare';
  roll -= wR;
  if (roll < wM) return 'magic';
  return 'common';
}

function pickZoneWeightedSlot(stage) {
  const keys = Object.keys(EQUIP_SLOTS);
  const ch = getChapterNum(stage);
  const favored = new Set(ZONE_SLOT_BIAS[ch] || []);
  const weights = keys.map((k) => (favored.has(k) ? 16 : 9));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < keys.length; i++) {
    r -= weights[i];
    if (r <= 0) return keys[i];
  }
  return pickRandom(keys);
}

function sortAffixesByClassAndZone(affixes, playerClassId, stage) {
  const ch = getChapterNum(stage);
  const clsPref = CLASS_AFFIX_PREF[playerClassId] || new Set();
  const zonePref = ZONE_AFFIX_BIAS[ch] || new Set();
  const filtered = affixes.filter((a) => {
    if (playerClassId === 'warrior' && (a.key === 'maxMpFlat' || a.key === 'mpRegenFlat')) return false;
    if (playerClassId === 'mage' && a.key === 'bleedDmgPct') return false;
    return true;
  });
  const pool = filtered.length ? filtered : affixes;
  return [...pool].sort((a, b) => {
    const sa = (clsPref.has(a.key) ? 0.45 : 0) + (zonePref.has(a.key) ? 0.35 : 0) + Math.random();
    const sb = (clsPref.has(b.key) ? 0.45 : 0) + (zonePref.has(b.key) ? 0.35 : 0) + Math.random();
    return sb - sa;
  });
}

// V342：由神話樣板產生一件神話暗金（保底／週首領專屬掉落共用）
export function buildMythicItem(mTpl, stage) {
  const baseVal = tierScaleStat('atkFlat', Math.round((28 + stage * 4.5) * 3.1));
  const baseKey = mTpl.slot === 'weapon' || mTpl.slot === 'gloves' || mTpl.slot === 'offhand' ? 'atk' : (mTpl.slot === 'armor' || mTpl.slot === 'helm' ? 'armor' : 'maxHp');
  const _cr = Math.random();
  const affixes = [
    { key: 'critRate', label: '暴擊率', value: Number((6 + _cr * 6).toFixed(1)), unit: '%', isGreater: true, perfect: _cr >= BALANCE.perfectAffix.top },
    { key: 'critDmg',  label: '暴擊傷害', value: Math.round(35 + stage * 0.6), unit: '%', isGreater: true },
    { key: 'atk',      label: '攻擊力', value: Math.round(24 + stage * 3.2), unit: '', isGreater: Math.random() < 0.6 },
    { key: 'maxHp',    label: '生命上限', value: Math.round(120 + stage * 18), unit: '', isGreater: false },
  ];
  // v322: 神話暗金原本沒有 powerScore（掉落訊息顯示「戰力 undefined」、金庫／比較面板顯示 0），這裡補算
  const mythicItem = {
    uid: `myth_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    mythicId: mTpl.id,
    name: `${LOOT_TIER > 0 ? `T${LOOT_TIER}・` : ''}${mTpl.name}`,
    tier: LOOT_TIER,
    slot: mTpl.slot,
    subType: `神話・${EQUIP_SLOTS[mTpl.slot]?.label || ''}`,
    rarity: 'mythic',
    level: stage,
    classReq: mTpl.classReq,
    icon: mTpl.icon,
    baseStat: { key: baseKey, value: baseVal },
    affixes,
    greaterCount: affixes.filter((a) => a.isGreater).length,
    perfectCount: affixes.filter((a) => a.perfect).length,
    perfection: 1,
    temperedAffixes: [],
    temperCount: 0,
    mythicEffect: mTpl.mythicEffect,
    mythicStats: mTpl.stats,
    upgradeLevel: 0,
  };
  mythicItem.powerScore = calcItemPower(mythicItem);
  return mythicItem;
}

// V338 保底：目前連續未出神話的首領數（只計 stage ≥ minStage 的首領）
export function getMythicChance(stage, isBoss, magicFindPct = 0, pity = 0) {
  const MY = BALANCE.mythic;
  if (stage < MY.minStage) return 0;
  const mf = effectiveMagicFind(magicFindPct);
  const mfBonus = 1 + Math.min(MY.mfCapMult, mf / MY.mfDivisor);
  let c = (isBoss ? MY.bossChance : MY.mobChance) * mfBonus;
  if (isBoss) {
    const p = Math.max(0, Math.floor(Number(pity) || 0));
    if (p >= MY.pity.hard) return 1;
    if (p > MY.pity.start) c += (p - MY.pity.start) * MY.pity.step;
  }
  return Math.min(1, c);
}

export function generateLoot(stage, isBoss = false, magicFindPct = 0, guaranteed = false, playerClassId = 'warrior', opts = null) {
  // v240: 第 5 章（Stage 41+）起首領與高難度關卡極低機率掉落「神話暗金（Mythic Unique）」
  const MY = BALANCE.mythic;
  const pity = opts && Number.isFinite(opts.pity) ? opts.pity : 0;
  if (stage >= MY.minStage) {
    const mythicChance = getMythicChance(stage, isBoss, magicFindPct, pity);
    magicFindPct = effectiveMagicFind(magicFindPct);
    if (Math.random() < mythicChance) {
      const pool = MYTHIC_UNIQUES.filter((m) => m.classReq === 'all' || m.classReq === playerClassId);
      const mTpl = pool[Math.floor(Math.random() * pool.length)] || MYTHIC_UNIQUES[0];
      return buildMythicItem(mTpl, stage);
    }
  }
  if (stage < MY.minStage) magicFindPct = effectiveMagicFind(magicFindPct);
  const ch = getChapterNum(stage);
  const cfg = CHAPTER_LOOT_TABLE[ch];
  const isChapterBoss = isBoss && (stage % 10 === 0);
  const mf = Math.max(0, Number(magicFindPct) || 0);

  const mobChance = Math.min(cfg.mobMax, cfg.mobMin + (cfg.mobMax - cfg.mobMin) * (mf / (mf + 200)));
  const bossChance = Math.min(cfg.boss + 15, cfg.boss + mf * 0.05);
  const dropChance = guaranteed ? 100 : (isChapterBoss ? cfg.chBoss : (isBoss ? bossChance : mobChance));

  if (Math.random() * 100 > dropChance) return null;

  const slot = pickZoneWeightedSlot(stage);
  const rarityId = rollRarity(isBoss, magicFindPct, stage);
  const rarity = RARITIES[rarityId];

  // 細分職業掉落：60% 本職專屬 / 32% 全職通用 / 8% 跨職驚喜
  const allBases = BASE_ITEMS[slot];
  const classOnly = allBases.filter((b) => b.classReq === playerClassId);
  const universal = allBases.filter((b) => !b.classReq || b.classReq === 'all');
  const otherCls = allBases.filter((b) => b.classReq && b.classReq !== 'all' && b.classReq !== playerClassId);

  const clsRoll = Math.random();
  let bases = allBases;
  if (clsRoll < 0.60 && classOnly.length > 0) bases = classOnly;
  else if (clsRoll < 0.92 && universal.length > 0) bases = universal;
  else if (otherCls.length > 0) bases = otherCls;
  else if (universal.length > 0) bases = universal;

  const tierRatio = Math.min(1, (Math.max(1, stage) - 1) / 90);
  const maxIdx = Math.min(bases.length - 1, Math.floor(tierRatio * bases.length) + 1);
  const minIdx = Math.max(0, maxIdx - 2);
  let baseTpl = bases[randInt(minIdx, maxIdx)];
  // V338：階級 ≥ 1 的高關卡有機會掉「深淵／虛空／終焉」高階底材
  const EB = BALANCE.endgameBase;
  if (LOOT_TIER >= 1 && stage >= EB.minStage && Math.random() < Math.min(EB.maxChance, EB.baseChance + EB.perTier * LOOT_TIER)) {
    const egPool = getEndgameBases(slot).filter((b) => b.minTier <= LOOT_TIER && bases.some((x) => (x.classReq || 'all') === (b.classReq || 'all')));
    if (egPool.length) baseTpl = pickRandom(egPool);
  }

  const levelFactor = 1 + (stage - 1) * 0.22;
  const baseValue = Math.max(1, tierScaleStat(baseTpl.baseStat, Math.round(baseTpl.baseVal * levelFactor * rarity.mult * (0.9 + Math.random() * 0.25))));

  const affixCount = randInt(rarity.affixes[0], rarity.affixes[1]);
  const itemCls = baseTpl.classReq || 'all';
  const eligibleAffixes = AFFIX_POOL.filter((a) => !a.classReq || itemCls === 'all' || a.classReq === itemCls);
  const shuffledPool = sortAffixesByClassAndZone(eligibleAffixes, itemCls === 'all' ? playerClassId : itemCls, stage);
  const affixes = [];
  for (let i = 0; i < affixCount && i < shuffledPool.length; i++) {
    const a = shuffledPool[i];
    const rv = rollAffixValue(a, stage);
    const af = { key: a.key, label: a.label, unit: a.unit, value: rv.value };
    if (rv.perfect) af.perfect = true;
    affixes.push(af);
  }

  let legendaryEffect = null;
  if (rarityId === 'legendary') {
    const legPool = LEGENDARY_EFFECTS.filter((le) => le.classReq === 'all' || itemCls === 'all' || le.classReq === itemCls);
    legendaryEffect = pickRandom(legPool.length > 0 ? legPool : LEGENDARY_EFFECTS);
  }

  let setId = null, setName = null;
  if (rarityId === 'set') {
    const targetCls = (itemCls && itemCls !== 'all') ? itemCls : playerClassId;
    const _archPool = CLASS_ARCHETYPE_SETS[targetCls] || [`set_${targetCls}`];
    const setKey = _archPool[Math.floor(Math.random() * _archPool.length)] || 'set_abyss';
    setId = setKey;
    setName = SET_DEFINITIONS[setKey].name;
  }
  const prefixLabel = rarityId === 'set' ? '套裝・' : (rarityId === 'legendary' ? '遠古・' : (rarityId === 'rare' ? '精良・' : ''));
  // v239: 太古大詞綴 ★（第 4 章 / Stage 31+ 傳奇、套裝、神話有機率骰出 1~3 條 ×1.5 倍大詞綴）
  let greaterCount = 0;
  if (stage >= 31 && (rarityId === 'legendary' || rarityId === 'set' || rarityId === 'mythic')) {
    affixes.forEach((af) => {
      const chance = rarityId === 'mythic' ? 0.45 : (stage >= 61 ? 0.28 : 0.18);
      if (greaterCount < 3 && Math.random() < chance) {
        af.isGreater = true;
        af.value = Math.round(af.value * 1.5 * 10) / 10;
        greaterCount += 1;
      }
    });
  }
  const item = {
    greaterCount,
    perfectCount: affixes.filter((x) => x.perfect).length,
    temperedAffixes: [],
    temperCount: 0,
    uid: `item_${++itemUidCounter}_${Math.random().toString(36).slice(2, 6)}`,
    name: `${LOOT_TIER > 0 ? `T${LOOT_TIER}・` : ''}${prefixLabel}${baseTpl.name}`,
    icon: baseTpl.icon,
    slot,
    classReq: itemCls,
    subType: baseTpl.subType || EQUIP_SLOTS[slot].label,
    rarity: rarityId,
    level: stage,
    tier: LOOT_TIER,
    upgradeLevel: 0,
    baseStat: { key: baseTpl.baseStat, value: baseValue },
    affixes,
    legendaryEffect,
    setId,
    setName,
  };

  item.powerScore = calcItemPower(item);
  return item;
}

export function calcItemPower(item) {
  if (!item) return 0;
  const weights = {
    atk: 4.5, maxHp: 0.6, armor: 3.0,
    atkFlat: 4.5, atkPct: 6.0, hpFlat: 0.6, hpPct: 3.5, armorFlat: 3.0,
    critRate: 8.0, critDmg: 2.2, atkSpeedPct: 6.5, dodge: 5.0, lifesteal: 9.0,
    goldFind: 1.5, magicFind: 1.8, bleedDmgPct: 3.5, skillRadiusPct: 4.0,
    stunDmgPct: 3.5, armorToAtkPct: 4.5, moveSpeedPct: 4.5, pierceDmgPct: 3.8,
    markCritDmgPct: 3.2, dodgeHealPct: 7.0, maxMpFlat: 2.0, mpRegenFlat: 8.5,
    cdrPct: 7.5, chillDmgPct: 3.8,
    resFire: 3.0, resIce: 3.0, resLightning: 3.0, resPoison: 3.0, resAll: 9.0,
  };
  let score = (item.baseStat.value || 0) * (weights[item.baseStat.key] || 1);
  for (const a of item.affixes || []) {
    score += a.value * (weights[a.key] || 1);
  }
  score *= equipEnhanceMult(item.upgradeLevel || 0);
  if (item.legendaryEffect || item.mythicEffect) score += 95;
  if (item.rarity === 'mythic') score += 60 * (Math.max(1, Math.min(BALANCE.mythic.perfection.max, Math.floor(Number(item.perfection) || 1))) - 1);
  if (item.setId) score += 120;
  return Math.round(score);
}

export function getSalvageReward(item) {
  const rarityMult = { common: 1, magic: 2.2, rare: 5, legendary: 14, set: 18, mythic: 40 }[item.rarity] || 1;
  const gold = Math.round((5 + item.level * 3) * rarityMult);
  const dust = Math.max(1, Math.round((1 + item.level * 0.5) * rarityMult));
  return { gold, dust };
}

export function rerollItemAffixes(item, lockedIdx = -1) {
  if (!item) return null;
  const rarity = RARITIES[item.rarity] || RARITIES.common;
  const stage = Math.max(1, item.level || 1);
  const oldAffixes = (item.affixes || []).map((a) => ({ ...a }));
  const oldPower = calcItemPower(item);
  const locked = (lockedIdx >= 0 && lockedIdx < oldAffixes.length) ? oldAffixes[lockedIdx] : null;

  const affixCount = Math.max(locked ? oldAffixes.length : 1, randInt(rarity.affixes[0], rarity.affixes[1]));
  const itemCls = item.classReq || 'all';
  const eligibleAffixes = AFFIX_POOL.filter((a) => (!a.classReq || itemCls === 'all' || a.classReq === itemCls) && (!locked || a.key !== locked.key));
  const shuffledPool = sortAffixesByClassAndZone(eligibleAffixes, itemCls, stage);
  const newAffixes = [];
  if (locked) newAffixes.push({ ...locked });
  for (let i = 0; newAffixes.length < affixCount && i < shuffledPool.length; i++) {
    const a = shuffledPool[i];
    const rv = rollAffixValue(a, stage, item.tier || 0);
    const af = { key: a.key, label: a.label, unit: a.unit, value: rv.value };
    if (rv.perfect) af.perfect = true;
    newAffixes.push(af);
  }
  item.affixes = newAffixes;
  item.perfectCount = newAffixes.filter((x) => x.perfect).length;
  item.powerScore = calcItemPower(item);
  return { oldAffixes, oldPower, newPower: item.powerScore, locked };
}

/**
 * V333 單條詞綴重擲：只換第 idx 條，新詞綴不與其餘詞綴重複（鍵值不同）。
 * 回傳 { ok, old, neu, oldPower, newPower }；失敗（沒有可用詞綴）回傳 { ok:false }。
 */
export function rerollSingleAffix(item, idx) {
  if (!item || !Array.isArray(item.affixes) || idx < 0 || idx >= item.affixes.length) return { ok: false };
  const stage = Math.max(1, item.level || 1);
  const itemCls = item.classReq || 'all';
  const old = { ...item.affixes[idx] };
  const used = new Set(item.affixes.map((a, i) => (i === idx ? null : a.key)));
  const pool = AFFIX_POOL.filter((a) => (!a.classReq || itemCls === 'all' || a.classReq === itemCls) && !used.has(a.key) && a.key !== old.key);
  if (!pool.length) return { ok: false };
  const sorted = sortAffixesByClassAndZone(pool, itemCls, stage);
  // 取前段候選（職業／地區加權後的前 8 名）再隨機，避免永遠只抽到同一條
  const a = sorted[Math.floor(Math.random() * Math.min(8, sorted.length))];
  const rv = rollAffixValue(a, stage, item.tier || 0);
  const oldPower = calcItemPower(item);
  const neu = { key: a.key, label: a.label, unit: a.unit, value: rv.value };
  if (rv.perfect) neu.perfect = true;
  if (old.isGreater) neu.isGreater = false; // 大詞綴星標不會被帶到新詞綴
  item.affixes[idx] = neu;
  item.greaterCount = item.affixes.filter((x) => x.isGreater).length;
  item.perfectCount = item.affixes.filter((x) => x.perfect).length;
  item.rerollCount = (item.rerollCount || 0) + 1;
  item.powerScore = calcItemPower(item);
  return { ok: true, old, neu, oldPower, newPower: item.powerScore };
}

/** V333 重鑄：同部位、同職業限制換一個新底材，保留詞綴／稀有度／特效；強化等級依 keepPct 保留。 */
export function reforgeItem(item, keptUpgradeLevel = 0) {
  if (!item || !item.slot || item.rarity === 'mythic' || item.mythicId) return { ok: false, reason: 'unsupported' };
  const allBases = BASE_ITEMS[item.slot] || [];
  const cls = item.classReq || 'all';
  let bases = allBases.filter((b) => (b.classReq || 'all') === cls);
  if (!bases.length) bases = allBases.filter((b) => !b.classReq || b.classReq === 'all');
  if (!bases.length) return { ok: false, reason: 'nobase' };
  const stage = Math.max(1, item.level || 1);
  const rarity = RARITIES[item.rarity] || RARITIES.common;
  const tierRatio = Math.min(1, (stage - 1) / 90);
  const maxIdx = Math.min(bases.length - 1, Math.floor(tierRatio * bases.length) + 1);
  const minIdx = Math.max(0, maxIdx - 2);
  const oldName = item.name;
  const choices = bases.slice(minIdx, maxIdx + 1);
  const others = choices.filter((b) => !String(item.name || '').endsWith(b.name));
  const baseTpl = pickRandom(others.length ? others : choices);
  const levelFactor = 1 + (stage - 1) * 0.22;
  const baseValue = Math.max(1, tierScaleStat(baseTpl.baseStat, Math.round(baseTpl.baseVal * levelFactor * rarity.mult * (0.9 + Math.random() * 0.25)), item.tier || 0));
  const prefixLabel = item.rarity === 'set' ? '套裝・' : (item.rarity === 'legendary' ? '遠古・' : (item.rarity === 'rare' ? '精良・' : ''));
  const oldPower = calcItemPower(item);
  item.name = `${(item.tier || 0) > 0 ? `T${item.tier}・` : ''}${prefixLabel}${baseTpl.name}`;
  item.icon = baseTpl.icon;
  item.subType = baseTpl.subType || EQUIP_SLOTS[item.slot]?.label || item.subType;
  item.baseStat = { key: baseTpl.baseStat, value: baseValue };
  item.upgradeLevel = Math.max(0, Math.min(item.upgradeLevel || 0, keptUpgradeLevel));
  item.enhFails = 0;
  item.reforgeCount = (item.reforgeCount || 0) + 1;
  item.powerScore = calcItemPower(item);
  return { ok: true, oldName, newName: item.name, oldPower, newPower: item.powerScore };
}

export function generateBlackMarketItem(stage, playerClassId = 'warrior', forceRarity = null) {
  const ch = getChapterNum(stage);
  const slot = pickZoneWeightedSlot(stage);

  // 黑市貨架同步下修：Ch1~2 0% 傳說；Ch3~5 2%~4%；Ch6~10 8%~12%
  let legRate = 0;
  let rareRate = 0.18;
  if (ch >= 6) {
    legRate = 0.08 + (ch - 6) * 0.01;
    rareRate = 0.52;
  } else if (ch >= 3) {
    legRate = 0.02 + (ch - 3) * 0.01;
    rareRate = 0.34;
  }
  const r = Math.random();
  const rolledRarity = r < legRate ? 'legendary' : (r < legRate + rareRate ? 'rare' : 'magic');
  const rarityId = forceRarity || rolledRarity;
  const rarity = RARITIES[rarityId] || RARITIES.rare;

  const allBases = BASE_ITEMS[slot];
  const smartPool = allBases.filter((b) => !b.classReq || b.classReq === 'all' || b.classReq === playerClassId);
  const bases = (Math.random() < 0.85 && smartPool.length > 0) ? smartPool : allBases;
  const tierRatio = Math.min(1, (Math.max(1, stage) - 1) / 90);
  const maxIdx = Math.min(bases.length - 1, Math.floor(tierRatio * bases.length) + 1);
  const minIdx = Math.max(0, maxIdx - 2);
  const baseTpl = bases[randInt(minIdx, maxIdx)];

  const levelFactor = 1 + (stage - 1) * 0.22;
  const baseValue = Math.max(1, Math.round(baseTpl.baseVal * levelFactor * rarity.mult * (0.95 + Math.random() * 0.25)));
  const affixCount = randInt(rarity.affixes[0], rarity.affixes[1]);
  const itemCls = baseTpl.classReq || 'all';
  const eligibleAffixes = AFFIX_POOL.filter((a) => !a.classReq || itemCls === 'all' || a.classReq === itemCls);
  const shuffledPool = sortAffixesByClassAndZone(eligibleAffixes, itemCls === 'all' ? playerClassId : itemCls, stage);
  const affixes = [];
  for (let i = 0; i < affixCount && i < shuffledPool.length; i++) {
    const a = shuffledPool[i];
    const rawVal = randInt(a.min, a.max) + (stage - 1) * a.scalePerLvl;
    const val = Math.max(1, Math.round(rawVal * (0.9 + Math.random() * 0.3)));
    affixes.push({ key: a.key, label: a.label, unit: a.unit, value: val });
  }
  let legendaryEffect = null;
  if (rarityId === 'legendary') {
    const legPool = LEGENDARY_EFFECTS.filter((le) => le.classReq === 'all' || itemCls === 'all' || le.classReq === itemCls);
    legendaryEffect = pickRandom(legPool.length > 0 ? legPool : LEGENDARY_EFFECTS);
  }
  let setId = null, setName = null;
  if (rarityId === 'set') {
    const targetCls = (itemCls && itemCls !== 'all') ? itemCls : playerClassId;
    const _archPool = CLASS_ARCHETYPE_SETS[targetCls] || [`set_${targetCls}`];
    const setKey = _archPool[Math.floor(Math.random() * _archPool.length)] || 'set_abyss';
    setId = setKey;
    setName = SET_DEFINITIONS[setKey].name;
  }
  const prefixLabel = rarityId === 'set' ? '黑市・套裝' : (rarityId === 'legendary' ? '黑市・遠古' : (rarityId === 'rare' ? '黑市・精良' : '黑市・'));
  const item = {
    uid: `item_${++itemUidCounter}_${Math.random().toString(36).slice(2, 6)}`,
    name: `${prefixLabel}${baseTpl.name}`,
    icon: baseTpl.icon,
    slot,
    classReq: itemCls,
    subType: baseTpl.subType || EQUIP_SLOTS[slot].label,
    rarity: rarityId,
    level: stage,
    upgradeLevel: 0,
    baseStat: { key: baseTpl.baseStat, value: baseValue },
    affixes,
    legendaryEffect,
    setId,
    setName,
  };
  item.powerScore = calcItemPower(item);
  return item;
}


// v239: 鐵匠流派淬火鍛造（最多淬火 5 次，每次自選定手冊賦予 2 條專屬流派詞綴）
export function temperItem(item, manualId) {
  if (!item) return { ok: false, msg: '請先選擇裝備' };
  const manual = TEMPERING_MANUALS[manualId];
  if (!manual) return { ok: false, msg: '未知的淬火手冊' };
  const used = Number(item.temperCount || 0);
  if (used >= 5) return { ok: false, msg: '此裝備已達淬火上限（5/5 次）' };
  const pool = [...manual.pool];
  const rolled = [];
  for (let i = 0; i < 2 && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const tpl = pool.splice(idx, 1)[0];
    const val = Math.round((tpl.min + Math.random() * (tpl.max - tpl.min)) * 10) / 10;
    rolled.push({ key: tpl.key, label: tpl.label, value: val, unit: tpl.unit, isTempered: true });
  }
  item.temperedAffixes = rolled;
  item.temperCount = used + 1;
  return { ok: true, dustCost: manual.dustCost, rolled, remain: 5 - item.temperCount };
}
