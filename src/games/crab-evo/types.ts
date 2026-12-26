export type EvoPath = 'offense' | 'defense' | 'agility' | 'forest';
export type CrabPhase = 'menu' | 'playing' | 'levelup' | 'paused' | 'victory' | 'gameover';
export type EnemyKind = 'mite' | 'hornet' | 'beetle-brute' | 'boss';

export interface EvoCard {
  id: string;
  path: EvoPath;
  maxStacks: number;
  icon: string;
}

export interface CrabStats {
  hp: number;
  maxHp: number;
  hpRegen: number;
  damage: number;
  attackRate: number; // attacks per second
  clawRange: number;
  critChance: number;
  damageReduction: number; // 0..0.65
  thornsRatio: number; // reflected damage ratio + flat bonus
  moveSpeed: number;
  dodgeChance: number; // 0..0.55
  rangedCount: number; // 0 = melee only, >0 = auto ranged needles
  rangedDamage: number;
  pickupRadius: number;
  allyCap: number;
  stealthDuration: number; // >0 enables periodic/skill camouflage
  charmChance: number; // chance on kill to convert a forest helper
  pathLevels: Record<EvoPath, number>;
  cardStacks: Record<string, number>;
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
}

export interface XpGem {
  id: number;
  x: number;
  y: number;
  value: number;
  magnetized: boolean;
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

export interface CrabRunSummary {
  survivalTime: number;
  kills: number;
  level: number;
  dominantPath: EvoPath;
  bossDefeated: boolean;
  endlessMode: boolean;
  hp: number;
  maxHp: number;
  xp: number;
  xpNeeded: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  stealthTimer: number;
  fortressTimer: number;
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
