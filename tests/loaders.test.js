import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadInstance } from '../js/lib/api.js';
import { newInstance } from '../js/lib/store.js';
const json = (o, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(o) });
const routed = map => vi.fn(async (u, o = {}) => { for (const [k, v] of Object.entries(map)) if (u.includes(k)) return typeof v === 'function' ? json(v(u, o)) : json(v); return json({}, 404); });
const run = (type, map, over = {}) => { const f = routed(map); vi.stubGlobal('fetch', f); return loadInstance(newInstance(type, { url: 'http://h:1', key: 'K', ...over })).then(d => ({ d, f })); };
beforeEach(() => vi.restoreAllMocks());
describe('all loaders map fixtures', () => {
  it('radarr', async () => { const { d } = await run('radarr', { '/queue': { totalRecords: 1 }, '/calendar': [{ id: 3, title: 'Film', year: 2026, digitalRelease: '2026-12-20T00:00:00Z' }], '/wanted/missing': { totalRecords: 4 } }); expect(d.rows[0]).toMatchObject({ title: 'Film', sub: '2026', poster: '/api/v3/mediacover/3/poster-250.jpg' }); expect(d.stats[2].tone).toBe('warn'); });
  it('prowlarr', async () => { const { d } = await run('prowlarr', { '/indexer': [{ enable: true }, { enable: false }], '/health': [{ source: 'IndexerStatusCheck', message: 'down' }] }); expect(d.stats.map(s => s.v)).toEqual([2, 1, '1 issues']); expect(d.rows[0].sub).toBe('down'); });
  it('bazarr', async () => { const { d, f } = await run('bazarr', { '/api/badges': { episodes: 3, movies: 1, providers: 0 } }); expect(d.badge).toBe(4); expect(f.mock.calls[0][1].headers['X-API-KEY']).toBe('K'); });
  it('seerr', async () => { const { d } = await run('seerr', { '/request/count': { pending: 2, approved: 5, available: 4 }, '/api/v1/request?': { results: [{ id: 9, type: 'tv', media: { tmdbId: 5, mediaType: 'tv' }, requestedBy: { displayName: 'sam' } }] }, '/api/v1/tv/5': { name: 'Show', posterPath: '/p.jpg' } }); expect(d.rows[0]).toMatchObject({ id: 9, title: 'Show', sub: 'Series · sam', poster: '/imageproxy/tmdb/t/p/w185/p.jpg' }); expect(d.badge).toBe(2); });
  it('plex', async () => { const { d, f } = await run('plex', { '/status/sessions': { MediaContainer: { Metadata: [{ grandparentTitle: 'Show', title: 'Ep', User: { title: 'sam' }, Player: { title: 'TV', state: 'playing' }, viewOffset: 50, duration: 100, TranscodeSession: {} }] } } }); expect(d.rows[0]).toMatchObject({ title: 'Show — Ep', progress: 50 }); expect(d.stats[1].v).toBe(1); expect(f.mock.calls[0][1].headers['X-Plex-Token']).toBe('K'); });
  it('tautulli', async () => { const { d, f } = await run('tautulli', { '/api/v2': { response: { data: { stream_count: '1', stream_count_transcode: '0', total_bandwidth: 8000, sessions: [{ session_key: '1', full_title: 'Film', friendly_name: 'sam', player: 'TV', state: 'playing', progress_percent: '20' }] } } } }); expect(d.badge).toBe(1); expect(d.rows[0].progress).toBe(20); expect(f.mock.calls[0][0]).toContain('apikey=K'); });
  it('audiobookshelf', async () => { const { d, f } = await run('audiobookshelf', { '/items-in-progress': { libraryItems: [{ id: 'x', media: { metadata: { title: 'Book', authorName: 'A' } } }] }, '/api/libraries': { libraries: [{}, {}] } }); expect(d.rows[0]).toMatchObject({ title: 'Book', poster: '/api/items/x/cover' }); expect(d.stats[1].v).toBe(2); expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer K'); });
  it('home assistant', async () => { const { d } = await run('home-assistant', { '/api/states': [{ entity_id: 'light.a', state: 'on', attributes: {} }, { entity_id: 'sensor.t', state: '21', attributes: { friendly_name: 'Temp', unit_of_measurement: '°C' } }, { entity_id: 'switch.z', state: 'unavailable', attributes: {} }] }, { entities: 'sensor.t, nope.x' }); expect(d.rows).toEqual([{ id: 'sensor.t', title: 'Temp', right: '21 °C' }]); expect(d.stats.map(s => s.v)).toEqual([1, 0, 1]); });
  it('proxmox', async () => { const { d, f } = await run('proxmox', { '/cluster/resources': { data: [{ type: 'node', node: 'pve', status: 'online', cpu: 0.1, mem: 50, maxmem: 100 }, { type: 'qemu', status: 'running' }, { type: 'qemu', status: 'stopped' }, { type: 'lxc', status: 'running' }] } }, { key: 'u@pam!t=s' }); expect(d.stats.map(s => s.v)).toEqual(['1/1', '1/2', '1/1']); expect(f.mock.calls[0][1].headers.Authorization).toBe('PVEAPIToken=u@pam!t=s'); });
  it('pi-hole v6 logs in with the password', async () => { const { d, f } = await run('pi-hole', { '/api/auth': (u, o) => o.method === 'POST' ? { session: { valid: true, sid: 'S' } } : {}, '/api/stats/summary': { queries: { total: 1000, blocked: 250, percent_blocked: 25 }, gravity: { domains_being_blocked: 99999 } } }, { key: '', pass: 'pw' }); expect(d.stats.map(s => s.v)).toEqual(['1,000', '250', '25.0%']); expect(f.mock.calls[1][1].headers.sid).toBe('S'); });
  it('pi-hole v5 uses the token', async () => { const { d, f } = await run('pi-hole', { '/admin/api.php': { dns_queries_today: 10, ads_blocked_today: 2, ads_percentage_today: 20, domains_being_blocked: 5 } }, { key: 'TOK', pass: '' }); expect(f.mock.calls[0][0]).toContain('auth=TOK'); expect(d.stats[1].v).toBe('2'); });
  it('pi-hole v6 bad password', async () => { vi.stubGlobal('fetch', routed({ '/api/auth': { session: { valid: false } } })); await expect(loadInstance(newInstance('pi-hole', { url: 'http://p', pass: 'x' }))).rejects.toMatchObject({ kind: 'auth' }); });
  it('kavita authenticates then maps, tolerating partial failure', async () => { const { d } = await run('kavita', { '/Plugin/authenticate': { token: 'JWT' }, '/Library/libraries': [{}, {}, {}], '/Series/recently-added-v2': [{ id: 4, name: 'Berserk', libraryName: 'Manga' }] }); expect(d.rows[0]).toMatchObject({ title: 'Berserk', poster: '/api/image/series-cover?seriesId=4&apiKey=K' }); expect(d.stats.map(s => s.v)).toEqual([3, 1, '–']); });
  it('kavita without a token is an auth error', async () => { vi.stubGlobal('fetch', routed({ '/Plugin/authenticate': {} })); await expect(loadInstance(newInstance('kavita', { url: 'http://k', key: 'x' }))).rejects.toMatchObject({ kind: 'auth' }); });
});
import { parseKuma } from '../js/lib/api.js';
describe('nginx proxy manager', () => {
  it('signs in, then maps hosts and certificate expiry', async () => {
    const soon = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 19).replace('T', ' ');
    const { d, f } = await run('nginx-proxy-manager', { '/api/tokens': { token: 'T' }, '/proxy-hosts': [{ id: 1, domain_names: ['a.example.com'], forward_scheme: 'http', forward_host: '10.0.0.2', forward_port: 80, enabled: 1, meta: { nginx_online: true } }, { id: 2, domain_names: ['b.example.com'], enabled: 1, meta: { nginx_online: false, nginx_err: 'bad' } }, { id: 3, domain_names: ['c.example.com'], enabled: 0, meta: {} }],
      '/certificates': [{ id: 9, nice_name: 'a.example.com', expires_on: soon, provider: 'letsencrypt' }], '/redirection-hosts': [], '/streams': [], '/dead-hosts': [] }, { user: 'me@x.com', pass: 'pw' });
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ identity: 'me@x.com', secret: 'pw' }); expect(f.mock.calls[1][1].headers.Authorization).toBe('Bearer T');
    expect(d.rows.map(r => r.right)).toEqual(['offline', 'disabled', 'online']); expect(d.rows.map(r => r.pill)).toEqual(['bad', 'off', 'ok']); expect(d.filter).toBe('hosts'); expect(d.badge).toBe(1); expect(d.stats.map(s => s.v)).toEqual(['2/3', 1, 1, 1]);
    expect(d.extra[0].rows[0].sub).toMatch(/expires in [45] d/); expect(d.health.map(h => h.source)).toEqual(['hosts', 'certificates']);
  });
  it('is an auth error when no token comes back', async () => { vi.stubGlobal('fetch', routed({ '/api/tokens': {} })); await expect(loadInstance(newInstance('nginx-proxy-manager', { url: 'http://n', user: 'a', pass: 'b' }))).rejects.toMatchObject({ kind: 'auth' }); });
});
describe('unraid', () => {
  it('maps array, disks, capacity and metrics from separate queries', async () => {
    const { d, f } = await run('unraid', { '/graphql': (u, o) => { const q = JSON.parse(o.body).query;
      if (q.includes('parityCheckStatus')) return { data: { array: { state: 'STARTED', parityCheckStatus: { status: 'COMPLETED', progress: 100, errors: 0 } } } };
      if (q.includes('disks {')) return { data: { array: { disks: [{ name: 'disk1', status: 'DISK_OK', temp: 36 }, { name: 'disk2', status: 'DISK_DSBL', temp: 40 }, { name: 'disk3', status: 'DISK_NP' }], parities: [], caches: [] } } };
      if (q.includes('capacity')) return { data: { array: { capacity: { kilobytes: { free: '250', used: '750', total: '1000' } } } } };
      if (q.includes('metrics')) return { data: { metrics: { cpu: { percentTotal: 12.4 }, memory: { percentTotal: 48.2 } } } };
      return { errors: [{ message: 'Cannot query field "info"' }] }; } });
    expect(f.mock.calls[0][1].headers['x-api-key']).toBe('K'); expect(d.badge).toBe(1); expect(d.rows[0]).toMatchObject({ title: 'disk2', right: 'dsbl' });
    expect(d.stats.map(s => s.v)).toEqual(['Started', '75%', '12%', '48%', '40 °C']); expect(d.health[0]).toMatchObject({ source: 'disks' });
  });
  it('says so when the API is missing', async () => { vi.stubGlobal('fetch', routed({})); await expect(loadInstance(newInstance('unraid', { url: 'http://u', key: 'K' }))).rejects.toThrow(/did not answer/); });
  it('turns an unauthorised GraphQL error into an auth error', async () => { vi.stubGlobal('fetch', routed({ '/graphql': { errors: [{ message: 'Unauthorized' }] } })); await expect(loadInstance(newInstance('unraid', { url: 'http://u', key: 'K' }))).rejects.toMatchObject({ kind: 'auth' }); });
});
describe('uptime kuma', () => {
  const text = 'monitor_status{monitor_name="Web \\"A\\"",monitor_type="http"} 1\nmonitor_status{monitor_name="NAS",monitor_type="ping"} 0\nmonitor_response_time{monitor_name="Web \\"A\\"",monitor_type="http"} 42\n# HELP x\n';
  it('parses the Prometheus text', () => { expect(parseKuma(text)).toEqual([{ name: 'Web "A"', type: 'http', status: 1, ms: 42 }, { name: 'NAS', type: 'ping', status: 0, ms: NaN }]); });
  it('lists down monitors first and authenticates with the key as the password', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, text: async () => text })));
    const d = await loadInstance(newInstance('uptime-kuma', { url: 'http://k', key: 'uk2_x' }));
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Basic ' + btoa(':uk2_x')); expect(d.rows[0]).toMatchObject({ title: 'NAS', right: 'down' }); expect(d.badge).toBe(1); expect(d.health[0].source).toBe('monitors');
  });
});
describe('tailscale', () => {
  it('maps devices, updates and key expiry', async () => {
    const soon = new Date(Date.now() + 5 * 86400000).toISOString(), old = new Date(Date.now() - 3 * 3600000).toISOString();
    const { d, f } = await run('tailscale', { '/devices': { devices: [{ id: '1', hostname: 'nas', os: 'linux', addresses: ['100.1.1.1'], connectedToControl: true, updateAvailable: true, expires: soon }, { id: '2', hostname: 'phone', os: 'iOS', connectedToControl: false, lastSeen: old }] } }, { url: 'https://api.tailscale.com' });
    expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer K'); expect(d.rows[0]).toMatchObject({ title: 'phone', right: '3 h ago' }); expect(d.stats.map(s => s.v)).toEqual(['1/2', 1, 1]); expect(d.health[0]).toMatchObject({ source: 'keys', type: 'warning' });
  });
});
describe('immich', () => {
  it('maps statistics, storage and jobs, and tolerates a non-admin key', async () => {
    const { d, f } = await run('immich', { '/server/about': { version: 'v1.2.3' }, '/server/statistics': { photos: 1000, videos: 20, usageByUser: [{ userName: 'Sam', photos: 900, videos: 10, usage: 2 ** 30 }] }, '/server/storage': { diskUsagePercentage: 63.2 }, '/api/jobs': { thumbnail: { jobCounts: { active: 1, waiting: 2, failed: 3 } } } });
    expect(f.mock.calls[0][1].headers['x-api-key']).toBe('K'); expect(d.badge).toBe(3); expect(d.stats.map(s => s.v)).toEqual(['1,000', '20', '63%', '3 busy']); expect(d.rows[0].title).toBe('Sam');
    const e = await run('immich', { '/server/about': { version: 'v1' } }); expect(e.d.stats).toEqual([]); expect(e.d.foot).toContain('admin');
  });
});
describe('jellyfin', () => {
  it('maps sessions, counts and recent items with an API key', async () => {
    const { d, f } = await run('jellyfin', { '/Sessions': [{ Id: 's', UserName: 'sam', DeviceName: 'TV', NowPlayingItem: { Name: 'Ep', SeriesName: 'Show', RunTimeTicks: 1000 }, PlayState: { PositionTicks: 250, PlayMethod: 'Transcode' } }, { Id: 'idle' }],
      '/Items/Counts': { MovieCount: 5, SeriesCount: 2 }, '/Items?': { Items: [{ Id: 'i', Name: 'Film', Type: 'Movie', ProductionYear: 2026, DateCreated: '2026-11-27T00:00:00Z' }] } });
    expect(f.mock.calls[0][1].headers['X-Emby-Token']).toBe('K'); expect(d.badge).toBe(1); expect(d.rows[0]).toMatchObject({ title: 'Show — Ep', progress: 25 });
    expect(d.stats.map(s => s.v)).toEqual([1, 1, 5, 2]); expect(d.extra[0].rows[0].title).toBe('Film');
  });
  it('still shows streams when counts and recent items fail', async () => { const { d } = await run('jellyfin', { '/Sessions': [] }); expect(d.stats.map(s => s.k)).toEqual(['Streams', 'Transcoding']); expect(d.extra[0].rows).toEqual([]); });
});
describe('unifi', () => {
  const site = { data: [{ id: 'S1', internalReference: 'default' }] };
  it('maps devices, clients and the internet speed test', async () => {
    const now = Math.floor(Date.now() / 1000) - 7200;
    const { d, f } = await run('unifi', { '/integration/v1/sites?': site, '/devices': { data: [{ id: 'a', name: 'GW', model: 'UCG', state: 'ONLINE', firmwareUpdatable: true }, { id: 'b', name: 'AP', state: 'OFFLINE' }] },
      '/clients': { totalCount: 3, data: [{ id: 'c', name: 'Pixel', type: 'WIRELESS' }, { id: 'd', type: 'WIRED', macAddress: 'aa' }] },
      '/stat/health': { data: [{ subsystem: 'wan', status: 'ok', isp_name: 'ISP', wan_ip: '1.2.3.4' }, { subsystem: 'www', status: 'ok', xput_down: 912.4, xput_up: 40.8, speedtest_ping: 9, speedtest_lastrun: now }] } });
    expect(f.mock.calls[0][1].headers['X-API-KEY']).toBe('K');
    expect(d.badge).toBe(1); expect(d.stats[0]).toMatchObject({ k: 'Devices', v: '1/2' });
    expect(d.rows[0].title).toBe('AP'); expect(d.clientStats.map(x => x.v)).toEqual([3, 1, 1]);
    expect(d.internet.stats.map(x => x.v)).toEqual(['Online', '912', '41', '9 ms']); expect(d.internet.foot).toContain('2 h ago'); expect(d.internet.speed).toBe(true);
    expect(d.health.map(h => h.source)).toEqual(['devices']);
    expect(d.appUpdates).toEqual([expect.objectContaining({ title: 'GW', sub: 'UCG · firmware', right: 'update' })]);
    expect(d.firmwareRows.map(r => [r.title, r.right, r.pill])).toEqual([['GW', 'update', 'warn'], ['AP', 'offline', 'bad']]);
    expect(d.rows.map(r => [r.title, r.right])).toEqual([['AP', 'offline'], ['GW', 'update']]); expect(d.rows[1].pill).toBe('warn'); expect(d.stats.find(x => x.k === 'Updates')).toEqual({ k: 'Updates', v: 1, tone: 'warn' });
  });
  it('shows dashes, not zeros, when the gateway has no speed test result, and uses live traffic and latency', async () => {
    const { d } = await run('unifi', { '/integration/v1/sites?': site, '/devices': { data: [] }, '/clients': { data: [] },
      '/stat/health': { data: [{ subsystem: 'wan', status: 'ok', isp_name: 'ISP', 'rx_bytes-r': 12500000, 'tx_bytes-r': 625000 }, { subsystem: 'www', status: 'ok', xput_down: 0, xput_up: 0, speedtest_ping: 0, latency: 14 }] } });
    expect(d.internet.stats.map(x => [x.k, x.v])).toEqual([['Status', 'Online'], ['Down now', '100 Mbps'], ['Up now', '5.0 Mbps'], ['Ping', '14 ms']]); expect(d.internet.speed).toBe(false); expect(d.internet.foot).toBe('ISP\nNo speed test result yet');
    const none = await run('unifi', { '/integration/v1/sites?': site, '/devices': { data: [] }, '/clients': { data: [] }, '/stat/health': { data: [{ subsystem: 'www', status: 'ok', xput_down: 0, xput_up: 0, speedtest_ping: 0 }] } });
    expect(none.d.internet.stats.map(x => x.v)).toEqual(['Online', '–', '–', '–']); expect(none.d.internet.foot).toBe('No speed test result yet');
  });
  it('reads the speed test from the gateway device record when the health endpoint has none', async () => {
    const run0 = Math.floor(Date.now() / 1000) - 180;
    const { d } = await run('unifi', { '/integration/v1/sites?': site, '/devices': { data: [] }, '/clients': { data: [] },
      '/stat/health': { data: [{ subsystem: 'wan', status: 'ok', isp_name: 'ISP' }, { subsystem: 'www', status: 'ok', xput_down: 0, xput_up: 0, speedtest_ping: 0, latency: 9 }] },
      '/stat/device': { data: [{ type: 'ugw', 'speedtest-status': { xput_download: 487.2, xput_upload: 38.9, latency: 11, rundate: run0 } }] } });
    expect(d.internet.stats.map(x => [x.k, x.v])).toEqual([['Status', 'Online'], ['Down Mbps', '487'], ['Up Mbps', '39'], ['Ping', '9 ms']]); expect(d.internet.speed).toBe(true); expect(d.internet.foot).toBe('ISP\nSpeed test 487 ↓ 39 ↑ Mbps · 3 min ago');
    expect(d.internet.src).toMatch(/health 0\/0.*device 487.2\/38.9/);
  });
  it('Internet shows live Mbps in the tiles and the last speed test underneath', async () => {
    const { d } = await run('unifi', { '/integration/v1/sites?': site, '/devices': { data: [] }, '/clients': { data: [] },
      '/stat/health': { data: [{ subsystem: 'wan', status: 'ok', isp_name: 'ISP', wan_ip: '1.2.3.4', 'rx_bytes-r': 2500000, 'tx_bytes-r': 125000 }, { subsystem: 'www', status: 'ok', xput_down: 900, xput_up: 100, speedtest_ping: 8, latency: 3, speedtest_lastrun: Math.floor(Date.now() / 1000) - 300 }] } });
    expect(d.internet.stats.map(x => [x.k, x.v])).toEqual([['Status', 'Online'], ['Down now', '20 Mbps'], ['Up now', '1.0 Mbps'], ['Ping', '3 ms']]);
    expect(d.internet.foot).toBe('ISP · 1.2.3.4\nSpeed test 900 ↓ 100 ↑ Mbps · 5 min ago'); expect(d.internet.speed).toBe(true); expect(d.internet.src).toMatch(/live 20 Mbps \/ 1\.0 Mbps/);
  });
  it('the Network widget replaces the UniFi Stats slot', async () => {
    const { VIEWS, viewData } = await import('../js/lib/views.js'), inst = { type: 'unifi' };
    expect(VIEWS.unifi.map(v => v.key)).toEqual(['devices', 'firmware', 'clients', 'internet', 'stats', 'appupdates']); expect(VIEWS.unifi.find(v => v.key === 'stats').label).toBe('Network');
    expect(viewData(inst, 'stats', { network: { stats: [{ k: 'Clients', v: 1 }], foot: 'Home' }, stats: [] }).stats[0].k).toBe('Clients');
  });
  it('builds the Network widget tiles', async () => {
    const { d } = await run('unifi', { '/integration/v1/sites?': { data: [{ id: 'S1', name: 'Home', internalReference: 'default' }] }, '/devices': { data: [{ id: 'g', name: 'GW', model: 'UDM-Pro', state: 'ONLINE', features: ['gateway'] }, { id: 'a', name: 'AP', state: 'OFFLINE', firmwareUpdatable: true }] },
      '/clients': { totalCount: 3, data: [{ id: 'c', type: 'WIRELESS' }, { id: 'd', type: 'WIRED' }, { id: 'e', type: 'WIRELESS' }] } });
    expect(d.network.stats.map(x => [x.k, x.v])).toEqual([['Clients', 3], ['Wi-Fi', 2], ['Wired', 1], ['Devices', '1/2']]); expect(d.network.foot).toBe('1 offline · 1 firmware update'); const ok = await run('unifi', { '/integration/v1/sites?': { data: [{ id: 'S1', name: 'Home' }, { id: 'S2', name: 'Cabin' }] }, '/devices': { data: [{ id: 'g', state: 'ONLINE' }] }, '/clients': { data: [] } }); expect(ok.d.network.foot).toBe('Home · All devices online · no firmware updates');
  });
  it('still works when the older health endpoint is unreadable', async () => {
    const { d } = await run('unifi', { '/integration/v1/sites?': site, '/devices': { data: [] }, '/clients': { data: [] } });
    expect(d.internet.stats[0].v).toBe('–'); expect(d.internet.speed).toBe(false); expect(d.badge).toBe(0);
  });
  it('reports internet down', async () => {
    const { d } = await run('unifi', { '/integration/v1/sites?': site, '/devices': { data: [] }, '/clients': { data: [] }, '/stat/health': { data: [{ subsystem: 'wan', status: 'error' }] } });
    expect(d.badge).toBe(1); expect(d.health[0]).toMatchObject({ source: 'internet', type: 'error' });
  });
});
describe('dockhand', () => {
  it('aggregates environments with a bearer token', async () => {
    const { d, f } = await run('dockhand', { '/api/environments': [{ id: 1, name: 'local' }, { id: 2, name: 'nas' }], 'env=1': u => u.includes('pending') ? [{ id: 'a' }, { id: 'b' }] : [{ state: 'running' }, { state: 'running' }, { state: 'exited' }], 'env=2': u => u.includes('pending') ? { count: 1 } : [{ state: 'running', health: 'unhealthy' }] }, { key: 'dh_tok' });
    expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer dh_tok');
    expect(d.stats.map(s => s.v)).toEqual(['3/4', 3, 1]); expect(d.badge).toBe(4); expect(d.rows.map(r => r.title)).toEqual(['local', 'nas']);
  });
  it('single environment, no token, no header', async () => {
    const { d, f } = await run('dockhand', { 'env=7': u => u.includes('pending') ? [] : [{ state: 'running' }] }, { key: '', env: '7' });
    expect(f.mock.calls[0][1].headers.Authorization).toBeUndefined(); expect(d.stats[0].v).toBe('1/1'); expect(d.rows.map(r => r.title)).toEqual(['Environment 7']); expect(d.rows[0].sub).toBe('1 of 1 running');
  });
  it('401 is an auth error', async () => { vi.stubGlobal('fetch', async () => json({}, 401)); await expect(loadInstance(newInstance('dockhand', { url: 'http://d', env: '1' }))).rejects.toMatchObject({ kind: 'auth' }); });
});
import { act } from '../js/lib/api.js';
const calls = f => f.mock.calls.map(([u, o]) => `${o?.method || 'GET'} ${u}`);
describe('controls', () => {
  const on = (type, over = {}) => newInstance(type, { url: 'http://h:1', key: 'K', controls: true, ...over });
  it('refuses when controls are off', async () => { vi.stubGlobal('fetch', async () => json({})); await expect(act(newInstance('seerr', { url: 'http://s' }), 1, 'approve')).rejects.toThrow(/turned off/); });
  it('loaders only emit controls when enabled', async () => {
    const m = { '/queue': { totalRecords: 1, records: [{ id: 5, title: 'Rel', size: 100, sizeleft: 40, status: 'downloading' }] }, '/calendar': [], '/wanted/missing': { totalRecords: 0 } };
    const off = (await run('sonarr', m)).d, onn = (await run('sonarr', m, { controls: true })).d;
    expect(off.controls).toBeUndefined(); expect(off.extra[0].rows[0].actions).toBeUndefined();
    expect(onn.controls.map(c => c.key)).toEqual(['search-missing', 'rss', 'refresh']); expect(onn.extra[0].rows[0]).toMatchObject({ id: 5, progress: 60 }); expect(onn.extra[0].rows[0].actions[0].confirm).toMatch(/Rel/);
  });
  it('sonarr command and queue removal', async () => {
    const f = vi.fn(async () => json({})); vi.stubGlobal('fetch', f);
    await act(on('sonarr'), null, 'search-missing'); await act(on('radarr'), null, 'search-missing'); await act(on('sonarr'), 5, 'remove');
    expect(calls(f)).toEqual(['POST http://h:1/api/v3/command', 'POST http://h:1/api/v3/command', 'DELETE http://h:1/api/v3/queue/5?removeFromClient=true&blocklist=false']);
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ name: 'MissingEpisodeSearch' }); expect(JSON.parse(f.mock.calls[1][1].body)).toEqual({ name: 'MissingMoviesSearch' });
  });
  it('nzbget pause, rate and item delete use JSON-RPC', async () => {
    const f = vi.fn(async () => json({ result: true })); vi.stubGlobal('fetch', f);
    const i = on('nzbget', { user: 'u', pass: 'p' });
    await act(i, null, 'pause'); await act(i, null, 'rate:10240'); await act(i, 7, 'delete-item');
    const rpc = f.mock.calls.map(c => JSON.parse(c[1].body));
    expect(rpc).toEqual([{ method: 'pausedownload', params: [], id: 1 }, { method: 'rate', params: [10240], id: 1 }, { method: 'editqueue', params: ['GroupDelete', '', [7]], id: 1 }]);
  });
  it('home assistant calls the right service', async () => {
    const f = vi.fn(async () => json([])); vi.stubGlobal('fetch', f);
    await act(on('home-assistant'), 'lock.front_door', 'unlock'); await act(on('home-assistant'), 'light.hall', 'toggle');
    expect(calls(f)).toEqual(['POST http://h:1/api/services/lock/unlock', 'POST http://h:1/api/services/light/toggle']); expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ entity_id: 'lock.front_door' });
  });
  it('home assistant row actions depend on domain and state', async () => {
    const { d } = await run('home-assistant', { '/api/states': [{ entity_id: 'lock.a', state: 'locked', attributes: {} }, { entity_id: 'script.b', state: 'off', attributes: {} }, { entity_id: 'sensor.c', state: '1', attributes: {} }] }, { controls: true, entities: 'lock.a, script.b, sensor.c' });
    expect(d.rows.map(r => r.actions?.[0].key)).toEqual(['unlock', 'turn_on', undefined]); expect(d.rows[0].actions[0].confirm).toBeTruthy();
  });
  it('pi-hole v6 pause and enable', async () => {
    const f = vi.fn(async (u, o = {}) => json(u.endsWith('/api/auth') && o.method === 'POST' ? { session: { valid: true, sid: 'S' } } : {})); vi.stubGlobal('fetch', f);
    const i = on('pi-hole', { key: '', pass: 'pw' });
    expect(await act(i, null, 'pause:300')).toMatch(/5 min/); await act(i, null, 'enable');
    const posts = f.mock.calls.filter(c => c[0].endsWith('/api/dns/blocking')).map(c => JSON.parse(c[1].body)); expect(posts).toEqual([{ blocking: false, timer: 300 }, { blocking: true }]);
  });
  it('pi-hole v5 pause uses the token', async () => { const f = vi.fn(async () => json({})); vi.stubGlobal('fetch', f); await act(on('pi-hole', { key: 'TOK', pass: '' }), null, 'pause:1800'); expect(f.mock.calls[0][0]).toBe('http://h:1/admin/api.php?disable=1800&auth=TOK'); });
  it('pi-hole shows paused state and offers enable', async () => {
    const { d } = await run('pi-hole', { '/api/auth': (u, o) => o.method === 'POST' ? { session: { valid: true, sid: 'S' } } : {}, '/api/stats/summary': { queries: { total: 1, blocked: 0, percent_blocked: 0 }, gravity: { domains_being_blocked: 1 } }, '/api/dns/blocking': { blocking: 'disabled', timer: 120 } }, { key: '', pass: 'pw', controls: true });
    expect(d.stats[2].v).toBe('Paused'); expect(d.controls.map(c => c.key)).toEqual(['enable']); expect(d.foot).toMatch(/2 min/);
  });
  it('dockhand container actions and update list', async () => {
    const { d } = await run('dockhand', { '/api/environments': [{ id: 1, name: 'local' }], 'env=1': u => u.includes('pending') ? [{ id: 'c2' }] : [{ id: 'c1', name: 'web', state: 'running' }, { id: 'c2', name: 'db', state: 'running', image: 'pg:16' }, { id: 'c3', name: 'old', state: 'exited' }] }, { controls: true });
    const rows = d.extra[0].rows; expect(rows.map(r => r.title)).toEqual(['db', 'old', 'web']); expect(rows[0].actions.map(a => a.key)).toEqual(['update', 'restart', 'stop']); expect(rows[1].actions.map(a => a.key)).toEqual(['start']);
    expect(rows.map(r => [r.right, r.pill])).toEqual([['running', 'ok'], ['stopped', 'bad'], ['running', 'ok']]);
    const f = vi.fn(async () => json({})); vi.stubGlobal('fetch', f);
    await act(on('dockhand'), '1:c2', 'update');
    expect(calls(f)).toEqual(['POST http://h:1/api/containers/batch-update?env=1']); expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer K'); expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ containerIds: ['c2'] });
  });
  it('dockhand lists containers read-only without Controls, with status pills', async () => {
    const { d } = await run('dockhand', { '/api/environments': [{ id: 1, name: 'local' }], 'env=1': u => u.includes('pending') ? [] : [{ id: 'a', name: 'a', state: 'running', health: 'unhealthy' }, { id: 'b', name: 'b', state: 'paused' }, { id: 'c', name: 'c', state: 'exited' }, { id: 'd', name: 'd', state: 'running' }] }, {});
    const rows = d.extra[0].rows; expect(rows.map(r => [r.title, r.right, r.pill])).toEqual([['a', 'unhealthy', 'warn'], ['b', 'paused', 'warn'], ['c', 'stopped', 'bad'], ['d', 'running', 'ok']]);
    expect(rows.every(r => !r.actions)).toBe(true); expect(d.controls).toBeUndefined();
  });
  it('dockhand shows update badges, an Update all button, and reports what a check found', async () => {
    vi.useFakeTimers();
    try {
      const map = { '/api/environments': [{ id: 1, name: 'local' }], 'env=1': u => (u.includes('pending') ? [{ id: 'c2' }, 'web'] : u.includes('check-updates') ? {} : [{ id: 'c1', name: 'web', state: 'running' }, { id: 'c2', name: 'db', state: 'running' }, { id: 'c3', name: 'old', state: 'running' }]) };
      const { d } = await run('dockhand', map, { controls: true });
      expect(d.extra[0].rows.filter(r => r.badge).map(r => r.title).sort()).toEqual(['db', 'web']);
      expect(d.controls.map(c => c.label)).toEqual(['Check for updates', 'Update all (2)']);
      let f = routed(map); vi.stubGlobal('fetch', f);
      const p = act(on('dockhand'), null, 'check-updates'); await vi.advanceTimersByTimeAsync(20000);
      expect(await p).toBe('2 updates available: web, db'); expect(calls(f).some(c => c.startsWith('POST') && c.includes('check-updates?env=1'))).toBe(true);
      f = routed(map); vi.stubGlobal('fetch', f); await act(on('dockhand'), null, 'update-all');
      expect(calls(f).filter(c => c.startsWith('POST'))).toEqual(['POST http://h:1/api/containers/batch-update?env=1', 'POST http://h:1/api/containers/batch-update?env=1']);
    } finally { vi.useRealTimers(); }
  });
  it('dockhand reads the real pending-updates shape and ignores entries without an image update', async () => {
    const { d } = await run('dockhand', { '/api/environments': [{ id: 1, name: 'local' }], 'env=1': u => (u.includes('pending') ? { environmentId: 1, pendingUpdates: [{ containerId: 'c1', containerName: 'web', hasImageUpdate: true }, { containerId: 'c2', containerName: 'db', hasImageUpdate: false }] } : [{ id: 'c1', name: 'web', state: 'running' }, { id: 'c2', name: 'db', state: 'running' }]) }, { controls: true });
    expect(d.stats[1].v).toBe(1); expect(d.badge).toBe(1); expect(d.extra[0].rows.filter(r => r.badge).map(r => r.title)).toEqual(['web']); expect(d.controls.map(c => c.label)).toContain('Update all (1)');
  });
  it('dockhand lists every container with its stack, and updates several at once', async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: 'c' + i, name: 'n' + i, state: 'running', labels: i < 3 ? { 'com.docker.compose.project': 'servarr' } : {} }));
    const { d } = await run('dockhand', { '/api/environments': [{ id: 1, name: 'local' }], 'env=1': u => (u.includes('pending') ? { pendingUpdates: [] } : many) }, { controls: true });
    expect(d.extra[0].rows.length).toBe(20); expect(d.extra[0].filter).toBe('containers'); expect(d.extra[0].rows.filter(r => r.stack === 'servarr').length).toBe(3);
    const f = vi.fn(async () => json({})); vi.stubGlobal('fetch', f);
    expect(await act(on('dockhand'), '1:c1|web,1:c2|db', 'update-many')).toBe('Updated 2');
    expect(calls(f)).toEqual(['POST http://h:1/api/containers/batch-update?env=1', 'POST http://h:1/api/containers/batch-update?env=1']);
  });
  it('dockhand update pulls via batch-update and reports what Dockhand says', async () => {
    const reply = r => { const f = vi.fn(async () => json(r)); vi.stubGlobal('fetch', f); return f; };
    reply({ success: true, results: [{ containerId: 'c1', containerName: 'web', success: true }] });
    expect(await act(on('dockhand'), '1:c1', 'update')).toBe('Updated');
    reply({ success: true, results: [{ containerId: 'c1', containerName: 'web', success: true, error: 'Skipped - dockhand.update=false label' }] });
    expect(await act(on('dockhand'), '1:c1', 'update')).toMatch(/Skipped/);
    reply({ success: false, results: [{ containerId: 'c1', containerName: 'web', success: false, error: 'pull access denied' }] });
    await expect(act(on('dockhand'), '1:c1', 'update')).rejects.toThrow('pull access denied');
    reply({ success: false, results: [{ success: false, error: 'x' }, { success: true }] });
    expect(await act(on('dockhand'), '1:a|a,1:b|b', 'update-many')).toBe('Updated 0, failed: a, b');
  });
  it('nginx proxy manager lists every host, not just ten', async () => {
    const hosts = Array.from({ length: 16 }, (_, i) => ({ id: i, domain_names: ['h' + i + '.x'], enabled: 1, meta: { nginx_online: true } }));
    const { d } = await run('nginx-proxy-manager', { '/api/tokens': { token: 'T' }, '/proxy-hosts': hosts, '/certificates': [], '/redirection-hosts': [], '/streams': [], '/dead-hosts': [] }, { user: 'u', pass: 'p' });
    expect(d.rows.length).toBe(16);
  });
  it('tautulli terminate and prowlarr testall report', async () => {
    let f = vi.fn(async () => json({})); vi.stubGlobal('fetch', f); await act(on('tautulli'), 'sid1', 'terminate'); expect(f.mock.calls[0][0]).toContain('cmd=terminate_session&session_id=sid1');
    f = vi.fn(async () => json([{ isValid: true }, { isValid: false }])); vi.stubGlobal('fetch', f); expect(await act(on('prowlarr'), null, 'testall')).toMatch(/1 indexer failed/);
  });
});
describe('sabnzbd', () => {
  const Q = { queue: { paused: false, kbpersec: '2048.0', mbleft: '1024', noofslots: 1, diskspace1: '812.3', slots: [{ nzo_id: 'SAB_1', filename: 'Rel', mb: '2048', percentage: '50', status: 'Downloading', timeleft: '0:08:20' }] } };
  it('maps the queue', async () => { const { d, f } = await run('sabnzbd', { '/api?mode=queue': Q }, { controls: true }); expect(f.mock.calls[0][0]).toContain('apikey=K'); expect(d.stats.map(s => s.v)).toEqual(['2.0 MB/s', '1.0 GB', '8m']); expect(d.rows[0]).toMatchObject({ id: 'SAB_1', progress: 50, right: '0:08:20' }); expect(d.controls[0].key).toBe('pause'); expect(d.badge).toBe(1); });
  it('bad key is an auth error', async () => { vi.stubGlobal('fetch', routed({ '/api': { error: 'API Key Incorrect' } })); await expect(loadInstance(newInstance('sabnzbd', { url: 'http://s', key: 'x' }))).rejects.toMatchObject({ kind: 'auth' }); });
  it('actions build the right query', async () => {
    const f = vi.fn(async () => json({ status: true })); vi.stubGlobal('fetch', f); const i = newInstance('sabnzbd', { url: 'http://s:8080', key: 'K', controls: true });
    await act(i, null, 'pause'); await act(i, null, 'rate:10M'); await act(i, 'SAB_1', 'delete-item');
    expect(f.mock.calls.map(c => c[0].split('&').slice(2).join('&'))).toEqual(['mode=pause', 'mode=config&name=set_speedlimit&value=10M', 'mode=queue&name=delete&value=SAB_1']);
  });
});
describe('service health', () => {
  const base = { '/queue': { totalRecords: 2 }, '/calendar': [], '/wanted/missing': { totalRecords: 0 } };
  it('sonarr maps the health list and counts warnings and errors in the badge', async () => {
    const { d } = await run('sonarr', { ...base, '/health': [{ source: 'IndexerStatusCheck', type: 'warning', message: 'Indexers unavailable: X' }, { source: 'RootFolderCheck', type: 'error', message: 'Missing folder' }, { source: 'UpdateCheck', type: 'notice', message: 'Update available' }] });
    expect(d.health.map(h => h.type)).toEqual(['warning', 'error', 'notice']); expect(d.badge).toBe(4);
  });
  it('radarr with no issues has an empty list', async () => { const { d } = await run('radarr', { ...base, '/health': [] }); expect(d.health).toEqual([]); expect(d.badge).toBe(2); });
  it('a health endpoint that fails does not break the widget', async () => { const { d } = await run('sonarr', base); expect(d.health).toBeNull(); expect(d.badge).toBe(2); });
});
