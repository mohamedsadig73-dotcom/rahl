# 1) Service-worker updates A→B: one shell cache left, holding only B's files; user data and downloads kept; offline open serves B whole.
# 2) Offline while reading, then back online: same behaviour on OLD and NEW.
# Usage: python3 tests/sw_offline.py <old_dir> <new_dir> <newer_dir>   (serves on :8781 and :8782 itself)
import asyncio, json, sys, os, shutil, subprocess, re, time
from playwright.async_api import async_playwright
OLD, NEW, NEWER = sys.argv[1:4]
MODE = sys.argv[4] if len(sys.argv) > 4 else "all"
SERVE = os.path.join(os.path.dirname(__file__), 'serve.py')
W = '/tmp/rahl-sw'; ok_all = True
def report(name, ok, ev=''):
    global ok_all; ok_all &= bool(ok); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{ev}]' if ev else ''), flush=True)
def place(src, dst):
    shutil.rmtree(dst, ignore_errors=True); shutil.copytree(src, dst, copy_function=shutil.copy, ignore=shutil.ignore_patterns('.git'))
def deploy(src, dst):  # like the CI deploy: new files over the old, previous assets kept
    shutil.copytree(src, dst, copy_function=shutil.copy, ignore=shutil.ignore_patterns('.git'), dirs_exist_ok=True)
def core_of(d):
    t = open(os.path.join(d, 'sw.js')).read(); m = re.search(r"const CORE=(\[[^\]]*\])", t)
    return set(json.loads(m.group(1).replace("'", '"'))), re.search(r"VERSION=['\"]([^'\"]+)", t).group(1)
async def boot(pg):
    await pg.wait_for_function("!document.getElementById('load')", timeout=30000)
async def controlled(pg):
    for _ in range(20):
        if await pg.evaluate("!!navigator.serviceWorker.controller"): return True
        await pg.wait_for_timeout(300)
    return False

async def update_case(p, label, A, B, port, cc='no-cache'):
    d = f'{W}/{label}'; place(A, d)
    srv = subprocess.Popen(['python3', SERVE, str(port), d, cc]); time.sleep(.8)
    U = f'http://localhost:{port}/'
    ctx = await p.chromium.launch_persistent_context(f'{W}/{label}.profile', headless=True, bypass_csp=True)
    await ctx.route('https://fonts.g*/**', lambda r: r.abort())
    pg = ctx.pages[0]; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(U); await boot(pg); await pg.reload(); await boot(pg); await controlled(pg)
    await pg.evaluate("""async()=>{const n=localStorage.getItem('rahl.v1')!==null;const K=n?'rahl.v1':'noor.v1';const s=JSON.parse(localStorage.getItem(K)||'{}');s.page=77;s.bm=[1234,5];s.notes={'5':'ن'};s._t=Date.now();localStorage.setItem(K,JSON.stringify(s));
      await (await caches.open(n?'rahl-audio-v1':'noor-audio-v1')).put('https://everyayah.com/data/Alafasy_128kbps/001001.mp3',new Response('X'));
      await (await caches.open(n?'rahl-data-v1':'noor-data-v1')).put(location.origin+'/t/ik/1.json',new Response('{}'))}""")
    await pg.reload(); await boot(pg)
    before = json.loads(await pg.evaluate("localStorage.getItem('rahl.v1')||localStorage.getItem('noor.v1')"))
    place(B, d)                                           # deploy B
    # open the app the way a user does (a normal navigation, not a reload, which would bypass the HTTP cache)
    for _ in range(3): await pg.goto('about:blank'); await pg.goto(U); await boot(pg); await pg.wait_for_timeout(1200)
    core, ver = core_of(B)
    info = await pg.evaluate("""async()=>{const ks=await caches.keys();const sh=ks.filter(k=>k.startsWith('rahl-shell-')||k.startsWith('noor-shell'));
      const files={};for(const k of sh){files[k]=(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname.replace(/^\\//,'')||'./')}
      return {ks,files,scripts:[...document.scripts].map(s=>s.getAttribute('src')).filter(Boolean),
        audio:await (async()=>{for(const c of ['rahl-audio-v1','noor-audio-v1'])if(await caches.has(c)&&await (await caches.open(c)).match('https://everyayah.com/data/Alafasy_128kbps/001001.mp3'))return true;return false})(),
        tafsir:await (async()=>{for(const c of ['rahl-data-v1','noor-data-v1'])if(await caches.has(c)&&await (await caches.open(c)).match(location.origin+'/t/ik/1.json'))return true;return false})(),
        state:localStorage.getItem('rahl.v1')||localStorage.getItem('noor.v1'),swv:(await navigator.serviceWorker.getRegistration()).active.scriptURL}}""")
    shells = list(info['files'])
    report(f'{label}: exactly one shell cache, named for the new version', shells == [f'rahl-shell-{ver}'], shells)
    cached = set(info['files'].get(f'rahl-shell-{ver}', []))
    norm = lambda s: {x.lstrip('./') or './' for x in s}
    stray = norm(cached) - norm(core) - {'index.html'}
    missing = norm(core) - norm(cached)
    report(f'{label}: shell cache holds only the new build’s files (none left from the old one)', not stray and not missing, f'stray={sorted(stray)} missing={sorted(missing)}')
    on_disk = all(os.path.exists(os.path.join(B, s.lstrip('./'))) for s in info['scripts'])
    report(f'{label}: the page runs the new build’s scripts', on_disk, info['scripts'])
    after = json.loads(info['state'])
    keep = all(after.get(k) == before.get(k) for k in ('page', 'bm', 'notes'))
    report(f'{label}: reading position, bookmarks and notes kept', keep, f"page={after.get('page')} bm={after.get('bm')}")
    report(f'{label}: downloaded recitation and cached tafsir kept', info['audio'] and info['tafsir'])
    # offline open after the update: the cached page must match the cached scripts
    await ctx.set_offline(True); await pg.reload(); await boot(pg); await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(600)
    lines = await pg.evaluate("document.querySelectorAll('#stage .ln').length")
    off_scripts = await pg.evaluate("[...document.scripts].map(s=>s.getAttribute('src')).filter(Boolean)")
    report(f'{label}: offline after update opens the new version whole (page + scripts + Quran)', lines > 0 and off_scripts == info['scripts'], f'lines={lines}')
    report(f'{label}: no page errors', not errs, errs[:2])
    await ctx.close(); srv.terminate()

async def stale_cdn_case(p, A, B, port):
    label = 'stale CDN (new files, old index.html)'
    d = f'{W}/stale'; place(A, d)
    srv = subprocess.Popen(['python3', SERVE, str(port), d, 'no-cache']); time.sleep(.8)
    U = f'http://localhost:{port}/'
    ctx = await p.chromium.launch_persistent_context(f'{W}/stale.profile', headless=True, bypass_csp=True)
    await ctx.route('https://fonts.g*/**', lambda r: r.abort())
    pg = ctx.pages[0]; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(U); await boot(pg); await pg.reload(); await boot(pg); await controlled(pg)
    old_index = open(os.path.join(A, 'index.html'), 'rb').read()
    deploy(B, d)                                                   # deploy B (previous assets kept) …
    for f in ('index.html',): open(os.path.join(d, f), 'wb').write(old_index)   # … but the CDN still serves A's page
    opened = []
    for _ in range(3):
        await pg.goto('about:blank'); await pg.goto(U)
        try: await pg.wait_for_function("!document.getElementById('load')", timeout=8000); opened.append(True)
        except Exception: opened.append(False)
        await pg.wait_for_timeout(1500)
    report(f'{label}: app opens on every launch during the stale window', all(opened), opened)
    info = await pg.evaluate("""async()=>{const ks=(await caches.keys()).filter(k=>k.includes('-shell-'));const out={};
      for(const k of ks){const c=await caches.open(k);const r=await c.match('index.html');const h=r?await r.text():'';
        out[k]=[...h.matchAll(/assets\/[^"']+/g)].map(m=>m[0]).filter(a=>!a.endsWith('.css'))}
      return out}""")
    mixed = []
    for k, refs in info.items():
        names = {x for x in (await pg.evaluate(f"caches.open('{k}').then(c=>c.keys()).then(r=>r.map(x=>new URL(x.url).pathname.replace(/^\\//,'')))"))}
        mixed += [f'{k}: {r}' for r in refs if r not in names]
    report(f'{label}: no cache stores a page whose scripts it lacks', not mixed, mixed or list(info))
    await ctx.set_offline(True); await pg.goto('about:blank'); await pg.goto(U)
    try: await pg.wait_for_function("!document.getElementById('load')", timeout=8000); okoff = True
    except Exception: okoff = False
    report(f'{label}: app still opens offline', okoff, errs[:2])
    await ctx.set_offline(False)
    deploy(B, d)                                                   # CDN catches up
    for _ in range(3): await pg.goto('about:blank'); await pg.goto(U); await boot(pg); await pg.wait_for_timeout(1500)
    core, ver = core_of(B)
    ks = await pg.evaluate("caches.keys()")
    report(f'{label}: once the CDN serves the new page, the update completes', f'rahl-shell-{ver}' in ks and await pg.evaluate("[...document.scripts].map(s=>s.getAttribute('src')).filter(s=>s&&s.includes('assets/'))") == ['./' + s for s in core if s.startswith('assets/') and s.endswith('.js')], ks)
    await ctx.close(); srv.terminate()

async def offline_reading(p, label, A, port):
    d = f'{W}/off-{label}'; place(A, d)
    srv = subprocess.Popen(['python3', SERVE, str(port), d, 'no-cache']); time.sleep(.8)
    U = f'http://localhost:{port}/'
    ctx = await p.chromium.launch_persistent_context(f'{W}/off-{label}.profile', headless=True, bypass_csp=True)
    await ctx.route('https://fonts.g*/**', lambda r: r.abort())
    pg = ctx.pages[0]; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(U); await boot(pg); await pg.reload(); await boot(pg); await controlled(pg)
    await pg.evaluate("localStorage.setItem(localStorage.getItem('rahl.v1')!==null?'rahl.v1':'noor.v1',JSON.stringify({page:50,ayah:Number(318),_t:Date.now()}))"); await pg.reload(); await boot(pg)
    out = {}
    await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(400)
    await ctx.set_offline(True)                                            # connection drops while reading
    for _ in range(3): await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(150)
    out['meta after 3 pages offline'] = await pg.inner_text('#mMeta')
    await pg.click('#mBm'); await pg.wait_for_timeout(300)
    out['bookmark saved offline'] = json.loads(await pg.evaluate("localStorage.getItem('rahl.v1')||localStorage.getItem('noor.v1')")).get('bm')
    await pg.evaluate("document.getElementById('toast').textContent=''"); await pg.click('#mPlay'); await pg.wait_for_timeout(4000)
    out['recitation offline message'] = await pg.inner_text('#toast')
    await pg.evaluate("location.hash='home'"); await pg.wait_for_timeout(300); await pg.click('#tafsirQk'); await pg.wait_for_timeout(1500)
    out['tafsir offline'] = (await pg.inner_text('#tTx')).strip()[:80]
    await pg.keyboard.press('Escape')
    await pg.reload(); await boot(pg); await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(500)
    out['reload offline: page'] = await pg.inner_text('#mMeta')
    await ctx.set_offline(False)                                           # connection returns
    await pg.evaluate("location.hash='home'"); await pg.wait_for_timeout(300); await pg.click('#tafsirQk')
    await pg.wait_for_function("document.querySelector('#tTx') && document.querySelector('#tTx').textContent.trim().length>60 && !document.querySelector('#tTx').textContent.includes('جارٍ')", timeout=15000)
    out['tafsir back online (chars)'] = len((await pg.inner_text('#tTx')).strip()) > 60
    out['errors'] = errs
    await ctx.close(); srv.terminate()
    return out

async def main():
    shutil.rmtree(W, ignore_errors=True); os.makedirs(W)
    async with async_playwright() as p:
        if MODE == 'stale-cdn':
            await stale_cdn_case(p, NEW, NEWER, 8787); sys.exit(0 if ok_all else 1)
        if MODE == 'github-cache':  # GitHub Pages sends Cache-Control: max-age=600
            await update_case(p, 'new→newer with max-age=600', NEW, NEWER, 8786, 'max-age=600'); sys.exit(0 if ok_all else 1)
        if MODE == 'rollback':
            await update_case(p, 'rollback new→main', NEW, OLD, 8785); sys.exit(0 if ok_all else 1)
        await update_case(p, 'main→new', OLD, NEW, 8781)
        await update_case(p, 'new→newer', NEW, NEWER, 8782)
        await update_case(p, 'new→newer with max-age=600 (GitHub Pages)', NEW, NEWER, 8786, 'max-age=600')
        await stale_cdn_case(p, NEW, NEWER, 8787)
        o = await offline_reading(p, 'old', OLD, 8783); n = await offline_reading(p, 'new', NEW, 8784)
    for k in o:
        print(f"{'PASS' if o[k] == n[k] else 'FAIL'} offline/online same on main and new: {k} = {str(n[k])[:90]}" + ('' if o[k] == n[k] else f'  (main: {str(o[k])[:90]})'))
        if o[k] != n[k]: globals()['ok_all'] = False
    sys.exit(0 if ok_all else 1)
asyncio.run(main())
