import { describe, it, expect } from 'vitest';
import { normFilter, counts, stacksOf, applyFilter } from '../js/lib/listfilter.js';
const rows = [{ title: 'radarr', sub: 'lscr.io/radarr', pill: 'ok', badge: 'update', stack: 'servarr' }, { title: 'sonarr', sub: 'lscr.io/sonarr', pill: 'ok', stack: 'servarr' },
  { title: 'authentik', sub: 'goauthentik/server', pill: 'warn', stack: 'authentik' }, { title: 'old', sub: 'x:1', pill: 'bad', badge: 'update', stack: '' }];
describe('container list filter', () => {
  it('normalises saved filters', () => {
    expect(normFilter({ chip: 'bogus', stack: 5 })).toEqual({ chip: 'all', stack: '' });
    expect(normFilter({ chip: 'updates', stack: 'servarr' })).toEqual({ chip: 'updates', stack: 'servarr' });
  });
  it('counts each status and lists the stacks', () => {
    expect(counts(rows)).toEqual({ all: 4, updates: 2, warn: 1, bad: 1 });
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
