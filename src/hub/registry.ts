import { crabEvoEntry } from '../games/crab-evo/CrabEvoModule';
import { neonDriftEntry } from '../games/neon-drift/NeonDriftModule';
import type { MiniGameEntry } from './types';

/**
 * Central registry of all mini-games available in the Pocket Arcade Hub.
 * To add a new game, implement MiniGameEntry and append it here.
 */
export const MINI_GAMES: MiniGameEntry[] = [crabEvoEntry, neonDriftEntry];
