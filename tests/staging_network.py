"""Staging must never talk to production. Serves the STAGING build at the root of its own origin (as on its own
domain), opens every screen, the sync and notification cards and the diagnostics, and records every request.
Any request to the production Supabase project or the production site is blocked and fails the test.
Usage: python3 tests/staging_network.py dist-staging"""
import asyncio, os, subprocess, sys, time
from playwright.async_api import async_playwright

DIR = sys.argv[1] if len(sys.argv) > 1 else 'dist-staging'
PROD = ('frwkdyqjkjorvytszmjf', 'mohamedsadig73-dotcom.github.io/rahl/')
ok_all = True
def check(n, ok, ev=''):
    global ok_all; ok_all &= bool(ok); print(('PASS ' if ok else 'FAIL ') + n + (f'  [{ev}]' if ev != '' else ''), flush=True)

async def main():
    srv = subprocess.Popen(['python3', os.path.join(os.path.dirname(__file__), 'serve.py'), '8795', DIR, 'no-cache']); time.sleep(.8)
    O = 'http://localhost:8795/'
    blocked, seen = [], set()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': 400, 'height': 860}, bypass_csp=True)
            async def guard(route):
                u = route.request.url; seen.add(u.split('?')[0].split('/')[2])
                if any(x in u for x in PROD): blocked.append(u); await route.abort(); return
                if u.startswith(O): await route.continue_(); return
                await route.abort()  # nothing else is needed for this test (audio/CDN/staging backend are not under test)
            await ctx.route('**/*', guard)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(O); await pg.wait_for_function("!document.getElementById('load')", timeout=30000)
            for v in ['home', 'mushaf', 'listen', 'hifz', 'prayer', 'account', 'diag']:
                await pg.goto(O + '#' + v); await pg.wait_for_timeout(700)
            key = await pg.evaluate("Object.keys(localStorage)")
            cks = await pg.evaluate("caches.keys()")
            check('no request to the production project or site', not blocked, blocked[:3])
            check('storage uses staging keys only', key and all(k.startswith('rahlstg') or k.startswith('sb-') for k in key), key)
            check('caches use staging names only', all(c.startswith('rahlstg') for c in cks), cks)
            check('staging label shown', 'تجريبي' in (await pg.title()) or 'تجريبي' in await pg.inner_text('body'))
            print('hosts contacted:', sorted(seen))
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASS' if ok_all else 'SOME FAILED'); sys.exit(0 if ok_all else 1)

asyncio.run(main())
