import * as THREE from 'three';

const palette=['#bcc8ca','#d1be9d','#a0a7a5','#b7aca0','#d4d3c8','#ad9a79','#c4b7be'];
const roadMaterial=new THREE.MeshStandardMaterial({color:0x555c60,roughness:.98,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
const markMaterial=new THREE.MeshBasicMaterial({color:0xd4cfad,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const wallMaterials=palette.map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.94}));
const waterMaterial=new THREE.MeshStandardMaterial({color:0x355e71,roughness:.62,side:THREE.DoubleSide});
const terrainMaterial=new THREE.MeshStandardMaterial({color:0x778b70,roughness:1});
const meshFromPositions=(positions,material)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();return new THREE.Mesh(g,material);};
function strip(out,a,b,w,y,heightAt){
 const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<.05)return;
 const x=-dz/d*w/2,z=dx/d*w/2;
 const p=(x,z)=>[x,heightAt(x,z)+y,z];const A=p(a.x+x,a.z+z),B=p(a.x-x,a.z-z),C=p(b.x+x,b.z+z),D=p(b.x-x,b.z-z);out.push(...A,...C,...B,...C,...D,...B);
}
function circle(out,p,r,y,heightAt){const vertex=(x,z)=>[x,heightAt(x,z)+y,z];for(let i=0;i<8;i++){const a=i*Math.PI/4,b=(i+1)*Math.PI/4;out.push(...vertex(p.x,p.z),...vertex(p.x+Math.cos(b)*r,p.z+Math.sin(b)*r),...vertex(p.x+Math.cos(a)*r,p.z+Math.sin(a)*r));}}
function shape(points){
 const s=new THREE.Shape();points.forEach((p,i)=>i?s.lineTo(p.x,-p.z):s.moveTo(p.x,-p.z));s.closePath();return s;
}
// A lightweight raster coastline preview. OSM coastline orientation: land is to the left.
// For a local 2 km area, classify each texel by nearest coast segment (no elevation model yet).
function landTexture(map){
 const size=256,extent=2300,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(size,size);
 const segments=[];for(const c of map.coast||[])for(let i=1;i<c.points.length;i++){const a=c.points[i-1],b=c.points[i],dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz;if(d>0)segments.push({a,dx,dz,d});}
 if(!segments.length)return null;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const px=(x+.5)/size*extent-extent/2,pz=(y+.5)/size*extent-extent/2;let best=Infinity,land=true;
  for(const s of segments){const vx=px-s.a.x,vz=pz-s.a.z,t=Math.max(0,Math.min(1,(vx*s.dx+vz*s.dz)/s.d)),dx=vx-t*s.dx,dz=vz-t*s.dz,dist=dx*dx+dz*dz;if(dist<best){best=dist;land=s.dx*vz-s.dz*vx<0;}}
  const i=(y*size+x)*4,n=Math.round((Math.sin(x*9.09+y*3.13)*2));img.data[i]=land?121+n:42;img.data[i+1]=land?144+n:85;img.data[i+2]=land?112+n:108;img.data[i+3]=255;
 }
 ctx.putImageData(img,0,0);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
export function createWorld(map,heightAt=()=>0){
 const g=new THREE.Group();
 const tex=map.real?landTexture(map):null;
 const terrain=new THREE.PlaneGeometry(2300,2300,230,230);terrain.rotateX(-Math.PI/2);const terrainPos=terrain.attributes.position;for(let i=0;i<terrainPos.count;i++)terrainPos.setY(i,heightAt(terrainPos.getX(i),terrainPos.getZ(i)));terrain.computeVertexNormals();const ground=new THREE.Mesh(terrain,tex?new THREE.MeshStandardMaterial({map:tex,roughness:.95}):terrainMaterial);
 ground.receiveShadow=true;g.add(ground);
 for(const w of map.waters){try{const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape(w.points)),waterMaterial);mesh.geometry.rotateX(-Math.PI/2);const p=mesh.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,heightAt(p.getX(i),p.getZ(i))+.025);mesh.geometry.computeVertexNormals();g.add(mesh);}catch{}}
 const roads=[],marks=[];
 for(const r of map.roads){for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i];const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),steps=Math.max(1,Math.ceil(d/3));for(let j=0;j<steps;j++){const t=j/steps,u=(j+1)/steps;strip(roads,{x:a.x+dx*t,z:a.z+dz*t},{x:a.x+dx*u,z:a.z+dz*u},r.width,.15,heightAt);}circle(roads,b,r.width/2,.15,heightAt);
 if(r.width>=7){for(let m=3;m<d-1;m+=11){const t=m/d,u=Math.min(d,m+4)/d;strip(marks,{x:a.x+dx*t,z:a.z+dz*t},{x:a.x+dx*u,z:a.z+dz*u},.12,.18,heightAt);}}
 }}
 if(roads.length)g.add(meshFromPositions(roads,roadMaterial));if(marks.length)g.add(meshFromPositions(marks,markMaterial));
 // Batch building geometry by material for mobile-friendly draw-call count.
 const groups=palette.map(()=>[]);
 for(const b of map.buildings){try{const heights=b.points.map(p=>heightAt(p.x,p.z)),lo=Math.min(...heights),hi=Math.max(...heights);const geo=new THREE.ExtrudeGeometry(shape(b.points),{depth:b.height+hi-lo+.2,bevelEnabled:false,curveSegments:1});geo.rotateX(-Math.PI/2);geo.translate(0,lo-.2,0);const pos=geo.attributes.position.array;let index=Math.abs(b.id||0)%palette.length;for(let i=0;i<pos.length;i++)groups[index].push(pos[i]);geo.dispose();}catch{}}
 groups.forEach((p,i)=>{if(p.length)g.add(meshFromPositions(p,wallMaterials[i]));});return g;
}
export function disposeWorld(world){world.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material?.map&&o.material!==terrainMaterial){o.material.map.dispose();o.material.dispose();}});}
export function createCar(){
 const car=new THREE.Group(),red=new THREE.MeshStandardMaterial({color:0xe6aa3c,metalness:.3,roughness:.35}),glass=new THREE.MeshStandardMaterial({color:0x19343d,metalness:.1,roughness:.24}),black=new THREE.MeshStandardMaterial({color:0x15191b,roughness:.9}),white=new THREE.MeshStandardMaterial({color:0xe8f4ee,emissive:0x9fa99b,emissiveIntensity:.5}),rear=new THREE.MeshStandardMaterial({color:0x9f2525,emissive:0x9f2525,emissiveIntensity:.35});
 function box(w,h,l,x,y,z,m){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),m);o.position.set(x,y,z);car.add(o);return o;}
 box(1.85,.49,4.2,0,.68,0,red);box(1.48,.62,2,0,1.2,.15,glass);box(1.51,.09,1.93,0,1.55,.15,red);
 box(1.15,.18,.9,0,.96,-1.55,red);box(.32,.12,.06,-.65,.77,-2.12,white);box(.32,.12,.06,.65,.77,-2.12,white);box(.35,.17,.06,-.65,.72,2.12,rear);box(.35,.17,.06,.65,.72,2.12,rear);
 const wheels=[];for(const x of [-.94,.94])for(const z of [-1.3,1.3]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.24,16),black);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.34,z);car.add(wheel);wheels.push(wheel);}
 return {car,wheels};
}
