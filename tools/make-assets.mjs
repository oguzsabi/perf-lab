// Rebuilds assets/. Needs macOS (uses sips to write JPEG) and ffmpeg for the video. The results are kept in the
// project, so you only run this if you want different pictures.
import { writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { landscapePng } from '../lib/pictures.mjs';

const dir = fileURLToPath(new URL('../assets/', import.meta.url));
const jpeg = (from, to, width, quality) =>
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), '--resampleWidth', String(width), from, '--out', to], { stdio: 'ignore' });

writeFileSync(dir + 'hero-original.png', landscapePng(2800, 1750, 1, 7));
jpeg(dir + 'hero-original.png', dir + 'hero-1600.jpg', 1600, 70);
jpeg(dir + 'hero-original.png', dir + 'hero-800.jpg', 800, 70);
function photo(name, height, seed) {
  const tmp = `${dir}${name}.tmp.png`;
  writeFileSync(tmp, landscapePng(1200, height, seed, 3));
  jpeg(tmp, `${dir}${name}.jpg`, 800, 70);
  rmSync(tmp);
}
for (let i = 1; i <= 8; i++) photo(`trip-${i}`, 750, i + 1);
for (let i = 1; i <= 4; i++) photo(`wide-${i}`, 450, i + 10);

// A slow walk over a wide picture. Film grain makes the large file as heavy as a real camera file.
const wide = `${dir}wide.tmp.png`;
writeFileSync(wide, landscapePng(2700, 1200, 3, 6));
const film = (name, filters, ...options) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-t', '8', '-i', wide,
  '-vf', `crop=1920:1200:'(iw-1920)*(1-cos(2*PI*t/8))/2':0${filters}`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', ...options, dir + name]);
film('video-large.mp4', ',noise=alls=9:allf=t', '-b:v', '5600k', '-maxrate', '7000k', '-bufsize', '7000k');
film('video-small.mp4', ',scale=1280:800', '-crf', '30', '-movflags', '+faststart');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${dir}video-small.mp4`, '-frames:v', '1', '-q:v', '4', `${dir}video-poster.jpg`]);
rmSync(wide);
