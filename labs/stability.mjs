import { jpg } from '../lib/config.mjs';

const group = 'Layout stability';
// The photo at the top arrives last, so each new photo moves everything below it.
const PARTS = [
  ['wide-1', 'The first hour goes through pine forest. The path is wide and dry.', 2300],
  ['wide-2', 'After the bridge the climb begins. The view gets better with every turn.', 1700],
  ['wide-3', 'From the top you can see the whole valley. Most people stop here for lunch.', 1100],
  ['wide-4', 'The way back follows the river. It takes about two hours.', 500],
];

const images = {
  id: 'images-without-size', group, tab: 'Images without size',
  title: 'The text jumps each time an image loads',
  problem: 'The images have no width and height, so the browser gives them no space until they arrive.',
  see: 'Start reading the first paragraph. The text jumps down four times in two seconds, and you lose your place.',
  steps: [
    'Press <kbd>Cmd</kbd> <kbd>Shift</kbd> <kbd>P</kbd> in DevTools, type "rendering" and open the <b>Rendering</b> panel. Tick <b>Layout shift regions</b>, then press <b>Run again</b>. Everything that moves flashes. The flashing can be uncomfortable if you are sensitive to it.',
    'Open the <b>Performance</b> panel and click <b>Record and reload</b>. The <b>Layout shifts</b> track has a diamond for each jump. Click one to see which element moved and how far.',
    'The <b>Layout shift culprits</b> insight names the cause: <b>Unsized image element</b>.',
    'In the <b>Elements</b> panel, look at the <code>&lt;img&gt;</code> tags: no <code>width</code>, no <code>height</code>.',
  ],
  why: 'The browser learns the size of an image only when the file starts to arrive. Until then the image is 0 pixels high, so the text sits where the image will be.',
  fix: 'Always write <code>width</code> and <code>height</code> on images and videos. They do not fix the size on the page; they tell the browser the shape, so it can keep the right space. CSS <code>aspect-ratio</code> does the same.',
  bad: `<img src="ridge.jpg" alt="The ridge">`,
  good: `<img src="ridge.jpg" width="800" height="300" alt="The ridge">\n\nimg { width: 100%; height: auto; }`,
  metrics: ['cls'], words: ['cls'],
  assets: Object.fromEntries(PARTS.map(([f, , d]) => [`${f}.jpg`, () => ({ ...jpg(`${f}.jpg`), delay: d })])),
  demo: (fix) => `<h3>A day on Pine Ridge</h3>${PARTS.map(([f, text]) => `<img src="/images-without-size/a/${f}.jpg" ${fix ? 'width="800" height="300" ' : ''}alt="" style="width:100%;height:auto;margin-bottom:10px${fix ? ';background:var(--bg)' : ''}"><p>${text}</p>`).join('')}`,
};

const banner = {
  id: 'late-banner', group, tab: 'Late banner',
  title: 'A late banner pushes the buttons away',
  problem: 'Three banners are added above the content after the page is already on the screen.',
  see: 'Try to click <b>Keep my trip</b> right after the page loads. The buttons move down just before you click, so you miss or press the wrong one.',
  steps: [
    'Open the <b>Performance</b> panel. Before you record anything, the first screen shows live <b>CLS</b>. Press <b>Run again</b> and watch it go up three times.',
    'Click <b>Record and reload</b>. In the <b>Layout shifts</b> track, click a diamond. It lists the elements that moved, with their old and new position.',
    'Tick <b>Layout shift regions</b> in the <b>Rendering</b> panel and press <b>Run again</b> to see the moved area flash.',
    'Do not click in the page while you measure. A shift within half a second of a click does not count, because the browser thinks you caused it.',
  ],
  why: 'New content above old content pushes the old content down. Cookie notices, ads and "install our app" bars do this, because they arrive after the page.',
  fix: 'Show the banner over the page with <code>position: fixed</code>, so nothing has to move. If it must be inside the page, keep its space free from the start with <code>min-height</code>.',
  bad: `const bar = document.createElement('div');\nbar.textContent = 'Spring sale: 20% off';\nmain.prepend(bar);              // pushes everything down`,
  good: `.banners {\n  position: fixed;              /* over the page, moves nothing */\n  right: 16px;\n  bottom: 16px;\n}`,
  metrics: ['cls'], words: ['cls'],
  assets: { 'trip.jpg': () => jpg('trip-2.jpg') },
  demo: (fix) => `<img src="/late-banner/a/trip.jpg" width="800" height="240" alt="" style="width:100%;height:240px;object-fit:cover;margin-bottom:12px"><h3>Your trip to Pine Ridge</h3><p>4 to 9 May, two people. Do you want to keep it?</p><div class="row"><button class="primary" id="keep">Keep my trip</button><button id="cancel">Cancel my trip</button><b id="answer"></b></div>${fix ? '<p class="note">The banners are also smaller here, so they do not cover the page.</p>' : ''}
<script>
${fix ? `const space = document.createElement('div');
space.style.cssText = 'position:fixed;right:16px;bottom:16px;width:300px;display:grid;gap:8px';
document.body.append(space);` : `const space = document.querySelector('main');`}
function addBanner(title, text) {
  const bar = document.createElement('div');
  bar.style.cssText = 'padding:${fix ? 14 : 62}px 16px;margin-bottom:${fix ? 0 : 14}px;border-radius:8px;background:var(--accent);color:var(--panel)';
  bar.innerHTML = '<b>' + title + '</b><br>' + text;
  space.prepend(bar);
}
setTimeout(() => addBanner('Spring sale', '20% off all trips until Sunday.'), 1200);
setTimeout(() => addBanner('Get the app', 'See your tickets without internet.'), 1900);
setTimeout(() => addBanner('We use cookies', 'They remember your basket.'), 2600);
document.getElementById('keep').onclick = () => { document.getElementById('answer').textContent = 'Trip kept.'; };
document.getElementById('cancel').onclick = () => { document.getElementById('answer').textContent = 'Trip cancelled. Was that what you wanted?'; };
</script>`,
};

export default [images, banner];
