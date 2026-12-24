import classes from '../../shared/classes.json';
const $=id=>document.getElementById(id);
export function roster(play){
 const select=$('classChoice');
 select.replaceChildren(...Object.values(classes).map(c=>new Option(c.name+' · '+c.weapon,c.id)));
 select.onchange=()=>$('specialty').textContent=classes[select.value].skills.join('　·　');
 select.onchange();
 let records=JSON.parse(localStorage.getItem('saim-characters')||'[]');
 const save=()=>localStorage.setItem('saim-characters',JSON.stringify(records));
 function render(){
  $('profiles').replaceChildren(...records.map(r=>{
   r.id ||= newCharacterId();
   const row=document.createElement('div'),start=document.createElement('button'),more=document.createElement('button');
   start.textContent=r.name+'　·　'+(classes[r.heroClass]?.name||r.heroClass)+'　 Sv. '+(r.level||1);
   start.onclick=()=>play(r);more.textContent='•••';more.title='Karakteri listeden sil';
   more.onclick=()=>{if(confirm(r.name+' bu cihazdaki karakter listesinden silinsin mi?')){records=records.filter(o=>o!==r);render()}};
   row.append(start,more);return row;
  }));
  $('newHero').hidden=records.length>=6;save();
 }
 $('newHero').onsubmit=e=>{
  e.preventDefault();const name=$('heroName').value.trim();
  if(!name||records.some(r=>r.name.toLocaleLowerCase('tr')===name.toLocaleLowerCase('tr')))return $('joinStatus').textContent='Farklı bir isim gir.';
  const r={id:newCharacterId(),name,heroClass:select.value};
  records.push(r);render();$('heroName').value='';play(r);
 };
 render();
}

function newCharacterId(){
 return crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
}
