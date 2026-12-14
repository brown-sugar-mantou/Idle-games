// V377：人物 12 向走路（每 30° 一個方向）；V378：加入 12 向待機；V379：加入 12 向普攻 1（atk1）。
import { isNoviceStage } from '../logic/isekai.js?v=400';

// 角度定義：0° ＝ 往畫面下方走（正面朝鏡頭）、90° ＝ 往右走（側面）、180° ＝ 往上走（背面）；
// 往左的方向用同一組圖左右翻轉（flipX）。目前只有法師有新圖，其他職業自動沿用舊的 4 向走路，不會 404。

/** 已有 12 向新圖的職業（圖集：assets/heroes/atlas_<cid>_dir12.png，含走路與待機） */
export const HERO_DIR12_READY = { mage: true, novice_m: true, novice_f: true };

/**
 * 美術用的 cid：穿越模式、還沒覺醒（無職旅人）且已選性別時，用男／女主角的專屬 12 向圖（novice_m／novice_f）；
 * 其餘一律回傳原本的職業 id（旗標關閉時行為與以前完全相同）。
 */
export function dir12Cid(state, cid) {
  if (isNoviceStage(state)) {
    const g = state.isekai.gender;
    if (g === 'm') return 'novice_m';
    if (g === 'f') return 'novice_f';
  }
  return cid;
}

export const DIR12_ANGLES = [0, 30, 60, 90, 120, 150, 180];
const PREFIX = { warrior: 'wf', ranger: 'rf', mage: 'mf', novice_m: 'xm', novice_f: 'xf', paladin: 'pf', necro: 'nf', assassin: 'af' };
const ANIM_SHORT = { warrior: 'w', ranger: 'r', mage: 'm', novice_m: 'xm', novice_f: 'xf', paladin: 'p', necro: 'n', assassin: 'a' };
const WALK_FPS = { mage: 11, novice_m: 11, novice_f: 11 };
const ATK_FPS = { mage: 15, novice_m: 15, novice_f: 15 };   // 與舊 4 向普攻同速（BattleScene 的 def.atkFps）

/**
 * 走路動畫「播放速度 1 倍」時，腳剛好不滑的移動速度（世界座標 px/秒）。
 * 估算：自然步伐每步約身高 45%（≈88 圖像素）、一個循環 2 步、11 格/秒 ÷ 8 格 ＝ 0.727 秒、角色縮放 0.56
 * → 88×2÷0.727×0.56 ≈ 136。實際移動速度高於這個值時，播放速度會跟著加快（有上限），超過上限就會有腳滑感。
 */
export const DIR12_REF_SPEED = 136;
export const DIR12_TIMESCALE_MAX = 1.8;

export function dir12Ready(cid) { return !!HERO_DIR12_READY[cid]; }

export function dir12AtlasInfo(cid) {
  return {
    key: `atlas_${cid}_dir12`,
    png: `./assets/heroes/atlas_${cid}_dir12.png?v=400`,
    json: `./assets/heroes/atlas_${cid}_dir12.json?v=400`,
  };
}

export function dir12AnimKey(cid, angle, act = 'walk') { return `${ANIM_SHORT[cid] || 'm'}12_a${angle}_${act}`; }

/**
 * 依移動向量挑 12 向的方向（含防抖）。
 * @param prevAngle 上一次選的角度（0～180，沒有就傳 null）
 * @returns { angle: 0|30|…|180, flip: boolean }
 */
export function pickSector12(vx, vy, prevAngle = null, prevFlip = false) {
  // 速度（接近）零時方向沒有意義（例如剛放開按鍵、動畫還在收尾）：沿用上一個方向，避免瞬間彈成 0°
  if (prevAngle != null && Math.hypot(vx, vy) < 1e-6) return { angle: prevAngle, flip: !!prevFlip };
  const deg = Math.atan2(Math.abs(vx), vy) * 180 / Math.PI;      // 0＝往下、90＝橫向、180＝往上（左右對稱，取絕對值）
  let cand = Math.round(deg / 30) * 30;
  cand = Math.max(0, Math.min(180, cand));
  // 防抖：離上一個方向的中心不到 20° 就不換（扇區邊界 15°，多出 5° 的緩衝）
  if (prevAngle != null && cand !== prevAngle && Math.abs(deg - prevAngle) < 20) cand = prevAngle;
  // 左右翻轉：橫向分量夠明顯（≥ 速度的 12%）才依 vx 決定；幾乎正上/正下走時沿用上一次的翻轉，避免左右來回閃
  const sp = Math.hypot(vx, vy);
  const flip = sp > 1e-6 && Math.abs(vx) >= 0.12 * sp ? vx < 0 : !!prevFlip;
  return { angle: cand, flip };
}

/** 需要時才載入該職業的 12 向走路圖集（只載一次；載入完成前呼叫端沿用舊的 4 向走路）。 */
export function ensureDir12Loaded(scene, cid) {
  if (!dir12Ready(cid)) return false;
  const info = dir12AtlasInfo(cid);
  if (scene.textures.exists(info.key)) return true;
  scene._dir12Queued = scene._dir12Queued || {};
  if (!scene._dir12Queued[cid] && scene.load) {
    scene._dir12Queued[cid] = true;
    scene.load.atlas(info.key, info.png, info.json);
    if (!scene.load.isLoading()) scene.load.start();
  }
  return false;
}

/** 把 12 向走路動畫註冊進場景（圖集載入完成後呼叫；已註冊就略過）。回傳是否可用。 */
export function registerDir12Anims(scene, cid) {
  if (!dir12Ready(cid)) return false;
  const info = dir12AtlasInfo(cid);
  if (!scene.textures.exists(info.key)) return false;
  const tex = scene.textures.get(info.key);
  const pre = PREFIX[cid];
  for (const a of DIR12_ANGLES) {
    if (!scene.anims.exists(dir12AnimKey(cid, a, 'walk'))) {
      if (!tex.has(`${pre}12_a${a}_walk_7`)) return false;
      scene.anims.create({
        key: dir12AnimKey(cid, a, 'walk'),
        frames: Array.from({ length: 8 }, (_, i) => ({ key: info.key, frame: `${pre}12_a${a}_walk_${i}` })),
        frameRate: WALK_FPS[cid] || 11,
        repeat: -1,
      });
    }
    if (!scene.anims.exists(dir12AnimKey(cid, a, 'idle'))) {
      if (!tex.has(`${pre}12_a${a}_idle_3`)) return false;
      scene.anims.create({
        key: dir12AnimKey(cid, a, 'idle'),
        frames: Array.from({ length: 4 }, (_, i) => ({ key: info.key, frame: `${pre}12_a${a}_idle_${i}` })),
        frameRate: 5,
        repeat: -1,
      });
    }
    if (!scene.anims.exists(dir12AnimKey(cid, a, 'atk1'))) {
      if (!tex.has(`${pre}12_a${a}_atk1_3`)) return false;
      scene.anims.create({
        key: dir12AnimKey(cid, a, 'atk1'),
        frames: Array.from({ length: 4 }, (_, i) => ({ key: info.key, frame: `${pre}12_a${a}_atk1_${i}` })),
        frameRate: ATK_FPS[cid] || 15,
        repeat: 0,
      });
    }
  }
  return true;
}

/**
 * 走路時呼叫（每幀）：挑方向、翻轉、播放；換方向時保留目前的步伐相位，避免腳突然跳位。
 * @param st 場景自己保存的狀態物件（會寫入 st.dir12Angle）
 * @returns 是否已處理（false 時請走原本的 4 向走路）
 */
export function playDir12Walk(scene, sprite, cid, vx, vy, st, spd) {
  if (!dir12Ready(cid) || !ensureDir12Loaded(scene, cid) || !registerDir12Anims(scene, cid)) return false;
  // 速度很小（剛放開按鍵、走路動畫在收尾的短暫期間）不重新判斷方向，沿用上一個
  const pick = (spd < 12 && st.dir12Angle != null) ? { angle: st.dir12Angle, flip: !!st.dir12Flip } : pickSector12(vx, vy, st.dir12Angle ?? null, st.dir12Flip ?? false);
  st.dir12Angle = pick.angle;
  st.dir12Flip = pick.flip;
  const key = dir12AnimKey(cid, pick.angle);
  sprite.setFlipX(pick.flip);
  const cur = sprite.anims.currentAnim;
  if (!cur || cur.key !== key) {
    const idx = (cur && cur.key.includes('12_a') && sprite.anims.currentFrame) ? sprite.anims.currentFrame.index - 1 : 0;
    sprite.play({ key, startFrame: Math.max(0, Math.min(7, idx)) }, true);
  } else if (sprite.anims.isPaused) {
    sprite.anims.resume();
  }
  sprite.anims.timeScale = Math.max(0.8, Math.min(DIR12_TIMESCALE_MAX, spd / DIR12_REF_SPEED));
  return true;
}

/** 依「面向的位移」（例如朝目標、朝滑鼠）設定 12 向面向，讓之後的待機接續這個方向。 */
export function setDir12Facing(st, dx, dy) {
  if (!st) return;
  const pick = pickSector12(dx, dy, st.dir12Angle ?? null, st.dir12Flip ?? false);
  st.dir12Angle = pick.angle;
  st.dir12Flip = pick.flip;
}

/** 4 向面向（down／up／right＋是否翻轉）→ 12 向初始角度（尚未移動過時用） */
export function dir12FromLegacy(heroDir, flipX) {
  if (heroDir === 'up') return { angle: 180, flip: false };
  if (heroDir === 'right' || heroDir === 'left') return { angle: 90, flip: !!flipX || heroDir === 'left' };
  return { angle: 0, flip: false };
}

/**
 * 站著不動時呼叫（每幀）：用最後的 12 向面向播待機（沒有就由舊的 4 向面向換算）。
 * @returns 是否已處理（false 時請走原本的 4 向待機）
 */
export function playDir12Idle(scene, sprite, cid, st, heroDir, heroFlipX) {
  if (!dir12Ready(cid) || !ensureDir12Loaded(scene, cid) || !registerDir12Anims(scene, cid)) return false;
  if (st.dir12Angle == null) {
    const g = dir12FromLegacy(heroDir, heroFlipX);
    st.dir12Angle = g.angle; st.dir12Flip = g.flip;
  }
  const key = dir12AnimKey(cid, st.dir12Angle, 'idle');
  sprite.setFlipX(!!st.dir12Flip);
  if (sprite.anims.currentAnim?.key !== key) sprite.play(key, true);
  else if (sprite.anims.isPaused) sprite.anims.resume();
  sprite.anims.timeScale = 1;
  return true;
}

/**
 * 普攻 1（atk1）用 12 向圖：依最後的 12 向面向（faceHeroToward 會設成朝向目標）播放，播完停在最後一格。
 * @param restart true＝重新開始播（剛出手時）；false＝已在播同一個就不打斷（每幀呼叫用）
 * @returns 是否已處理（false 時請走原本的 4 向普攻）
 */
export function playDir12Attack(scene, sprite, cid, st, heroDir, heroFlipX, restart = false) {
  if (!dir12Ready(cid) || !ensureDir12Loaded(scene, cid) || !registerDir12Anims(scene, cid)) return false;
  if (st.dir12Angle == null) {
    const g = dir12FromLegacy(heroDir, heroFlipX);
    st.dir12Angle = g.angle; st.dir12Flip = g.flip;
  }
  const key = dir12AnimKey(cid, st.dir12Angle, 'atk1');
  if (!scene.anims.exists(key)) return false;
  sprite.setFlipX(!!st.dir12Flip);
  sprite.anims.timeScale = 1;
  if (sprite.anims.isPaused) sprite.anims.resume();
  if (restart || sprite.anims.currentAnim?.key !== key) sprite.play(key, false);
  return true;
}
