// Cross-browser keyboard normalization (physical code, printable key and legacy code).
export const drivingKeys={KeyW:'forward',ArrowUp:'forward',KeyS:'backward',ArrowDown:'backward',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'handbrake'};
const known=new Set([...Object.keys(drivingKeys),'KeyM','KeyV','KeyC','KeyR','Escape']);
const keys={w:'KeyW',s:'KeyS',a:'KeyA',d:'KeyD',m:'KeyM',v:'KeyV',c:'KeyC',r:'KeyR',' ':'Space',space:'Space',spacebar:'Space',arrowup:'ArrowUp',arrowdown:'ArrowDown',arrowleft:'ArrowLeft',arrowright:'ArrowRight',up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',escape:'Escape',esc:'Escape'};
const legacy={65:'KeyA',68:'KeyD',83:'KeyS',87:'KeyW',32:'Space',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',67:'KeyC',77:'KeyM',82:'KeyR',86:'KeyV',27:'Escape'};
export function normalizeKey(event){
 if(known.has(event.code))return event.code;
 const k=typeof event.key==='string'?keys[event.key.toLowerCase()]:undefined;
 return k||legacy[event.keyCode||event.which]||null;
}
export function createKeyboardState(onChange=()=>{}){
 const pressed=new Map(),suppressed=new Set();let sequence=0;
 const pedalActions=new Set(['forward','backward','handbrake']);
 function read(){
  const input={forward:false,backward:false,left:false,right:false,handbrake:false};
  let chosen=null,newest=-1;
  for(const [key,order] of pressed){
   const action=drivingKeys[key];if(!action)continue;
   if(pedalActions.has(action)){if(order>newest){chosen=action;newest=order;}}
   else input[action]=true;
  }
  // Latest pedal command takes priority, so a lost brake key-up cannot trap W.
  if(chosen)input[chosen]=true;
  return input;
 }
 function set(event,down){
  const k=normalizeKey(event);
  if(!drivingKeys[k])return false;
  if(down){
   if(event.repeat===true&&suppressed.has(k))return true;
   if(event.repeat!==true){
    suppressed.delete(k);
    // A fresh accelerator press explicitly cancels a potentially stuck brake.
    if(drivingKeys[k]==='forward')for(const p of pressed.keys()){
     if(['backward','handbrake'].includes(drivingKeys[p])){pressed.delete(p);suppressed.add(p);}
    }
   }
   if(!pressed.has(k)||event.repeat!==true)pressed.set(k,++sequence);
  }else{pressed.delete(k);suppressed.delete(k);}
  onChange(read());return true;
 }
 function clear(){pressed.clear();suppressed.clear();onChange(read());}
 return {set,clear,read};
}
