import { initials } from './game.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function avatar(p, size = 'md', extra = '') {
  if (!p) return '';
  const out = p.status && p.status !== 'alive' ? ' is-out' : '';
  return `<span class="avatar avatar-${size}${out} ${extra}" style="--c:${p.color || '#6b4f2a'}"><span>${esc(initials(p.name))}</span></span>`;
}

export const LETTERS = ['A', 'B', 'C', 'D'];

export const crest = (size = 40) => `
<svg class="crest" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
  <defs><linearGradient id="g${size}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1dca0"/><stop offset=".55" stop-color="#c9a45c"/><stop offset="1" stop-color="#8a6a2f"/></linearGradient></defs>
  <path d="M32 3 L56 12 V30 C56 45 45 55 32 61 C19 55 8 45 8 30 V12 Z" fill="none" stroke="url(#g${size})" stroke-width="2.4"/>
  <path d="M32 9 L50 16 V30 C50 41 42 49 32 54 C22 49 14 41 14 30 V16 Z" fill="rgba(142,27,27,.35)" stroke="url(#g${size})" stroke-width=".8" opacity=".9"/>
  <path d="M21 22 H43 M32 22 V46" stroke="url(#g${size})" stroke-width="4.2" stroke-linecap="square"/>
  <path d="M27 46 H37" stroke="url(#g${size})" stroke-width="2"/>
</svg>`;

export const divider = (label = '') => `<div class="divider"><span></span>${label ? `<em>${esc(label)}</em>` : '<i>◆</i>'}<span></span></div>`;

// Re-render a container while keeping focus / typing in inputs intact
export function patchHTML(el, html) {
  if (el._last === html) return;
  el._last = html;
  const a = document.activeElement;
  let keep = null;
  if (a && el.contains(a) && a.id && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT')) {
    keep = { id: a.id, v: a.value, s: a.selectionStart, e: a.selectionEnd };
  }
  const scrollers = [...el.querySelectorAll('[data-keep-scroll]')].map((n) => [n.dataset.keepScroll, n.scrollTop, n.scrollHeight - n.scrollTop - n.clientHeight < 40]);
  // Preserve values of all identified inputs
  const vals = [...el.querySelectorAll('input[id],textarea[id],select[id]')].filter((n) => n.type !== 'file').map((n) => [n.id, n.type === 'checkbox' ? n.checked : n.value]);
  el.innerHTML = html;
  vals.forEach(([id, v]) => {
    const n = el.querySelector('#' + CSS.escape(id));
    if (n && !n.hasAttribute('data-no-keep')) { if (n.type === 'checkbox') n.checked = v; else n.value = v; }
  });
  scrollers.forEach(([k, top, atBottom]) => {
    const n = el.querySelector(`[data-keep-scroll="${k}"]`);
    if (n) n.scrollTop = atBottom ? n.scrollHeight : top;
  });
  if (keep) {
    const n = el.querySelector('#' + CSS.escape(keep.id));
    if (n) { n.focus(); n.value = keep.v; try { n.setSelectionRange(keep.s, keep.e); } catch {} }
  }
}

export function toast(msg, kind = '') {
  let wrap = document.querySelector('.toasts');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; document.body.appendChild(wrap); }
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = msg;
  wrap.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3200);
}

export function confirmBox(msg, okLabel = 'Confirm') {
  return new Promise((resolve) => {
    const d = document.createElement('div');
    d.className = 'modal-wrap';
    d.innerHTML = `<div class="modal card"><p>${esc(msg)}</p><div class="row end"><button class="btn btn-ghost" data-x="0">Cancel</button><button class="btn" data-x="1">${esc(okLabel)}</button></div></div>`;
    d.addEventListener('click', (e) => {
      const b = e.target.closest('[data-x]');
      if (b || e.target === d) { d.remove(); resolve(b && b.dataset.x === '1'); }
    });
    document.body.appendChild(d);
  });
}

export function timeAgo(t, now = Date.now()) {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(t).toLocaleDateString(undefined, { weekday: 'short' });
}
