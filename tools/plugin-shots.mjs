// Renders Plugin Directory previews from a plugin's real view, fed by its real connector running on
// the recorded server replies its tests use. Nothing reaches a network or a real device.
// usage: node build.mjs && node tools/plugin-shots.mjs --plugins <dashledge-official-plugins checkout> <plugin> …
// Each tools/plugin-shots/<plugin>.mjs exports `shots({loadConnector, sample})`, which returns
// [{name, state, data}]; each becomes src/marketplace-previews/plugin.dashledge.<plugin>/<name>.jpg at 2560 × 720.
import {createServer} from 'node:http';
import {cp, mkdir, readFile, rm, mkdtemp, writeFile, stat} from 'node:fs/promises';
import {execFile, execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {dirname, join, extname, normalize} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath, pathToFileURL} from 'node:url';

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url)), site = join(here, '..'), dist = join(site, 'dist');
const args = process.argv.slice(2), at = args.indexOf('--plugins');
if (at < 0 || !args[at + 1]) throw new Error('usage: node tools/plugin-shots.mjs --plugins <dashledge-official-plugins checkout> <plugin> …');
const repo = args[at + 1], names = args.filter((_, i) => i !== at && i !== at + 1);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const harness = await import(pathToFileURL(join(repo, 'tests/harness.mjs')).href);
await stat(join(dist, 'package-sdk.js')).catch(() => { throw new Error('Run node build.mjs first: dist/package-sdk.js is missing'); });

const stage = join(dist, '_plugin');
await rm(stage, {recursive: true, force: true});
await cp(join(here, 'plugin-shots/harness.html'), join(stage, 'harness.html'));
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2'};
const server = createServer(async (req, res) => {
  try {
    let file = join(dist, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, ''));
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, {'content-type': TYPES[extname(file)] || 'application/octet-stream'});
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, r));
const port = server.address().port, work = await mkdtemp(join(tmpdir(), 'plugin-shots-'));
try {
  for (const name of names) {
    const manifest = JSON.parse(await readFile(join(repo, 'plugins', name, 'widget.json'), 'utf8'));
    // The view as Dashledge serves it: the SDK (and the ui kit when declared) injected into each page.
    const view = join(stage, name);
    await cp(join(repo, 'plugins', name, dirname(manifest.view.entry)), view, {recursive: true});
    const entry = join(view, manifest.view.entry.split('/').slice(1).join('/'));
    const kit = (manifest.permissions || []).includes('ui') ? '<link rel="stylesheet" href="/package-ui.css">' : '';
    await writeFile(entry, (await readFile(entry, 'utf8')).replace('<head>', `<head>${kit}<link rel="stylesheet" href="/scrollbars.css"><script src="/package-sdk.js"></script>`));
    const {shots} = await import(pathToFileURL(join(here, 'plugin-shots', name + '.mjs')).href);
    const out = join(site, 'src/marketplace-previews', manifest.id);
    await mkdir(out, {recursive: true});
    for (const shot of await shots(harness)) {
      await writeFile(join(view, shot.name + '.json'), JSON.stringify({state: shot.state, data: shot.data}));
      const raw = join(work, `${name}-${shot.name}.png`);
      const url = `http://localhost:${port}/_plugin/harness.html?view=${encodeURIComponent(`/_plugin/${name}/${manifest.view.entry.split('/').slice(1).join('/')}`)}&shot=${encodeURIComponent(`/_plugin/${name}/${shot.name}.json`)}`;
      await run(CHROME, ['--headless=new', '--hide-scrollbars', `--user-data-dir=${join(work, 'profile-' + name + shot.name)}`,
        '--window-size=2560,720', '--virtual-time-budget=6000', `--screenshot=${raw}`, url], {timeout: 60000});
      execFileSync('magick', [raw, '-strip', '-quality', '86', join(out, shot.name + '.jpg')]);
      console.log(`wrote src/marketplace-previews/${manifest.id}/${shot.name}.jpg`);
    }
  }
} finally { server.close(); await rm(work, {recursive: true, force: true}); if (!process.env.KEEP) await rm(stage, {recursive: true, force: true}); }
