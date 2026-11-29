import { describe, it, expect } from 'vitest';
import { APP_ICONS, appIconKey, appIconPath, DEFAULT_APP_ICON } from '../js/lib/appicon.js';
import fs from 'node:fs';
describe('app icon', () => {
  it('defaults to the navy rack and ignores unknown values', () => {
    expect(DEFAULT_APP_ICON).toBe('rack-navy');
    expect(appIconKey({})).toBe('rack-navy');
    expect(appIconKey({ appIcon: '../evil' })).toBe('rack-navy');
    expect(appIconKey({ appIcon: 'grid-cyan' })).toBe('grid-cyan');
    expect(appIconKey({ appIcon: 'grid-dark' })).toBe('grid-navy');
  });
  it('has a file for every icon at every size, and the manifest icons are the default', () => {
    for (const { key } of APP_ICONS) for (const n of [16, 32, 48, 128]) expect(fs.existsSync(`icons/app/${key}-${n}.png`)).toBe(true);
    expect(appIconPath({ appIcon: 'rack-cyan' }, 32)).toBe('icons/app/rack-cyan-32.png');
    for (const n of [16, 32, 48, 128]) expect(fs.readFileSync(`icons/icon${n}.png`).equals(fs.readFileSync(`icons/app/rack-navy-${n}.png`))).toBe(true);
  });
});
