// /mac-system-monitor: one live Edge running the app's real CPU, GPU, Memory, Disk and Network
// tiles on demo readings, with the choices a placement has in Dashledge: its look, the page
// layout (which sets each section's size) and how often it redraws.
import {seedLayout} from '/edge/host.js';
import {LOOKS, KINDS, LAYOUTS, RATES, normalize, layoutFor, kindsFor, sectionSizes} from '/system-layout.js';

const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const masthead = $('.masthead');
const onScroll = () => masthead.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, {passive: true}); onScroll();

const params = new URLSearchParams(location.search);
let state = normalize(Object.fromEntries(params));

const glass = $('#glass'), screen = $('#screen');
let frame = null;
const fit = () => { if (frame) frame.style.transform = `scale(${glass.clientWidth / 2560})`; };
new ResizeObserver(fit).observe(glass);

function boot() {
  if (frame) return;
  seedLayout(layoutFor(state), 'system-preview');
  frame = document.createElement('iframe');
  frame.title = 'Dashledge’s system widgets, running live with demo readings';
  frame.src = '/app/stage.html';
  frame.addEventListener('load', () => screen.querySelector('.boot')?.remove());
  screen.append(frame);
  fit();
}
new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) boot(); }, {rootMargin: '400px'}).observe(glass);

// A row of choices, drawn as the page's chips.
function group(id, options, key, label) {
  const root = $('#' + id);
  root.setAttribute('role', 'radiogroup'); root.setAttribute('aria-label', label);
  for (const [value, name] of options) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = name; b.dataset.value = String(value);
    b.setAttribute('role', 'radio');
    b.onclick = () => choose({[key]: typeof state[key] === 'number' ? Number(value) : value});
    root.append(b);
  }
  return () => { for (const b of root.children) { const on = b.dataset.value === String(state[key]); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-selected', String(on)); } };
}
const paints = [
  group('pick-look', LOOKS, 'look', 'Look'),
  group('pick-layout', LAYOUTS.map(([id, name]) => [id, name]), 'preset', 'Layout'),
  group('pick-lead', KINDS, 'lead', 'First widget'),
  group('pick-refresh', RATES, 'refresh', 'Refresh'),
];

const name = id => (KINDS.find(([k]) => k === id) || [, id])[1];
function describe() {
  const kinds = kindsFor(state), sizes = sectionSizes(state.preset);
  const lookName = LOOKS.find(([id]) => id === state.look)[1];
  const lines = kinds.map((k, i) => `${name(k)} ${sizes[i][0]} × ${sizes[i][1]}`);
  $('#preview-note').textContent = `${lookName === 'Mixed' ? 'Family, Orbit and Console in turn' : lookName}: ${lines.join(', ')}. ` +
    `Redraws ${state.refresh === 1 ? 'every second' : 'every ' + state.refresh + ' seconds'}.`;
  $('#pick-lead').closest('.picker').hidden = kinds.length >= KINDS.length;
}
function paint() { paints.forEach(p => p()); describe(); }

function choose(patch) {
  state = {...state, ...patch};
  const url = new URL(location.href);
  for (const [k, v] of Object.entries(state)) url.searchParams.set(k, String(v));
  history.replaceState(history.state, '', url);
  paint();
  if (frame) seedLayout(layoutFor(state), 'system-preview'); else boot();
}
paint();

// The gallery's links open that combination in the live Edge.
for (const a of document.querySelectorAll('[data-show]')) {
  a.addEventListener('click', e => {
    e.preventDefault();
    choose(normalize(Object.fromEntries(new URLSearchParams(a.dataset.show))));
    $('#live').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'center'});
  });
}
