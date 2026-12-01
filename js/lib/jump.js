// Items for the Ctrl K jump box. Pure so it can be tested: each item has a target, either { hash } (in-app) or { url } (a service's own page).
import { label, openUrl } from './services.js';
import { dashboardList } from './views.js';
const host = u => { try { return new URL(u).host; } catch { return u; } };
export function jumpItems(state, instances) {
  const out = [];
  for (const d of dashboardList(state, instances)) out.push({ sec: 'Dashboard', name: d.name, desc: `${d.count} widget${d.count === 1 ? '' : 's'}`, target: { hash: '#/d/' + d.id } });
  if (instances.some(i => ['sonarr', 'radarr', 'seerr', 'prowlarr'].includes(i.type))) out.push({ sec: 'Action', name: 'Search and add a title', desc: 'Sonarr, Radarr, Seerr or Prowlarr indexers', target: { action: 'search' } });
  for (const i of instances) { const u = openUrl(i); out.push({ sec: 'Service', name: label(i), desc: u ? host(u) : 'No URL set', target: u ? { url: u } : { hash: '#/settings/' + i.id } }); }
  for (const [name, hash] of [['General settings', '#/settings'], ['Security and backup', '#/security'], ['Diagnostics', '#/diagnostics'], ['User guide', '#/guide'], ["What's new", '#/whats-new'], ['About', '#/about']]) out.push({ sec: 'Page', name, desc: '', target: { hash } });
  for (const i of instances) if ((state.instances || []).some(x => x.id === i.id)) out.push({ sec: 'Settings', name: `${label(i)} settings`, desc: '', target: { hash: '#/settings/' + i.id } });
  return out;
}
// Every typed word must appear in the section or name, in any order.
export function filterJump(items, q) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return words.length ? items.filter(it => { const t = (it.sec + ' ' + it.name).toLowerCase(); return words.every(w => t.includes(w)); }) : items;
}
