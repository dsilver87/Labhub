export const pad = n => String(n).padStart(2, '0');
export function dateISO(d = new Date()) { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
// Like bytes() but always two decimals above bytes, for sizes where the exact figure matters (free space on a volume).
export function bytes2(n) {
  if (!Number.isFinite(n)) return '–';
  const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i === 0 ? Math.round(n) : n.toFixed(2)) + ' ' + u[i];
}
// A live rate given in Mbps, with its unit: Kbps under 1 Mbps (like the UniFi portal), one decimal to 10, then whole Mbps.
export function mbpsText(n) {
  if (n === null || n === undefined || !Number.isFinite(+n)) return '–';
  const v = +n;
  return v < 1 ? Math.round(v * 1000) + ' Kbps' : v < 10 ? v.toFixed(1) + ' Mbps' : Math.round(v) + ' Mbps';
}
export function bytes(n) {
  if (!Number.isFinite(n)) return '–';
  const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)) + ' ' + u[i];
}
export const rate = n => bytes(n) + '/s';
export function eta(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '–';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}
export function relDay(iso, now = new Date()) {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d)) return '';
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = Math.round((b - a) / 864e5);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return d.toLocaleDateString(undefined, { weekday: 'short' });
  return dateISO(d);
}
export function ago(ts, now = Date.now()) {
  if (!ts) return 'never';
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return s + 's ago';
  if (s < 3600) return Math.round(s / 60) + 'm ago';
  if (s < 86400) return Math.round(s / 3600) + 'h ago';
  return Math.round(s / 86400) + 'd ago';
}
export const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
export const b64 = s => btoa(unescape(encodeURIComponent(s)));
