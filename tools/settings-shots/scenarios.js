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

function display({enabled = true, connected = true, touch = 'on', displays = [STUDIO, EDGE], panels = [EDGE_PANEL], dockState = 'off', dockExtra} = {}) {
  return {enabled, connected, size: connected ? '2560 × 720' : '', displays, touchscreens: panels,
    touch: {state: touch, detail: ''}, dockLock: dock(dockState, dockExtra), width: 2560, height: 720, scale: 1};
}
const access = (overrides = {}) => ({inputMonitoring: 'allowed', dockControl: 'notAsked', photos: 'notAsked', calendars: 'allowed',
  reminders: 'allowed', automation: {mail: 'allowed', music: 'notAsked', spotify: 'allowed'}, ...overrides});

export const scenarios = {
  // This Mac › Display & touch, step by step.
  'display-off': {route: {tab: 'Display'}, general: {}, display: display({enabled: false}), access: access({inputMonitoring: 'notAsked'})},
  'display-permission': {route: {tab: 'Display'}, general: {}, display: display({touch: 'needsPermission'}), access: access({inputMonitoring: 'denied'})},
  'display-on': {route: {tab: 'Display'}, general: {}, display: display(), access: access()},
  'display-other-monitor': {route: {tab: 'Display'}, general: {display: 'portable', touchVendor: PORTABLE_PANEL.vendor, touchProduct: PORTABLE_PANEL.product},
    display: {...display({displays: [STUDIO, EDGE, PORTABLE], panels: [EDGE_PANEL, PORTABLE_PANEL]}), size: '1920 × 1080'}, access: access()},
  'dock-active': {route: {tab: 'Display'}, general: {dockLock: true}, display: display({dockState: 'active'}), access: access({dockControl: 'allowed'})},
  'dock-arrangement': {route: {tab: 'Display'}, general: {dockLock: true}, display: display({dockState: 'noExposedEdge'}), access: access({dockControl: 'allowed'})},
  'dock-permission': {route: {tab: 'Display'}, general: {dockLock: true}, display: display({dockState: 'needsPermission'}), access: access({dockControl: 'notAsked'})},
  // The rest of Settings.
  'overview': {route: {tab: 'Overview'}, general: {}, display: display(), access: access()},
  'edge': {route: {tab: 'Layouts'}, general: {}, display: display(), access: access()},
  'edge-system': {route: {slot: 's-cpu'}, general: {}, display: display(), access: access()},
  'widgets': {route: {tab: 'Widget Studio'}, general: {}, display: display(), access: access()},
  'connections': {route: {tab: 'Connections'}, general: {}, display: display(), access: access()},
  'appearance': {route: {tab: 'Appearance'}, general: {}, display: display(), access: access()},
};
