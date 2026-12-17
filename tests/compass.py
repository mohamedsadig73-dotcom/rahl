"""Qibla compass (redesign): direction, short-way rotation across north, alignment, stop.
The heading is fed as deviceorientationabsolute events (what Android Chrome sends); a real sensor needs a device.
Usage: python3 tests/compass.py http://localhost:8765/"""
import asyncio, re, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
ok_all = True
def check(n, ok, ev=''):
    global ok_all; ok_all &= bool(ok); print(('PASS ' if ok else 'FAIL ') + n + (f'  [{ev}]' if ev != '' else ''), flush=True)
FEED = "hd=>{for(let i=0;i<60;i++){const e=new Event('deviceorientationabsolute');Object.assign(e,{absolute:true,alpha:(360-hd)%360});dispatchEvent(e)}}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 400, 'height': 860}, bypass_csp=True)
        await ctx.grant_permissions(['accelerometer', 'gyroscope', 'magnetometer'], origin=re.match(r'https?://[^/]+', BASE).group(0))
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(BASE + '#prayer'); await pg.wait_for_function("!document.getElementById('load')"); await pg.wait_for_timeout(500)
        check('static: bearing 253° from Doha, no turn hint before the compass starts', (await pg.inner_text('#qDeg')).startswith('٢٥٣') and await pg.evaluate("document.getElementById('qTurn').hidden"))
        check('static: dial has 72 ticks and 4 Arabic cardinal points', await pg.evaluate("document.querySelectorAll('#qTicks line').length") == 72
              and await pg.evaluate("[...document.querySelectorAll('#qTicks text')].map(t=>t.textContent).slice(0,4).join('')") == 'شقجغ')
        await pg.click('#qCompass'); await pg.wait_for_timeout(200)
        rot = lambda: pg.evaluate("parseFloat((document.getElementById('rose').style.transform.match(/-?[\\d.]+/)||[0])[0])")
        await pg.evaluate(FEED, 200); await pg.wait_for_timeout(200)
        t = await pg.inner_text('#qTurn')
        check('heading 200°: "turn right 53°"', 'يميناً' in t and '٥٣' in t, t)
        await pg.evaluate(FEED, 300); await pg.wait_for_timeout(200)
        check('heading 300°: "turn left 47°"', 'يساراً' in await pg.inner_text('#qTurn'), await pg.inner_text('#qTurn'))
        await pg.evaluate(FEED, 253); await pg.wait_for_timeout(200)
        check('heading 253°: aligned (gold ring + "facing the qibla")', await pg.evaluate("document.getElementById('dial').classList.contains('aligned')") and 'باتجاه القبلة' in await pg.inner_text('#qTurn'))
        await pg.evaluate(FEED, 358); await pg.wait_for_timeout(150); r1 = await rot()
        await pg.evaluate(FEED, 2); await pg.wait_for_timeout(150); r2 = await rot()
        check('crossing north turns the dial the short way (≈4°, not ≈356°)', abs(r2 - r1) < 10, f'{r1:.1f}→{r2:.1f}')
        await pg.evaluate("(()=>{const e=new Event('deviceorientation');Object.assign(e,{webkitCompassHeading:100,webkitCompassAccuracy:40});for(let i=0;i<5;i++)dispatchEvent(e)})()"); await pg.wait_for_timeout(200)
        check('iOS poor accuracy (40°): calibration hint shown', not await pg.evaluate("document.getElementById('qCal').hidden"))
        await pg.click('#qCompass'); await pg.wait_for_timeout(200)
        check('stop: dial back to north-up, hints hidden, button says start',
              await pg.evaluate("document.getElementById('rose').style.transform===''&&document.getElementById('qTurn').hidden&&document.getElementById('qCal').hidden") and 'تشغيل' in await pg.inner_text('#qCompass'))
        await pg.evaluate(FEED, 90); await pg.wait_for_timeout(200)
        check('stopped compass ignores the sensor', await pg.evaluate("document.getElementById('rose').style.transform===''"))
        check('no page errors', not errs, errs[:2])
        await b.close()
    sys.exit(0 if ok_all else 1)
asyncio.run(main())
