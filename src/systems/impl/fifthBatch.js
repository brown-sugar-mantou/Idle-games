// V387 M1b 第五批：死亡回溯印記、全能適應、寵物共鳴。掛鉤只回傳設定值，狀態（層數、計時）放在 BattleScene。
import { registerImpl } from '../CheatSystemRegistry.js?v=400';

// 死亡回溯印記（onDeath）：每次戰死疊 1 層「殘響」，每層傷害 +6%，每章最多 3 層（+18%）；進入下一章時歸零
// （原設計「保留該層熟練」：本遊戲沒有關卡熟練度，改成殘響增傷。死亡的懲罰本身不變）
export const DEATH_ECHO = { perStackPct: 6, maxStacks: 3 };
registerImpl('death_echo', { hooks: { onDeath: () => ({ echo: { ...DEATH_ECHO } }) } });

// 全能適應（onDamageTaken）：每受到一次某類型（物理或各元素）傷害，之後同類型傷害 −3%，最多 −15%；8 秒沒再受到該類型則歸零
export const ADAPTIVE_ALL = { perHitPct: 3, maxPct: 15, windowMs: 8000 };
registerImpl('adaptive_all', { hooks: { onDamageTaken: (ctx) => ({ adapt: { type: ctx.elem || 'phys', ...ADAPTIVE_ALL } }) } });

// 寵物共鳴（onTick）：出戰寵物自動攻擊的冷卻 −15%
export const PET_RESONANCE = { cdMult: 0.85 };
registerImpl('pet_resonance', { hooks: { onTick: () => ({ petCdMult: PET_RESONANCE.cdMult }) } });
