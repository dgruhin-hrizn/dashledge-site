// Photographs the system widget gallery on /mac-system-monitor: every look × every widget at
// full width, and every look with all five side by side, from a fresh build of the real app.
// usage: node build.mjs [--app <dir>] && node tools/system-shots.mjs
// Writes src/system/<look>-<what>.jpg at 1600 × 450.
import {mkdir, rm, mkdtemp} from 'node:fs/promises';
import {execFileSync, spawn} from 'node:child_process';
import {dirname, join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), site = join(here, '..'), dist = join(site, 'dist');
const out = join(site, 'src/system');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const looks = ['family', 'orbit', 'console'];
const kinds = ['cpu', 'gpu', 'memory', 'disk', 'network'];
const shots = looks.flatMap(look => [
  [`${look}-five`, {look, preset: 'Five', lead: 'cpu'}],
  ...kinds.map(kind => [`${look}-${kind}`, {look, preset: 'One', lead: kind}]),
]);

await mkdir(out, {recursive: true});
const work = await mkdtemp(join(tmpdir(), 'system-shots-'));
const port = 8900 + Math.floor(Math.random() * 90);
const server = spawn('python3', ['-m', 'http.server', String(port), '--directory', dist], {stdio: 'ignore'});
await new Promise(r => setTimeout(r, 800));
try {
  for (const [name, q] of shots) {
    const raw = join(work, name + '.png');
    // Live refresh, and 95 s of virtual time so the per-core heat map and every history fill in.
    const url = `http://localhost:${port}/demo.html?${new URLSearchParams({...q, refresh: '1', full: '1'})}`;
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(work, 'profile-' + name)}`,
      '--window-size=2560,720', '--virtual-time-budget=95000', `--screenshot=${raw}`, url], {stdio: 'ignore'});
    execFileSync('magick', [raw, '-resize', '1600x450', '-strip', '-quality', '86', join(out, name + '.jpg')]);
    console.log('wrote src/system/' + name + '.jpg');
  }
} finally { server.kill(); await rm(work, {recursive: true, force: true}); }
