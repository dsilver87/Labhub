export const VERSION = '0.49.1';
export const CHANGELOG = [
  { version: '0.49.1', date: '2026-11-30', title: 'UniFi live traffic in Kbps', items: ['UniFi Internet\'s Down now and Up now show small rates in Kbps (like the UniFi portal) instead of rounding to 0 or 0.1 Mbps. Under 10 Mbps they have one decimal, from 10 up they are whole Mbps, and each tile now carries its unit.'] },
  { version: '0.49.0', date: '2026-11-30', title: 'Synology free space', items: ['Each Synology volume now shows free space to two decimals ("85.44 GB free of 20.90 TB") instead of used space, and the footer adds the total free across volumes.','A volume that is 99% full or more shows its percentage to two decimals (99.60%) instead of rounding up to 100%.'] },
  { version: '0.48.0', date: '2026-11-30', title: 'Tidier widget footers', items: ['The Updated time moved from the bottom of every widget to the header, next to the refresh button (for example "38s"; hover for the full text). Widgets are a row shorter.','UniFi Internet now shows the ISP and IP on one line and the last speed test on the next.','UniFi Network\'s footer is now a status line ("All devices online · no firmware updates", or what is offline or needs an update). The site name only appears if your console has more than one site, and the gateway model is gone.'] },
  { version: '0.47.0', date: '2026-11-30', title: 'Fewer UniFi widgets', items: ['UniFi is down from six widgets to four: Devices, Clients, Internet and Network.','Internet now combines live and speed test: the tiles show live Down now and Up now (or the last speed test if the gateway does not report live traffic), and the line underneath gives the last speed test and when it ran. The separate Traffic widget is gone.','Network (Clients, Wi-Fi, Wired and Devices online, with the site name, gateway model and firmware updates) takes the place of Stats, so an existing UniFi Stats widget becomes it in place.'] },
  { version: '0.46.0', date: '2026-11-30', title: 'UniFi Traffic widget', items: ['New UniFi Traffic widget (Add widget): Status, Down now, Up now and Ping, as live Mbps from the gateway at each refresh. The Internet widget keeps showing the last speed test. Live figures are a snapshot at the service\'s refresh interval (1 minute by default, 15 seconds at the fastest), not a real-time graph.'] },
  { version: '0.45.1', date: '2026-11-30', title: 'UniFi speed test from the gateway', items: ['The UniFi Internet widget now also reads the gateway\'s latest speed test from its device record and uses whichever result is newer, so a speed test you run shows up with when it ran.','Diagnostics for UniFi now shows what each speed test source returned.'] },
  { version: '0.45.0', date: '2026-11-30', title: 'UniFi Internet and Network widgets', items: ['The UniFi Internet widget no longer shows 0 when the gateway has not run a speed test. Down and Up show live traffic (labelled Down now and Up now) when the gateway reports it, otherwise a dash, and Ping falls back to the gateway\'s latency. Speed test results are used as before once there is one.','New UniFi Network widget (Add widget): Clients, Wi-Fi, Wired and Devices online, with the site name, gateway model, offline devices and firmware updates underneath.'] },
  { version: '0.44.0', date: '2026-11-30', title: 'Resize widgets by their edges', items: ['In Edit layout, drag a widget\'s bottom edge to set its height. It snaps level with the bottom of neighbouring widgets, so a tall widget can match two stacked ones. Double-click the edge, or press Delete on it, to go back to automatic height. With the edge focused, the up and down arrow keys change the height in steps (hold Shift for bigger steps).','Drag a widget\'s right edge to change its width; it snaps to S, M or L.','A widget with a set height scrolls inside if its content is taller, with the header kept in view. A set height overrides the minimum and maximum in Settings → General → Widget height. Reset layout clears all of them.'] },
  { version: '0.43.1', date: '2026-11-30', title: 'Edit layout matches live', items: ['In Edit layout, widgets are now the same height as on the live dashboard. The Updated line is kept, and the action buttons and Upcoming filters keep their space (hidden) instead of disappearing.'] },
  { version: '0.43.0', date: '2026-11-30', title: 'Widget height', items: ['New Widget height card in Settings → General. Layout: Stack (default) lets each widget be as tall as its content with the next one tucking in underneath, so a long widget can have short ones beside it. Stretch makes widgets in a row match the tallest.', 'Optional Minimum height and Maximum height (preset sizes or a custom value). Short widgets grow to the minimum; taller ones stop at the maximum and scroll inside, with the header kept in view. Set both the same for fixed-height widgets. Limits are ignored while you edit a layout.'] },
  { version: '0.42.0', date: '2026-11-30', title: 'Cancel on the service form', items: ['The form for an existing service now has a Cancel button. It goes back to where you came from (the dashboard if you opened it from a widget\'s cog, Settings if you opened it from the list) and asks before discarding unsaved changes.'] },
  { version: '0.41.0', date: '2026-11-30', title: 'Synology Updates widget', items: ['The Synology widget no longer lists updates, so it stays compact. Its stats row shows separate OS updates and App updates counts when something is pending.', 'New Synology · Updates widget (add it from Add widget): an OS section with the DSM version available, and an Apps section listing every package with its old and new version. It says when everything is up to date.'] },
  { version: '0.40.0', date: '2026-11-30', title: 'Even widget rows', items: ['Widgets in the same row now match the height of the tallest one, so a row of small widgets lines up. The Updated line stays at the bottom of each widget.'] },
  { version: '0.39.0', date: '2026-11-30', title: 'UniFi setup fixes', items: ['The UniFi key hint and the guide now point to Network → Integrations → Create New API Key. The old path (Settings → Control Plane) was wrong.', 'New UniFi services default to HTTPS, which UniFi OS needs. HTTP could never connect.'] },
  { version: '0.38.0', date: '2026-11-30', title: 'Ready-made dashboards are fixed', items: ['Media, Infrastructure, Acquire and Other no longer have Rename or Delete in Edit layout. Hide them under Settings → General → Dashboards instead. They keep Reset to preset.', 'Your own dashboards keep Rename and Delete.'] },
  { version: '0.37.0', date: '2026-11-30', title: 'Synology updates', items: ['The Synology widget now shows when a DSM update is available and which installed packages have an update, in an Updates list and an Updates count.', 'Choose what to show under the service\'s settings: DSM updates, package updates, or both. Both are on by default.', 'Needs an administrators-group user. Checked at most once an hour, and nothing is shown if the account cannot read them.'] },
  { version: '0.36.0', date: '2026-11-30', title: 'Search results: badges, filter and order', items: ['Search and add results now carry the same TV / Film badge as Upcoming.', 'Filter results by All, TV or Films, hide titles already in your library, and order them by Relevance, Newest, Oldest, Name or Rating. Your choices are saved and used next time, in the widget and in Ctrl K.'] },
  { version: '0.35.0', date: '2026-11-30', title: 'Add things from Settings, cleaner links', items: ['Services and dashboards are now added only from Settings. The + buttons in the sidebar are gone, and Settings → General → Dashboards has a + New dashboard button.', 'Cancel, Save and Delete on a service now return to Settings, not the dashboard.', 'The Add service form links to the user guide for that service (where to find its key). Every user guide link opens in a new tab so your place is kept.', 'Widget headers: the service name is now the link to the service, replacing the separate Open link, and a cog opens that service\'s settings.', 'Open service links in a new tab is on by default for new installs. Your existing choice is kept.'] },
  { version: '0.34.0', date: '2026-11-30', title: 'Clearer Synology problems', items: ['Synology login errors now say what to do: 402 (permission denied or blocked IP), 401 (account disabled), 407 (blocked IP), expired password and enforced 2-factor. 401 used to be shown as a bad password.', 'A volume that is not healthy now shows a clear amber or red label (Needs attention, Degraded, Crashed) and a message under the stats, and a volume that is 95% full or more shows its percentage in amber.'] },
  { version: '0.33.0', date: '2026-11-29', title: 'Open on', items: ['New Open on setting in Settings → General → Dashboards: choose which dashboard Labhub starts on in a new tab, or keep Last used. If the one you pick is hidden or deleted, the first dashboard in the sidebar is used.'] },
  { version: '0.32.0', date: '2026-11-29', title: 'Centred settings', items: ['Settings pages are now centred in the window at a fixed width, so wide and ultrawide screens no longer have a blank strip down the right.', 'The Hosts card has Name and Address headings above its columns.', 'The Dashboards card points to Reset to preset in Edit layout.'] },
  { version: '0.31.0', date: '2026-11-29', title: 'Hide All, Show all, new Acquire icon', items: ['You can now hide the All dashboard from Settings → General → Dashboards. It stays showing while no other dashboard is, so there is always one to open, and the new tab, popup and number keys follow the dashboards you have.', 'Show all and Hide all buttons turn the ready-made dashboards on or off together. They never touch your own dashboards.', 'Acquire has a new icon, a magnifier with a plus, so it is not confused with the Find box.'] },
  { version: '0.30.0', date: '2026-11-29', title: 'Fixed dashboard order', items: ['Ready-made dashboards now always sit in the same order in the sidebar and popup: Media, Infrastructure, Acquire, Other. Dashboards you make yourself come after them, in the order you made them. Before, the order depended on when you switched each one on.'] },
  { version: '0.29.0', date: '2026-11-29', title: 'Reset to preset', items: ['Ready-made dashboards (Media, Acquire, Infrastructure, Other) have a Reset to preset button in Edit layout. It rebuilds the dashboard from the current preset using your services, so you no longer need to switch it off, delete it and switch it on again to pick up changes.'] },
  { version: '0.28.0', date: '2026-11-29', title: 'Downloads is now Acquire', items: ['The ready-made Downloads dashboard is now called Acquire, since it covers finding, requesting and grabbing as well as downloading. A dashboard you already switched on is renamed automatically.'] },
  { version: '0.27.0', date: '2026-11-29', title: 'Downloads dashboard', items: ['New ready-made Downloads dashboard (Settings → General → Dashboards): Search and add, Seerr requests, Sonarr and Radarr queues, NZBGet and SABnzbd, and Prowlarr.', 'New Media dashboards no longer include those queues and downloaders, so nothing appears twice. A Media dashboard you already have keeps its layout; switch Media off, delete it and switch it on again to get the new one. Downloads is only a dashboard, so your services stay under Media in the sidebar.'] },
  { version: '0.26.0', date: '2026-11-29', title: 'Prowlarr filters from your indexers', items: ['The Prowlarr search filters now come from your indexers: only the categories they support (including sub-categories such as TV › Anime), an indexer picker to search just one, and a Torrent/Usenet choice that only shows if you have both. If Prowlarr cannot supply the list, the standard categories are used.'] },
  { version: '0.25.0', date: '2026-11-29', title: 'Prowlarr search', items: ['Search and add now has a Prowlarr option: search your indexers for a specific release, filter by category or Torrent/Usenet, and see indexer, size, age and seeders. Grab sends a release to the download client set up in Prowlarr (not through Sonarr or Radarr) and needs Controls turned on for Prowlarr.', 'Prowlarr gets the Search and add widget, and Ctrl K finds it too.'] },
  { version: '0.24.0', date: '2026-11-29', title: 'Search and add', items: ['New Search and add widget, also on Ctrl K: search for a show or movie and add it to Sonarr or Radarr with your choice of root folder, quality profile, monitoring, series type, season folders, tags and start search. Your last choices are remembered.', 'Or switch to Seerr to request a title in one click. Adding needs Controls turned on for the service.'] },
  { version: '0.23.0', date: '2026-11-29', title: 'Keyboard reordering', items: ['Custom service order can be changed from the keyboard: focus a drag handle and press Alt+Up or Alt+Down.', 'Alt+Shift+L now switches to Labhub if it is already open instead of opening another tab.'] },
  { version: '0.22.0', date: '2026-11-29', title: 'Shortcut, accessibility, release checks', items: ['Alt+Shift+L opens Labhub from anywhere in the browser (change it on the browser\'s extension shortcuts page).', 'Add service has a Cancel button, and the host row no longer shows a stray "null".', 'Backup files are now named labhub-backup-<date>.json. Older backups still restore.', 'Icon-only buttons and unlabelled fields now get accessible names for screen readers, and the current sidebar item is marked for assistive tech.'] },
  { version: '0.21.0', date: '2026-11-29', title: 'Now called Labhub, saved hosts', items: ['Services now pick a saved host instead of typing a URL: choose a host, a port and optionally HTTPS and a path, or add a host right there. Existing services get hosts made from their addresses automatically the first time.', 'Settings are reordered so Hosts, Services layout and Services sit together. A new host starts with empty boxes showing grey hints, and is saved once you enter an address.', 'The theme choice now reads System (default) instead of Follow system.', 'New Hosts card in Settings: save the machines your services run on (for example a Docker VM and a NAS), then pick a host and a port when adding a service. Change a host\'s address once and every service on it follows. Addresses already in use are suggested with a Save as host button.', 'A service\'s form no longer has widget checkboxes. Every widget a service offers is available from Add widget on a dashboard, so you choose where it goes in one place.', 'Nginx Proxy Manager\'s sign-in field is now labelled Email.', 'The extension is now called Labhub. Pick its icon under Settings → Appearance: a dark rack with play, pause and stop buttons (the default), the same on cyan, or the tile grid in navy or cyan. It changes the toolbar icon, the sidebar and popup headers and the tab icon. Backups made in earlier versions still restore, and new backups are named labhub-<date>.json.'] },
  { version: '0.19.0', date: '2026-11-29', title: 'Grouped popup, service order and Settings', items: ['New Order option under Services layout: Alphabetical (the default) or Custom. Custom shows drag handles in the Services list in Settings, within each group when grouping is on. The sidebar, toolbar popup and Settings all use the same order, so the popup no longer has its own.','Split into groups now also groups the toolbar popup and the Services and Toolbar popup cards in Settings, with the same headings as the sidebar. The Sidebar card is now called Services layout.','Card headings in Settings use the sidebar heading style, and long dashboard descriptions wrap.'] },
  { version: '0.18.1', date: '2026-11-29', title: 'Nginx Proxy Manager', items: ['New Nginx Proxy Manager service: proxy hosts (disabled or failing ones first), certificates and how soon they expire, with warnings for expired or soon-to-expire certificates. It signs in with an NPM user email and password.'] },
  { version: '0.18.0', date: '2026-11-29', title: 'Unraid, Uptime Kuma, Tailscale and Immich', items: ['New Unraid service: array state and usage, disk health and temperatures, CPU and RAM, and parity check progress. Needs the Unraid API (Unraid 7.2 or newer).', 'New Uptime Kuma service: how many monitors are up or down, with the down ones listed first.', 'New Tailscale service: your devices and whether they are online, client updates, and keys that have expired or expire soon.', 'New Immich service: library totals, disk use and background job status. Library totals need an admin API key.'] },
  { version: '0.17.0', date: '2026-11-28', title: 'Jellyfin', items: ['New Jellyfin service: who is watching now, and what was recently added, with Streams, Recently added and Stats widgets. It uses a Jellyfin API key and sits under Media.'] },
  { version: '0.16.0', date: '2026-11-28', title: 'UniFi, Other dashboard and link tiles', items: ['New UniFi service: devices, clients, and an Internet widget with online status and the latest speed test. It uses a UniFi API key and sits under Infrastructure.', 'New Other dashboard preset, so the three ready-made dashboards match the three sidebar groups.', 'Custom links can now have an icon: pick from about 50 bundled homelab logos or upload your own image.', 'Custom links and Grimmory now have a small link tile that shows on the dashboard matching their group. Custom links choose that group in their settings.'] },
  { version: '0.15.1', date: '2026-11-28', title: 'Media dashboard layout', items: ['New Sidebar section in Settings: show services all together or split into groups. Split services sit under Media, Infrastructure and Other sub-headings that fold. Known services are placed automatically; custom links get a Sidebar group choice. The combined Upcoming widget now shows both the Sonarr and Radarr logos. Turning on the Media dashboard now gives one combined Upcoming widget, then Stats and Queue widgets for Sonarr and Radarr, instead of their Overviews, so upcoming items are not repeated. The Overviews are still on All and in Add widget. An existing Media dashboard keeps its layout; turn Media off, delete it, and on again to get the new one.'] },
  { version: '0.15.0', date: '2026-11-28', title: 'Service health from Sonarr and Radarr', items: [
    'Sonarr and Radarr widgets now show the warnings the service reports about itself (for example an indexer or download client it cannot reach), in the Overview and Stats widgets. Nothing shows when there are none. The toolbar badge counts warnings and errors too.',
    'Diagnostics shows the service health for each Sonarr and Radarr: no issues, or its own messages. Copied reports include only the level and check name, not the message text, because messages can contain indexer or folder names.'] },
  { version: '0.14.1', date: '2026-11-28', title: 'Diagnostics timestamps', items: ['Each diagnostics row shows when it was checked, and copied reports carry the date, time and timezone of the report and of every check.'] },
  { version: '0.14.0', date: '2026-11-28', title: 'Diagnostics per service', items: [
    'Each service row has its own Check (or Check again) and Copy buttons, so you can re-test or share one service without running the rest. Run all and Copy full report are still at the top.',
    'Failed services open their request list automatically; passing ones stay collapsed.',
    'A service\'s settings page links to its diagnostics and runs the check straight away.'] },
  { version: '0.13.3', date: '2026-11-28', title: 'Toolbar popup heading', items: ['The card in General is now simply called Toolbar popup.'] },
  { version: '0.13.2', date: '2026-11-28', title: 'Clearer popup heading', items: ['The Popup card in General is now called Toolbar popup, and says what the popup is. The per-service switch is labelled Toolbar popup too.'] },
  { version: '0.13.1', date: '2026-11-28', title: 'Wording', items: ['Settings and the User guide no longer mention tabs or the old add rows; they point at the sidebar.'] },
  { version: '0.13.0', date: '2026-11-28', title: 'Diagnostics and refresh on return', items: [
    'New Diagnostics page (cog menu): Run checks loads each service once and shows whether it was reached, how long it took, the exact error with a hint, and a list of passed and failed checks. Each request lists its path and the field names that came back.',
    'Copy report produces a redacted summary (service types, status codes and field names only, no names, addresses or keys) that is safe to share when something needs fixing.',
    'When you come back to the tab, any widget whose data is older than its refresh interval refreshes straight away instead of showing stale numbers until the next timer.'] },
  { version: '0.12.1', date: '2026-11-28', title: 'Sidebar headings like IAM Toolkit', items: ['The whole Dashboards and Services heading is the fold button (no chevron). A folded section dims its label and shows its item count, and the tooltip reads Fold or Unfold with the count.', 'In the collapsed sidebar the headings become thin separator lines between the groups.'] },
  { version: '0.12.0', date: '2026-11-28', title: 'Collapsible sidebar sections', items: [
    'The Dashboards and Services headings fold and unfold (click the heading). Your choice is remembered. A folded Dashboards section still shows the dashboard you have open.',
    'A + at the end of each heading adds a dashboard or a service, replacing the New dashboard and Add service rows. When the whole sidebar is collapsed, expand it to use the + buttons.'] },
  { version: '0.11.1', date: '2026-11-28', title: 'Dashboards in the sidebar', items: [
    'Dashboards now live in the sidebar under a Dashboards heading (All, Media, Infrastructure, your own, then New dashboard) and the tab row is gone. The page title shows the open dashboard.',
    'Your own dashboards show their first letter when the sidebar is collapsed; Media and Infrastructure keep their icons.'] },
  { version: '0.11.0', date: '2026-11-28', title: 'Media and Infrastructure dashboards', items: [
    'Settings → General → Dashboards has Media and Infrastructure, each with its own icon and a Show | Hide switch.',
    'Show creates the dashboard with your matching services already on it (Media also gets the combined Upcoming widget, and turns it on for your Sonarr and Radarr). Hide removes it from the tabs and popup and keeps its layout for next time.',
    'The icons also appear on the dashboard tabs and the popup buttons. Your own dashboards (+) work as before.'] },
  { version: '0.10.0', date: '2026-11-28', title: 'Refresh buttons and Upcoming filters', items: [
    'Every widget has a small refresh button in its header, so you can refresh one service without reloading the whole dashboard. It spins while loading.',
    'The combined Upcoming widget has filters: Both | TV | Film, and Next 7, 14 or 30 days (or All loaded). Both choices are remembered.',
    'Sonarr now loads 30 days of upcoming episodes (it was 7). Its own widget still shows the next 7 days and the Upcoming 7d count is unchanged.'] },
  { version: '0.9.1', date: '2026-11-28', title: 'Upcoming list alignment', items: ['In the combined Upcoming list, the TV and Film tags sit in their own column and the dates are right-aligned in another, so everything lines up.'] },
  { version: '0.9.0', date: '2026-11-28', title: 'Combined Upcoming widget', items: [
    'New widget: Upcoming (Sonarr + Radarr). Tick it under Widgets on one or more Sonarr and Radarr services to get one list of upcoming episodes and movies, merged by date.',
    'Switch between List and Posters in the widget header. The choice is remembered. Each entry is tagged TV or Film.',
    'It sits in the Hidden widgets list on All and in Add widget on custom dashboards, so you choose where it goes.',
    'The User guide, What\'s new and About now look like the ones in IAM Toolkit. About opens as a dialog from the menu.'] },
  { version: '0.8.0', date: '2026-11-28', title: 'Find box (Ctrl K)', items: [
    'The sidebar Find box is now a button, like in IAM Toolkit. Press Ctrl K (⌘ K on a Mac) or / anywhere to open it, type to filter, use the arrow keys and Enter to go.',
    'It finds dashboards (switches to that tab), services (opens their own page), the settings pages, and each service\'s settings.',
    'The sidebar no longer filters its list as you type: the Find box replaces that.'
  ] },
  { version: '0.7.5', date: '2026-11-28', title: 'Sidebar matches IAM Toolkit', items: [
    'The sidebar now follows IAM Toolkit: a Settings button with the gear at the bottom (its menu opens upwards, with a divider under Settings), the version beside it, and a collapse button on the right. The gear and its menu stay available when the sidebar is collapsed.',
    'Service rows use the same highlighted style with a cyan bar on the left, and the sidebar uses the shared widths.'
  ] },
  { version: '0.7.4', date: '2026-11-28', title: 'Matches IAM Toolkit and Runbook Recorder', items: [
    'Colours, buttons, fields, switches, the menu and the update dot now come from the same shared stylesheet as IAM Toolkit and Runbook Recorder, so all three look alike in light and dark.',
    'The S / M / L size control and the Show | Hide switch use the shared segmented control.',
    'Fixed: Edit layout on the All dashboard showed a stray "nullnull" in the toolbar.'
  ] },
  { version: '0.7.3', date: '2026-11-28', title: 'Show / Hide switch', items: [
    'Popup visibility is now a Show | Hide switch with a cyan active side, in General → Popup and on each service\'s settings page.'
  ] },
  { version: '0.7.2', date: '2026-11-28', title: 'Choose and order popup services', items: [
    'New Popup card under Settings → General: tick which services get a link in the toolbar popup and drag them into your order.',
    'Each service\'s settings page also has a Show in the toolbar popup tick.',
    'Backups include the popup order. New services are added to the end of the list.'
  ] },
  { version: '0.7.1', date: '2026-11-28', title: 'Dashboards in the popup', items: [
    'The toolbar popup now has a button for each dashboard (All, Media, Infrastructure…) that opens the full dashboard on that tab. The one you used last is highlighted.',
    'Below them are direct links to each service\'s own page, with its badge count where it has one.',
    'The three summary counts were removed: per-service counts on the links say more.'
  ] },
  { version: '0.7.0', date: '2026-11-28', title: 'Multiple dashboards', items: [
    'Dashboards are now tabs along the top: All, plus any you add with the + button, such as Media and Infrastructure. The tab you used last opens next time, and the keys 1 to 9 switch between them.',
    'Each custom dashboard holds only the widgets you add to it, with its own order and sizes. The same widget can sit on several dashboards and still shares one refresh. Add all widgets for a service in one click from the Add widget list in Edit layout.',
    'All works as before: reorder, resize and hide. It now shows one widget per service automatically (the Overview, or the first focused widget). Extra focused widgets wait in its Hidden widgets list until you add them.',
    'Removing a widget from a dashboard only affects that dashboard. Unticking a widget in a service\'s settings removes it everywhere. Dashboards can be renamed and deleted from Edit layout.',
    'Backups include your dashboards. Your existing layout becomes All, and older backups still import.'
  ] },
  { version: '0.6.0', date: '2026-11-28', title: 'Focused widgets', items: [
    'Each service can now have focused widgets alongside the combined Overview: for example Sonarr Upcoming, Queue and Stats, Dockhand Containers, or NZBGet Queue.',
    'Pick them under Widgets on a service\'s settings page. All widgets of a service share one refresh, so there are no extra requests.',
    'Every widget has its own size, position and visibility in Edit layout, and its own entry in the Hidden widgets tray. Stats widgets default to small.',
    'Controls follow the widget: queue and container buttons sit on those widgets, and top-level buttons stay on the Overview. Pi-hole pause buttons are also on its Stats widget.',
    'Existing layouts are kept as they are.'
  ] },
  { version: '0.5.1', date: '2026-11-28', title: 'SABnzbd', items: [
    'New SABnzbd service: speed, remaining size, ETA, queue with progress, and free disk space.',
    'SABnzbd controls (off by default): pause and resume, speed limits, and pause, resume or delete queue items.'
  ] },
  { version: '0.5.0', date: '2026-11-28', title: 'Interactive controls', items: [
    'New per-service "Allow actions from this widget" switch. Controls are off by default, and destructive actions ask for confirmation. After saving a service, the result of each action shows on the widget.',
    'Home Assistant: toggle lights, switches and covers, run scripts and scenes, press buttons, lock and unlock.',
    'Pi-hole: pause blocking for 5 or 30 minutes and re-enable it (v5 and v6), with a paused state in the widget.',
    'NZBGet: pause and resume, speed limits, and pause, resume or delete queue items.',
    'Sonarr and Radarr: search missing, RSS sync, refresh, and remove items from the queue (new Queue list).',
    'Dockhand: start, stop, restart and update containers, and check for image updates. Containers with problems are listed first.',
    'Prowlarr: test all indexers and sync apps. Tautulli: stop a stream.',
    'Seerr approve and decline now also sit behind the controls switch. Turn it on for Seerr to keep them.',
    'Proxmox and Synology stay read-only.'
  ] },
  { version: '0.4.0', date: '2026-11-28', title: 'Dockhand widget', items: [
    'New Dockhand widget: running containers, pending image updates and unhealthy containers, per environment or for one environment ID.',
    'Uses a Dockhand API token (Dockhand 1.0.26 or newer), or no token if authentication is off. Add one instance per Dockhand host.',
    'Dockhand updates and unhealthy containers count towards the toolbar badge.'
  ] },
  { version: '0.3.0', date: '2026-11-28', title: 'Kavita widget', items: [
    'New Kavita widget: libraries, recently added series with covers, and server version, using your Kavita API key.',
    'Firefox build with its own manifest, checked with web-ext lint.',
    'Internal: loader tests for every service, and no innerHTML use.'
  ] },
  { version: '0.2.0', date: '2026-11-28', title: 'Synology widget', items: [
    'New Synology DSM widget: CPU, RAM, temperature, uptime and per-volume storage usage, with model and DSM version.',
    'The toolbar badge counts degraded volumes and disks for Synology.',
    'Link tiles are now Kavita, Dockhand, Grimmory and custom services.'
  ] },
  { version: '0.1.0', date: '2026-11-28', title: 'First release', items: [
    'New-tab dashboard and toolbar popup for your self-hosted stack, in light, dark or system (default) themes.',
    'Live widgets for Sonarr, Radarr, NZBGet, SABnzbd, Prowlarr, Bazarr, Seerr, Plex, Tautulli, Audiobookshelf, Home Assistant, Proxmox and Pi-hole.',
    'Link tiles for Kavita, Dockhand, Grimmory, Synology and any custom service.',
    'Multiple instances of the same service, each with its own name, local and external URL, key and refresh interval.',
    'Layout editing: drag to reorder, S/M/L sizes, hide widgets and bring them back from the tray.',
    'Sonarr and Radarr posters loaded from your own servers and cached locally.',
    'Seerr requests can be approved or declined from the widget.',
    'Backup page: export and import settings as JSON, with API keys stored in a separate passphrase-encrypted block.',
    'Service icon style: logo or monogram, in original colours or one cyan.',
    'Demo mode with sample data, and a first-run screen.'
  ] }
];
