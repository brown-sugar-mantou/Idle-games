// V360：榜單同步。每秒由 main.js 呼叫 tick()：更新個人最佳 → 有新紀錄且登入中且願意參加 → 送上線（每榜至少隔 60 秒）。
// 規則還沒開通（permission-denied）就安靜退避 10 分鐘再試，不影響遊戲。
import { pendingPublish, updateRecords } from '../logic/leaderboard.js?v=399';
import { publishLeaderboardValue, leaderboardState } from '../auth/firebase.js?v=399';
import { LB_PUBLISH_GAP_MS } from '../data/leaderboard.js?v=399';

const OPT_KEY = 'idle_arpg_lb_optin';
export const lbOptIn = () => { try { return localStorage.getItem(OPT_KEY) !== '0'; } catch { return true; } };      // 預設參加（登入後才會真的送出）
export const setLbOptIn = (v) => { try { localStorage.setItem(OPT_KEY, v ? '1' : '0'); } catch { /* 無痕模式 */ } };

export class LeaderboardSync {
  constructor() { this.sent = {}; this.uid = ''; this.lastAt = {}; this.backoffUntil = 0; this.busy = false; this.status = 'idle'; }

  _load(uid) { try { this.sent = JSON.parse(localStorage.getItem('idle_arpg_lb_sent_' + uid) || '{}') || {}; } catch { this.sent = {}; } }
  _save() { try { localStorage.setItem('idle_arpg_lb_sent_' + this.uid, JSON.stringify(this.sent)); } catch { /* 無痕模式 */ } }
  /** 退出榜單後清掉「已送出」記錄，下次重新參加才會重送 */
  resetSent() { this.sent = {}; this.lastAt = {}; if (this.uid) this._save(); }

  async tick(st, now = Date.now()) {
    if (!st || !st.playStats) return;
    updateRecords(st);                                        // 個人最佳不論有沒有上線都要記
    if (!lbOptIn() || this.busy || now < this.backoffUntil) return;
    const ls = leaderboardState();
    if (!ls.signedIn || ls.disabled) return;
    if (ls.uid !== this.uid) { this.uid = ls.uid; this._load(ls.uid); }
    const pend = pendingPublish(st, this.sent).filter((p) => now - (this.lastAt[p.board] || 0) >= LB_PUBLISH_GAP_MS);
    if (!pend.length) return;
    this.busy = true;
    try {
      for (const p of pend) {
        const r = await publishLeaderboardValue(p.board, p.value, { name: st.nickname, classId: st.classId, level: st.level });
        this.lastAt[p.board] = now;
        if (r.ok) { this.sent[p.board] = p.value; this._save(); this.status = 'ok'; }
        else if (r.reason === 'permission-denied') { this.status = 'denied'; this.backoffUntil = now + 10 * 60 * 1000; break; }
        else if (r.reason === 'guest' || r.reason === 'no-firebase') { this.status = r.reason; break; }
        else this.status = 'error';
      }
    } catch { this.status = 'error'; } finally { this.busy = false; }
  }
}
