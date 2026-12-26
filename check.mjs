// Opens every tab in real Chrome, uses it with real mouse input, and checks that the broken
// version is measured as Poor and the fixed version as Good. Run: npm run check [tab-id ...]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

process.env.PORT ??= '4690';
const { start, labs } = await import('./server.mjs');
const base = `http://localhost:${process.env.PORT}`;
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const shots = process.argv.find((a) => a.startsWith('--shots='))?.slice(8);
if (shots) mkdirSync(shots, { recursive: true });
const CHROME = process.env.CHROME ?? (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');

const servers = await start();

// Each worker gets its own Chrome: tabs in one browser share connections, and hidden tabs do not
// paint, and both would change the numbers.
async function browser() {
  const profile = mkdtempSync(join(tmpdir(), 'perf-lab-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--window-size=1280,900', 'about:blank']);
  const address = await new Promise((ok, fail) => {
    let text = '';
    chrome.on('error', fail);
    chrome.stderr.on('data', (d) => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
  });
  const ws = new WebSocket(address);
  await new Promise((ok) => ws.addEventListener('open', ok));
  let next = 0;
  const waiting = new Map();
  const errors = [];
  const handlers = new Map();
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url ?? '')) errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`);
    if (!m.id) return void handlers.get(m.method)?.(m.params);
    const { ok, fail } = waiting.get(m.id); waiting.delete(m.id);
    m.error ? fail(new Error(m.error.message)) : ok(m.result);
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => { waiting.set(++next, { ok, fail }); ws.send(JSON.stringify({ id: next, method, params, sessionId })); });
  const close = async () => {
    const gone = new Promise((ok) => chrome.once('exit', ok));
    ws.close(); chrome.kill(); await gone;
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  return { send, errors, close, onEvent: (method, fn) => handlers.set(method, fn) };
}

async function visit({ send, errors, onEvent }, lab, fix) {
  errors.length = 0;
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const tab = (m, p) => send(m, p, sessionId);
  const js = async (expression) => (await tab('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  const centre = async (sel) => {
    await js(`document.querySelector('${sel}').scrollIntoView({block:'center'})`); await wait(150);
    return js(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  };
  await Promise.all(['Page', 'Runtime', 'Log', 'Network', 'Performance'].map((d) => tab(`${d}.enable`)));
  if (lab.https) await tab('Security.setIgnoreCertificateErrors', { ignore: true }); // our own certificate
  await tab('Page.navigate', { url: `${base}/${lab.id}${fix ? '?fix=1' : ''}` });
  await wait(!fix && lab.settle ? lab.settle : lab.act ? 1800 : fix ? 3000 : 5500);
  if (lab.id === 'caching') { await tab('Page.reload'); await wait(4000); }
  let drawn;
  for (const step of lab.act ?? []) {
    if (step.wait) await wait(step.wait);
    if (step.cpu) await tab('Emulation.setCPUThrottlingRate', { rate: step.cpu });
    if (step.gc) await tab('HeapProfiler.collectGarbage');
    if (step.click) {
      const p = await centre(step.click);
      for (const type of ['mousePressed', 'mouseReleased']) await tab('Input.dispatchMouseEvent', { type, ...p, button: 'left', clickCount: 1 });
      await wait(50);
    }
    if (step.wheel) {
      const p = await centre(step.wheel);
      // One long scroll, like a hand on the wheel. Separate wheel events would each count as a new
      // scroll, and Chrome then waits for JavaScript far more often than it does for a person.
      let last = '';
      onEvent('Page.screencastFrame', ({ data, sessionId: id }) => { if (data !== last) drawn++; last = data; tab('Page.screencastFrameAck', { sessionId: id }).catch(() => {}); });
      await tab('Page.startScreencast', { format: 'jpeg', quality: 40, everyNthFrame: 1 });
      await wait(300); drawn = 0;
      const from = performance.now();
      await tab('Input.synthesizeScrollGesture', { ...p, yDistance: -step.distance, speed: 1200, gestureSourceType: 'mouse' });
      drawn = Math.round(drawn / (performance.now() - from) * 1000);
      await tab('Page.stopScreencast');
    }
  }
  const result = await js(`JSON.stringify({values:lab.values,rating:lab.rating('${lab.metrics[0].key ?? lab.metrics[0]}')})`);
  const layouts = async () => (await tab('Performance.getMetrics')).metrics.find((x) => x.name === 'LayoutCount').value;
  let perSecond;
  let composited;
  if (lab.id === 'animation') {
    const before = await layouts(); await wait(1000); perSecond = await layouts() - before;
    const trees = [];
    onEvent('LayerTree.layerTreeDidChange', (p) => p.layers && trees.push(p.layers));
    await tab('LayerTree.enable');
    await js("document.querySelector('h1').textContent += ' '"); // a still page sends no layer list
    await wait(1000);
    const reasons = await Promise.all((trees.at(-1) ?? []).map((l) => tab('LayerTree.compositingReasons', { layerId: l.layerId }).catch(() => ({}))));
    composited = reasons.filter((r) => r.compositingReasonIds?.includes('ActiveTransformAnimation')).length;
    await tab('LayerTree.disable');
  }
  if (shots) {
    await js('scrollTo(0,0)');
    const { data } = await tab('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(shots, `${lab.id}-${fix ? 'fixed' : 'broken'}.png`), Buffer.from(data, 'base64'));
  }
  await send('Target.closeTarget', { targetId });
  return { ...JSON.parse(result), perSecond, composited, drawn, errors: [...errors] };
}

let failed = 0;
async function test(chrome, lab) {
  for (const fix of [false, true]) {
    const { values, rating, perSecond, composited, drawn, errors } = await visit(chrome, lab, fix);
    let pass = rating === (fix ? 'good' : 'poor');
    // JavaScript cannot see whether an animation needs layout work, so ask Chrome.
    if (lab.id === 'animation') pass = fix ? perSecond < 5 && composited === 3 : perSecond > 30 && composited === 0;
    // The page can be busy while the list still scrolls smoothly, so count what is really drawn.
    if (drawn !== undefined && !(fix ? drawn > 40 : drawn < 20)) pass = false;
    if (errors.length) pass = false;
    if (!pass) failed++;
    const numbers = lab.metrics.map((m) => m.key ?? m).map((k) => `${k}=${k in values ? +values[k].toFixed(2) : '?'}`).join(' ');
    console.log(`${pass ? 'ok  ' : 'FAIL'} ${lab.id.padEnd(20)} ${(fix ? 'fixed' : 'broken').padEnd(7)} ${rating.padEnd(7)} ${numbers}${perSecond === undefined ? '' : ` layouts/s=${perSecond} composited=${composited}`}${drawn === undefined ? '' : ` drawn/s=${drawn}`}${errors.length ? ' | ' + errors.slice(0, 3).join(' | ') : ''}`);
  }
}
try {
  const chosen = labs.filter((l) => !only.length || only.includes(l.id));
  // Tabs that only wait for the network run side by side. Tabs that measure the main thread run
  // alone, so they do not slow each other down.
  const network = (l) => !l.act && l.id !== 'third-party' || l.id === 'back-button';
  const queue = chosen.filter(network);
  const run = async (list) => {
    if (!list.length) return;
    const chrome = await browser();
    try { while (list.length) await test(chrome, list.shift()); } finally { await chrome.close(); }
  };
  await Promise.all([1, 2, 3, 4].map(() => run(queue)));
  await run(chosen.filter((l) => !network(l)));
} finally {
  servers.forEach((s) => { s.close(); s.closeAllConnections?.(); });
}
console.log(failed ? `${failed} failed` : 'All good');
process.exit(failed ? 1 : 0);
