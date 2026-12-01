// The extension's own icon. The user picks one of four in Settings → Look and feel; the default is the navy rack.
export const APP_ICONS = [
  { key: 'rack-navy', name: 'Rack · navy' },
  { key: 'rack-cyan', name: 'Rack · cyan' },
  { key: 'grid-navy', name: 'Tiles · navy' },
  { key: 'grid-cyan', name: 'Tiles · cyan' }
];
export const DEFAULT_APP_ICON = 'rack-navy';
const LEGACY = { 'rack-dark': 'rack-navy', 'grid-dark': 'grid-navy' };
export const appIconKey = settings => { const k = LEGACY[settings?.appIcon] || settings?.appIcon; return APP_ICONS.some(i => i.key === k) ? k : DEFAULT_APP_ICON; };
export const appIconPath = (settings, size) => `icons/app/${appIconKey(settings)}-${size}.png`;

// In pages: remember the chosen icon, and refresh every <img data-appicon="size"> plus the tab icon.
let current = DEFAULT_APP_ICON;
export const setAppIcon = settings => { current = appIconKey(settings); };
export const appIconSrc = size => `icons/app/${current}-${size}.png`;
export function refreshAppIcons() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('img[data-appicon]').forEach(i => { i.src = appIconSrc(+i.dataset.appicon); });
  let l = document.querySelector('link[rel="icon"]');
  if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.append(l); }
  l.href = appIconSrc(32);
}
