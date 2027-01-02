import {
  PATH_COLORS,
  getCreatureForm,
  getDominantBehaviorAffinity,
  getDominantPath,
  getStatTier,
  hasApexWings,
  hasInsectWings,
  hasSynergy,
} from '../evolution';
import type { Afterimage, CrabStats, EvoPath } from '../types';
import { drawFittedSprite, getLoadedSprite, resolvePlayerSpriteKey } from './SpriteBank';
import { CHIBI_INK, SHADOW_COLOR } from './types';
import type { ForestRenderState } from './types';

const CHIBI_SHELL_COLORS = {
  offense: '#e05a47',
  defense: '#d99b26',
  agility: '#2aa198',
  forest: '#5da649',
} as const;

const DETAIL_INK = '#241c15';

/**
 * Refined Detailed Vector Forest Beast Hero renderer.
 * Renders balanced 3/4-profile animal anatomy with articulated striding legs,
 * 2-tone cel shading, 4 progressive growth stages (10/15/30/40pt Pure Mastery),
 * all 4 Dual-Path Hybrid subspecies (鱗甲劍齒貓 / 翼膜飛貓 / 荊花苔甲獸 / 葉翼角鹿),
 * and stackable environmental adaptation organs (Fur / Sweat / Vision / Perception).
 */
export class CrabRenderer {
  private alphaBuffer: HTMLCanvasElement | null = null;

  private getAlphaBuffer(): HTMLCanvasElement | null {
    if (this.alphaBuffer) return this.alphaBuffer;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    // Expanded 360x360 (@2x) buffer so tall antlers, glider wings & pure-mastery auras never clip
    c.width = 360;
    c.height = 360;
    this.alphaBuffer = c;
    return c;
  }

  renderGroundShadow(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    const fly = Math.max(0, Math.min(1, state.flightBlend));
    const form = getCreatureForm(state.stats);
    const dominant = getDominantPath(state.stats);
    const pts = state.stats.pathPoints[dominant];
    const stageScale =
      form === 'proto'
        ? 0.9
        : state.stats.pureMasteryPath
          ? 1.24
          : pts >= 30
            ? 1.18
            : pts >= 15
              ? 1.09
              : 1.0;

    ctx.save();
    ctx.translate(state.playerX, state.playerY + 17 * stageScale);
    ctx.fillStyle =
      fly > 0.01 ? `rgba(20, 38, 22, ${(0.3 - 0.12 * fly).toFixed(3)})` : SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      (22 - 7 * fly) * stageScale,
      (8.5 - 2.6 * fly) * stageScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }

  private tintBuffer: HTMLCanvasElement | null = null;

  private getTintBuffer(): HTMLCanvasElement | null {
    if (this.tintBuffer) return this.tintBuffer;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    this.tintBuffer = c;
    return c;
  }

  renderAfterimages(
    ctx: CanvasRenderingContext2D,
    afterimages: Afterimage[],
    forFlyingLayer: boolean,
    state?: ForestRenderState,
  ): void {
    const hdSprite = state ? getLoadedSprite(resolvePlayerSpriteKey(state.stats)) : null;
    const facingLeft = state ? Math.cos(state.facingAngle) < -0.05 : false;
    const form = state ? getCreatureForm(state.stats) : 'proto';
    const targetSize = form === 'proto' ? 48 : 54;

    for (const ai of afterimages) {
      if (Boolean(ai.flying) !== forFlyingLayer) continue;
      const ratio = Math.max(0, ai.life / ai.maxLife);
      const ay = ai.y - (ai.flying ? 26 : 0);

      if (hdSprite) {
        const tbuf = this.getTintBuffer();
        const tctx = tbuf?.getContext('2d');
        if (tbuf && tctx) {
          tctx.setTransform(1, 0, 0, 1, 0, 0);
          tctx.clearRect(0, 0, tbuf.width, tbuf.height);
          tctx.save();
          tctx.translate(80, 80);
          tctx.globalCompositeOperation = 'source-over';
          drawFittedSprite(tctx, hdSprite, targetSize, facingLeft);
          tctx.globalCompositeOperation = 'source-atop';
          tctx.fillStyle = ai.color;
          tctx.fillRect(-80, -80, 160, 160);
          tctx.restore();

          ctx.save();
          ctx.translate(ai.x, ay);
          ctx.globalAlpha = ratio * 0.48;
          ctx.drawImage(tbuf, -80, -80, 160, 160);
          ctx.restore();
          continue;
        }
      }

      ctx.save();
      ctx.translate(ai.x, ay);
      ctx.globalAlpha = ratio * 0.34;
      ctx.fillStyle = ai.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 19, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  renderCrab(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    const isStealth = state.stealthTimer > 0;
    const isHitFlash = state.hitInvuln > 0.42;
    const isBlink = !isHitFlash && state.hitInvuln > 0 && Math.floor(state.hitInvuln * 16) % 2 === 0;
    const targetAlpha = isStealth ? 0.56 : isBlink ? 0.72 : 1;

    if (targetAlpha < 1 || isHitFlash) {
      const buf = this.getAlphaBuffer();
      const bctx = buf?.getContext('2d');
      if (buf && bctx) {
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.clearRect(0, 0, buf.width, buf.height);
        bctx.save();
        bctx.scale(2, 2);
        bctx.translate(90, 90);
        this.drawCrabLocal(bctx, state);
        if (isHitFlash) {
          bctx.globalCompositeOperation = 'source-atop';
          bctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
          bctx.fillRect(-90, -90, 180, 180);
        }
        bctx.restore();

        ctx.save();
        ctx.translate(state.playerX, state.playerY);
        ctx.globalAlpha = targetAlpha;
        ctx.drawImage(buf, -90, -90, 180, 180);
        ctx.restore();
        return;
      }
    }

    ctx.save();
    ctx.translate(state.playerX, state.playerY);
    if (targetAlpha < 1) ctx.globalAlpha = targetAlpha;
    this.drawCrabLocal(ctx, state);
    ctx.restore();
  }

  private drawCrabLocal(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    const { stats, survivalTime } = state;
    const fly = Math.max(0, Math.min(1, state.flightBlend));
    const form = getCreatureForm(stats);
    const dominant = getDominantPath(stats);
    const dominantPts = stats.pathPoints[dominant];
    const dominantAffinity = getDominantBehaviorAffinity(stats);
    const shellColor = stats.primaryPath
      ? (CHIBI_SHELL_COLORS[dominant] ?? PATH_COLORS[dominant])
      : '#8fe3c4';

    const isPureMastery = Boolean(stats.pureMasteryPath);
    const stageTier: 0 | 1 | 2 | 3 =
      form === 'proto' ? 0 : dominantPts >= 30 ? 3 : dominantPts >= 15 ? 2 : 1;
    const stageScale = isPureMastery
      ? 1.24
      : stageTier === 3
        ? 1.18
        : stageTier === 2
          ? 1.09
          : stageTier === 1
            ? 1.0
            : 0.9;

    const defTier = getStatTier(stats, 'defense');
    const regenTier = getStatTier(stats, 'regen');
    const isHeavyBeetle = hasSynergy(stats, 'heavy-beetle');
    const isThornSymbiosis = hasSynergy(stats, 'thorn-symbiosis');
    const isVenomStorm = hasSynergy(stats, 'venom-storm');
    const isFusion = Boolean(stats.fusionSkill);

    const facingLeft = Math.cos(state.facingAngle) < -0.05;
    const hop = fly > 0.01 ? 0 : Math.abs(Math.sin(state.walkCycle * 0.95)) * 3.6;
    const squash = Math.sin(state.walkCycle * 1.9 + survivalTime * 3.2) * 0.032 * (1 - fly);
    const hover = fly > 0.01 ? Math.sin(survivalTime * 9) * 3.5 * fly : 0;
    const flyScale = 1 + 0.12 * fly;

    if (fly > 0.01) {
      ctx.translate(0, -26 * fly + hover);
    } else {
      ctx.translate(0, -hop);
    }
    ctx.scale((1 + squash) * flyScale * stageScale, (1 - squash) * flyScale * stageScale);

    if (fly > 0.06) {
      ctx.save();
      ctx.globalAlpha *= fly;
      this.renderFlightBreeze(ctx, survivalTime);
      ctx.restore();
    }

    // 1. Overdrive orbiting 4-point sparkle stars
    if (stats.overdriveStacks > 0) {
      const starCount = Math.min(4, stats.overdriveStacks + 2);
      ctx.save();
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < starCount; i++) {
        const a = (i * Math.PI * 2) / starCount + survivalTime * 2.2;
        const sx = Math.cos(a) * 38;
        const sy = Math.sin(a) * 31;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4.2);
        ctx.lineTo(sx + 1.5, sy - 1.5);
        ctx.lineTo(sx + 4.2, sy);
        ctx.lineTo(sx + 1.5, sy + 1.5);
        ctx.lineTo(sx, sy + 4.2);
        ctx.lineTo(sx - 1.5, sy + 1.5);
        ctx.lineTo(sx - 4.2, sy);
        ctx.lineTo(sx - 1.5, sy - 1.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 1b. 40pt Pure Mastery solid double aura OR Dual-Path Fusion dashed aura
    if (isPureMastery && stats.pureMasteryPath) {
      ctx.save();
      const pureCol = PATH_COLORS[stats.pureMasteryPath];
      const pulse = 1 + Math.sin(survivalTime * 3.6) * 0.04;
      ctx.strokeStyle = pureCol;
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 32 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fef9c3';
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 36 * pulse, survivalTime * 1.3, survivalTime * 1.3 + Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    } else if (isFusion) {
      ctx.save();
      ctx.strokeStyle =
        stats.fusionSkill === 'heavy-beetle'
          ? 'rgba(251, 191, 36, 0.85)'
          : stats.fusionSkill === 'mantis-raid'
            ? 'rgba(251, 113, 133, 0.85)'
            : stats.fusionSkill === 'thorn-symbiosis'
              ? 'rgba(163, 230, 53, 0.85)'
              : 'rgba(45, 212, 191, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 33, survivalTime * 1.6, survivalTime * 1.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2. Sated Frenzy curved motion arcs
    if (state.frenzyTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const baseA = survivalTime * 4.2 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, 35, baseA, baseA + 0.55);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Defense Thorn Ring (subtle orbiting thorn defense aura)
    if (defTier >= 1 || state.fortressTimer > 0) {
      this.renderThornRing(
        ctx,
        Math.max(defTier, state.fortressTimer > 0 ? 2 : 1),
        isHeavyBeetle || stats.fusionSkill === 'heavy-beetle',
        isVenomStorm || isThornSymbiosis,
        state.fortressTimer > 0,
        survivalTime,
      );
    }

    // === HD Q-STYLE 32-BIT PIXEL SPRITE PATH (with instant procedural vector fallback) ===
    const hdSprite = getLoadedSprite(resolvePlayerSpriteKey(stats));
    const extraWings =
      hasInsectWings(stats) &&
      form !== 'swift-mantis' &&
      stats.fusionSkill !== 'mantis-raid' &&
      stats.fusionSkill !== 'phantom-swarm';

    if (hdSprite) {
      const walkTilt = Math.sin(state.walkCycle * 0.95) * 0.052 * (1 - fly);
      ctx.save();
      ctx.rotate(walkTilt);

      // Cross-path MoveSpeed 15+ gliding wings behind non-winged species
      if (extraWings) {
        ctx.save();
        if (facingLeft) ctx.scale(-1, 1);
        this.renderCrossPathWings(ctx, hasApexWings(stats), survivalTime);
        ctx.restore();
      }

      drawFittedSprite(ctx, hdSprite, form === 'proto' ? 48 : 54, facingLeft);

      // Subtle environmental adaptation accents (Frost shimmer / Cooling dewdrops / Perception arcs)
      this.renderSpriteEnvAccents(ctx, stats, survivalTime, facingLeft);
      ctx.restore();

      // Glossy Barrier Bubble (world-aligned)
      if (state.barrierShield > 0) {
        this.renderShieldBubble(ctx, stats.statPoints.lifesteal >= 15 && defTier === 0);
      }
      return;
    }

    // === FALLBACK FORM 0: PROTO-SPROUT (translucent mint forest hatchling before 10pt evolution) ===
    if (form === 'proto') {
      this.renderProtoSprout(ctx, state, shellColor, dominantAffinity);
      this.renderEnvOrgans(ctx, stats, survivalTime, false);
      if (state.barrierShield > 0) {
        this.renderShieldBubble(ctx, stats.statPoints.lifesteal >= 15 && defTier === 0);
      }
      return;
    }

    // === FALLBACK EVOLVED FOREST BEASTS (Refined 3/4 Detailed Vector Anatomy) ===
    const evolvedStage: 1 | 2 | 3 = stageTier === 3 ? 3 : stageTier === 2 ? 2 : 1;
    const stride = Math.sin(state.walkCycle * 0.95);
    const strideOpp = Math.sin(state.walkCycle * 0.95 + Math.PI);
    const hasNightVision = stats.vision >= 25;

    ctx.save();
    if (facingLeft) ctx.scale(-1, 1);

    // Cross-path MoveSpeed 15+ gliding wings for non-winged species
    if (extraWings) {
      this.renderCrossPathWings(ctx, hasApexWings(stats), survivalTime);
    }

    // Route 40pt Dual-Path Hybrids cleanly to their exact signature subspecies look!
    if (stats.fusionSkill === 'heavy-beetle') {
      this.renderDetailedLynx(ctx, {
        stageTier: 3,
        isPureMastery: false,
        hasScales: true,
        hasWings: false,
        stride,
        strideOpp,
        t: survivalTime,
        hasNightVision,
        nightFactor: state.nightFactor,
      });
    } else if (stats.fusionSkill === 'mantis-raid') {
      this.renderDetailedLynx(ctx, {
        stageTier: 3,
        isPureMastery: false,
        hasScales: false,
        hasWings: true,
        stride,
        strideOpp,
        t: survivalTime,
        hasNightVision,
        nightFactor: state.nightFactor,
      });
    } else if (stats.fusionSkill === 'thorn-symbiosis') {
      this.renderDetailedPangolin(ctx, {
        stageTier: 3,
        isPureMastery: false,
        hasMossBlossoms: true,
        stride,
        strideOpp,
        t: survivalTime,
        hasNightVision,
        nightFactor: state.nightFactor,
      });
    } else if (stats.fusionSkill === 'phantom-swarm') {
      this.renderDetailedStag(ctx, {
        stageTier: 3,
        isPureMastery: false,
        hasLeafWings: true,
        stride,
        strideOpp,
        t: survivalTime,
        hasNightVision,
        nightFactor: state.nightFactor,
      });
    } else if (form === 'stag-crab') {
      this.renderDetailedLynx(ctx, {
        stageTier: evolvedStage,
        isPureMastery,
        hasScales: isHeavyBeetle,
        hasWings: false,
        stride,
        strideOpp,
        t: survivalTime,
        hasNightVision,
        nightFactor: state.nightFactor,
      });
    } else if (form === 'armored-beetle') {
      this.renderDetailedPangolin(ctx, {
        stageTier: evolvedStage,
        isPureMastery,
        hasMossBlossoms: isThornSymbiosis,
        stride,
        strideOpp,
        t: survivalTime,
        hasNightVision,
        nightFactor: state.nightFactor,
      });
    } else if (form === 'swift-mantis') {
      this.renderDetailedGlider(ctx, {
        stageTier: evolvedStage,
        isPureMastery,
        t: survivalTime,
        hasNightVision,
        nightFactor: state.nightFactor,
      });
    } else {
      this.renderDetailedStag(ctx, {
        stageTier: evolvedStage,
        isPureMastery,
        hasLeafWings: hasSynergy(stats, 'phantom-swarm'),
        stride,
        strideOpp,
        t: survivalTime,
        hasNightVision,
        nightFactor: state.nightFactor,
      });
    }

    // Stackable Environmental Adaptation Organs (aligned with 3/4 anatomy)
    this.renderEnvOrgans(ctx, stats, survivalTime, true);

    // Cross-path Forest regen blossom sprout for non-stag/non-moss forms
    if (
      form !== 'forest-spirit' &&
      stats.fusionSkill !== 'thorn-symbiosis' &&
      stats.fusionSkill !== 'phantom-swarm' &&
      (regenTier >= 1 || stats.pathPoints.forest >= 15)
    ) {
      this.renderBackBlossomSprout(ctx, regenTier >= 2 || stats.pathPoints.forest >= 30);
    }

    ctx.restore();

    // Glossy Barrier Bubble (world-aligned)
    if (state.barrierShield > 0) {
      this.renderShieldBubble(ctx, stats.statPoints.lifesteal >= 15 && defTier === 0);
    }
  }

  // ===========================================================================
  // SHARED MICRO-DETAIL HELPERS
  // ===========================================================================
  private drawDiamondScaleRow(
    ctx: CanvasRenderingContext2D,
    pts: ReadonlyArray<[number, number, number, number, number]>,
    fillMain: string,
    fillHi: string,
  ): void {
    for (const [px, py, rw, rh, rot] of pts) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = fillMain;
      ctx.strokeStyle = DETAIL_INK;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(-rw, 0);
      ctx.quadraticCurveTo(0, -rh * 1.15, rw, 0);
      ctx.quadraticCurveTo(0, rh * 0.95, -rw, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = fillHi;
      ctx.beginPath();
      ctx.ellipse(-rw * 0.12, -rh * 0.26, rw * 0.48, rh * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawMiniBlossom(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    petalCol: string,
    r = 3.5,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = petalCol;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ===========================================================================
  // 1. OFFENSE LINE & HYBRIDS: 劍齒山貓 / 長鬃劍齒豹 / 鱗甲劍齒貓 / 翼膜飛貓
  // ===========================================================================
  private renderDetailedLynx(
    ctx: CanvasRenderingContext2D,
    opts: {
      stageTier: 1 | 2 | 3;
      isPureMastery: boolean;
      hasScales: boolean;
      hasWings: boolean;
      stride: number;
      strideOpp: number;
      t: number;
      hasNightVision: boolean;
      nightFactor: number;
    },
  ): void {
    const { stageTier, isPureMastery, hasScales, hasWings, stride, strideOpp, t } = opts;
    const bodyCol = hasWings ? '#dd7a3e' : isPureMastery ? '#c84222' : '#d65632';
    const legDark = hasWings ? '#a85124' : '#9c3217';
    const bellyCol = '#f7d8b5';
    const stripeCol = '#6e1e10';

    // Back gliding wing (翼膜飛貓)
    if (hasWings) {
      const flap = Math.sin(t * 12) * 0.14;
      ctx.save();
      ctx.translate(-2, -6);
      ctx.rotate(-0.18 + flap);
      ctx.fillStyle = 'rgba(130, 228, 215, 0.72)';
      ctx.strokeStyle = '#1f5756';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-18, -22, -32, -16);
      ctx.quadraticCurveTo(-24, -2, -14, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.lineTo(-27, -14);
      ctx.moveTo(-3, 0);
      ctx.lineTo(-20, -4);
      ctx.stroke();
      ctx.restore();
    }

    // Expressive striped curling tail
    const tailWag = Math.sin(t * 5.8) * 3;
    ctx.save();
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 7.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-15, 2);
    ctx.quadraticCurveTo(-27, -2 + tailWag, -27, -12 + tailWag);
    ctx.stroke();
    ctx.strokeStyle = bodyCol;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-15, 2);
    ctx.quadraticCurveTo(-27, -2 + tailWag, -27, -12 + tailWag);
    ctx.stroke();
    ctx.strokeStyle = stripeCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-21, -1 + tailWag * 0.5);
    ctx.lineTo(-23.5, -4.5 + tailWag * 0.65);
    ctx.stroke();
    ctx.fillStyle = hasWings ? '#fff7ed' : '#5e1a0e';
    ctx.beginPath();
    ctx.arc(-27, -12 + tailWag, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const drawLeg = (lx: number, ly: number, swing: number, col: string, pawCol: string) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(swing * 0.42);
      ctx.fillStyle = col;
      ctx.strokeStyle = DETAIL_INK;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(-3.2, 0, 6.4, 12.2, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pawCol;
      ctx.beginPath();
      ctx.ellipse(1.2, 11.8, 3.6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    // Far striding legs
    drawLeg(-11, 5, strideOpp, legDark, '#e5c19c');
    drawLeg(7, 5, stride, legDark, '#e5c19c');

    // Sleek balanced feline torso
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 2.05;
    ctx.beginPath();
    ctx.ellipse(-2, 2, 17, 9.4, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Warm cream belly & sunlit dorsal highlight
    ctx.fillStyle = bellyCol;
    ctx.beginPath();
    ctx.ellipse(0, 7.2, 12.4, 3.7, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 224, 180, 0.3)';
    ctx.beginPath();
    ctx.ellipse(-3, -3.5, 11, 3.1, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Tabby flank stripes (richer from stage 2+)
    ctx.strokeStyle = stripeCol;
    ctx.lineWidth = stageTier >= 2 ? 2.0 : 1.5;
    ctx.lineCap = 'round';
    const stripes: Array<[number, number, number, number]> =
      stageTier >= 2
        ? [
            [-11, -2.5, -12, 4],
            [-6, -3.5, -7, 4.2],
            [-1, -2.5, -2, 4],
            [4, -1.5, 3, 3.5],
          ]
        : [
            [-9, -2, -10, 3.5],
            [-3, -2.5, -4, 3.5],
          ];
    for (const [x1, y1, x2, y2] of stripes) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // 鱗甲劍齒貓 (heavy-beetle): layered golden-ochre diamond rock scales on back!
    if (hasScales) {
      this.drawDiamondScaleRow(
        ctx,
        [
          [-14, -4, 4.6, 3.4, -0.25],
          [-8, -6.2, 5.2, 3.8, -0.15],
          [-1, -7.0, 5.4, 3.9, -0.05],
          [-11, -0.5, 4.4, 3.1, -0.15],
          [-4.5, -2.2, 4.8, 3.3, -0.08],
          [2.5, -3.5, 4.6, 3.2, 0.05],
        ],
        '#b87d32',
        '#f3cb74',
      );
    }

    // Near striding legs
    drawLeg(-13, 6, stride, bodyCol, '#fff1dc');
    drawLeg(5, 6, strideOpp, bodyCol, '#fff1dc');

    // Front gliding wing (翼膜飛貓)
    if (hasWings) {
      const flap = Math.sin(t * 12) * 0.16;
      ctx.save();
      ctx.translate(1, -2);
      ctx.rotate(0.12 - flap);
      ctx.fillStyle = 'rgba(148, 240, 224, 0.82)';
      ctx.strokeStyle = '#1d5b59';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-10, -20, -26, -24);
      ctx.quadraticCurveTo(-24, -6, -12, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-1, -1);
      ctx.lineTo(-22, -20);
      ctx.moveTo(-2, 0);
      ctx.lineTo(-16, -6);
      ctx.stroke();
      ctx.restore();
    }

    // Flowing chest mane ruff (grows dramatically at Stage 3 / 40pt Pure Mastery 長鬃劍齒豹!)
    ctx.fillStyle = isPureMastery ? '#fbbf24' : stageTier >= 3 ? '#f5c790' : '#f5d2ab';
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.7;
    if (isPureMastery || stageTier >= 3) {
      ctx.beginPath();
      ctx.moveTo(7, -11);
      ctx.quadraticCurveTo(17, -4, 15, 5);
      ctx.lineTo(18, 9);
      ctx.quadraticCurveTo(11, 13, 6, 9);
      ctx.lineTo(3, 12);
      ctx.quadraticCurveTo(2, 4, 4, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(9, -6);
      ctx.quadraticCurveTo(16, 1, 12, 10);
      ctx.quadraticCurveTo(6, 11, 5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Proportional lynx head
    ctx.save();
    ctx.translate(13.5, -6.5);

    // Pointed lynx ears + signature black ear-tufts
    const earPts: Array<[number, number, number, number, number, number]> = [
      [-5, -6, -9, -18, 0, -9],
      [3, -6, 8, -18, 8, -6],
    ];
    for (const [x1, y1, tx, ty, x2, y2] of earPts) {
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = DETAIL_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(tx, ty);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f4a993';
      ctx.beginPath();
      ctx.moveTo(x1 + 1.5, y1);
      ctx.lineTo(tx * 0.82, ty * 0.8);
      ctx.lineTo(x2 - 1.5, y2 - 1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = DETAIL_INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + (tx < 0 ? -2.2 : 2.2), ty - (stageTier >= 2 ? 4.0 : 2.8));
      ctx.stroke();
    }

    // Head shape
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10.2, 8.5, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream muzzle
    ctx.fillStyle = '#fff3e2';
    ctx.beginPath();
    ctx.ellipse(4.5, 3.2, 5.2, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Forehead tabby M-mark
    ctx.strokeStyle = stripeCol;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-2, -6.5);
    ctx.lineTo(0, -3.5);
    ctx.lineTo(2.5, -6.5);
    ctx.stroke();

    // Expressive amber eyes (glows bright gold-cyan with Night Vision)
    const eyeFill =
      opts.hasNightVision && opts.nightFactor > 0.25 ? '#fef08a' : '#f59e0b';
    ctx.fillStyle = eyeFill;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(3.6, -1.2, 2.7, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = DETAIL_INK;
    ctx.beginPath();
    ctx.ellipse(4.1, -1.2, 1.1, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = opts.hasNightVision ? '#38bdf8' : '#ffffff';
    ctx.beginPath();
    ctx.arc(3.0, -2.0, 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Pink predator nose
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.moveTo(7.5, 1.2);
    ctx.lineTo(10.2, 1.4);
    ctx.lineTo(8.8, 3.0);
    ctx.closePath();
    ctx.fill();

    // Twin ivory saber fangs (grow prominently across stages!)
    const fangLen = isPureMastery ? 10.2 : stageTier >= 3 ? 9.2 : stageTier >= 2 ? 7.8 : 6.0;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(5.6, 4.2);
    ctx.lineTo(6.6, fangLen);
    ctx.lineTo(8.0, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(8.6, 3.8);
    ctx.lineTo(9.8, fangLen - 1.1);
    ctx.lineTo(10.4, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // ===========================================================================
  // 2. DEFENSE LINE & HYBRID: 岩甲穿山甲 / 玄岩巨穿山甲 / 荊花苔甲獸
  // ===========================================================================
  private renderDetailedPangolin(
    ctx: CanvasRenderingContext2D,
    opts: {
      stageTier: 1 | 2 | 3;
      isPureMastery: boolean;
      hasMossBlossoms: boolean;
      stride: number;
      strideOpp: number;
      t: number;
      hasNightVision: boolean;
      nightFactor: number;
    },
  ): void {
    const { stageTier, isPureMastery, hasMossBlossoms, stride, strideOpp, t } = opts;
    const isObsidian = !hasMossBlossoms && (stageTier >= 3 || isPureMastery);
    const scaleDark = hasMossBlossoms ? '#8c6239' : isObsidian ? '#3b4354' : '#9a6328';
    const scaleHi = hasMossBlossoms ? '#d9a45b' : isObsidian ? '#f3c363' : '#f2c063';
    const skinCol = hasMossBlossoms ? '#e9c39b' : '#d6b492';

    // Heavy plated sweeping tail
    const wag = Math.sin(t * 4.5) * 2.4;
    ctx.fillStyle = scaleDark;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.quadraticCurveTo(-24, 5 + wag, -30, 11 + wag);
    ctx.quadraticCurveTo(-22, 15 + wag, -11, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tail scale chevrons
    ctx.strokeStyle = scaleHi;
    ctx.lineWidth = 1.4;
    for (const tx of [-17, -22, -26]) {
      ctx.beginPath();
      ctx.moveTo(tx, 6 + wag * 0.5);
      ctx.lineTo(tx - 2, 10.5 + wag * 0.7);
      ctx.stroke();
    }

    const drawClawLeg = (lx: number, ly: number, sw: number, c: string) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(sw * 0.35);
      ctx.fillStyle = c;
      ctx.strokeStyle = DETAIL_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-4.2, 0, 8.4, 11, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 1.4;
      for (const cx of [-1, 1.5, 4]) {
        ctx.beginPath();
        ctx.moveTo(cx, 10);
        ctx.lineTo(cx + 1.8, 12.8);
        ctx.stroke();
      }
      ctx.restore();
    };

    // Far legs
    drawClawLeg(-9, 6, strideOpp, '#57473c');
    drawClawLeg(6, 6, stride, '#57473c');

    // Arched armored pangolin dome
    ctx.fillStyle = scaleDark;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 19.5, 13.5, -0.05, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(14, 10, -16, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Overlapping rows of cel-shaded diamond rock scales!
    this.drawDiamondScaleRow(
      ctx,
      [
        [-16, -2, 5.2, 3.8, -0.35],
        [-9, -7, 5.8, 4.2, -0.2],
        [-1, -9, 6.0, 4.4, 0],
        [7, -7, 5.5, 4.0, 0.2],
        [-13, 3.5, 5.2, 3.6, -0.2],
        [-5, 0, 5.8, 4.0, -0.05],
        [3.5, -1, 5.6, 4.0, 0.12],
        [11, 0, 4.8, 3.5, 0.28],
        [-8, 6.5, 4.8, 3.2, -0.05],
        [1, 5.5, 5.0, 3.3, 0.08],
      ],
      scaleDark,
      scaleHi,
    );

    // Stage 2+ / Pure Mastery dorsal armor ridge spines
    if (!hasMossBlossoms && stageTier >= 2) {
      ctx.fillStyle = isPureMastery ? '#fde047' : '#f59e0b';
      ctx.strokeStyle = DETAIL_INK;
      ctx.lineWidth = 1.4;
      const spinePts: Array<[number, number, number]> = [
        [-12, -10.5, -0.45],
        [-3, -13.5, -0.08],
        [6, -11.5, 0.28],
      ];
      for (const [sx, sy, rot] of spinePts) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(-3.2, 2);
        ctx.lineTo(0, isPureMastery ? -6.5 : -4.5);
        ctx.lineTo(3.2, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 荊花苔甲獸 (thorn-symbiosis): emerald moss tufts, curling vines & blooming wildflowers!
    if (hasMossBlossoms) {
      ctx.fillStyle = '#5da649';
      ctx.strokeStyle = '#244b1e';
      ctx.lineWidth = 1.2;
      const mossPts: Array<[number, number, number, number]> = [
        [-11, -8, 6, 3.5],
        [-2, -11.5, 7, 4],
        [5, -8, 5.5, 3.2],
        [-6, -2, 5, 2.8],
      ];
      for (const [mx, my, rx, ry] of mossPts) {
        ctx.beginPath();
        ctx.ellipse(mx, my, rx, ry, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = '#2f6d24';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -7);
      ctx.quadraticCurveTo(-20, -14, -14, -17);
      ctx.stroke();
      this.drawMiniBlossom(ctx, -4, -12, '#f9a8d4', 3.8);
      this.drawMiniBlossom(ctx, 4, -8.5, '#fde047', 3.2);
      this.drawMiniBlossom(ctx, -11, -6.5, '#fbcfe8', 3.0);
    }

    // Near legs
    drawClawLeg(-11, 7, stride, hasMossBlossoms ? '#755333' : isObsidian ? '#535b6e' : '#855222');
    drawClawLeg(4, 7, strideOpp, hasMossBlossoms ? '#755333' : isObsidian ? '#535b6e' : '#855222');

    // Tapered pangolin snout & glossy bead eye
    ctx.fillStyle = skinCol;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(11, -4);
    ctx.quadraticCurveTo(22, -1, 24.5, 4.5);
    ctx.quadraticCurveTo(22, 9.5, 11, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d97777';
    ctx.beginPath();
    ctx.arc(23.8, 4.6, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = opts.hasNightVision && opts.nightFactor > 0.25 ? '#fef08a' : DETAIL_INK;
    ctx.beginPath();
    ctx.arc(16.5, 1.8, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = opts.hasNightVision ? '#38bdf8' : '#ffffff';
    ctx.beginPath();
    ctx.arc(15.9, 1.1, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // ===========================================================================
  // 3. AGILITY LINE: 林間小鼯鼠 / 青膜飛鼯 / 長尾風鼯 / 四翼冠飛鼯
  // ===========================================================================
  private renderDetailedGlider(
    ctx: CanvasRenderingContext2D,
    opts: {
      stageTier: 1 | 2 | 3;
      isPureMastery: boolean;
      t: number;
      hasNightVision: boolean;
      nightFactor: number;
    },
  ): void {
    const { stageTier, isPureMastery, t } = opts;
    const flap = Math.sin(t * (stageTier >= 3 ? 16 : 12)) * 0.14;
    const tailLen = stageTier >= 3 ? 33 : stageTier >= 2 ? 29 : 24;

    // Fluffy ringed gliding steering tail
    const wag = Math.sin(t * 7.5) * 3.5;
    ctx.save();
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 7.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, 5);
    ctx.quadraticCurveTo(-22, 9 + wag, -tailLen, 1 + wag);
    ctx.stroke();
    ctx.strokeStyle = '#38b2ac';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-11, 5);
    ctx.quadraticCurveTo(-22, 9 + wag, -tailLen, 1 + wag);
    ctx.stroke();
    ctx.strokeStyle = '#e6fffa';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-19, 7 + wag * 0.6);
    ctx.lineTo(-21.5, 6 + wag * 0.7);
    ctx.moveTo(-25, 4 + wag * 0.85);
    ctx.lineTo(-27, 2.8 + wag * 0.9);
    ctx.stroke();
    ctx.restore();

    // Outstretched translucent gliding membranes (4 wings for 40pt Pure Mastery 四翼冠飛鼯!)
    const wingScale = stageTier >= 3 ? 1.15 : stageTier >= 2 ? 1.0 : 0.78;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(0, -1);
      ctx.rotate(side * (0.24 + flap));
      ctx.scale(wingScale, wingScale);
      ctx.fillStyle = isPureMastery
        ? 'rgba(125, 211, 252, 0.82)'
        : 'rgba(138, 232, 220, 0.78)';
      ctx.strokeStyle = isPureMastery ? '#fde047' : '#1b5e5c';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-10, side * -22, -26, side * -18);
      ctx.quadraticCurveTo(-20, side * -4, -10, side * 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Delicate wing vein
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-2, side * -1);
      ctx.lineTo(-22, side * -15);
      ctx.stroke();
      ctx.restore();
    }

    if (isPureMastery || stageTier >= 3) {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(-6, 3);
        ctx.rotate(side * (0.14 - flap * 0.8));
        ctx.fillStyle = 'rgba(167, 243, 208, 0.72)';
        ctx.strokeStyle = '#1b5e5c';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-8, side * -14, -19, side * -11);
        ctx.quadraticCurveTo(-14, side * -2, -6, side * 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Streamlined glider body
    ctx.fillStyle = '#2ea39c';
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 2, 13.5, 8.6, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f0fdfa';
    ctx.beginPath();
    ctx.ellipse(2, 5.5, 9.6, 4.2, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Cute glider head + round alert ears + big glossy eyes
    ctx.save();
    ctx.translate(11, -5.5);
    ctx.fillStyle = '#2ea39c';
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(-4.5, -7, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4.5, -7, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner pink-aqua ear
    ctx.fillStyle = '#99f6e4';
    ctx.beginPath();
    ctx.arc(-4.5, -7, 2.3, 0, Math.PI * 2);
    ctx.arc(4.5, -7, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f0fdfa';
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Teal forehead stripe / crest
    ctx.fillStyle = '#2ea39c';
    ctx.beginPath();
    ctx.ellipse(-1, -5, 5.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = opts.hasNightVision && opts.nightFactor > 0.25 ? '#fef08a' : DETAIL_INK;
    ctx.beginPath();
    ctx.arc(3.8, -0.8, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = opts.hasNightVision ? '#38bdf8' : '#ffffff';
    ctx.beginPath();
    ctx.arc(3.0, -1.7, 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Cute tiny nose
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(8.4, 1.0, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ===========================================================================
  // 4. FOREST LINE & HYBRID: 嫩角幼鹿 / 花枝林鹿 / 苔冠大鹿 / 共生古樹鹿 / 葉翼角鹿
  // ===========================================================================
  private renderDetailedStag(
    ctx: CanvasRenderingContext2D,
    opts: {
      stageTier: 1 | 2 | 3;
      isPureMastery: boolean;
      hasLeafWings: boolean;
      stride: number;
      strideOpp: number;
      t: number;
      hasNightVision: boolean;
      nightFactor: number;
    },
  ): void {
    const { stageTier, isPureMastery, hasLeafWings, stride, strideOpp, t } = opts;
    const furCol = '#c48a52';

    // Back botanical leaf-veined gliding wing (葉翼角鹿)
    if (hasLeafWings) {
      const flutter = Math.sin(t * 9) * 0.12;
      ctx.save();
      ctx.translate(-3, -6);
      ctx.rotate(-0.35 + flutter);
      ctx.fillStyle = 'rgba(134, 239, 172, 0.78)';
      ctx.strokeStyle = '#1f6233';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-16, -20, -28, -14);
      ctx.quadraticCurveTo(-18, 2, 0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.lineTo(-24, -12);
      ctx.stroke();
      ctx.restore();
    }

    const drawDeerLeg = (lx: number, ly: number, sw: number, col: string) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(sw * 0.45);
      ctx.strokeStyle = DETAIL_INK;
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 14);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 12.5);
      ctx.stroke();
      ctx.fillStyle = '#3b2416';
      ctx.beginPath();
      ctx.roundRect(-2, 12.5, 4.4, 3, 1);
      ctx.fill();
      ctx.restore();
    };

    // Far slender deer legs
    drawDeerLeg(-10, 4, strideOpp, '#9d6a3a');
    drawDeerLeg(6, 4, stride, '#9d6a3a');

    // Cute cream bob tail
    ctx.fillStyle = '#fff5e6';
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-16, -1, 3.5, 4.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Graceful fawn deer torso
    ctx.fillStyle = furCol;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(-2, 1, 15.5, 8.2, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream belly & white fawn spots
    ctx.fillStyle = '#f8e6ce';
    ctx.beginPath();
    ctx.ellipse(0, 6.2, 11, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7e8';
    const spots: Array<[number, number, number]> = [
      [-10, -1, 1.5],
      [-6, -2.8, 1.6],
      [-2, -1, 1.4],
      [-8, 1.8, 1.3],
    ];
    for (const [sx0, sy0, sr] of spots) {
      ctx.beginPath();
      ctx.arc(sx0, sy0, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Front botanical leaf wing OR verdant moss/blossom saddle
    if (hasLeafWings) {
      const flutter = Math.sin(t * 9) * 0.14;
      ctx.save();
      ctx.translate(-1, -4);
      ctx.rotate(-0.12 - flutter);
      ctx.fillStyle = 'rgba(167, 243, 208, 0.85)';
      ctx.strokeStyle = '#1f6233';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-12, -24, -26, -22);
      ctx.quadraticCurveTo(-20, -2, -4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.lineTo(-22, -19);
      ctx.stroke();
      ctx.restore();
    } else if (stageTier >= 2 || isPureMastery) {
      ctx.fillStyle = '#4d9a42';
      ctx.strokeStyle = '#1e4d20';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(-3, -4.8, stageTier >= 3 ? 11.5 : 9.2, 4.5, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMiniBlossom(ctx, -4, -6.5, '#fbcfe8', 3.0);
      if (stageTier >= 3 || isPureMastery) {
        this.drawMiniBlossom(ctx, 2, -5.2, '#fde047', 2.6);
      }
    }

    // Near slender deer legs
    drawDeerLeg(-12, 5, stride, furCol);
    drawDeerLeg(4, 5, strideOpp, furCol);

    // Graceful arched neck
    ctx.fillStyle = furCol;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(6, 2);
    ctx.quadraticCurveTo(9, -8, 11, -14);
    ctx.lineTo(16, -13);
    ctx.quadraticCurveTo(15, -3, 12, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head + branching wooden antlers with sprouting leaves & blossoms
    ctx.save();
    ctx.translate(14.5, -14);

    // Stage 3 / Pure Mastery 共生古樹鹿 canopy foliage behind antlers
    if (isPureMastery || stageTier >= 3) {
      ctx.fillStyle = hasLeafWings ? 'rgba(94, 234, 212, 0.72)' : 'rgba(132, 204, 22, 0.8)';
      ctx.strokeStyle = '#1e4d20';
      ctx.lineWidth = 1.5;
      for (const [cx, cy, cr] of [
        [-6, -19, 5.5],
        [3, -21, 6.2],
        [9, -16, 4.8],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Branching antlers (scale with stage!)
    const antScale = isPureMastery ? 1.18 : stageTier >= 3 ? 1.08 : stageTier >= 2 ? 0.94 : 0.65;
    ctx.save();
    ctx.scale(antScale, antScale);
    ctx.strokeStyle = '#5c3a21';
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    const branches: Array<[number, number, number, number, number, number]> = [
      [-2, -5, -7, -17, -12, -14],
      [1, -5, 5, -18, 10, -14],
    ];
    for (const [bx, by, tx, ty, sx2, sy2] of branches) {
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tx, ty);
      if (stageTier >= 2) {
        ctx.moveTo((bx + tx) * 0.5, (by + ty) * 0.5);
        ctx.lineTo(sx2, sy2);
      }
      ctx.stroke();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.ellipse(tx, ty - 1.5, 3.0, 1.8, -0.4, 0, Math.PI * 2);
      ctx.fill();
      if (stageTier >= 2) {
        ctx.beginPath();
        ctx.ellipse(sx2, sy2, 2.6, 1.6, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (stageTier >= 2) {
      this.drawMiniBlossom(ctx, 5, -17.5, '#f9a8d4', 2.8);
    }
    if (isPureMastery || stageTier >= 3) {
      const bob = Math.sin(t * 4.5) * 2.0;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-8, -19 + bob, 2.2, 0, Math.PI * 2);
      ctx.arc(11, -16 - bob, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft deer ear
    ctx.fillStyle = furCol;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-5.5, -3.5, 4.5, 2.4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Proportional head & gentle eye
    ctx.fillStyle = furCol;
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 8.2, 5.8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3b2416';
    ctx.beginPath();
    ctx.arc(9.0, 1.2, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = opts.hasNightVision && opts.nightFactor > 0.25 ? '#fef08a' : DETAIL_INK;
    ctx.beginPath();
    ctx.arc(3.0, -1.0, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = opts.hasNightVision ? '#38bdf8' : '#ffffff';
    ctx.beginPath();
    ctx.arc(2.4, -1.7, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // ===========================================================================
  // PROTO-SPROUT (0-9pt Hatchling before first 10pt evolution)
  // ===========================================================================
  private renderProtoSprout(
    ctx: CanvasRenderingContext2D,
    state: ForestRenderState,
    shellColor: string,
    affinity: EvoPath | null,
  ): void {
    const t = state.survivalTime;
    const pts = 24;
    ctx.fillStyle = shellColor;
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const wob = Math.sin(a * 3 + t * 4.2) * 1.4 + Math.cos(a * 5 - t * 3.1) * 0.9;
      const r = 14.5 + wob;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.88;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
    ctx.beginPath();
    ctx.ellipse(-4.5, -5.2, 5.0, 2.8, -0.35, 0, Math.PI * 2);
    ctx.fill();

    this.renderProtoAffinityHint(ctx, affinity, t);

    // Cute looking eyes
    const lookX = Math.cos(state.facingAngle) * 1.4;
    const lookY = Math.sin(state.facingAngle) * 1.0;
    const hasNightVis = state.stats.vision >= 25;
    for (const side of [-1, 1]) {
      const ex = side * 5.6;
      const ey = -1;
      ctx.fillStyle = hasNightVis && state.nightFactor > 0.25 ? '#fef08a' : '#ffffff';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = CHIBI_INK;
      ctx.beginPath();
      ctx.arc(ex + lookX, ey + lookY, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hasNightVis ? '#38bdf8' : '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lookX - 0.9, ey + lookY - 0.9, 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 3.4, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  private renderProtoAffinityHint(
    ctx: CanvasRenderingContext2D,
    affinity: EvoPath | null,
    t: number,
  ): void {
    if (!affinity) return;
    ctx.save();
    if (affinity === 'offense') {
      ctx.fillStyle = '#e05a47';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 5.5, -11);
        ctx.lineTo(side * 10.5, -19);
        ctx.lineTo(side * 12.5, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (affinity === 'defense') {
      this.drawDiamondScaleRow(
        ctx,
        [
          [-6, -11, 3.6, 2.6, -0.2],
          [0, -13, 3.8, 2.8, 0],
          [6, -11, 3.6, 2.6, 0.2],
        ],
        '#b45309',
        '#fde047',
      );
    } else if (affinity === 'agility') {
      ctx.fillStyle = '#5eead4';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 11.5, -11, 5.0, 3.0, side * -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (affinity === 'forest') {
      const sway = Math.sin(t * 4) * 0.16;
      ctx.translate(0, -13);
      ctx.rotate(sway);
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(0, -7);
      ctx.stroke();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.ellipse(4.5, -8, 5, 2.7, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ===========================================================================
  // STACKABLE ENVIRONMENTAL ORGANS & CROSS-PATH VISUALS
  // ===========================================================================
  private renderCrossPathWings(ctx: CanvasRenderingContext2D, isApex: boolean, t: number): void {
    const flap = Math.sin(t * (isApex ? 18 : 13)) * 0.15;
    ctx.save();
    ctx.translate(-3, -6);
    ctx.rotate(-0.2 + flap);
    ctx.fillStyle = isApex ? 'rgba(56, 189, 248, 0.72)' : 'rgba(153, 246, 228, 0.66)';
    ctx.strokeStyle = isApex ? '#fde047' : '#1b5e5c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-14, -20, -26, -15);
    ctx.quadraticCurveTo(-18, -1, -7, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderBackBlossomSprout(ctx: CanvasRenderingContext2D, isBloom: boolean): void {
    ctx.save();
    ctx.translate(-4, -9);
    ctx.fillStyle = '#84cc16';
    ctx.strokeStyle = DETAIL_INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-4.5, 0, 4.8, 2.4, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(4.5, 0, 4.8, 2.4, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (isBloom) {
      this.drawMiniBlossom(ctx, 0, -2.5, '#fbcfe8', 3.4);
    }
    ctx.restore();
  }

  /**
   * Subtle environmental adaptation visual accents designed to complement HD Q-pixel sprites
   * without obscuring the sprite's crisp pixel artwork.
   */
  private renderSpriteEnvAccents(
    ctx: CanvasRenderingContext2D,
    stats: CrabStats,
    t: number,
    facingLeft: boolean,
  ): void {
    // 1. Cold Adapt (Fur >= 25: delicate frosty insulation sparkles; >= 75: soft frost aura arc)
    if (stats.coldAdapt >= 25) {
      const isMax = stats.coldAdapt >= 75;
      ctx.save();
      if (isMax) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 29, t * 1.1, t * 1.1 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = isMax ? 'rgba(224, 242, 254, 0.72)' : 'rgba(248, 250, 252, 0.48)';
      for (const side of [-1, 1]) {
        const dy = Math.sin(t * 3.4 + side * 1.4) * 2.2;
        ctx.beginPath();
        ctx.arc(side * 22, 6 + dy, isMax ? 2.4 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Heat Adapt (Sweat Glands >= 25: cooling cyan dewdrops; >= 75: mist ring)
    if (stats.heatAdapt >= 25) {
      const isMax = stats.heatAdapt >= 75;
      ctx.save();
      if (isMax) {
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 28, -t * 1.5, -t * 1.5 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const side of [-1, 1]) {
        const bob = Math.sin(t * 4.5 + side) * 1.6;
        const dx = side * 23;
        const dy = -5 + bob;
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(dx, dy - 3.2);
        ctx.quadraticCurveTo(dx + 2.6, dy + 1, dx, dy + 2.6);
        ctx.quadraticCurveTo(dx - 2.6, dy + 1, dx, dy - 3.2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Perception (Smell/Sense >= 25: gentle golden sensory ripple arcs in facing direction)
    if (stats.perception >= 25) {
      const pulse = 0.45 + Math.sin(t * 5) * 0.3;
      const dir = facingLeft ? -1 : 1;
      ctx.save();
      ctx.strokeStyle =
        stats.perception >= 75
          ? `rgba(253, 224, 71, ${pulse.toFixed(2)})`
          : `rgba(254, 243, 199, ${(pulse * 0.8).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      const baseAngle = dir > 0 ? 0 : Math.PI;
      ctx.beginPath();
      ctx.arc(dir * 12, -4, 15, baseAngle - 0.55, baseAngle + 0.55);
      ctx.stroke();
      if (stats.perception >= 75) {
        ctx.beginPath();
        ctx.arc(dir * 12, -4, 20, baseAngle - 0.42, baseAngle + 0.42);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderEnvOrgans(
    ctx: CanvasRenderingContext2D,
    stats: CrabStats,
    t: number,
    isProfile: boolean,
  ): void {
    // 1. Thick Fur (Cold Adapt >= 25: soft wispy downy fur collar; >= 75: subtle frost sheen)
    if (stats.coldAdapt >= 25) {
      const isMax = stats.coldAdapt >= 75;
      ctx.save();
      if (isProfile) ctx.translate(9, 1);
      ctx.fillStyle = isMax ? 'rgba(224, 242, 254, 0.4)' : 'rgba(248, 250, 252, 0.28)';
      ctx.strokeStyle = isMax ? 'rgba(125, 211, 252, 0.45)' : 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1.0;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, -3);
      ctx.quadraticCurveTo(0, 6, 7, -1);
      ctx.quadraticCurveTo(4, 9, -2, 7.5);
      ctx.quadraticCurveTo(-8, 6, -7, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Sweat Glands (Heat Adapt >= 25: cooling cyan dewdrops; >= 75: thermoregulating mist ring)
    if (stats.heatAdapt >= 25) {
      const isMax = stats.heatAdapt >= 75;
      ctx.save();
      if (isMax) {
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.56)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 27, -t * 1.6, -t * 1.6 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const side of [-1, 1]) {
        const bob = Math.sin(t * 4.5 + side) * 1.5;
        const dx = side * 18;
        const dy = -4 + bob;
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(dx, dy - 3.4);
        ctx.quadraticCurveTo(dx + 2.8, dy + 1, dx, dy + 2.8);
        ctx.quadraticCurveTo(dx - 2.8, dy + 1, dx, dy - 3.4);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Smell & Sense (Perception >= 25: twitching sensory whiskers near muzzle)
    if (stats.perception >= 25) {
      const twitch = Math.sin(t * 7) * 0.14;
      ctx.save();
      ctx.strokeStyle = stats.perception >= 75 ? '#fde047' : '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      if (isProfile) {
        for (const row of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(20, -2 + row * 2.2);
          ctx.lineTo(29, -3 + row * 4.4 + twitch * 5);
          ctx.stroke();
        }
      } else {
        for (const side of [-1, 1]) {
          for (const row of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(side * 11, 2 + row * 2.0);
            ctx.lineTo(side * 21, 1 + row * 4.5 + side * twitch * 5);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }
  }

  private renderFlightBreeze(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const shift = (t * 28) % 14;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(
        side * 22,
        6 + shift * 0.3,
        10,
        side > 0 ? -0.4 : Math.PI - 0.8,
        side > 0 ? 0.8 : Math.PI + 0.4,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderThornRing(
    ctx: CanvasRenderingContext2D,
    defTier: number,
    isHeavyBeetle: boolean,
    isVenomStorm: boolean,
    fortressActive: boolean,
    t: number,
  ): void {
    ctx.save();
    const isGold = defTier >= 2 || isHeavyBeetle || fortressActive;
    const strokeCol = isVenomStorm ? '#34d399' : isGold ? '#fde047' : '#f59e0b';
    const glowFill = isVenomStorm
      ? 'rgba(52, 211, 153, 0.14)'
      : isGold
        ? 'rgba(253, 224, 71, 0.14)'
        : 'rgba(245, 158, 11, 0.12)';
    const motes = fortressActive ? 8 : isGold ? 6 : 4;
    const radius = fortressActive ? 34 : 30;

    // Ground-plane perspective rune ring under the creature (never boxes in the pixel art!)
    ctx.save();
    ctx.translate(0, 14);
    ctx.scale(1, 0.48);
    ctx.fillStyle = glowFill;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = strokeCol;
    ctx.globalAlpha = fortressActive ? 0.82 : 0.52;
    ctx.lineWidth = fortressActive ? 2.4 : 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, radius, t * 1.4, t * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Orbiting pixel crystal diamond motes
    for (let i = 0; i < motes; i++) {
      const a = (i * Math.PI * 2) / motes + t * (fortressActive ? 2.4 : 1.5);
      const mx = Math.cos(a) * radius;
      const my = 8 + Math.sin(a) * (radius * 0.46);
      const sz = fortressActive ? 4.2 : 3.2;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = strokeCol;
      ctx.globalAlpha = 0.72 + Math.sin(t * 6 + i) * 0.22;
      ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }
    ctx.restore();
  }

  private renderShieldBubble(ctx: CanvasRenderingContext2D, isBloodTint: boolean): void {
    ctx.save();
    const rimCol = isBloodTint ? 'rgba(251, 113, 133, 0.65)' : 'rgba(253, 224, 71, 0.68)';
    const grad = ctx.createRadialGradient(0, -2, 16, 0, -2, 34);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.72, isBloodTint ? 'rgba(244, 63, 94, 0.05)' : 'rgba(251, 191, 36, 0.06)');
    grad.addColorStop(1, isBloodTint ? 'rgba(251, 113, 133, 0.26)' : 'rgba(253, 224, 71, 0.26)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -1, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -1, 34, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp specular pixel glint on upper-left rim
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fillRect(-20, -23, 5, 3);
    ctx.fillRect(-24, -19, 3, 3);
    ctx.restore();
  }
}
