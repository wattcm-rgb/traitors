// Phone view — every player, shared devices welcome.
import { store } from './store.js';
import * as G from './game.js';
import { esc, avatar, patchHTML, crest, divider, toast, LETTERS, timeAgo } from './ui.js';
import { optionList } from './quiz.js';
import { CONFIG } from './config.js';

const ME_KEY = 'traitors:me';
const RECENT_KEY = 'traitors:recent';

export function mountPlayer(root) {
  const ui = {
    me: localStorage.getItem(ME_KEY) || null,
    tab: 'now',
    held: false,
    voteSel: null,
    nightSel: null,
    nightMethod: '',
    nightType: 'murder',
    guessSel: null,
  };
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; } };
  const login = (id) => {
    ui.me = id; ui.tab = 'now'; ui.held = false; ui.voteSel = null; ui.nightSel = null;
    localStorage.setItem(ME_KEY, id);
    localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...recent().filter((x) => x !== id)].slice(0, 6)));
    render();
  };
  const logout = () => { ui.me = null; ui.held = false; localStorage.removeItem(ME_KEY); render(); window.scrollTo(0, 0); };

  // ── Rendering ──────────────────────────────────────────────
  function render() {
    const s = store.state;
    const me = ui.me && G.player(s, ui.me);
    if (!me) return patchHTML(root, loginView(s));
    patchHTML(root, shell(s, me));
  }

  function loginView(s) {
    const ps = G.players(s);
    const rec = recent().map((id) => G.player(s, id)).filter(Boolean);
    const tile = (p) => `<button class="login-tile ${p.status !== 'alive' ? 'is-ghost' : ''}" data-act="login" data-id="${p.id}">${avatar(p, 'lg')}<b>${esc(p.name)}</b>${p.status !== 'alive' ? '<small>Ghost</small>' : p.group === 'kid' && p.age ? `<small>${p.age}</small>` : ''}</button>`;
    return `
      <div class="login">
        <header class="login-head">
          ${crest(72)}
          <p class="eyebrow">${esc(CONFIG.houseName)}</p>
          <h1 class="title-xl">The Traitors</h1>
          <p class="lede">Who's holding the phone?</p>
        </header>
        ${rec.length ? `${divider('On this device')}<div class="login-grid recent">${rec.map(tile).join('')}</div>` : ''}
        ${divider('Adults')}
        <div class="login-grid">${ps.filter((p) => p.group === 'adult').map(tile).join('')}</div>
        ${divider('Young Players')}
        <div class="login-grid">${ps.filter((p) => p.group === 'kid').map(tile).join('')}</div>
        <p class="fine">No passwords. Sharing a phone? Tap <b>Pass</b> at the top to hand it on.</p>
        <p class="fine center links"><a href="#/host">Host console</a><span>·</span><a href="#/tv">Big screen</a></p>
      </div>`;
  }

  function shell(s, me) {
    const isT = G.isTraitor(me) && me.status === 'alive' && G.phaseName(s) !== 'lobby';
    const tabs = [['now', 'Tonight', iconMoon], ['me', 'My Role', iconMask], ['chronicle', 'Chronicle', iconScroll]];
    if (isT) tabs.push(['turret', 'Turret', iconTower]);
    if (ui.tab === 'turret' && !isT) ui.tab = 'now';
    const status = me.status === 'alive' ? (G.phaseName(s) === 'lobby' ? 'Awaiting the game' : `Night ${G.night(s)} · In the castle`) : me.status === 'banished' ? 'Banished · Ghost' : 'Murdered · Ghost';
    const body = { now: nowTab, me: meTab, chronicle: chronicleTab, turret: turretTab }[ui.tab](s, me);
    return `
      <div class="phone ${ui.tab === 'turret' ? 'is-turret' : ''}">
        <header class="phone-top">
          ${avatar(me, 'sm')}
          <div class="who"><b>${esc(me.name)}</b><small>${status}</small></div>
          <button class="btn btn-ghost btn-sm" data-act="logout" aria-label="Pass the phone">${iconSwap} Pass</button>
        </header>
        <main class="phone-body">${body}</main>
        <nav class="tabbar">${tabs.map(([k, label, ic]) => `<button class="${ui.tab === k ? 'on' : ''} ${k === 'turret' ? 'turret-tab' : ''}" data-act="tab" data-tab="${k}">${ic}<span>${label}</span></button>`).join('')}</nav>
      </div>`;
  }

  // ── Tonight tab ────────────────────────────────────────────
  function nowTab(s, me) {
    const ph = G.phaseName(s);
    const ghost = me.status !== 'alive';
    let html = '';
    if (ghost && !['finished', 'finale'].includes(ph)) html += ghostBanner(me);
    switch (ph) {
      case 'lobby': html += panel('The castle awaits', `Welcome, ${esc(me.name)}. When Clodia chooses the Traitors, your fate will be revealed here.`, iconCastle); break;
      case 'reveal': html += revealHold(s, me, true); break;
      case 'challenge': html += challengeView(s, me); break;
      case 'roundtable': html += roundTableView(s, me); break;
      case 'night': html += nightView(s, me); break;
      case 'breakfast': html += breakfastView(s, me); break;
      case 'endgame': html += endgameView(s, me); break;
      case 'finale': html += panel('The final reveal', 'Eyes on the big screen. The truth is coming out.', iconMask); break;
      case 'finished': html += finishedView(s, me); break;
    }
    if (ghost && !['finished', 'finale', 'lobby'].includes(ph)) html += ghostGuessCard(s, me);
    return html;
  }

  const panel = (title, text, icon = '', cls = '') => `<section class="card hero-card ${cls}">${icon ? `<div class="hero-icon">${icon}</div>` : ''}<h2>${title}</h2><p>${text}</p></section>`;

  function ghostBanner(me) {
    return `<div class="ghost-banner">${iconGhost}<div><b>You are a Ghost</b><small>${me.status === 'murdered' ? esc(me.outLine || 'Murdered in the night') : 'Banished at the Round Table'}. You can still play challenges and guess the Traitors.</small></div></div>`;
  }

  function revealHold(s, me, prompt) {
    const isT = G.isTraitor(me);
    const fellows = G.players(s).filter((p) => G.isTraitor(p) && p.id !== me.id);
    const content = ui.held
      ? `<div class="role-face ${isT ? 'traitor' : 'faithful'}">
           <p class="eyebrow">You are</p>
           <h2 class="role-name">${isT ? 'A Traitor' : 'Faithful'}</h2>
           <p>${isT ? 'Deceive the Faithful. Murder by night. Survive to the end.' : 'Find the Traitors. Banish them at the Round Table.'}</p>
           ${isT && fellows.length ? `<div class="fellows"><small>Your fellow Traitors</small><div>${fellows.map((p) => `<span class="chip">${avatar(p, 'xs')} ${esc(p.name)}${p.status !== 'alive' ? ' <i>(gone)</i>' : ''}</span>`).join('')}</div></div>` : ''}
           ${G.hasShield(s, me) ? `<p class="shield-note">${iconShield} You hold a shield tonight.</p>` : ''}
         </div>`
      : `<div class="role-back">${crest(64)}<p class="eyebrow">${prompt ? 'Your fate is sealed' : 'Your secret'}</p><h2>Press &amp; hold</h2><p>Make sure no one is looking over your shoulder.</p></div>`;
    return `<section class="role-card ${ui.held ? 'is-held' : ''}" data-hold="1">${content}<div class="hold-ring"></div></section>
      ${prompt && me.seen ? '<p class="fine center">Seen it? Tap <b>Pass</b> and hand the phone on.</p>' : ''}`;
  }

  function challengeView(s, me) {
    const c = s.challenge || {};
    const quiz = c.quizId && s.quizzes && s.quizzes[c.quizId];
    if (c.state === 'setup') return panel(`Night ${G.night(s)}`, 'The shield challenge is about to begin. Gather round the big screen.', iconShield);
    if (c.state === 'manual') {
      const won = c.shields && c.shields[me.id];
      return won ? shieldWon() : panel('Shield challenge', 'Tonight’s challenge is played in the room. Shields will be awarded by the host.', iconShield);
    }
    if (c.state === 'intro') return panel(esc(quiz?.title || 'Shield challenge'), `${G.quizQuestions(s, c.quizId).length} questions. Answer fast — speed earns points. ${me.status === 'alive' ? 'The best players win a shield.' : 'Ghosts play for glory.'}`, iconShield);
    const qs = G.quizQuestions(s, c.quizId);
    const q = qs[c.idx];
    if ((c.state === 'question' || c.state === 'reveal') && q) {
      const ans = c.answers && c.answers[c.idx] && c.answers[c.idx][me.id];
      const elig = G.eligible(s, me, q);
      const opts = optionList(q);
      const head = `<div class="q-head"><span class="pill">Question ${c.idx + 1} / ${qs.length}</span>${q.level !== 'all' ? `<span class="pill pill-${q.level}">${q.level === 'kid' ? 'Young players' : 'Adults'}</span>` : ''}${c.state === 'question' ? `<span class="countdown" data-countdown="${c.startedAt + (c.duration || 20) * 1000}"></span>` : ''}</div>`;
      if (!elig) return `${head}<section class="card hero-card"><h2>Sit this one out</h2><p>This question is for the ${q.level === 'kid' ? 'young players' : 'adults'}. No peeking at their answers!</p></section>`;
      if (c.state === 'question') {
        const expired = store.now() > c.startedAt + (c.duration || 20) * 1000;
        if (ans) return `${head}<section class="card hero-card locked"><div class="big-letter opt-${ans.c}">${LETTERS[ans.c]}</div><h2>Locked in</h2><p>${esc(opts[ans.c])}</p></section>`;
        if (expired) return `${head}<section class="card hero-card"><h2>Time's up</h2><p>Too slow this time!</p></section>`;
        return `${head}<h3 class="q-text">${esc(q.q)}</h3><div class="options">${opts.map((o, i) => `<button class="opt opt-${i}" data-act="answer" data-c="${i}"><b>${LETTERS[i]}</b><span>${esc(o)}</span></button>`).join('')}</div>`;
      }
      const pts = c.last && c.last[me.id];
      const right = ans && Number(ans.c) === Number(q.answer);
      return `${head}<section class="card hero-card ${right ? 'win' : 'lose'}"><div class="big-letter opt-${q.answer}">${LETTERS[q.answer]}</div><h2>${right ? `+${pts || 0}` : ans ? 'Not this time' : 'No answer'}</h2><p>The answer was <b>${esc(opts[q.answer])}</b></p><p class="muted">Your score: ${(c.scores && c.scores[me.id]) || 0}</p></section>`;
    }
    if (c.state === 'results') {
      const lb = G.leaderboard(s);
      const rank = lb.findIndex((p) => p.id === me.id) + 1;
      const won = c.shields && c.shields[me.id];
      return `${won ? shieldWon(s) : ''}<section class="card hero-card"><p class="eyebrow">Challenge complete</p><h2>${rank ? `You placed #${rank}` : 'Challenge complete'}</h2><p>${(c.scores && c.scores[me.id]) || 0} points</p>${won ? '' : '<p class="muted">No shield for you tonight. Watch your back…</p>'}</section>`;
    }
    return panel('Shield challenge', 'Eyes on the big screen.', iconShield);
  }

  const shieldWon = (s) => `<section class="card shield-card">${iconShieldBig}<p class="eyebrow">You have won</p><h2>A Shield</h2><p>You cannot be murdered tonight.${(store.state.settings?.secretShields) ? ' Only you know you have it — keep it secret, or reveal it at the Round Table.' : ''}</p></section>`;

  function roundTableView(s, me) {
    const rt = s.roundtable || {};
    if (rt.state === 'open') {
      if (me.status !== 'alive') return panel('The Round Table', 'Ghosts watch in silence. The living are voting.', iconTable);
      const mine = rt.votes && rt.votes[me.id];
      const sel = ui.voteSel || mine;
      const cands = G.canBeVotedFor(s, me.id);
      return `
        <section class="section-head"><p class="eyebrow">${rt.round > 1 ? 'Revote' : `Night ${G.night(s)}`}</p><h2>Who is a Traitor?</h2>
        <p class="muted">${mine ? `You voted for <b>${esc(G.player(s, mine)?.name)}</b>. You can change your vote until the table closes.` : 'Choose carefully. Your vote will be revealed to everyone.'}</p></section>
        <div class="vote-list">${cands.map((p) => `<button class="vote-row ${sel === p.id ? 'on' : ''}" data-act="voteSel" data-id="${p.id}">${avatar(p, 'sm')}<b>${esc(p.name)}</b>${p.group === 'kid' ? '<small>young player</small>' : ''}<i class="tick">${iconCheck}</i></button>`).join('')}</div>
        <div class="sticky-cta"><button class="btn btn-block btn-lg ${sel && sel !== mine ? '' : 'disabled'}" data-act="castVote" ${sel && sel !== mine ? '' : 'disabled'}>${mine ? 'Change my vote' : 'Cast my vote'}${sel ? ` · ${esc(G.player(s, sel)?.name)}` : ''}</button></div>`;
    }
    if (rt.state === 'role' || rt.state === 'result') {
      const b = G.player(s, rt.banished);
      if (b && b.id === me.id) return panel('You have been banished', 'The castle has spoken. Reveal yourself on the big screen…', iconMask, 'lose');
    }
    return panel('The Round Table', 'The votes are being revealed. Eyes on the big screen.', iconTable);
  }

  function nightView(s, me) {
    if (!(G.isTraitor(me) && me.status === 'alive')) {
      return `<section class="card night-card">${iconMoonBig}<h2>Night has fallen</h2><p>Close your eyes, Faithful. The Traitors are choosing…</p>${G.hasShield(s, me) && me.status === 'alive' ? `<p class="shield-note">${iconShield} Your shield protects you tonight.</p>` : ''}</section>`;
    }
    const recruitOK = G.canRecruit(s);
    if (!recruitOK) ui.nightType = 'murder';
    const type = ui.nightType;
    const { picks, ts, agreed } = G.nightConsensus(s);
    const mine = picks[me.id];
    const targets = G.nightTargets(s, type);
    const sel = ui.nightSel ?? (mine && mine.type === type ? mine.target : null);
    const methodOpts = ['', ...G.METHODS].map((m) => `<option value="${esc(m)}" ${ui.nightMethod === m ? 'selected' : ''}>${m ? esc(m) : 'Let Clodia decide'}</option>`).join('');
    return `
      <section class="section-head traitor-head"><p class="eyebrow">The Turret · Night ${G.night(s)}</p><h2>${type === 'recruit' ? 'Who will you recruit?' : 'Who dies tonight?'}</h2>
      <p class="muted">All Traitors must choose the same ${type === 'recruit' ? 'recruit' : 'victim'}. Discuss in the Turret chat.</p></section>
      ${recruitOK ? `<div class="seg"><button class="${type === 'murder' ? 'on' : ''}" data-act="nightType" data-t="murder">Murder</button><button class="${type === 'recruit' ? 'on' : ''}" data-act="nightType" data-t="recruit">Recruit</button></div>` : ''}
      <div class="traitor-status">${ts.map((t) => { const p = picks[t.id]; return `<div class="ts-row">${avatar(t, 'xs')}<b>${t.id === me.id ? 'You' : esc(t.name)}</b><span>${p ? `${p.type === 'recruit' ? 'recruit' : 'murder'} → ${esc(G.player(s, p.target)?.name || '?')}` : '<i>deciding…</i>'}</span></div>`; }).join('')}
        <p class="${agreed ? 'agree' : 'disagree'}">${agreed ? `${iconCheck} You are agreed. Wait for dawn.` : 'Not yet agreed.'}</p></div>
      <div class="vote-list dark">${targets.map((p) => `<button class="vote-row ${sel === p.id ? 'on' : ''}" data-act="nightSel" data-id="${p.id}">${avatar(p, 'sm')}<b>${esc(p.name)}</b><i class="tick">${iconCheck}</i></button>`).join('') || '<p class="muted">No one can be targeted.</p>'}</div>
      ${type === 'murder' ? `<label class="field"><span>Method of murder</span><select id="method" data-act-change="method">${methodOpts}</select></label>` : ''}
      <p class="fine">Shielded players are hidden from the murder list.</p>
      <div class="sticky-cta"><button class="btn btn-danger btn-block btn-lg ${sel ? '' : 'disabled'}" data-act="nightLock" ${sel ? '' : 'disabled'}>${type === 'recruit' ? 'Send the offer' : 'Seal their fate'}${sel ? ` · ${esc(G.player(s, sel)?.name)}` : ''}</button></div>`;
  }

  function breakfastView(s, me) {
    const b = s.breakfast || {};
    const offer = s.recruitOffer;
    if (b.state === 'revealed' && offer && offer.to === me.id && offer.status === 'pending' && b.type === 'recruit') {
      return `<section class="card offer-card"><p class="eyebrow">A sealed letter</p><h2>The Traitors want you</h2><p>Join them and help them win the castle — or stay Faithful. Decide in secret, then hide your phone.</p>
        <div class="row"><button class="btn btn-danger btn-block" data-act="recruit" data-a="1">Join the Traitors</button><button class="btn btn-ghost btn-block" data-act="recruit" data-a="0">Stay Faithful</button></div></section>`;
    }
    if (b.state === 'revealed' && b.type === 'murder' && b.victim === me.id) {
      return panel('You were murdered', `${esc(b.method)}. You are now a Ghost — keep playing challenges and help guess the Traitors.`, iconGhost, 'lose');
    }
    if (b.state === 'revealed') {
      const v = G.player(s, b.victim);
      return panel('Breakfast', b.type === 'murder' && v ? `${esc(v.name)} did not survive the night.` : b.type === 'recruit' ? 'No one died… but someone received a letter.' : 'Everyone survived the night.', iconCup);
    }
    return panel('Breakfast is served', 'Gather at the table. Who made it through the night?', iconCup);
  }

  function endgameView(s, me) {
    const e = s.endgame || {};
    if (me.status !== 'alive') return panel('The Endgame', 'The final players are deciding whether to end the game.', iconMask);
    const mine = e.votes && e.votes[me.id];
    return `<section class="section-head"><p class="eyebrow">The Endgame</p><h2>Do you trust everyone left?</h2><p class="muted">If everyone votes to end, all roles are revealed. If even one person votes to banish, another Round Table begins.</p></section>
      <div class="endgame-btns"><button class="eg ${mine === 'end' ? 'on' : ''}" data-act="eg" data-v="end"><b>End the game</b><small>I believe only Faithful remain</small></button>
      <button class="eg banish ${mine === 'banish' ? 'on' : ''}" data-act="eg" data-v="banish"><b>Banish again</b><small>There's still a Traitor among us</small></button></div>`;
  }

  function finishedView(s, me) {
    const w = s.winner;
    const won = (w === 'traitors') === G.isTraitor(me);
    return panel(w === 'faithful' ? 'The Faithful win' : 'The Traitors win', `${G.isTraitor(me) ? 'You were a Traitor' : 'You were Faithful'}. ${won ? (me.status === 'alive' ? 'Victory is yours.' : 'Your side won!') : 'Better luck next time.'}`, iconCrown, won ? 'win' : 'lose');
  }

  function ghostGuessCard(s, me) {
    const mine = Object.keys((s.ghostGuesses && s.ghostGuesses[me.id]) || {});
    const sel = ui.guessSel || mine;
    const max = s.settings?.startTraitors || 3;
    const cands = G.alive(s).filter((p) => p.id !== me.id);
    return `<section class="card ghost-guess"><p class="eyebrow">Ghost game</p><h3>Who are the Traitors?</h3><p class="muted">Pick up to ${max}. Ghosts who guess right score bonus glory at the finale.</p>
      <div class="chip-grid">${cands.map((p) => `<button class="chip-btn ${sel.includes(p.id) ? 'on' : ''}" data-act="guess" data-id="${p.id}">${avatar(p, 'xs')} ${esc(p.name)}</button>`).join('')}</div>
      <button class="btn btn-ghost btn-block" data-act="saveGuess">Save my guess</button></section>`;
  }

  // ── Other tabs ─────────────────────────────────────────────
  function meTab(s, me) {
    if (G.phaseName(s) === 'lobby') return panel('No role yet', 'Roles are handed out when the game begins.', iconMask);
    const total = me.totalPts || 0;
    return `${revealHold(s, me, false)}
      <section class="card stats"><div><b>${total}</b><small>challenge points</small></div><div><b>${me.status === 'alive' ? 'Alive' : 'Ghost'}</b><small>status</small></div><div><b>${G.alive(s).length}</b><small>still in castle</small></div></section>`;
  }

  function chronicleTab(s) {
    const items = Object.values(s.chronicle || {}).sort((a, b) => b.t - a.t);
    const now = store.now();
    return `<section class="section-head"><p class="eyebrow">The Castle Chronicle</p><h2>What has happened</h2></section>
      <ol class="chronicle">${items.map((c) => `<li class="ch-${c.kind}"><span class="ch-night">Night ${c.night}</span><p>${esc(c.text)}</p><time>${timeAgo(c.t, now)}</time></li>`).join('') || '<li><p class="muted">The story has not begun.</p></li>'}</ol>
      ${castleList(s)}`;
  }

  function castleList(s) {
    const ps = G.players(s);
    return `${divider('The players')}<div class="mini-grid">${ps.map((p) => `<div class="mini ${p.status !== 'alive' ? 'out' : ''}">${avatar(p, 'sm')}<span>${esc(p.name)}</span>${p.status === 'banished' ? `<small class="${G.isTraitor(p) ? 't' : 'f'}">${G.isTraitor(p) ? 'Traitor' : 'Faithful'}</small>` : p.status === 'murdered' ? '<small>Murdered</small>' : ''}</div>`).join('')}</div>`;
  }

  function turretTab(s, me) {
    const msgs = Object.values(s.turret || {}).sort((a, b) => a.t - b.t);
    return `<section class="section-head traitor-head"><p class="eyebrow">Traitors only</p><h2>The Turret</h2></section>
      <div class="chat" data-keep-scroll="chat">${msgs.map((m) => {
        const p = m.from === 'clodia' ? null : G.player(s, m.from);
        const mine = m.from === me.id;
        return `<div class="msg ${mine ? 'mine' : ''} ${m.from === 'clodia' ? 'clodia' : ''}">${p && !mine ? avatar(p, 'xs') : ''}<div><small>${m.from === 'clodia' ? 'Clodia' : esc(p?.name || '?')}</small><p>${esc(m.text)}</p></div></div>`;
      }).join('') || '<p class="muted center">Whisper here. Only Traitors can see this.</p>'}</div>
      <form class="chat-input" data-form="chat"><input id="chatmsg" autocomplete="off" placeholder="Whisper to your fellow Traitors…" maxlength="400"><button class="btn btn-danger">Send</button></form>`;
  }

  // ── Events ─────────────────────────────────────────────────
  root.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const s = store.state;
    const act = el.dataset.act;
    const me = ui.me;
    switch (act) {
      case 'login': login(el.dataset.id); break;
      case 'logout': logout(); break;
      case 'tab': ui.tab = el.dataset.tab; ui.held = false; render(); window.scrollTo(0, 0); if (ui.tab === 'turret') setTimeout(scrollChat, 30); break;
      case 'answer': await G.submitAnswer(me, Number(el.dataset.c)); navigator.vibrate?.(30); break;
      case 'voteSel': ui.voteSel = el.dataset.id; render(); break;
      case 'castVote': if (ui.voteSel) { await G.castVote(me, ui.voteSel); toast('Vote cast', 'ok'); ui.voteSel = null; navigator.vibrate?.(40); } break;
      case 'nightType': ui.nightType = el.dataset.t; ui.nightSel = null; render(); break;
      case 'nightSel': ui.nightSel = el.dataset.id; render(); break;
      case 'nightLock': {
        const sel = ui.nightSel ?? G.nightConsensus(s).picks[me]?.target;
        if (sel) { await G.traitorPick(me, sel, ui.nightMethod, ui.nightType); ui.nightSel = null; toast('Your choice is sealed', 'danger'); }
        break;
      }
      case 'recruit': await G.respondRecruit(me, el.dataset.a === '1'); toast(el.dataset.a === '1' ? 'Welcome to the Turret…' : 'You remain Faithful'); break;
      case 'eg': await G.endgameVote(me, el.dataset.v); break;
      case 'guess': {
        const cur = ui.guessSel || Object.keys((s.ghostGuesses && s.ghostGuesses[me]) || {});
        const id = el.dataset.id;
        const max = s.settings?.startTraitors || 3;
        ui.guessSel = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < max ? [...cur, id] : cur;
        render(); break;
      }
      case 'saveGuess': if (ui.guessSel) { await G.ghostGuess(me, ui.guessSel); toast('Guess saved', 'ok'); } break;
    }
  });

  root.addEventListener('change', (e) => {
    if (e.target.id === 'method') ui.nightMethod = e.target.value;
  });

  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (e.target.dataset.form === 'chat') {
      const inp = root.querySelector('#chatmsg');
      const v = inp.value;
      inp.value = '';
      await G.turretSay(ui.me, v);
      scrollChat();
    }
  });

  // Press-and-hold role reveal
  let holdTimer = null;
  const startHold = (e) => {
    const card = e.target.closest('[data-hold]');
    if (!card) return;
    e.preventDefault();
    card.classList.add('is-pressing');
    holdTimer = setTimeout(() => {
      ui.held = true; render();
      navigator.vibrate?.(60);
      const me = G.player(store.state, ui.me);
      if (me && !me.seen && G.phaseName(store.state) !== 'lobby') G.markSeen(ui.me);
    }, 700);
  };
  const endHold = () => {
    clearTimeout(holdTimer);
    root.querySelectorAll('.is-pressing').forEach((n) => n.classList.remove('is-pressing'));
    if (ui.held) { ui.held = false; render(); }
  };
  root.addEventListener('pointerdown', startHold);
  window.addEventListener('pointerup', endHold);
  window.addEventListener('pointercancel', endHold);
  root.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold]')) e.preventDefault(); });

  function scrollChat() { const c = root.querySelector('.chat'); if (c) c.scrollTop = c.scrollHeight; }

  // Live countdowns
  const tick = setInterval(() => {
    root.querySelectorAll('[data-countdown]').forEach((n) => {
      const left = Math.max(0, Math.ceil((Number(n.dataset.countdown) - store.now()) / 1000));
      n.textContent = `${left}s`;
      n.classList.toggle('low', left <= 5);
      if (left === 0 && !n.dataset.done) { n.dataset.done = 1; render(); }
    });
  }, 200);

  // Reset transient selections when the phase moves on
  let lastKey = '';
  const unsub = store.subscribe((s) => {
    const key = `${G.phaseName(s)}|${G.night(s)}|${s.roundtable?.round}|${s.challenge?.idx}`;
    if (key !== lastKey) { ui.voteSel = null; ui.nightSel = null; ui.guessSel = null; lastKey = key; }
    render();
  });
  return () => { unsub(); clearInterval(tick); };
}

// ── Icons (inline SVG, stroke = currentColor) ───────────────
const svg = (d, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const iconMoon = svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>');
export const iconMoonBig = svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', 56);
export const iconMask = svg('<path d="M3 6c3 1 6 1 9-1 3 2 6 2 9 1 0 7-3 12-9 13C6 18 3 13 3 6z"/><path d="M8 11c1-.6 2-.6 3 0M13 11c1-.6 2-.6 3 0"/>');
export const iconScroll = svg('<path d="M6 3h11a2 2 0 0 1 2 2v13a3 3 0 0 1-3 3H7"/><path d="M6 3a2 2 0 0 0-2 2v2h4"/><path d="M7 21a3 3 0 0 1-3-3V7"/><path d="M9 8h7M9 12h7M9 16h4"/>');
export const iconTower = svg('<path d="M6 21V9l-1-5h3v2h2V4h4v2h2V4h3l-1 5v12z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>');
export const iconSwap = svg('<path d="M7 7h12l-3-3M17 17H5l3 3"/>', 16);
export const iconShield = svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', 18);
export const iconShieldBig = svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>', 72);
export const iconCheck = svg('<path d="M5 12l5 5 9-10"/>', 18);
export const iconGhost = svg('<path d="M5 20V11a7 7 0 0 1 14 0v9l-2.3-1.6L14.3 20 12 18.4 9.7 20l-2.4-1.6z"/><circle cx="9.5" cy="11" r=".8" fill="currentColor"/><circle cx="14.5" cy="11" r=".8" fill="currentColor"/>', 28);
export const iconCastle = svg('<path d="M3 21V10h3V7h2v3h3V5h2v5h3V7h2v3h3v11z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>', 44);
export const iconTable = svg('<ellipse cx="12" cy="11" rx="9" ry="4"/><path d="M5 13.5V19M19 13.5V19M12 15v5"/>', 44);
export const iconCup = svg('<path d="M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 2c0 2 2 2 2 4M12 2c0 2 2 2 2 4"/>', 44);
export const iconCrown = svg('<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>', 44);
