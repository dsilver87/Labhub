// A widget "view" is a focused slice of one service's data. Every view of a service shares one fetch.
// Item ids: "<instanceId>" for the Overview, "<instanceId>#<viewKey>" for other views.
import { hasWidget } from './services.js';
import { normalise, normaliseDash, visible } from './layout.js';
const stats = { key: 'stats', label: 'Stats', size: 'S', pick: d => ({ stats: d.stats, foot: d.foot, health: d.health }) };
const main = (key, label, controls = false) => ({ key, label, pick: d => ({ rows: d.rows, listTitle: label, controls: controls ? d.controls : undefined }) });
const extra0 = (key, label, controls = false) => ({ key, label, pick: d => ({ rows: d.extra?.[0]?.rows || [], listTitle: label, controls: controls ? d.controls : undefined }) });
// Synology: one Updates widget with an OS section and an Apps section. A section is left out when its check is off or unreadable.
export const synoUpdates = u => {
  const extra = [];
  // Only what needs action: a section with nothing pending is left out, and the widget says so in one line instead.
  if (u?.os?.available) extra.push({ title: 'OS', rows: [{ id: 'dsm-update', title: 'DSM update available', sub: u.os.version, right: 'update', pill: 'warn' }] });
  if (u?.apps?.length) extra.push({ title: 'Apps', rows: u.apps.map(p => ({ id: 'pkg-' + p.id, title: p.name, sub: `${p.from} → ${p.to}`, right: 'update', pill: 'warn' })) });
  return extra;
};
const updatesView = { key: 'updates', label: 'Updates', size: 'M', pick: d => { const u = d.updates, extra = synoUpdates(u), checked = !!(u?.os || u?.apps); return { extra, foot: extra.length ? '' : !checked ? 'Updates are turned off for this service, or the account cannot read them.' : u.os && u.apps ? 'DSM and all packages are up to date.' : u.os ? 'DSM is up to date.' : 'All packages are up to date.' }; } };
const COMBINED = 'combined', COMBINED_ID = 'combined#upcoming', COMBINED_TITLE = 'Upcoming · Sonarr + Radarr';
export const SEARCH = 'search', SEARCH_ID = 'combined#search', SEARCH_TITLE = 'Search and add';
export const UPDATES = 'appupdates', UPDATES_ID = 'combined#appupdates', UPDATES_TITLE = 'Updates';
export const UPDATE_TYPES = ['dockhand', 'synology-dsm', 'unifi'];
const updatesAll = { key: UPDATES, label: 'Updates (Dockhand, Synology, UniFi)', size: 'M', pick: d => ({ rows: d.appUpdates || [] }) };
const searchView = { key: SEARCH, label: SEARCH_TITLE, size: 'M', pick: () => ({}) };
const arr = [main('upcoming', 'Upcoming'), extra0('queue', 'Queue'), stats, { key: COMBINED, label: 'Upcoming (Sonarr + Radarr)', size: 'XL', pick: d => ({ rows: d.rows }) }, searchView];
const dl = [main('queue', 'Queue', true), stats];
export const VIEWS = {
  sonarr: arr, radarr: arr, nzbget: dl, sabnzbd: dl,
  seerr: [main('requests', 'Requests'), stats, searchView],
  plex: [main('streams', 'Streams'), stats], jellyfin: [main('streams', 'Streams'), extra0('latest', 'Recently added'), stats], tautulli: [main('streams', 'Streams'), stats],
  dockhand: [main('environments', 'Environments'),
    // Containers: the full list with Restart / Stop. Updates are handled in the Updates view, so they are not offered here.
    { key: 'containers', label: 'Containers', pick: d => ({ rows: (d.extra?.[0]?.rows || []).map(r => r.actions ? { ...r, actions: r.actions.filter(a => a.key !== 'update') } : r), listTitle: 'Containers', filter: 'containers' }) },
    // Updates: only containers with a newer image, each with Update, plus Check for updates and Update all. No Restart or Stop.
    { key: 'updates', label: 'Updates', size: 'M', pick: d => { const rows = (d.extra?.[0]?.rows || []).filter(r => r.badge === 'update').map(r => ({ ...r, badge: undefined, right: '', pill: undefined, actions: r.actions?.filter(a => a.key === 'update') })); return { rows, listTitle: 'Updates', controls: d.controls, foot: rows.length ? '' : 'All containers are up to date.' }; } },
    stats, updatesAll],
  proxmox: [main('nodes', 'Nodes'), stats], 'synology-dsm': [main('volumes', 'Volumes'), stats, updatesView, updatesAll],
  audiobookshelf: [main('list', 'Continue listening'), stats], kavita: [main('list', 'Recently added'), stats], grimmory: [main('list', 'Recently added'), { key: 'series', label: 'Series', pick: d => ({ rows: d.extra?.[0]?.rows || [], listTitle: 'Series', filter: 'series' }) }, stats],
  prowlarr: [main('health', 'Health'), stats, searchView], 'home-assistant': [main('entities', 'Entities'), stats],
  unraid: [main('disks', 'Disks'), stats], 'uptime-kuma': [main('monitors', 'Monitors'), stats], tailscale: [main('devices', 'Devices'), stats], immich: [main('libraries', 'Libraries'), stats],
  'nginx-proxy-manager': [{ key: 'hosts', label: 'Proxy hosts', pick: d => ({ rows: d.rows, listTitle: 'Proxy hosts', filter: 'hosts' }) }, extra0('certificates', 'Certificates'), stats],
  unifi: [main('devices', 'Devices'), { key: 'firmware', label: 'Firmware', size: 'M', pick: d => { const rows = d.firmwareRows || [], ok = d.firmwareOk || 0; return { rows, listTitle: rows.length ? 'Firmware' : '', foot: !rows.length ? 'All devices are up to date.' : ok ? `${ok} other device${ok === 1 ? '' : 's'} up to date` : '' }; } }, { key: 'clients', label: 'Clients', pick: d => ({ stats: d.clientStats, rows: d.extra?.[0]?.rows || [], listTitle: 'Clients' }) },
    { key: 'internet', label: 'Internet', size: 'S', pick: d => ({ stats: d.internet?.stats, foot: d.internet?.foot, health: d.internet?.health }) },
    // Network takes over the Stats slot, so an existing UniFi Stats widget becomes it in place.
    { key: 'stats', label: 'Network', size: 'S', pick: d => ({ stats: d.network?.stats || d.stats, foot: d.network?.foot ?? d.foot, health: d.health }) }, updatesAll],
  'pi-hole': [{ ...stats, pick: d => ({ stats: d.stats, foot: d.foot, controls: d.controls }) }]
};
export const viewsFor = type => VIEWS[type] || [];
export const viewKeys = type => viewsFor(type).map(v => v.key);
export const findView = (type, key) => viewsFor(type).find(v => v.key === key);
export const itemId = (inst, view) => (view ? `${inst.id}#${view}` : inst.id);
export const parseItem = id => { const [inst, view] = String(id).split('#'); return { inst, view: view || null }; };
// All dashboard items for the given instances, in a stable order.
export function widgetItems(instances) {
  const out = [], groups = { [COMBINED]: { id: COMBINED_ID, sources: [], at: -1 }, [SEARCH]: { id: SEARCH_ID, sources: [], at: -1 }, [UPDATES]: { id: UPDATES_ID, sources: [], at: -1 } };
  for (const inst of instances) {
    if (!hasWidget(inst)) { out.push({ id: inst.id, inst, view: 'link', link: true }); continue; } // link-only services get a small link tile
    if (inst.widget) out.push({ id: itemId(inst), inst, view: null });
    for (const k of viewKeys(inst.type)) { // every widget a service offers is available; Add widget places it
      if (!findView(inst.type, k)) continue;
      const g = groups[k];
      if (g) { if (!g.sources.length) g.at = out.length; g.sources.push(inst); } else out.push({ id: itemId(inst, k), inst, view: k });
    }
  }
  // Merged widgets (Upcoming across Sonarr/Radarr, and one Search and add) sit where their first source is; later positions first so indexes hold.
  for (const [view, g] of Object.entries(groups).filter(([, g]) => g.sources.length).sort((a, b) => b[1].at - a[1].at)) out.splice(g.at, 0, { id: g.id, inst: g.sources[0], insts: g.sources, view, combined: true });
  return out;
}
export const layoutIds = instances => widgetItems(instances).map(i => i.id);
export const defaultSizes = instances => Object.fromEntries(widgetItems(instances).filter(i => i.link || (i.view && findView(i.inst.type, i.view)?.size)).map(i => [i.id, i.link ? 'S' : findView(i.inst.type, i.view).size]));
// Every widget a service offers can be added from a dashboard, so any service with widgets needs its data loaded, whatever the old Overview flag says.
export const needsData = inst => hasWidget(inst);
// The data a given view shows. Overview (null) is everything.
export function viewData(inst, view, d) {
  if (!view || !d) return d;
  const v = findView(inst.type, view);
  return v ? { badge: d.badge, ...v.pick(d) } : d;
}
export function itemTitle(inst, view, name) { if (view === COMBINED) return COMBINED_TITLE; if (view === SEARCH) return SEARCH_TITLE; if (view === UPDATES) return UPDATES_TITLE; const v = view && findView(inst.type, view); return v ? `${name} · ${v.label}` : name; }
// Each service's first widget (Overview, or its first focused one) lands on All automatically; the rest wait in the tray.
export const extraIds = instances => { const seen = new Set(), out = []; for (const it of widgetItems(instances)) { if (it.combined || it.link || seen.has(it.inst.id)) out.push(it.id); else seen.add(it.inst.id); } return out; };
export const allLayout = (layout, instances) => normalise(layout, layoutIds(instances), defaultSizes(instances), extraIds(instances));
export const dashLayout = (layout, instances) => normaliseDash(layout, layoutIds(instances), defaultSizes(instances));
// Dashboard tabs with their widget counts, All first. Used by the popup and anywhere a dashboard list is needed.
// All can be hidden, but never while it would leave no dashboard to open.
export const allShown = st => !(st.settings?.hideAll && (st.dashboards || []).some(d => !d.hidden));
export const fallbackDash = st => (allShown(st) ? 'all' : (st.dashboards || []).find(d => !d.hidden).id);
// Which dashboard to start on: the chosen one, or the first available if it was hidden or deleted. null means keep the last one used.
export function startDash(st) {
  const o = st.settings?.openOn; if (!o || o === 'last') return null;
  return (o === 'all' && allShown(st)) || (st.dashboards || []).some(d => d.id === o && !d.hidden) ? o : fallbackDash(st);
}
export const dashboardList = (st, instances) => [...(allShown(st) ? [{ id: 'all', name: 'All', count: visible(allLayout(st.layout, instances)).length }] : []),
  ...(st.dashboards || []).filter(d => !d.hidden).map(d => ({ id: d.id, name: d.name, preset: d.preset, count: dashLayout(d.layout, instances).order.length }))];
