// The Plugin Directory on dashledge.com: listings as the registry had them when the site was built
// (tools/fetch-marketplace.mjs), with each plugin's previews: 2560 x 720 shots of its real view.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// The home page's showcase: a few plugins across the categories, the rest live in the
// Plugin Directory. Sports and home security for almost anyone first, then the home, media and
// server tools. The Plugin Directory page itself lists everything A to Z.
const SHOWCASE = ['plugin.dashledge.scorebug', 'plugin.dashledge.frigate', 'plugin.dashledge.home-assistant',
  'plugin.dashledge.audiobookshelf', 'plugin.dashledge.sonarr', 'plugin.dashledge.crowdsec'];

export const byName = (a, b) => a.localeCompare(b, 'en', {sensitivity: 'base'});

// Every listing, A to Z by name.
export async function listings() {
  const res = await fetch('/marketplace/listings.json');
  if (!res.ok) throw new Error('No listings');
  return (await res.json()).sort((a, b) => byName(a.title, b.title));
}

// The showcased listings in their order; a showcased plugin missing from the registry is skipped.
export const showcase = all => SHOWCASE.map(id => all.find(l => l.id === id)).filter(Boolean);

// A link to the Plugin Directory showing one category.
export const categoryUrl = c => '/plugins?category=' + encodeURIComponent(c);

// How a publisher reads on the page; links keep the real GitHub login.
export const byline = l => l.firstParty ? 'by Dashledge' : 'by ' + l.publisher.replace(/-hrizn$/, '');
// Each plugin's own page (build.mjs step 6c); an older listing without a slug lands on its card.
export const detailsUrl = l => l.slug ? '/plugins/' + l.slug : '/plugins#' + encodeURIComponent(l.id);

export function icon(l, size = 56) {
  const box = document.createElement('span');
  box.className = 'l-ico';
  box.style.setProperty('--size', size + 'px');
  if (l.icon) {
    const img = document.createElement('img');
    img.src = '/marketplace/' + l.icon; img.alt = '';
    box.append(img);
  }
  return box;
}

// The systems a plugin runs on, only when its manifest names them; none named means all three.
const OS_NAMES = {macos: 'Mac', windows: 'Windows', linux: 'Linux'};
export const platformsOf = l => l.platforms?.length ? l.platforms.map(p => OS_NAMES[p] || p) : null;
export const platformLabel = l => { const n = platformsOf(l); return n ? n.join(' and ') + ' only' : ''; };
export function platformBadge(l) {
  const text = platformLabel(l);
  if (!text) return null;
  const b = document.createElement('span');
  b.className = 'badge os';
  b.textContent = text;
  return b;
}

export function badge(l) {
  const b = document.createElement('span');
  b.className = 'badge' + (l.firstParty ? ' first' : '');
  b.textContent = byline(l);
  return b;
}

// A preview on a small Edge: the listing's shots crossfade one after another. With none yet,
// the plugin's icon and name sit on the glass. Returns {show(listing), stop()}.
export function previewer(glass, {interval = 3600, onShot = null} = {}) {
  let timer = 0, shots = [], n = 0;
  function stop() { clearInterval(timer); timer = 0; }
  function go(i) {
    if (!shots.length) return;
    shots[n].classList.remove('on');
    n = (i + shots.length) % shots.length;
    shots[n].classList.add('on');
    onShot?.(n, shots.length);
  }
  function show(l) {
    stop();
    glass.replaceChildren();
    shots = (l.previews || []).map((src, i) => {
      const img = document.createElement('img');
      img.src = src; img.alt = `${l.title} on the Edge`; img.decoding = 'async'; img.loading = 'lazy';
      // The build's narrower copies, so a phone doesn't download the full 2560-wide shot.
      if (l.srcsets?.[i]) { img.srcset = l.srcsets[i]; img.sizes = l.sizes; }
      if (i === 0) img.className = 'on';
      glass.append(img);
      return img;
    });
    n = 0;
    if (!shots.length) {
      const empty = document.createElement('div');
      empty.className = 'glass-empty';
      empty.append(icon(l, 96));
      const name = document.createElement('b'); name.textContent = l.title;
      empty.append(name);
      glass.append(empty);
    }
    onShot?.(0, shots.length);
    if (shots.length > 1 && !reduced) timer = setInterval(() => go(n + 1), interval);
  }
  return {show, stop, go: i => { stop(); go(i); }};
}
