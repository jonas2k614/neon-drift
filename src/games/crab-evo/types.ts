export type EvoPath = 'offense' | 'defense' | 'agility' | 'forest';
export type DifficultyId = 'relaxed' | 'normal' | 'hard' | 'king';

export interface DifficultyConfig {
  id: DifficultyId;
  color: string;
  enemyHpMult: number;
  enemyDamageMult: number;
  enemySpeedMult: number;
  bossHpMult: number;
  bossCadenceMult: number;
  spawnRateMult: number;
  xpGainMult: number;
}

export type CoreStatId =
  | 'attack'
  | 'lifesteal'
  | 'crit'
  | 'hp'
  | 'defense'
  | 'shieldRate'
  | 'attackSpeed'
  | 'moveSpeed'
  | 'attackRange'
  | 'stealth'
  | 'friendship'
  | 'regen';

export type CardSlot = 'primary-stat' | 'cross-stat' | 'eco';

export type CreatureForm =
  | 'proto'
  | 'stag-crab'
  | 'armored-beetle'
  | 'swift-mantis'
  | 'forest-spirit';

export type SynergyId =
  | 'heavy-beetle'
  | 'mantis-raid'
  | 'ambush-jaws'
  | 'venom-storm'
  | 'thorn-symbiosis'
  | 'phantom-swarm';

export type WeatherKind = 'normal' | 'cold' | 'heat' | 'extreme-cold' | 'extreme-heat';
export type BiomeKind = 'forest' | 'icefield' | 'volcano';
export type FruitKind = 'berry' | 'mushroom' | 'fruit' | 'nut';
export type HazardKind = 'thorn' | 'rock';

export type CrabPhase = 'menu' | 'playing' | 'levelup' | 'paused' | 'victory' | 'gameover';
export type EnemyDiet = 'carnivore' | 'herbivore';
export type EnemyKind =
  | 'mite'
  | 'hornet'
  | 'beetle-brute'
  | 'elite-venom'
  | 'ice-guardian'
  | 'fire-guardian'
  | 'forest-rabbit'
  | 'moss-tortoise'
  | 'boss';
export type BossTier = 1 | 2 | 3;
export type VictoryStyle = 'predator' | 'endurance' | 'sky-ghost' | 'harmony';

export type TerrainDebuffSource = 'bee-sting' | 'falcon-dive' | 'cave-beast';

export interface TerrainDebuff {
  source: TerrainDebuffSource;
  stat: CoreStatId;
  ratio: number; // e.g. 0.22 => -22% effective stat while active
  timer: number;
  maxTimer: number;
}

export interface EvoCard {
  id: string;
  slot: CardSlot;
  statId?: CoreStatId;
  path?: EvoPath;
  maxStacks: number;
  icon: string;
}

/**
 * 12 core stats grouped 3-per-path (Offense / Defense / Agility / Forest).
 * Each stat accumulates evolution points (+5 per card):
 * - 15 pts: Tier 1 Organ Awakening
 * - 30 pts: Tier 2 Apex Metamorphosis
 * Path total >= 30 unlocks Apex Active Skill; >= 45/60/75... stacks Endless Overdrive.
 */
export interface CrabStats {
  // 12 Evolution Scales (0..60+, +5 per card)
  statPoints: Record<CoreStatId, number>;

  // Derived real combat values
  attack: number;
  lifesteal: number; // 0..0.4
  critChance: number; // 0..0.75
  hp: number;
  maxHp: number;
  defense: number;
  shieldCooldownBase: number; // seconds
  attackSpeed: number; // attacks per second
  moveSpeed: number;
  attackRange: number; // px
  stealth: number; // 0..100: reduces enemy tracking speed & detection
  friendship: number; // 0..100: charm/ally probability
  hpRegen: number; // HP/sec

  // Environment / Eco multipliers & 4 Environmental Factors (0..100)
  xpBonus: number;
  ecoSpawnBonus: number;
  pickupRadius: number;
  coldAdapt: number; // 0..100 (Fur): resists cold slow & extreme cold HP drain
  heatAdapt: number; // 0..100 (Sweat Glands): resists heat stun & extreme heat HP drain
  vision: number; // 0..100: clears forest mist & night darkness
  perception: number; // 0..100 (Smell/Sense): senses owls, weather forecast, ambushes & threats

  // Derived Path, Behavior Affinity & Synergy Progression
  pathPoints: Record<EvoPath, number>;
  behaviorAffinity: Record<EvoPath, number>;
  cardStacks: Record<string, number>;
  primaryPath: EvoPath | null;
  secondaryPath: EvoPath | null;
  activeSynergy: SynergyId | null;
  pureMasteryPath: EvoPath | null;
  fusionSkill: SynergyId | null;
  isApexSkill: boolean;
  overdriveStacks: number;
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
  markedTimer: number;
  vulnerableTimer: number;
  aggroLostTimer: number;
  shootTimer: number;
  bossTier?: BossTier;
  biomeId?: string;
  pacified?: boolean;
  diet?: EnemyDiet;
  fleeing?: boolean;
  sleepTimer?: number;
  stunTimer?: number;
  heatStunCooldown?: number;
  chillTimer?: number;
  snareTimer?: number;
  climateCheckTimer?: number;
  aliveTimer?: number;
  peaceProgress?: number;
}

export interface ForestAlly {
  id: number;
  x: number;
  y: number;
  radius: number;
  damage: number;
  orbitAngle: number;
  attackCooldown: number;
  life: number; // -1 = permanent, >0 = temporary
  tint: string;
  elite?: boolean; // 30pt Friendship Apex beetle or recruited biome guardian
}

export interface MossDecoy {
  x: number;
  y: number;
  life: number;
  maxLife: number;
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
  pollenTrail?: boolean;
  marksTarget?: boolean;
  canSplit?: boolean; // 30pt Attack Range Apex split spines
  homing?: boolean; // Long-range auto-tracking needles
  isHunterHazard?: boolean; // Pure-negative Hunter rifle round (no dodge/graze/temper XP)
  isSlashWave?: boolean; // Linear crescent slash wave (狂爪連斬)
  critHit?: boolean; // Forces crit styling & bonus hit feel
  hitEnemyIds?: number[]; // Prevents a single piercing slash wave from multi-hitting the same target every frame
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
  coneHalfAngle?: number;
}

export interface Afterimage {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
  flying?: boolean;
}

export interface FloatingNum {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  isCrit?: boolean;
}

export interface BossTelegraph {
  kind: 'charge' | 'cone' | 'ring' | 'cross';
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  timer: number;
  duration: number;
  bossTier: BossTier;
}

export interface AmbushEncounter {
  tier: 1 | 2 | 3;
  kind: 'mite' | 'hornet' | 'beetle-brute';
  triggered: boolean;
}

export interface MapFruit {
  id: number;
  kind: FruitKind;
  x: number;
  y: number;
  consumed: boolean;
  respawnTimer: number;
  eatProgress?: number;
}

export interface MeatCarcass {
  id: number;
  kind: 'forest-rabbit' | 'moss-tortoise';
  x: number;
  y: number;
  life: number;
  maxLife: number;
  eatProgress: number;
}

export interface MapBush {
  id: number;
  x: number;
  y: number;
  radius: number;
  healCooldown: number;
  forageCooldown: number;
  stingCooldown: number;
  ambush?: AmbushEncounter;
}

export interface MapGreatTree {
  id: number;
  x: number;
  y: number;
  radius: number;
  used: boolean;
  xpCooldown: number;
  falconCooldown: number;
  ambush?: AmbushEncounter;
}

export interface MapCave {
  id: number;
  x: number;
  y: number;
  radius: number;
  dwellCooldown: number;
  hazardCooldown: number;
}

export interface MapHazard {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  radius: number;
}

export interface MapBiomeZone {
  id: string;
  kind: 'icefield' | 'volcano';
  x: number;
  y: number;
  radius: number;
  crystalX: number;
  crystalY: number;
  guardianSpawned: boolean;
  geneCollected: boolean;
  respawnTimer: number;
}

export interface MapOwl {
  active: boolean;
  x: number;
  y: number;
  life: number;
  bob: number;
  fleeCooldown?: number;
}

export type HunterState = 'patrol' | 'aim' | 'reload';

export interface ForestHunter {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: HunterState;
  life: number;
  stateTimer: number;
  aimAngle: number;
  aimDuration: number;
  aimLocked: boolean;
  trapCooldown: number;
  walkCycle: number;
}

export interface BearTrap {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  armed: boolean;
}

export interface LightningStrike {
  id: number;
  x: number;
  y: number;
  radius: number;
  timer: number; // warning countdown > 0 before strike impacts
  duration: number;
  struck: boolean;
  flashLife: number; // post-impact sky-to-ground lightning bolt flash
}

export interface UpgradeEvolutionSnapshot {
  cardId: string;
  formChanged: boolean;
  prevForm: CreatureForm;
  nextForm: CreatureForm;
  primarySkillChanged: boolean;
  primarySkillStat: CoreStatId;
  secondarySkillStat: CoreStatId | null;
  unlockedTier1: CoreStatId[];
  unlockedTier2: CoreStatId[];
  unlockedSynergy: SynergyId | null;
  unlockedPureMastery?: EvoPath | null;
  unlockedFusion: SynergyId | null;
  unlockedApex: boolean;
}

export interface RunEcoTelemetry {
  tamedCount: number;
  forageCount: number;
  dodgeCount: number;
  flightSeconds: number;
  damageAbsorbed: number;
  stormsSurvived: number;
  caveDwells: number;
  bushEvades: number;
}

export interface CrabRunSummary {
  difficulty: DifficultyId;
  survivalTime: number;
  kills: number;
  level: number;
  levelCap: number;
  speciesLeapGenes: number;
  dominantPath: EvoPath;
  secondaryPath: EvoPath | null;
  activeSynergy: SynergyId | null;
  pureMasteryPath?: EvoPath | null;
  primaryPathShare?: number;
  fusionSkill: SynergyId | null;
  creatureForm: CreatureForm;
  isApexSkill: boolean;
  overdriveStacks: number;
  bossDefeated: boolean;
  endlessMode: boolean;
  hp: number;
  maxHp: number;
  barrierShield: number;
  xp: number;
  xpNeeded: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  primarySkillStat: CoreStatId;
  secondarySkillStat: CoreStatId | null;
  secondarySkillPath?: EvoPath | null;
  secondarySkillKind?: 'pure-mastery' | 'organ' | null;
  secondarySkillCooldown: number;
  secondarySkillMaxCooldown: number;
  stealthTimer: number;
  fortressTimer: number;
  frenzyTimer: number;
  flightTimer: number;
  ambushStacks: number;
  hasWings: boolean;
  bossHpRatio: number | null;
  activeBossTier: BossTier | null;
  weather: WeatherKind;
  weatherTimer: number;
  forecastWeather: WeatherKind | null;
  forecastCountdown: number;
  biome: BiomeKind;
  nightFactor: number;
  heatStunTimer: number;
  chillSlowTimer: number;
  stomachAcheTimer?: number;
  coldAdapt: number;
  heatAdapt: number;
  vision: number;
  perception: number;
  pathPoints: Record<EvoPath, number>;
  statPoints: Record<CoreStatId, number>;
  dominantAffinity?: EvoPath | null;
  behaviorXpBreakdown?: Record<EvoPath, number>;
  kineticCharge?: number;
  temperCharge?: number;
  huntCombo?: number;
  hunterActive?: boolean;
  hunterTimer?: number;
  hunterOmenCountdown?: number;
  hunterState?: HunterState;
  trapSnareTimer?: number;
  bearTrapCount?: number;
  lightningActiveCount?: number;
  bloomRegenTimer?: number;
  crimsonMawTimer?: number;
  crimsonMawLifestealBonus?: number;
  activeDebuffs?: TerrainDebuff[];
  inCave?: boolean;
  bossEndureRemaining?: number | null;
  bossPeaceProgress?: number | null;
  bossPeaceEligible?: boolean;
  victoryStyle?: VictoryStyle | null;
  biomeTemperProgress?: number;
  climateMasteryActive?: 'cold' | 'heat' | null;
  vitalityActive?: boolean;
  shelterFatigued?: boolean;
  ecoStats?: RunEcoTelemetry;
  lastUpgrade?: UpgradeEvolutionSnapshot | null;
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
  difficulty: DifficultyId;
  clearedDifficulties: DifficultyId[];
  playtestMode?: boolean;
  unlockedSpecies?: string[];
  unlockedTitles?: VictoryStyle[];
}
