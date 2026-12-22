"""External Quran text check: compares the app's text (public/quran.json, KFGQPC Hafs v3 via quran.ws) ayah by ayah
with an independent copy of the KFGQPC Uthmani text published by QuranEnc (The Noble Qur'an Encyclopedia), as packaged
in the npm package quran-json, pinned to an exact version and file hash.

Ignored, because they are encodings of the same text and not differences in letters or harakat:
waqf signs, the rub' ornament, the sajdah sign, kashida, spaces, and the two encodings of open tanween.
Any other difference fails, and so does a change in the two known encoding differences below, or in the reference file.

Usage: python3 tools/verify-external.py [public/quran.json] [node_modules/quran-json/dist/quran.json]"""
import hashlib, json, re, sys, unicodedata

APP = sys.argv[1] if len(sys.argv) > 1 else 'public/quran.json'
REF = sys.argv[2] if len(sys.argv) > 2 else 'node_modules/quran-json/dist/quran.json'
REF_VERSION = '3.1.2'
REF_SHA256 = 'd8a8adff387f60ce3ff7dbe3238dd9b27120bfe29d8fcb07ad2e89cad37cefd4'
# The only accepted differences: same letters and harakat, encoded differently by the two publications.
KNOWN = {
    '2:72': 'فَٱدَّٰرَٰءۡتُمۡ: hamza on the line (U+0621) + sukun in KFGQPC v3; hamza above (U+0654) on the alif in QuranEnc',
    '52:37': 'ٱلۡمُصَۣيۡطِرُونَ: small low seen (U+06E3) placed before the ya in KFGQPC v3, after the sad in QuranEnc',
}

TR = str.maketrans({'\u08f0': '\u064b', '\u08f1': '\u064c', '\u08f2': '\u064d',
                    '\u0657': '\u064b', '\u065e': '\u064c', '\u0656': '\u064d'})
DROP = re.compile(r'[\u06d6-\u06dc\u06de\u06e9\u0640\s]')
def norm(s):
    return unicodedata.normalize('NFC', DROP.sub('', unicodedata.normalize('NFC', s).translate(TR)))

def main():
    ok = True
    raw = open(REF, 'rb').read()
    sha = hashlib.sha256(raw).hexdigest()
    pkg = json.load(open(REF.replace('dist/quran.json', 'package.json')))
    if pkg.get('version') != REF_VERSION or sha != REF_SHA256:
        print(f'FAIL reference changed: quran-json {pkg.get("version")} sha256 {sha[:16]}… (pinned {REF_VERSION} {REF_SHA256[:16]}…)'); return 1
    q = json.loads(raw); d = json.load(open(APP))
    W, A = d['w'], d['a']; ends = A[1:] + [len(W)]
    if len(q) != 114 or len(d['S']) != 114: print('FAIL surah count'); return 1
    k, diff = 0, {}
    for s, meta in zip(q, d['S']):
        if len(s['verses']) != meta[3]: print(f'FAIL surah {s["id"]}: {len(s["verses"])} vs {meta[3]} ayahs'); return 1
        for v in s['verses']:
            a, b = norm(' '.join(W[A[k]:ends[k]])), norm(v['text'])
            if a != b:
                i = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
                diff[f'{s["id"]}:{v["id"]}'] = (a[max(0, i - 4):i + 4], b[max(0, i - 4):i + 4])
            k += 1
    unexpected = {r: x for r, x in diff.items() if r not in KNOWN}
    missing = [r for r in KNOWN if r not in diff]
    for r, (a, b) in unexpected.items():
        ok = False; print(f'FAIL {r}: app «{a}» vs QuranEnc «{b}»')
    for r in missing:
        ok = False; print(f'FAIL {r}: the known encoding difference is gone — the text changed; review before accepting')
    print(f'{"OK" if ok else "FAIL"} external check: {k} ayahs compared with QuranEnc (quran-json {REF_VERSION}, sha256 {sha[:12]}…); '
          f'{len(diff)} encoding differences, all known: {", ".join(sorted(diff))}' if ok else f'{len(unexpected)} unexpected, {len(missing)} missing')
    return 0 if ok else 1

sys.exit(main())
