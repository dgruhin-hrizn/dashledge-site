# dashledge.com

The website for [Dashledge](https://github.com/dgruhin-hrizn/dashledge), the touch dashboard for the CORSAIR XENEON EDGE on Mac.

The live Edge on the homepage is the real app. The build downloads Dashledge's dashboard (`ui/`) and bundled widget views (`widgets/packages/`) from the app repository and serves them with a demo host (`src/edge/host.js`) that answers the app's commands with made-up data. When the app changes, the site picks the change up on its next build.

## Build

Needs Node 22 or later. Run `npm ci` once: the build uses `sharp` to serve every image as WebP, with narrower copies for phones.

```sh
npm run build                       # the app's latest release, the same version /download serves
node build.mjs --app-ref main       # any branch, tag or commit of the app
node build.mjs --app ../edge-workbench   # a local checkout of the app
npm run serve                       # http://localhost:8817 (static; /api/* only runs on Vercel)
```

You can also set `DASHLEDGE_APP` or `DASHLEDGE_APP_REF` instead of the flags. Set `GITHUB_TOKEN` to lift GitHub's anonymous API rate limit.

## Third-party artwork

Album covers (iTunes), TV posters (TheTVDB) and Plugin Directory screenshots are downloaded into `.media-cache/` by `tools/fetch-*.mjs` and never committed. The build fetches them when the cache is empty. Only resolving new TV titles needs `TVDB_API_KEY`, which goes in `.env.local`.

## Layout

| Path | What it is |
|---|---|
| `src/` | The pages, styles and scripts, copied into `dist/` |
| `src/edge/` | The demo host, its layout and per-widget fixtures |
| `api/` | Vercel Functions: `/download` (newest macOS ZIP) and `/api/release` |
| `/llms.txt`, `/*.md` (built) | Not in `src/`: the build writes `/llms.txt`, `/llms-full.txt` and a Markdown copy of every page for AI agents, served to `Accept: text/markdown` |
| `tools/` | Artwork fetchers, share-card renderer (`npm run og`), screenshot helpers and `subset-fonts.py`, which narrows the variable fonts to the weights and sizes the site uses |
| `build.mjs` | The build |

## Deploy

Vercel builds the site from this repository (`vercel.json`): pull requests get preview deployments and `main` goes to dashledge.com. Because the site builds from the app's latest release, rebuild it after publishing a new Dashledge release.
