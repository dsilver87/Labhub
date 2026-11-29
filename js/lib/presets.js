// Ready-made dashboards that can be switched on in Settings. A preset is an ordinary dashboard with a `preset` key; Hide only flags it hidden so its layout is kept.
import { widgetItems, extraIds, dashLayout } from './views.js';
import { hasWidget } from './services.js';
export const MAX_DASHBOARDS_ALL = 12;
export const PRESETS = [
  { key: 'media', name: 'Media', icon: 'film', blurb: 'One combined Upcoming widget, Sonarr and Radarr stats and queues, requests, streams and downloads.',
    types: ['sonarr', 'radarr', 'seerr', 'plex', 'jellyfin', 'immich', 'tautulli', 'nzbget', 'sabnzbd', 'prowlarr', 'bazarr', 'audiobookshelf', 'kavita', 'grimmory'] },
  { key: 'infra', name: 'Infrastructure', icon: 'server', blurb: 'Proxmox, Synology, Unraid, UniFi, Uptime Kuma, Tailscale, Nginx Proxy Manager, Dockhand, Home Assistant and Pi-hole.',
    types: ['proxmox', 'synology-dsm', 'unifi', 'unraid', 'uptime-kuma', 'tailscale', 'nginx-proxy-manager', 'dockhand', 'home-assistant', 'pi-hole'] },
  { key: 'other', name: 'Other', icon: 'grid', blurb: 'Custom links and anything not covered by Media or Infrastructure, as link tiles.', types: [] }];
// Sidebar grouping. Known service types are placed by the preset type lists; only custom links (and any unrecognised type) carry their own `group`.
export const GROUPS = [{ key: 'media', name: 'Media' }, { key: 'infra', name: 'Infrastructure' }, { key: 'other', name: 'Other' }];
export const autoGroup = type => PRESETS.find(p => p.types.includes(type))?.key || null;
export const groupOf = inst => autoGroup(inst.type) || (GROUPS.some(g => g.key === inst.group) ? inst.group : 'other');
export function groupServices(instances) {
  return GROUPS.map(g => ({ ...g, items: instances.filter(i => groupOf(i) === g.key) })).filter(g => g.items.length);
}
export const PRESET_KEYS = PRESETS.map(p => p.key);
export const presetOf = d => PRESETS.find(p => p.key === d?.preset) || null;
export const presetId = key => 'preset-' + key;
export const isPresetShown = (dashboards, key) => (dashboards || []).some(d => d.preset === key && !d.hidden);
const ARR = ['sonarr', 'radarr'];
// One widget per matching service (what All would show). Media is arranged differently: the combined Upcoming widget, then Stats and Queue
// widgets for Sonarr and Radarr instead of their Overviews, so upcoming items are not repeated.
export function presetLayout(preset, instances) {
  const items = widgetItems(instances), extra = new Set(extraIds(instances)), has = id => items.some(i => i.id === id);
  const matches = it => (it.insts || [it.inst]).some(i => groupOf(i) === preset.key);
  let order = [], sizes = {};
  if (preset.key === 'media') {
    const arr = instances.filter(i => ARR.includes(i.type) && items.some(it => it.id === `${i.id}#stats`));
    const lead = [...(has('combined#upcoming') ? ['combined#upcoming'] : []), ...arr.map(i => `${i.id}#stats`), ...arr.map(i => `${i.id}#queue`).filter(has)];
    order = [...lead, ...items.filter(it => matches(it) && !it.combined && !ARR.includes(it.inst.type) && (it.link || !extra.has(it.id))).map(it => it.id)];
    for (const id of lead) sizes[id] = id === 'combined#upcoming' ? 'L' : 'M';
  } else order = items.filter(it => matches(it) && (it.combined || it.link || !extra.has(it.id))).map(it => it.id);
  return dashLayout({ order, hidden: [], sizes }, instances);
}
// Returns { dashboards, instances, error? }; never mutates its inputs.
export function setPreset(st, key, on) {
  const preset = PRESETS.find(p => p.key === key);
  let dashboards = (st.dashboards || []).map(d => ({ ...d })), instances = st.instances;
  if (!preset) return { dashboards, instances };
  const cur = dashboards.find(d => d.preset === key);
  if (!on) { if (cur) cur.hidden = true; return { dashboards, instances }; }
  if (key === 'media') instances = instances.map(i => (ARR.includes(i.type) && hasWidget(i)) ? { ...i, views: [...new Set([...(i.views || []), 'combined', 'stats', 'queue'])] } : i);
  if (cur) { delete cur.hidden; return { dashboards, instances }; }
  if (dashboards.length >= MAX_DASHBOARDS_ALL) return { dashboards, instances, error: `You can have up to ${MAX_DASHBOARDS_ALL} extra dashboards. Delete one first.` };
  dashboards.push({ id: presetId(key), name: preset.name, preset: key, layout: presetLayout(preset, instances) });
  return { dashboards, instances };
}
