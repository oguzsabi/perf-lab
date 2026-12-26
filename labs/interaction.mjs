import { TRIPS } from '../lib/config.mjs';

const group = 'Interaction';
const clickFirst = 'Use the demo to measure';
const counter = `<span>Counter: <b id="count" style="display:inline-block;min-width:6ch;font-variant-numeric:tabular-nums">0</b></span>`;
const counterJs = `const count = document.getElementById('count');
(function tick() { count.textContent = Math.round(performance.now() / 10); requestAnimationFrame(tick); })();`;

const longTask = {
  id: 'long-task', group, tab: 'Click freezes the page',
  title: 'One long job freezes the page after a click',
  problem: 'Clicking the button starts almost a second of calculation in one piece. Until it ends, the page cannot react to anything.',
  see: 'Click <b>Calculate prices</b>. The counter stops, the button gives no feedback, and typing in the box does nothing until the work is done. In the fixed version the counter keeps running and the progress moves.',
  steps: [
    'Open the <b>Performance</b> panel, click <b>Record</b>, click <b>Calculate prices</b> in the page, then click <b>Stop</b>.',
    'In the <b>Main</b> track, find one wide block with red stripes. That is the long task. The blocks under it name the functions: <code>calculateAll</code> and <code>priceTrip</code>.',
    'The <b>Interactions</b> track shows your click as a bar about as long as the task.',
    'Open the <b>INP breakdown</b> insight. <b>Processing duration</b> is the longest part, so the click handler itself is slow.',
    'Open the <b>Bottom-up</b> tab and sort by self time to see which function used the time.',
  ],
  why: 'The main thread does one thing at a time. While your function runs, the browser cannot draw a frame or answer another click.',
  fix: 'Show feedback first, then do the work in small pieces and give the browser a turn between them with <code>scheduler.yield()</code>. For heavy calculation, move it to a Web Worker, which has its own thread. Safari does not have <code>scheduler.yield()</code> yet; <code>await new Promise((r) => setTimeout(r))</code> works everywhere.',
  bad: `button.onclick = () => {\n  for (const trip of trips) priceTrip(trip);\n  status.textContent = 'Done';\n};`,
  good: `button.onclick = async () => {\n  status.textContent = 'Working…';\n  let last = performance.now();\n  for (const trip of trips) {\n    priceTrip(trip);\n    if (performance.now() - last > 30) {\n      await scheduler.yield();   // let the browser draw and answer clicks\n      last = performance.now();\n    }\n  }\n  status.textContent = 'Done';\n};`,
  metrics: ['inp', 'longest'], waits: { inp: clickFirst }, words: ['inp', 'mainthread', 'longtask'],
  act: [{ click: '#go' }, { wait: 2500 }],
  demo: (fix) => `<h3>Prices for 200 trips</h3><div class="row"><button id="go" class="primary">Calculate prices</button>${counter}<input placeholder="Try to type while it works" aria-label="Typing test"></div><p class="note" id="status">Not started.</p>
<script>
${counterJs}
const status_ = document.getElementById('status');
function priceTrip(i) { const end = performance.now() + 4; let x = i; while (performance.now() < end) x = Math.sqrt(x * 3 + 1); return x; }
${fix ? `const pause = () => globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r));
async function calculateAll() {
  status_.textContent = 'Working…';
  const start = performance.now();
  let last = start;
  for (let i = 1; i <= 200; i++) {
    priceTrip(i);
    if (performance.now() - last > 30) { status_.textContent = 'Working: ' + i + ' of 200'; await pause(); last = performance.now(); }
  }
  status_.textContent = 'Done in ' + Math.round(performance.now() - start) + ' ms. It takes the same time or a bit longer, but the page never froze.';
}` : `function calculateAll() {
  status_.textContent = 'Working…';
  const start = performance.now();
  for (let i = 1; i <= 200; i++) priceTrip(i);
  status_.textContent = 'Done in ' + Math.round(performance.now() - start) + ' ms. You never saw "Working", because the browser had no chance to draw it.';
}`}
document.getElementById('go').addEventListener('click', calculateAll);
</script>`,
};

const thrash = {
  id: 'layout-thrashing', group, tab: 'Layout thrashing',
  title: 'The code makes the browser redo the layout again and again',
  problem: 'A loop changes one bar, then asks for a size, 2,500 times. Each question forces the browser to work out the layout again.',
  see: 'Click <b>Resize bars</b>. The page hangs for a moment before the bars change. In the fixed version the same change is instant.',
  steps: [
    'Open the <b>Performance</b> panel, click <b>Record</b>, click <b>Resize bars</b>, then click <b>Stop</b>.',
    'Zoom into the long task (scroll over it, or press <kbd>W</kbd>). Under <code>resizeBars</code> there are hundreds of thin purple blocks called <b>Layout</b>, side by side.',
    'Open the <b>Forced reflow</b> insight. It names the function and line that asked for the size.',
    'Click one purple block. The summary shows where the layout was forced.',
  ],
  why: 'Browsers wait and do the layout once, at the end of your code. But when you change something and then read <code>offsetWidth</code>, the answer must be correct now, so the browser cannot wait.',
  fix: 'Read first, then write. Take all the sizes you need before the loop, then make all the changes. For simple cases, let CSS do it with percentages.',
  bad: `for (const bar of bars) {\n  const width = box.offsetWidth;            // read: forces layout\n  bar.style.width = width * random() + 'px'; // write: makes it old\n}`,
  good: `const width = box.offsetWidth;              // read once\nfor (const bar of bars) {\n  bar.style.width = width * random() + 'px'; // only writes\n}`,
  metrics: ['inp', { key: 'took', label: 'Loop took', unit: 'ms', good: 50, poor: 200 }], waits: { inp: clickFirst, took: clickFirst }, words: ['reflow', 'inp', 'longtask'],
  act: [{ click: '#go' }, { wait: 2500 }],
  demo: (fix) => `<div class="row" style="margin-bottom:12px"><button id="go" class="primary">Resize bars</button><span id="status">2,500 bars</span></div><div id="box" style="height:260px;overflow:auto">${'<div class="b" style="height:5px;margin-bottom:2px;border-radius:2px;background:var(--accent);width:50%"></div>'.repeat(2500)}</div>
<script>
const box = document.getElementById('box');
const bars = document.querySelectorAll('.b');
function resizeBars() {
  const start = performance.now();
${fix ? `  const width = box.offsetWidth;
  for (const bar of bars) bar.style.width = width * Math.random() + 'px';` : `  for (const bar of bars) {
    const width = box.offsetWidth;
    bar.style.width = width * Math.random() + 'px';
  }`}
  lab.report('took', performance.now() - start);
  document.getElementById('status').textContent = '2,500 bars, loop took ' + Math.round(performance.now() - start) + ' ms';
}
document.getElementById('go').addEventListener('click', resizeBars);
</script>`,
};

const animation = {
  id: 'animation', group, tab: 'Jerky animation',
  title: 'The animation moves the wrong property',
  problem: 'The boxes move by changing <code>left</code>, so every frame needs the busy main thread.',
  see: 'The boxes stop and jump about once a second. In the fixed version they glide, although the page is exactly as busy.',
  steps: [
    'Open the <b>Rendering</b> panel (<kbd>Cmd</kbd> <kbd>Shift</kbd> <kbd>P</kbd>, type "rendering") and tick <b>Paint flashing</b>. The boxes flash green all the time, because they are drawn again in every frame.',
    'Open the <b>Performance</b> panel and record two seconds. In the <b>Main</b> track, <b>Layout</b> and <b>Paint</b> repeat for every frame.',
    'Look at the <b>Frames</b> track. During each long task called <code>otherWork</code>, frames are dropped or partly shown.',
    'Look at <b>CLS</b> above: moving <code>left</code> also counts as layout shift, so it is not 0. Moving with <code>transform</code> keeps it at 0.',
  ],
  why: 'Changing <code>left</code>, <code>top</code>, <code>width</code> or <code>height</code> means new layout and new paint, on the main thread. <code>transform</code> and <code>opacity</code> only change how a finished layer is shown, and the compositor can do that alone.',
  fix: 'Animate only <code>transform</code> and <code>opacity</code>. This page does 250 ms of other JavaScript every second in both versions, as many real pages do.',
  bad: `@keyframes move { from { left: 0 } to { left: 76% } }`,
  good: `@keyframes move { from { transform: translateX(0) }\n                  to   { transform: translateX(76cqw) } }`,
  metrics: [{ key: 'cls', label: 'CLS (side effect)', unit: '', plain: 'Watch the boxes instead', official: true }], words: ['compositor', 'mainthread', 'cls', 'longtask'],
  act: [{ wait: 2000 }],
  demo: (fix) => `<style>.track{position:relative;height:130px;margin-bottom:10px;background:var(--bg);border-radius:8px;container-type:inline-size;overflow:hidden}.mover{position:absolute;left:0;top:10px;width:24cqw;height:110px;border-radius:8px;background:var(--${fix ? 'ok' : 'bad'});animation:move 1.1s linear infinite alternate}
@keyframes move{${fix ? 'from{transform:translateX(0)}to{transform:translateX(76cqw)}' : 'from{left:0}to{left:76cqw}'}}</style>
<div class="track"><div class="mover"></div></div><div class="track"><div class="mover" style="animation-duration:1.4s"></div></div><div class="track"><div class="mover" style="animation-duration:1.7s"></div></div><p class="note">Animated property: <code>${fix ? 'transform' : 'left'}</code>. JavaScript cannot see how smooth it looks, so trust your eyes and the Performance panel here. The CLS number is a second effect of moving <code>left</code>.</p>
<script>
function otherWork() { const end = performance.now() + 250; let x = 0; while (performance.now() < end) x += Math.sqrt(x + 1); return x; }
setInterval(otherWork, 1000);
</script>`,
};

const scroll = {
  id: 'scroll', group, tab: 'Slow scrolling',
  title: 'Scrolling waits for JavaScript',
  problem: 'The page stops the normal scrolling and moves the list with its own code. That code measures all 600 cards at every step.',
  see: 'Scroll inside the list with a mouse wheel or trackpad. It moves late and in jumps. In the fixed version it follows your fingers.',
  steps: [
    'Open the <b>Rendering</b> panel and tick <b>Scrolling performance issues</b>. The list is marked, because it has a wheel listener that can block scrolling.',
    'Open the <b>Performance</b> panel, click <b>Record</b>, scroll inside the list for two seconds, then click <b>Stop</b>.',
    'In the <b>Main</b> track you see many <b>Event: wheel</b> tasks, each with <code>moveList</code>, <code>markVisibleTrips</code> and purple style and layout blocks inside.',
    'In the <b>Elements</b> panel, select <code>#list</code> and open the <b>Event Listeners</b> tab. One wheel listener there has passive set to false and calls <code>preventDefault()</code>: that is the problem. The other one only measures for the readout.',
  ],
  why: 'Normally the compositor scrolls, even when the main thread is busy. A wheel or touch listener that is not passive may call <code>preventDefault()</code>, so the browser has to wait for it. If the listener never cancels, Chrome waits only at the start of each scroll. This one cancels every time, so every step waits for the main thread. Scripts for "smooth scrolling" often work like this.',
  fix: 'Let the browser scroll. If you must listen to the wheel, add <code>{ passive: true }</code>, which promises not to stop the scroll. To find out what is visible, use <code>IntersectionObserver</code>: it calls you only when something changes.',
  bad: `list.addEventListener('wheel', (event) => {\n  event.preventDefault();              // stops the normal scrolling\n  for (const card of cards) {\n    card.style.height = 'auto';                      // write\n    card.style.height = card.offsetHeight + 'px';    // read, then write\n    card.classList.toggle('visible', isOnScreen(card));\n  }\n  list.scrollTop += event.deltaY;      // scrolls by hand\n}, { passive: false });`,
  good: `// no wheel listener: the browser scrolls by itself\nconst seen = new IntersectionObserver((entries) => {\n  for (const e of entries)\n    e.target.classList.toggle('visible', e.isIntersecting);\n}, { root: list });\ncards.forEach((card) => seen.observe(card));`,
  metrics: [{ key: 'gap', label: 'Longest wait for a frame', unit: 'ms', good: 50, poor: 100 }, 'longest'], waits: { gap: 'Scroll the list to measure' }, words: ['passive', 'reflow', 'mainthread'],
  act: [{ wheel: '#list', distance: 2400 }, { wait: 800 }],
  demo: (fix) => `<h3>600 trips</h3><div id="list" style="height:320px;overflow:auto">${Array.from({ length: 600 }, (_, i) => `<div class="tile card" style="margin-bottom:8px;border-left:2px solid var(--accent)"><b>${TRIPS[i % 8]} ${i + 1}</b>From € ${120 + (i * 37) % 900}</div>`).join('')}</div>
<style>.card.visible{border-left-width:8px!important}</style>
<script>
const list = document.getElementById('list');
const cards = document.querySelectorAll('.card');
${fix ? `const seen = new IntersectionObserver((entries) => {
  for (const e of entries) e.target.classList.toggle('visible', e.isIntersecting);
}, { root: list });
cards.forEach((card) => seen.observe(card));` : `function markVisibleTrips() {
  for (const card of cards) {
    card.style.height = 'auto';
    card.style.height = card.offsetHeight + 'px';
    const { top } = card.getBoundingClientRect();
    card.classList.toggle('visible', top > 0 && top < innerHeight);
  }
}
function moveList(event) {
  event.preventDefault();
  markVisibleTrips();
  list.scrollTop += event.deltaY;
}
list.addEventListener('wheel', moveList, { passive: false });`}
// Measures the time between two frames, only while the wheel is moving.
let until = 0, last = 0, worst = 0;
list.addEventListener('wheel', () => {
  if (performance.now() > until) { last = 0; requestAnimationFrame(frame); }
  until = performance.now() + 250;
}, { passive: true });
function frame(now) {
  if (last && now - last > worst) lab.report('gap', worst = now - last);
  last = now;
  if (performance.now() < until) requestAnimationFrame(frame); else until = 0;
}
</script>`,
};

const ROWS = 40000;
const dom = {
  id: 'dom-size', group, tab: 'Too many elements',
  title: 'The page holds 40,000 rows at once',
  problem: 'Only nine rows fit in the box, but all 40,000 are in the page: 200,000 elements.',
  see: 'Click <b>Compact rows</b>. One small style change takes a long moment. In the fixed version the list scrolls the same way, but the click is instant.',
  steps: [
    'Open the <b>Performance</b> panel, click <b>Record</b>, click <b>Compact rows</b>, then click <b>Stop</b>.',
    'In the <b>Main</b> track, the time is not in your JavaScript. It is in the purple blocks <b>Recalculate style</b> and <b>Layout</b>. Click them: the summary says how many elements were affected.',
    'Open the <b>Optimize DOM size</b> insight. It shows the total number of elements and the element with the most children.',
    'Open <b>Performance monitor</b> (<kbd>Cmd</kbd> <kbd>Shift</kbd> <kbd>P</kbd>, type the name) and compare <b>DOM nodes</b> in both versions.',
  ],
  why: 'The browser must check the style and position of every element that a change can touch, also those you cannot see.',
  fix: 'Create only the rows on the screen: a virtual list, or simply pages of 50 rows. For long articles, <code>content-visibility: auto</code> lets the browser skip parts that are off the screen.',
  bad: `list.innerHTML = trips.map(rowHtml).join('');   // 40,000 rows`,
  good: `list.onscroll = () => {\n  const first = Math.floor(list.scrollTop / ROW_HEIGHT);\n  visible.style.top = first * ROW_HEIGHT + 'px';\n  visible.innerHTML = trips.slice(first, first + 14).map(rowHtml).join('');\n};`,
  metrics: ['inp', { key: 'nodes', label: 'Elements in the page', unit: '', whole: true, good: 1500, poor: 5000 }], waits: { inp: clickFirst }, words: ['dom', 'virtual', 'inp', 'reflow'],
  act: [{ click: '#go' }, { wait: 3000 }],
  demo: (fix) => `<div class="row" style="margin-bottom:12px"><button id="go" class="primary">Compact rows</button><span>${ROWS.toLocaleString('en')} trips</span></div>
<style>#list{height:330px;overflow:auto;position:relative;border:1px solid var(--line);border-radius:8px}.r{display:grid;grid-template-columns:70px 1fr 1fr 80px;height:36px;align-items:center;padding:0 12px;border-bottom:1px solid var(--line)}.compact .r{padding:0 4px;font-size:13px;letter-spacing:.01em}</style>
<div id="list"></div>
<script>
const list = document.getElementById('list');
const names = ${JSON.stringify(TRIPS)};
const rowHtml = (i) => '<div class="r"><span>' + (i + 1) + '</span><span>' + names[i % 8] + '</span><span>May ' + (1 + i % 30) + '</span><span>€ ' + (120 + i * 37 % 900) + '</span></div>';
${fix ? `list.innerHTML = '<div style="height:' + ${ROWS} * 36 + 'px"></div><div id="visible" style="position:absolute;left:0;right:0;top:0"></div>';
const visible = document.getElementById('visible');
function drawRows() {
  const first = Math.min(${ROWS} - 14, Math.floor(list.scrollTop / 36));
  visible.style.top = first * 36 + 'px';
  visible.innerHTML = Array.from({ length: 14 }, (_, k) => rowHtml(first + k)).join('');
}
list.addEventListener('scroll', drawRows, { passive: true });
drawRows();` : `function drawRows() { list.innerHTML = Array.from({ length: ${ROWS} }, (_, i) => rowHtml(i)).join(''); }
drawRows();`}
document.getElementById('go').addEventListener('click', () => list.classList.toggle('compact'));
addEventListener('load', () => lab.report('nodes', document.querySelectorAll('*').length));
</script>`,
};

const phone = {
  id: 'slow-phone', group, tab: 'Fast here, slow on a phone',
  title: 'Fast on your computer, slow on a phone',
  problem: 'The click feels fine on a good computer. On a cheap phone the same code runs several times slower and the page freezes.',
  see: 'Click <b>Find best trips</b> now: it is quick, and INP is probably Good. Then slow the CPU down with step 1 and click again. The counter stops and INP becomes Poor.',
  steps: [
    'Open the <b>Performance</b> panel. Under <b>Environment settings</b>, set <b>CPU</b> to <b>6× slowdown</b>. Keep DevTools open: the setting ends when you close it.',
    'Press <b>Run again</b>, then click <b>Find best trips</b>. The INP above is now over 500 ms.',
    'Click <b>Record</b>, click the button, click <b>Stop</b>. The task <code>findBest</code> is one long block, and the <b>INP breakdown</b> insight shows it as <b>Processing duration</b>.',
    'Switch to <b>Fixed</b> with the slowdown still on. The work takes as long as before, but the counter keeps moving and INP stays Good.',
    'Set CPU back to <b>No throttling</b> when you are done, or every other tab will look slow.',
    'The device toolbar (<kbd>Cmd</kbd> <kbd>Shift</kbd> <kbd>M</kbd>) changes only screen size and touch, not speed. For the real thing, connect an Android phone by USB, open <code>chrome://inspect</code>, add port forwarding for this port, and open the same address on the phone.',
  ],
  why: 'Developers have fast computers. Many visitors have phones whose processor is several times slower, and JavaScript speed depends mostly on the processor. At 6× slowdown, a task of 100 ms takes about 600 ms. The setting is an estimate, not an exact copy of a phone.',
  fix: 'Test with CPU throttling as a habit. Split work by time, not by number of items: "stop after 30 ms" fits every device, while "100 items per step" is too much for a slow one. Send less work to the browser where you can.',
  bad: `button.onclick = () => {\n  for (const trip of trips) score(trip);   // 100 ms here, 600 ms at 6x slowdown\n  showBest();\n};`,
  good: `button.onclick = async () => {\n  let last = performance.now();\n  for (const trip of trips) {\n    score(trip);\n    if (performance.now() - last > 30) {    // time, not a number of items\n      await scheduler.yield();\n      last = performance.now();\n    }\n  }\n  showBest();\n};`,
  metrics: ['inp', 'longest'], waits: { inp: clickFirst }, words: ['throttling', 'inp', 'mainthread', 'longtask'],
  act: [{ cpu: 6 }, { click: '#go' }, { wait: 3000 }],
  demo: (fix) => `<h3>Best trips for you</h3><div class="row"><button id="go" class="primary">Find best trips</button>${counter}</div><p class="note" id="status">4,000 trips to compare.</p>
<script>
${counterJs}
const status_ = document.getElementById('status');
// A fixed amount of work, so its time depends on the processor.
function score(i) { let x = i + 1; for (let k = 0; k < WORK; k++) x = Math.sin(x) * 1000 + Math.sqrt(k + i); return x; }
${fix ? `const pause = () => globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r));
async function findBest() {
  const start = performance.now();
  let last = start, best = -Infinity;
  for (let i = 0; i < 4000; i++) {
    best = Math.max(best, score(i));
    if (performance.now() - last > 30) { status_.textContent = 'Comparing: ' + i + ' of 4,000'; await pause(); last = performance.now(); }
  }` : `function findBest() {
  const start = performance.now();
  let best = -Infinity;
  for (let i = 0; i < 4000; i++) best = Math.max(best, score(i));`}
  status_.textContent = 'Done in ' + Math.round(performance.now() - start) + ' ms. Best score: ' + best.toFixed(1);
}
document.getElementById('go').addEventListener('click', findBest);
</script>`.replace('WORK', '2000'),
};

export default [longTask, phone, thrash, animation, scroll, dom];
