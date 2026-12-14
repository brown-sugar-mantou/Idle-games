export function _getMinimapBg(ui, bgUrl) {
  if (!bgUrl) return null;
  if (!ui._minimapBgCache) ui._minimapBgCache = new Map();
  let rec = ui._minimapBgCache.get(bgUrl);
  if (!rec) {
    const img = new Image();
    rec = { img, loaded: false };
    img.onload = () => { rec.loaded = true; };
    img.src = bgUrl;
    ui._minimapBgCache.set(bgUrl, rec);
  }
  return rec.loaded ? rec.img : null;
}

export function renderMinimap(ui, data) {
  if (!data) return;
  ui._lastMinimapData = data;
  const { mode = 'battle', chapterIdx = 0, bgUrl, zoneName, heroX = 0, heroY = 0, heroDir = 'down', heroFlipX = false, mapW = 2800, mapH = 1800, walkableZones, obstacles, facilities, patrols, monsters, others = [] } = data;
  const nameEl = document.getElementById('minimap-zone-name');
  if (nameEl && zoneName) nameEl.textContent = zoneName;
  const chEl = document.getElementById('minimap-ch-badge');
  { const tr = window.__IDLE_ARPG_BRIDGE__?.getAbyssTier?.()?.tier || 0; if (chEl) chEl.textContent = `${chapterIdx >= 10 ? "王都" : `CH.${chapterIdx + 1}`}${tr > 0 ? ` ・T${tr}` : ''}`; }
  const coordsEl = document.getElementById('minimap-coords');
  if (coordsEl) coordsEl.textContent = `${Math.round(heroX)}, ${Math.round(heroY)}`;
  const statusEl = document.getElementById('minimap-status-line');

  const canvas = document.getElementById('hud-minimap-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const zoom = ui._minimapZoom || 1.0;
  let hxN = (heroX / mapW) * w, hyN = (heroY / mapH) * h;
  if (zoom > 1.01) {
    const halfW = w / (2 * zoom), halfH = h / (2 * zoom);
    hxN = Math.max(halfW, Math.min(w - halfW, hxN));
    hyN = Math.max(halfH, Math.min(h - halfH, hyN));
  }
  ui._lastMinimapMeta = { mode, mapW, mapH, w, h, zoom, hxN, hyN };
  if (!canvas._navBound) {
    canvas._navBound = true;
    canvas.addEventListener('click', (ev) => {
      const meta = ui._lastMinimapMeta;
      if (!meta || meta.mode !== 'town') return;
      const rect = canvas.getBoundingClientRect();
      const px = ((ev.clientX - rect.left) / rect.width) * meta.w;
      const py = ((ev.clientY - rect.top) / rect.height) * meta.h;
      const mx = meta.zoom > 1.01 ? ((px - meta.w / 2) / meta.zoom + meta.hxN) : px;
      const my = meta.zoom > 1.01 ? ((py - meta.h / 2) / meta.zoom + meta.hyN) : py;
      const wx = Math.max(120, Math.min(meta.mapW - 120, (mx / meta.w) * meta.mapW));
      const wy = Math.max(120, Math.min(meta.mapH - 120, (my / meta.h) * meta.mapH));
      ui.handlers.onMinimapClick?.(wx, wy);
    });
  }

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, w, h);

  // Compute camera transform for compass zoom (clamped inside map bounds so no black bars appear)
  ctx.save();
  if (zoom > 1.01) {
    const halfW = w / (2 * zoom);
    const halfH = h / (2 * zoom);
    const hxN = Math.max(halfW, Math.min(w - halfW, (heroX / mapW) * w));
    const hyN = Math.max(halfH, Math.min(h - halfH, (heroY / mapH) * h));
    ctx.translate(w / 2, h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-hxN, -hyN);
  }

  // Draw real map background thumbnail
  const bgImg = ui._getMinimapBg(bgUrl);
  if (bgImg) {
    ctx.globalAlpha = 0.85;
    ctx.drawImage(bgImg, 0, 0, w, h);
    ctx.globalAlpha = 1.0;
  } else {
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.14)';
    ctx.beginPath();
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
    ctx.stroke();
  }

  if (mode === 'town') {
    // (底圖已直接顯示實景地形，不繪製藍色方框)

    // 2. 建築底座方塊
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    for (const ob of obstacles || []) {
      const ox = (ob.x / mapW) * w;
      const oy = (ob.y / mapH) * h;
      const or = Math.max(2, (ob.radius / mapW) * w);
      ctx.fillRect(ox - or, oy - or * 0.7, or * 2, or * 1.4);
    }

    // 3. 設施與 NPC 分類色點
    let facCount = 0;
    for (const f of facilities || []) {
      if (f.action === 'modal_patrol_guard' || f.action === 'modal_patrol_villager') continue;
      facCount++;
      const fx = (f.x / mapW) * w;
      const fy = (f.y / mapH) * h;
      let color = '#7dd3fc';
      let r = 2.6;
      if (f.action === 'open_waypoint') { color = '#38bdf8'; r = 3.8; }
      else if (f.action === 'modal_portal') { color = '#c084fc'; r = 3.5; }
      else if (f.action?.startsWith('gimmick_')) { color = '#f97316'; r = 3.5; }
      else if (f.action === 'drawer_upgrade' || f.action === 'modal_blacksmith') color = '#fbbf24';
      else if (f.action === 'modal_alchemy') color = '#4ade80';
      else if (f.action === 'modal_market') color = '#f472b6';
      else if (f.action === 'drawer_skills' || f.action === 'modal_trainer') color = '#f87171';

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. 動態巡邏衛兵與平民
    ctx.fillStyle = '#e0f2fe';
    for (const p of patrols || []) {
      const px = (p.x / mapW) * w;
      const py = (p.y / mapH) * h;
      ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
    }

    // 5. 其他玩家：淡色小點（自己是後面畫的亮色箭頭）
    ctx.fillStyle = 'rgba(147, 197, 253, 0.75)';
    for (const o of others) {
      ctx.beginPath();
      ctx.arc((o.x / mapW) * w, (o.y / mapH) * h, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    if (statusEl) {
      statusEl.textContent = `🏠 設施 ${facCount} 處｜🛡️ 巡邏 ${(patrols || []).length} 人｜${zoom.toFixed(1)}x`;
    }
  } else {
    // 戰鬥模式：障礙物 + 怪群（普通/精英/首領）
    ctx.fillStyle = 'rgba(100, 116, 139, 0.65)';
    for (const ob of obstacles || []) {
      const ox = (ob.x / mapW) * w;
      const oy = (ob.y / mapH) * h;
      ctx.fillRect(ox - 2, oy - 2, 4, 4);
    }

    let mobCnt = 0;
    let bossCnt = 0;
    let eliteCnt = 0;
    for (const m of monsters || []) {
      if (m.hp <= 0) continue;
      mobCnt++;
      const mx = (m.x / mapW) * w;
      const my = (m.y / mapH) * h;
      if (m.isBoss) {
        bossCnt++;
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mx, my, 6.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(mx, my, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.isElite) {
        eliteCnt++;
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.moveTo(mx, my - 3.5);
        ctx.lineTo(mx + 3.5, my);
        ctx.lineTo(mx, my + 3.5);
        ctx.lineTo(mx - 3.5, my);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (statusEl) {
      statusEl.textContent = (bossCnt > 0
        ? `👑 首領現身！｜👾 敵人 ${mobCnt} 隻`
        : `👾 剩餘敵人 ${mobCnt} 隻${eliteCnt > 0 ? `（精英 ${eliteCnt}）` : ''}`) + `｜${zoom.toFixed(1)}x`;
    }
  }

  // 主角綠點 + 視野光環 + 朝向箭頭
  const hx = (heroX / mapW) * w;
  const hy = (heroY / mapH) * h;
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
  ctx.stroke();

  let ang = Math.PI / 2;
  if (heroDir === 'up') ang = -Math.PI / 2;
  else if (heroDir === 'right') ang = heroFlipX ? Math.PI : 0;
  else if (heroDir === 'left') ang = Math.PI;

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.moveTo(5.2, 0);
  ctx.lineTo(-3.2, -3.2);
  ctx.lineTo(-1.8, 0);
  ctx.lineTo(-3.2, 3.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}
