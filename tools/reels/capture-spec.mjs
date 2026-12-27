// Capture v4 supports variable lengths and counts; old saved batches retain
// their original timing and plan format.
const FORMAT={width:1080,height:1920,fps:60,bitrate:24000000};
export const LEGACY_PLAN_CAPTURE=Object.freeze({...FORMAT,version:3,secondsPerReel:20,reels:3});
export const LEGACY_LONG_CAPTURE=Object.freeze({...LEGACY_PLAN_CAPTURE,version:2});
export const LEGACY_CAPTURE=Object.freeze({version:1,width:1080,height:1920,fps:30,secondsPerReel:8,reels:3,bitrate:16000000});
export const CURRENT_CAPTURE=Object.freeze({...LEGACY_PLAN_CAPTURE,version:4});
export const durationOf=reel=>reel.shots.reduce((n,s)=>n+s.seconds,0);
export function captureForPlan(plan){
 const durations=plan.reels.map(durationOf);
 return Object.freeze({...CURRENT_CAPTURE,reels:durations.length,durations:Object.freeze(durations)});
}
export const reelSeconds=(spec,i)=>spec.durations?.[i]??spec.secondsPerReel;
export const framesPerReel=(spec,i=0)=>spec.fps*reelSeconds(spec,i);
export const reelStartFrame=(spec,i)=>Array.from({length:i},(_,j)=>framesPerReel(spec,j)).reduce((a,b)=>a+b,0);
export const batchFrames=spec=>reelStartFrame(spec,spec.reels);
export const batchSeconds=spec=>batchFrames(spec)/spec.fps;
export function captureVersion(version,plan){
 if(version===4){if(!plan)throw Error('Missing saved creative plan');return captureForPlan(plan);}
 if(version===3)return LEGACY_PLAN_CAPTURE;
 if(version===2)return LEGACY_LONG_CAPTURE;
 if(version===1||version===undefined)return LEGACY_CAPTURE;
 throw Error('Unsupported raw capture format version: '+version);
}
