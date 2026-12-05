import { store } from './store.js';
import { seedIfEmpty } from './game.js';
import { mountPlayer } from './player.js';
import { mountHost } from './host.js';
import { mountTV } from './tv.js';

const viewFromHash = () => {
  const r = (location.hash.replace(/^#\/?/, '').split('/')[0] || 'play').toLowerCase();
  return ['host', 'tv'].includes(r) ? r : 'play';
};

(async function boot() {
  const root = document.getElementById('app');
  const view = viewFromHash();
  document.body.dataset.view = view;
  try {
    await store.init();
    await seedIfEmpty();
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="boot-error card"><h2>Couldn't reach the castle</h2><p>${String(e.message || e)}</p><p class="fine">Check js/config.js and your Firebase database rules (see SETUP.md).</p></div>`;
    document.getElementById('splash')?.classList.add('gone');
    return;
  }
  ({ play: mountPlayer, host: mountHost, tv: mountTV })[view](root);
  document.getElementById('splash')?.classList.add('gone');
  // Each view is self-contained; switching views reloads cleanly.
  window.addEventListener('hashchange', () => { if (viewFromHash() !== view) location.reload(); });
})();
