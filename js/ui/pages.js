// Help pages laid out like IAM Toolkit and Runbook Recorder: a plain document for the guide and What's new, a dialog for About.
import { h } from './dom.js';
import { appIconSrc } from '../lib/appicon.js';
import { CHANGELOG, VERSION } from '../lib/changelog.js';
import { SERVICES } from '../lib/services.js';

// **bold** and `code` in plain strings, built as DOM nodes (no innerHTML).
const rich = text => String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map(p => p.startsWith('**') ? h('b', {}, p.slice(2, -2)) : p.startsWith('`') ? h('code', {}, p.slice(1, -1)) : p);
const p = t => h('p', {}, rich(t));
const ul = items => h('ul', {}, items.map(i => h('li', {}, rich(i))));
const title = t => h('h1', { class: 'dochead' }, h('img', { src: appIconSrc(48), 'data-appicon': 48, alt: '', width: 28, height: 28 }), t);

export function guidePage(anchor) {
  const doc = h('div', { class: 'doc' }, title('Labhub: user guide'),
    p('A dashboard for your self-hosted media and home stack that runs entirely in your browser. It only talks to the addresses you add.'),
    h('h2', {}, 'Getting started'),
    ul(['Open **Settings** from the menu at the bottom of the sidebar, go to **Settings → General → Add service or instance**, pick the type and enter its local URL (and an API key where needed).', 'The browser asks permission to reach that address. This is what allows widgets to load.', 'Use **Test connection**, then **Save**. The widget appears on the dashboard.', 'No services yet? Turn on **Demo mode** under General to see sample data.']),
    h('h2', {}, 'Finding your way around'),
    p('The sidebar lists your services (a dot shows whether each is reachable, and a number shows its badge count). The cog menu at the bottom holds Settings, the User guide, What\'s new and About, and the button beside the version collapses the sidebar.'),
    ul(['**Find:** press `Ctrl K` (`⌘ K` on a Mac) or `/` on any page, and press `Alt+Shift+L` anywhere in the browser to open Labhub (change it on the browser\'s extension shortcuts page), or use the Find button at the top of the sidebar. Type part of a name, use the arrow keys and press Enter. Dashboards switch to that dashboard, services open their own page, and Settings entries open that settings page. Esc closes it.', '**Keys 1 to 9** switch between dashboards.', '**Local and external URLs:** widgets use the local URL. If you also set an external URL, links open that instead, so the same dashboard works at home and away. Widgets still need a route to the local address.']),
    h('h2', {}, 'Dashboards'),
    ul(['The **Dashboards** list in the sidebar switches dashboards; add your own with **+ New dashboard** in Settings → General → Dashboards. Click a heading to fold or unfold its list; a folded heading shows how many items it holds. **All** is built in. Turn on the ready-made **Media**, **Acquire** (search and add, requests, queues, Prowlarr) and **Infrastructure** dashboards under Settings → General → Dashboards, or make your own.', 'A custom dashboard starts empty. In **Edit layout**, pick widgets from **Add widget** (the ready-made dashboards only offer their own group; custom dashboards offer everything); **Add all** adds every widget for a service.', 'The same widget can be on several dashboards. Removing it from one never touches the others, and unticking it in the service\'s settings removes it everywhere.', 'All shows one widget per service by default. Extra focused widgets wait in its Hidden widgets list.', 'Rename or delete your own dashboards from Edit layout; deleting never touches your services. The ready-made ones cannot be renamed or deleted (hide them under Settings → General → Dashboards instead) but have **Reset to preset**, which rebuilds one from the current preset.']),
    h('h2', {}, 'Widgets'),
    h('h3', {}, 'Overview and focused widgets'),
    p('Every widget a service offers, such as Overview, Queue, Upcoming or Stats, is available from **Add widget** on a dashboard, so you choose where each one goes. Each is sized, moved and hidden separately, and they all share one refresh. **Search and add** is a widget you can put on any dashboard (or open with `Ctrl K`, Search and add a title). It adds straight to Sonarr or Radarr, where you choose the root folder, quality profile, monitoring, series type, tags and whether to start a search; your last choices are remembered. Switch to Seerr to send a one-click request instead, or to Prowlarr to search your indexers for a specific release and Grab it (it goes to the download client set up in Prowlarr, not through Sonarr or Radarr). Adding needs **Controls** turned on for that service. Under **Hosts** in General settings, save machines like a Docker VM or a NAS once, then pick a host and port when adding a service.'),
    h('h3', {}, 'Upcoming (Sonarr + Radarr)'),
    p('Tick **Upcoming (Sonarr + Radarr)** on one or more Sonarr and Radarr services to get a single widget that merges their upcoming episodes and movies by date. Switch between **List** and **Posters** in the widget header; the choice is remembered. Filter by **Both | TV | Film** and by days ahead (7, 14, 30 or all). Every widget also has a refresh button in its header. Add it to a dashboard from Edit layout.'),
    h('h3', {}, 'Service health'),
    p('Sonarr and Radarr widgets show the warnings the service reports about itself, such as an indexer or download client it can\'t reach, and nothing when all is well. Diagnostics lists the same messages per service.'),
    h('h3', {}, 'Controls'),
    ul(['Turn on **Allow actions from this widget** in a service\'s settings. It is off by default, so widgets stay read-only.', 'Actions that remove, stop or unlock something ask for confirmation first. The result appears on the widget for a few seconds.', 'The key or token you entered needs permission for the action. Home Assistant long-lived tokens have full access, so only use controls on a browser profile you trust.', 'Proxmox and Synology are read-only.']),
    h('h2', {}, 'Edit layout'),
    ul(['Click **Edit layout** in the toolbar.', 'Drag the handle to reorder, use **S**, **M** or **L** to resize (or drag a widget\'s right edge), drag its bottom edge to set a height (it snaps level with neighbouring widgets; double-click the edge or press Delete to go back to automatic), and the eye button (or the cross on a custom dashboard) to hide or remove a widget.', 'Hidden widgets wait in the list at the bottom; click one to bring it back. On a custom dashboard the **Add widget** list brings widgets back.', '**Done** saves, **Cancel** discards, **Reset layout** restores the default order and sizes.']),
    h('h2', {}, 'Services'),
    h('h3', {}, 'Where to find keys'),
    h('ul', {}, Object.entries(SERVICES).filter(([, s]) => s.hint).map(([k, s]) => h('li', { id: 'guide-' + k }, rich(`**${s.name}:** ${s.hint}`)))),
    h('h3', {}, 'Synology'),
    p('Create a dedicated DSM user with 2-step verification off and use it here. DSM only allows system and storage info for administrators-group users on most versions, so give it the least access that still works and a unique password. The widget logs in on each refresh and logs out again. It can also show when a DSM update or a package update is available; choose which in the service\'s settings. Counts appear in the stats row, and the **Updates** widget (from Add widget) lists them. Both need an administrators-group user, and are checked at most once an hour.'),
    h('h3', {}, 'Dockhand'),
    p('Create an API token in Dockhand (1.0.26 or newer) and paste it as the token. With no environment ID the widget adds up every Docker environment on that Dockhand host. Add one instance per host.'),
    h('h3', {}, 'UniFi'),
    p('Create an API key in the Network app (**Integrations → Create New API Key**; copy it straight away, it is only shown once) and use your console address over HTTPS (the form ticks Use HTTPS for you). The widget shows devices, clients, a **Network** view (clients and devices at a glance) and an **Internet** view with online status, live traffic and the gateway\'s latest speed test. Internet shows live Mbps from the gateway at each refresh (set the refresh in the service\'s settings; 15 seconds is the fastest) and the last speed test underneath. Run a speed test in UniFi to fill in the speed test numbers. Devices and clients use the official API; Internet status and the speed test come from the older health endpoint, which the same key can read on UniFi OS. If a part is missing, **Run full diagnostics for this service** shows which call failed. A self-signed certificate must be trusted by the browser first.'),
    h('h3', {}, 'Link-only services'),
    p('Grimmory and custom links appear as small link tiles. They wait in the Add widget list on All, and show automatically on the Media, Infrastructure, Acquire or Other dashboard that matches their group. Grimmory shows a widget when you give it a username and password.'),
    h('h2', {}, 'Toolbar popup and badge'),
    ul(['The popup has a button for each dashboard, which opens the full dashboard with that one selected, and direct links to each service\'s own page.', 'Choose which services appear there, and their order, under **Settings → General → Toolbar popup**.', 'Tick **Toolbar badge** on a service to add its count (queue size, pending requests, active streams) to the extension badge and to its link in the popup. Badges refresh every 5 minutes.']),
    h('h2', {}, 'Backup and moving browsers'),
    p('**Backup → Export backup** saves a JSON file with your services, dashboards, layout and settings. Tick the key option to include API keys, encrypted with a passphrase you choose. On the new browser use **Import backup**, then **Grant access to all**.'),
    h('h2', {}, 'Diagnostics'),
    p('Open **Diagnostics** from the cog menu and press **Run all**, or **Check** on one service (each service\'s settings page also links here). Each service is loaded once as the dashboard does, and you see whether it was reached, how long it took, the exact error with a hint, and the checks it passed. **Copy** on a service, or **Copy full report**, gives a redacted summary (service types, status codes and field names, no names, addresses or keys) to share when something looks wrong.'),
    h('h2', {}, 'Self-signed certificates'),
    p('Open the service address in a normal tab once and accept the certificate. The extension then reaches it. Plain `http://` addresses on your LAN work without this.'),
    h('h2', {}, 'Privacy'),
    p('Settings, keys and cached posters stay in this browser. The extension only talks to the addresses you add. Posters come from your Sonarr and Radarr servers, not from TMDB or TVDB.'));
  if (anchor) setTimeout(() => { const t = [...doc.querySelectorAll('[id]')].find(e => e.id === 'guide-' + anchor); if (t) { t.scrollIntoView({ block: 'center' }); t.classList.add('flash'); } }, 60);
  return doc;
}

export function whatsNewPage() {
  return h('div', { class: 'doc narrow' }, title("What's new"), ...CHANGELOG.flatMap(c => [
    h('h2', {}, 'Version ' + c.version, h('small', {}, c.date + (c.version === VERSION ? ' · installed' : '') + (c.title ? ' · ' + c.title : ''))),
    h('ul', {}, c.items.map(i => h('li', {}, i)))]));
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
