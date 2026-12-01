// The user guide as its own page: the app's frame (sidebar, heading bar, scrolling body) with the sidebar repurposed as the guide's navigation.
import { h, svg } from './dom.js';
import { loadState, saveState } from '../lib/store.js';
import { applyTheme } from '../lib/theme.js';
import { appIconSrc, setAppIcon } from '../lib/appicon.js';
import { installA11y } from './a11y.js';
import { VERSION } from '../lib/changelog.js';
import { createJump, isMac } from './jump.js';
import { DEMO_INSTANCES } from '../lib/demo.js';
import { guidePage, GUIDE_TOC, guideServices, openAbout } from './pages.js';

(async () => {
  const st = await loadState(), s = st.settings; applyTheme(s.theme); setAppIcon(s);
  const idOf = k => 'guide-' + k, links = new Map();
  let svcFolded = s.guideSvcFolded !== false, titleEl;
  const body = h('div', { class: 'scroll', id: 'guide-body' }, guidePage());
  const link = (k, text, cls = '') => { const a = h('a', { class: 'row ' + cls, href: '#' + k, title: text, onclick: e => { e.preventDefault(); go(k, true); } }, h('span', { class: 'nm' }, text)); links.set(k, a); return a; };
  const svcRows = h('div', {}), svcHead = h('div', { class: 'sec sechead' });
  const drawSvc = () => {
    svcHead.replaceChildren(h('button', { type: 'button', class: 'sectog' + (svcFolded ? ' folded' : ''), 'aria-expanded': !svcFolded, title: (svcFolded ? 'Unfold' : 'Fold') + ' the service list', onclick: async () => { svcFolded = !svcFolded; s.guideSvcFolded = svcFolded; await saveState(st); drawSvc(); mark(current); } }, h('span', {}, 'Services'), h('span', { class: 'scount' }, svcFolded ? String(guideServices().length) : '')));
    guideServices().forEach(([k]) => links.delete(k));
    svcRows.replaceChildren(...(svcFolded ? [] : guideServices().map(([k, v]) => link(k, v.name, 'sub'))));
  };
  // Same Settings and Help buttons as the app, with Help marked because the guide is part of it.
  function footBtns() {
    const menu = h('div', { class: 'menu up', role: 'menu' }), item = (t, act) => h('button', { role: 'menuitem', onclick: () => { menu.remove(); act(); } }, t);
    const help = h('button', { class: 'srow helpbtn on', type: 'button', 'aria-haspopup': 'menu', 'aria-label': 'Help', title: 'Help', onclick: e => { e.stopPropagation(); if (menu.isConnected) { menu.remove(); return; }
      menu.replaceChildren(h('a', { role: 'menuitem', class: 'ddlink', href: 'app.html#/whats-new' }, "What's new"), h('a', { role: 'menuitem', class: 'ddlink', href: 'guide.html' }, 'User guide'), item('About', openAbout), h('div', { class: 'sep', role: 'separator' }), h('div', { class: 'menunote' }, 'Labhub v' + VERSION));
      help.parentNode.append(menu); document.addEventListener('click', () => menu.remove(), { once: true }); } }, svg('help', 18), h('span', { class: 'lbl' }, 'Help'));
    return h('div', { class: 'footbtns' }, h('a', { class: 'srow set', href: 'app.html#/settings', 'aria-label': 'Settings', title: 'Settings' }, svg('cog', 18), h('span', { class: 'lbl' }, 'Settings')), help);
  }
  const nav = h('nav', { class: 'rows', 'aria-label': 'Guide sections' },
    h('a', { class: 'row', href: 'app.html', title: 'Back to Labhub' }, h('span', { class: 'dg', style: { width: '20px', display: 'inline-flex', justifyContent: 'center' } }, '←'), h('span', { class: 'nm' }, 'Back to Labhub')),
    h('div', { class: 'sepline' }), h('div', { class: 'sec' }, 'Guide'), ...GUIDE_TOC.map(([k, t]) => link(k, t)), h('div', { class: 'sepline' }), svcHead, svcRows);
  // Find works here as in the app; choosing a result opens it in Labhub.
  const fapp = { state: st, instances: () => (s.demo && !st.instances.length ? DEMO_INSTANCES : st.instances), go: hash => { location.href = 'app.html' + hash; } };
  const jump = createJump(fapp);
  const finder = h('button', { class: 'jumpbtn', type: 'button', title: `Find (${isMac ? '⌘K' : 'Ctrl+K'})`, onclick: () => jump.open() }, svg('search', 15), h('span', { class: 'lbl' }, 'Find'), h('kbd', { class: 'lbl' }, isMac ? '⌘ K' : 'Ctrl K'));
  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); jump.toggle(); }
    else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !/input|textarea|select/i.test(document.activeElement?.tagName)) { e.preventDefault(); jump.open(); }
  });
  const side = h('aside', { class: 'side' }, h('div', { class: 'brand' }, h('img', { src: appIconSrc(48), alt: '' }), h('b', {}, 'Labhub')), finder, nav,
    h('div', { class: 'foot' }, footBtns()));
  titleEl = h('h1', {}, 'User guide');
  document.getElementById('app').replaceChildren(h('div', { class: 'shell' }, side, jump.el, h('main', { class: 'main' }, h('header', { class: 'hdr' }, titleEl), body)));
  document.title = 'Labhub user guide';
  let current = '';
  const heads = () => [...body.querySelectorAll('[id^="guide-"]')];
  const nameOf = k => (GUIDE_TOC.find(t => t[0] === k) || [])[1] || guideServices().find(x => x[0] === k)?.[1]?.name || '';
  function mark(k) {
    current = k; const shown = links.has(k) ? k : 'services'; // a folded service list highlights its section instead
    links.forEach((a, key) => { a.classList.toggle('active', key === shown); a.toggleAttribute('aria-current', key === shown); });
    const a = links.get(shown); a?.scrollIntoView?.({ block: 'nearest' });
    titleEl.textContent = nameOf(k) ? 'User guide · ' + nameOf(k) : 'User guide';
  }
  function go(k, push) {
    const el = body.querySelector('#' + idOf(k)); if (!el) return;
    if (GUIDE_TOC.every(t => t[0] !== k) && svcFolded) { svcFolded = false; drawSvc(); }
    el.scrollIntoView({ block: 'start' }); mark(k);
    if (push) history.replaceState(null, '', '#' + k);
    if (el.classList.contains('svcdoc')) { el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2500); }
  }
  // Highlight the section being read.
  let lock = 0;
  const spy = () => { if (Date.now() < lock) return; const top = body.getBoundingClientRect().top + 24; let k = '';
    for (const el of heads()) { if (el.getBoundingClientRect().top <= top) k = el.id.slice(6); else break; } if (k && k !== current) mark(k); };
  body.addEventListener('scroll', () => requestAnimationFrame(spy), { passive: true });
  drawSvc(); installA11y();
  const first = decodeURIComponent(location.hash.slice(1));
  if (first) { lock = Date.now() + 400; setTimeout(() => go(first, false), 50); } else mark('start');
  window.addEventListener('hashchange', () => { const k = decodeURIComponent(location.hash.slice(1)); if (k) go(k, false); });
})();
