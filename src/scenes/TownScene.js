import { getHeroAtlasInfo, isAtlasTextureReady, safeQueueAtlas, waitAtlasReady } from '../combat/HeroAnimRouter.js?v=400';
import { playDir12Walk, playDir12Idle, dir12Cid } from '../combat/HeroDir12.js?v=400';
import { CameraZoomHelper } from './CameraZoomHelper.js?v=400';
import { TOWN_CH1 } from '../data/towns/ch1.js?v=400';
import { LivingNpcEngine } from '../town/LivingNpcEngine.js?v=400';
import { npcGaitStep } from '../town/npcGait.js?v=400';
import { registerDirAnims, applyNpcAnim, dirAtlasKey } from '../town/npcDirAnim.js?v=400';
import { NPC_DIR_ATLAS_CHAPTERS, NPC_DIR_ATLAS_VERSION } from '../town/npcDirConfig.js?v=400';
import { TownMultiplayerSync } from '../net/TownMultiplayerSync.js?v=400';
import { TOWN_CH2 } from '../data/towns/ch2.js?v=400';
import { TOWN_CH3 } from '../data/towns/ch3.js?v=400';
import { TOWN_CH4 } from '../data/towns/ch4.js?v=400';
import { TOWN_CH5 } from '../data/towns/ch5.js?v=400';
import { TOWN_CH6 } from '../data/towns/ch6.js?v=400';
import { TOWN_CH7 } from '../data/towns/ch7.js?v=400';
import { TOWN_CH8 } from '../data/towns/ch8.js?v=400';
import { TOWN_CH9 } from '../data/towns/ch9.js?v=400';
import { TOWN_CH10 } from '../data/towns/ch10.js?v=400';
import { TOWN_PLAZA } from '../data/towns/plaza.js?v=400';
import { TileGround } from '../town/TileGround.js?v=400';
import { SelfMarker } from '../town/SelfMarker.js?v=400';
import { GuideBeacon } from '../town/GuideBeacon.js?v=400';
import { formatNum } from '../logic/statCalc.js?v=400';
import { buildNavGrid, findPath, nearestReachable, nearestWalkable, segmentClear } from '../logic/townNav.js?v=400';
import { TOWN_LAYOUTS } from '../data/towns/layoutIndex.js?v=400';
import { adaptTownData, buildLayoutWorld } from '../town/layoutMode.js?v=400';
import { buildCollision, validateLayout } from '../logic/townLayout.js?v=400';
import { TownDebug } from '../town/TownDebug.js?v=400';
import { PET_CATALOG, getPetDef, getPetRarityMeta } from '../data/pets.js?v=400';

const TOWN_REGISTRY = {
  0: TOWN_CH1,
  1: TOWN_CH2,
  2: TOWN_CH3,
  3: TOWN_CH4,
  4: TOWN_CH5,
  5: TOWN_CH6,
  6: TOWN_CH7,
  7: TOWN_CH8,
  8: TOWN_CH9,
  9: TOWN_CH10,
  10: TOWN_PLAZA,   // 王都廣場（登入落點）
};

export class TownScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TownScene' });
    this.callbacks = null;
    this.townData = TOWN_CH1;
    this.hero = null;
    this.heroShadow = null;
    this.heroCastShadow = null;
    this.heroDir = 'down';
    this.heroIsMoving = false;
    this.heroStopAt = 0;
    this.heroStepDustAt = 0;
    this.heroAttackAnimUntil = 0;
    this.moveTarget = null;
    this.obstacles = [];
    this.rectObstacles = [];
    this.interactables = [];
    this.patrolActors = [];
    this.roamNpcs = [];
    this.livingNpcs = null;
    this.mpSync = null;
    this.hoverRing = null;
    this.speechBubble = null;
    this._portraitCache = new Map();
    this.nearestTarget = null;
    this.promptBox = null;
    this.dummySprite = null;
    this.beaconGlow = null;
    this.loadedAtlasKey = null;
  }

  init(data) {
    if (data?.callbacks) this.callbacks = data.callbacks;
    const chIdx = data?.chapterIdx ?? 0;
    this.townData = TOWN_REGISTRY[chIdx] || TOWN_CH1;
    this._baseTownData = this.townData;
    // V344：有版面資料的章節走「融合主圖＋建築模組」新版主城。V350：舊版主城美術與退路已刪除，十章都只走版面模式
    this._layoutInfo = TOWN_LAYOUTS[chIdx] || null;
    this._layoutRetried = !!data?.layoutRetried;
    this.hero = null; // 場景重啟時舊英雄已被銷毀，避免 create 提早結束後 update 去碰已銷毀的物件
    this.heroShadow = null;
    this.heroCastShadow = null;
    this._layoutMode = false;
    this.layout = null; this.layoutCol = null; this.layoutDepth = null; this.layoutBuildings = [];
    this._bldClick = null;
    this._tileGround?.destroy(); this._tileGround = null;
    this.selfMarker?.destroy(); this.selfMarker = null;
    this._guideBeacon?.destroy(); this._guideBeacon = null;
  }

  _initLayoutMode() {
    const li = this._layoutInfo;
    try {
      const L = this.cache.json.get(`town_layout_json_ch${li.chapter}`);
      if (!L || validateLayout(L).length || !this.textures.exists(`town_layout_ch${li.chapter}`)) return false;
      this.layout = L;
      this.layoutCol = buildCollision(L);
      this.townData = adaptTownData(this._baseTownData, L, li.ground);
      this._layoutMode = true;
      return true;
    } catch (e) {
      console.warn('[TownScene] 主城版面初始化失敗', e);
      return false;
    }
  }

  preload() {
    window.__petTexQueued = window.__petTexQueued || new Set();
    PET_CATALOG.forEach((p) => {
      const k = `pet_${p.id}`;
      if (!this.textures.exists(k) && !window.__petTexQueued.has(k)) {
        window.__petTexQueued.add(k);
        this.load.image(k, `./assets/pets/${p.id}.png?v=90`);
      }
    });
    const td = this.townData;
    const cid = (this.callbacks?.getState?.()?.classId || window.__IDLE_ARPG_BRIDGE__?.getState?.()?.classId || 'warrior');
    const hInfo = getHeroAtlasInfo(cid);
    safeQueueAtlas(this, hInfo.baseKey, hInfo.basePng, hInfo.baseJson);
    if (!this.textures.exists('town_waypoint_circle')) {
      this.load.image('town_waypoint_circle', './assets/ui/town_waypoint_circle.png?v=227');
    }
    if (this._layoutInfo) {
      const li = this._layoutInfo;
      if (!this.cache.json.exists(`town_layout_json_ch${li.chapter}`)) this.load.json(`town_layout_json_ch${li.chapter}`, li.layout);
      if (!this.textures.exists(`town_layout_ch${li.chapter}`)) this.load.image(`town_layout_ch${li.chapter}`, li.ground);
      if (li.tiles) TileGround.queueAround(this, li.tiles, td.spawn.x, td.spawn.y);   // 廣場：出生點附近的圖塊先載好
      for (const [id, url] of li.modules) {
        const k = `town_mod_ch${li.chapter}_${id}`;
        if (!this.textures.exists(k)) this.load.image(k, url);
      }
    }
    const chNum = (td.chapterIdx ?? 0) + 1;
    if (!td.noBuildingAtlas && !this.textures.exists(td.atlasKey)) {   // 廣場沒有舊式建築圖集
      this.load.atlas(td.atlasKey, td.atlasPng, td.atlasJson);
    }
    const npcAtlasKey = td.atlasKey.replace('town_atlas_', 'town_npc_atlas_');
    const npcPng = td.atlasPng.replace('atlas_town_', 'atlas_town_npc_');
    const npcJson = td.atlasJson.replace('atlas_town_', 'atlas_town_npc_');
    if (!this.textures.exists(npcAtlasKey)) {
      const npcVer = td.id === 'town_plaza' ? 'p2' : '66';   // 廣場的 NPC 圖集有改版（併入章節門守衛幀），換快取參數
      this.load.atlas(npcAtlasKey, `${npcPng}?v=${npcVer}`, `${npcJson}?v=${npcVer}`);
    }
    // v323: 方向走路圖（walk_side／front／back、idle_side／back）；只有清單內的章節才載入
    if (td.id === 'town_plaza') {
      if (!this.textures.exists(dirAtlasKey(npcAtlasKey))) {
        this.load.atlas(dirAtlasKey(npcAtlasKey), `./assets/towns/atlas_town_npc_dir_plaza.png?v=${NPC_DIR_ATLAS_VERSION}`, `./assets/towns/atlas_town_npc_dir_plaza.json?v=${NPC_DIR_ATLAS_VERSION}`);
      }
    } else if (NPC_DIR_ATLAS_CHAPTERS.includes(chNum) && !this.textures.exists(dirAtlasKey(npcAtlasKey))) {
      this.load.atlas(dirAtlasKey(npcAtlasKey), `./assets/towns/atlas_town_npc_dir_ch${chNum}.png?v=${NPC_DIR_ATLAS_VERSION}`, `./assets/towns/atlas_town_npc_dir_ch${chNum}.json?v=${NPC_DIR_ATLAS_VERSION}`);
    }
    this.load.off('progress');
    this.load.on('progress', (val) => {
      this.callbacks?.onTownLoadProgress?.(val);
    });
  }

  create() {
    if (this._layoutInfo && !this._initLayoutMode()) {
      // 版面資源沒載入成功：先重試一次（重新載入缺的檔），還是失敗就明確顯示錯誤（舊版主城已移除，沒有退路）
      if (!this._layoutRetried) {
        this.scene.restart({ chapterIdx: this._baseTownData.chapterIdx ?? 0, callbacks: this.callbacks, layoutRetried: true });
        return;
      }
      console.error('[TownScene] 主城版面載入失敗');
      this.add.text(this.scale.width / 2, this.scale.height / 2, '主城載入失敗，請重新整理頁面', { fontSize: '24px', color: '#fca5a5' }).setOrigin(0.5).setScrollFactor(0);
      this.callbacks?.onTownReady?.();
      return;
    }
    const td = this.townData;
    this.obstacles = [];
    this.rectObstacles = [];
    this.interactables = [];
    this._storyIcons = null; this._storyIconsDirty = true;
    this.patrolActors = [];
    this.roamNpcs = [];
    this._placedNpcPos = [];
    this.livingNpcs?.destroy();
    this.mpSync?.destroy();
    this.livingNpcs = new LivingNpcEngine(this);
    this.mpSync = new TownMultiplayerSync(this, td);
    this.events.once('shutdown', () => {
      this.livingNpcs?.destroy();
      this.mpSync?.destroy();
    });
    this.events.once('destroy', () => {
      this.livingNpcs?.destroy();
      this.mpSync?.destroy();
    });
    this.moveTarget = null;
    this.nearestTarget = null;

    const npcAtlasKey = td.atlasKey.replace('town_atlas_', 'town_npc_atlas_');
    this.npcAtlasKey = npcAtlasKey;
    this.registerNpcAnims(npcAtlasKey);
    this.registerHeroAnims((this.callbacks?.getState?.()?.classId || window.__IDLE_ARPG_BRIDGE__?.getState?.()?.classId || 'warrior'));
    this.physics?.world?.setBounds(0, 0, td.mapWidth, td.mapHeight);
    this.cameras.main.setBounds(0, 0, td.mapWidth, td.mapHeight);

        if (!this.textures.exists('fx_glow')) {
      const tex = this.textures.createCanvas('fx_glow', 64, 64);
      const ctx = tex.getContext();
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      tex.refresh();
    }
    // 1. 廣場大底圖
    this.add.image(td.mapWidth / 2, td.mapHeight / 2, td.bgKey)
      .setDisplaySize(td.mapWidth, td.mapHeight)
      .setDepth(0);
    if (this._layoutInfo?.tiles) {   // 廣場：低解析底圖墊底，清楚的圖塊依鏡頭範圍串流載入
      this._tileGround = new TileGround(this, this._layoutInfo.tiles);
      const killTiles = () => { this._tileGround?.destroy(); this._tileGround = null; };
      this.events.once('shutdown', killTiles);
      this.events.once('destroy', killTiles);
    }

    buildLayoutWorld(this, td);

    // 8. 巡邏衛兵與商販平民（支援靠近停步轉向與點擊/F 互動）
    for (const pt of td.patrols || []) {
      const wps = pt.waypoints || pt.points || [];
      if (!wps.length) continue;
      pt.waypoints = wps;
      if (!pt.scale) pt.scale = 0.62;
      const start = wps[0];
      const isGuard = pt.isGuard ?? pt.frame.includes('guard');
      const scaleRatio = pt.scale / 0.62;
      const shSx = 0.76 * scaleRatio;
      const shSy = 0.28 * scaleRatio;
      const startDepth = this.layoutDepth ? this.layoutDepth.depthFor(start.x, start.y) : start.y;
      const sh = this.add.image(start.x, start.y + 2, 'fx_glow')
        .setTint(0x000000).setScale(shSx, shSy).setAlpha(0.44).setDepth(Math.max(2, startDepth - 0.15));
      const hasNpcAnim = this.anims.exists(`${pt.frame}_idle`);
      const spr = (hasNpcAnim
        ? this.add.sprite(start.x, start.y, npcAtlasKey, `${pt.frame}_idle_0`)
        : this.add.image(start.x, start.y, td.atlasKey, pt.frame))
        .setOrigin(0.5, 0.92).setScale(pt.scale).setDepth(startDepth);
      if (hasNpcAnim) spr.play(`${pt.frame}_idle`);
      const plate = this.addNameplate(start.x, start.y - 108, `${isGuard ? '🛡️' : '💬'} ${pt.name}`, isGuard ? '#93c5fd' : '#bbf7d0');
      const interactObj = {
        id: `patrol_${pt.name}_${Math.random().toString(36).slice(2, 6)}`,
        x: start.x,
        y: start.y,
        radius: 125,
        title: `${isGuard ? '🛡️' : '💬'} ${pt.name}`,
        sub: isGuard ? '[F] 詢問首領情報・領取護衛祝福' : '[F] 與旅人交談・領取小補給',
        action: isGuard ? 'modal_patrol_guard' : 'modal_patrol_villager',
        data: { atlasKey: td.atlasKey, frame: pt.frame, name: pt.name, title: pt.title || (isGuard ? '城防巡邏衛兵' : '城鎮旅人'), greeting: pt.greeting || (isGuard ? '警戒中！隨時可以向我打聽本章節首領情報。' : '冒險者你好！這是我剛採集到的小心意。') },
      };
      this.interactables.push(interactObj);
      this.patrolActors.push({
        spr,
        frame: pt.frame,
        hasAnim: hasNpcAnim,
        dustAt: 0,
        shadow: sh,
        shSx,
        shSy,
        plate,
        interactObj,
        waypoints: pt.waypoints,
        wpIdx: 1 % pt.waypoints.length,
        speed: pt.speed,
      });
    }

    // 9. 建立玩家英雄角色（使用與 BattleScene 一致的 atlas_${cid} 與專屬幀前綴）
    const cid = (this.callbacks?.getState?.()?.classId || window.__IDLE_ARPG_BRIDGE__?.getState?.()?.classId || 'warrior');
    const framePrefix = this.getHeroFramePrefix(cid);
    const atlasKey = getHeroAtlasInfo(cid).baseKey;
    const initFrame = `${framePrefix}_down_walk_0`;

    this.petShadow = this.add.image(td.spawn.x - 52, td.spawn.y + 28, 'fx_glow').setTint(0x000000).setScale(0.65, 0.26).setAlpha(0.42).setDepth(2);
    this.petAura = this.add.image(td.spawn.x - 52, td.spawn.y - 14, 'fx_glow').setTint(0xf97316).setScale(0.95).setAlpha(0.32).setBlendMode(Phaser.BlendModes.ADD).setDepth(td.spawn.y - 1);
    this.petBuddy = this.add.image(td.spawn.x - 52, td.spawn.y - 18, this.textures.exists('pet_pet_c1') ? 'pet_pet_c1' : 'fx_glow').setScale(0.46).setOrigin(0.5).setDepth(td.spawn.y);
    this.petLabel = this.add.text(td.spawn.x - 52, td.spawn.y - 46, '', { fontSize: '13px', color: '#fde68a', fontFamily: 'Noto Sans TC, sans-serif', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(td.spawn.y + 3);
    this._lastTownPetId = null;
    this._petTrailAt = 0;
    const spawnDepth = this.layoutDepth
      ? this.layoutDepth.depthFor(td.spawn.x, td.spawn.y + (this.layoutCol?.hero?.footOff ?? 24))
      : td.spawn.y;
    this.heroShadow = this.add.image(td.spawn.x, td.spawn.y + 30, 'fx_glow')
      .setTint(0x000000).setScale(0.92, 0.34).setAlpha(0.54).setDepth(Math.max(3, spawnDepth - 0.45));
    // v312-2: 防呆檢查 WebGL 貼圖就緒，避免切換職業競態導致 glTexture=null 黑屏崩潰
    const heroTexReady = isAtlasTextureReady(this, atlasKey, initFrame);
    this.heroCastShadow = (heroTexReady
      ? this.add.image(td.spawn.x - 10, td.spawn.y + 24, atlasKey, initFrame)
        .setTint(0x000000).setScale(0.56, 0.24).setAlpha(0.26).setVisible(true)
      : this.add.image(td.spawn.x - 10, td.spawn.y + 24, 'fx_glow')
        .setTint(0x000000).setScale(0.56, 0.24).setAlpha(0.26).setVisible(false))
      .setDepth(Math.max(3.1, spawnDepth - 0.15));
    const killHeroShadows = () => {
      if (this.heroCastShadow) { try { this.heroCastShadow.destroy(); } catch { /* ignore */ } this.heroCastShadow = null; }
      if (this.heroShadow) { try { this.heroShadow.destroy(); } catch { /* ignore */ } this.heroShadow = null; }
    };
    this.events.once('shutdown', killHeroShadows);
    this.events.once('destroy', killHeroShadows);
    this.hero = (heroTexReady
      ? this.add.sprite(td.spawn.x, td.spawn.y, atlasKey, initFrame).setScale(0.56)
      : this.add.sprite(td.spawn.x, td.spawn.y, 'fx_glow').setScale(0.56).setAlpha(0.01))
      .setDepth(spawnDepth);
    const initIdleKey = `${this.getHeroPrefix(cid)}_down_idle`;
    if (heroTexReady && this.anims.exists(initIdleKey)) {
      this.hero.play(initIdleKey, true);
    } else if (!heroTexReady) {
      const hInfoNow = getHeroAtlasInfo(cid);
      const applyHeroReady = () => {
        if (!this.hero?.active || !isAtlasTextureReady(this, atlasKey, initFrame)) return;
        this.registerHeroAnims(cid);
        this.hero.setTexture(atlasKey, initFrame).setAlpha(1);
        const ik = `${this.getHeroPrefix(cid)}_down_idle`;
        if (this.anims.exists(ik)) this.hero.play(ik, true);
        this._syncHeroShadows();
      };
      if (safeQueueAtlas(this, atlasKey, hInfoNow.basePng, hInfoNow.baseJson)) {
        this.load.once('complete', () => waitAtlasReady(this, atlasKey, applyHeroReady));
        this.load.start();
      } else {
        waitAtlasReady(this, atlasKey, applyHeroReady);
      }
    }
    const initNick = (this.callbacks?.getState?.()?.nickname || window.__IDLE_ARPG_BRIDGE__?.getState?.()?.nickname || '冒險者').trim();
    this.heroNameText = this.add.text(td.spawn.x, td.spawn.y - 54, initNick, {
      fontSize: '15px',
      fontFamily: 'Noto Sans TC, sans-serif',
      fontStyle: 'bold',
      color: '#fff3a3',
      stroke: '#000000',
      strokeThickness: 6,
      shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 6, fill: true },
    }).setOrigin(0.5).setDepth(4800);

    this.selfMarker = new SelfMarker(this);   // 人多時找自己：頭上星星＋腳下白金光環（可在社交列 ⭐ 關閉）
    const killMarker = () => { this.selfMarker?.destroy(); this.selfMarker = null; };
    this.events.once('shutdown', killMarker);
    this.events.once('destroy', killMarker);
    // V360：新手引導／下一步的「自動巡路」光圈與路線
    this._guideBeacon = new GuideBeacon(this);
    const killGuide = () => { this._guideBeacon?.destroy(); this._guideBeacon = null; };
    this.events.once('shutdown', killGuide);
    this.events.once('destroy', killGuide);
    this.mpSync?.start();
    this.cameras.main.startFollow(this.hero, true, 0.14, 0.14);
    // v278: 全場景通用滑鼠滾輪縮放引擎（0.55x 全景俯瞰 ↔ 1.45x 近距細看，按 [0] 重置）
    this.cameraZoom = new CameraZoomHelper(this, { minZoom: td.minZoom ?? 0.55, maxZoom: 1.45, defaultZoom: 0.88, step: 0.09, mapWidth: td.mapWidth, mapHeight: td.mapHeight });

    // 9.5 地面選取光環與 NPC 隨機閒聊氣泡
    this.hoverRing = this.add.image(0, 0, 'fx_glow')
      .setTint(td.ambientColor || 0xfbbf24).setScale(1.15, 0.45).setAlpha(0.55).setDepth(3).setVisible(false);
    this.speechBubble = this.add.text(0, 0, '', {
      fontFamily: 'Noto Sans TC, sans-serif',
      fontSize: '15px',
      color: '#f8fafc',
      backgroundColor: 'rgba(15, 23, 42, 0.92)',
      padding: { x: 11, y: 6 },
    }).setOrigin(0.5, 1).setDepth(5200).setVisible(false);

    this.time.addEvent({
      delay: 4200,
      loop: true,
      callback: () => {
        if (!this.scene.isActive('TownScene') || !this.roamNpcs.length || !this.speechBubble) return;
        const pick = this.roamNpcs[Math.floor(Math.random() * this.roamNpcs.length)];
        const lines = [
          '今天天氣真不錯，適合出城打寶！',
          '剛進了一批好貨，隨時來看看。',
          '記得先點燃城裡的地標祝福再出發！',
          '聽說深處的首領最近特別躁動…',
          '酒館的大餐能讓人精神百倍！',
        ];
        const txt = lines[Math.floor(Math.random() * lines.length)];
        this.speechBubble.setText(`💬 ${txt}`).setPosition(pick.spr.x, pick.spr.y - 108).setVisible(true);
        this.time.delayedCall(2400, () => {
          if (this.speechBubble) this.speechBubble.setVisible(false);
        });
      },
    });

    // 10. 頭頂互動提示條（跟隨玩家附近目標）
    this.promptBox = this.add.text(0, 0, '', {
      fontFamily: 'Noto Sans TC, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fef08a',
      backgroundColor: 'rgba(15, 23, 42, 0.88)',
      padding: { x: 10, y: 5 },
    }).setOrigin(0.5, 1).setDepth(5000).setVisible(false);

    // 11. 鍵盤與點擊尋路/互動
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      interact: Phaser.Input.Keyboard.KeyCodes.F,
    });

    this.input.on('pointerdown', (pointer) => {
      if (pointer.button !== 0) return;
      const wx = pointer.worldX;
      const wy = pointer.worldY;
      // 若點擊在某個可互動物件附近，設為目標並接近後自動觸發
      let clickedObj = null;
      let bestDist = 115;
      if (this._bldClick) {
        // V344：點在建築模組上（外觀輪廓內）→ 直接以該建築的互動點為目標
        clickedObj = this._bldClick;
        this._bldClick = null;
      } else {
        for (const obj of this.interactables) {
          const d = Phaser.Math.Distance.Between(wx, wy, obj.x, obj.y - 30);
          if (d < bestDist) {
            bestDist = d;
            clickedObj = obj;
          }
        }
      }
      const dest = clickedObj
        ? this._setMoveTarget(clickedObj.x, clickedObj.y + 38, clickedObj)
        : this._setMoveTarget(wx, wy, null);

      const ring = this.add.image(dest.x, dest.y, 'fx_glow')
        .setTint(clickedObj ? 0xfacc15 : (dest.clamped ? 0xf97316 : 0x38bdf8))
        .setScale(0.38).setAlpha(0.75).setDepth(4);
      this.tweens.add({
        targets: ring,
        scale: 0.72,
        alpha: 0,
        duration: 340,
        onComplete: () => ring.destroy(),
      });
    });

    // V344：所有物件就位後建立導航格（A* 尋路，取代直線硬走）
    this._buildNav();
    this._townDebug?.destroy();
    this._townDebug = new TownDebug(this);

    // 進城傳送光環與鏡頭柔順淡入
    this.cameras.main.fadeIn(420, 0, 0, 0);
    if (this.textures.exists('fx_glow')) {
      const ring = this.add.image(td.spawn.x, td.spawn.y + 18, 'fx_glow')
        .setTint(td.ambientColor || 0xfbbf24).setScale(1.6).setAlpha(0.75).setDepth(4900);
      this.tweens.add({
        targets: ring,
        scale: 0.2,
        alpha: 0,
        duration: 650,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }
    this.callbacks?.onTownLoadProgress?.(1);
    this.callbacks?.onTownReady?.();
    this.events.off('wake');
    this.events.on('wake', (sys, data) => {
      if (data?.callbacks) this.callbacks = data.callbacks;
      this.syncHeroAppearance();
      this.cameras.main.fadeIn(380, 0, 0, 0);
      this.callbacks?.onTownLoadProgress?.(1);
      this.callbacks?.onTownReady?.();
    });
  }

  getActionIcon(action) {
    if (action === 'drawer_upgrade') return '🔨';
    if (action === 'modal_alchemy') return '⚗️';
    if (action === 'drawer_bag') return '🎒';
    if (action === 'drawer_skills') return '⚔️';
    if (action === 'modal_bounty') return '📜';
    if (action === 'modal_market') return '🎲';
    if (action === 'drawer_rebirth') return '🌀';
    if (action === 'modal_portal') return '🚪';
    if (action === 'enter_chapter') return '🌀';
    if (action.startsWith('gimmick_')) return '✨';
    return '🎁';
  }

  resolveSafeNpcPos(nx, ny) {
    const x = Number.isFinite(nx) ? nx : (this.townData?.spawn?.x || 2048);
    const y = Number.isFinite(ny) ? ny : (this.townData?.spawn?.y || 1440);
    // NPC 站位由版面資料決定，不再用貼圖碰撞盒推開
    if (!this._placedNpcPos) this._placedNpcPos = [];
    this._placedNpcPos.push({ x, y });
    return { x, y };
  }

  placeNpc(atlasKey, npc, facilityName, action, actionLabel, parentObj) {
    let rawX = npc.x;
    let rawY = npc.y;
    if (parentObj && Number.isFinite(parentObj.x) && Number.isFinite(parentObj.y)) {
      const needAnchor = !Number.isFinite(rawX) || !Number.isFinite(rawY) || Math.hypot(rawX - parentObj.x, rawY - parentObj.y) > 260;
      if (needAnchor) {
        rawX = parentObj.x + (parentObj.doorOffset?.x ?? 0);
        rawY = parentObj.y + (parentObj.doorOffset?.y ?? 92);
      }
    }
    const safePos = this.resolveSafeNpcPos(rawX, rawY);
    npc = { ...npc, x: safePos.x, y: safePos.y };
    const npcScale = npc.scale || 0.62;
    const scaleRatio = npcScale / 0.62;
    const npcDepth = this.layoutDepth ? this.layoutDepth.depthFor(npc.x, npc.y) : npc.y;
    const sh = this.add.image(npc.x, npc.y + 2, 'fx_glow')
      .setTint(0x000000).setScale(0.76 * scaleRatio, 0.28 * scaleRatio).setAlpha(0.44).setDepth(Math.max(2, npcDepth - 0.15));
    const nAtlas = this.npcAtlasKey || atlasKey.replace('town_atlas_', 'town_npc_atlas_');
    const hasAnim = this.anims.exists(`${npc.frame}_idle`);
    const spr = (hasAnim
      ? this.add.sprite(npc.x, npc.y, nAtlas, `${npc.frame}_idle_0`)
      : this.add.image(npc.x, npc.y, atlasKey, npc.frame))
      .setOrigin(0.5, 0.92).setScale(npcScale).setDepth(npcDepth);
    if (hasAnim) {
      spr.play({ key: `${npc.frame}_idle`, startFrame: Math.floor(Math.random() * 4) });
    } else {
      this.tweens.add({
        targets: spr,
        scaleY: npcScale * 1.03,
        duration: 1300 + Math.random() * 400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    this.attachNpcFacilityFx(npc.x, npc.y, action, spr);
    const fullNpcLabel = `${npc.title}・${npc.name}`;
    const plate = this.addNameplate(npc.x, npc.y - 114, fullNpcLabel, '#7dd3fc', false);
    const iconStr = this.getActionIcon(action);
    const iconBaseY = npc.y - (fullNpcLabel.includes('・') ? 172 : 148);
    const icon = this.add.text(npc.x, iconBaseY, iconStr, {
      fontSize: '22px',
    }).setOrigin(0.5, 1).setDepth(4550);
    this.tweens.add({
      targets: icon,
      y: iconBaseY - 8,
      duration: 900 + Math.random() * 300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const interactObj = {
      id: `${action}_${npc.name}`,
      x: npc.x,
      y: npc.y,
      radius: 130,
      title: `${iconStr} ${npc.title}・${npc.name}`,
      sub: `[F] ${actionLabel}`,
      action,
      data: { ...(npc.actionData || {}), npc: this.townData?.id === 'town_plaza' ? { ...npc, frame: `${npc.frame}_idle_0` } : npc, facilityName, parentObj, atlasKey: this.townData?.id === 'town_plaza' ? this.npcAtlasKey : atlasKey, frame: this.townData?.id === 'town_plaza' ? `${npc.frame}_idle_0` : npc.frame },   // 廣場：視窗肖像取 NPC 圖集的待機第 0 幀
    };
    this.interactables.push(interactObj);
    if (!action.startsWith('gimmick_')) {
      this.livingNpcs?.registerNpc(spr, {
        frame: hasAnim ? npc.frame : null,
        name: npc.name,
        workStyle: npc.workStyle || 'idle',
        greeting: npc.greeting,
        shadow: sh,
        plate,
        icon,
        interactObj,
      });
    }
  }

  addNameplate(x, y, label, color = '#f8fafc', isBuilding = false) {
    const clean = label.includes('・') ? label.replace('・', '\n') : label;
    return this.add.text(x, y, clean, {
      fontFamily: 'Noto Sans TC, sans-serif',
      fontSize: isBuilding ? '22px' : '19px',
      fontStyle: 'bold',
      align: 'center',
      color,
      stroke: '#000000',
      strokeThickness: isBuilding ? 5 : 4.5,
      shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: isBuilding ? 5 : 4, fill: true },
    }).setOrigin(0.5, 1).setDepth(isBuilding ? 4520 : 4500);
  }

  getHeroPrefix(cid) {
    return cid === 'warrior' ? 'w'
      : cid === 'ranger' ? 'r'
      : cid === 'paladin' ? 'p'
      : cid === 'necro' ? 'n'
      : cid === 'assassin' ? 'a'
      : 'm';
  }

  getHeroFramePrefix(cid) {
    return cid === 'warrior' ? 'wf'
      : cid === 'ranger' ? 'rf'
      : cid === 'paladin' ? 'pf'
      : cid === 'necro' ? 'nf'
      : cid === 'assassin' ? 'af'
      : 'mf';
  }

  registerHeroAnims(cid) {
    const map = {
      warrior: { prefix: 'w', tex: 'wf', walkFps: 11, atkFps: 14 },
      ranger:  { prefix: 'r', tex: 'rf', walkFps: 12, atkFps: 15 },
      mage:    { prefix: 'm', tex: 'mf', walkFps: 11, atkFps: 14 },
      paladin: { prefix: 'p', tex: 'pf', walkFps: 11, atkFps: 14 },
      necro:   { prefix: 'n', tex: 'nf', walkFps: 11, atkFps: 14 },
      assassin:{ prefix: 'a', tex: 'af', walkFps: 13, atkFps: 16 },
    };
    const def = map[cid];
    const hInfo = getHeroAtlasInfo(cid);
    const atlasKey = hInfo.baseKey;
    if (!def || !this.textures.exists(atlasKey)) return;
    const tex = this.textures.get(atlasKey);
    const ensureAnim = (animKey, frames, frameRate, repeat) => {
      if (this.anims.exists(animKey)) {
        const cur = this.anims.get(animKey);
        const curTex = cur?.frames?.[0]?.textureKey;
        if (curTex === atlasKey) return;
        this.anims.remove(animKey);
      }
      this.anims.create({ key: animKey, frames, frameRate, repeat });
    };
    ['down', 'up', 'right'].forEach((d) => {
      if (tex.has(`${def.tex}_${d}_walk_7`)) {
        ensureAnim(
          `${def.prefix}_${d}_walk`,
          [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ key: atlasKey, frame: `${def.tex}_${d}_walk_${i}` })),
          def.walkFps,
          -1,
        );
      }
      if (tex.has(`${def.tex}_${d}_idle_0`)) {
        ensureAnim(
          `${def.prefix}_${d}_idle`,
          [0, 1, 2, 3].map((i) => ({ key: atlasKey, frame: `${def.tex}_${d}_idle_${i}` })),
          5,
          -1,
        );
      }
      const atkName = tex.has(`${def.tex}_${d}_atk1_0`) ? 'atk1' : (tex.has(`${def.tex}_${d}_atk_0`) ? 'atk' : null);
      if (atkName) {
        ensureAnim(
          `${def.prefix}_${d}_atk`,
          [0, 1, 2, 3].map((i) => ({ key: atlasKey, frame: `${def.tex}_${d}_${atkName}_${i}` })),
          def.atkFps,
          0,
        );
      }
    });
  }

  getWaypointList() {
    const td = this.townData;
    const list = [];
    for (const lm of td?.landmarks || []) {
      list.push({ label: `🔥 ${lm.name}`, x: lm.x, y: lm.y + 56 });
    }
    for (const f of td?.facilities || []) {
      if (f.npc) {
        const icon = this.getActionIcon(f.action);
        list.push({ label: `${icon} ${f.name || f.npc.title}`, x: f.npc.x, y: f.npc.y + 44 });
      }
    }
    for (const npc of td?.extraNpcs || []) {
      list.push({ label: `🎁 ${npc.title || npc.name}`, x: npc.x, y: npc.y + 44 });
    }
    for (const b of td?.neighborhood || []) {
      if (b.action === 'modal_tavern' || b.action === 'modal_tower') {
        list.push({ label: `${b.action === 'modal_tavern' ? '🍺' : '🔭'} ${b.name}`, x: b.x, y: b.y + 62 });
      }
    }
    for (const g of td?.gates || []) {
      list.push({ label: `🌀 ${g.label}`, x: g.x, y: g.y + 44 });
    }
    if (td?.trainingDummy) {
      list.push({ label: `🎯 ${td.trainingDummy.name}`, x: td.trainingDummy.x, y: td.trainingDummy.y + 50 });
    }
    return list;
  }

  _syncHeroShadows() {
    if (!this.hero?.active) return;
    const heroDepth = this.hero.depth ?? (this.layoutDepth
      ? this.layoutDepth.depthFor(this.hero.x, this.hero.y + (this.layoutCol?.hero?.footOff ?? 24))
      : this.hero.y);
    if (this.heroShadow?.active) {
      this.heroShadow
        .setPosition(this.hero.x, this.hero.y + 30)
        .setDepth(Math.max(3, heroDepth - 0.45));
    }
    if (this.heroCastShadow?.active) {
      const texKey = this.hero.texture?.key;
      const frameName = this.hero.frame?.name;
      const ready = !!texKey && texKey !== 'fx_glow' && this.hero.alpha > 0.05 && isAtlasTextureReady(this, texKey, frameName);
      if (ready) {
        if (this.heroCastShadow.texture?.key !== texKey || this.heroCastShadow.frame?.name !== frameName) {
          this.heroCastShadow.setTexture(texKey, frameName);
        }
        const sx = Math.abs(this.hero.scaleX || 0.56);
        this.heroCastShadow
          .setPosition(this.hero.x - 10, this.hero.y + 24)
          .setScale(sx, 0.24)
          .setFlipX(!!this.hero.flipX)
          .setTint(0x000000)
          .setAlpha(0.26)
          .setDepth(Math.max(3.1, heroDepth - 0.15))
          .setVisible(true);
      } else {
        this.heroCastShadow.setVisible(false);
      }
    }
  }

  teleportHeroTo(tx, ty) {
    if (!this.hero) return;
    const ring = this.add.image(this.hero.x, this.hero.y, 'fx_glow')
      .setTint(0x38bdf8).setScale(1.6).setAlpha(0.85).setDepth(4800);
    this.tweens.add({ targets: ring, scale: 0.2, alpha: 0, duration: 240, onComplete: () => ring.destroy() });

    this.hero.setPosition(tx, ty);
    this.moveTarget = null;
    const heroDepth = this.layoutDepth
      ? this.layoutDepth.depthFor(tx, ty + (this.layoutCol?.hero?.footOff ?? 24))
      : ty;
    this.hero.setDepth(heroDepth);
    this._syncHeroShadows();

    const destRing = this.add.image(tx, ty, 'fx_glow')
      .setTint(0x38bdf8).setScale(0.3).setAlpha(0.95).setDepth(4800);
    this.tweens.add({ targets: destRing, scale: 2.0, alpha: 0, duration: 360, onComplete: () => destRing.destroy() });
  }

  syncHeroAppearance() {
    if (!this.hero) return;
    const cid = (this.callbacks?.getState?.()?.classId || window.__IDLE_ARPG_BRIDGE__?.getState?.()?.classId || 'warrior');
    const hInfo = getHeroAtlasInfo(cid);
    const atlasKey = hInfo.baseKey;
    const fp = this.getHeroFramePrefix(cid);
    const prefix = this.getHeroPrefix(cid);
    this.registerHeroAnims(cid);
    const dir = this.heroDir === 'left' ? 'right' : (this.heroDir || 'down');
    if (this.hero.texture.key !== atlasKey) {
      const targetFrame = `${fp}_${dir}_idle_0`;
      if (isAtlasTextureReady(this, atlasKey, targetFrame)) {
        this.hero.setTexture(atlasKey, targetFrame).setAlpha(1);
        if (this.anims.exists(`${prefix}_${dir}_idle`)) this.hero.play(`${prefix}_${dir}_idle`, true);
        this._syncHeroShadows();
      } else if (this.load) {
        if (this.heroCastShadow?.active) this.heroCastShadow.setVisible(false);
        const applyTex = () => {
          this.registerHeroAnims(cid);
          if (this.hero?.active && isAtlasTextureReady(this, atlasKey, targetFrame)) {
            this.hero.setTexture(atlasKey, targetFrame).setAlpha(1);
            if (this.anims.exists(`${prefix}_${dir}_idle`)) this.hero.play(`${prefix}_${dir}_idle`, true);
            this._syncHeroShadows();
          }
        };
        if (safeQueueAtlas(this, atlasKey, hInfo.basePng, hInfo.baseJson)) {
          this.load.once('complete', () => waitAtlasReady(this, atlasKey, applyTex));
          this.load.start();
        } else {
          waitAtlasReady(this, atlasKey, applyTex);
        }
      }
    } else {
      this._syncHeroShadows();
    }
  }

  // ===== V360：引導用自動巡路 =====
  /** 這個場景裡「功能是 fn」的設施／NPC（離英雄最近的一個；上鎖的章節門不算） */
  guideFind(fn) {
    if (!this.hero || !this.interactables) return null;
    const test = typeof fn === 'function' ? fn : (o) => o.action === fn;     // V363：主線巡路用條件函式找 NPC
    let best = null, bd = Infinity;
    for (const o of this.interactables) {
      if (!test(o) || o.locked) continue;
      const d = Math.hypot(o.x - this.hero.x, o.y - this.hero.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  /** 在目標上畫光圈與路線（不移動英雄）。fn＝設施功能；回傳是否找到 */
  guideShow(fn, label = '') {
    const o = this.guideFind(fn);
    if (!o) { this._guideBeacon?.clear(); return false; }
    this._guideBeacon?.setTarget(o, label || o.title);
    return true;
  }

  guideClear() { this._guideBeacon?.clear(); }

  /** 自動巡路：英雄沿 A* 路線走到設施門口並自動開啟（與滑鼠點設施相同） */
  guideWalkTo(fn) {
    const o = this.guideFind(fn);
    if (!o || !this.hero) return false;
    this._setMoveTarget(o.x, o.y + 38, o);
    const ring = this.add.image(o.x, o.y + 34, 'fx_glow').setTint(0xfacc15).setScale(0.45).setAlpha(0.9).setDepth(4200);
    this.tweens.add({ targets: ring, scale: 1.1, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
    return true;
  }

  navigateToWorldPoint(wx, wy) {
    if (!this.hero || !this.townData) return;
    let clickedObj = null;
    let bestDist = 140;
    for (const obj of this.interactables || []) {
      const d = Phaser.Math.Distance.Between(wx, wy, obj.x, obj.y);
      if (d < bestDist) { bestDist = d; clickedObj = obj; }
    }
    const dest = clickedObj
      ? this._setMoveTarget(clickedObj.x, clickedObj.y + 38, clickedObj)
      : this._setMoveTarget(wx, wy, null);
    const ring = this.add.image(dest.x, dest.y, 'fx_glow')
      .setTint(clickedObj ? 0xfacc15 : 0x38bdf8)
      .setScale(0.45).setAlpha(0.85).setDepth(4200);
    this.tweens.add({ targets: ring, scale: 0.95, alpha: 0, duration: 400, onComplete: () => ring.destroy() });
  }
  _isWalkable(x, y, footOff = 20) {
    return this.layoutCol.terrainOk(x, y + (footOff === 0 ? 0 : this.layoutCol.hero.footOff));
  }

  _isBlockedByObstacle(x, y, pad = 22) {
    return this.layoutCol.obstacleHit(x, y + this.layoutCol.hero.footOff);
  }

  _pushOutOfObstacles(x, y, pad = 22) {
    const col = this.layoutCol;
    const q = col.pushOut(x, y + col.hero.footOff, Math.min(pad, col.hero.radius));
    return { x: q.x, y: q.y - col.hero.footOff, pushed: q.pushed };
  }

  // V344：英雄站位是否合法（移動、導航格、尋路共用同一個判斷，避免「路線說可以、移動卻卡住」）
  _heroCanStand(x, y) {
    const td = this.townData;
    if (x < 140 || x > td.mapWidth - 140 || y < 180 || y > td.mapHeight - 140) return false;
    const walkOk = !(td.walkableZones && td.walkableZones.length > 0) || this._isWalkable(x, y, 20);
    return walkOk && !this._isBlockedByObstacle(x, y, 22);
  }

  _buildNav() {
    const td = this.townData;
    try {
      this.nav = buildNavGrid(td.mapWidth, td.mapHeight, 16, (x, y) => this._heroCanStand(x, y), { conservative: true });
    } catch (e) {
      this.nav = null; // 失敗時退回舊的直線移動，不影響進城
    }
  }

  /**
   * 設定移動目標並規劃路徑。回傳實際終點 { x, y, clamped }。
   * 終點站不住會吸附到最近可站處；走不到（不同連通區）會改走到離目標最近、可到達的點。
   */
  _setMoveTarget(x, y, triggerObj = null, extra = {}) {
    let dest = { x, y, clamped: false };
    let path = null;
    if (this.nav && this.hero) {
      let res = findPath(this.nav, this.hero.x, this.hero.y, x, y);
      if (!res.ok) {
        const alt = nearestReachable(this.nav, this.hero.x, this.hero.y, x, y);
        if (alt) res = findPath(this.nav, this.hero.x, this.hero.y, alt.x, alt.y);
      }
      if (res.ok) {
        path = res.points;
        dest = { x: res.dest.x, y: res.dest.y, clamped: Math.hypot(res.dest.x - x, res.dest.y - y) > 8 };
      }
    }
    if (!path) {
      const c = this._clampToWalkable(x, y, 20);
      dest = { x: c.x, y: c.y, clamped: c.clamped };
    }
    this.moveTarget = { x: dest.x, y: dest.y, triggerObj, path, replans: 0, ...extra };
    return dest;
  }

  _clampToWalkable(x, y, footOff = 20) {
    let rx = x, ry = y, clamped = false;
    if (!this._isWalkable(rx, ry, footOff)) {
      // 沿著英雄目前站位往點擊點做二分逼近，精準停在河岸／橋邊／牆邊不穿水
      const hx = this.hero?.x ?? this.townData?.spawn?.x ?? rx;
      const hy = this.hero?.y ?? this.townData?.spawn?.y ?? ry;
      let lo = 0, hi = 1;
      for (let step = 0; step < 10; step++) {
        const mid = (lo + hi) * 0.5;
        const tx = hx + (rx - hx) * mid;
        const ty = hy + (ry - hy) * mid;
        if (this._isWalkable(tx, ty, footOff)) lo = mid;
        else hi = mid;
      }
      rx = hx + (rx - hx) * lo;
      ry = hy + (ry - hy) * lo;
      clamped = true;
    }
    const out = this._pushOutOfObstacles(rx, ry, 22);
    return { x: out.x, y: out.y, clamped: clamped || out.pushed };
  }

  update(time, delta) {
    this._syncStoryIcons();
    if (!this.hero) return;
    const dt = Math.min(0.05, delta / 1000);
    this.cameraZoom?.update(delta);
    this._tileGround?.update(time);
    const td = this.townData;

    // 鍵盤移動優先
    let kx = 0;
    let ky = 0;
    if (this.cursors.left.isDown || this.wasd.left.isDown) kx -= 1;
    if (this.cursors.right.isDown || this.wasd.right.isDown) kx += 1;
    if (this.cursors.up.isDown || this.wasd.up.isDown) ky -= 1;
    if (this.cursors.down.isDown || this.wasd.down.isDown) ky += 1;

    let vx = 0;
    let vy = 0;
    const moveSpeed = td.moveSpeed ?? 320;

    if (kx !== 0 || ky !== 0) {
      this.moveTarget = null;
      const len = Math.hypot(kx, ky);
      vx = (kx / len) * moveSpeed;
      vy = (ky / len) * moveSpeed;
    } else if (this.moveTarget) {
      const mt = this.moveTarget;
      const fdx = mt.x - this.hero.x;
      const fdy = mt.y - this.hero.y;
      const finalDist = Math.hypot(fdx, fdy);
      if (finalDist <= 22) {
        const trig = mt.triggerObj;
        this.moveTarget = null;
        if (trig) this.executeInteraction(trig);
        if (!this.hero || !this.sys?.isActive?.()) return;   // 互動可能已切換場景（章節門、出城）；hero 已被清掉就不要繼續這一幀
      } else {
        // V344：沿 A* 路點前進；到了路點就換下一個
        let tx = mt.x, ty = mt.y;
        if (mt.path && mt.path.length) {
          // 靠近路點就換下一個；但提前轉向前要確認「從目前位置直線走向下一個路點」不會被擋，
          // 否則會在牆角被卡住（離路點 16px 內但下一段起點在碰撞範圍旁邊）。真的走到 4px 內才無條件換。
          while (mt.path.length > 1) {
            const d0 = Math.hypot(mt.path[0].x - this.hero.x, mt.path[0].y - this.hero.y);
            if (d0 < 4 || (d0 < 16 && (!this.nav || segmentClear(this.nav, this.hero.x, this.hero.y, mt.path[1].x, mt.path[1].y)))) mt.path.shift();
            else break;
          }
          tx = mt.path[0].x; ty = mt.path[0].y;
        }
        const dx = tx - this.hero.x;
        const dy = ty - this.hero.y;
        const dist = Math.hypot(dx, dy) || 1;
        // 中途路點：這一步最多走到路點為止（幀間隔大／低幀率時，一步可能比 4px 的到點判定還長，會在路點兩側來回衝過頭而卡住）
        const sp = (mt.path && mt.path.length > 1) ? Math.min(moveSpeed, dist / Math.max(dt, 0.001)) : moveSpeed;
        vx = (dx / dist) * sp;
        vy = (dy / dist) * sp;
      }
    }

    const prevX = this.hero.x;
    const prevY = this.hero.y;
    let nx = Phaser.Math.Clamp(prevX + vx * dt, 140, td.mapWidth - 140);
    let ny = Phaser.Math.Clamp(prevY + vy * dt, 180, td.mapHeight - 140);
    const canStand = (tx, ty) => {
      const walkOk = !(td.walkableZones && td.walkableZones.length > 0) || this._isWalkable(tx, ty, 20);
      return walkOk && !this._isBlockedByObstacle(tx, ty, 22);
    };
    // 注意：_heroCanStand 多了地圖邊界檢查，這裡維持原本判斷（邊界由後面的 Clamp 處理）
    if (!canStand(nx, ny)) {
      if (canStand(nx, prevY)) {
        ny = prevY;
      } else if (canStand(prevX, ny)) {
        nx = prevX;
      } else {
        nx = prevX;
        ny = prevY;
        if (this.moveTarget && Math.hypot(vx, vy) > 10) {
          const mt = this.moveTarget;
          if (this.nav && (mt.replans || 0) < 2) {
            // V344：被擋住就重新規劃一次路徑（最多 2 次），仍不行才放棄
            const triggerObj = mt.triggerObj, fx = mt.x, fy = mt.y, rp = (mt.replans || 0) + 1;
            this._setMoveTarget(fx, fy, triggerObj);
            if (this.moveTarget) this.moveTarget.replans = rp;
          } else {
            this.moveTarget = null;
          }
        }
      }
    }
    const safePos = this._pushOutOfObstacles(nx, ny, 22);
    this.hero.x = Phaser.Math.Clamp(safePos.x, 140, td.mapWidth - 140);
    this.hero.y = Phaser.Math.Clamp(safePos.y, 180, td.mapHeight - 140);

    // V344 保險：有在走（有速度）卻幾乎沒位移＝卡住。累積超過 0.5 秒就重新規劃，連續 3 次仍無效才放棄。
    if (this.moveTarget && Math.hypot(vx, vy) > 10) {
      const moved = Math.hypot(this.hero.x - prevX, this.hero.y - prevY);
      const mt = this.moveTarget;
      if (moved < Math.hypot(vx, vy) * dt * 0.2) {
        mt.stuckT = (mt.stuckT || 0) + dt;
        if (mt.stuckT > 0.5) {
          const triggerObj = mt.triggerObj, fx = mt.x, fy = mt.y, rp = (mt.replans || 0) + 1;
          if (rp > 3 || !this.nav) { this.moveTarget = null; } else { this._setMoveTarget(fx, fy, triggerObj); if (this.moveTarget) this.moveTarget.replans = rp; }
        }
      } else mt.stuckT = 0;
    }

    this.hero.setDepth(this.layoutDepth.depthFor(this.hero.x, this.hero.y + this.layoutCol.hero.footOff));
    if (this.heroNameText) {
      this.heroNameText.setPosition(this.hero.x, this.hero.y - 54);
      const curNick = (this.callbacks?.getState?.()?.nickname || window.__IDLE_ARPG_BRIDGE__?.getState?.()?.nickname || '冒險者').trim();
      if (this.heroNameText.text !== curNick) this.heroNameText.setText(curNick);
    }

    this.selfMarker?.update(this.hero, time);
    this._guideBeacon?.update(time);
    this.updateHeroAnim(vx, vy, time);
    this._syncHeroShadows();
    if (this.petBuddy && this.hero) {
      const st = this.callbacks?.getState?.();
      const pet = getPetDef(st?.equippedPetId);
      if (pet) {
        const rec = (st?.pets || []).find((x) => x.petId === pet.id);
        const upg = rec?.upgradeLevel || 0;
        const rar = getPetRarityMeta(pet.rarity);
        const ptk = `pet_${pet.id}`;
        if (this.textures.exists(ptk) && this.petBuddy.texture?.key !== ptk) this.petBuddy.setTexture(ptk);

        if (this._lastTownPetId && this._lastTownPetId !== pet.id) {
          const burst = this.add.image(this.petBuddy.x, this.petBuddy.y, 'fx_glow').setTint(pet.tint).setScale(0.4).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.petBuddy.y + 5);
          this.tweens.add({ targets: burst, scale: 2.2, alpha: 0, duration: 420, onComplete: () => burst.destroy() });
        }
        this._lastTownPetId = pet.id;

        const tx = this.hero.x + (this.heroFlipX ? 54 : -54);
        const ty = this.hero.y - 16;
        const nx = Phaser.Math.Linear(this.petBuddy.x, tx, 0.11);
        const ny = Phaser.Math.Linear(this.petBuddy.y, ty, 0.11);
        const pdy = this.layoutDepth.depthFor(nx, ny + this.layoutCol.hero.footOff);
        const stepX = nx - this.petBuddy.x;
        const moveSpd = Math.hypot(stepX, ny - this.petBuddy.y);
        const moving = moveSpd > 0.45;
        const bob = moving ? Math.abs(Math.sin(time * 0.016)) * 10 : Math.sin(time * 0.005) * 5;
        const sxScale = moving ? 0.46 * (1.06 - Math.abs(Math.sin(time * 0.016)) * 0.1) : 0.46 * (1 + Math.sin(time * 0.005) * 0.04);
        const syScale = moving ? 0.46 * (0.94 + Math.abs(Math.sin(time * 0.016)) * 0.12) : 0.46 * (1 - Math.sin(time * 0.005) * 0.04);
        const flip = Math.abs(stepX) > 0.35 ? (stepX < 0) : this.heroFlipX;
        const tilt = moving ? Phaser.Math.Clamp(stepX * 0.04, -0.22, 0.22) : Math.sin(time * 0.003) * 0.04;

        this.petBuddy.setVisible(true).setScale(sxScale, syScale).setFlipX(flip).setRotation(tilt).setPosition(nx, ny - bob).setDepth(pdy + 2);
        this.petShadow?.setVisible(true).setPosition(nx, ny + 28).setScale(0.62 - bob * 0.012, 0.24).setDepth(2);
        this.petAura?.setVisible(true).setTint(pet.tint).setPosition(nx, ny - bob + 4).setScale(0.88 + Math.sin(time * 0.008) * 0.14).setAlpha(moving ? 0.42 : 0.26).setDepth(pdy + 1);
        this.petLabel?.setVisible(true).setText(`${pet.name}${upg > 0 ? ` +${upg}` : ''}`).setColor(rar.color).setPosition(nx, ny - bob - 32).setDepth(pdy + 4);

        if (moving && time >= (this._petTrailAt || 0)) {
          this._petTrailAt = time + 95;
          const pt = this.add.image(nx, ny - bob + 6, 'fx_glow').setTint(pet.tint).setScale(0.28).setAlpha(0.65).setBlendMode(Phaser.BlendModes.ADD).setDepth(ny);
          this.tweens.add({ targets: pt, y: pt.y - 12, scale: 0.05, alpha: 0, duration: 360, onComplete: () => pt.destroy() });
        }
      } else {
        this.petBuddy.setVisible(false);
        this.petAura?.setVisible(false);
        this.petShadow?.setVisible(false);
        this.petLabel?.setVisible(false);
        this._lastTownPetId = null;
      }
    }
    this.updatePatrols(dt, time);
    this._townDebug?.update();
    this.livingNpcs?.update(time, delta);
    this.mpSync?.update(time, delta);
    this.updateNearestPrompt();

    if (Phaser.Input.Keyboard.JustDown(this.wasd.interact) && this.nearestTarget) {
      this.executeInteraction(this.nearestTarget);
      if (!this.hero) return;
    }

    // 回報詳細主城小地圖與鎖定 NPC 資訊
    if (this.callbacks?.onHudUpdate) {
      this.callbacks.onHudUpdate({
        townTarget: this.nearestTarget ? {
          title: this.nearestTarget.title,
          sub: this.nearestTarget.sub,
          townName: td.name,
          chapterIdx: td.chapterIdx ?? 0,
        } : null,
        minimap: {
          mode: 'town',
          chapterIdx: td.chapterIdx ?? 0,
          bgUrl: td.bgUrl,
          zoneName: td.name,
          heroX: this.hero.x,
          heroY: this.hero.y,
          heroDir: this.heroDir,
          heroFlipX: !!this.heroFlipX,
          mapW: td.mapWidth,
          mapH: td.mapHeight,
          others: this.mpSync?.getMinimapDots?.(80) || [],
          walkableZones: td.walkableZones || [],
          obstacles: this.obstacles,
          facilities: this.interactables.map((it) => ({
            x: it.x,
            y: it.y,
            action: it.action,
            title: it.title,
          })),
          patrols: this.patrolActors.map((p) => ({ x: p.spr.x, y: p.spr.y })),
        },
      });
    }
  }

  updateHeroAnim(vx, vy, time) {
    const cid = (this.callbacks?.getState?.()?.classId || window.__IDLE_ARPG_BRIDGE__?.getState?.()?.classId || 'warrior');
    this.registerHeroAnims(cid);
    const prefix = this.getHeroPrefix(cid);
    const spd = Math.hypot(vx, vy);

    if (spd > 14) {
      this.heroIsMoving = true;
      this.heroStopAt = time + 120;
      if (Math.abs(vx) > Math.abs(vy) * 1.1) {
        this.heroDir = 'right';
        this.heroFlipX = vx < 0;
      } else {
        this.heroDir = vy < 0 ? 'up' : 'down';
        this.heroFlipX = false;
      }
    } else if (spd < 6 && time >= (this.heroStopAt || 0)) {
      this.heroIsMoving = false;
    }

    const dir = this.heroDir === 'left' ? 'right' : (this.heroDir || 'down');
    this.hero.setFlipX(!!this.heroFlipX);

    if (time < this.heroAttackAnimUntil) {
      const atkKey = `${prefix}_${dir}_atk`;
      if (this.anims.exists(atkKey) && this.hero.anims.currentAnim?.key !== atkKey) {
        this.hero.play(atkKey, true);
      }
      return;
    }

    const walkKey = `${prefix}_${dir}_walk`;
    const idleKey = `${prefix}_${dir}_idle`;
    if (this.heroIsMoving) {
      // V377：有 12 向走路新圖的職業（目前法師）走新圖：依移動向量選 30° 一格的方向，圖本身有上下起伏，不再另外壓扁彈跳
      this._heroDir12 = this._heroDir12 || {};
      if (playDir12Walk(this, this.hero, dir12Cid(this.getState?.() || this.callbacks?.getState?.(), cid), vx, vy, this._heroDir12, spd)) {
        this.hero.setScale(0.56, 0.56);
        if (time >= (this.heroStepDustAt || 0)) {
          this.heroStepDustAt = time + 260;
          const d = this.add.image(this.hero.x, this.hero.y + 38, 'fx_glow')
            .setTint(0x94a3b8).setScale(0.22).setAlpha(0.32).setDepth(4);
          this.tweens.add({ targets: d, y: d.y - 8, scale: 0.05, alpha: 0, duration: 280, onComplete: () => d.destroy() });
        }
        return;
      }
      this._heroDir12 = null;
      if (this.anims.exists(walkKey)) {
        if (this.hero.anims.currentAnim?.key !== walkKey) this.hero.play(walkKey, true);
        else if (this.hero.anims.isPaused) this.hero.anims.resume();
        this.hero.anims.timeScale = Phaser.Math.Clamp(spd / 160, 0.9, 1.35);
      }
      const bounce = Math.abs(Math.sin(time * 0.015));
      this.hero.setScale(0.56 * (1.02 - bounce * 0.04), 0.56 * (0.96 + bounce * 0.06));
      if (time >= (this.heroStepDustAt || 0)) {
        this.heroStepDustAt = time + 260;
        const d = this.add.image(this.hero.x, this.hero.y + 38, 'fx_glow')
          .setTint(0x94a3b8).setScale(0.22).setAlpha(0.32).setDepth(4);
        this.tweens.add({ targets: d, y: d.y - 8, scale: 0.05, alpha: 0, duration: 280, onComplete: () => d.destroy() });
      }
    } else {
      // V378：站著不動用 12 向待機（接續最後的走路方向）
      this._heroDir12 = this._heroDir12 || {};
      if (playDir12Idle(this, this.hero, dir12Cid(this.getState?.() || this.callbacks?.getState?.(), cid), this._heroDir12, this.heroDir, this.heroFlipX)) {
        this.hero.setScale(0.56, 0.56);
        return;
      }
      if (this.anims.exists(idleKey)) {
        if (this.hero.anims.currentAnim?.key !== idleKey) this.hero.play(idleKey, true);
        else if (this.hero.anims.isPaused) this.hero.anims.resume();
        this.hero.anims.timeScale = 1;
      }
      this.hero.setScale(0.56, 0.56);
    }
  }

  registerNpcAnims(npcAtlasKey) {
    if (!this.textures.exists(npcAtlasKey)) return;
    const frames = this.textures.get(npcAtlasKey).getFrameNames();
    for (const fn of frames) {
      if (!fn.endsWith('_idle_0')) continue;
      const base = fn.slice(0, -'_idle_0'.length);
      if (!this.anims.exists(`${base}_idle`)) {
        this.anims.create({
          key: `${base}_idle`,
          frames: [0, 1, 2, 3].map((i) => ({ key: npcAtlasKey, frame: `${base}_idle_${i}` })),
          frameRate: 5,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`${base}_walk`) && this.textures.get(npcAtlasKey).has(`${base}_walk_0`)) {
        this.anims.create({
          key: `${base}_walk`,
          frames: [0, 1, 2, 3].map((i) => ({ key: npcAtlasKey, frame: `${base}_walk_${i}` })),
          frameRate: 11,
          repeat: -1,
        });
      }
    }
    // v323: 方向動畫（沒有方向圖集時什麼都不做）
    registerDirAnims(this, npcAtlasKey);
  }

  spawnFootstepDust(x, y) {
    const dust = this.add.image(x + Phaser.Math.Between(-6, 6), y + 32, 'fx_glow')
      .setTint(0xd6d3d1).setScale(0.22, 0.12).setAlpha(0.32).setDepth(3);
    this.tweens.add({
      targets: dust,
      y: y + 24,
      scaleX: 0.42,
      scaleY: 0.22,
      alpha: 0,
      duration: 380,
      onComplete: () => dust.destroy(),
    });
  }

  attachNpcFacilityFx(x, y, action, spr) {
    if (action === 'drawer_upgrade' || action === 'modal_blacksmith') {
      this.time.addEvent({
        delay: 780,
        loop: true,
        callback: () => {
          if (!this.scene.isActive('TownScene')) return;
          for (let i = 0; i < 3; i++) {
            const spk = this.add.image(spr.x + Phaser.Math.Between(-12, 12), spr.y - 6, 'fx_glow')
              .setTint(i % 2 === 0 ? 0xfb923c : 0xfef08a).setScale(0.14).setAlpha(0.85).setDepth(spr.y + 4);
            this.tweens.add({
              targets: spk,
              x: spk.x + Phaser.Math.Between(-24, 24),
              y: spk.y - Phaser.Math.Between(18, 38),
              alpha: 0,
              scale: 0.04,
              duration: 520,
              onComplete: () => spk.destroy(),
            });
          }
        },
      });
    } else if (action === 'modal_alchemy') {
      this.time.addEvent({
        delay: 620,
        loop: true,
        callback: () => {
          if (!this.scene.isActive('TownScene')) return;
          const bub = this.add.image(spr.x + Phaser.Math.Between(-14, 14), spr.y - 10, 'fx_glow')
            .setTint(Math.random() < 0.5 ? 0xc084fc : 0x4ade80).setScale(0.16).setAlpha(0.7).setDepth(spr.y + 4);
          this.tweens.add({
            targets: bub,
            y: bub.y - 36,
            scale: 0.06,
            alpha: 0,
            duration: 900,
            onComplete: () => bub.destroy(),
          });
        },
      });
    } else if (action === 'drawer_skills' || action === 'modal_trainer') {
      this.time.addEvent({
        delay: 2400,
        loop: true,
        callback: () => {
          if (!this.scene.isActive('TownScene')) return;
          const arc = this.add.image(spr.x + (spr.flipX ? -18 : 18), spr.y - 8, 'fx_glow')
            .setTint(0xfacc15).setScale(0.55, 0.14).setAlpha(0.75).setDepth(spr.y + 5);
          this.tweens.add({
            targets: arc,
            scaleX: 0.85,
            alpha: 0,
            duration: 280,
            onComplete: () => arc.destroy(),
          });
        },
      });
    } else if (action === 'modal_portal' || action === 'drawer_rebirth' || action.startsWith('modal_')) {
      const aura = this.add.image(x, y + 26, 'fx_glow')
        .setTint(action === 'modal_portal' ? 0x38bdf8 : 0xe879f9).setScale(0.95, 0.36).setAlpha(0.24).setDepth(2);
      this.tweens.add({
        targets: aura,
        alpha: 0.42,
        scaleX: 1.12,
        duration: 1400,
        yoyo: true,
        repeat: -1,
      });
    }
  }

  clampNpcToTerrain(nx, ny) {
    // NPC 座標視為腳底（地面）座標
    const col = this.layoutCol, fo = col.hero.footOff, w = this.townData.mapWidth, h = this.townData.mapHeight;
    let x = Phaser.Math.Clamp(nx, 180, w - 180), y = Phaser.Math.Clamp(ny, 220, h - 160), hitWall = false;
    if (!col.terrainOk(x, y)) {
      hitWall = true;
      const nw = this.nav ? nearestWalkable(this.nav, x, y - fo, 20) : null;
      if (nw) { x = nw.x; y = nw.y + fo; }
    }
    const q = col.pushOut(x, y, 14);
    if (q.pushed) { x = q.x; y = q.y; hitWall = true; }
    return { x, y, hitWall };
  }

  updatePatrols(dt, time = 0) {
    for (const p of this.patrolActors) {
      const distHero = this.hero ? Phaser.Math.Distance.Between(this.hero.x, this.hero.y, p.spr.x, p.spr.y) : 999;
      const gaitPX = p.spr.x;
      const gaitPY = p.spr.y;
      let isMoving = false;
      let faceDx = null; // v323: 靠近玩家時想面向的方向（交給方向動畫選擇）
      let faceDy = 0;
      if (distHero < 145 && this.hero) {
        faceDx = this.hero.x - p.spr.x;
        faceDy = this.hero.y - p.spr.y;
      } else if (time < (p.pauseUntil || 0)) {
        isMoving = false;
      } else {
        const target = p.waypoints[p.wpIdx];
        const dx = target.x - p.spr.x;
        const dy = target.y - p.spr.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 12) {
          p.wpIdx = (p.wpIdx + 1) % p.waypoints.length;
        } else {
          isMoving = true;
          const prevX = p.spr.x;
          const prevY = p.spr.y;
          const res = this.clampNpcToTerrain(p.spr.x + (dx / dist) * p.speed * dt, p.spr.y + (dy / dist) * p.speed * dt);
          const moved = Math.hypot(res.x - prevX, res.y - prevY);
          p.spr.x = res.x;
          p.spr.y = res.y;
          p.walkElapsed = (p.walkElapsed || 0) + dt;
          if (res.hitWall || moved < 0.4) {
            p.stuckTime = (p.stuckTime || 0) + dt;
          } else {
            p.stuckTime = 0;
          }
          if (p.stuckTime > 0.42 || p.walkElapsed > 5.5) {
            isMoving = false;
            p.stuckTime = 0;
            p.walkElapsed = 0;
            p.pauseUntil = time + 1600 + Math.random() * 1400;
            p.wpIdx = (p.wpIdx + 1) % p.waypoints.length;
          }
          if (time >= (p.dustAt || 0)) {
            p.dustAt = time + 260;
            this.spawnFootstepDust(p.spr.x, p.spr.y - 30);
          }
        }
      }
      if (p.hasAnim && p.spr.anims && p.frame) {
        // v323: 依行進方向選側面／正面／背面動畫（沒有新圖時退回舊動畫與舊翻轉規則）
        if (isMoving) applyNpcAnim(this, p.spr, p.frame, 'walk', p.spr.x - gaitPX, p.spr.y - gaitPY);
        else applyNpcAnim(this, p.spr, p.frame, 'idle', faceDx ?? 0, faceDy);
      }
      const pDepth = this.layoutDepth ? this.layoutDepth.depthFor(p.spr.x, p.spr.y) : p.spr.y;
      p.spr.setDepth(pDepth);
      if (p.shadow?.active) {
        p.shadow.setPosition(p.spr.x, p.spr.y + 2).setDepth(Math.max(2, pDepth - 0.15));
      }
      if (p.hasAnim && p.frame) {
        // v319: 步態（起伏／微擺／前傾／影子縮放），停下自動緩動回正
        npcGaitStep(p.spr, p.frame, dt, Math.hypot(p.spr.x - gaitPX, p.spr.y - gaitPY), p.spr.x - gaitPX, { shadow: p.shadow });
      } else {
        p.spr.setRotation(0);
        if (p.shadow?.active) {
          const baseSx = p.shSx ?? 0.76;
          const baseSy = p.shSy ?? 0.28;
          const pulse = isMoving ? 1 + Math.sin(time * 0.014) * 0.07 : 1;
          p.shadow.setScale(baseSx * pulse, baseSy * pulse).setAlpha(0.44);
        }
      }
      if (p.plate) p.plate.setPosition(p.spr.x, p.spr.y - 108);
      if (p.interactObj) {
        p.interactObj.x = p.spr.x;
        p.interactObj.y = p.spr.y;
      }
    }

    // 設施 NPC 小範圍踱步（貼合地形與障礙物，靠近自動面向玩家）
    for (const r of this.roamNpcs) {
      const distHero = this.hero ? Phaser.Math.Distance.Between(this.hero.x, this.hero.y, r.spr.x, r.spr.y) : 999;
      const gaitRX = r.spr.x;
      const gaitRY = r.spr.y;
      let isMoving = false;
      let faceDx = null;
      let faceDy = 0;
      if (distHero < 195 && this.hero) {
        faceDx = this.hero.x - r.spr.x;
        faceDy = this.hero.y - r.spr.y;
      } else if (time >= r.waitUntil) {
        const dx = r.targetX - r.spr.x;
        const dy = r.targetY - r.spr.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) {
          r.waitUntil = time + 2200 + Math.random() * 2400;
          r.targetX = r.homeX + Phaser.Math.Between(-28, 28);
          r.targetY = r.homeY + Phaser.Math.Between(-14, 14);
        } else {
          isMoving = true;
          const spd = 30;
          const prevX = r.spr.x;
          const prevY = r.spr.y;
          const res = this.clampNpcToTerrain(r.spr.x + (dx / dist) * spd * dt, r.spr.y + (dy / dist) * spd * dt);
          const moved = Math.hypot(res.x - prevX, res.y - prevY);
          r.spr.x = res.x;
          r.spr.y = res.y;
          r.walkElapsed = (r.walkElapsed || 0) + dt;
          if (res.hitWall || moved < 0.25) {
            r.stuckTime = (r.stuckTime || 0) + dt;
          } else {
            r.stuckTime = 0;
          }
          if (r.stuckTime > 0.40 || r.walkElapsed > 2.4) {
            isMoving = false;
            r.stuckTime = 0;
            r.walkElapsed = 0;
            r.waitUntil = time + 2200 + Math.random() * 2000;
            r.targetX = r.homeX + Phaser.Math.Between(-24, 24);
            r.targetY = r.homeY + Phaser.Math.Between(-12, 12);
          }
          if (time >= (r.dustAt || 0)) {
            r.dustAt = time + 320;
            this.spawnFootstepDust(r.spr.x, r.spr.y - 30);
          }
        }
      }
      if (r.hasAnim && r.spr.anims && r.frame) {
        if (isMoving) applyNpcAnim(this, r.spr, r.frame, 'walk', r.spr.x - gaitRX, r.spr.y - gaitRY);
        else applyNpcAnim(this, r.spr, r.frame, 'idle', faceDx ?? 0, faceDy);
      }
      const rDepth = this.layoutDepth ? this.layoutDepth.depthFor(r.spr.x, r.spr.y) : r.spr.y;
      r.spr.setDepth(rDepth);
      if (r.shadow?.active) {
        r.shadow.setPosition(r.spr.x, r.spr.y + 2).setDepth(Math.max(2, rDepth - 0.15));
      }
      if (r.hasAnim && r.frame) {
        npcGaitStep(r.spr, r.frame, dt, Math.hypot(r.spr.x - gaitRX, r.spr.y - gaitRY), r.spr.x - gaitRX, { shadow: r.shadow });
      } else {
        r.spr.setRotation(0);
      }
      if (r.plate) r.plate.setPosition(r.spr.x, r.spr.y - 112);
      if (r.icon) r.icon.x = r.spr.x;
      if (r.interactObj) {
        r.interactObj.x = r.spr.x;
        r.interactObj.y = r.spr.y;
      }
    }
  }

  updateNearestPrompt() {
    let best = null;
    let bestD = Infinity;
    for (const obj of this.interactables) {
      const d = Phaser.Math.Distance.Between(this.hero.x, this.hero.y, obj.x, obj.y);
      if (d <= obj.radius && d < bestD) {
        bestD = d;
        best = obj;
      }
    }
    this.nearestTarget = best;
    if (best) {
      this.promptBox
        .setText(`${best.title}｜${best.sub}`)
        .setPosition(best.x, best.y - 108)
        .setVisible(true);
      if (this.hoverRing) {
        this.hoverRing.setPosition(best.x, best.y + 34).setVisible(true);
      }
    } else {
      this.promptBox.setVisible(false);
      if (this.hoverRing) this.hoverRing.setVisible(false);
    }
  }

  getSpriteDataUrl(atlasKey, frameName) {
    if (!atlasKey || !frameName) return '';
    const cacheKey = `${atlasKey}:${frameName}`;
    if (this._portraitCache.has(cacheKey)) return this._portraitCache.get(cacheKey);
    const tex = this.textures.get(atlasKey);
    if (!tex || !tex.has(frameName)) return '';
    const fr = tex.get(frameName);
    const srcImg = tex.getSourceImage();
    if (!srcImg || !fr) return '';
    const cv = document.createElement('canvas');
    cv.width = fr.cutWidth;
    cv.height = fr.cutHeight;
    const ctx2d = cv.getContext('2d');
    ctx2d.drawImage(srcImg, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
    const url = cv.toDataURL('image/png');
    this._portraitCache.set(cacheKey, url);
    return url;
  }

  /** V363：主線 ❗／❓ 標記。marks＝{ npcKey: '❗'|'❓' }；keyOf(obj)＝互動物件對應的劇情 NPC key */
  storyMark(marks, keyOf) {
    this._storyIcons = this._storyIcons || new Map();
    const want = new Map();
    const byKey = {};
    for (const o of this.interactables || []) { const k = keyOf(o); if (k && marks[k] && (!byKey[k] || byKey[k].id === 'hall')) byKey[k] = o; }   // 一個 NPC 只標一次（議事廳建築與議事官重疊時標議事官）
    for (const k of Object.keys(byKey)) want.set(byKey[k], marks[k]);
    for (const [o, t] of this._storyIcons) if (want.get(o) !== t.getData('sym')) { t.destroy(); this._storyIcons.delete(o); }
    for (const [o, sym] of want) {
      if (this._storyIcons.has(o)) continue;
      const t = this.add.text(o.x, o.y - 214, sym, { fontSize: '34px', stroke: '#000', strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(4600).setData('sym', sym);
      t.setData('by', t.y); this._storyIcons.set(o, t);
      this.tweens.add({ targets: t, scale: 1.25, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this._storyIconsDirty = false;
  }

  _syncStoryIcons() {
    if (!this._storyIcons || !this._storyIcons.size) return;
    for (const [o, t] of this._storyIcons) { t.x = o.x; t.y = o.y - 214; }
  }

  executeInteraction(obj) {
    if (this.callbacks?.onTownInteract?.(obj)) return;      // V363：主線對話優先（有劇情就先播，不開原本的視窗）
    if (obj?.action && String(obj.action).startsWith('gimmick_')) {
      this.livingNpcs?.triggerTownBlessingWave(obj.x || this.hero?.x || 2048, obj.y || this.hero?.y || 1280, this.townData?.ambientColor || 0xfde047);
      this.mpSync?.cheerAllNearby();
    }
    if (obj.action === 'hit_dummy') {
      if (this.callbacks?.onEnterTrainingArena) {
        this.callbacks.onEnterTrainingArena();
        return;
      }
      this.heroAttackAnimUntil = this.time.now + 340;
      const stats = this.callbacks?.getComputedStats?.() || { atk: 45, critRate: 15, critDmg: 165 };
      const isCrit = Math.random() * 100 < (stats.critRate || 15);
      const dmg = Math.round((stats.atk || 45) * (isCrit ? (stats.critDmg || 165) / 100 : 1) * (0.94 + Math.random() * 0.12));
      if (this.dummySprite) {
        this.tweens.add({
          targets: this.dummySprite,
          angle: 10,
          duration: 75,
          yoyo: true,
        });
      }
      const txt = this.add.text(obj.x + Phaser.Math.Between(-20, 20), obj.y - 52, `${isCrit ? '💥 ' : ''}${formatNum(dmg)}`, {
        fontFamily: 'Cinzel, Noto Sans TC, sans-serif',
        fontSize: isCrit ? '22px' : '17px',
        fontStyle: 'bold',
        color: isCrit ? '#facc15' : '#f8fafc',
        stroke: '#000',
        strokeThickness: 4,
      }).setOrigin(0.5).setDepth(4800);
      this.tweens.add({ targets: txt, y: txt.y - 44, alpha: 0, duration: 680, onComplete: () => txt.destroy() });
      return;
    }

    if (obj.action === 'gimmick_spore_fountain' || obj.action === 'gimmick_steam_valve' || obj.action === 'gimmick_soul_brazier' || obj.action === 'gimmick_candle_shrine' || obj.action === 'gimmick_lava_fountain' || obj.action === 'gimmick_lava_sluice' || obj.action === 'gimmick_abyss_sigil' || obj.action === 'gimmick_blood_chalice' || obj.action === 'gimmick_aurora_spire' || obj.action === 'gimmick_runic_brazier' || obj.action === 'gimmick_emerald_waterfall' || obj.action === 'gimmick_voodoo_horn' || obj.action === 'gimmick_storm_core' || obj.action === 'gimmick_tesla_coil' || obj.action === 'gimmick_blood_fountain' || obj.action === 'gimmick_abbey_bell' || obj.action === 'gimmick_astral_orrery' || obj.action === 'gimmick_star_well') {
      const tint = (obj.action === 'gimmick_spore_fountain' || obj.action === 'gimmick_abyss_sigil' || obj.action === 'gimmick_blood_chalice') ? 0xe879f9 : (obj.action === 'gimmick_steam_valve' ? 0x34d399 : ((obj.action === 'gimmick_lava_fountain' || obj.action === 'gimmick_lava_sluice') ? 0xf97316 : 0x38bdf8));
      for (let i = 0; i < 16; i++) {
        const sp = this.add.image(obj.x + Phaser.Math.Between(-35, 35), obj.y - 12, 'fx_glow')
          .setTint(tint).setScale(0.35).setDepth(4500);
        this.tweens.add({
          targets: sp,
          x: obj.x + Phaser.Math.Between(-135, 135),
          y: obj.y - Phaser.Math.Between(90, 210),
          alpha: 0,
          scale: 0.05,
          duration: 800,
          onComplete: () => sp.destroy(),
        });
      }
    }

    if (obj.action === 'gimmick_beacon') {
      for (let i = 0; i < 14; i++) {
        const sp = this.add.image(obj.x + Phaser.Math.Between(-30, 30), obj.y - 10, 'fx_glow')
          .setTint(0xfbbf24).setScale(0.32).setDepth(4500);
        this.tweens.add({
          targets: sp,
          x: obj.x + Phaser.Math.Between(-120, 120),
          y: obj.y - Phaser.Math.Between(90, 190),
          alpha: 0,
          scale: 0.05,
          duration: 750,
          onComplete: () => sp.destroy(),
        });
      }
    }

    this.callbacks?.onTownAction?.(obj.action, obj.data);
  }
}
