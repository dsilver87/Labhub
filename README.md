# Labhub

Chrome, Edge and Firefox extension (Manifest V3) that replaces the new tab with a dashboard for a self-hosted stack, plus a toolbar popup. Widgets show live data from your services; everything runs in the browser and talks only to the addresses you add.

**Services:** Sonarr, Radarr, Prowlarr, Bazarr, Seerr, SABnzbd, NZBGet, Plex, Jellyfin, Tautulli, Kavita, Audiobookshelf, Grimmory, Dockhand, Home Assistant, Proxmox, Synology, Pi-hole, UniFi, Unraid, Uptime Kuma, Tailscale, Immich, Nginx Proxy Manager, and Custom link tiles.

## Install (unpacked)
`python3 build.py`, then load `dist/chrome` (chrome://extensions or edge://extensions, Developer mode, Load unpacked) or `dist/firefox` (about:debugging, Load Temporary Add-on, pick its manifest). Zips are `dist/labhub-chrome.zip` and `dist/labhub-firefox.zip`. Open Labhub from anywhere with `Alt+Shift+L`.

## Permissions
`storage`, `alarms`. Access to each service address is requested when you add it (optional host permissions). No analytics, no third parties.

Service keys and passwords are stored unencrypted in the browser profile's extension storage. Backups can be encrypted with a passphrase.

## Development
Plain ES modules, no build step. Logic lives in `js/lib/` with vitest tests in `tests/`; UI is in `js/ui/`. `css/shared.css` is shared with the other extensions and must stay byte-identical: change `css/app.css` instead.
- `npm i && npx vitest run` runs the unit tests.
- `python3 dev/smoke.py [--shots dir]` loads the built extension in headless Chrome, tours every view and the popup, checks keyboard reordering, and fails on any console error (needs `pip install playwright` and Chrome).
- `python3 dev/release.py <version> [--out dir]` needs a changelog entry first, then stamps the version, runs tests, builds both zips, lints Firefox and copies the zips.
- Icons are from dashboard-icons and selfh.st (see `NOTICE.md` and `licenses/`).

## Releases
Add the changelog entry for the new version at the top of `js/lib/changelog.js`, commit and push, then `git tag v<version> && git push origin v<version>`. The Release workflow (`.github/workflows/release.yml`) runs the same checks as `dev/release.py`, builds both zips and publishes a GitHub release with them attached and the changelog entry as its notes.
