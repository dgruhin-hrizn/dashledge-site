// Draws the Apple Photos demo's pictures: original landscapes (sky, sun or moon, layered ridges,
// water with a reflection), so the demo shows no one's real photographs. Deterministic.
// usage: node tools/demo-photos.mjs → src/edge/art/photos/<name>.jpg
import {mkdir, writeFile, rm, mkdtemp} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {dirname, join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, '../src/edge/art/photos');
const scenes = [
  {name: 'alpine-dawn', w: 1600, h: 1067, sky: ['#f7c59f', '#f2a27c', '#7c8fb8'], sun: ['#fff1d6', .68, .42, 70], ridges: ['#5b6b8c', '#3f4d6b', '#26314a'], water: '#4a5b7e', seed: 3},
  {name: 'desert-noon', w: 1600, h: 1067, sky: ['#9fd3f2', '#c9e6f5', '#f6e7cf'], sun: ['#fffbe8', .22, .2, 50], ridges: ['#d9a066', '#c27c48', '#9b5a32'], seed: 11},
  {name: 'coast-dusk', w: 1600, h: 900, sky: ['#2a2350', '#8a4f7d', '#f5a66b'], sun: ['#ffd9a8', .5, .62, 85], ridges: ['#3b2f55', '#241c3a'], water: '#3d3462', seed: 7},
  {name: 'forest-mist', w: 1067, h: 1600, sky: ['#dfe7e3', '#c4d3cc', '#a9bdb4'], ridges: ['#7f9a8e', '#5c7a6c', '#3c5a4c', '#23382f'], seed: 19},
  {name: 'night-lake', w: 1600, h: 1067, sky: ['#0b1230', '#1b2a5a', '#3a4e86'], sun: ['#f4f1de', .78, .24, 38], ridges: ['#1a2448', '#10172f'], water: '#14204a', stars: true, seed: 23},
  {name: 'autumn-valley', w: 1600, h: 1067, sky: ['#f6d8a8', '#f3c08a', '#dfa070'], sun: ['#fff0c8', .3, .38, 60], ridges: ['#c7743f', '#a4512e', '#7a3a24', '#4e2618'], seed: 31},
  {name: 'glacier-blue', w: 1600, h: 1067, sky: ['#cfe8f7', '#a8d4ef', '#e9f4fb'], ridges: ['#eef6fb', '#b9d6ea', '#7fa9c9'], water: '#6f9fc2', seed: 41},
  {name: 'panorama-ridge', w: 3200, h: 1000, sky: ['#ffd6a5', '#f9a77c', '#6d6aa8'], sun: ['#fff3dc', .62, .55, 70], ridges: ['#8a6fa3', '#6a5288', '#4a3a6a', '#2c2346'], seed: 53},
];

function random(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 >>> 0) / 4294967296); }
function ridge(r, w, h, base, rough) {
  const pts = [], steps = 64;
  let y = base, v = 0;
  for (let i = 0; i <= steps; i++) {
    v = v * 0.7 + (r() - 0.5) * rough + (base - y) * 0.06; y = Math.max(h * 0.12, Math.min(h * 0.95, y + v));
    pts.push([(i / steps) * w, y]);
  }
  return pts;
}
function svg(s) {
  const r = random(s.seed), {w, h} = s, horizon = s.water ? h * 0.66 : h;
  const stops = s.sky.map((c, i) => `<stop offset="${i / (s.sky.length - 1)}" stop-color="${c}"/>`).join('');
  let body = `<rect width="${w}" height="${h}" fill="url(#sky)"/>`;
  if (s.stars) for (let i = 0; i < 160; i++) body += `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() * horizon * 0.7).toFixed(1)}" r="${(r() * 1.6 + .3).toFixed(2)}" fill="#fff" opacity="${(r() * .7 + .2).toFixed(2)}"/>`;
  if (s.sun) { const [c, x, y, rad] = s.sun; body += `<circle cx="${x * w}" cy="${y * h}" r="${rad * 2.6}" fill="${c}" opacity=".25" filter="url(#blur)"/><circle cx="${x * w}" cy="${y * h}" r="${rad}" fill="${c}"/>`; }
  const layers = s.ridges.map((c, i) => {
    const n = s.ridges.length, base = (s.water ? horizon : h) * (0.42 + 0.5 * (i + 1) / (n + 0.6));
    const pts = ridge(r, w, s.water ? horizon : h, base, h * (0.05 - i * 0.008));
    if (s.water) pts.forEach(p => { p[1] = Math.min(p[1], horizon); });
    return {c, pts};
  });
  for (const {c, pts} of layers) body += `<path d="M0 ${h}L${pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}L${w} ${h}Z" fill="${c}"/>`;
  if (s.water) {
    body += `<rect y="${horizon}" width="${w}" height="${h - horizon}" fill="${s.water}"/>`;
    body += `<g transform="translate(0 ${2 * horizon}) scale(1 -1)" opacity=".35" filter="url(#soft)">${layers.map(({c, pts}) => `<path d="M0 ${horizon}L${pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}L${w} ${horizon}Z" fill="${c}"/>`).join('')}</g>`;
    for (let i = 0; i < 40; i++) { const y = horizon + r() * (h - horizon), x = r() * w; body += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(r() * w * .12 + 20).toFixed(0)}" height="2" fill="#fff" opacity="${(r() * .12 + .04).toFixed(2)}"/>`; }
  }
  body += `<rect width="${w}" height="${h}" fill="url(#vignette)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>
<radialGradient id="vignette" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
<filter id="blur"><feGaussianBlur stdDeviation="40"/></filter><filter id="soft"><feGaussianBlur stdDeviation="3"/></filter></defs>${body}</svg>`;
}

await mkdir(out, {recursive: true});
const work = await mkdtemp(join(tmpdir(), 'demo-photos-'));
try {
  for (const s of scenes) {
    const file = join(work, s.name + '.svg');
    await writeFile(file, svg(s));
    execFileSync('magick', [file, '-strip', '-quality', '84', join(out, s.name + '.jpg')]);
    console.log('wrote src/edge/art/photos/' + s.name + '.jpg');
  }
} finally { await rm(work, {recursive: true, force: true}); }
