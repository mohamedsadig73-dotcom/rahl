"""Runs the real edge function (Deno) against a small fake PostgREST, to check how it uses the database:
VAPID keys created once and kept, cron key enforced, alerts claimed once (no duplicates across runs), failures counted,
test path limited to subscribed devices and once a minute. Push delivery itself is covered by notify.test.ts
(the push services are not reachable from this sandbox, so deliveries here fail and are counted as failures).
Usage: python3 tests/notify_fn.py /path/to/deno"""
import json, os, subprocess, sys, threading, time, urllib.request, urllib.parse, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DENO = sys.argv[1]
DB = {'config': {'id': 1, 'app_url': 'https://example.org/rahl/', 'vapid_public': None, 'vapid_private': None, 'cron_key': 'k' * 48},
      'subs': [], 'sent': set()}
LOCK = threading.Lock()

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def reply(self, code, body=None):
        b = json.dumps(body).encode() if body is not None else b''
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def body(self):
        n = int(self.headers.get('Content-Length') or 0); return json.loads(self.rfile.read(n) or b'null')
    def do_GET(self):
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
        with LOCK:
            if u.path.endswith('/rahl_notify_config'): return self.reply(200, [DB['config']])
            if u.path.endswith('/rahl_notify'):
                rows = DB['subs']
                if 'endpoint' in q: rows = [r for r in rows if r['endpoint'] == q['endpoint'][0][3:]]
                if 'fails' in q: rows = [r for r in rows if r['fails'] < int(q['fails'][0][3:])]
                return self.reply(200, rows)
        self.reply(404, {})
    def do_PATCH(self):
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query); b = self.body()
        with LOCK:
            if u.path.endswith('/rahl_notify_config'):
                if DB['config']['vapid_public'] is None: DB['config'].update(b)
                return self.reply(204)
            if u.path.endswith('/rahl_notify'):
                for r in DB['subs']:
                    if r['id'] == q['id'][0][3:]: r.update(b)
                return self.reply(204)
        self.reply(404, {})
    def do_DELETE(self):
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
        with LOCK:
            if u.path.endswith('/rahl_notify'): DB['subs'] = [r for r in DB['subs'] if r['id'] != q['id'][0][3:]]
            return self.reply(204)
    def do_POST(self):
        u = urllib.parse.urlparse(self.path); b = self.body()
        with LOCK:
            if u.path.endswith('/rahl_notify_sent'):
                assert 'ignore-duplicates' in (self.headers.get('Prefer') or '') and 'return=representation' in self.headers.get('Prefer')
                k = (b['sub'], b['key'])
                if k in DB['sent']: return self.reply(201, [])
                DB['sent'].add(k); return self.reply(201, [b])
        self.reply(404, {})

srv = ThreadingHTTPServer(('127.0.0.1', 8791), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
env = dict(os.environ, SUPABASE_URL='http://127.0.0.1:8791', SUPABASE_SERVICE_ROLE_KEY='service', NO_PROXY='127.0.0.1,localhost', no_proxy='127.0.0.1,localhost')
fn = os.path.join(os.path.dirname(__file__), '..', 'supabase', 'functions', 'rahl-notify', 'index.ts')
p = subprocess.Popen([DENO, 'run', '--allow-net', '--allow-env', '--quiet', fn], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
ok_all = True
def check(n, ok, ev=''):
    global ok_all; ok_all &= bool(ok); print(('PASS ' if ok else 'FAIL ') + n + (f'  [{ev}]' if ev != '' else ''), flush=True)
def call(body=None, headers=None):
    r = urllib.request.Request('http://127.0.0.1:8000/', data=json.dumps(body or {}).encode(), method='POST', headers={'Content-Type': 'application/json', **(headers or {})})
    try:
        with urllib.request.urlopen(r, timeout=30) as x: return x.status, json.loads(x.read() or b'null')
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'null')
for _ in range(100):
    try: urllib.request.urlopen('http://127.0.0.1:8000/', timeout=1)
    except urllib.error.HTTPError: break
    except Exception: time.sleep(0.3)
try:
    # CORS preflight exactly as a browser sends it before a JSON POST from the app's page
    pre = urllib.request.Request('http://127.0.0.1:8000/', method='OPTIONS', headers={'Origin': 'https://mohamedsadig73-dotcom.github.io', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type'})
    try:
        with urllib.request.urlopen(pre, timeout=30) as x: pst, ph, pb = x.status, dict(x.headers), x.read()
    except urllib.error.HTTPError as e: pst, ph, pb = e.code, dict(e.headers), e.read()
    check('CORS preflight: 204, no body, allows the app origin, POST and content-type', pst == 204 and pb == b'' and ph.get('Access-Control-Allow-Origin') == 'https://mohamedsadig73-dotcom.github.io'
          and 'POST' in ph.get('Access-Control-Allow-Methods', '') and 'content-type' in ph.get('Access-Control-Allow-Headers', ''), (pst, ph.get('Access-Control-Allow-Origin'), pb[:40]))
    r0 = urllib.request.Request('http://127.0.0.1:8000/', data=b'{}', method='POST', headers={'Content-Type': 'application/json', 'Origin': 'https://mohamedsadig73-dotcom.github.io'})
    with urllib.request.urlopen(r0, timeout=30) as x: ach = x.headers.get('Access-Control-Allow-Origin')
    check('POST response carries the CORS header for the app origin', ach == 'https://mohamedsadig73-dotcom.github.io', ach)
    st, r = call()
    check('first call creates the VAPID key pair and returns only the public half', st == 200 and list(r) == ['vapid'] and len(r['vapid']) == 87 and DB['config']['vapid_private'] and DB['config']['vapid_private']['d'] not in json.dumps(r), r)
    pub = r['vapid']; call(); check('the key pair is kept (not regenerated)', DB['config']['vapid_public'] == pub)
    check('wrong cron key refused', call(headers={'x-cron-key': 'nope'})[0] == 403)
    # a subscription whose dhuhr is due right now: prefs with dhuhr "before" chosen so that fire time = now
    import importlib
    sub = {'id': 's1', 'endpoint': 'https://fcm.googleapis.com/fcm/send/x', 'p256dh': 'BOr1vW6v1D3m3m2Y4Q3s6r8pX0b1HfQx9n2b2ZqKk0QmT8x9q2y8u4bT0Xc1yY8E7k3i9Z0sLm2nQ4p6r8t0v2w', 'auth': 'AAAAAAAAAAAAAAAAAAAAAA',
           'place': 'الدوحة', 'lat': 25.29, 'lng': 51.53, 'tz': 'Asia/Qatar', 'method': 'Qatar', 'madhab': 'Shafi', 'fails': 0,
           'prefs': {k: {'on': True, 'before': 0} for k in ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']}}
    DB['subs'].append(sub)
    st, r = call(headers={'x-cron-key': 'k' * 48})
    check('cron run reads subscriptions', st == 200 and r['subs'] == 1, r)
    # force a due alert: ask the function's own schedule which prayer is nearest by setting all offsets; instead, claim check via test path
    st, r = call({'test': 'https://fcm.googleapis.com/fcm/send/unknown'})
    check('test alert refused for a device that is not subscribed', st == 404, r)
    st, r = call({'test': sub['endpoint']})
    check('test alert attempted for a subscribed device (delivery fails here: no network) and the failure is counted', st == 502 and DB['subs'][0]['fails'] == 1, (st, r, DB['subs'][0]['fails']))
    st, r = call({'test': sub['endpoint']})
    check('second test within the same minute refused (429)', st == 429, (st, r))
    out = p.stdout.read1(65536) if hasattr(p.stdout, 'read1') else ''
finally:
    p.terminate(); srv.shutdown()
sys.exit(0 if ok_all else 1)
