import type { MapBush, MapFruit, MapGreatTree } from './types';

export interface ForestWorldObjects {
  bushes: MapBush[];
  greatTrees: MapGreatTree[];
  fruits: MapFruit[];
}

export interface EdgeArrowIndicator {
  visible: boolean;
  screenX: number;
  screenY: number;
  angle: number;
}

/**
 * Generates deterministic-ring organic forest landmarks around the starting clearing
 * so players immediately encounter bushes, fruit trees, and great trees.
 */
export function generateForestWorld(): ForestWorldObjects {
  const bushes: MapBush[] = [];
  const greatTrees: MapGreatTree[] = [];
  const fruits: MapFruit[] = [];
  let id = 1;

  // Inner & outer rings of bushes for tactical ambush play
  const bushRings = [
    { count: 6, radius: 220 },
    { count: 10, radius: 520 },
    { count: 12, radius: 860 },
  ];
  for (const ring of bushRings) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i * Math.PI * 2) / ring.count + (ring.radius % 7) * 0.15;
      bushes.push({
        id: id++,
        x: Math.cos(a) * ring.radius,
        y: Math.sin(a) * ring.radius,
        radius: 44,
      });
    }
  }

  // Great Trees (single-use take-off points for winged flight & Owl perches)
  const treeRings = [
    { count: 5, radius: 340 },
    { count: 8, radius: 700 },
    { count: 10, radius: 1060 },
  ];
  for (const ring of treeRings) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i * Math.PI * 2) / ring.count + 0.42;
      greatTrees.push({
        id: id++,
        x: Math.cos(a) * ring.radius,
        y: Math.sin(a) * ring.radius,
        radius: 38,
        used: false,
      });
    }
  }

  // Fruit nodes near clearings & trees (single-use)
  const fruitRings = [
    { count: 6, radius: 280 },
    { count: 10, radius: 600 },
    { count: 12, radius: 960 },
  ];
  for (const ring of fruitRings) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i * Math.PI * 2) / ring.count + 0.22;
      fruits.push({
        id: id++,
        x: Math.cos(a) * ring.radius,
        y: Math.sin(a) * ring.radius,
        consumed: false,
      });
    }
  }

  return { bushes, greatTrees, fruits };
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
