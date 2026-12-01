// Settings -> a Sonarr, Radarr or Seerr service -> Search and add: view, change or clear the choices the add and request forms start from.
import { h } from './dom.js';
import { saveState } from '../lib/store.js';
import { requestAccess, hasAccess } from '../lib/api.js';
import { bytes } from '../lib/format.js';
import { addOptions, pickDefaults, pinnedOrLast, pinnedKeys, defKeys, MONITOR_TV, MONITOR_MOVIE, SERIES_TYPES, MIN_AVAILABILITY, seerrServers, seerrServer, pickSeerrServer, fillSeerr } from '../lib/search.js';

const sel = (lab, opts, val, on) => h('label', { class: 'sf' }, h('span', {}, lab), h('select', { class: 'field', onchange: e => on(e.target.value) }, opts.map(([v, t]) => h('option', { value: v, selected: String(v) === String(val) ? true : null }, t))));
const chk = (lab, checked, on) => h('label', { class: 'chk sfc' }, h('input', { type: 'checkbox', checked: checked ? true : null, onchange: e => on(e.target.checked) }), lab);
const tagBox = (tags, picked, on) => tags.length ? h('div', { class: 'sf' }, h('span', {}, 'Tags'), h('div', { class: 'chips' }, tags.map(t => chk(t.label, picked.includes(t.id), v => on(v ? [...new Set([...picked, t.id])] : picked.filter(x => x !== t.id)))))) : null;
const free = x => (x.free != null ? `${x.path} (${bytes(x.free)} free)` : x.path);

// One block: a status line, Edit and Clear, and the form once Edit is pressed. `load` fetches the lists, `fields` draws them, `values` reads them back.
function block(app, inst, { title, pinKey, load, fields, values }) {
  const box = h('div', { style: { display: 'grid', gap: '8px', width: '100%' } });
  let f = null, err = '', busy = false;
  const saved = () => app.state.settings.pinned?.[pinKey];
  const put = async v => { const s = app.state.settings; const p = { ...(s.pinned || {}) }; if (v) p[pinKey] = v; else delete p[pinKey]; s.pinned = p; await saveState(app.state); };
  const edit = async () => {
    busy = true; err = ''; draw();
    try { if (!(await hasAccess(inst.url)) && !(await requestAccess([inst.url]))) throw new Error('Host permission was not granted, so the extension cannot reach this address.'); f = await load(saved()); }
    catch (e) { err = `Couldn't read options: ${e.message}`; f = null; }
    busy = false; draw();
  };
  function draw() {
    const head = h('div', { class: 'sm' }, h('b', {}, title), ' · ', saved() ? 'Saved defaults' : 'Not saved yet (forms start from your last choices)');
    if (!f) { box.replaceChildren(...[head, err ? h('div', { class: 'state bad' }, err) : null, h('div', { class: 'btnrow' }, ...[h('button', { class: 'btn sm', type: 'button', disabled: busy ? true : null, onclick: edit }, busy ? 'Loading…' : 'Edit defaults'), saved() ? h('button', { class: 'btn sm', type: 'button', onclick: async () => { await put(null); draw(); } }, 'Clear saved defaults') : null].filter(Boolean))].filter(Boolean)); return; }
    box.replaceChildren(...[head, ...fields(f, draw)].filter(Boolean),
      h('div', { class: 'btnrow' }, h('button', { class: 'btn sm primary', type: 'button', onclick: async () => { await put(values(f)); f = null; draw(); } }, 'Save defaults'), h('button', { class: 'btn sm', type: 'button', onclick: () => { f = null; draw(); } }, 'Cancel')));
  }
  draw(); return box;
}

function arrEditor(app, inst) {
  const tv = inst.type === 'sonarr';
  return block(app, inst, {
    title: tv ? 'Series' : 'Movies', pinKey: defKeys(inst).pin,
    load: async saved => { const o = await addOptions(inst); return { o, ...pickDefaults(inst.type, saved || pinnedOrLast(app.state.settings, inst), o) }; },
    fields: f => [
      sel('Root folder', f.o.roots.map(x => [x.path, free(x)]), f.root, v => { f.root = v; }),
      sel('Quality profile', f.o.profiles.map(x => [x.id, x.name]), f.profile, v => { f.profile = Number(v); }),
      sel('Monitor', tv ? MONITOR_TV : MONITOR_MOVIE, f.monitor, v => { f.monitor = v; }),
      tv ? sel('Series type', SERIES_TYPES, f.seriesType, v => { f.seriesType = v; }) : sel('Minimum availability', MIN_AVAILABILITY, f.minAvail, v => { f.minAvail = v; }),
      tv ? chk('Season folders', f.seasonFolder, v => { f.seasonFolder = v; }) : null,
      tagBox(f.o.tags, f.tags, v => { f.tags = v; }),
      chk(tv ? 'Start search for missing episodes' : 'Start search for the movie', f.search, v => { f.search = v; })],
    values: f => ({ root: f.root, profile: f.profile, monitor: f.monitor, seriesType: f.seriesType, seasonFolder: f.seasonFolder, minAvail: f.minAvail, search: f.search, tags: f.tags })
  });
}

function seerrEditor(app, inst, kind) {
  const loadDetail = async (f, saved) => { const srv = f.servers.find(x => x.id === f.serverId) || null; f.detail = null; if (!srv) return; f.detail = await seerrServer(inst, kind, srv.id); Object.assign(f, fillSeerr(srv, f.detail, saved)); };
  return block(app, inst, {
    title: kind === 'tv' ? 'TV' : 'Film', pinKey: defKeys(inst, kind).pin,
    load: async saved => { const servers = await seerrServers(inst, kind); const s = saved || pinnedOrLast(app.state.settings, inst, kind); const f = { servers, tags: [], ...pickSeerrServer(servers, s) }; await loadDetail(f, s); return f; },
    fields: (f, redraw) => {
      const list = f.servers.filter(x => x.is4k === f.is4k), d = f.detail, again = async fn => { fn(); try { await loadDetail(f, null); } catch (e) { f.detail = null; } redraw(); };
      if (!f.servers.length) return [h('div', { class: 'foot-note sfc' }, 'Seerr did not list any servers, so it uses its own defaults.')];
      return [
        f.servers.some(x => x.is4k) ? chk('Request in 4K', f.is4k, v => again(() => { f.is4k = v; Object.assign(f, pickSeerrServer(f.servers, { is4k: v })); })) : null,
        list.length > 1 ? sel('Server', list.map(x => [x.id, x.name]), f.serverId, v => again(() => { f.serverId = Number(v); })) : null,
        d && d.roots.length ? sel('Root folder', d.roots.map(x => [x.path, free(x)]), f.root, v => { f.root = v; }) : null,
        d && d.profiles.length ? sel('Quality profile', d.profiles.map(x => [x.id, x.name]), f.profile, v => { f.profile = Number(v); }) : null,
        d ? tagBox(d.tags, f.tags, v => { f.tags = v; redraw(); }) : null];
    },
    values: f => ({ is4k: f.is4k, serverId: f.serverId, profile: f.profile, root: f.root, tags: f.tags })
  });
}

export const defaultsEditor = (app, inst) => h('div', { style: { display: 'grid', gap: '12px' } },
  ...(inst.type === 'seerr' ? [seerrEditor(app, inst, 'tv'), seerrEditor(app, inst, 'movie')] : [arrEditor(app, inst)]));
export { pinnedKeys };
