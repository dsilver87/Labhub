import { describe, it, expect } from 'vitest';
import { heightCfg, rowSpan } from '../js/lib/heights.js';
describe('widget height settings', () => {
  it('defaults to stack with no limits', () => { expect(heightCfg({})).toEqual({ mode: 'stack', min: 0, max: 0 }); expect(heightCfg(undefined).mode).toBe('stack'); });
  it('reads stretch and clamps junk', () => {
    expect(heightCfg({ heightMode: 'stretch', minH: 300, maxH: 600 })).toEqual({ mode: 'stretch', min: 300, max: 600 });
    expect(heightCfg({ minH: 'x', maxH: 50 })).toEqual({ mode: 'stack', min: 0, max: 0 }); expect(heightCfg({ maxH: 99999 }).max).toBe(3000);
  });
  it('the maximum wins when it is lower than the minimum', () => { expect(heightCfg({ minH: 500, maxH: 300 })).toMatchObject({ min: 300, max: 300 }); });
  it('rowSpan counts 8px rows including the 16px gap', () => { expect(rowSpan(0)).toBe(2); expect(rowSpan(100)).toBe(Math.ceil(116 / 8)); expect(rowSpan(184)).toBe(25); });
});
import { snapHeight, sizeFromWidth } from '../js/lib/heights.js';
import { normalise, normaliseDash, setHeight, remove, emptyLayout } from '../js/lib/layout.js';
describe('resizing by the edges', () => {
  it('snaps to a neighbour only when close, and clamps', () => {
    expect(snapHeight(300, [310, 500])).toBe(310); expect(snapHeight(300, [330])).toBe(300); expect(snapHeight(20)).toBe(100); expect(snapHeight(9999)).toBe(3000); expect(snapHeight(305, [300, 308])).toBe(308);
  });
  it('picks S, M, L or XL from the dragged width', () => { expect(sizeFromWidth(400, 1200)).toBe('S'); expect(sizeFromWidth(590, 1200)).toBe('M'); expect(sizeFromWidth(1100, 1200)).toBe('XL'); expect(sizeFromWidth(950, 1200)).toBe('L'); expect(sizeFromWidth(1020, 1200)).toBe('XL'); });
});
describe('widget heights in a layout', () => {
  it('keeps valid heights, drops bad ones and ones for missing widgets', () => {
    const l = normalise({ order: ['a', 'b'], hidden: [], sizes: {}, heights: { a: 320, b: 20, z: 400 } }, ['a', 'b']);
    expect(l.heights).toEqual({ a: 320 }); expect(normaliseDash({ order: ['a'], heights: { a: '250' } }, ['a']).heights).toEqual({ a: 250 });
    expect(normalise({ order: [], hidden: [], sizes: {} }, ['a']).heights).toEqual({});
  });
  it('setHeight sets, clears and removes with the widget', () => {
    let l = setHeight(emptyLayout(), 'a', 300); expect(l.heights.a).toBe(300); l = setHeight(l, 'a', 0); expect(l.heights.a).toBeUndefined();
    l = setHeight({ order: ['a'], hidden: [], sizes: { a: 'M' }, heights: { a: 300 } }, 'a', 400); expect(remove(l, 'a').heights).toEqual({});
  });
});
