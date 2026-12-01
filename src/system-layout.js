// The system widget preview's choices, and the one-page layout they make. Shared by the
// /mac-system-monitor page and demo.html?system=… (which tools/system-shots.mjs photographs).
// Field names are the app's own: a slot's `systemStyle` (ui/system-data.js → systemStyles) and
// `refresh` (refreshRates), and the page presets in ui/model.js.
import {base} from '/edge/layout.js';

export const LOOKS = [['family', 'Family'], ['orbit', 'Orbit'], ['console', 'Console'], ['mix', 'Mixed']];
export const KINDS = [['cpu', 'CPU'], ['gpu', 'GPU'], ['memory', 'Memory'], ['disk', 'Disk'], ['network', 'Network']];
// Preset, label, and its columns (each column's number of rows), as in ui/model.js.
export const LAYOUTS = [
  ['One', 'Full screen', [1]], ['Two', 'Halves', [1, 1]], ['Three', 'Thirds', [1, 1, 1]], ['Four', 'Quarters', [1, 1, 1, 1]],
  ['Five', 'Fifths', [1, 1, 1, 1, 1]], ['Featured', 'Featured', [1, 2]], ['Six', 'Grid of six', [2, 2, 2]],
];
export const RATES = [[1, 'Live'], [2, '2 s'], [5, '5 s'], [10, '10 s'], [30, '30 s']];
export const DEFAULT = {look: 'family', preset: 'Five', lead: 'cpu', refresh: 5};

const has = (list, v) => list.some(([id]) => id === v);
// A state from loose input (URL parameters), falling back to the defaults.
export function normalize(raw = {}) {
  const refresh = Number(raw.refresh);
  return {
    look: has(LOOKS, raw.look) ? raw.look : DEFAULT.look,
    preset: has(LAYOUTS, raw.preset) ? raw.preset : DEFAULT.preset,
    lead: has(KINDS, raw.lead) ? raw.lead : DEFAULT.lead,
    refresh: has(RATES, refresh) ? refresh : DEFAULT.refresh,
  };
}
export const sectionCount = preset => LAYOUTS.find(([id]) => id === preset)[2].reduce((a, b) => a + b, 0);
// Each section's size on the EDGE, in its 2560 × 720 pixels: [[width, height], …] in slot order.
// Featured gives its first column two thirds of the width, as ui/model.js regions() does.
export function sectionSizes(preset) {
  const cols = LAYOUTS.find(([id]) => id === preset)[2], units = preset === 'Featured' ? 3 : cols.length;
  return cols.flatMap((rows, i) => {
    const share = (preset === 'Featured' && i === 0 ? 2 : 1) / units;
    return Array.from({length: rows}, () => [Math.round(2560 * share), Math.round(720 / rows)]);
  });
}
// The widgets in each section: the lead first, then the others in order, round again if needed.
export function kindsFor(state) {
  const order = KINDS.map(([id]) => id), start = order.indexOf(state.lead);
  return Array.from({length: sectionCount(state.preset)}, (_, i) => order[(start + i) % order.length]);
}
const looks = ['family', 'orbit', 'console'];
export function layoutFor(state) {
  const slots = kindsFor(state).map((kind, i) => ({id: 'sx-' + i, kind, source: '', volume: '',
    systemStyle: state.look === 'mix' ? looks[i % 3] : state.look, refresh: state.refresh}));
  return {...base, pages: [{id: 'system-preview', name: 'System', preset: state.preset, slots, order: 1}]};
}
