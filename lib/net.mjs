// A small, honest network simulation. Localhost is too fast to show loading problems, so every
// file waits LATENCY and is then sent at SPEED. The broken and the fixed version of a page get
// exactly the same network. The speed counts for each file alone: files do not share it.
import { gzipSync } from 'node:zlib';
import { setTimeout as wait } from 'node:timers/promises';

export const LATENCY = 40; // ms
export const SPEED = 1_000_000; // bytes per second, which is 8 Mbit/s
const STEP = 40; // ms between two pieces

const isText = (type) => /text|json|javascript|svg/.test(type);

export async function reply(req, res, {
  body, type = 'text/html; charset=utf-8', status = 200, delay = LATENCY,
  slow = true, gzip = true, cache = 'no-store', headers = {},
}) {
  if (delay) await wait(delay);
  if (res.destroyed) return;
  let data = Buffer.isBuffer(body) ? body : Buffer.from(body);
  const out = { 'Content-Type': type, 'Cache-Control': cache, ...headers };
  if (gzip && isText(type) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    data = gzipSync(data);
    out['Content-Encoding'] = 'gzip';
    out.Vary = 'Accept-Encoding';
  }
  out['Content-Length'] = data.length;
  res.writeHead(status, out);
  if (!slow) return void res.end(data);
  const piece = SPEED * STEP / 1000;
  const start = performance.now();
  for (let sent = 0, n = 0; sent < data.length; sent += piece, n++) {
    const early = start + n * STEP - performance.now();
    if (early > 1) await wait(early);
    if (res.destroyed) return;
    res.write(data.subarray(sent, sent + piece));
  }
  res.end();
}
