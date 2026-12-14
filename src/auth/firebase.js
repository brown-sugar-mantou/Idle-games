// src/auth/firebase.js (v210) - 嚴格手動登入 + Email/密碼註冊登入 + Google 手動登入 + Cloud Firestore (idle_arpg_saves)
import { cloudDocId } from '../logic/saveSlot.js?v=399';

const firebaseConfig = {
  apiKey: 'AIzaSyDUwnKiTdmlJaSLADPxwt4OdLqUpfod0Ck',
  authDomain: 'hoshino-game.firebaseapp.com',
  projectId: 'hoshino-game',
  storageBucket: 'hoshino-game.firebasestorage.app',
  messagingSenderId: '1040701395385',
  appId: '1:1040701395385:web:0693d9afed8c8f9c61e668',
  measurementId: 'G-Q7FH95E3Z7',
};

const COLLECTION_NAME = 'idle_arpg_saves';

let sdkPromise = null;
let fbCtx = null;
let currentUser = null;
let isLoggingIn = false;
let manualLoginTriggered = false;
let cloudWriteDisabled = false;

function translateAuthError(err) {
  const code = err?.code || '';
  const map = {
    'auth/invalid-email': 'Email 格式不正確，請重新確認。',
    'auth/user-disabled': '此帳號已被停用。',
    'auth/user-not-found': '找不到此 Email 帳號，請先切換至「註冊」建立帳號。',
    'auth/wrong-password': '密碼錯誤，請再試一次。',
    'auth/invalid-credential': '帳號或密碼錯誤，請重新確認。',
    'auth/email-already-in-use': '此 Email 已經註冊過，請直接切換至「登入」。',
    'auth/weak-password': '密碼強度不足，請至少輸入 6 個字元。',
    'auth/operation-not-allowed': '請先到 Firebase 後台 Authentication 開啟「電子郵件/密碼」登入方式。',
    'auth/too-many-requests': '嘗試次數過多，請稍後再試。',
    'auth/network-request-failed': '網路連線異常，請檢查網路狀態。',
    'auth/unauthorized-domain': `網域未授權 (${typeof window !== 'undefined' ? window.location.hostname : ''})，請於 Firebase 後台加入授權網域。`,
  };
  return map[code] || err?.message || '登入失敗，請稍後再試。';
}

async function ensureFirebase() {
  if (fbCtx) return fbCtx;
  if (!sdkPromise) {
    sdkPromise = Promise.all([
      import('https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js'),
      import('https://www.gstatic.com/firebasejs/10.8.0/firebase-analytics.js').catch(() => null),
    ]).then(async ([appMod, authMod, fsMod, analyticsMod]) => {
      const app = appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(firebaseConfig);
      // V375：測試用「分頁獨立登入」。網址加 ?tabauth=1 後，這個分頁的登入只存在本分頁（sessionStorage），
      // 同一個瀏覽器的兩個分頁就能登入不同帳號互相看到；一般玩家不加參數，行為完全不變（共用 indexedDB 登入）。
      let tabAuth = false;
      try {
        if (new URLSearchParams(window.location.search).get('tabauth') === '1') {
          sessionStorage.setItem('idle_tabauth', '1');
        }
        tabAuth = sessionStorage.getItem('idle_tabauth') === '1';
      } catch { /* ignore */ }
      let auth;
      if (tabAuth) {
        try {
          auth = authMod.initializeAuth(app, { persistence: authMod.browserSessionPersistence, popupRedirectResolver: authMod.browserPopupRedirectResolver });
        } catch { auth = authMod.getAuth(app); }
        window.__tabAuth = true;
      } else {
        auth = authMod.getAuth(app);
      }
      const db = fsMod.getFirestore(app);
      let analytics = null;
      try {
        if (analyticsMod && await analyticsMod.isSupported()) {
          analytics = analyticsMod.getAnalytics(app);
        }
      } catch { /* 廣告攔截器或不支援環境自動略過 */ }
      fbCtx = { app, auth, db, analytics, authMod, fsMod, analyticsMod };
      return fbCtx;
    }).catch((err) => {
      console.warn('⚠️ Firebase SDK 載入失敗（將以本機離線模式運行）:', err);
      sdkPromise = null;
      return null;
    });
  }
  return sdkPromise;
}

export async function initCloudAuth(onUserChanged) {
  const ctx = await ensureFirebase();
  if (!ctx) {
    onUserChanged(null, 'error');
    return;
  }

  const { auth, authMod } = ctx;

  // 檢查是否剛從 Redirect 登入返回
  try {
    const redir = await authMod.getRedirectResult(auth);
    if (redir?.user) {
      manualLoginTriggered = true;
    }
  } catch (err) {
    if (err && err.code !== 'auth/null-user') {
      console.warn('Redirect 登入結果異常:', err.code, err.message);
    }
  }

  // 嚴格不自動登入：若頁面剛載入且非使用者手動觸發，強制登出舊快取，停在歡迎頁等待手動登入
  if (!manualLoginTriggered && auth.currentUser) {
    try {
      await authMod.signOut(auth);
    } catch { /* ignore */ }
  }

  let initialHandled = false;
  authMod.onAuthStateChanged(auth, async (user) => {
    if (!initialHandled && !manualLoginTriggered && user) {
      initialHandled = true;
      try {
        await authMod.signOut(auth);
      } catch { /* ignore */ }
      currentUser = null;
      onUserChanged(null, 'signed_out');
      return;
    }
    initialHandled = true;
    currentUser = user;
    // v325: 世界頻道在登入前訂閱會被安全規則擋下（permission-denied）；登入後要自動重新訂閱
    if (user && pendingChatSub) {
      const sub = pendingChatSub;
      pendingChatSub = null;
      subscribeWorldChat(sub.onMessages, sub.onPermissionDenied);
    }
    onUserChanged(user, user ? 'signed_in' : 'signed_out');
  });
}

export async function signInWithEmail(email, password) {
  if (isLoggingIn) return null;
  isLoggingIn = true;
  try {
    const ctx = await ensureFirebase();
    if (!ctx) throw new Error('無法連線至雲端驗證服務。');
    manualLoginTriggered = true;
    const res = await ctx.authMod.signInWithEmailAndPassword(ctx.auth, email.trim(), password);
    currentUser = res.user;
    cloudWriteDisabled = false;
    return res.user;
  } catch (err) {
    manualLoginTriggered = false;
    throw new Error(translateAuthError(err));
  } finally {
    isLoggingIn = false;
  }
}

export async function registerWithEmail(email, password) {
  if (isLoggingIn) return null;
  isLoggingIn = true;
  try {
    const ctx = await ensureFirebase();
    if (!ctx) throw new Error('無法連線至雲端驗證服務。');
    manualLoginTriggered = true;
    const res = await ctx.authMod.createUserWithEmailAndPassword(ctx.auth, email.trim(), password);
    currentUser = res.user;
    cloudWriteDisabled = false;
    return res.user;
  } catch (err) {
    manualLoginTriggered = false;
    throw new Error(translateAuthError(err));
  } finally {
    isLoggingIn = false;
  }
}

export async function resetPasswordEmail(email) {
  const ctx = await ensureFirebase();
  if (!ctx) throw new Error('無法連線至雲端驗證服務。');
  try {
    await ctx.authMod.sendPasswordResetEmail(ctx.auth, email.trim());
    return true;
  } catch (err) {
    throw new Error(translateAuthError(err));
  }
}

export async function signInWithGoogle() {
  if (isLoggingIn) return null;
  isLoggingIn = true;
  try {
    const ctx = await ensureFirebase();
    if (!ctx) throw new Error('無法連線至 Google 登入服務，請先使用本機離線試玩。');

    const { auth, authMod } = ctx;
    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    manualLoginTriggered = true;

    try {
      const res = await authMod.signInWithPopup(auth, provider);
      currentUser = res.user;
      cloudWriteDisabled = false;
      return res.user;
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user') {
        manualLoginTriggered = false;
        return null;
      }
      if (err.code === 'auth/popup-blocked') {
        manualLoginTriggered = false;
        throw new Error('瀏覽器封鎖了 Google 登入視窗，請在網址列允許彈出式視窗後再試一次。');
      }
      manualLoginTriggered = false;
      throw new Error(translateAuthError(err));
    }
  } finally {
    isLoggingIn = false;
  }
}

export async function signOutGoogle() {
  manualLoginTriggered = false;
  const ctx = await ensureFirebase();
  if (!ctx) return;
  await ctx.authMod.signOut(ctx.auth);
  currentUser = null;
  cloudWriteDisabled = false;
}

export function getCurrentUser() {
  return currentUser;
}


// v271: Firestore 不支援巢狀陣列（Nested arrays），寫入前遞迴安全轉換、讀取時自動還原
function sanitizeForFirestore(val, inArray = false) {
  if (val === undefined) return null;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    const mapped = val.map((item) => sanitizeForFirestore(item, true));
    return inArray ? { fsNestedArr: mapped } : mapped;
  }
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (v === undefined || typeof v === 'function' || (k.startsWith('__') && k.endsWith('__'))) continue;
    out[k] = sanitizeForFirestore(v, false);
  }
  return out;
}

function restoreFromFirestore(val) {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(restoreFromFirestore);
  if (Object.prototype.hasOwnProperty.call(val, 'fsNestedArr') && Array.isArray(val.fsNestedArr)) {
    return val.fsNestedArr.map(restoreFromFirestore);
  }
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    out[k] = restoreFromFirestore(v);
  }
  return out;
}

export async function loadCloudSave(uid) {
  const ctx = await ensureFirebase();
  if (!ctx || !uid) return null;
  try {
    const { doc, getDoc } = ctx.fsMod;
    const snap = await getDoc(doc(ctx.db, COLLECTION_NAME, cloudDocId(uid)));
    return snap.exists() ? restoreFromFirestore(snap.data()) : null;
  } catch (e) {
    console.warn('雲端讀檔失敗:', e);
    return null;
  }
}

export async function saveCloudData(uid, state) {
  if (cloudWriteDisabled) return false;
  const ctx = await ensureFirebase();
  if (!ctx || !uid) return false;
  try {
    const { doc, setDoc } = ctx.fsMod;
    const safeState = sanitizeForFirestore({
      ...state,
      lastSavedAt: Date.now(),
    });
    await setDoc(doc(ctx.db, COLLECTION_NAME, cloudDocId(uid)), safeState, { merge: true });
    return true;
  } catch (e) {
    const msg = String(e?.message || '');
    if (e?.code === 'permission-denied' || msg.includes('permissions')) {
      cloudWriteDisabled = true;
      console.info('雲端存檔權限未開放，已自動切換為本地存檔模式（不再重複提示）。');
      const badge = document.getElementById('hud-cloud-status');
      if (badge) badge.textContent = '💾 本地存檔';
    } else {
      console.warn('雲端存檔失敗:', e);
    }
    return false;
  }
}

export async function deleteCloudSave(uid) {
  const ctx = await ensureFirebase();
  if (!ctx || !uid) return false;
  try {
    const { doc, deleteDoc } = ctx.fsMod;
    await deleteDoc(doc(ctx.db, COLLECTION_NAME, cloudDocId(uid)));
    return true;
  } catch (e) {
    console.warn('刪除雲端存檔失敗:', e);
    return false;
  }
}

const CHAT_COLLECTION = 'idle_arpg_chat';
let chatSyncDisabled = false;
let pendingChatSub = null; // v325: 尚未登入時被擋下的訂閱，登入後重試

export async function subscribeWorldChat(onMessages, onPermissionDenied) {
  if (chatSyncDisabled) {
    onPermissionDenied?.();
    return () => {};
  }
  const ctx = await ensureFirebase();
  if (!ctx) {
    onPermissionDenied?.();
    return () => {};
  }
  try {
    const { collection, query, orderBy, limit, onSnapshot } = ctx.fsMod;
    const q = query(collection(ctx.db, CHAT_COLLECTION), orderBy('createdAt', 'desc'), limit(40));
    const unsub = onSnapshot(q, (snap) => {
      const msgs = [];
      snap.forEach((d) => {
        const data = d.data() || {};
        msgs.push({ id: d.id, ...data });
      });
      msgs.reverse();
      onMessages?.(msgs);
    }, (err) => {
      const msg = String(err?.message || '');
      if (err?.code === 'permission-denied' || msg.includes('permissions')) {
        // v325: 尚未登入時被拒不算永久停用，登入後會自動重試；已登入仍被拒才停用
        if (!currentUser) pendingChatSub = { onMessages, onPermissionDenied };
        else chatSyncDisabled = true;
        onPermissionDenied?.();
      } else {
        console.warn('世界頻道訂閱失敗:', err);
      }
    });
    return unsub;
  } catch (e) {
    chatSyncDisabled = true;
    onPermissionDenied?.();
    return () => {};
  }
}

export async function sendWorldChatMessage({ sender, channel = 'world', target = '', text }) {
  if (chatSyncDisabled) return { ok: false, reason: 'permission-denied' };
  const ctx = await ensureFirebase();
  if (!ctx) return { ok: false, reason: 'no-firebase' };
  try {
    const { collection, addDoc, serverTimestamp } = ctx.fsMod;
    await addDoc(collection(ctx.db, CHAT_COLLECTION), {
      sender: String(sender || '冒險者').slice(0, 20),
      uid: currentUser?.uid || 'guest',
      channel: String(channel || 'world'),
      target: String(target || '').slice(0, 20),
      text: String(text || '').slice(0, 200),
      createdAt: Date.now(),
      serverAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (e) {
    const msg = String(e?.message || '');
    if (e?.code === 'permission-denied' || msg.includes('permissions')) {
      if (currentUser) chatSyncDisabled = true; // v325: 未登入被拒不永久停用
      return { ok: false, reason: 'permission-denied' };
    }
    return { ok: false, reason: msg || 'error' };
  }
}

// ===================== v267: 多人共享主城即時同步（Firestore Presence） =====================
let townPresenceDisabled = false;

export async function publishTownPresence(chIdx, payload) {
  if (townPresenceDisabled) return { ok: false, reason: 'disabled' };
  if (!currentUser?.uid) return { ok: false, reason: 'guest' };
  const ctx = await ensureFirebase();
  if (!ctx) return { ok: false, reason: 'no-firebase' };
  try {
    const { doc, setDoc } = ctx.fsMod;
    const colName = `town_presence_ch${Number(chIdx) || 0}`;
    await setDoc(doc(ctx.db, colName, currentUser.uid), {
      uid: currentUser.uid,
      name: String(payload.name || '冒險者').slice(0, 18),
      classId: String(payload.classId || 'warrior'),
      level: Number(payload.level || 1),
      x: Math.round(payload.x || 2048),
      y: Math.round(payload.y || 1400),
      dir: String(payload.dir || 'down'),
      moving: Boolean(payload.moving),
      emote: String(payload.emote || '').slice(0, 24),
      chat: String(payload.chat || '').slice(0, 48),
      power: Number(payload.power || 0),
      updatedAt: Date.now(),
    }, { merge: true });
    return { ok: true };
  } catch (e) {
    const msg = String(e?.message || '');
    if (e?.code === 'permission-denied' || msg.includes('permissions')) {
      townPresenceDisabled = true;
    }
    return { ok: false, reason: msg || 'error' };
  }
}

export async function subscribeTownPresence(chIdx, onPlayers, onError) {
  if (townPresenceDisabled) { onError?.('disabled'); return () => {}; }
  const ctx = await ensureFirebase();
  if (!ctx) { onError?.('no-firebase'); return () => {}; }
  try {
    const { collection, onSnapshot } = ctx.fsMod;
    const colName = `town_presence_ch${Number(chIdx) || 0}`;
    const unsub = onSnapshot(collection(ctx.db, colName), (snap) => {
      const now = Date.now();
      const myUid = currentUser?.uid || null;
      const list = [];
      snap.forEach((d) => {
        const v = d.data();
        if (!v || v.uid === myUid) return;
        if (now - (v.updatedAt || 0) <= 65000) {
          list.push(v);
        }
      });
      list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      onPlayers?.(list.slice(0, 400));   // V354：全部交給客戶端，依「離我最近」挑要畫的 40 位（TownMultiplayerSync）
    }, (err) => {
      const msg = String(err?.message || '');
      if (err?.code === 'permission-denied' || msg.includes('permissions')) {
        townPresenceDisabled = true;
      }
      onError?.(msg || 'error');
    });
    return unsub;
  } catch (e) {
    onError?.(String(e?.message || 'error'));
    return () => {};
  }
}

// ===================== V355: 議事廳組隊布告欄（Firestore party_board，文件 id = uid，30 分鐘失效） =====================
const PARTY_COLLECTION = 'party_board';
let partyBoardDisabled = false;

export async function publishPartyListing(listing) {
  if (partyBoardDisabled) return { ok: false, reason: 'disabled' };
  if (!currentUser?.uid) return { ok: false, reason: 'guest' };
  const ctx = await ensureFirebase();
  if (!ctx) return { ok: false, reason: 'no-firebase' };
  try {
    const { doc, setDoc } = ctx.fsMod;
    await setDoc(doc(ctx.db, PARTY_COLLECTION, currentUser.uid), {
      uid: currentUser.uid,
      name: String(listing.name || '冒險者').slice(0, 18),
      classId: String(listing.classId || 'warrior'),
      level: Number(listing.level || 1),
      power: Number(listing.power || 0),
      chapterIdx: Number(listing.chapterIdx || 0),
      goal: String(listing.goal || 'any').slice(0, 12),
      note: String(listing.note || '').slice(0, 30),
      createdAt: Number(listing.createdAt || Date.now()),
      expiresAt: Number(listing.expiresAt || (Date.now() + 1800000)),
    });
    return { ok: true };
  } catch (e) {
    const msg = String(e?.message || '');
    if (e?.code === 'permission-denied' || msg.includes('permissions')) { partyBoardDisabled = true; return { ok: false, reason: 'permission-denied' }; }
    return { ok: false, reason: msg || 'error' };
  }
}

export async function removePartyListing() {
  if (!currentUser?.uid) return { ok: false, reason: 'guest' };
  const ctx = await ensureFirebase();
  if (!ctx) return { ok: false, reason: 'no-firebase' };
  try {
    const { doc, deleteDoc } = ctx.fsMod;
    await deleteDoc(doc(ctx.db, PARTY_COLLECTION, currentUser.uid));
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: String(e?.message || 'error') };
  }
}

/** 訂閱布告欄：成功時每次變動都呼叫 onList(全部尚未過期的公告)；失敗（沒登入、離線、規則未開通）呼叫 onError(原因) */
export async function subscribePartyBoard(onList, onError) {
  if (partyBoardDisabled) { onError?.('disabled'); return () => {}; }
  if (!currentUser?.uid) { onError?.('guest'); return () => {}; }
  const ctx = await ensureFirebase();
  if (!ctx) { onError?.('no-firebase'); return () => {}; }
  try {
    const { collection, query, orderBy, limit, onSnapshot } = ctx.fsMod;
    const q = query(collection(ctx.db, PARTY_COLLECTION), orderBy('createdAt', 'desc'), limit(80));
    return onSnapshot(q, (snap) => {
      const now = Date.now();
      const list = [];
      snap.forEach((d) => { const v = d.data(); if (v && Number(v.expiresAt) > now) list.push(v); });
      onList?.(list);
    }, (err) => {
      const msg = String(err?.message || '');
      const denied = err?.code === 'permission-denied' || msg.includes('permissions');
      if (denied) partyBoardDisabled = true;
      onError?.(denied ? 'permission-denied' : (msg || 'error'));   // 議事廳要顯示「雲端規則尚未開通」，所以規則拒絕統一回報成 permission-denied
    });
  } catch (e) {
    onError?.(String(e?.message || 'error'));
    return () => {};
  }
}

// ===================== V360: 榜單（Firestore lb_<board>/<uid>；規則見 tools/qa/fbemu/firestore.rules.proposed） =====================
// 每個榜一個集合、文件 id = 自己的 uid（每人每榜一筆）。只送「個人最佳」；規則限制只增不減、成長速度與上限（軟防作弊）。
// 站長可在 lb_ban 集合新增一筆文件（id = 作弊者 uid）：規則擋寫入，客戶端也不顯示。
const LB_IDS = ['tower', 'tier', 'level', 'rebirth', 'mythic'];
let lbDisabled = false;

export function leaderboardState() { return { disabled: lbDisabled, signedIn: !!currentUser?.uid, uid: currentUser?.uid || null }; }

const lbDenied = (e) => e?.code === 'permission-denied' || String(e?.message || '').includes('permissions');

/** 送出（或更新）自己在某個榜的最佳值 */
export async function publishLeaderboardValue(board, value, profile = {}) {
  if (!LB_IDS.includes(board)) return { ok: false, reason: 'bad-board' };
  if (lbDisabled) return { ok: false, reason: 'permission-denied' };
  if (!currentUser?.uid) return { ok: false, reason: 'guest' };
  const ctx = await ensureFirebase();
  if (!ctx) return { ok: false, reason: 'no-firebase' };
  try {
    const { doc, setDoc, serverTimestamp } = ctx.fsMod;
    await setDoc(doc(ctx.db, 'lb_' + board, currentUser.uid), {
      uid: currentUser.uid,
      name: String(profile.name || '冒險者').slice(0, 18),
      classId: String(profile.classId || 'warrior').slice(0, 12),
      level: Math.max(1, Math.min(400, Math.floor(Number(profile.level) || 1))),
      value: Math.floor(Number(value) || 0),
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (e) {
    if (lbDenied(e)) {
      // 規則還沒開通、或這筆被規則擋掉（暴衝／倒退／太頻繁）：只有「集合整個不存在規則」才停用；其餘回報原因給呼叫端
      return { ok: false, reason: 'permission-denied' };
    }
    return { ok: false, reason: String(e?.message || 'error') };
  }
}

/** 讀某個榜前 n 名。回傳 { ok, list:[{uid,name,classId,level,value,updatedAtMs}], bans:[uid] } */
export async function fetchLeaderboard(board, n = 50) {
  if (!LB_IDS.includes(board)) return { ok: false, reason: 'bad-board' };
  if (!currentUser?.uid) return { ok: false, reason: 'guest' };
  const ctx = await ensureFirebase();
  if (!ctx) return { ok: false, reason: 'no-firebase' };
  try {
    const { collection, query, orderBy, limit, getDocs } = ctx.fsMod;
    const snap = await getDocs(query(collection(ctx.db, 'lb_' + board), orderBy('value', 'desc'), limit(Math.max(1, Math.min(100, n)))));
    const list = [];
    snap.forEach((d) => {
      const v = d.data();
      if (!v) return;
      list.push({ uid: String(v.uid || d.id), name: String(v.name || '冒險者'), classId: String(v.classId || 'warrior'), level: Number(v.level) || 1, value: Number(v.value) || 0, updatedAtMs: v.updatedAt?.toMillis ? v.updatedAt.toMillis() : 0 });
    });
    let bans = [];
    try { const bs = await getDocs(collection(ctx.db, 'lb_ban')); bs.forEach((d) => bans.push(d.id)); } catch { bans = []; }
    return { ok: true, list, bans };
  } catch (e) {
    if (lbDenied(e)) { lbDisabled = true; return { ok: false, reason: 'permission-denied' }; }
    return { ok: false, reason: String(e?.message || 'error') };
  }
}

/** 自己在某榜的名次（比我高分的人數 + 1）；失敗回 null */
export async function fetchMyRank(board, value) {
  if (!LB_IDS.includes(board) || !currentUser?.uid) return null;
  const ctx = await ensureFirebase();
  if (!ctx) return null;
  try {
    const { collection, query, where, getCountFromServer } = ctx.fsMod;
    const snap = await getCountFromServer(query(collection(ctx.db, 'lb_' + board), where('value', '>', Number(value) || 0)));
    return (snap.data().count || 0) + 1;
  } catch { return null; }
}

/** 刪掉自己在所有榜單上的紀錄（退出榜單） */
export async function removeMyLeaderboard() {
  if (!currentUser?.uid) return { ok: false, reason: 'guest' };
  const ctx = await ensureFirebase();
  if (!ctx) return { ok: false, reason: 'no-firebase' };
  let fail = 0;
  const { doc, deleteDoc } = ctx.fsMod;
  for (const b of LB_IDS) { try { await deleteDoc(doc(ctx.db, 'lb_' + b, currentUser.uid)); } catch { fail++; } }
  return { ok: fail === 0, failed: fail };
}
