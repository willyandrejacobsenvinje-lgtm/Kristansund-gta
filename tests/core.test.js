import test from 'node:test';
import assert from 'node:assert/strict';
import {project,parseMap,demoMap,spawnPoint,updateVehicle,makeCollisionIndex,CENTER} from '../src/core.js';
test('local coordinate system is centered and east is positive x',()=>{assert.deepEqual(project(CENTER.lat,CENTER.lng),{x:0,z:0});assert.ok(project(CENTER.lat,CENTER.lng+.001).x>0);assert.ok(project(CENTER.lat+.001,CENTER.lng).z<0);});
test('road and buildings are extracted from Overpass format',()=>{const p={lat:CENTER.lat,lon:CENTER.lng};const q={lat:p.lat+.001,lon:p.lon+.001};const d=parseMap({elements:[{type:'way',id:1,tags:{highway:'residential'},geometry:[p,q]},{type:'way',id:2,tags:{building:'yes','building:levels':'2'},geometry:[p,q,{lat:q.lat,lon:p.lon},p]}]});assert.equal(d.roads.length,1);assert.equal(d.buildings[0].height,7);assert.ok(d.real);});
test('demo spawns on a road and car accelerates forwards',()=>{let s={...spawnPoint(demoMap()),speed:0};s=updateVehicle(s,{forward:true,reverse:false,left:false,right:false,brake:false},.1);assert.ok(s.speed>0);assert.ok(Number.isFinite(s.x));});
test('braking does not reverse vehicle',()=>{const v={x:0,z:0,yaw:0,speed:1};assert.equal(updateVehicle(v,{forward:false,reverse:false,brake:true,left:false,right:false},.1).speed,0);});
test('collision index detects building and ignores far-away positions',()=>{const m=demoMap();const hit=makeCollisionIndex(m.buildings);const p=m.buildings[0].points[0];assert.equal(hit(p.x+5,p.z+5),true);assert.equal(hit(5000,5000),false);});
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
test('bundled Kristiansund snapshot decodes and has a safe spawn',()=>{
 const data=JSON.parse(gunzipSync(readFileSync(new URL('../data/kristiansund.json.gz',import.meta.url))));
 const map=parseMap(data);assert.equal(map.roads.length,568);assert.equal(map.buildings.length,2492);
 const s=spawnPoint(map);assert.equal(makeCollisionIndex(map.buildings)(s.x,s.z),false);
});

import {makeElevationSampler,vehicleTerrainPose} from '../src/core.js';
test('elevation sampler interpolates and clamps outside grid',()=>{
 const h=makeElevationSampler({width:2,height:2,originX:0,originZ:0,stepX:10,stepZ:10,values:[0,10,20,30]});
 assert.equal(h(5,5),15);assert.equal(h(-1,-1),0);assert.equal(h(100,100),30);
 assert.equal(makeElevationSampler(null)(123,456),0);
});
test('vehicle terrain pose follows a slope',()=>{
 const h=(x,z)=>-z/10;
 const p=vehicleTerrainPose({x:0,z:-50,yaw:0},h);
 assert.ok(p.pitch>0);assert.equal(p.y,5.16);assert.ok(Math.abs(p.roll)<1e-9);
});
test('Kartverket elevation grid covers full map and includes hills',()=>{
 const e=JSON.parse(gunzipSync(readFileSync(new URL('../data/kristiansund-elevation.json.gz',import.meta.url))));
 const h=makeElevationSampler(e);
 assert.equal(e.values.length,53361);assert.ok(Math.max(...e.values)>70);assert.ok(h(0,0)>0);
 assert.ok(e.originX<=-1149.99&&e.originX+e.stepX*(e.width-1)>=1149.99);
});

import {toLatLon,nearestRoad,compassDirection} from '../src/core.js';
test('navigation converts local coordinates back to geographic coordinates',()=>{
 const pt={lat:63.11423,lon:7.73104};const local=project(pt.lat,pt.lon);const p=toLatLon(local.x,local.z);
 assert.ok(Math.abs(p.lat-pt.lat)<1e-9);assert.ok(Math.abs(p.lon-pt.lon)<1e-9);
});
test('nearest street finds closest point on a road, not just the endpoints',()=>{
 const map={roads:[{name:'Testgata',width:6,type:'residential',points:[{x:0,z:0},{x:100,z:0}]},{name:'',points:[{x:0,z:30},{x:100,z:30}]}]};
 const r=nearestRoad(map,50,3);assert.equal(r.name,'Testgata');assert.equal(r.distance,3);assert.equal(r.x,50);
 assert.equal(nearestRoad(map,50,29,{namedOnly:true}).name,'Testgata');
 assert.equal(compassDirection(Math.PI/2),'Ø');assert.equal(compassDirection(-Math.PI/2),'V');
});
test('real map includes named roads for navigation',()=>{
 const map=parseMap(JSON.parse(gunzipSync(readFileSync(new URL('../data/kristiansund.json.gz',import.meta.url)))));
 const s=spawnPoint(map);const near=nearestRoad(map,s.x,s.z,{namedOnly:true});
 assert.ok(near?.name);assert.ok(near.distance<65);
});

import {adjustLook,cameraView} from '../src/core.js';
test('S brakes moving car and only reverses after holding at a stop',()=>{
 let s={x:0,z:0,yaw:0,speed:10};s=updateVehicle(s,{backward:true},.1);assert.ok(s.speed>0&&s.speed<10);
 s={x:0,z:0,yaw:0,speed:.1};s=updateVehicle(s,{backward:true},.1);assert.equal(s.speed,0);
 for(let i=0;i<4;i++)s=updateVehicle(s,{backward:true},.1);
 assert.ok(s.speed<0);
});
test('handbrake prevents reversing and creates stronger turn with travel lag',()=>{
 const v={x:0,z:0,yaw:0,speed:16};
 const service=updateVehicle(v,{brake:true,right:true},.1);
 const hand=updateVehicle(v,{handbrake:true,right:true},.1);
 assert.ok(hand.speed<service.speed);assert.ok(hand.yaw>service.yaw);assert.ok(hand.travelYaw<hand.yaw);
 assert.equal(updateVehicle({x:0,z:0,yaw:0,speed:.1},{handbrake:true},.1).speed,0);
});
test('mouse look changes camera independently from car yaw and clamps pitch',()=>{
 const state={x:0,z:0,yaw:0},height=()=>0;
 const l=adjustLook({yaw:0,pitch:0},150,-80);
 const first=cameraView(state,{yaw:0,pitch:0},2,height),look=cameraView(state,l,2,height);
 assert.equal(state.yaw,0);assert.ok(look.target[0]>first.target[0]);assert.ok(look.target[1]>first.target[1]);
 assert.equal(adjustLook(l,0,-10000).pitch,.84);
 const chase=cameraView(state,l,0,height);assert.ok(chase.position[0]<0);
});

import {normalizeKey,createKeyboardState} from '../src/keyboard.js';
test('keyboard accepts code, key-only and legacy key codes',()=>{
 assert.equal(normalizeKey({code:'KeyW'}),'KeyW');
 assert.equal(normalizeKey({code:'Unidentified',key:'w'}),'KeyW');
 assert.equal(normalizeKey({keyCode:87}),'KeyW');
 assert.equal(normalizeKey({key:'ArrowUp'}),'ArrowUp');
 assert.equal(normalizeKey({key:' '}),'Space');
});
test('keyboard holds two aliases independently and clears input',()=>{
 const k=createKeyboardState();
 k.set({code:'KeyW'},true);k.set({key:'ArrowUp'},true);
 assert.equal(k.read().forward,true);
 k.set({code:'KeyW'},false);assert.equal(k.read().forward,true);
 k.set({key:'ArrowUp'},false);assert.equal(k.read().forward,false);
 k.set({key:'W'},true);k.clear();assert.equal(k.read().forward,false);
});

import {driveStep,automaticGear} from '../src/core.js';
test('automatic gear indicates drive demand when car is stopped',()=>{
 const state={x:0,z:0,yaw:0,speed:0};
 assert.equal(automaticGear(state,{forward:true}),'D');
 assert.equal(automaticGear(state,{}),'N');
 assert.equal(automaticGear(state,{handbrake:true}),'HB');
});
test('collision keeps reverse hold progress instead of trapping stopped car',()=>{
 let s={x:0,z:0,yaw:0,speed:0};let r;
 // A wall begins just in front of the bumper. Forward movement is blocked.
 const hit=(x,z)=>z<-.001;
 r=driveStep(s,{forward:true},.05,hit);
 assert.equal(r.blocked,true);assert.equal(r.state.speed,0);s=r.state;
 for(let i=0;i<8;i++){r=driveStep(s,{backward:true},.05,hit);s=r.state;}
 assert.ok(s.speed<0);assert.ok(s.z>0);
});
test('real map spawns safely and advances under throttle for five seconds',()=>{
 const map=parseMap(JSON.parse(gunzipSync(readFileSync(new URL('../data/kristiansund.json.gz',import.meta.url)))));
 const start=spawnPoint(map),hit=makeCollisionIndex(map.buildings);let s={...start,speed:0};
 for(let i=0;i<200;i++)s=driveStep(s,{forward:true},.025,hit).state;
 assert.ok(Math.hypot(s.x-start.x,s.z-start.z)>20);
 assert.ok(s.speed>10);
});
test('latest pedal takes priority if a brake release event is lost',()=>{
 const k=createKeyboardState();
 k.set({code:'KeyW',repeat:false},true);
 k.set({code:'KeyS',repeat:false},true);
 assert.equal(k.read().backward,true);assert.equal(k.read().forward,false);
 // No S key-up: a fresh W command still releases braking.
 k.set({code:'KeyW',repeat:false},true);
 assert.equal(k.read().forward,true);assert.equal(k.read().backward,false);
 k.set({code:'KeyS',repeat:true},true);
 assert.equal(k.read().forward,true);
 k.set({code:'Space',repeat:false},true);assert.equal(k.read().handbrake,true);
 k.set({code:'KeyW',repeat:false},true);assert.equal(k.read().handbrake,false);
 assert.equal(k.read().forward,true);
 k.clear();assert.equal(k.read().forward,false);
});
test('pedal arbitration accelerates again after both service brake and handbrake',()=>{
 const k=createKeyboardState();let state={x:0,z:0,yaw:0,speed:0};
 const run=(seconds)=>{for(let i=0;i<seconds*40;i++)state=updateVehicle(state,k.read(),.025);};
 k.set({code:'KeyW'},true);run(1);assert.ok(state.speed>4);
 k.set({code:'KeyS'},true);run(.5);assert.ok(state.speed<2);
 k.set({code:'KeyW',repeat:false},true);run(1);assert.ok(state.speed>4);
 k.set({code:'Space'},true);run(.7);assert.ok(state.speed<.3);
 k.set({code:'KeyW',repeat:false},true);run(1);assert.ok(state.speed>4);
});
test('stale brake does not come back after accelerator is released',()=>{
 const k=createKeyboardState();
 k.set({code:'KeyS',repeat:false},true);k.set({code:'KeyW',repeat:false},true);
 k.set({code:'KeyS',repeat:true},true);k.set({code:'KeyW'},false);
 assert.equal(k.read().backward,false);
 k.set({code:'KeyS'},false);k.set({code:'KeyS',repeat:false},true);
 assert.equal(k.read().backward,true);
});
test('accelerator builds speed from zero even at 240, 280, 300 and 360 Hz',()=>{
 for(const hz of [240,280,300,360,1000]){
  let v={x:0,z:0,yaw:0,speed:0};
  for(let i=0;i<hz;i++)v=updateVehicle(v,{forward:true},1/hz);
  assert.ok(v.speed>5, 'No acceleration at '+hz+' Hz');
  // Bring the vehicle to a full stop, then accelerate from rest again.
  for(let i=0;i<hz;i++)v=updateVehicle(v,{brake:true},1/hz);
  assert.equal(v.speed,0);
  for(let i=0;i<hz;i++)v=updateVehicle(v,{forward:true},1/hz);
  assert.ok(v.speed>5,'No acceleration after braking at '+hz+' Hz');
 }
});
test('reverse starts from zero at ultra-high refresh after the hold delay',()=>{
 let v={x:0,z:0,yaw:0,speed:0};
 for(let i=0;i<360;i++)v=updateVehicle(v,{backward:true},1/360);
 assert.ok(v.speed< -2);
});

import {interpolateVehicle,createPoseBuffer} from '../src/core.js';
test('visual interpolation follows shortest angular arc and preserves position endpoints',()=>{
 const a={x:0,z:0,yaw:Math.PI-.1,speed:0},b={x:10,z:20,yaw:-Math.PI+.1,speed:10};
 const q=interpolateVehicle(a,b,.5);assert.equal(q.x,5);assert.equal(q.z,10);assert.ok(Math.abs(Math.abs(q.yaw)-Math.PI)<1e-9);assert.equal(q.speed,5);
 assert.equal(interpolateVehicle(a,b,0).x,0);assert.equal(interpolateVehicle(a,b,1).x,10);
});
test('60 Hz physics snapshots give continuous motion at 300 Hz rendering',()=>{
 const buffer=createPoseBuffer(16);let state={x:0,z:0,yaw:0,speed:10};buffer.reset(state,0);
 const frames=[];for(let n=1;n<=150;n++){const t=n*1000/300;if(n%5===0){state={...state,x:t/100};buffer.push(state,t);}
 if(t>40)frames.push(buffer.sample(t,20).x);}
 for(let i=1;i<frames.length;i++){assert.ok(frames[i]>frames[i-1],'Repeated position at high FPS');assert.ok(Math.abs((frames[i]-frames[i-1])-1/30)<1e-8);}
});
test('reset clears old visual samples instead of animating between old and new spawn',()=>{
 const b=createPoseBuffer();b.reset({x:0,z:0,yaw:0,speed:0},0);b.push({x:100,z:0,yaw:0,speed:20},10);b.reset({x:5,z:2,yaw:1,speed:0},20);
 assert.equal(b.sample(21,20).x,5);assert.equal(b.sample(21,20).z,2);
});
