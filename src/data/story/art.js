// V368：已提供的美術清單（檔案在 assets/story/，由 tools/story/pack_art.py 從 art/story 縮製）。
// 沒列在這裡的就用備案（沒有標題卡＝直接進對白；沒有揭露圖＝只有對白；沒有碎片圖＝只有文字）。補圖後把 id 加進來就會自動啟用。
export const ART = {
  cards: ['prologue', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10', 'finale', 'echo'],
  reveals: ['finale', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10'],
  frags: Array.from({ length: 10 }, (_, c) => [1, 2, 3].map((k) => `ch${c + 1}_${k}`)).flat(),
  stamps: Array.from({ length: 10 }, (_, c) => `ch${c + 1}`),
  icons: ['main', 'class', 'echo', 'lore'],
  elems: ['fire', 'ice', 'lightning', 'poison', 'all'],   // 元素圖示 ui/icon_elem_<x>.webp
};
export const artUrl = (kind, id) => `./assets/story/${kind}/${id}.webp?v=399`;
