// One shared format for renderer, recorder and editor; keep both older raw formats.
export const CURRENT_CAPTURE=Object.freeze({version:3,width:1080,height:1920,fps:60,secondsPerReel:20,reels:3,bitrate:24000000});
export const LEGACY_LONG_CAPTURE=Object.freeze({...CURRENT_CAPTURE,version:2});
export const LEGACY_CAPTURE=Object.freeze({version:1,width:1080,height:1920,fps:30,secondsPerReel:8,reels:3,bitrate:16000000});
export const framesPerReel=spec=>spec.fps*spec.secondsPerReel;
export const batchFrames=spec=>framesPerReel(spec)*spec.reels;
export const batchSeconds=spec=>spec.secondsPerReel*spec.reels;
export function captureVersion(version){
 if(version===CURRENT_CAPTURE.version)return CURRENT_CAPTURE;
 if(version===LEGACY_LONG_CAPTURE.version)return LEGACY_LONG_CAPTURE;
 if(version===LEGACY_CAPTURE.version||version===undefined)return LEGACY_CAPTURE;
 throw Error('Unsupported raw capture format version: '+version);
}
