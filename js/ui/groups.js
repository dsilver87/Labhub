// Lists of services, optionally split under Media / Infrastructure / Other sub-headings (Settings → Sidebar decides).
import { h } from './dom.js';
import { groupServices } from '../lib/presets.js';
import { saveState } from '../lib/store.js';
import * as L from '../lib/layout.js';
// rowFn(item) -> node. wrap(listNode) lets a caller attach behaviour (drag and drop) to each list. redraw() re-renders after a fold change.
export function groupedLists(settings, items, keyPrefix, rowFn, { redraw, save, wrap = x => x } = {}) {
  const list = arr => wrap(h('div', { class: 'list' }, arr.map(rowFn)));
  if (!settings.groupServices) return [list(items)];
  return groupServices(items).flatMap(g => {
    const key = keyPrefix + g.key, folded = !!(settings.sideFold || {})[key];
    return [h('button', { type: 'button', class: 'subhead' + (folded ? ' folded' : ''), 'aria-expanded': !folded, title: `${folded ? 'Unfold' : 'Fold'} ${g.name} (${g.items.length})`,
      onclick: async () => { settings.sideFold = { ...(settings.sideFold || {}), [key]: !folded }; await save(); redraw(); } }, h('span', { class: 'gn' }, g.name), h('span', { class: 'scount' }, g.items.length)),
      ...(folded ? [] : [list(g.items)])];
  });
}

// Drag and drop for the custom service order. Rows need class 'prow', data-id and a '.grip' handle.
// With groups on each group is its own list, so a service cannot be dragged into another group.
// `ordered` is the full list in its current order; the new order is saved to state.popupOrder.
export function dragWrap(state, ordered, redraw) {
  let dragId = null;
  return rows => {
    rows.addEventListener('dragstart', e => { const r = e.target.closest('.prow'); if (!r || !e.target.closest('.grip')) { e.preventDefault(); return; } dragId = r.dataset.id; r.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    rows.addEventListener('dragover', e => { if (!dragId) return; e.preventDefault(); rows.querySelectorAll('.over').forEach(x => x.classList.remove('over')); e.target.closest('.prow')?.classList.add('over'); });
    rows.addEventListener('drop', async e => { if (!dragId) return; e.preventDefault(); const t = e.target.closest('.prow'); if (t && t.dataset.id !== dragId && rows.querySelector(`.prow[data-id="${dragId}"]`)) { state.popupOrder = L.move({ order: ordered.map(i => i.id) }, dragId, t.dataset.id).order; await saveState(state); } dragId = null; redraw(); });
    rows.addEventListener('keydown', async e => { // Alt+Up / Alt+Down on a drag handle moves the row, then focus returns to it
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || !e.target.closest('.grip')) return;
      const row = e.target.closest('.prow'), list = [...rows.querySelectorAll('.prow')], i = list.indexOf(row), j = e.key === 'ArrowUp' ? i - 1 : i + 1;
      e.preventDefault(); if (j < 0 || j >= list.length) return;
      const before = e.key === 'ArrowUp' ? list[j].dataset.id : (list[j + 1]?.dataset.id ?? null), id = row.dataset.id;
      state.popupOrder = L.move({ order: ordered.map(x => x.id) }, id, before).order; await saveState(state); redraw();
      queueMicrotask(() => document.querySelector(`.prow[data-id="${id}"] .grip`)?.focus());
    });
    rows.addEventListener('dragend', () => { dragId = null; rows.querySelectorAll('.dragging,.over').forEach(x => x.classList.remove('dragging', 'over')); });
    return rows;
  };
}
