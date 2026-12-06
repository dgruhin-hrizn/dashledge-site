// Crops the masthead menu's preview images (src/menu/*.jpg) from the site's own screenshots, at
// twice the size the menu shows them. Re-run after those screenshots change.
// usage: node tools/menu-images.mjs
import {mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..'), src = join(site, 'src');
// [name, source, gravity]. Every source but the desktop scene is an Edge-shaped (32:9) shot, so the
// preview shows the display as it is.
export const MENU_IMAGES = [
  ['try', 'guide/edge-weather.jpg'],
  ['widgets', 'system/orbit-five.jpg'],
  ['system', 'system/family-five.jpg'],
  ['homelab', 'homelab/unraid.jpg'],
  // A 16:10 desktop scene: the 32:9 band across its top row of pins.
  ['desktop', 'desktop/work.jpg', 'north'],
  ['setup', 'guide/edge-system.jpg'],
  ['edge', 'system/console-five.jpg'],
  ['windows', 'marketplace-previews/plugin.dashledge.radarr/1-queue-and-coming-up.jpg'],
  ['linux', 'marketplace-previews/plugin.dashledge.snmp/2-server-and-ups.jpg'],
  ['touch', 'marketplace-previews/plugin.dashledge.sonarr/1-queue-and-coming-up.jpg'],
  ['monitors', 'homelab/proxmox.jpg'],
  ['compare', 'homelab/comfy.jpg'],
  ['marketplace', 'marketplace-previews/plugin.dashledge.frigate/1-live-cameras.jpg'],
  ['build', 'marketplace-previews/plugin.dashledge.crowdsec/1-threat-map.jpg'],
  ['plugins', 'marketplace-previews/plugin.dashledge.download-clients/1-three-clients-live.jpg'],
];

await mkdir(join(src, 'menu'), {recursive: true});
for (const [name, from, gravity = 'center'] of MENU_IMAGES) {
  execFileSync('magick', [join(src, from), '-resize', '1400x394^', '-gravity', gravity, '-extent', '1400x394',
    '-strip', '-quality', '70', '-interlace', 'Plane', join(src, 'menu', name + '.jpg')]);
  console.log('wrote src/menu/' + name + '.jpg');
}
