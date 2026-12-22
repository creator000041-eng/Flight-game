"""Optional Chromium checks. Run from the repo root with Python Playwright.
Each case loads a normal checkpoint in a fresh origin storage context.
Pass mission numbers to run a subset. Set SUNWARD_PAGE=dist/Sunward.html
to exercise the standalone build over loopback.
"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import json
import math
import os
from pathlib import Path
import shutil
import statistics
import sys
import threading
from playwright.sync_api import sync_playwright

# Mission, step, world coordinates (eye height), heading, input, expected save.
cases = [
    (15, 1, 110028, 1011.72, -255967, 0, '', (15, 2)),
    (15, 2, 110028, 1011.72, -255967, 0, 'f', (16, 0)),
    (16, 3, 189946, 2198.72, -233971, 0, 'f', (17, 0)),
    (17, 0, 190000, 2198.72, -234005, math.pi, 'ph', (18, 0)),
    (18, 1, 110010, 1011.72, -255964, 0, 'f', (18, 2)),
    (19, 2, 169966, 3049.72, -152974, 0, 'f', (19, 3)),
    (20, 1, 150000, 1415, -215250, 0, 'f', (21, 0)),
    (21, 0, 145400, 545, -210300, .32, 'j', 'Canyon Run'),
    (22, 1, 130000, 2518.72, -148005, math.pi, 'ph', (23, 0)),
    (23, 3, 90000, 2470.72, -114026, math.pi, 'f', (24, 0)),
    (24, 1, 170036, 3049.72, -152969, 0, 'f', (24, 2)),
    (25, 2, 59946, 15.72, -276071, 0, 'f', (26, 0)),
    (26, 0, 60000, -6.25, -275932, 0, 'f', (26, 1)),
    (27, 1, 209980, 1103.72, -296026, math.pi, 'f', (27, 2)),
    (28, 2, 60000, 14, -254895, 0, '', (29, 0)),
    (29, 0, 60000, -5.6, -254727, 0, 'f', (29, 1)),
    (30, 2, 59980, 19.72, -268726, math.pi, 'f', (31, 0)),
    (31, 3, 179700, 931.72, -289877, 0, 'f', (31, 4)),
    (32, 1, 60000, 16.72, -250731, math.pi, 'f', (32, 2)),
    (33, 2, 60016, -6.65, -275932, 0, 'f', (33, 3)),
    (35, 0, 119970, 865.72, -259969, math.atan2(70000,26000), 'f', (35, 1)),
    (36, 2, 139970, 1963.72, -278969, math.atan2(-178921,300434), 'f', (37, 0)),
    (37, 2, 140451, 1984.72, -278893, 0, 'f', (37, 3)),
    (38, 1, 60000, -8.25, -250537, 0, 'f', (38, 2)),
    (39, 3, 100000, 3404.72, -135026, math.atan2(-138921,156434), 'f', (40, 0)),
    (40, 2, -38951, 1128.72, 21465, math.atan2(138921,-156434), 'f', (41, 0)),
    (34, 3, 120000, 865.72, -260044, math.pi, 'f', (35, 0)),
]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(browser, case, preset, url):
    number, step, x, y, z, yaw, keys, expected = case
    page = browser.new_page(viewport={'width': 720, 'height': 450})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(180000 if preset == 'Ultra' else 90000)
    try:
        mode = 'flight' if number in (20, 21) else 'landed' if number == 28 else 'walk'
        loc = dict(p=[x, y, z], yaw=yaw, pitch=.39 if number == 17 else 0,
                   roll=0, speed=130 if mode == 'flight' else 0, mode=mode,
                   berth=dict(p=[x+16, max(y, 14)+1, z+10], yaw=0))
        if (number, step) == (15, 1):
            loc['berth']['p'] = [110280, 1013, -256000]
        if y < 0:
            loc.update(shore=[60000, z-69], berth=dict(p=[60000, 17, z-168], yaw=0))
        save = dict(campaign=dict(index=number-1, step=step, active=True))
        for key, value in [('flight.discovery.v2', save), ('sunward.location.v1', loc),
                           ('flight.graphics.v2', dict(cfg=presets[preset], preset=preset))]:
            page.add_init_script(f'localStorage.setItem("{key}",JSON.stringify({json.dumps(value)}))')
        page.goto(url)
        page.locator('#start').click(force=True)
        page.wait_for_function("document.querySelector('#missionText').textContent.length>0")
        if number == 16:
            page.mouse.move(295, 203)
            page.mouse.move(296, 203)
        if os.getenv('SUNWARD_SHOTS') and number in (26, 34, 23):
            page.screenshot(path=str(Path(os.environ['SUNWARD_SHOTS']) / f'{number}.png'))
        print('Starting', number, flush=True)
        for key in keys:
            if key == 'f' and mode == 'walk':
                page.keyboard.down(key)
                if os.getenv('SUNWARD_SHOTS'):
                    page.wait_for_function("document.querySelector('#missionText').textContent.includes('%')")
                    page.screenshot(path=str(Path(os.environ['SUNWARD_SHOTS']) / f'{number}-action.png'))
            else:
                page.keyboard.press(key)
        if isinstance(expected, str):
            page.locator('#campaign').get_by_text(expected, exact=False).first.wait_for()
        else:
            page.wait_for_function("""([index,step])=>{
                const c=JSON.parse(localStorage.getItem('flight.discovery.v2')).campaign
                return c.index===index && c.step===step
            }""", arg=[expected[0]-1, expected[1]])
        if 'f' in keys:
            page.keyboard.up('f')
        if number in (26, 34):
            samples = page.evaluate("""async()=>{let t=[];
                for(let i=0;i<10;i++)t.push(await new Promise(requestAnimationFrame));
                return t.slice(1).map((v,i)=>v-t[i])}""")
            print('median animation interval (ms)', round(statistics.median(samples), 1))
        if number == 40:
            page.keyboard.press('j')
            journal = page.locator('#campaign')
            journal.get_by_text('The Last Expedition is complete', exact=True).wait_for()
            journal.get_by_text('Field stations · 20', exact=True).click()
            journal.get_by_role('button', name='Lantern Bay').click()
            page.locator('#chartMap').wait_for()
            page.keyboard.press('j')
            journal.get_by_role('button', name='Replay Canyon Run').click()
            journal.get_by_role('button', name='End time trial').click()
            journal.get_by_text('The Last Expedition is complete', exact=True).wait_for()
            checkpoint = page.evaluate("JSON.parse(localStorage.getItem('flight.discovery.v2')).campaign")
            assert checkpoint['index'] == 40 and not checkpoint['active']
        assert not errors, errors
        print('PASS', number, preset, flush=True)
    except Exception:
        print('FAIL', number, preset, errors, page.locator('#photoHelp').text_content(), page.locator('#missionText').text_content(), flush=True)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/' + os.getenv('SUNWARD_PAGE', 'index.html')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                     args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        page = browser.new_page()
        controls = Path('src/core/controls.js').read_text()
        presets = page.evaluate('()=>{'+controls[controls.index('const presets='):controls.index('const lowMemory=')]+'return presets}')
        page.close()
        failed = []
        for case in cases:
            if sys.argv[1:] and str(case[0]) not in sys.argv[1:]:
                continue
            try:
                run(browser, case, os.getenv('SUNWARD_PRESET', 'Low'), url)
            except Exception as e:
                print(str(e)[:240], flush=True)
                failed.append(case[0])
        browser.close()
        if failed:
            sys.exit(f'Failed missions {failed}')
