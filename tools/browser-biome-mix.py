"""Native warmed Chromium CPU-only regional and terrain probe benchmark.
SUNWARD_CHROME=/path/to/chromium python tools/browser-biome-mix.py --compare-base=<pre-change>
All four variants use the same existing terrain worker script. No GPU FPS.
"""
import argparse, subprocess, json, os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compare-base',required=True)
args=parser.parse_args()
old=subprocess.check_output(['git','show',args.compare_base+':src/world/biomes.js'],cwd=root,text=True)
new=(root/'src/world/biomes.js').read_text()
def worker(bundle):
 p='const WORKER_CODE='
 return json.loads(next(l for l in bundle.splitlines() if l.startswith(p))[len(p):-1])
base=worker(subprocess.check_output(['git','show',args.compare_base+':dist/game.js'],cwd=root,text=True))
newbase=worker((root/'dist/game.js').read_text())
a=old.index('const regionSites=');b=old.index('function biomeMix(');c=old.index('function region(')
a2=new.index('const regionSites=');b2=new.index('function biomeMix(');c2=new.index('function region(')
variants={'before':base,'last':base.replace(old[a:b],new[a2:b2]),'mixed':base.replace(old[b:c],new[b2:c2]),'both':newbase}
assert len(set(variants.values()))==4
coords=[[193000,-681000],[-566000,-750000],[-60000,-336000],[538000,78000],[-497000,492000],[-382000,-152000],[400000,-681000],[584000,-244000],[745000,-704000],[-750000,285000],[492000,-359000],[-681000,170000],[-451000,630000],[239000,-474000],[-635000,-589000],[446000,-612000],[-681000,653000],[-60000,-750000],[-681000,239000],[-612000,423000],[538000,-727000],[-727000,-428000],[8000,8000],[-39210,21434],[3500,-19500]]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--disable-dev-shm-usage'])
 page=b.new_page()
 r=page.evaluate(r'''({variants,coords})=>{
 const f=Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,new Function(v.slice(0,v.lastIndexOf('onmessage=e=>'))+';return [naturalHeight,biomeMix]')()]));
 const pts=[];for(const [x,z] of coords)for(let i=0;i<1800;i++)pts.push([x+i*3.15,z+i*3.88]);
 const broad=[];for(let i=0;i<45000;i++)broad.push([(i%300)*5900-850000,Math.floor(i/300)*12900-950000]);
 const out={};
 for(const kind of ['height','mixed','onlyRegion','broadMix','broadRegion']){
 const tracks=kind.startsWith('broad')?broad:pts;
 const results={};
 function run(k){const [height,mix]=f[k];let sum=0;const t=performance.now();
 for(let r=0;r<3;r++)for(const [x,z] of tracks)sum+=kind==='height'?height(x,z):kind==='onlyRegion'||kind==='broadRegion'?mix(x,z,true):mix(x,z)[0];
 return [performance.now()-t,sum];}
 for(const k in f){run(k);run(k);results[k]=[];}
 let expected;for(let r=0;r<9;r++){const ks=Object.keys(f);if(r%2)ks.reverse();for(let i=0;i<ks.length;i++){const k=ks[(i+r)%ks.length],[ms,sum]=run(k);if(expected===undefined)expected=sum;if(sum!==expected)throw Error(kind+' '+k+' unequal checksum');results[k].push(ms);}}
 out[kind]=Object.fromEntries(Object.entries(results).map(([k,a])=>[k,[a.sort((a,b)=>a-b)[4],a]]));
 }
 return out;
 }''',{'variants':variants,'coords':coords})
 print(json.dumps(r,indent=2));b.close()
