// Runs first on every lab page. Measures with the browser's own PerformanceObserver, the same
// source DevTools and the web-vitals library use, and fills the readout above the demo.
(() => {
  const cfg = __CONFIG__;
  const key = (mode) => `perf-lab:${cfg.id}:${mode}`;
  const read = (mode) => { try { return JSON.parse(sessionStorage.getItem(key(mode))) ?? {}; } catch { return {}; } };
  const otherMode = cfg.mode === 'broken' ? 'fixed' : 'broken';
  const sent = Number(new URLSearchParams(location.search).get('other'));
  const other = cfg.carry ? (sent ? { ready: sent } : {}) : read(otherMode);
  const values = {};
  const rate = (m, v) => m.higher
    ? (v >= m.good ? 'good' : v <= m.poor ? 'poor' : 'middle')
    : (v <= m.good ? 'good' : v > m.poor ? 'poor' : 'middle');
  const show = (m, v) => m.unit === 'ms' ? `${Math.round(v).toLocaleString('en')} ms`
    : m.unit === '' && !m.whole ? v.toFixed(2) : `${Math.round(v).toLocaleString('en')}${m.unit ? ' ' + m.unit : ''}`;
  const WORDS = { good: 'Good', middle: 'Needs work', poor: 'Poor' };

  function draw(name) {
    const m = cfg.metrics[name];
    const box = document.querySelector(`[data-metric="${name}"]`);
    // The browser may still be reading this part of the HTML. DOMContentLoaded draws it again.
    if (!m || !box?.querySelector('.other')) return;
    if (name in values) {
      // LCP can still grow while files are loading, so do not call it Good too early.
      const early = name === 'lcp' && document.readyState !== 'complete';
      const r = m.plain || early ? 'none' : rate(m, values[name]);
      box.dataset.rate = r;
      box.querySelector('.value').textContent = show(m, values[name]);
      box.querySelector('.rate').textContent = early ? 'So far, still loading' : m.plain ?? WORDS[r];
    }
    if (name in other) box.querySelector('.other').textContent = `${cfg.mode === 'broken' ? 'Fixed' : 'Broken'} version: ${show(m, other[name])}`;
  }
  function report(name, value) {
    values[name] = value;
    if (!cfg.metrics[name]) return;
    sessionStorage.setItem(key(cfg.mode), JSON.stringify(values));
    draw(name);
    if (cfg.carry) {
      const link = document.querySelector(`.switch .${otherMode}`);
      if (link) link.href = `/${cfg.id}?${otherMode === 'fixed' ? 'fix=1&' : ''}other=${Math.round(value)}`;
    }
  }
  window.lab = {
    mode: cfg.mode, values, report,
    rating: (name) => name in values ? rate(cfg.metrics[name], values[name]) : 'none',
  };
  // Every tab is a new page, so the sidebar starts at the top again. Scroll only the sidebar, and
  // only when the current tab is out of view.
  function showCurrentTab() {
    const nav = document.querySelector('nav');
    const link = nav?.querySelector('[aria-current="page"]');
    if (!link) return;
    const box = nav.getBoundingClientRect(), at = link.getBoundingClientRect();
    if (at.top < box.top || at.bottom > box.bottom) nav.scrollTop += at.top - box.top - (box.height - at.height) / 2;
  }
  document.addEventListener('DOMContentLoaded', () => { Object.keys(cfg.metrics).forEach(draw); showCurrentTab(); });
  window.addEventListener('load', () => draw('lcp'));

  const watch = (type, fn, extra) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...extra }); } catch {} };
  watch('navigation', (e) => report('ttfb', e.responseStart));
  watch('paint', (e) => e.name === 'first-contentful-paint' && report('fcp', e.startTime));
  watch('largest-contentful-paint', (e) => report('lcp', e.startTime));

  // CLS: shifts are added up in groups (gap under 1 s, group under 5 s); the worst group counts.
  let sum = 0, first = 0, last = 0, worst = 0;
  report('cls', 0);
  watch('layout-shift', (e) => {
    if (e.hadRecentInput) return;
    if (sum && e.startTime - last < 1000 && e.startTime - first < 5000) sum += e.value;
    else { sum = e.value; first = e.startTime; }
    last = e.startTime;
    if (sum > worst) report('cls', worst = sum);
  });

  let slowest = 0;
  watch('event', (e) => { if (e.interactionId && e.duration > slowest) report('inp', slowest = e.duration); }, { durationThreshold: 16 });

  watch('first-input', (e) => { if (e.duration > slowest || !slowest) report('inp', slowest = e.duration); });

  let longest = 0, blocked = 0;
  report('longest', 0); report('blocked', 0);
  watch('longtask', (e) => {
    if (e.duration > longest) report('longest', longest = e.duration);
    report('blocked', blocked += e.duration - 50);
  });
})();
