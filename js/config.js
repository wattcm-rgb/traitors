// ─────────────────────────────────────────────────────────────
//  THE TRAITORS · Chepelin House — configuration
// ─────────────────────────────────────────────────────────────
//  1. Create a free Firebase project (see SETUP.md, ~5 minutes)
//  2. Paste the web-app config object below
//  3. Commit. Every phone that opens the link now shares one live game.
//
//  Leave `firebase` as null to run in DEMO MODE (single device,
//  multiple browser tabs) — perfect for trying it out.
// ─────────────────────────────────────────────────────────────

export const CONFIG = {
  // The name shown on the big screen
  houseName: 'Chepelin House',

  // Every game lives under this code. Change it to start a fresh castle
  // without deleting the old one (e.g. 'chepelin-2027').
  gameCode: 'chepelin',

  firebase: {
    apiKey: 'AIzaSyAQXWGzqwV2L7qQ7JeFAggLkcP9LcY-tBA',
    authDomain: 'traitors-859ce.firebaseapp.com',
    databaseURL: 'https://traitors-859ce-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'traitors-859ce',
    storageBucket: 'traitors-859ce.firebasestorage.app',
    messagingSenderId: '540070908318',
    appId: '1:540070908318:web:6c34a333e4337cfc3f468f',
  },
};
