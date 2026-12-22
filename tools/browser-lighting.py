"""Capture the same powered runway at three times using normal saved games."""
import json
import os
import shutil
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

out = Path(os.environ.get('SUNWARD_SHOTS', '/tmp/lighting'))
out.mkdir(exist_ok=True, parents=True)
server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    for label, clock in [('day', .5), ('dusk', .742), ('night', .94), ('flight', .29)]:
        if os.getenv('SUNWARD_VIEW',label) != label:
            continue
        page = browser.new_page(viewport={'width': 640, 'height': 360})
        page.set_default_timeout(150000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        preset = os.getenv('SUNWARD_PRESET', 'Low')
        source = Path('src/core/controls.js').read_text()
        presets = page.evaluate('()=>{'+source[source.index('const presets='):source.index('const lowMemory=')]+'return presets}')
        saves = {
            'flight.discovery.v2': dict(clock=clock, campaign=dict(index=4, active=False)),
            'flight.graphics.v2': dict(cfg=presets[preset], preset=preset),
            'sunward.location.v1': dict(mode='walk', p=[-39042,1128.72,21431],
                yaw=1.57, pitch=-.09, roll=0, speed=0,
                berth=dict(p=[-39015,1130,21434], yaw=1.57))
        }
        if label == 'flight':
            saves['sunward.location.v1'] = dict(mode='flight', p=[-39150,1350,21434],
                yaw=1.57, pitch=-.16, roll=.2, speed=110)
        for key, value in saves.items():
            page.add_init_script(f'localStorage.setItem("{key}", JSON.stringify({json.dumps(value)}))')
        page.goto(f'http://127.0.0.1:{server.server_port}/'+os.getenv('SUNWARD_PAGE',''))
        page.locator('#start').click(force=True)
        page.keyboard.press('w')
        page.evaluate('async()=>{for(let i=0;i<8;i++)await new Promise(requestAnimationFrame)}')
        page.screenshot(path=str(out / (label+'.png')))
        assert not errors, errors
        print(label, preset, flush=True)
        page.close()
    browser.close()
server.shutdown()
