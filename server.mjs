import { createServer } from 'node:http';
import { createSecureServer } from 'node:http2';
import { labPage, homePage } from './lib/shell.mjs';
import { reply } from './lib/net.mjs';
import { PORT, HTTPS } from './lib/config.mjs';
import { certificate } from './lib/cert.mjs';
import { thirdPartyScript } from './labs/third-party.mjs';
import loading from './labs/loading.mjs';
import files from './labs/files.mjs';
import stability from './labs/stability.mjs';
import interaction from './labs/interaction.mjs';
import overTime from './labs/over-time.mjs';

export const labs = [...loading, ...files, ...stability, ...interaction, ...overTime];

async function handle(req, res) {
  const secure = Boolean(req.socket.encrypted);
  const url = new URL(req.url, `http://localhost:${PORT}`);
  // The third-party tab needs the page and the script on different sites.
  if (!/^localhost(:|$)/.test(req.headers.host ?? req.headers[':authority'] ?? '')) {
    res.writeHead(302, { Location: `http://localhost:${PORT}${url.pathname}${url.search}` });
    return res.end();
  }
  // /tab-id is the page, /tab-id/a/file is one of its files.
  const [, id, ...rest] = url.pathname.split('/');
  if (!id && !secure) return reply(req, res, { body: homePage(labs), slow: false, delay: 0, cache: 'no-cache' });
  const lab = labs.find((l) => l.id === id);
  const fix = url.searchParams.has('fix');
  // Only the fixed HTTP/2 page and its files use the HTTPS port. Everything else goes back.
  if (!rest.length && secure !== Boolean(lab?.https && fix)) {
    res.writeHead(302, { Location: `${secure ? `http://localhost:${PORT}` : HTTPS}${url.pathname}${url.search}` });
    return res.end();
  }
  if (lab && !rest.length) {
    const extra = (await lab.document?.(fix)) ?? {};
    return reply(req, res, { body: labPage(lab, labs, fix), slow: false, cache: 'no-cache', ...extra });
  }
  const asset = rest[0] === 'a' && lab?.assets?.[rest[1]];
  if (asset) return reply(req, res, await asset(url.searchParams));
  return reply(req, res, { status: 404, body: 'Not found', type: 'text/plain', delay: 0 });
}

const guard = (fn) => (req, res) => fn(req, res).catch((error) => {
  console.error(req.url, error);
  if (!res.headersSent) res.writeHead(500);
  res.end();
});

// Only this computer can reach the servers.
export function start() {
  const other = createServer(guard((req, res) => reply(req, res, { body: thirdPartyScript, type: 'text/javascript' })));
  const main = createServer(guard(handle));
  const list = [[main, PORT], [other, PORT + 1]];
  const pair = certificate();
  if (pair) list.push([createSecureServer({ ...pair, allowHTTP1: true }, guard(handle)), PORT + 2]);
  return Promise.all(list.map(([server, port]) =>
    new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', () => ok(server)))));
}

if (import.meta.main) {
  start().then(
    () => console.log(`Perf Lab: http://localhost:${PORT}`),
    (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${e.port} is in use. Try: PORT=4700 npm start` : e); process.exit(1); },
  );
}
