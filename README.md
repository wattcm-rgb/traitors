# The Traitors · Chepelin House

A week-long, family-friendly game of **The Traitors** for 20 players (12 adults, 8 young players). It runs on everyone's phones, with a cinematic big-screen view for the TV and a host console for Oleg.

**Play:** https://wattcm-rgb.github.io/traitors/
**Host console:** https://wattcm-rgb.github.io/traitors/#/host
**Big screen (TV):** https://wattcm-rgb.github.io/traitors/#/tv  
**Host guide:** https://wattcm-rgb.github.io/traitors/guide.html

![Big screen lobby](docs/tv-lobby.jpg)

> First time? Follow **[SETUP.md](SETUP.md)**. It takes about 10 minutes to switch on GitHub Pages and the free Firebase database that syncs the phones.

---

## Three screens

| | Who | What it does |
|---|---|---|
| **Phone** `/` | Every player | Tap your name to log in (no password). Shared phones are fine: tap **Pass** to hand over. Hold to reveal your secret role, answer quizzes, vote, and (for Traitors) murder and plot in the Turret chat. |
| **Big screen** `/#/tv` | The TV | Join QR code, live quiz with countdown, the Round Table, one-by-one vote reveals, dramatic role reveals, the breakfast murder reveal and the finale. Synthesised sound and music stings, no files needed. |
| **Host** `/#/host` | Oleg | Runs every step with one big button. **It never shows who the Traitors are**, so Oleg can play too. |

<p>
<img src="docs/phone-login.jpg" width="200" alt="Login">
<img src="docs/phone-role.jpg" width="200" alt="Secret role">
<img src="docs/phone-night.jpg" width="200" alt="Traitors choosing at night">
</p>

## How a night runs (host guide)

The **Run the game** tab always shows the next step. On the TV laptop, press **H** to open the same controls as a side drawer, and press **Space** to fire the main button. A presentation clicker works too.

1. **Day 1 only: Clodia chooses the Traitors.** She picks 3 at random, with at least one adult and one young player (you can change this in Settings). Everyone opens the link, taps their name and **presses and holds** to see their role. Traitors also see who their fellow Traitors are.
2. **Shield challenge.** Pick tonight's uploaded quiz. Questions appear on the TV and everyone answers on their phone. Faster answers score more. The **best adult and best young player** win a shield, and only they are told. Ghosts can still play for points. Doing charades or something else in the room instead? Choose **Run a non-quiz challenge** and tap the winners.
3. **Round Table.** Debate, then everyone votes on their phone. Reveal the votes one at a time on the TV. Ties go to a revote, or Clodia decides. The banished player's role is revealed with a drumroll.
4. **Night.** The Traitors choose a victim, and a kid-friendly murder method, on their phones. They must agree; if they haven't by **Dawn**, Clodia picks from their choices. Shielded players can't be chosen. If a Traitor has been banished, they can **recruit** instead.
5. **Breakfast.** Gather everyone and tap **Reveal**. The TV spins through the faces and lands on the victim ("Lost forever in the IKEA maze").
6. **Endgame** (when you're down to the last handful). The remaining players vote to *end the game* or *banish again*. If it's unanimous, roles are revealed one by one and the winners are crowned.

Eliminated players become **Ghosts**. They keep playing quizzes and can secretly guess the Traitors for bragging rights at the finale.

![Round Table](docs/tv-roundtable.jpg)
![Reveal](docs/tv-reveal.jpg)

## Uploading quizzes

In **Host → Quizzes**, drop a CSV (from Excel or Google Sheets: *File → Download → CSV*) or a JSON file. You can **download the template** there, or use [`quizzes/template.csv`](quizzes/template.csv).

| question | a | b | c | d | answer | level | category | time |
|---|---|---|---|---|---|---|---|---|
| What is the capital of Scotland? | Glasgow | Edinburgh | Aberdeen | Dundee | B | all | Geography | |
| How many legs does a spider have? | 6 | 8 | 10 | 12 | B | kid | Nature | |
| In which year did the Berlin Wall fall? | 1987 | 1989 | 1991 | 1993 | B | adult | History | 25 |

- `answer`: A–D (or the exact option text)
- `level`: `all`, `kid` (scored for young players only) or `adult` (scored for adults only), which keeps it fair across ages
- `time`: seconds to answer (optional, default 20)
- `c`/`d` can be blank for true/false questions

Two ready-made quizzes are included and can be added with one tap.

![Quiz](docs/tv-quiz.jpg)

## Settings (Host → Settings)

Number of Traitors · who can be a Traitor · shields per challenge (top adult + top kid / top 1 / 2 / 3) · secret or public shields · seconds per question · age-level scoring · optional host PIN to keep curious kids out of the console.

## Tech

Plain HTML, CSS and JavaScript, with no build step and fonts bundled locally. State lives in Firebase Realtime Database, or in browser storage in demo mode. Every action is a small multi-path update, so the game survives refreshes, dead batteries and phones being passed around.

```
index.html        app shell
css/styles.css    the whole look
js/game.js        rules & actions
js/player.js      phone view
js/host.js        host console
js/tv.js          big screen
js/quiz.js        CSV/JSON import
js/store.js       Firebase / demo storage
js/config.js      ← paste Firebase config here
```

To run locally: `python3 -m http.server` in this folder, then open http://localhost:8000.
