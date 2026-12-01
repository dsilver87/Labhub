import { h, clear, icon, svg, toggle } from './dom.js';
import { SERVICES, TYPE_ORDER, label, hasWidget } from '../lib/services.js';
import { newInstance, sanitiseInstance, saveState, reconcile, orderedServices, applyHosts, buildUrl, hostSuggestions, MAX_HOSTS, MAX_DASHBOARDS, uid, cleanPath, enableLock, lockNow, disableLock, changeLock } from '../lib/store.js';
import * as L from '../lib/layout.js';
import { pinnedKeys } from '../lib/search.js';
import { loadInstance, requestAccess, ApiError } from '../lib/api.js';
import { buildBackup, applyBackup, backupFileName } from '../lib/backup.js';
import { LIB_ICONS, iconSrc } from '../lib/icons.js';
import { groupedLists } from './groups.js';
import { PRESETS, GROUPS, autoGroup, groupOf, setPreset, addToPresets, isPresetShown, typesByGroup } from '../lib/presets.js';
import { allShown, dashboardList } from '../lib/views.js';
import { MODES, MIN_PRESETS, MAX_PRESETS, MIN_PX, MAX_PX } from '../lib/heights.js';
import { applyTheme } from '../lib/theme.js';
import { APP_ICONS, appIconKey, setAppIcon, refreshAppIcons } from '../lib/appicon.js';

const row = (lab, input, hint) => [h('label', {}, lab), input, hint ? h('div', { class: 'hint' }, hint) : null].filter(Boolean);
const CONTROL_HINT = { 'home-assistant': 'Toggle, run and lock/unlock the entities you list. A long-lived token has full access, so only enable this on a browser profile you trust.', dockhand: 'Start, stop, restart and update containers, and check for image updates. The token needs permission for those actions.', 'pi-hole': 'Pause and resume ad blocking.', seerr: 'Approve and decline requests.', nzbget: 'Pause, resume, set a speed limit, pause or delete queue items.', sabnzbd: 'Pause, resume, set a speed limit, pause or delete queue items.', sonarr: 'Search missing, RSS sync, refresh and remove queue items.', radarr: 'Search missing, RSS sync, refresh and remove queue items.', prowlarr: 'Test all indexers and sync apps.', tautulli: 'Stop streams.' };
const msg = (cls, text) => h('div', { class: 'status ' + cls, role: 'status' }, text);

export function instancePage(app, id) {
  const isNew = id === 'new';
  const existing = app.state.instances.find(i => i.id === id);
  if (!isNew && !existing) return h('div', { class: 'page' }, h('h2', {}, 'Service not found'), h('a', { class: 'btn', href: '#/settings' }, 'Back to Settings'));
  let inst = existing ? { ...existing } : null;
  const wrap = h('div', { class: 'page' });
  if (isNew && !inst) {
    wrap.append(h('h2', {}, 'Add a service'), h('p', { class: 'muted' }, 'Pick the type. You can add as many instances of each as you like.'),
      ...typesByGroup(TYPE_ORDER, SERVICES).flatMap(g => [h('h3', { class: 'lt grp', style: { margin: '18px 0 0' } }, g.name),
        h('div', { class: 'tiles addtiles' }, g.types.map(t => h('button', { class: 'tile', title: SERVICES[t].name, style: { cursor: 'pointer', textAlign: 'left' }, onclick: () => { inst = newInstance(t, { widget: SERVICES[t].widget, url: '', port: String(SERVICES[t].port || '') }); wrap.replaceChildren(...form(true)); } }, h('span', { class: 'ticon' }, icon({ type: t }, app.state.settings.iconStyle, 28)), h('span', { class: 'tname' }, SERVICES[t].name))))]));
    wrap.append(h('div', { class: 'btnrow', style: { marginTop: '12px' } }, h('button', { class: 'btn', type: 'button', onclick: () => app.go('#/settings') }, 'Cancel')));
    return wrap;
  }
  function form(creating) {
    const svc = SERVICES[inst.type], out = h('div', {});
    const f = (k, props = {}) => h('input', { class: 'field', value: inst[k] ?? '', oninput: e => { inst[k] = e.target.value; }, ...props });
    const addressBox = () => {
      const box = h('div', { style: { display: 'grid', gap: '6px' } });
      const flex = { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' };
      let adding = false, err = '';
      const hostList = () => app.state.settings.hosts || [];
      const draw = () => {
        const host = hostList().find(x => x.id === inst.hostId);
        const pick = h('select', { class: 'field', style: { flex: '1 1 200px' }, 'aria-label': 'Host', onchange: e => {
          if (e.target.value === '+') { adding = true; err = ''; draw(); return; }
          inst.hostId = e.target.value; const x = hostList().find(y => y.id === inst.hostId);
          if (x) { if (!inst.port) inst.port = String(svc.port || ''); inst.url = buildUrl(x, inst.scheme, inst.port, inst.path); } draw(); } },
          h('option', { value: '', selected: !host ? true : null, disabled: true }, 'Choose a host…'),
          hostList().map(x => h('option', { value: x.id, selected: x.id === inst.hostId ? true : null }, x.name)),
          h('option', { value: '+' }, '+ Add host…'));
        if (adding || (!host && !hostList().length)) {
          const name = h('input', { class: 'field', placeholder: 'Name, e.g. Docker VM', 'aria-label': 'Host name', style: { flex: '1 1 140px' } });
          const addr = h('input', { class: 'field', placeholder: 'Address, e.g. 192.168.1.10', 'aria-label': 'Host address', style: { flex: '1 1 160px' } });
          const add = async () => {
            const v = addr.value.trim().replace(/^[a-z]+:\/\//i, '').replace(/[\/:?#].*$/, '');
            if (!/^[\w.-]+$/.test(v)) { err = 'Enter an IP address or host name only, with no scheme, port or path.'; draw(); return; }
            const x = { id: uid(), name: name.value.trim().slice(0, 40) || v, address: v };
            app.state.settings.hosts = [...hostList(), x]; await saveState(app.state);
            inst.hostId = x.id; if (!inst.port) inst.port = String(svc.port || ''); inst.url = buildUrl(x, inst.scheme, inst.port, inst.path); adding = false; draw(); };
          box.replaceChildren(...[h('div', { style: flex }, name, addr, h('button', { class: 'btn sm', type: 'button', onclick: add }, 'Add host'),
            hostList().length ? h('button', { class: 'btn sm', type: 'button', onclick: () => { adding = false; draw(); } }, 'Cancel') : null),
            err ? h('div', { class: 'sm', style: { color: 'var(--danger-text)' }, role: 'alert' }, err) : null,
            !host && inst.url ? h('div', { class: 'sm muted' }, 'Currently ' + inst.url) : null].filter(Boolean));
          return;
        }
        const prev = h('div', { class: 'sm muted' }, host ? buildUrl(host, inst.scheme, inst.port, inst.path) : (inst.url ? 'Currently ' + inst.url + '. Choose a host to change it.' : ''));
        const upd = () => { if (host) { inst.url = buildUrl(host, inst.scheme, inst.port, inst.path); prev.textContent = inst.url; } };
        box.replaceChildren(...[h('div', { style: flex }, pick,
          h('input', { class: 'field', inputmode: 'numeric', placeholder: 'Port', 'aria-label': 'Port', value: inst.port ?? '', style: { width: '90px' }, oninput: e => { inst.port = e.target.value.replace(/\D/g, '').slice(0, 5); upd(); } })),
          host ? h('div', { style: flex },
            h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: inst.scheme === 'https' ? true : null, onchange: e => { inst.scheme = e.target.checked ? 'https' : 'http'; upd(); } }), 'Use HTTPS'),
            h('input', { class: 'field', placeholder: 'Path (optional), e.g. /sonarr', 'aria-label': 'Path', value: inst.path ?? '', style: { flex: '1 1 180px' }, oninput: e => { inst.path = cleanPath(e.target.value); upd(); } })) : null, prev].filter(Boolean));
      };
      draw(); return box;
    };
    const grid = h('div', { class: 'form' },
      row('Instance name', f('name', { placeholder: svc.name }), 'Shown in the sidebar and on the widget. Handy when you run two of the same service.'),
      row('Service type', h('input', { class: 'field', value: svc.name, disabled: true })),
      ...row('Address (local)', addressBox(), 'Used for widgets and as the link. Hosts are managed under Settings → Services.'),
      row('External URL', f('extUrl', { placeholder: 'https://' + svc.name.toLowerCase().replace(/[^a-z0-9]/g, '') + '.example.com (optional)' }), 'If set, links open this address instead.'));
    const auth = svc.auth;
    if (auth === 'apikey' || auth === 'token' || auth === 'bearer' || auth === 'pve' || auth === 'pihole')
      grid.append(...row(svc.keyLabel || 'API key', h('input', { class: 'field', type: 'password', value: inst.key, autocomplete: 'off', oninput: e => { inst.key = e.target.value; } }), svc.hint));
    if (auth === 'basic' || auth === 'pihole') {
      if (auth === 'basic') grid.append(...row(svc.userLabel || 'Username', f('user', { autocomplete: 'off' })));
      grid.append(...row('Password', h('input', { class: 'field', type: 'password', value: inst.pass, autocomplete: 'off', oninput: e => { inst.pass = e.target.value; } }), auth === 'basic' ? svc.hint : null));
    }
    if (svc.entities) grid.append(...row('Entities to show', h('textarea', { class: 'field', rows: 3, placeholder: 'sensor.living_room_temperature, lock.front_door', oninput: e => { inst.entities = e.target.value; } }, inst.entities), 'Entity IDs, separated by commas or new lines.'));
    if (svc.env) grid.append(...row('Environment ID', f('env', { placeholder: 'All environments' }), 'Optional. Show a single Docker environment instead of all of them.'));
    if (svc.widget) {
      const chk = (k, t) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: inst[k] ? true : null, onchange: e => { inst[k] = e.target.checked; } }), t);
      grid.append(...row('Widgets', h('div', { class: 'sm muted' }, 'All of this service\'s widgets are available from Add widget on a dashboard. Choose which ones to show there.'), null),
        ...row('Refresh', h('select', { class: 'field', onchange: e => { inst.refresh = +e.target.value; } }, [15, 30, 60, 120, 300, 600].map(n => h('option', { value: n, selected: n === inst.refresh ? true : null }, n < 60 ? n + ' seconds' : n === 60 ? '1 minute' : n / 60 + ' minutes'))), 'Only refreshes while the tab is visible.'),
        ...row('Toolbar badge', chk('badge', 'Include this service in the toolbar badge count'), 'Checked every 5 minutes in the background.'));
      if (svc.controls) grid.append(...row('Controls', chk('controls', 'Allow actions from this widget'), CONTROL_HINT[inst.type] || 'Adds buttons that change things on this service. Off by default; destructive actions ask first.'));
      if (inst.type === 'synology-dsm') { const U = (k, t) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: (inst.updates ?? ['dsm', 'packages']).includes(k) ? true : null, onchange: e => { const cur = new Set(inst.updates ?? ['dsm', 'packages']); e.target.checked ? cur.add(k) : cur.delete(k); inst.updates = ['dsm', 'packages'].filter(x => cur.has(x)); } }), t);
        grid.append(...row('Updates', h('div', { style: { display: 'grid', gap: '6px' } }, U('dsm', 'Show when a DSM update is available'), U('packages', 'Show packages that have an update')), 'Needs an administrators-group user. Checked at most once an hour. If the account cannot read them, nothing is shown.')); }
      if (['sonarr', 'radarr', 'seerr'].includes(inst.type)) { const box = h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' } });
        const drawPin = () => { const has = pinnedKeys(inst).some(k => app.state.settings.pinned?.[k]);
          box.replaceChildren(h('span', { class: 'sm' }, has ? 'Your saved defaults' : 'Your last choices'), has ? h('button', { class: 'btn sm', type: 'button', onclick: async () => { const p = { ...(app.state.settings.pinned || {}) }; for (const k of pinnedKeys(inst)) delete p[k]; app.state.settings.pinned = p; await saveState(app.state); drawPin(); } }, 'Clear saved defaults') : null); };
        drawPin(); grid.append(...row('Search and add', box, 'Where the add and request forms start. Save defaults from the form with "Save as default". Until then they start from what you chose last time.')); }
      if (['sonarr', 'radarr', 'seerr', 'audiobookshelf'].includes(inst.type)) grid.append(...row('Posters', chk('posters', 'Show posters'), 'Loaded from your own server and cached on this device.'));
    }
    if (!autoGroup(inst.type)) grid.append(...row('Group', h('select', { class: 'field', onchange: e => { inst.group = e.target.value; } }, GROUPS.map(g => h('option', { value: g.key, selected: g.key === (inst.group || 'other') ? true : null }, g.name))), 'Decides its sidebar group and which ready-made dashboard (Media, Infrastructure, Acquire or Other) shows its link tile. Known services are placed automatically.'));
    if (inst.type === 'custom') grid.append(...row('Icon', iconPicker(inst), 'Pick a logo, or upload your own image. Uploads are resized small and stored with this service.'));
    grid.append(...row('Toolbar popup', toggle(inst.popup !== false, v => { inst.popup = v; }, ['Show', 'Hide'], 'Show in the toolbar popup'), 'Show this service in the toolbar popup. Order the list under General → Popup.'));
    const status = h('div', {});
    const need = () => [inst.url, inst.extUrl].filter(Boolean);
    const clean = () => sanitiseInstance({ ...inst, url: inst.url, extUrl: inst.extUrl });
    const test = h('button', { class: 'btn', onclick: async () => {
      const c = clean(); status.replaceChildren(msg('warn', 'Testing…'));
      if (!(await requestAccess([c.url]))) { status.replaceChildren(msg('bad', 'Host permission was not granted, so the extension cannot reach this address.')); return; }
      try { if (!SERVICES[c.type].widget) { const { ping } = await import('../lib/api.js'); status.replaceChildren((await ping(c)) ? msg('ok', 'Reachable.') : msg('bad', 'Could not reach this URL.')); return; }
        const d = await loadInstance(c); status.replaceChildren(msg('ok', 'Connected. ' + d.stats.map(s => `${s.k}: ${s.v}`).join(' · '))); }
      catch (e) { status.replaceChildren(msg('bad', e instanceof ApiError ? e.message : String(e.message || e))); }
    } }, 'Test connection');
    const save = h('button', { class: 'btn primary', onclick: async () => {
      const c = clean();
      if (!c.url) { status.replaceChildren(msg('bad', 'Choose a host first.')); return; }
      if (SERVICES[c.type].auth !== 'none' && !SERVICES[c.type].optionalKey && c.type !== 'pi-hole' && !c.key && !c.pass) { if (!confirm('No key or password entered. Save anyway?')) return; }
      await requestAccess([c.url]);
      const i = app.state.instances.findIndex(x => x.id === c.id);
      if (i >= 0) app.state.instances[i] = c; else { app.state.instances.push(c); const r = addToPresets(app.state, c); app.state.dashboards = r.dashboards; app.state.instances = r.instances; }
      reconcile(app.state);
      await saveState(app.state); app.rebuild(); app.go('#/settings');
    } }, 'Save');
    const btns = h('div', { class: 'btnrow' }, save, test, h('button', { class: 'btn', type: 'button', onclick: () => { if (existing && JSON.stringify(inst) !== JSON.stringify(existing) && !confirm('Discard your changes?')) return; if (existing && history.length > 1) history.back(); else app.go('#/settings'); } }, 'Cancel'), h('button', { class: 'btn', onclick: () => app.go('#/settings/new') }, 'Add another service'),
      !creating || app.state.instances.some(x => x.id === inst.id) ? h('button', { class: 'btn danger', onclick: async () => { if (!confirm(`Delete ${label(inst)}?`)) return; app.state.instances = app.state.instances.filter(x => x.id !== inst.id); reconcile(app.state); await saveState(app.state); app.rebuild(); app.go('#/settings'); } }, 'Delete') : null);
    out.append(h('div', { class: 'card' }, h('h3', {}, creating && !existing ? 'New ' + svc.name : label(inst)), svc.auth !== 'none' ? h('a', { class: 'sm', href: 'guide.html#' + inst.type, target: '_blank', rel: 'noopener', style: { display: 'inline-block', marginBottom: '8px' } }, 'Where to find this in the guide ↗') : null, grid, status, btns),
      app.state.instances.some(x => x.id === inst.id) && SERVICES[inst.type].widget ? h('p', { class: 'sm' }, h('a', { href: '#/diagnostics/' + inst.id }, 'Run full diagnostics for this service →')) : '',
      h('p', { class: 'sm muted' }, 'HTTPS servers with self-signed certificates must be trusted by your browser first: open the URL once in a tab and accept the certificate.'));
    return [out];
  }
  wrap.replaceChildren(...form(isNew));
  return wrap;
}

function heightCard(app) {
  const s = app.state.settings, save = async () => { await saveState(app.state); app.rebuild(false); };
  const limit = (key, presets, label, aria) => {
    const cur = Number(s[key]) || 0, custom = !presets.some(p => p[0] === cur);
    const num = h('input', { class: 'field', type: 'number', min: MIN_PX, max: MAX_PX, step: 10, 'aria-label': aria + ' in pixels', placeholder: 'px', value: custom ? cur : '', style: { width: '110px', display: custom ? '' : 'none' },
      onchange: async e => { const n = Math.round(+e.target.value); s[key] = n >= MIN_PX ? Math.min(MAX_PX, n) : 0; e.target.value = s[key] || ''; await save(); } });
    const sel = h('select', { class: 'field', 'aria-label': aria, style: { width: 'auto', minWidth: '170px' }, onchange: async e => {
      if (e.target.value === 'custom') { num.style.display = ''; num.focus(); return; }
      num.style.display = 'none'; num.value = ''; s[key] = +e.target.value; await save(); } },
      [...presets, ['custom', 'Custom…']].map(([v, t]) => h('option', { value: v, selected: (custom ? 'custom' : cur) == v ? true : null }, t)));
    return row(label, h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, sel, num, custom ? h('span', { class: 'sm muted' }, 'px') : null), null);
  };
  return h('div', { class: 'card' }, h('h3', {}, 'Widget height'), h('div', { class: 'sm muted', style: { margin: 0 } }, 'How widgets line up on a dashboard. Width is still S, M, L or XL in Edit layout. Limits are ignored while you edit a layout. A height you drag out on a widget in Edit layout overrides them for that widget.'),
    h('div', { class: 'lt' }, 'Layout'),
    h('div', { class: 'opts', role: 'radiogroup', 'aria-label': 'Layout' }, MODES.map(([v, t, d]) =>
      h('div', { class: 'opt' + ((s.heightMode === 'stretch' ? 'stretch' : 'stack') === v ? ' on' : ''), role: 'radio', tabindex: 0, 'aria-checked': (s.heightMode === 'stretch' ? 'stretch' : 'stack') === v, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') e.target.click(); },
        onclick: async () => { s.heightMode = v; await save(); app.go(location.hash || '#/settings'); } }, h('div', { style: { textAlign: 'left' } }, h('div', { class: 'ti' }, t), h('div', { class: 'su' }, d))))),
    h('div', { class: 'form' }, ...limit('minH', MIN_PRESETS, 'Minimum height', 'Minimum height'), ...limit('maxH', MAX_PRESETS, 'Maximum height', 'Maximum height')),
    h('div', { class: 'sm muted', style: { margin: 0 } }, 'Short widgets grow to the minimum. Taller ones stop at the maximum and scroll inside. If they clash, the maximum wins. Set both to the same value for fixed-height widgets.'));
}

export const SET_TABS = [['services', 'Services'], ['dashboards', 'Dashboards'], ['look', 'Look and feel'], ['popup', 'Toolbar popup'], ['diagnostics', 'Diagnostics'], ['security', 'Security and backup']];
export const tabHref = k => (k === 'security' ? '#/security' : k === 'diagnostics' ? '#/diagnostics' : '#/settings/' + k);
// "Logo · cyan" becomes the style on the first line and the colour on the second, so every option wraps the same way.
const twoLine = t => { const [a, b = ''] = t.split(' · '); return h('span', {}, h('div', { class: 'ti' }, a), h('div', { class: 'su' }, b)); };
export function generalPage(app, servicesCard, tab = 'services') {
  const s = app.state.settings, save = async () => { await saveState(app.state); app.rebuild(false); };
  const styles = [['logo', 'Logo · original colours'], ['logo-cyan', 'Logo · cyan'], ['mono', 'Monogram · brand colours'], ['mono-cyan', 'Monogram · cyan']];
  const sample = { type: 'sonarr' };
  const appearance = h('div', { class: 'card' }, h('h3', {}, 'Appearance'),
      h('div', { class: 'form' }, ...row('Theme', h('select', { class: 'field', onchange: async e => { s.theme = e.target.value; applyTheme(s.theme); await save(); } }, [['system', 'System (default)'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => h('option', { value: v, selected: s.theme === v ? true : null }, t))))),
      h('div', {}, h('div', { class: 'sm muted', style: { marginBottom: '6px' } }, 'Service icon style'),
        h('div', { class: 'opts', role: 'radiogroup' }, styles.map(([v, t]) => h('div', { class: 'opt' + (s.iconStyle === v ? ' on' : ''), role: 'radio', tabindex: 0, 'aria-checked': s.iconStyle === v, onclick: async () => { s.iconStyle = v; await save(); stay(); }, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') e.target.click(); } }, icon(sample, v, 24), icon({ type: 'plex' }, v, 24), icon({ type: 'custom', name: 'Gx' }, v, 24), twoLine(t))))),
      h('div', {}, h('div', { class: 'sm muted', style: { marginBottom: '6px' } }, 'Extension icon'),
        h('div', { class: 'opts', role: 'radiogroup', 'aria-label': 'Extension icon' }, APP_ICONS.map(({ key, name }) => h('div', { class: 'opt' + (appIconKey(s) === key ? ' on' : ''), role: 'radio', tabindex: 0, 'aria-checked': appIconKey(s) === key, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') e.target.click(); },
          onclick: async () => { s.appIcon = key; setAppIcon(s); refreshAppIcons(); await save(); stay(); } }, h('img', { src: `icons/app/${key}-48.png`, width: 32, height: 32, alt: '' }), twoLine(name))))));
  const behaviour = h('div', { class: 'card' }, h('h3', {}, 'Behaviour'),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: s.openInNewTab ? true : null, onchange: async e => { s.openInNewTab = e.target.checked; await save(); } }), 'Open service links in a new tab'),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: s.showCounts !== false ? true : null, onchange: async e => { s.showCounts = e.target.checked; await save(); app.rebuild(false); } }), 'Show counts on services in the sidebar and popup (the status dots always show)'),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: s.demo ? true : null, onchange: async e => { s.demo = e.target.checked; await save(); app.go('#/'); } }), 'Demo mode (show sample data instead of calling your servers)'));
  const layoutCard = h('div', { class: 'card' }, h('h3', {}, 'Services layout'), h('div', { class: 'sm muted', style: { margin: 0 } }, 'How services are grouped and ordered in the sidebar, toolbar popup and Settings.'),
      h('div', { class: 'lt' }, 'Grouping'),
      h('div', { class: 'opts', role: 'radiogroup', 'aria-label': 'Grouping' }, [[false, 'All together', 'One list.'], [true, 'Split into groups', 'Media, Infrastructure, Acquire and Other, each foldable. Custom links choose their group in their own settings.']].map(([v, t, d]) =>
        h('div', { class: 'opt' + (!!s.groupServices === v ? ' on' : ''), role: 'radio', tabindex: 0, 'aria-checked': !!s.groupServices === v, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') e.target.click(); },
          onclick: async () => { s.groupServices = v; await save(); stay(); } }, h('div', { style: { textAlign: 'left' } }, h('div', { class: 'ti' }, t), h('div', { class: 'su' }, d))))),
      h('div', { class: 'lt', style: { marginTop: '4px' } }, 'Order'),
      h('div', { class: 'opts', role: 'radiogroup', 'aria-label': 'Order' }, [['alpha', 'Alphabetical', 'By name, A to Z' + (s.groupServices ? ', within each group.' : '.')], ['custom', 'Custom', 'Drag services into your own order in the Services list below.']].map(([v, t, d]) =>
        h('div', { class: 'opt' + ((s.serviceOrder || 'alpha') === v ? ' on' : ''), role: 'radio', tabindex: 0, 'aria-checked': (s.serviceOrder || 'alpha') === v, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') e.target.click(); },
          onclick: async () => { s.serviceOrder = v; if (v === 'custom' && !s.customOrderSet) { app.state.popupOrder = orderedServices(app.state.instances, { serviceOrder: 'alpha' }).map(i => i.id); s.customOrderSet = true; } await save(); stay(); } }, h('div', { style: { textAlign: 'left' } }, h('div', { class: 'ti' }, t), h('div', { class: 'su' }, d))))));
  const go = app.go, stay = () => go(location.hash || '#/settings');
  const cards = { services: () => [servicesCard(), layoutCard, hostsCard(app)], dashboards: () => [dashboardsCard(app), heightCard(app)], look: () => [appearance, behaviour], popup: () => [popupCard(app)] };
  if (tab === 'security') return backupPage(app);
  const cur = cards[tab] ? tab : 'services';
  return h('div', { class: 'page' }, ...cards[cur]());
}

function iconPicker(inst) {
  const box = h('div', {}); let open = false, q = '';
  const draw = () => {
    const bar = h('div', { class: 'acts', style: { alignItems: 'center' } }, icon({ ...inst, type: 'custom' }, 'logo', 28),
      h('button', { class: 'btn sm', type: 'button', onclick: () => { open = !open; draw(); } }, open ? 'Close' : 'Choose icon…'),
      h('button', { class: 'btn sm', type: 'button', onclick: () => file.click() }, 'Upload…'),
      inst.icon ? h('button', { class: 'btn sm', type: 'button', onclick: () => { inst.icon = ''; draw(); } }, 'Remove') : null);
    const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', style: { display: 'none' }, onchange: async e => {
      const f = e.target.files[0]; if (!f) return;
      const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = Math.min(64 / img.width, 64 / img.height), w = img.width * r, hh = img.height * r; x.drawImage(img, (64 - w) / 2, (64 - hh) / 2, w, hh); inst.icon = c.toDataURL('image/png'); URL.revokeObjectURL(img.src); draw(); };
      img.onerror = () => alert("That file couldn't be read as an image."); img.src = URL.createObjectURL(f); } });
    const kids = [bar, file];
    if (open) {
      const list = h('div', { class: 'igrid' });
      const fill = () => list.replaceChildren(...LIB_ICONS.filter(([, n]) => n.toLowerCase().includes(q.toLowerCase())).map(([k, n]) => h('button', { type: 'button', class: 'igi' + (inst.icon === 'lib:' + k ? ' on' : ''), title: n, onclick: () => { inst.icon = 'lib:' + k; open = false; draw(); } }, h('img', { src: iconSrc('lib:' + k), width: 24, height: 24, alt: '' }), h('span', {}, n))));
      kids.push(h('input', { class: 'field', type: 'search', placeholder: 'Search icons', value: q, 'aria-label': 'Search icons', style: { marginTop: '8px' }, oninput: e => { q = e.target.value; fill(); } }), list); fill();
    }
    box.replaceChildren(...kids);
  };
  draw(); return box;
}
function hostsCard(app) {
  const card = h('div', { class: 'card' });
  const st = app.state, save = () => saveState(st);
  const commit = async (changedUrlsBefore) => { // services on a host follow it; ask for access to any new address
    applyHosts(st); await save();
    const fresh = st.instances.filter(i => i.hostId).map(i => i.url).filter(u => !changedUrlsBefore.includes(u));
    if (fresh.length) { try { await requestAccess(fresh); } catch { /* shown as a connection error until allowed */ } }
  };
  let draft = false;
  const draw = () => {
    const hosts = st.settings.hosts || [], used = h => st.instances.filter(i => i.hostId === h.id);
    const err = h('div', { class: 'sm', style: { color: 'var(--danger-text)', minHeight: '0' }, role: 'alert' });
    const row = host => {
      const name = h('input', { class: 'field', value: host.name, 'aria-label': 'Host name', style: { flex: '1 1 140px' }, onchange: async e => { host.name = e.target.value.trim().slice(0, 40) || host.address; await save(); draw(); } });
      const addr = h('input', { class: 'field', value: host.address, 'aria-label': 'Host address', placeholder: '192.168.1.20 or name.local', style: { flex: '1 1 180px' }, onchange: async e => {
        const v = e.target.value.trim().replace(/^[a-z]+:\/\//i, '').replace(/[\/:?#].*$/, '');
        if (!/^[\w.-]+$/.test(v)) { err.textContent = 'Use an IP address or host name only, with no scheme, port or path.'; e.target.value = host.address; return; }
        const before = st.instances.map(i => i.url); host.address = v; if (host.name === '' ) host.name = v; await commit(before); draw();
      } });
      const n = used(host).length;
      return h('div', { class: 'item', style: { padding: '4px 0', flexWrap: 'wrap', gap: '6px' } }, name, addr,
        h('span', { class: 'sm muted', style: { minWidth: '78px' } }, n ? `${n} service${n === 1 ? '' : 's'}` : 'Not used'),
        h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Remove host ' + host.name, onclick: async () => {
          if (n && !confirm(`Remove ${host.name}? ${n} service${n === 1 ? '' : 's'} will keep the address they have now but stop following this host.`)) return;
          st.settings.hosts = hosts.filter(x => x !== host); applyHosts(st); await save(); draw(); } }, 'Remove'));
    };
    const draftRow = () => {
      const name = h('input', { class: 'field', placeholder: 'Name, e.g. Docker VM', 'aria-label': 'Host name', style: { flex: '1 1 140px' } });
      const addr = h('input', { class: 'field', placeholder: 'Address, e.g. 192.168.1.10', 'aria-label': 'Host address', style: { flex: '1 1 180px' }, onchange: async e => {
        const v = e.target.value.trim().replace(/^[a-z]+:\/\//i, '').replace(/[\/:?#].*$/, '');
        if (!/^[\w.-]+$/.test(v)) { err.textContent = 'Use an IP address or host name only, with no scheme, port or path.'; return; }
        st.settings.hosts = [...hosts, { id: uid(), name: name.value.trim().slice(0, 40) || v, address: v }]; draft = false; await save(); draw(); } });
      queueMicrotask(() => (name.value ? addr : name).focus());
      return h('div', { class: 'item', style: { padding: '4px 0', flexWrap: 'wrap', gap: '6px' } }, name, addr,
        h('button', { class: 'btn sm', type: 'button', onclick: () => { draft = false; draw(); } }, 'Cancel'));
    };
    // Column headings use the same flex sizes as the rows, and invisible stand-ins for the right-hand items, so they line up.
    const heads = () => h('div', { class: 'item lt', style: { padding: '0', flexWrap: 'wrap', gap: '6px' }, 'aria-hidden': 'true' }, h('span', { style: { flex: '1 1 140px' } }, 'Name'), h('span', { style: { flex: '1 1 180px' } }, 'Address'),
      h('span', { style: { minWidth: '78px' } }), h('button', { class: 'btn sm', type: 'button', tabindex: '-1', style: { visibility: 'hidden' } }, 'Remove'));
    const sug = hostSuggestions(st.instances, hosts).slice(0, 6);
    card.replaceChildren(h('h3', {}, 'Hosts'), h('div', { class: 'sm muted', style: { margin: 0 } }, 'Save the machines your services run on, such as a Docker VM or a NAS. A service can then use a host plus a port, and moving a machine is one change here. The extension can\'t scan your network, so addresses come from what you enter.'),
      ...(hosts.length || draft ? [h('div', { class: 'list' }, heads(), hosts.map(row), draft ? draftRow() : null)] : []), err,
      ...(sug.length ? [h('div', { class: 'lt', style: { marginTop: '4px' } }, 'Already in use'), h('div', { class: 'list' }, sug.map(x => h('div', { class: 'item', style: { padding: '4px 0', gap: '8px' } },
        h('div', { class: 'tx' }, h('div', { class: 'ti' }, x.address), h('div', { class: 'su wrap' }, x.instances.map(label).join(', '))),
        h('button', { class: 'btn sm', type: 'button', disabled: hosts.length >= MAX_HOSTS ? true : null, onclick: async () => {
          const host = { id: uid(), name: x.address, address: x.address }; st.settings.hosts = [...hosts, host];
          for (const i of x.instances) { try { const u = new URL(i.url); i.hostId = host.id; i.scheme = u.protocol === 'https:' ? 'https' : 'http'; i.port = u.port; i.path = cleanPath(u.pathname); } catch { /* leave as is */ } }
          applyHosts(st); await save(); draw(); } }, 'Save as host'))))] : []),
      h('div', {}, h('button', { class: 'btn', type: 'button', disabled: hosts.length >= MAX_HOSTS || draft ? true : null, onclick: () => { draft = true; draw(); } }, '+ Add host')));
  };
  draw(); return card;
}
function dashboardsCard(app) {
  const card = h('div', { class: 'card' });
  const draw = () => {
    const others = (app.state.dashboards || []).some(d => !d.hidden), shownAll = allShown(app.state);
    const newDashboard = async () => {
      if ((app.state.dashboards || []).length >= MAX_DASHBOARDS) { alert(`You can have up to ${MAX_DASHBOARDS} extra dashboards.`); return; }
      const name = (prompt('Name for the new dashboard', '') || '').trim().slice(0, 30); if (!name) return;
      const d = { id: uid(), name, layout: { order: [], hidden: [], sizes: {} } };
      app.state.dashboards = [...(app.state.dashboards || []), d]; reconcile(app.state); app.state.settings.lastDash = d.id; await saveState(app.state);
      app.pendingEdit = d.id; app.rebuild(); app.go('#/');
    };
    const bulk = async on => {
      let st = app.state;
      for (const p of PRESETS) { const r = setPreset(st, p.key, on); if (r.error) { alert(r.error); break; } st = { ...st, dashboards: r.dashboards, instances: r.instances }; }
      app.state.dashboards = st.dashboards; app.state.instances = st.instances; reconcile(app.state); await saveState(app.state); draw(); app.rebuild(false);
    };
    const allRow = h('div', { class: 'item', style: { padding: '6px 0' } }, h('span', { style: { width: '20px', display: 'inline-flex', justifyContent: 'center' }, 'aria-hidden': 'true' }, '▦'),
      h('div', { class: 'tx' }, h('div', { class: 'ti' }, 'All'), h('div', { class: 'su wrap' }, 'One widget for each service. It stays showing while no other dashboard is, so there is always one to open.')),
      toggle(shownAll, async v => {
        if (!v && !others) { alert('Switch on another dashboard first, so there is one left to open.'); draw(); return; }
        app.state.settings.hideAll = !v; await saveState(app.state); draw(); app.rebuild(false);
      }, ['Show', 'Hide'], 'All dashboard'));
    const autoRow = h('div', { class: 'item', style: { padding: '6px 0' } }, h('span', { style: { width: '20px' } }),
      h('div', { class: 'tx' }, h('div', { class: 'ti' }, 'Create dashboards as I add services'), h('div', { class: 'su wrap' }, 'Adding a service makes the ready-made dashboard it belongs to (Media, Infrastructure, Acquire, Updates or Other) if you do not have it yet, so it has somewhere to show. New installs start with this on and All hidden.')),
      toggle(!!app.state.settings.autoDashboards, async v => { app.state.settings.autoDashboards = v; await saveState(app.state); draw(); }, ['On', 'Off'], 'Create dashboards as I add services'));
    const openOn = () => {
      const opts = [['last', 'Last used'], ...dashboardList(app.state, app.instances()).map(d => [d.id, d.name])], cur = opts.some(o => o[0] === app.state.settings.openOn) ? app.state.settings.openOn : 'last';
      return h('div', { class: 'item', style: { padding: '6px 0', gap: '8px' } }, h('div', { class: 'tx' }, h('div', { class: 'ti' }, 'Open on'), h('div', { class: 'su wrap' }, 'The dashboard Labhub starts on in a new tab. If it is hidden or deleted, the first one in the sidebar is used.')),
        h('select', { class: 'field', 'aria-label': 'Open on', style: { width: 'auto', minWidth: '140px' }, onchange: async e => { app.state.settings.openOn = e.target.value; await saveState(app.state); } }, opts.map(([v, t]) => h('option', { value: v, selected: v === cur ? true : null }, t))));
    };
    const rows = PRESETS.map(p => h('div', { class: 'item', style: { padding: '6px 0' } }, svg(p.icon, 20),
      h('div', { class: 'tx' }, h('div', { class: 'ti' }, p.name), h('div', { class: 'su wrap' }, p.blurb)),
      toggle(isPresetShown(app.state.dashboards, p.key), async v => {
        const r = setPreset(app.state, p.key, v);
        if (r.error) { alert(r.error); draw(); return; }
        app.state.dashboards = r.dashboards; app.state.instances = r.instances; reconcile(app.state); await saveState(app.state); draw(); app.rebuild(false);
      }, ['Show', 'Hide'], p.name + ' dashboard')));
    card.replaceChildren(h('div', { class: 'btnrow', style: { justifyContent: 'space-between', alignItems: 'center' } }, h('h3', { style: { margin: 0 } }, 'Dashboards'), h('span', { class: 'btnrow' }, h('button', { class: 'btn sm primary', type: 'button', onclick: newDashboard }, '+ New dashboard'), h('button', { class: 'btn sm', type: 'button', onclick: () => bulk(true) }, 'Show all'), h('button', { class: 'btn sm', type: 'button', onclick: () => bulk(false) }, 'Hide all'))), h('div', { class: 'sm muted', style: { margin: 0 } }, 'Switch on a ready-made dashboard. Show fills it with your matching services; Hide removes it from the sidebar and popup but keeps its layout. Show all and Hide all apply to the ready-made ones. A ready-made dashboard has Reset to preset in its Edit layout if you want its default layout back. Add your own with the + beside Dashboards in the sidebar.'), openOn(), autoRow, h('div', { class: 'list' }, allRow, ...rows));
  };
  draw(); return card;
}
function popupCard(app) {
  const card = h('div', { class: 'card' });
  const draw = () => {
    const list = orderedServices(app.state.instances, app.state.settings, app.state.popupOrder), save = () => saveState(app.state);
    const rowFn = i => h('div', { class: 'item', style: { padding: '4px 0' } }, icon(i, app.state.settings.iconStyle, 20), h('div', { class: 'tx' }, h('div', { class: 'ti' }, label(i))),
      toggle(i.popup !== false, async v => { i.popup = v; await save(); }, ['Show', 'Hide'], label(i) + ' in popup'));
    card.replaceChildren(h('h3', {}, 'Toolbar popup'), h('div', { class: 'sm muted', style: { margin: 0 } }, 'The window that opens when you click the extension icon in the browser toolbar. Choose which services get a link there. They use the same grouping and order as the sidebar.'), ...(list.length ? groupedLists(app.state.settings, list, 'pop-', rowFn, { redraw: draw, save }) : [h('div', { class: 'muted' }, 'No services yet.')]));
  };
  draw(); return card;
}

export function backupPage(app) {
  const exp = h('div', {}), imp = h('div', {});
  let includeKeys = false, pass = '';
  const pw = h('input', { class: 'field', type: 'password', placeholder: 'Passphrase', style: { display: 'none', maxWidth: '280px' }, autocomplete: 'new-password', oninput: e => { pass = e.target.value; } });
  const exportCard = h('div', { class: 'card' }, h('h3', {}, 'Export backup'), h('p', { class: 'sm muted', style: { margin: 0 } }, `Saves settings, layout and services to ${backupFileName(new Date(0)).replace(/\d{4}-\d\d-\d\d/, 'yyyy-mm-dd')}.`),
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', onchange: e => { includeKeys = e.target.checked; pw.style.display = includeKeys ? '' : 'none'; } }), 'Include API keys and passwords (encrypted with a passphrase)'), pw, exp,
    h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', onclick: async () => {
      try { const b = await buildBackup(app.state, { includeKeys, passphrase: pass });
        const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' })), download: backupFileName() }); document.body.append(a); a.click(); a.remove();
        exp.replaceChildren(msg('ok', 'Backup saved.' + (includeKeys ? ' Keep the passphrase safe; it cannot be recovered.' : ' API keys were not included, so re-enter them after importing.'))); }
      catch (e) { exp.replaceChildren(msg('bad', e.message)); } } }, 'Export backup')));
  let file = null, mode = 'merge', ipass = '';
  const importCard = h('div', { class: 'card' }, h('h3', {}, 'Import backup'),
    h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Backup file', onchange: e => { file = e.target.files[0]; } }),
    h('div', { class: 'btnrow' }, h('label', { class: 'chk' }, h('input', { type: 'radio', name: 'mode', checked: true, onchange: () => { mode = 'merge'; } }), 'Merge with current setup'), h('label', { class: 'chk' }, h('input', { type: 'radio', name: 'mode', onchange: () => { mode = 'replace'; } }), 'Replace current setup')),
    h('input', { class: 'field', type: 'password', placeholder: 'Passphrase (if the backup includes keys)', style: { maxWidth: '320px' }, autocomplete: 'off', oninput: e => { ipass = e.target.value; } }), imp,
    h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', onclick: async () => {
      if (!file) { imp.replaceChildren(msg('bad', 'Choose a backup file first.')); return; }
      try { const b = JSON.parse(await file.text()); const r = await applyBackup(app.state, b, { mode, passphrase: ipass });
        app.state.settings = r.settings; app.state.instances = r.instances; app.state.layout = r.layout; app.state.dashboards = r.dashboards; app.state.popupOrder = r.popupOrder; await saveState(app.state); app.rebuild();
        imp.replaceChildren(msg('ok', `Imported ${r.added} service${r.added === 1 ? '' : 's'}.`), h('div', { class: 'btnrow', style: { marginTop: '8px' } }, h('button', { class: 'btn', onclick: async () => { const ok = await requestAccess(r.instances.flatMap(i => [i.url])); imp.append(msg(ok ? 'ok' : 'warn', ok ? 'Access granted to all service addresses.' : 'Some addresses were not granted.')); } }, 'Grant access to all')));
      } catch (e) { imp.replaceChildren(msg('bad', e.message)); } } }, 'Import backup')));
  return h('div', { class: 'page' }, lockCard(app), exportCard, importCard);
}
// Optional passphrase lock for saved keys and passwords. The passphrase is never stored and cannot be recovered.
function lockCard(app) {
  const card = h('div', { class: 'card' }), out = h('div', {});
  const pass = (label, auto) => h('input', { class: 'field', type: 'password', placeholder: label, 'aria-label': label, autocomplete: auto, style: { maxWidth: '280px' } });
  const run = async fn => { out.replaceChildren(); try { await fn(); } catch (e) { out.replaceChildren(msg('bad', e.message)); } };
  const checkNew = (a, b) => { if (a.length < 8) throw new Error('Use at least 8 characters.'); if (a !== b) throw new Error('The two passphrases do not match.'); };
  function draw() {
    if (!app.state.lock) {
      const a = pass('New passphrase', 'new-password'), b = pass('Repeat passphrase', 'new-password');
      card.replaceChildren(h('h3', {}, 'Lock saved keys and passwords'),
        h('p', { class: 'sm muted', style: { margin: 0 } }, 'Encrypts every API key, username and password Labhub has saved with a passphrase. You enter it once each time the browser starts, and Labhub stays unlocked until you close the browser. While locked, Labhub and the toolbar popup show an unlock box and the toolbar badge pauses. The passphrase is never stored and cannot be recovered; if you forget it you can reset the lock, which deletes the saved credentials.'),
        a, b, h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', onclick: () => run(async () => { checkNew(a.value, b.value); await enableLock(app.state, a.value); draw(); out.replaceChildren(msg('ok', 'Lock is on. Your keys and passwords are now stored encrypted.')); }) }, 'Turn on lock')), out);
    } else {
      card.replaceChildren(h('h3', {}, 'Lock saved keys and passwords'), h('div', { class: 'status ok', role: 'status' }, 'On. Your keys and passwords are stored encrypted, and Labhub is unlocked until you close the browser.'),
        h('div', { class: 'btnrow' },
          h('button', { class: 'btn', onclick: async () => { await lockNow(); location.reload(); } }, 'Lock now'),
          h('button', { class: 'btn', onclick: () => change() }, 'Change passphrase'),
          h('button', { class: 'btn danger', onclick: () => off() }, 'Turn off lock')), out);
    }
  }
  function change() {
    const o = pass('Current passphrase', 'current-password'), a = pass('New passphrase', 'new-password'), b = pass('Repeat new passphrase', 'new-password');
    card.replaceChildren(h('h3', {}, 'Change passphrase'), o, a, b, h('div', { class: 'btnrow' },
      h('button', { class: 'btn primary', onclick: () => run(async () => { checkNew(a.value, b.value); await changeLock(app.state, o.value, a.value); draw(); out.replaceChildren(msg('ok', 'Passphrase changed.')); }) }, 'Change passphrase'),
      h('button', { class: 'btn', onclick: draw }, 'Cancel')), out);
  }
  function off() {
    const o = pass('Current passphrase', 'current-password');
    card.replaceChildren(h('h3', {}, 'Turn off lock'), h('p', { class: 'sm muted', style: { margin: 0 } }, 'Your keys and passwords go back to being stored unencrypted.'), o, h('div', { class: 'btnrow' },
      h('button', { class: 'btn danger', onclick: () => run(async () => { await disableLock(app.state, o.value); draw(); out.replaceChildren(msg('ok', 'Lock is off.')); }) }, 'Turn off lock'),
      h('button', { class: 'btn', onclick: draw }, 'Cancel')), out);
  }
  draw(); return card;
}
