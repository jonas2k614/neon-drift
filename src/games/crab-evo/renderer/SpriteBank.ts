import { getCreatureForm, getDominantPath } from '../evolution';
import type { BossTier, CrabStats, EnemyKind } from '../types';

import boss1Url from '../assets/sprites/boss-1.webp';
import boss2Url from '../assets/sprites/boss-2.webp';
import boss3Url from '../assets/sprites/boss-3.webp';
import beetleBruteUrl from '../assets/sprites/beetle-brute.webp';
import eliteVenomUrl from '../assets/sprites/elite-venom.webp';
import fireGuardianUrl from '../assets/sprites/fire-guardian.webp';
import forestAllyUrl from '../assets/sprites/forest-ally.webp';
import forestRabbitUrl from '../assets/sprites/forest-rabbit.webp';
import hornetUrl from '../assets/sprites/hornet.webp';
import iceGuardianUrl from '../assets/sprites/ice-guardian.webp';
import leafStagUrl from '../assets/sprites/leaf_stag.webp';
import miteUrl from '../assets/sprites/mite.webp';
import mossPangolinUrl from '../assets/sprites/moss_pangolin.webp';
import mossTortoiseUrl from '../assets/sprites/moss-tortoise.webp';
import owlUrl from '../assets/sprites/owl.webp';
import propBerryUrl from '../assets/sprites/prop-berry.webp';
import propBushUrl from '../assets/sprites/prop-bush.webp';
import propCaveUrl from '../assets/sprites/prop-cave.webp';
import propChestUrl from '../assets/sprites/prop-chest.webp';
import propMushroomUrl from '../assets/sprites/prop-mushroom.webp';
import propNutUrl from '../assets/sprites/prop-nut.webp';
import propTreeCanopyUrl from '../assets/sprites/prop-tree-canopy.webp';
import protoUrl from '../assets/sprites/proto.webp';
import pureGliderUrl from '../assets/sprites/pure_glider.webp';
import pureLynxUrl from '../assets/sprites/pure_lynx.webp';
import purePangolinUrl from '../assets/sprites/pure_pangolin.webp';
import pureStagUrl from '../assets/sprites/pure_stag.webp';
import scaleLynxUrl from '../assets/sprites/scale_lynx.webp';
import wingLynxUrl from '../assets/sprites/wing_lynx.webp';
import youngGliderUrl from '../assets/sprites/young_glider.webp';
import youngLynxUrl from '../assets/sprites/young_lynx.webp';
import youngPangolinUrl from '../assets/sprites/young_pangolin.webp';
import youngStagUrl from '../assets/sprites/young_stag.webp';

export type SpriteKey =
  | 'proto'
  | 'young_lynx'
  | 'young_pangolin'
  | 'young_glider'
  | 'young_stag'
  | 'pure_lynx'
  | 'pure_pangolin'
  | 'pure_glider'
  | 'pure_stag'
  | 'scale_lynx'
  | 'wing_lynx'
  | 'moss_pangolin'
  | 'leaf_stag'
  | 'mite'
  | 'hornet'
  | 'beetle-brute'
  | 'elite-venom'
  | 'ice-guardian'
  | 'fire-guardian'
  | 'boss-1'
  | 'boss-2'
  | 'boss-3'
  | 'owl'
  | 'forest-ally'
  | 'forest-rabbit'
  | 'moss-tortoise'
  | 'prop-cave'
  | 'prop-bush'
  | 'prop-tree-canopy'
  | 'prop-chest'
  | 'prop-berry'
  | 'prop-mushroom'
  | 'prop-nut';

export interface SpriteMeta {
  url: string;
  /** Direction the artwork naturally faces before horizontal mirroring. */
  naturalFacing: 'right' | 'left';
  /** Visual height multiplier relative to nominal render size. */
  scaleBoost?: number;
  /** Vertical alignment offset in normalized sprite-height units (positive pushes down). */
  yOffset?: number;
}

export const SPRITE_MANIFEST: Record<SpriteKey, SpriteMeta> = {
  // Player Evolution Species (Proto -> Young -> Pure Mature -> 4 Hybrids)
  proto: { url: protoUrl, naturalFacing: 'right', scaleBoost: 0.92, yOffset: -0.02 },
  young_lynx: { url: youngLynxUrl, naturalFacing: 'right', scaleBoost: 1.02, yOffset: -0.04 },
  young_pangolin: { url: youngPangolinUrl, naturalFacing: 'left', scaleBoost: 1.04, yOffset: 0.02 },
  young_glider: { url: youngGliderUrl, naturalFacing: 'right', scaleBoost: 1.04, yOffset: -0.02 },
  young_stag: { url: youngStagUrl, naturalFacing: 'left', scaleBoost: 1.12, yOffset: -0.08 },
  pure_lynx: { url: pureLynxUrl, naturalFacing: 'right', scaleBoost: 1.1, yOffset: -0.04 },
  pure_pangolin: { url: purePangolinUrl, naturalFacing: 'left', scaleBoost: 1.08, yOffset: 0.01 },
  pure_glider: { url: pureGliderUrl, naturalFacing: 'right', scaleBoost: 1.14, yOffset: -0.04 },
  pure_stag: { url: pureStagUrl, naturalFacing: 'left', scaleBoost: 1.2, yOffset: -0.1 },
  scale_lynx: { url: scaleLynxUrl, naturalFacing: 'right', scaleBoost: 1.14, yOffset: -0.04 },
  wing_lynx: { url: wingLynxUrl, naturalFacing: 'left', scaleBoost: 1.18, yOffset: -0.05 },
  moss_pangolin: { url: mossPangolinUrl, naturalFacing: 'right', scaleBoost: 1.12, yOffset: 0.0 },
  leaf_stag: { url: leafStagUrl, naturalFacing: 'left', scaleBoost: 1.22, yOffset: -0.1 },

  // Wild Monsters (Carnivores), Herbivores, Biome Guardians, 3 Bosses, Golden Owl & Forest Ally
  mite: { url: miteUrl, naturalFacing: 'right', scaleBoost: 1.15, yOffset: -0.02 },
  hornet: { url: hornetUrl, naturalFacing: 'right', scaleBoost: 1.22, yOffset: -0.06 },
  'beetle-brute': { url: beetleBruteUrl, naturalFacing: 'right', scaleBoost: 1.24, yOffset: -0.02 },
  'elite-venom': { url: eliteVenomUrl, naturalFacing: 'right', scaleBoost: 1.28, yOffset: -0.03 },
  'ice-guardian': { url: iceGuardianUrl, naturalFacing: 'right', scaleBoost: 1.32, yOffset: -0.05 },
  'fire-guardian': { url: fireGuardianUrl, naturalFacing: 'right', scaleBoost: 1.32, yOffset: -0.04 },
  'boss-1': { url: boss1Url, naturalFacing: 'right', scaleBoost: 1.36, yOffset: -0.06 },
  'boss-2': { url: boss2Url, naturalFacing: 'left', scaleBoost: 1.36, yOffset: -0.04 },
  'boss-3': { url: boss3Url, naturalFacing: 'right', scaleBoost: 1.38, yOffset: -0.1 },
  owl: { url: owlUrl, naturalFacing: 'left', scaleBoost: 1.25, yOffset: -0.04 },
  'forest-ally': { url: forestAllyUrl, naturalFacing: 'right', scaleBoost: 1.28, yOffset: -0.04 },
  'forest-rabbit': { url: forestRabbitUrl, naturalFacing: 'right', scaleBoost: 1.18, yOffset: -0.04 },
  'moss-tortoise': { url: mossTortoiseUrl, naturalFacing: 'right', scaleBoost: 1.18, yOffset: 0.0 },

  // HD Q-Pixel Landmarks, Chest & Foraging Foods
  'prop-cave': { url: propCaveUrl, naturalFacing: 'right', scaleBoost: 1.0, yOffset: -0.04 },
  'prop-bush': { url: propBushUrl, naturalFacing: 'right', scaleBoost: 1.0, yOffset: 0.0 },
  'prop-tree-canopy': { url: propTreeCanopyUrl, naturalFacing: 'right', scaleBoost: 1.0, yOffset: 0.0 },
  'prop-chest': { url: propChestUrl, naturalFacing: 'right', scaleBoost: 1.0, yOffset: 0.0 },
  'prop-berry': { url: propBerryUrl, naturalFacing: 'right', scaleBoost: 1.0, yOffset: 0.0 },
  'prop-mushroom': { url: propMushroomUrl, naturalFacing: 'right', scaleBoost: 1.0, yOffset: 0.0 },
  'prop-nut': { url: propNutUrl, naturalFacing: 'right', scaleBoost: 1.0, yOffset: 0.0 },
};

export interface LoadedSprite {
  img: HTMLImageElement;
  meta: SpriteMeta;
}

const imageCache = new Map<SpriteKey, HTMLImageElement>();

function ensureImage(key: SpriteKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = imageCache.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = SPRITE_MANIFEST[key].url;
    imageCache.set(key, img);
  }
  return img;
}

/**
 * Kicks off background preloading for all 24 HD Q-pixel sprites once in the browser.
 * Safe no-op in Node/SSR test environments.
 */
let preloaded = false;
export function preloadAllSprites(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const key of Object.keys(SPRITE_MANIFEST) as SpriteKey[]) {
    ensureImage(key);
  }
}

/**
 * Returns the loaded HTMLImageElement + metadata when ready to draw, or null while loading
 * (allowing renderers to fall back cleanly to procedural vector art on frame 0).
 */
export function getLoadedSprite(key: SpriteKey): LoadedSprite | null {
  if (!preloaded) preloadAllSprites();
  const img = ensureImage(key);
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  return { img, meta: SPRITE_MANIFEST[key] };
}

/**
 * Resolves the exact HD Q-pixel sprite key for the player's current evolution state:
 * - Proto-Sprout (< 10pt) -> 'proto'
 * - 40pt Dual-Path Hybrids -> 'scale_lynx' | 'wing_lynx' | 'moss_pangolin' | 'leaf_stag'
 * - Pure Evolution Paths (10-19pt -> young_*, 20pt+ / 40pt Pure Mastery -> pure_*)
 */
export function resolvePlayerSpriteKey(stats: CrabStats): SpriteKey {
  const form = getCreatureForm(stats);
  if (form === 'proto') return 'proto';

  if (stats.fusionSkill === 'heavy-beetle') return 'scale_lynx';
  if (stats.fusionSkill === 'mantis-raid') return 'wing_lynx';
  if (stats.fusionSkill === 'thorn-symbiosis') return 'moss_pangolin';
  if (stats.fusionSkill === 'phantom-swarm') return 'leaf_stag';

  const dominant = getDominantPath(stats);
  const dominantPts = stats.pathPoints[dominant];
  const isMature = dominantPts >= 20 || Boolean(stats.pureMasteryPath);

  if (form === 'stag-crab') return isMature ? 'pure_lynx' : 'young_lynx';
  if (form === 'armored-beetle') return isMature ? 'pure_pangolin' : 'young_pangolin';
  if (form === 'swift-mantis') return isMature ? 'pure_glider' : 'young_glider';
  return isMature ? 'pure_stag' : 'young_stag';
}

/**
 * Resolves the HD Q-pixel sprite key for every wild monster, biome guardian, and 3-tier Boss.
 */
export function resolveEnemySpriteKey(kind: EnemyKind, bossTier?: BossTier): SpriteKey {
  if (kind === 'boss') {
    if (bossTier === 1) return 'boss-1';
    if (bossTier === 2) return 'boss-2';
    return 'boss-3';
  }
  return kind;
}

/**
 * Draws an HD sprite centered at (0, 0) in local coordinates, automatically applying
 * aspect-preserving fit, horizontal flip matching facingLeft vs naturalFacing,
 * and crisp retina-friendly smoothing.
 */
export function drawFittedSprite(
  ctx: CanvasRenderingContext2D,
  loaded: LoadedSprite,
  targetSize: number,
  facingLeft: boolean,
): void {
  const { img, meta } = loaded;
  const boost = meta.scaleBoost ?? 1;
  const maxDim = targetSize * boost;
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawW = aspect >= 1 ? maxDim : maxDim * aspect;
  const drawH = aspect >= 1 ? maxDim / aspect : maxDim;
  const yShift = (meta.yOffset ?? 0) * drawH;
  const needFlip =
    (facingLeft && meta.naturalFacing === 'right') ||
    (!facingLeft && meta.naturalFacing === 'left');

  ctx.save();
  if (needFlip) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5 + yShift, drawW, drawH);
  ctx.restore();
}
