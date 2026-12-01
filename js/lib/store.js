import { normFilter } from './listfilter.js';
import { SERVICES } from './services.js';
import { validIcon } from './icons.js';
import { emptyLayout } from './layout.js';
import { PRESET_KEYS, migrateDockhandUpdates } from './presets.js';
import { allLayout, dashLayout, viewKeys } from './views.js';
import { newLock, keyFor, seal, open as unseal, stripSecrets, collectSecrets, mergeSecrets } from './lock.js';
const hasChrome = typeof chrome !== 'undefined' && chrome.storage?.local;
export const storage = {
  async get(key) {
    if (hasChrome) return (await chrome.storage.local.get(key))[key];
    try { return JSON.parse(localStorage.getItem('hd:' + key)); } catch { return undefined; }
  },
  async set(key, val) {
    if (hasChrome) return chrome.storage.local.set({ [key]: val });
    localStorage.setItem('hd:' + key, JSON.stringify(val));
  },
  onChange(fn) { if (hasChrome && chrome.storage.onChanged) chrome.storage.onChanged.addListener((c, a) => { if (a === 'local') fn(c); }); }
};
export const DEFAULT_SETTINGS = { theme: 'system', iconStyle: 'logo', replaceNewTab: true, openInNewTab: true, showCounts: true, searchView: { kind: '', sort: 'relevance', hideLib: false }, demo: false, lastSeenVersion: '', sidebarCollapsed: false, lastDash: 'all', hideAll: false, openOn: 'last', upcomingMode: 'list', heightMode: 'stack', minH: 0, maxH: 0, sideFold: {}, groupServices: false, serviceOrder: 'alpha', customOrderSet: false, appIcon: 'rack-navy', hosts: [], hostsMigrated: false, searchVia: 'arr', addDefaults: {}, pinned: {}, listFilter: {} };
export const uid = () => 'i' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
export function newInstance(type, over = {}) {
  return { id: uid(), type, name: '', url: SERVICES[type]?.defaultUrl || '', extUrl: '', key: '', user: '', pass: '', entities: '', env: '', controls: false, updates: ['dsm', 'packages'], views: [], widget: true, popup: true, refresh: 60, badge: false, posters: true, icon: '', hostId: '', scheme: SERVICES[type]?.https ? 'https' : 'http', port: '', path: '', ...over };
}
export function sanitiseInstance(x) {
  const s = (v, n = 500) => (typeof v === 'string' ? v.slice(0, n) : '');
  const url = v => { v = s(v).trim(); return /^https?:\/\//i.test(v) ? v : (v ? 'http://' + v : ''); };
  return { id: s(x.id, 40) || uid(), type: s(x.type, 30), name: s(x.name, 80), url: url(x.url), extUrl: url(x.extUrl), key: s(x.key), user: s(x.user), pass: s(x.pass), entities: s(x.entities, 2000), env: s(x.env, 10).replace(/\D/g, ''),
    controls: !!x.controls, updates: Array.isArray(x.updates) ? ['dsm', 'packages'].filter(k => x.updates.includes(k)) : ['dsm', 'packages'], popup: x.popup !== false, views: Array.isArray(x.views) ? x.views.filter(k => viewKeys(s(x.type, 30)).includes(k)) : [], widget: x.widget !== false, refresh: Math.min(3600, Math.max(15, Number(x.refresh) || 60)), badge: !!x.badge, posters: x.posters !== false, group: ['media', 'infra', 'downloads', 'other'].includes(x.group) ? x.group : 'other', icon: validIcon(x.icon) ? x.icon : '', hostId: s(x.hostId, 40), scheme: x.scheme === 'https' ? 'https' : 'http', port: s(x.port, 5).replace(/\D/g, ''), path: cleanPath(x.path) };
}
export const MAX_DASHBOARDS = 12;
// Custom dashboards: [{id, name, layout:{order,hidden,sizes}}]. "All" is built in and keeps the main layout.
export function sanitiseDashboards(list, instances) {
  const seen = new Set(), rank = d => (d.preset ? PRESET_KEYS.indexOf(d.preset) : PRESET_KEYS.length);
  return (Array.isArray(list) ? list : []).filter(d => d && typeof d.id === 'string' && typeof d.name === 'string' && d.id !== 'all' && !seen.has(d.id) && seen.add(d.id)).slice(0, MAX_DASHBOARDS)
    .map(d => ({ id: d.id.slice(0, 40), name: d.preset === 'downloads' && d.name.trim() === 'Downloads' ? 'Acquire' : d.name.trim().slice(0, 30) || 'Dashboard', ...(PRESET_KEYS.includes(d.preset) ? { preset: d.preset } : {}), ...(d.hidden === true ? { hidden: true } : {}), layout: instances.length ? dashLayout(d.layout, instances) : { order: Array.isArray(d.layout?.order) ? d.layout.order.filter(x => typeof x === 'string') : [], hidden: [], sizes: d.layout?.sizes || {} } }))
    .sort((a, b) => rank(a) - rank(b)); // ready-made dashboards in preset order, then your own in the order made (the sort is stable)
}
// Bring every layout in line with the current services.
// Services in the user's popup order (ids not in the order keep their normal position at the end).
export function popupOrdered(instances, order = []) {
  const rank = id => { const i = order.indexOf(id); return i < 0 ? order.length : i; };
  return instances.map((inst, i) => ({ inst, i })).sort((a, b) => rank(a.inst.id) - rank(b.inst.id) || a.i - b.i).map(x => x.inst);
}
const byName = (a, b) => (a.name || SERVICES[a.type]?.name || '').localeCompare(b.name || SERVICES[b.type]?.name || '', undefined, { sensitivity: 'base', numeric: true });
// The one order used for services everywhere (sidebar, popup, Settings): A to Z by name, or the user's own order.
export function orderedServices(instances, settings, order = []) {
  return settings?.serviceOrder === 'custom' ? popupOrdered(instances, order) : [...instances].sort(byName);
}
// Saved hosts: a name and an address (IP or hostname) that several services can share, so moving a machine is one edit.
export const MAX_HOSTS = 20;
export const cleanPath = p => { const t = String(p ?? '').trim().split(/[?#]/)[0].slice(0, 100).replace(/\s/g, '').replace(/\/+$/, ''); return t && !t.startsWith('/') ? '/' + t : t; };
export function sanitiseHosts(list) {
  const seen = new Set(), out = [];
  for (const h of Array.isArray(list) ? list : []) {
    if (!h || typeof h !== 'object') continue;
    const address = String(h.address ?? '').trim().slice(0, 100).replace(/^[a-z]+:\/\//i, '').replace(/[\/:?#].*$/, '');
    if (!/^[\w.-]+$/.test(address)) continue;
    const id = (typeof h.id === 'string' && h.id.slice(0, 40)) || uid();
    if (seen.has(id)) continue; seen.add(id);
    out.push({ id, name: String(h.name ?? '').trim().slice(0, 40) || address, address });
    if (out.length >= MAX_HOSTS) break;
  }
  return out;
}
export const buildUrl = (host, scheme, port, path) => `${scheme === 'https' ? 'https' : 'http'}://${host.address}${port ? ':' + port : ''}${cleanPath(path)}`;
// Services that use a saved host get their URL from it.
export function applyHosts(st) {
  const hosts = st.settings?.hosts || [];
  for (const i of st.instances) { const h = i.hostId && hosts.find(x => x.id === i.hostId); if (h) i.url = buildUrl(h, i.scheme, i.port, i.path); else if (i.hostId) i.hostId = ''; }
  return st;
}
// Which addresses are already in use by services that don't have a saved host yet: [{address, instances:[...]}]
export function hostSuggestions(instances, hosts) {
  const known = new Set((hosts || []).map(h => h.address.toLowerCase())), by = new Map();
  for (const i of instances) {
    if (i.hostId || !i.url) continue;
    let u; try { u = new URL(i.url); } catch { continue; }
    const a = u.hostname.toLowerCase(); if (!a || known.has(a)) continue;
    if (!by.has(a)) by.set(a, []); by.get(a).push(i);
  }
  return [...by].map(([address, instances]) => ({ address, instances }));
}
// One-off: services that predate hosts get one made from their address, so every service has a host.
export function migrateHosts(st) {
  const hosts = st.settings.hosts;
  for (const i of st.instances) {
    if (i.hostId || !i.url) continue;
    let u; try { u = new URL(i.url); } catch { continue; }
    const address = u.hostname.toLowerCase(); if (!/^[\w.-]+$/.test(address)) continue;
    let h = hosts.find(x => x.address.toLowerCase() === address);
    if (!h) { if (hosts.length >= MAX_HOSTS) continue; h = { id: uid(), name: address, address }; hosts.push(h); }
    i.hostId = h.id; i.scheme = u.protocol === 'https:' ? 'https' : 'http'; i.port = u.port; i.path = cleanPath(u.pathname);
  }
  st.settings.hostsMigrated = true;
}
export function reconcile(st) {
  if (st.settings) { const ids = new Set((st.instances || []).map(i => i.id)), pin = st.settings.pinned && typeof st.settings.pinned === 'object' ? st.settings.pinned : {}; st.settings.listFilter = Object.fromEntries(Object.entries(st.settings.listFilter && typeof st.settings.listFilter === 'object' ? st.settings.listFilter : {}).filter(([, v]) => v && typeof v === 'object').slice(0, 100).map(([k, v]) => [k, normFilter(v)]));
  st.settings.pinned = Object.fromEntries(Object.entries(pin).filter(([k, v]) => v && typeof v === 'object' && ids.has(k.split(':')[0]))); }
  if (st.settings) { st.settings.hosts = sanitiseHosts(st.settings.hosts); if (!st.settings.hostsMigrated) migrateHosts(st); applyHosts(st); }
  st.popupOrder = popupOrdered(st.instances, Array.isArray(st.popupOrder) ? st.popupOrder : []).map(i => i.id);
  st.layout = allLayout(st.layout || emptyLayout(), st.instances);
  if (st.settings) migrateDockhandUpdates(st);
  st.dashboards = sanitiseDashboards(st.dashboards, st.instances);
  return st;
}
// The unlock key lives in session storage (memory only). Without it (tests, a plain web page) it is held in this module.
let memKey = '';
const sess = () => (hasChrome && chrome.storage.session ? chrome.storage.session : null);
const getKey = async () => { const s = sess(); return s ? (await s.get('lockKey')).lockKey || '' : memKey; };
const setKey = async k => { const s = sess(); if (s) { if (k) await s.set({ lockKey: k }); else await s.remove('lockKey'); } else memKey = k || ''; };
export async function loadState() {
  const raw = (await storage.get('state')) || {};
  // A brand-new install starts without the All dashboard in the way: the ready-made dashboards are made as services are added, and All is hidden once one exists.
  const settings = { ...DEFAULT_SETTINGS, ...(raw.settings ? {} : { autoDashboards: true, hideAll: true }), ...(raw.settings || {}) };
  let instances = raw.instances || [], lock = raw.lock || null, locked = false;
  if (lock) {
    try { const k = await getKey(); if (!k || !raw.secrets) throw 0; instances = mergeSecrets(instances, await unseal(k, raw.secrets)); }
    catch { locked = true; instances = mergeSecrets(instances, {}); }
  }
  const st = reconcile({ settings, instances, layout: raw.layout || emptyLayout(), dashboards: raw.dashboards || [], popupOrder: raw.popupOrder || [] });
  st.lock = lock; st.locked = locked;
  return st;
}
export async function saveState(st) {
  try { localStorage.setItem('hd-theme', st.settings.theme); } catch {}
  const out = { settings: st.settings, instances: st.instances, layout: st.layout, dashboards: st.dashboards || [], popupOrder: st.popupOrder || [] };
  if (st.lock) {
    out.lock = st.lock; out.instances = stripSecrets(st.instances);
    if (st.locked) out.secrets = (await storage.get('state'))?.secrets; // locked: the credentials in memory are blank, so keep the stored ones
    else { const k = await getKey(); if (!k) throw new Error('Labhub is locked'); out.secrets = await seal(k, collectSecrets(st.instances)); }
  }
  await storage.set('state', out);
}
// Passphrase lock. Enabling encrypts the saved credentials; unlocking keeps the key in memory for this browser session.
export async function enableLock(st, pass) {
  const { lock, key } = await newLock(pass);
  st.lock = lock; st.locked = false; await setKey(key); await saveState(st);
}
export async function unlockWith(pass) {
  const raw = (await storage.get('state')) || {}, key = await keyFor(pass, raw.lock);
  if (!key) return false;
  try { await unseal(key, raw.secrets); } catch { return false; }
  await setKey(key); return true;
}
export async function lockNow() { await setKey(''); }
export async function disableLock(st, pass) {
  if (!(await keyFor(pass, st.lock))) throw new Error('Wrong passphrase');
  st.lock = null; await setKey(''); await saveState(st);
}
export async function changeLock(st, oldPass, newPass) {
  if (!(await keyFor(oldPass, st.lock))) throw new Error('Wrong passphrase');
  await enableLock(st, newPass);
}
// Forgotten passphrase: drop the lock and the credentials it protected. Services, layout and dashboards stay; keys and passwords must be entered again.
export async function resetLock() {
  const raw = (await storage.get('state')) || {};
  await setKey(''); await storage.set('state', { ...raw, lock: undefined, secrets: undefined, instances: mergeSecrets(raw.instances || [], {}) });
}
export const getCache = async () => (await storage.get('cache')) || {};
export const setCache = c => storage.set('cache', c);
// Writes one service's entry, re-reading the cache first so the dashboard and the toolbar-badge poll cannot overwrite each other's results.
export async function putCache(id, entry) { const c = await getCache(); c[id] = entry; await setCache(c); }
