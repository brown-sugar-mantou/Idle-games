// V391 S2a：存檔槽。傳統模式（槽 0）與穿越重構（槽 1，旗標 isekai）使用各自獨立的本機鍵與雲端文件，互不覆蓋。
// 旗標關閉時永遠回傳槽 0 的原有鍵名，行為與 V380 相同。
import { isFeatureOn } from '../config/featureFlags.js?v=399';

const BASE_KEY = 'desk_diablo_idle_save_v1';

export function getSaveSlot() { return isFeatureOn('isekai') ? 1 : 0; }
export function localSaveKey(slot = getSaveSlot()) { return slot === 1 ? `${BASE_KEY}_isekai` : BASE_KEY; }
// 雲端文件 ID：槽 0 沿用 uid（舊資料不動）；槽 1 為 `${uid}__isekai`（Firestore 規則需允許此 ID，見 docs）
export function cloudDocId(uid, slot = getSaveSlot()) { return slot === 1 ? `${uid}__isekai` : uid; }
