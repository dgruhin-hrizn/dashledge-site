// Reads the Dashledge Plugin Directory (dgruhin-hrizn/dashledge-plugins) for the website: the newest
// listed version of each plugin, its summary and screenshots, and, from the released package
// itself, the title, category and icon. Writes .media-cache/marketplace/ (gitignored):
//   listings.json   [{id, title, version, publisher, firstParty, category, platforms, summary, icon, screenshots,
//                    setup, readme, license}]
//   schema          the format above (SCHEMA); build.mjs refetches when it differs
//   <id>.<ext>      icons and screenshots
// usage: node tools/fetch-marketplace.mjs
import {mkdir, writeFile, rm, mkdtemp, readFile, readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../.media-cache/marketplace');
const REGISTRY = 'dgruhin-hrizn/dashledge-plugins';
// Examples and templates stay out of the showcase.
const SKIP = new Set(['plugin.dashledge.weather-example']);
// Bump when listings.json gains or changes a field, so an older cache is fetched again.
const SCHEMA = '2';

// The connection form's own text (sources.setup, and each sources.types entry's): what the plugin
// shows, the steps to find an address and key, and the help link. Never the hosts, routes, auth or
// grants. Only strings are kept, and the link only when it's https.
const text = v => typeof v === 'string' ? v.trim() : '';
function setupOf(s) {
  if (!s || typeof s !== 'object') return null;
  const link = s.link && /^https:\/\//.test(s.link.url || '') ? {label: text(s.link.label), url: s.link.url} : null;
  const out = {intro: text(s.intro), steps: (Array.isArray(s.steps) ? s.steps : []).map(text).filter(Boolean), link};
  return out.intro || out.steps.length || link ? out : null;
}
function connectionOf(sources) {
  if (!sources) return null;
  const types = (Array.isArray(sources.types) ? sources.types : []).map(t => ({label: text(t.label), setup: setupOf(t.setup)})).filter(t => t.label);
  return {setup: setupOf(sources.setup), types, several: (sources.max || 1) > 1};
}

const headers = {'user-agent': 'dashledge.com build', accept: 'application/vnd.github+json',
  ...(process.env.GITHUB_TOKEN ? {authorization: `Bearer ${process.env.GITHUB_TOKEN}`} : {})};
async function json(url) {
  const res = await fetch(url, {headers});
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}
async function bytes(url) {
  const res = await fetch(url, {headers: {'user-agent': headers['user-agent']}});
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
const raw = path => `https://raw.githubusercontent.com/${REGISTRY}/HEAD/${path}`;
const semver = v => v.split('.').map(Number);
const newer = (a, b) => { const x = semver(a), y = semver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

const tree = await json(`https://api.github.com/repos/${REGISTRY}/git/trees/HEAD?recursive=1`);
const revoked = new Set((await json(raw('revoked.json')).catch(() => [])).map?.(r => `${r.id}@${r.version}`) || []);
const latest = new Map();
for (const {path} of tree.tree) {
  const m = /^listings\/([^/]+)\/(\d+\.\d+\.\d+)\.json$/.exec(path);
  if (!m || SKIP.has(m[1]) || revoked.has(`${m[1]}@${m[2]}`)) continue;
  if (!latest.has(m[1]) || newer(m[2], latest.get(m[1]))) latest.set(m[1], m[2]);
}

await rm(out, {recursive: true, force: true});
await mkdir(out, {recursive: true});
const listings = [];
for (const [id, version] of [...latest].sort()) {
  try {
    const listing = await json(raw(`listings/${id}/${version}.json`));
    const {repo, tag, asset} = listing.source;
    // The released package: widget.json for the title, category and icon.
    const dir = await mkdtemp(join(tmpdir(), 'dashledge-listing-'));
    await writeFile(join(dir, asset), await bytes(`https://github.com/${repo}/releases/download/${tag}/${asset}`));
    execFileSync('unzip', ['-q', '-o', join(dir, asset), '-d', join(dir, 'pkg')]);
    const pkgRoot = join(dir, 'pkg');
    const top = await readdir(pkgRoot);
    const root = top.includes('widget.json') ? pkgRoot : join(pkgRoot, top[0]);
    const manifest = JSON.parse(await readFile(join(root, 'widget.json'), 'utf8'));
    // The README, as the package ships it; build.mjs keeps only its allowlisted sections.
    const readme = await readFile(join(root, 'README.md'), 'utf8').catch(() => '');
    let icon = null;
    if (manifest.icon) {
      const ext = manifest.icon.split('.').pop();
      icon = `${id}.${ext}`;
      await writeFile(join(out, icon), await readFile(join(root, manifest.icon)));
    }
    const screenshots = [];
    for (const shot of listing.screenshots || []) {
      const name = `${id}.${shot}`;
      await writeFile(join(out, name), await bytes(raw(`listings/${id}/${shot}`)));
      screenshots.push(name);
    }
    await rm(dir, {recursive: true, force: true});
    listings.push({id, title: manifest.title, version, publisher: listing.publisher,
      firstParty: id.startsWith('plugin.dashledge.'), category: manifest.category || '',
      // Only what the manifest declares: no platforms means every system Dashledge runs on.
      platforms: Array.isArray(manifest.platforms) && manifest.platforms.length ? manifest.platforms : null,
      summary: listing.summary || manifest.description || '', notes: listing.notes || '',
      description: manifest.description || '', minAppVersion: manifest.minAppVersion || '', icon, screenshots,
      connection: connectionOf(manifest.sources), readme, license: text(manifest.license),
      homepage: manifest.homepage || `https://github.com/${repo}`});
    console.log(`  ${id} ${version}`);
  } catch (error) {
    console.warn(`  skipped ${id}: ${error.message}`);
  }
}
await writeFile(join(out, 'listings.json'), JSON.stringify(listings, null, 2));
await writeFile(join(out, 'schema'), SCHEMA);
console.log(`Plugin Directory: ${listings.length} listings`);
