// Optional passphrase lock for service credentials (API keys, usernames, passwords).
// The passphrase is never stored. A key derived from it encrypts the credentials in extension storage; after you unlock, that key lives in
// session storage (memory only, cleared when the browser closes) so every Labhub page and the toolbar badge check can read the credentials.
const enc = new TextEncoder(), dec = new TextDecoder();
export const KDF_ITER = 600000;
const toB64 = u8 => btoa(String.fromCharCode(...u8));
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function derive(pass, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(String(pass)), 'PBKDF2', false, ['deriveBits']);
  return toB64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, 256)));
}
const aes = (keyB64, use) => crypto.subtle.importKey('raw', fromB64(keyB64), 'AES-GCM', false, [use]);
export async function seal(keyB64, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv: toB64(iv), data: toB64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(keyB64, 'encrypt'), enc.encode(JSON.stringify(obj))))) };
}
export async function open(keyB64, blob) {
  try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(blob.iv) }, await aes(keyB64, 'decrypt'), fromB64(blob.data)))); }
  catch { throw new Error('Cannot decrypt'); }
}
// A new lock: the stored parameters (salt, iteration count, a check value) and the derived key.
export async function newLock(pass, iter = KDF_ITER) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), key = await derive(pass, salt, iter);
  return { lock: { v: 1, iter, salt: toB64(salt), check: await seal(key, 'labhub') }, key };
}
// The key for a passphrase, or null when the passphrase is wrong.
export async function keyFor(pass, lock) {
  if (!lock?.salt || !lock.check) return null;
  const key = await derive(pass, fromB64(lock.salt), Math.min(5000000, Math.max(1, Number(lock.iter) || KDF_ITER)));
  try { return (await open(key, lock.check)) === 'labhub' ? key : null; } catch { return null; }
}
export const SECRET_FIELDS = ['key', 'user', 'pass'];
export const stripSecrets = instances => instances.map(i => { const o = { ...i }; for (const f of SECRET_FIELDS) delete o[f]; return o; });
export const collectSecrets = instances => Object.fromEntries(instances.map(i => [i.id, Object.fromEntries(SECRET_FIELDS.map(f => [f, i[f] || '']))]));
export const mergeSecrets = (instances, secrets) => instances.map(i => ({ ...i, ...Object.fromEntries(SECRET_FIELDS.map(f => [f, secrets?.[i.id]?.[f] || ''])) }));
