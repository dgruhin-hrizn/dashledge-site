// The built-in Apple Photos widget (ui/photos.js, photo-deck.js), answered like src-tauri/photos.m:
// `catalog` says access is allowed, `select` returns the demo's pictures and `image` serves one.
// The pictures are drawn by tools/demo-photos.mjs, so no one's real photographs are shown. No page
// uses it yet; tools/widget-shots.mjs shows it with demo.html?kind=photos.
const art = name => new URL(`../art/photos/${name}.jpg`, import.meta.url).href;
const DAY = 86400;
const now = Date.now() / 1000;
const photos = [
  ['alpine-dawn', 1600, 1067, 12, true], ['desert-noon', 1600, 1067, 40], ['coast-dusk', 1600, 900, 95, true],
  ['forest-mist', 1067, 1600, 160], ['night-lake', 1600, 1067, 230, true], ['autumn-valley', 1600, 1067, 300],
  ['glacier-blue', 1600, 1067, 410], ['panorama-ridge', 3200, 1000, 520, false, true],
].map(([name, w, h, days, fav = false, pano = false]) => ({id: 'demo-photo/' + name, w, h, date: now - days * DAY, fav, pano}));
const favorites = new Set(photos.filter(p => p.fav).map(p => p.id));

export const handlers = {
  photos_read: ({request = {}}) => {
    if (request.action === 'catalog') return {access: 'allowed', albums: [], sharedSupported: false};
    if (request.action === 'select') {
      const pick = request.source === 'favorites' ? photos.filter(p => favorites.has(p.id)) : photos;
      return {assets: pick.map(p => ({...p, fav: favorites.has(p.id)}))};
    }
    if (request.action === 'image') {
      const p = photos.find(x => x.id === request.id);
      if (!p) throw new Error('Photo unavailable.');
      return {image: art(p.id.slice('demo-photo/'.length)), focus: request.focus ? {x: 0.5, y: 0.45} : null};
    }
    throw new Error('Not available in the web demo');
  },
  photos_set_favorite: ({id, favorite}) => { if (favorite) favorites.add(id); else favorites.delete(id); return {favorite: !!favorite}; },
};
