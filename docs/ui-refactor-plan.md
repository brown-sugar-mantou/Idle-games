# UI & CSS Wave 2 重構藍圖（`DashboardUI.js` 拆分 × `@layer` 去 `!important`）

> **對應軌道**：T4（UI／樣式）
> **基線版號**：`V398`（Wave 1 已將 `index.html` 3 段 inline `<style>` 抽離至 `src/ui/hudPatches.css?v=398`）
> **硬性約束**：依 `AGENTS.md`，開發期沿用現行 `?v=` 版號；`DashboardUI.js` 拆分須維持既有公開方法簽名與 prototype 掛鉤相容性，不得新增 `window.__*` 全域狀態。

---

## 一、`src/ui/DashboardUI.js` Wave 2 拆分藍圖（`src/ui/panels/*`）

### 1. 現況盤點（2,652 行，42 個方法，33 條 `import`）

`DashboardUI.js` 同時承擔「多開視窗容器」、「HUD 即時條／小地圖／日誌」、「7 個抽屜面板渲染」以及「665 行已失效的舊版 NPC 彈窗 fallback」四大職責。拆分後 `DashboardUI.js` 降為 **約 420～460 行的薄型協調殼（Facade + 多開視窗管理）**，所有對外 API（供 `src/main.js` 呼叫）100% 保留。

### 2. 精確行號與目標模組對照表

| 目標檔案（`src/ui/panels/`） | 抽離來源行號 | 包含方法／符號 | 行數 | 備註與耦合點 |
|---|---|---|---:|---|
| `panelShared.js` | L35–81、L541–567 | `STAT_LABELS`、`resolveItemIcon`、`collectItemStatMap`、`showCompareTooltip`、`moveCompareTooltip`、`hideCompareTooltip` | ~74 | 共用純資料常數與裝備比較 Tooltip 轉接器（依賴 `UniversalTooltip`、`BASE_ITEMS`） |
| `GearStatsPanel.js` | L743–890 | `renderGearAndStats(ctx, state, stats)` | 148 | 三欄紙娃娃、穿戴槽與完整屬性面板；讀取 `ctx.handlers`、`ctx.selectedItemUid` |
| `BagInventoryPanel.js` | L891–1075 | `renderDropFilter`、`renderInventory`、`renderItemInspector` | 185 | 掉落過濾、背包列表、右側裝備檢視與強化／淬鍊／分解按鈕；透過 `ctx` 讀寫 `selectedItemUid` |
| `UpgradesRebirthPanel.js` | L1076–1101、L1561–1604 | `renderUpgrades`、`renderRebirthPanel` | 70 | 基礎屬性升級（`#tab-upgrade`）與深淵輪迴／魂晶商店（`#tab-rebirth`） |
| `SkillTreePanel.js` | L1102–1270 | `renderSkillTree(ctx, state)` | 169 | 職業技能樹、互斥節點與第二機制切換；透過 `ctx` 讀寫 `activeSkillTreeTab` |
| `SkillLoadoutPanel.js` | L568–731、L1426–1560 | `bindHotbarTooltips`、`openQuickSwapPopover`、`renderDockSkillSlots`、`updateSkillProgress`、`renderSkillSelectPanel` | 299 | 底部技能快捷欄、快速換技 Popover、技能選擇與符文／自動施法面板 |
| `PetPanel.js` | L1271–1425 | `renderPets`、`_bindBagSubTabs`、`_renderPetsInto` | 155 | 背包／靈寵子分頁切換、寵物出戰／召喚／強化／圖鑑；透過 `ctx` 讀寫 `_bagSubBound`、`_petPanelTab` |
| `MinimapPanel.js` | L1668–1889 | `_getMinimapBg`、`renderMinimap` | 222 | Canvas 小地圖渲染、縮放與背景快取；管理 `_minimapZoom`、`_minimapBgCache`、`_lastMinimapData`、`_lastMinimapMeta` |
| `HudStatusPanel.js` | L414–540、L1605–1667、L1890–1934 | `updateTopBar`、`updateVitals`、`updateTargetFrameTown`、`updateTargetFrame`、`updateStageTracker`、`applyFloatingLogFilter`、`addLog` | 235 | 頂部資源列、血魔藥水球、目標血條、關卡進度與浮動戰鬥日誌 |
| `CoreModalsPanel.js` | L355–413、L2610–2653 | `openClassModal`、`showOfflineModal`、`showTownSplash`、`updateTownSplashProgress`、`hideTownSplash` | 103 | 職業切換彈窗、離線收益彈窗、主城過場進度條 |
| **死碼移除候選**（不進 `panels/`） | L1945–2609 | `openTownFacilityModal` 舊版內聯分支（22 個 `if/else if`） | **665** | **完全不可達**：第 1 行已靜態 `import { renderTownFacilityModal }`，L1937–1944 無條件提前 `return` |
| **覆寫清理候選**（視整合波決定） | L287–354 | `openWorldMapModal` 舊版 2D 列表 | **68** | 啟動即由 `src/main.js:126` 的 `hookWorldMap25D(DashboardUI)` 覆寫 prototype；可縮為薄型 fallback 或改為直接委託 `WorldMap25D.js` |

### 3. 留存於 `DashboardUI.js` 的精簡殼層（約 220～280 行）

- **L83–115 `constructor`**：初始化 `handlers`、`getState`、狀態欄位、小地圖縮放按鈕與頂部選單收合。
- **L116–286 視窗與全域綁定**：`bindDockAndDrawer`、`openDrawer`、`closeDrawer`、`markBagUpgradeDot`、`bindGlobalButtons`。
- **L732–740 `renderAllPanels(state, stats)`**：呼叫各 `panels/*` 渲染器。
- **轉接方法（Thin Delegation）**：所有既有公開方法名保留在 `DashboardUI.prototype` 上，內部一行轉呼叫對應 `panels/*` 函式，確保：
  1. `src/main.js` 零修改即可運行。
  2. `WorldMap25D.js`（L304 掛鉤 `openWorldMapModal`）與 `BagFixEnhancer.js`（L25 檢視 `renderBag`）不受破壞。
  3. 同步與 T3／T0 協調清理 `src/data/towns/splashes.js:125–162` 的動態 `import('../../ui/DashboardUI.js')`（消除 `npm run check:version` 目前提示的唯一動態雙向耦合警告，改由 `src/main.js` 顯式啟動）。

### 4. Wave 2 漸進拆解順序（每步皆可獨立驗證與回滾）

1. **Step 2.1（純刪死碼，降幅 -665 行）**：保留 `openTownFacilityModal` L1935–1944 直接委託 `renderTownFacilityModal`，刪除不可達的 L1945–2609；清除不再使用的 `TEMPERING_MANUALS`／`temperItem` 等僅供死碼使用的 import（須先確認沒有其他行引用）。
2. **Step 2.2（無狀態／獨立 DOM 葉節點）**：依序抽離 `panelShared.js` → `MinimapPanel.js` → `HudStatusPanel.js` → `CoreModalsPanel.js`。
3. **Step 2.3（互動抽屜面板）**：依序抽離 `UpgradesRebirthPanel.js` → `PetPanel.js` → `GearStatsPanel.js` → `BagInventoryPanel.js` → `SkillTreePanel.js` → `SkillLoadoutPanel.js`。
4. **每步驗收**：`npm run check:version`（確認 0 靜態循環依賴與 `?v=` 一致）＋ Playwright 瀏覽器測試（`layout.js`、`overlap.js`、`drawerclick.js`）。

---

## 二、CSS `@layer` 導入與 `!important` 退場漸進計畫

### 1. 基線盤點（`!important` 分布）

| 檔案 | 行數 | `!important` 數 | 角色定位 | 目標 Layer |
|---|---:|---:|---|---|
| `style.css` | 4,435 | 244 | 全域重置、變數、基礎元件、舊 HUD 與彈窗 | `reset` / `base` / `components` |
| `src/ui/hudOverhaul.css` | 1,131 | 345 | V217 HUD 大改版（大量覆寫 `style.css`） | `hud` |
| `src/ui/classHall.css` | 573 | 291 | 創角劇院／職業大廳 | `modals` |
| `src/ui/skillSpec.css` | 1,113 | 172 | 技能專精／符文彈窗 | `modals` |
| `src/ui/npcModal.css` | 904 | 161 | 主城 NPC 設施彈窗 | `modals` |
| `src/ui/hudPatches.css` *(Wave 1 新增)* | 143 | 62 | 原 `index.html` 3 段 inline 補丁（血條、z-index、多開透明罩） | `overrides` → 最終併回所屬層 |
| `src/ui/secondaryModals.css` | 150 | 38 | 次要彈窗補充樣式（確認載入點，目前未見 `<link>` 引用） | `modals`（待確認是否仍使用） |
| `src/ui/customCursor.css` | 354 | 6 | 自訂游標 | `overrides` |
| `src/ui/welcomeAuth.css` | 198 | 5 | 登入扉頁 | `modals` |
| `src/ui/cosmetics.css` | 15 | 2 | 外觀稱號／光環 | `components` |
| `src/ui/worldMap25d.css` | 368 | 2 | 2.5D 世界地圖彈窗 | `modals` |
| `src/ui/classMechanic.css` | 144 | 1 | 職業第二機制彈窗 | `modals` |
| `src/ui/endgameModal.css` | 188 | 1 | 終局輪迴彈窗 | `modals` |
| **小計（靜態 CSS）** | **9,716** | **1,330** | 另有 6 支 JS 動態注入 `<style>`：`StoryUI`、`LootFx`、`LoginRewardUI`、`IsekaiSceneUI`、`GuideUI`、`DeathUI` | 維持高優先或置入 `modals` / `overrides` |

> **根因診斷**：近 78% 的 `!important`（`hudOverhaul.css` 345 + `classHall.css` 291 + `skillSpec.css` 172 + `npcModal.css` 161 + `hudPatches.css` 62 = **1,031 處**）源於後續改版必須對抗 `style.css` 內的高權重 ID 選擇器（如 `#target-frame`、`#rpg-drawer`、`.modal-overlay`）。引入 `@layer` 後，**層級順序優先於選擇器權重**，天然消除這類軍備競賽。

### 2. 目標層級架構（Cascade Layer Order）

在所有樣式表最前方宣告唯一層序（放於 `style.css` 第一行，或由 `index.html` 載入極小的 `src/ui/layers.css?v=398`）：

```css
@layer reset, base, components, modals, hud, overrides;
```

- **優先順序（低 → 高）**：`reset` < `base` < `components` < `modals` < `hud` < `overrides` < **未分層 CSS（Unlayered）**。
- **關鍵安全特性**：在 CSS Cascade Layers 規範中，**未包進 `@layer` 的樣式優先權永遠高於任何 `@layer` 內的普通宣告**；而 `!important` 的層級優先順序則相反（越底層的 `!important` 權重越高）。因此遷移必須嚴格遵循 **「先將底層 `style.css` 納入 `@layer` 且清空其 `!important`，再由下而上逐檔遷移高層樣式」**，否則底層殘留的 `!important` 會反過來壓過高層。

### 3. 四階段零回歸遷移步驟

#### Phase A：建置層序與清理低風險葉檔（0 視覺變動）
1. 在 `style.css` 頂部（任何 `@import` 之後、第一條規則之前）宣告 `@layer reset, base, components, modals, hud, overrides;`。
2. 優先處理 `!important` ≤ 6 的 6 支獨立檔案：`classMechanic.css`（1）、`endgameModal.css`（1）、`cosmetics.css`（2）、`worldMap25d.css`（2）、`welcomeAuth.css`（5）、`customCursor.css`（6）。
   - 先保留其未分層狀態不動，或僅在確認無被 `style.css` 覆寫後移除零星 `!important`；暫不急著包進 `@layer`，避免被 `style.css` 舊規則搶權。

#### Phase B：收編 `style.css`（最關鍵一步，需獨立 PR 專驗）
1. 將 `style.css` 內 244 處 `!important` 逐一分類：
   - **可即時移除**：與同檔內重複宣告或僅為覆寫自身較早規則者（調整規則順序即可）。
   - **工具類保留**：如 `.hidden { display: none !important; }` 單獨抽至 `@layer overrides`（或維持 unlayered utility）。
   - **衝突項**：若與 `hudOverhaul.css` / `hudPatches.css` 針對同一屬性競爭，因 `style.css` 將進入較低的 `@layer base` / `@layer components`，移除 `style.css` 的 `!important` 反而是解除衝突的前提。
2. 確認 `style.css` 內除了極少數 `.hidden` 等 utility 外已無 `!important` 後，將其包入 `@layer reset` / `@layer base` / `@layer components`。
3. **驗證點**：此時所有 `src/ui/*.css` 仍為 unlayered，天然贏過 `@layer components`，外觀與互動應 100% 不變。

#### Phase C：逐檔收編高 `!important` 元件 CSS（每次僅改 1 檔）
依風險由低到高逐檔執行：**包入對應 `@layer` → 移除該檔僅用於對抗 `style.css` 的 `!important` → 跑視覺回歸測試**：
1. `src/ui/welcomeAuth.css`、`src/ui/worldMap25d.css`、`src/ui/classMechanic.css`、`src/ui/endgameModal.css` → `@layer modals`。
2. `src/ui/classHall.css`（291 `!important`）→ `@layer modals`（創角劇院獨立容器，影響面隔離）。
3. `src/ui/npcModal.css`（161 `!important`）與 `src/ui/skillSpec.css`（172 `!important`）→ `@layer modals`。
4. `src/ui/hudOverhaul.css`（345 `!important`）→ `@layer hud`（因 `hud` 高於 `components`，原為壓過 `style.css` 舊 HUD 的 `!important` 可成批撤除）。
5. `src/ui/hudPatches.css`（62 `!important`）→ `@layer overrides`；再逐步將其 3 段規則歸併回對應擁有者：
   - `v278-target-hud-fix` / `v305` → 併入 `hudOverhaul.css`（`@layer hud`）。
   - `v291-zindex-and-drag-css` 與 `v294-multi-window-css` → 統一為 `src/ui/zIndexTokens.css`（使用 CSS Custom Properties `--z-quest: 40`、`--z-drawer: 220`、`--z-modal: 600`、`--z-cinematic: 10050`）。
6. 檢查 `src/ui/secondaryModals.css`（38 `!important`）是否已無任何載入點；若確認廢棄則於清理波次歸檔／移除。

#### Phase D：治理防線（防止 `!important` 回流）
1. 收斂 `src/ui/HudSettingsManager.js`（L519、L525、L534）等 inline `style="...!important"` 為具名 CSS class（如 `.btn-danger-outline`）。
2. 在 T0 靜態檢查（或 `tools/qa/eslint.config.mjs` 旁的新增 CSS 檢查腳本）加入 `!important` 預算上限（ratchet）：只允許總數遞減，除 `.hidden` 與顯式 `/* allow-important: <reason> */` 註解外，PR 新增 `!important` 即報錯。

### 4. 每個階段的必過回歸驗證門檻

- **靜態檢查**：`npm run check:version`（確保 `?v=` 與 0 循環依賴）。
- **自動化版面與互動測試**（不同視窗並行時指定不同 `PORT`）：
  - `layout.js`（全解析度佈局與目標血條不裁切）
  - `overlap.js`（右上 7 顆系統按鈕不掉第三排、任務清單與抽屜／彈窗開啟時不遮擋重疊）
  - `drawerclick.js`（多開浮動視窗並排拖曳、透明外層不攔截點擊、點選置頂 `z-index` 正常）
- **關鍵手動／截圖核對點**：登入扉頁 → 創角劇院 → 王都廣場（NPC 彈窗 + 多開裝備/背包）→ 戰鬥場景（長文案目標血條、`is-stand` 站樁青光、過場動畫層級 `10050`）。
