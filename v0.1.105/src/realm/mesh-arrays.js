export function normalSign(v,i){
 let ax=v[i+10]-v[i],ay=v[i+11]-v[i+1],az=v[i+12]-v[i+2];
 let bx=v[i+20]-v[i],by=v[i+21]-v[i+1],bz=v[i+22]-v[i+2];
 return ((ay*bz-az*by)*v[i+7]+(az*bx-ax*bz)*v[i+8]+(ax*by-ay*bx)*v[i+9])<0?-1:1;
}
export function meshArrays(mesh,scenery=false){
 let count=mesh.v.length/10,position=new Float32Array(count*3),color=new Float32Array(count*3),normal=new Float32Array(count*3);
 let surfaceUV=scenery?new Float32Array(count*3):null;
 let scales=[1,4,3.6,2.1,2.65,1.6,1,1,3.4,2.3],axis=0;
 for(let i=0,j=0,sign=1;i<mesh.v.length;i+=10,j+=3){
  if(i%30===0)sign=normalSign(mesh.v,i);
  if(surfaceUV){
   let code=mesh.v[i+6],kind=Math.floor(code),size=scales[kind]||1;
   let x=mesh.v[i],y=mesh.v[i+1],z=mesh.v[i+2];
   if(i%30===0){
    let a=Math.abs(mesh.v[i+7]),b=Math.abs(mesh.v[i+8]),c=Math.abs(mesh.v[i+9]);
    axis=b>Math.max(a,c)?1:a>c?0:2;
   }
   if(kind>=10&&kind<=12){
    let corner=Math.round((code-kind)*10);
    surfaceUV[j]=corner===1||corner===2?1:0;surfaceUV[j+1]=corner>=2?1:0;
   }else{
    surfaceUV[j]=(axis===0?z:x)/size;
    surfaceUV[j+1]=(axis===1?z:y)/size;
   }
   surfaceUV[j+2]=kind;
  }
  for(let k=0;k<3;k++){
   position[j+k]=mesh.v[i+k];color[j+k]=Math.pow(Math.abs(mesh.v[i+3+k]),2.2);
   normal[j+k]=mesh.v[i+7+k]*sign;
  }
 }
 return surfaceUV?{position,color,normal,surfaceUV}:{position,color,normal};
}
