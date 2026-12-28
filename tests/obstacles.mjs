import {clickRoute} from '../src/valley/click-route.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {predictPosition as move,townCollision} from '../src/valley/world-geometry.js';
import {createMovement} from '../src/valley/movement.js';

test('east input slides south-east along the inner angled wall',()=>{
 const p={x:570,y:330};
 for(let i=0;i<60;i++)move(p.x,p.y,2,0,p);
 assert.ok(p.y>335 && p.x>642,JSON.stringify(p));
 assert.ok(Math.hypot(p.x-670,p.y-360)>=36);
 const q={x:570,y:300};
 for(let i=0;i<60;i++)move(q.x,q.y,2,0,q);
 assert.ok(q.y>315 && q.x>633,JSON.stringify(q));
});

test('a single step cannot cut the corner of the rectangular building',()=>{
 const p=move(309,320,3,-4);
 assert.ok(p.y>=319,JSON.stringify(p));
});

test('isometric click behind stall cannot keep pushing into the stall',()=>{
 const p={x:390,y:365},goal={x:390,y:275};
 const route=clickRoute(p,goal);
 for(let i=0;i<150 && route.length;i++){
  const dx=route[0].x-p.x,dy=route[0].y-p.y,d=Math.hypot(dx,dy);
  if(d<12){route.shift();continue}
  move(p.x,p.y,2*dx/d,2*dy/d,p);
 }
 assert.ok(Math.hypot(goal.x-p.x,goal.y-p.y)<12,JSON.stringify(p));
});

test('packet gap freezes prediction after 250 ms and fresh state resumes it',()=>{
 const step=createMovement(),me={id:'gap',x:900,y:800},motion={x:1,y:0,since:0};
 for(let t=0;t<=250;t+=10)step(me,motion,0,t,.01);
 const x=step(me,motion,0,260,.01).x;
 assert.ok(Math.abs(x-925)<.01);
 assert.equal(step(me,motion,0,450,.01).x,x);
 me.x=946;
 assert.ok(step(me,motion,460,460,.01).x>x);
});

test('long segments, gate, lamps and invalid destinations',()=>{
 const {hit,blocked}=townCollision;
 assert.ok(hit(309,320,3,-4));
 assert.ok(hit(100,260,500,0));
 assert.ok(hit(436,426.9,8,0)); // grazes lamp, both endpoints clear
 assert.deepEqual(clickRoute({x:390,y:365},{x:390,y:308}),[]);
 const a=Math.PI/8;
 assert.equal(hit(360+220*Math.cos(a),360+220*Math.sin(a),150*Math.cos(a),150*Math.sin(a)),null);
 for(let i=0;i<360;i++){
  const angle=i*Math.PI/180;
  const p=move(360,360,450*Math.cos(angle),450*Math.sin(angle));
  assert.ok(!blocked(p.x,p.y),JSON.stringify(p));
 }
});
