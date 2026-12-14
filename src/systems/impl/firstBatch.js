// V382 M1b：第一批接進遊戲的 3 個代表系統（戰鬥型、經濟型、強化型）。
// 數值對應 src/data/systems/simModels.js 與 docs/isekai-systems-30.md；系統階級（tier 0～9）隨章節成長，封頂值固定。
import { registerImpl } from '../CheatSystemRegistry.js?v=399';

// 吸血契約（onAttack）：命中吸血，上限 8%
export const BLOOD_PACT_CAP = 8;
registerImpl('blood_pact', {
  hooks: {
    onAttack: (ctx, api) => ({ lifestealPct: Math.min(BLOOD_PACT_CAP, 4 + api.tier * 0.45) }),
  },
});

// 金幣磁場（onDrop）：擊殺金幣 +10%～+20%，不影響裝備掉落
export const GOLD_MAGNET_CAP = 20;
registerImpl('gold_magnet', {
  hooks: {
    onDrop: (ctx, api) => (ctx.kind === 'gold' ? { goldPct: Math.min(GOLD_MAGNET_CAP, 10 + api.tier * (10 / 9)) } : null),
  },
});

// 強化保底儀（onEnhance）：強化失敗不降級（階級 4 起連突破階段也保護）；強化金幣 ×1.5
export const ENHANCE_GUARD_COST_MULT = 1.5;
registerImpl('enhance_guard', {
  hooks: {
    onEnhance: (ctx, api) => {
      if (ctx.phase === 'cost') return { goldMult: ENHANCE_GUARD_COST_MULT };
      if (ctx.phase === 'fail') return { noDemote: ctx.breakthrough ? api.tier >= 4 : true };
      return null;
    },
  },
});
