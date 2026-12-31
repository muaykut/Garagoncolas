// Mesafeler sunucunun harita biriminde, süreler milisaniye.
export const rankLabels={
 champion:'Şampiyon',giant:'Dev',elite:'Elit',leader:'Lider',miniboss:'Alt Patron',
 boss:'Patron',unique:'Eşsiz',party_champion:'Grup Şampiyonu',party_giant:'Grup Devi',party_elite:'Grup Eliti'
};
export const rankColors={
 champion:'#ffd676',giant:'#ff976d',elite:'#ebaeff',leader:'#f9bd64',miniboss:'#ff92ab',
 boss:'#ff665e',unique:'#74e7ff',party_champion:'#ffd676',party_giant:'#ff976d',party_elite:'#ebaeff'
};
const aliases={
 champion:['şampiyon'],giant:['dev'],elite:['elit'],leader:['lider','önder','alpha','alfa'],
 miniboss:['mini_boss','alt patron'],boss:['patron'],unique:['eşsiz','benzersiz'],
 party_champion:['grup şampiyonu'],party_giant:['grup devi'],party_elite:['grup eliti']
};
export const aggressionConfig={
 aggressiveMinLevel:5,normalLowLevelAggroRate:0,normalHighLevelAggroRate:1,
 alwaysAggressiveRanks:Object.keys(aliases),
 rankOverrides:{},speciesOverrides:{lamb:{aggroOverride:'always_passive'},kuzu:{aggroOverride:'always_passive'}},
 baseRadius:130,aggroRadiusByRank:{normal:1,elite:1.25,champion:1.3,giant:1.4,leader:1.35,
  miniboss:1.5,boss:1.6,unique:1.6,party_elite:1.25,party_champion:1.3,party_giant:1.4},
 retaliationEnabled:true,socialAggroForPassive:false,leashDistance:480,resetTimeout:20000,
 ignorePlayerLevelDiff:null
};
function normalize(value){
 return String(value??'').toLowerCase().normalize('NFD').replace(/ı/g,'i').replace(/[^a-z0-9]/g,'');
}
const ranks=new Map();
for(const [rank,variants] of Object.entries(aliases)){
 for(const name of [rank,...variants])ranks.set(normalize(name),rank);
}
function rankOf(def){
 for(const value of [def.rank,def.tier,def.class,def.rarity]){
  const rank=ranks.get(normalize(value));
  if(rank)return rank;
 }
 for(const key of Object.keys(def)){
  if(def[key]!==true)continue;
  const rank=ranks.get(normalize(key).replace(/^is/,''));
  if(rank)return rank;
 }
 return 'normal';
}
export function resolveMonsterAggression(def,config=aggressionConfig,rng=Math.random){
 const resolvedRank=rankOf(def),kind=normalize(def.kind||def.species);
 const species=config.speciesOverrides;
 const rules=[def,species[def.id],species[def.kind],species[def.species],species[kind],config.rankOverrides[resolvedRank]];
 const forced=mode=>rules.some(rule=>rule?.aggroOverride===mode);
 const aggroRadius=config.baseRadius*(config.aggroRadiusByRank[resolvedRank]??1);
 const result=(isAggressive,aggroReason,canRetaliate=config.retaliationEnabled)=>
  ({isAggressive,aggroReason,canRetaliate,resolvedRank,aggroRadius});
 if(['lamb','kuzu'].includes(kind)||['lamb','kuzu'].includes(normalize(def.species))||forced('always_passive'))return result(false,'always_passive',false);
 if(config.alwaysAggressiveRanks.some(r=>ranks.get(normalize(r))===resolvedRank))return result(true,'special_rank');
 if(forced('always_aggressive'))return result(true,'override');
 if(!Number.isInteger(def.level)||def.level<1)return result(false,'low_level_passive');
 const low=def.level<config.aggressiveMinLevel;
 const rate=rules.find(rule=>Number.isFinite(rule?.aggressionRate))?.aggressionRate??
  (low?config.normalLowLevelAggroRate:config.normalHighLevelAggroRate);
 return result(rate>=1||(rate>0&&rng()<rate),low?'low_level_passive':'level_threshold');
}
