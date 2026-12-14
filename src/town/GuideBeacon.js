// V360：引導用「自動巡路」視覺。主城場景裡給目標畫三樣東西：
//   1. 目標腳下的金色脈衝光圈＋頭上跳動的 ▼ 與名稱（含預估幾秒走到）
//   2. 從英雄沿 A* 路線到目標的流動光點（跟著路線繞牆，不是直線）
//   3. 目標在畫面外時，畫面邊緣有一個指向它的箭頭（DOM，不受鏡頭縮放影響）
// 真正「自動走過去」由 TownScene.guideWalkTo() 呼叫既有的 _setMoveTarget（到了會自動開啟設施）。
import { findPath } from '../logic/townNav.js?v=400';

const GOLD = 0xfacc15;

export class GuideBeacon {
  constructor(scene) {
    this.scene = scene;
    this.target = null;            // { x, y, id }
    this.label = '';
    this.path = null;              // [{x,y}] 世界座標（含起點）
    this.pathLen = 0;
    this._planAt = -1e9; this._planHero = { x: -1e9, y: -1e9 };
    this._etaShown = -1;
    this.trail = scene.add.graphics().setDepth(4300);
    this.ring = scene.add.image(0, 0, 'fx_glow').setTint(GOLD).setBlendMode(Phaser.BlendModes.ADD).setDepth(4301).setVisible(false);
    this.ring2 = scene.add.image(0, 0, 'fx_glow').setTint(0xfff3b0).setBlendMode(Phaser.BlendModes.ADD).setDepth(4301).setVisible(false);
    this.pin = scene.add.text(0, 0, '▼', { fontFamily: 'Noto Sans TC, sans-serif', fontSize: '46px', color: '#fde047', stroke: '#422006', strokeThickness: 7 }).setOrigin(0.5, 1).setDepth(4302).setVisible(false);
    this.lbl = scene.add.text(0, 0, '', { fontFamily: 'Noto Sans TC, sans-serif', fontSize: '24px', fontStyle: 'bold', color: '#fff7d6', stroke: '#1c1004', strokeThickness: 6, align: 'center' }).setOrigin(0.5, 1).setDepth(4302).setVisible(false);
    this.edge = null;
    this._mkEdge();
  }

  _mkEdge() {
    if (typeof document === 'undefined') return;
    let el = document.getElementById('guide-edge-arrow');
    if (!el) {
      el = document.createElement('div');
      el.id = 'guide-edge-arrow';
      el.style.cssText = 'position:fixed;z-index:8800;pointer-events:none;display:none;width:0;height:0;';
      el.innerHTML = '<div data-a style="position:absolute;left:-26px;top:-26px;width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:40px;color:#fde047;text-shadow:0 0 10px #f59e0b,0 0 3px #000;transform-origin:50% 50%;">➤</div>'
        + '<div data-t style="position:absolute;white-space:nowrap;font:700 14px \'Noto Sans TC\',sans-serif;color:#fff7d6;text-shadow:0 0 4px #000,0 0 8px #000;background:rgba(40,28,10,.82);border:1px solid #fbbf24;border-radius:8px;padding:3px 9px;"></div>';
      document.body.appendChild(el);
    }
    this.edge = el;
  }

  setTarget(obj, label = '') {
    if (!obj) { this.clear(); return; }
    const same = this.target && this.target.id === (obj.id || '') && this.target.x === obj.x && this.target.y === obj.y;
    this.label = label || obj.title || '';
    if (same) return;                       // 引導每 0.4 秒會重複呼叫；同一個目標不要重新規劃路線
    this.target = { x: obj.x, y: obj.y, id: obj.id || '' };
    this._planAt = -1e9; this._etaShown = -1;
  }

  clear() {
    this.target = null; this.path = null; this.pathLen = 0;
    this.trail.clear();
    this.ring.setVisible(false); this.ring2.setVisible(false); this.pin.setVisible(false); this.lbl.setVisible(false);
    if (this.edge) this.edge.style.display = 'none';
  }

  _plan(now) {
    const sc = this.scene, h = sc.hero;
    if (!h || !this.target) return;
    const moved = Math.hypot(h.x - this._planHero.x, h.y - this._planHero.y);
    if (now - this._planAt < 350 || (moved < 24 && this.path)) return;
    this._planAt = now; this._planHero = { x: h.x, y: h.y };
    const tx = this.target.x, ty = this.target.y + 38;
    let pts = null;
    if (sc.nav) {
      const r = findPath(sc.nav, h.x, h.y, tx, ty);
      if (r.ok) pts = [{ x: h.x, y: h.y }, ...r.points];
    }
    if (!pts) pts = [{ x: h.x, y: h.y }, { x: tx, y: ty }];
    this.path = pts;
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    this.pathLen = len;
  }

  update(time) {
    const sc = this.scene;
    if (!this.target || !sc.hero) return;
    this._plan(time);
    const t = this.target, h = sc.hero;
    const direct = Math.hypot(t.x - h.x, t.y - h.y);
    const near = direct < 170;
    // 光圈與頭上標示
    const pulse = 0.5 + 0.12 * Math.sin(time / 210);
    this.ring.setPosition(t.x, t.y + 34).setScale(pulse * 2.2, pulse * 1.1).setAlpha(0.55 + 0.25 * Math.sin(time / 210)).setVisible(true);
    this.ring2.setPosition(t.x, t.y + 34).setScale(pulse * 1.2, pulse * 0.6).setAlpha(0.8).setVisible(true);
    const bob = 9 * Math.sin(time / 240);
    this.pin.setPosition(t.x, t.y - 118 + bob).setVisible(true);
    const speed = sc.townData?.moveSpeed ?? 320;
    const eta = Math.max(1, Math.round(this.pathLen / speed));
    if (eta !== this._etaShown || !this.lbl.visible) {
      this._etaShown = eta;
      this.lbl.setText(near ? this.label : `${this.label}\n約 ${eta} 秒`);
    }
    this.lbl.setPosition(t.x, t.y - 166 + bob).setVisible(true);

    // 流動光點（沿 A* 路線；接近目標就不畫）
    this.trail.clear();
    if (!near && this.path && this.path.length > 1) {
      const SP = 70, phase = (time * 0.07) % SP;
      let acc = -phase, n = 0;
      for (let i = 1; i < this.path.length && n < 46; i++) {
        const a = this.path[i - 1], b = this.path[i];
        const seg = Math.hypot(b.x - a.x, b.y - a.y);
        if (seg < 1) continue;
        while (acc + SP <= seg && n < 46) {
          acc += SP;
          if (acc >= 0) {
            const k = acc / seg, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
            const fade = Math.max(0.25, 1 - n / 46);
            this.trail.fillStyle(GOLD, 0.22 * fade).fillCircle(x, y, 12);
            this.trail.fillStyle(0xfff3b0, 0.95 * fade).fillCircle(x, y, 5.5);
            n++;
          }
        }
        acc -= seg;
      }
    }

    // 畫面外箭頭
    this._edge(time, direct, eta);
  }

  _edge(time, direct, eta) {
    const el = this.edge, sc = this.scene;
    if (!el) return;
    const cam = sc.cameras.main, v = cam.worldView, z = cam.zoom || 1;
    const t = this.target;
    const margin = 50;
    const inView = t.x > v.x + margin / z && t.x < v.right - margin / z && t.y > v.y + margin / z && t.y < v.bottom - margin / z;
    if (inView) { el.style.display = 'none'; return; }
    const canvas = sc.game.canvas, rc = canvas.getBoundingClientRect();
    const sx = rc.left + (t.x - v.x) * z * (rc.width / cam.width);
    const sy = rc.top + (t.y - v.y) * z * (rc.height / cam.height);
    const cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    // 從畫面中心朝目標射線，落在「內縮矩形」的邊上（避開四個角落的 HUD：左上名片、右上小地圖、左下聊天、下方技能列）
    const L = rc.left + 70, R = rc.right - 70, T = rc.top + 150, B = rc.bottom - 240;
    const dx = sx - cx, dy = sy - cy;
    let k = Infinity;
    if (dx > 0) k = Math.min(k, (R - cx) / dx); else if (dx < 0) k = Math.min(k, (L - cx) / dx);
    if (dy > 0) k = Math.min(k, (B - cy) / dy); else if (dy < 0) k = Math.min(k, (T - cy) / dy);
    if (!Number.isFinite(k)) k = 0;
    let px = cx + dx * k, py = cy + dy * k;
    if (px > rc.right - 390 && py < rc.top + 270) py = rc.top + 270;          // 小地圖
    if (px < rc.left + 440 && py > rc.bottom - 300) px = rc.left + 440;        // 左下聊天框
    el.style.display = 'block'; el.style.left = px + 'px'; el.style.top = py + 'px';
    const a = el.querySelector('[data-a]'); if (a) a.style.transform = `rotate(${ang}rad) scale(${1 + 0.08 * Math.sin(time / 200)})`;
    const tx = el.querySelector('[data-t]');
    if (tx) {
      tx.textContent = `${this.label}・約 ${eta} 秒`;
      const left = px < cx;                    // 標籤放在箭頭內側
      tx.style.left = left ? '30px' : 'auto'; tx.style.right = left ? 'auto' : '30px';
      tx.style.top = (py < cy ? '4px' : '-34px');
    }
  }

  destroy() {
    this.clear();
    try { this.trail.destroy(); this.ring.destroy(); this.ring2.destroy(); this.pin.destroy(); this.lbl.destroy(); } catch { /* 場景已銷毀 */ }
    if (this.edge) { this.edge.remove(); this.edge = null; }
  }
}
