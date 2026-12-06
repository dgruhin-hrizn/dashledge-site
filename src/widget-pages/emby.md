---
kind: emby
summary: Who's watching on your Emby server, on the XENEON EDGE: now-playing posters with direct play or transcode, bandwidth, recently added and the week's most watched.
needs: An Emby server
images: /widgets/emby.jpg = Three streams, bandwidth and recently added
---
Your Emby server at a glance: what's playing and for whom, how each stream reaches its screen, and what's new in the library.

## What it shows

- **Now playing:** a card for each stream with its poster, title and episode, who's watching, playing or paused, progress, and whether it's direct play, remux or transcode, with the bitrate.
- **Tap a stream** for the device, the video and audio tracks, ratings, genres and plot.
- **The server:** total bandwidth with a five-minute chart, running tasks or the last event, the server version, library counts and recently connected users.
- **Recently added,** as a scrolling strip of posters.
- **Most watched in the last seven days,** from the server's playback history when it keeps one.
- **Update notices,** with the release notes.
- **Any size.** One to three stream cards depending on the space, scrolling when more people are watching. With nothing playing, the screen says so.

## Connect Emby

1. In Emby's dashboard, open **Advanced › API Keys**, create a key and name it Dashledge.
2. In Dashledge, add a connection with your server's address, such as `http://media.local:8096/emby/`, and paste the key.
3. Choose **Test**.

Dashledge keeps the key encrypted on your computer and adds it to Emby's requests itself.
