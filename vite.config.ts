import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function precacheBuiltAssets(): Plugin {
  return {
    name: 'restropos-offline-precache',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter((file) => /\.(js|css|png|jpg|jpeg|svg|webp|woff2?)$/i.test(file) && file !== 'sw.js').map((file) => `/${file}`);
      const shell = ['/', '/manifest.webmanifest', '/assets/restropos-icon-192.png', '/assets/restropos-icon-512.png', '/assets/restaurant-hero.jpg', '/fonts/dm-sans-latin-wght-normal.woff2', '/fonts/dm-sans-latin-ext-wght-normal.woff2', '/fonts/plus-jakarta-sans-latin-wght-normal.woff2', '/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2', ...assets];
      const source = [
        "const CACHE = 'restropos-shell-v1.2.0-fonts';",
        `const SHELL = ${JSON.stringify([...new Set(shell)])};`,
        "self.addEventListener('install', (event) => { event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).catch(() => undefined)); self.skipWaiting(); });",
        "self.addEventListener('activate', (event) => { event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('restropos-') && key !== CACHE).map((key) => caches.delete(key))))); self.clients.claim(); });",
        "self.addEventListener('fetch', (event) => { const request = event.request; if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return; event.respondWith((async () => { const cache = await caches.open(CACHE); if (request.mode === 'navigate') { try { const response = await fetch(request); if (response && response.ok) await cache.put('/', response.clone()); return response; } catch { return (await cache.match(request, { ignoreVary: true })) || (await cache.match('/')); } } const cached = await cache.match(request, { ignoreVary: request.destination === 'font' }); if (cached) return cached; const response = await fetch(request); if (response && response.ok) await cache.put(request, response.clone()); return response; })()); });",
      ].join('\n') + '\n';
      const sw = bundle['sw.js'];
      if (sw && sw.type === 'asset') sw.source = source;
      else this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  plugins: [react(), precacheBuiltAssets()],
  server: { host: '0.0.0.0', allowedHosts: true },
  preview: { host: '0.0.0.0', allowedHosts: true },
  build: { sourcemap: false, target: 'es2020' },
});
