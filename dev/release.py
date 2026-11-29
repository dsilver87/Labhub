#!/usr/bin/env python3
"""Release check and build. Usage: python3 dev/release.py <version> [--out DIR]
Refuses to run unless js/lib/changelog.js has an entry for <version> at the top. Then stamps the version into
manifest.json, package.json and VERSION, runs the tests, builds both targets, lints Firefox, and copies the zips to DIR."""
import json, re, subprocess, sys, shutil, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
args = sys.argv[1:]
if not args or not re.fullmatch(r'\d+\.\d+\.\d+', args[0]): sys.exit('usage: python3 dev/release.py <version> [--out DIR]')
ver = args[0]; out = args[args.index('--out') + 1] if '--out' in args else None
cl = open('js/lib/changelog.js').read()
top = re.search(r"CHANGELOG = \[\s*\{ version: '([\d.]+)'", cl)
if not top or top.group(1) != ver: sys.exit(f'Add a changelog entry for {ver} at the top of js/lib/changelog.js first (top is {top.group(1) if top else "missing"}).')
cl = re.sub(r"VERSION = '[\d.]+'", f"VERSION = '{ver}'", cl, 1); open('js/lib/changelog.js', 'w').write(cl)
for f in ('manifest.json', 'package.json'):
    t = open(f).read(); t = re.sub(r'"version":\s*"[\d.]+"', f'"version": "{ver}"', t, 1); open(f, 'w').write(t)
def run(*c):
    r = subprocess.run(c)
    if r.returncode: sys.exit(f'Failed: {" ".join(c)}')
run('npx', 'vitest', 'run'); run('python3', 'build.py')
r = subprocess.run(['npx', '--yes', 'web-ext', 'lint', '-s', 'dist/firefox'], capture_output=True, text=True)
print('\n'.join(l for l in r.stdout.splitlines() if re.match(r'\s*(errors|warnings)\b', l)))
if re.search(r'errors\s+[1-9]', r.stdout): sys.exit('web-ext lint reported errors')
if out:
    os.makedirs(out, exist_ok=True)
    for t in ('chrome', 'firefox'): shutil.copy(f'dist/labhub-{t}.zip', out)
print(f'Released {ver}')
