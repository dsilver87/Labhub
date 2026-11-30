// What each service's widget shows and how to set it up. The sign-in details come from services.js (the hint), so they are written once.
// tests/guide.test.js fails if a service with a widget has no entry here.
export const SETUP = {
  sonarr: { shows: 'Queue size, episodes airing in the next 7 days and missing episodes. Widgets: Upcoming, Queue, Stats and Search and add. It also shows the warnings Sonarr reports about itself.', controls: 'Search missing, RSS sync, Refresh, remove a queue item, and add a series.' },
  radarr: { shows: 'Queue size, movies releasing in the next 30 days and missing movies. Widgets: Upcoming, Queue, Stats and Search and add. It also shows the warnings Radarr reports about itself.', controls: 'Search missing, RSS sync, Refresh, remove a queue item, and add a movie.' },
  prowlarr: { shows: 'Indexer count, how many are enabled, and health warnings. It can also search your indexers for a release.', controls: 'Test all indexers, Sync apps, and Grab on a search result (it goes to the download client set up in Prowlarr, not through Sonarr or Radarr).' },
  bazarr: { shows: 'Episode and movie subtitle counts and provider issues.' },
  seerr: { shows: 'Pending, approved and available request counts and the list of pending requests. Works with Overseerr, Jellyseerr and Seerr.', controls: 'Approve or decline a request, and request a title from Search and add.' },
  sabnzbd: { shows: 'Remaining size, ETA and the download queue.', controls: 'Pause or resume everything or one item, delete an item, and set a speed limit.' },
  nzbget: { shows: 'Remaining size, ETA and the download queue.', controls: 'Pause or resume everything or one item, delete an item, and set a speed limit.' },
  plex: { shows: 'Streams, transcodes, paused streams and the list of what is playing.' },
  jellyfin: { shows: 'Streams, transcodes, movie and series counts, what is playing and recently added items.' },
  tautulli: { shows: 'Streams, transcodes, bandwidth and what is playing.', controls: 'Terminate a stream.' },
  kavita: { shows: 'Library count, recently added series and the version.' },
  audiobookshelf: { shows: 'Items in progress, library count and a Continue listening list.' },
  grimmory: { shows: 'Library count, series count and version (blue when an update is available), a Recently added list, and a Series view with read progress, missing books and a filter row (All, Reading, Unread, Finished).', extra: 'Grimmory has no API key: use a Grimmory username and password. Labhub signs in on each refresh. Grimmory\'s authors call the API unstable, so a Grimmory update could break the widget; Diagnostics shows which call failed.' },
  dockhand: { shows: 'Running containers, containers with an update available and unhealthy ones. The Environments view lists each Docker environment, and the Containers view lists every container with a status pill, an update badge, a scrolling list and a filter row (All, Updates, Warning, Stopped, a name box and a stack picker).', controls: 'Check for updates, Update all (or Update N shown, when you have filtered), and Restart, Stop, Start or Update on one container. An update pulls the new image and recreates the container.', extra: 'With no environment ID the widget adds up every Docker environment on that Dockhand host. Add one instance per host.' },
  'home-assistant': { shows: 'Lights on, switches on, unavailable entities and a list of the entities you choose in the service\'s settings.', controls: 'Toggle, lock and unlock, and press buttons. A long-lived token has full access, so only use controls on a browser profile you trust.' },
  proxmox: { shows: 'Nodes online, VM and container counts and a Nodes list. Read-only.' },
  'synology-dsm': { shows: 'CPU, RAM, temperature, uptime, DSM and package update counts, and each volume with its DSM status pill and used percentage (green under 95%, yellow from 95%, red from 98%). An Updates widget lists the updates. Read-only.', extra: 'It logs in on each refresh and logs out again. Update checks run at most once an hour; choose which to show in the service\'s settings.' },
  'pi-hole': { shows: 'Queries, blocked queries and the blocking state.', controls: 'Pause blocking for 5 or 30 minutes, and turn it back on.' },
  unifi: { shows: 'Three views. Devices lists your UniFi devices. Clients lists connected clients. Network summarises clients and devices, and Internet shows online status, live traffic and the gateway\'s latest speed test.', extra: 'Devices and clients use the official API. Internet status and the speed test come from the older health endpoint, which the same key can read on UniFi OS. Live Mbps updates at each refresh (15 seconds is the fastest, set in the service\'s settings). Run a speed test in UniFi to fill in the speed test numbers. A self-signed certificate must be trusted by the browser first.' },
  unraid: { shows: 'Array state, used space, CPU, RAM, hottest disk and a Disks list.' },
  'uptime-kuma': { shows: 'Monitors up, down and pending, and a Monitors list. It reads Uptime Kuma\'s /metrics endpoint.' },
  tailscale: { shows: 'Devices online, devices needing an update, API keys and a Devices list.' },
  immich: { shows: 'Photos, videos, disk used, background jobs and a Libraries list.' },
  'nginx-proxy-manager': { shows: 'Every proxy host in a scrolling list with a status pill (Online, Offline, Disabled), a filter row (status chips and a box), certificates with expiry dates, and counts of expiring certificates and errors.' },
  custom: { shows: 'A small link tile that opens your own address. Choose an icon, and the group it appears under (Media, Infrastructure, Acquire or Other).' }
};
