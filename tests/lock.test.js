import { describe, it, expect, beforeEach } from 'vitest';
import { newLock, keyFor, seal, open, stripSecrets, collectSecrets, mergeSecrets } from '../js/lib/lock.js';
const mem = {};
globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const { loadState, saveState, enableLock, unlockWith, lockNow, disableLock, changeLock, resetLock, sanitiseInstance } = await import('../js/lib/store.js');
const raw = () => JSON.parse(mem['hd:state'] || 'null');
const inst = () => [sanitiseInstance({ id: 'a1', type: 'sonarr', name: 'Sonarr', url: 'http://10.0.0.5:8989', key: 'SECRET-KEY' }), sanitiseInstance({ id: 'g1', type: 'grimmory', name: 'Grimmory', url: 'http://10.0.0.5:6060', user: 'daniel', pass: 'SECRET-PASS' })];
const seed = async () => { for (const k of Object.keys(mem)) delete mem[k]; await lockNow(); const st = await loadState(); st.instances = inst(); await saveState(st); return loadState(); };

describe('lock crypto', () => {
  it('seals and opens, and a wrong key fails', async () => {
    const { lock, key } = await newLock('pw', 1000);
    const blob = await seal(key, { a: 1 });
    expect(await open(key, blob)).toEqual({ a: 1 });
    expect(await keyFor('pw', lock)).toBe(key);
    expect(await keyFor('nope', lock)).toBe(null);
    const other = (await newLock('x', 1000)).key; await expect(open(other, blob)).rejects.toThrow();
  });
  it('splits and rejoins credentials', () => {
    const list = inst(), s = collectSecrets(list), bare = stripSecrets(list);
    expect(bare.every(i => !('key' in i) && !('pass' in i) && !('user' in i))).toBe(true);
    expect(mergeSecrets(bare, s).map(i => [i.key, i.user, i.pass])).toEqual(list.map(i => [i.key, i.user, i.pass]));
    expect(mergeSecrets(bare, {}).every(i => i.key === '' && i.pass === '')).toBe(true);
  });
});
describe('lock in storage', () => {
  beforeEach(seed);
  it('stores no credential in plain text once enabled', async () => {
    const st = await loadState(); expect(st.lock).toBe(null);
    expect(JSON.stringify(raw())).toContain('SECRET-KEY');
    await enableLock(st, 'correct horse');
    const text = JSON.stringify(raw());
    expect(text).not.toContain('SECRET-KEY'); expect(text).not.toContain('SECRET-PASS'); expect(text).not.toContain('daniel');
    const back = await loadState(); expect(back.locked).toBe(false); expect(back.instances.map(i => i.key || i.pass)).toEqual(['SECRET-KEY', 'SECRET-PASS']);
  }, 30000);
  it('locks, keeps the stored credentials when saved while locked, and unlocks only with the passphrase', async () => {
    await enableLock(await loadState(), 'pw1');
    await lockNow();
    const locked = await loadState(); expect(locked.locked).toBe(true); expect(locked.instances.map(i => i.id)).toEqual(['a1', 'g1']); expect(locked.instances.every(i => !i.key && !i.pass)).toBe(true);
    locked.settings.theme = 'dark'; await saveState(locked); // must not wipe the credentials
    expect(await unlockWith('wrong')).toBe(false); expect((await loadState()).locked).toBe(true);
    expect(await unlockWith('pw1')).toBe(true);
    const ok = await loadState(); expect(ok.locked).toBe(false); expect(ok.settings.theme).toBe('dark'); expect(ok.instances[0].key).toBe('SECRET-KEY'); expect(ok.instances[1].pass).toBe('SECRET-PASS');
  }, 30000);
  it('saves new credentials encrypted while unlocked', async () => {
    const st = await loadState(); await enableLock(st, 'pw'); const u = await loadState(); u.instances[0].key = 'NEW-KEY'; await saveState(u);
    expect(JSON.stringify(raw())).not.toContain('NEW-KEY'); expect((await loadState()).instances[0].key).toBe('NEW-KEY');
  }, 30000);
  it('turns off with the passphrase and changes it', async () => {
    const st = await loadState(); await enableLock(st, 'old');
    await expect(changeLock(st, 'bad', 'new')).rejects.toThrow('Wrong passphrase');
    await changeLock(st, 'old', 'new'); await lockNow(); expect(await unlockWith('old')).toBe(false); expect(await unlockWith('new')).toBe(true);
    const u = await loadState(); await expect(disableLock(u, 'old')).rejects.toThrow(); await disableLock(u, 'new');
    expect(raw().lock).toBeUndefined(); expect(JSON.stringify(raw())).toContain('SECRET-PASS'); expect((await loadState()).locked).toBe(false);
  }, 60000);
  it('reset keeps services and drops the credentials', async () => {
    await enableLock(await loadState(), 'forgotten'); await lockNow(); await resetLock();
    const st = await loadState(); expect(st.lock).toBe(null); expect(st.locked).toBe(false); expect(st.instances.map(i => i.id)).toEqual(['a1', 'g1']);
    expect(st.instances.every(i => !i.key && !i.pass && !i.user)).toBe(true); expect(JSON.stringify(raw())).not.toContain('SECRET');
  }, 30000);
});
