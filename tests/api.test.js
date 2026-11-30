import { volumeTone, usedText } from '../js/lib/api.js';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadInstance, act, cmpVer } from '../js/lib/api.js';
import { viewData } from '../js/lib/views.js';
import { newInstance } from '../js/lib/store.js';
const json = (o, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(o) });
beforeEach(() => { vi.restoreAllMocks(); });
describe('loaders', () => {
  it('sonarr maps queue/calendar/missing and sends the key', async () => {
    const f = vi.fn(async url => json(url.includes('/queue') ? { totalRecords: 2 } : url.includes('/calendar') ? [{ id: 1, seriesId: 7, seasonNumber: 1, episodeNumber: 2, title: 'Pilot', airDateUtc: new Date().toISOString(), series: { title: 'Show' } }] : { totalRecords: 5 }));
    vi.stubGlobal('fetch', f);
    const d = await loadInstance(newInstance('sonarr', { url: 'http://s:8989/', key: 'K' }));
    expect(d.badge).toBe(2); expect(d.rows[0].title).toBe('Show'); expect(d.rows[0].sub).toBe('S01E02 · Pilot'); expect(d.rows[0].poster).toBe('/api/v3/mediacover/7/poster-250.jpg');
    expect(f.mock.calls[0][0]).toMatch(/^http:\/\/s:8989\/api\/v3\//); expect(f.mock.calls[0][1].headers['X-Api-Key']).toBe('K');
  });
  it('auth failures are classified', async () => {
    vi.stubGlobal('fetch', async () => json({}, 401));
    await expect(loadInstance(newInstance('radarr', { url: 'http://r', key: 'x' }))).rejects.toMatchObject({ kind: 'auth' });
  });
  it('network failure is classified', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch'); });
    await expect(loadInstance(newInstance('plex', { url: 'http://p', key: 'x' }))).rejects.toMatchObject({ kind: 'network' });
  });
  it('nzbget uses basic auth and maps speed', async () => {
    const f = vi.fn(async (u, o) => json({ result: JSON.parse(o.body).method === 'status' ? { DownloadRate: 1048576, RemainingSizeMB: 600 } : [{ NZBID: 1, NZBName: 'x', FileSizeMB: 100, RemainingSizeMB: 25, Status: 'DOWNLOADING' }] }));
    vi.stubGlobal('fetch', f);
    const d = await loadInstance(newInstance('nzbget', { url: 'http://n', user: 'u', pass: 'p' }));
    expect(f.mock.calls[0][1].headers.Authorization).toBe('Basic ' + btoa('u:p')); expect(d.stats[2].v).toBe('10m'); expect(d.rows[0].progress).toBe(75);
  });
  it('seerr approve posts to the right endpoint', async () => {
    const f = vi.fn(async () => json({})); vi.stubGlobal('fetch', f);
    await act(newInstance('seerr', { url: 'http://j:5055', key: 'k', controls: true }), 12, 'decline');
    expect(f.mock.calls[0][0]).toBe('http://j:5055/api/v1/request/12/decline'); expect(f.mock.calls[0][1].method).toBe('POST');
  });
  it('link-only types return null; demo returns sample data', async () => {
    expect(await loadInstance(newInstance('custom', { url: 'http://g' }))).toBeNull();
    expect((await loadInstance(newInstance('plex'), { demo: true })).stats.length).toBe(3);
  });
  it('dockhand collapses pending containers into one count row with a few names', async () => {
    const names = ['a', 'b', 'c', 'd', 'e'], f = vi.fn(async url => url.includes('/environments') ? json([{ id: 1, name: 'P' }]) : url.includes('/containers?') ? json(names.map(n => ({ id: 'i' + n, name: n, state: 'running' }))) : url.includes('self-update') ? json({ updateAvailable: false }) : json({ pendingUpdates: names.slice(0, 4).map(n => ({ containerId: 'i' + n, containerName: n, hasImageUpdate: true })) }));
    vi.stubGlobal('fetch', f);
    const d = await loadInstance(newInstance('dockhand', { url: 'http://d:3000', key: 'K' }));
    expect(d.appUpdates).toEqual([expect.objectContaining({ title: 'Containers', count: 4, sub: 'a, b, c +1 more', right: '4 updates', to: 'containers' })]);
  });
  it('dockhand reports its own update from self-update/check, and survives it failing', async () => {
    const mk = self => vi.fn(async url => url.includes('/environments') ? json([{ id: 1, name: 'Production' }]) : url.includes('/containers?') ? json([{ id: 'c1', name: 'app', state: 'running' }]) : url.includes('self-update') ? (self ? json(self) : json({}, 404)) : json({ pendingUpdates: [] }));
    vi.stubGlobal('fetch', mk({ updateAvailable: true, containerName: 'dockhand' }));
    let d = await loadInstance(newInstance('dockhand', { url: 'http://d:3000', key: 'K' }));
    expect(d.appUpdates).toEqual([expect.objectContaining({ title: 'Dockhand', right: 'update' })]); expect(d.badge).toBe(0);
    vi.stubGlobal('fetch', mk({ updateAvailable: false }));
    d = await loadInstance(newInstance('dockhand', { url: 'http://d:3000', key: 'K' }));
    expect(d.appUpdates).toEqual([]);
    vi.stubGlobal('fetch', mk(null));
    d = await loadInstance(newInstance('dockhand', { url: 'http://d:3000', key: 'K' }));
    expect(d.appUpdates).toBeUndefined();
  });
  it('grimmory logs in, then reads version, libraries and recent books', async () => {
    const f = vi.fn(async (u, o) => json(u.endsWith('/auth/login') ? { accessToken: 'tok', refreshToken: 'r', expires: 1 } : u.endsWith('/version') ? { current: 'v2.3.0', latest: 'v2.4.0' } : u.endsWith('/libraries') ? [{ id: 1 }, { id: 2 }] : u.includes('/app/series') ? { content: [{ seriesName: 'Dune', bookCount: 4, seriesTotal: 6, booksRead: 2, authors: ['Frank Herbert'] }, { seriesName: 'Done', bookCount: 2, seriesTotal: 2, booksRead: 2 }], totalElements: 48 } : [{ id: 7, title: 'Dune', authors: ['Frank Herbert'], seriesName: 'Dune', seriesNumber: 1 }])); vi.stubGlobal('fetch', f);
    const d = await loadInstance(newInstance('grimmory', { url: 'http://g:6060', user: 'u', pass: 'p' }));
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ username: 'u', password: 'p' }); expect(f.mock.calls[1][1].headers.Authorization).toBe('Bearer tok');
    expect(d.stats.map(s => s.v)).toEqual([2, 48, 'v2.3.0']); expect(d.extra[0].rows[0]).toMatchObject({ title: 'Dune', sub: 'Frank Herbert · 2 missing', right: '2/6 read', progress: 33, state: 'reading' }); expect(d.extra[0].rows[1].state).toBe('done'); expect(d.rows[0]).toMatchObject({ title: 'Dune', sub: 'Frank Herbert · Dune #1' }); expect(d.foot).toBe('Update available: v2.4.0'); expect(d.badge).toBe(1);
  });
  it('missing URL is a config error', async () => { await expect(loadInstance(newInstance('sonarr'))).rejects.toMatchObject({ kind: 'config' }); });
});
describe('synology', () => {
  const mkFetch = (loginOk = true) => vi.fn(async (u, o) => {
    const q = new URLSearchParams(o.body);
    const api = q.get('api'), ok = d => json({ success: true, data: d });
    if (api === 'SYNO.API.Auth') return q.get('method') === 'login' ? (loginOk ? ok({ sid: 'SID' }) : json({ success: false, error: { code: 400 } })) : ok({});
    if (q.get('_sid') !== 'SID') return json({ success: false, error: { code: 119 } });
    if (api === 'SYNO.Core.System') return ok({ model: 'DS923+', firmware_ver: 'DSM 7.2', sys_temp: 41, up_time: '1008:30:00', temperature_warning: false });
    if (api === 'SYNO.Core.System.Utilization') return ok({ cpu: { user_load: 5, system_load: 4, other_load: 0 }, memory: { real_usage: 38 } });
    return ok({ volumes: [{ id: 'volume_1', vol_path: '/volume1', status: 'normal', size: { total: '1000', used: '650' } }], disks: [{ temp: 44, status: 'normal' }] });
  });
  it('maps stats, posts credentials in the body and logs out', async () => {
    const f = mkFetch(); vi.stubGlobal('fetch', f);
    const d = await loadInstance(newInstance('synology-dsm', { url: 'http://nas:5000', user: 'mon', pass: 'p w' }));
    expect(f.mock.calls[0][0]).not.toContain('p%20w'); expect(f.mock.calls[0][1].body).toContain('passwd=p+w');
    expect(d.stats.map(s => s.v)).toEqual(['9%', '38%', '44 °C', '42d 0h', 0]); expect(d.rows[0].progress).toBe(65); expect(d.rows[0].sub).toBe('350 B free of 1000 B'); expect(d.foot).toBe('DS923+ · DSM 7.2 · 350 B free');
    await new Promise(r => setTimeout(r, 0)); expect(f.mock.calls.at(-1)[1].body).toContain('method=logout');
  });
  it('explains DSM login errors', async () => {
    const msg = async code => { vi.stubGlobal('fetch', vi.fn(async () => json({ success: false, error: { code } }))); try { await loadInstance(newInstance('synology-dsm', { url: 'http://nas:5000', user: 'x', pass: 'y' })); } catch (e) { return e.message; } };
    expect(await msg(402)).toMatch(/402.*Permissions.*Protection/); expect(await msg(401)).toMatch(/disabled/); expect(await msg(400)).toMatch(/bad username or password/);
    expect(await msg(407)).toMatch(/blocked/); expect(await msg(409)).toMatch(/expired/); expect(await msg(999)).toBe('Login failed (DSM error 999)');
  });
  it('shows an unhealthy or nearly full volume clearly', async () => {
    const f = vi.fn(async (u, o) => { const q = new URLSearchParams(o.body), api = q.get('api'), ok = d => json({ success: true, data: d });
      if (api === 'SYNO.API.Auth') return ok({ sid: 'SID' });
      if (api === 'SYNO.Core.System') return ok({ model: 'DS918+', sys_temp: 40, up_time: '10:00:00' }); if (api === 'SYNO.Core.System.Utilization') return ok({ cpu: { user_load: 1 }, memory: { real_usage: 10 } });
      return ok({ volumes: [{ id: 'volume_1', vol_path: '/volume1', status: 'attention', size: { total: '1000', used: '1000' } }, { id: 'volume_2', vol_path: '/volume2', status: 'normal', size: { total: '1000', used: '960' } }], disks: [] }); });
    vi.stubGlobal('fetch', f);
    const d = await loadInstance(newInstance('synology-dsm', { url: 'http://nas:5000', user: 'mon', pass: 'p' }));
    expect(d.rows[0]).toMatchObject({ right: 'Needs attention', tone: 'warn', progressLabel: '100.00%', progressTone: 'bad' }); expect(d.rows[1]).toMatchObject({ progressLabel: '96.00%', progressTone: 'warn' }); expect(d.rows[1]).toMatchObject({ right: 'Normal', tone: 'ok' }); expect(d.rows[0].sub).toBe('0 B free of 1000 B');
    expect(d.health).toEqual([expect.objectContaining({ type: 'warning', message: expect.stringContaining('volume1: needs attention') })]); expect(d.badge).toBe(1);
  });
  it('bad password is an auth error', async () => {
    vi.stubGlobal('fetch', mkFetch(false));
    await expect(loadInstance(newInstance('synology-dsm', { url: 'http://nas:5000', user: 'x', pass: 'y' }))).rejects.toMatchObject({ kind: 'auth' });
  });
});

describe('synology updates', () => {
  const mk = (extra = {}) => vi.fn(async (u, o) => { const q = new URLSearchParams(o.body), api = q.get('api'), ok = d => json({ success: true, data: d });
    if (api === 'SYNO.API.Auth') return ok({ sid: 'SID' });
    if (api === 'SYNO.Core.System') return ok({ model: 'DS923+', sys_temp: 40, up_time: '10:00:00' }); if (api === 'SYNO.Core.System.Utilization') return ok({ cpu: { user_load: 1 }, memory: { real_usage: 10 } });
    if (api === 'SYNO.Core.Upgrade') return extra.noUpgrade ? json({ success: false, error: { code: 105 } }) : ok({ update: { available: true, version: 'DSM 7.2.2-72806 Update 3' } });
    if (api === 'SYNO.Core.Package') return ok({ packages: [{ id: 'Docker', dname: 'Container Manager', version: '24.0.2-1535' }, { id: 'Plex', version: '1.0-5' }] });
    if (api === 'SYNO.Core.Package.Server') return ok({ packages: [{ id: 'Docker', version: '24.0.2-1543' }, { id: 'Plex', version: '1.0-5' }, { id: 'Other', version: '9' }] });
    return ok({ volumes: [], disks: [] }); });
  it('compares versions numerically', () => { expect(cmpVer('24.0.2-1543', '24.0.2-1535')).toBe(1); expect(cmpVer('1.0-5', '1.0-5')).toBe(0); expect(cmpVer('1.9', '1.10')).toBe(-1); });
  it('shows one Updates count, the app updates list, and a combined Updates view', async () => {
    vi.stubGlobal('fetch', mk());
    const i = newInstance('synology-dsm', { url: 'http://nas:5000', user: 'm', pass: 'p' }), d = await loadInstance(i);
    expect(d.stats.at(-1)).toEqual({ k: 'Updates', v: 2, tone: 'warn' }); expect(d.extra).toBeUndefined();
    expect(d.appUpdates.map(x => x.title)).toEqual(['DSM', 'Synology apps']); expect(d.appChecked).toBeGreaterThan(0); expect(d.appUpdates[1]).toMatchObject({ count: 1, sub: 'Container Manager', right: '1 update', to: 'updates' });
    const u = viewData(i, 'updates', d).extra; expect(u.map(x => x.title)).toEqual(['OS', 'Apps']);
    expect(u[0].rows[0].title).toBe('DSM update available'); expect(u[1].rows[0]).toMatchObject({ title: 'Container Manager', sub: '24.0.2-1535 → 24.0.2-1543' });
  });
  it('honours the option and stays quiet when the account cannot read updates', async () => {
    const f = mk(); vi.stubGlobal('fetch', f);
    const oi = newInstance('synology-dsm', { url: 'http://nas:5000', user: 'm', pass: 'p', updates: ['packages'] }), only = await loadInstance(oi);
    expect(viewData(oi, 'updates', only).extra.map(x => x.title)).toEqual(['Apps']); expect(only.stats.at(-1)).toMatchObject({ k: 'Updates', v: 1 }); expect(f.mock.calls.some(c => String(c[1].body).includes('SYNO.Core.Upgrade'))).toBe(false);
    const none = await loadInstance(newInstance('synology-dsm', { url: 'http://nas:5000', user: 'm', pass: 'p', updates: [] }));
    expect(none.updates).toEqual({ os: null, apps: null }); expect(none.stats).toHaveLength(4); expect(none.appUpdates).toBeUndefined();
    vi.stubGlobal('fetch', vi.fn(async (u, o) => { const q = new URLSearchParams(o.body), api = q.get('api'); return api === 'SYNO.API.Auth' ? json({ success: true, data: { sid: 'S' } }) : api === 'SYNO.Core.System' ? json({ success: true, data: { model: 'X' } }) : json({ success: false, error: { code: 105 } }); }));
    const q = await loadInstance(newInstance('synology-dsm', { url: 'http://nas:5000', user: 'm', pass: 'p' })); expect(q.extra).toBeUndefined();
  });
});

describe('synology free space', () => {
  it('shows free space to two decimals and does not round a nearly full volume up to 100%', async () => {
    const TB = 1024 ** 4, GB = 1024 ** 3, tot = 20.9 * TB, free = 85.44 * GB;
    vi.stubGlobal('fetch', vi.fn(async (u, o) => { const q = new URLSearchParams(o.body), api = q.get('api'), ok = d => json({ success: true, data: d });
      if (api === 'SYNO.API.Auth') return ok({ sid: 'S' }); if (api === 'SYNO.Core.System') return ok({ model: 'DS918+' });
      if (api === 'SYNO.Storage.CGI.Storage') return ok({ volumes: [{ id: 'volume_1', vol_path: '/volume1', status: 'normal', size: { total: String(tot), used: String(tot - free) } }], disks: [] });
      return ok({}); }));
    const d = await loadInstance(newInstance('synology-dsm', { url: 'http://nas:5000', user: 'm', pass: 'p', updates: [] }));
    expect(d.rows[0].sub).toBe('85.44 GB free of 20.90 TB'); expect(d.rows[0].progressLabel).toBe('99.60%'); expect(d.rows[0].progressTone).toBe('bad'); expect(d.rows[0]).toMatchObject({ right: 'Normal', tone: 'ok' }); expect(d.foot).toBe('DS918+ · 85.44 GB free');
  });
});

describe('volume percentage text', () => {
  it('always has two decimals and rounds down', () => {
    expect([[65, 100], [960, 1000], [9999, 10000], [99996, 100000], [1000, 1000], [0, 1000], [5, 0]].map(([u, t]) => usedText(u, t))).toEqual(['65.00%', '96.00%', '99.99%', '99.99%', '100.00%', '0.00%', '0.00%']);
  });
});
describe('volume colour', () => {
  it('is green under 95, yellow from 95, red from 98, and never green when DSM flags attention', () => {
    expect([0, 50, 94.99].map(p => volumeTone(p))).toEqual(['ok', 'ok', 'ok']);
    expect([95, 97.99].map(p => volumeTone(p))).toEqual(['warn', 'warn']); expect([98, 99.6, 100].map(p => volumeTone(p))).toEqual(['bad', 'bad', 'bad']);
    expect(volumeTone(40, true)).toBe('warn'); expect(volumeTone(99, true)).toBe('bad');
  });
});
