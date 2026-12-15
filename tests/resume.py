"""Auto-resume after an interruption (features/audio/resume.ts wired in features/audio/ui.js).

Recitation audio is a real MP3 (tone.mp3 repeated so one ayah lasts several seconds) served for every
everyayah.com request. Interruptions are simulated as the platform would cause them:
  system : the element is paused from outside the app (as Android/iOS do for a phone call)
  route  : the same, with an audio device change at that moment (headphones unplugged)
  network: the connection drops, the recitation fails, then the connection returns
What this cannot show: how a real phone call or a real Bluetooth disconnect behaves — that needs a device.
Usage: python3 tests/resume.py http://localhost:8765/
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
BROWSER = os.environ.get('BROWSER', 'chromium')
LONG = open(os.path.join(os.path.dirname(__file__), 'tone.mp3'), 'rb').read() * 12
ok_all = True
def check(name, ok, ev=''):
    global ok_all; ok_all &= bool(ok); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{ev}]' if ev else ''), flush=True)

async def setup(p):
    b = await getattr(p, BROWSER).launch(args=['--autoplay-policy=no-user-gesture-required'] if BROWSER == 'chromium' else [])
    ctx = await b.new_context(viewport={'width': 400, 'height': 860}, bypass_csp=True)
    state = {'offline': False}
    async def audio(route):
        if state['offline']: await route.abort('internetdisconnected'); return
        await route.fulfill(status=200, body=LONG, headers={'Content-Type': 'audio/mpeg', 'Access-Control-Allow-Origin': '*'})
    await ctx.route('https://everyayah.com/**', audio)
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.goto(BASE + '#home'); await pg.wait_for_function("!document.getElementById('load')", timeout=20000)
    await pg.evaluate("localStorage.setItem('rahl.v1',JSON.stringify({ayah:6225,audio:{bas:false}}))"); await pg.reload()
    await pg.wait_for_function("!document.getElementById('load')", timeout=20000)
    return b, ctx, pg, state

LOG = "()=>JSON.parse(localStorage.getItem('rahl.v1.audiolog')||'[]').filter(l=>/interrupt|resume/.test(l)).map(l=>l.replace(/^\\S+ /,''))"
PLAYING = "()=>{const a=document.getElementById('au');return !a.paused && a.currentTime>0}"

async def start(pg):
    await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(300)
    await pg.click('#mPlay'); await pg.wait_for_function(PLAYING, timeout=15000); await pg.wait_for_timeout(800)

async def main():
    async with async_playwright() as p:
        # 1. system interruption (phone call) → resumes when the listener returns
        b, ctx, pg, _ = await setup(p)
        await start(pg)
        t0 = await pg.evaluate("document.getElementById('au').currentTime")
        await pg.evaluate("document.getElementById('au').pause()")           # the platform pauses, not the app
        await pg.wait_for_timeout(1200)
        icon = await pg.evaluate("document.getElementById('mPP').innerHTML.includes('M8 5v14')")
        check('system: an outside pause shows the player as paused', icon)
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")   # listener back in the app
        await pg.wait_for_timeout(600)
        t1 = await pg.evaluate("document.getElementById('au').currentTime"); playing = await pg.evaluate(PLAYING)
        check('system: playback resumes on return, from where it stopped (not from the start)', playing and t1 >= t0, f't0={t0:.1f} t1={t1:.1f}')
        check('system: logged in #diag', (await pg.evaluate(LOG))[-2:] == ['interrupt system', 'resume system ← visible'], await pg.evaluate(LOG))

        # 2. the listener's own pause is never undone
        await pg.click('#mPP'); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(600)
        check("listener's pause: stays paused on return", await pg.evaluate("document.getElementById('au').paused"))

        # 3. headphones unplugged → no auto-resume
        await pg.click('#mPP'); await pg.wait_for_function(PLAYING, timeout=8000)
        await pg.evaluate("navigator.mediaDevices.dispatchEvent(new Event('devicechange'));document.getElementById('au').pause()")
        await pg.wait_for_timeout(1200)
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(600)
        check('route (headphones unplugged): stays paused, says why', await pg.evaluate("document.getElementById('au').paused")
              and 'السماعة' in await pg.inner_text('#toast'), await pg.inner_text('#toast'))
        # device change arriving just after the pause also counts
        await pg.click('#mPP'); await pg.wait_for_function(PLAYING, timeout=8000)
        await pg.evaluate("document.getElementById('au').pause()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("navigator.mediaDevices.dispatchEvent(new Event('devicechange'))")
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(600)
        check('route detected late (device change after the pause): still no auto-resume', await pg.evaluate("document.getElementById('au').paused"))

        # 4. stop clears everything
        await pg.click('#mStop'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(600)
        check('stop: nothing resumes afterwards', await pg.evaluate("document.getElementById('au').paused"))
        check('no page errors (1–4)', not pg.errs, pg.errs[:2])
        await b.close()

        # 5. network drop → resumes when the connection returns
        b, ctx, pg, state = await setup(p)
        await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(300)
        state['offline'] = True; await ctx.set_offline(True)
        await pg.click('#mPlay'); await pg.wait_for_timeout(3000)
        failed = await pg.evaluate("!document.getElementById('lNotice').hidden || document.getElementById('toast').textContent.includes('تعذّر')")
        check('network: offline start fails with a message', failed, await pg.inner_text('#toast'))
        state['offline'] = False; await ctx.set_offline(False)
        try: await pg.wait_for_function(PLAYING, timeout=10000); back = True
        except Exception: back = False
        check('network: playback resumes by itself when the connection returns', back, await pg.inner_text('#toast'))
        check('network: logged in #diag', any(l.startswith('resume network') for l in await pg.evaluate(LOG)), await pg.evaluate(LOG))
        check('no page errors (5)', not pg.errs, pg.errs[:2])
        await b.close()
    sys.exit(0 if ok_all else 1)

asyncio.run(main())
