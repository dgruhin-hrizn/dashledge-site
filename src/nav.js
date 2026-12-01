// Shared by every page: the small-screen menu, and the "get it on your Mac" notice that
// replaces a download on phones and tablets, since Dashledge only runs on a Mac.
const ua = navigator.userAgent;
const touchDevice = /iPhone|iPad|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
document.documentElement.classList.toggle('is-touch-device', touchDevice);

// Analytics: Google Tag Manager (added by the production build) reads these from the
// dataLayer. Pushing without it loaded is harmless.
window.dataLayer = window.dataLayer || [];
const track = (event, data) => window.dataLayer.push({event, ...data});
document.addEventListener('click', e => {
  const link = e.target.closest('a[data-download]');
  if (!link) return;
  const where = link.closest('.masthead') ? 'masthead' : link.closest('.toc') ? 'toc'
    : link.closest('section')?.classList[0] || 'page';
  track('download_click', {download_location: where, download_outcome: touchDevice ? 'mac_note' : 'download'});
}, true);
// Links to GitHub: the app's repository, its releases and the plugins' source.
document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="https://github.com/"]');
  if (!link) return;
  const where = link.closest('.masthead') ? 'masthead' : link.closest('.colophon') ? 'footer'
    : link.closest('.mp-item') ? 'marketplace_listing' : link.closest('section')?.classList[0] || 'page';
  const path = new URL(link.href).pathname.split('/').filter(Boolean);
  track('github_click', {link_url: link.href, github_repo: path.slice(0, 2).join('/'), github_location: where});
}, true);

// Menu
const masthead = document.querySelector('.masthead');
const toggle = masthead?.querySelector('.nav-toggle');
const nav = masthead?.querySelector('nav');
if (toggle && nav) {
  const setOpen = open => {
    masthead.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
  };
  toggle.addEventListener('click', () => setOpen(!masthead.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('click', e => { if (!masthead.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && masthead.classList.contains('open')) { setOpen(false); toggle.focus(); }
  });
  matchMedia('(min-width: 961px)').addEventListener('change', e => { if (e.matches) setOpen(false); });
}

// Megamenu. On a wide screen a group opens on hover or click and its preview follows the link
// under the pointer or focus; on a narrow one the groups are accordions in the menu sheet.
document.documentElement.classList.add('has-js');
const groups = [...document.querySelectorAll('.masthead .mm')];
const wide = matchMedia('(min-width: 961px)');
const hovers = matchMedia('(hover: hover) and (pointer: fine)');
let closeTimer;
const openGroup = (group, open) => {
  for (const g of groups) {
    const on = g === group && open;
    if (g.classList.contains('open') === on) continue;
    g.classList.toggle('open', on);
    g.querySelector('.mm-trigger').setAttribute('aria-expanded', String(on));
    // Fetch the group's previews the first time it opens, so swapping between them doesn't flash.
    if (on && !g.dataset.loaded) {
      g.dataset.loaded = '1';
      for (const a of g.querySelectorAll('a[data-img]')) new Image().src = a.dataset.img;
    }
    if (on) preview(g, g.querySelector('a[aria-current="page"]') || g.querySelector('.mm-links a'));
  }
};
const preview = (group, link) => {
  if (!link) return;
  group.querySelectorAll('.mm-links a').forEach(a => a.classList.toggle('active', a === link));
  const img = group.querySelector('.mm-preview img');
  if (!img || img.dataset.src === link.dataset.img) return;
  img.dataset.src = link.dataset.img;
  img.classList.add('swap');
  const next = new Image();
  next.src = link.dataset.img;
  next.decode().catch(() => {}).then(() => {
    if (img.dataset.src !== link.dataset.img) return;
    img.src = link.dataset.img;
    img.classList.remove('swap');
  });
};
for (const g of groups) {
  const trigger = g.querySelector('.mm-trigger');
  // With a mouse the pointer has already opened the group, so a click keeps it open; a keyboard
  // press (detail 0) or a tap toggles it.
  trigger.addEventListener('click', e => openGroup(g, e.detail > 0 && wide.matches && hovers.matches ? true : !g.classList.contains('open')));
  g.addEventListener('pointerenter', () => {
    if (!wide.matches || !hovers.matches) return;
    clearTimeout(closeTimer);
    openGroup(g, true);
  });
  g.addEventListener('pointerleave', () => {
    if (!wide.matches || !hovers.matches) return;
    closeTimer = setTimeout(() => openGroup(g, false), 180);
  });
  for (const a of g.querySelectorAll('.mm-links a')) {
    a.addEventListener('pointerenter', () => preview(g, a));
    a.addEventListener('focus', () => preview(g, a));
  }
  g.addEventListener('focusout', e => { if (wide.matches && !g.contains(e.relatedTarget)) openGroup(g, false); });
  g.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !g.classList.contains('open')) return;
    e.stopPropagation();
    openGroup(g, false);
    trigger.focus();
  });
}
document.addEventListener('click', e => { if (!e.target.closest('.masthead .mm')) openGroup(null, false); });
masthead?.addEventListener('click', e => { if (e.target.closest('.mm-links a')) openGroup(null, false); });
wide.addEventListener('change', () => openGroup(null, false));

// Download notice
let note;
function macNote() {
  if (note) return note;
  note = document.createElement('div');
  note.className = 'mac-note';
  note.setAttribute('role', 'dialog');
  note.setAttribute('aria-labelledby', 'mac-note-title');
  note.hidden = true;

  const title = document.createElement('p');
  title.id = 'mac-note-title';
  title.className = 'mac-note-title';
  title.textContent = 'Download it on your Mac';
  const body = document.createElement('p');
  body.textContent = 'Dashledge is a Mac app for Apple silicon. Open dashledge.com on your Mac to download it.';

  const actions = document.createElement('div');
  actions.className = 'mac-note-actions';
  const send = document.createElement('button');
  send.type = 'button';
  send.className = 'button light';
  const canShare = typeof navigator.share === 'function';
  send.textContent = canShare ? 'Send the link' : 'Copy the link';
  send.addEventListener('click', async () => {
    const url = 'https://dashledge.com/';
    try {
      track('mac_note_share', {share_method: canShare ? 'share_sheet' : 'copy'});
      if (canShare) await navigator.share({title: 'Dashledge for Mac', url});
      else { await navigator.clipboard.writeText(url); send.textContent = 'Link copied'; }
    } catch { /* The share sheet was dismissed. */ }
  });
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'button ghost';
  close.textContent = 'Close';
  close.addEventListener('click', () => hide());
  actions.append(send, close);

  note.append(title, body, actions);
  document.body.append(note);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !note.hidden) hide(); });
  return note;
}
let opener;
function hide() {
  note.hidden = true;
  opener?.focus();
}

if (touchDevice) {
  document.addEventListener('click', e => {
    const link = e.target.closest('a[data-download]');
    if (!link) return;
    e.preventDefault();
    opener = link;
    const n = macNote();
    n.hidden = false;
    n.querySelector('button').focus();
  });
}
