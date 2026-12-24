type Point={x:number;z:number};
type Marker={mesh:{position:Point}};
export function coastMap(player:Point, mobs:(Marker & {alive:boolean})[], nodes:(Marker & {up:boolean})[], stations:(Marker & {label:string})[]){
  const pin=({x,z}:Point,color:string,title:string,r=1.4)=>
    '<circle cx="'+x+'" cy="'+z+'" r="'+r+'" fill="'+color+'" stroke="#121e1e" stroke-width=".45"><title>'+title+'</title></circle>';
  return '<svg class="coast-map" viewBox="-90 -40 180 166" style="width:100%;max-height:52vh;background:#334539" aria-label="Fındıklı haritası">'+
    '<path fill="#244c61" d="M-90 -40H90V-24Q20 -30 -90 -24Z"/>'+
    '<path fill="#9a805a" d="M-90 -16H90V-10H-90ZM-21 -10H21V21H-21Z"/>'+
    '<g fill="#faf2db" font-size="5" text-anchor="middle"><text y="-34">KARADENİZ</text><text y="-5">SAİM’İN YERİ</text><text y="72">GOBLİN VADİSİ</text></g>'+
    stations.map(s=>pin(s.mesh.position,'#ffc968',s.label)).join('')+
    nodes.filter(n=>n.up).map(n=>pin(n.mesh.position,'#92edaa','Kaynak')).join('')+
    mobs.filter(m=>m.alive).map(m=>pin(m.mesh.position,'#ff7565','Goblin')).join('')+
    pin(player,'white','Sen',2.2)+'</svg><p>⚪ Sen　🟡 İstasyon　🟢 Kaynak　🔴 Goblin</p>';
}
