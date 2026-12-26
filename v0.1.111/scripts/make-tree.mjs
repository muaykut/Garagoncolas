import { mkdir, writeFile } from 'node:fs/promises';
import { Color, PlaneGeometry, CylinderGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// GLTFExporter, ikili çıktı için tarayıcıdaki FileReader API'sini kullanır.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

function layer(shape, base, color, angle = 0) {
  const g = shape.toNonIndexed();
  g.computeBoundingBox();
  g.rotateY(angle);
  g.translate(0, base - g.boundingBox.min.y, 0);
  g.computeVertexNormals();
  const colors = [];
  const tint = new Color(color);
  for (let i = 0; i < g.attributes.position.count; i++) {
    const shade = 0.92 + 0.08 * Math.sin(Math.floor(i / 3) * 7);
    colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

// UV'nin solundaki gövde kabuk, kalan kartlar atlasın 11. katmanıdır.
const trunk = layer(new CylinderGeometry(.024,.205,6.18,8),0,'#614536');
for(let i=0;i<trunk.attributes.uv.count;i++)trunk.attributes.uv.setX(i,-1);
const parts=[trunk];
for(let tier=0;tier<12;tier++){
  const t=tier/12, radius=1.78-1.45*t;
  for(let i=0;i<6;i++){
    const angle=tier*2.4+i*Math.PI/3, length=radius*(.92+.13*Math.sin(angle*7));
    const g=layer(new PlaneGeometry(radius*1.35,length),0,
      ['#23453c','#2d5545','#426748','#627c51'][Math.floor(t*4)]);
    g.rotateX(2.05-.62*t+.14*Math.sin(angle*3));
    g.rotateY(angle);
    g.translate(0,1.94+t*4.2,0);
    parts.push(g);
  }
}
for(let i=0;i<3;i++){
  parts.push(layer(new PlaneGeometry(.85,1.28),5.22,'#58744a',i*Math.PI/3));
}
const geometry=mergeGeometries(parts);
geometry.computeBoundingBox();
const triangles = geometry.attributes.position.count / 3;
if (triangles > 200 || geometry.boundingBox.min.y !== 0) throw Error('Çam geometrisi geçersiz');
const pine = new Mesh(geometry, new MeshStandardMaterial({vertexColors:true, roughness:.92}));
pine.name = 'TreePilot';
const data = await new GLTFExporter().parseAsync(pine, {binary:true});
const dir = new URL('../public/assets/models/', import.meta.url);
await mkdir(dir, {recursive:true});
await writeFile(new URL('tree_pilot.glb', dir), new Uint8Array(data));
console.log({triangles, base:geometry.boundingBox.min.y, height:geometry.boundingBox.max.y});
