#!/usr/bin/env python3
"""Builds dist/chrome (Chrome + Edge) and dist/firefox, plus zips. Usage: python3 build.py"""
import json, shutil, os, zipfile
FILES = ['app.html', 'guide.html', 'popup.html', 'css', 'js', 'icons', 'services', 'licenses', 'NOTICE.md', 'LICENSE']
m0 = json.load(open('manifest.json')); v = m0['version']
shutil.rmtree('dist', ignore_errors=True)
for target in ('chrome', 'firefox'):
    d = f'dist/{target}'; os.makedirs(d)
    for f in FILES:
        (shutil.copytree if os.path.isdir(f) else shutil.copy)(f, f'{d}/{f}')
    m = json.loads(json.dumps(m0)); bg = m['background']
    if target == 'chrome': bg.pop('scripts', None); m.pop('browser_specific_settings', None)
    else: bg.pop('service_worker', None)
    json.dump(m, open(f'{d}/manifest.json', 'w'), indent=2)
    z = f'dist/labhub-{target}.zip'
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
        for root, _, fs in os.walk(d):
            for f in fs: p = os.path.join(root, f); zf.write(p, os.path.relpath(p, d))
    print(z)
