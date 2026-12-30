import {path,constrain} from './path.js';
export function clickRoute(me,point){
 const target=constrain(point.x,point.y,point.x,point.y);
 const route=[];
 const inside=p=>p.y<=54*20+360||Math.abs(p.x-600)>50&&p.y<58*20+360;
 if(inside(me)&&inside(target))return [target];
 for(const [x,z] of path){
  const y=(z+18)*20;
  if(y>Math.min(me.y,target.y)&&y<Math.max(me.y,target.y))route.push({x:(x+30)*20,y});
 }
 if(me.y<target.y)route.reverse();
 route.push(target);return route;
}
