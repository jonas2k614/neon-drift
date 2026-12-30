import ecoFurUrl from './assets/cards/eco-fur.webp';
import ecoMagnetUrl from './assets/cards/eco-magnet.webp';
import ecoPerceptionUrl from './assets/cards/eco-perception.webp';
import ecoSweatUrl from './assets/cards/eco-sweat.webp';
import ecoVisionUrl from './assets/cards/eco-vision.webp';
import ecoWorldRateUrl from './assets/cards/eco-worldRate.webp';
import ecoXpBonusUrl from './assets/cards/eco-xpBonus.webp';
import statAttackUrl from './assets/cards/stat-attack.webp';
import statAttackRangeUrl from './assets/cards/stat-attackRange.webp';
import statAttackSpeedUrl from './assets/cards/stat-attackSpeed.webp';
import statCritUrl from './assets/cards/stat-crit.webp';
import statDefenseUrl from './assets/cards/stat-defense.webp';
import statFriendshipUrl from './assets/cards/stat-friendship.webp';
import statHpUrl from './assets/cards/stat-hp.webp';
import statLifestealUrl from './assets/cards/stat-lifesteal.webp';
import statMoveSpeedUrl from './assets/cards/stat-moveSpeed.webp';
import statRegenUrl from './assets/cards/stat-regen.webp';
import statShieldRateUrl from './assets/cards/stat-shieldRate.webp';
import statStealthUrl from './assets/cards/stat-stealth.webp';

/**
 * Q-style storybook card illustration URLs for all 19 Forest King evolution draft cards.
 */
export const CARD_ART_URLS: Record<string, string> = {
  'stat-attack': statAttackUrl,
  'stat-lifesteal': statLifestealUrl,
  'stat-crit': statCritUrl,
  'stat-hp': statHpUrl,
  'stat-defense': statDefenseUrl,
  'stat-shieldRate': statShieldRateUrl,
  'stat-attackSpeed': statAttackSpeedUrl,
  'stat-moveSpeed': statMoveSpeedUrl,
  'stat-attackRange': statAttackRangeUrl,
  'stat-stealth': statStealthUrl,
  'stat-friendship': statFriendshipUrl,
  'stat-regen': statRegenUrl,
  'eco-fur': ecoFurUrl,
  'eco-sweat': ecoSweatUrl,
  'eco-vision': ecoVisionUrl,
  'eco-perception': ecoPerceptionUrl,
  'eco-xpBonus': ecoXpBonusUrl,
  'eco-worldRate': ecoWorldRateUrl,
  'eco-magnet': ecoMagnetUrl,
};

export function getCardArtUrl(cardId: string): string | null {
  return CARD_ART_URLS[cardId] ?? null;
}

/**
 * Full-bleed foliage illustrations (like Camouflage) crop cleanly with object-fit: cover.
 */
export function isFullSceneCardArt(cardId: string): boolean {
  return cardId === 'stat-stealth';
}

let cardArtPreloaded = false;

/**
 * Preloads all 19 card WebP illustrations in the background once in the browser
 * so level-up draft cards display immediately with zero image pop-in.
 */
export function preloadAllCardArt(): void {
  if (cardArtPreloaded || typeof Image === 'undefined') return;
  cardArtPreloaded = true;
  for (const url of Object.values(CARD_ART_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }
}
