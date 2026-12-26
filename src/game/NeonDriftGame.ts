import {
  GameLoop,
  ParticleSystem,
  SynthAudio,
  TouchDragController,
} from '../engine';
import type { ControlMode } from '../engine';
import {
  checkPickupCollision,
  computeFeverGain,
  computeNearMissPoints,
  evaluateObstacleInteraction,
} from './collision';
import { getSkinById } from './skins';
import type {
  DebugOptions,
  FloatingText,
  GamePhase,
  Obstacle,
  Pickup,
  PlayerState,
  RunStats,
  SkinDefinition,
} from './types';

export interface GameCallbacks {
  onPhaseChange: (phase: GamePhase, stats: RunStats) => void;
  onHudUpdate: (stats: RunStats, player: PlayerState, fps: number) => void;
  onRunFinished: (stats: RunStats) => void;
}

export class NeonDriftGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private loop: GameLoop;
  private input: TouchDragController;
  private particles: ParticleSystem;
  private audio: SynthAudio;
  private callbacks: GameCallbacks;

  private width = 390;
  private height = 780;
  private dpr = 1;

  private phase: GamePhase = 'menu';
  private skin: SkinDefinition;
  private debug: DebugOptions = { showHitboxes: false, godMode: false };

  private player: PlayerState;
  private obstacles: Obstacle[] = [];
  private pickups: Pickup[] = [];
  private floatingTexts: FloatingText[] = [];
  private stats: RunStats;

  private nextEntityId = 1;
  private spawnTimer = 0.6;
  private pickupTimer = 4.5;
  private comboDecayTimer = 0;
  private gridOffset = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private flashAlpha = 0;
  private flashColor = '#00f5ff';
  private hudThrottle = 0;
  private targetX = 195;
  private targetY = 600;
  private hasAbsoluteTarget = false;

  constructor(
    canvas: HTMLCanvasElement,
    audio: SynthAudio,
    initialControlMode: ControlMode,
    initialSkinId: string,
    callbacks: GameCallbacks,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.ctx = ctx;
    this.audio = audio;
    this.callbacks = callbacks;
    this.skin = getSkinById(initialSkinId);
    this.particles = new ParticleSystem(260, 24);

    this.player = this.createInitialPlayer();
    this.stats = this.createInitialStats();

    this.resize();
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.input = new TouchDragController(this.canvas, {
      mode: initialControlMode,
      sensitivity: 1.18,
      absoluteOffsetY: 78,
      onPointerStart: () => {
        this.audio.unlock();
      },
      onMoveDelta: (dx, dy) => {
        if (this.phase !== 'playing') return;
        this.hasAbsoluteTarget = false;
        this.movePlayerBy(dx, dy);
      },
      onMoveAbsolute: (x, y) => {
        if (this.phase !== 'playing') return;
        this.hasAbsoluteTarget = true;
        this.targetX = this.clampX(x);
        this.targetY = this.clampY(y);
      },
    });

    this.loop = new GameLoop({
      update: (dt, rawDt) => this.update(dt, rawDt),
      render: (fps) => this.render(fps),
    });
    this.loop.start();
  }

  setSkin(skinId: string): void {
    this.skin = getSkinById(skinId);
  }

  setControlMode(mode: ControlMode): void {
    this.input.setMode(mode);
  }

  setDebugOptions(opts: Partial<DebugOptions>): void {
    this.debug = { ...this.debug, ...opts };
  }

  getDebugOptions(): DebugOptions {
    return { ...this.debug };
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  getStats(): RunStats {
    return { ...this.stats };
  }

  startRun(): void {
    this.audio.unlock();
    this.audio.playClick();
    this.obstacles = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.particles.clear();
    this.player = this.createInitialPlayer();
    this.stats = this.createInitialStats();
    this.spawnTimer = 0.55;
    this.pickupTimer = 4.5;
    this.comboDecayTimer = 0;
    this.shakeTimer = 0;
    this.flashAlpha = 0;
    this.hasAbsoluteTarget = false;
    this.loop.setTimeScale(1);
    this.loop.setPaused(false);
    this.phase = 'playing';
    this.callbacks.onPhaseChange(this.phase, this.getStats());
    this.callbacks.onHudUpdate(this.getStats(), { ...this.player }, this.loop.getFps());
  }

  pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.loop.setPaused(true);
    this.callbacks.onPhaseChange(this.phase, this.getStats());
  }

  resume(): void {
    if (this.phase !== 'paused') return;
    this.audio.playClick();
    this.phase = 'playing';
    this.loop.setPaused(false);
    this.callbacks.onPhaseChange(this.phase, this.getStats());
  }

  returnToMenu(): void {
    this.audio.playClick();
    this.obstacles = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.particles.clear();
    this.player = this.createInitialPlayer();
    this.loop.setTimeScale(1);
    this.loop.setPaused(false);
    this.phase = 'menu';
    this.callbacks.onPhaseChange(this.phase, this.getStats());
  }

  destroy(): void {
    this.loop.stop();
    this.input.destroy();
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
  }

  private createInitialPlayer(): PlayerState {
    return {
      x: this.width * 0.5,
      y: this.height * 0.76,
      vx: 0,
      vy: 0,
      radius: 12,
      nearMissRadius: 42,
      hasShield: false,
      invincibleTimer: 0,
      tilt: 0,
    };
  }

  private createInitialStats(): RunStats {
    return {
      score: 0,
      combo: 0,
      maxCombo: 0,
      nearMisses: 0,
      survivalTime: 0,
      feverGauge: 0,
      feverTimer: 0,
      slowMoTimer: 0,
      isNewBest: false,
      newlyUnlockedSkins: [],
    };
  }

  private clampX(x: number): number {
    const pad = this.player.radius + 12;
    return Math.max(pad, Math.min(this.width - pad, x));
  }

  private clampY(y: number): number {
    const topPad = 84;
    const bottomPad = this.player.radius + 24;
    return Math.max(topPad, Math.min(this.height - bottomPad, y));
  }

  private movePlayerBy(dx: number, dy: number): void {
    const prevX = this.player.x;
    this.player.x = this.clampX(this.player.x + dx);
    this.player.y = this.clampY(this.player.y + dy);
    const deltaX = this.player.x - prevX;
    this.player.tilt = Math.max(-0.5, Math.min(0.5, deltaX * 0.045));
  }

  private handleVisibility = (): void => {
    if (document.hidden && this.phase === 'playing') {
      this.pause();
    }
  };

  private resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(480, Math.floor(rect.height || window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.player) {
      this.player.x = this.clampX(this.player.x);
      this.player.y = this.clampY(this.player.y);
    }
  };

  private getDifficulty(): number {
    // Scales smoothly from 1.0 up to ~2.7 over 90 seconds
    return 1 + Math.min(1.7, this.stats.survivalTime * 0.019);
  }

  private update(dt: number, rawDt: number): void {
    const diff = this.phase === 'playing' ? this.getDifficulty() : 1;
    const scrollSpeed = 240 * diff * (this.stats.feverTimer > 0 ? 1.3 : 1);
    this.gridOffset = (this.gridOffset + scrollSpeed * dt) % 48;

    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - rawDt * 2.4);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
    }

    if (this.phase === 'menu') {
      // Gentle idle hover animation on menu
      const t = performance.now() * 0.0022;
      this.player.x = this.width * 0.5 + Math.sin(t) * 58;
      this.player.y = this.height * 0.68 + Math.cos(t * 1.4) * 14;
      this.player.tilt = Math.cos(t) * 0.22;
      this.particles.pushTrail(this.player.x, this.player.y + 10);
      this.particles.update(dt, 180);
      return;
    }

    if (this.phase !== 'playing') {
      this.particles.update(rawDt, 80);
      return;
    }

    // Smooth absolute follow
    if (this.hasAbsoluteTarget) {
      const prevX = this.player.x;
      const lerp = 1 - Math.exp(-26 * rawDt);
      this.player.x = this.clampX(this.player.x + (this.targetX - this.player.x) * lerp);
      this.player.y = this.clampY(this.player.y + (this.targetY - this.player.y) * lerp);
      this.player.tilt = Math.max(-0.5, Math.min(0.5, (this.player.x - prevX) * 0.05));
    } else {
      this.player.tilt *= Math.pow(0.86, rawDt * 60);
    }

    // Timers (use rawDt so slow-mo doesn't last forever)
    this.stats.survivalTime += rawDt;
    if (this.player.invincibleTimer > 0) {
      this.player.invincibleTimer = Math.max(0, this.player.invincibleTimer - rawDt);
    }

    if (this.stats.slowMoTimer > 0) {
      this.stats.slowMoTimer = Math.max(0, this.stats.slowMoTimer - rawDt);
      this.loop.setTimeScale(this.stats.slowMoTimer > 0 ? 0.55 : 1);
    } else {
      this.loop.setTimeScale(1);
    }

    if (this.stats.feverTimer > 0) {
      this.stats.feverTimer = Math.max(0, this.stats.feverTimer - rawDt);
      this.stats.feverGauge = (this.stats.feverTimer / 6.0) * 100;
    }

    if (this.stats.combo > 0) {
      this.comboDecayTimer -= rawDt;
      if (this.comboDecayTimer <= 0) {
        this.stats.combo = 0;
      }
    }

    // Passive distance score
    const feverMult = this.stats.feverTimer > 0 ? 2 : 1;
    this.stats.score += dt * 32 * diff * feverMult;

    // Trail & particles
    this.particles.pushTrail(this.player.x, this.player.y + 10);
    this.particles.update(dt, scrollSpeed);

    // Spawning
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnWave(diff);
      const baseInterval = Math.max(0.42, 1.05 - (diff - 1) * 0.35);
      this.spawnTimer = baseInterval * (0.85 + Math.random() * 0.3);
    }

    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0) {
      this.spawnPickup(diff);
      this.pickupTimer = 5.2 + Math.random() * 3.8;
    }

    // Update obstacles & check interactions
    const isFever = this.stats.feverTimer > 0;
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      ob.x += ob.vx * dt;
      ob.y += ob.vy * dt;
      ob.angle += ob.spin * dt;

      if (ob.kind === 'sweeper') {
        const half = ob.width * 0.5 + 8;
        if (ob.x < half) {
          ob.x = half;
          ob.vx = Math.abs(ob.vx);
        } else if (ob.x > this.width - half) {
          ob.x = this.width - half;
          ob.vx = -Math.abs(ob.vx);
        }
      }

      if (ob.y > this.height + 100 || ob.smashed) {
        this.obstacles.splice(i, 1);
        continue;
      }

      const interaction = evaluateObstacleInteraction(this.player, ob);
      if (interaction === 'hit') {
        if (isFever) {
          ob.smashed = true;
          this.stats.score += 120;
          this.particles.emitBurst(ob.x, ob.y, ob.color, 18, 90, 300, 2.5, 5.5, 0.5);
          this.spawnFloatingText(ob.x, ob.y, '+120 SMASH!', '#facc15', 1.15);
          this.audio.playPickup('orb');
          this.triggerShake(0.12, 4);
        } else if (this.debug.godMode || this.player.invincibleTimer > 0) {
          // Ignore hit during i-frames or god mode
        } else if (this.player.hasShield) {
          this.player.hasShield = false;
          this.player.invincibleTimer = 1.25;
          ob.smashed = true;
          this.audio.playShieldBreak();
          this.triggerFlash('#38bdf8', 0.45);
          this.triggerShake(0.25, 9);
          this.particles.emitBurst(this.player.x, this.player.y, '#38bdf8', 26, 100, 340, 2.5, 6, 0.55);
          this.spawnFloatingText(this.player.x, this.player.y - 26, 'SHIELD SAVED!', '#38bdf8', 1.15);
        } else {
          this.triggerGameOver();
          return;
        }
      } else if (interaction === 'near-miss') {
        ob.nearMissed = true;
        this.stats.combo += 1;
        this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);
        this.stats.nearMisses += 1;
        this.comboDecayTimer = 3.2;

        const pts = computeNearMissPoints(this.stats.combo, isFever);
        this.stats.score += pts;
        this.audio.playNearMiss(this.stats.combo);
        this.particles.emitBurst(this.player.x, this.player.y, '#facc15', 10, 70, 200, 2, 4, 0.35);
        this.spawnFloatingText(
          this.player.x,
          this.player.y - 26,
          `+${pts}  x${this.stats.combo}`,
          '#facc15',
          1.05 + Math.min(0.35, this.stats.combo * 0.04),
        );

        if (!isFever) {
          this.stats.feverGauge = Math.min(100, this.stats.feverGauge + computeFeverGain(this.stats.combo));
          if (this.stats.feverGauge >= 100) {
            this.activateFever();
          }
        }
      }
    }

    // Update pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.y += item.vy * dt;
      item.pulse += dt * 5;
      if (item.y > this.height + 60 || item.collected) {
        this.pickups.splice(i, 1);
        continue;
      }
      if (checkPickupCollision(this.player, item)) {
        item.collected = true;
        this.collectPickup(item);
      }
    }

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= rawDt;
      ft.y -= 48 * rawDt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    this.hudThrottle += rawDt;
    if (this.hudThrottle >= 0.06) {
      this.hudThrottle = 0;
      this.callbacks.onHudUpdate(this.getStats(), { ...this.player }, this.loop.getFps());
    }
  }

  private activateFever(): void {
    this.stats.feverTimer = 6.0;
    this.stats.feverGauge = 100;
    this.audio.playFeverStart();
    this.triggerFlash('#ff2bd6', 0.45);
    this.triggerShake(0.28, 7);
    this.particles.emitBurst(this.player.x, this.player.y, '#ff2bd6', 32, 120, 380, 3, 6, 0.65);
    this.spawnFloatingText(this.width * 0.5, this.height * 0.34, 'FEVER MODE x2!', '#ff2bd6', 1.45);
  }

  private collectPickup(item: Pickup): void {
    this.audio.playPickup(item.kind);
    if (item.kind === 'shield') {
      this.player.hasShield = true;
      this.particles.emitBurst(item.x, item.y, '#38bdf8', 16, 70, 220, 2, 4.5, 0.45);
      this.spawnFloatingText(item.x, item.y - 16, 'SHIELD +1', '#38bdf8', 1.1);
    } else if (item.kind === 'slowmo') {
      this.stats.slowMoTimer = 4.5;
      this.particles.emitBurst(item.x, item.y, '#c084fc', 16, 70, 220, 2, 4.5, 0.45);
      this.spawnFloatingText(item.x, item.y - 16, 'SLOW-MO', '#c084fc', 1.15);
    } else {
      const bonus = this.stats.feverTimer > 0 ? 150 : 75;
      this.stats.score += bonus;
      if (this.stats.feverTimer <= 0) {
        this.stats.feverGauge = Math.min(100, this.stats.feverGauge + 18);
        if (this.stats.feverGauge >= 100) {
          this.activateFever();
        }
      }
      this.particles.emitBurst(item.x, item.y, '#34d399', 14, 60, 200, 2, 4, 0.4);
      this.spawnFloatingText(item.x, item.y - 16, `+${bonus}`, '#34d399', 1.05);
    }
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.audio.playGameOver();
    this.triggerFlash('#ff3b5c', 0.55);
    this.triggerShake(0.4, 12);
    this.particles.emitBurst(this.player.x, this.player.y, '#ff3b5c', 38, 90, 380, 2.5, 6.5, 0.75);
    this.particles.emitBurst(this.player.x, this.player.y, this.skin.primary, 24, 60, 260, 2, 5, 0.65);
    this.loop.setTimeScale(1);

    const finalStats = this.getStats();
    finalStats.score = Math.floor(finalStats.score);
    this.stats.score = finalStats.score;

    this.callbacks.onRunFinished(finalStats);
    this.callbacks.onPhaseChange(this.phase, finalStats);
  }

  private spawnWave(diff: number): void {
    const roll = Math.random();
    const baseVy = (225 + Math.random() * 55) * diff;

    if (roll < 0.38) {
      // Split neon gate with a guaranteed navigable gap
      const gapWidth = Math.max(96, 138 - (diff - 1) * 20);
      const margin = 24;
      const gapCenter = margin + gapWidth * 0.5 + Math.random() * (this.width - margin * 2 - gapWidth);
      const leftWidth = gapCenter - gapWidth * 0.5;
      const rightX = gapCenter + gapWidth * 0.5;
      const rightWidth = this.width - rightX;

      if (leftWidth > 22) {
        this.obstacles.push({
          id: this.nextEntityId++,
          kind: 'bar',
          x: leftWidth * 0.5,
          y: -24,
          width: leftWidth,
          height: 22,
          radius: 11,
          vx: 0,
          vy: baseVy,
          angle: 0,
          spin: 0,
          color: '#ff2b6b',
          nearMissed: false,
          smashed: false,
        });
      }
      if (rightWidth > 22) {
        this.obstacles.push({
          id: this.nextEntityId++,
          kind: 'bar',
          x: rightX + rightWidth * 0.5,
          y: -24,
          width: rightWidth,
          height: 22,
          radius: 11,
          vx: 0,
          vy: baseVy,
          angle: 0,
          spin: 0,
          color: '#ff2b6b',
          nearMissed: false,
          smashed: false,
        });
      }
    } else if (roll < 0.72) {
      // Cluster of rotating neon diamonds
      const count = diff > 1.65 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const radius = 16 + Math.random() * 10;
        const x = 36 + Math.random() * (this.width - 72);
        const driftVx = (Math.random() - 0.5) * 90 * diff;
        this.obstacles.push({
          id: this.nextEntityId++,
          kind: 'diamond',
          x,
          y: -30 - i * 48,
          width: radius * 2,
          height: radius * 2,
          radius,
          vx: driftVx,
          vy: baseVy * (0.95 + Math.random() * 0.25),
          angle: Math.random() * Math.PI,
          spin: (Math.random() > 0.5 ? 1 : -1) * (2.2 + Math.random() * 2.2),
          color: '#ff6b2b',
          nearMissed: false,
          smashed: false,
        });
      }
    } else {
      // Horizontal neon sweeper bar
      const barW = Math.min(this.width * 0.46, 120 + Math.random() * 55);
      const speedX = (110 + Math.random() * 80) * diff * (Math.random() > 0.5 ? 1 : -1);
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: 'sweeper',
        x: barW * 0.5 + Math.random() * (this.width - barW),
        y: -28,
        width: barW,
        height: 20,
        radius: 10,
        vx: speedX,
        vy: baseVy * 0.88,
        angle: 0,
        spin: 0,
        color: '#f43f5e',
        nearMissed: false,
        smashed: false,
      });
    }
  }

  private spawnPickup(diff: number): void {
    const roll = Math.random();
    let kind: Pickup['kind'] = 'orb';
    if (roll < 0.34 && !this.player.hasShield) {
      kind = 'shield';
    } else if (roll < 0.62) {
      kind = 'slowmo';
    }
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      x: 44 + Math.random() * (this.width - 88),
      y: -30,
      radius: 15,
      vy: 185 * Math.min(1.6, diff),
      pulse: 0,
      collected: false,
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x: Math.max(54, Math.min(this.width - 54, x)),
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      scale,
    });
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private triggerFlash(color: string, alpha: number): void {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  private render(_fps: number): void {
    const ctx = this.ctx;
    ctx.save();

    // Screen shake transform
    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.35);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // OLED deep dark cyber background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    if (this.stats.feverTimer > 0) {
      bgGrad.addColorStop(0, '#1a0929');
      bgGrad.addColorStop(0.5, '#0b0a1f');
      bgGrad.addColorStop(1, '#090617');
    } else {
      bgGrad.addColorStop(0, '#070917');
      bgGrad.addColorStop(1, '#04050b');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-16, -16, this.width + 32, this.height + 32);

    // Animated cyber grid
    this.renderGrid(ctx);

    // Pickups
    for (const item of this.pickups) {
      this.renderPickup(ctx, item);
    }

    // Obstacles
    for (const ob of this.obstacles) {
      this.renderObstacle(ctx, ob);
    }

    // Trail & Particles
    const trailPrimary = this.stats.feverTimer > 0 ? '#ff2bd6' : this.skin.primary;
    const trailSecondary = this.stats.feverTimer > 0 ? '#facc15' : this.skin.secondary;
    this.particles.renderTrail(ctx, trailPrimary, trailSecondary, 11);
    this.particles.renderParticles(ctx);

    // Player ship
    if (this.phase !== 'gameover') {
      this.renderPlayer(ctx);
    }

    // Floating combat / near-miss text
    this.renderFloatingTexts(ctx);

    // Slow-mo subtle vignette
    if (this.stats.slowMoTimer > 0 && this.phase === 'playing') {
      const vig = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.25,
        this.width * 0.5,
        this.height * 0.5,
        this.height * 0.65,
      );
      vig.addColorStop(0, 'rgba(192, 132, 252, 0)');
      vig.addColorStop(1, 'rgba(168, 85, 247, 0.22)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Hit / Fever flash
    if (this.flashAlpha > 0) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha * 0.45;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }

    // Debug hitboxes
    if (this.debug.showHitboxes) {
      this.renderDebugHitboxes(ctx);
    }

    ctx.restore();
  }

  private renderGrid(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = this.stats.feverTimer > 0 ? 'rgba(255, 43, 214, 0.14)' : 'rgba(0, 245, 255, 0.08)';
    ctx.lineWidth = 1;

    const spacing = 48;
    for (let x = spacing * 0.5; x < this.width; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = this.gridOffset - spacing; y < this.height + spacing; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderObstacle(ctx: CanvasRenderingContext2D, ob: Obstacle): void {
    ctx.save();
    ctx.translate(ob.x, ob.y);
    ctx.shadowColor = ob.color;
    ctx.shadowBlur = 14;

    if (ob.kind === 'bar' || ob.kind === 'sweeper') {
      const w = ob.width;
      const h = ob.height;
      ctx.fillStyle = 'rgba(255, 43, 107, 0.22)';
      ctx.strokeStyle = ob.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 6);
      ctx.fill();
      ctx.stroke();

      // Inner neon core stripe
      ctx.fillStyle = '#ffd1dc';
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-w * 0.5 + 6, -2, Math.max(4, w - 12), 4);
    } else {
      ctx.rotate(ob.angle);
      const r = ob.radius;
      ctx.fillStyle = 'rgba(255, 107, 43, 0.24)';
      ctx.strokeStyle = ob.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff1e6';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderPickup(ctx: CanvasRenderingContext2D, item: Pickup): void {
    ctx.save();
    ctx.translate(item.x, item.y);
    const scale = 1 + Math.sin(item.pulse) * 0.1;
    ctx.scale(scale, scale);

    const color =
      item.kind === 'shield' ? '#38bdf8' : item.kind === 'slowmo' ? '#c084fc' : '#34d399';
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = color;
    ctx.fillStyle = `${color}33`;
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph = item.kind === 'shield' ? 'S' : item.kind === 'slowmo' ? 'T' : '+';
    ctx.fillText(glyph, 0, 0.5);

    ctx.restore();
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(this.player.x, this.player.y);

    // Invincibility blink
    if (this.player.invincibleTimer > 0 && Math.floor(this.player.invincibleTimer * 18) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const isFever = this.stats.feverTimer > 0;
    const primary = isFever ? '#ff2bd6' : this.skin.primary;
    const secondary = isFever ? '#facc15' : this.skin.secondary;

    // Fever aura
    if (isFever) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#ff2bd6';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(0, 0, this.player.radius + 14 + Math.sin(performance.now() * 0.02) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Shield ring
    if (this.player.hasShield) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, this.player.radius + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(this.player.tilt);
    ctx.shadowColor = primary;
    ctx.shadowBlur = 18;

    const grad = ctx.createLinearGradient(0, -18, 0, 18);
    grad.addColorStop(0, primary);
    grad.addColorStop(1, secondary);
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    switch (this.skin.shape) {
      case 'diamond':
        ctx.moveTo(0, -19);
        ctx.lineTo(14, 0);
        ctx.lineTo(0, 17);
        ctx.lineTo(-14, 0);
        ctx.closePath();
        break;
      case 'wing':
        ctx.moveTo(0, -18);
        ctx.lineTo(18, 12);
        ctx.lineTo(6, 7);
        ctx.lineTo(0, 15);
        ctx.lineTo(-6, 7);
        ctx.lineTo(-18, 12);
        ctx.closePath();
        break;
      case 'nova':
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 - Math.PI / 2;
          const r = i % 2 === 0 ? 18 : 9;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        break;
      case 'prism':
        ctx.moveTo(0, -20);
        ctx.lineTo(15, 6);
        ctx.lineTo(8, 16);
        ctx.lineTo(-8, 16);
        ctx.lineTo(-15, 6);
        ctx.closePath();
        break;
      case 'arrow':
      default:
        ctx.moveTo(0, -19);
        ctx.lineTo(14, 15);
        ctx.lineTo(0, 9);
        ctx.lineTo(-14, 15);
        ctx.closePath();
        break;
    }
    ctx.fill();
    ctx.stroke();

    // Bright center core
    ctx.fillStyle = this.skin.core;
    ctx.beginPath();
    ctx.arc(0, -1, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(15 * ft.scale)}px system-ui, -apple-system, sans-serif`;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private renderDebugHitboxes(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // Player near-miss ring (yellow dashed)
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.nearMissRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Player solid hitbox (red)
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ff3b5c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Obstacles hitboxes (green)
    ctx.strokeStyle = '#22c55e';
    for (const ob of this.obstacles) {
      if (ob.kind === 'bar' || ob.kind === 'sweeper') {
        ctx.strokeRect(ob.x - ob.width * 0.5, ob.y - ob.height * 0.5, ob.width, ob.height);
      } else {
        ctx.beginPath();
        ctx.arc(ob.x, ob.y, ob.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
