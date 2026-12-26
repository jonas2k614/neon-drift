import type { SaveData, SkinDefinition } from './types';

export const SKINS: SkinDefinition[] = [
  {
    id: 'cyan-pulse',
    shape: 'arrow',
    primary: '#00f5ff',
    secondary: '#38bdf8',
    core: '#ffffff',
    unlockType: 'default',
    unlockTarget: 0,
  },
  {
    id: 'magenta-flare',
    shape: 'wing',
    primary: '#ff2bd6',
    secondary: '#a855f7',
    core: '#fff0fb',
    unlockType: 'bestScore',
    unlockTarget: 1500,
  },
  {
    id: 'solar-gold',
    shape: 'diamond',
    primary: '#facc15',
    secondary: '#fb923c',
    core: '#fffbeb',
    unlockType: 'bestCombo',
    unlockTarget: 8,
  },
  {
    id: 'emerald-viper',
    shape: 'nova',
    primary: '#34d399',
    secondary: '#06b6d4',
    core: '#ecfdf5',
    unlockType: 'totalNearMisses',
    unlockTarget: 25,
  },
  {
    id: 'prismatic-void',
    shape: 'prism',
    primary: '#c084fc',
    secondary: '#00f5ff',
    core: '#ffffff',
    unlockType: 'bestScore',
    unlockTarget: 6000,
  },
];

export function getSkinById(id: string): SkinDefinition {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

export function isSkinConditionMet(skin: SkinDefinition, save: SaveData): boolean {
  switch (skin.unlockType) {
    case 'default':
      return true;
    case 'bestScore':
      return save.bestScore >= skin.unlockTarget;
    case 'bestCombo':
      return save.bestCombo >= skin.unlockTarget;
    case 'totalNearMisses':
      return save.totalNearMisses >= skin.unlockTarget;
  }
}

export function evaluateSkinUnlocks(save: SaveData): string[] {
  const unlockedSet = new Set(save.unlockedSkinIds);
  const newlyUnlocked: string[] = [];

  for (const skin of SKINS) {
    if (!unlockedSet.has(skin.id) && isSkinConditionMet(skin, save)) {
      unlockedSet.add(skin.id);
      newlyUnlocked.push(skin.id);
    }
  }

  save.unlockedSkinIds = Array.from(unlockedSet);
  return newlyUnlocked;
}
