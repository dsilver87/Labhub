import { describe, it, expect } from 'vitest';
import { widgetItems, layoutIds, defaultSizes, viewData, itemTitle, parseItem, needsData, viewKeys } from '../js/lib/views.js';
import { normalise } from '../js/lib/layout.js';
import { newInstance, sanitiseInstance } from '../js/lib/store.js';
const d = { badge: 2, stats: [{ k: 'a', v: 1 }], listTitle: 'Upcoming', rows: [{ id: 1, title: 'U' }], extra: [{ title: 'Queue', rows: [{ id: 2, title: 'Q' }] }], controls: [{ key: 'rss' }], foot: 'f' };
describe('views', () => {
  const s = newInstance('sonarr', { id: 's1', views: ['queue', 'stats', 'bogus'] }), g = newInstance('custom', { id: 'g1' }), n = newInstance('nzbget', { id: 'n1', widget: false, views: ['queue'] });
  it('items: overview, every view a service offers, link tiles for link-only services', () => {
    expect(layoutIds([s, g, n])).toEqual(['s1', 's1#upcoming', 's1#queue', 's1#stats', 'combined#search', 'combined#upcoming', 'g1', 'n1#queue', 'n1#stats']);
    expect(widgetItems([n]).map(i => i.view)).toEqual(['queue', 'stats']);
  });
  it('default sizes: stats views are small', () => expect(defaultSizes([s])).toMatchObject({ 's1#stats': 'S' }));
  it('normalise applies default sizes and keeps explicit ones', () => {
    const l = normalise({ order: ['s1'], hidden: [], sizes: { s1: 'L', 's1#stats': 'L' } }, layoutIds([s]), defaultSizes([s]));
    expect(l.sizes).toMatchObject({ s1: 'L', 's1#queue': 'M', 's1#stats': 'L' }); expect(normalise(null, layoutIds([s]), defaultSizes([s])).sizes['s1#stats']).toBe('S');
  });
  it('view data slices the shared data', () => {
    expect(viewData(s, null, d)).toBe(d);
    expect(viewData(s, 'upcoming', d)).toMatchObject({ rows: [{ id: 1 }], listTitle: 'Upcoming', badge: 2 }); expect(viewData(s, 'upcoming', d).stats).toBeUndefined();
    expect(viewData(s, 'queue', d)).toMatchObject({ rows: [{ id: 2 }], listTitle: 'Queue' }); expect(viewData(s, 'queue', d).controls).toBeUndefined();
    expect(viewData(s, 'stats', d)).toMatchObject({ stats: d.stats, foot: 'f' }); expect(viewData(s, 'stats', d).rows).toBeUndefined();
    expect(viewData(n, 'queue', { ...d, controls: [{ key: 'pause' }] }).controls).toEqual([{ key: 'pause' }]);
  });
  it('titles, ids and fetch need', () => {
    expect(itemTitle(s, 'queue', 'Sonarr')).toBe('Sonarr · Queue'); expect(itemTitle(s, null, 'Sonarr')).toBe('Sonarr'); expect(parseItem('s1#queue')).toEqual({ inst: 's1', view: 'queue' }); expect(parseItem('s1')).toEqual({ inst: 's1', view: null });
    expect(needsData(n)).toBe(true); expect(needsData(newInstance('sonarr', { widget: false }))).toBe(true); expect(needsData(g)).toBe(false);
  });
  it('sanitise keeps only valid views for the type', () => {
    expect(sanitiseInstance({ type: 'sonarr', views: ['queue', 'streams', 5] }).views).toEqual(['queue']); expect(sanitiseInstance({ type: 'pi-hole', views: ['stats'] }).views).toEqual(['stats']); expect(sanitiseInstance({ type: 'sonarr' }).views).toEqual([]);
    expect(viewKeys('dockhand')).toEqual(['environments', 'containers', 'updates', 'stats', 'appupdates']);
  });
});
