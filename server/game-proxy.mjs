export const defaultGamePort=43228;

export function gameProxy(target){
 return {
  '/socket.io':{target,ws:true},
  '^/api/characters$':{target}
 };
}
