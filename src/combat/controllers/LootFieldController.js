// 戰場地面掉落物控制器（LootFieldController）
// 負責掉落光柱生成、點擊鎖定、寵物/英雄磁吸拾取與場上掉落物回收；狀態欄位仍保存於 scene（groundLoot / lootClickTarget）以確保 100% 相容。
import { RARITIES } from '../../data/items.js?v=398';
import { getPetDef, getPetPickupRadius } from '../../data/pets.js?v=398';

export class LootFieldController {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.mapWidth = opts.mapWidth || 4096;
    this.mapHeight = opts.mapHeight || 2304;
  }

  findNearestGroundLoot(x, y) {
    const s = this.scene;
    if (!s.groundLoot || !s.groundLoot.length) return null;
    let best = null, bd = Infinity;
    for (const l of s.groundLoot) {
      const d = Math.hypot(l.x - x, l.y - y);
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  }

  spawnLootBeam(x, y, item) {
    if (!item) return;
    const s = this.scene;
    if (!s.groundLoot) s.groundLoot = [];
    const r = RARITIES[item.rarity] || RARITIES.common;
    const isMythic = item.rarity === 'mythic';
    const isHigh = item.rarity === 'legendary' || item.rarity === 'rare' || item.rarity === 'set' || isMythic;
    const lx = Phaser.Math.Clamp(x + Phaser.Math.Between(-28, 28), 220, this.mapWidth - 220);
    const ly = Phaser.Math.Clamp(y + Phaser.Math.Between(-16, 22), 240, this.mapHeight - 220);

    const beamH = isMythic ? 380 : (isHigh ? 210 : 135);
    const beamW = isMythic ? 34 : (isHigh ? 20 : 12);
    const beam = s.add.rectangle(lx, ly - beamH / 2, beamW, beamH, r.beam, isHigh ? 0.62 : 0.38)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(4400);
    const orb = s.add.circle(lx, ly - 4, isHigh ? 9 : 6, r.beam, 1)
      .setStrokeStyle(2, 0xffffff).setDepth(4401);

    const labelStr = item.isPet ? `${item.emoji || '🐾'} [寵物・${r.label}] ${item.name}` : `[${r.label}] ${item.name}`;
    const tag = s.add.text(lx, ly - 42, labelStr, {
      fontSize: (isHigh || item.isPet) ? '17px' : '16px', color: r.color, fontFamily: 'Noto Sans TC, sans-serif', fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(4403);
    const padW = Math.max(120, tag.width + 24);
    const plate = s.add.rectangle(lx, ly - 42, padW, 30, 0x090b12, 0.92)
      .setStrokeStyle(2, r.beam).setDepth(4402)
      .setInteractive({ useHandCursor: true });

    const lootObj = {
      item, x: lx, y: ly, beam, orb, plate, tag,
      spawnAt: s.time?.now || 0,
      picked: false,
    };

    plate.on('pointerdown', (pointer) => {
      pointer.event?.stopPropagation?.();
      s.lootClickTarget = lootObj;
      s.manualOverrideTimer = 0;
    });

    // 小幅彈跳落地效果
    orb.y = ly - 26;
    s.tweens.add({ targets: orb, y: ly - 4, duration: 280, ease: 'Bounce.easeOut' });
    s.tweens.add({ targets: orb, y: '-=4', duration: 900, yoyo: true, repeat: -1, delay: 300 });
    if (isHigh) {
      s.tweens.add({ targets: beam, alpha: 0.35, duration: 850, yoyo: true, repeat: -1 });
    }

    window.__battleSfx?.playLootDrop?.(item.rarity, !!item.isPet);
    // V340：掉落演出（可在設定關閉）。光柱以外的特效用 DOM 疊層，不增加 Phaser 負擔
    if (isMythic) {
      window.__lootFx?.mythic?.(item);
      if (window.__gameSettings?.graphics?.lootFx !== false) {
        const ring = s.add.circle(lx, ly - 4, 14, 0xfb7185, 0).setStrokeStyle(4, 0xfb7185, 0.9).setDepth(4399).setBlendMode(Phaser.BlendModes.ADD);
        s.tweens.add({ targets: ring, scale: 7, alpha: 0, duration: 1100, repeat: 2, onComplete: () => ring.destroy() });
      }
    } else if (item.rarity === 'legendary' || item.rarity === 'set') {
      window.__lootFx?.legendary?.(item);
    }
    s.groundLoot.push(lootObj);
  }

  pickupGroundLoot(loot, instant = false) {
    if (!loot || loot.picked) return;
    const s = this.scene;
    loot.picked = true;
    const idx = s.groundLoot ? s.groundLoot.indexOf(loot) : -1;
    if (idx >= 0) s.groundLoot.splice(idx, 1);
    if (s.lootClickTarget === loot) s.lootClickTarget = null;

    const r = RARITIES[loot.item.rarity] || RARITIES.common;
    loot.beam?.destroy();
    loot.plate?.destroy();
    loot.tag?.destroy();

    if (instant || !s.hero) {
      loot.orb?.destroy();
    } else {
      s.spawnFloatingText(loot.x, loot.y - 24, `+ ${loot.item.name}`, r.color, 13);
      s.tweens.add({
        targets: loot.orb,
        x: s.hero.x,
        y: s.hero.y - 12,
        scale: 0.25,
        alpha: 0,
        duration: 240,
        ease: 'Cubic.easeIn',
        onComplete: () => loot.orb?.destroy(),
      });
    }
    if (!instant) window.__battleSfx?.playPickup?.();
    s.callbacks?.onLootPickedUp?.(loot.item);
  }

  updateGroundLoot(time) {
    const s = this.scene;
    if (!s.groundLoot || !s.groundLoot.length || !s.hero) return;
    for (let i = s.groundLoot.length - 1; i >= 0; i--) {
      const l = s.groundLoot[i];
      if (!l || l.picked) continue;
      const stG = s.getState?.();
      const eqPetG = getPetDef(stG?.equippedPetId);
      const eqRecG = (stG?.pets || []).find((x) => x.petId === eqPetG?.id);
      const pickDist = getPetPickupRadius(eqPetG, eqRecG?.upgradeLevel || 0);
      const d = Math.hypot(s.hero.x - l.x, s.hero.y - l.y);
      const dp = s.petBuddy?.visible ? Math.hypot(s.petBuddy.x - l.x, s.petBuddy.y - l.y) : Infinity;
      if (d <= pickDist || dp <= 64 || (time - l.spawnAt) > 60000) {
        this.pickupGroundLoot(l, false);
      }
    }
  }

  collectAllGroundLoot() {
    const s = this.scene;
    if (!s.groundLoot || !s.groundLoot.length) return;
    const list = [...s.groundLoot];
    for (const l of list) this.pickupGroundLoot(l, true);
    s.groundLoot = [];
  }
}
