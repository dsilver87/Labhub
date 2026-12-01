import { loadState, getCache, putCache } from './lib/store.js';
import { loadInstance, hasWidget } from './lib/api.js';
import { appIconPath } from './lib/appicon.js';
const api = typeof browser !== 'undefined' ? browser : chrome;
async function poll() {
  const st = await loadState();
  const act = api.action || api.browserAction;
  if (st.locked) { act.setBadgeText({ text: '' }); return; } // credentials are locked until the passphrase is entered
  let total = 0;
  for (const inst of st.instances) {
    if (!inst.badge || !hasWidget(inst)) continue;
    const prev = (await getCache())[inst.id] || {};
    try { const d = await loadInstance(inst, { demo: st.settings.demo }); await putCache(inst.id, { ts: Date.now(), data: d }); total += d?.badge || 0; }
    catch (e) { await putCache(inst.id, { ...prev, error: e.message, kind: e.kind, ts: prev.ts }); total += prev.data?.badge || 0; }
  }
  act.setBadgeText({ text: total > 0 ? String(total > 99 ? '99+' : total) : '' });
  act.setBadgeBackgroundColor({ color: '#0891b2' });
}
function setToolbarIcon(settings) {
  const act = api.action || api.browserAction;
  // Full URLs: this script lives in js/, so a relative path would be looked up there.
  const url = size => api.runtime.getURL(appIconPath(settings, size));
  try { Promise.resolve(act.setIcon({ path: { 16: url(16), 32: url(32) } })).catch(() => { /* keep the manifest icon */ }); } catch (e) { /* keep the manifest icon */ }
}
const start = async () => { api.alarms.create('poll', { periodInMinutes: 5 }); setToolbarIcon((await loadState()).settings); poll(); };
api.commands?.onCommand.addListener(async c => { // focus Labhub if it's already open, otherwise open it
  if (c !== 'open-dashboard') return;
  const url = api.runtime.getURL('app.html');
  try { const [t] = await api.tabs.query({ url: url + '*' }); if (t) { await api.tabs.update(t.id, { active: true }); await api.windows.update(t.windowId, { focused: true }); return; } } catch { /* fall through and open one */ }
  api.tabs.create({ url });
});
api.runtime.onInstalled.addListener(start);
api.runtime.onStartup.addListener(start);
api.alarms.onAlarm.addListener(a => { if (a.name === 'poll') poll(); });
api.storage.onChanged.addListener((c, area) => { if (area === 'session' && c.lockKey) poll(); if (area === 'local' && c.state) { setToolbarIcon(c.state.newValue?.settings); poll(); } });
