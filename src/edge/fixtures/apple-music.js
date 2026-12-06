// The built-in Apple Music widget (ui/apple-music*.js), answered like src-tauri/apple_music.m: the
// `state` reply plays through a playlist from ../music-catalog.js in real time, and the transport
// actions change what the next poll returns. No page uses it yet; tools/widget-shots.mjs shows it
// with demo.html?kind=applemusic. Covers come from the build's git-ignored cache, like Spotify's.
import catalog from '../music-catalog.js';

const cover = file => new URL(`../media/music/${file.replace(/\.(jpe?g|png)$/i, '.webp')}`, import.meta.url).href;
// A playlist of a few songs from each album in the catalog.
const tracks = catalog.albums.filter(e => e.resolved).flatMap(({resolved: a}) =>
  Object.values(a.tracks).sort((x, y) => x.number - y.number).slice(0, 2)
    .map(t => ({uri: String(t.id), title: t.name, artist: a.artist, album: a.album, cover: a.cover, duration: t.durationMs / 1000, number: t.number})));
const PLAYLIST = 'Heavy Rotation';

let index = 0, offset = 41, startedAt = Date.now(), playing = true, shuffle = false, repeat = 'off', favorite = true;
const position = () => playing ? offset + (Date.now() - startedAt) / 1000 : offset;
function roll() {
  while (position() >= tracks[index].duration) {
    offset = position() - tracks[index].duration; startedAt = Date.now();
    index = (index + 1) % tracks.length;
  }
}
function state(known) {
  roll();
  const t = tracks[index];
  const key = `${t.uri}/${index}/${shuffle}/${repeat}`;
  const d = {running: true, playing, position: position(), key, favorite, repeat, shuffle};
  if (key === known) return d;
  return {...d, uri: t.uri, title: t.title, artist: t.artist, album: t.album, duration: t.duration, artwork: cover(t.cover),
    playlist: PLAYLIST, albumOrder: false, disc: 1, number: t.number, trackCount: tracks.length, discCount: 1,
    albumArtist: t.artist, up: shuffle || repeat === 'track' ? [] : tracks.slice(index + 1, index + 8).map(({uri, title, artist}) => ({uri, title, artist}))};
}

export const handlers = {
  apple_music: ({action, value, known}) => {
    switch (action) {
      case 'state': return state(known);
      case 'play': offset = position(); startedAt = Date.now(); playing = true; return null;
      case 'pause': offset = position(); playing = false; return null;
      case 'playpause': offset = position(); startedAt = Date.now(); playing = !playing; return null;
      case 'next': index = (index + 1) % tracks.length; offset = 0; startedAt = Date.now(); return null;
      case 'previous': index = position() > 3 ? index : (index + tracks.length - 1) % tracks.length; offset = 0; startedAt = Date.now(); return null;
      case 'seek': offset = Number(value) || 0; startedAt = Date.now(); return null;
      case 'favorite': favorite = value === 'true'; return null;
      case 'shuffle': shuffle = value === 'true'; return null;
      case 'repeat': repeat = value; return null;
      // Artist photos and catalog lookups go to Apple's catalog in the app; the demo has none.
      default: throw new Error('Not available in the web demo');
    }
  },
};
