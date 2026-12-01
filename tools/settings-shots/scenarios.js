// The Settings states the /setup tutorial shows. Each scenario names the tab to open
// (a settings-route.js route), the saved preferences (edge.general.v1) and the answers the
// Mac would give: display_info (the EDGE, its touch panel, the Dock lock) and mac_access.
// Everything is made up: no real hostnames, accounts or paths.

const EDGE = {id: 'edge', name: 'XENEON EDGE', width: 2560, height: 720};
const STUDIO = {id: 'studio', name: 'Studio Display', width: 5120, height: 2880};
const PORTABLE = {id: 'portable', name: 'Portable Touch 15', width: 1920, height: 1080};
const EDGE_PANEL = {vendor: 0x27c0, product: 0x0859, maker: 'CORSAIR', name: 'XENEON EDGE Touch'};
const PORTABLE_PANEL = {vendor: 0x222a, product: 0x0001, maker: '', name: 'Multi-Touch Panel'};

const dock = (state, extra = {}) => ({side: 'bottom', permission: 'Accessibility', autohide: false, status: {state, detail: ''}, ...extra});

// Where macOS places each display, for the map at the top of Display & touch: the EDGE under the
// left half of the main display, the portable monitor to its right.
const PLACED = {studio: {x: 0, y: 0, main: true}, edge: {x: 0, y: 2880}, portable: {x: 5120, y: 1800}};
const place = (list, at = {}) => list.map(d => ({...d, ...PLACED[d.id], ...at[d.id]}));

function display({enabled = true, connected = true, touch = 'on', displays = [STUDIO, EDGE], panels = [EDGE_PANEL], dockState = 'off', dockExtra, on = 'edge', at: moved} = {}) {
  const placed = place(displays, moved), at = placed.find(d => d.id === on);
  return {enabled, connected, size: connected ? '2560 × 720' : '', displays: placed, edgeAt: enabled && at ? [at.x, at.y] : null, touchscreens: panels,
    touch: {state: touch, detail: ''}, dockLock: dock(dockState, dockExtra), width: 2560, height: 720, scale: 1};
}
const access = (overrides = {}) => ({inputMonitoring: 'allowed', dockControl: 'notAsked', photos: 'notAsked', calendars: 'allowed',
  reminders: 'allowed', automation: {mail: 'allowed', music: 'notAsked', spotify: 'allowed'}, ...overrides});

// The Dock lock's dead end: a 1440p main display whose whole bottom edge the EDGE covers.
const COVERED = {displays: [{...STUDIO, name: '27-inch Display', width: 2560, height: 1440}, EDGE], at: {edge: {x: 0, y: 1440}}};

export const scenarios = {
  // This Mac › Display & touch, step by step.
  'display-off': {route: {tab: 'Display'}, general: {}, display: display({enabled: false}), access: access({inputMonitoring: 'notAsked'})},
  'display-permission': {route: {tab: 'Display'}, general: {}, display: display({touch: 'needsPermission'}), access: access({inputMonitoring: 'denied'})},
  'display-on': {route: {tab: 'Display'}, general: {}, display: display(), access: access()},
  'display-other-monitor': {route: {tab: 'Display'}, general: {display: 'portable', touchVendor: PORTABLE_PANEL.vendor, touchProduct: PORTABLE_PANEL.product},
    display: {...display({displays: [STUDIO, EDGE, PORTABLE], panels: [EDGE_PANEL, PORTABLE_PANEL], on: 'portable'}), size: '1920 × 1080'}, access: access()},
  'dock-active': {route: {tab: 'Display'}, general: {dockLock: true}, display: display({dockState: 'active'}), access: access({dockControl: 'allowed'})},
  'dock-arrangement': {route: {tab: 'Display'}, general: {dockLock: true}, display: display({dockState: 'noExposedEdge', ...COVERED}), access: access({dockControl: 'allowed'})},
  'dock-permission': {route: {tab: 'Display'}, general: {dockLock: true}, display: display({dockState: 'needsPermission'}), access: access({dockControl: 'notAsked'})},
  // The rest of Settings.
  'overview': {route: {tab: 'Overview'}, general: {}, display: display(), access: access()},
  'edge': {route: {tab: 'Layouts'}, general: {}, display: display(), access: access()},
  'edge-system': {route: {slot: 's-cpu'}, general: {}, display: display(), access: access()},
  'widgets': {route: {tab: 'Widget Studio'}, general: {}, display: display(), access: access()},
  'connections': {route: {tab: 'Connections'}, general: {}, display: display(), access: access()},
  'appearance': {route: {tab: 'Appearance'}, general: {}, display: display(), access: access()},
  // Settings › Desktop: widgets pinned to three Desktops on the main display, one on Every Space.
  'desktop': {route: {tab: 'Desktop'}, general: {}, access: access(), pins: desktopPins(),
    display: {...display(), displays: [{...STUDIO, x: 0, y: 0}, {...EDGE, x: 0, y: 2880}], edgeAt: [0, 2880]}},
};

function desktopPins() {
  const D = ['d-one', 'd-two', 'd-three'];
  const at = (x, y, w, h) => ({x, y, w, h, display: 'studio'});
  const pin = (id, page, slot, spaces, frames, layer = 'behind') => ({id, page, slot, spaces, layer, size: [frames[Object.keys(frames)[0]].w, frames[Object.keys(frames)[0]].h], frames});
  return {
    spaces: {spaces: D.map((key, i) => ({key, display: 'studio', index: i + 1, current: i === 0})), active: D[0]},
    pins: [
      pin('p1', 'system', 's-cpu', {only: [D[0]]}, {[D[0]]: at(130, 170, 630, 880)}),
      pin('p2', 'system', 's-gpu', {only: [D[0]]}, {[D[0]]: at(810, 170, 630, 880)}),
      pin('p3', 'weather', 's-wx', {only: [D[0], D[1]]}, {[D[0]]: at(3010, 660, 1980, 557), [D[1]]: at(130, 2100, 1980, 557)}),
      pin('p4', 'desk', 'desk-gd', {only: [D[0]]}, {[D[0]]: at(3200, 1310, 1790, 755)}, 'above'),
      pin('p5', 'unraid', 'lab-s-unraid', {only: [D[1]]}, {[D[1]]: at(130, 170, 2430, 683)}),
      pin('p6', 'proxmox', 'lab-s-proxmox', {only: [D[1]]}, {[D[1]]: at(130, 900, 2430, 683)}),
      pin('p7', 'emby', 'media-s-emby', {only: [D[2]]}, {[D[2]]: at(2560, 170, 2430, 683)}),
      pin('p8', 'today', 'desk-clock', 'every', {every: at(3970, 170, 1020, 430)}),
    ],
  };
}
