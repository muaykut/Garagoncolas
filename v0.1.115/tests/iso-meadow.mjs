import assert from 'node:assert/strict';
import {nearestIsoEnemy} from '../src/valley/controls.js';
import {pastureMask,grassPlacement} from '../src/valley/meadow.js';
const me={x:0,y:0,zone:'findikli',hp:50,ranged:true};
const m={x:100,y:0,hp:3,id:'near'};
const mobs=[{...m,id:'far',x:200},m,{...m,id:'dead',x:12,hp:0},
 {...m,id:'hidden',x:5,state:'Hidden'},{...m,id:'lamb',x:2,kind:'lamb'},
 {...m,id:'outside',x:6,z:'other'}];
assert.equal(nearestIsoEnemy({me,mobs}),'near');
assert.equal(nearestIsoEnemy({me:{...me,safe:true},mobs}),null);
assert.equal(nearestIsoEnemy({me,mobs:[{...m,x:681}]}),null);
assert.equal(nearestIsoEnemy({me,mobs:[]}),null);
const field=pastureMask();
assert.equal(field.wear(-12,0),0);
let crushed=0,tufts=0;
for(let x=10;x<30;x+=.1)for(let z=-3;z<10;z+=.1){
 const tuft=grassPlacement(field,x,z,.35);
 if(field.wear(x,z)>.9){
  crushed++;
  if(tuft)assert.ok(tuft.height<.14);
 }else if(tuft)tufts++;
}
assert.ok(crushed>10&&tufts>500);
field.map.dispose();