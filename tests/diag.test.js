import { describe, it, expect } from 'vitest';
import { shapeOf, cleanPath, runDiag, buildReport, isStale, checksFor } from '../js/lib/diag.js';
describe('diagnostics', () => {
  it('shapeOf records key names and types, not values', () => {
    const s = shapeOf({ id: 5, name: 'secret', list: [{ a: 1 }], nested: { x: true } });
    expect(s).toEqual({ id: 'number', name: 'string', list: { array: 1, item: { a: 'number' } }, nested: { x: 'boolean' } });
    expect(JSON.stringify(s)).not.toContain('secret');
  });
  it('cleanPath drops host, query and entity ids', () => {
    expect(cleanPath('http://10.0.0.5:8989/api/v3/queue?apikey=abc')).toBe('/api/v3/queue');
    expect(cleanPath('http://ha.local/api/states/sensor.secret_door')).toBe('/api/states/:id');
  });
  it('runDiag captures taps and merges shapes', async () => {
    const r = await runDiag({ id: 'a', type: 'sonarr' }, { loader: async () => ({ badge: 1, stats: [{}], rows: [{ id: 1, title: 'x' }] }), setTap: f => { if (f) { f({ path: '/q', status: 200, shape: null }); f({ path: '/q', status: 200, shape: { a: 'number' }, update: true }); } } });
    expect(r.ok).toBe(true); expect(r.calls).toEqual([{ path: '/q', status: 200, shape: { a: 'number' } }]);
    expect(r.checks.every(c => c.ok)).toBe(true);
  });
  it('runDiag reports failures with a hint', async () => {
    const e = Object.assign(new Error('Authentication failed (401)'), { kind: 'auth', status: 401 });
    const r = await runDiag({ id: 'a', type: 'plex' }, { loader: async () => { throw e; } });
    expect(r.ok).toBe(false); expect(r.hint).toMatch(/key|token/i);
  });
  it('flags rows without id or title', () => expect(checksFor({ type: 'plex' }, { rows: [{ id: 1 }] }).some(c => !c.ok)).toBe(true));
  it('the report has no names or addresses', () => {
    const t = buildReport([{ type: 'sonarr', ok: true, ms: 12, checks: [], calls: [{ status: 200, path: '/api/v3/queue', shape: {} }], summary: { badge: 1, stats: 3, rows: 2, extra: [1] }, inst: { name: 'MySonarr', url: 'http://10.1.1.1' } }], { version: '1' });
    expect(t).toContain('sonarr #1: OK'); expect(t).not.toContain('MySonarr'); expect(t).not.toContain('10.1.1.1');
  });
  it('isStale compares age to the refresh interval', () => {
    expect(isStale(undefined, { refresh: 60 })).toBe(true);
    expect(isStale({ ts: 1000 }, { refresh: 60 }, 30000)).toBe(false);
    expect(isStale({ ts: 1000 }, { refresh: 60 }, 61000)).toBe(true);
  });
});
import { stamp, clock } from '../js/lib/diag.js';
describe('timestamps', () => {
  it('stamp is local date and time with a zone', () => expect(stamp(Date.UTC(2026, 10, 29, 12, 5))).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/));
  it('clock is HH:MM:SS', () => expect(clock(Date.now())).toMatch(/^\d{2}:\d{2}:\d{2}$/));
  it('the report carries the times', () => { const t = buildReport([{ type: 'sonarr', ok: true, ms: 5, at: Date.now(), checks: [], calls: [] }], { version: '1' }); expect(t).toMatch(/report made \d{4}-/); expect(t).toMatch(/checked \d{4}-/); });
});
describe('health in reports', () => {
  it('keeps the level and check name but not the message', () => {
    const t = buildReport([{ type: 'sonarr', ok: true, ms: 1, checks: [], calls: [], health: [{ source: 'IndexerStatusCheck', type: 'warning', message: 'Indexers unavailable: SecretIndexer' }] }], { version: '1' });
    expect(t).toContain('health: warning IndexerStatusCheck'); expect(t).not.toContain('SecretIndexer');
  });
  it('says when health could not be read', () => expect(buildReport([{ type: 'radarr', ok: true, ms: 1, checks: [], calls: [], health: null }], {})).toContain('could not be read'));
});
