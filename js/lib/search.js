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
const MAX_RESULTS = 8;

export function fromLookup(inst, o) {
  const kind = kindOf(inst), p = (o.images || []).find(i => i.coverType === 'poster'), url = p?.remoteUrl || (/^https?:/.test(p?.url || '') ? p.url : '');
  const n = kind === 'tv' ? (o.seasons || []).filter(s => s.seasonNumber > 0).length : 0;
  return { key: `${inst.id}:${kind === 'tv' ? o.tvdbId : o.tmdbId}`, via: 'arr', kind, inst, title: String(o.title || ''), year: o.year || '', seasons: n,
    poster: url || '', inLibrary: Number(o.id) > 0, raw: o };
}
export const seerrStatus = s => ({ 5: 'Available', 4: 'Partly available', 3: 'Processing', 2: 'Pending' })[s] || '';
export function fromSeerr(inst, o) {
  if (o.mediaType !== 'movie' && o.mediaType !== 'tv') return null;
  return { key: `${inst.id}:${o.mediaType}:${o.id}`, via: 'seerr', kind: o.mediaType, inst, title: String(o.title || o.name || ''), year: String(o.releaseDate || o.firstAirDate || '').slice(0, 4),
    poster: o.posterPath ? `/imageproxy/tmdb/t/p/w185${o.posterPath}` : '', status: seerrStatus(o.mediaInfo?.status), tmdbId: o.id };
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
export async function requestSeerr(inst, result) {
  if (!inst.controls) throw new Error('Controls are turned off for this service');
  const body = { mediaType: result.kind, mediaId: result.tmdbId, ...(result.kind === 'tv' ? { seasons: 'all' } : {}) };
  try { await req(`${base(inst)}/api/v1/request`, { method: 'POST', headers: JSONH(inst), body: JSON.stringify(body) }); }
  catch (e) { throw new Error(e instanceof ApiError && e.status === 409 ? 'Already requested' : nice(e)); }
  return 'Requested';
}
