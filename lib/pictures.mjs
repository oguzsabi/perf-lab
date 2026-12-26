// Draws mountain landscapes in code, so the project needs no downloaded photos.
import { deflateSync, crc32 } from 'node:zlib';

function random(seed) {
  let s = seed * 2654435761 >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SKIES = [
  [[38, 70, 112], [246, 178, 122]],
  [[88, 150, 190], [232, 238, 226]],
  [[52, 44, 92], [236, 132, 120]],
  [[30, 96, 120], [250, 214, 150]],
  [[110, 140, 170], [240, 226, 214]],
  [[24, 40, 74], [150, 170, 204]],
];
const LAND = [[24, 52, 56], [30, 62, 48], [40, 34, 62], [20, 58, 66], [44, 56, 62], [16, 26, 48]];

export function landscapePng(width, height, seed = 1, grain = 9) {
  const rnd = random(seed);
  const [top, low] = SKIES[seed % SKIES.length];
  const land = LAND[seed % LAND.length];
  const layers = Array.from({ length: 5 }, (_, i) => ({
    base: 0.42 + i * 0.12,
    waves: Array.from({ length: 6 }, (_, k) => ({
      f: (1.3 + rnd()) * 2 ** k, p: rnd() * 6.28, a: 0.11 / 1.75 ** k,
    })),
  }));
  const ridges = layers.map((l) => Float32Array.from({ length: width }, (_, x) =>
    height * (l.base - l.waves.reduce((s, w) => s + Math.abs(Math.sin((x / width) * w.f * 3 + w.p)) * w.a, 0) + 0.06)));
  const sunX = width * (0.2 + rnd() * 0.6), sunY = height * 0.24, sunR = height * 0.07;

  const raw = Buffer.alloc((width * 3 + 1) * height);
  let o = 0;
  for (let y = 0; y < height; y++) {
    raw[o++] = 0;
    const sky = Math.min(1, y / (height * 0.6));
    for (let x = 0; x < width; x++) {
      let layer = -1;
      for (let i = 4; i >= 0; i--) if (y > ridges[i][x]) { layer = i; break; }
      const noise = (rnd() - 0.5) * grain;
      const glow = Math.max(0, 1 - Math.hypot(x - sunX, y - sunY) / (sunR * 5)) ** 2 * 70;
      const inSun = layer < 0 && Math.hypot(x - sunX, y - sunY) < sunR;
      for (let c = 0; c < 3; c++) {
        let v = top[c] + (low[c] - top[c]) * sky + glow;
        if (inSun) v = [255, 244, 214][c];
        if (layer >= 0) { const t = (layer + 1) / 5; v = low[c] * (1 - t) * 0.85 + land[c] * t; }
        raw[o++] = Math.max(0, Math.min(255, v + noise));
      }
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 4 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}
