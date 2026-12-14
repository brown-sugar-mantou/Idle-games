# 資產清理與瘦身評估報告（Asset Cleanup Plan）

> 盤點日期：2026-12-14｜負責軌道：**T5（劇情／美術）**（只讀盤點，未異動任何遊戲執行檔與 `?v=` 版號）  
> 適用倉庫：`Idle-games`（現行版號 `?v=398`）

---

## 總覽與可回收空間摘要

| 項目 | 現行體積／檔案數 | 可安全回收／移出主倉 | 執行風險 | 執行軌道 |
|---|---:|---:|---|---|
| `assets/heroes/` 舊版 4 向圖集（`atlas_<職業>.{png,json}`） | 8.36 MB（12 檔） | **8.36 MB（12 檔）** | 低（六職皆已啟用 `v307`） | T1（刪死碼）+ T5（刪圖檔） |
| `assets/heroes/` 孤兒召喚物單圖（`necro_golem.png`、`necro_skeleton.png`） | 137.9 KB（2 檔） | **137.9 KB（2 檔）** | 極低（全庫 0 引用） | T5 |
| `src/data/story/isekai/*.json` 重複檔（6 檔） | 378.5 KB（6 檔） | **378.5 KB（6 檔）** | 低（僅 4 支 Node QA 讀取） | T5（匯入器）+ T2（QA 改寫） |
| `docs/protagonist/out/` 已 `.gitignore` 但仍受追蹤的中間輸出 | 8.0 MB（174 檔） | **8.0 MB（174 檔，解除追蹤）** | 低（可由 `art/protagonist/` 重建） | T5 / T0 |
| `art/` 美術原始圖檔（`npc_raw` / `story` / `protagonist` / `plaza`） | 531 MB（787 檔） | **531 MB（轉 Git LFS 或獨立歸檔）** | 中（須維持 `tools/{art,npc,story,town}/` 相容） | T0 + T5 |

> 附註：`docs/mage-12dir/` 亦佔 **16 MB（116 追蹤檔）**，屬法師 12 向離線切圖中間物，可比照 `docs/protagonist/out/` 納入後續批次一併處理。

---

## 一、舊版英雄圖集（`assets/heroes/`）全面盤點

### 1.1 現有檔案分類與磁碟大小（總計 44.69 MB，52 檔）

| 類別 | 檔案數 | 體積 | 檔案清單 | 處置建議 |
|---|---:|---:|---|---|
| **舊版 4 向圖集（v66）** | 12 | **8.36 MB** | `atlas_{assassin,mage,necro,paladin,ranger,warrior}.{png,json}` | **可安全移除** |
| **孤兒召喚物單圖** | 2 | **0.13 MB**（137.9 KB） | `necro_golem.png`（84.3 KB）、`necro_skeleton.png`（53.6 KB） | **可安全移除** |
| `v307` 基礎動作圖集 | 12 | 11.83 MB | `atlas_<職業>_base_v307.{png,json}`（6 職） | **必須保留** |
| `v307` 技能動作圖集 | 12 | 10.72 MB | `atlas_<職業>_skills_v307.{png,json}`（6 職） | **必須保留** |
| `dir12` 12 向圖集 | 6 | 10.18 MB | `atlas_{mage,novice_m,novice_f}_dir12.{png,json}` | **必須保留** |
| 召喚物圖集 | 2 | 2.72 MB | `atlas_summons.{png,json}` | **必須保留** |
| 職業單張立繪／備援圖 | 6 | 0.77 MB（784.7 KB） | `{assassin,mage,necro,paladin,ranger,warrior}.png` | **必須保留** |

舊版 4 向圖集個別大小：
- `atlas_mage.png` 1,873.1 KB、`atlas_paladin.png` 1,526.8 KB、`atlas_warrior.png` 1,495.8 KB、`atlas_ranger.png` 1,391.0 KB、`atlas_necro.png` 1,271.4 KB、`atlas_assassin.png` 947.2 KB，加上 6 份 `.json` 各 9.6 KB，合計 **8,768,136 bytes（8.36 MB）**。

### 1.2 全庫 `src/` 與 `tools/` 引用查核結果

1. **`src/combat/HeroAnimRouter.js`**
   - `HERO_V307_READY`（L22–29）已將 **6 大職業全數開啟** `{ base: true, skills: true }`。
   - `getHeroAtlasInfo(classId)`（L221–237）將未知 `classId` 預設為 `'warrior'`，因此 `ready.base` 恆為 `true`；L230–232 的降級分支（`atlas_${cid}`、`./assets/heroes/atlas_${cid}.png?v=66`、`.json?v=66`）**已成不可達死碼**。
2. **`src/scenes/BattleScene.js`**
   - `preload`（L213–217）、`getHeroAtlasKey`（L309）、`ensureClassLoaded`（L321–334）、`registerClassAnims`（L539–620）、`create`（L734）全部經由 `getHeroAtlasInfo(cid)` 取得 `baseKey`／`skillsKey`，**無任何直接載入舊版 `atlas_<職業>.png`**。
   - L573 的 `hasLegacyAtk` 僅檢查目前 `baseKey` 內是否有 `*_atk_0` 影格名，與舊圖集檔案無關。
   - 召喚物全面使用 `atlas_summons.{png,json}`（L220、L336、L625–641），不讀 `necro_golem.png` / `necro_skeleton.png`。
3. **`src/scenes/TownScene.js` 與 `src/net/TownMultiplayerSync.js`**
   - `TownScene.js`（L119、L270、L291、L589、L679）與 `TownMultiplayerSync.js`（L57、L102）全面透過 `getHeroAtlasInfo(cid)` 載入 `*_base_v307`，不讀舊版 `atlas_<職業>.*`。
4. **`src/combat/HeroDir12.js`**
   - 僅載入 `atlas_{mage,novice_m,novice_f}_dir12.{png,json}`（L8、L39–45），涵蓋 `walk`、`idle`、`atk1` 三種動作。
   - **不可刪除 `v307`**：法師仍需 `atlas_mage_base_v307` 提供 `atk2` 與 `atlas_mage_skills_v307` 提供 `cast`/`buff`/`dash`/`special`；且 `tools/art/pack_dir12_atlas.py:28-29` 會從 `atlas_<cid>_base_v307` 複製 0°/90°/180° 待機與普攻格。
5. **`src/ui/HeroSkillShowcase.js`**
   - 透過 `getHeroAtlasInfo(cid)` 載入英雄基礎／技能圖集（L314–322），召喚物載入 `atlas_summons`（L330、L821）。
   - L283 `if (pngUrl.includes('atlas_ranger'))` 採子字串比對，目前匹配的是 `atlas_ranger_base_v307.png`（非舊檔）；後續可由 T4 評估因 `v307` 已做離線去背，是否移除該段像素掃描。
6. **`src/ui/SpriteWhiteCleaner.js`（附帶效能發現）**
   - L12 已明訂 `if (/_v(299|30[0-9]|31[0-9])/.test(key)) return 'skip';`，故全部 12 張 `v307` 圖集皆略過 CPU 白底掃描。
   - **潛在瑕疵**：L17–19 的 `key.startsWith('atlas_mage')` 仍會誤匹配 `atlas_mage_dir12`（因 key 不含 `_v30x`），導致已完成離線去背的 4.1 MB 12 向法師圖集進遊戲時被 CPU 逐格掃描且可能誤傷法袍高光；而 `atlas_novice_m_dir12` / `atlas_novice_f_dir12` 不在名單內反而未掃。建議 T4 後續於 L12 補上 `|| key.endsWith('_dir12')`。
7. **`src/data/classes.js`、`src/ui/DashboardUI.js`、`src/main.js`**
   - 6 張單張職業圖（`warrior.png` 等）由 `classes.js` 的 `spritePath` 引用，並供 `DashboardUI.js`（L370、L419、L821）顯示角色頭像與 `src/main.js`（L2797）作為職業卡片 `onerror` 備援 → **必須保留**。

### 1.3 安全清理步驟（遵守軌道所有權）

1. **T1（戰鬥軌道）**：精簡 `src/combat/HeroAnimRouter.js:230-232`，移除舊版 `atlas_${cid}.{png,json}?v=66` 死碼分支（保留 `baseReady`/`skillsReady` 欄位供呼叫端相容）。
2. **T5（美術軌道）**：刪除以下 14 支檔案（合計節省 **8.49 MB**）：
   - `assets/heroes/atlas_{assassin,mage,necro,paladin,ranger,warrior}.{png,json}`（12 檔，8.36 MB）
   - `assets/heroes/necro_golem.png`、`assets/heroes/necro_skeleton.png`（2 檔，137.9 KB）
3. **T4（UI 軌道，可選順手優化）**：於 `src/ui/SpriteWhiteCleaner.js:12` 將 `_dir12` 納入 `'skip'`，並評估移除 `HeroSkillShowcase.js:283-305` 對 `atlas_ranger` 的舊版去白迴圈。
4. **驗證**：`npm run test:track -- t1` + Playwright 驗證六職戰鬥與主城載入零 404。

---

## 二、`src/data/story/isekai/*.js` 與 `*.json` 雙檔去重方案

### 2.1 現況與體積

`tools/story/import_gemini.mjs`（L292–297）自 `docs/story-source/gemini-w1-w5/*.md` 解析後，為 6 份資料**同時寫出內容完全相同的 `.json` 與 `.js` 雙檔**：

| 檔名基底 | `.json` 大小 | `.js` 大小 | 備註 |
|---|---:|---:|---|
| `opening` | 15.6 KB | 15.7 KB | 序章、強制劇本、覺醒、章節承接 |
| `systems` | 32.1 KB | 32.2 KB | 30 開局系統簡介與委託模板 |
| `systemActs` | 213.5 KB | 213.6 KB | 240 幕系統升階線 |
| `classArcs` | 64.7 KB | 64.7 KB | 戰／遊／法 45 個專屬任務 |
| `crossNodes` | 8.1 KB | 8.2 KB | 30 處交會事件 |
| `phase2` | 44.5 KB | 44.6 KB | 第二期三職任務與雙結局 |
| **合計** | **378.5 KB** | **379.0 KB** | 手寫目標檔 `actGoals.js`、`bountyGoals.js`、`classGoals.js` 原本即無 `.json` |

### 2.2 全庫引用清查

- **執行期（`src/`）—— 100% 僅使用 `.js`**：
  - `src/ui/IsekaiSceneUI.js`：L117（`opening.js?v=398`）、L118（`systems.js?v=398`）、L292（`systemActs.js?v=398`）
  - `src/logic/systemBounty.js`：L6（`systems.js?v=398`）
  - `src/logic/classArc.js`：L7（`classArcs.js?v=398`）
- **工具／測試（`tools/`）—— 僅 4 支 Node QA 腳本使用 `.json`**：
  1. `tools/qa/isekai_bounty.mjs:14` → 讀 `systems.json`（該檔已有 `imp()` ESM 載入器）
  2. `tools/qa/isekai_flow.mjs:11` → 讀 `opening.json`（該檔已有 `imp()` ESM 載入器）
  3. `tools/qa/isekai_arc.mjs:12-13` → 讀 `systemActs.json`、`systems.json`（該檔已有 `imp()` ESM 載入器）
  4. `tools/qa/story_import.mjs:11-12` → 讀全部 6 支 `.json`，並於 L21–24 比對目錄前後內容無漂移
- **註解／文件**：`src/data/story/isekai/classGoals.js:1`、`docs/isekai-story-integration.md:98`、`tools/story/import_gemini.mjs:3`。

### 2.3 Single-Source-of-Truth 去重步驟（保留 `.js`、移除 `.json`）

> **為什麼保留 `.js` 而非 `.json`？**  
> 本專案採原生瀏覽器 ES Modules + `?v=NNN` 查詢字串控管快取（無打包器）；`.js`（`export default ...`）可同時被**瀏覽器與 Node 22 ESM** 無縫匯入，而 JSON import attributes（`with { type: 'json' }`）在舊瀏覽器與 `?v=` 組合上相容性較差。

1. **T5（修改 `tools/story/import_gemini.mjs`）**：
   - 更新 L3 註解並改寫 L292–297 的 `w()`：只寫出 `.js`（`export default ${txt};\n`），不再輸出 `.json`。
   - 更新 `tools/qa/story_import.mjs:11-12`：改用 `pathToFileURL` + `await import(...)` 讀取 6 支 `.js` 模組的 `default` 匯出；無漂移比對（L21–24）保持不變。
   - 更新 `src/data/story/isekai/classGoals.js:1` 與 `docs/isekai-story-integration.md:98` 註解。
2. **T2（修改 3 支純邏輯測試）**：
   - `tools/qa/isekai_bounty.mjs:14`：`const systems = (await imp('data/story/isekai/systems.js')).default;`（可移除未用的 `fs` 匯入）
   - `tools/qa/isekai_flow.mjs:11`：`const opening = (await imp('data/story/isekai/opening.js')).default;`
   - `tools/qa/isekai_arc.mjs:12-13`：改以 `imp('data/story/isekai/systemActs.js')` 與 `imp('data/story/isekai/systems.js')` 取代 `J(...)`。
3. **T5（清理重複檔並重跑匯入器）**：
   - 刪除 `src/data/story/isekai/{opening,systems,systemActs,classArcs,crossNodes,phase2}.json`（6 檔，節省 **378.5 KB**）。
   - 執行 `node tools/story/import_gemini.mjs` 確認只產出 `.js` 與 `docs/isekai-story-lint.md`。
4. **驗證**：依序執行 `npm run test:track -- t5`、`npm run test:track -- t2`、`npm run check:version`，確認全綠且無 `?v=` 漏標。

---

## 三、`art/`（531 MB）與 `docs/protagonist/out/`（8.0 MB）安全歸檔／Git LFS 方案

### 3.1 現況與工具鏈相依邊界

| 目錄 | 體積 | Git 追蹤數／實體檔數 | `.gitignore` 狀態 | 依賴的離線工具腳本 | 遊戲執行期／QA 是否讀取 |
|---|---:|---:|---|---|---|
| `art/npc_raw/` | **362 MB** | 590 / 590 | 未忽略 | `tools/npc/batch_prep.py`、`plaza_build.py`、`plaza_check_raw.py` | **否** |
| `art/story/` | **136 MB** | 134 / 134 | 未忽略 | `tools/story/key_art.py`、`pack_art.py`；`tools/art/make_story_portraits.py`、`make_prompts_isekai.py` | **否** |
| `art/protagonist/` | **33 MB** | 57 / 57 | 未忽略 | `tools/art/make_novice_portraits.py`、`make_prompts_isekai.py`、`sprite_process.py` | **否** |
| `art/plaza/` | **1.8 MB** | 6 / 6 | 僅忽略 `stitched_master.png` | `tools/town/plaza_stitch.py` | **否** |
| `docs/protagonist/out/` | **8.0 MB** | **174 / 174** | **已在 `.gitignore:12`**（但歷史已追蹤未移出！） | `tools/art/pack_novice_atlas.py:15`（打包 `atlas_novice_{m,f}_dir12`） | **否** |

> 關鍵結論：**`src/`、`index.html` 與全數 `tools/qa/` 測試均完全不依賴 `art/` 與 `docs/protagonist/out/`**；這兩個目錄僅為離線美術重製／重新打包管線的輸入或中間物。  
> 特別注意：`docs/protagonist/out/` 雖已寫入 `.gitignore:12`，但既有 174 檔仍處於 Git index 追蹤中，造成每次 clone 仍下載 8.0 MB 且 `pack_novice_atlas.py` 預設讀取該目錄。

### 3.2 三種安全瘦身／歸檔方案比較

#### 方案 A（推薦・零破壞工具鏈）：Git LFS 託管 `art/**` 原圖 ＋ 解除追蹤中間物 `docs/protagonist/out/`
- **作法**：
  1. **不變更任何資料夾路徑**：在根目錄新增 `.gitattributes`，將 `art/` 下大型二進位檔交由 Git LFS 管理：
     ```gitattributes
     art/**/*.png filter=lfs diff=lfs merge=lfs -text
     art/**/*.webp filter=lfs diff=lfs merge=lfs -text
     art/**/*.jpg filter=lfs diff=lfs merge=lfs -text
     art/**/*.psd filter=lfs diff=lfs merge=lfs -text
     ```
  2. **開發者／CI 快速拉取**：一般程式開發與 CI 設定 `GIT_LFS_SKIP_SMUDGE=1` 即可跳過 531 MB 原圖下載，只拉指標檔（數十 KB）；美術或需要重跑 `tools/art/`、`tools/npc/`、`tools/story/`、`tools/town/` 時，執行：
     ```bash
     git lfs pull --include="art/npc_raw/**"      # 依需拉取單一子目錄
     git lfs pull --include="art/story/**"
     git lfs pull --include="art/protagonist/**"
     ```
  3. **中間輸出解除追蹤**：`docs/protagonist/out/`（及日後評估之 `docs/mage-12dir/out/`）屬可再生中間檔，改由 `git rm -r --cached docs/protagonist/out/` 移出追蹤（本機保留或打包前由 `sprite_process.py` 重建），並於 `tools/art/pack_novice_atlas.py` 開頭加一行存在性檢查，缺少時印出明確重建指令而非報 `FileNotFoundError`。
- **優點**：`tools/art/`、`tools/npc/`、`tools/story/`、`tools/town/` **全部零修改即可運作**；單倉管理版本對應最直覺。
- **注意**：需留意 GitHub Free 帳號的 LFS 儲存／流量配額（目前 531 MB 落在 1 GB 內，但若頻繁 CI 下載需務必設 `GIT_LFS_SKIP_SMUDGE=1`）。

#### 方案 B（零 LFS 配額費用）：外移獨立原圖倉／雲端封存 ＋ 工具支援 `IDLE_ART_ROOT`
- **作法**：
  1. 將 `art/`（531 MB）與 `docs/protagonist/out/`（8.0 MB）完整封存至 Google Drive 專案資料夾或獨立 GitHub 私有倉（如 `Idle-games-art-raw`）。
  2. **前置保護（不可省略）**：先為 `tools/art/`（`make_novice_portraits.py`、`make_story_portraits.py`、`pack_novice_atlas.py`）、`tools/npc/`（`batch_prep.py`、`plaza_build.py`、`plaza_check_raw.py`）、`tools/story/`（`key_art.py`、`pack_art.py`）與 `tools/town/plaza_stitch.py` 加上環境變數 `IDLE_ART_ROOT`（預設 `./art`）及友善缺檔錯誤訊息。
  3. 於主倉 `.gitignore` 加入 `art/` 並以 `git rm -r --cached art/ docs/protagonist/out/` 移出索引（主倉工作樹立減 **539 MB**）。
  4. 如需同步縮減 `.git` 歷史物件包體積，須於維護窗口另行協調 `git filter-repo` 與全員重新 clone（**切勿在日常 PR 中執行**）。
- **優點**：徹底解除 GitHub LFS 費用與流量風險；主倉極輕量。
- **缺點**：需修改 9 支美術工具腳本以支援外部路徑，並維護第二份儲存位置。

#### 方案 C（短期最小改動・零協作成本）
- 僅執行 `git rm -r --cached docs/protagonist/out/`（配合 `.gitignore:12` 落實原設計意圖，立減 174 追蹤檔／8.0 MB）與第一、二節清理（立減 8.87 MB）；`art/` 暫維持現狀，待決定 GitHub LFS 配額或雲端歸檔窗口後再執行方案 A 或 B。

---

## 四、建議執行波次（對齊 `AGENTS.md` Wave Protocol）

| 波次 | 負責軌道 | 執行內容 | 驗收門檻 |
|---|---|---|---|
| **波次 1（立即可做）** | T1 + T5 | 刪除 `assets/heroes/` 12 支舊版圖集與 2 支孤兒召喚物 PNG；清除 `HeroAnimRouter.js` 死碼（省 **8.49 MB**） | `npm run test:track -- t1` + Playwright 戰鬥／主城零 404 |
| **波次 2（立即可做）** | T5 + T2 | `isekai` 改以 `.js` 為唯一產出；4 支 QA 改用 ESM `import`；刪除 6 支 `.json`（省 **378.5 KB**） | `npm run test:track -- t5` + `npm run test:track -- t2` |
| **波次 3（可併入波次 1）** | T4 | `SpriteWhiteCleaner.js:12` 補上 `_dir12` 跳過規則，避免 4.1 MB `atlas_mage_dir12` 被 CPU 白底掃描 | `npm run check:version` + 瀏覽器實測法師 12 向外觀 |
| **波次 4（維護窗口）** | T0 + T5 | 依團隊決策執行 **方案 A（Git LFS）** 或 **方案 B（外移封存 + `IDLE_ART_ROOT`）** 處理 `art/`（531 MB）與 `docs/protagonist/out/`（8.0 MB） | `tools/art/`、`tools/npc/`、`tools/story/` dry-run 驗證通過 |
