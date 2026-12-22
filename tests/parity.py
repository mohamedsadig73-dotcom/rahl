# Differential test: the same scenarios on the current version (OLD) and the new build (NEW); outputs must be identical.
# Usage: python3 tests/parity.py http://localhost:8771/ http://localhost:8772/
import asyncio, re, json, sys, os, hashlib, datetime
from playwright.async_api import async_playwright
OLD, NEW = sys.argv[1], sys.argv[2]
TONE = open(os.path.join(os.path.dirname(__file__), 'tone.mp3'), 'rb').read()
NOW = datetime.datetime(2026, 12, 15, 5, 0, tzinfo=datetime.timezone.utc)  # 08:00 in Doha
SEED = {'page': 3, 'ayah': 13, 'bm': [13, 262], 'fav': [7], 'notes': {'13': 'ملاحظة'}, 'mem': list(range(6222, 6236)),
        'log': {'2026-12-14': [1, 2], '2026-12-15': [3]}, 'goal': 5, 'recent': [1, 17], 'theme': 'light', 'hSur': 113,
        'kh': {'start': '2026-12-10', 'from': 1, 'days': 30, 'read': [1, 2, 3, 4, 5], 'log': {'2026-12-15': 2}},
        'hp': {'start': 6230, 'dir': 'back', 'amt': '3'}, 'srs': {}, 'ct': {'bm:13': [1, 1]}, 'v': 2, '_t': 1}
H = lambda s: hashlib.sha256(s.encode()).hexdigest()[:16]

async def page_for(b, base, state):
    ctx = await b.new_context(viewport={'width': 400, 'height': 860}, timezone_id='Asia/Qatar', bypass_csp=True, service_workers='block')
    await ctx.clock.set_fixed_time(NOW)
    async def au(route): await route.fulfill(status=200, body=TONE, headers={'Content-Type': 'audio/mpeg', 'Access-Control-Allow-Origin': '*'})
    await ctx.route('https://everyayah.com/**', au)
    await ctx.route('https://fonts.googleapis.com/**', lambda r: r.abort()); await ctx.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    # the new build keeps secondary settings in collapsible groups (details.more): open them on every load, as a user
    # would before using them, so the same controls are exercised and compared in both builds
    await ctx.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('details.more').forEach(d=>{d.open=true}))")
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.goto(base + '#home'); await pg.wait_for_function("!document.getElementById('load')", timeout=30000)
    if state is not None:
        await pg.evaluate("s=>{localStorage.clear();localStorage.setItem('noor.v1',JSON.stringify(s))}", state); await pg.reload()
        await pg.wait_for_function("!document.getElementById('load')", timeout=30000)
    return ctx, pg

async def stored(pg):
    await pg.evaluate("dispatchEvent(new Event('pagehide'))"); await pg.wait_for_timeout(50)
    s = json.loads(await pg.evaluate("localStorage.getItem((localStorage.getItem('rahl.v1')!==null?'rahl.v1':'noor.v1'))") or 'null')
    if s: s.pop('_t', None)
    return s

async def scenario(b, base):
    out = {}
    ctx, pg = await page_for(b, base, SEED)
    # 1. every screen: visible text
    for v in ['home', 'mushaf', 'listen', 'hifz', 'account', 'prayer']:
        await pg.evaluate(f"location.hash='{v}'"); await pg.wait_for_timeout(500)
        # the new build keeps secondary settings in collapsible groups: open them so their content is compared too
        await pg.evaluate("document.querySelectorAll('details.more').forEach(d=>{d.open=true})"); await pg.wait_for_timeout(150)
        # #notifySec / #adhanSec (prayer notifications and in-app adhan, Dec 2026) are new: it has no counterpart in the old build; tests/notify_ui.py covers it
        # #privSec (privacy and erasing data, 22 Dec 2026) is new too; tests/privacy.py covers it
        txt = await pg.evaluate(f"(()=>{{const e=document.getElementById('v-{v}'),ns=[...e.querySelectorAll('#notifySec,#adhanSec,#privSec')];ns.forEach(n=>n.style.display='none');const t=e.innerText;ns.forEach(n=>n.style.display='');return t}})()")
        out[f'screen:{v}'] = txt if v != 'account' else '\n'.join(l for l in txt.split('\n') if 'م.ب' not in l)
    # 2. mushaf: all 604 pages, page mode (rendered HTML of the lines) + flow mode sample
    await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(300)
    pages = await pg.evaluate("""async()=>{const out=[];const key=document.querySelector('#mMeta').textContent;
      // go to page 1
      for(let k=0;k<5;k++)document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
      for(let p=1;p<=604;p++){out.push(document.querySelector('#mMeta').textContent+'|'+document.querySelector('#stage').innerHTML);
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));}
      return out}""")
    out['mushaf:pages'] = len(set(p.split('|')[0] for p in pages))
    # The surah header's decoration was redesigned (feature/surah-header-a, Dec 2026); compare the page without it,
    # and the surah name inside every header separately, so the Quran text and layout stay strictly checked.
    out['mushaf:html'] = H(''.join(re.sub(r'<div class="sh">.*?</div>', '<SH>', p, flags=re.S) for p in pages))
    out['mushaf:surah-names'] = H('|'.join(n for p in pages for n in re.findall(r'سُورَةُ [^<]+', p)))
    out['mushaf:page42'] = pages[41].split('|')[0]
    # 3. search (index sheet), Arabic and Western digits, names, text
    res = {}
    for q in ['٢:٢٥٥', '2:255', '١١٤', '114', 'ص ٣٠٠', 'صفحة 300', 'البقرة', 'الكهف', 'الرحمن الرحيم', 'ٱلۡحَمۡدُ لِلَّهِ', 'xyz']:
        await pg.click('#mIndex'); await pg.fill('#ixQ', q); await pg.wait_for_timeout(2600 if q[0] in 'ٱالx' else 500)
        res[q] = await pg.inner_text('#ixL'); await pg.keyboard.press('Escape')
    out['search'] = res
    # 4. tafsir: three books, several ayahs (passage text + grouped ayahs)
    taf = {}
    for a in [0, 7, 261, 2000, 6235]:
        await pg.evaluate(f"s=>{{}}"); await pg.evaluate("location.hash='home'"); await pg.wait_for_timeout(200)
        await pg.evaluate(f"""()=>{{const K=localStorage.getItem('rahl.v1')!==null?'rahl.v1':'noor.v1';const s=JSON.parse(localStorage.getItem(K));s.ayah={a};localStorage.setItem(K,JSON.stringify(s))}}""")
        await pg.reload(); await pg.wait_for_function("!document.getElementById('load')")
        for k in ['ik', 'sa', 'mu']:
            await pg.click('#tafsirQk'); await pg.wait_for_timeout(200)
            await pg.click(f'#tTabs [data-k="{k}"]'); await pg.wait_for_function("document.querySelector('#tTx') && !document.querySelector('#tTx').textContent.includes('جارٍ')", timeout=10000)
            await pg.wait_for_timeout(150)
            taf[f'{a}:{k}'] = H(await pg.inner_html('#shB')); await pg.keyboard.press('Escape')
    out['tafsir'] = taf
    await ctx.close()
    # 5. recitation: request order for a surah, a range with repeat, another reciter
    ctx, pg = await page_for(b, base, {'page': 604, 'ayah': 6230})
    await pg.evaluate("location.hash='listen'"); await pg.wait_for_timeout(300)
    # old version: one 'playing' per ayah file; new version: the player's 'rahl:segment' event (also in stream mode)
    HOOK = "()=>{window.__seq=[];window.__seg=[];const a=document.getElementById('au');if(!a.__h){a.__h=1;a.addEventListener('playing',()=>window.__seq.push(a.src.split('/').slice(-2).join('/')));a.addEventListener('rahl:segment',e=>window.__seg.push(String(e.detail).split('/').slice(-2).join('/')))}}"
    DONE = "()=>document.getElementById('toast').textContent.includes('اكتملت التلاوة')"
    aud = {}
    for name, sur, frm, to, rep, rec in [('ikhlas', '111', None, None, '1', None), ('falaq-rep2', '112', 1, 2, '2', None), ('kawthar-husary', '107', None, None, '1', 'Husary_128kbps')]:
        await pg.evaluate(HOOK); await pg.evaluate("document.getElementById('toast').textContent=''")
        if rec: await pg.select_option('#lRec', rec)
        await pg.click(f'#pRep [data-v="{rep}"]'); await pg.select_option('#lSur', sur); await pg.wait_for_timeout(100)
        if frm: await pg.fill('#lFrom', str(frm)); await pg.fill('#lTo', str(to)); await pg.dispatch_event('#lTo', 'change')
        await pg.click('#aPlay'); await pg.wait_for_function(DONE, timeout=30000)
        aud[name] = await pg.evaluate('window.__seg.length?window.__seg:window.__seq')
    out['audio'] = aud
    out['audio:state'] = {k: v for k, v in (await stored(pg)).items() if k == 'audio'}
    await ctx.close()
    # 6. actions → resulting saved state: bookmark, note-free toggle, khatma page read, hifz portion done, goal change
    ctx, pg = await page_for(b, base, SEED)
    await pg.evaluate("location.hash='mushaf'"); await pg.wait_for_timeout(400)
    await pg.click('#mBm'); await pg.wait_for_timeout(100)
    await pg.evaluate("location.hash='home'"); await pg.wait_for_timeout(300)
    await pg.click('#gPlus'); await pg.wait_for_timeout(100)
    out['home:after'] = await pg.inner_text('#v-home')
    await pg.evaluate("location.hash='hifz'"); await pg.wait_for_timeout(400)
    out['hifz:plan'] = await pg.inner_text('#hPlan')
    st = await stored(pg)
    for k in ('ct',): st.pop(k, None)  # stamps carry the action time; compared separately
    out['state:after-actions'] = st
    await ctx.close()
    return out, pg.errs

def flat(d, p=''):
    if isinstance(d, dict):
        r = {}
        for k, v in d.items(): r.update(flat(v, f'{p}{k}.' if isinstance(v, dict) else f'{p}{k}'))
        return r
    return {p.rstrip('.'): d}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        old, e1 = await scenario(b, OLD); new, e2 = await scenario(b, NEW)
        await b.close()
    fo, fn = flat(old), flat(new)
    # Intended changes since legacy-v1 (deferred improvements, 15 Dec 2026). Applied to the OLD output as exact
    # text replacements, so any other difference on these screens still fails.
    INTENDED = {
        'screen:account': [('بياناتك محفوظة على هذا الجهاز فقط. المزامنة بين الأجهزة في مرحلة لاحقة.',
                            'بياناتك محفوظة على هذا الجهاز. سجّل الدخول في «المزامنة بين الأجهزة» لتنتقل معك إلى أجهزتك الأخرى.')],
        'screen:prayer': [('\nN\nE\nS\nW\n', '\nش\nق\nج\nغ\n٣٠\n٦٠\n١٢٠\n١٥٠\n٢١٠\n٢٤٠\n٣٠٠\n٣٣٠\n'),  # redesigned compass dial
                          ('ثم أدِر جسمك حتى يشير السهم الذهبي إلى الأعلى.', 'ثم استدر حتى تصل الكعبة إلى المؤشر الذهبي في الأعلى.')],
    }
    for k, reps in INTENDED.items():
        if isinstance(fo.get(k), str) and 'مرحلة لاحقة' in fo[k] or k == 'screen:prayer' and isinstance(fo.get(k), str) and '\nN\nE\nS\nW\n' in fo[k]:
            for a_, b_ in reps:
                assert a_ in fo[k], f'intended change not found in old {k}: {a_[:40]}'
                fo[k] = fo[k].replace(a_, b_)
    # Simplified layout (22 Dec 2026): the home tiles that repeated the bottom bar are gone, sections were reordered, and
    # secondary settings moved into collapsible groups with a title line. On these screens the lines are compared as a
    # multiset (order free) after removing exactly these lines; each listed line must be present, so anything else that
    # appears, disappears or changes still fails.
    TILES = ['اقرأ', 'المصحف بصفحاته', 'استمع', '٨ قرّاء، آية بآية', 'احفظ', 'تتبّع وراجع', 'ابن كثير · السعدي · الميسر']
    LAYOUT = {  # key: (lines only in the old build, lines only in the new build)
        'screen:home': (TILES, []), 'home:after': (TILES, []),
        'screen:listen': ([], ['خيارات التلاوة', 'التكرار، السرعة، مؤقت النوم، التحميل']),
        'screen:prayer': ([], ['طريقة الحساب والمذهب', 'قطر · العصر: الجمهور', '٣٠ يوماً']),
        'screen:hifz': ([], ['تدريب حرّ على سورة', 'سورة ' + json.load(open(os.path.join(os.path.dirname(__file__), '..', 'public', 'quran.json')))['S'][113][0]]),
        'screen:account': ([], ['عن النص والمصادر', 'سلامة النص ومصادر التفسير والتلاوة']),
    }
    for k, (gone, added) in LAYOUT.items():
        if not (isinstance(fo.get(k), str) and isinstance(fn.get(k), str)): continue
        lo, ln = fo[k].split('\n'), fn[k].split('\n')
        for x in gone: assert x in lo, f'{k}: expected removed line not in old build: {x}'; lo.remove(x)
        for x in added: assert x in ln, f'{k}: expected new line not in new build: {x}'; ln.remove(x)
        if sorted(lo) == sorted(ln): fo[k] = fn[k]  # same content, new layout
    rows = []
    for k in sorted(set(fo) | set(fn)):
        same = fo.get(k) == fn.get(k)
        rows.append((k, same))
        if not same: print(f'DIFF {k}\n  old: {str(fo.get(k))[:300]}\n  new: {str(fn.get(k))[:300]}')
    print(f'checked {len(rows)} outputs: {sum(s for _, s in rows)} identical, {sum(not s for _, s in rows)} different')
    print('page errors old:', e1, '| new:', e2)
    print('mushaf pages seen:', fo.get('mushaf:pages'), fn.get('mushaf:pages'), '| page 42 meta:', fn.get('mushaf:page42'))
    json.dump({'outputs': len(rows), 'different': [k for k, s in rows if not s], 'old': fo, 'new': fn}, open(os.path.join(os.path.dirname(__file__), 'parity.json'), 'w'), ensure_ascii=False, indent=1, default=str)
    sys.exit(0 if all(s for _, s in rows) and not e1 and not e2 else 1)
asyncio.run(main())
