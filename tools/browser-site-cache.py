"""Controlled real-WebGL revisit test of the inactive site-mesh cache.
No production debug code: use the optional browser audit interception.
SUNWARD_CHROME=/path/to/chromium python tools/browser-site-cache.py --output /tmp/site-revisit
"""
import argparse
import importlib.util
import json
from pathlib import Path
import sys

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--output",type=Path,required=True)
p.add_argument("--width",type=int,default=256)
p.add_argument("--height",type=int,default=144)
args=p.parse_args()
root=Path(__file__).resolve().parent.parent
spec=importlib.util.spec_from_file_location("audit",root/"tools/browser-render-audit.py")
audit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
scene=next(s for s in audit.SCENES if s["id"]=="lumen-fast")
revisit={**scene,"id":"lumen-revisit","motion":False}
revisit.pop("key",None)
# After a normal warmup at Lumen, deliberately revisit the same settlement
# with its flight mesh, then move out of its 8 km range. Keep the camera in
# photo mode so this is a controlled rendering test, not a physics test.
audit.SCENES=[revisit]
anchor=" expedition.clock=auditState.scene.day;weatherScan=Infinity;mouse=[0,0];"
assert audit.HOOK.count(anchor)==1
audit.HOOK=audit.HOOK.replace(anchor,anchor+"""
 if(auditState.phase==='sample'){
  const near=Math.floor(auditState.samples.length/3)%2===1;
  const x=near?6080:-15000,z=8000;
  pos[0]=x;pos[2]=z;
  photo={p:[x-35,pos[1]+14,z],yaw:Math.PI/2,pitch:-.06,view:viewFocal};
 }
""")
sys.argv=[sys.argv[0],"--root",str(root),"--output",str(args.output),"--width",str(args.width),"--height",str(args.height),
          "--view","22","--min-warm","24","--max-warm","90","--frames","18","--timeout","120","--profile-sections"]
audit.main()
result=json.loads((args.output/"render-audit.json").read_text())["results"][0]
before=result["warmData"]["siteCache"]
after=result["last"]["siteCache"]
assert result["pass"] and result["glError"]==0
assert before and after and before["lumenActive"],"initial flight mesh did not warm"
assert any(not s["siteCache"]["lumenActive"] for s in result["samples"]),"no site exit"
assert any(s["siteCache"]["lumenActive"] for s in result["samples"]),"no site reentry"
assert after["hits"]-before["hits"]>=2,"expected real cached reuploads avoided"
print("Live WebGL revisit: cache hits added",after["hits"]-before["hits"],"GL error",result["glError"],"inactive bytes",after["bytes"])
