// 獨立戰鬥模式控制器（BattleModeController）
// 負責 V342 副本（週首領／限時挑戰）與無盡深淵爬塔的生命週期、計時更新、機制演繹與撤退；
// 所有對外檢視欄位（instance / towerMode / towerFloor / towerEndAt / towerClearing / towerSpawned）仍直接保存於 scene。
import { spawnSingleMonster } from '../../data/monsters.js?v=398';

export class BattleModeController {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.mapWidth = opts.mapWidth || 4096;
    this.mapHeight = opts.mapHeight || 2304;
  }

  // ===== V342 副本（週首領／限時挑戰）：沿用無盡塔的獨立關卡機制（停止滾動刷怪、死亡不扣罰、結束回主城） =====
  startInstanceRun(def, attempt = 0) {
    if (!def) return false;
    const s = this.scene;
    const now = s.time?.now || 0;
    if (attempt === 0) {
      s.towerMode = true; s.towerClearing = true; s.towerSpawned = 1;
      s.instance = {
        def, startedAt: now, endAt: now + def.timeSec * 1000, cleared: false, enraged: false, spawned: 0,
        nextSummon: now + 9000, nextShield: now + 12000, nextBarrage: now + 3000, nextRegen: now,
      };
      s.monsterSkills?.clearAll();
      s.clearAllMonsters();
      s.collectAllGroundLoot?.();
      s.syncMaxHp();
      s.playerHp = s.playerMaxHp;
      s.hero?.setPosition(this.mapWidth / 2, this.mapHeight / 2);
    }
    const inst = s.instance;
    if (!inst || inst.def !== def) return false;
    const banner = document.getElementById('tower-hud-banner'); if (banner) banner.classList.remove('hidden');
    const fl = document.getElementById('tower-floor-lbl'); if (fl) fl.textContent = `${def.kind === 'weekly' ? '👑 週首領' : '⚔️ 限時挑戰'}・${def.name}`;
    // 先組好全部怪物資料；若任一怪物的圖集尚未載入就整批稍後重試（避免只生出一部分、被誤判為通關）
    const mobs = [];
    if (def.kind === 'weekly') {
      const boss = spawnSingleMonster(def.stage, true);
      boss.name = `【週首領】${def.name}`;
      boss.maxHp = def.bossHp; boss.hp = def.bossHp; boss.atk = Math.round(boss.atk * def.atkMult);
      boss.isWeeklyBoss = true; boss.isInstance = true;
      mobs.push({ mob: boss, ang: 0, x: s.hero.x + 360, y: s.hero.y });
    } else {
      for (let i = 0; i < def.mobs; i++) {
        const mob = spawnSingleMonster(def.stage, i === def.mobs - 1);
        mob.isInstance = true;
        const ang = (Math.PI * 2 * i) / def.mobs;
        const dist = 260 + (i % 4) * 50;
        mobs.push({
          mob,
          ang,
          x: Phaser.Math.Clamp(s.hero.x + Math.cos(ang) * dist, 280, this.mapWidth - 280),
          y: Phaser.Math.Clamp(s.hero.y + Math.sin(ang) * dist, 280, this.mapHeight - 240),
        });
      }
    }
    let missing = 0;
    for (const e of mobs) {
      const k = s.getMobAtlasKey(e.mob.id);
      if (k && !s.textures.exists(k)) {
        missing++;
        const mm = String(k).match(/^atlas_ch(\d+)$/);
        if (mm) s.ensureChapterLoaded(Math.max(0, Number(mm[1]) - 1));
      }
    }
    if (missing > 0) {
      if (attempt >= 10) { this.exitTowerMode('怪物資源載入失敗，已安全撤退回主城。'); return false; }
      s.time.delayedCall(1500, () => { if (s.instance === inst) this.startInstanceRun(def, attempt + 1); });
      return true;
    }
    let spawned = 0;
    for (const e of mobs) if (s.spawnMonsterInstance(e.mob, e.ang, e.x, e.y) !== null) spawned++;
    inst.expected = mobs.length;
    inst.spawned = spawned;
    s.showBossAlertBanner?.(def.name);
    return true;
  }

  updateInstance(time) {
    const s = this.scene;
    const inst = s.instance; if (!inst) return;
    const def = inst.def;
    const leftMs = Math.max(0, inst.endAt - time);
    const alive = (s.monsters || []).filter((m) => m.hp > 0 && m.isInstance && !m.isMinion);
    const tl = document.getElementById('tower-timer-lbl'); if (tl) tl.textContent = `⏱️ ${(leftMs / 1000).toFixed(1)}s`;
    const ml = document.getElementById('tower-mobs-lbl'); if (ml) ml.textContent = def.kind === 'weekly' ? `首領 ${alive[0] ? Math.max(0, Math.round((alive[0].hp / alive[0].maxHp) * 100)) : 0}%` : `剩餘 ${alive.length} 隻`;
    if (inst.cleared) return;
    if (inst.spawned > 0 && inst.spawned === inst.expected && alive.length === 0) {
      inst.cleared = true; inst.clearMs = Math.max(1, time - inst.startedAt);
      s.callbacks?.onInstanceCleared?.(inst);
      s.time.delayedCall(2600, () => { if (s.instance === inst) this.exitTowerMode('通關！返回主城。'); });
      return;
    }
    if (leftMs <= 0) { this.exitTowerMode('時間耗盡，挑戰失敗！'); return; }
    const boss = def.kind === 'weekly' ? alive.find((m) => m.isWeeklyBoss) : null;
    if (!boss || !boss.sprite) return;
    const mech = def.mechanic; const hpPct = boss.hp / Math.max(1, boss.maxHp);
    if ((mech === 'enrage' || mech === 'chaos') && !inst.enraged && hpPct < 0.5) {
      inst.enraged = true; boss.atk = Math.round(boss.atk * 1.6); boss.speed = Math.round((boss.speed || 100) * 1.25);
      s.spawnFloatingText(boss.sprite.x, boss.sprite.y - 110, '💢 狂暴！', '#f87171', 20);
      boss.sprite.setTint(0xff6b6b);
    }
    if ((mech === 'summon' || mech === 'chaos') && time >= inst.nextSummon) {
      let made = 0;
      for (let i = 0; i < 3; i++) {
        const mob = spawnSingleMonster(def.stage, false);
        mob.isInstance = true; mob.isMinion = true; mob.maxHp = Math.round(mob.maxHp * 0.6); mob.hp = mob.maxHp; mob.isAggressive = true;
        const ang = (Math.PI * 2 * i) / 3 + Math.random();
        if (s.spawnMonsterInstance(mob, ang, boss.sprite.x + Math.cos(ang) * 120, boss.sprite.y + Math.sin(ang) * 90) !== null) made++;
      }
      // 圖集尚未載入時 spawnMonsterInstance 會先觸發載入並回傳 null：稍後重試，不要白白等 14 秒
      inst.nextSummon = time + (made > 0 ? 14000 : 1500);
      if (made > 0) s.spawnFloatingText(boss.sprite.x, boss.sprite.y - 110, '👥 召喚爪牙！', '#fbbf24', 17);
    }
    if (mech === 'shield') {
      if (time >= inst.nextShield) {
        inst.nextShield = time + 18000; boss.invulnUntil = time + 4000; boss.sprite.setTint(0x93c5fd);
        s.spawnFloatingText(boss.sprite.x, boss.sprite.y - 110, '🛡️ 絕對護盾！', '#93c5fd', 18);
      } else if (boss.invulnUntil && time >= boss.invulnUntil) { boss.invulnUntil = 0; boss.sprite.clearTint(); }
    }
    if ((mech === 'barrage' || mech === 'chaos') && time >= inst.nextBarrage) { inst.nextBarrage = time + (mech === 'chaos' ? 5000 : 3000); s.castBossRedCircle(boss); }
    if (mech === 'regen' && hpPct < 0.7 && time >= inst.nextRegen) {
      inst.nextRegen = time + 1000; boss.hp = Math.min(boss.maxHp, boss.hp + Math.round(boss.maxHp * 0.015));
      s.spawnFloatingText(boss.sprite.x, boss.sprite.y - 96, '+回復', '#4ade80', 13);
    }
  }

  exitInstance(reason = '') {
    const s = this.scene;
    const inst = s.instance; if (!inst) return;
    s.instance = null;
    s.towerMode = false; s.towerClearing = false;
    document.getElementById('tower-hud-banner')?.classList.add('hidden');
    s.collectAllGroundLoot?.();
    s.clearAllMonsters();
    s.syncMaxHp();
    s.playerHp = s.playerMaxHp;
    s.callbacks?.onInstanceExit?.(inst, reason, !!inst.cleared);
  }

  startTowerRun(floor = 1, attempt = 0) {
    // v327: 原本呼叫不存在的 this.clearMonsters()／this.spawnBossAt()，整個無盡塔一進入就拋錯、永遠無法通關。
    const s = this.scene;
    s.towerMode = true;
    s.towerFloor = Math.max(1, floor);
    s.towerEndAt = (s.time?.now || 0) + 60000;
    s.towerClearing = false;
    s.towerSpawned = 0;
    s.monsterSkills?.clearAll();
    s.clearAllMonsters();
    s.collectAllGroundLoot?.();

    const banner = document.getElementById('tower-hud-banner');
    if (banner) banner.classList.remove('hidden');
    const fl = document.getElementById('tower-floor-lbl');
    if (fl) fl.textContent = `🌀 無盡深淵 第 ${s.towerFloor} 層`;

    const effStage = Math.min(100, Math.max(1, s.towerFloor * 3));
    const scaleMult = Math.pow(1.16, s.towerFloor - 1);
    const count = Math.min(12, 5 + Math.floor(s.towerFloor / 2));
    let spawned = 0;
    for (let i = 0; i < count; i++) {
      const mob = spawnSingleMonster(effStage, i === count - 1);
      mob.maxHp = Math.round(mob.maxHp * scaleMult);
      mob.hp = mob.maxHp;
      mob.atk = Math.round(mob.atk * (1 + (s.towerFloor - 1) * 0.1));
      if (i === count - 1) mob.name = `【第${s.towerFloor}層守衛】${mob.name}`;
      const ang = (Math.PI * 2 * i) / count;
      const dist = i === count - 1 ? 340 : 250 + (i % 3) * 55;
      const mx = Phaser.Math.Clamp(s.hero.x + Math.cos(ang) * dist, 280, this.mapWidth - 280);
      const my = Phaser.Math.Clamp(s.hero.y + Math.sin(ang) * dist, 280, this.mapHeight - 240);
      if (s.spawnMonsterInstance(mob, ang, mx, my) !== null) spawned++; // 圖集未載入時回傳 null，其餘成功情況回傳 undefined
    }
    s.towerSpawned = spawned;
    if (spawned === 0) {
      // 該章節怪物圖集尚未載入（spawnMonsterInstance 會先觸發載入並回傳 null）：稍後重試，避免「沒有怪物＝直接通關」
      if (attempt >= 8) { this.exitTowerMode('怪物資源載入失敗，已安全撤退回主城。'); return; }
      s.time.delayedCall(1500, () => { if (s.towerMode && s.towerFloor === Math.max(1, floor)) this.startTowerRun(floor, attempt + 1); });
      return;
    }
    s.showBossAlertBanner?.(`無盡深淵 第 ${s.towerFloor} 層試煉`);
  }

  updateTower(time) {
    const s = this.scene;
    if (!s.towerMode || s.instance) return;
    const leftMs = Math.max(0, (s.towerEndAt || 0) - time);
    const aliveCnt = (s.monsters || []).filter((m) => m.hp > 0).length;
    const tl = document.getElementById('tower-timer-lbl');
    const ml = document.getElementById('tower-mobs-lbl');
    if (tl) tl.textContent = `⏱️ ${(leftMs / 1000).toFixed(1)}s`;
    if (ml) ml.textContent = `剩餘 ${aliveCnt} 隻`;
    if (aliveCnt === 0 && !s.towerClearing && (s.towerSpawned || 0) > 0) {
      s.towerClearing = true;
      s.callbacks?.onTowerFloorCleared?.(s.towerFloor);
      s.time.delayedCall(2000, () => {
        if (s.towerMode && s.scene?.isActive?.()) {
          this.startTowerRun(s.towerFloor + 1);
        }
      });
    } else if (leftMs <= 0 && aliveCnt > 0) {
      this.exitTowerMode('時間耗盡，安全撤退回主城！');
    }
  }

  exitTowerMode(reason = '') {
    const s = this.scene;
    if (!s.towerMode) return;
    if (s.instance) { this.exitInstance(reason); return; }
    s.towerMode = false;
    s.towerClearing = false;
    document.getElementById('tower-hud-banner')?.classList.add('hidden');
    s.collectAllGroundLoot?.();
    s.callbacks?.onTowerExit?.(s.towerFloor, reason);
  }
}
