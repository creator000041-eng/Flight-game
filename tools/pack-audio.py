"""Optional repack from the three original downloads. See assets/AUDIO.md."""
import sys
steps_path, hits_path, forest_path=sys.argv[1:]
import zipfile,numpy as np,subprocess as sp
rate=24000
def read(data):
 return np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-i','pipe:0','-ac','1','-ar',str(rate),'-f','f32le','pipe:1'],input=data),np.float32)
steps=zipfile.ZipFile(steps_path)
hits=zipfile.ZipFile(hits_path)
out=[]
for a in ['boots','grass','gravel','wood','water','hit','metal','spring','slam']:
 for i in range(1,4):
  x=read(steps.read(f'footsteps/{a}/{i}.ogg') if a in ['boots','grass','gravel','wood','water'] else hits.read(f'{a}_0{i}.ogg'))
  x=x/max(.001,np.abs(x).max())
  x=x[max(0,np.argmax(np.abs(x)>.06)-300):][:11200]
  y=np.zeros(12000,np.float32)
  y[240:240+len(x)]=x*np.minimum(1,np.arange(len(x))[::-1]/1400)*np.minimum(1,np.arange(len(x))/80)
  out.append(y*.76)
x=read(open(forest_path,'rb').read())[rate*3:rate*16].copy()
w=np.linspace(0,1,rate)
x[:rate]=x[:rate]*w+x[-rate:]*(1-w)
x=x[:-rate];x*=.55/max(abs(x))
out.append(x)
sp.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar','24000','-ac','1','-i','pipe:0','-b:a','64k','assets/field.mp3'],input=np.concatenate(out).tobytes(),check=True)
