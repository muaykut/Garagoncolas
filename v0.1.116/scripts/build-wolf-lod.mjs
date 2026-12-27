// Offline Wolfmark LOD builder. Copy beside meshoptimizer@1.3.0 (MIT).
// node build-wolf-lod.mjs <copy-of-wolfmark.glb> <new-output.glb>
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {MeshoptSimplifier as S,MeshoptEncoder as E} from 'meshoptimizer';
await Promise.all([S.ready,E.ready]);
const [input,output]=process.argv.slice(2);
const file=fs.readFileSync(input);
assert.equal(createHash('sha256').update(file).digest('hex'),'b80a41ee0c6f76ed48ad4877f0c13de19299bfe10fc7127da339037910d9d7c8');
const end=20+file.readUInt32LE(12),doc=JSON.parse(file.subarray(20,end));
const raw=doc.bufferViews.map(v=>file.subarray(end+8+v.byteOffset,end+8+v.byteOffset+v.byteLength));
const primitive=doc.meshes[0].primitives[0];
function data(i,Type){
 const b=raw[doc.accessors[i].bufferView];
 return new Type(b.buffer,b.byteOffset,b.length/Type.BYTES_PER_ELEMENT);
}
const {POSITION,NORMAL,TEXCOORD_0,JOINTS_0,WEIGHTS_0}=primitive.attributes;
const pos=data(POSITION,Float32Array),norm=data(NORMAL,Int8Array),uv=data(TEXCOORD_0,Uint16Array);
const idx=data(primitive.indices,Uint32Array),joints=data(JOINTS_0,Uint8Array),skin=data(WEIGHTS_0,Uint8Array);
const n=pos.length/3,stride=24,attrs=new Float32Array(n*stride);
const weights=[.45,.45,.45,2,2,...Array(19).fill(.55)];
const remap=S.generatePositionRemap(pos,3),lock=new Uint8Array(n);
for(let i=0;i<n;i++){
 const p=i*stride,k=remap[i];
 const x=Math.abs(pos[i*3]),y=pos[i*3+1],z=pos[i*3+2];
 // Prioritize facial curvature and fingers. Use one continuous weight channel per joint.
 const focus=1+1.8*Math.min(1,Math.max(0,(y-1.49)*14))*Math.min(1,Math.max(0,z*20))
  +1.5*Math.min(1,Math.max(0,(x-.28)*14))*Math.max(0,1-Math.abs(y-.855)*7);
 for(let c=0;c<3;c++)attrs[p+c]=norm[i*4+c]/127*focus;
 for(let c=0;c<2;c++)attrs[p+3+c]=uv[i*2+c]/65535;
 for(let c=0;c<4;c++)attrs[p+5+joints[i*4+c]]+=skin[i*4+c]/255;
 if(Math.abs(uv[i*2]-uv[k*2])+Math.abs(uv[i*2+1]-uv[k*2+1])>64)lock[i]=lock[k]=2;
}
console.log('UV seam vertices',lock.reduce((a,b)=>a+b/2,0));
function simplify(target){
 const [indices,error]=S.simplifyWithAttributes(idx,pos,3,attrs,stride,weights,lock,target*3,1,['Prune','Permissive','RegularizeLight']);
 const [map,count]=S.compactMesh(indices);
 console.log({target,triangles:indices.length/3,count,error});
 return {indices,map,count};
}
// One texture set, one skin and one set of clips. Only replace the mesh streams.
const views=structuredClone(doc.bufferViews),accessors=structuredClone(doc.accessors);
const ext='EXT_meshopt_compression',chunks=[];
let length=0,fallback=0;
function append(bytes){
 const offset=length,pad=(4-bytes.length%4)%4;
 chunks.push(bytes,Buffer.alloc(pad));length+=bytes.length+pad;
 return offset;
}
const streams=[...Object.values(primitive.attributes),primitive.indices];
for(const [i,v] of doc.bufferViews.entries()){
 if(!streams.some(a=>accessors[a].bufferView===i))v.byteOffset=append(raw[i]);
}
for(const [level,target] of [100000,30000,8000].entries()){
 const {indices,map,count}=simplify(target);
 assert.ok(Math.abs(indices.length/3-target)<target*.02);
 const mesh={primitives:[structuredClone(primitive)]},p=mesh.primitives[0];
 for(const a of streams){
  const acc=structuredClone(accessors[a]),v=structuredClone(views[acc.bufferView]);
  const src=raw[acc.bufferView],size=src.length/acc.count;
  const index=a===primitive.indices;
  const bytes=index?Buffer.from(indices.buffer,indices.byteOffset,indices.byteLength):Buffer.alloc(count*size);
  if(!index){
   for(let i=0;i<n;i++)if(map[i]<count)src.copy(bytes,map[i]*size,i*size,(i+1)*size);
  }
  if(a===POSITION){
   acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<count*3;i++){
    const x=bytes.readFloatLE(i*4),k=i%3;
    acc.min[k]=Math.min(acc.min[k],x);acc.max[k]=Math.max(acc.max[k],x);
   }
  }
  acc.count=index?indices.length:count;
  const mode=index?'TRIANGLES':'ATTRIBUTES';
  const data=E.encodeGltfBuffer(bytes,acc.count,size,mode,0);
  v.buffer=1;v.byteOffset=fallback;v.byteLength=bytes.length;fallback+=bytes.length;
  v.extensions={[ext]:{buffer:0,byteOffset:append(data),byteLength:data.length,byteStride:size,count:acc.count,mode}};
  if(level){
   acc.bufferView=doc.bufferViews.push(v)-1;
   const id=doc.accessors.push(acc)-1;
   if(index)p.indices=id;
   else p.attributes[Object.keys(primitive.attributes).find(k=>primitive.attributes[k]===a)]=id;
  }else{
   doc.bufferViews[acc.bufferView]=v;doc.accessors[a]=acc;
  }
 }
 doc.meshes[level]=mesh;
 if(level){
  const node={...doc.nodes[0],name:'Wolfmark_LOD'+level,mesh:level};
  doc.scenes[0].nodes.push(doc.nodes.push(node)-1);
 }
}
doc.extensionsUsed.push(ext);doc.extensionsRequired.push(ext);
doc.buffers=[{byteLength:length},{byteLength:fallback,extensions:{[ext]:{fallback:true}}}];
const json=Buffer.from(JSON.stringify(doc)),text=Buffer.alloc(Math.ceil(json.length/4)*4,32);
json.copy(text);
function words(...args){
 const b=Buffer.alloc(args.length*4);
 args.forEach((v,i)=>b.writeUInt32LE(v,i*4));
 return b;
}
const result=Buffer.concat([words(0x46546c67,2,28+text.length+length,text.length,0x4e4f534a),text,words(length,0x004e4942),...chunks]);
fs.writeFileSync(output,result,{flag:'wx'});
console.log('LOD GLB',result.length);
