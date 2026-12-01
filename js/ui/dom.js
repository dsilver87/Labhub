import { iconSrc } from '../lib/icons.js';
import { SERVICES, monogram } from '../lib/services.js';
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value') el.value = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return el;
}
// Two-segment switch (Show | Hide). The active segment is cyan; onChange gets true/false.
export function toggle(value, onChange, labels = ['Show', 'Hide'], aria = '') {
  const wrap = h('span', { class: 'seg', role: 'group', 'aria-label': aria });
  const draw = v => wrap.replaceChildren(...[[true, labels[0]], [false, labels[1]]].map(([val, t]) => h('button', { type: 'button', class: v === val ? 'on' : null, 'aria-pressed': v === val, onclick: () => { if (v !== val) { onChange(val); draw(val); } } }, t)));
  draw(!!value); return wrap;
}
export const clear = el => { while (el.firstChild) el.firstChild.remove(); return el; };
export function icon(inst, style = 'logo', size = 20) {
  const svc = SERVICES[inst.type] || SERVICES.custom;
  const cyan = style.endsWith('cyan');
  const src = iconSrc(inst.icon) || (svc.icon ? 'services/' + svc.icon : null);
  if (style.startsWith('logo') && src)
    return h('img', { class: 'logo' + (cyan ? ' cyan' : '') + (svc.ink && !inst.icon ? ' ink' : ''), src, width: size, height: size, alt: '' });
  // A custom link with no name yet (the type picker) gets a link symbol; named ones keep their initials so they stay distinguishable.
  if (inst.type === 'custom' && !inst.name && !inst.icon) return h('span', { class: 'mono-logo', style: { width: size + 'px', height: size + 'px', background: cyan ? 'var(--accent)' : svc.color, color: cyan ? 'var(--on-accent)' : '#14171c' } }, svg('link', Math.round(size * 0.7)));
  return h('span', { class: 'mono-logo', style: { width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.45) + 'px', background: cyan ? 'var(--accent)' : svc.color, color: cyan ? 'var(--on-accent)' : '#14171c' } }, monogram(inst));
}
const svgs = {
  grip: '<circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  searchadd: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 8v5M8 10.5h5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  updates: '<circle cx="12" cy="12" r="9"/><path d="M12 16V8M8.5 11.5L12 8l3.5 3.5"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  server: '<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/>',
  refresh: '<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2"/><path d="M12 17.2h.01"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  search: '<path d="M11 4a7 7 0 100 14 7 7 0 000-14z M20 20l-4-4"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  eyeoff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
  menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>'
};
export function svg(name, size = 14) {
  const fill = name === 'grip', NS = 'http://www.w3.org/2000/svg';
  const doc = new DOMParser().parseFromString(`<svg xmlns="${NS}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="${fill ? 'currentColor' : 'none'}"${fill ? '' : ' stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${svgs[name]}</svg>`, 'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}
const posterCache = new Map();
export async function posterURL(inst, p) {
  const full = inst.url.replace(/\/+$/, '') + p.path;
  if (posterCache.has(full)) return posterCache.get(full);
  const job = (async () => {
    try { return await fetched(); } catch (e) {
      // Seerr's own image proxy is not always reachable (image caching off, a reverse proxy, a newer path rule). The poster is a public TMDB image, so fall back to TMDB directly.
      const m = /^\/imageproxy\/tmdb(\/.+)$/.exec(p.path); if (m) return 'https://image.tmdb.org' + m[1]; throw e;
    }
  })();
  async function fetched() {
    const cache = typeof caches !== 'undefined' ? await caches.open('hd-posters') : null;
    let r = cache && await cache.match(full);
    if (!r) {
      r = await fetch(full, { headers: p.auth ? { Authorization: p.auth } : { 'X-Api-Key': inst.key }, credentials: 'omit' });
      if (!r.ok) throw new Error('poster ' + r.status);
      if (cache) await cache.put(full, r.clone());
    }
    return URL.createObjectURL(await r.blob());
  }
  posterCache.set(full, job); job.catch(() => posterCache.delete(full));
  return job;
}
