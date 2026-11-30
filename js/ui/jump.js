import { h } from './dom.js';
import { jumpItems, filterJump } from '../lib/jump.js';
import { createSearch, searchEnv } from './search.js';
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
export function createJump(app) {
  const input = h('input', { type: 'text', placeholder: 'Find a dashboard, service or setting…', 'aria-label': 'Find', autocomplete: 'off', spellcheck: 'false' });
  const list = h('ul', { class: 'jlist', role: 'listbox', 'aria-label': 'Results' });
  const dlg = h('dialog', { class: 'jump', 'aria-label': 'Find' }, input, list);
  const panel = createSearch(searchEnv(app));
  const sdlg = h('dialog', { class: 'sjump', 'aria-label': 'Search and add a title' }, h('div', { class: 'sjump-in' }, panel.el));
  sdlg.addEventListener('click', e => { if (e.target === sdlg) sdlg.close(); });
  let sel = 0, shown = [], all = [];
  function pick(it) {
    dlg.close();
    if (it.target.action === 'search') { panel.reset(); sdlg.showModal(); panel.focus(); return; }
    if (it.target.url) { if (app.state.settings.openInNewTab) window.open(it.target.url, '_blank', 'noopener'); else location.href = it.target.url; }
    else if (it.target.hash === '#/guide') window.open('guide.html', '_blank', 'noopener');
    else app.go(it.target.hash);
  }
  function draw() {
    shown = filterJump(all, input.value); sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.replaceChildren(...(shown.length ? shown.map((it, i) => h('li', { role: 'option', 'aria-selected': i === sel, class: i === sel ? 'on' : '', onclick: () => pick(it), onmousemove: () => { sel = i; [...list.children].forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-selected', k === i); }); } },
      h('span', { class: 'jsec' }, it.sec), h('span', { class: 'jname' }, it.name), h('span', { class: 'jdesc' }, it.desc))) : [h('li', { class: 'jdesc', style: { padding: '8px 10px' } }, 'Nothing matches')]));
  }
  function open() { all = jumpItems(app.state, app.instances()); input.value = ''; sel = 0; draw(); if (!dlg.open) dlg.showModal(); input.focus(); }
  input.addEventListener('input', () => { sel = 0; draw(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!shown.length) return; sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length; draw(); list.children[sel]?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' && shown[sel]) { e.preventDefault(); pick(shown[sel]); }
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  const wrap = h('div', { style: { display: 'contents' } }, dlg, sdlg);
  return { el: wrap, open, toggle: () => (dlg.open ? dlg.close() : open()) };
}
