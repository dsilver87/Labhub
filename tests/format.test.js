import { describe, it, expect } from 'vitest';
import { bytes, eta, relDay, ago, pct, dateISO } from '../js/lib/format.js';
describe('format', () => {
  it('bytes', () => { expect(bytes(512)).toBe('512 B'); expect(bytes(1536)).toBe('1.5 KB'); expect(bytes(5 * 1024 ** 3)).toBe('5.0 GB'); });
  it('eta', () => { expect(eta(0)).toBe('–'); expect(eta(660)).toBe('11m'); expect(eta(7500)).toBe('2h 5m'); });
  it('relDay', () => { const n = new Date(2026, 10, 28, 12); expect(relDay(new Date(2026, 10, 28, 20), n)).toBe('Today'); expect(relDay(new Date(2026, 10, 29), n)).toBe('Tomorrow'); expect(relDay(new Date(2026, 11, 20), n)).toBe('2026-12-20'); });
  it('ago/pct/date', () => { expect(ago(1000, 1000)).toBe('just now'); expect(ago(0, 90000)).toBe('never'); expect(pct(1, 4)).toBe(25); expect(pct(1, 0)).toBe(0); expect(dateISO(new Date(2026, 0, 5))).toBe('2026-01-05'); });
});

import { mbpsText } from '../js/lib/format.js';
describe('mbpsText', () => {
  it('uses Kbps under 1 Mbps, one decimal under 10 and whole Mbps above', () => {
    expect(mbpsText(0.0322)).toBe('32 Kbps'); expect(mbpsText(0.551)).toBe('551 Kbps'); expect(mbpsText(0)).toBe('0 Kbps'); expect(mbpsText(4.24)).toBe('4.2 Mbps'); expect(mbpsText(93.4)).toBe('93 Mbps'); expect(mbpsText(null)).toBe('–');
  });
});
