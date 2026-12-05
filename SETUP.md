# Setup — about 10 minutes, once

The app is a static website (GitHub Pages) with a free Firebase database, so every phone shares one live game. Nothing to install.

## 1. Turn on GitHub Pages

1. On GitHub open **wattcm-rgb/traitors → Settings → Pages**
2. Under **Build and deployment**, pick **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**
3. After a minute your link is **https://wattcm-rgb.github.io/traitors/**

The site works straight away in **demo mode**, which keeps the game in one browser only. That's fine for a test run, but you need step 2 for real play across phones.

## 2. Create the Firebase database (free)

1. Go to **https://console.firebase.google.com** and sign in with any Google account
2. **Create a project**, call it `chepelin-traitors`. You can switch Google Analytics off.
3. In the left menu: **Build → Realtime Database → Create database**
   - Location: **Belgium (europe-west1)**
   - Choose **Start in test mode**, then **Enable**
4. Open the **Rules** tab, paste the contents of [`database.rules.json`](database.rules.json) and **Publish**. Test mode expires after 30 days; these rules don't.
5. Click the ⚙️ cog next to **Project Overview** and choose **Project settings**. Scroll to **Your apps**, click the **`</>`** (Web) icon, name it `traitors` and **Register app**. You don't need Firebase Hosting.
6. Firebase shows a `firebaseConfig = { … }` block. Copy it.

## 3. Paste the config

Edit [`js/config.js`](js/config.js) on GitHub (pencil icon) and replace `firebase: null,` with your config:

```js
firebase: {
  apiKey: 'AIza…',
  authDomain: 'chepelin-traitors.firebaseapp.com',
  databaseURL: 'https://chepelin-traitors-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'chepelin-traitors',
  storageBucket: 'chepelin-traitors.appspot.com',
  messagingSenderId: '…',
  appId: '…',
},
```

**Commit**. Pages redeploys within a minute. In the host console, **Tools** should now say **Live (Firebase)**.

> The Firebase web API key isn't a secret. It only identifies the project, so it's fine for it to sit in a public repo.

## 4. Test before the holiday

- Open `…/traitors/#/host` on a laptop and `…/traitors/` on two phones
- Choose the Traitors, check the phones can see their roles, then **Tools → New game** to reset

## Good to know

- **Memory:** everything (roles, votes, scores, chronicle, quizzes) is stored in Firebase. Phones can be closed, refreshed or run out of battery, and nothing is lost. Each phone also remembers who used it.
- **Fresh castle:** change `gameCode` in `js/config.js` (e.g. `chepelin-2027`) to start a separate game without deleting the old one.
- **Cheating:** there are no passwords, by design. A determined teenager with browser developer tools could dig out the roles. It's a family game, so it runs on the honour system.
