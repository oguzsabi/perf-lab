import { asset, jpg, TRIPS, HTTPS } from '../lib/config.mjs';

const group = 'Files and code';

const image = {
  id: 'image-size', group, tab: 'Image too big',
  title: 'The image is far bigger than it needs to be',
  problem: 'A 4.5 MB PNG, 2800 pixels wide, is shown in a box less than 900 pixels wide.',
  see: 'The photo draws slowly from top to bottom, for more than four seconds.',
  steps: [
    'Open the <b>Network</b> panel, choose the <b>Img</b> filter and press <b>Run again</b>. The <b>Size</b> column shows about 4,560 kB and the bar is almost all <b>Content download</b>.',
    'Open the <b>Elements</b> panel and hover the <code>&lt;img&gt;</code> address. <b>Rendered size</b> is what you see; <b>Intrinsic size</b> is what was downloaded.',
    'Open the <b>Performance</b> panel and click <b>Record and reload</b>. The <b>Improve image delivery</b> insight says how many bytes you could save.',
    'The <b>LCP breakdown</b> insight shows that <b>Resource load duration</b> is the longest part.',
  ],
  why: 'PNG keeps every pixel exactly, which is right for logos and wrong for photos. The extra pixels are also thrown away, because the box is much smaller than the file.',
  fix: 'Use a photo format (AVIF, WebP or JPEG) and offer several widths with <code>srcset</code>. The browser then picks the one that fits the screen.',
  bad: `<img src="hero-original.png" alt="Pine Ridge">`,
  good: `<img src="hero-800.jpg"\n     srcset="hero-800.jpg 800w, hero-1600.jpg 1600w"\n     sizes="(max-width: 940px) 100vw, 860px"\n     width="1600" height="1000" alt="Pine Ridge">`,
  metrics: ['lcp', { key: 'kb', label: 'Image download', unit: 'kB', good: 300, poor: 1000 }], words: ['lcp', 'srcset'],
  assets: {
    'hero-original.png': () => ({ body: asset('hero-original.png'), type: 'image/png' }),
    'hero-800.jpg': () => jpg('hero-800.jpg'),
    'hero-1600.jpg': () => jpg('hero-1600.jpg'),
  },
  demo: (fix) => `<img id="hero" width="1600" height="1000" style="width:100%;height:auto;background:var(--bg)" alt="Pine Ridge" fetchpriority="high" ${fix ? 'srcset="/image-size/a/hero-800.jpg 800w, /image-size/a/hero-1600.jpg 1600w" sizes="(max-width: 940px) 100vw, 860px" src="/image-size/a/hero-800.jpg"' : 'src="/image-size/a/hero-original.png"'}><p class="note" id="info" style="min-height:3em">Downloading…</p>
<script>
const hero = document.getElementById('hero');
hero.addEventListener('load', () => {
  const file = performance.getEntriesByName(hero.currentSrc)[0];
  const real = new Image(); real.src = hero.currentSrc;
  lab.report('kb', file.encodedBodySize / 1000);
  document.getElementById('info').textContent = 'File: ' + ${fix ? "(hero.currentSrc.includes('1600') ? '1600 × 1000' : '800 × 500')" : "'2800 × 1750'"} + ' pixels. Box on the page: ' + hero.clientWidth + ' × ' + hero.clientHeight + ', which is ' + Math.round(hero.clientWidth * devicePixelRatio) + ' × ' + Math.round(hero.clientHeight * devicePixelRatio) + ' real pixels on this screen.';
});
</script>`,
};

const catalog = JSON.stringify(Array.from({ length: 22000 }, (_, i) => ({
  id: 10000 + i, name: `${TRIPS[i % 8]} tour ${i + 1}`, country: ['Norway', 'Türkiye', 'Italy', 'Japan'][i % 4],
  price: 120 + (i * 37) % 900, currency: 'EUR', available: i % 3 !== 0, category: 'mountain-walking-holiday',
})));

const compression = {
  id: 'compression', group, tab: 'Text not compressed',
  title: 'Text is sent without compression',
  problem: 'The page downloads a trip list of more than 3 MB as plain text. Packed, the same list is about 15 times smaller.',
  see: 'The table says "Loading" for more than three seconds. In the fixed version, the same rows appear almost at once.',
  steps: [
    'Open the <b>Network</b> panel, turn on <b>Big request rows</b> in its settings (gear icon) and press <b>Run again</b>.',
    'Find <code>catalog.json</code>. The <b>Size</b> column shows two numbers: what was sent, and the real size. Here they are almost equal, so nothing was compressed.',
    'Click it and open <b>Headers</b>. The response has no <code>Content-Encoding</code>.',
    'Switch to <b>Fixed</b>. The first number is now much smaller, and the header says <code>Content-Encoding: gzip</code>.',
  ],
  why: 'JSON, HTML, CSS and JavaScript repeat the same words again and again. Compression replaces the repeats with short codes. It is a server or CDN setting that is easy to miss, most often for API answers.',
  fix: 'Turn on Brotli or gzip on the server or CDN for all text types. Do not compress JPEG, WebP or video, because they are packed already. Also ask if the page needs 22,000 rows at all.',
  bad: `HTTP/1.1 200 OK\nContent-Type: application/json`,
  good: `HTTP/1.1 200 OK\nContent-Type: application/json\nContent-Encoding: gzip\nVary: Accept-Encoding`,
  metrics: [{ key: 'ready', label: 'List download', unit: 'ms', good: 1000, poor: 2500 }, { key: 'sent', label: 'Sent over the network', unit: 'kB', good: 500, poor: 1500 }], words: ['gzip'],
  assets: { 'catalog.json': (q) => ({ type: 'application/json', body: catalog, gzip: q.has('gzip') }) },
  demo: (fix) => `<h3>All trips</h3><table><thead><tr><th>Trip</th><th>Country</th><th>Price</th></tr></thead><tbody id="rows">${'<tr><td>Loading…</td><td></td><td></td></tr>'.repeat(6)}</tbody></table><p class="note" id="info">Downloading the list…</p>
<script>
async function loadCatalog() {
  const url = '/compression/a/catalog.json${fix ? '?gzip' : ''}';
  const list = await (await fetch(url)).json();
  document.getElementById('rows').innerHTML = list.slice(0, 6).map((t) => '<tr><td>' + t.name + '</td><td>' + t.country + '</td><td>€ ' + t.price + '</td></tr>').join('');
  await new Promise((r) => setTimeout(r, 50));
  const f = performance.getEntriesByName(location.origin + url)[0];
  lab.report('ready', f.duration); lab.report('sent', f.encodedBodySize / 1000);
  document.getElementById('info').textContent = list.length.toLocaleString('en') + ' trips. Real size ' + Math.round(f.decodedBodySize / 1000).toLocaleString('en') + ' kB, sent as ' + Math.round(f.encodedBodySize / 1000).toLocaleString('en') + ' kB.';
}
loadCatalog();
</script>`,
};

const caching = {
  id: 'caching', group, tab: 'No caching',
  title: 'Every visit downloads the same files again',
  problem: 'The photos never change, but the server tells the browser not to keep them.',
  see: 'Press <b>Run again</b> a few times. In the broken version the photos are missing for a moment on every visit. In the fixed version only the first visit is slow.',
  steps: [
    'Open the <b>Network</b> panel and make sure <b>Disable cache</b> is <b>off</b>. Choose the <b>Img</b> filter.',
    'Press <b>Run again</b> twice. The <b>Size</b> column shows real sizes every time, so everything was downloaded again.',
    'Click a photo and open <b>Headers</b>. The response says <code>Cache-Control: no-store</code>.',
    'Switch to <b>Fixed</b> and press <b>Run again</b> twice. The Size column now says <b>(memory cache)</b> or <b>(disk cache)</b>.',
    'On real sites, a <b>Performance</b> recording also has the insight <b>Use efficient cache lifetimes</b>, for files that are kept too short. It says nothing here: files marked <code>no-store</code> are not on its list, so for those you must read the headers.',
  ],
  why: 'The browser follows the <code>Cache-Control</code> header. <code>no-store</code> means "never keep this". It is right for a bank statement and wrong for a photo.',
  fix: 'Give files a name that changes when their content changes, such as <code>trip-1.v2.jpg</code>, and let the browser keep them for a year. Keep the HTML itself fresh with <code>no-cache</code>, which means "ask first".',
  bad: `GET /trip-1.jpg\nCache-Control: no-store`,
  good: `GET /trip-1.v2.jpg\nCache-Control: public, max-age=31536000, immutable`,
  metrics: [{ key: 'cached', label: 'Photos from cache (of 8)', unit: '', whole: true, higher: true, good: 8, poor: 0 }, { key: 'ready', label: 'All photos shown', unit: 'ms', good: 1000, poor: 1500 }], words: ['cachecontrol'],
  assets: Object.fromEntries(TRIPS.map((_, i) => [`trip-${i + 1}.jpg`, (q) => ({ ...jpg(`trip-${i + 1}.jpg`), delay: 900, cache: q.has('v') ? 'public, max-age=31536000, immutable' : 'no-store' })])),
  demo: (fix) => `<div class="grid">${TRIPS.map((t, i) => `<div><img src="/caching/a/trip-${i + 1}.jpg${fix ? '?v=2' : ''}" width="800" height="500" style="width:100%;height:auto;background:var(--bg)" alt="${t}"><div>${t}</div></div>`).join('')}</div><p class="note" id="info">Loading photos…</p>
<script>
addEventListener('load', () => {
  const files = performance.getEntriesByType('resource').filter((f) => f.name.includes('/a/trip-'));
  const cached = files.filter((f) => f.transferSize === 0).length;
  lab.report('cached', cached);
  lab.report('ready', Math.max(...files.map((f) => f.responseEnd)));
  document.getElementById('info').textContent = cached ? cached + ' of 8 photos came from the cache.' : ${fix ? "'First visit: all 8 photos were downloaded. Press Run again to see the cache work.'" : "'All 8 photos were downloaded. Press Run again: it happens every time.'"};
});
</script>`,
};

const ICONS = 90;
const shape = (i) => {
  const c = `hsl(${(i * 47) % 360} 45% 45%)`, r = (i * 13) % 45;
  return [`<circle cx="12" cy="12" r="9" fill="${c}"/>`, `<rect x="4" y="4" width="16" height="16" rx="3" fill="${c}" transform="rotate(${r} 12 12)"/>`, `<path d="M12 2l10 18H2z" fill="${c}"/>`, `<path d="M12 2l3 7h7l-6 4 3 8-7-5-7 5 3-8-6-4h7z" fill="${c}"/>`][i % 4];
};
const tooMany = {
  id: 'too-many-requests', group, tab: 'Too many small files',
  title: '90 tiny files instead of one',
  problem: 'Every icon is its own file. Each is tiny, but the browser can only fetch six at a time from this server.',
  see: 'The icons appear in small groups, wave after wave, for about three seconds.',
  steps: [
    'Open the <b>Network</b> panel, choose the <b>Img</b> filter and press <b>Run again</b>. The line at the bottom counts 90 requests for less than 50 kB.',
    'Look at the <b>Waterfall</b> column: the bars form steps of six.',
    'Click one of the last icons and open <b>Timing</b>. Most of the time is <b>Queueing</b> or <b>Stalled</b>: the file was waiting for its turn, not downloading.',
    'Turn on the <b>Protocol</b> column (right-click a column name). It says <code>http/1.1</code>. In a Performance recording, the <b>Modern HTTP</b> insight warns about this on real sites, but it does not report localhost.',
  ],
  why: 'A request has a fixed cost, however small the file is. With HTTP/1.1 only six run at once, so 90 files need 15 rounds.',
  fix: 'Put the icons into one file (an SVG sprite) and pick each icon by its name. Also use HTTP/2 or HTTP/3 on the server, so many files can travel together.',
  bad: `<img src="icons/star.svg">\n<img src="icons/heart.svg">\n... 88 more`,
  good: `<svg><use href="icons.svg#star"></use></svg>\n<svg><use href="icons.svg#heart"></use></svg>`,
  metrics: [{ key: 'ready', label: 'All icons shown', unit: 'ms', good: 1000, poor: 2500 }, { key: 'count', label: 'Icon requests', unit: '', whole: true, good: 10, poor: 50 }], words: ['http1', 'waterfall'],
  assets: {
    'icons.svg': () => ({ type: 'image/svg+xml', delay: 200, body: `<svg xmlns="http://www.w3.org/2000/svg">${Array.from({ length: ICONS }, (_, i) => `<symbol id="i${i}" viewBox="0 0 24 24">${shape(i)}</symbol>`).join('')}</svg>` }),
    ...Object.fromEntries(Array.from({ length: ICONS }, (_, i) => [`icon-${i}.svg`, () => ({ type: 'image/svg+xml', delay: 200, body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${shape(i)}</svg>` })])),
  },
  demo: (fix) => `<h3>Pick an icon</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,34px);gap:10px;min-height:130px">${Array.from({ length: ICONS }, (_, i) => fix ? `<svg width="34" height="34" aria-hidden="true"><use href="/too-many-requests/a/icons.svg#i${i}"></use></svg>` : `<img src="/too-many-requests/a/icon-${i}.svg" width="34" height="34" alt="">`).join('')}</div>
<script>
addEventListener('load', () => setTimeout(() => {
  const files = performance.getEntriesByType('resource').filter((f) => f.name.includes('/a/icon'));
  lab.report('count', files.length);
  lab.report('ready', Math.max(...files.map((f) => f.responseEnd)));
}, 300));
</script>`,
};

const fonts = {
  id: 'fonts', group, tab: 'Invisible text',
  title: 'Text stays hidden until its font arrives',
  problem: 'The words are in the page, but the browser hides them while a slow font file downloads.',
  see: 'The box below is empty for almost three seconds, then the text appears. In the fixed version you can read it at once, and only the letter shapes change later.',
  steps: [
    'Open the <b>Network</b> panel, choose the <b>Font</b> filter and press <b>Run again</b>. The font takes about 2.8 seconds.',
    'While the box is empty, select the text with the mouse. The words are there, just not visible.',
    'Open the <b>Performance</b> panel and click <b>Record and reload</b>. The <b>Font display</b> insight names the font and the time you could save.',
    'In the <b>Elements</b> panel, click the text and open <b>Computed</b>. At the bottom, <b>Rendered fonts</b> shows which font is really used.',
  ],
  why: 'With <code>font-display: block</code>, Chrome hides the text for up to three seconds to avoid a visible change of font. It does the same when you set nothing. Other browsers can wait for a different time.',
  fix: 'Use <code>font-display: swap</code> so the text shows in a normal font first. Preload the one font you need early, and serve it from your own site.',
  bad: `@font-face {\n  font-family: Trail;\n  src: url(trail.woff2);\n  font-display: block; /* Chrome does the same without this line */\n}`,
  good: `<link rel="preload" href="trail.woff2" as="font" type="font/woff2" crossorigin>\n\n@font-face {\n  font-family: Trail;\n  src: url(trail.woff2);\n  font-display: swap;\n}`,
  metrics: [{ key: 'readable', label: 'Text readable', unit: 'ms', good: 1000, poor: 2500 }, 'lcp', 'cls'], words: ['fontdisplay', 'lcp', 'cls'],
  head: (fix) => `${fix ? '<link rel="preload" href="/fonts/a/trail.woff2" as="font" type="font/woff2" crossorigin>' : ''}<style>@font-face{font-family:Trail;src:url(/fonts/a/trail.woff2) format("woff2");font-weight:100 900;font-display:${fix ? 'swap' : 'block'}}#quote{font:600 30px/1.35 Trail,Georgia,serif;height:250px;overflow:hidden;margin:0;max-width:none}@media(max-width:1000px){#quote{font-size:22px}}</style>`,
  assets: { 'trail.woff2': () => ({ type: 'font/woff2', delay: 2800, body: asset('geist-mono-latin.woff2') }) },
  demo: () => `<p id="quote">Walk the ridge before sunrise. The path is easy, the air is cold, and for one hour the whole valley belongs to you. Bring water and a warm jacket.</p>
<script>
document.fonts.load('600 30px Trail').then(() => {
  if (lab.mode === 'broken') lab.report('readable', performance.now());
});
if (lab.mode === 'fixed') new PerformanceObserver((l) => lab.report('readable', l.getEntries()[0].startTime)).observe({ type: 'paint', buffered: true });
</script>`,
};

const B36 = 'abcdefghijklmnopqrstuvwxyz0123456789';
const junk = (() => {
  let s = 7;
  const word = (n) => { let out = ''; for (let i = 0; i < n; i++) { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; out += B36[(s >> 12) % 36]; } return out; };
  const names = ['drawChart', 'editVideo', 'exportPdf', 'renderMap', 'checkSpelling', 'syncCalendar'];
  return Array.from({ length: 3600 }, (_, i) => `function ${names[i % 6]}${i}(input){const table="${word(1100)}";let sum=0;for(const c of table)sum+=c.charCodeAt(0)*input;return sum}`).join('\n');
})();
const priceCode = `function showPrice(){document.getElementById('price').textContent='€ '+(2*240+35)+' for two people'}\ndocument.getElementById('go').addEventListener('click',showPrice);\nlab.report('ready',performance.now());\nlab.report('kb',performance.getEntriesByType('resource').filter((f)=>f.name.endsWith('.js')).reduce((s,f)=>s+f.encodedBodySize,0)/1000);\ndocument.getElementById('state').textContent='The button works now.';`;
const unused = {
  id: 'unused-code', group, tab: 'Unused JavaScript',
  title: 'The page downloads code it never uses',
  problem: 'One bundle holds the code for the whole site: charts, maps, video editing. This page needs one small function from it.',
  see: 'Click <b>Show price</b> right after the page loads. Nothing happens, because the button has no code yet. After more than two seconds it starts to work.',
  steps: [
    'Open the <b>Coverage</b> panel: press <kbd>Cmd</kbd> <kbd>Shift</kbd> <kbd>P</kbd> in DevTools, type "coverage", press <kbd>Enter</kbd>. Click the reload button in that panel.',
    'Find <code>everything.js</code>. Almost the whole bar is red, which means "downloaded but not run". Click the row to see it line by line.',
    'Open the <b>Network</b> panel with the <b>JS</b> filter. The file is about 2,700 kB, and the bar is long.',
    'Switch to <b>Fixed</b> and measure Coverage again.',
  ],
  why: 'Bundlers put everything that is imported into one file unless you split it. The browser must download and read all of it before the first line can run.',
  fix: 'Split the code per page, and load rare features with <code>import()</code> at the moment somebody uses them. Remove libraries you no longer need.',
  bad: `import { showPrice, drawChart, editVideo, renderMap } from './everything.js';`,
  good: `import { showPrice } from './price.js';\n\nchartButton.addEventListener('click', async () => {\n  const { drawChart } = await import('./chart.js');\n  drawChart();\n});`,
  metrics: [{ key: 'ready', label: 'Button works after', unit: 'ms', good: 500, poor: 1500 }, { key: 'kb', label: 'JavaScript sent', unit: 'kB', good: 300, poor: 1000 }], words: ['mainthread'],
  assets: {
    'everything.js': () => ({ type: 'text/javascript', body: `${junk}\n${priceCode}` }),
    'price.js': () => ({ type: 'text/javascript', body: priceCode }),
  },
  demo: (fix) => `<h3>Pine Ridge, two people</h3><div class="row"><button id="go" class="primary">Show price</button><b id="price"></b></div><p class="note" id="state">The button's code is still loading. Clicking does nothing.</p><script src="/unused-code/a/${fix ? 'price' : 'everything'}.js" defer></script>`,
};

const httpVersion = {
  id: 'http-version', group, tab: 'HTTP/1.1 or HTTP/2',
  title: 'An old protocol makes files wait in line',
  problem: 'The same 90 icons as in the tab before, still 90 files. This time the page stays the same and only the protocol changes.',
  see: 'With HTTP/1.1 the icons come in waves of six for about three seconds. With HTTP/2 all 90 appear together.',
  steps: [
    'Open the <b>Network</b> panel, right-click a column name and turn on <b>Protocol</b>. Press <b>Run again</b>. Every row says <code>http/1.1</code>.',
    'Look at the <b>Waterfall</b> column: steps of six. Click a late icon and open <b>Timing</b>: most of the time is <b>Queueing</b> or <b>Stalled</b>.',
    'Click <b>Fixed</b>. Chrome shows a warning page the first time, because the certificate was made on this computer. Click <b>Advanced</b>, then <b>Proceed to localhost</b>. This is only right for your own computer.',
    'The Protocol column now says <code>h2</code>, and all bars start at the same time.',
    'On real sites, the <b>Modern HTTP</b> insight in the Performance panel lists files that still use HTTP/1.1. It does not report localhost.',
  ],
  why: 'HTTP/1.1 sends one file at a time over a connection, and a browser opens only six connections to a site. HTTP/2 mixes many files on one connection, usually a hundred or more, so these icons do not wait for a free place.',
  fix: 'Turn on HTTP/2 (and HTTP/3 if you can) on your server or CDN. Many CDNs do it for you once the site uses HTTPS. On your own server it is often a setting, as in nginx below. Joining small files still helps a little, but far less than before.',
  bad: `# nginx\nserver {\n  listen 80;\n}`,
  good: `# nginx\nserver {\n  listen 443 ssl;\n  http2 on;\n  ssl_certificate     site.crt;\n  ssl_certificate_key site.key;\n}`,
  metrics: [{ key: 'ready', label: 'All icons shown', unit: 'ms', good: 1000, poor: 2500 }], words: ['http2', 'http1', 'protocol', 'waterfall'],
  // The two versions live on different addresses, so the readout sends its number along in the link.
  carry: true, https: true,
  assets: Object.fromEntries(Array.from({ length: ICONS }, (_, i) => [`icon-${i}.svg`, tooMany.assets[`icon-${i}.svg`]])),
  demo: (fix) => `<h3>Pick an icon</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,34px);gap:10px;min-height:130px">${Array.from({ length: ICONS }, (_, i) => `<img src="/http-version/a/icon-${i}.svg" width="34" height="34" alt="">`).join('')}</div><p class="note"><span id="info">Loading…</span>${fix ? '' : ` The Fixed version opens on <code>${HTTPS}</code>, and Chrome warns about its certificate once.`}</p>
<script>
addEventListener('load', () => setTimeout(() => {
  const files = performance.getEntriesByType('resource').filter((f) => f.name.includes('/a/icon'));
  lab.report('ready', Math.max(...files.map((f) => f.responseEnd)));
  document.getElementById('info').textContent = files.length + ' files over ' + files[0].nextHopProtocol + '.';
}, 300));
</script>`,
};

const video = {
  id: 'video', group, tab: 'Heavy video',
  title: 'The video must download completely before it starts',
  problem: 'A large video plays by itself at the top of the page. There is no picture to show until it is ready.',
  see: 'The box is empty for more than five seconds, then the video starts. In the fixed version a picture is there at once and the video follows quickly.',
  steps: [
    'Open the <b>Network</b> panel, choose the <b>Media</b> filter and press <b>Run again</b>. The file is about 5,400 kB, and nothing is visible until its bar ends.',
    'Open the <b>Performance</b> panel and click <b>Record and reload</b>. The <b>LCP</b> marker is at the first video frame, because the video is the largest thing on the screen.',
    'In the <b>Elements</b> panel, look at the <code>&lt;video&gt;</code> tag. It has no <code>poster</code>.',
    'Open the <b>Media</b> panel (<kbd>Cmd</kbd> <kbd>Shift</kbd> <kbd>P</kbd>, type "media") and press <b>Run again</b>. Select the player to see the size and format of the video.',
  ],
  why: 'Three mistakes add up. The file has far more detail than the box can show. Its index is at the end of the file, so the browser needs the end before it can play the start. And this server cannot send a part of a file, so the end comes only after everything else.',
  fix: 'Give the video a <code>poster</code>, make it smaller, and write the file with "fast start". Use a server or CDN that answers range requests. If the video is not needed at once, use <code>preload="none"</code> and let people press play.',
  bad: `<video autoplay muted loop src="trip-large.mp4"></video>`,
  good: `# smaller file, index at the front\nffmpeg -i trip-large.mp4 -vf scale=1280:-2 -crf 30 -movflags +faststart trip-small.mp4\n\n<video autoplay muted loop playsinline width="1280" height="800"\n       poster="trip.jpg" src="trip-small.mp4"></video>`,
  settle: 7500,
  metrics: ['lcp', { key: 'start', label: 'Video plays after', unit: 'ms', good: 1500, poor: 3000 }, { key: 'kb', label: 'Video download', unit: 'kB', good: 1000, poor: 3000 }], words: ['lcp', 'poster', 'faststart'],
  assets: {
    'trip-large.mp4': () => ({ body: asset('video-large.mp4'), type: 'video/mp4', headers: { 'Accept-Ranges': 'none' } }),
    'trip-small.mp4': () => ({ body: asset('video-small.mp4'), type: 'video/mp4', headers: { 'Accept-Ranges': 'none' } }),
    'trip.jpg': () => jpg('video-poster.jpg'),
  },
  demo: (fix) => `<video id="film" autoplay muted loop playsinline width="1280" height="800" ${fix ? 'poster="/video/a/trip.jpg" src="/video/a/trip-small.mp4"' : 'src="/video/a/trip-large.mp4"'} style="display:block;width:100%;height:auto;background:var(--bg);border-radius:6px"></video><p class="note" id="info">${fix ? 'The picture shows while the video loads.' : 'The box is empty while the video downloads.'}</p>
<script>
const film = document.getElementById('film');
film.addEventListener('playing', () => lab.report('start', performance.now()), { once: true });
const timer = setInterval(() => {
  const file = performance.getEntriesByName(film.currentSrc)[0];
  if (!file) return;
  clearInterval(timer);
  lab.report('kb', file.encodedBodySize / 1000);
  document.getElementById('info').textContent = 'File: ' + film.videoWidth + ' × ' + film.videoHeight + ' pixels, ' + Math.round(file.encodedBodySize / 1000).toLocaleString('en') + ' kB for ' + Math.round(film.duration) + ' seconds.';
}, 200);
</script>`,
};

export default [image, video, compression, caching, tooMany, httpVersion, fonts, unused];
