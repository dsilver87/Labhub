import { appIconSrc } from '../lib/appicon.js';
import { h, svg, icon } from './dom.js';
import { hasWidget, label, openUrl } from '../lib/services.js';
import * as L from '../lib/layout.js';
import { loadInstance, ping, hasAccess } from '../lib/api.js';
import { getCache, putCache, saveState, uid, MAX_DASHBOARDS, reconcile } from '../lib/store.js';
import { widgetEl, combinedEl, linkEl, searchEl, updatesEl } from './widgets.js';
import { createSearch, searchEnv } from './search.js';
import { presetOf, resetPreset, fitsPreset } from '../lib/presets.js';
import { heightCfg, rowSpan } from '../lib/heights.js';
import { addHandles } from './resize.js';
import { ago } from '../lib/format.js';
import { isStale } from '../lib/diag.js';
import { widgetItems, defaultSizes, needsData, itemTitle, allLayout, dashLayout, allShown, fallbackDash } from '../lib/views.js';

// Briefly outline a widget you were sent to.
const flash = el => { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); };
export function createDashboard(app) {
  const root = h('div', { class: 'scroll' });
  const search = createSearch(searchEnv(app));
  let editing = false, draft = null, timers = [], cache = {}, keyh = null, visH = null;
  const items = () => widgetItems(app.instances());
  const eligible = () => app.instances().filter(needsData);
  const allDashes = () => app.state.dashboards || [];
  const dashes = () => allDashes().filter(d => !d.hidden);
  const curId = () => { const id = app.state.settings.lastDash; return dashes().some(d => d.id === id) || (id === 'all' && allShown(app.state)) ? id : fallbackDash(app.state); };
  const curDash = () => dashes().find(d => d.id === curId()) || null; // null = All
  const norm = l => (curDash() ? dashLayout(l, app.instances()) : allLayout(l, app.instances()));
  const stored = () => (curDash() ? curDash().layout : app.state.layout);
  async function switchTo(id) { if (editing) return; app.state.settings.lastDash = id; await saveState(app.state); render(); }
  let dead = false; // set on unmount: a refresh that finishes after you left must not redraw the toolbar or title over another page
  const sync = () => { if (dead) return; app.setTitle?.(curDash() ? curDash().name : 'Dashboard'); app.emitStatus(); };
  const links = () => app.instances().filter(i => !items().some(x => (x.insts || [x.inst]).some(y => y.id === i.id)));

  const busy = new Set();
  async function refresh(inst, force) {
    const prev = cache[inst.id] || {};
    busy.add(inst.id); if (force === 'manual') render();
    try {
      const data = await loadInstance(inst, { demo: app.state.settings.demo });
      cache[inst.id] = { ts: Date.now(), data };
      app.status[inst.id] = 'ok'; app.cacheBadge[inst.id] = data?.badge || 0;
    } catch (e) { cache[inst.id] = { ...prev, error: e.message, kind: e.kind, ts: prev.ts }; app.status[inst.id] = 'bad'; }
    busy.delete(inst.id);
    app.emitStatus(); render(); putCache(inst.id, { ts: cache[inst.id].ts, data: cache[inst.id].data, error: cache[inst.id].error, kind: cache[inst.id].kind });
  }
  async function refreshAll() { await Promise.all(eligible().map(i => refresh(i, true))); }
  async function pingLinks() {
    for (const i of links()) { if (!i.url || app.state.settings.demo) { app.status[i.id] = app.state.settings.demo ? 'ok' : undefined; continue; } if (await hasAccess(i.url)) { app.status[i.id] = (await ping(i)) ? 'ok' : 'bad'; } }
    app.emitStatus();
  }
  function schedule() {
    timers.forEach(clearInterval); timers = [];
    for (const i of eligible()) timers.push(setInterval(() => { if (!document.hidden && !editing) refresh(i); }, i.refresh * 1000));
  }
  const ctx = () => ({ search, settings: app.state.settings, cache, layout: editing ? draft : stored(), editing, hideLabel: curDash() ? 'Remove from this dashboard' : 'Hide', demo: app.state.settings.demo,
    busy, refresh: insts => Promise.all(insts.filter(i => !busy.has(i.id)).map(i => refresh(i, 'manual'))),
    // Open the details behind a count row: on this dashboard if the widget is here, else on the Updates dashboard, else the service's own page.
    goto: (inst, view) => {
      const wid = view ? `${inst.id}#${view}` : inst.id, el = root.querySelector(`[data-id="${CSS.escape(wid)}"]`), up = (app.state.dashboards || []).find(d => d.preset === 'updates' && !d.hidden);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(el); return; }
      if (up) { app.scrollTo = wid; app.switchDash(up.id); return; }
      const u = openUrl(inst); if (u) { if (app.state.settings.openInNewTab) window.open(u, '_blank', 'noopener'); else location.href = u; }
    },
    setSetting: async (k, v) => { app.state.settings[k] = v; await saveState(app.state); render(); },
    act: async (inst, id, a, confirmText, wid) => {
      if (confirmText && !confirm(confirmText)) return false;
      const note = (text, bad) => { cache[inst.id] = { ...cache[inst.id], notice: { text, bad, wid } }; render(); setTimeout(() => { if (cache[inst.id]?.notice?.text === text) { delete cache[inst.id].notice; render(); } }, 5000); };
      try {
        const msg = app.state.settings.demo ? 'Demo mode: no request was sent' : await (await import('../lib/api.js')).act(inst, id, a);
        note(msg || 'Done'); if (!app.state.settings.demo) setTimeout(() => refresh(inst), 1200);
      } catch (e) { note(e.message || 'Action failed', true); }
      return true;
    },
    setSize: (id, s) => { draft = L.setSize(draft, id, s); render(); }, hide: id => { draft = curDash() ? L.remove(draft, id) : L.hide(draft, id); render(); } });

  function toolbar() {
    const t = h('div', { class: 'toolbar' + (editing ? ' editing' : '') });
    const d = curDash();
    if (editing) t.append(...[h('b', {}, d ? `Editing ${d.name}` : 'Editing All'), h('span', { class: 'grow sm' }, d ? 'Drag to reorder · S, M, L, XL to resize · the cross removes a widget from this dashboard only' : 'Drag to reorder · S, M, L, XL to resize · eye to hide'),
      d && !presetOf(d) ? h('button', { class: 'btn', onclick: async () => { const n = (prompt('Rename dashboard', d.name) || '').trim().slice(0, 30); if (n) { d.name = n; await saveState(app.state); render(); } } }, 'Rename') : null,
      d && !presetOf(d) ? h('button', { class: 'btn danger', onclick: async () => { if (!confirm(`Delete the ${d.name} dashboard? Your services and widgets are not affected.`)) return; app.state.dashboards = allDashes().filter(x => x.id !== d.id); app.state.settings.lastDash = 'all'; editing = false; draft = null; await saveState(app.state); render(); } }, 'Delete dashboard') : null,
      d && presetOf(d) ? h('button', { class: 'btn', onclick: async () => {
        if (!confirm(`Reset the ${d.name} dashboard to its ready-made layout? Your own arrangement on it will be replaced. Services are not affected.`)) return;
        const r = resetPreset(app.state, d); app.state.instances = r.instances; d.layout = r.layout; reconcile(app.state); editing = false; draft = null; await saveState(app.state); app.rebuild(false); render(); refreshAll();
      } }, 'Reset to preset')
        : h('button', { class: 'btn', onclick: () => { draft = d ? dashLayout({ order: draft.order }, app.instances()) : norm(L.emptyLayout()); render(); } }, 'Reset layout'),
      Object.keys(draft.heights || {}).length ? h('button', { class: 'btn', title: 'Clear every height you set by dragging, so widgets go back to their natural height', onclick: () => { draft = { ...draft, heights: {} }; render(); } }, `Reset heights (${Object.keys(draft.heights).length})`) : null,
      h('button', { class: 'btn', onclick: () => { editing = false; draft = null; render(); } }, 'Cancel'),
      h('button', { class: 'btn primary', onclick: async () => { if (d) d.layout = draft; else app.state.layout = draft; editing = false; draft = null; await saveState(app.state); render(); } }, 'Done')].filter(Boolean));
    else {
      const last = Math.max(0, ...Object.values(cache).map(c => c.ts || 0));
      t.append(h('button', { class: 'btn', onclick: refreshAll }, 'Refresh all'), h('button', { class: 'btn', onclick: () => { editing = true; draft = norm(stored()); render(); } }, 'Edit layout'),
        h('span', { class: 'grow' }), h('span', { class: 'sm muted' }, last ? 'Updated ' + ago(last) : ''));
    }
    return t;
  }
  function wireDnD(grid) {
    let dragId = null;
    grid.addEventListener('dragstart', e => { const w = e.target.closest('.w'); if (!w || !e.target.closest('.grip')) { e.preventDefault(); return; } dragId = w.dataset.id; w.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    grid.addEventListener('dragover', e => { if (!dragId) return; e.preventDefault(); grid.querySelectorAll('.over').forEach(x => x.classList.remove('over')); e.target.closest('.w')?.classList.add('over'); });
    grid.addEventListener('drop', e => { if (!dragId) return; e.preventDefault(); const t = e.target.closest('.w'); if (t && t.dataset.id !== dragId) { draft = L.move(draft, dragId, t.dataset.id); } dragId = null; render(); });
    grid.addEventListener('dragend', () => { dragId = null; grid.querySelectorAll('.dragging,.over').forEach(x => x.classList.remove('dragging', 'over')); });
  }
  let ro = null;
  // Applies the Widget height settings. Stack: each widget takes as many small grid rows as it is tall.
  function sizeGrid(grid, lay) {
    ro?.disconnect(); ro = null;
    const cfg = heightCfg(app.state.settings), stack = cfg.mode === 'stack';
    grid.classList.add(cfg.mode);
    if (!editing) { if (cfg.min) grid.style.setProperty('--wmin', cfg.min + 'px'); if (cfg.max) { grid.style.setProperty('--wmax', cfg.max + 'px'); grid.classList.add('capped'); } }
    for (const el of grid.children) { const px = lay.heights?.[el.dataset.id]; if (px) { el.style.height = px + 'px'; el.classList.add('fixed'); } }
    const fit = el => { if (stack) el.style.gridRowEnd = 'span ' + rowSpan(el.offsetHeight); el.classList.toggle('scrolls', (grid.classList.contains('capped') || el.classList.contains('fixed')) && el.scrollHeight > el.clientHeight + 1); };
    for (const el of grid.children) fit(el);
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(es => es.forEach(e => fit(e.target))); for (const el of grid.children) ro.observe(el); }
  }
  function render() {
    if (dead) return;
    const lay = editing ? draft : norm(stored());
    const frag = [];
    app.setToolbar(toolbar());
    if (!app.instances().length) { root.replaceChildren(firstRun()); return; }
    const c = ctx(); c.layout = lay;
    const grid = h('div', { class: 'grid' + (editing ? ' editing-grid' : '') });
    for (const id of L.visible(lay)) { const it = items().find(i => i.id === id); if (!it) continue;
      const el = it.view === 'search' ? searchEl(it.insts, c, it.id) : it.view === 'appupdates' ? updatesEl(it.insts, c, it.id) : it.combined ? combinedEl(it.insts, c, it.id) : it.link ? linkEl(it.inst, c, it.id) : widgetEl(it.inst, c, it.view, it.id);
      if (editing) addHandles(el, grid, { height: px => { draft = L.setHeight(draft, it.id, px); render(); }, size: s => { draft = L.setSize(draft, it.id, s); render(); } });
      grid.append(el); }
    if (editing) wireDnD(grid);
    const dsh = curDash();
    if (dsh && !L.visible(lay).length) frag.push(h('div', { class: 'foot-note', style: { margin: '8px 0 16px' } }, editing ? 'Nothing here yet. Add widgets from the list below.' : 'This dashboard is empty. Use Edit layout to add widgets.'));
    frag.push(grid);
    if (editing && dsh) frag.push(addTray(lay, dsh));
    else if (editing && lay.hidden.length) frag.push(h('section', { class: 'tray' }, h('h3', { class: 'lt', style: { margin: 0 } }, 'Hidden widgets'), h('div', { class: 'chips' }, lay.hidden.map(id => { const it = items().find(x => x.id === id); return it && h('button', { class: 'btn sm', onclick: () => { draft = L.show(draft, id); render(); } }, '+ ' + itemTitle(it.inst, it.view, label(it.inst))); }))));
    const lk = links();
    if (lk.length && !editing && !dsh) frag.push(h('div', { class: 'tiles' }, lk.map(i => h('a', { class: 'tile', href: openUrl(i) || '#', target: app.state.settings.openInNewTab ? '_blank' : '_self', rel: 'noopener' }, icon(i, app.state.settings.iconStyle, 24), h('span', {}, label(i))))));
    const keep = search.el.contains(document.activeElement) ? document.activeElement : null;
    root.replaceChildren(...frag); sizeGrid(grid, lay); sync(); search.refresh(); keep?.focus();
    if (app.scrollTo) { const wid = app.scrollTo; app.scrollTo = null; const t = root.querySelector(`[data-id="${CSS.escape(wid)}"]`); if (t) { t.scrollIntoView({ block: 'start' }); flash(t); } }
  }
  function addTray(lay, d) {
    const pk = presetOf(d)?.key, missing = items().filter(i => !lay.order.includes(i.id) && (!pk || fitsPreset(i, pk))), dz = defaultSizes(app.instances());
    if (!missing.length) return h('section', { class: 'tray' }, h('div', { class: 'foot-note' }, pk ? `Every ${d.name} widget is already on this dashboard. Make a custom dashboard to mix in others.` : 'Every available widget is already on this dashboard.'));
    const by = new Map(); for (const it of missing) { const k = it.combined ? 'combined' : it.inst.id; by.set(k, [...(by.get(k) || []), it]); }
    const addOne = it => { draft = L.add(draft, it.id, dz[it.id]); };
    return h('section', { class: 'tray' }, h('h3', { class: 'lt', style: { margin: 0 } }, 'Add widget to ' + d.name),
      [...by.values()].map(list => h('div', { class: 'chips' }, list.map(it => h('button', { class: 'btn sm', onclick: () => { addOne(it); render(); } }, '+ ' + itemTitle(it.inst, it.view, label(it.inst)))),
        list.length > 1 ? h('button', { class: 'btn sm primary', title: 'Add every widget for ' + label(list[0].inst), onclick: () => { list.forEach(addOne); render(); } }, 'Add all ' + label(list[0].inst)) : null)));
  }
  function firstRun() {
    return h('div', { class: 'empty' }, h('img', { src: appIconSrc(128), 'data-appicon': 128, width: 64, height: 64, alt: '' }), h('h2', {}, 'Welcome to Labhub'),
      h('p', { class: 'muted' }, 'Add your first service to get widgets and links, or look around with sample data first. Nothing leaves your browser except requests to your own servers.'),
      h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', onclick: () => app.go('#/settings/new') }, 'Add a service'), h('button', { class: 'btn', onclick: async () => { app.state.settings.demo = true; await saveState(app.state); app.rebuild(); } }, 'Try demo mode')));
  }
  return {
    el: root, title: 'Dashboard',
    async mount() {
      keyh = e => { if (e.altKey || e.ctrlKey || e.metaKey || editing || /input|textarea|select/i.test(document.activeElement?.tagName)) return; const n = Number(e.key); const ids = [...(allShown(app.state) ? ['all'] : []), ...dashes().map(d => d.id)]; if (n >= 1 && n <= Math.min(9, ids.length)) switchTo(ids[n - 1]); };
      window.addEventListener('keydown', keyh);
      visH = () => { if (!document.hidden && !editing) for (const i of eligible()) if (isStale(cache[i.id], i)) refresh(i); };
      document.addEventListener('visibilitychange', visH);
      cache = await getCache(); if (app.state.settings.demo) cache = {}; render(); if (app.pendingEdit) { const d = allDashes().find(x => x.id === app.pendingEdit); app.pendingEdit = null; if (d) { editing = true; draft = norm(d.layout); render(); } } schedule(); await refreshAll(); pingLinks();
    },
    unmount() { dead = true; ro?.disconnect(); timers.forEach(clearInterval); if (keyh) window.removeEventListener('keydown', keyh); if (visH) document.removeEventListener('visibilitychange', visH); },
    refreshAll, switchTo
  };
}
