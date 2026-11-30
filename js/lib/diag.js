// Diagnostics: run each service's loader once and record what came back, as key names and types only (never values), so a report can be shared safely.
export const shapeOf = (v, depth = 0) => {
  if (Array.isArray(v)) return { array: v.length, ...(v.length && depth < 3 ? { item: shapeOf(v[0], depth + 1) } : {}) };
  if (v && typeof v === 'object') {
    const keys = Object.keys(v).slice(0, 40);
    return Object.fromEntries(keys.map(k => [k, depth < 2 && v[k] && typeof v[k] === 'object' ? shapeOf(v[k], depth + 1) : (v[k] === null ? 'null' : typeof v[k])]));
  }
  return v === null ? 'null' : typeof v;
};
// Path only: no host, no query, and entity-style ids masked.
export const cleanPath = url => { try { const p = new URL(url).pathname; return p.replace(/(\/states\/)[^/]+/, '$1:id'); } catch { return String(url).split('?')[0].replace(/^https?:\/\/[^/]+/, ''); } };
export const HINTS = {
  network: "Couldn't connect. Check the address and port, that you granted access to it, and the certificate (open it in a tab once and accept it).",
  timeout: 'No answer in 8 seconds. The host may be asleep, firewalled or the port wrong.',
  auth: 'The server refused the key, token or login. Re-copy it and check it has the needed permission.',
  http: 'The server answered with an error. A 404 usually means a wrong path, port or an unsupported version.',
  config: 'Add the service address in its settings.'
};
const p2 = n => String(n).padStart(2, '0');
// Local date and time with the zone name, e.g. "2026-11-29 22:58 AEST"; clock = time of day only.
export function stamp(ms) {
  const d = new Date(ms);
  let tz = ''; try { tz = new Intl.DateTimeFormat('en', { timeZoneName: 'short' }).formatToParts(d).find(x => x.type === 'timeZoneName')?.value || ''; } catch {}
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}${tz ? ' ' + tz : ''}`;
}
export const clock = ms => { const d = new Date(ms); return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; };
export function checksFor(inst, out) {
  const c = [], add = (label, ok, note) => c.push({ label, ok, note });
  if (!out) return [{ label: 'Returned data', ok: false, note: 'Nothing came back' }];
  add('Badge is a number', out.badge === undefined || typeof out.badge === 'number');
  if (out.stats) add('Has stats', out.stats.length > 0, `${out.stats.length} stat(s)`);
  const sets = [['rows', out.rows], ...(out.extra || []).map(x => [x.title || 'extra', x.rows])];
  for (const [name, rows] of sets) if (Array.isArray(rows) && rows.length) add(`${name}: rows have id and title`, rows.every(r => r.id != null && r.title), `${rows.length} row(s)`);
  if (['sonarr', 'radarr'].includes(inst.type) && out.upcoming?.length) add('Upcoming rows have dates', out.upcoming.every(r => !!r.when), `${out.upcoming.length} item(s)`);
  if (inst.type === 'unifi') { add('Internet status readable', out.internet?.stats?.[0]?.v !== '–'); add('Speed test result present', !!out.internet?.speed, out.internet?.speed ? undefined : 'none found'); if (out.internet?.src) add('Speed test sources', true, out.internet.src); }
  return c;
}
// loader(inst) and setTap(fn|null) are injected so this is testable without a network.
export async function runDiag(inst, { loader, setTap, now = () => Date.now() }) {
  const calls = []; setTap?.(c => { if (c.update) { const p = [...calls].reverse().find(x => x.path === c.path && x.shape === null); if (p) { p.shape = c.shape; return; } } calls.push(c); });
  const t0 = now(), at = t0; let out = null, err = null;
  try { out = await loader(inst); } catch (e) { err = e; } finally { setTap?.(null); }
  return { id: inst.id, type: inst.type, at, ms: now() - t0, ok: !err, kind: err?.kind, status: err?.status, error: err ? err.message : null, hint: err ? (HINTS[err.kind] || null) : null,
    calls, health: out?.health === undefined ? undefined : out.health, checks: err ? [] : checksFor(inst, out), summary: out ? { badge: out.badge, stats: out.stats?.length || 0, rows: out.rows?.length || 0, extra: (out.extra || []).map(x => x.rows?.length || 0) } : null };
}
// A redacted text report: service types and numbers, never names, addresses or keys.
export function buildReport(results, { version = '', browser = '', now = Date.now() } = {}) {
  const lines = [`Labhub diagnostics · v${version}${browser ? ' · ' + browser : ''}`, `report made ${stamp(now)}`, ''];
  const seen = {};
  for (const r of results) {
    seen[r.type] = (seen[r.type] || 0) + 1;
    lines.push(`## ${r.type} #${seen[r.type]}: ${r.ok ? 'OK' : 'FAILED'} in ${r.ms} ms${r.at ? ' · checked ' + stamp(r.at) : ''}`);
    if (!r.ok) lines.push(`error: ${r.kind || 'unknown'}${r.status ? ' ' + r.status : ''} · ${r.error}`);
    for (const c of r.checks || []) lines.push(`${c.ok ? '✓' : '✗'} ${c.label}${c.note ? ' (' + c.note + ')' : ''}`);
    if (Array.isArray(r.health)) lines.push(r.health.length ? `health: ${r.health.map(x => `${x.type} ${x.source || 'unknown'}`).join(', ')}` : 'health: no issues'); else if (r.health === null) lines.push('health: could not be read');
    if (r.summary) lines.push(`result: badge ${r.summary.badge ?? '-'}, ${r.summary.stats} stats, ${r.summary.rows} rows, extra [${r.summary.extra.join(', ')}]`);
    for (const c of r.calls || []) lines.push(`call ${c.status} ${c.path}  ${JSON.stringify(c.shape)}`);
    lines.push('');
  }
  return lines.join('\n');
}
// Dashboards refresh a widget when you return to the tab if its data is older than its interval.
export const isStale = (entry, inst, now = Date.now()) => !entry?.ts || now - entry.ts >= (inst.refresh || 60) * 1000;
