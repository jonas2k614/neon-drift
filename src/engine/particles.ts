export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  drag: number;
}

export interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

/**
 * Lightweight 2D particle burst + neon motion trail renderer.
 */
export class ParticleSystem {
  private particles: Particle[] = [];
  private trail: TrailPoint[] = [];
  private maxParticles: number;
  private maxTrailPoints: number;

  constructor(maxParticles = 240, maxTrailPoints = 22) {
    this.maxParticles = maxParticles;
    this.maxTrailPoints = maxTrailPoints;
  }

  clear(): void {
    this.particles = [];
    this.trail = [];
  }

  emitBurst(
    x: number,
    y: number,
    color: string,
    count = 14,
    speedMin = 60,
    speedMax = 240,
    sizeMin = 2,
    sizeMax = 5,
    life = 0.45,
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const maxLife = life * (0.65 + Math.random() * 0.55);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: maxLife,
        maxLife,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color,
        drag: 0.94,
      });
    }
  }

  pushTrail(x: number, y: number): void {
    this.trail.unshift({ x, y, age: 0 });
    if (this.trail.length > this.maxTrailPoints) {
      this.trail.pop();
    }
  }

  update(dt: number, scrollY = 0): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt + scrollY * dt * 0.25;
    }

    for (let i = this.trail.length - 1; i >= 0; i--) {
      const t = this.trail[i];
      t.age += dt;
      t.y += scrollY * dt * 0.35;
      if (t.age > 0.38) {
        this.trail.splice(i, 1);
      }
    }
  }

  renderTrail(ctx: CanvasRenderingContext2D, primaryColor: string, secondaryColor: string, width = 10): void {
    if (this.trail.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < this.trail.length - 1; i++) {
      const a = this.trail[i];
      const b = this.trail[i + 1];
      const ratio = 1 - i / this.trail.length;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = i % 2 === 0 ? primaryColor : secondaryColor;
      ctx.globalAlpha = ratio * 0.55;
      ctx.lineWidth = Math.max(1.5, width * ratio);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderParticles(ctx: CanvasRenderingContext2D): void {
    if (this.particles.length === 0) return;
    ctx.save();
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  getParticleCount(): number {
    return this.particles.length;
  }
}
