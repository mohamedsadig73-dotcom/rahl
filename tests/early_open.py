"""Collapsible groups opened while the app is still loading (slow network, quick tap): no page error, and the content
appears once the Quran data arrives. Every details.more is opened at DOMContentLoaded while quran.json is held back 2.5 s.
Usage: python3 tests/early_open.py http://localhost:8765/"""
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
async def main():
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for view in ('hifz', 'listen', 'prayer', 'account'):
            c = await b.new_context(viewport={'width': 390, 'height': 844}, bypass_csp=True)
            await c.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('details.more').forEach(d=>{d.open=true}))")
            async def slow(route): await asyncio.sleep(2.5); await route.continue_()
            await c.route('**/quran.json', slow)
            pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(BASE + '#' + view); await pg.wait_for_function("!document.getElementById('load')", timeout=20000); await pg.wait_for_timeout(800)
            extra = await pg.evaluate("document.querySelectorAll('#hList .ay').length") if view == 'hifz' else None
            good = not errs and (extra is None or extra > 0)
            ok &= good; print(('PASS ' if good else 'FAIL ') + f'{view}: groups opened during load, no page error' + (f', {extra} practice cards after load' if extra is not None else ''), errs[:1])
            await c.close()
        await b.close()
    print('ALL PASS' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
asyncio.run(main())
