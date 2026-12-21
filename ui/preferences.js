
(function(){const hud=document.getElementById('hud');if(!hud)return;const defaults={Opacity:65,Size:100,Color:'#e0e8ed',Stats:true,Compass:true,Progress:true,Mission:true,Aim:true};let prefs={...defaults};try{const stored=JSON.parse(localStorage.getItem('sunward.hud.appearance.v1')||'{}');for(const k of Object.keys(defaults)){if(typeof stored[k]===typeof defaults[k])prefs[k]=stored[k]}}catch(e){}const keys=Object.keys(defaults);const control=k=>document.getElementById('swHud'+k);function apply(){
 prefs.Opacity=Math.max(20,Math.min(100,prefs.Opacity));
 prefs.Size=Math.max(75,Math.min(150,prefs.Size));
 if(!/^#[0-9a-f]{6}$/i.test(prefs.Color))prefs.Color=defaults.Color;
 for(const id of ['sampleInstrument','sampleHeading']){
  const card=document.getElementById(id);
  card.style.background='rgba(30,32,34,'+prefs.Opacity/100+')';
  card.style.color=prefs.Color;card.style.fontSize=13*prefs.Size/100+'px';
 }
 document.getElementById('opacityValue').textContent=prefs.Opacity+'%';
 document.getElementById('sizeValue').textContent=prefs.Size+'%';
 hud.style.setProperty('--sw-hud-opacity',Math.max(20,Math.min(100,prefs.Opacity))/100);hud.style.setProperty('--sw-hud-size',Math.max(75,Math.min(150,prefs.Size))/100);hud.style.setProperty('--sw-hud-color',/^#[0-9a-f]{6}$/i.test(prefs.Color)?prefs.Color:defaults.Color);for(const k of keys.filter(k=>typeof defaults[k]==='boolean'))hud.classList.toggle('sw-hide-'+k.toLowerCase(),!prefs[k]);try{localStorage.setItem('sunward.hud.appearance.v1',JSON.stringify(prefs))}catch(e){}}function sync(){for(const k of keys){const el=control(k);if(el.type==='checkbox')el.checked=prefs[k];else el.value=prefs[k]}apply()}for(const k of keys){const el=control(k);el.addEventListener('input',()=>{prefs[k]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value;apply()})}document.getElementById('swHudReset').addEventListener('click',()=>{prefs={...defaults};sync()});sync()})();
