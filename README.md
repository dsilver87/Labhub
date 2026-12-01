# Labhub

Chrome, Edge and Firefox extension (Manifest V3) that replaces the new tab with a dashboard for a self-hosted stack, plus a toolbar popup. Widgets show live data from your services. Everything runs in the browser: there is no server, no account and no analytics.

![Media dashboard](docs/media.png)

![Infrastructure dashboard](docs/infra.png)

![Updates dashboard](docs/updates.png)

Screenshots use the built-in demo data.

## What it does

- **Dashboards and widgets.** Ready-made Media, Infrastructure, Acquire, Updates and Other dashboards, an All dashboard, and your own. On a new install they are made as you add services. Every service offers several widgets that you place, size (S, M, L, XL), reorder and hide in Edit layout.
- **Status at a glance.** A red pill in a widget's header when a service can't be read (the widget keeps its size and shows the last data), status pills in Settings → Services, and a dot in the toolbar popup.
- **Search and add.** Add a series or movie to Sonarr or Radarr, request it in Seerr, or search your indexers through Prowlarr, with remembered or pinned defaults.
- **Controls (opt in per service).** Approve requests, pause downloads, restart or update Docker containers, toggle Home Assistant entities, pause Pi-hole and more.
- **Long lists with filters.** Dockhand containers, Nginx Proxy Manager hosts and Grimmory series scroll and filter by status and name.
- **Find, popup and badge.** `Ctrl K` finds dashboards, services and settings. The toolbar popup has an Open Labhub button and links to each service, and a badge can show a service's count.
- **Backup.** Export and import your setup as JSON, with keys encrypted by a passphrase if you include them.

**Services:** Sonarr, Radarr, Prowlarr, Bazarr, Seerr (and Overseerr, Jellyseerr), SABnzbd, NZBGet, Plex, Jellyfin, Tautulli, Kavita, Audiobookshelf, Grimmory, Dockhand, Home Assistant, Proxmox, Synology DSM, Pi-hole, UniFi, Unraid, Uptime Kuma, Tailscale, Immich, Nginx Proxy Manager, and custom link tiles. Where to find each service's key or login, and what its widget shows, is in the in-app User guide (cog menu → User guide).

## Install (unpacked)

`python3 build.py`, then load `dist/chrome` (chrome://extensions or edge://extensions, Developer mode, Load unpacked) or `dist/firefox` (about:debugging, Load Temporary Add-on, pick its manifest). Zips for both are written to `dist/`. Tagged releases publish the same zips on GitHub. Open Labhub from anywhere with `Alt+Shift+L`.

Then open a new tab, go to Settings → Services → Add service or instance, enter the address and key, press Test connection and Save. The browser asks permission to reach each address when you add it.

## Permissions and privacy

`storage` and `alarms`. Access to each service address is requested when you add it (optional host permissions). No analytics, no third parties, and the extension only talks to the addresses you add (the one exception: Seerr posters fall back to TMDB's public image server if your Seerr cannot serve them).

Service keys and passwords are stored unencrypted in the browser profile's extension storage unless you turn on **Settings → Security and backup → Lock saved keys and passwords**, which encrypts them with a passphrase (AES-GCM, key from PBKDF2); you then unlock once per browser session. The passphrase is never stored and cannot be recovered. Backups can be encrypted with a passphrase too. Use a dedicated, least-privilege account or key for each service, and only turn on controls on a browser profile you trust.

## Development

Plain ES modules, no build step. Logic lives in `js/lib/` with vitest tests in `tests/`; UI is in `js/ui/`. `css/shared.css` is shared with the other extensions and must stay byte-identical: change `css/app.css` instead.

- `npm i && npx vitest run` runs the unit tests.
- `python3 dev/smoke.py [--shots dir]` loads the built extension in headless Chrome, tours every view and the popup, and fails on any console error (needs `pip install playwright` and its Chromium).
- `python3 dev/release.py <version> [--out dir]` needs a changelog entry first, then stamps the version, runs tests, builds both zips, lints Firefox and copies the zips.
- Adding a service: add it to `js/lib/services.js`, a loader in `js/lib/api.js`, its views in `js/lib/views.js`, demo data in `js/lib/demo.js` and a setup entry in `js/lib/guide.js` (a test fails if the guide entry is missing).
- Icons are from dashboard-icons and selfh.st (see `NOTICE.md` and `licenses/`).

## Releases

Add the changelog entry for the new version at the top of `js/lib/changelog.js`, commit and push, then `git tag v<version> && git push origin v<version>`. The Release workflow (`.github/workflows/release.yml`) runs the same checks as `dev/release.py`, builds both zips and publishes a GitHub release with them attached and the changelog entry as its notes.

## Known limitations

- UniFi's amber "update available" rows have not been tested against a device with a pending update. Everything else on the UniFi widgets has.
- Labhub replaces the new tab, and an extension cannot give it back at runtime. Disable or remove the extension to get the browser's own new tab back.
- Firefox is supported but gets less testing than Chrome and Edge.

## Licence

Labhub is released under the MIT licence (`LICENSE`). Bundled icons keep their own licences (`NOTICE.md`, `licenses/`).
