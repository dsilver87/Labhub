import { describe, it, expect } from 'vitest';
import * as L from '../js/lib/layout.js';
describe('layout', () => {
  it('normalise adds new ids, drops unknown, defaults size M', () => {
    const l = L.normalise({ order: ['b', 'zz', 'a'], hidden: ['zz', 'a'], sizes: { a: 'L', b: 'X' } }, ['a', 'b', 'c']);
    expect(l.order).toEqual(['b', 'a', 'c']); expect(l.hidden).toEqual(['a']); expect(l.sizes).toEqual({ b: 'M', a: 'L', c: 'M' });
  });
  it('move before / to end', () => {
    const l = L.normalise(null, ['a', 'b', 'c']);
    expect(L.move(l, 'c', 'a').order).toEqual(['c', 'a', 'b']);
    expect(L.move(l, 'a', null).order).toEqual(['b', 'c', 'a']);
  });
  it('size, hide, show, visible', () => {
    let l = L.normalise(null, ['a', 'b']);
    l = L.setSize(l, 'a', 'L'); expect(l.sizes.a).toBe('L'); expect(L.setSize(l, 'a', 'XXL')).toBe(l);
    l = L.hide(l, 'b'); expect(L.visible(l)).toEqual(['a']); expect(L.hide(l, 'b').hidden).toEqual(['b']);
    l = L.show(l, 'b'); expect(L.visible(l)).toEqual(['a', 'b']);
  });
});
describe('dashboards layout', () => {
  it('hideNew hides only ids that are new to the layout', () => {
    const l = L.normalise({ order: ['a', 'b'], hidden: [], sizes: {} }, ['a', 'b', 'c', 'd'], {}, ['b', 'd']);
    expect(l.order).toEqual(['a', 'b', 'c', 'd']); expect(l.hidden).toEqual(['d']);
  });
  it('normaliseDash keeps membership only, drops unknown, never auto-adds', () => {
    const l = L.normaliseDash({ order: ['b', 'zz', 'b'], hidden: ['b'], sizes: { b: 'L' } }, ['a', 'b', 'c'], { a: 'S' });
    expect(l).toEqual({ order: ['b'], hidden: [], sizes: { b: 'L' }, heights: {} });
    expect(L.normaliseDash(null, ['a']).order).toEqual([]);
  });
  it('add and remove', () => {
    let l = L.normaliseDash({ order: ['a'] }, ['a', 'b']);
    l = L.add(l, 'b', 'S'); expect(l.order).toEqual(['a', 'b']); expect(l.sizes.b).toBe('S'); expect(L.add(l, 'b')).toBe(l);
    l = L.remove(l, 'a'); expect(l.order).toEqual(['b']); expect(l.sizes).toEqual({ b: 'S' });
  });
});
