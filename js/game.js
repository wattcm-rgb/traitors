// Game rules and actions. Every action writes a multi-path patch to the store.
import { store } from './store.js';

// ── Roster ───────────────────────────────────────────────────
export const DEFAULT_ROSTER = [
  ['Oleg', 'adult'], ['Cara', 'adult'], ['Lena', 'adult'], ['Matt', 'adult'],
  ['Sue', 'adult'], ['Vere', 'adult'], ['Chris', 'adult'], ['Heather', 'adult'],
  ['Tom', 'adult'], ['Vanessa', 'adult'], ['Howard', 'adult'], ['Sharen', 'adult'],
  ['Jamie', 'kid', 15], ['Lily', 'kid', 14], ['Inis', 'kid', 13], ['Leo', 'kid', 12],
  ['Alexa', 'kid', 10], ['Violet', 'kid', 10], ['Ember', 'kid', 10], ['Finn', 'kid', 10],
];

export const PALETTE = [
  '#8c1c13', '#a4632e', '#5b6e3a', '#2f5d62', '#3e4a7a', '#6b3f69', '#7a5230', '#9b7a2f',
  '#4f6d5a', '#7c2d3a', '#365b7c', '#6a5a8c', '#8a4b2a', '#2e6b4f', '#5c3a52', '#7a6a32',
  '#3d5f73', '#8b3a3a', '#4a5d2c', '#6c4a7a',
];

export const METHODS = [
  "Poisoned by Granny's trifle",
  'Lost forever in the IKEA maze',
  'Tickled into another dimension',
  'Swallowed whole by the sofa cushions',
  'Trapped in a never-ending game of Monopoly',
  'Vanished into the airing cupboard',
  'Carried off by a rogue seagull',
  'Bored to death by Dad jokes',
  'Sucked into a Teams meeting that never ends',
  'Buried under a mountain of laundry',
  'Fell into the Christmas tree',
  'Wrapped up and posted to Narnia',
  'Hypnotised by a lava lamp',
  'Eaten by the dishwasher',
];

export const SHIELD_MODES = {
  adultkid: 'Top adult + top kid',
  top1: 'Top scorer only',
  top2: 'Top two scorers',
  top3: 'Top three scorers',
};

// ── Helpers ──────────────────────────────────────────────────
export const arr = (x) => (Array.isArray(x) ? x.filter((v) => v !== undefined && v !== null) : x ? Object.values(x) : []);
export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'p';

export function players(s) {
  return Object.entries(s.players || {})
    .map(([id, p]) => ({ id, ...p }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}
export const player = (s, id) => (s.players && s.players[id] ? { id, ...s.players[id] } : null);
export const alive = (s) => players(s).filter((p) => p.status === 'alive');
export const night = (s) => (s.phase && s.phase.night) || 1;
export const phaseName = (s) => (s.phase && s.phase.name) || 'lobby';
export const isTraitor = (p) => p && p.role === 'traitor';
export const traitorsAlive = (s) => alive(s).filter(isTraitor);
export const faithfulAlive = (s) => alive(s).filter((p) => !isTraitor(p));
export const hasShield = (s, p) => p && p.shieldNight === night(s);
export const initials = (name) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function chron(patch, text, kind = 'info', s = store.state) {
  patch[`chronicle/${store.pushKey()}`] = { t: store.now(), night: night(s), text, kind };
}

function winnerFor(statuses, s) {
  const ps = players(s).map((p) => ({ ...p, status: statuses[p.id] ?? p.status }));
  const live = ps.filter((p) => p.status === 'alive');
  const t = live.filter(isTraitor).length;
  const f = live.length - t;
  if (t === 0) return 'faithful';
  if (t >= f) return 'traitors';
  return null;
}

function finishPatch(patch, winner, s) {
  patch['phase/name'] = 'finished';
  patch.winner = winner;
  chron(patch, winner === 'faithful' ? 'Every Traitor has been found. The Faithful win the castle!' : 'The Traitors have taken the castle. The Traitors win!', 'win', s);
}

// ── Setup ────────────────────────────────────────────────────
export async function seedIfEmpty() {
  const s = store.state;
  if (s && s.meta) {
    // One-off fix: the roster was first seeded with a typo ("Share")
    if (s.players?.share?.name === 'Share') await store.update({ 'players/share/name': 'Sharen' });
    return;
  }
  const patch = {
    meta: { createdAt: store.now(), version: 1 },
    settings: { traitorCount: 3, traitorMix: 'mixed', shieldMode: 'adultkid', secretShields: true, levelScoring: true, questionTime: 20 },
    phase: { name: 'lobby', night: 1 },
  };
  DEFAULT_ROSTER.forEach(([name, group, age], i) => {
    patch[`players/${slug(name)}`] = { name, group, age: age || null, order: i, color: PALETTE[i % PALETTE.length], status: 'alive', role: 'faithful' };
  });
  await store.update(patch);
}

export async function resetGame(keepRoster = true) {
  const s = store.state;
  const patch = {
    phase: { name: 'lobby', night: 1 }, challenge: null, roundtable: null, nightAction: null, breakfast: null,
    endgame: null, finale: null, winner: null, chronicle: null, turret: null, ghostGuesses: null, recruitOffer: null,
  };
  if (keepRoster) {
    players(s).forEach((p) => {
      patch[`players/${p.id}`] = { name: p.name, group: p.group, age: p.age || null, order: p.order, color: p.color, status: 'alive', role: 'faithful' };
    });
  } else {
    patch.players = null; patch.meta = null;
  }
  await store.update(patch);
  if (!keepRoster) await seedIfEmpty();
}

export async function addPlayer(name, group, age) {
  const s = store.state;
  name = name.trim();
  if (!name) return;
  let id = slug(name);
  while (s.players && s.players[id]) id += '-2';
  const n = players(s).length;
  await store.update({ [`players/${id}`]: { name, group, age: age || null, order: n, color: PALETTE[n % PALETTE.length], status: 'alive', role: 'faithful' } });
}
export const removePlayer = (id) => store.update({ [`players/${id}`]: null });
export const renamePlayer = (id, name) => name.trim() && store.update({ [`players/${id}/name`]: name.trim() });
export const updateSettings = (obj) => store.update(Object.fromEntries(Object.entries(obj).map(([k, v]) => [`settings/${k}`, v])));

// ── Roles ────────────────────────────────────────────────────
export async function chooseTraitors(manualIds) {
  const s = store.state;
  const ps = players(s);
  const count = Math.max(1, Math.min(s.settings?.traitorCount || 3, ps.length - 2));
  let chosen;
  if (manualIds && manualIds.length) chosen = manualIds;
  else {
    const mix = s.settings?.traitorMix || 'mixed';
    const adults = shuffle(ps.filter((p) => p.group === 'adult'));
    const kids = shuffle(ps.filter((p) => p.group === 'kid'));
    if (mix === 'adults') chosen = adults.slice(0, count).map((p) => p.id);
    else if (mix === 'mixed' && count >= 2 && adults.length && kids.length) {
      chosen = [adults[0].id, kids[0].id];
      chosen.push(...shuffle([...adults.slice(1), ...kids.slice(1)]).slice(0, count - 2).map((p) => p.id));
    } else chosen = shuffle(ps).slice(0, count).map((p) => p.id);
  }
  const patch = { 'phase/name': 'reveal', 'phase/night': 1, 'settings/startTraitors': chosen.length };
  ps.forEach((p) => {
    patch[`players/${p.id}/role`] = chosen.includes(p.id) ? 'traitor' : 'faithful';
    patch[`players/${p.id}/status`] = 'alive';
    patch[`players/${p.id}/seen`] = null;
  });
  chron(patch, `Clodia has chosen the Traitors. There are ${chosen.length} among you.`, 'dark', s);
  await store.update(patch);
}
export const markSeen = (pid) => store.update({ [`players/${pid}/seen`]: true });

// ── Shield challenge ────────────────────────────────────────
export function quizQuestions(s, quizId) {
  const q = s.quizzes && s.quizzes[quizId];
  return q ? arr(q.questions) : [];
}

export async function startChallenge(quizId) {
  const s = store.state;
  const patch = {
    'phase/name': 'challenge',
    challenge: { night: night(s), quizId: quizId || null, state: quizId ? 'intro' : 'manual', idx: -1 },
  };
  const title = quizId ? s.quizzes[quizId].title : 'a special challenge';
  chron(patch, `Night ${night(s)}: the shield challenge begins — ${title}.`, 'info', s);
  await store.update(patch);
}

export async function nextQuestion() {
  const s = store.state;
  const c = s.challenge;
  const qs = quizQuestions(s, c.quizId);
  const idx = (c.idx ?? -1) + 1;
  if (idx >= qs.length) return showResults();
  const dur = Number(qs[idx].time) || s.settings?.questionTime || 20;
  await store.update({ 'challenge/idx': idx, 'challenge/state': 'question', 'challenge/startedAt': store.now(), 'challenge/duration': dur });
}

export function eligible(s, p, q) {
  if (!s.settings?.levelScoring || !q) return true;
  const lvl = (q.level || 'all').toLowerCase();
  if (lvl === 'kid' || lvl === 'kids' || lvl === 'junior') return p.group === 'kid';
  if (lvl === 'adult' || lvl === 'adults' || lvl === 'senior') return p.group === 'adult';
  return true;
}

export function pointsFor(s, idx) {
  const c = s.challenge;
  const q = quizQuestions(s, c.quizId)[idx];
  const answers = (c.answers && c.answers[idx]) || {};
  const out = {};
  const dur = (c.duration || 20) * 1000;
  for (const [pid, a] of Object.entries(answers)) {
    const p = player(s, pid);
    if (!p || !eligible(s, p, q)) continue;
    if (Number(a.c) === Number(q.answer)) {
      const el = Math.max(0, Math.min(dur, a.t - c.startedAt));
      out[pid] = Math.round(500 + 500 * (1 - el / dur));
    } else out[pid] = 0;
  }
  return out;
}

export async function revealAnswer() {
  const s = store.state;
  const c = s.challenge;
  const pts = pointsFor(s, c.idx);
  const patch = { 'challenge/state': 'reveal', [`challenge/last`]: pts };
  for (const [pid, v] of Object.entries(pts)) patch[`challenge/scores/${pid}`] = ((c.scores && c.scores[pid]) || 0) + v;
  await store.update(patch);
}

export function leaderboard(s) {
  const sc = (s.challenge && s.challenge.scores) || {};
  return players(s)
    .map((p) => ({ ...p, score: sc[p.id] || 0 }))
    .sort((a, b) => b.score - a.score);
}

export async function showResults() {
  const s = store.state;
  const lb = leaderboard(s).filter((p) => p.status === 'alive' && p.score > 0);
  const mode = s.settings?.shieldMode || 'adultkid';
  let winners = [];
  if (mode === 'adultkid') {
    const a = lb.find((p) => p.group === 'adult');
    const k = lb.find((p) => p.group === 'kid');
    winners = [a, k].filter(Boolean);
  } else winners = lb.slice(0, { top1: 1, top2: 2, top3: 3 }[mode] || 2);
  const patch = { 'challenge/state': 'results', 'challenge/shields': Object.fromEntries(winners.map((p) => [p.id, true])) };
  winners.forEach((p) => { patch[`players/${p.id}/shieldNight`] = night(s); });
  // Bank challenge points for the overall/ghost leaderboard
  for (const p of leaderboard(s)) if (p.score) patch[`players/${p.id}/totalPts`] = (s.players[p.id].totalPts || 0) + p.score;
  chron(patch, winners.length ? `${winners.length} shield${winners.length > 1 ? 's were' : ' was'} won tonight.${s.settings?.secretShields ? ' Only the winners know who holds them.' : ' Won by ' + winners.map((w) => w.name).join(' & ') + '.'}` : 'No shields were won tonight.', 'shield', s);
  await store.update(patch);
}

export async function awardShield(pid, on = true) {
  const s = store.state;
  const patch = { [`players/${pid}/shieldNight`]: on ? night(s) : null, [`challenge/shields/${pid}`]: on ? true : null };
  await store.update(patch);
}

export async function finishManualChallenge() {
  const s = store.state;
  const n = Object.keys((s.challenge && s.challenge.shields) || {}).length;
  const patch = { 'challenge/state': 'results' };
  chron(patch, n ? `${n} shield${n > 1 ? 's were' : ' was'} won tonight.` : 'No shields were won tonight.', 'shield', s);
  await store.update(patch);
}

export async function submitAnswer(pid, choice) {
  const s = store.state;
  const c = s.challenge;
  if (!c || c.state !== 'question') return;
  if (c.answers && c.answers[c.idx] && c.answers[c.idx][pid]) return;
  await store.update({ [`challenge/answers/${c.idx}/${pid}`]: { c: choice, t: store.now() } });
}

// ── Round table ──────────────────────────────────────────────
export async function openRoundTable(candidates, endgame) {
  const s = store.state;
  const prev = s.roundtable;
  const round = candidates ? (prev?.round || 1) + 1 : 1;
  const patch = {
    'phase/name': 'roundtable',
    roundtable: {
      night: night(s), round, state: 'open',
      candidates: candidates ? Object.fromEntries(candidates.map((id) => [id, true])) : null,
      endgame: endgame || (candidates ? prev?.endgame || null : null),
    },
  };
  if (!candidates) chron(patch, `Night ${night(s)}: the Round Table is in session.`, 'info', s);
  await store.update(patch);
}

export function canBeVotedFor(s, voterId) {
  const rt = s.roundtable;
  const cands = rt && rt.candidates ? Object.keys(rt.candidates) : null;
  return alive(s).filter((p) => p.id !== voterId && (!cands || cands.includes(p.id)));
}

export async function castVote(pid, target) {
  const s = store.state;
  if (s.roundtable?.state !== 'open') return;
  await store.update({ [`roundtable/votes/${pid}`]: target });
}

export async function closeVoting() {
  const s = store.state;
  const votes = s.roundtable.votes || {};
  const order = shuffle(Object.keys(votes).filter((v) => player(s, v)?.status === 'alive'));
  await store.update({ 'roundtable/state': 'revealing', 'roundtable/order': Object.fromEntries(order.map((v, i) => [i, v])), 'roundtable/revealIdx': 0 });
}

export function tally(s, upto) {
  const rt = s.roundtable;
  const order = arr(rt.order);
  const votes = rt.votes || {};
  const t = {};
  order.slice(0, upto ?? order.length).forEach((v) => { const x = votes[v]; if (x) t[x] = (t[x] || 0) + 1; });
  return t;
}

export async function nextVoteReveal() {
  const s = store.state;
  const rt = s.roundtable;
  const order = arr(rt.order);
  const idx = (rt.revealIdx || 0) + 1;
  if (idx <= order.length) return store.update({ 'roundtable/revealIdx': idx });
  // All shown — decide
  const t = tally(s);
  const max = Math.max(0, ...Object.values(t));
  const top = Object.keys(t).filter((k) => t[k] === max);
  if (top.length === 1) return banish(top[0]);
  if (!top.length) return store.update({ 'roundtable/state': 'tie', 'roundtable/tied': Object.fromEntries(canBeVotedFor(s, null).map((p) => [p.id, true])) });
  return store.update({ 'roundtable/state': 'tie', 'roundtable/tied': Object.fromEntries(top.map((id) => [id, true])) });
}

export const revote = () => openRoundTable(Object.keys(store.state.roundtable.tied || {}));
export const clodiaDecides = () => banish(pick(Object.keys(store.state.roundtable.tied || {})));

export async function banish(pid) {
  const s = store.state;
  const p = player(s, pid);
  const patch = {
    'roundtable/state': 'result', 'roundtable/banished': pid,
    [`players/${pid}/status`]: 'banished', [`players/${pid}/outNight`]: night(s),
  };
  await store.update(patch);
}

export async function revealBanishedRole() {
  const s = store.state;
  const pid = s.roundtable.banished;
  const p = player(s, pid);
  const patch = { 'roundtable/state': 'role' };
  chron(patch, `${p.name} was banished from the castle. They were ${isTraitor(p) ? 'a TRAITOR' : 'a Faithful'}.`, isTraitor(p) ? 'traitor' : 'faithful', s);
  const w = winnerFor({}, s);
  if (w) patch['roundtable/winnerPending'] = w;
  await store.update(patch);
}

export async function afterRoundTable() {
  const s = store.state;
  const w = winnerFor({}, s);
  if (w) { const patch = {}; finishPatch(patch, w, s); return store.update(patch); }
  if (s.roundtable?.endgame) return startEndgame();
  return startNight();
}

// ── Night ────────────────────────────────────────────────────
export function canRecruit(s) {
  const start = s.settings?.startTraitors || s.settings?.traitorCount || 3;
  return traitorsAlive(s).length > 0 && traitorsAlive(s).length < start && faithfulAlive(s).length > 2;
}

export async function startNight() {
  const s = store.state;
  const patch = { 'phase/name': 'night', nightAction: { night: night(s) } };
  chron(patch, `Night ${night(s)} falls. The Traitors gather in the turret.`, 'dark', s);
  await store.update(patch);
}

export function nightTargets(s, type) {
  return faithfulAlive(s).filter((p) => (type === 'recruit' ? true : !hasShield(s, p)));
}

export async function traitorPick(tid, target, method, type = 'murder') {
  await store.update({ [`nightAction/picks/${tid}`]: { target, method: method || null, type } });
}

export function nightConsensus(s) {
  const picks = (s.nightAction && s.nightAction.picks) || {};
  const ts = traitorsAlive(s);
  const live = ts.map((t) => picks[t.id]).filter(Boolean);
  const agreed = live.length === ts.length && live.every((p) => p.target === live[0].target && p.type === live[0].type);
  return { picks, ts, live, agreed };
}

export async function resolveDawn() {
  const s = store.state;
  const { live, agreed } = nightConsensus(s);
  let choice = agreed ? live[0] : live.length ? pick(live) : null;
  if (choice) {
    const valid = nightTargets(s, choice.type).some((p) => p.id === choice.target);
    if (!valid) choice = null;
  }
  if (!choice) {
    const pool = nightTargets(s, 'murder');
    choice = pool.length ? { target: pick(pool).id, method: null, type: 'murder' } : null;
  }
  const patch = { 'phase/name': 'breakfast' };
  if (!choice) {
    patch.breakfast = { night: night(s), state: 'waiting', type: 'none' };
  } else if (choice.type === 'recruit' && canRecruit(s)) {
    patch.breakfast = { night: night(s), state: 'waiting', type: 'recruit' };
    patch.recruitOffer = { to: choice.target, status: 'pending', night: night(s) };
  } else {
    const method = choice.method || pick(METHODS);
    patch.breakfast = { night: night(s), state: 'waiting', type: 'murder', victim: choice.target, method };
  }
  await store.update(patch);
}

export async function revealBreakfast() {
  const s = store.state;
  const b = s.breakfast;
  const patch = { 'breakfast/state': 'revealed' };
  if (b.type === 'murder') {
    const p = player(s, b.victim);
    patch[`players/${b.victim}/status`] = 'murdered';
    patch[`players/${b.victim}/outNight`] = night(s);
    patch[`players/${b.victim}/outLine`] = b.method;
    chron(patch, `${p.name} was murdered in the night — ${b.method.charAt(0).toLowerCase() + b.method.slice(1)}.`, 'murder', s);
    const w = winnerFor({ [b.victim]: 'murdered' }, s);
    if (w) patch['breakfast/winnerPending'] = w;
  } else if (b.type === 'recruit') {
    chron(patch, 'Nobody was murdered last night… but the Traitors were busy. Someone received a letter.', 'dark', s);
  } else chron(patch, 'Everyone survived the night. The Traitors held back.', 'info', s);
  await store.update(patch);
}

export async function respondRecruit(pid, accept) {
  const s = store.state;
  const patch = { 'recruitOffer/status': accept ? 'accepted' : 'declined' };
  if (accept) {
    patch[`players/${pid}/role`] = 'traitor';
    patch[`players/${pid}/recruitedNight`] = night(s);
    patch[`turret/${store.pushKey()}`] = { from: 'clodia', text: `${player(s, pid).name} has accepted the offer and joined the Traitors.`, t: store.now() };
  } else {
    patch[`turret/${store.pushKey()}`] = { from: 'clodia', text: `Your recruit refused the offer. They remain Faithful.`, t: store.now() };
  }
  await store.update(patch);
}

export async function nextDay() {
  const s = store.state;
  const w = winnerFor({}, s);
  if (w) { const patch = {}; finishPatch(patch, w, s); return store.update(patch); }
  const n = night(s) + 1;
  await store.update({
    'phase/name': 'challenge', 'phase/night': n,
    challenge: { night: n, state: 'setup', idx: -1 }, roundtable: null, nightAction: null, breakfast: null,
  });
}

// ── Endgame ──────────────────────────────────────────────────
export async function startEndgame() {
  const s = store.state;
  const patch = { 'phase/name': 'endgame', endgame: { state: 'open' } };
  chron(patch, 'The endgame. Do you trust the people beside you?', 'dark', s);
  await store.update(patch);
}
export const endgameVote = (pid, choice) => store.update({ [`endgame/votes/${pid}`]: choice });

export async function resolveEndgame() {
  const s = store.state;
  const votes = s.endgame?.votes || {};
  const live = alive(s);
  const allEnd = live.every((p) => votes[p.id] === 'end');
  if (allEnd) {
    const order = shuffle(live.map((p) => p.id));
    await store.update({ 'phase/name': 'finale', finale: { order: Object.fromEntries(order.map((v, i) => [i, v])), revealIdx: 0 } });
  } else {
    await store.update({ 'endgame/state': 'banish' });
    await openRoundTable(null, true);
  }
}

export async function finaleNext() {
  const s = store.state;
  const order = arr(s.finale.order);
  const idx = (s.finale.revealIdx || 0) + 1;
  if (idx <= order.length) return store.update({ 'finale/revealIdx': idx });
  const patch = {};
  finishPatch(patch, traitorsAlive(s).length ? 'traitors' : 'faithful', s);
  await store.update(patch);
}

// ── Turret, ghosts, quizzes, host tools ─────────────────────
export const turretSay = (pid, text) => text.trim() && store.update({ [`turret/${store.pushKey()}`]: { from: pid, text: text.trim().slice(0, 400), t: store.now() } });
export const ghostGuess = (pid, ids) => store.update({ [`ghostGuesses/${pid}`]: Object.fromEntries(ids.map((i) => [i, true])) });

export async function saveQuiz(quiz) {
  const id = store.pushKey();
  const questions = Object.fromEntries(quiz.questions.map((q, i) => [i, q]));
  await store.update({ [`quizzes/${id}`]: { title: quiz.title, questions, uploadedAt: store.now(), used: null } });
  return id;
}
export const deleteQuiz = (id) => store.update({ [`quizzes/${id}`]: null });

export async function revivePlayer(pid) {
  await store.update({ [`players/${pid}/status`]: 'alive', [`players/${pid}/outNight`]: null, [`players/${pid}/outLine`]: null });
}
export const setPhase = (name) => store.update({ 'phase/name': name });
