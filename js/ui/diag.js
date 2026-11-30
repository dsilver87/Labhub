// Settings → Diagnostics: run services once, show what came back, and copy a redacted report (all services or one).
import { h, icon } from './dom.js';
import { label } from '../lib/services.js';
import { loadInstance, setTap } from '../lib/api.js';
import { runDiag, buildReport, clock } from '../lib/diag.js';
import { VERSION } from '../lib/changelog.js';
import { needsData } from '../lib/views.js';

export function diagPage(app, onlyId, tabs = null) {
  const list = app.state.instances.filter(needsData), results = {};
  let running = false;
  const out = h('div', { class: 'list' });
  const status = h('div', { class: 'sm muted', style: { minHeight: '18px' } }, '');
  const box = h('textarea', { class: 'field', rows: 10, hidden: true, readonly: true, style: { width: '100%', fontFamily: 'var(--mono, monospace)', fontSize: '12px' } });
  const browser = navigator.userAgent.match(/(Firefox|Edg|Chrome)\/[\d.]+/)?.[0] || '';
  async function copyReport(ids) {
    const text = buildReport(ids.map(id => results[id]).filter(r => r && !r.running), { version: VERSION, browser });
    try { await navigator.clipboard.writeText(text); box.hidden = true; status.textContent = 'Report copied. It has service types, status codes and field names only: no names, addresses or keys.'; }
    catch { status.textContent = 'Copy failed. Select the text below instead.'; box.hidden = false; box.value = text; box.select(); }
  }
  async function check(i) {
    results[i.id] = { running: true, type: i.type }; draw();
    results[i.id] = { ...(await runDiag(i, { loader: x => loadInstance(x, {}), setTap })), inst: i }; draw();
  }
  async function checkMany(items) {
    if (running) return; running = true; status.textContent = 'Checking…'; draw();
    for (const i of items) await check(i);
    running = false; status.textContent = 'Done.'; draw();
  }
  const runAll = h('button', { class: 'btn primary', type: 'button', onclick: () => checkMany(list) }, 'Run all');
  const copyAll = h('button', { class: 'btn', type: 'button', onclick: () => copyReport(list.map(i => i.id)) }, 'Copy full report');
  const draw = () => {
    runAll.disabled = running; copyAll.disabled = running || !list.some(i => results[i.id] && !results[i.id].running);
    out.replaceChildren(...list.map(i => {
      const r = results[i.id], busy = !!r?.running;
      const head = h('div', { class: 'item', style: { padding: '6px 0' } }, icon(i, app.state.settings.iconStyle, 20),
        h('div', { class: 'tx' }, h('div', { class: 'ti' }, label(i)), h('div', { class: 'su' }, !r ? 'Not checked yet' : busy ? 'Checking…' : (r.ok ? `Reached in ${r.ms} ms` : `${r.error}`) + ` · checked ${clock(r.at)}`)),
        !r || busy ? null : h('span', { class: 'chip', style: { color: r.ok ? 'var(--ok, var(--accent-text))' : 'var(--err, #f87171)' } }, r.ok ? 'OK' : 'Failed'),
        h('button', { class: 'btn sm', type: 'button', disabled: running || null, 'aria-label': 'Check ' + label(i), onclick: () => checkMany([i]) }, r && !busy ? 'Check again' : 'Check'),
        r && !busy ? h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Copy report for ' + label(i), onclick: () => copyReport([i.id]) }, 'Copy') : null);
      if (!r || busy) return head;
      const det = [];
      if (r.ok && r.health !== undefined) det.push(r.health === null ? h('div', { class: 'sm muted', style: { margin: '4px 0' } }, 'Service health: could not be read.') : r.health.length ? h('div', { class: 'hlth', style: { margin: '4px 0' } }, h('div', { class: 'sm' }, `Service health: ${r.health.length} issue${r.health.length === 1 ? '' : 's'} reported by the service itself`), r.health.map(x => h('div', { class: 'state ' + (x.type === 'error' ? 'bad' : x.type === 'notice' ? 'info' : 'warn') }, h('b', {}, x.source ? x.source + ': ' : ''), x.message))) : h('div', { class: 'sm', style: { margin: '4px 0', color: 'var(--ok, var(--accent-text))' } }, 'Service health: no issues'));
      if (r.hint) det.push(h('div', { class: 'state bad', style: { margin: '4px 0' } }, r.hint));
      const allOk = r.ok && r.checks.every(c => c.ok);
      if (r.checks.length) { const ul = h('ul', { style: { margin: '4px 0', paddingLeft: '18px' } }, r.checks.map(c => h('li', {}, (c.ok ? '✓ ' : '✗ ') + c.label + (c.note ? ` (${c.note})` : '')))); det.push(allOk ? h('details', {}, h('summary', { class: 'sm muted' }, `${r.checks.length} checks passed`), ul) : ul); }
      if (r.calls.length) det.push(h('details', { open: !r.ok ? true : null }, h('summary', { class: 'sm muted' }, `${r.calls.length} request(s)`), h('pre', { style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: '11px', margin: '4px 0' } }, r.calls.map(c => `${c.status} ${c.path}\n  ${JSON.stringify(c.shape)}`).join('\n'))));
      return h('div', {}, head, ...det);
    }));
  };
  draw();
  const target = onlyId && list.find(i => i.id === onlyId);
  if (target) queueMicrotask(() => checkMany([target]));
  return h('div', { class: 'page' }, h('h2', {}, tabs ? 'Settings' : 'Diagnostics'), tabs,
    h('div', { class: 'card' }, h('div', { class: 'sm muted', style: { margin: 0 } }, 'Checks each service once, as the dashboard does, and shows what came back. Copy gives a redacted summary (service types, status codes and field names, no names, addresses or keys) you can share when something looks wrong.'),
      app.state.settings.demo ? h('div', { class: 'state note' }, 'Demo mode is on, so these checks use sample data. Turn it off under Settings → Look and feel to test your real services.') : null,
      list.length ? h('div', { class: 'acts', style: { margin: '10px 0' } }, runAll, copyAll) : h('div', { class: 'muted' }, 'No services with a widget yet.'), status, out, box));
}
