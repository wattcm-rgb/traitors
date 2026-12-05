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

  firebase: null,
  /* Example — replace null above with your own:
  firebase: {
    apiKey: 'AIza…',
    authDomain: 'your-project.firebaseapp.com',
    databaseURL: 'https://your-project-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'your-project',
    storageBucket: 'your-project.appspot.com',
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:abcdef',
  },
  */
};
