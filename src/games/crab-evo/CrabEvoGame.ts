import { GameLoop, ParticleSystem, SynthAudio, VirtualJoystick } from '../../engine';
import {
  PATH_COLORS,
  applyEvolutionCard,
  computeThornsDamage,
  createBaseCrabStats,
  getDominantPath,
  rollEvolutionChoices,
  xpForNextLevel,
} from './evolution';
import type {
  CrabDebugOptions,
  CrabPhase,
  CrabRunSummary,
  CrabStats,
  Enemy,
  EnemyKind,
  EvoCard,
  ForestAlly,
  Projectile,
  SlashEffect,
  XpGem,
} from './types';

export interface CrabGameCallbacks {
  onPhaseChange: (phase: CrabPhase, summary: CrabRunSummary, choices?: EvoCard[]) => void;
  onHudUpdate: (summary: CrabRunSummary, fps: number) => void;
  onRunFinished: (summary: CrabRunSummary) => void;
}

interface FloatingNum {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const BOSS_TIME_SECONDS = 180; // 3 minutes

export class CrabEvoGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private loop: GameLoop;
  private joystick: VirtualJoystick;
  private particles: ParticleSystem;
  private audio: SynthAudio;
  private callbacks: CrabGameCallbacks;

  private width = 390;
  private height = 780;
  private dpr = 1;

  private phase: CrabPhase = 'menu';
  private stats: CrabStats = createBaseCrabStats();
  private debug: CrabDebugOptions = { showHitboxes: false, godMode: false };

  private playerX = 0;
  private playerY = 0;
  private facingAngle = -Math.PI / 2;
  private walkCycle = 0;
  private hitInvuln = 0;
  private dashTimer = 0;
  private dashVx = 0;
  private dashVy = 0;

  private survivalTime = 0;
  private kills = 0;
  private level = 1;
  private xp = 0;
  private bossSpawned = false;
  private bossDefeated = false;
  private endlessMode = false;
  private nextEndlessBossTime = 300;

  private meleeTimer = 0;
  private rangedTimer = 0;
  private spawnTimer = 0.6;
  private passiveStealthCooldown = 11;
  private stealthTimer = 0;
  private fortressTimer = 0;
  private skillCooldown = 0;
  private skillMaxCooldown = 6.5;

  private enemies: Enemy[] = [];
  private allies: ForestAlly[] = [];
  private projectiles: Projectile[] = [];
  private gems: XpGem[] = [];
  private slashes: SlashEffect[] = [];
  private floatingNums: FloatingNum[] = [];
  private pendingChoices: EvoCard[] = [];
  private nextId = 1;
  private hudThrottle = 0;
  private shakeTimer = 0;

  constructor(canvas: HTMLCanvasElement, audio: SynthAudio, callbacks: CrabGameCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas');
    this.ctx = ctx;
    this.audio = audio;
    this.callbacks = callbacks;
    this.particles = new ParticleSystem(220, 12);

    this.resize();
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.joystick = new VirtualJoystick(this.canvas, {
      maxRadius: 52,
      deadzone: 0.12,
      onStart: () => this.audio.unlock(),
    });

    this.loop = new GameLoop({
      update: (dt, rawDt) => this.update(dt, rawDt),
      render: () => this.render(),
    });
    this.loop.start();
  }

  startRun(): void {
    this.audio.unlock();
    this.audio.playClick();
    this.stats = createBaseCrabStats();
    this.playerX = 0;
    this.playerY = 0;
    this.facingAngle = -Math.PI / 2;
    this.survivalTime = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.endlessMode = false;
    this.nextEndlessBossTime = 300;
    this.meleeTimer = 0.2;
    this.rangedTimer = 0.4;
    this.spawnTimer = 0.5;
    this.passiveStealthCooldown = 11;
    this.stealthTimer = 0;
    this.fortressTimer = 0;
    this.skillCooldown = 0;
    this.hitInvuln = 0;
    this.dashTimer = 0;
    this.enemies = [];
    this.allies = [];
    this.projectiles = [];
    this.gems = [];
    this.slashes = [];
    this.floatingNums = [];
    this.pendingChoices = [];
    this.particles.clear();
    this.joystick.reset();

    this.phase = 'playing';
    this.loop.setPaused(false);
    const summary = this.getSummary();
    this.callbacks.onPhaseChange(this.phase, summary);
    this.callbacks.onHudUpdate(summary, this.loop.getFps());
  }

  pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.loop.setPaused(true);
    this.joystick.reset();
    this.callbacks.onPhaseChange(this.phase, this.getSummary());
  }

  resume(): void {
    if (this.phase !== 'paused') return;
    this.audio.playClick();
    this.phase = 'playing';
    this.loop.setPaused(false);
    this.callbacks.onPhaseChange(this.phase, this.getSummary());
  }

  continueEndless(): void {
    if (this.phase !== 'victory') return;
    this.audio.playClick();
    this.endlessMode = true;
    this.nextEndlessBossTime = this.survivalTime + 120;
    this.phase = 'playing';
    this.loop.setPaused(false);
    this.callbacks.onPhaseChange(this.phase, this.getSummary());
  }

  pickEvolution(cardId: string): void {
    if (this.phase !== 'levelup') return;
    applyEvolutionCard(this.stats, cardId);
    this.audio.playClick();
    this.syncPermanentAllies();
    this.pendingChoices = [];
    this.phase = 'playing';
    this.loop.setPaused(false);
    this.callbacks.onPhaseChange(this.phase, this.getSummary());
    this.callbacks.onHudUpdate(this.getSummary(), this.loop.getFps());
  }

  triggerActiveSkill(): void {
    if (this.phase !== 'playing' || this.skillCooldown > 0) return;
    const path = getDominantPath(this.stats);
    this.audio.playSkill();
    this.skillCooldown = this.skillMaxCooldown;

    if (path === 'offense') {
      // Crusher Slam: 360° crimson shockwave + heavy knockback
      const radius = this.stats.clawRange * 1.95;
      const dmg = Math.round(this.stats.damage * 2.8);
      this.slashes.push({
        x: this.playerX,
        y: this.playerY,
        angle: 0,
        radius,
        life: 0.32,
        maxLife: 0.32,
        color: PATH_COLORS.offense,
        fullCircle: true,
      });
      this.particles.emitBurst(this.playerX, this.playerY, '#e05a47', 24, 90, 280, 3, 6, 0.45);
      this.shakeTimer = 0.22;
      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
        if (dist <= radius + e.radius) {
          this.damageEnemy(e, dmg, true);
          const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
          const push = e.kind === 'boss' ? 18 : 65;
          e.x += Math.cos(ang) * push;
          e.y += Math.sin(ang) * push;
        }
      }
    } else if (path === 'defense') {
      // Thorn Fortress: 3.5s 60% DR + heal + thorn burst
      this.fortressTimer = 3.5;
      const heal = Math.round(this.stats.maxHp * 0.16);
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
      this.spawnFloat(this.playerX, this.playerY - 26, `+${heal} HP`, '#86efac');
      this.particles.emitBurst(this.playerX, this.playerY, '#d99b26', 22, 60, 200, 3, 5, 0.5);
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 135) {
          this.damageEnemy(e, Math.round(this.stats.damage * 1.6), false);
        }
      }
    } else if (path === 'forest') {
      // Forest Veil: stealth + summon 3 temporary forest sprites
      this.stealthTimer = Math.max(this.stealthTimer, 4.0 + this.stats.stealthDuration * 0.4);
      this.particles.emitBurst(this.playerX, this.playerY, '#5da649', 22, 50, 180, 3, 6, 0.55);
      for (let i = 0; i < 3; i++) {
        this.allies.push({
          id: this.nextId++,
          x: this.playerX + Math.cos((i * Math.PI * 2) / 3) * 34,
          y: this.playerY + Math.sin((i * Math.PI * 2) / 3) * 34,
          radius: 9,
          damage: Math.round(this.stats.damage * 0.72),
          orbitAngle: (i * Math.PI * 2) / 3,
          attackCooldown: 0,
          life: 10,
          tint: '#84cc16',
        });
      }
    } else {
      // Agility / Default: Gale Dash + 10-way ranged spine volley
      this.dashTimer = 0.24;
      this.hitInvuln = Math.max(this.hitInvuln, 0.38);
      this.dashVx = Math.cos(this.facingAngle) * 520;
      this.dashVy = Math.sin(this.facingAngle) * 520;
      this.particles.emitBurst(this.playerX, this.playerY, '#2aa198', 18, 80, 220, 2.5, 5, 0.4);
      const spikes = 10;
      for (let i = 0; i < spikes; i++) {
        const a = (i * Math.PI * 2) / spikes;
        this.projectiles.push({
          id: this.nextId++,
          x: this.playerX,
          y: this.playerY,
          vx: Math.cos(a) * 360,
          vy: Math.sin(a) * 360,
          radius: 5,
          damage: Math.round(this.stats.rangedDamage * 1.3),
          life: 1.1,
          pierce: 1,
          color: '#2dd4bf',
        });
      }
    }
  }

  // Debug helpers for easy mobile testing
  debugForceLevelUp(): void {
    if (this.phase !== 'playing') return;
    this.xp = xpForNextLevel(this.level);
    this.checkLevelUp();
  }

  debugSpawnBossNow(): void {
    if (this.phase !== 'playing') return;
    if (!this.enemies.some((e) => e.kind === 'boss')) {
      this.survivalTime = Math.max(this.survivalTime, BOSS_TIME_SECONDS);
      this.bossSpawned = true;
      this.spawnBoss();
    }
  }

  setDebugOptions(opts: Partial<CrabDebugOptions>): void {
    this.debug = { ...this.debug, ...opts };
  }

  getDebugOptions(): CrabDebugOptions {
    return { ...this.debug };
  }

  getPhase(): CrabPhase {
    return this.phase;
  }

  getSummary(): CrabRunSummary {
    const boss = this.enemies.find((e) => e.kind === 'boss');
    return {
      survivalTime: this.survivalTime,
      kills: this.kills,
      level: this.level,
      dominantPath: getDominantPath(this.stats),
      bossDefeated: this.bossDefeated,
      endlessMode: this.endlessMode,
      hp: Math.ceil(this.stats.hp),
      maxHp: this.stats.maxHp,
      xp: this.xp,
      xpNeeded: xpForNextLevel(this.level),
      skillCooldown: this.skillCooldown,
      skillMaxCooldown: this.skillMaxCooldown,
      stealthTimer: this.stealthTimer,
      fortressTimer: this.fortressTimer,
      bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : null,
      pathLevels: { ...this.stats.pathLevels },
    };
  }

  destroy(): void {
    this.loop.stop();
    this.joystick.destroy();
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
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
  };

  private syncPermanentAllies(): void {
    const currentPerm = this.allies.filter((a) => a.life < 0).length;
    for (let i = currentPerm; i < this.stats.allyCap; i++) {
      this.allies.push({
        id: this.nextId++,
        x: this.playerX + 36,
        y: this.playerY,
        radius: 9,
        damage: Math.round(this.stats.damage * 0.65),
        orbitAngle: (i * Math.PI * 2) / Math.max(1, this.stats.allyCap),
        attackCooldown: 0,
        life: -1,
        tint: '#65a30d',
      });
    }
  }

  private update(dt: number, rawDt: number): void {
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);

    if (this.phase === 'menu') {
      this.walkCycle += dt * 3;
      this.particles.update(dt, 0);
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    this.survivalTime += dt;
    if (this.hitInvuln > 0) this.hitInvuln = Math.max(0, this.hitInvuln - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.stealthTimer > 0) this.stealthTimer = Math.max(0, this.stealthTimer - dt);
    if (this.fortressTimer > 0) this.fortressTimer = Math.max(0, this.fortressTimer - dt);

    // Passive HP regen
    if (this.stats.hp < this.stats.maxHp) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + this.stats.hpRegen * dt);
    }

    // Periodic Forest Moss Cloak stealth
    if (this.stats.stealthDuration > 0 && this.stealthTimer <= 0) {
      this.passiveStealthCooldown -= dt;
      if (this.passiveStealthCooldown <= 0) {
        this.stealthTimer = this.stats.stealthDuration;
        this.passiveStealthCooldown = 11;
        this.spawnFloat(this.playerX, this.playerY - 24, 'STEALTH', '#86efac');
      }
    }

    // Movement via floating joystick or active dash
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerX += this.dashVx * dt;
      this.playerY += this.dashVy * dt;
    } else {
      const vec = this.joystick.getVector();
      const stealthBoost = this.stealthTimer > 0 ? 1.24 : 1;
      if (vec.magnitude > 0.01) {
        this.playerX += vec.x * this.stats.moveSpeed * stealthBoost * dt;
        this.playerY += vec.y * this.stats.moveSpeed * stealthBoost * dt;
        this.facingAngle = vec.angle;
        this.walkCycle += dt * 11 * vec.magnitude;
      }
    }

    // Boss & Wave Spawning
    if (!this.bossSpawned && this.survivalTime >= BOSS_TIME_SECONDS) {
      this.bossSpawned = true;
      this.spawnBoss();
    } else if (this.endlessMode && this.survivalTime >= this.nextEndlessBossTime) {
      this.nextEndlessBossTime += 120;
      this.spawnBoss();
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 72) {
      this.spawnEnemyWave();
      const progress = Math.min(1, this.survivalTime / BOSS_TIME_SECONDS);
      this.spawnTimer = Math.max(0.45, 1.35 - progress * 0.78);
    }

    // Auto Melee Claw Attack
    this.meleeTimer -= dt;
    if (this.meleeTimer <= 0) {
      this.performMeleeAttack();
      this.meleeTimer = 1 / this.stats.attackRate;
    }

    // Auto Ranged Spine Attack (Agility path)
    if (this.stats.rangedCount > 0) {
      this.rangedTimer -= dt;
      if (this.rangedTimer <= 0) {
        this.performRangedAttack();
        this.rangedTimer = Math.max(0.32, 0.95 / Math.sqrt(this.stats.attackRate));
      }
    }

    // Update Forest Allies
    this.updateAllies(dt);

    // Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + p.radius) {
          this.damageEnemy(e, p.damage, false);
          p.pierce -= 1;
          if (p.pierce < 0) {
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }

    // Update Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.handleEnemyKilled(e);
        this.enemies.splice(i, 1);
        continue;
      }
      e.wobble += dt * 7;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      const dx = this.playerX - e.x;
      const dy = this.playerY - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (this.stealthTimer > 0 && e.kind !== 'boss') {
        // Confused wandering while crab is camouflaged
        const wander = Math.sin(e.wobble * 0.4 + e.id) * 1.4;
        e.x += Math.cos(wander) * e.speed * 0.45 * dt;
        e.y += Math.sin(wander) * e.speed * 0.45 * dt;
      } else {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
      }

      // Soft separation between enemies
      for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
        const other = this.enemies[j];
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const sdist = Math.hypot(sdx, sdy);
        const minD = e.radius + other.radius;
        if (sdist > 0.01 && sdist < minD) {
          const push = (minD - sdist) * 0.35;
          e.x += (sdx / sdist) * push;
          e.y += (sdy / sdist) * push;
        }
      }

      // Contact with player
      if (dist <= e.radius + 17) {
        this.handlePlayerHit(e);
      }
    }

    // Update XP Gems
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = this.playerX - g.x;
      const dy = this.playerY - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= this.stats.pickupRadius) {
        g.magnetized = true;
      }
      if (g.magnetized && dist > 1) {
        g.x += (dx / dist) * 340 * dt;
        g.y += (dy / dist) * 340 * dt;
      }
      if (dist <= 22) {
        this.xp += g.value;
        this.gems.splice(i, 1);
        this.audio.playPickup('orb');
        this.checkLevelUp();
      }
    }

    // Visual effects
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.floatingNums.length - 1; i >= 0; i--) {
      this.floatingNums[i].life -= dt;
      this.floatingNums[i].y -= 36 * dt;
      if (this.floatingNums[i].life <= 0) this.floatingNums.splice(i, 1);
    }
    this.particles.update(dt, 0);

    this.hudThrottle += rawDt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.callbacks.onHudUpdate(this.getSummary(), this.loop.getFps());
    }
  }

  private performMeleeAttack(): void {
    const nearest = this.findNearestEnemy(this.stats.clawRange + 45);
    const angle = nearest
      ? Math.atan2(nearest.y - this.playerY, nearest.x - this.playerX)
      : this.facingAngle;

    this.audio.playAttack();
    this.slashes.push({
      x: this.playerX,
      y: this.playerY,
      angle,
      radius: this.stats.clawRange,
      life: 0.18,
      maxLife: 0.18,
      color: this.stats.pathLevels.offense > 0 ? '#f87171' : '#fcd34d',
    });

    const stealthBonus = this.stealthTimer > 0 ? 1.8 : 1;
    for (const e of this.enemies) {
      const dx = e.x - this.playerX;
      const dy = e.y - this.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > this.stats.clawRange + e.radius) continue;
      const eAng = Math.atan2(dy, dx);
      let diff = Math.abs(eAng - angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff <= 1.15) {
        const isCrit = Math.random() < this.stats.critChance;
        const dmg = Math.round(this.stats.damage * stealthBonus * (isCrit ? 2.0 : 1));
        this.damageEnemy(e, dmg, isCrit);
        const knock = e.kind === 'boss' ? 4 : 18;
        e.x += Math.cos(eAng) * knock;
        e.y += Math.sin(eAng) * knock;
      }
    }
  }

  private performRangedAttack(): void {
    if (this.enemies.length === 0) return;
    const sorted = [...this.enemies]
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.playerX, a.y - this.playerY) -
          Math.hypot(b.x - this.playerX, b.y - this.playerY),
      )
      .slice(0, this.stats.rangedCount);

    for (let i = 0; i < this.stats.rangedCount; i++) {
      const target = sorted[i % sorted.length];
      const baseAngle = Math.atan2(target.y - this.playerY, target.x - this.playerX);
      const spread = (i - (this.stats.rangedCount - 1) * 0.5) * 0.14;
      const ang = baseAngle + spread;
      this.projectiles.push({
        id: this.nextId++,
        x: this.playerX,
        y: this.playerY,
        vx: Math.cos(ang) * 390,
        vy: Math.sin(ang) * 390,
        radius: 5,
        damage: this.stats.rangedDamage,
        life: 1.25,
        pierce: this.stats.pathLevels.agility >= 3 ? 1 : 0,
        color: '#2dd4bf',
      });
    }
  }

  private updateAllies(dt: number): void {
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const ally = this.allies[i];
      if (ally.life > 0) {
        ally.life -= dt;
        if (ally.life <= 0) {
          this.allies.splice(i, 1);
          continue;
        }
      }
      ally.orbitAngle += dt * 2.6;
      if (ally.attackCooldown > 0) ally.attackCooldown -= dt;

      const target = this.findNearestEnemy(185, ally.x, ally.y);
      const goalX = target
        ? target.x
        : this.playerX + Math.cos(ally.orbitAngle) * 52;
      const goalY = target
        ? target.y
        : this.playerY + Math.sin(ally.orbitAngle) * 52;

      const dx = goalX - ally.x;
      const dy = goalY - ally.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = target ? 245 : 210;
      ally.x += (dx / dist) * Math.min(dist, speed * dt);
      ally.y += (dy / dist) * Math.min(dist, speed * dt);

      if (target && dist <= target.radius + ally.radius + 4 && ally.attackCooldown <= 0) {
        this.damageEnemy(target, Math.max(12, Math.round(this.stats.damage * 0.7)), false);
        ally.attackCooldown = 0.55;
      }
    }
  }

  private damageEnemy(enemy: Enemy, amount: number, isCrit: boolean): void {
    enemy.hp -= amount;
    enemy.hitFlash = 1;
    this.spawnFloat(
      enemy.x + (Math.random() - 0.5) * 14,
      enemy.y - enemy.radius,
      isCrit ? `${amount}!` : `${amount}`,
      isCrit ? '#fde047' : '#fef3c7',
    );
  }

  private handleEnemyKilled(enemy: Enemy): void {
    this.kills += 1;
    this.particles.emitBurst(
      enemy.x,
      enemy.y,
      enemy.kind === 'boss' ? '#f59e0b' : '#a3e635',
      enemy.kind === 'boss' ? 36 : 9,
      50,
      200,
      2.5,
      5.5,
      0.45,
    );

    // Drop XP crystal
    this.gems.push({
      id: this.nextId++,
      x: enemy.x,
      y: enemy.y,
      value: enemy.xpValue,
      magnetized: false,
    });

    // Forest Friend: Spore Charm converts small defeated foes into temporary allies
    if (
      enemy.kind !== 'boss' &&
      this.stats.charmChance > 0 &&
      this.allies.length < 10 &&
      Math.random() < this.stats.charmChance
    ) {
      this.allies.push({
        id: this.nextId++,
        x: enemy.x,
        y: enemy.y,
        radius: 9,
        damage: Math.round(this.stats.damage * 0.7),
        orbitAngle: Math.random() * Math.PI * 2,
        attackCooldown: 0,
        life: 12,
        tint: '#a3e635',
      });
      this.spawnFloat(enemy.x, enemy.y - 16, 'CHARMED!', '#a3e635');
    }

    if (enemy.kind === 'boss') {
      this.audio.playVictory();
      if (!this.bossDefeated) {
        this.bossDefeated = true;
        this.phase = 'victory';
        this.loop.setPaused(true);
        const summary = this.getSummary();
        this.callbacks.onRunFinished(summary);
        this.callbacks.onPhaseChange(this.phase, summary);
      } else {
        this.spawnFloat(enemy.x, enemy.y - 24, 'BOSS SLAIN!', '#fde047');
      }
    }
  }

  private handlePlayerHit(attacker: Enemy): void {
    if (this.hitInvuln > 0) return;

    // Agility dodge check
    if (Math.random() < this.stats.dodgeChance) {
      this.hitInvuln = 0.4;
      this.spawnFloat(this.playerX, this.playerY - 24, 'DODGE!', '#5eead4');
      return;
    }

    if (!this.debug.godMode) {
      const fortressDR = this.fortressTimer > 0 ? 0.55 : 0;
      const totalDR = Math.min(0.8, this.stats.damageReduction + fortressDR);
      const dmg = Math.max(2, Math.round(attacker.damage * (1 - totalDR)));
      this.stats.hp = Math.max(0, this.stats.hp - dmg);
      this.audio.playHit();
      this.shakeTimer = 0.16;
      this.spawnFloat(this.playerX, this.playerY - 22, `-${dmg}`, '#fb7185');
    }

    this.hitInvuln = 0.55;

    // Defense Thorns Reflection!
    const thorns = computeThornsDamage(attacker.damage, this.stats, this.fortressTimer > 0);
    if (thorns > 0) {
      this.damageEnemy(attacker, thorns, false);
      this.particles.emitBurst(this.playerX, this.playerY, '#f59e0b', 10, 60, 170, 2, 4, 0.3);
      this.spawnFloat(attacker.x, attacker.y - 20, `THORN ${thorns}`, '#fbbf24');
    }

    if (this.stats.hp <= 0) {
      this.phase = 'gameover';
      this.audio.playGameOver();
      this.loop.setPaused(true);
      const summary = this.getSummary();
      this.callbacks.onRunFinished(summary);
      this.callbacks.onPhaseChange(this.phase, summary);
    }
  }

  private checkLevelUp(): void {
    const needed = xpForNextLevel(this.level);
    if (this.xp < needed) return;
    this.xp -= needed;
    this.level += 1;

    const choices = rollEvolutionChoices(this.stats, 3);
    if (choices.length === 0) {
      // All cards maxed -> heal bonus
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 25);
      return;
    }

    this.audio.playLevelUp();
    this.pendingChoices = choices;
    this.phase = 'levelup';
    this.loop.setPaused(true);
    this.joystick.reset();
    this.callbacks.onPhaseChange(this.phase, this.getSummary(), this.pendingChoices);
  }

  private spawnEnemyWave(): void {
    const progress = this.survivalTime / BOSS_TIME_SECONDS;
    const count = 2 + Math.floor(progress * 3.5);
    const spawnDist = Math.max(this.width, this.height) * 0.62;

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const roll = Math.random();
      let kind: EnemyKind = 'mite';
      if (progress > 0.45 && roll < 0.22) kind = 'beetle-brute';
      else if (progress > 0.2 && roll < 0.52) kind = 'hornet';

      const hpScale = 1 + progress * 1.65;
      const baseHp = kind === 'beetle-brute' ? 88 : kind === 'hornet' ? 30 : 38;
      const speed = kind === 'hornet' ? 128 : kind === 'beetle-brute' ? 68 : 88;
      const radius = kind === 'beetle-brute' ? 21 : kind === 'hornet' ? 12 : 14;
      const damage = kind === 'beetle-brute' ? 18 : 11;

      this.enemies.push({
        id: this.nextId++,
        kind,
        x: this.playerX + Math.cos(ang) * spawnDist,
        y: this.playerY + Math.sin(ang) * spawnDist,
        vx: 0,
        vy: 0,
        radius,
        hp: Math.round(baseHp * hpScale),
        maxHp: Math.round(baseHp * hpScale),
        speed: speed * (1 + Math.min(0.45, progress * 0.25)),
        damage: Math.round(damage * (1 + progress * 0.45)),
        xpValue: kind === 'beetle-brute' ? 12 : 5,
        hitFlash: 0,
        wobble: Math.random() * Math.PI * 2,
      });
    }
  }

  private spawnBoss(): void {
    this.audio.playBossSpawn();
    const ang = -Math.PI / 2;
    const spawnDist = this.height * 0.42;
    const endlessScale = this.endlessMode ? 1.6 : 1;
    const maxHp = Math.round(1350 * endlessScale);

    this.enemies.push({
      id: this.nextId++,
      kind: 'boss',
      x: this.playerX + Math.cos(ang) * spawnDist,
      y: this.playerY + Math.sin(ang) * spawnDist,
      vx: 0,
      vy: 0,
      radius: 38,
      hp: maxHp,
      maxHp,
      speed: 78,
      damage: 24,
      xpValue: 60,
      hitFlash: 0,
      wobble: 0,
    });
    this.shakeTimer = 0.35;
  }

  private findNearestEnemy(maxRange: number, fromX = this.playerX, fromY = this.playerY): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - fromX, e.y - fromY);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private spawnFloat(x: number, y: number, text: string, color: string): void {
    this.floatingNums.push({ x, y, text, color, life: 0.65, maxLife: 0.65 });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    }

    // Organic Forest & Tidepool Ground (No cyber neon!)
    ctx.fillStyle = '#1b2b21';
    ctx.fillRect(0, 0, this.width, this.height);

    const camX = this.playerX - this.width * 0.5;
    const camY = this.playerY - this.height * 0.5;

    this.renderNatureGround(ctx, camX, camY);

    ctx.save();
    ctx.translate(-camX, -camY);

    // XP Gems (glowing amber/dew seeds)
    for (const g of this.gems) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Slash effects
    for (const s of this.slashes) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.fullCircle ? 10 : 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (s.fullCircle) {
        ctx.arc(s.x, s.y, s.radius * (1.15 - alpha * 0.25), 0, Math.PI * 2);
      } else {
        ctx.arc(s.x, s.y, s.radius, s.angle - 1.05, s.angle + 1.05);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Forest Allies (friendly beetles)
    for (const ally of this.allies) {
      ctx.save();
      ctx.translate(ally.x, ally.y);
      ctx.fillStyle = ally.tint;
      ctx.beginPath();
      ctx.arc(0, 0, ally.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecfccb';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(-3, -2, 2, 0, Math.PI * 2);
      ctx.arc(3, -2, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Enemies
    for (const e of this.enemies) {
      this.renderEnemy(ctx, e);
    }

    // Projectiles (spines / tide bubbles)
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Evolving Crab
    this.renderCrab(ctx);

    // Particles & Floating Numbers
    this.particles.renderParticles(ctx);
    ctx.textAlign = 'center';
    ctx.font = '800 13px system-ui, sans-serif';
    for (const fn of this.floatingNums) {
      ctx.globalAlpha = Math.max(0, fn.life / fn.maxLife);
      ctx.fillStyle = fn.color;
      ctx.fillText(fn.text, fn.x, fn.y);
    }
    ctx.globalAlpha = 1;

    // Debug hitboxes
    if (this.debug.showHitboxes) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, 17, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, this.stats.clawRange, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#22c55e';
      for (const e of this.enemies) {
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();

    // Floating virtual joystick indicator (screen space)
    const jv = this.joystick.getVisualState();
    if (jv.active && this.phase === 'playing') {
      ctx.save();
      ctx.strokeStyle = 'rgba(236, 253, 245, 0.35)';
      ctx.fillStyle = 'rgba(236, 253, 245, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(jv.originX, jv.originY, jv.maxRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.beginPath();
      ctx.arc(jv.knobX, jv.knobY, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private renderNatureGround(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    const tile = 96;
    const startX = Math.floor(camX / tile) - 1;
    const endX = Math.ceil((camX + this.width) / tile) + 1;
    const startY = Math.floor(camY / tile) - 1;
    const endY = Math.ceil((camY + this.height) / tile) + 1;

    for (let gx = startX; gx <= endX; gx++) {
      for (let gy = startY; gy <= endY; gy++) {
        const hash = Math.abs(Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453) % 1;
        const sx = gx * tile - camX + (hash * 40);
        const sy = gy * tile - camY + (((hash * 17) % 1) * 40);

        if (hash < 0.38) {
          // Moss patch
          ctx.fillStyle = 'rgba(54, 83, 62, 0.55)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, 22, 14, hash * 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (hash < 0.65) {
          // Small smooth river pebble
          ctx.fillStyle = 'rgba(100, 116, 104, 0.28)';
          ctx.beginPath();
          ctx.arc(sx, sy, 5 + (hash * 5), 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Tiny grass tuft
          ctx.strokeStyle = 'rgba(132, 204, 22, 0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 4, sy - 9);
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 4, sy - 8);
          ctx.stroke();
        }
      }
    }
  }

  private renderCrab(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(this.playerX, this.playerY);
    if (this.stealthTimer > 0) ctx.globalAlpha = 0.42;
    else if (this.hitInvuln > 0 && Math.floor(this.hitInvuln * 16) % 2 === 0) ctx.globalAlpha = 0.55;

    const dominant = getDominantPath(this.stats);
    const shellColor = PATH_COLORS[dominant];

    // Defense: Thorn Fortress / Thorns aura ring
    if (this.stats.thornsRatio > 0 || this.fortressTimer > 0) {
      ctx.save();
      ctx.strokeStyle = this.fortressTimer > 0 ? '#fbbf24' : 'rgba(217, 155, 38, 0.55)';
      ctx.lineWidth = this.fortressTimer > 0 ? 3.5 : 2;
      const spikes = 8 + this.stats.pathLevels.defense * 2;
      const r = 24;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes + this.survivalTime * 1.4;
        const rad = i % 2 === 0 ? r + 6 : r - 1;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // 6 Scuttling Legs
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const legStretch = 1 + this.stats.pathLevels.agility * 0.08;
    for (let side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const swing = Math.sin(this.walkCycle + i * 1.3 + side) * 4;
        ctx.beginPath();
        ctx.moveTo(side * 12, i * 6);
        ctx.lineTo(side * (23 * legStretch), i * 8 + swing);
        ctx.stroke();
      }
    }

    // Pincers (grow larger with Offense path!)
    const clawScale = 1 + this.stats.pathLevels.offense * 0.18;
    ctx.fillStyle = this.stats.pathLevels.offense > 0 ? '#dc2626' : '#ea580c';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 15, -13);
      ctx.scale(clawScale, clawScale);
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0.35, Math.PI * 1.85);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Main Crab Carapace (organic oval shell)
    ctx.fillStyle = shellColor;
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Forest Friend: sprouting moss leaves on back
    if (this.stats.pathLevels.forest > 0) {
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.ellipse(-5, 2, 6, 3.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(5, 2, 6, 3.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cute Stalk Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6, -11, 3.6, 0, Math.PI * 2);
    ctx.arc(6, -11, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-6, -11.5, 1.8, 0, Math.PI * 2);
    ctx.arc(6, -11.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    ctx.save();
    ctx.translate(e.x, e.y);

    const fill =
      e.hitFlash > 0.2
        ? '#ffffff'
        : e.kind === 'boss'
          ? '#7c2d12'
          : e.kind === 'beetle-brute'
            ? '#6b21a8'
            : e.kind === 'hornet'
              ? '#ca8a04'
              : '#4d7c0f';

    ctx.fillStyle = fill;
    ctx.strokeStyle = e.kind === 'boss' ? '#fbbf24' : '#142016';
    ctx.lineWidth = e.kind === 'boss' ? 3.5 : 2;

    const bob = Math.sin(e.wobble) * 1.5;
    ctx.beginPath();
    ctx.ellipse(0, bob, e.radius, e.radius * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = e.kind === 'boss' ? '#fde047' : '#fef2f2';
    ctx.beginPath();
    ctx.arc(-e.radius * 0.32, -e.radius * 0.15 + bob, e.kind === 'boss' ? 5 : 2.4, 0, Math.PI * 2);
    ctx.arc(e.radius * 0.32, -e.radius * 0.15 + bob, e.kind === 'boss' ? 5 : 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Small HP bar for brutes and boss
    if (e.kind === 'beetle-brute' || e.kind === 'boss') {
      const bw = e.radius * 1.8;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(-bw * 0.5, -e.radius - 10, bw, 4);
      ctx.fillStyle = e.kind === 'boss' ? '#f59e0b' : '#ef4444';
      ctx.fillRect(-bw * 0.5, -e.radius - 10, bw * Math.max(0, e.hp / e.maxHp), 4);
    }

    ctx.restore();
  }
}
