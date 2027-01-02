import { addStatPoints, createBaseCrabStats } from '../evolution';
import type { CoreStatId, CrabStats } from '../types';

export type SandboxPresetId =
  | 'proto'
  | 'offense-10'
  | 'offense-15'
  | 'offense-30'
  | 'offense-40'
  | 'defense-10'
  | 'defense-15'
  | 'defense-30'
  | 'defense-40'
  | 'agility-10'
  | 'agility-15'
  | 'agility-30'
  | 'agility-40'
  | 'forest-10'
  | 'forest-15'
  | 'forest-30'
  | 'forest-40'
  | 'fusion-heavy-beetle'
  | 'fusion-mantis-raid'
  | 'fusion-thorn-symbiosis'
  | 'fusion-phantom-swarm';

export const SANDBOX_PRESET_GRANTS: Record<SandboxPresetId, Array<[CoreStatId, number]>> = {
  proto: [],
  'offense-10': [['attack', 10]],
  'offense-15': [['attack', 15]],
  'offense-30': [
    ['attack', 15],
    ['crit', 10],
    ['lifesteal', 5],
  ],
  'offense-40': [
    ['attack', 20],
    ['crit', 10],
    ['lifesteal', 10],
  ],
  'defense-10': [['defense', 10]],
  'defense-15': [['defense', 15]],
  'defense-30': [
    ['defense', 15],
    ['hp', 10],
    ['shieldRate', 5],
  ],
  'defense-40': [
    ['defense', 20],
    ['hp', 10],
    ['shieldRate', 10],
  ],
  'agility-10': [['moveSpeed', 10]],
  'agility-15': [['moveSpeed', 15]],
  'agility-30': [
    ['moveSpeed', 15],
    ['attackRange', 10],
    ['attackSpeed', 5],
  ],
  'agility-40': [
    ['moveSpeed', 20],
    ['attackRange', 10],
    ['attackSpeed', 10],
  ],
  'forest-10': [['friendship', 10]],
  'forest-15': [['friendship', 15]],
  'forest-30': [
    ['friendship', 15],
    ['regen', 10],
    ['stealth', 5],
  ],
  'forest-40': [
    ['friendship', 20],
    ['regen', 10],
    ['stealth', 10],
  ],
  'fusion-heavy-beetle': [
    ['attack', 25],
    ['defense', 15],
  ],
  'fusion-mantis-raid': [
    ['attack', 25],
    ['moveSpeed', 15],
  ],
  'fusion-thorn-symbiosis': [
    ['defense', 25],
    ['friendship', 15],
  ],
  'fusion-phantom-swarm': [
    ['moveSpeed', 25],
    ['friendship', 15],
  ],
};

/**
 * Constructs a fresh CrabStats snapshot for a Sandbox preset while preserving
 * the player's current environmental organ adaptations.
 */
export function buildSandboxPresetStats(
  preset: SandboxPresetId,
  prevEnv: Pick<CrabStats, 'coldAdapt' | 'heatAdapt' | 'vision' | 'perception'>,
): CrabStats {
  const next = createBaseCrabStats();
  next.coldAdapt = prevEnv.coldAdapt;
  next.heatAdapt = prevEnv.heatAdapt;
  next.vision = prevEnv.vision;
  next.perception = prevEnv.perception;
  for (const [statId, pts] of SANDBOX_PRESET_GRANTS[preset]) {
    addStatPoints(next, statId, pts);
  }
  next.hp = next.maxHp;
  return next;
}
