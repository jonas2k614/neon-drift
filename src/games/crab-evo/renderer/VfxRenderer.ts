import type { JoystickVisualState } from '../../../engine';
import type {
  BossTelegraph,
  FloatingNum,
  LightningStrike,
  Projectile,
  SlashEffect,
} from '../types';
import { CHIBI_INK } from './types';

/**
 * Renders Q-style combat VFX: telegraphs, lightning strikes, tapered crescent slashes,
 * distinct projectiles, crisp outlined damage numbers, edge arrows, and joystick.
 */
export class VfxRenderer {
  renderLightningWarnings(
    ctx: CanvasRenderingContext2D,
    strikes: LightningStrike[],
    t: number,
  ): void {
    for (const st of strikes) {
      if (st.struck) {
        // Brief charred scorch mark after impact
        const fade = Math.max(0, st.flashLife / 0.45);
        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.fillStyle = `rgba(15, 23, 42, ${(0.38 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, st.radius * 0.68, st.radius * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }
      const progress = Math.max(0, Math.min(1, 1 - st.timer / Math.max(0.1, st.duration)));
      const almost = st.timer <= 0.25;
      ctx.save();
      ctx.translate(st.x, st.y);

      // Outer crackling thunder circle
      ctx.fillStyle = almost ? 'rgba(250, 204, 21, 0.26)' : 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, st.radius, 0, Math.PI * 2);
      ctx.fill();

      // Expanding inner charge circle filling up to strike moment
      ctx.fillStyle = almost ? 'rgba(254, 240, 138, 0.46)' : 'rgba(125, 211, 252, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, st.radius * progress, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = almost ? '#fef08a' : '#38bdf8';
      ctx.lineWidth = almost ? 3.4 : 2.3;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, st.radius, t * 2.4, t * 2.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Static spark icon in center
      ctx.fillStyle = almost ? '#fef08a' : '#e0f2fe';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', 0, Math.sin(t * 14 + st.id) * 2);
      ctx.restore();
    }
  }

  renderLightningBolts(ctx: CanvasRenderingContext2D, strikes: LightningStrike[]): void {
    for (const st of strikes) {
      if (!st.struck || st.flashLife <= 0) continue;
      const alpha = Math.max(0, Math.min(1, st.flashLife / 0.45));
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.globalAlpha = alpha;

      // Ground electric burst ring
      const ringR = st.radius * (1.12 - alpha * 0.2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 7 * alpha + 2;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(254, 249, 195, 0.52)';
      ctx.beginPath();
      ctx.arc(0, 0, st.radius * 0.55 * alpha, 0, Math.PI * 2);
      ctx.fill();

      // Dramatic jagged sky-to-ground lightning bolt
      const seed = st.id * 17;
      const pts: Array<[number, number]> = [
        [((seed % 11) - 5) * 4, -360],
        [(((seed + 3) % 9) - 4) * 7, -270],
        [(((seed + 7) % 11) - 5) * 8, -190],
        [(((seed + 2) % 9) - 4) * 7, -110],
        [(((seed + 5) % 7) - 3) * 5, -45],
        [0, 0],
      ];
      // Outer cyan-blue electric glow
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 10 * alpha + 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();

      // Bright white-gold core bolt
      ctx.strokeStyle = '#fefce8';
      ctx.lineWidth = 3.8 * alpha + 1;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      ctx.restore();
    }
  }

  renderBossTelegraphs(ctx: CanvasRenderingContext2D, telegraphs: BossTelegraph[]): void {
    for (const tg of telegraphs) {
      const progress = Math.max(0, Math.min(1, 1 - tg.timer / tg.duration));
      const almostHit = tg.timer <= 0.16;
      const isPoison = tg.kind === 'ring' && tg.bossTier === 2;
      const rgb = isPoison ? '168, 85, 247' : '239, 68, 68';
      const borderColor = almostHit ? '#fef9c3' : `rgba(${rgb}, 0.95)`;

      ctx.save();
      ctx.translate(tg.x, tg.y);
      ctx.rotate(tg.angle);

      if (tg.kind === 'charge') {
        ctx.fillStyle = `rgba(${rgb}, 0.2)`;
        ctx.fillRect(0, -tg.width * 0.5, tg.length, tg.width);
        ctx.fillStyle = `rgba(${rgb}, ${almostHit ? 0.58 : 0.42})`;
        ctx.fillRect(0, -tg.width * 0.5, tg.length * progress, tg.width);
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = almostHit ? 3.5 : 2.6;
        ctx.setLineDash([10, 6]);
        ctx.strokeRect(0, -tg.width * 0.5, tg.length, tg.width);
        ctx.setLineDash([]);
      } else if (tg.kind === 'cone') {
        ctx.fillStyle = `rgba(${rgb}, 0.2)`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, tg.length, -tg.width, tg.width);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = `rgba(${rgb}, ${almostHit ? 0.58 : 0.44})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, tg.length * progress, -tg.width, tg.width);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = borderColor;
        ctx.lineWidth = almostHit ? 3.5 : 2.6;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, tg.length, -tg.width, tg.width);
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (tg.kind === 'ring') {
        ctx.fillStyle = `rgba(${rgb}, 0.18)`;
        ctx.beginPath();
        ctx.arc(0, 0, tg.length, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(${rgb}, ${almostHit ? 0.52 : 0.38})`;
        ctx.beginPath();
        ctx.arc(0, 0, tg.length * progress, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = borderColor;
        ctx.lineWidth = almostHit ? 3.8 : 2.8;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, tg.length, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (tg.kind === 'cross') {
        ctx.fillStyle = `rgba(${rgb}, 0.2)`;
        ctx.fillRect(-tg.length, -tg.width * 0.5, tg.length * 2, tg.width);
        ctx.fillRect(-tg.width * 0.5, -tg.length, tg.width, tg.length * 2);

        ctx.fillStyle = `rgba(${rgb}, ${almostHit ? 0.58 : 0.44})`;
        ctx.fillRect(-tg.length * progress, -tg.width * 0.5, tg.length * 2 * progress, tg.width);
        ctx.fillRect(-tg.width * 0.5, -tg.length * progress, tg.width, tg.length * 2 * progress);

        ctx.strokeStyle = borderColor;
        ctx.lineWidth = almostHit ? 3.5 : 2.6;
        ctx.setLineDash([10, 6]);
        ctx.strokeRect(-tg.length, -tg.width * 0.5, tg.length * 2, tg.width);
        ctx.strokeRect(-tg.width * 0.5, -tg.length, tg.width, tg.length * 2);
        ctx.setLineDash([]);
      }

      ctx.restore();
    }
  }

  renderSlashes(ctx: CanvasRenderingContext2D, slashes: SlashEffect[]): void {
    for (const s of slashes) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = Math.min(1, alpha * 1.15);

      if (s.fullCircle) {
        const r = s.radius * (1.14 - alpha * 0.24);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 10 * alpha + 3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 3.5 * alpha + 1;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.coneHalfAngle && s.coneHalfAngle > 0) {
        // Dramatic expanding fan/cone ground cleave (巨鉗裂地)
        ctx.rotate(s.angle);
        const r = s.radius * (1.06 - alpha * 0.14);
        const half = s.coneHalfAngle;

        // Translucent fiery fan sector fill
        ctx.fillStyle = s.color;
        ctx.globalAlpha = Math.min(0.42, alpha * 0.45);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, -half, half);
        ctx.closePath();
        ctx.fill();

        // Crisp outer shockwave arc + warm core highlight
        ctx.globalAlpha = Math.min(1, alpha * 1.15);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 9 * alpha + 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, r, -half, half);
        ctx.stroke();

        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 3.2 * alpha + 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.94, -half * 0.92, half * 0.92);
        ctx.stroke();

        // Radial ground-crack streaks inside fan
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.72)';
        ctx.lineWidth = 2.0;
        for (const frac of [-0.55, 0, 0.55]) {
          const a = frac * half;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
          ctx.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
          ctx.stroke();
        }
      } else {
        // True pointed-tip Q-style cartoon crescent blade (outer arc + inner offset curve meeting at sharp tips)
        ctx.rotate(s.angle);
        const outerR = s.radius;
        const thickness = 15 * alpha + 5;
        const span = 1.08;
        const tipX = Math.cos(span) * outerR;
        const tipY = Math.sin(span) * outerR;

        // Outer edge curve (circular arc from -span to +span)
        ctx.beginPath();
        ctx.arc(0, 0, outerR, -span, span);
        // Inner concave edge returning cleanly to the exact starting tip
        const innerCtrlX = (outerR - thickness) * 1.18;
        ctx.quadraticCurveTo(innerCtrlX, 0, tipX, -tipY);
        ctx.closePath();

        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 1.8;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Pointed inner white shine streak
        ctx.beginPath();
        const shineOuter = outerR - 2.5;
        const shineSpan = span * 0.78;
        const sTipX = Math.cos(shineSpan) * shineOuter;
        const sTipY = Math.sin(shineSpan) * shineOuter;
        ctx.arc(0, 0, shineOuter, -shineSpan, shineSpan);
        ctx.quadraticCurveTo((shineOuter - thickness * 0.42) * 1.12, 0, sTipX, -sTipY);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.fill();
      }

      ctx.restore();
    }
  }

  renderProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]): void {
    for (const p of projectiles) {
      const angle = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);

      if (p.isHunterHazard) {
        // High-velocity human hunter rifle slug with fiery crimson-gold tracer streak
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(4, 0);
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(3, 0, 6.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.isSlashWave) {
        // Piercing linear crimson-rose crescent claw slash wave (狂爪連斬)
        const r = p.radius * 1.7;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, r, -1.08, 1.08);
        ctx.arc(-r * 0.48, 0, r * 0.82, 1.02, -1.02, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Trailing bright slash streaks
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, -r * 0.35);
        ctx.lineTo(-r * 1.5, -r * 0.42);
        ctx.moveTo(-r * 0.7, r * 0.35);
        ctx.lineTo(-r * 1.5, r * 0.42);
        ctx.stroke();
      } else if (p.fromEnemy) {
        // Distinct dark-outlined hazard orb so enemy shots are unmistakably readable
        ctx.fillStyle = p.color;
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-1.2, -1.2, p.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.color === '#38bdf8') {
        // Apex Wind Blade crescent
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.65, -0.95, 0.95);
        ctx.arc(-4, 0, p.radius * 1.15, 0.95, -0.95, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Sharp minimalist cartoon thorn/spine dart
        const r = p.radius;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = CHIBI_INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(r * 2.1, 0);
        ctx.lineTo(-r * 1.1, r * 0.95);
        ctx.lineTo(-r * 0.5, 0);
        ctx.lineTo(-r * 1.1, -r * 0.95);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  renderFloatingNums(ctx: CanvasRenderingContext2D, floatingNums: FloatingNum[]): void {
    if (floatingNums.length === 0) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    for (const fn of floatingNums) {
      const ratio = Math.max(0, fn.life / fn.maxLife);
      const pop = fn.isCrit ? 1.24 + Math.sin((1 - ratio) * Math.PI) * 0.2 : 1;
      const fontSize = Math.round((fn.isCrit ? 15 : 13) * pop);

      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.strokeStyle = CHIBI_INK;
      ctx.lineWidth = 3.5;
      ctx.strokeText(fn.text, fn.x, fn.y);
      ctx.fillStyle = fn.color;
      ctx.fillText(fn.text, fn.x, fn.y);
    }

    ctx.restore();
  }

  renderEdgeArrow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    color: string,
    label: string,
  ): void {
    ctx.save();
    ctx.translate(x, y);

    // Clean pill backing for icon clarity
    ctx.fillStyle = 'rgba(26, 42, 30, 0.85)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-Math.cos(angle) * 14, -Math.sin(angle) * 14, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(1, -8);
    ctx.lineTo(4, 0);
    ctx.lineTo(1, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, -Math.cos(angle) * 14, -Math.sin(angle) * 14 + 0.5);

    ctx.restore();
  }

  renderJoystick(ctx: CanvasRenderingContext2D, jv: JoystickVisualState): void {
    if (!jv.active) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.5)';
    ctx.fillStyle = 'rgba(30, 43, 31, 0.22)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(jv.originX, jv.originY, jv.maxRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Clean Q-style glossy thumb knob
    ctx.fillStyle = 'rgba(254, 243, 199, 0.88)';
    ctx.strokeStyle = CHIBI_INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(jv.knobX, jv.knobY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(jv.knobX - 5, jv.knobY - 5, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
