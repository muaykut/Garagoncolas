import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createValley} from '../server/modules/valley.mjs';
import {createCharacter,calculateStats} from '../server/modules/equipment.mjs';

const json=name=>JSON.parse(readFileSync(new URL('../shared/'+name+'.json',import.meta.url)));
const defs=json('classes'),gear=json('equipment').items;
const join=createValley({},()=>{},defs,p=>calculateStats(p,defs,gear),{},json('recipes'),gear,json('settlement'),json('enemies'));
const profile=createCharacter({id:'test',name:'Test',classId:'ranger'},defs,gear);
const delivered=[];
function connect(){
 const handlers={};
 join({on:(key,fn)=>handlers[key]=fn,emit(key,payload){if(key==='state_snapshot')delivered.push(payload)},volatile:{emit(){}}},profile);
 return handlers;
}
try{
 const h=connect(),p=profile.valley;
 h.valley_action({type:'chat',text:'Merhaba'});
 await new Promise(resolve=>setTimeout(resolve,250));
 assert.equal(delivered.length,1,'Chat requires one reliable snapshot');
 assert.equal(delivered[0].chat[0].text,'Merhaba');
 h.move({x:1,y:0,seq:1,crouch:true,block:true});
 assert.equal(p.crouch,true);
 h.disconnect();
 connect();
 assert.equal(p.crouch,false,'Reconnected crouch');
 assert.equal(p.block,false,'Reconnected block');
 assert.deepEqual(p.input,{x:0,y:0});
 console.log('OK · reliable chat, reconnect resets movement, crouch and block');
 process.exit(0);
}catch(error){console.error(error);process.exit(1)}
