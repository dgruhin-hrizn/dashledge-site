// Crops the masthead menu's preview images (src/menu/*.jpg) from the site's own screenshots, at
// twice the size the menu shows them. Re-run after those screenshots change.
// usage: node tools/menu-images.mjs
import {mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..'), src = join(site, 'src');
// [name, source, the part to keep when cropping to 16:9]
export const MENU_IMAGES = [
  ['try', 'guide/edge-weather.jpg', 'west'],
  ['widgets', 'system/orbit-five.jpg', 'west'],
  ['system', 'system/family-five.jpg', 'west'],
  ['homelab', 'homelab/unraid.jpg', 'west'],
  ['setup', 'setup/overview.jpg', 'north'],
  ['edge', 'guide/edge-system.jpg', 'west'],
  ['touch', 'setup/display-on.jpg', 'north'],
  ['monitors', 'setup/display-other-monitor.jpg', 'north'],
  ['compare', 'setup/widgets.jpg', 'north'],
  ['marketplace', 'marketplace-previews/plugin.dashledge.frigate/1-live-cameras.jpg', 'west'],
  ['build', 'marketplace-previews/plugin.dashledge.crowdsec/1-threat-map.jpg', 'center'],
  ['plugins', 'marketplace-previews/plugin.dashledge.download-clients/1-three-clients-live.jpg', 'west'],
];

await mkdir(join(src, 'menu'), {recursive: true});
for (const [name, from, gravity] of MENU_IMAGES) {
  execFileSync('magick', [join(src, from), '-resize', '1040x585^', '-gravity', gravity, '-extent', '1040x585',
    '-strip', '-quality', '80', '-interlace', 'Plane', join(src, 'menu', name + '.jpg')]);
  console.log('wrote src/menu/' + name + '.jpg');
}
