"""Pack QUL tafsirs (via spa5k/tafsir_api) per surah, de-duplicating text shared by grouped ayahs.
Text is kept byte-for-byte; only the container changes: {g:[unique texts in order], m:[group index per ayah]}."""
import json, sys, os, hashlib
src, out = sys.argv[1], sys.argv[2]
ED = {'ik': 'ar-tafsir-ibn-kathir', 'sa': 'ar-tafsir-as-saadi', 'mu': 'ar-tafsir-muyassar'}
rep = {}
for k, slug in ED.items():
    os.makedirs(f'{out}/{k}', exist_ok=True); tot = 0; html = 0
    for s in range(1, 115):
        a = sorted(json.load(open(f'{src}/{slug}/{s}.json')), key=lambda e: e['ayah'])
        assert [e['ayah'] for e in a] == list(range(1, len(a) + 1)) and all(e['surah'] == s for e in a)
        g, m, idx = [], [], {}
        for e in a:
            t = e['text']; html += ('<' in t)
            if t not in idx: idx[t] = len(g); g.append(t)
            m.append(idx[t])
        b = json.dumps({'g': g, 'm': m}, ensure_ascii=False, separators=(',', ':')).encode()
        open(f'{out}/{k}/{s}.json', 'wb').write(b); tot += len(b)
    rep[k] = (round(tot / 1e6, 1), html)
print(rep)
