// V344 主城重構：版面資料（townLayout）的驗證、碰撞與導航。純邏輯，不依賴 Phaser。
// 版面檔位置：assets/towns/layouts/chN.json（編輯器直接讀寫、引擎用 load.json 載入、Node 測試用 fs 讀）。
//
// 座標系：世界像素（預設 3072×1920）。多邊形 [[x,y],...]。
// 英雄位置＝精靈中心；腳底（地面接觸點）＝ (x, y + hero.footOff)。所有地形、地基多邊形都在「地面座標」上。
import { pointInPoly, circleHitsPoly, distToPolyEdge, isoDiamond, movePoly, polyBBox, pushOutOfPoly } from './townGeom.js?v=400';
import { buildNavGrid, clearanceMap, reachableFrom, cellOf, walkableCell } from './townNav.js?v=400';

export const LAYOUT_VERSION = 1;
export const TIERS = {
  S: { art: [300, 340], foot: [200, 120] },
  M: { art: [420, 440], foot: [280, 170] },
  L: { art: [560, 520], foot: [380, 220] },
  XL: { art: [420, 720], foot: [260, 160] },
};
export const BLOCK_KINDS = ['wall', 'water', 'lava', 'abyss', 'cliff', 'decor'];
export const ROLES = ['facility', 'landmark', 'arena', 'waypoint', 'decor', 'gate'];
/** 建築功能（與舊資料 action 一致）。decor 沒有功能 */
export const FUNCTIONS = ['enter_chapter', 'town_board', 'drawer_upgrade', 'drawer_bag', 'drawer_skills', 'drawer_rebirth', 'modal_alchemy', 'modal_market', 'modal_bounty', 'modal_portal', 'open_waypoint', 'hit_dummy', 'gimmick'];

export const DEFAULT_HERO = { radius: 20, footOff: 24 };
export const MAIN_CORRIDOR = 160;   // 主要通道最小寬度（世界 px）
export const SIDE_CORRIDOR = 120;   // 次要通道

const isPoly = (p) => Array.isArray(p) && p.length >= 3 && p.every((q) => Array.isArray(q) && q.length === 2 && Number.isFinite(q[0]) && Number.isFinite(q[1]));
const isPt = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

/** 建築地基多邊形（世界座標）。優先用 b.footprint（絕對座標）；否則依檔次畫等角菱形，(x,y) 為最前面的角 */
export function buildingFootprint(b) {
  if (isPoly(b.footprint)) return b.footprint;
  const t = TIERS[b.tier] || TIERS.M;
  return isoDiamond(b.x, b.y, t.foot[0], t.foot[1]);
}

/** 依檔次預設的建築外觀輪廓（地基菱形與頂面菱形的外框，世界座標）；拆解主圖時的起點，之後在編輯器微調 */
export function defaultOutline(b) {
  const t = TIERS[b.tier] || TIERS.M;
  const [fw, fd] = t.foot, h = t.art[1] - fd;
  const x = b.x, y = b.y;
  return [[x, y], [x + fw / 2, y - fd / 2], [x + fw / 2, y - fd / 2 - h], [x, y - fd - h], [x - fw / 2, y - fd / 2 - h], [x - fw / 2, y - fd / 2]];
}

/** 檢查版面檔，回傳錯誤字串陣列（空陣列＝格式正確）。只檢查結構，幾何問題由 analyzeLayout 處理。 */
export function validateLayout(L) {
  const err = [];
  if (!L || typeof L !== 'object') return ['版面不是物件'];
  if (L.version !== LAYOUT_VERSION) err.push(`version 必須是 ${LAYOUT_VERSION}`);
  if (!L.world || !(L.world.w > 0) || !(L.world.h > 0)) err.push('world.w / world.h 必須是正數');
  if (!isPt(L.spawn)) err.push('spawn 缺少 x,y');
  const T = L.terrain;
  if (!T || !Array.isArray(T.walkable) || T.walkable.length === 0) err.push('terrain.walkable 至少要有一塊可走區域');
  else T.walkable.forEach((z, i) => { if (!isPoly(z.poly)) err.push(`terrain.walkable[${i}] 多邊形無效`); });
  for (const key of ['blocked', 'bridges']) {
    if (T && T[key] !== undefined && !Array.isArray(T[key])) err.push(`terrain.${key} 必須是陣列`);
    (T?.[key] || []).forEach((z, i) => {
      if (!isPoly(z.poly)) err.push(`terrain.${key}[${i}] 多邊形無效`);
      if (key === 'blocked' && z.kind && !BLOCK_KINDS.includes(z.kind)) err.push(`terrain.blocked[${i}] kind「${z.kind}」不在 ${BLOCK_KINDS.join('/')}`);
    });
  }
  const ids = new Set();
  const uniq = (id, where) => { if (!id || typeof id !== 'string') err.push(`${where} 缺少 id`); else if (ids.has(id)) err.push(`${where} id「${id}」重複`); else ids.add(id); };
  (L.buildings || []).forEach((b, i) => {
    const w = `buildings[${i}]`;
    uniq(b.id, w);
    if (!ROLES.includes(b.role)) err.push(`${w}(${b.id}) role 無效`);
    if (!TIERS[b.tier]) err.push(`${w}(${b.id}) tier「${b.tier}」不在 S/M/L/XL`);
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) err.push(`${w}(${b.id}) 缺少 x,y`);
    if (b.role !== 'decor') {
      if (!isPt(b.door)) err.push(`${w}(${b.id}) 缺少 door{x,y}`);
      if (!(b.interact && b.interact.radius > 0)) err.push(`${w}(${b.id}) 缺少 interact.radius`);
      if (!b.function) err.push(`${w}(${b.id}) 缺少 function`);
    }
    if (b.footprint !== undefined && !isPoly(b.footprint)) err.push(`${w}(${b.id}) footprint 多邊形無效`);
    if (b.outline !== undefined && !isPoly(b.outline)) err.push(`${w}(${b.id}) outline 多邊形無效`);
  });
  (L.covers || []).forEach((c, i) => { uniq(c.id, `covers[${i}]`); if (!isPt(c)) err.push(`covers[${i}] 缺少 x,y`); });
  (L.props || []).forEach((c, i) => { uniq(c.id, `props[${i}]`); if (!isPt(c)) err.push(`props[${i}] 缺少 x,y`); });
  (L.patrols || []).forEach((p, i) => {
    uniq(p.id, `patrols[${i}]`);
    if (!Array.isArray(p.path) || p.path.length < 2 || !p.path.every((q) => Array.isArray(q) && q.length === 2)) err.push(`patrols[${i}](${p.id}) path 至少 2 點`);
  });
  (L.npcSpots || []).forEach((n, i) => { uniq(n.id, `npcSpots[${i}]`); if (!isPt(n)) err.push(`npcSpots[${i}] 缺少 x,y`); });
  return err;
}

/** 建立碰撞查詢。回傳的 canStand 吃「英雄座標」（精靈中心），內部換成腳底的地面座標判斷。 */
export function buildCollision(L) {
  const hero = { ...DEFAULT_HERO, ...(L.hero || {}) };
  const walk = (L.terrain.walkable || []).map((z) => z.poly);
  const blocked = (L.terrain.blocked || []).map((z) => z.poly);
  const bridges = (L.terrain.bridges || []).map((z) => z.poly);
  const feet = (L.buildings || []).filter((b) => b.collide !== false).map((b) => ({ id: b.id, poly: buildingFootprint(b), bb: polyBBox(buildingFootprint(b)) }));
  const props = (L.props || []).filter((p) => p.radius > 0).map((p) => ({ x: p.x, y: p.y, r: p.radius }));
  const r = hero.radius;
  const inAny = (x, y, list) => list.some((p) => pointInPoly(x, y, p));
  /** 只看地形：在可走區內、不在禁區（橋／階梯除外）、在世界範圍內 */
  const terrainOk = (gx, gy) => {
    if (gx < r || gy < r || gx > L.world.w - r || gy > L.world.h - r) return false;
    if (!inAny(gx, gy, walk)) return false;
    if (inAny(gx, gy, blocked) && !inAny(gx, gy, bridges)) return false;
    return true;
  };
  /** 只看障礙：圓（gx,gy,rad）是否碰到任何建築地基或道具 */
  const obstacleHit = (gx, gy, rad = r) => {
    for (const f of feet) {
      if (gx < f.bb.x1 - rad || gx > f.bb.x2 + rad || gy < f.bb.y1 - rad || gy > f.bb.y2 + rad) continue;
      if (circleHitsPoly(gx, gy, rad, f.poly)) return true;
    }
    for (const p of props) if (Math.hypot(gx - p.x, gy - p.y) < p.r + rad) return true;
    return false;
  };
  const groundOk = (gx, gy) => terrainOk(gx, gy) && !obstacleHit(gx, gy);
  /** 把圓推出所有地基與道具外（最多 3 輪），回傳 { x, y, pushed } */
  const pushOut = (gx, gy, rad = r) => {
    let x = gx, y = gy, pushed = false;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const f of feet) {
        if (x < f.bb.x1 - rad || x > f.bb.x2 + rad || y < f.bb.y1 - rad || y > f.bb.y2 + rad) continue;
        const q = pushOutOfPoly(x, y, rad, f.poly);
        if (q.pushed) { x = q.x; y = q.y; moved = true; pushed = true; }
      }
      for (const p of props) {
        const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy), m = p.r + rad;
        if (d < m) { if (d > 0.001) { x = p.x + (dx / d) * m; y = p.y + (dy / d) * m; } else y = p.y + m; moved = true; pushed = true; }
      }
      if (!moved) break;
    }
    return { x, y, pushed };
  };
  return {
    hero,
    groundOk, terrainOk, obstacleHit, pushOut,
    canStand: (x, y) => groundOk(x, y + hero.footOff),
    feet, walk, blocked, bridges, props,
  };
}

/** 版面上所有「應該走得到」的錨點（英雄座標）：出生點、各建築門口、NPC 站位、巡邏路點、出口 */
export function layoutAnchors(L) {
  const fo = (L.hero && L.hero.footOff) ?? DEFAULT_HERO.footOff;
  const pts = [{ id: 'spawn', kind: 'spawn', x: L.spawn.x, y: L.spawn.y }];
  for (const b of L.buildings || []) if (b.role !== 'decor' && b.door) pts.push({ id: `door:${b.id}`, kind: 'door', x: b.door.x, y: b.door.y - fo });
  for (const n of L.npcSpots || []) pts.push({ id: `npc:${n.id}`, kind: 'npc', x: n.x, y: n.y + 38 }); // 點擊 NPC 的目的地＝NPC 前方 38px（英雄座標）
  for (const p of L.patrols || []) p.path.forEach((q, i) => pts.push({ id: `patrol:${p.id}#${i}`, kind: 'patrol', x: q[0], y: q[1] - fo }));
  for (const e of L.exits || []) pts.push({ id: `exit:${e.id}`, kind: 'exit', x: e.x, y: e.y - fo });
  return pts;
}

/**
 * 全面分析版面：格式、錨點是否站得住、全點對可達、走廊寬度、門前空地、建築重疊、地基貼邊。
 * 回傳 { errors, warnings, stats, grid, anchors }；errors 空＝通過。
 */
export function analyzeLayout(L, opts = {}) {
  const errors = validateLayout(L).map((m) => `格式：${m}`);
  const warnings = [];
  if (errors.length) return { errors, warnings, stats: {}, grid: null, anchors: [] };
  const cell = opts.cell || 16;
  const col = buildCollision(L);
  const grid = buildNavGrid(L.world.w, L.world.h, cell, col.canStand, { conservative: true });
  const anchors = layoutAnchors(L);
  // 1. 錨點必須站得住
  for (const a of anchors) if (!col.canStand(a.x, a.y)) errors.push(`錨點 ${a.id} 站不住（在牆、地基或可走區外）：(${Math.round(a.x)}, ${Math.round(a.y)})`);
  // 2. 全點對可達：以出生點泛洪，所有錨點都要在同一個連通區
  const sp = anchors[0];
  const seen = reachableFrom(grid, sp.x, sp.y);
  for (const a of anchors) {
    const o = cellOf(grid, a.x, a.y);
    if (!seen[o.r * grid.cols + o.c]) errors.push(`錨點 ${a.id} 從出生點走不到`);
  }
  // 3. 走廊寬度（最寬路徑的瓶頸）：對每個錨點，找到能從出生點走到它、且全程淨空 ≥ t 的最大 t
  const clr = clearanceMap(grid);
  let maxD = 0; for (let i = 0; i < clr.length; i++) if (clr[i] < 1e8 && clr[i] > maxD) maxD = clr[i];   // 不用展開運算子：8192×5120 的廣場有 16 萬格，展開會爆呼叫堆疊
  const bottleneck = (a) => {
    const o = cellOf(grid, a.x, a.y);
    let lo = 0, hi = Math.ceil(maxD);
    const reach = (t) => {
      const si = cellOf(grid, sp.x, sp.y);
      const vis = new Uint8Array(grid.cols * grid.rows);
      // 出生點周圍 90px 不計入走廊（出生點常貼近邊緣）：整塊都當起點
      const q = []; const nr = Math.ceil(90 / cell);
      for (let dr = -nr; dr <= nr; dr++) for (let dc = -nr; dc <= nr; dc++) { const c = si.c + dc, r = si.r + dr; if (walkableCell(grid, c, r)) { const i = r * grid.cols + c; vis[i] = 1; q.push(i); } }
      const near = Math.ceil(90 / cell); // 錨點本身周圍 90px 不計入走廊（門口離建築地基天生就近）
      for (let h = 0; h < q.length; h++) {
        const cur = q[h];
        const cc = cur % grid.cols, cr = (cur / grid.cols) | 0;
        if (Math.abs(cc - o.c) <= near && Math.abs(cr - o.r) <= near) return true;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nc = cc + dc, nr = cr + dr; if (!walkableCell(grid, nc, nr)) continue;
          const ni = nr * grid.cols + nc; if (vis[ni] || clr[ni] < t) continue; vis[ni] = 1; q.push(ni);
        }
      }
      return false;
    };
    if (clr[o.r * grid.cols + o.c] < 1) return 0;
    while (lo < hi) { const m = Math.floor((lo + hi + 1) / 2); if (reach(m)) lo = m; else hi = m - 1; }
    return lo;
  };
  // 瓶頸位置：以「剛好過不去」的門檻泛洪，離錨點最近的那個已到達格子就是卡住的地方附近
  const bottleneckAt = (a, t) => {
    const si = cellOf(grid, sp.x, sp.y);
    const vis = new Uint8Array(grid.cols * grid.rows);
    const q = []; const nr = Math.ceil(90 / cell);
    for (let dr = -nr; dr <= nr; dr++) for (let dc = -nr; dc <= nr; dc++) { const c = si.c + dc, r = si.r + dr; if (walkableCell(grid, c, r)) { const i = r * grid.cols + c; vis[i] = 1; q.push(i); } }
    for (let h = 0; h < q.length; h++) {
      const cur = q[h], cc = cur % grid.cols, cr = (cur / grid.cols) | 0;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = cc + dc, nr = cr + dr; if (!walkableCell(grid, nc, nr)) continue;
        const ni = nr * grid.cols + nc; if (vis[ni] || clr[ni] < t) continue; vis[ni] = 1; q.push(ni);
      }
    }
    let best = null, bd = Infinity;
    for (const i of q) { const d = Math.hypot(((i % grid.cols) + 0.5) * cell - a.x, (((i / grid.cols) | 0) + 0.5) * cell - a.y); if (d < bd) { bd = d; best = { x: Math.round(((i % grid.cols) + 0.5) * cell), y: Math.round((((i / grid.cols) | 0) + 0.5) * cell) }; } }
    return best;
  };
  const r = col.hero.radius;
  // 格子距離 d（到最近不可站格中心）→ 兩側障礙之間可通行寬度 ≈ 2·d·cell + 2·r
  const widthOf = (d) => Math.round(2 * d * cell + 2 * r);
  let minWidth = Infinity, minAnchor = null;
  for (const a of anchors) {
    if (a.kind === 'patrol' || a.kind === 'exit') continue; // 巡邏路點、出口（本來就貼著邊）只要求可達
    const w = widthOf(bottleneck(a));
    if (w < minWidth) { minWidth = w; minAnchor = a.id; }
    const need = a.kind === 'door' || a.kind === 'spawn' ? MAIN_CORRIDOR : SIDE_CORRIDOR;
    if (w < need) { const at = bottleneckAt(a, bottleneck(a) + 1); warnings.push(`通往 ${a.id} 的最窄處只有約 ${w}px（建議 ≥ ${need}px）${at ? `，卡在 (${at.x}, ${at.y}) 附近` : ''}`); }
  }
  // 4. 門前空地：門口周圍 R 內要有足夠站位（至少 220×140 約等於半徑 70 的圓）
  for (const b of L.buildings || []) {
    if (b.role === 'decor' || !b.door) continue;
    let free = 0, tot = 0;
    for (let dy = -70; dy <= 70; dy += cell) for (let dx = -110; dx <= 110; dx += cell) { tot++; if (col.canStand(b.door.x + dx, b.door.y - col.hero.footOff + dy)) free++; }
    if (free / tot < 0.55) warnings.push(`建築 ${b.id} 門前空地不足（可站比例 ${(free / tot * 100).toFixed(0)}%）`);
  }
  // 5. 建築地基互相重疊
  const feet = col.feet;
  for (let i = 0; i < feet.length; i++) for (let j = i + 1; j < feet.length; j++) {
    const a = feet[i], b = feet[j];
    if (a.bb.x2 < b.bb.x1 || b.bb.x2 < a.bb.x1 || a.bb.y2 < b.bb.y1 || b.bb.y2 < a.bb.y1) continue;
    if (a.poly.some(([x, y]) => pointInPoly(x, y, b.poly)) || b.poly.some(([x, y]) => pointInPoly(x, y, a.poly))) errors.push(`建築 ${a.id} 與 ${b.id} 的地基重疊`);
  }
  // 6. 建築錨點（地基最前面的角）必須在可走區內或貼著邊（地基背面常常刻意伸進牆裡，不算）
  for (const b of L.buildings || []) if (b.role !== 'decor' && !col.walk.some((p) => pointInPoly(b.x, b.y, p) || distToPolyEdge(b.x, b.y, p) < 40)) warnings.push(`建築 ${b.id} 的錨點 (${b.x}, ${b.y}) 在可走區外`);
  // 7. 可走面積統計
  let walkable = 0; for (let i = 0; i < grid.data.length; i++) walkable += grid.data[i];
  const stats = { anchors: anchors.length, walkablePct: +(walkable / grid.data.length * 100).toFixed(1), minCorridorPx: Number.isFinite(minWidth) ? minWidth : 0, minCorridorAt: minAnchor, cell };
  return { errors, warnings, stats, grid, anchors, collision: col };
}

/** 把版面轉成給 TownScene 用的導航格（英雄座標空間） */
export function layoutNavGrid(L, cell = 16) {
  const col = buildCollision(L);
  return { grid: buildNavGrid(L.world.w, L.world.h, cell, col.canStand, { conservative: true }), collision: col };
}

export { movePoly };
