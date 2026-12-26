import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  .replace('__CONFIG__', JSON.stringify({ id: 'x', mode: 'broken', metrics: { ttfb: { label: 'TTFB', unit: 'ms', good: 800, poor: 1800 }, lcp: { label: 'LCP', unit: 'ms', good: 2500, poor: 4000 } } }));

function page() {
  const parts = {}; // the children of the metric box that the browser has read so far
  const box = { dataset: {}, querySelector: (s) => parts[s] ?? null };
  const listeners = {};
  const observers = {}; // what the script does with each kind of entry
  const window = { addEventListener: (type, fn) => { listeners[type] = fn; } };
  const document = { readyState: 'loading', querySelector: () => box, addEventListener: (type, fn) => { listeners[type] = fn; } };
  vm.runInNewContext(source, {
    window, performance, URLSearchParams, location: { search: '' }, PerformanceObserver: class {
      constructor(fn) { this.fn = fn; }
      observe({ type }) { observers[type] = (entry) => this.fn({ getEntries: () => [entry] }); }
    },
    document,
    sessionStorage: { getItem: () => null, setItem() {} },
  });
  return { lab: window.lab, box, parts, observers, ready: () => listeners.DOMContentLoaded(), loaded: () => { document.readyState = 'complete'; listeners.load(); } };
}

test('a number that arrives while the box is half read is drawn later', () => {
  const { lab, box, parts, ready } = page();
  assert.doesNotThrow(() => lab.report('ttfb', 2250)); // no children yet
  parts['.value'] = {};
  assert.doesNotThrow(() => lab.report('ttfb', 2250)); // only the first child
  Object.assign(parts, { '.rate': {}, '.other': {} });
  ready();
  assert.equal(parts['.value'].textContent, '2,250 ms');
  assert.equal(parts['.rate'].textContent, 'Poor');
  assert.equal(box.dataset.rate, 'poor');
});

test('LCP is not called Good while the page is still loading', () => {
  const { lab, box, parts, loaded } = page();
  Object.assign(parts, { '.value': {}, '.rate': {}, '.other': {} });
  lab.report('lcp', 136); // a line of text, before the big image arrives
  assert.equal(parts['.rate'].textContent, 'So far, still loading');
  assert.equal(box.dataset.rate, 'none');
  loaded();
  assert.equal(parts['.rate'].textContent, 'Good');
});

test('CLS counts five seconds from the first shift, not from the start of the page', () => {
  const { lab, observers } = page();
  for (let at = 900; at <= 5700; at += 800) observers['layout-shift']({ startTime: at, value: 0.1, hadRecentInput: false });
  assert.equal(lab.values.cls.toFixed(1), '0.7'); // all seven belong to one group
});
