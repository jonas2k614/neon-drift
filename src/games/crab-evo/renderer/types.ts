import type { JoystickVisualState, ParticleSystem } from '../../../engine';
import type {
  Afterimage,
  BearTrap,
  BiomeKind,
  BossTelegraph,
  CrabDebugOptions,
  CrabPhase,
  CrabStats,
  Enemy,
  FloatingNum,
  ForestAlly,
  ForestHunter,
  LightningStrike,
  MapBiomeZone,
  MapBush,
  MapCave,
  MapFruit,
  MapGreatTree,
  MapHazard,
  MapOwl,
  MeatCarcass,
  MossDecoy,
  PathChest,
  Projectile,
  SlashEffect,
  WeatherKind,
  XpGem,
} from '../types';

export const CHIBI_INK = '#1e2b1f';
export const SHADOW_COLOR = 'rgba(20, 38, 22, 0.28)';

export interface ForestRenderState {
  width: number;
  height: number;
  cameraZoom: number;
  visionClearRadius: number;
  visionFogAlpha: number;
  flightBlend: number;
  shakeTimer: number;
  phase: CrabPhase;
  survivalTime: number;
  weather: WeatherKind;
  nightFactor: number;
  biome: BiomeKind;
  heatStunTimer: number;
  chillSlowTimer: number;
  trapSnareTimer: number;
  stomachAcheTimer: number;
  levelAtCap: boolean;
  playerX: number;
  playerY: number;
  facingAngle: number;
  walkCycle: number;
  hitInvuln: number;
  stealthTimer: number;
  fortressTimer: number;
  frenzyTimer: number;
  flightTimer: number;
  barrierShield: number;
  ambushStacks: number;
  inBush: boolean;
  inCave: boolean;
  bushForageProgress: number;
  caveDwellProgress: number;
  stats: CrabStats;
  debug: CrabDebugOptions;
  bushes: MapBush[];
  greatTrees: MapGreatTree[];
  caves: MapCave[];
  fruits: MapFruit[];
  carcasses: MeatCarcass[];
  hazards: MapHazard[];
  bearTraps: BearTrap[];
  lightningStrikes: LightningStrike[];
  biomes: MapBiomeZone[];
  owl: MapOwl;
  hunter: ForestHunter;
  enemies: Enemy[];
  allies: ForestAlly[];
  mossDecoys: MossDecoy[];
  projectiles: Projectile[];
  gems: XpGem[];
  pathChests: PathChest[];
  bossTelegraphs: BossTelegraph[];
  slashes: SlashEffect[];
  afterimages: Afterimage[];
  floatingNums: FloatingNum[];
  particles: ParticleSystem;
  joystickVisual: JoystickVisualState;
}
