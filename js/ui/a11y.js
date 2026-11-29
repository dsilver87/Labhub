// Accessibility pass for dynamically built UI: icon-only buttons and unlabelled inputs get an accessible name
// (from their tooltip or placeholder), and the active sidebar item / tab is marked with aria-current.
export function installA11y(root = document.body) {
  const fix = scope => {
    scope.querySelectorAll('button:not([aria-label]), input:not([aria-label]), select:not([aria-label]), textarea:not([aria-label])').forEach(el => {
      if (el.closest('label')) return; // already named by its label text
      if (el.tagName === 'BUTTON' && el.textContent.trim().length > 1) return;
      const name = el.getAttribute('title') || el.getAttribute('placeholder');
      if (name) el.setAttribute('aria-label', name);
    });
    scope.querySelectorAll('#side .item, #side .srow, .tabs button, .seg button').forEach(b => {
      if (b.classList.contains('on') || b.classList.contains('active')) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
  };
  let queued = false;
  const run = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; fix(root); }); };
  new MutationObserver(run).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  fix(root);
}
