export type ResourceKind = string;
export type StationKind = string;
export interface MapNode { id: string; kind: ResourceKind; label: string; position: [number, number, number]; respawnSeconds: number; }
export interface Recipe { id: string; station: StationKind; label: string; inputs: Record<string, number>; output: Record<string, number>; }
export type EquipmentSlot = 'weapon'|'offhand'|'head'|'chest'|'shoulders'|'pants'|'boots'|'ring1'|'ring2'|'necklace';
export interface EquipmentStats { attack: number; armor: number; maxHp: number; maxMana: number; crit: number; }
export interface EquipmentItem { id: string; name: string; slot: EquipmentSlot; icon: string; classes: string[]; weight: number; stats: EquipmentStats; buffs: string[]; }
export interface CharacterState { id: string; name: string; classId: string; hp: number; maxHp: number; position: {x:number;y:number;z:number}; zone: string; inventory: Record<string,number>; activeQuests: string[]; equipment: Record<EquipmentSlot,string|null>; }
export interface EnemyState { id: string; name: string; hp: number; maxHp: number; position: {x:number;z:number}; alive: boolean; respawnAt: number; }
