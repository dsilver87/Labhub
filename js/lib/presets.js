// Ready-made dashboards that can be switched on in Settings. A preset is an ordinary dashboard with a `preset` key; Hide only flags it hidden so its layout is kept.
import { widgetItems, extraIds, dashLayout, UPDATES, UPDATES_ID, UPDATE_TYPES } from './views.js';
import { hasWidget } from './services.js';
export const MAX_DASHBOARDS_ALL = 12;
export const PRESETS = [
  { key: 'media', name: 'Media', icon: 'film', blurb: 'One combined Upcoming widget, Sonarr and Radarr stats, then streams, photos, subtitles and books.',
    types: ['sonarr', 'radarr', 'plex', 'jellyfin', 'immich', 'tautulli', 'bazarr', 'audiobookshelf', 'kavita', 'grimmory'] },
  { key: 'infra', name: 'Infrastructure', icon: 'server', blurb: 'Proxmox, Synology, Unraid, UniFi, Uptime Kuma, Tailscale, Nginx Proxy Manager, Dockhand, Home Assistant and Pi-hole.',
    types: ['proxmox', 'synology-dsm', 'unifi', 'unraid', 'uptime-kuma', 'tailscale', 'nginx-proxy-manager', 'dockhand', 'home-assistant', 'pi-hole'] },
  // Acquire (key 'downloads' is kept so saved dashboards still match). Its services form the Acquire sidebar group; Sonarr and Radarr stay in Media, and Acquire shows their queues.
  { key: 'downloads', name: 'Acquire', icon: 'searchadd', blurb: 'Search and add, requests, Sonarr and Radarr queues, NZBGet and SABnzbd, and Prowlarr.', types: ['seerr', 'nzbget', 'sabnzbd', 'prowlarr'] },
  // Maintenance: app updates, then Dockhand's container lists, then Synology and UniFi detail. Its services keep their own sidebar group.
  { key: 'updates', name: 'Updates', icon: 'updates', blurb: 'What needs updating: Dockhand, Synology and UniFi in one list, each Dockhand\'s containers with Update buttons, then Synology updates and UniFi devices.', types: [] },
  { key: 'other', name: 'Other', icon: 'grid', blurb: 'Custom links and anything not covered by Media, Infrastructure or Acquire, as link tiles.', types: [] }];
// Sidebar grouping. Known service types are placed by the preset type lists; only custom links (and any unrecognised type) carry their own `group`.
export const GROUPS = [{ key: 'media', name: 'Media' }, { key: 'infra', name: 'Infrastructure' }, { key: 'downloads', name: 'Acquire' }, { key: 'other', name: 'Other' }];
export const autoGroup = type => PRESETS.find(p => p.types.includes(type))?.key || null;
export const groupOf = inst => autoGroup(inst.type) || (GROUPS.some(g => g.key === inst.group) ? inst.group : 'other');
// Service types for the Add a service page: the sidebar groups in order, each A to Z by name. Custom link sits under Other.
export function typesByGroup(types, services) {
  return GROUPS.map(g => ({ ...g, types: types.filter(t => groupOf({ type: t }) === g.key).sort((a, b) => services[a].name.localeCompare(services[b].name)) })).filter(g => g.types.length);
}
export function groupServices(instances) {
  return GROUPS.map(g => ({ ...g, items: instances.filter(i => groupOf(i) === g.key) })).filter(g => g.items.length);
}
// Sidebar and popup order for ready-made dashboards: the two to look at, the one to act in, then Other.
export const PRESET_KEYS = PRESETS.map(p => p.key);
export const presetOf = d => PRESETS.find(p => p.key === d?.preset) || null;
export const presetId = key => 'preset-' + key;
export const isPresetShown = (dashboards, key) => (dashboards || []).some(d => d.preset === key && !d.hidden);
// Views the Updates dashboard uses for each service type (the combined Updates widget is on every one of them).
export const UPDATE_VIEW = { dockhand: 'updates', 'synology-dsm': 'updates', unifi: 'firmware' };
const ARR = ['sonarr', 'radarr'], DL = ['seerr', 'nzbget', 'sabnzbd', 'prowlarr']; // services whose widgets live on Acquire rather than Media
// Which widgets a ready-made dashboard offers in Add widget: its own group, plus Search and add and the Sonarr/Radarr queues on Acquire.
export function fitsPreset(it, key) {
  if (key === 'updates') return UPDATE_VIEW[it.inst.type] === it.view || it.view === UPDATES;
  if (it.view === 'search') return key === 'downloads';
  if (key === 'downloads' && it.view === 'queue' && (it.insts || [it.inst]).every(i => ARR.includes(i.type))) return true;
  return (it.insts || [it.inst]).some(i => groupOf(i) === key);
}
// One widget per matching service (what All would show). Media is arranged differently: the combined Upcoming widget, then Stats and Queue
// widgets for Sonarr and Radarr instead of their Overviews, so upcoming items are not repeated.
export function presetLayout(preset, instances) {
  const items = widgetItems(instances), extra = new Set(extraIds(instances)), has = id => items.some(i => i.id === id);
  const matches = it => (it.insts || [it.inst]).some(i => groupOf(i) === preset.key);
  let order = [], sizes = {};
  if (preset.key === 'media') {
    const arr = instances.filter(i => ARR.includes(i.type) && items.some(it => it.id === `${i.id}#stats`));
    const lead = [...(has('combined#upcoming') ? ['combined#upcoming'] : []), ...arr.map(i => `${i.id}#stats`)];
    order = [...lead, ...items.filter(it => matches(it) && !it.combined && !ARR.includes(it.inst.type) && !DL.includes(it.inst.type) && (it.link || !extra.has(it.id))).map(it => it.id)];
    for (const id of lead) sizes[id] = id === 'combined#upcoming' ? 'XL' : 'M';
  } else if (preset.key === 'downloads') {
    const one = types => items.filter(it => !it.combined && !it.link && types.includes(it.inst.type) && !extra.has(it.id)).map(it => it.id);
    order = [...(has('combined#search') ? ['combined#search'] : []), ...one(['seerr']), ...instances.filter(i => ARR.includes(i.type)).map(i => `${i.id}#queue`).filter(has), ...one(['nzbget', 'sabnzbd']), ...one(['prowlarr']), ...items.filter(it => it.link && groupOf(it.inst) === 'downloads').map(it => it.id)];
    if (order.includes('combined#search')) sizes['combined#search'] = 'XL';
  } else if (preset.key === 'updates') {
    const pick = type => items.filter(it => !it.combined && it.inst.type === type && it.view === UPDATE_VIEW[type]).map(it => it.id);
    order = [...(has(UPDATES_ID) ? [UPDATES_ID] : []), ...pick('dockhand'), ...pick('synology-dsm'), ...pick('unifi')];
    for (const id of order) sizes[id] = id === UPDATES_ID ? 'XL' : 'M';
  } else order = items.filter(it => it.view !== UPDATES && matches(it) && (it.combined || it.link || !extra.has(it.id))).map(it => it.id);
  return dashLayout({ order, hidden: [], sizes }, instances);
}
// A preset can only show a widget its services have switched on: Media and Acquire use Sonarr and Radarr's focused widgets, Updates uses the update lists.
export function withPresetViews(key, instances) {
  if (key === 'updates') return instances.map(i => UPDATE_TYPES.includes(i.type) && hasWidget(i) ? { ...i, views: [...new Set([...(i.views || []), UPDATES, UPDATE_VIEW[i.type]])] } : i);
  const need = key === 'media' ? ['combined', 'stats'] : key === 'downloads' ? ['queue'] : null;
  return need ? instances.map(i => (ARR.includes(i.type) && hasWidget(i)) ? { ...i, views: [...new Set([...(i.views || []), ...need])] } : i) : instances;
}
// One-off (0.70.0): the Updates dashboard used to show Dockhand's Containers widget; it now shows the Updates widget. Swaps the id in each Updates
// dashboard's layout (order, sizes, saved heights) so the widget keeps its place and size.
export function migrateDockhandUpdates(st) {
  if (st.settings.dockhandUpdatesView) return st;
  const ids = new Set(st.instances.filter(i => i.type === 'dockhand').map(i => i.id)), swap = id => (ids.has(String(id).split('#')[0]) && id.endsWith('#containers') ? id.replace(/#containers$/, '#updates') : id);
  const mapKeys = o => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [swap(k), v])) : o);
  st.dashboards = (st.dashboards || []).map(d => d.preset !== 'updates' || !d.layout ? d : { ...d, layout: { ...d.layout, order: (d.layout.order || []).map(swap), sizes: mapKeys(d.layout.sizes), heights: mapKeys(d.layout.heights) } });
  st.settings.dockhandUpdatesView = true; return st;
}
// A service added after a ready-made dashboard exists gets its default widget(s) at the end of each preset dashboard it belongs to. Nothing already there moves,
// resizes or comes back from hidden, and custom dashboards are never touched. `inst` must already be in st.instances. Never mutates its inputs.
export function addToPresets(st, inst) {
  const mine = (st.dashboards || []).filter(d => presetOf(d)), others = st.instances.filter(i => i.id !== inst.id);
  let instances = st.instances, views = [...(inst.views || [])];
  const dashboards = (st.dashboards || []).map(d => {
    const preset = presetOf(d); if (!preset) return d;
    const withNew = withPresetViews(preset.key, st.instances), me = withNew.find(i => i.id === inst.id);
    const full = presetLayout(preset, withNew), base = presetLayout(preset, withPresetViews(preset.key, others));
    const have = new Set([...(d.layout?.order || []), ...(d.layout?.hidden || [])]), fresh = full.order.filter(id => !base.order.includes(id) && !have.has(id));
    if (!fresh.length) return d;
    views = [...new Set([...views, ...(me?.views || [])])];
    const sizes = { ...(d.layout?.sizes || {}), ...Object.fromEntries(fresh.map(id => [id, full.sizes[id]]).filter(([, v]) => v)) };
    return { ...d, layout: dashLayout({ ...d.layout, order: [...(d.layout?.order || []), ...fresh], sizes }, withNew) };
  });
  if (mine.length) instances = st.instances.map(i => i.id === inst.id ? { ...i, views } : i);
  // With Settings -> Dashboards -> "Create dashboards as I add services" on, a ready-made dashboard the new service belongs to is made when it does not exist yet.
  if (st.settings?.autoDashboards) {
    let cur = { ...st, dashboards, instances };
    for (const preset of PRESETS) {
      if (cur.dashboards.some(d => d.preset === preset.key)) continue;
      const withNew = withPresetViews(preset.key, cur.instances), me = withNew.find(i => i.id === inst.id);
      const base = presetLayout(preset, withPresetViews(preset.key, others)), full = presetLayout(preset, withNew);
      if (!full.order.some(id => !base.order.includes(id))) continue;
      const r = setPreset(cur, preset.key, true); if (r.error) break;
      cur = { ...cur, dashboards: r.dashboards, instances: r.instances };
    }
    return { dashboards: cur.dashboards, instances: cur.instances };
  }
  return { dashboards, instances };
}
// Rebuild a ready-made dashboard's layout from its preset using the current services; never mutates its inputs.
export function resetPreset(st, dash) {
  const preset = presetOf(dash); if (!preset) return null;
  const instances = withPresetViews(preset.key, st.instances);
  return { instances, layout: presetLayout(preset, instances) };
}
// Returns { dashboards, instances, error? }; never mutates its inputs.
export function setPreset(st, key, on) {
  const preset = PRESETS.find(p => p.key === key);
  let dashboards = (st.dashboards || []).map(d => ({ ...d })), instances = st.instances;
  if (!preset) return { dashboards, instances };
  const cur = dashboards.find(d => d.preset === key);
  if (!on) { if (cur) cur.hidden = true; return { dashboards, instances }; }
  instances = withPresetViews(key, instances);
  if (cur) { delete cur.hidden; return { dashboards, instances }; }
  if (dashboards.length >= MAX_DASHBOARDS_ALL) return { dashboards, instances, error: `You can have up to ${MAX_DASHBOARDS_ALL} extra dashboards. Delete one first.` };
  dashboards.push({ id: presetId(key), name: preset.name, preset: key, layout: presetLayout(preset, instances) });
  return { dashboards, instances };
}
