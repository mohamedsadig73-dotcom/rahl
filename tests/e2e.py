"""Rahl end-to-end test suite (Playwright / Chromium).
Run: python3 e2e.py [base_url]   (default http://localhost:8765/)
Every test prints PASS/FAIL with evidence. Nothing is reported as passing unless it was executed.
Audio: requests to everyayah.com are intercepted and answered with a real short MP3 (tone.mp3), so the
player logic (sequence, basmala, repeat, range end, error skip) runs for real; the remote server itself is NOT tested here."""
import asyncio, json, sys, os, re
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
TONE = open(os.path.join(os.path.dirname(__file__), 'tone.mp3'), 'rb').read()
results = []
def check(name, ok, evidence=''):
    results.append((name, bool(ok), evidence)); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{evidence}]' if evidence else ''), flush=True)

BROWSER = os.environ.get('BROWSER', 'chromium')  # chromium | webkit
CSP_META = re.compile(r'<meta http-equiv="Content-Security-Policy"[^>]*>')

async def _strip_csp(route):
    # WebKit ignores bypass_csp for a <meta> CSP; for the test harness only, serve the page without it (T28 keeps it)
    if route.request.resource_type != 'document':
        return await route.fallback()
    r = await route.fetch()
    await route.fulfill(response=r, body=CSP_META.sub('', await r.text()))

async def new_page(b, w=400, h=860, tz='Asia/Qatar', **kw):
    bypass = kw.pop('bypass_csp', True)
    ctx = await b.new_context(viewport={'width': w, 'height': h}, timezone_id=tz, bypass_csp=bypass, **kw)
    if bypass and BROWSER == 'webkit':
        await ctx.route('**/*', _strip_csp)
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    return ctx, pg

async def boot(pg, hash='home', state=None):
    await pg.goto(BASE + '#' + hash)
    if state is not None:
        await pg.wait_for_timeout(400)  # let the app's own pending save (250 ms debounce) land first
        await pg.evaluate("s=>localStorage.setItem('rahl.v1',JSON.stringify(s))", state); await pg.reload()
    await pg.wait_for_function("!document.getElementById('load')", timeout=20000)
    # secondary settings sit in collapsible groups (details.more); open them as a user would before using them
    await pg.evaluate("document.querySelectorAll('details.more').forEach(d=>{d.open=true})"); await pg.wait_for_timeout(50)

async def main():
    async with async_playwright() as p:
        b = await (p.webkit.launch() if BROWSER == 'webkit' else p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']))
        print('browser:', BROWSER, b.version)

        # ---------- 1. boot + integrity ----------
        ctx, pg = await new_page(b)
        await boot(pg, 'account')
        txt = await pg.inner_text('#checks')
        marks = re.findall(r'[✓✗]', txt)
        check('T01 boot: all in-app integrity checks pass (114/6236/604/15 lines/juz/sajda/SHA-256)', marks and all(m == '✓' for m in marks), f'{marks.count("✓")}/{len(marks)}')

        # ---------- 2. mushaf pages: 15 lines ----------
        bad = []
        for n in [1, 2, 3, 50, 77, 106, 255, 300, 582, 600, 604]:
            await boot(pg, 'mushaf', {'page': n})
            lines = await pg.evaluate("document.querySelectorAll('#lines > .ln, #lines > .sh').length")
            if (n > 2 and lines != 15) or (n <= 2 and lines != 8): bad.append((n, lines))
        check('T02 mushaf: page layout line counts (15; 8 on pages 1-2) for 11 sample pages', not bad, str(bad) or 'ok')
        over = await pg.evaluate("Math.max(...[...document.querySelectorAll('#lines .ln')].map(l=>l.scrollWidth-l.clientWidth))")
        check('T03 mushaf: no line overflows its width (page 604, 400px)', over <= 1, f'max overflow {over}px')

        # ---------- 3. navigation ----------
        await boot(pg, 'mushaf', {'page': 10})
        await pg.click('#pNext'); a = await pg.input_value('#pRange')
        await pg.keyboard.press('ArrowRight'); b2 = await pg.input_value('#pRange')
        check('T04 navigation: next button and arrow key', a == '11' and b2 == '10', f'{a},{b2}')

        # ---------- 4. search ----------
        await pg.click('#mIndex'); await pg.fill('#ixQ', '2:255'); await pg.wait_for_timeout(400)
        await pg.click('#ixL [data-a]'); await pg.wait_for_timeout(500)
        meta = await pg.inner_text('#mMeta')
        check('T05 search: "2:255" opens page 42', '٤٢' in meta, meta)
        await pg.click('#mIndex'); await pg.fill('#ixQ', '٢:٢٥٥'); await pg.wait_for_timeout(400)
        await pg.click('#ixL [data-a]'); await pg.wait_for_timeout(500)
        meta = await pg.inner_text('#mMeta')
        check('T29 search with Arabic-Indic digits: "٢:٢٥٥" opens page 42', '٤٢' in meta, meta)
        await pg.click('#mIndex'); await pg.fill('#ixQ', 'الرحمن الرحيم'); await pg.wait_for_timeout(2500)
        cnt = await pg.inner_text('#ixL .tag')
        check('T06 search: text "الرحمن الرحيم" finds 6 ayahs', cnt.startswith('٦ '), cnt)
        await pg.keyboard.press('Escape')

        # ---------- 5. ayah actions persist + XSS ----------
        await boot(pg, 'mushaf', {'page': 3})
        await pg.click('#stage .w[data-a="13"]'); await pg.click('[data-x="bm"]'); await pg.wait_for_timeout(200)
        await pg.click('[data-x="note"]'); await pg.fill('#noteTxt', '<img src=x onerror="window.__xss=1">تدبر'); await pg.click('#noteSave')
        await pg.keyboard.press('Escape'); await pg.reload(); await pg.wait_for_function("!document.getElementById('load')")
        await pg.goto(BASE + '#account'); await pg.wait_for_timeout(500)
        st = await pg.evaluate("JSON.parse(localStorage.getItem('rahl.v1'))")
        notes_html = await pg.inner_html('#aNotes'); xss = await pg.evaluate('window.__xss||0')
        check('T07 bookmark + note persist across reload', 13 in st["bm"] and "13" in st["notes"], f"bm={st['bm']}")
        check('T08 note HTML is escaped (no script execution)', xss == 0 and '&lt;img' in notes_html, f'xss={xss}')
        check('T09 change stamps recorded for sync (bm:13, notes:13)', "bm:13" in st.get("ct", {}) and "notes:13" in st.get("ct", {}), str(list(st.get('ct', {}).keys())[:4]))

        # ---------- 6. backup restore is validated ----------
        await pg.click('#bkShow')
        await pg.fill('#bkTxt', json.dumps({'rahl': 1, 'page': 9999, 'bm': [5, -1, 'x', 99999], 'notes': {'7': 'ok', 'bad': 1}, 'hSur': 'evil', 'theme': '<script>'}))
        await pg.click('#bkDo'); await pg.wait_for_timeout(300)
        st2 = await pg.evaluate("JSON.parse(localStorage.getItem('rahl.v1'))")
        check('T10 backup restore rejects invalid values (page, bm, hSur, theme)', st2['page'] != 9999 and st2['bm'] == [5] and st2.get('hSur') != 'evil' and st2.get('theme') != '<script>', f"page={st2['page']} bm={st2['bm']}")
        check('T11 backup restore keeps valid values (note 7)', st2['notes'].get('7') == 'ok')

        # ---------- 7. tafsir ----------
        await boot(pg, 'mushaf', {'page': 42})
        await pg.click('#stage .w[data-a="261"]'); await pg.click('[data-x="taf"]'); await pg.wait_for_timeout(1500)
        ik = await pg.inner_text('#tTx')
        await pg.click('#tTabs [data-k="sa"]'); await pg.wait_for_timeout(1200); sa = await pg.inner_text('#tTx')
        await pg.click('#tTabs [data-k="mu"]'); await pg.wait_for_timeout(1200); mu = await pg.inner_text('#tTx')
        plain = lambda t: re.sub('[\u064B-\u0652\u0670]', '', t)
        check('T12 tafsir: Ibn Kathir, Al-Sa\'di, Al-Muyassar load for 2:255', 'الكرسي' in plain(ik) and '٢٥٥' in sa and 'الحي' in plain(mu), f'{len(ik)}/{len(sa)}/{len(mu)} chars')
        await pg.keyboard.press('Escape')

        # ---------- 8. audio engine (served tone) ----------
        fails = {}
        async def audio_route(route):
            u = route.request.url
            if u.endswith('/114002.mp3'): fails[u] = fails.get(u, 0) + 1; await route.fulfill(status=404, body='nope'); return
            await route.fulfill(status=200, body=TONE, headers={'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*'})
        await ctx.route('https://everyayah.com/**', audio_route)
        # each ayah that starts playing: the player's 'rahl:segment' event (stream and per-file modes)
        HOOK = "()=>{window.__seq=[];const a=document.getElementById('au');if(!a.__h){a.__h=1;a.addEventListener('rahl:segment',e=>window.__seq.push(String(e.detail).split('/').pop()))}document.getElementById('toast').textContent=''}"
        DONE = "()=>document.getElementById('toast').textContent.includes('اكتملت التلاوة')"
        async def play_range(sur, frm=None, to=None, rep='1'):
            await pg.evaluate(HOOK)
            await pg.click(f'#pRep [data-v="{rep}"]'); await pg.select_option('#lSur', str(sur)); await pg.wait_for_timeout(100)
            if frm: await pg.fill('#lFrom', str(frm)); await pg.fill('#lTo', str(to)); await pg.dispatch_event('#lTo', 'change')
            await pg.click('#aPlay')
            try: await pg.wait_for_function(DONE, timeout=30000)
            except Exception:
                st = await pg.evaluate("()=>{const a=document.getElementById('au');return {seq:window.__seq,src:(a.src||'').slice(0,40),t:a.currentTime,rs:a.readyState,ns:a.networkState,paused:a.paused,err:a.error&&a.error.code,buf:[...Array(a.buffered.length).keys()].map(i=>[a.buffered.start(i),a.buffered.end(i)]),toast:document.getElementById('toast').textContent,MS:!!(window.ManagedMediaSource||window.MediaSource),mp3:!!(window.ManagedMediaSource||window.MediaSource)&&(window.ManagedMediaSource||window.MediaSource).isTypeSupported('audio/mpeg')}}")
                print(f'AUDIO-STUCK sur={sur} {frm}-{to} rep={rep}: {st}', flush=True); raise
            return await pg.evaluate('window.__seq')
        await boot(pg, 'listen', {'page': 604, 'ayah': 6230})
        seq = await play_range(111)
        check('T13 audio: Al-Ikhlas plays basmala then ayahs 1→4 in order', seq == ['001001.mp3', '112001.mp3', '112002.mp3', '112003.mp3', '112004.mp3'], ','.join(seq))
        seq2 = await play_range(112, 1, 2, rep='2')
        check('T15 audio: repeat ×2 over range 113:1-2 (basmala once, each ayah twice, stops at 2)', seq2 == ['001001.mp3', '113001.mp3', '113001.mp3', '113002.mp3', '113002.mp3'], ','.join(seq2))
        seq3 = await play_range(113, 1, 3)
        check('T16 audio: a permanently missing file is retried, then skipped; playback continues', '114002.mp3' not in seq3 and seq3[-1] == '114003.mp3' and fails.get('https://everyayah.com/data/Alafasy_128kbps/114002.mp3', 0) >= 2, ','.join(seq3) + f' failures={list(fails.values())}')
        await pg.evaluate(HOOK); await pg.click('#pRep [data-v="1"]')
        await pg.select_option('#lRec', 'Husary_128kbps'); await pg.select_option('#lSur', '108'); await pg.click('#aPlay'); await pg.wait_for_function(DONE, timeout=30000)
        hus = await pg.evaluate("performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('everyayah')).slice(-1)[0]||''")
        check('T14 audio: reciter switch changes the file path (Husary, 109:x)', 'Husary_128kbps/109' in hus, hus.rsplit('/data/', 1)[-1])
        await pg.select_option('#lRec', 'Alafasy_128kbps')
        await boot(pg, 'mushaf', {'page': 604, 'mode': 'page'})
        await pg.evaluate(HOOK)
        await pg.click('#stage .w[data-a="6230"]'); await pg.click('[data-x="play"]')
        await pg.wait_for_function("window.__seq.length>=2", timeout=10000); await pg.wait_for_timeout(150)
        hl = await pg.evaluate("[...new Set([...document.querySelectorAll('#stage .w.play')].map(e=>e.dataset.a))]")
        mini = await pg.evaluate("!document.getElementById('mini').hidden")
        check('T17 audio: the playing ayah is highlighted in the mushaf and the mini player shows', len(hl) == 1 and mini, f'highlighted ayah={hl} mini={mini}')
        await pg.click('#mStop')

        # ---------- 9. prayer times ----------
        await boot(pg, 'prayer', {'pr': {'mode': 'city', 'city': 0, 'name': 'الدوحة', 'lat': 25.2854, 'lng': 51.531, 'tz': 'Asia/Qatar', 'method': 'Qatar', 'madhab': 'Shafi'}})
        q = await pg.inner_text('#qDeg')
        check('T18 qibla from Doha = 253°', q.startswith('٢٥٣'), q)
        rows = await pg.evaluate("document.querySelectorAll('#prTab tr').length")
        check('T19 prayer table has 30 days + header', rows == 31, str(rows))

        # ---------- 10. khatma ----------
        await boot(pg, 'home', {'page': 1})
        await pg.click('#khBtn'); await pg.click('#khD [data-d="30"]'); await pg.click('#khStart'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        t1 = await pg.inner_text('#khBox')
        await boot(pg, 'mushaf', {**(await pg.evaluate("JSON.parse(localStorage.getItem('rahl.v1'))")), 'page': 1, 'mode': 'page'})
        await pg.wait_for_timeout(4400); await pg.click('#pNext'); await pg.wait_for_timeout(4400)
        await pg.goto(BASE + '#home'); await pg.wait_for_timeout(400)
        t2 = await pg.inner_text('#khBox')
        check('T20 khatma: daily wird computed (21 pages for 30 days)', '٢١' in t1, t1.replace('\n', ' ')[:60])
        check('T21 khatma: reading pages 1-2 counts toward today', '٢ / ٢١' in t2 or '٢ /' in t2, t2.replace('\n', ' ')[:60])

        # ---------- 11. hifz plan ----------
        await boot(pg, 'hifz', {'mem': []})
        await pg.click('#hpGo'); await pg.wait_for_timeout(300)
        p1 = await pg.inner_text('#hPlan')
        await pg.click('#hpDone'); await pg.wait_for_timeout(300)
        st3 = await pg.evaluate("JSON.parse(localStorage.getItem('rahl.v1'))")
        check('T22 hifz plan: first portion is An-Nas 1-5 (back direction, 5 ayahs)', 'الآيات ١–٥' in p1 and '٦٠٤' in p1, p1[:40].replace('\n', ' '))
        check('T23 hifz plan: completing marks 5 ayahs memorized', sorted(st3['mem']) == list(range(6230, 6235)), str(sorted(st3['mem'])))

        # ---------- 12. responsive / overflow ----------
        over_list = []
        for w in (360, 768, 1280):
            c2, p2 = await new_page(b, w=w)
            for v in ('home', 'mushaf', 'listen', 'hifz', 'account', 'prayer'):
                await boot(p2, v)
                ov = await p2.evaluate('document.documentElement.scrollWidth-innerWidth')
                if ov > 1: over_list.append((w, v, ov))
            await c2.close()
        check('T24 responsive: no horizontal scroll on 6 screens × 3 widths', not over_list, str(over_list) or 'ok')

        # ---------- 13. dark theme ----------
        c3, p3 = await new_page(b, color_scheme='dark')
        await boot(p3, 'mushaf', {'page': 3})
        bg = await p3.evaluate("getComputedStyle(document.body).backgroundColor"); fg = await p3.evaluate("getComputedStyle(document.querySelector('.lines')).color")
        check('T25 dark theme: dark background, light Quran text', bg != 'rgb(248, 245, 236)' and fg != 'rgb(26, 26, 22)', f'bg={bg} text={fg}')
        await c3.close()

        check('T26 no uncaught JavaScript errors during the run', not pg.errs, '; '.join(pg.errs[:3]))
        c5, p5 = await new_page(b, bypass_csp=False)
        await p5.goto(BASE + '#home'); await p5.wait_for_timeout(2500)
        evalr = await p5.evaluate("()=>new Promise(r=>{document.addEventListener('securitypolicyviolation',e=>r('blocked:'+e.violatedDirective),{once:true});const i=new Image();i.src='https://example.com/x.png';setTimeout(()=>r('allowed'),3000)})")
        okboot = await p5.evaluate("()=>!document.getElementById('load')")
        check('T28 security: CSP active (request to an unlisted host blocked) and app boots under it', evalr.startswith('blocked') and okboot and not p5.errs, f'eval={evalr} booted={okboot} errors={p5.errs[:1]}')
        await c5.close()
        await ctx.close()

        # ---------- 14. offline (service worker) ----------
        c4, p4 = await new_page(b, service_workers='allow')
        await boot(p4, 'home')
        ready = await p4.evaluate("navigator.serviceWorker.ready.then(()=>new Promise(r=>setTimeout(()=>r(!!navigator.serviceWorker.controller),1500)))")
        if not ready: await p4.reload(); await p4.wait_for_timeout(1500); ready = await p4.evaluate('!!navigator.serviceWorker.controller')
        await c4.set_offline(True)
        try:
            await p4.goto(BASE + '#mushaf'); await p4.wait_for_function("!document.getElementById('load')", timeout=15000)
            lines = await p4.evaluate("document.querySelectorAll('#lines .ln').length")
            check('T27 offline: app and mushaf open with no network (service worker)', ready and lines > 0, f'controlled={ready} lines={lines}')
        except Exception as e:
            check('T27 offline: app and mushaf open with no network (service worker)', False, str(e)[:80])
        await c4.close(); await b.close()

    passed = sum(1 for r in results if r[1]); print(f'\n{passed}/{len(results)} passed')
    json.dump([{'test': n, 'pass': ok, 'evidence': ev} for n, ok, ev in results], open(os.path.join(os.path.dirname(__file__), 'results.json'), 'w'), ensure_ascii=False, indent=1)

asyncio.run(main())
