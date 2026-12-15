# Upgrade test: a device running the OLD deployed version upgrades to the NEW build without losing data.
# Usage: python3 tests/upgrade.py <old_dir> <new_dir> <served_dir>   (serve <served_dir> on :8765 with Cache-Control: no-cache)
import asyncio,shutil,json,sys
OLD,NEW,SERVED=sys.argv[1:4]
from playwright.async_api import async_playwright
U='http://localhost:8765/'
async def main():
  async with async_playwright() as p:
    ctx=await p.chromium.launch_persistent_context(SERVED+'.profile',headless=True)
    pg=ctx.pages[0] if ctx.pages else await ctx.new_page()
    await pg.goto(U); await pg.wait_for_timeout(2500)
    v0=await pg.evaluate("navigator.serviceWorker.controller?'controlled':'no'")
    await pg.evaluate("""async()=>{const s=JSON.parse(localStorage.getItem('noor.v1')||'{}');s.page=77;s.bm=(s.bm||[]);s.bm.push(1234);localStorage.setItem('noor.v1',JSON.stringify(s));
      const c=await caches.open('noor-audio-v1');await c.put('https://everyayah.com/data/Alafasy_128kbps/001001.mp3',new Response('X'));}""")
    await pg.reload(); await pg.wait_for_timeout(1500)
    before=await pg.evaluate("[localStorage.getItem('noor.v1'),caches.keys()]")
    before_keys=await pg.evaluate("caches.keys()")
    # swap served files to the new build
    shutil.rmtree(SERVED); shutil.copytree(NEW,SERVED,copy_function=shutil.copy)
    await pg.reload(); await pg.wait_for_timeout(3000); await pg.reload(); await pg.wait_for_timeout(2500)
    after=await pg.evaluate("localStorage.getItem('rahl.v1')")
    noor_left=await pg.evaluate("caches.keys().then(ks=>Object.keys(localStorage).filter(k=>k.startsWith('noor')).concat(ks.filter(k=>k.startsWith('noor'))))")
    print('noor leftovers (keys/caches):',noor_left or 'none')
    bk=await pg.evaluate("localStorage.getItem('rahl.v1.backup')")

    backup_ok=bool(bk) and json.loads(json.loads(bk)['raw'])==json.loads(before[0])
    print('backup of pre-upgrade data:',backup_ok)
    keys=await pg.evaluate("caches.keys()")
    audio=await pg.evaluate("caches.open('rahl-audio-v1').then(c=>c.match('https://everyayah.com/data/Alafasy_128kbps/001001.mp3')).then(r=>!!r)")
    swv=await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>fetch(r.active.scriptURL,{cache:'no-store'})).then(r=>r.text()).then(t=>t.match(/VERSION=.([^'\"]+)/)[1])")
    newcode=await pg.evaluate("!!document.querySelector('script[type=module]')")
    s0=json.loads(before[0]); s1=json.loads(after)
    print('old SW controlled:',v0); print('caches before:',before_keys); print('caches after :',keys)
    print('new code running:',newcode,'| SW version:',swv)
    print('page/bookmarks before:',s0.get('page'),s0.get('bm'),'after:',s1.get('page'),s1.get('bm'))
    print('downloaded audio kept:',audio)
    lost=[k for k in s0 if k!='_t' and s1.get(k)!=s0[k]]  # every stored value kept; new keys may only add defaults
    print('stored values lost or changed:',lost or 'none','| keys added:',sorted(set(s1)-set(s0)))
    ok=backup_ok and not noor_left and newcode and audio and s0.get('page')==s1.get('page')==77 and s1.get('bm')==s0.get('bm') and not lost and not any(k.startswith('rahl-shell-2026') for k in keys)
    print('UPGRADE', 'PASS' if ok else 'FAIL')
    await ctx.close()
    sys.exit(0 if ok else 1)
asyncio.run(main())
