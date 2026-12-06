---
kind: spotify
summary: Spotify on the XENEON EDGE: album art on a spinning record, touch playback controls, what plays next, search, playlists and a full-screen visualizer.
needs: A Mac with the Spotify app
trademark: Spotify is a trademark of Spotify AB.
images: /widgets/spotify.jpg = Now playing with Up next
---
A now-playing deck for the Spotify app on your Mac. It controls playback out of the box; connect your Spotify account and it adds what plays next, search, playlists and your devices.

## What it shows

- **Now playing:** the album art on a vinyl record, a CD or on its own, with the background tinted from the cover. The track, a tappable artist, the album and the playlist it's playing from.
- **Controls:** a seek bar, shuffle, previous, play or pause, next and repeat.
- **Up next,** as a column beside the art on a wide placement.
- **With your account connected:** search for songs to play now or add to the queue, your playlists and recently played, an artist's releases, saving songs, and choosing a Spotify Connect device with its volume.
- **A visualizer:** a spectrum in the playback bar, or nine full-screen modes such as Spectrum, Oscilloscope and Starfield.
- **Any size.** Small placements set the art beside the title and keep the controls.

## Settings

- **Disc behind the cover:** vinyl record, compact disc or none.
- **Playback bar spectrum:** off by default. It needs macOS 14.2 or later and System Audio Recording access.

These apply to every Spotify placement.

## Connect Spotify

1. Open the Spotify app on this Mac and allow Dashledge to control it when macOS asks. That's all playback needs.
2. For the queue, search and playlists, create an app in the Spotify Developer Dashboard with the redirect URI `http://127.0.0.1:4848/callback`, then paste its Client ID into **Connect Spotify** and sign in.

Dashledge keeps the sign-in encrypted on your computer.
