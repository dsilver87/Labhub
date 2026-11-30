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
