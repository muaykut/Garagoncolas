// Offline only. Run a copy of this script next to meshoptimizer@0.20.0:
// node pack-wolfmark.mjs <original.glb> <new.glb>
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import meshopt from 'meshoptimizer';
const {MeshoptEncoder:encoder}=meshopt;
const [, ,input,output]=process.argv;
const src=readFileSync(input);
assert.equal(createHash('sha256').update(src).digest('hex'),'b80a41ee0c6f76ed48ad4877f0c13de19299bfe10fc7127da339037910d9d7c8','Unexpected Wolfmark source');
const end=20+src.readUInt32LE(12);
const doc=JSON.parse(src.subarray(20,end));
const bin=src.subarray(end+8);
const ext='EXT_meshopt_compression';
await encoder.ready;
const primitive=doc.meshes[0].primitives[0];
const streams=new Map([primitive.indices,...Object.values(primitive.attributes)].map(i=>{
 const a=doc.accessors[i];
 return [a.bufferView,{count:a.count,mode:i===primitive.indices?'INDICES':'ATTRIBUTES'}];
}));
const chunks=[];
let length=0,fallback=0;
function append(data){
 const offset=length,padding=(4-data.length%4)%4;
 chunks.push(data,Buffer.alloc(padding));
 length+=data.length+padding;
 return offset;
}
for(const [i,view] of doc.bufferViews.entries()){
 const bytes=bin.subarray(view.byteOffset,view.byteOffset+view.byteLength);
 if(!streams.has(i)){view.byteOffset=append(bytes);continue}
 const {count,mode}=streams.get(i);
 const byteStride=view.byteLength/count;
 const packed=encoder.encodeGltfBuffer(bytes,count,byteStride,mode);
 view.buffer=1;
 view.byteOffset=fallback;
 fallback+=view.byteLength;
 view.extensions={[ext]:{buffer:0,byteOffset:append(packed),byteLength:packed.length,byteStride,count,mode}};
}
doc.buffers=[{byteLength:length},{byteLength:fallback,extensions:{[ext]:{fallback:true}}}];
doc.extensionsUsed.push(ext);
doc.extensionsRequired.push(ext);
const json=Buffer.from(JSON.stringify(doc));
const aligned=Buffer.alloc(Math.ceil(json.length/4)*4,32);
json.copy(aligned);
function words(...values){
 const b=Buffer.alloc(values.length*4);
 values.forEach((v,i)=>b.writeUInt32LE(v,4*i));
 return b;
}
const header=words(0x46546c67,2,28+aligned.length+length,aligned.length,0x4e4f534a);
const result=Buffer.concat([header,aligned,words(length,0x004e4942),...chunks]);
writeFileSync(output,result,{flag:'wx'});
console.log(src.length,'->',result.length);
