import { describe, it, expect } from 'vitest';
import { newInstance, sanitiseInstance, sanitiseDashboards, reconcile, popupOrdered, orderedServices, MAX_DASHBOARDS } from '../js/lib/store.js';
import { jumpItems, filterJump } from '../js/lib/jump.js';
import { allLayout, dashLayout, extraIds, dashboardList, allShown, fallbackDash, startDash } from '../js/lib/views.js';
import { buildBackup, applyBackup } from '../js/lib/backup.js';
import { DEFAULT_SETTINGS } from '../js/lib/store.js';
const s = newInstance('sonarr', { id: 's', views: ['upcoming', 'queue', 'stats'] }), r = newInstance('radarr', { id: 'r' }), n = newInstance('nzbget', { id: 'n', widget: false, views: ['queue', 'stats'] });
describe('dashboards', () => {
  it('one widget per service lands on All, every other widget a service offers waits hidden', () => {
    const extra = ['s#upcoming', 's#queue', 's#stats', 'combined#search', 'combined#upcoming', 'r#upcoming', 'r#queue', 'r#stats', 'n#stats'];
    expect(extraIds([s, r, n])).toEqual(extra);
    const l = allLayout(null, [s, r, n]);
    expect(l.order).toEqual(['s', 's#upcoming', 's#queue', 's#stats', 'combined#search', 'combined#upcoming', 'r', 'r#upcoming', 'r#queue', 'r#stats', 'n#queue', 'n#stats']);
    expect(l.hidden).toEqual(extra);
  });
  it('an existing All layout is left alone when focused widgets already exist in it', () => {
    const old = { order: ['s', 's#queue', 'r'], hidden: [], sizes: {} };
    const l = allLayout(old, [newInstance('sonarr', { id: 's' }), r]);
    expect(l.hidden).toContain('s#stats'); expect(l.hidden).not.toContain('s#queue'); expect(L(l).slice(0, 2)).toEqual(['s', 's#queue']);
  });
  it('hidden on All stays hidden when the layout is brought up to date', () => {
    let l = allLayout(null, [r]); l = { ...l, hidden: ['r'] };
    l = allLayout(l, [r, newInstance('plex', { id: 'p' })]);
    expect(l.hidden).toContain('r'); expect(l.hidden).toContain('p#stats');
  });
  it('custom dashboards hold only what was added and drop removed services', () => {
    const d = sanitiseDashboards([{ id: 'd1', name: '  Media  ', layout: { order: ['s#queue', 'gone', 'r'], sizes: { r: 'L' } } }], [s, r]);
    expect(d).toEqual([{ id: 'd1', name: 'Media', layout: { order: ['s#queue', 'r'], hidden: [], sizes: { 's#queue': 'M', r: 'L' }, heights: {} } }]);
    expect(dashLayout(d[0].layout, [r]).order).toEqual(['r']);
  });
  it('sanitise: rejects reserved/duplicate ids, caps count, defaults names', () => {
    const list = [{ id: 'all', name: 'x' }, { id: 'a', name: 'A' }, { id: 'a', name: 'dup' }, { id: 'b', name: '   ' }, { name: 'noid' }, null];
    expect(sanitiseDashboards(list, [r]).map(d => [d.id, d.name])).toEqual([['a', 'A'], ['b', 'Dashboard']]);
    expect(sanitiseDashboards(Array.from({ length: 30 }, (_, i) => ({ id: 'd' + i, name: 'n' })), [r]).length).toBe(MAX_DASHBOARDS);
    expect(sanitiseDashboards('nope', [r])).toEqual([]);
  });
  it('with no services (demo mode) custom dashboards keep their membership', () => {
    expect(sanitiseDashboards([{ id: 'a', name: 'A', layout: { order: ['x'], sizes: { x: 'S' } } }], [])[0].layout.order).toEqual(['x']);
  });
  it('reconcile migrates a pre-0.7 state: layout stays, dashboards default empty', () => {
    const st = reconcile({ instances: [r], layout: { order: ['r'], hidden: [], sizes: { r: 'L' } } });
    expect(st.layout.sizes.r).toBe('L'); expect(st.dashboards).toEqual([]);
  });
  it('backup round-trips dashboards; old backups import with none; merge replaces by id', async () => {
    const st = reconcile({ settings: { ...DEFAULT_SETTINGS }, instances: [s, r], layout: null, dashboards: [{ id: 'd1', name: 'Media', layout: { order: ['s#queue'] } }] });
    const b = await buildBackup(st);
    expect(b.dashboards[0].name).toBe('Media');
    const rep = await applyBackup({ settings: {}, instances: [], layout: {}, dashboards: [] }, b, { mode: 'replace' });
    expect(rep.dashboards.map(d => d.id)).toEqual(['d1']); expect(rep.dashboards[0].layout.order).toEqual(['s#queue']);
    const old = { ...b }; delete old.dashboards;
    expect((await applyBackup(st, old, { mode: 'merge' })).dashboards.map(d => d.id)).toEqual(['d1']);
    expect((await applyBackup(st, old, { mode: 'replace' })).dashboards).toEqual([]);
    const m = await applyBackup(st, { ...b, dashboards: [{ id: 'd1', name: 'Renamed', layout: { order: [] } }, { id: 'd2', name: 'Infra', layout: { order: [] } }] }, { mode: 'merge' });
    expect(m.dashboards.map(d => d.name)).toEqual(['Renamed', 'Infra']);
  });
});
describe('popup dashboard list', () => {
  it('lists All first with counts, then custom dashboards', () => {
    const st = reconcile({ instances: [s, r], layout: null, dashboards: [{ id: 'm', name: 'Media', layout: { order: ['s#queue', 'r'] } }, { id: 'i', name: 'Infra', layout: { order: [] } }] });
    expect(dashboardList(st, [s, r])).toEqual([{ id: 'all', name: 'All', count: 2 }, { id: 'm', name: 'Media', count: 2 }, { id: 'i', name: 'Infra', count: 0 }]);
    expect(dashboardList({ layout: null }, [r]).map(x => x.id)).toEqual(['all']);
  });
});
describe('popup order and visibility', () => {
  it('services show in the popup by default; the flag survives sanitise', () => {
    expect(newInstance('plex').popup).toBe(true); expect(sanitiseInstance({ type: 'plex' }).popup).toBe(true); expect(sanitiseInstance({ type: 'plex', popup: false }).popup).toBe(false);
  });
  it('popupOrdered follows the saved order, unknown ids go last in their normal order', () => {
    expect(popupOrdered([s, r, n], ['n', 's']).map(i => i.id)).toEqual(['n', 's', 'r']);
    expect(popupOrdered([s, r, n], []).map(i => i.id)).toEqual(['s', 'r', 'n']);
  });
  it('reconcile drops deleted ids and appends new services', () => {
    expect(reconcile({ instances: [s, r], layout: null, popupOrder: ['gone', 'r'] }).popupOrder).toEqual(['r', 's']);
    expect(reconcile({ instances: [s], layout: null }).popupOrder).toEqual(['s']);
  });
  it('backup round-trips the order, and merge keeps the current one', async () => {
    const st = reconcile({ settings: { ...DEFAULT_SETTINGS }, instances: [s, r], layout: null, popupOrder: ['r', 's'] });
    const b = await buildBackup(st); expect(b.popupOrder).toEqual(['r', 's']);
    expect((await applyBackup({ settings: {}, instances: [], layout: {} }, b, { mode: 'replace' })).popupOrder).toEqual(['r', 's']);
    expect((await applyBackup(st, { ...b, popupOrder: ['s', 'r'] }, { mode: 'merge' })).popupOrder).toEqual(['r', 's']);
    const old = { ...b }; delete old.popupOrder; expect((await applyBackup({ settings: {}, instances: [], layout: {} }, old, { mode: 'replace' })).popupOrder).toEqual(['s', 'r']);
  });
});
describe('jump box', () => {
  const g = newInstance('grimmory', { id: 'g', name: 'Books', url: 'http://g:3000', extUrl: 'https://books.example.com' }), p = newInstance('plex', { id: 'p', url: '' });
  const st = reconcile({ instances: [s, r, g, p], layout: null, dashboards: [{ id: 'm', name: 'Media', layout: { order: ['s'] } }] });
  const items = jumpItems(st, st.instances);
  it('lists dashboards, services, pages and service settings', () => {
    expect(items.filter(i => i.sec === 'Dashboard').map(i => [i.name, i.target.hash])).toEqual([['All', '#/d/all'], ['Media', '#/d/m']]);
    expect(items.find(i => i.name === 'Books').target).toEqual({ url: 'https://books.example.com' }); expect(items.find(i => i.name === 'Books').desc).toBe('books.example.com');
    expect(items.find(i => i.name === 'Plex').target.hash).toBe('#/settings/p');
    expect(items.filter(i => i.sec === 'Page').length).toBe(6); expect(items.filter(i => i.sec === 'Settings').length).toBe(4);
  });
  it('demo services have no settings entries', () => expect(jumpItems({ instances: [], layout: null }, [s]).some(i => i.sec === 'Settings')).toBe(false));
  it('filters by words in any order, across section and name', () => {
    expect(filterJump(items, 'me').map(i => i.name)).toContain('Media'); expect(filterJump(items, 'settings books').map(i => i.name)).toEqual(['Books settings']);
    expect(filterJump(items, 'zzz')).toEqual([]); expect(filterJump(items, '  ')).toBe(items);
  });
});
const L = l => l.order;

import { widgetItems, extraIds, itemTitle, layoutIds } from '../js/lib/views.js';
import { mergeUpcoming } from '../js/ui/widgets.js';
describe('combined upcoming', () => {
  const sn = { id: 's1', type: 'sonarr', name: 'Sonarr', url: 'http://s', widget: false, views: ['combined'] };
  const ra = { id: 'r1', type: 'radarr', name: 'Radarr', url: 'http://r', widget: true, views: ['combined', 'queue'] };
  it('emits one merged item and no per-instance combined items', () => {
    const it = widgetItems([sn, ra]);
    expect(it.filter(i => i.view === 'combined')).toHaveLength(1);
    expect(it.find(i => i.view === 'combined').insts.map(i => i.id)).toEqual(['s1', 'r1']);
    expect(layoutIds([sn, ra])).toContain('combined#upcoming');
    expect(it.filter(i => i.view === 'combined')).toHaveLength(1);
  });
  it('is an extra widget (hidden on All) with a fixed title', () => {
    expect(extraIds([sn, ra])).toContain('combined#upcoming');
    expect(itemTitle(sn, 'combined', 'Sonarr')).toBe('Upcoming · Sonarr + Radarr');
  });
  it('merges rows by date and reports per-source errors', () => {
    const cache = { s1: { data: { upcoming: [{ id: 1, title: 'B', when: '2026-12-02T00:00:00Z' }] } }, r1: { data: { upcoming: [{ id: 2, title: 'A', when: '2026-12-01T00:00:00Z' }, { id: 3, title: 'Z' }] }, error: 'down' } };
    const m = mergeUpcoming([sn, ra], cache);
    expect(m.rows.map(r => r.title)).toEqual(['A', 'B', 'Z']);
    expect(m.rows[0].kind).toBe('radarr');
    expect(m.errors).toHaveLength(1);
  });
});

import { filterUpcoming } from '../js/ui/widgets.js';
describe('upcoming filters', () => {
  const now = Date.parse('2026-12-01T00:00:00Z'), d = n => new Date(now + n * 864e5).toISOString();
  const rows = [{ kind: 'sonarr', when: d(1) }, { kind: 'radarr', when: d(10) }, { kind: 'radarr', when: d(25) }, { kind: 'sonarr' }];
  it('filters by kind', () => expect(filterUpcoming(rows, 'radarr', 0, now)).toHaveLength(2));
  it('filters by days ahead and keeps undated rows', () => { expect(filterUpcoming(rows, 'both', 7, now)).toHaveLength(2); expect(filterUpcoming(rows, 'both', 14, now)).toHaveLength(3); });
  it('0 days means everything', () => expect(filterUpcoming(rows, 'both', 0, now)).toHaveLength(4));
});

import { setPreset, isPresetShown, presetLayout, PRESETS, resetPreset } from '../js/lib/presets.js';
describe('preset dashboards', () => {
  const mkI = (id, type, extra = {}) => ({ ...newInstance(type), id, name: id, url: 'http://x', widget: true, views: [], ...extra });
  const base = () => ({ instances: [mkI('s', 'sonarr'), mkI('r', 'radarr'), mkI('p', 'proxmox'), mkI('h', 'home-assistant')], dashboards: [] });
  it('Show fills Media with matching services and the combined widget', () => {
    const st = base(), r = setPreset(st, 'media', true);
    expect(r.dashboards).toHaveLength(1); expect(r.dashboards[0].preset).toBe('media');
    expect(r.dashboards[0].layout.order).toEqual(['combined#upcoming', 's#stats', 'r#stats']);
    expect(r.dashboards[0].layout.sizes['combined#upcoming']).toBe('XL');
    expect(r.dashboards[0].layout.order).not.toContain('p');
    expect(r.instances.find(i => i.id === 's').views).toEqual(expect.arrayContaining(['combined', 'stats']));
    expect(st.dashboards).toHaveLength(0);
  });
  it('Acquire leads with Search and add, then requests, queues, downloaders and Prowlarr, and is a sidebar group', () => {
    const st = { instances: [mkI('s', 'sonarr'), mkI('r', 'radarr'), mkI('q', 'seerr'), mkI('n', 'nzbget'), mkI('b', 'sabnzbd'), mkI('w', 'prowlarr'), mkI('x', 'plex')], dashboards: [] }, r = setPreset(st, 'downloads', true);
    expect(r.dashboards[0].preset).toBe('downloads');
    expect(r.dashboards[0].layout.order).toEqual(['combined#search', 'q', 's#queue', 'r#queue', 'n', 'b', 'w']);
    expect(r.dashboards[0].layout.sizes['combined#search']).toBe('XL');
    expect(r.instances.find(i => i.id === 's').views).toContain('queue');
    const m = setPreset(st, 'media', true).dashboards[0].layout.order; expect(m).toContain('x'); for (const id of ['q', 'n', 'b', 'w', 's#queue']) expect(m).not.toContain(id);
    expect(groupOf({ type: 'nzbget' })).toBe('downloads'); expect(groupOf({ type: 'sonarr' })).toBe('media'); expect(grp(st.instances).map(g => [g.key, g.items.map(i => i.type)])).toEqual([['media', ['sonarr', 'radarr', 'plex']], ['downloads', ['seerr', 'nzbget', 'sabnzbd', 'prowlarr']]]);
  });
  it('the Acquire preset renames a saved 0.27.0 Downloads dashboard but keeps custom names', () => {
    const st = { instances: [mkI('s', 'sonarr')], dashboards: [] }, d = setPreset(st, 'downloads', true).dashboards[0];
    expect(d.name).toBe('Acquire');
    expect(sanitiseDashboards([{ ...d, name: 'Downloads' }], st.instances)[0].name).toBe('Acquire');
    expect(sanitiseDashboards([{ ...d, name: 'My grabs' }], st.instances)[0].name).toBe('My grabs');
  });
  it('Reset to preset rebuilds a stale layout from the current preset without touching the input', () => {
    const st = { ...base(), dashboards: [] }; st.dashboards = setPreset(st, 'media', true).dashboards;
    const stale = { ...st.dashboards[0], layout: { order: ['s#queue', 'r#queue', 'combined#upcoming'], hidden: [], sizes: {} } }, before = JSON.stringify(stale);
    const r = resetPreset(st, stale);
    expect(r.layout.order).toEqual(['combined#upcoming', 's#stats', 'r#stats']); expect(r.layout.sizes['combined#upcoming']).toBe('XL');
    expect(JSON.stringify(stale)).toBe(before); expect(resetPreset(st, { id: 'x', name: 'Mine' })).toBe(null);
  });
  it('keeps ready-made dashboards in preset order with your own after them', () => {
    const mk = (id, preset) => ({ id, name: id, ...(preset ? { preset } : {}), layout: { order: [], hidden: [], sizes: {} } });
    const out = sanitiseDashboards([mk('mine1'), mk('p-other', 'other'), mk('p-dl', 'downloads'), mk('mine2'), mk('p-media', 'media'), mk('p-infra', 'infra')], []);
    expect(out.map(d => d.id)).toEqual(['p-media', 'p-infra', 'p-dl', 'p-other', 'mine1', 'mine2']);
  });
  it('Infrastructure only takes infrastructure services', () => {
    const r = setPreset(base(), 'infra', true);
    expect(r.dashboards[0].layout.order.sort()).toEqual(['h', 'p']);
  });
  it('Hide keeps the layout and Show restores it', () => {
    let st = base(); let r = setPreset(st, 'infra', true); st = { ...st, ...r };
    r = setPreset(st, 'infra', false); expect(r.dashboards[0].hidden).toBe(true); st = { ...st, ...r };
    expect(isPresetShown(st.dashboards, 'infra')).toBe(false);
    r = setPreset(st, 'infra', true); expect(r.dashboards).toHaveLength(1); expect(isPresetShown(r.dashboards, 'infra')).toBe(true);
  });
  it('hidden dashboards leave the tab list, and flags survive sanitising', () => {
    const st = base(); st.dashboards = setPreset(st, 'infra', false).dashboards;
    const r = setPreset(st, 'infra', true); const hid = setPreset({ ...st, dashboards: r.dashboards }, 'infra', false).dashboards;
    expect(dashboardList({ layout: {}, dashboards: hid }, st.instances).map(d => d.id)).toEqual(['all']);
    const s = sanitiseDashboards(hid, st.instances); expect(s[0].hidden).toBe(true); expect(s[0].preset).toBe('infra');
  });
  it('refuses past the dashboard limit', () => {
    const st = base(); st.dashboards = Array.from({ length: MAX_DASHBOARDS }, (_, i) => ({ id: 'd' + i, name: 'D' + i, layout: { order: [], hidden: [], sizes: {} } }));
    expect(setPreset(st, 'media', true).error).toBeTruthy();
  });
});

import { groupOf, groupServices as grp } from '../js/lib/presets.js';
describe('sidebar groups', () => {
  it('places known types automatically and custom by their own group', () => {
    expect(groupOf({ type: 'sonarr', group: 'infra' })).toBe('media');
    expect(groupOf({ type: 'proxmox' })).toBe('infra');
    expect(groupOf({ type: 'custom', group: 'media' })).toBe('media');
    expect(groupOf({ type: 'custom' })).toBe('other');
    expect(grp([{ id: 'a', type: 'radarr' }, { id: 'b', type: 'custom' }]).map(g => g.key)).toEqual(['media', 'other']);
  });
});

import { newInstance as ni } from '../js/lib/store.js';
import { widgetItems as wi, extraIds as ex, defaultSizes as ds } from '../js/lib/views.js';
import { presetLayout as pl, PRESETS as PS } from '../js/lib/presets.js';
describe('link tiles and the Other preset', () => {
  const insts = [ni('unifi', { id: 'u', url: 'http://u' }), ni('custom', { id: 'c1', name: 'Router', url: 'http://r', group: 'other' }), ni('custom', { id: 'c2', name: 'Grafana', url: 'http://g', group: 'infra' }), ni('custom', { id: 'g', url: 'http://b', group: 'media' })];
  it('gives link-only services a small tile that is hidden on All', () => {
    const items = wi(insts); expect(items.filter(i => i.link).map(i => i.id)).toEqual(['c1', 'c2', 'g']);
    expect(ex(insts)).toEqual(expect.arrayContaining(['c1', 'c2', 'g'])); expect(ds(insts).c1).toBe('S');
  });
  it('puts link tiles on the dashboard that matches their group', () => {
    const lay = k => pl(PS.find(p => p.key === k), insts).order;
    expect(lay('other')).toEqual(['c1']); expect(lay('infra')).toEqual(['u', 'c2']); expect(lay('media')).toEqual(['g']);
  });
});

import { validIcon, iconSrc, LIB_KEYS } from '../js/lib/icons.js';
import { sanitiseInstance as si } from '../js/lib/store.js';
describe('custom link icons', () => {
  it('accepts bundled keys and small image data URLs only', () => {
    expect(validIcon('lib:grafana')).toBe(true); expect(validIcon('lib:nope')).toBe(false); expect(validIcon('lib:../x')).toBe(false);
    expect(validIcon('data:image/png;base64,AAAA')).toBe(true); expect(validIcon('data:image/svg+xml;base64,AAAA')).toBe(false); expect(validIcon('http://x/y.png')).toBe(false);
    expect(validIcon('data:image/png;base64,' + 'A'.repeat(60001))).toBe(false);
  });
  it('is kept on an instance and resolved to a path', () => {
    expect(si({ type: 'custom', icon: 'lib:grafana' }).icon).toBe('lib:grafana'); expect(si({ type: 'custom', icon: 'javascript:1' }).icon).toBe('');
    expect(iconSrc('lib:grafana')).toBe('services/lib/grafana.svg'); expect(LIB_KEYS.length).toBeGreaterThan(40);
  });

  it('orderedServices sorts A to Z by name, or follows the custom order', () => {
    const z = { ...s, id: 'z', name: 'zeta' }, a = { ...r, id: 'a', name: 'Alpha' }, m = { ...n, id: 'm', name: 'mid' };
    expect(orderedServices([z, a, m], { serviceOrder: 'alpha' }).map(i => i.id)).toEqual(['a', 'm', 'z']);
    expect(orderedServices([z, a, m], {}, ['m', 'z']).map(i => i.id)).toEqual(['a', 'm', 'z']);
    expect(orderedServices([z, a, m], { serviceOrder: 'custom' }, ['m', 'z', 'a']).map(i => i.id)).toEqual(['m', 'z', 'a']);
  });
});

import { sanitiseHosts, applyHosts, buildUrl, hostSuggestions } from '../js/lib/store.js';
describe('saved hosts', () => {
  it('sanitises: strips scheme, port and path, drops invalid, names default to the address', () => {
    const h = sanitiseHosts([{ id: 'a', name: ' Docker VM ', address: 'http://192.168.1.20:8080/x' }, { id: 'b', address: 'nas.local' }, { id: 'c', address: 'bad host!' }, null, { id: 'a', address: 'dup' }]);
    expect(h).toEqual([{ id: 'a', name: 'Docker VM', address: '192.168.1.20' }, { id: 'b', name: 'nas.local', address: 'nas.local' }]);
  });
  it('builds URLs, and services follow their host when it changes', () => {
    expect(buildUrl({ address: '10.0.0.5' }, 'https', '8443')).toBe('https://10.0.0.5:8443'); expect(buildUrl({ address: 'x' }, 'bogus', '')).toBe('http://x');
    const a = newInstance('sonarr', { id: 'a', hostId: 'h1', port: '8989' }), b = newInstance('plex', { id: 'b', url: 'http://other:1' });
    const st = { settings: { hosts: [{ id: 'h1', name: 'VM', address: '192.168.1.20' }] }, instances: [a, b] };
    applyHosts(st); expect(a.url).toBe('http://192.168.1.20:8989'); expect(b.url).toBe('http://other:1');
    st.settings.hosts[0].address = '192.168.1.30'; applyHosts(st); expect(a.url).toBe('http://192.168.1.30:8989');
    st.settings.hosts = []; applyHosts(st); expect(a.hostId).toBe(''); expect(a.url).toBe('http://192.168.1.30:8989');
  });
  it('suggests addresses already in use by services without a saved host', () => {
    const a = newInstance('sonarr', { id: 'a', url: 'http://192.168.1.20:8989' }), b = newInstance('radarr', { id: 'b', url: 'http://192.168.1.20:7878' }), c = newInstance('plex', { id: 'c', url: 'http://192.168.1.5:32400' }), d = newInstance('nzbget', { id: 'd', url: 'http://known:1' });
    const sg = hostSuggestions([a, b, c, d], [{ id: 'k', name: 'K', address: 'known' }]);
    expect(sg.map(x => [x.address, x.instances.map(i => i.id)])).toEqual([['192.168.1.20', ['a', 'b']], ['192.168.1.5', ['c']]]);
  });
  it('instances keep their host, scheme and port through sanitising', () => {
    const i = sanitiseInstance({ id: 'z', type: 'sonarr', url: 'http://h:1', hostId: 'h1', scheme: 'https', port: '89a89' });
    expect([i.hostId, i.scheme, i.port]).toEqual(['h1', 'https', '8989']);
  });
});

import { migrateHosts, reconcile, cleanPath } from '../js/lib/store.js';
describe('hosts only', () => {
  it('cleans paths and puts them on the URL', () => {
    expect(cleanPath('sonarr/')).toBe('/sonarr'); expect(cleanPath(' /a b?x ')).toBe('/ab'); expect(cleanPath('/')).toBe('');
    expect(buildUrl({ address: 'h' }, 'https', '443', 'app')).toBe('https://h:443/app');
  });
  it('migrates existing services to hosts once, sharing hosts by address', () => {
    const a = newInstance('sonarr', { id: 'a', url: 'http://192.168.1.20:8989' }), b = newInstance('radarr', { id: 'b', url: 'https://192.168.1.20:7878/radarr/' }), c = newInstance('plex', { id: 'c', url: 'nonsense' });
    const st = { settings: { hosts: [] }, instances: [a, b, c], layout: null, dashboards: [], popupOrder: [] };
    reconcile(st);
    expect(st.settings.hosts.map(h => h.address)).toEqual(['192.168.1.20']);
    expect([a.hostId === b.hostId, a.port, b.scheme, b.path, b.url]).toEqual([true, '8989', 'https', '/radarr', 'https://192.168.1.20:7878/radarr']);
    expect(c.hostId).toBe('');
    st.settings.hosts = []; reconcile(st); expect(st.settings.hosts).toEqual([]); // not redone after the first time
  });
});

import { interleave, defKeys, pinnedOrLast, pickSeerrServer, fillSeerr, buildRequest, shapeSeasons, fromLookup, fromSeerr, seerrStatus, pickDefaults, buildAdd, arrange, normView, fromRelease, ageText, sortReleases, shapeProwlarr } from '../js/lib/search.js';
describe('search and add', () => {
  const sonarr = { id: 's', type: 'sonarr', name: 'Sonarr' }, radarr = { id: 'r', type: 'radarr', name: 'Radarr' };
  it('shapes Sonarr and Radarr lookups, with a poster and whether it is already in the library', () => {
    const t = fromLookup(sonarr, { title: 'Dune: Prophecy', year: 2024, tvdbId: 9, id: 0, seasons: [{ seasonNumber: 0 }, { seasonNumber: 1 }], images: [{ coverType: 'poster', remoteUrl: 'https://x/p.jpg' }] });
    expect([t.kind, t.key, t.seasons, t.poster, t.inLibrary]).toEqual(['tv', 's:9', 1, 'https://x/p.jpg', false]);
    expect(fromLookup(radarr, { title: 'Dune', year: 2021, tmdbId: 438631, id: 14 })).toMatchObject({ kind: 'movie', key: 'r:438631', inLibrary: true });
  });
  it('shapes Seerr results, skipping people, with its status words', () => {
    const inst = { id: 'e', type: 'seerr' };
    expect(fromSeerr(inst, { mediaType: 'person', id: 1 })).toBe(null);
    expect(fromSeerr(inst, { mediaType: 'movie', id: 5, title: 'Dune', releaseDate: '2021-10-01', posterPath: '/a.jpg', mediaInfo: { status: 5 } })).toMatchObject({ kind: 'movie', year: '2021', status: 'Available', tmdbId: 5, poster: '/imageproxy/tmdb/t/p/w185/a.jpg' });
    expect([seerrStatus(2), seerrStatus(3), seerrStatus(4), seerrStatus(1)]).toEqual(['Pending', 'Processing', 'Partly available', '']);
  });
  const opts = { roots: [{ path: '/tv' }, { path: '/anime' }], profiles: [{ id: 4, name: 'HD' }, { id: 7, name: '4K' }], tags: [{ id: 1, label: 'kids' }], languageId: null };
  it('starts from the last used choices when they still exist, else the first folder and profile', () => {
    expect(pickDefaults('sonarr', null, opts)).toMatchObject({ root: '/tv', profile: 4, monitor: 'firstSeason', seasonFolder: true, search: true, tags: [] });
    expect(pickDefaults('sonarr', { root: '/anime', profile: 7, monitor: 'all', seriesType: 'anime', seasonFolder: false, search: false, tags: [1, 9] }, opts)).toMatchObject({ root: '/anime', profile: 7, monitor: 'all', seriesType: 'anime', seasonFolder: false, search: false, tags: [1] });
    expect(pickDefaults('radarr', { root: '/gone', profile: 99, monitor: 'bogus' }, opts)).toMatchObject({ root: '/tv', profile: 4, monitor: 'movieOnly', minAvail: 'released' });
  });
  it('builds the add request with the chosen options', () => {
    const raw = { title: 'Dune: Prophecy', tvdbId: 9 };
    expect(buildAdd('sonarr', raw, { profile: '7', root: '/tv', tags: [1], seriesType: 'standard', seasonFolder: true, monitor: 'firstSeason', search: true }, 2)).toMatchObject({ title: 'Dune: Prophecy', qualityProfileId: 7, rootFolderPath: '/tv', tags: [1], seriesType: 'standard', seasonFolder: true, languageProfileId: 2, addOptions: { monitor: 'firstSeason', searchForMissingEpisodes: true, searchForCutoffUnmetEpisodes: false } });
    expect(buildAdd('radarr', { title: 'Dune', tmdbId: 1 }, { profile: 4, root: '/movies', tags: [], minAvail: 'released', monitor: 'movieOnly', search: false })).toMatchObject({ minimumAvailability: 'released', addOptions: { monitor: 'movieOnly', searchForMovie: false } });
  });
});

describe('prowlarr release search', () => {
  const p = newInstance('prowlarr', { id: 'p' });
  it('shapes releases and ignores ones it cannot grab', () => {
    const t = fromRelease(p, { guid: 'g1', indexerId: 3, title: 'Dune.2021.1080p', indexer: 'Idx', protocol: 'torrent', size: 5e9, ageMinutes: 300, seeders: 40, leechers: 2, infoUrl: 'https://x/y' });
    expect(t).toMatchObject({ key: 'p:3:g1', via: 'prowlarr', protocol: 'torrent', seeders: 40, age: '5h', infoUrl: 'https://x/y', indexerId: 3 });
    const u = fromRelease(p, { guid: 'g2', indexerId: 1, title: 'Dune', protocol: 'usenet', seeders: 9, age: 3, infoUrl: 'javascript:alert(1)' });
    expect(u).toMatchObject({ protocol: 'usenet', seeders: null, age: '3d', infoUrl: '' });
    expect(fromRelease(p, { title: 'no guid' })).toBe(null);
  });
  it('formats age and ranks torrents by seeders with Usenet between healthy and dead ones', () => {
    expect([ageText(5), ageText(120), ageText(5000), ageText(200000), ageText('x')]).toEqual(['5m', '2h', '3d', '0.4y', '']);
    const mk = (guid, protocol, seeders) => fromRelease(p, { guid, indexerId: 1, protocol, seeders });
    expect(sortReleases([mk('dead', 'torrent', 0), mk('nzb', 'usenet'), mk('big', 'torrent', 90)]).map(r => r.guid)).toEqual(['big', 'nzb', 'dead']);
  });
});

describe('prowlarr filters from indexers', () => {
  it('builds categories, indexers and protocols from what the indexers report', () => {
    const o = shapeProwlarr([
      { id: 2, name: 'NZBgeek', enable: true, protocol: 'usenet', capabilities: { categories: [{ id: 2000, name: 'Movies', subCategories: [{ id: 2040, name: 'HD' }] }] } },
      { id: 5, name: 'Alpha', enable: true, protocol: 'torrent', capabilities: { categories: [{ id: 5000, name: 'TV', subCategories: [{ id: 5070, name: 'Anime' }, { id: 5040, name: 'HD' }] }, { id: 2000, name: 'Movies', subCategories: [] }] } },
      { id: 9, name: 'Off', enable: false, protocol: 'torrent', capabilities: { categories: [{ id: 3000, name: 'Audio' }] } }]);
    expect(o.indexers.map(i => i.name)).toEqual(['Alpha', 'NZBgeek']);
    expect(o.cats.map(c => c[0])).toEqual(['', '2000', '2040', '5000', '5040', '5070']);
    expect(o.cats.find(c => c[0] === '5070')[1]).toBe('TV › Anime');
    expect(o.real).toBe(true);
  });
  it('falls back to the standard categories when none are reported', () => {
    const o = shapeProwlarr([{ id: 1, name: 'X', enable: true, protocol: 'torrent' }]); expect(o.real).toBe(false); expect(o.cats.map(c => c[1])).toContain('Movies');
    expect(shapeProwlarr(null).indexers).toEqual([]);
  });
});

describe('hiding the All dashboard', () => {
  const lay = { order: [], hidden: [], sizes: {} }, st = (hideAll, dashboards) => ({ settings: { hideAll }, layout: lay, dashboards });
  it('removes All from the list only while another dashboard is showing', () => {
    const d = [{ id: 'm', name: 'Media', layout: lay }];
    expect(dashboardList(st(true, d), []).map(x => x.id)).toEqual(['m']); expect(fallbackDash(st(true, d))).toBe('m');
    expect(dashboardList(st(false, d), []).map(x => x.id)).toEqual(['all', 'm']); expect(fallbackDash(st(false, d))).toBe('all');
    const none = [{ id: 'm', name: 'Media', hidden: true, layout: lay }];
    expect(allShown(st(true, none))).toBe(true); expect(dashboardList(st(true, none), []).map(x => x.id)).toEqual(['all']); expect(fallbackDash(st(true, []))).toBe('all');
  });
});

describe('open on', () => {
  const lay = { order: [], hidden: [], sizes: {} }, d = [{ id: 'm', name: 'Media', layout: lay }, { id: 'i', name: 'Infra', hidden: true, layout: lay }];
  const st = (openOn, hideAll = false, dashboards = d) => ({ settings: { openOn, hideAll }, layout: lay, dashboards });
  it('keeps the last used dashboard unless one is chosen, and falls back when the choice is gone', () => {
    expect(startDash(st('last'))).toBe(null); expect(startDash(st(undefined))).toBe(null);
    expect(startDash(st('m'))).toBe('m'); expect(startDash(st('all'))).toBe('all');
    expect(startDash(st('i'))).toBe('all'); expect(startDash(st('i', true))).toBe('m'); expect(startDash(st('gone', true))).toBe('m');
    expect(startDash(st('all', true))).toBe('m');
  });
});

describe('defaults', () => { it('opens service links in a new tab by default', () => { expect(DEFAULT_SETTINGS.openInNewTab).toBe(true); }); });

describe('search results view', () => {
  const R = (title, kind, date, rating, extra = {}) => ({ title, kind, date: date ? Date.parse(date) : null, rating: rating ?? null, ...extra });
  const list = [R('Reacher', 'tv', '2022-02-04', 8.1, { inLibrary: true }), R('Preacher', 'tv', '2016-05-22', 8.7), R('Jack Reacher', 'movie', '2012-12-21', 6.5), R('A Teacher', 'tv', null, null), R('Jack Reacher: Never Go Back', 'movie', '2016-10-21', 5.2, { status: 'Available' })];
  const names = (v) => arrange(list, v).map(r => r.title);
  it('keeps the original order for relevance and filters by type', () => {
    expect(names({})).toEqual(list.map(r => r.title)); expect(names({ kind: 'movie' })).toEqual(['Jack Reacher', 'Jack Reacher: Never Go Back']); expect(names({ kind: 'tv' })).toHaveLength(3);
  });
  it('orders by date and rating with undated titles last, and by name', () => {
    expect(names({ sort: 'newest' })).toEqual(['Reacher', 'Jack Reacher: Never Go Back', 'Preacher', 'Jack Reacher', 'A Teacher']);
    expect(names({ sort: 'oldest' })).toEqual(['Jack Reacher', 'Preacher', 'Jack Reacher: Never Go Back', 'Reacher', 'A Teacher']);
    expect(names({ sort: 'rating' })).toEqual(['Preacher', 'Reacher', 'Jack Reacher', 'Jack Reacher: Never Go Back', 'A Teacher']);
    expect(names({ sort: 'name' })).toEqual(['A Teacher', 'Jack Reacher', 'Jack Reacher: Never Go Back', 'Preacher', 'Reacher']);
  });
  it('hides titles already in the library or available, and ignores junk saved settings', () => {
    expect(names({ hideLib: true })).toEqual(['Preacher', 'Jack Reacher', 'A Teacher']);
    expect(normView({ kind: 'x', sort: 'zzz', hideLib: 'yes' })).toEqual({ kind: '', sort: 'relevance', hideLib: false }); expect(normView(null).sort).toBe('relevance');
  });
});

describe('unifi defaults', () => {
  it('new UniFi services use https, others http', async () => {
    const { newInstance } = await import('../js/lib/store.js');
    expect(newInstance('unifi').scheme).toBe('https'); expect(newInstance('sonarr').scheme).toBe('http');
  });
});

describe('the Acquire service group', () => {
  it('orders groups Media, Infrastructure, Acquire, Other and lets custom links join Acquire', async () => {
    const { groupServices } = await import('../js/lib/presets.js'), { newInstance } = await import('../js/lib/store.js'), { sanitiseInstance } = await import('../js/lib/store.js');
    const list = [newInstance('custom', { id: 'c', name: 'Tdarr', group: 'downloads', url: 'http://t' }), newInstance('proxmox', { id: 'p' }), newInstance('sonarr', { id: 's' }), newInstance('seerr', { id: 'q' }), newInstance('custom', { id: 'o', name: 'X' })];
    expect(groupServices(list).map(g => g.key)).toEqual(['media', 'infra', 'downloads', 'other']);
    expect(sanitiseInstance({ ...list[0], group: 'downloads' }).group).toBe('downloads');
    const lay = presetLayout(PRESETS.find(p => p.key === 'downloads'), list); expect(lay.order).toContain('c');
  });
});

describe('Add widget on ready-made dashboards', () => {
  it('offers only the dashboard\'s own group, plus Search and the arr queues on Acquire', async () => {
    const { fitsPreset } = await import('../js/lib/presets.js'), { widgetItems } = await import('../js/lib/views.js'), { newInstance } = await import('../js/lib/store.js');
    const list = [newInstance('sonarr', { id: 's' }), newInstance('radarr', { id: 'r' }), newInstance('seerr', { id: 'q' }), newInstance('nzbget', { id: 'n' }), newInstance('plex', { id: 'x' }), newInstance('proxmox', { id: 'p' }), newInstance('custom', { id: 'c', name: 'Router', group: 'other', url: 'http://r' })];
    const on = key => widgetItems(list).filter(it => fitsPreset(it, key)).map(it => it.id);
    expect(on('infra')).toEqual(expect.arrayContaining(['p'])); for (const id of ['s', 'x', 'q', 'n', 'combined#search']) expect(on('infra')).not.toContain(id);
    expect(on('media')).toEqual(expect.arrayContaining(['s', 'x', 'combined#upcoming'])); for (const id of ['q', 'n', 'p', 'combined#search']) expect(on('media')).not.toContain(id);
    expect(on('downloads')).toEqual(expect.arrayContaining(['combined#search', 'q', 'n', 's#queue', 'r#queue'])); for (const id of ['s', 'x', 'p', 'combined#upcoming']) expect(on('downloads')).not.toContain(id);
    expect(on('other')).toEqual(['c']);
  });
});

describe('search paging, Seerr options and pinned defaults', () => {
  it('interleaves each service so both lead the list', () => {
    expect(interleave([['a1', 'a2', 'a3'], ['b1']])).toEqual(['a1', 'b1', 'a2', 'a3']);
    expect(interleave([])).toEqual([]);
  });
  it('keeps TV and film choices apart for Seerr and prefers pinned over last used', () => {
    const se = { id: 's1', type: 'seerr' }, so = { id: 'o1', type: 'sonarr' };
    expect(defKeys(se, 'tv')).toEqual({ pin: 's1:tv', last: 'seerr:tv' });
    expect(defKeys(so)).toEqual({ pin: 'o1', last: 'sonarr' });
    expect(pinnedOrLast({ pinned: { o1: { root: '/p' } }, addDefaults: { sonarr: { root: '/l' } } }, so)).toEqual({ root: '/p' });
    expect(pinnedOrLast({ addDefaults: { sonarr: { root: '/l' } } }, so)).toEqual({ root: '/l' });
    expect(pinnedOrLast({}, so)).toBe(null);
  });
  const servers = [{ id: 1, name: 'HD', is4k: false, isDefault: true, profile: 4, root: '/m', tags: [] }, { id: 2, name: '4K', is4k: true, isDefault: true, profile: 9, root: '/m4', tags: [] }, { id: 3, name: 'HD2', is4k: false, isDefault: false, profile: 5, root: '/x', tags: [] }];
  it('picks the Seerr server: saved one, else the default, and 4K only when one exists', () => {
    expect(pickSeerrServer(servers, null)).toEqual({ is4k: false, serverId: 1 });
    expect(pickSeerrServer(servers, { serverId: 3 })).toEqual({ is4k: false, serverId: 3 });
    expect(pickSeerrServer(servers, { is4k: true })).toEqual({ is4k: true, serverId: 2 });
    expect(pickSeerrServer([servers[0]], { is4k: true })).toEqual({ is4k: false, serverId: 1 });
    expect(pickSeerrServer([], null)).toEqual({ is4k: false, serverId: null });
  });
  const detail = { profiles: [{ id: 4, name: 'HD' }, { id: 7, name: 'UHD' }], roots: [{ path: '/m' }, { path: '/n' }], tags: [{ id: 1, label: 'k' }] };
  it('fills profile, folder and tags from saved choices, else the server defaults', () => {
    expect(fillSeerr(servers[0], detail, null)).toEqual({ profile: 4, root: '/m', tags: [] });
    expect(fillSeerr(servers[0], detail, { serverId: 1, profile: 7, root: '/n', tags: [1, 9] })).toEqual({ profile: 7, root: '/n', tags: [1] });
    expect(fillSeerr(servers[0], detail, { serverId: 2, profile: 7, root: '/n' })).toEqual({ profile: 4, root: '/m', tags: [] });
    expect(fillSeerr(servers[2], detail, null)).toEqual({ profile: 4, root: '/m', tags: [] });
  });
  it('builds the Seerr request, defaulting to all seasons and only sending what was chosen', () => {
    expect(buildRequest({ kind: 'movie', tmdbId: 5 })).toEqual({ mediaType: 'movie', mediaId: 5 });
    expect(buildRequest({ kind: 'tv', tmdbId: 7 })).toEqual({ mediaType: 'tv', mediaId: 7, seasons: 'all' });
    expect(buildRequest({ kind: 'tv', tmdbId: 7 }, { seasons: [3, 1, 3], is4k: true, serverId: 2, profile: '9', root: '/m4', tags: [1] })).toEqual({ mediaType: 'tv', mediaId: 7, seasons: [1, 3], is4k: true, serverId: 2, profileId: 9, rootFolder: '/m4', tags: [1] });
    expect(buildRequest({ kind: 'movie', tmdbId: 5 }, { seasons: [1], serverId: null })).toEqual({ mediaType: 'movie', mediaId: 5 });
  });
  it('shapes seasons, skipping specials and marking ones already requested', () => {
    expect(shapeSeasons({ seasons: [{ seasonNumber: 0 }, { seasonNumber: 1, name: 'Season 1', episodeCount: 8 }, { seasonNumber: 2, episodeCount: 6 }], mediaInfo: { seasons: [{ seasonNumber: 1, status: 5 }] } }))
      .toEqual([{ n: 1, name: 'Season 1', eps: 8, have: 'Available' }, { n: 2, name: 'Season 2', eps: 6, have: '' }]);
  });
});

import { collectAppUpdates } from '../js/ui/widgets.js';
import { withPresetViews as wpv } from '../js/lib/presets.js';
describe('Updates dashboard and widget', () => {
  const d1 = ni('dockhand', { id: 'd1', name: 'Dockhand - Synology', url: 'http://d1' }), d2 = ni('dockhand', { id: 'd2', name: 'Dockhand - Proxmox', url: 'http://d2' }), sy = ni('synology-dsm', { id: 'sy', url: 'http://s' }), un = ni('unifi', { id: 'un', url: 'http://u' }), pr = ni('plex', { id: 'p', url: 'http://p' });
  const upd = PS.find(p => p.key === 'updates'), all = wpv('updates', [d1, d2, sy, un, pr]);
  it('switches on the update views for the three services only', () => {
    expect(all.find(i => i.id === 'd1').views).toEqual(['appupdates', 'updates']); expect(all.find(i => i.id === 'sy').views).toEqual(['appupdates', 'updates']); expect(all.find(i => i.id === 'un').views).toEqual(['appupdates', 'firmware']);
    expect(all.find(i => i.id === 'p').views).toEqual([]);
  });
  it('lays out the summary, each Dockhand, then Synology and UniFi', () => {
    const l = pl(upd, all); expect(l.order).toEqual(['combined#appupdates', 'd1#updates', 'd2#updates', 'sy#updates', 'un#firmware']);
    expect(l.sizes['combined#appupdates']).toBe('XL'); expect(l.sizes['d1#updates']).toBe('M'); expect(l.sizes['sy#updates']).toBe('M');
    expect(pl(PS.find(p => p.key === 'infra'), all).order).not.toContain('combined#appupdates');
  });
  it('groups by service name, keeps errors visible and counts only real updates', () => {
    const row = t => ({ id: t, title: t, right: 'update' });
    const cache = { d1: { data: { appUpdates: [row('Dockhand')] } }, d2: { error: "Can't connect", kind: 'network' }, sy: { data: { appUpdates: [] } }, un: { data: {} }, p: {} };
    const r = collectAppUpdates([d1, d2, sy, un], cache);
    expect(r.pending).toBe(1); expect(r.groups.map(g => g.inst.id)).toEqual(['d1', 'd2', 'sy']); expect(r.groups.map(g => !!g.ok)).toEqual([false, false, true]); expect(r.groups[2].rows[0]).toMatchObject({ title: 'Up to date', pill: 'ok' }); expect(r.groups[1].rows).toEqual([]); expect(r.groups[1].error).toBe("Can't connect");
    expect(r.current.map(i => i.id)).toEqual(['sy']); expect(r.unchecked.map(i => i.id)).toEqual(['un']);
    expect(collectAppUpdates([d1], { d1: { data: { appUpdates: [{ id: 'a' }, { id: 'c', count: 16 }] } } }).pending).toBe(17);
    expect(collectAppUpdates([d1], {}).loading).toBe(true); expect(collectAppUpdates([sy], { sy: { data: { appUpdates: [] }, ts: 5 } })).toMatchObject({ pending: 0, groups: [{ ok: true, at: 5 }], current: [expect.anything()] });
    expect(collectAppUpdates([sy], { sy: { data: { appUpdates: [], appChecked: 9 }, ts: 50 } }).groups[0].at).toBe(9);
  });
});

import { DEFAULT_SETTINGS as DS2 } from '../js/lib/store.js';
describe('service counts setting', () => { it('is on by default', () => { expect(DS2.showCounts).toBe(true); }); });

import { typesByGroup as tbg } from '../js/lib/presets.js';
import { SERVICES as SV, TYPE_ORDER as TO } from '../js/lib/services.js';
describe('Add a service grouping', () => {
  const g = tbg(TO, SV);
  it('uses the sidebar groups in order, A to Z inside each, with every type once and Custom link under Other', () => {
    expect(g.map(x => x.key)).toEqual(['media', 'infra', 'downloads', 'other']);
    for (const x of g) { const names = x.types.map(t => SV[t].name); expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b))); }
    expect(g.flatMap(x => x.types).sort()).toEqual([...TO].sort()); expect(g.at(-1).types).toContain('custom');
  });
});

import { addToPresets, setPreset as sp2 } from '../js/lib/presets.js';
describe('adding a service to ready-made dashboards', () => {
  const pl1 = ni('plex', { id: 'pl1', url: 'http://p' }), jf = ni('jellyfin', { id: 'jf', url: 'http://j' }), pr = ni('proxmox', { id: 'px', url: 'http://x' }), dh = ni('dockhand', { id: 'dh', url: 'http://d' });
  const start = () => { let st = { instances: [pl1, pr], dashboards: [] }; for (const k of ['media', 'infra', 'updates']) st = { ...st, ...sp2(st, k, true) }; return st; };
  it('appends the new widget to the dashboards it belongs to and leaves the rest alone', () => {
    const st = start(), before = Object.fromEntries(st.dashboards.map(d => [d.preset, d.layout.order]));
    const inst = [...st.instances, jf], r = addToPresets({ ...st, instances: inst }, jf), by = k => r.dashboards.find(d => d.preset === k).layout;
    expect(by('media').order).toEqual([...before.media, 'jf']);
    expect(by('infra').order).toEqual(before.infra); expect(by('updates').order).toEqual(before.updates);
  });
  it('does not reorder what is already there, and skips custom dashboards', () => {
    const st = start(), media = st.dashboards.find(d => d.preset === 'media');
    media.layout = { ...media.layout, order: [...media.layout.order].reverse(), sizes: { ...media.layout.sizes, px: 'XL' } };
    const custom = { id: 'c1', name: 'Mine', layout: { order: ['pl1'], hidden: [], sizes: {} } };
    const r = addToPresets({ ...st, instances: [...st.instances, jf], dashboards: [...st.dashboards, custom] }, jf);
    const m = r.dashboards.find(d => d.preset === 'media').layout;
    expect(m.order.slice(0, -1)).toEqual(media.layout.order); expect(m.order.at(-1)).toBe('jf');
    expect(r.dashboards.find(d => d.id === 'c1')).toBe(custom);
  });
  it('puts Dockhand on Infrastructure and Updates, and switches on the Updates views', () => {
    const st = start(), r = addToPresets({ ...st, instances: [...st.instances, dh] }, dh);
    expect(r.dashboards.find(d => d.preset === 'infra').layout.order).toContain('dh');
    expect(r.dashboards.find(d => d.preset === 'updates').layout.order).toEqual(expect.arrayContaining(['combined#appupdates', 'dh#updates']));
    expect(r.instances.find(i => i.id === 'dh').views).toEqual(expect.arrayContaining(['appupdates', 'updates']));
  });
  it('keeps a widget you removed from a ready-made dashboard removed, and keeps its size', () => {
    const st = start(), infra = st.dashboards.find(d => d.preset === 'infra'); infra.layout = { ...infra.layout, order: infra.layout.order.filter(id => id !== 'px'), sizes: { ...infra.layout.sizes, px: undefined } };
    const r = addToPresets({ ...st, instances: [...st.instances, dh] }, dh), l = r.dashboards.find(d => d.preset === 'infra').layout;
    expect(l.order).not.toContain('px'); expect(l.order).toContain('dh');
  });
  it('does nothing when no ready-made dashboard exists', () => {
    const r = addToPresets({ instances: [pl1, jf], dashboards: [] }, jf); expect(r.dashboards).toEqual([]); expect(r.instances).toEqual([pl1, jf]);
  });
});

describe('Dockhand Updates view', () => {
  it('lists only containers with an update, each with Update only, and Containers drops the update buttons', async () => {
    const { VIEWS } = await import('../js/lib/views.js');
    const mkrow = (id, upd) => ({ id, title: id, badge: upd ? 'update' : undefined, actions: [...(upd ? [{ key: 'update' }] : []), { key: 'restart' }, { key: 'stop' }] });
    const d = { extra: [{ rows: [mkrow('a', true), mkrow('b', false), mkrow('c', true)] }], controls: [{ key: 'check-updates' }, { key: 'update-all' }] };
    const [updates, containers] = [VIEWS.dockhand.find(v => v.key === 'updates'), VIEWS.dockhand.find(v => v.key === 'containers')];
    const u = updates.pick(d);
    expect(u.rows.map(r => r.id)).toEqual(['a', 'c']); expect(u.rows.every(r => r.actions.length === 1 && r.actions[0].key === 'update')).toBe(true);
    expect(u.controls.map(c => c.key)).toEqual(['check-updates', 'update-all']); expect(u.foot).toBe('');
    expect(updates.pick({ extra: [{ rows: [mkrow('b', false)] }] }).foot).toBe('All containers are up to date.');
    const c = containers.pick(d); expect(c.rows).toHaveLength(3); expect(c.rows.flatMap(r => r.actions.map(a => a.key))).not.toContain('update'); expect(c.controls).toBeUndefined();
  });
  it('moves an existing Updates dashboard from Containers to Updates once, keeping size and height', async () => {
    const { migrateDockhandUpdates } = await import('../js/lib/presets.js');
    const st = { settings: {}, instances: [{ id: 'dh', type: 'dockhand' }, { id: 'x', type: 'sonarr' }], dashboards: [
      { id: 'u', name: 'Updates', preset: 'updates', layout: { order: ['combined#appupdates', 'dh#containers'], hidden: [], sizes: { 'dh#containers': 'XL' }, heights: { 'dh#containers': 400 } } },
      { id: 'c', name: 'Mine', layout: { order: ['dh#containers'], hidden: [], sizes: { 'dh#containers': 'M' }, heights: {} } }] };
    migrateDockhandUpdates(st);
    expect(st.dashboards[0].layout.order).toEqual(['combined#appupdates', 'dh#updates']); expect(st.dashboards[0].layout.sizes['dh#updates']).toBe('XL'); expect(st.dashboards[0].layout.heights['dh#updates']).toBe(400);
    expect(st.dashboards[1].layout.order).toEqual(['dh#containers']); expect(st.settings.dockhandUpdatesView).toBe(true);
    st.dashboards[0].layout.order.push('dh#containers'); migrateDockhandUpdates(st); expect(st.dashboards[0].layout.order).toContain('dh#containers'); // only once
  });
});

describe('Updates widgets list only what needs action', () => {
  it('UniFi Firmware shows pending and offline devices, and counts the rest', async () => {
    const { VIEWS } = await import('../js/lib/views.js'), v = VIEWS.unifi.find(x => x.key === 'firmware');
    const some = v.pick({ firmwareRows: [{ id: 'a' }, { id: 'b' }], firmwareOk: 5 }); expect(some.rows).toHaveLength(2); expect(some.foot).toBe('5 other devices up to date');
    expect(v.pick({ firmwareRows: [{ id: 'a' }], firmwareOk: 1 }).foot).toBe('1 other device up to date'); expect(v.pick({ firmwareRows: [{ id: 'a' }], firmwareOk: 0 }).foot).toBe('');
    const none = v.pick({ firmwareRows: [], firmwareOk: 8 }); expect(none.rows).toEqual([]); expect(none.foot).toBe('All devices are up to date.');
  });
  it('Synology leaves out a section with nothing pending and says so in one line', async () => {
    const { VIEWS } = await import('../js/lib/views.js'), v = VIEWS['synology-dsm'].find(x => x.key === 'updates');
    const both = v.pick({ updates: { os: { available: false }, apps: [] } }); expect(both.extra).toEqual([]); expect(both.foot).toBe('DSM and all packages are up to date.');
    const pk = v.pick({ updates: { os: { available: false }, apps: [{ id: 'x', name: 'Drive', from: '1', to: '2' }] } }); expect(pk.extra.map(e => e.title)).toEqual(['Apps']); expect(pk.foot).toBe('');
    const os = v.pick({ updates: { os: { available: true, version: '7.2.2' }, apps: [] } }); expect(os.extra.map(e => e.title)).toEqual(['OS']);
    expect(v.pick({ updates: { apps: [] } }).foot).toBe('All packages are up to date.'); expect(v.pick({}).foot).toContain('turned off');
  });
});

describe('creating ready-made dashboards as services are added', () => {
  const mk = (type, id, extra = {}) => newInstance(type, { id, url: 'http://x', key: 'k', ...extra });
  it('makes the dashboards a new service belongs to, only when the setting is on', async () => {
    const { addToPresets } = await import('../js/lib/presets.js');
    const son = mk('sonarr', 'so'), base = { settings: { autoDashboards: true }, instances: [son], dashboards: [], layout: { order: [], hidden: [], sizes: {} } };
    const r = addToPresets(base, son); const keys = r.dashboards.map(d => d.preset);
    expect(keys).toContain('media'); expect(keys).not.toContain('infra'); expect(keys).not.toContain('updates');
    expect(r.dashboards.find(d => d.preset === 'media').layout.order.length).toBeGreaterThan(0);
    expect(addToPresets({ ...base, settings: {} }, son).dashboards).toEqual([]);
  });
  it('adds Dockhand to Infrastructure and Updates, and does not remake a dashboard that exists', async () => {
    const { addToPresets } = await import('../js/lib/presets.js');
    const dh = mk('dockhand', 'dh'), st = { settings: { autoDashboards: true }, instances: [dh], dashboards: [], layout: { order: [], hidden: [], sizes: {} } };
    const r = addToPresets(st, dh); expect(r.dashboards.map(d => d.preset).sort()).toEqual(['infra', 'updates']);
    expect(r.instances[0].views).toEqual(expect.arrayContaining(['updates']));
    const kuma = mk('uptime-kuma', 'uk'), st2 = { settings: { autoDashboards: true }, instances: [dh, kuma], dashboards: r.dashboards, layout: st.layout };
    const r2 = addToPresets(st2, kuma); expect(r2.dashboards.filter(d => d.preset === 'infra')).toHaveLength(1); expect(r2.dashboards.find(d => d.preset === 'infra').layout.order).toContain('uk');
  });
  it('a custom link makes the Other dashboard', async () => {
    const { addToPresets } = await import('../js/lib/presets.js');
    const c = mk('custom', 'cu', { name: 'Router' }), r = addToPresets({ settings: { autoDashboards: true }, instances: [c], dashboards: [], layout: { order: [], hidden: [], sizes: {} } }, c);
    expect(r.dashboards.map(d => d.preset)).toEqual(['other']);
  });
});
describe('fresh installs', () => {
  it('start with automatic dashboards on and All hidden once a dashboard exists', async () => {
    const { allShown } = await import('../js/lib/views.js');
    expect(allShown({ settings: { hideAll: true }, dashboards: [] })).toBe(true); expect(allShown({ settings: { hideAll: true }, dashboards: [{ id: 'm' }] })).toBe(false);
  });
});
