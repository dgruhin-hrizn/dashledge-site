// Builds dashledge.com into dist/.
//
// The live Edge on the page runs Dashledge's real dashboard (ui/) and real widget views
// (widgets/packages/<kind>/view/), served the way the app serves them, with a demo host
// (src/edge/host.js) answering the app's commands with made-up data. Nothing here is a
// hand-drawn copy of a widget, so the site tracks the app as it changes.
//
// Those files come from the app repository, dgruhin-hrizn/dashledge:
//   node build.mjs                      the latest release, so the demo matches the download
//   node build.mjs --app-ref main       any branch, tag or commit (or DASHLEDGE_APP_REF)
//   node build.mjs --app ../edge-workbench   a local checkout (or DASHLEDGE_APP)
// Set GITHUB_TOKEN to lift GitHub's anonymous API rate limit (shared build machines hit it).
import {cp, mkdir, readFile, readdir, rm, writeFile, stat, rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
// `--out <dir>` builds somewhere else, so several builds can run side by side.
const out = arg('--out') ? resolve(arg('--out')) : join(here, 'dist');
const APP_REPO = 'dgruhin-hrizn/dashledge';
const ghHeaders = {'user-agent': 'dashledge.com build', accept: 'application/vnd.github+json',
  ...(process.env.GITHUB_TOKEN ? {authorization: `Bearer ${process.env.GITHUB_TOKEN}`} : {})};
// The API's anonymous limit is shared by everyone on a build machine's address, so when it
// refuses, the tag comes from the web page's redirect (releases/latest → releases/tag/<tag>).
const latestRelease = await fetch(`https://api.github.com/repos/${APP_REPO}/releases/latest`, {headers: ghHeaders})
  .then(r => { if (!r.ok) console.warn(`GitHub API: releases/latest returned ${r.status}`); return r.ok ? r.json() : null; })
  .catch(() => null)
  || await fetch(`https://github.com/${APP_REPO}/releases/latest`, {method: 'HEAD', redirect: 'manual', headers: {'user-agent': ghHeaders['user-agent']}})
    .then(r => r.headers.get('location')?.match(/\/releases\/tag\/([^/?#]+)$/)?.[1])
    .then(tag => tag ? {tag_name: decodeURIComponent(tag)} : null)
    .catch(() => null);

// The app's ui/, widgets/packages/ and docs/brand/, from a local checkout or GitHub.
async function appSource() {
  const local = arg('--app') || process.env.DASHLEDGE_APP;
  if (local) {
    const dir = resolve(local);
    await stat(join(dir, 'widgets/packages')).catch(() => { throw new Error(`${dir} is not a Dashledge checkout`); });
    console.log(`App: local checkout ${dir}`);
    return dir;
  }
  const ref = arg('--app-ref') || process.env.DASHLEDGE_APP_REF || latestRelease?.tag_name;
  if (!ref) throw new Error(`Could not find ${APP_REPO}'s latest release; pass --app-ref <ref> or --app <dir>`);
  const dir = join(here, '.app-cache', ref.replace(/[^\w.-]/g, '_'));
  // A release tag never changes, so its download is kept; anything else is fetched fresh.
  const isTag = ref === latestRelease?.tag_name || /^v\d+\.\d+\.\d+/.test(ref);
  if (isTag && await stat(join(dir, 'widgets/packages')).then(() => true, () => false)) {
    console.log(`App: ${APP_REPO}@${ref} (cached)`);
    return dir;
  }
  const res = await fetch(`https://codeload.github.com/${APP_REPO}/tar.gz/${encodeURIComponent(ref)}`, {headers: {'user-agent': ghHeaders['user-agent']}});
  if (!res.ok) throw new Error(`Downloading ${APP_REPO}@${ref} failed: ${res.status}`);
  const tmp = dir + '.part', tarball = dir + '.tar.gz';
  await rm(tmp, {recursive: true, force: true}); await mkdir(tmp, {recursive: true});
  await writeFile(tarball, Buffer.from(await res.arrayBuffer()));
  execFileSync('tar', ['-xzf', tarball, '-C', tmp, '--strip-components=1']);
  await rm(tarball); await rm(dir, {recursive: true, force: true}); await rename(tmp, dir);
  console.log(`App: ${APP_REPO}@${ref}`);
  return dir;
}
const repo = await appSource();
const pkgs = join(repo, 'widgets/packages');
const snapshots = join(here, 'src/edge/snapshots');

// Start clean, but keep .vercel (the link to the Vercel project) between builds.
await mkdir(out, {recursive: true});
for (const entry of await readdir(out)) if (entry !== '.vercel') await rm(join(out, entry), {recursive: true, force: true});

// 0. Real album covers for the Spotify demo are label artwork, so they stay out of git in
// the .media-cache/music/ (ignored). If that cache is empty, fill it with
// tools/fetch-music.mjs (needs the network) before step 1 copies src/, since a first fetch
// may also update src/edge/music-catalog.js. Offline, the build goes on without covers.
const musicCache = join(here, '.media-cache/music');
const cached = await readdir(musicCache).catch(() => []);
if (!cached.length) {
  try { execFileSync(process.execPath, [join(here, 'tools/fetch-music.mjs')], {stdio: 'inherit'}); }
  catch { console.warn('warning: could not fetch album covers; the music demo will show none'); }
}

// 0b. Emby demo posters and backdrops: real titles from TheTVDB, also kept out of git, in
// the .media-cache/tv/. If that cache is empty, fill it with tools/fetch-tv.mjs, which
// downloads from the URLs stored in src/edge/tv-catalog.json and only needs TVDB_API_KEY
// (.env.local) to resolve new titles. Without network or key the build goes on, and
// step 3b copies whatever is cached.
const tvCache = join(here, '.media-cache/tv');
if (!(await readdir(tvCache).catch(() => [])).length) {
  try { execFileSync(process.execPath, [join(here, 'tools/fetch-tv.mjs')], {stdio: 'inherit'}); }
  catch { console.warn('warning: could not fetch TV artwork; the Emby demo will show no posters'); }
}

// 1. The marketing page and its assets.
await cp(join(here, 'src'), out, {recursive: true, filter: src => !src.includes('/edge/snapshots') && !src.endsWith('/_docs.html') && !src.endsWith('/_plugin.html') && !src.includes('/widget-pages')});
// Copy for a release that isn't out yet: <!-- since 0.41.0 -->new<!-- else -->old<!-- /since -->
// keeps the new text once the latest release is that version or later, and the old text until
// then. Each release rebuilds the site, so the copy switches when the release publishes.
// `--as-release <version>` previews either side.
const released = (arg('--as-release') || latestRelease?.tag_name || '').replace(/^v/, '');
const since = min => {
  const a = released.split('.').map(Number), b = min.split('.').map(Number);
  if (!released || a.some(Number.isNaN)) return false;
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return true;
};
const sinceCopy = (html, name) => {
  const done = html.replace(/<!-- since (\d+\.\d+\.\d+) -->([\s\S]*?)(?:<!-- else -->([\s\S]*?))?<!-- \/since -->/g,
    (_, min, now, before = '') => since(min) ? now : before);
  if (/<!-- (since |else|\/since)/.test(done)) throw new Error(`${name}: an unmatched since/else marker`);
  return done;
};
for (const f of (await readdir(out, {recursive: true})).filter(f => f.endsWith('.html'))) {
  const html = await readFile(join(out, f), 'utf8');
  if (!html.includes('<!-- since ')) continue;
  await writeFile(join(out, f), sinceCopy(html, f));
}
await mkdir(join(out, 'brand'), {recursive: true});
for (const f of ['dashledge-icon.svg', 'dashledge-icon.png', 'dashledge-mark.svg', 'dashledge-wordmark.svg'])
  await cp(join(repo, 'docs/brand', f), join(out, 'brand', f));
// The wordmark as a sprite the page colours with currentColor, and a light mark for dark screens.
const wordmark = await readFile(join(repo, 'docs/brand/dashledge-wordmark.svg'), 'utf8');
await writeFile(join(out, 'brand/wordmark.svg'), wordmark.replace(/<style>.*?<\/style>/s, '')
  .replace(/(<svg[^>]*>)([\s\S]*)<\/svg>/, '$1<g id="w" fill="currentColor">$2</g></svg>'));
const mark = await readFile(join(repo, 'docs/brand/dashledge-mark.svg'), 'utf8');
await writeFile(join(out, 'brand/dashledge-mark-light.svg'), mark.replace('<svg ', '<svg fill="#f4f1ea" '));

// The cached covers, served same-origin beside the demo (fixtures/music.js loads them).
await cp(musicCache, join(out, 'edge/media/music'), {recursive: true}).catch(() => {});

// 2. The dashboard, at /app/. Package frames ask for a few files at the root, as in the app.
await cp(join(repo, 'ui'), join(out, 'app'), {recursive: true,
  filter: src => !/\/(settings|preview|edge)\.html$/.test(src)});
for (const f of ['package-sdk.js', 'scrollbars.css', 'package-ui.css'])
  await cp(join(repo, 'ui', f), join(out, f));

// 3. Each bundled package: its view at /widget-view/<id>/, with the SDK injected the way
// widget_host.rs does it, plus a demo snapshot standing in for its collector's output.
const packages = [];
for (const kind of (await readdir(pkgs)).filter(k => !k.startsWith('_')).sort()) {
  const manifestPath = join(pkgs, kind, 'widget.json');
  try { await stat(manifestPath); } catch { continue; }
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const ui = (manifest.permissions || []).includes('ui');
  const view = join(pkgs, kind, 'view');
  const dest = join(out, 'widget-view', manifest.id);
  await cp(view, dest, {recursive: true});
  for (const file of await readdir(dest, {recursive: true})) {
    if (!file.endsWith('.html')) continue;
    const html = await readFile(join(dest, file), 'utf8');
    const kit = ui ? '<link rel="stylesheet" href="/package-ui.css">' : '';
    await writeFile(join(dest, file), html.replace('<head>',
      `<head>${kit}<link rel="stylesheet" href="/scrollbars.css"><script src="/package-sdk.js"></script>`));
  }
  // Everything in snapshots/<id>/ (outputs and globbed folders such as previews/) sits
  // beside the view, where the collector would have written it.
  try { await cp(join(snapshots, kind), dest, {recursive: true}); } catch {}
  let iconData = null;
  try {
    const icon = await readFile(join(pkgs, kind, manifest.icon));
    iconData = `data:${manifest.icon.endsWith('.svg') ? 'image/svg+xml' : 'image/png'};base64,${icon.toString('base64')}`;
  } catch {}
  packages.push({...manifest, origin: 'bundled', tier: manifest.collector ? 'collector' : 'view', iconData});
}
await writeFile(join(out, 'edge/packages.js'), 'export default ' + JSON.stringify(packages) + ';\n');

// 3b. The cached Emby artwork (step 0b) joins the committed avatars in the view's art/,
// where the demo snapshot.js refers to it as art/<32 hex>.jpg.
try { await cp(tvCache, join(out, 'widget-view/emby/art'), {recursive: true}); }
catch { console.warn('warning: no TV artwork in the .media-cache/tv/'); }

// 4. Every module in src/edge/fixtures/ adds command handlers and demo pages.
const fixtures = (await readdir(join(here, 'src/edge/fixtures'))).filter(f => f.endsWith('.js')).sort();
await writeFile(join(out, 'edge/fixtures/index.js'),
  fixtures.map((f, i) => `import * as f${i} from './${f}';`).join('\n') +
  `\nexport default [${fixtures.map((_, i) => 'f' + i).join(', ')}];\n`);

console.log(`Built ${packages.length} widget packages into ${out}`);

// 3c. The widgets that come with Dashledge, for the Plugin Directory page: the app's own catalog
// (ui/widget-catalog.js) with the bundled packages added, as Settings › Widgets lists them. Slack's
// widgets are one card; Run-DMD needs a pinball card of its own and stays out. A widget with a
// page in the demo links to it.
const bundled = [];
{
  const catalog = await import(pathToFileURL(join(out, 'app/widget-catalog.js')).href);
  for (const p of packages) catalog.registerCatalog(p);
  const {slackWidgets} = await import(pathToFileURL(join(out, 'app/slack-catalog.js')).href);
  const demoSrc = (await Promise.all([join(here, 'src/edge/layout.js'), ...(await readdir(join(here, 'src/edge/fixtures'))).map(f => join(here, 'src/edge/fixtures', f))]
    .map(f => readFile(f, 'utf8')))).join('\n');
  const inDemo = new Set([...demoSrc.matchAll(/slot\([^,)]*,\s*'([a-z.-]+)'/g)].map(m => m[1]));
  await mkdir(join(out, 'marketplace/bundled'), {recursive: true});
  for (const [category, kinds] of Object.entries(catalog.categories)) {
    for (const kind of kinds) {
      if (kind === 'rundmd' || (slackWidgets[kind] && kind !== Object.keys(slackWidgets)[0])) continue;
      const pkg = packages.find(p => p.id === kind);
      const info = catalog.widgetInfo({plugins: []}, kind);
      let icon = '/app/' + info.icon;
      if (pkg) {
        icon = null;
        const m = pkg.iconData?.match(/^data:image\/(svg\+xml|png);base64,(.+)$/);
        if (m) {
          const file = `marketplace/bundled/${kind}.${m[1] === 'png' ? 'png' : 'svg'}`;
          await writeFile(join(out, file), Buffer.from(m[2], 'base64'));
          icon = '/' + file;
        }
      }
      const slack = slackWidgets[kind] ? Object.keys(slackWidgets).length : 0;
      bundled.push({kind, category: slack ? 'Productivity' : category === 'Mac system' ? 'System' : category, icon,
        title: slack ? 'Slack' : kind === 'machine' ? 'This computer' : pkg?.title || info.title,
        description: kind === 'machine' ? 'Hardware, operating system and uptime for this computer.' : slack ? `${slack} widgets: a full-screen Slack reader, mentions, direct messages, channel and keyword watches, threads, pins, people, your status and quiet hours.` : info.description,
        // Mac only when the app's catalog hides it off the Mac, or its package names only macOS.
        mac: !!(catalog.macOnly?.has(kind) || (pkg?.platforms?.length && !pkg.platforms.some(p => p !== 'macos'))),
        demo: inDemo.has(kind)});
    }
  }
  bundled.sort((a, b) => a.category.localeCompare(b.category, 'en') || a.title.localeCompare(b.title, 'en', {sensitivity: 'base'}));
  if (bundled.length < 20 || bundled.some(b => !b.title || !b.description)) throw new Error('Bundled widgets: the app catalog did not read as expected');
  console.log(`Bundled: ${bundled.length} widgets for the Plugin Directory page`);
}

// An image's pixel size from its PNG or JPEG header.
async function imageSize(file) {
  const b = await readFile(file);
  if (b.readUInt32BE(0) === 0x89504e47) return {width: b.readUInt32BE(16), height: b.readUInt32BE(20)};
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i < b.length - 9;) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1], length = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return {width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5)};
      i += 2 + length;
    }
  }
  throw new Error('Unknown image format: ' + file);
}

// Every listing, with its README and connection text, for the plugin pages (step 6c).
const pluginListings = [];
// 5. The Plugin Directory section reads the .media-cache/marketplace/ (gitignored), filled from the
// registry by tools/fetch-marketplace.mjs. Fetch it when empty; offline, the section hides itself.
{
  const cache = join(here, '.media-cache/marketplace');
  // A cache in an older format (tools/fetch-marketplace.mjs's SCHEMA) is fetched again.
  const schema = (await readFile(join(here, 'tools/fetch-marketplace.mjs'), 'utf8')).match(/const SCHEMA = '([^']+)'/)[1];
  let have = false;
  try { have = (await readdir(cache)).includes('listings.json') && (await readFile(join(cache, 'schema'), 'utf8')).trim() === schema; } catch {}
  if (!have) {
    try { execFileSync(process.execPath, [join(here, 'tools/fetch-marketplace.mjs')], {stdio: 'inherit'}); }
    catch { console.warn('Plugin Directory listings unavailable; the section will hide itself.'); }
  }
  try { await cp(cache, join(out, 'marketplace'), {recursive: true}); } catch {}
  // Previews: a listing's own wide (2560 x 720) screenshots, else the ones kept in
  // src/marketplace-previews/<id>/ (rendered from each plugin's real view with demo data).
  try {
    const file = join(out, 'marketplace/listings.json');
    const listings = JSON.parse(await readFile(file, 'utf8'));
    // A preview fills a 32:9 Edge, so a listing's own screenshot counts only when it's that
    // wide (a compact or tile shot would be cropped to a sliver). The site's own renders follow.
    const wide = async file => { const size = await imageSize(join(out, 'marketplace', file)).catch(() => null); return !!size && size.width / size.height >= 3; };
    for (const l of listings) {
      l.previews = []; l.small = [];
      for (const s of l.screenshots || []) (await wide(s) ? l.previews : l.small).push('/marketplace/' + s);
      const dir = join(here, 'src/marketplace-previews', l.id);
      try { l.previews.push(...(await readdir(dir)).filter(f => /\.(jpe?g|png|webp)$/.test(f)).sort().map(f => `/marketplace-previews/${l.id}/${f}`)); } catch {}
      // Its page, /plugins/<slug> (step 6c): Dashledge's own by name, a community plugin by its
      // author's login and name.
      const [, owner, name] = l.id.split('.');
      l.slug = l.firstParty ? name : `${owner.replace(/-hrizn$/, '')}-${name}`;
    }
    pluginListings.push(...listings);
    // The page's script needs neither the README nor the connection text: they're on each plugin's page.
    await writeFile(file, JSON.stringify(listings.map(({readme, connection, ...l}) => l), null, 2));
  } catch {}
  // Production never ships without them: a site with no Plugin Directory and every /plugins/<slug>
  // gone is worse than the one already live, which a failed build leaves in place. GitHub's
  // anonymous rate limit is the usual cause; the project's GITHUB_TOKEN lifts it.
  if (process.env.VERCEL_ENV === 'production' && !pluginListings.length) {
    throw new Error(`Plugin Directory: no listings, so production keeps the site already live. Check GITHUB_TOKEN${process.env.GITHUB_TOKEN ? '' : ' (not set)'}, then redeploy.`);
  }
}

// 6. Search and sharing: JSON-LD on each page, the Plugin Directory list rendered into its HTML (the
// script replaces it on load), and a sitemap.
// Every public page, in one place: its JSON-LD, sitemap entry, GTM tag and Vercel rewrite all come
// from this list, and the build stops if a page is missing any of them.
const PAGES = [
  {file: 'index.html', path: '/', freq: 'weekly', priority: '1.0', images: ['/og.png']},
  {file: 'xeneon-edge-mac.html', path: '/xeneon-edge-mac', priority: '0.9', images: ['/guide/edge-weather.jpg', '/guide/edge-system.jpg']},
  {file: 'xeneon-edge-windows.html', path: '/xeneon-edge-windows', priority: '0.9', images: ['/guide/edge-weather.jpg', '/guide/windows-display.jpg', '/guide/windows-smartscreen.jpg', '/guide/windows-desktop-pin.jpg']},
  {file: 'xeneon-edge-linux.html', path: '/xeneon-edge-linux', priority: '0.9', images: ['/guide/edge-weather.jpg', '/guide/linux-display.jpg', '/guide/linux-pages.jpg']},
  {file: 'xeneon-edge-touch-mac.html', path: '/xeneon-edge-touch-mac'},
  {file: 'xeneon-edge-mac-apps.html', path: '/xeneon-edge-mac-apps'},
  {file: 'touch-monitor-mac.html', path: '/touch-monitor-mac', priority: '0.8'},
  {file: 'setup.html', path: '/setup', priority: '0.9',
    images: ['overview', 'display-on', 'display-permission', 'dock-active', 'edge-system', 'connections'].map(n => `/setup/${n}.jpg`)},
  {file: 'mac-system-monitor.html', path: '/mac-system-monitor', priority: '0.8',
    images: ['family', 'orbit', 'console'].map(look => `/system/${look}-five.jpg`)},
  {file: 'mac-desktop-widgets.html', path: '/mac-desktop-widgets', priority: '0.9',
    images: ['/desktop/work.jpg', '/desktop/lab.jpg', '/setup/desktop.jpg']},
  {file: 'homelab-dashboard-mac.html', path: '/homelab-dashboard-mac', priority: '0.8',
    images: ['/homelab/unraid.jpg', '/homelab/proxmox.jpg', '/homelab/comfy.jpg']},
  {file: 'docker-socket-proxy.html', path: '/docker-socket-proxy', priority: '0.7', images: ['/guide/docker-edge.png']},
  {file: 'plugins.html', path: '/plugins', freq: 'weekly', priority: '0.8', images: ['/og-marketplace.png']},
  // The plugin docs, rendered from the released app's own author guides (step 6a).
  {file: 'docs.html', path: '/docs', priority: '0.7', source: 'widgets/README.md'},
  {file: 'docs/reference.html', path: '/docs/reference', priority: '0.6', source: 'widgets/example/README.md'},
];
// 6a. The plugin docs: /docs (the walkthrough, widgets/README.md) and /docs/reference (the
// manifest and API reference, widgets/example/README.md), from the same app release as the rest of
// the site, so they describe what users can install. Links between the two stay on the site; links
// to other files in the repository go to GitHub at that release's tag.
const DOCS = {
  '/docs': {title: 'Build plugins for Dashledge', heading: 'Build plugins for <span class="ledge">Dashledge.</span>', crumb: 'Docs',
    description: 'How to build a Dashledge plugin: a widget for the XENEON EDGE or a touch monitor, with its manifest, view and optional connector. Set up, a walkthrough, real servers, artwork, live video and publishing to the Plugin Directory.'},
  '/docs/reference': {title: 'Dashledge plugin reference: widget.json and APIs', heading: 'Plugin <span class="ledge">reference.</span>', crumb: 'Reference',
    // In the example ZIP the guide opens by describing the ZIP; on the site it opens with this.
    lede: 'Every <code>widget.json</code> field and every API a Dashledge plugin can use: the view API, capabilities, connector commands and the connector API.',
    description: 'Reference for Dashledge plugin packages: every widget.json field, the view API (window.Dashledge), capabilities such as images, streams and media, connector commands, several connections and the connector API.'},
};
const appVersion = JSON.parse(await readFile(join(repo, 'package.json'), 'utf8')).version;
{
  const {Marked} = await import('marked');
  const APP_REPO_URL = 'https://github.com/dgruhin-hrizn/dashledge';
  const tag = 'v' + appVersion;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  // GitHub's heading anchors, so the guides' own #links keep working.
  const slugger = () => { const seen = new Map(); return text => {
    let slug = text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
    const n = seen.get(slug) || 0; seen.set(slug, n + 1); return n ? `${slug}-${n}` : slug; }; };
  const template = (await readFile(join(here, 'src/_docs.html'), 'utf8')).replace(/^<!--[\s\S]*?-->\n/, '');
  const docs = PAGES.filter(p => p.source);
  const sourceOf = path => docs.find(d => d.path === path).source;
  for (const p of docs) {
    const meta = DOCS[p.path];
    let markdown = await readFile(join(repo, p.source), 'utf8');
    const dir = p.source.split('/').slice(0, -1);
    // Where a link in the guide goes on the site: the other guide, or GitHub at this release.
    const target = href => {
      if (/^([a-z]+:|#|\/)/i.test(href)) return href;
      const [file, hash] = href.split('#');
      const parts = [...dir];
      for (const step of file.split('/')) step === '..' ? parts.pop() : step !== '.' && parts.push(step);
      const resolved = parts.join('/');
      const doc = docs.find(d => d.source === resolved);
      return (doc ? doc.path : `${APP_REPO_URL}/blob/${tag}/${resolved}`) + (hash ? '#' + hash : '');
    };
    markdown = markdown
      .replace(/^# .*\n+/, '')                                          // the page has its own h1
      .replace(/^(- \[[^\]]+\]\(#[^)]+\)\n)+\n?/m, '')                 // its hand-written contents; the sidebar has them
      .replace(/\[([^\]]*?)dgruhin-hrizn\/([^\]]*)\]/g, '[$1$2]')      // repo names in link text
      .replace(/\(github\.com\/dgruhin-hrizn\/dashledge\)/g, '')
      .replace(/see "Build widgets for Dashledge" in the `widgets` folder of the Dashledge repository on GitHub\s*\./,
        'see [Build plugins for Dashledge](/docs).')
      .replace(/^This ZIP is a working package/m, 'The example package is a working package')
      .replace(/^This file is the reference/m, 'This page is the reference')
      // A link whose text is the path of a published doc reads as the doc's name.
      .replace(/\[`([^`\]]+\.md)`\]\(([^)#]+\.md)(#[^)]*)?\)/g, (m, text, href, hash = '') => {
        const parts = [...dir]; for (const step of href.split('/')) step === '..' ? parts.pop() : step !== '.' && parts.push(step);
        const doc = docs.find(d => d.source === parts.join('/'));
        return doc ? `[${DOCS[doc.path].title.replace(/:.*/, '')}](${href}${hash})` : m;
      });
    const lede = meta.lede ? null : markdown.match(/^([^\n#-][^\n]+)\n/)?.[1];
    if (lede) markdown = markdown.replace(lede, '').trimStart();
    const slug = slugger(), toc = [];
    const marked = new Marked({gfm: true, renderer: {
      heading({tokens, depth}) {
        const html = this.parser.parseInline(tokens), id = slug(html);
        if (depth === 2) toc.push(`<li><a href="#${id}">${html.replace(/<\/?code>/g, '')}</a></li>`);
        return `<h${depth} id="${id}">${html}</h${depth}>\n`;
      },
      link({href, title, tokens}) {
        return `<a href="${esc(target(href))}"${title ? ` title="${esc(title)}"` : ''}>${this.parser.parseInline(tokens)}</a>`;
      },
    }});
    let body = marked.parse(markdown);
    // A #link to a bold run-in heading ("**Tell the user how to connect.**") rather than a real
    // heading: give that paragraph the id, so the link lands (on GitHub it doesn't).
    const ids = new Set([...body.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
    for (const [, id] of body.matchAll(/href="#([^"]+)"/g)) {
      if (ids.has(id)) continue;
      body = body.replace(/<p><strong>([^<]+?)\.?<\/strong>/g, (m, text) =>
        !ids.has(id) && slugger()(text.replace(/\.$/, '')) === id ? (ids.add(id), `<p id="${id}"><strong>${text}.</strong>`) : m);
      if (!ids.has(id)) throw new Error(`Docs: ${p.path} links to #${id}, which isn't on the page`);
    }
    const lead = meta.lede || new Marked({gfm: true, renderer: {link({href, tokens}) { return `<a href="${esc(target(href))}">${this.parser.parseInline(tokens)}</a>`; }}}).parseInline(lede);
    const crumbs = [['Dashledge', '/'], ['Docs', '/docs'], ...(p.path === '/docs' ? [] : [[meta.crumb, p.path]])];
    const html = template
      .replaceAll('{{title}}', esc(meta.title)).replaceAll('{{description}}', esc(meta.description)).replaceAll('{{path}}', p.path)
      .replace('{{crumbs}}', crumbs.map(([name, href], i) => i === crumbs.length - 1 ? `<span aria-current="page">${name}</span>` : `<a href="${href}">${name}</a>`).join(' › '))
      .replace('{{heading}}', meta.heading).replace('{{lede}}', lead).replace('{{version}}', esc(appVersion))
      .replace('{{sourceUrl}}', `${APP_REPO_URL}/blob/${tag}/${p.source}`).replace('{{mdPath}}', p.path + '.md')
      .replace('{{toc}}', toc.join(''))
      .replace('{{docsNav}}', docs.map(d => `<li><a href="${d.path}"${d.path === p.path ? ' aria-current="page"' : ''}>${DOCS[d.path].title.replace(/:.*/, '')}</a></li>`).join(''))
      .replace('{{body}}', body);
    // The site never shows the maintainer's account name as text (it stays in links).
    const visible = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
    if (/hrizn/i.test(visible)) throw new Error(`Docs: ${p.path} shows "hrizn" as text: ${visible.match(/.{0,60}hrizn.{0,60}/i)[0]}`);
    await mkdir(dirname(join(out, p.file)), {recursive: true});
    await writeFile(join(out, p.file), html);
    // Its Markdown copy is the guide itself, with the same links (step 6b keeps it).
    p.markdown = `# ${meta.title}\n\n> ${meta.description}\n\nSource: https://dashledge.com${p.path} (Dashledge ${appVersion})\n\n${lede || lead.replace(/<\/?code>/g, '`')}\n\n` +
      markdown.replace(/\]\(([^)\s]+)\)/g, (_, href) => `](${target(href).replace(/^\//, 'https://dashledge.com/')})`) + '\n';
  }
  console.log(`Docs: ${docs.map(d => d.path).join(', ')} from Dashledge ${appVersion}`);
}

// 6c. A page for each Plugin Directory plugin, /plugins/<slug>: its previews, what it shows and its
// settings (the allowlisted sections of the README its package ships), how to connect it (the
// connection form's own text, sources.setup), and the other plugins in its category. Never the
// manifest's hosts, routes, auth or grants. The pages join PAGES, so every later step (nav,
// JSON-LD, Markdown, images, CSS, GTM, IndexNow) treats them like the site's own pages.
const PLUGIN_OS = {macos: 'Mac', windows: 'Windows', linux: 'Linux'};
// Text the site never shows, checked on every generated page: data providers, the maintainer's
// account name and private network addresses.
const pageGuard = (where, html) => {
  const visible = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
  for (const [what, re] of [['a data provider', /espn/i], ['"hrizn"', /hrizn/i],
    ['a private address', /\b(?:10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)\b/]]) {
    const m = visible.match(new RegExp(`.{0,60}${re.source}.{0,60}`, re.flags));
    if (m) throw new Error(`${where} shows ${what}: ${m[0].trim()}`);
  }
};
{
  const {Marked} = await import('marked');
  const SITE = 'https://dashledge.com';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const template = sinceCopy((await readFile(join(here, 'src/_plugin.html'), 'utf8')).replace(/^<!--[\s\S]*?-->\n/, ''), '_plugin.html');
  // The README sections a page shows. Everything else (grants, connection routes, credits,
  // limits, changes) stays on GitHub.
  const KEEP = /^(what it shows|settings|settings \(per placement\)|looks|three looks)$/i;
  // A README block or list item naming a data provider is left out; a private address in an
  // example reads with an x, so it's never mistaken for anyone's network.
  const ipx = t => t.replace(/\b192\.168\.\d{1,3}\./g, '192.168.x.')
    .replace(/\b10\.\d{1,3}\.(\d{1,3}\.\d{1,3})\b/g, '10.x.$1')
    .replace(/\b172\.(1[6-9]|2\d|3[01])\.\d{1,3}\./g, '172.$1.x.');
  // The site spells American. Look names such as Centre Court and Programme keep their capitals.
  const american = t => t.replace(/\b([Cc])olour/g, '$1olor').replace(/\b([Gg])rey/g, '$1ray').replace(/\blabelled\b/g, 'labeled')
    .replace(/\b([Rr])ecognis/g, '$1ecogniz').replace(/\bhonours\b/g, 'honors').replace(/\bcentre(s?)\b/g, 'center$1')
    .replace(/\bfavourite/g, 'favorite').replace(/\bbehaviour/g, 'behavior');
  // A settings list's notes for upgraders ("### From 1.0") stay in the README.
  const dropUpgrades = md => md.replace(/^### From [^\n]*\n[\s\S]*?(?=^#{2,3} |(?![\s\S]))/gm, '');
  const tidy = md => american(ipx(dropUpgrades(md).split(/\n{2,}/).map(block => {
    if (!/^\s*([-*]|\d+\.)\s/.test(block)) return /espn/i.test(block) ? '' : block;
    const items = []; for (const line of block.split('\n')) /^([-*]|\d+\.)\s/.test(line) || !items.length ? items.push(line) : items[items.length - 1] += '\n' + line;
    return items.filter(i => !/espn/i.test(i)).join('\n');
  }).filter(Boolean).join('\n\n')));
  const readmeOf = md => {
    const parts = (md || '').replace(/\r/g, '').split(/^## +/m);
    const intro = parts.shift().replace(/^# .*\n/, '').trim();
    return {intro: tidy(intro), sections: parts.map(p => { const nl = p.indexOf('\n'); return {title: p.slice(0, nl).trim(), body: tidy(p.slice(nl + 1).trim())}; })
      .filter(s => KEEP.test(s.title) && s.body)};
  };
  // README Markdown is the plugin author's: raw HTML and images are dropped, and a link either
  // goes somewhere absolute (relative ones resolve against the plugin's homepage) or reads as text.
  const markdown = l => {
    const link = href => {
      if (/^https?:\/\//i.test(href)) return href;
      if (/^[a-z]+:|^#/i.test(href) || !l.homepage) return null;
      try { return new URL(href, l.homepage.replace(/\/?$/, '/')).href; } catch { return null; }
    };
    return new Marked({gfm: true, renderer: {
      html: () => '', image: () => '',
      heading({tokens, depth}) { const d = Math.max(3, depth); return `<h${d}>${this.parser.parseInline(tokens)}</h${d}>\n`; },
      link({href, tokens}) { const to = link(href), inner = this.parser.parseInline(tokens);
        return to ? `<a href="${esc(to)}"${l.firstParty ? '' : ' rel="nofollow ugc"'}>${inner}</a>` : inner; },
    }});
  };
  // "plugin.dashledge.clubhouse.clubhouse-dusk.png" → "Clubhouse dusk"
  const captionOf = (l, src) => {
    const own = new RegExp(`^(${l.slug}|${l.title.toLowerCase().replace(/[^a-z0-9]+/g, '')})[-_ ]+`);
    const name = src.split('/').pop().replace(/\.[a-z]+$/i, '').replace(l.id + '.', '').replace(/^\d+-/, '').replace(/-\d+\.\d+\.\d+$/, '').replace(own, '').replace(/[-_.]+/g, ' ').trim();
    return name ? name[0].toUpperCase() + name.slice(1) : '';
  };
  const runsOn = l => l.platforms?.length ? l.platforms.map(p => PLUGIN_OS[p] || p) : ['Mac', 'Windows', 'Linux'];
  const by = l => l.firstParty ? 'Dashledge' : l.publisher.replace(/-hrizn$/, '');

  const iconAt = (src, size) => src ? `<span class="l-ico" style="--size:${size}px"><img src="${esc(src)}" width="${size}" height="${size}" alt=""></span>` : '';
  const factsHtml = pairs => `<dl class="mp-facts">${pairs.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  const getStep = oses => `<li><b>Get Dashledge.</b> It’s free for ${oses.length === 3 ? 'Mac, Windows and Linux' : oses.join(' and ')}. ${oses.map(o => `<a href="/xeneon-edge-${o.toLowerCase()}">Set it up on ${o}</a>`).join(' · ')}</li>`;
  const placeStep = name => `<li><b>Put it on the Edge.</b> In <b>Settings › Edge</b>, drag ${name} onto a page, full screen or in a section. Or pin it to your desktop from <b>Settings › Desktop</b>; that works without an EDGE.</li>`;
  const forWhom = oses => oses.length === 3 ? 'For Macs with Apple silicon and 64-bit Windows and Linux PCs' : oses.length === 1 && oses[0] === 'Mac' ? 'Needs a Mac with Apple silicon' : 'For ' + oses.join(' and ');
  const moreHtml = (heading, items, link) => `<section class="pl-more" aria-labelledby="more-title">
      <h2 id="more-title">${heading}</h2>
      <ul>${items.map(o => `<li><a href="${o.href}">${iconAt(o.icon, 52)}<span><b>${esc(o.title)}</b><span>${esc(o.summary)}</span></span></a></li>`).join('')}</ul>
      <p><a class="more dark" href="${link.href}">${link.text}</a></p>
    </section>`;
  // The previews on a small Edge, with a caption and a thumbnail for each.
  const shotsHtml = (name, previews, caps) => previews.length ? `<section class="pl-shots" aria-label="${name} on the XENEON EDGE">
        <div class="feature-device"><div class="feature-glass">${previews.map((src, i) =>
          `<img${i ? '' : ' class="on"'} src="${esc(src)}" width="2560" height="720" alt="${name} on the XENEON EDGE${caps[i] ? ': ' + esc(caps[i]) : ''}"${i ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async" data-caption="${esc(caps[i])}">`).join('')}</div></div>
        <div class="pl-shots-foot"><p class="pl-cap">${esc(caps[0])}</p>${previews.length > 1 ? `<div class="mp-thumbs">${previews.map((src, i) =>
          `<button type="button" class="mp-thumb" aria-pressed="${!i}" aria-label="Show ${esc(caps[i] || 'preview ' + (i + 1))}"><img src="${esc(src)}" alt="" sizes="128px" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}</div>
      </section>` : '';
  const seen = new Map();
  const claim = (slug, who) => {
    if (seen.has(slug)) throw new Error(`Plugin pages: ${who} and ${seen.get(slug)} both want /plugins/${slug}`);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug) || /hrizn/i.test(slug)) throw new Error(`Plugin pages: bad slug "${slug}" for ${who}`);
    seen.set(slug, who);
  };
  // One page: fills the template, checks it and joins PAGES.
  const page = async e => {
    const path = `/plugins/${e.slug}`, name = esc(e.title);
    const free = e.oses.length === 3 ? 'Free on Mac, Windows and Linux.' : `Free on ${e.oses.join(' and ')}.`;
    const description = e.summary.length + free.length < 158 ? `${e.summary} ${free}` : e.summary;
    const crumbs = [['Dashledge', '/'], ['Plugin Directory', '/plugins'], [e.title, path]];
    const html = template
      .replaceAll('{{title}}', `${name} widget for the CORSAIR XENEON EDGE · Dashledge`)
      .replaceAll('{{ogTitle}}', `${name} for the XENEON EDGE`)
      .replaceAll('{{description}}', esc(description)).replaceAll('{{path}}', path)
      .replaceAll('{{ogImage}}', e.previews[0] ? SITE + esc(e.previews[0]) : SITE + '/og-marketplace.png?v=3')
      .replaceAll('{{ogAlt}}', `${name} on the CORSAIR XENEON EDGE`)
      .replace('{{crumbs}}', crumbs.map(([n, href], i) => i === crumbs.length - 1 ? `<span aria-current="page">${esc(n)}</span>` : `<a href="${href}">${esc(n)}</a>`).join(' › '))
      .replace('{{icon}}', iconAt(e.icon, 88)).replace('{{name}}', name).replace('{{kind}}', e.kind)
      .replace('{{summary}}', esc(e.summary)).replace('{{facts}}', e.facts).replace('{{source}}', e.source)
      .replace('{{shots}}', shotsHtml(name, e.previews, e.caps)).replace('{{body}}', e.body).replace('{{more}}', e.more)
      .replace('{{getText}}', e.getText).replace('{{trademark}}', e.trademark);
    if (/\{\{\w+\}\}/.test(html)) throw new Error(`Plugin pages: ${path} has an unfilled ${html.match(/\{\{\w+\}\}/)[0]}`);
    pageGuard(`Plugin pages: ${path}`, html);
    await mkdir(join(out, 'plugins'), {recursive: true});
    await writeFile(join(out, `plugins/${e.slug}.html`), html);
    PAGES.push({file: `plugins/${e.slug}.html`, path, priority: '0.7', generated: true, entry: e, images: [...e.previews, ...(e.small || [])]});
  };

  const all = [...pluginListings].sort((a, b) => a.title.localeCompare(b.title, 'en', {sensitivity: 'base'}));
  for (const l of all) claim(l.slug, l.id);
  for (const l of all) {
    const name = esc(l.title), oses = runsOn(l), md = markdown(l);
    let {intro, sections} = readmeOf(l.readme);
    // The README's opening often repeats the summary the page leads with.
    const plain = t => t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').toLowerCase().slice(0, 48);
    if (intro && plain(intro) === plain(l.summary)) intro = intro.split(/\n{2,}/).slice(1).join('\n\n');
    const previews = l.previews || [];

    // How to get it running: install, connect, place.
    const c = l.connection;
    const setupHtml = s => s ? `${s.intro ? `<p>${esc(ipx(s.intro))}</p>` : ''}${s.steps.length ? `<ol>${s.steps.map(t => `<li>${esc(ipx(t))}</li>`).join('')}</ol>` : ''}${
      s.link ? `<p><a href="${esc(s.link.url)}">${esc(s.link.label || 'Where to find it')}</a></p>` : ''}` : '';
    const connect = c ? `
        <section class="doc pl-sec" aria-labelledby="connect-title">
          <h2 id="connect-title">Connect ${name}</h2>
          ${setupHtml(c.setup)}
          ${c.types.map(t => `<h3>${esc(t.label)}</h3>${setupHtml(t.setup) || '<p>Add its address in the connection form.</p>'}`).join('')}
          <p>Dashledge keeps the key encrypted on your computer, in the macOS Keychain, Windows Credential Manager or the Linux Secret Service. It adds the key to ${name}’s requests itself, so the plugin never sees it.${c.several ? ' One placement can show several servers: add a connection for each.' : ''}</p>
        </section>` : '';
    const steps = [
      getStep(oses),
      `<li><b>Install ${name}.</b> In Dashledge, open <b>Settings › Widgets › Plugin Directory</b>, find ${name} and choose <b>Install</b>. Dashledge shows what it may reach before anything installs.</li>`,
      c ? `<li><b>Connect it.</b> Add a connection with the address and key described <a href="#connect-title">below</a>, then choose <b>Test</b>.</li>`
        : `<li><b>Nothing to connect.</b> ${name} needs no account, server or key.</li>`,
      placeStep(name),
    ];
    const body = [
      intro ? `        <section class="doc pl-sec pl-about">${md.parse(intro)}</section>` : '',
      ...sections.map((s, i) => `        <section class="doc pl-sec" aria-labelledby="sec-${i}"><h2 id="sec-${i}">${esc(s.title.replace(/ \(per placement\)$/, ''))}</h2>${
        /\(per placement\)/.test(s.title) ? '<p>Each placement keeps its own.</p>' : ''}${md.parse(s.body)}</section>`),
      l.small?.length ? `        <figure class="pl-small"><img src="${esc(l.small[0])}" alt="${name} in a smaller section of a page" loading="lazy" decoding="async"><figcaption>${name} in a smaller section, beside other widgets.</figcaption></figure>` : '',
      `        <section class="doc pl-sec" aria-labelledby="install-title"><h2 id="install-title">Install ${name}</h2><ol class="steps">${steps.join('')}</ol></section>`,
      connect,
    ].filter(Boolean).join('\n');

    // The rest of its category, then the rest of the directory, up to six.
    const others = all.filter(o => o !== l);
    const sameCat = others.some(o => o.category === l.category);
    const more = [...others.filter(o => o.category === l.category), ...others.filter(o => o.category !== l.category && o.firstParty)].slice(0, 6)
      .map(o => ({href: `/plugins/${o.slug}`, icon: o.icon && `/marketplace/${o.icon}`, title: o.title, summary: o.summary}));

    await page({slug: l.slug, title: l.title, summary: l.summary, oses, icon: l.icon && `/marketplace/${l.icon}`, previews,
      caps: previews.map(src => captionOf(l, src)), small: (l.small || []).slice(0, 1), body, listing: l,
      kind: `<span class="badge${l.firstParty ? ' first' : ''}">by ${esc(by(l))}</span>${l.platforms?.length ? ` <span class="badge os">${esc(oses.join(' and '))} only</span>` : ''} <span>${esc(l.category || 'Plugin')} · a plugin for Dashledge</span>`,
      facts: factsHtml([['By', by(l)], ['Category', l.category], ['Version', l.version], ['Needs', l.minAppVersion && `Dashledge ${l.minAppVersion}+`], ['Runs on', oses.join(', ')], ['License', l.license]]),
      source: l.homepage ? `<a class="more dark" href="${esc(l.homepage)}">Source and docs</a>` : '',
      more: moreHtml(sameCat ? `More ${esc(l.category)}.` : 'More plugins.', more,
        {href: '/plugins' + (sameCat ? '?category=' + encodeURIComponent(l.category) : ''), text: sameCat ? `Every ${esc(l.category)} plugin` : 'The Plugin Directory'}),
      getText: `Free and open source. Get Dashledge, then install ${name} from its Plugin Directory. ${forWhom(oses)}, with the XENEON EDGE, another USB-C touch monitor, or a window on the screen you have.`,
      trademark: `${name} is a plugin for Dashledge; the service it connects to and its logo belong to their owners.`});
  }
  // The widgets that come with Dashledge get a page where the site has one written for them,
  // src/widget-pages/<slug>.md, from the app's own code: front matter naming the widget's kind,
  // its one-line summary and its pictures ("src = caption; …"), then what it shows, its settings
  // and, when it needs one, how to connect it ("## Connect …").
  // A built-in widget that moves to a first-party plugin keeps its address: while the release
  // still ships the widget, the plugin's page takes /plugins/<slug> and the widget links to it;
  // once the release drops the widget, its page is skipped with a warning. Neither stops a
  // release rebuild, so delete the .md when you see the warning.
  const widgetDir = join(here, 'src/widget-pages');
  const written = (await readdir(widgetDir).catch(() => [])).filter(f => f.endsWith('.md')).sort();
  const ours = markdown({firstParty: true, homepage: SITE + '/'});
  const widgets = [];
  for (const f of written) {
    const raw = await readFile(join(widgetDir, f), 'utf8');
    const [, front, text] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) || [];
    if (!front) throw new Error(`Widget pages: ${f} has no front matter`);
    const meta = Object.fromEntries(front.split('\n').map(line => line.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map(([, k, v]) => [k, v.trim()]));
    const slug = f.replace(/\.md$/, '');
    const b = bundled.find(w => w.kind === meta.kind);
    if (!b) { console.warn(`Widget pages: skipped ${f}: Dashledge ${appVersion} no longer ships "${meta.kind}". Delete it.`); continue; }
    const plugin = all.find(l => l.slug === slug && l.firstParty);
    if (plugin) {
      console.warn(`Widget pages: skipped ${f}: ${plugin.id} has /plugins/${slug} now`);
      b.page = `/plugins/${slug}`;
      continue;
    }
    claim(slug, `the ${b.title} widget`);
    const shots = (meta.images || '').split(';').map(x => x.trim()).filter(Boolean).map(x => x.split('=').map(y => y.trim()));
    for (const [src] of shots) await stat(join(out, src)).catch(() => { throw new Error(`Widget pages: ${f} shows ${src}, which isn't on the site`); });
    widgets.push({b, slug, meta, text, shots});
    b.page = `/plugins/${slug}`;
  }
  for (const {b, slug, meta, text, shots} of widgets) {
    const name = esc(b.title), oses = b.mac ? ['Mac'] : ['Mac', 'Windows', 'Linux'];
    const summary = meta.summary || b.description;
    const [intro, ...rest] = text.trim().split(/^## +/m);
    const sections = rest.map(p => { const nl = p.indexOf('\n'); return {title: p.slice(0, nl).trim(), body: p.slice(nl + 1).trim()}; });
    const connect = sections.find(x => /^connect\b/i.test(x.title));
    const steps = [
      getStep(oses),
      `<li><b>Nothing to install.</b> ${name} comes with Dashledge. You’ll find it in <b>Settings › Widgets</b>${b.category ? `, under ${esc(b.category)}` : ''}.</li>`,
      connect ? `<li><b>Connect it.</b> Add a connection as described <a href="#connect-title">below</a>, then choose <b>Test</b>.</li>` : '',
      placeStep(name),
    ];
    const body = [
      intro.trim() ? `        <section class="doc pl-sec pl-about">${ours.parse(intro.trim())}</section>` : '',
      ...sections.filter(x => x !== connect).map((x, i) => `        <section class="doc pl-sec" aria-labelledby="sec-${i}"><h2 id="sec-${i}">${esc(x.title)}</h2>${ours.parse(x.body)}</section>`),
      `        <section class="doc pl-sec" aria-labelledby="install-title"><h2 id="install-title">Add ${name}</h2><ol class="steps">${steps.filter(Boolean).join('')}</ol></section>`,
      connect ? `        <section class="doc pl-sec" aria-labelledby="connect-title"><h2 id="connect-title">${esc(connect.title)}</h2>${ours.parse(connect.body)}</section>` : '',
    ].filter(Boolean).join('\n');
    const peers = widgets.filter(w => w.b !== b);
    const more = [...peers.filter(w => w.b.category === b.category), ...peers.filter(w => w.b.category !== b.category)].slice(0, 6)
      .map(w => ({href: w.b.page, icon: w.b.icon, title: w.b.title, summary: w.meta.summary || w.b.description}));
    const previews = shots.map(([src]) => src);
    await page({slug, title: b.title, summary, oses, icon: b.icon, previews, caps: shots.map(([, cap]) => cap || ''), body,
      listing: {slug, title: b.title, summary, description: summary, category: b.category, platforms: b.mac ? ['macos'] : null,
        version: appVersion, previews, firstParty: true, minAppVersion: '', license: 'MIT'},
      kind: `<span class="badge first">Comes with Dashledge</span>${b.mac ? ' <span class="badge os">Mac only</span>' : ''} <span>${esc(b.category)} · built into Dashledge</span>`,
      facts: factsHtml([['Comes with', `Dashledge ${appVersion}`], ['Category', b.category], ['Runs on', oses.join(', ')], ['Needs', meta.needs], ['License', 'MIT']]),
      source: b.demo ? `<a class="more dark" href="/?widget=${encodeURIComponent(b.kind)}#live">Try it in the demo</a>` : '',
      more: moreHtml('More that comes with Dashledge.', more, {href: '/plugins#built-in', text: `All ${bundled.length} built-in widgets`}),
      getText: `Free and open source. ${name} comes with Dashledge, no install needed. ${forWhom(oses)}, with the XENEON EDGE, another USB-C touch monitor, or a window on the screen you have.`,
      trademark: meta.trademark ? esc(meta.trademark) : ''});
  }
  console.log(`Plugin pages: ${all.length} plugins and ${widgets.length} built-in widgets at /plugins/<slug>`);
}

// The masthead menu, written into every page at <!-- build:nav -->. Each group opens a panel
// whose preview (src/menu, from tools/menu-images.mjs) follows the link under the pointer.
// On narrow screens the groups fold into the menu sheet as lists.
const MENU = [
  {id: 'product', label: 'Product', links: [
    {href: '/#live', title: 'Try it live', text: 'Tap through the real dashboard right in your browser.', img: 'try'},
    {href: '/#widgets', title: 'Widgets', text: 'Music, mail, calendar, photos, weather, clocks and more.', img: 'widgets'},
    {href: '/mac-desktop-widgets', title: 'Desktop widgets', text: 'Live widgets on your Mac’s desktop, a set for each Space.', img: 'desktop'},
    {href: '/mac-system-monitor', title: 'System monitor', text: 'CPU, GPU, memory, disk and network in three looks.', img: 'system'},
    {href: '/homelab-dashboard-mac', title: 'Homelab dashboard', text: 'Unraid, Proxmox, Emby, Frigate and more, live.', img: 'homelab'},
  ]},
  {id: 'setup', label: 'Set up', links: [
    {href: '/setup', title: 'Setting up Dashledge', text: 'A guided tour of every Settings screen.', img: 'setup'},
    {href: '/xeneon-edge-mac', title: 'XENEON EDGE on a Mac', text: 'Set it up on macOS, get touch working, replace iCUE’s widgets.', img: 'edge'},
    {href: '/xeneon-edge-windows', title: 'XENEON EDGE on Windows', text: 'Install, SmartScreen, touch mapping and the taskbar.', img: 'windows'},
    {href: '/xeneon-edge-linux', title: 'XENEON EDGE on Linux', text: since('0.41.0') ? 'AppImage, .deb or .rpm, direct touch, Wayland and X11.' : 'AppImage or .deb, direct touch, Wayland and X11.', img: 'linux'},
    {href: '/xeneon-edge-touch-mac', title: 'Fix touch on the Edge', text: 'When taps click your main display, or do nothing.', img: 'touch'},
    {href: '/touch-monitor-mac', title: 'Other touch monitors', text: 'Turn a USB-C touch monitor into a dashboard.', img: 'monitors'},
    {href: '/xeneon-edge-mac-apps', title: 'Compare apps', text: 'Every Mac app for the Edge, side by side.', img: 'compare'},
  ]},
  {id: 'plugins', label: 'Plugin Directory', links: [
    {href: '/plugins', title: 'Browse the Plugin Directory', text: 'Sports, cameras, Sonarr, Radarr, live TV and more.', img: 'marketplace'},
    {href: '/docs', title: 'Build a plugin', text: 'The plugin docs: a walkthrough and the full reference.', img: 'build'},
    {href: 'https://github.com/dgruhin-hrizn/dashledge-official-plugins', title: 'Plugin source', text: 'Every first-party plugin, open on GitHub.', img: 'plugins'},
  ]},
];
// GitHub's mark, so the button reads as GitHub's own Star at a glance.
const ghIcon = '<svg class="gh-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';
const navHtml = path => {
  const chevron = '<svg class="mm-chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg>';
  const groups = MENU.map(g => {
    const current = g.links.some(l => l.href === path);
    const links = g.links.map(l => `<li><a href="${l.href}" data-img="/menu/${l.img}.jpg"${l.href === path ? ' aria-current="page"' : ''}>` +
      `<strong>${l.title}</strong><span>${l.text}</span></a></li>`).join('');
    const first = g.links[0];
    return `<div class="mm"><button class="mm-trigger${current ? ' current' : ''}" type="button" aria-expanded="false" aria-controls="mm-${g.id}">${g.label}${chevron}</button>` +
      `<div class="mm-panel" id="mm-${g.id}"><div class="mm-inner">` +
      `<figure class="mm-preview" aria-hidden="true"><img src="/menu/${first.img}.jpg" data-src="/menu/${first.img}.jpg" width="1400" height="394" alt="" loading="lazy" decoding="async"></figure>` +
      `<ul class="mm-links">${links}</ul>` +
      `</div></div></div>`;
  }).join('\n      ');
  return `<nav id="site-nav" aria-label="Sections">\n      ${groups}\n` +
    `      <a class="mm-plain nav-star" href="https://github.com/dgruhin-hrizn/dashledge" aria-label="Star Dashledge on GitHub">${ghIcon}<span>Star on GitHub</span></a>\n` +
    `      <a class="nav-get" data-download="auto" href="/download">Download</a>\n    </nav>`;
};
for (const p of PAGES) {
  const file = join(out, p.file), html = await readFile(file, 'utf8').catch(() => '');
  if (!html.includes('<!-- build:nav -->')) throw new Error(`PAGES: ${p.file} has no <!-- build:nav -->`);
  await writeFile(file, html.replace('<!-- build:nav -->', navHtml(p.path)));
}
for (const g of MENU) for (const l of g.links) await stat(join(out, 'menu', l.img + '.jpg')).catch(() => {
  throw new Error(`MENU: menu/${l.img}.jpg is missing; run node tools/menu-images.mjs`); });

{
  const vercel = JSON.parse(await readFile(join(here, 'vercel.json'), 'utf8'));
  for (const p of PAGES) {
    const html = await readFile(join(out, p.file), 'utf8').catch(() => '');
    if (!html.includes('<!-- build:jsonld -->')) throw new Error(`PAGES: ${p.file} is missing or has no <!-- build:jsonld -->`);
    if (!html.includes(`<link rel="canonical" href="https://dashledge.com${p.path}">`)) throw new Error(`PAGES: ${p.file} has no canonical for ${p.path}`);
    // The preview runs the app's own system tiles: a build from an app before 0.23 would show the old cards.
    if (p.path === '/mac-system-monitor') await stat(join(out, 'app/system-look.js')).catch(() => {
      throw new Error('PAGES: /mac-system-monitor needs Dashledge 0.23 or later (app/system-look.js is missing)'); });
    // A generated plugin page is served by the one /plugins/:slug rewrite pair.
    const source = p.generated ? '/plugins/:slug' : p.path, file = p.generated ? '/plugins/:slug.html' : '/' + p.file;
    if (p.path !== '/' && !vercel.rewrites.some(r => r.source === source && r.destination === file && !r.has)) throw new Error(`PAGES: no rewrite ${source} → ${file} in vercel.json`);
    // Agents asking for Markdown (Accept: text/markdown) get the page's .md copy (step 6b). Not
    // the home page: Vercel serves index.html before any rewrite, so / links /index.md instead.
    const md = p.generated ? '/plugins/:slug.md' : p.path + '.md';
    if (p.path !== '/' && !vercel.rewrites.some(r => r.source === source && r.destination === md && r.has?.[0]?.key === 'accept')) throw new Error(`PAGES: no Markdown rewrite ${source} → ${md} in vercel.json`);
    // The Markdown variant has to come first, or the plain rewrite answers every request.
    if (p.generated && vercel.rewrites.findIndex(r => r.source === source && r.has) > vercel.rewrites.findIndex(r => r.source === source && !r.has)) throw new Error('PAGES: the /plugins/:slug Markdown rewrite must come before the plain one in vercel.json');
  }
}

{
  const SITE = 'https://dashledge.com';
  // The released version, as /api/release reports it; left out offline rather than guessed.
  const version = latestRelease?.tag_name?.replace(/^v/, '');
  const today = new Date().toISOString().slice(0, 10);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const ld = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
  let listings = [];
  try { listings = JSON.parse(await readFile(join(out, 'marketplace/listings.json'), 'utf8')); } catch {}
  // A to Z by name, as the Plugin Directory page's script lists them (market.js).
  listings.sort((a, b) => a.title.localeCompare(b.title, 'en', {sensitivity: 'base'}));
  const byline = l => l.firstParty ? 'Dashledge' : l.publisher.replace(/-hrizn$/, '');

  const org = {'@type': 'Organization', '@id': SITE + '/#org', name: 'Dashledge', url: SITE + '/',
    logo: {'@type': 'ImageObject', url: SITE + '/icon-512.png', width: 512, height: 512},
    sameAs: ['https://github.com/dgruhin-hrizn/dashledge']};
  const site = {'@type': 'WebSite', '@id': SITE + '/#website', url: SITE + '/', name: 'Dashledge',
    inLanguage: 'en-US', publisher: {'@id': SITE + '/#org'}};
  const app = {'@type': 'SoftwareApplication', '@id': SITE + '/#app', name: 'Dashledge',
    description: 'A free, open-source touch dashboard for the CORSAIR XENEON EDGE or another USB-C touch monitor, on Mac, Windows and Linux: live system stats, weather, music, your homelab and more, with widgets from the Dashledge Plugin Directory.',
    alternateName: ['Dashledge for Mac', 'Dashledge for Windows', 'Dashledge for Linux', 'Dashledge for XENEON EDGE'],
    url: SITE + '/', applicationCategory: 'UtilitiesApplication', applicationSubCategory: 'Dashboard',
    operatingSystem: 'macOS, Windows, Linux', processorRequirements: 'Mac: Apple silicon (M1 or later). Windows and Linux: 64-bit Intel or AMD (x64) or Arm (arm64), each with its own build.',
    keywords: 'CORSAIR XENEON EDGE, Corsair Xeneon Edge widgets, XENEON EDGE Mac, XENEON EDGE Windows, XENEON EDGE Linux, iCUE alternative, touch dashboard, touchscreen dashboard Windows, touchscreen dashboard Linux, Mac widgets, desktop widgets, second screen, USB-C touch monitor, homelab dashboard, Unraid, Proxmox, Home Assistant',
    featureList: ['Touch dashboard for the CORSAIR XENEON EDGE on macOS, Windows and Linux', 'Touch mapped to the EDGE on macOS and Linux, and set up with Windows’ own calibration on Windows', 'Direct touch for other USB-C touch monitors', 'Live CPU, memory, disk and network stats', 'Spotify and Apple Music controls on the Mac',
      'World clocks, Market Watch and Slack', 'Mail, Calendar, Reminders, Shortcuts and Parallels Desktop on the Mac', 'Homelab plugins for Unraid, Proxmox, Emby, ComfyUI and oMLX from the Plugin Directory', 'Live widgets pinned to the desktop on Mac, Windows and Linux, a different set on each Mac Space', 'Plugins for weather, Frigate, Sonarr, Radarr, SNMP devices and Lutron Caseta from the Plugin Directory', 'Sandboxed plugins in a reviewed Plugin Directory'], ...(version ? {softwareVersion: version} : {}), downloadUrl: SITE + '/download',
    installUrl: SITE + '/download', license: 'https://opensource.org/licenses/MIT', isAccessibleForFree: true,
    image: SITE + '/og.png?v=4', screenshot: SITE + '/og.png?v=4',
    offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock'},
    publisher: {'@id': SITE + '/#org'}, codeRepository: 'https://github.com/dgruhin-hrizn/dashledge'};
  const home = {'@type': 'WebPage', '@id': SITE + '/#page', url: SITE + '/', name: 'Dashledge: Touch Dashboard for the CORSAIR XENEON EDGE on Mac, Windows and Linux',
    isPartOf: {'@id': SITE + '/#website'}, about: [{'@id': SITE + '/#app'}, {'@id': SITE + '/#edge'}], inLanguage: 'en-US',
    primaryImageOfPage: {'@type': 'ImageObject', url: SITE + '/og.png?v=4', width: 1200, height: 630}};
  // The hardware the site is about (CORSAIR's product, described, not sold here).
  const edge = {'@type': 'Thing', '@id': SITE + '/#edge', name: 'CORSAIR XENEON EDGE',
    alternateName: 'XENEON EDGE', sameAs: 'https://www.corsair.com/us/en/p/monitors/cc-9011306-ww/xeneon-edge-14-5-lcd-touchscreen-cc-9011306-ww',
    description: '14.5-inch 2560 x 720 touchscreen display that connects over USB-C (DisplayPort Alt Mode) or HDMI.'};
  // The homepage FAQ, read from its own markup so the two never drift.
  const homeHtml = await readFile(join(out, 'index.html'), 'utf8');
  const strip = h => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  // Each page's FAQ, read from its own markup so the two never drift.
  const faqOf = (html, id) => ({'@type': 'FAQPage', '@id': id, mainEntity: [...html.matchAll(/<div class="qa">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)]
    .map(([, q, a]) => ({'@type': 'Question', name: strip(q), acceptedAnswer: {'@type': 'Answer', text: strip(a)}}))});
  const faq = faqOf(homeHtml, SITE + '/#faq');
  const pageHtml = file => readFile(join(out, file), 'utf8');
  const crumbs = (...items) => ({'@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) =>
    ({'@type': 'ListItem', position: i + 1, name, item: SITE + path}))});
  // An article page: its headline, description and breadcrumb, about the EDGE and Dashledge.
  const article = (path, type, headline, description, trail) => ({'@type': type, '@id': SITE + path + '#article', url: SITE + path,
    headline, description, inLanguage: 'en-US', dateModified: today, image: [SITE + '/og.png?v=4'],
    author: {'@id': SITE + '/#org'}, publisher: {'@id': SITE + '/#org'}, about: [{'@id': SITE + '/#edge'}, {'@id': SITE + '/#app'}],
    isPartOf: {'@id': SITE + '/#website'}, breadcrumb: crumbs(['Dashledge', '/'], ['XENEON EDGE on Mac', '/xeneon-edge-mac'], [trail, path])});
  const touch = article('/xeneon-edge-touch-mac', 'TechArticle', 'XENEON EDGE touch not working on a Mac? How to fix it',
    'Why taps on the CORSAIR XENEON EDGE land on the main display in macOS, and how to make its touchscreen work on a Mac.', 'Touch not working');
  const apps = article('/xeneon-edge-mac-apps', 'Article', 'XENEON EDGE apps for Mac: iCUE alternatives compared',
    'iCUE doesn’t support the CORSAIR XENEON EDGE on macOS. The Mac apps that put widgets and a touch dashboard on it, compared.', 'Apps for Mac');
  const monitor = {...article('/touch-monitor-mac', 'TechArticle', 'Use a portable touch monitor as a Mac dashboard',
    'Turn a USB-C or USB touch monitor into a touch dashboard for your Mac with Dashledge: what works, what to check, and how to set it up.', 'Touch monitors'),
    breadcrumb: crumbs(['Dashledge', '/'], ['Touch monitors', '/touch-monitor-mac'])};
  const homelab = {...article('/homelab-dashboard-mac', 'Article', 'A homelab dashboard for your Mac’s touchscreen',
    'Unraid, Proxmox, Emby, ComfyUI, Frigate, Sonarr, Radarr and more on a touchscreen beside your Mac, with Dashledge.', 'Homelab dashboard'),
    image: [SITE + '/homelab/unraid.jpg', SITE + '/homelab/proxmox.jpg', SITE + '/homelab/comfy.jpg'],
    breadcrumb: crumbs(['Dashledge', '/'], ['Homelab dashboard', '/homelab-dashboard-mac'])};
  const guide = {'@type': 'TechArticle', '@id': SITE + '/xeneon-edge-mac#article', url: SITE + '/xeneon-edge-mac',
    headline: 'How to use the CORSAIR XENEON EDGE on a Mac', inLanguage: 'en-US', dateModified: today,
    description: 'Connect the CORSAIR XENEON EDGE to a Mac, make its touchscreen work on macOS and turn it into a touch dashboard.',
    image: [SITE + '/guide/edge-weather.jpg', SITE + '/guide/edge-system.jpg', SITE + '/og.png?v=4'], author: {'@id': SITE + '/#org'}, publisher: {'@id': SITE + '/#org'},
    about: [{'@id': SITE + '/#edge'}, {'@id': SITE + '/#app'}], proficiencyLevel: 'Beginner',
    isPartOf: {'@id': SITE + '/#website'},
    breadcrumb: {'@type': 'BreadcrumbList', itemListElement: [
      {'@type': 'ListItem', position: 1, name: 'Dashledge', item: SITE + '/'},
      {'@type': 'ListItem', position: 2, name: 'XENEON EDGE on Mac', item: SITE + '/xeneon-edge-mac'}]}};
  const osGuide = (path, name, headline, description, shots) => ({'@type': 'TechArticle', '@id': SITE + path + '#article', url: SITE + path,
    headline, description, inLanguage: 'en-US', dateModified: today, image: [SITE + '/guide/edge-weather.jpg', ...shots.map(s => SITE + '/guide/' + s), SITE + '/og.png?v=4'],
    author: {'@id': SITE + '/#org'}, publisher: {'@id': SITE + '/#org'}, about: [{'@id': SITE + '/#edge'}, {'@id': SITE + '/#app'}],
    proficiencyLevel: 'Beginner', isPartOf: {'@id': SITE + '/#website'}, breadcrumb: crumbs(['Dashledge', '/'], [name, path])});
  const windowsGuide = osGuide('/xeneon-edge-windows', 'XENEON EDGE on Windows', 'How to use the CORSAIR XENEON EDGE on Windows with Dashledge',
    'Install Dashledge on Windows, get past SmartScreen, map the XENEON EDGE’s touch to its screen, keep the taskbar off it and fill it with widgets.', ['windows-display.jpg', 'windows-smartscreen.jpg', 'windows-desktop-pin.jpg']);
  const linuxGuide = osGuide('/xeneon-edge-linux', 'XENEON EDGE on Linux', 'How to use the CORSAIR XENEON EDGE on Linux with Dashledge',
    `Install Dashledge on Linux as an AppImage or ${since('0.41.0') ? 'a .deb or .rpm' : '.deb'}, turn on direct touch with a udev rule, and set it up on Wayland or X11 with desktop pins.`, ['linux-display.jpg', 'linux-pages.jpg']);
  const OS_NAMES = {macos: 'macOS', windows: 'Windows', linux: 'Linux'};
  const plugin = l => ({'@type': 'SoftwareApplication', '@id': `${SITE}/plugins/${l.slug}#app`, name: l.title, description: l.summary,
    url: `${SITE}/plugins/${l.slug}`, applicationCategory: 'UtilitiesApplication',
    applicationSubCategory: l.category || undefined, operatingSystem: (l.platforms?.length ? l.platforms.map(p => OS_NAMES[p] || p) : Object.values(OS_NAMES)).join(', '), softwareVersion: l.version,
    image: l.previews?.[0] ? SITE + l.previews[0] : undefined, isAccessibleForFree: true,
    offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD'},
    author: l.firstParty ? {'@id': SITE + '/#org'} : {'@type': 'Person', name: byline(l), url: `https://github.com/${l.publisher}`},
    isPartOf: {'@id': SITE + '/#app'}, ...(l.homepage ? {sameAs: l.homepage} : {})});
  const market = {'@type': 'CollectionPage', '@id': SITE + '/plugins#page', url: SITE + '/plugins',
    name: 'Dashledge Plugin Directory: Widgets for the XENEON EDGE', isPartOf: {'@id': SITE + '/#website'}, inLanguage: 'en-US',
    primaryImageOfPage: {'@type': 'ImageObject', url: SITE + '/og-marketplace.png', width: 1200, height: 630},
    breadcrumb: {'@type': 'BreadcrumbList', itemListElement: [
      {'@type': 'ListItem', position: 1, name: 'Dashledge', item: SITE + '/'},
      {'@type': 'ListItem', position: 2, name: 'Plugin Directory', item: SITE + '/plugins'}]},
    mainEntity: {'@type': 'ItemList', numberOfItems: listings.length,
      itemListElement: listings.map((l, i) => ({'@type': 'ListItem', position: i + 1, item: plugin(l)}))}};

  // A plugin's own page: the plugin in full, with every preview, and the page it's on.
  const pluginPage = (p, l) => {
    const app = {...plugin(l), description: l.description || l.summary,
      screenshot: (l.previews || []).map(src => SITE + src), softwareRequirements: l.minAppVersion ? `Dashledge ${l.minAppVersion} or later` : 'Dashledge',
      ...(l.license ? {license: l.license} : {}), installUrl: SITE + p.path + '#install-title'};
    return [app, {'@type': 'WebPage', '@id': SITE + p.path + '#page', url: SITE + p.path, inLanguage: 'en-US',
      name: `${l.title} widget for the CORSAIR XENEON EDGE`, description: l.summary, isPartOf: {'@id': SITE + '/#website'},
      about: {'@id': app['@id']}, mainEntity: {'@id': app['@id']}, dateModified: today,
      ...(l.previews?.[0] ? {primaryImageOfPage: {'@type': 'ImageObject', url: SITE + l.previews[0]}} : {}),
      breadcrumb: crumbs(['Dashledge', '/'], ['Plugin Directory', '/plugins'], [l.title, p.path])}];
  };
  const inject = async (file, graph) => {
    const path = join(out, file);
    const html = await readFile(path, 'utf8');
    await writeFile(path, html.replace('<!-- build:jsonld -->', ld({'@context': 'https://schema.org', '@graph': graph})));
  };
  const system = {...article('/mac-system-monitor', 'TechArticle', 'Mac system monitor widgets for a touchscreen',
    'Live CPU, GPU, memory, disk and network for your Mac in three looks, Family, Orbit and Console, on a XENEON EDGE or touch monitor.', 'System monitor'),
    image: ['family', 'orbit', 'console'].map(look => `${SITE}/system/${look}-five.jpg`),
    breadcrumb: crumbs(['Dashledge', '/'], ['System monitor', '/mac-system-monitor'])};
  const setup = {...article('/setup', 'TechArticle', 'How to set up Dashledge, step by step',
    'Every Dashledge Settings screen, explained: put it on the XENEON EDGE or a touch monitor, turn on touch, keep the Dock off it, build pages and connect services.', 'Set up Dashledge'),
    image: ['edge-system', 'display-on', 'overview'].map(n => `${SITE}/setup/${n}.jpg`), proficiencyLevel: 'Beginner',
    breadcrumb: crumbs(['Dashledge', '/'], ['Set up Dashledge', '/setup'])};
  const desktop = {...article('/mac-desktop-widgets', 'TechArticle', 'Live widgets on your Mac’s desktop, a set for each Space',
    'Pin any Dashledge widget or page to the Mac desktop: live, clickable, different on each Desktop, with no XENEON EDGE needed. How it works, how to set it up, and how it compares with macOS widgets.', 'Desktop widgets'),
    about: [{'@id': SITE + '/#app'}], image: [SITE + '/desktop/og.jpg', SITE + '/desktop/work.jpg', SITE + '/desktop/lab.jpg'], proficiencyLevel: 'Beginner',
    breadcrumb: crumbs(['Dashledge', '/'], ['Desktop widgets', '/mac-desktop-widgets'])};
  const docker = {...article('/docker-socket-proxy', 'TechArticle', 'Connect Docker to Dashledge with a socket proxy',
    'Set up a socket proxy for Dashledge’s Docker widget on Docker Desktop, Unraid, TrueNAS SCALE, Synology, Portainer or any Linux host, or behind a sign-in.', 'Docker setup'),
    about: [{'@id': SITE + '/#app'}], image: [SITE + '/guide/docker-edge.png'], proficiencyLevel: 'Beginner',
    breadcrumb: crumbs(['Dashledge', '/'], ['Homelab dashboard', '/homelab-dashboard-mac'], ['Docker setup', '/docker-socket-proxy'])};
  const docArticle = p => ({...article(p.path, 'TechArticle', DOCS[p.path].title, DOCS[p.path].description, ''),
    about: [{'@id': SITE + '/#app'}], proficiencyLevel: 'Expert',
    breadcrumb: crumbs(['Dashledge', '/'], ['Docs', '/docs'], ...(p.path === '/docs' ? [] : [[DOCS[p.path].crumb, p.path]]))});
  const own = {'docs.html': [app, docArticle(PAGES.find(p => p.path === '/docs'))],
    'docs/reference.html': [app, docArticle(PAGES.find(p => p.path === '/docs/reference'))], 'setup.html': [app, edge, setup], 'mac-system-monitor.html': [app, system], 'index.html': [app, home, edge, faq], 'xeneon-edge-mac.html': [app, edge, guide], 'xeneon-edge-windows.html': [app, edge, windowsGuide], 'xeneon-edge-linux.html': [app, edge, linuxGuide], 'xeneon-edge-touch-mac.html': [app, edge, touch],
    'xeneon-edge-mac-apps.html': [app, edge, apps], 'touch-monitor-mac.html': [app, edge, monitor], 'homelab-dashboard-mac.html': [app, homelab], 'mac-desktop-widgets.html': [app, desktop], 'docker-socket-proxy.html': [app, docker],
    'plugins.html': [market]};
  for (const p of PAGES) if (p.generated) own[p.file] = [app, ...pluginPage(p, p.entry.listing)];
  for (const p of PAGES) {
    if (!own[p.file]) throw new Error(`PAGES: no JSON-LD for ${p.file}`);
    // Pages other than the home page carry their own FAQ, read from their markup, when they have one.
    const pageFaq = p.path === '/' ? null : faqOf(await pageHtml(p.file), SITE + p.path + '#faq');
    await inject(p.file, [org, site, ...own[p.file], ...(pageFaq?.mainEntity.length ? [pageFaq] : [])]);
  }

  // The Plugin Directory list in the HTML itself, for crawlers and for the first paint.
  // Only the first listing's preview loads up front; the rest wait until they're near the screen.
  const items = listings.map((l, n) => `<article class="mp-item" id="${esc(l.id)}"><div class="mp-shots"><div class="feature-device"><div class="feature-glass">${
    l.previews?.[0] ? `<img class="on" src="${esc(l.previews[0])}" alt="${esc(l.title)} on the Edge" width="2560" height="720"${n ? ' loading="lazy"' : ''} decoding="async">` : ''}</div></div></div>` +
    `<div class="mp-info"><div class="mp-head"><div><h2><a href="/plugins/${esc(l.slug)}">${esc(l.title)}</a></h2><span class="badge${l.firstParty ? ' first' : ''}">by ${esc(byline(l))}</span>${l.platforms?.length ? ` <span class="badge os">${esc(l.platforms.map(p => OS_NAMES[p] === 'macOS' ? 'Mac' : OS_NAMES[p] || p).join(' and '))} only</span>` : ''}</div></div>` +
    `<p class="mp-sum">${esc(l.summary)}</p><p class="mp-how">Install it from <b>Settings › Widgets › Plugin Directory</b> in Dashledge.</p>` +
    `<p class="mp-links"><a class="more dark" href="/plugins/${esc(l.slug)}">Details, settings and setup</a>${l.homepage ? ` <a class="mp-src" href="${esc(l.homepage)}">Source</a>` : ''}</p></div></article>`).join('');
  const mp = join(out, 'plugins.html');
  // The widgets that come with Dashledge (step 3c), by category.
  const groups = Object.entries(bundled.reduce((g, b) => ((g[b.category] ||= []).push(b), g), {}));
  const built = groups.map(([category, list]) => `<div class="mp-bgroup"><h3>${esc(category)}</h3><ul>${list.map(b =>
    `<li${b.demo ? '' : ' class="no-demo"'}>${b.icon ? `<img src="${esc(b.icon)}" width="44" height="44" alt="" loading="lazy">` : '<span class="ph"></span>'}` +
    `<div><h4>${b.page ? `<a href="${b.page}">${esc(b.title)}</a>` : esc(b.title)}${b.mac ? ' <span class="badge os">Mac only</span>' : ''}</h4><p>${esc(b.description)}</p>${b.demo ? `<a href="/?widget=${encodeURIComponent(b.kind)}#live">Try it in the demo</a>` : ''}</div></li>`).join('')}</ul></div>`).join('');
  await writeFile(mp, (await readFile(mp, 'utf8'))
    .replace('<div class="mp-list" id="mp-list"></div>', `<div class="mp-list" id="mp-list">${items}</div>`)
    .replace('<div class="mp-bundled" id="mp-bundled"></div>', `<div class="mp-bundled" id="mp-bundled">${built}</div>`)
    .replaceAll('<!-- build:bundled-count -->', String(bundled.length)));

  // The home page's widget list in the HTML itself, read from site.js (its one source), for crawlers.
  const siteJs = await readFile(join(here, 'src/site.js'), 'utf8');
  const cards = [...siteJs.matchAll(/^\s*\['([a-z]+)', '([^']+)', '([^']+)',/gm)];
  const also = siteJs.match(/\$\('#also'\)\.textContent = '([^']+)'/)?.[1];
  if (cards.length < 8 || !also) throw new Error('Widget list: could not read the rows or the also line from site.js');
  const homePath = join(out, 'index.html');
  let homeOut = await readFile(homePath, 'utf8');
  homeOut = homeOut.replace('<ol class="index" id="cards"></ol>', `<ol class="index" id="cards">${cards.map(([, , title, text]) =>
    `<li><button type="button" class="row"><span class="ico"></span><h3>${esc(title)}</h3><p>${esc(text)}</p><span class="go">Show it ↑</span></button></li>`).join('')}</ol>`)
    .replace('<span id="also"></span>', `<span id="also">${esc(also)}</span>`);
  await writeFile(homePath, homeOut);

  await writeFile(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${PAGES.map(p => {
    const images = [...(p.images || []), ...(p.path === '/plugins' ? listings.flatMap(l => (l.previews || []).slice(0, 1)) : [])];
    return `  <url><loc>${SITE}${p.path}</loc><lastmod>${today}</lastmod><changefreq>${p.freq || 'monthly'}</changefreq><priority>${p.priority || '0.7'}</priority>${
      images.map(i => `<image:image><image:loc>${SITE}${esc(i)}</image:loc></image:image>`).join('')}</url>\n`;
  }).join('')}</urlset>
`);
  console.log(`SEO: JSON-LD on ${PAGES.length} pages, ${listings.length} plugins prerendered, sitemap written (v${version})`);
}

// 6b. For AI agents: a Markdown copy of every page (/setup.md, served to Accept: text/markdown
// by vercel.json and linked as rel=alternate), /llms.txt (a map of the site, the facts and the
// plugin author docs; llmstxt.org) and /llms-full.txt (every page in one file).
{
  const SITE = 'https://dashledge.com';
  const {NodeHtmlMarkdown} = await import('node-html-markdown');
  const md = new NodeHtmlMarkdown({ignore: ['script', 'style', 'svg', 'button', 'iframe', 'noscript', 'template'], keepDataImages: false});
  const text = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, '’').trim();
  const mdName = p => p.path === '/' ? 'index.md' : p.path.slice(1) + '.md';
  const pages = [];
  for (const p of PAGES) {
    const path = join(out, p.file), html = await readFile(path, 'utf8');
    const title = text(html.match(/<title>([\s\S]*?)<\/title>/)[1]);
    const description = text(html.match(/<meta name="description" content="([^"]*)"/)?.[1] || '');
    // The page's own content: <main>, minus the parts that are only there for the eye.
    const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1]
      .replace(/<nav class="toc"[\s\S]*?<\/nav>/g, '')
      .replace(/<img\b[^>]*\balt=""[^>]*>/g, '')                // decorative images
      .replace(/<\/(b|strong)>(?=<)/g, '</$1> ')
      .replace(/<(div|section)[^>]*aria-hidden="true"[\s\S]*?<\/\1>/g, '');
    const body = md.translate(main)
      .replace(/\]\(\/(?!\/)/g, `](${SITE}/`)          // absolute links, so the file stands alone
      .replace(/\n{3,}/g, '\n\n').trim();
    const doc = p.markdown || `# ${title}\n\n> ${description}\n\nSource: ${SITE}${p.path}\n\n${body}\n`;
    await mkdir(dirname(join(out, mdName(p))), {recursive: true});
    await writeFile(join(out, mdName(p)), doc);
    pages.push({...p, title, description, doc});
    // Let agents that read HTML find the Markdown copy.
    const canonical = `<link rel="canonical" href="${SITE}${p.path}">`;
    await writeFile(path, html.replace(canonical, `${canonical}\n  <link rel="alternate" type="text/markdown" href="/${mdName(p)}">`));
  }
  let listings = [];
  try { listings = JSON.parse(await readFile(join(out, 'marketplace/listings.json'), 'utf8')); } catch {}
  listings.sort((a, b) => a.title.localeCompare(b.title, 'en', {sensitivity: 'base'}));
  const version = latestRelease?.tag_name?.replace(/^v/, '');
  const line = p => `- [${p.title.replace(/ · Dashledge$/, '')}](${SITE}/${mdName(p)}): ${p.description}`;
  const APP = 'https://github.com/dgruhin-hrizn/dashledge';
  const llms = `# Dashledge

> Dashledge is a free, open-source app (MIT license) for macOS, Windows and Linux that turns the CORSAIR XENEON EDGE, a 2560 × 720 touchscreen, or another USB-C touch monitor into a touch dashboard. It runs on Macs with Apple silicon (M1 or later) and on 64-bit Intel, AMD or Arm PCs with Windows or Linux${version ? `. The current version is ${version}` : ''}. Downloads: Mac ${SITE}/download/mac, Windows ${SITE}/download/windows, Linux AppImage ${SITE}/download/linux, Linux .deb ${SITE}/download/deb${since('0.41.0') ? `, Linux .rpm ${SITE}/download/rpm (dnf on Fedora and RHEL, zypper on openSUSE)` : ''}${since('0.42.1') ? `; for Arm PCs, Windows ${SITE}/download/windows-arm, Linux AppImage ${SITE}/download/linux-arm, .deb ${SITE}/download/deb-arm, .rpm ${SITE}/download/rpm-arm` : ''}

Key facts:

- Not made by or affiliated with CORSAIR. CORSAIR's iCUE has EDGE widgets on Windows only and doesn't support the XENEON EDGE on macOS; Dashledge is an open-source alternative on all three systems.
- Every system treats the EDGE as an extra display over USB-C (DisplayPort Alt Mode) or HDMI. On macOS, Dashledge maps the EDGE's touch panel to its own screen (macOS asks once for Input Monitoring). On Linux it takes the panel over the same way (the ${since('0.41.0') ? '.deb and .rpm install' : '.deb installs'} a udev rule; with the AppImage, Settings shows a one-line command). On Windows the panel stays the system touchscreen, and Set up touch runs Windows' Digitizer Calibration Tool if taps land on another screen.
- Setup guides: Mac ${SITE}/xeneon-edge-mac, Windows ${SITE}/xeneon-edge-windows, Linux ${SITE}/xeneon-edge-linux.
- The Windows installer isn't code-signed yet: SmartScreen shows "Windows protected your PC"; choose More info, then Run anyway.
- Built-in widgets: CPU, memory, disk and network (three looks: Family, Orbit, Console), world clocks, a focus timer, a scratchpad, stocks and Slack on every system. Mac only: Apple Music, Spotify, Apple Photos, Mail & Calendar, Mac Shortcuts, Reminders, GPU, Power & thermal, Parallels Desktop and AI Plan Monitor.
- Any widget or page can also be pinned to the desktop (Settings › Desktop): live and clickable, behind or above windows. On the Mac each Space can have its own set; on Windows and Linux there's one desktop (on Wayland, KDE Plasma, Sway and Hyprland need gtk-layer-shell). This works without a XENEON EDGE or any touchscreen.
- Plugins come from the Plugin Directory, in Settings › Widgets › Plugin Directory: homelab servers (Unraid, Proxmox, Emby, ComfyUI, oMLX, other machines' system stats through Dashledge Host Helper), weather, cameras, media and more. They run sandboxed, and their credentials stay encrypted on the computer, with the key in the macOS Keychain, Windows Credential Manager or the Linux Secret Service, added by the app, never seen by the plugin. A plugin that needs a Mac lists only macOS in its platforms.
- A live demo of the real app runs in the browser at ${SITE}/#live.

## Pages

Each page is also available as Markdown at the link below, or by requesting its URL with \`Accept: text/markdown\`.

${pages.filter(p => !p.source && !p.generated).map(line).join('\n')}

## Plugins in the Plugin Directory

Each plugin has its own page at ${SITE}/plugins/<name>, with its previews, what it shows, its settings and how to connect it; the links below are their Markdown copies.

${listings.map(l => `- [${l.title}](${SITE}/plugins/${l.slug}.md) (${l.firstParty ? 'by Dashledge' : 'by ' + (l.publisher || 'a third party')}, ${l.category || 'plugin'}${l.platforms?.length ? ', runs on ' + l.platforms.map(p => ({macos: 'macOS', windows: 'Windows', linux: 'Linux'})[p] || p).join(' and ') + ' only' : ''}): ${l.summary}`).join('\n')}

## Widgets that come with Dashledge

No install needed; add them in Settings › Widgets.

${bundled.map(b => `- ${b.page ? `[${b.title}](${SITE}${b.page}.md)` : b.title} (${b.category}${b.mac ? ', Mac only' : ''}): ${b.description}`).join('\n')}

## Build a plugin

- [Build plugins for Dashledge](${SITE}/docs.md): the walkthrough. Set up, your first plugin, choosing how a widget gets data, a worked example, connectors, real servers, artwork and live video, designing for the Edge, and publishing.
- [Plugin reference](${SITE}/docs/reference.md): every widget.json field, the view API (\`window.Dashledge\`), capabilities, connector commands and the connector API.
- [TypeScript declarations](${APP}/blob/v${appVersion}/widgets/example/dashledge.d.ts): every API a plugin can call.
- [Widget packages, in depth](${APP}/blob/main/docs/widget-packages.md): how packages load, talk to Dashledge, store per-placement state and are trusted.
- [Submitting to the Plugin Directory](https://github.com/dgruhin-hrizn/dashledge-plugins/blob/main/CONTRIBUTING.md): how a plugin gets reviewed and listed.

## Optional

- [Every page in one file](${SITE}/llms-full.txt)
- [Source code](${APP}) and [releases](${APP}/releases)
- [First-party plugin source](https://github.com/dgruhin-hrizn/dashledge-official-plugins)
`;
  await writeFile(join(out, 'llms.txt'), llms);
  await writeFile(join(out, 'llms-full.txt'), pages.map(p => p.doc).join('\n\n---\n\n'));
  console.log(`Agents: llms.txt, llms-full.txt and ${pages.length} Markdown pages`);
}

// 7. Google Tag Manager, on the public pages in PAGES only (never the demo frames under
// /app/ and /widget-view/, or demo.html). Production builds only, so Vercel previews and
// local builds don't send hits; set GTM=1 to include it in another build.
const GTM_ID = 'GTM-WWSFZJJF';
if (process.env.VERCEL_ENV === 'production' || process.env.GTM === '1') {
  const head = `<link rel="preconnect" href="https://www.googletagmanager.com">
  <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');</script>`;
  const body = `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${GTM_ID}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`;
  for (const {file: page} of PAGES) {
    const path = join(out, page);
    const html = await readFile(path, 'utf8');
    const viewport = html.match(/<meta name="viewport"[^>]*>\n/);
    const bodyTag = html.match(/<body[^>]*>\n?/);
    if (!viewport || !bodyTag) throw new Error(`GTM: no viewport meta or <body> in ${page}`);
    await writeFile(path, html.replace(viewport[0], `${viewport[0]}  ${head}\n`).replace(bodyTag[0], `${bodyTag[0]}  ${body}\n`));
  }
  console.log(`GTM: ${GTM_ID} on ${PAGES.length} pages`);
}

// 8. Images: every JPEG and PNG the pages show is served as WebP, with narrower copies for
// phones (srcset), and the pages, the Plugin Directory listings and the demo's covers point at them.
// Share cards (og:image, twitter:image), JSON-LD and the sitemap keep the originals, which
// every crawler reads. The menu previews are already the size the menu shows, and swap by src.
{
  const sharp = (await import('sharp')).default;
  const DIRS = ['desktop', 'guide', 'homelab', 'setup', 'system', 'menu', 'marketplace', 'marketplace-previews', 'edge/media/music'];
  const WIDTHS = [480, 720, 960, 1280, 1920];
  const files = [];
  for (const dir of DIRS) {
    const entries = await readdir(join(out, dir), {recursive: true}).catch(() => []);
    for (const f of entries) if (/\.(jpe?g|png)$/i.test(f)) files.push(`/${dir}/${f}`);
  }
  const images = new Map(); // original URL → {webp, srcset}
  const queue = [...files];
  await Promise.all(Array.from({length: 6}, async () => {
    for (let f; (f = queue.shift());) {
      const base = f.replace(/\.(jpe?g|png)$/i, ''), input = await readFile(join(out, f));
      const {width, height} = await sharp(input).metadata();
      // A content hash on every URL, so the images can be cached for a year (vercel.json).
      const v = '?v=' + createHash('sha1').update(input).digest('hex').slice(0, 8);
      // The demo's album covers show at most about 400 px wide.
      await (f.startsWith('/edge/media/music/') ? sharp(input).resize({width: 400, withoutEnlargement: true}) : sharp(input))
        .webp({quality: 80, effort: 5}).toFile(join(out, base + '.webp'));
      const set = [];
      if (!f.startsWith('/menu/') && !f.startsWith('/edge/')) for (const w of WIDTHS.filter(w => w < width * 0.9)) {
        await sharp(input).resize({width: w}).webp({quality: 80, effort: 5}).toFile(join(out, `${base}-${w}.webp`));
        set.push(`${base}-${w}.webp${v} ${w}w`);
      }
      images.set(f, {webp: base + '.webp' + (f.startsWith('/edge/') ? '' : v), width, height,
        srcset: set.length ? [...set, `${base}.webp${v} ${width}w`].join(', ') : ''});
    }
  }));
  // How wide an image shows: the Plugin Directory's Edge is the column's width, the rest fill the
  // page's text column (about 1300 px at most, nearly the full width on a phone).
  const sizesFor = url => url.startsWith('/marketplace') || url.startsWith('/plugins') ? '(min-width: 961px) 820px, 96vw' : '(min-width: 1440px) 1300px, 88vw';
  const swap = url => images.get(url)?.webp || url;
  const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  const rewrite = html => html
    .replace(/<img\b[^>]*>/g, tag => {
      const src = attr(tag, 'src'), image = images.get(src);
      if (!image) return tag;
      tag = tag.replace(` src="${src}"`, ` src="${image.webp}"`);
      // An image without both dimensions gets them from the file, so it reserves its space.
      if (!attr(tag, 'height')) tag = tag.replace(/\s(width)="[^"]*"/, '').replace(/^<img\b/, `<img width="${image.width}" height="${image.height}"`);
      if (image.srcset && !attr(tag, 'srcset')) tag = tag.replace(/\s*\/?>$/, ` srcset="${image.srcset}" sizes="${attr(tag, 'sizes') || sizesFor(src)}">`);
      return tag;
    })
    .replace(/\b(data-img|data-src)="([^"]+)"/g, (_, name, value) => `${name}="${swap(value)}"`);
  for (const {file} of PAGES) {
    const path = join(out, file);
    await writeFile(path, rewrite(await readFile(path, 'utf8')));
  }
  try {
    const file = join(out, 'marketplace/listings.json');
    const listings = JSON.parse(await readFile(file, 'utf8'));
    for (const l of listings) {
      l.srcsets = (l.previews || []).map(p => images.get(p)?.srcset || '');
      l.sizes = sizesFor('/plugins');
      l.previews = (l.previews || []).map(swap);
    }
    await writeFile(file, JSON.stringify(listings, null, 2));
  } catch {}
  let before = 0, after = 0;
  for (const [f, {webp}] of images) { before += (await stat(join(out, f))).size; after += (await stat(join(out, webp.split('?')[0]))).size; }
  console.log(`Images: ${images.size} as WebP (${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB), with narrower copies for phones`);
}

// 9. Speed: each page carries its CSS inline (minified), so nothing blocks its first paint. The
// fonts aren't preloaded: text paints at once in the fallback and swaps in, and a preload put the
// fonts in the way of the first paint (Lighthouse LCP 1.0 → 2.0–2.6 s on Vercel). The site's and
// the demo's scripts are minified.
{
  const {transform} = await import('esbuild');
  const fontsCss = await readFile(join(out, 'fonts/fonts.css'), 'utf8');
  const css = (await transform(fontsCss + '\n' + await readFile(join(out, 'site.css'), 'utf8'), {loader: 'css', minify: true})).code.trim();
  const links = /  <link rel="preload" href="\/fonts\/fonts.css" as="style">\n  <link rel="stylesheet" href="\/fonts\/fonts.css">\n  <link rel="stylesheet" href="\/site.css">\n/;
  for (const {file} of PAGES) {
    const path = join(out, file), html = await readFile(path, 'utf8');
    if (!links.test(html)) throw new Error(`Speed: ${file} doesn't link fonts.css and site.css as expected`);
    await writeFile(path, html.replace(links, () => `  <style>${css.replace(/<\/style/gi, '<\\/style')}</style>\n`));
  }
  let before = 0, after = 0, count = 0;
  for (const dir of ['', 'app', 'edge']) {
    const entries = dir ? await readdir(join(out, dir), {recursive: true}) : await readdir(out);
    for (const f of entries.filter(f => f.endsWith('.js'))) {
      const path = join(out, dir, f), code = await readFile(path, 'utf8');
      const min = (await transform(code, {loader: 'js', minify: true, target: 'es2022', legalComments: 'none'})).code;
      before += code.length; after += min.length; count++;
      await writeFile(path, min);
    }
  }
  console.log(`Speed: CSS inline on ${PAGES.length} pages, ${count} scripts minified (${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB)`);
}

// 10. IndexNow: on a production deploy, tell Bing, Yandex and the other IndexNow engines (which
// share submissions) about the pages whose content changed since the live site, so they recrawl
// them now instead of on their own schedule. ChatGPT's search reads Bing's index. The key is
// public by design; it only proves this host asked. A failure never fails the build.
if (process.env.VERCEL_ENV === 'production' || process.env.INDEXNOW === '1') {
  const SITE = 'https://dashledge.com', KEY = '31ccd9386e0bcaf499cf6f37894b7e7b';
  const content = html => (html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] || html)
    .replace(/\?v=[0-9a-f]+/g, '').replace(/\s+/g, ' ');
  // Eight at a time: with a page per plugin, one by one would hold up the deploy.
  const changed = [], queue = [...PAGES];
  await Promise.all(Array.from({length: 8}, async () => {
    for (let p; (p = queue.shift());) {
      const built = content(await readFile(join(out, p.file), 'utf8'));
      const live = await fetch(SITE + p.path, {signal: AbortSignal.timeout(8000)}).then(r => r.ok ? r.text() : '').catch(() => '');
      if (content(live) !== built) changed.push(SITE + p.path);
    }
  }));
  if (changed.length) {
    try {
      const res = await fetch('https://api.indexnow.org/indexnow', {method: 'POST', signal: AbortSignal.timeout(10000),
        headers: {'content-type': 'application/json; charset=utf-8'},
        body: JSON.stringify({host: 'dashledge.com', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: [...changed, SITE + '/llms.txt']})});
      console.log(`IndexNow: ${changed.length} changed page(s) submitted (HTTP ${res.status})`);
    } catch (e) { console.warn('IndexNow: not submitted:', e.message); }
  } else console.log('IndexNow: no page changed');
}
