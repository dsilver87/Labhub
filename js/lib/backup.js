import { sanitiseInstance, reconcile, DEFAULT_SETTINGS } from './store.js';
import { SERVICES } from './services.js';
import { dateISO } from './format.js';
export const backupFileName = (d = new Date()) => `labhub-backup-${dateISO(d)}.json`;
const enc = new TextEncoder(), dec = new TextDecoder();
const toB64 = u8 => btoa(String.fromCharCode(...u8));
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function keyFrom(pass, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encrypt(obj, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await keyFrom(pass, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(obj))));
  return { alg: 'PBKDF2-SHA256-210000/AES-GCM', salt: toB64(salt), iv: toB64(iv), data: toB64(ct) };
}
export async function decrypt(blob, pass) {
  const k = await keyFrom(pass, fromB64(blob.salt));
  try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(blob.iv) }, k, fromB64(blob.data)))); }
  catch { throw new Error('Wrong passphrase or damaged file'); }
}
export async function buildBackup(state, { includeKeys = false, passphrase = '' } = {}) {
  const secrets = {};
  const instances = state.instances.map(i => { const { key, user, pass, ...rest } = i; if (includeKeys) secrets[i.id] = { key, user, pass }; return rest; });
  const out = { app: 'homelab-dashboard', schema: 1, exported: new Date().toISOString(), settings: state.settings, layout: state.layout, dashboards: state.dashboards || [], popupOrder: state.popupOrder || [], instances };
  if (includeKeys) { if (!passphrase) throw new Error('A passphrase is required to include API keys'); out.secrets = await encrypt(secrets, passphrase); }
  return out;
}
export function validate(b) {
  if (!b || b.app !== 'homelab-dashboard' || !Array.isArray(b.instances)) throw new Error('This is not a Labhub backup');
  if (b.schema > 1) throw new Error('This backup is from a newer version');
  return true;
}
export async function applyBackup(state, b, { mode = 'merge', passphrase = '' } = {}) {
  validate(b);
  let secrets = {};
  if (b.secrets) { if (!passphrase) throw new Error('This backup includes API keys — enter its passphrase'); secrets = await decrypt(b.secrets, passphrase); }
  const incoming = b.instances.filter(i => i && (SERVICES[i.type])).map(i => sanitiseInstance({ ...i, ...(secrets[i.id] || {}) }));
  let instances;
  if (mode === 'replace') instances = incoming;
  else { instances = state.instances.map(i => incoming.find(n => n.id === i.id) || i); for (const n of incoming) if (!instances.some(i => i.id === n.id)) instances.push(n); }
  const settings = mode === 'replace' ? { ...DEFAULT_SETTINGS, ...(b.settings || {}) } : state.settings;
  const bd = Array.isArray(b.dashboards) ? b.dashboards : [];
  let dashboards = bd;
  if (mode !== 'replace') { dashboards = [...(state.dashboards || [])]; for (const d of bd) { const i = dashboards.findIndex(x => x?.id === d?.id); if (i >= 0) dashboards[i] = d; else dashboards.push(d); } }
  const r = reconcile({ settings, instances, layout: mode === 'replace' ? b.layout : state.layout, dashboards, popupOrder: mode === 'replace' ? b.popupOrder : state.popupOrder });
  return { settings, instances, layout: r.layout, dashboards: r.dashboards, popupOrder: r.popupOrder, added: incoming.length };
}
