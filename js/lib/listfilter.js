// Filtering for long lists: a status chip, a text box and an optional stack. Pure, so it can be tested.
export const CHIP_SETS = { containers: [['all', 'All'], ['updates', 'Updates'], ['warn', 'Warning'], ['bad', 'Stopped']], hosts: [['all', 'All'], ['ok', 'Online'], ['bad', 'Offline'], ['off', 'Disabled']], series: [['all', 'All'], ['reading', 'Reading'], ['unread', 'Unread'], ['done', 'Finished']] };
export const CHIPS = CHIP_SETS.containers;
const CHIP_IDS = [...new Set(Object.values(CHIP_SETS).flat().map(c => c[0]))];
export const normFilter = f => ({ chip: CHIP_IDS.includes(f?.chip) ? f.chip : 'all', stack: typeof f?.stack === 'string' ? f.stack.slice(0, 80) : '' });
export const counts = rows => ({ all: rows.length, updates: rows.filter(r => r.badge).length, ok: rows.filter(r => r.pill === 'ok').length, warn: rows.filter(r => r.pill === 'warn').length, bad: rows.filter(r => r.pill === 'bad').length, off: rows.filter(r => r.pill === 'off').length, reading: rows.filter(r => r.state === 'reading').length, unread: rows.filter(r => r.state === 'unread').length, done: rows.filter(r => r.state === 'done').length });
export const stacksOf = rows => [...new Set(rows.map(r => r.stack).filter(Boolean))].sort((a, b) => a.localeCompare(b));
export function applyFilter(rows, f) {
  const { chip, stack } = normFilter(f), q = String(f?.q || '').trim().toLowerCase();
  return rows.filter(r => (chip === 'all' || (chip === 'updates' ? !!r.badge : r.pill === chip || r.state === chip)) && (!stack || r.stack === stack)
    && (!q || `${r.title} ${r.sub || ''}`.toLowerCase().includes(q)));
}
