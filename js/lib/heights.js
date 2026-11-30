// Widget height settings: how a row of widgets is laid out, and an optional minimum and maximum height.
export const MODES = [['stack', 'Stack', 'Each widget is as tall as its content and the next one tucks in underneath, so a long widget can have several short ones beside it.'], ['stretch', 'Stretch', 'Widgets in the same row grow to match the tallest one.']];
export const MIN_PRESETS = [[0, 'None'], [200, 'Short · 200 px'], [300, 'Medium · 300 px'], [400, 'Tall · 400 px']];
export const MAX_PRESETS = [[0, 'None'], [400, 'Short · 400 px'], [600, 'Medium · 600 px'], [800, 'Tall · 800 px']];
export const ROW = 8, GAP = 16, MIN_PX = 100, MAX_PX = 3000;
const px = v => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= MIN_PX ? Math.min(MAX_PX, n) : 0; };
// 0 means no limit. When the two clash the maximum wins.
export function heightCfg(s) {
  const max = px(s?.maxH); let min = px(s?.minH);
  if (max && min > max) min = max;
  return { mode: s?.heightMode === 'stretch' ? 'stretch' : 'stack', min, max };
}
// Grid rows (ROW px each) a widget of this height takes in Stack mode, including the gap under it.
export const rowSpan = height => Math.max(1, Math.ceil((height + GAP) / ROW));
// Dragging a widget's bottom edge: round, clamp, and snap to a neighbour's bottom edge when within tol px.
// targets are the heights this widget would need to end level with each other widget.
export function snapHeight(h, targets = [], tol = 12) {
  const v = Math.min(MAX_PX, Math.max(MIN_PX, h));
  let best = null;
  for (const t of targets) if (t >= MIN_PX && t <= MAX_PX && Math.abs(t - v) <= tol && (best === null || Math.abs(t - v) < Math.abs(best - v))) best = t;
  return Math.round(best ?? v);
}
// Dragging the right edge: the widget width as a share of the grid picks S (4/12), M (6/12), L (8/12) or XL (12/12).
export function sizeFromWidth(w, gridW) {
  const f = w / (gridW || 1);
  return [['S', 1 / 3], ['M', 1 / 2], ['L', 2 / 3], ['XL', 1]].reduce((a, b) => Math.abs(b[1] - f) < Math.abs(a[1] - f) ? b : a)[0];
}
