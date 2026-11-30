import { relDay, pad, dateISO, rate, bytes, bytes2, mbpsText, eta, pct, b64 } from './format.js';
import { SERVICES, hasWidget } from './services.js';
import { demoData } from './demo.js';
import { shapeOf, cleanPath } from './diag.js';

export class ApiError extends Error { constructor(kind, msg, status) { super(msg); this.kind = kind; this.status = status; } }
let tap = null; // diagnostics hook: receives { path, status, shape } for each request
export const setTap = f => { tap = f; };
export async function req(url, { method = 'GET', headers = {}, body, timeout = 8000 } = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { method, headers, body, signal: ctl.signal, credentials: 'omit', cache: 'no-store' });
    if (tap) tap({ path: cleanPath(url), status: r.status, shape: null });
    if (r.status === 401 || r.status === 403) throw new ApiError('auth', `Authentication failed (${r.status})`, r.status);
    if (!r.ok) throw new ApiError('http', `HTTP ${r.status}`, r.status);
    const txt = await r.text();
    let parsed; try { parsed = txt ? JSON.parse(txt) : {}; } catch { parsed = txt; }
    if (tap) tap({ path: cleanPath(url), status: r.status, shape: shapeOf(parsed), update: true });
    return parsed;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e.name === 'AbortError') throw new ApiError('timeout', 'No response after 8 seconds');
    throw new ApiError('network', "Can't connect — check the URL, certificate and host permission");
  } finally { clearTimeout(t); }
}
// Reads Uptime Kuma's Prometheus text: monitor_status{monitor_name="x",monitor_type="http"} 1, plus monitor_response_time (ms).
export function parseKuma(text) {
  const labels = s => Object.fromEntries([...s.matchAll(/(\w+)="((?:[^"\\]|\\.)*)"/g)].map(m => [m[1], m[2].replace(/\\(.)/g, '$1')]));
  const by = new Map();
  for (const line of String(text).split('\n')) {
    const m = /^(monitor_status|monitor_response_time)\{([^}]*)\}\s+(-?[\d.]+)/.exec(line); if (!m) continue;
    const l = labels(m[2]), k = l.monitor_name || ''; if (!k) continue;
    const e = by.get(k) || { name: k, type: l.monitor_type || '', status: NaN, ms: NaN };
    if (m[1] === 'monitor_status') e.status = Number(m[3]); else e.ms = Number(m[3]);
    by.set(k, e);
  }
  return [...by.values()].filter(e => Number.isFinite(e.status));
}
export const base = inst => (inst.url || '').trim().replace(/\/+$/, '');
// The service's own health list (what its web interface shows as warnings). null = could not be read.
async function healthOf(b, H) {
  try {
    const r = await req(`${b}/api/v3/health`, { headers: H });
    return Array.isArray(r) ? r.filter(x => x && x.type !== 'ok').map(x => ({ source: String(x.source || ''), type: ['error', 'warning', 'notice'].includes(x.type) ? x.type : 'warning', message: String(x.message || '') })) : [];
  } catch { return null; }
}
const issueCount = hl => (hl || []).filter(x => x.type !== 'notice').length;
const tone = (n, t = 'warn') => (n > 0 ? t : undefined);
// Container state as a coloured pill: running green, unhealthy/restarting/paused yellow, stopped red.
export function containerStatus(state, unhealthy) {
  const s = String(state || '').toLowerCase();
  if (unhealthy) return { label: 'unhealthy', tone: 'warn' };
  if (s === 'running') return { label: 'running', tone: 'ok' };
  if (s === 'restarting' || s === 'paused') return { label: s, tone: 'warn' };
  return { label: s === 'exited' || s === 'dead' || s === 'created' || !s ? 'stopped' : s, tone: 'bad' };
}
const s2 = n => pad(n);
// DSM's login error codes, in words you can act on.
const DSM_STATE = { attention: 'Needs attention', degraded: 'Degraded', crashed: 'Crashed', failed: 'Failed', background: 'Checking', repairing: 'Repairing', expanding: 'Expanding' };

// Percent used: whole numbers, but two decimals from 99% so a nearly full volume does not read as 100%.
// Used space as a colour: green under 95%, yellow from 95%, red from 98%. DSM's own "attention" flag keeps it at least yellow.
export const volumeTone = (p, attention) => (p >= 98 ? 'bad' : p >= 95 || attention ? 'warn' : 'ok');
// Always two decimals, rounded down so a nearly full volume never reads 100.00%.
export const usedText = (used, tot) => { const p = tot ? (used / tot) * 100 : 0; return (p >= 100 ? 100 : Math.floor(p * 100 + 1e-9) / 100).toFixed(2) + '%'; };
// DSM updates. The check asks Synology's servers, so it is slow: keep each answer for an hour.
const DSM_UPD = new Map();
export const cmpVer = (a, b) => { const A = String(a || '').match(/\d+/g) || [], B = String(b || '').match(/\d+/g) || []; for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (+A[i] || 0) - (+B[i] || 0); if (d) return d < 0 ? -1 : 1; } return 0; };
async function dsmCached(key, fn) { const h = DSM_UPD.get(key); if (h && Date.now() - h.t < 3600000) return h.v; let v = null; try { v = await fn(); } catch { v = null; } DSM_UPD.set(key, { t: Date.now(), v }); return v; }
// When the (hourly cached) DSM update checks last ran for a service: the older of the two.
const dsmCheckedAt = id => { const t = ['dsm', 'pkg'].map(k => DSM_UPD.get(id + ':' + k)?.t).filter(Boolean); return t.length ? Math.min(...t) : 0; };
async function dsmUpdate(call) {
  const d = await call('SYNO.Core.Upgrade', 'check').catch(() => call('SYNO.Core.Upgrade.Server', 'check')), u = d?.update || d || {};
  return { available: u.available === true || u.available === 'true', version: String(u.version || '').trim() };
}
async function dsmPackages(call) {
  const [have, srv] = await Promise.all([call('SYNO.Core.Package', 'list', 1, { additional: '["status"]' }), call('SYNO.Core.Package.Server', 'list', 2, { blforcereload: 'false', blloadothers: 'false' })]);
  const mine = new Map((have?.packages || []).map(p => [p.id, p]));
  return (srv?.packages || []).filter(p => mine.has(p.id) && p.version && cmpVer(p.version, mine.get(p.id).version) > 0).map(p => ({ id: p.id, name: mine.get(p.id).dname || p.dname || p.name || p.id, from: mine.get(p.id).version, to: p.version }));
}
const DSM_LOGIN = {
  400: 'Authentication failed (bad username or password)',
  401: 'This DSM account is disabled. Enable it in Control Panel → User & Group',
  402: 'DSM refused this login (error 402). The account may be denied DSM access (User & Group → Permissions → Applications) or this computer\'s IP may be blocked (Security → Protection)',
  403: '2-step verification is on for this account; use an account without it', 404: '2-step verification is on for this account; use an account without it',
  406: 'DSM requires 2-factor authentication for this account; use an account without it',
  407: 'This computer\'s IP is blocked by DSM. Allow it under Control Panel → Security → Protection',
  408: 'This DSM password has expired. Log in to DSM in a browser and change it', 409: 'This DSM password has expired. Log in to DSM in a browser and change it', 410: 'DSM wants this password changed. Log in in a browser and change it'
};
const ARR = { sonarr: { search: 'MissingEpisodeSearch', refresh: 'RefreshSeries' }, radarr: { search: 'MissingMoviesSearch', refresh: 'RefreshMovie' } };
const arrControls = inst => (inst.controls ? [{ key: 'search-missing', label: 'Search missing' }, { key: 'rss', label: 'RSS sync' }, { key: 'refresh', label: 'Refresh' }] : undefined);
const queueRows = (inst, q) => (q.records || []).slice(0, 5).map(r => ({ id: r.id, title: r.title || 'Unknown', sub: `${bytes(r.size)} · ${r.status || ''}`, progress: pct((r.size || 0) - (r.sizeleft || 0), r.size || 0),
  actions: inst.controls ? [{ key: 'remove', label: 'Remove', danger: true, confirm: `Remove "${r.title}" from the queue and the download client?` }] : undefined }));

const L = {
  async sonarr(inst) {
    const b = base(inst), H = { 'X-Api-Key': inst.key }, now = new Date(), end = new Date(now.getTime() + 30 * 864e5);
    const [q, cal, miss, health] = await Promise.all([
      req(`${b}/api/v3/queue?pageSize=50`, { headers: H }),
      req(`${b}/api/v3/calendar?start=${dateISO(now)}&end=${dateISO(end)}&includeSeries=true`, { headers: H }),
      req(`${b}/api/v3/wanted/missing?pageSize=1`, { headers: H }), healthOf(b, H)]);
    const upcoming = [...cal].sort((a, c) => new Date(a.airDateUtc) - new Date(c.airDateUtc)).slice(0, 40).map(e => ({
      id: e.id, title: e.series?.title || 'Unknown', sub: `S${s2(e.seasonNumber)}E${s2(e.episodeNumber)} · ${e.title || ''}`, right: relDay(e.airDateUtc), when: e.airDateUtc,
      poster: `/api/v3/mediacover/${e.seriesId}/poster-250.jpg` })), week = upcoming.filter(e => Date.parse(e.when) <= now.getTime() + 7 * 864e5), rows = week.slice(0, 8);
    return { badge: q.totalRecords + issueCount(health), health, stats: [{ k: 'Queue', v: q.totalRecords }, { k: 'Upcoming 7d', v: week.length }, { k: 'Missing', v: miss.totalRecords, tone: tone(miss.totalRecords) }], listTitle: 'Upcoming', rows, upcoming, extra: [{ title: 'Queue', rows: queueRows(inst, q) }], controls: arrControls(inst) };
  },
  async radarr(inst) {
    const b = base(inst), H = { 'X-Api-Key': inst.key }, now = new Date(), end = new Date(now.getTime() + 30 * 864e5);
    const [q, cal, miss, health] = await Promise.all([
      req(`${b}/api/v3/queue?pageSize=50`, { headers: H }),
      req(`${b}/api/v3/calendar?start=${dateISO(now)}&end=${dateISO(end)}`, { headers: H }),
      req(`${b}/api/v3/wanted/missing?pageSize=1`, { headers: H }), healthOf(b, H)]);
    const when = m => m.digitalRelease || m.physicalRelease || m.inCinemas;
    const upcoming = [...cal].sort((a, c) => new Date(when(a)) - new Date(when(c))).slice(0, 40).map(m => ({
      id: m.id, title: m.title, sub: m.year ? String(m.year) : '', right: relDay(when(m)), when: when(m), poster: `/api/v3/mediacover/${m.id}/poster-250.jpg` })), rows = upcoming.slice(0, 8);
    return { badge: q.totalRecords + issueCount(health), health, stats: [{ k: 'Queue', v: q.totalRecords }, { k: 'Upcoming 30d', v: cal.length }, { k: 'Missing', v: miss.totalRecords, tone: tone(miss.totalRecords) }], listTitle: 'Upcoming', rows, upcoming, extra: [{ title: 'Queue', rows: queueRows(inst, q) }], controls: arrControls(inst) };
  },
  async prowlarr(inst) {
    const b = base(inst), H = { 'X-Api-Key': inst.key };
    const [idx, health] = await Promise.all([req(`${b}/api/v1/indexer`, { headers: H }), req(`${b}/api/v1/health`, { headers: H })]);
    const on = idx.filter(i => i.enable).length;
    return { badge: health.length, stats: [{ k: 'Indexers', v: idx.length }, { k: 'Enabled', v: on }, { k: 'Health', v: health.length ? health.length + ' issues' : 'OK', tone: health.length ? 'warn' : 'ok' }],
      listTitle: health.length ? 'Health' : '', rows: health.slice(0, 5).map((h, i) => ({ id: i, title: h.source || h.type, sub: h.message })), controls: inst.controls ? [{ key: 'testall', label: 'Test all indexers' }, { key: 'sync', label: 'Sync apps' }] : undefined };
  },
  async bazarr(inst) {
    const d = await req(`${base(inst)}/api/badges`, { headers: { 'X-API-KEY': inst.key } });
    const n = (d.episodes || 0) + (d.movies || 0);
    return { badge: n, stats: [{ k: 'Episodes', v: d.episodes ?? 0, tone: tone(d.episodes) }, { k: 'Movies', v: d.movies ?? 0, tone: tone(d.movies) }, { k: 'Provider issues', v: d.providers ?? 0, tone: tone(d.providers, 'bad') }], listTitle: '', rows: [] };
  },
  async seerr(inst) {
    const b = base(inst), H = { 'X-Api-Key': inst.key };
    const [cnt, list] = await Promise.all([req(`${b}/api/v1/request/count`, { headers: H }), req(`${b}/api/v1/request?take=6&skip=0&filter=pending&sort=added`, { headers: H })]);
    const rows = await Promise.all((list.results || []).map(async r => {
      const kind = r.media?.mediaType === 'tv' || r.type === 'tv' ? 'tv' : 'movie';
      let d = {}; try { d = await req(`${b}/api/v1/${kind}/${r.media?.tmdbId}`, { headers: H }); } catch {}
      return { id: r.id, title: d.title || d.name || `Request #${r.id}`, sub: `${kind === 'tv' ? 'Series' : 'Movie'} · ${r.requestedBy?.displayName || r.requestedBy?.username || 'unknown'}`,
        poster: d.posterPath ? `/imageproxy/tmdb/t/p/w185${d.posterPath}` : null, actions: inst.controls ? [{ key: 'approve', label: 'Approve', primary: true }, { key: 'decline', label: 'Decline', confirm: 'Decline this request?' }] : undefined };
    }));
    return { badge: cnt.pending || 0, stats: [{ k: 'Pending', v: cnt.pending ?? 0, tone: tone(cnt.pending, 'accent') }, { k: 'Approved', v: cnt.approved ?? 0 }, { k: 'Available', v: cnt.available ?? 0 }], listTitle: 'Pending requests', rows };
  },
  async nzbget(inst) {
    const b = base(inst), H = { Authorization: 'Basic ' + b64(`${inst.user}:${inst.pass}`), 'Content-Type': 'application/json' };
    const rpc = m => req(`${b}/jsonrpc`, { method: 'POST', headers: H, body: JSON.stringify({ method: m, params: [], id: 1 }) }).then(r => r.result);
    const [st, groups] = await Promise.all([rpc('status'), rpc('listgroups')]);
    const remain = (st.RemainingSizeMB || 0) * 1048576, spd = st.DownloadRate || 0;
    const rows = groups.slice(0, 6).map(g => ({ id: g.NZBID, title: g.NZBName, sub: `${bytes(g.FileSizeMB * 1048576)} · ${g.Status || ''}`, progress: pct(g.FileSizeMB - g.RemainingSizeMB, g.FileSizeMB),
      actions: inst.controls ? [/PAUSED/i.test(g.Status || '') ? { key: 'resume-item', label: 'Resume' } : { key: 'pause-item', label: 'Pause' }, { key: 'delete-item', label: 'Delete', danger: true, confirm: `Delete "${g.NZBName}" from the queue?` }] : undefined }));
    return { badge: groups.length, stats: [{ k: st.DownloadPaused ? 'Paused' : 'Speed', v: rate(spd), tone: st.DownloadPaused ? 'warn' : undefined }, { k: 'Remaining', v: bytes(remain) }, { k: 'ETA', v: spd ? eta(remain / spd) : '–' }], listTitle: 'Queue', rows,
      controls: inst.controls ? [st.DownloadPaused ? { key: 'resume', label: 'Resume' } : { key: 'pause', label: 'Pause' }, { key: 'rate:0', label: 'No limit' }, { key: 'rate:10240', label: 'Limit 10 MB/s' }, { key: 'rate:2048', label: 'Limit 2 MB/s' }] : undefined };
  },
  async sabnzbd(inst) {
    const b = base(inst), d = await req(`${b}/api?mode=queue&output=json&apikey=${encodeURIComponent(inst.key)}`);
    if (d?.error) throw new ApiError('auth', String(d.error));
    const q = d?.queue; if (!q) throw new ApiError('http', 'Unexpected response from SABnzbd');
    const spd = (parseFloat(q.kbpersec) || 0) * 1024, left = (parseFloat(q.mbleft) || 0) * 1048576, paused = q.paused === true || q.status === 'Paused';
    const rows = (q.slots || []).slice(0, 6).map(s => ({ id: s.nzo_id, title: s.filename, sub: `${bytes((parseFloat(s.mb) || 0) * 1048576)} · ${s.status || ''}`, right: s.timeleft && s.timeleft !== '0:00:00' ? s.timeleft : '', progress: Number(s.percentage) || 0,
      actions: inst.controls ? [/paused/i.test(s.status || '') ? { key: 'resume-item', label: 'Resume' } : { key: 'pause-item', label: 'Pause' }, { key: 'delete-item', label: 'Delete', danger: true, confirm: `Delete "${s.filename}" from the queue?` }] : undefined }));
    return { badge: Number(q.noofslots) || 0, stats: [{ k: paused ? 'Paused' : 'Speed', v: rate(spd), tone: paused ? 'warn' : undefined }, { k: 'Remaining', v: bytes(left) }, { k: 'ETA', v: spd && !paused ? eta(left / spd) : '–' }], listTitle: 'Queue', rows,
      foot: q.diskspace1 ? `${q.diskspace1} GB free` : undefined,
      controls: inst.controls ? [paused ? { key: 'resume', label: 'Resume' } : { key: 'pause', label: 'Pause' }, { key: 'rate:0', label: 'No limit' }, { key: 'rate:10M', label: 'Limit 10 MB/s' }, { key: 'rate:2M', label: 'Limit 2 MB/s' }] : undefined };
  },
  async plex(inst) {
    const d = await req(`${base(inst)}/status/sessions`, { headers: { 'X-Plex-Token': inst.key, Accept: 'application/json' } });
    const ss = d.MediaContainer?.Metadata || [];
    const rows = ss.slice(0, 6).map((s, i) => ({ id: i, title: s.grandparentTitle ? `${s.grandparentTitle} — ${s.title}` : s.title, sub: `${s.User?.title || ''} · ${s.Player?.title || s.Player?.product || ''}`, right: s.Player?.state || '', progress: pct(s.viewOffset || 0, s.duration || 0) }));
    const tc = ss.filter(s => s.TranscodeSession).length;
    return { badge: ss.length, stats: [{ k: 'Streams', v: ss.length, tone: tone(ss.length, 'accent') }, { k: 'Transcoding', v: tc }, { k: 'Paused', v: ss.filter(s => s.Player?.state === 'paused').length }], listTitle: 'Now playing', rows };
  },
  async jellyfin(inst) {
    const b = base(inst), H = { Authorization: `MediaBrowser Token="${inst.key}"`, 'X-Emby-Token': inst.key, Accept: 'application/json' };
    const [ses, cnt, late] = await Promise.all([req(`${b}/Sessions`, { headers: H }),
      req(`${b}/Items/Counts`, { headers: H }).catch(() => null),
      req(`${b}/Items?Recursive=true&IncludeItemTypes=Movie,Episode&SortBy=DateCreated&SortOrder=Descending&Limit=8&Fields=DateCreated`, { headers: H }).catch(() => null)]);
    const ss = (Array.isArray(ses) ? ses : []).filter(s => s.NowPlayingItem), ticks = n => Number(n) || 0;
    const name = i => (i.SeriesName ? `${i.SeriesName} — ${i.Name}` : i.Name) || 'Unknown';
    const rows = ss.slice(0, 6).map(s => ({ id: s.Id, title: name(s.NowPlayingItem), sub: `${s.UserName || ''} · ${s.DeviceName || s.Client || ''}`, right: s.PlayState?.IsPaused ? 'paused' : 'playing', progress: pct(ticks(s.PlayState?.PositionTicks), ticks(s.NowPlayingItem.RunTimeTicks)) }));
    const tc = ss.filter(s => s.PlayState?.PlayMethod === 'Transcode').length;
    const recent = (late?.Items || []).slice(0, 6).map(i => ({ id: i.Id, title: name(i), sub: i.Type === 'Episode' ? 'Episode' : i.ProductionYear ? String(i.ProductionYear) : 'Movie', right: i.DateCreated ? relDay(i.DateCreated) : '' }));
    return { badge: ss.length, listTitle: 'Now playing', rows, extra: [{ title: 'Recently added', rows: recent }],
      stats: [{ k: 'Streams', v: ss.length, tone: tone(ss.length, 'accent') }, { k: 'Transcoding', v: tc }, ...(cnt ? [{ k: 'Movies', v: cnt.MovieCount ?? 0 }, { k: 'Series', v: cnt.SeriesCount ?? 0 }] : [])] };
  },
  async unraid(inst) {
    const b = base(inst), H = { 'x-api-key': inst.key, 'Content-Type': 'application/json', Accept: 'application/json' };
    // One small query per topic: a field that this Unraid version lacks only costs that part, not the whole widget.
    const gql = async q => {
      const r = await req(`${b}/graphql`, { method: 'POST', headers: H, body: JSON.stringify({ query: q }) });
      const errs = Array.isArray(r?.errors) ? r.errors : [];
      if (errs.some(e => /unauthori|forbidden|api key|permission/i.test(String(e.message)))) throw new ApiError('auth', 'Authentication failed (check the API key and its role)');
      return errs.length ? null : r?.data || null;
    };
    const soft = q => gql(q).catch(e => { if (e instanceof ApiError && e.kind === 'auth') throw e; return null; });
    const [st, dk, cap, met, inf] = await Promise.all([soft('{ array { state parityCheckStatus { status progress errors } } }'), soft('{ array { disks { name status temp } parities { name status temp } caches { name status temp } } }'),
      soft('{ array { capacity { kilobytes { free used total } } } }'), soft('{ metrics { cpu { percentTotal } memory { percentTotal } } }'), soft('{ info { os { uptime release } } }')]);
    if (![st, dk, cap, met, inf].some(Boolean)) throw new ApiError('http', 'The Unraid API did not answer. It needs Unraid 7.2 or newer, or the Unraid API plugin.');
    const A = { ...(st?.array || {}), ...(dk?.array || {}) }, state = String(A.state || ''), started = state.toUpperCase() === 'STARTED';
    const disks = [...(A.parities || []), ...(A.disks || []), ...(A.caches || [])].filter(d => d && d.status !== 'DISK_NP' && d.status !== 'DISK_NP_DSBL');
    const bad = disks.filter(d => d.status && d.status !== 'DISK_OK'), temps = disks.map(d => Number(d.temp)).filter(Number.isFinite), maxT = temps.length ? Math.max(...temps) : null;
    const K = cap?.array?.capacity?.kilobytes, used = K ? pct(Number(K.used), Number(K.total)) : null, pc = A.parityCheckStatus, running = pc && /running|paused/i.test(String(pc.status));
    const pretty = s => String(s || '').toLowerCase().replace(/^disk_/, '').replace(/_/g, ' ');
    const rows = [...bad, ...disks.filter(d => !bad.includes(d))].slice(0, 12).map(d => ({ id: d.name, title: d.name, sub: Number.isFinite(Number(d.temp)) ? `${d.temp} °C` : '', right: d.status === 'DISK_OK' ? 'ok' : pretty(d.status) || 'unknown' }));
    const health = [...(state && !started ? [{ source: 'array', type: 'warning', message: `The array is ${state.toLowerCase()}` }] : []), ...bad.map(d => ({ source: 'disks', type: 'error', message: `${d.name} is ${pretty(d.status)}` })), ...(pc?.errors > 0 ? [{ source: 'parity', type: 'warning', message: `The last parity check found ${pc.errors} errors` }] : [])];
    const num = v => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : null), cpu = num(met?.metrics?.cpu?.percentTotal), ram = num(met?.metrics?.memory?.percentTotal);
    return { badge: bad.length + (state && !started ? 1 : 0), listTitle: 'Disks', rows, health,
      stats: [{ k: 'Array', v: state ? state.charAt(0) + state.slice(1).toLowerCase() : '–', tone: state && !started ? 'warn' : undefined }, { k: 'Used', v: used == null ? '–' : Math.round(used) + '%' }, { k: 'CPU', v: cpu == null ? '–' : cpu + '%' }, { k: 'RAM', v: ram == null ? '–' : ram + '%' }, ...(maxT != null ? [{ k: 'Max temp', v: maxT + ' °C', tone: maxT >= 55 ? 'warn' : undefined }] : [])],
      foot: [inf?.info?.os?.release ? 'Unraid ' + inf.info.os.release : '', running ? `parity check ${String(pc.status).toLowerCase()}${Number.isFinite(Number(pc.progress)) ? ' · ' + Math.round(Number(pc.progress)) + '%' : ''}` : ''].filter(Boolean).join(' · ') };
  },
  async 'uptime-kuma'(inst) {
    const txt = await req(`${base(inst)}/metrics`, { headers: { Authorization: 'Basic ' + b64(':' + inst.key) } });
    const m = parseKuma(typeof txt === 'string' ? txt : '');
    if (!m.length) throw new ApiError('http', 'No monitors found in /metrics. Check the API key.');
    const down = m.filter(x => x.status === 0), up = m.filter(x => x.status === 1), other = m.filter(x => x.status === 2 || x.status === 3);
    const word = s => ({ 0: 'down', 1: 'up', 2: 'pending', 3: 'maintenance' }[s] || 'unknown');
    const rows = [...down, ...other, ...up].slice(0, 12).map(x => ({ id: x.name, title: x.name, sub: [x.type, Number.isFinite(x.ms) && x.status === 1 ? Math.round(x.ms) + ' ms' : ''].filter(Boolean).join(' · '), right: word(x.status) }));
    return { badge: down.length, listTitle: 'Monitors', rows, health: down.map(x => ({ source: 'monitors', type: 'error', message: `${x.name} is down` })),
      stats: [{ k: 'Up', v: up.length, tone: 'ok' }, { k: 'Down', v: down.length, tone: down.length ? 'bad' : undefined }, ...(other.length ? [{ k: 'Pending', v: other.length, tone: 'warn' }] : [])] };
  },
  async tailscale(inst) {
    const d = await req(`${base(inst)}/api/v2/tailnet/-/devices?fields=default`, { headers: { Authorization: 'Bearer ' + inst.key, Accept: 'application/json' }, timeout: 12000 });
    const D = Array.isArray(d.devices) ? d.devices : [], now = Date.now();
    const online = x => (typeof x.connectedToControl === 'boolean' ? x.connectedToControl : x.lastSeen ? now - Date.parse(x.lastSeen) < 5 * 60000 : false);
    const ago = t => { const mi = Math.max(0, Math.round((now - Date.parse(t)) / 60000)); return mi < 60 ? mi + ' min ago' : mi < 1440 ? Math.round(mi / 60) + ' h ago' : Math.round(mi / 1440) + ' d ago'; };
    const expiry = x => (x.expires && !x.keyExpiryDisabled ? Date.parse(x.expires) : NaN), soon = D.filter(x => expiry(x) - now < 14 * 86400000 && expiry(x) > now), gone = D.filter(x => expiry(x) <= now), upd = D.filter(x => x.updateAvailable).length;
    const nm = x => x.hostname || (x.name || '').split('.')[0] || 'Device', on = D.filter(online);
    const rows = [...D.filter(x => !online(x)), ...on].slice(0, 12).map(x => ({ id: x.id || x.name, title: nm(x), sub: [x.os, (x.addresses || [])[0]].filter(Boolean).join(' · '), right: online(x) ? 'online' : x.lastSeen ? ago(x.lastSeen) : 'offline' }));
    return { badge: gone.length, listTitle: 'Devices', rows, health: [...gone.map(x => ({ source: 'keys', type: 'error', message: `${nm(x)} has an expired key` })), ...soon.map(x => ({ source: 'keys', type: 'warning', message: `${nm(x)}'s key expires soon` }))],
      stats: [{ k: 'Online', v: `${on.length}/${D.length}` }, ...(upd ? [{ k: 'Updates', v: upd, tone: 'warn' }] : []), ...(soon.length || gone.length ? [{ k: 'Keys', v: gone.length + soon.length, tone: gone.length ? 'bad' : 'warn' }] : [])] };
  },
  async immich(inst) {
    const b = base(inst), H = { 'x-api-key': inst.key, Accept: 'application/json' }, soft = p => req(`${b}/api/${p}`, { headers: H }).catch(e => { if (e instanceof ApiError && e.kind === 'auth' && p === 'server/about') throw e; return null; });
    const [about, stats, stor, jobs] = await Promise.all([soft('server/about'), soft('server/statistics'), soft('server/storage'), soft('jobs')]);
    if (!about && !stats && !stor) throw new ApiError('http', 'Immich did not answer. Check the URL and API key.');
    const J = jobs && typeof jobs === 'object' ? Object.values(jobs).map(j => j?.jobCounts || {}) : [], sum = k => J.reduce((a, j) => a + (Number(j[k]) || 0), 0), failed = sum('failed'), busy = sum('active') + sum('waiting');
    const rows = (stats?.usageByUser || []).slice(0, 8).map(u => ({ id: u.userId || u.userName, title: u.userName || 'User', sub: `${Number(u.photos || 0).toLocaleString()} photos · ${Number(u.videos || 0).toLocaleString()} videos`, right: bytes(Number(u.usage) || 0) }));
    const n = v => (Number.isFinite(Number(v)) ? Number(v).toLocaleString() : '–');
    const dp = Number(stor?.diskUsagePercentage);
    return { badge: failed, listTitle: rows.length ? 'Libraries' : '', rows, health: failed ? [{ source: 'jobs', type: 'warning', message: `${failed} background job${failed > 1 ? 's' : ''} failed` }] : [],
      stats: [...(stats ? [{ k: 'Photos', v: n(stats.photos) }, { k: 'Videos', v: n(stats.videos) }] : []), ...(Number.isFinite(dp) ? [{ k: 'Disk used', v: Math.round(dp) + '%', tone: dp >= 90 ? 'warn' : undefined }] : []), ...(jobs ? [{ k: 'Jobs', v: busy ? busy + ' busy' : 'idle', tone: failed ? 'warn' : undefined }] : [])],
      foot: [about?.version ? 'Immich ' + about.version : '', stats ? '' : 'Library totals need an admin API key'].filter(Boolean).join(' · ') };
  },
  async 'nginx-proxy-manager'(inst) {
    const b = base(inst), J = { 'Content-Type': 'application/json', Accept: 'application/json' };
    const t = await req(`${b}/api/tokens`, { method: 'POST', headers: J, body: JSON.stringify({ identity: inst.user, secret: inst.pass }) });
    if (!t?.token) throw new ApiError('auth', 'Authentication failed (check the email, password and that two-step verification is off)');
    const H = { ...J, Authorization: 'Bearer ' + t.token }, soft = p => req(`${b}/api/nginx/${p}`, { headers: H }).catch(() => null);
    const [ph, certs, red, str, dead] = await Promise.all([req(`${b}/api/nginx/proxy-hosts`, { headers: H }), soft('certificates'), soft('redirection-hosts'), soft('streams'), soft('dead-hosts')]);
    const P = Array.isArray(ph) ? ph : [], C = Array.isArray(certs) ? certs : [], now = Date.now(), day = 86400000;
    const on = x => x.enabled === true || x.enabled === 1, broken = x => on(x) && (x.meta?.nginx_online === false || !!x.meta?.nginx_err);
    const host = x => (Array.isArray(x.domain_names) && x.domain_names[0]) || 'Host', badHosts = P.filter(broken), off = P.filter(x => !on(x));
    const stamp = c => Date.parse(String(c.expires_on || '').replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(c.expires_on || '')) ? '' : 'Z')), left = c => Math.floor((stamp(c) - now) / day);
    const withDate = C.filter(c => Number.isFinite(stamp(c))), expired = withDate.filter(c => stamp(c) < now), soon = withDate.filter(c => stamp(c) >= now && left(c) < 14);
    const state = x => (broken(x) ? 'error' : on(x) ? 'ok' : 'disabled');
    const rows = [...badHosts, ...off, ...P.filter(x => on(x) && !broken(x))].slice(0, 300).map(x => ({ id: x.id, title: host(x), sub: `${x.forward_scheme || 'http'}://${x.forward_host || '?'}${x.forward_port ? ':' + x.forward_port : ''}`, right: { error: 'offline', ok: 'online', disabled: 'disabled' }[state(x)], pill: { error: 'bad', ok: 'ok', disabled: 'off' }[state(x)] }));
    const certRows = [...withDate].sort((a, c) => stamp(a) - stamp(c)).slice(0, 5).map(c => ({ id: c.id, title: c.nice_name || (c.domain_names || [])[0] || 'Certificate', sub: stamp(c) < now ? 'expired' : `expires in ${left(c)} d`, right: c.provider === 'letsencrypt' ? "Let's Encrypt" : c.provider || '' }));
    const cnt = x => (Array.isArray(x) ? x.length : null);
    return { badge: badHosts.length + expired.length, listTitle: 'Proxy hosts', filter: 'hosts', rows, extra: [{ title: 'Certificates', rows: certRows }],
      health: [...badHosts.map(x => ({ source: 'hosts', type: 'error', message: `${host(x)} is not responding` })), ...expired.map(c => ({ source: 'certificates', type: 'error', message: `${c.nice_name || (c.domain_names || [])[0] || 'A certificate'} has expired` })), ...soon.map(c => ({ source: 'certificates', type: 'warning', message: `${c.nice_name || (c.domain_names || [])[0] || 'A certificate'} expires in ${left(c)} days` }))],
      stats: [{ k: 'Proxy hosts', v: `${P.length - off.length}/${P.length}`, tone: off.length ? 'warn' : undefined }, ...(certs ? [{ k: 'Certificates', v: C.length }] : []), ...(soon.length || expired.length ? [{ k: 'Expiring', v: soon.length + expired.length, tone: expired.length ? 'bad' : 'warn' }] : []), ...(badHosts.length ? [{ k: 'Errors', v: badHosts.length, tone: 'bad' }] : [])],
      foot: [cnt(red) != null ? `${cnt(red)} redirection${cnt(red) === 1 ? '' : 's'}` : '', cnt(str) != null ? `${cnt(str)} stream${cnt(str) === 1 ? '' : 's'}` : '', cnt(dead) != null ? `${cnt(dead)} 404 host${cnt(dead) === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ') };
  },
  async tautulli(inst) {
    const d = (await req(`${base(inst)}/api/v2?apikey=${encodeURIComponent(inst.key)}&cmd=get_activity`)).response?.data || {};
    const ss = d.sessions || [];
    return { badge: Number(d.stream_count) || 0, stats: [{ k: 'Streams', v: d.stream_count ?? 0, tone: tone(Number(d.stream_count), 'accent') }, { k: 'Transcode', v: d.stream_count_transcode ?? 0 }, { k: 'Bandwidth', v: rate((d.total_bandwidth || 0) * 125) }],
      listTitle: 'Now playing', rows: ss.slice(0, 6).map(s => ({ id: s.session_id || s.session_key, title: s.full_title, sub: `${s.friendly_name} · ${s.player}`, right: s.state, progress: Number(s.progress_percent) || 0,
        actions: inst.controls ? [{ key: 'terminate', label: 'Stop', danger: true, confirm: `Stop ${s.friendly_name}'s stream of "${s.full_title}"?` }] : undefined })) };
  },
  async audiobookshelf(inst) {
    const b = base(inst), H = { Authorization: 'Bearer ' + inst.key };
    const [prog, libs] = await Promise.all([req(`${b}/api/me/items-in-progress`, { headers: H }), req(`${b}/api/libraries`, { headers: H })]);
    const items = prog.libraryItems || [];
    return { badge: 0, stats: [{ k: 'In progress', v: items.length }, { k: 'Libraries', v: (libs.libraries || []).length }],
      listTitle: 'Continue listening', rows: items.slice(0, 6).map(i => ({ id: i.id, title: i.media?.metadata?.title || 'Untitled', sub: i.media?.metadata?.authorName || '', poster: `/api/items/${i.id}/cover`, posterAuth: 'Bearer ' + inst.key })) };
  },
  async dockhand(inst) {
    const dhUpdates = (self, selfUpd, n, extra) => (self || n) ? [...(selfUpd ? [{ id: 'self', title: 'Dockhand', sub: 'New image available', right: 'update', pill: 'warn' }] : []), ...(n ? [countRow('containers', 'Containers', n, 'container', (extra[0]?.rows || []).filter(r => r.badge === 'update').map(r => r.title), 'containers')] : [])] : undefined;
    const b = base(inst), H = { Accept: 'application/json', ...(inst.key ? { Authorization: 'Bearer ' + inst.key } : {}) }, get = p => req(b + p, { headers: H });
    const list = v => (Array.isArray(v) ? v : Array.isArray(v?.containers) ? v.containers : Array.isArray(v?.data) ? v.data : []);
    const envs = inst.env ? [{ id: inst.env, name: 'Environment ' + inst.env }] : list(await get('/api/environments')).slice(0, 6);
    if (!envs.length) throw new ApiError('config', 'Dockhand returned no environments');
    const per = await Promise.all(envs.map(async e => {
      const [c, u] = await Promise.allSettled([get(`/api/containers?env=${e.id}`), get(`/api/containers/pending-updates?env=${e.id}`)]);
      if (c.status === 'rejected') throw c.reason;
      const cs = list(c.value), st = x => String(x.state ?? x.State ?? '').toLowerCase();
      const unhealthy = cs.filter(x => /unhealthy/i.test(String(x.health ?? x.healthStatus ?? x.Health ?? x.status ?? ''))).length;
      const items = u.status !== 'fulfilled' ? [] : dockhandUpdates(u.value);
      const upd = u.status === 'fulfilled' && !items.length ? Number(u.value?.count) || 0 : items.length;
      const pend = new Set(items.flatMap(i => (typeof i === 'string' ? [i] : [i.id, i.containerId, i.containerName, i.name]).filter(Boolean)));
      return { env: e, cs, st, total: cs.length, running: cs.filter(x => st(x) === 'running').length, unhealthy, upd, pend };
    }));
    const sum = k => per.reduce((n, p) => n + p[k], 0);
    // Dockhand's own update: GET /api/self-update/check -> { updateAvailable, currentImage, newImage, ... }. Older versions lack it, so a failure is ignored.
    const self = await get('/api/self-update/check').catch(() => null), selfUpd = self?.updateAvailable === true;
    const extra = [];
    {
      const rows = per.flatMap(p => p.cs.map(x => {
        const cid = x.id ?? x.Id, name = x.name || (x.Names?.[0] || '').replace(/^\//, '') || cid, state = p.st(x), bad = /unhealthy/i.test(String(x.health ?? x.healthStatus ?? x.Health ?? x.status ?? '')), upd = p.pend.has(cid) || p.pend.has(name);
        const s = containerStatus(state, bad);
        const actions = !inst.controls ? undefined : state === 'running' ? [{ key: 'restart', label: 'Restart', confirm: `Restart ${name}?` }, { key: 'stop', label: 'Stop', danger: true, confirm: `Stop ${name}?` }] : [{ key: 'start', label: 'Start' }];
        if (actions && upd) actions.unshift({ key: 'update', label: 'Update', primary: true, confirm: `Pull the new image and recreate ${name}?` });
        return { id: `${p.env.id}:${cid}`, title: name, sub: String(x.image ?? x.Image ?? ''), stack: String(x.labels?.['com.docker.compose.project'] || ''), badge: upd ? 'update' : undefined, right: s.label, pill: s.tone, rank: bad ? 0 : upd ? 1 : state !== 'running' ? 2 : 3, ...(actions ? { actions } : {}) };
      })).sort((a, c) => a.rank - c.rank).slice(0, 300);
      if (rows.length) extra.push({ title: 'Containers', rows, filter: 'containers' });
    }
    return { badge: sum('upd') + sum('unhealthy'), appUpdates: dhUpdates(self, selfUpd, sum('upd'), extra), stats: [{ k: 'Running', v: `${sum('running')}/${sum('total')}` }, { k: 'Updates', v: sum('upd'), tone: tone(sum('upd'), 'accent') }, { k: 'Unhealthy', v: sum('unhealthy'), tone: tone(sum('unhealthy'), 'bad') }],
      listTitle: 'Environments', rows: per.map(p => ({ id: p.env.id, title: p.env.name || 'Environment ' + p.env.id, sub: `${p.running} of ${p.total} running`, right: p.upd ? p.upd + ' updates' : '', progress: pct(p.running, p.total) })),
      extra, controls: inst.controls ? [{ key: 'check-updates', label: 'Check for updates' }, ...(sum('upd') > 0 ? [{ key: 'update-all', label: `Update all (${sum('upd')})`, confirm: `Update ${sum('upd')} container${sum('upd') === 1 ? '' : 's'}? Each pulls its new image and is recreated.` }] : [])] : undefined };
  },
  async kavita(inst) {
    const b = base(inst), enc = encodeURIComponent;
    const a = await req(`${b}/api/Plugin/authenticate?apiKey=${enc(inst.key)}&pluginName=Labhub`, { method: 'POST' });
    const token = a?.token || (typeof a === 'string' ? a : null);
    if (!token) throw new ApiError('auth', 'Authentication failed (no token returned)');
    const H = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    const [info, libs, recent] = await Promise.allSettled([
      req(`${b}/api/Server/server-info-slim`, { headers: H }), req(`${b}/api/Library/libraries`, { headers: H }),
      req(`${b}/api/Series/recently-added-v2?PageNumber=1&PageSize=6`, { method: 'POST', headers: H, body: JSON.stringify({ statements: [], combination: 1, sortOptions: { sortField: 4, isAscending: false }, limitTo: 0 }) })]);
    if ([info, libs, recent].every(r => r.status === 'rejected')) throw info.reason;
    const list = recent.status === 'fulfilled' && Array.isArray(recent.value) ? recent.value : [];
    return { badge: 0, stats: [{ k: 'Libraries', v: libs.status === 'fulfilled' ? libs.value.length : '–' }, { k: 'Recently added', v: list.length }, { k: 'Version', v: info.status === 'fulfilled' ? info.value.kavitaVersion || '–' : '–' }],
      listTitle: list.length ? 'Recently added' : '', rows: list.map(s => ({ id: s.id, title: s.name, sub: s.libraryName || '', poster: `/api/image/series-cover?seriesId=${s.id}&apiKey=${enc(inst.key)}` })) };
  },
  async grimmory(inst) {
    const b = base(inst), J = { 'Content-Type': 'application/json', Accept: 'application/json' };
    const t = await req(`${b}/api/v1/auth/login`, { method: 'POST', headers: J, body: JSON.stringify({ username: inst.user, password: inst.pass }) });
    if (!t?.accessToken) throw new ApiError('auth', 'Authentication failed (check the username and password)');
    const H = { ...J, Authorization: 'Bearer ' + t.accessToken };
    const [ver, libs, recent, ser] = await Promise.allSettled([req(`${b}/api/v1/version`, { headers: H }), req(`${b}/api/v1/libraries`, { headers: H }), req(`${b}/api/v1/app/books/recently-added?limit=6`, { headers: H }), req(`${b}/api/v1/app/series?size=200&sort=recentlyAdded&dir=desc`, { headers: H })]);
    if ([ver, libs, recent, ser].every(r => r.status === 'rejected')) throw ver.reason;
    const list = recent.status === 'fulfilled' && Array.isArray(recent.value) ? recent.value : [];
    const sv = ser.status === 'fulfilled' ? ser.value : null, S = Array.isArray(sv?.content) ? sv.content : [];
    const seriesRows = S.map(x => { const n = Number(x.bookCount) || 0, tot = Math.max(Number(x.seriesTotal) || 0, n), read = Math.min(Number(x.booksRead) || 0, n), miss = tot - n;
      return { id: x.seriesName, title: x.seriesName || 'Series', sub: [(x.authors || []).join(', '), miss > 0 ? `${miss} missing` : ''].filter(Boolean).join(' · '), right: `${read}/${tot} read`, progress: tot ? Math.round(read / tot * 100) : 0, state: !n || !read ? 'unread' : read >= n ? 'done' : 'reading' }; });
    const v = ver.status === 'fulfilled' ? ver.value : null, cur = v?.current || '', upd = !!(cur && v?.latest && v.latest !== cur);
    return { badge: upd ? 1 : 0, stats: [{ k: 'Libraries', v: libs.status === 'fulfilled' && Array.isArray(libs.value) ? libs.value.length : '–' }, { k: 'Series', v: sv ? (Number(sv.totalElements) || S.length) : '–' }, { k: 'Version', v: cur || '–', tone: upd ? 'accent' : undefined }],
      listTitle: list.length ? 'Recently added' : '', rows: list.map(x => ({ id: x.id, title: x.title || 'Untitled', sub: [(x.authors || []).join(', '), x.seriesName ? x.seriesName + (x.seriesNumber ? ' #' + x.seriesNumber : '') : ''].filter(Boolean).join(' · ') })), extra: [{ title: 'Series', rows: seriesRows }],
      foot: upd ? `Update available: ${v.latest}` : '' };
  },
  async 'home-assistant'(inst) {
    const st = await req(`${base(inst)}/api/states`, { headers: { Authorization: 'Bearer ' + inst.key } });
    const want = (inst.entities || '').split(/[\s,]+/).filter(Boolean);
    const rows = want.map(id => st.find(s => s.entity_id === id)).filter(Boolean).map(s => ({ id: s.entity_id, title: s.attributes?.friendly_name || s.entity_id, right: s.state + (s.attributes?.unit_of_measurement ? ' ' + s.attributes.unit_of_measurement : ''), actions: inst.controls ? haActions(s) : undefined }));
    const on = d => st.filter(s => s.entity_id.startsWith(d + '.') && s.state === 'on').length;
    return { badge: 0, stats: [{ k: 'Lights on', v: on('light') }, { k: 'Switches on', v: on('switch') }, { k: 'Unavailable', v: st.filter(s => s.state === 'unavailable').length, tone: 'warn' }], listTitle: rows.length ? 'Entities' : '', rows };
  },
  async proxmox(inst) {
    const d = (await req(`${base(inst)}/api2/json/cluster/resources`, { headers: { Authorization: 'PVEAPIToken=' + inst.key } })).data || [];
    const nodes = d.filter(r => r.type === 'node'), vms = d.filter(r => r.type === 'qemu'), cts = d.filter(r => r.type === 'lxc');
    const up = a => a.filter(r => r.status === 'running').length;
    return { badge: 0, stats: [{ k: 'Nodes online', v: `${nodes.filter(n => n.status === 'online').length}/${nodes.length}` }, { k: 'VMs', v: `${up(vms)}/${vms.length}` }, { k: 'Containers', v: `${up(cts)}/${cts.length}` }],
      listTitle: 'Nodes', rows: nodes.map(n => ({ id: n.node, title: n.node, sub: `CPU ${Math.round((n.cpu || 0) * 100)}% · RAM ${pct(n.mem, n.maxmem)}%`, right: n.status, progress: pct(n.mem, n.maxmem) })) };
  },
  async 'synology-dsm'(inst) {
    const b = base(inst), form = o => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
    const a = await req(`${b}/webapi/auth.cgi`, form({ api: 'SYNO.API.Auth', version: 3, method: 'login', account: inst.user, passwd: inst.pass, session: 'Core', format: 'sid' }));
    if (!a.success) { const c = a.error?.code; throw new ApiError('auth', DSM_LOGIN[c] || 'Login failed (DSM error ' + c + ')'); }
    const sid = a.data.sid, call = (api, method, v = 1, extra = {}) => req(`${b}/webapi/entry.cgi`, form({ api, version: v, method, ...extra, _sid: sid })).then(r => { if (!r.success) throw new ApiError('http', `${api} error ${r.error?.code}`); return r.data; });
    try {
      const [sys, util, sto] = await Promise.allSettled([call('SYNO.Core.System', 'info'), call('SYNO.Core.System.Utilization', 'get'), call('SYNO.Storage.CGI.Storage', 'load_info')]);
      if (sys.status === 'rejected' && util.status === 'rejected' && sto.status === 'rejected') throw new ApiError('auth', 'Logged in, but this account is not allowed to read system info (needs the administrators group)');
      const S = sys.value || {}, U = util.value || {}, O = sto.value || {};
      const cpu = U.cpu ? (+U.cpu.user_load || 0) + (+U.cpu.system_load || 0) + (+U.cpu.other_load || 0) : null;
      const m = U.memory, ram = m ? (m.real_usage != null ? +m.real_usage : pct(m.total_real - m.avail_real - (m.cached || 0) - (m.buffer || 0), m.total_real)) : null;
      const disks = (O.disks || []).filter(d => d.temp != null), maxT = Math.max(S.sys_temp ?? 0, ...disks.map(d => +d.temp || 0));
      const up = String(S.up_time ?? ''); let upSec = NaN;
      if (/^\d+:\d+:\d+$/.test(up)) { const [h, mi, s] = up.split(':').map(Number); upSec = h * 3600 + mi * 60 + s; } else if (/^\d+$/.test(up)) upSec = +up;
      const days = Number.isFinite(upSec) ? (upSec >= 86400 ? Math.floor(upSec / 86400) + 'd ' + Math.floor((upSec % 86400) / 3600) + 'h' : eta(upSec)) : '–';
      const rows = (O.volumes || []).map(v => {
        const tot = +v.size?.total || 0, used = +v.size?.used || 0, p = pct(used, tot), st = v.status, fault = st && st !== 'normal' && st !== 'attention';
        const bar = fault ? (['crashed', 'failed', 'deleting'].includes(st) ? 'bad' : 'warn') : volumeTone(p, st === 'attention');
        // DSM's own status is a pill beside the name; the used percentage sits at the end of the bar.
        const status = fault ? { right: DSM_STATE[st] || String(st), tone: bar } : st === 'attention' ? { right: DSM_STATE.attention, tone: 'warn' } : { right: 'Normal', tone: 'ok' };
        return { id: v.id, title: (v.vol_path || v.id || 'Volume').replace('/', ''), sub: `${bytes2(Math.max(0, tot - used))} free of ${bytes2(tot)}`, ...status, progress: p, progressTone: bar, progressLabel: usedText(used, tot) };
      });
      const bad = (O.volumes || []).filter(v => v.status && v.status !== 'normal').length + (O.disks || []).filter(d => d.status && !['normal', 'initialized'].includes(d.status)).length;
      const stats = [{ k: 'CPU', v: cpu == null ? '–' : Math.round(cpu) + '%' }, { k: 'RAM', v: ram == null ? '–' : Math.round(ram) + '%' }, { k: 'Temp', v: maxT > 0 ? maxT + ' °C' : '–', tone: S.temperature_warning ? 'warn' : undefined }, { k: 'Uptime', v: days }];
      const free = (O.volumes || []).reduce((a, v) => a + Math.max(0, (+v.size?.total || 0) - (+v.size?.used || 0)), 0), anyVol = (O.volumes || []).length > 0;
      const foot = [S.model, S.firmware_ver, anyVol ? bytes2(free) + ' free' : null, bad ? bad + ' storage issue' + (bad > 1 ? 's' : '') : null].filter(Boolean).join(' · ');
      const label = s => DSM_STATE[s] || String(s), vname = v => (v.vol_path || v.id || 'Volume').replace('/', '');
      const health = [...(O.volumes || []).filter(v => v.status && v.status !== 'normal').map(v => ({ source: 'storage', type: ['crashed', 'failed'].includes(v.status) ? 'error' : 'warning', message: `${vname(v)}: ${label(v.status).toLowerCase()}. Check Storage Manager in DSM` })),
        ...(O.disks || []).filter(d => d.status && !['normal', 'initialized'].includes(d.status)).map(d => ({ source: 'storage', type: 'warning', message: `${d.name || d.id || 'Disk'}: ${label(d.status).toLowerCase()}` }))];
      const want = inst.updates ?? ['dsm', 'packages'];
      const [du, pk] = await Promise.all([want.includes('dsm') ? dsmCached(inst.id + ':dsm', () => dsmUpdate(call)) : null, want.includes('packages') ? dsmCached(inst.id + ':pkg', () => dsmPackages(call)) : null]);
      const nOs = du?.available ? 1 : 0, nApp = (pk || []).length;
      const checked = du != null || pk != null;
      if (checked) stats.push({ k: 'Updates', v: nOs + nApp, tone: nOs + nApp ? 'warn' : undefined });
      const appUpdates = !checked ? undefined : [...(du?.available ? [{ id: 'dsm', title: 'DSM', sub: du.version || 'Update available', right: 'update', pill: 'warn', to: 'updates' }] : []), ...(nApp ? [countRow('apps', 'Synology apps', nApp, 'package', pk.map(p => p.name), 'updates')] : [])];
      return { badge: bad, stats, appUpdates, appChecked: dsmCheckedAt(inst.id), listTitle: rows.length ? 'Volumes' : '', rows, health, foot, updates: { os: du ? { available: !!du.available, version: du.version } : null, apps: pk } };
    } finally { req(`${b}/webapi/auth.cgi`, form({ api: 'SYNO.API.Auth', version: 3, method: 'logout', session: 'Core', _sid: sid })).catch(() => {}); }
  },
  async unifi(inst) {
    const b = base(inst), H = { 'X-API-KEY': inst.key, Accept: 'application/json' }, I = `${b}/proxy/network/integration/v1`;
    const sites = await req(`${I}/sites?limit=50`, { headers: H });
    const site = (sites.data || [])[0]; if (!site) throw new ApiError('http', 'No sites are visible to this API key');
    const [dev, cli, hl, dv] = await Promise.all([
      req(`${I}/sites/${site.id}/devices?limit=200`, { headers: H }),
      req(`${I}/sites/${site.id}/clients?limit=200`, { headers: H }).catch(() => null),
      // The older API still carries the Internet status and the gateway's last speed test; the same key works on UniFi OS.
      req(`${b}/proxy/network/api/s/${encodeURIComponent(site.internalReference || 'default')}/stat/health`, { headers: H }).catch(() => null),
      // The gateway's latest speed test is also kept on its device record.
      req(`${b}/proxy/network/api/s/${encodeURIComponent(site.internalReference || 'default')}/stat/device`, { headers: H }).catch(() => null)]);
    const D = Array.isArray(dev.data) ? dev.data : [], C = Array.isArray(cli?.data) ? cli.data : [];
    const BAD = ['OFFLINE', 'CONNECTION_INTERRUPTED', 'ISOLATED'], up = D.filter(d => d.state === 'ONLINE'), bad = D.filter(d => BAD.includes(d.state)), upd = D.filter(d => d.firmwareUpdatable).length;
    const nm = d => d.name || d.model || 'Device', pretty = s => String(s || '').toLowerCase().replace(/_/g, ' ');
    const isUp = d => !!d.firmwareUpdatable, rank = d => BAD.includes(d.state) ? 0 : isUp(d) ? 1 : 2, byRank = (a, b) => rank(a) - rank(b);
    const rows = [...D].sort(byRank).slice(0, 10).map(d => ({ id: d.id || d.macAddress, title: nm(d), sub: [d.model, BAD.includes(d.state) || !isUp(d) ? d.ipAddress : 'firmware update'].filter(Boolean).join(' · '), right: isUp(d) && !BAD.includes(d.state) ? 'update' : d.state === 'ONLINE' ? 'online' : pretty(d.state) || 'unknown', ...(isUp(d) && !BAD.includes(d.state) ? { pill: 'warn' } : {}) }));
    // Firmware view (Updates dashboard): every device with its firmware state. Offline devices cannot report one. Updates first, then offline, then up to date.
    const fr = d => BAD.includes(d.state) ? 1 : isUp(d) ? 0 : 2;
    const firmwareRows = [...D].sort((a, b) => fr(a) - fr(b)).map(d => ({ id: d.id || d.macAddress, title: nm(d), sub: [d.model, d.firmwareVersion || d.ipAddress].filter(Boolean).join(' · '), right: BAD.includes(d.state) ? pretty(d.state) : isUp(d) ? 'update' : 'up to date', pill: BAD.includes(d.state) ? 'bad' : isUp(d) ? 'warn' : 'ok' }));
    const total = Number.isFinite(+cli?.totalCount) ? +cli.totalCount : C.length, wired = C.filter(c => c.type === 'WIRED').length, wifi = C.filter(c => c.type === 'WIRELESS').length;
    const clientRows = C.slice(0, 6).map(c => ({ id: c.id || c.macAddress, title: c.name || c.macAddress || 'Client', sub: c.ipAddress || '', right: c.type === 'WIRED' ? 'wired' : c.type === 'WIRELESS' ? 'wireless' : pretty(c.type) }));
    const sub = k => (Array.isArray(hl?.data) ? hl.data : []).find(x => x.subsystem === k), www = sub('www'), wan = sub('wan');
    const pick = k => www?.[k] ?? wan?.[k], st = www?.status || wan?.status, ok = st === 'ok';
    const num0 = v => (v !== null && v !== undefined && v !== '' && Number.isFinite(+v) ? +v : null);
    const ds = (Array.isArray(dv?.data) ? dv.data : []).map(d => d['speedtest-status'] || d['speedtest-status-saved'] || d.speedtest_status).filter(Boolean).find(x => num0(x.xput_download) > 0) || null;
    const hDown = pick('xput_down'), hUp = pick('xput_up'), hLast = +pick('speedtest_lastrun') || 0, dLast = +ds?.rundate || 0;
    // Use whichever source has the newer result (or the only one that has a result).
    const useDev = !!ds && (!(num0(hDown) > 0) || dLast > hLast);
    const down = useDev ? ds.xput_download : hDown, upl = useDev ? ds.xput_upload : hUp, last = useDev ? dLast : hLast, num = v => (v !== null && v !== undefined && v !== '' && Number.isFinite(+v) ? +v : null);
    // The gateway reports 0 until it has run a speed test, so 0 means "no result", not a slow line.
    const ping = [useDev ? ds.latency : pick('speedtest_ping'), pick('speedtest_ping'), pick('latency')].map(num).find(v => v > 0) ?? null;
    const mbps = n => (n === null ? '–' : n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10));
    const live = k => { const v = num(wan?.[k] ?? www?.[k]); return v === null ? null : (v * 8) / 1e6; };
    const hasNet = !!(www || wan), speed = num(down) > 0;
    const rxl = live('rx_bytes-r'), txl = live('tx_bytes-r');
    const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
    // One Internet widget: live Mbps in the tiles when the gateway reports them (else the last speed test), the last speed test underneath.
    const hasLive = rxl !== null || txl !== null, lat = [pick('latency'), ping].map(num).find(v => v > 0) ?? null;
    const tileDown = hasLive ? { k: 'Down now', v: mbpsText(rxl) } : { k: speed ? 'Down Mbps' : 'Down now', v: speed ? mbps(num(down)) : '–' };
    const tileUp = hasLive ? { k: 'Up now', v: mbpsText(txl) } : { k: speed ? 'Up Mbps' : 'Up now', v: speed ? mbps(num(upl)) : '–' };
    const internet = !hasNet ? { stats: [{ k: 'Status', v: '–' }], foot: 'Internet details could not be read. Run diagnostics for this service.', health: [], speed: false }
      : { stats: [{ k: 'Status', v: ok ? 'Online' : st === 'warning' ? 'Degraded' : 'Offline', tone: ok ? 'ok' : st === 'warning' ? 'warn' : 'bad' }, tileDown, tileUp, { k: 'Ping', v: lat === null ? '–' : Math.round(lat) + ' ms' }],
        foot: [[wan?.isp_name, wan?.wan_ip].filter(Boolean).join(' · '), speed ? `Speed test ${mbps(num(down))} ↓ ${mbps(num(upl))} ↑ Mbps${last ? ' · ' + ago(last * 1000) : ''}` : 'No speed test result yet'].filter(Boolean).join('\n'),
        health: ok ? [] : [{ source: 'internet', type: st === 'warning' ? 'warning' : 'error', message: st === 'warning' ? 'Internet is degraded' : 'Internet is down' }], speed,
        src: `health ${num(hDown) ?? '–'}/${num(hUp) ?? '–'} Mbps${hLast ? ', ' + ago(hLast * 1000) : ''}; device ${ds ? `${num(ds.xput_download) ?? '–'}/${num(ds.xput_upload) ?? '–'} Mbps${dLast ? ', ' + ago(dLast * 1000) : ''}` : 'no speedtest-status'}; live ${hasLive ? `${mbpsText(rxl)} / ${mbpsText(txl)}` : 'not reported'}` };
    const multi = (Array.isArray(sites.data) ? sites.data : []).length > 1;
    const network = { stats: [{ k: 'Clients', v: total }, { k: 'Wi-Fi', v: wifi }, { k: 'Wired', v: wired }, { k: 'Devices', v: `${up.length}/${D.length}`, tone: bad.length ? 'warn' : undefined }],
      foot: !D.length ? '' : [multi ? site.name : '', bad.length ? `${bad.length} offline` : 'All devices online', upd ? `${upd} firmware update${upd > 1 ? 's' : ''}` : 'no firmware updates'].filter(Boolean).join(' · ') };
    const health = [...bad.map(d => ({ source: 'devices', type: 'warning', message: `${nm(d)} is ${pretty(d.state)}` })), ...internet.health];
    return { badge: bad.length + (hasNet && !ok ? 1 : 0), listTitle: 'Devices', rows, firmwareRows, health,
      stats: [{ k: 'Devices', v: `${up.length}/${D.length}`, tone: bad.length ? 'warn' : undefined }, { k: 'Clients', v: total }, { k: 'Internet', v: hasNet ? internet.stats[0].v : '–', tone: hasNet ? internet.stats[0].tone : undefined }, { k: 'Updates', v: upd, tone: upd ? 'warn' : undefined }],
      appUpdates: D.filter(d => d.firmwareUpdatable).map(d => ({ id: d.id || d.macAddress, title: nm(d), sub: [d.model, 'firmware'].filter(Boolean).join(' · '), right: 'update', pill: 'warn' })), extra: [{ title: 'Clients', rows: clientRows }], clientStats: [{ k: 'Clients', v: total }, { k: 'Wired', v: wired }, { k: 'Wireless', v: wifi }], internet, network, foot: upd ? `${upd} firmware update${upd > 1 ? 's' : ''} available` : '' };
  },
  async 'pi-hole'(inst) {
    const b = base(inst), v5 = !!(inst.key && !inst.pass);
    const ctl = (state, timer) => !inst.controls ? undefined : state === 'disabled' ? [{ key: 'enable', label: 'Enable blocking' }] : [{ key: 'pause:300', label: 'Pause 5 min', confirm: 'Pause ad blocking for 5 minutes?' }, { key: 'pause:1800', label: 'Pause 30 min', confirm: 'Pause ad blocking for 30 minutes?' }];
    let tot, blk, p, dom, state = 'enabled', timer = null;
    if (v5) { const d = await req(`${b}/admin/api.php?summaryRaw&auth=${encodeURIComponent(inst.key)}`); tot = d.dns_queries_today; blk = d.ads_blocked_today; p = d.ads_percentage_today; dom = d.domains_being_blocked; state = d.status || 'enabled'; }
    else {
      const a = await req(`${b}/api/auth`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: inst.pass }) });
      if (!a.session?.valid) throw new ApiError('auth', 'Authentication failed (bad password)');
      try {
        const H = { sid: a.session.sid };
        const [d, bl] = await Promise.all([req(`${b}/api/stats/summary`, { headers: H }), req(`${b}/api/dns/blocking`, { headers: H }).catch(() => ({}))]);
        tot = d.queries?.total; blk = d.queries?.blocked; p = d.queries?.percent_blocked; dom = d.gravity?.domains_being_blocked; state = bl.blocking || 'enabled'; timer = bl.timer;
      } finally { req(`${b}/api/auth`, { method: 'DELETE', headers: { sid: a.session.sid } }).catch(() => {}); }
    }
    const paused = state === 'disabled';
    return { badge: paused ? 1 : 0, stats: [{ k: 'Queries', v: Number(tot).toLocaleString() }, { k: 'Blocked', v: Number(blk).toLocaleString() }, { k: paused ? 'Blocking' : 'Blocked %', v: paused ? 'Paused' : Number(p).toFixed(1) + '%', tone: paused ? 'warn' : undefined }], rows: [],
      foot: Number(dom).toLocaleString() + ' domains on blocklists' + (paused && timer ? ` · resumes in ${Math.ceil(timer / 60)} min` : ''), controls: ctl(state, timer) };
  }
};

const HA_TOGGLE = ['light', 'switch', 'input_boolean', 'fan', 'automation', 'cover', 'humidifier'];
function haActions(s) {
  const d = s.entity_id.split('.')[0], name = s.attributes?.friendly_name || s.entity_id;
  if (HA_TOGGLE.includes(d)) return [{ key: 'toggle', label: d === 'cover' ? 'Open/close' : 'Toggle' }];
  if (d === 'script' || d === 'scene') return [{ key: 'turn_on', label: 'Run', confirm: d === 'script' ? `Run "${name}"?` : undefined }];
  if (d === 'lock') return s.state === 'locked' ? [{ key: 'unlock', label: 'Unlock', confirm: `Unlock "${name}"?` }] : [{ key: 'lock', label: 'Lock' }];
  if (d === 'button') return [{ key: 'press', label: 'Press' }];
  return undefined;
}
export async function loadInstance(inst, { demo = false } = {}) {
  if (demo) return demoData(inst);
  const fn = L[inst.type];
  if (!fn) return null;
  if (!inst.url) throw new ApiError('config', 'No URL set');
  return fn(inst);
}
export async function ping(inst) {
  try { await fetch(base(inst) || '', { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(5000) }); return true; } catch { return false; }
}
const json = o => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
// Returns a short message for the UI. Every action needs inst.controls to be on.
// One collapsed row for a long list in the Updates widget: a count, a few names, and where it opens (`to` is a view of the same service).
export const countRow = (id, title, n, noun, names, to) => ({ id, title, count: n, sub: n ? [names.slice(0, 3).join(', '), names.length > 3 ? `+${names.length - 3} more` : ''].filter(Boolean).join(' ') || `${n} ${noun}${n === 1 ? '' : 's'}` : '', right: `${n} update${n === 1 ? '' : 's'}`, pill: 'warn', to });
// Pull the newest image and recreate one container, keeping its configuration. Dockhand's own Update all uses this
// call: the single-container update endpoint only recreates from the image already on the host unless told to repull.
async function dockhandUpdate(b, H, env, cid) {
  const r = await req(`${b}/api/containers/batch-update?env=${env}`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ containerIds: [cid] }), timeout: 300000 });
  const x = r?.results?.[0];
  if (x && x.success === false) throw new Error(x.error || 'Dockhand could not update it');
  if (!x && r?.success === false) throw new Error(r.error || 'Dockhand could not update it');
  return /^skipped/i.test(String(x?.error || '')) ? 'skipped' : 'ok';
}
// Dockhand's pending-updates reply: { pendingUpdates: [{ containerId, containerName, hasImageUpdate, ... }] }. Older shapes (a bare array, or `updates`) still work.
export function dockhandUpdates(v) {
  const a = Array.isArray(v) ? v : Array.isArray(v?.pendingUpdates) ? v.pendingUpdates : Array.isArray(v?.updates) ? v.updates : [];
  return a.filter(i => i && !(typeof i === 'object' && i.hasImageUpdate === false));
}
// Containers Dockhand says have a newer image, matched to their names. Pending entries may be ids, names or objects.
async function dockhandPending(b, H, env) {
  const get = p => req(b + p, { headers: H }), list = v => (Array.isArray(v) ? v : Array.isArray(v?.containers) ? v.containers : Array.isArray(v?.data) ? v.data : []);
  const [c, u] = await Promise.all([get(`/api/containers?env=${env}`), get(`/api/containers/pending-updates?env=${env}`).catch(() => [])]);
  const items = dockhandUpdates(u), keys = new Set(items.flatMap(i => (typeof i === 'string' ? [i] : [i.id, i.containerId, i.containerName, i.name]).filter(Boolean)));
  return list(c).map(x => { const id = x.id ?? x.Id, name = x.name || (x.Names?.[0] || '').replace(/^\//, '') || id; return { id, name, hit: keys.has(id) || keys.has(name) }; }).filter(x => x.hit).map(({ id, name }) => ({ id, name }));
}
export async function act(inst, id, key) {
  if (!inst.controls) throw new Error('Controls are turned off for this service');
  const b = base(inst), T = inst.type;
  if (T === 'seerr' && (key === 'approve' || key === 'decline')) { await req(`${b}/api/v1/request/${id}/${key}`, { method: 'POST', headers: { 'X-Api-Key': inst.key } }); return key === 'approve' ? 'Approved' : 'Declined'; }
  if (T === 'sonarr' || T === 'radarr') {
    const H = { 'X-Api-Key': inst.key }, cmd = name => req(`${b}/api/v3/command`, { method: 'POST', ...json({ name }), headers: { ...H, 'Content-Type': 'application/json' } });
    if (key === 'search-missing') { await cmd(ARR[T].search); return 'Search started'; }
    if (key === 'rss') { await cmd('RssSync'); return 'RSS sync started'; }
    if (key === 'refresh') { await cmd(ARR[T].refresh); return 'Refresh started'; }
    if (key === 'remove') { await req(`${b}/api/v3/queue/${id}?removeFromClient=true&blocklist=false`, { method: 'DELETE', headers: H }); return 'Removed from queue'; }
  }
  if (T === 'prowlarr') {
    const H = { 'X-Api-Key': inst.key, 'Content-Type': 'application/json' };
    if (key === 'testall') { const r = await req(`${b}/api/v1/indexer/testall`, { method: 'POST', headers: H, body: '{}' }); const bad = Array.isArray(r) ? r.filter(x => x.isValid === false).length : 0; return bad ? `${bad} indexer${bad > 1 ? 's' : ''} failed the test` : 'All indexers passed'; }
    if (key === 'sync') { await req(`${b}/api/v1/command`, { method: 'POST', headers: H, body: JSON.stringify({ name: 'ApplicationIndexerSync' }) }); return 'Sync started'; }
  }
  if (T === 'nzbget') {
    const H = { Authorization: 'Basic ' + b64(`${inst.user}:${inst.pass}`), 'Content-Type': 'application/json' };
    const rpc = async (method, params = []) => { const r = await req(`${b}/jsonrpc`, { method: 'POST', headers: H, body: JSON.stringify({ method, params, id: 1 }) }); if (r.result === false) throw new Error('NZBGet refused the request'); return r; };
    if (key === 'pause') { await rpc('pausedownload'); return 'Paused'; }
    if (key === 'resume') { await rpc('resumedownload'); return 'Resumed'; }
    if (key.startsWith('rate:')) { const n = +key.slice(5); await rpc('rate', [n]); return n ? `Limited to ${n / 1024} MB/s` : 'Speed limit removed'; }
    const cmds = { 'pause-item': 'GroupPause', 'resume-item': 'GroupResume', 'delete-item': 'GroupDelete' };
    if (cmds[key]) { await rpc('editqueue', [cmds[key], '', [Number(id)]]); return key === 'delete-item' ? 'Deleted' : key === 'pause-item' ? 'Paused item' : 'Resumed item'; }
  }
  if (T === 'sabnzbd') {
    const call = q => req(`${b}/api?output=json&apikey=${encodeURIComponent(inst.key)}&${q}`).then(r => { if (r?.error) throw new Error(String(r.error)); return r; });
    if (key === 'pause') { await call('mode=pause'); return 'Paused'; }
    if (key === 'resume') { await call('mode=resume'); return 'Resumed'; }
    if (key.startsWith('rate:')) { const v = key.slice(5); await call(`mode=config&name=set_speedlimit&value=${encodeURIComponent(v === '0' ? '' : v)}`); return v === '0' ? 'Speed limit removed' : `Limited to ${v.replace('M', ' MB/s')}`; }
    const q = { 'pause-item': 'pause', 'resume-item': 'resume', 'delete-item': 'delete' }[key];
    if (q) { await call(`mode=queue&name=${q}&value=${encodeURIComponent(id)}`); return { pause: 'Paused item', resume: 'Resumed item', delete: 'Deleted' }[q]; }
  }
  if (T === 'tautulli' && key === 'terminate') { await req(`${b}/api/v2?apikey=${encodeURIComponent(inst.key)}&cmd=terminate_session&session_id=${encodeURIComponent(id)}&message=${encodeURIComponent('Stopped from Homelab Dashboard')}`); return 'Stream stopped'; }
  if (T === 'home-assistant') {
    const [domain] = String(id).split('.'), svc = key === 'press' ? 'press' : key;
    await req(`${b}/api/services/${domain}/${svc}`, { method: 'POST', headers: { Authorization: 'Bearer ' + inst.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ entity_id: id }) });
    return 'Done';
  }
  if (T === 'pi-hole') {
    const mins = key.startsWith('pause:') ? +key.slice(6) : 0;
    if (!(key === 'enable' || mins)) throw new Error('Unsupported action');
    if (inst.key && !inst.pass) { await req(`${b}/admin/api.php?${key === 'enable' ? 'enable' : 'disable=' + mins}&auth=${encodeURIComponent(inst.key)}`); }
    else {
      const a = await req(`${b}/api/auth`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: inst.pass }) });
      if (!a.session?.valid) throw new ApiError('auth', 'Authentication failed (bad password)');
      try { await req(`${b}/api/dns/blocking`, { method: 'POST', headers: { sid: a.session.sid, 'Content-Type': 'application/json' }, body: JSON.stringify(key === 'enable' ? { blocking: true } : { blocking: false, timer: mins }) }); }
      finally { req(`${b}/api/auth`, { method: 'DELETE', headers: { sid: a.session.sid } }).catch(() => {}); }
    }
    return key === 'enable' ? 'Blocking enabled' : `Blocking paused for ${mins / 60} min`;
  }
  if (T === 'dockhand') {
    const H = { Accept: 'application/json', ...(inst.key ? { Authorization: 'Bearer ' + inst.key } : {}) };
    const envIds = async () => { if (inst.env) return [inst.env]; const r = await req(`${b}/api/environments`, { headers: H }); return (Array.isArray(r) ? r : []).map(e => e.id).slice(0, 6); };
    if (key === 'check-updates') {
      const ids = await envIds();
      for (const e of ids) await req(`${b}/api/containers/check-updates?env=${e}`, { method: 'POST', headers: H });
      let found = [];
      for (let n = 0; n < 5; n++) {
        await new Promise(r => setTimeout(r, n ? 3000 : 1500));
        const next = (await Promise.all(ids.map(e => dockhandPending(b, H, e)))).flat();
        const same = next.length === found.length && next.every((c, i) => c.name === found[i].name); found = next;
        if (found.length && same) break;
      }
      if (!found.length) return 'No updates found. If Dockhand is still checking, refresh in a minute.';
      const names = found.map(c => c.name); return `${names.length} update${names.length === 1 ? '' : 's'} available: ${names.slice(0, 6).join(', ')}${names.length > 6 ? ` and ${names.length - 6} more` : ''}`;
    }
    if (key === 'update-many') {
      const todo = String(id || '').split(',').filter(Boolean).map(x => { const [ref, ...nm] = x.split('|'), [env, ...c] = ref.split(':'); return { env, id: c.join(':'), name: nm.join('|') || c.join(':') }; }), bad = [];
      let skipped = 0;
      for (const c of todo) { try { if ((await dockhandUpdate(b, H, c.env, c.id)) === 'skipped') skipped++; } catch { bad.push(c.name); } }
      if (!todo.length) return 'Nothing to update';
      const done = todo.length - bad.length - skipped;
      return [`Updated ${done}`, skipped ? `${skipped} skipped (dockhand.update=false)` : '', bad.length ? `failed: ${bad.join(', ')}` : ''].filter(Boolean).join(', ');
    }
    if (key === 'update-all') {
      const todo = (await Promise.all((await envIds()).map(async e => (await dockhandPending(b, H, e)).map(c => ({ ...c, env: e }))))).flat(), bad = [];
      let skipped = 0;
      for (const c of todo) { try { if ((await dockhandUpdate(b, H, c.env, c.id)) === 'skipped') skipped++; } catch { bad.push(c.name); } }
      if (!todo.length) return 'Nothing to update';
      const done = todo.length - bad.length - skipped;
      return [`Updated ${done}`, skipped ? `${skipped} skipped (dockhand.update=false)` : '', bad.length ? `failed: ${bad.join(', ')}` : ''].filter(Boolean).join(', ');
    }
    if (key === 'update') {
      const [env, ...rest] = String(id).split(':');
      return (await dockhandUpdate(b, H, env, rest.join(':'))) === 'skipped' ? 'Skipped: this container has dockhand.update=false' : 'Updated';
    }
    if (['start', 'stop', 'restart'].includes(key)) {
      const [env, ...rest] = String(id).split(':'), cid = rest.join(':');
      await req(`${b}/api/containers/${encodeURIComponent(cid)}/${key}?env=${env}`, { method: 'POST', headers: H, timeout: 20000 });
      return { start: 'Started', stop: 'Stopped', restart: 'Restarted' }[key];
    }
  }
  throw new Error('Unsupported action');
}
export const originPattern = url => { try { return new URL(url).origin + '/*'; } catch { return null; } };
export async function hasAccess(url) {
  const p = originPattern(url); if (!p || typeof chrome === 'undefined' || !chrome.permissions) return true;
  return chrome.permissions.contains({ origins: [p] });
}
export async function requestAccess(urls) {
  if (typeof chrome === 'undefined' || !chrome.permissions) return true;
  const origins = [...new Set(urls.map(originPattern).filter(Boolean))]; if (!origins.length) return true;
  return chrome.permissions.request({ origins });
}
export { hasWidget, SERVICES };
