// Photographs built-in widgets for their pages at /plugins/<slug>: each widget full screen in the
// demo (demo.html?kind=… or ?page=…), running the real app on the demo's made-up data.
// usage: node build.mjs && node tools/widget-shots.mjs [name …]
// Writes src/widgets/<name>.jpg at 1600 × 450. Album covers and TV posters are never photographed:
// the server refuses the build's music and TV artwork caches, so those widgets show their own
// stand-ins, and no label or TVDB artwork reaches git.
import {createServer} from 'node:http';
import {mkdir, readFile, rm, mkdtemp} from 'node:fs/promises';
import {execFile, execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {dirname, join, extname, normalize} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url)), site = join(here, '..'), dist = join(site, 'dist');
const out = join(site, 'src/widgets');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS = {
  'ai-plan-monitor': {page: 'plans'},
  'omlx': {page: 'omlx'},
  'market-watch': {page: 'markets'},
  'emby': {page: 'emby'},
  'reminders': {kind: 'reminders'},
  'spotify': {page: 'spotify'},
  'mac-shortcuts': {kind: 'desk-sc'},
  'mail-calendar': {page: 'desk'},
  'slack': {kind: 'slackworkspace'},
  'apple-music': {kind: 'applemusic'},
  'apple-photos': {kind: 'photos'},
  'parallels': {kind: 'parallels'},
  // The small widgets read best together, four to a page.
  'clocks-and-notes': {kind: 'clock,world,focus,notes', note: 'Pick up the dry cleaning\nCall Sam back about Saturday\nEDGE stand: 10° tilt'},
  'system-details': {kind: 'machine,power,interfaces,volumes'},
};
const ART = [/^\/edge\/media\/music\//, /^\/widget-view\/emby\/art\//];
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2'};

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);
for (const n of names) if (!SHOTS[n]) throw new Error(`No shot named ${n}`);
await mkdir(out, {recursive: true});
const work = await mkdtemp(join(tmpdir(), 'widget-shots-'));
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (ART.some(re => re.test(path))) { res.writeHead(404); return res.end(); }
  const file = join(dist, normalize(path).replace(/^(\.\.[/\\])+/, ''), path.endsWith('/') ? 'index.html' : '');
  try { const body = await readFile(file); res.writeHead(200, {'content-type': TYPES[extname(file)] || 'application/octet-stream'}); res.end(body); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
try {
  for (const name of names) {
    const raw = join(work, name + '.png');
    const url = `http://127.0.0.1:${port}/demo.html?${new URLSearchParams({...SHOTS[name], full: '1'})}`;
    // Asynchronous, so this process keeps serving the page while Chrome loads it.
    await run(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(work, 'profile-' + name)}`,
      '--window-size=2560,720', '--virtual-time-budget=20000', `--screenshot=${raw}`, url], {timeout: 120000});
    execFileSync('magick', [raw, '-resize', '1600x450', '-strip', '-quality', '86', join(out, name + '.jpg')]);
    console.log('wrote src/widgets/' + name + '.jpg');
  }
} finally { server.close(); await rm(work, {recursive: true, force: true}); }
