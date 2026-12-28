import type { DifficultyConfig, DifficultyId } from './types';

export const DIFFICULTY_ORDER: DifficultyId[] = ['relaxed', 'normal', 'hard', 'king'];

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  relaxed: {
    id: 'relaxed',
    color: '#4ade80',
    enemyHpMult: 0.75,
    enemyDamageMult: 0.72,
    enemySpeedMult: 0.92,
    bossHpMult: 0.72,
    bossCadenceMult: 0.88,
    spawnRateMult: 0.85,
    xpGainMult: 1.25,
  },
  normal: {
    id: 'normal',
    color: '#fbbf24',
    enemyHpMult: 1.0,
    enemyDamageMult: 1.0,
    enemySpeedMult: 1.0,
    bossHpMult: 1.0,
    bossCadenceMult: 1.0,
    spawnRateMult: 1.0,
    xpGainMult: 1.0,
  },
  hard: {
    id: 'hard',
    color: '#fb923c',
    enemyHpMult: 1.35,
    enemyDamageMult: 1.3,
    enemySpeedMult: 1.08,
    bossHpMult: 1.4,
    bossCadenceMult: 1.12,
    spawnRateMult: 1.18,
    xpGainMult: 1.05,
  },
  king: {
    id: 'king',
    color: '#f43f5e',
    enemyHpMult: 1.75,
    enemyDamageMult: 1.6,
    enemySpeedMult: 1.15,
    bossHpMult: 1.85,
    bossCadenceMult: 1.24,
    spawnRateMult: 1.32,
    xpGainMult: 1.12,
  },
};

export function getDifficultyConfig(id: DifficultyId): DifficultyConfig {
  return DIFFICULTIES[id] ?? DIFFICULTIES.normal;
}

export function isValidDifficulty(value: unknown): value is DifficultyId {
  return typeof value === 'string' && value in DIFFICULTIES;
}
