import { renderTownFacilityModal } from './NpcModalRenderer.js?v=399';
import { SKILL_BUILD_SPECS, KEYSTONE_PASSIVES, getActiveKeystone } from '../logic/buildEngine.js?v=399';
import { UniversalTooltip } from './UniversalTooltip.js?v=399';
import { CLASSES } from '../data/classes.js?v=399';
import { WARRIOR_SKILLS } from '../data/warriorSkills.js?v=399';
import { RANGER_SKILLS } from '../data/rangerSkills.js?v=399';
import { MAGE_SKILLS } from '../data/mageSkills.js?v=399';
import { PALADIN_SKILLS } from '../data/paladinSkills.js?v=399';
import { NECRO_SKILLS } from '../data/necroSkills.js?v=399';
import { ASSASSIN_SKILLS } from '../data/assassinSkills.js?v=399';
import { EQUIP_SLOTS, CLASS_REQ_LABELS, RARITIES, SET_DEFINITIONS, AFFIX_POOL, TEMPERING_MANUALS } from '../data/items.js?v=399';
import { ensureDropFilter, RULE_SLOTS } from '../logic/lootRules.js?v=399';
import { PET_CATALOG, PET_SCHOOLS, getPetDef, getPetRarityMeta, getPetPickupRadius, getPetCodexInfo, codexIds } from '../data/pets.js?v=399';
import { SECOND_MECHANIC, describeSecond } from '../data/secondMechanic.js?v=399';
import { getSecondMechanic, setSecondMechanic } from '../logic/classMechanics.js?v=399';
import { RUNES, RUNE_TIER_COLORS, RUNE_MAX_TIER } from '../data/runes.js?v=399';
import { ensureRunes, parseRuneKey, runeFitsRole, runeEffect, runeLabel, equipRune, fuseRune, RUNE_FUSE_COST } from '../logic/runeSystem.js?v=399';
import { AUTOCAST_CONDS, AUTOCAST_PRIOS, getAutoCastRules, setAutoCastRule } from '../logic/autoCast.js?v=399';
import { SKILL_MAX_LEVEL, effSkillLevel } from '../logic/skillLevel.js?v=399';
import { classifySkillTier, effectiveCooldownMs, TIER_LABEL } from '../logic/skillTier.js?v=399';
import { BALANCE } from '../data/balance.js?v=399';
import { getEffectiveEnhanceRate, getEquipEnhanceCost, getPetEnhanceCost, MAX_ENHANCE_LEVEL } from '../logic/enhanceSystem.js?v=399';
import { MONSTER_TEMPLATES, STAGE_ZONES, ZONE_POOLS, getStageLabel, getChapterIdx } from '../data/monsters.js?v=399';
import { calcItemPower, getSalvageReward, temperItem } from '../logic/lootGen.js?v=399';
import { formatNum, getUpgradeCost, calcRebirthCrystals, crystalPowerMult, crystalFindBonus, getCrystalShopLevel, getCrystalShopCost, getSpendableCrystals } from '../logic/statCalc.js?v=399';
import { STAT_LABELS, resolveItemIcon, collectItemStatMap, showCompareTooltip, moveCompareTooltip, hideCompareTooltip } from './panels/panelShared.js?v=399';
import { _getMinimapBg, renderMinimap } from './panels/MinimapPanel.js?v=399';
import { updateTopBar, updateVitals, updateTargetFrameTown, updateTargetFrame, updateStageTracker, applyFloatingLogFilter, addLog } from './panels/HudStatusPanel.js?v=399';
import { openClassModal, showOfflineModal, showTownSplash, updateTownSplashProgress, hideTownSplash } from './panels/CoreModalsPanel.js?v=399';

export class DashboardUI {
  constructor(handlers) {
    this.handlers = handlers;
    this.getState = () => this.handlers?.getState?.() || {};
    this.activeDrawer = null;
    this.selectedItemUid = null;
    this.activeSkillTreeTab = null;
    this.activeLogFilter = 'all';
    this.bindDockAndDrawer();
    this.bindGlobalButtons();
    this.bindHotbarTooltips();
    this._minimapZoom = 1.0;
    this._minimapBgCache = new Map();
    document.getElementById('btn-mm-zoom-in')?.addEventListener('click', () => {
      this._minimapZoom = Math.min(2.2, Number(((this._minimapZoom || 1.0) + 0.4).toFixed(1)));
      if (this._lastMinimapData) this.renderMinimap(this._lastMinimapData);
    });
    document.getElementById('btn-mm-zoom-out')?.addEventListener('click', () => {
      this._minimapZoom = Math.max(1.0, Number(((this._minimapZoom || 1.0) - 0.4).toFixed(1)));
      if (this._lastMinimapData) this.renderMinimap(this._lastMinimapData);
    });
    document.getElementById('btn-mm-world')?.addEventListener('click', () => {
      document.getElementById('btn-world-map')?.click();
    });
    document.getElementById('btn-collapse-topmenu')?.addEventListener('click', (e) => {
      const menu = e.currentTarget.closest('.mmo-top-menu');
      if (!menu) return;
      const col = menu.classList.toggle('is-collapsed');
      const lbl = e.currentTarget.querySelector('.mmo-lbl');
      if (lbl) lbl.textContent = col ? '▶' : '◀';
    });
  }

  bindDockAndDrawer() {
    this._openWindows = new Map();
    this._winZ = 240;
    document.querySelectorAll('[data-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.drawer;
        if (this._openWindows?.has(target)) {
          this.closeDrawer(target);
          return;
        }
        this.openDrawer(target);
      });
    });

    document.getElementById('btn-close-drawer')?.addEventListener('click', () => {
      this.closeDrawer();
    });
  }

  openDrawer(tabName) {
    if (!tabName) return;
    if (!this._openWindows) this._openWindows = new Map();
    this.activeDrawer = tabName;

    const titles = {
      gear: '🛡️ 角色與裝備',
      bag: '🎒 戰利品背包',
      upgrade: '🔥 屬性強化',
      tree: '🌳 深淵技能樹',
      skills: '⚡ 技能選擇配置',
      rebirth: '🌀 深淵輪迴',
      log: '📜 戰鬥日誌',
      pets: '🐾 靈寵夥伴',
      codex: '📖 深淵圖鑑',
    };

    // 若該分頁獨立視窗已開啟，直接置頂而不關閉其他視窗
    if (this._openWindows.has(tabName)) {
      const existing = this._openWindows.get(tabName);
      this._winZ = (this._winZ || 240) + 1;
      existing.style.zIndex = String(this._winZ);
      existing.classList.remove('hidden');
      return;
    }

    const panel = document.getElementById(`tab-${tabName}`);
    if (!panel) {
      // 兜底原單抽屜
      document.getElementById('rpg-drawer')?.classList.remove('hidden');
      return;
    }

    // 建立獨立多開浮動視窗，保留原 DOM 節點與所有事件綁定
    const idx = this._openWindows.size;
    const win = document.createElement('div');
    win.id = `v294-win-${tabName}`;
    win.className = 'v294-multi-win';
    win.dataset.winTab = tabName;
    this._winZ = (this._winZ || 240) + 1;
    const vw = window.innerWidth || 1280;
    const w = 468;
    const startLeft = Math.max(16, Math.min(vw - w - 16, vw - w - 20 - (idx % 4) * 52));
    const startTop = Math.min(180, 56 + (idx % 4) * 34);
    win.style.cssText = `position:fixed;left:${startLeft}px;top:${startTop}px;width:${w}px;max-width:92vw;max-height:84vh;z-index:${this._winZ};display:flex;flex-direction:column;background:rgba(13,15,23,0.96);backdrop-filter:blur(14px);border:1.5px solid #c89b3c;border-radius:12px;box-shadow:0 16px 48px rgba(0,0,0,0.82);overflow:hidden;pointer-events:auto;`;

    const head = document.createElement('div');
    head.className = 'drawer-header modal-header';
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid rgba(200,155,60,0.32);background:rgba(24,20,16,0.92);cursor:grab;user-select:none;flex-shrink:0;';
    head.innerHTML = `<span style="font-weight:800;font-size:15px;color:#fde68a;">${titles[tabName] || tabName}</span><button type="button" class="btn-close-multi" style="padding:3px 10px;border-radius:6px;border:1px solid rgba(200,155,60,0.45);background:rgba(30,24,18,0.85);color:#fef3c7;font-size:12px;font-weight:700;cursor:pointer;">✕ 關閉</button>`;

    const body = document.createElement('div');
    body.className = 'v294-multi-body';
    body.style.cssText = 'flex:1;overflow-y:auto;padding:12px 14px;';

    panel.classList.add('active');
    panel.style.display = 'block';
    body.appendChild(panel);
    win.appendChild(head);
    win.appendChild(body);
    document.body.appendChild(win);

    this._openWindows.set(tabName, win);

    head.querySelector('.btn-close-multi')?.addEventListener('click', () => this.closeDrawer(tabName));
    win.addEventListener('pointerdown', () => {
      this._winZ = (this._winZ || 240) + 1;
      win.style.zIndex = String(this._winZ);
    }, { passive: true });

    document.querySelectorAll('[data-drawer]').forEach((b) => {
      b.classList.toggle('active', this._openWindows.has(b.dataset.drawer));
    });
    if (tabName === 'bag') {
      document.getElementById('bag-dot')?.classList.add('hidden');
    }
  }

  closeDrawer(tabName = null) {
    if (!this._openWindows || this._openWindows.size === 0) {
      this.activeDrawer = null;
      document.getElementById('rpg-drawer')?.classList.add('hidden');
      document.querySelectorAll('[data-drawer]').forEach((b) => b.classList.remove('active'));
      return;
    }
    const target = tabName || [...this._openWindows.keys()].pop();
    const win = this._openWindows.get(target);
    if (win) {
      const panel = win.querySelector(`#tab-${target}`);
      const drawerHost = document.querySelector('#rpg-drawer .drawer-body') || document.getElementById('rpg-drawer');
      if (panel && drawerHost) {
        panel.classList.remove('active');
        panel.style.display = '';
        drawerHost.appendChild(panel);
      }
      win.remove();
      this._openWindows.delete(target);
    }
    const remain = [...this._openWindows.keys()];
    this.activeDrawer = remain.length ? remain[remain.length - 1] : null;
    document.querySelectorAll('[data-drawer]').forEach((b) => {
      b.classList.toggle('active', this._openWindows.has(b.dataset.drawer));
    });
  }

  markBagUpgradeDot() {
    if (this.activeDrawer !== 'bag') {
      document.getElementById('bag-dot')?.classList.remove('hidden');
    }
  }

  bindGlobalButtons() {
    document.getElementById('btn-switch-class')?.addEventListener('click', () => {
      this.openClassModal(true);
    });
    document.getElementById('btn-salvage-junk')?.addEventListener('click', () => {
      this.handlers.onSalvageAllJunk();
    });
    document.getElementById('btn-sell-junk')?.addEventListener('click', () => {
      this.handlers.onSellSelectedJunk();
    });
    document.getElementById('btn-auto-equip')?.addEventListener('click', () => {
      this.handlers.onAutoEquipBest();
    });
    document.getElementById('btn-sort-bag')?.addEventListener('click', () => {
      this.handlers.onSortBag();
    });
    document.getElementById('btn-stage-prev')?.addEventListener('click', () => {
      this.handlers.onChangeStage(-1);
    });
    document.getElementById('btn-stage-next')?.addEventListener('click', () => {
      this.handlers.onChangeStage(1);
    });
    document.getElementById('btn-quick-salvage')?.addEventListener('click', () => {
      this.handlers.onSalvageAllJunk();
    });
    document.getElementById('btn-toggle-tracker')?.addEventListener('click', (e) => {
      const body = document.getElementById('tracker-body');
      if (!body) return;
      const col = body.classList.toggle('collapsed');
      e.currentTarget.textContent = col ? '▸' : '▾';
    });
    document.querySelectorAll('.flog-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeLogFilter = tab.dataset.logfilter || 'all';
        document.querySelectorAll('.flog-tab').forEach((t) => t.classList.toggle('active', t === tab));
        this.applyFloatingLogFilter();
      });
    });
  }


  openWorldMapModal(state) {
    const modal = document.getElementById('modal-world-map');
    const pinsEl = document.getElementById('world-map-pins');
    if (!modal || !pinsEl) return;

    const coords = [
      [21, 19], [49, 17], [19, 50], [39, 44], [57, 38],
      [83, 30], [21, 80], [44, 80], [64, 77], [85, 78],
    ];
    let selectedCh = getChapterIdx(state.stage || 1);
    const maxStage = state.maxStageReached || 1;
    const maxCh = getChapterIdx(maxStage);

    const renderPinsAndSubs = () => {
      pinsEl.innerHTML = '';
      STAGE_ZONES.forEach((zName, chIdx) => {
        const [px, py] = coords[chIdx];
        const unlocked = true;
        const btn = document.createElement('button');
        btn.className = `map-pin ${chIdx === selectedCh ? 'active' : ''}`;
        btn.style.left = `${px}%`;
        btn.style.top = `${py}%`;
        btn.disabled = !unlocked;
        btn.textContent = unlocked ? `第${chIdx + 1}章・${zName}` : `🔒 第${chIdx + 1}章`;
        btn.onclick = () => {
          selectedCh = chIdx;
          renderPinsAndSubs();
        };
        pinsEl.appendChild(btn);
      });

      const panel = document.getElementById('world-substage-panel');
      if (!panel) return;
      const zName = STAGE_ZONES[selectedCh];
      panel.innerHTML = `
        <div style="border-bottom:1px solid #3a2e1a;padding-bottom:8px;">
          <div style="font-size:16px;font-weight:900;color:#fde68a;">第 ${selectedCh + 1} 章・${zName}</div>
          <div style="font-size:12px;color:#94a3b8;">選擇已解鎖小關傳送開刷（每小關皆有小王）</div>
        </div>
        <div class="substage-grid" id="substage-grid-inner"></div>
      `;
      const grid = document.getElementById('substage-grid-inner');
      for (let sub = 1; sub <= 10; sub++) {
        const stNum = selectedCh * 10 + sub;
        const unlocked = true;
        const isCur = stNum === state.stage;
        const b = document.createElement('button');
        b.className = `substage-btn ${isCur ? 'current' : ''}`;
        b.disabled = !unlocked;
        b.innerHTML = `
          <strong style="color:${sub === 10 ? '#fb923c' : '#fde68a'};font-size:13px;">
            ${selectedCh + 1}-${sub} ${sub === 10 ? '💀 章節首領' : '🔥 菁英小王'}
          </strong>
          <small style="color:#94a3b8;font-size:11px;">${unlocked ? (isCur ? '目前所在關卡' : '點擊傳送開刷') : '尚未解鎖'}</small>
        `;
        b.onclick = () => {
          modal.classList.add('hidden');
          this.handlers.onJumpStage(stNum);
        };
        grid.appendChild(b);
      }
    };

    renderPinsAndSubs();
    document.getElementById('btn-close-world-map').onclick = () => modal.classList.add('hidden');
    modal.classList.remove('hidden');
  }

  openClassModal(isSwitching = false) { return openClassModal(this, isSwitching); }

  showOfflineModal(report, onClaim) { return showOfflineModal(this, report, onClaim); }

  updateTopBar(state, stats) { return updateTopBar(this, state, stats); }

  updateVitals(vitals) { return updateVitals(this, vitals); }

  collectItemStatMap(item) { return collectItemStatMap(item); }

  showCompareTooltip(e, item, isEquipped, state) { return showCompareTooltip(e, item, isEquipped, state); }

  moveCompareTooltip(e) { return moveCompareTooltip(e); }

  hideCompareTooltip() { return hideCompareTooltip(); }

  bindHotbarTooltips() {
    document.querySelectorAll('[data-tip]').forEach((el) => {
      el.addEventListener('mouseenter', (e) => {
        UniversalTooltip.showRich(e, {
          title: el.dataset.tip,
          emoji: '✦',
          color: '#fde68a',
          lines: [el.dataset.tipDesc || '點擊開啟或切換對應功能介面。'],
        });
      });
      el.addEventListener('mousemove', (e) => this.moveCompareTooltip(e));
      el.addEventListener('mouseleave', () => this.hideCompareTooltip());
    });
  }

  openQuickSwapPopover(slotIdx, anchorEl, state) {
    let pop = document.getElementById('v238-quick-swap-pop');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'v238-quick-swap-pop';
      document.body.appendChild(pop);
    }
    const cid = state.classId || 'warrior';
    const book = cid === 'warrior' ? WARRIOR_SKILLS : (cid === 'ranger' ? RANGER_SKILLS : (cid === 'paladin' ? PALADIN_SKILLS : (cid === 'necro' ? NECRO_SKILLS : (cid === 'assassin' ? ASSASSIN_SKILLS : MAGE_SKILLS))));
    const skills = Object.values(book);
    if (!state.equippedSkillsByClass) state.equippedSkillsByClass = {};
    if (!Array.isArray(state.equippedSkillsByClass[cid])) state.equippedSkillsByClass[cid] = [];
    while (state.equippedSkillsByClass[cid].length < 6) state.equippedSkillsByClass[cid].push(null);
    const eq5 = state.equippedSkillsByClass[cid];
    const keyNames = ['1 基礎', '2 核心', '3 防禦', '4 控場', 'E 召喚', 'R 終極'];

    pop.innerHTML = `
      <div class="v238-qs-head">
        <span>⇄ 快速替換技能・槽位 ${slotIdx + 1} [${keyNames[slotIdx] || ''}]</span>
        <button type="button" class="v238-st-mini-btn" id="v238-qs-close">✕</button>
      </div>
      <div class="v238-qs-grid">
        ${skills.map((sk) => {
          const isCur = eq5[slotIdx] === sk.id;
          return `
            <button type="button" class="v238-qs-item ${isCur ? 'is-cur' : ''}" data-qs-sk="${sk.id}">
              <img src="${sk.icon}" alt="" />
              <span class="v238-qs-name">${sk.name}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
    pop.classList.remove('hidden');

    const rect = anchorEl.getBoundingClientRect();
    const popW = 344;
    const left = Math.min(window.innerWidth - popW - 12, Math.max(12, rect.left + rect.width / 2 - popW / 2));
    const top = Math.max(12, rect.top - pop.offsetHeight - 12);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;

    const closePop = () => {
      pop.classList.add('hidden');
      UniversalTooltip.hide();
      document.removeEventListener('mousedown', onOutside);
    };
    const onOutside = (ev) => {
      if (!pop.contains(ev.target)) closePop();
    };
    setTimeout(() => document.addEventListener('mousedown', onOutside), 10);
    pop.querySelector('#v238-qs-close')?.addEventListener('click', closePop);

    pop.querySelectorAll('[data-qs-sk]').forEach((b) => {
      const sk = book[b.dataset.qsSk];
      const lvl = Math.max(1, (state.skillTree || {})[sk?.treeNodeId] || 1);
      b.addEventListener('mouseenter', (ev) => UniversalTooltip.showSkill(ev, sk, lvl, '左鍵點擊立即裝備至此技能槽'));
      b.addEventListener('mousemove', (ev) => UniversalTooltip.move(ev));
      b.addEventListener('mouseleave', () => UniversalTooltip.hide());
      b.addEventListener('click', () => {
        const prev = eq5.indexOf(sk.id);
        if (prev >= 0 && prev !== slotIdx) eq5[prev] = eq5[slotIdx];
        eq5[slotIdx] = sk.id;
        closePop();
        this.renderDockSkillSlots(state);
        this.renderSkillTree(state);
        window.__IDLE_ARPG_BRIDGE__?.saveNow?.();
      });
    });
  }

  renderDockSkillSlots(state) {
    const keyLabels = ['1', '2', '3', '4', 'E', 'R'];
    const cid = state.classId || 'warrior';
    const book = cid === 'warrior' ? WARRIOR_SKILLS : (cid === 'ranger' ? RANGER_SKILLS : (cid === 'paladin' ? PALADIN_SKILLS : (cid === 'necro' ? NECRO_SKILLS : (cid === 'assassin' ? ASSASSIN_SKILLS : MAGE_SKILLS))));
    const eqList = state.equippedSkillsByClass?.[cid] || [];

    for (let i = 0; i < 6; i++) {
      const btn = document.getElementById(`skill-slot-${i}`);
      if (!btn) continue;
      const iconEl = btn.querySelector('.sk-slot-img');
      const plusEl = btn.querySelector('.mmo-empty-plus');
      const mpEl = btn.querySelector('.mmo-mp-cost');
      const skId = eqList[i];
      const sk = skId ? book[skId] : null;
      const lvl = sk ? Math.max(1, (state.skillTree || {})[sk.treeNodeId] || 1) : 0;

      // 任何技能槽右鍵都能開啟 16 招快換選單
      btn.oncontextmenu = (ev) => {
        ev.preventDefault();
        this.openQuickSwapPopover(i, btn, state);
      };

      if (sk && lvl > 0) {
        if (iconEl) { iconEl.src = sk.icon; iconEl.classList.remove('hidden'); }
        if (plusEl) plusEl.classList.add('hidden');
        const mpCost = sk.mpCost || 18;
        if (mpEl) mpEl.textContent = `${mpCost}`;
        btn.disabled = false;
        btn.onmouseenter = (e) => UniversalTooltip.showSkill(e, sk, lvl, `熱鍵 [${keyLabels[i]}] • 右鍵快速替換其他技能`);
        btn.onmousemove = (e) => UniversalTooltip.move(e);
        btn.onmouseleave = () => UniversalTooltip.hide();
      } else {
        if (iconEl) iconEl.classList.add('hidden');
        if (plusEl) plusEl.classList.remove('hidden');
        if (mpEl) mpEl.textContent = '';
        btn.disabled = false;
        btn.onclick = () => this.openQuickSwapPopover(i, btn, state);
        btn.onmouseenter = (e) => UniversalTooltip.showRich(e, {
          title: `空技能槽 [${keyLabels[i]}]`,
          emoji: '⚡',
          color: '#fde68a',
          lines: ['左鍵或右鍵點擊立即從本職業 16 招技能中挑選裝備！'],
        });
        btn.onmousemove = (e) => UniversalTooltip.move(e);
        btn.onmouseleave = () => UniversalTooltip.hide();
      }
    }
  }

  updateSkillProgress(ratios, cdDetails = []) {
    const inTownNow = !!document.getElementById('btn-town-toggle')?.classList?.contains('in-town');
    if (inTownNow) {
      for (let i = 0; i < 6; i++) {
        const slot = document.getElementById(`skill-slot-${i}`);
        if (!slot) continue;
        const cur = slot.querySelector('.mmo-cd-curtain');
        const sec = slot.querySelector('.mmo-cd-sec');
        if (cur) cur.style.height = '0%';
        if (sec) sec.textContent = '';
        slot.classList.remove('on-cd');
      }
      return;
    }
    for (let i = 0; i < 6; i++) {
      const btn = document.getElementById(`skill-slot-${i}`);
      if (!btn) continue;
      const curtain = btn.querySelector('.mmo-cd-curtain');
      const secEl = btn.querySelector('.mmo-cd-sec');
      const det = cdDetails[i];
      const r = det ? det.ratio : (ratios[i] || 0);
      if (curtain) curtain.style.height = btn.disabled ? '0%' : `${Math.round((1 - r) * 100)}%`;
      if (secEl) {
        secEl.textContent = (!btn.disabled && det && det.remMs > 80) ? `${(det.remMs / 1000).toFixed(1)}` : '';
      }
      btn.classList.toggle('ready', !btn.disabled && r >= 1);
    }
  }

  renderAllPanels(state, stats) {
    this.renderGearAndStats(state, stats);
    this.renderInventory(state);
    this.renderUpgrades(state);
    this.renderSkillTree(state);
    this.renderSkillSelectPanel(state);
    this.renderPets(state);
    this.renderRebirthPanel(state);
  }

  // v258: 暗黑 4 風格分職業三欄紙娃娃裝備介面（6 職業專屬祭壇底圖＋48 張暗金浮雕空槽剪影）
  renderGearAndStats(state, stats) {
    const dollEl = document.getElementById('paper-doll-stage');
    if (dollEl) {
      dollEl.innerHTML = '';
      const cid = state.classId || 'warrior';
      const cls = CLASSES[cid] || CLASSES.warrior;
      const accentMap = {
        warrior: '#f97316',
        ranger: '#34d399',
        mage: '#a855f7',
        paladin: '#fbbf24',
        necro: '#2dd4bf',
        assassin: '#f43f5e',
      };
      const accent = accentMap[cid] || cls.color || '#c89b3c';
      const SLOT_LABELS = {
        helm: '頭盔', armor: '胸甲', gloves: '手套', boots: '戰靴',
        weapon: '武器', offhand: '副手', amulet: '護符', ring: '戒指',
      };
      const leftSlots = ['helm', 'armor', 'gloves', 'boots'];
      const rightSlots = ['weapon', 'offhand', 'amulet', 'ring'];

      const stage = document.createElement('div');
      stage.className = 'd4-paperdoll-stage';
      stage.style.setProperty('--d4-accent', accent);
      stage.style.backgroundImage = `linear-gradient(180deg, rgba(10,9,14,0.48) 0%, rgba(10,9,14,0.22) 45%, rgba(8,7,12,0.88) 100%), url('./assets/ui/paperdoll/bg_${cid}.jpg?v=257')`;

      const buildSlotBox = (slotId) => {
        const item = state.equipment?.[slotId];
        const label = SLOT_LABELS[slotId] || EQUIP_SLOTS[slotId]?.label || slotId;
        const box = document.createElement('div');
        box.className = `d4-eq-slot${item ? ' is-equipped' : ' is-empty'}`;
        if (item) {
          const r = RARITIES[item.rarity] || RARITIES.common;
          box.style.borderColor = r.border;
          box.style.background = r.bg;
          box.style.boxShadow = `inset 0 0 12px ${r.border}55, 0 0 8px ${r.border}33`;
          const upgBadge = item.upgradeLevel > 0 ? `<span class="d4-slot-upg">+${item.upgradeLevel}</span>` : '';
          box.innerHTML = `
            <img class="d4-slot-item-img" src="${resolveItemIcon(item)}" alt="${item.name}" />
            ${upgBadge}
            <div class="d4-slot-name" style="color:${r.color}">${item.name}</div>
          `;
          box.onclick = () => this.renderItemInspector(item, true, state);
          box.onmouseenter = (e) => this.showCompareTooltip(e, item, true, state);
          box.onmousemove = (e) => this.moveCompareTooltip(e);
          box.onmouseleave = () => this.hideCompareTooltip();
        } else {
          box.innerHTML = `
            <img class="d4-slot-silhouette" src="./assets/ui/paperdoll/slot_${cid}_${slotId}.png?v=258" alt="${label}" />
            <div class="d4-slot-empty-lbl">${label}</div>
          `;
          box.onmouseenter = (e) => UniversalTooltip.showRich(e, {
            title: `${cls.name}・${label}槽位`,
            subtitle: '尚未穿戴裝備',
            icon: `./assets/ui/paperdoll/slot_${cid}_${slotId}.png?v=258`,
            color: accent,
            lines: ['從右側背包點擊裝備即可立即穿戴。'],
          });
          box.onmousemove = (e) => UniversalTooltip.move(e);
          box.onmouseleave = () => UniversalTooltip.hide();
        }
        return box;
      };

      const colL = document.createElement('div');
      colL.className = 'd4-col-stack';
      leftSlots.forEach((s) => colL.appendChild(buildSlotBox(s)));

      const center = document.createElement('div');
      center.className = 'd4-center-altar';
      const nickStr = state.nickname ? `${state.nickname}・` : '';
      center.innerHTML = `
        <div class="d4-hero-plate">
          <div class="d4-hero-name" style="color:${accent};">${nickStr}${cls.name}</div>
          <div class="d4-hero-sub">Lv.${state.level || 1} ｜ ⚔️ DPS ${formatNum(stats.dps || 0)}</div>
        </div>
        <div class="d4-hero-pedestal">
          <img class="d4-hero-sprite" src="${cls.spritePath}" alt="${cls.name}" />
        </div>
      `;

      // 底部橫向出戰靈寵專屬卡槽
      const eqPet = state.equippedPetId ? getPetDef(state.equippedPetId) : null;
      const eqRec = (state.pets || []).find((p) => p.petId === state.equippedPetId);
      const petStrip = document.createElement('div');
      petStrip.className = 'd4-pet-strip';
      if (eqPet) {
        const pr = getPetRarityMeta(eqPet.rarity);
        const sch = PET_SCHOOLS[eqPet.school];
        const upgStr = (eqRec?.upgradeLevel || 0) > 0 ? ` +${eqRec.upgradeLevel}` : '';
        petStrip.style.borderColor = pr.border;
        petStrip.innerHTML = `
          <img class="d4-pet-ico" src="${eqPet.icon}" alt="${eqPet.name}" />
          <div class="d4-pet-info">
            <div class="d4-pet-name" style="color:${pr.color};">${eqPet.name}${upgStr}</div>
            <div class="d4-pet-sch" style="color:${sch?.color || '#fde68a'};">${sch?.label || '出戰靈寵'}</div>
          </div>
        `;
        petStrip.onmouseenter = (e) => UniversalTooltip.showPet(e, eqPet, eqRec, state);
        petStrip.onmousemove = (e) => UniversalTooltip.move(e);
        petStrip.onmouseleave = () => UniversalTooltip.hide();
      } else {
        petStrip.innerHTML = `<span style="font-size:16px;opacity:0.6;">🐾</span><div class="d4-pet-info"><div class="d4-pet-name" style="color:#94a3b8;">尚未出戰靈寵</div><div class="d4-pet-sch" style="color:#64748b;">點擊開啟寵物欄</div></div>`;
      }
      petStrip.onclick = () => this.openDrawer('pets');
      center.appendChild(petStrip);

      const colR = document.createElement('div');
      colR.className = 'd4-col-stack';
      rightSlots.forEach((s) => colR.appendChild(buildSlotBox(s)));

      stage.appendChild(colL);
      stage.appendChild(center);
      stage.appendChild(colR);
      dollEl.appendChild(stage);
    }

    const statsEl = document.getElementById('char-stats-list');
    if (statsEl) {
      const resName = state.classId === 'warrior' ? '怒氣' : (state.classId === 'ranger' ? '精力' : (state.classId === 'paladin' ? '聖能' : (state.classId === 'necro' ? '魂能' : (state.classId === 'assassin' ? '影能' : '魔力'))));
      statsEl.innerHTML = `
        <div class="stat-row"><span>生命 / ${resName}上限</span><strong>${formatNum(stats.maxHp)} / ${formatNum(stats.maxMp || 100)}</strong></div>
        <div class="stat-row"><span>攻擊力 / 秒傷</span><strong>${formatNum(stats.atk)} / ${formatNum(stats.dps || 0)}</strong></div>
        <div class="stat-row"><span>攻擊間隔 / 回能</span><strong>${(stats.atkIntervalMs / 1000).toFixed(2)}s / ${(stats.mpRegenPerSec || 0).toFixed(1)}/s</strong></div>
        <div class="stat-row"><span>暴擊率 / 暴傷</span><strong>${stats.critRate}% / ${stats.critDmg}%</strong></div>
        <div class="stat-row"><span>護甲 / 閃避</span><strong>${formatNum(stats.armor)} / ${stats.dodge}%</strong></div>
        <div class="stat-row"><span>攻擊吸血 / 減傷</span><strong>${stats.lifesteal}% / ${Math.round(stats.dmgReducePct || 0)}%</strong></div>
        <div class="stat-row"><span>元素抗性</span><strong>${stats.res ? `${['fire', 'ice', 'lightning', 'poison'].map((e) => `<img src="./assets/story/ui/icon_elem_${e}.webp?v=399" alt="" style="width:16px;height:16px;vertical-align:-3px;">${stats.res[e]}%`).join(' ')}` : '—'}</strong></div>
        <div class="stat-row"><span>移動速度</span><strong>${stats.moveSpeed}</strong></div>
        <div class="stat-row"><span>金幣 / 掉寶</span><strong>+${stats.goldFind}% / +${stats.magicFind}%</strong></div>
        ${(stats.activeSets && stats.activeSets.length) ? `
          <div style="grid-column:1/-1;margin-top:6px;padding:8px 10px;border-radius:7px;background:rgba(22,163,74,0.14);border:1px solid rgba(34,197,94,0.45);font-size:11.5px;">
            <div style="color:#4ade80;font-weight:700;margin-bottom:4px;">🌿 已啟動綠色套裝效果</div>
            ${stats.activeSets.map((s) => `
              <div style="margin-top:3px;">
                <b style="color:#86efac;">${s.name} (${s.count}/4)</b>
                <div style="color:${s.count >= 2 ? '#bbf7d0' : '#64748b'};font-size:10.5px;">(2件) ${s.def.bonus2Desc}</div>
                <div style="color:${s.count >= 4 ? '#bbf7d0' : '#64748b'};font-size:10.5px;">(4件) ${s.def.bonus4Desc}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      `;
    }
  }

  // V338：撿取過濾規則面板與神話保底進度
  renderDropFilter(state) {
    const box = document.getElementById('drop-filter-box');
    if (!box) return;
    const f = ensureDropFilter(state);
    const rule = f.sets[f.active];
    const $ = (id) => document.getElementById(id);
    const send = (patch) => this.handlers.onSetDropFilter?.(patch);
    $('df-state').textContent = f.enabled ? `（啟用中：${rule.name}）` : '（未啟用）';
    const en = $('df-enabled'); en.checked = f.enabled; en.onchange = () => send({ enabled: en.checked });
    const slots = $('df-slots'); slots.innerHTML = '';
    for (let i = 0; i < RULE_SLOTS; i++) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = f.sets[i].name; b.className = i === f.active ? 'btn-gold-sm' : 'btn-ghost-sm';
      b.style.padding = '1px 8px'; b.onclick = () => send({ active: i });
      slots.appendChild(b);
    }
    $('df-reset').onclick = () => send({ resetRule: true });
    const mn = $('df-min'); mn.value = rule.minRarity; mn.onchange = () => send({ rule: { minRarity: mn.value } });
    const cl = $('df-class'); cl.checked = rule.keepClass; cl.onchange = () => send({ rule: { keepClass: cl.checked } });
    const pf = $('df-perfect'); pf.checked = rule.keepPerfect; pf.onchange = () => send({ rule: { keepPerfect: pf.checked } });
    const md = $('df-mode'); md.value = rule.needMode; md.onchange = () => send({ rule: { needMode: md.value } });
    const wrap = $('df-affixes'); wrap.innerHTML = '';
    const seen = new Set();
    for (const a of AFFIX_POOL) {
      if (seen.has(a.key)) continue; seen.add(a.key);
      const on = rule.needAffixes.includes(a.key);
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = a.label; b.className = on ? 'btn-gold-sm' : 'btn-ghost-sm';
      b.style.cssText = 'padding:0 6px;font-size:11px;';
      b.onclick = () => send({ rule: { needAffixes: on ? rule.needAffixes.filter((k) => k !== a.key) : [...rule.needAffixes, a.key].slice(0, 8) } });
      wrap.appendChild(b);
    }
    const pl = $('pity-line');
    if (pl) {
      const ps = state.playStats || {};
      const P = BALANCE.mythic.pity;
      const n = ps.mythicPity || 0;
      pl.textContent = `🌌 神話保底：${n}/${P.hard}（第 ${BALANCE.mythic.minStage} 關起的首領；${n > P.start ? `機率已提升 +${((n - P.start) * P.step * 100).toFixed(0)}%` : `${P.start} 次後開始提升`}）　已獲神話 ${ps.mythicTotal || 0} 件`;
    }
  }

  renderInventory(state) {
    const invCount = document.getElementById('inv-count');
    if (invCount) invCount.textContent = `${state.inventory.length}`;

    ['common', 'magic', 'rare'].forEach((rar) => {
      const cb = document.getElementById(`auto-salvage-${rar}`);
      if (cb) {
        cb.checked = !!state.autoSalvage[rar];
        cb.onchange = () => this.handlers.onToggleAutoSalvage(rar, cb.checked);
      }
    });

    this.renderDropFilter(state);

    const grid = document.getElementById('inventory-grid');
    grid.innerHTML = '';

    if (state.inventory.length === 0) {
      grid.innerHTML = '<div class="empty-tip">背包目前空空如也，英雄正在努力刷怪中...</div>';
      return;
    }

    state.inventory.forEach((item) => {
      const r = RARITIES[item.rarity];
      const equipped = state.equipment[item.slot];
      const delta = calcItemPower(item) - calcItemPower(equipped);
      const cell = document.createElement('div');
      cell.className = `inv-cell rarity-${item.rarity} ${this.selectedItemUid === item.uid ? 'selected' : ''}`;
      cell.style.borderColor = r.border;
      cell.style.background = r.bg;

      const badge = delta > 0 ? '<span class="power-up">▲</span>' : (delta < 0 ? '<span class="power-down">▼</span>' : '');
      cell.innerHTML = `
        <img class="inv-item-img" src="${resolveItemIcon(item)}" alt="${item.name}" />
        <div class="inv-lvl">${item.level}級</div>
        ${badge}
      `;
      cell.onclick = () => {
        this.selectedItemUid = item.uid;
        this.renderInventory(state);
        this.renderItemInspector(item, false, state);
      };
      cell.ondblclick = () => {
        this.hideCompareTooltip();
        this.handlers.onEquipItem(item.uid);
      };
      cell.onmouseenter = (e) => this.showCompareTooltip(e, item, false, state);
      cell.onmousemove = (e) => this.moveCompareTooltip(e);
      cell.onmouseleave = () => this.hideCompareTooltip();
      grid.appendChild(cell);
    });
  }

  renderItemInspector(item, isEquipped, state) {
    const box = document.getElementById('item-inspector');
    if (!item) {
      box.innerHTML = '<div class="empty-tip">點擊裝備或背包物品查看詳細詞條</div>';
      return;
    }
    const r = RARITIES[item.rarity];
    const equipped = state.equipment[item.slot];
    const myPower = calcItemPower(item);
    const eqPower = calcItemPower(equipped);
    const delta = myPower - eqPower;
    const deltaHtml = isEquipped
      ? '<span style="color:#94a3b8">(目前穿戴中)</span>'
      : (delta >= 0
        ? `<span style="color:#4ade80">▲ 戰力 +${delta}</span>`
        : `<span style="color:#f87171">▼ 戰力 ${delta}</span>`);

    const _ec = getEquipEnhanceCost(item, this.getState());
    const upgCost = _ec.gold;
    const upgMaxed = (item.upgradeLevel || 0) >= MAX_ENHANCE_LEVEL;
    const upgRate = Number(getEffectiveEnhanceRate(item).toFixed(1));
    const salvage = getSalvageReward(item);

    const affixesHtml = (item.affixes || []).map((a) =>
      `<li>+ ${a.label} ${a.value}${a.unit}</li>`
    ).join('');

    const reqKey = item.classReq || 'all';
    const reqInfo = CLASS_REQ_LABELS[reqKey] || CLASS_REQ_LABELS.all;
    const canWear = reqKey === 'all' || reqKey === (state.classId || 'warrior');
    const legHtml = item.legendaryEffect
      ? `<div class="leg-effect">★ 傳奇特效【${item.legendaryEffect.name}】：${item.legendaryEffect.desc}</div>`
      : '';
    let setHtml = '';
    if (item.rarity === 'set' && item.setId && SET_DEFINITIONS[item.setId]) {
      const sd = SET_DEFINITIONS[item.setId];
      const eqCnt = Object.values(state?.equipment || {}).filter((e) => e && e.rarity === 'set' && e.setId === item.setId).length;
      setHtml = `<div style="margin-top:6px;padding:6px 8px;border-radius:6px;background:rgba(22,163,74,0.14);border:1px solid rgba(34,197,94,0.45);font-size:11.5px;">
        <div style="color:#4ade80;font-weight:700;">❖ 套裝【${sd.name}】（已裝備 ${eqCnt}/4 件）</div>
        <div style="color:${eqCnt >= 2 ? '#86efac' : '#64748b'};">(2件套) ${sd.bonus2Desc}</div>
        <div style="color:${eqCnt >= 4 ? '#86efac' : '#64748b'};">(4件套) ${sd.bonus4Desc}</div>
      </div>`;
    }

    box.innerHTML = `
      <div class="insp-top">
        <img class="insp-icon-img" style="border-color:${r.border};background:${r.bg}" src="${resolveItemIcon(item)}" alt="${item.name}" />
        <div class="insp-top-text">
          <div class="insp-head" style="color:${r.color}">
            <span>[${r.label}] ${item.name}${item.upgradeLevel ? ` +${item.upgradeLevel}` : ''}</span>
            <span style="font-size:12px;">${deltaHtml}</span>
          </div>
          <div class="insp-meta">${item.subType || EQUIP_SLOTS[item.slot].label} • ${item.level} 級 • 戰力 ${myPower} • <span style="color:${canWear ? reqInfo.color : '#ef4444'};font-weight:700;">${reqInfo.label}</span></div>
          <div class="insp-base">基礎屬性：${STAT_LABELS[item.baseStat.key]} +${item.baseStat.value}</div>
        </div>
      </div>
      <ul class="insp-affixes">${affixesHtml || '<li style="color:#64748b">無額外詞條</li>'}</ul>
      ${legHtml}${setHtml}
      <div class="insp-actions">
        ${isEquipped ? '' : `<button id="insp-equip" class="btn-primary" ${!canWear ? 'disabled' : ''}>${canWear ? '穿戴裝備' : '職業不符'}</button>`}
        <button id="insp-upgrade" class="btn-secondary" ${upgMaxed ? 'disabled' : ''} title="成功率 ${upgRate}%">${upgMaxed ? `已達 +${MAX_ENHANCE_LEVEL}` : `${(item.upgradeLevel || 0) >= 10 ? '突破' : '強化'} +${(item.upgradeLevel || 0) + 1}（${upgRate}%）💰${upgCost.toLocaleString()}${_ec.dust ? ` ✨${_ec.dust.toLocaleString()}` : ''}`}</button>
        ${isEquipped ? '' : `<button id="insp-salvage" class="btn-danger">分解 (+${salvage.gold}金 / +${salvage.dust}粉)</button>`}
      </div>
    `;

        // v239: 在裝備檢視器底部注入「⚒️ 鐵匠流派淬火鍛造」操作列
    const tWrap = document.createElement('div');
    tWrap.style.cssText = 'margin-top:8px;padding-top:7px;border-top:1px dashed rgba(94,234,212,0.35);';
    const remT = Math.max(0, 5 - (item.temperCount || 0));
    tWrap.innerHTML = `
      <div style="font-size:11px;font-weight:800;color:#5eead4;margin-bottom:5px;">⚒️ 鐵匠流派淬火（剩餘 ${remT}/5 次 • 45 粉塵）</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;">
        ${Object.values(TEMPERING_MANUALS).map((m) => `<button type="button" class="btn-ghost-sm" data-temper-man="${m.id}" ${remT > 0 && (state.dust || 0) >= m.dustCost ? '' : 'disabled style="opacity:0.45;"'}>${m.name}</button>`).join('')}
      </div>
    `;
    box.appendChild(tWrap);
    tWrap.querySelectorAll('[data-temper-man]').forEach((tb) => {
      tb.onclick = () => {
        const res = temperItem(item, tb.dataset.temperMan);
        if (!res.ok) return;
        state.dust = Math.max(0, (state.dust || 0) - res.dustCost);
        this.renderItemInspector(item, isEquipped, state);
        window.__IDLE_ARPG_BRIDGE__?.saveNow?.();
      };
    });

    document.getElementById('insp-equip')?.addEventListener('click', () => this.handlers.onEquipItem(item.uid));
    document.getElementById('insp-upgrade')?.addEventListener('click', () => this.handlers.onUpgradeItem(item.uid, isEquipped, upgCost));
    document.getElementById('insp-salvage')?.addEventListener('click', () => this.handlers.onSalvageItem(item.uid));
  }

  renderUpgrades(state) {
    const list = document.getElementById('gold-upgrades-list');
    const defs = [
      { key: 'atk',   name: '磨礪武器', desc: '每級基礎攻擊 +3.5' },
      { key: 'hp',    name: '強健體魄', desc: '每級最大生命 +20' },
      { key: 'crit',  name: '弱點洞悉', desc: '每級暴擊率 +1.4%' },
      { key: 'speed', name: '迅捷身法', desc: '每級攻擊速度 +3.5%' },
    ];
    list.innerHTML = '';
    defs.forEach((d) => {
      const lvl = state.upgrades[d.key] || 0;
      const cost = getUpgradeCost(d.key, lvl);
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML = `
        <div>
          <div class="upg-name">${d.name} <span class="upg-lvl">等級 ${lvl}</span></div>
          <div class="upg-desc">${d.desc}</div>
        </div>
        <button class="btn-primary" ${state.gold < cost ? 'disabled' : ''}>💰 ${formatNum(cost)}</button>
      `;
      row.querySelector('button').onclick = () => this.handlers.onBuyUpgrade(d.key);
      list.appendChild(row);
    });
  }

  renderSkillTree(state) {
    const box = document.getElementById('skill-tree-container');
    if (!box) return;
    const sp = state.skillPoints || 0;
    const tree = state.skillTree || {};
    const cid = state.classId || 'warrior';
    const cls = CLASSES[cid] || { name: cid, color: '#fde68a' };
    const book = cid === 'warrior' ? WARRIOR_SKILLS : (cid === 'ranger' ? RANGER_SKILLS : (cid === 'paladin' ? PALADIN_SKILLS : (cid === 'necro' ? NECRO_SKILLS : (cid === 'assassin' ? ASSASSIN_SKILLS : MAGE_SKILLS))));
    const skills = Object.values(book);
    if (!state.equippedSkillsByClass) state.equippedSkillsByClass = {};
    if (!Array.isArray(state.equippedSkillsByClass[cid])) state.equippedSkillsByClass[cid] = [];
    while (state.equippedSkillsByClass[cid].length < 6) state.equippedSkillsByClass[cid].push(null);
    const eq5 = state.equippedSkillsByClass[cid];

    // 依暗黑 4 五大階層自動分組 16 招技能
    const TIERS = [
      { id: 'primer',    label: 'T1 基礎產能與起手技', match: (r) => r === 'primer' || r === 'buff' },
      { id: 'core',      label: 'T2 流派核心輸出技',   match: (r) => r === 'core' },
      { id: 'defensive', label: 'T3 防禦、位移與控場', match: (r) => r === 'defensive' },
      { id: 'tactical',  label: 'T4 精通、領域與召喚', match: (r) => r === 'tactical' },
      { id: 'ultimate',  label: 'T5 終極毀滅大招',     match: (r) => r === 'ultimate' },
    ];
    const used = new Set();
    const grouped = TIERS.map((t) => {
      const list = skills.filter((sk) => {
        if (used.has(sk.id)) return false;
        const role = SKILL_BUILD_SPECS[sk.id]?.role || 'core';
        if (t.match(role)) { used.add(sk.id); return true; }
        return false;
      });
      return { ...t, list };
    });
    const leftover = skills.filter((sk) => !used.has(sk.id));
    if (leftover.length) grouped[1].list.push(...leftover);

    const ksList = KEYSTONE_PASSIVES[cid] || [];
    const curKs = getActiveKeystone(state, cid);

    box.innerHTML = `
      <div class="v238-st-board">
        <div class="v238-st-topbar">
          <div>
            <div style="font-size:14.5px;font-weight:900;color:${cls.color || '#fde68a'};">✦ 【${cls.name}】深淵星盤技能樹（共 ${skills.length} 招主動＋${ksList.length} 關鍵被動）</div>
            <div style="font-size:11.5px;color:#cbd5e1;margin-top:2px;">可用技能點：<b style="color:#4ade80;font-size:14px;">${sp}</b> ｜ 滑鼠移上預覽詳細數值 • 點「+1」升級解鎖 Lv.2/4/6/8 專精 • 點「裝」快速換招</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="v238-st-mini-btn" id="v238-open-spec-from-tree">⚡ 4 階專精分支</button>
            <button type="button" class="v238-st-mini-btn" id="v238-reset-tree-btn">洗點重置</button>
          </div>
        </div>

        ${grouped.map((g) => g.list.length ? `
          <div class="v238-st-tier">
            <div class="v238-st-tier-lbl"><span>${g.label}</span><span style="opacity:.75;">${g.list.length} 招</span></div>
            <div class="v238-st-row">
              ${g.list.map((sk) => {
                const lv = Math.max(1, Number(tree[sk.treeNodeId] || 1));
                const eqIdx = eq5.indexOf(sk.id);
                return `
                  <div class="v238-st-node ${eqIdx >= 0 ? 'is-equipped' : ''}" data-st-sk="${sk.id}">
                    ${eqIdx >= 0 ? `<span class="v238-st-slotbadge">槽${eqIdx + 1}</span>` : ''}
                    <span class="v238-st-lv">Lv.${lv}</span>
                    <img src="${sk.icon}" alt="${sk.name}" />
                    <div class="v238-st-name">${sk.name}</div>
                    <div class="v238-st-acts">
                      <button type="button" class="v238-st-mini-btn" data-st-up="${sk.treeNodeId}" ${sp > 0 && lv < SKILL_MAX_LEVEL ? '' : 'disabled style="opacity:0.4;"'}>+1</button>
                      <button type="button" class="v238-st-mini-btn" data-st-eq="${sk.id}">裝</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : '').join('')}

        ${ksList.length ? `
          <div class="v238-st-tier" style="border-color:rgba(244,63,94,0.45);">
            <div class="v238-st-tier-lbl" style="color:#fda4af;"><span>💎 T6 終局關鍵被動（${ksList.length} 選 1）</span><span>啟用：${curKs?.name || ''}</span></div>
            <div class="v238-st-row">
              ${ksList.map((ks) => `
                <button type="button" class="v238-st-node ${curKs?.id === ks.id ? 'is-equipped' : ''}" data-st-ks="${ks.id}">
                  <img src="${ks.icon}" style="border-color:${ks.color};" alt="${ks.name}" />
                  <div class="v238-st-name" style="color:${ks.color};">${ks.name}</div>
                  <div style="font-size:9px;color:#94a3b8;">${ks.badge}${curKs?.id === ks.id ? ' ✓' : ''}</div>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    box.querySelector('#v238-open-spec-from-tree')?.addEventListener('click', () => window.__SKILL_SPEC_MODAL__?.open?.());
    box.querySelector('#v238-reset-tree-btn')?.addEventListener('click', () => this.handlers.onResetSkillTree?.());

    box.querySelectorAll('[data-st-sk]').forEach((node) => {
      const sk = book[node.dataset.stSk];
      const lv = Math.max(1, Number(tree[sk?.treeNodeId] || 1));
      node.addEventListener('mouseenter', (ev) => UniversalTooltip.showSkill(ev, sk, lv, '點擊「+1」升級；點擊「裝」選擇快捷槽位'));
      node.addEventListener('mousemove', (ev) => UniversalTooltip.move(ev));
      node.addEventListener('mouseleave', () => UniversalTooltip.hide());
    });

    box.querySelectorAll('[data-st-up]').forEach((b) => {
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const nid = b.dataset.stUp;
        if ((state.skillPoints || 0) <= 0) return;
        if (!state.skillTree) state.skillTree = {};
        const cur = Math.max(1, Number(state.skillTree[nid] || 1));
        if (cur >= SKILL_MAX_LEVEL) return;
        const wasUnlearned = !(Number(state.skillTree[nid]) > 0);
        state.skillTree[nid] = cur + 1;
        state.skillPoints = Math.max(0, (state.skillPoints || 0) - 1);
        // V334 (D5)：第一次學會的技能，若技能欄有空格就自動裝上（只補空格，不會頂掉已裝的技能）
        if (wasUnlearned) {
          const learned = Object.values(book).find((s) => s.treeNodeId === nid);
          const cur5 = state.equippedSkillsByClass?.[cid];
          if (learned && Array.isArray(cur5) && !cur5.includes(learned.id)) {
            const empty = cur5.slice(0, 3).findIndex((x) => !x); // 介面只有 3 個技能槽
            if (empty >= 0) { cur5[empty] = learned.id; window.__IDLE_ARPG_BRIDGE__?.addLog?.(`⚡ 新技能【${learned.name}】已自動裝上技能欄 ${empty + 1}`, 'system'); }
          }
        }
        this.renderSkillTree(state);
        this.renderDockSkillSlots(state);
        window.__IDLE_ARPG_BRIDGE__?.saveNow?.();
      });
    });

    box.querySelectorAll('[data-st-eq]').forEach((b) => {
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const skId = b.dataset.stEq;
        // 自動找空槽，若全滿則開啟槽 1 快換或輪替裝備
        let targetSlot = eq5.findIndex((x) => !x);
        if (targetSlot < 0) {
          this.openQuickSwapPopover(0, b, state);
          return;
        }
        const prev = eq5.indexOf(skId);
        if (prev >= 0) eq5[prev] = null;
        eq5[targetSlot] = skId;
        this.renderDockSkillSlots(state);
        this.renderSkillTree(state);
        window.__IDLE_ARPG_BRIDGE__?.saveNow?.();
      });
    });

    box.querySelectorAll('[data-st-ks]').forEach((b) => {
      const ks = ksList.find((x) => x.id === b.dataset.stKs);
      b.addEventListener('mouseenter', (ev) => UniversalTooltip.showRich(ev, {
        title: `💎 ${ks.name} [${ks.badge}]`,
        subtitle: '終局關鍵被動（同時僅能啟用 1 個）',
        icon: ks.icon,
        color: ks.color,
        lines: [ks.desc],
        footer: '左鍵點擊立即切換啟用此關鍵被動',
      }));
      b.addEventListener('mousemove', (ev) => UniversalTooltip.move(ev));
      b.addEventListener('mouseleave', () => UniversalTooltip.hide());
      b.addEventListener('click', () => {
        if (!state.activeKeystone) state.activeKeystone = {};
        state.activeKeystone[cid] = ks.id;
        this.renderSkillTree(state);
        window.__IDLE_ARPG_BRIDGE__?.saveNow?.();
      });
    });
  }

  renderPets(state) {
    this._bindBagSubTabs();
    const targets = [document.getElementById('pets-container'), document.getElementById('bag-pets-container')].filter(Boolean);
    if (!targets.length) return;
    for (const box of targets) this._renderPetsInto(box, state);
  }

  _bindBagSubTabs() {
    if (this._bagSubBound) return;
    const bar = document.getElementById('bag-subtab-bar');
    if (!bar) return;
    this._bagSubBound = true;
    bar.querySelectorAll('.bag-sub-btn').forEach((btn) => {
      btn.onclick = () => {
        const sub = btn.dataset.bagsub;
        bar.querySelectorAll('.bag-sub-btn').forEach((b) => {
          const act = b.dataset.bagsub === sub;
          b.classList.toggle('active', act);
          b.className = `${act ? 'btn-gold-sm' : 'btn-ghost-sm'} bag-sub-btn${act ? ' active' : ''}`;
        });
        document.getElementById('bag-pane-gear')?.classList.toggle('hidden', sub !== 'gear');
        document.getElementById('bag-pane-pets')?.classList.toggle('hidden', sub !== 'pets');
      };
    });
  }

  _renderPetsInto(box, state) {
    const pets = state.pets || [];
    const eqId = state.equippedPetId;
    const eqPet = eqId ? getPetDef(eqId) : null;
    const eqRec = pets.find((x) => x.petId === eqId);
    const eqUpg = eqRec?.upgradeLevel || 0;
    const eqSch = eqPet ? PET_SCHOOLS[eqPet.school] : null;
    const eqRar = eqPet ? getPetRarityMeta(eqPet.rarity) : null;
    const codex = getPetCodexInfo(pets, codexIds(state));
    const pickR = getPetPickupRadius(eqPet, eqUpg);
    const activeSub = this._petPanelTab || 'owned';
    if (!box._v232PetTipBound) {
      box._v232PetTipBound = true;
      box.addEventListener('mouseover', (e) => {
        const card = e.target?.closest?.('[data-pet-id]');
        if (!card) return;
        const pid = card.dataset.petId;
        const def = getPetDef(pid);
        if (!def) return;
        const stNow = window.__IDLE_ARPG_BRIDGE__?.getState?.() || state;
        const rec = (stNow.pets || []).find((p) => p.petId === pid);
        UniversalTooltip.showPet(e, def, rec, stNow);
      });
      box.addEventListener('mouseout', (e) => {
        const card = e.target?.closest?.('[data-pet-id]');
        if (card && (!e.relatedTarget || !card.contains(e.relatedTarget))) UniversalTooltip.hide();
      });
    }

    box.innerHTML = `
      <div style="padding:10px;border-radius:8px;background:rgba(18,14,18,0.92);border:1px solid ${eqRar ? eqRar.border : '#64748b'};margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
          <b style="color:#fde68a;">🐾 目前出戰寵物</b>
          <span style="font-size:11.5px;color:#38bdf8;">✨ 精華：<b>${state.petEssence || 0}</b> ｜ 🛡️ 保護石：<b>${state.protectStones || 0}</b></span>
        </div>
        ${eqPet ? `
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:52px;height:52px;display:flex;align-items:center;justify-content:center;border-radius:8px;background:${eqRar.bg};border:1.5px solid ${eqRar.border};overflow:hidden;flex-shrink:0;"><img src="${eqPet.icon}" alt="${eqPet.name}" style="width:46px;height:46px;object-fit:contain;" /></div>
            <div style="flex:1;min-width:0;">
              <div><b style="color:${eqRar.color};">[${eqRar.label}] ${eqPet.name}${eqUpg > 0 ? ` +${eqUpg}` : ''}</b> <span style="font-size:11px;color:${eqSch.color};">・${eqSch.label}</span></div>
              <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${eqPet.desc}</div>
              <div style="font-size:10.5px;color:#86efac;margin-top:3px;">⚡ 衍生威力 ×${(1 + eqUpg * 0.18).toFixed(2)} ｜ 🧲 協同拾取 ${pickR}px ｜ 📖 圖鑑增傷 +${codex.bonusPct}%</div>
            </div>
            <button type="button" class="btn-ghost-sm btn-unequip-pet">卸下</button>
          </div>
        ` : '<div style="font-size:12px;color:#94a3b8;">尚未出戰寵物（出戰後會跟隨於英雄身旁並觸發技能衍生特效與擴大拾取）</div>'}
        <label style="display:flex;align-items:center;gap:6px;margin-top:7px;font-size:11px;color:#86efac;"><input type="checkbox" class="chk-pet-protect" ${(state.protectStones || 0) > 0 ? 'checked' : 'disabled'} /> +6 以上強化失敗使用保護石防降階（+6:40% +7:30% +8:20% +9:10% +10:1%；+11 起為突破，成功率 6%→0.5%，連續失敗會累積保底）</label>
        <div style="margin-top:8px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn-gold-sm btn-summon-pet" style="flex:1;" ${(state.petEssence || 0) < 30 ? 'disabled' : ''}>✨ 召喚寵物 (30精華)</button>
          <button type="button" class="btn-ghost-sm btn-salvage-dup-pets" title="保留每種最高階的 1 隻，分解多餘重複寵物">🧹 一鍵分解重複</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
        <button type="button" class="${activeSub === 'owned' ? 'btn-gold-sm' : 'btn-ghost-sm'} pet-sub-btn" data-petsub="owned">🐾 持有寵物 (${pets.length})</button>
        <button type="button" class="${activeSub === 'codex' ? 'btn-gold-sm' : 'btn-ghost-sm'} pet-sub-btn" data-petsub="codex">📖 完整圖鑑 (${codex.count}/${codex.total})</button>
      </div>

      ${activeSub === 'owned' ? `
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${pets.map((p) => {
            const def = getPetDef(p.petId) || PET_CATALOG[0];
            const rar = getPetRarityMeta(def.rarity);
            const sch = PET_SCHOOLS[def.school];
            const isEq = eqId === def.id;
            const lv = p.upgradeLevel || 0;
            const rate = Number(getEffectiveEnhanceRate(p).toFixed(1));
            const { gold, essence } = getPetEnhanceCost(p);
            const canEnh = lv < MAX_ENHANCE_LEVEL && (state.gold || 0) >= gold && (state.petEssence || 0) >= essence;
            return `
              <div style="display:flex;align-items:center;gap:7px;padding:7px 9px;border-radius:7px;background:${isEq ? 'rgba(120,53,15,0.28)' : 'rgba(14,11,15,0.85)'};border:1px solid ${isEq ? '#f59e0b' : rar.border};">
                <div style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;border-radius:6px;background:${rar.bg};border:1px solid ${rar.border};overflow:hidden;flex-shrink:0;"><img src="${def.icon}" alt="${def.name}" style="width:36px;height:36px;object-fit:contain;" /></div>
                <div style="flex:1;min-width:0;">
                  <div style="font-size:12.5px;"><b style="color:${rar.color};">[${rar.label}] ${def.name}${lv > 0 ? ` +${lv}` : ''}</b> <span style="font-size:10.5px;color:${sch.color};">${sch.label}</span></div>
                  <div style="font-size:10.5px;color:#94a3b8;">${def.desc}</div>
                </div>
                <button type="button" class="btn-gold-sm" data-enh-pet="${p.uid}" ${canEnh ? '' : 'disabled'} title="消耗 ${gold} 金幣 + ${essence} 精華">${lv >= MAX_ENHANCE_LEVEL ? `+${MAX_ENHANCE_LEVEL}滿` : `${lv >= 10 ? '🌟突破' : '⚒️'}+${lv + 1}(${rate}%)`}</button>
                <button type="button" class="btn-gold-sm" data-equip-pet="${def.id}">${isEq ? '出戰中' : '出戰'}</button>
                <button type="button" class="btn-ghost-sm" data-salvage-pet="${p.uid}">分解</button>
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <div style="padding:7px 9px;margin-bottom:8px;border-radius:7px;background:rgba(14,11,16,0.9);border:1px solid rgba(251,191,36,0.35);font-size:11px;color:#e2d5be;">
          🏆 收集里程碑（全寵物衍生傷害）：
          <span style="color:${codex.count >= 5 ? '#4ade80' : '#64748b'};">5隻(+10%)</span>・
          <span style="color:${codex.count >= 10 ? '#4ade80' : '#64748b'};">10隻(+25%)</span>・
          <span style="color:${codex.count >= 20 ? '#4ade80' : '#64748b'};">20隻(+50%)</span>・
          <span style="color:${codex.count >= 30 ? '#4ade80' : '#64748b'};">30隻(+100%)</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          ${PET_CATALOG.map((def) => {
            const has = codex.unlockedSet.has(def.id);
            const rar = getPetRarityMeta(def.rarity);
            const sch = PET_SCHOOLS[def.school];
            return `
              <div style="display:flex;align-items:center;gap:7px;padding:6px 8px;border-radius:7px;background:rgba(14,11,15,0.88);border:1px solid ${has ? rar.border : 'rgba(100,116,139,0.28)'};opacity:${has ? 1 : 0.62};">
                <div style="width:36px;height:36px;display:flex;align-items:center;justify-content:center;border-radius:6px;background:${rar.bg};flex-shrink:0;overflow:hidden;">
                  <img src="${def.icon}" alt="${def.name}" style="width:32px;height:32px;object-fit:contain;${has ? '' : 'filter:brightness(0) invert(0.25);'}" />
                </div>
                <div style="min-width:0;flex:1;">
                  <div style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><b style="color:${rar.color};">${has ? def.name : '???'}</b></div>
                  <div style="font-size:10px;color:${sch.color};">[${rar.label}] ${sch.label}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    `;

    box.querySelector('.btn-unequip-pet')?.addEventListener('click', () => this.handlers.onEquipPet?.(null));
    box.querySelector('.btn-summon-pet')?.addEventListener('click', () => this.handlers.onSummonPet?.());
    box.querySelector('.btn-salvage-dup-pets')?.addEventListener('click', () => this.handlers.onSalvageDupPets?.());
    box.querySelectorAll('.pet-sub-btn').forEach((b) => {
      b.onclick = () => { this._petPanelTab = b.dataset.petsub; this.renderPets(state); };
    });
    box.querySelectorAll('[data-enh-pet]').forEach((b) => {
      b.onclick = () => this.handlers.onEnhancePet?.(b.dataset.enhPet, !!box.querySelector('.chk-pet-protect')?.checked);
    });
    box.querySelectorAll('[data-equip-pet]').forEach((b) => {
      b.onclick = () => this.handlers.onEquipPet?.(b.dataset.equipPet);
    });
    box.querySelectorAll('[data-salvage-pet]').forEach((b) => {
      b.onclick = () => this.handlers.onSalvagePet?.(b.dataset.salvagePet);
    });
  }

  renderSkillSelectPanel(state) {
    const box = document.getElementById('skill-select-container');
    if (!box) return;
    const cid = state.classId || 'warrior';
    const book = cid === 'warrior' ? WARRIOR_SKILLS : (cid === 'ranger' ? RANGER_SKILLS : (cid === 'paladin' ? PALADIN_SKILLS : (cid === 'necro' ? NECRO_SKILLS : (cid === 'assassin' ? ASSASSIN_SKILLS : MAGE_SKILLS))));

    if (!book) {
      box.innerHTML = `<div class="empty-tip">目前「狂戰士」與「暗影遊俠」已實裝 4 大技能配置頁，秘法師將於下一階段補齊。</div>`;
      return;
    }

    const eq = state.equippedSkillsByClass?.[cid] || [];
    const acRules = getAutoCastRules(state, cid);
    const keys = ['Space', 'E', 'R'];

    let slotsHtml = '<div class="section-subtitle">目前已裝備主動技能（掛機自動輪替／可按快捷鍵施放）</div><div class="equipped-skills-row">';
    for (let i = 0; i < 3; i++) {
      const sk = eq[i] ? book[eq[i]] : null;
      slotsHtml += `
        <div class="eq-sk-box">
          <div class="eq-sk-key">槽位 ${i + 1} [${keys[i]}]</div>
          ${sk
            ? `<img src="${sk.icon}" alt="${sk.name}" /><strong>${sk.name}</strong>`
            : `<span style="color:#64748b;font-size:12px;">空欄位</span>`}
          ${sk ? `<div class="ac-rule" style="margin-top:6px;display:flex;flex-direction:column;gap:3px;font-size:11px;">
            <select class="ac-cond" data-ac-slot="${i}" title="自動施放條件（只影響掛機自動施放，手動按鍵不受限）" style="background:#111827;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:2px;">${AUTOCAST_CONDS.map((c) => `<option value="${c.id}" ${acRules[i].cond === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}</select>
            <select class="ac-prio" data-ac-slot="${i}" title="自動施放優先序" style="background:#111827;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:2px;">${AUTOCAST_PRIOS.map((p) => `<option value="${p.id}" ${acRules[i].prio === p.id ? 'selected' : ''}>${p.label}</option>`).join('')}</select>
          </div>` : ''}
        </div>
      `;
    }
    slotsHtml += '</div>';

    // V336：符文（裝備選單與背包／合成）
    const rs = ensureRunes(state);
    const bagKeys = Object.keys(rs.bag).sort((a, b) => parseRuneKey(b).tier - parseRuneKey(a).tier || a.localeCompare(b));
    const runeCols = [0, 1, 2].map((i) => {
      const sk = eq[i] ? book[eq[i]] : null;
      if (!sk) return '';
      const role = SKILL_BUILD_SPECS[sk.id]?.role;
      const cur = rs.equipped[cid]?.[sk.id] || '';
      const opts = bagKeys.filter((k) => runeFitsRole(parseRuneKey(k).id, role)).map((k) => `<option value="${k}">${runeLabel(k)} ×${rs.bag[k]}</option>`).join('');
      return `<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#cbd5e1;margin:3px 0;"><span style="min-width:110px;">${sk.name}</span>
        <select class="rune-sel" data-rune-skill="${sk.id}" data-rune-role="${role || ''}" style="background:#111827;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:2px;max-width:230px;">
          <option value="">（不裝符文）</option>${cur ? `<option value="${cur}" selected>${runeLabel(cur)}（已裝）</option>` : ''}${opts}
        </select></label>`;
    }).join('');
    const bagHtml = bagKeys.length ? bagKeys.map((k) => {
      const pr = parseRuneKey(k); const def = RUNES[pr.id];
      const eff = runeEffect(k);
      const effTxt = [eff.dmgPct && `傷害${eff.dmgPct > 0 ? '+' : ''}${eff.dmgPct.toFixed(1)}%`, eff.cdPct && `冷卻${eff.cdPct > 0 ? '-' : '+'}${Math.abs(eff.cdPct).toFixed(1)}%`, eff.overpowerPct && `強力+${eff.overpowerPct.toFixed(1)}%`, eff.luckyPct && `幸運+${eff.luckyPct.toFixed(1)}%`, eff.addStatus && `附加${eff.addStatus}`].filter(Boolean).join('、');
      const canFuse = rs.bag[k] >= RUNE_FUSE_COST && pr.tier < RUNE_MAX_TIER;
      return `<div style="display:flex;align-items:center;gap:8px;font-size:12px;padding:3px 6px;border:1px solid ${RUNE_TIER_COLORS[pr.tier]}66;border-radius:5px;margin:2px 0;">
        <b style="color:${RUNE_TIER_COLORS[pr.tier]};min-width:150px;">${runeLabel(k)} ×${rs.bag[k]}</b><span style="color:#94a3b8;flex:1;">${def.group}｜${effTxt}${def.roles === 'support' ? '｜限輔助技能' : ''}</span>
        <button type="button" class="btn-secondary" data-rune-fuse="${k}" ${canFuse ? '' : 'disabled'} title="${RUNE_FUSE_COST} 個合成 1 個高一階的隨機符文">合成</button></div>`;
    }).join('') : '<div style="color:#64748b;font-size:12px;">還沒有符文。首領有 10% 機率掉落，小怪約 0.5%。</div>';
    const runeHtml = `<div class="section-subtitle">🔶 符文（每個技能最多 1 個，影響掛機與手動施放；${RUNE_FUSE_COST} 個同符文可合成高一階）</div>
      <div class="rune-panel" style="padding:6px 8px;border:1px solid rgba(251,191,36,0.3);border-radius:8px;background:rgba(15,12,6,0.5);margin-bottom:8px;">${runeCols || '<div style="color:#64748b;font-size:12px;">先裝備技能才能裝符文。</div>'}
      <div style="margin-top:6px;border-top:1px dashed rgba(148,163,184,0.3);padding-top:6px;">${bagHtml}</div></div>`;

    // V337：職業第二機制（輪迴達標解鎖）
    const rbN = Number(state.rebirthCount) || 0;
    const secCur = getSecondMechanic(state, cid);
    const secHtml = `<div class="section-subtitle">🌀 職業第二機制「秘傳」（輪迴 1／5／10 次分別解鎖一個，同時只能啟用 1 個；目前輪迴 ${rbN} 次）</div>
      <div class="second-mech" style="display:grid;gap:6px;margin-bottom:8px;">${(SECOND_MECHANIC[cid] || []).map((o) => {
        const locked = rbN < o.need; const on = secCur?.id === o.id;
        return `<button type="button" data-second="${o.id}" ${locked ? 'disabled' : ''} style="text-align:left;padding:7px 10px;border-radius:7px;border:1px solid ${on ? o.color : 'rgba(148,163,184,0.3)'};background:${on ? 'rgba(30,41,59,0.95)' : 'rgba(15,23,42,0.6)'};color:#e2e8f0;cursor:${locked ? 'not-allowed' : 'pointer'};opacity:${locked ? 0.5 : 1};">
          <b style="color:${o.color};">${o.name}</b> <small style="opacity:.8;">[${o.badge}]</small> ${on ? '✓ 啟用中' : (locked ? `🔒 需輪迴 ${o.need} 次` : '')}
          <div style="font-size:11.5px;color:#94a3b8;margin-top:2px;">${describeSecond(o)}</div></button>`;
      }).join('')}</div>`;

    let listHtml = '<div class="section-subtitle">職業技能庫（需先於「🌳 技能樹」解鎖對應節點）</div><div class="skill-library-list">';
    Object.values(book).forEach((sk) => {
      const lvl = state.skillTree?.[sk.treeNodeId] || 0;
      const unlocked = lvl > 0;
      listHtml += `
        <div class="sk-lib-card ${unlocked ? '' : 'locked'}">
          <img class="sk-lib-icon" src="${sk.icon}" alt="${sk.name}" />
          <div class="sk-lib-body">
            <div class="sk-lib-head">
              <strong>${sk.name}</strong>
              <span style="color:${unlocked ? '#fde047' : '#64748b'};font-size:12px;">
                ${unlocked ? `等級 ${lvl} • ${TIER_LABEL[classifySkillTier(sk.id, -1)]} • 冷卻 ${(effectiveCooldownMs(sk.cooldownMs, classifySkillTier(sk.id, -1), (state?.classId || null), (Number(window.__IDLE_ARPG_BRIDGE__?.getStats?.()?.cdrMult) || 1), BALANCE.cd) / 1000).toFixed(1)}s` : '尚未解鎖'}
              </span>
            </div>
            <div class="sk-lib-desc">${sk.desc}</div>
            <div class="sk-lib-detail">${sk.getDetail(effSkillLevel(Math.max(1, lvl)))}</div>
            <div class="sk-lib-actions">
              ${[0, 1, 2].map((sIdx) => `
                <button class="btn-secondary btn-eq-sk" data-slot="${sIdx}" data-skill="${sk.id}" ${!unlocked ? 'disabled' : ''}>
                  ${eq[sIdx] === sk.id ? `✓ 已裝槽${sIdx + 1}` : `裝入槽 ${sIdx + 1}`}
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    });
    listHtml += '</div>';

    box.innerHTML = slotsHtml + runeHtml + secHtml + listHtml;
    box.querySelectorAll('[data-second]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.second;
        const on = getSecondMechanic(state, cid)?.id === id;
        if (setSecondMechanic(state, cid, on ? null : id)) window.__IDLE_ARPG_BRIDGE__?.saveNow?.();
        this.renderSkillSelectPanel(state);
      };
    });
    box.querySelectorAll('select.rune-sel').forEach((sel) => {
      sel.onchange = () => {
        const r = equipRune(state, cid, sel.dataset.runeSkill, sel.value || null, sel.dataset.runeRole);
        if (r.ok) window.__IDLE_ARPG_BRIDGE__?.saveNow?.();
        this.renderSkillSelectPanel(state);
      };
    });
    box.querySelectorAll('[data-rune-fuse]').forEach((btn) => {
      btn.onclick = () => {
        const r = fuseRune(state, btn.dataset.runeFuse);
        if (r.ok) { window.__IDLE_ARPG_BRIDGE__?.addLog?.(`🔶 符文合成成功：獲得 ${runeLabel(r.result)}`, 'loot'); window.__IDLE_ARPG_BRIDGE__?.saveNow?.(); }
        this.renderSkillSelectPanel(state);
      };
    });
    box.querySelectorAll('.btn-eq-sk').forEach((btn) => {
      btn.onclick = () => this.handlers.onEquipSkill(Number(btn.dataset.slot), btn.dataset.skill);
    });
    box.querySelectorAll('select.ac-cond, select.ac-prio').forEach((sel) => {
      sel.onchange = () => {
        const slot = Number(sel.dataset.acSlot);
        const patch = sel.classList.contains('ac-cond') ? { cond: sel.value } : { prio: sel.value };
        if (setAutoCastRule(state, cid, slot, patch)) window.__IDLE_ARPG_BRIDGE__?.saveNow?.();
      };
    });
  }

  renderRebirthPanel(state) {
    const box = document.getElementById('rebirth-container');
    if (!box) return;
    const gain = calcRebirthCrystals(state.maxStageReached || 1, state.abyssTier || 0);
    const crystals = state.soulCrystals || 0;

    box.innerHTML = `
      <div class="rebirth-card">
        <h3>🌀 深淵輪迴（永久轉生）</h3>
        <p class="rebirth-desc">通關第 10 關後即可進行深淵輪迴。輪迴會重置<strong>等級、金幣、技能點與當前關卡</strong>，並<strong>保留所有已裝備與背包道具</strong>，換取永久性的深淵魂晶倍率！</p>
        <div class="rebirth-stats">
          <div>目前輪迴次數：<strong>${state.rebirthCount || 0} 次</strong></div>
          <div>持有深淵魂晶：<strong>🔮 ${formatNum(crystals)}</strong></div>
          <div>當前永久加成：<strong style="color:#4ade80">攻擊與生命 +${Math.round((crystalPowerMult(crystals) - 1) * 100)}%${crystals * BALANCE.crystal.atkHpPerCrystal >= BALANCE.crystal.atkHpCap ? '（超過 31 顆後遞減成長，不封頂）' : '（每顆 +8%）'} / 金幣與掉寶 +${Math.round(crystalFindBonus(crystals))}%</strong></div>
          <div>可花費魂晶：<strong>🔮 ${formatNum(getSpendableCrystals(state))}</strong>（花費不會降低永久加成）</div>
          <div>本次輪迴可獲得：<strong style="color:#fbbf24">+${formatNum(gain)} 🔮</strong></div>
        </div>
        <button id="btn-do-rebirth" class="btn-gold-lg" style="width:100%;" ${gain <= 0 ? 'disabled' : ''}>
          ${gain > 0 ? `🌀 立即輪迴（獲得 +${gain} 魂晶）` : '需抵達第 10 關才可輪迴'}
        </button>
        <h4 style="margin:14px 0 6px;color:#fde68a;">🔮 魂晶商店（永久升級，輪迴後保留）</h4>
        <div class="crystal-shop" style="display:grid;gap:6px;">
          ${Object.entries(BALANCE.crystalShop).map(([id, d]) => {
            const lv = getCrystalShopLevel(state, id);
            const maxed = lv >= d.max;
            const cost = getCrystalShopCost(id, lv);
            const can = !maxed && getSpendableCrystals(state) >= cost;
            return `<div style="display:flex;align-items:center;gap:8px;justify-content:space-between;padding:6px 8px;border:1px solid rgba(180,140,60,0.35);border-radius:6px;background:rgba(0,0,0,0.25);">
              <div style="min-width:0;"><div style="font-weight:700;color:#e2e8f0;">${d.label} <span style="color:#fbbf24;">Lv.${lv}${d.max < 1000 ? `/${d.max}` : ''}</span></div><div style="font-size:11px;color:#94a3b8;">${d.desc}</div></div>
              <button type="button" class="btn-gold-sm" data-cshop="${id}" ${can ? '' : 'disabled'} style="white-space:nowrap;">${maxed ? '已滿級' : `🔮 ${formatNum(cost)}`}</button>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;

    document.getElementById('btn-do-rebirth')?.addEventListener('click', () => {
      this.handlers.onRebirth();
    });
    box.querySelectorAll('[data-cshop]').forEach((b) => {
      b.addEventListener('click', () => this.handlers.onBuyCrystalShop?.(b.dataset.cshop));
    });
  }

  updateTargetFrameTown(info) { return updateTargetFrameTown(this, info); }

  updateTargetFrame(target) { return updateTargetFrame(this, target); }

  updateStageTracker(tracker) { return updateStageTracker(this, tracker); }

  _getMinimapBg(bgUrl) { return _getMinimapBg(this, bgUrl); }

  renderMinimap(data) { return renderMinimap(this, data); }

  applyFloatingLogFilter() { return applyFloatingLogFilter(this); }

  addLog(text, type = 'normal', category = null) { return addLog(this, text, type, category); }

  openTownFacilityModal(action, data, ctx) {
    // v274: 原生直連新版暗黑 NPC 視窗（NpcModalRenderer），永不因 ?v= 升級退回舊版
    if (typeof renderTownFacilityModal === 'function') {
      return renderTownFacilityModal(this, action, data, ctx, {
        getChapterIdx,
        getStageLabel,
        ZONE_POOLS,
        MONSTER_TEMPLATES,
      });
    }
  }


  showTownSplash(chapterIdx = 0) { return showTownSplash(this, chapterIdx); }

  updateTownSplashProgress(ratio) { return updateTownSplashProgress(this, ratio); }

  hideTownSplash() { return hideTownSplash(this); }

}
