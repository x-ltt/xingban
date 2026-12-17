import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

const staticFiles = [
  '/index.html',
  '/manifest.webmanifest',
  '/brand/tongyu-192.png',
  '/brand/tongyu-512.png',
  '/media/diandian-star.webp',
  '/media/welcome-observation-notebook.png',
  '/brand/xingban-milky-yellow.png',
  '/media/caregiver-quiet-nook.png',
  '/media/caregiver-relax-grounding.png',
  '/media/course-taking-turns.png',
  '/media/caregiver-soft-piano.mp3',
  '/media/caregiver-slow-beat.mp3',
  '/media/caregiver-carefree.mp3',
  '/media/tambourine-painted.png',
  '/media/tambourine-hit.wav',
  ...['town', 'knowledge'].flatMap((folder) =>
    readdirSync('public/' + folder)
      .filter((file) => /\.(?:png|webp)$/.test(file))
      .map((file) => '/' + folder + '/' + file),
  ),
  '/town/city.webp',
  '/town/bag.webp',
  '/town/home-activity-pictures.png',
  '/town/rain.webp',
  '/town/library-queue.png',
  '/town/quiet.webp',
  '/town/school.webp',
];

export function tongyuPwa(version: string): Plugin {
  return {
    name: 'tongyu-pwa',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const files = [
        ...new Set([
          ...staticFiles,
          ...Object.keys(bundle)
            .filter((name) => /\.(?:js|css|png|webp|woff2)$/.test(name))
            .map((name) => '/' + name),
        ]),
      ].sort();
      const document = bundle['index.html'];
      if (!document || document.type !== 'asset') this.error('缺少与当前版本一致的离线首页。');
      const shell =
        typeof document.source === 'string' ? document.source : new TextDecoder().decode(document.source);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `
const version = ${JSON.stringify(version)};
const files = ${JSON.stringify(files)};
const cacheName = 'tongyu-shell-' + version;
const marker = '/__tongyu_offline_ready__';
const shell = ${JSON.stringify(shell)};
${readFileSync('build/publicAssets.js', 'utf8')}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(cacheName);
      await prepareAssets();
      await cache.put('/index.html', await readAsset('/index.html'));
    } catch (error) {
      await caches.delete(cacheName);
      await discard(cacheName);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Retain one previously prepared build so an update can be rolled back.
    const previous = (await caches.keys()).filter(name => name.startsWith('tongyu-shell-') && name !== cacheName);
    for (const name of previous.slice(0, -1)) {
      await discard(name);
      await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'activate-update') event.waitUntil(self.skipWaiting());
  if (event.data === 'resource-status' && event.ports[0]) {
    event.waitUntil((async () => {
      event.ports[0].postMessage({ version, ready: await ready().catch(() => false), count: files.length });
    })());
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // Only serve the generated, public HTML of this worker version. A cold navigation
  // must not depend on reopening CacheStorage before the new page exists.
  if (url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(new Response(shell, { headers: {
      'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer'
    }}));
    return;
  }
  const path = url.pathname;
  if (url.search || !files.includes(path)) return;
  // The prebuilt HTML and allowlisted assets are the same across request headers.
  event.respondWith(readAsset(path).catch(() => undefined).then(async asset => {
    if (!asset) return fetch(request);
    // WebKit media elements use byte ranges, even for the initial format probe.
    const range = request.headers.get('range');
    if (!range || !(path.endsWith('.mp3') || path.endsWith('.wav'))) return asset;
    const match = /^bytes=([0-9]+)-([0-9]*)$/.exec(range);
    if (!match) return asset;
    const payload = await asset.blob();
    const start = Number(match[1]);
    const end = Math.min(match[2] ? Number(match[2]) : payload.size-1, payload.size-1);
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range':'bytes */' + payload.size } });
    return new Response(payload.slice(start, end + 1), { status:206, headers: {
      'Content-Type': payload.type, 'Accept-Ranges':'bytes', 'Content-Length':String(end-start+1),
      'Content-Range':'bytes ' + start + '-' + end + '/' + payload.size
    } });
  }));
});
`,
      });
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) });
    },
  };
}
