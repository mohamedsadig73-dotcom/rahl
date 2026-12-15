"""Build NOOR data files from KFGQPC Hafs v3 (quran.ws dataset, CC-BY-4.0). No text is altered:
each word is the release's own codepoints, with the release's own marks re-attached as the dataset documents."""
import json, sys, hashlib
d = json.load(open(sys.argv[1])); qm = json.load(open(sys.argv[2])); out = sys.argv[3]
W = list(d['words']); MT = d['mark_types']; pre = {}
for pos, t in d['marks']:
    m = MT[t]
    if m['side'] == 'after': W[pos] += m['sign']
    else: pre[pos] = m['sign']          # ۞ printed before the word
words = [(pre[i] + ' ' if i in pre else '') + w for i, w in enumerate(W)]
sajda = sorted({pos for pos, t in d['marks'] if MT[t]['kind'] == 'sajdah'})
# hizb quarters (ayah-level, 1-based global ayah) from quran-meta; juz starts from KFGQPC override hizb 1,3,5...
import bisect
A = d['ayah_starts']
juz_ayah = [bisect.bisect_right(A, p) - 1 for p in d['juz_starts']]
hq = qm['HizbQuarterList'][1:241]
hizb = []
for h in range(60):
    hizb.append(juz_ayah[h // 2] if h % 2 == 0 else hq[h * 4] - 1)
S = [[s['name_ar'], s['name_en'], 1 if s['revelation'] == 'madani' else 0, s['ayah_count'], s['first_ayah']] for s in d['surahs']]
joined = '\n'.join(words)
data = dict(v=1, src='KFGQPC Uthmanic Hafs v3.0 via quran.ws (CC-BY-4.0)',
            sha=hashlib.sha256(joined.encode()).hexdigest(),
            w=words, a=A, l=d['line_starts'], p=d['page_starts'], s=d['surah_starts'],
            j=d['juz_starts'], h=hizb, sj=sajda, S=S)
json.dump(data, open(out + '/quran.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(d['rasm_imlai'], open(out + '/imla.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('words', len(words), 'sajda', len(sajda), 'hizb', len(hizb), 'sha', data['sha'][:16])
