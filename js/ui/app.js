import { h, clear, icon, svg } from './dom.js';
import { loadState, saveState, orderedServices, getCache } from '../lib/store.js';
import { label, openUrl, hasWidget } from '../lib/services.js';
import { errLabel, sentence } from '../lib/status.js';
import { VERSION } from '../lib/changelog.js';
import { DEMO_INSTANCES } from '../lib/demo.js';
import { createDashboard } from './dashboard.js';
import { presetOf, groupServices } from '../lib/presets.js';
import { allShown, fallbackDash, startDash } from '../lib/views.js';
import { createJump, isMac } from './jump.js';
import { applyTheme } from '../lib/theme.js';
import { instancePage, generalPage, backupPage, SET_TABS, tabHref } from './settings.js';
import { installA11y } from './a11y.js';
import { whatsNewPage, openAbout } from './pages.js';
import { diagPage } from './diag.js';
import { groupedLists, dragWrap } from './groups.js';
import { setAppIcon, appIconSrc, refreshAppIcons } from '../lib/appicon.js';

const app = { state: null, status: {}, toolbarEl: null };
const root = document.getElementById('app');
let cur = null, sideList, toolbarSlot, content, titleEl, jump = null;

app.go = hash => { if (location.hash === hash) route(); else location.hash = hash; };
app.setToolbar = el => { toolbarSlot?.replaceChildren(el); };
app.emitStatus = () => drawSide();
app.setTitle = t => { if (titleEl) titleEl.textContent = t; };
app.switchDash = async id => { if (cur?.switchTo) { await cur.switchTo(id); return; } app.state.settings.lastDash = id; await saveState(app.state); app.go('#/'); };
app.rebuild = (full = true) => { if (full) build(); else { drawSide(); } };

app.instances = () => (app.state.settings.demo && !app.state.instances.length ? DEMO_INSTANCES : app.state.instances);
app.cacheBadge = {};
const eff = () => app.instances();
const isFolded = key => !app.state.settings.sidebarCollapsed && !!(app.state.settings.sideFold || {})[key];
function secHead(key, title, addLabel, onAdd, count) {
  const folded = isFolded(key);
  return [h('div', { class: 'sepline' }), h('div', { class: 'sec sechead' },
    h('button', { type: 'button', class: 'sectog' + (folded ? ' folded' : ''), 'aria-expanded': !folded, title: `${folded ? 'Unfold' : 'Fold'} ${title} (${count})`, onclick: async () => { const f = { ...(app.state.settings.sideFold || {}) }; f[key] = !folded; app.state.settings.sideFold = f; await saveState(app.state); drawSide(); } }, h('span', {}, title), h('span', { class: 'scount' }, folded ? String(count) : '')),
    onAdd ? h('button', { type: 'button', class: 'secadd', title: addLabel, 'aria-label': addLabel, onclick: onAdd }, '+') : null)];
}
function dashRows() {
  const onDash = ['', '/'].includes(location.hash.replace('#', '')), shown = (app.state.dashboards || []).filter(d => !d.hidden);
  const lastD = app.state.settings.lastDash, curId = shown.some(d => d.id === lastD) || (lastD === 'all' && allShown(app.state)) ? lastD : fallbackDash(app.state);
  const row = (id, name, glyph) => h('a', { class: 'row' + (onDash && id === curId ? ' active' : ''), href: '#/d/' + id, title: name, onclick: e => { e.preventDefault(); app.switchDash(id); } }, h('span', { class: 'dg', style: { width: '20px', display: 'inline-flex', justifyContent: 'center' } }, glyph), h('span', { class: 'nm' }, name));
  const nodeFor = d => { const p = presetOf(d); return p ? svg(p.icon, 16) : (d.name[0] || '?').toUpperCase(); };
  const all = [...(allShown(app.state) ? [row('all', 'All', '▦')] : []), ...shown.map(d => row(d.id, d.name, nodeFor(d)))];
  return isFolded('dash') ? all.filter(r => r.classList.contains('active')) : all;
}
// The Settings area (its tabs, a service's page, Diagnostics, Backup) turns the sidebar into the Settings menu, like the guide's.
const SET_ICON = { services: 'server', dashboards: 'grid', look: 'panel', popup: 'menu', diagnostics: 'refresh', backup: 'download' };
function settingsKey() {
  const [a, b] = location.hash.replace(/^#/, '').split('/').filter(Boolean);
  if (a === 'diagnostics' || (a === 'settings' && b === 'diagnostics')) return 'diagnostics';
  if (a === 'backup') return 'backup';
  if (a !== 'settings') return '';
  return SET_TABS.some(t => t[0] === b) ? b : 'services';
}
function settingsRows(key) {
  const dg = node => h('span', { class: 'dg', style: { width: '20px', display: 'inline-flex', justifyContent: 'center' } }, node);
  return [h('a', { class: 'row', href: '#/', title: 'Back to Labhub' }, dg('←'), h('span', { class: 'nm' }, 'Back to Labhub')),
    h('div', { class: 'sepline' }), h('div', { class: 'sec' }, 'Settings'),
    ...SET_TABS.map(([k, t]) => h('a', { class: 'row' + (k === key ? ' active' : ''), href: tabHref(k), title: t, 'aria-current': k === key ? 'page' : null }, dg(svg(SET_ICON[k], 16)), h('span', { class: 'nm' }, t)))];
}
function helpRows() {
  const dg = node => h('span', { class: 'dg', style: { width: '20px', display: 'inline-flex', justifyContent: 'center' } }, node);
  return [h('a', { class: 'row', href: '#/', title: 'Back to Labhub' }, dg('←'), h('span', { class: 'nm' }, 'Back to Labhub')),
    h('div', { class: 'sepline' }), h('div', { class: 'sec' }, 'Help'),
    h('a', { class: 'row active', href: '#/whats-new', title: "What's new", 'aria-current': 'page' }, dg(svg('updates', 16)), h('span', { class: 'nm' }, "What's new")),
    h('a', { class: 'row', href: 'guide.html', target: '_blank', rel: 'noopener', title: 'User guide' }, dg(svg('panel', 16)), h('span', { class: 'nm' }, 'User guide')),
    h('button', { type: 'button', class: 'row', title: 'About', onclick: openAbout }, dg(svg('help', 16)), h('span', { class: 'nm' }, 'About'))];
}
function drawSide() {
  if (!sideList) return;
  const sk = settingsKey(), onHelp = location.hash.replace(/^#/, '').split('/').filter(Boolean)[0] === 'whats-new';
  document.querySelector('.foot .set')?.classList.toggle('on', !!sk);
  if (onHelp) { sideList.setAttribute('aria-label', 'Help'); sideList.replaceChildren(...helpRows()); return; }
  if (sk) { sideList.setAttribute('aria-label', 'Settings sections'); sideList.replaceChildren(...settingsRows(sk)); return; }
  sideList.setAttribute('aria-label', 'Services');
  const list = orderedServices(eff(), app.state.settings, app.state.popupOrder);
  sideList.replaceChildren(
    ...secHead('dash', 'Dashboards', '', null, (allShown(app.state) ? 1 : 0) + (app.state.dashboards || []).filter(d => !d.hidden).length),
    ...dashRows(),
    ...secHead('svc', 'Services', '', null, list.length),
    ...(isFolded('svc') ? [] : svcBlocks(list))
  );
}
function svcBlocks(list) {
  const rowOf = i => h('a', { class: 'row', href: openUrl(i) || '#', target: app.state.settings.openInNewTab ? '_blank' : '_self', rel: 'noopener', title: label(i) }, icon(i, app.state.settings.iconStyle, 20), h('span', { class: 'nm' }, label(i)),
      (app.state.settings.showCounts !== false && app.cacheBadge?.[i.id] > 0) ? h('span', { class: 'pill' }, app.cacheBadge[i.id]) : null, h('span', { class: 'dot ' + (app.status[i.id] || ''), title: app.status[i.id] === 'ok' ? 'Reachable' : app.status[i.id] === 'bad' ? 'Unreachable' : 'Unknown' }));
  if (!app.state.settings.groupServices) return list.map(rowOf);
  if (app.state.settings.sidebarCollapsed) return groupServices(list).flatMap((g, n) => [...(n ? [h('div', { class: 'sepline' })] : []), ...g.items.map(rowOf)]);
  return groupServices(list).flatMap(g => {
    const key = 'g-' + g.key, folded = isFolded(key);
    return [h('button', { type: 'button', class: 'subhead' + (folded ? ' folded' : ''), 'aria-expanded': !folded, title: `${folded ? 'Unfold' : 'Fold'} ${g.name} (${g.items.length})`, onclick: async () => { const f = { ...(app.state.settings.sideFold || {}) }; f[key] = !folded; app.state.settings.sideFold = f; await saveState(app.state); drawSide(); } }, h('span', { class: 'gn' }, g.name), h('span', { class: 'scount' }, g.items.length)),
      ...(folded ? [] : g.items.map(rowOf))];
  });
}
// Bottom of the sidebar: Settings goes straight to Settings, and the ? button opens a small Help menu (What's new, User guide, About).
function footButtons() {
  const seen = app.state.settings.lastSeenVersion === VERSION;
  const menu = h('div', { class: 'menu up', role: 'menu' });
  const item = (t, act, dot) => h('button', { role: 'menuitem', class: dot ? 'update-dot' : null, onclick: () => { menu.remove(); act(); } }, t);
  const help = h('button', { class: 'srow helpbtn' + (!seen ? ' update-dot' : ''), type: 'button', 'aria-haspopup': 'menu', 'aria-label': 'Help', title: 'Help', onclick: e => { e.stopPropagation(); if (menu.isConnected) { menu.remove(); return; } menu.replaceChildren(...helpItems(item, seen), h('div', { class: 'sep', role: 'separator' }), h('div', { class: 'menunote' }, 'Labhub v' + VERSION)); help.parentNode.append(menu); document.addEventListener('click', () => menu.remove(), { once: true }); } }, svg('help', 18), h('span', { class: 'lbl' }, 'Help'));
  const set = h('a', { class: 'srow set', href: '#/settings', 'aria-label': 'Settings', title: 'Settings' }, svg('cog', 18), h('span', { class: 'lbl' }, 'Settings'));
  return h('div', { class: 'footbtns' }, set, help);
}
const helpItems = (item, seen) => [item("What's new", () => app.go('#/whats-new'), !seen), item('User guide', () => window.open('guide.html', '_blank', 'noopener')), item('About', openAbout)];
function build() {
  const s = app.state.settings;
  applyTheme(s.theme);
  const shell = h('div', { class: 'shell' + (s.sidebarCollapsed ? ' collapsed' : '') });
  jump = createJump(app);
  const finder = h('button', { class: 'jumpbtn', type: 'button', title: `Find (${isMac ? '⌘K' : 'Ctrl+K'})`, onclick: () => jump.open() }, svg('search', 15), h('span', { class: 'lbl' }, 'Find'), h('kbd', { class: 'lbl' }, isMac ? '⌘ K' : 'Ctrl K'));
  sideList = h('nav', { class: 'rows', 'aria-label': 'Services' });
  const side = h('aside', { class: 'side' }, h('div', { class: 'brand' }, h('img', { src: appIconSrc(48), 'data-appicon': 48, alt: '' }), h('b', {}, 'Labhub')), finder, sideList,
    h('div', { class: 'foot' }, footButtons(), h('button', { class: 'srow tog', style: { marginLeft: 'auto' }, 'aria-label': (s.sidebarCollapsed ? 'Expand' : 'Collapse') + ' the sidebar', title: (s.sidebarCollapsed ? 'Expand' : 'Collapse') + ' the sidebar', onclick: async e => { s.sidebarCollapsed = !s.sidebarCollapsed; shell.classList.toggle('collapsed', s.sidebarCollapsed); drawSide(); const t = (s.sidebarCollapsed ? 'Expand' : 'Collapse') + ' the sidebar'; e.currentTarget.title = t; e.currentTarget.setAttribute('aria-label', t); await saveState(app.state); } }, svg('panel', 18))));
  titleEl = h('h1', {}, 'Dashboard'); toolbarSlot = h('div', {}); content = h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } });
  shell.append(side, jump.el, h('main', { class: 'main' }, h('header', { class: 'hdr' }, titleEl), toolbarSlot, content));
  root.replaceChildren(shell); cur = null; drawSide(); route();
}
async function route() {
  cur?.unmount?.(); cur = null;
  const hash = location.hash.replace(/^#/, '') || '/', parts = hash.split('/').filter(Boolean), s = app.state.settings;
  toolbarSlot.replaceChildren(); let page, title;
  if (parts[0] === 'd') { s.lastDash = (app.state.dashboards || []).some(d => d.id === parts[1] && !d.hidden) ? parts[1] : fallbackDash(app.state); await saveState(app.state); location.replace('#/'); return; }
  if (!parts.length) { cur = createDashboard(app); page = cur.el; title = 'Dashboard'; }
  else if (parts[0] === 'settings' && parts[1] === 'diagnostics') { location.replace('#/diagnostics'); return; }
  else if (parts[0] === 'settings') { title = 'Settings'; page = h('div', { class: 'scroll' }, parts[1] && !SET_TABS.some(t => t[0] === parts[1]) ? instancePage(app, parts[1]) : generalPage(app, settingsList, parts[1])); }
  else if (parts[0] === 'diagnostics') { title = 'Settings'; page = h('div', { class: 'scroll' }, diagPage(app, parts[1])); }
  else if (parts[0] === 'backup') { title = 'Settings'; page = h('div', { class: 'scroll' }, backupPage(app)); }
  else if (parts[0] === 'guide') { location.replace('guide.html' + (parts[1] ? '#' + parts[1] : '')); return; }
  else if (parts[0] === 'whats-new') { title = "What's new"; page = h('div', { class: 'scroll' }, whatsNewPage()); if (s.lastSeenVersion !== VERSION) { s.lastSeenVersion = VERSION; await saveState(app.state); document.querySelectorAll('.update-dot').forEach(e => e.classList.remove('update-dot', 'at-icon')); } }
  else if (parts[0] === 'about') { location.replace('#/'); openAbout(); return; }
  else { title = 'Not found'; page = h('div', { class: 'scroll' }, h('p', {}, 'Page not found.')); }
  const sk = settingsKey(); if (sk) title = 'Settings · ' + SET_TABS.find(t => t[0] === sk)[1];
  titleEl.textContent = title; content.replaceChildren(page); drawSide();
  if (cur?.mount) cur.mount();
}
function settingsList() {
  const card = h('div', { class: 'card' });
  const draw = () => {
    const st = app.state, custom = st.settings.serviceOrder === 'custom', l = orderedServices(st.instances, st.settings, st.popupOrder), save = () => saveState(st);
    const slots = [], row = i => { const pill = h('span'), chk = h('span'), ext = (i.extUrl || '').trim(), su = h('div', { class: 'su', title: ext ? `${i.url} | ${ext}` : null }, i.url, ...(ext ? [h('span', { class: 'xsep', 'aria-hidden': 'true' }, '|'), ext] : [])); slots.push({ i, pill, su, chk }); return h('div', { class: 'item prow', 'data-id': i.id, style: custom ? { padding: '4px 0' } : null }, custom ? h('span', { class: 'grip', draggable: 'true', tabindex: '0', role: 'button', title: 'Drag to reorder, or press Alt+Up / Alt+Down', 'aria-label': 'Reorder ' + label(i) + ' (drag, or Alt+Up / Alt+Down)' }, svg('grip')) : null, icon(i, st.settings.iconStyle, 20), h('div', { class: 'tx' }, h('div', { class: 'ti' }, label(i)), su), pill, chk, h('a', { class: 'btn sm', href: '#/settings/' + i.id }, 'Edit')); };
    card.replaceChildren(h('h3', {}, 'Services'), ...(custom && l.length ? [h('div', { class: 'sm muted', style: { margin: 0 } }, 'Drag to set your order' + (st.settings.groupServices ? ' within each group.' : '.'))] : []),
      ...(l.length ? groupedLists(st.settings, l, 'svc-', row, { redraw: draw, save, wrap: custom ? dragWrap(st, l, draw) : undefined }) : [h('div', { class: 'muted' }, 'No services yet.')]), h('div', {}, h('a', { class: 'btn primary', href: '#/settings/new' }, '+ Add service or instance')));
    // The last result of each refresh: a pill, and the reason under the address when it failed. No extra requests.
    if (!st.settings.demo || st.instances.length) getCache().then(c => slots.forEach(({ i, pill, su, chk }) => { const x = c[i.id]; if (!x || !hasWidget(i)) return;
      if (x.error) { pill.className = 'chip pill pill-bad'; pill.textContent = x.kind === 'auth' ? 'Sign-in' : x.kind === 'timeout' ? 'Timeout' : 'Unavailable'; su.append(h('div', { class: 'err' }, sentence(x.error))); chk.replaceChildren(h('a', { class: 'btn sm', href: '#/diagnostics/' + i.id, title: 'Run diagnostics for ' + label(i) }, 'Check')); } else if (x.data) { pill.className = 'chip pill pill-ok'; pill.textContent = 'Online'; } }));
  };
  draw(); return card;
}
window.addEventListener('hashchange', route);
window.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); jump?.toggle(); }
  else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !/input|textarea|select/i.test(document.activeElement?.tagName)) { e.preventDefault(); jump?.open(); }
});
(async () => { app.state = await loadState(); { const o = startDash(app.state); if (o) app.state.settings.lastDash = o; } setAppIcon(app.state.settings); build(); refreshAppIcons(); installA11y(); })();
