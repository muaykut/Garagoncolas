import packed from 'virtual:atlas';
const pixels=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
export const atlasBytes=new Response(new Blob([pixels]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
