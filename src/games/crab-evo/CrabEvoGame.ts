import { GameLoop, ParticleSystem, SynthAudio, VirtualJoystick } from '../../engine';
import {
  PATH_COLORS,
  addStatPoints,
  applyEvolutionCard,
  computeActiveSkillCooldown,
  computeAgilityDodgeChance,
  computeDeaggroDuration,
  computeEnemyDetectRadius,
  computeEnemyTrackingSpeedFactor,
  computeMantisMeleeBonus,
  computeOrganSkillPower,
  computeOverdriveDamageMult,
  computePerceptionRange,
  computePermanentAllyCap,
  computeThornsDamage,
  computeVisionClarity,
  computeWeatherPenaltyFactor,
  createBaseCrabStats,
  getCreatureForm,
  getDominantPath,
  getDominantStatInPath,
  getSecondaryPath,
  getStatTier,
  hasApexWings,
  hasInsectWings,
  hasSynergy,
  pickGeneLeapStat,
  rollEvolutionChoices,
  xpForNextLevel,
} from './evolution';
import type {
  Afterimage,
  BossTelegraph,
  BossTier,
  CoreStatId,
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
  MossDecoy,
  PathChest,
  Projectile,
  SlashEffect,
  SynergyId,
  WeatherKind,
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

const FINAL_BOSS_TIME_SECONDS = 540; // 9:00 (Bosses at 3:00, 6:00, 9:00)
const BOSS_MILESTONES: Array<{ time: number; tier: BossTier }> = [
  { time: 180, tier: 1 },
  { time: 360, tier: 2 },
  { time: 540, tier: 3 },
];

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
  private bossesSpawnedCount = 0;
  private bossDefeated = false;
  private endlessMode = false;
  private nextEndlessBossTime = 720;
  private bossSkillTimer = 3.0;
  private bossPatternStep = 0;

  private meleeTimer = 0;
  private rangedTimer = 0;
  private spawnTimer = 0.6;
  private stealthTimer = 0;
  private fortressTimer = 0;
  private frenzyTimer = 0;
  private flightTimer = 0;
  private ambushStacks = 0;
  private skillCooldown = 0;
  private secondarySkillCooldown = 0;
  private mirageFrenzyTimer = 0;

  // Organ / Synergy trackers
  private venomStormDist = 0;
  private afterimageTimer = 0;
  private attackComboCounter = 0;
  private barrierShield = 0;
  private barrierCooldown = 3;
  private flightBladeTimer = 0;
  private regenPulseTimer = 6;
  private guardianSaveCooldown = 0;

  // Forest World & Flight Camera
  private bushes: MapBush[] = [];
  private greatTrees: MapGreatTree[] = [];
  private fruits: MapFruit[] = [];
  private owl: MapOwl = { active: false, x: 0, y: 0, life: 0, bob: 0 };
  private owlSpawnTimer = 40;
  private weather: WeatherKind = 'normal';
  private weatherTimer = 0;
  private nextWeatherTimer = 34;
  private bushDwellTimer = 0;
  private bushAmbushGranted = false;
  private flightCooldown = 0;
  private cameraZoom = 1;

  private enemies: Enemy[] = [];
  private allies: ForestAlly[] = [];
  private mossDecoys: MossDecoy[] = [];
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
    this.particles = new ParticleSystem(260, 12);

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
    this.bossesSpawnedCount = 0;
    this.bossDefeated = false;
    this.endlessMode = false;
    this.nextEndlessBossTime = 720;
    this.bossSkillTimer = 3.0;
    this.bossPatternStep = 0;
    this.meleeTimer = 0.2;
    this.rangedTimer = 0.4;
    this.spawnTimer = 0.5;
    this.stealthTimer = 0;
    this.fortressTimer = 0;
    this.frenzyTimer = 0;
    this.flightTimer = 0;
    this.ambushStacks = 0;
    this.skillCooldown = 0;
    this.secondarySkillCooldown = 0;
    this.mirageFrenzyTimer = 0;
    this.hitInvuln = 0;
    this.dashTimer = 0;
    this.venomStormDist = 0;
    this.afterimageTimer = 0;
    this.attackComboCounter = 0;
    this.barrierShield = 0;
    this.barrierCooldown = 3;
    this.flightBladeTimer = 0;
    this.regenPulseTimer = 6;
    this.guardianSaveCooldown = 0;

    const world = generateForestWorld();
    this.bushes = world.bushes;
    this.greatTrees = world.greatTrees;
    this.fruits = world.fruits;
    this.owl = { active: false, x: 0, y: 0, life: 0, bob: 0 };
    this.owlSpawnTimer = 40;
    this.weather = 'normal';
    this.weatherTimer = 0;
    this.nextWeatherTimer = 60;
    this.bushDwellTimer = 0;
    this.bushAmbushGranted = false;
    this.flightCooldown = 0;
    this.cameraZoom = 1;

    this.enemies = [];
    this.allies = [];
    this.mossDecoys = [];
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
    const prevFusion = this.stats.fusionSkill;
    const prevForm = getCreatureForm(this.stats);
    const prevApex = this.stats.isApexSkill;
    const prevPoints = { ...this.stats.statPoints };

    applyEvolutionCard(this.stats, cardId);
    this.audio.playClick();
    this.syncPermanentAllies();

    // Magnet eco card immediately pulls nearby gems
    if (cardId === 'eco-magnet') {
      for (const g of this.gems) {
        if (Math.hypot(g.x - this.playerX, g.y - this.playerY) <= 280) {
          g.magnetized = true;
        }
      }
    }

    // Check 15 / 30 threshold crossings for celebratory popup
    for (const key of Object.keys(this.stats.statPoints) as Array<keyof CrabStats['statPoints']>) {
      const before = prevPoints[key];
      const after = this.stats.statPoints[key];
      if (before < 30 && after >= 30) {
        this.spawnFloat(this.playerX, this.playerY - 42, '極限蛻變 30！', '#fde047');
        this.audio.playVictory();
      } else if (before < 15 && after >= 15) {
        this.spawnFloat(this.playerX, this.playerY - 36, '器官覺醒 15！', '#86efac');
        this.audio.playLevelUp();
      }
    }

    const nextForm = getCreatureForm(this.stats);
    if (prevForm === 'proto' && nextForm !== 'proto') {
      this.spawnFloat(this.playerX, this.playerY - 48, '生物型態進化！', '#a5f3fc');
      this.audio.playLevelUp();
    }

    if (this.stats.fusionSkill && this.stats.fusionSkill !== prevFusion) {
      this.spawnFloat(this.playerX, this.playerY - 58, '✦ 融合技能解鎖！', '#f472b6');
      this.audio.playVictory();
    } else if (!prevApex && this.stats.isApexSkill) {
      this.spawnFloat(this.playerX, this.playerY - 52, 'APEX 主動技解鎖！', '#fbbf24');
    } else if (this.stats.activeSynergy && this.stats.activeSynergy !== prevSynergy) {
      this.spawnFloat(this.playerX, this.playerY - 46, '共鳴啟動！', '#fde047');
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
    const primary = getDominantPath(this.stats);
    const statId = getDominantStatInPath(this.stats, primary);
    this.skillCooldown = computeActiveSkillCooldown(this.stats, 6.5);
    if (this.stats.fusionSkill) {
      const power = computeOrganSkillPower(this.stats, statId, this.stats.isApexSkill);
      this.executeFusionSkill(this.stats.fusionSkill, power);
      return;
    }
    this.executeOrganSkill(statId, this.stats.isApexSkill);
  }

  /**
   * Upgraded Fusion Skill triggered when Primary + Secondary path totals >= 40
   * on a valid non-mutually-exclusive resonance pair.
   */
  private executeFusionSkill(fusionId: SynergyId, power: number): void {
    this.audio.playVictory();
    this.shakeTimer = 0.3;

    switch (fusionId) {
      case 'heavy-beetle': {
        // 攻 + 防：重裝震甲裂 (Titan Juggernaut Slam)
        const radius = this.stats.attackRange * 2.4 + 55;
        const dmg = Math.round((this.stats.attack * 2.7 + this.stats.maxHp * 0.35) * power);
        this.fortressTimer = Math.max(this.fortressTimer, 4.2);
        this.barrierShield = Math.max(this.barrierShield, Math.round(this.stats.maxHp * 0.45));
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius,
          life: 0.42,
          maxLife: 0.42,
          color: '#f59e0b',
          fullCircle: true,
        });
        this.particles.emitBurst(this.playerX, this.playerY, '#f59e0b', 36, 100, 320, 3.5, 6.5, 0.55);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= radius + e.radius) {
            this.damageEnemy(e, dmg, true);
            const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
            const push = e.kind === 'boss' ? 24 : 95;
            e.x += Math.cos(ang) * push;
            e.y += Math.sin(ang) * push;
          }
        }
        this.spawnFloat(this.playerX, this.playerY - 34, '✦ 重裝震甲裂！', '#fbbf24');
        break;
      }
      case 'mantis-raid': {
        // 攻 + 敏：緋刃螳螂瞬斬 (Crimson Mantis Flash)
        this.dashTimer = Math.max(this.dashTimer, 0.28);
        this.dashVx = Math.cos(this.facingAngle) * 620;
        this.dashVy = Math.sin(this.facingAngle) * 620;
        this.mirageFrenzyTimer = Math.max(this.mirageFrenzyTimer, 3.8);
        const dmg = Math.round(this.stats.attack * 2.35 * power * computeMantisMeleeBonus(this.stats));
        for (let k = -1; k <= 1; k++) {
          const ang = this.facingAngle + k * 0.48;
          this.slashes.push({
            x: this.playerX + Math.cos(ang) * 28,
            y: this.playerY + Math.sin(ang) * 28,
            angle: ang,
            radius: this.stats.attackRange * 1.9,
            life: 0.3,
            maxLife: 0.3,
            color: '#fb7185',
          });
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= this.stats.attackRange * 2.2 + e.radius) {
            e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.5);
            this.damageEnemy(e, dmg, true);
          }
        }
        for (let i = 0; i < 6; i++) {
          const a = this.facingAngle + ((i - 2.5) * Math.PI) / 5;
          this.projectiles.push({
            id: this.nextId++,
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(a) * 440,
            vy: Math.sin(a) * 440,
            radius: 5.5,
            damage: Math.round(this.stats.attack * 1.15 * power),
            life: 1.6,
            pierce: 2,
            color: '#fb7185',
            homing: true,
          });
        }
        this.particles.emitBurst(this.playerX, this.playerY, '#fb7185', 30, 90, 280, 3, 5.5, 0.45);
        this.spawnFloat(this.playerX, this.playerY - 34, '✦ 緋刃螳螂瞬斬！', '#fb7185');
        break;
      }
      case 'thorn-symbiosis': {
        // 防 + 森：荊棘古樹堡壘 (Thorn Grove Bastion)
        const heal = Math.round(this.stats.maxHp * 0.35);
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
        this.fortressTimer = Math.max(this.fortressTimer, 3.8);
        this.barrierShield = Math.max(this.barrierShield, Math.round(this.stats.maxHp * 0.3));
        const radius = 240;
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius,
          life: 0.45,
          maxLife: 0.45,
          color: '#a3e635',
          fullCircle: true,
        });
        this.particles.emitBurst(this.playerX, this.playerY, '#a3e635', 34, 80, 260, 3, 6, 0.55);

        const candidates = this.enemies
          .filter(
            (e) =>
              e.kind !== 'boss' &&
              e.kind !== 'elite-venom' &&
              Math.hypot(e.x - this.playerX, e.y - this.playerY) <= radius + e.radius,
          )
          .slice(0, 4);
        const converted = new Set<number>();
        for (const e of candidates) {
          converted.add(e.id);
          this.kills += 1;
          this.gems.push({ id: this.nextId++, x: e.x, y: e.y, value: e.xpValue, magnetized: false });
          this.allies.push({
            id: this.nextId++,
            x: e.x,
            y: e.y,
            radius: Math.max(10, Math.min(16, e.radius)),
            damage: Math.round(this.stats.attack * 0.95 * power),
            orbitAngle: Math.atan2(e.y - this.playerY, e.x - this.playerX),
            attackCooldown: 0,
            life: 16,
            tint: '#84cc16',
            elite: true,
          });
        }
        if (converted.size > 0) {
          this.enemies = this.enemies.filter((e) => !converted.has(e.id));
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= radius + e.radius) {
            this.damageEnemy(e, Math.round(this.stats.attack * 1.85 * power), false);
          }
        }
        for (let i = 0; i < Math.max(0, 2 - converted.size); i++) {
          this.allies.push({
            id: this.nextId++,
            x: this.playerX + Math.cos(i * Math.PI) * 36,
            y: this.playerY + Math.sin(i * Math.PI) * 36,
            radius: 12,
            damage: Math.round(this.stats.attack * 0.85 * power),
            orbitAngle: i * Math.PI,
            attackCooldown: 0,
            life: 14,
            tint: '#a3e635',
            elite: true,
          });
        }
        this.spawnFloat(this.playerX, this.playerY - 34, `✦ 荊棘古樹堡壘 +${heal}`, '#a3e635');
        break;
      }
      case 'phantom-swarm':
      default: {
        // 敏 + 森：幽影毒針蜂暴 (Phantom Swarm Volley)
        this.stealthTimer = Math.max(this.stealthTimer, 3.5);
        this.mossDecoys.push({ x: this.playerX, y: this.playerY, life: 3.5, maxLife: 3.5 });
        this.particles.emitBurst(this.playerX, this.playerY, '#2dd4bf', 32, 90, 270, 3, 5.5, 0.5);
        const spikes = 14;
        for (let i = 0; i < spikes; i++) {
          const a = (i * Math.PI * 2) / spikes;
          this.projectiles.push({
            id: this.nextId++,
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(a) * 430,
            vy: Math.sin(a) * 430,
            radius: 5.5,
            damage: Math.round(this.stats.attack * 1.3 * power),
            life: 1.9,
            pierce: 2,
            color: '#2dd4bf',
            pollenTrail: true,
            marksTarget: true,
            canSplit: true,
            homing: true,
          });
        }
        const charmTargets = this.enemies
          .filter(
            (e) =>
              e.kind !== 'boss' &&
              e.kind !== 'elite-venom' &&
              Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 230 + e.radius,
          )
          .slice(0, 3);
        const charmedIds = new Set<number>();
        for (const e of charmTargets) {
          charmedIds.add(e.id);
          this.kills += 1;
          this.gems.push({ id: this.nextId++, x: e.x, y: e.y, value: e.xpValue, magnetized: false });
          this.allies.push({
            id: this.nextId++,
            x: e.x,
            y: e.y,
            radius: Math.max(10, Math.min(15, e.radius)),
            damage: Math.round(this.stats.attack * 0.9 * power),
            orbitAngle: Math.atan2(e.y - this.playerY, e.x - this.playerX),
            attackCooldown: 0,
            life: 14,
            tint: '#2dd4bf',
            elite: true,
          });
        }
        if (charmedIds.size > 0) {
          this.enemies = this.enemies.filter((e) => !charmedIds.has(e.id));
        }
        for (let i = 0; i < Math.max(0, 3 - charmedIds.size); i++) {
          const a = (i * Math.PI * 2) / 3;
          this.allies.push({
            id: this.nextId++,
            x: this.playerX + Math.cos(a) * 34,
            y: this.playerY + Math.sin(a) * 34,
            radius: 10,
            damage: Math.round(this.stats.attack * 0.8 * power),
            orbitAngle: a,
            attackCooldown: 0,
            life: 12,
            tint: '#2dd4bf',
            elite: true,
          });
        }
        this.spawnFloat(this.playerX, this.playerY - 34, '✦ 幽影毒針蜂暴！', '#2dd4bf');
        break;
      }
    }
  }

  /**
   * Resonance Secondary Active Skill: usable whenever a Synergy is active,
   * executing the dominant stat's active skill from the secondary (resonance) path!
   */
  triggerSecondarySkill(): void {
    if (
      this.phase !== 'playing' ||
      !this.stats.activeSynergy ||
      !this.stats.secondaryPath ||
      this.secondarySkillCooldown > 0
    ) {
      return;
    }
    const statId = getDominantStatInPath(this.stats, this.stats.secondaryPath);
    this.secondarySkillCooldown = computeActiveSkillCooldown(this.stats, 8.0);
    this.executeOrganSkill(statId, false);
  }

  private executeOrganSkill(statId: CoreStatId, isApex: boolean): void {
    const power = computeOrganSkillPower(this.stats, statId, isApex);
    const statPts = this.stats.statPoints[statId];
    this.audio.playSkill();

    if (hasSynergy(this.stats, 'mantis-raid')) {
      this.dashTimer = Math.max(this.dashTimer, 0.22);
      this.dashVx = Math.cos(this.facingAngle) * 520;
      this.dashVy = Math.sin(this.facingAngle) * 520;
    }

    switch (statId) {
      // === 攻線 (Offense) ===
      case 'attack': {
        // 巨鉗裂地 (Titan Pincer Slam)
        const radius = this.stats.attackRange * (isApex ? 2.35 : 1.95) + Math.min(45, statPts);
        const dmg = Math.round(
          this.stats.attack * 2.5 * power * computeMantisMeleeBonus(this.stats),
        );
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius,
          life: 0.34,
          maxLife: 0.34,
          color: isApex ? '#fbbf24' : PATH_COLORS.offense,
          fullCircle: true,
        });
        this.particles.emitBurst(this.playerX, this.playerY, '#e05a47', isApex ? 34 : 24, 90, 290, 3, 6, 0.45);
        this.shakeTimer = 0.24;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= radius + e.radius) {
            this.damageEnemy(e, dmg, true);
            const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
            const push = e.kind === 'boss' ? 20 : 72;
            e.x += Math.cos(ang) * push;
            e.y += Math.sin(ang) * push;
          }
        }
        if (hasSynergy(this.stats, 'heavy-beetle')) {
          this.fortressTimer = Math.max(this.fortressTimer, 3.0);
          this.spawnFloat(this.playerX, this.playerY - 30, '反傷護盾 3s', '#fbbf24');
        }
        break;
      }
      case 'lifesteal': {
        // 血顎噬咬 (Crimson Maw Bite)
        const nearest = this.findNearestEnemy(260);
        const ang = nearest
          ? Math.atan2(nearest.y - this.playerY, nearest.x - this.playerX)
          : this.facingAngle;
        const range = this.stats.attackRange * (isApex ? 2.25 : 1.85) + Math.min(35, statPts);
        const dmg = Math.round(this.stats.attack * 2.2 * power);
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: ang,
          radius: range,
          life: 0.28,
          maxLife: 0.28,
          color: '#dc2626',
        });
        this.particles.emitBurst(this.playerX, this.playerY, '#dc2626', 22, 70, 240, 3, 5.5, 0.4);
        let totalDealt = 0;
        for (const e of this.enemies) {
          const dx = e.x - this.playerX;
          const dy = e.y - this.playerY;
          const dist = Math.hypot(dx, dy);
          if (dist > range + e.radius) continue;
          let diff = Math.abs(Math.atan2(dy, dx) - ang);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff <= 1.25) {
            this.damageEnemy(e, dmg, true);
            totalDealt += dmg;
          }
        }
        const healCap = Math.round(this.stats.maxHp * Math.min(0.55, 0.35 + statPts * 0.005));
        const healAmt = Math.min(healCap, Math.round(totalDealt * 0.45));
        if (healAmt > 0) {
          const missing = this.stats.maxHp - this.stats.hp;
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + healAmt);
          const overflow = Math.max(0, healAmt - missing);
          if (overflow > 0) {
            this.barrierShield = Math.min(
              Math.round(this.stats.maxHp * 0.4),
              this.barrierShield + Math.round(overflow * 0.7),
            );
          }
          this.spawnFloat(this.playerX, this.playerY - 28, `血顎噬咬 +${healAmt}`, '#f87171');
        }
        break;
      }
      case 'crit': {
        // 狂爪連斬 (Feral Claw Flurry)
        const targetCount = Math.min(10, 5 + Math.floor(statPts / 10) + (isApex ? 2 : 0));
        const targets = [...this.enemies]
          .sort(
            (a, b) =>
              Math.hypot(a.x - this.playerX, a.y - this.playerY) -
              Math.hypot(b.x - this.playerX, b.y - this.playerY),
          )
          .slice(0, targetCount);
        const dmg = Math.round(this.stats.attack * 2.0 * power);
        this.shakeTimer = 0.18;
        if (targets.length === 0) {
          this.slashes.push({
            x: this.playerX,
            y: this.playerY,
            angle: this.facingAngle,
            radius: this.stats.attackRange * 1.4,
            life: 0.24,
            maxLife: 0.24,
            color: '#fb7185',
          });
        } else {
          for (const t of targets) {
            const ang = Math.atan2(t.y - this.playerY, t.x - this.playerX);
            this.slashes.push({
              x: t.x,
              y: t.y,
              angle: ang,
              radius: 36,
              life: 0.24,
              maxLife: 0.24,
              color: '#fb7185',
            });
            t.vulnerableTimer = Math.max(t.vulnerableTimer, 3.0);
            this.damageEnemy(t, dmg, true);
          }
          this.spawnFloat(this.playerX, this.playerY - 28, '狂爪連斬！', '#fb7185');
        }
        break;
      }

      // === 防線 (Defense) ===
      case 'hp': {
        // 泰坦衝壓 (Titan Shell Quake)
        const radius = (isApex ? 200 : 160) + Math.min(45, statPts);
        const dmg = Math.round((this.stats.maxHp * 0.42 + this.stats.attack) * power);
        const heal = Math.round(this.stats.maxHp * Math.min(0.45, 0.2 + statPts * 0.004));
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius,
          life: 0.34,
          maxLife: 0.34,
          color: '#f59e0b',
          fullCircle: true,
        });
        this.shakeTimer = 0.25;
        this.spawnFloat(this.playerX, this.playerY - 28, `泰坦衝壓 +${heal}`, '#86efac');
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= radius + e.radius) {
            this.damageEnemy(e, dmg, false);
            const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
            const push = e.kind === 'boss' ? 16 : 75;
            e.x += Math.cos(ang) * push;
            e.y += Math.sin(ang) * push;
          }
        }
        break;
      }
      case 'defense': {
        // 棘甲堡壘 (Thorn Fortress)
        this.fortressTimer = Math.min(7.0, (isApex ? 4.6 : 3.6) + statPts * 0.04);
        const heal = Math.round(this.stats.maxHp * Math.min(0.32, 0.14 + statPts * 0.003));
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
        this.spawnFloat(this.playerX, this.playerY - 26, `棘甲堡壘 +${heal}`, '#fbbf24');
        this.particles.emitBurst(this.playerX, this.playerY, '#d99b26', 24, 60, 210, 3, 5, 0.5);
        const r = (isApex ? 175 : 135) + Math.min(40, statPts);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= r) {
            this.damageEnemy(e, Math.round(this.stats.attack * 1.55 * power), false);
          }
        }
        break;
      }
      case 'shieldRate': {
        // 琥珀晶盾 (Amber Crystal Nova)
        const shieldGain = Math.round(
          this.stats.maxHp * Math.min(0.65, 0.32 + statPts * 0.006 + (isApex ? 0.08 : 0)),
        );
        this.barrierShield = Math.max(this.barrierShield, shieldGain);
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius: 150,
          life: 0.3,
          maxLife: 0.3,
          color: '#fbbf24',
          fullCircle: true,
        });
        this.particles.emitBurst(this.playerX, this.playerY, '#fbbf24', 24, 70, 220, 2.5, 5, 0.45);
        this.spawnFloat(this.playerX, this.playerY - 28, `琥珀晶盾 +${shieldGain}`, '#fbbf24');
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 150 + e.radius) {
            this.damageEnemy(e, Math.round(this.stats.attack * 1.35 * power), false);
          }
        }
        break;
      }

      // === 敏線 (Agility) ===
      case 'attackSpeed': {
        // 疾影閃襲 (Gale Mirage Rush)
        this.dashTimer = 0.24;
        this.hitInvuln = Math.max(this.hitInvuln, 0.45);
        this.dashVx = Math.cos(this.facingAngle) * 560;
        this.dashVy = Math.sin(this.facingAngle) * 560;
        this.mirageFrenzyTimer = Math.min(6.5, (isApex ? 4.4 : 3.4) + statPts * 0.04);
        for (let k = 0; k < 3; k++) {
          this.afterimages.push({
            x: this.playerX - Math.cos(this.facingAngle) * k * 18,
            y: this.playerY - Math.sin(this.facingAngle) * k * 18,
            life: 0.35,
            maxLife: 0.35,
            color: '#2dd4bf',
          });
        }
        this.spawnFloat(this.playerX, this.playerY - 28, '疾影閃襲 +45% 攻速!', '#2dd4bf');
        break;
      }
      case 'moveSpeed': {
        // 皇翼升空 (Winged Updraft)
        this.flightTimer = Math.max(
          this.flightTimer,
          Math.min(7.5, (isApex ? 4.8 : 3.5) + statPts * 0.04),
        );
        this.hitInvuln = Math.max(this.hitInvuln, 0.4);
        this.particles.emitBurst(this.playerX, this.playerY, '#38bdf8', 24, 90, 260, 2.5, 5.5, 0.45);
        this.spawnFloat(this.playerX, this.playerY - 30, '皇翼升空！', '#38bdf8');
        for (const e of this.enemies) {
          const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
          if (dist <= 150 + e.radius) {
            this.damageEnemy(e, Math.round(this.stats.attack * 1.15 * power), false);
            const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
            const push = e.kind === 'boss' ? 14 : 72;
            e.x += Math.cos(ang) * push;
            e.y += Math.sin(ang) * push;
          }
        }
        break;
      }
      case 'attackRange': {
        // 萬針齊射 (Homing Spine Storm): buffed long-range auto-tracking needle volley!
        const spikes = 10 + Math.min(8, Math.floor(statPts / 5)) + (isApex ? 4 : 0);
        const phantom = hasSynergy(this.stats, 'phantom-swarm');
        const canSplit = getStatTier(this.stats, 'attackRange') >= 2;
        this.particles.emitBurst(this.playerX, this.playerY, '#2aa198', 22, 80, 230, 2.5, 5, 0.4);
        for (let i = 0; i < spikes; i++) {
          const a = (i * Math.PI * 2) / spikes;
          this.projectiles.push({
            id: this.nextId++,
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(a) * 410,
            vy: Math.sin(a) * 410,
            radius: 5.5,
            damage: Math.round(this.stats.attack * 1.15 * power),
            life: 1.8,
            pierce: isApex ? 2 : 1,
            color: phantom ? '#a3e635' : '#2dd4bf',
            pollenTrail: true,
            marksTarget: phantom,
            canSplit,
            homing: true,
          });
        }
        this.spawnFloat(this.playerX, this.playerY - 26, `追蹤萬針 x${spikes}！`, '#2dd4bf');
        break;
      }

      // === 森線 (Forest) ===
      case 'stealth': {
        // 幽影幻分 (Phantom Decoy)
        const dur = Math.min(6.5, (isApex ? 4.5 : 3.5) + statPts * 0.04);
        this.stealthTimer = Math.max(this.stealthTimer, dur);
        this.mossDecoys.push({ x: this.playerX, y: this.playerY, life: dur, maxLife: dur });
        this.particles.emitBurst(this.playerX, this.playerY, '#5da649', 22, 50, 180, 3, 5.5, 0.5);
        this.spawnFloat(this.playerX, this.playerY - 28, '幽影幻分！', '#86efac');
        break;
      }
      case 'friendship': {
        // 森靈呼喚 (Swarm Call): forest spirit casts a charm spell converting nearby enemies into loyal soldiers
        const maxConvert = Math.min(6, 3 + Math.floor(statPts / 10) + (isApex ? 2 : 0));
        const castRadius = (isApex ? 270 : 210) + Math.min(80, statPts * 2);
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius: castRadius,
          life: 0.45,
          maxLife: 0.45,
          color: '#a3e635',
          fullCircle: true,
        });
        this.particles.emitBurst(this.playerX, this.playerY, '#a3e635', 26, 70, 210, 3, 5.5, 0.5);

        const candidates = this.enemies
          .filter(
            (e) =>
              e.kind !== 'boss' &&
              e.kind !== 'elite-venom' &&
              Math.hypot(e.x - this.playerX, e.y - this.playerY) <= castRadius + e.radius,
          )
          .sort(
            (a, b) =>
              Math.hypot(a.x - this.playerX, a.y - this.playerY) -
              Math.hypot(b.x - this.playerX, b.y - this.playerY),
          )
          .slice(0, maxConvert);

        const convertedIds = new Set<number>();
        for (const e of candidates) {
          convertedIds.add(e.id);
          this.kills += 1;
          this.gems.push({
            id: this.nextId++,
            x: e.x,
            y: e.y,
            value: e.xpValue,
            magnetized: false,
          });
          this.particles.emitBurst(e.x, e.y, '#84cc16', 14, 40, 140, 2.5, 4.5, 0.4);
          this.spawnFloat(e.x, e.y - 14, '歸順！', '#bef264');
          this.allies.push({
            id: this.nextId++,
            x: e.x,
            y: e.y,
            radius: Math.max(9, Math.min(16, e.radius)),
            damage: Math.round(this.stats.attack * 0.85 * power),
            orbitAngle: Math.atan2(e.y - this.playerY, e.x - this.playerX),
            attackCooldown: 0,
            life: 14,
            tint: '#84cc16',
            elite: isApex || e.radius >= 15,
          });
        }
        if (convertedIds.size > 0) {
          this.enemies = this.enemies.filter((e) => !convertedIds.has(e.id));
        }

        // Fallback: ensure at least 2 spirit soldiers join even during a solo Boss fight
        const fallbackCount = Math.max(0, 2 - convertedIds.size);
        for (let i = 0; i < fallbackCount; i++) {
          const ang = (i * Math.PI * 2) / Math.max(1, fallbackCount);
          this.allies.push({
            id: this.nextId++,
            x: this.playerX + Math.cos(ang) * 38,
            y: this.playerY + Math.sin(ang) * 38,
            radius: isApex ? 11 : 9,
            damage: Math.round(this.stats.attack * 0.7 * power),
            orbitAngle: ang,
            attackCooldown: 0,
            life: 11,
            tint: '#a3e635',
            elite: isApex,
          });
        }

        this.spawnFloat(
          this.playerX,
          this.playerY - 28,
          convertedIds.size > 0
            ? `森靈施法・收編 x${convertedIds.size}！`
            : `森靈呼喚 x${fallbackCount}！`,
          '#a3e635',
        );
        break;
      }
      case 'regen': {
        // 古樹綻放 (Elder Bloom)
        const heal = Math.round(
          this.stats.maxHp * Math.min(0.55, 0.26 + statPts * 0.005 + (isApex ? 0.08 : 0)),
        );
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
        const radius = (isApex ? 190 : 155) + Math.min(40, statPts);
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius,
          life: 0.36,
          maxLife: 0.36,
          color: '#4ade80',
          fullCircle: true,
        });
        this.particles.emitBurst(this.playerX, this.playerY, '#4ade80', 26, 70, 220, 3, 5.5, 0.5);
        this.spawnFloat(this.playerX, this.playerY - 28, `古樹綻放 +${heal}`, '#4ade80');
        for (const e of this.enemies) {
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= radius + e.radius) {
            this.damageEnemy(e, Math.round(this.stats.attack * 1.45 * power), false);
          }
        }
        break;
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
      const nextIdx = Math.min(2, this.bossesSpawnedCount);
      const milestone = BOSS_MILESTONES[nextIdx];
      this.survivalTime = Math.max(this.survivalTime, milestone.time);
      this.bossesSpawnedCount = Math.max(this.bossesSpawnedCount, nextIdx + 1);
      this.spawnBoss(milestone.tier);
    }
  }

  debugCycleWeather(): void {
    if (this.phase !== 'playing') return;
    if (this.weather === 'normal') {
      this.weather = 'cold';
      this.weatherTimer = 16;
      this.spawnFloat(this.playerX, this.playerY - 40, '❄️ 極寒寒流來襲！', '#38bdf8');
    } else if (this.weather === 'cold') {
      this.weather = 'heat';
      this.weatherTimer = 16;
      this.spawnFloat(this.playerX, this.playerY - 40, '🔥 酷熱熱浪來襲！', '#fb923c');
    } else {
      this.weather = 'normal';
      this.weatherTimer = 0;
      this.nextWeatherTimer = 36;
      this.spawnFloat(this.playerX, this.playerY - 40, '氣候恢復平穩', '#86efac');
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
    const primary = getDominantPath(this.stats);
    const secondary = getSecondaryPath(this.stats);
    return {
      survivalTime: this.survivalTime,
      kills: this.kills,
      level: this.level,
      dominantPath: primary,
      secondaryPath: secondary,
      activeSynergy: this.stats.activeSynergy,
      fusionSkill: this.stats.fusionSkill,
      creatureForm: getCreatureForm(this.stats),
      isApexSkill: this.stats.isApexSkill,
      overdriveStacks: this.stats.overdriveStacks,
      bossDefeated: this.bossDefeated,
      endlessMode: this.endlessMode,
      hp: Math.ceil(this.stats.hp),
      maxHp: this.stats.maxHp,
      barrierShield: Math.ceil(this.barrierShield),
      xp: this.xp,
      xpNeeded: xpForNextLevel(this.level),
      skillCooldown: this.skillCooldown,
      skillMaxCooldown: computeActiveSkillCooldown(this.stats, 6.5),
      primarySkillStat: getDominantStatInPath(this.stats, primary),
      secondarySkillStat:
        this.stats.activeSynergy && secondary
          ? getDominantStatInPath(this.stats, secondary)
          : null,
      secondarySkillCooldown: this.secondarySkillCooldown,
      secondarySkillMaxCooldown: computeActiveSkillCooldown(this.stats, 8.0),
      stealthTimer: this.stealthTimer,
      fortressTimer: this.fortressTimer,
      frenzyTimer: this.frenzyTimer,
      flightTimer: this.flightTimer,
      ambushStacks: this.ambushStacks,
      hasWings: hasInsectWings(this.stats),
      bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : null,
      activeBossTier: boss?.bossTier ?? null,
      weather: this.weather,
      weatherTimer: this.weatherTimer,
      thermalAdapt: this.stats.thermalAdapt,
      vision: this.stats.vision,
      perception: this.stats.perception,
      pathPoints: { ...this.stats.pathPoints },
      statPoints: { ...this.stats.statPoints },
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
    const isElite = getStatTier(this.stats, 'friendship') >= 2;
    let permCount = this.allies.filter((a) => a.life < 0).length;
    while (permCount > cap) {
      const idx = this.allies.findIndex((a) => a.life < 0);
      if (idx === -1) break;
      this.allies.splice(idx, 1);
      permCount -= 1;
    }
    for (const a of this.allies) {
      if (a.life < 0) a.elite = isElite;
    }
    for (let i = permCount; i < cap; i++) {
      this.allies.push({
        id: this.nextId++,
        x: this.playerX + 36,
        y: this.playerY,
        radius: isElite ? 11 : 9,
        damage: Math.round(this.stats.attack * (isElite ? 0.52 : 0.42)),
        orbitAngle: (i * Math.PI * 2) / Math.max(1, cap),
        attackCooldown: 0,
        life: -1,
        tint: isElite ? '#a3e635' : '#65a30d',
        elite: isElite,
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
    if (this.secondarySkillCooldown > 0) {
      this.secondarySkillCooldown = Math.max(0, this.secondarySkillCooldown - dt);
    }
    if (this.mirageFrenzyTimer > 0) {
      this.mirageFrenzyTimer = Math.max(0, this.mirageFrenzyTimer - dt);
    }
    if (this.stealthTimer > 0) this.stealthTimer = Math.max(0, this.stealthTimer - dt);
    if (this.fortressTimer > 0) this.fortressTimer = Math.max(0, this.fortressTimer - dt);
    if (this.frenzyTimer > 0) this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
    if (this.flightTimer > 0) this.flightTimer = Math.max(0, this.flightTimer - dt);
    if (this.flightCooldown > 0) this.flightCooldown = Math.max(0, this.flightCooldown - dt);
    if (this.guardianSaveCooldown > 0) {
      this.guardianSaveCooldown = Math.max(0, this.guardianSaveCooldown - dt);
    }

    // Shield Rate Tier 1 (15pt) / Tier 2 (30pt): Auto Amber Shell Barrier
    const shieldTier = getStatTier(this.stats, 'shieldRate');
    if (shieldTier >= 1) {
      if (this.barrierShield <= 0) {
        this.barrierCooldown -= dt;
        if (this.barrierCooldown <= 0) {
          const ratio = shieldTier >= 2 ? 0.24 : 0.16;
          this.barrierShield = Math.round(this.stats.maxHp * ratio);
          this.barrierCooldown = this.stats.shieldCooldownBase;
          this.particles.emitBurst(this.playerX, this.playerY, '#fbbf24', 10, 40, 120, 2, 4, 0.35);
          this.spawnFloat(this.playerX, this.playerY - 26, `琥珀護盾 +${this.barrierShield}`, '#fbbf24');
        }
      }
    }

    // Extreme Temperature Weather Cycle (random Cold / Heat waves over time, mitigated by thermalAdapt)
    if (this.weather === 'normal') {
      this.nextWeatherTimer -= dt;
      if (this.nextWeatherTimer <= 0) {
        this.weather = Math.random() < 0.5 ? 'cold' : 'heat';
        this.weatherTimer = 16;
        this.nextWeatherTimer = 34 + Math.random() * 14;
        this.spawnFloat(
          this.playerX,
          this.playerY - 40,
          this.weather === 'cold' ? '❄️ 極寒寒流來襲！' : '🔥 酷熱熱浪來襲！',
          this.weather === 'cold' ? '#38bdf8' : '#fb923c',
        );
      }
    } else {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.weather = 'normal';
        this.weatherTimer = 0;
        this.spawnFloat(this.playerX, this.playerY - 36, '氣候恢復平穩', '#86efac');
      }
    }
    const weatherPenalty = computeWeatherPenaltyFactor(this.stats.thermalAdapt);

    // HP Regen (base + regen stat + stealth bonus + heat dampening + 30pt Ancient Tree healing pulse)
    const heatRegenMult = this.weather === 'heat' ? 1 - 0.5 * weatherPenalty : 1;
    const totalRegen = (this.stats.hpRegen + (this.stealthTimer > 0 ? 2.5 : 0)) * heatRegenMult;
    if (totalRegen > 0 && this.stats.hp < this.stats.maxHp) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + totalRegen * dt);
    }
    if (this.weather === 'heat' && weatherPenalty > 0 && !this.debug.godMode) {
      const heatDrain = 1.8 * weatherPenalty * dt;
      this.stats.hp = Math.max(1, this.stats.hp - heatDrain);
    }
    if (getStatTier(this.stats, 'regen') >= 2) {
      this.regenPulseTimer -= dt;
      if (this.regenPulseTimer <= 0) {
        this.regenPulseTimer = 6;
        const pulseHeal = Math.round(this.stats.maxHp * 0.1);
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + pulseHeal);
        this.particles.emitBurst(this.playerX, this.playerY, '#4ade80', 14, 50, 150, 2, 4.5, 0.4);
        this.spawnFloat(this.playerX, this.playerY - 26, `古樹生機 +${pulseHeal}`, '#4ade80');
      }
    }

    // Smooth Flight Camera Zoom (0.75 while airborne)
    const targetZoom = this.flightTimer > 0 ? 0.75 : 1.0;
    this.cameraZoom += (targetZoom - this.cameraZoom) * Math.min(1, rawDt * 6.5);

    // 30pt Move Speed Apex Wings: drop Wind Blades while flying!
    if (this.flightTimer > 0 && hasApexWings(this.stats)) {
      this.flightBladeTimer -= dt;
      if (this.flightBladeTimer <= 0) {
        this.flightBladeTimer = 0.45;
        const target = this.findNearestEnemy(340);
        const ang = target
          ? Math.atan2(target.y - this.playerY, target.x - this.playerX)
          : this.facingAngle;
        this.projectiles.push({
          id: this.nextId++,
          x: this.playerX,
          y: this.playerY,
          vx: Math.cos(ang) * 420,
          vy: Math.sin(ang) * 420,
          radius: 6,
          damage: Math.round(this.stats.attack * 0.75 * computeOverdriveDamageMult(this.stats)),
          life: 1.0,
          pierce: 2,
          color: '#38bdf8',
        });
      }
    }

    this.updateWorldInteractions(dt);

    // Movement (Cold weather slows movement based on thermalAdapt)
    const prevX = this.playerX;
    const prevY = this.playerY;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerX += this.dashVx * dt;
      this.playerY += this.dashVy * dt;
    } else {
      const vec = this.joystick.getVector();
      const stealthBoost = this.stealthTimer > 0 ? 1.2 : 1;
      const coldSlow = this.weather === 'cold' ? 1 - 0.26 * weatherPenalty : 1;
      if (vec.magnitude > 0.01) {
        this.playerX += vec.x * this.stats.moveSpeed * stealthBoost * coldSlow * dt;
        this.playerY += vec.y * this.stats.moveSpeed * stealthBoost * coldSlow * dt;
        this.facingAngle = vec.angle;
        this.walkCycle += dt * 11 * vec.magnitude;
      }
    }

    const movedDist = Math.hypot(this.playerX - prevX, this.playerY - prevY);

    // Afterimages for Mantis Raid or 30pt Attack Speed Apex
    if (
      (hasSynergy(this.stats, 'mantis-raid') || getStatTier(this.stats, 'attackSpeed') >= 2) &&
      movedDist > 1.2
    ) {
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.07;
        this.afterimages.push({
          x: prevX,
          y: prevY,
          life: 0.24,
          maxLife: 0.24,
          color: hasSynergy(this.stats, 'mantis-raid') ? '#fb7185' : '#2dd4bf',
        });
      }
    }

    // Venom Storm synergy: during Thorn Fortress, moving sprays poison needles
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
            damage: Math.round(this.stats.attack * 0.65 * computeOverdriveDamageMult(this.stats)),
            life: 0.9,
            pierce: 0,
            color: '#34d399',
          });
        }
      }
    }

    // 1:30 Elite Venom Beetle, 3:00 / 6:00 / 9:00 Bosses & Endless Cycle
    if (!this.eliteSpawned && this.survivalTime >= 90) {
      this.eliteSpawned = true;
      this.spawnEliteVenomBeetle();
    }
    if (this.bossesSpawnedCount < BOSS_MILESTONES.length) {
      const next = BOSS_MILESTONES[this.bossesSpawnedCount];
      if (this.survivalTime >= next.time) {
        this.bossesSpawnedCount += 1;
        this.spawnBoss(next.tier);
      }
    } else if (this.endlessMode && this.survivalTime >= this.nextEndlessBossTime) {
      this.nextEndlessBossTime += 180;
      const cycleTier = (((Math.floor(this.survivalTime / 180) - 1) % 3) + 1) as BossTier;
      this.spawnBoss(cycleTier);
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 84) {
      this.spawnEnemyWave();
      this.spawnTimer =
        this.survivalTime < 60 ? 1.25 : this.survivalTime < 120 ? 0.85 : 0.42;
    }

    const speedTierBonus = getStatTier(this.stats, 'attackSpeed') >= 1 ? 1.15 : 1;
    const effectiveRate =
      this.stats.attackSpeed *
      speedTierBonus *
      (this.frenzyTimer > 0 ? 1.3 : 1) *
      (this.mirageFrenzyTimer > 0 ? 1.45 : 1);

    // Auto Melee Claw Attack
    this.meleeTimer -= dt;
    if (this.meleeTimer <= 0) {
      this.performMeleeAttack();
      this.meleeTimer = 1 / effectiveRate;
    }

    // Auto Ranged Spine Attack (unlocked at Attack Range >= 15 pts!)
    if (getStatTier(this.stats, 'attackRange') >= 1) {
      this.rangedTimer -= dt;
      if (this.rangedTimer <= 0) {
        this.performRangedAttack();
        this.rangedTimer = Math.max(0.28, 0.94 / Math.sqrt(effectiveRate));
      }
    }

    // Update Moss Decoys
    for (let i = this.mossDecoys.length - 1; i >= 0; i--) {
      this.mossDecoys[i].life -= dt;
      if (this.mossDecoys[i].life <= 0) this.mossDecoys.splice(i, 1);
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
    const atkTier = getStatTier(this.stats, 'attack');
    const critTier = getStatTier(this.stats, 'crit');
    const od = computeOverdriveDamageMult(this.stats);

    // 15pt Attack: 3rd hit Rending Cleave
    let triggerRending = false;
    if (atkTier >= 1) {
      this.attackComboCounter += 1;
      if (this.attackComboCounter >= 3) {
        this.attackComboCounter = 0;
        triggerRending = true;
      }
    }

    // 30pt Attack: Emperor Claw sends a forward shockwave projectile!
    if (atkTier >= 2) {
      this.projectiles.push({
        id: this.nextId++,
        x: this.playerX,
        y: this.playerY,
        vx: Math.cos(angle) * 340,
        vy: Math.sin(angle) * 340,
        radius: 9,
        damage: Math.round(this.stats.attack * 0.7 * od),
        life: 0.7,
        pierce: 3,
        color: '#f87171',
      });
    }

    this.slashes.push({
      x: this.playerX,
      y: this.playerY,
      angle,
      radius: triggerRending ? range * 1.15 : range,
      life: 0.18,
      maxLife: 0.18,
      color: triggerRending ? '#ef4444' : atkTier >= 1 ? '#f87171' : '#fcd34d',
    });

    const breakingStealth = this.stealthTimer > 0 || this.ambushStacks > 0;
    const isAmbushJawsCrit = breakingStealth && hasSynergy(this.stats, 'ambush-jaws');
    const ambushMult = isAmbushJawsCrit ? 2.5 : this.ambushStacks > 0 ? 1.5 : 1;
    const mantisMult = computeMantisMeleeBonus(this.stats);
    const doubleStrike =
      getStatTier(this.stats, 'attackSpeed') >= 2 && Math.random() < 0.35 ? 1.5 : 1;

    let hitAny = false;
    for (const e of this.enemies) {
      const dx = e.x - this.playerX;
      const dy = e.y - this.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > range + e.radius) continue;
      const eAng = Math.atan2(dy, dx);
      let diff = Math.abs(eAng - angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff <= 1.2) {
        const isNaturalCrit = !isAmbushJawsCrit && Math.random() < this.stats.critChance;
        const critMult = isNaturalCrit ? (critTier >= 2 ? 2.5 : critTier >= 1 ? 2.1 : 1.75) : 1;
        const rendingMult = triggerRending ? 1.45 : 1;
        const dmg = Math.round(
          this.stats.attack * od * mantisMult * ambushMult * critMult * rendingMult * doubleStrike,
        );
        if (triggerRending || (isNaturalCrit && critTier >= 1)) {
          e.vulnerableTimer = Math.max(e.vulnerableTimer, 2.5);
        }
        this.damageEnemy(e, dmg, isAmbushJawsCrit || isNaturalCrit || triggerRending);
        hitAny = true;
        const knock = e.kind === 'boss' ? 4 : 18;
        e.x += Math.cos(eAng) * knock;
        e.y += Math.sin(eAng) * knock;
      }
    }

    if (hitAny) {
      if (this.ambushStacks > 0) this.ambushStacks = 0;
      if (this.stealthTimer > 0 && (isAmbushJawsCrit || getStatTier(this.stats, 'stealth') >= 2)) {
        // 30pt Stealth Apex: drop a 2.5s Moss Decoy when breaking stealth!
        if (getStatTier(this.stats, 'stealth') >= 2) {
          this.mossDecoys.push({ x: this.playerX, y: this.playerY, life: 2.5, maxLife: 2.5 });
          this.spawnFloat(this.playerX, this.playerY - 34, '林間幻影誘餌!', '#86efac');
        }
        if (isAmbushJawsCrit) {
          this.stealthTimer = 0;
          this.spawnFloat(this.playerX, this.playerY - 26, 'AMBUSH 250%!', '#84cc16');
        }
      }
    }
  }

  private performRangedAttack(): void {
    if (this.enemies.length === 0) return;
    const rangeTier = getStatTier(this.stats, 'attackRange');
    const count = rangeTier >= 2 ? 3 : 2;
    const sorted = [...this.enemies]
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.playerX, a.y - this.playerY) -
          Math.hypot(b.x - this.playerX, b.y - this.playerY),
      )
      .slice(0, count);

    const phantom = hasSynergy(this.stats, 'phantom-swarm');
    const od = computeOverdriveDamageMult(this.stats);
    for (let i = 0; i < count; i++) {
      const target = sorted[i % sorted.length];
      const baseAngle = Math.atan2(target.y - this.playerY, target.x - this.playerX);
      const spread = (i - (count - 1) * 0.5) * 0.14;
      const ang = baseAngle + spread;
      this.projectiles.push({
        id: this.nextId++,
        x: this.playerX,
        y: this.playerY,
        vx: Math.cos(ang) * 395,
        vy: Math.sin(ang) * 395,
        radius: 5,
        damage: Math.round(this.stats.attack * 0.5 * od),
        life: 1.25,
        pierce: rangeTier >= 2 ? 1 : 0,
        color: phantom ? '#a3e635' : '#2dd4bf',
        pollenTrail: phantom,
        marksTarget: phantom,
        canSplit: rangeTier >= 2,
      });
    }
  }

  private updateAllies(dt: number): void {
    const hasThornSymbiosis = hasSynergy(this.stats, 'thorn-symbiosis');
    const hasPhantomSwarm = hasSynergy(this.stats, 'phantom-swarm');
    const od = computeOverdriveDamageMult(this.stats);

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

      let target: Enemy | null = null;
      if (hasPhantomSwarm) {
        target = this.enemies.find((e) => e.markedTimer > 0) ?? null;
      }
      if (!target) {
        target = this.findNearestEnemy(200, ally.x, ally.y);
      }

      const goalX = target ? target.x : this.playerX + Math.cos(ally.orbitAngle) * 52;
      const goalY = target ? target.y : this.playerY + Math.sin(ally.orbitAngle) * 52;

      const dx = goalX - ally.x;
      const dy = goalY - ally.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = target ? 260 : 210;
      ally.x += (dx / dist) * Math.min(dist, speed * dt);
      ally.y += (dy / dist) * Math.min(dist, speed * dt);

      if (target && dist <= target.radius + ally.radius + 5 && ally.attackCooldown <= 0) {
        const thornBonus = hasThornSymbiosis ? Math.round(this.stats.defense * 0.9) : 0;
        const ratio = ally.elite ? 0.52 : 0.42;
        this.damageEnemy(
          target,
          Math.max(10, Math.round(this.stats.attack * ratio * od) + thornBonus),
          false,
        );
        ally.attackCooldown = 0.68;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.homing && !p.fromEnemy && this.enemies.length > 0) {
        const target = this.findNearestEnemy(520, p.x, p.y);
        if (target) {
          const speed = Math.hypot(p.vx, p.vy) || 380;
          const curAng = Math.atan2(p.vy, p.vx);
          const desiredAng = Math.atan2(target.y - p.y, target.x - p.x);
          let diff = desiredAng - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = 7.8 * dt;
          const nextAng = curAng + Math.max(-maxTurn, Math.min(maxTurn, diff));
          p.vx = Math.cos(nextAng) * speed;
          p.vy = Math.sin(nextAng) * speed;
        }
      }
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
          if (p.marksTarget) e.markedTimer = 4.0;
          // 30pt Attack Range Apex: split into 2 mini needles on hit
          if (p.canSplit) {
            p.canSplit = false;
            const baseAng = Math.atan2(p.vy, p.vx);
            for (const offset of [-0.55, 0.55]) {
              this.projectiles.push({
                id: this.nextId++,
                x: p.x,
                y: p.y,
                vx: Math.cos(baseAng + offset) * 340,
                vy: Math.sin(baseAng + offset) * 340,
                radius: 3.5,
                damage: Math.round(p.damage * 0.55),
                life: 0.55,
                pierce: 0,
                color: '#5eead4',
              });
            }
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
    const trackingSpeedFactor = computeEnemyTrackingSpeedFactor(this.stats.stealth);
    const decoy = this.mossDecoys[0] ?? null;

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

      const targetX = decoy && e.kind !== 'boss' ? decoy.x : this.playerX;
      const targetY = decoy && e.kind !== 'boss' ? decoy.y : this.playerY;
      const dx = targetX - e.x;
      const dy = targetY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const playerDist = Math.hypot(this.playerX - e.x, this.playerY - e.y) || 1;

      const lostAggro =
        !decoy &&
        e.kind !== 'boss' &&
        (this.stealthTimer > 0 || e.aggroLostTimer > 0 || playerDist > detectRadius + 160);

      if (lostAggro) {
        const wander = Math.sin(e.wobble * 0.4 + e.id) * 1.4;
        e.x += Math.cos(wander) * e.speed * 0.42 * dt;
        e.y += Math.sin(wander) * e.speed * 0.42 * dt;
      } else {
        const chaseFactor = e.kind === 'boss' ? 1 : trackingSpeedFactor;
        e.x += (dx / dist) * e.speed * chaseFactor * dt;
        e.y += (dy / dist) * e.speed * chaseFactor * dt;

        if (e.kind === 'hornet' && playerDist < 290) {
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            e.shootTimer = 3.2;
            const ang = Math.atan2(this.playerY - e.y, this.playerX - e.x);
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

        if (e.kind === 'boss') {
          this.bossSkillTimer -= dt;
          if (this.bossSkillTimer <= 0 && this.bossTelegraphs.length === 0) {
            const tier = e.bossTier ?? 1;
            const ang = Math.atan2(this.playerY - e.y, this.playerX - e.x);
            this.bossPatternStep += 1;

            if (tier === 1) {
              // 3:00 森海巨顎領主：直線衝撞 ↔ 扇形地裂
              this.bossSkillTimer = 3.5;
              if (this.bossPatternStep % 2 === 1) {
                this.bossTelegraphs.push({
                  kind: 'charge',
                  x: e.x,
                  y: e.y,
                  angle: ang,
                  length: 340,
                  width: 64,
                  timer: 1.15,
                  duration: 1.15,
                  bossTier: 1,
                });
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
                  bossTier: 1,
                });
              }
            } else if (tier === 2) {
              // 6:00 毒霧棘皇蛛：毒環爆裂(圓圈+10向毒彈) ↔ 三連追蹤毒雨＋召喚黃蜂
              this.bossSkillTimer = 3.1;
              if (this.bossPatternStep % 2 === 1) {
                this.bossTelegraphs.push({
                  kind: 'ring',
                  x: e.x,
                  y: e.y,
                  angle: ang,
                  length: 175,
                  width: 0,
                  timer: 1.2,
                  duration: 1.2,
                  bossTier: 2,
                });
              } else {
                // Tri-volley poison barrage (can hit airborne!)
                for (let k = -1; k <= 1; k++) {
                  const shotAng = ang + k * 0.24;
                  this.projectiles.push({
                    id: this.nextId++,
                    x: e.x,
                    y: e.y,
                    vx: Math.cos(shotAng) * 255,
                    vy: Math.sin(shotAng) * 255,
                    radius: 6,
                    damage: 20,
                    life: 2.2,
                    pierce: 0,
                    color: '#a855f7',
                    fromEnemy: true,
                  });
                }
                if (this.enemies.length < 78) {
                  for (let h = 0; h < 2; h++) {
                    const ha = ang + (h === 0 ? -1.1 : 1.1);
                    this.enemies.push({
                      id: this.nextId++,
                      kind: 'hornet',
                      x: e.x + Math.cos(ha) * 44,
                      y: e.y + Math.sin(ha) * 44,
                      vx: 0,
                      vy: 0,
                      radius: 12,
                      hp: 65,
                      maxHp: 65,
                      speed: 145,
                      damage: 14,
                      xpValue: 8,
                      hitFlash: 0,
                      wobble: Math.random() * Math.PI * 2,
                      markedTimer: 0,
                      vulnerableTimer: 0,
                      aggroLostTimer: 0,
                      shootTimer: 2.0,
                    });
                  }
                }
              }
            } else {
              // 9:00 蒼穹古樹暴君：十字裂地 → 巨型衝撞 → 古樹彈幕風暴
              this.bossSkillTimer = 2.9;
              const mod = this.bossPatternStep % 3;
              if (mod === 1) {
                this.bossTelegraphs.push({
                  kind: 'cross',
                  x: e.x,
                  y: e.y,
                  angle: ang,
                  length: 280,
                  width: 58,
                  timer: 1.25,
                  duration: 1.25,
                  bossTier: 3,
                });
              } else if (mod === 2) {
                this.bossTelegraphs.push({
                  kind: 'charge',
                  x: e.x,
                  y: e.y,
                  angle: ang,
                  length: 390,
                  width: 78,
                  timer: 1.1,
                  duration: 1.1,
                  bossTier: 3,
                });
              } else {
                this.bossTelegraphs.push({
                  kind: 'ring',
                  x: e.x,
                  y: e.y,
                  angle: ang,
                  length: 210,
                  width: 0,
                  timer: 1.2,
                  duration: 1.2,
                  bossTier: 3,
                });
              }
            }
          }
        }
      }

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

      if (playerDist <= e.radius + 17) {
        this.handlePlayerHit(e);
      }
    }
  }

  private updateGems(dt: number): void {
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = this.playerX - g.x;
      const dy = this.playerY - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= this.stats.pickupRadius) g.magnetized = true;
      if (g.magnetized && dist > 1) {
        g.x += (dx / dist) * 370 * dt;
        g.y += (dy / dist) * 370 * dt;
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
    const vulnMult = enemy.vulnerableTimer > 0 ? 1.18 : 1;
    const finalAmt = Math.round(amount * vulnMult);
    enemy.hp -= finalAmt;
    enemy.hitFlash = 1;

    if (this.stats.lifesteal > 0) {
      const heal = finalAmt * this.stats.lifesteal;
      const missing = this.stats.maxHp - this.stats.hp;
      if (missing > 0) {
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
      } else if (getStatTier(this.stats, 'lifesteal') >= 1) {
        // 15pt/30pt Lifesteal: overheal converts into temp shield!
        const capRatio = getStatTier(this.stats, 'lifesteal') >= 2 ? 0.35 : 0.2;
        const maxShield = Math.round(this.stats.maxHp * capRatio);
        this.barrierShield = Math.min(maxShield, this.barrierShield + heal * 0.6);
      }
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

    // Friendship charm chance: convert defeated small foes into temporary forest allies!
    const charmChance = Math.min(0.42, this.stats.friendship * 0.004);
    if (
      enemy.kind !== 'boss' &&
      charmChance > 0 &&
      this.allies.length < 9 &&
      Math.random() < charmChance
    ) {
      this.allies.push({
        id: this.nextId++,
        x: enemy.x,
        y: enemy.y,
        radius: 9,
        damage: Math.round(this.stats.attack * 0.48),
        orbitAngle: Math.random() * Math.PI * 2,
        attackCooldown: 0,
        life: 11,
        tint: '#a3e635',
        elite: getStatTier(this.stats, 'friendship') >= 2,
      });
      this.spawnFloat(enemy.x, enemy.y - 16, '感化護衛!', '#a3e635');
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
      this.spawnFloat(enemy.x, enemy.y - 24, '掉落：基因躍遷箱！', '#fde047');
    }

    if (enemy.kind === 'boss') {
      this.audio.playVictory();
      const tier = enemy.bossTier ?? 1;
      this.pathChests.push({ id: this.nextId++, x: enemy.x, y: enemy.y, pulse: 0 });
      const bossHeal = Math.round(this.stats.maxHp * 0.35);
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + bossHeal);

      if (tier === 3 && !this.bossDefeated) {
        this.bossDefeated = true;
        this.phase = 'victory';
        this.loop.setPaused(true);
        const summary = this.getSummary();
        this.callbacks.onRunFinished(summary);
        this.callbacks.onPhaseChange(this.phase, summary);
      } else {
        this.spawnFloat(
          enemy.x,
          enemy.y - 26,
          tier === 1 ? '3:00 首領擊破！+基因箱' : tier === 2 ? '6:00 首領擊破！+基因箱' : '無盡首領擊破！',
          '#fde047',
        );
      }
    }
  }

  private applyDirectPlayerDamage(rawDamage: number): void {
    if (this.hitInvuln > 0) return;
    if (!this.debug.godMode) {
      const dodgeChance = computeAgilityDodgeChance(this.stats);
      if (dodgeChance > 0 && Math.random() < dodgeChance) {
        this.hitInvuln = 0.28;
        this.spawnFloat(this.playerX, this.playerY - 24, '閃避！', '#5eead4');
        return;
      }
      const fortressDR = this.fortressTimer > 0 ? 0.52 : 0;
      const hpTierDR =
        getStatTier(this.stats, 'hp') >= 2 ? 0.16 : getStatTier(this.stats, 'hp') >= 1 ? 0.08 : 0;
      const armorMit = this.stats.defense / (this.stats.defense + 40);
      const totalDR = Math.min(0.84, armorMit + hpTierDR + fortressDR);
      let dmg = Math.max(2, Math.round(rawDamage * (1 - totalDR)));

      if (this.barrierShield > 0) {
        const absorbed = Math.min(this.barrierShield, dmg);
        this.barrierShield -= absorbed;
        dmg -= absorbed;
        if (this.barrierShield <= 0) {
          this.audio.playShieldBreak();
          const burstDmg = Math.max(18, computeThornsDamage(rawDamage, this.stats, true));
          this.particles.emitBurst(this.playerX, this.playerY, '#fbbf24', 20, 80, 240, 2.5, 5, 0.4);
          this.spawnFloat(this.playerX, this.playerY - 28, '護盾反震!', '#fbbf24');
          // 30pt Shield Rate Apex: heal 10% maxHp on shield break
          if (getStatTier(this.stats, 'shieldRate') >= 2) {
            const heal = Math.round(this.stats.maxHp * 0.1);
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
          }
          for (const e of this.enemies) {
            const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
            if (dist <= 95 + e.radius) {
              this.damageEnemy(e, burstDmg, false);
              const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
              const push = e.kind === 'boss' ? 12 : 52;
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

    // 30pt Friendship Apex: Elite Beetle Guardian Sacrifice saves from lethal hit once every 20s!
    if (
      this.stats.hp <= 0 &&
      getStatTier(this.stats, 'friendship') >= 2 &&
      this.guardianSaveCooldown <= 0
    ) {
      this.guardianSaveCooldown = 20;
      this.stats.hp = Math.round(this.stats.maxHp * 0.28);
      this.hitInvuln = 1.4;
      this.audio.playVictory();
      this.particles.emitBurst(this.playerX, this.playerY, '#a3e635', 28, 90, 260, 3, 6, 0.55);
      this.spawnFloat(this.playerX, this.playerY - 36, '百蟲護主！免死一次', '#a3e635');
      return;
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

  private handlePlayerHit(attacker: Enemy): void {
    if (this.flightTimer > 0) return;
    if (this.hitInvuln > 0) return;
    this.applyDirectPlayerDamage(attacker.damage);

    const thorns = computeThornsDamage(attacker.damage, this.stats, this.fortressTimer > 0);
    if (thorns > 0) {
      const defTier = getStatTier(this.stats, 'defense');
      const radius = defTier >= 2 ? 125 : 78;
      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
        if (dist <= radius + e.radius) {
          this.damageEnemy(e, thorns, false);
          if (defTier >= 2 && e.kind !== 'boss') {
            const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
            e.x += Math.cos(ang) * 32;
            e.y += Math.sin(ang) * 32;
          }
        }
      }
      this.particles.emitBurst(this.playerX, this.playerY, '#f59e0b', 14, 60, 190, 2, 4.5, 0.35);
      this.spawnFloat(attacker.x, attacker.y - 20, `THORN ${thorns}`, '#fbbf24');
    }
  }

  private updateWorldInteractions(dt: number): void {
    const swarmEcoBoost = this.survivalTime >= 120 ? 1.45 : 1;
    const ecoRate = this.stats.ecoSpawnBonus * swarmEcoBoost;

    // 1. Fruits (single-use: once eaten, permanently consumed)
    for (const fruit of this.fruits) {
      if (fruit.consumed) continue;
      if (Math.hypot(this.playerX - fruit.x, this.playerY - fruit.y) <= 26) {
        fruit.consumed = true;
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

    // 2. Owl (40s cycle -> XP burst + Full-Map Magnet)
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
        for (const g of this.gems) g.magnetized = true;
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

    // 3. Bushes (0.5s dwell -> 0.3s at Stealth >= 15 pts)
    const bushThreshold = getStatTier(this.stats, 'stealth') >= 1 ? 0.3 : 0.5;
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

    // 4. Great Trees + Wings (single-use per tree: once used to take off, tree becomes inactive)
    if (hasInsectWings(this.stats) && this.flightTimer <= 0 && this.flightCooldown <= 0) {
      const hitTree = this.greatTrees.find(
        (t) => !t.used && Math.hypot(this.playerX - t.x, this.playerY - t.y) <= t.radius + 14,
      );
      if (hitTree) {
        hitTree.used = true;
        const apexWings = hasApexWings(this.stats);
        this.flightTimer = apexWings ? 6.0 : 4.0;
        this.flightCooldown = apexWings ? 3.5 : 7.0;
        this.audio.playSkill();
        this.particles.emitBurst(this.playerX, this.playerY, '#bef264', 18, 60, 180, 2.5, 5, 0.45);
        this.spawnFloat(
          this.playerX,
          this.playerY - 32,
          apexWings ? '疾風皇翼飛空 6s!' : '展翅飛空 4s!',
          '#38bdf8',
        );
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
      ? 1 + Math.max(0, this.survivalTime - FINAL_BOSS_TIME_SECONDS) / 120
      : 1;
    const progress = Math.min(2.2, this.survivalTime / 180);
    const spawnDist = Math.max(this.width, this.height) * 0.62;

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

      const hpScale = (1 + progress * 1.45) * endlessScale;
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
        speed: speed * (1 + Math.min(0.45, progress * 0.2)),
        damage: Math.round(damage * (1 + progress * 0.35) * endlessScale),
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
        const statId = pickGeneLeapStat(this.stats);
        addStatPoints(this.stats, statId, 10);
        this.syncPermanentAllies();
        this.audio.playVictory();
        this.particles.emitBurst(c.x, c.y, '#fde047', 26, 70, 240, 3, 6, 0.55);
        this.spawnFloat(c.x, c.y - 24, `基因躍遷 +10！`, '#fde047');
      }
    }
  }

  private updateBossTelegraphs(dt: number): void {
    const boss = this.enemies.find((e) => e.kind === 'boss');
    for (let i = this.bossTelegraphs.length - 1; i >= 0; i--) {
      const tg = this.bossTelegraphs[i];
      tg.timer -= dt;
      if (tg.timer > 0) continue;

      this.bossTelegraphs.splice(i, 1);
      this.shakeTimer = 0.25;
      this.audio.playHit();

      if (tg.kind === 'charge') {
        if (boss) {
          boss.x = tg.x + Math.cos(tg.angle) * (tg.length * 0.72);
          boss.y = tg.y + Math.sin(tg.angle) * (tg.length * 0.72);
        }
        if (this.flightTimer <= 0) {
          const rx = this.playerX - tg.x;
          const ry = this.playerY - tg.y;
          const forward = rx * Math.cos(tg.angle) + ry * Math.sin(tg.angle);
          const lateral = Math.abs(-rx * Math.sin(tg.angle) + ry * Math.cos(tg.angle));
          if (forward >= 0 && forward <= tg.length && lateral <= tg.width * 0.5 + 14) {
            this.applyDirectPlayerDamage(tg.bossTier === 3 ? 42 : 32);
          }
        }
      } else if (tg.kind === 'cone') {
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
      } else if (tg.kind === 'ring') {
        // Radial poison/thorn nova + projectile ring (projectiles hit airborne too!)
        const boltCount = tg.bossTier === 3 ? 12 : 10;
        const boltColor = tg.bossTier === 3 ? '#f59e0b' : '#a855f7';
        this.particles.emitBurst(tg.x, tg.y, boltColor, 28, 90, 280, 3, 6, 0.5);
        for (let b = 0; b < boltCount; b++) {
          const a = (b * Math.PI * 2) / boltCount + tg.angle;
          this.projectiles.push({
            id: this.nextId++,
            x: tg.x,
            y: tg.y,
            vx: Math.cos(a) * 235,
            vy: Math.sin(a) * 235,
            radius: 5.5,
            damage: tg.bossTier === 3 ? 26 : 20,
            life: 2.2,
            pierce: 0,
            color: boltColor,
            fromEnemy: true,
          });
        }
        if (this.flightTimer <= 0 && Math.hypot(this.playerX - tg.x, this.playerY - tg.y) <= tg.length) {
          this.applyDirectPlayerDamage(tg.bossTier === 3 ? 38 : 30);
        }
      } else if (tg.kind === 'cross') {
        // 9:00 Boss Cross Fissure (two perpendicular corridors centered on boss)
        this.particles.emitBurst(tg.x, tg.y, '#ef4444', 32, 100, 300, 3, 6.5, 0.5);
        if (this.flightTimer <= 0) {
          const rx = this.playerX - tg.x;
          const ry = this.playerY - tg.y;
          const u = Math.abs(rx * Math.cos(tg.angle) + ry * Math.sin(tg.angle));
          const v = Math.abs(-rx * Math.sin(tg.angle) + ry * Math.cos(tg.angle));
          const halfW = tg.width * 0.5 + 12;
          const hitArmA = u <= tg.length && v <= halfW;
          const hitArmB = v <= tg.length && u <= halfW;
          if (hitArmA || hitArmB) {
            this.applyDirectPlayerDamage(44);
          }
        }
      }
    }
  }

  private spawnBoss(tier: BossTier): void {
    this.audio.playBossSpawn();
    const ang = -Math.PI / 2;
    const spawnDist = this.height * 0.42;
    const endlessScale = this.endlessMode
      ? 1 + Math.max(0, this.survivalTime - FINAL_BOSS_TIME_SECONDS) / 150
      : 1;
    const baseHp = tier === 1 ? 1350 : tier === 2 ? 4500 : 9500;
    const maxHp = Math.round(baseHp * endlessScale);
    const radius = tier === 1 ? 38 : tier === 2 ? 40 : 46;
    const speed = tier === 1 ? 78 : tier === 2 ? 88 : 74;
    const damage = tier === 1 ? 24 : tier === 2 ? 30 : 38;

    this.bossPatternStep = 0;
    this.bossSkillTimer = 2.6;
    this.enemies.push({
      id: this.nextId++,
      kind: 'boss',
      bossTier: tier,
      x: this.playerX + Math.cos(ang) * spawnDist,
      y: this.playerY + Math.sin(ang) * spawnDist,
      vx: 0,
      vy: 0,
      radius,
      hp: maxHp,
      maxHp,
      speed,
      damage: Math.round(damage * endlessScale),
      xpValue: tier * 60,
      hitFlash: 0,
      wobble: 0,
      markedTimer: 0,
      vulnerableTimer: 0,
      aggroLostTimer: 0,
      shootTimer: 3,
    });
    this.shakeTimer = 0.4;
    const label =
      tier === 1
        ? '3:00 森海巨顎領主現身！'
        : tier === 2
          ? '6:00 毒霧棘皇蛛現身！'
          : '9:00 蒼穹古樹暴君現身！';
    this.spawnFloat(this.playerX, this.playerY - 46, label, '#fbbf24');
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
    this.floatingNums.push({ x, y, text, color, life: 0.7, maxLife: 0.7 });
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

    for (const decoy of this.mossDecoys) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, decoy.life / decoy.maxLife);
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = '#ecfccb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(decoy.x, decoy.y, 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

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
      ctx.strokeStyle = ally.elite ? '#fde047' : '#ecfccb';
      ctx.lineWidth = ally.elite ? 2.2 : 1.4;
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

    if (this.phase === 'playing') {
      // 1. Vision Factor: canopy mist / sight clarity radial vignette
      const { clearRadius, fogAlpha } = computeVisionClarity(
        this.stats.vision,
        this.flightTimer > 0,
      );
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const outerR = Math.max(this.width, this.height) * 0.78;
      const innerR = Math.min(outerR * 0.85, clearRadius * 0.65);
      const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, Math.max(innerR + 40, clearRadius));
      grad.addColorStop(0, 'rgba(8, 16, 12, 0)');
      grad.addColorStop(1, `rgba(8, 16, 12, ${fogAlpha})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // 2. Extreme Temperature Weather Visuals (Cold snowflakes / Heat shimmer)
      if (this.weather !== 'normal') {
        const isCold = this.weather === 'cold';
        const wGrad = ctx.createRadialGradient(cx, cy, outerR * 0.45, cx, cy, outerR);
        wGrad.addColorStop(0, 'rgba(0,0,0,0)');
        wGrad.addColorStop(
          1,
          isCold ? 'rgba(56, 189, 248, 0.24)' : 'rgba(249, 115, 22, 0.24)',
        );
        ctx.fillStyle = wGrad;
        ctx.fillRect(0, 0, this.width, this.height);

        ctx.fillStyle = isCold ? 'rgba(224, 242, 254, 0.55)' : 'rgba(253, 186, 116, 0.42)';
        for (let i = 0; i < 16; i++) {
          const sx = ((i * 97 + this.survivalTime * (isCold ? 32 : -18)) % (this.width + 40) + this.width + 40) % (this.width + 40) - 20;
          const sy = ((i * 131 + this.survivalTime * (isCold ? 78 : -64)) % (this.height + 40) + this.height + 40) % (this.height + 40) - 20;
          ctx.beginPath();
          ctx.arc(sx, sy, isCold ? 2.4 : 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Perception Factor: Owl & Dangerous Enemy Edge Indicators
      const perc = computePerceptionRange(this.stats.perception);
      if (this.owl.active) {
        const owlDist = Math.hypot(this.owl.x - this.playerX, this.owl.y - this.playerY);
        if (owlDist <= perc.owlRange) {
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
      }

      let regularShown = 0;
      for (const e of this.enemies) {
        const isMajor = e.kind === 'boss' || e.kind === 'elite-venom';
        const isMinorThreat =
          perc.detectRegularThreats &&
          (e.kind === 'beetle-brute' || e.kind === 'hornet') &&
          regularShown < 3;
        if (!isMajor && !isMinorThreat) continue;
        const d = Math.hypot(e.x - this.playerX, e.y - this.playerY);
        if (d > perc.dangerRange) continue;
        const arrow = computeEdgeArrow(
          e.x,
          e.y,
          this.playerX,
          this.playerY,
          this.width,
          this.height,
          zoom,
          30,
        );
        if (arrow.visible) {
          const color =
            e.kind === 'boss' ? '#ef4444' : e.kind === 'elite-venom' ? '#34d399' : '#f97316';
          const icon = e.kind === 'boss' ? '☠️' : e.kind === 'elite-venom' ? '⚠️' : '!';
          this.renderEdgeArrow(ctx, arrow.screenX, arrow.screenY, arrow.angle, color, icon);
          if (!isMajor) regularShown += 1;
        }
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
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.fillRect(0, -tg.width * 0.5, tg.length, tg.width);
        ctx.strokeRect(0, -tg.width * 0.5, tg.length, tg.width);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
        ctx.fillRect(0, -tg.width * 0.5, tg.length * progress, tg.width);
      } else if (tg.kind === 'cone') {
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
      } else if (tg.kind === 'ring') {
        const ringColor = tg.bossTier === 2 ? '168, 85, 247' : '239, 68, 68';
        ctx.fillStyle = `rgba(${ringColor}, 0.18)`;
        ctx.strokeStyle = `rgba(${ringColor}, 0.92)`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, tg.length, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = `rgba(${ringColor}, 0.42)`;
        ctx.beginPath();
        ctx.arc(0, 0, tg.length * progress, 0, Math.PI * 2);
        ctx.fill();
      } else if (tg.kind === 'cross') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.92)';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-tg.length, -tg.width * 0.5, tg.length * 2, tg.width);
        ctx.strokeRect(-tg.length, -tg.width * 0.5, tg.length * 2, tg.width);
        ctx.fillRect(-tg.width * 0.5, -tg.length, tg.width, tg.length * 2);
        ctx.strokeRect(-tg.width * 0.5, -tg.length, tg.width, tg.length * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.46)';
        ctx.fillRect(-tg.length * progress, -tg.width * 0.5, tg.length * 2 * progress, tg.width);
        ctx.fillRect(-tg.width * 0.5, -tg.length * progress, tg.width, tg.length * 2 * progress);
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

    for (const t of this.greatTrees) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.fillStyle = t.used ? '#292524' : '#451a03';
      ctx.beginPath();
      ctx.arc(0, 0, t.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.used ? 'rgba(55, 65, 55, 0.36)' : 'rgba(22, 101, 52, 0.78)';
      ctx.strokeStyle = t.used
        ? 'rgba(100, 116, 104, 0.35)'
        : hasInsectWings(this.stats)
          ? 'rgba(190, 242, 100, 0.65)'
          : 'rgba(20, 83, 45, 0.8)';
      ctx.lineWidth = !t.used && hasInsectWings(this.stats) ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.arc(0, -4, t.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const f of this.fruits) {
      if (f.consumed) continue;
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
    if (this.stats.fusionSkill) {
      // Subtle prismatic fusion aura around evolved creature
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 31 + Math.sin(this.survivalTime * 6) * 1.5, this.survivalTime, this.survivalTime + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (this.stealthTimer > 0) ctx.globalAlpha = 0.42;
    else if (this.hitInvuln > 0 && Math.floor(this.hitInvuln * 16) % 2 === 0) ctx.globalAlpha = 0.55;

    const form = getCreatureForm(this.stats);
    const dominant = getDominantPath(this.stats);
    const shellColor = this.stats.primaryPath ? PATH_COLORS[dominant] : '#a7f3d0';
    const defTier = getStatTier(this.stats, 'defense');
    const atkTier = getStatTier(this.stats, 'attack');
    const isHeavyBeetle = hasSynergy(this.stats, 'heavy-beetle');
    const isMantis = hasSynergy(this.stats, 'mantis-raid');
    const t = this.survivalTime;

    // Cross-path Organ 1: Leather / Gold-Spiked Thorn Ring (Defense >= 15pt / 30pt or Fortress)
    if (defTier >= 1 || this.fortressTimer > 0) {
      ctx.save();
      ctx.strokeStyle =
        defTier >= 2 || isHeavyBeetle || this.fortressTimer > 0 ? '#fbbf24' : '#b45309';
      ctx.lineWidth = defTier >= 2 || this.fortressTimer > 0 ? 3.2 : 2.2;
      const spikes = defTier >= 2 ? 14 : 10;
      const r = 24;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes + t * 1.6;
        const rad = i % 2 === 0 ? r + (defTier >= 2 ? 8 : 5) : r - 1;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Cross-path Organ 2: Translucent Insect Wings (MoveSpeed >= 15pt) -> Golden-Teal Apex Wings (>= 30pt)
    if (hasInsectWings(this.stats)) {
      const apexWings = hasApexWings(this.stats);
      const flap = Math.sin(t * (apexWings ? 28 : 22)) * 0.24;
      ctx.save();
      ctx.fillStyle = apexWings ? 'rgba(56, 189, 248, 0.42)' : 'rgba(217, 249, 157, 0.34)';
      ctx.strokeStyle = apexWings ? '#fde047' : 'rgba(236, 253, 245, 0.65)';
      ctx.lineWidth = apexWings ? 1.8 : 1.2;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * (0.45 + flap));
        ctx.beginPath();
        ctx.ellipse(
          side * (apexWings ? 19 : 16),
          4,
          apexWings ? 19 : 15,
          apexWings ? 9 : 7,
          side * 0.2,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    if (form === 'proto') {
      // === 初始型態：特徵不明的原始脈動團塊 (Undefined Proto-Organism) ===
      const hasFirstTrait = this.stats.primaryPath !== null;
      const pts = 24;
      ctx.fillStyle = hasFirstTrait ? shellColor : '#94d2bd';
      ctx.strokeStyle = 'rgba(236, 253, 245, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const wobble =
          Math.sin(a * 3 + t * 4.2) * 2.4 +
          Math.cos(a * 5 - t * 3.1) * 1.4 +
          (hasFirstTrait ? Math.sin(a * 2 + this.walkCycle) * 1.8 : 0);
        const r = 15 + wobble;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soft translucent glowing nucleus
      ctx.fillStyle = 'rgba(236, 253, 245, 0.32)';
      ctx.beginPath();
      ctx.ellipse(-2, 1, 7.5 + Math.sin(t * 5) * 1, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Tiny curious proto-eyespots
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-4.5, -4, 2.1, 0, Math.PI * 2);
      ctx.arc(4.5, -4, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-5, -4.6, 0.8, 0, Math.PI * 2);
      ctx.arc(4, -4.6, 0.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (form === 'stag-crab') {
      // === 攻路線演化：巨顎赤鉗獸 (Crimson Stag-Behemoth) ===
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      const legStretch = 1 + Math.min(0.35, this.stats.statPoints.moveSpeed * 0.012);
      for (const side of [-1, 1]) {
        for (let i = -1; i <= 1; i++) {
          const swing = Math.sin(this.walkCycle + i * 1.3 + side) * 4;
          ctx.beginPath();
          ctx.moveTo(side * 12, i * 6);
          ctx.lineTo(side * (23 * legStretch), i * 8 + swing);
          ctx.stroke();
        }
      }
      // Curved Stag Mandibles / Pincers
      const clawScale = atkTier >= 2 ? 1.48 : atkTier >= 1 ? 1.26 : 1.08;
      const clawLenY = isMantis ? 1.5 : 1;
      ctx.fillStyle = atkTier >= 2 ? '#b91c1c' : atkTier >= 1 || isHeavyBeetle ? '#dc2626' : '#ea580c';
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 14, -13);
        ctx.scale(clawScale, clawScale * clawLenY);
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0.35, Math.PI * 1.85);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        if (atkTier >= 2) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();
      }
      // Angular Crimson Exoskeleton
      ctx.fillStyle = shellColor;
      ctx.strokeStyle = defTier >= 1 ? '#fde68a' : '#fecaca';
      ctx.lineWidth = defTier >= 1 ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(17, -6);
      ctx.lineTo(14, 12);
      ctx.lineTo(0, 16);
      ctx.lineTo(-14, 12);
      ctx.lineTo(-17, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fierce eyes
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-6, -9, 3, 0, Math.PI * 2);
      ctx.arc(6, -9, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (form === 'armored-beetle') {
      // === 防路線演化：重裝甲蟲 (Bastion Rhino-Beetle) ===
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (let i = -1; i <= 1; i++) {
          const swing = Math.sin(this.walkCycle + i * 1.1 + side) * 3;
          ctx.beginPath();
          ctx.moveTo(side * 14, i * 6);
          ctx.lineTo(side * 22, i * 8 + swing);
          ctx.stroke();
        }
      }
      // Forward Rhino Horn
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-5, -14);
      ctx.lineTo(0, -28);
      ctx.lineTo(5, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wide Domed Hexagonal Carapace
      ctx.fillStyle = shellColor;
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 1, 20, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Overlapping dorsal armor seam
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(0, 16);
      ctx.moveTo(-16, -2);
      ctx.quadraticCurveTo(0, 4, 16, -2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-7, -10, 3, 0, Math.PI * 2);
      ctx.arc(7, -10, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-7, -10.5, 1.5, 0, Math.PI * 2);
      ctx.arc(7, -10.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (form === 'swift-mantis') {
      // === 敏路線演化：疾風螳螂蜂 (Swift Mantis-Wasp) ===
      // Agile swept legs
      ctx.strokeStyle = '#115e59';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const swing = Math.sin(this.walkCycle * 1.4 + i * 1.6 + side) * 5;
          ctx.beginPath();
          ctx.moveTo(side * 9, i * 6);
          ctx.lineTo(side * 22, 6 + i * 7 + swing);
          ctx.stroke();
        }
      }
      // Razor Fore-Scythes
      ctx.strokeStyle = isMantis ? '#fb7185' : '#5eead4';
      ctx.lineWidth = 3.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 9, -8);
        ctx.lineTo(side * 19, -15);
        ctx.lineTo(side * 12, -24);
        ctx.stroke();
      }
      // Sleek tapered wasp/mantis body
      ctx.fillStyle = shellColor;
      ctx.strokeStyle = '#ccfbf1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.quadraticCurveTo(13, -6, 9, 6);
      ctx.lineTo(0, 21); // Stinger tail
      ctx.lineTo(-9, 6);
      ctx.quadraticCurveTo(-13, -6, 0, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Antennae
      ctx.strokeStyle = '#99f6e4';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, -15);
      ctx.quadraticCurveTo(-10, -24, -14, -22);
      ctx.moveTo(4, -15);
      ctx.quadraticCurveTo(10, -24, 14, -22);
      ctx.stroke();
      // Compound eyes
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(-6, -11, 3.2, 4.2, -0.3, 0, Math.PI * 2);
      ctx.ellipse(6, -11, 3.2, 4.2, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // === 森路線演化：苔蘚森靈 (Mossy Forest Dryad-Sprite) ===
      // Orbiting forest pollen motes
      for (let i = 0; i < 3; i++) {
        const a = t * 2.6 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#bef264';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 22, Math.sin(a) * 18, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Branching Antler-Twigs
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 6, -13);
        ctx.lineTo(side * 14, -24);
        ctx.moveTo(side * 10, -18);
        ctx.lineTo(side * 17, -18);
        ctx.stroke();
      }
      // Leaf-shaped graceful body
      ctx.fillStyle = shellColor;
      ctx.strokeStyle = '#dcfce7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.bezierCurveTo(17, -10, 15, 10, 0, 18);
      ctx.bezierCurveTo(-15, 10, -17, -10, 0, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing forest core rune
      ctx.fillStyle = 'rgba(190, 242, 100, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 2, 5.5 + Math.sin(t * 4) * 1, 0, Math.PI * 2);
      ctx.fill();
      // Gentle glowing eyes
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(-5.5, -7, 2.8, 0, Math.PI * 2);
      ctx.arc(5.5, -7, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cross-path Organ 3: Awakened Crimson Claws (Attack >= 15pt on non-stag-crab forms)
    if (form !== 'stag-crab' && atkTier >= 1) {
      ctx.fillStyle = atkTier >= 2 ? '#b91c1c' : '#dc2626';
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 15, -12);
        ctx.scale(atkTier >= 2 ? 1.25 : 1.0, atkTier >= 2 ? 1.25 : 1.0);
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0.35, Math.PI * 1.85);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Cross-path Organ 4: Mossy Leaf Crown (Regen >= 15pt on non-forest-spirit forms)
    if (form !== 'forest-spirit' && getStatTier(this.stats, 'regen') >= 1) {
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.ellipse(-5, 2, 6, 3.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(5, 2, 6, 3.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    ctx.save();
    ctx.translate(e.x, e.y);

    const fill =
      e.hitFlash > 0.2
        ? '#ffffff'
        : e.kind === 'boss'
          ? e.bossTier === 2
            ? '#581c87'
            : e.bossTier === 3
              ? '#3f2e12'
              : '#7c2d12'
          : e.kind === 'elite-venom'
            ? '#065f46'
            : e.kind === 'beetle-brute'
              ? '#6b21a8'
              : e.kind === 'hornet'
                ? '#ca8a04'
                : '#4d7c0f';

    ctx.fillStyle = fill;
    ctx.strokeStyle =
      e.markedTimer > 0
        ? '#a3e635'
        : e.vulnerableTimer > 0
          ? '#ef4444'
          : e.kind === 'boss'
            ? '#fbbf24'
            : '#142016';
    ctx.lineWidth = e.markedTimer > 0 || e.vulnerableTimer > 0 || e.kind === 'boss' ? 3 : 2;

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
