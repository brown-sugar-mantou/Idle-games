// V360：每日簽到介面。兩處共用同一份畫面：①成就視窗「每日／每週」分頁最上方 ②每天第一次進遊戲的彈窗
import { loginStatus } from '../logic/loginReward.js?v=400';
import { LOGIN_CYCLE, LOGIN_MILESTONES } from '../data/loginRewards.js?v=400';

export function rewardLine(r) {
  const p = [];
  if (r.crystals) p.push(`🔮魂晶 ×${r.crystals}`);
  if (r.protectStones) p.push(`🛡️保護石 ×${r.protectStones}`);
  if (r.dust) p.push(`💎粉塵 ×${r.dust}`);
  if (r.petEssence) p.push(`✨精華 ×${r.petEssence}`);
  if (r.runeTier) p.push(`🔶${r.runeTier} 階符文`);
  return p.join('　');
}
const shortReward = (r) => {
  const p = [];
  if (r.crystals) p.push(`🔮${r.crystals}`);
  if (r.protectStones) p.push(`🛡️${r.protectStones}`);
  if (r.dust) p.push(`💎${r.dust}`);
  if (r.petEssence) p.push(`✨${r.petEssence}`);
  if (r.runeTier) p.push(`🔶T${r.runeTier}`);
  return p.join('<br>');
};

const CSS = `
.lg-wrap{border:1px solid rgba(250,204,21,.35);border-radius:12px;background:linear-gradient(180deg,rgba(40,28,10,.92),rgba(16,13,18,.96));padding:12px 14px;}
.lg-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;}
.lg-title{color:#fde68a;font-weight:800;font-size:15px;}
.lg-sub{color:#cbd5e1;font-size:12px;}
.lg-strip{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;}
.lg-cell{position:relative;border-radius:9px;padding:7px 4px 6px;text-align:center;border:1px solid rgba(138,102,50,.4);background:rgba(16,13,18,.9);min-height:74px;}
.lg-cell .d{font-size:11px;color:#94a3b8;margin-bottom:3px;}
.lg-cell .r{font-size:11.5px;color:#fef3c7;line-height:1.5;}
.lg-cell.done{border-color:rgba(34,197,94,.55);background:rgba(20,50,30,.55);}
.lg-cell.done .r{opacity:.55;}
.lg-cell.done::after{content:'✓';position:absolute;top:3px;right:6px;color:#4ade80;font-weight:900;font-size:14px;}
.lg-cell.now{border-color:#fbbf24;box-shadow:0 0 14px rgba(251,191,36,.55);animation:lgPulse 1.4s ease-in-out infinite;}
.lg-cell.big{background:linear-gradient(180deg,rgba(120,53,15,.55),rgba(16,13,18,.92));}
.lg-cell.big .d::after{content:' 👑';}
@keyframes lgPulse{50%{box-shadow:0 0 22px rgba(251,191,36,.9);}}
.lg-info{margin-top:9px;display:flex;flex-direction:column;gap:3px;font-size:12px;color:#cbd5e1;line-height:1.6;}
.lg-info b{color:#fde68a;}
.lg-warn{color:#fca5a5;}
.lg-ok{color:#86efac;}
.lg-act{margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
.lg-claim{padding:10px 26px;font-size:15px;font-weight:800;border-radius:10px;border:1px solid #fbbf24;background:linear-gradient(180deg,#f59e0b,#b45309);color:#fff;cursor:pointer;text-shadow:0 1px 2px #000;}
.lg-claim:disabled{filter:grayscale(.85);opacity:.6;cursor:default;border-color:#64748b;}
.lg-gave{margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(34,197,94,.12);border:1px solid rgba(34,197,94,.4);color:#bbf7d0;font-size:12.5px;line-height:1.7;}
#login-popup{position:fixed;inset:0;z-index:9300;display:flex;align-items:center;justify-content:center;background:rgba(3,5,10,.62);}
#login-popup.hidden{display:none;}
#login-popup .lg-card{width:min(560px,94vw);}
`;
function ensureCss() {
  if (document.getElementById('login-ui-css')) return;
  const s = document.createElement('style'); s.id = 'login-ui-css'; s.textContent = CSS; document.head.appendChild(s);
}

/** 七格＋說明＋領取鈕。回傳 HTML 字串（由呼叫端綁定 [data-lg-claim]） */
export function loginPanelHtml(state, ts = Date.now(), opts = {}) {
  const st = loginStatus(state, ts);
  const n = st.total % LOGIN_CYCLE.length;
  const filled = (st.claimedToday && n === 0 && st.total > 0) ? LOGIN_CYCLE.length : n;
  const cells = LOGIN_CYCLE.map((r, i) => {
    const cls = i < filled ? 'done' : (i === filled && !st.claimedToday ? 'now' : '');
    return `<div class="lg-cell ${cls} ${i === LOGIN_CYCLE.length - 1 ? 'big' : ''}"><div class="d">第 ${i + 1} 天</div><div class="r">${shortReward(r)}</div></div>`;
  }).join('');
  const lines = [];
  lines.push(`🔥 連續簽到 <b>${st.streakNow}</b> 天（歷史最長 ${st.best} 天）・累計 <b>${st.total}</b> 天`);
  if (st.canClaim && st.broken) lines.push(`<span class="lg-warn">連續簽到已中斷：領取後從第 1 天重新累積。七天獎勵照常往下領，累計天數不受影響。</span>`);
  else if (st.canClaim && st.useGrace) lines.push(`<span class="lg-ok">🛡️ 你昨天漏簽，已自動使用「寬限」：連續天數不會中斷。</span>`);
  lines.push(st.graceReady ? `<span class="lg-ok">🛡️ 寬限已就緒：漏簽剛好 1 天，連續不中斷</span>` : `<span style="color:#94a3b8;">🛡️ 每累積 7 次簽到可獲得 1 次寬限</span>`);
  if (st.nextMilestone) {
    const m = LOGIN_MILESTONES.find((x) => x.days === st.nextMilestone.days);
    lines.push(`🎯 再連續 <b>${st.nextMilestone.left}</b> 天（第 ${m.days} 天）→ ${rewardLine(m.reward)}${m.once ? '' : '（可重複領取）'}`);
  }
  const act = opts.noButton ? '' : `<div class="lg-act"><button type="button" class="lg-claim" data-lg-claim ${st.canClaim ? '' : 'disabled'}>${st.canClaim ? `🎁 領取第 ${st.day} 天獎勵` : '✓ 今日已簽到'}</button>${st.canClaim ? `<span class="lg-sub">今天的獎勵：${rewardLine(st.reward)}</span>` : '<span class="lg-sub">明天（本地時間 0 點換日）再來領下一天</span>'}</div>`;
  return `<div class="lg-wrap">
    <div class="lg-head"><span class="lg-title">☀️ 每日簽到</span><span class="lg-sub">每日 0 點（本地時間）換日・領取不會過期堆疊</span></div>
    <div class="lg-strip">${cells}</div>
    <div class="lg-info">${lines.map((l) => `<div>${l}</div>`).join('')}</div>${act}${(_lastGave && !st.canClaim && Date.now() - _lastGave.t < 300000) ? `<div class="lg-gave" data-lg-gave>${_lastGave.html}</div>` : ''}</div>`;
}

export function gaveHtml(res) {
  if (!res || !res.ok) return '';
  const rows = [`第 ${res.day} 天獎勵：${res.gave.join('、') || '—'}`];
  for (const m of res.milestones || []) rows.push(`🎯 連續 ${m.days} 天里程碑：${m.gave.join('、')}`);
  if (res.usedGrace) rows.push('🛡️ 已使用寬限，連續天數保留');
  else if (res.broke) rows.push('連續簽到已重新計算（累計天數與七天獎勵進度保留）');
  return rows.join('<br>');
}

let _lastGave = null;   // 剛領到的獎勵訊息（重畫後仍要看得到）

/** 把簽到面板畫進 container；onClaim() 必須回傳 claimLogin 的結果。rerender＝外部整頁重畫（成就視窗）；沒有就自己重畫 */
export function renderLoginPanel(container, state, { onClaim, rerender, ts } = {}) {
  ensureCss();
  container.innerHTML = loginPanelHtml(state, ts);
  const btn = container.querySelector('[data-lg-claim]');
  if (btn) btn.onclick = () => {
    const res = onClaim?.();
    if (res?.ok) _lastGave = { html: gaveHtml(res), t: Date.now() };
    if (rerender) rerender(); else renderLoginPanel(container, state, { onClaim, rerender, ts });
  };
}

/** 每天第一次進遊戲的彈窗 */
export class LoginPopup {
  constructor({ getState, onClaim, canShow } = {}) {
    this.getState = getState; this.onClaim = onClaim; this.canShow = canShow;
    this.shownKey = '';          // 今天已經彈過（關掉不領也不再煩你，直到隔天）
    this.el = null;
  }

  _ensure() {
    ensureCss();
    if (this.el) return this.el;
    const el = document.createElement('div');
    el.id = 'login-popup'; el.className = 'hidden';
    el.innerHTML = '<div class="lg-card"></div>';
    el.addEventListener('click', (e) => { if (e.target === el) this.hide(); });
    document.body.appendChild(el);
    this.el = el; return el;
  }

  isOpen() { return !!this.el && !this.el.classList.contains('hidden'); }

  /** 條件：今天可領、今天還沒彈過、外部允許（沒有其他視窗／引導在進行） */
  maybeShow(ts = Date.now()) {
    const st = this.getState?.(); if (!st) return false;
    const s = loginStatus(st, ts);
    if (!s.canClaim || this.shownKey === s.todayKey) return false;
    if (this.canShow && !this.canShow()) return false;
    this.shownKey = s.todayKey;
    this.show(ts);
    return true;
  }

  show(ts = Date.now()) {
    const el = this._ensure(); const card = el.querySelector('.lg-card');
    const paint = () => {
      renderLoginPanel(card, this.getState(), { onClaim: this.onClaim, rerender: paint, ts });
      let close = card.querySelector('[data-lg-close]');
      if (!close) { const act = card.querySelector('.lg-act'); if (act) { close = document.createElement('button'); close.type = 'button'; close.dataset.lgClose = '1'; close.className = 'btn-ghost-sm'; close.style.padding = '8px 16px'; act.appendChild(close); } }
      if (close) { close.textContent = loginStatus(this.getState(), ts).canClaim ? '稍後再說' : '完成'; close.onclick = () => this.hide(); }
    };
    paint();
    el.classList.remove('hidden');
  }

  hide() { this.el?.classList.add('hidden'); }
}
