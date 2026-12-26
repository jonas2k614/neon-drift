import type { ControlMode } from '../engine';

export type Locale = 'zh-TW' | 'en';
export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';
export type ObstacleKind = 'bar' | 'diamond' | 'sweeper' | 'orb-gate';
export type PickupKind = 'shield' | 'slowmo' | 'orb';
export type ShipShape = 'arrow' | 'diamond' | 'wing' | 'nova' | 'prism';

export interface SkinDefinition {
  id: string;
  shape: ShipShape;
  primary: string;
  secondary: string;
  core: string;
  unlockType: 'default' | 'bestScore' | 'bestCombo' | 'totalNearMisses';
  unlockTarget: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  nearMissRadius: number;
  hasShield: boolean;
  invincibleTimer: number;
  tilt: number;
}

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  color: string;
  nearMissed: boolean;
  smashed: boolean;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  radius: number;
  vy: number;
  pulse: number;
  collected: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface RunStats {
  score: number;
  combo: number;
  maxCombo: number;
  nearMisses: number;
  survivalTime: number;
  feverGauge: number; // 0..100
  feverTimer: number;
  slowMoTimer: number;
  isNewBest: boolean;
  newlyUnlockedSkins: string[];
}

export interface GameSettings {
  controlMode: ControlMode;
  muted: boolean;
  locale: Locale;
  debugEnabled: boolean;
}

export interface DebugOptions {
  showHitboxes: boolean;
  godMode: boolean;
}

export interface SaveData extends Record<string, unknown> {
  bestScore: number;
  bestCombo: number;
  totalNearMisses: number;
  totalRuns: number;
  selectedSkinId: string;
  unlockedSkinIds: string[];
  settings: GameSettings;
}
