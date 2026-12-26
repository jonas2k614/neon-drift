import type { CrabStats, EvoCard, EvoPath } from './types';

export const PATH_COLORS: Record<EvoPath, string> = {
  offense: '#e05a47', // crimson coral
  defense: '#d99b26', // amber carapace
  agility: '#2aa198', // tidepool teal
  forest: '#5da649', // moss emerald
};

export const EVO_CARDS: EvoCard[] = [
  // Offense — 攻擊強化
  { id: 'heavy-claw', path: 'offense', maxStacks: 5, icon: '🦀' },
  { id: 'rending-edge', path: 'offense', maxStacks: 4, icon: '⚔️' },
  { id: 'frenzy-snap', path: 'offense', maxStacks: 4, icon: '🔥' },

  // Defense — 防禦反甲
  { id: 'titan-shell', path: 'defense', maxStacks: 5, icon: '🛡️' },
  { id: 'thorn-carapace', path: 'defense', maxStacks: 5, icon: '🌵' },
  { id: 'tidal-regen', path: 'defense', maxStacks: 4, icon: '💧' },

  // Agility — 靈活（遠程與閃避）
  { id: 'needle-spit', path: 'agility', maxStacks: 5, icon: '🏹' },
  { id: 'swift-legs', path: 'agility', maxStacks: 5, icon: '💨' },
  { id: 'gale-volley', path: 'agility', maxStacks: 4, icon: '🌊' },

  // Forest Friend — 森林之友（隱身與召喚護衛）
  { id: 'beetle-pack', path: 'forest', maxStacks: 5, icon: '🪲' },
  { id: 'moss-cloak', path: 'forest', maxStacks: 4, icon: '🌿' },
  { id: 'spore-charm', path: 'forest', maxStacks: 4, icon: '🍄' },
];

export function createBaseCrabStats(): CrabStats {
  return {
    hp: 110,
    maxHp: 110,
    hpRegen: 0.6,
    damage: 24,
    attackRate: 1.35,
    clawRange: 74,
    critChance: 0.08,
    damageReduction: 0.05,
    thornsRatio: 0,
    moveSpeed: 175,
    dodgeChance: 0.05,
    rangedCount: 0,
    rangedDamage: 16,
    pickupRadius: 68,
    allyCap: 0,
    stealthDuration: 0,
    charmChance: 0,
    pathLevels: {
      offense: 0,
      defense: 0,
      agility: 0,
      forest: 0,
    },
    cardStacks: {},
  };
}

export function xpForNextLevel(level: number): number {
  return Math.round(14 + level * 9 + Math.pow(level, 1.35) * 3.5);
}

/**
 * Picks up to `count` distinct eligible evolution cards for the level-up draft.
 */
export function rollEvolutionChoices(
  stats: CrabStats,
  count = 3,
  rng: () => number = Math.random,
): EvoCard[] {
  const pool = EVO_CARDS.filter((card) => (stats.cardStacks[card.id] ?? 0) < card.maxStacks);
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // Try to offer diverse paths when possible
  const selected: EvoCard[] = [];
  const usedPaths = new Set<EvoPath>();
  for (const card of shuffled) {
    if (selected.length >= count) break;
    if (!usedPaths.has(card.path)) {
      selected.push(card);
      usedPaths.add(card.path);
    }
  }
  for (const card of shuffled) {
    if (selected.length >= count) break;
    if (!selected.includes(card)) {
      selected.push(card);
    }
  }
  return selected;
}

/**
 * Applies an evolution card to CrabStats and increments its path affinity.
 */
export function applyEvolutionCard(stats: CrabStats, cardId: string): boolean {
  const card = EVO_CARDS.find((c) => c.id === cardId);
  if (!card) return false;
  const current = stats.cardStacks[card.id] ?? 0;
  if (current >= card.maxStacks) return false;

  stats.cardStacks[card.id] = current + 1;
  stats.pathLevels[card.path] += 1;

  switch (card.id) {
    case 'heavy-claw':
      stats.damage = Math.round(stats.damage * 1.28 + 5);
      stats.clawRange = Math.min(130, stats.clawRange + 10);
      break;
    case 'rending-edge':
      stats.critChance = Math.min(0.75, stats.critChance + 0.16);
      stats.damage += 6;
      break;
    case 'frenzy-snap':
      stats.attackRate = Number((stats.attackRate * 1.22).toFixed(2));
      break;
    case 'titan-shell':
      stats.maxHp += 38;
      stats.hp = Math.min(stats.maxHp, stats.hp + 38);
      stats.damageReduction = Math.min(0.62, stats.damageReduction + 0.11);
      break;
    case 'thorn-carapace':
      stats.thornsRatio += 0.65;
      stats.maxHp += 15;
      stats.hp = Math.min(stats.maxHp, stats.hp + 15);
      break;
    case 'tidal-regen':
      stats.hpRegen += 2.6;
      stats.pickupRadius += 16;
      break;
    case 'needle-spit':
      stats.rangedCount += 1;
      stats.rangedDamage += 7;
      break;
    case 'swift-legs':
      stats.moveSpeed = Math.min(320, stats.moveSpeed + 26);
      stats.dodgeChance = Math.min(0.55, stats.dodgeChance + 0.11);
      break;
    case 'gale-volley':
      stats.rangedCount += 1;
      stats.attackRate = Number((stats.attackRate * 1.12).toFixed(2));
      stats.dodgeChance = Math.min(0.55, stats.dodgeChance + 0.06);
      break;
    case 'beetle-pack':
      stats.allyCap += 2;
      break;
    case 'moss-cloak':
      stats.stealthDuration = Math.min(5.0, stats.stealthDuration + 1.5);
      stats.moveSpeed = Math.min(320, stats.moveSpeed + 12);
      break;
    case 'spore-charm':
      stats.charmChance = Math.min(0.45, stats.charmChance + 0.12);
      stats.allyCap += 1;
      break;
  }

  return true;
}

/**
 * Determines the crab's dominant evolution path for active skill & carapace form.
 */
export function getDominantPath(stats: CrabStats): EvoPath {
  const order: EvoPath[] = ['offense', 'defense', 'agility', 'forest'];
  let best: EvoPath = 'agility';
  let bestVal = 0;
  for (const p of order) {
    if (stats.pathLevels[p] > bestVal) {
      bestVal = stats.pathLevels[p];
      best = p;
    }
  }
  return best;
}

/**
 * Computes reflected thorn damage when the crab is hit.
 */
export function computeThornsDamage(incomingDamage: number, stats: CrabStats, fortressActive: boolean): number {
  const ratio = stats.thornsRatio + (fortressActive ? 1.2 : 0);
  if (ratio <= 0) return 0;
  return Math.round(incomingDamage * ratio + stats.pathLevels.defense * 10);
}
