import { describe, it, expect } from 'vitest';
import { SERVICES } from '../js/lib/services.js';
import { SETUP } from '../js/lib/guide.js';
describe('guide', () => {
  it('has a setup entry for every service, and none for a service that does not exist', () => {
    expect(Object.keys(SERVICES).filter(k => !SETUP[k])).toEqual([]);
    expect(Object.keys(SETUP).filter(k => !SERVICES[k])).toEqual([]);
  });
  it('mentions controls only for services that offer them', () => {
    expect(Object.keys(SETUP).filter(k => SETUP[k].controls && !SERVICES[k].controls)).toEqual([]);
  });
});
