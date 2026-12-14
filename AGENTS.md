# AGENTS.md — 《無限深淵》（Idle-games）多代理與分工協作規範

本文件是所有人類開發者與 AI 代理（包含 `/teamwork` 多代理團隊）在 `Idle-games` 倉庫中作業的最高指導規範。開始修改任何檔案前，必須先確認自己的 **軌道（Track）** 與 **檔案所有權邊界**。

---

## 一、五條不可違反的協作鐵律（Hard Rules）

1. **開發期嚴禁修改 `?v=NNN` 版號**
   - 本專案採原生 ES Modules 並透過 `?v=` 控管瀏覽器快取。
   - **任何日常功能／修正／重構任務，一律沿用現行版本號**（以 `index.html` 中 `src/main.js?v=NNN` 為準），**禁止手動批量升版**。
   - 升版僅能由 **T0 發布窗口** 在所有任務合併並驗證通過後，執行 `npm run release:bump -- --next` 單次完成。
   - 新增的 `import` 語句必須加上現行 `?v=<目前版號>`，並通過 `npm run check:version` 驗證。
2. **嚴格遵守軌道檔案所有權（No Cross-Track Edits）**
   - 每位代理只允許修改自己被分派軌道的獨佔路徑（見第二節）。
   - 若需要修改其他軌道的介面、或需要更動四大熱點檔（`src/main.js`、`src/scenes/BattleScene.js`、`src/ui/DashboardUI.js`、`style.css`），必須回報協調者安排在「契約前置波」或「整合波」由單一窗口修改，**不可兩位代理同時改同一支檔**。
3. **禁止新增 `window.__*` 全域狀態**
   - 不可再往 `window` 掛載新的全域狀態或跨模組事件旗標；請透過既有入口（如 `src/systems/runtime.js` 的 `sysEmit`、`src/config/featureFlags.js`）或顯式傳參溝通。
4. **零循環依賴與純邏輯隔離**
   - 維持全庫 **0 循環依賴（Circular Imports = 0）**。
   - `src/logic/**`、`src/systems/**`、`src/data/**` 必須保持純 JS，**嚴禁依賴 `window` DOM 或 `Phaser` 實例**，確保所有純邏輯 `.mjs` 測試能在無瀏覽器的 Node 環境直接跑通。
5. **大功能一律走 Feature Flag 隔離**
   - 跨多批次的功能（例如 `isekai` 穿越重構）必須掛在 `src/config/featureFlags.js` 下，旗標關閉時須保證舊版行為與既有 127 支 QA 測試完全不變。

---

## 二、6 條分工軌道與檔案所有權矩陣（T0–T5）

| 軌道 | 職責領域 | 獨佔可寫路徑（Owned Paths） | 必過驗證門檻（QA Gate） |
|---|---|---|---|
| **T0 基建／發布** | 測試總管、CI、升版腳本、共用契約與規範、整合收尾 | `AGENTS.md`、`package.json`、`.github/**`、`tools/release/**`、`tools/qa/run_logic_all.mjs`、`tools/qa/eslint.config.mjs`、`src/config/**` | `npm run check:version`、`npm run test:logic`、`npm run test:story` |
| **T1 戰鬥／VFX** | 戰鬥場景、6 職業戰鬥技能、怪物技能 AI、12 向動畫、特效導演 | `src/scenes/BattleScene.js`、`src/scenes/CameraZoomHelper.js`、`src/combat/**`、`src/vfx/**`、`src/audio/BattleSfxEngine.js` | `npm run test:track -- t1` + 相關 Playwright 戰鬥測試 |
| **T2 邏輯／系統** | 屬性、裝備、強化、符文、輪迴、存檔結構、30 開局系統實作、平衡模擬 | `src/logic/**`、`src/systems/**`、`src/data/{balance,items,runes,pets,classes,novice,skillTree,keystonesExtra,secondMechanic,monsters,instances,questPool,achievements,achievementsExtra,loginRewards,cosmetics,leaderboard,guideSteps,announcements,*Skills}.js`、`src/data/systems/**`、`tools/sim/**` | `npm run test:track -- t2`（含 `logic`、`stack`、`oldsave`、`savesize`、`isekai_*`） |
| **T3 主城／連線** | 王都廣場、十章主城、A* 導航、NPC 巡邏、Firebase 認證與同步、榜單 | `src/scenes/TownScene.js`、`src/town/**`、`src/net/**`、`src/auth/**`、`src/data/towns/**`、`src/audio/TownBgmEngine.js` | `npm run test:track -- t3`（`townnav`、`townlayout`、`party`、`mpcrowd`、`townbgm`、`leaderboard`） |
| **T4 UI／樣式** | DOM 面板、彈窗、HUD、Tooltips、認證與劇情介面、CSS 樣式 | `src/ui/**`、`style.css`、`index.html`（禁止手改 `?v=`） | `npm run check:version` + 瀏覽器 `layout.js` / `overlap.js` / `drawerclick.js` |
| **T5 劇情／美術** | 主線／支線／穿越劇本、素材與圖集工具、主城切圖管線 | `src/data/story/**`、`assets/**`、`tools/{art,npc,story,town,town-editor}/**`、`docs/**` | `npm run test:track -- t5`（`validate.mjs`、`story`、`story_r7`、`story_import`） |

### 四大衝突熱點檔（Hotspot Files）特別規則
以下 4 支檔案歷史體積大、跨模組扇出高，**同一波次只允許 1 位代理修改**：
- `src/main.js`（3,685 行）→ 預設由 **協調者／T0 整合波** 接線，或於重構波次專責拆分
- `src/scenes/BattleScene.js`（4,460 行）→ **僅限 T1**
- `src/ui/DashboardUI.js`（2,652 行）→ **僅限 T4**
- `style.css`（4,435 行）→ **僅限 T4**（新增樣式請優先放在元件專屬 CSS，禁止新增非必要的 `!important`）

---

## 三、標準作業波次（Multi-Agent Wave Protocol）

多代理協作一律採用 **四波段流水線**，避免互相覆蓋：

1. **Wave 0（契約前置）**：若需求需改動存檔欄位（`saveSystem.js`）、`HookBus` 掛鉤（`src/systems/CheatSystemRegistry.js`）或 Feature Flag，先由單一代理改好契約並通過 `npm run test:logic`。
2. **Wave 1（軌道並行實作）**：`T1`～`T5` 依上表獨佔路徑同步開工；各自補齊對應單元測試。
3. **Wave 2（熱點接線與整合）**：由單一整合代理將各軌道新模組接入 `src/main.js`／`index.html` 等共用入口，執行全量 `npm run test:logic` 與對應 Playwright 測試（多視窗並行跑瀏覽器測試時請指定不同 `PORT`，如 `PORT=8081`、`PORT=8082`）。
4. **Wave 3（統一發版升版）**：確認全綠後，由 T0 執行 `npm run release:bump -- --next` 統一更新 `?v=` 並再跑一次 `npm run test:logic`＋`npm run check:version`。

---

## 四、標準驗證指令（所有代理交工前必跑）

```bash
# 1. 檢查全庫 ?v= 版號一致性（確保無殘留舊版或誤升版）
npm run check:version

# 2. 依自己所屬軌道跑快速純邏輯回歸（2～10 秒）
npm run test:track -- t1   # 戰鬥／12向／抗性／首領階段
npm run test:track -- t2   # 存檔／數值／強化／系統掛鉤／isekai 全邏輯
npm run test:track -- t3   # 主城導航／版面／多人／組隊／BGM／榜單
npm run test:track -- t5   # 劇情資料檢查／主線／職業回聲／匯入驗證

# 3. 整合前跑全量純邏輯回歸（全部 41 支 .mjs 測試 + 劇情驗證）
npm run test:logic

# 4. 發版升版（僅限 Wave 3，先用 --dry-run 預覽）
npm run release:bump -- --dry-run
npm run release:bump -- --next
```

> 詳細的 `/teamwork` 多代理啟動指令模板與實戰工作流，請見 `docs/teamwork-playbook.md`。
