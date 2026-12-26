import { jpg, TRIPS } from '../lib/config.mjs';

const worker = (fix) => `// Runs between the page and the network.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

${fix ? `async function cacheFirst(request) {
  const cache = await caches.open('perf-lab-photos-v1');
  const saved = await cache.match(request);
  if (saved) return saved;
  const fresh = await fetch(request);
  await cache.put(request, fresh.clone());
  return fresh;
}` : `async function askFirst(request) {
  const name = request.url.split('/').pop();
  await fetch('/service-worker/a/rules.json?for=' + name);     // the same answer every time
  await fetch('/service-worker/a/session.json?for=' + name);   // photos do not need a login
  return fetch(request);
}`}

self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/a/photo-')) event.respondWith(${fix ? 'cacheFirst' : 'askFirst'}(event.request));
});
`;

export default {
  id: 'service-worker', group: 'Loading', tab: 'Slow service worker',
  title: 'A service worker holds up every file',
  problem: 'A script between the page and the network makes two extra requests before it lets each photo through.',
  see: 'The six photos stay empty for almost three seconds, although the server needs only 0.3 seconds for each one. In the fixed version they come at once, and from the second visit they do not use the network at all.',
  steps: [
    'Open the <b>Network</b> panel, choose the <b>Img</b> filter and press <b>Run again</b>. The <b>Size</b> column says <b>(ServiceWorker)</b>: the photos came from the worker, not directly from the server.',
    'Click a photo and open <b>Timing</b>. Almost all the time is in <b>respondWith</b>, which is the worker making up its mind.',
    'Clear the filter. For each photo there is also a <code>rules.json</code> and a <code>session.json</code> request. The gear icon marks requests that the worker made.',
    'Open the <b>Application</b> panel and choose <b>Service workers</b>. Tick <b>Bypass for network</b> and press <b>Run again</b>. The photos are fast now, which proves the worker is the cause. Untick it afterwards.',
    'A service worker stays installed after you close the tab. <b>Unregister</b> on the same screen removes it. This one only handles this tab of Perf Lab.',
  ],
  why: 'Every request of the page goes through the <code>fetch</code> listener of the service worker. Whatever it waits for is added to every file. It also has to start first if it was asleep.',
  fix: 'Answer from the cache first for files that do not change, and let everything else pass without calling <code>respondWith</code>. Load settings once, not for each request.',
  bad: `self.addEventListener('fetch', (event) => {\n  event.respondWith((async () => {\n    await fetch('/rules.json');\n    await fetch('/session.json');\n    return fetch(event.request);\n  })());\n});`,
  good: `self.addEventListener('fetch', (event) => {\n  if (event.request.destination !== 'image') return;   // not our job\n  event.respondWith((async () => {\n    const cache = await caches.open('photos-v1');\n    const saved = await cache.match(event.request);\n    if (saved) return saved;\n    const fresh = await fetch(event.request);\n    await cache.put(event.request, fresh.clone());\n    return fresh;\n  })());\n});`,
  metrics: [{ key: 'ready', label: 'Photos loaded in', unit: 'ms', good: 1000, poor: 2500 }], words: ['serviceworker', 'waterfall'],
  assets: {
    // The header lets a worker file in /service-worker/a/ look after the page one level up.
    'sw.js': (q) => ({ type: 'text/javascript', body: worker(q.has('fix')), headers: { 'Service-Worker-Allowed': '/service-worker' } }),
    'rules.json': () => ({ type: 'application/json', delay: 1200, body: '{"images":"allow"}' }),
    'session.json': () => ({ type: 'application/json', delay: 1200, body: '{"user":"guest"}' }),
    ...Object.fromEntries(TRIPS.slice(0, 6).map((_, i) => [`photo-${i + 1}.jpg`, () => ({ ...jpg(`trip-${i + 1}.jpg`), delay: 300 })])),
  },
  demo: (fix) => `<div class="grid" id="photos">${TRIPS.slice(0, 6).map((t) => `<div><img width="800" height="500" style="width:100%;height:auto;aspect-ratio:8/5;background:var(--bg)" alt=""><div>${t}</div></div>`).join('')}</div><p class="note" id="info">Starting the service worker…</p>
<script>
async function startWorker() {
  const url = '/service-worker/a/sw.js${fix ? '?fix' : ''}';
  await navigator.serviceWorker.register(url, { scope: '/service-worker${fix ? '?fix=1' : ''}' });
  // Wait until this worker looks after the page. Go on after 3 seconds in any case.
  const end = performance.now() + 3000;
  while (!navigator.serviceWorker.controller?.scriptURL.endsWith(url) && performance.now() < end) await new Promise((r) => setTimeout(r, 20));
}
async function loadPhotos() {
  await startWorker();
  document.getElementById('info').textContent = 'Loading photos…';
  const start = performance.now();
  await Promise.all([...document.querySelectorAll('#photos img')].map((img, i) => new Promise((done, fail) => {
    img.onload = done; img.onerror = fail; img.src = '/service-worker/a/photo-' + (i + 1) + '.jpg';
  })));
  lab.report('ready', performance.now() - start);
  document.getElementById('info').textContent = 'All photos loaded. ${fix ? 'Press Run again: now they come from the cache of the worker.' : 'Each one waited for two extra requests.'}';
}
loadPhotos();
</script>`,
};
