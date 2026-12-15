# RAHAL STAGING isolation: live app at /rahl/ and staging at /rahl-staging/ on ONE origin (as on github.io).
# Neither may read, change or delete the other's data or caches. Also: staging boots, works offline, fonts load, #diag renders.
# Usage: python3 tests/staging.py <live_dir> <staging_dir>
import asyncio, json, sys, os, shutil, subprocess, time
from playwright.async_api import async_playwright
LIVE, STG = sys.argv[1:3]; ROOT = '/tmp/rahl-origin'; ok_all = True
def report(name, ok, ev=''):
    global ok_all; ok_all &= bool(ok); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{ev}]' if ev else ''), flush=True)
async def boot(pg): await pg.wait_for_function("!document.getElementById('load')", timeout=30000)
async def ctrl(pg):
    for _ in range(25):
        if await pg.evaluate("!!navigator.serviceWorker.controller"): return True
        await pg.wait_for_timeout(300)
    return False
async def main():
    shutil.rmtree(ROOT, ignore_errors=True); os.makedirs(ROOT)
    shutil.copytree(LIVE, f'{ROOT}/rahl', ignore=shutil.ignore_patterns('.git')); shutil.copytree(STG, f'{ROOT}/rahl-staging')
    srv = subprocess.Popen(['python3', os.path.join(os.path.dirname(__file__), 'serve.py'), '8790', ROOT, 'no-cache']); time.sleep(.8)
    O = 'http://localhost:8790'
    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context('/tmp/rahl-origin.profile', headless=True, bypass_csp=True, viewport={'width': 400, 'height': 860})
        await ctx.route('https://fonts.g*/**', lambda r: r.abort())
        pg = ctx.pages[0]; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        # live app with user data + a downloaded recitation
        await pg.goto(O + '/rahl/'); await boot(pg); await pg.reload(); await boot(pg); await ctrl(pg)
        await pg.evaluate("""async()=>{const s=JSON.parse(localStorage.getItem('noor.v1')||'{}');s.page=77;s.bm=[5];s.notes={'5':'حقيقي'};localStorage.setItem('noor.v1',JSON.stringify(s));
          await (await caches.open('noor-audio-v1')).put('https://everyayah.com/data/Alafasy_128kbps/001001.mp3',new Response('X'))}""")
        await pg.reload(); await boot(pg)
        live_before = await pg.evaluate("localStorage.getItem('noor.v1')"); caches_before = await pg.evaluate("caches.keys()")
        # staging: use it, change data, reload several times
        await pg.goto(O + '/rahl-staging/#home'); await boot(pg); await pg.reload(); await boot(pg); await ctrl(pg)
        await pg.click('#gPlus'); await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(300); await pg.click('#mBm')
        for _ in range(2): await pg.reload(); await boot(pg); await pg.wait_for_timeout(800)
        stg = json.loads(await pg.evaluate("localStorage.getItem('rahlstg.v1')") or 'null')
        report('staging keeps its own data under rahlstg.v1', bool(stg) and stg.get('goal') == 6, f"goal={stg and stg.get('goal')} bm={stg and stg.get('bm')}")
        report('staging did not read the live data (fresh defaults, not page 77)', stg and stg.get('page') != 77 and 5 not in stg.get('bm', []))
        report('live noor.v1 untouched by staging', await pg.evaluate("localStorage.getItem('noor.v1')") == live_before)
        ks = await pg.evaluate("caches.keys()")
        report('staging caches use their own names only', all(k in caches_before or k.startswith('rahlstg-') for k in ks), ks)
        regs = await pg.evaluate("navigator.serviceWorker.getRegistrations().then(r=>r.map(x=>new URL(x.scope).pathname))")
        report('two separate service workers (/rahl/ and /rahl-staging/)', sorted(regs) == ['/rahl-staging/', '/rahl/'], regs)
        # back to live: everything intact, offline works
        await pg.goto(O + '/rahl/#mushaf'); await boot(pg); await pg.reload(); await boot(pg); await pg.wait_for_timeout(800)
        ks2 = await pg.evaluate("caches.keys()")
        report('live caches intact after staging ran (shell + downloaded recitation)', all(k in ks2 for k in caches_before) and await pg.evaluate("caches.open('noor-audio-v1').then(c=>c.match('https://everyayah.com/data/Alafasy_128kbps/001001.mp3')).then(r=>!!r)"), ks2)
        report('live app still shows its own position (page 77)', '٧٧' in await pg.inner_text('#mMeta'))
        await ctx.set_offline(True)
        await pg.reload(); await boot(pg); await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(500)
        report('live app opens offline after staging ran', await pg.evaluate("document.querySelectorAll('#stage .ln').length") > 0)
        await pg.goto(O + '/rahl-staging/#mushaf'); await boot(pg); await pg.wait_for_timeout(600)
        report('staging opens offline', await pg.evaluate("document.querySelectorAll('#stage .ln').length") > 0)
        await ctx.set_offline(False)
        # staging: fonts, banner, diagnostics
        await pg.goto(O + '/rahl-staging/#home'); await boot(pg)
        fonts = await pg.evaluate("""async()=>{await document.fonts.ready;const out={};for(const [f,s] of [['Hafs','بِسۡمِ'],['Amiri','سورة'],['IBM Plex Sans Arabic','الرئيسية'],['Inter','2026']]){const l=await document.fonts.load(`16px "${f}"`,s);out[f]=l.length>0&&l.every(x=>x.status==='loaded')}return out}""")
        report('fonts load from the app itself (Quran + UI)', all(fonts.values()), fonts)
        report('staging banner visible', 'نسخة تجريبية' in await pg.inner_text('body'))
        await pg.screenshot(path='/tmp/stg-home.png')
        await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(700); await pg.screenshot(path='/tmp/stg-mushaf.png')
        await pg.evaluate("location.hash='diag'"); await pg.wait_for_function("document.querySelectorAll('#diagBox .card').length>5", timeout=30000)
        diag = await pg.inner_text('#diagBox'); await pg.screenshot(path='/tmp/stg-diag.png', full_page=False)
        bad = [l for l in diag.split('\n') if l.startswith('✗')]
        report('diagnostics page renders all groups', all(g in diag for g in ['الإصدار', 'Service Worker', 'الاتصال', 'التخزين', 'المصحف', 'الخطوط', 'مشغّل الصوت', 'Supabase']))
        print('   diag ✗ lines (sandbox has no internet to EveryAyah/Supabase):', bad)
        await pg.click('#dgCopy'); await pg.wait_for_timeout(200)
        report('field tests listed (10)', diag.count('الخطوات:') == 10, diag.count('الخطوات:'))
        report('no page errors', not errs, errs[:3])
        await ctx.close()
    srv.terminate(); sys.exit(0 if ok_all else 1)
asyncio.run(main())
