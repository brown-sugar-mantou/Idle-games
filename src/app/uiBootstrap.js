/**
 * uiBootstrap.js
 * 集中啟動 UI 增強模組與 DashboardUI 原型掛鉤（取代舊版 splashes.js 的動態反向 import）。
 * 所有初始化函式皆具備冪等保護，且在無 DOM 環境下安全退回。
 *
 * 註：DashboardUI.prototype.openTownFacilityModal 已於 v274 起原生直連 NpcModalRenderer，
 * 不再需要從外部覆寫 prototype。
 */

import { initLobbyClassClarity } from '../ui/LobbyClassClarity.js?v=399';
import { initWelcomeAuthUI } from '../ui/WelcomeAuthUI.js?v=399';
import { initBagSalvageFix } from '../ui/BagFixEnhancer.js?v=399';
import { initBattleStuckGuard } from '../ui/BattleStuckGuard.js?v=399';
import { initHudOverhaulV217 } from '../ui/HudOverhaulV217.js?v=399';
import { hookWorldMap25D } from '../ui/WorldMap25D.js?v=399';
import { initSpriteWhiteCleaner } from '../ui/SpriteWhiteCleaner.js?v=399';

let _bootstrapped = false;

/**
 * 在建構 DashboardUI 實例前，冪等掛載所有 DashboardUI.prototype 增強（2.5D 世界地圖、背包套裝分解修復）。
 */
export function installDashboardPatches(DashboardUI) {
  if (!DashboardUI?.prototype || typeof window === 'undefined') return;
  hookWorldMap25D(DashboardUI);
  initBagSalvageFix(DashboardUI);
}

/**
 * 冪等啟動所有全域 UI 增強模組（大廳清晰度、登入介面、背包修復、戰鬥防卡死、HUD 改版、世界地圖、精靈白底清理）。
 */
export function initUiBootstrap(DashboardUI) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  installDashboardPatches(DashboardUI);
  if (_bootstrapped) return;
  _bootstrapped = true;

  initLobbyClassClarity();
  initWelcomeAuthUI();
  initBattleStuckGuard();
  initHudOverhaulV217();
  initSpriteWhiteCleaner();
}
