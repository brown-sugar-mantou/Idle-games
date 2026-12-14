// V363：主線資料總表。新增章節 = 新增 chN.js 並在這裡加進 CHAPTERS。
import { CH0 } from './ch0.js?v=400';
import { CH1 } from './ch1.js?v=400';
import { CH2, CH3, CH4, CH5, CH6, CH7, CH8, CH9, CH10 } from './ch2to10.js?v=400';
import { CH11 } from './ch11.js?v=400';
import { SIDE1, SIDE2, SIDE3, SIDE4, SIDE5, SIDE6, SIDE7, SIDE8, SIDE9, SIDE10, SIDE_ROYAL } from './side.js?v=400';

import { CLASS_CHAPTERS } from './class.js?v=400';
import { ECHO1, ECHO2 } from './echo.js?v=400';

export const CHAPTERS = [CH0, CH1, CH2, CH3, CH4, CH5, CH6, CH7, CH8, CH9, CH10, CH11, SIDE1, SIDE2, SIDE3, SIDE4, SIDE5, SIDE6, SIDE7, SIDE8, SIDE9, SIDE10, SIDE_ROYAL, ...CLASS_CHAPTERS, ECHO1, ECHO2];
export const QUESTS = CHAPTERS.flatMap((c) => c.quests);
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
export const DIALOGUES = Object.assign({}, ...CHAPTERS.map((c) => c.dialogues || {}));
export const LORE = Object.assign({}, ...CHAPTERS.map((c) => c.lore || {}));
export const LORE_TOTAL = 30;                      // 十章 × 3 片（世界之書）
export const MOODS = ['flat', 'worried', 'angry', 'smile', 'awe'];
