// Deterministic rare-finish discovery, shared by the main thread and the
// existing scenery worker. This contains no progression or rendering state.
const RELIC_CELL=12000,relicSites=new Map();
function relicCandidate(i,j){
 if(hash(i+94271,j-83714)>=.24)return null;
 return {id:i+','+j,i,j,x:(i+.25+.5*hash(i+8272,j+723))*RELIC_CELL,z:(j+.25+.5*hash(i-293,j+779))*RELIC_CELL};
}
function relicSite(i,j){let id=i+','+j;if(relicSites.has(id))return relicSites.get(id);let result=null;if(hash(i+94271,j-83714)<.24){let x=(i+.25+.5*hash(i+8272,j+723))*RELIC_CELL,z=(j+.25+.5*hash(i-293,j+779))*RELIC_CELL,k=region(x,z),best=null;
function consider(px,pz,type,score){if(best&&score<=best.score||townAt(px,pz,12))return;let h=height(px,pz);if(h<5||!dryFootprint(px,pz,3))return;let spread=0;for(let [dx,dz] of [[3,0],[-3,0],[0,3],[0,-3]])spread=Math.max(spread,Math.abs(height(px+dx,pz+dz)-h));if(spread>3.5)return;best={id,x:px,z:pz,type,score};}
// Seek actual local maxima and scenic relief; shore finds require real water nearby.
for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){let px=x+a*680,pz=z+b*680,h=rawHeight(px,pz),high=-Infinity,low=Infinity;for(let [dx,dz] of [[240,0],[-240,0],[0,240],[0,-240]]){let v=rawHeight(px+dx,pz+dz);high=Math.max(high,v);low=Math.min(low,v);}if(h>900&&h>high+5)consider(px,pz,'summit',4+(h-high)/150);if(h>60&&h-low>45&&Math.abs(h-high)<150)consider(px,pz,[10,14,41,58,74].includes(region(px,pz))?'mesa':'cliff',2+(h-low)/200);let f=localFeature(px,pz,region(px,pz));if(f){if(waterAt(f.cx,f.cz))for(let n=0;n<8;n++){let ang=n*Math.PI/4;for(let r of [1.02,1.15,1.35]){let xx=f.cx+Math.cos(ang)*f.rad*r,zz=f.cz+Math.sin(ang)*f.rad*r;consider(xx,zz,f.kind===1?'oasis':'water',8);}}}}
result=best;}relicSites.set(id,result);if(relicSites.size>512)relicSites.delete(relicSites.keys().next().value);return result;}
