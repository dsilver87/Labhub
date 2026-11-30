// Wording for a service that cannot be read. Pure, so the widget, the Services list and the tests agree.
export const errLabel = kind => (kind === 'auth' ? 'Sign-in failed' : kind === 'timeout' ? 'Not responding' : 'Unavailable');
export const sentence = t => { const s = String(t || '').trim(); return !s || /[.!?]$/.test(s) ? s : s + '.'; };
