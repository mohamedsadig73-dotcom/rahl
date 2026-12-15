import sys,http.server,functools
class H(http.server.SimpleHTTPRequestHandler):
  def end_headers(self): self.send_header('Cache-Control',sys.argv[3]); super().end_headers()
  def log_message(self,*a): pass
http.server.ThreadingHTTPServer(('',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()
