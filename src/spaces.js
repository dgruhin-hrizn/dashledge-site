// The /mac-desktop-widgets hero: a Mac display whose Desktops slide past like switching Spaces.
// It moves on its own every few seconds until you pick a Desktop; never with reduced motion,
// and not while it's off screen.
const glass = document.getElementById('spaces');
const tabs = [...document.querySelectorAll('.space-tabs button')];
if (glass && tabs.length) {
  const show = i => {
    glass.dataset.space = String(i);
    tabs.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
  };
  let timer = null, visible = true, chosen = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => {
    if (timer || chosen || still.matches || !visible || document.hidden) return;
    timer = setInterval(() => show((Number(glass.dataset.space) + 1) % tabs.length), 5500);
  };
  tabs.forEach((b, i) => b.addEventListener('click', () => { chosen = true; stop(); show(i); }));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(glass);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  still.addEventListener('change', () => (still.matches ? stop() : start()));
  start();
}
