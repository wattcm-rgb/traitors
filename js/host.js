// Host console — for Oleg. Runs the game without ever showing secret roles.
import { store } from './store.js';
import * as G from './game.js';
import { esc, avatar, patchHTML, crest, divider, toast, confirmBox, LETTERS } from './ui.js';
import { importQuiz, optionList } from './quiz.js';
import { CONFIG } from './config.js';
import { SAMPLE_QUIZZES } from './samples.js';

const HOST_KEY = 'traitors:host';

const STEPS = [['lobby', 'Lobby'], ['reveal', 'Roles'], ['challenge', 'Challenge'], ['roundtable', 'Round Table'], ['night', 'Night'], ['breakfast', 'Breakfast']];

export function hostUnlocked(s) {
  const pin = s.settings && s.settings.hostPin;
  return !pin || localStorage.getItem(HOST_KEY) === String(pin);
}

// ── Shared run-game controls (also used in the TV drawer) ───
export function runControls(s, ui) {
  const ph = G.phaseName(s);
  const n = G.night(s);
  const stepIdx = STEPS.findIndex(([k]) => k === ph);
  const stepper = `<ol class="stepper">${STEPS.map(([k, l], i) => `<li class="${i < stepIdx ? 'done' : i === stepIdx ? 'on' : ''}">${l}</li>`).join('')}</ol>`;
  const head = `<div class="run-head"><div><p class="eyebrow">${ph === 'lobby' ? 'Setup' : ph === 'finished' ? 'Game over' : `Night ${n}`}</p><h2>${phaseTitle(s)}</h2></div><span class="pill">${G.alive(s).length} in castle</span></div>${['endgame', 'finale', 'finished'].includes(ph) ? '' : stepper}`;
  return `<div class="run">${head}${phaseControls(s, ui)}</div>`;
}

function phaseTitle(s) {
  const ph = G.phaseName(s);
  const c = s.challenge || {};
  return {
    lobby: 'Assemble the players', reveal: 'Roles revealed', challenge: c.state === 'setup' ? 'Choose the shield challenge' : 'Shield challenge',
    roundtable: 'The Round Table', night: 'The Traitors are deciding', breakfast: 'Breakfast', endgame: 'The Endgame', finale: 'The Final Reveal', finished: s.winner === 'faithful' ? 'The Faithful win' : 'The Traitors win',
  }[ph] || ph;
}

const btn = (act, label, cls = '', extra = '') => `<button class="btn ${cls}" data-host="${act}" ${extra}>${label}</button>`;

function phaseControls(s, ui) {
  const ph = G.phaseName(s);
  const ps = G.players(s);
  switch (ph) {
    case 'lobby': {
      const st = s.settings || {};
      const manual = ui.manual;
      return `<p class="muted">${ps.length} players · ${st.traitorCount || 3} Traitors · ${{ mixed: 'at least one adult and one young player', any: 'anyone', adults: 'adults only' }[st.traitorMix || 'mixed']}. Change this in Settings.</p>
        <div class="actions">${btn('clodia', `${iconSpark} Let Clodia choose the Traitors`, 'btn-lg')}${btn('manualToggle', manual ? 'Cancel' : 'I’ll choose them myself', 'btn-ghost')}</div>
        <p class="fine">Clodia picks in secret — nobody, including you, will know who the Traitors are.</p>
        ${manual ? `<div class="card inset"><p class="warn">You will know who the Traitors are. Tick ${st.traitorCount || 3}:</p><div class="chip-grid">${ps.map((p) => `<button class="chip-btn ${ui.manualSel?.includes(p.id) ? 'on' : ''}" data-host="manualPick" data-id="${p.id}">${avatar(p, 'xs')} ${esc(p.name)}</button>`).join('')}</div>${btn('manualGo', 'Confirm Traitors', 'btn-danger', ui.manualSel?.length ? '' : 'disabled')}</div>` : ''}`;
    }
    case 'reveal': {
      const seen = ps.filter((p) => p.seen).length;
      return `<p class="muted">Everyone opens the link on their phone, taps their name and holds to reveal their role.</p>
        <div class="progress"><div style="width:${(seen / ps.length) * 100}%"></div></div><p class="fine">${seen} of ${ps.length} have seen their role</p>
        <div class="tick-grid">${ps.map((p) => `<span class="${p.seen ? 'ok' : ''}">${avatar(p, 'xs')}${esc(p.name)}</span>`).join('')}</div>
        <div class="actions">${btn('toChallenge', 'Begin Night 1 →', 'btn-lg')}</div>`;
    }
    case 'challenge': return challengeControls(s, ui);
    case 'roundtable': return roundTableControls(s);
    case 'night': {
      const { ts, live, agreed } = G.nightConsensus(s);
      return `<p class="muted">The Traitors are choosing on their phones. You will not see who.</p>
        <div class="stat-row"><div><b>${live.length}/${ts.length}</b><small>Traitors locked in</small></div><div><b class="${agreed ? 'ok' : ''}">${agreed ? 'Agreed' : 'Not yet'}</b><small>consensus</small></div></div>
        <div class="actions">${btn('dawn', 'Dawn breaks → resolve the night', 'btn-lg', '')}</div>
        <p class="fine">If they haven't agreed by dawn, Clodia picks from their choices.</p>`;
    }
    case 'breakfast': {
      const b = s.breakfast || {};
      if (b.state !== 'revealed') return `<p class="muted">Gather everyone for breakfast with the big screen on.</p><div class="actions">${btn('breakfast', 'Reveal who didn’t make it', 'btn-lg btn-danger')}</div>`;
      const v = G.player(s, b.victim);
      const offer = s.recruitOffer;
      const done = b.winnerPending;
      return `<p class="muted">${b.type === 'murder' && v ? `${esc(v.name)} was murdered.` : b.type === 'recruit' ? `A recruitment letter was sent. ${offer?.status === 'pending' ? 'Waiting for a reply…' : 'They have replied.'}` : 'No one died.'}</p>
        <div class="actions">${done ? btn('nextDay', 'Declare the winner', 'btn-lg') : btn('nextDay', `Begin Night ${G.night(s) + 1} →`, 'btn-lg')}${done ? '' : btn('endgame', 'Go to the Endgame', 'btn-ghost')}</div>`;
    }
    case 'endgame': {
      const live = G.alive(s);
      const votes = s.endgame?.votes || {};
      const n = Object.keys(votes).filter((k) => live.some((p) => p.id === k)).length;
      return `<p class="muted">The remaining players vote on their phones: end the game, or banish again.</p>
        <div class="tick-grid">${live.map((p) => `<span class="${votes[p.id] ? 'ok' : ''}">${avatar(p, 'xs')}${esc(p.name)}</span>`).join('')}</div>
        <div class="actions">${btn('egResolve', `Reveal the decision (${n}/${live.length})`, 'btn-lg', n === live.length ? '' : '')}</div>`;
    }
    case 'finale': {
      const order = G.arr(s.finale?.order);
      const i = s.finale?.revealIdx || 0;
      return `<div class="actions">${btn('finaleNext', i < order.length ? `Reveal player ${i + 1} of ${order.length}` : 'Declare the winners', 'btn-lg')}</div>`;
    }
    case 'finished':
      return `<p class="muted">What a week. Play again with the same players?</p><div class="actions">${btn('reset', 'Start a new game', 'btn-lg')}</div>`;
  }
  return '';
}

function challengeControls(s, ui) {
  const c = s.challenge || {};
  const quizzes = Object.entries(s.quizzes || {}).sort((a, b) => (a[1].uploadedAt || 0) - (b[1].uploadedAt || 0));
  if (c.state === 'setup') {
    return `${quizzes.length ? `<div class="quiz-pick">${quizzes.map(([id, q]) => `<button class="quiz-opt" data-host="startQuiz" data-id="${id}"><b>${esc(q.title)}</b><small>${G.arr(q.questions).length} questions${q.usedNight ? ` · used night ${q.usedNight}` : ''}</small><span>Start →</span></button>`).join('')}</div>` : '<p class="muted">No quizzes uploaded yet. Add one in the Quizzes tab — or run a challenge in the room.</p>'}
      <div class="actions">${btn('startManual', 'Run a non-quiz challenge', 'btn-ghost')}${btn('skipChallenge', 'Skip to Round Table', 'btn-ghost')}</div>`;
  }
  if (c.state === 'manual') {
    const alive = G.alive(s);
    const shields = c.shields || {};
    return `<p class="muted">Play your activity in the room, then tap the winners to award shields.</p>
      <div class="chip-grid">${alive.map((p) => `<button class="chip-btn ${shields[p.id] ? 'on' : ''}" data-host="toggleShield" data-id="${p.id}">${avatar(p, 'xs')} ${esc(p.name)}</button>`).join('')}</div>
      <div class="actions">${btn('manualDone', 'Shields awarded', 'btn-lg')}</div>`;
  }
  const qs = G.quizQuestions(s, c.quizId);
  const q = qs[c.idx];
  if (c.state === 'intro') return `<p class="muted">${qs.length} questions ready. The title card is on the big screen.</p><div class="actions">${btn('nextQ', 'Show question 1 →', 'btn-lg')}</div>`;
  if (c.state === 'question' && q) {
    const answered = Object.keys((c.answers && c.answers[c.idx]) || {}).length;
    const elig = G.players(s).filter((p) => G.eligible(s, p, q)).length;
    return `<div class="q-mini"><span class="pill">Q${c.idx + 1}/${qs.length}</span><span class="countdown" data-countdown="${c.startedAt + (c.duration || 20) * 1000}"></span><p>${esc(q.q)}</p></div>
      <div class="progress"><div style="width:${(answered / Math.max(1, elig)) * 100}%"></div></div><p class="fine">${answered} of ${elig} answered</p>
      <div class="actions">${btn('reveal', 'Reveal the answer', 'btn-lg')}</div>`;
  }
  if (c.state === 'reveal' && q) {
    const last = c.idx >= qs.length - 1;
    return `<div class="q-mini"><span class="pill">Q${c.idx + 1}/${qs.length}</span><p>${esc(q.q)}</p><p class="ok">${LETTERS[q.answer]} · ${esc(optionList(q)[q.answer])}</p></div>
      <div class="actions">${btn(last ? 'results' : 'nextQ', last ? 'Show final results' : `Question ${c.idx + 2} →`, 'btn-lg')}</div>`;
  }
  if (c.state === 'results') {
    const n = Object.keys(c.shields || {}).length;
    return `<p class="muted">${n} shield${n === 1 ? '' : 's'} awarded${s.settings?.secretShields ? ' in secret' : ''}.</p>
      ${ui.showShields ? `<div class="chip-grid">${Object.keys(c.shields || {}).map((id) => `<span class="chip">${avatar(G.player(s, id), 'xs')} ${esc(G.player(s, id)?.name)}</span>`).join('')}</div>` : `<button class="link" data-host="showShields">Show me who (spoiler)</button>`}
      <div class="actions">${btn('toRT', 'Go to the Round Table →', 'btn-lg')}</div>`;
  }
  return '';
}

function roundTableControls(s) {
  const rt = s.roundtable || {};
  const live = G.alive(s);
  if (rt.state === 'open') {
    const votes = rt.votes || {};
    const n = live.filter((p) => votes[p.id]).length;
    return `<p class="muted">${rt.round > 1 ? 'Revote between the tied players. ' : ''}Players vote on their phones. Debate first!</p>
      <div class="progress"><div style="width:${(n / Math.max(1, live.length)) * 100}%"></div></div><p class="fine">${n} of ${live.length} have voted</p>
      <div class="tick-grid">${live.map((p) => `<span class="${votes[p.id] ? 'ok' : ''}">${avatar(p, 'xs')}${esc(p.name)}</span>`).join('')}</div>
      <div class="actions">${btn('closeVotes', 'Close voting & reveal', 'btn-lg', n ? '' : 'disabled')}</div>`;
  }
  if (rt.state === 'revealing') {
    const order = G.arr(rt.order);
    const i = rt.revealIdx || 0;
    return `<p class="muted">Reveal each vote one at a time on the big screen. Let them squirm.</p>
      <div class="actions">${btn('nextVote', i < order.length ? `Reveal vote ${i + 1} of ${order.length}` : 'Count the votes', 'btn-lg')}</div>`;
  }
  if (rt.state === 'tie') {
    const tied = Object.keys(rt.tied || {}).map((id) => G.player(s, id)?.name).join(', ');
    return `<p class="muted">It's a tie between ${esc(tied)}.</p><div class="actions">${btn('revote', 'Revote between them', 'btn-lg')}${btn('clodiaTie', 'Let Clodia decide', 'btn-ghost')}</div>`;
  }
  if (rt.state === 'result') {
    const b = G.player(s, rt.banished);
    return `<p class="muted"><b>${esc(b?.name)}</b> has been banished. Let them say a few words…</p><div class="actions">${btn('revealRole', 'Reveal their role', 'btn-lg btn-danger')}</div>`;
  }
  if (rt.state === 'role') {
    if (rt.winnerPending) return `<div class="actions">${btn('afterRT', 'Declare the winner', 'btn-lg')}</div>`;
    return `<div class="actions">${btn('afterRT', rt.endgame ? 'Back to the Endgame vote' : 'Night falls →', 'btn-lg')}${rt.endgame ? '' : btn('endgame', 'Go to the Endgame', 'btn-ghost')}</div>`;
  }
  return '';
}

export async function handleHost(el, ui, rerender) {
  const a = el.dataset.host;
  const s = store.state;
  switch (a) {
    case 'clodia':
      if (await confirmBox('Clodia will secretly choose the Traitors and the game begins. Ready?', 'Choose the Traitors')) { await G.chooseTraitors(); toast('The Traitors have been chosen'); }
      break;
    case 'manualToggle': ui.manual = !ui.manual; ui.manualSel = []; rerender(); break;
    case 'manualPick': { const id = el.dataset.id; ui.manualSel = ui.manualSel?.includes(id) ? ui.manualSel.filter((x) => x !== id) : [...(ui.manualSel || []), id]; rerender(); break; }
    case 'manualGo': if (await confirmBox(`Make ${ui.manualSel.length} Traitors?`, 'Confirm')) { await G.chooseTraitors(ui.manualSel); ui.manual = false; } break;
    case 'toChallenge': await store.update({ 'phase/name': 'challenge', challenge: { night: G.night(s), state: 'setup', idx: -1 } }); break;
    case 'startQuiz': await G.startChallenge(el.dataset.id); await store.update({ [`quizzes/${el.dataset.id}/usedNight`]: G.night(s) }); break;
    case 'startManual': await G.startChallenge(null); break;
    case 'skipChallenge': await G.openRoundTable(); break;
    case 'toggleShield': await G.awardShield(el.dataset.id, !(s.challenge?.shields || {})[el.dataset.id]); break;
    case 'manualDone': await G.finishManualChallenge(); break;
    case 'nextQ': await G.nextQuestion(); break;
    case 'reveal': await G.revealAnswer(); break;
    case 'results': await G.showResults(); break;
    case 'showShields': ui.showShields = true; rerender(); break;
    case 'toRT': ui.showShields = false; await G.openRoundTable(); break;
    case 'closeVotes': await G.closeVoting(); break;
    case 'nextVote': await G.nextVoteReveal(); break;
    case 'revote': await G.revote(); break;
    case 'clodiaTie': await G.clodiaDecides(); break;
    case 'revealRole': await G.revealBanishedRole(); break;
    case 'afterRT': await G.afterRoundTable(); break;
    case 'endgame': if (await confirmBox('Move to the Endgame? Remaining players will vote to end the game or banish again.', 'Begin Endgame')) await G.startEndgame(); break;
    case 'dawn': await G.resolveDawn(); break;
    case 'breakfast': await G.revealBreakfast(); break;
    case 'nextDay': await G.nextDay(); break;
    case 'egResolve': await G.resolveEndgame(); break;
    case 'finaleNext': await G.finaleNext(); break;
    case 'reset': if (await confirmBox('Start a brand new game? Roles, votes and the chronicle will be wiped. Players and quizzes are kept.', 'New game')) await G.resetGame(true); break;
    default: return false;
  }
  return true;
}

// ── Full host page ───────────────────────────────────────────
export function mountHost(root) {
  const ui = { tab: 'run', manual: false, manualSel: [], showShields: false, pinTry: '', preview: null, rolesShown: false };

  function render() {
    const s = store.state;
    if (!hostUnlocked(s)) return patchHTML(root, pinView());
    const tabs = [['run', 'Run the game'], ['players', 'Players'], ['quizzes', 'Quizzes'], ['settings', 'Settings'], ['tools', 'Tools']];
    const body = { run: () => runControls(s, ui), players: () => playersTab(s, ui), quizzes: () => quizzesTab(s, ui), settings: () => settingsTab(s), tools: () => toolsTab(s, ui) }[ui.tab]();
    patchHTML(root, `
      <div class="host">
        <header class="host-top">${crest(36)}<div><p class="eyebrow">${esc(CONFIG.houseName)}</p><h1>Host Console</h1></div>
          <a class="btn btn-ghost btn-sm" href="#/tv" target="_blank">${iconTv} Big screen</a></header>
        <nav class="host-tabs">${tabs.map(([k, l]) => `<button class="${ui.tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</nav>
        <div class="host-grid">
          <main class="card host-main">${body}</main>
          <aside class="host-side">${sideRoster(s)}${sideChronicle(s)}</aside>
        </div>
        ${store.mode === 'local' ? '<p class="fine center demo-note">Demo mode — this game lives only in this browser. Add Firebase in <code>js/config.js</code> to play across phones.</p>' : ''}
      </div>`);
  }

  function pinView() {
    return `<div class="pin-gate card">${crest(56)}<h2>Host access</h2><p class="muted">Enter the host PIN.</p><form data-form="pin"><input id="pin" inputmode="numeric" autocomplete="off" placeholder="PIN"><button class="btn btn-block">Enter</button></form></div>`;
  }

  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-tab]');
    if (t && root.contains(t) && t.closest('.host-tabs')) { ui.tab = t.dataset.tab; render(); return; }
    const el = e.target.closest('[data-host]');
    if (el && !el.disabled) { if (await handleHost(el, ui, render)) return; }
    const x = e.target.closest('[data-x]');
    if (!x || x.disabled) return;
    const s = store.state;
    switch (x.dataset.x) {
      case 'addPlayer': {
        const name = root.querySelector('#newName').value;
        const group = root.querySelector('#newGroup').value;
        if (name.trim()) { await G.addPlayer(name, group); root.querySelector('#newName').value = ''; }
        break;
      }
      case 'removePlayer': if (await confirmBox(`Remove ${G.player(s, x.dataset.id)?.name}?`, 'Remove')) await G.removePlayer(x.dataset.id); break;
      case 'renamePlayer': { const n = prompt('New name', G.player(s, x.dataset.id)?.name); if (n) await G.renamePlayer(x.dataset.id, n); break; }
      case 'toggleGroup': { const p = G.player(s, x.dataset.id); await store.update({ [`players/${p.id}/group`]: p.group === 'kid' ? 'adult' : 'kid' }); break; }
      case 'revive': if (await confirmBox(`Bring ${G.player(s, x.dataset.id)?.name} back into the game? Use this to fix mistakes.`, 'Revive')) await G.revivePlayer(x.dataset.id); break;
      case 'deleteQuiz': if (await confirmBox('Delete this quiz?', 'Delete')) await G.deleteQuiz(x.dataset.id); break;
      case 'previewQuiz': ui.preview = ui.preview === x.dataset.id ? null : x.dataset.id; render(); break;
      case 'sample': {
        const q = SAMPLE_QUIZZES[Number(x.dataset.i)];
        await G.saveQuiz(q); toast(`Added “${q.title}”`, 'ok'); break;
      }
      case 'template': downloadTemplate(); break;
      case 'export': {
        const blob = new Blob([JSON.stringify(store.state, null, 2)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `traitors-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
        break;
      }
      case 'hardReset': if (await confirmBox('Wipe EVERYTHING, including the player list and quizzes, and go back to the default roster?', 'Wipe all')) { await store.update({ quizzes: null }); await G.resetGame(false); } break;
      case 'showRoles': if (!ui.rolesShown && !(await confirmBox('This reveals every secret role on this screen. Only for fixing problems — are you sure?', 'Show roles'))) break; ui.rolesShown = !ui.rolesShown; render(); break;
      case 'copyLink': navigator.clipboard?.writeText(joinURL()); toast('Link copied', 'ok'); break;
    }
  });

  root.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.id === 'quizFile') return handleFiles(el.files);
    const k = el.dataset.setting;
    if (!k) return;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (['traitorCount', 'questionTime'].includes(k)) v = Number(v);
    if (k === 'hostPin') { v = String(v).trim() || null; if (v) localStorage.setItem(HOST_KEY, v); }
    await G.updateSettings({ [k]: v });
    toast('Saved', 'ok');
  });

  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (e.target.dataset.form === 'pin') {
      const v = root.querySelector('#pin').value.trim();
      if (String(store.state.settings?.hostPin) === v) { localStorage.setItem(HOST_KEY, v); render(); } else toast('Wrong PIN', 'danger');
    }
    if (e.target.dataset.form === 'add') root.querySelector('[data-x="addPlayer"]').click();
  });

  // Drag & drop quiz files
  root.addEventListener('dragover', (e) => { if (e.target.closest('.drop')) { e.preventDefault(); e.target.closest('.drop').classList.add('over'); } });
  root.addEventListener('dragleave', (e) => { e.target.closest?.('.drop')?.classList.remove('over'); });
  root.addEventListener('drop', (e) => { const d = e.target.closest('.drop'); if (d) { e.preventDefault(); d.classList.remove('over'); handleFiles(e.dataTransfer.files); } });

  async function handleFiles(files) {
    for (const f of files) {
      try {
        const text = await f.text();
        const quiz = importQuiz(text, f.name);
        await G.saveQuiz(quiz);
        toast(`Uploaded “${quiz.title}” · ${quiz.questions.length} questions`, 'ok');
      } catch (err) {
        toast(`${f.name}: ${err.message}`, 'danger');
      }
    }
    const inp = root.querySelector('#quizFile'); if (inp) inp.value = '';
  }

  const tick = setInterval(() => {
    root.querySelectorAll('[data-countdown]').forEach((n) => {
      const left = Math.max(0, Math.ceil((Number(n.dataset.countdown) - store.now()) / 1000));
      n.textContent = `${left}s`; n.classList.toggle('low', left <= 5);
    });
  }, 250);
  const unsub = store.subscribe(render);
  return () => { unsub(); clearInterval(tick); };

  // ── Tabs ──
  function playersTab(s, ui) {
    const ps = G.players(s);
    const lobby = G.phaseName(s) === 'lobby';
    const row = (p) => `<li class="p-row ${p.status !== 'alive' ? 'out' : ''}">${avatar(p, 'sm')}<div><b>${esc(p.name)}</b><small>${p.group === 'kid' ? `Young player${p.age ? ` · ${p.age}` : ''}` : 'Adult'} · ${p.status === 'alive' ? 'in the castle' : p.status}${ui.rolesShown ? ` · <span class="${G.isTraitor(p) ? 't' : 'f'}">${G.isTraitor(p) ? 'TRAITOR' : 'Faithful'}</span>` : ''}</small></div>
      <span class="row-actions">${lobby ? `<button class="icon-btn" data-x="renamePlayer" data-id="${p.id}" title="Rename">${iconEdit}</button><button class="icon-btn" data-x="toggleGroup" data-id="${p.id}" title="Switch adult/young">${p.group === 'kid' ? 'Y' : 'A'}</button><button class="icon-btn danger" data-x="removePlayer" data-id="${p.id}" title="Remove">✕</button>` : p.status !== 'alive' ? `<button class="btn btn-ghost btn-sm" data-x="revive" data-id="${p.id}">Revive</button>` : ''}</span></li>`;
    return `<div class="tab-head"><h2>Players</h2><p class="muted">${ps.length} players · ${ps.filter((p) => p.group === 'adult').length} adults · ${ps.filter((p) => p.group === 'kid').length} young players</p></div>
      ${lobby ? `<form class="add-row" data-form="add"><input id="newName" placeholder="Add a player" autocomplete="off"><select id="newGroup"><option value="adult">Adult</option><option value="kid">Young player</option></select><button type="button" class="btn" data-x="addPlayer">Add</button></form>` : '<p class="fine">The roster is locked once the game begins. You can revive players to fix mistakes.</p>'}
      ${divider('Adults')}<ul class="p-list">${ps.filter((p) => p.group === 'adult').map(row).join('')}</ul>
      ${divider('Young players')}<ul class="p-list">${ps.filter((p) => p.group === 'kid').map(row).join('')}</ul>`;
  }

  function quizzesTab(s, ui) {
    const qz = Object.entries(s.quizzes || {}).sort((a, b) => (a[1].uploadedAt || 0) - (b[1].uploadedAt || 0));
    return `<div class="tab-head"><h2>Quizzes</h2><p class="muted">Upload one quiz per night. Use a spreadsheet saved as CSV, or JSON.</p></div>
      <label class="drop"><input type="file" id="quizFile" accept=".csv,.json,.txt,text/csv,application/json" multiple hidden>
        ${iconUpload}<b>Drop quiz files here</b><span>or tap to choose · CSV or JSON</span></label>
      <div class="actions">${btn('', 'Download the CSV template', 'btn-ghost', 'data-x="template"')}</div>
      <p class="fine">Columns: <code>question, a, b, c, d, answer, level, category, time</code>. Answer is A–D. Level is <code>all</code>, <code>kid</code> or <code>adult</code>. Time is seconds (optional).</p>
      ${divider('Uploaded')}
      <ul class="quiz-list">${qz.map(([id, q]) => {
        const list = G.arr(q.questions);
        return `<li><div class="ql-head"><div><b>${esc(q.title)}</b><small>${list.length} questions · ${list.filter((x) => x.level === 'kid').length} young · ${list.filter((x) => x.level === 'adult').length} adult${q.usedNight ? ` · used night ${q.usedNight}` : ''}</small></div>
          <span class="row-actions"><button class="btn btn-ghost btn-sm" data-x="previewQuiz" data-id="${id}">${ui.preview === id ? 'Hide' : 'Preview'}</button><button class="icon-btn danger" data-x="deleteQuiz" data-id="${id}">✕</button></span></div>
          ${ui.preview === id ? `<ol class="ql-preview">${list.map((x) => `<li><p>${esc(x.q)} ${x.level !== 'all' ? `<span class="pill pill-${x.level}">${x.level}</span>` : ''}</p><small>${optionList(x).map((o, i) => `<span class="${i === x.answer ? 'ok' : ''}">${LETTERS[i]}. ${esc(o)}</span>`).join(' · ')}</small></li>`).join('')}</ol>` : ''}</li>`;
      }).join('') || '<li class="muted">No quizzes yet.</li>'}</ul>
      ${divider('Ready-made')}
      <div class="sample-row">${SAMPLE_QUIZZES.map((q, i) => `<button class="btn btn-ghost btn-sm" data-x="sample" data-i="${i}">+ ${esc(q.title)}</button>`).join('')}</div>`;
  }

  function settingsTab(s) {
    const st = s.settings || {};
    const locked = G.phaseName(s) !== 'lobby';
    const opt = (v, l, cur) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`;
    return `<div class="tab-head"><h2>Settings</h2><p class="muted">Changes save instantly.</p></div>
      <div class="form-grid">
        <label class="field"><span>Number of Traitors</span><select data-setting="traitorCount" ${locked ? 'disabled' : ''}>${[1, 2, 3, 4, 5].map((n) => opt(n, n, st.traitorCount || 3)).join('')}</select></label>
        <label class="field"><span>Who can be a Traitor</span><select data-setting="traitorMix" ${locked ? 'disabled' : ''}>${opt('mixed', 'Mixed — at least one adult & one young player', st.traitorMix)}${opt('any', 'Anyone', st.traitorMix)}${opt('adults', 'Adults only', st.traitorMix)}</select></label>
        <label class="field"><span>Shields per challenge</span><select data-setting="shieldMode">${Object.entries(G.SHIELD_MODES).map(([k, l]) => opt(k, l, st.shieldMode || 'adultkid')).join('')}</select></label>
        <label class="field"><span>Seconds per question</span><select data-setting="questionTime">${[10, 15, 20, 30, 45, 60].map((n) => opt(n, `${n} seconds`, st.questionTime || 20)).join('')}</select></label>
        <label class="toggle"><input type="checkbox" data-setting="secretShields" ${st.secretShields !== false ? 'checked' : ''}><span></span><div><b>Secret shields</b><small>Winners are told privately on their phone</small></div></label>
        <label class="toggle"><input type="checkbox" data-setting="levelScoring" ${st.levelScoring !== false ? 'checked' : ''}><span></span><div><b>Age-level questions</b><small>"kid" questions only score for young players, "adult" ones only for adults</small></div></label>
        <label class="field"><span>Host PIN (optional)</span><input data-setting="hostPin" id="hostPinField" inputmode="numeric" placeholder="None" value="${esc(st.hostPin || '')}"><small>Stops curious kids opening the host console.</small></label>
      </div>
      ${locked ? '<p class="fine">Traitor settings are locked once roles are chosen.</p>' : ''}`;
  }

  function toolsTab(s, ui) {
    return `<div class="tab-head"><h2>Tools</h2></div>
      <div class="tool-grid">
        <div class="card inset"><h3>Invite players</h3><p class="muted">Share this link in the WhatsApp group.</p><code class="url">${esc(joinURL())}</code><button class="btn btn-ghost btn-sm" data-x="copyLink">Copy link</button></div>
        <div class="card inset"><h3>Big screen</h3><p class="muted">Open on the laptop connected to the TV. Press F for full screen.</p><a class="btn btn-ghost btn-sm" href="#/tv" target="_blank">Open big screen</a></div>
        <div class="card inset"><h3>Backup</h3><p class="muted">Download the entire game state.</p><button class="btn btn-ghost btn-sm" data-x="export">Download backup</button></div>
        <div class="card inset danger-zone"><h3>Emergency</h3><p class="muted">Reveal roles in the Players tab to fix a problem, or reset.</p>
          <div class="row"><button class="btn btn-ghost btn-sm" data-x="showRoles">${ui.rolesShown ? 'Hide roles' : 'Show roles'}</button><button class="btn btn-ghost btn-sm" data-host="reset">New game</button><button class="btn btn-danger btn-sm" data-x="hardReset">Wipe everything</button></div></div>
      </div>
      <p class="fine">Connection: <b>${store.mode === 'firebase' ? 'Live (Firebase)' : 'Demo mode (this browser only)'}</b> · game code <code>${esc(CONFIG.gameCode)}</code></p>`;
  }
}

function sideRoster(s) {
  const ps = G.players(s);
  return `<section class="card side-card"><h3>The castle</h3><div class="side-grid">${ps.map((p) => `<div class="side-p ${p.status !== 'alive' ? 'out' : ''}" title="${esc(p.name)}">${avatar(p, 'sm')}<span>${esc(p.name)}</span></div>`).join('')}</div></section>`;
}
function sideChronicle(s) {
  const items = Object.values(s.chronicle || {}).sort((a, b) => b.t - a.t).slice(0, 8);
  return `<section class="card side-card"><h3>Chronicle</h3><ol class="chronicle compact">${items.map((c) => `<li class="ch-${c.kind}"><span class="ch-night">N${c.night}</span><p>${esc(c.text)}</p></li>`).join('') || '<li class="muted">Nothing yet.</li>'}</ol></section>`;
}

export function joinURL() { return location.href.split('#')[0]; }

function downloadTemplate() {
  const csv = `question,a,b,c,d,answer,level,category,time
"What is the capital of Scotland?",Glasgow,Edinburgh,Aberdeen,Dundee,B,all,Geography,
"How many legs does a spider have?",6,8,10,12,B,kid,Nature,
"In which year did the Berlin Wall fall?",1987,1989,1991,1993,B,adult,History,25
"True or false: a tomato is a fruit",True,False,,,A,all,Food,10
`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'traitors-quiz-template.csv';
  a.click();
}

const s2 = (d, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const iconTv = s2('<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8 21h8"/>', 16);
const iconSpark = s2('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>', 18);
const iconUpload = s2('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>', 34);
const iconEdit = s2('<path d="M4 20h4L19 9l-4-4L4 16z"/>', 15);
