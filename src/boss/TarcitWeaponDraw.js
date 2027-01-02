import {Group,Object3D,Vector3,Quaternion,Euler,MathUtils} from 'three';
import {gripTarget} from './tarcit-poses.js';

const smooth=MathUtils.smoothstep;
const overShoulder=new Quaternion().setFromEuler(new Euler(1.66,0,.12,'YXZ'));
const overhead=new Quaternion().setFromEuler(new Euler(3.24,.38,0,'YXZ'));
const valid=node=>node?.isObject3D;

// Combat and death read the weapon in root space. The identity hand socket
// preserves that convention; the two wrists follow its authored IK targets.
export class TarcitWeaponDraw {
 rest=new Object3D();
 backPos=new Vector3();
 backRot=new Quaternion();
 target=new Vector3();
 rotation=new Quaternion();
 wrist=new Vector3();
 constructor(root,sword,spine){
  this.root=root;this.sword=sword;
  const anchor=[spine,root.userData.spine,root.getObjectByName('Spine'),
   root.getObjectByName('spine_upper'),root.getObjectByName('mixamorigSpine2')]
   .find(node=>valid(node)&&root.getObjectById(node.id));
  this.back=new Group();this.back.name='backSocket';
  this.back.position.set(-.61,1.02,-.36);
  if(!anchor)this.back.position.y+=1.74;
  this.back.rotation.z=.79;
  (anchor||root).add(this.back);
  this.hand=new Group();this.hand.name='handSocket';
  root.add(this.hand);
  this.reset();
 }
 reset(){
  if(!this.sword)return;
  this.drawn=false;this.right=this.left=0;
  if(this.sword.parent!==this.back)this.back.add(this.sword);
  this.sword.position.set(0,0,0);this.sword.quaternion.identity();
 }
 // Called after the normal pose is evaluated, before solving either arm.
 sample(phase,t){
  const w=this.sword;
  if(!w)return;
  const seated=phase==='seated',rise=phase==='rise';
  if(!seated&&!rise){
   if(w.parent!==this.hand)this.hand.add(w);
   this.drawn=true;this.left=this.right=1;
   return;
  }
  this.rest.position.copy(w.position);this.rest.quaternion.copy(w.quaternion);
  if(seated||t<=.56){
   this.reset();
   if(rise)this.right=smooth(t,.24,.56);
   if(this.right)this.readBack();
   return;
  }
  if(w.parent!==this.hand)this.hand.add(w);
  this.right=1;this.left=smooth(t,.80,.99);
  this.drawn=t>=.99;
  if(this.drawn)return;
  this.readBack();
  // Swing outside the right pauldron before rotating the edge over the crown.
  const u=smooth(t,.56,.99),v=1-u;
  w.position.copy(this.backPos).multiplyScalar(v*v*v)
   .addScaledVector(this.target.set(-1.04,3.12,-.26),3*v*v*u)
   .addScaledVector(this.target.set(-.71,3.32,.68),3*v*u*u)
   .addScaledVector(this.rest.position,u*u*u);
  if(u<.38)w.quaternion.slerpQuaternions(this.backRot,overShoulder,smooth(u,0,.38));
  else if(u<.72)w.quaternion.slerpQuaternions(overShoulder,overhead,smooth(u,.38,.72));
  else w.quaternion.slerpQuaternions(overhead,this.rest.quaternion,smooth(u,.72,1));
 }
 readBack(){
  this.backPos.copy(this.back.position);this.backRot.copy(this.back.quaternion);
  for(let node=this.back.parent;node&&node!==this.root;node=node.parent){
   this.backPos.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
   this.backRot.premultiply(node.quaternion);
  }
 }
 grip(out,side,helper){
  const w=this.sword;
  if(!w)return false;
  const weight=side<0?this.right:this.left;
  if(this.drawn){
   this.rotation.copy(w.quaternion);
   return gripTarget(out,w,side,helper);
  }
  gripTarget(out,this.rest,side,helper);
  this.rotation.copy(this.rest.quaternion);
  if(!weight)return true;
  const back=w.parent===this.back;
  const q=back?this.backRot:w.quaternion;
  this.wrist.set(0,helper?.position?.y??(side<0?-.141:.129),0)
   .applyQuaternion(q).add(back?this.backPos:w.position);
  out.lerp(this.wrist,weight);
  if(side<0)out.x-=.39*Math.sin(Math.PI*weight);
  this.rotation.slerp(q,weight);
  return true;
 }
 dispose(){
  if(!this.sword)return;
  this.reset();
  this.root.add(this.sword);
  this.back.removeFromParent();this.hand.removeFromParent();
  this.root=this.sword=this.back=this.hand=this.rest=null;
 }
}
