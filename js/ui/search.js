// Search and add: one panel used by the Search widget and the Ctrl K dialog. Its DOM is created once and keeps its own
// state, so a dashboard redraw (refresh timers, resizing) never wipes the box or the results.
import { h, posterURL } from './dom.js';
import { label } from '../lib/services.js';
import { saveState } from '../lib/store.js';
import { isArr, kindOf, searchArr, searchSeerr, searchProwlarr, grabRelease, prowlarrOptions, PROWLARR_CATS, addOptions, pickDefaults, addArr, requestSeerr, MONITOR_TV, MONITOR_MOVIE, SERIES_TYPES, arrange, normView, SORTS, KINDS, MIN_AVAILABILITY } from '../lib/search.js';
import { bytes } from '../lib/format.js';

export const searchEnv = app => ({ instances: () => app.instances(), settings: () => app.state.settings,
  saveDefaults: async (type, vals) => { const s = app.state.settings; s.addDefaults = { ...(s.addDefaults || {}), [type]: vals }; await saveState(app.state); },
  view: () => normView(app.state.settings.searchView), setView: async v => { app.state.settings.searchView = normView(v); await saveState(app.state); },
  setVia: async v => { app.state.settings.searchVia = v; await saveState(app.state); } });
const searchable = i => isArr(i) || i.type === 'seerr' || i.type === 'prowlarr';
export const canSearch = instances => instances.some(searchable);
const DEMO_REL = [['Dune.Part.Two.2024.2160p.WEB-DL', 'NZBgeek', 'usenet', 18.4e9, '2d', null], ['Dune.Part.Two.2024.1080p.BluRay.x265', 'Torrent indexer', 'torrent', 6.2e9, '9d', 412]];
const DEMO = [['Dune: Part Two', 2024, 'movie', 'Available'], ['Dune: Prophecy', 2024, 'tv', ''], ['Dune', 2021, 'movie', '']];

export function createSearch(env) {
  let term = '', results = [], busy = false, errs = [], seq = 0, timer = null, open = null, cat = '', proto = '', idxId = '', popts = null, ploading = false;
  const optCache = new Map(), forms = new Map(), notes = new Map(), pending = new Set();
  const input = h('input', { class: 'field', type: 'search', placeholder: 'Search movies and shows', 'aria-label': 'Search movies and shows', autocomplete: 'off', spellcheck: 'false' });
  const slot = h('span', { class: 'srch-via' }), head = h('div', { class: 'srch-head' }, input, slot), list = h('div', { class: 'srch-list', 'aria-live': 'polite' });
  const mkSel = (lab, on) => h('select', { class: 'field', 'aria-label': lab, onchange: e => on(e.target.value) });
  const catSel = mkSel('Category', v => { cat = v; run(); }), idxSel = mkSel('Indexer', v => { idxId = v; run(); }), protoSel = mkSel('Protocol', v => { proto = v; const reset = popts && idxId && !popts.indexers.some(x => String(x.id) === idxId && (!proto || x.protocol === proto)); if (reset) idxId = ''; fillFilters(); if (reset) run(); else draw(); });
  const filt = h('div', { class: 'srch-head' }, catSel, idxSel, protoSel);
  const fill = (sel, opts, val) => { sel.replaceChildren(...opts.map(([v, t]) => h('option', { value: v, selected: String(v) === String(val) ? true : null }, t))); };
  function fillFilters() {
    const o = popts, both = o && new Set(o.indexers.map(i => i.protocol)).size > 1;
    fill(catSel, o ? o.cats : PROWLARR_CATS, cat);
    idxSel.hidden = !(o && o.indexers.length > 1); if (o) fill(idxSel, [['', 'All indexers'], ...o.indexers.filter(i => !proto || i.protocol === proto).map(i => [String(i.id), i.name])], idxId);
    protoSel.hidden = o ? !both : false; fill(protoSel, [['', 'Torrent and Usenet'], ['torrent', 'Torrent'], ['usenet', 'Usenet']], proto);
  }
  async function loadProwlarr() {
    if (popts || ploading || env.settings().demo) return; const i = prowl()[0]; if (!i) return; ploading = true;
    try { popts = await prowlarrOptions(i); ploading = false; } catch { popts = null; } // on failure the built-in categories stay and it is not retried until reopened
    if (popts) { if (!popts.cats.some(c => c[0] === cat)) cat = ''; if (!popts.indexers.some(x => String(x.id) === idxId)) idxId = ''; } fillFilters();
  }
  fillFilters();
  // How results are shown (type, order, hide what you own). Saved, so it is how you left it next time.
  const setView = p => { const v = { ...env.view(), ...p }; env.setView?.(v); draw(); };
  const kindSeg = h('span', { class: 'seg', role: 'group', 'aria-label': 'Show' });
  const sortSel = h('select', { class: 'field', 'aria-label': 'Order by', onchange: e => setView({ sort: e.target.value }) }, SORTS.map(([v, t]) => h('option', { value: v }, 'Order: ' + t)));
  const libChk = h('input', { type: 'checkbox', onchange: e => setView({ hideLib: e.target.checked }) });
  const vrow = h('div', { class: 'srch-head' }, kindSeg, sortSel, h('label', { class: 'chk' }, libChk, 'Hide in library'));
  const el = h('div', { class: 'srch' }, head, vrow, filt, list);
  const insts = () => env.instances().filter(searchable);
  const arrs = () => insts().filter(isArr), seerrs = () => insts().filter(i => i.type === 'seerr'), prowl = () => insts().filter(i => i.type === 'prowlarr');
  const modes = () => [arrs().length && 'arr', seerrs().length && 'seerr', prowl().length && 'prowlarr'].filter(Boolean);
  const via = () => { const v = env.settings().searchVia, m = modes(); return m.includes(v) ? v : m[0] || 'arr'; };
  const sources = () => (via() === 'arr' ? ['sonarr', 'radarr'].map(t => arrs().find(i => i.type === t)).filter(Boolean) : via() === 'seerr' ? seerrs().slice(0, 1) : prowl().slice(0, 1));

  async function run() {
    const q = term.trim(), my = ++seq;
    if (q.length < 2) { results = []; errs = []; busy = false; draw(); return; }
    busy = true; errs = []; draw();
    if (env.settings().demo) { results = via() === 'prowlarr' ? DEMO_REL.map(d => ({ key: 'demo:' + d[0], via: 'prowlarr', demo: true, title: d[0], indexer: d[1], protocol: d[2], size: d[3], age: d[4], seeders: d[5], leechers: null, guid: d[0], indexerId: 0, infoUrl: '', inst: prowl()[0] || {} }))
      : DEMO.filter(d => d[0].toLowerCase().includes(q.toLowerCase())).map(d => ({ key: 'demo:' + d[0], via: 'demo', kind: d[2], title: d[0], year: d[1], poster: '', status: d[3], inLibrary: !!d[3], inst: insts()[0] || {} })); busy = false; draw(); return; }
    const src = sources(), got = await Promise.allSettled(src.map(i => (via() === 'arr' ? searchArr(i, q) : via() === 'seerr' ? searchSeerr(i, q) : searchProwlarr(i, q, { cat, indexer: idxId }))));
    if (my !== seq) return;
    results = got.flatMap(g => (g.status === 'fulfilled' ? g.value : [])); errs = got.map((g, n) => (g.status === 'rejected' ? `${label(src[n])}: ${g.reason.message}` : null)).filter(Boolean);
    busy = false; draw();
  }
  input.addEventListener('input', () => { term = input.value; clearTimeout(timer); timer = setTimeout(run, 350); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(timer); run(); } else if (e.key === 'Escape' && term) { e.preventDefault(); e.stopPropagation(); input.value = term = ''; run(); } });

  function poster(r) {
    if (r.poster && r.via === 'arr') return h('img', { class: 'poster', alt: '', loading: 'lazy', src: r.poster });
    const el = h('div', { class: 'poster', 'aria-hidden': 'true' }, (r.title || '?')[0]);
    if (r.poster && r.via === 'seerr') posterURL(r.inst, { path: r.poster }).then(u => { if (u) el.replaceWith(h('img', { class: 'poster', alt: '', src: u })); }).catch(() => {});
    return el;
  }
  const pill = (t, cls = '') => h('span', { class: 'spill ' + cls }, t);
  const sub = r => [r.year, r.kind === 'tv' && r.seasons ? `${r.seasons} season${r.seasons === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
  const chip = r => h('span', { class: 'chip tagcol kind-' + (r.kind === 'tv' ? 'sonarr' : 'radarr') }, r.kind === 'tv' ? 'TV' : 'Film');

  async function openForm(r) {
    open = open === r.key ? null : r.key; draw(); if (!open) return;
    const i = (forms.get(r.key) || {}).inst || r.inst; await loadOpts(r, i);
  }
  async function loadOpts(r, inst) {
    let o = optCache.get(inst.id);
    if (!o) { try { o = await addOptions(inst); optCache.set(inst.id, o); } catch (e) { notes.set(r.key, { bad: true, text: `Couldn't read options: ${e.message}` }); draw(); return; } }
    const f = forms.get(r.key);
    if (!f || f.inst.id !== inst.id) forms.set(r.key, { inst, ...pickDefaults(inst.type, env.settings().addDefaults?.[inst.type], o) });
    draw();
  }
  function form(r) {
    const f = forms.get(r.key), o = f && optCache.get(f.inst.id), tv = r.kind === 'tv';
    if (!f || !o) return h('div', { class: 'sform foot-note' }, notes.get(r.key)?.bad ? notes.get(r.key).text : 'Loading options…');
    const sel = (lab, key, opts, conv = x => x) => h('label', { class: 'sf' }, h('span', {}, lab), h('select', { class: 'field', onchange: e => { f[key] = conv(e.target.value); } }, opts.map(([v, t]) => h('option', { value: v, selected: String(v) === String(f[key]) ? true : null }, t))));
    const chk = (lab, key) => h('label', { class: 'chk sfc' }, h('input', { type: 'checkbox', checked: f[key] ? true : null, onchange: e => { f[key] = e.target.checked; } }), lab);
    const same = arrs().filter(i => i.type === f.inst.type), busyAdd = pending.has(r.key);
    return h('div', { class: 'sform' },
      same.length > 1 ? h('label', { class: 'sf' }, h('span', {}, 'Add to'), h('select', { class: 'field', onchange: e => loadOpts(r, arrs().find(i => i.id === e.target.value)) }, same.map(i => h('option', { value: i.id, selected: i.id === f.inst.id ? true : null }, label(i))))) : null,
      sel('Root folder', 'root', o.roots.map(x => [x.path, x.free != null ? `${x.path} (${bytes(x.free)} free)` : x.path])),
      sel('Quality profile', 'profile', o.profiles.map(x => [x.id, x.name]), Number),
      sel('Monitor', 'monitor', tv ? MONITOR_TV : MONITOR_MOVIE),
      tv ? sel('Series type', 'seriesType', SERIES_TYPES) : sel('Minimum availability', 'minAvail', MIN_AVAILABILITY),
      tv ? chk('Season folders', 'seasonFolder') : null,
      o.tags.length ? h('div', { class: 'sf' }, h('span', {}, 'Tags'), h('div', { class: 'chips' }, o.tags.map(t => h('label', { class: 'chk sfc' }, h('input', { type: 'checkbox', checked: f.tags.includes(t.id) ? true : null, onchange: e => { f.tags = e.target.checked ? [...f.tags, t.id] : f.tags.filter(x => x !== t.id); } }), t.label)))) : null,
      chk(tv ? 'Start search for missing episodes' : 'Start search for the movie', 'search'),
      h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', type: 'button', disabled: busyAdd ? true : null, onclick: () => add(r) }, tv ? 'Add series' : 'Add movie'), h('button', { class: 'btn', type: 'button', onclick: () => { open = null; draw(); } }, 'Cancel')));
  }
  async function add(r) {
    const f = forms.get(r.key); pending.add(r.key); draw();
    try {
      const msg = env.settings().demo ? 'Demo mode: nothing was sent' : await addArr(f.inst, r, f, optCache.get(f.inst.id)?.languageId);
      notes.set(r.key, { text: msg }); if (!env.settings().demo) { r.inLibrary = true; open = null; await env.saveDefaults(f.inst.type, { root: f.root, profile: f.profile, monitor: f.monitor, seriesType: f.seriesType, seasonFolder: f.seasonFolder, minAvail: f.minAvail, search: f.search, tags: f.tags }); }
    } catch (e) { notes.set(r.key, { bad: true, text: e.message }); }
    pending.delete(r.key); draw();
  }
  async function request(r) {
    pending.add(r.key); draw();
    try { notes.set(r.key, { text: env.settings().demo ? 'Demo mode: nothing was sent' : await requestSeerr(r.inst, r) }); if (!env.settings().demo) r.status = 'Pending'; }
    catch (e) { notes.set(r.key, { bad: true, text: e.message }); }
    pending.delete(r.key); draw();
  }
  async function grab(r) {
    pending.add(r.key); draw();
    try { notes.set(r.key, { text: r.demo || env.settings().demo ? 'Demo mode: nothing was sent' : await grabRelease(r.inst, r) }); if (!r.demo && !env.settings().demo) r.sent = true; }
    catch (e) { notes.set(r.key, { bad: true, text: e.message }); }
    pending.delete(r.key); draw();
  }
  function releaseRow(r) {
    const n = notes.get(r.key), canAct = r.inst.controls || r.demo, tor = r.protocol === 'torrent';
    const meta = [r.indexer, r.size ? bytes(r.size) : '', r.age, tor && r.seeders != null ? `${r.seeders} seeders` : !tor ? 'Usenet' : ''].filter(Boolean).join(' · ');
    return h('div', { class: 'sres' }, h('div', { class: 'item' }, h('div', { class: 'poster', 'aria-hidden': 'true', style: { fontSize: '10px' } }, tor ? 'TOR' : 'NZB'),
      h('div', { class: 'tx' }, h('div', { class: 'ti', title: r.title }, r.title), h('div', { class: 'su' }, meta)),
      h('div', { class: 'acts' }, r.infoUrl ? h('a', { class: 'btn sm', href: r.infoUrl, target: '_blank', rel: 'noopener' }, 'Info') : null,
        r.sent ? pill('Sent', 'ok') : h('button', { class: 'btn sm primary', type: 'button', disabled: pending.has(r.key) ? true : null, onclick: () => (canAct ? grab(r) : (notes.set(r.key, { bad: true, text: 'Turn on Controls for this service in Settings to grab releases.' }), draw())) }, 'Grab'))),
      n ? h('div', { class: 'state ' + (n.bad ? 'bad' : 'note'), role: 'status' }, n.text) : null);
  }
  function row(r) {
    if (r.via === 'prowlarr') return releaseRow(r);
    const n = notes.get(r.key), canAct = r.inst.controls || r.via === 'demo';
    const right = r.via === 'arr' ? (r.inLibrary ? pill('In library', 'ok') : h('button', { class: 'btn sm primary', type: 'button', 'aria-expanded': open === r.key ? 'true' : 'false', onclick: () => (canAct ? openForm(r) : (notes.set(r.key, { bad: true, text: 'Turn on Controls for this service in Settings to add titles.' }), draw())) }, 'Add'))
      : r.status ? pill(r.status, r.status === 'Available' ? 'ok' : 'acc') : h('button', { class: 'btn sm primary', type: 'button', disabled: pending.has(r.key) ? true : null, onclick: () => (canAct ? request(r) : (notes.set(r.key, { bad: true, text: 'Turn on Controls for this service in Settings to request titles.' }), draw())) }, 'Request');
    return h('div', { class: 'sres' }, h('div', { class: 'item' }, poster(r), h('div', { class: 'tx' }, h('div', { class: 'ti', title: r.title }, r.title), h('div', { class: 'su' }, sub(r) + (r.via === 'arr' && arrs().filter(i => i.type === r.inst.type).length > 1 ? (sub(r) ? ' · ' : '') + label(r.inst) : ''))), chip(r), h('div', { class: 'acts' }, right)),
      n ? h('div', { class: 'state ' + (n.bad ? 'bad' : 'note'), role: 'status' }, n.text) : null, open === r.key ? form(r) : null);
  }
  function draw() {
    const v = via(), m = modes(), vw = env.view?.() || {}, shown = v === 'prowlarr' ? results.filter(r => !proto || r.protocol === proto) : arrange(results, vw);
    vrow.hidden = v === 'prowlarr' || !results.length; kindSeg.replaceChildren(...KINDS.map(([k, t]) => h('button', { type: 'button', class: k === (vw.kind || '') ? 'on' : '', 'aria-pressed': k === (vw.kind || ''), onclick: () => setView({ kind: k }) }, t)));
    sortSel.value = vw.sort || 'relevance'; libChk.checked = !!vw.hideLib;
    input.placeholder = v === 'prowlarr' ? 'Search indexers for releases' : 'Search movies and shows'; input.setAttribute('aria-label', input.placeholder); filt.hidden = v !== 'prowlarr'; if (v === 'prowlarr') loadProwlarr();
    slot.replaceChildren(...[m.length > 1 ? h('span', { class: 'seg', role: 'group', 'aria-label': 'Search through' }, [['arr', 'Sonarr / Radarr'], ['seerr', 'Seerr'], ['prowlarr', 'Prowlarr']].filter(x => m.includes(x[0])).map(([k, t]) => h('button', { type: 'button', class: k === v ? 'on' : '', 'aria-pressed': k === v ? 'true' : 'false', onclick: async () => { if (k === v) return; await env.setVia(k); results = []; open = null; if (term.trim().length > 1) run(); else draw(); } }, t))) : null].filter(Boolean));
    const kids = [];
    if (!insts().length) kids.push(h('div', { class: 'foot-note' }, 'Add a Sonarr, Radarr, Seerr or Prowlarr service to search.'));
    else if (busy) kids.push(h('div', { class: 'state load' }, 'Searching…'));
    for (const e of errs) kids.push(h('div', { class: 'state bad' }, e));
    if (!busy && shown.length) kids.push(...shown.map(row));
    else if (!busy && !errs.length && term.trim().length > 1) kids.push(h('div', { class: 'foot-note' }, results.length && v !== 'prowlarr' ? 'Nothing matches these filters. Change them above.' : 'No matches.'));
    else if (!term.trim() && insts().length) kids.push(h('div', { class: 'foot-note' }, v === 'arr' ? `Adds straight to ${sources().map(label).join(' and ')} with your choice of folder, profile and monitoring.` : v === 'seerr' ? 'Sends a request to Seerr using its defaults.' : 'Searches your indexers for releases. Grab sends one to the download client set up in Prowlarr, not through Sonarr or Radarr.'));
    list.replaceChildren(...kids);
  }
  draw();
  return { el, focus: () => input.focus(), reset: () => { input.value = term = ''; results = []; open = null; draw(); }, refresh: draw };
}
