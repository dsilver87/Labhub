import { CHIP_SETS, counts, stacksOf, applyFilter, normFilter } from '../lib/listfilter.js';
import { h, icon, svg, posterURL } from './dom.js';
import { label, openUrl, SERVICES } from '../lib/services.js';
import { ago } from '../lib/format.js';
import { SIZES } from '../lib/layout.js';
import { errLabel, sentence } from '../lib/status.js';
import { viewData, itemTitle, UPDATES_TITLE } from '../lib/views.js';
import { UPDATE_VIEW } from '../lib/presets.js';

function poster(inst, row, st) {
  const el = h('div', { class: 'poster', 'aria-hidden': 'true' }, (row.title || '?')[0]);
  if (row.poster && inst.posters && !st.demo) posterURL(inst, { path: row.poster, auth: row.posterAuth }).then(u => { el.textContent = ''; el.replaceWith(Object.assign(h('img', { class: 'poster', src: u, alt: '' }))); }).catch(() => {});
  return el;
}
// The progress bar; a label (the used percentage) sits at its end, in the bar's colour.
function barEl(row) {
  const bar = h('div', { class: 'bar' + (row.progressTone ? ' bt-' + row.progressTone : '') }, h('i', { style: { width: Math.min(100, row.progress) + '%' } }));
  return row.progressLabel ? h('div', { class: 'barrow' }, bar, h('span', { class: 'bl tone-' + (row.progressTone || 'none') }, row.progressLabel)) : bar;
}
function rowEl(inst, row, ctx) {
  // A gauge row (volume): name and status on one line, then the sub text, then a full-width bar, so a message never changes the bar.
  if (row.progressLabel) return h('div', { class: 'item vol' }, h('div', { class: 'tx' },
    h('div', { class: 'vtop' }, h('div', { class: 'ti', title: row.title }, row.title), row.right ? h('span', { class: 'chip pill pill-' + (row.tone || 'warn') }, row.right) : null),
    row.sub ? h('div', { class: 'su' }, row.sub) : null, barEl(row)));
  const hasPoster = 'poster' in row || inst.type === 'seerr';
  const run = (a, id) => async e => { const btn = e.currentTarget; btn.disabled = true; if ((await ctx.act(inst, id, a.key, a.confirm)) === false) btn.disabled = false; };
  const btns = row.actions ? h('div', { class: 'acts' }, row.actions.map(a => h('button', { class: 'btn sm' + (a.primary ? ' primary' : '') + (a.danger ? ' danger' : ''), onclick: run(a, row.id) }, a.label))) : null;
  // A short status word with a tone (ok, up, down, running...) is a pill, like the rest of Labhub, instead of loose coloured text.
  const WORD = { ok: 'ok', up: 'ok', running: 'ok', online: 'ok', healthy: 'ok', normal: 'ok', down: 'bad', offline: 'bad', stopped: 'bad', failed: 'bad', critical: 'bad', pending: 'warn', paused: 'warn', maintenance: 'warn', degraded: 'warn', warning: 'warn', attention: 'warn', unknown: 'warn' };
  const word = String(row.right || '').trim().toLowerCase(), pillOf = row.pill || WORD[word] || null;
  const rt = 'rt' + (row.tone ? ' tone-' + row.tone : ''), lab = row.right ? (pillOf ? h('span', { class: 'chip pill pill-' + pillOf }, row.right) : h('span', { class: rt }, row.right)) : null;
  const right = btns && lab ? h('div', { class: 'acts', style: { alignItems: 'center' } }, ...(pillOf ? [btns, lab] : [lab, btns])) : btns || lab;
  return h('div', { class: 'item' }, hasPoster ? poster(inst, row, ctx) : null,
    h('div', { class: 'tx' }, h('div', { class: 'ti', title: row.title }, row.title), row.sub || row.badge ? h('div', { class: 'su' }, row.sub, row.badge ? h('span', { class: 'chip pill pill-acc' }, row.badge) : null) : null,
      row.progress != null ? barEl(row) : null), right);
}
// The service's own warnings (e.g. an indexer it can't reach). Quiet when there are none.
function healthEl(list) {
  const shown = list.slice(0, 3), more = list.length - shown.length;
  return h('div', { class: 'hlth', role: 'status' }, shown.map(x => h('div', { class: 'state ' + (x.type === 'error' ? 'bad' : x.type === 'notice' ? 'info' : 'warn') }, x.message || x.source)), more > 0 ? h('div', { class: 'sm muted' }, `+${more} more in the service's own health page`) : null);
}
// Widget header: grip, title, then either the open link or (in edit mode) size and hide controls.
// In Edit layout, controls that are hidden while editing keep their space, so a widget is the same height as it is live.
const ghost = (ctx, el) => { if (ctx.editing) { el.style.visibility = 'hidden'; el.setAttribute('aria-hidden', 'true'); el.inert = true; } return el; };
// A failed service shows a small red pill in the header (the widget keeps its height); click it for the reason and a Retry.
const ERR_OPEN = new Set(); // widgets whose reason popover is open; it survives the redraw after a refresh
function errPill(ctx, wid, insts, err) {
  const wrap = h('span', { class: 'errwrap' }), msg = `${sentence(err.text)}${err.hasData ? ' Showing last data.' : ''}`;
  const pop = () => h('div', { class: 'errpop', role: 'status' }, h('b', {}, errLabel(err.kind)), h('div', {}, msg), ctx.refresh ? h('button', { class: 'btn sm', type: 'button', onclick: () => { ERR_OPEN.delete(wid); wrap.querySelector('.errpop')?.remove(); ctx.refresh(insts); } }, 'Retry') : null);
  const close = e => { if (!wrap.isConnected) { document.removeEventListener('click', close, true); return; } if (!wrap.contains(e.target)) { ERR_OPEN.delete(wid); wrap.querySelector('.errpop')?.remove(); document.removeEventListener('click', close, true); } };
  const btn = h('button', { class: 'chip pill pill-bad errpill', type: 'button', title: msg, 'aria-label': `${errLabel(err.kind)}. ${msg}`, 'aria-haspopup': 'true', onclick: () => {
    if (ERR_OPEN.has(wid)) { ERR_OPEN.delete(wid); wrap.querySelector('.errpop')?.remove(); return; }
    ERR_OPEN.add(wid); wrap.append(pop()); setTimeout(() => document.addEventListener('click', close, true), 0);
  } }, err.kind === 'auth' ? 'Sign-in' : err.kind === 'timeout' ? 'Timeout' : 'Error');
  wrap.append(btn);
  if (ERR_OPEN.has(wid)) { wrap.append(pop()); setTimeout(() => document.addEventListener('click', close, true), 0); }
  return wrap;
}
function headEl(ctx, wid, size, ic, title, link, extra, insts = [], ts = 0, err = null) {
  const spin = insts.some(i => ctx.busy?.has(i.id));
  const rbtn = !ctx.editing && ctx.refresh && !ctx.demo ? h('button', { class: 'btn sm iconbtn' + (spin ? ' spin' : ''), type: 'button', 'aria-label': 'Refresh', title: 'Refresh', disabled: spin ? true : null, onclick: () => ctx.refresh(insts) }, svg('refresh', 14)) : null;
  return h('header', { class: 'compact' },
    ctx.editing ? h('span', { class: 'grip', draggable: 'true', title: 'Drag to reorder', 'aria-label': 'Drag to reorder' }, svg('grip')) : null,
    h('h2', {}, ic, h('span', { class: 't' }, title)), extra || null,
    ctx.editing ? [h('span', { class: 'seg', role: 'group', 'aria-label': 'Size' }, SIZES.map(s => h('button', { type: 'button', class: s === size ? 'on' : '', 'aria-label': 'Size ' + s, 'aria-pressed': s === size, onclick: () => ctx.setSize(wid, s) }, s))),
      h('button', { class: 'btn sm', type: 'button', 'aria-label': ctx.hideLabel || 'Hide', title: ctx.hideLabel || 'Hide', onclick: () => ctx.hide(wid) }, svg(ctx.hideLabel ? 'x' : 'eyeoff'))]
      : [err ? errPill(ctx, wid, insts, err) : null, ts ? h('span', { class: 'upd', title: 'Updated ' + ago(ts) }, ago(ts).replace(/ ago$/, '')) : null, rbtn, link]);
}
// A small tile for services that have no data to show: icon, name and an Open link.
export function linkEl(inst, ctx, wid) {
  const size = ctx.layout.sizes[wid] || 'S', c = { ...ctx, refresh: null }, url = openUrl(inst);
  let host = ''; try { host = new URL(url).host; } catch { /* not a URL */ }
  return h('section', { class: `w ${size}${st.error && d ? ' stale' : ''}`, 'data-id': wid, 'aria-label': label(inst) },
    headEl(c, wid, size, icon(inst, ctx.settings.iconStyle, 18), label(inst), url ? h('a', { class: 'sm', href: url, target: ctx.settings.openInNewTab ? '_blank' : '_self', rel: 'noopener' }, 'Open ↗') : null, null, []),
    host ? h('div', { class: 'foot-note' }, host) : null);
}
// The Dockhand container list: status chips, a name filter and a stack picker over a scrolling list.
// Typing only redraws the list, so the box keeps focus through refreshes (the text is kept per widget).
const FQ = new Map(), FT = new Map();
function containerList(inst, x, ctx, wid, slot, kind = 'containers') {
  const CHIPS = CHIP_SETS[kind] || CHIP_SETS.containers, noun = kind === 'hosts' ? 'hosts' : kind === 'series' ? 'series' : 'containers';
  const saved = normFilter(ctx.settings.listFilter?.[wid]), all = x.rows, stacks = stacksOf(all), cnt = counts(all), f = { ...saved, q: FQ.get(wid) || '' };
  if (f.stack && !stacks.includes(f.stack)) f.stack = '';
  const save = () => ctx.setSetting('listFilter', { ...(ctx.settings.listFilter || {}), [wid]: { chip: f.chip, stack: f.stack } });
  const title = h('div', { class: 'lt' }), list = h('div', { class: 'list fscroll' });
  const chips = h('span', { class: 'seg', role: 'group', 'aria-label': 'Show ' + noun });
  const drawChips = () => chips.replaceChildren(...CHIPS.filter(([k]) => k === 'all' || k === f.chip || cnt[k]).map(([k, t]) => h('button', { type: 'button', class: k === f.chip ? 'on' : '', 'aria-pressed': k === f.chip, onclick: () => { f.chip = k; save(); } }, `${t} ${cnt[k]}`)));
  const fill = () => {
    const rows = applyFilter(all, f), n = rows.filter(r => r.badge).length, plain = f.chip === 'all' && !f.q.trim() && !f.stack;
    title.textContent = `${x.title || noun} · ${rows.length === all.length ? all.length : `${rows.length} of ${all.length}`}`;
    list.replaceChildren(...(rows.length ? rows.map(r => rowEl(inst, r, ctx)) : [h('div', { class: 'foot-note' }, 'Nothing matches this filter.')]));
    slot.replaceChildren(...(ctx.editing || !n ? [] : [h('button', { class: 'btn sm', type: 'button', onclick: async e => { const b = e.currentTarget; b.disabled = true; if ((await ctx.act(inst, rows.filter(r => r.badge).map(r => `${r.id}|${r.title}`).join(','), 'update-many', `Update ${n} container${n === 1 ? '' : 's'}? Each pulls its new image and is recreated.`)) === false) b.disabled = false; } }, plain ? `Update all (${n})` : `Update ${n} shown`)]));
  };
  const input = h('input', { class: 'field', type: 'search', placeholder: 'Filter ' + noun, 'aria-label': 'Filter ' + noun, autocomplete: 'off', spellcheck: 'false', value: f.q, oninput: e => { f.q = e.target.value; FQ.set(wid, f.q); FT.set(wid, Date.now()); fill(); } });
  const sel = stacks.length > 1 ? h('select', { class: 'field', 'aria-label': 'Stack', onchange: e => { f.stack = e.target.value; save(); } }, [['', 'All stacks'], ...stacks.map(t => [t, t])].map(([v, t]) => h('option', { value: v, selected: v === f.stack ? true : null }, t))) : null;
  drawChips(); fill();
  if (Date.now() - (FT.get(wid) || 0) < 4000) setTimeout(() => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }, 0);
  return h('div', { class: 'list' }, title, h('div', { class: 'srch-head' }, chips, input, sel), list);
}
export function widgetEl(inst, ctx0, view = null, wid = inst.id) {
  const ctx = { ...ctx0, act: (i, id, k, c) => ctx0.act(i, id, k, c, wid) };
  const st = ctx.cache[inst.id] || {}, size = ctx.layout.sizes[wid] || 'M';
  // The service name is the link to the service itself; the cog goes to its settings.
  const ttl = itemTitle(inst, view, label(inst)), url = openUrl(inst);
  const head = headEl(ctx, wid, size, icon(inst, ctx.settings.iconStyle, 18), url && !ctx.editing ? h('a', { class: 'tl', href: url, target: ctx.settings.openInNewTab ? '_blank' : '_self', rel: 'noopener', title: `Open ${label(inst)}` }, ttl) : ttl,
    ctx.editing ? null : h('a', { class: 'btn sm iconbtn', href: '#/settings/' + inst.id, 'aria-label': `Settings for ${label(inst)}`, title: 'Settings' }, svg('cog', 14)), null, [inst], st.ts, st.error ? { kind: st.kind, text: st.error, hasData: !!st.data } : null);
  const body = [];
  const d = viewData(inst, view, st.data);
  if (st.error && !d) body.push(h('div', { class: 'state bad' }, h('b', {}, errLabel(st.kind) + '. '), sentence(st.error))); // with last data the header pill says it, so the body keeps its height
  if (d) {
    if (d.health?.length) body.push(healthEl(d.health));
    if (d.stats?.length) body.push(h('div', { class: 'stats' }, d.stats.map(s => h('div', { class: 'stat' }, h('div', { class: 'v tone-' + (s.tone || 'none') }, s.v), h('div', { class: 'k' }, s.k)))));
    const fl = d.filter || (d.extra || []).some(x => x.filter), slot = fl ? h('span', { class: 'upd-slot' }) : null;
    if (d.filter && d.rows?.length) body.push(containerList(inst, { rows: d.rows, title: d.listTitle }, ctx, wid, slot, d.filter));
    else if (d.rows?.length) body.push(h('div', { class: 'list' }, d.listTitle ? h('div', { class: 'lt' }, d.listTitle) : null, d.rows.map(r => rowEl(inst, r, ctx))));
    else if (d.listTitle && !st.error) body.push(h('div', { class: 'foot-note' }, 'Nothing to show.'));
    for (const x of d.extra || []) if (x.rows?.length) body.push(x.filter ? containerList(inst, x, ctx, wid, slot, x.filter) : h('div', { class: 'list' }, h('div', { class: 'lt' }, x.title), x.rows.map(r => rowEl(inst, r, ctx))));
    if (d.controls?.length) body.push(ghost(ctx, h('div', { class: 'acts ctl', role: 'group', 'aria-label': 'Controls' }, (fl ? d.controls.filter(c => c.key !== 'update-all') : d.controls).map(c => h('button', { class: 'btn sm' + (c.danger ? ' danger' : ''), onclick: async e => { const btn = e.currentTarget; btn.disabled = true; if ((await ctx.act(inst, null, c.key, c.confirm)) === false) btn.disabled = false; } }, c.label)), slot)));
    if (d.foot) body.push(h('div', { class: 'foot-note' }, d.foot));
  } else if (!st.error) body.push(h('div', { class: 'state load' }, 'Loading…'));
  if (st.notice && (!st.notice.wid || st.notice.wid === wid)) body.push(h('div', { class: 'state ' + (st.notice.bad ? 'bad' : 'note'), role: 'status' }, st.notice.text));
  const w = h('section', { class: `w ${size}`, 'data-id': wid, 'aria-label': itemTitle(inst, view, label(inst)) }, head, body);
  return w;
}

// Merge Sonarr and Radarr upcoming into one dated list. Pure, so it can be tested.
export function mergeUpcoming(sources, cache) {
  const rows = [], errors = [];
  for (const inst of sources) {
    const st = cache[inst.id] || {};
    if (st.error) errors.push({ inst, text: st.error });
    for (const r of st.data?.upcoming || st.data?.rows || []) rows.push({ ...r, inst, kind: inst.type });
  }
  rows.sort((a, b) => (a.when ? Date.parse(a.when) : Infinity) - (b.when ? Date.parse(b.when) : Infinity));
  return { rows, errors };
}
const KIND = { sonarr: 'TV', radarr: 'Film' };
export const DAY_CHOICES = [7, 14, 30, 0];
// kind: 'both' | 'sonarr' | 'radarr'; days: 0 = everything loaded. Undated rows are kept.
export function filterUpcoming(rows, kind = 'both', days = 0, now = Date.now()) {
  return rows.filter(r => (kind === 'both' || r.kind === kind) && (!days || !r.when || Date.parse(r.when) <= now + days * 864e5));
}
function dayChip(r) { return r.right || ''; }
// One widget for several Sonarr/Radarr services: List or Posters, chosen in the header and remembered.
export function combinedEl(sources, ctx, wid) {
  const size = ctx.layout.sizes[wid] || 'XL', mode = ctx.settings.upcomingMode === 'posters' ? 'posters' : 'list';
  const merged = mergeUpcoming(sources, ctx.cache), errors = merged.errors;
  const kind = ['sonarr', 'radarr'].includes(ctx.settings.upcomingKind) ? ctx.settings.upcomingKind : 'both';
  const days = DAY_CHOICES.includes(ctx.settings.upcomingDays) ? ctx.settings.upcomingDays : 0;
  const rows = filterUpcoming(merged.rows, kind, days);
  const loading = sources.some(i => !ctx.cache[i.id]?.data && !ctx.cache[i.id]?.error);
  const set = m => () => ctx.setSetting('upcomingMode', m);
  const toggle = h('span', { class: 'seg', role: 'group', 'aria-label': 'View' }, [['list', 'List'], ['posters', 'Posters']].map(([k, t]) => h('button', { type: 'button', class: k === mode ? 'on' : '', 'aria-pressed': k === mode, onclick: set(k) }, t)));
  const names = [...new Set(sources.map(i => i.type))];
  const ic = sources.length ? h('span', { class: 'icpair' }, sources.map(i => icon(i, ctx.settings.iconStyle, 18))) : null;
  const hasKinds = names.length > 1;
  const filters = ghost(ctx, h('div', { class: 'acts', style: { alignItems: 'center', marginBottom: '8px' } },
    hasKinds ? h('span', { class: 'seg', role: 'group', 'aria-label': 'Show' }, [['both', 'Both'], ['sonarr', 'TV'], ['radarr', 'Film']].map(([k, t]) => h('button', { type: 'button', class: k === kind ? 'on' : '', 'aria-pressed': k === kind, onclick: () => ctx.setSetting('upcomingKind', k) }, t))) : null,
    h('select', { class: 'field sm', 'aria-label': 'Days ahead', onchange: e => ctx.setSetting('upcomingDays', +e.target.value) }, DAY_CHOICES.map(n => h('option', { value: n, selected: n === days ? true : null }, n ? `Next ${n} days` : 'All loaded')))));
  const body = filters ? [filters] : [];
  for (const e of errors) body.push(h('div', { class: 'state bad' }, h('b', {}, label(e.inst) + ': '), e.text));
  if (rows.length) {
    if (mode === 'posters') body.push(h('div', { class: 'pgrid' }, rows.map(r => h('div', { class: 'pcard', title: `${r.title}${r.sub ? ' · ' + r.sub : ''}` },
      h('div', { class: 'pimg' }, poster(r.inst, r, ctx), h('span', { class: 'chip kind-' + r.kind }, KIND[r.kind]), r.right ? h('span', { class: 'when' }, dayChip(r)) : null),
      h('div', { class: 'ti' }, r.title), r.sub ? h('div', { class: 'su' }, r.sub) : null))));
    else body.push(h('div', { class: 'list' }, rows.map(r => h('div', { class: 'item' }, poster(r.inst, r, ctx),
      h('div', { class: 'tx' }, h('div', { class: 'ti', title: r.title }, r.title), r.sub ? h('div', { class: 'su' }, r.sub) : null),
      h('span', { class: 'chip tagcol kind-' + r.kind }, KIND[r.kind]), h('span', { class: 'rt cdate' }, r.right || ''), ))));
  } else if (loading) body.push(h('div', { class: 'state load' }, 'Loading…'));
  else if (!errors.length) body.push(h('div', { class: 'foot-note' }, merged.rows.length ? 'Nothing matches these filters.' : 'Nothing upcoming.'));
  const w = h('section', { class: `w ${size}`, 'data-id': wid, 'aria-label': 'Upcoming · Sonarr + Radarr' }, headEl(ctx, wid, size, ic, 'Upcoming · ' + names.map(n => n === 'sonarr' ? 'Sonarr' : 'Radarr').join(' + '), null, ctx.editing ? null : toggle, sources), body);
  return w;
}


// Updates for the apps themselves (Dockhand, Synology DSM and its packages, UniFi firmware), grouped by service name. Pure, so it can be tested.
// `groups` are every service that was read: those with pending rows or an error first, then up-to-date ones (`ok`) with a single green row.
// `unchecked` were read but report nothing (their update check is off). `at` is when the answer was last checked.
export function collectAppUpdates(sources, cache) {
  const groups = [], ok = [], current = [], unchecked = []; let pending = 0, loading = false;
  for (const inst of sources) {
    const st = cache[inst.id] || {}, list = st.data?.appUpdates, at = st.data?.appChecked || st.ts || 0;
    if (!st.data && !st.error) { loading = true; continue; }
    if (list?.length) { pending += list.reduce((n, x) => n + (x.count || 1), 0); groups.push({ inst, rows: list, error: st.error || '', kind: st.kind, at }); }
    else if (st.error) groups.push({ inst, rows: [], error: st.error, kind: st.kind, at });
    else if (list) { current.push(inst); ok.push({ inst, rows: [{ id: 'ok', title: inst.type === 'unifi' ? 'All devices up to date' : 'Up to date', right: 'up to date', pill: 'ok' }], error: '', ok: true, at }); }
    else unchecked.push(inst);
  }
  return { groups: [...groups, ...ok], current, unchecked, pending, loading };
}
export function updatesEl(sources, ctx, wid) {
  const size = ctx.layout.sizes[wid] || 'M', r = collectAppUpdates(sources, ctx.cache), ic = h('span', { class: 'icpair' }, svg('updates', 18));
  const names = list => list.map(label).join(', '), body = [];
  for (const g of r.groups) {
    const view = UPDATE_VIEW[g.inst.type], nm = h('span', { class: 'svcname' }, label(g.inst));
    // The service name is the link to its own Updates widget (rows are plain text).
    if (view && ctx.goto && !ctx.editing) { const go = () => ctx.goto(g.inst, view); nm.classList.add('clk'); nm.setAttribute('role', 'link'); nm.tabIndex = 0; nm.title = `Show ${label(g.inst)} updates`; nm.onclick = go; nm.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; }
    body.push(h('div', { class: 'svchead' }, nm, g.at && !g.error ? h('span', { class: 'svcat' }, 'checked ' + ago(g.at)) : null));
    const rows = g.rows.map(x => {
      return rowEl(g.inst, x, ctx);
    });
    if (g.error) rows.push(rowEl(g.inst, { id: 'err', title: sentence(g.error), sub: g.rows.length ? 'showing the last result' : "couldn't check", right: errLabel(g.kind), pill: 'bad' }, ctx));
    body.push(h('div', { class: 'list' }, rows));
  }
  if (r.loading && !r.groups.length) body.push(h('div', { class: 'state load' }, 'Loading…'));
  else if (!r.groups.length) body.push(h('div', { class: 'foot-note' }, 'Nothing to check yet.'));
  if (r.unchecked.length) body.push(h('div', { class: 'foot-note', style: { marginTop: '10px' } }, `Not checked (turned off or unreadable): ${names(r.unchecked)}`));
  const issues = r.groups.some(g => !g.ok), pill = r.pending ? h('span', { class: 'chip pill pill-warn' }, `${r.pending} pending`) : issues || !r.current.length ? null : h('span', { class: 'chip pill pill-ok' }, 'All current');
  return h('section', { class: `w ${size}`, 'data-id': wid, 'aria-label': UPDATES_TITLE }, headEl(ctx, wid, size, ic, UPDATES_TITLE, null, pill, sources), body);
}

// Search and add titles. The panel itself lives in the dashboard (ctx.search) so it survives redraws.
export function searchEl(sources, ctx, wid) {
  const size = ctx.layout.sizes[wid] || 'M', ic = h('span', { class: 'icpair' }, sources.slice(0, 3).map(i => icon(i, ctx.settings.iconStyle, 18)));
  return h('section', { class: `w ${size}`, 'data-id': wid, 'aria-label': 'Search and add' }, headEl({ ...ctx, refresh: null }, wid, size, ic, 'Search and add', null, null, []),
    ctx.editing ? h('div', { class: 'foot-note' }, 'Search and add titles through Sonarr, Radarr or Seerr, or search Prowlarr indexers.') : ctx.search.el);
}
