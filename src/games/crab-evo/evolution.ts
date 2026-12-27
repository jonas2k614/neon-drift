import type { CrabStats, EvoCard, EvoPath, SynergyId } from './types';

export const PATH_COLORS: Record<EvoPath, string> = {
  offense: '#e05a47', // 巨鉗猛攻 crimson
  defense: '#d99b26', // 棘甲壁壘 amber gold
  agility: '#2aa198', // 疾行遠程 teal
  forest: '#5da649', // 森林之友 moss emerald
};

export interface SynergyDefinition {
  id: SynergyId;
  paths: [EvoPath, EvoPath];
  color: string;
}

export const SYNERGIES: SynergyDefinition[] = [
  { id: 'heavy-beetle', paths: ['offense', 'defense'], color: '#f59e0b' },
  { id: 'mantis-raid', paths: ['offense', 'agility'], color: '#fb7185' },
  { id: 'ambush-jaws', paths: ['offense', 'forest'], color: '#84cc16' },
  { id: 'venom-storm', paths: ['defense', 'agility'], color: '#34d399' },
  { id: 'thorn-symbiosis', paths: ['defense', 'forest'], color: '#a3e635' },
  { id: 'phantom-swarm', paths: ['agility', 'forest'], color: '#2dd4bf' },
];

// Slot 1: 4 Evolution Paths
export const PATH_CARDS: EvoCard[] = [
  { id: 'path-offense', slot: 'path', path: 'offense', maxStacks: 6, icon: '🦀' },
  { id: 'path-defense', slot: 'path', path: 'defense', maxStacks: 6, icon: '🛡️' },
  { id: 'path-agility', slot: 'path', path: 'agility', maxStacks: 6, icon: '🏹' },
  { id: 'path-forest', slot: 'path', path: 'forest', maxStacks: 6, icon: '🌿' },
];

// Slot 2: 7 Core Combat Stats
export const COMBAT_CARDS: EvoCard[] = [
  { id: 'stat-attack', slot: 'combat', maxStacks: 8, icon: '⚔️' },
  { id: 'stat-attackSpeed', slot: 'combat', maxStacks: 8, icon: '⚡' },
  { id: 'stat-attackCount', slot: 'combat', maxStacks: 5, icon: '🔱' },
  { id: 'stat-attackRange', slot: 'combat', maxStacks: 6, icon: '🎯' },
  { id: 'stat-lifesteal', slot: 'combat', maxStacks: 5, icon: '🩸' },
  { id: 'stat-hp', slot: 'combat', maxStacks: 8, icon: '❤️' },
  { id: 'stat-defense', slot: 'combat', maxStacks: 8, icon: '🪨' },
];

// Slot 3: 4 Eco & Mobility Stats
export const ECO_CARDS: EvoCard[] = [
  { id: 'eco-moveSpeed', slot: 'eco', maxStacks: 6, icon: '💨' },
  { id: 'eco-stealth', slot: 'eco', maxStacks: 6, icon: '🍃' },
  { id: 'eco-xpBonus', slot: 'eco', maxStacks: 5, icon: '✨' },
  { id: 'eco-worldRate', slot: 'eco', maxStacks: 5, icon: '🦉' },
];

export const ALL_CARDS: EvoCard[] = [...PATH_CARDS, ...COMBAT_CARDS, ...ECO_CARDS];

export function createBaseCrabStats(): CrabStats {
  return {
    attack: 24,
    attackSpeed: 1.35,
    attackCount: 1,
    attackRange: 76,
    lifesteal: 0,
    hp: 115,
    maxHp: 115,
    defense: 6,
    moveSpeed: 176,
    stealth: 10,
    xpBonus: 1.0,
    ecoSpawnBonus: 1.0,
    pathLevels: {
      offense: 0,
      defense: 0,
      agility: 0,
      forest: 0,
    },
    cardStacks: {},
    primaryPath: null,
    secondaryPath: null,
    activeSynergy: null,
  };
}

/**
 * Low early XP curve (0:00-1:00 foundation phase) so players pick primary/secondary paths quickly.
 */
export function xpForNextLevel(level: number): number {
  if (level <= 4) {
    return 8 + level * 6;
  }
  return Math.round(16 + level * 9 + Math.pow(level - 2, 1.32) * 3.2);
}

/**
 * Stealth reduces enemy detection radius (higher stealth -> smaller radius).
 */
export function computeEnemyDetectRadius(stealth: number): number {
  const clamped = Math.max(0, Math.min(100, stealth));
  return Math.round(420 - clamped * 2.5); // 420px down to 170px
}

/**
 * Stealth accelerates de-aggro duration when breaking line of sight / entering bushes.
 */
export function computeDeaggroDuration(stealth: number): number {
  const clamped = Math.max(0, Math.min(100, stealth));
  return Number((1.4 + clamped * 0.032).toFixed(2)); // 1.4s up to 4.6s
}

function pickRandomEligible(pool: EvoCard[], stats: CrabStats, rng: () => number): EvoCard | null {
  const eligible = pool.filter((c) => (stats.cardStacks[c.id] ?? 0) < c.maxStacks);
  if (eligible.length === 0) return null;
  return eligible[Math.floor(rng() * eligible.length)];
}

/**
 * Structured 3-slot draft (anti-brick guarantee):
 * - Slot 1: 1 Evolution Path card
 * - Slot 2: 1 Core Combat Stat card
 * - Slot 3: 1 Eco & Mobility card
 */
export function rollEvolutionChoices(
  stats: CrabStats,
  rng: () => number = Math.random,
): EvoCard[] {
  const choices: EvoCard[] = [];
  const slot1 = pickRandomEligible(PATH_CARDS, stats, rng);
  const slot2 = pickRandomEligible(COMBAT_CARDS, stats, rng);
  const slot3 = pickRandomEligible(ECO_CARDS, stats, rng);

  if (slot1) choices.push(slot1);
  if (slot2) choices.push(slot2);
  if (slot3) choices.push(slot3);

  // Fallback fill if any pool is completely maxed
  if (choices.length < 3) {
    const remaining = ALL_CARDS.filter(
      (c) => (stats.cardStacks[c.id] ?? 0) < c.maxStacks && !choices.includes(c),
    );
    while (choices.length < 3 && remaining.length > 0) {
      const idx = Math.floor(rng() * remaining.length);
      choices.push(remaining.splice(idx, 1)[0]);
    }
  }
  return choices;
}

/**
 * Computes the SINGLE active synergy determined strictly by (primaryPath + secondaryPath),
 * active only when both reach >= Lv.2. Even if 3 or 4 paths are >= Lv.2, only this one applies.
 */
export function computeActiveSynergy(
  primary: EvoPath | null,
  secondary: EvoPath | null,
  pathLevels: Record<EvoPath, number>,
): SynergyId | null {
  if (!primary || !secondary || primary === secondary) return null;
  if (pathLevels[primary] < 2 || pathLevels[secondary] < 2) return null;
  const match = SYNERGIES.find(
    (s) =>
      (s.paths[0] === primary && s.paths[1] === secondary) ||
      (s.paths[0] === secondary && s.paths[1] === primary),
  );
  return match ? match.id : null;
}

export function hasSynergy(stats: CrabStats, id: SynergyId): boolean {
  return stats.activeSynergy === id;
}

export function hasInsectWings(stats: CrabStats): boolean {
  return stats.pathLevels.agility >= 2 || stats.pathLevels.forest >= 2;
}

/**
 * Updates primaryPath & secondaryPath using "first-reached tie-breaking":
 * a challenger only overtakes primary or secondary when its level is STRICTLY higher.
 */
function updatePathRanking(stats: CrabStats, upgradedPath: EvoPath): void {
  const lv = stats.pathLevels[upgradedPath];
  if (stats.primaryPath === null) {
    stats.primaryPath = upgradedPath;
    return;
  }
  if (upgradedPath === stats.primaryPath) {
    return;
  }
  const primaryLv = stats.pathLevels[stats.primaryPath];
  if (lv > primaryLv) {
    stats.secondaryPath = stats.primaryPath;
    stats.primaryPath = upgradedPath;
    return;
  }
  if (stats.secondaryPath === null) {
    stats.secondaryPath = upgradedPath;
    return;
  }
  if (upgradedPath === stats.secondaryPath) {
    return;
  }
  const secondaryLv = stats.pathLevels[stats.secondaryPath];
  if (lv > secondaryLv) {
    stats.secondaryPath = upgradedPath;
  }
}

/**
 * Applies a card from any of the 3 slots and updates primary/secondary paths & single synergy.
 */
export function applyEvolutionCard(stats: CrabStats, cardId: string): boolean {
  const card = ALL_CARDS.find((c) => c.id === cardId);
  if (!card) return false;
  const current = stats.cardStacks[card.id] ?? 0;
  if (current >= card.maxStacks) return false;

  stats.cardStacks[card.id] = current + 1;

  switch (card.id) {
    // Slot 1: Path Upgrades
    case 'path-offense':
      stats.pathLevels.offense += 1;
      stats.attack = Math.round(stats.attack + 9);
      stats.attackRange = Math.min(150, stats.attackRange + 8);
      updatePathRanking(stats, 'offense');
      break;
    case 'path-defense':
      stats.pathLevels.defense += 1;
      stats.maxHp += 34;
      stats.hp = Math.min(stats.maxHp, stats.hp + 34);
      stats.defense += 6;
      updatePathRanking(stats, 'defense');
      break;
    case 'path-agility':
      stats.pathLevels.agility += 1;
      stats.moveSpeed = Math.min(340, stats.moveSpeed + 15);
      stats.attackSpeed = Number((stats.attackSpeed + 0.14).toFixed(2));
      updatePathRanking(stats, 'agility');
      break;
    case 'path-forest':
      stats.pathLevels.forest += 1;
      stats.stealth = Math.min(100, stats.stealth + 14);
      updatePathRanking(stats, 'forest');
      break;

    // Slot 2: 7 Core Combat Stats
    case 'stat-attack':
      stats.attack = Math.round(stats.attack * 1.2 + 4);
      break;
    case 'stat-attackSpeed':
      stats.attackSpeed = Number((stats.attackSpeed * 1.18).toFixed(2));
      break;
    case 'stat-attackCount':
      stats.attackCount = Math.min(6, stats.attackCount + 1);
      break;
    case 'stat-attackRange':
      stats.attackRange = Math.min(155, stats.attackRange + 14);
      break;
    case 'stat-lifesteal':
      stats.lifesteal = Number(Math.min(0.35, stats.lifesteal + 0.06).toFixed(2));
      break;
    case 'stat-hp':
      stats.maxHp += 40;
      stats.hp = Math.min(stats.maxHp, stats.hp + 40);
      break;
    case 'stat-defense':
      stats.defense += 7;
      break;

    // Slot 3: 4 Eco & Mobility Stats
    case 'eco-moveSpeed':
      stats.moveSpeed = Math.min(340, stats.moveSpeed + 22);
      break;
    case 'eco-stealth':
      stats.stealth = Math.min(100, stats.stealth + 18);
      break;
    case 'eco-xpBonus':
      stats.xpBonus = Number((stats.xpBonus + 0.25).toFixed(2));
      break;
    case 'eco-worldRate':
      stats.ecoSpawnBonus = Number((stats.ecoSpawnBonus + 0.3).toFixed(2));
      break;
  }

  stats.activeSynergy = computeActiveSynergy(
    stats.primaryPath,
    stats.secondaryPath,
    stats.pathLevels,
  );
  return true;
}

/**
 * Primary path (first-reached highest level) decides active skill & main body appearance.
 */
export function getDominantPath(stats: CrabStats): EvoPath {
  return stats.primaryPath ?? 'agility';
}

/**
 * Secondary path (first-reached second-highest level >= 1) decides secondary skill & accent visuals.
 */
export function getSecondaryPath(stats: CrabStats): EvoPath | null {
  return stats.secondaryPath;
}

/**
 * Computes thorns reflection damage from Defense path + defense stat + active fortress shield.
 */
export function computeThornsDamage(
  incomingDamage: number,
  stats: CrabStats,
  fortressActive: boolean,
): number {
  const baseRatio = stats.pathLevels.defense * 0.55 + (fortressActive ? 1.25 : 0);
  if (baseRatio <= 0) return 0;
  return Math.round(incomingDamage * baseRatio + stats.defense * 1.0);
}

/**
 * Computes melee damage bonus from Mantis Raid synergy (speed -> melee damage).
 */
export function computeMantisMeleeBonus(stats: CrabStats): number {
  if (!hasSynergy(stats, 'mantis-raid')) return 1;
  const speedRatio = Math.max(0, (stats.moveSpeed - 150) / 100);
  return Number((1 + speedRatio * 0.35).toFixed(2));
}

/**
 * Computes permanent Forest Friend beetle cap:
 * - Primary Forest: full pack (2..5)
 * - Secondary Forest (森靈庇護): 1..2 helper beetles
 * - Otherwise: 0
 */
export function computePermanentAllyCap(stats: CrabStats): number {
  if (stats.primaryPath === 'forest') {
    return Math.min(5, 1 + stats.pathLevels.forest);
  }
  if (stats.secondaryPath === 'forest' && stats.pathLevels.forest > 0) {
    return Math.min(2, stats.pathLevels.forest);
  }
  return 0;
}

/**
 * Estimates sustained single-target DPS & Effective HP for automated balance testing.
 */
export function estimateBuildBalance(stats: CrabStats): { dps: number; ehp: number } {
  const offenseBonus = 1 + stats.pathLevels.offense * 0.1;
  const multiStrike = 1 + Math.max(0, stats.attackCount - 1) * 0.35;
  const meleeDps =
    stats.attack * offenseBonus * multiStrike * computeMantisMeleeBonus(stats) * stats.attackSpeed;

  let rangedDps = 0;
  if (stats.pathLevels.agility > 0) {
    const count = Math.min(5, stats.attackCount + Math.floor(stats.pathLevels.agility / 2));
    const cadence = 1 / Math.max(0.32, 0.96 / Math.sqrt(stats.attackSpeed));
    rangedDps = count * (stats.attack * 0.52) * cadence;
  }

  const allies = computePermanentAllyCap(stats);
  const allyDps = allies * ((stats.attack * 0.42) / 0.68);
  const thornsDps =
    stats.pathLevels.defense > 0 ? computeThornsDamage(20, stats, false) / 0.85 : 0;

  const armorMit = stats.defense / (stats.defense + 40);
  const ehp = Math.round(stats.maxHp / (1 - armorMit));

  return {
    dps: Math.round(meleeDps + rangedDps + allyDps + thornsDps),
    ehp,
  };
}
