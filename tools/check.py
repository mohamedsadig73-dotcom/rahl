"""NOOR text QA: compare KFGQPC Hafs v3 (quran.ws) against KFGQPC text via QuranEnc (quran-json),
ayah by ayah. Ignores only encoding differences: waqf signs, rub' ornament, sajdah sign, kashida,
spaces, and the two encodings of open tanween. Any letter or haraka difference is reported."""
import json, unicodedata, re, sys

d = json.load(open(sys.argv[1]))
q = json.load(open(sys.argv[2]))
W, A, S = d['words'], d['ayah_starts'], d['surahs']
TR = str.maketrans({'ࣰ': 'ً', 'ࣱ': 'ٌ', 'ࣲ': 'ٍ',
                    'ٗ': 'ً', 'ٞ': 'ٌ', 'ٖ': 'ٍ'})
DROP = re.compile(r'[ۖ-ۜ۞۩ـ\s]')

def norm(s):
    s = unicodedata.normalize('NFC', s).translate(TR)
    return unicodedata.normalize('NFC', DROP.sub('', s))

ends = A[1:] + [len(W)]
mism, k = [], 0
assert len(q) == 114 and len(S) == 114
for s, meta in zip(q, S):
    assert len(s['verses']) == meta['ayah_count'], s['id']
    for v in s['verses']:
        a = norm(' '.join(W[A[k]:ends[k]]))
        b = norm(v['text'])
        if a != b:
            mism.append((s['id'], v['id'], a, b))
        k += 1
print('surahs 114 OK | ayahs compared:', k, '| mismatches:', len(mism))
for sid, vid, a, b in mism[:20]:
    # show first differing position
    i = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
    print(f'{sid}:{vid}', 'pos', i, repr(a[max(0,i-6):i+6]), 'vs', repr(b[max(0,i-6):i+6]),
          [hex(ord(c)) for c in a[i:i+2]], [hex(ord(c)) for c in b[i:i+2]])
