import {
  canSenseTerrainHazard,
  canSpotBearTrap,
  canTriggerTreeFlight,
  computeHazardMitigation,
  getRequiredForestPointsForFood,
} from '../evolution';
import type {
  BearTrap,
  ForestHunter,
  MapBiomeZone,
  MapBush,
  MapCave,
  MapFruit,
  MapGreatTree,
  MapHazard,
  MapOwl,
  MeatCarcass,
  PathChest,
  XpGem,
} from '../types';
import { drawFittedSprite, getLoadedSprite } from './SpriteBank';
import { CHIBI_INK, SHADOW_COLOR } from './types';
import type { ForestRenderState } from './types';

const TILE_SIZE = 256;

/**
 * Renders the cozy Q-style 32-bit forest floor (offscreen tiled cache),
 * extreme biome zones (Icefield / Volcano), thorn/rock hazards,
 * bushes, fruits, gems, chests, tree trunks, anti-occlusion canopies, and HD perched owl.
 */
export class EnvironmentRenderer {
  private groundTile: HTMLCanvasElement | null = null;

  private ensureGroundTile(): HTMLCanvasElement | null {
    if (this.groundTile) return this.groundTile;
    if (typeof document === 'undefined') return null;
    const tile = document.createElement('canvas');
    tile.width = TILE_SIZE;
    tile.height = TILE_SIZE;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    // Warm, cozy 32-bit RPG emerald meadow base
    tctx.fillStyle = '#4e8a4c';
    tctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

    // Soft lighter sunlit grass patches (seamless-friendly interior placements)
    tctx.fillStyle = '#5a9a54';
    const patches = [
      { x: 64, y: 56, rx: 44, ry: 29 },
      { x: 192, y: 176, rx: 48, ry: 31 },
      { x: 184, y: 58, rx: 30, ry: 21 },
      { x: 68, y: 196, rx: 34, ry: 23 },
    ];
    for (const p of patches) {
      tctx.beginPath();
      tctx.ellipse(p.x, p.y, p.rx, p.ry, 0.2, 0, Math.PI * 2);
      tctx.fill();
    }

    // Subtle shaded moss hollows for depth
    tctx.fillStyle = 'rgba(42, 92, 46, 0.28)';
    const hollows = [
      { x: 24, y: 120, rx: 22, ry: 14 },
      { x: 142, y: 228, rx: 26, ry: 15 },
      { x: 226, y: 112, rx: 20, ry: 13 },
    ];
    for (const h of hollows) {
      tctx.beginPath();
      tctx.ellipse(h.x, h.y, h.rx, h.ry, -0.15, 0, Math.PI * 2);
      tctx.fill();
    }

    // Warm sunlit woodland dirt clearing flecks
    tctx.fillStyle = 'rgba(170, 154, 94, 0.24)';
    tctx.beginPath();
    tctx.ellipse(134, 122, 34, 21, -0.18, 0, Math.PI * 2);
    tctx.fill();
    tctx.fillStyle = 'rgba(148, 130, 74, 0.18)';
    tctx.beginPath();
    tctx.ellipse(140, 126, 16, 10, 0.2, 0, Math.PI * 2);
    tctx.fill();

    // Crisp pixel-inspired moss & clover flecks
    const clovers = [
      [28, 86],
      [96, 26],
      [158, 72],
      [234, 34],
      [118, 182],
      [212, 232],
      [34, 182],
    ];
    for (const [cx, cy] of clovers) {
      tctx.fillStyle = '#6db35b';
      tctx.fillRect(cx - 2, cy - 2, 3, 3);
      tctx.fillRect(cx + 2, cy - 1, 3, 3);
      tctx.fillStyle = '#3c713c';
      tctx.fillRect(cx, cy + 2, 3, 2);
    }

    // Rounded woodland pebbles with subtle top highlight
    const pebbles = [
      { x: 42, y: 132, r: 5 },
      { x: 152, y: 112, r: 4 },
      { x: 220, y: 94, r: 4.5 },
    ];
    for (const peb of pebbles) {
      tctx.fillStyle = '#7b8c7c';
      tctx.strokeStyle = 'rgba(30, 43, 31, 0.38)';
      tctx.lineWidth = 1.2;
      tctx.beginPath();
      tctx.ellipse(peb.x, peb.y, peb.r * 1.25, peb.r * 0.85, 0.2, 0, Math.PI * 2);
      tctx.fill();
      tctx.stroke();
      tctx.fillStyle = 'rgba(218, 232, 218, 0.35)';
      tctx.beginPath();
      tctx.ellipse(peb.x - 1, peb.y - 1.2, peb.r * 0.5, peb.r * 0.3, 0, 0, Math.PI * 2);
      tctx.fill();
    }

    // Cozy 3-blade grass tufts
    tctx.strokeStyle = '#3b6f3b';
    tctx.lineWidth = 1.9;
    tctx.lineCap = 'round';
    const tufts = [
      [34, 44],
      [112, 38],
      [216, 46],
      [88, 152],
      [176, 148],
      [230, 218],
      [48, 224],
    ];
    for (const [gx, gy] of tufts) {
      tctx.beginPath();
      tctx.moveTo(gx, gy);
      tctx.lineTo(gx - 4.5, gy - 7.5);
      tctx.moveTo(gx, gy);
      tctx.lineTo(gx + 0.5, gy - 8.5);
      tctx.moveTo(gx, gy);
      tctx.lineTo(gx + 4.5, gy - 6.5);
      tctx.stroke();
    }

    // Tiny cute 4-petal wildflowers (sparse, warm)
    const flowers = [
      { x: 76, y: 74, c: '#fef9c3' },
      { x: 202, y: 192, c: '#fff7ed' },
      { x: 148, y: 162, c: '#fbcfe8' },
    ];
    for (const fl of flowers) {
      tctx.fillStyle = fl.c;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        tctx.beginPath();
        tctx.arc(fl.x + Math.cos(a) * 2.8, fl.y + Math.sin(a) * 2.8, 2.0, 0, Math.PI * 2);
        tctx.fill();
      }
      tctx.fillStyle = '#facc15';
      tctx.beginPath();
      tctx.arc(fl.x, fl.y, 1.7, 0, Math.PI * 2);
      tctx.fill();
    }

    // Crisp 32-bit pixel grass & soil texture flecks for unified HD-pixel grain
    for (let i = 0; i < 64; i++) {
      const gx = ((i * 53 + 17) % (TILE_SIZE - 8)) + 4;
      const gy = ((i * 97 + 29) % (TILE_SIZE - 8)) + 4;
      tctx.fillStyle =
        i % 3 === 0
          ? 'rgba(134, 210, 102, 0.34)'
          : i % 3 === 1
            ? 'rgba(38, 86, 44, 0.32)'
            : 'rgba(182, 168, 104, 0.22)';
      tctx.fillRect(gx, gy, i % 4 === 0 ? 4 : 3, 2);
      if (i % 5 === 0) {
        tctx.fillRect(gx + 2, gy - 2, 2, 2);
      }
    }

    this.groundTile = tile;
    return tile;
  }

  renderGround(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    survivalTime: number,
  ): void {
    const tile = this.ensureGroundTile();
    if (tile) {
      const startX = Math.floor(camX / TILE_SIZE) * TILE_SIZE;
      const endX = camX + viewW + TILE_SIZE;
      const startY = Math.floor(camY / TILE_SIZE) * TILE_SIZE;
      const endY = camY + viewH + TILE_SIZE;
      for (let x = startX; x < endX; x += TILE_SIZE) {
        for (let y = startY; y < endY; y += TILE_SIZE) {
          ctx.drawImage(tile, x, y);
        }
      }
    } else {
      ctx.fillStyle = '#4e8a4c';
      ctx.fillRect(camX, camY, viewW, viewH);
    }

    // Subtle soft dappled sunlight pools that drift very gently
    ctx.save();
    const cell = 320;
    const sx = Math.floor(camX / cell) - 1;
    const ex = Math.ceil((camX + viewW) / cell) + 1;
    const sy = Math.floor(camY / cell) - 1;
    const ey = Math.ceil((camY + viewH) / cell) + 1;
    const drift = Math.sin(survivalTime * 0.45) * 10;
    ctx.fillStyle = 'rgba(254, 249, 195, 0.09)';
    for (let gx = sx; gx <= ex; gx++) {
      for (let gy = sy; gy <= ey; gy++) {
        const h = Math.abs(Math.sin(gx * 91.7 + gy * 213.3) * 43758.5453) % 1;
        if (h > 0.55) continue;
        const wx = gx * cell + h * 180 + drift;
        const wy = gy * cell + ((h * 13) % 1) * 180;
        ctx.beginPath();
        ctx.ellipse(wx, wy, 68 + h * 34, 46 + h * 22, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * Renders distant Icefield (NW) and Volcano (SE) extreme biome grounds.
   */
  renderBiomes(
    ctx: CanvasRenderingContext2D,
    biomes: MapBiomeZone[],
    survivalTime: number,
  ): void {
    const pulse = 0.5 + Math.sin(survivalTime * 3.2) * 0.5;
    for (const b of biomes) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const isIce = b.kind === 'icefield';

      const grad = ctx.createRadialGradient(0, 0, b.radius * 0.15, 0, 0, b.radius);
      if (isIce) {
        grad.addColorStop(0, 'rgba(224, 242, 254, 0.96)');
        grad.addColorStop(0.72, 'rgba(125, 211, 252, 0.88)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        grad.addColorStop(0, 'rgba(124, 45, 18, 0.96)');
        grad.addColorStop(0.65, 'rgba(67, 20, 7, 0.9)');
        grad.addColorStop(1, 'rgba(154, 52, 18, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fill();

      // Organic pixel snowdrift / volcanic ember clusters along biome transition rim
      for (let i = 0; i < 22; i++) {
        const a = (i * Math.PI * 2) / 22 + (isIce ? 0.12 : 0.27);
        const distR = b.radius * (0.78 + ((i * 7) % 5) * 0.04);
        const rx = Math.cos(a) * distR;
        const ry = Math.sin(a) * distR;
        const sz = 6 + (i % 3) * 4;
        ctx.fillStyle = isIce
          ? 'rgba(224, 242, 254, 0.42)'
          : i % 2 === 0
            ? 'rgba(251, 146, 60, 0.28)'
            : 'rgba(67, 20, 7, 0.42)';
        ctx.fillRect(rx - sz * 0.5, ry - sz * 0.35, sz, sz * 0.65);
        ctx.fillRect(rx - sz * 0.25, ry - sz * 0.6, sz * 0.55, sz * 0.35);
      }

      // Center sanctuary / gene shrine ring
      ctx.strokeStyle = b.geneCollected
        ? 'rgba(148, 163, 184, 0.38)'
        : isIce
          ? `rgba(125, 211, 252, ${0.4 + pulse * 0.28})`
          : `rgba(251, 146, 60, ${0.4 + pulse * 0.28})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, 96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Glowing Biome Gene Crystal (Agility flight/dash snatch objective!)
      if (!b.geneCollected) {
        const cx = b.crystalX - b.x;
        const cy = b.crystalY - b.y + Math.sin(survivalTime * 4) * 3.5;
        ctx.save();
        ctx.translate(cx, cy);
        const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
        halo.addColorStop(0, isIce ? 'rgba(186, 230, 253, 0.85)' : 'rgba(254, 240, 138, 0.85)');
        halo.addColorStop(0.55, isIce ? 'rgba(56, 189, 248, 0.35)' : 'rgba(251, 146, 60, 0.35)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isIce ? '#e0f2fe' : '#fef08a';
        ctx.strokeStyle = isIce ? '#0284c7' : '#ea580c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 18);
        ctx.lineTo(-12, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 7);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Biome terrain accents (ice crystals / magma cracks)
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8 + 0.3;
        const r = b.radius * 0.52;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (isIce) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(px, py - 14);
          ctx.lineTo(px + 9, py);
          ctx.lineTo(px, py + 12);
          ctx.lineTo(px - 9, py);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.5 + pulse * 0.35})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px - 16, py - 6);
          ctx.lineTo(px, py + 4);
          ctx.lineTo(px + 18, py - 8);
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  /**
   * Renders thorn patches and jagged rocks (mitigated/negated by Defense pathPoints).
   */
  renderHazards(
    ctx: CanvasRenderingContext2D,
    hazards: MapHazard[],
    defensePts: number,
  ): void {
    const mit = computeHazardMitigation(defensePts);
    for (const h of hazards) {
      ctx.save();
      ctx.translate(h.x, h.y);
      if (mit.immune) ctx.globalAlpha = 0.55;

      if (h.kind === 'thorn') {
        ctx.fillStyle = '#3f2e26';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 2, h.radius, h.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Spiky purple-crimson brambles
        ctx.strokeStyle = mit.immune ? '#94a3b8' : '#be123c';
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 7; i++) {
          const a = (i * Math.PI * 2) / 7;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 5);
          ctx.lineTo(Math.cos(a) * (h.radius - 3), Math.sin(a) * (h.radius * 0.68 - 2));
          ctx.stroke();
        }
      } else {
        // Jagged rock cluster
        ctx.fillStyle = SHADOW_COLOR;
        ctx.beginPath();
        ctx.ellipse(2, 8, h.radius * 0.95, h.radius * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-h.radius * 0.85, 6);
        ctx.lineTo(-h.radius * 0.4, -h.radius * 0.68);
        ctx.lineTo(h.radius * 0.12, -h.radius * 0.45);
        ctx.lineTo(h.radius * 0.5, -h.radius * 0.72);
        ctx.lineTo(h.radius * 0.85, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /**
   * Irregular Mossy Rock Caves (Defense path sanctuary & extreme-weather / lightning shelter).
   * Defense >= 10 shows a warm refuge glow & 3s circular dwelling progress ring;
   * Defense < 10 shows faint wild-beast warning glints inside the dark archway.
   */
  renderCaves(ctx: CanvasRenderingContext2D, caves: MapCave[], state: ForestRenderState): void {
    const defPts = state.stats.pathPoints.defense;
    const isSafe = defPts >= 10;
    const pulse = 0.5 + Math.sin(state.survivalTime * 4.5) * 0.5;

    for (const c of caves) {
      const playerInside =
        state.flightTimer <= 0 && Math.hypot(state.playerX - c.x, state.playerY - c.y) <= c.radius;

      ctx.save();
      ctx.translate(c.x, c.y);

      // Ground contact shadow
      ctx.fillStyle = 'rgba(15, 25, 18, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 12, c.radius * 1.08, c.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      const caveSprite = getLoadedSprite('prop-cave');
      if (caveSprite) {
        drawFittedSprite(ctx, caveSprite, c.radius * 2.15, false);
      } else {
        // Chunky Q-style mossy stone mound fallback
        ctx.fillStyle = '#576066';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-c.radius * 0.98, 12);
        ctx.quadraticCurveTo(-c.radius * 0.95, -c.radius * 0.88, -c.radius * 0.15, -c.radius * 0.92);
        ctx.quadraticCurveTo(c.radius * 0.85, -c.radius * 0.9, c.radius * 0.98, 12);
        ctx.quadraticCurveTo(0, 18, -c.radius * 0.98, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#737f86';
        ctx.beginPath();
        ctx.ellipse(-c.radius * 0.25, -c.radius * 0.44, c.radius * 0.42, c.radius * 0.2, -0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#4d8b3e';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(-c.radius * 0.32, -c.radius * 0.68, c.radius * 0.32, c.radius * 0.16, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(c.radius * 0.24, -c.radius * 0.64, c.radius * 0.26, c.radius * 0.14, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#181c20';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 9, c.radius * 0.56, Math.PI, Math.PI * 2);
        ctx.lineTo(c.radius * 0.56, 13);
        ctx.quadraticCurveTo(0, 17, -c.radius * 0.56, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      if (isSafe && c.dwellCooldown <= 0) {
        // Warm inviting sanctuary hearth glow for Defense >= 10
        ctx.fillStyle = `rgba(251, 191, 36, ${0.14 + pulse * 0.14})`;
        ctx.beginPath();
        ctx.arc(0, 4, c.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (!isSafe && c.hazardCooldown <= 0) {
        // Faint glowing beast eyes warning inside dark cave when Defense < 10
        ctx.fillStyle = `rgba(248, 113, 113, ${0.45 + pulse * 0.45})`;
        ctx.beginPath();
        ctx.arc(-6, -2, 2.2, 0, Math.PI * 2);
        ctx.arc(6, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();

        if (canSenseTerrainHazard(state.stats.perception, defPts)) {
          ctx.strokeStyle = `rgba(248, 113, 113, ${0.42 + pulse * 0.35})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, c.radius + 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#fca5a5';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('👃🐾 穴獸', 0, -c.radius - 4);
        }
      }

      // Active shelter ring & 3-second Cave Dwelling progress arc
      if (playerInside) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, c.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (state.caveDwellProgress > 0.02) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(
            0,
            0,
            c.radius + 8,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * Math.min(1, state.caveDwellProgress),
          );
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🪨 穴居中…', 0, -c.radius - 6);
        }
      } else if (c.dwellCooldown > 0) {
        ctx.fillStyle = 'rgba(203, 213, 225, 0.75)';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🪨 ${Math.ceil(c.dwellCooldown)}s`, 0, -c.radius - 4);
      }

      ctx.restore();
    }
  }

  /**
   * Low cushioned bushes drawn under entities so players remain 100% readable when hiding.
   */
  renderBushes(
    ctx: CanvasRenderingContext2D,
    bushes: MapBush[],
    playerX: number,
    playerY: number,
    flightTimer: number,
    survivalTime: number,
    maxAmbushDetectTier = 0,
    bushForageProgress = 0,
    forestPts = 0,
  ): void {
    const pulse = 0.5 + Math.sin(survivalTime * 7) * 0.5;
    for (const b of bushes) {
      const playerInside =
        flightTimer <= 0 && Math.hypot(playerX - b.x, playerY - b.y) <= b.radius;
      const rustle = playerInside ? Math.sin(survivalTime * 12) * 1.4 : 0;

      ctx.save();
      ctx.translate(b.x + rustle, b.y);

      // Soft ground shadow
      ctx.fillStyle = SHADOW_COLOR;
      ctx.beginPath();
      ctx.ellipse(0, 7, b.radius * 1.04, b.radius * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();

      const bushSprite = getLoadedSprite('prop-bush');
      if (bushSprite) {
        drawFittedSprite(ctx, bushSprite, b.radius * 2.08, false);
      } else {
        // Base bush silhouette fallback
        ctx.fillStyle = '#2d6a3e';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 2.2;
        this.tracePuffyCircle(ctx, b.radius * 0.92, 6, 0.2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = playerInside ? '#4ba154' : '#3d8b47';
        this.tracePuffyCircle(ctx, b.radius * 0.66, 5, 0.7);
        ctx.fill();

        ctx.fillStyle = 'rgba(190, 242, 100, 0.35)';
        ctx.beginPath();
        ctx.ellipse(-b.radius * 0.24, -b.radius * 0.26, b.radius * 0.28, b.radius * 0.16, -0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = b.forageCooldown > 0 ? '#94a3b8' : '#fb7185';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 1.2;
        const berries = [
          { x: -b.radius * 0.34, y: b.radius * 0.16, r: 3.0 },
          { x: b.radius * 0.28, y: -b.radius * 0.14, r: 2.8 },
          { x: b.radius * 0.12, y: b.radius * 0.3, r: 2.6 },
        ];
        for (const br of berries) {
          ctx.beginPath();
          ctx.arc(br.x, br.y, br.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Perception smell detection indicator if an untriggered ambush animal is inside
      if (b.ambush && !b.ambush.triggered && maxAmbushDetectTier >= b.ambush.tier) {
        ctx.strokeStyle = `rgba(251, 113, 133, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius + 4 + pulse * 4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#fb7185';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`👃! Lv.${b.ambush.tier}`, 0, -b.radius - 6);
      } else if (maxAmbushDetectTier >= 1 && forestPts < 10 && b.stingCooldown <= 0) {
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.38 + pulse * 0.3})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, b.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👃🐝 蜂群', 0, -b.radius - 5);
      }

      // Subtle ambush stealth ring & 3-second Forest Foraging progress ring when player is inside
      if (playerInside) {
        ctx.strokeStyle = 'rgba(190, 242, 100, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, b.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (forestPts >= 10 && bushForageProgress > 0.02) {
          ctx.strokeStyle = '#bef264';
          ctx.lineWidth = 3.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(
            0,
            0,
            b.radius + 8,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * Math.min(1, bushForageProgress),
          );
          ctx.stroke();
          ctx.fillStyle = '#ecfccb';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🌿 採集中…', 0, -b.radius - 6);
        }
      }

      ctx.restore();
    }
  }

  isTreeOccluding(tree: MapGreatTree, state: ForestRenderState): boolean {
    const canopyY = tree.y - 30;
    const canopyR = tree.radius * 1.1;
    if (state.flightTimer <= 0) {
      if (
        Math.hypot(state.playerX - tree.x, state.playerY - canopyY) < canopyR + 22 ||
        Math.hypot(state.playerX - tree.x, state.playerY - tree.y) < tree.radius + 14
      ) {
        return true;
      }
    }
    for (const e of state.enemies) {
      if (
        (e.kind === 'boss' || e.kind === 'elite-venom') &&
        Math.hypot(e.x - tree.x, e.y - canopyY) < canopyR + e.radius * 0.7
      ) {
        return true;
      }
    }
    return false;
  }

  renderTreeTrunk(ctx: CanvasRenderingContext2D, tree: MapGreatTree, state: ForestRenderState): void {
    const occluded = this.isTreeOccluding(tree, state);
    ctx.save();
    ctx.translate(tree.x, tree.y);

    // Wide canopy shadow cast onto ground
    ctx.fillStyle = 'rgba(18, 36, 20, 0.26)';
    ctx.beginPath();
    ctx.ellipse(4, 15, tree.radius * 1.2, tree.radius * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();

    if (occluded) ctx.globalAlpha = 0.42;

    // Taller, clearly visible chunky cartoon trunk with flared roots
    ctx.fillStyle = '#7c4a26';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-13, -26);
    ctx.lineTo(13, -26);
    ctx.quadraticCurveTo(16, 4, 23, 15);
    ctx.quadraticCurveTo(9, 18, 0, 13);
    ctx.quadraticCurveTo(-9, 18, -23, 15);
    ctx.quadraticCurveTo(-16, 4, -13, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm left bark highlight stripe
    ctx.fillStyle = '#a16233';
    ctx.beginPath();
    ctx.roundRect(-8, -22, 5, 28, 2.5);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Layer 4: Tree canopies drawn ABOVE ground entities, with automatic
   * transparency when the ground player or any boss/elite walks beneath!
   */
  renderTreeCanopies(
    ctx: CanvasRenderingContext2D,
    state: ForestRenderState,
    maxAmbushDetectTier = 0,
  ): void {
    const canFly = canTriggerTreeFlight(state.stats);
    const pulse = 0.5 + Math.sin(state.survivalTime * 5.5) * 0.3;

    for (const tree of state.greatTrees) {
      const canopyY = tree.y - 30;
      const canopyR = tree.radius * 1.1;
      const occluded = this.isTreeOccluding(tree, state);
      const onXpCd = tree.xpCooldown > 0;

      ctx.save();
      ctx.translate(tree.x, canopyY);
      if (occluded) ctx.globalAlpha = 0.34;

      // Take-off indicator ring when Agility >= 15 (brighter when XP reward is ready!)
      if (canFly && state.flightTimer <= 0) {
        ctx.strokeStyle = onXpCd
          ? 'rgba(125, 211, 252, 0.38)'
          : `rgba(190, 242, 100, ${0.42 + pulse * 0.45})`;
        ctx.lineWidth = onXpCd ? 1.8 : 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, canopyR + 5 + (onXpCd ? 0 : pulse * 3), 0, Math.PI * 2);
        ctx.stroke();
      } else if (
        canSenseTerrainHazard(state.stats.perception, state.stats.pathPoints.agility) &&
        tree.falconCooldown <= 0
      ) {
        ctx.strokeStyle = `rgba(251, 146, 60, ${0.4 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, canopyR + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fdba74';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👃🦅 獵鷹', 0, -canopyR - 6);
      }

      const canopySprite = getLoadedSprite('prop-tree-canopy');
      if (canopySprite) {
        drawFittedSprite(ctx, canopySprite, canopyR * 2.25, false);
      } else {
        // Outer deep pine-green canopy puff fallback
        ctx.fillStyle = onXpCd ? '#2d5a3b' : '#1e5732';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 2.6;
        this.tracePuffyCircle(ctx, canopyR, 7, 0.3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = onXpCd ? '#3e784f' : '#2f7f42';
        ctx.beginPath();
        ctx.arc(-2, -4, canopyR * 0.76, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = onXpCd ? '#61996c' : '#5bb353';
        ctx.beginPath();
        ctx.ellipse(-canopyR * 0.26, -canopyR * 0.3, canopyR * 0.34, canopyR * 0.24, -0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle 30s XP cooldown timer badge on canopy
      if (onXpCd && canFly) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🪽 ${Math.ceil(tree.xpCooldown)}s`, 0, canopyR + 12);
      }

      // Perception smell detection for hidden canopy ambush creature
      if (tree.ambush && !tree.ambush.triggered && maxAmbushDetectTier >= tree.ambush.tier) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = `rgba(251, 113, 133, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, canopyR + 6 + pulse * 4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#fb7185';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`👃! Lv.${tree.ambush.tier}`, 0, -canopyR - 8);
      }

      ctx.restore();
    }
  }

  renderFruit(
    ctx: CanvasRenderingContext2D,
    f: MapFruit,
    isFlying: boolean,
    survivalTime: number,
    forestPts = 0,
  ): void {
    if (f.consumed) return;
    const reqForest = getRequiredForestPointsForFood(f.kind);
    const unlocked = forestPts >= reqForest;
    const bob = Math.sin(survivalTime * 3.5 + f.id) * 1.4;
    const pulse = 0.55 + Math.sin(survivalTime * 6) * 0.35;

    ctx.save();
    ctx.translate(f.x, f.y);
    if (!unlocked) ctx.globalAlpha = 0.42;

    // Contact shadow
    ctx.fillStyle = SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(0, 9, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flight highlight beacon (only for unlocked forage nodes)
    if (isFlying && unlocked) {
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, bob, 20 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(0, bob);
    const foodSpriteKey =
      f.kind === 'berry'
        ? 'prop-berry'
        : f.kind === 'mushroom'
          ? 'prop-mushroom'
          : f.kind === 'nut'
            ? 'prop-nut'
            : null;
    const foodSprite = foodSpriteKey ? getLoadedSprite(foodSpriteKey) : null;
    if (foodSprite) {
      drawFittedSprite(ctx, foodSprite, 28, false);
    } else {
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2;

      if (f.kind === 'berry') {
        const pts = [
          { x: -4.5, y: 2, r: 5.2 },
          { x: 4.5, y: 2, r: 5.2 },
          { x: 0, y: -3.5, r: 5.5 },
        ];
        ctx.fillStyle = '#e11d48';
        for (const p of pts) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#84cc16';
        ctx.beginPath();
        ctx.ellipse(3, -9.5, 4.5, 2.4, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (f.kind === 'mushroom') {
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.roundRect(-4.5, -1, 9, 10, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.ellipse(0, -3, 11.5, 7.5, 0, Math.PI, Math.PI * 2);
        ctx.quadraticCurveTo(11.5, 2, 0, 1);
        ctx.quadraticCurveTo(-11.5, 2, -11.5, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f3e8ff';
        ctx.beginPath();
        ctx.arc(-4.5, -5, 2.2, 0, Math.PI * 2);
        ctx.arc(3.5, -6, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'fruit') {
        // Glossy golden forest fruit (Forest 20+)
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(-3.5, -3.5, 3.2, 2.1, -0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#4ade80';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(3.8, -11, 5.5, 2.8, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.ellipse(0, 2, 8.5, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.ellipse(0, -4.5, 10.5, 5.5, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.ellipse(-3, 2, 2.2, 3.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (!unlocked) {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#d9f99d';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`森${reqForest}`, 0, -14);
    } else if ((f.eatProgress ?? 0) > 0.01) {
      const prog = Math.min(1, f.eatProgress ?? 0);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
    }

    ctx.restore();
  }

  renderCarcass(ctx: CanvasRenderingContext2D, c: MeatCarcass, survivalTime: number): void {
    const bob = Math.sin(survivalTime * 3.2 + c.id) * 1.1;
    const fade = c.life < 3 ? Math.max(0.25, c.life / 3) : 1;

    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.globalAlpha = fade;

    // Contact shadow
    ctx.fillStyle = SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(0, 8, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);

    // Cute pixel-style meat haunch with bone tip
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2;

    // Bone handle protruding right
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.roundRect(5, -2.5, 9, 5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(14, -2.5, 2.4, 0, Math.PI * 2);
    ctx.arc(14, 2.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Meat body (larger & deeper tone for moss-tortoise)
    const isTortoise = c.kind === 'moss-tortoise';
    ctx.fillStyle = isTortoise ? '#b91c1c' : '#dc2626';
    ctx.beginPath();
    ctx.ellipse(-2, 0, isTortoise ? 10.5 : 9, isTortoise ? 8 : 6.8, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Marbled highlight & inner meat ring
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.ellipse(-4.5, -1.8, 3.6, 2.4, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fee2e2';
    ctx.beginPath();
    ctx.arc(-5, -2.2, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Feeding progress ring while devouring prey
    if (c.eatProgress > 0.01) {
      const prog = Math.min(1, c.eatProgress);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
    }

    ctx.restore();
  }

  renderGems(ctx: CanvasRenderingContext2D, gems: XpGem[], survivalTime: number): void {
    for (const g of gems) {
      const shimmer = 1 + Math.sin(survivalTime * 6 + g.id) * 0.08;
      const r = g.value >= 25 ? 8.5 : 6.2;

      ctx.save();
      ctx.translate(g.x, g.y);

      // Tiny contact shadow
      ctx.fillStyle = 'rgba(20, 38, 22, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, r + 2, r * 0.85, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(shimmer, shimmer);
      // Faceted amber diamond gem
      ctx.fillStyle = g.value >= 25 ? '#fb923c' : '#facc15';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.9, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 0.9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crisp inner white shine
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.65);
      ctx.lineTo(r * 0.35, -r * 0.1);
      ctx.lineTo(0, r * 0.15);
      ctx.lineTo(-r * 0.35, -r * 0.1);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  renderPathChest(ctx: CanvasRenderingContext2D, c: PathChest): void {
    const scale = 1 + Math.sin(c.pulse) * 0.07;
    ctx.save();
    ctx.translate(c.x, c.y);

    // Shadow
    ctx.fillStyle = SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(0, 12, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Golden aura ring
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + Math.sin(c.pulse) * 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.scale(scale, scale);

    const chestSprite = getLoadedSprite('prop-chest');
    if (chestSprite) {
      drawFittedSprite(ctx, chestSprite, 42, false);
    } else {
      // Chunky cartoon wooden chest fallback
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-15, -12, 30, 23, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(-14, -11, 28, 9, [5, 5, 1, 1]);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.fillRect(-14, -3, 28, 4);
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-4, -5, 8, 9, 2.5);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  renderOwl(
    ctx: CanvasRenderingContext2D,
    owl: MapOwl,
    isFlying: boolean,
    survivalTime: number,
    playerX: number,
    playerY: number,
  ): void {
    if (!owl.active) return;
    const pulse = 0.55 + Math.sin(survivalTime * 6) * 0.35;
    const bob = Math.sin(owl.bob) * 3.5;
    const drawY = owl.y - 20 + bob;
    const overlapsPlayer = !isFlying && Math.hypot(playerX - owl.x, playerY - drawY) < 34;

    ctx.save();
    ctx.translate(owl.x, drawY);
    if (overlapsPlayer) ctx.globalAlpha = 0.45;

    if (isFlying) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 28 + pulse * 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    const hdOwl = getLoadedSprite('owl');
    if (hdOwl) {
      const wingSquash = Math.sin(survivalTime * 7.5) * 0.045;
      ctx.save();
      ctx.scale(1 + wingSquash, 1 - wingSquash);
      drawFittedSprite(ctx, hdOwl, 46, Math.sin(owl.bob * 0.4) < 0);
      ctx.restore();
      ctx.restore();
      return;
    }

    // Fallback Q-style vector owl body
    ctx.fillStyle = '#c27828';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute ear tufts
    ctx.beginPath();
    ctx.moveTo(-11, -11);
    ctx.lineTo(-14, -19);
    ctx.lineTo(-5, -15);
    ctx.moveTo(11, -11);
    ctx.lineTo(14, -19);
    ctx.lineTo(5, -15);
    ctx.fill();
    ctx.stroke();

    // Cream belly patch
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(0, 5, 9, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Big bright owl eyes
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(side * 5.5, -4, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = CHIBI_INK;
      ctx.beginPath();
      ctx.arc(side * 5.5, -4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tiny golden beak
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-2.5, 0);
    ctx.lineTo(2.5, 0);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /**
   * Renders ground Bear Traps placed by the patrolling Hunter.
   * Semi-camouflaged steel jaws by default; Vision >= 25 or Perception >= 25 highlights
   * them with a pulsing crimson warning ring & caution icon.
   */
  renderBearTraps(
    ctx: CanvasRenderingContext2D,
    traps: BearTrap[],
    vision: number,
    perception: number,
    survivalTime: number,
  ): void {
    const spotted = canSpotBearTrap(vision, perception);
    const pulse = 0.5 + Math.sin(survivalTime * 6) * 0.5;

    for (const trap of traps) {
      if (!trap.armed) continue;
      ctx.save();
      ctx.translate(trap.x, trap.y);

      // Vision / Perception highlight ring
      if (spotted) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, trap.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Ground depression & steel base ring
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 2, trap.radius * 0.95, trap.radius * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      // Open serrated iron jaws
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, trap.radius * 0.82, trap.radius * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Saw teeth along jaws
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 + 0.25;
        const tx = Math.cos(a) * trap.radius * 0.72;
        const ty = Math.sin(a) * trap.radius * 0.48;
        ctx.beginPath();
        ctx.arc(tx, ty, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Center pressure pan
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Half-buried camouflage forest leaves
      ctx.fillStyle = 'rgba(63, 98, 18, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-7, 4, 5.5, 2.6, 0.4, 0, Math.PI * 2);
      ctx.ellipse(8, -3, 5, 2.4, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Subtle metallic glint (even without Vision, observant players can spot the gleam)
      if (Math.sin(survivalTime * 3.2 + trap.id * 1.7) > 0.72) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(4, -4, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      if (spotted) {
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fecaca';
        ctx.fillText('⚠️', 0, -trap.radius - 3);
      }

      ctx.restore();
    }
  }

  /**
   * Renders the Hunter's sniper aim laser line (tracks until final 0.35s lock-in).
   */
  renderHunterAimTelegraph(ctx: CanvasRenderingContext2D, hunter: ForestHunter): void {
    if (!hunter.active || hunter.state !== 'aim') return;
    const progress = Math.max(0, Math.min(1, 1 - hunter.stateTimer / Math.max(0.1, hunter.aimDuration)));
    const locked = hunter.aimLocked;
    const len = 480;

    ctx.save();
    ctx.translate(hunter.x, hunter.y - 4);
    ctx.rotate(hunter.aimAngle);

    // Faint hazard lane corridor
    ctx.fillStyle = locked ? 'rgba(239, 68, 68, 0.28)' : `rgba(239, 68, 68, ${0.08 + progress * 0.1})`;
    ctx.fillRect(16, -6, len, 12);

    // Crisp sniper laser line
    ctx.strokeStyle = locked ? '#fef08a' : '#ef4444';
    ctx.lineWidth = locked ? 3.8 : 2.2;
    if (!locked) ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(16 + len, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }

  /**
   * Renders the untargetable Human Forest Hunter (olive trench coat, ranger hat, hunting rifle).
   */
  renderHunter(ctx: CanvasRenderingContext2D, hunter: ForestHunter, survivalTime: number): void {
    if (!hunter.active) return;
    const bob = hunter.state === 'patrol' ? Math.sin(hunter.walkCycle) * 2.2 : 0;
    const facingLeft = Math.cos(hunter.aimAngle) < 0;

    ctx.save();
    ctx.translate(hunter.x, hunter.y);

    // Ground shadow
    ctx.fillStyle = SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(0, 14, 18, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Faint red caution aura ring on ground (signals pure-negative untargetable hazard)
    ctx.strokeStyle =
      hunter.state === 'aim' ? 'rgba(239, 68, 68, 0.85)' : 'rgba(248, 113, 113, 0.45)';
    ctx.lineWidth = hunter.state === 'aim' ? 2.6 : 1.8;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 8, 24, survivalTime * 1.4, survivalTime * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.translate(0, bob);

    // Dark boots
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.8;
    const step = hunter.state === 'patrol' ? Math.sin(hunter.walkCycle) * 3.5 : 0;
    ctx.beginPath();
    ctx.ellipse(-6, 11 + step * 0.4, 4.5, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(6, 11 - step * 0.4, 4.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Olive-drab hunter coat
    ctx.fillStyle = '#3f4f3c';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-12, -6, 24, 18, 6);
    ctx.fill();
    ctx.stroke();

    // Leather cross-strap
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(9, 10);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fed7aa';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -13, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stern eyes looking toward target
    const lookX = facingLeft ? -2.2 : 2.2;
    ctx.fillStyle = CHIBI_INK;
    ctx.beginPath();
    ctx.arc(-3 + lookX * 0.5, -13, 1.6, 0, Math.PI * 2);
    ctx.arc(3 + lookX * 0.5, -13, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Wide-brim ranger hat + crimson band
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -19, 15.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -20, 8.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, -20);
    ctx.lineTo(8, -20);
    ctx.stroke();

    // Long hunting rifle aligned with aimAngle
    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(hunter.aimAngle);
    // Wooden stock
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.6;
    ctx.fillRect(-10, -2.2, 13, 4.4);
    ctx.strokeRect(-10, -2.2, 13, 4.4);
    // Dark steel barrel
    ctx.fillStyle = '#334155';
    ctx.fillRect(3, -1.6, 20, 3.2);
    ctx.strokeRect(3, -1.6, 20, 3.2);
    // Glowing red scope dot when aiming
    if (hunter.state === 'aim') {
      ctx.fillStyle = hunter.aimLocked ? '#fef08a' : '#ef4444';
      ctx.beginPath();
      ctx.arc(10, -3.4, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Compact overhead state badge (untargetable pure-negative cue)
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = hunter.state === 'aim' ? '#fef08a' : '#fca5a5';
    const tag = hunter.state === 'aim' ? '🎯' : hunter.state === 'reload' ? '🔄' : '🚫';
    ctx.fillText(tag, 0, -31);

    ctx.restore();
  }

  private tracePuffyCircle(
    ctx: CanvasRenderingContext2D,
    radius: number,
    lobes: number,
    phase: number,
  ): void {
    const steps = lobes * 8;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = radius * (0.9 + Math.sin(a * lobes + phase) * 0.1);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}
