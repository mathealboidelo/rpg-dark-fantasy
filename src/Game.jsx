import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Sword, Shield, Flame, Heart, Zap, Skull, Crown, Package, Play, Settings, Users, ChevronRight, X, Plus, Upload, Sparkles, Target, Droplet, Eye, Award, Save, BookOpen, Wand2 } from 'lucide-react';

// =====================================================================
// === D&D HELPERS ======================================================
// =====================================================================

// Dés à n faces
const rollDie = (n) => 1 + Math.floor(Math.random() * n);
const rollD20 = () => rollDie(20);

// Modificateur D&D : floor((stat - 10) / 2)
// 10-11 → 0, 12-13 → +1, 14-15 → +2, 16-17 → +3, 18-19 → +4, 20 → +5, 8-9 → -1, etc.
const statMod = (stat) => Math.floor(((stat ?? 10) - 10) / 2);

// Coût D&D pour le point-buy (8 de base, chaque stat de 9 à 15)
// Somme du coût pour passer de 8 à N.
const POINT_BUY_COST = { 8:0, 9:1, 10:2, 11:3, 12:4, 13:5, 14:7, 15:9 };
const POINT_BUY_POOL = 15;
const POINT_BUY_MIN = 8;
const POINT_BUY_MAX = 15;

// Stats de base par classe à la création (avant point-buy)
// On démarre à 8 partout ; le joueur investit les 27 points.
const DEFAULT_STATS = () => ({ str:8, dex:8, con:8, int:8 });

// Clés des stats
const STAT_KEYS = ['str','dex','con','int'];
const STAT_LABELS = { str:'Force', dex:'Dextérité', con:'Constitution', int:'Intelligence' };
const STAT_SHORT = { str:'FOR', dex:'DEX', con:'CON', int:'INT' };
const STAT_DESCRIPTIONS = {
  str: 'Dégâts au corps à corps, jet de toucher des armes lourdes.',
  dex: 'Classe d\'armure (armures légères/moyennes), jet de toucher des armes de finesse, esquive.',
  con: 'Points de vie et résistance physique.',
  int: 'Points de mana, dégâts et précision des sorts, capacité à apprendre des sorts.',
};

// =====================================================================
// === CLASSES ==========================================================
// =====================================================================
// Chaque classe a :
// - hitDie : dé de vie (D10/D8/D6) — utilisé pour HP au niveau 1 et à chaque level-up.
// - primaryStat : stat principale affichée lors du point-buy.
// - armorProfs : profs d'armure autorisées ('light','medium','heavy','shield').
// - weaponProfs : profs d'arme autorisées.
// - savingThrow : bonus de compétence dans certaines stats (D&D proficiency). Pour simplifier, on ignore ici.
// - bonusMpPerLevel : gain fixe de MP par niveau (pour les classes magiques).

const CLASSES = {
  warrior: { name:'Guerrier', icon:'⚔️', color:'#c0392b', magic:false,
    hitDie:10, primaryStat:'str',
    armorProfs:['light','medium','heavy','shield'],
    weaponProfs:['dagger','shortsword','longsword','greatsword','shield'],
    baseMp: 11, mpPerLevel: 3,
    suggestedStats: { str:14, dex:12, con:12, int:8 },
    description:'Combattant robuste. Maître des armes lourdes, force brute et résilience.' },
  paladin: { name:'Paladin', icon:'🛡️', color:'#d4af37', magic:false,
    hitDie:10, primaryStat:'str',
    armorProfs:['light','medium','heavy','shield'],
    weaponProfs:['shortsword','longsword','shield'],
    baseMp: 15, mpPerLevel: 3,
    suggestedStats: { str:14, dex:10, con:12, int:10 },
    description:'Chevalier sacré. Défense lourde, quelques sorts de soutien.' },
  mage: { name:'Mage', icon:'🔮', color:'#8e44ad', magic:true,
    hitDie:6, primaryStat:'int',
    armorProfs:[],
    weaponProfs:['dagger','staff'],
    baseMp: 30, mpPerLevel: 8,
    suggestedStats: { str:8, dex:12, con:12, int:14 },
    description:'Manipulateur des arcanes. 6 tiers de sorts, très fragile sans armure.' },
  rogue: { name:'Voleur', icon:'🗡️', color:'#16a085', magic:false,
    hitDie:8, primaryStat:'dex',
    armorProfs:['light'],
    weaponProfs:['dagger','shortsword'],
    baseMp: 12, mpPerLevel: 2,
    suggestedStats: { str:8, dex:14, con:12, int:12 },
    description:'Assassin agile. Finesse (DEX pour toucher et dégâts), esquive, coups critiques.' },
  healer: { name:'Soigneur', icon:'✨', color:'#27ae60', magic:true,
    hitDie:8, primaryStat:'int',
    armorProfs:['light','medium','shield'],
    weaponProfs:['dagger','staff','shield'],
    baseMp: 25, mpPerLevel: 6,
    suggestedStats: { str:8, dex:12, con:12, int:14 },
    description:'Gardien bienveillant. Soins, buffs et magie divine.' },
};

// Équipement de départ offert à la création selon la classe.
// Tous les items sont en tier 1 (commun), thématiques pour chaque archétype.
const CLASS_STARTER_KIT = {
  warrior: {
    weapon1: 'long_blade',     // 1d10 longsword 2 mains
    armor:   'leather_armor',  // armure légère pour commencer (light = 11 + DEX)
    helm:    'leather_cap',
    gloves:  'cloth_gloves',
    boots:   'worn_boots',
    pants:   'cloth_pants',
  },
  paladin: {
    weapon1: 'short_blade',    // 1d6 finesse
    weapon2: 'wood_shield',    // bouclier +2 CA
    armor:   'leather_armor',
    helm:    'leather_cap',
    gloves:  'cloth_gloves',
    boots:   'worn_boots',
    pants:   'cloth_pants',
  },
  mage: {
    weapon1: 'wood_staff',     // bâton magique 1d6 + INT
    armor:   null,             // pas de prof d'armure : robe à venir
    helm:    null,
    gloves:  'cloth_gloves',
    boots:   'worn_boots',
    pants:   'cloth_pants',
  },
  rogue: {
    weapon1: 'rusty_dagger',   // 1d4 finesse (DEX)
    weapon2: 'rusty_dagger',   // dague secondaire
    armor:   'leather_armor',  // armure légère = 11 + DEX
    helm:    'leather_cap',
    gloves:  'cloth_gloves',
    boots:   'worn_boots',
    pants:   'cloth_pants',
  },
  healer: {
    weapon1: 'wood_staff',
    weapon2: 'wood_shield',    // soigneur peut porter bouclier
    armor:   'leather_armor',
    helm:    'leather_cap',
    gloves:  'cloth_gloves',
    boots:   'worn_boots',
    pants:   'cloth_pants',
  },
};

// =====================================================================
// === CANTRIPS (sorts gratuits pour mage/healer) =======================
// =====================================================================

const CANTRIPS = {
  arcane_dart: { id:'arcane_dart', name:'Dard Arcanique', type:'magic', element:'neutral', target:'enemy', mpCost:0, dmg:{dice:1,sides:6}, icon:'✨', cantrip:true, classes:['mage'], desc:'Petit projectile arcanique (1d6). Gratuit.' },
  firebrand: { id:'firebrand', name:'Étincelle', type:'magic', element:'fire', target:'enemy', mpCost:0, dmg:{dice:1,sides:6}, icon:'🔥', cantrip:true, classes:['mage'], desc:'Petite flamme (1d6). Gratuit.' },
  frost_touch: { id:'frost_touch', name:'Givre', type:'magic', element:'ice', target:'enemy', mpCost:0, dmg:{dice:1,sides:6}, icon:'❄️', cantrip:true, classes:['mage'], desc:'Toucher glacial (1d6). Gratuit.' },
  spark: { id:'spark', name:'Étincelle Électrique', type:'magic', element:'lightning', target:'enemy', mpCost:0, dmg:{dice:1,sides:6}, toHitBonus:2, icon:'⚡', cantrip:true, classes:['mage'], desc:'Arc électrique (1d6), très précis. Gratuit.' },
  sacred_flame: { id:'sacred_flame', name:'Flamme Sacrée', type:'magic', element:'holy', target:'enemy', mpCost:0, dmg:{dice:1,sides:8}, icon:'🕯️', cantrip:true, classes:['healer'], desc:'Flamme sacrée (1d8). Gratuit.' },
  guidance: { id:'guidance', name:'Guidance', type:'magic', element:'holy', target:'enemy', mpCost:0, dmg:{dice:1,sides:4}, toHitBonus:2, icon:'🌟', cantrip:true, classes:['healer'], desc:'Rayon lumineux (1d4), précis. Gratuit.' },
  minor_mend: { id:'minor_mend', name:'Raccommodage', type:'heal', target:'ally', mpCost:0, dmg:{dice:1,sides:4}, icon:'💚', cantrip:true, classes:['healer'], desc:'Soin mineur (1d4 + INT). Gratuit.' },
};

// =====================================================================
// === MAGE SPELLS ======================================================
// =====================================================================

const MAGE_SPELLS = {
  // TIER 1
  firebolt: { id:'firebolt', name:'Dard de Feu', tier:1, type:'magic', element:'fire', target:'enemy', mpCost:6, dmg:{dice:2,sides:6}, icon:'🔥', unlockLvl:1, classes:['mage'], desc:'Projectile de feu fiable.' },
  frost_spike: { id:'frost_spike', name:'Pointe de Glace', tier:1, type:'magic', element:'ice', target:'enemy', mpCost:8, dmg:{dice:2,sides:6}, effect:{type:'slow',chance:0.4,duration:2}, icon:'❄️', unlockLvl:1, classes:['mage'], desc:'40% de ralentir (2t).' },
  magic_missile: { id:'magic_missile', name:'Projectile Magique', tier:1, type:'magic', element:'neutral', target:'enemy', mpCost:5, dmg:{dice:3,sides:4}, icon:'✨', unlockLvl:1, classes:['mage'], autoHit:true, desc:'Ne rate jamais.' },
  shocking_grasp: { id:'shocking_grasp', name:'Décharge', tier:1, type:'magic', element:'lightning', target:'enemy', mpCost:7, dmg:{dice:2,sides:6}, icon:'⚡', unlockLvl:1, classes:['mage'], desc:'Éclair précis.' },
  burning_hands: { id:'burning_hands', name:'Mains Brûlantes', tier:1, type:'magic', element:'fire', target:'all_enemies', mpCost:12, dmg:{dice:1,sides:6}, icon:'🔥', unlockLvl:1, classes:['mage'], desc:'Cône de feu.' },
  mage_armor: { id:'mage_armor', name:'Armure du Mage', tier:1, type:'buff', target:'self', mpCost:6, effect:{type:'defBuff',value:2,duration:4}, icon:'🛡️', unlockLvl:1, classes:['mage'], bonusAction:true, desc:'Armure du Mage : +2 CA pendant 4 tours.' },
  chromatic_orb: { id:'chromatic_orb', name:'Orbe Chromatique', tier:1, type:'magic', element:'fire', target:'enemy', mpCost:10, dmg:{dice:3,sides:8}, icon:'🔮', unlockLvl:1, classes:['mage'], desc:'Gros dégâts, peu précis.' },
  thunderwave: { id:'thunderwave', name:'Onde de Tonnerre', tier:1, type:'magic', element:'lightning', target:'all_enemies', mpCost:14, dmg:{dice:1,sides:8}, icon:'💥', unlockLvl:1, classes:['mage'], desc:'Vague sonore.' },
  witch_bolt: { id:'witch_bolt', name:'Trait Ensorcelé', tier:1, type:'magic', element:'lightning', target:'enemy', mpCost:9, dmg:{dice:2,sides:8}, icon:'🌩️', unlockLvl:1, classes:['mage'], desc:'Trait électrique.' },
  // TIER 2
  scorching_ray: { id:'scorching_ray', name:'Rayon Ardent', tier:2, type:'magic', element:'fire', target:'enemy', mpCost:14, dmg:{dice:4,sides:6}, icon:'🔥', unlockLvl:4, classes:['mage'], desc:'Triple rayon.' },
  shatter: { id:'shatter', name:'Fracassement', tier:2, type:'magic', element:'lightning', target:'all_enemies', mpCost:18, dmg:{dice:2,sides:6}, icon:'💫', unlockLvl:4, classes:['mage'], desc:'Onde sonore.' },
  ice_knife: { id:'ice_knife', name:'Couteau de Glace', tier:2, type:'magic', element:'ice', target:'enemy', mpCost:13, dmg:{dice:3,sides:6}, effect:{type:'slow',chance:0.5,duration:2}, icon:'❄️', unlockLvl:4, classes:['mage'], desc:'Glace + 50% ralentir.' },
  acid_arrow: { id:'acid_arrow', name:'Flèche Acide', tier:2, type:'magic', element:'neutral', target:'enemy', mpCost:15, dmg:{dice:3,sides:6}, effect:{type:'poison',chance:0.9,duration:3,value:0.08}, icon:'🏹', unlockLvl:4, classes:['mage'], desc:'Acide (DoT 8%/t).' },
  mirror_image: { id:'mirror_image', name:'Image Miroir', tier:2, type:'buff', target:'self', mpCost:12, effect:{type:'invisible',duration:3}, icon:'👥', unlockLvl:4, classes:['mage'], bonusAction:true, desc:'Duplications (3t).' },
  flaming_sphere: { id:'flaming_sphere', name:'Sphère Enflammée', tier:2, type:'magic', element:'fire', target:'enemy', mpCost:16, dmg:{dice:3,sides:6}, icon:'🔥', unlockLvl:4, classes:['mage'], desc:'Sphère qui brûle.' },
  hold_person: { id:'hold_person', name:'Immobilisation', tier:2, type:'buff', target:'enemy', mpCost:14, effect:{type:'stun',chance:0.6,duration:2}, icon:'🔒', unlockLvl:4, classes:['mage'], desc:'60% étourdir 2t.' },
  blur: { id:'blur', name:'Flou', tier:2, type:'buff', target:'ally', mpCost:10, effect:{type:'evasionBuff',value:2,duration:3}, icon:'🌀', unlockLvl:4, classes:['mage'], bonusAction:true, desc:'+15 esquive (3t).' },
  // TIER 3
  fireball: { id:'fireball', name:'Boule de Feu', tier:3, type:'magic', element:'fire', target:'all_enemies', mpCost:22, dmg:{dice:4,sides:6}, icon:'☄️', unlockLvl:7, classes:['mage'], desc:'Explosion classique.' },
  lightning_bolt: { id:'lightning_bolt', name:'Foudre', tier:3, type:'magic', element:'lightning', target:'all_enemies', mpCost:22, dmg:{dice:4,sides:6}, icon:'⚡', unlockLvl:7, classes:['mage'], desc:'Éclair en ligne.' },
  counterspell: { id:'counterspell', name:'Contresort', tier:3, type:'debuff', target:'enemy', mpCost:16, effect:{type:'silence',chance:0.8,duration:2}, icon:'🚫', unlockLvl:7, classes:['mage'], bonusAction:true, desc:'80% silence (2t).' },
  fly: { id:'fly', name:'Vol', tier:3, type:'buff', target:'ally', mpCost:18, effect:{type:'evasionBuff',value:2,duration:3}, icon:'🪽', unlockLvl:7, classes:['mage'], bonusAction:true, desc:'+20 esquive (3t).' },
  haste: { id:'haste', name:'Hâte', tier:3, type:'buff', target:'ally', mpCost:20, effect:{type:'atkBuff',value:0.4,duration:3}, icon:'💨', unlockLvl:7, classes:['mage'], bonusAction:true, desc:'Hâte : +40% dégâts pendant 3 tours.' },
  slow_spell: { id:'slow_spell', name:'Lenteur', tier:3, type:'debuff', target:'all_enemies', mpCost:24, effect:{type:'slow',chance:0.7,duration:3}, icon:'🐌', unlockLvl:7, classes:['mage'], desc:'70% ralentir tous.' },
  vampiric_touch: { id:'vampiric_touch', name:'Toucher Vampirique', tier:3, type:'magic', element:'neutral', target:'enemy', mpCost:20, dmg:{dice:5,sides:6}, lifesteal:0.5, icon:'🩸', unlockLvl:7, classes:['mage'], desc:'Rend 50% en PV.' },
  fear: { id:'fear', name:'Terreur', tier:3, type:'debuff', target:'all_enemies', mpCost:22, effect:{type:'atkDebuff',value:0.3,duration:3}, icon:'😱', unlockLvl:7, classes:['mage'], desc:'-30% atk ennemis.' },
  // TIER 4
  ice_storm: { id:'ice_storm', name:'Tempête de Glace', tier:4, type:'magic', element:'ice', target:'all_enemies', mpCost:28, dmg:{dice:4,sides:6}, effect:{type:'slow',chance:0.5,duration:2}, icon:'🌨️', unlockLvl:10, classes:['mage'], desc:'Grêle + ralentissement.' },
  wall_of_fire: { id:'wall_of_fire', name:'Mur de Feu', tier:4, type:'magic', element:'fire', target:'all_enemies', mpCost:30, dmg:{dice:3,sides:6}, effect:{type:'poison',chance:1,duration:3,value:0.07}, icon:'🔥', unlockLvl:10, classes:['mage'], desc:'Brûlure continue.' },
  polymorph: { id:'polymorph', name:'Métamorphose', tier:4, type:'debuff', target:'enemy', mpCost:32, effect:{type:'stun',chance:0.7,duration:3}, icon:'🐸', unlockLvl:10, classes:['mage'], desc:'70% transformer (3t).' },
  greater_invisibility: { id:'greater_invisibility', name:'Invisibilité Suprême', tier:4, type:'buff', target:'ally', mpCost:24, effect:{type:'invisible',duration:4}, icon:'👤', unlockLvl:10, classes:['mage'], bonusAction:true, desc:'Invisible 4t.' },
  banishment: { id:'banishment', name:'Bannissement', tier:4, type:'debuff', target:'enemy', mpCost:30, effect:{type:'banish',chance:0.5,duration:2}, icon:'🌀', unlockLvl:10, classes:['mage'], desc:'50% bannir (2t).' },
  blight: { id:'blight', name:'Flétrissement', tier:4, type:'magic', element:'neutral', target:'enemy', mpCost:28, dmg:{dice:8,sides:6}, icon:'🥀', unlockLvl:10, classes:['mage'], desc:'Nécrose puissante.' },
  confusion: { id:'confusion', name:'Confusion', tier:4, type:'debuff', target:'all_enemies', mpCost:26, effect:{type:'accDebuff',value:25,duration:3}, icon:'🌀', unlockLvl:10, classes:['mage'], desc:'Confusion : désavantage sur les jets d\'attaque pendant 3 tours.' },
  dimension_door: { id:'dimension_door', name:'Porte Dimensionnelle', tier:4, type:'buff', target:'self', mpCost:22, effect:{type:'evasionBuff',value:3,duration:2}, icon:'🚪', unlockLvl:10, classes:['mage'], bonusAction:true, desc:'+35 esquive (2t).' },
  // TIER 5
  cone_of_cold: { id:'cone_of_cold', name:'Cône de Froid', tier:5, type:'magic', element:'ice', target:'all_enemies', mpCost:35, dmg:{dice:6,sides:6}, effect:{type:'slow',chance:0.6,duration:2}, icon:'❄️', unlockLvl:13, classes:['mage'], desc:'Souffle glacé.' },
  chain_lightning: { id:'chain_lightning', name:'Chaîne d\'Éclair', tier:5, type:'magic', element:'lightning', target:'all_enemies', mpCost:38, dmg:{dice:7,sides:6}, icon:'⛓️', unlockLvl:13, classes:['mage'], desc:'Éclair bondissant.' },
  dominate_person: { id:'dominate_person', name:'Domination', tier:5, type:'debuff', target:'enemy', mpCost:36, effect:{type:'stun',chance:0.85,duration:3}, icon:'🧠', unlockLvl:13, classes:['mage'], desc:'85% contrôle (3t).' },
  telekinesis: { id:'telekinesis', name:'Télékinésie', tier:5, type:'magic', element:'neutral', target:'enemy', mpCost:30, dmg:{dice:8,sides:6}, effect:{type:'stun',chance:0.4,duration:2}, icon:'🪶', unlockLvl:13, classes:['mage'], desc:'Choc mental précis.' },
  wall_of_force: { id:'wall_of_force', name:'Mur de Force', tier:5, type:'buff', target:'all_allies', mpCost:38, effect:{type:'defBuff',value:3,duration:3}, icon:'🧱', unlockLvl:13, classes:['mage'], bonusAction:true, desc:'Mur de Force : +3 CA pour toute l\'équipe pendant 3 tours.' },
  cloudkill: { id:'cloudkill', name:'Nuée Mortelle', tier:5, type:'magic', element:'neutral', target:'all_enemies', mpCost:40, dmg:{dice:4,sides:6}, effect:{type:'poison',chance:1,duration:3,value:0.1}, icon:'☠️', unlockLvl:13, classes:['mage'], desc:'Poison puissant.' },
  disintegrate: { id:'disintegrate', name:'Désintégration', tier:5, type:'magic', element:'neutral', target:'enemy', mpCost:45, dmg:{dice:10,sides:6}, icon:'💠', unlockLvl:13, classes:['mage'], desc:'Dégâts massifs.' },
  hold_monster: { id:'hold_monster', name:'Immobilisation Majeure', tier:5, type:'buff', target:'all_enemies', mpCost:42, effect:{type:'stun',chance:0.55,duration:2}, icon:'🔒', unlockLvl:13, classes:['mage'], desc:'55% étourdir tous.' },
  // TIER 6
  meteor_swarm: { id:'meteor_swarm', name:'Pluie de Météores', tier:6, type:'magic', element:'fire', target:'all_enemies', mpCost:60, dmg:{dice:10,sides:6}, icon:'💫', unlockLvl:16, classes:['mage'], desc:'Dévastation céleste.' },
  power_word_kill: { id:'power_word_kill', name:'Mot de Pouvoir', tier:6, type:'magic', element:'neutral', target:'enemy', mpCost:55, dmg:{dice:14,sides:8}, icon:'💀', unlockLvl:16, classes:['mage'], desc:'Quasi-mort instantanée.' },
  time_stop: { id:'time_stop', name:'Arrêt du Temps', tier:6, type:'buff', target:'self', mpCost:70, effect:{type:'extraTurn',duration:1}, icon:'⏳', unlockLvl:16, classes:['mage'], bonusAction:true, desc:'Rejoue immédiatement.' },
  sunburst: { id:'sunburst', name:'Éclat Solaire', tier:6, type:'magic', element:'fire', target:'all_enemies', mpCost:55, dmg:{dice:8,sides:6}, effect:{type:'accDebuff',value:20,duration:2}, icon:'☀️', unlockLvl:16, classes:['mage'], desc:'Éblouit + brûle.' },
  reverse_gravity: { id:'reverse_gravity', name:'Gravité Inverse', tier:6, type:'magic', element:'neutral', target:'all_enemies', mpCost:50, dmg:{dice:6,sides:6}, effect:{type:'stun',chance:0.5,duration:2}, icon:'🔃', unlockLvl:16, classes:['mage'], desc:'Lance en l\'air.' },
  prismatic_spray: { id:'prismatic_spray', name:'Jet Prismatique', tier:6, type:'magic', element:'neutral', target:'all_enemies', mpCost:58, dmg:{dice:9,sides:6}, icon:'🌈', unlockLvl:16, classes:['mage'], desc:'7 rayons.' },
  wish: { id:'wish', name:'Souhait', tier:6, type:'heal', target:'all_allies', mpCost:75, healAmount:0.6, icon:'🌠', unlockLvl:16, classes:['mage'], desc:'Soigne 60% équipe.' },
  apocalypse: { id:'apocalypse', name:'Apocalypse', tier:6, type:'magic', element:'fire', target:'all_enemies', mpCost:80, dmg:{dice:12,sides:6}, effect:{type:'poison',chance:1,duration:2,value:0.12}, icon:'🔥', unlockLvl:16, classes:['mage'], desc:'Fin du monde.' },
};

// =====================================================================
// === HEALER SPELLS ====================================================
// =====================================================================

const HEALER_SPELLS = {
  // TIER 1
  cure_wounds: { id:'cure_wounds', name:'Soin Léger', tier:1, type:'heal', target:'ally', mpCost:6, dmg:{dice:2,sides:8}, icon:'💚', unlockLvl:1, classes:['healer'], desc:'Soin (2d8 + INT).' },
  healing_word: { id:'healing_word', name:'Parole Curative', tier:1, type:'heal', target:'ally', mpCost:4, dmg:{dice:2,sides:4}, icon:'🗣️', unlockLvl:1, classes:['healer'], bonusAction:true, desc:'Soin rapide en bonus action (2d4 + INT).' },
  bless: { id:'bless', name:'Bénédiction', tier:1, type:'buff', target:'ally', mpCost:8, effect:{type:'accBuff',value:15,duration:3}, icon:'🌟', unlockLvl:1, classes:['healer'], bonusAction:true, desc:'Bénédiction : avantage sur les jets d\'attaque pendant 3 tours.' },
  bane: { id:'bane', name:'Châtiment', tier:1, type:'debuff', target:'enemy', mpCost:8, effect:{type:'accDebuff',value:15,duration:3}, icon:'🌑', unlockLvl:1, classes:['healer'], desc:'Châtiment : désavantage sur les jets d\'attaque pendant 3 tours.' },
  shield_of_faith: { id:'shield_of_faith', name:'Bouclier de Foi', tier:1, type:'buff', target:'ally', mpCost:7, effect:{type:'defBuff',value:2,duration:3}, icon:'🛡️', unlockLvl:1, classes:['healer'], bonusAction:true, desc:'Bouclier de Foi : +2 CA sur l\'allié pendant 3 tours.' },
  guiding_bolt: { id:'guiding_bolt', name:'Rayon Guidé', tier:1, type:'magic', element:'holy', target:'enemy', mpCost:8, dmg:{dice:4,sides:6}, icon:'☀️', unlockLvl:1, classes:['healer'], desc:'Frappe sacrée.' },
  inflict_wounds: { id:'inflict_wounds', name:'Blessure', tier:1, type:'magic', element:'neutral', target:'enemy', mpCost:9, dmg:{dice:3,sides:10}, icon:'🩸', unlockLvl:1, classes:['healer'], desc:'Nécrose.' },
  sanctuary_minor: { id:'sanctuary_minor', name:'Sanctuaire Mineur', tier:1, type:'buff', target:'ally', mpCost:8, effect:{type:'evasionBuff',value:2,duration:2}, icon:'⛩️', unlockLvl:1, classes:['healer'], bonusAction:true, desc:'+15 esquive (2t).' },
  protection_evil: { id:'protection_evil', name:'Protection vs Mal', tier:1, type:'buff', target:'ally', mpCost:7, effect:{type:'elementResist', element:'fire', value:0.5, duration:3}, icon:'✝️', unlockLvl:1, classes:['healer'], bonusAction:true, desc:'Protection vs Mal : 50% de résistance au feu pendant 3 tours.' },
  absorb_elements: { id:'absorb_elements', name:'Absorption Élémentaire', tier:2, type:'buff', target:'ally', mpCost:10, effect:{type:'elementResist', element:'fire', value:0.5, duration:3}, icon:'🛡️', unlockLvl:4, classes:['healer','mage'], bonusAction:true, desc:'Absorption Élémentaire : 50% de résistance au feu pendant 3 tours.' },
  shield_of_cold: { id:'shield_of_cold', name:'Bouclier de Givre', tier:2, type:'buff', target:'ally', mpCost:10, effect:{type:'elementResist', element:'ice', value:0.5, duration:3}, icon:'❄️', unlockLvl:4, classes:['mage'], bonusAction:true, desc:'Bouclier de Givre : 50% de résistance au froid pendant 3 tours.' },
  storm_ward: { id:'storm_ward', name:'Garde Foudre', tier:2, type:'buff', target:'ally', mpCost:10, effect:{type:'elementResist', element:'lightning', value:0.5, duration:3}, icon:'⚡', unlockLvl:4, classes:['mage'], bonusAction:true, desc:'Garde Foudre : 50% de résistance à la foudre pendant 3 tours.' },
  // TIER 2
  spiritual_weapon: { id:'spiritual_weapon', name:'Arme Spirituelle', tier:2, type:'magic', element:'holy', target:'enemy', mpCost:12, dmg:{dice:2,sides:8}, icon:'🗡️', unlockLvl:4, classes:['healer'], bonusAction:true, desc:'Frappe sacrée bonus.' },
  lesser_restoration: { id:'lesser_restoration', name:'Restauration', tier:2, type:'cleanse', target:'ally', mpCost:14, icon:'✨', unlockLvl:4, classes:['healer'], desc:'Purge effets négatifs.' },
  prayer_of_healing: { id:'prayer_of_healing', name:'Prière de Soin', tier:2, type:'heal', target:'all_allies', mpCost:18, dmg:{dice:2,sides:8}, icon:'🙏', unlockLvl:4, classes:['healer'], desc:'Soin de groupe.' },
  hold_person_h: { id:'hold_person_h', name:'Immobilisation', tier:2, type:'buff', target:'enemy', mpCost:14, effect:{type:'stun',chance:0.55,duration:2}, icon:'🔒', unlockLvl:4, classes:['healer'], desc:'55% étourdir 2t.' },
  aid: { id:'aid', name:'Secours', tier:2, type:'buff', target:'all_allies', mpCost:16, effect:{type:'hpBuff',value:0.15,duration:99}, icon:'💗', unlockLvl:4, classes:['healer'], bonusAction:true, desc:'Secours : +15% PV max pour l\'équipe (durée du combat).' },
  silence_spell: { id:'silence_spell', name:'Silence', tier:2, type:'debuff', target:'enemy', mpCost:12, effect:{type:'silence',chance:0.7,duration:2}, icon:'🤫', unlockLvl:4, classes:['healer'], desc:'70% silence 2t.' },
  spiritual_guardians: { id:'spiritual_guardians', name:'Gardiens Spirituels', tier:2, type:'magic', element:'holy', target:'all_enemies', mpCost:18, dmg:{dice:2,sides:8}, icon:'👼', unlockLvl:4, classes:['healer'], desc:'Frappe sacrée de zone.' },
  warding_bond: { id:'warding_bond', name:'Lien Protecteur', tier:2, type:'buff', target:'ally', mpCost:14, effect:{type:'defBuff',value:3,duration:3}, icon:'🔗', unlockLvl:4, classes:['healer'], bonusAction:true, desc:'Lien Protecteur : +3 CA sur l\'allié pendant 3 tours.' },
  // TIER 3
  mass_healing_word: { id:'mass_healing_word', name:'Parole Massive', tier:3, type:'heal', target:'all_allies', mpCost:20, dmg:{dice:3,sides:4}, icon:'💫', unlockLvl:7, classes:['healer'], bonusAction:true, desc:'Soin de groupe bonus.' },
  revivify: { id:'revivify', name:'Réanimation', tier:3, type:'revive', target:'dead_ally', mpCost:30, healAmount:0.5, icon:'🕊️', unlockLvl:7, classes:['healer'], desc:'Ressuscite (50% PV).' },
  spirit_guardians: { id:'spirit_guardians', name:'Esprits Vengeurs', tier:3, type:'magic', element:'holy', target:'all_enemies', mpCost:22, dmg:{dice:3,sides:8}, icon:'👻', unlockLvl:7, classes:['healer'], desc:'Frappe en zone.' },
  beacon_of_hope: { id:'beacon_of_hope', name:'Phare d\'Espoir', tier:3, type:'buff', target:'all_allies', mpCost:24, effect:{type:'critBuff',value:1,duration:3}, icon:'🕯️', unlockLvl:7, classes:['healer'], bonusAction:true, desc:'Phare d\'Espoir : +1 aux jets de coup critique pour l\'équipe pendant 3 tours.' },
  dispel_magic: { id:'dispel_magic', name:'Dissipation', tier:3, type:'cleanse', target:'enemy', mpCost:18, icon:'💨', unlockLvl:7, classes:['healer'], desc:'Retire buffs ennemi.' },
  life_transference: { id:'life_transference', name:'Transfert Vital', tier:3, type:'heal', target:'ally', mpCost:22, dmg:{dice:4,sides:8}, selfDamage:0.1, icon:'♻️', unlockLvl:7, classes:['healer'], desc:'Soigne 40% (coût 10% PV).' },
  spirit_shroud: { id:'spirit_shroud', name:'Linceul Spirituel', tier:3, type:'buff', target:'ally', mpCost:20, effect:{type:'atkBuff',value:0.35,duration:3}, icon:'🌫️', unlockLvl:7, classes:['healer'], bonusAction:true, desc:'Linceul Spirituel : +35% dégâts pendant 3 tours.' },
  daylight: { id:'daylight', name:'Lumière du Jour', tier:3, type:'debuff', target:'all_enemies', mpCost:22, effect:{type:'accDebuff',value:20,duration:3}, icon:'☀️', unlockLvl:7, classes:['healer'], desc:'-20 préc ennemis.' },
  // TIER 4
  death_ward: { id:'death_ward', name:'Sauvegarde Mortelle', tier:4, type:'buff', target:'ally', mpCost:28, effect:{type:'deathWard',duration:4}, icon:'🛡️', unlockLvl:10, classes:['healer'], bonusAction:true, desc:'Survit à 1 mort (4t).' },
  guardian_of_faith: { id:'guardian_of_faith', name:'Gardien Sacré', tier:4, type:'magic', element:'holy', target:'all_enemies', mpCost:32, dmg:{dice:4,sides:8}, icon:'🛡️', unlockLvl:10, classes:['healer'], desc:'Frappe divine zone.' },
  banishment_h: { id:'banishment_h', name:'Bannissement', tier:4, type:'debuff', target:'enemy', mpCost:30, effect:{type:'banish',chance:0.55,duration:2}, icon:'🌀', unlockLvl:10, classes:['healer'], desc:'55% bannir (2t).' },
  freedom_of_movement: { id:'freedom_of_movement', name:'Liberté', tier:4, type:'cleanse', target:'ally', mpCost:20, buffAfter:{type:'ccImmune',duration:3}, icon:'🦅', unlockLvl:10, classes:['healer'], desc:'Purge + immunité CC 3t.' },
  holy_weapon: { id:'holy_weapon', name:'Arme Sacrée', tier:4, type:'buff', target:'ally', mpCost:26, effect:{type:'atkBuff',value:0.5,duration:3}, icon:'✝️', unlockLvl:10, classes:['healer'], bonusAction:true, desc:'Arme Sacrée : +50% dégâts pendant 3 tours.' },
  divination: { id:'divination', name:'Divination', tier:4, type:'buff', target:'all_allies', mpCost:24, effect:{type:'accBuff',value:20,duration:3}, icon:'🔮', unlockLvl:10, classes:['healer'], bonusAction:true, desc:'Divination : avantage sur la prochaine attaque.' },
  stone_shape: { id:'stone_shape', name:'Façonnage', tier:4, type:'buff', target:'all_allies', mpCost:30, effect:{type:'defBuff',value:2,duration:4}, icon:'🗿', unlockLvl:10, classes:['healer'], bonusAction:true, desc:'Façonnage : +2 CA pour toute l\'équipe pendant 4 tours.' },
  locate_creature: { id:'locate_creature', name:'Marquer', tier:4, type:'debuff', target:'enemy', mpCost:20, effect:{type:'markTarget',duration:3}, icon:'🎯', unlockLvl:10, classes:['healer'], bonusAction:true, desc:'Cible +25% dégâts reçus.' },
  // TIER 5
  mass_cure_wounds: { id:'mass_cure_wounds', name:'Soin Massif', tier:5, type:'heal', target:'all_allies', mpCost:35, dmg:{dice:4,sides:8}, icon:'💖', unlockLvl:13, classes:['healer'], desc:'Soin équipe (35%).' },
  raise_dead: { id:'raise_dead', name:'Rappel des Morts', tier:5, type:'revive', target:'dead_ally', mpCost:45, healAmount:0.75, icon:'🕊️', unlockLvl:13, classes:['healer'], desc:'Ressuscite (75% PV).' },
  flame_strike: { id:'flame_strike', name:'Flamme Divine', tier:5, type:'magic', element:'fire', target:'all_enemies', mpCost:38, dmg:{dice:5,sides:8}, icon:'🔥', unlockLvl:13, classes:['healer'], desc:'Colonne sacrée.' },
  hallow: { id:'hallow', name:'Sanctification', tier:5, type:'buff', target:'all_allies', mpCost:42, effect:{type:'resistAll',value:0.4,duration:4}, icon:'✨', unlockLvl:13, classes:['healer'], bonusAction:true, desc:'Sanctification : 40% de résistance à tous les dégâts pendant 4 tours.' },
  greater_restoration: { id:'greater_restoration', name:'Restauration Sup.', tier:5, type:'cleanse', target:'ally', mpCost:32, dmg:{dice:4,sides:4}, icon:'🌟', unlockLvl:13, classes:['healer'], desc:'Purge + 30% soin.' },
  contagion: { id:'contagion', name:'Contagion', tier:5, type:'debuff', target:'all_enemies', mpCost:40, effect:{type:'poison',chance:1,duration:4,value:0.1}, icon:'🦠', unlockLvl:13, classes:['healer'], desc:'Maladie (10%/t × 4).' },
  geas: { id:'geas', name:'Supplique', tier:5, type:'debuff', target:'enemy', mpCost:38, effect:{type:'stun',chance:0.75,duration:3}, icon:'⛓️', unlockLvl:13, classes:['healer'], desc:'75% neutraliser (3t).' },
  circle_of_power: { id:'circle_of_power', name:'Cercle de Pouvoir', tier:5, type:'buff', target:'all_allies', mpCost:40, effect:{type:'allBuff',value:0.3,duration:3}, icon:'⭕', unlockLvl:13, classes:['healer'], bonusAction:true, desc:'Cercle de Pouvoir : +30% à toutes les actions pendant 3 tours.' },
  // TIER 6
  heal_t6: { id:'heal_t6', name:'Guérison Parfaite', tier:6, type:'heal', target:'ally', mpCost:50, dmg:{dice:8,sides:8,bonus:20}, icon:'💚', unlockLvl:16, classes:['healer'], desc:'Soigne 100% PV.' },
  resurrection: { id:'resurrection', name:'Résurrection Vraie', tier:6, type:'revive', target:'dead_ally', mpCost:65, healAmount:1.0, icon:'🕊️', unlockLvl:16, classes:['healer'], desc:'Ressuscite 100% PV.' },
  holy_aura: { id:'holy_aura', name:'Aura Sacrée', tier:6, type:'buff', target:'all_allies', mpCost:60, effect:{type:'allBuff',value:0.5,duration:3}, icon:'👼', unlockLvl:16, classes:['healer'], bonusAction:true, desc:'Aura Sacrée : +50% à toutes les actions pendant 3 tours.' },
  sunbeam: { id:'sunbeam', name:'Rayon Solaire', tier:6, type:'magic', element:'fire', target:'all_enemies', mpCost:55, dmg:{dice:8,sides:8}, icon:'☀️', unlockLvl:16, classes:['healer'], desc:'Aveuglant.' },
  word_of_recall: { id:'word_of_recall', name:'Mot de Rappel', tier:6, type:'heal', target:'all_allies', mpCost:70, dmg:{dice:4,sides:8}, cleanse:true, icon:'📯', unlockLvl:16, classes:['healer'], desc:'Soigne 50% + purge.' },
  gate_spell: { id:'gate_spell', name:'Portail Divin', tier:6, type:'magic', element:'holy', target:'enemy', mpCost:65, dmg:{dice:10,sides:8}, icon:'🌀', unlockLvl:16, classes:['healer'], desc:'Jugement divin.' },
  mass_heal: { id:'mass_heal', name:'Miracle de Soin', tier:6, type:'heal', target:'all_allies', mpCost:75, dmg:{dice:6,sides:8}, icon:'💖', unlockLvl:16, classes:['healer'], desc:'Soigne 70% équipe.' },
  divine_intervention: { id:'divine_intervention', name:'Intervention Divine', tier:6, type:'heal', target:'all_allies', mpCost:85, healAmount:1.0, cleanse:true, icon:'🌠', unlockLvl:16, classes:['healer'], desc:'100% soin + purge.' },
};

// =====================================================================
// === PHYSICAL CLASS SKILLS ============================================
// =====================================================================

const WARRIOR_SKILLS = {
  attack: { id:'attack', name:'Attaque', type:'physical', target:'enemy', mpCost:0, baseDmg:1.0, baseAcc:0, icon:'⚔️', unlockLvl:1, classes:['warrior'], desc:'Attaque de base.' },
  power_strike: { id:'power_strike', name:'Frappe Puissante', type:'physical', target:'enemy', mpCost:6, bonusDice:[{dice:2,sides:6}], baseAcc:-5, icon:'💥', unlockLvl:1, classes:['warrior'], desc:'+50% dégâts.' },
  second_wind: { id:'second_wind', name:'Second Souffle', type:'heal', target:'self', mpCost:5, healAmount:0.25, icon:'🫁', unlockLvl:1, classes:['warrior'], bonusAction:true, desc:'Soigne 25% PV.' },
  cleave: { id:'cleave', name:'Fendoir', type:'physical', target:'all_enemies', mpCost:12, bonusDice:[{dice:1,sides:8}], baseAcc:-5, icon:'🪓', unlockLvl:4, classes:['warrior'], desc:'Frappe tous.' },
  shield_slam: { id:'shield_slam', name:'Charge de Bouclier', type:'physical', target:'enemy', mpCost:10, bonusDice:[{dice:1,sides:4}], baseAcc:5, effect:{type:'stun',chance:0.5,duration:2}, icon:'🛡️', unlockLvl:5, classes:['warrior'], desc:'50% étourdir 1t.' },
  taunt: { id:'taunt', name:'Provocation', type:'buff', target:'self', mpCost:4, effect:{type:'taunt',duration:2}, icon:'😤', unlockLvl:6, classes:['warrior'], bonusAction:true, desc:'Attire les attaques (2t).' },
  rallying_cry: { id:'rallying_cry', name:'Cri de Ralliement', type:'buff', target:'all_allies', mpCost:10, effect:{type:'atkBuff',value:0.2,duration:3}, icon:'📯', unlockLvl:7, classes:['warrior'], bonusAction:true, desc:'Cri de Ralliement : +20% dégâts à toute l\'équipe pendant 3 tours.' },
  sunder_armor: { id:'sunder_armor', name:'Brise-Armure', type:'physical', target:'enemy', mpCost:10, bonusDice:[{dice:1,sides:6}], baseAcc:0, effect:{type:'defDebuff',value:2,duration:3}, icon:'🔨', unlockLvl:8, classes:['warrior'], desc:'-30% défense ennemi.' },
  bloodthirst: { id:'bloodthirst', name:'Soif de Sang', type:'physical', target:'enemy', mpCost:12, bonusDice:[{dice:2,sides:6}], baseAcc:0, lifesteal:0.4, icon:'🩸', unlockLvl:9, classes:['warrior'], desc:'Rend 40% en PV.' },
  execute: { id:'execute', name:'Exécution', type:'physical', target:'enemy', mpCost:18, bonusDice:[{dice:4,sides:6}], baseAcc:-10, icon:'☠️', unlockLvl:10, classes:['warrior'], desc:'+130% dégâts.' },
  iron_will: { id:'iron_will', name:'Volonté de Fer', type:'buff', target:'self', mpCost:8, effect:{type:'resistAll',value:0.3,duration:3}, icon:'🗿', unlockLvl:11, classes:['warrior'], bonusAction:true, desc:'Volonté de Fer : 30% de résistance à tous les dégâts pendant 3 tours.' },
  whirlwind: { id:'whirlwind', name:'Tourbillon', type:'physical', target:'all_enemies', mpCost:16, bonusDice:[{dice:2,sides:6}], baseAcc:-5, icon:'🌪️', unlockLvl:12, classes:['warrior'], desc:'Fauche tous.' },
  riposte: { id:'riposte', name:'Riposte', type:'buff', target:'self', mpCost:10, effect:{type:'counter',chance:0.5,duration:3}, icon:'⚔️', unlockLvl:13, classes:['warrior'], bonusAction:true, desc:'50% contre-attaque.' },
  berserk: { id:'berserk', name:'Berserk', type:'buff', target:'self', mpCost:14, effect:{type:'atkBuff',value:0.6,duration:3}, icon:'🔥', unlockLvl:14, classes:['warrior'], bonusAction:true, desc:'Berserk : +60% dégâts pendant 3 tours.' },
  unstoppable: { id:'unstoppable', name:'Inarrêtable', type:'buff', target:'self', mpCost:12, effect:{type:'ccImmune',duration:3}, icon:'💪', unlockLvl:15, classes:['warrior'], bonusAction:true, desc:'Immunité CC (3t).' },
  decapitate: { id:'decapitate', name:'Décapitation', type:'physical', target:'enemy', mpCost:22, bonusDice:[{dice:6,sides:8}], baseAcc:-10, critBonus:0.3, icon:'🗡️', unlockLvl:16, classes:['warrior'], desc:'+280% dégâts, +30% crit.' },
  warlords_command: { id:'warlords_command', name:'Ordre du Seigneur', type:'buff', target:'all_allies', mpCost:20, effect:{type:'allBuff',value:0.3,duration:3}, icon:'👑', unlockLvl:17, classes:['warrior'], bonusAction:true, desc:'Ordre du Seigneur : +30% à toutes les actions pour l\'équipe pendant 3 tours.' },
  earthshaker: { id:'earthshaker', name:'Séisme', type:'physical', target:'all_enemies', mpCost:24, bonusDice:[{dice:3,sides:6}], baseAcc:-5, effect:{type:'stun',chance:0.4,duration:2}, icon:'🌍', unlockLvl:18, classes:['warrior'], desc:'40% étourdir tous.' },
  blade_storm: { id:'blade_storm', name:'Tempête de Lames', type:'physical', target:'all_enemies', mpCost:30, bonusDice:[{dice:4,sides:6}], baseAcc:0, icon:'🌀', unlockLvl:19, classes:['warrior'], desc:'Fureur sur tous.' },
  avatar_of_war: { id:'avatar_of_war', name:'Avatar de Guerre', type:'buff', target:'self', mpCost:40, effect:{type:'avatar',value:1.0,duration:3}, icon:'⚔️', unlockLvl:20, classes:['warrior'], bonusAction:true, desc:'+100% ATK, +50% DEF (3t).' },
};

const PALADIN_SKILLS = {
  attack: { id:'attack', name:'Attaque', type:'physical', target:'enemy', mpCost:0, baseDmg:1.0, baseAcc:0, icon:'⚔️', unlockLvl:1, classes:['paladin'], desc:'Attaque de base.' },
  smite: { id:'smite', name:'Châtiment', type:'magic', element:'holy', target:'enemy', mpCost:10, baseDmg:1.4, baseAcc:0, icon:'⚡', unlockLvl:1, classes:['paladin'], desc:'Frappe sacrée.' },
  lay_on_hands: { id:'lay_on_hands', name:'Imposition des Mains', type:'heal', target:'ally', mpCost:12, healAmount:0.35, icon:'🤲', unlockLvl:1, classes:['paladin'], desc:'Soigne 35%.' },
  shield_bash: { id:'shield_bash', name:'Coup de Bouclier', type:'physical', target:'enemy', mpCost:10, bonusDice:[{dice:1,sides:4}], baseAcc:5, effect:{type:'stun',chance:0.55,duration:2}, icon:'🛡️', unlockLvl:4, classes:['paladin'], desc:'55% étourdir 1t.' },
  divine_favor: { id:'divine_favor', name:'Faveur Divine', type:'buff', target:'self', mpCost:8, effect:{type:'atkBuff',value:0.3,duration:3}, icon:'✝️', unlockLvl:5, classes:['paladin'], bonusAction:true, desc:'+30% atk (3t).' },
  divine_shield: { id:'divine_shield', name:'Bouclier Divin', type:'buff', target:'ally', mpCost:14, effect:{type:'defBuff',value:3,duration:3}, icon:'✝️', unlockLvl:6, classes:['paladin'], bonusAction:true, desc:'+50% défense allié.' },
  divine_smite: { id:'divine_smite', name:'Châtiment Divin', type:'magic', element:'holy', target:'enemy', mpCost:16, baseDmg:2.0, baseAcc:0, icon:'⚡', unlockLvl:7, classes:['paladin'], desc:'+100% dégâts sacrés.' },
  aura_of_protection: { id:'aura_of_protection', name:'Aura Protectrice', type:'buff', target:'all_allies', mpCost:18, effect:{type:'resistAll',value:0.25,duration:3}, icon:'🛡️', unlockLvl:8, classes:['paladin'], bonusAction:true, desc:'+25% résistances équipe.' },
  consecrate: { id:'consecrate', name:'Consécration', type:'magic', element:'holy', target:'all_enemies', mpCost:20, baseDmg:0.9, baseAcc:0, icon:'⭐', unlockLvl:9, classes:['paladin'], desc:'Sol sacré.' },
  crusaders_strike: { id:'crusaders_strike', name:'Frappe du Croisé', type:'physical', target:'enemy', mpCost:14, bonusDice:[{dice:2,sides:6}], baseAcc:5, lifesteal:0.3, icon:'✝️', unlockLvl:10, classes:['paladin'], desc:'Rend 30% en PV.' },
  hammer_justice: { id:'hammer_justice', name:'Marteau de Justice', type:'physical', target:'enemy', mpCost:16, bonusDice:[{dice:2,sides:8}], baseAcc:0, effect:{type:'stun',chance:0.7,duration:2}, icon:'🔨', unlockLvl:11, classes:['paladin'], desc:'70% étourdir 2t.' },
  bless_ally: { id:'bless_ally', name:'Bénédiction', type:'buff', target:'all_allies', mpCost:16, effect:{type:'accBuff',value:20,duration:3}, icon:'🌟', unlockLvl:12, classes:['paladin'], bonusAction:true, desc:'Bénédiction : avantage sur les jets d\'attaque pendant 3 tours.' },
  divine_wrath: { id:'divine_wrath', name:'Courroux Divin', type:'magic', element:'holy', target:'all_enemies', mpCost:28, baseDmg:1.4, baseAcc:0, icon:'🌟', unlockLvl:13, classes:['paladin'], desc:'Fureur sacrée tous.' },
  word_of_glory: { id:'word_of_glory', name:'Parole de Gloire', type:'heal', target:'all_allies', mpCost:24, healAmount:0.3, icon:'🙏', unlockLvl:14, classes:['paladin'], desc:'Soigne équipe (30%).' },
  sacred_oath: { id:'sacred_oath', name:'Serment Sacré', type:'buff', target:'self', mpCost:18, effect:{type:'allBuff',value:0.3,duration:3}, icon:'⚖️', unlockLvl:15, classes:['paladin'], bonusAction:true, desc:'+30% ATK/DEF/MAG.' },
  final_stand: { id:'final_stand', name:'Dernière Garde', type:'buff', target:'self', mpCost:20, effect:{type:'deathWard',duration:3}, icon:'🛡️', unlockLvl:16, classes:['paladin'], bonusAction:true, desc:'Survit à 1 mort (3t).' },
  judgement: { id:'judgement', name:'Jugement', type:'magic', element:'holy', target:'enemy', mpCost:22, baseDmg:2.5, baseAcc:5, icon:'⚖️', unlockLvl:17, classes:['paladin'], desc:'Jugement sacré.' },
  holy_nova: { id:'holy_nova', name:'Nova Sacrée', type:'magic', element:'holy', target:'all_enemies', mpCost:32, baseDmg:1.3, baseAcc:0, novaHeal:0.2, icon:'✨', unlockLvl:18, classes:['paladin'], desc:'Frappe + soin (20%).' },
  guardian_angel: { id:'guardian_angel', name:'Ange Gardien', type:'buff', target:'all_allies', mpCost:35, effect:{type:'deathWard',duration:3}, icon:'👼', unlockLvl:19, classes:['paladin'], bonusAction:true, desc:'Sauvegarde équipe.' },
  ascension: { id:'ascension', name:'Ascension', type:'buff', target:'self', mpCost:45, effect:{type:'avatar',value:0.75,duration:3}, icon:'👼', unlockLvl:20, classes:['paladin'], bonusAction:true, desc:'+75% ATK/DEF/MAG.' },
};

const ROGUE_SKILLS = {
  attack: { id:'attack', name:'Attaque', type:'physical', target:'enemy', mpCost:0, baseDmg:1.0, baseAcc:0, icon:'⚔️', unlockLvl:1, classes:['rogue'], desc:'Attaque de base.' },
  sneak_attack: { id:'sneak_attack', name:'Attaque Sournoise', type:'physical', target:'enemy', mpCost:6, bonusDice:[{dice:2,sides:6}], baseAcc:5, critBonus:0.15, icon:'🗡️', unlockLvl:1, classes:['rogue'], desc:'+40% dégâts, +15% crit.' },
  cunning_dodge: { id:'cunning_dodge', name:'Esquive', type:'buff', target:'self', mpCost:6, effect:{type:'evasionBuff',value:2,duration:2}, icon:'🤸', unlockLvl:1, classes:['rogue'], bonusAction:true, desc:'+25 esquive (2t).' },
  dash: { id:'dash', name:'Course', type:'buff', target:'self', mpCost:5, effect:{type:'spdBuff',value:10,duration:3}, icon:'💨', unlockLvl:4, classes:['rogue'], bonusAction:true, desc:'+10 vitesse (3t).' },
  stealth: { id:'stealth', name:'Furtivité', type:'buff', target:'self', mpCost:8, effect:{type:'invisible',duration:2}, icon:'👤', unlockLvl:5, classes:['rogue'], bonusAction:true, desc:'Invisible 2t.' },
  poison_blade: { id:'poison_blade', name:'Lame Empoisonnée', type:'physical', target:'enemy', mpCost:10, bonusDice:[{dice:1,sides:4}], baseAcc:5, effect:{type:'poison',chance:0.85,duration:3,value:0.1}, icon:'☠️', unlockLvl:6, classes:['rogue'], desc:'Poison 10%/t × 3.' },
  uncanny_dodge: { id:'uncanny_dodge', name:'Esquive Surnaturelle', type:'buff', target:'self', mpCost:10, effect:{type:'resistAll',value:0.4,duration:2}, icon:'🌀', unlockLvl:7, classes:['rogue'], bonusAction:true, desc:'+40% résistances (2t).' },
  shadowstep: { id:'shadowstep', name:'Pas de l\'Ombre', type:'physical', target:'enemy', mpCost:14, bonusDice:[{dice:3,sides:6}], baseAcc:10, icon:'🌑', unlockLvl:8, classes:['rogue'], desc:'Attaque précise.' },
  expose_weakness: { id:'expose_weakness', name:'Point Faible', type:'debuff', target:'enemy', mpCost:8, effect:{type:'defDebuff',value:2,duration:3}, icon:'🎯', unlockLvl:9, classes:['rogue'], bonusAction:true, desc:'-35% défense cible.' },
  precise_shot: { id:'precise_shot', name:'Tir Précis', type:'physical', target:'enemy', mpCost:12, bonusDice:[{dice:2,sides:8}], baseAcc:20, critBonus:0.1, icon:'🎯', unlockLvl:10, classes:['rogue'], desc:'+20 préc, +10% crit.' },
  fan_of_knives: { id:'fan_of_knives', name:'Éventail de Lames', type:'physical', target:'all_enemies', mpCost:18, bonusDice:[{dice:1,sides:6}], baseAcc:0, icon:'🔪', unlockLvl:11, classes:['rogue'], desc:'Lames sur tous.' },
  vanish: { id:'vanish', name:'Évanouissement', type:'buff', target:'self', mpCost:12, effect:{type:'invisible',duration:3}, cleanse:true, icon:'💨', unlockLvl:12, classes:['rogue'], bonusAction:true, desc:'Invisible 3t + purge.' },
  bleed: { id:'bleed', name:'Saignée', type:'physical', target:'enemy', mpCost:14, bonusDice:[{dice:1,sides:6}], baseAcc:5, effect:{type:'poison',chance:1,duration:4,value:0.08}, icon:'🩸', unlockLvl:13, classes:['rogue'], desc:'Saignement 8%/t × 4.' },
  smokebomb: { id:'smokebomb', name:'Bombe Fumigène', type:'buff', target:'all_allies', mpCost:20, effect:{type:'evasionBuff',value:2,duration:2}, icon:'💨', unlockLvl:14, classes:['rogue'], bonusAction:true, desc:'+25 esquive équipe.' },
  assassinate: { id:'assassinate', name:'Assassinat', type:'physical', target:'enemy', mpCost:22, bonusDice:[{dice:5,sides:6}], baseAcc:5, critBonus:0.35, icon:'💀', unlockLvl:15, classes:['rogue'], desc:'+220% dégâts, +35% crit.' },
  flurry: { id:'flurry', name:'Déluge de Coups', type:'physical', target:'enemy', mpCost:20, bonusDice:[{dice:1,sides:6}], baseAcc:5, multihit:3, icon:'🌀', unlockLvl:16, classes:['rogue'], desc:'3 attaques enchaînées.' },
  death_mark: { id:'death_mark', name:'Marque Mortelle', type:'debuff', target:'enemy', mpCost:18, effect:{type:'markTarget',duration:3}, icon:'🎯', unlockLvl:17, classes:['rogue'], bonusAction:true, desc:'Cible +30% dégâts.' },
  shadow_clone: { id:'shadow_clone', name:'Clones d\'Ombre', type:'physical', target:'all_enemies', mpCost:28, bonusDice:[{dice:2,sides:6}], baseAcc:5, icon:'👥', unlockLvl:18, classes:['rogue'], desc:'Frappes multiples.' },
  coup_de_grace: { id:'coup_de_grace', name:'Coup de Grâce', type:'physical', target:'enemy', mpCost:24, bonusDice:[{dice:6,sides:6}], baseAcc:0, critBonus:0.4, icon:'☠️', unlockLvl:19, classes:['rogue'], desc:'+300% dégâts, +40% crit.' },
  phantom_assassin: { id:'phantom_assassin', name:'Assassin Fantôme', type:'buff', target:'self', mpCost:40, effect:{type:'avatar',value:0.5,duration:3}, extraBuffs:[{type:'invisible',duration:3}], icon:'👻', unlockLvl:20, classes:['rogue'], bonusAction:true, desc:'+50% atk + invisible (3t).' },
};

// Consolidate ALL skills into one lookup
const ALL_SKILLS = {
  ...WARRIOR_SKILLS,
  ...PALADIN_SKILLS,
  ...ROGUE_SKILLS,
  ...MAGE_SPELLS,
  ...HEALER_SPELLS,
  ...CANTRIPS,
};

// Enemy skills still use the basic skill lookup (subset)
const ENEMY_SKILLS = {
  attack: { id:'attack', name:'Attaque', type:'physical', target:'enemy', mpCost:0, baseDmg:1.0, baseAcc:0, icon:'⚔️' },
  power_strike: { id:'power_strike', name:'Frappe Puissante', type:'physical', target:'enemy', mpCost:6, bonusDice:[{dice:2,sides:6}], baseAcc:-5, icon:'💥' },
  firebolt: { id:'firebolt', name:'Dard de Feu', type:'magic', element:'fire', target:'enemy', mpCost:6, dmg:{dice:2,sides:6}, icon:'🔥' },
  frost_spike: { id:'frost_spike', name:'Pointe de Glace', type:'magic', element:'ice', target:'enemy', mpCost:8, dmg:{dice:2,sides:6}, effect:{type:'slow',chance:0.4,duration:2}, icon:'❄️' },
  lightning: { id:'lightning', name:'Éclair', type:'magic', element:'lightning', target:'enemy', mpCost:12, baseDmg:1.5, baseAcc:10, icon:'⚡' },
  fireball: { id:'fireball', name:'Boule de Feu', type:'magic', element:'fire', target:'all_enemies', mpCost:22, dmg:{dice:4,sides:6}, icon:'☄️' },
  backstab: { id:'backstab', name:'Coup Sournois', type:'physical', target:'enemy', mpCost:8, baseDmg:1.4, baseAcc:5, critBonus:0.2, icon:'🗡️' },
};
// =====================================================================
// === WEAPONS & ARMOR ==================================================
// =====================================================================

// =====================================================================
// === WEAPONS (D&D) ====================================================
// =====================================================================
// Chaque arme a :
// - type : catégorie (détermine quelles classes peuvent l'équiper)
// - hands : 1 ou 2 (arme à deux mains = pas de bouclier possible)
// - dmg : notation D&D {dice:N, sides:X, bonus:Y} → N dés à X faces + Y bonus
// - finesse : true pour dague (utilise DEX au lieu de FOR pour toucher/dégâts)
// - magic : true pour bâtons/staves (utilise INT pour toucher/dégâts)
// - enchant : bonus magique +0/+1/+2/+3 (ajouté au jet de toucher ET aux dégâts)
// - shieldBonus : bonus fixe à la CA pour les boucliers
// - tier : rareté (1-4)

const WEAPONS = {
  // Dagues (1d4, finesse = DEX)
  rusty_dagger: { id:'rusty_dagger',  name:'Dague Rouillée',      type:'dagger',    hands:1, dmg:{dice:1,sides:4}, finesse:true, enchant:0, tier:1, icon:'🗡️'},
  iron_dagger: { id:'iron_dagger',   name:'Dague en Fer',        type:'dagger',    hands:1, dmg:{dice:1,sides:4}, finesse:true, enchant:1, tier:2, icon:'🗡️'},
  shadow_dagger: { id:'shadow_dagger', name:"Dague de l'Ombre",    type:'dagger',    hands:1, dmg:{dice:1,sides:6}, finesse:true, enchant:1, tier:3, icon:'🗡️'},
  venom_fang: { id:'venom_fang',    name:'Croc Venimeux',       type:'dagger',    hands:1, dmg:{dice:1,sides:6}, finesse:true, enchant:2, tier:4, icon:'🗡️'},
  // Épées courtes (1d6, finesse)
  short_blade: { id:'short_blade',    name:'Lame Courte',           type:'shortsword', hands:1, dmg:{dice:1,sides:6}, finesse:true, enchant:0, tier:1, icon:'⚔️'},
  steel_shortsword: { id:'steel_shortsword', name:'Épée Courte en Acier', type:'shortsword', hands:1, dmg:{dice:1,sides:6}, finesse:true, enchant:1, tier:2, icon:'⚔️'},
  gladius: { id:'gladius',        name:'Gladius',               type:'shortsword', hands:1, dmg:{dice:1,sides:8}, finesse:true, enchant:1, tier:3, icon:'⚔️'},
  royal_shortsword: { id:'royal_shortsword', name:'Épée Royale',          type:'shortsword', hands:1, dmg:{dice:1,sides:8}, finesse:true, enchant:2, tier:4, icon:'⚔️'},
  // Épées longues à 2 mains (1d10 → 2d6, FOR)
  long_blade: { id:'long_blade',    name:'Lame Longue',             type:'longsword', hands:2, dmg:{dice:1,sides:10}, enchant:0, tier:1, icon:'🗡️'},
  knight_sword: { id:'knight_sword',  name:'Épée du Chevalier',       type:'longsword', hands:2, dmg:{dice:1,sides:10}, enchant:1, tier:2, icon:'🗡️'},
  claymore: { id:'claymore',      name:'Claymore',                type:'greatsword', hands:2, dmg:{dice:2,sides:6}, enchant:1, tier:3, icon:'🗡️'},
  dragonslayer: { id:'dragonslayer',  name:'Pourfendeuse de Dragons', type:'greatsword', hands:2, dmg:{dice:2,sides:6}, enchant:3, tier:4, icon:'🗡️'},
  // Bâtons magiques (1d6-1d8, magic=INT)
  wood_staff: { id:'wood_staff',    name:'Bâton en Bois',           type:'staff', hands:2, dmg:{dice:1,sides:6}, magic:true, enchant:0, element:'neutral',  tier:1, icon:'🪄'},
  fire_staff: { id:'fire_staff',    name:'Bâton de Flammes',        type:'staff', hands:2, dmg:{dice:1,sides:6}, magic:true, enchant:1, element:'fire',     tier:2, icon:'🔥'},
  ice_staff: { id:'ice_staff',     name:'Bâton de Givre',          type:'staff', hands:2, dmg:{dice:1,sides:6}, magic:true, enchant:1, element:'ice',      tier:2, icon:'❄️'},
  storm_staff: { id:'storm_staff',   name:"Bâton d'Orage",           type:'staff', hands:2, dmg:{dice:1,sides:6}, magic:true, enchant:1, element:'lightning',tier:2, icon:'⚡'},
  archmage_staff: { id:'archmage_staff',name:"Bâton de l'Archimage",    type:'staff', hands:2, dmg:{dice:1,sides:8}, magic:true, enchant:2, element:'neutral',  tier:3, icon:'🪄'},
  elder_staff: { id:'elder_staff',   name:'Bâton Ancien',            type:'staff', hands:2, dmg:{dice:1,sides:8}, magic:true, enchant:3, element:'neutral',  tier:4, icon:'🪄'},
  // Boucliers (bonus CA)
  wood_shield: { id:'wood_shield',   name:'Bouclier en Bois',        type:'shield', hands:1, shieldBonus:2, tier:1, icon:'🛡️'},
  iron_shield: { id:'iron_shield',   name:'Bouclier en Fer',         type:'shield', hands:1, shieldBonus:2, enchant:1, tier:2, icon:'🛡️'},
  tower_shield: { id:'tower_shield',  name:'Pavois',                  type:'shield', hands:1, shieldBonus:3, enchant:1, tier:3, icon:'🛡️'},
  aegis: { id:'aegis',         name:'Égide',                   type:'shield', hands:1, shieldBonus:3, enchant:2, tier:4, icon:'🛡️'},

  // ============== ARMES ÉLÉMENTAIRES ==============
  // Pour chaque arme physique : 3 variantes (feu / glace / poison).
  // Les dégâts élémentaires sont des dés bonus modestes (1d4 typiquement).
  // L'élément déclenche le proc correspondant : feu→brûlure, glace→stack givre, poison→empoisonné.

  // Dagues élémentaires (tier 2)
  flame_dagger:    {id:'flame_dagger',    name:'Dague Ardente',   type:'dagger', hands:1, dmg:{dice:1,sides:4}, finesse:true, enchant:1, element:'fire',     bonusDice:[{dice:1,sides:4}], tier:2, icon:'🔥'},
  frost_dagger:    {id:'frost_dagger',    name:'Dague Glaciale',  type:'dagger', hands:1, dmg:{dice:1,sides:4}, finesse:true, enchant:1, element:'ice',      bonusDice:[{dice:1,sides:4}], tier:2, icon:'❄️'},
  venom_dagger:    {id:'venom_dagger',    name:'Dague Venimeuse', type:'dagger', hands:1, dmg:{dice:1,sides:4}, finesse:true, enchant:1, element:'poison',   bonusDice:[{dice:1,sides:4}], tier:2, icon:'🐍'},

  // Épées courtes élémentaires (tier 3)
  flame_shortsword:{id:'flame_shortsword',name:'Lame de Feu',     type:'shortsword', hands:1, dmg:{dice:1,sides:6}, finesse:true, enchant:1, element:'fire',     bonusDice:[{dice:1,sides:6}], tier:3, icon:'🔥'},
  frost_shortsword:{id:'frost_shortsword',name:'Lame Glaciale',   type:'shortsword', hands:1, dmg:{dice:1,sides:6}, finesse:true, enchant:1, element:'ice',      bonusDice:[{dice:1,sides:6}], tier:3, icon:'❄️'},
  venom_shortsword:{id:'venom_shortsword',name:'Lame Venimeuse',  type:'shortsword', hands:1, dmg:{dice:1,sides:6}, finesse:true, enchant:1, element:'poison',   bonusDice:[{dice:1,sides:6}], tier:3, icon:'🐍'},

  // Épées longues élémentaires (tier 3, 2 mains)
  flame_longsword: {id:'flame_longsword', name:'Lame Embrasée',   type:'longsword', hands:2, dmg:{dice:1,sides:10}, enchant:1, element:'fire',     bonusDice:[{dice:1,sides:6}], tier:3, icon:'🔥'},
  frost_longsword: {id:'frost_longsword', name:'Lame de Givre',   type:'longsword', hands:2, dmg:{dice:1,sides:10}, enchant:1, element:'ice',      bonusDice:[{dice:1,sides:6}], tier:3, icon:'❄️'},
  venom_longsword: {id:'venom_longsword', name:'Lame Empoisonnée',type:'longsword', hands:2, dmg:{dice:1,sides:10}, enchant:1, element:'poison',   bonusDice:[{dice:1,sides:6}], tier:3, icon:'🐍'},

  // Claymores élémentaires (tier 4, 2 mains)
  flame_greatsword:{id:'flame_greatsword',name:'Pourfendeuse de Cendres', type:'greatsword', hands:2, dmg:{dice:2,sides:6}, enchant:2, element:'fire',     bonusDice:[{dice:1,sides:8}], tier:4, icon:'🔥'},
  frost_greatsword:{id:'frost_greatsword',name:'Tranche-Givre',           type:'greatsword', hands:2, dmg:{dice:2,sides:6}, enchant:2, element:'ice',      bonusDice:[{dice:1,sides:8}], tier:4, icon:'❄️'},
  venom_greatsword:{id:'venom_greatsword',name:'Faux du Serpent',         type:'greatsword', hands:2, dmg:{dice:2,sides:6}, enchant:2, element:'poison',   bonusDice:[{dice:1,sides:8}], tier:4, icon:'🐍'},
};

// =====================================================================
// === ARMOR (D&D) ======================================================
// =====================================================================
// Armures de torse : définissent la catégorie et la CA de base.
//   armorType: 'light' (CA = 11 + DEX), 'medium' (CA = 14 + min(DEX,2)), 'heavy' (CA = 17 + enchant)
//   base : CA de base (avant DEX), remplaçant la formule ci-dessus pour des pièces magiques.
// Autres slots (casque/gants/bottes/pantalon) : +ac_bonus simple.
// Certaines pièces accordent des résistances élémentaires ou un petit bonus à une stat.

const ARMOR = {
  // Casques (+1 CA, peut ajouter stat ou résistance aux hauts tiers)
  leather_cap: { id:'leather_cap',     name:'Coiffe en Cuir',        slot:'helm', acBonus:1, tier:1, icon:'🎩'},
  iron_helm: { id:'iron_helm',       name:'Heaume en Fer',         slot:'helm', acBonus:1, tier:2, icon:'⛑️'},
  knight_helm: { id:'knight_helm',     name:'Heaume du Chevalier',   slot:'helm', acBonus:2, tier:3, icon:'⛑️'},
  dragon_crown: { id:'dragon_crown',    name:'Couronne du Dragon',    slot:'helm', acBonus:2, resist:{fire:0.25}, tier:4, icon:'👑'},
  mage_hood: { id:'mage_hood',       name:'Capuche du Mage',       slot:'helm', acBonus:1, statBonus:{int:1}, tier:2, icon:'🎩'},
  archmage_crown: { id:'archmage_crown',  name:'Diadème Arcanique',     slot:'helm', acBonus:2, statBonus:{int:1}, resist:{ice:0.15,lightning:0.15}, tier:4, icon:'👑'},

  // Armures de torse : définissent la catégorie (armorType)
  leather_armor: { id:'leather_armor',   name:'Armure en Cuir',        slot:'armor', armorType:'light',  tier:1, icon:'🎽'},
  chainmail: { id:'chainmail',       name:'Cotte de Mailles',      slot:'armor', armorType:'medium', tier:2, icon:'🎽'},
  plate_armor: { id:'plate_armor',     name:'Armure de Plates',      slot:'armor', armorType:'heavy',  tier:3, icon:'🎽'},
  dragon_plate: { id:'dragon_plate',    name:'Armure de Draconide',   slot:'armor', armorType:'heavy',  enchant:2, resist:{fire:0.25}, tier:4, icon:'🎽'},
  mage_robe: { id:'mage_robe',       name:'Robe de Mage',          slot:'armor', armorType:'light',  statBonus:{int:1}, tier:2, icon:'👘'},
  archmage_robe: { id:'archmage_robe',   name:"Robe de l'Archimage",   slot:'armor', armorType:'light',  enchant:2, statBonus:{int:2}, resist:{ice:0.2,fire:0.2,lightning:0.2}, tier:4, icon:'👘'},
  shadow_garb: { id:'shadow_garb',     name:"Habit d'Ombre",         slot:'armor', armorType:'light',  enchant:1, statBonus:{dex:1}, tier:3, icon:'🥋'},

  // Gants (+1 CA, parfois stat)
  cloth_gloves: { id:'cloth_gloves',    name:'Gants en Tissu',        slot:'gloves', acBonus:0, tier:1, icon:'🧤'},
  leather_gloves: { id:'leather_gloves',  name:'Gants en Cuir',         slot:'gloves', acBonus:1, tier:2, icon:'🧤'},
  iron_gauntlets: { id:'iron_gauntlets',  name:'Gantelets en Fer',      slot:'gloves', acBonus:1, statBonus:{str:1}, tier:3, icon:'🧤'},
  dragon_gauntlets: { id:'dragon_gauntlets',name:'Gantelets Draconiques', slot:'gloves', acBonus:2, statBonus:{str:1}, tier:4, icon:'🧤'},
  arcane_gloves: { id:'arcane_gloves',   name:'Gants Arcaniques',      slot:'gloves', acBonus:1, statBonus:{int:1}, tier:3, icon:'🧤'},
  thief_gloves: { id:'thief_gloves',    name:'Gants du Rôdeur',       slot:'gloves', acBonus:1, statBonus:{dex:1}, tier:3, icon:'🧤'},

  // Bottes (+0 à +1 CA, initiative pour les véloces)
  worn_boots: { id:'worn_boots',      name:'Bottes Usées',          slot:'boots', acBonus:0, tier:1, icon:'👢'},
  leather_boots: { id:'leather_boots',   name:'Bottes en Cuir',        slot:'boots', acBonus:1, tier:2, icon:'👢'},
  iron_boots: { id:'iron_boots',      name:'Bottes en Fer',         slot:'boots', acBonus:1, tier:3, icon:'👢'},
  swift_boots: { id:'swift_boots',     name:'Bottes Véloces',        slot:'boots', acBonus:1, statBonus:{dex:1}, tier:3, icon:'👢'},
  dragon_boots: { id:'dragon_boots',    name:'Bottes Draconiques',    slot:'boots', acBonus:2, resist:{fire:0.15}, tier:4, icon:'👢'},

  // Pantalons (+1 CA)
  cloth_pants: { id:'cloth_pants',     name:'Pantalon en Toile',     slot:'pants', acBonus:0, tier:1, icon:'👖'},
  leather_pants: { id:'leather_pants',   name:'Pantalon en Cuir',      slot:'pants', acBonus:1, tier:2, icon:'👖'},
  chain_leggings: { id:'chain_leggings',  name:'Jambières de Mailles',  slot:'pants', acBonus:1, tier:3, icon:'👖'},
  plate_leggings: { id:'plate_leggings',  name:'Jambières de Plates',   slot:'pants', acBonus:2, tier:4, icon:'👖'},
  mage_pants: { id:'mage_pants',      name:'Pantalon Enchanté',     slot:'pants', acBonus:1, statBonus:{int:1}, tier:3, icon:'👖'},
  dragon_leggings: { id:'dragon_leggings', name:'Jambières Draconiques', slot:'pants', acBonus:2, resist:{fire:0.15}, tier:4, icon:'👖'},
};

// =====================================================================
// === ENEMIES (D&D) ====================================================
// =====================================================================
// Chaque ennemi a :
// - hp : PV fixes (pas de stat CON, déjà calculé pour la rencontre)
// - ac : classe d'armure (D&D) — seuil à battre avec le jet d20 + toHit
// - toHit : bonus total au jet de toucher (équivalent D&D "+X to hit")
// - dmg : dés de dégâts sur attaque simple {dice, sides, bonus}
// - spellDC : difficulté pour résister à ses sorts (si magique)
// - resist : résistances élémentaires
// Monté en progression : l'ennemi de fin de jeu a CA 18-20 et bonus de +10 to hit.

const ENEMIES = {
  goblin: { id:'goblin',         name:'Gobelin',              icon:'👺', hp:7,   ac:12, toHit:3, dmg:{dice:1,sides:6,bonus:1}, skills:['attack'], xp:15},
  goblin_archer: { id:'goblin_archer',  name:'Gobelin Archer',       icon:'🏹', hp:9,   ac:13, toHit:4, dmg:{dice:1,sides:6,bonus:2}, skills:['attack'], xp:18},
  wolf: { id:'wolf',           name:'Loup',                 icon:'🐺', hp:11,  ac:13, toHit:4, dmg:{dice:2,sides:4,bonus:2}, skills:['attack'], xp:22},
  bandit: { id:'bandit',         name:'Bandit',               icon:'🥷', hp:16,  ac:13, toHit:4, dmg:{dice:1,sides:8,bonus:2}, skills:['attack'], xp:28},
  skeleton: { id:'skeleton',       name:'Squelette',            icon:'💀', hp:18,  ac:14, toHit:4, dmg:{dice:1,sides:8,bonus:2}, skills:['attack'], xp:25},
  orc: { id:'orc',            name:'Orc',                  icon:'👹', hp:28,  ac:14, toHit:5, dmg:{dice:1,sides:12,bonus:3},skills:['attack','power_strike'], xp:40},
  dark_mage: { id:'dark_mage',      name:'Mage Noir',            icon:'🧙', hp:22,  ac:12, toHit:5, dmg:{dice:1,sides:6,bonus:1}, skills:['attack','firebolt'], xp:45, spellDC:13},
  ice_wraith: { id:'ice_wraith',     name:'Spectre de Glace',     icon:'👻', hp:32,  ac:14, toHit:5, dmg:{dice:1,sides:6,bonus:2}, skills:['attack','frost_spike'], xp:55, spellDC:14},
  troll: { id:'troll',          name:'Troll',                icon:'🧌', hp:54,  ac:15, toHit:7, dmg:{dice:2,sides:8,bonus:4}, skills:['attack','power_strike'], xp:70},
  knight: { id:'knight',         name:'Chevalier Noir',       icon:'🏴', hp:45,  ac:18, toHit:6, dmg:{dice:1,sides:10,bonus:4},skills:['attack','power_strike'], xp:80},
  fire_elemental: { id:'fire_elemental', name:'Élémentaire de Feu',   icon:'🔥', hp:42,  ac:13, toHit:6, dmg:{dice:2,sides:6,bonus:3}, skills:['firebolt','fireball'], xp:90, resist:{fire:1.0,ice:-0.3}, spellDC:15},
  vampire: { id:'vampire',        name:'Vampire',              icon:'🧛', hp:65,  ac:16, toHit:8, dmg:{dice:1,sides:10,bonus:5},skills:['attack','power_strike','backstab'], xp:110},
  demon: { id:'demon',          name:'Démon',                icon:'👿', hp:80,  ac:17, toHit:8, dmg:{dice:2,sides:8,bonus:5}, skills:['attack','firebolt','power_strike'], xp:130, spellDC:15},
  lich: { id:'lich',           name:'Liche',                icon:'☠️', hp:75,  ac:16, toHit:7, dmg:{dice:1,sides:8,bonus:4}, skills:['firebolt','frost_spike','lightning'], xp:160, spellDC:17},
  dragon_young: { id:'dragon_young',   name:'Jeune Dragon',         icon:'🐲', hp:110, ac:17, toHit:9, dmg:{dice:2,sides:10,bonus:5},skills:['attack','firebolt','fireball'], xp:220, resist:{fire:0.5}, spellDC:16},
  ancient_dragon: { id:'ancient_dragon', name:'Dragon Ancien',        icon:'🐉', hp:180, ac:19, toHit:11,dmg:{dice:3,sides:10,bonus:6},skills:['attack','fireball','power_strike'], xp:400, resist:{fire:0.7,ice:-0.2}, spellDC:18},
  dark_lord: { id:'dark_lord',      name:'Seigneur des Ténèbres',icon:'😈', hp:260, ac:20, toHit:12,dmg:{dice:3,sides:10,bonus:8},skills:['attack','fireball','lightning','power_strike'], xp:600, spellDC:19},
};

const BATTLES = [
  {id:1,name:'Embuscade des Gobelins',recLvl:1,enemies:['goblin','goblin'],rewards:{gold:20,items:['rusty_dagger','leather_cap']}},
  {id:2,name:'Chasse aux Loups',recLvl:2,enemies:['wolf','goblin','goblin'],rewards:{gold:35,items:['leather_armor','cloth_gloves']}},
  {id:3,name:'Archers Gobelins',recLvl:3,enemies:['goblin_archer','goblin_archer','wolf'],rewards:{gold:50,items:['short_blade','worn_boots']}},
  {id:4,name:'Route du Bandit',recLvl:4,enemies:['bandit','bandit','goblin'],rewards:{gold:70,items:['iron_dagger','leather_pants']}},
  {id:5,name:'Crypte des Os',recLvl:5,enemies:['skeleton','skeleton','skeleton'],rewards:{gold:90,items:['iron_helm','wood_shield']}},
  {id:6,name:'Raid Orc',recLvl:6,enemies:['orc','goblin','goblin'],rewards:{gold:120,items:['steel_shortsword','chainmail']}},
  {id:7,name:'Sorcellerie Noire',recLvl:7,enemies:['dark_mage','skeleton','skeleton'],rewards:{gold:150,items:['fire_staff','mage_hood']}},
  {id:8,name:'Seigneur Orc',recLvl:8,enemies:['orc','orc','bandit'],rewards:{gold:190,items:['long_blade','iron_gauntlets']}},
  {id:9,name:'Brouillard Glacial',recLvl:9,enemies:['ice_wraith','ice_wraith','dark_mage'],rewards:{gold:230,items:['ice_staff','leather_boots']}},
  {id:10,name:'Le Grand Troll',recLvl:10,enemies:['troll','orc'],rewards:{gold:280,items:['iron_shield','chain_leggings']}},
  {id:11,name:'Chevalier Déchu',recLvl:11,enemies:['knight','skeleton','skeleton'],rewards:{gold:340,items:['knight_sword','knight_helm']}},
  {id:12,name:'Fournaise',recLvl:12,enemies:['fire_elemental','fire_elemental'],rewards:{gold:400,items:['storm_staff','mage_robe']}},
  {id:13,name:'Duo Mortel',recLvl:13,enemies:['troll','knight','dark_mage'],rewards:{gold:470,items:['gladius','iron_boots']}},
  {id:14,name:'Bal des Vampires',recLvl:14,enemies:['vampire','vampire'],rewards:{gold:550,items:['shadow_dagger','shadow_garb']}},
  {id:15,name:'Invasion Démoniaque',recLvl:15,enemies:['demon','fire_elemental','dark_mage'],rewards:{gold:640,items:['plate_armor','thief_gloves']}},
  {id:16,name:'Tour de la Liche',recLvl:16,enemies:['lich','skeleton','skeleton','ice_wraith'],rewards:{gold:740,items:['claymore','plate_leggings']}},
  {id:17,name:'Couvée du Dragon',recLvl:17,enemies:['dragon_young','fire_elemental'],rewards:{gold:850,items:['archmage_staff','arcane_gloves']}},
  {id:18,name:'Panthéon du Mal',recLvl:18,enemies:['demon','vampire','lich'],rewards:{gold:980,items:['royal_shortsword','swift_boots']}},
  {id:19,name:'Dragon Ancien',recLvl:19,enemies:['ancient_dragon','dragon_young'],rewards:{gold:1200,items:['dragonslayer','dragon_plate','dragon_crown']}},
  {id:20,name:'Seigneur des Ténèbres',recLvl:20,enemies:['dark_lord','demon','lich'],rewards:{gold:2000,items:['tower_shield','aegis','elder_staff','archmage_robe','dragon_leggings','venom_fang']}},
];

const XP_TABLE = Array.from({length:20},(_,i)=>Math.floor(50*Math.pow(i+1,1.6)));

// =====================================================================
// === HELPERS ==========================================================
// =====================================================================

// Tier unlock for magic classes: T1=1, T2=4, T3=7, T4=10, T5=13, T6=16
const TIER_UNLOCK_LEVELS = { 1:1, 2:4, 3:7, 4:10, 5:13, 6:16 };
const tierUnlocked = (level) => {
  for (let t = 6; t >= 1; t--) if (level >= TIER_UNLOCK_LEVELS[t]) return t;
  return 0;
};
const getTierUnlockedAtLevel = (lvl) => {
  // Returns the tier that gets unlocked exactly at this level (or null)
  for (const t of [1,2,3,4,5,6]) if (TIER_UNLOCK_LEVELS[t] === lvl) return t;
  return null;
};

// Max sorts qu'un mage/healer peut mémoriser (tous tiers confondus)
// Niveau 1 = 5, +1 par niveau, plafonné à 12.
const getMaxSpells = (level) => Math.min(12, 5 + (level - 1));

// ============================================================
// LOOT & SHOP HELPERS
// ============================================================

// Pools d'items par tier (tous les ids des WEAPONS + ARMOR groupés par tier).
// Calculé à la demande, cache sur le module.
let _itemPoolsByTier = null;
function getItemPoolsByTier() {
  if (_itemPoolsByTier) return _itemPoolsByTier;
  const pools = {1:[], 2:[], 3:[], 4:[]};
  for (const id of Object.keys(WEAPONS)) { const t = WEAPONS[id].tier; if (pools[t]) pools[t].push(id); }
  for (const id of Object.keys(ARMOR)) { const t = ARMOR[id].tier; if (pools[t]) pools[t].push(id); }
  _itemPoolsByTier = pools;
  return pools;
}

// Distribution de probabilité des tiers selon le niveau de progression (0-20).
// Plus le joueur progresse, plus les loots de haut tier deviennent probables.
function tierWeights(progressionLvl) {
  const p = Math.max(0, Math.min(20, progressionLvl));
  if (p <= 3)  return {1:0.82, 2:0.16, 3:0.02, 4:0};
  if (p <= 6)  return {1:0.55, 2:0.35, 3:0.09, 4:0.01};
  if (p <= 9)  return {1:0.25, 2:0.50, 3:0.22, 4:0.03};
  if (p <= 12) return {1:0.10, 2:0.40, 3:0.40, 4:0.10};
  if (p <= 15) return {1:0.03, 2:0.25, 3:0.48, 4:0.24};
  if (p <= 18) return {1:0.01, 2:0.12, 3:0.45, 4:0.42};
  return        {1:0,    2:0.05, 3:0.35, 4:0.60};
}

// Tirer un tier au hasard selon la distribution
function rollItemTier(progressionLvl) {
  const w = tierWeights(progressionLvl);
  const r = Math.random();
  let cum = 0;
  for (const t of [1,2,3,4]) { cum += w[t]; if (r < cum) return t; }
  return 2;
}

// Tirer un item aléatoire au tier donné
function rollItemAtTier(tier) {
  const pool = getItemPoolsByTier()[tier] || [];
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

// Générer le loot d'une bataille : N items selon la progression du joueur.
// progressionLvl = niveau recommandé de la bataille (battle.recLvl).
// count : nombre d'objets (par défaut 2-3).
function generateBattleLoot(progressionLvl, count = null) {
  const n = count != null ? count : (2 + Math.floor(Math.random() * 2));
  const items = [];
  for (let i = 0; i < n; i++) {
    const tier = rollItemTier(progressionLvl);
    const id = rollItemAtTier(tier);
    if (id) items.push(id);
  }
  return items;
}

// Prix d'un objet en or selon son tier (boutique).
function itemPrice(item) {
  const base = { 1: 30, 2: 90, 3: 240, 4: 600 }[item.tier] || 50;
  // Petite variation +/-15%
  return Math.round(base * (0.9 + Math.random() * 0.3));
}

// Générer le stock de la boutique : ~6-8 items à des tiers variés selon progression.
function generateShopStock(progressionLvl) {
  const count = 6 + Math.floor(Math.random() * 3); // 6 à 8
  const stock = [];
  const seenIds = new Set();
  let tries = 0;
  while (stock.length < count && tries < count * 4) {
    tries++;
    const tier = rollItemTier(progressionLvl);
    const id = rollItemAtTier(tier);
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    const item = WEAPONS[id] || ARMOR[id];
    if (!item) continue;
    stock.push({ id, price: itemPrice(item) });
  }
  return stock;
}

// Get all spells of a given tier for a class
function getSpellsForClass(cls) {
  if (cls === 'mage') return Object.values(MAGE_SPELLS);
  if (cls === 'healer') return Object.values(HEALER_SPELLS);
  return [];
}
function getCantripsForClass(cls) {
  return Object.values(CANTRIPS).filter(c => c.classes.includes(cls));
}

// Get physical class skills unlocked up to level
function getPhysicalSkills(cls, level) {
  const set = cls === 'warrior' ? WARRIOR_SKILLS : cls === 'paladin' ? PALADIN_SKILLS : cls === 'rogue' ? ROGUE_SKILLS : {};
  return Object.values(set).filter(s => (s.unlockLvl || 1) <= level);
}

// For magic characters: return usable skills (cantrips always + knownSpells)
function getMagicSkills(char) {
  const cantrips = getCantripsForClass(char.class);
  const known = (char.knownSpells || []).map(id => {
    const pool = char.class === 'mage' ? MAGE_SPELLS : HEALER_SPELLS;
    return pool[id];
  }).filter(Boolean);
  return [...cantrips, ...known];
}

function getSkillsForChar(char) {
  if (!char) return [];
  // Enemies have no `class` — resolve their skill ids via ENEMY_SKILLS.
  if (char.side === 'enemy' || !char.class) {
    return (char.skills || []).map(id => ENEMY_SKILLS[id]).filter(Boolean);
  }
  const cls = CLASSES[char.class];
  if (!cls) return [];
  if (cls.magic) return getMagicSkills(char);
  return getPhysicalSkills(char.class, char.level || 1);
}

// rollD20 est défini plus haut dans les helpers D&D.

// Helpers de buffs (lus depuis unit.buffs[])
function getBuffValue(unit, type) {
  if (!unit?.buffs) return 0;
  let total = 0;
  for (const b of unit.buffs) if (b.type === type) total += (b.value || 0);
  return total;
}
function hasBuff(unit, type) {
  return unit?.buffs?.some(b => b.type === type) || false;
}

// Roule N dés à X faces avec un bonus, renvoie {total, rolls}.
function rollDice({ dice, sides, bonus = 0 }) {
  const rolls = [];
  for (let i = 0; i < dice; i++) rolls.push(rollDie(sides));
  const total = rolls.reduce((a, b) => a + b, 0) + bonus;
  return { total, rolls, bonus, dice, sides };
}

// Calcule la stat pertinente pour un skill/arme :
// - skill.uses = 'str'|'dex'|'int' (explicite) OU déduit de l'arme (finesse=DEX, magic=INT, sinon FOR)
// - si pas d'arme (attaque mains nues), FOR par défaut.
function getAttackStatKey(attacker, skill) {
  if (skill?.uses) return skill.uses;
  if (skill?.type === 'magic') return 'int';
  if (skill?.type === 'heal') return 'int';
  const w1 = attacker.stats?.weapon1;
  if (w1?.magic) return 'int';
  if (w1?.finesse) return 'dex';
  return 'str'; // corps à corps normal
}

function computeHitRoll({ attacker, target, skill, advantage = false, disadvantage = false }) {
  if (skill.autoHit) return { hit:true, crit:false, roll:20, needed:0, totalToHit:0, mod:0, auto:true };

  // Bonus au jet de toucher selon attaquant (héros ou ennemi)
  let totalToHit;
  let statBonus = 0;
  if (attacker.side === 'enemy') {
    totalToHit = (attacker.enemyToHit || 3) + (skill.toHitBonus || 0);
  } else {
    const statKey = getAttackStatKey(attacker, skill);
    statBonus = attacker.statMods ? (attacker.statMods[statKey] || 0) : 0;
    const profBonus = 2;
    const weaponEnchant = (attacker.stats?.weapon1?.enchant) || 0;
    totalToHit = statBonus + profBonus + weaponEnchant + (skill.toHitBonus || 0);
  }

  // Seuil à battre : la CA de la cible + bonus éventuels (defBuff/acBuff entiers, defDebuff = -CA)
  const targetAC = (target.ac || 10)
    + getBuffValue(target, 'acBuff')
    + getBuffValue(target, 'defBuff')
    + getBuffValue(target, 'evasionBuff')
    - getBuffValue(target, 'acDebuff')
    - getBuffValue(target, 'defDebuff');

  // Avantage / désavantage (D&D) — déduits des buffs en plus du paramètre passé.
  // ADVANTAGE pour l'attaquant si :
  //   - bless (accBuff) actif sur lui
  //   - guidance (accBuff) actif
  //   - il est invisible (frappe par surprise)
  //   - cible est marquée (markTarget)
  //   - cible est étourdie (stun = sans défense)
  // DISADVANTAGE pour l'attaquant si :
  //   - bane / accDebuff actif sur lui
  //   - il est ralenti (slow réduit aussi la précision)
  //   - cible est invisible (frappe à l'aveugle)
  let adv = advantage;
  let dis = disadvantage;
  if (hasBuff(attacker, 'accBuff')) adv = true;
  if (hasBuff(attacker, 'invisible')) adv = true;
  if (hasBuff(target, 'markTarget')) adv = true;
  if (hasBuff(target, 'stun')) adv = true;
  if (hasBuff(attacker, 'accDebuff')) dis = true;
  if (hasBuff(attacker, 'slow')) dis = true;
  if (hasBuff(target, 'invisible')) dis = true;
  // Adv + Dis s'annulent (D&D)
  if (adv && dis) { adv = false; dis = false; }

  // Jet d20
  let r1 = rollD20(), r2 = rollD20();
  let roll;
  if (adv) roll = Math.max(r1, r2);
  else if (dis) roll = Math.min(r1, r2);
  else roll = r1;

  // Naturel 1 = échec critique, naturel 20 = coup critique
  if (roll === 1) return { hit:false, crit:false, roll, needed:targetAC, totalToHit, mod:statBonus, rolls:[r1,r2], natFail:true, adv, dis };
  if (roll === 20) return { hit:true, crit:true, roll, needed:targetAC, totalToHit, mod:statBonus, rolls:[r1,r2], natCrit:true, adv, dis };

  const hit = (roll + totalToHit) >= targetAC;
  return { hit, crit:false, roll, needed:targetAC, totalToHit, mod:statBonus, rolls:[r1,r2], adv, dis };
}

function computeCharStats(char) {
  const cls = CLASSES[char.class];
  if (!cls) return null;
  const lvl = char.level || 1;

  // Stats de base (après point-buy) + bonus d'équipement
  // Fallback migration : si char n'a pas de stats D&D, on applique les suggestedStats de la classe.
  const baseStats = char.stats && char.stats.str != null
    ? char.stats
    : { ...cls.suggestedStats };
  const finalStats = { ...baseStats };
  let acBonus = 0; // somme des acBonus de toutes les pièces
  let armorPiece = null; // la pièce de torse qui définit le type
  let shieldBonus = 0;
  const resist = { fire:0, ice:0, lightning:0, holy:0 };

  // Scanner toutes les pièces d'armure
  for (const slot of ['helm','armor','gloves','boots','pants']) {
    const id = char.equipment?.[slot];
    const piece = id ? ARMOR[id] : null;
    if (!piece) continue;
    if (piece.slot === 'armor') armorPiece = piece; // torse : détermine le type
    if (piece.acBonus) acBonus += piece.acBonus;
    if (piece.statBonus) for (const k of Object.keys(piece.statBonus)) finalStats[k] = (finalStats[k] || 0) + piece.statBonus[k];
    if (piece.resist) for (const e of Object.keys(piece.resist)) resist[e] = (resist[e] || 0) + piece.resist[e];
  }

  // Armes : weapon1 actif, weapon2 éventuel bouclier
  const w1 = char.equipment?.weapon1 ? WEAPONS[char.equipment.weapon1] : null;
  const w2 = char.equipment?.weapon2 ? WEAPONS[char.equipment.weapon2] : null;
  if (w1?.statBonus) for (const k of Object.keys(w1.statBonus)) finalStats[k] = (finalStats[k] || 0) + w1.statBonus[k];
  if (w2?.type === 'shield') shieldBonus = w2.shieldBonus || 0;
  else if (w1?.type === 'shield') shieldBonus = w1.shieldBonus || 0;
  // Enchant sur bouclier ajoute à la CA
  if (w2?.type === 'shield' && w2.enchant) shieldBonus += w2.enchant;
  if (w1?.type === 'shield' && w1.enchant) shieldBonus += w1.enchant;

  // Stats plafonnées à 20 (D&D cap)
  for (const k of STAT_KEYS) finalStats[k] = Math.min(20, Math.max(1, finalStats[k] || 10));

  const mods = { str:statMod(finalStats.str), dex:statMod(finalStats.dex), con:statMod(finalStats.con), int:statMod(finalStats.int) };

  // Calcul de la CA :
  // - pas d'armure de torse : 10 + DEX_mod
  // - légère : 11 + DEX_mod + enchant
  // - moyenne : 14 + min(DEX, 2) + enchant
  // - lourde : 17 + enchant (pas de DEX)
  let ac = 10 + mods.dex;
  if (armorPiece) {
    const enchant = armorPiece.enchant || 0;
    if (armorPiece.armorType === 'light')  ac = 11 + mods.dex + enchant;
    else if (armorPiece.armorType === 'medium') ac = 14 + Math.min(mods.dex, 2) + enchant;
    else if (armorPiece.armorType === 'heavy')  ac = 17 + enchant;
  }
  ac += acBonus + shieldBonus;

  // HP maximum : dépend de la classe et du niveau (déterministe, pas de roll ici : on utilise la moyenne D&D arrondie sup)
  // HP niv 1 = hitDie + CON_mod
  // À chaque niveau suivant : +(hitDie/2 + 1) + CON_mod (moyenne D&D)
  const avgPerLevel = Math.floor(cls.hitDie / 2) + 1;
  let maxHp = cls.hitDie + mods.con;
  for (let i = 2; i <= lvl; i++) maxHp += avgPerLevel + mods.con;
  maxHp = Math.max(1, maxHp);

  // MP maximum : baseMp + mpPerLevel × (lvl-1) + INT_mod × lvl (pour les magiques, on scale plus)
  let maxMp = cls.baseMp + cls.mpPerLevel * (lvl - 1);
  if (cls.magic) maxMp += mods.int * lvl * 2;
  else maxMp += Math.max(0, mods.int) * lvl;
  maxMp = Math.max(0, maxMp);

  // Vitesse (pour l'ordre de tour) = 10 + DEX_mod
  const spd = 10 + mods.dex;

  return {
    // Stats brutes + modificateurs
    str: finalStats.str, dex: finalStats.dex, con: finalStats.con, int: finalStats.int,
    mods,
    // Combat
    ac, maxHp, maxMp, spd,
    // Équipement
    weapon1: w1, weapon2: w2, armorPiece,
    // Résistances
    resist,
  };
}

// Calcule les dégâts d'un skill, avec jets de dés explicites.
// Retourne { total, rolls, bonus, notes } — utilisable pour l'affichage.
function computeDamage({ attacker, target, skill, crit }) {
  const mods = attacker.statMods || { str:0, dex:0, con:0, int:0 };
  const w1 = attacker.stats?.weapon1;
  const isEnemy = attacker.side === 'enemy';

  // Détermine les dés à lancer et le bonus de stat.
  let dice = 0, sides = 0, bonus = 0;
  let statBonus = 0;

  if (isEnemy) {
    // Ennemis : on utilise leurs dés de dégâts de base (enemyDmg), multipliés par skill.baseDmg si présent
    const edmg = attacker.enemyDmg || { dice:1, sides:6, bonus:0 };
    dice = edmg.dice; sides = edmg.sides; bonus = edmg.bonus || 0;
    // Si le skill est un sort (magic), on pourrait avoir des dés différents, mais on reste simple.
  } else if (skill.type === 'physical') {
    if (skill.dmg) { dice = skill.dmg.dice; sides = skill.dmg.sides; bonus = skill.dmg.bonus || 0; }
    else if (w1?.dmg) { dice = w1.dmg.dice; sides = w1.dmg.sides; bonus = w1.enchant || 0; }
    else { dice = 1; sides = 4; bonus = 0; } // mains nues
    const statKey = getAttackStatKey(attacker, skill);
    statBonus = mods[statKey] || 0;
  } else if (skill.type === 'magic') {
    // Sort : dés du sort, +INT_mod
    if (skill.dmg) { dice = skill.dmg.dice; sides = skill.dmg.sides; bonus = skill.dmg.bonus || 0; }
    else { dice = 1; sides = 6; bonus = 0; }
    statBonus = mods.int;
    // Bonus d'arme magique (bâton) s'ajoute
    if (w1?.magic && w1.enchant) bonus += w1.enchant;
  } else {
    return { total: 0, rolls: [], bonus: 0, notes: 'Pas de dégâts' };
  }

  // Multiplicateur skill.baseDmg (rétrocompat anciens skills : 1.5× = +50% dés)
  const mult = skill.baseDmg || 1;
  const effDice = Math.max(1, Math.round(dice * mult));

  // Dés de base
  const r = rollDice({ dice: crit ? effDice * 2 : effDice, sides, bonus: bonus + statBonus });
  let total = r.total;
  const allRolls = [...r.rolls];

  // Dés bonus (D&D : ex sneak attack 2d6, smite 2d8, etc.) — ajoutés aux dés de l'arme.
  // Doublés au crit comme tout dé de dégâts.
  if (skill.bonusDice && skill.bonusDice.length) {
    for (const bd of skill.bonusDice) {
      const n = crit ? bd.dice * 2 : bd.dice;
      const br = rollDice({ dice: n, sides: bd.sides, bonus: bd.bonus || 0 });
      total += br.total;
      allRolls.push(...br.rolls);
    }
  }
  // Dés bonus de l'arme équipée (ex: flame_dagger ajoute 1d4 feu sur chaque attaque).
  // Comptés UNIQUEMENT pour les attaques physiques (sinon une attaque magique au bâton qui aurait
  // bonusDice doublerait les dégâts magiques).
  if (skill.type === 'physical' && w1?.bonusDice?.length) {
    for (const bd of w1.bonusDice) {
      const n = crit ? bd.dice * 2 : bd.dice;
      const br = rollDice({ dice: n, sides: bd.sides, bonus: bd.bonus || 0 });
      total += br.total;
      allRolls.push(...br.rolls);
    }
  }

  // Résistance élémentaire (équipement + buffs temporaires)
  if (skill.element) {
    let elemResist = (target.stats?.resist?.[skill.element]) || 0;
    // Buffs de résistance ciblés (ex: résistance au feu via Protection vs Mal)
    const elemBuff = target.buffs?.find(b => b.type === 'elementResist' && b.element === skill.element);
    if (elemBuff) elemResist += (elemBuff.value || 0);
    if (elemResist) total = Math.floor(total * (1 - elemResist));
  }

  // Buffs/debuffs
  if (skill.type === 'physical') total = Math.floor(total * (1 + getBuffValue(attacker, 'atkBuff') + getBuffValue(attacker, 'avatar')));
  else total = Math.floor(total * (1 + getBuffValue(attacker, 'magBuff') + getBuffValue(attacker, 'avatar')));
  total = Math.floor(total * (1 + getBuffValue(attacker, 'allBuff')));
  total = Math.floor(total * (1 - Math.min(0.9, getBuffValue(attacker, 'atkDebuff'))));

  // defBuff agit désormais sur la CA uniquement (cf computeHitRoll)
  total = Math.floor(total * (1 - Math.min(0.5, getBuffValue(target, 'allBuff') * 0.2)));
  total = Math.floor(total * (1 - Math.min(0.5, getBuffValue(target, 'resistAll'))));
  if (hasBuff(target, 'markTarget')) total = Math.floor(total * 1.25);

  return { total: Math.max(1, total), rolls: allRolls, bonus: r.bonus, dice: effDice, sides, crit };
}

// Calcule la quantité de PV rendus par un soin. Soutient :
// - skill.dmg:{dice,sides} → lance des dés + INT_mod
// - skill.healFlat → soin fixe (pour cantrips)
// - skill.healAmount → fraction du maxHp de la CIBLE (ancien système, rétro-compat)
// Retourne {total, rolls, bonus, notation}.
function computeHeal({ caster, target, skill }) {
  const mods = caster.statMods || { int: 0 };
  if (skill.dmg) {
    const intBonus = mods.int || 0;
    const r = rollDice({ dice: skill.dmg.dice, sides: skill.dmg.sides, bonus: (skill.dmg.bonus || 0) + intBonus });
    return { total: Math.max(1, r.total), rolls: r.rolls, bonus: r.bonus, notation: `${skill.dmg.dice}d${skill.dmg.sides}${r.bonus >= 0 ? '+' : ''}${r.bonus}` };
  }
  if (skill.healFlat) {
    const val = skill.healFlat + (mods.int || 0);
    return { total: Math.max(1, val), rolls: [], bonus: 0, notation: `${skill.healFlat}${mods.int ? (mods.int >= 0 ? '+' : '') + mods.int : ''}` };
  }
  // Ancien système : fraction du maxHp de la cible (rétro-compat pour sorts non convertis)
  const amt = Math.floor((target?.maxHp || caster.maxHp || 50) * (skill.healAmount || 0.2));
  return { total: Math.max(1, amt), rolls: [], bonus: 0, notation: `${Math.round((skill.healAmount||0)*100)}% PV` };
}

function xpForLevel(level) { return XP_TABLE[Math.min(level, XP_TABLE.length) - 1] || 0; }
function totalXpForLevel(level) { let t = 0; for (let i = 1; i < level; i++) t += xpForLevel(i); return t; }

function applyXp(char, xp) {
  const newChar = { ...char, xp: (char.xp || 0) + xp };
  const startLevel = newChar.level;
  const learnedSpells = [];
  while (newChar.level < 20 && newChar.xp >= totalXpForLevel(newChar.level + 1)) newChar.level++;
  return { char: newChar, leveled: newChar.level > startLevel, fromLevel: startLevel, toLevel: newChar.level, learnedSpells };
}

function makeHeroUnit(char) {
  const stats = computeCharStats(char);
  return {
    ...char,
    side:'hero',
    stats,
    statMods: stats.mods,
    ac: stats.ac,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    mp: stats.maxMp || 0,
    maxMp: stats.maxMp || 0,
    alive: true,
    buffs: [],
    hasActed: false,
    hasBonus: false,
  };
}

function makeEnemyUnit(enemyId, idx) {
  const e = ENEMIES[enemyId];
  return {
    id: `enemy_${enemyId}_${idx}`,
    enemyId,
    name: e.name,
    icon: e.icon,
    side: 'enemy',
    stats: { resist: e.resist || {} },
    statMods: { str:0, dex:0, con:0, int:0 }, // les ennemis utilisent toHit direct
    ac: e.ac,
    hp: e.hp,
    maxHp: e.hp,
    mp: 100, maxMp: 100, // pas de vraie MP pour les ennemis
    alive: true,
    buffs: [],
    skills: e.skills || ['attack'],
    xp: e.xp,
    hasActed: false,
    hasBonus: false,
    // Données de combat spécifiques ennemis
    enemyToHit: e.toHit || 3,
    enemyDmg: e.dmg,
    spellDC: e.spellDC,
  };
}

function tickBuffs(unit) {
  if (!unit.buffs) return unit;
  const newBuffs = []; let poisonDmg = 0; let burnDmg = 0;
  for (const b of unit.buffs) {
    const nd = (b.duration||0) - 1;
    if (b.type === 'poison') poisonDmg += Math.floor(unit.maxHp * (b.value || 0.08));
    if (b.type === 'burn')   burnDmg   += Math.floor(unit.maxHp * (b.value || 0.06));
    if (nd > 0) newBuffs.push({...b, duration:nd});
  }
  const totalDot = poisonDmg + burnDmg;
  let hp = unit.hp - totalDot;
  let alive = unit.alive;
  let deathWardTriggered = false;
  if (hp <= 0) {
    if (newBuffs.some(b => b.type === 'deathWard')) {
      hp = Math.floor(unit.maxHp * 0.25);
      deathWardTriggered = true;
      const idx = newBuffs.findIndex(b => b.type === 'deathWard');
      if (idx >= 0) newBuffs.splice(idx, 1);
    } else {
      hp = 0; alive = false;
    }
  }
  // Régén de PM en fin de tour
  let mp = unit.mp;
  if (alive && unit.side === 'hero' && unit.maxMp > 0) {
    const intMod = unit.statMods?.int || 0;
    const regen = Math.max(1, 2 + intMod);
    mp = Math.min(unit.maxMp, mp + regen);
  }
  return {...unit, buffs:newBuffs, hp, mp, alive, _deathWardTriggered: deathWardTriggered, _poisonDmg:poisonDmg, _burnDmg:burnDmg};
}

const TIER_COLORS = { 1:'#8a8578', 2:'#5ba85e', 3:'#4a90c4', 4:'#c48a4a' };
const TIER_NAMES = { 1:'Commun', 2:'Peu Commun', 3:'Rare', 4:'Épique' };
const SPELL_TIER_COLORS = { 1:'#8a8578', 2:'#5ba85e', 3:'#4a90c4', 4:'#9b59b6', 5:'#e67e22', 6:'#e74c3c' };

// =====================================================================
// === PERSISTENCE ======================================================
// =====================================================================

// =====================================================================
// === PERSISTANCE ======================================================
// =====================================================================
// La persistance est maintenant injectée via une prop `persistence` sur Game.
// L'objet contient { load, save, remove } — chacune retournant une Promise.
// Cela permet de brancher Supabase, localStorage, window.storage, etc.

// Fallback local si aucune persistance n'est fournie (rétro-compat / dev hors Supabase).
// Utilise window.storage si disponible (sandbox Claude), sinon localStorage.
const SAVE_KEY = 'rpg_save_v2';

const fallbackPersistence = {
  async save(state) {
    try {
      if (typeof window !== 'undefined' && window.storage) {
        await window.storage.set(SAVE_KEY, JSON.stringify(state));
      } else if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      }
      return true;
    } catch (e) { console.warn('Save failed:', e); return false; }
  },
  async load() {
    try {
      if (typeof window !== 'undefined' && window.storage) {
        const res = await window.storage.get(SAVE_KEY);
        if (res?.value) return JSON.parse(res.value);
      } else if (typeof window !== 'undefined' && window.localStorage) {
        const v = window.localStorage.getItem(SAVE_KEY);
        if (v) return JSON.parse(v);
      }
    } catch (e) { /* clé absente */ }
    return null;
  },
  async remove() {
    try {
      if (typeof window !== 'undefined' && window.storage) await window.storage.delete(SAVE_KEY);
      else if (typeof window !== 'undefined' && window.localStorage) window.localStorage.removeItem(SAVE_KEY);
    } catch (e) {}
  },
};

// =====================================================================
// === UI HELPERS =======================================================
// =====================================================================

function Panel({ children, style = {} }) {
  return <div style={{ background:'linear-gradient(180deg, rgba(34,28,22,0.95), rgba(22,18,14,0.95))', border:'1px solid #4a3829', borderRadius:6, padding:16, boxShadow:'0 4px 18px rgba(0,0,0,0.6), inset 0 1px 0 rgba(201,169,97,0.08)', ...style }}>{children}</div>;
}

function SectionTitle({ children, small }) {
  return <div style={{ fontFamily:"'Cinzel', serif", fontSize: small?13:16, letterSpacing:2, color:'#c9a961', textTransform:'uppercase', borderBottom:'1px solid #4a3829', paddingBottom:6, marginBottom:10 }}>{children}</div>;
}

function ScreenHeader({ title, subtitle, right }) {
  return <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end', marginBottom:20, flexWrap:'wrap', gap:10 }}>
    <div>
      <h1 style={{ fontFamily:"'Cinzel', serif", fontSize:28, letterSpacing:3, color:'#c9a961', margin:0, textShadow:'0 0 20px rgba(201,169,97,0.3)' }}>{title}</h1>
      {subtitle && <div style={{ fontFamily:"'Crimson Text', serif", fontStyle:'italic', color:'#8a7f6e', marginTop:4 }}>{subtitle}</div>}
    </div>
    {right}
  </div>;
}

function HeaderButton({ children, onClick, primary, danger }) {
  const bg = primary ? 'linear-gradient(180deg, #8b2a1f, #5c1a12)' : danger ? 'linear-gradient(180deg, #5a2c2c, #3d1919)' : 'linear-gradient(180deg, #2a2318, #1a140e)';
  return <button onClick={onClick} style={{ background:bg, border:'1px solid #6b5434', color:'#c9a961', padding:'8px 16px', borderRadius:4, fontFamily:"'Cinzel', serif", fontSize:12, letterSpacing:2, textTransform:'uppercase', cursor:'pointer' }}>{children}</button>;
}

function XpBar({ char }) {
  const cur = char.xp || 0;
  const lvl = char.level;
  const base = totalXpForLevel(lvl);
  const next = totalXpForLevel(lvl + 1);
  const pct = lvl >= 20 ? 100 : Math.min(100, ((cur - base) / (next - base)) * 100);
  return <div style={{ height:4, background:'#1a140e', borderRadius:2, overflow:'hidden' }}>
    <div style={{ height:'100%', width:`${pct}%`, background:'linear-gradient(90deg, #c9a961, #e8c878)' }} />
  </div>;
}

function HpBar({ current, max, color = '#c0392b' }) {
  const pct = Math.max(0, Math.min(100, (current / max) * 100));
  return <div style={{ height:8, background:'#1a140e', borderRadius:3, overflow:'hidden', border:'1px solid #3a2e20' }}>
    <div style={{ height:'100%', width:`${pct}%`, background:color, transition:'width 0.3s' }} />
  </div>;
}

function MpBar({ current, max }) {
  const pct = max === 0 ? 0 : Math.max(0, Math.min(100, (current / max) * 100));
  return <div style={{ height:5, background:'#1a140e', borderRadius:2, overflow:'hidden', border:'1px solid #2d2540' }}>
    <div style={{ height:'100%', width:`${pct}%`, background:'linear-gradient(90deg, #4a6db8, #7a9ae0)' }} />
  </div>;
}

// =====================================================================
// === MAIN GAME COMPONENT ==============================================
// =====================================================================

export default function Game({ persistence = fallbackPersistence, onExitToMenu = null }) {
  const [screen, setScreen] = useState('menu');
  const [characters, setCharacters] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [gold, setGold] = useState(100);
  const [clearedBattles, setClearedBattles] = useState([]);
  const [currentBattle, setCurrentBattle] = useState(null);
  const [combatResult, setCombatResult] = useState(null);
  const [selectedCharIdx, setSelectedCharIdx] = useState(0);
  const [hasSave, setHasSave] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [spellbookForIdx, setSpellbookForIdx] = useState(null); // index du perso qu'on édite
  // Queue de grimoires à ouvrir après un combat (mages/healers qui ont level-up)
  const [pendingSpellbookQueue, setPendingSpellbookQueue] = useState([]);
  // Boutique : stock actuel + compteur de combats gagnés depuis la dernière rotation
  const [shopStock, setShopStock] = useState([]);
  const [battlesSinceShopRefresh, setBattlesSinceShopRefresh] = useState(0);

  // Check for save on mount
  useEffect(() => {
    (async () => {
      const save = await persistence.load();
      setHasSave(!!save);
      setLoaded(true);
    })();
  }, []);

  // Auto-save on change (debounced)
  useEffect(() => {
    if (!loaded || characters.length === 0) return;
    const t = setTimeout(() => {
      persistence.save({ characters, inventory, gold, clearedBattles, shopStock, battlesSinceShopRefresh });
      setHasSave(true);
    }, 600);
    return () => clearTimeout(t);
  }, [characters, inventory, gold, clearedBattles, shopStock, battlesSinceShopRefresh, loaded]);

  const doContinue = async () => {
    const save = await persistence.load();
    if (save) {
      setCharacters(save.characters || []);
      setInventory(save.inventory || []);
      setGold(save.gold ?? 100);
      setClearedBattles(save.clearedBattles || []);
      setShopStock(save.shopStock || []);
      setBattlesSinceShopRefresh(save.battlesSinceShopRefresh ?? 0);
      setScreen('team');
    }
  };

  const doEraseSave = async () => {
    if (!confirm('Effacer la sauvegarde ? Cette action est irréversible.')) return;
    await persistence.remove();
    setHasSave(false);
    setCharacters([]); setInventory([]); setGold(100); setClearedBattles([]);
    setShopStock([]); setBattlesSinceShopRefresh(0);
  };

  // Cheat: +1 level
  const cheatLevelUp = (idx) => {
    setCharacters(prev => {
      const next = [...prev];
      const c = next[idx];
      if (c.level >= 20) return prev;
      const needed = totalXpForLevel(c.level + 1);
      const result = applyXp(c, needed - (c.xp || 0));
      next[idx] = result.char;
      return next;
    });
  };

  // Mettre à jour la liste des sorts mémorisés d'un perso (remplacement complet)
  const setKnownSpells = (idx, newSpellIds) => {
    setCharacters(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], knownSpells: newSpellIds };
      return next;
    });
  };

  if (!loaded) return <div style={screenBgStyle}><div style={{ color:'#c9a961', fontFamily:"'Cinzel',serif", textAlign:'center', marginTop:100 }}>Chargement…</div></div>;

  return (
    <div style={screenBgStyle}>
      <GlobalStyles />
      {screen === 'menu' && <MenuScreen onNew={() => { setCharacters([]); setInventory([]); setGold(100); setClearedBattles([]); setShopStock(generateShopStock(1)); setBattlesSinceShopRefresh(0); setScreen('create'); }} onContinue={doContinue} canContinue={hasSave} onErase={doEraseSave} onExitToMenu={onExitToMenu} />}
      {screen === 'create' && <CreateScreen characters={characters} onAdd={(c) => {
        // Ajouter à l'inventaire les items du kit de départ (afin que la propriété d'objets soit cohérente),
        // puis nettoyer _starterItems du perso avant stockage.
        const items = c._starterItems || [];
        const cleanChar = { ...c };
        delete cleanChar._starterItems;
        setCharacters(p => [...p, cleanChar]);
        if (items.length) setInventory(inv => [...inv, ...items]);
      }} onRemove={(i) => setCharacters(p => p.filter((_, idx) => idx !== i))} onDone={() => setScreen('team')} />}
      {screen === 'team' && <TeamScreen characters={characters} inventory={inventory} onUpdate={setCharacters} onBack={() => setScreen('menu')} onBattles={() => setScreen('battles')} onShop={() => setScreen('shop')} onInventory={() => setScreen('inventory')} selectedIdx={selectedCharIdx} setSelectedIdx={setSelectedCharIdx} gold={gold} onCheat={cheatLevelUp} onOpenSpellbook={(idx) => setSpellbookForIdx(idx)} battlesSinceShopRefresh={battlesSinceShopRefresh} shopStock={shopStock} />}
      {screen === 'battles' && <BattlesScreen clearedBattles={clearedBattles} characters={characters} onSelect={(b) => { setCurrentBattle(b); setScreen('combat'); }} onBack={() => setScreen('team')} />}
      {screen === 'shop' && <ShopScreen shopStock={shopStock} setShopStock={setShopStock} gold={gold} setGold={setGold} inventory={inventory} setInventory={setInventory} characters={characters} battlesSinceShopRefresh={battlesSinceShopRefresh} onBack={() => setScreen('team')} />}
      {screen === 'inventory' && <InventoryScreen inventory={inventory} characters={characters} onBack={() => setScreen('team')} />}
      {screen === 'combat' && <CombatScreen battle={currentBattle} heroes={characters} onEnd={(r) => { setCombatResult(r); setScreen('postcombat'); }} />}
      {screen === 'postcombat' && <PostCombatScreen result={combatResult} battle={currentBattle} heroes={characters} setCharacters={setCharacters} setInventory={setInventory} setGold={setGold} setClearedBattles={setClearedBattles} clearedBattles={clearedBattles} battlesSinceShopRefresh={battlesSinceShopRefresh} setBattlesSinceShopRefresh={setBattlesSinceShopRefresh} setShopStock={setShopStock} onDone={(learnQueue, magicLevelUps) => {
        // Si des mages/healers ont level-up, on enchaîne les ouvertures de grimoire avant de retourner au team screen.
        const list = magicLevelUps || [];
        if (list.length > 0) {
          setPendingSpellbookQueue(list);
          setSpellbookForIdx(list[0]);
          setScreen('team'); // l'écran team est en arrière-plan, le modal s'affichera par-dessus
        } else {
          setScreen('team');
        }
      }} />}
      {spellbookForIdx != null && characters[spellbookForIdx] && <SpellbookModal char={characters[spellbookForIdx]} levelUpMode={pendingSpellbookQueue.includes(spellbookForIdx)} queueRemaining={pendingSpellbookQueue.length} onConfirm={(ids) => {
        setKnownSpells(spellbookForIdx, ids);
        // Pop de la queue : passer au héros magique suivant si présent
        const remaining = pendingSpellbookQueue.filter(idx => idx !== spellbookForIdx);
        setPendingSpellbookQueue(remaining);
        if (remaining.length > 0) {
          setSpellbookForIdx(remaining[0]);
        } else {
          setSpellbookForIdx(null);
        }
      }} onClose={() => {
        // Skip ce héros mais continue la queue
        const remaining = pendingSpellbookQueue.filter(idx => idx !== spellbookForIdx);
        setPendingSpellbookQueue(remaining);
        if (remaining.length > 0) {
          setSpellbookForIdx(remaining[0]);
        } else {
          setSpellbookForIdx(null);
        }
      }} />}
    </div>
  );
}

// =====================================================================
// === MENU SCREEN ======================================================
// =====================================================================

function MenuScreen({ onNew, onContinue, canContinue, onErase, onExitToMenu }) {
  return <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'100vh', padding:20 }}>
    <div style={{ textAlign:'center', maxWidth:700 }}>
      <div style={{ fontSize:80, marginBottom:12 }}>⚔️</div>
      <h1 style={{ fontFamily:"'Cinzel', serif", fontSize:48, letterSpacing:8, color:'#c9a961', margin:0, textShadow:'0 0 30px rgba(201,169,97,0.4)' }}>L'Âge des Ombres</h1>
      <div style={{ fontFamily:"'Crimson Text', serif", fontStyle:'italic', fontSize:18, color:'#8a7f6e', marginTop:8, marginBottom:40 }}>Un monde sombre attend votre compagnie…</div>
      <div style={{ display:'flex', flexDirection:'column', gap:12, alignItems:'center' }}>
        {canContinue && <MenuButton icon={<Play size={18} />} label="Continuer l'aventure" onClick={onContinue} primary />}
        <MenuButton icon={<Plus size={18} />} label="Nouvelle partie" onClick={onNew} primary={!canContinue} />
        {canContinue && <MenuButton icon={<X size={18} />} label="Effacer la sauvegarde" onClick={onErase} danger />}
        {onExitToMenu && <MenuButton icon={<ChevronRight size={18} style={{ transform:'rotate(180deg)' }} />} label="Retour aux parties" onClick={onExitToMenu} />}
      </div>
      <div style={{ marginTop:60, color:'#5d5547', fontSize:12, fontFamily:"'Crimson Text',serif", fontStyle:'italic' }}>v2.0 · persistance · 6 tiers de sorts · 20 compétences / classe</div>
    </div>
  </div>;
}

function MenuButton({ icon, label, onClick, primary, danger }) {
  const bg = danger ? 'linear-gradient(180deg, #4a2020, #2d1010)' : primary ? 'linear-gradient(180deg, #8b2a1f, #5c1a12)' : 'linear-gradient(180deg, #2a2318, #1a140e)';
  return <button onClick={onClick} style={{ background:bg, border:'1px solid #6b5434', color:'#c9a961', padding:'16px 40px', minWidth:320, borderRadius:4, fontFamily:"'Cinzel', serif", fontSize:14, letterSpacing:3, textTransform:'uppercase', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:12 }}>{icon} {label}</button>;
}

// =====================================================================
// === CREATE SCREEN ====================================================
// =====================================================================

const DEFAULT_PORTRAITS = {
  warrior: 'https://api.dicebear.com/7.x/adventurer/svg?seed=warrior&backgroundColor=c0392b',
  paladin: 'https://api.dicebear.com/7.x/adventurer/svg?seed=paladin&backgroundColor=d4af37',
  mage: 'https://api.dicebear.com/7.x/adventurer/svg?seed=mage&backgroundColor=8e44ad',
  rogue: 'https://api.dicebear.com/7.x/adventurer/svg?seed=rogue&backgroundColor=16a085',
  healer: 'https://api.dicebear.com/7.x/adventurer/svg?seed=healer&backgroundColor=27ae60',
};

function CreateScreen({ characters, onAdd, onRemove, onDone }) {
  const [step, setStep] = useState('list'); // list | form | stats | spells
  const [name, setName] = useState('');
  const [cls, setCls] = useState('warrior');
  const [portrait, setPortrait] = useState(DEFAULT_PORTRAITS.warrior);
  const [chosenSpells, setChosenSpells] = useState([]);
  const [statAlloc, setStatAlloc] = useState({ ...CLASSES.warrior.suggestedStats });
  const fileRef = useRef();

  const startNew = () => {
    setName(''); setCls('warrior'); setPortrait(DEFAULT_PORTRAITS.warrior);
    setChosenSpells([]); setStatAlloc({ ...CLASSES.warrior.suggestedStats });
    setStep('form');
  };

  const handlePortraitUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setPortrait(ev.target.result);
    reader.readAsDataURL(file);
  };

  const onClassChange = (newCls) => {
    setCls(newCls);
    setPortrait(DEFAULT_PORTRAITS[newCls]);
    setChosenSpells([]);
    setStatAlloc({ ...CLASSES[newCls].suggestedStats });
  };

  const submitBasic = () => {
    if (!name.trim()) return;
    setStep('stats');
  };

  const afterStats = () => {
    if (CLASSES[cls].magic) setStep('spells');
    else finalize([]);
  };

  const finalize = (knownSpells) => {
    // Construire l'équipement de départ depuis le kit de classe.
    const kit = CLASS_STARTER_KIT[cls] || {};
    const equipment = {
      helm:    kit.helm    || null,
      armor:   kit.armor   || null,
      gloves:  kit.gloves  || null,
      boots:   kit.boots   || null,
      pants:   kit.pants   || null,
      weapon1: kit.weapon1 || null,
      weapon2: kit.weapon2 || null,
    };
    // Liste des items du kit (pour ajouter à l'inventaire global aussi)
    const starterItems = Object.values(equipment).filter(Boolean);
    const char = {
      id: `char_${Date.now()}_${Math.random()}`,
      name: name.trim(), class: cls, portrait, level:1, xp:0,
      stats: { ...statAlloc },
      equipment,
      knownSpells,
      _starterItems: starterItems, // consommé par le parent
    };
    onAdd(char);
    setStep('list');
  };

  if (step === 'stats') {
    return <StatAllocScreen cls={cls} alloc={statAlloc} setAlloc={setStatAlloc} onConfirm={afterStats} onBack={() => setStep('form')} />;
  }

  if (step === 'spells') {
    return <SpellPickerScreen cls={cls} chosen={chosenSpells} setChosen={setChosenSpells} onConfirm={() => finalize(chosenSpells)} onBack={() => setStep('stats')} />;
  }

  if (step === 'form') {
    return <div style={{ padding:20, maxWidth:900, margin:'0 auto' }}>
      <ScreenHeader title="Nouveau héros" subtitle="Un nom, une classe, un visage" right={<HeaderButton onClick={() => setStep('list')}>← Retour</HeaderButton>} />
      <Panel>
        <div style={{ display:'grid', gridTemplateColumns:'180px 1fr', gap:30 }}>
          <div>
            <div onClick={() => fileRef.current?.click()} style={{ width:160, height:160, borderRadius:'50%', border:'3px solid #6b5434', background:`url(${portrait}) center/cover`, cursor:'pointer', boxShadow:'0 0 20px rgba(201,169,97,0.2)' }} />
            <button onClick={() => fileRef.current?.click()} style={{ marginTop:10, width:160, padding:8, background:'#2a2318', border:'1px solid #6b5434', color:'#c9a961', borderRadius:4, fontFamily:"'Cinzel',serif", fontSize:11, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}><Upload size={14} /> Portrait</button>
            <input ref={fileRef} type="file" accept="image/*" style={{display:'none'}} onChange={handlePortraitUpload} />
          </div>
          <div>
            <SectionTitle>Nom</SectionTitle>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Entrer un nom…" style={{ width:'100%', padding:10, background:'#1a140e', border:'1px solid #4a3829', color:'#c9a961', fontFamily:"'Crimson Text',serif", fontSize:16, borderRadius:4, marginBottom:16 }} />
            <SectionTitle>Classe</SectionTitle>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(150px, 1fr))', gap:8 }}>
              {Object.entries(CLASSES).map(([k, v]) => (
                <div key={k} onClick={() => onClassChange(k)} style={{ padding:12, background: cls === k ? 'rgba(201,169,97,0.15)' : '#1a140e', border:`2px solid ${cls === k ? '#c9a961' : '#3a2e20'}`, borderRadius:4, cursor:'pointer', textAlign:'center' }}>
                  <div style={{ fontSize:28 }}>{v.icon}</div>
                  <div style={{ color: v.color, fontFamily:"'Cinzel',serif", fontSize:13, letterSpacing:1, marginTop:4 }}>{v.name}</div>
                  {v.magic && <div style={{ fontSize:9, color:'#8a7f6e', marginTop:2, fontFamily:"'Crimson Text',serif" }}>Magique</div>}
                </div>
              ))}
            </div>
            <div style={{ marginTop:14, color:'#8a7f6e', fontFamily:"'Crimson Text',serif", fontStyle:'italic', fontSize:14, minHeight:40 }}>{CLASSES[cls].description}</div>
            <button onClick={submitBasic} disabled={!name.trim()} style={{ marginTop:20, padding:'12px 30px', background: name.trim() ? 'linear-gradient(180deg, #8b2a1f, #5c1a12)' : '#2a2318', border:'1px solid #6b5434', color:'#c9a961', fontFamily:"'Cinzel',serif", letterSpacing:2, textTransform:'uppercase', fontSize:13, borderRadius:4, cursor: name.trim() ? 'pointer' : 'not-allowed', opacity: name.trim() ? 1 : 0.5 }}>
              Répartir les stats →
            </button>
          </div>
        </div>
      </Panel>
    </div>;
  }

  // List step
  return <div style={{ padding:20, maxWidth:1100, margin:'0 auto' }}>
    <ScreenHeader title="Votre compagnie" subtitle="Créez jusqu'à 4 héros pour affronter les ténèbres" right={characters.length >= 1 && <HeaderButton primary onClick={onDone}>Commencer →</HeaderButton>} />
    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(220px, 1fr))', gap:14 }}>
      {characters.map((c, i) => (
        <Panel key={c.id}>
          <div style={{ textAlign:'center' }}>
            <div style={{ width:100, height:100, margin:'0 auto 10px', borderRadius:'50%', border:`3px solid ${CLASSES[c.class].color}`, background:`url(${c.portrait}) center/cover` }} />
            <div style={{ fontFamily:"'Cinzel',serif", fontSize:16, color:'#c9a961' }}>{c.name}</div>
            <div style={{ fontFamily:"'Crimson Text',serif", color:'#8a7f6e', fontStyle:'italic', fontSize:13 }}>{CLASSES[c.class].icon} {CLASSES[c.class].name}</div>
            <button onClick={() => onRemove(i)} style={{ marginTop:10, padding:'6px 14px', background:'#3a1010', border:'1px solid #6b2d2d', color:'#c88', borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:11, cursor:'pointer' }}><X size={12} /> Supprimer</button>
          </div>
        </Panel>
      ))}
      {characters.length < 4 && (
        <div onClick={startNew} style={{ minHeight:220, border:'2px dashed #4a3829', borderRadius:6, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:'#6b5434', fontFamily:"'Cinzel',serif", flexDirection:'column', gap:8 }}>
          <Plus size={36} />
          <div style={{ fontSize:13, letterSpacing:2 }}>AJOUTER UN HÉROS</div>
        </div>
      )}
    </div>
  </div>;
}

// =====================================================================
// === SPELL PICKER (création mage/healer) ==============================
// =====================================================================

// =====================================================================
// === STAT ALLOCATION (point-buy D&D 27 points) ========================
// =====================================================================

function StatAllocScreen({ cls, alloc, setAlloc, onConfirm, onBack }) {
  const clsData = CLASSES[cls];
  const totalSpent = STAT_KEYS.reduce((s, k) => s + (POINT_BUY_COST[alloc[k]] ?? 0), 0);
  const pointsLeft = POINT_BUY_POOL - totalSpent;
  const canAfford = (k, target) => {
    const delta = (POINT_BUY_COST[target] ?? 999) - (POINT_BUY_COST[alloc[k]] ?? 0);
    return delta <= pointsLeft;
  };
  const inc = (k) => {
    const next = alloc[k] + 1;
    if (next > POINT_BUY_MAX) return;
    if (!canAfford(k, next)) return;
    setAlloc({ ...alloc, [k]: next });
  };
  const dec = (k) => {
    const next = alloc[k] - 1;
    if (next < POINT_BUY_MIN) return;
    setAlloc({ ...alloc, [k]: next });
  };
  const applySuggested = () => setAlloc({ ...clsData.suggestedStats });
  const reset = () => setAlloc({ str:8, dex:8, con:8, int:8 });

  // Prévisualisation des dérivés
  const mods = { str:statMod(alloc.str), dex:statMod(alloc.dex), con:statMod(alloc.con), int:statMod(alloc.int) };
  const previewHp = clsData.hitDie + mods.con;
  const previewMp = Math.max(0, clsData.baseMp + (clsData.magic ? mods.int * 2 : Math.max(0, mods.int)));
  const previewAc = 10 + mods.dex;

  return <div style={{ padding:20, maxWidth:900, margin:'0 auto' }}>
    <ScreenHeader title="Répartir les caractéristiques" subtitle={`${clsData.name} · Points restants : ${pointsLeft} / ${POINT_BUY_POOL}`} right={<HeaderButton onClick={onBack}>← Retour</HeaderButton>} />
    <Panel>
      <div style={{ padding:10, background:'#14100a', border:'1px solid #3a2e20', borderRadius:4, fontSize:12, fontFamily:"'Crimson Text',serif", color:'#8a7f6e', fontStyle:'italic', marginBottom:14 }}>
        Système D&amp;D point-buy. Chaque stat démarre à 8 (coût 0) et monte jusqu'à 15 maximum. Coûts : 9=1pt, 10=2, 11=3, 12=4, 13=5, 14=7, 15=9. Au-dessus de 10, chaque 2 points donne +1 au modificateur (ajouté à vos jets de dés).
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
        {STAT_KEYS.map(k => {
          const val = alloc[k];
          const mod = statMod(val);
          const costNext = POINT_BUY_COST[val + 1];
          const isPrimary = clsData.primaryStat === k;
          return <div key={k} style={{ display:'flex', alignItems:'center', gap:12, padding:10, background: isPrimary ? 'rgba(201,169,97,0.08)' : '#1a140e', border:`1px solid ${isPrimary ? '#6b5434' : '#3a2e20'}`, borderRadius:4 }}>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontFamily:"'Cinzel',serif", color:'#c9a961', fontSize:15, letterSpacing:2 }}>
                {STAT_LABELS[k]} <span style={{ fontSize:11, color:'#6b5c44' }}>({STAT_SHORT[k]})</span>
                {isPrimary && <span style={{ fontSize:9, color:'#e8c878', marginLeft:8 }}>★ Principale</span>}
              </div>
              <div style={{ fontSize:11, color:'#8a7f6e', fontFamily:"'Crimson Text',serif", fontStyle:'italic', marginTop:2 }}>{STAT_DESCRIPTIONS[k]}</div>
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:6 }}>
              <button onClick={() => dec(k)} disabled={val <= POINT_BUY_MIN} style={btnStyle(val > POINT_BUY_MIN)}>−</button>
              <div style={{ minWidth:60, textAlign:'center' }}>
                <div style={{ fontFamily:"'Cinzel',serif", fontSize:26, color:'#c9a961' }}>{val}</div>
                <div style={{ fontSize:11, color: mod >= 0 ? '#5ba85e' : '#c0392b', fontFamily:"'Cinzel',serif" }}>
                  mod {mod >= 0 ? '+' : ''}{mod}
                </div>
              </div>
              <button onClick={() => inc(k)} disabled={val >= POINT_BUY_MAX || !canAfford(k, val+1)} style={btnStyle(val < POINT_BUY_MAX && canAfford(k, val+1))} title={val < POINT_BUY_MAX ? `Coûte ${costNext - (POINT_BUY_COST[val]||0)} pt` : 'Max'}>+</button>
            </div>
          </div>;
        })}
      </div>

      <div style={{ marginTop:14, padding:10, background:'#14100a', border:'1px solid #3a2e20', borderRadius:4 }}>
        <div style={{ fontFamily:"'Cinzel',serif", color:'#c9a961', fontSize:12, letterSpacing:2, marginBottom:6 }}>APERÇU (niveau 1)</div>
        <div style={{ display:'flex', gap:18, flexWrap:'wrap', fontFamily:"'Crimson Text',serif", fontSize:13, color:'#c9a961' }}>
          <span>❤️ PV : {previewHp} <span style={{ color:'#6b5c44', fontSize:11 }}>(D{clsData.hitDie} + {mods.con >= 0 ? '+' : ''}{mods.con})</span></span>
          <span>💧 PM : {previewMp}</span>
          <span>🛡️ CA : {previewAc} <span style={{ color:'#6b5c44', fontSize:11 }}>(sans armure)</span></span>
        </div>
      </div>

      <div style={{ display:'flex', gap:8, marginTop:16, justifyContent:'center', flexWrap:'wrap' }}>
        <button onClick={applySuggested} style={{ padding:'8px 18px', background:'#2a2318', border:'1px solid #6b5434', color:'#c9a961', borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:11, letterSpacing:2, textTransform:'uppercase', cursor:'pointer' }}>
          ⭐ Suggestion classe
        </button>
        <button onClick={reset} style={{ padding:'8px 18px', background:'#2a2318', border:'1px solid #4a3829', color:'#8a7f6e', borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:11, letterSpacing:2, textTransform:'uppercase', cursor:'pointer' }}>
          ↺ Reset
        </button>
        <button onClick={onConfirm} disabled={pointsLeft < 0} style={{ padding:'10px 24px', background: pointsLeft >= 0 ? 'linear-gradient(180deg, #8b2a1f, #5c1a12)' : '#2a2318', border:'1px solid #6b5434', color:'#c9a961', borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:12, letterSpacing:2, textTransform:'uppercase', cursor: pointsLeft >= 0 ? 'pointer' : 'not-allowed', opacity: pointsLeft >= 0 ? 1 : 0.5 }}>
          Valider →
        </button>
      </div>
    </Panel>
  </div>;
}

function btnStyle(enabled) {
  return {
    width:32, height:32, background: enabled ? '#2a2318' : '#1a140e',
    border:`1px solid ${enabled ? '#6b5434' : '#3a2e20'}`,
    color: enabled ? '#c9a961' : '#5d5547',
    borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:18, fontWeight:600,
    cursor: enabled ? 'pointer' : 'not-allowed',
  };
}

function SpellPickerScreen({ cls, chosen, setChosen, onConfirm, onBack }) {
  const pool = cls === 'mage' ? Object.values(MAGE_SPELLS).filter(s => s.tier === 1) : Object.values(HEALER_SPELLS).filter(s => s.tier === 1);
  const toggle = (id) => {
    if (chosen.includes(id)) setChosen(chosen.filter(x => x !== id));
    else if (chosen.length < 5) setChosen([...chosen, id]);
  };
  return <div style={{ padding:20, maxWidth:1000, margin:'0 auto' }}>
    <ScreenHeader title="Choisir 5 sorts de départ" subtitle={`Tier 1 — sélection ${chosen.length} / 5`} right={<HeaderButton onClick={onBack}>← Retour</HeaderButton>} />
    <Panel>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))', gap:10 }}>
        {pool.map(s => {
          const sel = chosen.includes(s.id);
          return <div key={s.id} onClick={() => toggle(s.id)} style={{ padding:12, background: sel ? 'rgba(91,168,94,0.15)' : '#1a140e', border:`2px solid ${sel ? '#5ba85e' : '#3a2e20'}`, borderRadius:4, cursor: (sel || chosen.length < 5) ? 'pointer' : 'not-allowed', opacity: (sel || chosen.length < 5) ? 1 : 0.5 }}>
            <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
              <span style={{ fontSize:22 }}>{s.icon}</span>
              <span style={{ fontFamily:"'Cinzel',serif", color:'#c9a961', fontSize:14 }}>{s.name}</span>
              {s.bonusAction && <span style={{ fontSize:9, color:'#6ba85e', border:'1px solid #4a5a3a', padding:'1px 4px', borderRadius:2 }}>BONUS</span>}
            </div>
            <div style={{ fontFamily:"'Crimson Text',serif", color:'#8a7f6e', fontSize:12, fontStyle:'italic' }}>{s.desc}</div>
            <div style={{ marginTop:6, display:'flex', gap:8, fontSize:11, color:'#6b5c44' }}>
              <span>💧 {s.mpCost} PM</span>
              {s.baseDmg && <span>⚔️ {Math.round(s.baseDmg*100)}%</span>}
              {s.healAmount && <span>💚 {Math.round(s.healAmount*100)}%</span>}
            </div>
          </div>;
        })}
      </div>
      <div style={{ marginTop:20, textAlign:'center' }}>
        <button disabled={chosen.length !== 5} onClick={onConfirm} style={{ padding:'12px 30px', background: chosen.length === 5 ? 'linear-gradient(180deg, #8b2a1f, #5c1a12)' : '#2a2318', border:'1px solid #6b5434', color:'#c9a961', fontFamily:"'Cinzel',serif", letterSpacing:2, textTransform:'uppercase', fontSize:13, borderRadius:4, cursor: chosen.length === 5 ? 'pointer' : 'not-allowed', opacity: chosen.length === 5 ? 1 : 0.5 }}>Confirmer et créer le héros</button>
      </div>
    </Panel>
  </div>;
}

// =====================================================================
// === LEARN SPELLS MODAL (level up) ====================================
// =====================================================================

function SpellbookModal({ char, onConfirm, onClose, levelUpMode = false, queueRemaining = 0 }) {
  // Tous les sorts disponibles jusqu'au tier actuellement débloqué
  const maxTier = tierUnlocked(char.level);
  const maxSpells = getMaxSpells(char.level);
  const pool = (char.class === 'mage' ? Object.values(MAGE_SPELLS) : Object.values(HEALER_SPELLS))
    .filter(s => s.tier <= maxTier);
  const byTier = {};
  for (const s of pool) (byTier[s.tier] = byTier[s.tier] || []).push(s);

  // État local : liste des sorts sélectionnés
  const [selected, setSelected] = useState(() => [...(char.knownSpells || [])]);
  const toggle = (id) => {
    if (selected.includes(id)) setSelected(selected.filter(x => x !== id));
    else if (selected.length < maxSpells) setSelected([...selected, id]);
  };

  const full = selected.length >= maxSpells;
  const empty = selected.length === 0;

  return <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', zIndex:100, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
    <div style={{ maxWidth:1100, width:'100%', maxHeight:'92vh', overflowY:'auto' }}>
      <Panel style={{ padding:24 }}>
        {levelUpMode && <div style={{ marginBottom:16, padding:12, background:'linear-gradient(180deg, #4a3a14, #2a2010)', border:'1px solid #c9a961', borderRadius:4, display:'flex', alignItems:'center', gap:12 }}>
          <div style={{ fontSize:32 }}>🎉</div>
          <div style={{ flex:1 }}>
            <div style={{ fontFamily:"'Cinzel',serif", color:'#e8c878', fontSize:14, letterSpacing:2 }}>NIVEAU SUPÉRIEUR !</div>
            <div style={{ fontFamily:"'Crimson Text',serif", color:'#c9a961', fontSize:13, marginTop:2, fontStyle:'italic' }}>
              {char.name} a gagné un niveau et peut désormais mémoriser un sort de plus.
              {queueRemaining > 1 && <span style={{ color:'#8a7f6e' }}> · {queueRemaining - 1} autre{queueRemaining > 2 ? 's' : ''} héros magique{queueRemaining > 2 ? 's' : ''} après celui-ci</span>}
            </div>
          </div>
        </div>}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:16, flexWrap:'wrap' }}>
          <div>
            <h2 style={{ fontFamily:"'Cinzel',serif", color:'#c9a961', margin:0, fontSize:24, letterSpacing:3 }}>📖 Grimoire de {char.name}</h2>
            <div style={{ fontFamily:"'Crimson Text',serif", color:'#8a7f6e', fontStyle:'italic', marginTop:6 }}>
              {CLASSES[char.class].name} · niveau {char.level} · tier {maxTier} débloqué
            </div>
          </div>
          <div style={{ textAlign:'right' }}>
            <div style={{ fontFamily:"'Cinzel',serif", fontSize:28, color: full ? '#e8c878' : '#c9a961', letterSpacing:2 }}>
              {selected.length} / {maxSpells}
            </div>
            <div style={{ fontSize:11, color:'#6b5c44', fontFamily:"'Crimson Text',serif", fontStyle:'italic' }}>sorts mémorisés</div>
          </div>
        </div>
        <div style={{ marginTop:12, padding:10, background:'#14100a', border:'1px solid #3a2e20', borderRadius:4, fontSize:12, fontFamily:"'Crimson Text',serif", color:'#8a7f6e', fontStyle:'italic' }}>
          Cochez les sorts à mémoriser. Vous pouvez remplacer librement les sorts des tiers débloqués. Les cantrips sont permanents et ne comptent pas dans la limite.
        </div>

        {[1,2,3,4,5,6].filter(t => byTier[t]).map(t => (
          <div key={t} style={{ marginTop:20 }}>
            <div style={{ fontFamily:"'Cinzel',serif", color: SPELL_TIER_COLORS[t], fontSize:13, letterSpacing:3, marginBottom:8, borderBottom:`1px solid ${SPELL_TIER_COLORS[t]}44`, paddingBottom:4 }}>
              TIER {t} — {byTier[t].filter(s => selected.includes(s.id)).length} / {byTier[t].length} mémorisés
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))', gap:8 }}>
              {byTier[t].map(s => {
                const sel = selected.includes(s.id);
                const canSelect = sel || !full;
                return <div key={s.id} onClick={() => canSelect && toggle(s.id)} style={{ padding:10, background: sel ? `${SPELL_TIER_COLORS[t]}22` : '#1a140e', border:`2px solid ${sel ? SPELL_TIER_COLORS[t] : '#3a2e20'}`, borderRadius:4, cursor: canSelect ? 'pointer' : 'not-allowed', opacity: canSelect ? 1 : 0.45, position:'relative' }}>
                  {sel && <div style={{ position:'absolute', top:4, right:6, color: SPELL_TIER_COLORS[t], fontSize:16 }}>✓</div>}
                  <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:3 }}>
                    <span style={{ fontSize:20 }}>{s.icon}</span>
                    <span style={{ fontFamily:"'Cinzel',serif", color:'#c9a961', fontSize:13 }}>{s.name}</span>
                    {s.bonusAction && <span style={{ fontSize:8, color:'#6ba85e', border:'1px solid #4a5a3a', padding:'1px 3px', borderRadius:2 }}>BONUS</span>}
                  </div>
                  <div style={{ fontFamily:"'Crimson Text',serif", color:'#8a7f6e', fontSize:11, fontStyle:'italic', minHeight:28 }}>{s.desc}</div>
                  <div style={{ marginTop:4, display:'flex', gap:8, fontSize:10, color:'#6b5c44', flexWrap:'wrap' }}>
                    <span>💧 {s.mpCost}</span>
                    {s.baseDmg && <span>⚔️ {Math.round(s.baseDmg*100)}%</span>}
                    {s.healAmount && <span>💚 {Math.round(s.healAmount*100)}%</span>}
                    {s.multihit && <span>×{s.multihit}</span>}
                  </div>
                </div>;
              })}
            </div>
          </div>
        ))}

        <div style={{ marginTop:24, display:'flex', gap:10, justifyContent:'center' }}>
          <button onClick={onClose} style={{ padding:'10px 24px', background:'#2a2318', border:'1px solid #6b5434', color:'#8a7f6e', fontFamily:"'Cinzel',serif", letterSpacing:2, textTransform:'uppercase', fontSize:12, borderRadius:4, cursor:'pointer' }}>Annuler</button>
          <button disabled={empty} onClick={() => onConfirm(selected)} style={{ padding:'10px 30px', background: empty ? '#2a2318' : 'linear-gradient(180deg, #8b2a1f, #5c1a12)', border:'1px solid #6b5434', color:'#c9a961', fontFamily:"'Cinzel',serif", letterSpacing:2, textTransform:'uppercase', fontSize:12, borderRadius:4, cursor: empty ? 'not-allowed' : 'pointer', opacity: empty ? 0.5 : 1 }}>Valider le grimoire</button>
        </div>
      </Panel>
    </div>
  </div>;
}

// =====================================================================
// === TEAM SCREEN ======================================================
// =====================================================================

function TeamScreen({ characters, inventory, onUpdate, onBack, onBattles, onShop, onInventory, selectedIdx, setSelectedIdx, gold, onCheat, onOpenSpellbook, battlesSinceShopRefresh, shopStock }) {
  const char = characters[selectedIdx];
  const stats = char ? computeCharStats(char) : null;
  const [slotPicker, setSlotPicker] = useState(null);
  const [tab, setTab] = useState('equip'); // equip | spells | skills

  const updateChar = (updater) => onUpdate(characters.map((c, i) => i === selectedIdx ? updater(c) : c));

  const equip = (slot, itemId) => {
    updateChar(c => {
      const eq = { ...c.equipment, [slot]: itemId };
      if (slot === 'weapon1' && itemId) {
        const w = WEAPONS[itemId];
        if (w && w.hands === 2) eq.weapon2 = null;
      }
      if (slot === 'weapon2' && itemId) {
        const w = WEAPONS[itemId];
        if (w && w.hands === 2) eq.weapon1 = null;
      }
      if (slot === 'weapon2' && itemId && eq.weapon1) {
        const w1 = WEAPONS[eq.weapon1];
        if (w1?.hands === 2) eq.weapon1 = null;
      }
      return { ...c, equipment: eq };
    });
    setSlotPicker(null);
  };

  if (!char) return null;
  const cls = CLASSES[char.class];
  const needXp = char.level < 20 ? totalXpForLevel(char.level + 1) - (char.xp || 0) : 0;

  return <div style={{ padding:20, maxWidth:1400, margin:'0 auto' }}>
    <ScreenHeader title="Votre compagnie" subtitle={`Or : ${gold} · ${characters.length} héros · Inventaire : ${inventory.length}`} right={<div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
      <HeaderButton onClick={onBack}>← Menu</HeaderButton>
      <HeaderButton onClick={onInventory}>🎒 Inventaire</HeaderButton>
      <HeaderButton onClick={onShop}>
        🛒 Boutique {shopStock?.length > 0 && <span style={{ marginLeft:4, fontSize:9, color:'#6ba85e' }}>({shopStock.length})</span>}
      </HeaderButton>
      <HeaderButton primary onClick={onBattles}>Batailles →</HeaderButton>
    </div>} />

    <div style={{ display:'grid', gridTemplateColumns:'280px 1fr', gap:20 }}>
      {/* Left: character list */}
      <div>
        <SectionTitle>Héros</SectionTitle>
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {characters.map((c, i) => {
            const selected = i === selectedIdx;
            return <div key={c.id} onClick={() => setSelectedIdx(i)} style={{ padding:10, background: selected ? 'rgba(201,169,97,0.12)' : '#1a140e', border:`1px solid ${selected ? '#c9a961' : '#3a2e20'}`, borderRadius:4, cursor:'pointer', display:'flex', gap:10, alignItems:'center' }}>
              <div style={{ width:44, height:44, borderRadius:'50%', border:`2px solid ${CLASSES[c.class].color}`, background:`url(${c.portrait}) center/cover`, flexShrink:0 }} />
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ color:'#c9a961', fontFamily:"'Cinzel',serif", fontSize:13, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{c.name}</div>
                <div style={{ color:'#8a7f6e', fontSize:11, fontFamily:"'Crimson Text',serif" }}>Niv. {c.level} · {CLASSES[c.class].name}</div>
                <div style={{ marginTop:3 }}><XpBar char={c} /></div>
              </div>
            </div>;
          })}
        </div>
      </div>

      {/* Right: character details */}
      <div>
        <Panel>
          <div style={{ display:'grid', gridTemplateColumns:'180px 1fr', gap:20 }}>
            <div style={{ textAlign:'center' }}>
              <div style={{ width:160, height:160, margin:'0 auto', borderRadius:'50%', border:`4px solid ${cls.color}`, background:`url(${char.portrait}) center/cover`, boxShadow:`0 0 20px ${cls.color}33` }} />
              <div style={{ marginTop:8, fontFamily:"'Cinzel',serif", color:'#c9a961', fontSize:18 }}>{char.name}</div>
              <div style={{ color:'#8a7f6e', fontFamily:"'Crimson Text',serif", fontStyle:'italic' }}>Niveau {char.level} · {cls.name}</div>
              <div style={{ marginTop:8, fontSize:11, color:'#8a7f6e' }}>
                {char.level < 20 ? `${needXp} XP au niv. ${char.level + 1}` : 'Niveau max'}
              </div>
              <button onClick={() => onCheat(selectedIdx)} disabled={char.level >= 20} style={{ marginTop:10, padding:'6px 14px', background:char.level >= 20 ? '#2a2318' : 'linear-gradient(180deg, #d4af37, #9e7f1e)', border:'1px solid #6b5434', color:char.level >= 20 ? '#6b5c44' : '#1a140e', borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:11, letterSpacing:1, textTransform:'uppercase', cursor:char.level >= 20 ? 'not-allowed' : 'pointer', display:'flex', alignItems:'center', gap:6, margin:'10px auto 0' }}>
                <Sparkles size={12} /> Cheat : +1 niveau
              </button>
            </div>
            <div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:8, marginBottom:8 }}>
                <StatChip icon="❤️" label="PV" value={stats.maxHp} color="#c0392b" />
                <StatChip icon="💧" label="PM" value={stats.maxMp} color="#4a6db8" />
                <StatChip icon="🛡️" label="CA" value={stats.ac} color="#d4af37" />
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(4, 1fr)', gap:6, marginBottom:14 }}>
                {STAT_KEYS.map(k => {
                  const val = stats[k];
                  const m = stats.mods[k];
                  return <div key={k} style={{ padding:6, background:'#1a140e', border:'1px solid #3a2e20', borderRadius:3, textAlign:'center' }}>
                    <div style={{ fontSize:9, color:'#6b5c44', fontFamily:"'Cinzel',serif", letterSpacing:1 }}>{STAT_SHORT[k]}</div>
                    <div style={{ fontSize:18, color:'#c9a961', fontFamily:"'Cinzel',serif" }}>{val}</div>
                    <div style={{ fontSize:10, color: m >= 0 ? '#5ba85e' : '#c0392b', fontFamily:"'Cinzel',serif" }}>{m >= 0 ? '+' : ''}{m}</div>
                  </div>;
                })}
              </div>

              {/* Tabs */}
              <div style={{ display:'flex', borderBottom:'1px solid #3a2e20', marginBottom:12 }}>
                <TabBtn active={tab === 'equip'} onClick={() => setTab('equip')} icon={<Shield size={12} />}>Équipement</TabBtn>
                {cls.magic ? (
                  <TabBtn active={tab === 'spells'} onClick={() => setTab('spells')} icon={<Wand2 size={12} />}>Sorts</TabBtn>
                ) : (
                  <TabBtn active={tab === 'skills'} onClick={() => setTab('skills')} icon={<Award size={12} />}>Compétences</TabBtn>
                )}
              </div>

              {tab === 'equip' && <div>
                <SectionTitle small>Équipement</SectionTitle>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(2, 1fr)', gap:6 }}>
                  <EquipSlot label="Arme 1" item={char.equipment.weapon1 ? WEAPONS[char.equipment.weapon1] : null} onClick={() => setSlotPicker('weapon1')} weapon />
                  <EquipSlot label="Arme 2" item={char.equipment.weapon2 ? WEAPONS[char.equipment.weapon2] : null} onClick={() => setSlotPicker('weapon2')} weapon disabled={char.equipment.weapon1 && WEAPONS[char.equipment.weapon1]?.hands === 2} />
                  <EquipSlot label="Casque" item={char.equipment.helm ? ARMOR[char.equipment.helm] : null} onClick={() => setSlotPicker('helm')} />
                  <EquipSlot label="Armure" item={char.equipment.armor ? ARMOR[char.equipment.armor] : null} onClick={() => setSlotPicker('armor')} />
                  <EquipSlot label="Gants" item={char.equipment.gloves ? ARMOR[char.equipment.gloves] : null} onClick={() => setSlotPicker('gloves')} />
                  <EquipSlot label="Pantalon" item={char.equipment.pants ? ARMOR[char.equipment.pants] : null} onClick={() => setSlotPicker('pants')} />
                  <EquipSlot label="Bottes" item={char.equipment.boots ? ARMOR[char.equipment.boots] : null} onClick={() => setSlotPicker('boots')} />
                </div>
              </div>}

              {tab === 'spells' && cls.magic && (() => {
                const maxSpells = getMaxSpells(char.level);
                const known = char.knownSpells || [];
                const underCapacity = known.length < maxSpells;
                return <div>
                  <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10, flexWrap:'wrap' }}>
                    <div style={{ flex:1, minWidth:180 }}>
                      <div style={{ fontFamily:"'Cinzel',serif", color:'#c9a961', fontSize:13, letterSpacing:2 }}>GRIMOIRE — {known.length} / {maxSpells} SORTS</div>
                      <div style={{ fontSize:10, color:'#6b5c44', fontFamily:"'Crimson Text',serif", fontStyle:'italic' }}>
                        Tier actuel : {tierUnlocked(char.level)} · Prochain tier : {tierUnlocked(char.level) >= 6 ? 'Max' : `niv. ${TIER_UNLOCK_LEVELS[tierUnlocked(char.level)+1]}`}
                        {char.level < 20 && ` · +1 slot au niv. ${Math.min(20, char.level + 1)}`}
                      </div>
                    </div>
                    <button onClick={() => onOpenSpellbook(selectedIdx)} style={{ position:'relative', padding:'8px 16px', background: underCapacity ? 'linear-gradient(180deg, #8b2a1f, #5c1a12)' : 'linear-gradient(180deg, #2a2318, #1a140e)', border:'1px solid #6b5434', color:'#c9a961', borderRadius:4, fontFamily:"'Cinzel',serif", fontSize:11, letterSpacing:2, textTransform:'uppercase', cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                      <BookOpen size={14} /> Éditer le grimoire
                      {underCapacity && <span style={{ position:'absolute', top:-6, right:-6, background:'#e74c3c', color:'#fff', borderRadius:'50%', width:20, height:20, display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700 }}>!</span>}
                    </button>
                  </div>
                  <SectionTitle small>Cantrips (gratuits, permanents)</SectionTitle>
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(200px, 1fr))', gap:6, marginBottom:14 }}>
                    {getCantripsForClass(char.class).map(s => <SpellCard key={s.id} spell={s} />)}
                  </div>
                  <SectionTitle small>Sorts mémorisés</SectionTitle>
                  {known.length === 0 && <div style={{ color:'#6b5c44', fontStyle:'italic', fontFamily:"'Crimson Text',serif", fontSize:12, padding:10 }}>Aucun sort mémorisé. Ouvrez votre grimoire pour en choisir.</div>}
                  {(() => {
                    const byTier = {};
                    for (const id of known) {
                      const pool = char.class === 'mage' ? MAGE_SPELLS : HEALER_SPELLS;
                      const s = pool[id];
                      if (s) { (byTier[s.tier] = byTier[s.tier] || []).push(s); }
                    }
                    return [1,2,3,4,5,6].map(t => byTier[t] ? <div key={t} style={{ marginBottom:10 }}>
                      <div style={{ fontSize:11, color: SPELL_TIER_COLORS[t], fontFamily:"'Cinzel',serif", letterSpacing:2, marginBottom:4 }}>TIER {t}</div>
                      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(200px, 1fr))', gap:6 }}>
                        {byTier[t].map(s => <SpellCard key={s.id} spell={s} />)}
                      </div>
                    </div> : null);
                  })()}
                </div>;
              })()}

              {tab === 'skills' && !cls.magic && <div>
                <SectionTitle small>Compétences débloquées</SectionTitle>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(200px, 1fr))', gap:6 }}>
                  {getPhysicalSkills(char.class, char.level).map(s => <SpellCard key={s.id} spell={s} />)}
                </div>
                <div style={{ marginTop:10, fontSize:11, color:'#6b5c44', fontStyle:'italic', fontFamily:"'Crimson Text',serif" }}>
                  {char.level < 20 ? `Prochaine compétence au niveau ${char.level + 1}` : 'Toutes les compétences débloquées.'}
                </div>
              </div>}
            </div>
          </div>
        </Panel>
      </div>
    </div>

    {slotPicker && <SlotPickerModal slot={slotPicker} char={char} inventory={inventory} allCharacters={characters} onPick={(id) => equip(slotPicker, id)} onClose={() => setSlotPicker(null)} />}
  </div>;
}

function TabBtn({ children, active, onClick, icon }) {
  return <button onClick={onClick} style={{ padding:'8px 14px', background:'transparent', border:'none', borderBottom: active ? '2px solid #c9a961' : '2px solid transparent', color: active ? '#c9a961' : '#6b5c44', fontFamily:"'Cinzel',serif", fontSize:11, letterSpacing:2, textTransform:'uppercase', cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>{icon}{children}</button>;
}

function SpellCard({ spell }) {
  const tierColor = spell.tier ? SPELL_TIER_COLORS[spell.tier] : '#5ba85e';
  return <div style={{ padding:8, background:'#1a140e', border:`1px solid ${spell.cantrip ? '#3a4a2e' : tierColor+'55'}`, borderRadius:4 }}>
    <div style={{ display:'flex', alignItems:'center', gap:6 }}>
      <span style={{ fontSize:18 }}>{spell.icon}</span>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontFamily:"'Cinzel',serif", color:'#c9a961', fontSize:12, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{spell.name}</div>
        <div style={{ fontSize:10, color:'#6b5c44' }}>
          {spell.cantrip ? 'Cantrip · gratuit' : spell.mpCost > 0 ? `${spell.mpCost} PM` : 'Gratuit'}
          {spell.unlockLvl && spell.unlockLvl > 1 && !spell.tier && ` · Niv.${spell.unlockLvl}`}
          {spell.bonusAction && ' · BONUS'}
        </div>
      </div>
    </div>
    <div style={{ fontSize:10, color:'#8a7f6e', fontFamily:"'Crimson Text',serif", fontStyle:'italic', marginTop:4 }}>{spell.desc}</div>
  </div>;
}

function StatChip({ icon, label, value, color = '#c9a961' }) {
  return <div style={{ padding:6, background:'#1a140e', border:'1px solid #3a2e20', borderRadius:3, display:'flex', alignItems:'center', gap:6 }}>
    <span>{icon}</span>
    <div>
      <div style={{ fontSize:9, color:'#6b5c44', fontFamily:"'Cinzel',serif", letterSpacing:1 }}>{label}</div>
      <div style={{ fontSize:14, color, fontFamily:"'Cinzel',serif" }}>{value}</div>
    </div>
  </div>;
}

function EquipSlot({ label, item, onClick, weapon, disabled }) {
  return <div onClick={disabled ? undefined : onClick} style={{ padding:8, background: disabled ? '#14100a' : '#1a140e', border:`1px solid ${item ? TIER_COLORS[item.tier] + '99' : '#3a2e20'}`, borderRadius:4, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1, minHeight:48, display:'flex', alignItems:'center', gap:8 }}>
    <div style={{ fontSize:20 }}>{item?.icon || '▫️'}</div>
    <div style={{ flex:1, minWidth:0 }}>
      <div style={{ fontSize:9, color:'#6b5c44', fontFamily:"'Cinzel',serif", letterSpacing:1 }}>{label}</div>
      <div style={{ fontSize:12, color: item ? TIER_COLORS[item.tier] : '#6b5c44', fontFamily:"'Cinzel',serif", overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item?.name || '— Vide —'}</div>
    </div>
  </div>;
}

function SlotPickerModal({ slot, char, inventory, onPick, onClose, allCharacters }) {
  const cls = CLASSES[char.class];
  // Compter combien d'instances de chaque id existent dans l'inventaire
  const inventoryCounts = {};
  for (const id of inventory) inventoryCounts[id] = (inventoryCounts[id] || 0) + 1;
  // Compter combien sont équipées par D'AUTRES héros (pas celui qu'on édite)
  const equippedByOthers = {};
  for (const c of (allCharacters || [])) {
    if (c.id === char.id) continue;
    for (const eqSlot of ['helm','armor','gloves','boots','pants','weapon1','weapon2']) {
      const eqId = c.equipment?.[eqSlot];
      if (eqId) equippedByOthers[eqId] = (equippedByOthers[eqId] || 0) + 1;
    }
  }

  const isAvailable = (id) => (inventoryCounts[id] || 0) > (equippedByOthers[id] || 0);

  // Déterminer la catégorie d'armure pour un item (si applicable)
  const armorCatFor = (armorItem) => armorItem.armorType; // light/medium/heavy, undefined pour casque/gants/etc.

  let items = [];
  if (slot === 'weapon1' || slot === 'weapon2') {
    const uniqueIds = [...new Set(inventory)];
    items = uniqueIds.filter(id => {
      const w = WEAPONS[id];
      if (!w) return false;
      // Vérif proficience d'arme (inclut 'shield' pour les boucliers si la classe les maîtrise)
      if (!cls.weaponProfs.includes(w.type)) return false;
      // Ne pas montrer si déjà dans l'autre slot d'armes du même perso (sauf si on en a 2 exemplaires)
      const otherWeaponSlot = slot === 'weapon1' ? 'weapon2' : 'weapon1';
      if (char.equipment[otherWeaponSlot] === id && (inventoryCounts[id] || 0) < 2 + (equippedByOthers[id] || 0)) {
        return false;
      }
      return isAvailable(id);
    }).map(id => WEAPONS[id]);
  } else {
    const uniqueIds = [...new Set(inventory)];
    items = uniqueIds.filter(id => {
      const a = ARMOR[id];
      if (!a || a.slot !== slot) return false;
      // Vérif proficience d'armure pour le slot torse
      if (slot === 'armor' && a.armorType && !cls.armorProfs.includes(a.armorType)) return false;
      return isAvailable(id);
    }).map(id => ARMOR[id]);
  }
  const currentId = char.equipment[slot];
  return <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', zIndex:100, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
    <Panel style={{ maxWidth:600, width:'100%', maxHeight:'80vh', overflowY:'auto' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
        <SectionTitle>Équiper : {slot}</SectionTitle>
        <button onClick={onClose} style={{ background:'none', border:'none', color:'#8a7f6e', cursor:'pointer' }}><X size={18} /></button>
      </div>
      {currentId && <div onClick={() => onPick(null)} style={{ padding:10, border:'1px dashed #6b2d2d', borderRadius:4, cursor:'pointer', color:'#c88', textAlign:'center', fontFamily:"'Cinzel',serif", fontSize:12, marginBottom:8 }}>Déséquiper</div>}
      {items.length === 0 && <div style={{ color:'#6b5c44', textAlign:'center', padding:20, fontStyle:'italic', fontFamily:"'Crimson Text',serif" }}>Aucun objet disponible (les autres en sont peut-être déjà équipés).</div>}
      <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
        {items.map(it => {
          const total = inventoryCounts[it.id] || 0;
          const used = equippedByOthers[it.id] || 0;
          const free = total - used;
          return <div key={it.id} onClick={() => onPick(it.id)} style={{ padding:8, border:`1px solid ${TIER_COLORS[it.tier]}66`, borderRadius:4, cursor:'pointer', background: currentId === it.id ? 'rgba(201,169,97,0.1)' : '#1a140e' }}>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <div style={{ fontSize:20 }}>{it.icon}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontFamily:"'Cinzel',serif", color:TIER_COLORS[it.tier], fontSize:13 }}>{it.name} <span style={{ fontSize:9, color:'#6b5c44' }}>[{TIER_NAMES[it.tier]}]</span>{total > 1 && <span style={{ fontSize:9, color:'#8a7f6e', marginLeft:6 }}>× {free} dispo</span>}</div>
                <div style={{ fontSize:11, color:'#8a7f6e', fontFamily:"'Crimson Text',serif" }}>{itemStatsSummary(it)}</div>
              </div>
            </div>
          </div>;
        })}
      </div>
    </Panel>
  </div>;
}

function itemStatsSummary(item) {
  const parts = [];
  // Armes : dés de dégâts + enchantement
  if (item.dmg) {
    const enchant = item.enchant ? (item.enchant >= 0 ? `+${item.enchant}` : `${item.enchant}`) : '';
    parts.push(`⚔️ ${item.dmg.dice}d${item.dmg.sides}${enchant ? ` ${enchant}` : ''}`);
    if (item.finesse) parts.push('finesse (DEX)');
    if (item.magic) parts.push('magie (INT)');
    if (item.element && item.element !== 'neutral') {
      const elemIcon = { fire:'🔥', ice:'❄️', poison:'☠️', lightning:'⚡', holy:'✨' }[item.element] || '';
      parts.push(`${elemIcon} ${item.element}`);
    }
    if (item.hands === 2) parts.push('2 mains');
  }
  // Dés bonus de l'arme (élémentaire, ex flame_dagger +1d4 feu)
  if (item.bonusDice?.length) {
    for (const bd of item.bonusDice) {
      const elemIcon = item.element ? ({ fire:'🔥', ice:'❄️', poison:'☠️', lightning:'⚡' }[item.element] || '✦') : '✦';
      parts.push(`${elemIcon} +${bd.dice}d${bd.sides}`);
    }
  }
  // Boucliers
  if (item.shieldBonus) parts.push(`🛡️ CA +${item.shieldBonus}${item.enchant ? ` +${item.enchant} ench.` : ''}`);
  // Armures de torse
  if (item.armorType) {
    const caBase = { light:'11+DEX', medium:'14+min(DEX,2)', heavy:'17' }[item.armorType];
    const typeNames = { light:'Légère', medium:'Moyenne', heavy:'Lourde' };
    parts.push(`🛡️ ${typeNames[item.armorType]} (CA ${caBase})${item.enchant ? ` +${item.enchant}` : ''}`);
  }
  // Pièces avec bonus CA
  if (item.acBonus) parts.push(`🛡️ CA +${item.acBonus}`);
  // Bonus de stat
  if (item.statBonus) {
    for (const k of Object.keys(item.statBonus)) parts.push(`+${item.statBonus[k]} ${STAT_SHORT[k] || k.toUpperCase()}`);
  }
  // Résistances élémentaires
  if (item.resist) {
    for (const e of Object.keys(item.resist)) {
      const pct = Math.round(item.resist[e] * 100);
      parts.push(`${pct >= 0 ? '🛡️' : '⚠️'} ${e} ${pct >= 0 ? '+' : ''}${pct}%`);
    }
  }
  return parts.join(' · ') || '—';
}

// =====================================================================
// === BATTLES SCREEN ===================================================
// =====================================================================

function BattlesScreen({ clearedBattles, characters, onSelect, onBack }) {
  const maxUnlocked = Math.min(BATTLES.length, clearedBattles.length + 1);
  return <div style={{ padding:20, maxWidth:1200, margin:'0 auto' }}>
    <ScreenHeader title="Batailles" subtitle={`${clearedBattles.length} / ${BATTLES.length} vaincues`} right={<HeaderButton onClick={onBack}>← Retour</HeaderButton>} />
    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))', gap:10 }}>
      {BATTLES.map((b, i) => {
        const unlocked = i < maxUnlocked;
        const cleared = clearedBattles.includes(b.id);
        return <div key={b.id} onClick={unlocked ? () => onSelect(b) : undefined} style={{ padding:12, background: unlocked ? (cleared ? 'rgba(91,168,94,0.08)' : '#1a140e') : '#14100a', border:`1px solid ${cleared ? '#5ba85e55' : unlocked ? '#3a2e20' : '#2a241c'}`, borderRadius:4, cursor: unlocked ? 'pointer' : 'not-allowed', opacity: unlocked ? 1 : 0.4 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6 }}>
            <div style={{ fontFamily:"'Cinzel',serif", color:cleared ? '#5ba85e' : '#c9a961', fontSize:14 }}>#{b.id} {b.name}</div>
            {cleared && <span style={{ fontSize:14 }}>✓</span>}
          </div>
          <div style={{ fontSize:11, color:'#8a7f6e', fontFamily:"'Crimson Text',serif", fontStyle:'italic', marginBottom:6 }}>Niv. recommandé : {b.recLvl}</div>
          <div style={{ display:'flex', gap:4, flexWrap:'wrap' }}>
            {b.enemies.map((eid, idx) => <span key={idx} style={{ fontSize:20 }}>{ENEMIES[eid].icon}</span>)}
          </div>
          <div style={{ marginTop:6, fontSize:10, color:'#6b5c44', fontFamily:"'Crimson Text',serif" }}>💰 {b.rewards.gold} · 🎁 {b.rewards.items.length} objets</div>
        </div>;
      })}
    </div>
  </div>;
}

// =====================================================================
// === SHOP SCREEN ======================================================
// =====================================================================

function ShopScreen({ shopStock, setShopStock, gold, setGold, inventory, setInventory, characters, battlesSinceShopRefresh, onBack }) {
  const [tab, setTab] = useState('buy'); // 'buy' | 'sell'
  const remainingBeforeRefresh = Math.max(0, 3 - (battlesSinceShopRefresh || 0));

  const buyItem = (entry, idx) => {
    if (gold < entry.price) return;
    setGold(g => g - entry.price);
    setInventory(inv => [...inv, entry.id]);
    setShopStock(stock => stock.filter((_, i) => i !== idx));
  };

  // Items équipés par les personnages : on ne peut pas vendre un item équipé
  const equippedIds = new Set();
  for (const c of (characters || [])) {
    for (const slot of ['helm','armor','gloves','boots','pants','weapon1','weapon2']) {
      const eq = c.equipment?.[slot];
      if (eq) equippedIds.add(eq);
    }
  }
  // Compte chaque item dans l'inventaire et combien sont équipés
  const itemCounts = {};
  for (const id of (inventory || [])) itemCounts[id] = (itemCounts[id] || 0) + 1;
  const equippedCounts = {};
  for (const id of equippedIds) {
    let n = 0;
    for (const c of (characters || [])) {
      for (const slot of ['helm','armor','gloves','boots','pants','weapon1','weapon2']) {
        if (c.equipment?.[slot] === id) n++;
      }
    }
    equippedCounts[id] = n;
  }

  // Liste les items vendables : les exemplaires non-équipés
  const sellableEntries = Object.keys(itemCounts).map(id => {
    const total = itemCounts[id];
    const equipped = equippedCounts[id] || 0;
    const free = total - equipped;
    if (free <= 0) return null;
    const item = WEAPONS[id] || ARMOR[id];
    if (!item) return null;
    const sellPrice = Math.max(1, Math.floor(itemBasePrice(item) * 0.5));
    return { id, item, free, sellPrice };
  }).filter(Boolean);

  const sellItem = (id, sellPrice) => {
    // Retire UN exemplaire (le premier non équipé) de l'inventaire
    setInventory(inv => {
      const newInv = [...inv];
      // On ne sait pas distinguer les exemplaires équipés des autres dans l'inventaire (ils sont juste des IDs).
      // Comme inventory contient TOUS les items (équipés + libres), on retire juste un id.
      const idx = newInv.lastIndexOf(id);
      if (idx >= 0) newInv.splice(idx, 1);
      return newInv;
    });
    setGold(g => g + sellPrice);
  };

  return <div style={{ padding:20, maxWidth:1200, margin:'0 auto' }}>
    <ScreenHeader title="Boutique" subtitle={`Or : ${gold} · Rotation dans ${remainingBeforeRefresh} combat${remainingBeforeRefresh > 1 ? 's' : ''}`} right={<HeaderButton onClick={onBack}>← Retour</HeaderButton>} />
    {/* Onglets Acheter / Vendre */}
    <div style={{ display:'flex', gap:0, marginBottom:14, borderBottom:'1px solid #3a2e20' }}>
      {[['buy','🛒 Acheter'], ['sell','💰 Vendre']].map(([k, lab]) => (
        <button key={k} onClick={() => setTab(k)} style={{
          padding:'10px 24px',
          background: tab === k ? '#2a2318' : 'transparent',
          border:'none',
          borderBottom: tab === k ? '2px solid #c9a961' : '2px solid transparent',
          color: tab === k ? '#c9a961' : '#6b5c44',
          fontFamily:"'Cinzel',serif", fontSize:13, letterSpacing:2, textTransform:'uppercase',
          cursor:'pointer',
        }}>{lab}</button>
      ))}
    </div>

    {tab === 'buy' && (
      shopStock.length === 0 ? (
        <Panel style={{ textAlign:'center', padding:40 }}>
          <div style={{ fontSize:60, marginBottom:14 }}>🏚️</div>
          <div style={{ fontFamily:"'Crimson Text',serif", fontStyle:'italic', color:'#8a7f6e', fontSize:15 }}>La boutique est vide. Revenez après quelques combats.</div>
        </Panel>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(290px, 1fr))', gap:10 }}>
          {shopStock.map((entry, i) => {
            const item = WEAPONS[entry.id] || ARMOR[entry.id];
            if (!item) return null;
            const canAfford = gold >= entry.price;
            return <div key={i} style={{ padding:12, background:'#1a140e', border:`2px solid ${TIER_COLORS[item.tier]}66`, borderRadius:4, display:'flex', flexDirection:'column', gap:6 }}>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ fontSize:28 }}>{item.icon}</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontFamily:"'Cinzel',serif", color:TIER_COLORS[item.tier], fontSize:14 }}>{item.name}</div>
                  <div style={{ fontSize:10, color:'#6b5c44', fontFamily:"'Crimson Text',serif", fontStyle:'italic' }}>{TIER_NAMES[item.tier]} · {item.slot || item.type || ''}</div>
                </div>
              </div>
              <div style={{ fontSize:11, color:'#8a7f6e', fontFamily:"'Crimson Text',serif", minHeight:30 }}>{itemStatsSummary(item)}</div>
              <button onClick={() => buyItem(entry, i)} disabled={!canAfford} style={{ marginTop:4, padding:'8px', background: canAfford ? 'linear-gradient(180deg, #8b6a1f, #5c4a12)' : '#2a2318', border:`1px solid ${canAfford ? '#c9a961' : '#4a3829'}`, color: canAfford ? '#c9a961' : '#5d5547', borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:12, letterSpacing:2, textTransform:'uppercase', cursor: canAfford ? 'pointer' : 'not-allowed', opacity: canAfford ? 1 : 0.55 }}>
                💰 {entry.price} or {!canAfford && '(insuffisant)'}
              </button>
            </div>;
          })}
        </div>
      )
    )}

    {tab === 'sell' && (
      sellableEntries.length === 0 ? (
        <Panel style={{ textAlign:'center', padding:40 }}>
          <div style={{ fontSize:60, marginBottom:14 }}>📦</div>
          <div style={{ fontFamily:"'Crimson Text',serif", fontStyle:'italic', color:'#8a7f6e', fontSize:15 }}>Aucun objet vendable. Tous vos items sont équipés ou votre sac est vide.</div>
        </Panel>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(290px, 1fr))', gap:10 }}>
          {sellableEntries.map(({ id, item, free, sellPrice }) => (
            <div key={id} style={{ padding:12, background:'#1a140e', border:`2px solid ${TIER_COLORS[item.tier]}66`, borderRadius:4, display:'flex', flexDirection:'column', gap:6 }}>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ fontSize:28 }}>{item.icon}</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontFamily:"'Cinzel',serif", color:TIER_COLORS[item.tier], fontSize:14 }}>{item.name}{free > 1 ? <span style={{ fontSize:10, color:'#c9a961', marginLeft:6 }}>× {free}</span> : null}</div>
                  <div style={{ fontSize:10, color:'#6b5c44', fontFamily:"'Crimson Text',serif", fontStyle:'italic' }}>{TIER_NAMES[item.tier]} · {item.slot || item.type || ''}</div>
                </div>
              </div>
              <div style={{ fontSize:11, color:'#8a7f6e', fontFamily:"'Crimson Text',serif", minHeight:30 }}>{itemStatsSummary(item)}</div>
              <button onClick={() => sellItem(id, sellPrice)} style={{ marginTop:4, padding:'8px', background:'linear-gradient(180deg, #4a6b3e, #2c4524)', border:'1px solid #6ba85e', color:'#c9efb4', borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:12, letterSpacing:2, textTransform:'uppercase', cursor:'pointer' }}>
                💰 Vendre {sellPrice} or
              </button>
            </div>
          ))}
        </div>
      )
    )}
  </div>;
}

// Prix de base d'un item (utilisé pour fixer le prix d'achat ET de vente).
// Doit être déterministe (PAS aléatoire) pour que la vente reste cohérente.
function itemBasePrice(item) {
  return { 1: 30, 2: 90, 3: 240, 4: 600 }[item.tier] || 50;
}

// =====================================================================
// === INVENTORY SCREEN =================================================
// =====================================================================

function InventoryScreen({ inventory, characters, onBack }) {
  // Grouper les items par type/slot : Armes, Casque, Armure, Gants, Bottes, Pantalon.
  const groups = {
    weapons: { label:'Armes', items:[] },
    helm:    { label:'Casques', items:[] },
    armor:   { label:'Armures', items:[] },
    gloves:  { label:'Gants', items:[] },
    boots:   { label:'Bottes', items:[] },
    pants:   { label:'Pantalons', items:[] },
  };
  // Compter les occurrences pour afficher les doublons agrégés
  const counts = {};
  for (const id of inventory) counts[id] = (counts[id] || 0) + 1;
  const uniqueIds = Object.keys(counts);
  for (const id of uniqueIds) {
    const w = WEAPONS[id], a = ARMOR[id];
    if (w) groups.weapons.items.push({ id, item:w, count:counts[id] });
    else if (a && groups[a.slot]) groups[a.slot].items.push({ id, item:a, count:counts[id] });
  }

  // Qui a équipé quoi : map itemId → [names]
  const equippedBy = {};
  for (const c of (characters || [])) {
    for (const slot of ['helm','armor','gloves','boots','pants','weapon1','weapon2']) {
      const eqId = c.equipment?.[slot];
      if (eqId) (equippedBy[eqId] = equippedBy[eqId] || []).push(c.name);
    }
  }

  const totalItems = inventory.length;

  return <div style={{ padding:20, maxWidth:1200, margin:'0 auto' }}>
    <ScreenHeader title="Inventaire" subtitle={`${totalItems} objet${totalItems > 1 ? 's' : ''} · ${uniqueIds.length} pièce${uniqueIds.length > 1 ? 's' : ''} unique${uniqueIds.length > 1 ? 's' : ''}`} right={<HeaderButton onClick={onBack}>← Retour</HeaderButton>} />

    {totalItems === 0 && <Panel style={{ textAlign:'center', padding:40 }}>
      <div style={{ fontSize:60, marginBottom:14 }}>🎒</div>
      <div style={{ fontFamily:"'Crimson Text',serif", fontStyle:'italic', color:'#8a7f6e', fontSize:15 }}>Votre sac est vide. Gagnez des combats ou visitez la boutique pour accumuler du butin.</div>
    </Panel>}

    {Object.entries(groups).map(([key, g]) => g.items.length > 0 && (
      <div key={key} style={{ marginBottom:18 }}>
        <SectionTitle>{g.label} ({g.items.length})</SectionTitle>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(300px, 1fr))', gap:8 }}>
          {g.items
            .sort((a,b) => (b.item.tier || 0) - (a.item.tier || 0))
            .map(({ id, item, count }) => {
              const users = equippedBy[id] || [];
              const equippedCount = users.length;
              const free = count - equippedCount;
              return <div key={id} style={{ padding:10, background:'#1a140e', border:`1px solid ${TIER_COLORS[item.tier]}66`, borderRadius:4 }}>
                <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                  <div style={{ fontSize:24 }}>{item.icon}</div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', alignItems:'baseline', gap:6, flexWrap:'wrap' }}>
                      <span style={{ fontFamily:"'Cinzel',serif", color:TIER_COLORS[item.tier], fontSize:13 }}>{item.name}</span>
                      {count > 1 && <span style={{ fontSize:10, color:'#c9a961', background:'#2a2318', padding:'1px 6px', borderRadius:2, fontFamily:"'Cinzel',serif" }}>× {count}</span>}
                      <span style={{ fontSize:9, color:'#6b5c44', fontFamily:"'Cinzel',serif" }}>[{TIER_NAMES[item.tier]}]</span>
                    </div>
                    <div style={{ fontSize:11, color:'#8a7f6e', fontFamily:"'Crimson Text',serif", marginTop:2 }}>{itemStatsSummary(item)}</div>
                  </div>
                </div>
                {users.length > 0 && <div style={{ marginTop:6, fontSize:10, color:'#6ba85e', fontFamily:"'Crimson Text',serif", fontStyle:'italic' }}>
                  ✓ Équipé par : {users.join(', ')}{free > 0 && ` · ${free} libre${free > 1 ? 's' : ''}`}
                </div>}
                {users.length === 0 && <div style={{ marginTop:6, fontSize:10, color:'#6b5c44', fontFamily:"'Crimson Text',serif", fontStyle:'italic' }}>
                  En réserve
                </div>}
              </div>;
            })}
        </div>
      </div>
    ))}
  </div>;
}

// =====================================================================
// === COMBAT SCREEN ====================================================
// =====================================================================

// Estime les dégâts min/moyen/max d'un skill sur une cible (ou générique si pas de cible).
// En D&D les dégâts sont la somme de dés + bonus de stat.
function estimateDamage(attacker, skill, target) {
  if (skill.type !== 'physical' && skill.type !== 'magic') return null;
  const mods = attacker.statMods || { str:0, dex:0, con:0, int:0 };
  const w1 = attacker.stats?.weapon1;

  let dice = 0, sides = 0, bonusFixed = 0, statBonus = 0;
  if (skill.type === 'physical') {
    if (skill.dmg) { dice = skill.dmg.dice; sides = skill.dmg.sides; bonusFixed = skill.dmg.bonus || 0; }
    else if (w1?.dmg) { dice = w1.dmg.dice; sides = w1.dmg.sides; bonusFixed = w1.enchant || 0; }
    else { dice = 1; sides = 4; }
    const statKey = getAttackStatKey(attacker, skill);
    statBonus = mods[statKey] || 0;
  } else {
    if (skill.dmg) { dice = skill.dmg.dice; sides = skill.dmg.sides; bonusFixed = skill.dmg.bonus || 0; }
    else { dice = 1; sides = 6; }
    statBonus = mods.int || 0;
    if (w1?.magic && w1.enchant) bonusFixed += w1.enchant;
  }
  if (!dice || !sides) return null;

  // Multiplicateur skill.baseDmg pour les sorts "forts" (ex: Frappe Puissante 1.5×)
  const mult = skill.baseDmg || 1;
  const effDice = Math.max(1, Math.round(dice * mult));

  // Valeurs min / max / moyenne pour les dés de l'arme
  let min = effDice * 1 + bonusFixed + statBonus;
  let max = effDice * sides + bonusFixed + statBonus;
  let avg = Math.round(effDice * (sides + 1) / 2) + bonusFixed + statBonus;
  let critMax = 2 * effDice * sides + bonusFixed + statBonus;
  // Notation lisible : "1d10+3" (arme + stat) puis on ajoute les bonusDice
  let notation = `${effDice}d${sides}`;
  const totalFlat = bonusFixed + statBonus;
  if (totalFlat) notation += (totalFlat >= 0 ? '+' : '') + totalFlat;

  // Dés bonus (sneak_attack 2d6, smite 2d8, etc.)
  if (skill.bonusDice && skill.bonusDice.length) {
    for (const bd of skill.bonusDice) {
      const bMin = bd.dice * 1 + (bd.bonus || 0);
      const bMax = bd.dice * bd.sides + (bd.bonus || 0);
      const bAvg = Math.round(bd.dice * (bd.sides + 1) / 2) + (bd.bonus || 0);
      const bCritMax = 2 * bd.dice * bd.sides + (bd.bonus || 0);
      min += bMin; max += bMax; avg += bAvg; critMax += bCritMax;
      notation += `+${bd.dice}d${bd.sides}` + (bd.bonus ? (bd.bonus >= 0 ? `+${bd.bonus}` : `${bd.bonus}`) : '');
    }
  }
  // Dés bonus de l'arme (élémentaire, ex flame_dagger +1d4 feu)
  const weaponEquipped = attacker.stats?.weapon1;
  if (skill.type === 'physical' && weaponEquipped?.bonusDice?.length) {
    for (const bd of weaponEquipped.bonusDice) {
      const bMin = bd.dice * 1 + (bd.bonus || 0);
      const bMax = bd.dice * bd.sides + (bd.bonus || 0);
      const bAvg = Math.round(bd.dice * (bd.sides + 1) / 2) + (bd.bonus || 0);
      const bCritMax = 2 * bd.dice * bd.sides + (bd.bonus || 0);
      min += bMin; max += bMax; avg += bAvg; critMax += bCritMax;
      notation += `+${bd.dice}d${bd.sides}` + (bd.bonus ? (bd.bonus >= 0 ? `+${bd.bonus}` : `${bd.bonus}`) : '');
    }
  }

  // Atténuation côté cible si connue
  const applyDefScale = (v) => {
    let out = v;
    if (target) {
      if (skill.element) {
        let elemR = (target.stats?.resist?.[skill.element]) || 0;
        const elemBuff = target.buffs?.find(b => b.type === 'elementResist' && b.element === skill.element);
        if (elemBuff) elemR += (elemBuff.value || 0);
        if (elemR) out = out * (1 - elemR);
      }
      // defBuff agit sur la CA uniquement (pas sur les dégâts)
      out = out * (1 - Math.min(0.5, getBuffValue(target, 'allBuff') * 0.2));
      out = out * (1 - Math.min(0.5, getBuffValue(target, 'resistAll')));
      if (hasBuff(target, 'markTarget')) out = out * 1.25;
    }
    if (skill.type === 'physical') out = out * (1 + getBuffValue(attacker, 'atkBuff') + getBuffValue(attacker, 'avatar'));
    else out = out * (1 + getBuffValue(attacker, 'magBuff') + getBuffValue(attacker, 'avatar'));
    out = out * (1 + getBuffValue(attacker, 'allBuff'));
    out = out * (1 - Math.min(0.9, getBuffValue(attacker, 'atkDebuff')));
    return Math.max(1, Math.round(out));
  };
  const multi = skill.multihit || 1;
  return {
    min: applyDefScale(min) * multi,
    max: applyDefScale(max) * multi,
    avg: applyDefScale(avg) * multi,
    crit: applyDefScale(critMax) * multi,
    notation: `${effDice}d${sides}${(bonusFixed + statBonus) >= 0 ? '+' : ''}${bonusFixed + statBonus}`,
  };
}

// Estime la chance de toucher (en %) d'un skill contre une cible.
// Formule D&D : P(hit) = (21 - (AC - toHit)) / 20, plafonné entre 5% et 95%, +5% de nat 20.
function estimateHitChance(attacker, target, skill) {
  if (skill.autoHit) return 100;
  if (skill.type === 'buff' || skill.type === 'heal' || skill.type === 'revive' || skill.type === 'cleanse') return 100;
  const mods = attacker.statMods || { str:0, dex:0, con:0, int:0 };
  const statKey = getAttackStatKey(attacker, skill);
  const statBonus = mods[statKey] || 0;
  const profBonus = 2;
  const weaponEnchant = (attacker.stats?.weapon1?.enchant) || 0;
  const buffBonus = Math.floor(getBuffValue(attacker, 'accBuff') / 5) - Math.floor(getBuffValue(attacker, 'accDebuff') / 5);
  const totalToHit = statBonus + profBonus + weaponEnchant + buffBonus + (skill.toHitBonus || 0);
  const ac = (target.ac || 10) + getBuffValue(target, 'acBuff') - getBuffValue(target, 'acDebuff');
  // Seuil = AC - toHit. On doit rouler >= seuil sur d20.
  const seuil = ac - totalToHit;
  // P(hit) = max(0.05, min(0.95, (21 - seuil) / 20))
  let p = (21 - seuil) / 20;
  p = Math.max(0.05, Math.min(0.95, p));
  return Math.round(p * 100);
}

// Construit un objet preview affichable sur l'UnitCard survolée
function buildPreview(attacker, skill, target, isAlly) {
  if (!attacker || !skill || !target) return null;
  const isBeneficial = isAlly && (skill.type === 'heal' || skill.type === 'buff' || skill.type === 'cleanse' || skill.type === 'revive');
  const isHostile = !isAlly && (skill.type === 'physical' || skill.type === 'magic' || skill.type === 'debuff');
  if (isBeneficial) {
    if (skill.type === 'heal') {
      const intMod = attacker.statMods?.int || 0;
      if (skill.dmg) {
        const minH = skill.dmg.dice + (skill.dmg.bonus || 0) + intMod;
        const maxH = skill.dmg.dice * skill.dmg.sides + (skill.dmg.bonus || 0) + intMod;
        return { mode:'heal', text:`${minH}-${maxH} PV (${skill.dmg.dice}d${skill.dmg.sides}${(skill.dmg.bonus||0)+intMod >= 0 ? '+' : ''}${(skill.dmg.bonus||0)+intMod})` };
      }
      if (skill.healFlat) {
        return { mode:'heal', text:`+${skill.healFlat + intMod} PV` };
      }
      const heal = Math.floor(target.maxHp * (skill.healAmount || 0));
      return { mode:'heal', text:`+${heal} PV` };
    }
    if (skill.type === 'revive') return { mode:'heal', text:`Ressuscite ${Math.round((skill.healAmount||0)*100)}%` };
    if (skill.type === 'buff' || skill.type === 'cleanse') return { mode:'buff', text:'Buff / purge' };
  }
  if (isHostile) {
    const hit = estimateHitChance(attacker, target, skill);
    const dmg = estimateDamage(attacker, skill, target);
    if (!dmg) return { mode:'debuff', hit, text:'Effet négatif' };
    // Crit sur nat 20 en D&D = ~5%
    return { mode:'attack', hit, dmg, crit: 5, notation: dmg.notation };
  }
  return null;
}

function CombatScreen({ battle, heroes, onEnd }) {
  const [heroUnits, setHeroUnits] = useState(() => heroes.map(makeHeroUnit));
  const [enemyUnits, setEnemyUnits] = useState(() => battle.enemies.map((eid, i) => makeEnemyUnit(eid, i)));
  const [turn, setTurn] = useState(0);
  const [currentUnitId, setCurrentUnitId] = useState(null);
  const [log, setLog] = useState([`Combat : ${battle.name}`]);
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [targetingMode, setTargetingMode] = useState(null);
  const [hitPreview, setHitPreview] = useState(null);
  const [hoveredTargetId, setHoveredTargetId] = useState(null);
  const [turnOrder, setTurnOrder] = useState([]);
  const [phase, setPhase] = useState('start');
  const [pendingEnd, setPendingEnd] = useState(null);
  const [extraTurnFlag, setExtraTurnFlag] = useState(false);
  // Feedback visuel : tremblement, flash et nombres flottants
  const [shakeClass, setShakeClass] = useState('');
  const [hitFx, setHitFx] = useState({}); // { unitId: { type:'hit'|'crit'|'heal', dmg, crit, key } }
  const [enemyTargetId, setEnemyTargetId] = useState(null); // héros ciblé par l'ennemi courant

  const allUnits = useMemo(() => [...heroUnits, ...enemyUnits], [heroUnits, enemyUnits]);

  const addLog = (msg) => setLog(prev => [...prev.slice(-50), msg]);

  // Affiche "RATÉ" / "ÉCHEC CRITIQUE" sur l'unité visée
  const triggerMiss = (unitId, isFumble) => {
    const key = Date.now() + Math.random();
    setHitFx(prev => ({ ...prev, [unitId]: { type: isFumble ? 'fumble' : 'miss', key } }));
    setTimeout(() => setHitFx(prev => { const n = { ...prev }; delete n[unitId]; return n; }), 900);
  };
  // Déclenche un feedback visuel de coup sur une unité (flash + damage number + éventuel shake).
  // Appelle shake UNIQUEMENT quand c'est un héros qui se prend des dégâts.
  const triggerHit = (unitId, dmg, isCrit, targetIsHero) => {
    const key = Date.now() + Math.random();
    setHitFx(prev => ({ ...prev, [unitId]: { type: isCrit ? 'crit' : 'hit', dmg, key } }));
    setTimeout(() => setHitFx(prev => { const n = { ...prev }; delete n[unitId]; return n; }), 900);

    if (targetIsHero) {
      // Intensité selon le ratio de PV max
      const unit = [...heroUnits].find(u => u.id === unitId);
      if (unit) {
        const ratio = dmg / unit.maxHp;
        let cls = 'shake-small';
        let dur = 250;
        if (ratio >= 0.30 || isCrit) { cls = 'shake-large'; dur = 550; }
        else if (ratio >= 0.12) { cls = 'shake-medium'; dur = 400; }
        setShakeClass(cls);
        setTimeout(() => setShakeClass(''), dur);
      }
    }
  };

  const triggerHeal = (unitId, amt) => {
    const key = Date.now() + Math.random();
    setHitFx(prev => ({ ...prev, [unitId]: { type: 'heal', dmg: amt, key } }));
    setTimeout(() => setHitFx(prev => { const n = { ...prev }; delete n[unitId]; return n; }), 900);
  };

  // Install a global buff applicator that works via React setters.
  // This is installed for the duration of this combat; one combat at a time.
  useEffect(() => {
    window.__rpgApplyBuff = (unitId, buff) => {
      // Pour les buffs uniques (stack qu'on incrémente, ou refresh durée), on remplace.
      // Sinon on ajoute simplement.
      const replaceableTypes = ['iceStack', 'burn', 'poison', 'stun', 'slow', 'silence', 'invisible', 'taunt'];
      const apply = (u) => {
        if (u.id !== unitId) return u;
        const existing = (u.buffs || []).find(b => b.type === buff.type);
        if (existing && replaceableTypes.includes(buff.type)) {
          // Remplace : conserve la valeur la plus haute, prend la durée la plus longue
          const merged = {
            ...existing,
            value: Math.max(existing.value || 0, buff.value || 0),
            duration: Math.max(existing.duration || 0, buff.duration || 0),
          };
          return { ...u, buffs: u.buffs.map(b => b.type === buff.type ? merged : b) };
        }
        return { ...u, buffs: [...(u.buffs || []), buff] };
      };
      setHeroUnits(prev => prev.map(apply));
      setEnemyUnits(prev => prev.map(apply));
    };
    window.__rpgRemoveBuff = (unitId, type) => {
      const remove = (u) => u.id === unitId ? { ...u, buffs: (u.buffs || []).filter(b => b.type !== type) } : u;
      setHeroUnits(prev => prev.map(remove));
      setEnemyUnits(prev => prev.map(remove));
    };
    return () => { delete window.__rpgApplyBuff; delete window.__rpgRemoveBuff; };
  }, []);

  // État : initiative rolls de chaque unité (id → {roll, mod, total})
  const [initiativeRolls, setInitiativeRolls] = useState({});

  // Build turn order : initiative D&D (1d20 + DEX_mod). Plus haut total = joue en premier.
  // Égalités résolues par DEX_mod, puis pile/face.
  useEffect(() => {
    if (phase === 'start') {
      const rolls = {};
      const units = [...allUnits].filter(u => u.alive);
      for (const u of units) {
        const r = rollD20();
        let mod = 0;
        if (u.statMods?.dex != null) mod = u.statMods.dex;
        else if (u.side === 'enemy') {
          // Approximation pour ennemis : floor(toHit/3) — un ennemi très toughened a un peu de DEX
          mod = Math.floor((u.enemyToHit || 3) / 3);
        }
        rolls[u.id] = { roll: r, mod, total: r + mod };
      }
      setInitiativeRolls(rolls);
      const order = units
        .sort((a, b) => {
          const ra = rolls[a.id], rb = rolls[b.id];
          if (rb.total !== ra.total) return rb.total - ra.total;
          if (rb.mod !== ra.mod) return rb.mod - ra.mod;
          return Math.random() - 0.5; // tie-break aléatoire
        })
        .map(u => u.id);
      setTurnOrder(order);
      setCurrentUnitId(order[0]);
      setTurn(1);
      setPhase('playing');
      addLog(`— Tour 1 — Jets d'initiative :`);
      for (const id of order) {
        const u = units.find(x => x.id === id);
        const r = rolls[id];
        addLog(`  🎲 ${u.name} : ${r.total} (D20: ${r.roll}${r.mod >= 0 ? '+' : ''}${r.mod})`);
      }
    }
  }, [phase]);

  const findUnit = (id) => allUnits.find(u => u.id === id);
  const current = currentUnitId ? findUnit(currentUnitId) : null;

  // Check end conditions
  useEffect(() => {
    if (phase !== 'playing') return;
    const heroAlive = heroUnits.some(u => u.alive);
    const enemyAlive = enemyUnits.some(u => u.alive);
    if (!heroAlive || !enemyAlive) {
      const result = { victory: enemyAlive === false, heroes: heroUnits, enemies: enemyUnits };
      setPhase('ended');
      setPendingEnd(result);
      addLog(result.victory ? '✨ VICTOIRE !' : '💀 DÉFAITE…');
      setTimeout(() => onEnd(result), 1800);
    }
  }, [heroUnits, enemyUnits, phase]);

  const nextTurn = (afterExtra = false) => {
    if (phase !== 'playing') return;
    // End of current unit: tick buffs (poison, burn, durée des effets, régén PM…)
    const tickAndLog = (u) => {
      const ticked = tickBuffs({...u, hasActed:false, hasBonus:false});
      if (ticked._poisonDmg > 0) {
        addLog(`  ☠️ ${u.name} subit ${ticked._poisonDmg} dégâts de poison.`);
        triggerHit(u.id, ticked._poisonDmg, false, u.side === 'hero');
      }
      if (ticked._burnDmg > 0) {
        addLog(`  🔥 ${u.name} subit ${ticked._burnDmg} dégâts de brûlure.`);
        triggerHit(u.id, ticked._burnDmg, false, u.side === 'hero');
      }
      return ticked;
    };
    setHeroUnits(prev => prev.map(u => u.id === currentUnitId ? tickAndLog(u) : u));
    setEnemyUnits(prev => prev.map(u => u.id === currentUnitId ? tickAndLog(u) : u));

    // Check if extraTurn buff on current
    const cur = findUnit(currentUnitId);
    if (!afterExtra && cur && hasBuff(cur, 'extraTurn')) {
      // play again — consume the buff
      setExtraTurnFlag(true);
      setHeroUnits(prev => prev.map(u => u.id === currentUnitId ? {...u, buffs: u.buffs.filter(b => b.type !== 'extraTurn'), hasActed:false, hasBonus:false} : u));
      setEnemyUnits(prev => prev.map(u => u.id === currentUnitId ? {...u, buffs: u.buffs.filter(b => b.type !== 'extraTurn'), hasActed:false, hasBonus:false} : u));
      addLog(`⏳ Le temps se fige — ${cur.name} rejoue !`);
      setSelectedSkill(null); setTargetingMode(null);
      return;
    }

    // Next in order — skip dead / banished
    const order = turnOrder;
    let idx = order.indexOf(currentUnitId);
    let tries = 0;
    let nextId = null;
    while (tries < order.length * 2) {
      idx = (idx + 1) % order.length;
      if (idx === 0) {
        setTurn(t => t + 1);
        addLog(`— Tour ${turn + 1} —`);
      }
      const cand = [...heroUnits, ...enemyUnits].find(u => u.id === order[idx]);
      if (cand && cand.alive && !hasBuff(cand, 'banish')) { nextId = order[idx]; break; }
      tries++;
    }
    setCurrentUnitId(nextId);
    setSelectedSkill(null); setTargetingMode(null);
  };

  // Check stun on current
  useEffect(() => {
    if (!current || phase !== 'playing') return;
    if (hasBuff(current, 'stun') && !hasBuff(current, 'ccImmune')) {
      addLog(`💫 ${current.name} est étourdi.`);
      setTimeout(() => nextTurn(), 700);
    } else if (current.side === 'enemy') {
      setTimeout(() => enemyAction(current), 900);
    }
  }, [currentUnitId]);

  // Enemy AI
  const enemyAction = (enemy) => {
    const aliveHeroes = heroUnits.filter(h => h.alive && !hasBuff(h, 'invisible') && !hasBuff(h, 'banish'));
    const target = aliveHeroes.length ? aliveHeroes.find(h => hasBuff(h, 'taunt')) || aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)] : null;
    if (!target) { nextTurn(); return; }
    // Pick a skill
    const canCast = enemy.skills.filter(sid => {
      const sk = ENEMY_SKILLS[sid];
      if (!sk) return false;
      if (sk.mpCost > enemy.mp) return false;
      if (sk.type === 'magic' && hasBuff(enemy, 'silence')) return false;
      return true;
    });
    const skillId = canCast[Math.floor(Math.random() * canCast.length)] || 'attack';
    const skill = ENEMY_SKILLS[skillId];
    // Télégraphe : afficher la cible (ou toutes si sort de zone) pendant un court instant
    if (skill.target === 'all_enemies') {
      setEnemyTargetId('__ALL__');
    } else {
      setEnemyTargetId(target.id);
    }
    setTimeout(() => {
      executeAction(enemy, skill, skill.target === 'all_enemies' ? null : target);
      setEnemyTargetId(null);
      setTimeout(() => nextTurn(), 700);
    }, 650);
  };

  // Execute action (shared hero & enemy)
  const executeAction = (attacker, skill, target) => {
    const attackerIsHero = attacker.side === 'hero';
    // Consume MP
    if (skill.mpCost > 0) {
      if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === attacker.id ? {...u, mp: u.mp - skill.mpCost} : u));
      else setEnemyUnits(prev => prev.map(u => u.id === attacker.id ? {...u, mp: u.mp - skill.mpCost} : u));
    }

    addLog(`${attacker.name} → ${skill.icon} ${skill.name}`);

    // Determine targets
    let targets = [];
    const enemies = attackerIsHero ? enemyUnits : heroUnits;
    const allies = attackerIsHero ? heroUnits : enemyUnits;
    switch (skill.target) {
      case 'enemy': targets = target ? [target] : []; break;
      case 'ally': targets = target ? [target] : [attacker]; break;
      case 'dead_ally': targets = target ? [target] : []; break;
      case 'self': targets = [attacker]; break;
      case 'all_enemies': targets = enemies.filter(u => u.alive && !hasBuff(u, 'banish') && !hasBuff(u, 'invisible')); break;
      case 'all_allies': targets = allies.filter(u => u.alive); break;
      default: targets = target ? [target] : [];
    }

    // Self damage (life_transference)
    if (skill.selfDamage) {
      const sd = Math.floor(attacker.maxHp * skill.selfDamage);
      if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === attacker.id ? {...u, hp: Math.max(1, u.hp - sd)} : u));
      addLog(`  ${attacker.name} sacrifie ${sd} PV.`);
    }

    // Effect application per target
    const multihitCount = skill.multihit || 1;

    for (let hit = 0; hit < multihitCount; hit++) {
      for (const t of targets) {
        // For dead_ally targets, bypass alive check
        if (skill.target !== 'dead_ally' && !t.alive) continue;
        if (skill.target === 'dead_ally' && t.alive) { addLog(`  ${t.name} est déjà vivant.`); continue; }

        if (skill.type === 'physical' || skill.type === 'magic') {
          // Hit roll (unless already-hit multihit that gets auto-hit)
          const adv = hasBuff(attacker, 'invisible');
          const roll = computeHitRoll({ attacker, target: t, skill, advantage: adv });
          if (!roll.hit) {
            // Affichage MISS au-dessus de la cible
            triggerMiss(t.id, roll.natFail);
            const advTag = roll.adv ? ' [avantage]' : roll.dis ? ' [désavantage]' : '';
            addLog(`  ❌ ${skill.autoHit ? '' : `(D20: ${roll.roll}${roll.totalToHit >= 0 ? '+' : ''}${roll.totalToHit} vs CA ${roll.needed}${advTag}) `}${roll.natFail ? 'échec critique ! ' : ''}${attacker.name} rate ${t.name}.`);
            continue;
          }
          const dmg = computeDamage({ attacker, target: t, skill, crit: roll.crit });
          const dmgAmt = dmg.total;
          if (attackerIsHero) setEnemyUnits(prev => prev.map(u => u.id === t.id ? damageUnit(u, dmgAmt) : u));
          else setHeroUnits(prev => prev.map(u => u.id === t.id ? damageUnit(u, dmgAmt) : u));
          triggerHit(t.id, dmgAmt, roll.crit, t.side === 'hero');
          const rollsStr = dmg.rolls?.length ? ` [${dmg.rolls.join(',')}${dmg.bonus > 0 ? `+${dmg.bonus}` : dmg.bonus < 0 ? dmg.bonus : ''}]` : '';
          addLog(`  ${roll.crit ? '💥 CRIT! ' : ''}${roll.natCrit ? '(nat 20) ' : roll.auto ? '' : `(D20: ${roll.roll}${roll.totalToHit >= 0 ? '+' : ''}${roll.totalToHit} vs CA ${roll.needed}) `}${dmgAmt} dégâts${rollsStr} à ${t.name}.`);

          // Effets élémentaires automatiques (feu = brûlure, glace = stack, foudre = -CA temporaire)
          // Élément déduit du skill OU de l'arme magique équipée pour les attaques basiques.
          let elem = skill.element;
          if (!elem && skill.type === 'physical' && attacker.stats?.weapon1?.element) {
            elem = attacker.stats.weapon1.element;
          }
          if (elem === 'fire') {
            // Brûlure : 6% PV max/tour pendant 2 tours
            applyEffect(t, { type:'burn', value:0.06, duration:2 }, attackerIsHero, addLog, true, null);
            addLog(`  🔥 ${t.name} prend feu (brûlure 2 tours).`);
          } else if (elem === 'ice') {
            // Stack de glace : un buff iceStack avec value = nombre de stacks.
            // À 2 stacks → consommer et appliquer freeze (stun 1 tour).
            const existing = t.buffs?.find(b => b.type === 'iceStack');
            const newCount = (existing?.value || 0) + 1;
            if (newCount >= 2) {
              // Consommer les stacks et geler la cible
              if (window.__rpgRemoveBuff) window.__rpgRemoveBuff(t.id, 'iceStack');
              applyEffect(t, { type:'stun', duration:1 }, attackerIsHero, addLog, true, null);
              addLog(`  💎 ${t.name} est CONGELÉ ! (les stacks de glace explosent)`);
            } else {
              applyEffect(t, { type:'iceStack', value:newCount, duration:4 }, attackerIsHero, addLog, true, null);
              addLog(`  ❄️ ${t.name} se givre (${newCount}/2 stacks).`);
            }
          } else if (elem === 'lightning') {
            // Foudre : -1 CA pendant 1 tour (l'ennemi est sonné)
            applyEffect(t, { type:'defDebuff', value:1, duration:1 }, attackerIsHero, addLog, true, null);
            addLog(`  ⚡ ${t.name} sonné par la foudre (-1 CA, 1 tour).`);
          } else if (elem === 'poison') {
            // Poison : 8% PV/tour pendant 3 tours
            applyEffect(t, { type:'poison', value:0.08, duration:3 }, attackerIsHero, addLog, true, null);
            addLog(`  ☠️ ${t.name} empoisonné (3 tours).`);
          }

          // Lifesteal
          if (skill.lifesteal) {
            const heal = Math.floor(dmgAmt * skill.lifesteal);
            if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === attacker.id ? healUnit(u, heal) : u));
            else setEnemyUnits(prev => prev.map(u => u.id === attacker.id ? healUnit(u, heal) : u));
            triggerHeal(attacker.id, heal);
            addLog(`  🩸 ${attacker.name} vole ${heal} PV.`);
          }
          // Effect (poison, stun, slow, etc.) — respect chance and ccImmune
          if (skill.effect) applyEffect(t, skill.effect, attackerIsHero, addLog, false, attacker);
          // Remove invisible after attacking
          if (hasBuff(attacker, 'invisible')) {
            if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === attacker.id ? {...u, buffs: u.buffs.filter(b => b.type !== 'invisible')} : u));
            else setEnemyUnits(prev => prev.map(u => u.id === attacker.id ? {...u, buffs: u.buffs.filter(b => b.type !== 'invisible')} : u));
          }
          // Counter (riposte) by target
          if (hit === 0 && hasBuff(t, 'counter') && Math.random() < 0.5 && skill.type === 'physical') {
            const riposteDice = t.stats?.weapon1?.dmg;
            const statKey = getAttackStatKey(t, { type:'physical' });
            const riposteStat = t.statMods?.[statKey] || 0;
            const counterDmg = riposteDice
              ? rollDice({ ...riposteDice, bonus: (riposteDice.bonus||0) + riposteStat + (t.stats?.weapon1?.enchant||0) }).total
              : (t.enemyDmg ? rollDice(t.enemyDmg).total : Math.max(1, 2 + riposteStat));
            if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === attacker.id ? damageUnit(u, counterDmg) : u));
            else setEnemyUnits(prev => prev.map(u => u.id === attacker.id ? damageUnit(u, counterDmg) : u));
            triggerHit(attacker.id, counterDmg, false, attacker.side === 'hero');
            addLog(`  ⚔️ ${t.name} riposte pour ${counterDmg} dégâts !`);
          }
        } else if (skill.type === 'heal') {
          if (t.alive) {
            const healResult = computeHeal({ caster: attacker, target: t, skill });
            const healAmt = healResult.total;
            if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === t.id ? healUnit(u, healAmt) : u));
            else setEnemyUnits(prev => prev.map(u => u.id === t.id ? healUnit(u, healAmt) : u));
            triggerHeal(t.id, healAmt);
            const rollsStr = healResult.rolls?.length ? ` [${healResult.rolls.join(',')}${healResult.bonus > 0 ? `+${healResult.bonus}` : healResult.bonus < 0 ? healResult.bonus : ''}]` : '';
            addLog(`  💚 ${t.name} regagne ${healAmt} PV${rollsStr}.`);
          }
          if (skill.cleanse) {
            if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === t.id ? {...u, buffs: u.buffs.filter(b => !isNegative(b.type))} : u));
            else setEnemyUnits(prev => prev.map(u => u.id === t.id ? {...u, buffs: u.buffs.filter(b => !isNegative(b.type))} : u));
            addLog(`  ✨ ${t.name} purifié.`);
          }
        } else if (skill.type === 'revive') {
          if (!t.alive) {
            const heal = Math.floor(t.maxHp * (skill.healAmount || 0.5));
            if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === t.id ? {...u, alive:true, hp:heal, buffs:[]} : u));
            else setEnemyUnits(prev => prev.map(u => u.id === t.id ? {...u, alive:true, hp:heal, buffs:[]} : u));
            triggerHeal(t.id, heal);
            addLog(`  🕊️ ${t.name} revient à la vie !`);
          } else { addLog(`  ${t.name} est déjà en vie.`); }
        } else if (skill.type === 'buff' || skill.type === 'debuff') {
          if (skill.effect) applyEffect(t, skill.effect, attackerIsHero, addLog, false, attacker);
          if (skill.extraBuffs) {
            for (const eb of skill.extraBuffs) applyEffect(t, eb, attackerIsHero, addLog, true, attacker);
          }
          // Holy Nova special: heal allies
          if (skill.novaHeal && attackerIsHero) {
            const heal = Math.floor(attacker.maxHp * skill.novaHeal);
            setHeroUnits(prev => prev.map(u => u.alive ? healUnit(u, heal) : u));
            for (const h of heroUnits) if (h.alive) triggerHeal(h.id, heal);
            addLog(`  ✨ Soin sacré : ${heal} PV à toute l'équipe.`);
          }
        } else if (skill.type === 'cleanse') {
          if (skill.target === 'enemy') {
            // Remove buffs from enemy
            if (attackerIsHero) setEnemyUnits(prev => prev.map(u => u.id === t.id ? {...u, buffs: u.buffs.filter(b => isNegative(b.type))} : u));
            addLog(`  💨 Buffs de ${t.name} dissipés.`);
          } else {
            if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === t.id ? {...u, buffs: u.buffs.filter(b => !isNegative(b.type))} : u));
            else setEnemyUnits(prev => prev.map(u => u.id === t.id ? {...u, buffs: u.buffs.filter(b => !isNegative(b.type))} : u));
            addLog(`  ✨ ${t.name} purifié.`);
            if (skill.buffAfter) applyEffect(t, skill.buffAfter, attackerIsHero, addLog, true, attacker);
            if (skill.healAmount) {
              const heal = Math.floor(t.maxHp * skill.healAmount);
              if (attackerIsHero) setHeroUnits(prev => prev.map(u => u.id === t.id ? healUnit(u, heal) : u));
              triggerHeal(t.id, heal);
              addLog(`  💚 Soin bonus : ${heal} PV.`);
            }
          }
        }
      }
    }
  };

  // End turn after action (non-bonus)
  const endTurnAfterAction = () => setTimeout(() => nextTurn(), 700);

  // Player action (attack)
  const onSkillChosen = (skill) => {
    if (!current || current.side !== 'hero') return;
    if (skill.mpCost > current.mp) { addLog(`Pas assez de PM pour ${skill.name}.`); return; }
    if (skill.type === 'magic' && hasBuff(current, 'silence')) { addLog(`🤫 ${current.name} est réduit au silence.`); return; }
    // Determine targeting
    if (skill.target === 'self' || skill.target === 'all_enemies' || skill.target === 'all_allies') {
      executeAction(current, skill, null);
      if (skill.bonusAction) {
        setHeroUnits(prev => prev.map(u => u.id === current.id ? {...u, hasBonus:true} : u));
      } else {
        setHeroUnits(prev => prev.map(u => u.id === current.id ? {...u, hasActed:true} : u));
      }
      setSelectedSkill(null);
      // Le tour ne se termine PLUS automatiquement — le joueur peut encore lancer une bonus action
      // (si pas faite) ou cliquer sur "Fin de tour".
      // S'il a tout consommé (action + bonus), on auto-clôture.
      maybeAutoEndTurn(current.id, skill.bonusAction);
    } else {
      setSelectedSkill(skill);
      setTargetingMode(skill.target);
    }
  };

  const onTargetChosen = (target) => {
    if (!selectedSkill || !current) return;
    const wasBonus = !!selectedSkill.bonusAction;
    executeAction(current, selectedSkill, target);
    if (wasBonus) {
      setHeroUnits(prev => prev.map(u => u.id === current.id ? {...u, hasBonus:true} : u));
    } else {
      setHeroUnits(prev => prev.map(u => u.id === current.id ? {...u, hasActed:true} : u));
    }
    setSelectedSkill(null); setTargetingMode(null); setHitPreview(null);
    maybeAutoEndTurn(current.id, wasBonus);
  };

  // Si action + bonus consommés, auto-pass. Sinon attend clic "Fin de tour".
  // On utilise un setter callback pour avoir l'état frais.
  const maybeAutoEndTurn = (unitId, justUsedBonus) => {
    setTimeout(() => {
      setHeroUnits(curr => {
        const unit = curr.find(u => u.id === unitId);
        if (unit && unit.hasActed && unit.hasBonus) {
          // Tout consommé → fin de tour automatique
          setTimeout(() => nextTurn(), 100);
        }
        return curr;
      });
    }, 350);
  };

  const endTurnManually = () => {
    if (!current || current.side !== 'hero') return;
    nextTurn();
  };

  const skipTurn = () => {
    addLog(`${current.name} passe son tour.`);
    nextTurn();
  };

  const isHeroTurn = current?.side === 'hero';
  const skillsList = current ? getSkillsForChar(current) : [];
  const hoveredEnemy = hoveredTargetId ? enemyUnits.find(u => u.id === hoveredTargetId) : null;
  const hoveredAlly = hoveredTargetId ? heroUnits.find(u => u.id === hoveredTargetId) : null;

  return <div className={shakeClass} style={{ padding:20, maxWidth:1500, margin:'0 auto' }}>
    <ScreenHeader title={battle.name} subtitle={`Tour ${turn} · ${current?.name || ''} joue`} />
    {/* Frise d'ordre de passage : montre la séquence des unités pour ce round */}
    {turnOrder.length > 0 && <div style={{ marginBottom:12, padding:8, background:'#14100a', border:'1px solid #3a2e20', borderRadius:4 }}>
      <div style={{ fontSize:9, color:'#6b5c44', fontFamily:"'Cinzel',serif", letterSpacing:2, marginBottom:6 }}>ORDRE DE PASSAGE</div>
      <div style={{ display:'flex', gap:6, alignItems:'center', flexWrap:'wrap' }}>
        {turnOrder.map((uid, idx) => {
          const u = allUnits.find(x => x.id === uid);
          if (!u) return null;
          const isCurrent = uid === currentUnitId;
          const isPast = (() => {
            const cIdx = turnOrder.indexOf(currentUnitId);
            return cIdx >= 0 && idx < cIdx;
          })();
          const isHero = u.side === 'hero';
          const cls = u.class ? CLASSES[u.class] : null;
          return <div key={uid + idx} style={{
            display:'flex', alignItems:'center', gap:4,
            padding:'4px 8px',
            background: isCurrent ? (isHero ? '#2d4a2a' : '#4a2a2a') : '#1a140e',
            border:`2px solid ${isCurrent ? (isHero ? '#5ba85e' : '#c0392b') : '#3a2e20'}`,
            borderRadius:3,
            opacity: !u.alive ? 0.3 : (isPast ? 0.55 : 1),
            transform: isCurrent ? 'scale(1.08)' : 'scale(1)',
            transition: 'all .15s',
          }}>
            <span style={{ fontSize:18 }}>{u.icon || cls?.icon || '?'}</span>
            <div style={{ display:'flex', flexDirection:'column', lineHeight:1 }}>
              <span style={{ fontFamily:"'Cinzel',serif", fontSize:10, color: isHero ? '#c9a961' : '#d47a57', textDecoration: !u.alive ? 'line-through' : 'none' }}>{u.name}</span>
              <span style={{ fontSize:8, color:'#6b5c44', fontFamily:"'Cinzel',serif" }}>INIT {initiativeRolls[uid]?.total ?? '?'}</span>
            </div>
          </div>;
        })}
      </div>
    </div>}
    <div style={{ display:'grid', gridTemplateColumns:'1fr 320px', gap:20 }}>
      <div>
        {/* Heroes */}
        <div style={{ marginBottom:14 }}>
          <SectionTitle small>Héros</SectionTitle>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(180px, 1fr))', gap:8 }}>
            {heroUnits.map(u => {
              const canTargetAlly = targetingMode === 'ally' || targetingMode === 'dead_ally' || targetingMode === 'self' || targetingMode === 'all_allies';
              const isEnemyTarget = u.alive && (enemyTargetId === u.id || enemyTargetId === '__ALL__');
              return <UnitCard key={u.id} unit={u} isCurrent={u.id === currentUnitId} canTarget={canTargetAlly}
                isHero
                fx={hitFx[u.id]}
                isEnemyTarget={isEnemyTarget}
                onHover={() => setHoveredTargetId(u.id)} onLeave={() => setHoveredTargetId(null)}
                preview={selectedSkill && hoveredTargetId === u.id && canTargetAlly ? buildPreview(current, selectedSkill, u, true) : null}
                onClick={() => { if ((targetingMode === 'ally' && u.alive) || (targetingMode === 'dead_ally' && !u.alive) || (targetingMode === 'self' && u.id === current?.id) || (targetingMode === 'all_allies' && u.alive)) onTargetChosen(u); }} />;
            })}
          </div>
        </div>
        {/* Enemies */}
        <div>
          <SectionTitle small>Ennemis</SectionTitle>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(180px, 1fr))', gap:8 }}>
            {enemyUnits.map(u => {
              const canTargetEnemy = (targetingMode === 'enemy' || targetingMode === 'all_enemies') && u.alive;
              return <UnitCard key={u.id} unit={u} isCurrent={u.id === currentUnitId} canTarget={canTargetEnemy}
                fx={hitFx[u.id]}
                onHover={() => setHoveredTargetId(u.id)} onLeave={() => setHoveredTargetId(null)}
                preview={selectedSkill && hoveredTargetId === u.id && canTargetEnemy ? buildPreview(current, selectedSkill, u, false) : null}
                onClick={() => { if (targetingMode === 'enemy' && u.alive) onTargetChosen(u); }} />;
            })}
          </div>
        </div>

        {/* Action panel */}
        {isHeroTurn && phase === 'playing' && <div style={{ marginTop:14 }}>
          <Panel>
            {selectedSkill ? <div>
              <div style={{ fontFamily:"'Cinzel',serif", color:'#c9a961', marginBottom:8 }}>Cible pour : {selectedSkill.icon} {selectedSkill.name}</div>
              <div style={{ color:'#8a7f6e', fontSize:12, fontFamily:"'Crimson Text',serif", fontStyle:'italic' }}>Cliquez sur une cible valide. Survolez pour voir les dégâts et la précision.</div>
              <button onClick={() => { setSelectedSkill(null); setTargetingMode(null); setHoveredTargetId(null); }} style={{ marginTop:10, padding:'6px 14px', background:'#2a2318', border:'1px solid #6b5434', color:'#c9a961', borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:11, cursor:'pointer' }}>Annuler</button>
            </div> : <div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(200px, 1fr))', gap:6, maxHeight:280, overflowY:'auto' }}>
                {skillsList.map(s => {
                  const noMP = s.mpCost > current.mp;
                  const silenced = s.type === 'magic' && hasBuff(current, 'silence');
                  const disabled = noMP || silenced || (s.bonusAction ? current.hasBonus : current.hasActed);
                  // Estimation des dégâts (cible survolée si pertinente, sinon générique)
                  let dmgEst = null;
                  if (s.type === 'physical' || s.type === 'magic') {
                    const enemyTarget = (s.target === 'enemy' || s.target === 'all_enemies') ? (hoveredEnemy || enemyUnits.find(u => u.alive)) : null;
                    dmgEst = estimateDamage(current, s, enemyTarget);
                  }
                  // Estimation soins : range min-max si dés, sinon flat ou %
                  let healMin = null, healMax = null, healNotation = '';
                  if (s.type === 'heal') {
                    const intMod = current.statMods?.int || 0;
                    if (s.dmg) {
                      const b = (s.dmg.bonus || 0) + intMod;
                      healMin = s.dmg.dice + b;
                      healMax = s.dmg.dice * s.dmg.sides + b;
                      healNotation = `${s.dmg.dice}d${s.dmg.sides}${b >= 0 ? '+' : ''}${b}`;
                    } else if (s.healFlat != null) {
                      healMin = healMax = s.healFlat + intMod;
                    } else if (s.healAmount && current) {
                      healMin = healMax = Math.floor(current.maxHp * s.healAmount);
                    }
                  }
                  return <button key={s.id} onClick={() => !disabled && onSkillChosen(s)} disabled={disabled} title={s.desc} style={{ padding:8, background: disabled ? '#1a140e' : '#2a2318', border:`1px solid ${s.bonusAction ? '#4a5a3a' : '#4a3829'}`, color: disabled ? '#5d5547' : '#c9a961', borderRadius:3, cursor: disabled ? 'not-allowed' : 'pointer', textAlign:'left', fontFamily:"'Crimson Text',serif", fontSize:12, opacity: disabled ? 0.5 : 1 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                      <span>{s.icon}</span>
                      <span style={{ fontFamily:"'Cinzel',serif", fontSize:11 }}>{s.name}</span>
                      {s.bonusAction && <span style={{ fontSize:8, color:'#6ba85e', marginLeft:'auto' }}>BONUS</span>}
                    </div>
                    <div style={{ fontSize:10, color:'#6b5c44', marginTop:2, display:'flex', flexWrap:'wrap', gap:6 }}>
                      {s.mpCost > 0 && <span>💧 {s.mpCost}</span>}
                      {dmgEst && <span style={{ color:'#d47a57' }}>⚔️ {dmgEst.min}-{dmgEst.max}{dmgEst.notation ? ` (${dmgEst.notation})` : ''}{s.multihit ? ` ×${s.multihit}` : ''}</span>}
                      {healMin != null && <span style={{ color:'#5ba85e' }}>💚 {healMin === healMax ? healMin : `${healMin}-${healMax}`}{healNotation ? ` (${healNotation})` : ''}</span>}
                      {s.multihit && !dmgEst && <span>×{s.multihit}</span>}
                    </div>
                  </button>;
                })}
              </div>
              <div style={{ marginTop:10, display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                {/* Indicateurs d'action consommée */}
                <div style={{ display:'flex', gap:6, fontSize:10, fontFamily:"'Cinzel',serif", letterSpacing:1 }}>
                  <span style={{ padding:'3px 8px', background: current.hasActed ? '#1a140e' : '#2a2318', border:`1px solid ${current.hasActed ? '#3a2e20' : '#6b5434'}`, color: current.hasActed ? '#5d5547' : '#c9a961', borderRadius:3 }} title={current.hasActed ? 'Action déjà utilisée' : 'Action disponible'}>
                    {current.hasActed ? '✗' : '⚔'} ACTION
                  </span>
                  <span style={{ padding:'3px 8px', background: current.hasBonus ? '#1a140e' : '#2a2318', border:`1px solid ${current.hasBonus ? '#3a2e20' : '#4a5a3a'}`, color: current.hasBonus ? '#5d5547' : '#6ba85e', borderRadius:3 }} title={current.hasBonus ? 'Bonus action déjà utilisée' : 'Bonus action disponible'}>
                    {current.hasBonus ? '✗' : '⚡'} BONUS
                  </span>
                </div>
                <button onClick={endTurnManually} style={{ padding:'6px 14px', background:'linear-gradient(180deg, #4a3829, #2a2318)', border:'1px solid #6b5434', color:'#c9a961', borderRadius:3, fontFamily:"'Cinzel',serif", fontSize:11, letterSpacing:1, cursor:'pointer' }}>
                  Fin de tour →
                </button>
              </div>
            </div>}
          </Panel>
        </div>}
      </div>

      {/* Log */}
      <Panel>
        <SectionTitle small>Journal</SectionTitle>
        <div style={{ maxHeight:600, overflowY:'auto', display:'flex', flexDirection:'column-reverse' }}>
          {[...log].reverse().map((l, i) => <div key={i} style={{ fontSize:12, fontFamily:"'Crimson Text',serif", color: l.startsWith('— Tour') ? '#c9a961' : l.startsWith('✨ VICTOIRE') ? '#5ba85e' : l.startsWith('💀') ? '#c0392b' : '#8a7f6e', padding:'3px 0', borderBottom: l.startsWith('— Tour') ? '1px solid #3a2e20' : 'none' }}>{l}</div>)}
        </div>
      </Panel>
    </div>
  </div>;
}

// Helpers for combat side-effects
function damageUnit(u, dmg) {
  const newHp = u.hp - dmg;
  if (newHp <= 0) {
    // deathWard?
    if (u.buffs?.some(b => b.type === 'deathWard')) {
      return { ...u, hp: Math.floor(u.maxHp * 0.25), buffs: u.buffs.filter(b => b.type !== 'deathWard') };
    }
    return { ...u, hp:0, alive:false };
  }
  return { ...u, hp: newHp };
}

function healUnit(u, amt) {
  return { ...u, hp: Math.min(u.maxHp, u.hp + amt) };
}

// Stat de sauvegarde associée à chaque type de debuff (D&D)
const SAVING_THROW_STAT = {
  stun:      'con',
  slow:      'con',
  banish:    'con',
  poison:    'con',
  silence:   'int',
  confusion: 'int',
  accDebuff: 'int',  // mental (Bane)
  atkDebuff: 'str',
  defDebuff: 'dex',
  markTarget:'dex',
  invisible: null,   // buff, pas de sauvegarde
};

// Calcule le DC du sort lancé par un caster (Save DC D&D : 8 + INT_mod + prof).
function spellSaveDC(caster) {
  if (!caster) return 13; // valeur par défaut raisonnable
  if (caster.side === 'enemy') return caster.spellDC || 13;
  const intMod = caster.statMods?.int || 0;
  return 8 + 2 + intMod; // 8 + prof + INT_mod
}

// Effectue le jet de sauvegarde D&D.
// Retourne { saved, roll, total, dc, statKey, mod }
function rollSavingThrow(target, statKey, dc) {
  const r = rollD20();
  // Modificateur : héros lit dans statMods, ennemi a un mod approximatif via toHit/3
  let mod = 0;
  if (target.statMods && target.statMods[statKey] != null) {
    mod = target.statMods[statKey];
  } else if (target.side === 'enemy') {
    // Approximation : un ennemi avec +6 toHit a typiquement +3-4 dans sa stat principale
    const toHit = target.enemyToHit || 3;
    mod = Math.max(0, Math.floor(toHit / 2));
  }
  const total = r + mod;
  return { saved: total >= dc, roll: r, total, dc, statKey, mod };
}

function isNegative(type) {
  return ['poison','stun','slow','silence','banish','accDebuff','atkDebuff','defDebuff','markTarget'].includes(type);
}

function applyEffect(target, effect, fromHero, addLog, silent = false, caster = null) {
  const { type, chance, duration, value, element } = effect;

  // Ancien système (chance probabiliste) — conservé en rétrocompat si pas de caster fourni
  if (chance != null && !caster && Math.random() > chance) {
    if (!silent) addLog(`  (${type} raté sur ${target.name})`);
    return;
  }

  // Nouveau système D&D : jet de sauvegarde si on attache un debuff à une cible hostile
  // (caster fourni ET effet négatif ET caster et target dans des camps opposés)
  const isHostileApplication = caster && isNegative(type) && (caster.side !== target.side);
  if (isHostileApplication) {
    const statKey = SAVING_THROW_STAT[type];
    if (statKey) {
      const dc = spellSaveDC(caster);
      const save = rollSavingThrow(target, statKey, dc);
      if (save.saved) {
        if (!silent) addLog(`  🎲 ${target.name} réussit son jet de ${STAT_SHORT[statKey]} (D20: ${save.roll}${save.mod >= 0 ? '+' : ''}${save.mod} = ${save.total} vs DC ${save.dc}) — résiste à ${effectLabel(type)}.`);
        return;
      } else {
        if (!silent) addLog(`  🎲 ${target.name} échoue son jet de ${STAT_SHORT[statKey]} (D20: ${save.roll}${save.mod >= 0 ? '+' : ''}${save.mod} = ${save.total} vs DC ${save.dc}).`);
      }
    }
  }

  // CC immunity
  if (['stun','slow','banish'].includes(type) && target.buffs?.some(b => b.type === 'ccImmune')) {
    if (!silent) addLog(`  🛡️ ${target.name} est immunisé aux CC.`);
    return;
  }
  const buff = { type, duration: duration || 1, value: value };
  if (element) buff.element = element;
  if (window.__rpgApplyBuff) window.__rpgApplyBuff(target.id, buff);
  if (!silent) addLog(`  ${effectIcon(type)} ${target.name} : ${effectLabel(type)} ${duration?`(${duration}t)`:''}`);
}
function effectIcon(type) {
  const map = { poison:'☠️', burn:'🔥', iceStack:'❄️', stun:'💫', slow:'🐌', silence:'🤫', banish:'🌀', atkBuff:'⚔️', defBuff:'🛡️', magBuff:'🔮', accBuff:'🎯', critBuff:'💥', evasionBuff:'🌀', resistAll:'✨', spdBuff:'💨', hpBuff:'❤️', invisible:'👤', deathWard:'🛡️', ccImmune:'💪', counter:'⚔️', taunt:'😤', avatar:'⚔️', allBuff:'👑', markTarget:'🎯', atkDebuff:'⬇️', defDebuff:'⬇️', accDebuff:'⬇️', extraTurn:'⏳', elementResist:'🔰' };
  return map[type] || '•';
}
function effectLabel(type) {
  const map = {
    poison:'empoisonné', burn:'brûle', iceStack:'givre', stun:'étourdi', slow:'ralenti', silence:'silence', banish:'banni',
    atkBuff:'+dégâts', defBuff:'+CA', magBuff:'+mag',
    accBuff:'avantage', critBuff:'+crit', evasionBuff:'+CA',
    resistAll:'résistances', spdBuff:'+vitesse', hpBuff:'+PV max',
    invisible:'invisible', deathWard:'sauvegarde', ccImmune:'immunité CC', counter:'riposte', taunt:'provocation',
    avatar:'avatar', allBuff:'tout+', markTarget:'marqué',
    atkDebuff:'-dégâts', defDebuff:'-CA', accDebuff:'désavantage',
    extraTurn:'hâte (rejoue)', elementResist:'rés. élém.',
  };
  return map[type] || type;
}
// Description riche (D&D-like) pour les tooltips de buffs
function effectDescription(b) {
  const v = b.value || 0;
  const d = b.duration ? ` (${b.duration} tour${b.duration>1?'s':''})` : '';
  switch (b.type) {
    case 'stun':       return `Étourdi${d} : passe son tour, attaques contre lui ont l'avantage.`;
    case 'slow':       return `Ralenti${d} : désavantage sur ses jets d'attaque.`;
    case 'silence':    return `Silence${d} : ne peut pas lancer de sorts.`;
    case 'banish':     return `Banni${d} : retiré du combat.`;
    case 'poison':     return `Empoisonné : ${Math.round((v||0.08)*100)}% PV max/tour${d}.`;
    case 'burn':       return `Brûlé : ${Math.round((v||0.06)*100)}% PV max/tour${d}.`;
    case 'iceStack':   return `Givre (${v}/2 stacks)${d} : à 2 stacks → congélation (étourdi 1 tour).`;
    case 'invisible':  return `Invisible${d} : avantage en attaque, désavantage à l'attaquer.`;
    case 'taunt':      return `Provocation${d} : attire les attaques ennemies.`;
    case 'deathWard':  return `Sauvegarde mortelle${d} : survit à un coup fatal.`;
    case 'ccImmune':   return `Immunité CC${d} : ignore stun, slow, banish.`;
    case 'counter':    return `Riposte${d} : 50% de contrer les attaques de mêlée.`;
    case 'extraTurn':  return `Hâte${d} : rejoue une action.`;
    case 'markTarget': return `Marqué${d} : les attaques contre cette cible ont l'avantage et +25% dégâts.`;
    case 'acBuff':
    case 'defBuff':    return `+${v} CA${d}.`;
    case 'evasionBuff':return `+${v} CA${d} (esquive).`;
    case 'acDebuff':
    case 'defDebuff':  return `-${v} CA${d}.`;
    case 'accBuff':    return `Bénédiction${d} : avantage sur jets d'attaque.`;
    case 'accDebuff':  return `Châtiment${d} : désavantage sur jets d'attaque.`;
    case 'atkBuff':    return `+${Math.round(v*100)}% dégâts physiques${d}.`;
    case 'magBuff':    return `+${Math.round(v*100)}% dégâts magiques${d}.`;
    case 'atkDebuff':  return `-${Math.round(v*100)}% dégâts${d}.`;
    case 'critBuff':   return `+${v} aux jets de coup critique${d}.`;
    case 'allBuff':    return `+${Math.round(v*100)}% à toutes les actions${d}.`;
    case 'avatar':     return `Avatar${d} : forme transcendée, +${Math.round(v*100)}% dégâts.`;
    case 'resistAll':  return `Résistance ${Math.round(v*100)}% à tous les dégâts${d}.`;
    case 'hpBuff':     return `+${Math.round(v*100)}% PV max${d}.`;
    case 'spdBuff':    return `+${v} initiative${d}.`;
    default:           return `${effectLabel(b.type)}${d}`;
  }
}

function UnitCard({ unit, isCurrent, canTarget, isHero, onClick, onHover, onLeave, preview, fx, isEnemyTarget }) {
  const cls = unit.class ? CLASSES[unit.class] : null;
  const color = cls?.color || '#c0392b';
  const borderColor = !unit.alive ? '#3a2e20' : isEnemyTarget ? '#e74c3c' : (canTarget && preview) ? '#e74c3c' : canTarget ? '#c98a4a' : isCurrent ? '#c9a961' : color+'55';
  // Classe d'animation basée sur fx
  let fxClass = '';
  if (fx) {
    if (fx.type === 'crit') fxClass = 'crit-flash';
    else if (fx.type === 'hit') fxClass = 'damage-flash';
    else if (fx.type === 'heal') fxClass = 'heal-flash';
  }
  return <div
    className={fxClass}
    onClick={canTarget ? onClick : undefined}
    onMouseEnter={onHover}
    onMouseLeave={onLeave}
    style={{ padding:8, background: !unit.alive ? '#14100a' : isEnemyTarget ? 'rgba(231,76,60,0.15)' : (canTarget && preview) ? 'rgba(231,76,60,0.08)' : isCurrent ? 'rgba(201,169,97,0.15)' : '#1a140e', border: `2px solid ${borderColor}`, borderRadius:4, cursor: canTarget ? 'pointer' : 'default', opacity: !unit.alive ? 0.4 : hasBuff(unit, 'banish') ? 0.3 : hasBuff(unit, 'invisible') ? 0.5 : 1, position:'relative', transition:'all 0.15s', boxShadow: isEnemyTarget ? '0 0 12px rgba(231,76,60,0.7)' : undefined }}>
    {isEnemyTarget && <div className="enemy-target-marker">🎯</div>}
    <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
      {isHero && unit.portrait ? <div style={{ width:38, height:38, borderRadius:'50%', border:`2px solid ${color}`, background:`url(${unit.portrait}) center/cover`, flexShrink:0 }} /> : <div style={{ fontSize:30 }}>{unit.icon || cls?.icon}</div>}
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontFamily:"'Cinzel',serif", color:'#c9a961', fontSize:12, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{unit.name}</div>
      </div>
    </div>
    {/* PV au-dessus de la barre HP */}
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline', fontSize:10, fontFamily:"'Cinzel',serif", color:'#c9a961', marginTop:2, marginBottom:1 }}>
      <span style={{ color:'#8a7f6e', fontSize:9, letterSpacing:1 }}>❤️ PV</span>
      <span style={{ color: unit.hp / unit.maxHp <= 0.25 ? '#e74c3c' : '#c9a961' }}>{unit.hp} / {unit.maxHp}</span>
    </div>
    <HpBar current={unit.hp} max={unit.maxHp} color={isHero ? '#5ba85e' : '#c0392b'} />
    {isHero && unit.maxMp > 0 && <div style={{ marginTop:3 }}>
      <MpBar current={unit.mp} max={unit.maxMp} />
      {/* PM en-dessous de la barre MP */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline', fontSize:10, fontFamily:"'Cinzel',serif", color:'#4a90c4', marginTop:1 }}>
        <span style={{ color:'#6b5c44', fontSize:9, letterSpacing:1 }}>💧 PM</span>
        <span>{unit.mp} / {unit.maxMp}</span>
      </div>
    </div>}
    {unit.buffs?.length > 0 && <div style={{ marginTop:4, display:'flex', gap:2, flexWrap:'wrap' }}>
      {unit.buffs.map((b, i) => <span key={i} title={effectDescription(b)} style={{ fontSize:11, cursor:'help' }}>{effectIcon(b.type)}{b.duration > 1 ? <sub style={{ fontSize:8, color:'#8a7f6e' }}>{b.duration}</sub> : null}</span>)}
    </div>}
    {!unit.alive && <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:30 }}>💀</div>}
    {preview && unit.alive && <div style={{ marginTop:6, padding:6, background:'rgba(0,0,0,0.6)', border:`1px solid ${preview.mode === 'attack' ? '#c0392b' : '#5ba85e'}55`, borderRadius:3, fontSize:10, fontFamily:"'Crimson Text',serif" }}>
      {preview.mode === 'attack' && preview.dmg && <>
        <div style={{ color:'#d47a57', fontWeight:600 }}>⚔️ {preview.dmg.min}-{preview.dmg.max} dégâts</div>
        <div style={{ color:'#c9a961' }}>🎯 {preview.hit}% de toucher</div>
        {preview.crit > 0 && <div style={{ color:'#e8c878' }}>💥 {preview.crit}% crit → {preview.dmg.crit}</div>}
      </>}
      {preview.mode === 'heal' && <div style={{ color:'#5ba85e', fontWeight:600 }}>💚 {preview.text}</div>}
      {preview.mode === 'buff' && <div style={{ color:'#4a90c4' }}>✨ {preview.text}</div>}
      {preview.mode === 'debuff' && <>
        <div style={{ color:'#c0392b', fontWeight:600 }}>🌑 {preview.text}</div>
        <div style={{ color:'#c9a961' }}>🎯 {preview.hit}% de toucher</div>
      </>}
    </div>}
    {fx && <div key={fx.key} className={`damage-float ${fx.type === 'crit' ? 'crit' : fx.type === 'heal' ? 'heal' : ''}`} style={{ color:
      fx.type === 'heal'   ? '#5ba85e' :
      fx.type === 'crit'   ? '#ffb432' :
      fx.type === 'miss'   ? '#8a7f6e' :
      fx.type === 'fumble' ? '#c0392b' :
                             '#e74c3c',
      fontFamily:"'Cinzel',serif", letterSpacing: fx.type === 'miss' || fx.type === 'fumble' ? 2 : 0
    }}>
      {fx.type === 'heal'   ? `+${fx.dmg}` :
       fx.type === 'miss'   ? 'RATÉ' :
       fx.type === 'fumble' ? 'ÉCHEC !' :
                              `-${fx.dmg}`}{fx.type === 'crit' ? ' !' : ''}
    </div>}
  </div>;
}

// =====================================================================
// === POST-COMBAT SCREEN ===============================================
// =====================================================================

function PostCombatScreen({ result, battle, heroes, setCharacters, setInventory, setGold, setClearedBattles, clearedBattles, battlesSinceShopRefresh, setBattlesSinceShopRefresh, setShopStock, onDone }) {
  const [applied, setApplied] = useState(false);
  const [levelUps, setLevelUps] = useState([]);
  const [newItems, setNewItems] = useState([]);
  const [goldEarned, setGoldEarned] = useState(0);
  const [learnQueue, setLearnQueue] = useState([]);
  const [magicLevelUps, setMagicLevelUps] = useState([]); // indices des mages/healers qui ont level-up

  useEffect(() => {
    if (applied) return;
    if (!result.victory) { setApplied(true); return; }

    // XP distribué à TOUS les héros qui ont participé au combat (vivants ET morts).
    // Un héros mort au combat reçoit toujours sa part — il a contribué à la victoire.
    const totalXp = result.enemies.reduce((s, e) => s + (e.xp || 0), 0);
    const allHeroes = result.heroes;
    const xpPerHero = allHeroes.length > 0 ? Math.floor(totalXp / allHeroes.length) : totalXp;
    const queue = [];
    const magicLevelUpIndices = []; // indices des mages/healers qui ont level-up

    setCharacters(prev => {
      const updated = [...prev];
      const levelUpInfos = [];
      for (let i = 0; i < updated.length; i++) {
        const c = updated[i];
        // Le héros doit avoir été dans l'équipe du combat (mort ou vivant) pour recevoir l'XP
        const participated = result.heroes.some(h => h.id === c.id);
        if (!participated) continue;
        const before = c.level;
        const r = applyXp(c, xpPerHero);
        updated[i] = r.char;
        if (r.leveled) {
          levelUpInfos.push({ name: c.name, from: r.fromLevel, to: r.toLevel });
          // If magic class, check tier unlocks crossed AND queue spellbook opening
          if (CLASSES[c.class].magic) {
            magicLevelUpIndices.push(i);
            for (let lvl = r.fromLevel + 1; lvl <= r.toLevel; lvl++) {
              const newTier = getTierUnlockedAtLevel(lvl);
              if (newTier && newTier >= 2) {
                const count = newTier <= 3 ? 2 : 1;
                queue.push({ charIdx: i, tier: newTier, count });
              }
            }
          }
        }
      }
      setLevelUps(levelUpInfos);
      return updated;
    });

    setGoldEarned(battle.rewards.gold);
    setGold(g => g + battle.rewards.gold);
    // Loot randomisé pondéré par recLvl (plus le niveau est haut, plus les tiers hauts sont probables).
    // On respecte le nombre d'objets originaux mais les IDs sont re-rollés.
    const lootCount = Math.max(2, (battle.rewards.items?.length || 3));
    const rolledIds = generateBattleLoot(battle.recLvl, lootCount);
    setInventory(inv => [...inv, ...rolledIds]);
    setNewItems(rolledIds.map(id => WEAPONS[id] || ARMOR[id]).filter(Boolean));
    if (!clearedBattles.includes(battle.id)) setClearedBattles(cb => [...cb, battle.id]);
    // Rotation de la boutique : tous les 3 combats gagnés on regénère le stock.
    // Progression = le plus haut recLvl des batailles déjà clearées (incluant celle-ci).
    if (setBattlesSinceShopRefresh && setShopStock) {
      const nextCount = (battlesSinceShopRefresh || 0) + 1;
      if (nextCount >= 3) {
        const clearedSoFar = [...(clearedBattles || []), battle.id];
        const maxRecLvl = Math.max(1, ...BATTLES.filter(b => clearedSoFar.includes(b.id)).map(b => b.recLvl));
        setShopStock(generateShopStock(maxRecLvl));
        setBattlesSinceShopRefresh(0);
      } else {
        setBattlesSinceShopRefresh(nextCount);
      }
    }
    setLearnQueue(queue);
    setMagicLevelUps(magicLevelUpIndices);
    setApplied(true);
  }, []);

  if (!result.victory) {
    return <div style={{ padding:20, maxWidth:800, margin:'0 auto', textAlign:'center' }}>
      <ScreenHeader title="Défaite" subtitle="Les ténèbres l'ont emporté…" />
      <Panel>
        <div style={{ fontSize:80, marginBottom:12 }}>💀</div>
        <div style={{ fontFamily:"'Crimson Text',serif", fontStyle:'italic', color:'#8a7f6e', fontSize:16 }}>Votre compagnie est tombée. Aucun butin gagné.</div>
        <button onClick={() => onDone()} style={{ marginTop:20, padding:'12px 30px', background:'linear-gradient(180deg, #8b2a1f, #5c1a12)', border:'1px solid #6b5434', color:'#c9a961', fontFamily:"'Cinzel',serif", letterSpacing:2, textTransform:'uppercase', fontSize:13, borderRadius:4, cursor:'pointer' }}>Retour</button>
      </Panel>
    </div>;
  }

  return <div style={{ padding:20, maxWidth:1000, margin:'0 auto' }}>
    <ScreenHeader title="Victoire !" subtitle={battle.name} />
    <Panel>
      <div style={{ fontSize:60, textAlign:'center' }}>✨🏆✨</div>
      <div style={{ marginTop:20, display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div>
          <SectionTitle small>Récompenses</SectionTitle>
          <div style={{ color:'#c9a961', fontSize:14, marginBottom:8 }}>💰 {goldEarned} or</div>
          {newItems.map((it, i) => <div key={i} style={{ padding:6, background:'#1a140e', border:`1px solid ${TIER_COLORS[it.tier]}66`, borderRadius:3, marginBottom:4, display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ fontSize:18 }}>{it.icon}</span>
            <span style={{ color: TIER_COLORS[it.tier], fontFamily:"'Cinzel',serif", fontSize:12 }}>{it.name}</span>
          </div>)}
        </div>
        <div>
          <SectionTitle small>Expérience</SectionTitle>
          {levelUps.length > 0 ? levelUps.map((lu, i) => <div key={i} style={{ padding:6, background:'rgba(201,169,97,0.1)', border:'1px solid #6b5434', borderRadius:3, marginBottom:4, fontFamily:"'Crimson Text',serif" }}>
            <span style={{ color:'#c9a961' }}>⭐ {lu.name}</span> <span style={{ color:'#8a7f6e' }}>passe du niveau {lu.from} → {lu.to}</span>
          </div>) : <div style={{ color:'#8a7f6e', fontStyle:'italic', fontFamily:"'Crimson Text',serif" }}>XP gagnée, aucun niveau gagné.</div>}
        </div>
      </div>
      <div style={{ textAlign:'center', marginTop:20 }}>
        <button onClick={() => onDone(learnQueue, magicLevelUps)} style={{ padding:'12px 30px', background:'linear-gradient(180deg, #8b2a1f, #5c1a12)', border:'1px solid #6b5434', color:'#c9a961', fontFamily:"'Cinzel',serif", letterSpacing:2, textTransform:'uppercase', fontSize:13, borderRadius:4, cursor:'pointer' }}>Continuer</button>
      </div>
    </Panel>
  </div>;
}

// =====================================================================
// === STYLES ===========================================================
// =====================================================================

const screenBgStyle = {
  minHeight:'100vh',
  background:'radial-gradient(ellipse at center, #2a201a 0%, #0f0a08 70%)',
  color:'#c9a961',
  fontFamily:"'Crimson Text', serif",
  position:'relative',
};

function GlobalStyles() {
  return <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600&family=Crimson+Text:ital,wght@0,400;0,600;1,400&display=swap');
    * { box-sizing: border-box; }
    body { margin: 0; background: #0f0a08; }
    button:hover:not(:disabled) { filter: brightness(1.15); }
    ::-webkit-scrollbar { width: 8px; height: 8px; }
    ::-webkit-scrollbar-track { background: #14100a; }
    ::-webkit-scrollbar-thumb { background: #3a2e20; border-radius: 4px; }
    ::-webkit-scrollbar-thumb:hover { background: #5a442e; }

    /* Tremblements d'écran progressifs */
    @keyframes shake-small {
      0%, 100% { transform: translate(0, 0); }
      25% { transform: translate(-2px, 1px); }
      50% { transform: translate(2px, -1px); }
      75% { transform: translate(-1px, 2px); }
    }
    @keyframes shake-medium {
      0%, 100% { transform: translate(0, 0); }
      10% { transform: translate(-5px, 2px) rotate(-0.3deg); }
      25% { transform: translate(5px, -3px) rotate(0.3deg); }
      40% { transform: translate(-4px, 4px) rotate(-0.2deg); }
      55% { transform: translate(4px, -2px) rotate(0.2deg); }
      70% { transform: translate(-3px, 1px); }
      85% { transform: translate(3px, -1px); }
    }
    @keyframes shake-large {
      0%, 100% { transform: translate(0, 0); }
      8% { transform: translate(-10px, 5px) rotate(-0.8deg); }
      18% { transform: translate(10px, -7px) rotate(0.8deg); }
      28% { transform: translate(-12px, 4px) rotate(-0.6deg); }
      38% { transform: translate(9px, -6px) rotate(0.7deg); }
      48% { transform: translate(-8px, 7px) rotate(-0.5deg); }
      58% { transform: translate(7px, -4px) rotate(0.4deg); }
      68% { transform: translate(-6px, 3px); }
      78% { transform: translate(5px, -3px); }
      88% { transform: translate(-3px, 2px); }
    }
    .shake-small { animation: shake-small 0.25s ease-in-out; }
    .shake-medium { animation: shake-medium 0.4s ease-in-out; }
    .shake-large { animation: shake-large 0.55s ease-in-out; }

    /* Flash de dégâts sur les cartes d'unités */
    @keyframes damage-flash {
      0% { box-shadow: 0 0 0 0 rgba(231, 76, 60, 0.9), inset 0 0 0 0 rgba(231, 76, 60, 0); background-color: rgba(231, 76, 60, 0.5) !important; }
      40% { box-shadow: 0 0 25px 8px rgba(231, 76, 60, 0.6), inset 0 0 30px 5px rgba(231, 76, 60, 0.3); }
      100% { box-shadow: 0 0 0 0 rgba(231, 76, 60, 0); background-color: inherit; }
    }
    .damage-flash { animation: damage-flash 0.5s ease-out; }

    /* Flash de crit plus intense (jaune/orange) */
    @keyframes crit-flash {
      0% { box-shadow: 0 0 0 0 rgba(255, 180, 50, 1); background-color: rgba(255, 180, 50, 0.55) !important; transform: scale(1.08); }
      50% { box-shadow: 0 0 40px 15px rgba(255, 100, 20, 0.7); transform: scale(1.03); }
      100% { box-shadow: 0 0 0 0 rgba(255, 180, 50, 0); transform: scale(1); }
    }
    .crit-flash { animation: crit-flash 0.6s ease-out; }

    /* Flash de soin sur les cartes alliées */
    @keyframes heal-flash {
      0% { box-shadow: 0 0 0 0 rgba(91, 168, 94, 0.9); background-color: rgba(91, 168, 94, 0.35) !important; }
      50% { box-shadow: 0 0 25px 8px rgba(91, 168, 94, 0.6); }
      100% { box-shadow: 0 0 0 0 rgba(91, 168, 94, 0); background-color: inherit; }
    }
    .heal-flash { animation: heal-flash 0.5s ease-out; }

    /* Nombres flottants de dégâts */
    @keyframes damage-float {
      0% { opacity: 0; transform: translate(-50%, 0) scale(0.6); }
      20% { opacity: 1; transform: translate(-50%, -18px) scale(1.1); }
      100% { opacity: 0; transform: translate(-50%, -55px) scale(0.95); }
    }
    .damage-float {
      position: absolute;
      left: 50%; top: 20%;
      font-family: 'Cinzel', serif;
      font-weight: 700;
      font-size: 22px;
      pointer-events: none;
      text-shadow: 0 0 8px rgba(0,0,0,0.9), 0 0 2px #000;
      animation: damage-float 1.1s ease-out forwards;
      z-index: 10;
    }
    .damage-float.crit { font-size: 30px; color: #ffb432 !important; text-shadow: 0 0 10px #ff5020, 0 0 4px #000; }
    .damage-float.heal { color: #5ba85e; }

    /* Icône de ciblage ennemi au-dessus d'un héros */
    @keyframes target-pulse {
      0%, 100% { opacity: 0.7; transform: translateX(-50%) scale(1); }
      50% { opacity: 1; transform: translateX(-50%) scale(1.15); }
    }
    .enemy-target-marker {
      position: absolute;
      top: -22px; left: 50%;
      transform: translateX(-50%);
      font-size: 22px;
      pointer-events: none;
      filter: drop-shadow(0 0 6px #e74c3c) drop-shadow(0 0 2px #000);
      animation: target-pulse 0.9s ease-in-out infinite;
      z-index: 5;
    }
  `}</style>;
}
