import re,json,sys
src=open(sys.argv[1]).read(); d=json.load(open(sys.argv[2]))
lists={}
for name,body in re.findall(r'(\w+):\s*\[(.*?)\]',src,re.S):
    try: lists[name]=json.loads('['+re.sub(r',\s*$','',body.strip())+']')
    except Exception as e: lists[name]=None
print({k:(len(v) if v else v) for k,v in lists.items()})
json.dump({k:v for k,v in lists.items() if v and all(isinstance(x,int) for x in v)},open('qmeta.json','w'))
# global ayah index (1-based) at each page start, from quran.ws word positions
A=d['ayah_starts']; import bisect
pg=[bisect.bisect_right(A,p)-1 for p in d['page_starts']]   # 0-based ayah index containing first word of page
PL=lists.get('PageList')
if PL:
    ours=[i+1 for i in pg]; theirs=PL[1:605] if PL[0]==0 else PL[:604]
    diff=[(n+1,a,b) for n,(a,b) in enumerate(zip(ours,theirs)) if a!=b]
    print('pages 604 | boundary mismatches:',len(diff),diff[:10])
JL=lists.get('JuzList')
if JL:
    ours=[bisect.bisect_right(A,p) for p in d['juz_starts']]; theirs=JL[1:31] if JL[0]==0 else JL[:30]
    print('juz 30 | mismatches:',[(i+1,a,b) for i,(a,b) in enumerate(zip(ours,theirs)) if a!=b])
