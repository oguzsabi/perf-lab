import { setTimeout as wait } from 'node:timers/promises';
import { jpg, TRIPS } from '../lib/config.mjs';
import thirdParty from './third-party.mjs';
import serviceWorker from './service-worker.mjs';

const group = 'Loading';
const queries = [['user', 'Find the user', 650], ['trips', 'Load the trips', 800], ['prices', 'Load the prices', 750]];
const WIDGETS = [['weather', 'Weather', '14°C, clear'], ['trips', 'Next trip', 'Pine Ridge, 4 May'], ['balance', 'Balance', '€ 420.00'], ['messages', 'Messages', '3 unread'], ['friends', 'Friends', '5 online'], ['offers', 'Offers', '2 new']];

const ttfb = {
  id: 'ttfb', group, tab: 'Slow server response',
  title: 'The server takes too long to answer',
  problem: 'The browser asks for the page and gets nothing for more than two seconds.',
  see: 'After you click the tab, nothing happens. The old page stays there with a loading spinner in the browser tab, then the whole new page appears at once.',
  steps: [
    'Open the <b>Network</b> panel and press <b>Run again</b> on this page.',
    'Click the first row, <code>ttfb</code>, then its <b>Timing</b> tab. <b>Waiting for server response</b> is about 2,200 ms. <b>Content download</b> is tiny, so file size is not the problem.',
    'In the same tab, scroll to <b>Server Timing</b>. This server reports the time of each query, so you can see which part is slow.',
    'In the <b>Performance</b> panel, click <b>Record and reload</b>. The <b>Document request latency</b> insight says the server responded slowly.',
  ],
  why: 'The server runs three database queries one after another before it sends anything. The browser cannot start on the CSS, images or scripts, because it does not know about them yet. So every later number gets worse too.',
  fix: 'Run independent queries at the same time, add the missing index, and cache results that rarely change. If one part must stay slow, send the top of the page first and stream the rest.',
  bad: `const user   = await db.user(id);      // 650 ms\nconst trips  = await db.trips();       // 800 ms\nconst prices = await db.prices();      // 750 ms`,
  good: `const [user, trips, prices] = await Promise.all([\n  db.user(id),\n  cache.get('trips', () => db.trips()),\n  cache.get('prices', () => db.prices()),\n]);`,
  metrics: ['ttfb', 'fcp', 'lcp'], words: ['ttfb', 'fcp', 'lcp'],
  async document(fix) {
    const times = queries.map(([, , ms]) => fix ? Math.round(ms / 12) : ms);
    if (fix) await Promise.all(times.map((ms) => wait(ms)));
    else for (const ms of times) await wait(ms);
    return { headers: { 'Server-Timing': queries.map(([k, d], i) => `${k};desc="${d}";dur=${times[i]}`).join(', ') } };
  },
  demo: (fix) => {
    let at = 0;
    const total = 2200;
    return `<h3>What the server did before it answered</h3>${queries.map(([, name, ms]) => {
      const t = fix ? Math.round(ms / 12) : ms;
      const left = fix ? 0 : at; at += t;
      return `<div style="margin:10px 0"><div>${name}: <b>${t} ms</b></div><div style="background:var(--bg);border-radius:4px"><div style="height:16px;border-radius:4px;background:var(--${fix ? 'ok' : 'bad'});margin-left:${left / total * 100}%;width:${t / total * 100}%"></div></div></div>`;
    }).join('')}<p class="note">${fix ? 'All three run together. One uses an index and two come from the cache.' : 'Each query waits for the one before it.'} There is no real database behind this page: the server waits this long instead.</p>`;
  },
};

const blocking = {
  id: 'render-blocking', group, tab: 'Render-blocking files',
  title: 'CSS and JavaScript stop the page from drawing',
  problem: 'The HTML arrives fast, but the browser may not show it until two slow files in the head are finished.',
  see: 'The old page stays, or the screen is white, for about three seconds. Then everything appears together, although the text was in the HTML from the start.',
  steps: [
    'Open the <b>Network</b> panel and press <b>Run again</b>. <code>theme.css</code> and <code>widgets.js</code> have long bars, and the page is empty until they end.',
    'Open the <b>Performance</b> panel and click <b>Record and reload</b>. The <b>Render-blocking requests</b> insight lists both files and how long they blocked.',
    'In the same recording, look at the <b>FCP</b> marker. It comes right after the last blocking file.',
    'In the Network track of the recording, blocking files have a red mark in their corner.',
  ],
  why: 'A stylesheet in the head blocks drawing, because the browser does not want to show an unstyled page. A plain script blocks reading the rest of the HTML, because the script could change it.',
  fix: 'Put the few styles needed for the first screen in the HTML. Load the rest without blocking. Add <code>defer</code> to scripts, so they run after the HTML is read.',
  bad: `<head>\n  <link rel="stylesheet" href="theme.css">\n  <script src="widgets.js"></script>\n</head>`,
  good: `<head>\n  <style>/* only what the first screen needs */</style>\n  <link rel="stylesheet" href="theme.css" media="print" onload="this.media='all'">\n  <script src="widgets.js" defer></script>\n</head>`,
  metrics: ['fcp', 'lcp', 'ttfb'], words: ['blocking', 'fcp', 'lcp', 'mainthread'],
  head: (fix) => fix
    ? `<link rel="stylesheet" href="/render-blocking/a/theme.css" media="print" onload="this.media='all'"><script src="/render-blocking/a/widgets.js" defer></script>`
    : `<link rel="stylesheet" href="/render-blocking/a/theme.css"><script src="/render-blocking/a/widgets.js"></script>`,
  assets: {
    'theme.css': () => ({ type: 'text/css', delay: 3200, body: '.tile.themed{background:#0b5e78;color:#fff;border-color:#0b5e78}' }),
    'widgets.js': () => ({ type: 'text/javascript', delay: 2400, body: "document.addEventListener('DOMContentLoaded',()=>{document.getElementById('chat').textContent='Chat is ready'})" }),
  },
  demo: () => `<h3>Trips for this spring</h3><p>This text was in the HTML from the first moment.</p><div class="grid">${TRIPS.slice(0, 3).map((t) => `<div class="tile themed"><b>${t}</b>From € 240</div>`).join('')}<div class="tile"><b>Support</b><span id="chat">Chat is loading</span></div></div><p class="note">The blue colour comes from <code>theme.css</code>, the chat line from <code>widgets.js</code>. Neither is needed to read the page.</p>`,
};

const discovery = {
  id: 'lcp-discovery', group, tab: 'Main image found late',
  title: 'The browser finds the main image too late',
  problem: 'The image itself is small and fine. But only JavaScript knows about it, so the browser cannot start the download early.',
  see: 'The page and its text are there, with a big empty box. After about four seconds the photo pops in.',
  steps: [
    'Open the <b>Network</b> panel and press <b>Run again</b>. <code>hero.jpg</code> starts only after <code>slider.js</code> has finished. The <b>Initiator</b> column names the script that asked for it.',
    'Open the <b>Performance</b> panel and click <b>Record and reload</b>.',
    'Open the <b>LCP breakdown</b> insight. <b>Resource load delay</b> is the longest part: time in which the image could have been loading, but was not.',
    'Open the <b>LCP request discovery</b> insight. It shows which checks fail: the image is not in the first HTML, it is lazy, and it has no high priority.',
  ],
  why: 'The browser reads the HTML early and starts downloading the images it finds there. An image that a script adds later, or a CSS background, is found much later. A <code>loading="lazy"</code> image also waits until the browser knows where it is on the page.',
  fix: 'Put the main image in the HTML as a normal <code>&lt;img&gt;</code> with <code>fetchpriority="high"</code>. Use <code>loading="lazy"</code> only for images further down the page.',
  bad: `// slider.js\nconst img = new Image();\nimg.loading = 'lazy';\nimg.src = 'hero.jpg';\nslider.append(img);`,
  good: `<img src="hero.jpg" fetchpriority="high"\n     width="1600" height="1000" alt="Pine Ridge at sunrise">`,
  metrics: ['lcp', 'fcp'], words: ['lcp', 'fcp', 'waterfall'],
  assets: {
    'slider.js': () => ({ type: 'text/javascript', delay: 2900, body: `const img = new Image();\nimg.loading = 'lazy';\nimg.alt = 'Pine Ridge at sunrise';\nimg.style.cssText = 'width:100%;height:100%';\nimg.src = '/lcp-discovery/a/hero.jpg';\ndocument.getElementById('slider').append(img);\n` }),
    'hero.jpg': () => ({ ...jpg('hero-1600.jpg'), delay: 1200 }),
  },
  demo: (fix) => `<div id="slider" style="aspect-ratio:16/10;background:var(--bg);border-radius:6px">${fix ? '<img src="/lcp-discovery/a/hero.jpg" fetchpriority="high" width="1600" height="1000" alt="Pine Ridge at sunrise" style="height:auto">' : ''}</div><h3 style="margin-top:12px">Pine Ridge</h3>${fix ? '' : '<script src="/lcp-discovery/a/slider.js" defer></script>'}<p class="note">Both versions load the same file from the same server, which takes 1.2 seconds to answer.</p>`,
};

const chain = {
  id: 'request-chain', group, tab: 'Requests one by one',
  title: 'Each request waits for the one before it',
  problem: 'Six small requests could run together. The code waits for each answer before it sends the next question.',
  see: 'The boxes fill in one at a time, like a slow queue. In the fixed version they fill in together.',
  steps: [
    'Open the <b>Network</b> panel, choose the <b>Fetch/XHR</b> filter and press <b>Run again</b>.',
    'Look at the <b>Waterfall</b> column. The six bars form a staircase: each starts where the last one ends. That shape always means "one after another".',
    'Click one request and open <b>Timing</b>. Each takes only about 500 ms, so no single request is slow. The order is the problem.',
    'Switch to <b>Fixed</b>. The bars now start at the same point.',
  ],
  why: '<code>await</code> inside a loop stops the loop until the answer arrives. Six waits of half a second become three seconds. The same happens when each component fetches its own data only after its parent has finished.',
  fix: 'Start requests that do not need each other at the same time with <code>Promise.all</code>. If they do depend on each other, let the server join them and answer once.',
  bad: `for (const name of widgets) {\n  const res = await fetch('/api/' + name);\n  show(name, await res.json());\n}`,
  good: `await Promise.all(widgets.map(async (name) => {\n  const res = await fetch('/api/' + name);\n  show(name, await res.json());\n}));`,
  metrics: [{ key: 'ready', label: 'All boxes filled', unit: 'ms', good: 1000, poor: 2500 }, 'ttfb'], words: ['waterfall', 'ttfb'],
  assets: Object.fromEntries(WIDGETS.map(([k, , text]) => [`${k}.json`, () => ({ type: 'application/json', delay: 500, body: JSON.stringify({ text }) })])),
  demo: (fix) => `<h3>Your dashboard</h3><div class="grid">${WIDGETS.map(([k, t]) => `<div class="tile"><b>${t}</b><span id="w-${k}">Loading…</span></div>`).join('')}</div>
<script>
const widgets = ${JSON.stringify(WIDGETS.map(([k]) => k))};
async function loadWidget(name) {
  const res = await fetch('/request-chain/a/' + name + '.json');
  document.getElementById('w-' + name).textContent = (await res.json()).text;
}
async function loadDashboard() {
  ${fix ? 'await Promise.all(widgets.map(loadWidget));' : 'for (const name of widgets) await loadWidget(name);'}
  lab.report('ready', performance.now());
}
loadDashboard();
</script>`,
};

export default [ttfb, blocking, discovery, chain, thirdParty, serviceWorker];
