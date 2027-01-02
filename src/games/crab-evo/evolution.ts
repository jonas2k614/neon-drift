import type {
  CoreStatId,
  CrabStats,
  CreatureForm,
  EnemyKind,
  EvoCard,
  EvoPath,
  FruitKind,
  SynergyId,
  WeatherKind,
} from './types';

export const FUSION_COMBINED_THRESHOLD = 40;
export const PURE_MASTERY_MIN_TOTAL = 40;
export const PURE_MASTERY_MIN_PRIMARY = 30;
export const PURE_MASTERY_SHARE_THRESHOLD = 0.7;
export const CREATURE_MORPH_THRESHOLD = 10;
export const BASE_LEVEL_CAP = 12;
export const SPECIES_LEAP_CAP_BONUS = 6;

export const PATH_COLORS: Record<EvoPath, string> = {
  offense: '#e05a47', // 攻
  defense: '#d99b26', // 防
  agility: '#2aa198', // 敏
  forest: '#5da649', // 森
};

export const STAT_TO_PATH: Record<CoreStatId, EvoPath> = {
  attack: 'offense',
  lifesteal: 'offense',
  crit: 'offense',
  hp: 'defense',
  defense: 'defense',
  shieldRate: 'defense',
  attackSpeed: 'agility',
  moveSpeed: 'agility',
  attackRange: 'agility',
  stealth: 'forest',
  friendship: 'forest',
  regen: 'forest',
};

export const PATH_STATS: Record<EvoPath, CoreStatId[]> = {
  offense: ['attack', 'lifesteal', 'crit'],
  defense: ['hp', 'defense', 'shieldRate'],
  agility: ['attackSpeed', 'moveSpeed', 'attackRange'],
  forest: ['stealth', 'friendship', 'regen'],
};

export interface SynergyDefinition {
  id: SynergyId;
  paths: [EvoPath, EvoPath];
  color: string;
}

export const SYNERGIES: SynergyDefinition[] = [
  { id: 'heavy-beetle', paths: ['offense', 'defense'], color: '#f59e0b' },
  { id: 'mantis-raid', paths: ['offense', 'agility'], color: '#fb7185' },
  { id: 'thorn-symbiosis', paths: ['defense', 'forest'], color: '#a3e635' },
  { id: 'phantom-swarm', paths: ['agility', 'forest'], color: '#2dd4bf' },
];

/**
 * Checks whether two evolution paths are mutually exclusive for resonance:
 * - Offense (攻) <-> Forest (森) are mutually exclusive
 * - Defense (防) <-> Agility (敏) are mutually exclusive
 */
export function arePathsMutuallyExclusive(a: EvoPath, b: EvoPath): boolean {
  return (
    (a === 'offense' && b === 'forest') ||
    (a === 'forest' && b === 'offense') ||
    (a === 'defense' && b === 'agility') ||
    (a === 'agility' && b === 'defense')
  );
}

// 12 Core Basic Stat Cards (NO Path Cards in draft!)
export const STAT_CARDS: EvoCard[] = [
  // Offense
  { id: 'stat-attack', slot: 'primary-stat', statId: 'attack', path: 'offense', maxStacks: 10, icon: '⚔️' },
  { id: 'stat-lifesteal', slot: 'primary-stat', statId: 'lifesteal', path: 'offense', maxStacks: 8, icon: '🩸' },
  { id: 'stat-crit', slot: 'primary-stat', statId: 'crit', path: 'offense', maxStacks: 8, icon: '💥' },
  // Defense
  { id: 'stat-hp', slot: 'primary-stat', statId: 'hp', path: 'defense', maxStacks: 10, icon: '❤️' },
  { id: 'stat-defense', slot: 'primary-stat', statId: 'defense', path: 'defense', maxStacks: 10, icon: '🛡️' },
  { id: 'stat-shieldRate', slot: 'primary-stat', statId: 'shieldRate', path: 'defense', maxStacks: 8, icon: '🔶' },
  // Agility
  { id: 'stat-attackSpeed', slot: 'primary-stat', statId: 'attackSpeed', path: 'agility', maxStacks: 10, icon: '⚡' },
  { id: 'stat-moveSpeed', slot: 'primary-stat', statId: 'moveSpeed', path: 'agility', maxStacks: 8, icon: '🪽' },
  { id: 'stat-attackRange', slot: 'primary-stat', statId: 'attackRange', path: 'agility', maxStacks: 8, icon: '🏹' },
  // Forest
  { id: 'stat-stealth', slot: 'primary-stat', statId: 'stealth', path: 'forest', maxStacks: 8, icon: '🍃' },
  { id: 'stat-friendship', slot: 'primary-stat', statId: 'friendship', path: 'forest', maxStacks: 8, icon: '🪲' },
  { id: 'stat-regen', slot: 'primary-stat', statId: 'regen', path: 'forest', maxStacks: 8, icon: '🌿' },
];

// 7 Environment / Eco & Environmental-Factor Adaptation Cards
export const ECO_CARDS: EvoCard[] = [
  { id: 'eco-fur', slot: 'eco', maxStacks: 4, icon: '🧥' },
  { id: 'eco-sweat', slot: 'eco', maxStacks: 4, icon: '💧' },
  { id: 'eco-vision', slot: 'eco', maxStacks: 4, icon: '👁️' },
  { id: 'eco-perception', slot: 'eco', maxStacks: 4, icon: '👃' },
  { id: 'eco-xpBonus', slot: 'eco', maxStacks: 6, icon: '✨' },
  { id: 'eco-worldRate', slot: 'eco', maxStacks: 6, icon: '🦉' },
  { id: 'eco-magnet', slot: 'eco', maxStacks: 5, icon: '🧲' },
];

export const ALL_CARDS: EvoCard[] = [...STAT_CARDS, ...ECO_CARDS];

export function createBaseCrabStats(): CrabStats {
  return {
    statPoints: {
      attack: 0,
      lifesteal: 0,
      crit: 0,
      hp: 0,
      defense: 0,
      shieldRate: 0,
      attackSpeed: 0,
      moveSpeed: 0,
      attackRange: 0,
      stealth: 0,
      friendship: 0,
      regen: 0,
    },
    attack: 24,
    lifesteal: 0,
    critChance: 0.08,
    hp: 115,
    maxHp: 115,
    defense: 6,
    shieldCooldownBase: 11,
    attackSpeed: 1.35,
    moveSpeed: 175,
    attackRange: 76,
    stealth: 5,
    friendship: 0,
    hpRegen: 0.4,
    xpBonus: 1.0,
    ecoSpawnBonus: 1.0,
    pickupRadius: 72,
    coldAdapt: 0,
    heatAdapt: 0,
    vision: 0,
    perception: 0,
    pathPoints: {
      offense: 0,
      defense: 0,
      agility: 0,
      forest: 0,
    },
    behaviorAffinity: {
      offense: 0,
      defense: 0,
      agility: 0,
      forest: 0,
    },
    cardStacks: {},
    primaryPath: null,
    secondaryPath: null,
    activeSynergy: null,
    pureMasteryPath: null,
    fusionSkill: null,
    isApexSkill: false,
    overdriveStacks: 0,
  };
}

/**
 * Records Lamarckian behavior affinity so the player's actual actions (attacking,
 * tanking damage, moving/dodging, or foraging) naturally steer evolution drafts.
 */
export function recordBehaviorAffinity(stats: CrabStats, path: EvoPath, amount: number): void {
  if (amount <= 0) return;
  stats.behaviorAffinity[path] = Number((stats.behaviorAffinity[path] + amount).toFixed(2));
}

/**
 * Returns the player's strongest behavior affinity path once accumulated >= 15.
 */
export function getDominantBehaviorAffinity(stats: CrabStats): EvoPath | null {
  const paths: EvoPath[] = ['offense', 'defense', 'agility', 'forest'];
  let best: EvoPath | null = null;
  let bestVal = 14.99;
  for (const p of paths) {
    if (stats.behaviorAffinity[p] > bestVal) {
      bestVal = stats.behaviorAffinity[p];
      best = p;
    }
  }
  return best;
}

/**
 * Returns the organ awakening tier for a given core stat:
 * - 0: below 15 pts
 * - 1: 15..29 pts (Tier 1 Organ Awakening)
 * - 2: 30+ pts (Tier 2 Apex Metamorphosis)
 */
export function getStatTier(stats: CrabStats, statId: CoreStatId): 0 | 1 | 2 {
  const pts = stats.statPoints[statId];
  if (pts >= 30) return 2;
  if (pts >= 15) return 1;
  return 0;
}

export function hasInsectWings(stats: CrabStats): boolean {
  return stats.statPoints.moveSpeed >= 15;
}

export function hasApexWings(stats: CrabStats): boolean {
  return stats.statPoints.moveSpeed >= 30;
}

export function xpForNextLevel(level: number): number {
  if (level <= 4) {
    return 8 + level * 6;
  }
  return Math.round(16 + level * 9 + Math.pow(level - 2, 1.32) * 3.2);
}

/**
 * Stealth slows enemy tracking speed & shrinks detection radius.
 */
export function computeEnemyDetectRadius(stealth: number): number {
  const clamped = Math.max(0, Math.min(100, stealth));
  return Math.round(420 - clamped * 2.4);
}

export function computeEnemyTrackingSpeedFactor(stealth: number): number {
  const clamped = Math.max(0, Math.min(100, stealth));
  // Higher stealth slows enemy pursuit speed (1.0 down to 0.65)
  return Number((1 - clamped * 0.0035).toFixed(3));
}

export function computeDeaggroDuration(stealth: number): number {
  const clamped = Math.max(0, Math.min(100, stealth));
  return Number((1.4 + clamped * 0.032).toFixed(2));
}

/**
 * Single active synergy: requires Primary path >= 15 pts AND Secondary path >= 10 pts.
 */
export function computeActiveSynergy(
  primary: EvoPath | null,
  secondary: EvoPath | null,
  pathPoints: Record<EvoPath, number>,
): SynergyId | null {
  if (!primary || !secondary || primary === secondary) return null;
  if (arePathsMutuallyExclusive(primary, secondary)) return null;
  if (pathPoints[primary] < 15 || pathPoints[secondary] < 10) return null;
  const match = SYNERGIES.find(
    (s) =>
      (s.paths[0] === primary && s.paths[1] === secondary) ||
      (s.paths[0] === secondary && s.paths[1] === primary),
  );
  return match ? match.id : null;
}

/**
 * Returns the primary path's share of total evolution points across all 4 paths (0..1).
 */
export function computePrimaryPathShare(
  primary: EvoPath | null,
  pathPoints: Record<EvoPath, number>,
): number {
  if (!primary) return 0;
  const total =
    pathPoints.offense + pathPoints.defense + pathPoints.agility + pathPoints.forest;
  if (total <= 0) return 0;
  return Number((pathPoints[primary] / total).toFixed(4));
}

/**
 * Unlocks 40pt Pure Specialization Mastery when total evolution points >= 40,
 * Primary path >= 30, and either:
 * - Primary path accounts for >= 70% of all evolution points (PURE_MASTERY_SHARE_THRESHOLD), OR
 * - No valid resonance synergy is active and Primary path alone reaches >= 40 pts.
 * Pure Mastery keeps the creature advancing along its pure lineage instead of forcing Dual Fusion.
 */
export function computePureMasteryPath(
  primary: EvoPath | null,
  pathPoints: Record<EvoPath, number>,
  activeSynergy: SynergyId | null,
): EvoPath | null {
  if (!primary) return null;
  const total =
    pathPoints.offense + pathPoints.defense + pathPoints.agility + pathPoints.forest;
  const primaryPts = pathPoints[primary];
  if (total < PURE_MASTERY_MIN_TOTAL || primaryPts < PURE_MASTERY_MIN_PRIMARY) {
    return null;
  }
  const share = primaryPts / total;
  if (share + 1e-6 >= PURE_MASTERY_SHARE_THRESHOLD) {
    return primary;
  }
  if (!activeSynergy && primaryPts >= PURE_MASTERY_MIN_TOTAL) {
    return primary;
  }
  return null;
}

/**
 * Upgrades the Primary Active Skill into a Dual-Path Fusion Skill once a valid resonance is active,
 * Primary + Secondary reach FUSION_COMBINED_THRESHOLD (40), AND the build has NOT specialized
 * into Pure Mastery (>= 70% primary path share).
 */
export function computeFusionSkill(
  primary: EvoPath | null,
  secondary: EvoPath | null,
  pathPoints: Record<EvoPath, number>,
  activeSynergy: SynergyId | null,
  pureMasteryPath: EvoPath | null = null,
): SynergyId | null {
  if (pureMasteryPath !== null) return null;
  if (!primary || !secondary || !activeSynergy) return null;
  return pathPoints[primary] + pathPoints[secondary] >= FUSION_COMBINED_THRESHOLD
    ? activeSynergy
    : null;
}

/**
 * Resolves the Secondary Active Skill slot:
 * - For 40pt Dual-Path Hybrid Subspecies (`fusionSkill !== null`): Primary slot is the
 *   Fusion Exclusive Skill, and Secondary slot becomes the highest-point path's organ skill.
 * - Otherwise (when a Resonance Synergy is active): Secondary slot uses the secondary path's organ skill.
 */
export function resolveSecondarySkillSlot(stats: CrabStats): {
  kind: 'pure-mastery' | 'organ';
  path: EvoPath;
  statId: CoreStatId;
  isApex: boolean;
} | null {
  if (stats.pureMasteryPath) {
    return {
      kind: 'pure-mastery',
      path: stats.pureMasteryPath,
      statId: getDominantStatInPath(stats, stats.pureMasteryPath),
      isApex: true,
    };
  }
  if (stats.fusionSkill) {
    const primary = getDominantPath(stats);
    const secondary = stats.secondaryPath;
    const bestPath =
      secondary && stats.pathPoints[secondary] > stats.pathPoints[primary] ? secondary : primary;
    return {
      kind: 'organ',
      path: bestPath,
      statId: getDominantStatInPath(stats, bestPath),
      isApex: stats.pathPoints[bestPath] >= 30,
    };
  }
  if (stats.activeSynergy && stats.secondaryPath) {
    return {
      kind: 'organ',
      path: stats.secondaryPath,
      statId: getDominantStatInPath(stats, stats.secondaryPath),
      isApex: false,
    };
  }
  return null;
}

/**
 * Returns the player's current physical creature form:
 * - 'proto': Undefined pulsing proto-organism before any path reaches 10 pts
 * - Evolves into a distinct forest species once the primary path reaches >= 10 pts
 */
export function getCreatureForm(stats: CrabStats): CreatureForm {
  const p = stats.primaryPath;
  if (!p || stats.pathPoints[p] < CREATURE_MORPH_THRESHOLD) return 'proto';
  switch (p) {
    case 'offense':
      return 'stag-crab';
    case 'defense':
      return 'armored-beetle';
    case 'agility':
      return 'swift-mantis';
    case 'forest':
      return 'forest-spirit';
  }
}

export function hasSynergy(stats: CrabStats, id: SynergyId): boolean {
  return stats.activeSynergy === id;
}

function updatePathRanking(stats: CrabStats, touchedPath: EvoPath): void {
  const pts = stats.pathPoints[touchedPath];
  if (stats.primaryPath === null) {
    stats.primaryPath = touchedPath;
    return;
  }
  if (touchedPath === stats.primaryPath) return;
  if (pts > stats.pathPoints[stats.primaryPath]) {
    stats.secondaryPath = stats.primaryPath;
    stats.primaryPath = touchedPath;
    return;
  }
  if (stats.secondaryPath === null) {
    stats.secondaryPath = touchedPath;
    return;
  }
  if (touchedPath === stats.secondaryPath) return;
  if (pts > stats.pathPoints[stats.secondaryPath]) {
    stats.secondaryPath = touchedPath;
  }
}

function recomputeDerivedProgression(stats: CrabStats): void {
  const p = stats.primaryPath;
  const primaryPts = p ? stats.pathPoints[p] : 0;
  stats.isApexSkill = primaryPts >= 30;
  stats.overdriveStacks = primaryPts >= 45 ? Math.floor((primaryPts - 30) / 15) : 0;
  stats.activeSynergy = computeActiveSynergy(
    stats.primaryPath,
    stats.secondaryPath,
    stats.pathPoints,
  );
  stats.pureMasteryPath = computePureMasteryPath(
    stats.primaryPath,
    stats.pathPoints,
    stats.activeSynergy,
  );
  stats.fusionSkill = computeFusionSkill(
    stats.primaryPath,
    stats.secondaryPath,
    stats.pathPoints,
    stats.activeSynergy,
    stats.pureMasteryPath,
  );
}

/**
 * Adds `points` (default +5 per card, or +10 for Gene Leap Chest) to one of the 12 core stats.
 */
export function addStatPoints(stats: CrabStats, statId: CoreStatId, points = 5): void {
  stats.statPoints[statId] += points;
  const path = STAT_TO_PATH[statId];
  stats.pathPoints[path] += points;

  const mult = points / 5;
  switch (statId) {
    case 'attack':
      stats.attack = Math.round(stats.attack + 7 * mult);
      break;
    case 'lifesteal':
      stats.lifesteal = Number(Math.min(0.4, stats.lifesteal + 0.05 * mult).toFixed(2));
      break;
    case 'crit':
      stats.critChance = Number(Math.min(0.75, stats.critChance + 0.1 * mult).toFixed(2));
      break;
    case 'hp':
      stats.maxHp += Math.round(36 * mult);
      stats.hp = Math.min(stats.maxHp, stats.hp + Math.round(36 * mult));
      break;
    case 'defense':
      stats.defense += Math.round(5 * mult);
      break;
    case 'shieldRate':
      stats.shieldCooldownBase = Number(
        Math.max(4.5, stats.shieldCooldownBase - 1.1 * mult).toFixed(2),
      );
      break;
    case 'attackSpeed':
      stats.attackSpeed = Number((stats.attackSpeed + 0.18 * mult).toFixed(2));
      break;
    case 'moveSpeed':
      stats.moveSpeed = Math.min(350, Math.round(stats.moveSpeed + 18 * mult));
      break;
    case 'attackRange':
      stats.attackRange = Math.min(165, Math.round(stats.attackRange + 12 * mult));
      break;
    case 'stealth':
      stats.stealth = Math.min(100, Math.round(stats.stealth + 14 * mult));
      break;
    case 'friendship':
      stats.friendship = Math.min(100, Math.round(stats.friendship + 14 * mult));
      break;
    case 'regen':
      stats.hpRegen = Number((stats.hpRegen + 1.8 * mult).toFixed(2));
      break;
  }

  updatePathRanking(stats, path);
  recomputeDerivedProgression(stats);
}

/**
 * Picks the stat closest to reaching its next 15 or 30 awakening threshold (for 1:30 Gene Leap Chest).
 */
export function pickGeneLeapStat(stats: CrabStats): CoreStatId {
  const allStats = Object.keys(stats.statPoints) as CoreStatId[];
  let best: CoreStatId = stats.primaryPath ? PATH_STATS[stats.primaryPath][0] : 'attack';
  let bestGap = Infinity;

  for (const id of allStats) {
    const pts = stats.statPoints[id];
    if (pts <= 0) continue;
    const nextMilestone = pts < 15 ? 15 : pts < 30 ? 30 : 45;
    const gap = nextMilestone - pts;
    if (gap > 0 && gap < bestGap) {
      bestGap = gap;
      best = id;
    }
  }
  return best;
}

function pickRandomEligible(
  pool: EvoCard[],
  stats: CrabStats,
  excludeIds: Set<string>,
  rng: () => number,
): EvoCard | null {
  const eligible = pool.filter(
    (c) => (stats.cardStacks[c.id] ?? 0) < c.maxStacks && !excludeIds.has(c.id),
  );
  if (eligible.length === 0) return null;
  return eligible[Math.floor(rng() * eligible.length)];
}

function pickWeightedEcoCard(
  stats: CrabStats,
  excludeIds: Set<string>,
  rng: () => number,
  weatherHint?: WeatherKind | null,
): EvoCard | null {
  const eligible = ECO_CARDS.filter(
    (c) => (stats.cardStacks[c.id] ?? 0) < c.maxStacks && !excludeIds.has(c.id),
  );
  if (eligible.length === 0) return null;

  const isColdHint = weatherHint === 'cold' || weatherHint === 'extreme-cold';
  const isHeatHint = weatherHint === 'heat' || weatherHint === 'extreme-heat';

  const weights = eligible.map((c) => {
    if (c.id === 'eco-fur' && isColdHint) return 2.6;
    if (c.id === 'eco-sweat' && isHeatHint) return 2.6;
    return 1;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < eligible.length; i++) {
    r -= weights[i];
    if (r <= 0) return eligible[i];
  }
  return eligible[eligible.length - 1];
}

function pickWeightedStatCard(
  pool: EvoCard[],
  stats: CrabStats,
  excludeIds: Set<string>,
  rng: () => number,
): EvoCard | null {
  const eligible = pool.filter(
    (c) => (stats.cardStacks[c.id] ?? 0) < c.maxStacks && !excludeIds.has(c.id),
  );
  if (eligible.length === 0) return null;

  const dominantAffinity = getDominantBehaviorAffinity(stats);
  if (!dominantAffinity) {
    return eligible[Math.floor(rng() * eligible.length)];
  }

  // Soft-guided Lamarckian bias (~3.2x weight to dominant behavior path while keeping all paths open)
  const weights = eligible.map((c) => (c.path === dominantAffinity ? 3.2 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < eligible.length; i++) {
    r -= weights[i];
    if (r <= 0) return eligible[i];
  }
  return eligible[eligible.length - 1];
}

/**
 * 3-slot draft (NO Path Cards — pure Basic Stats & Environment Cards):
 * - Slot 1: Soft-guided by player's behaviorAffinity (attacking / tanking / moving-dodging / foraging)
 * - Slot 2: Random Basic Stat from a different path than Slot 1 (enables synergy & pivoting)
 * - Slot 3: Environment / Eco card (weighted by active/upcoming climate, or fallback stat card)
 */
export function rollEvolutionChoices(
  stats: CrabStats,
  rng: () => number = Math.random,
  weatherHint?: WeatherKind | null,
): EvoCard[] {
  const chosen: EvoCard[] = [];
  const used = new Set<string>();

  const s1 = pickWeightedStatCard(STAT_CARDS, stats, used, rng);
  if (s1) {
    chosen.push({ ...s1, slot: 'primary-stat' });
    used.add(s1.id);
  }

  const diffPathPool = s1?.path
    ? STAT_CARDS.filter((c) => c.path !== s1.path)
    : STAT_CARDS;
  const s2 =
    pickRandomEligible(diffPathPool, stats, used, rng) ??
    pickRandomEligible(STAT_CARDS, stats, used, rng);
  if (s2) {
    chosen.push({ ...s2, slot: 'cross-stat' });
    used.add(s2.id);
  }

  const s3 =
    pickWeightedEcoCard(stats, used, rng, weatherHint) ??
    pickRandomEligible(STAT_CARDS, stats, used, rng);
  if (s3) {
    chosen.push({ ...s3, slot: s3.slot === 'eco' ? 'eco' : 'cross-stat' });
    used.add(s3.id);
  }

  return chosen;
}

export function applyEvolutionCard(stats: CrabStats, cardId: string): boolean {
  const card = ALL_CARDS.find((c) => c.id === cardId);
  if (!card) return false;
  const current = stats.cardStacks[card.id] ?? 0;
  if (current >= card.maxStacks) return false;

  stats.cardStacks[card.id] = current + 1;

  if (card.statId) {
    addStatPoints(stats, card.statId, 5);
    return true;
  }

  switch (card.id) {
    case 'eco-fur':
      stats.coldAdapt = Math.min(100, stats.coldAdapt + 25);
      break;
    case 'eco-sweat':
      stats.heatAdapt = Math.min(100, stats.heatAdapt + 25);
      break;
    case 'eco-vision':
      stats.vision = Math.min(100, stats.vision + 25);
      break;
    case 'eco-perception':
      stats.perception = Math.min(100, stats.perception + 25);
      break;
    case 'eco-xpBonus':
      stats.xpBonus = Number((stats.xpBonus + 0.25).toFixed(2));
      break;
    case 'eco-worldRate':
      stats.ecoSpawnBonus = Number((stats.ecoSpawnBonus + 0.3).toFixed(2));
      break;
    case 'eco-magnet':
      stats.pickupRadius = Math.min(220, stats.pickupRadius + 28);
      break;
  }
  return true;
}

/**
 * Character level cap: starts at BASE_LEVEL_CAP (12), raised by +6 per Species Leap Gene
 * obtained from Icefield / Volcano guardians. Unlimited in Endless Overdrive mode.
 */
export function computeLevelCap(speciesLeapGenes: number, endlessMode = false): number {
  if (endlessMode) return 999;
  return BASE_LEVEL_CAP + Math.max(0, speciesLeapGenes) * SPECIES_LEAP_CAP_BONUS;
}

/**
 * Returns the remaining cold/heat penalty multiplier (1.0 -> 0.0).
 * At coldAdapt/heatAdapt >= 75, penalties for that temperature extreme are negated.
 */
export function computeWeatherPenaltyFactor(adapt: number): number {
  const clamped = Math.max(0, Math.min(100, adapt));
  return Number(Math.max(0, 1 - clamped / 75).toFixed(3));
}

/**
 * Climate change omen lead time in seconds:
 * Base 15s warning, plus +3s per 20 perception (up to 30s at 100 perception).
 */
export function computeWeatherForecastLead(perception: number): number {
  const clamped = Math.max(0, Math.min(100, perception));
  return 15 + Math.floor(clamped / 20) * 3;
}

/**
 * Day/Night cycle factor (0 = full day, 1 = full night) on a 90s cycle:
 * 0..48s Day -> 48..56s Dusk -> 56..82s Night -> 82..90s Dawn.
 */
export function computeNightFactor(survivalTime: number): number {
  const t = ((survivalTime % 90) + 90) % 90;
  if (t < 48) return 0;
  if (t < 56) return Number(((t - 48) / 8).toFixed(3));
  if (t < 82) return 1;
  return Number(((90 - t) / 8).toFixed(3));
}

/**
 * Returns visual clarity parameters (clear sight radius in px and edge mist opacity).
 * Daytime starts comfortably wide while nightFactor shrinks clear sight & darkens fog.
 */
export function computeVisionClarity(
  vision: number,
  isFlying: boolean,
  nightFactor = 0,
): { clearRadius: number; fogAlpha: number } {
  const clamped = Math.max(0, Math.min(100, vision));
  const night = Math.max(0, Math.min(1, nightFactor));
  const dayRadius = 178 + clamped * 3.4 + (isFlying ? 130 : 0);
  const clearRadius = Math.max(92, Math.round(dayRadius * (1 - 0.44 * night)));
  const dayFog = Math.max(0.06, 0.56 - clamped * 0.0048);
  const fogAlpha = Number(Math.min(0.92, dayFog + 0.32 * night).toFixed(3));
  return { clearRadius, fogAlpha };
}

/**
 * Computes the target camera zoom level across Vision upgrades, Great Tree / Wing flight,
 * and subtle night atmosphere so expanding sight genuinely zooms out smoothly.
 * - Ground Vision 0 (day): 1.00
 * - Ground Vision 100 (day): 0.84 (-0.16 smooth zoom-out as vision increases)
 * - Airborne flight: additional -0.22 zoom-out (clamped at 0.68 for phone legibility)
 * - Night darkness (low vision): subtle +0.04 zoom-in that eases out as Vision improves
 */
export function computeTargetCameraZoom(
  vision: number,
  isFlying: boolean,
  nightFactor = 0,
): number {
  const clamped = Math.max(0, Math.min(100, vision));
  const night = Math.max(0, Math.min(1, nightFactor));
  const visionZoomOut = (clamped / 100) * 0.16;
  const flightZoomOut = isFlying ? 0.22 : 0;
  const nightZoomIn = night * 0.04 * (1 - clamped / 100);
  return Number(
    Math.max(0.68, Math.min(1.06, 1.0 - visionZoomOut - flightZoomOut + nightZoomIn)).toFixed(3),
  );
}

/**
 * Critically-damped spring interpolation (C1-smooth ease-in and ease-out with zero overshoot).
 * Keeps camera zoom-in / zoom-out, sight-radius expansion, and flight elevation silky at any FPS.
 */
export function smoothDamp(
  current: number,
  target: number,
  velocity: number,
  smoothTime: number,
  dt: number,
): { value: number; velocity: number } {
  if (dt <= 0) return { value: current, velocity };
  const st = Math.max(0.0001, smoothTime);
  const omega = 2 / st;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velocity + omega * change) * dt;
  const nextVel = (velocity - omega * temp) * exp;
  let nextVal = target + (change + temp) * exp;
  // Prevent overshoot when snapping onto target
  if ((target - current > 0) === (nextVal > target)) {
    nextVal = target;
    return { value: nextVal, velocity: 0 };
  }
  return { value: nextVal, velocity: nextVel };
}

/**
 * Computes fan-shaped Pincer Slam (巨鉗裂地) radius and half-angle (radians),
 * scaling visibly with player level and stat/apex tier.
 */
export function computePincerSlamCone(
  level: number,
  attackRange: number,
  statPts: number,
  isApex: boolean,
): { radius: number; halfAngle: number } {
  const lvlSteps = Math.max(0, level - 1);
  const radius = Math.min(
    360,
    Math.round(attackRange * (isApex ? 2.15 : 1.75) + lvlSteps * 11 + Math.min(35, statPts * 0.7)),
  );
  const halfAngle = Number(
    Math.min(Math.PI * 0.68, 0.62 + lvlSteps * 0.032 + (isApex ? 0.14 : 0)).toFixed(3),
  );
  return { radius, halfAngle };
}

/**
 * Returns off-screen owl/danger sensing range, climate forecast lead, and
 * maximum bush/tree ambush tier detectable by smell/perception.
 */
export function computePerceptionRange(perception: number): {
  owlRange: number;
  dangerRange: number;
  detectRegularThreats: boolean;
  maxAmbushDetectTier: 0 | 1 | 2 | 3;
  forecastLeadSeconds: number;
} {
  const clamped = Math.max(0, Math.min(100, perception));
  const maxAmbushDetectTier: 0 | 1 | 2 | 3 =
    clamped >= 75 ? 3 : clamped >= 50 ? 2 : clamped >= 25 ? 1 : 0;
  return {
    owlRange: Math.round(220 + clamped * 16),
    dangerRange: Math.round(240 + clamped * 13),
    detectRegularThreats: clamped >= 40,
    maxAmbushDetectTier,
    forecastLeadSeconds: computeWeatherForecastLead(clamped),
  };
}

/**
 * Agility composite score (pathPoints.agility) boosts Owl capture probability (45% -> 100%).
 */
export function computeOwlCaptureChance(agilityPts: number): number {
  return Number(Math.min(1, 0.45 + Math.max(0, agilityPts) * 0.016).toFixed(3));
}

/**
 * Forest foraging progression:
 * - Berry: 0+ Forest pts (small HP heal)
 * - Mushroom: 10+ Forest pts (HP + XP + stealth spore)
 * - Fruit: 20+ Forest pts (high HP + XP + shield + climate cleanse)
 * - Nut: 30+ Forest pts (huge HP + XP + frenzy + permanent MaxHP)
 */
export function getRequiredForestPointsForFood(kind: 'berry' | 'mushroom' | 'fruit' | 'nut'): number {
  switch (kind) {
    case 'berry':
      return 0;
    case 'mushroom':
      return 10;
    case 'fruit':
      return 20;
    case 'nut':
      return 30;
  }
}

/**
 * Forest composite score (pathPoints.forest) amplifies foraging healing, buff duration,
 * and foraging XP. Even at Forest 0, eating berries grants baseline foraging XP so
 * pure Forest foraging builds can level smoothly from Lv.1.
 */
export function computeForestFruitBonus(
  forestPts: number,
  kind: 'berry' | 'mushroom' | 'fruit' | 'nut' = 'berry',
): {
  healMult: number;
  buffMult: number;
  bonusXp: number;
} {
  const pts = Math.max(0, forestPts);
  const tierBaseXp =
    kind === 'nut' ? 46 : kind === 'fruit' ? 40 : kind === 'mushroom' ? 30 : 16;
  return {
    healMult: Number((1 + pts * 0.018).toFixed(2)),
    buffMult: Number((1 + pts * 0.015).toFixed(2)),
    bonusXp: Math.round(tierBaseXp + pts * 0.55),
  };
}

/**
 * Offense behavior progression: dealing damage directly yields predator XP.
 */
export function computeOffenseDamageXp(damageThresholdTicks: number, offensePts: number): number {
  if (damageThresholdTicks <= 0) return 0;
  const perTick = 5 + Math.min(4.5, Math.max(0, offensePts) * 0.1);
  return Math.round(damageThresholdTicks * perTick);
}

/**
 * Defense behavior progression: absorbing raw incoming damage (even if mitigated by armor or shield!)
 * converts directly into Tempered Carapace XP.
 */
export function computeDefenseTakenXp(rawDamage: number, defensePts: number): number {
  if (rawDamage <= 0) return 0;
  const rate = 0.8 + Math.min(0.54, Math.max(0, defensePts) * 0.018);
  return Math.max(2, Math.round(rawDamage * rate));
}

/**
 * Agility behavior progression (Distance): every 220px of effective movement grants Kinetic XP.
 */
export function computeAgilityMoveXp(distanceTicks: number, agilityPts: number): number {
  if (distanceTicks <= 0) return 0;
  const perTick = 4 + Math.min(3, Math.floor(Math.max(0, agilityPts) / 15));
  return Math.round(distanceTicks * perTick);
}

/**
 * Agility behavior progression (Dodge / Near-Miss Graze): dodging hits or grazing enemies/projectiles
 * grants immediate agility gene XP.
 */
export function computeAgilityGrazeXp(agilityPts: number, isFullDodge: boolean): number {
  const base = isFullDodge ? 14 : 7;
  const bonus = Math.floor(Math.max(0, agilityPts) / 15) * (isFullDodge ? 3 : 2);
  return base + bonus;
}

/**
 * High Friendship lowers wild animal hostility:
 * - damageMult: reduces wild animal attack damage (1.0 -> 0.45 at 100 friendship)
 * - aggroChance: lowers willingness to attack/chase player (1.0 -> 0.25 at 100 friendship)
 * - peacefulRecruitChance: chance per second when near wildlife to peacefully recruit them as allies
 */
export function computeWildlifeHostility(friendship: number): {
  damageMult: number;
  aggroChance: number;
  peacefulRecruitChance: number;
} {
  const clamped = Math.max(0, Math.min(100, friendship));
  return {
    damageMult: Number((1 - clamped * 0.0055).toFixed(3)),
    aggroChance: Number((1 - clamped * 0.0075).toFixed(3)),
    peacefulRecruitChance:
      clamped >= 25 ? Number(Math.min(0.35, (clamped - 20) * 0.0044).toFixed(3)) : 0,
  };
}

/**
 * Computes on-kill Friendship charm chance (converting a defeated regular foe into a temporary ally).
 * Requires meaningful Friendship (>= 25, i.e. 10+ stat pts) or Forest commitment (>= 15 path pts)
 * so a single 5pt splash card on an Offense build does not spawn Forest spirit guards.
 */
export function computeKillCharmChance(
  stats: Pick<CrabStats, 'friendship' | 'pathPoints'>,
): number {
  if (stats.friendship <= 0) return 0;
  if (stats.friendship < 25 && stats.pathPoints.forest < 15) return 0;
  return Math.min(0.42, Number((stats.friendship * 0.004).toFixed(4)));
}

/**
 * Defense composite score (pathPoints.defense) reduces thorn/rock terrain hazard damage & slow;
 * becomes completely immune at defensePts >= 20.
 */
export function computeHazardMitigation(defensePts: number): {
  immune: boolean;
  damageMult: number;
  slowFactor: number;
} {
  const pts = Math.max(0, defensePts);
  if (pts >= 20) {
    return { immune: true, damageMult: 0, slowFactor: 1 };
  }
  const ratio = pts / 20;
  return {
    immune: false,
    damageMult: Number((1 - ratio * 0.8).toFixed(2)),
    slowFactor: Number((0.56 + ratio * 0.4).toFixed(2)),
  };
}

/**
 * Computes warning lead time (seconds) before an environmental Lightning Strike lands.
 * Shorter, high-tension window (0.95s base -> 1.45s at 100 Perception).
 */
export function computeLightningWarningDuration(perception: number): number {
  const clamped = Math.max(0, Math.min(100, perception));
  return Number((0.95 + clamped * 0.005).toFixed(2));
}

/**
 * Direct sky lightning damage: strips 50% of Max HP from struck targets.
 */
export function computeLightningDamage(maxHp: number): number {
  return Math.max(1, Math.round(maxHp * 0.5));
}

/**
 * Returns the lowered cooldown interval range (seconds) between environmental lightning events.
 */
export function computeLightningIntervalRange(isHarsh: boolean): { min: number; max: number } {
  return isHarsh ? { min: 14, max: 20 } : { min: 24, max: 34 };
}

export const TERRAIN_DEBUFF_DURATION = 12;
export const TERRAIN_DEBUFF_RATIO = 0.22;
export const BUSH_FORAGE_DWELL_SECONDS = 3.0;
export const CAVE_DWELL_SECONDS = 3.0;
export const GREAT_TREE_XP_COOLDOWN = 30;

/**
 * Distinguishes peaceful herbivores (flee from threats, never attack) from active carnivores.
 */
export function isHerbivoreKind(kind: EnemyKind): boolean {
  return kind === 'forest-rabbit' || kind === 'moss-tortoise';
}

/**
 * Herbivores flee when any predator or player comes near; high Forest Friendship calms them.
 */
export function computeHerbivoreFleeRadius(friendship: number): number {
  const clamped = Math.max(0, Math.min(100, friendship));
  return Math.round(205 - clamped * 1.4);
}

/**
 * Computes Forest behavior XP earned when hiding inside bushes to evade nearby carnivores.
 * Intentionally lowered so bush hiding is a helpful supplement rather than an AFK XP farm.
 */
export function computeForestBushEvadeXp(nearbyHostiles: number, forestPathPts = 0): number {
  if (nearbyHostiles <= 0) return 0;
  const threatFactor = Math.min(4, nearbyHostiles);
  const scale = 1 + Math.min(0.6, Math.max(0, forestPathPts) * 0.015);
  return Math.max(2, Math.round((2 + threatFactor * 0.85) * scale));
}

/**
 * Higher Forest composite points grant longer stealth / de-aggro hiding duration from bushes.
 * 2.2s base -> ~3.7s at 15pt Forest -> ~5.2s at 30pt -> up to 7.0s.
 */
export function computeBushHideDuration(forestPathPts: number, stealth = 0): number {
  const f = Math.max(0, forestPathPts);
  const s = Math.max(0, stealth);
  return Number(Math.min(7.0, 2.2 + f * 0.1 + s * 0.015).toFixed(2));
}

/**
 * Risk probability of triggering a low-stat terrain hazard (Bee Sting / Falcon Dive / Cave Beast):
 * 35% at 0pt -> 17.5% at 5pt -> 0% once the corresponding path reaches >= 10pt.
 */
export function computeTerrainHazardChance(pathPts: number): number {
  const pts = Math.max(0, pathPts);
  if (pts >= 10) return 0;
  return Number(((10 - pts) * 0.035).toFixed(3));
}

/**
 * Picks one of the 3 core stats belonging to a path for a timed terrain debuff.
 */
export function pickTerrainDebuffStat(
  targetPath: 'offense' | 'defense' | 'agility',
  rng: () => number = Math.random,
): CoreStatId {
  const pool = PATH_STATS[targetPath];
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[idx];
}

/**
 * Determines which wild fruit is foraged after dwelling 3 seconds in a bush with Forest >= 10.
 */
export function pickBushForageFruit(forestPathPts: number): FruitKind {
  if (forestPathPts >= 30) return 'nut';
  if (forestPathPts >= 20) return 'fruit';
  if (forestPathPts >= 10) return 'mushroom';
  return 'berry';
}

/**
 * High Agility (>= 15 composite pts, or MoveSpeed >= 15 wings) allows Great Tree flight launch.
 */
export function canTriggerTreeFlight(stats: CrabStats): boolean {
  return stats.pathPoints.agility >= 15 || hasInsectWings(stats);
}

/**
 * Small Agility XP awarded on Great Tree flight launch (gated by 30s per-tree cooldown).
 */
export function computeGreatTreeFlightXp(agilityPts: number): number {
  return Math.min(14, 7 + Math.floor(Math.max(0, agilityPts) / 5));
}

/**
 * Cave Dwelling ("穴居") reward after dwelling 3s inside a Cave with Defense >= 10.
 */
export function computeCaveDwellReward(
  defensePts: number,
  maxHp: number,
): { heal: number; xp: number } {
  if (defensePts < 10) return { heal: 0, xp: 0 };
  const healRatio = Math.min(0.18, 0.12 + (defensePts - 10) * 0.002);
  const heal = Math.max(8, Math.round(maxHp * healRatio));
  const xp = Math.min(16, 10 + Math.floor((defensePts - 10) / 5));
  return { heal, xp };
}

/**
 * Computes climate impact on wild enemies mirroring player cold/heat rules:
 * - Ice Guardian is naturally immune to Cold/Extreme Cold; Fire Guardian is immune to Heat/Extreme Heat.
 * - Bosses resist heatstroke stun and suffer milder extreme HP drain so storms aid but don't cheese bosses.
 */
export function computeEnemyClimateEffects(
  kind: EnemyKind,
  weather: WeatherKind,
): {
  speedMult: number;
  chillChance: number;
  stunChance: number;
  drainRatioPerSec: number;
} {
  if (weather === 'normal') {
    return { speedMult: 1, chillChance: 0, stunChance: 0, drainRatioPerSec: 0 };
  }
  const isCold = weather === 'cold' || weather === 'extreme-cold';
  const isHeat = weather === 'heat' || weather === 'extreme-heat';
  if (isCold && kind === 'ice-guardian') {
    return { speedMult: 1, chillChance: 0, stunChance: 0, drainRatioPerSec: 0 };
  }
  if (isHeat && kind === 'fire-guardian') {
    return { speedMult: 1, chillChance: 0, stunChance: 0, drainRatioPerSec: 0 };
  }
  const isBoss = kind === 'boss';
  if (weather === 'cold') {
    return { speedMult: isBoss ? 0.9 : 0.82, chillChance: isBoss ? 0.14 : 0.36, stunChance: 0, drainRatioPerSec: 0 };
  }
  if (weather === 'extreme-cold') {
    return {
      speedMult: isBoss ? 0.82 : 0.7,
      chillChance: isBoss ? 0.24 : 0.6,
      stunChance: 0,
      drainRatioPerSec: isBoss ? 0.008 : 0.036,
    };
  }
  if (weather === 'heat') {
    return { speedMult: 1, chillChance: 0, stunChance: isBoss ? 0 : 0.24, drainRatioPerSec: 0 };
  }
  // extreme-heat
  return {
    speedMult: 1,
    chillChance: 0,
    stunChance: isBoss ? 0 : 0.45,
    drainRatioPerSec: isBoss ? 0.008 : 0.038,
  };
}

/**
 * Computes XP gem gather scan radius for summoned forest spirits & tamed beasts.
 * Scales with Forest path investment and expands further during Ally Frenzy.
 */
export function computeForestAllyGatherRadius(forestPathPts: number, isFrenzy = false): number {
  const base = 210 + Math.min(130, Math.max(0, forestPathPts) * 3.5);
  return Math.round(isFrenzy ? base + 70 : base);
}

/**
 * Offense composite score (pathPoints.offense) increases mob defeat rewards (XP & hunt buff).
 */
export function computeOffenseKillBonus(offensePts: number): {
  xpMult: number;
  huntBuffDuration: number;
} {
  const pts = Math.max(0, offensePts);
  return {
    xpMult: Number(Math.min(1.6, 1 + pts * 0.015).toFixed(3)),
    huntBuffDuration: pts >= 10 ? Number(Math.min(4.0, 1.8 + pts * 0.05).toFixed(2)) : 0,
  };
}

export function getDominantPath(stats: CrabStats): EvoPath {
  return stats.primaryPath ?? 'agility';
}

export function getSecondaryPath(stats: CrabStats): EvoPath | null {
  return stats.secondaryPath;
}

/**
 * Returns the highest-point CoreStatId within a given evolution path.
 * Determines which of the 12 organ-specific active skills is equipped for that path.
 */
export function getDominantStatInPath(stats: CrabStats, path: EvoPath): CoreStatId {
  const candidates = PATH_STATS[path];
  let best = candidates[0];
  let bestPts = -1;
  for (const statId of candidates) {
    if (stats.statPoints[statId] > bestPts) {
      bestPts = stats.statPoints[statId];
      best = statId;
    }
  }
  return best;
}

/**
 * Computes an organ active skill's power multiplier from:
 * 1) Total accumulated points of its parent path's 3 stats (+1.8% per point)
 * 2) Points in the specific governing stat (+2.8% per point)
 * 3) APEX (+20%) & Endless Overdrive stacks (+12% per stack)
 */
export function computeOrganSkillPower(
  stats: CrabStats,
  statId: CoreStatId,
  isApex: boolean,
): number {
  const path = STAT_TO_PATH[statId];
  const pathPts = stats.pathPoints[path];
  const statPts = stats.statPoints[statId];
  const scaleBonus = 1 + pathPts * 0.018 + statPts * 0.028;
  const apexMult = isApex ? 1.2 : 1;
  const pureMult = stats.pureMasteryPath === path ? 1.25 : 1;
  const odMult = computeOverdriveDamageMult(stats);
  return Number((scaleBonus * apexMult * pureMult * odMult).toFixed(2));
}

/**
 * Agility innate evasion chance: 5% baseline so Lv.1 agility players can trigger dodge XP,
 * scaling to 9% at 5pt, 16% at 15pt wings, 26% at 30pt Apex wings, and 32% at 40pt Pure Mastery.
 */
export function computeAgilityDodgeChance(stats: CrabStats): number {
  if (stats.pureMasteryPath === 'agility') return 0.32;
  const moveTier = getStatTier(stats, 'moveSpeed');
  if (moveTier >= 2) return 0.26;
  if (moveTier >= 1) return 0.16;
  return stats.statPoints.moveSpeed >= 5 ? 0.09 : 0.05;
}

/**
 * Overdrive damage multiplier (+12% per stack at 45/60/75... primary path points).
 */
export function computeOverdriveDamageMult(stats: CrabStats): number {
  return Number((1 + stats.overdriveStacks * 0.12).toFixed(2));
}

/**
 * Active skill cooldown accounting for Apex (-20%), Pure Mastery (-12%) & Overdrive (-5% per stack).
 */
export function computeActiveSkillCooldown(stats: CrabStats, base = 6.5): number {
  const apexMult = stats.isApexSkill ? 0.8 : 1;
  const pureMult = stats.pureMasteryPath !== null ? 0.88 : 1;
  const odMult = Math.max(0.55, 1 - stats.overdriveStacks * 0.05);
  return Number(Math.max(2.2, base * apexMult * pureMult * odMult).toFixed(2));
}

/**
 * Thorns reflection damage (activates at Defense >= 15 pts or during Thorn Fortress).
 */
export function computeThornsDamage(
  incomingDamage: number,
  stats: CrabStats,
  fortressActive: boolean,
): number {
  const defTier = getStatTier(stats, 'defense');
  const ratio = (defTier === 2 ? 1.0 : defTier === 1 ? 0.6 : 0) + (fortressActive ? 1.2 : 0);
  if (ratio <= 0) return 0;
  return Math.round(incomingDamage * ratio + stats.defense * 1.1);
}

export function computeMantisMeleeBonus(stats: CrabStats): number {
  if (!hasSynergy(stats, 'mantis-raid')) return 1;
  const speedRatio = Math.max(0, (stats.moveSpeed - 150) / 100);
  return Number((1 + speedRatio * 0.35).toFixed(2));
}

/**
 * Permanent allies unlocked via Friendship >= 15 (2 guards) or >= 30 (4 elite guards).
 */
export function computePermanentAllyCap(stats: CrabStats): number {
  const pureBonus = stats.pureMasteryPath === 'forest' ? 1 : 0;
  const tier = getStatTier(stats, 'friendship');
  if (tier >= 2) return 4 + pureBonus;
  if (tier >= 1) return 2 + pureBonus;
  return (stats.primaryPath === 'forest' && stats.pathPoints.forest >= 10 ? 1 : 0) + pureBonus;
}

/**
 * Simulates expected XP/minute for each of the 4 behavior-driven paths at a given path point tier,
 * used by automated balance tests to guarantee cross-path progression parity.
 */
export function simulatePathXpPerMinute(path: EvoPath, pathPts = 15): number {
  if (path === 'offense') {
    const killsPerMin = 15;
    const avgOrb = 5.2 * computeOffenseKillBonus(pathPts).xpMult;
    const dmgTicksPerMin = 11; // ~1650 dmg / 150 per tick
    return Math.round(killsPerMin * avgOrb + computeOffenseDamageXp(dmgTicksPerMin, pathPts));
  }
  if (path === 'defense') {
    // Absorbing ~140 raw damage/min (10 hits/min * 14 raw dmg) + 4 thorn/hazard ticks
    const hitXp = 10 * computeDefenseTakenXp(14, pathPts);
    const hazardXp = 4 * 5;
    return Math.round(hitXp + hazardXp);
  }
  if (path === 'agility') {
    // 180px/s * 50s effective movement = 9000px / 220px (~41 ticks? weighted at ~18 effective ticks) + 6 grazes + 2 dodges
    const moveTicks = 18;
    const grazeCount = 5;
    const dodgeCount = 2;
    return Math.round(
      computeAgilityMoveXp(moveTicks, pathPts) +
        grazeCount * computeAgilityGrazeXp(pathPts, false) +
        dodgeCount * computeAgilityGrazeXp(pathPts, true),
    );
  }
  // Forest: ~3.5 forage pickups/min (scaling from berries -> mushrooms/fruits) + 2 peaceful tames
  const foodKind = pathPts >= 30 ? 'nut' : pathPts >= 20 ? 'fruit' : pathPts >= 10 ? 'mushroom' : 'berry';
  const forageCount = pathPts >= 20 ? 2.8 : pathPts >= 10 ? 3.5 : 8.2;
  const tameCount = pathPts >= 10 ? 2.2 : 0;
  return Math.round(
    forageCount * computeForestFruitBonus(pathPts, foodKind).bonusXp + tameCount * 15,
  );
}

/**
 * Estimates sustained single-target DPS & Effective HP for automated balance testing,
 * accounting for all 4 path behavior mastery passives (Predator Momentum, Tempered Carapace,
 * Kinetic Surge wind-blades, and Grove Abundance buffed allies).
 */
export function estimateBuildBalance(stats: CrabStats): { dps: number; ehp: number } {
  const od = computeOverdriveDamageMult(stats);
  const critMult = 1 + stats.critChance * (getStatTier(stats, 'crit') >= 2 ? 1.5 : 1.1);
  const rendingMult = getStatTier(stats, 'attack') >= 1 ? 1.18 : 1;
  const predatorMult = stats.pathPoints.offense >= 15 ? 1.12 : 1;
  const meleeDps =
    stats.attack *
    od *
    critMult *
    rendingMult *
    predatorMult *
    computeMantisMeleeBonus(stats) *
    stats.attackSpeed;

  let rangedDps = 0;
  const rangeTier = getStatTier(stats, 'attackRange');
  if (rangeTier >= 1) {
    const count = rangeTier >= 2 ? 3 : 2;
    const cadence = 1 / Math.max(0.32, 0.94 / Math.sqrt(stats.attackSpeed));
    rangedDps = count * (stats.attack * 0.5 * od) * cadence;
  }

  // Agility Kinetic Surge periodic wind-blade volley
  const kineticDps =
    stats.pathPoints.agility >= 15
      ? (3 * stats.attack * 0.65 * od) / 3.4
      : 0;

  // Forest allies prioritize XP harvesting & non-combat control (hypnosis/vision-obscuring) with low direct DPS
  const allies = computePermanentAllyCap(stats);
  const allyHit =
    stats.attack * (getStatTier(stats, 'friendship') >= 2 ? 0.24 : 0.18) * od;
  const allyDps = allies * (allyHit / 0.85);

  // Defense Thorns + Tempered Carapace shockwave
  const thornsDps =
    getStatTier(stats, 'defense') >= 1 ? computeThornsDamage(20, stats, false) / 0.85 : 0;
  const temperShockDps =
    stats.pathPoints.defense >= 15 ? (stats.defense * 1.9 + stats.maxHp * 0.14) / 3.2 : 0;

  const hpTierDR = getStatTier(stats, 'hp') >= 2 ? 0.16 : getStatTier(stats, 'hp') >= 1 ? 0.08 : 0;
  const armorMit = Math.min(0.75, stats.defense / (stats.defense + 40) + hpTierDR);
  const dodge = computeAgilityDodgeChance(stats);
  const ehp = Math.round(stats.maxHp / ((1 - armorMit) * (1 - dodge)));

  return {
    dps: Math.round(meleeDps + rangedDps + kineticDps + allyDps + thornsDps + temperShockDps),
    ehp,
  };
}

/**
 * Pure-negative Hunter & Bear Trap hazard helpers:
 * - Hunter omen warns 8s ahead by default, extended +2s per 25 Perception (max 14s).
 * - Bear Trap snare root lasts 1.6s by default, shortened by Defense composite score (min 0.85s).
 * - Vision >= 25 or Perception >= 25 highlights hidden Bear Traps with a clear danger ring.
 */
export function computeHunterOmenLead(perception: number): number {
  return Math.min(14, 8 + Math.floor(Math.max(0, perception) / 25) * 2);
}

export function computeBearTrapSnareDuration(defensePts: number): number {
  return Math.max(0.85, Number((1.6 - Math.max(0, defensePts) * 0.025).toFixed(2)));
}

export function canSpotBearTrap(vision: number, perception: number): boolean {
  return vision >= 25 || perception >= 25;
}

export const BOSS_ENDURE_SECONDS = 60;
export const BOSS_PEACE_SECONDS = 4.5;
export const ELITE_PEACE_SECONDS = 3.0;

/**
 * Returns true when the player is playing a peaceful Forest / high-Friendship stance
 * that should avoid accidentally attacking herbivores, sleeping beasts, or pacified wildlife.
 */
export function isPacifistStance(stats: CrabStats): boolean {
  return stats.primaryPath === 'forest' || stats.friendship >= 25;
}

/**
 * Suppresses automatic melee/ranged attacks while concealed in a bush or stealthed,
 * unless a hostile predator is right on top of a non-pacifist player.
 */
export function shouldSuppressAutoAttack(
  inBush: boolean,
  stealthTimer: number,
  nearestHostileDist: number,
  pacifist: boolean,
): boolean {
  if (!inBush && stealthTimer <= 0) return false;
  if (pacifist) return true;
  return nearestHostileDist > 44;
}

/**
 * Determines whether an enemy should be skipped by automatic targeting (melee, ranged, allies):
 * - Skips Boss when `calmBoss` is true (Forest pacifist calming active).
 * - Always skips pacified non-boss wildlife.
 * - In pacifist Forest/Friendship stance, also spares herbivores and sleeping non-boss wildlife.
 */
export function shouldSkipAutoTarget(
  enemy: { kind: EnemyKind; diet?: 'carnivore' | 'herbivore'; pacified?: boolean; sleepTimer?: number },
  pacifist: boolean,
  calmBoss = false,
): boolean {
  if (enemy.kind === 'boss') return calmBoss;
  if (enemy.pacified) return true;
  if (!pacifist) return false;
  if (enemy.diet === 'herbivore' || isHerbivoreKind(enemy.kind)) return true;
  if ((enemy.sleepTimer ?? 0) > 0) return true;
  return false;
}

/**
 * Non-combat Forest peaceful boss calming eligibility:
 * - Friendship/Ally route: Forest >= 20 pts, Friendship >= 40, and active forest allies (>= 2 for 3:00/6:00, >= 3 for 9:00).
 * - Pure Stealth/Regen Forest route: primaryPath === 'forest', Forest >= 25 pts, and Stealth >= 40 or Regen >= 15 stat pts.
 */
export function canPeacefullyCalmBoss(
  stats: CrabStats,
  activeAllies: number,
  bossTier: 1 | 2 | 3,
): boolean {
  const neededAllies = bossTier === 3 ? 3 : 2;
  const allyHarmony =
    stats.pathPoints.forest >= 20 && stats.friendship >= 40 && activeAllies >= neededAllies;
  const stealthRegenHarmony =
    stats.primaryPath === 'forest' &&
    stats.pathPoints.forest >= 25 &&
    (stats.stealth >= 40 || stats.statPoints.regen >= 15);
  return allyHarmony || stealthRegenHarmony;
}

/**
 * Resolves the 9:00 Final Boss VictoryStyle based on both how the boss was cleared
 * and the player's dominant evolutionary path, preventing Forest/Agility/Defense runs
 * from being mislabeled as 'predator'.
 */
export function resolveBossVictoryStyle(
  dominantPath: EvoPath,
  mode: 'kill' | 'endure' | 'harmony',
): 'predator' | 'endurance' | 'sky-ghost' | 'harmony' {
  if (mode === 'harmony') return 'harmony';
  if (mode === 'endure') {
    if (dominantPath === 'forest') return 'harmony';
    return dominantPath === 'agility' ? 'sky-ghost' : 'endurance';
  }
  if (dominantPath === 'forest') return 'harmony';
  if (dominantPath === 'agility') return 'sky-ghost';
  if (dominantPath === 'defense') return 'endurance';
  return 'predator';
}

/**
 * Maps an endurance-based 9:00 boss survival clear to its path-authentic VictoryStyle.
 */
export function resolveBossEndureVictoryStyle(
  dominantPath: EvoPath,
): 'predator' | 'endurance' | 'sky-ghost' | 'harmony' {
  return resolveBossVictoryStyle(dominantPath, 'endure');
}

/**
 * Computes Boss Max HP across 3:00 (tier 1), 6:00 (tier 2), and 9:00 (tier 3).
 * Tier 3 uses a 16,500 baseline plus gentle scaling (+3% per level above Lv.35, capped at +45%)
 * so high-level Agility/Offense runs have an engaging ~15–25s final battle instead of a 2s melt,
 * while Forest 4.5s peaceful calming and 60s endurance clears remain unchanged.
 */
export function computeBossMaxHp(
  tier: 1 | 2 | 3,
  playerLevel: number,
  diffBossHpMult = 1,
  endlessScale = 1,
): number {
  const baseHp = tier === 1 ? 1350 : tier === 2 ? 4500 : 16500;
  const levelScale =
    tier === 3 ? 1 + Math.min(0.45, Math.max(0, playerLevel - 35) * 0.03) : 1;
  return Math.round(baseHp * levelScale * endlessScale * diffBossHpMult);
}

export const CODEX_SPECIES_IDS = [
  'pure:offense',
  'pure:defense',
  'pure:agility',
  'pure:forest',
  'fusion:heavy-beetle',
  'fusion:mantis-raid',
  'fusion:thorn-symbiosis',
  'fusion:phantom-swarm',
] as const;

export const CODEX_TITLE_IDS: readonly ('predator' | 'endurance' | 'sky-ghost' | 'harmony')[] = [
  'predator',
  'endurance',
  'sky-ghost',
  'harmony',
] as const;

/**
 * Records newly unlocked terminal species forms (4 Pure Mastery + 4 Dual-Path Hybrids)
 * and 9:00 King Victory Titles into persistent save data without duplicates.
 */
export function mergeCrabCodex(
  save: { unlockedSpecies?: string[]; unlockedTitles?: ('predator' | 'endurance' | 'sky-ghost' | 'harmony')[] },
  summary: {
    pureMasteryPath?: EvoPath | null;
    fusionSkill?: string | null;
    bossDefeated?: boolean;
    victoryStyle?: 'predator' | 'endurance' | 'sky-ghost' | 'harmony' | null;
  },
): { newSpecies: string | null; newTitle: ('predator' | 'endurance' | 'sky-ghost' | 'harmony') | null } {
  const species = Array.isArray(save.unlockedSpecies) ? save.unlockedSpecies : [];
  const titles = Array.isArray(save.unlockedTitles) ? save.unlockedTitles : [];
  let newSpecies: string | null = null;
  let newTitle: ('predator' | 'endurance' | 'sky-ghost' | 'harmony') | null = null;

  const speciesKey = summary.pureMasteryPath
    ? `pure:${summary.pureMasteryPath}`
    : summary.fusionSkill
      ? `fusion:${summary.fusionSkill}`
      : null;
  if (speciesKey && !species.includes(speciesKey)) {
    species.push(speciesKey);
    newSpecies = speciesKey;
  }

  if (summary.bossDefeated && summary.victoryStyle && !titles.includes(summary.victoryStyle)) {
    titles.push(summary.victoryStyle);
    newTitle = summary.victoryStyle;
  }

  save.unlockedSpecies = species;
  save.unlockedTitles = titles;
  return { newSpecies, newTitle };
}

/**
 * Predator meat-hunt heal when hunting forest herbivores (forest-rabbit / moss-tortoise).
 */
export function computeHerbivorePredatorHeal(kind: EnemyKind, maxHp: number): number {
  if (kind === 'forest-rabbit') return Math.max(8, Math.round(maxHp * 0.1));
  if (kind === 'moss-tortoise') return Math.max(12, Math.round(maxHp * 0.14));
  return 0;
}

export const STOMACH_ACHE_DURATION = 5.0;

/**
 * Time (seconds) required to eat a wild forest food node.
 * Higher-tier foods take longer; Forest points speed up foraging (up to -35%).
 */
export function computeFruitEatDuration(kind: FruitKind, forestPts: number): number {
  const base =
    kind === 'nut' ? 1.9 : kind === 'fruit' ? 1.6 : kind === 'mushroom' ? 1.35 : 1.0;
  const speedReduction = Math.min(0.35, Math.max(0, forestPts) * 0.008);
  return Math.max(0.65, Number((base * (1 - speedReduction)).toFixed(2)));
}

/**
 * Time (seconds) required to feed on a hunted herbivore carcass.
 * Offense points speed up feeding (up to -35%).
 */
export function computeHuntEatDuration(kind: EnemyKind, offensePts: number): number {
  const base = kind === 'moss-tortoise' ? 1.8 : 1.4;
  const speedReduction = Math.min(0.35, Math.max(0, offensePts) * 0.008);
  return Math.max(0.85, Number((base * (1 - speedReduction)).toFixed(2)));
}

/**
 * Chance [0..1] of triggering an upset stomach (food poisoning) when eating wild fruits or raw prey.
 * - Wild mushrooms & raw prey carry higher base risk.
 * - High path mastery lowers risk; Keen Nose (perception >= 25) halves the chance by sniffing out spoiled food!
 */
export function computeFoodPoisonChance(
  source: 'forage' | 'hunt',
  kind: FruitKind | EnemyKind,
  pathPts: number,
  perception: number,
): number {
  let base = 0.1;
  if (source === 'hunt') {
    base = 0.14;
  } else if (kind === 'mushroom') {
    base = 0.16;
  } else if (kind === 'fruit') {
    base = 0.09;
  } else if (kind === 'nut') {
    base = 0.07;
  }
  const masteryReduction = Math.max(0, pathPts) * (source === 'hunt' ? 0.0018 : 0.002);
  const floor = source === 'hunt' ? 0.04 : 0.03;
  const raw = Math.max(floor, base - masteryReduction);
  const noseMult = perception >= 25 ? 0.5 : 1;
  return Number((raw * noseMult).toFixed(3));
}

/**
 * Buffed Human Hunter rifle bullet parameters:
 * - High-velocity slug (1020 px/s, up from 660 px/s)
 * - Heavy lethal damage (~38% MaxHP, up from 24% MaxHP)
 */
export function computeHunterBulletStats(
  maxHp: number,
  enemyDamageMult: number,
): { speed: number; damage: number; wildDamageRatio: number; bossDamageMult: number } {
  return {
    speed: 1020,
    damage: Math.max(34, Math.round(maxHp * 0.38 * enemyDamageMult)),
    wildDamageRatio: 0.85,
    bossDamageMult: 2.8,
  };
}

export const BIOME_TEMPER_SECONDS = 10;

/**
 * Full-stack (100pt) Fur / Sweat Mastery turns harsh storms and extreme biomes into a home-turf buff:
 * - Fur 100 in Cold/Extreme Cold: +14% move speed & +20% shield gain
 * - Sweat 100 in Heat/Extreme Heat: +18% attack speed & +50% HP regen
 */
export function computeClimateMasteryBonus(
  coldAdapt: number,
  heatAdapt: number,
  weather: WeatherKind,
): {
  active: 'cold' | 'heat' | null;
  moveMult: number;
  attackSpeedMult: number;
  regenMult: number;
  shieldMult: number;
} {
  const isCold = weather === 'cold' || weather === 'extreme-cold';
  const isHeat = weather === 'heat' || weather === 'extreme-heat';
  if (isCold && coldAdapt >= 100) {
    return { active: 'cold', moveMult: 1.14, attackSpeedMult: 1, regenMult: 1, shieldMult: 1.2 };
  }
  if (isHeat && heatAdapt >= 100) {
    return { active: 'heat', moveMult: 1, attackSpeedMult: 1.18, regenMult: 1.5, shieldMult: 1 };
  }
  return { active: null, moveMult: 1, attackSpeedMult: 1, regenMult: 1, shieldMult: 1 };
}

/**
 * Lamarckian natural climate acclimation: surviving a full cold or heat storm naturally grants +5
 * to Cold/Heat adapt (capped at 75 so the 4th card still rewards reaching 100pt Climate Mastery).
 */
export function applyNaturalStormAcclimation(
  stats: CrabStats,
  finishedWeather: WeatherKind,
): { kind: 'cold' | 'heat'; amount: number } | null {
  if (finishedWeather === 'cold' || finishedWeather === 'extreme-cold') {
    if (stats.coldAdapt >= 75) return null;
    const before = stats.coldAdapt;
    stats.coldAdapt = Math.min(75, stats.coldAdapt + 5);
    return { kind: 'cold', amount: stats.coldAdapt - before };
  }
  if (finishedWeather === 'heat' || finishedWeather === 'extreme-heat') {
    if (stats.heatAdapt >= 75) return null;
    const before = stats.heatAdapt;
    stats.heatAdapt = Math.min(75, stats.heatAdapt + 5);
    return { kind: 'heat', amount: stats.heatAdapt - before };
  }
  return null;
}

/**
 * Agility breakthrough: high Agility (>= 15 pts) or airborne Flight can snatch a Biome Gene Crystal
 * directly without defeating the Biome Guardian.
 */
export function canSnatchBiomeCrystal(stats: CrabStats, isFlying: boolean): boolean {
  return isFlying || stats.pathPoints.agility >= 15;
}

/**
 * Defense breakthrough: high Defense (>= 15 pts) can endure extreme Icefield/Volcano pressure
 * outside caves for BIOME_TEMPER_SECONDS to awaken a Species Leap Gene.
 */
export function canTemperBiomeGene(stats: CrabStats): boolean {
  return stats.pathPoints.defense >= 15;
}

/**
 * Keen Nose (Perception >= 25) reveals terrain hazard risk (bee hive / falcon / cave beast)
 * on Bushes, Great Trees, and Caves while the governing path is still below 10 pts.
 */
export function canSenseTerrainHazard(perception: number, pathPts: number): boolean {
  return perception >= 25 && pathPts < 10;
}

/**
 * Positive wilderness rhythm (Vitality vs Shelter Fatigue):
 * - Staying active (hunting, foraging, taming, owl-chasing, dwelling) maintains Vitality (+10% SPD, +15% Regen).
 * - Sitting idle inside a single shelter for >= 18s gently lowers passive regen until exploring again.
 */
export function computeVitalityBonus(
  vitalityTimer: number,
  shelterIdleTimer: number,
): {
  active: boolean;
  fatigued: boolean;
  moveMult: number;
  regenMult: number;
} {
  if (shelterIdleTimer >= 18) {
    return { active: false, fatigued: true, moveMult: 1, regenMult: 0.45 };
  }
  if (vitalityTimer > 0) {
    return { active: true, fatigued: false, moveMult: 1.1, regenMult: 1.15 };
  }
  return { active: false, fatigued: false, moveMult: 1, regenMult: 1 };
}

export interface SurvivalTitleSpec {
  id: 'harmony' | 'sky-ghost' | 'bastion' | 'predator' | 'adapter';
  titleZh: string;
  titleEn: string;
  highlightZh: string;
  highlightEn: string;
  color: string;
}

/**
 * Computes an ecological Survival Title & key run highlight celebrating how the player survived,
 * ensuring peaceful, agile, defensive, and predatory runs are rewarded equally at run end.
 */
export function computeSurvivalTitle(input: {
  dominantPath: EvoPath;
  kills: number;
  victoryStyle?: 'predator' | 'endurance' | 'sky-ghost' | 'harmony' | null;
  ecoStats?: {
    tamedCount: number;
    forageCount: number;
    dodgeCount: number;
    flightSeconds: number;
    damageAbsorbed: number;
    stormsSurvived: number;
    caveDwells: number;
    bushEvades: number;
  };
}): SurvivalTitleSpec {
  const eco = input.ecoStats ?? {
    tamedCount: 0,
    forageCount: 0,
    dodgeCount: 0,
    flightSeconds: 0,
    damageAbsorbed: 0,
    stormsSurvived: 0,
    caveDwells: 0,
    bushEvades: 0,
  };
  const forestScore = eco.tamedCount * 3 + eco.forageCount * 2 + eco.bushEvades * 2;
  const agilityScore = Math.round(eco.flightSeconds) + eco.dodgeCount * 4;
  const defenseScore = Math.round(eco.damageAbsorbed / 35) + eco.caveDwells * 6 + eco.stormsSurvived * 4;
  const offenseScore = input.kills;

  if (
    input.victoryStyle === 'harmony' ||
    (input.dominantPath === 'forest' && forestScore >= 6) ||
    (forestScore >= 14 && forestScore >= offenseScore)
  ) {
    return {
      id: 'harmony',
      titleZh: '🌿 和平共生者',
      titleEn: '🌿 Woodland Harmonist',
      highlightZh: `馴服 ${eco.tamedCount} 隻 · 覓食 ${eco.forageCount} 次 · 樹叢避敵 ${eco.bushEvades} 次`,
      highlightEn: `Tamed ${eco.tamedCount} · Foraged ${eco.forageCount} · Bush Evades ${eco.bushEvades}`,
      color: '#5da649',
    };
  }
  if (
    input.victoryStyle === 'sky-ghost' ||
    (input.dominantPath === 'agility' && agilityScore >= 8) ||
    (agilityScore >= 18 && agilityScore > offenseScore)
  ) {
    return {
      id: 'sky-ghost',
      titleZh: '🪽 天際疾影',
      titleEn: '🪽 Canopy Phantom',
      highlightZh: `飛空 ${Math.round(eco.flightSeconds)}s · 閃避 ${eco.dodgeCount} 次 · 撐過 ${eco.stormsSurvived} 場風暴`,
      highlightEn: `Flown ${Math.round(eco.flightSeconds)}s · Dodged ${eco.dodgeCount} · Storms ${eco.stormsSurvived}`,
      color: '#2aa198',
    };
  }
  if (
    input.victoryStyle === 'endurance' ||
    (input.dominantPath === 'defense' && defenseScore >= 8) ||
    (defenseScore >= 18 && defenseScore > offenseScore)
  ) {
    return {
      id: 'bastion',
      titleZh: '🪨 玄岩穴居王',
      titleEn: '🪨 Crag Survivor',
      highlightZh: `承傷鍛甲 ${Math.round(eco.damageAbsorbed)} · 穴居 ${eco.caveDwells} 次 · 風暴 ${eco.stormsSurvived} 場`,
      highlightEn: `Absorbed ${Math.round(eco.damageAbsorbed)} · Caves ${eco.caveDwells} · Storms ${eco.stormsSurvived}`,
      color: '#d99b26',
    };
  }
  if (input.victoryStyle === 'predator' || input.dominantPath === 'offense' || offenseScore >= 25) {
    return {
      id: 'predator',
      titleZh: '🔥 荒野掠食者',
      titleEn: '🔥 Apex Predator',
      highlightZh: `狩獵擊殺 ${input.kills} 隻 · 撐過 ${eco.stormsSurvived} 場風暴`,
      highlightEn: `Hunted ${input.kills} Foes · Storms Survived ${eco.stormsSurvived}`,
      color: '#e05a47',
    };
  }
  return {
    id: 'adapter',
    titleZh: '🧭 荒野適應者',
    titleEn: '🧭 Wild Adapter',
    highlightZh: `覓食 ${eco.forageCount} 次 · 閃避 ${eco.dodgeCount} 次 · 撐過 ${eco.stormsSurvived} 場風暴`,
    highlightEn: `Foraged ${eco.forageCount} · Dodged ${eco.dodgeCount} · Storms ${eco.stormsSurvived}`,
    color: '#38bdf8',
  };
}



