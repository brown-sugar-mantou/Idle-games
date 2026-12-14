// V363：主線的畫面層（全是 DOM）：對白框（打字機、跳過、已看過）、左側追蹤列、任務日誌、完成提示。
// 狀態全在 logic/story.js；❗／❓標記與巡路由 TownScene（storyMark／guideFind／guideWalkTo）。
import { ensureStory, advanceStory, talkTo, nextDialogue, ackDialogue, storyFocus, storyList, loreCount, chapterDoneCount, noteEvent } from '../logic/story.js?v=400';
import { formatStory } from '../logic/storyText.js?v=400';
import { CHAPTERS, QUEST_BY_ID, LORE, LORE_TOTAL } from '../data/story/index.js?v=400';
import { STORY_NPCS, npcKeyOf, npcTown } from '../data/story/npcs.js?v=400';
import { ART, artUrl } from '../data/story/art.js?v=400';

const CSS = `
#story-dialog{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:8800;width:min(820px,95vw);display:flex;background:linear-gradient(180deg,rgba(26,20,34,.98),rgba(10,9,16,.99));border:2px solid #c4b5fd;border-radius:16px;box-shadow:0 0 0 3px rgba(0,0,0,.6),0 12px 44px rgba(0,0,0,.75),0 0 36px rgba(167,139,250,.35);color:#ece6f7;font-family:'Noto Sans TC',sans-serif;animation:sdIn .3s ease-out;}
#story-dialog.hidden{display:none;}
@keyframes sdIn{from{opacity:0;transform:translate(-50%,22px);}to{opacity:1;transform:translate(-50%,0);}}
#story-dialog .sd-pic{flex:0 0 150px;border-right:1px solid rgba(196,181,253,.28);background:radial-gradient(circle at 50% 72%,rgba(167,139,250,.24),transparent 70%);display:flex;align-items:flex-end;justify-content:center;border-radius:14px 0 0 14px;overflow:hidden;position:relative;min-height:176px;}
#story-dialog .sd-pic .p{width:100%;height:176px;background-repeat:no-repeat;display:flex;align-items:center;justify-content:center;font-size:70px;}
#story-dialog .sd-pic.none{display:none;}
#story-dialog .sd-main{flex:1;padding:12px 18px 12px;min-width:0;display:flex;flex-direction:column;}
#story-dialog .sd-who{font-weight:900;font-size:17px;color:#ddd6fe;display:flex;gap:8px;align-items:baseline;}
#story-dialog .sd-who small{font-size:12px;color:#a78bfa;font-weight:700;}
#story-dialog .sd-text{font-size:17px;line-height:1.85;margin:8px 0 6px;min-height:62px;color:#f3eefb;cursor:pointer;flex:1;}
#story-dialog .sd-text.sys{font-style:italic;color:#c7d2fe;text-align:center;}
#story-dialog .sd-bar{display:flex;align-items:center;gap:10px;font-size:12px;color:#a78bfa;}
#story-dialog .sd-dots{flex:1;letter-spacing:3px;}
#story-dialog button{cursor:pointer;font-family:inherit;border-radius:9px;font-weight:800;}
#story-dialog .sd-next{padding:6px 18px;font-size:14px;border:1px solid #c4b5fd;background:linear-gradient(180deg,#7c3aed,#4c1d95);color:#fff;animation:sdP 1.4s ease-in-out infinite;}
@keyframes sdP{50%{box-shadow:0 0 16px rgba(167,139,250,.9);}}
#story-dialog .sd-skip{padding:4px 10px;font-size:12px;border:1px solid rgba(148,163,184,.5);background:rgba(30,41,59,.7);color:#cbd5e1;}
#story-dialog .sd-seen{color:#fbbf24;}
#story-dialog .sd-ch{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;}
#story-tracker{position:fixed;left:16px;top:164px;z-index:7000;width:252px;font-family:'Noto Sans TC',sans-serif;background:linear-gradient(180deg,rgba(40,28,10,.9),rgba(14,11,18,.92));border:1.5px solid #fbbf24;border-radius:12px;padding:7px 10px;color:#f5ecd9;box-shadow:0 4px 16px rgba(0,0,0,.55);}
#story-tracker.hidden{display:none;}
#story-card{position:fixed;inset:0;z-index:8900;background:#000;display:flex;align-items:center;justify-content:center;cursor:pointer;animation:scIn .9s ease;}
#story-card img{width:100%;height:100%;object-fit:cover;}
#story-card .sc-t{position:absolute;left:0;right:0;bottom:12%;text-align:center;color:#fff7e0;text-shadow:0 2px 14px #000,0 0 30px #000;font-family:'Noto Serif TC','Noto Sans TC',serif;}
#story-card .sc-t b{display:block;font-size:clamp(26px,4.2vw,52px);letter-spacing:.12em;}
#story-card .sc-t span{display:block;margin-top:6px;font-size:clamp(14px,1.8vw,22px);letter-spacing:.2em;color:#fde68a;}
#story-card .sc-h{position:absolute;right:18px;bottom:12px;font-size:12px;color:#cbd5e1;opacity:.8;}
@keyframes scIn{from{opacity:0;}to{opacity:1;}}
#story-reveal{position:fixed;inset:0;z-index:8790;background:#000;animation:scIn .8s ease;pointer-events:none;}
#story-reveal img{width:100%;height:100%;object-fit:cover;opacity:.92;}
#story-journal .sj-ico{width:26px;height:26px;vertical-align:middle;margin-right:6px;}
#story-journal .sj-lore .fr{float:left;width:84px;height:84px;object-fit:cover;border-radius:8px;margin:0 10px 4px 0;border:1px solid rgba(251,191,36,.4);}
#story-journal .sj-lore::after{content:'';display:block;clear:both;}
#story-journal .sj-map{height:120px;border-radius:10px;background-size:cover;background-position:center;opacity:.9;margin:6px 0;border:1px solid rgba(251,191,36,.3);}
#story-tracker .st-h{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:900;color:#1c1004;}
#story-tracker .st-tag{background:#fbbf24;border-radius:999px;padding:1px 8px;}
#story-tracker .st-sp{flex:1;}
#story-tracker .st-j{background:transparent;border:1px solid rgba(251,191,36,.5);color:#fde68a;border-radius:6px;font-size:12px;padding:0 6px;cursor:pointer;}
#story-tracker .st-t{font-size:14px;font-weight:900;color:#fde68a;margin-top:3px;}
#story-tracker .st-x{font-size:12.5px;color:#d7cdb6;margin-top:1px;line-height:1.5;}
#story-tracker .st-p{margin-top:4px;display:flex;align-items:center;gap:6px;}
#story-tracker .st-p .tr{flex:1;height:7px;border-radius:99px;background:#1e1b16;border:1px solid rgba(251,191,36,.35);overflow:hidden;}
#story-tracker .st-p .tr i{display:block;height:100%;background:linear-gradient(90deg,#f59e0b,#fde047);}
#story-tracker .st-p span{font-size:11.5px;font-weight:800;color:#fde68a;}
#story-tracker .st-go{margin-top:5px;width:100%;padding:4px 0;border-radius:8px;border:1px solid #fde047;background:linear-gradient(180deg,#f59e0b,#b45309);color:#fff;font-weight:800;font-size:13px;cursor:pointer;font-family:inherit;}
#story-toast{position:fixed;left:50%;top:112px;transform:translateX(-50%);z-index:8650;max-width:min(560px,92vw);background:linear-gradient(180deg,rgba(40,28,10,.97),rgba(18,13,22,.98));border:1.5px solid #fbbf24;color:#fde68a;font:800 14.5px 'Noto Sans TC',sans-serif;padding:8px 20px;border-radius:14px;box-shadow:0 6px 22px rgba(0,0,0,.6);pointer-events:none;animation:sdIn .3s ease-out;text-align:center;line-height:1.6;}
#story-journal{position:fixed;inset:0;z-index:8300;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font-family:'Noto Sans TC',sans-serif;}
#story-journal.hidden{display:none;}
#story-journal .sj{width:min(760px,94vw);max-height:84vh;overflow:auto;background:linear-gradient(180deg,rgba(29,23,16,.93),rgba(14,12,18,.95)),var(--sjbg,none);background-size:cover;border:2px solid #fbbf24;border-radius:16px;padding:14px 18px;color:#f0e6d0;box-shadow:0 12px 44px rgba(0,0,0,.8);}
#story-journal h2{margin:0 0 8px;font-size:20px;color:#fde047;display:flex;align-items:center;}
#story-journal h2 span{flex:1;}
#story-journal h3{margin:14px 0 6px;font-size:15px;color:#fbbf24;border-bottom:1px solid rgba(251,191,36,.3);padding-bottom:3px;}
#story-journal .sj-q{display:flex;gap:8px;padding:4px 0;font-size:14px;align-items:baseline;}
#story-journal .sj-q b{min-width:150px;}
#story-journal .sj-q em{flex:1;font-style:normal;color:#cbbd9c;font-size:13px;}
#story-journal .sj-q.done b{color:#86efac;}
#story-journal .sj-q.locked{opacity:.45;}
#story-journal .sj-q button,#story-journal .sj-x{cursor:pointer;border-radius:7px;border:1px solid rgba(251,191,36,.5);background:transparent;color:#fde68a;font-family:inherit;padding:1px 9px;font-size:12px;}
#story-journal .sj-lore{margin:6px 0;padding:8px 10px;border-radius:9px;background:rgba(251,191,36,.07);border:1px solid rgba(251,191,36,.2);font-size:13.5px;line-height:1.7;}
#story-journal .sj-lore b{color:#fde68a;}
`;

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const STATUS_ICON = { done: '✓', ready: '❓', active: '▶', available: '❗', locked: '○' };

export class StoryUI {
  /**
   * host：{ getState, getScene():'town'|'battle', getTownId(), getTownScene(), toggleTown(), openWaypoint(), save(), log(msg,type), sfx(), enterTownIdx(i) }
   */
  constructor(host) {
    this.host = host; this.dlg = null; this.cur = null; this.lineIdx = 0; this.typing = null; this.full = ''; this.pendingGo = null;
    this.atlasCache = {}; this._tick = null; this._markSig = '';
  }

  mount() {
    if (this.dlg) return;
    const st = document.createElement('style'); st.id = 'story-ui-css'; st.textContent = CSS; document.head.appendChild(st);
    this.dlg = document.createElement('div'); this.dlg.id = 'story-dialog'; this.dlg.className = 'hidden'; document.body.appendChild(this.dlg);
    this.trk = document.createElement('div'); this.trk.id = 'story-tracker'; this.trk.className = 'hidden'; document.body.appendChild(this.trk);
    this.jr = document.createElement('div'); this.jr.id = 'story-journal'; this.jr.className = 'hidden'; document.body.appendChild(this.jr);
    this.jr.addEventListener('click', (e) => { if (e.target === this.jr) this.closeJournal(); });
    window.addEventListener('keydown', (e) => this._key(e), true);
    this._tick = setInterval(() => this.tick(), 500);
  }

  _key(e) {
    if (this.dlg.classList.contains('hidden')) { if (e.key === 'Escape' && !this.jr.classList.contains('hidden')) { this.closeJournal(); e.stopPropagation(); } return; }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); this.advanceLine(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.skipAll(); }
  }

  ctx() { return { townId: this.host.getTownId?.() || null, now: Date.now() }; }

  toast(msg) {
    this._toast?.remove();
    const el = document.createElement('div'); el.id = 'story-toast'; el.textContent = msg; document.body.appendChild(el);
    this._toast = el; setTimeout(() => { if (this._toast === el) { el.remove(); this._toast = null; } }, 3600);
  }

  /** 處理事件：提示＋日誌＋存檔 */
  handleEvents(events) {
    if (!events || !events.length) return;
    const st = this.host.getState();
    for (const e of events) {
      const q = QUEST_BY_ID[e.id]; if (!q) continue;
      if (e.type === 'done') {
        const gave = e.gave && e.gave.length ? `\n${e.gave.join('、')}` : '';
        this.toast(`📜 主線完成：${q.title}${gave}`);
        this.host.log?.(`📜 主線「${q.title}」完成${e.gave && e.gave.length ? '：' + e.gave.join('、') : ''}`, 'victory');
        this.host.sfx?.();
      } else if (e.type === 'accepted' && q.objectives.length) this.host.log?.(`📜 新主線：${q.title} — ${q.journal}`, 'loot');
    }
    this.host.refresh?.(); this.host.save?.();
    void st;
  }

  /** 與劇情 NPC 互動（TownScene → main 的 onTownInteract 呼叫）。回傳 true＝已處理，不要再開原本的視窗 */
  interact(obj) {
    const st = this.host.getState(); if (!st || !st.playStats) return false;
    const townId = this.host.getTownId?.();
    if (obj && obj.action) noteEvent(st, 'facility', obj.action);
    const npc = npcKeyOf(obj, townId);
    if (!npc) return false;
    const events = talkTo(st, npc, this.ctx());
    this.handleEvents(events);
    if (nextDialogue(st)) { this.play(); return true; }
    if (obj && obj.action === 'story_talk') {            // 劇情專用 NPC：沒有新任務時說一句話
      const idle = STORY_NPCS[npc].idle || [];
      this.toast(`${STORY_NPCS[npc].name}：${idle[Math.floor(Math.random() * idle.length)] || '……'}`);
      return true;
    }
    return false;                                         // 一般設施 NPC：沒有劇情就照常開原本的視窗
  }

  // ===== 對白框 =====
  play() {
    const st = this.host.getState(); const d = st && nextDialogue(st);
    if (!d) { this.close(); return; }
    this.cur = d; this.lineIdx = 0; window.__IDLE_STORY_BUSY__ = true;
    const cid = this._cardFor(d.id), seen = st.playStats.story.seen;
    if (cid && !seen[`card_${cid}`]) { seen[`card_${cid}`] = 1; this.host.save?.(); this._showCard(cid, () => this._startDialog(d)); return; }
    this._startDialog(d);
  }

  _startDialog(d) {
    if (this.cur !== d) return;
    this._hideReveal();
    const m = /^d_m(\d+)_4_d$/.exec(d.id), rid = m ? `ch${m[1]}` : (d.id === 'd_m11_2_s' ? 'finale' : '');
    if (rid && ART.reveals.includes(rid)) this._showReveal(rid);
    this.dlg.classList.remove('hidden');
    this._showLine();
  }

  /** 對白對應的章節標題卡：每章第一段開場對白、終章開場、回聲篇 T1 殘影 */
  _cardFor(did) {
    let m = /^d_m(\d+)_1_s$/.exec(did);
    const id = m ? (Number(m[1]) === 11 ? 'finale' : Number(m[1]) === 0 ? 'prologue' : `ch${m[1]}`) : (did === 'd_e1_A_s' ? 'echo' : (did === 'd_m0_1_d' ? 'prologue' : null));
    return id && ART.cards.includes(id) ? id : null;
  }

  _showCard(id, done) {
    this._card?.remove();
    const names = { finale: ['終章', '虛位'], echo: ['回聲篇', '前輩們的殘影'] };
    const ch = CHAPTERS.find((c) => (id === 'prologue' ? c.chapter === 0 : `ch${c.chapter}` === id));
    const [t1, t2] = names[id] || [ch ? ch.name : '', ch ? ch.subtitle : ''];
    const el = document.createElement('div'); el.id = 'story-card';
    el.innerHTML = `<img alt="" src="${artUrl('cards', id)}"><div class="sc-t"><b>${esc(t1)}</b><span>${esc(t2)}</span></div><div class="sc-h">點擊或按空白鍵繼續</div>`;
    document.body.appendChild(el); this._card = el;
    let closed = false;
    const end = () => { if (closed) return; closed = true; clearTimeout(tm); window.removeEventListener('keydown', onKey, true); el.remove(); if (this._card === el) this._card = null; done(); };
    const onKey = (e) => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } };
    window.addEventListener('keydown', onKey, true);
    el.onclick = end; const tm = setTimeout(end, 4200);
  }

  _showReveal(id) {
    this._hideReveal();
    const el = document.createElement('div'); el.id = 'story-reveal'; el.innerHTML = `<img alt="" src="${artUrl('reveals', id)}">`;
    document.body.appendChild(el); this._reveal = el;
  }
  _hideReveal() { if (this._reveal) { this._reveal.remove(); this._reveal = null; } }

  close() { this.cur = null; this._stopType(); this._hideReveal(); this.dlg.classList.add('hidden'); window.__IDLE_STORY_BUSY__ = false; }

  _who(sp, pose) {
    const st = this.host.getState();
    if (sp === 'me') return { name: st.nickname || '歸來者', title: '', icon: '🗡️', npc: null, me: true };
    const n = STORY_NPCS[sp] || {};
    return { name: n.name || '', title: n.title || '', icon: n.icon || '', npc: (n.atlas || n.portrait) ? (pose && n.poses && n.poses[pose] ? { ...n, portrait: n.poses[pose] } : n) : null, sys: sp === 'sys' };
  }

  async _atlas(path) {
    if (this.atlasCache[path]) return this.atlasCache[path];
    const p = fetch(`${path}.json?v=p2`).then((r) => r.json()).catch(() => null);
    this.atlasCache[path] = p; return p;
  }

  async _portrait(npc) {
    if (!npc) return '';
    if (npc.portrait) return `background-image:url('${npc.portrait}?v=400');background-size:cover;background-position:50% 6%;`;   // V368：專屬立繪
    const j = await this._atlas(npc.atlas); const f = j && j.frames && j.frames[npc.frame] && j.frames[npc.frame].frame; const sz = j && j.meta && j.meta.size;
    if (!f || !sz) return '';
    const h = 176, s = h / f.h;
    return `background-image:url('${npc.atlas}.png?v=p2');background-size:${sz.w * s}px ${sz.h * s}px;background-position:${-f.x * s + (150 - f.w * s) / 2}px ${-f.y * s}px;`;
  }

  async _showLine() {
    const st = this.host.getState(); const d = this.cur; if (!d) return;
    const line = d.lines[this.lineIdx]; if (!line) return;
    const w = this._who(line.sp, line.pose);
    const fctx = { name: st.nickname, flags: st.playStats.story.flags, rebirth: st.rebirthCount, tier: st.abyssTierMax, days: Math.ceil((st.playStats.playMs || 0) / 86400000) };
    this.full = formatStory(line.t, fctx);
    const pic = w.sys ? '' : await this._portrait(w.npc);
    if (this.cur !== d) return;
    const total = d.lines.length;
    this.dlg.innerHTML = `${w.sys ? '' : `<div class="sd-pic"><div class="p" style="${pic}">${pic ? '' : esc(w.icon || '')}</div></div>`}
      <div class="sd-main"><div class="sd-who">${esc(w.name)} <small>${esc(w.title)}</small>${d.seen ? '<small class="sd-seen">［已看過］</small>' : ''}</div>
      <div class="sd-text ${w.sys ? 'sys' : ''}" data-sd-text></div>
      <div class="sd-bar"><span class="sd-dots">${d.lines.map((_, i) => (i <= this.lineIdx ? '●' : '○')).join(' ')}</span>
        <button type="button" class="sd-skip" data-sd-skip>跳過（Esc）</button>
        <button type="button" class="sd-next" data-sd-next>${this.lineIdx + 1 >= total ? '結束' : '下一句'}（空白鍵）</button></div>
        <div class="sd-ch" data-sd-ch></div></div>`;
    this.dlg.querySelector('[data-sd-skip]').onclick = () => this.skipAll();
    this.dlg.querySelector('[data-sd-next]').onclick = () => this.advanceLine();
    this.dlg.querySelector('[data-sd-text]').onclick = () => this.advanceLine();
    this._type(this.dlg.querySelector('[data-sd-text]'), d.seen ? 0 : 18);
    this._choices = d.choices && this.lineIdx + 1 >= total ? d.choices : null;
    if (this._choices) {                                  // 最後一句＋選項：隱藏「下一句」，改顯示選項按鈕
      this.dlg.querySelector('[data-sd-next]').style.display = 'none'; this.dlg.querySelector('[data-sd-skip]').style.display = 'none';
      const box = this.dlg.querySelector('[data-sd-ch]');
      this._choices.forEach((c) => { const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'sd-next'; bt.textContent = c.t; bt.onclick = () => this._finish(c.flag); box.appendChild(bt); });
    }
  }

  _type(el, ms) {
    this._stopType();
    if (!ms) { el.textContent = this.full; return; }
    let i = 0; el.textContent = '';
    this.typing = setInterval(() => { i++; el.textContent = this.full.slice(0, i); if (i >= this.full.length) this._stopType(); }, ms);
  }
  _stopType() { if (this.typing) { clearInterval(this.typing); this.typing = null; } }

  advanceLine() {
    if (!this.cur) return;
    if (this.typing) { this._stopType(); const el = this.dlg.querySelector('[data-sd-text]'); if (el) el.textContent = this.full; return; }
    if (this._choices) return;                         // 有選項時一定要選一個
    this.lineIdx++;
    if (this.lineIdx >= this.cur.lines.length) this._finish(); else this._showLine();
  }

  skipAll() {
    if (!this.cur) return;
    if (this.cur.choices) { this._stopType(); this.lineIdx = this.cur.lines.length - 1; this._showLine(); return; }   // 有選項：跳到最後一句等你選
    this._finish();
  }

  _finish(choiceFlag) {
    const st = this.host.getState(); this._stopType(); this._choices = null;
    ackDialogue(st, choiceFlag); this.host.save?.();
    this.cur = null;
    if (nextDialogue(st)) this.play(); else this.close();
  }

  // ===== 每 0.5 秒：推進任務、播放佇列、更新追蹤列與標記 =====
  tick() {
    const st = this.host.getState?.();
    if (!st || !st.playStats) { this.trk.classList.add('hidden'); if (this.cur) this.close(); return; }
    ensureStory(st);
    const inTown = this.host.getScene() === 'town';
    const tid0 = this.host.getTownId?.();
    if (inTown && tid0) { noteEvent(st, 'town', tid0); this._visitCheck(st, tid0); }
    const events = advanceStory(st, this.ctx());
    if (events.length) this.handleEvents(events);
    const blocked = !!document.querySelector('.modal-overlay:not(.hidden)') || window.__IDLE_GUIDE_BUSY__ || !this.host.canPlay?.();
    if (!this.cur && inTown && !blocked && nextDialogue(st)) this.play();
    if (this.cur && !inTown) this.close();
    this._renderTracker(st, inTown);
    this._marks(st, inTown);
    this._runPending(inTown);
  }

  _visitCheck(st, tid) {
    const ts = this.host.getTownScene?.(); if (!ts || !ts.hero) return;
    const s = st.playStats.story;
    for (const id of Object.keys(s.active)) {
      const q = QUEST_BY_ID[id];
      for (const o of (q && q.objectives) || []) if (o.type === 'visit' && o.town === tid && Math.hypot(ts.hero.x - o.x, ts.hero.y - o.y) <= o.r) noteEvent(st, 'visit', o.key);
    }
  }

  _renderTracker(st, inTown) {
    const f = storyFocus(st, this.ctx());
    const hide = !f || !!this.cur;
    this.trk.classList.toggle('hidden', hide);
    if (hide) { this._trkSig = ''; return; }
    const pct = f.goal > 1 ? Math.round((f.cur / f.goal) * 100) : 0;
    const label = f.go ? ({ npc: '前往', gate: '前往', point: '前往', battle: inTown ? '回戰鬥' : '', facility: '前往' }[f.go.type] || '') : '';
    const sig = [f.q.id, f.status, f.cur, f.goal, label, f.text].join('|');
    if (sig === this._trkSig) return;
    this._trkSig = sig;
    this.trk.innerHTML = `<div class="st-h"><span class="st-tag">主線</span><span class="st-sp"></span><button type="button" class="st-j" data-st-j title="任務日誌">📜 日誌</button></div>
      <div class="st-t">${esc(f.q.title)}</div><div class="st-x">${esc(f.status === 'available' ? `❗ ${f.text}` : f.status === 'ready' ? `❓ ${f.text}（${esc(STORY_NPCS[f.go.npc]?.name || '')}）` : f.text)}</div>
      ${f.goal > 1 ? `<div class="st-p"><div class="tr"><i style="width:${pct}%"></i></div><span>${f.cur} / ${f.goal}</span></div>` : ''}
      ${label ? `<button type="button" class="st-go" data-st-go>${label}</button>` : ''}`;
    this.trk.querySelector('[data-st-j]').onclick = () => this.openJournal();
    const go = this.trk.querySelector('[data-st-go]'); if (go) go.onclick = () => this.goTo(f.go);
  }

  _marks(st, inTown) {
    const ts = inTown ? this.host.getTownScene?.() : null; if (!ts || !ts.storyMark) return;
    const list = storyList(st, this.ctx()); const marks = {};
    for (const x of list) {
      if (x.status === 'available' && x.q.giver) marks[x.q.giver.npc] = '❗';
      else if (x.status === 'ready' && x.q.turnIn) marks[x.q.turnIn.npc] = '❓';
      else if (x.status === 'active') { const o = x.q.objectives.find((_, i) => !x.progress[i].done); if (o && o.type === 'talk' && !marks[o.npc]) marks[o.npc] = '❗'; }
    }
    const tid = this.host.getTownId?.();
    const sig = tid + JSON.stringify(marks);
    if (sig === this._markSig && !ts._storyIconsDirty) return;
    this._markSig = sig;
    ts.storyMark(marks, (obj) => npcKeyOf(obj, tid));
  }

  // ===== 前往：巡路 =====
  goTo(go) {
    if (!go) return;
    const inTown = this.host.getScene() === 'town';
    if (go.type === 'battle') { if (inTown) this.host.toggleTown(); return; }
    if (!inTown) { this.pendingGo = go; this.host.toggleTown(); this.toast('先回到主城，再帶你過去'); return; }
    this._walk(go);
  }

  _walk(go) {
    const ts = this.host.getTownScene?.(); const tid = this.host.getTownId?.(); if (!ts || !ts.hero) { this.pendingGo = go; return; }
    let pred = null, label = '';
    if (go.type === 'npc') {
      const where = npcTown(go.npc);
      if (where && where !== tid) { this._route(ts, tid, where); return; }
      const nm = STORY_NPCS[go.npc]; label = nm ? nm.name : '';
      pred = (o) => npcKeyOf(o, tid) === go.npc;
    } else if (go.type === 'gate') {
      const idx = Math.max(0, Number(String(go.town).replace('town_ch', '')) - 1);
      if (tid !== 'town_plaza') { this._route(ts, tid, 'town_plaza'); return; }
      pred = (o) => o.action === 'enter_chapter' && o.data && o.data.chapterIdx === idx; label = `第 ${idx + 1} 章的門`;
    } else if (go.type === 'facility') pred = go.fns ? (o) => go.fns.includes(o.action) : go.fn;
    else if (go.type === 'point') {
      if (tid !== go.town) { this._route(ts, tid, go.town); return; }
      ts.navigateToWorldPoint(go.x, go.y); this.toast('走到廣場正中央'); return;
    }
    if (!pred) return;
    if (ts.guideFind(pred)) { window.__IDLE_STORY_BEACON__ = Date.now() + 20000; ts.guideShow(pred, label); ts.guideWalkTo(pred); this.host.sfx?.(); }
    else this.toast('這個人現在不在附近，往城中走走看');
  }

  /** 目標在別的主城：廣場→走章節門；章節城→走傳送陣 */
  _route(ts, from, to) {
    if (from === 'town_plaza' && /^town_ch(\d+)$/.test(to)) { this._walk({ type: 'gate', town: to }); return; }
    window.__IDLE_STORY_BEACON__ = Date.now() + 20000;
    if (ts.guideFind('open_waypoint')) { ts.guideShow('open_waypoint', '傳送陣'); ts.guideWalkTo('open_waypoint'); this.toast('先用傳送陣前往目的地'); }
    else this.host.openWaypoint?.();
  }

  _runPending(inTown) {
    if (!this.pendingGo || !inTown) return;
    const ts = this.host.getTownScene?.(); if (!ts || !ts.hero) return;
    const go = this.pendingGo; this.pendingGo = null; this._walk(go);
  }

  // ===== 日誌 =====
  openJournal() {
    const st = this.host.getState(); if (!st) return;
    const list = storyList(st, this.ctx());
    const chap = (c) => {
      const items = list.filter((x) => x.q.chapter === c.chapter && !(x.q.requires && x.q.requires.class && x.q.requires.class !== st.classId && x.status !== 'done'));   // 其他職業的個人篇不顯示
      if (!items.length) return '';
      const done = items.filter((x) => x.status === 'done').length;
      const ico = c.chapter >= 1 && c.chapter <= 10 && ART.stamps.includes(`ch${c.chapter}`) ? `<img class="sj-ico" alt="" src="${artUrl('ui', `stamp_ch${c.chapter}`)}">`
        : (c.chapter >= 301 && c.chapter <= 306 ? `<img class="sj-ico" alt="" src="${artUrl('ui', 'icon_class')}">` : (c.chapter >= 401 ? `<img class="sj-ico" alt="" src="${artUrl('ui', 'icon_echo')}">` : ''));
      return `<h3>${ico}${esc(c.name)}　${esc(c.subtitle)}　<small>${done} / ${items.length}</small></h3>` + items.map((x) => {
        const hidden = x.status === 'locked';
        const prog = x.progress.length ? x.progress.map((p) => (p.goal > 1 ? `${esc(p.text)} ${p.cur}/${p.goal}` : esc(p.text))).join('；') : '';
        return `<div class="sj-q ${x.status}"><span>${STATUS_ICON[x.status]}</span><b>${hidden ? '？？？' : esc(x.q.title)}</b><em>${hidden ? '（尚未解鎖）' : esc(x.status === 'done' ? x.q.journal : (prog || x.q.journal))}</em></div>`;
      }).join('');
    };
    const s = st.playStats.story;
    const lore = Object.keys(s.lore).map((id) => LORE[id]).filter(Boolean);
    this.jr.innerHTML = `<div class="sj" style="--sjbg:url('./assets/story/ui/journal_bg.webp?v=400')"><h2><span>📜 主線日誌</span><button type="button" class="sj-x" data-sj-x>關閉（Esc）</button></h2>
      ${s.titles.length ? `<div style="font-size:13px;color:#d7cdb6;">稱號：${s.titles.map((t) => `【${esc(t)}】`).join(' ')}</div>` : ''}
      ${CHAPTERS.map(chap).join('')}
      <h3><img class="sj-ico" alt="" src="${artUrl('ui', 'icon_lore')}">世界之書　<small>${loreCount(st)} / ${LORE_TOTAL}</small></h3>
      <div class="sj-map" style="background-image:url('./assets/story/map/ring.webp?v=400')"></div>
      ${lore.length ? lore.map((l) => { const m = /^frag_ch(\d+)_([abc])$/.exec(l.id), fid = m ? `ch${m[1]}_${'abc'.indexOf(m[2]) + 1}` : ''; return `<div class="sj-lore">${fid && ART.frags.includes(fid) ? `<img class="fr" alt="" src="${artUrl('fragments', fid)}">` : ''}<b>〈${esc(l.title)}〉</b><br>${esc(l.text)}</div>`; }).join('') : '<div style="font-size:13px;color:#9a8f78;">還沒有找到任何碎片。完成主線任務會得到傳說碎片。</div>'}
    </div>`;
    this.jr.classList.remove('hidden');
    this.jr.querySelector('[data-sj-x]').onclick = () => this.closeJournal();
  }
  closeJournal() { this.jr.classList.add('hidden'); }
}

export { noteEvent, chapterDoneCount };
