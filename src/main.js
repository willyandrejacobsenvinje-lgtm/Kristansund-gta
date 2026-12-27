import * as THREE from 'three';
import {parseMap,demoMap,spawnPoint,updateVehicle,makeCollisionIndex,makeElevationSampler,vehicleTerrainPose,cameraView,driveStep,automaticGear,createPoseBuffer} from './core.js?v=0.4.5';
import {createWorld,disposeWorld,createCar} from './render.js?v=0.4.5';
import {createNavigation} from './navigation.js?v=0.4.5';
import {createLookControl} from './look.js?v=0.4.5';
import {normalizeKey,createKeyboardState} from './keyboard.js?v=0.4.5';

const $=id=>document.getElementById(id),status=$('map-status'),source=$('source'),nav=createNavigation();
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.setClearColor(0xafd0e1);$('view').appendChild(renderer.domElement);renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Spillområde med tastaturkontroll');renderer.domElement.addEventListener('pointerdown',()=>renderer.domElement.focus({preventScroll:true}));
const scene=new THREE.Scene();scene.background=new THREE.Color(0xb9d6e5);scene.fog=new THREE.Fog(0xb9d6e5,170,950);
scene.add(new THREE.HemisphereLight(0xf2f8ff,0x6c7564,2.25));const sun=new THREE.DirectionalLight(0xffe4bd,2.2);sun.position.set(-65,100,45);scene.add(sun);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.3,1250),{car}=createCar();scene.add(car);
const mouseLook=createLookControl(renderer.domElement,$('mouse-look'),$('look-hint'),nav.isOpen);
const input={forward:false,backward:false,reverse:false,left:false,right:false,brake:false,handbrake:false},touchInput={...input};
const hudKeys=[...document.querySelectorAll('[data-key-status]')];
function refreshInput(keyboardState={}){
 for(const k of Object.keys(input))input[k]=!!keyboardState[k]||!!touchInput[k];
 for(const el of hudKeys)el.classList.toggle('down',!!input[el.dataset.keyStatus]);
}
const keys=createKeyboardState(refreshInput);
let world,map,state,collision,heightAt=makeElevationSampler(null),mode=0,loadBusy=false,blocked=false;
let lastSim=performance.now(),lastRender=performance.now(),lastFrame=performance.now(),lastSimTick=performance.now(),simError=null,renderError=null,navError=null,simTicks=0,renderFrames=0,statsAt=performance.now(),testUntil=0,renderRunning=false;
const poses=createPoseBuffer();let visualPitch=0,visualRoll=0,visualReset=true,smoothDelay=20,lastHud=0;
function reset(){clearInput();mouseLook.reset();blocked=false;testUntil=0;lastSim=performance.now();$('drive-status').textContent='';state={...spawnPoint(map),speed:0};poses.reset(state,performance.now());visualReset=true;const y=heightAt(state.x,state.z);camera.position.set(state.x,y+8,state.z+15);car.position.set(state.x,y+.16,state.z);}
function loadWorld(newMap,elevation=null){heightAt=makeElevationSampler(elevation);if(world){scene.remove(world);disposeWorld(world);}map=newMap;world=createWorld(map,heightAt);scene.add(world);collision=makeCollisionIndex(map.buildings);reset();source.textContent=map.source;status.textContent=map.real?map.roads.length+' veiforløp · '+map.buildings.length+' bygninger. '+(heightAt.real?'Kartverket-høyder (10 m).':'Flatt terreng. '):'Fiktivt testområde. Last ekte Kristiansund.';nav.setMap(map,world.children[0]?.material?.map?.image);nav.update(state,performance.now(),true);}
function clearInput(){Object.keys(touchInput).forEach(k=>touchInput[k]=false);keys.clear();document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('active'));}
function handleDown(e){
 const key=normalizeKey(e);
 if(!e.repeat&&key==='KeyM'){e.preventDefault();clearInput();mouseLook.unlock();nav.toggle();return;}
 if(nav.isOpen())return;
 // Text and file inputs retain their ordinary keyboard behavior.
 if(e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;
 if(key==='KeyW'||key==='ArrowUp'){touchInput.brake=false;touchInput.handbrake=false;touchInput.reverse=false;touchInput.backward=false;}
 if(keys.set(e,true)){testUntil=0;e.preventDefault();return;}
 if(e.repeat)return;
 if(key==='KeyC'){e.preventDefault();switchCamera();}
 else if(key==='KeyR'){e.preventDefault();reset();}
 else if(key==='KeyV'){e.preventDefault();mouseLook.reset();}
}
function handleUp(e){if(keys.set(e,false))e.preventDefault();}
window.addEventListener('keydown',handleDown,{capture:true});
window.addEventListener('keyup',handleUp,{capture:true});
window.addEventListener('blur',clearInput);document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)clearInput();});document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;const stop=()=>{touchInput[k]=false;refreshInput(keys.read());b.classList.remove('active');};b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);testUntil=0;touchInput[k]=true;refreshInput(keys.read());b.classList.add('active');});['pointerup','pointercancel','lostpointercapture'].forEach(t=>b.addEventListener(t,stop));});
function switchCamera(){mouseLook.reset();visualReset=true;mode=(mode+1)%3;$('camera').textContent=['Kamera','Ovenfra','Panser'][mode];}
$('camera').onclick=switchCamera;$('reset').onclick=reset;
async function fetchGzipJson(url){
 const r=await fetch(url);if(!r.ok)throw new Error('Kartfilen ble ikke funnet');
 const b=await r.arrayBuffer();let text;
 if(new Uint8Array(b)[0]===31&&new Uint8Array(b)[1]===139){const readable=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));text=await new Response(readable).text();}
 else text=new TextDecoder().decode(b);
 return JSON.parse(text);
}
async function bundledMap(){
 if(loadBusy)return;loadBusy=true;status.textContent='Laster kart og terreng …';$('load-map').disabled=true;
 try{
  const [mapResult,elevationResult]=await Promise.allSettled([fetchGzipJson('./data/kristiansund.json.gz'),fetchGzipJson('./data/kristiansund-elevation.json.gz')]);
  if(mapResult.status==='rejected')throw mapResult.reason;
  const nextMap=parseMap(mapResult.value);
  let elevation=elevationResult.status==='fulfilled'?elevationResult.value:null;
  if(elevation){try{makeElevationSampler(elevation);}catch(error){console.warn(error);elevation=null;}}
  loadWorld(nextMap,elevation);
  if(!elevation)status.textContent+=' Høydedata utilgjengelig.';
 }
 catch(e){status.textContent='Kartimport feilet. Testkartet fungerer. '+e.message;}finally{loadBusy=false;$('load-map').disabled=false;}
}
$('load-map').onclick=bundledMap;
$('map-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{loadWorld(parseMap(JSON.parse(await f.text())));}catch(err){status.textContent=err.message;}e.target.value='';};
loadWorld(demoMap());bundledMap();
const target=new THREE.Vector3(),look=new THREE.Vector3(),smoothLook=new THREE.Vector3();
const speedDisplay=$('speed'),gearDisplay=$('gear'),speedBar=$('speed-bar'),driveStatus=$('drive-status'),motorStatus=$('motor-status');
$('test-drive').onclick=()=>{reset();testUntil=performance.now()+2000;driveStatus.textContent='Testkjøring: gass i 2 sekunder';};
function writeText(el,value){const text=String(value);if(el.textContent!==text)el.textContent=text;}
function showStatus(effectiveInput){
 const kmh=Math.round(Math.abs(state.speed)*3.6);writeText(speedDisplay,kmh);writeText(gearDisplay,automaticGear(state,effectiveInput));const w=Math.min(100,kmh/116*100)+'%';if(speedBar.style.width!==w)speedBar.style.width=w;
 let message='';
 if(simError){message='Kjøremotor: '+String(simError.message||simError).slice(0,100);}
 else if(renderError){message='3D-motor: '+String(renderError.message||renderError).slice(0,100);}
 else if(nav.isOpen()){message='Kart åpent – kjøring pauset';}
 else if(blocked&&(effectiveInput.forward||effectiveInput.backward||effectiveInput.reverse)){message='Blokkert – hold S for revers, eller trykk R.';}
 else if(testUntil>performance.now()){message='Testkjøring pågår';}
 else if(navError){message='Kartfeil: '+String(navError.message||navError).slice(0,80);}
 else if(effectiveInput.forward&&performance.now()-lastFrame>1600){message='3D-visningen svarer ikke. Prøv å åpne direkte i Chrome eller Edge.';}
 writeText(driveStatus,message);
}
// Physics and HUD have their own clock; a slow or stopped WebGL render no longer
// prevents the car state and speedometer from updating.
function simulate(){
 if(!state)return;
 const now=performance.now(),delta=(now-lastSim)/1000,elapsed=delta>0?Math.min(.25,delta):1/60;lastSim=now;
 const desiredDelay=Math.max(20,Math.min(90,elapsed*1100));smoothDelay+=(desiredDelay-smoothDelay)*.1;
 const effectiveInput=testUntil>now?{...input,forward:true,backward:false,reverse:false,brake:false,handbrake:false}:input;
 try{
  blocked=false;
  if(!nav.isOpen()){
   const steps=Math.max(1,Math.ceil(elapsed/.025)),dt=elapsed/steps;
   for(let i=0;i<steps;i++){const result=driveStep(state,effectiveInput,dt,collision);state=result.state;blocked=blocked||result.blocked;}
  }else{clearInput();mouseLook.unlock();state.speed=0;state.backwardHold=0;}
  poses.push(state,now);simError=null;lastSimTick=now;simTicks++;
 }catch(error){simError=error;console.error(error);}
 try{nav.update(state,now);navError=null;}catch(error){navError=error;}
 if(now-lastHud>=35||simError||renderError||blocked){showStatus(effectiveInput);lastHud=now;}
}
function render(){
 renderRunning=true;
 const now=performance.now(),elapsed=Math.min(.25,Math.max(0,(now-lastRender)/1000));lastRender=now;
 try{
  const displayed=poses.sample(now,smoothDelay)||state;
  const pose=vehicleTerrainPose(displayed,heightAt);
  const view=cameraView(displayed,mouseLook.get(),mode,heightAt);target.set(...view.position);look.set(...view.target);
  if(visualReset){
   visualPitch=pose.pitch;visualRoll=pose.roll;camera.position.copy(target);smoothLook.copy(look);visualReset=false;
  }else{
   const bodyBlend=1-Math.exp(-elapsed*12),cameraBlend=1-Math.exp(-elapsed*16);
   visualPitch+=(pose.pitch-visualPitch)*bodyBlend;visualRoll+=(pose.roll-visualRoll)*bodyBlend;
   camera.position.lerp(target,cameraBlend);smoothLook.lerp(look,cameraBlend);
  }
  car.position.set(displayed.x,pose.y,displayed.z);car.rotation.set(visualPitch,-displayed.yaw,visualRoll,'YXZ');camera.lookAt(smoothLook);
  renderer.render(scene,camera);lastFrame=performance.now();renderFrames++;renderError=null;
  requestAnimationFrame(render);
 }catch(error){renderError=error;renderRunning=false;console.error(error);}
}
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();renderError=Error('WebGL-kontekst tapt');});
renderer.domElement.addEventListener('webglcontextrestored',()=>{renderError=null;if(!renderRunning)requestAnimationFrame(render);});
setInterval(simulate,1000/60);
setInterval(()=>{
 const now=performance.now(),period=Math.max(.001,(now-statsAt)/1000),s=Math.round(simTicks/period),r=Math.round(renderFrames/period);
 motorStatus.textContent='SIM '+s+' Hz · 3D '+r+' fps';simTicks=0;renderFrames=0;statsAt=now;
 if(input.forward&&now-lastSimTick>1200){driveStatus.textContent='Kjøresimulering svarer ikke. Oppdater siden.';}
},1000);
requestAnimationFrame(render);window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
