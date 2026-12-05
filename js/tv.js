// Big-screen view — for the TV. Cinematic, readable from across the room.
import { store } from './store.js';
import * as G from './game.js';
import { esc, avatar, crest, LETTERS, patchHTML } from './ui.js';
import { optionList } from './quiz.js';
import { CONFIG } from './config.js';
import { sfx, unlockAudio, setSound, soundOn } from './sound.js';
import { runControls, handleHost, hostUnlocked, joinURL } from './host.js';

export function mountTV(root) {
  const ui = { started: false, drawer: false, sceneKey: '', sceneAt: 0, stageKey: '', manual: false, manualSel: [], showShields: false };
  document.body.classList.add('is-tv');

  root.innerHTML = `
    <div class="tv">
      <div class="tv-bg"><div class="fog f1"></div><div class="fog f2"></div><div class="vignette"></div></div>
      <header class="tv-top" id="tvTop"></header>
      <main class="tv-stage" id="tvStage"></main>
      <footer class="tv-ticker" id="tvTicker"></footer>
      <button class="tv-fab" id="tvFab" title="Host controls (H)">${iconSliders}</button>
      <aside class="tv-drawer" id="tvDrawer"></aside>
      <div class="tv-start" id="tvStart">
        ${crest(110)}
        <p class="eyebrow">${esc(CONFIG.houseName)} presents</p>
        <h1 class="title-hero">The Traitors</h1>
        <button class="btn btn-lg" id="tvEnter">Enter the castle</button>
        <p class="fine">Turns on sound · press F for full screen · H for host controls</p>
      </div>
    </div>`;
  const $ = (id) => root.querySelector('#' + id);

  $('tvEnter').addEventListener('click', () => {
    unlockAudio(); ui.started = true; $('tvStart').classList.add('gone'); sfx.stinger();
    document.documentElement.requestFullscreen?.().catch(() => {});
  });
  $('tvFab').addEventListener('click', () => { ui.drawer = !ui.drawer; render(); });

  window.addEventListener('keydown', (e) => {
    if (e.target.matches('input,textarea,select')) return;
    if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
    if (e.key === 'h' || e.key === 'H') { ui.drawer = !ui.drawer; render(); }
    if (e.key === 'm' || e.key === 'M') { setSound(!soundOn); }
    if ((e.key === ' ' || e.key === 'Enter' || e.key === 'PageDown' || e.key === 'ArrowRight') && hostUnlocked(store.state)) {
      const b = $('tvDrawer').querySelector('.actions .btn-lg:not([disabled])');
      if (b) { e.preventDefault(); b.click(); }
    }
  });

  $('tvDrawer').addEventListener('click', async (e) => {
    const el = e.target.closest('[data-host]');
    if (el && !el.disabled) await handleHost(el, ui, render);
    if (e.target.closest('[data-close]')) { ui.drawer = false; render(); }
  });

  // ── Scene management ──
  let timers = [];
  function sceneKeyOf(s) {
    const c = s.challenge || {}, rt = s.roundtable || {}, b = s.breakfast || {}, f = s.finale || {};
    return [G.phaseName(s), G.night(s), c.state, c.idx, rt.state, rt.round, rt.revealIdx, b.state, f.revealIdx, s.endgame?.state].join('|');
  }
  const elapsed = () => performance.now() - ui.sceneAt;

  let prevKey = '';
  function onState(s) {
    const key = sceneKeyOf(s);
    if (key !== ui.sceneKey) {
      const prev = ui.sceneKey;
      ui.sceneKey = key; ui.sceneAt = performance.now();
      timers.forEach(clearTimeout);
      timers = [900, 1800, 2700, 3600, 4600, 5600, 7000].map((ms) => setTimeout(render, ms));
      if (prev) playSceneSound(s);
    }
    render();
  }

  function playSceneSound(s) {
    const ph = G.phaseName(s);
    const c = s.challenge || {}, rt = s.roundtable || {}, b = s.breakfast || {};
    if (ph === 'reveal') sfx.stinger();
    else if (ph === 'challenge') {
      if (c.state === 'question') sfx.chime();
      else if (c.state === 'reveal') sfx.vote();
      else if (c.state === 'results') sfx.shield();
      else if (c.state === 'intro') sfx.stinger();
    } else if (ph === 'roundtable') {
      if (rt.state === 'open') sfx.stinger();
      else if (rt.state === 'revealing' && rt.revealIdx > 0) sfx.vote();
      else if (rt.state === 'tie') sfx.stinger();
      else if (rt.state === 'result') sfx.stinger();
      else if (rt.state === 'role') { sfx.drumroll(2.4); setTimeout(() => (G.isTraitor(G.player(store.state, rt.banished)) ? sfx.traitor() : sfx.faithful()), 2500); }
    } else if (ph === 'night') { sfx.stinger(); sfx.wind(8); }
    else if (ph === 'breakfast' && b.state === 'revealed') { sfx.drumroll(4.2); }
    else if (ph === 'breakfast') sfx.chime();
    else if (ph === 'endgame') sfx.stinger();
    else if (ph === 'finale' && s.finale?.revealIdx > 0) {
      const p = G.player(s, G.arr(s.finale.order)[s.finale.revealIdx - 1]);
      sfx.drumroll(2.2); setTimeout(() => (G.isTraitor(p) ? sfx.traitor() : sfx.faithful()), 2300);
    } else if (ph === 'finished') { sfx.drumroll(1.6); setTimeout(() => (s.winner === 'traitors' ? sfx.traitor() : sfx.faithful()), 1700); }
  }

  function render() {
    const s = store.state;
    const ph = G.phaseName(s);
    document.body.dataset.phase = ph;
    patchHTML($('tvTop'), topBar(s));
    const { html, step } = stage(s);
    const stageKey = `${ui.sceneKey}#${step || 0}`;
    const st = $('tvStage');
    if (stageKey !== ui.stageKey) {
      ui.stageKey = stageKey;
      st.classList.remove('enter'); void st.offsetWidth; st.classList.add('enter');
      clearTimeout(st._t); st._t = setTimeout(() => st.classList.remove('enter'), 2600);
    }
    patchHTML(st, html);
    patchHTML($('tvTicker'), ticker(s));
    const showFab = hostUnlocked(s);
    $('tvFab').style.display = showFab ? '' : 'none';
    $('tvDrawer').classList.toggle('open', ui.drawer && showFab);
    if (ui.drawer && showFab) patchHTML($('tvDrawer'), `<button class="drawer-x" data-close>✕</button>${runControls(s, ui)}<p class="fine">Space / → = main button · H hides</p>`);
    syncCountdown();
  }

  function topBar(s) {
    const ph = G.phaseName(s);
    const label = { lobby: 'The Gathering', reveal: 'The Selection', challenge: 'Shield Challenge', roundtable: 'The Round Table', night: 'Night Falls', breakfast: 'Breakfast', endgame: 'The Endgame', finale: 'The Final Reveal', finished: 'The End' }[ph];
    return `<div class="brand">${crest(44)}<div><b>The Traitors</b><small>${esc(CONFIG.houseName)}</small></div></div>
      <div class="phase-label">${ph === 'lobby' ? '' : `<span>Night ${G.night(s)}</span>`}<b>${label}</b></div>
      <div class="castle-count"><b>${G.alive(s).length}</b><small>remain</small></div>`;
  }

  function ticker(s) {
    const items = Object.values(s.chronicle || {}).sort((a, b) => b.t - a.t).slice(0, 1);
    return items.length ? `<span class="tk-label">Chronicle</span><p>${esc(items[0].text)}</p>` : `<span class="tk-label">Join</span><p>${esc(joinURL())}</p>`;
  }

  // ── Stages ──
  function stage(s) {
    const ph = G.phaseName(s);
    if (ph !== 'breakfast') stopSpin();
    switch (ph) {
      case 'lobby': return { html: lobby(s) };
      case 'reveal': return { html: reveal(s) };
      case 'challenge': return challenge(s);
      case 'roundtable': return roundtable(s);
      case 'night': return { html: nightScene(s) };
      case 'breakfast': return breakfast(s);
      case 'endgame': return { html: endgame(s) };
      case 'finale': return finale(s);
      case 'finished': return { html: finished(s) };
    }
    return { html: '' };
  }

  const portrait = (p, extra = '', sub = '') => `<div class="portrait ${p.status !== 'alive' ? 'out' : ''} ${extra}" data-pid="${p.id}">${avatar(p, 'xl')}<b>${esc(p.name)}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;

  function lobby(s) {
    const ps = G.players(s);
    return `<div class="scene lobby-scene">
      <div class="lobby-hero">
        ${crest(120)}
        <p class="eyebrow a1">${esc(CONFIG.houseName)} presents</p>
        <h1 class="title-hero a2">The Traitors</h1>
        <p class="tagline a3">${ps.length} players. A handful of Traitors. One week to find them.</p>
      </div>
      <div class="lobby-join a4"><div class="qr" id="qr">${qrSVG(joinURL())}</div><div><p class="eyebrow">Join on your phone</p><code>${esc(joinURL().replace(/^https?:\/\//, ''))}</code><p class="muted">Tap your name. No password needed.</p></div></div>
      <div class="portrait-strip a5">${ps.map((p) => portrait(p)).join('')}</div></div>`;
  }

  function reveal(s) {
    const ps = G.players(s);
    const seen = ps.filter((p) => p.seen).length;
    const n = s.settings?.startTraitors || 3;
    return `<div class="scene center-scene">
      <p class="eyebrow a1">Clodia has made her choice</p>
      <h1 class="title-xl a2">There are <em>${n}</em> Traitors among you</h1>
      <p class="tagline a3">Open the link, tap your name, and hold to discover your fate. Tell no one.</p>
      <div class="seen-grid a4">${ps.map((p) => `<div class="seen ${p.seen ? 'on' : ''}">${avatar(p, 'md')}<span>${esc(p.name)}</span></div>`).join('')}</div>
      <p class="muted a5">${seen} of ${ps.length} have seen their role</p></div>`;
  }

  function challenge(s) {
    const c = s.challenge || {};
    const quiz = c.quizId && s.quizzes?.[c.quizId];
    const qs = G.quizQuestions(s, c.quizId);
    if (c.state === 'setup') return { html: `<div class="scene center-scene">${shieldSVG(140)}<p class="eyebrow a1">Night ${G.night(s)}</p><h1 class="title-xl a2">The Shield Challenge</h1><p class="tagline a3">Win a shield and you cannot be murdered tonight.</p></div>` };
    if (c.state === 'manual') {
      const n = Object.keys(c.shields || {}).length;
      return { html: `<div class="scene center-scene">${shieldSVG(140)}<p class="eyebrow a1">Night ${G.night(s)} · Shield Challenge</p><h1 class="title-xl a2">Tonight's challenge is in the room</h1><p class="tagline a3">${n ? `${n} shield${n > 1 ? 's' : ''} awarded so far` : 'Play well. Shields await.'}</p></div>` };
    }
    if (c.state === 'intro') return { html: `<div class="scene center-scene">${shieldSVG(140)}<p class="eyebrow a1">Night ${G.night(s)} · Shield Challenge</p><h1 class="title-xl a2">${esc(quiz?.title || 'The Quiz')}</h1><p class="tagline a3">${qs.length} questions · answer on your phone · speed matters</p>
      <div class="rule-row a4"><div><b>${{ adultkid: '1 + 1', top1: '1', top2: '2', top3: '3' }[s.settings?.shieldMode || 'adultkid']}</b><small>${s.settings?.shieldMode === 'adultkid' || !s.settings?.shieldMode ? 'shields: best adult & best young player' : 'shields to win'}</small></div><div><b>${s.settings?.questionTime || 20}s</b><small>per question</small></div><div><b>1000</b><small>points for an instant answer</small></div></div></div>` };
    const q = qs[c.idx];
    if ((c.state === 'question' || c.state === 'reveal') && q) {
      const opts = optionList(q);
      const answers = (c.answers && c.answers[c.idx]) || {};
      const elig = G.players(s).filter((p) => G.eligible(s, p, q));
      const counts = opts.map((_, i) => Object.values(answers).filter((a) => Number(a.c) === i).length);
      const total = Math.max(1, Object.keys(answers).length);
      const isReveal = c.state === 'reveal';
      const end = c.startedAt + (c.duration || 20) * 1000;
      let fastest = '';
      if (isReveal && c.last) {
        const best = Object.entries(c.last).sort((a, b) => b[1] - a[1])[0];
        if (best && best[1] > 0) fastest = `<div class="fastest a3">${avatar(G.player(s, best[0]), 'sm')}<span>Fastest correct answer: <b>${esc(G.player(s, best[0])?.name)}</b> · +${best[1]}</span></div>`;
      }
      return {
        html: `<div class="scene quiz-scene ${isReveal ? 'is-reveal' : ''}">
          <div class="quiz-meta a1"><span class="pill">Question ${c.idx + 1} of ${qs.length}</span>${q.category ? `<span class="pill ghost">${esc(q.category)}</span>` : ''}${q.level !== 'all' ? `<span class="pill pill-${q.level}">${q.level === 'kid' ? 'Young players only' : 'Adults only'}</span>` : ''}</div>
          <h1 class="quiz-q a2">${esc(q.q)}</h1>
          <div class="quiz-opts a3">${opts.map((o, i) => `<div class="qopt opt-${i} ${isReveal ? (i === q.answer ? 'right' : 'wrong') : ''}"><b>${LETTERS[i]}</b><span>${esc(o)}</span>${isReveal ? `<em>${counts[i]}</em><i style="--w:${(counts[i] / total) * 100}%"></i>` : ''}</div>`).join('')}</div>
          ${isReveal ? fastest : `<div class="quiz-foot a4"><div class="ring" data-end="${end}" data-dur="${(c.duration || 20) * 1000}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="track"/><circle cx="60" cy="60" r="52" class="bar" id="ringBar"/></svg><b id="ringNum"></b></div>
            <div class="answered"><p><b>${Object.keys(answers).length}</b> / ${elig.length} answered</p><div class="answered-faces">${elig.map((p) => `<span class="${answers[p.id] ? 'on' : ''}">${avatar(p, 'xs')}</span>`).join('')}</div></div></div>`}
        </div>`,
      };
    }
    if (c.state === 'results') {
      const lb = G.leaderboard(s).filter((p) => p.score > 0).slice(0, 10);
      const shields = Object.keys(c.shields || {});
      const secret = s.settings?.secretShields !== false;
      return {
        html: secret ? `<div class="scene center-scene">${shieldSVG(150, 'a1')}<p class="eyebrow a2">Challenge complete</p><h1 class="title-xl a2">${shields.length ? `${shields.length} shield${shields.length > 1 ? 's have' : ' has'} been won` : 'No shields tonight'}</h1>
            <p class="tagline a3">The winners have been told in secret on their phones. Keep it to yourself… or reveal it at the Round Table.</p>
            <p class="muted a4">Everyone can see their own score and placing on their phone.</p></div>` : `<div class="scene results-scene">
          <div class="results-left"><p class="eyebrow a1">Challenge complete</p><h1 class="title-xl a2">${shields.length ? `${shields.length} shield${shields.length > 1 ? 's' : ''} won` : 'No shields tonight'}</h1>
            ${shieldSVG(130, 'a3')}
            <p class="tagline a4">${secret ? 'The winners have been told on their phones. Will they reveal themselves?' : shields.map((id) => esc(G.player(s, id)?.name)).join(' & ')}</p></div>
          <ol class="leaderboard a3">${lb.map((p, i) => `<li style="--i:${i}"><span class="rank">${i + 1}</span>${avatar(p, 'sm')}<b>${esc(p.name)}</b>${p.status !== 'alive' ? '<small>ghost</small>' : ''}<em>${p.score}</em></li>`).join('') || '<li class="muted">No points scored</li>'}</ol></div>`,
      };
    }
    return { html: '' };
  }

  function tableRing(s, opts = {}) {
    const live = G.alive(s);
    const votes = s.roundtable?.votes || {};
    const n = live.length;
    return `<div class="table-ring">
      <div class="table-top"><div class="table-inner">${crest(70)}<p>${opts.center || ''}</p></div></div>
      ${seatPositions(n).map(([x, y], i) => {
        const p = live[i];
        return `<div class="seat ${votes[p.id] && opts.showVoted ? 'voted' : ''}" style="left:${x}%;top:${y}%;--d:${i * 40}ms">${avatar(p, 'lg')}<b>${esc(p.name)}</b>`+'</div>';
      }).join('')}</div>`;
  }

  function roundtable(s) {
    const rt = s.roundtable || {};
    const live = G.alive(s);
    if (rt.state === 'open') {
      const n = live.filter((p) => rt.votes?.[p.id]).length;
      const cands = rt.candidates ? Object.keys(rt.candidates).map((id) => G.player(s, id)) : null;
      return {
        html: `<div class="scene rt-scene">
          <div class="rt-head a1"><p class="eyebrow">${rt.round > 1 ? 'The revote' : `Night ${G.night(s)}`}</p><h1 class="title-xl">${cands ? 'Choose between ' + cands.map((p) => esc(p.name)).join(' & ') : 'Who will be banished?'}</h1></div>
          <div class="a2">${tableRing(s, { showVoted: true, center: `<b>${n}</b> of ${live.length} votes cast` })}</div></div>`,
      };
    }
    if (rt.state === 'revealing') {
      const order = G.arr(rt.order);
      const i = rt.revealIdx || 0;
      const t = G.tally(s, i);
      const sorted = Object.entries(t).sort((a, b) => b[1] - a[1]);
      const max = Math.max(1, ...Object.values(t));
      const voter = i > 0 ? G.player(s, order[i - 1]) : null;
      const target = voter ? G.player(s, rt.votes[voter.id]) : null;
      return {
        step: i,
        html: `<div class="scene vote-scene">
          <div class="vote-card ${voter ? 'a2' : ''}">${voter ? `
            <div class="vc-voter">${avatar(voter, 'xl')}<b>${esc(voter.name)}</b></div>
            <p class="vc-says">votes to banish</p>
            <h1 class="vc-target">${esc(target?.name || '—')}</h1>` : `<p class="eyebrow">The votes are in</p><h1 class="title-xl">Let the reveal begin</h1><p class="tagline">${order.length} votes · one at a time</p>`}
            <p class="vc-progress">${i} of ${order.length} revealed</p></div>
          <div class="tally">${sorted.map(([id, v]) => { const p = G.player(s, id); return `<div class="tally-row ${target && target.id === id ? 'hit' : ''}">${avatar(p, 'sm')}<b>${esc(p?.name)}</b><div class="tbar"><i style="width:${(v / max) * 100}%"></i></div><em>${v}</em></div>`; }).join('') || '<p class="muted">No votes revealed yet</p>'}</div></div>`,
      };
    }
    if (rt.state === 'tie') {
      const tied = Object.keys(rt.tied || {}).map((id) => G.player(s, id));
      return { html: `<div class="scene center-scene"><p class="eyebrow a1">Deadlock</p><h1 class="title-xl a2">It's a tie</h1><div class="portrait-row a3">${tied.map((p) => portrait(p)).join('')}</div><p class="tagline a4">The castle must decide again.</p></div>` };
    }
    if (rt.state === 'result') {
      const b = G.player(s, rt.banished);
      const votes = G.tally(s)[rt.banished] || 0;
      return { html: `<div class="scene center-scene banish-scene"><p class="eyebrow a1">${votes ? `With ${votes} vote${votes > 1 ? 's' : ''}` : 'Clodia has decided'}</p><div class="a2">${avatar({ ...b, status: 'alive' }, 'hero')}</div><h1 class="title-xl a3">${esc(b?.name)}</h1><p class="tagline a4">You have been banished from the castle.<br>Please reveal to everyone… who you really are.</p></div>` };
    }
    if (rt.state === 'role') {
      const b = G.player(s, rt.banished);
      const t = G.isTraitor(b);
      const done = elapsed() > 2500;
      return {
        step: done ? 1 : 0,
        html: done
          ? `<div class="scene center-scene role-scene ${t ? 'is-traitor' : 'is-faithful'}"><div class="a1">${avatar({ ...b, status: 'alive' }, 'hero')}</div><p class="eyebrow a2">${esc(b.name)} was</p><h1 class="role-hero a3">${t ? 'A Traitor' : 'Faithful'}</h1><p class="tagline a4">${t ? 'The Faithful have found one of them.' : 'An innocent has left the castle. The Traitors are still among you.'}</p>${rt.winnerPending ? `<p class="win-hint a5">${rt.winnerPending === 'faithful' ? 'That was the last Traitor…' : 'The Traitors now outnumber the Faithful…'}</p>` : ''}</div>`
          : `<div class="scene center-scene suspense"><div class="a1">${avatar({ ...b, status: 'alive' }, 'hero')}</div><h1 class="title-xl a2">${esc(b.name)}</h1><p class="tagline pulse">is…</p></div>`,
      };
    }
    return { html: '' };
  }

  function nightScene(s) {
    const live = G.alive(s);
    return `<div class="scene center-scene night-scene"><div class="moon a1"></div><p class="eyebrow a2">Night ${G.night(s)}</p><h1 class="title-xl a3">The Traitors are in the turret</h1><p class="tagline a4">Faithful, sleep well… if you can.</p>
      <div class="portrait-strip dim a5">${live.map((p) => portrait(p)).join('')}</div></div>`;
  }

  function breakfast(s) {
    const b = s.breakfast || {};
    const live = G.players(s).filter((p) => p.status === 'alive' || (b.victim === p.id));
    if (b.state !== 'revealed') {
      return { html: `<div class="scene center-scene"><p class="eyebrow a1">Morning · Night ${G.night(s)}</p><h1 class="title-xl a2">Breakfast is served</h1><p class="tagline a3">The Faithful gather. Who made it through the night?</p><div class="portrait-strip a4">${live.map((p) => portrait({ ...p, status: 'alive' })).join('')}</div></div>` };
    }
    const done = elapsed() > 4300;
    if (!done) {
      startSpin();
      return { step: 0, html: `<div class="scene center-scene"><p class="eyebrow a1">Breakfast</p><h1 class="title-xl a2">Someone is missing…</h1><div class="portrait-strip spin a3" id="spinStrip">${live.map((p) => portrait({ ...p, status: 'alive' })).join('')}</div></div>` };
    }
    stopSpin();
    if (b.type === 'murder') {
      const v = G.player(s, b.victim);
      return { step: 1, html: `<div class="scene center-scene murder-scene"><p class="eyebrow a1">Last night, the Traitors murdered</p><div class="a2">${avatar({ ...v, status: 'alive' }, 'hero')}</div><h1 class="title-xl a3">${esc(v?.name)}</h1><p class="method a4">${esc(b.method)}</p>${b.winnerPending ? `<p class="win-hint a5">The Traitors now outnumber the Faithful…</p>` : ''}</div>` };
    }
    if (b.type === 'recruit') return { step: 1, html: `<div class="scene center-scene"><div class="letter a1">${iconLetter}</div><p class="eyebrow a2">Breakfast</p><h1 class="title-xl a3">Nobody was murdered</h1><p class="tagline a4">…but the Traitors were busy. Someone at this table has received a letter.</p></div>` };
    return { step: 1, html: `<div class="scene center-scene"><p class="eyebrow a1">Breakfast</p><h1 class="title-xl a2">Everyone survived</h1><p class="tagline a3">The Traitors stayed their hand. For now.</p></div>` };
  }

  let spinT = null;
  function startSpin() {
    if (spinT) return;
    let i = 0, delay = 90;
    const step = () => {
      const kids = root.querySelectorAll('#spinStrip .portrait');
      if (!kids.length) { spinT = setTimeout(step, 50); return; }
      kids.forEach((k) => k.classList.remove('lit'));
      kids[i % kids.length].classList.add('lit');
      i++; delay = Math.min(delay * 1.06, 380);
      spinT = setTimeout(step, delay);
    };
    step();
  }
  function stopSpin() { clearTimeout(spinT); spinT = null; }

  function endgame(s) {
    const live = G.alive(s);
    const votes = s.endgame?.votes || {};
    const n = live.filter((p) => votes[p.id]).length;
    return `<div class="scene center-scene"><p class="eyebrow a1">The Endgame</p><h1 class="title-xl a2">Do you trust everyone left?</h1>
      <p class="tagline a3">Vote on your phone. If everyone votes to end, all roles are revealed. One vote to banish… and we go again.</p>
      <div class="portrait-row a4">${live.map((p) => portrait(p, votes[p.id] ? 'voted' : '')).join('')}</div><p class="muted a5">${n} of ${live.length} have voted</p></div>`;
  }

  function finale(s) {
    const order = G.arr(s.finale?.order).map((id) => G.player(s, id));
    const i = s.finale?.revealIdx || 0;
    const cur = i > 0 ? order[i - 1] : null;
    const settled = elapsed() > 2300;
    const cards = order.map((p, k) => {
      const shown = k < i - 1 || (k === i - 1 && settled);
      return `<div class="finale-card ${shown ? (G.isTraitor(p) ? 'traitor' : 'faithful') : ''} ${k === i - 1 ? 'current' : ''}">${avatar(p, 'xl')}<b>${esc(p.name)}</b><em>${shown ? (G.isTraitor(p) ? 'Traitor' : 'Faithful') : '?'}</em></div>`;
    }).join('');
    return { step: i, html: `<div class="scene center-scene"><p class="eyebrow a1">The Final Reveal</p><h1 class="title-xl a2">${cur ? (settled ? `${esc(cur.name)} is ${G.isTraitor(cur) ? 'a Traitor' : 'Faithful'}` : `${esc(cur.name)} is…`) : 'The truth, at last'}</h1><div class="finale-row a3">${cards}</div></div>` };
  }

  function finished(s) {
    const w = s.winner;
    const winners = G.players(s).filter((p) => (w === 'traitors' ? G.isTraitor(p) : !G.isTraitor(p)) && p.status === 'alive');
    const traitors = G.players(s).filter(G.isTraitor);
    const guesses = s.ghostGuesses || {};
    const ghostScores = Object.entries(guesses).map(([pid, g]) => ({ p: G.player(s, pid), n: Object.keys(g).filter((id) => G.isTraitor(G.player(s, id))).length })).filter((x) => x.p && x.n).sort((a, b) => b.n - a.n).slice(0, 3);
    const champ = [...G.players(s)].sort((a, b) => (b.totalPts || 0) - (a.totalPts || 0))[0];
    return `<div class="scene center-scene finished-scene ${w === 'traitors' ? 'is-traitor' : 'is-faithful'}">
      ${crest(120)}<h1 class="role-hero a1">${w === 'traitors' ? 'The Traitors win' : 'The Faithful win'}</h1>
      <div class="portrait-row a2">${winners.map((p) => portrait(p, 'winner')).join('')}</div>
      <div class="awards a3">
        <div><small>The Traitors were</small><p>${traitors.map((p) => esc(p.name)).join(' · ')}</p></div>
        ${champ && champ.totalPts ? `<div><small>Quiz champion</small><p>${esc(champ.name)} · ${champ.totalPts} pts</p></div>` : ''}
        ${ghostScores.length ? `<div><small>Sharpest ghost</small><p>${ghostScores.map((g) => `${esc(g.p.name)} (${g.n})`).join(' · ')}</p></div>` : ''}
      </div></div>`;
  }

  function syncCountdown() {
    const ring = root.querySelector('.ring[data-end]');
    if (!ring) return;
    const bar = ring.querySelector('.bar');
    const C = 2 * Math.PI * 52;
    bar.style.strokeDasharray = C;
    const tickFn = () => {
      if (!root.contains(ring)) return;
      const end = Number(ring.dataset.end), dur = Number(ring.dataset.dur);
      const left = Math.max(0, end - store.now());
      bar.style.strokeDashoffset = C * (1 - left / dur);
      const sec = Math.ceil(left / 1000);
      const num = ring.querySelector('b');
      if (num.textContent !== String(sec)) { num.textContent = sec; if (sec <= 5 && sec > 0) sfx.tick(); }
      ring.classList.toggle('low', sec <= 5);
      if (left > 0) requestAnimationFrame(tickFn);
    };
    if (!ring._running) { ring._running = true; requestAnimationFrame(tickFn); }
  }

  store.subscribe(onState);
}

// ── Art ──
// Evenly spaced seats around an ellipse (equal arc length, so the ends don't bunch up)
function seatPositions(n, ratio = 2.1, rx = 46, ry = 42) {
  const steps = 720, pts = [], len = [0];
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * Math.PI * 2 - Math.PI / 2;
    pts.push([Math.cos(a), Math.sin(a)]);
    if (k) { const dx = (pts[k][0] - pts[k - 1][0]) * rx * ratio, dy = (pts[k][1] - pts[k - 1][1]) * ry; len.push(len[k - 1] + Math.hypot(dx, dy)); }
  }
  const total = len[steps], out = [];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const target = (i / n) * total;
    while (len[k] < target) k++;
    out.push([50 + pts[k][0] * rx, 50 + pts[k][1] * ry]);
  }
  return out;
}

function shieldSVG(size = 120, cls = '') {
  return `<svg class="shield-art ${cls}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3a8"/><stop offset=".5" stop-color="#c9a45c"/><stop offset="1" stop-color="#7a5a24"/></linearGradient></defs>
  <path d="M50 6 L86 18 V46 C86 70 70 86 50 94 C30 86 14 70 14 46 V18 Z" fill="rgba(201,164,92,.08)" stroke="url(#sg)" stroke-width="3"/>
  <path d="M50 16 L76 25 V46 C76 64 65 76 50 83 C35 76 24 64 24 46 V25 Z" fill="none" stroke="url(#sg)" stroke-width="1" opacity=".6"/>
  <path d="M38 50 L47 59 L64 40" fill="none" stroke="url(#sg)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const iconSliders = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>`;
const iconLetter = `<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="#c9a45c" stroke-width="1" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="1"/><path d="M3 7l9 6 9-6"/><circle cx="12" cy="13" r="2.2" fill="#8e1b1b" stroke="none"/></svg>`;

// QR code via the qrcode-generator library (loaded in index.html). Falls back gracefully.
function qrSVG(text) {
  try {
    if (!window.qrcode) return '';
    const qr = window.qrcode(0, 'M');
    qr.addData(text); qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
    return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#f4ead6"/><path d="${d}" fill="#14100c"/></svg>`;
  } catch { return ''; }
}
