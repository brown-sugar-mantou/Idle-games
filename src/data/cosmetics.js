// V342 階段 7.4／7.5：外觀（角色光環、名片外框）。純外觀，不影響任何戰鬥數值。
// 解鎖條件 unlock：{ rebirth:N } 輪迴次數、{ tier:N } 已解鎖深淵階級、{ ach:'成就編號' } 已領取成就、{ flag:'旗標' } 帳號旗標（週首領／限時挑戰通關）
export const AURAS = [
  { id: 'aura_ember',  name: '餘燼之環',   color: 0xf97316, unlock: { rebirth: 1 },  hint: '完成 1 次輪迴' },
  { id: 'aura_frost',  name: '霜華之環',   color: 0x7dd3fc, unlock: { rebirth: 5 },  hint: '完成 5 次輪迴' },
  { id: 'aura_storm',  name: '雷鳴之環',   color: 0xfde047, unlock: { rebirth: 10 }, hint: '完成 10 次輪迴' },
  { id: 'aura_void',   name: '虛空之環',   color: 0xa78bfa, unlock: { rebirth: 25 }, hint: '完成 25 次輪迴' },
  { id: 'aura_abyss',  name: '深淵之環',   color: 0xf43f5e, unlock: { rebirth: 50 }, hint: '完成 50 次輪迴' },
  { id: 'aura_dawn',   name: '黎明之環',   color: 0xfef3c7, unlock: { rebirth: 100 }, hint: '完成 100 次輪迴' },
  { id: 'aura_t4',     name: '青輝階環',   color: 0x34d399, unlock: { tier: 4 },     hint: '解鎖深淵階級 T4' },
  { id: 'aura_t8',     name: '赤焰階環',   color: 0xef4444, unlock: { tier: 8 },     hint: '解鎖深淵階級 T8' },
  { id: 'aura_t16',    img: './assets/story/cosmetics/aura_t16.webp?v=399',  name: '至尊階環',   color: 0xfacc15, unlock: { tier: 16 },    hint: '解鎖深淵階級 T16' },
  { id: 'aura_myth',   img: './assets/story/cosmetics/aura_myth.webp?v=399', name: '神話收藏環', color: 0xfb7185, unlock: { ach: 'x_mythic_owned_3' }, hint: '收集 10 種神話暗金（成就）' },
  { id: 'aura_weekly', name: '週王討伐環', color: 0x38bdf8, unlock: { flag: 'weekly_any' }, hint: '擊敗任一週首領' },
  { id: 'aura_voidseat', img: './assets/story/cosmetics/aura_voidseat.webp?v=399', name: '虛位之環', color: 0xe9d5ff, unlock: { flag: 'story_void' }, hint: '完成主線終章「虛位」' },
  { id: 'aura_cls_paladin', img: './assets/story/cosmetics/aura_cls_paladin.webp?v=399', name: '改寫的誓約', color: 0xfde047, unlock: { flag: 'cls_paladin' }, hint: '完成聖殿騎士個人篇' },
  { id: 'aura_cls_mage', img: './assets/story/cosmetics/aura_cls_mage.webp?v=399', name: '刻度之環', color: 0x60a5fa, unlock: { flag: 'cls_mage' }, hint: '完成秘法師個人篇' },
  { id: 'aura_cls_ranger', img: './assets/story/cosmetics/aura_cls_ranger.webp?v=399', name: '無聲的腳印', color: 0x4ade80, unlock: { flag: 'cls_ranger' }, hint: '完成暗影遊俠個人篇' },
  { id: 'aura_echo8', img: './assets/story/cosmetics/aura_echo8.webp?v=399', name: '第八刻度', color: 0xfbbf24, unlock: { flag: 'echo_t8' }, hint: '完成回聲篇 T8' },
  { id: 'aura_chal',   name: '試煉者之環', color: 0x4ade80, unlock: { flag: 'challenge_any' }, hint: '通關任一限時挑戰' },
];

// 名片外框：輪迴每 10 次一個（共 10 個，自動產生）＋ 特殊外框
const RB_COLORS = ['#a8a29e', '#86efac', '#7dd3fc', '#c4b5fd', '#f9a8d4', '#fcd34d', '#fb923c', '#f87171', '#e879f9', '#fef08a'];
export const FRAMES = [
  ...RB_COLORS.map((c, i) => ({ id: `frame_rb${(i + 1) * 10}`, name: `輪迴 ${(i + 1) * 10} 外框`, css: c, unlock: { rebirth: (i + 1) * 10 }, hint: `完成 ${(i + 1) * 10} 次輪迴`, glow: i >= 4 })),
  { id: 'frame_t8',     name: '深淵八階外框', css: '#ef4444', unlock: { tier: 8 },  hint: '解鎖深淵階級 T8', glow: true },
  { id: 'frame_t16',    img: './assets/story/cosmetics/frame_t16.webp?v=399',    name: '深淵君王外框', css: '#facc15', unlock: { tier: 16 }, hint: '解鎖深淵階級 T16', glow: true },
  { id: 'frame_mythic', img: './assets/story/cosmetics/frame_mythic.webp?v=399', name: '神話收藏外框', css: '#fb7185', unlock: { ach: 'x_mythic_owned_7' }, hint: '集齊 32 種神話暗金', glow: true },
  { id: 'frame_codex',  name: '圖鑑達人外框', css: '#38bdf8', unlock: { ach: 'x_cdx_monster_3' }, hint: '怪物圖鑑 100%', glow: false },
  { id: 'frame_weekly', name: '週王討伐外框', css: '#22d3ee', unlock: { flag: 'weekly_any' }, hint: '擊敗任一週首領', glow: true },
  { id: 'frame_login30',  name: '三十日簽到外框', css: '#fbbf24', unlock: { ach: 'x_login_streak_1' }, hint: '連續簽到 30 天', glow: true },
  { id: 'frame_login100', name: '百日不輟外框', css: '#f97316', unlock: { ach: 'x_login_streak_2' }, hint: '連續簽到 100 天', glow: true },
  { id: 'frame_voidseat', img: './assets/story/cosmetics/frame_voidseat.webp?v=399', name: '虛位之證外框', css: '#e9d5ff', unlock: { flag: 'story_void' }, hint: '完成主線終章「虛位」', glow: true },
  { id: 'frame_cls_warrior', img: './assets/story/cosmetics/frame_cls_warrior.webp?v=399', name: '無名老兵外框', css: '#f87171', unlock: { flag: 'cls_warrior' }, hint: '完成狂戰士個人篇', glow: true },
  { id: 'frame_cls_necro', img: './assets/story/cosmetics/frame_cls_necro.webp?v=399', name: '不眠者外框', css: '#c084fc', unlock: { flag: 'cls_necro' }, hint: '完成死靈法師個人篇', glow: true },
  { id: 'frame_cls_assassin', img: './assets/story/cosmetics/frame_cls_assassin.webp?v=399', name: '收刃外框', css: '#fb7185', unlock: { flag: 'cls_assassin' }, hint: '完成影刃刺客個人篇', glow: true },
  { id: 'frame_echo16', img: './assets/story/cosmetics/frame_echo16.webp?v=399', name: '十六刻度外框', css: '#fef3c7', unlock: { flag: 'echo_t16' }, hint: '完成回聲篇 T16', glow: true },
  { id: 'frame_chal',   name: '試煉者外框',   css: '#4ade80', unlock: { flag: 'challenge_any' }, hint: '通關任一限時挑戰', glow: true },
];

export const COSMETIC_BY_ID = Object.fromEntries([...AURAS, ...FRAMES].map((c) => [c.id, c]));
