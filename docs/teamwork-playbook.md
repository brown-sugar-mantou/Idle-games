# `/teamwork` 多代理並行作業手冊（Idle-games V398+）

本手冊提供《無限深淵》使用 `/teamwork` 啟動多個 AI 代理並行推進任務的**操作指南**與**可直接複製貼上的啟動模板**。所有代理皆會自動遵循倉庫根目錄的 `AGENTS.md`（T0～T5 檔案所有權與硬規則）。

---

## 一、使用前必知（30 秒掌握）

1. **`/teamwork` 是使用者觸發的斜線指令**：直接在對話框輸入 `/teamwork` 加上下方的任務指令包即可啟動多代理團隊。
2. **為什麼不會互相撞檔？**
   - 所有代理都被鎖定在 `AGENTS.md` 規範的 **T0～T5 獨佔路徑** 內。
   - **開發期全員禁止修改 `?v=`**，徹底消除 121 檔版號衝突。
   - 所有代理交工前強制跑 `npm run check:version` 與所屬軌道的 `npm run test:track -- <track>`，整合前由單一窗口跑全量 `npm run test:logic`。
3. **本機若需同時開多個 Playwright 瀏覽器測試**：請為不同代理分配不同連接埠（例如 T1 用 `PORT=8081`、T3 用 `PORT=8082`、T4 用 `PORT=8083`），避免搶佔 `8080`。

---

## 二、快速指令包 A：Phase 1 熱點拆解與工程瘦身（推薦首次執行）

這套指令會讓多個代理**零衝突並行**拆解專案最大的維護瓶頸，完成後日常開發的並行效率會翻倍。直接複製貼到聊天室即可：

```text
/teamwork 請先詳讀專案根目錄的 AGENTS.md，嚴格遵守 T0–T5 檔案所有權與「開發期嚴禁修改 ?v=」規則，分波次並行執行 Idle-games Phase 1 優化工程：

【Wave 1 — 互不重疊的多軌道並行】
- Worker T0（基建與倉庫衛生）：
  1. 檢查並清理根目錄殘留雜檔 `372`，確認無任何程式碼引用後刪除。
  2. 新增 `.github/workflows/ci.yml`，在 PR 與 push main 時自動執行 `npm run check:version` 與 `npm run test:logic`。
  3. 僅操作 `.github/**`、`package.json`、`tools/release/**` 與雜檔 `372`。
  4. 完工標準：`npm run check:version` 與 `npm run test:logic` 全綠。

- Worker T1（BattleScene 獨立子控制器抽離）：
  1. 僅操作 `src/scenes/BattleScene.js` 與新建立的 `src/combat/controllers/` 目錄。
  2. 從 `BattleScene.js` 抽離兩個低耦合子控制器：`LootFieldController.js`（地面掉寶光束、撿取、磁吸）與 `BattleModeController.js`（副本與無盡塔流程），維持所有既有公開方法簽名與行為 100% 不變。
  3. 完工標準：`npm run check:version` 與 `npm run test:track -- t1` 全綠，無新增 `window.__*`。

- Worker T4（UI 與 CSS 內嵌補丁整理）：
  1. 僅操作 `index.html`、`src/ui/hudOverhaul.css`、`src/ui/secondaryModals.css`（不可動 `?v=`）。
  2. 將 `index.html` 內嵌的三段 `<style id="v278-...">`、`<style id="v291-...">`、`<style id="v294-...">` 乾淨搬遷至外部 CSS 並保留原始優先權與外觀一致。
  3. 產出 `DashboardUI.js` 拆解盤點清單（標註可抽離的分頁模組與行號），供下一波次使用。
  4. 完工標準：`npm run check:version` 通過，頁面載入與版面無回歸。

- Worker T5（劇情雙檔與資產健康檢查）：
  1. 僅操作 `docs/**`、`tools/story/**`（唯讀盤點 `assets/**` 與 `src/data/story/**`）。
  2. 盤點 `BattleScene.js` / `SpriteWhiteCleaner.js` 是否仍有舊版 `atlas_<職業>.png` 實際使用，以及 `src/data/story/isekai/*.js` 與 `.json` 雙檔去重可行性，產出報告 `docs/asset-cleanup-plan.md`。
  3. 完工標準：`npm run test:track -- t5` 全綠。

【Wave 2 — 統一驗收（等 Wave 1 全數回報後執行）】
- 由單一整合檢查員執行完整 `npm run check:version` + `npm run test:logic`，彙整所有軌道變更摘要與測試報告回報給我。本次先不要執行 `release:bump`，等我確認後再發版。
```

---

## 三、快速指令包 B：日常新功能開發多工模板（隨時填空使用）

以後要同時推進多項遊戲更新（例如「穿越系統新批次 + 劇情文案 + UI 面板 + 戰鬥優化」），只要填入 `【...】` 內容貼出即可：

```text
/teamwork 請先詳讀專案根目錄的 AGENTS.md，嚴格遵守 T0–T5 檔案所有權與「開發期禁止動 ?v=」規則，依以下分配並行開發：

【Wave 0（若有跨軌道契約變動才啟用，否則略過）】
- 契約變更：【填寫是否需新增 saveSystem 欄位 / HookBus 掛鉤 / featureFlags，無則寫「無」】

【Wave 1（多軌道並行，各自僅修改獨佔目錄）】
- Worker T2（純邏輯／系統實作）：【填寫需求，例：實作 S6 第 3 批系統於 src/systems/impl/storyBatch3.js 並補齊 tools/qa/isekai_story3.mjs】
- Worker T1（戰鬥／VFX 表現）：【填寫需求，例：調整某職業技能 VFX 或首領機制】
- Worker T4（UI 面板與樣式）：【填寫需求，例：新增或調整某個彈窗／HUD 顯示，不直接改寫 gameState】
- Worker T5（劇情與美術管線）：【填寫需求，例：匯入新一章劇情文案並通過 tools/story/validate.mjs】

【Wave 2（單一窗口整合與回歸驗證）】
- 等 Wave 1 各自通過 `npm run test:track -- <軌道>` 後，由單一整合代理負責將新模組接進 `src/main.js`（如有需要）。
- 執行完整 `npm run check:version` 與 `npm run test:logic`，確認全部 42 項純邏輯測試通過後向我回報。
```

---

## 四、快速指令包 C：發版前統一升版與回歸驗收

所有功能波次合併完成、準備推送 GitHub Pages 前，使用單一代理收尾（切勿並行）：

```text
請依 AGENTS.md 的 Wave 3 發布規範執行本次發版準備：
1. 先跑 `npm run test:logic` 與 `npm run check:version` 確認基線全綠。
2. 執行 `npm run release:bump -- --dry-run` 檢查預計變更的檔案清單與新版本號。
3. 確認無誤後執行 `npm run release:bump -- --next` 統一更新 `?v=` 與 `README.md` 版本號。
4. 升版後重跑 `npm run check:version`、`npm run test:logic` 與 `node tools/sim/run_all.mjs --root . --ver <新版號>`。
5. 列出完整測試結果與變更摘要，等我確認後再 push。
```

---

## 五、軌道與測試對照速查表

| 軌道 | 測試指令 | 涵蓋範圍 |
|---|---|---|
| `t1` | `npm run test:track -- t1` | `autoorder`、`bossphase`、`dir12`、`resist`、`skilltier` |
| `t2` | `npm run test:track -- t2` | `logic`、`loot_nan`、`death`、`guide`、`login`、`respec`、`savesize`、`oldsave`、`stack` 及全部 17 支 `isekai_*.mjs` |
| `t3` | `npm run test:track -- t3` | `townnav`、`townlayout`、`party`、`mpcrowd`、`townbgm`、`leaderboard` |
| `t5` | `npm run test:track -- t5` | `tools/story/validate.mjs`、`story`、`story_r7`、`story_import` |
| 全量 | `npm run test:logic` | 以上全部純邏輯測試＋劇情驗證一次跑完 |
