import { calculateStats } from './equipment.mjs';

export function attackEnemy({ player, enemy, skillSlot, now, classes, equipmentItems, rangeOverride }) {
  if (!player) return { ok:false, error:'Oyuncu bulunamadı.' };
  if (!['basic','q','e','r'].includes(skillSlot)) return { ok:false, error:'Saldırı türü geçersiz.' };
  const stats = calculateStats(player, classes, equipmentItems);
  const action = skillSlot==='e'?classes[player.classId]?.skillActions?.e:null;
  if (skillSlot==='e'&&['heal','mana','guard'].includes(action)) {
    if(action==='heal') player.hp=Math.min(player.maxHp,player.hp+30);
    else if(action==='mana') player.mana=Math.min(stats.maxMana,(player.mana||0)+40);
    else player.guardUntil=now+2500;
    return {ok:true,damage:0,stats,action};
  }
  if (!enemy || !enemy.alive) return { ok:false, error:'Yakında saldırılabilir hedef yok.' };
  const range = rangeOverride || (skillSlot === 'basic' ? 5 : skillSlot === 'r' ? 10 : 7);
  const distance = Math.hypot(player.position.x-enemy.position.x, player.position.z-enemy.position.z);
  if (distance > range) return { ok:false, error:'Hedef saldırı menzilinin dışında.' };
  if (skillSlot === 'e') {
    if (action === 'dash') {
      const dx=enemy.position.x-player.position.x,dz=enemy.position.z-player.position.z,len=Math.hypot(dx,dz)||1;
      player.position.x += dx/len*2.2; player.position.z += dz/len*2.2;
    }
  }
  const multiplier = skillSlot === 'basic' ? 1 : (classes[player.classId]?.skillMultipliers?.[skillSlot] || 1.4);
  const damage = Math.max(1, Math.round(stats.attack * multiplier - enemy.armor));
  enemy.hp = Math.max(0,enemy.hp-damage);
  if (enemy.hp===0) {
    enemy.alive=false; enemy.respawnAt=now+enemy.respawnMs;
    for (const [item,count] of Object.entries(enemy.lootTable||{})) player.inventory[item]=(player.inventory[item]||0)+count;
    player.xp=(player.xp||0)+25;
  }
  return {ok:true,damage,stats,defeated:!enemy.alive,action:skillSlot};
}
