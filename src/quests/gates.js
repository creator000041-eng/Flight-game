function drawSurvey(){
 if(!courseOn()||voyage.gate===4||mode!=='flight'||photo)return;
 const idx=ringNumber(),p=leg()[10][voyage.gate];
 if(Math.hypot(p[0]-pos[0],p[2]-pos[2])>19000)return;
 if(idx!==ringID){
  if(ringMesh)gl.deleteBuffer(ringMesh.b);
  ringID=idx;
  const n=ringAxes[voyage.leg][voyage.gate],arr=[],r=radiusOfGate();
  const point=(j,k)=>[n.z*Math.cos(j)*k,p[1]+Math.sin(j)*k,-n.x*Math.cos(j)*k];
  const {quad}=geometryBuilder(arr);
  for(let j=0;j<80;j++){
   const A=j*Math.PI/40,B=A+Math.PI*.021,outer=r+(j%10===0?38:20);
   quad(point(A,outer),point(B,outer),point(B,outer+10),point(A,outer+10),[.13,.21,.25]);
   quad(point(A,r),point(B,r),point(B,outer),point(A,outer),j%10===0?[1,.8,.45]:[.78,.97,.91]);
  }
  ringMesh=mesh(arr);ringMesh.x0=p[0];ringMesh.z0=p[2];ringMesh.local=true;
 }
 gl.uniform1f(u.ringLight,gateValid()?1:2);
 draw(ringMesh);
 gl.uniform1f(u.ringLight,0);
}
// Use the ring normal for a head-on approach, or the last inbound leg
// for a landing pad. Warp never runs the gate or distance integrators.
