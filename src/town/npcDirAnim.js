// v323: 主城 NPC 方向動畫選擇
// 新圖（<角色>_walk_side／_walk_front／_walk_back、_idle_side／_idle_back）放在獨立的方向圖集
// atlas_town_npc_dir_chN；沒有新圖的角色或方向，一律退回舊的正面 <角色>_walk／<角色>_idle，
// 所以新圖可以分批交付，沒交的角色維持現況。
import { npcFlipX } from './npcFacing.js?v=399';

export function dirAtlasKey(npcAtlasKey) {
  return npcAtlasKey.replace('town_npc_atlas_', 'town_npc_dir_atlas_');
}

// 依方向圖集內實際存在的幀，註冊 <角色>_<walk|idle>_<side|front|back> 動畫
export function registerDirAnims(scene, npcAtlasKey) {
  const dirKey = dirAtlasKey(npcAtlasKey);
  if (!scene.textures.exists(dirKey)) return 0;
  const groups = new Map();
  for (const fn of scene.textures.get(dirKey).getFrameNames()) {
    const m = /^(.+)_(walk|idle)_(side|front|back)_(\d+)$/.exec(fn);
    if (!m) continue;
    const key = `${m[1]}_${m[2]}_${m[3]}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push([Number(m[4]), fn]);
  }
  let n = 0;
  for (const [key, arr] of groups) {
    if (scene.anims.exists(key)) continue;
    arr.sort((a, b) => a[0] - b[0]);
    scene.anims.create({
      key,
      frames: arr.map(([, fn]) => ({ key: dirKey, frame: fn })),
      frameRate: key.includes('_walk_') ? 11 : 5,
      repeat: -1,
    });
    n += 1;
  }
  return n;
}

// 由位移向量決定朝向：水平為主 → side；往下 → front；往上 → back
export function dirFromVector(dx, dy) {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax >= ay * 0.8) return 'side';
  return dy > 0 ? 'front' : 'back';
}

const EPS = 0.08;

// kind: 'walk' | 'idle'；dx/dy: 本幀位移（walk）或「想面向的方向」（idle，例如朝玩家）
// memo: 掛在精靈上的記憶物件（記住最後朝向，停下時沿用）
// 回傳 { key, flipX }；flipX 為 null 表示「不改變目前翻轉」
export function pickNpcAnim(scene, frame, kind, dx, dy, memo) {
  const moved = Math.abs(dx) > EPS || Math.abs(dy) > EPS;
  if (moved) {
    memo.dir = dirFromVector(dx, dy);
    if (Math.abs(dx) > EPS) memo.left = dx < 0;
  }
  const dir = memo.dir || 'front';
  const dirKey = `${frame}_${kind}_${dir}`;
  if (scene.anims.exists(dirKey)) {
    // 新圖：原圖一律朝右，往左就翻轉；front／back 不翻轉
    return { key: dirKey, flipX: dir === 'side' ? !!memo.left : false };
  }
  // 沒有該方向的新圖：退回舊的正面圖與舊翻轉規則
  const legacy = `${frame}_${kind}`;
  return {
    key: scene.anims.exists(legacy) ? legacy : null,
    flipX: Math.abs(dx) > EPS ? npcFlipX(frame, dx < 0) : null,
  };
}

// 套用到精靈：必要時換動畫與翻轉
export function applyNpcAnim(scene, sprite, frame, kind, dx, dy) {
  if (!sprite?.anims || !frame) return;
  const memo = sprite.__npcDir || (sprite.__npcDir = {});
  const pick = pickNpcAnim(scene, frame, kind, dx, dy, memo);
  if (pick.key && sprite.anims.currentAnim?.key !== pick.key) sprite.play(pick.key, true);
  if (pick.flipX !== null && sprite.flipX !== pick.flipX) sprite.setFlipX(pick.flipX);
}
