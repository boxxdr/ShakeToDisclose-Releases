"use strict";
(()=>{
const $=id=>document.getElementById(id), play=$("play"), status=$("status"), motion=$("motion"), indicator=$("motionStatus");
const api=window.browserControls;
if(!api||!window.globeAssets){status.textContent="The 3D assets could not load. Try refreshing or use the Android download.";play.textContent="Globe unavailable";return;}
let enabled=false, gotSample=false, gravity=[0,9.81,0], last=0, syntheticUntil=0, shakeTimer=null, permissionPending=false;
const finite=v=>v&&[v.x,v.y,v.z].every(Number.isFinite);
const angle=()=>((screen.orientation&&screen.orientation.angle)||window.orientation||0)*Math.PI/180;
function rotate(x,y,z){const a=angle(),c=Math.cos(a),s=Math.sin(a);return [x*c+y*s,-x*s+y*c,z];}
function handle(e){
 const now=performance.now();if(now-last<24)return;last=now;
 const all=e.accelerationIncludingGravity, lin=e.acceleration;
 if(!finite(all)&&!finite(lin))return;
 if(!gotSample){gotSample=true;motion.textContent="Motion on";indicator.textContent="Tilt or shake your phone";}
 let a=[0,0,0];
 if(finite(all)){
  const raw=rotate(all.x,all.y,all.z);
  if(finite(lin)){a=rotate(lin.x,lin.y,lin.z);gravity=raw.map((v,i)=>v-a[i]);}
  else{gravity=gravity.map((v,i)=>.9*v+.1*raw[i]);a=raw.map((v,i)=>v-gravity[i]);}
 }else if(finite(lin))a=rotate(lin.x,lin.y,lin.z);
 if(now>=syntheticUntil)window.motion(...gravity,...a);
}
async function enableMotion(){
 if(enabled||permissionPending)return;
 if(!window.DeviceMotionEvent){indicator.textContent="Motion sensors unavailable. Use Shake globe.";motion.textContent="No motion sensor";return;}
 permissionPending=true;
 try{
  if(typeof DeviceMotionEvent.requestPermission==="function"){
   const result=await DeviceMotionEvent.requestPermission();
   if(result!=="granted"){indicator.textContent="Motion not allowed. Use Shake globe.";return;}
  }
  window.addEventListener("devicemotion",handle,{passive:true});enabled=true;
  indicator.textContent="Waiting for motion sensor…";
  setTimeout(()=>{if(!gotSample){indicator.textContent="No motion readings yet. Shake button works on any device.";motion.textContent="Motion unavailable";}},3000);
 }catch(e){indicator.textContent="Motion permission unavailable. Use Shake globe.";}finally{permissionPending=false;}
}
function shake(){
 api.startAudio();api.shake();clearInterval(shakeTimer);const start=performance.now();syntheticUntil=start+1000;
 shakeTimer=setInterval(()=>{const t=(performance.now()-start)/1000;if(t>=.85){clearInterval(shakeTimer);window.motion(...gravity,0,0,0);return;}window.motion(...gravity,14*Math.sin(t*29),16*Math.cos(t*24),8*Math.sin(t*37));},32);
}
play.disabled=false;play.textContent="Play snow globe";status.textContent="Ready to play!";
play.addEventListener("click",()=>{api.startAudio();if("ontouchstart" in window||navigator.maxTouchPoints>0)enableMotion();$("start").hidden=true;});
motion.disabled=false;motion.addEventListener("click",()=>{api.startAudio();enableMotion();});
$("shake").disabled=false;$("shake").addEventListener("click",shake);
$("in").addEventListener("click",()=>api.zoomBy(.84));$("out").addEventListener("click",()=>api.zoomBy(1.18));$("reset").addEventListener("click",api.reset);
document.addEventListener("visibilitychange",()=>{if(document.hidden){clearInterval(shakeTimer);window.pauseGlobe();}else window.resumeGlobe();});
window.addEventListener("pagehide",()=>window.pauseGlobe());window.addEventListener("pageshow",()=>{if(!document.hidden)window.resumeGlobe();});
$("scene").addEventListener("webglcontextlost",e=>{e.preventDefault();$("err").textContent="Graphics context lost. Please refresh the page.";});
})();