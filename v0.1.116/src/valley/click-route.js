import {townCollision} from './world-geometry.js';
import settlement from '../../shared/settlement.json' with {type:'json'};
import {bounds} from './life-config.js';

// Only build the small visibility graph when a ground click is obstructed.
function makeClickRouter({hit,blocked},obstacles){
 const clear=(a,b)=>!hit(a.x,a.y,b.x-a.x,b.y-a.y);
 let points;
 function waypoints(){
  const options=[];
  function add(x,y){
   if(x>=bounds.min&&y>=bounds.min&&!blocked(x,y))options.push({x,y});
  }
  for(const [x,y,w,h] of obstacles){
   for(const i of [-1,1])for(const j of [-1,1])add(x+i*(w+14),y+j*(h+14));
  }
  // Inside and outside the gate, plus the approach around the towers.
  for(let i=0;i<24;i++){
   const a=Math.PI/8+i*Math.PI/12;
   for(const r of [250,356])add(360+r*Math.cos(a),360+r*Math.sin(a));
  }
  return options;
 }
 return function clickRoute(start,goal){
  if(blocked(goal.x,goal.y))return [];
  if(clear(start,goal))return [goal];
  points??=waypoints();
  const nodes=[start,goal,...points],cost=nodes.map(()=>Infinity),prev=[],done=[];
  cost[0]=0;
  while(true){
   let best=-1;
   for(let i=0;i<nodes.length;i++){
    if(!done[i] && cost[i]<(best<0?Infinity:cost[best]))best=i;
   }
   if(best<0)return [];
   if(best===1){
    const path=[];
    for(let i=1;i!==0;i=prev[i])path.unshift(nodes[i]);
    return path;
   }
   done[best]=true;
   const a=nodes[best];
   for(let i=1;i<nodes.length;i++){
    if(done[i])continue;
    const b=nodes[i],next=cost[best]+Math.hypot(a.x-b.x,a.y-b.y);
    if(next<cost[i]&&clear(a,b)){cost[i]=next;prev[i]=best}
   }
  }
 };
}

export const clickRoute=makeClickRouter(townCollision,settlement.obstacles);
