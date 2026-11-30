// Search and add titles: Sonarr/Radarr directly (full add options) or Seerr (one-click request).
// Network helpers plus the pure shaping code, kept apart from the UI so the shaping can be unit tested.
import { req, base, ApiError } from './api.js';
const H = inst => ({ 'X-Api-Key': inst.key });
const JSONH = inst => ({ ...H(inst), 'Content-Type': 'application/json' });
export const MONITOR_TV = [['firstSeason', 'First season'], ['all', 'All episodes'], ['future', 'Future episodes'], ['missing', 'Missing episodes'], ['existing', 'Existing episodes'], ['latestSeason', 'Latest season'], ['pilot', 'Pilot episode'], ['none', 'None']];
export const SERIES_TYPES = [['standard', 'Standard'], ['daily', 'Daily'], ['anime', 'Anime']];
export const MONITOR_MOVIE = [['movieOnly', 'Movie only'], ['movieAndCollection', 'Movie and collection'], ['none', 'None']];
export const MIN_AVAILABILITY = [['announced', 'Announced'], ['inCinemas', 'In cinemas'], ['released', 'Released']];
export const isArr = inst => inst.type === 'sonarr' || inst.type === 'radarr';
export const kindOf = inst => (inst.type === 'sonarr' ? 'tv' : 'movie');
export const PAGE = 8;
const MAX_RESULTS = 40;
// Merge each service's list one at a time, so the best of Sonarr and Radarr both appear first.
export const interleave = lists => { const out = [], n = Math.max(0, ...lists.map(l => l.length)); for (let i = 0; i < n; i++) for (const l of lists) if (i < l.length) out.push(l[i]); return out; };
// Where an instance's add choices live: a pinned set you chose, else the last ones used. Seerr keeps TV and film apart because they use different servers.
export const defKeys = (inst, kind) => (inst.type === 'seerr' ? { pin: `${inst.id}:${kind}`, last: `seerr:${kind}` } : { pin: inst.id, last: inst.type });
export const pinnedKeys = inst => [inst.id, `${inst.id}:tv`, `${inst.id}:movie`];
export const pinnedOrLast = (settings, inst, kind) => { const k = defKeys(inst, kind); return settings?.pinned?.[k.pin] || settings?.addDefaults?.[k.last] || null; };

const dateOf = (d, year) => { const t = Date.parse(d); return Number.isFinite(t) ? t : (+year ? Date.parse(`${year}-01-01`) : null); };
const ratingOf = r => { const v = r && (r.value ?? r.tmdb?.value ?? r.imdb?.value); return Number.isFinite(+v) && v !== null && +v > 0 ? +v : null; };
export function fromLookup(inst, o) {
  const kind = kindOf(inst), p = (o.images || []).find(i => i.coverType === 'poster'), url = p?.remoteUrl || (/^https?:/.test(p?.url || '') ? p.url : '');
  const n = kind === 'tv' ? (o.seasons || []).filter(s => s.seasonNumber > 0).length : 0;
  return { key: `${inst.id}:${kind === 'tv' ? o.tvdbId : o.tmdbId}`, via: 'arr', kind, inst, title: String(o.title || ''), year: o.year || '', seasons: n,
    poster: url || '', inLibrary: Number(o.id) > 0, date: dateOf(kind === 'tv' ? o.firstAired : o.inCinemas || o.digitalRelease || o.physicalRelease, o.year), rating: ratingOf(o.ratings), raw: o };
}
// How results are shown: filter by type, hide what you already have, and order them. Pure, and stable for ties.
export const SORTS = [['relevance', 'Relevance'], ['newest', 'Newest'], ['oldest', 'Oldest'], ['name', 'Name A–Z'], ['rating', 'Rating']];
export const KINDS = [['', 'All'], ['tv', 'TV'], ['movie', 'Films']];
export const DEFAULT_VIEW = { kind: '', sort: 'relevance', hideLib: false };
export const normView = v => ({ kind: KINDS.some(k => k[0] === v?.kind) ? v.kind : '', sort: SORTS.some(s => s[0] === v?.sort) ? v.sort : 'relevance', hideLib: v?.hideLib === true });
export function arrange(list, view) {
  const v = normView(view), have = r => r.inLibrary || r.status === 'Available';
  const rows = list.map((r, i) => [r, i]).filter(([r]) => (!v.kind || r.kind === v.kind) && !(v.hideLib && have(r)));
  const by = { newest: (a, b) => (b.date ?? -Infinity) - (a.date ?? -Infinity), oldest: (a, b) => (a.date ?? Infinity) - (b.date ?? Infinity), rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
    name: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }) }[v.sort];
  if (by) rows.sort((x, y) => by(x[0], y[0]) || x[1] - y[1]);
  return rows.map(r => r[0]);
}
export const seerrStatus = s => ({ 5: 'Available', 4: 'Partly available', 3: 'Processing', 2: 'Pending' })[s] || '';
export function fromSeerr(inst, o) {
  if (o.mediaType !== 'movie' && o.mediaType !== 'tv') return null;
  return { key: `${inst.id}:${o.mediaType}:${o.id}`, via: 'seerr', kind: o.mediaType, inst, title: String(o.title || o.name || ''), year: String(o.releaseDate || o.firstAirDate || '').slice(0, 4),
    poster: o.posterPath ? `/imageproxy/tmdb/t/p/w185${o.posterPath}` : '', status: seerrStatus(o.mediaInfo?.status), tmdbId: o.id, date: dateOf(o.releaseDate || o.firstAirDate, ''), rating: ratingOf({ value: o.voteAverage }) };
}
export async function searchArr(inst, term) {
  const r = await req(`${base(inst)}/api/v3/${kindOf(inst) === 'tv' ? 'series' : 'movie'}/lookup?term=${encodeURIComponent(term)}`, { headers: H(inst) });
  return (Array.isArray(r) ? r : []).slice(0, MAX_RESULTS).map(o => fromLookup(inst, o));
}
export async function searchSeerr(inst, term) {
  const r = await req(`${base(inst)}/api/v1/search?query=${encodeURIComponent(term)}&page=1`, { headers: H(inst) });
  return (r.results || []).map(o => fromSeerr(inst, o)).filter(Boolean).slice(0, MAX_RESULTS);
}
// What the add form offers, read from the service itself so the lists are always your real ones.
export async function addOptions(inst) {
  const b = base(inst), g = p => req(`${b}/api/v3/${p}`, { headers: H(inst) });
  const [roots, profiles, tags, lang] = await Promise.all([g('rootfolder'), g('qualityprofile'), g('tag').catch(() => []), inst.type === 'sonarr' ? g('languageprofile').catch(() => []) : []]);
  return { roots: roots.map(r => ({ path: r.path, free: r.freeSpace })), profiles: profiles.map(p => ({ id: p.id, name: p.name })), tags: tags.map(t => ({ id: t.id, label: t.label })), languageId: Array.isArray(lang) && lang.length ? lang[0].id : null };
}
// Starting values: last used where still valid, otherwise the service's first folder and profile.
export function pickDefaults(type, saved = {}, opts) {
  const tv = type === 'sonarr', s = saved || {};
  const root = opts.roots.some(r => r.path === s.root) ? s.root : opts.roots[0]?.path || '';
  const profile = opts.profiles.some(p => p.id === s.profile) ? s.profile : opts.profiles[0]?.id ?? '';
  const ok = (v, list, d) => (list.some(x => x[0] === v) ? v : d);
  return { root, profile, tags: (s.tags || []).filter(t => opts.tags.some(x => x.id === t)), search: s.search !== false,
    monitor: tv ? ok(s.monitor, MONITOR_TV, 'firstSeason') : ok(s.monitor, MONITOR_MOVIE, 'movieOnly'),
    seriesType: ok(s.seriesType, SERIES_TYPES, 'standard'), seasonFolder: s.seasonFolder !== false, minAvail: ok(s.minAvail, MIN_AVAILABILITY, 'released') };
}
export function buildAdd(type, raw, o, languageId = null) {
  const common = { ...raw, qualityProfileId: Number(o.profile), rootFolderPath: o.root, monitored: true, tags: o.tags || [] };
  if (type === 'sonarr') return { ...common, ...(languageId != null ? { languageProfileId: languageId } : {}), seriesType: o.seriesType, seasonFolder: !!o.seasonFolder,
    addOptions: { monitor: o.monitor, searchForMissingEpisodes: !!o.search, searchForCutoffUnmetEpisodes: false } };
  return { ...common, minimumAvailability: o.minAvail, addOptions: { monitor: o.monitor, searchForMovie: !!o.search } };
}
const nice = e => (e instanceof ApiError && e.status === 400 ? 'Already added, or the options were refused' : e.message || 'Failed');
export async function addArr(inst, result, o, languageId) {
  if (!inst.controls) throw new Error('Controls are turned off for this service');
  try { await req(`${base(inst)}/api/v3/${inst.type === 'sonarr' ? 'series' : 'movie'}`, { method: 'POST', headers: JSONH(inst), body: JSON.stringify(buildAdd(inst.type, result.raw, o, languageId)) }); }
  catch (e) { throw new Error(nice(e)); }
  return inst.type === 'sonarr' ? 'Series added' : 'Movie added';
}
// Prowlarr: search indexers for releases and send one to Prowlarr's download client.
export const PROWLARR_CATS = [['', 'All categories'], ['2000', 'Movies'], ['5000', 'TV'], ['3000', 'Audio'], ['7000', 'Books']];
export function ageText(mins) {
  const m = Number(mins); if (!Number.isFinite(m) || m < 0) return '';
  if (m < 90) return `${Math.max(1, Math.round(m))}m`; if (m < 2880) return `${Math.round(m / 60)}h`; if (m < 86400) return `${Math.round(m / 1440)}d`; return `${(m / 525960).toFixed(1)}y`;
}
export function fromRelease(inst, o) {
  if (!o || !o.guid || o.indexerId == null) return null;
  const usenet = String(o.protocol).toLowerCase() === 'usenet', mins = o.ageMinutes ?? (o.age != null ? Number(o.age) * 1440 : NaN);
  return { key: `${inst.id}:${o.indexerId}:${o.guid}`, via: 'prowlarr', inst, title: String(o.title || o.sortTitle || ''), indexer: String(o.indexer || ''), protocol: usenet ? 'usenet' : 'torrent',
    size: Number(o.size) || 0, age: ageText(mins), seeders: usenet || o.seeders == null ? null : Number(o.seeders), leechers: usenet || o.leechers == null ? null : Number(o.leechers),
    guid: String(o.guid), indexerId: Number(o.indexerId), infoUrl: /^https?:\/\//.test(o.infoUrl || '') ? o.infoUrl : '' };
}
// Torrents by seeders; Usenet has no seeder count, so it ranks below healthy torrents and above dead ones.
export const sortReleases = list => [...list].sort((a, b) => (b.protocol === 'usenet' ? 1 : b.seeders || 0) - (a.protocol === 'usenet' ? 1 : a.seeders || 0));
// Filter choices read from the indexers themselves: enabled indexers, their protocols, and the union of the categories they support.
export function shapeProwlarr(list) {
  const idx = (Array.isArray(list) ? list : []).filter(i => i && i.enable !== false && i.id != null), cats = new Map();
  for (const i of idx) for (const c of i.capabilities?.categories || []) {
    if (c.id == null) continue; cats.set(c.id, String(c.name || c.id));
    for (const s of c.subCategories || []) if (s.id != null && !cats.has(s.id)) cats.set(s.id, `${c.name} › ${s.name}`);
  }
  const ids = [...cats.keys()].sort((a, b) => a - b);
  return { indexers: idx.map(i => ({ id: i.id, name: String(i.name || i.id), protocol: String(i.protocol).toLowerCase() === 'usenet' ? 'usenet' : 'torrent' })).sort((a, b) => a.name.localeCompare(b.name)),
    cats: ids.length ? [['', 'All categories'], ...ids.map(id => [String(id), cats.get(id)])] : PROWLARR_CATS, real: ids.length > 0 };
}
export async function prowlarrOptions(inst) { return shapeProwlarr(await req(`${base(inst)}/api/v1/indexer`, { headers: H(inst) })); }
export async function searchProwlarr(inst, term, { cat = '', indexer = '' } = {}) {
  const c = /^\d+$/.test(cat) ? `&categories=${cat}` : '', x = /^\d+$/.test(String(indexer)) && indexer !== '' ? `&indexerIds=${indexer}` : '';
  const r = await req(`${base(inst)}/api/v1/search?query=${encodeURIComponent(term)}&type=search&limit=100&offset=0${c}${x}`, { headers: H(inst) });
  return sortReleases((Array.isArray(r) ? r : []).map(o => fromRelease(inst, o)).filter(Boolean)).slice(0, 30);
}
export async function grabRelease(inst, rel) {
  if (!inst.controls) throw new Error('Controls are turned off for this service');
  try { await req(`${base(inst)}/api/v1/search`, { method: 'POST', headers: JSONH(inst), body: JSON.stringify({ guid: rel.guid, indexerId: rel.indexerId }) }); }
  catch (e) { throw new Error(e instanceof ApiError && e.status === 400 ? 'Prowlarr refused it. Check it has a download client set up' : nice(e)); }
  return 'Sent to the download client';
}
// Seerr request options. Servers, profiles and folders are read from Seerr itself, so the lists are your real ones.
const seerrApp = kind => (kind === 'tv' ? 'sonarr' : 'radarr');
export async function seerrServers(inst, kind) {
  const r = await req(`${base(inst)}/api/v1/service/${seerrApp(kind)}`, { headers: H(inst) });
  return (Array.isArray(r) ? r : []).filter(s => s && s.id != null).map(s => ({ id: s.id, name: String(s.name || `Server ${s.id}`), is4k: !!s.is4k, isDefault: !!s.isDefault,
    profile: s.activeProfileId ?? null, root: String(s.activeDirectory || ''), tags: Array.isArray(s.activeTags) ? s.activeTags.map(Number) : [] }));
}
export async function seerrServer(inst, kind, id) {
  const r = await req(`${base(inst)}/api/v1/service/${seerrApp(kind)}/${id}`, { headers: H(inst) });
  return { profiles: (r.profiles || []).map(p => ({ id: p.id, name: String(p.name) })), roots: (r.rootFolders || []).map(x => ({ path: x.path, free: x.freeSpace })), tags: (r.tags || []).map(t => ({ id: t.id, label: String(t.label) })) };
}
export const shapeSeasons = r => (r?.seasons || []).filter(s => s.seasonNumber > 0).map(s => {
  const st = (r.mediaInfo?.seasons || []).find(x => x.seasonNumber === s.seasonNumber)?.status || 0;
  return { n: s.seasonNumber, name: String(s.name || `Season ${s.seasonNumber}`), eps: Number(s.episodeCount) || 0, have: st >= 2 ? seerrStatus(st) || 'Requested' : '' };
});
export async function seerrSeasons(inst, tmdbId) { return shapeSeasons(await req(`${base(inst)}/api/v1/tv/${tmdbId}`, { headers: H(inst) })); }
// 4K only counts when a 4K server exists; then the saved server if still there, else the default one.
export function pickSeerrServer(servers, saved) {
  const s = saved || {}, is4k = !!s.is4k && servers.some(x => x.is4k), list = servers.filter(x => x.is4k === is4k), pick = list.find(x => x.id === s.serverId) || list.find(x => x.isDefault) || list[0] || null;
  return { is4k, serverId: pick ? pick.id : null };
}
export function fillSeerr(server, detail, saved) {
  const s = saved && server && saved.serverId === server.id ? saved : {}, has = (list, v, k) => v != null && v !== '' && list.some(x => x[k] === v);
  const profile = has(detail.profiles, s.profile, 'id') ? s.profile : has(detail.profiles, server?.profile, 'id') ? server.profile : detail.profiles[0]?.id ?? null;
  const root = has(detail.roots, s.root, 'path') ? s.root : has(detail.roots, server?.root, 'path') ? server.root : detail.roots[0]?.path || '';
  const tags = (Array.isArray(s.tags) ? s.tags : server?.tags || []).filter(t => detail.tags.some(x => x.id === t));
  return { profile, root, tags };
}
export function buildRequest(r, o = {}) {
  const body = { mediaType: r.kind, mediaId: r.tmdbId };
  if (r.kind === 'tv') body.seasons = Array.isArray(o.seasons) && o.seasons.length ? [...new Set(o.seasons.map(Number))].sort((a, b) => a - b) : 'all';
  if (o.is4k) body.is4k = true;
  if (o.serverId != null) { body.serverId = o.serverId; if (o.profile != null && o.profile !== '') body.profileId = Number(o.profile); if (o.root) body.rootFolder = o.root; if (o.tags?.length) body.tags = o.tags.map(Number); }
  return body;
}
export async function requestSeerr(inst, result, o) {
  if (!inst.controls) throw new Error('Controls are turned off for this service');
  try { await req(`${base(inst)}/api/v1/request`, { method: 'POST', headers: JSONH(inst), body: JSON.stringify(buildRequest(result, o)) }); }
  catch (e) { throw new Error(e instanceof ApiError && e.status === 409 ? 'Already requested' : nice(e)); }
  return 'Requested';
}
