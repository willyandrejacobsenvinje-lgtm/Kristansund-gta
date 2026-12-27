import * as THREE from 'three';
import {parseMap,demoMap,spawnPoint,updateVehicle,makeCollisionIndex,makeElevationSampler,vehicleTerrainPose,cameraView} from './core.js?v=0.4.1';
import {createWorld,disposeWorld,createCar} from './render.js?v=0.4.1';
import {createNavigation} from './navigation.js?v=0.4.1';
import {createLookControl} from './look.js?v=0.4.1';
import {normalizeKey,createKeyboardState} from './keyboard.js?v=0.4.1';

const $=id=>document.getElementById(id),status=$('map-status'),source=$('source'),nav=createNavigation();
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.setClearColor(0xafd0e1);$('view').appendChild(renderer.domElement);renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Spillområde med tastaturkontroll');renderer.domElement.addEventListener('pointerdown',()=>renderer.domElement.focus({preventScroll:true}));
const scene=new THREE.Scene();scene.background=new THREE.Color(0xb9d6e5);scene.fog=new THREE.Fog(0xb9d6e5,170,950);
scene.add(new THREE.HemisphereLight(0xf2f8ff,0x6c7564,2.25));const sun=new THREE.DirectionalLight(0xffe4bd,2.2);sun.position.set(-65,100,45);scene.add(sun);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,1600),{car}=createCar();scene.add(car);
const mouseLook=createLookControl(renderer.domElement,$('mouse-look'),$('look-hint'),nav.isOpen);
const input={forward:false,backward:false,reverse:false,left:false,right:false,brake:false,handbrake:false},touchInput={...input};
const hudKeys=[...document.querySelectorAll('[data-key-status]')];
function refreshInput(keyboardState={}){
 for(const k of Object.keys(input))input[k]=!!keyboardState[k]||!!touchInput[k];
 for(const el of hudKeys)el.classList.toggle('down',!!input[el.dataset.keyStatus]);
}
const keys=createKeyboardState(refreshInput);
let world,map,state,collision,heightAt=makeElevationSampler(null),mode=0,last=performance.now(),loadBusy=false;
function reset(){mouseLook.reset();state={...spawnPoint(map),speed:0};const y=heightAt(state.x,state.z);camera.position.set(state.x,y+8,state.z+15);car.position.set(state.x,y+.16,state.z);}
function loadWorld(newMap,elevation=null){heightAt=makeElevationSampler(elevation);if(world){scene.remove(world);disposeWorld(world);}map=newMap;world=createWorld(map,heightAt);scene.add(world);collision=makeCollisionIndex(map.buildings);reset();source.textContent=map.source;status.textContent=map.real?map.roads.length+' veiforløp · '+map.buildings.length+' bygninger. '+(heightAt.real?'Kartverket-høyder (10 m).':'Flatt terreng. '):'Fiktivt testområde. Last ekte Kristiansund.';nav.setMap(map,world.children[0]?.material?.map?.image);nav.update(state,performance.now(),true);}
function clearInput(){Object.keys(touchInput).forEach(k=>touchInput[k]=false);keys.clear();document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('active'));}
function handleDown(e){
 const key=normalizeKey(e);
 if(!e.repeat&&key==='KeyM'){e.preventDefault();clearInput();mouseLook.unlock();nav.toggle();return;}
 if(nav.isOpen())return;
 // Text and file inputs retain their ordinary keyboard behavior.
 if(e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;
 if(keys.set(e,true)){e.preventDefault();return;}
 if(e.repeat)return;
 if(key==='KeyC'){e.preventDefault();switchCamera();}
 else if(key==='KeyR'){e.preventDefault();reset();}
 else if(key==='KeyV'){e.preventDefault();mouseLook.reset();}
}
function handleUp(e){if(keys.set(e,false))e.preventDefault();}
window.addEventListener('keydown',handleDown,{capture:true});
window.addEventListener('keyup',handleUp,{capture:true});
window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;const stop=()=>{touchInput[k]=false;refreshInput(keys.read());b.classList.remove('active');};b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touchInput[k]=true;refreshInput(keys.read());b.classList.add('active');});['pointerup','pointercancel','lostpointercapture'].forEach(t=>b.addEventListener(t,stop));});
function switchCamera(){mouseLook.reset();mode=(mode+1)%3;$('camera').textContent=['Kamera','Ovenfra','Panser'][mode];}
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
const target=new THREE.Vector3(),look=new THREE.Vector3();
function render(now){const dt=Math.min(.035,Math.max(0,(now-last)/1000));last=now;
 if(!nav.isOpen()){const n=updateVehicle(state,input,dt);if(collision(n.x,n.z)||Math.abs(n.x)>1100||Math.abs(n.z)>1100){state={...state,yaw:n.yaw,travelYaw:n.yaw,speed:0,backwardHold:0};}else state=n;}else{clearInput();mouseLook.unlock();state.speed=0;state.backwardHold=0;}
 const pose=vehicleTerrainPose(state,heightAt);car.position.set(state.x,pose.y,state.z);car.rotation.set(pose.pitch,-state.yaw,pose.roll,'YXZ');
 const view=cameraView(state,mouseLook.get(),mode,heightAt);target.set(...view.position);look.set(...view.target);
 camera.position.lerp(target,1-Math.exp(-dt*6));camera.lookAt(look);const kmh=Math.round(Math.abs(state.speed)*3.6);$('speed').textContent=kmh;$('gear').textContent=input.handbrake?'HB':state.speed<-.3?'R':state.speed>.3?'D':'N';$('speed-bar').style.width=Math.min(100,kmh/116*100)+'%';nav.update(state,now);renderer.render(scene,camera);requestAnimationFrame(render);
}
requestAnimationFrame(render);window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
