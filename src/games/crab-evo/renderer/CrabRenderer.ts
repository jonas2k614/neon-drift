import {
  PATH_COLORS,
  getCreatureForm,
  getDominantPath,
  getStatTier,
  hasApexWings,
  hasInsectWings,
  hasSynergy,
} from '../evolution';
import type { Afterimage } from '../types';
import { CHIBI_INK, SHADOW_COLOR } from './types';
import type { ForestRenderState } from './types';

const CHIBI_SHELL_COLORS = {
  offense: '#ea5a47',
  defense: '#e8a82e',
  agility: '#2db5aa',
  forest: '#60b84b',
} as const;

/**
 * Minimalist Q-style Chibi Monster Hero renderer.
 * Supports proto-organism -> 4 species morphing, 12-stat organs, fusion aura,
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
      ctx.arc(-16, 6, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(16, 6, 7, 0, Math.PI * 2);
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
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.75)';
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
      this.renderThornRing(ctx, defTier, isHeavyBeetle, isVenomStorm, state.fortressTimer > 0, survivalTime);
    }

    // 4. Agility Insect Wings
    if (hasInsectWings(stats)) {
      this.renderWings(ctx, hasApexWings(stats), survivalTime);
    }

    // === PROTO-ORGANISM FORM (cute wobbling Q-style slime before 15pt species morph) ===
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

      this.renderFace(ctx, state.facingAngle, 0);
      if (state.barrierShield > 0) {
        this.renderShieldBubble(ctx, stats.statPoints.lifesteal >= 15 && defTier === 0);
      }
      return;
    }

    // === EVOLVED SPECIES FORMS (stag-crab / armored-beetle / swift-mantis / forest-spirit) ===
    // 5. Six minimalist curved chibi legs
    this.renderLegs(ctx, shellColor, state.walkCycle, stats.statPoints.moveSpeed);

    // 5b. Species silhouette crest (Beetle front horn or Mantis antennae)
    if (form === 'armored-beetle') {
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -13);
      ctx.lineTo(0, -24);
      ctx.lineTo(4, -13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (form === 'swift-mantis') {
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 6, -13);
        ctx.quadraticCurveTo(side * 12, -22, side * 16, -19);
        ctx.stroke();
      }
    }

    // 6. Plump cel-shaded carapace
    ctx.fillStyle = shellColor;
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft bottom cel-shadow & clean top-left gloss inside shell
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 30, 22, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 11, 20, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-6.5, -7.5, 6, 3.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp carapace outline (+ golden armor trim at Defense >= 15)
    if (defTier >= 1 || form === 'armored-beetle') {
      ctx.strokeStyle = defTier >= 2 ? '#fde047' : '#fbbf24';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 7. Forest Moss / Blossom Crown + Apex Mini Crown
    const hasMoss = form === 'forest-spirit' || regenTier >= 1 || stats.pathPoints.forest >= 15;
    if (hasMoss) {
      this.renderMossCrown(ctx, regenTier >= 2 || stats.pathPoints.forest >= 30);
    }
    if (stats.isApexSkill || atkTier >= 2) {
      this.renderApexCrown(ctx, hasMoss ? -21 : -15, dominant === 'offense');
    }

    // 8. Expressive Q-style Eyes & Mouth
    this.renderFace(ctx, state.facingAngle, moodTier);

    // 9. Front-lower Q-style Pincers / Scythes
    this.renderPincers(ctx, atkTier, isHeavyBeetle, isMantis || form === 'swift-mantis', isAmbushJaws);

    // 10. Glossy Amber Barrier Bubble
    if (state.barrierShield > 0) {
      this.renderShieldBubble(ctx, stats.statPoints.lifesteal >= 15 && defTier === 0);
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
      ctx.arc(side * 22, 6 + shift * 0.3, 10, side > 0 ? -0.4 : Math.PI - 0.8, side > 0 ? 0.8 : Math.PI + 0.4);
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

  private renderWings(ctx: CanvasRenderingContext2D, apexWings: boolean, t: number): void {
    const flap = Math.sin(t * (apexWings ? 26 : 20)) * 0.22;
    ctx.save();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 7, -10);
      ctx.rotate(side * (0.55 + flap));

      // Primary wing
      ctx.fillStyle = apexWings ? 'rgba(56, 189, 248, 0.62)' : 'rgba(217, 249, 157, 0.62)';
      ctx.strokeStyle = apexWings ? '#fde047' : CHIBI_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(side * (apexWings ? 15 : 12), -6, apexWings ? 16 : 13, apexWings ? 7.5 : 6, side * -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Secondary lower wing for 30pt Apex dragonfly look
      if (apexWings) {
        ctx.fillStyle = 'rgba(167, 243, 208, 0.55)';
        ctx.beginPath();
        ctx.ellipse(side * 12, 2, 11, 5, side * -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private renderLegs(
    ctx: CanvasRenderingContext2D,
    shellColor: string,
    walkCycle: number,
    moveSpeedPts: number,
  ): void {
    const stretch = 1 + Math.min(0.28, moveSpeedPts * 0.008);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const baseY = -3 + i * 5.5;
        const swing = Math.sin(walkCycle + i * 1.4 + (side > 0 ? 0 : Math.PI)) * 3.2;
        const midX = side * (20 * stretch);
        const midY = baseY - 2 + swing * 0.5;
        const tipX = side * (24 * stretch);
        const tipY = baseY + 3 + swing;

        // Clean thick ink outline + colored inner core
        ctx.beginPath();
        ctx.moveTo(side * 13, baseY);
        ctx.lineTo(midX, midY);
        ctx.lineTo(tipX, tipY);
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 5.4;
        ctx.stroke();
        ctx.strokeStyle = shellColor;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private renderMossCrown(ctx: CanvasRenderingContext2D, isBloom: boolean): void {
    ctx.save();
    ctx.translate(0, -14);
    ctx.fillStyle = '#84cc16';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.8;

    // Two clean cute sprout leaves
    ctx.beginPath();
    ctx.ellipse(-6, 1, 6.5, 3.6, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(6, 1, 6.5, 3.6, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isBloom) {
      // Minimalist cute 5-petal blossom at center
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

  private renderFace(ctx: CanvasRenderingContext2D, facingAngle: number, moodTier: number): void {
    const lookX = Math.cos(facingAngle) * 1.4;
    const lookY = Math.sin(facingAngle) * 1.1;

    // Big glossy cartoon eyes
    for (const side of [-1, 1]) {
      const ex = side * 6.8;
      const ey = -1;
      ctx.fillStyle = '#ffffff';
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

      // Tiny white sparkle highlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lookX - 1, ey + lookY - 1, 1.0, 0, Math.PI * 2);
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
  }

  private renderPincers(
    ctx: CanvasRenderingContext2D,
    atkTier: number,
    isHeavyBeetle: boolean,
    isMantis: boolean,
    isAmbushJaws: boolean,
  ): void {
    const scale = atkTier >= 2 ? 1.42 : atkTier >= 1 ? 1.22 : 1.0;
    const lenScale = isMantis ? 1.24 : 1.0;
    const fill = atkTier >= 2 ? '#dc2626' : atkTier >= 1 || isHeavyBeetle ? '#e11d48' : '#f97316';

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 16.5, 8.5);
      ctx.scale(side * scale, scale * lenScale);
      ctx.rotate(-0.25);

      // Plump rounded cartoon crab claw with clean V-notch
      ctx.fillStyle = fill;
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0.35, Math.PI * 1.82);
      ctx.lineTo(0.8, 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Simple gloss dot on claw
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.beginPath();
      ctx.ellipse(-2.2, -2.5, 2.2, 1.3, -0.4, 0, Math.PI * 2);
      ctx.fill();

      // Golden / lime edge glint on Apex or Ambush Jaws
      if (atkTier >= 2 || isAmbushJaws) {
        ctx.strokeStyle = isAmbushJaws ? '#a3e635' : '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 7.2, 0.75, Math.PI * 1.55);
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
