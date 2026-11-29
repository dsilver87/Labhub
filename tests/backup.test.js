import { describe, it, expect } from 'vitest';
import { buildBackup, applyBackup, encrypt, decrypt, backupFileName, validate } from '../js/lib/backup.js';
import { newInstance, DEFAULT_SETTINGS } from '../js/lib/store.js';
const mk = () => { const a = newInstance('sonarr', { id: 'a', name: 'S1', url: 'http://s:8989', key: 'KEY1' }); const b = newInstance('dockhand', { id: 'b', url: 'http://d:3000' }); return { settings: { ...DEFAULT_SETTINGS }, instances: [a, b], layout: { order: ['a'], hidden: [], sizes: { a: 'L' } } }; };
describe('backup', () => {
  it('file name', () => expect(backupFileName(new Date(2026, 10, 28))).toBe('labhub-backup-2026-11-28.json'));
  it('omits keys by default', async () => { const b = await buildBackup(mk()); expect(JSON.stringify(b)).not.toContain('KEY1'); expect(b.secrets).toBeUndefined(); });
  it('requires a passphrase for keys', async () => { await expect(buildBackup(mk(), { includeKeys: true })).rejects.toThrow(/passphrase/); });
  it('encrypts keys and restores them', async () => {
    const b = await buildBackup(mk(), { includeKeys: true, passphrase: 'pw' });
    expect(JSON.stringify(b)).not.toContain('KEY1');
    const r = await applyBackup({ settings: { ...DEFAULT_SETTINGS }, instances: [], layout: { order: [], hidden: [], sizes: {} } }, b, { mode: 'replace', passphrase: 'pw' });
    expect(r.instances.find(i => i.id === 'a').key).toBe('KEY1');
    await expect(applyBackup({ settings: {}, instances: [], layout: {} }, b, { passphrase: 'nope' })).rejects.toThrow(/Wrong passphrase/);
    await expect(applyBackup({ settings: {}, instances: [], layout: {} }, b, {})).rejects.toThrow(/passphrase/);
  });
  it('merge keeps existing and adds new', async () => {
    const cur = mk(); const b = await buildBackup({ ...mk(), instances: [newInstance('radarr', { id: 'c', url: 'http://r:7878' })] });
    const r = await applyBackup(cur, b, { mode: 'merge' });
    expect(r.instances.map(i => i.id)).toEqual(['a', 'b', 'c']); expect(r.instances[0].key).toBe('KEY1');
  });
  it('rejects junk and bad types', async () => {
    expect(() => validate({ app: 'x' })).toThrow();
    const r = await applyBackup(mk(), { app: 'homelab-dashboard', schema: 1, instances: [{ id: 'z', type: 'evil', url: 'javascript:1' }, { id: 'y', type: 'plex', url: 'javascript:alert(1)' }] }, { mode: 'replace' });
    expect(r.instances.length).toBe(1); expect(r.instances[0].url).toBe('http://javascript:alert(1)');
  });
  it('encrypt roundtrip', async () => expect(await decrypt(await encrypt({ a: 1 }, 'p'), 'p')).toEqual({ a: 1 }));
});
