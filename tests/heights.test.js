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
