// One transaction at a time. Cache immutable source arrays only for the
// latest requested set, and remember the last plan/version for each tile.
const seamSources=new Map();
onmessage=({data:job})=>{
 try{
  const keep=new Set(job.tiles.map(t=>t.serial));
  for(const id of seamSources.keys())if(!keep.has(id))seamSources.delete(id);
  for(const t of job.tiles)if(t.source)seamSources.set(t.serial,{...t.source,serial:t.serial,version:-1});
  const primary=[],overlays=[],records=new Map();
  for(const t of job.tiles){
   const m=seamSources.get(t.serial);
   if(!m)throw Error('Missing seam source');
   records.set(m,t);
   (t.overlay?overlays:primary).push(m);
  }
  const changes=[],transfer=[];
  for(const [m,plan] of seamPlan(primary,overlays)){
   const t=records.get(m);
   const previous=t.version>0&&m.version===t.version?m.plan:t.previousPlan;
   if(seamPlanSame(previous,plan)){
    // Retain the actual applied profile when approximately equal;
    // do not accumulate sub-epsilon changes across transactions.
    m.plan=previous;m.version=job.id;continue;
   }
   const data=seamGeometry(m,plan);
   if(data)transfer.push(data.vertices.buffer,data.styleNormals.buffer,data.indices.buffer);
   changes.push({serial:m.serial,plan,data});
   m.plan=plan;m.version=job.id;
  }
  postMessage({id:job.id,changes},transfer);
 }catch(e){postMessage({id:job.id,error:String(e)});}
};
