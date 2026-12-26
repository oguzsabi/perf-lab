const group = 'Over time';

const leak = {
  id: 'memory-leak', group, tab: 'Memory leak',
  title: 'Closed popups never leave the memory',
  problem: 'Each popup is removed from the page when it closes, but a forgotten event listener keeps it in memory for ever.',
  see: 'Click <b>Open and close 20 popups</b> several times. "Still in memory" only goes up, by about 20 MB per click. In the fixed version it goes back down when the browser cleans up.',
  steps: [
    'Open the <b>Memory</b> panel, choose <b>Heap snapshot</b> and take one.',
    'Click <b>Open and close 20 popups</b> three times, then take a second snapshot. DevTools cleans up memory before each snapshot, so what is left is really kept.',
    'In the second snapshot, type <code>Detached</code> in the filter. You find 60 detached <code>&lt;div&gt;</code> elements with the class <code>trip-popup</code>. Click one and read <b>Retainers</b> below: the path ends at a <code>resize</code> listener.',
    'Or choose <b>Detached elements</b> in the Memory panel, which lists them directly.',
    'Open <b>Performance monitor</b> and click the button again. <b>JS heap size</b>, <b>DOM nodes</b> and <b>JS event listeners</b> rise and never come back. The bin icon in the Performance panel (<b>Collect garbage</b>) does not help.',
  ],
  why: 'The browser frees memory only when nothing points to it. <code>window</code> lives as long as the page, it keeps the listener, the listener keeps the popup, and the popup keeps its data.',
  fix: 'Undo everything you start: remove listeners, clear timers, disconnect observers. An <code>AbortController</code> can remove many listeners with one call. In React, return a cleanup function from <code>useEffect</code>.',
  bad: `function openPopup() {\n  const popup = createPopup();\n  window.addEventListener('resize', () => place(popup));\n  popup.onclose = () => popup.remove();      // the listener stays\n}`,
  good: `function openPopup() {\n  const popup = createPopup();\n  const stop = new AbortController();\n  window.addEventListener('resize', () => place(popup), { signal: stop.signal });\n  popup.onclose = () => { popup.remove(); stop.abort(); };\n}`,
  metrics: [{ key: 'kept', label: 'Closed popups still in memory', unit: '', whole: true, good: 20, poor: 40 }, { key: 'heap', label: 'JavaScript memory', unit: 'MB', good: 40, poor: 60 }],
  waits: { kept: 'Use the demo to measure' }, words: ['gc', 'detached'],
  act: [{ click: '#go' }, { wait: 400 }, { click: '#go' }, { wait: 400 }, { click: '#go' }, { wait: 400 }, { gc: true }, { wait: 1500 }],
  demo: (fix) => `<div class="row"><button id="go" class="primary">Open and close 20 popups</button><span id="status">None opened yet.</span></div><div id="stage" style="min-height:70px;margin-top:12px"></div><p class="note">${fix ? 'The browser cleans up when it wants to, so the number can rise for a while before it falls. To force it, click <b>Collect garbage</b> (the bin icon) in the Performance or Memory panel.' : 'The demo stops at 400 popups, about 400 MB, to protect your browser.'}</p>
<script>
let opened = 0, freed = 0;
const stage = document.getElementById('stage');
const registry = new FinalizationRegistry(() => { freed++; });
function openPopup() {
  const popup = document.createElement('div');
  popup.className = 'trip-popup tile';
  popup.innerHTML = '<b>Trip details</b>' + '<span></span>'.repeat(60);
  popup.prices = Array.from({ length: 130000 }, Math.random); // about 1 MB
  stage.append(popup);
${fix ? `  const stop = new AbortController();
  window.addEventListener('resize', () => { popup.style.maxWidth = innerWidth / 2 + 'px'; }, { signal: stop.signal });
  popup.close = () => { popup.remove(); stop.abort(); };` : `  window.addEventListener('resize', () => { popup.style.maxWidth = innerWidth / 2 + 'px'; });
  popup.close = () => popup.remove();`}
  registry.register(popup);
  opened++;
  return popup;
}
document.getElementById('go').addEventListener('click', () => {
  if (opened >= 400) return;
  for (let i = 0; i < 20; i++) openPopup().close();
});
setInterval(() => {
  if (opened) { lab.report('kept', opened - freed); document.getElementById('status').textContent = opened + ' opened and closed, ' + (opened - freed) + ' still in memory'; }
  if (performance.memory) lab.report('heap', performance.memory.usedJSHeapSize / 1e6);
}, 500);
</script>`,
};

const back = {
  id: 'back-button', group, tab: 'Slow back button',
  title: 'Going back loads the page again',
  problem: 'The browser could keep this page ready in memory for the back button, but its headers forbid it.',
  see: 'Add a few items, click <b>Go to another page</b>, then go back. The broken page takes 1.5 seconds and your basket is empty again. The fixed page is there at once, with the basket as you left it.',
  steps: [
    'Open the <b>Application</b> panel. On the left, under Background services, choose <b>Back/forward cache</b>.',
    'Click <b>Test back/forward cache</b>. Chrome leaves the page and comes back by itself. It then says <b>Not served from back/forward cache</b> and lists the reasons.',
    'Open the <b>Network</b> panel, click the first row and open <b>Headers</b>. The page is sent with <code>Cache-Control: no-store</code>, and so is <code>profile.json</code>.',
    'Switch to <b>Fixed</b> and run the test again. It now says <b>Successfully served from back/forward cache</b>.',
  ],
  why: '<code>no-store</code> tells the browser to keep nothing. In Chrome 159 the header on the page alone no longer stops the back/forward cache, but this page also calls an API that answers with <code>no-store</code>. Together they do. Many sites with a login have exactly this pair. Other browsers can be stricter and refuse on the page header alone.',
  fix: 'Send <code>no-store</code> only for pages with truly private data. For the rest use <code>no-cache</code>, which means "keep it, but ask me before you use it again". When a page comes back from the bfcache, the <code>pageshow</code> event has <code>persisted: true</code>, and you can refresh old data there.',
  bad: `GET /basket             Cache-Control: no-store\nGET /api/profile.json   Cache-Control: no-store`,
  good: `GET /basket             Cache-Control: no-cache\nGET /api/profile.json   Cache-Control: no-store\n\naddEventListener('pageshow', (event) => {\n  if (event.persisted) refreshPrices();\n});`,
  metrics: [{ key: 'back', label: 'Going back took', unit: 'ms', good: 300, poor: 1000 }, 'ttfb'], waits: { back: 'Leave and come back to measure' }, words: ['bfcache', 'cachecontrol', 'ttfb'],
  act: [{ click: '#add' }, { click: '#leave' }, { wait: 2000 }, { click: '#back' }, { wait: 3000 }],
  document: (fix) => ({ delay: 1500, cache: fix ? 'no-cache' : 'no-store' }),
  assets: { 'profile.json': () => ({ type: 'application/json', body: '{"name":"Guest"}' }), next: () => ({ body: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><title>Another page</title><body style="font:17px/1.5 system-ui;max-width:560px;margin:80px auto;padding:0 20px"><h1>Another page</h1><p>Now go back and watch what happens. The back button of the browser does the same as this one.</p><button id="back" style="font:inherit;padding:8px 16px" onclick="sessionStorage.setItem('perf-lab:left',Date.now());history.back()">Go back</button></body></html>` }) },
  demo: (fix) => `<h3>Basket: <span id="n">0</span> items</h3><div class="row"><button id="add">Add an item</button><a class="button primary" id="leave" href="/back-button/a/next">Go to another page</a></div><p class="note"><span id="info">Loaded from the server.</span> Signed in as <span id="who">…</span>.</p>
<script>
fetch('/back-button/a/profile.json').then((r) => r.json()).then((p) => { document.getElementById('who').textContent = p.name; });
let items = 0;
document.getElementById('add').addEventListener('click', () => { document.getElementById('n').textContent = ++items; });
addEventListener('pageshow', (e) => {
  const left = Number(sessionStorage.getItem('perf-lab:left'));
  sessionStorage.removeItem('perf-lab:left');
  if (!left) return;
  lab.report('back', Date.now() - left);
  document.getElementById('info').textContent = e.persisted ? 'Restored from memory. Your basket is still here.' : 'Loaded from the server again. The basket was lost.';
});
</script>`,
};

export default [leak, back];
