"""Check the shipped controls and audio graph in a fresh Chromium profile."""
import json
import os
import shutil
import threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(viewport={'width':720,'height':480})
    page.set_default_timeout(90000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""window.graphs=[];
    window.AudioContext=class extends AudioContext {
      constructor(){super();graphs.push(this);this.oscs=0}
      createOscillator(){this.oscs++;return super.createOscillator()}
      createDynamicsCompressor(){
        const node=super.createDynamicsCompressor()
        this.meter=this.createAnalyser();node.connect(this.meter);return node
      }
    }""")
    page.goto(f'http://127.0.0.1:{server.server_port}/'+os.getenv('SUNWARD_PAGE',''))
    page.locator('#graphics').click()
    page.get_by_text('Audio & input preferences',exact=True).click()
    page.locator('#recordingMode').check()
    for key,value in [('musicLevel',76),('ambienceLevel',57),('gameplayLevel',81)]:
        page.locator('#'+key).fill(str(value))
    page.locator('#apply').click()
    mix=page.evaluate("JSON.parse(localStorage.getItem('flight.audio.mix'))")
    assert mix==dict(music=76,ambience=57,gameplay=81,recording=True),mix
    page.reload()
    page.locator('#start').click(force=True)
    page.keyboard.down('w')
    page.wait_for_function("""()=>{const m=graphs[0]?.meter;if(!m)return false;
      const a=new Float32Array(2048);m.getFloatTimeDomainData(a);return a.some(x=>Math.abs(x)>.001)}""")
    page.keyboard.up('w')
    assert not page.locator('#hud').is_visible()
    assert page.evaluate('graphs.length===1&&graphs[0].oscs===0')
    assert not errors,errors
    print('Recording, volume persistence and audible effects passed.',flush=True)
    page.close()
    page=browser.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/tools/')
    source=Path('dist/game.js').read_text()
    bank=next(line for line in source.splitlines() if line.startswith('const fieldBank='))
    code=bank+'\n'+'\n'.join(Path('src/audio/'+name+'.js').read_text()
                                for name in ['music','mixer','movement','environment'])
    result=page.evaluate('async()=>{'+code+Path('tools/audio-render.js').read_text()+'}')
    print(json.dumps(result),flush=True)
    # With MP3 decoding unavailable, synthesized layers should still start.
    fallback="""let ac,gain,expAudio=null,active=true,expUI=false,spatialAudio=false;
    function saveExp(){} function saveProgress(){}
    ac=new AudioContext();await ac.resume();
    ac.decodeAudioData=()=>{throw Error('decoder unavailable')};
    createAudioGraph();initEnvAudio();
    loopVoice('forest',expAudio.env,.1,3500,1,[2,0,1]);
    const ok=expAudio.loops.get('forest').src.buffer===expAudio.noise;
    await ac.close();return ok;"""
    page.reload()
    assert page.evaluate('async()=>{'+code+fallback+'}')
    browser.close()
server.shutdown()
