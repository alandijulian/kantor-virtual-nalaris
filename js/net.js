// ============================================================
// JARINGAN — Google Apps Script (data tetap) + Firebase (real-time)
// ============================================================
import { CONFIG } from '../config.js';

const FB_VER = '10.12.2';

// ---------- Apps Script (REST API) ----------
export const gasReady = () => !!CONFIG.GAS_URL;

export async function apiGet(action) {
  if (!gasReady()) return null;
  try {
    const res = await fetch(`${CONFIG.GAS_URL}?action=${encodeURIComponent(action)}`);
    const json = await res.json();
    return json.success ? json.data : null;
  } catch (err) {
    console.warn('GAS GET gagal:', err);
    return null;
  }
}

export async function apiPost(action, data) {
  if (!gasReady()) return { success: false, offline: true };
  try {
    const res = await fetch(CONFIG.GAS_URL, {
      method: 'POST',
      // WAJIB text/plain agar tidak memicu CORS preflight yang ditolak Apps Script
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, data })
    });
    return await res.json();
  } catch (err) {
    console.warn('GAS POST gagal:', err);
    return { success: false, message: err.message };
  }
}

// ---------- Firebase Realtime Database ----------
export const firebaseReady = () => !!(CONFIG.FIREBASE && CONFIG.FIREBASE.apiKey && CONFIG.FIREBASE.databaseURL);

// Mode CEO aktif jika Firebase siap dan UID akun CEO sudah diisi di config.js
export const ceoReady = () => firebaseReady() && !!CONFIG.CEO_UID;
// UID dijamin asli oleh aturan Firebase (hanya pemilik UID yang bisa menulis data pemainnya)
export const isCeoUid = uid => !!CONFIG.CEO_UID && uid === CONFIG.CEO_UID;

let fbApp = null;

/**
 * Menghubungkan ke ruang multiplayer.
 * handlers: { onPlayers(obj), onChat(msg), onSecurity(obj), onStatus(text) }
 * ceo: { email, password } untuk masuk sebagai CEO (kosongkan untuk tamu).
 * Mengembalikan { uid, send(state), chat(text) }, null jika offline,
 * atau { error } jika login CEO gagal.
 */
export async function connectRealtime(handlers, ceo = null) {
  if (!firebaseReady()) return ceo ? { error: 'offline' } : null;
  try {
    const base = `https://www.gstatic.com/firebasejs/${FB_VER}`;
    const [{ initializeApp }, authMod, db] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-database.js`)
    ]);
    fbApp = fbApp || initializeApp(CONFIG.FIREBASE);
    const auth = authMod.getAuth(fbApp);
    let cred;
    if (ceo) {
      // Sesi CEO hanya bertahan selama tab terbuka (aman di perangkat bersama)
      await authMod.setPersistence(auth, authMod.browserSessionPersistence);
      try {
        cred = await authMod.signInWithEmailAndPassword(auth, ceo.email, ceo.password);
      } catch (err) {
        return { error: err.code || 'gagal' };
      }
      if (!isCeoUid(cred.user.uid)) { await authMod.signOut(auth); return { error: 'bukan-ceo' }; }
    } else {
      cred = await authMod.signInAnonymously(auth);
    }
    const uid = cred.user.uid;
    const database = db.getDatabase(fbApp);
    const room = `rooms/${CONFIG.ROOM}`;

    const meRef = db.ref(database, `${room}/players/${uid}`);
    db.onDisconnect(meRef).remove();

    db.onValue(db.ref(database, `${room}/players`), snap => handlers.onPlayers(snap.val() || {}));

    const chatQ = db.query(db.ref(database, `${room}/chat`), db.limitToLast(20));
    db.onChildAdded(chatQ, snap => handlers.onChat(snap.val()));

    db.onValue(db.ref(database, '.info/connected'), s => handlers.onStatus && handlers.onStatus(s.val() ? 'online' : 'terputus'));

    // Selisih jam perangkat dengan jam server Firebase (untuk memilih tuan rumah secara adil)
    let offset = 0;
    db.onValue(db.ref(database, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });

    // Keadaan security yang ditulis oleh browser tuan rumah
    db.onValue(db.ref(database, `${room}/security`), snap => handlers.onSecurity && handlers.onSecurity(snap.val() || {}));

    return {
      uid,
      serverNow: () => Date.now() + offset,
      sendSecurity: (id, st) => db.set(db.ref(database, `${room}/security/${id}`), st).catch(() => {}),
      send: state => db.set(meRef, { ...state, t: db.serverTimestamp() }).catch(() => {}),
      chat: (name, text) => db.push(db.ref(database, `${room}/chat`), {
        u: uid, n: name.slice(0, 20), m: text.slice(0, 120), t: db.serverTimestamp()
      }).catch(() => {})
    };
  } catch (err) {
    console.warn('Firebase gagal, lanjut mode offline:', err);
    if (ceo) return { error: 'gagal' };
    handlers.onStatus && handlers.onStatus('offline');
    return null;
  }
}
