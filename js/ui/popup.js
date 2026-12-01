import { h, icon } from './dom.js';
import { installA11y } from './a11y.js';
import { loadState, getCache, orderedServices } from '../lib/store.js';
import { label, openUrl, hasWidget } from '../lib/services.js';
import { DEMO_INSTANCES, demoData } from '../lib/demo.js';
import { dashboardList, fallbackDash } from '../lib/views.js';
import { groupServices } from '../lib/presets.js';
import { applyTheme } from '../lib/theme.js';
import { appIconPath } from '../lib/appicon.js';
import { errLabel, sentence } from '../lib/status.js';
const api = typeof browser !== 'undefined' ? browser : chrome;
(async () => {
  const st = await loadState(); applyTheme(st.settings.theme);
  if (st.locked) { document.getElementById('app').append(h('div', { class: 'hdr', style: { height: '44px' } }, h('h1', { style: { fontSize: '14px' } }, 'Labhub')), h('div', { class: 'scroll' }, h('p', { class: 'muted' }, 'Labhub is locked. Open it to enter your passphrase.'), h('button', { class: 'btn primary', style: { width: '100%', justifyContent: 'center' }, onclick: () => { api.tabs.create({ url: api.runtime.getURL('app.html') }); window.close(); } }, 'Open Labhub'))); return; }
  const cache = await getCache(), demo = st.settings.demo && !st.instances.length;
  const list = demo ? DEMO_INSTANCES : st.instances, shown = orderedServices(list, st.settings, st.popupOrder).filter(i => i.popup !== false);
  const d = i => demo ? demoData(i) : cache[i.id]?.data;
  const open = (url) => { api.tabs.create({ url }); window.close(); };
  const app = document.getElementById('app'), go = hash => open(api.runtime.getURL('app.html' + hash));
  const dashes = dashboardList(st, list), last = dashes.some(x => x.id === st.settings.lastDash) ? st.settings.lastDash : fallbackDash(st);
  const tileFn = i => { const n = d(i)?.badge; return h('a', { class: 'tile', title: label(i), href: openUrl(i) || '#', onclick: e => { e.preventDefault(); if (openUrl(i)) open(openUrl(i)); } }, icon(i, st.settings.iconStyle, 22), h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, label(i)), n > 0 && st.settings.showCounts !== false ? h('span', { class: 'pill' }, n) : null, !demo && cache[i.id]?.error ? h('span', { class: 'edot', title: errLabel(cache[i.id].kind) + '. ' + sentence(cache[i.id].error), 'aria-label': errLabel(cache[i.id].kind) }) : null); };
  app.append(h('div', { class: 'hdr', style: { height: '44px' } }, h('img', { src: appIconPath(st.settings, 32), width: 22, height: 22, alt: '' }), h('h1', { style: { fontSize: '14px' } }, 'Labhub')),
    h('div', { class: 'scroll' }, list.length ? [
      h('button', { class: 'btn primary', style: { width: '100%', justifyContent: 'center', margin: '4px 0 14px' }, onclick: () => go('#/d/' + last) }, 'Open Labhub'),
      shown.length ? h('div', { class: 'sec pophd' }, 'Services') : null,
      shown.length ? (st.settings.groupServices ? groupServices(shown).flatMap(g => [h('div', { class: 'pophead' }, g.name), h('div', { class: 'tiles' }, g.items.map(tileFn))]) : [h('div', { class: 'tiles' }, shown.map(tileFn))])  : h('p', { class: 'muted sm', style: { margin: 0 } }, 'No services are shown in the popup. Choose them under Settings → General → Popup.')]
      : [h('p', { class: 'muted' }, 'No services yet. Open the dashboard to add some.'), h('button', { class: 'btn primary', style: { width: '100%', justifyContent: 'center' }, onclick: () => go('') }, 'Open Labhub')]));
  installA11y();
})();
