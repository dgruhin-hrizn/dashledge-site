#!/usr/bin/env python3
"""Narrows the self-hosted variable fonts in src/fonts to the axis ranges the site uses.

Newsreader ships with weight 200–800 and optical size 6–72, but the site sets it at 400 and 700,
13.5–20 px, and `font-optical-sizing: auto` makes optical size follow the font size. Most of each
file is the variation data for the parts of those ranges nobody sees, so cutting them shrinks the
files by about a third and changes nothing on screen. The fonts stay variable and keep every
character Google Fonts serves in each unicode-range.

Each narrowed file gets a new content-hashed name and src/fonts/fonts.css is rewritten to match,
so browsers that cached the old file for a year (vercel.json) fetch the new one. Re-running it is
a no-op: a file already inside its ranges is left alone. To widen a range, restore the original
files from Git history (before the commit that added this tool) and run it again.

usage: python3 -m venv .venv && .venv/bin/pip install fonttools brotli
       .venv/bin/python tools/subset-fonts.py
"""
import hashlib
import io
import re
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

FONTS = Path(__file__).resolve().parent.parent / 'src' / 'fonts'

# Family name in fonts.css → the axis ranges to keep, with a little room past what the CSS uses.
KEEP = {
    'Newsreader': {'wght': (400, 700), 'opsz': (12, 24)},
}


def narrow(path, keep):
    """The font limited to `keep`, as WOFF2 bytes, or None when it's already inside it."""
    font = TTFont(path)
    axes = {a.axisTag: a for a in font['fvar'].axes}
    limits = {}
    for tag, (lo, hi) in keep.items():
        axis = axes.get(tag)
        if axis and (axis.minValue, axis.maxValue) != (lo, hi):
            # Keep the axis default when it's inside the new range, else take the nearest end.
            limits[tag] = instancer.AxisTriple(lo, min(max(axis.defaultValue, lo), hi), hi)
    if not limits:
        return None
    font = instancer.instantiateVariableFont(font, limits)
    font.flavor = 'woff2'
    out = io.BytesIO()
    font.save(out)
    return out.getvalue()


def main():
    css_path = FONTS / 'fonts.css'
    css = css_path.read_text()
    before = after = 0
    for block in re.findall(r'@font-face \{[^}]*\}', css):
        family = re.search(r"font-family: '([^']+)'", block).group(1)
        url = re.search(r'url\(/fonts/([^)]+)\)', block)
        # Local fallbacks ('Newsreader Fallback') have no file to narrow.
        if family not in KEEP or not url:
            continue
        name = url.group(1)
        path = FONTS / name
        data = narrow(path, KEEP[family])
        if data is None:
            continue
        new_name = f"{name.split('-')[0]}-{hashlib.sha1(data).hexdigest()[:8]}.woff2"
        old_size = path.stat().st_size
        (FONTS / new_name).write_bytes(data)
        path.unlink()
        css = css.replace(f'/fonts/{name})', f'/fonts/{new_name})')
        before += old_size
        after += len(data)
        print(f'{name} ({old_size // 1024} KB) → {new_name} ({len(data) // 1024} KB)')
    css_path.write_text(css)
    if before:
        print(f'{before // 1024} KB → {after // 1024} KB')
    else:
        print('Every font is already inside its ranges.')


if __name__ == '__main__':
    main()
