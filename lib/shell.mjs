import { readFileSync } from 'node:fs';
import { METRICS, WORDS } from './metrics.mjs';

const file = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const css = file('style.css').replace(/\n/g, '');
const client = file('client.js');
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Hand-picked: common problems that are worth fixing. They also stay in their own group below.
const TOP = ['image-size', 'lcp-discovery', 'render-blocking', 'ttfb', 'long-task', 'third-party', 'unused-code', 'images-without-size'];

const nav = (labs, current) => {
  const top = TOP.map((id) => {
    const lab = labs.find((l) => l.id === id);
    if (!lab) throw new Error(`Top problems: there is no tab "${id}"`);
    return lab;
  });
  const groups = [['Top problems', top], ...Object.entries(Object.groupBy(labs, (l) => l.group))];
  return `<nav aria-label="Performance problems"><a class="home" href="/"${current ? '' : ' aria-current="page"'}>Perf Lab</a>${groups
    .map(([name, list]) => `<h2>${name}</h2>${list.map((l) => `<a href="/${l.id}"${l.id === current ? ' aria-current="page"' : ''}>${l.tab}</a>`).join('')}`).join('')}</nav>`;
};

const html = ({ title, head = '', body, cls = '' }) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
${head}<style>${css}</style></head><body class="${cls}">${body}</body></html>`;

export function labPage(lab, labs, fix) {
  const mode = fix ? 'fixed' : 'broken';
  const metrics = Object.fromEntries(lab.metrics.map((m) => typeof m === 'string' ? [m, METRICS[m]] : [m.key, m]));
  const script = client.replace('__CONFIG__', () => JSON.stringify({ id: lab.id, mode, metrics, carry: lab.carry }));
  const own = Object.values(metrics).some((m) => !m.official);
  return html({
    title: `${lab.tab} (${mode}) - Perf Lab`,
    cls: `${mode}-page`,
    head: `<script>${script}</script>${lab.head?.(fix) ?? ''}`,
    body: `${nav(labs, lab.id)}<main>
<h1>${lab.title}</h1><p class="lead">${lab.problem}</p>
<div class="bar"><div class="switch" role="group" aria-label="Version"><a class="broken" href="/${lab.id}"${fix ? '' : ' aria-current="true"'}>Broken</a><a class="fixed" href="/${lab.id}?fix=1"${fix ? ' aria-current="true"' : ''}>Fixed</a></div><a class="button" id="again" href="" onclick="location.reload();return false">Run again</a></div>
<div class="readout">${Object.entries(metrics).map(([k, m]) => `<div class="metric" data-metric="${k}">${m.label}<span class="value">–</span><span class="rate">${lab.waits?.[k] ?? 'Measuring'}</span><span class="other"></span></div>`).join('')}</div>
<section class="demo" aria-label="Demo">${lab.demo(fix)}</section>
<h2>What you should see</h2><p>${lab.see}</p>
<h2>Find it in DevTools</h2><p>Stay on the <b>Broken</b> version and open DevTools with <kbd>Cmd</kbd> <kbd>Option</kbd> <kbd>I</kbd> (Windows: <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>I</kbd>).</p><ol>${lab.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
<h2>Why it happens</h2><p>${lab.why}</p>
<h2>How to fix it</h2><p>${lab.fix}</p>
<div class="codes"><div class="b"><p>Broken</p><pre><code>${esc(lab.bad)}</code></pre></div><div class="g"><p>Fixed</p><pre><code>${esc(lab.good)}</code></pre></div></div>
<h2>Words used here</h2><dl>${lab.words.map((w) => `<dt>${WORDS[w][0]}</dt><dd>${WORDS[w][1]}</dd>`).join('')}</dl>
${own ? `<p class="note">${Object.values(metrics).filter((m) => !m.official).map((m) => `"${m.label}"`).join(', ')}: Good and Poor here use this project's own limits. The other limits are Google's.</p>` : ''}
</main>`,
  });
}

export function homePage(labs) {
  const vital = (k) => `<tr><td><b>${WORDS[k][0]}</b></td><td>${WORDS[k][1]}</td></tr>`;
  return html({
    title: 'Perf Lab',
    body: `${nav(labs, null)}<main><h1>See web performance problems, then find them in DevTools</h1>
<p class="lead">Each tab on the left is a real page with one real problem. The slow server really waits, the big image is big, the leak leaks. Only the work behind them is a stand-in: there is no real database or chat company.</p>
<h2>How to use a tab</h2><ol>
<li>Open it and watch the page. The <b>Broken</b> version loads first.</li>
<li>Read the numbers above the demo. The page measures itself with the browser's own performance data.</li>
<li>Open DevTools and follow the steps on the page to find the cause.</li>
<li>Switch to <b>Fixed</b> and do the same again. The readout keeps the number from the other version, so you can compare.</li></ol>
<h2>Set up DevTools once</h2><ol>
<li>Use Chrome. The panel names on these pages were checked in Chrome 159.</li>
<li>Use an Incognito window, because extensions add their own work to the recordings.</li>
<li>Leave throttling off, except in the phone tab. The server already sends each file like an 8 Mbit/s connection with a delay of at least 40 ms, the same for both versions.</li>
<li>In the Network panel, leave <b>Disable cache</b> off. It would hide the caching tab's result.</li>
<li>Docking DevTools at the bottom (three-dot menu, Dock side) leaves the page its full width.</li></ol>
<h2>Which panel answers which question</h2><div class="scroll"><table><tr><th>Question</th><th>Where to look</th></tr>
<tr><td>Why is it slow to appear?</td><td><b>Network</b> for the files, then <b>Performance</b> with "Record and reload" for the order of events</td></tr>
<tr><td>Why does it jump?</td><td><b>Performance</b>, Layout shifts track, or <b>Rendering</b> with "Layout shift regions" to see it live</td></tr>
<tr><td>Why does it freeze when I click?</td><td><b>Performance</b>: record, click, stop, then read the Interactions and Main tracks</td></tr>
<tr><td>Why does it get slower over time?</td><td><b>Memory</b> heap snapshots, and <b>Performance monitor</b> for live counts</td></tr>
<tr><td>How much code is never used?</td><td><b>Coverage</b></td></tr></table></div>
<p class="note">Rendering, Coverage and Performance monitor are hidden at first. Press <kbd>Cmd</kbd> <kbd>Shift</kbd> <kbd>P</kbd> inside DevTools and type the name.</p>
<h2>The five numbers</h2><div class="scroll"><table>${['ttfb', 'fcp', 'lcp', 'cls', 'inp'].map(vital).join('')}</table></div><p class="note">LCP, CLS and INP are Google's Core Web Vitals: the three numbers it uses to judge how a page feels.</p>
<h2>All problems</h2><div class="scroll"><table><tr><th>Tab</th><th>What is wrong</th></tr>${labs.map((l) => `<tr><td><a href="/${l.id}">${l.tab}</a></td><td>${l.problem}</td></tr>`).join('')}</table></div></main>`,
  });
}
