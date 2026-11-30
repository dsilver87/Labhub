// Edit layout: drag a widget's bottom edge to set its height (it snaps level with neighbours), or its right edge to pick S, M, L or XL.
import { h } from './dom.js';
import { snapHeight, sizeFromWidth } from '../lib/heights.js';

export function addHandles(el, grid, { height, size }) {
  const bottom = h('div', { class: 'rz rz-b', role: 'separator', 'aria-orientation': 'horizontal', 'aria-label': 'Widget height. Arrow keys change it, Delete makes it automatic.', title: 'Drag to set the height. Double-click for automatic.', tabindex: 0 });
  const right = h('div', { class: 'rz rz-r', 'aria-hidden': 'true', title: 'Drag to change the width (S, M, L or XL)' });
  const drag = (handle, start) => handle.addEventListener('pointerdown', e => {
    if (e.button) return; e.preventDefault(); e.stopPropagation(); handle.setPointerCapture(e.pointerId);
    const { move, end } = start(e); el.classList.add('resizing');
    const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); el.classList.remove('resizing'); end(); };
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
  });
  drag(bottom, e0 => {
    const r = el.getBoundingClientRect(), targets = [...grid.children].filter(x => x !== el).map(x => x.getBoundingClientRect().bottom - r.top);
    const was = el.classList.contains('fixed'), prev = el.style.height; let cur = r.height, moved = false;
    return { move: e => { moved = true; el.classList.add('fixed'); cur = snapHeight(r.height + e.clientY - e0.clientY, targets); el.style.height = cur + 'px'; },
      // A click that did not drag changes nothing, so a double-click still reaches the handle.
      end: () => { if (moved) height(Math.round(cur)); else { if (!was) el.classList.remove('fixed'); el.style.height = prev; } } };
  });
  drag(right, e0 => {
    const r = el.getBoundingClientRect(), gw = grid.getBoundingClientRect().width, was = ['S', 'M', 'L', 'XL'].find(s => el.classList.contains(s)); let cur = was;
    return { move: e => { const s = sizeFromWidth(r.width + e.clientX - e0.clientX, gw); if (s !== cur) { el.classList.remove('S', 'M', 'L', 'XL'); el.classList.add(s); cur = s; } }, end: () => { if (cur !== was) size(cur); } };
  });
  bottom.addEventListener('dblclick', () => height(0));
  bottom.addEventListener('keydown', e => {
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); height(0); return; }
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
    e.preventDefault(); height(snapHeight(el.getBoundingClientRect().height + d * (e.shiftKey ? 48 : 16), [], 0));
    requestAnimationFrame(() => grid.querySelector(`[data-id="${CSS.escape(el.dataset.id)}"] .rz-b`)?.focus());
  });
  el.append(bottom, right);
}
