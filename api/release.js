// The latest Dashledge release, from GitHub. /download and the page's version label use it,
// so a new release shows up here on its own (cached for five minutes at the edge).
// The Windows and Linux files are attached about 15 minutes after the Mac build, so a missing
// file falls back to the release's own page. Since 0.42.0 Windows has an Arm installer, and since
// 0.42.1 Linux has Arm packages (the -arm keys).
const FILES = {mac: /macOS-arm64\.zip$/, windows: /windows-x64-setup\.exe$/, linux: /linux-x64\.AppImage$/, deb: /linux-x64\.deb$/, rpm: /linux-x64\.rpm$/,
  'windows-arm': /windows-arm64-setup\.exe$/, 'linux-arm': /linux-arm64\.AppImage$/, 'deb-arm': /linux-arm64\.deb$/, 'rpm-arm': /linux-arm64\.rpm$/};
export async function latest() {
  const res = await fetch('https://api.github.com/repos/dgruhin-hrizn/dashledge/releases/latest', {
    headers: {accept: 'application/vnd.github+json', 'user-agent': 'dashledge.com'},
  });
  if (!res.ok) throw new Error('GitHub answered ' + res.status);
  const release = await res.json();
  const files = Object.fromEntries(Object.entries(FILES).map(([os, re]) => {
    const a = release.assets.find(x => re.test(x.name));
    return [os, a ? {url: a.browser_download_url, name: a.name, size: a.size} : null];
  }));
  return {version: release.tag_name, published: release.published_at, page: release.html_url,
    url: files.mac?.url || release.html_url, size: files.mac?.size || null, files};
}

export default async function handler(req, res) {
  try {
    const info = await latest();
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
    res.status(200).json(info);
  } catch (error) {
    res.setHeader('Cache-Control', 'public, s-maxage=30');
    res.status(502).json({error: String(error.message || error)});
  }
}
