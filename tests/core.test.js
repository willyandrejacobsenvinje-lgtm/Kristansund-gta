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
