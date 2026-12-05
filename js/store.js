// Shared game state. Two back-ends with the same tiny API:
//   • Firebase Realtime Database — every device shares one live game
//   • Local demo — localStorage + BroadcastChannel (one device, many tabs)
//
// API: init(), subscribe(cb), update({ 'a/b': value, ... }), pushKey(), now(), mode

import { CONFIG } from './config.js';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
let impl = null;
const listeners = new Set();
let current = {};

function emit(state) {
  current = state || {};
  listeners.forEach((cb) => cb(current));
}

export const store = {
  mode: 'local',
  get state() { return current; },
  async init() {
    if (CONFIG.firebase && CONFIG.firebase.apiKey) {
      // No silent fallback: a phone quietly playing its own private game would be worse than an error.
      impl = await firebaseImpl();
      store.mode = 'firebase';
      return;
    }
    impl = localImpl();
    store.mode = 'local';
  },
  subscribe(cb) {
    listeners.add(cb);
    cb(current);
    return () => listeners.delete(cb);
  },
  update(patch) { return impl.update(patch); },
  pushKey() {
    const t = Date.now().toString(36);
    const r = Math.random().toString(36).slice(2, 8);
    return `${t}${r}`;
  },
  now() { return impl ? impl.now() : Date.now(); },
};

// ── Firebase ─────────────────────────────────────────────────
async function firebaseImpl() {
  const { initializeApp } = await import(FB + 'firebase-app.js');
  const db_ = await import(FB + 'firebase-database.js');
  const app = initializeApp(CONFIG.firebase);
  const db = db_.getDatabase(app);
  const root = `games/${CONFIG.gameCode}`;
  let offset = 0;
  db_.onValue(db_.ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; });
  await new Promise((resolve, reject) => {
    let first = true;
    const timer = setTimeout(() => reject(new Error('Timed out connecting to the database. Check your internet connection.')), 15000);
    db_.onValue(db_.ref(db, root), (snap) => {
      emit(snap.val());
      if (first) { first = false; clearTimeout(timer); resolve(); }
    }, (err) => {
      clearTimeout(timer);
      reject(new Error(/permission/i.test(err.message) ? 'The database refused access. Check the Realtime Database rules (see SETUP.md).' : err.message));
    });
  });
  return {
    update(patch) { return db_.update(db_.ref(db, root), patch); },
    now() { return Date.now() + offset; },
  };
}

// ── Local demo ───────────────────────────────────────────────
function localImpl() {
  const key = `traitors:${CONFIG.gameCode}`;
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel(key) : null;
  const load = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  emit(load());
  const refresh = () => emit(load());
  if (chan) chan.onmessage = refresh;
  window.addEventListener('storage', (e) => { if (e.key === key) refresh(); });
  return {
    async update(patch) {
      const s = load();
      for (const [path, val] of Object.entries(patch)) setPath(s, path, val);
      localStorage.setItem(key, JSON.stringify(s));
      if (chan) chan.postMessage(1);
      emit(s);
    },
    now() { return Date.now(); },
  };
}

function setPath(obj, path, val) {
  const parts = path.split('/').filter(Boolean);
  const chain = [obj];
  let o = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof o[parts[i]] !== 'object' || o[parts[i]] === null) {
      if (val === null) return;
      o[parts[i]] = {};
    }
    o = o[parts[i]];
    chain.push(o);
  }
  const last = parts[parts.length - 1];
  if (val === null || val === undefined) delete o[last];
  else o[last] = JSON.parse(JSON.stringify(val));
  // Prune empty objects like Firebase does
  for (let i = chain.length - 1; i > 0; i--) {
    if (Object.keys(chain[i]).length === 0) delete chain[i - 1][parts[i - 1]];
    else break;
  }
}
