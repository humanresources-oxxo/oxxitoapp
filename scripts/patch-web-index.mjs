// scripts/patch-web-index.mjs
// `expo export -p web` writes a bare dist/index.html (title "oxxito-app", no
// manifest). This adds what the published site needs: the Conasim title, the
// theme color and the icon/manifest links under the web base path: /oxxitoapp on
// GitHub Pages, the root on Cloudflare (EXPO_BASE_URL, as in app.config.js).
// Usage: node scripts/patch-web-index.mjs [dist/index.html]
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2] || 'dist/index.html';
const BASE = process.env.EXPO_BASE_URL !== undefined ? process.env.EXPO_BASE_URL : '/oxxitoapp';
let html = readFileSync(file, 'utf8');

if (!/<title>[^<]*<\/title>/.test(html) || !html.includes('</head>')) {
  throw new Error(`${file}: no <title> or </head> to patch`);
}
html = html.replace(/<title>[^<]*<\/title>/, '<title>Conasim</title>\n    <meta name="theme-color" content="#E30613" />');
// ICONOS_V changes whenever the logo changes: browsers keep a tab icon cached
// for weeks under the same URL, so a new name makes them fetch the new logo.
const ICONOS_V = 'logo2';
html = html.replace(/<link rel="icon" href="([^"]*favicon\.ico)" \/>/, `<link rel="icon" href="$1?v=${ICONOS_V}" />`);
html = html.replace(
  '</head>',
  [
    `  <link rel="icon" href="${BASE}/favicon-emblema.png?v=${ICONOS_V}" />`,
    `  <link rel="manifest" href="${BASE}/manifest.json?v=${ICONOS_V}" />`,
    `  <link rel="apple-touch-icon" href="${BASE}/apple-touch-icon.png?v=${ICONOS_V}" />`,
    // iPhone Safari zooms the page in when a field with text under 16px gets
    // focus, and does not zoom back out. Touch screens get 16px fields; pinch
    // zoom stays available (no maximum-scale in the viewport).
    `  <style>@media (hover: none) and (pointer: coarse) { input, textarea, select { font-size: 16px !important; } }</style>`,
    // Dark mode (src/theme/tema.ts) without a white flash while the app
    // loads: the same choice (Perfil → Apariencia, or the phone's setting).
    `  <script>try{var t=localStorage.getItem('oxxito:tema');if(t==='oscuro'||(t!=='claro'&&matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.style.background='#15110F';document.documentElement.style.colorScheme='dark';}}catch(e){}</script></head>`,
  ].join('\n')
);
writeFileSync(file, html);
console.log(`patched ${file}`);
