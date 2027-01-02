import {
  computePerceptionRange,
  getDominantBehaviorAffinity,
  getRequiredForestPointsForFood,
} from '../evolution';
import { computeEdgeArrow } from '../world';
import { CrabRenderer } from './CrabRenderer';
import { CreatureRenderer } from './CreatureRenderer';
import { EnvironmentRenderer } from './EnvironmentRenderer';
import { VfxRenderer } from './VfxRenderer';
import type { ForestRenderState } from './types';

interface GroundDrawable {
  y: number;
  draw: () => void;
}

/**
 * 6-Layer Z-sorted Q-style Forest Renderer:
 *   Layer 1: Bright cel-shaded meadow tile + drifting dappled sunlight
 *   Layer 2: Ground decals — boss telegraphs, bushes, gems, contact shadows
 *   Layer 3: Y-sorted ground entities — tree trunks, fruits, chests, decoys, enemies, allies, ground hero
 *   Layer 4: GreatTree canopies with automatic anti-occlusion transparency
 *   Layer 5: Airborne layer & VFX — owl, flying hero, slashes, projectiles, particles, damage floats
 *   Layer 6: Vision mist, extreme weather (Cold/Heat), perception edge arrows, and virtual joystick
 */
export class ForestRenderer {
  private env = new EnvironmentRenderer();
  private crab = new CrabRenderer();
  private creatures = new CreatureRenderer();
  private vfx = new VfxRenderer();

  render(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    ctx.save();
    if (state.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
    }

    ctx.fillStyle = '#4e8a4c';
    ctx.fillRect(-10, -10, state.width + 20, state.height + 20);

    const zoom = state.cameraZoom;
    const viewW = state.width / zoom;
    const viewH = state.height / zoom;
    const camX = state.playerX - viewW * 0.5;
    const camY = state.playerY - viewH * 0.5;
    const isFlying = state.flightTimer > 0;
    const isAirborneLayer = state.flightBlend > 0.25;

    // World space transform
    ctx.save();
    ctx.translate(state.width * 0.5, state.height * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-state.playerX, -state.playerY);

    // Layer 1: Meadow Ground, Extreme Biomes (Icefield / Volcano) & Sunlight
    this.env.renderGround(ctx, camX, camY, viewW, viewH, state.survivalTime);
    this.env.renderBiomes(ctx, state.biomes, state.survivalTime);

    // Layer 2: Ground Decals — Telegraphs, Lightning Warnings, Hazards, Bear Traps, Low Bushes, Gems, & Contact Shadows
    const perc = computePerceptionRange(state.stats.perception);
    this.vfx.renderBossTelegraphs(ctx, state.bossTelegraphs);
    this.vfx.renderLightningWarnings(ctx, state.lightningStrikes, state.survivalTime);
    this.env.renderHunterAimTelegraph(ctx, state.hunter);
    this.env.renderHazards(ctx, state.hazards, state.stats.pathPoints.defense);
    this.env.renderBearTraps(
      ctx,
      state.bearTraps,
      state.stats.vision,
      state.stats.perception,
      state.survivalTime,
    );
    this.env.renderCaves(ctx, state.caves, state);
    this.env.renderBushes(
      ctx,
      state.bushes,
      state.playerX,
      state.playerY,
      state.flightTimer,
      state.survivalTime,
      perc.maxAmbushDetectTier,
      state.bushForageProgress,
      state.stats.pathPoints.forest,
    );
    this.env.renderGems(ctx, state.gems, state.survivalTime);

    for (const e of state.enemies) {
      this.creatures.renderEnemyShadow(ctx, e);
    }
    this.crab.renderGroundShadow(ctx, state);
    this.crab.renderAfterimages(ctx, state.afterimages, false, state);

    // Layer 3: Y-sorted Ground Entities
    const drawables: GroundDrawable[] = [];

    for (const tree of state.greatTrees) {
      drawables.push({
        y: tree.y,
        draw: () => this.env.renderTreeTrunk(ctx, tree, state),
      });
    }
    for (const fruit of state.fruits) {
      if (fruit.consumed) continue;
      drawables.push({
        y: fruit.y,
        draw: () =>
          this.env.renderFruit(
            ctx,
            fruit,
            isFlying,
            state.survivalTime,
            state.stats.pathPoints.forest,
          ),
      });
    }
    for (const carcass of state.carcasses) {
      drawables.push({
        y: carcass.y,
        draw: () => this.env.renderCarcass(ctx, carcass, state.survivalTime),
      });
    }
    for (const chest of state.pathChests) {
      drawables.push({
        y: chest.y,
        draw: () => this.env.renderPathChest(ctx, chest),
      });
    }
    for (const decoy of state.mossDecoys) {
      drawables.push({
        y: decoy.y,
        draw: () => this.creatures.renderMossDecoy(ctx, decoy, state.stats),
      });
    }
    for (const ally of state.allies) {
      drawables.push({
        y: ally.y,
        draw: () => this.creatures.renderAlly(ctx, ally, state.stats, state.survivalTime),
      });
    }
    for (const enemy of state.enemies) {
      drawables.push({
        y: enemy.y,
        draw: () => this.creatures.renderEnemy(ctx, enemy, state.survivalTime),
      });
    }
    if (state.hunter.active) {
      drawables.push({
        y: state.hunter.y,
        draw: () => this.env.renderHunter(ctx, state.hunter, state.survivalTime),
      });
    }
    if (!isAirborneLayer) {
      drawables.push({
        y: state.playerY,
        draw: () => this.crab.renderCrab(ctx, state),
      });
    }

    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) {
      item.draw();
    }

    // Layer 4: Tree Canopies (above ground entities, auto-transparent when occluding player/boss)
    this.env.renderTreeCanopies(ctx, state, perc.maxAmbushDetectTier);

    // Layer 5: Airborne Layer & Combat VFX
    this.env.renderOwl(ctx, state.owl, isFlying, state.survivalTime, state.playerX, state.playerY);
    if (isAirborneLayer) {
      this.crab.renderAfterimages(ctx, state.afterimages, true, state);
      this.crab.renderCrab(ctx, state);
    }

    this.vfx.renderSlashes(ctx, state.slashes);
    this.vfx.renderProjectiles(ctx, state.projectiles);
    this.vfx.renderLightningBolts(ctx, state.lightningStrikes);
    state.particles.renderParticles(ctx);
    this.vfx.renderFloatingNums(ctx, state.floatingNums);

    if (state.debug.showHitboxes) {
      this.renderDebugHitboxes(ctx, state);
    }

    ctx.restore();

    // Layer 6: Vision Mist, Night Veil, Extreme Weather, Perception Edge Indicators, & Joystick
    if (state.phase === 'playing') {
      this.renderVisionAndWeather(ctx, state);
      this.renderEdgeIndicators(ctx, state, zoom);
      this.vfx.renderJoystick(ctx, state.joystickVisual);
    }

    ctx.restore();
  }

  private renderVisionAndWeather(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    const cx = state.width * 0.5;
    const cy = state.height * 0.5;
    const outerR = Math.max(state.width, state.height) * 0.78;

    // 1. Smoothly interpolated Vision Factor + Day/Night Darkness radial vignette
    const clearRadius = state.visionClearRadius;
    const fogAlpha = state.visionFogAlpha;
    const innerR = Math.min(outerR * 0.85, clearRadius * 0.62);
    const rCol = Math.round(12 - 6 * state.nightFactor);
    const gCol = Math.round(24 - 14 * state.nightFactor);
    const bCol = Math.round(16 + 22 * state.nightFactor);
    const grad = ctx.createRadialGradient(
      cx,
      cy,
      innerR,
      cx,
      cy,
      Math.max(innerR + 40, clearRadius),
    );
    grad.addColorStop(0, `rgba(${rCol}, ${gCol}, ${bCol}, ${0.08 * state.nightFactor})`);
    grad.addColorStop(1, `rgba(${rCol}, ${gCol}, ${bCol}, ${fogAlpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, state.width, state.height);

    // 2. Climate & Extreme Weather Overlay (Cold snow / Heat ember shimmer)
    if (state.weather !== 'normal') {
      const isCold = state.weather === 'cold' || state.weather === 'extreme-cold';
      const isExtreme =
        state.weather === 'extreme-cold' || state.weather === 'extreme-heat';
      const edgeAlpha = isExtreme ? 0.38 : 0.22;
      const wGrad = ctx.createRadialGradient(cx, cy, outerR * 0.4, cx, cy, outerR);
      wGrad.addColorStop(0, 'rgba(0,0,0,0)');
      wGrad.addColorStop(
        1,
        isCold ? `rgba(56, 189, 248, ${edgeAlpha})` : `rgba(249, 115, 22, ${edgeAlpha})`,
      );
      ctx.fillStyle = wGrad;
      ctx.fillRect(0, 0, state.width, state.height);

      const particleCount = isExtreme ? 28 : 16;
      ctx.fillStyle = isCold ? 'rgba(224, 242, 254, 0.75)' : 'rgba(253, 186, 116, 0.58)';
      for (let i = 0; i < particleCount; i++) {
        const sx =
          (((i * 97 + state.survivalTime * (isCold ? 40 : -22)) % (state.width + 40)) +
            state.width +
            40) %
            (state.width + 40) -
          20;
        const sy =
          (((i * 131 + state.survivalTime * (isCold ? 92 : -76)) % (state.height + 40)) +
            state.height +
            40) %
            (state.height + 40) -
          20;
        ctx.beginPath();
        ctx.arc(sx, sy, isCold ? (isExtreme ? 3.1 : 2.4) : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Brief visual feedback when heat-stunned or snared by a Bear Trap
    if (state.heatStunTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy - 26, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💫', cx, cy - 22);
      ctx.restore();
    }
    if (state.trapSnareTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🪤', cx, cy + 32);
      ctx.restore();
    }
  }

  private renderEdgeIndicators(
    ctx: CanvasRenderingContext2D,
    state: ForestRenderState,
    zoom: number,
  ): void {
    const perc = computePerceptionRange(state.stats.perception);

    // Off-screen Hunter compass arrow (shown when Perception >= 25 or Hunter is actively aiming)
    if (state.hunter.active && (state.stats.perception >= 25 || state.hunter.state === 'aim')) {
      const arrow = computeEdgeArrow(
        state.hunter.x,
        state.hunter.y,
        state.playerX,
        state.playerY,
        state.width,
        state.height,
        zoom,
        32,
      );
      if (arrow.visible) {
        this.vfx.renderEdgeArrow(ctx, arrow.screenX, arrow.screenY, arrow.angle, '#ef4444', '🎯');
      }
    }

    if (state.owl.active) {
      const owlDist = Math.hypot(state.owl.x - state.playerX, state.owl.y - state.playerY);
      if (owlDist <= perc.owlRange) {
        const arrow = computeEdgeArrow(
          state.owl.x,
          state.owl.y,
          state.playerX,
          state.playerY,
          state.width,
          state.height,
          zoom,
        );
        if (arrow.visible) {
          this.vfx.renderEdgeArrow(ctx, arrow.screenX, arrow.screenY, arrow.angle, '#fde047', '🦉');
        }
      }
    }

    const chest = state.pathChests[0];
    if (chest) {
      const arrow = computeEdgeArrow(
        chest.x,
        chest.y,
        state.playerX,
        state.playerY,
        state.width,
        state.height,
        zoom,
      );
      if (arrow.visible) {
        this.vfx.renderEdgeArrow(ctx, arrow.screenX, arrow.screenY, arrow.angle, '#fbbf24', '🎁');
      }
    }

    // Compass arrows to uncollected Icefield / Volcano zones when at level cap or perception >= 25
    if (state.levelAtCap || state.stats.perception >= 25) {
      for (const b of state.biomes) {
        if (b.geneCollected) continue;
        const arrow = computeEdgeArrow(
          b.x,
          b.y,
          state.playerX,
          state.playerY,
          state.width,
          state.height,
          zoom,
          36,
        );
        if (arrow.visible) {
          this.vfx.renderEdgeArrow(
            ctx,
            arrow.screenX,
            arrow.screenY,
            arrow.angle,
            b.kind === 'icefield' ? '#38bdf8' : '#f97316',
            b.kind === 'icefield' ? '❄️' : '🌋',
          );
        }
      }
    }

    let regularShown = 0;
    for (const e of state.enemies) {
      const isMajor =
        e.kind === 'boss' ||
        e.kind === 'elite-venom' ||
        e.kind === 'ice-guardian' ||
        e.kind === 'fire-guardian';
      const isMinorThreat =
        perc.detectRegularThreats &&
        (e.kind === 'beetle-brute' || e.kind === 'hornet') &&
        regularShown < 3;
      if (!isMajor && !isMinorThreat) continue;
      const d = Math.hypot(e.x - state.playerX, e.y - state.playerY);
      if (d > perc.dangerRange) continue;
      const arrow = computeEdgeArrow(
        e.x,
        e.y,
        state.playerX,
        state.playerY,
        state.width,
        state.height,
        zoom,
        30,
      );
      if (arrow.visible) {
        const color =
          e.kind === 'boss'
            ? '#ef4444'
            : e.kind === 'ice-guardian'
              ? '#38bdf8'
              : e.kind === 'fire-guardian'
                ? '#f97316'
                : e.kind === 'elite-venom'
                  ? '#34d399'
                  : '#f97316';
        const icon =
          e.kind === 'boss'
            ? '👑'
            : e.kind === 'ice-guardian'
              ? '❄️'
              : e.kind === 'fire-guardian'
                ? '🌋'
                : e.kind === 'elite-venom'
                  ? '⚠️'
                  : '!';
        this.vfx.renderEdgeArrow(ctx, arrow.screenX, arrow.screenY, arrow.angle, color, icon);
        if (!isMajor) regularShown += 1;
      }
    }

    // Soft forage compass arrow pointing toward nearest unlocked food node (for Forest path or low HP)
    const showForageCompass =
      getDominantBehaviorAffinity(state.stats) === 'forest' ||
      state.stats.pathPoints.forest >= 10 ||
      state.stats.hp / Math.max(1, state.stats.maxHp) < 0.5;
    if (showForageCompass) {
      let nearestFood: (typeof state.fruits)[number] | null = null;
      let nearestDist = Infinity;
      const forestPts = state.stats.pathPoints.forest;
      for (const f of state.fruits) {
        if (f.consumed) continue;
        if (getRequiredForestPointsForFood(f.kind) > forestPts) continue;
        const d = Math.hypot(f.x - state.playerX, f.y - state.playerY);
        if (d < nearestDist) {
          nearestDist = d;
          nearestFood = f;
        }
      }
      if (nearestFood) {
        const arrow = computeEdgeArrow(
          nearestFood.x,
          nearestFood.y,
          state.playerX,
          state.playerY,
          state.width,
          state.height,
          zoom,
          34,
        );
        if (arrow.visible) {
          const foodIcon =
            nearestFood.kind === 'nut'
              ? '🌰'
              : nearestFood.kind === 'fruit'
                ? '🍎'
                : nearestFood.kind === 'mushroom'
                  ? '🍄'
                  : '🍓';
          this.vfx.renderEdgeArrow(ctx, arrow.screenX, arrow.screenY, arrow.angle, '#86efac', foodIcon);
        }
      }
    }
  }

  private renderDebugHitboxes(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(state.playerX, state.playerY, 17, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(state.playerX, state.playerY, state.stats.attackRange, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#22c55e';
    for (const e of state.enemies) {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
