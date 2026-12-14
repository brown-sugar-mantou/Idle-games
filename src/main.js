import { initAllDraggableModals } from './ui/DraggableModalHelper.js?v=398';
import { CLASSES } from './data/classes.js?v=398';
import { getStageLabel, getSubStage, getChapterIdx, calcLevelGapExpMult, setActiveTier } from './data/monsters.js?v=398';
import { WARRIOR_SKILLS } from './data/warriorSkills.js?v=398';
import { RANGER_SKILLS } from './data/rangerSkills.js?v=398';
import { MAGE_SKILLS } from './data/mageSkills.js?v=398';
import { PALADIN_SKILLS } from './data/paladinSkills.js?v=398';
import { NECRO_SKILLS } from './data/necroSkills.js?v=398';
import { ASSASSIN_SKILLS } from './data/assassinSkills.js?v=398';
import { RARITIES } from './data/items.js?v=398';
import { PET_CATALOG, rollPetDrop, getPetDef } from './data/pets.js?v=398';
import { SKILL_TREE_NODES, isNodeUnlocked } from './data/skillTree.js?v=398';
import { SKILL_MAX_LEVEL } from './logic/skillLevel.js?v=398';
import { rollRuneDrop, addRune, runeLabel, runeKey } from './logic/runeSystem.js?v=398';
import { ensureDropFilter, filterRejects, resolveMythicDrop, defaultRuleSet, RULE_SLOTS, RARITY_RANK } from './logic/lootRules.js?v=398';
import { tickGrowth } from './logic/growth.js?v=398';
import { equipCosmetic } from './logic/cosmetics.js?v=398';
import { buildWeeklyRun, buildChallengeRun, canStartWeekly, canStartChallenge, claimWeeklyClear, claimChallengeClear, ensureInstances } from './logic/instances.js?v=398';
import { recordMonster, recordGear, recordMythic } from './logic/codex.js?v=398';
import './ui/LootFx.js?v=398';
import { ensureQuests, claimQuest, claimQuestBonus, claimableQuestCount } from './logic/quests.js?v=398';
import { claimLogin, loginClaimable } from './logic/loginReward.js?v=398';
import { LoginPopup } from './ui/LoginRewardUI.js?v=398';
import { GuideUI } from './ui/GuideUI.js?v=398';
import { LeaderboardSync } from './net/lbSync.js?v=398';
import { recordDeath, resetStreak, clearRetreat, diagnose } from './logic/deathLogic.js?v=398';
import { DeathUI } from './ui/DeathUI.js?v=398';
import { settleBossFight } from './logic/bossPhases.js?v=398';
import { StoryUI } from './ui/StoryUI.js?v=398';
import { IsekaiSceneUI } from './ui/IsekaiSceneUI.js?v=398';
import { isNoviceStage, ensureNoviceSkills, restoreAfterAwaken, noviceBlocksSkillSpend, noviceExpHeadroom } from './logic/isekai.js?v=398';
import { isFeatureOn } from './config/featureFlags.js?v=398';
import { note as noteSys, noteCrit, noteKill, noteWave, noteDeath as noteArcDeath, takeLastItem, checkState as checkArcState } from './logic/sysArc.js?v=398';
import { storyNpcsForTown } from './data/story/npcs.js?v=398';
import { generateLoot, calcItemPower, getSalvageReward, rerollItemAffixes, rerollSingleAffix, reforgeItem, generateBlackMarketItem, setLootTier } from './logic/lootGen.js?v=398';
import { recalcPlayerStats, getExpToNext, getUpgradeCost, calcRebirthCrystals, formatNum, getCrystalShopLevel, getCrystalShopCost, getCrystalShopEffect, getSpendableCrystals } from './logic/statCalc.js?v=398';
import { BALANCE } from './data/balance.js?v=398';
import { sysEmit } from './systems/runtime.js?v=398';
import { bloodAdd, bloodStepCrossed, relicClaim } from './logic/sysStory.js?v=398';
import { luckStep, bankDeposit } from './logic/sysStory2.js?v=398';
import { localSaveKey } from './logic/saveSlot.js?v=398';
import { createInitialState, loadGame, saveGame, calcOfflineProgress, migrateSave, isSaveReadOnly, sanitizeTier, compactForCloud, expandFromCloud, estimateSaveBytes, CLOUD_DOC_SOFT_LIMIT_BYTES } from './logic/saveSystem.js?v=398';
import {
  initCloudAuth,
  signInWithGoogle,
  signOutGoogle,
  getCurrentUser,
  loadCloudSave,
  saveCloudData,
  deleteCloudSave,
  sendWorldChatMessage,
  publishPartyListing,
  removePartyListing,
  subscribePartyBoard,
} from './auth/firebase.js?v=398';
import { goalLabel } from './net/partyRules.js?v=398';
import { BattleScene } from './scenes/BattleScene.js?v=398';
import { TownScene } from './scenes/TownScene.js?v=398';
import { TOWN_SPLASHES } from './data/towns/splashes.js?v=398';
import { PLAZA_IDX } from './data/towns/plaza.js?v=398';
import { DashboardUI } from './ui/DashboardUI.js?v=398';
import { openWorldMap25D, toggleWorldMap25D } from './ui/WorldMap25D.js?v=398';
import { installDashboardPatches, initUiBootstrap } from './app/uiBootstrap.js?v=398';
import { calcTotalEarnedSkillPoints, calibrateSkillPoints } from './app/skillPointCalibrator.js?v=398';
import { ensureClassProgress, syncActiveClassProgress, snapshotHeroToProfile, switchStateToClass } from './app/classProfileManager.js?v=398';
import { createXpBankController } from './app/xpBankController.js?v=398';
import { UniversalTooltip } from './ui/UniversalTooltip.js?v=398';
import { SkillSpecModal } from './ui/SkillSpecModal.js?v=398';
import { ClassMechanicModal } from './ui/ClassMechanicModal.js?v=398';
import { applySchoolSkills } from './logic/respec.js?v=398';
import { MAGE_D4_PRESETS, NECRO_D4_PRESETS, WARRIOR_D4_PRESETS, RANGER_D4_PRESETS, ASSASSIN_D4_PRESETS, PALADIN_D4_PRESETS } from './logic/classMechanics.js?v=398';
import { EndgameModal } from './ui/EndgameModal.js?v=398';
import { TownBgmEngine } from './audio/TownBgmEngine.js?v=398';
import { BattleSfxEngine } from './audio/BattleSfxEngine.js?v=398';
import { HudSettingsManager } from './ui/HudSettingsManager.js?v=398';
import { ShopModal } from './ui/ShopModal.js?v=398';
import { AchievementTowerModal } from './ui/AchievementTowerModal.js?v=398';
import { ACHIEVEMENTS, getClaimableAchievementCount } from './data/achievements.js?v=398';
import { rollEnhance, applyEnhanceRefund, getEquipEnhanceCost, getPetEnhanceCost, getRerollAllCost, getRerollOneCost, getReforgeCost, reforgeKeptLevel, MAX_ENHANCE_LEVEL } from './logic/enhanceSystem.js?v=398';
import { HeroSkillShowcase, CLASS_SKILLS_MAP } from './ui/HeroSkillShowcase.js?v=398';

// V391：穿越旗標開啟時，新角色從「無職旅人」開始（舊檔與旗標關閉時行為不變）
function freshGameState() {
  const s = createInitialState('warrior');
  if (isFeatureOn('isekai')) s.isekai.awakening.stage = 'novice';
  return s;
}
let gameState = loadGame() || freshGameState();
ensureNoviceSkills(gameState);   // V394 B1：無職期固定 2 招通用技（旗標關閉或已覺醒時什麼都不做）
let computedStats = recalcPlayerStats(gameState);
let phaserGame = null;
let battleScene = null;
let townHudVitalsAt = 0;
let _luckyDiceSince = 0;                       // 穿越重構：幸運骰——距離上次保底已掉幾件裝備（重新整理後歸零）
const _runeBonus = { t0: 0, n: 0 };            // 穿越重構：材料翻倍器——每小時額外符文計數
let townScene = null;
let isInTown = false;
let isRecalling = false;
// 王都廣場：登入／按 G 回城的落點（2026-11-30）。網址加 ?plaza=0 可退回章節主城（排查用）。
const PLAZA_ON = (() => { try { return new URLSearchParams(location.search).get('plaza') !== '0'; } catch { return true; } })();
function homeTownIdx() { return PLAZA_ON ? PLAZA_IDX : Math.min(9, getChapterIdx(gameState.stage)); }
function townLabel(idx) { return idx >= PLAZA_IDX ? '王都「深淵環形大廣場」' : `第 ${idx + 1} 章主城`; }
// 廣場沒有「所屬章節」：設施彈窗（市集、煉金、鍛造…的價格倍率與關卡捷徑）一律依玩家目前進度的章節
function townModalChapterIdx(idx) { return idx >= PLAZA_IDX ? Math.min(9, getChapterIdx(gameState.stage)) : idx; }
let selectedLobbyClass = gameState.classId || 'warrior';
let gameStarted = false;

calibrateSkillPoints(gameState);
installDashboardPatches(DashboardUI);

function persistAll(syncCloud = false) {
  if (window.__WIPE_IN_PROGRESS__) return;
  if (gameState?.classId) snapshotHeroToProfile(gameState, gameState.classId);
  saveGame(gameState);
  const user = getCurrentUser();
  if (syncCloud && user && !isSaveReadOnly()) {
    // v329: 先瘦身再上傳（Firestore 單檔 1 MiB 上限）；仍超過軟上限時略過雲端寫入、保留本機存檔並警告一次
    const payload = compactForCloud(gameState);
    if (estimateSaveBytes(payload) > CLOUD_DOC_SOFT_LIMIT_BYTES) {
      if (!window.__CLOUD_SIZE_WARNED__) { window.__CLOUD_SIZE_WARNED__ = true; console.warn('存檔過大，已暫停雲端同步（本機存檔不受影響）'); ui.addLog('⚠️ 存檔過大，雲端同步已暫停，本機存檔不受影響。請清理背包與倉庫。', 'system'); }
    } else {
      saveCloudData(user.uid, payload);
    }
  }
}

// v331：把目前選擇的深淵階級同步到怪物生成與掉落（任何狀態變動後都會經過 refreshStatsAndUI）
function applyTierToEngines() {
  sanitizeTier(gameState);
  setActiveTier(gameState.abyssTier || 0);
  setLootTier(gameState.abyssTier || 0);
}

// V398 S6 經驗蓄能壓級鎖：上鎖／解鎖。解鎖時把存起來的經驗一次發放（不再乘倍率），並獲得 10 分鐘全屬性爆發（蓄越滿越強）
const { toggleXpBank, xpBankView, tickXpBank } = createXpBankController({
  getState: () => gameState,
  addLog: (msg, cat) => ui.addLog(msg, cat),
  grantExp: (amount, opts) => grantExp(amount, opts),
  onXpRelease: (chapter) => {
    if (arcNote('xp_release', 1, { chapter })) arcChanged();
  },
  refreshStatsAndUI: () => refreshStatsAndUI(),
  persistAll: (syncCloud) => persistAll(syncCloud),
  refreshPill: () => isekaiUI?.refreshPill?.(),
});

// V397 S6：劇情新增系統的擊殺效果（onKill 的回傳由各系統決定；旗標關閉或沒有該系統時 sysEmit 回 null）
function applyStoryKillEffects(mob, k) {
  if (!k) return;
  const ch = Math.max(1, Math.ceil((mob.stage || gameState.stage || 1) / 10));
  if (k.blood) { const r = bloodAdd(gameState.isekai, ch, gameState.isekai.system.tier || 0); if (bloodStepCrossed(r)) refreshStatsAndUI(); }
  if (k.relic && relicClaim(gameState.isekai, ch)) {
    const dust = k.relic.dustPerChapter * ch; gameState.dust = (gameState.dust || 0) + dust;
    const item = generateBlackMarketItem(Math.max(1, mob.stage || gameState.stage || 1), gameState.classId || 'warrior', 'legendary');
    if (item) handleLootDrop(item);
    ui.addLog(`🏺 首殺遺物！第 ${ch} 章首領下挖出傳說遺物箱（${item ? `「${item.name}」、` : ''}粉塵 +${dust}）`, 'loot');
    if (arcNote('relic', 1, { chapter: ch })) arcChanged();
    persistAll(true);
  }
}

// V392 S3：系統升階事件的小工具
function arcNote(k, n, c) { return noteSys(gameState, k, n, c) ? 1 : 0; }
function arcChanged(itemName) {
  if (itemName) ui.addLog(`📦 取得任務道具：${itemName}`, 'loot');
  isekaiUI?.refreshPill?.();
}

// V392 S3：強化事件（計次、+10 以上算高階），並重算「裝備最高強化」之類的狀態型目標
function arcEnhanced(lvBefore) {
  const c = { chapter: Math.max(1, Math.ceil((gameState.stage || 1) / 10)) };
  const a = arcNote('enhance', 1, c) | (lvBefore >= 10 ? arcNote('enhance_high', 1, c) : 0);
  const b = checkArcState(gameState) ? 1 : 0;
  if (a | b) arcChanged();
}

function refreshStatsAndUI() {
  ensureNoviceSkills(gameState);   // V394 B1
  applyTierToEngines();
  computedStats = recalcPlayerStats(gameState);
  ui.updateTopBar(gameState, computedStats);
  ui.renderAllPanels(gameState, computedStats);
  if (battleScene?.sys?.isActive() || battleScene?.sys?.isSleeping()) battleScene.syncMaxHp();
}

const townBgm = new TownBgmEngine();
const battleSfx = new BattleSfxEngine();
window.__battleSfx = battleSfx;
const hudSettings = new HudSettingsManager({
  townBgm,
  onSave: (stObj) => {
    if (gameState) {
      gameState.userSettings = stObj;
      persistAll(true);
    }
  },
  onExportSave: () => JSON.stringify(gameState),
  onImportSave: (rawStr) => {
    try {
      const parsed = JSON.parse(rawStr);
      if (!parsed || typeof parsed !== 'object' || !parsed.classId) return false;
      const base = createInitialState(parsed.classId || 'warrior');
      Object.assign(gameState, base, parsed);
      gameState.saveVersion = parsed.saveVersion;
      gameState.playStats = parsed.playStats;
      migrateSave(gameState);
      if (gameState.userSettings) hudSettings.importSettings(gameState.userSettings);
      refreshStatsAndUI();
      persistAll(true);
      return true;
    } catch { return false; }
  },
});
hudSettings.init();
const shopModal = new ShopModal({
  getState: () => gameState,
  onPurchaseComplete: (id, msg) => {
    if (id === 'pot_heal') {
      battleScene?.healHero?.(computedStats.maxHp);
      battleScene?.addPotionCharge?.(3);
    }
    battleSfx.playShopBuy();
    if (msg) ui.addLog(`🛒 ${msg}`, 'loot');
    refreshStatsAndUI();
    persistAll(true);
  },
});
shopModal.init();
function claimAchievementReward(achId, quiet = false) {
  const a = ACHIEVEMENTS.find((x) => x.id === achId);
  if (!a) return false;
  if (!gameState.claimedAchievements) gameState.claimedAchievements = {};
  if (gameState.claimedAchievements[achId] || a.val(gameState) < a.goal) return false;
  gameState.claimedAchievements[achId] = true;
  const r = a.reward || {};
  if (r.crystals) gameState.soulCrystals = (gameState.soulCrystals || 0) + r.crystals;
  if (r.protectStones) gameState.protectStones = (gameState.protectStones || 0) + r.protectStones;
  if (r.petEssence) gameState.petEssence = (gameState.petEssence || 0) + r.petEssence;
  if (r.dust) gameState.dust = (gameState.dust || 0) + r.dust;
  if (r.title && !gameState.activeTitle) gameState.activeTitle = r.title;
  if (!quiet) {
    battleSfx.playLevelUp();
    ui.addLog(`🏆 領取成就【${a.name}】獎勵成功！`, 'victory');
    refreshStatsAndUI();
    persistAll(true);
  }
  return true;
}
// V360：每日簽到（成就視窗與每日彈窗共用同一個領取函式）
function claimLoginReward() {
  const r = claimLogin(gameState);
  if (r.ok) {
    battleSfx.playLevelUp();
    ui.addLog(`☀️ 每日簽到第 ${r.day} 天（連續 ${r.streak} 天）：${r.gave.join('、')}`, 'victory');
    for (const m of r.milestones) ui.addLog(`🎯 連續簽到 ${m.days} 天里程碑：${m.gave.join('、')}`, 'victory');
    refreshStatsAndUI();
    persistAll(true);
  }
  return r;
}
const loginPopup = new LoginPopup({
  getState: () => gameState,
  onClaim: () => claimLoginReward(),
  // 其他視窗（離線收益、開場動畫、任何開著的 modal）開著時先不彈，等它們關掉
  canShow: () => gameStarted && !isIntroPlaying && ps().playMs > 4000
    && !document.querySelector('.modal-overlay:not(.hidden)') && !window.__IDLE_GUIDE_BUSY__ && !window.__IDLE_STORY_BUSY__,
});
// V360：新手引導對話框＋「下一步」提示列（所有操作都在函式內呼叫，執行時 ui／townScene 都已建立）
const guideUI = new GuideUI({
  getState: () => (gameStarted && gameState && gameState.playStats ? gameState : null),
  getScene: () => (isInTown ? 'town' : 'battle'),
  getTownScene: () => (isInTown ? townScene : null),
  openAch: (tab) => achTowerModal.open(tab),
  openDrawer: (name) => ui.openDrawer(name),
  toggleTown: () => { if (isInTown) exitTownToBattle(); else enterTown(homeTownIdx()); },
  save: () => persistAll(true),
  log: (m, t) => ui.addLog(m, t),
  refresh: () => refreshStatsAndUI(),
  sfx: () => { try { battleSfx.playShopBuy?.(); } catch { /* 音效失敗不影響引導 */ } },
});
window.__IDLE_GUIDE__ = guideUI;
// V363：主線（對白框、追蹤列、日誌；❗／❓標記在 TownScene）
const storyUI = new StoryUI({
  getState: () => (gameStarted && gameState && gameState.playStats ? gameState : null),
  getScene: () => (isInTown ? 'town' : 'battle'),
  getTownId: () => (isInTown && townScene && townScene.townData ? townScene.townData.id : null),
  getTownScene: () => (isInTown ? townScene : null),
  canPlay: () => gameStarted && !isIntroPlaying,
  toggleTown: () => { if (isInTown) exitTownToBattle(); else enterTown(homeTownIdx()); },
  openWaypoint: () => openTownWaypointUI(),
  save: () => persistAll(true),
  log: (m, t) => ui.addLog(m, t),
  refresh: () => refreshStatsAndUI(),
  sfx: () => { try { battleSfx.playShopBuy?.(); } catch { /* 音效失敗不影響劇情 */ } },
});
window.__IDLE_STORY__ = storyUI;
// V391 S2b：穿越重構開局流程（旗標關閉時 nextScene 永遠為 null，不會出現任何畫面）
const isekaiUI = new IsekaiSceneUI({
  getState: () => (gameStarted && gameState && gameState.isekai ? gameState : null),
  canPlay: () => gameStarted && !isIntroPlaying && !!battleScene,
  save: () => persistAll(true),
  refresh: () => refreshStatsAndUI(),
  xpBankView: () => xpBankView(),   // V398 S6
  xpBankToggle: () => toggleXpBank(),
  log: (m, t) => ui.addLog(m, t),
  // V396 S5：專屬線獎勵中需要戰鬥場景或道具生成的部分（藥水補滿、入門武器、傳說裝備）
  grantClassRewards: (w) => {
    if (w.potion && battleScene) battleScene.potionCharges = battleScene.potionMaxCharges;
    const cid = gameState.classId || 'warrior';
    for (const it of w.items || []) {
      const stage = it.kind === 'legendary' ? it.stage : Math.max(1, gameState.stage || 1);
      let item = null;
      if (it.kind === 'weapon') { for (let i = 0; i < 60 && !(item && item.slot === 'weapon'); i++) item = generateBlackMarketItem(stage, cid, 'rare'); }
      else item = generateBlackMarketItem(stage, cid, 'legendary');
      if (item) { handleLootDrop(item); ui.addLog(`🎁 專屬線獎勵：${it.kind === 'weapon' ? '入門武器' : '傳說裝備'}「${item.name}」`, 'loot'); }
    }
  },
  onAwaken: (cls) => {
    const cp = ensureClassProgress(gameState);
    cp[cls] = { level: gameState.level || 1, exp: gameState.exp || 0 };
    snapshotHeroToProfile(gameState, cls);
    selectedLobbyClass = cls;
    try { battleScene?.registerClassAnims?.(cls); } catch (e) { console.warn('覺醒動畫註冊失敗:', e); }
    restoreAfterAwaken(gameState);   // V394：還回收起來的職業起始技；無職期存下的技能點此刻整批可用
    refreshStatsAndUI();
  },
});
window.__IDLE_ISEKAI__ = isekaiUI;
const deathUI = new DeathUI({
  openDrawer: (name) => ui.openDrawer(name),
  openMap: () => openWorldMap25D(),
  retryStage: (stage) => { ui.handlers.onJumpStage(stage); },
  getAutoRetreat: () => gameState?.playStats?.death?.autoRetreat !== false,
  setAutoRetreat: (v) => { if (gameState?.playStats?.death) { gameState.playStats.death.autoRetreat = !!v; persistAll(true); } },
});
window.__IDLE_DEATH_UI__ = deathUI;
const lbSync = new LeaderboardSync();
window.__IDLE_LB_SYNC__ = lbSync;
const achTowerModal = new AchievementTowerModal({
  getState: () => gameState,
  getDps: () => computedStats?.dps || 0,
  onClaimAchievement: (achId) => { claimAchievementReward(achId); },
  onClaimQuest: (kind, qid) => {
    const r = claimQuest(gameState, kind, qid);
    if (r.ok) { battleSfx.playLevelUp(); ui.addLog(`📅 任務完成！獲得 ${r.gave.join('、')}`, 'victory'); refreshStatsAndUI(); persistAll(true); }
    return r;
  },
  onClaimLogin: () => claimLoginReward(),
  onClaimQuestBonus: (kind) => {
    const r = claimQuestBonus(gameState, kind);
    if (r.ok) { battleSfx.playLevelUp(); ui.addLog(`🎁 ${kind === 'daily' ? '每日' : '每週'}全勤獎勵：${r.gave.join('、')}`, 'victory'); refreshStatsAndUI(); persistAll(true); }
    return r;
  },
  onClaimAllAchievements: (cat) => {
    let n = 0;
    for (const a of ACHIEVEMENTS) {
      if (cat && a.cat !== cat) continue;
      if (claimAchievementReward(a.id, true)) n++;
    }
    if (n > 0) { battleSfx.playLevelUp(); ui.addLog(`🏆 一次領取 ${n} 項成就獎勵！`, 'victory'); refreshStatsAndUI(); persistAll(true); }
    return n;
  },
  onStartInstance: (kind, id) => {
    const chk = kind === 'weekly' ? canStartWeekly(gameState) : canStartChallenge(gameState);
    if (!chk.ok) { ui.addLog(`⚠️ ${chk.reason}`, 'warn'); return false; }
    const def = kind === 'weekly' ? buildWeeklyRun(gameState, computedStats?.dps || 1) : buildChallengeRun(gameState, id);
    if (!def) return false;
    if (isInTown) exitTownToBattle();
    setTimeout(() => battleScene?.startInstanceRun?.(def), 220);
    return true;
  },
  onEquipCosmetic: (slot, id) => {
    const ok = equipCosmetic(gameState, slot, id);
    if (ok) { refreshStatsAndUI(); persistAll(true); }
    return ok;
  },
  onEquipTitle: (t) => {
    gameState.activeTitle = t || '';
    refreshStatsAndUI();
    persistAll(true);
  },
  onStartTower: (floor) => {
    if (isInTown) exitTownToBattle();
    setTimeout(() => battleScene?.startTowerRun?.(floor), 180);
  },
});
achTowerModal.init();
let powerSaveSession = null;
let powerSaveTimer = null;
function togglePowerSaveMode(forceState = null) {
  const ov = document.getElementById('power-save-overlay');
  if (!ov) return;
  const next = forceState !== null ? !!forceState : ov.classList.contains('hidden');
  window.__powerSaveMode = next;
  ov.classList.toggle('hidden', !next);
  if (next) {
    powerSaveSession = {
      startAt: Date.now(),
      startKills: gameState.kills || 0,
      startGold: gameState.gold || 0,
      highLoot: 0,
      pets: 0,
    };
    const updatePs = () => {
      if (!window.__powerSaveMode || !powerSaveSession) return;
      const sec = Math.max(1, Math.floor((Date.now() - powerSaveSession.startAt) / 1000));
      const hh = String(Math.floor(sec / 3600)).padStart(2, '0');
      const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      const k = Math.max(0, (gameState.kills || 0) - powerSaveSession.startKills);
      const g = Math.max(0, (gameState.gold || 0) - powerSaveSession.startGold);
      const gHr = Math.round((g / sec) * 3600);
      const elT = document.getElementById('ps-time'); if (elT) elT.textContent = `${hh}:${mm}:${ss}`;
      const elK = document.getElementById('ps-kills'); if (elK) elK.textContent = `${k.toLocaleString()} 隻`;
      const elG = document.getElementById('ps-gold'); if (elG) elG.textContent = `+${g.toLocaleString()} (${gHr.toLocaleString()}/時)`;
      const elL = document.getElementById('ps-loot'); if (elL) elL.textContent = `${powerSaveSession.highLoot} 裝 / ${powerSaveSession.pets} 寵`;
      const elH = document.getElementById('ps-hero-line');
      if (elH) elH.textContent = `【${gameState.nickname || '冒險者'}】Lv.${gameState.level} ・ 第 ${getStageLabel(gameState.stage)} 關 ・ 秒傷 ${computedStats.dps}`;
    };
    updatePs();
    clearInterval(powerSaveTimer);
    powerSaveTimer = setInterval(updatePs, 1000);
  } else {
    clearInterval(powerSaveTimer);
    powerSaveTimer = null;
  }
}
document.getElementById('btn-power-save')?.addEventListener('click', () => togglePowerSaveMode(true));
document.getElementById('power-save-overlay')?.addEventListener('click', () => togglePowerSaveMode(false));

document.getElementById('btn-exit-tower')?.addEventListener('click', () => {
  battleScene?.exitTowerMode?.('已主動撤退返回主城');
});
document.getElementById('btn-lobby-settings')?.addEventListener('click', () => hudSettings.openModal());
const heroShowcase = new HeroSkillShowcase();
const ui = new DashboardUI({
  getState: () => gameState,
  onSelectClass: (classId) => {
    if (classId === gameState.classId) return;
    switchStateToClass(classId, gameState);
    selectedLobbyClass = classId;
    const cls = CLASSES[classId];
    ui.addLog(`切換角色為【${cls.name} Lv.${gameState.level}】，已傳送至該角色所屬主城！`, 'system');
    refreshStatsAndUI();
    // v312-2: 切換職業隨即進主城時，不對休眠中 BattleScene 搶載圖集，改由出城喚醒時同步
    if (battleScene?.sys?.isActive()) {
      battleScene.syncMaxHp();
    }
    if (phaserGame) {
      if (battleScene?.trainingArena?.active) battleScene.exitTrainingArena();
    battleScene?.miniDpsHud?.hide?.();
    if (phaserGame.scene.isActive('BattleScene')) phaserGame.scene.sleep('BattleScene');
      battleScene?.setPaused?.(true);
      isInTown = false;
      isRecalling = false;
      enterTown(homeTownIdx(), true);
    }
    persistAll(true);
  },

  onEquipSkill: (slotIdx, skillId) => {
    const cid = gameState.classId || 'warrior';
    const book = cid === 'warrior' ? WARRIOR_SKILLS : (cid === 'ranger' ? RANGER_SKILLS : (cid === 'paladin' ? PALADIN_SKILLS : (cid === 'necro' ? NECRO_SKILLS : (cid === 'assassin' ? ASSASSIN_SKILLS : MAGE_SKILLS))));
    if (!gameState.equippedSkillsByClass) {
      gameState.equippedSkillsByClass = { warrior: ['whirlwind', null, null], ranger: ['volley', null, null], mage: ['meteor', null, null], paladin: ['blessed_hammer', null, null], necro: ['raise_skeleton', null, null], assassin: ['shadow_blitz', null, null] };
    }
    const eq = [...(gameState.equippedSkillsByClass[cid] || [null, null, null])];
    const existIdx = eq.indexOf(skillId);
    if (existIdx !== -1 && existIdx !== slotIdx) {
      eq[existIdx] = eq[slotIdx];
    }
    eq[slotIdx] = skillId;
    gameState.equippedSkillsByClass[cid] = eq;
    ui.addLog(`已將【${book[skillId]?.name}】裝備至技能槽 ${slotIdx + 1}`, 'system');
    refreshStatsAndUI();
    persistAll(true);
  },

  onEquipItem: (uid) => {
    const idx = gameState.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = gameState.inventory[idx];
    if (item.classReq && item.classReq !== 'all' && item.classReq !== gameState.classId) {
      ui.addLog(`職業不符，無法穿戴【${item.name}】！`, 'warn');
      return;
    }
    const prev = gameState.equipment[item.slot];
    gameState.equipment[item.slot] = item;
    gameState.inventory.splice(idx, 1);
    if (prev) gameState.inventory.unshift(prev);
    ui.selectedItemUid = null;
    ui.addLog(`裝備了 [${RARITIES[item.rarity].label}] ${item.name}`, 'system');
    refreshStatsAndUI();
    ui.renderItemInspector(item, true, gameState);
    persistAll(true);
  },

  onUpgradeItem: (uid, isEquipped) => {
    const item = isEquipped
      ? Object.values(gameState.equipment).find((i) => i && i.uid === uid)
      : gameState.inventory.find((i) => i.uid === uid);
    if (!item || (item.upgradeLevel || 0) >= MAX_ENHANCE_LEVEL) return;
    const { gold, dust } = getEquipEnhanceCost(item, gameState);
    if ((gameState.gold || 0) < gold || (gameState.dust || 0) < dust) {
      ui.addLog(`強化資源不足（需 ${gold} 金幣${dust ? ` + ${dust} 粉塵` : ''}）！`, 'warn');
      return;
    }
    gameState.gold -= gold;
    gameState.dust -= dust;
    const _arcLv0 = item.upgradeLevel || 0;
    const res = rollEnhance(item, (gameState.protectStones || 0) > 0, gameState);
    item.powerScore = calcItemPower(item);
    battleSfx.playEnhance(res.ok);
    arcEnhanced(_arcLv0);
    if (res.ok) {
      ui.addLog(`⚒️ 強化成功！「${item.name}」升至 +${res.newLv}（成功率 ${res.rate}%）！`, 'victory');
    } else {
      ui.addLog(`💨 強化失敗（${res.rate}%），「${item.name}」${res.demoted ? `降為 +${res.newLv}` : `維持 +${res.newLv}`}${res.protectedUsed ? '（保護石已生效）' : ''}！`, 'system');
      { const _rf = applyEnhanceRefund(gameState, res, { gold, dust }); if (_rf) ui.addLog(`🎰 賭徒籌碼：退還 ${_rf.gold} 金幣${_rf.dust ? ` + ${_rf.dust} 粉塵` : ''}`, 'loot'); }
    }
    refreshStatsAndUI();
    ui.renderItemInspector(item, isEquipped, gameState);
    persistAll(true);
  },

  onSalvageItem: (uid) => {
    const idx = gameState.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = gameState.inventory[idx];
    const rew = getSalvageReward(item);
    gameState.gold += rew.gold;
    gameState.dust += rew.dust;
    ps().salvaged += 1;
    gameState.inventory.splice(idx, 1);
    ui.selectedItemUid = null;
    ui.renderItemInspector(null, false, gameState);
    ui.addLog(`分解 ${item.name}：+${rew.gold} 金幣、+${rew.dust} 粉塵`, 'normal');
    refreshStatsAndUI();
    persistAll();
  },

  onSetDropFilter: (patch) => {
    const f = ensureDropFilter(gameState);
    if (patch && typeof patch === 'object') {
      if ('enabled' in patch) f.enabled = !!patch.enabled;
      if ('active' in patch) f.active = Math.max(0, Math.min(RULE_SLOTS - 1, Math.floor(Number(patch.active) || 0)));
      if (patch.rule && typeof patch.rule === 'object') Object.assign(f.sets[f.active], patch.rule);
      if (patch.resetRule) f.sets[f.active] = defaultRuleSet(f.active);
    }
    ensureDropFilter(gameState);
    refreshStatsAndUI();
    persistAll();
  },

  onSalvageAllJunk: () => {
    if (gameState.inventory.length === 0) return;
    const targets = new Set(['common', 'magic', 'rare', 'legendary'].filter((r) => gameState.autoSalvage?.[r]));
    if (targets.size === 0) { targets.add('common'); targets.add('magic'); }
    let count = 0, totalGold = 0, totalDust = 0;
    const vr = gameState.vaultRules || {};
    const isProtected = (it) => {
      if (vr.keepClassReq && it.classReq === gameState.classId) return true;
      if (vr.keepDoubleCrit) {
        const keys = new Set((it.affixes || []).map((a) => a.key));
        if (keys.has('critRate') && keys.has('critDmg')) return true;
      }
      return false;
    };
    gameState.inventory = gameState.inventory.filter((item) => {
      if (targets.has(item.rarity) && !isProtected(item)) {
        const rew = getSalvageReward(item);
        totalGold += rew.gold;
        totalDust += rew.dust;
        count++;
        return false;
      }
      return true;
    });
    if (count > 0) {
      ps().salvaged += count;
      gameState.gold += totalGold;
      gameState.dust += totalDust;
      ui.selectedItemUid = null;
      ui.renderItemInspector(null, false, gameState);
      ui.addLog(`分解 ${count} 件指定品質裝備：+${totalGold} 金幣、+${totalDust} 粉塵`, 'loot');
      refreshStatsAndUI();
      persistAll(true);
    } else {
      ui.addLog('背包內沒有符合所選品質的裝備可分解。', 'normal');
    }
  },

  onSellSelectedJunk: () => {
    if (gameState.inventory.length === 0) return;
    const targets = new Set(['common', 'magic', 'rare', 'legendary'].filter((r) => gameState.autoSalvage?.[r]));
    if (targets.size === 0) { targets.add('common'); targets.add('magic'); }
    let count = 0, totalGold = 0;
    const vr = gameState.vaultRules || {};
    const isProtected = (it) => {
      if (vr.keepClassReq && it.classReq === gameState.classId) return true;
      if (vr.keepDoubleCrit) {
        const keys = new Set((it.affixes || []).map((a) => a.key));
        if (keys.has('critRate') && keys.has('critDmg')) return true;
      }
      return false;
    };
    gameState.inventory = gameState.inventory.filter((item) => {
      if (targets.has(item.rarity) && !isProtected(item)) {
        const rew = getSalvageReward(item);
        totalGold += Math.round(rew.gold * 2.5 + rew.dust * 8);
        count++;
        return false;
      }
      return true;
    });
    if (count > 0) {
      gameState.gold += totalGold;
      ui.selectedItemUid = null;
      ui.renderItemInspector(null, false, gameState);
      ui.addLog(`出售 ${count} 件指定品質裝備換取 +${totalGold} 金幣！`, 'loot');
      refreshStatsAndUI();
      persistAll(true);
    } else {
      ui.addLog('背包內沒有符合所選品質的裝備可出售。', 'normal');
    }
  },

  onAutoEquipBest: () => {
    const cid = gameState.classId || 'warrior';
    let swapped = 0;
    const slots = ['weapon', 'helm', 'armor', 'boots', 'ring', 'amulet'];
    slots.forEach((slot) => {
      const cur = gameState.equipment[slot];
      let bestIdx = -1;
      let bestPwr = calcItemPower(cur);
      gameState.inventory.forEach((it, idx) => {
        if (it.slot !== slot) return;
        if (it.classReq && it.classReq !== 'all' && it.classReq !== cid) return;
        const p = calcItemPower(it);
        if (p > bestPwr) {
          bestPwr = p;
          bestIdx = idx;
        }
      });
      if (bestIdx !== -1) {
        const newIt = gameState.inventory.splice(bestIdx, 1)[0];
        if (cur) gameState.inventory.push(cur);
        gameState.equipment[slot] = newIt;
        swapped++;
      }
    });
    if (swapped > 0) {
      ui.selectedItemUid = null;
      ui.addLog(`⚔️ 一鍵最佳裝備：已自動換上 ${swapped} 件更高戰力裝備！`, 'victory');
      refreshStatsAndUI();
      persistAll(true);
    } else {
      ui.addLog('身上裝備已是目前職業最強配置！', 'system');
    }
  },

  onSortBag: () => {
    const cid = gameState.classId || 'warrior';
    const rRank = { legendary: 4, rare: 3, magic: 2, common: 1 };
    gameState.inventory.sort((a, b) => {
      const aOk = (!a.classReq || a.classReq === 'all' || a.classReq === cid) ? 1 : 0;
      const bOk = (!b.classReq || b.classReq === 'all' || b.classReq === cid) ? 1 : 0;
      if (aOk !== bOk) return bOk - aOk;
      if ((rRank[b.rarity] || 0) !== (rRank[a.rarity] || 0)) return (rRank[b.rarity] || 0) - (rRank[a.rarity] || 0);
      return calcItemPower(b) - calcItemPower(a);
    });
    ui.addLog('🧹 已依職業適用、稀有度與戰力自動整理背包！', 'system');
    refreshStatsAndUI();
    persistAll();
  },

  onToggleAutoSalvage: (rarity, checked) => {
    gameState.autoSalvage[rarity] = checked;
    persistAll();
  },

  onBuyUpgrade: (key) => {
    const cost = getUpgradeCost(key, gameState.upgrades[key] || 0);
    if (gameState.gold < cost) return;
    gameState.gold -= cost;
    gameState.upgrades[key] = (gameState.upgrades[key] || 0) + 1;
    refreshStatsAndUI();
    persistAll(true);
  },

  onUpgradeSkillNode: (nodeId) => {
    if ((gameState.skillPoints || 0) <= 0) return;
    if (noviceBlocksSkillSpend(gameState)) { ui.addLog('🔒 無職旅人還不能學習職業技能：技能點會先存著，Lv.8 覺醒後一次可用。', 'system'); return; }
    const node = SKILL_TREE_NODES.find((n) => n.id === nodeId);
    if (!node) return;
    const tree = gameState.skillTree || {};
    const cur = tree[nodeId] || 0;
    const nodeCap = node.kind === 'active' ? Math.max(node.maxLvl, SKILL_MAX_LEVEL) : node.maxLvl;
    if (cur >= nodeCap || !isNodeUnlocked(node, tree)) return;

    gameState.skillPoints -= 1;
    tree[nodeId] = cur + 1;
    gameState.skillTree = tree;

    const allActive = [
      { cid: 'warrior', book: WARRIOR_SKILLS },
      { cid: 'ranger',  book: RANGER_SKILLS },
      { cid: 'mage',    book: MAGE_SKILLS },
      { cid: 'paladin', book: PALADIN_SKILLS },
      { cid: 'necro',   book: NECRO_SKILLS },
      { cid: 'assassin',book: ASSASSIN_SKILLS },
    ];
    allActive.forEach(({ cid, book }) => {
      const unlockedSk = Object.values(book).find((s) => s.treeNodeId === nodeId);
      if (unlockedSk && cur === 0) {
        const eq = [...(gameState.equippedSkillsByClass?.[cid] || [null, null, null])];
        const emptySlot = eq.indexOf(null);
        if (emptySlot !== -1 && !eq.includes(unlockedSk.id)) {
          eq[emptySlot] = unlockedSk.id;
          gameState.equippedSkillsByClass[cid] = eq;
        }
      }
    });

    ui.addLog(`技能樹升級：【${node.name}】Lv.${cur + 1}`, 'system');
    refreshStatsAndUI();
    persistAll(true);
  },

  onResetSkillTree: () => {
    const totalSp = calcTotalEarnedSkillPoints(gameState);
    const cid = gameState.classId || 'warrior';
    gameState.skillTree = { w_whirlwind: 1, r_volley: 1, m_meteor: 1, p_hammer: 1, n_skeleton: 1, a_blitz: 1 };
    gameState.skillPoints = totalSp;
    if (!gameState.equippedSkillsByClass) gameState.equippedSkillsByClass = {};
    // v257: 洗點重置時清空目前職業技能欄 6 格，方便重新配置流派
    gameState.equippedSkillsByClass[cid] = [null, null, null, null, null, null];
    ui.addLog(`已重置技能樹並清空技能欄，可用技能點已依等級 (Lv.${gameState.level || 1}) 校準為 ${totalSp} 點。`, 'system');
    refreshStatsAndUI();
    persistAll(true);
  },

  onRebirth: () => {
    const gain = calcRebirthCrystals(gameState.maxStageReached || 1, gameState.abyssTier || 0);
    if (gain <= 0) return;
    gameState.soulCrystals = (gameState.soulCrystals || 0) + gain;
    gameState.rebirthCount = (gameState.rebirthCount || 0) + 1;
    // v330：魂晶商店的「起始等級／起始金幣」；巔峰點隨等級重置
    const startLv = 1 + getCrystalShopEffect(gameState, 'startLevel');
    gameState.level = startLv;
    gameState.exp = 0;
    gameState.skillPoints = startLv;
    gameState.peakAlloc = {};
    gameState.skillTree = { w_whirlwind: 1, r_volley: 1, m_meteor: 1, p_hammer: 1, n_skeleton: 1, a_blitz: 1 };
    gameState.equippedSkillsByClass = { warrior: ['whirlwind', null, null], ranger: ['volley', null, null], mage: ['meteor', null, null], paladin: ['blessed_hammer', null, null], necro: ['raise_skeleton', null, null], assassin: ['shadow_blitz', null, null] };
    gameState.gold = getCrystalShopEffect(gameState, 'startGold');
    gameState.stage = 1;
    gameState.wave = 1;
    gameState.maxStageReached = 1;
    gameState.upgrades = { atk: 0, hp: 0, crit: 0, speed: 0 };

    ui.addLog(`🌀 深淵輪迴成功！獲得 +${gain} 魂晶（目前共 ${gameState.soulCrystals} 顆）！`, 'victory');
    refreshStatsAndUI();
    if (battleScene) {
      if (battleScene?.sys?.isActive() || battleScene?.sys?.isSleeping()) {
        battleScene.refreshHeroClass(gameState.classId);
        battleScene.spawnWaveSquad();
      }
    }
    persistAll(true);
  },

  // v331：切換深淵階級（只能選已解鎖的階級；可隨時降階，不損失進度）
  onSetAbyssTier: (tier) => {
    const want = Math.max(0, Math.min(gameState.abyssTierMax || 0, Math.floor(Number(tier) || 0)));
    if (want === (gameState.abyssTier || 0)) return false;
    gameState.abyssTier = want;
    gameState.wave = 1;
    applyTierToEngines();
    ui.addLog(`🌌 深淵階級切換為 T${want}${want > 0 ? `（怪物與掉落 ×${BALANCE.tier.hp}^${want} 起算）` : '（標準）'}`, 'system');
    refreshStatsAndUI();
    if (battleScene?.sys?.isActive() && !isInTown) battleScene.spawnWaveSquad();
    persistAll(true);
    return true;
  },

  // v330：魂晶商店購買（只增加 crystalSpent，不降低 soulCrystals，所以不影響永久加成）
  onBuyCrystalShop: (id) => {
    const def = BALANCE.crystalShop[id];
    if (!def) return false;
    const lv = getCrystalShopLevel(gameState, id);
    if (lv >= def.max) return false;
    const cost = getCrystalShopCost(id, lv);
    if (getSpendableCrystals(gameState) < cost) return false;
    gameState.crystalSpent = (gameState.crystalSpent || 0) + cost;
    gameState.crystalShop = { ...(gameState.crystalShop || {}), [id]: lv + 1 };
    ui.addLog(`🔮 魂晶商店：【${def.label}】升到 Lv.${lv + 1}（花費 ${cost} 魂晶）`, 'system');
    refreshStatsAndUI();
    persistAll(true);
    return true;
  },

  onJumpStage: (targetStage) => {
    const target = Math.max(1, Math.min(100, targetStage));
    gameState.stage = target;
    gameState.wave = 1;
    resetStreak(gameState);
    if (target >= (gameState.playStats?.death?.retreatFrom || 0)) clearRetreat(gameState);
    if (isInTown) exitTownToBattle(true);
    ui.addLog(`傳送至第 ${getStageLabel(target)} 關刷寶。`, 'system');
    refreshStatsAndUI();
    if (battleScene && battleScene.scene?.isActive()) battleScene.spawnWaveSquad();
    persistAll(true);
  },

  onEquipPet: (petId) => {
    const cid = gameState.classId || 'warrior';
    if (!gameState.petByClass) gameState.petByClass = {};
    if (!petId) {
      gameState.equippedPetId = null;
      gameState.petByClass[cid] = null;
      ui.addLog('🐾 已卸下目前出戰寵物。', 'system');
    } else {
      const owned = (gameState.pets || []).some((p) => p.petId === petId);
      if (!owned) {
        ui.addLog('⚠️ 尚未持有此寵物，無法出戰。', 'warn');
        return;
      }
      gameState.equippedPetId = petId;
      gameState.petByClass[cid] = petId;
      const def = getPetDef(petId);
      ui.addLog(`🐾 已派遣【${def?.name || petId}】出戰！`, 'victory');
    }
    refreshStatsAndUI();
    persistAll(true);
  },

  onSummonPet: () => {
    const cost = 30;
    if ((gameState.petEssence || 0) < cost) {
      ui.addLog(`⚠️ 寵物精華不足（需要 ${cost} 精華）。`, 'warn');
      return;
    }
    gameState.petEssence -= cost;
    const r = Math.random() * 100;
    const rarity = r < 2.5 ? 'set' : (r < 10 ? 'legendary' : (r < 28 ? 'rare' : (r < 62 ? 'magic' : 'common')));
    const pool = PET_CATALOG.filter((p) => p.rarity === rarity);
    const tpl = pool[Math.floor(Math.random() * pool.length)] || PET_CATALOG[0];
    const newPet = {
      uid: `pet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      petId: tpl.id,
      name: tpl.name,
      rarity: tpl.rarity,
      school: tpl.school,
      emoji: tpl.emoji,
      upgradeLevel: 0,
      obtainedAt: Date.now(),
    };
    if (!gameState.pets) gameState.pets = [];
    gameState.pets.unshift(newPet);
    if (!gameState.unlockedPets) gameState.unlockedPets = [];
    if (!gameState.unlockedPets.includes(tpl.id)) gameState.unlockedPets.push(tpl.id);
    if (!gameState.equippedPetId) gameState.equippedPetId = tpl.id;
    ui.addLog(`✨ 召喚成功！獲得 [${RARITIES[tpl.rarity]?.label || '普通'}] ${tpl.name}！`, 'loot');
    refreshStatsAndUI();
    persistAll(true);
  },

  onEnhancePet: (uid, useProtect = false) => {
    const pet = (gameState.pets || []).find((p) => p.uid === uid);
    if (!pet) return;
    const lv = pet.upgradeLevel || 0;
    if (lv >= MAX_ENHANCE_LEVEL) {
      ui.addLog(`🐾 此寵物已達強化上限 +${MAX_ENHANCE_LEVEL}！`, 'system');
      return;
    }
    const { gold, essence } = getPetEnhanceCost(pet);
    if ((gameState.gold || 0) < gold || (gameState.petEssence || 0) < essence) {
      ui.addLog(`⚠️ 強化材料不足（需要 ${gold.toLocaleString()} 金幣、${essence} 精華）。`, 'warn');
      return;
    }
    gameState.gold -= gold;
    gameState.petEssence -= essence;
    // v321: 原本呼叫 rollEnhance(lv, protectedUsed)：簽名是 (entity, useProtectStone, gameState)，
    // 傳入數字會在嚴格模式下拋 TypeError（金幣、精華、保護石都已扣掉卻沒強化），且 res.nextLevel／success 皆不存在
    const res = rollEnhance(pet, !!useProtect && lv >= 6, gameState);
    if (res.ok) {
      ui.addLog(`⚒️ 寵物強化成功！【${pet.name}】升至 +${pet.upgradeLevel}！`, 'victory');
    } else if (res.demoted) {
      ui.addLog(`💥 寵物強化失敗，【${pet.name}】降至 +${pet.upgradeLevel}。`, 'warn');
    } else {
      ui.addLog(`🛡️ 寵物強化失敗，【${pet.name}】維持 +${pet.upgradeLevel}${res.protectedUsed ? '（保護石已生效）' : ''}。`, 'system');
    }
    refreshStatsAndUI();
    persistAll(true);
  },

  onSalvagePet: (uid) => {
    const idx = (gameState.pets || []).findIndex((p) => p.uid === uid);
    if (idx === -1) return;
    const pet = gameState.pets[idx];
    const essMap = { common: 4, magic: 8, rare: 15, legendary: 30, set: 60 };
    const gain = (essMap[pet.rarity] || 4) + (pet.upgradeLevel || 0) * 5;
    gameState.pets.splice(idx, 1);
    if (gameState.equippedPetId === pet.petId && !gameState.pets.some((p) => p.petId === pet.petId)) {
      gameState.equippedPetId = null;
      if (gameState.petByClass) gameState.petByClass[gameState.classId || 'warrior'] = null;
    }
    gameState.petEssence = (gameState.petEssence || 0) + gain;
    ui.addLog(`✨ 分解寵物【${pet.name}】，獲得 +${gain} 寵物精華。`, 'loot');
    refreshStatsAndUI();
    persistAll(true);
  },

  onSalvageDupPets: () => {
    const pets = gameState.pets || [];
    const bestById = new Map();
    pets.forEach((p) => {
      const cur = bestById.get(p.petId);
      if (!cur || (p.upgradeLevel || 0) > (cur.upgradeLevel || 0)) bestById.set(p.petId, p);
    });
    const keepUids = new Set(Array.from(bestById.values()).map((p) => p.uid));
    const essMap = { common: 4, magic: 8, rare: 15, legendary: 30, set: 60 };
    let count = 0;
    let totalGain = 0;
    gameState.pets = pets.filter((p) => {
      if (keepUids.has(p.uid)) return true;
      count += 1;
      totalGain += (essMap[p.rarity] || 4) + (p.upgradeLevel || 0) * 5;
      return false;
    });
    if (count === 0) {
      ui.addLog('🐾 目前沒有重複的寵物可分解。', 'system');
      return;
    }
    gameState.petEssence = (gameState.petEssence || 0) + totalGain;
    ui.addLog(`🧹 一鍵分解 ${count} 隻重複寵物，獲得 +${totalGain} 寵物精華！`, 'loot');
    refreshStatsAndUI();
    persistAll(true);
  },

  onChangeStage: (delta) => {
    const target = Math.max(1, Math.min(100, gameState.stage + delta));
    if (target === gameState.stage) return;
    gameState.stage = target;
    gameState.wave = 1;
    if (isInTown) exitTownToBattle(true);
    ui.addLog(`切換至第 ${getStageLabel(target)} 關刷寶。`, 'system');
    refreshStatsAndUI();
    if (battleScene && battleScene.scene?.isActive()) battleScene.spawnWaveSquad();
    persistAll();
  },
});

// v232: 10 分鐘滾動經驗效率追蹤器（供經驗條懸停顯示 EXP/hr 與預計升級時間）
const _expSamples = [];
if (typeof window !== 'undefined') {
  window.__EXP_TRACKER__ = {
    record(xp) {
      if (xp <= 0) return;
      const now = Date.now();
      _expSamples.push({ ts: now, xp });
      const cutoff = now - 600000;
      while (_expSamples.length > 0 && _expSamples[0].ts < cutoff) _expSamples.shift();
    },
    getExpPerHour() {
      const now = Date.now();
      const cutoff = now - 600000;
      while (_expSamples.length > 0 && _expSamples[0].ts < cutoff) _expSamples.shift();
      if (_expSamples.length < 2) return 0;
      const total = _expSamples.reduce((s, r) => s + r.xp, 0);
      const spanSec = Math.max(15, (now - _expSamples[0].ts) / 1000);
      return Math.round((total / spanSec) * 3600);
    },
  };
}

// v329: 帳號層級遊玩統計（遊玩時間、掉落、擊殺首領、總收入）；缺欄位時由 migrateSave 補齊
function ps() {
  if (!gameState.playStats || !Array.isArray(gameState.playStats.mythicGaps)) migrateSave(gameState);
  return gameState.playStats;
}

function grantExp(amount, opts = {}) {
  const expBuffMult = ((gameState.potionBuffs?.expUntil || 0) > Date.now()) ? 1.25 : 1.0;
  const gapMult = opts.skipGap ? 1.0 : calcLevelGapExpMult(gameState.level || 1, opts.stage || gameState.stage || 1);
  let gained = opts.raw ? Math.max(1, Math.round(amount)) : Math.max(1, Math.round(amount * (computedStats.expMult || 1) * expBuffMult * gapMult));
  // V398 S6 經驗蓄能壓級鎖：上鎖期間經驗存進反應爐，不升級（超過上限的部分丟棄）
  if (!opts.raw && gameState.isekai?.xpbank?.on && isFeatureOn('isekai') && gameState.isekai.system?.id === 'xp_bank') { bankDeposit(gameState.isekai.xpbank, gained, getExpToNext(gameState.level || 1)); return; }
  if (opts.noviceCap) gained = Math.max(0, Math.min(gained, noviceExpHeadroom(gameState, getExpToNext)));   // V394 B6：無職期離線經驗最多停在 Lv.7 的 99%
  gameState.exp += gained;
  ps().totalExp += gained;
  if (!opts.skipTrack) window.__EXP_TRACKER__?.record?.(gained);
  let need = getExpToNext(gameState.level);
  while (gameState.exp >= need) {
    gameState.exp -= need;
    gameState.level += 1;
    gameState.skillPoints = (gameState.skillPoints || 0) + 1;
    need = getExpToNext(gameState.level);
    battleSfx.playLevelUp();
    ui.addLog(`🎉 角色升級至 Lv.${gameState.level}（獲得 +1 技能點）`, 'victory');
  }
  syncActiveClassProgress(gameState);
}

function handleLootDrop(item, quiet = false) {
  if (!item) return null;
  // V342：圖鑑解鎖（先於過濾與分解，看過就算）
  if (item.slot && !item.isPet) { if (item.rarity === 'mythic') recordMythic(gameState, item); else recordGear(gameState, item); }
  // V338：統計完美詞綴
  if (item.slot && !item.isPet) {
    const st = ps();
    st.gearDrops += 1;
    const pc = item.perfectCount || 0;
    if (pc > 0) { st.perfectGear += 1; st.perfectAffixes += pc; }
  }
  // V338：神話重複掉落 → 升級已有複本，滿級則換獎勵
  if (item.rarity === 'mythic') {
    const res = resolveMythicDrop(gameState, item);
    if (res.action === 'upgrade') {
      res.target.powerScore = calcItemPower(res.target);
      recordMythic(gameState, res.target);
      ui.addLog(`🌌 【神話升華】「${res.target.name}」完美度提升至 ${'★'.repeat(res.level)}（${res.level}/3）！`, 'victory');
      return null;
    }
    if (res.action === 'dupe') {
      ui.addLog(`🌌 重複掉落「${item.name}」（已滿完美）：轉換為 +${res.crystals} 魂晶、+${res.dust} 粉塵。`, 'victory');
      return null;
    }
  }
  // V398 S6 點石成金煉成陣：白／藍裝備直接熔成金幣（比分解多），不進背包
  if (item.slot && !item.isPet) {
    const _sm = sysEmit(gameState, 'onDrop', { kind: 'smelt', rarity: item.rarity });
    if (_sm && _sm.smeltMult > 0) {
      const rew = getSalvageReward(item);
      const g = Math.max(1, Math.round(rew.gold * _sm.smeltMult));
      gameState.gold += g; gameState.dust += rew.dust; ps().salvaged += 1;
      if (!quiet) ui.addLog(`🔥 煉成陣熔煉 [${RARITIES[item.rarity].label}] ${item.name} (+${g}金/+${rew.dust}粉)`, 'normal');
      if (arcNote('smelt', 1, { chapter: Math.max(1, Math.ceil((gameState.stage || 1) / 10)) })) arcChanged();
      return null;
    }
  }
  // V338：撿取過濾規則（只作用於裝備；神話永遠保留）
  if (filterRejects(item, gameState)) {
    const rew = getSalvageReward(item);
    gameState.gold += rew.gold;
    gameState.dust += rew.dust;
    ps().salvaged += 1;
    return null;
  }
  if (item.rarity !== 'mythic' && (gameState.autoSalvage[item.rarity] || gameState.inventory.length >= 60)) {
    const rew = getSalvageReward(item);
    gameState.gold += rew.gold;
    gameState.dust += rew.dust;
    ps().salvaged += 1;
    if (!quiet) ui.addLog(`自動分解 [${RARITIES[item.rarity].label}] ${item.name} (+${rew.gold}金/+${rew.dust}粉)`, 'normal');
    return null;
  }
  gameState.inventory.unshift(item);
  const equipped = gameState.equipment[item.slot];
  if (calcItemPower(item) > calcItemPower(equipped)) {
    ui.markBagUpgradeDot();
  }
  const r = RARITIES[item.rarity];
  if (item.rarity === 'mythic') { ui.addLog(`🌌 【神話暗金降臨】獲得終局神裝「${item.name}」（太古★×${item.greaterCount || 2}）！`, 'victory'); }
  else if (!quiet && (item.perfectCount || 0) > 0 && (item.rarity === 'rare' || item.rarity === 'legendary' || item.rarity === 'set')) {
    ui.addLog(`✦ 掉落含 ${item.perfectCount} 條完美詞綴的 ${RARITIES[item.rarity].label} 裝備：${item.name}`, 'loot');
  }
  if (!quiet && (item.rarity === 'legendary' || item.rarity === 'rare')) {
    ui.addLog(`✨ 掉落 [${r.label}] ${item.name} (戰力 ${item.powerScore})！`, 'victory');
  }
  return item;
}

function initPhaserGame() {
  if (phaserGame) {
    requestAnimationFrame(() => {
      phaserGame.scale.refresh();
      if (phaserGame.scene.isActive('BattleScene')) phaserGame.scene.sleep('BattleScene');
      battleScene?.setPaused?.(true);
      if (battleScene?.sys?.isActive()) {
        battleScene.syncMaxHp?.();
      }
      isInTown = false;
      isRecalling = false;
      enterTown(homeTownIdx(), true);
    });
    return;
  }
  const stageEl = document.getElementById('phaser-stage');
  const w = Math.max(640, stageEl?.clientWidth || window.innerWidth);
  const h = Math.max(400, stageEl?.clientHeight || window.innerHeight);

  const config = {
    type: Phaser.AUTO,
    parent: 'phaser-stage',
    width: w,
    height: h,
    backgroundColor: '#090b10',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [],
  };

  window.__IDLE_ARPG_BRIDGE__ = {
    getState: () => gameState,
    debugDrop: (rarity = 'common', stage = 3) => handleLootDrop(generateBlackMarketItem(stage, gameState.classId || 'warrior', rarity)),   // V398：自動化測試用（強制掉一件指定稀有度的裝備走完整撿取流程）
    // V335：原本只在模組載入時「若橋接物件已存在」才掛上 saveNow，但橋接物件在稍後才建立，所以技能樹／快換選單的即時存檔一直是空操作
    saveNow: () => { try { refreshStatsAndUI(); persistAll(); } catch (e) { console.warn('saveNow 失敗', e); } },
    getStats: () => computedStats,
    addLog: (msg, type, cat) => ui.addLog(msg, type, cat),
    refreshUI: () => { refreshStatsAndUI(); persistAll(true); },
    openWorldMap: () => openWorldMap25D(),
    getAbyssTier: () => ({ tier: gameState.abyssTier || 0, max: gameState.abyssTierMax || 0 }),
    setAbyssTier: (t) => ui.handlers.onSetAbyssTier(t),
    getLiveCombatBuffs: () => {
      const list = [];
      const bs = battleScene;
      if (!bs || !bs.time) return list;
      const now = bs.time.now;
      if ((bs.heroBarrierHp || 0) > 0 && now < (bs.heroBarrierUntil || 0)) {
        const rem = Math.max(1, Math.ceil((bs.heroBarrierUntil - now) / 1000));
        list.push({ img: 'buff_barrier', name: '護盾屏障', tip: `目前護盾值：${Math.round(bs.heroBarrierHp)}（剩餘 ${rem}s）`, col: '#38bdf8', label: `${rem}s` });
      }
      if (now < (bs.heroInvulnUntil || 0)) {
        const rem = Math.max(1, Math.ceil((bs.heroInvulnUntil - now) / 1000));
        list.push({ img: 'buff_invuln', name: '無敵狀態', tip: `免疫所有傷害與控制（剩餘 ${rem}s）`, col: '#fb7185', label: `${rem}s` });
      }
      if (now < (bs.necroFrenzyUntil || 0) || now < (bs.enlightenmentUntil || 0)) {
        const until = Math.max(bs.necroFrenzyUntil || 0, bs.enlightenmentUntil || 0);
        const rem = Math.max(1, Math.ceil((until - now) / 1000));
        list.push({ img: 'buff_frenzy', name: '爆發狂熱', tip: `技能／召喚攻速與回能大幅提升（剩餘 ${rem}s）`, col: '#2dd4bf', label: `${rem}s` });
      }
      if ((bs.necroBloodOrbStacks || 0) > 0) {
        list.push({ img: 'buff_overpower', name: '鮮血壓制層數', tip: `累積 ${bs.necroBloodOrbStacks} 層鮮血球，達 3 層下一次鮮血技能觸發壓制暴擊`, col: '#f43f5e', label: `×${bs.necroBloodOrbStacks}` });
      }
      return list;
    },
    wipeAllProgressAndRestart: async ({ keepSettings = true } = {}) => {
      window.__WIPE_IN_PROGRESS__ = true;
      try {
        const u = getCurrentUser();
        if (u?.uid) {
          await deleteCloudSave(u.uid);
        }
        const savedSettings = {};
        // S2a：只清除目前存檔槽；另一個槽的存檔與開發旗標一律保留
        const _curKey = localSaveKey();
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k === 'ff_flags' || (k.startsWith('desk_diablo_idle_save_v1') && k !== _curKey))) savedSettings[k] = localStorage.getItem(k);
        }
        if (keepSettings) {
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.includes('hud_settings') || k.includes('settings_v') || k.includes('audio'))) {
              savedSettings[k] = localStorage.getItem(k);
            }
          }
        }
        localStorage.clear();
        for (const [k, v] of Object.entries(savedSettings)) {
          localStorage.setItem(k, v);
        }
      } catch (err) {
        console.warn('刪除進度過程異常:', err);
      }
      window.location.reload();
    },
    jumpStage: (stNum) => ui.handlers?.onJumpStage?.(stNum),
    enterChapterTown: (chIdx) => {
      if (isInTown && townScene?.townData?.chapterIdx === chIdx) return;
      if (isInTown) { isInTown = false; }
      enterTown(Math.max(0, Math.min(9, chIdx)), true);
    },
    acceptQuest: (q) => {
      if (!q || !q.id) return false;
      if (!Array.isArray(gameState.acceptedQuests)) gameState.acceptedQuests = [];
      if (!gameState.acceptedQuestDefs) gameState.acceptedQuestDefs = {};
      if (!gameState.acceptedQuests.includes(q.id)) {
        gameState.acceptedQuests.push(q.id);
      }
      const progType = q.id.includes('_q2') || q.id.includes('boss_pro') ? 'boss'
        : (q.id.startsWith('grow_lv') ? 'level'
        : (q.id.startsWith('grow_st') ? 'stage'
        : (q.id.startsWith('daily_bless') ? 'bless'
        : (q.id.startsWith('daily_kill') ? 'daily_kill'
        : (q.id.startsWith('daily_boss') ? 'daily_boss' : 'kills')))));
      gameState.acceptedQuestDefs[q.id] = {
        id: q.id, catLabel: q.catLabel, tag: q.tag, cls: q.cls, title: q.title,
        req: q.req, progType, rewardTags: q.rewardTags, rewards: q.rewards,
      };
      ui.addLog(`📜 已接取任務「${q.title}」，開始追蹤進度。`, 'system');
      persistAll(true);
      return true;
    },
    abandonQuest: (qid) => {
      if (!qid || !Array.isArray(gameState.acceptedQuests)) return false;
      const before = gameState.acceptedQuests.length;
      gameState.acceptedQuests = gameState.acceptedQuests.filter((id) => id !== qid);
      if (gameState.acceptedQuestDefs) delete gameState.acceptedQuestDefs[qid];
      if (gameState.acceptedQuests.length !== before) {
        ui.addLog('🗑️ 已放棄該追蹤任務。', 'system');
        persistAll(true);
        return true;
      }
      return false;
    },
    returnToLobby: () => {
      persistAll(true);
      gameStarted = false;
      townBgm.stop();
      if (battleScene) battleScene.setPaused(true);
      if (phaserGame?.scene?.isActive('TownScene')) phaserGame.scene.sleep('TownScene');
      if (phaserGame?.scene?.isActive('BattleScene')) phaserGame.scene.sleep('BattleScene');
      gameScreen.classList.add('hidden');
      welcomeAuthStep.classList.add('hidden');
      welcomeClassStep.classList.remove('hidden');
      welcomeScreen.classList.remove('hidden');
      if (typeof renderWelcomeClasses === 'function') renderWelcomeClasses();
    },
    exitGameToAuth: async () => {
      persistAll(true);
      townBgm.stop();
      if (battleScene) battleScene.setPaused(true);
      if (phaserGame?.scene?.isActive('TownScene')) phaserGame.scene.sleep('TownScene');
      if (phaserGame?.scene?.isActive('BattleScene')) phaserGame.scene.sleep('BattleScene');
      try { await signOutGoogle(); } catch { /* ignore */ }
      gameStarted = false;
      gameScreen.classList.add('hidden');
      welcomeClassStep.classList.add('hidden');
      welcomeAuthStep.classList.remove('hidden');
      welcomeScreen.classList.remove('hidden');
    },
    claimCategorizedQuest: (q) => {
      if (!q || !q.id) return false;
      if (!gameState.bountyProgress) gameState.bountyProgress = { bossKills: 0, claimed: {} };
      if (!gameState.bountyProgress.claimed) gameState.bountyProgress.claimed = {};
      if (gameState.bountyProgress.claimed[q.id]) return false;
      gameState.bountyProgress.claimed[q.id] = true;
      if (Array.isArray(gameState.acceptedQuests)) {
        gameState.acceptedQuests = gameState.acceptedQuests.filter((id) => id !== q.id);
      }

      const r = q.rewards || {};
      const parts = [];
      if (r.gold) { gameState.gold = (gameState.gold || 0) + r.gold; parts.push(`${r.gold.toLocaleString()} 金幣`); }
      if (r.dust) { gameState.dust = (gameState.dust || 0) + r.dust; parts.push(`${r.dust} 粉塵`); }
      if (r.sp) { gameState.skillPoints = (gameState.skillPoints || 0) + r.sp; parts.push(`+${r.sp} 技能點`); }
      if (r.protectStones) { gameState.protectStones = (gameState.protectStones || 0) + r.protectStones; parts.push(`${r.protectStones} 保護石`); }
      if (r.crystals) { gameState.soulCrystals = (gameState.soulCrystals || 0) + r.crystals; parts.push(`${r.crystals} 魂晶`); }
      if (r.petEssence) { gameState.petEssence = (gameState.petEssence || 0) + r.petEssence; parts.push(`${r.petEssence} 寵物精華`); }
      if (r.rareBox) {
        handleLootDrop(generateLoot(Math.max(r.stageHint || 1, gameState.maxStageReached || 1), true, 160, false, gameState.classId));
        parts.push('稀有裝備箱');
      }
      if (r.legendaryBox) {
        handleLootDrop(generateLoot(Math.max(r.stageHint || 5, gameState.maxStageReached || 5), true, 380, false, gameState.classId));
        parts.push('傳說裝備箱');
      }
      if (r.potionBundle) {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        const nowTs = Date.now();
        gameState.potionBuffs.expUntil = Math.max(nowTs, gameState.potionBuffs.expUntil || 0) + 120000;
        gameState.potionBuffs.mfUntil = Math.max(nowTs, gameState.potionBuffs.mfUntil || 0) + 120000;
        parts.push('經驗+尋寶藥水禮盒(120秒)');
      }
      ui.addLog(`📜 完成【${q.catLabel || '任務'}】「${q.title}」：獲得 ${parts.join(' + ')}！`, 'victory');
      refreshStatsAndUI();
      persistAll(true);
      return true;
    },
    vaultDepositToTab: (tabIdx, uid) => {
      const t = Math.max(0, Math.min(3, Number(tabIdx) || 0));
      if (!Array.isArray(gameState.vaultTabs)) {
        gameState.vaultTabs = [Array.isArray(gameState.vaultItems) ? [...gameState.vaultItems] : [], [], [], []];
      }
      while (gameState.vaultTabs.length < 4) gameState.vaultTabs.push([]);
      if (gameState.vaultTabs[t].length >= 24) {
        ui.addLog(`⚠️ 第 ${t + 1} 頁倉庫已滿（上限 24 格），請切換其他分頁。`, 'warn');
        return false;
      }
      const idx = (gameState.inventory || []).findIndex((it) => it && it.uid === uid);
      if (idx === -1) return false;
      const [item] = gameState.inventory.splice(idx, 1);
      gameState.vaultTabs[t].push(item);
      gameState.vaultItems = gameState.vaultTabs[0];
      ui.addLog(`🏦 已將【${item.name}】存入倉庫第 ${t + 1} 頁。`, 'system');
      refreshStatsAndUI();
      persistAll(true);
      return true;
    },
    vaultWithdrawFromTab: (tabIdx, slotIdx) => {
      const t = Math.max(0, Math.min(3, Number(tabIdx) || 0));
      if (!Array.isArray(gameState.vaultTabs) || !gameState.vaultTabs[t]?.[slotIdx]) return false;
      if ((gameState.inventory || []).length >= 60) {
        ui.addLog('⚠️ 背包已滿（60 格），請先清理背包再取出。', 'warn');
        return false;
      }
      const [item] = gameState.vaultTabs[t].splice(slotIdx, 1);
      gameState.inventory.unshift(item);
      gameState.vaultItems = gameState.vaultTabs[0];
      ui.addLog(`🎒 已從倉庫第 ${t + 1} 頁取出【${item.name}】。`, 'system');
      refreshStatsAndUI();
      persistAll(true);
      return true;
    },
    claimBounty: (qid, rewardGold = 1000, rewardType = 'gear', stageHint = 1) => {
      if (!gameState.bountyProgress) gameState.bountyProgress = { bossKills: 0, claimed: {} };
      if (gameState.bountyProgress.claimed[qid]) return false;
      gameState.bountyProgress.claimed[qid] = true;
      gameState.gold = (gameState.gold || 0) + rewardGold;
      if (rewardType === 'sp') {
        gameState.skillPoints = (gameState.skillPoints || 0) + 1;
        ui.addLog(`📜 任務完成：獲得 ${rewardGold.toLocaleString()} 金幣與 +1 技能點！`, 'victory', 'system');
      } else {
        const mf = rewardType === 'legendary' ? 360 : 160;
        handleLootDrop(generateLoot(Math.max(stageHint, gameState.maxStageReached || 1), true, mf, false, gameState.classId));
        ui.addLog(`📜 任務完成：獲得 ${rewardGold.toLocaleString()} 金幣與${rewardType === 'legendary' ? '傳說保底箱' : '高階稀有箱'}！`, 'victory', 'loot');
      }
      refreshStatsAndUI();
      persistAll(true);
      return true;
    },
    callbacks: {
      onSkillTicks: (ratios, cdDetails) => ui.updateSkillProgress(ratios, cdDetails),
      onVitalsTick: (vitals) => ui.updateVitals(vitals),
      onHudTick: (data) => {
        ui.updateTargetFrame(data.target);
        ui.updateStageTracker(data.tracker);
        ui.renderMinimap(data.minimap);
      },
      onTowerFloorCleared: (floor) => {
        gameState.maxTowerFloor = Math.max(gameState.maxTowerFloor || 0, floor);
        const goldRew = floor * 450;
        const dustRew = 18 + floor * 6;
        gameState.gold = (gameState.gold || 0) + goldRew;
        gameState.dust = (gameState.dust || 0) + dustRew;
        if (floor % 5 === 0) {
          gameState.soulCrystals = (gameState.soulCrystals || 0) + 2;
          gameState.petEssence = (gameState.petEssence || 0) + 25;
          const setEq = generateBlackMarketItem(Math.min(100, Math.max(gameState.maxStageReached || 1, floor * 3)), gameState.classId, 'set');
          gameState.inventory.unshift(setEq);
          ui.addLog(`🌀 突破無盡塔第 ${floor} 層！獲得綠色套裝【${setEq.name}】+ 2 魂晶 + 25 寵物精華！`, 'victory');
        } else {
          ui.addLog(`🌀 突破無盡塔第 ${floor} 層！（+${goldRew} 金幣 / +${dustRew} 粉塵）`, 'victory');
        }
        battleSfx.playLevelUp();
        refreshStatsAndUI();
        persistAll(true);
      },
      onInstanceCleared: (inst) => {
        const def = inst.def;
        if (def.kind === 'weekly') {
          const r = claimWeeklyClear(gameState, inst.clearMs);
          ui.addLog(`👑 擊敗週首領【${def.name}】！用時 ${(inst.clearMs / 1000).toFixed(1)} 秒${r.rewarded ? (r.first ? '（本週首次通關）' : '') : ''}`, 'victory');
          if (r.gave.length) ui.addLog(`🎁 獎勵：${r.gave.join('、')}`, 'victory');
          if (r.mythic) handleLootDrop(r.mythic);
        } else {
          const r = claimChallengeClear(gameState, def.id, inst.clearMs);
          ui.addLog(`⚔️ 通關限時挑戰【${def.name}】！用時 ${(inst.clearMs / 1000).toFixed(1)} 秒`, 'victory');
          if (r.gave.length) ui.addLog(`🎁 ${r.gave.join('、')}`, 'victory');
        }
        battleSfx.playLevelUp();
        refreshStatsAndUI();
        persistAll(true);
      },
      onInstanceExit: (inst, reason) => {
        if (reason) ui.addLog(`${inst.def.kind === 'weekly' ? '👑 週首領' : '⚔️ 限時挑戰'}（${inst.def.name}）：${reason}`, 'system');
        enterTown(homeTownIdx());
      },
      onTowerExit: (floor, reason) => {
        if (reason) ui.addLog(`🌀 無盡深淵塔（第 ${floor} 層）：${reason}`, 'system');
        enterTown(homeTownIdx());
      },
      onLootPickedUp: (item) => {
        if (!item) return;
        {
          const d = ps().drops;
          const key = item.isPet ? 'pet' : item.rarity;
          if (key in d) d[key] += 1;
          if (item.rarity === 'mythic') ps().bossesSinceMythic = 0;
        }
        if (item.isPet) {
          if (powerSaveSession) powerSaveSession.pets += 1;
          if (!gameState.pets) gameState.pets = [];
          gameState.pets.push(item);
          if (!gameState.equippedPetId) gameState.equippedPetId = item.petId;
          ui.addLog(`🐾 拾取寵物 [${RARITIES[item.rarity]?.label || '普通'}] ${item.name}！`, 'loot');
          refreshStatsAndUI();
          persistAll(true);
          return;
        }
        if (powerSaveSession && (item.rarity === 'legendary' || item.rarity === 'set')) powerSaveSession.highLoot += 1;
        handleLootDrop(item);
        refreshStatsAndUI();
        persistAll();
      },
      // V392 S3：系統升階事件（旗標關閉或沒綁定系統時 sysArc 內部直接略過）
      onArcCrit: (c) => { if (noteCrit(gameState, c)) arcChanged(); },
      onArcKill: (c) => { if (noteKill(gameState, c)) arcChanged(takeLastItem(gameState)); },
      onArcWave: (c) => { if (noteWave(gameState, c)) arcChanged(); },
      onArcSteal: (c) => { if (arcNote('steal', 1, c) | (c.elite || c.boss ? arcNote('steal_big', 1, c) : 0) | (c.elite ? arcNote('steal_elite', 1, c) : 0) | (c.boss ? arcNote('steal_boss', 1, c) : 0)) arcChanged(); },
      onArcEvent: (k, c) => { if (arcNote(k, 1, c)) arcChanged(); },
      onArcDeath: () => noteArcDeath(),
      onMonsterKilled: (mob, waveCleared) => {
        // V342：週首領／挑戰的怪不掉一般戰利品、不計一般統計（獎勵由通關結算）
        if (mob && mob.isInstance) return { item: null, pet: null, potion: null };
        if (mob && mob.isBoss && !mob.isTrainingDummy) {     // V364：手動操作獎勵（閃開預警技能）
          const mb = settleBossFight(gameState, mob.stage || gameState.stage, battleScene?._bossDodges || 0, battleScene?._bossHits || 0);
          if (mb) { ui.addLog(`🎯 ${mb.label}：額外 💎粉塵 ×${mb.dust}`, 'victory'); try { battleScene?.spawnFloatingText?.(battleScene.hero.x, battleScene.hero.y - 100, `🎯 ${mb.label} +${mb.dust}💎`, '#67e8f9', 17); } catch { /* 演出失敗不影響結算 */ } }
        }
        const cCnt = battleScene?.comboCount || 0;
        const comboMult = cCnt >= 100 ? 1.3 : (cCnt >= 60 ? 1.18 : (cCnt >= 30 ? 1.1 : (cCnt >= 15 ? 1.05 : 1)));
        const _sysGold = sysEmit(gameState, 'onDrop', { kind: 'gold', mob });   // 穿越重構：金幣磁場等；旗標關閉時為 null
        const goldGain = Math.round(mob.gold * (1 + computedStats.goldFind / 100) * comboMult * (1 + ((_sysGold && _sysGold.goldPct) || 0) / 100));
        gameState.gold += goldGain;
        ps().totalGold += goldGain;
        gameState.kills += 1;
        ps().kills += 1;
        if (recordMonster(gameState, mob.id)) ui.addLog(`📖 圖鑑新增：${mob.name}`, 'normal');
        if (mob.isBoss) {
          ps().bossKills += 1;
          ps().bossesSinceMythic += 1;
          if (!gameState.bountyProgress) gameState.bountyProgress = { bossKills: 0, claimed: {} };
          gameState.bountyProgress.bossKills = (gameState.bountyProgress.bossKills || 0) + 1;
          gameState.glyphXp = (gameState.glyphXp || 0) + Math.round(25 + (mob.stage || 1) * 4);
        }
        grantExp(Math.round(mob.exp * comboMult), { stage: mob.stage });
        { const _sysK = sysEmit(gameState, 'onKill', { mob, elite: !!(mob.isBoss || mob.isMiniBoss || mob.isElite || mob.isRare) }); if (_sysK && _sysK.expMult > 0) grantExp(Math.round(mob.exp * _sysK.expMult), { stage: mob.stage }); if (_sysK && _sysK.healPct > 0) battleScene?.healHero?.(Math.max(1, Math.round(computedStats.maxHp * _sysK.healPct / 100))); if (_sysK && (_sysK.killChain || _sysK.chain || _sysK.minion)) battleScene?.applySysKillEffects?.(_sysK, mob, computedStats); applyStoryKillEffects(mob, _sysK); }   // 穿越重構：經驗結晶等；V397 S6：首殺遺物、淬鍊血刃、冷卻節拍器

        // V338：神話保底（只計 stage ≥ minStage 的首領）
        const _st = ps();
        const _eligBoss = mob.isBoss && mob.stage >= BALANCE.mythic.minStage;
        let dropped = generateLoot(mob.stage, mob.isBoss, computedStats.magicFind, false, gameState.classId, { pity: _st.mythicPity });
        // 穿越重構：幸運骰。每 N 件裝備掉落保底一件至少稀有；保底重擲遇到神話會丟棄再擲，不影響神話機率
        if (dropped) {
          const _sysItem = sysEmit(gameState, 'onDrop', { kind: 'item', sinceLast: _luckyDiceSince, stacks: gameState.isekai?.luck || 0 });
          _luckyDiceSince += 1;
          if (_sysItem && _sysItem.guarantee) {
            const _rank = { common: 0, magic: 1, rare: 2, legendary: 3, set: 4 };
            if (dropped.rarity !== 'mythic' && (_rank[dropped.rarity] ?? 0) < _rank[_sysItem.guarantee]) {
              for (let _i = 0; _i < 30; _i++) {
                const _re = generateLoot(mob.stage, mob.isBoss, computedStats.magicFind, true, gameState.classId, { pity: 0 });
                if (_re && _re.rarity !== 'mythic' && (_rank[_re.rarity] ?? 0) >= _rank[_sysItem.guarantee]) { dropped = _re; break; }
              }
            }
            _luckyDiceSince = 0;
          }
          // V398 S6 幸運累積簽到機：累積的幸運值化為額外擲骰，擲到更高稀有度就換掉；掉出傳說後歸零
          if (_sysItem && _sysItem.track && dropped.rarity !== 'mythic') {
            const _rk = { common: 0, magic: 1, rare: 2, legendary: 3, set: 4 };
            const _lc = { chapter: Math.max(1, Math.ceil((mob.stage || 1) / 10)) };
            const _extra = Math.floor(_sysItem.luckRolls) + (Math.random() < (_sysItem.luckRolls % 1) ? 1 : 0);
            for (let _i = 0; _i < _extra; _i++) {
              const _re = generateLoot(mob.stage, mob.isBoss, computedStats.magicFind, true, gameState.classId, { pity: 0 });
              if (_re && _re.rarity !== 'mythic' && (_rk[_re.rarity] ?? 0) > (_rk[dropped.rarity] ?? 0)) dropped = _re;
            }
            const _ls = luckStep(gameState.isekai, dropped.rarity);
            let _ch = 0;
            if (_sysItem.luckRolls > 0) { _ch |= arcNote('luck_drop', 1, _lc); if ((_rk[dropped.rarity] ?? 0) >= 2) _ch |= arcNote('luck_rare', 1, _lc); }
            if (_ls.reset && _ls.had > 0) { _ch |= arcNote('luck_pity', 1, _lc); ui.addLog(`🍀 幸運值兌現！累積 ${_ls.had} 點，掉出「${dropped.name}」`, 'loot'); }
            if (_ch) arcChanged();
          }
        }
        if (dropped && dropped.rarity === 'mythic') {
          _st.mythicTotal += 1;
          _st.mythicGaps.push(_st.mythicPity + (mob.isBoss ? 1 : 0));
          if (_st.mythicGaps.length > 30) _st.mythicGaps.shift();
          _st.mythicPity = 0;
          _st.bossesSinceMythic = 0;
        } else if (_eligBoss) {
          _st.mythicPity += 1;
        }
        // V336：符文掉落（直接進符文背包）
        let runeDrop = rollRuneDrop(mob.stage, mob.isBoss, computedStats.magicFind, gameState.abyssTier || 0);
        // 穿越重構：材料翻倍器。沒掉符文時額外再擲一次；額外擲中的符文每小時有上限
        if (!runeDrop) {
          const _sysRune = sysEmit(gameState, 'onDrop', { kind: 'rune' });
          if (_sysRune && _sysRune.extraRoll) {
            const _nowH = Date.now();
            if (_nowH - _runeBonus.t0 >= 3600000) { _runeBonus.t0 = _nowH; _runeBonus.n = 0; }
            if (_runeBonus.n < _sysRune.capPerHour) {
              const _x = rollRuneDrop(mob.stage, mob.isBoss, computedStats.magicFind, gameState.abyssTier || 0);
              if (_x) { runeDrop = _x; _runeBonus.n += 1; }
            }
          }
        }
        if (runeDrop && addRune(gameState, runeDrop.id, runeDrop.tier)) {
          ui.addLog(`🔶 獲得符文：${runeLabel(runeKey(runeDrop.id, runeDrop.tier))}（在技能面板裝備或合成）`, 'loot');
        }
        const droppedPet = rollPetDrop(mob.stage, mob.isBoss, computedStats.magicFind);

        if (waveCleared) {
          ps().stageClears += 1;
          resetStreak(gameState);
          const clearedLabel = getStageLabel(gameState.stage);
          const subSt = getSubStage(gameState.stage);
          if (subSt === 5 || subSt === 10) {
            gameState.skillPoints = (gameState.skillPoints || 0) + 1;
            ui.addLog(`🏆 全清第 ${clearedLabel} 關並擊破首領，額外獲得 +1 技能點！`, 'victory');
          } else {
            ui.addLog(`🏆 成功全清第 ${clearedLabel} 關！`, 'victory');
          }
          // v331：在目前階級擊破第 100 關首領 → 解鎖下一階
          if (gameState.stage >= BALANCE.tier.unlockStage && (gameState.abyssTier || 0) >= (gameState.abyssTierMax || 0) && (gameState.abyssTierMax || 0) < BALANCE.tier.max) {
            gameState.abyssTierMax = (gameState.abyssTierMax || 0) + 1;
            ui.addLog(`🌌 通關深淵階級 T${gameState.abyssTier || 0}！解鎖 T${gameState.abyssTierMax}（世界地圖可切換階級，怪物更強、掉落更好）`, 'victory');
          }
          const nextUnlock = Math.min(100, gameState.stage + 1);
          gameState.maxStageReached = Math.max(gameState.maxStageReached || 1, nextUnlock);
          persistAll(true);
        }

        let droppedPotion = null;
        const potRoll = Math.random() * 100;
        const potChance = mob.isBoss ? 55 : 14;
        if (potRoll < potChance) {
          const r2 = Math.random();
          if (r2 < 0.30) droppedPotion = { id: 'hp_pot', label: '🔴 生命藥水', color: 0xef4444 };
          else if (r2 < 0.56) droppedPotion = { id: 'mp_pot', label: '🔵 魔力藥水', color: 0x38bdf8 };
          else if (r2 < 0.76) droppedPotion = { id: 'exp_pot', label: '🟡 經驗藥水', color: 0xfacc15 };
          else if (r2 < 0.90) droppedPotion = { id: 'fury_pot', label: '🟣 狂暴藥水', color: 0xc084fc };
          else droppedPotion = { id: 'mf_pot', label: '🟢 尋寶藥水', color: 0x4ade80 };

          if (!gameState.potionBuffs) gameState.potionBuffs = {};
          const nowTs = Date.now();
          if (droppedPotion.id === 'hp_pot') {
            battleScene?.healHero(Math.round(computedStats.maxHp * 0.35));
            battleScene?.addPotionCharge?.(1);
            ui.addLog('🔴 拾取生命藥水：回復 35% 生命並補充藥水次數！', 'loot');
          } else if (droppedPotion.id === 'mp_pot') {
            battleScene?.restoreMana?.(Math.round((computedStats.maxMp || 100) * 0.45));
            ui.addLog('🔵 拾取魔力藥水：立即回復 45% 能量！', 'loot');
          } else if (droppedPotion.id === 'exp_pot') {
            gameState.potionBuffs.expUntil = Math.max(nowTs, gameState.potionBuffs.expUntil || 0) + 60000;
            ui.addLog('🟡 拾取經驗藥水：獲得 60 秒經驗值 +50% 加成！', 'loot');
          } else if (droppedPotion.id === 'fury_pot') {
            gameState.potionBuffs.furyUntil = Math.max(nowTs, gameState.potionBuffs.furyUntil || 0) + 45000;
            ui.addLog('🟣 拾取狂暴藥水：獲得 45 秒攻速 +25%、暴擊 +10%！', 'loot');
          } else if (droppedPotion.id === 'mf_pot') {
            gameState.potionBuffs.mfUntil = Math.max(nowTs, gameState.potionBuffs.mfUntil || 0) + 60000;
            ui.addLog('🟢 拾取尋寶藥水：獲得 60 秒掉寶率 +40%、金幣 +30%！', 'loot');
          }
        }

        refreshStatsAndUI();
        return { item: dropped, pet: droppedPet, potion: droppedPotion };
      },
      onStageClearedDisabled: (clearedStage) => {
        const modal = document.getElementById('modal-stage-clear');
        const titleEl = document.getElementById('clear-modal-title');
        const descEl = document.getElementById('clear-modal-desc');
        const nextBtn = document.getElementById('btn-clear-next');
        const repBtn = document.getElementById('btn-clear-repeat');
        const chkAuto = document.getElementById('chk-auto-repeat');
        const cdEl = document.getElementById('clear-countdown');
        if (!modal) {
          battleScene?.spawnWaveSquad();
          return;
        }
        const curLbl = getStageLabel(clearedStage);
        const hasNext = clearedStage < 100;
        const nextStage = hasNext ? clearedStage + 1 : 100;
        const nextLbl = getStageLabel(nextStage);
        titleEl.textContent = `🏆 第 ${curLbl} 關全清通關！`;
        descEl.textContent = hasNext
          ? `已解鎖第 ${nextLbl} 關！要直接挑戰下一關，還是留在第 ${curLbl} 關重複刷寶？`
          : '已通關終極關卡 10-10！可重複刷本關或進行深淵輪迴。';
        nextBtn.textContent = hasNext ? `➡ 前往第 ${nextLbl} 關` : '🌟 重刷 10-10';
        repBtn.textContent = `🔄 重複刷第 ${curLbl} 關`;

        if (window.__clearTimer) clearInterval(window.__clearTimer);
        const finishChoice = (goNext) => {
          if (window.__clearTimer) { clearInterval(window.__clearTimer); window.__clearTimer = null; }
          modal.classList.add('hidden');
          gameState.stage = goNext ? nextStage : clearedStage;
          gameState.wave = 1;
          refreshStatsAndUI();
          battleScene?.spawnWaveSquad();
          persistAll(true);
        };
        nextBtn.onclick = () => finishChoice(true);
        repBtn.onclick = () => finishChoice(false);

        let sec = 5;
        const updateCd = () => {
          const modeTxt = chkAuto?.checked ? '重複刷本關' : (hasNext ? `前往 ${nextLbl}` : '重複刷本關');
          cdEl.textContent = `${sec} 秒後自動${modeTxt}`;
        };
        updateCd();
        modal.classList.remove('hidden');
        window.__clearTimer = setInterval(() => {
          sec -= 1;
          if (sec <= 0) {
            finishChoice(!chkAuto?.checked && hasNext);
          } else {
            updateCd();
          }
        }, 1000);
      },
      onPlayerDefeated: (reason, info) => {
        // V362：死亡邏輯（deathLogic.js）：記錄、診斷、連續卡關自動退一關
        const inf = info || { who: '敵人', stage: gameState.stage };
        const res = recordDeath(gameState, { ...inf, stage: inf.stage || gameState.stage });
        gameState.wave = 1;
        if (res.retreat) gameState.stage = res.retreat.to;       // 關卡不會自動前進，退了就停在那裡刷
        ui.addLog(`⚠️ ${reason}`, 'warn');
        if (res.retreat) ui.addLog(`↩️ 連續死亡 ${3} 次，已自動退到第 ${getStageLabel(res.retreat.to)} 關。變強後可回第 ${getStageLabel(res.retreat.from)} 關。`, 'warn');
        try { deathUI.show(diagnose(gameState, inf, res.retreat), { stage: inf.stage, stageDeaths: res.stageDeaths, streak: res.streak }); } catch (e) { console.warn('death ui', e); }
        refreshStatsAndUI();
        persistAll(true);
      },
    },
  };

  phaserGame = new Phaser.Game(config);

  phaserGame.events.once('ready', () => {
    phaserGame.scene.add('TownScene', TownScene, false);
    phaserGame.scene.add('BattleScene', BattleScene, false);
    battleScene = phaserGame.scene.getScene('BattleScene');
    townScene = phaserGame.scene.getScene('TownScene');
    requestAnimationFrame(() => {
      phaserGame?.scale?.refresh();
      enterTown(homeTownIdx(), true);
    });
  });
}


function enterTown(chapterIdx = 0, instant = false) {
  if (!phaserGame || isRecalling || isInTown) return;
  isRecalling = true;
  const splashCfg = TOWN_SPLASHES[chapterIdx] || TOWN_SPLASHES[0];
  battleScene?.setPaused(true);

  const startTownTransfer = () => {
    isRecalling = false;
    isInTown = true;
    const splashShownAt = Date.now();
    ui.showTownSplash(chapterIdx);
    const ovEl = document.getElementById('town-splash-overlay');
    if (ovEl) ovEl.onclick = () => ui.hideTownSplash();

    if (phaserGame.scene.isActive('BattleScene')) phaserGame.scene.sleep('BattleScene');
  const townCallbacks = {
    onEnterTrainingArena: () => enterTrainingArenaFromTown(),
    getState: () => gameState,
    getComputedStats: () => computedStats,
    onTownLoadProgress: (val) => ui.updateTownSplashProgress(val),
    onTownReady: () => {
      ui.updateTownSplashProgress(1);
      const elapsed = Date.now() - splashShownAt;
      const waitMs = Math.max(420, 1250 - elapsed);
      setTimeout(() => ui.hideTownSplash(), waitMs);
    },
    onHudUpdate: (data) => {
      // v320: 主城中戰鬥場景休眠，HUD 血魔條原本停在 index.html 寫死的 240/240，與角色面板（computedStats）不一致。
      // 這裡以最新計算屬性同步；戰鬥場景上限尚未同步時視為滿血，避免出現「240 / 991」。
      const nowMs = performance.now();
      if (nowMs - (townHudVitalsAt || 0) > 200) {
        townHudVitalsAt = nowMs;
        const cs = computedStats || {};
        const maxHp = Math.max(1, Math.round(cs.maxHp || 0));
        const maxMp = Math.max(1, Math.round(cs.maxMp || 0));
        const b = battleScene;
        const hpSynced = b && Math.round(b.playerMaxHp || 0) === maxHp;
        const mpSynced = b && Math.round(b.playerMaxMp || 0) === maxMp;
        ui.updateVitals({
          hp: hpSynced ? Math.min(maxHp, b.playerHp) : maxHp,
          maxHp,
          mp: mpSynced ? Math.min(maxMp, b.playerMp) : maxMp,
          maxMp,
          potions: b ? b.potionCharges : (parseInt(document.getElementById('potion-count')?.textContent, 10) || 0),
          maxPotions: b ? b.potionMaxCharges : 3,
        });
      }
      ui.renderMinimap(data.minimap);
      ui.updateTargetFrameTown?.(data.townTarget || null);
    },
    onTownInteract: (obj) => storyUI.interact(obj),
    getStoryNpcs: (id) => storyNpcsForTown(id),
    onTownAction: (action, data) => {
      const showTownBlessFx = (txt, tint = 0xfde047) => {
        try {
          const ts = townScene;
          if (!ts || !ts.hero) return;
          const ring = ts.add.image(ts.hero.x, ts.hero.y, 'fx_glow')
            .setTint(tint).setScale(0.5).setAlpha(0.95).setBlendMode(Phaser.BlendModes.ADD).setDepth(4900);
          ts.tweens.add({ targets: ring, scale: 3.0, alpha: 0, duration: 750, onComplete: () => ring.destroy() });
          const ft = ts.add.text(ts.hero.x, ts.hero.y - 96, txt, {
            fontSize: '18px', fontFamily: 'Noto Sans TC, sans-serif', fontStyle: 'bold',
            color: '#fef08a', stroke: '#000', strokeThickness: 5,
          }).setOrigin(0.5).setDepth(4950);
          ts.tweens.add({ targets: ft, y: ft.y - 46, alpha: 0, duration: 1500, ease: 'Cubic.easeOut', onComplete: () => ft.destroy() });
        } catch { /* ignore */ }
      };
      if (action === 'open_waypoint') openTownWaypointUI();
      else if (action === 'exit_battle') exitTownToBattle();
      else if (action === 'enter_chapter') {
        // 廣場章節門：進入該章主城（未解鎖的章節也能「觀光傳送」，與傳送陣視窗規則相同）
        const target = Math.max(0, Math.min(9, Number(data?.chapterIdx)));
        if (Number.isFinite(target)) {
          isInTown = false;
          enterTown(target, true);
          ui.addLog(`🌀 通過章節門，已抵達${townLabel(target)}！`, 'victory');
        }
      } else if (action === 'gimmick_beacon') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.beaconUntil = Date.now() + 300000;
        showTownBlessFx('🔥 曙光祝福 5:00', 0xf59e0b);
        ui.addLog('🔥 點燃曙光烽火台！獲得 5 分鐘「曙光祝福」（攻擊/防禦/掉寶 +15%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_spore_fountain') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.sporeUntil = Date.now() + 300000;
        showTownBlessFx('🍄 孢子狂熱 5:00', 0xa855f7);
        ui.addLog('🍄 觸發螢光孢子噴泉！獲得 5 分鐘「孢子狂熱」（攻速+20% / 爆擊+15% / 金幣+20%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_steam_valve') {
        battleScene?.restoreMana?.(computedStats.maxMp || 200);
        ui.addLog('⚙️ 轉動高壓蒸汽閥門！蒸汽灌注使你的能量瞬間回滿！', 'loot');
        refreshStatsAndUI();
      } else if (action === 'gimmick_soul_brazier') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.soulUntil = Date.now() + 300000;
        showTownBlessFx('🕯️ 魂火祝福 5:00', 0x38bdf8);
        ui.addLog('🕯️ 點燃靈魂永恆火盆！獲得 5 分鐘「魂火祝福」（攻擊+18% / 爆傷+25% / 掉寶+15%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_candle_shrine') {
        battleScene?.healHero?.(computedStats.maxHp);
        battleScene?.restoreMana?.(computedStats.maxMp || 200);
        ui.addLog('🕯️ 點燃祈禱幽藍燭台！生命與能量已完全恢復！', 'loot');
        refreshStatsAndUI();
      } else if (action === 'gimmick_lava_fountain') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.lavaUntil = Date.now() + 300000;
        showTownBlessFx('🌋 熔爐狂怒 5:00', 0xf97316);
        ui.addLog('🌋 觸發雙頭巨龍熔岩噴泉！獲得 5 分鐘「熔爐狂怒」（攻擊+25% / 爆傷+20% / 技能傷+20%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_lava_sluice') {
        battleScene?.healHero?.(computedStats.maxHp);
        battleScene?.restoreMana?.(computedStats.maxMp || 200);
        ui.addLog('⚙️ 轉動熔岩閘門冷卻閥！生命與能量已完全恢復！', 'loot');
        refreshStatsAndUI();
      } else if (action === 'gimmick_abyss_sigil') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.abyssUntil = Date.now() + 300000;
        showTownBlessFx('🩸 魔王血契 5:00', 0xe879f9);
        ui.addLog('🩸 啟動深淵召喚巨陣！獲得 5 分鐘「魔王血契」（攻擊+30% / 爆傷+20% / 掉寶+25%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_blood_chalice') {
        battleScene?.healHero?.(computedStats.maxHp);
        battleScene?.restoreMana?.(computedStats.maxMp || 200);
        ui.addLog('🍷 飲用猩紅聖血聖杯！生命與能量已完全恢復！', 'loot');
        refreshStatsAndUI();
      } else if (action === 'gimmick_aurora_spire') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.auroraUntil = Date.now() + 300000;
        showTownBlessFx('❄️ 極光祝福 5:00', 0x22d3ee);
        ui.addLog('❄️ 共鳴永凍極光水晶塔！獲得 5 分鐘「極光祝福」（防禦+25% / 攻速+25% / 減傷+10%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_runic_brazier') {
        battleScene?.healHero?.(computedStats.maxHp);
        battleScene?.restoreMana?.(computedStats.maxMp || 200);
        ui.addLog('🔥 靠近北歐符文暖火盆驅散寒霜！生命與能量已完全恢復！', 'loot');
        refreshStatsAndUI();
      } else if (action === 'gimmick_emerald_waterfall') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.emeraldUntil = Date.now() + 300000;
        showTownBlessFx('🌿 翠玉生機 5:00', 0x4ade80);
        ui.addLog('🌿 共鳴翡翠毒液瀑布池！獲得 5 分鐘「翠玉生機」（攻擊+25% / 攻速+25% / 掉寶+30%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_voodoo_horn') {
        battleScene?.healHero?.(computedStats.maxHp);
        battleScene?.restoreMana?.(computedStats.maxMp || 200);
        ui.addLog('📯 吹響沼澤巫毒號角！治癒螢火蟲群使你恢復全部生命與能量！', 'loot');
        refreshStatsAndUI();
      } else if (action === 'gimmick_storm_core') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.stormUntil = Date.now() + 300000;
        showTownBlessFx('⚡ 蒼穹雷霆 5:00', 0xfacc15);
        ui.addLog('⚡ 共鳴聚雷磁能核心球！獲得 5 分鐘「蒼穹雷霆」（攻速+30% / 技能傷+25% / 爆擊+20%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_tesla_coil') {
        battleScene?.healHero?.(computedStats.maxHp);
        battleScene?.restoreMana?.(computedStats.maxMp || 200);
        ui.addLog('⚡ 啟動蓄電共鳴特斯拉線圈！高壓充能使你恢復全部生命與能量！', 'loot');
        refreshStatsAndUI();
      } else if (action === 'gimmick_blood_fountain') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.roseUntil = Date.now() + 300000;
        showTownBlessFx('🌹 聖血薔薇 5:00', 0xf43f5e);
        ui.addLog('🌹 沐浴垂淚聖母血泉！獲得 5 分鐘「聖血薔薇」（攻擊+35% / 爆傷+25% / 吸血+5%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_abbey_bell') {
        battleScene?.healHero?.(computedStats.maxHp);
        battleScene?.restoreMana?.(computedStats.maxMp || 200);
        ui.addLog('🔔 敲響修道院黃金大鐘！神聖鐘聲使你恢復全部生命與能量！', 'loot');
        refreshStatsAndUI();
      } else if (action === 'gimmick_astral_orrery') {
        if (!gameState.potionBuffs) gameState.potionBuffs = {};
        gameState.potionBuffs.astralUntil = Date.now() + 300000;
        showTownBlessFx('🌌 永恆星辰 5:00', 0xc084fc);
        ui.addLog('🌌 校準旋轉黑洞星象儀！獲得 5 分鐘「永恆星辰」（攻擊+45% / 爆傷+35% / 攻速+30% / 掉寶+40%）！', 'victory');
        refreshStatsAndUI();
        persistAll();
      } else if (action === 'gimmick_star_well') {
        battleScene?.healHero?.(computedStats.maxHp);
        battleScene?.restoreMana?.(computedStats.maxMp || 200);
        ui.addLog('✨ 許願於星界銀河許願泉！星塵洗禮使你恢復全部生命與能量！', 'loot');
        refreshStatsAndUI();
      } else {
        const modalAction = action === 'drawer_upgrade' ? 'modal_blacksmith' : (action === 'drawer_skills' ? 'modal_trainer' : (action === 'drawer_bag' ? 'modal_vault' : (action === 'drawer_rebirth' ? 'modal_sanctum' : (action === 'town_board' ? 'modal_council' : action))));
        const modalData = { ...(data || {}), chapterIdx: townModalChapterIdx(chapterIdx), inPlaza: chapterIdx >= PLAZA_IDX };
        ui.openTownFacilityModal(modalAction, modalData, {
          onRefreshAll: () => { refreshStatsAndUI(); persistAll(); },
          onEnterTrainingArena: () => enterTrainingArenaFromTown(),
          onBrewAllCombat: (totalCost) => {
            if ((gameState.gold || 0) < totalCost) return;
            gameState.gold -= totalCost;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            const nowTs = Date.now();
            gameState.potionBuffs.expUntil = Math.max(nowTs, gameState.potionBuffs.expUntil || 0) + 60000;
            gameState.potionBuffs.furyUntil = Math.max(nowTs, gameState.potionBuffs.furyUntil || 0) + 45000;
            gameState.potionBuffs.mfUntil = Math.max(nowTs, gameState.potionBuffs.mfUntil || 0) + 60000;
            gameState.potionBuffs.titanUntil = Math.max(nowTs, gameState.potionBuffs.titanUntil || 0) + 180000;
            gameState.potionBuffs.ironUntil = Math.max(nowTs, gameState.potionBuffs.ironUntil || 0) + 180000;
            gameState.potionBuffs.sageUntil = Math.max(nowTs, gameState.potionBuffs.sageUntil || 0) + 180000;
            ui.addLog('⚡ 煉金工坊：已一鍵飲用全套戰前秘藥！', 'victory');
            refreshStatsAndUI();
            persistAll();
          },
          onBrewPotion: (brewId) => {
            const chMult = 1 + getChapterIdx(gameState.stage || 1) * 0.4;
            const prices = {
              hp_refill: 150, exp_pot: 300, fury_pot: 400, mf_pot: 450,
              titan_pot: Math.round(1400 * chMult),
              iron_pot: Math.round(1400 * chMult),
              sage_pot: Math.round(1800 * chMult),
            };
            const cost = prices[brewId] || 300;
            if ((gameState.gold || 0) < cost) return;
            gameState.gold -= cost;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            const nowTs = Date.now();
            if (brewId === 'hp_refill') {
              battleScene?.healHero?.(computedStats.maxHp);
              battleScene?.addPotionCharge?.(3);
              ui.addLog('🔴 煉金工坊：已補滿戰鬥生命藥水！', 'loot');
            } else if (brewId === 'exp_pot') {
              gameState.potionBuffs.expUntil = Math.max(nowTs, gameState.potionBuffs.expUntil || 0) + 60000;
              ui.addLog('🟡 煉金工坊：獲得 60 秒經驗 +50% 藥水效果！', 'loot');
            } else if (brewId === 'fury_pot') {
              gameState.potionBuffs.furyUntil = Math.max(nowTs, gameState.potionBuffs.furyUntil || 0) + 45000;
              ui.addLog('🟣 煉金工坊：獲得 45 秒狂暴藥水效果！', 'loot');
            } else if (brewId === 'mf_pot') {
              gameState.potionBuffs.mfUntil = Math.max(nowTs, gameState.potionBuffs.mfUntil || 0) + 60000;
              ui.addLog('🟢 煉金工坊：獲得 60 秒尋寶藥水效果！', 'loot');
            } else if (brewId === 'titan_pot') {
              gameState.potionBuffs.titanUntil = Math.max(nowTs, gameState.potionBuffs.titanUntil || 0) + 180000;
              ui.addLog('🔥 煉金工坊：獲得 180 秒「泰坦巨力秘藥」（攻擊+30% / 爆傷+40%）！', 'victory');
            } else if (brewId === 'iron_pot') {
              gameState.potionBuffs.ironUntil = Math.max(nowTs, gameState.potionBuffs.ironUntil || 0) + 180000;
              ui.addLog('🛡️ 煉金工坊：獲得 180 秒「鋼鐵壁壘秘藥」（防禦+35% / 減傷+12%）！', 'victory');
            } else if (brewId === 'sage_pot') {
              gameState.potionBuffs.sageUntil = Math.max(nowTs, gameState.potionBuffs.sageUntil || 0) + 180000;
              ui.addLog('🌟 煉金工坊：獲得 180 秒「秘法先知秘藥」（冷卻縮減+18% / 掉寶+50%）！', 'victory');
            }
            refreshStatsAndUI();
            persistAll();
          },
          onClaimBounty: (qid) => {
            if (!gameState.bountyProgress) gameState.bountyProgress = { bossKills: 0, claimed: {} };
            if (gameState.bountyProgress.claimed[qid]) return;
            gameState.bountyProgress.claimed[qid] = true;
            if (qid === 'ch1_q1') {
              gameState.gold += 600;
              handleLootDrop(generateLoot(Math.max(1, gameState.maxStageReached || 1), true, 120, false, gameState.classId));
              ui.addLog('📜 完成懸賞「清剿腐朽野狼群」：獲得 600 金幣與稀有裝備！', 'victory');
            } else if (qid === 'ch1_q2') {
              gameState.gold += 1200;
              gameState.skillPoints = (gameState.skillPoints || 0) + 1;
              ui.addLog('📜 完成懸賞「討伐邊境首領」：獲得 1,200 金幣與 +1 技能點！', 'victory');
            } else if (qid === 'ch1_q3') {
              gameState.gold += 2500;
              handleLootDrop(generateLoot(Math.max(5, gameState.maxStageReached || 5), true, 300, false, gameState.classId));
              ui.addLog('📜 完成懸賞「百戰哨兵試煉」：獲得 2,500 金幣與高階傳說箱！', 'victory');
            } else if (qid === 'ch2_q1') {
              gameState.gold += 1800;
              handleLootDrop(generateLoot(Math.max(11, gameState.maxStageReached || 11), true, 160, false, gameState.classId));
              ui.addLog('📜 完成洞窟懸賞「清剿巢穴哥布林」：獲得 1,800 金幣與高階稀有箱！', 'victory');
            } else if (qid === 'ch2_q2') {
              gameState.gold += 3200;
              gameState.skillPoints = (gameState.skillPoints || 0) + 1;
              ui.addLog('📜 完成洞窟懸賞「討伐地下巢穴首領」：獲得 3,200 金幣與 +1 技能點！', 'victory');
            } else if (qid === 'ch2_q3') {
              gameState.gold += 6000;
              handleLootDrop(generateLoot(Math.max(15, gameState.maxStageReached || 15), true, 350, false, gameState.classId));
              ui.addLog('📜 完成洞窟懸賞「深淵礦脈清道夫」：獲得 6,000 金幣與傳說保底箱！', 'victory');
            } else if (qid === 'ch3_q1') {
              gameState.gold += 4200;
              handleLootDrop(generateLoot(Math.max(21, gameState.maxStageReached || 21), true, 200, false, gameState.classId));
              ui.addLog('📜 完成墓園懸賞「淨化白骨墓穴食屍鬼」：獲得 4,200 金幣與高階稀有箱！', 'victory');
            } else if (qid === 'ch3_q2') {
              gameState.gold += 7500;
              gameState.skillPoints = (gameState.skillPoints || 0) + 1;
              ui.addLog('📜 完成墓園懸賞「討伐白骨領主首領」：獲得 7,500 金幣與 +1 技能點！', 'victory');
            } else if (qid === 'ch3_q3') {
              gameState.gold += 12000;
              handleLootDrop(generateLoot(Math.max(25, gameState.maxStageReached || 25), true, 420, false, gameState.classId));
              ui.addLog('📜 完成墓園懸賞「守夜人聖骨試煉」：獲得 12,000 金幣與傳說保底箱！', 'victory');
            } else if (qid === 'ch4_q1') {
              gameState.gold += 8500;
              handleLootDrop(generateLoot(Math.max(31, gameState.maxStageReached || 31), true, 250, false, gameState.classId));
              ui.addLog('📜 完成裂谷懸賞「清剿焦土炎魔與火蜥蜴」：獲得 8,500 金幣與高階稀有箱！', 'victory');
            } else if (qid === 'ch4_q2') {
              gameState.gold += 15000;
              gameState.skillPoints = (gameState.skillPoints || 0) + 1;
              ui.addLog('📜 完成裂谷懸賞「討伐伊弗利特烈焰首領」：獲得 15,000 金幣與 +1 技能點！', 'victory');
            } else if (qid === 'ch4_q3') {
              gameState.gold += 24000;
              handleLootDrop(generateLoot(Math.max(35, gameState.maxStageReached || 35), true, 500, false, gameState.classId));
              ui.addLog('📜 完成裂谷懸賞「黑曜石熔爐宗師試煉」：獲得 24,000 金幣與傳說保底箱！', 'victory');
            } else if (qid === 'ch5_q1') {
              gameState.gold += 18000;
              handleLootDrop(generateLoot(Math.max(41, gameState.maxStageReached || 41), true, 300, false, gameState.classId));
              ui.addLog('📜 完成血契懸賞「肅清深淵聖殿魅魔」：獲得 18,000 金幣與高階稀有箱！', 'victory');
            } else if (qid === 'ch5_q2') {
              gameState.gold += 30000;
              gameState.skillPoints = (gameState.skillPoints || 0) + 1;
              ui.addLog('📜 完成血契懸賞「討伐深淵將軍與魔王」：獲得 30,000 金幣與 +1 技能點！', 'victory');
            } else if (qid === 'ch5_q3') {
              gameState.gold += 48000;
              handleLootDrop(generateLoot(Math.max(45, gameState.maxStageReached || 45), true, 600, false, gameState.classId));
              ui.addLog('📜 完成血契懸賞「緋紅王庭血戰試煉」：獲得 48,000 金幣與傳說保底箱！', 'victory');
            } else if (qid === 'ch6_q1') {
              gameState.gold += 36000;
              handleLootDrop(generateLoot(Math.max(51, gameState.maxStageReached || 51), true, 360, false, gameState.classId));
              ui.addLog('📜 完成雪原懸賞「獵殺永凍雪原冰狼」：獲得 36,000 金幣與高階稀有箱！', 'victory');
            } else if (qid === 'ch6_q2') {
              gameState.gold += 55000;
              gameState.skillPoints = (gameState.skillPoints || 0) + 1;
              ui.addLog('📜 完成雪原懸賞「討伐冰霜泰坦首領」：獲得 55,000 金幣與 +1 技能點！', 'victory');
            } else if (qid === 'ch6_q3') {
              gameState.gold += 88000;
              handleLootDrop(generateLoot(Math.max(55, gameState.maxStageReached || 55), true, 700, false, gameState.classId));
              ui.addLog('📜 完成雪原懸賞「英靈殿女武神試煉」：獲得 88,000 金幣與傳說保底箱！', 'victory');
            } else if (qid === 'ch7_q1') {
              gameState.gold += 68000;
              handleLootDrop(generateLoot(Math.max(61, gameState.maxStageReached || 61), true, 420, false, gameState.classId));
              ui.addLog('📜 完成沼澤懸賞「肅清毒沼巨蛙」：獲得 68,000 金幣與高階稀有箱！', 'victory');
            } else if (qid === 'ch7_q2') {
              gameState.gold += 95000;
              gameState.skillPoints = (gameState.skillPoints || 0) + 1;
              ui.addLog('📜 完成沼澤懸賞「討伐劇毒九頭蛇首領」：獲得 95,000 金幣與 +1 技能點！', 'victory');
            } else if (qid === 'ch7_q3') {
              gameState.gold += 150000;
              handleLootDrop(generateLoot(Math.max(65, gameState.maxStageReached || 65), true, 800, false, gameState.classId));
              ui.addLog('📜 完成沼澤懸賞「翠玉樹冠水寨守護試煉」：獲得 150,000 金幣與傳說保底箱！', 'victory');
            } else if (qid === 'ch8_q1') {
              gameState.gold += 120000;
              handleLootDrop(generateLoot(Math.max(71, gameState.maxStageReached || 71), true, 480, false, gameState.classId));
              ui.addLog('📜 完成蒼穹懸賞「攔截風暴高塔電弧元素」：獲得 120,000 金幣與高階稀有箱！', 'victory');
            } else if (qid === 'ch8_q2') {
              gameState.gold += 180000;
              gameState.skillPoints = (gameState.skillPoints || 0) + 1;
              ui.addLog('📜 完成蒼穹懸賞「討伐雷鳴風暴泰坦首領」：獲得 180,000 金幣與 +1 技能點！', 'victory');
            } else if (qid === 'ch8_q3') {
              gameState.gold += 280000;
              handleLootDrop(generateLoot(Math.max(75, gameState.maxStageReached || 75), true, 900, false, gameState.classId));
              ui.addLog('📜 完成蒼穹懸賞「蒼穹浮空城制空試煉」：獲得 280,000 金幣與傳說保底箱！', 'victory');
            } else if (qid === 'ch9_q1') {
              gameState.gold += 210000;
              handleLootDrop(generateLoot(Math.max(81, gameState.maxStageReached || 81), true, 550, false, gameState.classId));
              ui.addLog('📜 完成審判懸賞「淨化血色修道院」：獲得 210,000 金幣與高階稀有箱！', 'victory');
            } else if (qid === 'ch9_q2') {
              gameState.gold += 320000;
              gameState.skillPoints = (gameState.skillPoints || 0) + 1;
              ui.addLog('📜 完成審判懸賞「討伐血色大主教領主」：獲得 320,000 金幣與 +1 技能點！', 'victory');
            } else if (qid === 'ch9_q3') {
              gameState.gold += 500000;
              handleLootDrop(generateLoot(Math.max(85, gameState.maxStageReached || 85), true, 1000, false, gameState.classId));
              ui.addLog('📜 完成審判懸賞「聖血薔薇修道院聖戰試煉」：獲得 500,000 金幣與傳說保底箱！', 'victory');
            } else if (qid === 'ch10_q1') {
              gameState.gold += 380000;
              handleLootDrop(generateLoot(Math.max(91, gameState.maxStageReached || 91), true, 700, false, gameState.classId));
              ui.addLog('📜 完成星圖懸賞「肅清混沌星界星靈」：獲得 380,000 金幣與高階稀有箱！', 'victory');
            } else if (qid === 'ch10_q2') {
              gameState.gold += 600000;
              gameState.skillPoints = (gameState.skillPoints || 0) + 2;
              ui.addLog('📜 完成星圖懸賞「討伐混沌星界終極泰坦」：獲得 600,000 金幣與 +2 技能點！', 'victory');
            } else if (qid === 'ch10_q3') {
              gameState.gold += 1000000;
              handleLootDrop(generateLoot(Math.max(98, gameState.maxStageReached || 98), true, 1500, false, gameState.classId));
              ui.addLog('📜 完成星圖懸賞「永恆星辰聖域終局試煉」：獲得 1,000,000 金幣與神話保底箱！', 'victory');
            }
            refreshStatsAndUI();
            persistAll(true);
          },
          onEnsureMarketShelf: () => {
            const nowTs = Date.now();
            if (!gameState.blackMarket) gameState.blackMarket = { nextRefreshAt: 0, items: [], pityCount: 0 };
            if (!gameState.blackMarket.items?.length || nowTs >= (gameState.blackMarket.nextRefreshAt || 0)) {
              const stg = gameState.stage || 1;
              const items = [0, 1, 2, 3].map((idx) => {
                const it = generateBlackMarketItem(stg, gameState.classId, idx === 3 ? 'legendary' : null);
                const price = Math.max(400, Math.round((it.powerScore || 100) * (it.rarity === 'legendary' ? 18 : 9)));
                return { item: it, price, sold: false };
              });
              gameState.blackMarket.items = items;
              gameState.blackMarket.nextRefreshAt = nowTs + 1800000;
              persistAll();
            }
          },
          onRefreshMarketShelf: (cost) => {
            if ((gameState.gold || 0) < cost) return;
            gameState.gold -= cost;
            const stg = gameState.stage || 1;
            if (!gameState.blackMarket) gameState.blackMarket = { nextRefreshAt: 0, items: [], pityCount: 0 };
            gameState.blackMarket.items = [0, 1, 2, 3].map((idx) => {
              const it = generateBlackMarketItem(stg, gameState.classId, idx === 3 ? 'legendary' : null);
              const price = Math.max(400, Math.round((it.powerScore || 100) * (it.rarity === 'legendary' ? 18 : 9)));
              return { item: it, price, sold: false };
            });
            gameState.blackMarket.nextRefreshAt = Date.now() + 1800000;
            ui.addLog('🔄 已手動刷新黑市限時貨架！', 'loot');
            refreshStatsAndUI();
            persistAll();
          },
          onBuyMarketShelf: (idx) => {
            const entry = gameState.blackMarket?.items?.[idx];
            if (!entry || entry.sold || (gameState.gold || 0) < entry.price) return;
            gameState.gold -= entry.price;
            entry.sold = true;
            gameState.inventory.unshift(entry.item);
            ui.addLog(`🛒 黑市直購獲得：${entry.item.name}（戰力 ${entry.item.powerScore}）！`, 'loot');
            refreshStatsAndUI();
            persistAll();
          },
          onQuickEquipItem: (uid) => {
            const idx = (gameState.inventory || []).findIndex((x) => x?.uid === uid);
            if (idx === -1) return;
            const it = gameState.inventory[idx];
            const prev = gameState.equipment?.[it.slot];
            gameState.inventory.splice(idx, 1);
            if (prev) gameState.inventory.unshift(prev);
            if (!gameState.equipment) gameState.equipment = {};
            gameState.equipment[it.slot] = it;
            ui.addLog(`⚔️ 已立即裝備：${it.name}！`, 'victory');
            refreshStatsAndUI();
            persistAll();
          },
          onQuickSalvageItem: (uid) => {
            const idx = (gameState.inventory || []).findIndex((x) => x?.uid === uid);
            if (idx === -1) return;
            const it = gameState.inventory[idx];
            gameState.inventory.splice(idx, 1);
            const gain = it.rarity === 'legendary' ? 60 : (it.rarity === 'rare' ? 24 : 10);
            gameState.dust = (gameState.dust || 0) + gain;
            ui.addLog(`♻️ 已拆解 ${it.name}，獲得 ${gain} 粉塵！`, 'loot');
            refreshStatsAndUI();
            persistAll();
          },
          onGambleGear: (cost, isHigh, targetSlot = null) => {
            if ((gameState.gold || 0) < cost) return;
            gameState.gold -= cost;
            if (!gameState.blackMarket) gameState.blackMarket = { nextRefreshAt: 0, items: [], pityCount: 0 };
            const hitPity = (gameState.blackMarket.pityCount || 0) >= 10;
            const stg = Math.max(1, gameState.maxStageReached || gameState.stage || 1);
            let item = hitPity
              ? generateBlackMarketItem(stg, gameState.classId, 'legendary')
              : generateLoot(stg, isHigh, isHigh ? 280 : 60, true, gameState.classId);
            if (targetSlot) {
              for (let tries = 0; tries < 12 && item?.slot !== targetSlot; tries++) {
                const cand = hitPity
                  ? generateBlackMarketItem(stg, gameState.classId, 'legendary')
                  : generateLoot(stg, isHigh, isHigh ? 280 : 60, true, gameState.classId);
                if (cand?.slot === targetSlot) { item = cand; break; }
              }
            }
            if (hitPity) {
              gameState.blackMarket.pityCount = 0;
              ui.addLog(`🌟 黑市保底觸發！必得傳說裝備：${item.name}（戰力 ${item.powerScore}）！`, 'victory');
            } else {
              gameState.blackMarket.pityCount = Math.min(10, (gameState.blackMarket.pityCount || 0) + (isHigh ? 2 : 1));
              if (item) ui.addLog(`🎪 黑市鑑定獲得：${item.name}（戰力 ${item.powerScore}）！`, 'loot');
            }
            if (item && !hitPity) gameState.inventory.unshift(item);
            else if (item && hitPity) gameState.inventory.unshift(item);
            refreshStatsAndUI();
            persistAll();
          },
          getComputedStats: () => computedStats,
          onOpenDrawer: (drawerName) => ui.openDrawer(drawerName),
          onRerollItem: (uid, isEq, lockedIdx = -1) => {
            const item = isEq
              ? Object.values(gameState.equipment || {}).find((i) => i && i.uid === uid)
              : (gameState.inventory || []).find((i) => i && i.uid === uid);
            if (!item) return;
            const hasLock = lockedIdx >= 0 && lockedIdx < (item.affixes || []).length;
            const { gold: cost, dust: dustCost } = getRerollAllCost(item, hasLock);
            if ((gameState.dust || 0) < dustCost) { ui.addLog(`鎖定洗鍊需要 ${dustCost} 奧術粉塵！`, 'warn'); return; }
            if ((gameState.gold || 0) < cost) { ui.addLog(`洗鍊需要 ${cost.toLocaleString()} 金幣！`, 'warn'); return; }
            gameState.gold -= cost;
            if (dustCost > 0) gameState.dust -= dustCost;
            const res = rerollItemAffixes(item, lockedIdx);
            if (res) {
              const delta = res.newPower - res.oldPower;
              item._lastRerollDelta = delta;
              ui.addLog(`🎲 鐵匠洗鍊「${item.name}」：戰力 ${res.oldPower} → ${res.newPower} (${delta >= 0 ? '+' : ''}${delta})`, delta >= 0 ? 'victory' : 'loot');
            }
            refreshStatsAndUI();
            persistAll();
          },
          onRerollAffix: (uid, isEq, affixIdx) => {
            const item = isEq
              ? Object.values(gameState.equipment || {}).find((i) => i && i.uid === uid)
              : (gameState.inventory || []).find((i) => i && i.uid === uid);
            if (!item || !(item.affixes || [])[affixIdx]) return;
            const { gold, dust } = getRerollOneCost(item);
            if ((gameState.gold || 0) < gold || (gameState.dust || 0) < dust) {
              ui.addLog(`單條重擲需要 ${gold.toLocaleString()} 金幣 + ${dust} 粉塵！`, 'warn');
              return;
            }
            const res = rerollSingleAffix(item, affixIdx);
            if (!res.ok) { ui.addLog('這件裝備沒有可替換的詞綴。', 'warn'); return; }
            gameState.gold -= gold;
            gameState.dust -= dust;
            const delta = res.newPower - res.oldPower;
            item._lastRerollDelta = delta;
            ui.addLog(`🎯 單條重擲「${item.name}」：${res.old.label} ${res.old.value}${res.old.unit || ''} → ${res.neu.label} ${res.neu.value}${res.neu.unit || ''}（戰力 ${delta >= 0 ? '+' : ''}${delta}）`, delta >= 0 ? 'victory' : 'loot');
            refreshStatsAndUI();
            persistAll();
          },
          onReforgeItem: (uid, isEq) => {
            const item = isEq
              ? Object.values(gameState.equipment || {}).find((i) => i && i.uid === uid)
              : (gameState.inventory || []).find((i) => i && i.uid === uid);
            if (!item || item.rarity === 'mythic' || item.mythicId) { ui.addLog('神話暗金裝備無法重鑄。', 'warn'); return; }
            const { gold, dust } = getReforgeCost(item);
            if ((gameState.gold || 0) < gold || (gameState.dust || 0) < dust) {
              ui.addLog(`重鑄需要 ${gold.toLocaleString()} 金幣 + ${dust} 粉塵！`, 'warn');
              return;
            }
            const res = reforgeItem(item, reforgeKeptLevel(item.upgradeLevel || 0));
            if (!res.ok) { ui.addLog('這件裝備無法重鑄。', 'warn'); return; }
            gameState.gold -= gold;
            gameState.dust -= dust;
            ui.addLog(`🔨 重鑄成功：「${res.oldName}」→「${res.newName}」（戰力 ${res.oldPower} → ${res.newPower}）`, 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onRefineItem: (uid, isEq, useProtect = false) => {
            const item = isEq
              ? Object.values(gameState.equipment || {}).find((i) => i && i.uid === uid)
              : (gameState.inventory || []).find((i) => i && i.uid === uid);
            if (!item || (item.upgradeLevel || 0) >= MAX_ENHANCE_LEVEL) return;
            const { gold, dust } = getEquipEnhanceCost(item, gameState);
            if ((gameState.gold || 0) < gold || (gameState.dust || 0) < dust) return;
            gameState.gold -= gold;
            gameState.dust -= dust;
            const _arcLv0 = item.upgradeLevel || 0;
            const res = rollEnhance(item, !!useProtect, gameState);
            item.powerScore = calcItemPower(item);
            arcEnhanced(_arcLv0);
            if (res.ok) {
              ui.addLog(`⚒️ 強化成功！「${item.name}」升至 +${res.newLv}（成功率 ${res.rate}%）！`, 'victory');
            } else {
              ui.addLog(`💨 強化失敗（${res.rate}%），「${item.name}」${res.demoted ? `降為 +${res.newLv}` : `維持 +${res.newLv}`}${res.protectedUsed ? '（保護石已生效）' : ''}！`, 'system');
              { const _rf = applyEnhanceRefund(gameState, res, { gold, dust }); if (_rf) ui.addLog(`🎰 賭徒籌碼：退還 ${_rf.gold} 金幣${_rf.dust ? ` + ${_rf.dust} 粉塵` : ''}`, 'loot'); }
            }
            refreshStatsAndUI();
            persistAll();
          },
          onSaveSkillPreset: (slotIdx) => {
            const cid = gameState.classId || 'warrior';
            if (!gameState.skillPresetsByClass) gameState.skillPresetsByClass = {};
            if (!gameState.skillPresetsByClass[cid]) gameState.skillPresetsByClass[cid] = [null, null, null];
            gameState.skillPresetsByClass[cid][slotIdx] = [...(gameState.equippedSkillsByClass?.[cid] || [null, null, null])];
            ui.addLog(`💾 已將目前技能配置儲存至預設 #${slotIdx + 1}！`, 'loot');
            persistAll();
          },
          onApplySkillPreset: (slotIdx) => {
            const cid = gameState.classId || 'warrior';
            const preset = gameState.skillPresetsByClass?.[cid]?.[slotIdx];
            if (!preset) return;
            if (!gameState.equippedSkillsByClass) gameState.equippedSkillsByClass = {};
            gameState.equippedSkillsByClass[cid] = [...preset];
            ui.addLog(`⚡ 已切換並套用技能預設 #${slotIdx + 1}！`, 'victory');
            refreshStatsAndUI();
            persistAll();
          },
          onRecordDummyDps: (dps, totalDmg, maxCrit) => {
            if (dps > (gameState.bestDummyDps || 0)) gameState.bestDummyDps = dps;
            ui.addLog(`🪵 10 秒木樁測試完成：平均 ${dps.toLocaleString()} DPS（總傷 ${totalDmg.toLocaleString()} / 最高單發 ${maxCrit.toLocaleString()}）！`, 'victory');
            persistAll();
          },
          onTeleportTown: (targetChIdx) => {
            isInTown = false;
            enterTown(targetChIdx, true);
            ui.addLog(`🌀 星門傳送完成！已抵達${townLabel(targetChIdx)}！`, 'victory');
          },
          getWaypoints: () => townScene?.getWaypointList?.() || [],
          onTeleportWaypoint: (wx, wy, label) => {
            townScene?.teleportHeroTo?.(wx, wy);
            ui.addLog(`🧭 已傳送至「${label}」！`, 'system');
          },
          onTeleportToStage: (stg) => {
            gameState.stage = stg;
            gameState.wave = 1;
            exitTownToBattle(true);
            refreshStatsAndUI();
            if (battleScene && battleScene.scene?.isActive()) battleScene.spawnWaveSquad();
            ui.addLog(`🚀 已從星門出城傳送至第 ${getStageLabel(stg)} 關！`, 'victory');
            persistAll(true);
          },
          onVaultDeposit: (uid) => {
            if (!gameState.vaultItems) gameState.vaultItems = [];
            if (gameState.vaultItems.length >= 6) return;
            const idx = (gameState.inventory || []).findIndex((i) => i && i.uid === uid);
            if (idx < 0) return;
            const [item] = gameState.inventory.splice(idx, 1);
            gameState.vaultItems.push(item);
            ui.addLog(`🔒 已將「${item.name}」鎖定存入保險箱！`, 'loot');
            refreshStatsAndUI();
            persistAll();
          },
          onVaultWithdraw: (slotIdx) => {
            const it = gameState.vaultItems?.[slotIdx];
            if (!it) return;
            gameState.vaultItems.splice(slotIdx, 1);
            gameState.inventory.unshift(it);
            ui.addLog(`📤 已將「${it.name}」從保險箱取出至背包！`, 'loot');
            refreshStatsAndUI();
            persistAll();
          },
          onToggleVaultRule: (ruleKey) => {
            if (!gameState.vaultRules) gameState.vaultRules = {};
            gameState.vaultRules[ruleKey] = !gameState.vaultRules[ruleKey];
            persistAll();
          },
          onUpgradeSanctum: (auraId) => {
            if (!gameState.sanctumLevels) gameState.sanctumLevels = {};
            const lv = gameState.sanctumLevels[auraId] || 0;
            const baseMap = { atk_aura: 2, loot_aura: 2, boss_aura: 3 };
            const cost = (baseMap[auraId] || 2) + lv * 2;
            if (lv >= 10 || (gameState.soulCrystals || 0) < cost) return;
            gameState.soulCrystals -= cost;
            gameState.sanctumLevels[auraId] = lv + 1;
            ui.addLog(`🔮 聖殿光環升級成功！消耗 ${cost} 顆靈魂水晶！`, 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimWeaverGift: () => {
            if (gameState.ch10WeaverGiftClaimed) return;
            gameState.ch10WeaverGiftClaimed = true;
            gameState.gold += 150000;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            const nowTs = Date.now();
            gameState.potionBuffs.furyUntil = Math.max(nowTs, gameState.potionBuffs.furyUntil || 0) + 45000;
            gameState.potionBuffs.mfUntil = Math.max(nowTs, gameState.potionBuffs.mfUntil || 0) + 60000;
            ui.addLog('🌌 領取星界編織者終極贈禮：獲得 150,000 金幣與狂暴＋尋寶雙藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimPenitentGift: () => {
            if (gameState.ch9PenitentGiftClaimed) return;
            gameState.ch9PenitentGiftClaimed = true;
            gameState.gold += 80000;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.mfUntil = Math.max(Date.now(), gameState.potionBuffs.mfUntil || 0) + 60000;
            ui.addLog('🌹 領取苦行聖女賜福：獲得 80,000 金幣與 60 秒尋寶藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimEngineerGift: () => {
            if (gameState.ch8EngineerGiftClaimed) return;
            gameState.ch8EngineerGiftClaimed = true;
            gameState.gold += 50000;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.furyUntil = Math.max(Date.now(), gameState.potionBuffs.furyUntil || 0) + 45000;
            ui.addLog('⚙️ 領取風暴首席工程師補給：獲得 50,000 金幣與 45 秒狂暴藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimWitchdoctorGift: () => {
            if (gameState.ch7WitchdoctorGiftClaimed) return;
            gameState.ch7WitchdoctorGiftClaimed = true;
            gameState.gold += 30000;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.expUntil = Math.max(Date.now(), gameState.potionBuffs.expUntil || 0) + 60000;
            ui.addLog('🎭 領取沼澤巫醫長聖禮：獲得 30,000 金幣與 60 秒經驗藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimShamanGift: () => {
            if (gameState.ch6ShamanGiftClaimed) return;
            gameState.ch6ShamanGiftClaimed = true;
            gameState.gold += 18000;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.furyUntil = Math.max(Date.now(), gameState.potionBuffs.furyUntil || 0) + 45000;
            ui.addLog('❄️ 領取極地先知贈禮：獲得 18,000 金幣與 45 秒狂暴藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimContractorGift: () => {
            if (gameState.ch5ContractorGiftClaimed) return;
            gameState.ch5ContractorGiftClaimed = true;
            gameState.gold += 10000;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.mfUntil = Math.max(Date.now(), gameState.potionBuffs.mfUntil || 0) + 60000;
            ui.addLog('📜 簽訂王庭黃金魔契：獲得 10,000 金幣與 60 秒尋寶藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimForgemasterGift: () => {
            if (gameState.ch4ForgemasterGiftClaimed) return;
            gameState.ch4ForgemasterGiftClaimed = true;
            gameState.gold += 5000;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.furyUntil = Math.max(Date.now(), gameState.potionBuffs.furyUntil || 0) + 45000;
            ui.addLog('🔥 領取火元素鍛造宗師贈禮：獲得 5,000 金幣與 45 秒狂暴藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimChroniclerGift: () => {
            if (gameState.ch3ChroniclerGiftClaimed) return;
            gameState.ch3ChroniclerGiftClaimed = true;
            gameState.gold += 2500;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.mfUntil = Math.max(Date.now(), gameState.potionBuffs.mfUntil || 0) + 60000;
            ui.addLog('🪶 領取亡靈記錄者補給：獲得 2,500 金幣與 60 秒尋寶藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimSmugglerGift: () => {
            if (gameState.ch2SmugglerGiftClaimed) return;
            gameState.ch2SmugglerGiftClaimed = true;
            gameState.gold += 1200;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.furyUntil = Math.max(Date.now(), gameState.potionBuffs.furyUntil || 0) + 45000;
            ui.addLog('🎒 領取洞窟走私客見面禮：獲得 1,200 金幣與 45 秒狂暴藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          onClaimScoutGift: () => {
            if (gameState.ch1ScoutGiftClaimed) return;
            gameState.ch1ScoutGiftClaimed = true;
            gameState.gold += 500;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.expUntil = Math.max(Date.now(), gameState.potionBuffs.expUntil || 0) + 60000;
            ui.addLog('🏹 領取邊境斥候長補給：獲得 500 金幣與 60 秒經驗藥水！', 'victory');
            refreshStatsAndUI();
            persistAll(true);
          },
          getPortrait: (ak, fr) => townScene?.getSpriteDataUrl?.(ak, fr) || '',
          // 議事廳組隊布告欄（Firestore party_board；回應與喊話走世界頻道）
          partyBoard: {
            myUid: () => getCurrentUser()?.uid || null,
            profile: () => ({ name: (gameState.nickname || '冒險者').trim(), classId: gameState.classId || 'warrior', level: gameState.level || 1, power: Math.round((computedStats?.atk || 20) * 10 + (computedStats?.maxHp || 100)), chapterIdx: Math.min(9, getChapterIdx(gameState.maxStageReached || gameState.stage || 1)) }),
            subscribe: (onList, onError) => subscribePartyBoard(onList, onError),
            publish: (listing) => publishPartyListing(listing),
            remove: () => removePartyListing(),
            announce: (l) => {
              const nm = (gameState.nickname || '冒險者').trim();
              sendWorldChatMessage({ sender: nm, channel: 'world', text: `🤝【組隊】${goalLabel(l.goal)}${l.note ? `：${l.note}` : ''}（${nm} Lv.${l.level}）` }).catch(() => {});
            },
            respond: (l) => {
              const nm = (gameState.nickname || '冒險者').trim();
              sendWorldChatMessage({ sender: nm, channel: 'world', text: `🤝 @${l.name}：我想加入你的「${goalLabel(l.goal)}」組隊！（${nm} Lv.${gameState.level || 1}）` }).catch(() => {});
              townScene?.mpSync?.showHeroBubble?.(`🤝 回應了 ${l.name} 的組隊公告`);
            },
          },
          onTavernRest: () => {
            battleScene?.healHero?.(computedStats.maxHp);
            battleScene?.restoreMana?.(computedStats.maxMp || 200);
            ui.addLog('🍺 在冒險者酒館壁爐旁休憩完畢，生命與魔力已回滿！', 'loot');
            refreshStatsAndUI();
          },
          onTavernFeast: (cost) => {
            if ((gameState.gold || 0) < cost) return;
            gameState.gold -= cost;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.tavernUntil = Date.now() + 1800000;
            ui.addLog('🍖 享用了冒險者大餐！獲得 30 分鐘「酒館飽足」（經驗+15% / 金幣+15%）！', 'victory');
            refreshStatsAndUI();
            persistAll();
          },
          onGuardBlessing: () => {
            if ((gameState.guardBlessCdUntil || 0) > Date.now()) return;
            gameState.guardBlessCdUntil = Date.now() + 300000;
            if (!gameState.potionBuffs) gameState.potionBuffs = {};
            gameState.potionBuffs.guardUntil = Date.now() + 180000;
            ui.addLog('🛡️ 獲得巡邏衛兵激勵！3 分鐘內防禦力 +10%！', 'victory');
            refreshStatsAndUI();
            persistAll();
          },
          onVillagerGift: () => {
            if ((gameState.villagerGiftCdUntil || 0) > Date.now()) return;
            gameState.villagerGiftCdUntil = Date.now() + 180000;
            const bonus = (getChapterIdx(gameState.stage) + 1) * 180;
            gameState.gold += bonus;
            battleScene?.healHero?.(Math.round(computedStats.maxHp * 0.25));
            ui.addLog(`💬 旅人贈送了 ${bonus.toLocaleString()} 金幣與點心（回復 25% 生命）！`, 'loot');
            refreshStatsAndUI();
            persistAll();
          },
          onExitTown: () => exitTownToBattle(),
          onOpenWorldMap: () => {
            exitTownToBattle();
            ui.openWorldMapModal(gameState, (st) => {
              gameState.stage = st;
              gameState.wave = 1;
              refreshStatsAndUI();
              battleScene?.spawnWaveSquad();
              persistAll(true);
            });
          },
        });
      }
    },
  };

  if (phaserGame.scene.isSleeping('TownScene') || phaserGame.scene.isActive('TownScene')) {
    if (townScene && (townScene.townData?.chapterIdx !== chapterIdx || !townScene.callbacks)) {
      phaserGame.scene.stop('TownScene');
      battleScene?.collectAllGroundLoot?.();
      phaserGame.scene.start('TownScene', { chapterIdx, callbacks: townCallbacks });
    } else {
      if (townScene) townScene.callbacks = townCallbacks;
      if (phaserGame.scene.isSleeping('TownScene')) {
        phaserGame.scene.wake('TownScene', { chapterIdx, callbacks: townCallbacks });
      }
      townScene?.syncHeroAppearance?.();
      phaserGame.scene.bringToTop('TownScene');
    }
  } else {
    battleScene?.collectAllGroundLoot?.();
    phaserGame.scene.start('TownScene', { chapterIdx, callbacks: townCallbacks });
    phaserGame.scene.bringToTop('TownScene');
  }
  const btn = document.getElementById('btn-town-toggle');
  if (btn) {
    btn.innerHTML = '<img class="v257-town-ico" src="./assets/ui/ui_battle_depart.png?v=257" alt="出城戰鬥" /><span class="mmo-hk">G</span>';
    btn.dataset.tip = '出城戰鬥 [G]';
    btn.title = '出城戰鬥 [G]';
    btn.classList.add('in-town');
  }
  ui.updateSkillProgress([0, 0, 0], [0, 0, 0]);
  const wpBtn = document.getElementById('btn-top-waypoint');
    if (wpBtn) { wpBtn.classList.add('in-town'); wpBtn.classList.remove('is-disabled'); }
    const townNames = ["曙光哨站堡壘", "地下菌菇黑市", "守夜人聖骨禮拜堂", "黑曜石熔爐要塞", "緋紅魔獄王庭", "極光冰晶堡", "翠玉樹冠水寨", "蒼穹電弧浮空城", "聖血薔薇修道院", "永恆星辰聖域"];
    const townTitle = chapterIdx >= PLAZA_IDX ? townLabel(chapterIdx) : `第 ${chapterIdx + 1} 章主城「${townNames[chapterIdx] || townNames[0]}」`;
    ui.addLog(`🏰 已傳送至${townTitle}（安全區）`, 'system');
    townBgm.playChapter(chapterIdx);
  };

  if (!instant && battleScene?.playRecallAnimation) {
    battleScene.playRecallAnimation(splashCfg.tintColor, startTownTransfer);
  } else {
    startTownTransfer();
  }
}

function enterTrainingArenaFromTown() {
  if (!phaserGame) return;
  const onExit = () => {
    if (typeof enterTown === 'function') enterTown(Math.min(9, getChapterIdx(gameState.stage)));
  };
  window.__PENDING_TRAINING_ARENA__ = { onExit };
  const bsPre = phaserGame.scene.getScene('BattleScene');
  if (bsPre) bsPre.isTrainingMode = true;
  if (isInTown) {
    exitTownToBattle(false, true);
  } else {
    if (phaserGame.scene.isSleeping('BattleScene')) phaserGame.scene.wake('BattleScene');
    else if (!phaserGame.scene.isActive('BattleScene')) phaserGame.scene.start('BattleScene');
    phaserGame.scene.bringToTop('BattleScene');
  }
  const bs = phaserGame.scene.getScene('BattleScene');
  battleScene = bs;
  if (bs && bs.trainingArena && bs.sys?.isActive?.()) {
    window.__PENDING_TRAINING_ARENA__ = null;
    bs.enterTrainingArena(onExit);
  }
}

function exitTownToBattle(forceRespawn = false, forTraining = false) {
  if (!phaserGame || !isInTown) return;
  isInTown = false;
  ui.hideTownSplash();
  if (!forTraining) {
    window.__PENDING_TRAINING_ARENA__ = null;
  }
  if (phaserGame.scene.isActive('TownScene')) phaserGame.scene.sleep('TownScene');
  const existingBs = phaserGame.scene.getScene('BattleScene');
  if (existingBs) {
    if (forTraining) existingBs.isTrainingMode = true;
    else if (existingBs.trainingArena?.active) existingBs.exitTrainingArena();
  }
  if (phaserGame.scene.isSleeping('BattleScene')) {
    phaserGame.scene.wake('BattleScene');
  } else if (!phaserGame.scene.isActive('BattleScene')) {
    phaserGame.scene.start('BattleScene');
  }
  phaserGame.scene.bringToTop('BattleScene');
  battleScene = phaserGame.scene.getScene('BattleScene');
  if (battleScene) {
    battleScene.isPaused = false;
    if (battleScene.hero?.active) {
      battleScene.refreshHeroClass?.(gameState.classId);
      battleScene.syncMaxHp?.();
    }
  }
  battleScene?.cameras?.main?.fadeIn?.(350, 0, 0, 0);
  battleScene?.setPaused?.(false);
  if (!forTraining && battleScene?.sys?.isActive()) {
    const needFreshWave = forceRespawn || !battleScene.monsters?.some((m) => m.hp > 0 && !m.isTrainingDummy);
    if (needFreshWave) battleScene.spawnWaveSquad?.();
    battleScene.miniDpsHud?.show?.();
  }
  const btn = document.getElementById('btn-town-toggle');
  if (btn) {
    btn.innerHTML = '<img class="v257-town-ico" src="./assets/ui/ui_town_return.png?v=257" alt="返回主城" /><span class="mmo-hk">G</span>';
    btn.dataset.tip = '返回主城 [G]';
    btn.title = '返回主城 [G]';
    btn.classList.remove('in-town');
  }
  const wpBtn = document.getElementById('btn-top-waypoint');
  if (wpBtn) { wpBtn.classList.remove('in-town'); wpBtn.classList.add('is-disabled'); }
  townBgm.stop();
  ui.updateTargetFrameTown?.(null);
  ui.addLog(forTraining ? '🎯 已傳送至 2.5D 實戰演武場！' : '⚔️ 已離開主城重返前線戰鬥！', 'system');
}

document.getElementById('btn-town-toggle')?.addEventListener('click', () => {
  if (isInTown) exitTownToBattle();
  else enterTown(homeTownIdx());
});

function openTownWaypointUI() {
  if (!isInTown) {
    ui.addLog('🧭 快速傳送陣僅限於主城內使用，請先按 [G] 返回主城！', 'system');
    return;
  }
  const tIdx = townScene?.townData?.chapterIdx ?? Math.min(9, getChapterIdx(gameState.stage));
  const chIdx = townModalChapterIdx(tIdx);
  ui.openTownFacilityModal('modal_waypoint', { chapterIdx: chIdx, inPlaza: tIdx >= PLAZA_IDX }, {
    getWaypoints: () => townScene?.getWaypointList?.() || [],
    onTeleportWaypoint: (wx, wy, label) => {
      townScene?.teleportHeroTo?.(wx, wy);
      ui.addLog(`🧭 已傳送至「${label}」！`, 'system');
    },
    onExitTown: () => exitTownToBattle(),
    onTeleportToStage: (stg) => {
      gameState.stage = stg;
      gameState.wave = 1;
      exitTownToBattle(true);
      refreshStatsAndUI();
      ui.addLog(`🚀 已從星門出城傳送至第 ${getStageLabel(stg)} 關！`, 'victory');
      persistAll(true);
    },
    onTeleportTown: (targetChIdx) => {
      isInTown = false;
      enterTown(targetChIdx, true);
      ui.addLog(`🌀 星門傳送完成！已抵達${townLabel(targetChIdx)}！`, 'victory');
    },
  });
}
document.getElementById('btn-top-waypoint')?.addEventListener('click', openTownWaypointUI);
document.getElementById('btn-town-bgm')?.addEventListener('click', (e) => {
  const muted = townBgm.toggleMute();
  e.currentTarget.classList.toggle('is-muted', !!muted);
  const lbl = e.currentTarget.querySelector('.mmo-lbl');
  if (lbl) lbl.textContent = muted ? '靜音' : '音樂';
});

// --- 全螢幕暗黑歡迎頁 ---
const welcomeScreen = document.getElementById('welcome-screen');
const gameScreen = document.getElementById('game-screen');
const welcomeAuthStep = document.getElementById('welcome-step-auth');
const welcomeClassStep = document.getElementById('welcome-step-class');
const welcomeAuthStatus = document.getElementById('welcome-auth-status');
const welcomeClassList = document.getElementById('welcome-class-list');
const welcomeClassStage = document.getElementById('welcome-class-stage');
const welcomeSaveSummary = document.getElementById('welcome-save-summary');
const nicknameInput = document.getElementById('input-hero-nickname');
const randomNickBtn = document.getElementById('btn-random-nickname');
const resetCharBtn = document.getElementById('btn-reset-character');
const startGameBtn = document.getElementById('btn-start-game');

const CLASS_META_EXT = {
  warrior:  { role: '前排重裝坦克・吸血破陣', tag: '近戰・物理烈焰', archetype: '不朽狂戰士 / 浴血重裝流', priority: '力量 ＞ 生命 ＞ 暴擊 ＞ 吸血', gear: '重型板甲・雙手巨劍', tip: '利用旋風重斬與血怒衝鋒切入怪群，靠高額吸血站樁輸出。', bars: [85, 95, 55, 78] },
  ranger:   { role: '遠程風箏射手・高頻暴擊', tag: '遠程・穿刺劇毒', archetype: '幻影神射手 / 箭雨暴擊流', priority: '攻速 ＞ 暴擊 ＞ 敏捷 ＞ 爆傷', gear: '輕型皮甲・長弓雙弩', tip: '透過風行疾步保持距離，搭配翡翠箭雨與死神標記清場。', bars: [88, 55, 95, 86] },
  mage:     { role: '奧術毀滅法師・全場清怪', tag: '法術・冰火虛空', archetype: '星界大法師 / 隕石毀滅流', priority: '智力 ＞ 技能傷 ＞ 冷卻 ＞ 魔力', gear: '奧術法袍・星界法杖', tip: '施放魔力超載後接續深淵隕石與黑洞奇點，瞬間蒸發全場。', bars: [96, 48, 65, 98] },
  paladin:  { role: '神聖守護騎士・反傷光環', tag: '聖光・護盾反傷', archetype: '聖殿裁決官 / 祝福聖鎚流', priority: '護甲 ＞ 生命 ＞ 格擋 ＞ 聖傷', gear: '聖殿重甲・戰鎚塔盾', tip: '開啟聖光神盾與奉獻聖地，用環繞祝福之鎚穩定輾壓首領。', bars: [76, 98, 60, 74] },
  necro:    { role: '亡靈召喚主宰・骨海軍團', tag: '亡靈・召喚骨矛', archetype: '骨海死靈師 / 軍團爆破流', priority: '召喚傷 ＞ 智力 ＞ 生命 ＞ 魂能', gear: '冥骨法衣・死靈鐮杖', tip: '先召出骷髏戰士與鮮血魔像前排抗傷，再以屍體爆破收割。', bars: [86, 72, 58, 84] },
  assassin: { role: '暗影極速刺客・瞬殺連擊', tag: '暗影・瞬殺劇毒', archetype: '虛空影殺者 / 劇毒連斬流', priority: '暴擊 ＞ 爆傷 ＞ 攻速 ＞ 閃避', gear: '暗影緊身衣・淬毒雙刃', tip: '用瞬影閃襲與影分身疊滿劇毒層數，再以暗影絕殺陣斬殺。', bars: [94, 52, 98, 95] },
};

const RANDOM_NAMES = ['燼影行者', '蒼穹劍魂', '冥界守望者', '黎明裁決', '緋紅星靈', '極夜獵手', '聖血騎士', '虛空破曉', '霜狼領主', '星界旅人'];

function updateStartButtonState() {
  if (!startGameBtn || !nicknameInput) return;
  const nick = (nicknameInput.value || '').trim();
  const valid = nick.length >= 2 && nick.length <= 12;
  startGameBtn.disabled = !valid;
  const cp = ensureClassProgress(gameState);
  const cls = CLASSES[selectedLobbyClass] || CLASSES.warrior;
  const lv = cp[cls.id]?.level || 1;
  startGameBtn.textContent = valid
    ? `⚔️ 以「${nick}」進入（${cls.name} Lv.${lv}）`
    : '請輸入 2~12 字冒險者暱稱';
}

let lobbyInspectorTab = 'overview';

function renderWelcomeClasses() {
  if (!welcomeClassList || !welcomeClassStage) return;
  const cp = ensureClassProgress(gameState);
  welcomeClassList.innerHTML = '';

  // V391：無職旅人不能在大廳選職業（職業在 Lv.8 覺醒時才決定）
  if (isNoviceStage(gameState)) {
    const note = document.createElement('div');
    note.style.cssText = 'padding:16px 14px;border:1px solid rgba(167,139,250,.5);border-radius:12px;background:rgba(40,28,70,.55);color:#ddd6fe;font-size:14px;line-height:1.8;';
    note.innerHTML = '<b style="font-size:16px;color:#fde68a;">🌌 無職旅人</b><br>你剛被拉進這個世界，還沒有任何職業。<br>先綁定一枚開局系統，等級達到 Lv.8 時再覺醒。';
    welcomeClassList.appendChild(note);
    return;
  }

  Object.values(CLASSES).forEach((cls) => {
    const lv = cp[cls.id]?.level || 1;
    const isSel = selectedLobbyClass === cls.id;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `theater-class-card ${isSel ? 'active' : ''}`;
    item.style.setProperty('--cls-accent', cls.color || '#f59e0b');
    const roleShort = (CLASS_META_EXT[cls.id]?.tag || cls.title || '').split('・')[0];
    item.innerHTML = `
      <img class="v299-card-portrait" src="./assets/ui/card_class_${cls.id}_v306.webp?v=306" onerror="this.src='${cls.spritePath}'" alt="${cls.name}" />
      <div class="tcard-meta">
        <div class="tcard-row">
          <span class="tcard-name" style="color:${cls.color}">${cls.name}</span>
          <span class="tcard-lv ${lv <= 1 ? 'is-lv1' : ''}">Lv.${lv}</span>
        </div>
        <span class="tcard-tag">${roleShort}</span>
      </div>
    `;
    item.onclick = () => {
      selectedLobbyClass = cls.id;
      renderWelcomeClasses();
      updateStartButtonState();
    };
    welcomeClassList.appendChild(item);
  });

  const cls = CLASSES[selectedLobbyClass] || CLASSES.warrior;
  const lv = cp[cls.id]?.level || 1;
  const ext = CLASS_META_EXT[cls.id] || { role: cls.title, tag: '暗黑職業', bars: [80, 80, 80, 80] };
  const barNames = ['攻擊破壞', '生存護甲', '攻速機動', '奧義爆發'];
  const rawSk = CLASS_SKILLS_MAP[cls.id] || {};
  const clsSkills = Array.isArray(rawSk) ? rawSk : Object.values(rawSk);
  const LOBBY_ARCHETYPES = {
    mage: [
      { name: '❄️ 永冬冰封', ids: ['m_frozen_orb', 'frost_nova', 'm_deep_freeze'] },
      { name: '🔥 煉獄火蛇', ids: ['m_fireball', 'm_flame_hydra', 'm_inferno'] },
      { name: '⚡ 風暴雷電', ids: ['chain_lightning', 'm_ball_lightning', 'm_unstable_currents'] },
    ],
    ranger: [
      { name: '🏹 穿心彈幕', ids: ['volley', 'arrowrain', 'phantombow'] },
      { name: '☠️ 劇毒陷阱', ids: ['r_venom_pierce', 'caltrops', 'death_mark'] },
      { name: '🌑 暗影分身', ids: ['shadowstep', 'r_shadow_imbue', 'shadow_clones'] },
    ],
    warrior: [
      { name: '🌪️ 旋風裂地', ids: ['whirlwind', 'earthquake', 'warcry'] },
      { name: '🩸 浴血狂戰', ids: ['bleed_slash', 'charge', 'ancients'] },
    ],
    paladin: [
      { name: '🔨 祝福神錘', ids: ['hammer', 'consecration', 'judgment'] },
      { name: '🛡️ 聖盾審判', ids: ['aegis', 'holy_storm', 'heaven_fury'] },
    ],
    necro: [
      { name: '💀 亡靈大軍', ids: ['skeleton', 'golem', 'frenzy'] },
      { name: '🩸 鮮血屍爆', ids: ['corpse_explode', 'bone_spear', 'blood_curse'] },
    ],
    assassin: [
      { name: '🌑 暗影連斬', ids: ['shadow_dash', 'flurry', 'execute'] },
      { name: '☠️ 淬毒忍鏢', ids: ['kunai', 'venom_blade', 'smoke_bomb'] },
    ],
  };
  const archDefs = LOBBY_ARCHETYPES[cls.id] || [{ name: '⚔️ 核心流派', ids: clsSkills.slice(0, 3).map((s) => s.id) }];
  const resolvedArchs = archDefs.map((a, aIdx) => {
    const picked = [];
    a.ids.forEach((sid) => {
      const foundIdx = clsSkills.findIndex((s) => s.id === sid);
      if (foundIdx !== -1 && !picked.includes(foundIdx)) picked.push(foundIdx);
    });
    for (let k = 0; picked.length < Math.min(6, clsSkills.length) && k < clsSkills.length; k++) {
      const cand = (aIdx * 3 + k) % clsSkills.length;
      if (!picked.includes(cand)) picked.push(cand);
    }
    return { name: a.name, indices: picked, isAll: false };
  });
  resolvedArchs.push({
    name: `✨ 全部技能 (${Math.min(12, clsSkills.length)})`,
    indices: clsSkills.slice(0, 12).map((_, idx) => idx),
    isAll: true,
  });

  const CLASS_MECH_BLURB = {
    warrior:  '⚔️ 武器庫精通：每施放 3 次技能觸發「武器過載」，下次攻擊強制壓制暴擊！',
    ranger:   '🎯 連擊星專精：普攻累積連擊星，施放核心技能消耗全星引發爆發增傷！',
    mage:     '✨ 雙附魔槽系統：可同時裝備兩大元素附魔（冰/火/雷），觸發連鎖元素反應！',
    paladin:  '🛡️ 聖殿誓約光環：切換殉道／守護誓約，以護盾反傷與聖光領域鎮壓戰場！',
    necro:    '💀 亡者之書軍團：自由配置骷髏戰士／鮮血魔像，或獻祭召喚轉化「孤高暴君」！',
    assassin: '🌑 調毒與五星暗影：疊滿 5 星暗影印記觸發絕殺爆發，搭配劇毒塗層收割！',
  };
  welcomeClassStage.innerHTML = `
    <div class="theater-arena-col">
      <div class="theater-canvas-wrap">
        <canvas id="preview-skill-canvas" width="768" height="432"></canvas>
        <img class="v299-stage-frame-overlay" src="./assets/ui/lobby_stage_frame_v299.webp?v=299" alt="" />
        <div id="showcase-active-pill" class="theater-cast-pill">⚔️ 2.5D 實戰特效演武中</div>
        <button type="button" id="v299-btn-autoplay" class="v299-autoplay-btn">🔄 自動輪播: 開</button>
      </div>
      <div class="v243-arch-tabs">
        ${resolvedArchs.map((a, i) => `<button type="button" class="v243-arch-tab ${i === 0 ? 'active' : ''}" data-arch-idx="${i}">${a.name}</button>`).join('')}
      </div>
      <div id="v243-arch-skill-grid" class="theater-skill-grid v243-arch-skill-grid">
        ${resolvedArchs[0].indices.map((idx, pos) => {
          const sk = clsSkills[idx];
          return `<button type="button" class="showcase-sk-btn ${pos === 0 ? 'active' : ''}" data-sk-idx="${idx}">${sk.icon ? `<img class="sk-btn-ico" src="${sk.icon}" alt="" />` : ''}<span>${sk.name}</span></button>`;
        }).join('')}
      </div>
      <div class="v300-build-scroll-card">
        <div class="v300-build-row"><b>🔥 代表流派：</b>${ext.archetype || cls.title}</div>
        <div class="v300-build-row"><b>🛡️ 核心裝備：</b>${ext.gear || '專屬職業裝備'}</div>
        <div class="v300-build-row" style="grid-column:1 / -1;"><b>💎 屬性優先：</b>${ext.priority || '主屬性 ＞ 暴擊 ＞ 攻速'}</div>
        <div class="v300-build-tip"><b>📜 實戰連招心法：</b>${ext.tip || cls.desc}</div>
      </div>
    </div>

    <div class="theater-info-col">
      <div class="theater-hero-head">
        <h2 style="color:${cls.color}">${cls.name}</h2>
        <span>${cls.title}・Lv.${lv}</span>
        <small>${ext.tag}</small>
      </div>
      <p class="theater-hero-desc">${cls.desc}</p>
      <div class="stage-stat-bars">
        ${barNames.map((bn, i) => `
          <div class="stat-bar-row">
            <div style="display:flex;justify-content:space-between;"><span>${bn}</span><b>${ext.bars[i]}</b></div>
            <div class="stat-bar-track"><div class="stat-bar-fill" style="width:${ext.bars[i]}%;background:${cls.color};"></div></div>
          </div>`).join('')}
      </div>
      <div class="v299-mech-plaque"><b style="color:#f59e0b;">職業專屬機制：</b>${CLASS_MECH_BLURB[cls.id] || ''}</div>
      <div class="innate-plaque" style="margin:2px 0;">
        <b style="color:#fde047;">🌟 天生被動：</b><span>${cls.innateBonus?.label || ''}</span>
      </div>
      <div class="v313-builds-plaque">
        <div class="v313-builds-title">🔥 推薦流派方向</div>
        <div class="v313-builds-grid">
          ${resolvedArchs.filter((a) => !a.isAll).slice(0, 4).map((a) => `
            <span class="v313-build-chip">${a.label || a.name || ''}</span>
          `).join('')}
        </div>
      </div>
      <div id="stage-skill-dynamic" class="skill-lore-scroll"></div>
    </div>
  `;

  const scCanvas = document.getElementById('preview-skill-canvas');
  const scDyn = document.getElementById('stage-skill-dynamic');
  const scPill = document.getElementById('showcase-active-pill');
  const getScBtns = () => welcomeClassStage.querySelectorAll('.showcase-sk-btn');
  const bindScBtns = () => {
    getScBtns().forEach((b) => {
      b.onclick = () => heroShowcase.triggerSkill(Number(b.dataset.skIdx));
    });
  };
  const autoBtn = document.getElementById('v299-btn-autoplay');
  if (autoBtn) {
    autoBtn.onclick = () => {
      const next = !heroShowcase.autoPlay;
      heroShowcase.setAutoPlay(next);
      autoBtn.textContent = next ? '🔄 自動輪播: 開' : '🔁 單招循環: 開';
    };
  }
  welcomeClassStage.querySelectorAll('.v243-arch-tab').forEach((tb) => {
    tb.onclick = () => {
      const aIdx = Number(tb.dataset.archIdx);
      const arch = resolvedArchs[aIdx];
      if (!arch) return;
      welcomeClassStage.querySelectorAll('.v243-arch-tab').forEach((x) => x.classList.toggle('active', x === tb));
      const grid = document.getElementById('v243-arch-skill-grid');
      if (grid) {
        grid.classList.toggle('is-all-skills', !!arch.isAll);
        grid.innerHTML = arch.indices.map((idx, pos) => {
          const sk = clsSkills[idx];
          return `<button type="button" class="showcase-sk-btn ${pos === 0 ? 'active' : ''}" data-sk-idx="${idx}">${sk.icon ? `<img class="sk-btn-ico" src="${sk.icon}" alt="" />` : ''}<span>${sk.name}</span></button>`;
        }).join('');
        bindScBtns();
      }
      if (arch.indices.length > 0) heroShowcase.triggerSkill(arch.indices[0]);
    };
  });
  try {
    heroShowcase.attach(scCanvas, cls.id, (idx, sk) => {
      getScBtns().forEach((b) => b.classList.toggle('active', Number(b.dataset.skIdx) === idx));
      if (scPill && sk) scPill.textContent = `⚔️ 正在演武：【${sk.name}】`;
      if (scDyn && sk) {
        const cdSec = sk.cooldownMs ? (sk.cooldownMs / 1000).toFixed(1) + 's' : '-';
        const ico = sk.icon ? `<img src="${sk.icon}" class="lore-sk-ico" style="border-color:${cls.color};" alt="" />` : '';
        scDyn.innerHTML = `
          <div class="lore-sk-head">
            ${ico}
            <div>
              <b style="color:${cls.color};font-size:14px;">【${sk.name}】</b>
              <div class="lore-sk-cd">冷卻時間：${cdSec}</div>
            </div>
          </div>
          <p class="lore-sk-desc" style="font-size:12.5px;">${sk.desc || ''}</p>
        `;
      }
    });
  } catch (err) { console.warn('Showcase err:', err); }
  bindScBtns();
  if (resolvedArchs[0]?.indices?.length > 0) {
    try { heroShowcase.triggerSkill(resolvedArchs[0].indices[0]); } catch (e) {}
  }
}

function enterWelcomeClassStep(userLabel) {
  welcomeAuthStep.classList.add('hidden');
  welcomeClassStep.classList.remove('hidden');
  selectedLobbyClass = gameState.classId || 'warrior';
  if (gameState.characterCreated) {
    welcomeSaveSummary.textContent = `${userLabel} ｜ 【${gameState.nickname || '無名英雄'}】Lv.${gameState.level}・第 ${getStageLabel(gameState.stage)} 關`;
    if (resetCharBtn) resetCharBtn.classList.remove('hidden');
  } else {
    welcomeSaveSummary.textContent = `${userLabel} ｜ 🆕 首次創角（各職業獨立保留等級）`;
    if (resetCharBtn) resetCharBtn.classList.add('hidden');
  }
  const isNickLocked = !!(gameState.characterCreated && (gameState.nickname || '').trim().length >= 2);
  const nickLockBadge = document.getElementById('nickname-lock-badge');
  if (nicknameInput) {
    nicknameInput.value = gameState.nickname || '';
    nicknameInput.disabled = isNickLocked;
    nicknameInput.readOnly = isNickLocked;
    nicknameInput.classList.toggle('v249-nick-locked', isNickLocked);
  }
  if (randomNickBtn) randomNickBtn.style.display = isNickLocked ? 'none' : 'inline-block';
  if (nickLockBadge) nickLockBadge.classList.toggle('hidden', !isNickLocked);
  renderWelcomeClasses();
  updateStartButtonState();
}

nicknameInput?.addEventListener('input', updateStartButtonState);
randomNickBtn?.addEventListener('click', () => {
  if (!nicknameInput) return;
  const pick = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
  nicknameInput.value = `${pick}${Math.floor(10 + Math.random() * 89)}`;
  updateStartButtonState();
});
resetCharBtn?.addEventListener('click', () => {
  if (!confirm('確定要刪除目前角色並重新選擇職業與暱稱嗎？（將重置關卡與裝備進度）')) return;
  const fresh = freshGameState();
  Object.keys(gameState).forEach((k) => delete gameState[k]);
  Object.assign(gameState, fresh);
  persistAll(true);
  enterWelcomeClassStep('重建角色');
});

function startAdventure() {
  heroShowcase.stop();
  const _lockedNick = (gameState.characterCreated && (gameState.nickname || '').trim().length >= 2) ? gameState.nickname.trim() : '';
  const nick = _lockedNick || (nicknameInput?.value || gameState.nickname || '').trim();
  if (nick.length < 2) {
    updateStartButtonState();
    return;
  }
  gameState.nickname = nick;
  gameState.characterCreated = true;
  // V391：無職旅人不能在大廳選職業，職業在 Lv.8 覺醒時才決定
  switchStateToClass(isNoviceStage(gameState) ? (gameState.classId || 'warrior') : selectedLobbyClass, gameState);
  gameStarted = true;
  welcomeScreen.classList.add('hidden');
  gameScreen.classList.remove('hidden');

  refreshStatsAndUI();
  // v321: 離線收益必須在 persistAll 之前計算。saveGame 會把 lastSavedAt 改成「現在」，
  // 原本先存檔再計算，離線時間永遠被歸零，離線收益視窗從不出現。
  const offline = calcOfflineProgress(gameState, computedStats);
  initPhaserGame();
  guideUI.mount();
  storyUI.mount();
  isekaiUI.mount();
  persistAll(true);

  // V394 B6：無職期離線經驗最多停在 Lv.7 的 99%（視窗顯示的數字也一起夾住；實際發放在 grantExp 再夾一次）
  if (offline && isNoviceStage(gameState)) offline.expEarned = Math.min(offline.expEarned, Math.floor(noviceExpHeadroom(gameState, getExpToNext) / Math.max(1, computedStats.expMult || 1)));
  if (offline) {
    ui.showOfflineModal(offline, () => {
      if (arcNote('offline_claim', 1, { chapter: Math.max(1, Math.ceil((gameState.stage || 1) / 10)) })) arcChanged();   // V392 S3
      gameState.gold += offline.goldEarned;
      ps().totalGold += offline.goldEarned;
      ps().offlineMs += Math.max(0, Math.round((offline.elapsedSec || 0) * 1000));
      grantExp(offline.expEarned, { skipGap: true, skipTrack: true, noviceCap: true });
      // V340：離線擊殺計入統計（任務／成就）；離線掉落箱逐件走撿取流程（過濾規則、自動分解、神話升級）
      gameState.kills = (gameState.kills || 0) + (offline.kills || 0);
      ps().kills += offline.kills || 0;
      // 好的先撿，背包滿了以後多出來的才會被自動分解
      offline.itemsFound.sort((a, b) => ((RARITY_RANK[b.rarity] || 0) - (RARITY_RANK[a.rarity] || 0)) || ((b.powerScore || 0) - (a.powerScore || 0)));
      for (const it of offline.itemsFound) {
        const d = ps().drops; if (it.rarity in d) d[it.rarity] += 1;
        handleLootDrop(it, true);
      }
      refreshStatsAndUI();
      persistAll(true);
    });
  }
}

document.getElementById('btn-google-login')?.addEventListener('click', async () => {
  welcomeAuthStatus.textContent = '正在連線 Google 帳號...';
  try {
    await signInWithGoogle();
  } catch (err) {
    welcomeAuthStatus.textContent = err.message || 'Google 登入失敗，請稍後再試。';
  }
});

document.getElementById('btn-guest-play')?.addEventListener('click', () => {
  enterWelcomeClassStep('本機離線試玩');
});

let isIntroPlaying = false;
function playCinematicIntro(onDone) {
  const ov = document.getElementById('cinematic-intro-overlay');
  const vid = document.getElementById('cinematic-intro-video');
  const cap = document.getElementById('cinematic-caption');
  const muteBtn = document.getElementById('btn-intro-mute');
  const skipBtn = document.getElementById('btn-intro-skip');
  if (!ov || !vid) { onDone?.(); return; }

  isIntroPlaying = true;
  ov.classList.remove('hidden', 'fading-out');
  vid.currentTime = 0;
  vid.muted = false;
  if (muteBtn) muteBtn.textContent = '🔊 音效開啟';

  let finished = false;
  const finishIntro = () => {
    if (finished) return;
    finished = true;
    isIntroPlaying = false;
    window.removeEventListener('keydown', onKey);
    vid.pause();
    ov.classList.add('fading-out');
    setTimeout(() => {
      ov.classList.add('hidden');
      ov.classList.remove('fading-out');
      onDone?.();
    }, 380);
  };

  const onKey = (e) => {
    if (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter') {
      e.preventDefault();
      finishIntro();
    }
  };
  window.addEventListener('keydown', onKey);
  if (skipBtn) skipBtn.onclick = finishIntro;
  if (muteBtn) {
    muteBtn.onclick = () => {
      vid.muted = !vid.muted;
      muteBtn.textContent = vid.muted ? '🔇 已靜音' : '🔊 音效開啟';
    };
  }

  vid.ontimeupdate = () => {
    if (!cap) return;
    const t = vid.currentTime || 0;
    if (t < 3.6) cap.textContent = '深淵裂隙開啟，六大英雄整裝集結⋯';
    else if (t < 6.4) cap.textContent = '各職奧義齊發，向暗黑軍團發動總攻！';
    else if (t < 10.2) cap.textContent = '無盡魔軍壓境，毀滅之戰一觸即發——';
    else cap.textContent = '《無限深淵》—— 終局之戰，即刻啟程！';
  };
  vid.onended = finishIntro;
  vid.onerror = finishIntro;

  const p = vid.play();
  if (p && p.catch) {
    p.catch(() => {
      vid.muted = true;
      if (muteBtn) muteBtn.textContent = '🔇 點擊開啟音效';
      vid.play().catch(finishIntro);
    });
  }
}

const bgVid = document.getElementById('welcome-bg-video');
const bgmBtn = document.getElementById('btn-welcome-bgm');
if (bgmBtn && bgVid) {
  bgmBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    bgVid.muted = !bgVid.muted;
    if (!bgVid.muted) bgVid.play().catch(() => {});
    bgmBtn.textContent = bgVid.muted ? '🔇 點擊開啟背景音樂' : '🔊 背景音樂播放中';
  });
}

document.getElementById('btn-start-game')?.addEventListener('click', () => {
  if (bgVid) { bgVid.pause(); bgVid.muted = true; }
  startAdventure();
});
document.getElementById('btn-watch-intro')?.addEventListener('click', () => {
  playCinematicIntro();
});

document.getElementById('btn-cloud-logout')?.addEventListener('click', async () => {
  persistAll(true);
  await signOutGoogle();
  gameStarted = false;
  if (battleScene) battleScene.setPaused(true);
  // v325: 登出時若離線收益視窗還開著，會蓋住登入畫面；一併關閉（未領取的收益不會帶到下一個帳號）
  document.getElementById('modal-offline')?.classList.add('hidden');
  gameScreen.classList.add('hidden');
  welcomeClassStep.classList.add('hidden');
  welcomeAuthStep.classList.remove('hidden');
  welcomeScreen.classList.remove('hidden');
  // v322: 登入成功後按鈕一直停在「登入驗證中…」且 disabled，登出後無法再次登入
  const submitBtn = document.getElementById('btn-email-submit');
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = document.getElementById('auth-tab-register')?.classList.contains('is-active') ? '註冊並進入遊戲' : '登入冒險帳號';
  }
  const authMsg = document.getElementById('auth-msg-box');
  if (authMsg) { authMsg.textContent = ''; authMsg.className = 'auth-msg-box'; }
});

function toggleAutoMoveMode() {
  if (!battleScene) return;
  if (!battleScene?.sys?.isActive()) return;
  const mode = battleScene.toggleAutoMove();
  const isAuto = mode !== 'manual';
  const label = document.getElementById('auto-mode-label');
  const btn = document.getElementById('btn-toggle-auto');
  const pill = document.getElementById('hud-afk-pill');
  if (label) label.textContent = mode === 'move' ? '巡航' : (mode === 'stand' ? '站樁' : '手動');
  if (btn) {
    btn.classList.toggle('active', isAuto);
    btn.classList.toggle('is-stand', mode === 'stand');
    btn.classList.toggle('is-manual', !isAuto);
  }
  if (pill) {
    pill.textContent = mode === 'move' ? '★ 自動巡航中' : (mode === 'stand' ? '🎯 自動站樁中' : '✋ 手動模式');
    pill.classList.toggle('manual', !isAuto);
  }
  const msg = mode === 'move'
    ? '切換為【自動巡航模式】(自動移動追怪＋自動施放技能，WASD 可隨時介入)'
    : (mode === 'stand'
      ? '切換為【自動站樁模式】(原地自動施放技能與普攻，絕不自動移動)'
      : '切換為【純手動模式】(完全由玩家手動移動與施放技能)');
  ui.addLog(msg, 'system');
}

document.getElementById('btn-toggle-auto')?.addEventListener('click', toggleAutoMoveMode);
document.getElementById('btn-potion')?.addEventListener('click', () => battleScene?.usePotion(true));
document.getElementById('btn-world-map')?.addEventListener('click', () => toggleWorldMap25D());
document.getElementById('hud-stage-title')?.addEventListener('click', () => toggleWorldMap25D());
[0, 1, 2, 3, 4, 5].forEach((i) => {
  document.getElementById(`skill-slot-${i}`)?.addEventListener('click', () => battleScene?.castSkillSlot(i, true));
});

window.addEventListener('keydown', (e) => {
  if (!gameStarted) return;
  if (window.__powerSaveMode) { togglePowerSaveMode(false); return; }
  if (hudSettings.isListeningKey()) return;
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

  const kb = hudSettings.getKeybinds();
  if (e.code === kb.skill0 || e.code === 'Space') {
    e.preventDefault();
    battleScene?.castSkillSlot(0, true);
  } else if (e.code === kb.skill1) {
    e.preventDefault();
    battleScene?.castSkillSlot(1, true);
  } else if (e.code === kb.skill2) {
    e.preventDefault();
    battleScene?.castSkillSlot(2, true);
  } else if (e.code === kb.skill3) {
    e.preventDefault();
    battleScene?.castSkillSlot(3, true);
  } else if (e.code === kb.skill4) {
    e.preventDefault();
    battleScene?.castSkillSlot(4, true);
  } else if (e.code === kb.skill5) {
    e.preventDefault();
    battleScene?.castSkillSlot(5, true);
  } else if (e.code === kb.autoHunt) {
    toggleAutoMoveMode();
  } else if (e.code === kb.potion) {
    battleScene?.usePotion(true);
  } else if (e.code === kb.worldMap) {
    document.getElementById('modal-world-map')?.classList.add('hidden');
    toggleWorldMap25D();
  } else if (e.code === kb.gear) {
    ui.activeDrawer === 'gear' ? ui.closeDrawer() : ui.openDrawer('gear');
  } else if (e.code === kb.bag) {
    ui.activeDrawer === 'bag' ? ui.closeDrawer() : ui.openDrawer('bag');
  } else if (e.code === kb.upgrade) {
    ui.activeDrawer === 'upgrade' ? ui.closeDrawer() : ui.openDrawer('upgrade');
  } else if (e.code === kb.tree) {
    ui.activeDrawer === 'tree' ? ui.closeDrawer() : ui.openDrawer('tree');
  } else if (e.code === kb.skills) {
    ui.activeDrawer === 'skills' ? ui.closeDrawer() : ui.openDrawer('skills');
  } else if (e.code === kb.rebirth) {
    ui.activeDrawer === 'rebirth' ? ui.closeDrawer() : ui.openDrawer('rebirth');

  } else if (e.code === kb.townToggle) {
    if (isInTown) exitTownToBattle(); else enterTown(homeTownIdx());
  } else if (e.code === kb.powerSave) {
    e.preventDefault(); togglePowerSaveMode();
  } else if (e.code === kb.achTower) {
    e.preventDefault(); achTowerModal.toggle();
  } else if (e.code === kb.bgmToggle) {
    e.preventDefault(); document.getElementById('btn-town-bgm')?.click();
  } else if (e.code === kb.shop) {
    // V363：預設商城鍵與主城「互動鍵」同為 F。主城裡站在 NPC／設施旁時，F 是互動，不要同時把商城打開
    if (isInTown && e.code === 'KeyF' && townScene && townScene.nearestTarget) return;
    e.preventDefault(); shopModal.toggle();
  } else if (e.code === kb.pets) {
    e.preventDefault(); ui.activeDrawer === 'pets' ? ui.closeDrawer() : ui.openDrawer('pets');
  } else if (e.code === kb.settings) {
    e.preventDefault(); hudSettings.toggleModal();
  } else if (e.code === kb.waypoint) {
    if (isInTown) openTownWaypointUI();

  } else if (e.code === kb.quickSalvage) {
    document.getElementById('btn-salvage-junk')?.click();
  } else if (e.code === 'Escape') {
    ui.closeDrawer();
    document.getElementById('modal-class')?.classList.add('hidden');
    document.getElementById('modal-world-map')?.classList.add('hidden');
    // v317: Esc 一併關閉終局／技能專精／職業機制視窗
    ['modal-endgame-hub', 'modal-skill-spec', 'modal-class-mechanic'].forEach((id) => {
      document.getElementById(id)?.classList.add('hidden');
    });
    shopModal.close();
    achTowerModal.close();
    hudSettings.closeModal();
  } else if (!Object.values(kb).includes(e.code)) {
    if (e.key === '5') ui.activeDrawer === 'rebirth' ? ui.closeDrawer() : ui.openDrawer('rebirth');
    else if (e.key === '6') ui.activeDrawer === 'skills' ? ui.closeDrawer() : ui.openDrawer('skills');
  }
});

refreshStatsAndUI();

const _hideWelcomeLoading = () => {
  document.getElementById('welcome-step-loading')?.classList.add('hidden');
};
setTimeout(() => {
  const veil = document.getElementById('welcome-step-loading');
  if (veil && !veil.classList.contains('hidden')) {
    veil.classList.add('hidden');
    if (welcomeClassStep?.classList.contains('hidden')) welcomeAuthStep?.classList.remove('hidden');
  }
}, 3500);

initCloudAuth(async (user) => {
  const cloudBadge = document.getElementById('hud-cloud-status');
  const logoutBtn = document.getElementById('btn-cloud-logout');

  if (user) {
    if (cloudBadge) cloudBadge.textContent = `☁️ ${user.displayName || user.email}`;
    if (logoutBtn) logoutBtn.classList.remove('hidden');
    welcomeAuthStatus.textContent = '已登入，正在同步雲端存檔...';
    const cloudData = await loadCloudSave(user.uid);
    // v322: 本機存檔若屬於另一個帳號，不可沿用（否則換帳號登入會看到、甚至上傳前一個帳號的角色）
    if (gameState.cloudUid && gameState.cloudUid !== user.uid) {
      gameState = createInitialState('warrior');
      gameState.lastSavedAt = 0;
    }
    // v322: 本機沒有已建立的角色（新裝置／清除瀏覽資料）時必須採用雲端存檔。
    // 原本只比較 lastSavedAt，而全新狀態的 lastSavedAt 是「載入頁面的此刻」，永遠比雲端存檔新，
    // 結果雲端角色被忽略，進遊戲後還被 1 級新手資料覆蓋寫回雲端。
    const localIsFresh = !gameState.characterCreated;
    if (cloudData && (localIsFresh || !gameState.lastSavedAt || (cloudData.lastSavedAt || 0) >= gameState.lastSavedAt)) {
      const base = createInitialState(cloudData.classId || 'warrior');
      gameState = {
        ...base,
        ...cloudData,
        upgrades: { ...base.upgrades, ...(cloudData.upgrades || {}) },
        equipment: { ...base.equipment, ...(cloudData.equipment || {}) },
        autoSalvage: { ...base.autoSalvage, ...(cloudData.autoSalvage || {}) },
        skillTree: { w_whirlwind: 1, r_volley: 1, m_meteor: 1, p_hammer: 1, n_skeleton: 1, a_blitz: 1, ...(cloudData.skillTree || {}) },
        equippedSkillsByClass: {
          ...base.equippedSkillsByClass,
          ...(cloudData.equippedSkillsByClass || {}),
        },
        nickname: cloudData.nickname || gameState.nickname || '',
        characterCreated: !!(cloudData.characterCreated || gameState.characterCreated),
        classProgress: cloudData.classProgress || gameState.classProgress || null,
        userSettings: cloudData.userSettings || gameState.userSettings || null,
        inventory: Array.isArray(cloudData.inventory) ? cloudData.inventory : [],
        saveVersion: cloudData.saveVersion,
        playStats: cloudData.playStats,
      };
      migrateSave(gameState);
      expandFromCloud(gameState);
      if (gameState.classId) snapshotHeroToProfile(gameState, gameState.classId);
      if (gameState.userSettings) hudSettings.importSettings(gameState.userSettings);
      refreshStatsAndUI();
    }
    gameState.cloudUid = user.uid;
    _hideWelcomeLoading();
    if (!gameStarted) {
      enterWelcomeClassStep(`☁️ ${user.displayName || user.email}`);
    }
  } else {
    if (cloudBadge) cloudBadge.textContent = '☁️ 本機模式';
    if (logoutBtn) logoutBtn.classList.add('hidden');
    welcomeAuthStatus.textContent = '請使用 Google 帳號登入，或選擇本機離線試玩。';
    _hideWelcomeLoading();
    if (!gameStarted && welcomeClassStep?.classList.contains('hidden')) {
      welcomeAuthStep?.classList.remove('hidden');
    }
  }
});

setInterval(() => {
  if (gameStarted) persistAll(true);
}, 15000);
// V392 S3：每分鐘一次——掛機分鐘數、裝備狀態型目標
setInterval(() => {
  if (!gameStarted || isInTown) return;
  const c = { chapter: Math.max(1, Math.ceil((gameState.stage || 1) / 10)) };
  const a = arcNote('idle_min', 1, c); const b = checkArcState(gameState) ? 1 : 0;
  if (a | b) arcChanged();
}, 60000);
// v329: 累計遊玩時間。以實際經過毫秒計，單次最多算 65 秒（背景分頁計時器被節流到每分鐘一次時仍可計入）
let _lastPlayTick = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(65000, Math.max(0, now - _lastPlayTick));
  _lastPlayTick = now;
  if (gameStarted && gameState) {
    ps().playMs += dt;
    // V340：成長快照、每日／每週任務換日換週、紅點
    try {
      tickGrowth(gameState, computedStats?.dps || 0, now);
      ensureQuests(gameState, now);
      ensureInstances(gameState, now);
      const dot = document.getElementById('ach-dot');
      if (dot) dot.classList.toggle('hidden', !(getClaimableAchievementCount(gameState) + claimableQuestCount(gameState) + loginClaimable(gameState, now) > 0));
      loginPopup.maybeShow(now);
      lbSync.tick(gameState, now);
      tickXpBank();
      if (gameState.isekai?.system?.id === 'xp_bank') isekaiUI.refreshXpBank?.();
    } catch (e) { /* 統計失敗不影響遊戲 */ }
  }
}, 1000);
window.addEventListener('beforeunload', () => persistAll(true));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') persistAll(true);
});


// v232: 初始化全域懸停詳情與雙欄裝備比較引擎
if (typeof document !== 'undefined') {
  UniversalTooltip.init(() => gameState);
}


// v233: 初始化暗黑 4 階技能專精樹與 5 格配置視窗
if (typeof document !== 'undefined') {
  const skillSpecModal = new SkillSpecModal({
    getState: () => gameState,
    onChanged: () => {
      try {
        refreshStatsAndUI();
        persistAll();
      } catch (err) {}
    },
  });
  window.__SKILL_SPEC_MODAL__ = skillSpecModal;
  document.getElementById('btn-open-skill-spec')?.addEventListener('click', () => skillSpecModal.open());
  // v238: 技能槽右鍵交由 DashboardUI 開啟 16 招快換選單
}


// v234: 初始化六大職業獨立專屬機制視窗
if (typeof document !== 'undefined') {
  const classMechModal = new ClassMechanicModal({
    getState: () => gameState,
    onChanged: () => {
      try {
        refreshStatsAndUI();
        persistAll();
      } catch (err) {}
    },
  });
  window.__CLASS_MECHANIC_MODAL__ = classMechModal;
  document.getElementById('btn-open-class-mech')?.addEventListener('click', () => classMechModal.open());
}


// v237: 初始化傳奇威能法典與 Lv.50 深淵巔峰盤視窗
if (typeof document !== 'undefined') {
  const endgameModal = new EndgameModal({
    getState: () => gameState,
    onChanged: () => {
      try {
        refreshStatsAndUI();
        persistAll();
      } catch (err) {}
    },
  });
  window.__ENDGAME_MODAL__ = endgameModal;
  document.getElementById('btn-open-endgame')?.addEventListener('click', () => endgameModal.open());
}

// v238: 暴露 saveNow 供技能樹與快換選單即時存檔重算
if (typeof window !== 'undefined' && window.__IDLE_ARPG_BRIDGE__) {
  window.__IDLE_ARPG_BRIDGE__.saveNow = () => { try { refreshStatsAndUI(); persistAll(); } catch (e) {} };
}


// v241/v313: 暗黑 4 全職業快捷流派「一鍵套用 6 招（自動啟蒙至至少 Lv.2）＋職業機制＋關鍵被動」
if (typeof document !== 'undefined') {
  const presetsByClass = { mage: MAGE_D4_PRESETS, necro: NECRO_D4_PRESETS, warrior: WARRIOR_D4_PRESETS, ranger: RANGER_D4_PRESETS, assassin: ASSASSIN_D4_PRESETS, paladin: PALADIN_D4_PRESETS };
  const ensurePresetSkillsLv2 = (cid, skillIds) => {
    const bookMap = {
      warrior: WARRIOR_SKILLS,
      ranger: RANGER_SKILLS,
      mage: MAGE_SKILLS,
      paladin: PALADIN_SKILLS,
      necro: NECRO_SKILLS,
      assassin: ASSASSIN_SKILLS,
    };
    const book = bookMap[cid];
    if (!book || !Array.isArray(skillIds)) return;
    // V371：換流派先退還舊流派 6 招的等級，再替新流派補 Lv.2（點數當下結算）
    const r = applySchoolSkills(gameState, book, cid, skillIds, presetsByClass[cid] || []);
    if (r.refunded || r.spent || r.unaffordable) {
      ui.addLog(`🔁 流派換套：退還 ${r.refunded} 點，新流派投入 ${r.spent} 點${r.unaffordable ? `（${r.unaffordable} 招因點數不足停在 Lv.1）` : ''}。`, 'system');
    }
  };
  const applyMageD4Preset = (presetId) => {
    const preset = MAGE_D4_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (gameState.classId !== 'mage') {
      ui.addLog('ℹ️ 此一鍵流派預設專屬於【秘法師】，請先切換職業為秘法師。', 'system');
      return;
    }
    if (!gameState.equippedSkillsByClass) gameState.equippedSkillsByClass = {};
    ensurePresetSkillsLv2('mage', preset.skills);
    gameState.equippedSkillsByClass.mage = [...preset.skills];
    if (!gameState.classMechanic) gameState.classMechanic = {};
    if (!gameState.classMechanic.mage) gameState.classMechanic.mage = { enchants: [] };
    gameState.classMechanic.mage.enchants = [...preset.enchants];
    if (!gameState.activeKeystone) gameState.activeKeystone = {};
    gameState.activeKeystone.mage = preset.keystone;
    refreshStatsAndUI();
    persistAll();
    ui.addLog(`✨ 已一鍵套用秘法師流派【${preset.name}】（6 格配招＋雙附魔槽＋關鍵被動）！`, 'victory');
  };

  document.querySelectorAll('.v241-preset-pill[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyMageD4Preset(btn.dataset.preset));
  });

  const applyNecroD4Preset = (presetId) => {
    const preset = NECRO_D4_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (gameState.classId !== 'necro') {
      ui.addLog('ℹ️ 此一鍵流派預設專屬於【死靈法師】，請先切換職業為死靈法師。', 'system');
      return;
    }
    if (!gameState.equippedSkillsByClass) gameState.equippedSkillsByClass = {};
    ensurePresetSkillsLv2('necro', preset.skills);
    gameState.equippedSkillsByClass.necro = [...preset.skills];
    if (!gameState.classMechanic) gameState.classMechanic = {};
    gameState.classMechanic.necro = { ...(gameState.classMechanic.necro || {}), ...preset.book };
    if (!gameState.activeKeystone) gameState.activeKeystone = {};
    gameState.activeKeystone.necro = preset.keystone;
    refreshStatsAndUI();
    persistAll();
    ui.addLog(`💀 已一鍵套用死靈流派【${preset.name}】（6 格配招＋亡者之書＋關鍵被動）！`, 'victory');
  };
  document.querySelectorAll('.v241-preset-pill[data-necro-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyNecroD4Preset(btn.dataset.necroPreset));
  });

  const applyWarriorD4Preset = (presetId) => {
    const preset = WARRIOR_D4_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (gameState.classId !== 'warrior') {
      ui.addLog('ℹ️ 此一鍵流派預設專屬於【戰士】，請先切換職業為戰士。', 'system');
      return;
    }
    if (!gameState.equippedSkillsByClass) gameState.equippedSkillsByClass = {};
    ensurePresetSkillsLv2('warrior', preset.skills);
    gameState.equippedSkillsByClass.warrior = [...preset.skills];
    if (!gameState.classMechanic) gameState.classMechanic = {};
    gameState.classMechanic.warrior = { ...(gameState.classMechanic.warrior || {}), arsenal: preset.arsenal };
    if (!gameState.activeKeystone) gameState.activeKeystone = {};
    gameState.activeKeystone.warrior = preset.keystone;
    refreshStatsAndUI();
    persistAll();
    ui.addLog(`⚔️ 已一鍵套用戰士流派【${preset.name}】（6 格配招＋武器庫專精＋關鍵被動）！`, 'victory');
  };
  document.querySelectorAll('.v241-preset-pill[data-warrior-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyWarriorD4Preset(btn.dataset.warriorPreset));
  });

  const applyRangerD4Preset = (presetId) => {
    const preset = RANGER_D4_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (gameState.classId !== 'ranger') {
      ui.addLog('ℹ️ 此一鍵流派預設專屬於【暗影遊俠】，請先切換職業為遊俠。', 'system');
      return;
    }
    if (!gameState.equippedSkillsByClass) gameState.equippedSkillsByClass = {};
    ensurePresetSkillsLv2('ranger', preset.skills);
    gameState.equippedSkillsByClass.ranger = [...preset.skills];
    if (!gameState.classMechanic) gameState.classMechanic = {};
    gameState.classMechanic.ranger = { ...(gameState.classMechanic.ranger || {}), specialization: preset.specialization };
    if (!gameState.activeKeystone) gameState.activeKeystone = {};
    gameState.activeKeystone.ranger = preset.keystone;
    refreshStatsAndUI();
    persistAll();
    ui.addLog(`🏹 已一鍵套用遊俠流派【${preset.name}】（6 格配招＋專精契約＋關鍵被動）！`, 'victory');
  };
  document.querySelectorAll('.v241-preset-pill[data-ranger-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyRangerD4Preset(btn.dataset.rangerPreset));
  });

  const applyAssassinD4Preset = (presetId) => {
    const preset = ASSASSIN_D4_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (gameState.classId !== 'assassin') {
      ui.addLog('ℹ️ 此一鍵流派預設專屬於【暗影刺客】，請先切換職業為刺客。', 'system');
      return;
    }
    if (!gameState.equippedSkillsByClass) gameState.equippedSkillsByClass = {};
    ensurePresetSkillsLv2('assassin', preset.skills);
    gameState.equippedSkillsByClass.assassin = [...preset.skills];
    if (!gameState.classMechanic) gameState.classMechanic = {};
    gameState.classMechanic.assassin = { ...(gameState.classMechanic.assassin || {}), ...preset.venom };
    if (!gameState.activeKeystone) gameState.activeKeystone = {};
    gameState.activeKeystone.assassin = preset.keystone;
    refreshStatsAndUI();
    persistAll();
    ui.addLog(`🗡️ 已一鍵套用刺客流派【${preset.name}】（6 格配招＋雙極調毒＋關鍵被動）！`, 'victory');
  };
  document.querySelectorAll('.v241-preset-pill[data-assassin-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyAssassinD4Preset(btn.dataset.assassinPreset));
  });

  const applyPaladinD4Preset = (presetId) => {
    const preset = PALADIN_D4_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (gameState.classId !== 'paladin') {
      ui.addLog('ℹ️ 此一鍵流派預設專屬於【聖殿騎士】，請先切換職業為聖殿騎士。', 'system');
      return;
    }
    if (!gameState.equippedSkillsByClass) gameState.equippedSkillsByClass = {};
    ensurePresetSkillsLv2('paladin', preset.skills);
    gameState.equippedSkillsByClass.paladin = [...preset.skills];
    if (!gameState.classMechanic) gameState.classMechanic = {};
    gameState.classMechanic.paladin = { ...(gameState.classMechanic.paladin || {}), oath: preset.oath };
    if (!gameState.activeKeystone) gameState.activeKeystone = {};
    gameState.activeKeystone.paladin = preset.keystone;
    refreshStatsAndUI();
    persistAll();
    ui.addLog(`🛡️ 已一鍵套用聖殿騎士流派【${preset.name}】（6 格配招＋神聖誓約＋關鍵被動）！`, 'victory');
  };
  document.querySelectorAll('.v241-preset-pill[data-paladin-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyPaladinD4Preset(btn.dataset.paladinPreset));
  });

  const syncV241Strip = () => {
    const mageRow = document.getElementById('v241-mage-preset-row');
    const necroRow = document.getElementById('v251-necro-preset-row');
    const warriorRow = document.getElementById('v255-warrior-preset-row');
    const rangerRow = document.getElementById('v259-ranger-preset-row');
    const assassinRow = document.getElementById('v261-assassin-preset-row');
    const paladinRow = document.getElementById('v263-paladin-preset-row');
    const lbl = document.getElementById('v241-class-strip-label');
    if (!mageRow || !lbl) return;
    const cid = gameState?.classId;
    mageRow.style.display = cid === 'mage' ? 'flex' : 'none';
    if (necroRow) necroRow.style.display = cid === 'necro' ? 'flex' : 'none';
    if (warriorRow) warriorRow.style.display = cid === 'warrior' ? 'flex' : 'none';
    if (rangerRow) rangerRow.style.display = cid === 'ranger' ? 'flex' : 'none';
    if (assassinRow) assassinRow.style.display = cid === 'assassin' ? 'flex' : 'none';
    if (paladinRow) paladinRow.style.display = cid === 'paladin' ? 'flex' : 'none';
    lbl.style.display = (cid === 'mage' || cid === 'necro' || cid === 'warrior' || cid === 'ranger' || cid === 'assassin' || cid === 'paladin') ? 'none' : 'inline-flex';
  };
  setInterval(syncV241Strip, 600);
  syncV241Strip();
}

// 集中啟動 UI 增強模組（含 HUD 改版、大廳清晰度、登入介面、背包修復、戰鬥防卡死、白底清理）
initUiBootstrap(DashboardUI);
initAllDraggableModals();


// v306: 自動將左上角英雄頭像指向全新暗黑史詩頭像 (v306)
(function initV306AvatarSync() {
  const img = document.getElementById('hud-hero-avatar');
  if (!img) return;
  const rewrite = () => {
    const cur = img.getAttribute('src') || '';
    const m = cur.match(/assets\/heroes\/(warrior|ranger|mage|paladin|necro|assassin)\.png/);
    if (m) {
      const target = `./assets/ui/avatar_class_${m[1]}_v306.webp?v=306`;
      if (cur !== target) img.setAttribute('src', target);
    }
  };
  rewrite();
  new MutationObserver(rewrite).observe(img, { attributes: true, attributeFilter: ['src'] });
})();
