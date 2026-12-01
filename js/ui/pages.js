// Help pages laid out like IAM Toolkit and Runbook Recorder: a plain document for the guide and What's new, a dialog for About.
import { h } from './dom.js';
import { appIconSrc } from '../lib/appicon.js';
import { CHANGELOG, VERSION } from '../lib/changelog.js';
import { SERVICES } from '../lib/services.js';
import { SETUP } from '../lib/guide.js';

// **bold** and `code` in plain strings, built as DOM nodes (no innerHTML).
const rich = text => String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map(p => p.startsWith('**') ? h('b', {}, p.slice(2, -2)) : p.startsWith('`') ? h('code', {}, p.slice(1, -1)) : p);
const p = t => h('p', {}, rich(t));
const ul = items => h('ul', {}, items.map(i => h('li', {}, rich(i))));
const title = t => h('h1', { class: 'dochead' }, h('img', { src: appIconSrc(48), 'data-appicon': 48, alt: '', width: 28, height: 28 }), t);

const sec = (id, t, ...kids) => [h('h2', { id: 'guide-' + id }, t), ...kids];
export const GUIDE_TOC = [['start', 'Getting started'], ['around', 'Finding your way around'], ['dashboards', 'Dashboards'], ['widgets', 'Widgets'], ['edit', 'Edit layout'], ['search', 'Search and add'], ['lists', 'Long lists and filters'], ['services', 'Setting up each service'], ['settings', 'Settings'], ['popup', 'Toolbar popup and badge'], ['security', 'Security and backup'], ['trouble', 'When something is not working'], ['privacy', 'Privacy']];
export const guideServices = () => { const e = Object.entries(SERVICES).filter(([k]) => k !== 'custom').sort((a, b) => a[1].name.localeCompare(b[1].name)); return [...e, ['custom', SERVICES.custom]]; };
export function guidePage() {
  const doc = h('div', { class: 'doc' },
    p('A dashboard for your self-hosted media and home stack that runs entirely in your browser. It only talks to the addresses you add.'),
    sec('start', 'Getting started',
      ul(['Open **Settings** from the bottom of the sidebar, go to the **Services** tab and choose **Add service or instance**. Pick the type and enter its local URL (and a key or login where needed). Each service\'s entry below says where to find it.', 'The browser asks permission to reach that address. This is what allows widgets to load.', 'Use **Test connection**, then **Save**. The widget appears on the dashboard.', 'No services yet? Turn on **Demo mode** under Settings → Look and feel to see sample data.'])),
    sec('around', 'Finding your way around',
      p('The sidebar lists your services (a coloured dot shows whether each is reachable, and a number shows its badge count). The **Settings** button at the bottom opens Settings, the **Help** button beside it opens What\'s new, the User guide (Ctrl-click or middle-click to open it in a new tab) and About, and shows the version number. The button at the right collapses the sidebar.'),
      ul(['**Find:** press `Ctrl K` (`⌘ K` on a Mac) or `/` on any page, or use the Find button at the top of the sidebar. `Alt+Shift+L` opens Labhub from anywhere in the browser (change it on the browser\'s extension shortcuts page). Type part of a name, use the arrow keys and press Enter. Dashboards switch to that dashboard, services open their own page, and Settings entries open that tab. Esc closes it.', '**Keys 1 to 9** switch between dashboards.', '**Local and external URLs:** widgets use the local URL. If you also set an external URL, links open that instead, so the same dashboard works at home and away. Widgets still need a route to the local address.'])),
    sec('dashboards', 'Dashboards',
      ul(['The **Dashboards** list in the sidebar switches dashboards. Click a heading to fold or unfold its list; a folded heading shows how many items it holds.', 'On a new install, adding a service creates the ready-made dashboard it belongs to and hides **All**; **Settings → Dashboards → Create dashboards as I add services** controls that. **All** is built in and shows one widget per service. Extra focused widgets wait in its Hidden widgets list.', 'Turn on the ready-made **Media**, **Acquire** (search and add, requests, queues, Prowlarr), **Infrastructure**, **Updates** and **Other** dashboards under **Settings → Dashboards**, or make your own with **+ New dashboard**. **Open on** chooses which dashboard Labhub starts on.', 'A service you add later is placed at the end of each ready-made dashboard it belongs to, without moving or resizing anything already there; custom dashboards are never changed.', 'A custom dashboard starts empty. In Edit layout, pick widgets from **Add widget** (the ready-made dashboards only offer their own group; custom dashboards offer everything); **Add all** adds every widget for a service.', 'The same widget can be on several dashboards. Removing it from one never touches the others, and unticking it in the service\'s settings removes it everywhere.', 'Rename or delete your own dashboards from Edit layout; deleting never touches your services. The ready-made ones cannot be renamed or deleted (hide them under Settings → Dashboards instead) but have **Reset to preset**, which rebuilds one from the current preset.'])),
    sec('widgets', 'Widgets',
      p('A service can offer several widgets, such as Overview, Queue, Upcoming, Stats, Containers or Series. Each is sized, moved and hidden separately, and they all share one refresh. Every widget has a refresh button and the age of its data in the header.'),
      h('h3', {}, 'Upcoming (Sonarr + Radarr)'),
      p('Tick **Upcoming (Sonarr + Radarr)** on one or more Sonarr and Radarr services to get a single widget that merges their upcoming episodes and movies by date. Switch between **List** and **Posters** in the widget header; the choice is remembered. Filter by **Both | TV | Film** and by days ahead (7, 14, 30 or all). Posters come from your Sonarr and Radarr servers.'),
      h('h3', {}, 'Updates (Dockhand, Synology, UniFi)'),
      p('Tick **Updates** on Dockhand, Synology and UniFi services to get one widget listing updates for the apps themselves: Dockhand\'s own image, DSM and its packages, and UniFi devices with a firmware update. Rows are grouped by service name, so two Dockhands stay separate. Long lists are collapsed into one row with a count (Synology apps, and Containers under each Dockhand), with a few names under it; click the service name to jump to its own Updates widget (on this dashboard if it is here, otherwise on the Updates dashboard, otherwise the service\'s own page). Each service has its own section with when it was last checked (Synology\'s check is cached for an hour). A service that cannot be read shows an error row, and one that is up to date shows a green Up to date row, listed last. The ready-made **Updates** dashboard puts this widget above each Dockhand\'s Updates list, then the Synology Updates list and the UniFi Firmware list. These lists show only what needs action: pending containers, pending DSM and package updates, and devices with a firmware update or that are offline, with a short line when everything is up to date.'),
      h('h3', {}, 'Controls'),
      ul(['Turn on **Allow actions from this widget** in a service\'s settings. It is off by default, so widgets stay read-only.', 'Actions that remove, stop, update or unlock something ask for confirmation first. The result appears on the widget for a few seconds.', 'The key or token you entered needs permission for the action. Each service\'s entry below lists what its controls do.', 'Proxmox, Synology and UniFi are read-only.']),
      h('h3', {}, 'Status and errors'),
      ul(['When a service cannot be read, the widget keeps its size and shows a small red pill in the header: **Error**, **Sign-in** or **Timeout**. The last data stays visible but dimmed. Click the pill for the reason and a **Retry** button. A widget that has never loaded shows the message in its body.', '**Settings → Services** shows each service\'s local and external address, a pill for each service (Online, Unavailable, Sign-in or Timeout) with the reason under its address and a **Check** button that runs its diagnostics, and the toolbar popup puts a red dot on a tile that cannot be read. These use the last refresh, so they add no requests.', 'Sonarr, Radarr and Prowlarr also show the warnings the service reports about itself, such as an indexer or download client it cannot reach, and nothing when all is well.'])),
    sec('edit', 'Edit layout',
      ul(['Click **Edit layout** in the toolbar.', 'Drag the handle to reorder. Resize with **S** (a third of the width), **M** (half), **L** (two-thirds, which sits beside an S widget) or **XL** (full width), or drag a widget\'s right edge. Below 1100px wide, L and XL are both full width.', 'Drag a widget\'s bottom edge to set a height; it snaps level with neighbouring widgets. Double-click the edge or press Delete to go back to automatic, or use **Reset heights** to clear every height you set on this dashboard. **Settings → Dashboards → Widget height** sets the default behaviour.', 'The eye button (or the cross on a custom dashboard) hides or removes a widget. Hidden widgets wait in the list at the bottom; click one to bring it back.', '**Done** saves, **Cancel** discards, **Reset layout** restores the default order and sizes.'])),
    sec('search', 'Search and add',
      p('**Search and add** is a widget you can put on any dashboard, or open with `Ctrl K` and a title. It needs **Allow actions** turned on for the service it adds to.'),
      ul(['**Sonarr and Radarr** add the title directly. **Add** sends it at once with your saved or last-used root folder, quality profile, monitoring, series type, tags and search choice (the first time, before anything is saved, it opens the form instead). **Options** opens the full form for that title.', '**Seerr** sends a request instead. Open **Options** to choose the server, quality profile, root folder and, for a series, which seasons.', '**Prowlarr** searches your indexers for a specific release and **Grab** sends it to the download client set up in Prowlarr, not through Sonarr or Radarr.', 'Your last choices are remembered. **Save as default** pins the current choices for that service (and for TV and film separately on Seerr); a pinned default is used instead of the last choices. Edit or clear them under **Search and add** in the service\'s settings, where **Edit defaults** shows the real folders and profiles from the service.', 'Results load eight at a time; **Show more** loads the next page, up to 40.'])),
    sec('lists', 'Long lists and filters',
      p('Three lists have a filter row and scroll when they are long: Dockhand containers, Nginx Proxy Manager hosts and Grimmory series. Each has status chips with a count (hidden when the count is zero) and a box that matches the name or address. Dockhand also has a stack picker. The chip and stack are remembered per widget; the text in the box is not.')),
    sec('services', 'Setting up each service',
      p('Every service needs its address, and most need a key or a login. The sign-in line comes first in each entry, then what the widget shows. Link tiles and custom links have no key.'),
      ...guideServices().map(([k, s]) => { const g = SETUP[k] || {};
        return h('div', { class: 'svcdoc', id: 'guide-' + k }, h('h3', {}, s.name, s.port ? h('span', { class: 'port' }, ' · port ' + s.port) : null),
          s.hint ? p('**Sign in:** ' + s.hint) : s.auth === 'basic' ? p('**Sign in:** a username and password.') : null,
          g.shows ? p('**Shows:** ' + g.shows) : null, g.controls ? p('**Controls:** ' + g.controls) : null, g.extra ? p(g.extra) : null); })),
    sec('settings', 'Settings',
      ul(['**Services:** your services with their status, Services layout (grouping and order in the sidebar, popup and Settings) and Hosts (machines you save once, such as a Docker VM or a NAS, then pick a host and port when adding a service).', '**Dashboards:** the dashboard list, which one Labhub opens on, **Create dashboards as I add services**, and Widget height.', '**Look and feel:** theme, service icon style, the extension icon, opening links in a new tab, whether services show a count in the sidebar and popup (the status dots always show), and Demo mode.', '**Toolbar popup:** which services get a link in the popup and their order.', '**Diagnostics:** check one service or all of them and copy a redacted report.', '**Security and backup:** lock saved keys, export and import.'])),
    sec('popup', 'Toolbar popup and badge',
      ul(['The popup has an Open Labhub button at the top, which opens the dashboard you used last, and direct links to each service\'s own page.', 'Choose which services appear there, and their order, under **Settings → Toolbar popup**.', 'Tick **Toolbar badge** on a service to add its count (queue size, pending requests, active streams) to the extension badge and to its link in the popup. Badges refresh every 5 minutes.'])),
    sec('security', 'Security and backup',
      p('**Lock saved keys and passwords** (same page) encrypts every API key, username and password Labhub has saved with a passphrase. Once you turn it on, Labhub and the toolbar popup ask for the passphrase the first time you open them after the browser starts, and stay unlocked until the browser closes. While locked, the toolbar badge pauses. **Lock now** locks straight away. The passphrase is never stored and cannot be recovered: **Forgot the passphrase?** on the unlock screen resets the lock and deletes the saved credentials, keeping your services, layout and dashboards.'),
      p('**Settings → Security and backup → Export backup** saves a JSON file with your services, dashboards, layout and settings. Tick the key option to include API keys and passwords, encrypted with a passphrase you choose. On the new browser use **Import backup**, then **Grant access to all** so the browser allows each service address again.')),
    sec('trouble', 'When something is not working',
      ul(['**Diagnostics:** open **Settings → Diagnostics** and press **Run all**, or **Check** on one service (a failing service in Settings → Services has a **Check** button, and each service\'s settings page also links here). Each service is loaded once as the dashboard does, and you see whether it was reached, how long it took, the exact error with a hint, and the checks it passed. **Copy** on a service, or **Copy full report**, gives a redacted summary (service types, status codes and field names, no names, addresses or keys) to share.', '**Error, "check the URL, certificate and host permission":** the browser could not connect. Check the address and port, that the service is running, and that the browser has been given access to that exact address (a different port needs its own permission). Opening the service\'s settings and pressing **Test connection** asks for it.', '**Sign-in:** the key, token, username or password was refused. Check it, and for logins that two-step verification is off for that user.', '**Timeout:** the service answered too slowly or not at all. It may be busy, asleep or on another network.', '**Self-signed certificates:** open the service address in a normal tab once and accept the certificate. The extension then reaches it. Plain `http://` addresses on your LAN work without this.', '**A service shows data that looks old:** the header shows its age. Press the refresh button, or **Refresh all** on the dashboard.'])),
    sec('privacy', 'Privacy',
      p('Settings, keys and cached posters stay in this browser, in the browser profile\'s extension storage. Keys and passwords are unencrypted unless you turn on the passphrase lock (Settings → Security and backup). The extension only talks to the addresses you add. There are no analytics and no third parties. Posters are loaded from the addresses your services give: Sonarr and Radarr use the artwork links they return, and Seerr uses its own image proxy. If a Seerr poster cannot be loaded that way, Labhub falls back to TMDB\'s public image server, the one exception to talking only to your own addresses.')));
  return doc;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const niceDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : d || ''; };
export const NEW_SHOWN = 5;
// One card per version; the latest few are open and the rest wait behind a button.
export function whatsNewPage() {
  const card = c => h('div', { class: 'card rel' }, h('div', { class: 'relhd' }, h('span', { class: 'relv' }, c.version), c.title ? h('span', { class: 'relt' }, c.title) : null,
    c.version === VERSION ? h('span', { class: 'chip pill pill-acc' }, 'Installed') : null, h('span', { class: 'reld' }, niceDate(c.date))), h('ul', {}, c.items.map(i => h('li', {}, i))));
  const page = h('div', { class: 'page' }, ...CHANGELOG.slice(0, NEW_SHOWN).map(card));
  if (CHANGELOG.length > NEW_SHOWN) {
    const old = CHANGELOG.slice(NEW_SHOWN).map(card);
    let open = false;
    const more = h('button', { class: 'btn', type: 'button', style: { alignSelf: 'flex-start' }, onclick: () => {
      open = !open;
      if (open) more.before(...old); else { old.forEach(c => c.remove()); page.scrollIntoView?.({ block: 'start' }); }
      more.textContent = open ? 'Hide older versions' : `Show older versions (${old.length})`;
    } }, `Show older versions (${old.length})`);
    page.append(more);
  }
  return page;
}

// About is a dialog opened from the menu, as in IAM Toolkit.
export function openAbout() {
  let dlg = document.getElementById('about');
  if (!dlg) {
    dlg = h('dialog', { id: 'about', class: 'about', 'aria-label': 'About' },
      h('div', { class: 'aboutHead' }, h('img', { src: appIconSrc(128), 'data-appicon': 128, alt: '' }), h('div', {}, h('h2', {}, 'Labhub'), h('div', { class: 'hint' }, `Version ${VERSION} · Updated ${CHANGELOG[0].date}`))),
      h('p', {}, 'Built by Daniel Silver.'),
      h('p', {}, 'Works in Chrome, Edge and Firefox. Everything runs locally in your browser and it only talks to the addresses you add.'),
      h('p', {}, 'Service icons are from the dashboard-icons and selfh.st icon projects (see licenses/ and NOTICE in the package).'),
      h('div', { class: 'line' }, h('span', { class: 'spacer' }), h('button', { class: 'btn primary', type: 'button', onclick: () => dlg.close() }, 'Close')));
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    document.body.append(dlg);
  }
  if (!dlg.open) dlg.showModal();
}
