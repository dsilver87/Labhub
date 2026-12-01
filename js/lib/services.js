// Service catalog. auth: apikey | token | basic | bearer | pve | pihole | none
export const SERVICES = {
  sonarr:   { name: 'Sonarr', icon: 'sonarr.svg', color: '#35c5f4', port: 8989, auth: 'apikey', controls: true, widget: true, keyLabel: 'API key', hint: 'Settings → General → API key' },
  radarr:   { name: 'Radarr', icon: 'radarr.svg', color: '#ffc230', port: 7878, auth: 'apikey', controls: true, widget: true, keyLabel: 'API key', hint: 'Settings → General → API key' },
  prowlarr: { name: 'Prowlarr', icon: 'prowlarr.svg', color: '#ff8a3d', port: 9696, auth: 'apikey', controls: true, widget: true, keyLabel: 'API key', hint: 'Settings → General → API key' },
  bazarr:   { name: 'Bazarr', icon: 'bazarr.svg', color: '#a78bfa', port: 6767, auth: 'apikey', widget: true, keyLabel: 'API key', hint: 'Settings → General → API key' },
  seerr:    { name: 'Seerr', icon: 'seerr.svg', color: '#a78bfa', port: 5055, auth: 'apikey', controls: true, widget: true, keyLabel: 'API key', hint: 'Settings → General → API key (Overseerr, Jellyseerr and Seerr)' },
  sabnzbd:  { name: 'SABnzbd', icon: 'sabnzbd.svg', color: '#ffb300', port: 8080, auth: 'apikey', controls: true, widget: true, keyLabel: 'API key', hint: 'Config → General → Security → API key (use the API key, not the NZB key)' },
  nzbget:   { name: 'NZBGet', icon: 'nzbget.svg', color: '#6ee7a0', port: 6789, auth: 'basic', controls: true, widget: true, hint: 'The ControlUsername and ControlPassword from NZBGet settings' },
  plex:     { name: 'Plex', icon: 'plex.svg', color: '#f2b84b', port: 32400, auth: 'token', widget: true, keyLabel: 'X-Plex-Token', hint: 'Find it in the XML of any item: View XML → X-Plex-Token' },
  jellyfin: { name: 'Jellyfin', icon: 'jellyfin.svg', color: '#a95ad6', port: 8096, auth: 'apikey', widget: true, keyLabel: 'API key', hint: 'Dashboard → Advanced → API Keys → New API key' },
  tautulli: { name: 'Tautulli', icon: 'tautulli.svg', color: '#d6a76b', port: 8181, auth: 'token', controls: true, widget: true, keyLabel: 'API key', hint: 'Settings → Web Interface → API key' },
  kavita:   { name: 'Kavita', icon: 'kavita.svg', color: '#4ac694', port: 5000, auth: 'apikey', widget: true, keyLabel: 'API key', hint: 'User settings → 3rd party clients → API key' },
  audiobookshelf: { name: 'Audiobookshelf', icon: 'audiobookshelf.svg', color: '#d6a76b', port: 13378, auth: 'bearer', widget: true, keyLabel: 'API token', hint: 'Settings → Users → your user → API token' },
  grimmory: { name: 'Grimmory', icon: 'grimmory.svg', color: '#7aa2f7', port: 6060, auth: 'basic', userLabel: 'Username', widget: true, hint: 'Your Grimmory username and password. Labhub signs in the same way the web app does. A dedicated user with read access to your libraries is enough.' },
  dockhand: { name: 'Dockhand', icon: 'dockhand.png', color: '#4fc3f7', port: 3000, auth: 'bearer', controls: true, widget: true, optionalKey: true, env: true, keyLabel: 'API token (dh_…)', hint: 'In Dockhand: Profile → API tokens, create one and paste it here (it starts with dh_). Needs Dockhand 1.0.26 or newer. Leave empty if authentication is turned off in Dockhand.' },
  'home-assistant': { name: 'Home Assistant', icon: 'home-assistant.svg', color: '#4fc3f7', port: 8123, auth: 'bearer', controls: true, widget: true, keyLabel: 'Long-lived access token', hint: 'Profile → Security → Long-lived access tokens', entities: true },
  proxmox:  { name: 'Proxmox', icon: 'proxmox.svg', color: '#fb923c', port: 8006, auth: 'pve', widget: true, keyLabel: 'API token', hint: 'Format: user@realm!tokenid=secret (Datacenter → Permissions → API Tokens, read-only role is enough)' },
  'synology-dsm': { name: 'Synology', icon: 'synology-dsm.svg', color: '#60a5fa', port: 5000, auth: 'basic', widget: true, hint: 'A DSM account with 2-step verification off. System and storage calls usually need an administrators-group user, so use a dedicated account and keep its password unique.' },
  'pi-hole': { name: 'Pi-hole', icon: 'pi-hole.svg', color: '#ef4444', port: 80, auth: 'pihole', controls: true, widget: true, hint: 'Pi-hole v6: web password. Pi-hole v5: leave the password empty and paste the API token below.', keyLabel: 'API token (v5 only)' },
  unifi:    { name: 'UniFi', icon: 'unifi.svg', color: '#2f6df6', port: 443, https: true, auth: 'apikey', widget: true, keyLabel: 'API key', hint: 'Network app → Integrations → Create New API Key, then copy it straight away because it is only shown once. Use your console address over HTTPS; a self-signed certificate must be trusted by the browser first.' },
  unraid:   { name: 'Unraid', icon: 'unraid.svg', color: '#f15a2c', port: 80, auth: 'apikey', widget: true, keyLabel: 'API key', hint: 'Needs the Unraid API (built in from Unraid 7.2). Settings → Management Access → API Keys; a read-only role is enough. HTTP and HTTPS both work.' },
  'uptime-kuma': { name: 'Uptime Kuma', icon: 'uptime-kuma.svg', color: '#5cdd8b', port: 3001, auth: 'apikey', widget: true, keyLabel: 'API key', hint: 'Settings → API Keys → Add API key. Read from the /metrics endpoint.' },
  tailscale: { name: 'Tailscale', ink: true, icon: 'tailscale.svg', color: '#8a93a6', port: 443, defaultUrl: 'https://api.tailscale.com', auth: 'apikey', widget: true, keyLabel: 'API access token', hint: 'Admin console → Settings → Keys → Generate access token. Keep the URL as https://api.tailscale.com; the token expires, so note the date.' },
  immich:   { name: 'Immich', icon: 'immich.svg', color: '#4250af', port: 2283, auth: 'apikey', widget: true, keyLabel: 'API key', hint: 'Account settings → API Keys. Library totals and storage need an admin user.' },
  'nginx-proxy-manager': { name: 'Nginx Proxy Manager', icon: 'nginx-proxy-manager.svg', color: '#f15833', port: 81, auth: 'basic', userLabel: 'Email', widget: true, hint: 'The email and password of an NPM user. A dedicated user with view-only access is enough; two-step verification must be off for that user.' },
  custom:   { name: 'Custom link', icon: null, color: '#8f98aa', port: null, auth: 'none', widget: false }
};
export const TYPE_ORDER = Object.keys(SERVICES);
export const hasWidget = inst => !!SERVICES[inst.type]?.widget;
export const label = inst => inst.name || SERVICES[inst.type]?.name || 'Service';
// First two letters, except where two services would share them. The override applies while the instance keeps its service name.
const MONO = { proxmox: 'PX', tailscale: 'TS', unifi: 'UF' };
export function monogram(inst) {
  if (MONO[inst.type] && (!inst.name || inst.name === SERVICES[inst.type]?.name)) return MONO[inst.type];
  const n = label(inst).replace(/[^A-Za-z0-9 ]/g, '').trim();
  const parts = n.split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : n.slice(0, 2)).toUpperCase() || '?';
}
export const openUrl = inst => (inst.extUrl || inst.url || '').trim();
