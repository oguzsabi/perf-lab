import { readFileSync } from 'node:fs';

export const PORT = Number(process.env.PORT ?? 4600);
// localhost and 127.0.0.1 are the same computer but different sites for the browser.
export const THIRD_PARTY = `http://127.0.0.1:${PORT + 1}`;
// HTTP/2 needs HTTPS, so it has its own port.
export const HTTPS = `https://localhost:${PORT + 2}`;
export const asset = (name) => readFileSync(new URL(`../assets/${name}`, import.meta.url));
export const jpg = (name) => ({ body: asset(name), type: 'image/jpeg' });

export const TRIPS = ['Pine Ridge', 'Copper Valley', 'Violet Peaks', 'Lake Morrow', 'Stone Pass', 'Blue Hollow', 'Fern Hills', 'Amber Coast'];
