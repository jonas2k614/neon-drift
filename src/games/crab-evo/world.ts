import type {
  AmbushEncounter,
  BiomeKind,
  FruitKind,
  MapBiomeZone,
  MapBush,
  MapFruit,
  MapGreatTree,
  MapHazard,
} from './types';

export interface ForestWorldObjects {
  bushes: MapBush[];
  greatTrees: MapGreatTree[];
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

/**
 * Generates deterministic-ring organic forest landmarks around the starting clearing,
 * including ambush-enabled bushes/great trees, tiered forageable foods (berry/mushroom/fruit/nut),
 * thorn/rock hazards, and distant Icefield (NW) & Volcano (SE) extreme biome zones.
 */
export function generateForestWorld(): ForestWorldObjects {
  const bushes: MapBush[] = [];
  const greatTrees: MapGreatTree[] = [];
  const fruits: MapFruit[] = [];
  const hazards: MapHazard[] = [];
  let id = 1;

  // Inner & outer rings of bushes for tactical ambush play (and wild animal ambush risks)
  const bushRings: Array<{ count: number; radius: number; tier: 1 | 2 | 3 }> = [
    { count: 6, radius: 220, tier: 1 },
    { count: 10, radius: 520, tier: 2 },
    { count: 12, radius: 860, tier: 3 },
  ];
  for (const ring of bushRings) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i * Math.PI * 2) / ring.count + (ring.radius % 7) * 0.15;
      const hasAmbush = i % 3 === 1;
      bushes.push({
        id: id++,
        x: Math.cos(a) * ring.radius,
        y: Math.sin(a) * ring.radius,
        radius: 44,
        ambush: hasAmbush ? createAmbush(ring.tier) : undefined,
      });
    }
  }

  // Great Trees (single-use take-off points for winged flight, Owl perches, and canopy ambushes)
  const treeRings: Array<{ count: number; radius: number; tier: 1 | 2 | 3 }> = [
    { count: 5, radius: 340, tier: 1 },
    { count: 8, radius: 700, tier: 2 },
    { count: 10, radius: 1060, tier: 3 },
  ];
  for (const ring of treeRings) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i * Math.PI * 2) / ring.count + 0.42;
      const hasAmbush = i % 3 === 2;
      greatTrees.push({
        id: id++,
        x: Math.cos(a) * ring.radius,
        y: Math.sin(a) * ring.radius,
        radius: 38,
        used: false,
        ambush: hasAmbush ? createAmbush(ring.tier) : undefined,
      });
    }
  }

  // Tiered Forage Food nodes: Berries (Forest 0+), Mushrooms (Forest 10+), Fruits (Forest 20+), Nuts (Forest 30+)
  const fruitRings = [
    { count: 10, radius: 260 },
    { count: 12, radius: 580 },
    { count: 12, radius: 940 },
  ];
  let fruitIdx = 0;
  for (const ring of fruitRings) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i * Math.PI * 2) / ring.count + 0.22;
      fruits.push({
        id: id++,
        kind: FRUIT_KINDS[fruitIdx % FRUIT_KINDS.length],
        x: Math.cos(a) * ring.radius,
        y: Math.sin(a) * ring.radius,
        consumed: false,
        respawnTimer: 0,
      });
      fruitIdx += 1;
    }
  }

  // Thorn & Rock terrain hazards (mitigated / negated by Defense composite pathPoints)
  const hazardRings = [
    { count: 6, radius: 175 },
    { count: 10, radius: 365 },
    { count: 14, radius: 700 },
    { count: 16, radius: 1060 },
  ];
  let hazardIdx = 0;
  for (const ring of hazardRings) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i * Math.PI * 2) / ring.count + (ring.radius % 9) * 0.14 + 0.45;
      hazards.push({
        id: id++,
        kind: hazardIdx % 2 === 0 ? 'thorn' : 'rock',
        x: Math.cos(a) * ring.radius,
        y: Math.sin(a) * ring.radius,
        radius: hazardIdx % 2 === 0 ? 39 : 35,
      });
      hazardIdx += 1;
    }
  }

  // Two Extreme Biomes: Icefield (NW, perpetual extreme-cold) & Volcano (SE, perpetual extreme-heat)
  const biomes: MapBiomeZone[] = [
    {
      id: 'biome-icefield',
      kind: 'icefield',
      x: -1320,
      y: -880,
      radius: 480,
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
      guardianSpawned: false,
      geneCollected: false,
      respawnTimer: 0,
    },
  ];

  // Add bonus high-tier forage nodes around the edges of Icefield & Volcano
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI * 2) / 4 + 0.3;
    fruits.push({
      id: id++,
      kind: i % 2 === 0 ? 'fruit' : 'nut',
      x: biomes[0].x + Math.cos(a) * (biomes[0].radius * 0.72),
      y: biomes[0].y + Math.sin(a) * (biomes[0].radius * 0.72),
      consumed: false,
      respawnTimer: 0,
    });
    fruits.push({
      id: id++,
      kind: i % 2 === 0 ? 'fruit' : 'nut',
      x: biomes[1].x + Math.cos(a) * (biomes[1].radius * 0.72),
      y: biomes[1].y + Math.sin(a) * (biomes[1].radius * 0.72),
      consumed: false,
      respawnTimer: 0,
    });
  }

  return { bushes, greatTrees, fruits, hazards, biomes };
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
