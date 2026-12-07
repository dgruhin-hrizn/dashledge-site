// dashledge.com/download → the newest macOS ZIP on GitHub; /download/windows, /download/linux
// (the AppImage), /download/deb and /download/rpm → that system's file; add -arm (/download/windows-arm,
// /download/linux-arm, …) for the Arm build. Any of them falls back to the release's
// page when its file isn't attached yet, or to the releases page if GitHub can't be reached.
import {latest} from './release.js';

export default async function handler(req, res) {
  const os = ['mac', 'windows', 'linux', 'deb', 'rpm', 'windows-arm', 'linux-arm', 'deb-arm', 'rpm-arm'].includes(req.query?.os) ? req.query.os : 'mac';
  let target = 'https://github.com/dgruhin-hrizn/dashledge/releases/latest';
  try { const info = await latest(); target = info.files[os]?.url || info.page; } catch {}
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
  res.redirect(302, target);
}
