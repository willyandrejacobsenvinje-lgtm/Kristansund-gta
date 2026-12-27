import {nearestRoad,toLatLon,compassDirection} from './core.js?v=0.4.3';

const EXTENT=2300,HALF=EXTENT/2;
const $=id=>document.getElementById(id);
function roadColor(road){return ['motorway','trunk','primary','secondary'].includes(road.type)?'#f3d797':'#d4ddd6';}
function makeLayer(map,background){
 const layer=document.createElement('canvas');layer.width=layer.height=2300;const c=layer.getContext('2d');
 c.fillStyle='#788e75';c.fillRect(0,0,2300,2300);
 if(background)c.drawImage(background,0,0,2300,2300);
 c.translate(HALF,HALF);c.lineJoin='round';c.lineCap='round';
 c.fillStyle='#5b8ca1';for(const w of map.waters){c.beginPath();w.points.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z));c.closePath();c.fill();}
 c.fillStyle='#b5b5a8';c.strokeStyle='#7e897d';c.lineWidth=.8;
 for(const b of map.buildings){c.beginPath();b.points.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z));c.closePath();c.fill();c.stroke();}
 for(const pass of [0,1])for(const r of map.roads){
  c.beginPath();r.points.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z));c.strokeStyle=pass?roadColor(r):'#53666b';c.lineWidth=r.width+(pass?0:2);c.stroke();
 }
 return layer;
}
function labelsFor(map){
 // Keep the clearest segment of each named street as a label anchor.
 const labels=new Map();
 for(const r of map.roads){if(!r.name)continue;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i];const len=Math.hypot(b.x-a.x,b.z-a.z);const prev=labels.get(r.name);if(!prev||len>prev.len)labels.set(r.name,{name:r.name,x:(a.x+b.x)/2,z:(a.z+b.z)/2,len});}}
 return [...labels.values()].sort((a,b)=>b.len-a.len);
}
function fitCanvas(canvas){
 const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight)),dpr=Math.min(devicePixelRatio||1,2);
 const bw=Math.round(w*dpr),bh=Math.round(h*dpr);if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;}
 const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);return {ctx,w,h};
}
function marker(c,x,y,yaw,size){
 c.save();c.translate(x,y);c.rotate(yaw);
 c.beginPath();c.arc(0,0,size+5,0,Math.PI*2);c.fillStyle='#18282bdc';c.fill();c.lineWidth=1.5;c.strokeStyle='#ffffffd4';c.stroke();
 c.beginPath();c.moveTo(0,-size);c.lineTo(size*.72,size*.68);c.lineTo(0,size*.34);c.lineTo(-size*.72,size*.68);c.closePath();c.fillStyle='#ffcd57';c.fill();c.strokeStyle='#342915';c.lineWidth=1.5;c.stroke();c.restore();
}
function draw({canvas,layer,labels,state,center,scale,mini}){
 const {ctx:c,w,h}=fitCanvas(canvas);if(w<3||h<3)return;
 const sx=x=>w/2+(x-center.x)*scale,sy=z=>h/2+(z-center.z)*scale;
 c.clearRect(0,0,w,h);c.fillStyle='#38596d';c.fillRect(0,0,w,h);
 c.imageSmoothingEnabled=true;c.drawImage(layer,sx(-HALF),sy(-HALF),EXTENT*scale,EXTENT*scale);
 const placed=[];c.font=(mini?'600 9px':'600 12px')+' system-ui, sans-serif';c.textBaseline='middle';c.textAlign='center';
 const px=sx(state.x),py=sy(state.z);
 for(const l of labels){
  const x=sx(l.x),y=sy(l.z),tw=c.measureText(l.name).width;
  if(x-tw/2<4||x+tw/2>w-4||y<10||y>h-12||Math.hypot(x-px,y-py)<(mini?28:40))continue;
  if(placed.some(p=>Math.abs(x-p.x)<(tw+p.tw)/2+7&&Math.abs(y-p.y)<(mini?13:20)))continue;
  if(mini&&placed.length>=5)break;
  c.lineWidth=3;c.strokeStyle='#f1f1e2e0';c.strokeText(l.name,x,y);c.fillStyle='#273d42';c.fillText(l.name,x,y);placed.push({x,y,tw});
 }
 if(px>=0&&px<=w&&py>=0&&py<=h)marker(c,px,py,state.yaw,mini?8:11);
 else if(!mini){const clampedX=Math.max(17,Math.min(w-17,px)),clampedY=Math.max(17,Math.min(h-17,py));marker(c,clampedX,clampedY,Math.atan2(px-clampedX,-(py-clampedY)),9);}
 c.font='700 11px system-ui, sans-serif';c.textAlign='center';c.fillStyle='#22363ad9';c.fillRect(w-29,6,23,36);c.fillStyle='#eaf1ee';c.fillText('N',w-17.5,15);c.beginPath();c.moveTo(w-17.5,22);c.lineTo(w-22,33);c.lineTo(w-13,33);c.closePath();c.fill();
 const metres=scale>.8?50:scale>.25?100:250,bar=metres*scale;c.strokeStyle='#182629';c.lineWidth=3;c.beginPath();c.moveTo(10,h-13);c.lineTo(10+bar,h-13);c.stroke();c.strokeStyle='#f8faf8';c.lineWidth=1.5;c.stroke();c.font='600 10px system-ui';c.textAlign='left';c.fillStyle='#182629';c.strokeStyle='#f8faf8';c.lineWidth=2.8;c.strokeText(metres+' m',10,h-21);c.fillText(metres+' m',10,h-21);
}
export function createNavigation(){
 const mini=$('minimap'),full=$('full-map'),dialog=$('map-dialog'),street=$('street'),fullStreet=$('full-street'),coord=$('map-coordinate');
 let map,layer,labels=[],lastState,center={x:0,z:0},scale=.3,lastDraw=0,lastLabel=0,pointer=null;
 function setMap(next,background){map=next;layer=makeLayer(map,background);labels=labelsFor(map);lastLabel=-Infinity;lastDraw=-Infinity;center={x:0,z:0};}
 function locationText(s){
  const nearest=nearestRoad(map,s.x,s.z),named=nearestRoad(map,s.x,s.z,{namedOnly:true});
  if(!map.real)return 'Fiktivt testområde';
  if(nearest?.name&&nearest.distance<Math.max(10,nearest.width||6))return nearest.name;
  if(named&&named.distance<65)return 'Nær '+named.name;
  return 'Utenfor navngitt vei';
 }
 function updateLocation(s){
  const name=locationText(s),direction=compassDirection(s.yaw);street.textContent=name;$('heading').textContent=direction;
  fullStreet.textContent=name+' · '+direction;
  if(map.real){const p=toLatLon(s.x,s.z);coord.textContent='Spillposisjon: '+p.lat.toFixed(5)+'° N, '+p.lon.toFixed(5)+'° Ø';}else coord.textContent='Spillposisjon i testverden';
 }
 function update(s,now=performance.now(),force=false){
  lastState=s;if(!layer)return;
  if(force||now-lastLabel>200){updateLocation(s);lastLabel=now;}
  if(!force&&now-lastDraw<50)return;lastDraw=now;
  draw({canvas:mini,layer,labels,state:s,center:s,scale:map.real ? .55 : .8,mini:true});
  if(dialog.open)draw({canvas:full,layer,labels,state:s,center,scale,mini:false});
 }
 function refresh(){if(lastState)update(lastState,performance.now(),true);}
 function open(){if(dialog.open||!layer)return;dialog.showModal();scale=Math.max(.12,Math.min(.48,Math.min(full.clientWidth,full.clientHeight)/EXTENT*.93));center={x:lastState?.x||0,z:lastState?.z||0};refresh();}
 function close(){if(dialog.open)dialog.close();}
 function zoom(factor){scale=Math.max(.12,Math.min(2.5,scale*factor));refresh();}
 $('open-map').onclick=open;$('minimap-hit').onclick=open;$('map-close').onclick=close;$('map-zoom-in').onclick=()=>zoom(1.4);$('map-zoom-out').onclick=()=>zoom(1/1.4);
 $('map-center').onclick=()=>{if(lastState){center={x:lastState.x,z:lastState.z};refresh();}};
 full.addEventListener('pointerdown',e=>{pointer={id:e.pointerId,x:e.clientX,y:e.clientY};full.setPointerCapture(e.pointerId);});
 full.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;center.x-=(e.clientX-pointer.x)/scale;center.z-=(e.clientY-pointer.y)/scale;center.x=Math.max(-1500,Math.min(1500,center.x));center.z=Math.max(-1500,Math.min(1500,center.z));pointer.x=e.clientX;pointer.y=e.clientY;refresh();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])full.addEventListener(type,()=>pointer=null);
 full.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.18:1/1.18);},{passive:false});
 window.addEventListener('resize',refresh);
 return {setMap,update,open,close,isOpen:()=>dialog.open,toggle:()=>dialog.open?close():open()};
}
