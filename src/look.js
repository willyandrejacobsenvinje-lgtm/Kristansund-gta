import {adjustLook} from './core.js?v=0.4.4';

// Mouse pointer-lock with an ordinary drag fallback; touch users can drag the scene too.
export function createLookControl(canvas,button,hint,isPaused){
 let look={yaw:0,pitch:0},drag=null;
 const locked=()=>document.pointerLockElement===canvas;
 function updateHint(){
  button.setAttribute('aria-pressed',String(locked()));
  button.textContent=locked()?'Frigjør mus':'Se rundt';
  hint.textContent=locked()?'Mus: se rundt · Esc: frigjør mus · V: se frem':'Klikk i spillbildet eller dra for å se rundt';
 }
 function unlock(){
  drag=null;
  if(locked()&&document.exitPointerLock)document.exitPointerLock();
 }
 function lock(){
  if(isPaused()||locked()||!canvas.requestPointerLock)return;
  try{const result=canvas.requestPointerLock();if(result?.catch)result.catch(()=>{hint.textContent='Hold museknappen inne og dra for å se rundt.';});}
  catch{hint.textContent='Hold museknappen inne og dra for å se rundt.';}
 }
 function reset(){look={yaw:0,pitch:0};}
 function move(dx,dy){if(isPaused())return;look=adjustLook(look,dx,dy);}
 button.onclick=()=>locked()?unlock():lock();
 document.addEventListener('pointerlockchange',()=>{drag=null;updateHint();});
 document.addEventListener('pointerlockerror',()=>{hint.textContent='Dra i spillbildet for å se rundt.';});
 canvas.addEventListener('pointerdown',e=>{
  if(isPaused())return;
  if(e.pointerType==='mouse'&&e.button!==0&&e.button!==2)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,type:e.pointerType};
  if(e.pointerType==='mouse'&&e.button===0)lock();
  else if(canvas.setPointerCapture)canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
  if(locked()||!drag||drag.id!==e.pointerId)return;
  move(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
 });
 window.addEventListener('mousemove',e=>{if(locked())move(e.movementX,e.movementY)});
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,()=>drag=null);
 canvas.addEventListener('lostpointercapture',()=>drag=null);
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 window.addEventListener('blur',()=>drag=null);
 updateHint();
 return {get:()=>look,reset,unlock};
}
