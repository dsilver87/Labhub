export const SIZES = ['S', 'M', 'L', 'XL'];
export const emptyLayout = () => ({ order: [], hidden: [], sizes: {}, heights: {} });
// A height set by dragging a widget's bottom edge, in px. Missing means automatic.
const keepHeights = (l, order) => { const out = {}; for (const id of order) { const n = Math.round(Number(l?.heights?.[id])); if (Number.isFinite(n) && n >= 100) out[id] = Math.min(3000, n); } return out; };
// hideNew: ids that, when they first appear in the layout, are added hidden (waiting in the tray).
export function normalise(layout, ids, dflt = {}, hideNew = []) {
  const l = layout || emptyLayout();
  const known = new Set(l.order || []);
  const order = (l.order || []).filter((id, i, a) => ids.includes(id) && a.indexOf(id) === i);
  for (const id of ids) if (!order.includes(id)) order.push(id);
  const hidden = (l.hidden || []).filter(id => ids.includes(id));
  for (const id of ids) if (!known.has(id) && hideNew.includes(id) && !hidden.includes(id)) hidden.push(id);
  const sizes = {};
  for (const id of order) sizes[id] = SIZES.includes(l.sizes?.[id]) ? l.sizes[id] : dflt[id] || 'M';
  return { order, hidden, sizes, heights: keepHeights(l, order) };
}
export function move(layout, id, beforeId) {
  const order = layout.order.filter(x => x !== id);
  const i = beforeId == null ? -1 : order.indexOf(beforeId);
  if (i < 0) order.push(id); else order.splice(i, 0, id);
  return { ...layout, order };
}
export function setSize(layout, id, size) {
  if (!SIZES.includes(size)) return layout;
  return { ...layout, sizes: { ...layout.sizes, [id]: size } };
}
export function setHeight(layout, id, px) {
  const heights = { ...(layout.heights || {}) }, n = Math.round(Number(px));
  if (Number.isFinite(n) && n >= 100) heights[id] = Math.min(3000, n); else delete heights[id];
  return { ...layout, heights };
}
export const hide = (layout, id) => layout.hidden.includes(id) ? layout : { ...layout, hidden: [...layout.hidden, id] };
export const show = (layout, id) => ({ ...layout, hidden: layout.hidden.filter(x => x !== id) });
export const visible = layout => layout.order.filter(id => !layout.hidden.includes(id));
// A custom dashboard only holds the widgets added to it: order is its membership, nothing is auto-added.
export function normaliseDash(layout, ids, dflt = {}) {
  const l = layout || {};
  const order = (l.order || []).filter((id, i, a) => ids.includes(id) && a.indexOf(id) === i);
  const sizes = {};
  for (const id of order) sizes[id] = SIZES.includes(l.sizes?.[id]) ? l.sizes[id] : dflt[id] || 'M';
  return { order, hidden: [], sizes, heights: keepHeights(l, order) };
}
export const add = (layout, id, size = 'M') => layout.order.includes(id) ? layout : { ...layout, order: [...layout.order, id], sizes: { ...layout.sizes, [id]: SIZES.includes(size) ? size : 'M' } };
export const remove = (layout, id) => ({ ...layout, order: layout.order.filter(x => x !== id), sizes: Object.fromEntries(Object.entries(layout.sizes).filter(([k]) => k !== id)), heights: Object.fromEntries(Object.entries(layout.heights || {}).filter(([k]) => k !== id)) });
