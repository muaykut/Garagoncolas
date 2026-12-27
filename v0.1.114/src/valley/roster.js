import classes from '../../shared/classes.json';
const $=id=>document.getElementById(id);
export function roster(play){
 $('specialty').textContent=classes.ranger.skills.join('　·　');
 let records=JSON.parse(localStorage.getItem('saim-characters')||'[]');
 const save=()=>localStorage.setItem('saim-characters',JSON.stringify(records));
 function render(){
  $('profiles').replaceChildren(...records.filter(r=>r.heroClass==='ranger').map(r=>{
   r.id ||= newCharacterId();
   const row=document.createElement('div'),start=document.createElement('button'),more=document.createElement('button');
   start.textContent=r.name+'　·　'+(classes[r.heroClass]?.name||r.heroClass)+'　 Sv. '+(r.level||1);
   start.onclick=()=>play(r);more.textContent='•••';more.title='Karakteri listeden sil';
   more.onclick=()=>{if(confirm(r.name+' bu cihazdaki karakter listesinden silinsin mi?')){records=records.filter(o=>o!==r);render()}};
   row.append(start,more);return row;
  }));
  $('newHero').hidden=records.filter(r=>r.heroClass==='ranger').length>=6;save();
 }
 $('newHero').onsubmit=e=>{
  e.preventDefault();const name=$('heroName').value.trim();
  if(!name||records.some(r=>r.name.toLocaleLowerCase('tr')===name.toLocaleLowerCase('tr')))return $('joinStatus').textContent='Farklı bir isim gir.';
  const r={id:newCharacterId(),name,heroClass:'ranger'};
  records.push(r);render();$('heroName').value='';play(r);
 };
 render();
 $('roster').removeAttribute('aria-busy');
}

function newCharacterId(){
 return crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
}
