"""In-app adhan: settings card, offline copy through the service worker, preview, playing at prayer time, a tapped
notification (URL and service-worker message), and the adhan field on at-time pushes.
cdn.aladhan.com is unreachable here, so its files are served from tests/adhan_tone.mp3 (20 s) (service-worker requests included).
Usage: python3 tests/adhan.py http://localhost:8765/"""
import asyncio, json, os, re, sys, time
os.environ['PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS'] = '1'
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
ORIGIN = re.match(r'https?://[^/]+', BASE).group(0)
TONE = open(os.path.join(os.path.dirname(__file__), 'adhan_tone.mp3'), 'rb').read()
ok_all = True
def check(n, ok, ev=''):
    global ok_all; ok_all &= bool(ok); print(('PASS ' if ok else 'FAIL ') + n + (f'  [{ev}]' if ev != '' else ''), flush=True)

async def context(p, b, hits, clock=None):
    ctx = await b.new_context(viewport={'width': 400, 'height': 860}, bypass_csp=True)
    async def cdn(route):
        hits.append(route.request.url.rsplit('/', 1)[1]); await route.fulfill(status=200, body=TONE, headers={'Content-Type': 'audio/mpeg', 'Access-Control-Allow-Origin': '*'})
    await ctx.route('https://cdn.aladhan.com/**', cdn)
    await ctx.grant_permissions(['notifications'], origin=ORIGIN)
    if clock: await ctx.clock.install(time=clock)
    return ctx

async def ready(pg, url):
    await pg.goto(url); await pg.wait_for_function("!document.getElementById('load')", timeout=20000)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chromium', args=['--autoplay-policy=no-user-gesture-required'])
        hits = []; ctx = await context(p, b, hits); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await ready(pg, BASE + '#prayer'); await pg.wait_for_function("navigator.serviceWorker.controller", timeout=20000)
        await pg.reload(); await pg.wait_for_function("!document.getElementById('load')"); await pg.wait_for_timeout(400)
        check('card: off by default, choices hidden, nothing downloaded', not await pg.is_checked('#adOn') and not await pg.is_visible('#adBody') and hits == [])
        await pg.check('#adOn'); await pg.wait_for_function("document.getElementById('adState').textContent.includes('محفوظ')", timeout=10000)
        opts = await pg.evaluate("[[...document.querySelectorAll('#adMain option')].map(o=>o.value+'='+o.textContent),[...document.querySelectorAll('#adFajr option')].map(o=>o.value)]")
        check('on: six recordings listed with Arabic names, Fajr = same by default', len(opts[0]) == 6 and opts[0][0] == 'a9=مشاري راشد العفاسي (أذان ٣)' and opts[1][0] == 'same' and len(opts[1]) == 7, opts[0][:2])
        cached = lambda: pg.evaluate("caches.open('rahl-audio-v1').then(c=>c.keys()).then(ks=>ks.map(k=>k.url.split('/').pop()).filter(u=>!/^\\d/.test(u)))")
        check('the chosen adhan is saved on the device', await cached() == ['a9.mp3'], await cached())
        await pg.select_option('#adFajr', 'a1'); await pg.wait_for_function("document.getElementById('adState').textContent.includes('محفوظ')", timeout=10000); await pg.wait_for_timeout(300)
        check('separate Fajr adhan: also saved', sorted(await cached()) == ['a1.mp3', 'a9.mp3'])
        await pg.click('#adMainP'); await pg.wait_for_timeout(500)
        check('preview plays (button turns to stop)', (await pg.inner_text('#adMainP')) == '■')
        await pg.click('#adMainP'); await pg.wait_for_timeout(200)
        check('preview stops', (await pg.inner_text('#adMainP')) == '▶')
        # offline: the saved file plays with the network cut
        n0 = len(hits); await ctx.set_offline(True); await pg.click('#adFajrP'); await pg.wait_for_timeout(600)
        check('offline: saved Fajr adhan still plays, nothing fetched', (await pg.inner_text('#adFajrP')) == '■' and len(hits) == n0)
        await pg.click('#adFajrP'); await ctx.set_offline(False)
        # a tapped notification (new window): ?adhan=fajr&t=now
        await ready(pg, BASE + f'?adhan=fajr&t={int(time.time()*1000)}#prayer'); await pg.wait_for_timeout(700)
        bar = await pg.evaluate("(()=>{const b=document.getElementById('adhanBar');return b&&!b.hidden?[abTitle.textContent,abSub.textContent,abBtn.textContent]:null})()")
        check('tap → Fajr adhan by the Fajr muezzin, with a stop button', bar == ['أذان الفجر', 'أحمد النفيس', '■ إيقاف'], bar)
        ms = await pg.evaluate("(()=>{const m=navigator.mediaSession.metadata;return m?[m.title,m.artist,m.album,m.artwork.map(a=>a.src.split('/').pop()).join()]:null})()")
        check('media notification: app icon, prayer and muezzin', ms == ['أذان الفجر', 'أحمد النفيس', 'رَحْل', 'icon-192.png,icon-512.png'], ms)
        lay = await pg.evaluate("(()=>{const t=abTitle.getBoundingClientRect(),s=abSub.getBoundingClientRect();return s.top>=t.bottom-1})()")
        check('bar: muezzin on its own line under the title', lay)
        check('the query is removed from the address', await pg.evaluate("location.search") == '' and await pg.evaluate("location.hash") == '#prayer')
        await pg.click('#abBtn'); await pg.wait_for_timeout(200)
        check('stop hides the bar and releases the media notification', await pg.evaluate("document.getElementById('adhanBar').hidden && navigator.mediaSession.metadata===null"))
        await ready(pg, BASE + f'?adhan=fajr&t={int(time.time()*1000)}#prayer'); await pg.wait_for_timeout(500)
        check('the same prayer does not play twice', await pg.evaluate("document.getElementById('adhanBar')?.hidden!==false"))
        await ready(pg, BASE + f'?adhan=isha&t={int(time.time()*1000) - 3600_000}#prayer'); await pg.wait_for_timeout(500)
        check('an hour-old notification stays silent', await pg.evaluate("document.getElementById('adhanBar')?.hidden!==false"))
        await pg.evaluate("navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{type:'rahl-adhan',prayer:'maghrib',t:Date.now()}}))"); await pg.wait_for_timeout(500)
        check('tap with the app already open (service-worker message) → Maghrib adhan', await pg.evaluate("abTitle.textContent") == 'أذان المغرب' and not await pg.evaluate("adhanBar.hidden"))
        await pg.click('#abBtn')
        # the service worker keeps the adhan field of an at-time push and builds the tap URL
        cdp = await ctx.new_cdp_session(pg); regs = []
        cdp.on('ServiceWorker.workerRegistrationUpdated', lambda e: regs.extend(e['registrations']))
        await cdp.send('ServiceWorker.enable'); await pg.wait_for_timeout(500)
        rid = next((r['registrationId'] for r in regs if not r.get('isDeleted')), None)
        await cdp.send('ServiceWorker.deliverPushMessage', {'origin': ORIGIN, 'registrationId': rid, 'data': json.dumps({'title': 'العصر ٢:٤٠ م', 'body': 'حان الآن وقت صلاة العصر', 'tag': 'rahl-asr', 'adhan': 'asr'})})
        await pg.wait_for_timeout(800)
        nd = await pg.evaluate("navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(ns=>ns.map(n=>n.data))")
        check('push with adhan → notification data carries prayer and time', bool(nd) and nd[-1].get('adhan') == 'asr' and abs(nd[-1].get('t', 0) - time.time()*1000) < 60000, nd)
        # at prayer time with the app open: compute today's Asr in Doha, then open the app 30 s after it
        asr = await pg.evaluate("(()=>{const m=adhan.CalculationMethod.Qatar();m.madhab=adhan.Madhab.Shafi;const d=new Date(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Qatar'}).format(new Date())+'T00:00');return new adhan.PrayerTimes(new adhan.Coordinates(25.2854,51.531),d,m).asr.getTime()})()")
        await pg.goto(BASE + '#diag'); await pg.wait_for_function("document.getElementById('diagBox').innerText.includes('رفع الأذان')", timeout=15000)
        dg = await pg.inner_text('#diagBox')
        check('diagnostics shows the adhan settings and the offline copy', 'الفجر: أحمد النفيس' in dg and 'محفوظ ✓' in dg)
        state = await ctx.storage_state(); await ctx.close()
        ctx2 = await b.new_context(viewport={'width': 400, 'height': 860}, bypass_csp=True, storage_state=state)
        await ctx2.route('https://cdn.aladhan.com/**', lambda r: r.fulfill(status=200, body=TONE, headers={'Content-Type': 'audio/mpeg', 'Access-Control-Allow-Origin': '*'}))
        await ctx2.clock.install(time=(asr - 20000) / 1000)  # Python takes seconds
        pg2 = await ctx2.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await ready(pg2, BASE + '#home'); await pg2.wait_for_timeout(300)
        check('before Asr: silent', await pg2.evaluate("document.getElementById('adhanBar')?.hidden!==false"))
        await pg2.clock.run_for(40000); await pg2.wait_for_timeout(600)
        t2 = await pg2.evaluate("(()=>{const b=document.getElementById('adhanBar');return b&&!b.hidden?[abTitle.textContent,abSub.textContent]:null})()")
        check('Asr time comes with the app open (any page) → Asr adhan by the main muezzin', t2 == ['أذان العصر', 'مشاري راشد العفاسي (أذان ٣)'], t2)
        await pg2.reload(); await pg2.wait_for_function("!document.getElementById('load')"); await pg2.wait_for_timeout(500)
        check('reopening inside the window does not repeat it', await pg2.evaluate("document.getElementById('adhanBar')?.hidden!==false"))
        check('no page errors', not errs, errs[:3])
        await b.close()
    print('ALL PASS' if ok_all else 'SOME FAILED'); sys.exit(0 if ok_all else 1)

asyncio.run(main())
