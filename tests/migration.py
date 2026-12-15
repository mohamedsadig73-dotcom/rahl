# noor.v1 → rahl.v1 migration: the same stored data opened by the current version (OLD) and the new build (NEW).
# After the same edit (goal +1 then -1), the saved state must be identical, with no lost or duplicated items;
# NEW must also keep an untouched copy (noor.v1.backup) and set aside unreadable data instead of overwriting it.
import asyncio, json, sys
from playwright.async_api import async_playwright
OLD, NEW = sys.argv[1], sys.argv[2]
FULL = {'page': 42, 'ayah': 262, 'mode': 'flow', 'bm': [262, 7, 0], 'fav': [1, 6235], 'mem': list(range(0, 7)), 'notes': {'262': 'آية الكرسي', '0': 'x' * 4000},
        'log': {'2026-12-14': [40, 41, 42], '2026-11-01': [1]}, 'goal': 10, 'recent': [1, 17, 113], 'theme': 'dark', 'rtheme': 'sepia', 'fs': 30, 'tfs': 18,
        'hHide': False, 'hSur': 66, 'audio': {'rec': 'Husary_128kbps', 'rep': 3}, 'pr': {'mode': 'city', 'city': 12, 'name': 'الخرطوم', 'lat': 15.5007, 'lng': 32.5599, 'tz': 'Africa/Khartoum', 'method': 'Egyptian', 'madhab': 'Hanafi'},
        'srs': {'604': {'iv': 3, 'ef': 2.5, 'due': '2026-12-20'}}, 'ct': {'bm:262': [1765000000000, 1], 'bm:5': [1765000000001, 0]},
        'kh': {'start': '2026-12-01', 'from': 1, 'days': 30, 'read': [1, 2, 3], 'log': {'2026-12-01': 3}, 'time': '05:30'},
        'hp': {'start': 6230, 'dir': 'back', 'amt': 'page'}, 'v': 2, '_t': 1765000000000, '_synced': 1765000000000}
CASES = {
    'full-v2': json.dumps(FULL, ensure_ascii=False),
    'v1-no-version': json.dumps({'page': 3, 'ayah': 13, 'bm': [13], 'notes': {'13': 'n'}, 'qib': 255, 'theme': 'light'}),
    'duplicates': json.dumps({'bm': [5, 5, 7, 7, 7], 'mem': [1, 1, 2], 'recent': [1, 1, 2, 3, 4, 5, 6, 7, 8], 'log': {'2026-12-01': [1, 1, 2]}}),
    'invalid-values': json.dumps({'page': 9999, 'ayah': -3, 'mode': 'x', 'bm': [1, 'a', None, 7000], 'notes': {'abc': 'x', '9': 5, '10': 'ok'}, 'goal': 0, 'theme': 'pink', 'kh': [1], 'log': {'bad': [1], '2026-01-01': [0, 605, 9]}}),
    'large': json.dumps({'mem': list(range(6236)), 'notes': {str(i): 'ملاحظة ' * 20 for i in range(0, 6236, 2)}, 'log': {f'2026-{m:02d}-{d:02d}': list(range(1, 21)) for m in range(1, 13) for d in range(1, 29)}}, ensure_ascii=False),
    'empty-object': '{}',
    'corrupt-truncated': '{"page":42,"bm":[1,2',
    'no-data': None,
}
async def run(b, base, raw):
    ctx = await b.new_context(service_workers='block', bypass_csp=True)
    await ctx.route('https://fonts.g*/**', lambda r: r.abort())
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(base); await pg.wait_for_function("!document.getElementById('load')", timeout=30000)
    await pg.evaluate("r=>{localStorage.clear();if(r!==null)localStorage.setItem('noor.v1',r)}", raw)
    await pg.reload(); await pg.wait_for_function("!document.getElementById('load')", timeout=30000)
    await pg.click('#gPlus'); await pg.click('#gMinus'); await pg.evaluate("dispatchEvent(new Event('pagehide'))"); await pg.wait_for_timeout(50)
    ls = await pg.evaluate("Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))")
    mirror_ok = ('rahl.v1' not in ls) or not any(k == 'noor.v1' or k.startswith('noor.v1.') for k in ls)  # new build: former keys removed
    await ctx.close()
    st = json.loads(ls.pop('rahl.v1') if 'rahl.v1' in ls else ls.pop('noor.v1')); st.pop('_t', None)
    if not mirror_ok: errs = errs + ['noor.* keys left after the move']
    return st, ls, errs
def dups(st):
    bad = [k for k in ('bm', 'fav', 'mem', 'recent') if len(st.get(k, [])) != len(set(st.get(k, [])))]
    bad += [f'log.{d}' for d, v in st.get('log', {}).items() if len(v) != len(set(v))]
    return bad
async def main():
    ok_all = True
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, raw in CASES.items():
            so, lo, eo = await run(b, OLD, raw); sn, ln, en = await run(b, NEW, raw)
            same = so == sn
            extra = sorted(ln)
            if raw is None or name == 'empty-object' and False: pass
            backup_ok = True; corrupt_ok = True
            if raw is not None and name != 'corrupt-truncated':
                bk = json.loads(ln.get('rahl.v1.backup', 'null') or 'null'); backup_ok = bool(bk) and bk['raw'] == raw and bk.get('from') == 'noor.v1'
            if name == 'corrupt-truncated':
                corrupt_ok = any(k.startswith('rahl.v1.corrupt.') and v == raw for k, v in ln.items())
            if name == 'full-v2':  # every stored field survives unchanged (only the edit's own effects may differ)
                lost = [k for k in FULL if k not in ('_t',) and sn.get(k) != FULL[k] and not (isinstance(FULL[k], dict) and isinstance(sn.get(k), dict) and all(sn[k].get(x) == y for x, y in FULL[k].items()))]  # app may add default sub-settings, never drop stored ones
            else: lost = []
            ok = same and not dups(sn) and backup_ok and corrupt_ok and not lost and not eo and not en
            ok_all &= ok
            print(f"{'PASS' if ok else 'FAIL'} {name:18} identical={same} duplicates={dups(sn) or 'none'} backup={backup_ok} corrupt-kept={corrupt_ok} changed-fields={lost or 'none'} new-keys={extra} errors={eo+en}")
            if not same: print('   old:', json.dumps(so, ensure_ascii=False)[:300], '\n   new:', json.dumps(sn, ensure_ascii=False)[:300])
        await b.close()
    sys.exit(0 if ok_all else 1)
asyncio.run(main())
