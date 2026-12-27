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
