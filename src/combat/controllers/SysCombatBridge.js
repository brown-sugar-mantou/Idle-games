// 穿越開局系統戰場實體橋接器（SysCombatBridge）
// 負責元素異常共振、擊殺連鎖／連鎖閃電、升階情境建構、自律砲台／暗影隨從／英靈分身召喚、鏡像雙重詠、氣運偷竊、死亡殘響與毒霧領域；
// 所有對外檢視與跨幀狀態欄位（_sysSummons / _mirrorRec / _resBurstAt / _kcStacks / _kcUntil / _kcPct / _echoStacks / _echoChapter / _echoPct）仍直接保存於 scene 以確保 100% 相容。

export class SysCombatBridge {
  constructor(scene) {
    this.scene = scene;
  }

  // V398 S6 元素異常共振：每次命中掛一種元素異常並疊 1 層；疊滿（階級越高越少）引發爆破（5 秒內部冷卻）。爆破本身用 proc 傷害，不會再疊層。
  applyResonance(mob, stats, cfg) {
    const s = this.scene;
    if (!mob || mob.hp <= 0 || mob.isTrainingDummy || !mob.sprite) return;
    const now = s.time.now;
    const el = cfg.elements[Math.floor(Math.random() * cfg.elements.length)];
    mob._statuses = mob._statuses || {};
    mob._statuses[el] = Math.max(mob._statuses[el] || 0, now + 3000);
    mob._resN = (mob._resN || 0) + 1;
    if (mob._resN < cfg.stacks || now < (s._resBurstAt || 0)) return;
    mob._resN = 0; s._resBurstAt = now + cfg.icdMs;
    const col = { burn: '#fb923c', freeze: '#7dd3fc', shock: '#facc15', poison: '#4ade80' }[el] || '#f0abfc';
    const base = Math.max(1, Math.round((stats?.atk || s.getStats().atk) * cfg.burstAtkPct / 100));
    s.playFxSprite?.('fx_crit', mob.sprite.x, mob.sprite.y - 10, 0.9, 0, 300);
    s.damageMonster(mob, base, false, false, col, '💥 ', true);
    const ox = mob.sprite.x, oy = mob.sprite.y;
    const near = (s.monsters || []).filter((m) => m !== mob && m.hp > 0 && m.sprite && !m.isTrainingDummy && Phaser.Math.Distance.Between(m.sprite.x, m.sprite.y, ox, oy) <= cfg.splashRange).slice(0, cfg.splashTargets);
    for (const t of near) s.damageMonster(t, Math.max(1, Math.round(base * cfg.splashPct / 100)), false, false, col, '💥 ', true);
    s.spawnFloatingText?.(ox, oy - 60, '元素共振！', col, 14);
    s.callbacks?.onArcEvent?.('burst', this._arcCtx(mob));
  }

  // 穿越重構：擊殺類系統效果（擊殺連鎖、連鎖閃電核）。res 來自 sysEmit(onKill)；旗標關閉時不會被呼叫
  applySysKillEffects(res, deadMob, stats) {
    const s = this.scene;
    if (!res) return;
    const now = s.time.now;
    if (res.killChain) {
      const kc = res.killChain;
      s._kcStacks = now < (s._kcUntil || 0) ? Math.min(kc.maxStacks, (s._kcStacks || 0) + 1) : 1;
      s._kcUntil = now + kc.windowMs; s._kcPct = s._kcStacks * kc.perStackPct;
    }
    if (res.minion) this.spawnSysSummon('minion', res.minion, deadMob);
    if (res.chain) {
      const ox = deadMob?.sprite?.x ?? s.hero.x, oy = deadMob?.sprite?.y ?? s.hero.y;
      const targets = (s.monsters || []).filter((m) => m !== deadMob && m.hp > 0 && m.sprite && !m.isTrainingDummy)
        .sort((a, b) => Phaser.Math.Distance.Between(a.sprite.x, a.sprite.y, ox, oy) - Phaser.Math.Distance.Between(b.sprite.x, b.sprite.y, ox, oy)).slice(0, res.chain.targets);
      const dmg = Math.max(1, Math.round((stats?.atk || s.getStats().atk) * res.chain.atkPct / 100));
      for (const t of targets) {
        s.spawnLightningSprite(ox, oy - 12, t.sprite.x, t.sprite.y - 12);
        s.damageMonster(t, dmg, false, false, '#60a5fa', '⚡連鎖 ', true);
      }
    }
  }

  // 穿越重構：召喚類系統（自律砲台、暗影隨從）。cfg 來自掛鉤；全場同種類最多 cfg.cap 個
  // V392 S3：系統升階事件的情境（章節、精英／首領、暴擊、低血量、來源、場上隨從／砲台數）
  _arcCtx(m) {
    const s = this.scene;
    const st = s.getState();
    const nm = m?._lastSrcName || '';
    const pf = m?._lastPrefix || '';
    const sm = s._sysSummons || [];
    return {
      chapter: Math.max(1, Math.ceil(((m && m.stage) || st?.stage || 1) / 10)),
      elite: !!(m && (m.isMiniBoss || m.isElite || m.isRare)), boss: !!(m && m.isBoss),
      crit: !!(m && m._lastCrit), lowHp: s.playerMaxHp > 0 && s.playerHp / s.playerMaxHp < 0.35,
      minion: pf === '👻 ', turret: pf === '🔫 ', burst: pf === '💥 ',
      xpBurst: (() => { const xb = st?.isekai?.xpbank; return !!(xb && xb.pct > 0 && xb.until > Date.now()); })(),
      echo: (s._echoStacks || 0) > 0 && s._echoChapter === Math.max(1, Math.ceil(((m && m.stage) || st?.stage || 1) / 10)),   // V393：殘響增傷中（委託「反殺」用）
      skill: !!nm && !['普通攻擊', '點擊攻擊'].includes(nm) && !/DoT|召喚物/.test(nm),
      lifeMs: m && m._spawnedAt ? Date.now() - m._spawnedAt : null,
      minions: sm.filter((e) => e.kind === 'minion').length, turrets: sm.filter((e) => e.kind === 'turret').length, clones: sm.filter((e) => e.kind === 'clone').length,
    };
  }

  spawnSysSummon(kind, cfg, nearMob = null) {
    const s = this.scene;
    s._sysSummons = s._sysSummons || [];
    if (s._sysSummons.filter((e) => e.kind === kind).length >= cfg.cap) return false;
    const x = kind === 'turret' ? s.hero.x + (s._sysSummons.some((e) => e.kind === 'turret') ? 56 : -56) : kind === 'clone' ? s.hero.x + 64 : (nearMob?.sprite?.x ?? s.hero.x);
    const y = kind === 'turret' ? s.hero.y + 24 : kind === 'clone' ? s.hero.y - 4 : (nearMob?.sprite?.y ?? s.hero.y);
    const tint = kind === 'turret' ? 0xf59e0b : kind === 'clone' ? 0x67e8f9 : 0x8b5cf6;
    const glow = s.add.image(x, y - 10, 'fx_glow').setTint(tint).setScale(kind === 'turret' ? 0.7 : kind === 'clone' ? 0.9 : 0.55).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(y + 2);
    s._sysSummons.push({ kind, cfg, sprite: glow, bornAt: s.time.now, nextAt: s.time.now + 400, off: s._sysSummons.filter((e) => e.kind === kind).length });
    s.spawnFloatingText(x, y - 40, kind === 'turret' ? '🔫架設砲台' : kind === 'clone' ? '🫥英靈降臨' : '👻暗影隨從', kind === 'clone' ? '#a5f3fc' : '#c4b5fd', 13);
    s.callbacks?.onArcEvent?.(kind === 'turret' ? 'turret_deploy' : kind === 'clone' ? 'clone_summon' : 'minion_summon', this._arcCtx(null));
    return true;
  }

  updateSysSummons(time) {
    const s = this.scene;
    if (!s._sysSummons || !s._sysSummons.length) return;
    const stats = s.getStats();
    for (let i = s._sysSummons.length - 1; i >= 0; i--) {
      const e = s._sysSummons[i];
      if (time - e.bornAt >= e.cfg.lifeMs || !e.sprite?.active) { e.sprite?.destroy(); s._sysSummons.splice(i, 1); continue; }
      if (e.kind === 'minion' || e.kind === 'clone') {   // 暗影隨從、英靈分身跟在英雄身邊
        const tx = s.hero.x + (e.kind === 'clone' ? 64 : (e.off ? 52 : -52)), ty = s.hero.y - 6;
        e.sprite.x += (tx - e.sprite.x) * 0.08; e.sprite.y += (ty - e.sprite.y) * 0.08; e.sprite.setDepth(e.sprite.y + 2);
      }
      e.sprite.setAlpha(0.65 + 0.25 * Math.sin((time - e.bornAt) / 180));
      if (time < e.nextAt) continue;
      e.nextAt = time + e.cfg.intervalMs;
      let best = null, bd = e.cfg.range;
      for (const m of s.monsters || []) {
        if (m.hp <= 0 || !m.sprite || m.isTrainingDummy) continue;
        const d = Phaser.Math.Distance.Between(m.sprite.x, m.sprite.y, e.sprite.x, e.sprite.y);
        if (d < bd) { bd = d; best = m; }
      }
      if (!best) continue;
      s.spawnLightningSprite(e.sprite.x, e.sprite.y - 6, best.sprite.x, best.sprite.y - 12);
      s.damageMonster(best, Math.max(1, Math.round(stats.atk * e.cfg.atkPct / 100)), false, false, e.kind === 'turret' ? '#fbbf24' : e.kind === 'clone' ? '#67e8f9' : '#a78bfa', e.kind === 'turret' ? '🔫 ' : e.kind === 'clone' ? '🫥 ' : '👻 ', true);
    }
  }

  clearSysSummons() {
    const s = this.scene;
    (s._sysSummons || []).forEach((e) => e.sprite?.destroy());
    s._sysSummons = [];
  }

  // 穿越重構：鏡像雙重詠。把記錄到的技能傷害按目標複製 pct%
  flushMirror(pct) {
    const s = this.scene;
    const rec = s._mirrorRec; s._mirrorRec = null;
    if (!rec) return 0;
    let total = 0;
    for (const [m, dealt] of rec.hits) {
      if (!m || m.hp <= 0 || !m.sprite?.active) continue;
      const d = Math.max(1, Math.round(dealt * pct / 100)); total += d;
      s.damageMonster(m, d, false, false, '#c4b5fd', '🪞鏡像 ', true, true);
    }
    if (total > 0) s.callbacks?.onArcEvent?.('mirror', this._arcCtx(null));
    return total;
  }

  // 穿越重構：氣運偷竊之手。每隻怪最多一次；一半機率偷到粉塵、一半機率偷到 1 格藥水充能
  applySysSteal(mob) {
    const s = this.scene;
    mob._stolen = true;
    s.callbacks?.onArcSteal?.(this._arcCtx(mob));
    const st = s.getState();
    if (Math.random() < 0.5) {
      const n = Math.max(1, Math.round(1 + (st?.stage || 1) * 0.4));
      st.dust = (st.dust || 0) + n;
      s.spawnFloatingText(s.hero.x, s.hero.y - 100, `🫳偷到 💎×${n}`, '#fde68a', 14);
    } else {
      s.addPotionCharge(1);
      s.spawnFloatingText(s.hero.x, s.hero.y - 100, '🫳偷到 藥水充能', '#fde68a', 14);
    }
  }

  // 穿越重構：死亡回溯印記。殘響只在同一章內有效；換章後下一次戰死從 1 層重新開始
  addDeathEcho(cfg) {
    const s = this.scene;
    const ch = Math.ceil((s.getState()?.stage || 1) / 10);
    s._echoStacks = s._echoChapter === ch ? Math.min(cfg.maxStacks, (s._echoStacks || 0) + 1) : 1;
    s._echoChapter = ch; s._echoPct = cfg.perStackPct;
    s.callbacks?.onArcEvent?.('echo', this._arcCtx(null));
    s.spawnFloatingText(s.hero.x, s.hero.y - 100, `🔁殘響 ×${s._echoStacks}（+${s._echoStacks * cfg.perStackPct}%）`, '#c4b5fd', 15);
  }

  // 穿越重構：毒霧領域（onTick 每 0.5 秒呼叫一次）
  applySysMist(mist, stats) {
    const s = this.scene;
    const perTick = Math.max(1, Math.round((stats?.atk || 1) * mist.atkPctPerSec / 100 / 2));
    for (const m of (s.monsters || []).slice()) {
      if (m.hp <= 0 || !m.sprite || m.isTrainingDummy) continue;
      if (Phaser.Math.Distance.Between(m.sprite.x, m.sprite.y, s.hero.x, s.hero.y) > mist.radius) continue;
      s.damageMonster(m, m.isBoss || m.isMiniBoss ? Math.max(1, Math.round(perTick * mist.bossMult)) : perTick, false, false, '#84cc16', '☠', true);
    }
  }
}
