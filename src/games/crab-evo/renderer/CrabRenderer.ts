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
 * Draws dramatically distinct silhouettes & 3-stage progressive growth (10/15/30pt)
 * for Proto-Sprout -> Crimson Saber-Lynx, Aegis Pangolin, Gale Sugar-Glider,
 * Elder Grove-Stag, plus 40pt Dual-Path Hybrid forms and stackable environmental organs.
 */
export class CrabRenderer {
  private alphaBuffer: HTMLCanvasElement | null = null;

  private getAlphaBuffer(): HTMLCanvasElement | null {
    if (this.alphaBuffer) return this.alphaBuffer;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    // Expanded 320x320 (@2x) buffer so 30pt Apex antlers, lion manes & glider wings never clip
    c.width = 320;
    c.height = 320;
    this.alphaBuffer = c;
    return c;
  }

  renderGroundShadow(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    const fly = Math.max(0, Math.min(1, state.flightBlend));
    const form = getCreatureForm(state.stats);
    const dominant = getDominantPath(state.stats);
    const pts = state.stats.pathPoints[dominant];
    const stageScale =
      form === 'proto' ? 0.9 : state.stats.pureMasteryPath ? 1.3 : pts >= 30 ? 1.24 : pts >= 15 ? 1.12 : 1.02;
    ctx.save();
    ctx.translate(state.playerX, state.playerY + 13 * stageScale);
    ctx.fillStyle = fly > 0.01 ? `rgba(20, 38, 22, ${(0.28 - 0.1 * fly).toFixed(3)})` : SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      (22 - 7 * fly) * stageScale,
      (10.5 - 3 * fly) * stageScale,
      0,
      0,
      Math.PI * 2,
    );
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
      ctx.restore();
    }
  }

  renderCrab(ctx: CanvasRenderingContext2D, state: ForestRenderState): void {
    const isStealth = state.stealthTimer > 0;
    const isBlink = state.hitInvuln > 0 && Math.floor(state.hitInvuln * 16) % 2 === 0;
    const targetAlpha = isStealth ? 0.56 : isBlink ? 0.64 : 1;

    if (targetAlpha < 1) {
      const buf = this.getAlphaBuffer();
      const bctx = buf?.getContext('2d');
      if (buf && bctx) {
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.clearRect(0, 0, buf.width, buf.height);
        bctx.save();
        bctx.scale(2, 2);
        bctx.translate(80, 80);
        this.drawCrabLocal(bctx, state);
        bctx.restore();

        ctx.save();
        ctx.translate(state.playerX, state.playerY);
        ctx.globalAlpha = targetAlpha;
        ctx.drawImage(buf, -80, -80, 160, 160);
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
      ? 1.3
      : stageTier === 3
        ? 1.24
        : stageTier === 2
          ? 1.13
          : stageTier === 1
            ? 1.03
            : 0.9;

    const atkTier = getStatTier(stats, 'attack');
    const defTier = getStatTier(stats, 'defense');
    const regenTier = getStatTier(stats, 'regen');
    const isHeavyBeetle = hasSynergy(stats, 'heavy-beetle');
    const isMantis = hasSynergy(stats, 'mantis-raid');
    const isThornSymbiosis = hasSynergy(stats, 'thorn-symbiosis');
    const isPhantomSwarm = hasSynergy(stats, 'phantom-swarm');
    const isVenomStorm = hasSynergy(stats, 'venom-storm');
    const isFusion = Boolean(stats.fusionSkill);

    const maxTier = Math.max(
      atkTier,
      defTier,
      getStatTier(stats, 'moveSpeed'),
      getStatTier(stats, 'friendship'),
      getStatTier(stats, 'attackSpeed'),
      getStatTier(stats, 'attackRange'),
      regenTier,
    );
    const moodTier = stats.isApexSkill || stageTier >= 3 || maxTier >= 2 ? 2 : stageTier >= 2 || maxTier >= 1 ? 1 : 0;

    const squash = Math.sin(state.walkCycle * 1.6 + survivalTime * 4) * 0.04 * (1 - fly);
    const hover = fly > 0.01 ? Math.sin(survivalTime * 9) * 3.5 * fly : 0;
    const flyScale = 1 + 0.12 * fly;
    if (fly > 0.01) {
      ctx.translate(0, -26 * fly + hover);
    }
    ctx.scale((1 + squash) * flyScale * stageScale, (1 - squash) * flyScale * stageScale);
    if (fly > 0.06) {
      ctx.save();
      ctx.globalAlpha *= fly;
      this.renderFlightBreeze(ctx, survivalTime);
      ctx.restore();
    }

    const lean = Math.cos(state.facingAngle) * 0.08;
    ctx.rotate(lean);

    // 1. Overdrive orbiting 4-point sparkle stars (outermost)
    if (stats.overdriveStacks > 0) {
      const starCount = Math.min(4, stats.overdriveStacks + 2);
      ctx.save();
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < starCount; i++) {
        const a = (i * Math.PI * 2) / starCount + survivalTime * 2.2;
        const sx = Math.cos(a) * 38;
        const sy = Math.sin(a) * 33;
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
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 31 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fef9c3';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 35 * pulse, survivalTime * 1.3, survivalTime * 1.3 + Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    } else if (isFusion) {
      ctx.save();
      ctx.strokeStyle =
        stats.fusionSkill === 'heavy-beetle'
          ? 'rgba(251, 191, 36, 0.88)'
          : stats.fusionSkill === 'mantis-raid'
            ? 'rgba(251, 113, 133, 0.88)'
            : stats.fusionSkill === 'thorn-symbiosis'
              ? 'rgba(163, 230, 53, 0.88)'
              : 'rgba(45, 212, 191, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 32, survivalTime * 1.6, survivalTime * 1.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2. Sated Frenzy curved motion arcs
    if (state.frenzyTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.88)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const baseA = survivalTime * 4.2 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, 35, baseA, baseA + 0.55);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Defense Thorn Ring
    if (defTier >= 1 || state.fortressTimer > 0 || (form === 'armored-beetle' && stageTier >= 2)) {
      this.renderThornRing(
        ctx,
        Math.max(defTier, form === 'armored-beetle' && stageTier >= 3 ? 2 : 1),
        isHeavyBeetle || stats.fusionSkill === 'heavy-beetle',
        isVenomStorm || isThornSymbiosis,
        state.fortressTimer > 0,
        survivalTime,
      );
    }

    // 4. Gliding Wings: ALWAYS visible for Gale Sugar-Glider (10pt+), or MoveSpeed 15+, or Moonwing Hybrid
    const showGliderWings =
      form === 'swift-mantis' ||
      hasInsectWings(stats) ||
      stats.fusionSkill === 'phantom-swarm' ||
      stats.fusionSkill === 'mantis-raid';
    if (showGliderWings) {
      const wingTier: 1 | 2 | 3 =
        hasApexWings(stats) || (form === 'swift-mantis' && stageTier >= 3) || isFusion
          ? 3
          : hasInsectWings(stats) || (form === 'swift-mantis' && stageTier >= 2)
            ? 2
            : 1;
      const wingStyle =
        isMantis || stats.fusionSkill === 'mantis-raid'
          ? 'crimson'
          : isPhantomSwarm || stats.fusionSkill === 'phantom-swarm'
            ? 'moon'
            : 'gale';
      this.renderGliderWings(ctx, wingTier, wingStyle, survivalTime);
    }

    // === FORM 0: PROTO-SPROUT (translucent mint jelly hatchling before 10pt evolution) ===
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
        const r = 15.5 + wob;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r * 0.9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.ellipse(-5, -5.5, 5.2, 3, -0.35, 0, Math.PI * 2);
      ctx.fill();

      this.renderProtoAffinityHint(ctx, dominantAffinity, survivalTime);
      this.renderEnvOrgans(ctx, stats, survivalTime);
      this.renderFace(ctx, state.facingAngle, 0, stats.vision >= 25, state.nightFactor, 'proto', 0);

      if (state.barrierShield > 0) {
        this.renderShieldBubble(ctx, stats.statPoints.lifesteal >= 15 && defTier === 0);
      }
      return;
    }

    // === EVOLVED FOREST BEAST SPECIES (4 genuinely distinct animal silhouettes) ===
    const evolvedStage: 1 | 2 | 3 = stageTier === 3 ? 3 : stageTier === 2 ? 2 : 1;
    if (form === 'stag-crab') {
      this.renderCrimsonSaberLynx(ctx, state, evolvedStage, moodTier, isHeavyBeetle || stats.fusionSkill === 'heavy-beetle');
    } else if (form === 'armored-beetle') {
      this.renderAegisPangolin(ctx, state, evolvedStage, moodTier, isThornSymbiosis || stats.fusionSkill === 'thorn-symbiosis');
    } else if (form === 'swift-mantis') {
      this.renderGaleSugarGlider(ctx, state, evolvedStage, moodTier, isMantis || stats.fusionSkill === 'mantis-raid');
    } else {
      this.renderElderGroveStag(ctx, state, evolvedStage, moodTier, isPhantomSwarm || stats.fusionSkill === 'phantom-swarm');
    }

    // Stackable Environmental Adaptation Organs (visible on top of any species!)
    this.renderEnvOrgans(ctx, stats, survivalTime);

    // Cross-path Blossom / Moss sprout for non-stag forms that invested in Forest regen
    if (form !== 'forest-spirit' && (regenTier >= 1 || stats.pathPoints.forest >= 15)) {
      this.renderMossCrown(ctx, regenTier >= 2 || stats.pathPoints.forest >= 30);
    }

    // Apex Golden Crown at 30pt or Apex Skill
    if (stats.isApexSkill || stageTier >= 3) {
      const crownY = form === 'forest-spirit' ? -24 : form === 'stag-crab' ? -24 : -21;
      this.renderApexCrown(ctx, crownY, dominant === 'offense');
    }

    // Glossy Barrier Bubble
    if (state.barrierShield > 0) {
      this.renderShieldBubble(ctx, stats.statPoints.lifesteal >= 15 && defTier === 0);
    }
  }

  /**
   * OFFENSE SPECIES: 緋爪劍齒山貓 (Crimson Saber-Lynx)
   * 10pt 幼爪山貓 -> 15pt 血紋獵貓 (big saber fangs & fiery claws) -> 30pt 緋皇劍齒虎 (blazing lion mane!)
   * 40pt Hybrid (heavy-beetle): 熔甲劍齒戰獅 (golden-obsidian magma shoulder armor!)
   */
  private renderCrimsonSaberLynx(
    ctx: CanvasRenderingContext2D,
    state: ForestRenderState,
    stageTier: 1 | 2 | 3,
    moodTier: number,
    isMoltenLionHybrid: boolean,
  ): void {
    const { stats, survivalTime } = state;
    const wag = Math.sin(survivalTime * 7) * 0.25;
    const backSide = Math.cos(state.facingAngle) >= 0 ? -1 : 1;

    // 1. Agile bobbed predator tail with dark crimson tip
    ctx.save();
    ctx.translate(backSide * 15, 7);
    ctx.rotate(backSide * (0.35 + wag));
    ctx.fillStyle = '#e05a47';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(backSide * 7, -3, 8, 3.6, backSide * -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(backSide * 12, -5.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Hind feline paws
    this.renderSimplePaws(ctx, '#b91c1c', state.walkCycle, stats.statPoints.moveSpeed, 13, 12);

    // 3. Stage 3 (30pt 緋皇劍齒虎): Dramatic blazing spiked lion mane halo!
    if (stageTier >= 3 || isMoltenLionHybrid) {
      ctx.save();
      const spikes = 14;
      ctx.fillStyle = isMoltenLionHybrid ? '#f59e0b' : '#ea580c';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes + Math.sin(survivalTime * 5) * 0.04;
        const r = i % 2 === 0 ? 28.5 : 20.5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r * 0.9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Tall unmistakable triangular Lynx ears with dark tufts
    ctx.save();
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#e05a47';
      ctx.beginPath();
      ctx.moveTo(side * 5, -11);
      ctx.lineTo(side * 15, -27);
      ctx.lineTo(side * 19, -7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dark crimson inner ear
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.moveTo(side * 8.5, -12);
      ctx.lineTo(side * 14, -22.5);
      ctx.lineTo(side * 16, -10);
      ctx.closePath();
      ctx.fill();
      // Sharp black ear-tip lynx tuft
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(side * 15, -26);
      ctx.lineTo(side * 17.5, -30.5);
      ctx.stroke();
      ctx.lineWidth = 2.2;
    }
    ctx.restore();

    // 5. Angular broad-shouldered feline head/body
    ctx.fillStyle = '#e05a47';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-18, -3);
    ctx.quadraticCurveTo(-19, -15, 0, -16);
    ctx.quadraticCurveTo(19, -15, 18, -3);
    ctx.quadraticCurveTo(21, 9, 12, 15);
    ctx.quadraticCurveTo(0, 17, -12, 15);
    ctx.quadraticCurveTo(-21, 9, -18, -3);
    ctx.closePath();
    ctx.fill();

    // Bold crimson tiger stripes & cream chest fur inside body
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(0, 11, 11, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f1d1d';
    // Forehead predator V-stripes
    ctx.fillRect(-2, -16, 4, 6.5);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 15, -6, 6, 2.2, side * 0.3, 0, Math.PI * 2);
      ctx.ellipse(side * 16, 1, 6.5, 2.2, side * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Molten Aegis-Lion hybrid golden armor shoulder plates!
    if (isMoltenLionHybrid) {
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2.0;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 11, 2);
        ctx.lineTo(side * 22, 6);
        ctx.lineTo(side * 17, 14);
        ctx.lineTo(side * 9, 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 6. Fierce feline face + gleaming ivory SABER FANGS (from Stage 2 / 15pt+)
    this.renderFace(
      ctx,
      state.facingAngle,
      Math.max(1, moodTier),
      stats.vision >= 25,
      state.nightFactor,
      'stag-crab',
      stageTier,
    );

    // 7. Forward slashing Crimson Lynx Claws (compact feline slash paws, NOT sideways crab pincers!)
    const clawScale = stageTier >= 3 ? 1.28 : stageTier >= 2 ? 1.14 : 0.96;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 13.5, 11.5);
      ctx.scale(side * clawScale, clawScale);
      ctx.fillStyle = stageTier >= 2 ? '#dc2626' : '#f97316';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 4.2, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Gleaming downward-curved slash blades
      ctx.fillStyle = '#fef3c7';
      for (const cx of [-2.4, 0.4, 3.2]) {
        ctx.beginPath();
        ctx.moveTo(cx - 1, 2.4);
        ctx.lineTo(cx + 1.5, 8.6);
        ctx.lineTo(cx + 1.8, 2.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /**
   * DEFENSE SPECIES: 岩鱗穿山甲 (Aegis Pangolin)
   * 10pt 硬殼幼穿山甲 -> 15pt 棘鱗重甲獸 -> 30pt 黃金不滅泰坦甲獸 (obsidian-gold diamond armor!)
   * 40pt Hybrid (thorn-symbiosis): 古樹棘甲森龜 (blooming emerald vines & rose thorns on rock shell!)
   */
  private renderAegisPangolin(
    ctx: CanvasRenderingContext2D,
    state: ForestRenderState,
    stageTier: 1 | 2 | 3,
    moodTier: number,
    isCanopyTortoiseHybrid: boolean,
  ): void {
    const { stats, survivalTime } = state;
    const isTitan = stageTier >= 3;
    const wag = Math.sin(survivalTime * 4.5) * 0.14;
    const backSide = Math.cos(state.facingAngle) >= 0 ? -1 : 1;

    // 1. Thick broad plated Pangolin Shield-Tail wrapping prominently behind
    ctx.save();
    ctx.translate(backSide * 15, 7);
    ctx.rotate(backSide * (-0.32 + wag));
    ctx.fillStyle = isTitan ? '#1e293b' : '#92400e';
    ctx.strokeStyle = isTitan ? '#fde047' : CHIBI_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.quadraticCurveTo(backSide * 16, -7, backSide * 24, 1);
    ctx.quadraticCurveTo(backSide * 16, 9, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Overlapping armor chevrons on tail
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    for (const tx of [7, 13, 19]) {
      ctx.beginPath();
      ctx.moveTo(backSide * tx, -4);
      ctx.lineTo(backSide * (tx + 2.5), 1);
      ctx.lineTo(backSide * tx, 5.5);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Sturdy armored digging paws tucked underneath
    this.renderSimplePaws(ctx, isTitan ? '#334155' : '#92400e', state.walkCycle, stats.statPoints.moveSpeed, 14, 12.5);

    // 3. Heavy armored Pangolin dome shell (distinct broad flat-bottom turtle/pangolin fortress profile)
    ctx.fillStyle = isTitan ? '#1e293b' : '#d99b26';
    ctx.strokeStyle = isTitan ? '#fde047' : CHIBI_INK;
    ctx.lineWidth = isTitan ? 3.2 : 2.6;
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.quadraticCurveTo(-22, -18, 0, -19);
    ctx.quadraticCurveTo(22, -18, 22, 6);
    ctx.quadraticCurveTo(20, 15, 0, 15);
    ctx.quadraticCurveTo(-20, 15, -22, 6);
    ctx.closePath();
    ctx.fill();

    // Bold high-contrast overlapping diamond rock scales!
    ctx.save();
    ctx.clip();
    const scaleFill = isTitan ? '#334155' : '#b45309';
    const scaleStroke = isTitan ? '#fde047' : '#fef3c7';
    ctx.fillStyle = scaleFill;
    ctx.strokeStyle = scaleStroke;
    ctx.lineWidth = 1.5;
    const rows = [
      { y: -13, xs: [-9, 0, 9] },
      { y: -7, xs: [-14, -5, 5, 14] },
      { y: -1, xs: [-17, 17] },
    ];
    for (const row of rows) {
      for (const ox of row.xs) {
        ctx.beginPath();
        ctx.moveTo(ox, row.y - 4.2);
        ctx.lineTo(ox + 4.8, row.y);
        ctx.lineTo(ox, row.y + 4.4);
        ctx.lineTo(ox - 4.8, row.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    // Warm belly plate under face
    ctx.fillStyle = isTitan ? '#475569' : '#fde68a';
    ctx.beginPath();
    ctx.ellipse(0, 10, 14, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = isTitan ? '#fde047' : '#fbbf24';
    ctx.lineWidth = isTitan ? 4.2 : 3.2;
    ctx.stroke();
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 4. Solid V-shaped Amber Brow Shield + Stage 2/3 Dorsal Spikes
    ctx.fillStyle = isTitan ? '#fde047' : '#f59e0b';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-11, -13);
    ctx.lineTo(0, -24);
    ctx.lineTo(11, -13);
    ctx.lineTo(0, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (stageTier >= 2) {
      // Prominent protruding dorsal scale spikes around upper carapace
      ctx.fillStyle = isTitan ? '#fde047' : '#fbbf24';
      for (const ang of [-2.45, -2.0, -1.14, -0.69]) {
        const bx = Math.cos(ang) * 20;
        const by = Math.sin(ang) * 16;
        const tx = Math.cos(ang) * 28;
        const ty = Math.sin(ang) * 23;
        ctx.beginPath();
        ctx.moveTo(bx - 3, by);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx + 3, by);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Thorn-Canopy Tortoise 40pt hybrid: blooming emerald vines & rose blossoms on the rock shell!
    if (isCanopyTortoiseHybrid) {
      ctx.strokeStyle = '#84cc16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -4, 19, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      for (const [rx, ry] of [
        [-13, -14],
        [0, -19],
        [13, -14],
      ]) {
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(rx, ry, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    this.renderFace(
      ctx,
      state.facingAngle,
      moodTier,
      stats.vision >= 25,
      state.nightFactor,
      'armored-beetle',
      stageTier,
    );
  }

  /**
   * AGILITY SPECIES: 疾翼蒼風飛鼯 (Gale Sugar-Glider)
   * 10pt 輕足林鼬 -> 15pt 蒼風滑翔飛鼯 -> 30pt 皇翼迅雷天鼯
   * 40pt Hybrid (mantis-raid): 赤翼迅雷獵隼 (blazing crimson falcon blade-wings!)
   */
  private renderGaleSugarGlider(
    ctx: CanvasRenderingContext2D,
    state: ForestRenderState,
    stageTier: 1 | 2 | 3,
    moodTier: number,
    isCrimsonFalconHybrid: boolean,
  ): void {
    const { stats, survivalTime } = state;
    const wag = Math.sin(survivalTime * 9) * 0.28;
    const backSide = Math.cos(state.facingAngle) >= 0 ? -1 : 1;

    // 1. Long fluffy wind-striped Sugar-Glider streaming tail!
    ctx.save();
    ctx.translate(backSide * 10, 8);
    ctx.rotate(backSide * (-0.35 + wag));
    ctx.fillStyle = isCrimsonFalconHybrid ? '#fb7185' : '#0ea5e9';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.quadraticCurveTo(backSide * 16, -11, backSide * 29, -2);
    ctx.quadraticCurveTo(backSide * 18, 9, 0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bright aqua/gold speed stripe along tail
    ctx.fillStyle = isCrimsonFalconHybrid ? '#fef08a' : '#99f6e4';
    ctx.beginPath();
    ctx.ellipse(backSide * 18, -1.5, 7, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Nimble small glider hind feet
    this.renderSimplePaws(ctx, '#0f766e', state.walkCycle, stats.statPoints.moveSpeed, 11, 13);

    // 3. HUGE unmistakable round alert Sugar-Glider ears!
    ctx.save();
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      ctx.fillStyle = isCrimsonFalconHybrid ? '#e11d48' : '#2aa198';
      ctx.beginPath();
      ctx.ellipse(side * 14, -14, 7.6, 8.8, side * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isCrimsonFalconHybrid ? '#fecdd3' : '#99f6e4';
      ctx.beginPath();
      ctx.ellipse(side * 14, -14, 4.2, 5.2, side * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. Sleek streamlined teardrop Glider body (noticeably trimmer than Pangolin/Lynx!)
    ctx.fillStyle = isCrimsonFalconHybrid ? '#e11d48' : '#2aa198';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15.5, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sugar-glider signature dark dorsal stripe & bright white-aqua belly
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ccfbf1';
    ctx.beginPath();
    ctx.ellipse(0, 7, 11, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, -12, 3.2, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    // 5. Tiny forepaws tucked along gliding edges
    ctx.fillStyle = '#ccfbf1';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 13.5, 5, 3.8, 2.8, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    this.renderFace(
      ctx,
      state.facingAngle,
      moodTier,
      stats.vision >= 25,
      state.nightFactor,
      'swift-mantis',
      stageTier,
    );
  }

  /**
   * FOREST SPECIES: 古木森靈鹿 (Elder Grove-Stag)
   * 10pt 嫩芽幼鹿 -> 15pt 花冠森靈鹿 -> 30pt 蒼穹古樹鹿王 (giant glowing canopy antlers!)
   * 40pt Hybrid (phantom-swarm): 月影螢翼靈鹿 (moonlight wings + starlit antlers!)
   */
  private renderElderGroveStag(
    ctx: CanvasRenderingContext2D,
    state: ForestRenderState,
    stageTier: 1 | 2 | 3,
    moodTier: number,
    isMoonwingHybrid: boolean,
  ): void {
    const { stats, survivalTime } = state;

    // 1. Delicate brown deer hooves (NO crab pincers!)
    this.renderSimplePaws(ctx, '#78350f', state.walkCycle, stats.statPoints.moveSpeed, 11, 13.5);

    // 2. Gentle lateral leaf-shaped stag ears
    ctx.save();
    ctx.fillStyle = isMoonwingHybrid ? '#2dd4bf' : '#5da649';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.0;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 16.5, -8, 6.8, 3.3, side * -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.ellipse(side * 16.5, -8, 3.6, 1.4, side * -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isMoonwingHybrid ? '#2dd4bf' : '#5da649';
    }
    ctx.restore();

    // 3. TOWERING UNMISTAKABLE BRANCHING STAG ANTLERS (grows dramatically across 10 / 15 / 30pt!)
    this.renderStagAntlers(ctx, stageTier, isMoonwingHybrid, survivalTime);

    // 4. Graceful slender Fawn / Stag body + leaf-moss shoulder mantle
    ctx.fillStyle = isMoonwingHybrid ? '#2dd4bf' : '#5da649';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(0, 1, 16.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cream chest fluff & signature white fawn spots
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#fefce8';
    ctx.beginPath();
    ctx.ellipse(0, 11, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 249, 195, 0.85)';
    for (const [fx, fy] of [
      [-10, -4],
      [10, -4],
      [-12, 2],
      [12, 2],
      [-7, 4],
      [7, 4],
    ]) {
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.stroke();

    // Lush emerald leaf-cape ruff across shoulders
    ctx.fillStyle = '#84cc16';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 12, 8, 6.2, 3.2, side * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    this.renderFace(
      ctx,
      state.facingAngle,
      moodTier,
      stats.vision >= 25,
      state.nightFactor,
      'forest-spirit',
      stageTier,
    );
  }

  private renderStagAntlers(
    ctx: CanvasRenderingContext2D,
    stageTier: 1 | 2 | 3,
    isMoonwingHybrid: boolean,
    t: number,
  ): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const tipY = stageTier >= 3 ? -36 : stageTier >= 2 ? -30 : -24;
    const spreadX = stageTier >= 3 ? 21 : stageTier >= 2 ? 16 : 12;

    // Stage 3 (30pt 蒼穹古樹鹿王): Glowing miniature ancient tree foliage crown behind antlers!
    if (stageTier >= 3) {
      ctx.fillStyle = isMoonwingHybrid ? 'rgba(94, 234, 212, 0.78)' : 'rgba(132, 204, 22, 0.85)';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2.0;
      for (const [cx, cy, r] of [
        [-14, -31, 8.5],
        [0, -35, 10],
        [14, -31, 8.5],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    for (const side of [-1, 1]) {
      // Dark ink outline + warm wood / starlight interior
      for (const pass of [0, 1]) {
        ctx.strokeStyle =
          pass === 0 ? CHIBI_INK : isMoonwingHybrid ? '#e0f2fe' : stageTier >= 3 ? '#fef08a' : '#92400e';
        ctx.lineWidth = pass === 0 ? 6.0 : 3.0;
        ctx.beginPath();
        ctx.moveTo(side * 5, -12);
        ctx.quadraticCurveTo(side * 9, -22, side * spreadX, tipY);
        // Inner tine
        ctx.moveTo(side * 9, -20);
        ctx.lineTo(side * (spreadX * 0.5), tipY + 2);
        if (stageTier >= 2) {
          // Outer tine
          ctx.moveTo(side * 12, -23);
          ctx.lineTo(side * (spreadX + 6), tipY + 7);
        }
        ctx.stroke();
      }

      // Vivid sprout leaves on tips
      ctx.fillStyle = '#84cc16';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(side * (spreadX - 1), tipY + 3, 5.2, 2.7, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Stage 2+ Blossoms & Forest Berries!
      if (stageTier >= 2) {
        ctx.fillStyle = isMoonwingHybrid ? '#bae6fd' : '#f472b6';
        ctx.beginPath();
        ctx.arc(side * (spreadX * 0.55), tipY + 2, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(side * (spreadX * 0.55), tipY + 2, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stage 3 Floating Golden Life Orbs!
      if (stageTier >= 3) {
        const bob = Math.sin(t * 4.5 + side) * 2.5;
        ctx.fillStyle = isMoonwingHybrid ? '#e0f2fe' : '#fef08a';
        ctx.beginPath();
        ctx.arc(side * (spreadX + 4), tipY - 2 + bob, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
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
        ctx.moveTo(side * 6, -12);
        ctx.lineTo(side * 11, -20);
        ctx.lineTo(side * 13, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (affinity === 'defense') {
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.5;
      for (const ox of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(ox, -15);
        ctx.lineTo(ox + 3.4, -11);
        ctx.lineTo(ox, -7.5);
        ctx.lineTo(ox - 3.4, -11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (affinity === 'agility') {
      ctx.fillStyle = '#5eead4';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 12, -12, 5.2, 3.2, side * -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (affinity === 'forest') {
      const sway = Math.sin(t * 4) * 0.16;
      ctx.translate(0, -14);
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

  private renderEnvOrgans(ctx: CanvasRenderingContext2D, stats: CrabStats, t: number): void {
    // 1. Thick Fur (Cold Adapt >= 25: soft translucent downy fur collar; >= 75: subtle frost-tinted sheen)
    if (stats.coldAdapt >= 25) {
      const isMax = stats.coldAdapt >= 75;
      ctx.save();
      ctx.fillStyle = isMax ? 'rgba(224, 242, 254, 0.42)' : 'rgba(248, 250, 252, 0.3)';
      ctx.strokeStyle = isMax ? 'rgba(125, 211, 252, 0.45)' : 'rgba(226, 232, 240, 0.36)';
      ctx.lineWidth = 1.05;
      ctx.lineJoin = 'round';
      // Smooth continuous wispy fur collar hugging lower neck (no bold pearl-like circles)
      ctx.beginPath();
      ctx.moveTo(-13.5, 8.2);
      ctx.quadraticCurveTo(-9, 13.8, -4.5, 11.2);
      ctx.quadraticCurveTo(0, 15.2, 4.5, 11.2);
      ctx.quadraticCurveTo(9, 13.8, 13.5, 8.2);
      ctx.quadraticCurveTo(0, 10.6, -13.5, 8.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Sweat Glands (Heat Adapt >= 25: cooling cyan dewdrops; >= 75: thermoregulating mist halo)
    if (stats.heatAdapt >= 25) {
      const isMax = stats.heatAdapt >= 75;
      ctx.save();
      if (isMax) {
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.62)';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 26, -t * 1.6, -t * 1.6 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const side of [-1, 1]) {
        const bob = Math.sin(t * 4.5 + side) * 1.5;
        const dx = side * 17;
        const dy = -4 + bob;
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(dx, dy - 3.6);
        ctx.quadraticCurveTo(dx + 3, dy + 1, dx, dy + 3);
        ctx.quadraticCurveTo(dx - 3, dy + 1, dx, dy - 3.6);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Smell & Sense (Perception >= 25: twitching luminous sensory whiskers)
    if (stats.perception >= 25) {
      const twitch = Math.sin(t * 7) * 0.14;
      ctx.save();
      ctx.strokeStyle = stats.perception >= 75 ? '#fde047' : '#fef3c7';
      ctx.lineWidth = 1.7;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (const row of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * 12, 2 + row * 2.2);
          ctx.lineTo(side * 24, 1 + row * 5 + side * twitch * 6);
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
    const innerR = 25;
    const outerR = isGold ? 31 : 29;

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
    wingTier: 1 | 2 | 3,
    style: 'gale' | 'crimson' | 'moon',
    t: number,
  ): void {
    const flap = Math.sin(t * (wingTier >= 3 ? 22 : 15)) * 0.18;
    const wLen = wingTier >= 3 ? 21 : wingTier >= 2 ? 17 : 13;
    const wHeight = wingTier >= 3 ? 9.5 : wingTier >= 2 ? 7.8 : 6.0;
    const fill =
      style === 'crimson'
        ? 'rgba(251, 113, 133, 0.78)'
        : style === 'moon'
          ? 'rgba(186, 230, 253, 0.72)'
          : wingTier >= 3
            ? 'rgba(56, 189, 248, 0.74)'
            : 'rgba(153, 246, 228, 0.68)';
    const stroke = wingTier >= 3 ? '#fde047' : CHIBI_INK;

    ctx.save();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 10, -2);
      ctx.rotate(side * (0.28 + flap));

      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(side * (wLen * 0.75), -2, wLen, wHeight, side * -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (wingTier >= 3) {
        ctx.fillStyle =
          style === 'crimson' ? 'rgba(253, 224, 71, 0.65)' : 'rgba(167, 243, 208, 0.68)';
        ctx.beginPath();
        ctx.ellipse(side * 14, 7, 13, 5.8, side * -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private renderSimplePaws(
    ctx: CanvasRenderingContext2D,
    color: string,
    walkCycle: number,
    moveSpeedPts: number,
    spreadX: number,
    baseY: number,
  ): void {
    const stride = 1 + Math.min(0.28, moveSpeedPts * 0.008);
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.0;
    for (const side of [-1, 1]) {
      const swing = Math.sin(walkCycle + (side > 0 ? 0 : Math.PI)) * 3.0 * stride;
      ctx.beginPath();
      ctx.ellipse(side * spreadX, baseY + swing * 0.55, 4.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderMossCrown(ctx: CanvasRenderingContext2D, isBloom: boolean): void {
    ctx.save();
    ctx.translate(0, -17);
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
    ctx.moveTo(-7.5, 3);
    ctx.lineTo(-9, -4.5);
    ctx.lineTo(-3, -0.5);
    ctx.lineTo(0, -7);
    ctx.lineTo(3, -0.5);
    ctx.lineTo(9, -4.5);
    ctx.lineTo(7.5, 3);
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
    form: CreatureForm,
    stageTier: number,
  ): void {
    const lookX = Math.cos(facingAngle) * 1.4;
    const lookY = Math.sin(facingAngle) * 1.1;

    for (const side of [-1, 1]) {
      const ex = side * 6.5;
      const ey = form === 'armored-beetle' ? 0.5 : -1;
      ctx.fillStyle = hasNightVision && nightFactor > 0.25 ? '#fef08a' : '#ffffff';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ex, ey, form === 'swift-mantis' ? 4.8 : 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = CHIBI_INK;
      ctx.beginPath();
      ctx.arc(ex + lookX, ey + lookY, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hasNightVision ? '#38bdf8' : '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lookX - 1, ey + lookY - 1, hasNightVision ? 1.4 : 1.0, 0, Math.PI * 2);
      ctx.fill();

      if (moodTier >= 1 && form !== 'forest-spirit') {
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = moodTier >= 2 ? 2.4 : 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - side * 4.2, ey - 5.0);
        ctx.lineTo(ex + side * 3.8, ey - 2.6);
        ctx.stroke();
      }
    }

    // Species nose & mouth
    if (form === 'stag-crab' || form === 'swift-mantis' || form === 'forest-spirit') {
      ctx.fillStyle = form === 'stag-crab' ? '#7f1d1d' : '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 2.4, form === 'forest-spirit' ? 2.1 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (moodTier === 0 || form === 'forest-spirit') {
      ctx.arc(0, 4.0, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    } else {
      ctx.arc(0, 6.8, 3.2, 1.2 * Math.PI, 1.8 * Math.PI);
    }
    ctx.stroke();

    // Big protruding ivory SABER FANGS for Crimson Saber-Lynx (Stage 2+ / 15pt+)
    if (form === 'stag-crab' && stageTier >= 2) {
      const fangLen = stageTier >= 3 ? 11.8 : 9.6;
      ctx.fillStyle = '#fefce8';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 2.2, 4.8);
        ctx.lineTo(side * 5.0, 4.8);
        ctx.lineTo(side * 3.6, fangLen);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  private renderShieldBubble(ctx: CanvasRenderingContext2D, isBloodTint: boolean): void {
    ctx.save();
    ctx.fillStyle = isBloodTint ? 'rgba(244, 63, 94, 0.1)' : 'rgba(251, 191, 36, 0.11)';
    ctx.strokeStyle = isBloodTint ? 'rgba(251, 113, 133, 0.85)' : 'rgba(253, 224, 71, 0.88)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -1, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -1, 29, -Math.PI * 0.78, -Math.PI * 0.56);
    ctx.stroke();
    ctx.restore();
  }
}
