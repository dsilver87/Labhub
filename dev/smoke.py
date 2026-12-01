#!/usr/bin/env python3
"""Loads dist/chrome in headless Chrome, tours every view and the popup, fails on any page error or console error.
Needs: pip install playwright (and a Chromium). Usage: python3 dev/smoke.py [--shots DIR]"""
import asyncio, json, os, re, shutil, sys, tempfile
from playwright.async_api import async_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
IGNORE = re.compile(r'net::ERR|Failed to load resource|Failed to fetch')  # services at made-up addresses are expected to fail
inst = lambda i, t, n, **k: {'id': i, 'type': t, 'name': n, 'url': 'http://127.0.0.1:9', 'extUrl': '', 'key': 'k', 'user': '', 'pass': '', 'entities': '', 'env': '', 'controls': False, 'widget': True, 'views': [], 'refresh': 60, 'badge': False, 'posters': True, 'icon': '', 'group': 'other', 'popup': True, 'hostId': 'h1', 'scheme': 'http', 'port': '9', 'path': '', **k}
STATE = {'settings': {'theme': 'dark', 'lastSeenVersion': '0', 'groupServices': True, 'hosts': [{'id': 'h1', 'name': 'Test host', 'address': '127.0.0.1'}], 'hostsMigrated': True},
         'instances': [inst('a', 'sonarr', 'Sonarr'), inst('b', 'radarr', 'Radarr'), inst('c', 'plex', 'Plex'), inst('d', 'nginx-proxy-manager', 'NPM')],
         'layout': {'order': [], 'hidden': [], 'sizes': {}}, 'dashboards': [{'id': 'media', 'name': 'Media', 'order': [], 'hidden': [], 'sizes': {}}]}
async def main():
    tmp = tempfile.mkdtemp(); ext = os.path.join(tmp, 'ext'); shutil.copytree(os.path.join(ROOT, 'dist/chrome'), ext)
    if shots: os.makedirs(shots, exist_ok=True)
    problems = []
    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(os.path.join(tmp, 'prof'), headless=False, args=['--headless=new', f'--disable-extensions-except={ext}', f'--load-extension={ext}'], viewport={'width': 1200, 'height': 900})
        sw = ctx.service_workers[0] if ctx.service_workers else await ctx.wait_for_event('serviceworker')
        eid = sw.url.split('/')[2]; base = f'chrome-extension://{eid}/'
        pg = await ctx.new_page()
        for page in (pg,):
            page.on('pageerror', lambda e: problems.append(f'pageerror: {e}'))
            page.on('console', lambda m: problems.append(f'console.{m.type}: {m.text}') if m.type == 'error' and not IGNORE.search(m.text) else None)
        await pg.goto(base + 'app.html'); await pg.evaluate('s=>chrome.storage.local.set({state:s})', STATE)
        views = ['#/', '#/settings', '#/settings/new', '#/settings/a', '#/settings/c', '#/diagnostics', '#/security', '#/whats-new']
        for i, v in enumerate(views):
            await pg.goto(base + 'app.html' + v); await pg.reload(); await pg.wait_for_timeout(700)
            if v == '#/settings/new': await pg.locator('.tile').first.click(); await pg.wait_for_timeout(300)
            if shots: await pg.screenshot(path=os.path.join(shots, f'{i:02d}-{re.sub(r"[^a-z]+", "-", v) or "home"}.png'))
        await pg.goto(base + 'guide.html#dockhand'); await pg.reload(); await pg.wait_for_timeout(900)
        if shots: await pg.screenshot(path=os.path.join(shots, 'guide.png'))
        if await pg.evaluate("()=>[document.querySelectorAll('.doc h2').length,!!document.querySelector('.row.active')]") != [13, True]: problems.append('guide page did not render its sections or highlight the current one')
        await pg.goto(base + 'app.html#/guide/start'); await pg.wait_for_timeout(900)
        if not pg.url.endswith('guide.html#start'): problems.append('#/guide did not redirect to guide.html: ' + pg.url)
        # keyboard reordering: Alt+Down on the first drag handle moves that service down one place
        await pg.evaluate('s=>chrome.storage.local.set({state:s})', {**STATE, 'settings': {**STATE['settings'], 'serviceOrder': 'custom', 'customOrderSet': True, 'groupServices': False}, 'popupOrder': ['a', 'b', 'c', 'd']})
        await pg.goto(base + 'app.html#/settings'); await pg.reload(); await pg.wait_for_timeout(700)
        await pg.locator('.grip').first.focus(); await pg.keyboard.press('Alt+ArrowDown'); await pg.wait_for_timeout(500)
        order = (await pg.evaluate("()=>chrome.storage.local.get('state')"))['state']['popupOrder']
        if order[:2] != ['b', 'a']: problems.append(f'keyboard reorder did not work: {order}')
        if await pg.evaluate("()=>document.activeElement?.closest('.prow')?.dataset.id") != 'a': problems.append('focus not returned to the moved row')
        await pg.goto(base + 'app.html#/'); await pg.wait_for_timeout(500)
        await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape')
        await pg.locator('button[aria-haspopup=menu]').first.click(); await pg.locator('[role=menuitem]:has-text("About")').click(); await pg.wait_for_timeout(300)
        if shots: await pg.screenshot(path=os.path.join(shots, 'about.png'))
        pp = await ctx.new_page(); pp.on('pageerror', lambda e: problems.append(f'popup pageerror: {e}')); pp.on('console', lambda m: problems.append(f'popup console.{m.type}: {m.text}') if m.type == 'error' and not IGNORE.search(m.text) else None)
        await pp.goto(base + 'popup.html'); await pp.wait_for_timeout(900)
        if shots: await pp.screenshot(path=os.path.join(shots, 'popup.png'))
        unnamed = await pg.evaluate("()=>[...document.querySelectorAll('button,input,select')].filter(e=>!e.closest('label')&&!e.getAttribute('aria-label')&&!(e.textContent||'').trim()&&e.type!=='hidden'&&e.type!=='checkbox').length")
        if unnamed: problems.append(f'{unnamed} unnamed controls on the dashboard')
        await ctx.close()
    shutil.rmtree(tmp, ignore_errors=True)
    if problems: print('\n'.join(problems)); sys.exit(1)
    print(f'Smoke test passed ({len(views)} views, guide, popup, About)')
asyncio.run(main())
