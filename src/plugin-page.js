// A plugin's page (/plugins/<slug>): its previews crossfade on the small Edge, and a thumbnail
// shows one. The build renders every preview into the page, so this only switches between them.
const masthead = document.querySelector('.masthead');
const onScroll = () => masthead.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, {passive: true}); onScroll();

const shots = [...document.querySelectorAll('.pl-shots .feature-glass img')];
const thumbs = [...document.querySelectorAll('.pl-shots .mp-thumb')];
const caption = document.querySelector('.pl-cap');
let n = 0, timer = 0;
function show(i) {
  shots[n].classList.remove('on');
  n = (i + shots.length) % shots.length;
  shots[n].classList.add('on');
  thumbs.forEach((t, k) => t.setAttribute('aria-pressed', k === n));
  if (caption) caption.textContent = shots[n].dataset.caption || '';
}
thumbs.forEach((t, i) => t.addEventListener('click', () => { clearInterval(timer); show(i); }));
if (shots.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(n + 1), 4200);
