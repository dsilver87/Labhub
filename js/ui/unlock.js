// Shown in place of Labhub while the credential lock is on and the passphrase has not been entered this browser session.
import { h } from './dom.js';
import { unlockWith, resetLock } from '../lib/store.js';
import { appIconSrc } from '../lib/appicon.js';

export function unlockScreen(root, onDone) {
  const err = h('div', { class: 'status bad', role: 'alert', style: { display: 'none' } });
  const pw = h('input', { class: 'field', type: 'password', placeholder: 'Passphrase', 'aria-label': 'Passphrase', autocomplete: 'current-password', style: { width: '100%', maxWidth: '320px' } });
  const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Unlock');
  const show = t => { err.textContent = t; err.style.display = t ? '' : 'none'; };
  const form = h('form', { style: { display: 'contents' }, onsubmit: async e => {
    e.preventDefault(); if (!pw.value) { show('Enter your passphrase.'); return; }
    btn.disabled = true; btn.textContent = 'Unlocking…'; show('');
    try { if (await unlockWith(pw.value)) { onDone(); return; } show('That is not the right passphrase.'); } catch { show('Could not unlock. Try again.'); }
    btn.disabled = false; btn.textContent = 'Unlock'; pw.select();
  } }, pw, err, btn);
  const forgot = h('button', { class: 'btn sm', type: 'button', onclick: async () => {
    if (!confirm('Reset the lock? Your services, layout and dashboards stay, but every saved API key, username and password is deleted and must be entered again. This cannot be undone.')) return;
    await resetLock(); onDone();
  } }, 'Forgot the passphrase?');
  root.replaceChildren(h('div', { class: 'empty' }, h('img', { src: appIconSrc(128), width: 64, height: 64, alt: '' }), h('h2', {}, 'Labhub is locked'),
    h('p', { class: 'muted', style: { margin: 0 } }, 'Enter your passphrase to unlock your saved keys and passwords. You stay unlocked until you close the browser.'), form, forgot));
  pw.focus();
}
