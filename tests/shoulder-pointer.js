// Fresh shoulder session, after joining in dev:
// await (await import('/tests/shoulder-pointer.js')).checkPointer()
export async function checkPointer(){
 const canvas=document.getElementById('game'),panels=document.getElementById('panels');
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 check(!document.getElementById('reticle').hidden && localStorage.getItem('saim-play')==='shoulder','Start aiming in shoulder mode');
 // Headless Chrome can refuse native lock. Replace only the browser API.
 let current=canvas;
 function change(el){
  current=el;
  queueMicrotask(()=>document.dispatchEvent(new Event('pointerlockchange')));
 }
 Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>current});
 document.exitPointerLock=()=>change(null);
 canvas.requestPointerLock=async()=>change(canvas);
 async function key(key){
  const code=key.length===1?'Key'+key.toUpperCase():key;
  for(const type of ['keydown','keyup']){
   document.activeElement.dispatchEvent(new KeyboardEvent(type,{key,code,bubbles:true,cancelable:true}));
  }
  await Promise.resolve();
 }
 try{
  canvas.focus();
  await key('x');
  check(!current,'X must release pointer');
  await key('x');
  check(current===canvas,'X must capture pointer');
  for(const [open,close] of [['i','i'],['m','Escape'],['f','button'],['l','Escape']]){
   await key(open);
   check(!current&&!panels.classList.contains('hidden'),open+' must free pointer');
   if(close==='button')document.getElementById('closePanel').click();
   else await key(close);
   check(panels.classList.contains('hidden')&&current===canvas,open+' failed to restore shoulder lock');
  }
  await key('Escape');await key('i');await key('Escape');
  await new Promise(resolve=>setTimeout(resolve,150));
  check(panels.classList.contains('hidden')&&current===canvas,'Esc reopened settings');
  await key('i');await key('m');await key('Escape');
  check(current===canvas,'tab change lost lock');
  await key('Enter');await key('Escape');
  check(current===canvas,'chat lost lock');
  await key('x');await key('i');await key('i');
  check(!current,'manual release must persist');
  await key('v');await key('m');await key('Escape');
  check(!current&&localStorage.getItem('saim-play')==='iso','iso must remain free');
  await key('v');
  check(current===canvas&&!document.getElementById('reticle').hidden,'V must restore aim');
  return 'PASS';
 }finally{
  delete document.pointerLockElement;
  delete document.exitPointerLock;
  delete canvas.requestPointerLock;
  document.dispatchEvent(new Event('pointerlockchange'));
 }
}
