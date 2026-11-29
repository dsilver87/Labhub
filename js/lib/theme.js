// 'system' leaves data-theme unset so shared.css follows the operating system; light and dark set it.
export const applyTheme = t => { const el = document.documentElement; if (t === 'light' || t === 'dark') el.setAttribute('data-theme', t); else el.removeAttribute('data-theme'); };
