// V344 主城版面模式：用「版面資料＋融合主圖＋建築模組」重建主城，沿用舊場景的 NPC、互動、導航與 UI。
// 流程：adaptTownData() 把舊章節資料換成版面座標 → TownScene.create 走 buildLayoutWorld() 建構世界。
// 碰撞一律走 buildCollision()（地基多邊形、地形多邊形），不再用貼圖像素估碰撞盒。
import { buildingFootprint } from '../logic/townLayout.js?v=400';

/** 多邊形在直線 x 上的最大 y（最前緣）；x 超出範圍就取最近端 */
export function frontYAt(poly, x) {
  let minx = Infinity, maxx = -Infinity;
  for (const p of poly) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; }
  const cx = Math.max(minx, Math.min(maxx, x));
  let best = -Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i];
    const lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]);
    if (cx < lo || cx > hi) continue;
    const y = hi === lo ? Math.max(a[1], b[1]) : a[1] + ((b[1] - a[1]) * (cx - a[0])) / (b[0] - a[0]);
    if (y > best) best = y;
  }
  return best;
}

/**
 * 角色與建築模組的前後遮擋。建築模組的繪製深度＝地基最前緣（最大 y）；
 * 角色在某棟建築「地基前緣線以下」就要畫在它前面，否則畫在後面。
 * 這比單一 y 排序準：角色走在大建築側面時不會被它的牆蓋住。
 */
export class LayoutDepth {
  constructor(items) { this.items = items; } // [{ poly, depth, bbox:{x1,y1,x2,y2} }]
  depthFor(gx, gy) {
    // 只有「角色畫面範圍」與建築模組圖框重疊的建築才參與排序（遠處不相干的建築不該影響深度）
    const ax1 = gx - 50, ax2 = gx + 50, ay1 = gy - 140, ay2 = gy + 16;
    let lo = -Infinity, hi = Infinity;
    for (const b of this.items) {
      const bb = b.bbox;
      if (bb && (ax2 < bb.x1 || ax1 > bb.x2 || ay2 < bb.y1 || ay1 > bb.y2)) continue;
      if (gy >= frontYAt(b.poly, gx) - 2) { if (b.depth > lo) lo = b.depth; } else if (b.depth < hi) hi = b.depth;
    }
    let d = gy;
    if (d <= lo) d = lo + 0.5;
    if (d >= hi) d = hi - 0.5;
    if (d <= lo) d = lo + 0.5; // 兩個限制衝突時，優先「在前面」
    return d;
  }
}

/** 把舊章節資料轉成版面座標（不改原物件） */
export function adaptTownData(td, L, groundUrl) {
  const out = { ...td };
  const byId = Object.fromEntries(L.buildings.map((b) => [b.id, b]));
  const role = (r) => L.buildings.find((b) => b.role === r);
  out.layoutMode = true;
  out.modularBuildings = false;
  out.integratedBuildings = false;
  out.mapWidth = L.world.w;
  out.mapHeight = L.world.h;
  out.bgKey = `town_layout_ch${L.chapter}`;
  out.bgUrl = groundUrl;
  out.spawn = { ...L.spawn };
  out.walkableZones = L.terrain.walkable.map((z) => ({ poly: z.poly }));
  out.blockedZones = (L.terrain.blocked || []).map((z) => ({ poly: z.poly }));
  out.bridgeZones = (L.terrain.bridges || []).map((z) => ({ poly: z.poly }));
  out.facilities = (td.facilities || []).filter((f) => byId[f.id]).map((f) => {
    const b = byId[f.id];
    return { ...f, x: b.door.x, y: b.door.y - 62, npc: f.npc ? { ...f.npc, x: b.door.x, y: b.door.y - 62 } : f.npc }; // 以門口為準（地基前緣離門太遠時，placeNpc 會誤判成舊版資料而改放到備用位置）
  });
  const lmB = role('landmark');
  const fx0 = (L.atmosphere?.fx || []).find((f) => f.type === 'embers');
  out.landmark = td.landmark && lmB ? { ...td.landmark, x: lmB.door.x, y: lmB.door.y - 62, fx: fx0 ? { x: fx0.x, y: fx0.y } : null } : td.landmark;
  const arB = role('arena');
  out.trainingDummy = td.trainingDummy && arB ? { ...td.trainingDummy, x: arB.door.x, y: arB.door.y - 74 } : td.trainingDummy;
  const wpB = role('waypoint');
  out.waypoint = wpB ? { x: wpB.door.x, y: wpB.door.y - 62 } : td.waypoint;
  out.neighborhood = [];
  out.props = [];
  if (td.id === 'town_plaza') {
    // 廣場：巡邏路線與 NPC 站位直接寫在 src/data/towns/plaza.js（世界座標，已用導航格驗證），不從版面檔切片
    out.patrols = td.patrols || [];
    out.extraNpcs = td.extraNpcs || [];
    out.gates = L.buildings.filter((b) => b.role === 'gate').map((b) => ({ label: b.label?.text || b.id, x: b.door.x, y: b.door.y - 62, chapter: b.chapter }));
    out.moveSpeed = td.moveSpeed ?? 245;   // V380：400→245（與法師 12 向走路步幅 136 px/s × 1.8 倍播放對齊，減少腳滑）
  } else {
    out.patrols = (td.patrols || []).slice(0, (L.patrols || []).length).map((pt, i) => ({ ...pt, waypoints: L.patrols[i].path.map(([x, y]) => ({ x, y })) }));
    out.extraNpcs = (td.extraNpcs || []).slice(0, (L.npcSpots || []).length).map((n, i) => ({ ...n, x: L.npcSpots[i].x, y: L.npcSpots[i].y }));
  }
  return out;
}

// 廣場十道章節門的主色（名牌用；與出圖提示詞的光色一致）
const GATE_COLORS = ['#fbbf24', '#34d399', '#7dd3fc', '#fb923c', '#f472b6', '#bae6fd', '#86efac', '#facc15', '#fda4af', '#c084fc'];

/** 玩家已解鎖到第幾章（0 起算）：由最高到達關卡推得，與傳送陣視窗的規則相同（每章 10 關） */
export function unlockedChapterIdx(scene) {
  const st = scene.callbacks?.getState?.() || window.__IDLE_ARPG_BRIDGE__?.getState?.() || {};
  const maxStg = st.maxStageReached || st.maxStage || st.stage || 1;
  return Math.min(9, Math.floor((Math.max(1, maxStg) - 1) / 10));
}

/** 建構世界：建築模組（遮擋＋點擊）、NPC、地標／演武場／傳送陣互動、出口、特效、名牌 */
export function buildLayoutWorld(scene, td) {
  const L = scene.layout;
  const fo = scene.layoutCol.hero.footOff;
  const chNum = L.chapter;
  const items = [];
  scene.layoutBuildings = [];
  for (const lb of L.buildings) {
    const poly = buildingFootprint(lb);
    const depth = Math.max(...poly.map((p) => p[1]));
    const key = `town_mod_ch${chNum}_${lb.id}`;
    let spr = null;
    if (lb.sprite && scene.textures.exists(key)) spr = scene.add.image(lb.sprite.x1, lb.sprite.y1, key).setOrigin(0, 0).setDepth(depth);
    const sp = lb.sprite;
    const bbox = sp ? { x1: sp.x1, y1: sp.y1, x2: sp.x1 + sp.w, y2: sp.y1 + sp.h } : { x1: Math.min(...poly.map((q) => q[0])), y1: Math.min(...poly.map((q) => q[1])), x2: Math.max(...poly.map((q) => q[0])), y2: Math.max(...poly.map((q) => q[1])) };
    items.push({ poly, depth, bbox });

    // 互動物件
    let io = null, icon = '', name = lb.label?.text || lb.id, plateColor = '#fde68a';
    if (lb.role === 'facility') {
      const f = (td.facilities || []).find((x) => x.id === lb.id);
      if (f) {
        icon = scene.getActionIcon(f.action);
        name = f.name || name;
        if (f.npc) { const n0 = scene.interactables.length; scene.placeNpc(td.atlasKey, f.npc, f.name, f.action, f.actionLabel, f); io = scene.interactables[n0] || null; }
      }
    } else if (lb.role === 'landmark' && td.landmark) {
      const lm = td.landmark;
      icon = lm.icon || (td.id === 'town_plaza' ? '📜' : '🔥'); name = lm.name;
      io = { id: lm.id, x: lb.door.x, y: lb.door.y - 62, radius: lb.interact?.radius || 175, title: `${icon} ${lm.name}`, sub: lm.tip, action: lm.action, data: lm };
    } else if (lb.role === 'arena' && td.trainingDummy) {
      const dm = td.trainingDummy;
      icon = '⚔️'; name = dm.name; plateColor = '#facc15';
      io = { id: 'dummy', x: lb.door.x, y: lb.door.y - 62, radius: lb.interact?.radius || 155, title: `⚔️ ${dm.name}`, sub: '點擊或按 [F] 進入「2.5D 實戰演武場」（多木人＋自動攻擊＋DPS）', action: 'hit_dummy', data: dm };
    } else if (lb.role === 'gate') {
      // 章節門：點擊 → 走到門前 → 進入該章主城；尚未解鎖的章節仍可「觀光傳送」，但門是暗的
      const n = lb.chapter, locked = n - 1 > unlockedChapterIdx(scene);
      icon = locked ? '🔒' : '🌀'; plateColor = locked ? '#94a3b8' : (GATE_COLORS[n - 1] || '#e2e8f0');   // 尚未解鎖：名牌灰色＋鎖（不對門的圖加暗色，模組輪廓內帶著原圖地板，染色會露出多邊形邊）
      io = { id: `gate_${n}`, x: lb.door.x, y: lb.door.y - 62, radius: lb.interact?.radius || 160, locked,
        title: `🌀 ${name}`, sub: locked ? '[F] 觀光傳送（尚未解鎖該章；先打到本章才能挑戰關卡）' : '點擊或按 [F] 進入該章主城',
        action: 'enter_chapter', data: { chapterIdx: n - 1, name, locked } };
    } else if (lb.role === 'waypoint') {
      icon = '🧭'; name = td.id === 'town_plaza' ? (lb.label?.text || '星門傳送陣') : '主城傳送陣'; plateColor = '#a5f3fc';
      io = { id: 'town_waypoint_pad', x: lb.door.x, y: lb.door.y - 62, radius: lb.interact?.radius || 135, title: '🧭 主城星門傳送陣', sub: '點擊或按 [F] 開啟城內瞬移／跨章傳送', action: 'open_waypoint', data: { chapterIdx: td.chapterIdx } };
      if (lb.pad) { // 主圖沒有傳送陣建築：用程式畫地面法陣（與舊版同款）
        const CH_WP_TINTS = [0xfbbf24, 0xa855f7, 0x38bdf8, 0xf97316, 0xe879f9, 0x22d3ee, 0x4ade80, 0xfacc15, 0xf43f5e, 0xc084fc];
        const wpTint = CH_WP_TINTS[Math.max(0, Math.min(9, td.chapterIdx ?? 0))];
        const px = lb.door.x, py = lb.door.y - 62;
        const aura = scene.add.image(px, py, 'fx_glow').setTint(wpTint).setScale(2.8, 1.35).setAlpha(0.28).setBlendMode(Phaser.BlendModes.ADD).setDepth(3);
        scene.tweens.add({ targets: aura, scaleX: 2.9, scaleY: 1.35, alpha: 0.46, duration: 1500, yoyo: true, repeat: -1 });
        const hasTex = scene.textures.exists('town_waypoint_circle');
        const pad = scene.add.container(px, py).setScale(1, 0.54).setDepth(4);
        const outer = scene.add.image(0, 0, hasTex ? 'town_waypoint_circle' : 'fx_glow').setTint(wpTint).setScale(hasTex ? 0.38 : 1.55).setAlpha(0.82).setBlendMode(Phaser.BlendModes.ADD);
        const inner = scene.add.image(0, 0, hasTex ? 'town_waypoint_circle' : 'fx_glow').setTint(0xf8fafc).setScale(hasTex ? 0.24 : 0.85).setAlpha(0.68).setBlendMode(Phaser.BlendModes.ADD);
        pad.add([outer, inner]);
        scene.tweens.add({ targets: outer, angle: 360, duration: 15000, repeat: -1 });
        scene.tweens.add({ targets: inner, angle: -360, duration: 9500, repeat: -1 });
      }
    }
    if (io && !scene.interactables.includes(io)) scene.interactables.push(io);
    if (lb.role !== 'decor') scene.addNameplate(lb.label.x, Math.max(60, lb.label.y), `${icon ? icon + ' ' : ''}${name}`, plateColor, true);

    // 點擊建築本體 → 走到門口並互動（點擊範圍用外觀輪廓）
    if (spr && io && lb.outline && typeof Phaser !== 'undefined') {
      const ox = lb.sprite.x1, oy = lb.sprite.y1;
      const hit = new Phaser.Geom.Polygon(lb.outline.flat().map((v, i) => v - (i % 2 === 0 ? ox : oy)));
      spr.setInteractive(hit, Phaser.Geom.Polygon.Contains);
      if (spr.input) spr.input.cursor = 'pointer';
      spr.on('pointerover', () => spr.setTint(0xfff1c9));
      spr.on('pointerout', () => spr.clearTint());
      spr.on('pointerdown', (pointer) => { if (pointer?.leftButtonDown?.()) scene._bldClick = io; });
    }
    scene.layoutBuildings.push({ lb, spr, io, poly, depth });
  }
  scene.layoutDepth = new LayoutDepth(items);

  // 章節限定 NPC
  for (const npc0 of td.extraNpcs || []) {
    let npc = npc0;
    if (npc.actionData?.chapterIdx != null) npc = { ...npc, actionData: { ...npc.actionData, locked: npc.actionData.chapterIdx > unlockedChapterIdx(scene) } };   // 章節門守衛：標記該章是否已解鎖
    scene.placeNpc(td.atlasKey, npc, npc.title, npc.action, npc.actionLabel, npc);
  }
  // V363：主線劇情專用 NPC（例如第 1 章的哈特）
  for (const sn of (scene.callbacks?.getStoryNpcs?.(td.id)) || []) scene.placeNpc(td.atlasKey, sn, sn.title, sn.action, sn.actionLabel, sn);

  // 出口（出城戰鬥傳送陣）
  const ex = (L.exits || []).find((e) => e.to === 'battle');
  if (ex) {
    const outer = scene.add.image(ex.x, ex.y, 'fx_glow').setTint(0x7c3aed).setScale(2.1, 0.85).setAlpha(0.55).setDepth(4);
    const inner = scene.add.image(ex.x, ex.y, 'fx_glow').setTint(0x38bdf8).setScale(1.15, 0.48).setAlpha(0.75).setDepth(4);
    scene.tweens.add({ targets: outer, scaleX: 2.35, scaleY: 0.96, alpha: 0.82, duration: 1100, yoyo: true, repeat: -1 });
    scene.tweens.add({ targets: inner, angle: -360, duration: 3600, repeat: -1 });
    scene.addNameplate(ex.x, ex.y - 46, `🪧 通往 第 ${chNum} 章前線 →`, '#c4b5fd');
    scene.interactables.push({ id: 'town_exit_battle_pad', x: ex.x, y: ex.y - 62, radius: 120, title: `🌀 出城戰鬥傳送陣（第 ${chNum} 章前線）`, sub: '點擊或按 [F] 立即傳送出城開打', action: 'exit_battle', data: {} });
  }

  buildLayoutFx(scene, L, td);
}

/** 環境特效：embers（餘燼上飄）、smoke（炊煙）、glow（光暈脈動） */
export function buildLayoutFx(scene, L, td) {
  const tint = td.particleColor || 0xfb923c;
  const amb = td.ambientColor || 0xfbbf24;
  for (const f of L.atmosphere?.fx || []) {
    if (f.type === 'glow') {
      const g = scene.add.image(f.x, f.y, 'fx_glow').setTint(amb).setScale(f.scale || 2).setAlpha(0.26).setBlendMode(Phaser.BlendModes.ADD).setDepth(4200);
      scene.tweens.add({ targets: g, scale: (f.scale || 2) * 1.2, alpha: 0.42, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (f.type === 'embers') {
      const rate = Math.max(120, Math.min(400, 520000 / Math.max(120, (f.w || 100) * 3.2))); // 範圍越大越頻繁
      scene.time.addEvent({ delay: rate, loop: true, callback: () => {
        if (!scene.scene.isActive('TownScene')) return;
        const ex = f.x + Phaser.Math.Between(-(f.w || 60) / 2, (f.w || 60) / 2), ey = f.y + Phaser.Math.Between(-(f.h || 20) / 2, (f.h || 20) / 2);
        const sp = scene.add.image(ex, ey, 'fx_glow').setTint(tint).setScale(0.14).setAlpha(0.8).setDepth(4200);
        scene.tweens.add({ targets: sp, x: ex + Phaser.Math.Between(-28, 28), y: ey - Phaser.Math.Between(65, 130), scale: 0.03, alpha: 0, duration: 1100, onComplete: () => sp.destroy() });
      } });
    } else if (f.type === 'smoke') {
      scene.time.addEvent({ delay: 700, loop: true, callback: () => {
        if (!scene.scene.isActive('TownScene')) return;
        const ex = f.x + Phaser.Math.Between(-(f.w || 20) / 2, (f.w || 20) / 2), ey = f.y + Phaser.Math.Between(-(f.h || 10) / 2, (f.h || 10) / 2);
        const sp = scene.add.image(ex, ey, 'fx_glow').setTint(0xb8b0a8).setScale(0.3).setAlpha(0.28).setDepth(4190);
        scene.tweens.add({ targets: sp, x: ex + Phaser.Math.Between(10, 40), y: ey - Phaser.Math.Between(90, 160), scale: 1.1, alpha: 0, duration: 2600, onComplete: () => sp.destroy() });
      } });
    }
  }
}
