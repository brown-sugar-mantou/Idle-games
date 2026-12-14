import { BASE_ITEMS } from '../../data/items.js?v=398';
import { equipEnhanceMult } from '../../logic/enhanceSystem.js?v=398';
import { UniversalTooltip } from '../UniversalTooltip.js?v=398';

export const STAT_LABELS = {
  atkFlat: '攻擊力',
  atkPct: '攻擊加成',
  hpFlat: '最大生命',
  hpPct: '生命加成',
  armorFlat: '護甲',
  critRate: '暴擊率',
  critDmg: '暴擊傷害',
  atkSpeedPct: '攻速',
  dodge: '閃避',
  lifesteal: '吸血',
  goldFind: '金幣掉落',
  magicFind: '掉寶率',
  bleedDmgPct: '流血增傷',
  skillRadiusPct: '技能範圍',
  stunDmgPct: '對暈眩增傷',
  armorToAtkPct: '護甲轉攻擊',
  moveSpeedPct: '移動速度',
  pierceDmgPct: '穿透箭增傷',
  markCritDmgPct: '對印記暴傷',
  dodgeHealPct: '閃避回血',
  maxMpFlat: '最大魔力',
  mpRegenFlat: '每秒回魔',
  cdrPct: '冷卻縮減',
  chillDmgPct: '對冰寒增傷',
  resFire: '火焰抗性', resIce: '冰霜抗性', resLightning: '雷電抗性', resPoison: '劇毒抗性', resAll: '全元素抗性',
  holyDmgPct: '聖光增傷',
  thornsPct: '格檔反傷',
  stunDurPct: '暈眩延長',
  blockHealPct: '聖盾回血',
  summonDmgPct: '召喚物增傷',
  boneDmgPct: '白骨增傷',
  corpseRadiusPct: '屍爆範圍',
  killEssence: '擊殺回魂',
  poisonDmgPct: '劇毒增傷',
  comboCritDmgPct: '連擊暴傷',
  dodgeShadow: '閃避回影能',
  moveAtkSpdPct: '移動攻速',
};

export function resolveItemIcon(item) {
  if (item.icon) return item.icon;
  const list = BASE_ITEMS[item.slot] || [];
  const matched = list.find((b) => item.name.includes(b.name));
  if (matched) return matched.icon;
  return `./assets/items/${item.slot}_0.png`;
}

export function collectItemStatMap(item) {
  const map = {};
  if (!item) return map;
  const upgMult = equipEnhanceMult(item.upgradeLevel || 0);
  if (item.baseStat) {
    map[item.baseStat.key] = (map[item.baseStat.key] || 0) + Math.round(item.baseStat.value * upgMult);
  }
  for (const af of item.affixes || []) {
    map[af.key] = (map[af.key] || 0) + Math.round(af.value * upgMult * 10) / 10;
  }
  return map;
}

export function showCompareTooltip(e, item, isEquipped, state) {
  if (!item) return;
  UniversalTooltip.showItem(e, item, isEquipped, state);
}

export function moveCompareTooltip(e) {
  UniversalTooltip.move(e);
}

export function hideCompareTooltip() {
  UniversalTooltip.hide();
  document.getElementById('diablo-tooltip')?.classList.add('hidden');
}
