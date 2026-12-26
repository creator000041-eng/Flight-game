import math,random,base64,json,io,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageEnhance
# Usage: python tools/art/make-studio-fir.py /path/to/cc0-textures [output-folder]
src=Path(sys.argv[1]);out=Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).resolve().parents[2]/'assets/models'
rgba=Image.open(src/'twig_diff.jpg').convert('RGBA')
rgba.putalpha(Image.open(src/'twig_alpha.png').convert('L'))
boxes=[(145,31,347,253),(519,30,752,299),(246,322,516,625),(505,361,765,666),(390,205,504,323)]
twigs=[]
for b in boxes:
    im=rgba.crop(tuple(round(x*1024/800) for x in b))
    box=im.getchannel('A').getbbox()
    twigs.append(im.crop(box))
def spray(seed,slim=False):
    rng=random.Random(seed);w,h=768,384
    canvas=Image.new('RGBA',(w,h))
    def stamp(x,y,length,angle,shade=1.):
        img=twigs[rng.randrange(len(twigs))]
        if shade!=1:
            alpha=img.getchannel('A');img=ImageEnhance.Brightness(img.convert('RGB')).enhance(shade).convert('RGBA');img.putalpha(alpha)
        W,H=img.size;sc=length/H
        # Bottom center of original twig is attachment. Point its tip along angle.
        a=angle+math.pi/2;c,s=math.cos(a),math.sin(a)
        fa,fb,fd,fe=c/sc,s/sc,-s/sc,c/sc
        xy=(fa,fb,W*.51-fa*x-fb*y,fd,fe,H*.98-fd*x-fe*y)
        canvas.alpha_composite(img.transform((w,h),Image.Transform.AFFINE,xy,Image.Resampling.BICUBIC))
    base_y=h*.52
    # Dense arrangement of real needle photographs, with irregular small gaps.
    for k in range(12):
        f=k/11;x=29+f*550;y=base_y+(rng.random()-.5)*30
        length=(185*(1-f)**.67+50)*(0.75 if slim else 1.)
        for side in [1,-1]:
            a=side*rng.uniform(.5,1.1)
            stamp(x,y,length*rng.uniform(.74,1.07),a,rng.uniform(.83,1.14))
        if k%3==0:stamp(x,y,length*.83,rng.uniform(-.24,.24),rng.uniform(.94,1.2))
    for k in range(6):
        f=k/5;stamp(10+f*610,base_y+math.sin(f*4)*14,185-65*f,rng.uniform(-.15,.17),rng.uniform(.90,1.15))
    # Tighten margins, keep attachment close to the horizontal centre.
    a=canvas.getchannel('A');bbox=a.getbbox();print('spray bbox',bbox)
    return canvas
# Texture atlas: three genuine branch-cluster sprites + opaque photographed bark.
# Small gutters separate unrelated alpha and bark pixels.
atlas=Image.new('RGBA',(512,512),(48,65,42,0))
regions=[]
for j,(seed,slim) in enumerate([(24,False),(191,False),(913,True)]):
    sprite=spray(seed,slim).resize((248,124),Image.Resampling.LANCZOS)
    x=4+(j%2)*256;y=4+(j//2)*136
    atlas.paste(sprite,(x,y));regions.append((x,y,248,124))
# Bark is a single vertical tile; use different sections along trunk.
bark=Image.open(src/'bark_diff.jpg').convert("RGB")
bark=bark.crop((100,32,825,1000)).resize((248,236),Image.Resampling.LANCZOS).convert('RGBA')
atlas.paste(bark,(260,140));regions.append((260,140,248,236))
# Replicate bark/branch edge pixels only into each small gutter.
for x,y,w,h in regions:
    piece=np.asarray(atlas.crop((x,y,x+w,y+h)))
    pad=Image.fromarray(np.pad(piece,((3,3),(3,3),(0,0)),mode='edge'))
    atlas.paste(pad,(x-3,y-3))
atlas.save(src/'studio-atlas.png',optimize=True)
bg=Image.new('RGB',atlas.size,(129,137,142));bg.paste(atlas,mask=atlas.getchannel('A'));bg.save(src/'studio-atlas-preview.jpg')
def uv_in(reg,u,v):
    x,y,w,h=regions[reg];return ((x+.5+u*(w-1))/512,(y+.5+v*(h-1))/512)
class Mesh:
    def __init__(self):self.pos=[];self.uv=[]
    def tri(self,p,uv):
        self.pos.extend(p);self.uv.extend(uv)
    def quad(self,p,uv):
        for ids in [(0,1,2),(0,2,3)]:self.tri([p[i] for i in ids],[uv[i] for i in ids])
    def tube(self,centers,radii,sides,phase=.0):
        # Local Y axis for the upright trunk.
        for i in range(len(centers)-1):
            for j in range(sides):
                a,b=phase+2*math.pi*j/sides,phase+2*math.pi*(j+1)/sides
                pts=[]
                for k,theta in [(i,a),(i,b),(i+1,b),(i+1,a)]:
                    c=np.array(centers[k]);r=radii[k]
                    pts.append(c+[math.cos(theta)*r,0,math.sin(theta)*r])
                vv=[1-i/(len(centers)-1),1-(i+1)/(len(centers)-1)]
                coords=[uv_in(3,j/sides,vv[0]),uv_in(3,(j+1)/sides,vv[0]),uv_in(3,(j+1)/sides,vv[1]),uv_in(3,j/sides,vv[1])]
                self.quad(pts,coords)
    def branch_stem(self,p,q,r):
        d=np.array(q)-p;d=d/np.linalg.norm(d);v=np.cross(d,[0,1,0]);v=v/np.linalg.norm(v);w=np.cross(d,v)
        for j in range(3):
            a,b=2*math.pi*j/3,2*math.pi*(j+1)/3
            def ring(c,r,a):return c+r*(v*math.cos(a)+w*math.sin(a))
            self.quad([ring(p,r,a),ring(p,r,b),ring(q,r*.18,b),ring(q,r*.18,a)],[uv_in(3,0,.95),uv_in(3,.32,.95),uv_in(3,.32,.55),uv_in(3,0,.55)])
    def card(self,root,tip,half,roll,reg):
        root=np.array(root);tip=np.array(tip);d=tip-root;d/=np.linalg.norm(d)
        tang=np.cross([0,1,0],d);tang/=np.linalg.norm(tang)
        up=np.cross(d,tang);vec=tang*math.cos(roll)+up*math.sin(roll)
        # Branch photo points from its attachment at the left to the right tip.
        pts=[root-half*vec,tip-half*vec,tip+half*vec,root+half*vec]
        self.quad(pts,[uv_in(reg,0,0),uv_in(reg,1,0),uv_in(reg,1,1),uv_in(reg,0,1)])
def center(y):
    return np.array([.010*math.sin(y*4)+.009*y*y,y,.009*math.sin(y*5.7)-.004*y])
def near():
    m=Mesh();rng=random.Random(826)
    ys=[0,.025,.11,.23,.38,.69,.83,.94,.995,1.]
    rs=[.025,.018,.0158,.0135,.0109,.0059,.0034,.0016,.00065,.00005]
    m.tube([center(y) for y in ys],rs,7)
    tiers=[(.20,5),(.27,7),(.35,8),(.43,8),(.51,8),(.59,7),(.67,7),(.75,6),(.83,5),(.90,4),(.958,3)]
    phi=.33;branches=0
    for i,(y,num) in enumerate(tiers):
        phi+=2.40
        for j in range(num):
            angle=phi+2*math.pi*(j+rng.uniform(-.27,.27))/num
            r0=center(y+rng.uniform(-.025,.025))
            w=.235*((1-y)/.8)**.50
            if i==0:w*=.78
            L=w*rng.uniform(.71,1.17)
            e=np.array([math.cos(angle),0,math.sin(angle)])
            tip=r0+e*L+np.array([0,L*rng.uniform(-.25,.23),0])
            reg=rng.randrange(3)
            width=L*rng.uniform(.32,.47)
            for k,roll in enumerate([rng.uniform(.50,1.25),rng.uniform(-1.40,-.60)]):
                m.card(r0,tip+np.array([0,(k-.5)*L*.09,0]),width,roll,reg if k==0 else (reg+1)%3)
            if i in (1,2,3,4,5,6,7) and j%3==0:
                # A tertiary outward bough breaks the simple paired-card outline.
                a=angle+rng.uniform(-.6,.6);p=r0+e*L*.3+np.array([0,L*.08,0])
                q=p+np.array([math.cos(a)*L*.67,L*.13,math.sin(a)*L*.67])
                m.card(p,q,width*.62,rng.uniform(.9,1.4),2)
            if i<3 and j%3==0:m.branch_stem(r0, r0+e*L*.59+np.array([0,-L*.04,0]),.0027)
            branches+=1
    # Juvenile upright leader and sparse dead lower branches, not solid cones.
    for i in range(4):
        a=1.4*i;root=center(.13+i*.016);q=root+np.array([math.cos(a)*.044,-.014,math.sin(a)*.044])
        m.branch_stem(root,q,.00175)
    print('near',branches,len(m.pos)//3)
    return m
def export(mesh,name):
    pos=np.array(mesh.pos,dtype='<f4');uv=np.array(mesh.uv,dtype='<f4')
    buf=pos.tobytes()+uv.tobytes()
    im=io.BytesIO();atlas.save(im,format='PNG',optimize=True);tex=im.getvalue()
    doc={"asset":{"version":"2.0","generator":"Sunward Fir Studio; CC0 Poly Haven fir_tree_01 needle and bark source"},
      "buffers":[{"byteLength":len(buf),"uri":"data:application/octet-stream;base64,"+base64.b64encode(buf).decode()}],
      "bufferViews":[{"buffer":0,"byteOffset":0,"byteLength":pos.nbytes},{"buffer":0,"byteOffset":pos.nbytes,"byteLength":uv.nbytes}],
      "accessors":[{"bufferView":0,"componentType":5126,"count":len(pos),"type":"VEC3","min":pos.min(axis=0).tolist(),"max":pos.max(axis=0).tolist()},{"bufferView":1,"componentType":5126,"count":len(uv),"type":"VEC2"}],
      "images":[{"uri":"data:image/png;base64,"+base64.b64encode(tex).decode()}],"textures":[{"source":0,"sampler":0}],"samplers":[{"wrapS":33071,"wrapT":33071,"magFilter":9729,"minFilter":9987}],
      "materials":[{"name":"Fir studio — photo foliage and bark","alphaMode":"MASK","alphaCutoff":0.30,"doubleSided":True,"pbrMetallicRoughness":{"baseColorTexture":{"index":0},"metallicFactor":0,"roughnessFactor":1}}],
      "meshes":[{"name":name,"primitives":[{"attributes":{"POSITION":0,"TEXCOORD_0":1},"material":0}]}],"nodes":[{"name":name,"mesh":0}],"scenes":[{"nodes":[0]}],"scene":0}
    p=out/(name+'.gltf');p.write_text(json.dumps(doc,separators=(',',':'))+'\n');print(p,p.stat().st_size)
    # Under the importer limit, no giant full-tree sidecards in either model.
mesh=near()
assert len(mesh.pos)//3<=512
export(mesh,'tree-studio-fir-near')
