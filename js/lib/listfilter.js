// Filtering for long container lists: a status chip, a text box and an optional stack. Pure, so it can be tested.
export const CHIPS = [['all', 'All'], ['updates', 'Updates'], ['warn', 'Warning'], ['bad', 'Stopped']];
const CHIP_IDS = CHIPS.map(c => c[0]);
export const normFilter = f => ({ chip: CHIP_IDS.includes(f?.chip) ? f.chip : 'all', stack: typeof f?.stack === 'string' ? f.stack.slice(0, 80) : '' });
export const counts = rows => ({ all: rows.length, updates: rows.filter(r => r.badge).length, warn: rows.filter(r => r.pill === 'warn').length, bad: rows.filter(r => r.pill === 'bad').length });
export const stacksOf = rows => [...new Set(rows.map(r => r.stack).filter(Boolean))].sort((a, b) => a.localeCompare(b));
export function applyFilter(rows, f) {
  const { chip, stack } = normFilter(f), q = String(f?.q || '').trim().toLowerCase();
  return rows.filter(r => (chip === 'all' || (chip === 'updates' ? !!r.badge : r.pill === chip)) && (!stack || r.stack === stack)
    && (!q || `${r.title} ${r.sub || ''}`.toLowerCase().includes(q)));
}
