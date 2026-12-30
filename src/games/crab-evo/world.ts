import type {
  AmbushEncounter,
  BiomeKind,
  FruitKind,
  MapBiomeZone,
  MapBush,
  MapCave,
  MapFruit,
  MapGreatTree,
  MapHazard,
} from './types';

export interface ForestWorldObjects {
  bushes: MapBush[];
  greatTrees: MapGreatTree[];
  caves: MapCave[];
  fruits: MapFruit[];
  hazards: MapHazard[];
  biomes: MapBiomeZone[];
}

export interface EdgeArrowIndicator {
  visible: boolean;
  screenX: number;
  screenY: number;
  angle: number;
}

const FRUIT_KINDS: FruitKind[] = ['berry', 'berry', 'mushroom', 'berry', 'fruit', 'mushroom', 'nut'];

function createAmbush(tier: 1 | 2 | 3): AmbushEncounter {
  const kind: AmbushEncounter['kind'] =
    tier === 1 ? 'mite' : tier === 2 ? 'hornet' : 'beetle-brute';
  return { tier, kind, triggered: false };
}

interface PlacedCircle {
  x: number;
  y: number;
  r: number;
}

function canPlaceCircle(
  x: number,
  y: number,
  r: number,
  placed: PlacedCircle[],
  safeOriginRadius = 155,
  extraPad = 14,
): boolean {
  if (Math.hypot(x, y) < safeOriginRadius + r) return false;
  for (const p of placed) {
    if (Math.hypot(x - p.x, y - p.y) < r + p.r + extraPad) {
      return false;
    }
  }
  return true;
}

function distanceTier(dist: number): 1 | 2 | 3 {
  if (dist < 430) return 1;
  if (dist < 820) return 2;
  return 3;
}

/**
 * Generates an organically irregular forest layout (Poisson-Disc minimum spacing + natural
 * grove clusters instead of concentric rings) around the starting clearing, including:
 * - Clustered Bushes (Forest path refuge, stealth heal, 3s foraging, low-Forest bee sting risk)
 * - Irregular Great Trees (Agility flight perches with 30s per-tree XP CD & low-Agility falcon risk)
 * - Mossy Rock Caves (Defense 3s dwell heal/XP + climate/lightning shelter & low-Defense beast risk)
 * - Tiered Forageable Foods, Irregular Thorn/Rock patches, and distant Icefield (NW) & Volcano (SE).
 */
export function generateForestWorld(rng: () => number = Math.random): ForestWorldObjects {
  const bushes: MapBush[] = [];
  const greatTrees: MapGreatTree[] = [];
  const caves: MapCave[] = [];
  const fruits: MapFruit[] = [];
  const hazards: MapHazard[] = [];
  const solidLandmarks: PlacedCircle[] = [];
  let id = 1;

  // Two Extreme Biomes: Icefield (NW, perpetual extreme-cold) & Volcano (SE, perpetual extreme-heat)
  const biomes: MapBiomeZone[] = [
    {
      id: 'biome-icefield',
      kind: 'icefield',
      x: -1320,
      y: -880,
      radius: 480,
      crystalX: -1455,
      crystalY: -965,
      guardianSpawned: false,
      geneCollected: false,
      respawnTimer: 0,
    },
    {
      id: 'biome-volcano',
      kind: 'volcano',
      x: 1320,
      y: 880,
      radius: 480,
      crystalX: 1455,
      crystalY: 965,
      guardianSpawned: false,
      geneCollected: false,
      respawnTimer: 0,
    },
  ];

  // Helper: irregular polar sample biased away from exact concentric radii
  const sampleAnnulus = (minR: number, maxR: number): { x: number; y: number; d: number } => {
    const u = rng();
    const d = Math.sqrt(minR * minR + u * (maxR * maxR - minR * minR));
    const a = rng() * Math.PI * 2;
    // Slight organic elliptical warp so the map feels like a natural valley rather than a circle
    const x = Math.cos(a) * d * (0.92 + rng() * 0.16);
    const y = Math.sin(a) * d * (0.92 + rng() * 0.16);
    return { x, y, d: Math.hypot(x, y) };
  };

  // 1. Irregular Mossy Caves (2 inner-mid, 6 mid-outer forest, 2 relay caves per extreme biome)
  const caveTargets = [
    { minR: 250, maxR: 460, count: 2 },
    { minR: 470, maxR: 1120, count: 6 },
  ];
  for (const band of caveTargets) {
    let added = 0;
    for (let tries = 0; tries < 220 && added < band.count; tries++) {
      const { x, y } = sampleAnnulus(band.minR, band.maxR);
      if (!canPlaceCircle(x, y, 48, solidLandmarks, 190, 95)) continue;
      solidLandmarks.push({ x, y, r: 48 });
      caves.push({
        id: id++,
        x: Math.round(x),
        y: Math.round(y),
        radius: 44,
        dwellCooldown: 0,
        hazardCooldown: 0,
      });
      added += 1;
    }
  }
  // 2 shelter relay caves around each extreme biome (1 forest-facing approach rim + 1 flanking rim)
  for (const biome of biomes) {
    const towardOriginAngle = Math.atan2(-biome.y, -biome.x);
    const candidateAngles = [
      towardOriginAngle + (rng() - 0.5) * 0.45,
      towardOriginAngle + (rng() < 0.5 ? 1.25 : -1.25) + (rng() - 0.5) * 0.4,
    ];
    for (const baseAngle of candidateAngles) {
      for (let tries = 0; tries < 40; tries++) {
        const a = baseAngle + (tries > 0 ? (rng() - 0.5) * 0.7 : 0);
        const d = biome.radius * (0.64 + rng() * 0.22);
        const x = biome.x + Math.cos(a) * d;
        const y = biome.y + Math.sin(a) * d;
        if (!canPlaceCircle(x, y, 48, solidLandmarks, 190, 60)) continue;
        solidLandmarks.push({ x, y, r: 48 });
        caves.push({
          id: id++,
          x: Math.round(x),
          y: Math.round(y),
          radius: 44,
          dwellCooldown: 0,
          hazardCooldown: 0,
        });
        break;
      }
    }
  }

  // 2. Irregular Great Trees (22 dispersed canopies across inner/mid/outer forest)
  let treesAdded = 0;
  for (let tries = 0; tries < 520 && treesAdded < 22; tries++) {
    const minR = treesAdded < 5 ? 230 : 380;
    const maxR = treesAdded < 5 ? 460 : 1180;
    const { x, y, d } = sampleAnnulus(minR, maxR);
    if (!canPlaceCircle(x, y, 42, solidLandmarks, 185, 62)) continue;
    solidLandmarks.push({ x, y, r: 42 });
    const hasAmbush = treesAdded % 4 === 2;
    greatTrees.push({
      id: id++,
      x: Math.round(x),
      y: Math.round(y),
      radius: 38,
      used: false,
      xpCooldown: 0,
      falconCooldown: 0,
      ambush: hasAmbush ? createAmbush(distanceTier(d)) : undefined,
    });
    treesAdded += 1;
  }

  // 3. Clustered Irregular Bushes (28 bushes grouped into organic 2-3 bush thickets + lone shrubs)
  let bushesAdded = 0;
  for (let tries = 0; tries < 480 && bushesAdded < 28; tries++) {
    const minR = bushesAdded < 6 ? 175 : 310;
    const maxR = bushesAdded < 6 ? 410 : 1080;
    const seed = sampleAnnulus(minR, maxR);
    if (!canPlaceCircle(seed.x, seed.y, 44, solidLandmarks, 155, 28)) continue;

    const clusterSize = bushesAdded + 2 <= 28 && rng() < 0.52 ? 2 : 1;
    for (let k = 0; k < clusterSize && bushesAdded < 28; k++) {
      let bx = seed.x;
      let by = seed.y;
      if (k > 0) {
        const offsetA = rng() * Math.PI * 2;
        const offsetD = 104 + rng() * 34;
        bx = seed.x + Math.cos(offsetA) * offsetD;
        by = seed.y + Math.sin(offsetA) * offsetD;
        if (!canPlaceCircle(bx, by, 44, solidLandmarks, 155, 16)) continue;
      }
      solidLandmarks.push({ x: bx, y: by, r: 44 });
      const d = Math.hypot(bx, by);
      const hasAmbush = bushesAdded % 4 === 1;
      bushes.push({
        id: id++,
        x: Math.round(bx),
        y: Math.round(by),
        radius: 42 + Math.round(rng() * 6),
        healCooldown: 0,
        forageCooldown: 0,
        stingCooldown: 0,
        ambush: hasAmbush ? createAmbush(distanceTier(d)) : undefined,
      });
      bushesAdded += 1;
    }
  }

  // 4. Irregular Thorn & Rock Terrain Hazards (44 patches scattered organically in natural bands)
  const hazardPlaced: PlacedCircle[] = [];
  let hazardsAdded = 0;
  for (let tries = 0; tries < 700 && hazardsAdded < 44; tries++) {
    const minR = hazardsAdded < 8 ? 165 : 290;
    const maxR = hazardsAdded < 8 ? 420 : 1150;
    const { x, y } = sampleAnnulus(minR, maxR);
    const kind = hazardsAdded % 2 === 0 ? 'thorn' : 'rock';
    const r = kind === 'thorn' ? 36 + Math.round(rng() * 7) : 33 + Math.round(rng() * 6);
    if (!canPlaceCircle(x, y, r, solidLandmarks, 150, 12)) continue;
    if (!canPlaceCircle(x, y, r, hazardPlaced, 150, 22)) continue;
    hazardPlaced.push({ x, y, r });
    hazards.push({
      id: id++,
      kind,
      x: Math.round(x),
      y: Math.round(y),
      radius: r,
    });
    hazardsAdded += 1;
  }

  // 5. Irregular Tiered Forage Food Nodes (34 scattered in clearings + 8 bonus near extreme biomes)
  const fruitPlaced: PlacedCircle[] = [];
  let fruitIdx = 0;
  for (let tries = 0; tries < 560 && fruitIdx < 34; tries++) {
    const minR = fruitIdx < 10 ? 155 : 320;
    const maxR = fruitIdx < 10 ? 440 : 1080;
    const { x, y } = sampleAnnulus(minR, maxR);
    if (!canPlaceCircle(x, y, 22, fruitPlaced, 145, 52)) continue;
    // Keep fruits clear of rock caves & tree trunks so they're easy to see and grab
    if (!canPlaceCircle(x, y, 16, solidLandmarks, 145, 6)) continue;
    fruitPlaced.push({ x, y, r: 22 });
    fruits.push({
      id: id++,
      kind: FRUIT_KINDS[fruitIdx % FRUIT_KINDS.length],
      x: Math.round(x),
      y: Math.round(y),
      consumed: false,
      respawnTimer: 0,
    });
    fruitIdx += 1;
  }

  // Add bonus high-tier forage nodes around the edges of Icefield & Volcano
  for (let i = 0; i < 4; i++) {
    const a0 = rng() * Math.PI * 2;
    const d0 = biomes[0].radius * (0.58 + rng() * 0.24);
    fruits.push({
      id: id++,
      kind: i % 2 === 0 ? 'fruit' : 'nut',
      x: Math.round(biomes[0].x + Math.cos(a0) * d0),
      y: Math.round(biomes[0].y + Math.sin(a0) * d0),
      consumed: false,
      respawnTimer: 0,
    });
    const a1 = rng() * Math.PI * 2;
    const d1 = biomes[1].radius * (0.58 + rng() * 0.24);
    fruits.push({
      id: id++,
      kind: i % 2 === 0 ? 'fruit' : 'nut',
      x: Math.round(biomes[1].x + Math.cos(a1) * d1),
      y: Math.round(biomes[1].y + Math.sin(a1) * d1),
      consumed: false,
      respawnTimer: 0,
    });
  }

  return { bushes, greatTrees, caves, fruits, hazards, biomes };
}

/**
 * Returns the biome at world coordinates (x, y).
 */
export function getBiomeAt(x: number, y: number, biomes: MapBiomeZone[]): BiomeKind {
  for (const b of biomes) {
    if (Math.hypot(x - b.x, y - b.y) <= b.radius) {
      return b.kind;
    }
  }
  return 'forest';
}

/**
 * Computes a screen-edge directional arrow pointing from screen center toward an off-screen world target.
 */
export function computeEdgeArrow(
  targetWorldX: number,
  targetWorldY: number,
  camCenterX: number,
  camCenterY: number,
  viewW: number,
  viewH: number,
  zoom: number,
  padding = 34,
): EdgeArrowIndicator {
  const sx = (targetWorldX - camCenterX) * zoom + viewW * 0.5;
  const sy = (targetWorldY - camCenterY) * zoom + viewH * 0.5;

  const onScreen =
    sx >= padding && sx <= viewW - padding && sy >= padding && sy <= viewH - padding;
  if (onScreen) {
    return { visible: false, screenX: sx, screenY: sy, angle: 0 };
  }

  const dx = sx - viewW * 0.5;
  const dy = sy - viewH * 0.5;
  const angle = Math.atan2(dy, dx);
  const halfW = viewW * 0.5 - padding;
  const halfH = viewH * 0.5 - padding;

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tx = Math.abs(cos) > 0.0001 ? halfW / Math.abs(cos) : Infinity;
  const ty = Math.abs(sin) > 0.0001 ? halfH / Math.abs(sin) : Infinity;
  const t = Math.min(tx, ty);

  return {
    visible: true,
    screenX: viewW * 0.5 + cos * t,
    screenY: viewH * 0.5 + sin * t,
    angle,
  };
}
