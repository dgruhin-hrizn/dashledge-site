// Photographs the /mac-desktop-widgets scenes: Dashledge's real dashboard, in the mode a desktop
// pin's window uses (index.html?host=desktop&page=…&slot=…), on demo data, placed on an original
// wallpaper with a plain menu bar and Dock. tools/desktop-shots/scene.html holds the two Desktops.
// usage: node build.mjs [--app <dir>] && node tools/desktop-shots.mjs
// Writes src/desktop/<scene>.jpg at 2400 × 1500.
import {cp, mkdir, rm, mkdtemp, readFile, stat} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:http';
import {dirname, join, extname, normalize} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), site = join(here, '..'), dist = join(site, 'dist');
const out = join(site, 'src/desktop');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
await mkdir(out, {recursive: true});
await cp(join(here, 'desktop-shots'), join(dist, '_desktop'), {recursive: true});
const work = await mkdtemp(join(tmpdir(), 'desktop-shots-'));
const run = promisify(execFile);
// dist/ on a free port of this process's own, so no other local server can answer in its place.
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2'};
const server = createServer(async (req, res) => {
  try {
    let file = join(dist, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, ''));
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, {'content-type': TYPES[extname(file)] || 'application/octet-stream'});
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
try {
  for (const name of ['work', 'lab']) {
    const raw = join(work, name + '.png');
    // Async, so this process's own server keeps answering Chrome while it renders.
    await run(CHROME, ['--headless=new', '--hide-scrollbars', `--user-data-dir=${join(work, 'profile-' + name)}`,
      '--window-size=1600,1000', '--force-device-scale-factor=2', '--virtual-time-budget=45000',
      `--screenshot=${raw}`, `http://127.0.0.1:${port}/_desktop/scene.html?d=${name}`], {timeout: 120000});
    await run('magick', [raw, '-resize', '2400x1500', '-strip', '-quality', '84', '-interlace', 'Plane', join(out, name + '.jpg')]);
    console.log('wrote src/desktop/' + name + '.jpg');
  }
} finally {
  server.close();
  await rm(work, {recursive: true, force: true});
  await rm(join(dist, '_desktop'), {recursive: true, force: true});
}
