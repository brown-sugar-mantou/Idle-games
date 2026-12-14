// V391 S2b：穿越重構開局畫面（全是 DOM）：選性別 → 序章 → 抽系統（三選一）→ Lv.2／4／6 強制劇本 → Lv.8 覺醒。
// 狀態與規則全在 logic/isekaiFlow.js；這裡只負責「把場景畫出來、把玩家的選擇交回去」。旗標關閉時 nextScene 永遠回 null，不會出現任何畫面。
import { nextScene, setGender, applyChoice, currentDraw, freeRerollsLeft, rerollDraw, pickSystem, awakenAffinity, awakeningSceneId, awaken, convertGearForClass, fillText, AWAKEN_CLASSES, AWAKEN_LEVEL } from '../logic/isekaiFlow.js?v=399';
import { SYSTEMS } from '../data/systems/index.js?v=399';
import { arcView, claimAct, hasArc } from '../logic/sysArc.js?v=399';
import { bountyView, claimBounty } from '../logic/systemBounty.js?v=399';
import { classView, classBriefing, startClassQuest, claimClassQuest } from '../logic/classArc.js?v=399';

// V394：各場景主角的表情
// V395：劇情人物立繪（對白的 speaker 含這些字就顯示；檔案在 assets/story/portraits/）與各場景的背景插圖（assets/story/isekai_scenes/）
const NPC_PORTRAITS = [[/老布朗/, 'brown'], [/凱菈/, 'kaila'], [/塞拉斯/, 'silas'], [/加文/, 'gavin'], [/霍克/, 'hawk'], [/格雷/, 'grey'], [/無面者/, 'faceless'], [/雷恩/, 'ren'], [/維克多/, 'victor'], [/奧爾/, 'orr'], [/空座王/, 'firstking']];
const SCENE_ART = { main_isekai_lv02: 'lv02', main_isekai_lv04: 'lv04', main_isekai_lv06: 'lv06', warrior: 'awk_warrior', ranger: 'awk_ranger', mage: 'awk_mage' };
const FORCED_POSE = { main_isekai_lv02: 'neutral', main_isekai_lv04: 'surprise', main_isekai_lv06: 'dark' };
const CSS = `
#isekai-scene{position:fixed;inset:0;z-index:9300;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 38%,rgba(30,22,52,.94),rgba(4,3,10,.985));font-family:'Noto Sans TC',sans-serif;color:#ece6f7;animation:isIn .5s ease;padding:12px;box-sizing:border-box;}
@keyframes isIn{from{opacity:0;}to{opacity:1;}}
#isekai-scene .is-panel{width:min(860px,100%);max-height:96vh;overflow:auto;border:2px solid #a78bfa;border-radius:18px;background:linear-gradient(180deg,rgba(24,18,40,.97),rgba(9,8,16,.98));box-shadow:0 0 0 3px rgba(0,0,0,.6),0 14px 50px rgba(0,0,0,.8),0 0 44px rgba(167,139,250,.28);padding:18px 22px;box-sizing:border-box;}
#isekai-scene h2{margin:0 0 4px;font-size:22px;color:#ddd6fe;letter-spacing:.06em;}
#isekai-scene .is-sub{font-size:13px;color:#a78bfa;margin-bottom:12px;}
#isekai-scene .is-pic{float:right;width:132px;height:176px;margin:-4px 0 8px 14px;border-radius:12px;border:1px solid rgba(196,181,253,.45);background:rgba(10,8,22,.7) center 6%/cover no-repeat;}
@media (max-width:640px){#isekai-scene .is-pic{width:92px;height:123px;}}
#isekai-scene .is-who{font-weight:900;font-size:16px;color:#c4b5fd;margin-bottom:6px;}
#isekai-scene .is-text{font-size:17px;line-height:1.9;min-height:96px;cursor:pointer;color:#f3eefb;white-space:pre-wrap;}
#isekai-scene .is-text.sys{font-style:italic;color:#a5f3fc;font-family:'Noto Sans TC',monospace;}
#isekai-scene .is-bar{display:flex;align-items:center;gap:10px;margin-top:10px;font-size:12px;color:#a78bfa;}
#isekai-scene .is-bar .is-dots{flex:1;letter-spacing:3px;}
#isekai-scene button{cursor:pointer;font-family:inherit;border-radius:10px;font-weight:800;}
#isekai-scene .is-next{padding:7px 20px;font-size:14px;border:1px solid #c4b5fd;background:linear-gradient(180deg,#7c3aed,#4c1d95);color:#fff;}
#isekai-scene .is-skip{padding:4px 10px;font-size:12px;border:1px solid rgba(148,163,184,.5);background:rgba(30,41,59,.7);color:#cbd5e1;}
#isekai-scene .is-choices{display:flex;flex-direction:column;gap:9px;margin-top:12px;}
#isekai-scene .is-ch{position:relative;text-align:left;padding:11px 14px;font-size:15px;border:1.5px solid rgba(196,181,253,.55);background:rgba(76,29,149,.28);color:#f5f0ff;}
#isekai-scene .is-ch:hover,#isekai-scene .is-ch:focus-visible{background:rgba(124,58,237,.42);border-color:#ddd6fe;outline:none;}
#isekai-scene .is-ch b{color:#fde68a;margin-right:8px;}
#isekai-scene .is-ch small{display:none;margin-top:5px;font-size:12.5px;font-weight:600;color:#fcd34d;line-height:1.5;}
#isekai-scene .is-ch:hover small,#isekai-scene .is-ch:focus-visible small{display:block;}
@media (hover:none){#isekai-scene .is-ch small{display:block;}}
#isekai-scene .is-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:6px;}
@media (max-width:640px){#isekai-scene .is-cards{grid-template-columns:1fr;}#isekai-scene .is-panel{padding:14px;}}
#isekai-scene .is-card{display:flex;flex-direction:column;gap:6px;text-align:left;padding:13px;border:1.5px solid rgba(196,181,253,.5);background:linear-gradient(180deg,rgba(55,38,96,.55),rgba(20,16,36,.7));color:#f5f0ff;font-weight:600;}
#isekai-scene .is-card:hover,#isekai-scene .is-card:focus-visible{border-color:#fde68a;box-shadow:0 0 18px rgba(253,230,138,.35);outline:none;transform:translateY(-2px);}
#isekai-scene .is-card .nm{font-size:17px;font-weight:900;color:#fde68a;}
#isekai-scene .is-card .rar{align-self:flex-start;font-size:11px;padding:1px 9px;border-radius:999px;font-weight:800;color:#1c1004;}
#isekai-scene .is-card .rar.r1{background:#94a3b8;}#isekai-scene .is-card .rar.r2{background:#60a5fa;}#isekai-scene .is-card .rar.r3{background:#fbbf24;}
#isekai-scene .is-card .ds{font-size:13.5px;line-height:1.6;color:#e5e7eb;}
#isekai-scene .is-card .cp{font-size:12px;color:#fca5a5;line-height:1.5;}
#isekai-scene .is-card .in{font-size:12.5px;line-height:1.6;color:#a5f3fc;font-style:italic;}
#isekai-scene .is-card .st{font-size:15px;letter-spacing:2px;color:#fbbf24;}
#isekai-scene .is-row{display:flex;gap:10px;margin-top:12px;justify-content:center;flex-wrap:wrap;}
#isekai-scene .is-btn2{padding:8px 18px;font-size:14px;border:1px solid rgba(196,181,253,.6);background:rgba(30,27,52,.9);color:#e9e2ff;}
#isekai-scene .is-btn2:disabled{opacity:.4;cursor:default;}
#isekai-arc-pill{position:fixed;left:16px;top:284px;z-index:7000;width:252px;box-sizing:border-box;font-family:'Noto Sans TC',sans-serif;background:linear-gradient(180deg,rgba(24,30,56,.92),rgba(10,12,24,.94));border:1.5px solid #67e8f9;border-radius:12px;padding:7px 10px;color:#e0f2fe;box-shadow:0 4px 16px rgba(0,0,0,.55);}
#isekai-bounty-pill{position:fixed;left:16px;top:380px;z-index:6999;width:252px;box-sizing:border-box;font-family:'Noto Sans TC',sans-serif;background:rgba(12,14,26,.94);border:1px solid rgba(148,163,184,.45);border-radius:10px;padding:5px 10px;color:#cbd5e1;font-size:12px;line-height:1.5;box-shadow:0 3px 12px rgba(0,0,0,.45);cursor:default;}
#isekai-bounty-pill.hidden{display:none;}
#isekai-class-pill{position:fixed;left:16px;top:480px;z-index:6998;width:252px;box-sizing:border-box;font-family:'Noto Sans TC',sans-serif;background:rgba(20,16,12,.94);border:1px solid rgba(251,191,36,.5);border-radius:10px;padding:5px 10px;color:#e7e0d0;font-size:12px;line-height:1.5;box-shadow:0 3px 12px rgba(0,0,0,.45);cursor:default;}
#isekai-class-pill.hidden{display:none;}
#isekai-class-pill .cp-h{font-weight:900;color:#fbbf24;display:flex;align-items:center;gap:6px;}
#isekai-class-pill .cp-dot{width:9px;height:9px;border-radius:50%;background:#ef4444;box-shadow:0 0 6px #ef4444;display:none;}
#isekai-class-pill.ready,#isekai-class-pill.start{cursor:pointer;}
#isekai-class-pill.ready{border-color:rgba(239,68,68,.7);}
#isekai-class-pill.ready .cp-dot,#isekai-class-pill.start .cp-dot{display:inline-block;}
#isekai-class-pill.start .cp-dot{background:#fbbf24;box-shadow:0 0 6px #fbbf24;}
#isekai-class-pill b{color:#fde68a;}
#isekai-class-pill .cp-lock{color:#fca5a5;}
@media (max-width:760px){#isekai-class-pill{top:auto;bottom:110px;width:210px;}}
#isekai-xp-pill{position:fixed;left:16px;top:560px;z-index:6997;width:252px;box-sizing:border-box;font-family:'Noto Sans TC',sans-serif;background:rgba(10,20,30,.94);border:1px solid rgba(56,189,248,.5);border-radius:10px;padding:5px 10px;color:#cfe8f5;font-size:12px;line-height:1.5;box-shadow:0 3px 12px rgba(0,0,0,.45);cursor:pointer;user-select:none;}
#isekai-xp-pill.hidden{display:none;}
#isekai-xp-pill .xp-h{font-weight:900;color:#7dd3fc;}
#isekai-xp-pill.on{border-color:rgba(250,204,21,.75);}
#isekai-xp-pill.burst{border-color:rgba(239,68,68,.75);}
#isekai-xp-pill .xp-bar{height:6px;border-radius:3px;background:rgba(255,255,255,.12);margin-top:3px;overflow:hidden;}
#isekai-xp-pill .xp-bar i{display:block;height:100%;background:linear-gradient(90deg,#38bdf8,#facc15);}
#isekai-xp-pill b{color:#fde68a;}
@media (max-width:760px){#isekai-xp-pill{top:auto;bottom:60px;width:210px;}}
#isekai-bounty-pill .bp-h{font-weight:900;color:#fcd34d;display:flex;align-items:center;gap:6px;}
#isekai-bounty-pill .bp-dot{width:9px;height:9px;border-radius:50%;background:#ef4444;box-shadow:0 0 6px #ef4444;display:none;}
#isekai-bounty-pill.ready{cursor:pointer;border-color:rgba(239,68,68,.7);}
#isekai-bounty-pill.ready .bp-dot{display:inline-block;}
#isekai-bounty-pill b{color:#fde68a;}
#isekai-bounty-pill .bp-lock{color:#fca5a5;}
@media (max-width:760px){#isekai-bounty-pill{top:auto;bottom:170px;width:210px;}}
#isekai-arc-pill.hidden{display:none;}
#isekai-arc-pill .ap-h{font-size:12px;font-weight:900;color:#67e8f9;display:flex;gap:6px;align-items:center;}
#isekai-arc-pill .ap-t{font-size:13.5px;font-weight:800;color:#bae6fd;margin-top:2px;}
#isekai-arc-pill .ap-r{font-size:12.5px;color:#cbd5e1;margin-top:2px;line-height:1.5;}
#isekai-arc-pill .ap-r b{color:#fde68a;}
#isekai-arc-pill .ap-r.ok{color:#86efac;text-decoration:line-through;opacity:.8;}
#isekai-arc-pill .ap-lock{font-size:12px;color:#fca5a5;margin-top:3px;}
#isekai-arc-pill.ready{border-color:#fde047;animation:apGlow 1.6s ease-in-out infinite;cursor:pointer;}
@keyframes apGlow{50%{box-shadow:0 0 18px rgba(253,224,71,.85);}}
@media (max-width:760px){#isekai-arc-pill{top:auto;bottom:230px;width:210px;}}
`;

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const CLASS_INFO = {
  warrior: { name: '戰士', icon: '⚔️', desc: '正面扛線的重甲前衛。生命與護甲高，靠近身傷害與反擊撐起戰線。', tend: '武勇' },
  ranger: { name: '遊俠', icon: '🏹', desc: '拉開距離的獵手。攻速與暴擊高，在怪物反應前結束戰鬥。', tend: '警覺' },
  mage: { name: '法師', icon: '🔮', desc: '以符文與星火改寫戰場。範圍與技能傷害高，但身板脆弱。', tend: '奧術' },
};
const RAR_LABEL = { 1: '常見', 2: '稀有', 3: '傳說' };

export class IsekaiSceneUI {
  /** host：{ getState, canPlay, save, refresh, log, onAwaken(classId) } */
  constructor(host) { this.host = host; this.busy = false; this.root = null; this.timer = null; this._data = null; }

  mount() {
    if (this.timer) return;
    if (!document.getElementById('isekai-scene-css')) {
      const st = document.createElement('style'); st.id = 'isekai-scene-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    this.timer = setInterval(() => this.check(), 1500);
    this.check();
  }

  async loadData() {
    if (this._data) return this._data;
    const [opening, systems] = await Promise.all([
      import('../data/story/isekai/opening.js?v=399'),
      import('../data/story/isekai/systems.js?v=399'),
    ]);
    const byEngine = {};
    for (const s of systems.default) if (s.engineId) byEngine[s.engineId] = s;
    this._data = { opening: opening.default, byEngine };
    return this._data;
  }

  // ---- 系統升階提示（左側小卡）：進度、門檻、可領取時發光，點擊才播放該幕（所以離線／戰鬥中達成的幕不會打斷操作）----
  // V393 S4：委託小卡（靜默紅點：可領取時亮紅點，不彈窗、不發光；點擊才領取）
  refreshBounty() {
    const st = this.host.getState();
    let el = document.getElementById('isekai-bounty-pill');
    const v = st && !this.busy && this.host.canPlay() ? bountyView(st) : null;
    if (!v) { el?.classList.add('hidden'); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'isekai-bounty-pill'; document.body.appendChild(el);
      el.addEventListener('click', () => { if (el.classList.contains('ready')) this.claimBountyAction(); });
    }
    const label = v.infinite ? '無盡懸賞' : `${v.done}/${v.total}`;
    let html = `<div class="bp-h"><span class="bp-dot"></span>📜 委託 ${label}</div><div>${esc(v.title)}</div>`;
    if (v.ready) html += `<div><b>已完成，點擊領取</b></div>`;
    else if (v.locked) html += `<div class="bp-lock">🔒 Lv.${v.lockLv} 開放${v.allDone ? '無盡懸賞' : ''}</div>`;
    else html += `<div>${esc(v.desc.replace(/。.*$/, ''))} <b>${v.cur}/${v.n}</b></div>`;
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.title = `${v.desc}\n「${v.comment}」`;
    el.classList.toggle('ready', !!v.ready);
    el.classList.remove('hidden');
    // 放在升階小卡正下方（升階卡隱藏時用預設位置）
    const arc = document.getElementById('isekai-arc-pill');
    if (arc && !arc.classList.contains('hidden')) {
      const r = arc.getBoundingClientRect();
      if (window.innerWidth > 760) { el.style.top = `${Math.round(r.bottom + 8)}px`; el.style.bottom = ''; }
      else { el.style.top = 'auto'; el.style.bottom = `${Math.round(window.innerHeight - r.top + 8)}px`; }
    } else if (window.innerWidth > 760) { el.style.top = '284px'; el.style.bottom = ''; }
    else { el.style.top = 'auto'; el.style.bottom = '230px'; }
  }

  claimBountyAction() {
    const st = this.host.getState();
    const r = st && claimBounty(st);
    if (!r) return;
    const w = r.reward;
    const parts = [`金幣 +${w.gold}`, `粉塵 +${w.dust}`];
    if (w.protectStones) parts.push(`保護石 +${w.protectStones}`);
    if (w.soulCrystals) parts.push(`魂晶 +${w.soulCrystals}`);
    if (w.item) parts.push(`取得劇情道具「${w.item}」`);
    this.host.log(`📜 委託完成：${r.title}（${parts.join('、')}）`, 'victory');
    this.host.log(`🔷 「${r.comment}」`, 'info');
    this.host.save(); this.host.refresh();
    this.refreshPill();
  }

  // V396 S5：專屬線小卡（金色圓點＝可接下任務；紅點＝可領獎；都不彈窗，點擊才動作）
  refreshClass() {
    const st = this.host.getState();
    let el = document.getElementById('isekai-class-pill');
    const v = st && !this.busy && this.host.canPlay() ? classView(st) : null;
    if (!v) { el?.classList.add('hidden'); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'isekai-class-pill'; document.body.appendChild(el);
      el.addEventListener('click', () => { if (el.classList.contains('ready')) this.claimClassAction(); else if (el.classList.contains('start')) this.startClassAction(); });
    }
    const head = v.done ? `${v.lineName} 完成 ${v.count}/${v.total}` : `${v.lineName} ${v.idx}/${v.total}`;
    let html = `<div class="cp-h"><span class="cp-dot"></span>⚔️ ${esc(head)}</div>`;
    let mode = '';
    if (v.done) html += `<div>${esc(v.mentor)}：路已走完。熟練度 <b>${v.mastery}</b></div>`;
    else {
      html += `<div>《${esc(v.name)}》</div>`;
      if (v.ready) { html += `<div><b>已完成，點擊領取</b></div>`; mode = 'ready'; }
      else if (!v.unlocked) html += `<div class="cp-lock">🔒 需要 Lv.${v.gate.lv}${v.gate.ch > 1 ? `、抵達第 ${v.gate.ch} 章` : ''}</div>`;
      else if (!v.started) { html += `<div><b>${esc(v.mentor)}有事找你，點擊聽他說</b></div>`; mode = 'start'; }
      else html += `<div>${esc(v.obj)} <b>${v.cur}/${v.n}</b></div>`;
    }
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.title = v.done ? '' : `${v.obj}\n熟練度 ${v.mastery}`;
    el.classList.toggle('ready', mode === 'ready'); el.classList.toggle('start', mode === 'start');
    el.classList.remove('hidden');
    // 排在升階小卡、委託小卡的下方（它們隱藏時往上補）
    const above = ['isekai-bounty-pill', 'isekai-arc-pill'].map((id) => document.getElementById(id)).filter((x) => x && !x.classList.contains('hidden'))[0];
    if (above) {
      const r = above.getBoundingClientRect();
      if (window.innerWidth > 760) { el.style.top = `${Math.round(r.bottom + 8)}px`; el.style.bottom = ''; }
      else { el.style.top = 'auto'; el.style.bottom = `${Math.round(window.innerHeight - r.top + 8)}px`; }
    } else if (window.innerWidth > 760) { el.style.top = '284px'; el.style.bottom = ''; }
    else { el.style.top = 'auto'; el.style.bottom = '230px'; }
  }

  // V398 S6：經驗蓄能壓級鎖小卡（點一下上鎖／解鎖；爆發中顯示剩餘時間）
  refreshXpBank() {
    const v = !this.busy && this.host.canPlay() && this.host.xpBankView ? this.host.xpBankView() : null;
    let el = document.getElementById('isekai-xp-pill');
    if (!v) { el?.classList.add('hidden'); return; }
    if (!el) { el = document.createElement('div'); el.id = 'isekai-xp-pill'; document.body.appendChild(el); el.addEventListener('click', () => this.host.xpBankToggle?.()); }
    const mm = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
    let html;
    if (v.on) html = `<div class="xp-h">🔒 壓級鎖（蓄能中）</div><div>已蓄 <b>${Math.round(v.fill * 100)}%</b>　點擊解鎖並爆發</div><div class="xp-bar"><i style="width:${Math.round(v.fill * 100)}%"></i></div>`;
    else if (v.pct > 0) html = `<div class="xp-h">💥 壓級爆發中</div><div>全屬性 <b>+${v.pct}%</b>　剩 ${mm(v.remainMs)}</div>`;
    else html = `<div class="xp-h">🔓 壓級鎖（未上鎖）</div><div>點擊上鎖：經驗存起來、暫停升級</div>`;
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.title = '上鎖後獲得的經驗會存進反應爐（上限＝升級所需的 3 倍）。解鎖時一次發放，並依蓄能比例獲得 10 分鐘全屬性加成。';
    el.classList.toggle('on', v.on); el.classList.toggle('burst', !v.on && v.pct > 0);
    el.classList.remove('hidden');
    const above = ['isekai-class-pill', 'isekai-bounty-pill', 'isekai-arc-pill'].map((id) => document.getElementById(id)).filter((x) => x && !x.classList.contains('hidden'))[0];
    if (above && window.innerWidth > 760) { const r = above.getBoundingClientRect(); el.style.top = `${Math.round(r.bottom + 8)}px`; el.style.bottom = ''; }
    else if (window.innerWidth > 760) { el.style.top = '284px'; el.style.bottom = ''; }
    else { el.style.top = 'auto'; el.style.bottom = '60px'; }
  }

  async startClassAction() {
    if (this.busy) return;
    const st = this.host.getState();
    const b = st && classBriefing(st);
    if (!b || !this.host.canPlay()) return;
    this.busy = true;
    try {
      await this.dialogue(b.title.replace(/^覺醒主線\s*\d+：/, '').replace(/[《》]/g, ''), b.lines, st, { systemName: this.sysName(st), className: '' });
      if (startClassQuest(st)) this.host.log(`⚔️ 接下任務：${b.title.replace(/^[^：]*：/, '')}`, 'system');
      this.host.save();
    } catch (e) { console.warn('專屬線對白失敗:', e); } finally { this.close(); this.busy = false; this.refreshPill(); }
  }

  claimClassAction() {
    const st = this.host.getState();
    const r = st && claimClassQuest(st);
    if (!r) return;
    const w = r.reward;
    const parts = [];
    if (w.gold) parts.push(`金幣 +${w.gold}`);
    if (w.dust) parts.push(`粉塵 +${w.dust}`);
    if (w.protectStones) parts.push(`保護石 +${w.protectStones}`);
    if (w.soulCrystals) parts.push(`魂晶 +${w.soulCrystals}`);
    if (w.mastery) parts.push(`熟練度 +${w.mastery}`);
    for (const t of w.titles) parts.push(`稱號「${t}」`);
    if (w.potion) parts.push('藥水補滿');
    for (const t of w.texts) parts.push(t);
    this.host.log(`⚔️ 專屬線完成：${r.unit.name}（${parts.join('、')}）`, 'victory');
    try { this.host.grantClassRewards?.(w); } catch (e) { console.warn('專屬線獎勵道具失敗:', e); }
    this.host.save(); this.host.refresh();
    this.refreshPill();
  }

  refreshPill() { this._refreshArcPill(); this.refreshBounty(); this.refreshClass(); this.refreshXpBank(); }

  _refreshArcPill() {
    const st = this.host.getState();
    let el = document.getElementById('isekai-arc-pill');
    const v = st && !this.busy ? arcView(st) : null;
    if (!v || !this.host.canPlay() || st.isekai.awakening.stage === 'novice' && !st.isekai.system.id) { el?.classList.add('hidden'); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'isekai-arc-pill'; document.body.appendChild(el);
      el.addEventListener('click', () => { if (el.classList.contains('ready')) this.playAct(); });
    }
    const name = this.sysName(st);
    let html;
    if (v.done) html = `<div class="ap-h">🔷 ${esc(name)}</div><div class="ap-t">已升至最高階 tier ${v.tier}</div>`;
    else if (v.ready) html = `<div class="ap-h">🔷 ${esc(name)}・第 ${v.act} 幕</div><div class="ap-t">✨ 系統有新反應</div><div class="ap-r"><b>點擊觀看，升至 tier ${v.tier + 1}</b></div>`;
    else {
      const rows = (v.groups || []).map((g) => `<div class="ap-r${g.done ? ' ok' : ''}">${g.ch ? `Ch.${g.ch} ` : ''}${esc(g.label)} <b>${g.cur}/${g.n}</b></div>`).join('');
      html = `<div class="ap-h">🔷 ${esc(name)}・第 ${v.act} 幕</div><div class="ap-t">升至 tier ${v.tier + 1}</div>${v.unlocked ? rows : `<div class="ap-lock">🔒 需要 Lv.${v.gate.lv}${v.gate.ch ? `、抵達第 ${v.gate.ch} 章` : ''}</div>`}`;
    }
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.classList.toggle('ready', !!v.ready);
    el.classList.remove('hidden');
  }

  async playAct() {
    if (this.busy) return;
    const st = this.host.getState();
    const v = st && arcView(st);
    if (!v || !v.ready) return;
    this.busy = true;
    try {
      const data = await this.loadData();
      const acts = (await import('../data/story/isekai/systemActs.js?v=399')).default;
      const sysId = data.byEngine[st.isekai.system.id]?.systemId;
      const unit = acts.find((a) => a.systemId === sysId && a.act === v.act);
      const name = this.sysName(st);
      if (unit) await this.dialogue(`${name}・${unit.title.replace(/\s*→.*$/, '')}`, unit.lines, st, { systemName: name, pose: 'neutral' });
      const r = claimAct(st);
      if (r) {
        this.host.log(`🔷 ${name} 升至 tier ${r.storyTier}（粉塵 +${r.dust}、金幣 +${r.gold}）`, 'victory');
        this.host.save(); this.host.refresh();
      }
    } catch (e) { console.warn('系統幕播放失敗:', e); } finally { this.close(); this.busy = false; this.refreshPill(); }
  }

  async check() {
    this.refreshPill();
    if (this.busy) return;
    const st = this.host.getState();
    if (!st || !this.host.canPlay()) return;
    const sc = nextScene(st);
    if (!sc) return;
    // 防呆：同一個場景 5 秒內重複出現（例如資料缺漏造成無法推進），先放棄，免得卡成無限迴圈
    const now = Date.now();
    if (this._last && this._last.id === sc.id && now - this._last.ts < 5000) return;
    this._last = { id: sc.id, ts: now };
    this.busy = true;
    try { await this.play(sc, st); } catch (e) { console.warn('開局劇本失敗:', e); } finally { this.close(); this.busy = false; }
    setTimeout(() => this.check(), 60); // 連續場景（性別→序章→抽系統…）不必等下一個計時
  }

  close() { this._scene = null; if (this.root) { this.root.remove(); this.root = null; } }
  panel(html) {
    if (!this.root) { this.root = document.createElement('div'); this.root.id = 'isekai-scene'; this.root.setAttribute('role', 'dialog'); this.root.setAttribute('aria-modal', 'true'); document.body.appendChild(this.root); }
    this.root.innerHTML = `<div class="is-panel">${html}</div>`;
    this.root.style.backgroundImage = this._scene ? `linear-gradient(rgba(6,4,14,.62),rgba(6,4,14,.8)),url('./assets/story/isekai_scenes/${this._scene}.webp?v=399')` : '';
    this.root.style.backgroundSize = 'cover'; this.root.style.backgroundPosition = 'center';
    return this.root.querySelector('.is-panel');
  }

  sysName(st) { const id = st.isekai.system.id; return (this._data?.byEngine[id]?.name) || SYSTEMS.find((s) => s.id === id)?.name || '系統'; }

  async play(sc, st) {
    const data = await this.loadData();
    const ex = () => ({ systemName: this.sysName(st), className: '無職旅人' });
    if (sc.type === 'gender') {
      const g = await new Promise((res) => {
        const p = this.panel(`<h2>你的樣貌</h2><div class="is-sub">只決定角色外觀，之後不能更改。</div><div class="is-row"><button class="is-btn2" data-g="m" style="font-size:18px;padding:14px 34px">♂ 男性</button><button class="is-btn2" data-g="f" style="font-size:18px;padding:14px 34px">♀ 女性</button></div>`);
        p.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => res(b.dataset.g)));
      });
      setGender(st, g); this.host.save(); return;
    }
    if (sc.type === 'prologue') {
      const u = data.opening.prologue[0];
      await this.dialogue(u.title, u.lines, st, { ...ex(), pose: 'surprise' });
      const key = await this.choose(u.choices, st, ex());
      const fx = applyChoice(st, u.id, key);
      if (fx && fx.length) this.host.log(`📖 ${fx.join('、')}`, 'system');
      this.host.save(); return;
    }
    if (sc.type === 'draw') { await this.drawScene(st, data); return; }
    if (sc.type === 'forced') {
      const u = data.opening.forcedScripts.find((x) => x.id === sc.id);
      if (!u) { st.isekai.scripts.seen[sc.id] = true; return; }
      this._scene = SCENE_ART[u.id] || null;
      await this.dialogue(u.title, u.lines, st, { ...ex(), pose: FORCED_POSE[u.id] || 'neutral' });
      const key = await this.choose(u.choices, st, ex());
      this._scene = null;
      const fx = applyChoice(st, u.id, key);
      if (fx && fx.length) this.host.log(`📖 ${u.name}：${fx.join('、')}`, 'system');
      this.host.save(); this.host.refresh(); return;
    }
    if (sc.type === 'awaken') { await this.awakenScene(st, data); }
  }

  // 一段對白：逐句顯示，點擊（或 Enter／空白鍵）下一句；全部看完後 resolve
  dialogue(title, lines, st, extra) {
    return new Promise((resolve) => {
      let i = 0; let typing = null; let full = '';
      const p = this.panel(`<h2></h2><div class="is-pic" style="display:none"></div><div class="is-sub">${esc(title || '')}</div><div class="is-who"></div><div class="is-text" tabindex="0"></div><div class="is-bar"><span class="is-dots"></span><button class="is-skip">跳過 ⏭</button><button class="is-next">繼續 ▶</button></div>`);
      const pic = p.querySelector('.is-pic');
      const gender = st?.isekai?.gender;
      const who = p.querySelector('.is-who'); const txt = p.querySelector('.is-text'); const dots = p.querySelector('.is-dots'); const next = p.querySelector('.is-next');
      const stopType = () => { if (typing) { clearInterval(typing); typing = null; } };
      const show = () => {
        const l = lines[i]; full = fillText(l.text, st, extra);
        who.textContent = fillText(l.speaker, st, extra);
        // V394：主角的話（主角內心）顯示男／女主角立繪；表情由場景決定（extra.pose）
        if ((gender === 'm' || gender === 'f') && /^主角內心|^\{playerName\}$/.test(l.speaker)) {
          pic.style.backgroundImage = `url('./assets/story/portraits/novice_${gender}_${extra?.pose || 'neutral'}.webp?v=399')`; pic.style.display = 'block';
        } else {
          const np = NPC_PORTRAITS.find(([re]) => re.test(l.speaker || ''));
          if (np) { pic.style.backgroundImage = `url('./assets/story/portraits/${np[1]}.webp?v=399')`; pic.style.display = 'block'; } else pic.style.display = 'none';
        }
        txt.className = `is-text${l.style === 'system' ? ' sys' : ''}`;
        dots.textContent = lines.map((_, k) => (k === i ? '●' : '○')).join('');
        next.textContent = i === lines.length - 1 ? '選擇 ▶' : '繼續 ▶';
        txt.textContent = ''; let n = 0; stopType();
        typing = setInterval(() => { n += 2; txt.textContent = full.slice(0, n); if (n >= full.length) stopType(); }, 22);
      };
      const advance = () => { if (typing) { stopType(); txt.textContent = full; return; } if (++i >= lines.length) { cleanup(); resolve(); } else show(); };
      const onKey = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); advance(); } };
      const cleanup = () => { stopType(); document.removeEventListener('keydown', onKey); };
      txt.addEventListener('click', advance); next.addEventListener('click', advance);
      p.querySelector('.is-skip').addEventListener('click', () => { cleanup(); resolve(); });
      document.addEventListener('keydown', onKey);
      show();
    });
  }

  choose(choices, st, extra) {
    return new Promise((resolve) => {
      const p = this.panel(`<h2>你的選擇</h2><div class="is-sub">選項會影響之後覺醒的相性與獎勵。</div><div class="is-choices">${choices.map((c) => `<button class="is-ch" data-k="${esc(c.key)}"><b>${esc(c.key)}</b>${esc(fillText(c.text, st, extra))}<small>${esc(fillText(c.hover || '', st, extra))}</small></button>`).join('')}</div>`);
      p.querySelectorAll('.is-ch').forEach((b) => b.addEventListener('click', () => resolve(b.dataset.k)));
    });
  }

  async drawScene(st, data) {
    const render = () => new Promise((resolve) => {
      const ids = currentDraw(st);
      const cards = ids.map((id) => {
        const meta = SYSTEMS.find((s) => s.id === id) || {}; const sd = data.byEngine[id] || {};
        return `<button class="is-card" data-id="${esc(id)}"><span class="nm">${esc(sd.name || meta.name || id)}</span><span class="rar r${meta.rarity || 1}">${RAR_LABEL[meta.rarity || 1]}</span><span class="ds">${esc(meta.desc || '')}</span><span class="cp">限制：${esc(meta.cap || '—')}</span><span class="in">${esc((sd.intro || '').replace(/^>>>\s*/, ''))}</span></button>`;
      }).join('');
      const left = freeRerollsLeft(st);
      const p = this.panel(`<h2>綁定開局系統</h2><div class="is-sub">這不是救世主的恩賜，而是你活過今晚唯一的作弊碼。三選一，綁定後本輪不能更換。</div><div class="is-cards">${cards}</div><div class="is-row"><button class="is-btn2 is-reroll" ${left > 0 && !st.isekai.scripts.flags.draw_alt ? '' : 'disabled'}>🎲 重新抽取（剩 ${left > 0 && !st.isekai.scripts.flags.draw_alt ? 1 : 0} 次）</button></div>`);
      p.querySelectorAll('.is-card').forEach((b) => b.addEventListener('click', () => resolve({ pick: b.dataset.id })));
      p.querySelector('.is-reroll').addEventListener('click', () => resolve({ reroll: true }));
    });
    for (;;) {
      const r = await render();
      if (r.reroll) { rerollDraw(st); this.host.save(); continue; }
      if (pickSystem(st, r.pick)) break;
    }
    this.host.save(); this.host.refresh();
    const sd = data.byEngine[st.isekai.system.id];
    const name = this.sysName(st);
    await this.dialogue('系統綁定完成', [{ speaker: `系統・${name}`, text: (sd?.intro || `>>> [綁定成功] ${name}`), style: 'system' }], st, { systemName: name });
    this.host.log(`✨ 已綁定開局系統：${name}`, 'victory');
  }

  async awakenScene(st, data) {
    const aff = awakenAffinity(st);
    const name = this.sysName(st);
    const cls = await new Promise((resolve) => {
      const cards = AWAKEN_CLASSES.map((c) => `<button class="is-card" data-c="${c}"><span class="nm">${CLASS_INFO[c].icon} ${CLASS_INFO[c].name}</span><span class="st">${'★'.repeat(aff[c])}${'☆'.repeat(3 - aff[c])}</span><span class="ds">${CLASS_INFO[c].desc}</span><span class="cp">相性來自你的選擇傾向（${CLASS_INFO[c].tend}）與系統；相性只是建議，三職都可以選。</span></button>`).join('');
      this.panel(`<h2>Lv.${AWAKEN_LEVEL} 覺醒</h2><div class="is-sub">深淵位面終於認出了你的輪廓。選擇你要成為的職業——這一輪不能反悔。</div><div class="is-cards">${cards}</div>`)
        .querySelectorAll('.is-card').forEach((b) => b.addEventListener('click', () => resolve(b.dataset.c)));
    });
    const unit = data.opening.awakenings.find((x) => x.id === awakeningSceneId(cls));
    this._scene = SCENE_ART[cls] || null;
    if (unit) await this.dialogue(unit.title, unit.lines, st, { systemName: name, className: CLASS_INFO[cls].name, pose: 'battle' });
    this._scene = null;
    if (!awaken(st, cls)) return;
    const n = convertGearForClass(st, cls);
    this.host.onAwaken(cls);
    this.host.log(`🌟 覺醒為${CLASS_INFO[cls].name}！${n ? `（${n} 件裝備已換成${CLASS_INFO[cls].name}專用底材）` : ''}`, 'victory');
    this.close();
    this.host.save(); this.host.refresh();
  }
}
