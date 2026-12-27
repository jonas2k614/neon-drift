import { GameLoop, ParticleSystem, SynthAudio, VirtualJoystick } from '../../engine';
import {
  PATH_COLORS,
  applyEvolutionCard,
  computeDeaggroDuration,
  computeEnemyDetectRadius,
  computeMantisMeleeBonus,
  computePermanentAllyCap,
  computeThornsDamage,
  createBaseCrabStats,
  getDominantPath,
  getSecondaryPath,
  hasInsectWings,
  hasSynergy,
  rollEvolutionChoices,
  xpForNextLevel,
} from './evolution';
import type {
  Afterimage,
  BossTelegraph,
  CrabDebugOptions,
  CrabPhase,
  CrabRunSummary,
  CrabStats,
  Enemy,
  EnemyKind,
  EvoCard,
  ForestAlly,
  MapBush,
  MapFruit,
  MapGreatTree,
  MapOwl,
  PathChest,
  Projectile,
  SlashEffect,
  XpGem,
} from './types';
import { computeEdgeArrow, generateForestWorld } from './world';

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

const BOSS_TIME_SECONDS = 180; // 3:00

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
  private eliteSpawned = false;
  private bossSpawned = false;
  private bossDefeated = false;
  private endlessMode = false;
  private nextEndlessBossTime = 300;
  private bossSkillTimer = 3.2;
  private bossNextSkill: 'charge' | 'cone' = 'charge';

  private meleeTimer = 0;
  private rangedTimer = 0;
  private spawnTimer = 0.6;
  private stealthTimer = 0;
  private fortressTimer = 0;
  private frenzyTimer = 0;
  private flightTimer = 0;
  private ambushStacks = 0;
  private skillCooldown = 0;
  private skillMaxCooldown = 6.5;

  // Synergy & Secondary Skill trackers
  private venomStormDist = 0;
  private afterimageTimer = 0;
  private secondaryAttackCounter = 0;
  private barrierShield = 0;
  private barrierCooldown = 3;
  private skitterDist = 0;
  private skitterSpeedTimer = 0;

  // Phase 2: Forest World & Flight Camera
  private bushes: MapBush[] = [];
  private greatTrees: MapGreatTree[] = [];
  private fruits: MapFruit[] = [];
  private owl: MapOwl = { active: false, x: 0, y: 0, life: 0, bob: 0 };
  private owlSpawnTimer = 40;
  private bushDwellTimer = 0;
  private bushAmbushGranted = false;
  private flightCooldown = 0;
  private cameraZoom = 1;

  private enemies: Enemy[] = [];
  private allies: ForestAlly[] = [];
  private projectiles: Projectile[] = [];
  private gems: XpGem[] = [];
  private pathChests: PathChest[] = [];
  private bossTelegraphs: BossTelegraph[] = [];
  private slashes: SlashEffect[] = [];
  private afterimages: Afterimage[] = [];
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
    this.particles = new ParticleSystem(240, 12);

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
    this.eliteSpawned = false;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.endlessMode = false;
    this.nextEndlessBossTime = 300;
    this.bossSkillTimer = 3.2;
    this.bossNextSkill = 'charge';
    this.meleeTimer = 0.2;
    this.rangedTimer = 0.4;
    this.spawnTimer = 0.5;
    this.stealthTimer = 0;
    this.fortressTimer = 0;
    this.frenzyTimer = 0;
    this.flightTimer = 0;
    this.ambushStacks = 0;
    this.skillCooldown = 0;
    this.hitInvuln = 0;
    this.dashTimer = 0;
    this.venomStormDist = 0;
    this.afterimageTimer = 0;
    this.secondaryAttackCounter = 0;
    this.barrierShield = 0;
    this.barrierCooldown = 3;
    this.skitterDist = 0;
    this.skitterSpeedTimer = 0;
    const world = generateForestWorld();
    this.bushes = world.bushes;
    this.greatTrees = world.greatTrees;
    this.fruits = world.fruits;
    this.owl = { active: false, x: 0, y: 0, life: 0, bob: 0 };
    this.owlSpawnTimer = 40;
    this.bushDwellTimer = 0;
    this.bushAmbushGranted = false;
    this.flightCooldown = 0;
    this.cameraZoom = 1;
    this.enemies = [];
    this.allies = [];
    this.projectiles = [];
    this.gems = [];
    this.pathChests = [];
    this.bossTelegraphs = [];
    this.slashes = [];
    this.afterimages = [];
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
    const prevSynergy = this.stats.activeSynergy;
    applyEvolutionCard(this.stats, cardId);
    this.audio.playClick();
    this.syncPermanentAllies();

    if (this.stats.activeSynergy && this.stats.activeSynergy !== prevSynergy) {
      this.spawnFloat(this.playerX, this.playerY - 38, '共鳴啟動！', '#fde047');
      this.audio.playVictory();
    }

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

    // Mantis Raid synergy: active skill always grants a forward lunge dash
    if (hasSynergy(this.stats, 'mantis-raid')) {
      this.dashTimer = Math.max(this.dashTimer, 0.22);
      this.dashVx = Math.cos(this.facingAngle) * 520;
      this.dashVy = Math.sin(this.facingAngle) * 520;
    }

    if (path === 'offense') {
      const radius = this.stats.attackRange * 1.95;
      const dmg = Math.round(this.stats.attack * 2.8 * computeMantisMeleeBonus(this.stats));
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
      // Heavy Beetle synergy: 3s thorn shield after Crusher Slam
      if (hasSynergy(this.stats, 'heavy-beetle')) {
        this.fortressTimer = Math.max(this.fortressTimer, 3.0);
        this.spawnFloat(this.playerX, this.playerY - 30, 'THORN SHIELD 3s', '#fbbf24');
      }
    } else if (path === 'defense') {
      this.fortressTimer = 3.5;
      const heal = Math.round(this.stats.maxHp * 0.16);
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
      this.spawnFloat(this.playerX, this.playerY - 26, `+${heal} HP`, '#86efac');
      this.particles.emitBurst(this.playerX, this.playerY, '#d99b26', 22, 60, 200, 3, 5, 0.5);
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 135) {
          this.damageEnemy(e, Math.round(this.stats.attack * 1.6), false);
        }
      }
    } else if (path === 'forest') {
      const dur = computeDeaggroDuration(this.stats.stealth) + 1.5;
      this.stealthTimer = Math.max(this.stealthTimer, dur);
      this.particles.emitBurst(this.playerX, this.playerY, '#5da649', 22, 50, 180, 3, 6, 0.55);
      for (let i = 0; i < 3; i++) {
        this.allies.push({
          id: this.nextId++,
          x: this.playerX + Math.cos((i * Math.PI * 2) / 3) * 34,
          y: this.playerY + Math.sin((i * Math.PI * 2) / 3) * 34,
          radius: 9,
          damage: Math.round(this.stats.attack * 0.72),
          orbitAngle: (i * Math.PI * 2) / 3,
          attackCooldown: 0,
          life: 10,
          tint: '#84cc16',
        });
      }
    } else {
      // Agility: Gale Volley + dash
      this.dashTimer = 0.24;
      this.hitInvuln = Math.max(this.hitInvuln, 0.38);
      this.dashVx = Math.cos(this.facingAngle) * 520;
      this.dashVy = Math.sin(this.facingAngle) * 520;
      this.particles.emitBurst(this.playerX, this.playerY, '#2aa198', 18, 80, 220, 2.5, 5, 0.4);
      const spikes = 8 + this.stats.attackCount * 2;
      const phantom = hasSynergy(this.stats, 'phantom-swarm');
      for (let i = 0; i < spikes; i++) {
        const a = (i * Math.PI * 2) / spikes;
        this.projectiles.push({
          id: this.nextId++,
          x: this.playerX,
          y: this.playerY,
          vx: Math.cos(a) * 360,
          vy: Math.sin(a) * 360,
          radius: 5,
          damage: Math.round(this.stats.attack * 0.85),
          life: 1.1,
          pierce: 1,
          color: phantom ? '#a3e635' : '#2dd4bf',
          pollenTrail: phantom,
          marksTarget: phantom,
        });
      }
    }
  }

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
      secondaryPath: getSecondaryPath(this.stats),
      activeSynergy: this.stats.activeSynergy,
      bossDefeated: this.bossDefeated,
      endlessMode: this.endlessMode,
      hp: Math.ceil(this.stats.hp),
      maxHp: this.stats.maxHp,
      barrierShield: Math.ceil(this.barrierShield),
      xp: this.xp,
      xpNeeded: xpForNextLevel(this.level),
      skillCooldown: this.skillCooldown,
      skillMaxCooldown: this.skillMaxCooldown,
      stealthTimer: this.stealthTimer,
      fortressTimer: this.fortressTimer,
      frenzyTimer: this.frenzyTimer,
      flightTimer: this.flightTimer,
      ambushStacks: this.ambushStacks,
      hasWings: hasInsectWings(this.stats),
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
    const cap = computePermanentAllyCap(this.stats);
    let permCount = this.allies.filter((a) => a.life < 0).length;
    // Trim excess permanent beetles if secondary/primary shifted away from Forest
    while (permCount > cap) {
      const idx = this.allies.findIndex((a) => a.life < 0);
      if (idx === -1) break;
      this.allies.splice(idx, 1);
      permCount -= 1;
    }
    for (let i = permCount; i < cap; i++) {
      this.allies.push({
        id: this.nextId++,
        x: this.playerX + 36,
        y: this.playerY,
        radius: 9,
        damage: Math.round(this.stats.attack * 0.42),
        orbitAngle: (i * Math.PI * 2) / Math.max(1, cap),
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

    if (this.phase !== 'playing') return;

    this.survivalTime += dt;
    if (this.hitInvuln > 0) this.hitInvuln = Math.max(0, this.hitInvuln - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.stealthTimer > 0) this.stealthTimer = Math.max(0, this.stealthTimer - dt);
    if (this.fortressTimer > 0) this.fortressTimer = Math.max(0, this.fortressTimer - dt);
    if (this.frenzyTimer > 0) this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
    if (this.flightTimer > 0) this.flightTimer = Math.max(0, this.flightTimer - dt);
    if (this.flightCooldown > 0) this.flightCooldown = Math.max(0, this.flightCooldown - dt);
    if (this.skitterSpeedTimer > 0) this.skitterSpeedTimer = Math.max(0, this.skitterSpeedTimer - dt);

    // Secondary Skill (Defense — 自動護甲): every 10s generate Shell Barrier
    if (this.stats.secondaryPath === 'defense') {
      if (this.barrierShield <= 0) {
        this.barrierCooldown -= dt;
        if (this.barrierCooldown <= 0) {
          const lv = Math.max(1, this.stats.pathLevels.defense);
          const ratio = Math.min(0.32, 0.15 + (lv - 1) * 0.03);
          this.barrierShield = Math.round(this.stats.maxHp * ratio);
          this.barrierCooldown = 10;
          this.particles.emitBurst(this.playerX, this.playerY, '#fbbf24', 10, 40, 120, 2, 4, 0.35);
          this.spawnFloat(this.playerX, this.playerY - 26, `自動護甲 +${this.barrierShield}`, '#fbbf24');
        }
      }
    } else {
      this.barrierShield = 0;
    }

    // Passive sustain: Defense carapace regen + Forest stealth recovery
    const passiveRegen =
      this.stats.pathLevels.defense * 1.4 + (this.stealthTimer > 0 ? 3.0 : 0);
    if (passiveRegen > 0 && this.stats.hp < this.stats.maxHp) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + passiveRegen * dt);
    }

    const targetZoom = this.flightTimer > 0 ? 0.75 : 1.0;
    this.cameraZoom += (targetZoom - this.cameraZoom) * Math.min(1, rawDt * 6.5);

    this.updateWorldInteractions(dt);

    // Movement
    const prevX = this.playerX;
    const prevY = this.playerY;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerX += this.dashVx * dt;
      this.playerY += this.dashVy * dt;
    } else {
      const vec = this.joystick.getVector();
      const stealthBoost = this.stealthTimer > 0 ? 1.22 : 1;
      const skitterBoost = this.skitterSpeedTimer > 0 ? 1.1 : 1;
      if (vec.magnitude > 0.01) {
        this.playerX += vec.x * this.stats.moveSpeed * stealthBoost * skitterBoost * dt;
        this.playerY += vec.y * this.stats.moveSpeed * stealthBoost * skitterBoost * dt;
        this.facingAngle = vec.angle;
        this.walkCycle += dt * 11 * vec.magnitude;
      }
    }

    const movedDist = Math.hypot(this.playerX - prevX, this.playerY - prevY);

    // Secondary Skill (Agility — 滑步毒針): every 130px moved fires auto spines + brief speed boost
    if (this.stats.secondaryPath === 'agility' && movedDist > 0.5) {
      this.skitterDist += movedDist;
      if (this.skitterDist >= 130) {
        this.skitterDist = 0;
        this.skitterSpeedTimer = 1.0;
        const lv = Math.max(1, this.stats.pathLevels.agility);
        const count = Math.min(4, 1 + lv);
        const sorted = [...this.enemies]
          .sort(
            (a, b) =>
              Math.hypot(a.x - this.playerX, a.y - this.playerY) -
              Math.hypot(b.x - this.playerX, b.y - this.playerY),
          )
          .slice(0, count);
        const phantom = hasSynergy(this.stats, 'phantom-swarm');
        for (let i = 0; i < count; i++) {
          const t = sorted[i % Math.max(1, sorted.length)];
          const ang = t
            ? Math.atan2(t.y - this.playerY, t.x - this.playerX)
            : this.facingAngle + Math.PI + (i - 0.5) * 0.25;
          this.projectiles.push({
            id: this.nextId++,
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(ang) * 380,
            vy: Math.sin(ang) * 380,
            radius: 4.5,
            damage: Math.round(this.stats.attack * 0.45),
            life: 1.0,
            pierce: 0,
            color: phantom ? '#a3e635' : '#2dd4bf',
            pollenTrail: phantom,
            marksTarget: phantom,
          });
        }
      }
    }

    // Mantis Raid visual: afterimages while moving
    if (hasSynergy(this.stats, 'mantis-raid') && movedDist > 1.2) {
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.07;
        this.afterimages.push({
          x: prevX,
          y: prevY,
          life: 0.24,
          maxLife: 0.24,
          color: '#fb7185',
        });
      }
    }

    // Venom Storm synergy: during Thorn Fortress, moving sprays poison needles around
    if (hasSynergy(this.stats, 'venom-storm') && this.fortressTimer > 0) {
      this.venomStormDist += movedDist;
      if (this.venomStormDist >= 42) {
        this.venomStormDist = 0;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI * 2) / 6 + this.survivalTime;
          this.projectiles.push({
            id: this.nextId++,
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(a) * 320,
            vy: Math.sin(a) * 320,
            radius: 4.5,
            damage: Math.round(this.stats.attack * 0.65),
            life: 0.9,
            pierce: 0,
            color: '#34d399',
          });
        }
      }
    }

    // Phase 3: 1:30 Elite Venom Beetle, 3:00 Boss & Endless Bosses
    if (!this.eliteSpawned && this.survivalTime >= 90) {
      this.eliteSpawned = true;
      this.spawnEliteVenomBeetle();
    }
    if (!this.bossSpawned && this.survivalTime >= BOSS_TIME_SECONDS) {
      this.bossSpawned = true;
      this.spawnBoss();
    } else if (this.endlessMode && this.survivalTime >= this.nextEndlessBossTime) {
      this.nextEndlessBossTime += 120;
      this.spawnBoss();
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 84) {
      this.spawnEnemyWave();
      if (this.survivalTime < 60) {
        this.spawnTimer = 1.25; // 0:00-1:00 築基期
      } else if (this.survivalTime < 120) {
        this.spawnTimer = 0.85; // 1:00-2:00 成型期
      } else {
        this.spawnTimer = 0.42; // 2:00-3:00 狂潮期 & 無盡
      }
    }

    const effectiveRate = this.stats.attackSpeed * (this.frenzyTimer > 0 ? 1.3 : 1);

    // Auto Melee Claw Attack
    this.meleeTimer -= dt;
    if (this.meleeTimer <= 0) {
      this.performMeleeAttack();
      this.meleeTimer = 1 / effectiveRate;
    }

    // Auto Ranged Spine Attack (Agility path >= 1)
    if (this.stats.pathLevels.agility > 0) {
      this.rangedTimer -= dt;
      if (this.rangedTimer <= 0) {
        this.performRangedAttack();
        this.rangedTimer = Math.max(0.28, 0.92 / Math.sqrt(effectiveRate));
      }
    }

    this.updateAllies(dt);
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    this.updateBossTelegraphs(dt);
    this.updateGems(dt);
    this.updatePathChests(dt);

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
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
    const ambushBonusRange = this.ambushStacks > 0 ? 1.3 : 1;
    const range = this.stats.attackRange * ambushBonusRange;
    const nearest = this.findNearestEnemy(range + 45);
    const angle = nearest
      ? Math.atan2(nearest.y - this.playerY, nearest.x - this.playerX)
      : this.facingAngle;

    this.audio.playAttack();
    const strikeCount = Math.min(3, this.stats.attackCount);
    for (let s = 0; s < strikeCount; s++) {
      const spread = strikeCount > 1 ? (s - (strikeCount - 1) * 0.5) * 0.55 : 0;
      this.slashes.push({
        x: this.playerX,
        y: this.playerY,
        angle: angle + spread,
        radius: range,
        life: 0.18,
        maxLife: 0.18,
        color: this.stats.pathLevels.offense > 0 ? '#f87171' : '#fcd34d',
      });
    }

    // Ambush Jaws synergy: breaking stealth or bush ambush guarantees 250% crit
    const breakingStealth = this.stealthTimer > 0 || this.ambushStacks > 0;
    const isAmbushJawsCrit = breakingStealth && hasSynergy(this.stats, 'ambush-jaws');
    const ambushMult = isAmbushJawsCrit ? 2.5 : this.ambushStacks > 0 ? 1.5 : 1;
    const mantisMult = computeMantisMeleeBonus(this.stats);
    const offenseBonus = 1 + this.stats.pathLevels.offense * 0.1;
    const multiStrike = 1 + Math.max(0, this.stats.attackCount - 1) * 0.35;

    // Secondary Skill (Offense — 裂甲追擊): every 3rd attack triggers crimson follow-up + armor break
    let triggerRending = false;
    if (this.stats.secondaryPath === 'offense') {
      this.secondaryAttackCounter += 1;
      if (this.secondaryAttackCounter >= 3) {
        this.secondaryAttackCounter = 0;
        triggerRending = true;
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle,
          radius: range * 1.15,
          life: 0.22,
          maxLife: 0.22,
          color: '#ef4444',
        });
      }
    }

    let hitAny = false;
    for (const e of this.enemies) {
      const dx = e.x - this.playerX;
      const dy = e.y - this.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > range + e.radius) continue;
      const eAng = Math.atan2(dy, dx);
      let diff = Math.abs(eAng - angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff <= 1.15 + (strikeCount - 1) * 0.25) {
        const rendingRatio = triggerRending
          ? 0.45 + 0.08 * Math.max(0, this.stats.pathLevels.offense - 1)
          : 0;
        const dmg = Math.round(
          this.stats.attack *
            offenseBonus *
            multiStrike *
            mantisMult *
            ambushMult *
            (1 + rendingRatio),
        );
        if (triggerRending) {
          e.vulnerableTimer = 3.0;
        }
        this.damageEnemy(e, dmg, isAmbushJawsCrit || triggerRending);
        hitAny = true;
        const knock = e.kind === 'boss' ? 4 : 18;
        e.x += Math.cos(eAng) * knock;
        e.y += Math.sin(eAng) * knock;
      }
    }

    if (hitAny) {
      if (this.ambushStacks > 0) this.ambushStacks = 0;
      if (this.stealthTimer > 0 && isAmbushJawsCrit) {
        this.stealthTimer = 0;
        this.spawnFloat(this.playerX, this.playerY - 30, 'AMBUSH 250%!', '#84cc16');
      }
    }
  }

  private performRangedAttack(): void {
    if (this.enemies.length === 0) return;
    const count = Math.min(5, this.stats.attackCount + Math.floor(this.stats.pathLevels.agility / 2));
    const sorted = [...this.enemies]
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.playerX, a.y - this.playerY) -
          Math.hypot(b.x - this.playerX, b.y - this.playerY),
      )
      .slice(0, count);

    const phantom = hasSynergy(this.stats, 'phantom-swarm');
    for (let i = 0; i < count; i++) {
      const target = sorted[i % sorted.length];
      const baseAngle = Math.atan2(target.y - this.playerY, target.x - this.playerX);
      const spread = (i - (count - 1) * 0.5) * 0.14;
      const ang = baseAngle + spread;
      this.projectiles.push({
        id: this.nextId++,
        x: this.playerX,
        y: this.playerY,
        vx: Math.cos(ang) * 390,
        vy: Math.sin(ang) * 390,
        radius: 5,
        damage: Math.round(this.stats.attack * 0.52),
        life: 1.25,
        pierce: this.stats.pathLevels.agility >= 3 ? 1 : 0,
        color: phantom ? '#a3e635' : '#2dd4bf',
        pollenTrail: phantom,
        marksTarget: phantom,
      });
    }
  }

  private updateAllies(dt: number): void {
    const hasThornSymbiosis = hasSynergy(this.stats, 'thorn-symbiosis');
    const hasPhantomSwarm = hasSynergy(this.stats, 'phantom-swarm');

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

      // Phantom Swarm synergy: allies prioritize marked targets
      let target: Enemy | null = null;
      if (hasPhantomSwarm) {
        target = this.enemies.find((e) => e.markedTimer > 0) ?? null;
      }
      if (!target) {
        target = this.findNearestEnemy(195, ally.x, ally.y);
      }

      const goalX = target ? target.x : this.playerX + Math.cos(ally.orbitAngle) * 52;
      const goalY = target ? target.y : this.playerY + Math.sin(ally.orbitAngle) * 52;

      const dx = goalX - ally.x;
      const dy = goalY - ally.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = target ? 255 : 210;
      ally.x += (dx / dist) * Math.min(dist, speed * dt);
      ally.y += (dy / dist) * Math.min(dist, speed * dt);

      if (target && dist <= target.radius + ally.radius + 5 && ally.attackCooldown <= 0) {
        const thornBonus = hasThornSymbiosis ? Math.round(this.stats.defense * 0.9) : 0;
        this.damageEnemy(
          target,
          Math.max(10, Math.round(this.stats.attack * 0.42) + thornBonus),
          false,
        );
        ally.attackCooldown = 0.68;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.pollenTrail && Math.random() < 0.45) {
        this.particles.emitBurst(p.x, p.y, '#bef264', 1, 5, 25, 1.5, 2.5, 0.25);
      }
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      if (p.fromEnemy) {
        if (Math.hypot(p.x - this.playerX, p.y - this.playerY) <= 17 + p.radius) {
          this.applyDirectPlayerDamage(p.damage);
          this.projectiles.splice(i, 1);
        }
        continue;
      }
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + p.radius) {
          this.damageEnemy(e, p.damage, false);
          if (p.marksTarget) {
            e.markedTimer = 4.0;
          }
          p.pierce -= 1;
          if (p.pierce < 0) {
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const detectRadius = computeEnemyDetectRadius(this.stats.stealth);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.handleEnemyKilled(e);
        this.enemies.splice(i, 1);
        continue;
      }
      e.wobble += dt * 7;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      if (e.markedTimer > 0) e.markedTimer = Math.max(0, e.markedTimer - dt);
      if (e.vulnerableTimer > 0) e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);
      if (e.aggroLostTimer > 0) e.aggroLostTimer = Math.max(0, e.aggroLostTimer - dt);

      const dx = this.playerX - e.x;
      const dy = this.playerY - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      const lostAggro =
        e.kind !== 'boss' &&
        (this.stealthTimer > 0 || e.aggroLostTimer > 0 || dist > detectRadius + 160);

      if (lostAggro) {
        const wander = Math.sin(e.wobble * 0.4 + e.id) * 1.4;
        e.x += Math.cos(wander) * e.speed * 0.42 * dt;
        e.y += Math.sin(wander) * e.speed * 0.42 * dt;
      } else {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;

        // Hornets fire ranged stingers (can hit airborne players!)
        if (e.kind === 'hornet' && dist < 290) {
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            e.shootTimer = 3.2;
            const ang = Math.atan2(dy, dx);
            this.projectiles.push({
              id: this.nextId++,
              x: e.x,
              y: e.y,
              vx: Math.cos(ang) * 210,
              vy: Math.sin(ang) * 210,
              radius: 4.5,
              damage: Math.max(8, Math.round(e.damage * 0.85)),
              life: 1.8,
              pierce: 0,
              color: '#facc15',
              fromEnemy: true,
            });
          }
        }

        // Boss alternates Linear Charge & Cone Ground Slam red telegraphs
        if (e.kind === 'boss') {
          this.bossSkillTimer -= dt;
          if (this.bossSkillTimer <= 0 && this.bossTelegraphs.length === 0) {
            this.bossSkillTimer = 3.6;
            const ang = Math.atan2(dy, dx);
            if (this.bossNextSkill === 'charge') {
              this.bossTelegraphs.push({
                kind: 'charge',
                x: e.x,
                y: e.y,
                angle: ang,
                length: 340,
                width: 64,
                timer: 1.15,
                duration: 1.15,
              });
              this.bossNextSkill = 'cone';
            } else {
              this.bossTelegraphs.push({
                kind: 'cone',
                x: e.x,
                y: e.y,
                angle: ang,
                length: 215,
                width: 0.65,
                timer: 1.25,
                duration: 1.25,
              });
              this.bossNextSkill = 'charge';
            }
          }
        }
      }

      // Soft separation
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

      if (dist <= e.radius + 17) {
        this.handlePlayerHit(e);
      }
    }
  }

  private updateGems(dt: number): void {
    const pickupRadius = 72;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = this.playerX - g.x;
      const dy = this.playerY - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= pickupRadius) g.magnetized = true;
      if (g.magnetized && dist > 1) {
        g.x += (dx / dist) * 360 * dt;
        g.y += (dy / dist) * 360 * dt;
      }
      if (dist <= 22) {
        this.xp += Math.round(g.value * this.stats.xpBonus);
        this.gems.splice(i, 1);
        this.audio.playPickup('orb');
        this.checkLevelUp();
      }
    }
  }

  private damageEnemy(enemy: Enemy, amount: number, isCrit: boolean): void {
    const vulnMult =
      enemy.vulnerableTimer > 0
        ? 1.15 + 0.03 * Math.max(0, this.stats.pathLevels.offense - 1)
        : 1;
    const finalAmt = Math.round(amount * vulnMult);
    enemy.hp -= finalAmt;
    enemy.hitFlash = 1;
    if (this.stats.lifesteal > 0 && this.stats.hp < this.stats.maxHp) {
      const heal = finalAmt * this.stats.lifesteal;
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
    }
    this.spawnFloat(
      enemy.x + (Math.random() - 0.5) * 14,
      enemy.y - enemy.radius,
      isCrit ? `${finalAmt}!` : `${finalAmt}`,
      isCrit ? '#fde047' : '#fef3c7',
    );
  }

  private handleEnemyKilled(enemy: Enemy): void {
    this.kills += 1;
    // Secondary Skill (Forest — 森靈庇護): 15% chance on kill to heal +4 HP
    if (this.stats.secondaryPath === 'forest' && Math.random() < 0.15) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 4);
      this.spawnFloat(this.playerX, this.playerY - 22, '+4 露珠', '#86efac');
    }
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
    this.gems.push({
      id: this.nextId++,
      x: enemy.x,
      y: enemy.y,
      value: enemy.xpValue,
      magnetized: false,
    });

    if (enemy.kind === 'elite-venom') {
      this.pathChests.push({ id: this.nextId++, x: enemy.x, y: enemy.y, pulse: 0 });
      this.spawnFloat(enemy.x, enemy.y - 24, '掉落：路線進化箱！', '#fde047');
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

  private applyDirectPlayerDamage(rawDamage: number): void {
    if (this.hitInvuln > 0) return;
    if (!this.debug.godMode) {
      const fortressDR = this.fortressTimer > 0 ? 0.55 : 0;
      const armorMit = this.stats.defense / (this.stats.defense + 40);
      const totalDR = Math.min(0.82, armorMit + fortressDR);
      let dmg = Math.max(2, Math.round(rawDamage * (1 - totalDR)));

      // Secondary Skill (Defense — 自動護甲): absorb with Shell Barrier first
      if (this.barrierShield > 0) {
        const absorbed = Math.min(this.barrierShield, dmg);
        this.barrierShield -= absorbed;
        dmg -= absorbed;
        if (this.barrierShield <= 0) {
          // Barrier shattered -> AoE thorn burst + knockback!
          this.audio.playShieldBreak();
          const burstDmg = Math.max(18, computeThornsDamage(rawDamage, this.stats, true));
          this.particles.emitBurst(this.playerX, this.playerY, '#fbbf24', 20, 80, 240, 2.5, 5, 0.4);
          this.spawnFloat(this.playerX, this.playerY - 28, '護甲反震!', '#fbbf24');
          for (const e of this.enemies) {
            const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
            if (dist <= 90 + e.radius) {
              this.damageEnemy(e, burstDmg, false);
              const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
              const push = e.kind === 'boss' ? 12 : 48;
              e.x += Math.cos(ang) * push;
              e.y += Math.sin(ang) * push;
            }
          }
        }
      }

      if (dmg > 0) {
        this.stats.hp = Math.max(0, this.stats.hp - dmg);
        this.audio.playHit();
        this.shakeTimer = 0.16;
        this.spawnFloat(this.playerX, this.playerY - 22, `-${dmg}`, '#fb7185');
      }
    }
    this.hitInvuln = 0.55;
    if (this.stats.hp <= 0) {
      this.phase = 'gameover';
      this.audio.playGameOver();
      this.loop.setPaused(true);
      const summary = this.getSummary();
      this.callbacks.onRunFinished(summary);
      this.callbacks.onPhaseChange(this.phase, summary);
    }
  }

  private handlePlayerHit(attacker: Enemy): void {
    // Airborne immunity against ground enemy contact (ranged projectiles still hit)
    if (this.flightTimer > 0) return;
    if (this.hitInvuln > 0) return;
    this.applyDirectPlayerDamage(attacker.damage);

    const thorns = computeThornsDamage(attacker.damage, this.stats, this.fortressTimer > 0);
    if (thorns > 0) {
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 78 + e.radius) {
          this.damageEnemy(e, thorns, false);
        }
      }
      this.particles.emitBurst(this.playerX, this.playerY, '#f59e0b', 12, 60, 180, 2, 4.5, 0.32);
      this.spawnFloat(attacker.x, attacker.y - 20, `THORN ${thorns}`, '#fbbf24');
    }
  }

  /**
   * Phase 2: Forest World Interactions
   * - Fruits: heal if hurt, or 5s Sated Frenzy (+30% attack speed) when full HP
   * - Owl: spawns every 40s on a Great Tree; startling drops XP & triggers full-map XP magnet
   * - Bushes: 0.5s dwell drops enemy aggro & grants 1 Ambush Buff (+30% range, +50% dmg)
   * - Great Trees: with insect wings (Agility/Forest Lv.2), auto-takeoff for 4s (zoom 0.75)
   */
  private updateWorldInteractions(dt: number): void {
    const swarmEcoBoost = this.survivalTime >= 120 ? 1.45 : 1;
    const ecoRate = this.stats.ecoSpawnBonus * swarmEcoBoost;

    // 1. Fruit trees
    for (const fruit of this.fruits) {
      if (fruit.respawnTimer > 0) {
        fruit.respawnTimer = Math.max(0, fruit.respawnTimer - dt * ecoRate);
        continue;
      }
      if (Math.hypot(this.playerX - fruit.x, this.playerY - fruit.y) <= 26) {
        fruit.respawnTimer = 26;
        this.audio.playPickup('shield');
        if (this.stats.hp < this.stats.maxHp) {
          const heal = Math.round(this.stats.maxHp * 0.25);
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
          this.particles.emitBurst(fruit.x, fruit.y, '#4ade80', 14, 50, 160, 2.5, 5, 0.4);
          this.spawnFloat(fruit.x, fruit.y - 18, `+${heal} HP`, '#4ade80');
        } else {
          this.frenzyTimer = 5.0;
          this.particles.emitBurst(fruit.x, fruit.y, '#fb923c', 18, 70, 210, 3, 5.5, 0.45);
          this.spawnFloat(fruit.x, fruit.y - 20, '飽食狂熱 +30% 攻速!', '#fb923c');
        }
      }
    }

    // 2. Owl (40s cycle on a Great Tree -> XP burst + Full-Map Magnet)
    if (this.owl.active) {
      this.owl.bob += dt * 5;
      this.owl.life -= dt;
      if (this.owl.life <= 0) {
        this.owl.active = false;
      } else if (Math.hypot(this.playerX - this.owl.x, this.playerY - this.owl.y) <= 58) {
        this.owl.active = false;
        this.audio.playVictory();
        this.particles.emitBurst(this.owl.x, this.owl.y, '#fde047', 26, 80, 260, 3, 6, 0.55);
        this.spawnFloat(this.owl.x, this.owl.y - 24, 'OWL MAGNET!', '#fde047');
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI * 2) / 8;
          this.gems.push({
            id: this.nextId++,
            x: this.owl.x + Math.cos(a) * 28,
            y: this.owl.y + Math.sin(a) * 28,
            value: 12,
            magnetized: true,
          });
        }
        // Full-map XP magnet!
        for (const g of this.gems) {
          g.magnetized = true;
        }
      }
    } else {
      this.owlSpawnTimer -= dt * ecoRate;
      if (this.owlSpawnTimer <= 0 && this.greatTrees.length > 0) {
        this.owlSpawnTimer = 40;
        const tree = this.greatTrees[Math.floor(Math.random() * this.greatTrees.length)];
        this.owl = { active: true, x: tree.x, y: tree.y - 16, life: 26, bob: 0 };
        this.spawnFloat(this.playerX, this.playerY - 36, '貓頭鷹現身！', '#fde047');
      }
    }

    // 3. Bushes (0.5s dwell -> 0.3s with Forest secondary skill)
    const bushThreshold = this.stats.secondaryPath === 'forest' ? 0.3 : 0.5;
    const inBush = this.bushes.some(
      (b) => Math.hypot(this.playerX - b.x, this.playerY - b.y) <= b.radius,
    );
    if (inBush && this.flightTimer <= 0) {
      this.bushDwellTimer += dt;
      if (this.bushDwellTimer >= bushThreshold && !this.bushAmbushGranted) {
        this.bushAmbushGranted = true;
        this.ambushStacks = 1;
        const deaggro = computeDeaggroDuration(this.stats.stealth);
        for (const e of this.enemies) {
          if (e.kind !== 'boss') {
            e.aggroLostTimer = Math.max(e.aggroLostTimer, deaggro);
          }
        }
        this.spawnFloat(this.playerX, this.playerY - 26, '伏擊就緒!', '#84cc16');
      }
    } else {
      this.bushDwellTimer = 0;
      this.bushAmbushGranted = false;
    }

    // 4. Great Trees + Insect Wings -> 4s Flight
    if (hasInsectWings(this.stats) && this.flightTimer <= 0 && this.flightCooldown <= 0) {
      const hitTree = this.greatTrees.find(
        (t) => Math.hypot(this.playerX - t.x, this.playerY - t.y) <= t.radius + 14,
      );
      if (hitTree) {
        this.flightTimer = 4.0;
        this.flightCooldown = 7.0;
        this.audio.playSkill();
        this.particles.emitBurst(this.playerX, this.playerY, '#bef264', 18, 60, 180, 2.5, 5, 0.45);
        this.spawnFloat(this.playerX, this.playerY - 32, '展翅飛空 4s!', '#38bdf8');
      }
    }
  }

  private checkLevelUp(): void {
    const needed = xpForNextLevel(this.level);
    if (this.xp < needed) return;
    this.xp -= needed;
    this.level += 1;

    const choices = rollEvolutionChoices(this.stats);
    if (choices.length === 0) {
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
    const endlessScale = this.endlessMode
      ? 1 + Math.max(0, this.survivalTime - BOSS_TIME_SECONDS) / 90
      : 1;
    const progress = Math.min(1, this.survivalTime / BOSS_TIME_SECONDS);
    const spawnDist = Math.max(this.width, this.height) * 0.62;

    // 0:00-1:00 築基期 (soft mites) | 1:00-2:00 成型期 (hornets + brutes) | 2:00-3:00 狂潮期 (high density)
    const count =
      this.survivalTime < 60
        ? 2
        : this.survivalTime < 120
          ? 3 + Math.floor(Math.random() * 2)
          : 5 + Math.floor(Math.random() * 3);

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const roll = Math.random();
      let kind: EnemyKind = 'mite';
      if (this.survivalTime >= 60) {
        if (roll < 0.24) kind = 'beetle-brute';
        else if (roll < 0.58) kind = 'hornet';
      }

      const hpScale = (1 + progress * 1.65) * endlessScale;
      const baseHp = kind === 'beetle-brute' ? 88 : kind === 'hornet' ? 32 : 28;
      const speed = kind === 'hornet' ? 126 : kind === 'beetle-brute' ? 68 : 84;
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
        damage: Math.round(damage * (1 + progress * 0.45) * endlessScale),
        xpValue: kind === 'beetle-brute' ? 12 : 6,
        hitFlash: 0,
        wobble: Math.random() * Math.PI * 2,
        markedTimer: 0,
        vulnerableTimer: 0,
        aggroLostTimer: 0,
        shootTimer: 2.2 + Math.random() * 1.4,
      });
    }
  }

  private spawnEliteVenomBeetle(): void {
    this.audio.playBossSpawn();
    const ang = -Math.PI / 4;
    const spawnDist = Math.min(this.width, this.height) * 0.48;
    this.enemies.push({
      id: this.nextId++,
      kind: 'elite-venom',
      x: this.playerX + Math.cos(ang) * spawnDist,
      y: this.playerY + Math.sin(ang) * spawnDist,
      vx: 0,
      vy: 0,
      radius: 27,
      hp: 420,
      maxHp: 420,
      speed: 86,
      damage: 20,
      xpValue: 35,
      hitFlash: 0,
      wobble: 0,
      markedTimer: 0,
      vulnerableTimer: 0,
      aggroLostTimer: 0,
      shootTimer: 2.5,
    });
    this.spawnFloat(this.playerX, this.playerY - 40, '1:30 菁英毒甲蟲現身！', '#34d399');
  }

  private updatePathChests(dt: number): void {
    for (let i = this.pathChests.length - 1; i >= 0; i--) {
      const c = this.pathChests[i];
      c.pulse += dt * 5;
      if (Math.hypot(this.playerX - c.x, this.playerY - c.y) <= 30) {
        this.pathChests.splice(i, 1);
        const primary = getDominantPath(this.stats);
        const secondary = getSecondaryPath(this.stats);
        // Upgrade secondary if below Lv.2 to help unlock synergy, else upgrade primary
        const targetPath = secondary && this.stats.pathLevels[secondary] < 2 ? secondary : primary;
        applyEvolutionCard(this.stats, `path-${targetPath}`);
        this.syncPermanentAllies();
        this.audio.playVictory();
        this.particles.emitBurst(c.x, c.y, '#fde047', 24, 70, 240, 3, 6, 0.55);
        this.spawnFloat(c.x, c.y - 24, `路線進化箱 +1！`, '#fde047');
      }
    }
  }

  private updateBossTelegraphs(dt: number): void {
    const boss = this.enemies.find((e) => e.kind === 'boss');
    for (let i = this.bossTelegraphs.length - 1; i >= 0; i--) {
      const tg = this.bossTelegraphs[i];
      tg.timer -= dt;
      if (tg.timer > 0) continue;

      // Execute telegraphed attack!
      this.bossTelegraphs.splice(i, 1);
      this.shakeTimer = 0.25;
      this.audio.playHit();

      if (tg.kind === 'charge') {
        // Boss lunges along the red corridor
        if (boss) {
          boss.x = tg.x + Math.cos(tg.angle) * (tg.length * 0.72);
          boss.y = tg.y + Math.sin(tg.angle) * (tg.length * 0.72);
        }
        // Check if player is inside corridor (airborne flight dodges ground charge!)
        if (this.flightTimer <= 0) {
          const rx = this.playerX - tg.x;
          const ry = this.playerY - tg.y;
          const forward = rx * Math.cos(tg.angle) + ry * Math.sin(tg.angle);
          const lateral = Math.abs(-rx * Math.sin(tg.angle) + ry * Math.cos(tg.angle));
          if (forward >= 0 && forward <= tg.length && lateral <= tg.width * 0.5 + 14) {
            this.applyDirectPlayerDamage(32);
          }
        }
      } else {
        // Cone ground slam
        this.particles.emitBurst(
          tg.x + Math.cos(tg.angle) * 90,
          tg.y + Math.sin(tg.angle) * 90,
          '#ef4444',
          24,
          80,
          260,
          3,
          6,
          0.45,
        );
        if (this.flightTimer <= 0) {
          const dx = this.playerX - tg.x;
          const dy = this.playerY - tg.y;
          const dist = Math.hypot(dx, dy);
          let diff = Math.abs(Math.atan2(dy, dx) - tg.angle);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (dist <= tg.length + 12 && diff <= tg.width) {
            this.applyDirectPlayerDamage(36);
          }
        }
      }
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
      markedTimer: 0,
      vulnerableTimer: 0,
      aggroLostTimer: 0,
      shootTimer: 3,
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

    ctx.fillStyle = '#1b2b21';
    ctx.fillRect(0, 0, this.width, this.height);

    const zoom = this.cameraZoom;
    const viewW = this.width / zoom;
    const viewH = this.height / zoom;
    const camX = this.playerX - viewW * 0.5;
    const camY = this.playerY - viewH * 0.5;

    ctx.save();
    ctx.translate(this.width * 0.5, this.height * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.playerX, -this.playerY);

    this.renderNatureGround(ctx, camX, camY, viewW, viewH);
    this.renderForestLandmarks(ctx);
    this.renderBossTelegraphs(ctx);
    this.renderPathChests(ctx);

    for (const g of this.gems) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const ai of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = (ai.life / ai.maxLife) * 0.38;
      ctx.fillStyle = ai.color;
      ctx.beginPath();
      ctx.ellipse(ai.x, ai.y, 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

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

    const thornSymbiosis = hasSynergy(this.stats, 'thorn-symbiosis');
    for (const ally of this.allies) {
      ctx.save();
      ctx.translate(ally.x, ally.y);
      if (thornSymbiosis) {
        ctx.strokeStyle = '#a3e635';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI) / 6 + this.survivalTime * 3;
          const r = k % 2 === 0 ? ally.radius + 5 : ally.radius + 1;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.fillStyle = ally.tint;
      ctx.beginPath();
      ctx.arc(0, 0, ally.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecfccb';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    for (const e of this.enemies) {
      this.renderEnemy(ctx, e);
    }

    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    this.renderCrab(ctx);
    this.particles.renderParticles(ctx);

    ctx.textAlign = 'center';
    ctx.font = '800 13px system-ui, sans-serif';
    for (const fn of this.floatingNums) {
      ctx.globalAlpha = Math.max(0, fn.life / fn.maxLife);
      ctx.fillStyle = fn.color;
      ctx.fillText(fn.text, fn.x, fn.y);
    }
    ctx.globalAlpha = 1;

    if (this.debug.showHitboxes) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, 17, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, this.stats.attackRange, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    // Screen-edge directional arrow for Owl
    if (this.owl.active && this.phase === 'playing') {
      const arrow = computeEdgeArrow(
        this.owl.x,
        this.owl.y,
        this.playerX,
        this.playerY,
        this.width,
        this.height,
        zoom,
      );
      if (arrow.visible) {
        this.renderEdgeArrow(ctx, arrow.screenX, arrow.screenY, arrow.angle, '#fde047', '🦉');
      }
    }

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

  private renderBossTelegraphs(ctx: CanvasRenderingContext2D): void {
    for (const tg of this.bossTelegraphs) {
      const progress = Math.max(0, Math.min(1, 1 - tg.timer / tg.duration));
      ctx.save();
      ctx.translate(tg.x, tg.y);
      ctx.rotate(tg.angle);

      if (tg.kind === 'charge') {
        // Red corridor warning + filling charge bar
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.fillRect(0, -tg.width * 0.5, tg.length, tg.width);
        ctx.strokeRect(0, -tg.width * 0.5, tg.length, tg.width);

        ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
        ctx.fillRect(0, -tg.width * 0.5, tg.length * progress, tg.width);
      } else {
        // Red sector cone ground-slam warning + expanding fill
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.92)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, tg.length, -tg.width, tg.width);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(239, 68, 68, 0.48)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, tg.length * progress, -tg.width, tg.width);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderPathChests(ctx: CanvasRenderingContext2D): void {
    for (const c of this.pathChests) {
      const scale = 1 + Math.sin(c.pulse) * 0.1;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-14, -11, 28, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-14, -2, 28, 4);
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderForestLandmarks(ctx: CanvasRenderingContext2D): void {
    const isFlying = this.flightTimer > 0;
    const pulse = 0.55 + Math.sin(this.survivalTime * 6) * 0.35;

    // Bushes (leafy ambush cover)
    for (const b of this.bushes) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(34, 84, 52, 0.65)';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(74, 148, 84, 0.55)';
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * b.radius * 0.45, Math.sin(a) * b.radius * 0.45, b.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Great Trees (take-off canopies)
    for (const t of this.greatTrees) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(0, 0, t.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(22, 101, 52, 0.78)';
      ctx.strokeStyle = hasInsectWings(this.stats) ? 'rgba(190, 242, 100, 0.55)' : 'rgba(20, 83, 45, 0.8)';
      ctx.lineWidth = hasInsectWings(this.stats) ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(0, -4, t.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Fruits (heal / full-HP frenzy; highlighted in flight!)
    for (const f of this.fruits) {
      if (f.respawnTimer > 0) continue;
      ctx.save();
      ctx.translate(f.x, f.y);
      if (isFlying) {
        ctx.strokeStyle = `rgba(251, 146, 60, ${pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 22 + pulse * 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.ellipse(3, -9, 5, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Owl perched on a Great Tree
    if (this.owl.active) {
      ctx.save();
      ctx.translate(this.owl.x, this.owl.y + Math.sin(this.owl.bob) * 4);
      if (isFlying) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 28 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-5, -4, 3.8, 0, Math.PI * 2);
      ctx.arc(5, -4, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(-5, -4, 1.8, 0, Math.PI * 2);
      ctx.arc(5, -4, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderEdgeArrow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    color: string,
    label: string,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, -Math.cos(angle) * 18, -Math.sin(angle) * 18);
    ctx.restore();
  }

  private renderNatureGround(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
  ): void {
    const tile = 96;
    const startX = Math.floor(camX / tile) - 1;
    const endX = Math.ceil((camX + viewW) / tile) + 1;
    const startY = Math.floor(camY / tile) - 1;
    const endY = Math.ceil((camY + viewH) / tile) + 1;

    for (let gx = startX; gx <= endX; gx++) {
      for (let gy = startY; gy <= endY; gy++) {
        const hash = Math.abs(Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453) % 1;
        const wx = gx * tile + hash * 40;
        const wy = gy * tile + ((hash * 17) % 1) * 40;
        if (hash < 0.38) {
          ctx.fillStyle = 'rgba(54, 83, 62, 0.55)';
          ctx.beginPath();
          ctx.ellipse(wx, wy, 22, 14, hash * 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (hash < 0.65) {
          ctx.fillStyle = 'rgba(100, 116, 104, 0.28)';
          ctx.beginPath();
          ctx.arc(wx, wy, 5 + hash * 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(132, 204, 22, 0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx - 4, wy - 9);
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 4, wy - 8);
          ctx.stroke();
        }
      }
    }
  }

  private renderCrab(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(this.playerX, this.playerY);
    if (this.flightTimer > 0) {
      // Soft ground shadow beneath flying crab
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 18, 16, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(0, -18 - Math.sin(this.survivalTime * 10) * 3);
      ctx.scale(1.12, 1.12);
    }
    if (this.frenzyTimer > 0) {
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 29 + Math.sin(this.survivalTime * 16) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.barrierShield > 0) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (this.stealthTimer > 0) ctx.globalAlpha = 0.42;
    else if (this.hitInvuln > 0 && Math.floor(this.hitInvuln * 16) % 2 === 0) ctx.globalAlpha = 0.55;

    const dominant = getDominantPath(this.stats);
    const shellColor = PATH_COLORS[dominant];
    const isHeavyBeetle = hasSynergy(this.stats, 'heavy-beetle');
    const isMantis = hasSynergy(this.stats, 'mantis-raid');
    const isAmbushJaws = hasSynergy(this.stats, 'ambush-jaws');
    const isVenomStorm = hasSynergy(this.stats, 'venom-storm');

    // Thorn ring (Defense path / Heavy Beetle gold / Venom Storm green glow)
    if (this.stats.pathLevels.defense > 0 || this.fortressTimer > 0) {
      ctx.save();
      ctx.strokeStyle = isVenomStorm
        ? '#34d399'
        : isHeavyBeetle || this.fortressTimer > 0
          ? '#fbbf24'
          : 'rgba(217, 155, 38, 0.65)';
      ctx.lineWidth = this.fortressTimer > 0 || isVenomStorm ? 3.2 : 2;
      const spikes = 8 + this.stats.pathLevels.defense * 2;
      const r = 24;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes + this.survivalTime * 1.6;
        const rad = i % 2 === 0 ? r + 6 : r - 1;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Translucent Insect Wings (unlocked at Agility Lv.2 or Forest Lv.2)
    if (hasInsectWings(this.stats)) {
      const flap = Math.sin(this.survivalTime * 22) * 0.22;
      ctx.save();
      ctx.fillStyle = 'rgba(217, 249, 157, 0.34)';
      ctx.strokeStyle = 'rgba(236, 253, 245, 0.65)';
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * (0.45 + flap));
        ctx.beginPath();
        ctx.ellipse(side * 16, 4, 15, 7, side * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 6 Scuttling Legs
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const legStretch = 1 + this.stats.pathLevels.agility * 0.08;
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const swing = Math.sin(this.walkCycle + i * 1.3 + side) * 4;
        ctx.beginPath();
        ctx.moveTo(side * 12, i * 6);
        ctx.lineTo(side * (23 * legStretch), i * 8 + swing);
        ctx.stroke();
      }
    }

    // Pincers (Crimson for Heavy Beetle / Elongated for Mantis / Moss-veined for Ambush Jaws)
    const clawScale = 1 + this.stats.pathLevels.offense * 0.16;
    const clawLenY = isMantis ? 1.55 : 1;
    ctx.fillStyle = isHeavyBeetle || this.stats.pathLevels.offense > 0 ? '#dc2626' : '#ea580c';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 15, -13);
      ctx.scale(clawScale, clawScale * clawLenY);
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0.35, Math.PI * 1.85);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      if (isAmbushJaws) {
        ctx.strokeStyle = '#84cc16';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Carapace
    ctx.fillStyle = shellColor;
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (this.stats.pathLevels.forest > 0) {
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.ellipse(-5, 2, 6, 3.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(5, 2, 6, 3.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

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
          : e.kind === 'elite-venom'
            ? '#065f46'
            : e.kind === 'beetle-brute'
              ? '#6b21a8'
              : e.kind === 'hornet'
                ? '#ca8a04'
                : '#4d7c0f';

    ctx.fillStyle = fill;
    ctx.strokeStyle = e.markedTimer > 0 ? '#a3e635' : e.kind === 'boss' ? '#fbbf24' : '#142016';
    ctx.lineWidth = e.markedTimer > 0 || e.kind === 'boss' ? 3 : 2;

    const bob = Math.sin(e.wobble) * 1.5;
    ctx.beginPath();
    ctx.ellipse(0, bob, e.radius, e.radius * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = e.kind === 'boss' ? '#fde047' : '#fef2f2';
    ctx.beginPath();
    ctx.arc(-e.radius * 0.32, -e.radius * 0.15 + bob, e.kind === 'boss' ? 5 : 2.4, 0, Math.PI * 2);
    ctx.arc(e.radius * 0.32, -e.radius * 0.15 + bob, e.kind === 'boss' ? 5 : 2.4, 0, Math.PI * 2);
    ctx.fill();

    if (e.kind === 'beetle-brute' || e.kind === 'elite-venom' || e.kind === 'boss') {
      const bw = e.radius * 1.8;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(-bw * 0.5, -e.radius - 10, bw, 4);
      ctx.fillStyle = e.kind === 'boss' ? '#f59e0b' : '#ef4444';
      ctx.fillRect(-bw * 0.5, -e.radius - 10, bw * Math.max(0, e.hp / e.maxHp), 4);
    }
    ctx.restore();
  }
}
