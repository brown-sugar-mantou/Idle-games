// 寵物夥伴戰鬥控制器（PetCompanionController）
// 負責戰鬥中寵物跟隨、拾取磁吸移動、元素光效演出、自動普攻與技能衍生連攜；
// 所有對外檢視與實體狀態欄位（petBuddy / petAura / petShadow / petLabel / _lastBattlePetId / _petTrailAt / _petAutoAtkAt / _lastPetProcAt）仍直接保存於 scene 以確保 100% 相容。
import { petEnhanceMult } from '../../logic/enhanceSystem.js?v=399';
import { getPetDef, PET_SCHOOLS, getPetRarityMeta, getPetPickupRadius, getPetCodexInfo, codexIds } from '../../data/pets.js?v=399';

export class PetCompanionController {
  constructor(scene) {
    this.scene = scene;
  }

  updatePetCompanion(time) {
    const s = this.scene;
    if (!s.petBuddy || !s.hero) return;
    const st = s.getState?.();
    const pet = getPetDef(st?.equippedPetId);
    if (!pet) {
      s.petBuddy.setVisible(false);
      s.petAura?.setVisible(false);
      s.petShadow?.setVisible(false);
      s.petLabel?.setVisible(false);
      s._lastBattlePetId = null;
      return;
    }
    const rec = (st?.pets || []).find((x) => x.petId === pet.id);
    const upg = rec?.upgradeLevel || 0;
    const rar = getPetRarityMeta(pet.rarity);
    const sch = PET_SCHOOLS[pet.school] || PET_SCHOOLS.fire;
    const texKey = `pet_${pet.id}`;
    if (s.textures.exists(texKey) && s.petBuddy.texture?.key !== texKey) {
      s.petBuddy.setTexture(texKey);
    }

    if (s._lastBattlePetId && s._lastBattlePetId !== pet.id) {
      const burst = s.add.image(s.petBuddy.x, s.petBuddy.y, 'fx_glow').setTint(pet.tint).setScale(0.4).setAlpha(0.95).setBlendMode(Phaser.BlendModes.ADD).setDepth(s.petBuddy.y + 6);
      s.tweens.add({ targets: burst, scale: 2.4, alpha: 0, duration: 420, onComplete: () => burst.destroy() });
    }
    s._lastBattlePetId = pet.id;

    const pickR = getPetPickupRadius(pet, upg);
    let tx = s.hero.x + (s.heroFlipX ? 54 : -54);
    let ty = s.hero.y - 18;
    const nearLoot = s.findNearestGroundLoot?.(s.hero.x, s.hero.y);
    if (nearLoot && Math.hypot(nearLoot.x - s.hero.x, nearLoot.y - s.hero.y) <= pickR + 30) {
      tx = nearLoot.x;
      ty = nearLoot.y - 10;
    }

    const nx = Phaser.Math.Linear(s.petBuddy.x, tx, 0.13);
    const ny = Phaser.Math.Linear(s.petBuddy.y, ty, 0.13);
    const stepX = nx - s.petBuddy.x;
    const moveSpd = Math.hypot(stepX, ny - s.petBuddy.y);
    const moving = moveSpd > 0.5;
    const bob = moving ? Math.abs(Math.sin(time * 0.017)) * 10 : Math.sin(time * 0.0055) * 5;
    const sxScale = moving ? 0.46 * (1.07 - Math.abs(Math.sin(time * 0.017)) * 0.1) : 0.46 * (1 + Math.sin(time * 0.0055) * 0.04);
    const syScale = moving ? 0.46 * (0.93 + Math.abs(Math.sin(time * 0.017)) * 0.12) : 0.46 * (1 - Math.sin(time * 0.0055) * 0.04);
    const flip = Math.abs(stepX) > 0.4 ? (stepX < 0) : s.heroFlipX;
    const tilt = moving ? Phaser.Math.Clamp(stepX * 0.045, -0.24, 0.24) : Math.sin(time * 0.003) * 0.04;

    s.petBuddy.setVisible(true).setScale(sxScale, syScale).setFlipX(flip).setRotation(tilt).setPosition(nx, ny - bob).setDepth(ny + 2);
    s.petShadow?.setVisible(true).setPosition(nx, ny + 28).setScale(0.62 - bob * 0.012, 0.24).setDepth(2);
    s.petAura?.setVisible(true).setTint(pet.tint).setPosition(nx, ny - bob + 4).setScale(0.9 + Math.sin(time * 0.009) * 0.15).setAlpha(moving ? 0.45 : 0.28).setDepth(ny + 1);
    s.petLabel?.setVisible(true).setText(`${pet.name}${upg > 0 ? ` +${upg}` : ''}`).setColor(rar.color).setPosition(nx, ny - bob - 32).setDepth(ny + 4);

    if (moving && time >= (s._petTrailAt || 0)) {
      s._petTrailAt = time + 90;
      const pt = s.add.image(nx, ny - bob + 6, 'fx_glow').setTint(pet.tint).setScale(0.28).setAlpha(0.68).setBlendMode(Phaser.BlendModes.ADD).setDepth(ny);
      s.tweens.add({ targets: pt, y: pt.y - 12, scale: 0.05, alpha: 0, duration: 360, onComplete: () => pt.destroy() });
    }

    if (time >= (s._petAutoAtkAt || 0) && s.monsters?.length) {
      const target = s.findNearestMonster?.(s.petBuddy.x, s.petBuddy.y);
      if (target && target.hp > 0 && Math.hypot(target.sprite.x - s.petBuddy.x, target.sprite.y - s.petBuddy.y) <= 460) {
        s._petAutoAtkAt = time + Math.round(2400 * (s._sysPetCdMult || 1));
        const stats = s.getStats();
        const codex = getPetCodexInfo(st?.pets, codexIds(st));
        const dmg = Math.max(1, Math.round(stats.atk * (0.35 + upg * 0.08) * (1 + codex.bonusPct / 100)));
        const px = s.petBuddy.x, py = s.petBuddy.y;
        const bolt = s.add.image(px, py, 'fx_glow').setTint(pet.tint).setScale(0.45).setBlendMode(Phaser.BlendModes.ADD).setDepth(4510);
        s.tweens.add({
          targets: bolt,
          x: target.sprite.x,
          y: target.sprite.y - 10,
          duration: 240,
          onComplete: () => {
            bolt.destroy();
            if (target.hp > 0 && target.sprite?.active) {
              this.spawnPetExclusiveFx(sch, px, py, target.sprite.x, target.sprite.y - 10, pet.tint);
              s.damageMonster(target, dmg, false, false, sch.color, '🐾');
            }
          },
        });
      }
    }
  }

  spawnPetExclusiveFx(sch, px, py, mx, my, tint) {
    const s = this.scene;
    // 寵物專屬元素特效（完全不借用其他職業招牌技能貼圖）
    const ring = s.add.circle(mx, my, 12, tint, 0.25).setStrokeStyle(3, tint, 0.95).setBlendMode(Phaser.BlendModes.ADD).setDepth(4515);
    s.tweens.add({ targets: ring, scale: sch.derivative === 'void_pull' ? 3.2 : 2.6, alpha: 0, duration: 360, onComplete: () => ring.destroy() });
    const core = s.add.image(mx, my - 6, 'fx_glow').setTint(tint).setScale(1.15).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(4516);
    s.tweens.add({ targets: core, scale: 0.2, alpha: 0, duration: 320, onComplete: () => core.destroy() });
    if (sch.derivative === 'holy_pillar') {
      const pil = s.add.rectangle(mx, my - 70, 20, 150, tint, 0.72).setBlendMode(Phaser.BlendModes.ADD).setDepth(4514);
      s.tweens.add({ targets: pil, scaleX: 0.1, alpha: 0, duration: 360, onComplete: () => pil.destroy() });
    } else if (sch.derivative === 'chain_arc') {
      const g = s.add.graphics().setDepth(4516);
      g.lineStyle(3, tint, 0.95);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo((px + mx) / 2 + Phaser.Math.Between(-18, 18), (py + my) / 2 + Phaser.Math.Between(-18, 18));
      g.lineTo(mx, my - 8);
      g.strokePath();
      s.tweens.add({ targets: g, alpha: 0, duration: 240, onComplete: () => g.destroy() });
    }
  }

  triggerPetSkillDerivative(aimX, aimY) {
    const s = this.scene;
    const st = s.getState?.();
    const pet = getPetDef(st?.equippedPetId);
    if (!pet || !s.hero || !s.monsters) return;
    const now = s.time?.now || 0;
    if (now < (s._lastPetProcAt || 0)) return;
    s._lastPetProcAt = now + 420;

    const stats = s.getStats();
    const sch = PET_SCHOOLS[pet.school] || PET_SCHOOLS.fire;
    const petRec = (st?.pets || []).find((x) => x.petId === pet.id);
    const petUpg = petRec?.upgradeLevel || 0;
    const petUpgMult = petEnhanceMult(petUpg);
    const codex = getPetCodexInfo(st?.pets, codexIds(st));
    const extraHits = petUpg >= 16 ? 4 : (petUpg >= 10 ? 3 : (petUpg >= 8 ? 2 : (petUpg >= 6 ? 1 : 0)));
    const dmg = Math.max(1, Math.round(stats.atk * (pet.dmgMult || 0.45) * petUpgMult * (1 + codex.bonusPct / 100) * (stats.skillDmgMult || 1)));
    const alive = s.monsters.filter((m) => m.hp > 0);
    if (!alive.length) return;

    if (s.petAura) {
      s.tweens.add({ targets: s.petAura, scale: 1.85, alpha: 0.85, duration: 180, yoyo: true });
    }
    const px = s.petBuddy?.x ?? s.hero.x;
    const py = s.petBuddy?.y ?? s.hero.y;

    const targets = alive
      .map((m) => ({ m, d: Math.hypot(m.sprite.x - s.hero.x, m.sprite.y - s.hero.y) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, (pet.bonusHits || 2) + extraHits)
      .map((x) => x.m);

    for (const tm of targets) {
      const mx = tm.sprite.x, my = tm.sprite.y;
      const trail = s.add.image(px, py, 'fx_glow').setTint(pet.tint).setScale(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(4512);
      s.tweens.add({ targets: trail, x: mx, y: my - 10, scale: 0.15, alpha: 0, duration: 220, onComplete: () => trail.destroy() });

      if (sch.derivative === 'fire_wave') {
        this.spawnPetExclusiveFx(sch, px, py, mx, my - 10, pet.tint);
        s.damageMonster(tm, dmg, true, false, sch.color, '🔥');
      } else if (sch.derivative === 'chain_arc') {
        this.spawnPetExclusiveFx(sch, px, py, mx, my - 10, pet.tint);
        s.damageMonster(tm, dmg, true, false, sch.color, '⚡');
      } else if (sch.derivative === 'frost_nova') {
        this.spawnPetExclusiveFx(sch, px, py, mx, my, pet.tint);
        tm.chilledUntil = Math.max(tm.chilledUntil || 0, now + 2200);
        s.damageMonster(tm, dmg, true, false, sch.color, '❄️');
      } else if (sch.derivative === 'shadow_bolt') {
        this.spawnPetExclusiveFx(sch, px, py, mx, my - 8, pet.tint);
        s.damageMonster(tm, dmg, true, false, sch.color, '🦇');
      } else if (sch.derivative === 'holy_pillar') {
        this.spawnPetExclusiveFx(sch, px, py, mx, my, pet.tint);
        s.damageMonster(tm, dmg, true, false, sch.color, '✨');
      } else if (sch.derivative === 'void_pull') {
        this.spawnPetExclusiveFx(sch, px, py, mx, my, pet.tint);
        if (!tm.isTrainingDummy) {
          tm.sprite.x = Phaser.Math.Linear(tm.sprite.x, targets[0].sprite.x, 0.32);
          tm.sprite.y = Phaser.Math.Linear(tm.sprite.y, targets[0].sprite.y, 0.32);
        }
        s.damageMonster(tm, dmg, true, false, sch.color, '🌌');
      }
    }
    if (sch.derivative === 'holy_pillar' && pet.bonusHits >= 2) {
      s.healHero?.(Math.max(1, Math.round(stats.maxHp * (pet.bonusHits * 0.01))));
    }
  }
}
