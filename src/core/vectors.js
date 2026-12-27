const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l)},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);function tri(arr,a,b,d,col){
 // Native meshes use exactly XYZ + RGB (including packed material tags).
 // Emit all 18 numbers in one fixed push, avoiding three temporary spread
 // iterators and pushes. Preserve the generic path for unusual inputs.
 if(a.length===3&&b.length===3&&d.length===3&&col.length===3){
  const r=col[0],g=col[1],c=col[2];
  arr.push(a[0],a[1],a[2],r,g,c,b[0],b[1],b[2],r,g,c,d[0],d[1],d[2],r,g,c);
 }else for(const p of [a,b,d])arr.push(...p,...col);
}function mesh(arr){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr instanceof Float32Array?arr:new Float32Array(arr),gl.STATIC_DRAW);return {b,n:arr.length/6}}let currentCamera=[0,0,0];
// Only draw() owns these three uniforms in the main program. WebGL retains
// them when another shader is used; other passes own different locations.
// Cache the actual values (not the mesh/camera object) so movement, seams
// and reflected or photo views cannot reuse stale coordinates.
let drawOriginX=NaN,drawOriginZ=NaN,drawOffsetX=NaN,drawOffsetY=NaN,drawOffsetZ=NaN,drawTileMode=-1;
function draw(m,first=0,count=m.n){if(!count)return;
 const x=m.x0||0,z=m.z0||0,ox=x-currentCamera[0],oy=-currentCamera[1],oz=z-currentCamera[2],mode=m.local||m.ib?1:0;
 if(x!==drawOriginX||z!==drawOriginZ){gl.uniform3f(u.tileOrigin,x,0,z);drawOriginX=x;drawOriginZ=z;}
 if(ox!==drawOffsetX||oy!==drawOffsetY||oz!==drawOffsetZ){gl.uniform3f(u.tileOffset,ox,oy,oz);drawOffsetX=ox;drawOffsetY=oy;drawOffsetZ=oz;}
 if(mode!==drawTileMode){gl.uniform1f(u.tileMode,mode);drawTileMode=mode;}
gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(pa,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(ca,3,gl.FLOAT,false,24,12);if(m.ib){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,first*2)}else gl.drawArrays(gl.TRIANGLES,first,count)}

// Settlement surface materials: 14 plaster, 16 roofing, 18 boards,
 // 20 packed gravel, 22 asphalt, 24 glazing, 26 carved landmark stone.
 // 28 is reserved for imported UVs; 30 metal, 32 paint, 34 rubber,
 // 36 fabric, 38 fur/feathers, 40 scales and shell.
 // 42 molded controls, 44 small metal fittings, 46 wood joinery,
 // 48 painted framing. Small surfaces use their own texture scales.
function artMaterial(kind,color){return [kind+Math.max(0,Math.min(.999,color[0])),color[1],color[2]];}
function artTagOf(color){const r=color[0];return (r>=14&&r<28||r>=30&&r<50)?2*Math.floor(r/2):0;}
function artRetag(kind,color){return artMaterial(kind,[color[0]-artTagOf(color),color[1],color[2]]);}
function artTint(color,r,g,b){
 const tag=artTagOf(color);
 if(!tag)return [color[0]*r,color[1]*g,color[2]*b];
 return artMaterial(tag,[(color[0]-tag)*r,color[1]*g,color[2]*b]);
}
function artShade(color,f){return artTint(color,f,f,f);}
// A large fraction of native site geometry consists of five-faced boxes.
// Emit indexed-by-value quads directly instead of creating eight arrays
// per box; retain the original winding, missing bottom, and material shade.
function quadXYZ(arr,ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz,col){
 const r=col[0],g=col[1],b=col[2];
 arr.push(ax,ay,az,r,g,b,bx,by,bz,r,g,b,cx,cy,cz,r,g,b,
          ax,ay,az,r,g,b,cx,cy,cz,r,g,b,dx,dy,dz,r,g,b);
}
function meshBlock(arr,x,y,z,sx,h,sz,col,front=.8,right=.65){
 const x0=x-sx,x1=x+sx,z0=z-sz,z1=z+sz,top=y+h;
 quadXYZ(arr,x0,y,z0,x1,y,z0,x1,top,z0,x0,top,z0,artShade(col,front));
 quadXYZ(arr,x1,y,z0,x1,y,z1,x1,top,z1,x1,top,z0,artShade(col,right));
 quadXYZ(arr,x1,y,z1,x0,y,z1,x0,top,z1,x1,top,z1,artShade(col,.9));
 quadXYZ(arr,x0,y,z1,x0,y,z0,x0,top,z0,x0,top,z1,artShade(col,.76));
 quadXYZ(arr,x0,top,z0,x1,top,z0,x1,top,z1,x0,top,z1,col);
}
