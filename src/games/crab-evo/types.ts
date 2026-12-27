export type EvoPath = 'offense' | 'defense' | 'agility' | 'forest';
export type CardSlot = 'path' | 'combat' | 'eco';
export type SynergyId =
  | 'heavy-beetle'
  | 'mantis-raid'
  | 'ambush-jaws'
  | 'venom-storm'
  | 'thorn-symbiosis'
  | 'phantom-swarm';

export type CrabPhase = 'menu' | 'playing' | 'levelup' | 'paused' | 'victory' | 'gameover';
export type EnemyKind = 'mite' | 'hornet' | 'beetle-brute' | 'elite-venom' | 'boss';

export interface EvoCard {
  id: string;
  slot: CardSlot;
  path?: EvoPath;
  maxStacks: number;
  icon: string;
}

/**
 * 9 core combat/survival stats + eco multipliers & path progression.
 * Core 9: attack, attackSpeed, attackCount, attackRange, lifesteal,
 *         hp/maxHp, defense, moveSpeed, stealth.
 */
export interface CrabStats {
  // 9 Core Stats
  attack: number;
  attackSpeed: number; // attacks per second
  attackCount: number; // number of strikes / projectiles
  attackRange: number; // px
  lifesteal: number; // 0..0.35 ratio of damage healed
  hp: number;
  maxHp: number;
  defense: number; // flat/mitigation + thorns base
  moveSpeed: number;
  stealth: number; // 0..100: smaller enemy detection radius & faster de-aggro

  // Eco & Progression
  xpBonus: number; // multiplier, e.g. 1.0 = 100%
  ecoSpawnBonus: number; // multiplier for fruit & owl spawn rate
  pathLevels: Record<EvoPath, number>;
  cardStacks: Record<string, number>;
  primaryPath: EvoPath | null;
  secondaryPath: EvoPath | null;
  activeSynergy: SynergyId | null;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  xpValue: number;
  hitFlash: number;
  wobble: number;
  markedTimer: number; // Phantom Swarm mark
  vulnerableTimer: number; // Rending Cleave armor break
  aggroLostTimer: number; // de-aggro duration
  shootTimer: number; // ranged enemy attack timer
}

export interface ForestAlly {
  id: number;
  x: number;
  y: number;
  radius: number;
  damage: number;
  orbitAngle: number;
  attackCooldown: number;
  life: number; // -1 = permanent, >0 = temporary summon
  tint: string;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  pierce: number;
  color: string;
  fromEnemy?: boolean;
  pollenTrail?: boolean; // Phantom Swarm visual
  marksTarget?: boolean;
}

export interface XpGem {
  id: number;
  x: number;
  y: number;
  value: number;
  magnetized: boolean;
}

export interface PathChest {
  id: number;
  x: number;
  y: number;
  pulse: number;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  fullCircle?: boolean;
}

export interface Afterimage {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface BossTelegraph {
  kind: 'charge' | 'cone';
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number; // corridor width or cone half-angle in radians
  timer: number;
  duration: number;
}

export interface MapFruit {
  id: number;
  x: number;
  y: number;
  respawnTimer: number; // 0 = available
}

export interface MapBush {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface MapGreatTree {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface MapOwl {
  active: boolean;
  x: number;
  y: number;
  life: number;
  bob: number;
}

export interface CrabRunSummary {
  survivalTime: number;
  kills: number;
  level: number;
  dominantPath: EvoPath;
  secondaryPath: EvoPath | null;
  activeSynergy: SynergyId | null;
  bossDefeated: boolean;
  endlessMode: boolean;
  hp: number;
  maxHp: number;
  barrierShield: number;
  xp: number;
  xpNeeded: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  stealthTimer: number;
  fortressTimer: number;
  frenzyTimer: number;
  flightTimer: number;
  ambushStacks: number;
  hasWings: boolean;
  bossHpRatio: number | null;
  pathLevels: Record<EvoPath, number>;
}

export interface CrabDebugOptions {
  showHitboxes: boolean;
  godMode: boolean;
}

export interface CrabSaveData extends Record<string, unknown> {
  bestTime: number;
  bestKills: number;
  clears: number;
  totalRuns: number;
}
