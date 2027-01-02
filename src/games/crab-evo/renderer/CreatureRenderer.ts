import { hasSynergy, isHerbivoreKind } from '../evolution';
import type { CrabStats, Enemy, ForestAlly, MossDecoy } from '../types';
import {
  drawFittedSprite,
  getLoadedSprite,
  resolveEnemySpriteKey,
  resolvePlayerSpriteKey,
} from './SpriteBank';
import { CHIBI_INK, SHADOW_COLOR } from './types';

/**
 * HD Q-style 32-bit pixel sprite renderer (with procedural chibi vector fallback)
 * for all carnivores, herbivores, biome guardians, 3 bosses, forest allies, and moss decoys.
 */
export class CreatureRenderer {
  renderEnemyShadow(ctx: CanvasRenderingContext2D, e: Enemy): void {
    const r = e.radius;
    const isAir = e.kind === 'hornet';
    ctx.save();
    ctx.translate(e.x, e.y + (isAir ? r * 1.15 : r * 0.72));
    ctx.fillStyle = isAir ? 'rgba(20, 38, 22, 0.22)' : SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.98, r * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  renderEnemy(ctx: CanvasRenderingContext2D, e: Enemy, survivalTime: number): void {
    ctx.save();
    ctx.translate(e.x, e.y);

    const bob = Math.sin(e.wobble) * 1.8;
    const sx = 1 + Math.sin(e.wobble) * 0.05;
    const sy = 1 - Math.sin(e.wobble) * 0.05;
    const facingLeft = e.vx < -5;
    const isHit = e.hitFlash > 0.22;
    const herbivore = e.diet === 'herbivore' || isHerbivoreKind(e.kind);

    if (herbivore) {
      // Soft peaceful mint ring distinguishes herbivores at a glance
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, e.radius * 0.55, e.radius * 1.05, e.radius * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Status aura ring beneath/around snared, stunned, sleeping, chilled, marked, vulnerable, or pacified foes
    const isSnared = (e.snareTimer ?? 0) > 0;
    const isStunned = (e.stunTimer ?? 0) > 0;
    const isAsleep = (e.sleepTimer ?? 0) > 0;
    const isChilled = (e.chillTimer ?? 0) > 0;
    if (isSnared) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, bob + 3, e.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🪤', 0, -e.radius - 7);
    } else if (isStunned) {
      const spin = survivalTime * 7 + e.id;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, bob, e.radius + 5, spin, spin + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💫', 0, -e.radius - 7);
    } else if (isAsleep) {
      const zFloat = Math.sin(survivalTime * 4.5 + e.id) * 3.5;
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, bob, e.radius + 5, survivalTime * 1.4, survivalTime * 1.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ddd6fe';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💤', 0, -e.radius - 7 + zFloat);
    } else if (isChilled) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.arc(0, bob, e.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('❄️', 0, -e.radius - 7);
    } else if (herbivore && e.fleeing) {
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('❗', 0, -e.radius - 8);
    } else if (e.pacified) {
      ctx.fillStyle = '#86efac';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💚', 0, -e.radius - 6);
    } else if (e.markedTimer > 0 || e.vulnerableTimer > 0) {
      ctx.strokeStyle = e.markedTimer > 0 ? '#a3e635' : '#ef4444';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, bob, e.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    const hdSprite = getLoadedSprite(resolveEnemySpriteKey(e.kind, e.bossTier));
    if (hdSprite) {
      ctx.save();
      ctx.translate(0, bob);
      if (e.kind === 'elite-venom') {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.62)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'ice-guardian' || e.kind === 'fire-guardian') {
        ctx.strokeStyle =
          e.kind === 'ice-guardian' ? 'rgba(56, 189, 248, 0.58)' : 'rgba(251, 146, 60, 0.58)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 2, e.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.rotate(Math.sin(e.wobble) * (e.kind === 'hornet' ? 0.08 : 0.045));
      ctx.scale(sx, sy);
      const targetSize = e.radius * (e.kind === 'boss' ? 2.4 : 2.3);
      drawFittedSprite(ctx, hdSprite, targetSize, facingLeft);
      if (isHit) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.72;
        drawFittedSprite(ctx, hdSprite, targetSize, facingLeft);
        ctx.restore();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(0, bob);
      ctx.scale(facingLeft ? -sx : sx, sy);

      if (e.kind === 'mite' || e.kind === 'forest-rabbit' || e.kind === 'moss-tortoise') {
        this.drawMite(ctx, e.radius, isHit);
      } else if (e.kind === 'hornet') {
        this.drawHornet(ctx, e.radius, isHit, survivalTime);
      } else if (e.kind === 'beetle-brute') {
        this.drawBeetleBrute(ctx, e.radius, isHit);
      } else if (e.kind === 'elite-venom') {
        this.drawEliteVenom(ctx, e.radius, isHit, survivalTime);
      } else if (e.kind === 'ice-guardian') {
        this.drawBiomeGuardian(ctx, e.radius, isHit, true);
      } else if (e.kind === 'fire-guardian') {
        this.drawBiomeGuardian(ctx, e.radius, isHit, false);
      } else if (e.bossTier === 1) {
        this.drawBossMireLeviathan(ctx, e.radius, isHit);
      } else if (e.bossTier === 2) {
        this.drawBossVenomMatriarch(ctx, e.radius, isHit, survivalTime);
      } else {
        this.drawBossCanopyTyrant(ctx, e.radius, isHit, survivalTime);
      }

      ctx.restore();
    }

    // Clean rounded HP bar for Brute / Elite / Biome Guardian / Boss
    if (
      e.kind === 'beetle-brute' ||
      e.kind === 'elite-venom' ||
      e.kind === 'ice-guardian' ||
      e.kind === 'fire-guardian' ||
      e.kind === 'boss'
    ) {
      const bw = Math.max(30, e.radius * 1.65);
      const bh = e.kind === 'boss' ? 6 : 5;
      const by = -e.radius - 13;
      ctx.fillStyle = 'rgba(20, 30, 22, 0.72)';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-bw * 0.5, by, bw, bh, 3);
      ctx.fill();
      ctx.stroke();

      const ratio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
      ctx.fillStyle =
        e.kind === 'boss'
          ? '#f59e0b'
          : e.kind === 'ice-guardian'
            ? '#38bdf8'
            : e.kind === 'fire-guardian'
              ? '#f97316'
              : e.kind === 'elite-venom'
                ? '#34d399'
                : '#ef4444';
      if (ratio > 0) {
        ctx.beginPath();
        ctx.roundRect(-bw * 0.5 + 1, by + 1, Math.max(2, (bw - 2) * ratio), bh - 2, 2);
        ctx.fill();
      }
    }

    // On-field Forest peaceful calming progress ring (3/6/9m Boss & 1:30 Elite)
    if ((e.kind === 'boss' || e.kind === 'elite-venom') && (e.peaceProgress ?? 0) > 0.01) {
      const targetSec = e.kind === 'boss' ? 4.5 : 3.0;
      const pct = Math.max(0, Math.min(1, (e.peaceProgress ?? 0) / targetSec));
      const ringR = e.radius + 10;
      ctx.save();
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawBiomeGuardian(
    ctx: CanvasRenderingContext2D,
    r: number,
    isHit: boolean,
    isIce: boolean,
  ): void {
    // Elemental crystal/horn crown
    ctx.fillStyle = isHit ? '#ffffff' : isIce ? '#bae6fd' : '#fde047';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.4;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * r * 0.35, -r * 0.55);
      ctx.lineTo(dir * r * 0.95, -r * 1.05);
      ctx.lineTo(dir * r * 0.7, -r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Armored body
    ctx.fillStyle = isHit ? '#ffffff' : isIce ? '#0284c7' : '#c2410c';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner frost/lava carapace plate
    ctx.fillStyle = isHit ? '#ffffff' : isIce ? '#7dd3fc' : '#fb923c';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.08, r * 0.68, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing fierce eyes
    ctx.fillStyle = isIce ? '#f0f9ff' : '#fef08a';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.14, r * 0.16, 0, Math.PI * 2);
    ctx.arc(r * 0.28, -r * 0.14, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CHIBI_INK;
    ctx.beginPath();
    ctx.arc(-r * 0.26, -r * 0.14, r * 0.08, 0, Math.PI * 2);
    ctx.arc(r * 0.26, -r * 0.14, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawMite(ctx: CanvasRenderingContext2D, r: number, isHit: boolean): void {
    // Cute round moss puffball with 2 tiny leaf antennae
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -r * 0.7);
    ctx.lineTo(-7, -r * 1.15);
    ctx.moveTo(4, -r * 0.7);
    ctx.lineTo(7, -r * 1.15);
    ctx.stroke();

    ctx.fillStyle = isHit ? '#ffffff' : '#65a30d';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cel highlight
    if (!isHit) {
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.3, r * 0.35, r * 0.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawSimpleEyes(ctx, r * 0.28, -r * 0.05, 3.1, '#ffffff', false);
  }

  private drawHornet(ctx: CanvasRenderingContext2D, r: number, isHit: boolean, t: number): void {
    const flap = Math.sin(t * 36) * 0.32;

    // Translucent flapping wings on back
    ctx.save();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.75)';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.6;
    ctx.save();
    ctx.translate(-3, -r * 0.65);
    ctx.rotate(-0.45 + flap);
    ctx.beginPath();
    ctx.ellipse(-4, -4, r * 0.65, r * 0.34, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Tiny sharp stinger at back-left
    ctx.fillStyle = CHIBI_INK;
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, 1);
    ctx.lineTo(-r * 1.45, 3);
    ctx.lineTo(-r * 0.85, 5);
    ctx.closePath();
    ctx.fill();

    // Plump oval yellow body
    ctx.fillStyle = isHit ? '#ffffff' : '#facc15';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.1, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2 crisp dark-brown stripes clipped inside body
    if (!isHit) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.8, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#292524';
      ctx.fillRect(-r * 0.65, -r, r * 0.3, r * 2);
      ctx.fillRect(-r * 0.12, -r, r * 0.28, r * 2);
      ctx.restore();
    }

    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.1, r * 0.85, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Fierce cute eyes near front-right
    this.drawSimpleEyes(ctx, r * 0.22, -r * 0.12, 2.7, '#ffffff', true, r * 0.45);
  }

  private drawBeetleBrute(ctx: CanvasRenderingContext2D, r: number, isHit: boolean): void {
    // Bold curved front rhino horn (facing right)
    ctx.fillStyle = isHit ? '#ffffff' : '#9333ea';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(r * 0.65, -3);
    ctx.quadraticCurveTo(r * 1.35, -3, r * 1.25, -r * 0.65);
    ctx.quadraticCurveTo(r * 0.95, -2, r * 0.72, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chunky purple rounded carapace
    ctx.fillStyle = isHit ? '#ffffff' : '#6b21a8';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!isHit) {
      // Subtle gloss + shell seam
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, -r * 0.32, r * 0.38, r * 0.18, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(30, 43, 31, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, 0);
      ctx.lineTo(r * 0.22, 0);
      ctx.stroke();
    }

    this.drawSimpleEyes(ctx, r * 0.16, 0, 3.0, '#fef08a', true, r * 0.28);
  }

  private drawEliteVenom(ctx: CanvasRenderingContext2D, r: number, isHit: boolean, t: number): void {
    const pulse = 1 + Math.sin(t * 7) * 0.12;

    // Subtle emerald glow ring
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.stroke();

    // Horn
    ctx.fillStyle = isHit ? '#ffffff' : '#4ade80';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(r * 0.7, -4);
    ctx.lineTo(r * 1.28, -9);
    ctx.lineTo(r * 0.8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Plump emerald beetle shell
    ctx.fillStyle = isHit ? '#ffffff' : '#059669';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3 glowing lime poison sacs on back
    if (!isHit) {
      const sacs = [
        { x: -r * 0.42, y: -r * 0.2, s: 5.2 },
        { x: -r * 0.18, y: r * 0.28, s: 4.4 },
        { x: -r * 0.02, y: -r * 0.36, s: 4.0 },
      ];
      for (const sac of sacs) {
        ctx.fillStyle = '#a3e635';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sac.x, sac.y, sac.s * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    this.drawSimpleEyes(ctx, r * 0.17, 0, 3.3, '#fde047', true, r * 0.3);
  }

  private drawBossMireLeviathan(ctx: CanvasRenderingContext2D, r: number, isHit: boolean): void {
    // 3:00 森海巨顎領主 — Chunky terracotta armored jaw monster
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.8;

    // Main heavy plated carapace first
    ctx.fillStyle = isHit ? '#ffffff' : '#9a3412';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2 clean armor ridge arcs + gloss
    if (!isHit) {
      ctx.fillStyle = '#c2410c';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.28, r * 0.62, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -r * 0.15, r * 0.64, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    }

    // Twin oversized curved front mandibles IN FRONT of body so silhouette reads unmistakably!
    ctx.fillStyle = isHit ? '#ffffff' : '#ea580c';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.6;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.56, r * 0.62);
      ctx.scale(side, 1);
      ctx.rotate(-0.2);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0.35, Math.PI * 1.8);
      ctx.lineTo(1, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    this.drawSimpleEyes(ctx, r * 0.34, -r * 0.04, 5.4, '#fde047', true);
  }

  private drawBossVenomMatriarch(
    ctx: CanvasRenderingContext2D,
    r: number,
    isHit: boolean,
    t: number,
  ): void {
    // 6:00 毒霧棘皇蛛 — Plump deep-violet chibi spider queen
    ctx.lineCap = 'round';

    // 4 clean curved cartoon spider legs per side
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const a = -0.7 + i * 0.45 + Math.sin(t * 7 + i) * 0.08;
        ctx.beginPath();
        ctx.moveTo(side * r * 0.55, (i - 1.5) * 9);
        ctx.quadraticCurveTo(
          side * r * 1.15,
          (i - 1.5) * 12 - 6,
          side * r * 1.28,
          (i - 1.5) * 14 + Math.sin(a) * 6,
        );
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 5.5;
        ctx.stroke();
        ctx.strokeStyle = isHit ? '#ffffff' : '#7e22ce';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
    }

    // Round violet body
    ctx.fillStyle = isHit ? '#ffffff' : '#581c87';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.94, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing lavender poison spots on back
    if (!isHit) {
      ctx.fillStyle = '#c084fc';
      const spots = [
        { x: -r * 0.3, y: -r * 0.36, s: 5.5 },
        { x: r * 0.28, y: -r * 0.34, s: 4.5 },
        { x: 0, y: -r * 0.52, s: 4 },
      ];
      for (const sp of spots) {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Spider queen eyes (2 main glowing eyes + 2 cute outer mini-eyes)
    this.drawSimpleEyes(ctx, r * 0.26, r * 0.18, 5.0, '#f0abfc', true);
    ctx.fillStyle = '#f0abfc';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * r * 0.52, r * 0.22, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawBossCanopyTyrant(
    ctx: CanvasRenderingContext2D,
    r: number,
    isHit: boolean,
    t: number,
  ): void {
    // 9:00 蒼穹古樹暴君 — Ancient bark beetle king with moss shoulders, amber core & gold crown
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.8;

    // Antler branches
    ctx.fillStyle = isHit ? '#ffffff' : '#78350f';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.45, -r * 0.55);
      ctx.lineTo(side * r * 0.95, -r * 1.1);
      ctx.lineTo(side * r * 0.65, -r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Woody bark main torso
    ctx.fillStyle = isHit ? '#ffffff' : '#6c4923';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!isHit) {
      // Moss shoulder tufts placed cleanly at outer shoulders (separate paths so no line crosses face!)
      ctx.fillStyle = '#65a30d';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * r * 0.84, -r * 0.08, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Glowing pulsing amber core on chest
      const coreR = r * (0.22 + Math.sin(t * 5) * 0.03);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, r * 0.38, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(-2, r * 0.34, coreR * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Golden Crown on top
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-14, -r * 0.72);
    ctx.lineTo(-16, -r * 1.08);
    ctx.lineTo(-6, -r * 0.88);
    ctx.lineTo(0, -r * 1.18);
    ctx.lineTo(6, -r * 0.88);
    ctx.lineTo(16, -r * 1.08);
    ctx.lineTo(14, -r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    this.drawSimpleEyes(ctx, r * 0.3, -r * 0.14, 5.4, '#fde047', true);
  }

  private drawSimpleEyes(
    ctx: CanvasRenderingContext2D,
    spacing: number,
    cy: number,
    eyeR: number,
    sclera: string,
    angryBrows: boolean,
    centerOffsetX = 0,
  ): void {
    for (const side of [-1, 1]) {
      const ex = centerOffsetX + side * spacing;
      ctx.fillStyle = sclera;
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, cy, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp dark pupil centered nicely with tiny white sparkle
      const px = ex + (centerOffsetX > 0 ? eyeR * 0.18 : 0);
      ctx.fillStyle = CHIBI_INK;
      ctx.beginPath();
      ctx.arc(px, cy + eyeR * 0.05, eyeR * 0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - eyeR * 0.22, cy - eyeR * 0.2, Math.max(0.9, eyeR * 0.22), 0, Math.PI * 2);
      ctx.fill();

      // Angry V-eyebrows drawn cleanly ABOVE the eye top so they never clip pupils!
      if (angryBrows) {
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = Math.max(1.8, eyeR * 0.42);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - side * eyeR * 0.85, cy - eyeR * 1.38);
        ctx.lineTo(ex + side * eyeR * 0.9, cy - eyeR * 0.92);
        ctx.stroke();
      }
    }
  }

  renderAlly(
    ctx: CanvasRenderingContext2D,
    ally: ForestAlly,
    stats: CrabStats,
    survivalTime: number,
  ): void {
    const thornSymbiosis = hasSynergy(stats, 'thorn-symbiosis');
    const hover = Math.sin(survivalTime * 8 + ally.id) * 1.8;

    ctx.save();
    ctx.translate(ally.x, ally.y);

    // Contact shadow
    ctx.fillStyle = 'rgba(20, 38, 22, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, ally.radius + 3, ally.radius * 0.85, ally.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, hover);

    if (thornSymbiosis) {
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 + survivalTime * 3;
        const r = k % 2 === 0 ? ally.radius + 5 : ally.radius + 1;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
    }

    const hdAlly = getLoadedSprite('forest-ally');
    if (hdAlly) {
      if (ally.elite) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ally.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawFittedSprite(ctx, hdAlly, Math.max(24, ally.radius * 2.55), Math.sin(survivalTime * 1.8 + ally.id) < 0);
    } else {
      // Mini flapping wings
      ctx.fillStyle = 'rgba(236, 253, 245, 0.72)';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(
          side * (ally.radius * 0.72),
          -ally.radius * 0.55,
          5,
          2.8,
          side * 0.45,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
      }

      // Cute round chibi beetle buddy body
      ctx.fillStyle = ally.tint;
      ctx.strokeStyle = ally.elite ? '#fde047' : CHIBI_INK;
      ctx.lineWidth = ally.elite ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, ally.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute dot eyes
      ctx.fillStyle = CHIBI_INK;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 3, -1, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  renderMossDecoy(ctx: CanvasRenderingContext2D, decoy: MossDecoy, stats?: CrabStats): void {
    const ratio = Math.max(0.28, decoy.life / decoy.maxLife);
    ctx.save();
    ctx.translate(decoy.x, decoy.y);
    ctx.globalAlpha = ratio * 0.85;

    // Shadow
    ctx.fillStyle = SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing emerald taunt-decoy ground ring
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 2, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const hdClone = getLoadedSprite(stats ? resolvePlayerSpriteKey(stats) : 'proto');
    if (hdClone) {
      drawFittedSprite(ctx, hdClone, 42, false);
      // Translucent emerald leaf-mirage tint ring + friendly decoy icon
      ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#bbf7d0';
      ctx.fillText('🌿', 0, -23);
    } else {
      // Cute leafy decoy substitute doll
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Twin sprout ears
      ctx.fillStyle = '#84cc16';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 5, -12, 4.5, 2.5, side * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Smiling ^_^ eyes so player immediately recognizes friendly taunt decoy
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-5, -1, 2.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5, -1, 2.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }

    ctx.restore();
  }
}
