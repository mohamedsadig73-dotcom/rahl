"""Privacy and data control, end to end in Chromium against a built app (production or staging build).
- the privacy page and the account-page section
- prayer notifications: the place is rounded on the device before it is sent; the notice is shown
- sync: the prayer place / coordinates are never uploaded, and an old server copy holding them is not adopted
- «حذف الحساب»: failure leaves everything as it was; success removes the account (and, if chosen, this device's data)
- «مسح بياناتي من هذا الجهاز»: removes the app's keys, sign-in and downloads, turns notifications off, keeps other sites' keys,
  and a change saved just before cannot write the data back
No real Supabase or push service is used: the Supabase client is replaced by a fake (the app loads it only if
window.supabase is missing), and the browser's push subscription is simulated as in notify_ui.py.
Usage: python3 tests/privacy.py http://localhost:8765/"""
import asyncio, json, re, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
# Fake Supabase. State lives in localStorage keys the app never touches (zz.*), except the session, which uses the
# Supabase key pattern sb-…-auth-token on purpose: erasing the device must remove it.
FAKE_SB = r"""(()=>{
  const J=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}}, S=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  const log=(x)=>{const c=J('zz.calls',[]);c.push(x);S('zz.calls',c)};
  const SK='sb-fake-auth-token', user=()=>J(SK,null);
  let cb=null;
  window.supabase={createClient:()=>({
    auth:{
      getSession:async()=>({data:{session:user()?{user:user()}:null}}),
      onAuthStateChange:(f)=>{cb=f;return{data:{subscription:{unsubscribe(){}}}}},
      signOut:async()=>{log({fn:'signOut'});localStorage.removeItem(SK);cb&&cb('SIGNED_OUT',null);return{error:null}},
      signInWithOtp:async()=>({error:null})},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>{log({fn:'read'});return{data:J('zz.row',null),error:null}}})})}),
    rpc:async(fn,args)=>{log({fn,args});
      if(fn==='rahl_push'){const row=J('zz.row',null),rev=(row?row.rev:0)+1;S('zz.row',{data:args.p_data,rev});return{data:rev,error:null}}
      if(fn==='rahl_delete_me'){if(J('zz.failDelete',false))return{data:null,error:{message:'network'}};localStorage.removeItem('zz.row');return{data:null,error:null}}
      return{data:null,error:{message:'unknown rpc'}}}
  })};
})()"""
FAKE_PUSH = """(()=>{const ep='https://fcm.googleapis.com/fcm/send/TEST-ENDPOINT';
  const mk=()=>({endpoint:ep,toJSON(){return{endpoint:ep,keys:{p256dh:'B'+'x'.repeat(86),auth:'y'.repeat(22)}}},unsubscribe:async()=>{localStorage.removeItem('zz.sub');return true}});
  PushManager.prototype.getSubscription=async function(){return localStorage.getItem('zz.sub')?mk():null};
  PushManager.prototype.subscribe=async function(){localStorage.setItem('zz.sub','1');return mk()};})()"""
GPS = {'mode': 'gps', 'name': 'موقعي', 'lat': 25.2854, 'lng': 51.5311, 'tz': 'Asia/Qatar', 'method': 'Qatar', 'madhab': 'Shafi'}
ok_all = True
def check(n, ok, ev=''):
    global ok_all; ok_all &= bool(ok); print(('PASS ' if ok else 'FAIL ') + n + (f'  [{ev}]' if ev != '' else ''), flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chromium')
        ctx = await b.new_context(viewport={'width': 400, 'height': 860}, bypass_csp=True)
        await ctx.grant_permissions(['notifications'], origin=re.match(r'https?://[^/]+', BASE).group(0))
        await ctx.add_init_script(FAKE_SB); await ctx.add_init_script(FAKE_PUSH)
        rpc_calls = []
        async def fn(route): await route.fulfill(status=200, json={'vapid': 'BK49Aj6M7OGvjX_ur8bkcR8Hm5bQx6nQ3Xb8m9oPbGzQ3vY6yQ2r1P0fGx9KcA1Ue3K2v5qX7Zt1Lw6nB4jR8sE'}, headers={'Access-Control-Allow-Origin': '*'})
        async def rpc(route):
            rpc_calls.append((route.request.url.rsplit('/', 1)[1], json.loads(route.request.post_data or '{}'))); await route.fulfill(status=200, json='ok', headers={'Access-Control-Allow-Origin': '*'})
        await ctx.route('**/functions/v1/rahl-notify', fn)
        await ctx.route('**/rest/v1/rpc/rahl_notify_*', rpc)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        ready = lambda: pg.wait_for_function("!document.getElementById('load')", timeout=20000)
        await pg.goto(BASE + '#account'); await ready()
        staging = 'rahlstg' in (await (await pg.request.get(BASE + 'sw.js')).text())
        key = 'rahlstg.v1' if staging else 'rahl.v1'
        akey = 'rahlstg-audio-v1' if key.startswith('rahlstg') else 'rahl-audio-v1'
        async def seed(extra=None, signed=False, row=None):
            st = {'v': 2, '_t': 1000, 'page': 7, 'bm': [5, 9], 'fav': [1], 'notes': {'5': 'ملاحظتي'}, 'mem': [], 'log': {}, 'ct': {}, 'pr': GPS}
            st.update(extra or {})
            await pg.evaluate("([k,s,signed,row])=>{localStorage.clear();localStorage.setItem(k,JSON.stringify(s));if(signed)localStorage.setItem('sb-fake-auth-token',JSON.stringify({id:'u1',email:'t@example.com'}));if(row)localStorage.setItem('zz.row',JSON.stringify(row))}", [key, st, signed, row])
            await pg.reload(); await ready(); await pg.wait_for_timeout(600)
        calls = lambda: pg.evaluate("JSON.parse(localStorage.getItem('zz.calls')||'[]')")

        # 1. privacy section and page
        await seed()
        check('account page: privacy section with a link to the policy', await pg.is_visible('#privSec') and await pg.get_attribute('#privSec a.privlink', 'href') == 'privacy.html')
        r = await pg.request.get(BASE + 'privacy.html')
        txt = await r.text()
        check('privacy.html is served and says the location is not synced', r.ok and 'سياسة الخصوصية' in txt and 'عدا إعدادات الصلاة والموقع' in txt)
        sw_list = await pg.evaluate("caches.keys().then(ks=>Promise.all(ks.map(k=>caches.open(k).then(c=>c.keys()).then(rs=>rs.map(r=>r.url))))).then(a=>a.flat().some(u=>u.endsWith('/privacy.html')))")
        check('privacy.html is precached for offline reading', sw_list)

        # 2. notifications: notice + rounded place
        await pg.goto(BASE + '#prayer'); await ready(); await pg.wait_for_timeout(500)
        check('notifications: the data notice is shown before enabling, with the policy link', await pg.is_visible('#nPriv') and 'نحو كيلومتر' in await pg.inner_text('#nPriv'))
        await pg.click('#nToggle'); await pg.wait_for_function("document.getElementById('nState').textContent.includes('مفعّلة على')", timeout=8000)
        save = [c for c in rpc_calls if c[0] == 'rahl_notify_save']
        sp = save[-1][1]['p'] if save else {}
        check('enable: the place is sent rounded to 2 decimals (25.29, 51.53), never the stored 25.2854', sp.get('lat') == 25.29 and sp.get('lng') == 51.53, (sp.get('lat'), sp.get('lng')))

        # 3. sync never uploads the place; an old server copy with another place is not adopted
        old = {'data': {'_t': 999999, 'bm': [77], 'ct': {}, 'pr': {'mode': 'gps', 'lat': 40.7128, 'lng': -74.006, 'tz': 'America/New_York', 'method': 'NorthAmerica'}}, 'rev': 3}
        await seed(signed=True, row=old)
        await pg.goto(BASE + '#account'); await ready(); await pg.wait_for_timeout(1500)
        c = await calls(); pushes = [x for x in c if x['fn'] == 'rahl_push']
        up = pushes[-1]['args']['p_data'] if pushes else {}
        check('sync ran and uploaded the merged data (bookmarks from both sides)', bool(pushes) and set(up.get('bm', [])) >= {5, 9, 77}, up.get('bm'))
        check('upload has no prayer settings and no coordinates', 'pr' not in up and '25.28' not in json.dumps(up) and '40.71' not in json.dumps(up))
        pr = await pg.evaluate("k=>JSON.parse(localStorage.getItem(k)).pr", key)
        check('this device keeps its own place (Doha GPS), not the old server copy (New York)', pr and pr.get('lat') == 25.2854 and pr.get('tz') == 'Asia/Qatar', pr and pr.get('tz'))

        # 4. delete account: failure changes nothing
        await pg.evaluate("localStorage.setItem('zz.failDelete','true')")
        await pg.click('#delAsk'); await pg.click('#delDo'); await pg.wait_for_timeout(800)
        check('delete fails: error shown, still signed in, data kept', 'تعذّر حذف الحساب' in await pg.inner_text('#toast') and await pg.is_visible('#sbOut')
              and await pg.evaluate("k=>JSON.parse(localStorage.getItem(k)).bm.length", key) >= 2 and await pg.evaluate("!!localStorage.getItem('zz.row')"))
        # 5. delete account: success, keep this device's data
        await pg.evaluate("localStorage.removeItem('zz.failDelete')")
        await pg.click('#delDo'); await pg.wait_for_timeout(800)
        c = await calls()
        check('delete succeeds: server function called, account row gone, signed out', any(x['fn'] == 'rahl_delete_me' for x in c) and any(x['fn'] == 'signOut' for x in c)
              and not await pg.evaluate("!!localStorage.getItem('zz.row')") and await pg.is_visible('#sbGo'))
        check('…and this device keeps its data (not chosen to erase)', await pg.evaluate("k=>JSON.parse(localStorage.getItem(k)).notes['5']", key) == 'ملاحظتي')
        # 6. delete account + erase this device
        await seed(signed=True, row={'data': {'_t': 1, 'ct': {}}, 'rev': 1})
        await pg.click('#delAsk'); await pg.check('#delLocal'); await pg.click('#delDo')
        await pg.wait_for_function("document.getElementById('toast').textContent.includes('حُذف حسابك')", timeout=8000); await pg.wait_for_timeout(300)
        st = await pg.evaluate("k=>JSON.parse(localStorage.getItem(k)||'{}')", key)
        check('delete + erase: account gone, signed out, notes and bookmarks gone from this device', not await pg.evaluate("!!localStorage.getItem('zz.row')")
              and not await pg.evaluate("!!localStorage.getItem('sb-fake-auth-token')") and not (st.get('notes') or {}) and not st.get('bm'), (st.get('bm'), st.get('notes')))

        # 7. erase this device, with notifications on, a download, another site's key and a change saved just before
        await seed()
        await pg.evaluate("localStorage.setItem('zz.sub','1')")
        await pg.evaluate("k=>{const n={on:true,endpoint:'https://fcm.googleapis.com/fcm/send/TEST-ENDPOINT',prefs:{}};localStorage.setItem(k+'.notify',JSON.stringify(n));localStorage.setItem(k+'.adhan','{\"on\":true}');localStorage.setItem('other.site','keep me')}", key)
        await pg.evaluate("a=>caches.open(a).then(c=>c.put('https://everyayah.com/data/test/001001.mp3',new Response('x')))", akey)
        await pg.reload(); await ready(); await pg.wait_for_timeout(400)
        rpc_calls.clear()
        await pg.goto(BASE + '#account'); await ready()
        await pg.click('#wipeAsk')
        check('erase: asks first in the page (no browser dialog), lists what goes', await pg.is_visible('#wipeBox') and 'لا يمكن التراجع' in await pg.inner_text('#wipeBox'))
        await pg.evaluate("document.querySelector('#themeSeg [data-t=dark]').click()")  # a change saved just before erasing
        await pg.click('#wipeDo')
        await pg.wait_for_function("document.getElementById('toast').textContent.includes('مُسحت بياناتك')", timeout=8000)
        await pg.wait_for_timeout(500)
        keys = await pg.evaluate("Object.keys(localStorage)")
        st = await pg.evaluate("k=>JSON.parse(localStorage.getItem(k)||'{}')", key)
        check('erase: bookmarks, notes and the saved-just-before theme are gone', not st.get('bm') and not (st.get('notes') or {}) and st.get('theme') in (None, 'auto'), (st.get('bm'), st.get('theme')))
        left = await pg.evaluate("k=>[localStorage.getItem(k+'.notify'),localStorage.getItem(k+'.adhan')]", key)
        check('erase: notification and adhan settings gone, server entry removed', not any(v and '"on":true' in v for v in left)
              and any(c[0] == 'rahl_notify_remove' for c in rpc_calls) and not await pg.evaluate("!!localStorage.getItem('zz.sub')"), [c[0] for c in rpc_calls])
        check('erase: downloaded recitations removed', not await pg.evaluate("a=>caches.open(a).then(c=>c.match('https://everyayah.com/data/test/001001.mp3')).then(r=>!!r)", akey))
        check("erase: another site's key is untouched", await pg.evaluate("localStorage.getItem('other.site')") == 'keep me')
        await pg.goto(BASE + '#mushaf'); await ready(); await pg.wait_for_timeout(500)
        check('after erasing the app still works (mushaf page shown)', await pg.evaluate("document.querySelectorAll('#v-mushaf .ln, #v-mushaf .aya, #v-mushaf [data-a]').length") > 0)
        check('no page errors', not errs, errs[:2])
        await b.close()
    print('ALL PASS' if ok_all else 'SOME FAILED'); sys.exit(0 if ok_all else 1)

asyncio.run(main())
