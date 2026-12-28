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
import type { Afterimage, CrabStats, CreatureForm, EvoPath } from '../types';
import { CHIBI_INK, SHADOW_COLOR } from './types';
import type { ForestRenderState } from './types';

const CHIBI_SHELL_COLORS = {
  offense: '#e05a47',
  defense: '#d99b26',
  agility: '#2aa198',
  forest: '#5da649',
} as const;

/**
 * Minimalist Q-style Chibi Forest Beast Hero renderer.
 * Supports proto-sprout -> 4 Forest Beast species morphing (Crimson Saber-Lynx,
 * Aegis Pangolin, Gale Sugar-Glider, Elder Grove-Stag), stackable environmental
 * organs (fur, sweat, vision, whiskers), 12-stat organs, fusion aura,
 * and offscreen alpha compositing for zero stealth/blink ghosting.
 */
export class CrabRenderer {
  private alphaBuffer: HTMLCanvasElement | null = null;

  private getAlphaBuffer(): HTMLCanvasElement | null {
    if (this.alphaBuffer) return this.alphaBuffer;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 240;
    this.alphaBuffer = c;
    return c;
  }

  renderGroundShadow(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    const isFlying = state.flightTimer > 0;
    ctx.save();
    ctx.translate(state.playerX, state.playerY + 12);
    ctx.fillStyle = isFlying ? 'rgba(20, 38, 22, 0.2)' : SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(0, 0, isFlying ? 15 : 21, isFlying ? 7.5 : 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  renderAfterimages(
    ctx: CanvasRenderingContext2D,
    afterimages: Afterimage[],
    forFlyingLayer: boolean,
  ): void {
    for (const ai of afterimages) {
      if (Boolean(ai.flying) !== forFlyingLayer) continue;
      const ratio = Math.max(0, ai.life / ai.maxLife);
      ctx.save();
      ctx.translate(ai.x, ai.y - (ai.flying ? 26 : 0));
      ctx.globalAlpha = ratio * 0.36;
      ctx.fillStyle = ai.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-15, 7, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(15, 7, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  renderCrab(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    const isStealth = state.stealthTimer > 0;
    const isBlink = state.hitInvuln > 0 && Math.floor(state.hitInvuln * 16) % 2 === 0;
    const targetAlpha = isStealth ? 0.54 : isBlink ? 0.62 : 1;

    if (targetAlpha < 1) {
      const buf = this.getAlphaBuffer();
      const bctx = buf?.getContext('2d');
      if (buf && bctx) {
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.clearRect(0, 0, buf.width, buf.height);
        bctx.save();
        bctx.scale(2, 2);
        bctx.translate(60, 60);
        this.drawCrabLocal(bctx, state);
        bctx.restore();

        ctx.save();
        ctx.translate(state.playerX, state.playerY);
        ctx.globalAlpha = targetAlpha;
        ctx.drawImage(buf, -60, -60, 120, 120);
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
    const isFlying = state.flightTimer > 0;
    const form = getCreatureForm(stats);
    const dominant = getDominantPath(stats);
    const dominantAffinity = getDominantBehaviorAffinity(stats);
    const shellColor = stats.primaryPath
      ? (CHIBI_SHELL_COLORS[dominant] ?? PATH_COLORS[dominant])
      : '#8fe3c4';

    const atkTier = getStatTier(stats, 'attack');
    const defTier = getStatTier(stats, 'defense');
    const regenTier = getStatTier(stats, 'regen');
    const isHeavyBeetle = hasSynergy(stats, 'heavy-beetle');
    const isMantis = hasSynergy(stats, 'mantis-raid');
    const isAmbushJaws = hasSynergy(stats, 'ambush-jaws');
    const isVenomStorm = hasSynergy(stats, 'venom-storm');

    const maxTier = Math.max(
      atkTier,
      defTier,
      getStatTier(stats, 'moveSpeed'),
      getStatTier(stats, 'friendship'),
      getStatTier(stats, 'attackSpeed'),
      getStatTier(stats, 'attackRange'),
      regenTier,
    );
    const moodTier = stats.isApexSkill || maxTier >= 2 ? 2 : maxTier >= 1 ? 1 : 0;

    const squash = Math.sin(state.walkCycle * 1.6 + survivalTime * 4) * 0.045;
    if (isFlying) {
      const hover = Math.sin(survivalTime * 9) * 3.5;
      ctx.translate(0, -26 + hover);
      ctx.scale(1.12, 1.12);
      this.renderFlightBreeze(ctx, survivalTime);
    } else {
      ctx.scale(1 + squash, 1 - squash);
    }

    const lean = Math.cos(state.facingAngle) * 0.08;
    ctx.rotate(lean);

    // 1. Overdrive orbiting 4-point sparkle stars (outermost r=41)
    if (stats.overdriveStacks > 0) {
      const starCount = Math.min(4, stats.overdriveStacks + 2);
      ctx.save();
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < starCount; i++) {
        const a = (i * Math.PI * 2) / starCount + survivalTime * 2.2;
        const sx = Math.cos(a) * 41;
        const sy = Math.sin(a) * 36;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4.5);
        ctx.lineTo(sx + 1.6, sy - 1.6);
        ctx.lineTo(sx + 4.5, sy);
        ctx.lineTo(sx + 1.6, sy + 1.6);
        ctx.lineTo(sx, sy + 4.5);
        ctx.lineTo(sx - 1.6, sy + 1.6);
        ctx.lineTo(sx - 4.5, sy);
        ctx.lineTo(sx - 1.6, sy - 1.6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 1b. 40pt Fusion Skill prismatic dashed aura (r=33)
    if (stats.fusionSkill) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 33, survivalTime * 1.4, survivalTime * 1.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2. Sated Frenzy curved motion arcs (r=38)
    if (state.frenzyTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const baseA = survivalTime * 4.2 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, 38, baseA, baseA + 0.55);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Defense Thorn Ring (r=24..29)
    if (defTier >= 1 || state.fortressTimer > 0) {
      this.renderThornRing(
        ctx,
        defTier,
        isHeavyBeetle,
        isVenomStorm,
        state.fortressTimer > 0,
        survivalTime,
      );
    }

    // 4. Agility Gliding Wings (Sugar-Glider membranes / Tempest dual wings)
    if (hasInsectWings(stats)) {
      this.renderGliderWings(ctx, hasApexWings(stats), isMantis, survivalTime);
    }

    // === PROTO-SPROUT FORM (cute wobbling hatchling with emerging behavior affinity hint) ===
    if (form === 'proto') {
      const pts = 24;
      ctx.fillStyle = shellColor;
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const wob =
          Math.sin(a * 3 + survivalTime * 4.2) * 1.8 +
          Math.cos(a * 5 - survivalTime * 3.1) * 1.1;
        const r = 16 + wob;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r * 0.9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soft cel-shaded inner nucleus shine
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.beginPath();
      ctx.ellipse(-5, -5.5, 5.2, 3, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Subtle emerging behavior-affinity trait on Proto-Sprout
      this.renderProtoAffinityHint(ctx, dominantAffinity, survivalTime);

      // Stackable environmental organs (visible even before 10pt evolution)
      this.renderEnvOrgans(ctx, stats, survivalTime);
      this.renderFace(ctx, state.facingAngle, 0, stats.vision >= 25, state.nightFactor, false);

      if (state.barrierShield > 0) {
        this.renderShieldBubble(ctx, stats.statPoints.lifesteal >= 15 && defTier === 0);
      }
      return;
    }

    // === EVOLVED FOREST BEAST SPECIES (Lynx / Pangolin / Sugar-Glider / Grove-Stag) ===
    // 5. Rear tail (Pangolin plated tail / Sugar-Glider wind tail / Lynx agile tail)
    this.renderSpeciesTail(ctx, form, shellColor, state.facingAngle, survivalTime);

    // 5b. Four cute animated Forest Beast paws
    this.renderBeastPaws(ctx, form, shellColor, state.walkCycle, stats.statPoints.moveSpeed);

    // 5c. Fiery lion mane halo for 30pt Crimson Saber-King (Offense apex)
    if (form === 'stag-crab' && (stats.pathPoints.offense >= 30 || atkTier >= 2)) {
      this.renderApexMane(ctx, survivalTime);
    }

    // 6. Species ears & antlers/crest (behind/above head)
    this.renderSpeciesHeadgear(ctx, form, stats, shellColor, survivalTime);

    // 7. Plump cel-shaded Forest Beast body
    const bodyRx = form === 'swift-mantis' ? 17.5 : form === 'armored-beetle' ? 20 : 19;
    const bodyRy = form === 'swift-mantis' ? 14 : 15;
    ctx.fillStyle = shellColor;
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyRx, bodyRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft bottom cel-shadow, top-left gloss & species body markings clipped inside body
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyRx - 1, bodyRy - 1, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 30, 22, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 11, bodyRx + 2, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    this.renderSpeciesMarkings(ctx, form, stats);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-6.5, -7.5, 5.8, 3, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp outline (+ golden obsidian armor rim at Defense >= 15 or Aegis Pangolin)
    if (defTier >= 1 || form === 'armored-beetle') {
      const isTitan = defTier >= 2 || stats.pathPoints.defense >= 30;
      ctx.strokeStyle = isTitan ? '#fde047' : '#fbbf24';
      ctx.lineWidth = isTitan ? 4.4 : 3.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, bodyRx, bodyRy, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyRx, bodyRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 7b. Stackable Environmental Adaptation Organs (Thick Fur collar, Sweat droplets, Whiskers)
    this.renderEnvOrgans(ctx, stats, survivalTime);

    // 8. Forest Blossom / Moss Crown (for non-stag forms with Forest regen) + Apex Mini Crown
    const hasMoss = form !== 'forest-spirit' && (regenTier >= 1 || stats.pathPoints.forest >= 15);
    if (hasMoss) {
      this.renderMossCrown(ctx, regenTier >= 2 || stats.pathPoints.forest >= 30);
    }
    if (stats.isApexSkill || atkTier >= 2) {
      const crownY = form === 'forest-spirit' ? -22 : hasMoss ? -21 : -16;
      this.renderApexCrown(ctx, crownY, dominant === 'offense');
    }

    // 9. Expressive Q-style Eyes, Night-Vision Glint & Saber Fangs
    const hasSaberFangs =
      form === 'stag-crab' && (stats.pathPoints.offense >= 15 || atkTier >= 1);
    this.renderFace(
      ctx,
      state.facingAngle,
      moodTier,
      stats.vision >= 25,
      state.nightFactor,
      hasSaberFangs,
    );

    // 10. Front Claws / Forelimbs (Crimson Saber Claws for Lynx, Armored Claws for Pangolin, Swift Blades for Glider)
    this.renderBeastClaws(
      ctx,
      form,
      atkTier,
      isHeavyBeetle,
      isMantis || form === 'swift-mantis',
      isAmbushJaws,
    );

    // 11. Glossy Amber / Blood Barrier Bubble
    if (state.barrierShield > 0) {
      this.renderShieldBubble(ctx, stats.statPoints.lifesteal >= 15 && defTier === 0);
    }
  }

  private renderProtoAffinityHint(
    ctx: CanvasRenderingContext2D,
    affinity: EvoPath | null,
    t: number,
  ): void {
    if (!affinity) return;
    ctx.save();
    if (affinity === 'offense') {
      // Tiny crimson ear buds + small predator fangs
      ctx.fillStyle = '#e05a47';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 6, -13);
        ctx.lineTo(side * 10, -19);
        ctx.lineTo(side * 12, -11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (affinity === 'defense') {
      // Three tiny amber rock scales across brow
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.4;
      for (const ox of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(ox, -14);
        ctx.lineTo(ox + 3, -10.5);
        ctx.lineTo(ox, -7.5);
        ctx.lineTo(ox - 3, -10.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (affinity === 'agility') {
      // Tiny cyan wind-tuft ears
      ctx.fillStyle = '#5eead4';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 11, -12, 4.5, 2.5, side * -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (affinity === 'forest') {
      // Cute swaying green sprout leaf on crown
      const sway = Math.sin(t * 4) * 0.16;
      ctx.translate(0, -14);
      ctx.rotate(sway);
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(0, -6);
      ctx.stroke();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.ellipse(4, -7, 4.5, 2.4, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderSpeciesTail(
    ctx: CanvasRenderingContext2D,
    form: CreatureForm,
    shellColor: string,
    facingAngle: number,
    t: number,
  ): void {
    const wag = Math.sin(t * 6) * 0.22;
    const backSide = Math.cos(facingAngle) >= 0 ? -1 : 1;
    ctx.save();
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineCap = 'round';
    if (form === 'armored-beetle') {
      // Broad plated pangolin shield tail
      ctx.translate(backSide * 15, 7);
      ctx.rotate(backSide * (-0.35 + wag * 0.5));
      ctx.fillStyle = '#b45309';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(backSide * 8, 1, 9.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Scale bands on tail
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(backSide * 6, -3);
      ctx.lineTo(backSide * 6, 4.5);
      ctx.moveTo(backSide * 11, -2.5);
      ctx.lineTo(backSide * 11, 4);
      ctx.stroke();
    } else if (form === 'swift-mantis') {
      // Flowing azure-striped sugar-glider wind tail
      ctx.translate(backSide * 13, 6);
      ctx.rotate(backSide * (-0.4 + wag));
      ctx.fillStyle = '#0ea5e9';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0, -2.5);
      ctx.quadraticCurveTo(backSide * 12, -7, backSide * 20, -1);
      ctx.quadraticCurveTo(backSide * 12, 6, 0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#99f6e4';
      ctx.beginPath();
      ctx.ellipse(backSide * 14, -1, 4.5, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (form === 'stag-crab') {
      // Short bobbed crimson lynx tail with dark tip
      ctx.translate(backSide * 15, 5);
      ctx.rotate(backSide * (0.3 + wag));
      ctx.fillStyle = shellColor;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(backSide * 5, -2, 5.5, 3.2, backSide * -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderApexMane(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    const spikes = 12;
    ctx.fillStyle = '#ea580c';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i * Math.PI) / spikes + Math.sin(t * 5) * 0.04;
      const r = i % 2 === 0 ? 25.5 : 19.5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.85;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderSpeciesHeadgear(
    ctx: CanvasRenderingContext2D,
    form: CreatureForm,
    stats: CrabStats,
    shellColor: string,
    t: number,
  ): void {
    ctx.save();
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';

    if (form === 'stag-crab') {
      // Sharp triangular Crimson Saber-Lynx ears with lynx tufts
      for (const side of [-1, 1]) {
        ctx.fillStyle = shellColor;
        ctx.beginPath();
        ctx.moveTo(side * 5, -12);
        ctx.lineTo(side * 13, -23);
        ctx.lineTo(side * 16, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Inner pink-crimson ear
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.moveTo(side * 7.5, -12.5);
        ctx.lineTo(side * 12, -19.5);
        ctx.lineTo(side * 13.5, -11);
        ctx.closePath();
        ctx.fill();
      }
    } else if (form === 'armored-beetle') {
      // Rounded amber rock head-shield crest for Aegis Pangolin
      ctx.fillStyle = stats.pathPoints.defense >= 30 ? '#fde047' : '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-10, -11);
      ctx.quadraticCurveTo(0, -21, 10, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center ridge
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.lineTo(0, -12);
      ctx.stroke();
    } else if (form === 'swift-mantis') {
      // Large alert rounded Gale Sugar-Glider ears
      for (const side of [-1, 1]) {
        ctx.fillStyle = shellColor;
        ctx.beginPath();
        ctx.ellipse(side * 12, -14, 6.2, 7.2, side * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#99f6e4';
        ctx.beginPath();
        ctx.ellipse(side * 12, -14, 3.2, 4.2, side * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (form === 'forest-spirit') {
      // Gentle stag ears + branching wooden living antlers (10pt / 15pt / 30pt)
      for (const side of [-1, 1]) {
        ctx.fillStyle = shellColor;
        ctx.beginPath();
        ctx.ellipse(side * 15, -9, 5.2, 2.8, side * -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      this.renderStagAntlers(ctx, stats.pathPoints.forest, t);
    }
    ctx.restore();
  }

  private renderStagAntlers(ctx: CanvasRenderingContext2D, forestPts: number, t: number): void {
    const tier = forestPts >= 30 ? 3 : forestPts >= 15 ? 2 : 1;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const side of [-1, 1]) {
      const tipY = tier >= 3 ? -29 : tier >= 2 ? -26 : -22;
      const spreadX = tier >= 3 ? 16 : tier >= 2 ? 13 : 10;

      // Dark outline + warm wood interior
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass === 0 ? CHIBI_INK : tier >= 3 ? '#d9f99d' : '#92400e';
        ctx.lineWidth = pass === 0 ? 5.2 : 2.6;
        ctx.beginPath();
        ctx.moveTo(side * 5, -13);
        ctx.quadraticCurveTo(side * 8, -20, side * spreadX, tipY);
        // Inner fork branch
        ctx.moveTo(side * 8, -19);
        ctx.lineTo(side * (spreadX * 0.55), tipY + 1);
        if (tier >= 2) {
          ctx.moveTo(side * 10, -21);
          ctx.lineTo(side * (spreadX + 4), tipY + 5);
        }
        ctx.stroke();
      }

      // Sprout leaves (Tier 1+) & Blossoms / Berries (Tier 2+)
      ctx.fillStyle = '#84cc16';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(side * (spreadX - 1), tipY + 2, 4.2, 2.2, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (tier >= 2) {
        ctx.fillStyle = '#f9a8d4';
        ctx.beginPath();
        ctx.arc(side * (spreadX * 0.58), tipY + 1, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(side * (spreadX * 0.58), tipY + 1, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      if (tier >= 3) {
        // Floating radiant fruit/canopy orb at 30pt Elder Canopy Monarch
        const bob = Math.sin(t * 4.5 + side) * 2;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(side * (spreadX + 3), tipY - 2 + bob, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderSpeciesMarkings(
    ctx: CanvasRenderingContext2D,
    form: CreatureForm,
    stats: CrabStats,
  ): void {
    if (form === 'stag-crab') {
      // Bold crimson tiger/lynx shoulder stripes
      ctx.fillStyle = '#7f1d1d';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 14, -5, 4.2, 1.8, side * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(side * 15, 1, 4.5, 1.8, side * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (form === 'armored-beetle') {
      // Overlapping diamond rock scales (3 rows; obsidian-gold at 30pt)
      const isTitan = stats.pathPoints.defense >= 30;
      ctx.strokeStyle = isTitan ? '#fde047' : '#78350f';
      ctx.fillStyle = isTitan ? 'rgba(30, 41, 59, 0.32)' : 'rgba(120, 53, 15, 0.22)';
      ctx.lineWidth = 1.4;
      const rows = [
        { y: -9, xs: [-6, 0, 6] },
        { y: -4, xs: [-9, -3, 3, 9] },
      ];
      for (const row of rows) {
        for (const ox of row.xs) {
          ctx.beginPath();
          ctx.moveTo(ox, row.y - 3.2);
          ctx.lineTo(ox + 3.2, row.y);
          ctx.lineTo(ox, row.y + 3.2);
          ctx.lineTo(ox - 3.2, row.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    } else if (form === 'swift-mantis') {
      // Sleek pale-aqua belly stripe & aerodynamic cheek streaks
      ctx.fillStyle = 'rgba(204, 251, 241, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 7, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (form === 'forest-spirit') {
      // Warm cream fawn spots on flanks
      ctx.fillStyle = 'rgba(254, 249, 195, 0.65)';
      for (const [fx, fy] of [
        [-11, -5],
        [11, -5],
        [-13, 1],
        [13, 1],
      ]) {
        ctx.beginPath();
        ctx.arc(fx, fy, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderEnvOrgans(ctx: CanvasRenderingContext2D, stats: CrabStats, t: number): void {
    // 1. Thick Fur (Cold Adapt >= 25: white snow-fur collar; >= 75: frost-crystal shimmer)
    if (stats.coldAdapt >= 25) {
      const isMax = stats.coldAdapt >= 75;
      ctx.save();
      ctx.fillStyle = isMax ? '#e0f2fe' : '#f8fafc';
      ctx.strokeStyle = isMax ? '#38bdf8' : CHIBI_INK;
      ctx.lineWidth = 1.6;
      const puffs = [-11, -5.5, 0, 5.5, 11];
      for (const px of puffs) {
        const py = 10 + Math.abs(px) * 0.12;
        ctx.beginPath();
        ctx.arc(px, py, isMax ? 4.4 : 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Sweat Glands (Heat Adapt >= 25: cooling cyan dewdrops; >= 75: thermoregulating mist halo)
    if (stats.heatAdapt >= 25) {
      const isMax = stats.heatAdapt >= 75;
      ctx.save();
      if (isMax) {
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 24.5, -t * 1.6, -t * 1.6 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const side of [-1, 1]) {
        const bob = Math.sin(t * 4.5 + side) * 1.4;
        const dx = side * 16;
        const dy = -4 + bob;
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(dx, dy - 3.2);
        ctx.quadraticCurveTo(dx + 2.6, dy + 1, dx, dy + 2.6);
        ctx.quadraticCurveTo(dx - 2.6, dy + 1, dx, dy - 3.2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Smell & Sense (Perception >= 25: twitching sensory whiskers)
    if (stats.perception >= 25) {
      const twitch = Math.sin(t * 7) * 0.14;
      ctx.save();
      ctx.strokeStyle = stats.perception >= 75 ? '#fde047' : '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (const row of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * 12, 2 + row * 2);
          ctx.lineTo(side * 22, 1 + row * 4.5 + side * twitch * 6);
          ctx.stroke();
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
    const strokeCol = isVenomStorm ? '#34d399' : isGold ? '#fde047' : '#d97706';
    const spikes = isGold ? 10 : 8;
    const innerR = 24;
    const outerR = isGold ? 29.5 : 28;

    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i * Math.PI) / spikes + t * 1.4;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = isGold ? 4.2 : 3.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = isGold ? 2.2 : 1.8;
    ctx.stroke();
    ctx.restore();
  }

  private renderGliderWings(
    ctx: CanvasRenderingContext2D,
    apexWings: boolean,
    crimsonTint: boolean,
    t: number,
  ): void {
    const flap = Math.sin(t * (apexWings ? 22 : 16)) * 0.2;
    ctx.save();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 9, -6);
      ctx.rotate(side * (0.42 + flap));

      // Translucent sugar-glider gliding membrane (crimson blade-wings for Off+Agi hybrid)
      ctx.fillStyle = crimsonTint
        ? 'rgba(251, 113, 133, 0.65)'
        : apexWings
          ? 'rgba(56, 189, 248, 0.64)'
          : 'rgba(153, 246, 228, 0.62)';
      ctx.strokeStyle = apexWings ? '#fde047' : CHIBI_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(
        side * (apexWings ? 15 : 12.5),
        -4,
        apexWings ? 16.5 : 13.5,
        apexWings ? 8 : 6.5,
        side * -0.32,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();

      if (apexWings) {
        ctx.fillStyle = crimsonTint ? 'rgba(253, 224, 71, 0.52)' : 'rgba(167, 243, 208, 0.58)';
        ctx.beginPath();
        ctx.ellipse(side * 12, 4, 11.5, 5.2, side * -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private renderBeastPaws(
    ctx: CanvasRenderingContext2D,
    form: CreatureForm,
    shellColor: string,
    walkCycle: number,
    moveSpeedPts: number,
  ): void {
    const stride = 1 + Math.min(0.28, moveSpeedPts * 0.008);
    ctx.save();
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.0;

    // 4 cute beast paws (2 hind, 2 side-mid)
    const pawOffsets = [
      { x: -13, y: 11, phase: 0 },
      { x: 13, y: 11, phase: Math.PI },
      { x: -18, y: 4, phase: Math.PI * 0.5 },
      { x: 18, y: 4, phase: Math.PI * 1.5 },
    ];
    for (const paw of pawOffsets) {
      const swing = Math.sin(walkCycle + paw.phase) * 2.8 * stride;
      ctx.fillStyle = form === 'forest-spirit' ? '#78350f' : shellColor;
      ctx.beginPath();
      ctx.ellipse(paw.x, paw.y + swing * 0.55, 4.4, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderMossCrown(ctx: CanvasRenderingContext2D, isBloom: boolean): void {
    ctx.save();
    ctx.translate(0, -14);
    ctx.fillStyle = '#84cc16';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.ellipse(-6, 1, 6.5, 3.6, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(6, 1, 6.5, 3.6, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isBloom) {
      ctx.fillStyle = '#fbcfe8';
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 3.8, -1.5 + Math.sin(a) * 3.8, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -1.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderApexCrown(ctx: CanvasRenderingContext2D, y: number, flameTint: boolean): void {
    ctx.save();
    ctx.translate(0, y);
    ctx.fillStyle = flameTint ? '#fbbf24' : '#fde047';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, 3);
    ctx.lineTo(-8, -4);
    ctx.lineTo(-3, -0.5);
    ctx.lineTo(0, -6.5);
    ctx.lineTo(3, -0.5);
    ctx.lineTo(8, -4);
    ctx.lineTo(7, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderFace(
    ctx: CanvasRenderingContext2D,
    facingAngle: number,
    moodTier: number,
    hasNightVision: boolean,
    nightFactor: number,
    hasSaberFangs: boolean,
  ): void {
    const lookX = Math.cos(facingAngle) * 1.4;
    const lookY = Math.sin(facingAngle) * 1.1;

    // Big glossy cartoon eyes
    for (const side of [-1, 1]) {
      const ex = side * 6.8;
      const ey = -1;
      ctx.fillStyle = hasNightVision && nightFactor > 0.25 ? '#fef08a' : '#ffffff';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dark pupil looking toward movement direction
      ctx.fillStyle = CHIBI_INK;
      ctx.beginPath();
      ctx.arc(ex + lookX, ey + lookY, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Tiny sparkle highlight (starlit cyan-gold when Vision >= 25)
      ctx.fillStyle = hasNightVision ? '#38bdf8' : '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lookX - 1, ey + lookY - 1, hasNightVision ? 1.35 : 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Determined cartoon eyebrows from Tier 1+
      if (moodTier >= 1) {
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = moodTier >= 2 ? 2.4 : 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - side * 4.2, ey - 5.2);
        ctx.lineTo(ex + side * 3.8, ey - 2.8);
        ctx.stroke();
      }
    }

    // Minimal cute mouth
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (moodTier === 0) {
      ctx.arc(0, 3.2, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    } else {
      ctx.arc(0, 6.2, 3.2, 1.2 * Math.PI, 1.8 * Math.PI);
    }
    ctx.stroke();

    // Protruding Ivory Saber Fangs for Blood-Stripe Lynx & Crimson Saber-King
    if (hasSaberFangs) {
      ctx.fillStyle = '#fefce8';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 2.2, 4.5);
        ctx.lineTo(side * 4.4, 4.5);
        ctx.lineTo(side * 3.3, 9.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  private renderBeastClaws(
    ctx: CanvasRenderingContext2D,
    form: CreatureForm,
    atkTier: number,
    isHeavyBeetle: boolean,
    isMantis: boolean,
    isAmbushJaws: boolean,
  ): void {
    const scale = atkTier >= 2 ? 1.38 : atkTier >= 1 ? 1.18 : 1.0;
    const lenScale = isMantis ? 1.2 : 1.0;
    const fill =
      form === 'forest-spirit'
        ? '#86efac'
        : form === 'armored-beetle'
          ? '#f59e0b'
          : form === 'swift-mantis'
            ? '#2dd4bf'
            : atkTier >= 2
              ? '#dc2626'
              : atkTier >= 1 || isHeavyBeetle
                ? '#e11d48'
                : '#f97316';

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 16, 8.2);
      ctx.scale(side * scale, scale * lenScale);
      ctx.rotate(-0.22);

      // Curved Forest Beast paw/claw with gleaming slash tips
      ctx.fillStyle = fill;
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.4, 5.2, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Three sharp claw tips (bright crimson/ivory on Lynx, amber on Pangolin)
      ctx.fillStyle = form === 'stag-crab' || atkTier >= 1 ? '#fef3c7' : '#ffffff';
      for (const cy of [-2.8, 0, 2.8]) {
        ctx.beginPath();
        ctx.moveTo(4.2, cy - 1.1);
        ctx.lineTo(8.5, cy + 0.5);
        ctx.lineTo(4.2, cy + 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Golden / lime edge glint on Apex or Ambush Jaws
      if (atkTier >= 2 || isAmbushJaws) {
        ctx.strokeStyle = isAmbushJaws ? '#a3e635' : '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 6.8, -0.6, 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderShieldBubble(ctx: CanvasRenderingContext2D, isBloodTint: boolean): void {
    ctx.save();
    ctx.fillStyle = isBloodTint ? 'rgba(244, 63, 94, 0.1)' : 'rgba(251, 191, 36, 0.11)';
    ctx.strokeStyle = isBloodTint ? 'rgba(251, 113, 133, 0.85)' : 'rgba(253, 224, 71, 0.88)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -1, 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Clean cartoon bubble shine arc
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -1, 30, -Math.PI * 0.78, -Math.PI * 0.56);
    ctx.stroke();
    ctx.restore();
  }
}
