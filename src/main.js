import * as THREE from 'three';
import {parseMap,demoMap,spawnPoint,updateVehicle,makeCollisionIndex,makeElevationSampler,vehicleTerrainPose} from './core.js';
import {createWorld,disposeWorld,createCar} from './render.js';

const $=id=>document.getElementById(id),status=$('map-status'),source=$('source');
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.setClearColor(0xafd0e1);$('view').appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0xb9d6e5);scene.fog=new THREE.Fog(0xb9d6e5,170,950);
scene.add(new THREE.HemisphereLight(0xf2f8ff,0x6c7564,2.25));const sun=new THREE.DirectionalLight(0xffe4bd,2.2);sun.position.set(-65,100,45);scene.add(sun);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,1600),{car}=createCar();scene.add(car);
const input={forward:false,reverse:false,left:false,right:false,brake:false};
const keymap={KeyW:'forward',ArrowUp:'forward',KeyS:'reverse',ArrowDown:'reverse',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'brake'};
let world,map,state,collision,heightAt=makeElevationSampler(null),mode=0,last=performance.now(),loadBusy=false;
function reset(){state={...spawnPoint(map),speed:0};const y=heightAt(state.x,state.z);camera.position.set(state.x,y+8,state.z+15);car.position.set(state.x,y+.16,state.z);}
function loadWorld(newMap,elevation=null){heightAt=makeElevationSampler(elevation);if(world){scene.remove(world);disposeWorld(world);}map=newMap;world=createWorld(map,heightAt);scene.add(world);collision=makeCollisionIndex(map.buildings);reset();source.textContent=map.source;status.textContent=map.real?map.roads.length+' veiforløp · '+map.buildings.length+' bygninger. '+(heightAt.real?'Kartverket-høyder (10 m).':'Flatt terreng. '):'Fiktivt testområde. Last ekte Kristiansund.';drawMap();}
function clearInput(){Object.keys(input).forEach(k=>input[k]=false);document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('active'));}
window.addEventListener('keydown',e=>{if(keymap[e.code]){e.preventDefault();input[keymap[e.code]]=true;}else if(!e.repeat&&e.code==='KeyC')switchCamera();else if(!e.repeat&&e.code==='KeyR')reset();});
window.addEventListener('keyup',e=>{if(keymap[e.code]){e.preventDefault();input[keymap[e.code]]=false;}});window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',clearInput);
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;const stop=()=>{input[k]=false;b.classList.remove('active');};b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);input[k]=true;b.classList.add('active');});['pointerup','pointercancel','lostpointercapture'].forEach(t=>b.addEventListener(t,stop));});
function switchCamera(){mode=(mode+1)%3;$('camera').textContent=['Kamera','Ovenfra','Panser'][mode];}
$('camera').onclick=switchCamera;$('reset').onclick=reset;
const mc=$('minimap'),ctx=mc.getContext('2d'),mapLayer=document.createElement('canvas');mapLayer.width=mapLayer.height=180;
function drawMap(){
 const c=mapLayer.getContext('2d'),s=map.real ? .10 : .29;c.fillStyle='#25383c';c.fillRect(0,0,180,180);c.strokeStyle='#687f81';c.lineWidth=1.3;
 for(const r of map.roads){c.beginPath();r.points.forEach((p,i)=>i?c.lineTo(90+p.x*s,90+p.z*s):c.moveTo(90+p.x*s,90+p.z*s));c.stroke();}
 c.fillStyle='#a6b29a';for(const b of map.buildings){c.beginPath();b.points.forEach((p,i)=>i?c.lineTo(90+p.x*s,90+p.z*s):c.moveTo(90+p.x*s,90+p.z*s));c.closePath();c.fill();}
}
function minimap(){const s=map.real ? .10 : .29;ctx.drawImage(mapLayer,0,0);ctx.save();ctx.translate(Math.max(4,Math.min(176,90+state.x*s)),Math.max(4,Math.min(176,90+state.z*s)));ctx.rotate(state.yaw);ctx.fillStyle='#edbc58';ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4,4);ctx.lineTo(-4,4);ctx.closePath();ctx.fill();ctx.restore();}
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
 const n=updateVehicle(state,input,dt);if(collision(n.x,n.z)||Math.abs(n.x)>1100||Math.abs(n.z)>1100){state={...state,yaw:n.yaw,speed:0};}else state=n;
 const pose=vehicleTerrainPose(state,heightAt);car.position.set(state.x,pose.y,state.z);car.rotation.set(pose.pitch,-state.yaw,pose.roll,'YXZ');
 const fx=Math.sin(state.yaw),fz=-Math.cos(state.yaw),y=heightAt(state.x,state.z);
 if(mode===1){target.set(state.x,y+24,state.z+1);look.set(state.x,y,state.z);}else if(mode===2){target.set(state.x+fx*1.4,y+1.85,state.z+fz*1.4);look.set(state.x+fx*28,heightAt(state.x+fx*28,state.z+fz*28)+2,state.z+fz*28);}else{target.set(state.x-fx*10,Math.max(y,heightAt(state.x-fx*10,state.z-fz*10))+5.8,state.z-fz*10);look.set(state.x+fx*5,heightAt(state.x+fx*5,state.z+fz*5)+1.5,state.z+fz*5);}
 camera.position.lerp(target,1-Math.exp(-dt*6));camera.lookAt(look);const kmh=Math.round(Math.abs(state.speed)*3.6);$('speed').textContent=kmh;$('gear').textContent=state.speed<-.3?'R':state.speed>.3?'D':'N';$('speed-bar').style.width=Math.min(100,kmh/116*100)+'%';minimap();renderer.render(scene,camera);requestAnimationFrame(render);
}
requestAnimationFrame(render);window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
