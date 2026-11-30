import { describe, it, expect } from 'vitest';
import { normFilter, counts, stacksOf, applyFilter } from '../js/lib/listfilter.js';
const rows = [{ title: 'radarr', sub: 'lscr.io/radarr', pill: 'ok', badge: 'update', stack: 'servarr' }, { title: 'sonarr', sub: 'lscr.io/sonarr', pill: 'ok', stack: 'servarr' },
  { title: 'authentik', sub: 'goauthentik/server', pill: 'warn', stack: 'authentik' }, { title: 'old', sub: 'x:1', pill: 'bad', badge: 'update', stack: '' }];
describe('series filter', () => {
  const sr = [{ title: 'A', state: 'reading' }, { title: 'B', state: 'unread' }, { title: 'C', state: 'done' }, { title: 'D', state: 'reading' }];
  it('counts and filters by reading state', () => { expect(counts(sr)).toMatchObject({ all: 4, reading: 2, unread: 1, done: 1 }); expect(applyFilter(sr, { chip: 'reading' }).map(r => r.title)).toEqual(['A', 'D']); expect(normFilter({ chip: 'done' }).chip).toBe('done'); });
});
describe('container list filter', () => {
  it('normalises saved filters', () => {
    expect(normFilter({ chip: 'bogus', stack: 5 })).toEqual({ chip: 'all', stack: '' });
    expect(normFilter({ chip: 'updates', stack: 'servarr' })).toEqual({ chip: 'updates', stack: 'servarr' });
  });
  it('counts each status and lists the stacks', () => {
    expect(counts(rows)).toMatchObject({ all: 4, updates: 2, ok: 2, warn: 1, bad: 1, off: 0 });
    expect(stacksOf(rows)).toEqual(['authentik', 'servarr']);
  });
  it('filters by chip, text and stack together', () => {
    expect(applyFilter(rows, { chip: 'all' }).length).toBe(4);
    expect(applyFilter(rows, { chip: 'updates' }).map(r => r.title)).toEqual(['radarr', 'old']);
    expect(applyFilter(rows, { chip: 'warn' }).map(r => r.title)).toEqual(['authentik']);
    expect(applyFilter(rows, { chip: 'bad' }).map(r => r.title)).toEqual(['old']);
    expect(applyFilter(rows, { chip: 'updates', q: 'ARR' }).map(r => r.title)).toEqual(['radarr']);
    expect(applyFilter(rows, { chip: 'all', q: 'goauth' }).map(r => r.title)).toEqual(['authentik']);
    expect(applyFilter(rows, { stack: 'servarr', q: 'son' }).map(r => r.title)).toEqual(['sonarr']);
    expect(applyFilter(rows, { chip: 'bad', stack: 'servarr' })).toEqual([]);
  });
});
describe('host list filter', () => {
  it('filters proxy hosts by their status pill', () => {
    const hosts = [{ title: 'a.x', sub: 'http://1', pill: 'ok' }, { title: 'b.x', sub: 'http://2', pill: 'bad' }, { title: 'c.x', sub: 'http://3', pill: 'off' }];
    expect(applyFilter(hosts, { chip: 'off' }).map(r => r.title)).toEqual(['c.x']); expect(applyFilter(hosts, { chip: 'ok', q: 'http://1' }).length).toBe(1); expect(applyFilter(hosts, { chip: 'bad', q: 'a' })).toEqual([]);
  });
});
