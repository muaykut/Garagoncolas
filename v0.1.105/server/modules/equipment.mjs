const emptyEquipment = () => Object.fromEntries(['weapon','offhand','head','chest','shoulders','pants','boots','ring1','ring2','necklace'].map(slot => [slot, null]));

export function createCharacter({id,name,classId}, classes, equipmentItems) {
  const classDef = classes[classId];
  if (!classDef) throw new Error('Sınıf bulunamadı.');
  const equipment = emptyEquipment();
  const inventory = {flint:1};
  for (const [slot,itemId] of Object.entries(classDef.startingLoadout)) equipment[slot] = itemId;
  for (const itemId of ['coastal_head','coastal_chest','coastal_shoulders','coastal_pants','coastal_boots','copper_ring','silver_ring','fisher_necklace']) {
    const item = equipmentItems.find(entry => entry.id === itemId);
    if (item) equipment[item.slot] = itemId;
  }
  return {id,name,classId,hp:classDef.baseHp,maxHp:classDef.baseHp,position:{x:0,y:0,z:12},zone:'findikli_saim',inventory,equipment,level:1,xp:0,attributes:{strength:5,dexterity:5,intelligence:5,focus:5,constitution:5},lastRegenAt:Date.now()};
}

export function calculateStats(profile, classes, equipmentItems) {
  const classDef = classes[profile.classId];
  const totals = {attack:classDef?.baseAttack||10,armor:classDef?.baseArmor||0,maxHp:classDef?.baseHp||100,maxMana:100,crit:0,buffs:[]};
  for (const itemId of Object.values(profile.equipment||{})) {
    const item = equipmentItems.find(entry => entry.id === itemId);
    if (!item) continue;
    totals.attack += item.stats.attack;
    totals.armor += item.stats.armor;
    totals.maxHp += item.stats.maxHp;
    totals.maxMana += item.stats.maxMana;
    totals.crit += item.stats.crit;
    totals.buffs.push(...item.buffs);
  }
  const primary = classDef?.primaryAttribute;
  totals.attack += Math.max(0,(profile.attributes?.[primary]||5)-5)*2;
  totals.maxHp += Math.max(0,(profile.attributes?.constitution||5)-5)*5;
  totals.armor = Math.round(totals.armor);
  totals.maxHp = Math.round(totals.maxHp);
  totals.maxMana = Math.round(totals.maxMana);
  totals.attack = Math.round(totals.attack);
  profile.maxHp = totals.maxHp;
  profile.hp = Math.min(profile.hp,profile.maxHp);
  return totals;
}

export function equipItem(profile, slot, itemId, classes, equipmentItems) {
  if (!Object.hasOwn(profile.equipment||{},slot)) return {ok:false,error:'Ekipman yuvası geçersiz.'};
  const previous = profile.equipment[slot];
  if (itemId === null) {
    if (previous) profile.inventory[previous] = (profile.inventory[previous]||0)+1;
    profile.equipment[slot] = null;
    return {ok:true,stats:calculateStats(profile,classes,equipmentItems)};
  }
  const item = equipmentItems.find(entry => entry.id === itemId);
  if (!item || item.slot !== slot) return {ok:false,error:'Bu eşya bu yuvaya takılamaz.'};
  if (!item.classes.includes('*')&&!item.classes.includes(profile.classId)) return {ok:false,error:'Bu eşya sınıfına uygun değil.'};
  if (previous === itemId) return {ok:true,stats:calculateStats(profile,classes,equipmentItems)};
  if ((profile.inventory[itemId]||0)<1) return {ok:false,error:'Bu eşya envanterinde yok.'};
  profile.inventory[itemId]--;
  if (previous) profile.inventory[previous] = (profile.inventory[previous]||0)+1;
  profile.equipment[slot] = itemId;
  return {ok:true,stats:calculateStats(profile,classes,equipmentItems)};
}
