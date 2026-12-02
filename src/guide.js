// /xeneon-edge-mac: the sticky masthead, and the contents marking the chapter in view.
const masthead = document.querySelector('.masthead');
const onScroll = () => masthead.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, {passive: true}); onScroll();

const links = [...document.querySelectorAll('.toc a[href^="#"]')];
const mark = id => links.forEach(a => a.setAttribute('aria-current', String(a.hash === '#' + id)));
const io = new IntersectionObserver(entries => {
  const seen = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
  if (seen) mark(seen.target.id);
}, {rootMargin: '-35% 0px -55% 0px'});
for (const a of links) { const el = document.getElementById(a.hash.slice(1)); if (el) io.observe(el); }

// Copy buttons on code blocks (/docker-socket-proxy): copy exactly the code shown.
for (const block of document.querySelectorAll('.code-block')) {
  const button = block.querySelector('.copy'), code = block.querySelector('pre code');
  let timer;
  button.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(code.textContent); button.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren(code); button.textContent = 'Press ⌘C'; }
    clearTimeout(timer); timer = setTimeout(() => { button.textContent = 'Copy'; }, 2000);
  });
}
