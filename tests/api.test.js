import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadInstance, act } from '../js/lib/api.js';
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
    expect(await loadInstance(newInstance('grimmory', { url: 'http://g' }))).toBeNull();
    expect((await loadInstance(newInstance('plex'), { demo: true })).stats.length).toBe(3);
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
    expect(d.stats.map(s => s.v)).toEqual(['9%', '38%', '44 °C', '42d 0h']); expect(d.rows[0].progress).toBe(65); expect(d.foot).toBe('DS923+ · DSM 7.2');
    await new Promise(r => setTimeout(r, 0)); expect(f.mock.calls.at(-1)[1].body).toContain('method=logout');
  });
  it('bad password is an auth error', async () => {
    vi.stubGlobal('fetch', mkFetch(false));
    await expect(loadInstance(newInstance('synology-dsm', { url: 'http://nas:5000', user: 'x', pass: 'y' }))).rejects.toMatchObject({ kind: 'auth' });
  });
});
