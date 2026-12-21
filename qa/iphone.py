"""Run a single guest session on a fresh macOS runner. No remote app services."""
import atexit
import http.server
import json
from pathlib import Path
import subprocess
import tempfile
import threading
import shutil

def sim(*args):
    return subprocess.check_output(['xcrun', 'simctl', *args], text=True)

devices = json.loads(sim('list', 'devices', 'available', '-j'))['devices']
phones = [phone for runtime, group in sorted(devices.items(), reverse=True)
          if '.iOS-' in runtime for phone in group if phone['name'].startswith('iPhone')]
phone = next((p for p in phones if p['name']=='iPhone 17 Pro'), phones[0])
uid = phone['udid']
print('Safari •', phone['name'], uid, flush=True)
def shutdown():
    try:
        subprocess.run(['xcrun', 'simctl', 'shutdown', uid], timeout=15, check=False)
    except subprocess.TimeoutExpired:
        pass

atexit.register(shutdown)
if phone['state'] != 'Booted':
    sim('boot', uid)
sim('bootstatus', uid, '-b')

finished = threading.Event()
results = []
with tempfile.TemporaryDirectory() as folder:
    site = Path(folder)
    for name in ['finance-ui.js','finance-ui.css','app.js','intro.css','atlas.webp',
                 'atlantic.jpg','icon.png','manifest.webmanifest','qa/iphone.js']:
        shutil.copy(name, site)
    page = Path('index.html').read_text()
    page = page.replace('</body>', '<script src="./iphone.js"></script></body>')
    (site / 'index.html').write_text(page)

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=folder, **kwargs)

        def end_headers(self):
            self.send_header('Content-Security-Policy', "default-src 'self'; connect-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'none'")
            super().end_headers()

        def do_POST(self):
            if self.path != '/result':
                self.send_error(404)
                return
            results.append(self.rfile.read(min(4000,int(self.headers['Content-Length']))).decode())
            self.send_response(204)
            self.end_headers()
            finished.set()

    with http.server.ThreadingHTTPServer(('127.0.0.1',0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        sim('openurl', uid, 'http://127.0.0.1:%s/' % server.server_port)
        if not finished.wait(65):
            raise SystemExit('No response from iPhone Safari within 65s')
        print(results[0])
        if not results[0].endswith('\nPASS'):
            raise SystemExit(1)
