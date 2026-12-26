"""Compile self-contained static Blender GLBs/glTFs into Sunward's shared mesh/atlas.
Run through node tools/build.mjs --import-models. No browser model loader is needed.
"""
import base64
import io
import json
import re
import struct
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SIZE, PAD, MAX_SIDE, MAX_TRIANGLES = 1024, 5, 512, 20000
FOLDER = ROOT / "assets/models"
MODELS = ROOT / "src/world/imported-models-data.js"
ATLAS = ROOT / "src/render/imported-models-atlas-data.js"
HERO_MODELS = ROOT / "src/render/hero-models-data.js"

def fail(message):
    raise ValueError(message)

def data_uri(uri):
    if not uri.startswith("data:") or ";base64," not in uri:
        fail("Only embedded data is supported. Export glTF Binary (.glb) from Blender.")
    return base64.b64decode(uri.split(",", 1)[1], validate=True)

def read_document(path):
    raw = path.read_bytes()
    if path.suffix.lower() == ".glb":
        if len(raw) < 20 or struct.unpack_from("<4sII", raw) != (b"glTF", 2, len(raw)):
            fail("Invalid glTF 2.0 binary header")
        off, doc, binary = 12, None, None
        while off + 8 <= len(raw):
            size, kind = struct.unpack_from("<I4s", raw, off)
            off += 8
            if off + size > len(raw): fail("Truncated GLB chunk")
            if kind == b"JSON": doc = json.loads(raw[off:off+size])
            if kind == b"BIN\0": binary = raw[off:off+size]
            off += size
        if doc is None: fail("Missing GLB JSON")
    else:
        doc, binary = json.loads(raw), None
    if doc.get("asset", {}).get("version") != "2.0": fail("Expected glTF 2.0")
    unsupported = set(doc.get("extensionsRequired", [])) - {"KHR_texture_transform"}
    if unsupported: fail("Required glTF extensions are not supported: " + ", ".join(sorted(unsupported)))
    if doc.get("animations") or doc.get("skins"): fail("Export static meshes without animation or skins")
    buffers = []
    for item in doc["buffers"]:
        src = data_uri(item["uri"]) if "uri" in item else binary
        if src is None or len(src) < item["byteLength"]: fail("Missing or truncated buffer")
        buffers.append(src)
    return doc, buffers

def texture_transform(uv, info):
    # Khronos KHR_texture_transform: offset + rotation * (scale * uv).
    ext = info.get("extensions", {})
    if set(ext) - {"KHR_texture_transform"}:
        fail("Unsupported base-color texture extension")
    t = ext.get("KHR_texture_transform", {})
    scale = np.asarray(t.get("scale", [1,1]), dtype=float)
    offset = np.asarray(t.get("offset", [0,0]), dtype=float)
    rotation = float(t.get("rotation", 0))
    if scale.shape != (2,) or offset.shape != (2,) or not np.isfinite([*scale,*offset,rotation]).all():
        fail("Invalid texture transform")
    c,s = np.cos(rotation),np.sin(rotation)
    out = (uv*scale) @ np.array([[c,s],[-s,c]]) + offset
    if not np.isfinite(out).all(): fail("Non-finite transformed UVs")
    return out

def wrap_indices(i, n, mode):
    if mode == 10497: return i % n  # REPEAT
    if mode == 33071: return np.clip(i,0,n-1)  # CLAMP_TO_EDGE
    if mode == 33648:  # MIRRORED_REPEAT
        j=i%(2*n)
        return np.where(j<n,j,2*n-1-j)
    fail("Invalid texture wrap mode")

def bake_uv_range(img, uv, sampler):
    """Bake out-of-range UVs into a bounded atlas tile, without runtime repeats."""
    wrap = (sampler.get("wrapS",10497),sampler.get("wrapT",10497))
    if any(v not in (10497,33071,33648) for v in wrap): fail("Invalid texture wrap mode")
    if (uv>=-1e-5).all() and (uv<=1.00001).all():
        return img, np.zeros(2), np.ones(2)
    if np.max(abs(uv)) > 1_000_000: fail("UV offset exceeds import budget")
    lo=np.floor(uv.min(axis=0)).astype(int)
    hi=np.maximum(lo+1,np.ceil(uv.max(axis=0)).astype(int))
    span=hi-lo
    if (span>MAX_SIDE).any(): fail(f"UV range is too large; use at most {MAX_SIDE} texture repeats per axis")
    # Downsample the source first so a highly tiled image never allocates
    # more than MAX_SIDE squared pixels. Preserve the sampler's wrap modes.
    w,h=np.minimum(img.size,MAX_SIDE//span)
    a=np.asarray(img.resize((int(w),int(h)),Image.Resampling.LANCZOS))
    x=wrap_indices(np.arange(span[0]*w)+lo[0]*w,w,wrap[0])
    y=wrap_indices(np.arange(span[1]*h)+lo[1]*h,h,wrap[1])
    return Image.fromarray(a[y[:,None],x[None,:]]), lo, span

def cylindrical_uv(pos, ids, sampler):
    """Fallback for Blender's texCoord=-1 on tall vertical bark meshes."""
    lo,hi=pos.min(axis=0),pos.max(axis=0)
    width=max(hi[0]-lo[0],hi[2]-lo[2])
    height=hi[1]-lo[1]
    if width<1e-6 or height<2*width:
        fail("Textured mesh has no UV map. In Blender use UV > Smart UV Project.")
    # Track the trunk center through successive height bands so a slightly
    # curved trunk doesn't stretch the bark around a fixed vertical axis.
    bins=np.minimum(15,np.floor((pos[:,1]-lo[1])/height*16).astype(int))
    levels=[];centers=[]
    for band in np.unique(bins):
        ring=pos[bins==band]
        if len(ring)<3: continue
        levels.append(ring[:,1].mean())
        centers.append((ring[:,[0,2]].min(axis=0)+ring[:,[0,2]].max(axis=0))/2)
    if len(centers)>=2:
        centers=np.asarray(centers)
        cx,cz=[np.interp(pos[:,1],levels,centers[:,k]) for k in range(2)]
    else:
        cx,cz=(lo[[0,2]]+hi[[0,2]])/2
    u=(np.arctan2(pos[:,2]-cz,pos[:,0]-cx)/(2*np.pi)+.5)[ids].reshape(-1,3)
    # Unwrap around the cylindrical seam per triangle rather than stretching
    # a narrow face across the entire texture. Keep the same geometry.
    seam=np.ptp(u,axis=1)>.5
    u[seam]=np.where(u[seam]<.5,u[seam]+1,u[seam])
    repeats=np.clip(height/(np.pi*width),1,32) if sampler.get("wrapT",10497)!=33071 else 1
    v=(hi[1]-pos[:,1])/height*repeats
    return np.c_[u.ravel(),v[ids]]

def import_model(path):
    doc, buffers = read_document(path)
    def view(index):
        v = doc["bufferViews"][index]
        offset, size = v.get("byteOffset", 0), v["byteLength"]
        src = buffers[v["buffer"]]
        if offset < 0 or size < 0 or offset + size > len(src): fail("Invalid buffer view")
        return src[offset:offset+size], v
    def accessor(index):
        a = doc["accessors"][index]
        if "sparse" in a or "bufferView" not in a: fail("Sparse accessors are not supported")
        raw, v = view(a["bufferView"])
        dt = np.dtype({5126:"<f4", 5125:"<u4", 5123:"<u2", 5121:"u1"}[a["componentType"]])
        width = {"SCALAR":1, "VEC2":2, "VEC3":3, "VEC4":4}[a["type"]]
        count, offset = a["count"], a.get("byteOffset", 0)
        step = v.get("byteStride", dt.itemsize * width)
        if count <= 0 or count > MAX_TRIANGLES * 6 or offset < 0 or step < dt.itemsize*width or offset+(count-1)*step+width*dt.itemsize > len(raw):
            fail("Invalid or oversized vertex data")
        result = np.ndarray((count,width), dtype=dt, buffer=raw, offset=offset, strides=(step,dt.itemsize)).copy()
        if a.get("normalized") and dt.kind == "u": result = result.astype(float)/np.iinfo(dt).max
        if not np.isfinite(result).all(): fail("Non-finite vertex data")
        return result
    def transform(node):
        if "matrix" in node:
            return np.asarray(node["matrix"], dtype=float).reshape(4,4).T
        x,y,z,w = node.get("rotation",[0,0,0,1])
        r = np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                      [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                      [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
        out = np.eye(4)
        out[:3,:3] = r @ np.diag(node.get("scale",[1,1,1]))
        out[:3,3] = node.get("translation",[0,0,0])
        return out
    images, samplers, parts = {}, {}, []
    def material(index):
        if index in images: return
        m = doc["materials"][index] if index is not None else {}
        pbr = m.get("pbrMetallicRoughness", {})
        color = np.array(pbr.get("baseColorFactor",[1,1,1,1]), dtype=float)
        if color.shape != (4,) or not np.isfinite(color).all() or (color<0).any() or (color>1).any(): fail("Invalid base color")
        if "baseColorTexture" in pbr:
            t = pbr["baseColorTexture"]
            texture = doc["textures"][t["index"]]
            samplers[index] = doc["samplers"][texture["sampler"]] if "sampler" in texture else {}
            im = doc["images"][texture["source"]]
            raw = view(im["bufferView"])[0] if "bufferView" in im else data_uri(im["uri"])
            with Image.open(io.BytesIO(raw)) as src:
                if src.width*src.height > 32_000_000: fail("Texture exceeds 32 megapixels")
                img = src.convert("RGBA")
            img.thumbnail((MAX_SIDE, MAX_SIDE),Image.Resampling.LANCZOS)
        else:
            img = Image.new("RGBA",(4,4),(255,255,255,255))
        a = np.asarray(img).copy()
        # Base-color textures are sRGB. Multiplication in linear space.
        rgb=a[:,:,:3].astype(float)/255
        lin=np.where(rgb<.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)*color[:3]
        rgb=np.where(lin<.0031308,lin*12.92,1.055*np.maximum(lin,0)**(1/2.4)-.055)
        a[:,:,:3]=np.clip(np.rint(rgb*255),0,255).astype(np.uint8)
        if m.get("alphaMode","OPAQUE") == "OPAQUE": a[:,:,3]=255
        else:
            a[:,:,3]=np.rint(a[:,:,3]*color[3]).astype(np.uint8)
            # Convert continuous Blender BLEND cards to Sunward's depth-tested cutout.
            # Respect a MASK material's threshold by translating it to the engine cutoff.
            if m.get("alphaMode") == "MASK":
                cutoff=float(m.get("alphaCutoff",.5))
                if not 0 <= cutoff <= 1: fail("Invalid alpha cutoff")
                a[:,:,3] = np.where(a[:,:,3]/255 >= cutoff,255,0).astype(np.uint8)
        # Recover RGB behind translucent edges to reduce dark mipmap halos.
        alpha=a[:,:,3]
        if np.any(alpha<255):
            opaque=alpha>8
            rgb=a[:,:,:3].copy()
            for _ in range(5):
                valid=np.pad(opaque,1,mode="constant")
                colors=np.pad(rgb,((1,1),(1,1),(0,0)),mode="edge")
                for dy,dx in [(0,1),(2,1),(1,0),(1,2)]:
                    neighbor=valid[dy:dy+alpha.shape[0],dx:dx+alpha.shape[1]]
                    take=~opaque & neighbor
                    rgb[take]=colors[dy:dy+alpha.shape[0],dx:dx+alpha.shape[1]][take]
                    opaque=opaque | take
            a[:,:,:3]=rgb
        images[index]=Image.fromarray(a)
    total=0
    def walk(i, parent, stack):
        nonlocal total
        if i in stack: fail("Cyclic node graph")
        node=doc["nodes"][i]; matrix=parent @ transform(node)
        if not np.isfinite(matrix).all() or abs(np.linalg.det(matrix[:3,:3])) < 1e-12:
            fail("Invalid node transform")
        if "mesh" in node:
            for p in doc["meshes"][node["mesh"]]["primitives"]:
                if p.get("mode",4)!=4 or p.get("targets"): fail("Export triangle meshes without morph targets")
                attrs=p["attributes"]
                pos=accessor(attrs["POSITION"]).astype(float)
                if pos.shape[1]!=3: fail("POSITION must have three components")
                if "COLOR_0" in attrs:
                    colors=accessor(attrs["COLOR_0"])
                    # Exporters sometimes emit a completely white multiplier
                    # (e.g. from a wind/vertex group); it changes no shading.
                    if colors.shape not in ((len(pos),3),(len(pos),4)) or not np.allclose(colors,1,rtol=0,atol=1e-6):
                        fail("Bake non-white vertex colors into the base-color texture")
                mat=p.get("material")
                info=doc["materials"][mat].get("pbrMetallicRoughness",{}).get("baseColorTexture") if mat is not None else None
                coord=info.get("extensions",{}).get("KHR_texture_transform",{}).get("texCoord",info.get("texCoord",0)) if info is not None else 0
                name=f"TEXCOORD_{coord}"
                auto_uv=info is not None and coord==-1 and name not in attrs
                if info is not None and name not in attrs and not auto_uv:
                    fail(f"Textured mesh is missing {name}. In Blender use UV > Smart UV Project.")
                if not auto_uv:
                    uv=accessor(attrs[name]).astype(float) if name in attrs else np.full((len(pos),2),.5)
                    if uv.shape!=(len(pos),2): fail("Texture coordinates must be two components")
                    if info is not None: uv=texture_transform(uv,info)
                    else: uv=np.clip(uv,0,1)
                ids=accessor(p["indices"]).ravel() if "indices" in p else np.arange(len(pos))
                if ids.dtype.kind not in "ui" or len(ids)%3 or ids.min()<0 or ids.max()>=len(pos): fail("Invalid triangle indices")
                total += len(ids)//3
                if total > MAX_TRIANGLES: fail(f"Model exceeds {MAX_TRIANGLES} triangle budget")
                pos=(np.c_[pos,np.ones(len(pos))] @ matrix.T)[:,:3]
                if np.linalg.det(matrix[:3,:3])<0: ids=ids.reshape(-1,3)[:,::-1].ravel()
                material(mat)
                if auto_uv:
                    uv=texture_transform(cylindrical_uv(pos,ids,samplers[mat]),info)
                    print(f"  {node.get('name','Mesh')}: generated bark UVs (Blender export had no UV map)")
                else:
                    uv=uv[ids]
                parts.append((mat,pos[ids],uv))
        for child in node.get("children",[]): walk(child,matrix,stack|{i})
    for i in doc["scenes"][doc.get("scene",0)]["nodes"]: walk(i,np.eye(4),set())
    if not parts: fail("No triangle meshes found")
    vertices=np.concatenate([p[1] for p in parts])
    lo=vertices.min(axis=0); hi=vertices.max(axis=0)
    height=hi[1]-lo[1]
    if height<1e-6 or not np.isfinite(height): fail("Model must have nonzero height")
    pivot=np.array([(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])
    # A material can be shared by multiple meshes/nodes. Bake and remap the
    # union of their transformed coordinates so seams use the same region.
    ranges={}
    for mat,sampler in samplers.items():
        uv=np.concatenate([uv for idx,_,uv in parts if idx==mat])
        images[mat],lo_uv,span=bake_uv_range(images[mat],uv,sampler)
        ranges[mat]=(lo_uv,span)
    norm=[]
    for mat,pos,uv in parts:
        lo_uv,span=ranges.get(mat,(0,1))
        norm.append((mat,(pos-pivot)/height,np.clip((uv-lo_uv)/span,0,1)))
    if max(abs(np.concatenate([p[1] for p in norm])).max(),1)>20: fail("Model is too wide relative to its height")
    return norm,images,total

def compile_models():
    files={}
    for p in sorted(FOLDER.iterdir()):
        if p.suffix.lower() not in {".glb",".gltf"}: continue
        stem=p.stem.lower()
        if stem in {"__proto__","constructor","prototype"} or not re.fullmatch(r"[a-z0-9_-]{1,64}",stem): fail(f"Invalid model filename: {p.name}")
        if stem in files and files[stem].suffix.lower()==p.suffix.lower(): fail(f"Duplicate model name: {stem}")
        if stem not in files or p.suffix.lower()==".glb": files[stem]=p
    if not files: fail("No GLB/glTF assets in assets/models")
    models={}; images={}
    for name,p in sorted(files.items()):
        try:
            parts,tiles,count=import_model(p)
        except (ValueError,KeyError,IndexError,TypeError,struct.error) as e:
            fail(f"{p.name}: {e}")
        models[name]=parts
        for index,img in tiles.items(): images[(name,index)]=img
        print(f"{p.name}: {count} triangles, {len(tiles)} material(s)")
        if name.startswith("tree-") and name.endswith("-hero"): print("  Packed for bounded closest-tree detail only.")
        elif count>512: print("  Packed, but over the standard tree replacement limit (yard only).")
    # Reduce the shared atlas gracefully as more assets are added; keep
    # fixed UV precision, texture units and the runtime draw budget.
    # Identical texture sheets (e.g. near/flight variants) share one region.
    # Reserve sharpness for actual tree replacements and studio prototypes,
    # while keeping the existing overall texture-memory and byte budgets.
    groups={}
    for key,img in images.items():
        token=(img.size,img.tobytes())
        if token not in groups: groups[token]=[img,[]]
        groups[token][1].append(key)
    def pack(max_side,tree_side):
        atlas=Image.new("RGBA",(SIZE,SIZE),(0,0,0,0)); regions={}
        resized=[]
        for img,keys in groups.values():
            target=tree_side if any(key[0].startswith("tree-") and not key[0].endswith("-flight") for key in keys) else max_side
            copy=img.copy();copy.thumbnail((target,target),Image.Resampling.LANCZOS)
            resized.append((keys,copy))
        x=y=row=0
        for keys,img in sorted(resized,key=lambda item:(-item[1].height,-item[1].width,str(item[0][0]))):
            w,h=img.size
            if x+w+PAD*2>SIZE: x=0;y+=row;row=0
            if y+h+PAD*2>SIZE: return None
            padded=np.pad(np.asarray(img),((PAD,PAD),(PAD,PAD),(0,0)),mode="edge")
            atlas.paste(Image.fromarray(padded),(x,y))
            for key in keys: regions[key]=(x+PAD,y+PAD,w,h)
            x+=w+PAD*2;row=max(row,h+PAD*2)
        buf=io.BytesIO();atlas.save(buf,format="WEBP",lossless=True,method=6,exact=True)
        if len(buf.getvalue())>450_000: return None
        return regions,buf.getvalue()
    packed=None
    for side in (512,384,256,192,128):
        for tree_side in (512,384,256,192,128):
            if tree_side<side: continue
            packed=pack(side,tree_side)
            if packed: break
        if packed:
            regions,atlas_bytes=packed
            break
    else: fail("Shared atlas budget exceeded; remove unused models or reduce materials")
    print(f"Atlas: up to {side}px per preview, {tree_side}px per named tree material")
    out={};hero={};counts={}
    for name,parts in models.items():
        vertices=[]
        for mat,pos,uv in parts:
            ax,ay,w,h=regions[(name,mat)]
            for xyz,st in zip(pos,uv):
                # Atlas uses top-down glTF UVs, same orientation as WebGL image upload.
                U=round(ax+.5+float(st[0])*(w-1)); V=round(ay+.5+float(st[1])*(h-1))
                vertices.extend([*(round(float(p)*10000) for p in xyz),U,V])
        if name.startswith("tree-") and name.endswith("-hero"):
            if max(map(abs,vertices))>32767: fail(f"{name}: hero tree coordinate exceeds packed range")
            hero[name]=base64.b64encode(np.asarray(vertices,dtype="<i2").tobytes()).decode()
            counts[name]=len(vertices)//15
        else:
            out[name]=vertices
    # Only write after every asset and the shared budget have passed.
    content="// Generated by tools/art/import-models.py; five integers: xyz / 10000, atlas UV pixels.\nconst importedModelMeshes="+json.dumps(out,separators=(",",":"))+";\nconst importedHeroCounts="+json.dumps(counts,separators=(",",":"))+";\n"
    heroContent="// Main renderer only. Packed little-endian signed 16-bit hero scenery coordinates.\nconst heroModelData="+json.dumps(hero,separators=(",",":"))+";\nconst heroModelMeshes=Object.fromEntries(Object.entries(heroModelData).map(([id,s])=>{const a=atob(s),out=new Int16Array(a.length/2);for(let i=0;i<out.length;i++)out[i]=a.charCodeAt(i*2)|(a.charCodeAt(i*2+1)<<8);return [id,out];}));\n"
    data="// Generated by tools/art/import-models.py; 1024-square shared atlas.\nconst importedModelAtlasWebP="+json.dumps(base64.b64encode(atlas_bytes).decode())+";\n"
    MODELS.write_text(content,encoding="utf-8"); ATLAS.write_text(data,encoding="utf-8"); HERO_MODELS.write_text(heroContent,encoding="utf-8")
    print(f"Packed {len(out)} model(s), {len(hero)} hero mesh(es), {len(atlas_bytes):,} atlas bytes")
if __name__=="__main__":
    compile_models()
