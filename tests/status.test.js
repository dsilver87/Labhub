import { describe, it, expect } from 'vitest';
import { errLabel, sentence } from '../js/lib/status.js';
describe('service error wording', () => {
  it('names the failure', () => { expect(errLabel('auth')).toBe('Sign-in failed'); expect(errLabel('timeout')).toBe('Not responding'); expect(errLabel('http')).toBe('Unavailable'); expect(errLabel()).toBe('Unavailable'); });
  it('ends a message with a full stop once', () => { expect(sentence("Can't connect — check the URL")).toBe("Can't connect — check the URL."); expect(sentence('Bad key.')).toBe('Bad key.'); expect(sentence('Really?')).toBe('Really?'); expect(sentence('')).toBe(''); });
});
