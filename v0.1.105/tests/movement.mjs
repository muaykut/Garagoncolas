import {createMovement as make} from '../src/valley/movement.js';
import assert from 'node:assert/strict';
for(const hz of [60,144]){
 const step=make(),m={x:1,y:0,since:0},dt=1/hz;
 let camera=1600,last=1600,at=0,me={x:1600,y:1200},next=1;
 const speeds=[];
 for(let i=0;i<hz*5;i++){
  const t=i*1000/hz;
  if(t>=100*next+[0,5,18,2,10][next%5]){
   at=100*next+[0,5,18,2,10][next%5];me={x:1600+10*next++,y:1200};
  }
  const out=step(me,m,at,t,dt);
  camera+=(out.x-camera)*(1-Math.exp(-dt*18));
  if(i>hz)speeds.push((camera-last)*hz);
  last=camera;
 }
 const err=Math.sqrt(speeds.reduce((s,v)=>s+(v-100)**2,0)/speeds.length);
 assert.ok(err<4);assert.ok(Math.min(...speeds)>85&&Math.max(...speeds)<115);
 console.log({hz,min:Math.min(...speeds),max:Math.max(...speeds),err});
}
const step=make(),me={id:'test',x:1600,y:1200},m={x:1,y:0,since:0};
step(me,m,0,0,0);
for(let i=1;i<=5;i++)step(me,m,0,i*16,0.016);
m.x=0;m.since=81;
const stop=step(me,m,0,82,.002).x;
assert.ok(stop>1607,'Key release must not rewind to the last packet');
me.x=1608;
assert.equal(step(me,m,100,101,.019).x,1608);
m.x=-1;m.since=110;
assert.ok(step(me,m,100,121,.020).x<1608);
me.x=900;
assert.equal(step(me,m,125,130,.009).x,900);
me.effect={kind:'dodge',until:Date.now()+500};me.x=950;
assert.equal(step(me,m,140,142,.012).x,950);
delete me.effect;
me.x=2780;m.x=1;
for(let i=0;i<10;i++)assert.equal(step(me,m,150,150+i*16,.016).x,2780);
console.log('OK · stop, reverse, teleport, dodge and world boundary');
