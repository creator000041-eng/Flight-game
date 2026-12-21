

// CrazyGames v3: Basic Launch lifecycle only. No advertising or account integration.
let cgAPI=null,cgLoading=false,cgLoaded=false,cgWanted=false,cgReported=false,cgReady=false;
function cgCall(name){if(!cgAPI)return;try{const r=cgAPI.game[name]();if(r&&typeof r.catch==='function')r.catch(()=>{});}catch(_){} }
function cgSync(){if(!cgAPI)return;if(!cgLoaded&&cgReady){cgLoaded=true;cgCall('loadingStop');}let desired=cgWanted&&cgReady;if(desired!==cgReported){cgReported=desired;cgCall(desired?'gameplayStart':'gameplayStop');}}
function cgPlay(on){cgWanted=!!on;cgSync();}
function cgTerrainReady(){if(cgReady)return;cgReady=true;cgSync();}
function cgInit(){if(!/^https?:$/.test(location.protocol))return;let script=document.createElement('script');script.src='https://sdk.crazygames.com/crazygames-sdk-v3.js';script.async=true;script.onload=async()=>{try{const api=window.CrazyGames?.SDK;if(!api)return;await api.init();cgAPI=api;cgLoading=true;cgCall('loadingStart');cgSync();}catch(_){cgAPI=null;}};script.onerror=()=>{};document.head.appendChild(script);}
cgInit();

let flightError="";window.addEventListener("error",function(e){flightError="Game error: "+e.message;document.querySelector("#notice").style.opacity="1";document.querySelector("#notice").textContent=flightError;});
