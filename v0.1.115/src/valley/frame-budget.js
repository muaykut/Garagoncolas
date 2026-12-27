export const performanceConfig=Object.freeze({
 vsync:true, fps:0, menuFps:24, lobbyFps:1, maxDelta:.1,
 idleShadowMs:83, movingShadowMs:33, debug:false
});

export class FramePacer{
 constructor(){this.reset()}
 reset(){this.deadline=0;this.rate=-1;this.last=-1;this.ms=0;this.delta=0}
 due(now,rate){
  if(this.rate!==rate){this.deadline=now;this.rate=rate}
  const step=rate>0?1000/rate:0;
  if(step&&now+Math.min(.45,step*.05)<this.deadline)return false;
  this.ms=this.last<0?0:Math.max(0,now-this.last);
  this.delta=Math.min(performanceConfig.maxDelta,this.ms*.001);
  this.last=now;
  // Preserve fractional periods. Drop missed deadlines after a stall.
  this.deadline+=step;
  if(!step||this.deadline<=now)this.deadline=now+step;
  return true;
 }
}

// Keep the last submitted transform per slot, not just per actor. A culled
// actor may change the packed slot occupied by every following actor.
export function writeInstance(batch,slot,matrix){
 const values=matrix.elements,buffer=batch.instanceMatrix.array,start=slot*16;
 for(let j=0;j<16;j++){
  if(buffer[start+j]!==Math.fround(values[j])){
   batch.setMatrixAt(slot,matrix);
   batch.matrixDirty=true;
   return;
  }
 }
}
export function flushInstances(batch){
 batch.visible=batch.count>0;
 if(batch.matrixDirty){
  batch.instanceMatrix.needsUpdate=true;
  batch.matrixDirty=false;
 }
 if(batch.colorDirty){
  batch.instanceColor.needsUpdate=true;
  batch.colorDirty=false;
 }
}