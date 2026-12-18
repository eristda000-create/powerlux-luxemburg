#!/usr/bin/env python3
"""Apply the additive refresh to an exported ORIGINAL PowerLux static source tree.

Default is read-only. Work on a copy of the exact source, never the deployed site.
No external requests, no credentials, no new framework or backend.
"""
import argparse
import hashlib
import json
import re
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

FILES = ('plx-refresh-v1.css', 'plx-refresh-v1.js')
ANCHORS = ('hub', 'globe', 'sideMenu', 'content', 'panel-home', 'menuToggle', 'mobileMore')
REQUIRED = {'home', 'radar', 'news', 'events', 'rankings', 'myplx'}
BLOCK = (b'\n<!-- PowerLux additive UI refresh v1 -->\n'
         b'<link rel="stylesheet" href="/plx-refresh-v1.css">\n'
         b'<script defer src="/plx-refresh-v1.js"></script>\n'
         b'<!-- End PowerLux additive UI refresh v1 -->\n')

class Contract(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = Counter()
        self.nav = []
        self.panels = set()
        self.refresh_refs = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'):
            self.ids[a['id']] += 1
        classes = (a.get('class') or '').split()
        if tag == 'button' and 'nav-btn' in classes and a.get('data-panel'):
            self.nav.append(a['data-panel'])
        if 'panel' in classes and a.get('id', '').startswith('panel-'):
            self.panels.add(a['id'][6:])
        for attr in ('src', 'href'):
            if a.get(attr) in ('/' + FILES[0], '/' + FILES[1]):
                self.refresh_refs.append(a[attr])

    handle_startendtag = handle_starttag

def digest(data):
    return hashlib.sha256(data).hexdigest()

def prepare(root):
    root = Path(root).resolve()
    entry = root / 'index.html'
    if entry.is_symlink() or not entry.is_file():
        raise ValueError('Missing original regular index.html; do not apply to a loader or a new site.')
    old = entry.read_bytes()
    parser = Contract()
    parser.feed(old.decode('utf-8-sig'))
    if any(parser.ids[x] != 1 for x in ANCHORS):
        raise ValueError('Original hub/globe/menu contract does not match; no writes.')
    if len(parser.nav) != len(set(parser.nav)) or not REQUIRED <= set(parser.nav):
        raise ValueError('Original navigation contract does not match; no writes.')
    if not set(parser.nav) <= parser.panels:
        raise ValueError('Navigation references an absent original panel; no writes.')
    if any(parser.ids['panel-' + name] != 1 for name in parser.nav):
        raise ValueError('Ambiguous original panel IDs; no writes.')
    if BLOCK in old:
        if len(parser.refresh_refs) != 2 or old.count(BLOCK) != 1:
            raise ValueError('Unexpected duplicate refresh references; no writes.')
        new = old
    else:
        if parser.refresh_refs:
            raise ValueError('Existing non-standard refresh references; no writes.')
        heads = list(re.finditer(br'</head\s*>', old, re.I))
        if len(heads) != 1:
            raise ValueError('Missing or ambiguous head boundary; no writes.')
        i = heads[0].start()
        new = old[:i] + BLOCK + old[i:]
    package = Path(__file__).resolve().parent
    assets = {}
    for name in FILES:
        data = (package / name).read_bytes()
        target = root / name
        if target.is_symlink() or (target.exists() and (not target.is_file() or target.read_bytes() != data)):
            raise ValueError('Asset collision: ' + name + '; no writes.')
        assets[target] = data
    return entry, old, new, assets, parser.nav

def run(root, apply=False):
    entry, old, new, assets, nav = prepare(root)
    if apply:
        # Write assets before referencing them. No source deletion, no overwrite of different assets.
        for target, data in assets.items():
            if not target.exists():
                with target.open('xb') as f:
                    f.write(data)
        if new != old:
            # Refuse concurrent source edits. The input must be an offline source copy.
            if entry.read_bytes() != old:
                raise ValueError('Original changed during preparation; entry not modified.')
            tmp = entry.with_name('.index.plx-refresh.tmp')
            with tmp.open('xb') as f:
                f.write(new)
            tmp.replace(entry)
    return {'mode': 'apply' if apply else 'dry-run', 'nav_modules': nav,
            'before_sha256': digest(old), 'after_sha256': digest(new),
            'changed_html': new != old, 'assets_sha256': {p.name: digest(v) for p,v in assets.items()},
            'production_deployed': False}

if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source', help='Offline copy of the original deployed source root')
    cli.add_argument('--apply', action='store_true', help='Write into the offline source copy (otherwise dry-run)')
    args = cli.parse_args()
    try:
        print(json.dumps(run(args.source, args.apply), indent=2))
    except (ValueError, OSError, UnicodeError) as err:
        cli.exit(1, f'STOP: {err}\n')
