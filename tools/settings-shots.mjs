// Photographs Dashledge's real Settings window for the /setup tutorial, on demo answers.
// usage: node build.mjs --app <checkout> && node tools/settings-shots.mjs --app <checkout> [scenario …]
// <checkout> is the Dashledge revision whose Settings the tutorial describes. Writes src/setup/<scenario>.jpg.
// The site never ships Settings: the window and the harness are staged into dist/ for the
// shots and removed afterwards.
import {createServer} from 'node:http';
import {cp, mkdir, readFile, rm, mkdtemp, readdir, writeFile, stat} from 'node:fs/promises';
import {execFileSync, execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run = promisify(execFile);
import {dirname, join, extname, normalize} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), site = join(here, '..'), dist = join(site, 'dist');
const args = process.argv.slice(2), at = args.indexOf('--app');
if (at < 0 || !args[at + 1]) throw new Error('usage: node tools/settings-shots.mjs --app <dashledge checkout> [scenario …]');
const app = args[at + 1], only = args.filter((_, i) => i !== at && i !== at + 1);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const {scenarios} = await import(join(here, 'settings-shots/scenarios.js'));
// Window sizes: Settings opens at 1377 × 837; taller where the step is further down the screen.
const SIZE = {'display-off': 1150, 'display-permission': 1140, 'display-on': 1070, 'display-other-monitor': 1070,
  'dock-active': 1110, 'dock-arrangement': 1250, 'dock-permission': 1080, 'edge-system': 1180, 'edge': 980, 'desktop': 1000};

// Stage Settings (reaching the demo host through its parent, like the dashboard frames) and the harness.
const settings = (await readFile(join(app, 'ui/settings.html'), 'utf8'))
  .replace('<script type="module" src="editor.js"></script>', '<script>window.__TAURI__=window.parent.__TAURI__</script>\n  <script type="module" src="editor.js"></script>');
await writeFile(join(dist, 'app/settings.html'), settings);
await cp(join(here, 'settings-shots'), join(dist, '_settings'), {recursive: true});

// Bundled widget icons: the app serves them at /widget-icon/<kind>.
const icons = {};
for (const kind of await readdir(join(app, 'widgets/packages'))) {
  try { const m = JSON.parse(await readFile(join(app, 'widgets/packages', kind, 'widget.json'), 'utf8')); if (m.icon) icons[kind] = join(app, 'widgets/packages', kind, m.icon); } catch {}
}
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon'};
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.startsWith('/widget-icon/') ? icons[path.slice(13)] : join(dist, normalize(path).replace(/^(\.\.[/\\])+/, ''));
    if (file && !path.startsWith('/widget-icon/') && (await stat(file)).isDirectory()) file = join(file, 'index.html');
    if (!file) throw new Error('none');
    res.writeHead(200, {'content-type': TYPES[extname(file)] || 'application/octet-stream'});
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;

const out = join(site, 'src/setup');
await mkdir(out, {recursive: true});
const work = await mkdtemp(join(tmpdir(), 'settings-shots-'));
try {
  for (const name of only.length ? only : Object.keys(scenarios)) {
    if (!scenarios[name]) throw new Error('No scenario ' + name);
    const raw = join(work, name + '.png');
    // Async, so this process's own server keeps answering Chrome while it renders.
    await run(CHROME, ['--headless=new', '--hide-scrollbars', `--user-data-dir=${join(work, 'profile-' + name)}`,
      `--window-size=1377,${SIZE[name] || 837}`, '--force-device-scale-factor=2', '--virtual-time-budget=12000',
      `--screenshot=${raw}`, `http://localhost:${port}/_settings/harness.html?s=${name}`], {timeout: 60000});
    execFileSync('magick', [raw, '-resize', '1600x', '-strip', '-quality', '84', join(out, name + '.jpg')]);
    console.log('wrote src/setup/' + name + '.jpg');
  }
} finally {
  server.close();
  await rm(work, {recursive: true, force: true});
  await rm(join(dist, '_settings'), {recursive: true, force: true});
  await rm(join(dist, 'app/settings.html'), {force: true});
}
