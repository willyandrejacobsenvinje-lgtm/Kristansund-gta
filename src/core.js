export const CENTER = {lat:63.112,lng:7.727};
export const BOUNDS = [63.106,7.711,63.120,7.742];
export const rad = Math.PI/180;
export function project(lat,lon,center=CENTER){
  return {x:(lon-center.lng)*111319.49*Math.cos(center.lat*rad),z:(center.lat-lat)*111319.49};
}
const widths={motorway:12,trunk:10,primary:9,secondary:8,tertiary:7,residential:6,unclassified:6,living_street:5,service:3.5};
export function roadWidth(t={}){const w=parseFloat(t.width);return Number.isFinite(w)&&w>=2&&w<=30?w:widths[t.highway]||5;}
export function buildingHeight(t={}){const h=parseFloat(t.height),l=parseFloat(t['building:levels']);return Number.isFinite(h)&&h>0?Math.min(h,80):Number.isFinite(l)&&l>0?Math.min(l*3+1,80):7;}
export function parseMap(d){
  if(!Array.isArray(d?.elements))throw new Error('Kartfilen må være Overpass JSON med elements.');
  const roads=[],buildings=[],waters=[],coast=[];
  for(const e of d.elements){
    if(e.type!=='way'||!Array.isArray(e.geometry)||e.geometry.length<2)continue;
    const t=e.tags||{}, points=e.geometry.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>project(p.lat,p.lon));
    if(points.length<2)continue;
    if(t.highway&&!/^(footway|path|steps|cycleway|pedestrian|bridleway|construction|proposed|track|platform|corridor)$/.test(t.highway))roads.push({id:e.id,points,width:roadWidth(t),name:t.name||'',type:t.highway});
    else if(t.building&&points.length>=4)buildings.push({id:e.id,points,height:buildingHeight(t),color:t['building:colour']||null});
    else if(t.natural==='water'&&points.length>=4)waters.push({points});
    else if(t.natural==='coastline')coast.push({points});
  }
  if(!roads.length)throw new Error('Kartfilen inneholder ingen kjørbare veier.');
  return {roads,buildings,waters,coast,source:'OpenStreetMap',real:true};
}
export function demoMap(){
  const roads=[],buildings=[],waters=[],coast=[];
  for(let t=-180;t<=180;t+=90){roads.push({points:[{x:-270,z:t},{x:270,z:t}],width:7,type:'residential'});roads.push({points:[{x:t,z:-250},{x:t,z:250}],width:7,type:'residential'});}
  let id=0;for(let x=-220;x<=180;x+=90)for(let z=-220;z<=180;z+=90){const a=x+7,b=z+6,w=25+(id%4)*4,d=25+(id%3)*4;buildings.push({id:++id,height:5+(id%4)*3,points:[{x:a,z:b},{x:a+w,z:b},{x:a+w,z:b+d},{x:a,z:b+d},{x:a,z:b}]});}
  return {roads,buildings,waters,coast,source:'Fiktivt testkart',real:false};
}
export function spawnPoint(map){
 const candidates=[];for(const r of map.roads){if(r.width<5)continue;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i];const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<8)continue;const x=(a.x+b.x)/2,z=(a.z+b.z)/2;candidates.push({x,z,yaw:Math.atan2(dx,-dz),score:Math.hypot(x,z)});}}
 candidates.sort((a,b)=>a.score-b.score);return candidates[0]||{x:0,z:0,yaw:0};
}
export function updateVehicle(v,input,dt){
  const speed=v.speed||0,gas=!!input.forward,back=!!input.backward,reverse=!!input.reverse;
  const handbrake=!!input.handbrake,brake=!!input.brake;
  // S is a service brake while travelling forward. Holding S after stopping engages reverse.
  const backwardHold=back&&speed<=.05&&!gas&&!brake&&!handbrake?(v.backwardHold||0)+dt:0;
  const wantsReverse=(reverse||back&&backwardHold>=.30)&&!gas;
  const serviceBrake=brake||back&&speed>.05||reverse&&speed>.05||gas&&speed<-.05;
  const braking=handbrake||serviceBrake;
  let acceleration=gas&&!wantsReverse?7:wantsReverse?-5:0;
  if(braking)acceleration=-Math.sign(speed)*(handbrake?17:13);
  let s=speed+acceleration*dt;
  if(braking&&Math.sign(s)!==Math.sign(speed))s=0;
  s*=Math.exp((braking?-.8:gas||wantsReverse?-.15:-.7)*dt);
  s=Math.max(-8,Math.min(32,s));// Never snap tiny acceleration increments to zero at high refresh rates.
  if(Math.abs(s)<.03&&(braking||(!gas&&!wantsReverse)))s=0;
  const steer=Number(!!input.right)-Number(!!input.left);
  const turn=steer*Math.min(1.7,Math.abs(speed)*.19)*Math.sign(speed)*(handbrake?1.65:1)*dt;
  const yaw=v.yaw+turn;
  // Travel direction lags behind the car during a handbrake turn, approximating rear-wheel slip.
  const oldTravel=Number.isFinite(v.travelYaw)?v.travelYaw:v.yaw;
  const difference=Math.atan2(Math.sin(yaw-oldTravel),Math.cos(yaw-oldTravel));
  const travelYaw=oldTravel+difference*(1-Math.exp(-(handbrake?2.5:15)*dt));
  return {x:v.x+Math.sin(travelYaw)*s*dt,z:v.z-Math.cos(travelYaw)*s*dt,yaw,speed:s,travelYaw,backwardHold};
}

export function adjustLook(look,dx,dy,sensitivity=.003){
 const yaw=look.yaw+dx*sensitivity;
 return {yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),pitch:Math.max(-.84,Math.min(.84,look.pitch-dy*sensitivity))};
}
export function cameraView(state,look,mode,heightAt){
 const x=state.x,z=state.z,y=heightAt(x,z),fx=Math.sin(state.yaw),fz=-Math.cos(state.yaw);
 const direction=state.yaw+look.yaw,dx=Math.sin(direction),dz=-Math.cos(direction);
 if(mode===1)return {position:[x,y+24,z+1],target:[x,y,z]};
 if(mode===2){
  const pitch=look.pitch;
  return {position:[x+fx*1.4,y+1.85,z+fz*1.4],target:[x+dx*Math.cos(pitch)*28,y+1.85+Math.sin(pitch)*28,z+dz*Math.cos(pitch)*28]};
 }
 const elev=Math.max(.12,Math.min(1.12,.42-look.pitch)),distance=11,run=Math.cos(elev)*distance;
 const cx=x-dx*run,cz=z-dz*run,cy=Math.max(y+1.3+Math.sin(elev)*distance,heightAt(cx,cz)+1.2);
 return {position:[cx,cy,cz],target:[x+dx*3,heightAt(x+dx*3,z+dz*3)+1.5,z+dz*3]};
}
export function pointInPolygon(x,z,poly){
 let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(((a.z>z)!==(b.z>z))&&(x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x))inside=!inside;}return inside;
}
export function makeCollisionIndex(buildings,cellSize=40){
 const cells=new Map();
 for(const b of buildings){const xs=b.points.map(p=>p.x),zs=b.points.map(p=>p.z);const minX=Math.min(...xs)-1,maxX=Math.max(...xs)+1,minZ=Math.min(...zs)-1,maxZ=Math.max(...zs)+1;
 for(let i=Math.floor(minX/cellSize);i<=Math.floor(maxX/cellSize);i++)for(let j=Math.floor(minZ/cellSize);j<=Math.floor(maxZ/cellSize);j++){const k=i+':'+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(b.points);}}
 return (x,z)=>{for(const [dx,dz] of [[0,0],[.9,0],[-.9,0],[0,.9],[0,-.9]]){const xx=x+dx,zz=z+dz;const polys=cells.get(Math.floor(xx/cellSize)+':'+Math.floor(zz/cellSize))||[];if(polys.some(p=>pointInPolygon(xx,zz,p)))return true;}return false;};
}

// Sample the bundled ground elevation grid using bilinear interpolation in local metres.
// A flat test world has an explicit zero-height sampler.
export function makeElevationSampler(e){
 if(!e)return Object.assign(()=>0,{real:false});
 const {width,height,originX,originZ,stepX,stepZ,values}=e;
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||!Number.isFinite(originX)||!Number.isFinite(originZ)||!(stepX>0)||!(stepZ>0)||!Array.isArray(values)||values.length!==width*height||!values.every(Number.isFinite))throw Error('Invalid terrain dataset');
 const sample=(x,z)=>{
  const u=Math.max(0,Math.min(width-1,(x-originX)/stepX)),v=Math.max(0,Math.min(height-1,(z-originZ)/stepZ));
  const i=Math.min(width-2,Math.floor(u)),j=Math.min(height-2,Math.floor(v)),a=u-i,b=v-j;
  return (1-b)*((1-a)*values[j*width+i]+a*values[j*width+i+1])+b*((1-a)*values[(j+1)*width+i]+a*values[(j+1)*width+i+1]);
 };
 return Object.assign(sample,{real:true,width,height,originX,originZ,stepX,stepZ});
}
export function vehicleTerrainPose(state,heightAt){
 const fx=Math.sin(state.yaw),fz=-Math.cos(state.yaw),rx=Math.cos(state.yaw),rz=Math.sin(state.yaw);
 const pitch=Math.atan2(heightAt(state.x+fx*1.3,state.z+fz*1.3)-heightAt(state.x-fx*1.3,state.z-fz*1.3),2.6);
 const roll=Math.atan2(heightAt(state.x+rx*.85,state.z+rz*.85)-heightAt(state.x-rx*.85,state.z-rz*.85),1.7);
 return {y:heightAt(state.x,state.z)+.16,pitch:Math.max(-.5,Math.min(.5,pitch)),roll:Math.max(-.4,Math.min(.4,roll))};
}

// Camera-independent navigation coordinates: local x east, local z south.
export function toLatLon(x,z,center=CENTER){
 return {lat:center.lat-z/111319.49,lon:center.lng+x/(111319.49*Math.cos(center.lat*rad))};
}
export function nearestRoad(map,x,z,{namedOnly=false}={}){
 let best=null,min2=Infinity;
 for(const r of map.roads){
  if(namedOnly&&!r.name)continue;
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
   if(!d2)continue;
   const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/d2)),px=a.x+t*dx,pz=a.z+t*dz,dist2=(x-px)**2+(z-pz)**2;
   if(dist2<min2){min2=dist2;best={name:r.name||'',type:r.type,width:r.width,x:px,z:pz,distance:Math.sqrt(dist2)};}
  }
 }
 return best;
}
export function compassDirection(yaw){
 const dirs=['N','NØ','Ø','SØ','S','SV','V','NV'];
 return dirs[Math.round((((yaw*180/Math.PI)%360)+360)%360/45)%8];
}

// Resolve one arcade driving step. Preserve a stopped car's reverse-hold timer even
// if its nose is next to a collision volume; attempt a small tangential slide at walls.
export function driveStep(state,input,dt,collision,bound=1100){
 const next=updateVehicle(state,input,dt);
 const invalid=(x,z)=>Math.abs(x)>bound||Math.abs(z)>bound||collision(x,z);
 if(!invalid(next.x,next.z))return {state:next,blocked:false};
 const candidates=[{...next,z:state.z},{...next,x:state.x}].filter(p=>Math.hypot(p.x-state.x,p.z-state.z)>.0001&&!invalid(p.x,p.z));
 if(candidates.length){
  candidates.sort((a,b)=>Math.hypot(b.x-state.x,b.z-state.z)-Math.hypot(a.x-state.x,a.z-state.z));
  return {state:{...candidates[0],speed:next.speed*.45},blocked:true};
 }
 return {state:{...state,yaw:next.yaw,travelYaw:next.yaw,speed:0,backwardHold:next.backwardHold},blocked:true};
}
export function automaticGear(state,input){
 if(input.handbrake)return 'HB';
 if(state.speed<-.3||input.reverse||input.backward&&state.backwardHold>=.30&&state.speed<=.05)return 'R';
 if(state.speed>.3||input.forward)return 'D';
 return 'N';
}

// Visual-only interpolation between physics snapshots. Authoritative positions and
// collisions remain in the simulation. Angle interpolation follows the shortest arc.
export function interpolateVehicle(a,b,alpha){
 const t=Math.max(0,Math.min(1,alpha)),mix=(x,y)=>x+(y-x)*t;
 const angle=(x,y)=>x+Math.atan2(Math.sin(y-x),Math.cos(y-x))*t;
 return {...b,x:mix(a.x,b.x),z:mix(a.z,b.z),yaw:angle(a.yaw,b.yaw),speed:mix(a.speed||0,b.speed||0)};
}
export function createPoseBuffer(maxSamples=16){
 let frames=[];
 function reset(state,time){frames=[{time,state:{...state}}];}
 function push(state,time){
  if(!frames.length){reset(state,time);return;}
  const last=frames[frames.length-1];
  if(time<=last.time){frames[frames.length-1]={time:last.time,state:{...state}};return;}
  frames.push({time,state:{...state}});while(frames.length>maxSamples)frames.shift();
 }
 function sample(time,delay=20){
  if(!frames.length)return null;
  const target=time-delay,first=frames[0],last=frames[frames.length-1];
  if(target<=first.time)return {...first.state};
  if(target>=last.time)return {...last.state};
  for(let i=1;i<frames.length;i++){const a=frames[i-1],b=frames[i];if(target<=b.time)return interpolateVehicle(a.state,b.state,(target-a.time)/(b.time-a.time));}
  return {...last.state};
 }
 return {reset,push,sample};
}
