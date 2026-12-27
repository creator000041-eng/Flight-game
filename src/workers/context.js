
const SIZE=960,DETAIL=480;let cfg={},landing=null;function clamp(x,a,b){return Math.max(a,Math.min(b,x))}function tri(arr,a,b,d,col){
 // Native meshes use exactly XYZ + RGB (including packed material tags).
 // Emit all 18 numbers in one fixed push, avoiding three temporary spread
 // iterators and pushes. Preserve the generic path for unusual inputs.
 if(a.length===3&&b.length===3&&d.length===3&&col.length===3){
  const r=col[0],g=col[1],c=col[2];
  arr.push(a[0],a[1],a[2],r,g,c,b[0],b[1],b[2],r,g,c,d[0],d[1],d[2],r,g,c);
 }else for(const p of [a,b,d])arr.push(...p,...col);
}
function meshHeight(m,x,z){let n=m.segments+1,step=m.size/m.segments,fx=clamp((x-m.x0)/step,0,m.segments),fz=clamp((z-m.z0)/step,0,m.segments),i=Math.min(m.segments-1,Math.floor(fx)),j=Math.min(m.segments-1,Math.floor(fz));fx-=i;fz-=j;let a=m.heights[j*n+i],b=m.heights[j*n+i+1],c=m.heights[(j+1)*n+i],d=m.heights[(j+1)*n+i+1];return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)}const evergreen=new Set([1,11,30,48,66,71,82,84,86,98,102]),broadleaf=new Set([1,4,8,13,17,25,32,33,42,43,48,50,51,60,64,66,67,68,69,72,73,79,82,86,87,90,91,93,97,99,102]),lush=new Set([1,4,5,8,11,13,17,18,21,22,24,25,26,30,32,33,34,42,43,46,47,48,50,51,59,60,63,64,66,67,68,69,70,71,72,73,77,78,79,82,84,86,87,90,91,93,97,99,102]),sand=new Set([6,12,23,35,53,57,61,62,83,95,100,101]),arid=new Set([2,3,6,10,12,14,15,20,22,23,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,74,78,83,85,88,92,94,95,96,101]);
