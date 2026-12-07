// Shared by every page: the small-screen menu, download links that follow the visitor's system,
// and the "get it on your computer" notice that replaces a download on phones and tablets.
const ua = navigator.userAgent;
const touchDevice = /iPhone|iPad|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
document.documentElement.classList.toggle('is-touch-device', touchDevice);
// The visitor's system, for links marked data-download="auto": Mac unless the browser says otherwise.
const OS = /Windows/.test(ua) ? 'windows' : /Linux|X11|CrOS/.test(ua) && !/Android/.test(ua) ? 'linux' : 'mac';
const OS_NAME = {mac: 'Mac', windows: 'Windows', linux: 'Linux', deb: 'Linux', rpm: 'Linux'};
const HREF = {mac: '/download', windows: '/download/windows', linux: '/download/linux', deb: '/download/deb', rpm: '/download/rpm',
  'windows-arm': '/download/windows-arm', 'linux-arm': '/download/linux-arm', 'deb-arm': '/download/deb-arm', 'rpm-arm': '/download/rpm-arm'};
const ICON = {
  mac: '<path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/>',
  windows: '<path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.3 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.3z"/>',
  linux: '<path d="M12 3v11m0 0-4.5-4.5M12 14l4.5-4.5M4 17v3h16v-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
};
const osOf = link => (link.dataset.download === 'auto' ? OS : link.dataset.download) || 'mac';
for (const link of document.querySelectorAll('a[data-download="auto"]')) {
  link.href = HREF[OS];
  for (const name of link.querySelectorAll('.os-name')) name.textContent = OS_NAME[OS];
  const icon = link.querySelector('svg.os-icon');
  if (icon) icon.innerHTML = ICON[OS];
}
// Chromium browsers say whether the PC is Arm. There, the Windows and Linux links get the Arm build;
// other browsers keep the x64 link, and the guides link the Arm files by name.
if (OS !== 'mac') {
  navigator.userAgentData?.getHighEntropyValues?.(['architecture']).then(({architecture}) => {
    if (architecture !== 'arm') return;
    for (const link of document.querySelectorAll('a[data-download]')) {
      const arm = HREF[osOf(link) + '-arm'];
      if (arm) link.href = arm;
    }
  }).catch(() => {});
}
// Elsewhere on the page, the other systems' links lead with the visitor's own.
document.documentElement.dataset.os = OS;

// Analytics: Google Tag Manager (added by the production build) reads these from the
// dataLayer. Pushing without it loaded is harmless.
window.dataLayer = window.dataLayer || [];
const track = (event, data) => window.dataLayer.push({event, ...data});
const downloadLocation = link => link.closest('.masthead') ? 'masthead' : link.closest('.toc') ? 'toc'
  : link.closest('section')?.classList[0] || 'page';
document.addEventListener('click', e => {
  const link = e.target.closest('a[data-download]');
  if (!link) return;
  track('download_click', {download_location: downloadLocation(link), download_os: osOf(link), download_outcome: touchDevice ? 'device_note' : 'download'});
}, true);
// Links to GitHub: the app's repository, its releases and the plugins' source.
document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="https://github.com/"]');
  if (!link) return;
  const where = link.closest('.masthead') ? 'masthead' : link.closest('.colophon') ? 'footer'
    : link.closest('.star-note') ? 'download_note'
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

// On phones and tablets a Download link reads "Send to my computer", and any download link opens a sheet that gets
// the link to the visitor's computer: by email to themselves, through the share sheet (AirDrop,
// Messages) or the clipboard. Nothing is sent to us; the email opens in their own mail app.
const HANDOFF_URL = 'https://dashledge.com/?utm_source=phone_handoff&utm_medium=';
if (touchDevice) {
  // Links for one system keep their names; the generic ones name none, since the link goes to
  // whichever computer they open it on.
  for (const link of document.querySelectorAll('a[data-download="auto"]')) {
    for (const n of link.querySelectorAll('.os-name, svg.os-icon')) n.remove();
    const text = [...link.childNodes].reverse().find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    const label = link.closest('.masthead') ? 'Send to computer' : 'Send to my computer';
    if (text) text.textContent = text.textContent.replace(/\S[\s\S]*\S|\S/, label);
    else link.textContent = label;
  }
}
let note, opener, openerWhere = 'page';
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
  title.textContent = 'Get Dashledge on your computer';
  const body = document.createElement('p');
  body.textContent = 'Dashledge runs on Macs with Apple silicon and on Windows and Linux PCs. Send yourself the link and download it when you\u2019re at your computer.';

  const button = (text, cls = 'button light') => {
    const b = document.createElement(text.href ? 'a' : 'button');
    if (text.href) { b.href = text.href; b.textContent = text.label; } else { b.type = 'button'; b.textContent = text; }
    b.className = cls;
    return b;
  };
  const handoff = method => track('device_note_share', {share_method: method, download_location: openerWhere});

  const actions = document.createElement('div');
  actions.className = 'mac-note-actions';
  const subject = 'Dashledge for my computer';
  const mailBody = `Download Dashledge on your computer: ${HANDOFF_URL}email\n\nFree and open source, for Macs with Apple silicon and for Windows and Linux PCs.`;
  const email = button({href: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailBody)}`, label: 'Email me the link'});
  email.addEventListener('click', () => handoff('email'));
  actions.append(email);

  if (typeof navigator.share === 'function') {
    const share = button('Share\u2026', 'button ghost');
    share.addEventListener('click', async () => {
      handoff('share_sheet');
      try { await navigator.share({title: subject, url: `${HANDOFF_URL}share`}); } catch { /* The share sheet was dismissed. */ }
    });
    actions.append(share);
  }
  const copy = button('Copy link', 'button ghost');
  copy.addEventListener('click', async () => {
    handoff('copy');
    try { await navigator.clipboard.writeText(`${HANDOFF_URL}copy`); copy.textContent = 'Link copied'; } catch {}
  });
  const close = button('Close', 'button ghost');
  close.addEventListener('click', () => hide());
  actions.append(copy, close);

  note.append(title, body, actions);
  document.body.append(note);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !note.hidden) hide(); });
  return note;
}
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
    openerWhere = downloadLocation(link);
    const n = macNote();
    n.hidden = false;
    n.querySelector('a, button').focus();
  });
}

// After a download starts on a computer: how to install it, and a request for a star on GitHub. It
// shows only after a click on Download, never takes focus, and stays away once someone stars
// (for good) or closes it (for a month).
const STAR_KEY = 'dashledge-star-note';
const starNoteSnoozed = () => {
  try {
    const v = JSON.parse(localStorage.getItem(STAR_KEY) || 'null');
    return v?.starred || (v?.closed && Date.now() - v.closed < 30 * 864e5);
  } catch { return false; }
};
const rememberStarNote = v => { try { localStorage.setItem(STAR_KEY, JSON.stringify(v)); } catch {} };
let starNote;
const INSTALL = {
  mac: 'Open the ZIP and drag Dashledge into your Applications folder.',
  windows: 'Run the installer. It isn’t code-signed yet, so if Windows says it protected your PC, choose More info, then Run anyway.',
  linux: 'Make the AppImage executable (chmod +x) and run it.',
  deb: 'Install it with sudo apt install ./ followed by the file’s name.',
  rpm: 'Install it with sudo dnf install ./ (or sudo zypper install ./ on openSUSE) followed by the file’s name.',
};
function showStarNote(os) {
  if (!starNote) {
    starNote = document.createElement('aside');
    starNote.className = 'star-note';
    starNote.setAttribute('aria-labelledby', 'star-note-title');
    starNote.setAttribute('role', 'status');
    const title = document.createElement('p');
    title.id = 'star-note-title';
    title.className = 'star-note-title';
    title.textContent = 'Your download has started';
    const install = document.createElement('p');
    install.className = 'star-note-install';
    const ask = document.createElement('p');
    ask.textContent = 'Dashledge is free and open source. If you like it, a star on GitHub helps other people find it.';
    const actions = document.createElement('div');
    actions.className = 'star-note-actions';
    const star = document.createElement('a');
    star.className = 'button light';
    star.href = 'https://github.com/dgruhin-hrizn/dashledge';
    star.target = '_blank';
    star.rel = 'noopener';
    star.insertAdjacentHTML('afterbegin', '<svg class="gh-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>');
    star.append('Star on GitHub');
    star.addEventListener('click', () => { rememberStarNote({starred: Date.now()}); starNote.hidden = true; });
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'button ghost';
    close.textContent = 'Close';
    close.addEventListener('click', () => { rememberStarNote({closed: Date.now()}); starNote.hidden = true; });
    actions.append(star, close);
    starNote.append(title, install, ask, actions);
    document.body.append(starNote);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !starNote.hidden) close.click(); });
  }
  starNote.querySelector('.star-note-install').textContent = INSTALL[os.replace(/-arm$/, '')] || INSTALL.mac;
  starNote.hidden = false;
  track('star_note_shown', {download_os: os});
}
if (!touchDevice) {
  document.addEventListener('click', e => {
    const link = e.target.closest('a[data-download]');
    if (!link || starNoteSnoozed()) return;
    // Let the download start first.
    setTimeout(() => showStarNote(osOf(link)), 600);
  });
}

// WebMCP (webmachinelearning.github.io/webmcp): when the browser offers it, give an AI agent in
// this tab a few read-only tools, so it can answer from the site's own facts instead of scraping
// the page. Chrome has shipped this as navigator.modelContext and later as document.modelContext;
// everywhere else nothing happens.
const modelContext = document.modelContext || navigator.modelContext;
if (typeof modelContext?.registerTool === 'function') {
  const result = value => ({content: [{type: 'text', text: JSON.stringify(value, null, 2)}]});
  const tools = [
    {
      name: 'dashledge_download',
      description: 'How to get Dashledge, the free touch-dashboard app for the CORSAIR XENEON EDGE and USB-C touch monitors on Mac, Windows and Linux: the current version, the download link for each system and what it runs on.',
      inputSchema: {type: 'object', properties: {}},
      async execute() {
        const release = await fetch('/api/release').then(r => (r.ok ? r.json() : null)).catch(() => null);
        return result({app: 'Dashledge', version: release?.version || null,
          download: {mac: 'https://dashledge.com/download', windows: 'https://dashledge.com/download/windows',
            linuxAppImage: 'https://dashledge.com/download/linux', linuxDeb: 'https://dashledge.com/download/deb',
            linuxRpm: 'https://dashledge.com/download/rpm', windowsArm: 'https://dashledge.com/download/windows-arm',
            linuxArmAppImage: 'https://dashledge.com/download/linux-arm', linuxArmDeb: 'https://dashledge.com/download/deb-arm',
            linuxArmRpm: 'https://dashledge.com/download/rpm-arm'},
          releaseNotes: release?.page || 'https://github.com/dgruhin-hrizn/dashledge/releases',
          requires: {mac: 'Apple silicon (M1 or later). Intel Macs are not supported.',
            windows: '64-bit Intel or AMD (x64), or Arm, each with its own installer. The installers are not code-signed yet.',
            linux: '64-bit Intel or AMD (x64), or Arm (arm64), X11 or Wayland. AppImage, .deb or .rpm for each.'},
          price: 'Free and open source (MIT license)',
          setupGuides: {mac: 'https://dashledge.com/xeneon-edge-mac', windows: 'https://dashledge.com/xeneon-edge-windows',
            linux: 'https://dashledge.com/xeneon-edge-linux', settings: 'https://dashledge.com/setup'}});
      },
    },
    {
      name: 'dashledge_list_plugins',
      description: 'The plugins in the Dashledge Plugin Directory (widgets for the XENEON EDGE such as live sports, Frigate cameras, Sonarr, Radarr, SNMP devices and Lutron Caseta), optionally filtered by a word.',
      inputSchema: {type: 'object', properties: {query: {type: 'string', description: 'A word to look for in the plugin name, category or summary, such as "camera" or "media".'}}},
      async execute({query = ''} = {}) {
        const listings = await fetch('/marketplace/listings.json').then(r => r.json());
        const q = String(query).toLowerCase();
        return result(listings
          .filter(l => !q || [l.title, l.category, l.summary].join(' ').toLowerCase().includes(q))
          .map(l => ({name: l.title, by: l.firstParty ? 'Dashledge' : l.publisher, category: l.category, version: l.version,
            summary: l.summary, needs: l.minAppVersion ? `Dashledge ${l.minAppVersion} or later` : undefined,
            page: `https://dashledge.com/plugins#${l.id}`})));
      },
    },
    {
      name: 'dashledge_site_pages',
      description: 'The guides and pages on dashledge.com (setup, XENEON EDGE on Mac, Windows and Linux, fixing touch, other touch monitors, the system monitor, the homelab dashboard, app comparison, Plugin Directory), each with a one-line summary and its URL.',
      inputSchema: {type: 'object', properties: {}},
      async execute() {
        return result([...document.querySelectorAll('.masthead .mm-links a')].map(a => ({
          title: a.querySelector('strong')?.textContent, summary: a.querySelector('span')?.textContent, url: a.href,
          markdown: a.origin === location.origin && !a.hash ? `${a.origin}${a.pathname === '/' ? '/index' : a.pathname}.md` : undefined})));
      },
    },
  ];
  for (const tool of tools) {
    try { modelContext.registerTool({...tool, annotations: {readOnlyHint: true}}); } catch { /* an older or newer shape of the API */ }
  }
}
