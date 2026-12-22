"""Prayer notifications, app side: the settings card, what is sent to the server, and the service worker showing a push.
The browser's push subscription is simulated (the push service is unreachable here); the server calls are intercepted.
The push message is delivered to the real service worker through Chromium's DevTools protocol.
Usage: python3 tests/notify_ui.py http://localhost:8765/"""
import asyncio, json, re, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
VAPID = 'BK49Aj6M7OGvjX_ur8bkcR8Hm5bQx6nQ3Xb8m9oPbGzQ3vY6yQ2r1P0fGx9KcA1Ue3K2v5qX7Zt1Lw6nB4jR8sE'
FAKE = """(()=>{const ep='https://fcm.googleapis.com/fcm/send/TEST-ENDPOINT';let cur=sessionStorage.getItem('fakeSub')?1:null;const P=JSON.parse(sessionStorage.getItem('fakePush')||'{"subscribed":0,"unsubscribed":0,"key":null}');window.__push=P;const keepP=()=>sessionStorage.setItem('fakePush',JSON.stringify(P));
  const mk=()=>({endpoint:ep,toJSON(){return{endpoint:ep,keys:{p256dh:'B'+'x'.repeat(86),auth:'y'.repeat(22)}}},unsubscribe:async()=>{P.unsubscribed++;keepP();cur=null;sessionStorage.removeItem('fakeSub');return true}});if(cur)cur=null;
  PushManager.prototype.getSubscription=async function(){return sessionStorage.getItem('fakeSub')?(cur=cur||mk()):null};
  PushManager.prototype.subscribe=async function(o){P.subscribed++;P.key=o&&o.applicationServerKey&&o.applicationServerKey.length;keepP();sessionStorage.setItem('fakeSub','1');cur=mk();return cur};})()"""
ok_all = True
def check(n, ok, ev=''):
    global ok_all; ok_all &= bool(ok); print(('PASS ' if ok else 'FAIL ') + n + (f'  [{ev}]' if ev != '' else ''), flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chromium')
        ctx = await b.new_context(viewport={'width': 400, 'height': 860}, bypass_csp=True)
        await ctx.grant_permissions(['notifications'], origin=re.match(r'https?://[^/]+', BASE).group(0))
        await ctx.add_init_script(FAKE)
        calls = []
        async def fn(route):
            body = route.request.post_data or '{}'; calls.append(('fn', json.loads(body)))
            if json.loads(body).get('test'): await route.fulfill(status=200, json={'status': 201}, headers={'Access-Control-Allow-Origin': '*'})
            else: await route.fulfill(status=200, json={'vapid': VAPID}, headers={'Access-Control-Allow-Origin': '*'})
        async def rpc(route):
            calls.append((route.request.url.rsplit('/', 1)[1], json.loads(route.request.post_data or '{}'))); await route.fulfill(status=200, json='ok', headers={'Access-Control-Allow-Origin': '*'})
        await ctx.route('**/functions/v1/rahl-notify', fn)
        await ctx.route('**/rest/v1/rpc/rahl_notify_*', rpc)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(BASE + '#prayer'); await pg.wait_for_function("!document.getElementById('load')", timeout=20000)
        await pg.wait_for_function("navigator.serviceWorker.controller", timeout=20000)
        await pg.reload(); await pg.wait_for_function("!document.getElementById('load')"); await pg.wait_for_timeout(500)
        check('card: off by default, six rows with today\'s times, list hidden until enabled', (await pg.inner_text('#nState')) == 'غير مفعّلة' and await pg.is_hidden('#nList') and await pg.evaluate("document.querySelectorAll('#nList .nrow').length") == 6
              and await pg.evaluate("[...document.querySelectorAll('#nList .ntime')].filter(e=>e.textContent).length") == 6)
        check('test button hidden while off', not await pg.is_visible('#nTest'))
        check('sunrise is off by default, the five prayers on', await pg.evaluate("[...document.querySelectorAll('#nList input')].map(i=>i.dataset.k+':'+i.checked).join()") == 'fajr:true,sunrise:false,dhuhr:true,asr:true,maghrib:true,isha:true')
        await pg.click('#nToggle'); await pg.wait_for_function("document.getElementById('nState').textContent.includes('مفعّلة على')", timeout=8000)
        save = [c for c in calls if c[0] == 'rahl_notify_save']
        check('enable: subscribes with the server key (65 bytes) and saves the subscription', await pg.evaluate("window.__push.subscribed") == 1 and await pg.evaluate("window.__push.key") == 65 and len(save) == 1)
        sp = save[0][1]['p'] if save else {}
        check('saved: endpoint, keys, Doha, Qatar method, Shafi, prefs', sp.get('endpoint', '').endswith('TEST-ENDPOINT') and sp.get('tz') == 'Asia/Qatar' and sp.get('method') == 'Qatar' and sp.get('madhab') == 'Shafi'
              and sp.get('place') == 'الدوحة' and sp.get('prefs', {}).get('dhuhr') == {'on': True, 'before': 0}, {k: sp.get(k) for k in ['tz', 'method', 'place']})
        await pg.select_option('#nList select[data-k="asr"]', '10'); await pg.wait_for_timeout(1300)
        save = [c for c in calls if c[0] == 'rahl_notify_save']
        check('change "asr 10 min before": re-sent once', len(save) == 2 and save[-1][1]['p']['prefs']['asr'] == {'on': True, 'before': 10}, len(save))
        await pg.select_option('#prCity', '12'); await pg.wait_for_timeout(1300)  # Khartoum
        save = [c for c in calls if c[0] == 'rahl_notify_save']
        check('change city: re-sent with the new place, timezone and method', len(save) == 3 and save[-1][1]['p']['tz'] == 'Africa/Khartoum' and save[-1][1]['p']['method'] == 'Egyptian' and save[-1][1]['p']['place'] == 'الخرطوم', save[-1][1]['p'].get('tz'))
        await pg.reload(); await pg.wait_for_function("!document.getElementById('load')"); await pg.wait_for_timeout(1500)
        save = [c for c in calls if c[0] == 'rahl_notify_save']
        check('reload: still on, settings kept, nothing re-sent needlessly', 'مفعّلة على' in await pg.inner_text('#nState') and len(save) == 3
              and await pg.evaluate("document.querySelector('#nList select[data-k=\"asr\"]').value") == '10', len(save))
        await pg.click('#nTest'); await pg.wait_for_timeout(800)
        check('test alert: asks the server for this device only', any(c[0] == 'fn' and c[1].get('test', '').endswith('TEST-ENDPOINT') for c in calls) and 'تجريبي' in await pg.inner_text('#toast'))
        # the service worker shows a real push message
        cdp = await ctx.new_cdp_session(pg); regs = []
        cdp.on('ServiceWorker.workerRegistrationUpdated', lambda e: regs.extend(e['registrations']))
        await cdp.send('ServiceWorker.enable'); await pg.wait_for_timeout(500)
        origin = re.match(r'https?://[^/]+', BASE).group(0)
        rid = next((r['registrationId'] for r in regs if not r.get('isDeleted')), None)
        await cdp.send('ServiceWorker.deliverPushMessage', {'origin': origin, 'registrationId': rid, 'data': json.dumps({'title': 'حان الآن وقت صلاة الظهر', 'body': 'الدوحة · ١١:٣٠ ص', 'tag': 'rahl-dhuhr'})})
        await pg.wait_for_timeout(1200)
        shown = await pg.evaluate("navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(ns=>ns.map(n=>[n.title,n.body,n.tag,n.dir,(n.data||{}).url,n.badge]))")
        check('service worker shows the push as a notification (title, body, tag, RTL, opens the prayer page)', len(shown) == 1 and shown[0][0] == 'حان الآن وقت صلاة الظهر' and shown[0][1] == 'الدوحة · ١١:٣٠ ص'
              and shown[0][2] == 'rahl-dhuhr' and shown[0][3] == 'rtl' and shown[0][4].endswith('#prayer') and shown[0][5].endswith('/badge-96.png'), shown)
        await pg.click('#nToggle'); await pg.wait_for_timeout(800)
        check('disable: removed on the server and unsubscribed', any(c[0] == 'rahl_notify_remove' and c[1].get('p_endpoint', '').endswith('TEST-ENDPOINT') for c in calls)
              and await pg.evaluate("window.__push.unsubscribed") == 1 and await pg.inner_text('#nState') == 'غير مفعّلة')
        await pg.evaluate("location.hash='diag'"); await pg.wait_for_timeout(2500)
        t = await pg.inner_text('#v-diag')
        check('diagnostics shows the notifications section', 'تنبيهات الصلاة' in t and 'الإذن: مسموحة' in t)
        check('no page errors', not errs, errs[:2])
        await ctx.close()
        # iPhone, not installed: explained, not attempted
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, bypass_csp=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')
        await ctx.add_init_script(FAKE)
        pg = await ctx.new_page(); await pg.goto(BASE + '#prayer'); await pg.wait_for_function("!document.getElementById('load')"); await pg.wait_for_timeout(500)
        hint = await pg.inner_text('#nHint'); await pg.click('#nToggle'); await pg.wait_for_timeout(400)
        check('iPhone (not installed): explains "add to home screen" and does not subscribe', 'الشاشة الرئيسية' in hint and await pg.evaluate("window.__push.subscribed") == 0 and 'ثبّت' in await pg.inner_text('#toast'), hint)
        await b.close()
    sys.exit(0 if ok_all else 1)
asyncio.run(main())
