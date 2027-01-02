import { GameLoop, ParticleSystem, SynthAudio, VirtualJoystick } from '../../engine';
import type { HapticFeedback } from '../../engine';
import { getDifficultyConfig } from './difficulty';
import {
  BIOME_TEMPER_SECONDS,
  BOSS_ENDURE_SECONDS,
  BOSS_PEACE_SECONDS,
  BUSH_FORAGE_DWELL_SECONDS,
  CAVE_DWELL_SECONDS,
  ELITE_PEACE_SECONDS,
  GREAT_TREE_XP_COOLDOWN,
  PATH_COLORS,
  STOMACH_ACHE_DURATION,
  TERRAIN_DEBUFF_DURATION,
  TERRAIN_DEBUFF_RATIO,
  addStatPoints,
  applyEvolutionCard,
  applyNaturalStormAcclimation,
  canPeacefullyCalmBoss,
  canSnatchBiomeCrystal,
  canTemperBiomeGene,
  canTriggerTreeFlight,
  computeActiveSkillCooldown,
  computeAgilityDodgeChance,
  computeAgilityGrazeXp,
  computeAgilityMoveXp,
  computeBearTrapSnareDuration,
  computeBossMaxHp,
  computeBushHideDuration,
  computeCaveDwellReward,
  computeClimateMasteryBonus,
  computeDeaggroDuration,
  computeDefenseTakenXp,
  computeEnemyClimateEffects,
  computeEnemyDetectRadius,
  computeEnemyTrackingSpeedFactor,
  computeFoodPoisonChance,
  computeForestAllyGatherRadius,
  computeForestBushEvadeXp,
  computeForestFruitBonus,
  computeFruitEatDuration,
  computeGreatTreeFlightXp,
  computeHazardMitigation,
  computeHerbivoreFleeRadius,
  computeHerbivorePredatorHeal,
  computeHuntEatDuration,
  computeHunterBulletStats,
  computeHunterOmenLead,
  computeKillCharmChance,
  computeLevelCap,
  computeLightningDamage,
  computeLightningIntervalRange,
  computeLightningWarningDuration,
  computeMantisMeleeBonus,
  computeNightFactor,
  computeOffenseDamageXp,
  computeOffenseKillBonus,
  computeOrganSkillPower,
  computeOverdriveDamageMult,
  computeOwlCaptureChance,
  computePermanentAllyCap,
  computePincerSlamCone,
  computePrimaryPathShare,
  computeTargetCameraZoom,
  computeTerrainHazardChance,
  computeThornsDamage,
  computeVisionClarity,
  computeVitalityBonus,
  computeWeatherForecastLead,
  computeWeatherPenaltyFactor,
  computeWildlifeHostility,
  createBaseCrabStats,
  getCreatureForm,
  getDominantBehaviorAffinity,
  getDominantPath,
  getDominantStatInPath,
  getRequiredForestPointsForFood,
  getSecondaryPath,
  getStatTier,
  hasApexWings,
  hasInsectWings,
  hasSynergy,
  isHerbivoreKind,
  isPacifistStance,
  pickBushForageFruit,
  pickGeneLeapStat,
  pickTerrainDebuffStat,
  recordBehaviorAffinity,
  resolveBossVictoryStyle,
  resolveSecondarySkillSlot,
  rollEvolutionChoices,
  shouldSkipAutoTarget,
  shouldSuppressAutoAttack,
  smoothDamp,
  xpForNextLevel,
} from './evolution';
import { ForestRenderer } from './renderer/ForestRenderer';
import type {
  Afterimage,
  AmbushEncounter,
  BearTrap,
  BiomeKind,
  BossTelegraph,
  BossTier,
  CoreStatId,
  CrabDebugOptions,
  CrabPhase,
  CrabRunSummary,
  CrabStats,
  DifficultyId,
  Enemy,
  EnemyKind,
  EvoCard,
  EvoPath,
  FloatingNum,
  ForestAlly,
  ForestHunter,
  LightningStrike,
  MapBiomeZone,
  MapBush,
  MapCave,
  MapFruit,
  MapGreatTree,
  MapHazard,
  MapOwl,
  MeatCarcass,
  MossDecoy,
  PathChest,
  Projectile,
  RunEcoTelemetry,
  SlashEffect,
  SynergyId,
  TerrainDebuff,
  TerrainDebuffSource,
  UpgradeEvolutionSnapshot,
  VictoryStyle,
  WeatherKind,
  XpGem,
} from './types';
import { HYBRID_SPECIES_CATALOG, SPECIES_CATALOG, getSpeciesStage } from './species';
import { generateForestWorld, getBiomeAt } from './world';

import { buildSandboxPresetStats, type SandboxPresetId } from './systems/sandboxPresets';
import { executePureMasteryUltimate } from './systems/pureMasterySkill';

export type { SandboxPresetId };

export interface CrabGameCallbacks {
  onPhaseChange: (phase: CrabPhase, summary: CrabRunSummary, choices?: EvoCard[]) => void;
  onHudUpdate: (summary: CrabRunSummary, fps: number) => void;
  onRunFinished: (summary: CrabRunSummary) => void;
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
  private haptics?: HapticFeedback;
  private callbacks: CrabGameCallbacks;
  private renderer = new ForestRenderer();

  private width = 390;
  private height = 780;
  private dpr = 1;

  private phase: CrabPhase = 'menu';
  private difficulty: DifficultyId = 'normal';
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
  private nightTimeOffset = 0;
  private kills = 0;
  private level = 1;
  private xp = 0;
  private speciesLeapGenes = 0;
  private levelCapNotified = false;
  private lastUpgrade: UpgradeEvolutionSnapshot | null = null;
  private behaviorXpBreakdown: Record<EvoPath, number> = {
    offense: 0,
    defense: 0,
    agility: 0,
    forest: 0,
  };
  private offenseDmgBank = 0;
  private huntCombo = 0;
  private huntComboTimer = 0;
  private temperCharge = 0;
  private temperRegenTimer = 0;
  private temperRegenRate = 0;
  private hazardTemperTimer = 0;
  private agilityMoveBank = 0;
  private moveAnchorX = 0;
  private moveAnchorY = 0;
  private kineticCharge = 0;
  private kineticSurgeTimer = 0;
  private grazeCooldown = 0;
  private allyFrenzyTimer = 0;
  private eliteSpawned = false;
  private bossesSpawnedCount = 0;
  private bossDefeated = false;
  private victoryStyle: VictoryStyle | null = null;
  private herbivoreComfortCooldown = 0;
  private biomeTemperTimer = 0;
  private vitalityTimer = 16;
  private shelterIdleTimer = 0;
  private ecoStats: RunEcoTelemetry = {
    tamedCount: 0,
    forageCount: 0,
    dodgeCount: 0,
    flightSeconds: 0,
    damageAbsorbed: 0,
    stormsSurvived: 0,
    caveDwells: 0,
    bushEvades: 0,
  };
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
  private huntBuffTimer = 0;
  private flightTimer = 0;
  private ambushStacks = 0;
  private skillCooldown = 0;
  private secondarySkillCooldown = 0;
  private mirageFrenzyTimer = 0;
  private crimsonMawTimer = 0;
  private crimsonMawLifestealBonus = 0;
  private clawWaveRemaining = 0;
  private clawWaveTimer = 0;
  private clawWaveAngle = 0;
  private clawWaveDamage = 0;
  private clawWaveApex = false;

  // Organ / Synergy trackers
  private venomStormDist = 0;
  private afterimageTimer = 0;
  private attackComboCounter = 0;
  private barrierShield = 0;
  private barrierCooldown = 3;
  private flightBladeTimer = 0;
  private regenPulseTimer = 6;
  private guardianSaveCooldown = 0;

  // Forest World, Biomes, Climate, Hunter Hazards & Flight Camera
  private bushes: MapBush[] = [];
  private greatTrees: MapGreatTree[] = [];
  private caves: MapCave[] = [];
  private fruits: MapFruit[] = [];
  private hazards: MapHazard[] = [];
  private bearTraps: BearTrap[] = [];
  private biomes: MapBiomeZone[] = [];
  private currentBiome: BiomeKind = 'forest';
  private owl: MapOwl = { active: false, x: 0, y: 0, life: 0, bob: 0, fleeCooldown: 0 };
  private owlSpawnTimer = 40;
  private hunter: ForestHunter = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    state: 'patrol',
    life: 0,
    stateTimer: 0,
    aimAngle: 0,
    aimDuration: 1.6,
    aimLocked: false,
    trapCooldown: 4.5,
    walkCycle: 0,
  };
  private hunterNextTimer = 34;
  private hunterOmenAnnounced = false;
  private hunterTargetEnemyId: number | null = null;
  private trapSnareTimer = 0;
  private wildTrapRespawnTimer = 20;
  private weather: WeatherKind = 'normal';
  private upcomingWeather: WeatherKind = 'cold';
  private weatherTimer = 0;
  private nextWeatherTimer = 28;
  private weatherForecastAnnounced = false;
  private climateCheckTimer = 1.4;
  private heatStunTimer = 0;
  private heatStunCooldown = 0;
  private chillSlowTimer = 0;
  private stomachAcheTimer = 0;
  private hazardDamageCooldown = 0;
  private hazardSlowFactor = 1;
  private bushDwellTimer = 0;
  private bushHideXpTimer = 0;
  private bushForageTimer = 0;
  private activeBushId: number | null = null;
  private bushAmbushGranted = false;
  private inBush = false;
  private inCave = false;
  private caveDwellTimer = 0;
  private activeCaveId: number | null = null;
  private activeDebuffs: TerrainDebuff[] = [];
  private bloomRegenTimer = 0;
  private nextLightningTimer = 26;
  private flightCooldown = 0;
  private cameraZoom = 1;
  private cameraZoomVel = 0;
  private visionClearRadius = 178;
  private visionClearRadiusVel = 0;
  private visionFogAlpha = 0.56;
  private visionFogAlphaVel = 0;
  private displayNightFactor = 0;
  private displayNightFactorVel = 0;
  private flightBlend = 0;
  private flightBlendVel = 0;

  private enemies: Enemy[] = [];
  private allies: ForestAlly[] = [];
  private carcasses: MeatCarcass[] = [];
  private mossDecoys: MossDecoy[] = [];
  private lightningStrikes: LightningStrike[] = [];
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

  constructor(
    canvas: HTMLCanvasElement,
    audio: SynthAudio,
    callbacks: CrabGameCallbacks,
    initialDifficulty: DifficultyId = 'normal',
    haptics?: HapticFeedback,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas');
    this.ctx = ctx;
    this.audio = audio;
    this.haptics = haptics;
    this.callbacks = callbacks;
    this.difficulty = initialDifficulty;
    this.particles = new ParticleSystem(260, 12);

    const previewWorld = generateForestWorld();
    this.bushes = previewWorld.bushes;
    this.greatTrees = previewWorld.greatTrees;
    this.caves = previewWorld.caves;
    this.fruits = previewWorld.fruits;
    this.hazards = previewWorld.hazards;
    this.biomes = previewWorld.biomes;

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

  setDifficulty(id: DifficultyId): void {
    this.difficulty = id;
  }

  getDifficulty(): DifficultyId {
    return this.difficulty;
  }

  startRun(): void {
    this.audio.unlock();
    this.audio.playClick();
    this.stats = createBaseCrabStats();
    this.playerX = 0;
    this.playerY = 0;
    this.facingAngle = -Math.PI / 2;
    this.survivalTime = 0;
    this.nightTimeOffset = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.speciesLeapGenes = 0;
    this.levelCapNotified = false;
    this.lastUpgrade = null;
    this.behaviorXpBreakdown = { offense: 0, defense: 0, agility: 0, forest: 0 };
    this.offenseDmgBank = 0;
    this.huntCombo = 0;
    this.huntComboTimer = 0;
    this.temperCharge = 0;
    this.temperRegenTimer = 0;
    this.temperRegenRate = 0;
    this.hazardTemperTimer = 0;
    this.agilityMoveBank = 0;
    this.moveAnchorX = 0;
    this.moveAnchorY = 0;
    this.kineticCharge = 0;
    this.kineticSurgeTimer = 0;
    this.grazeCooldown = 0;
    this.allyFrenzyTimer = 0;
    this.eliteSpawned = false;
    this.bossesSpawnedCount = 0;
    this.bossDefeated = false;
    this.victoryStyle = null;
    this.herbivoreComfortCooldown = 0;
    this.biomeTemperTimer = 0;
    this.vitalityTimer = 16;
    this.shelterIdleTimer = 0;
    this.ecoStats = {
      tamedCount: 0,
      forageCount: 0,
      dodgeCount: 0,
      flightSeconds: 0,
      damageAbsorbed: 0,
      stormsSurvived: 0,
      caveDwells: 0,
      bushEvades: 0,
    };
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
    this.huntBuffTimer = 0;
    this.flightTimer = 0;
    this.ambushStacks = 0;
    this.skillCooldown = 0;
    this.secondarySkillCooldown = 0;
    this.mirageFrenzyTimer = 0;
    this.crimsonMawTimer = 0;
    this.crimsonMawLifestealBonus = 0;
    this.clawWaveRemaining = 0;
    this.clawWaveTimer = 0;
    this.clawWaveAngle = 0;
    this.clawWaveDamage = 0;
    this.clawWaveApex = false;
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
    this.caves = world.caves;
    this.fruits = world.fruits;
    this.carcasses = [];
    this.hazards = world.hazards;
    this.bearTraps = [];
    // Seed 4 wilderness bear traps in mid-forest rings so traps are an immediate survival hazard
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.45 + (Math.random() - 0.5) * 0.35;
      const r = 290 + Math.random() * 230;
      const tx = Math.cos(a) * r;
      const ty = Math.sin(a) * r;
      if (getBiomeAt(tx, ty, world.biomes) === 'forest') {
        this.bearTraps.push({
          id: this.nextId++,
          x: tx,
          y: ty,
          radius: 17,
          life: 75,
          armed: true,
        });
      }
    }
    this.biomes = world.biomes;
    this.currentBiome = 'forest';
    this.owl = { active: false, x: 0, y: 0, life: 0, bob: 0, fleeCooldown: 0 };
    this.owlSpawnTimer = 40;
    this.hunter = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      state: 'patrol',
      life: 0,
      stateTimer: 0,
      aimAngle: 0,
      aimDuration: 1.35,
      aimLocked: false,
      trapCooldown: 3.5,
      walkCycle: 0,
    };
    this.hunterNextTimer = 34;
    this.hunterOmenAnnounced = false;
    this.hunterTargetEnemyId = null;
    this.trapSnareTimer = 0;
    this.wildTrapRespawnTimer = 20;
    this.weather = 'normal';
    this.upcomingWeather = Math.random() < 0.5 ? 'cold' : 'heat';
    this.weatherTimer = 0;
    this.nextWeatherTimer = 28;
    this.weatherForecastAnnounced = false;
    this.climateCheckTimer = 1.4;
    this.heatStunTimer = 0;
    this.heatStunCooldown = 0;
    this.chillSlowTimer = 0;
    this.stomachAcheTimer = 0;
    this.hazardDamageCooldown = 0;
    this.hazardSlowFactor = 1;
    this.bushDwellTimer = 0;
    this.bushHideXpTimer = 0;
    this.bushForageTimer = 0;
    this.activeBushId = null;
    this.bushAmbushGranted = false;
    this.inBush = false;
    this.inCave = false;
    this.caveDwellTimer = 0;
    this.activeCaveId = null;
    this.activeDebuffs = [];
    this.bloomRegenTimer = 0;
    this.nextLightningTimer = 26;
    this.flightCooldown = 0;
    const initNight = computeNightFactor(0);
    const initClarity = computeVisionClarity(this.stats.vision, false, initNight);
    this.displayNightFactor = initNight;
    this.displayNightFactorVel = 0;
    this.cameraZoom = computeTargetCameraZoom(this.stats.vision, false, initNight);
    this.cameraZoomVel = 0;
    this.visionClearRadius = initClarity.clearRadius;
    this.visionClearRadiusVel = 0;
    this.visionFogAlpha = initClarity.fogAlpha;
    this.visionFogAlphaVel = 0;
    this.flightBlend = 0;
    this.flightBlendVel = 0;

    this.enemies = [];
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + Math.random() * 0.6;
      const dist = 215 + Math.random() * 95;
      const kind: EnemyKind = i % 2 === 0 ? 'forest-rabbit' : 'moss-tortoise';
      this.enemies.push(this.createWildCreature(kind, Math.cos(a) * dist, Math.sin(a) * dist));
    }
    this.allies = [];
    this.mossDecoys = [];
    this.lightningStrikes = [];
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
    const prevPureMastery = this.stats.pureMasteryPath;
    const prevFusion = this.stats.fusionSkill;
    const prevForm = getCreatureForm(this.stats);
    const prevApex = this.stats.isApexSkill;
    const prevPrimarySkill = getDominantStatInPath(this.stats, getDominantPath(this.stats));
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

    // Environmental adaptation cards also grant gentle evolution momentum XP so picking survival cards feels rewarding
    if (cardId.startsWith('eco-')) {
      const momentumXp = Math.max(4, Math.round(xpForNextLevel(this.level) * 0.15));
      this.xp += momentumXp;
      this.spawnFloat(this.playerX, this.playerY - 46, `✨ 環境適應回饋 +${momentumXp} XP`, '#7dd3fc');
    }

    // Check 15 / 30 threshold crossings for celebratory popup & playtest diff
    const unlockedTier1: CoreStatId[] = [];
    const unlockedTier2: CoreStatId[] = [];
    for (const key of Object.keys(this.stats.statPoints) as CoreStatId[]) {
      const before = prevPoints[key];
      const after = this.stats.statPoints[key];
      if (before < 30 && after >= 30) {
        unlockedTier2.push(key);
        this.spawnFloat(this.playerX, this.playerY - 42, '極限蛻變 30！', '#fde047');
        this.audio.playVictory();
      } else if (before < 15 && after >= 15) {
        unlockedTier1.push(key);
        this.spawnFloat(this.playerX, this.playerY - 36, '器官覺醒 15！', '#86efac');
        this.audio.playLevelUp();
      }
    }

    const nextForm = getCreatureForm(this.stats);
    const nextPrimaryPath = getDominantPath(this.stats);
    const nextPrimarySkill = getDominantStatInPath(this.stats, nextPrimaryPath);
    const nextSecondarySkill = resolveSecondarySkillSlot(this.stats)?.statId ?? null;
    const isPureMastery = this.stats.pureMasteryPath !== null;

    if (prevForm !== nextForm) {
      const stage = getSpeciesStage(nextForm, this.stats.pathPoints[nextPrimaryPath], isPureMastery);
      const sp = SPECIES_CATALOG[nextForm];
      this.particles.emitRing(this.playerX, this.playerY, sp.palette.primary, 74, 0.55);
      this.particles.emitBurst(this.playerX, this.playerY, sp.palette.accent, 26, 70, 220, 2.5, 5.5, 0.5);
      this.spawnFloat(
        this.playerX,
        this.playerY - 48,
        `✨ 進化！${sp.speciesZh}・${stage.nameZh}`,
        '#fde047',
      );
      this.audio.playLevelUp();
    }

    const unlockedPureMastery =
      this.stats.pureMasteryPath && this.stats.pureMasteryPath !== prevPureMastery
        ? this.stats.pureMasteryPath
        : null;
    const unlockedFusion =
      this.stats.fusionSkill && this.stats.fusionSkill !== prevFusion
        ? this.stats.fusionSkill
        : null;
    const unlockedApex = !prevApex && this.stats.isApexSkill;
    const unlockedSynergy =
      this.stats.activeSynergy && this.stats.activeSynergy !== prevSynergy
        ? this.stats.activeSynergy
        : null;

    if (unlockedPureMastery) {
      const stage = getSpeciesStage(nextForm, this.stats.pathPoints[nextPrimaryPath], true);
      this.particles.emitRing(this.playerX, this.playerY, PATH_COLORS[unlockedPureMastery], 92, 0.68);
      this.particles.emitBurst(this.playerX, this.playerY, '#fef08a', 32, 85, 250, 3, 6, 0.55);
      this.spawnFloat(
        this.playerX,
        this.playerY - 58,
        `✨ 純血專精進化！${stage.nameZh}`,
        '#fef08a',
      );
      this.audio.playVictory();
    } else if (unlockedFusion) {
      const hyb = HYBRID_SPECIES_CATALOG[unlockedFusion as keyof typeof HYBRID_SPECIES_CATALOG];
      this.particles.emitRing(this.playerX, this.playerY, '#f472b6', 88, 0.65);
      this.spawnFloat(
        this.playerX,
        this.playerY - 58,
        `✦ 融合進化！${hyb ? hyb.speciesZh : '融合技能解鎖'}`,
        '#f472b6',
      );
      this.audio.playVictory();
    } else if (unlockedApex) {
      const stage = getSpeciesStage(nextForm, this.stats.pathPoints[nextPrimaryPath], isPureMastery);
      this.particles.emitRing(this.playerX, this.playerY, '#fbbf24', 82, 0.6);
      this.spawnFloat(
        this.playerX,
        this.playerY - 52,
        `★ 終極蛻變！${stage.nameZh}`,
        '#fbbf24',
      );
    } else if (unlockedSynergy) {
      this.spawnFloat(this.playerX, this.playerY - 46, '共鳴啟動！', '#fde047');
      this.audio.playVictory();
    }

    this.lastUpgrade = {
      cardId,
      formChanged: prevForm !== nextForm,
      prevForm,
      nextForm,
      primarySkillChanged: prevPrimarySkill !== nextPrimarySkill,
      primarySkillStat: nextPrimarySkill,
      secondarySkillStat: nextSecondarySkill,
      unlockedTier1,
      unlockedTier2,
      unlockedSynergy,
      unlockedPureMastery,
      unlockedFusion,
      unlockedApex,
    };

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
    this.haptics?.pulse('skill');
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
        this.spawnFloat(this.playerX, this.playerY - 34, '✦ 鱗甲裂地衝！', '#fbbf24');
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
        this.spawnFloat(this.playerX, this.playerY - 34, '✦ 翼爪疾風斬！', '#fb7185');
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
        this.sweepForestXpGems(260, 400);
        this.spawnFloat(this.playerX, this.playerY - 34, `✦ 荊花苔甲陣 +${heal}`, '#a3e635');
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
        this.sweepForestXpGems(270, 420);
        this.spawnFloat(this.playerX, this.playerY - 34, '✦ 葉翼花粉潮！', '#2dd4bf');
        break;
      }
    }
  }

  /**
   * Secondary Active Skill:
   * - For 40pt Pure Specialization Mastery (Scheme A): casts the path's independent Pure Mastery Ultimate.
   * - For 40pt Dual-Path Hybrid Subspecies: casts the higher-point path's organ skill.
   * - For non-fusion Resonance builds: casts the secondary resonance path's organ skill.
   */
  triggerSecondarySkill(): void {
    if (this.phase !== 'playing' || this.secondarySkillCooldown > 0) {
      return;
    }
    const slot = resolveSecondarySkillSlot(this.stats);
    if (!slot) return;
    this.haptics?.pulse('skill');
    if (slot.kind === 'pure-mastery') {
      this.secondarySkillCooldown = computeActiveSkillCooldown(this.stats, 7.5);
      this.audio.playSkill();
      const power = computeOrganSkillPower(this.stats, slot.statId, true);
      executePureMasteryUltimate(
        {
          stats: this.stats,
          playerX: this.playerX,
          playerY: this.playerY,
          facingAngle: this.facingAngle,
          survivalTime: this.survivalTime,
          enemies: this.enemies,
          allies: this.allies,
          projectiles: this.projectiles,
          particles: this.particles,
          nextId: () => this.nextId++,
          damageEnemy: (enemy, amount, isCrit) => this.damageEnemy(enemy, amount, isCrit),
          sweepForestXpGems: (collectR, magnetR) => this.sweepForestXpGems(collectR, magnetR),
          spawnFloat: (x, y, text, color, big) => this.spawnFloat(x, y, text, color, big),
          setHuntBuff: (sec) => {
            this.huntBuffTimer = Math.max(this.huntBuffTimer, sec);
          },
          addBarrierShield: (amount, capRatio) => {
            this.barrierShield = Math.min(
              Math.round(this.stats.maxHp * capRatio),
              this.barrierShield + amount,
            );
          },
          setFlight: (sec) => {
            this.flightTimer = Math.max(this.flightTimer, sec);
          },
          setKineticSurge: (sec) => {
            this.kineticSurgeTimer = Math.max(this.kineticSurgeTimer, sec);
          },
        },
        slot.path,
        power,
      );
      return;
    }
    this.secondarySkillCooldown = computeActiveSkillCooldown(this.stats, 8.0);
    this.executeOrganSkill(slot.statId, slot.isApex);
  }

  private executeOrganSkill(statId: CoreStatId, isApex: boolean): void {
    const power = computeOrganSkillPower(this.stats, statId, isApex);
    const statPts = this.stats.statPoints[statId];
    this.audio.playSkill();

    if (hasSynergy(this.stats, 'mantis-raid') && statId !== 'crit' && statId !== 'lifesteal') {
      this.dashTimer = Math.max(this.dashTimer, 0.22);
      this.dashVx = Math.cos(this.facingAngle) * 520;
      this.dashVy = Math.sin(this.facingAngle) * 520;
    }

    switch (statId) {
      // === 攻線 (Offense) ===
      case 'attack': {
        // 巨鉗裂地 (Titan Pincer Slam): Fan/cone cleave that expands with player level!
        const cone = computePincerSlamCone(this.level, this.stats.attackRange, statPts, isApex);
        const nearest = this.findNearestEnemy(cone.radius + 90);
        const ang = nearest
          ? Math.atan2(nearest.y - this.playerY, nearest.x - this.playerX)
          : this.facingAngle;
        this.facingAngle = ang;
        const dmg = Math.round(
          this.stats.attack * 2.55 * power * computeMantisMeleeBonus(this.stats),
        );
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: ang,
          radius: cone.radius,
          life: 0.36,
          maxLife: 0.36,
          color: isApex ? '#fbbf24' : PATH_COLORS.offense,
          coneHalfAngle: cone.halfAngle,
        });
        for (let i = 0; i < (isApex ? 18 : 12); i++) {
          const pa = ang + (Math.random() - 0.5) * cone.halfAngle * 2;
          const dist = cone.radius * (0.35 + Math.random() * 0.65);
          this.particles.emitBurst(
            this.playerX + Math.cos(pa) * dist,
            this.playerY + Math.sin(pa) * dist,
            isApex ? '#fbbf24' : '#e05a47',
            2,
            40,
            130,
            2.5,
            5,
            0.35,
          );
        }
        this.shakeTimer = 0.24;
        for (const e of this.enemies) {
          const dx = e.x - this.playerX;
          const dy = e.y - this.playerY;
          const dist = Math.hypot(dx, dy);
          if (dist > cone.radius + e.radius) continue;
          let diff = Math.abs(Math.atan2(dy, dx) - ang);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff <= cone.halfAngle + 0.08 || dist <= 26 + e.radius) {
            this.damageEnemy(e, dmg, true);
            const pushAng = Math.atan2(dy, dx);
            const push = e.kind === 'boss' ? 20 : 78;
            e.x += Math.cos(pushAng) * push;
            e.y += Math.sin(pushAng) * push;
          }
        }
        this.spawnFloat(
          this.playerX,
          this.playerY - 34,
          `巨鉗裂地（扇形 Lv.${this.level}）`,
          isApex ? '#fde047' : '#fca5a5',
        );
        if (hasSynergy(this.stats, 'heavy-beetle')) {
          this.fortressTimer = Math.max(this.fortressTimer, 3.0);
          this.spawnFloat(this.playerX, this.playerY - 48, '反傷護盾 3s', '#fbbf24');
        }
        break;
      }
      case 'lifesteal': {
        // 血顎噬咬 (Crimson Maw): Dash toward nearest enemy to bite & boost lifesteal!
        const nearest = this.findNearestEnemy(380);
        const ang = nearest
          ? Math.atan2(nearest.y - this.playerY, nearest.x - this.playerX)
          : this.facingAngle;
        this.facingAngle = ang;
        const lungeDist = nearest
          ? Math.min(240, Math.max(24, Math.hypot(nearest.x - this.playerX, nearest.y - this.playerY) - nearest.radius - 10))
          : 120;
        const dashDur = 0.16;
        this.dashTimer = dashDur;
        this.dashVx = (Math.cos(ang) * lungeDist) / dashDur;
        this.dashVy = (Math.sin(ang) * lungeDist) / dashDur;
        this.hitInvuln = Math.max(this.hitInvuln, 0.32);

        // Emit crimson dash afterimage trail
        this.afterimages.push({
          x: this.playerX,
          y: this.playerY,
          life: 0.28,
          maxLife: 0.28,
          color: '#dc2626',
          flying: this.flightTimer > 0,
        });

        // Activate temporary Lifesteal Boost buff window BEFORE bite damage lands
        const buffDur = isApex ? 5.0 : 4.0;
        const bonusRate = Number(Math.min(0.45, (isApex ? 0.26 : 0.18) + statPts * 0.004).toFixed(2));
        this.crimsonMawTimer = Math.max(this.crimsonMawTimer, buffDur);
        this.crimsonMawLifestealBonus = Math.max(this.crimsonMawLifestealBonus, bonusRate);

        const biteX = this.playerX + Math.cos(ang) * lungeDist;
        const biteY = this.playerY + Math.sin(ang) * lungeDist;
        const biteRadius = (isApex ? 96 : 78) + Math.min(26, statPts * 0.6);
        const dmg = Math.round(this.stats.attack * 2.35 * power);

        this.slashes.push({
          x: biteX,
          y: biteY,
          angle: ang,
          radius: biteRadius,
          life: 0.28,
          maxLife: 0.28,
          color: '#dc2626',
        });
        this.particles.emitBurst(biteX, biteY, '#dc2626', 24, 70, 240, 3, 5.5, 0.42);
        this.shakeTimer = 0.18;

        for (const e of this.enemies) {
          if (Math.hypot(e.x - biteX, e.y - biteY) <= biteRadius + e.radius) {
            this.damageEnemy(e, dmg, true);
          }
        }
        this.spawnFloat(
          biteX,
          biteY - 30,
          `🩸 血顎突咬！吸血+${Math.round(bonusRate * 100)}% (${buffDur.toFixed(0)}s)`,
          '#f87171',
        );
        break;
      }
      case 'crit': {
        // 狂爪連斬 (Feral Claw Flurry): Stay stationary and fire linear crescent slash waves!
        this.dashTimer = 0;
        const nearest = this.findNearestEnemy(480);
        const ang = nearest
          ? Math.atan2(nearest.y - this.playerY, nearest.x - this.playerX)
          : this.facingAngle;
        this.facingAngle = ang;
        const waveCount = 3 + (statPts >= 15 ? 1 : 0) + (isApex ? 2 : 0);
        this.clawWaveRemaining = waveCount;
        this.clawWaveTimer = 0;
        this.clawWaveAngle = ang;
        this.clawWaveDamage = Math.round(this.stats.attack * 1.4 * power);
        this.clawWaveApex = isApex;
        this.shakeTimer = 0.16;
        // Fire first wave immediately while stationary
        this.spawnClawSlashWave();
        this.clawWaveRemaining = Math.max(0, this.clawWaveRemaining - 1);
        this.clawWaveTimer = 0.08;
        this.spawnFloat(
          this.playerX,
          this.playerY - 30,
          `狂爪連斬×${waveCount}！`,
          isApex ? '#fde047' : '#fb7185',
        );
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
        // 幽影幻分 (Phantom Decoys): stealth + 2~3 decoys + self-heal + close-range sleep hypnosis
        const dur = Math.min(7.0, (isApex ? 5.2 : 4.0) + statPts * 0.045);
        const decoyCount = isApex ? 3 : 2;
        this.stealthTimer = Math.max(this.stealthTimer, dur);
        for (let i = 0; i < decoyCount; i++) {
          const ang = this.facingAngle + (i * Math.PI * 2) / decoyCount + Math.PI * 0.5;
          const offset = decoyCount === 2 ? 36 : 42;
          this.mossDecoys.push({
            x: this.playerX + Math.cos(ang) * offset,
            y: this.playerY + Math.sin(ang) * offset,
            life: dur,
            maxLife: dur,
          });
        }
        const heal = Math.round(this.stats.maxHp * (isApex ? 0.12 : 0.08));
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
        const lullRadius = isApex ? 165 : 140;
        const mistRadius = Math.round(lullRadius * 1.45);
        const sleepDur = isApex ? 3.2 : 2.5;
        let sleptCount = 0;
        for (const e of this.enemies) {
          if (e.kind === 'boss') continue;
          const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
          if (dist <= lullRadius + e.radius) {
            e.sleepTimer = Math.max(e.sleepTimer ?? 0, sleepDur);
            e.aggroLostTimer = Math.max(e.aggroLostTimer, sleepDur + 2.5);
            sleptCount += 1;
            if (sleptCount <= 4) {
              this.spawnFloat(e.x, e.y - 16, '💤 催眠！', '#c4b5fd');
            }
          } else if (dist <= mistRadius + e.radius) {
            e.aggroLostTimer = Math.max(e.aggroLostTimer, sleepDur + 2.0);
          }
        }
        this.particles.emitRing(this.playerX, this.playerY, '#c4b5fd', lullRadius, 0.35);
        this.particles.emitBurst(this.playerX, this.playerY, '#5da649', 22, 50, 180, 3, 5.5, 0.5, 'leaf');
        this.sweepForestXpGems(Math.round(lullRadius * 1.5), 340);
        this.spawnFloat(
          this.playerX,
          this.playerY - 28,
          sleptCount > 0
            ? `🌿 幽影幻分×${decoyCount}・催眠×${sleptCount} (+${heal})`
            : `🌿 幽影幻分×${decoyCount} (+${heal})`,
          '#86efac',
        );
        break;
      }
      case 'friendship': {
        // 森靈呼喚 (Tame & Hypnotize): prioritize taming sleeping beasts into allies, and lull remaining foes to sleep
        const maxConvert = Math.min(6, 3 + Math.floor(statPts / 10) + (isApex ? 2 : 0));
        const castRadius = (isApex ? 280 : 225) + Math.min(85, statPts * 2);
        const sleepRadius = Math.round(castRadius * 1.25);
        const sleepDur = isApex ? 6.5 : 4.5;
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
        this.particles.emitRing(this.playerX, this.playerY, '#c4b5fd', sleepRadius, 0.45);
        this.particles.emitBurst(this.playerX, this.playerY, '#a3e635', 26, 70, 210, 3, 5.5, 0.5, 'leaf');

        const candidates = this.enemies
          .filter(
            (e) =>
              e.kind !== 'boss' &&
              e.kind !== 'elite-venom' &&
              e.kind !== 'ice-guardian' &&
              e.kind !== 'fire-guardian' &&
              Math.hypot(e.x - this.playerX, e.y - this.playerY) <= castRadius + e.radius,
          )
          .sort((a, b) => {
            const aSleep = (a.sleepTimer ?? 0) > 0 ? 0 : 1;
            const bSleep = (b.sleepTimer ?? 0) > 0 ? 0 : 1;
            if (aSleep !== bSleep) return aSleep - bSleep;
            return (
              Math.hypot(a.x - this.playerX, a.y - this.playerY) -
              Math.hypot(b.x - this.playerX, b.y - this.playerY)
            );
          })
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
          recordBehaviorAffinity(this.stats, 'forest', 8);
          this.particles.emitBurst(e.x, e.y, '#84cc16', 14, 40, 140, 2.5, 4.5, 0.4, 'leaf');
          this.spawnFloat(e.x, e.y - 14, '💚 馴服！', '#bef264');
          this.allies.push({
            id: this.nextId++,
            x: e.x,
            y: e.y,
            radius: Math.max(9, Math.min(16, e.radius)),
            damage: Math.round(this.stats.attack * 0.85 * power),
            orbitAngle: Math.atan2(e.y - this.playerY, e.x - this.playerX),
            attackCooldown: 0,
            life: 16,
            tint: '#84cc16',
            elite: isApex || e.radius >= 15,
          });
        }
        if (convertedIds.size > 0) {
          this.enemies = this.enemies.filter((e) => !convertedIds.has(e.id));
        }

        // Hypnotize all remaining nearby non-boss beasts into peaceful sleep
        let sleptCount = 0;
        for (const e of this.enemies) {
          if (
            e.kind !== 'boss' &&
            Math.hypot(e.x - this.playerX, e.y - this.playerY) <= sleepRadius + e.radius
          ) {
            e.sleepTimer = Math.max(e.sleepTimer ?? 0, sleepDur);
            e.aggroLostTimer = Math.max(e.aggroLostTimer, sleepDur + 1.5);
            sleptCount += 1;
            if (sleptCount <= 4) {
              this.spawnFloat(e.x, e.y - 16, '💤 催眠！', '#c4b5fd');
            }
          }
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
            damage: Math.round(this.stats.attack * 0.72 * power),
            orbitAngle: ang,
            attackCooldown: 0,
            life: 12,
            tint: '#a3e635',
            elite: isApex,
          });
        }

        this.sweepForestXpGems(sleepRadius, 460);
        this.spawnFloat(
          this.playerX,
          this.playerY - 28,
          convertedIds.size > 0
            ? sleptCount > 0
              ? `💚 馴服×${convertedIds.size}・催眠×${sleptCount}！`
              : `💚 森靈馴服×${convertedIds.size}！`
            : sleptCount > 0
              ? `💤 森靈催眠×${sleptCount}＋護衛×${fallbackCount}！`
              : `🌿 森靈呼喚×${fallbackCount}！`,
          '#a3e635',
        );
        break;
      }
      case 'regen': {
        // 古木綻放 (Elder Bloom): pure life recovery (overheal -> shield) + HoT + ally sustain + soothing sleep pulse
        const healAmt = Math.round(
          this.stats.maxHp * Math.min(0.6, 0.35 + statPts * 0.005 + (isApex ? 0.1 : 0)),
        );
        const missing = Math.max(0, this.stats.maxHp - this.stats.hp);
        const directHeal = Math.min(missing, healAmt);
        const overheal = Math.max(0, healAmt - directHeal);
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + directHeal);
        let shieldGain = 0;
        if (overheal > 0) {
          const shieldCap = Math.round(this.stats.maxHp * 0.3);
          const before = this.barrierShield;
          this.barrierShield = Math.min(shieldCap, this.barrierShield + overheal);
          shieldGain = Math.round(this.barrierShield - before);
        }
        const hotDur = isApex ? 7.0 : 5.0;
        this.bloomRegenTimer = Math.max(this.bloomRegenTimer, hotDur);
        // Extend temporary forest allies' remaining lifespan
        for (const a of this.allies) {
          if (a.life > 0) a.life += 4.0;
        }
        const radius = (isApex ? 235 : 185) + Math.min(40, statPts);
        const sleepDur = isApex ? 5.5 : 4.0;
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius,
          life: 0.42,
          maxLife: 0.42,
          color: '#4ade80',
          fullCircle: true,
        });
        this.particles.emitRing(this.playerX, this.playerY, '#c4b5fd', radius, 0.46);
        this.particles.emitBurst(this.playerX, this.playerY, '#4ade80', 28, 70, 220, 3, 5.5, 0.5, 'leaf');
        let sleptCount = 0;
        for (const e of this.enemies) {
          const dx = e.x - this.playerX;
          const dy = e.y - this.playerY;
          const dist = Math.hypot(dx, dy);
          if (dist <= radius + e.radius && e.kind !== 'boss') {
            const ang = Math.atan2(dy, dx);
            e.x += Math.cos(ang) * 42;
            e.y += Math.sin(ang) * 42;
            e.sleepTimer = Math.max(e.sleepTimer ?? 0, sleepDur);
            e.aggroLostTimer = Math.max(e.aggroLostTimer, sleepDur + 1.5);
            sleptCount += 1;
            if (sleptCount <= 4) {
              this.spawnFloat(e.x, e.y - 16, '💤 催眠安撫！', '#c4b5fd');
            }
          }
        }
        this.sweepForestXpGems(Math.round(radius * 1.35), 440);
        this.spawnFloat(
          this.playerX,
          this.playerY - 28,
          shieldGain > 0
            ? `🌿 古木綻放 +${Math.round(directHeal)} 護盾+${shieldGain}`
            : sleptCount > 0
              ? `🌿 古木綻放 +${Math.round(directHeal)}・催眠×${sleptCount}`
              : `🌿 古木綻放 +${Math.round(directHeal)}（持續回血 ${hotDur}s）`,
          '#4ade80',
        );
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
    const order: WeatherKind[] = ['normal', 'cold', 'heat', 'extreme-cold', 'extreme-heat'];
    const idx = order.indexOf(this.weather);
    const next = order[(idx + 1) % order.length];
    this.weather = next;
    this.weatherTimer = next === 'normal' ? 0 : 16;
    if (next === 'normal') {
      this.nextWeatherTimer = 36;
      this.weatherForecastAnnounced = false;
      this.spawnFloat(this.playerX, this.playerY - 40, '氣候恢復平穩', '#86efac');
    } else if (next === 'cold') {
      this.spawnFloat(this.playerX, this.playerY - 40, '❄️ 寒流來襲！', '#38bdf8');
    } else if (next === 'heat') {
      this.spawnFloat(this.playerX, this.playerY - 40, '☀️ 熱浪來襲！', '#fb923c');
    } else if (next === 'extreme-cold') {
      this.spawnFloat(this.playerX, this.playerY - 40, '🥶 極寒暴雪來襲！', '#7dd3fc');
    } else {
      this.spawnFloat(this.playerX, this.playerY - 40, '🔥 酷熱焚風來襲！', '#f97316');
    }
  }

  debugGrantSpeciesLeapGene(): void {
    if (this.phase !== 'playing') return;
    this.speciesLeapGenes += 1;
    this.levelCapNotified = false;
    const newCap = computeLevelCap(this.speciesLeapGenes, this.endlessMode);
    this.audio.playVictory();
    this.spawnFloat(
      this.playerX,
      this.playerY - 40,
      `🧪 實測：物種躍進基因 +1（上限 Lv.${newCap}）`,
      '#f472b6',
      true,
    );
    this.checkLevelUp();
  }

  debugTeleportBiome(target: BiomeKind): void {
    if (this.phase !== 'playing') return;
    if (target === 'forest') {
      this.playerX = 0;
      this.playerY = 0;
    } else {
      const zone = this.biomes.find((b) => b.kind === target);
      if (zone) {
        this.playerX = zone.x;
        this.playerY = zone.y + 180;
      }
    }
    this.currentBiome = getBiomeAt(this.playerX, this.playerY, this.biomes);
    this.spawnFloat(
      this.playerX,
      this.playerY - 40,
      target === 'icefield'
        ? '🧪 傳送至極寒冰原'
        : target === 'volcano'
          ? '🧪 傳送至熾熱火山'
          : '🧪 返回森林中心',
      '#a5f3fc',
    );
  }

  debugToggleDayNight(): void {
    if (this.phase !== 'playing') return;
    const curNight = computeNightFactor(this.survivalTime + this.nightTimeOffset);
    const targetCycleTime = curNight >= 0.5 ? 20 : 66;
    const curMod = ((this.survivalTime % 90) + 90) % 90;
    this.nightTimeOffset = (targetCycleTime - curMod + 90) % 90;
    this.spawnFloat(
      this.playerX,
      this.playerY - 40,
      curNight >= 0.5 ? '☀️ 實測切換：白天' : '🌙 實測切換：黑夜',
      curNight >= 0.5 ? '#fde047' : '#c7d2fe',
    );
  }

  debugSpawnHunterNow(): void {
    if (this.phase !== 'playing') return;
    if (this.currentBiome !== 'forest') {
      this.debugTeleportBiome('forest');
    }
    const ang = this.facingAngle;
    this.hunter = {
      active: true,
      x: this.playerX + Math.cos(ang) * 260,
      y: this.playerY + Math.sin(ang) * 260,
      vx: 0,
      vy: 0,
      state: 'patrol',
      life: 24,
      stateTimer: 1.6,
      aimAngle: ang + Math.PI,
      aimDuration: 1.6,
      aimLocked: false,
      trapCooldown: 5.5,
      walkCycle: 0,
    };
    this.hunterOmenAnnounced = false;
    // Place 2 visible nearby bear traps for immediate testing
    for (const side of [-1, 1]) {
      if (this.bearTraps.length >= 6) break;
      const trapAng = ang + side * 0.62;
      this.bearTraps.push({
        id: this.nextId++,
        x: this.playerX + Math.cos(trapAng) * 125,
        y: this.playerY + Math.sin(trapAng) * 125,
        radius: 17,
        life: 45,
        armed: true,
      });
    }
    this.spawnFloat(
      this.playerX,
      this.playerY - 42,
      '🧪 實測召喚：獵人巡邏＋捕獸夾（無法攻擊・零經驗）',
      '#fca5a5',
    );
    this.render();
  }

  debugSpawnLightningStorm(): void {
    if (this.phase !== 'playing') return;
    const dur = computeLightningWarningDuration(this.stats.perception);
    for (let i = 0; i < 3; i++) {
      const ang = this.facingAngle + (i * Math.PI * 2) / 3 + 0.35;
      const dist = i === 0 ? 75 : 115 + Math.random() * 55;
      this.lightningStrikes.push({
        id: this.nextId++,
        x: this.playerX + Math.cos(ang) * dist,
        y: this.playerY + Math.sin(ang) * dist,
        radius: 58,
        timer: dur + i * 0.2,
        duration: dur + i * 0.2,
        struck: false,
        flashLife: 0,
      });
    }
    this.spawnFloat(this.playerX, this.playerY - 42, '⚡ 實測觸發：天降雷暴預警！', '#7dd3fc');
    this.render();
  }

  /**
   * Sandbox helper: adjust any of the 12 core stats live (add +5 or jump to 15/30 tier)
   * and immediately redraw the evolved creature form on canvas.
   */
  debugAdjustStat(statId: CoreStatId, value: number, mode: 'add' | 'target' = 'add'): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    const prevForm = getCreatureForm(this.stats);
    const cur = this.stats.statPoints[statId];
    const delta = mode === 'target' ? Math.max(0, value - cur) : Math.max(0, value);
    if (delta > 0) {
      addStatPoints(this.stats, statId, delta);
      this.syncPermanentAllies();
    }
    const nextForm = getCreatureForm(this.stats);
    const nextPrimary = getDominantPath(this.stats);
    const stage = getSpeciesStage(
      nextForm,
      this.stats.pathPoints[nextPrimary],
      this.stats.pureMasteryPath !== null,
    );
    const sp = SPECIES_CATALOG[nextForm];
    this.audio.playClick();
    this.particles.emitRing(this.playerX, this.playerY, sp.palette.primary, 68, 0.45);
    this.spawnFloat(
      this.playerX,
      this.playerY - 42,
      prevForm !== nextForm
        ? `✨ 形態變更：${sp.speciesZh}・${stage.nameZh}`
        : `🧪 ${stage.nameZh}（${statId} ${this.stats.statPoints[statId]}）`,
      '#fde047',
    );
    this.render();
    this.callbacks.onHudUpdate(this.getSummary(), this.loop.getFps());
  }

  /**
   * Sandbox helper: apply any of the 4 stackable environmental organ adaptations immediately.
   */
  debugApplyEnvCard(
    cardId: 'eco-fur' | 'eco-sweat' | 'eco-vision' | 'eco-perception',
    times = 1,
  ): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    for (let i = 0; i < Math.max(1, times); i++) {
      applyEvolutionCard(this.stats, cardId);
    }
    this.audio.playClick();
    this.particles.emitRing(this.playerX, this.playerY, '#38bdf8', 58, 0.4);
    this.spawnFloat(
      this.playerX,
      this.playerY - 38,
      `🧪 環境適應強化（毛${this.stats.coldAdapt}/汗${this.stats.heatAdapt}/視${this.stats.vision}/感${this.stats.perception}）`,
      '#a5f3fc',
    );
    this.render();
    this.callbacks.onHudUpdate(this.getSummary(), this.loop.getFps());
  }

  /**
   * Sandbox helper: switch immediately into any single-path 10/15/30/40pt Pure Mastery stage
   * or 40pt Dual-Path Hybrid Fusion form (preserving environmental organs).
   */
  debugApplyPresetBuild(preset: SandboxPresetId): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    const next = buildSandboxPresetStats(preset, {
      coldAdapt: this.stats.coldAdapt,
      heatAdapt: this.stats.heatAdapt,
      vision: this.stats.vision,
      perception: this.stats.perception,
    });
    this.stats = next;
    this.allies = [];
    this.skillCooldown = 0;
    this.secondarySkillCooldown = 0;
    this.syncPermanentAllies();

    const form = getCreatureForm(this.stats);
    const primary = getDominantPath(this.stats);
    const sp = SPECIES_CATALOG[form];
    const stage = getSpeciesStage(
      form,
      this.stats.pathPoints[primary],
      this.stats.pureMasteryPath !== null,
    );
    const hyb = this.stats.fusionSkill
      ? HYBRID_SPECIES_CATALOG[this.stats.fusionSkill as keyof typeof HYBRID_SPECIES_CATALOG]
      : null;

    this.audio.playVictory();
    this.particles.emitRing(this.playerX, this.playerY, hyb ? hyb.palette.primary : sp.palette.primary, 82, 0.6);
    this.particles.emitBurst(this.playerX, this.playerY, '#fde047', 24, 70, 220, 2.5, 5.5, 0.5);
    this.spawnFloat(
      this.playerX,
      this.playerY - 46,
      hyb
        ? `✦ 實測變身（融合）：${hyb.speciesZh}`
        : this.stats.pureMasteryPath
          ? `✨ 實測變身（純血專精）：${stage.nameZh}`
          : `✨ 實測變身：${sp.speciesZh}・${stage.nameZh}`,
      '#fde047',
    );
    this.render();
    this.callbacks.onHudUpdate(this.getSummary(), this.loop.getFps());
  }

  /**
   * Sandbox helper: immediately resumes gameplay, spawns nearby targets if needed,
   * resets cooldowns, and fires either a specific organ skill or the current Primary/Fusion skill.
   */
  debugCastSkillNow(statId?: CoreStatId): void {
    if (this.phase === 'paused') {
      this.resume();
    }
    if (this.phase !== 'playing') return;

    const nearby = this.enemies.filter(
      (e) => Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 280,
    ).length;
    if (nearby < 3) {
      this.spawnEnemyWave();
    }

    this.skillCooldown = 0;
    this.secondarySkillCooldown = 0;
    if (statId) {
      const isApex = this.stats.statPoints[statId] >= 30 || this.stats.isApexSkill;
      this.executeOrganSkill(statId, isApex);
    } else {
      this.triggerActiveSkill();
    }
    this.callbacks.onHudUpdate(this.getSummary(), this.loop.getFps());
  }

  debugResetCooldowns(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.skillCooldown = 0;
    this.secondarySkillCooldown = 0;
    this.audio.playClick();
    this.spawnFloat(this.playerX, this.playerY - 34, '⚡ 技能冷卻已重置！', '#fde047');
    this.callbacks.onHudUpdate(this.getSummary(), this.loop.getFps());
  }

  debugSpawnTargetWave(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.spawnEnemyWave();
    this.audio.playClick();
    this.spawnFloat(this.playerX, this.playerY - 34, '👾 已召喚測試野怪波！', '#86efac');
    this.render();
  }

  private getEffectiveWeather(): WeatherKind {
    if (this.currentBiome === 'icefield') return 'extreme-cold';
    if (this.currentBiome === 'volcano') return 'extreme-heat';
    return this.weather;
  }

  private getForecastState(): { forecastWeather: WeatherKind | null; forecastCountdown: number } {
    if (this.currentBiome !== 'forest' || this.weather !== 'normal') {
      return { forecastWeather: null, forecastCountdown: 0 };
    }
    const lead = computeWeatherForecastLead(this.stats.perception);
    if (this.nextWeatherTimer <= lead && this.nextWeatherTimer > 0) {
      return { forecastWeather: this.upcomingWeather, forecastCountdown: this.nextWeatherTimer };
    }
    return { forecastWeather: null, forecastCountdown: 0 };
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

  getStatsSnapshot(): CrabStats {
    return {
      ...this.stats,
      statPoints: { ...this.stats.statPoints },
      pathPoints: { ...this.stats.pathPoints },
      behaviorAffinity: { ...this.stats.behaviorAffinity },
      cardStacks: { ...this.stats.cardStacks },
    };
  }

  getSummary(): CrabRunSummary {
    const boss = this.enemies.find((e) => e.kind === 'boss');
    const primary = getDominantPath(this.stats);
    const secondary = getSecondaryPath(this.stats);
    const effectiveWeather = this.getEffectiveWeather();
    const { forecastWeather, forecastCountdown } = this.getForecastState();
    const hunterLead = computeHunterOmenLead(this.stats.perception);
    const hunterOmenCountdown =
      !this.hunter.active &&
      !boss &&
      this.currentBiome === 'forest' &&
      this.survivalTime >= 15 &&
      this.hunterNextTimer > 0 &&
      this.hunterNextTimer <= hunterLead
        ? this.hunterNextTimer
        : 0;
    return {
      difficulty: this.difficulty,
      survivalTime: this.survivalTime,
      kills: this.kills,
      level: this.level,
      levelCap: computeLevelCap(this.speciesLeapGenes, this.endlessMode),
      speciesLeapGenes: this.speciesLeapGenes,
      dominantPath: primary,
      secondaryPath: secondary,
      activeSynergy: this.stats.activeSynergy,
      pureMasteryPath: this.stats.pureMasteryPath,
      primaryPathShare: computePrimaryPathShare(this.stats.primaryPath, this.stats.pathPoints),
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
      secondarySkillStat: resolveSecondarySkillSlot(this.stats)?.statId ?? null,
      secondarySkillPath: resolveSecondarySkillSlot(this.stats)?.path ?? null,
      secondarySkillKind: resolveSecondarySkillSlot(this.stats)?.kind ?? null,
      secondarySkillCooldown: this.secondarySkillCooldown,
      secondarySkillMaxCooldown: computeActiveSkillCooldown(
        this.stats,
        resolveSecondarySkillSlot(this.stats)?.kind === 'pure-mastery' ? 7.5 : 8.0,
      ),
      stealthTimer: this.stealthTimer,
      fortressTimer: this.fortressTimer,
      frenzyTimer: this.frenzyTimer,
      flightTimer: this.flightTimer,
      ambushStacks: this.ambushStacks,
      hasWings: hasInsectWings(this.stats),
      bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : null,
      activeBossTier: boss?.bossTier ?? null,
      weather: effectiveWeather,
      weatherTimer: this.currentBiome === 'forest' ? this.weatherTimer : 0,
      forecastWeather,
      forecastCountdown,
      biome: this.currentBiome,
      nightFactor: computeNightFactor(this.survivalTime + this.nightTimeOffset),
      heatStunTimer: this.heatStunTimer,
      chillSlowTimer: this.chillSlowTimer,
      stomachAcheTimer: this.stomachAcheTimer,
      coldAdapt: this.stats.coldAdapt,
      heatAdapt: this.stats.heatAdapt,
      vision: this.stats.vision,
      perception: this.stats.perception,
      pathPoints: { ...this.stats.pathPoints },
      statPoints: { ...this.stats.statPoints },
      dominantAffinity: getDominantBehaviorAffinity(this.stats),
      behaviorXpBreakdown: { ...this.behaviorXpBreakdown },
      kineticCharge: Math.round(this.kineticCharge),
      temperCharge: Math.round(this.temperCharge),
      huntCombo: this.huntCombo,
      hunterActive: this.hunter.active,
      hunterTimer: this.hunter.active ? this.hunter.life : 0,
      hunterOmenCountdown,
      hunterState: this.hunter.state,
      trapSnareTimer: this.trapSnareTimer,
      bearTrapCount: this.bearTraps.filter((t) => t.armed).length,
      lightningActiveCount: this.lightningStrikes.filter((s) => !s.struck).length,
      bloomRegenTimer: this.bloomRegenTimer,
      crimsonMawTimer: this.crimsonMawTimer,
      crimsonMawLifestealBonus: this.crimsonMawLifestealBonus,
      activeDebuffs: this.activeDebuffs.map((d) => ({ ...d })),
      inCave: this.inCave,
      bossEndureRemaining: boss
        ? Math.max(0, BOSS_ENDURE_SECONDS - (boss.aliveTimer ?? 0))
        : null,
      bossPeaceProgress: boss
        ? Math.min(1, (boss.peaceProgress ?? 0) / BOSS_PEACE_SECONDS)
        : null,
      bossPeaceEligible: boss
        ? canPeacefullyCalmBoss(this.stats, this.allies.length, boss.bossTier ?? 1)
        : false,
      victoryStyle: this.victoryStyle,
      biomeTemperProgress: Math.min(1, this.biomeTemperTimer / BIOME_TEMPER_SECONDS),
      climateMasteryActive: computeClimateMasteryBonus(
        this.stats.coldAdapt,
        this.stats.heatAdapt,
        effectiveWeather,
      ).active,
      vitalityActive: computeVitalityBonus(this.vitalityTimer, this.shelterIdleTimer).active,
      shelterFatigued: computeVitalityBonus(this.vitalityTimer, this.shelterIdleTimer).fatigued,
      ecoStats: { ...this.ecoStats },
      lastUpgrade: this.lastUpgrade,
    };
  }

  private getDebuffMult(stat: CoreStatId): number {
    let mult = 1;
    for (const d of this.activeDebuffs) {
      if (d.stat === stat && d.timer > 0) {
        mult *= 1 - d.ratio;
      }
    }
    return Math.max(0.45, mult);
  }

  private applyTerrainDebuff(
    source: TerrainDebuffSource,
    targetPath: 'offense' | 'defense' | 'agility',
  ): void {
    const stat = pickTerrainDebuffStat(targetPath);
    const existing = this.activeDebuffs.find((d) => d.stat === stat);
    if (existing) {
      existing.source = source;
      existing.timer = TERRAIN_DEBUFF_DURATION;
      existing.maxTimer = TERRAIN_DEBUFF_DURATION;
      existing.ratio = TERRAIN_DEBUFF_RATIO;
    } else {
      this.activeDebuffs.push({
        source,
        stat,
        ratio: TERRAIN_DEBUFF_RATIO,
        timer: TERRAIN_DEBUFF_DURATION,
        maxTimer: TERRAIN_DEBUFF_DURATION,
      });
    }

    const statNames: Partial<Record<CoreStatId, string>> = {
      attack: '攻擊力',
      lifesteal: '吸血',
      crit: '暴擊率',
      hp: '生命上限',
      defense: '防禦力',
      shieldRate: '護盾回復',
      attackSpeed: '攻擊速度',
      moveSpeed: '移動速度',
      attackRange: '攻擊射程',
    };
    const label = statNames[stat] ?? stat;
    const prefix =
      source === 'bee-sting'
        ? '🐝 蜂螫！'
        : source === 'falcon-dive'
          ? '🦅 獵鷹追擊！'
          : '🐾 洞穴獸襲！';
    const color =
      source === 'bee-sting' ? '#facc15' : source === 'falcon-dive' ? '#fb923c' : '#f87171';
    this.audio.playHit();
    this.shakeTimer = Math.max(this.shakeTimer, 0.2);
    this.particles.emitBurst(this.playerX, this.playerY, color, 16, 60, 190, 2.5, 4.8, 0.4);
    this.spawnFloat(
      this.playerX,
      this.playerY - 38,
      `${prefix}${label} -22% (${TERRAIN_DEBUFF_DURATION}s)`,
      color,
    );

    // If HP debuff lowered effective maxHp, clamp current HP proportionally without killing
    if (stat === 'hp') {
      const effCap = Math.max(20, Math.round(this.stats.maxHp * this.getDebuffMult('hp')));
      if (this.stats.hp > effCap) {
        this.stats.hp = effCap;
      }
    }
  }

  private createWildCreature(kind: EnemyKind, x: number, y: number): Enemy {
    const diff = getDifficultyConfig(this.difficulty);
    const hostility = computeWildlifeHostility(this.stats.friendship);
    const endlessScale = this.endlessMode
      ? 1 + Math.max(0, this.survivalTime - FINAL_BOSS_TIME_SECONDS) / 120
      : 1;
    const progress = Math.min(2.2, this.survivalTime / 180);
    const hpScale = (1 + progress * 1.45) * endlessScale * diff.enemyHpMult;
    const herbivore = isHerbivoreKind(kind);

    const baseHp =
      kind === 'beetle-brute'
        ? 88
        : kind === 'moss-tortoise'
          ? 52
          : kind === 'hornet'
            ? 32
            : kind === 'forest-rabbit'
              ? 24
              : 28;
    const speed =
      kind === 'forest-rabbit'
        ? 112
        : kind === 'hornet'
          ? 126
          : kind === 'moss-tortoise'
            ? 56
            : kind === 'beetle-brute'
              ? 68
              : 84;
    const radius =
      kind === 'beetle-brute'
        ? 21
        : kind === 'moss-tortoise'
          ? 16
          : kind === 'hornet'
            ? 12
            : kind === 'forest-rabbit'
              ? 13
              : 14;
    const damage = herbivore ? 0 : kind === 'beetle-brute' ? 18 : 11;
    const xpValue =
      kind === 'beetle-brute'
        ? 13
        : kind === 'moss-tortoise'
          ? 11
          : kind === 'forest-rabbit'
            ? 9
            : 6;

    const hp = Math.max(10, Math.round(baseHp * hpScale));
    return {
      id: this.nextId++,
      kind,
      diet: herbivore ? 'herbivore' : 'carnivore',
      fleeing: false,
      x,
      y,
      vx: 0,
      vy: 0,
      radius,
      hp,
      maxHp: hp,
      speed: speed * (1 + Math.min(0.45, progress * 0.2)) * diff.enemySpeedMult,
      damage: herbivore
        ? 0
        : Math.max(
            4,
            Math.round(damage * (1 + progress * 0.35) * endlessScale * diff.enemyDamageMult),
          ),
      xpValue,
      hitFlash: 0,
      wobble: Math.random() * Math.PI * 2,
      markedTimer: 0,
      vulnerableTimer: 0,
      aggroLostTimer: 0,
      shootTimer: 2.2 + Math.random() * 1.4,
      pacified: !herbivore && Math.random() > hostility.aggroChance,
    };
  }

  private spawnClawSlashWave(): void {
    const ang = this.clawWaveAngle;
    const isApex = this.clawWaveApex;
    const spd = isApex ? 640 : 560;
    this.projectiles.push({
      id: this.nextId++,
      x: this.playerX + Math.cos(ang) * 18,
      y: this.playerY + Math.sin(ang) * 18,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: isApex ? 17 : 14,
      damage: this.clawWaveDamage,
      life: 0.85,
      pierce: isApex ? 6 : 4,
      color: isApex ? '#fde047' : '#fb7185',
      isSlashWave: true,
      critHit: true,
      hitEnemyIds: [],
    });
    this.slashes.push({
      x: this.playerX + Math.cos(ang) * 16,
      y: this.playerY + Math.sin(ang) * 16,
      angle: ang,
      radius: 34,
      life: 0.16,
      maxLife: 0.16,
      color: isApex ? '#fde047' : '#fb7185',
    });
    this.particles.emitBurst(
      this.playerX + Math.cos(ang) * 18,
      this.playerY + Math.sin(ang) * 18,
      isApex ? '#fde047' : '#fb7185',
      6,
      50,
      160,
      2,
      4,
      0.24,
    );
  }

  private awardBehaviorXp(path: EvoPath, baseAmount: number, affinityWeight = 1): number {
    if (baseAmount <= 0) return 0;
    const diff = getDifficultyConfig(this.difficulty);
    const gained = Math.max(1, Math.round(baseAmount * this.stats.xpBonus * diff.xpGainMult));
    this.xp += gained;
    this.behaviorXpBreakdown[path] += gained;
    recordBehaviorAffinity(this.stats, path, gained * affinityWeight);
    this.checkLevelUp();
    return gained;
  }

  private triggerKineticWindBlades(): void {
    const count = this.stats.pathPoints.agility >= 30 ? 5 : 3;
    const od = computeOverdriveDamageMult(this.stats);
    const dmg = Math.round(this.stats.attack * 0.72 * od);
    const bossOrNearest =
      this.enemies.find((e) => e.kind === 'boss') ?? this.findNearestEnemy(520);
    const baseAngle = bossOrNearest
      ? Math.atan2(bossOrNearest.y - this.playerY, bossOrNearest.x - this.playerX)
      : this.facingAngle;

    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) * 0.5) * 0.24;
      const a = baseAngle + spread;
      this.projectiles.push({
        id: this.nextId++,
        x: this.playerX,
        y: this.playerY,
        vx: Math.cos(a) * 440,
        vy: Math.sin(a) * 440,
        radius: 5.5,
        damage: dmg,
        life: 1.35,
        pierce: 1,
        color: '#38bdf8',
        homing: true,
      });
    }
    this.kineticSurgeTimer = Math.max(this.kineticSurgeTimer, 1.5);
    this.particles.emitRing(this.playerX, this.playerY, '#38bdf8', 72, 0.32);
    this.spawnFloat(this.playerX, this.playerY - 34, '🌪️ 動能風刃齊射!', '#38bdf8');
  }

  private triggerTemperedShockwave(): void {
    const radius = 158;
    const od = computeOverdriveDamageMult(this.stats);
    const shockDmg = Math.round((this.stats.defense * 1.95 + this.stats.maxHp * 0.14) * od);
    this.barrierCooldown = Math.max(0.4, this.barrierCooldown * 0.65);
    this.particles.emitRing(this.playerX, this.playerY, '#fbbf24', radius, 0.42);
    this.particles.emitBurst(this.playerX, this.playerY, '#fde047', 18, 60, 210, 2.5, 5, 0.4);
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
      if (dist <= radius + e.radius) {
        this.damageEnemy(e, shockDmg, false);
        if (e.kind !== 'boss') {
          const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
          e.x += Math.cos(ang) * 44;
          e.y += Math.sin(ang) * 44;
        }
      }
    }
    this.spawnFloat(this.playerX, this.playerY - 36, `🛡️ 鍛甲反震 ${shockDmg}!`, '#fbbf24', true);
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
    if (this.huntBuffTimer > 0) this.huntBuffTimer = Math.max(0, this.huntBuffTimer - dt);
    if (this.flightTimer > 0) this.flightTimer = Math.max(0, this.flightTimer - dt);
    if (this.flightCooldown > 0) this.flightCooldown = Math.max(0, this.flightCooldown - dt);
    if (this.guardianSaveCooldown > 0) {
      this.guardianSaveCooldown = Math.max(0, this.guardianSaveCooldown - dt);
    }
    if (this.heatStunTimer > 0) this.heatStunTimer = Math.max(0, this.heatStunTimer - dt);
    if (this.heatStunCooldown > 0) {
      this.heatStunCooldown = Math.max(0, this.heatStunCooldown - dt);
    }
    if (this.chillSlowTimer > 0) this.chillSlowTimer = Math.max(0, this.chillSlowTimer - dt);
    if (this.stomachAcheTimer > 0) {
      this.stomachAcheTimer = Math.max(0, this.stomachAcheTimer - dt);
      if (!this.debug.godMode && this.stats.hp > 1) {
        const drain = this.stats.maxHp * 0.022 * dt;
        this.stats.hp = Math.max(1, this.stats.hp - drain);
      }
      if (Math.random() < dt * 4.5) {
        this.particles.emitBurst(
          this.playerX + (Math.random() - 0.5) * 16,
          this.playerY - 12,
          '#84cc16',
          1,
          14,
          38,
          2,
          3.4,
          0.35,
          'circle',
        );
      }
    }
    if (this.hazardDamageCooldown > 0) {
      this.hazardDamageCooldown = Math.max(0, this.hazardDamageCooldown - dt);
    }
    if (this.huntComboTimer > 0) {
      this.huntComboTimer = Math.max(0, this.huntComboTimer - dt);
      if (this.huntComboTimer === 0) this.huntCombo = 0;
    }
    if (this.temperRegenTimer > 0) {
      const step = Math.min(dt, this.temperRegenTimer);
      this.temperRegenTimer = Math.max(0, this.temperRegenTimer - step);
      if (this.stats.hp > 0 && this.stats.hp < this.stats.maxHp) {
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + this.temperRegenRate * step);
      }
    }
    if (this.bloomRegenTimer > 0) {
      const step = Math.min(dt, this.bloomRegenTimer);
      this.bloomRegenTimer = Math.max(0, this.bloomRegenTimer - step);
      if (this.stats.hp > 0 && this.stats.hp < this.stats.maxHp) {
        this.stats.hp = Math.min(
          this.stats.maxHp,
          this.stats.hp + this.stats.maxHp * 0.06 * step,
        );
      }
    }
    if (this.kineticSurgeTimer > 0) {
      this.kineticSurgeTimer = Math.max(0, this.kineticSurgeTimer - dt);
    }
    if (this.grazeCooldown > 0) {
      this.grazeCooldown = Math.max(0, this.grazeCooldown - dt);
    }
    if (this.allyFrenzyTimer > 0) {
      this.allyFrenzyTimer = Math.max(0, this.allyFrenzyTimer - dt);
    }
    if (this.trapSnareTimer > 0) {
      this.trapSnareTimer = Math.max(0, this.trapSnareTimer - dt);
    }
    for (let i = this.activeDebuffs.length - 1; i >= 0; i--) {
      this.activeDebuffs[i].timer -= dt;
      if (this.activeDebuffs[i].timer <= 0) {
        this.activeDebuffs.splice(i, 1);
      }
    }
    for (const b of this.bushes) {
      if (b.healCooldown > 0) b.healCooldown = Math.max(0, b.healCooldown - dt);
      if (b.forageCooldown > 0) b.forageCooldown = Math.max(0, b.forageCooldown - dt);
      if (b.stingCooldown > 0) b.stingCooldown = Math.max(0, b.stingCooldown - dt);
    }
    for (const t of this.greatTrees) {
      if (t.xpCooldown > 0) t.xpCooldown = Math.max(0, t.xpCooldown - dt);
      if (t.falconCooldown > 0) t.falconCooldown = Math.max(0, t.falconCooldown - dt);
      t.used = t.xpCooldown > 0;
    }
    for (const c of this.caves) {
      if (c.dwellCooldown > 0) c.dwellCooldown = Math.max(0, c.dwellCooldown - dt);
      if (c.hazardCooldown > 0) c.hazardCooldown = Math.max(0, c.hazardCooldown - dt);
    }
    if (this.crimsonMawTimer > 0) {
      this.crimsonMawTimer = Math.max(0, this.crimsonMawTimer - dt);
      if (this.crimsonMawTimer === 0) this.crimsonMawLifestealBonus = 0;
    }
    if (this.clawWaveRemaining > 0) {
      this.clawWaveTimer -= dt;
      if (this.clawWaveTimer <= 0) {
        this.spawnClawSlashWave();
        this.clawWaveRemaining -= 1;
        this.clawWaveTimer = 0.08;
      }
    }

    // Detect current biome (Forest / Icefield / Volcano)
    const prevBiome = this.currentBiome;
    this.currentBiome = getBiomeAt(this.playerX, this.playerY, this.biomes);
    if (this.currentBiome !== prevBiome) {
      if (this.currentBiome === 'icefield') {
        this.spawnFloat(this.playerX, this.playerY - 42, '❄️ 進入極寒冰原！', '#7dd3fc');
      } else if (this.currentBiome === 'volcano') {
        this.spawnFloat(this.playerX, this.playerY - 42, '🌋 進入熾熱火山！', '#fb923c');
      } else {
        this.spawnFloat(this.playerX, this.playerY - 40, '🌲 返回翠綠森林', '#86efac');
      }
    }

    // Shield Rate Tier 1 (15pt) / Tier 2 (30pt): Auto Amber Shell Barrier
    const preWeatherMastery = computeClimateMasteryBonus(
      this.stats.coldAdapt,
      this.stats.heatAdapt,
      this.getEffectiveWeather(),
    );
    const shieldTier = getStatTier(this.stats, 'shieldRate');
    if (shieldTier >= 1) {
      if (this.barrierShield <= 0) {
        this.barrierCooldown -= dt * this.getDebuffMult('shieldRate');
        if (this.barrierCooldown <= 0) {
          const ratio = shieldTier >= 2 ? 0.24 : 0.16;
          this.barrierShield = Math.round(this.stats.maxHp * ratio * preWeatherMastery.shieldMult);
          this.barrierCooldown = this.stats.shieldCooldownBase;
          this.particles.emitBurst(this.playerX, this.playerY, '#fbbf24', 10, 40, 120, 2, 4, 0.35);
          this.spawnFloat(this.playerX, this.playerY - 26, `琥珀護盾 +${this.barrierShield}`, '#fbbf24');
        }
      }
    }

    // Climate Cycle with 15s+ Omen Forecast (extended by Perception)
    if (this.weather === 'normal') {
      this.nextWeatherTimer -= dt;
      const forecastLead = computeWeatherForecastLead(this.stats.perception);
      if (
        !this.weatherForecastAnnounced &&
        this.currentBiome === 'forest' &&
        this.nextWeatherTimer <= forecastLead &&
        this.nextWeatherTimer > 0
      ) {
        this.weatherForecastAnnounced = true;
        const isColdNext =
          this.upcomingWeather === 'cold' || this.upcomingWeather === 'extreme-cold';
        const isExtremeNext =
          this.upcomingWeather === 'extreme-cold' || this.upcomingWeather === 'extreme-heat';
        this.spawnFloat(
          this.playerX,
          this.playerY - 42,
          isColdNext
            ? isExtremeNext
              ? `🥶 預兆：${Math.ceil(this.nextWeatherTimer)}s 後極寒暴雪！`
              : `❄️ 預兆：${Math.ceil(this.nextWeatherTimer)}s 後寒流降溫`
            : isExtremeNext
              ? `🔥 預兆：${Math.ceil(this.nextWeatherTimer)}s 後酷熱焚風！`
              : `☀️ 預兆：${Math.ceil(this.nextWeatherTimer)}s 後熱浪升溫`,
          isColdNext ? '#7dd3fc' : '#fdba74',
        );
      }
      if (this.nextWeatherTimer <= 0) {
        this.weather = this.upcomingWeather;
        this.weatherTimer = 22;
        this.nextWeatherTimer = 24 + Math.random() * 10;
        this.weatherForecastAnnounced = false;
        const canExtreme = this.survivalTime >= 60;
        const coldNext = Math.random() < 0.5;
        const extremeNext = canExtreme && Math.random() < 0.55;
        this.upcomingWeather = coldNext
          ? extremeNext
            ? 'extreme-cold'
            : 'cold'
          : extremeNext
            ? 'extreme-heat'
            : 'heat';
        if (this.currentBiome === 'forest') {
          const msg =
            this.weather === 'extreme-cold'
              ? '🥶 極寒暴雪來襲！'
              : this.weather === 'cold'
                ? '❄️ 寒流來襲！'
                : this.weather === 'extreme-heat'
                  ? '🔥 酷熱焚風來襲！'
                  : '☀️ 熱浪來襲！';
          const col =
            this.weather === 'cold' || this.weather === 'extreme-cold' ? '#38bdf8' : '#fb923c';
          this.spawnFloat(this.playerX, this.playerY - 40, msg, col);
        }
      }
    } else {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        const finishedWeather = this.weather;
        this.weather = 'normal';
        this.weatherTimer = 0;
        this.ecoStats.stormsSurvived += 1;
        this.vitalityTimer = Math.max(this.vitalityTimer, 18);
        const acclimated = applyNaturalStormAcclimation(this.stats, finishedWeather);
        if (acclimated && acclimated.amount > 0) {
          this.spawnFloat(
            this.playerX,
            this.playerY - 44,
            acclimated.kind === 'cold'
              ? `🧬 撐過寒流！毛皮自然適應 +${acclimated.amount}`
              : `🧬 撐過熱浪！汗腺自然適應 +${acclimated.amount}`,
            acclimated.kind === 'cold' ? '#7dd3fc' : '#fdba74',
            true,
          );
        } else if (this.currentBiome === 'forest') {
          this.spawnFloat(this.playerX, this.playerY - 36, '氣候恢復平穩', '#86efac');
        }
      }
    }

    if (this.vitalityTimer > 0) {
      this.vitalityTimer = Math.max(0, this.vitalityTimer - dt);
    }
    if (this.flightTimer > 0) {
      this.ecoStats.flightSeconds += dt;
    }
    const vitality = computeVitalityBonus(this.vitalityTimer, this.shelterIdleTimer);

    const effectiveWeather = this.getEffectiveWeather();
    const climateMastery = computeClimateMasteryBonus(
      this.stats.coldAdapt,
      this.stats.heatAdapt,
      effectiveWeather,
    );
    const isCold = effectiveWeather === 'cold' || effectiveWeather === 'extreme-cold';
    const isHeat = effectiveWeather === 'heat' || effectiveWeather === 'extreme-heat';
    const isExtremeCold = effectiveWeather === 'extreme-cold';
    const isExtremeHeat = effectiveWeather === 'extreme-heat';
    const coldPenalty = computeWeatherPenaltyFactor(this.stats.coldAdapt);
    const heatPenalty = computeWeatherPenaltyFactor(this.stats.heatAdapt);

    // Periodic Climate Status Checks: Heat -> 0.8s Stun (8s CD), Cold -> Chill Slow (sheltered inside Caves!)
    if (!this.inCave && ((isHeat && heatPenalty > 0) || (isCold && coldPenalty > 0))) {
      this.climateCheckTimer -= dt;
      if (this.climateCheckTimer <= 0) {
        this.climateCheckTimer = 1.5;
        if (isHeat && heatPenalty > 0 && this.heatStunCooldown <= 0 && !this.debug.godMode) {
          const stunChance = (isExtremeHeat ? 0.54 : 0.3) * heatPenalty;
          if (Math.random() < stunChance) {
            this.heatStunTimer = 0.8;
            this.heatStunCooldown = 8.0;
            this.spawnFloat(this.playerX, this.playerY - 34, '💫 中暑昏迷 0.8s!', '#fb923c');
          }
        }
        if (isCold && coldPenalty > 0 && !this.debug.godMode) {
          const chillChance = (isExtremeCold ? 0.72 : 0.46) * coldPenalty;
          if (Math.random() < chillChance) {
            this.chillSlowTimer = 3.2;
            this.spawnFloat(this.playerX, this.playerY - 32, '🥶 凍僵緩速!', '#7dd3fc');
          }
        }
      }
    } else {
      this.climateCheckTimer = 1.2;
    }

    // HP Regen & Extreme Climate % MaxHP Drain (Caves shelter player from extreme climate drain!)
    const effMaxHp = Math.max(20, Math.round(this.stats.maxHp * this.getDebuffMult('hp')));
    const heatRegenMult = isHeat && !this.inCave ? 1 - 0.55 * heatPenalty : 1;
    const totalRegen =
      (this.stats.hpRegen + (this.stealthTimer > 0 ? 2.5 : 0)) *
      heatRegenMult *
      climateMastery.regenMult *
      vitality.regenMult;
    if (totalRegen > 0 && this.stats.hp < effMaxHp) {
      this.stats.hp = Math.min(effMaxHp, this.stats.hp + totalRegen * dt);
    }
    if (!this.debug.godMode && !this.inCave) {
      if (isExtremeHeat && heatPenalty > 0) {
        const drain = this.stats.maxHp * 0.045 * heatPenalty * dt;
        this.stats.hp = Math.max(0, this.stats.hp - drain);
      } else if (isExtremeCold && coldPenalty > 0) {
        const drain = this.stats.maxHp * 0.042 * coldPenalty * dt;
        this.stats.hp = Math.max(0, this.stats.hp - drain);
      }
      if (this.stats.hp <= 0) {
        this.phase = 'gameover';
        this.audio.playGameOver();
        this.loop.setPaused(true);
        const summary = this.getSummary();
        this.callbacks.onRunFinished(summary);
        this.callbacks.onPhaseChange(this.phase, summary);
        return;
      }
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

    // Critically-damped smooth Zoom-Out / Zoom-In across Great Tree flight, Vision upgrades & Day/Night
    const isFlyingNow = this.flightTimer > 0;
    const rawNight = computeNightFactor(this.survivalTime + this.nightTimeOffset);
    const dampedNight = smoothDamp(
      this.displayNightFactor,
      rawNight,
      this.displayNightFactorVel,
      0.45,
      rawDt,
    );
    this.displayNightFactor = dampedNight.value;
    this.displayNightFactorVel = dampedNight.velocity;

    const dampedFlight = smoothDamp(
      this.flightBlend,
      isFlyingNow ? 1 : 0,
      this.flightBlendVel,
      isFlyingNow ? 0.3 : 0.36,
      rawDt,
    );
    this.flightBlend = Math.max(0, Math.min(1, dampedFlight.value));
    this.flightBlendVel = dampedFlight.velocity;

    const targetZoom = computeTargetCameraZoom(
      this.stats.vision,
      isFlyingNow,
      this.displayNightFactor,
    );
    const dampedZoom = smoothDamp(
      this.cameraZoom,
      targetZoom,
      this.cameraZoomVel,
      targetZoom < this.cameraZoom ? 0.44 : 0.5,
      rawDt,
    );
    this.cameraZoom = dampedZoom.value;
    this.cameraZoomVel = dampedZoom.velocity;

    const targetClarity = computeVisionClarity(
      this.stats.vision,
      isFlyingNow,
      this.displayNightFactor,
    );
    const dampedRadius = smoothDamp(
      this.visionClearRadius,
      targetClarity.clearRadius,
      this.visionClearRadiusVel,
      targetClarity.clearRadius > this.visionClearRadius ? 0.42 : 0.48,
      rawDt,
    );
    this.visionClearRadius = dampedRadius.value;
    this.visionClearRadiusVel = dampedRadius.velocity;

    const dampedFog = smoothDamp(
      this.visionFogAlpha,
      targetClarity.fogAlpha,
      this.visionFogAlphaVel,
      0.42,
      rawDt,
    );
    this.visionFogAlpha = dampedFog.value;
    this.visionFogAlphaVel = dampedFog.velocity;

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

    // Movement (Heat Stun halts movement; Cold / Chill / Hazards slow movement)
    const prevX = this.playerX;
    const prevY = this.playerY;
    if (this.heatStunTimer > 0 || this.trapSnareTimer > 0) {
      // Immobile during heatstroke stun or bear trap snare
    } else if (this.clawWaveRemaining > 0) {
      // Planted stationary stance while firing Claw Flurry linear slash waves
      this.facingAngle = this.clawWaveAngle;
    } else if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerX += this.dashVx * dt;
      this.playerY += this.dashVy * dt;
    } else {
      const vec = this.joystick.getVector();
      const stealthBoost = this.stealthTimer > 0 ? 1.2 : 1;
      const huntSpeedBoost = this.huntBuffTimer > 0 ? 1.1 : 1;
      const kineticSpeedBoost = this.kineticSurgeTimer > 0 ? 1.22 : 1;
      const baseColdSlow = isCold ? 1 - (isExtremeCold ? 0.3 : 0.18) * coldPenalty : 1;
      const chillMult =
        (this.chillSlowTimer > 0 ? 0.58 : 1) * (this.stomachAcheTimer > 0 ? 0.76 : 1);
      const hazardMult = this.flightTimer > 0 ? 1 : this.hazardSlowFactor;
      if (vec.magnitude > 0.01) {
        const effSpd =
          this.stats.moveSpeed *
          this.getDebuffMult('moveSpeed') *
          stealthBoost *
          huntSpeedBoost *
          kineticSpeedBoost *
          baseColdSlow *
          chillMult *
          hazardMult *
          climateMastery.moveMult *
          vitality.moveMult;
        this.playerX += vec.x * effSpd * dt;
        this.playerY += vec.y * effSpd * dt;
        this.facingAngle = vec.angle;
        this.walkCycle += dt * 11 * vec.magnitude;
      }
    }

    const movedDist = Math.hypot(this.playerX - prevX, this.playerY - prevY);
    if ((this.inCave || this.inBush) && movedDist < 0.8) {
      this.shelterIdleTimer += dt;
    } else if (!this.inCave && !this.inBush && movedDist > 1.2) {
      this.shelterIdleTimer = Math.max(0, this.shelterIdleTimer - dt * 3.5);
    }

    // Agility behavior progression: effective distance moved -> Kinetic XP & Kinetic Surge wind-blades
    if (movedDist > 0.4) {
      this.agilityMoveBank += movedDist * (this.flightTimer > 0 ? 1.4 : 1.0);
      const netFromAnchor = Math.hypot(
        this.playerX - this.moveAnchorX,
        this.playerY - this.moveAnchorY,
      );
      if (this.agilityMoveBank >= 220 && netFromAnchor >= 90) {
        this.agilityMoveBank -= 220;
        this.moveAnchorX = this.playerX;
        this.moveAnchorY = this.playerY;
        const moveXp = computeAgilityMoveXp(1, this.stats.pathPoints.agility);
        this.awardBehaviorXp('agility', moveXp, 1.05);
        this.kineticCharge = Math.min(100, this.kineticCharge + 18);
        if (this.kineticCharge >= 100) {
          this.kineticCharge = 0;
          this.triggerKineticWindBlades();
        }
      }
    }

    // Subtle biome-aware pixel footsteps while moving on the ground
    if (this.flightTimer <= 0 && movedDist > 1.8 && Math.random() < dt * 7.5) {
      const footColor =
        this.currentBiome === 'icefield'
          ? '#e0f2fe'
          : this.currentBiome === 'volcano'
            ? '#fb923c'
            : '#bef264';
      const footShape =
        this.currentBiome === 'forest'
          ? 'leaf'
          : this.currentBiome === 'icefield'
            ? 'circle'
            : 'spark';
      this.particles.emitBurst(
        this.playerX + (Math.random() - 0.5) * 12,
        this.playerY + 14,
        footColor,
        1,
        12,
        36,
        1.6,
        2.8,
        0.28,
        footShape,
      );
    }

    // Afterimages for Mantis Raid, Kinetic Surge, or 30pt Attack Speed Apex
    if (
      (hasSynergy(this.stats, 'mantis-raid') ||
        this.kineticSurgeTimer > 0 ||
        getStatTier(this.stats, 'attackSpeed') >= 2) &&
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
    if (this.spawnTimer <= 0 && this.enemies.length < 44) {
      this.spawnEnemyWave();
      const diff = getDifficultyConfig(this.difficulty);
      const baseInterval =
        this.survivalTime < 60 ? 1.95 : this.survivalTime < 120 ? 1.4 : 0.95;
      this.spawnTimer = baseInterval / diff.spawnRateMult;
    }

    const speedTierBonus = getStatTier(this.stats, 'attackSpeed') >= 1 ? 1.15 : 1;
    const huntComboSpeed = 1 + this.huntCombo * 0.04;
    const effectiveRate =
      this.stats.attackSpeed *
      speedTierBonus *
      huntComboSpeed *
      (this.frenzyTimer > 0 ? 1.3 : 1) *
      (this.huntBuffTimer > 0 ? 1.12 : 1) *
      (this.mirageFrenzyTimer > 0 ? 1.45 : 1) *
      this.getDebuffMult('attackSpeed') *
      climateMastery.attackSpeedMult;

    const pacifist = isPacifistStance(this.stats);
    const nearestHostile = this.findNearestEnemy(
      260,
      this.playerX,
      this.playerY,
      (e) => !this.shouldSkipTarget(e, pacifist),
    );
    const nearestHostileDist = nearestHostile
      ? Math.hypot(nearestHostile.x - this.playerX, nearestHostile.y - this.playerY)
      : Infinity;
    const suppressAuto = shouldSuppressAutoAttack(
      this.inBush,
      this.stealthTimer,
      nearestHostileDist,
      pacifist,
    );

    // Auto Melee Claw Attack (suppressed while concealed in bush/stealth or when no valid target in pacifist stance)
    this.meleeTimer -= dt;
    if (this.meleeTimer <= 0) {
      if (!suppressAuto && (!pacifist || nearestHostile !== null)) {
        this.performMeleeAttack();
        this.meleeTimer = 1 / effectiveRate;
      } else {
        this.meleeTimer = 0.14;
      }
    }

    // Auto Ranged Spine Attack (unlocked at Attack Range >= 15 pts!)
    if (getStatTier(this.stats, 'attackRange') >= 1) {
      this.rangedTimer -= dt;
      if (this.rangedTimer <= 0) {
        if (!suppressAuto) {
          this.performRangedAttack();
          this.rangedTimer = Math.max(0.28, 0.94 / Math.sqrt(effectiveRate));
        } else {
          this.rangedTimer = 0.16;
        }
      }
    }

    // Update Moss Decoys (also attract & gather nearby XP gems for the player!)
    for (let i = this.mossDecoys.length - 1; i >= 0; i--) {
      const decoy = this.mossDecoys[i];
      decoy.life -= dt;
      if (decoy.life <= 0) {
        this.mossDecoys.splice(i, 1);
        continue;
      }
      for (let gIdx = this.gems.length - 1; gIdx >= 0; gIdx--) {
        const g = this.gems[gIdx];
        const gd = Math.hypot(g.x - decoy.x, g.y - decoy.y);
        if (gd <= 28) {
          const gained = this.collectXpGem(gIdx, 'skill');
          if (gained > 0) {
            this.particles.emitBurst(decoy.x, decoy.y, '#86efac', 4, 25, 80, 1.8, 3.2, 0.25, 'leaf');
          }
        } else if (gd <= 155) {
          g.magnetized = true;
        }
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

  private shouldSkipTarget(e: Enemy, pacifist: boolean): boolean {
    const calmBoss =
      e.kind === 'boss' &&
      canPeacefullyCalmBoss(this.stats, this.allies.length, e.bossTier ?? 1);
    const calmElite =
      e.kind === 'elite-venom' && pacifist && this.stats.pathPoints.forest >= 10;
    return shouldSkipAutoTarget(e, pacifist, calmBoss) || calmElite;
  }

  private performMeleeAttack(): void {
    const pacifist = isPacifistStance(this.stats);
    const ambushBonusRange = this.ambushStacks > 0 ? 1.3 : 1;
    const range = this.stats.attackRange * ambushBonusRange * this.getDebuffMult('attackRange');
    const nearest = this.findNearestEnemy(
      range + 45,
      this.playerX,
      this.playerY,
      (e) => !this.shouldSkipTarget(e, pacifist),
    );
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
        damage: Math.round(this.stats.attack * this.getDebuffMult('attack') * 0.7 * od),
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
      if (this.shouldSkipTarget(e, pacifist)) continue;
      const dx = e.x - this.playerX;
      const dy = e.y - this.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > range + e.radius) continue;
      const eAng = Math.atan2(dy, dx);
      let diff = Math.abs(eAng - angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff <= 1.2) {
        const isNaturalCrit =
          !isAmbushJawsCrit && Math.random() < this.stats.critChance * this.getDebuffMult('crit');
        const critMult = isNaturalCrit ? (critTier >= 2 ? 2.5 : critTier >= 1 ? 2.1 : 1.75) : 1;
        const rendingMult = triggerRending ? 1.45 : 1;
        const comboMult = 1 + this.huntCombo * 0.03;
        const dmg = Math.round(
          this.stats.attack *
            this.getDebuffMult('attack') *
            od *
            mantisMult *
            ambushMult *
            critMult *
            rendingMult *
            comboMult *
            doubleStrike,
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
    const pacifist = isPacifistStance(this.stats);
    const validTargets = this.enemies.filter((e) => !this.shouldSkipTarget(e, pacifist));
    if (validTargets.length === 0) return;
    const rangeTier = getStatTier(this.stats, 'attackRange');
    const count = rangeTier >= 2 ? 3 : 2;
    const sorted = [...validTargets]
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
    const frenzyActive = this.allyFrenzyTimer > 0;
    const frenzyCdMult = frenzyActive ? 0.72 : 1;
    const gatherRadius = computeForestAllyGatherRadius(this.stats.pathPoints.forest, frenzyActive);
    const claimedGemIds = new Set<number>();

    for (let i = this.allies.length - 1; i >= 0; i--) {
      const ally = this.allies[i];
      if (ally.life > 0) {
        ally.life -= dt;
        if (ally.life <= 0) {
          this.allies.splice(i, 1);
          continue;
        }
      }
      ally.orbitAngle += dt * (frenzyActive ? 3.4 : 2.6);
      if (ally.attackCooldown > 0) ally.attackCooldown -= dt;

      // Passive pickup: collect any XP gem the forest spirit / tamed beast touches
      for (let gIdx = this.gems.length - 1; gIdx >= 0; gIdx--) {
        const g = this.gems[gIdx];
        if (Math.hypot(g.x - ally.x, g.y - ally.y) <= ally.radius + 18) {
          const gx = g.x;
          const gy = g.y;
          const gained = this.collectXpGem(gIdx, 'ally');
          if (gained > 0) {
            this.particles.emitBurst(gx, gy, '#86efac', 4, 25, 85, 1.8, 3.2, 0.24, 'leaf');
            this.spawnFloat(gx, gy - 12, `🌿 +${gained}`, '#86efac');
          }
        }
      }

      let target: Enemy | null = null;

      // Forest spirits & tamed beasts actively seek out nearby uncollected XP gems
      let targetGem: XpGem | null = null;
      if (this.gems.length > 0) {
        let bestGemDist = Infinity;
        for (const g of this.gems) {
          if (claimedGemIds.has(g.id)) continue;
          const dPlayer = Math.hypot(g.x - this.playerX, g.y - this.playerY);
          const dAlly = Math.hypot(g.x - ally.x, g.y - ally.y);
          if ((dPlayer <= gatherRadius || dAlly <= gatherRadius * 0.85) && dAlly < bestGemDist) {
            bestGemDist = dAlly;
            targetGem = g;
          }
        }
      }

      // Only override gem gathering if an enemy is right next to the ally or marked
      const allyPacifist = isPacifistStance(this.stats);
      const allyFilter = (e: Enemy) => !this.shouldSkipTarget(e, allyPacifist);
      if (!target && hasPhantomSwarm) {
        target = this.enemies.find((e) => e.markedTimer > 0 && allyFilter(e)) ?? null;
      }
      if (!target && !targetGem) {
        target = this.findNearestEnemy(frenzyActive ? 240 : 185, ally.x, ally.y, allyFilter);
      } else if (!target && targetGem) {
        const closeThreat = this.findNearestEnemy(68, ally.x, ally.y, allyFilter);
        if (closeThreat && !(closeThreat.sleepTimer && closeThreat.sleepTimer > 0)) {
          target = closeThreat;
          targetGem = null;
        } else {
          claimedGemIds.add(targetGem.id);
        }
      }

      const goalX = target
        ? target.x
        : targetGem
          ? targetGem.x
          : this.playerX + Math.cos(ally.orbitAngle) * 52;
      const goalY = target
        ? target.y
        : targetGem
          ? targetGem.y
          : this.playerY + Math.sin(ally.orbitAngle) * 52;

      const dx = goalX - ally.x;
      const dy = goalY - ally.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = targetGem
        ? frenzyActive
          ? 340
          : 295
        : target
          ? frenzyActive
            ? 300
            : 250
          : 210;
      ally.x += (dx / dist) * Math.min(dist, speed * dt);
      ally.y += (dy / dist) * Math.min(dist, speed * dt);

      // Harvest target XP gem on arrival
      if (targetGem && Math.hypot(targetGem.x - ally.x, targetGem.y - ally.y) <= ally.radius + 18) {
        const gIdx = this.gems.findIndex((g) => g.id === targetGem!.id);
        if (gIdx !== -1) {
          const gx = targetGem.x;
          const gy = targetGem.y;
          const gained = this.collectXpGem(gIdx, 'ally');
          if (gained > 0) {
            this.particles.emitBurst(gx, gy, '#86efac', 4, 25, 85, 1.8, 3.2, 0.24, 'leaf');
            this.spawnFloat(gx, gy - 12, `🌿 +${gained}`, '#86efac');
          }
        }
      }

      if (target && dist <= target.radius + ally.radius + 5 && ally.attackCooldown <= 0) {
        const thornBonus = hasThornSymbiosis ? Math.round(this.stats.defense * 0.45) : 0;
        const ratio = ally.elite ? 0.24 : 0.18;
        this.damageEnemy(
          target,
          Math.max(4, Math.round(this.stats.attack * ratio * od) + thornBonus),
          false,
        );
        // Non-combat Forest deterrence: lull & obscure vision of approaching wildlife instead of bursting them down
        if (target.kind !== 'boss') {
          target.sleepTimer = Math.max(target.sleepTimer ?? 0, ally.elite ? 2.6 : 1.8);
          target.aggroLostTimer = Math.max(target.aggroLostTimer, ally.elite ? 3.5 : 2.6);
          const pushAng = Math.atan2(target.y - this.playerY, target.x - this.playerX);
          target.x += Math.cos(pushAng) * 22;
          target.y += Math.sin(pushAng) * 22;
          this.particles.emitBurst(target.x, target.y, '#c4b5fd', 4, 20, 75, 1.8, 3.2, 0.28, 'leaf');
        }
        ally.attackCooldown = 0.85 * frenzyCdMult;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.homing && !p.fromEnemy && this.enemies.length > 0) {
        const target =
          this.enemies.find((e) => e.kind === 'boss') ?? this.findNearestEnemy(520, p.x, p.y);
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
        const pDist = Math.hypot(p.x - this.playerX, p.y - this.playerY);
        if (pDist <= 17 + p.radius) {
          if (p.isHunterHazard) {
            this.applyPureNegativeHazardDamage(
              p.damage,
              '🔫 獵槍命中',
              Math.atan2(p.vy, p.vx),
              46,
            );
          } else {
            this.applyDirectPlayerDamage(p.damage);
          }
          this.projectiles.splice(i, 1);
          continue;
        }
        // Hunter rifle rounds also hit wild monsters in their path & drop XP if fatal!
        if (p.isHunterHazard) {
          const bulletSpec = computeHunterBulletStats(this.stats.maxHp, getDifficultyConfig(this.difficulty).enemyDamageMult);
          let hitWild = false;
          for (let eIdx = this.enemies.length - 1; eIdx >= 0; eIdx--) {
            const e = this.enemies[eIdx];
            if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + p.radius) {
              const eDmg =
                e.kind === 'boss'
                  ? Math.round(p.damage * bulletSpec.bossDamageMult)
                  : Math.max(55, Math.round(e.maxHp * bulletSpec.wildDamageRatio));
              e.hp -= eDmg;
              e.hitFlash = 1;
              if (e.sleepTimer) e.sleepTimer = 0;
              this.particles.emitBurst(e.x, e.y, '#fca5a5', 10, 45, 150, 2, 4, 0.28, 'spark');
              this.spawnFloat(e.x, e.y - 18, `🔫 獵槍擊中 -${eDmg}`, '#fca5a5');
              if (e.hp <= 0) {
                this.handleEnemyKilled(e, true);
                this.enemies.splice(eIdx, 1);
              }
              this.projectiles.splice(i, 1);
              hitWild = true;
              break;
            }
          }
          if (hitWild) continue;
        }
        if (
          !p.isHunterHazard &&
          this.grazeCooldown <= 0 &&
          this.flightTimer <= 0 &&
          this.hitInvuln <= 0 &&
          pDist <= 17 + p.radius + 22
        ) {
          this.triggerNearMissGraze();
        }
        continue;
      }
      for (const e of this.enemies) {
        if (p.hitEnemyIds && p.hitEnemyIds.includes(e.id)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + p.radius) {
          if (p.hitEnemyIds) p.hitEnemyIds.push(e.id);
          this.damageEnemy(e, p.damage, Boolean(p.critHit));
          if (p.isSlashWave) e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.0);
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
    const hostility = computeWildlifeHostility(this.stats.friendship);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.handleEnemyKilled(e, e.hp <= -900);
        this.enemies.splice(i, 1);
        continue;
      }
      e.wobble += dt * 7;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      if (e.markedTimer > 0) e.markedTimer = Math.max(0, e.markedTimer - dt);
      if (e.vulnerableTimer > 0) e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);
      if (e.aggroLostTimer > 0) e.aggroLostTimer = Math.max(0, e.aggroLostTimer - dt);
      if (e.sleepTimer && e.sleepTimer > 0) {
        e.sleepTimer = Math.max(0, e.sleepTimer - dt);
      }
      if (e.stunTimer && e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
      }
      if (e.heatStunCooldown && e.heatStunCooldown > 0) {
        e.heatStunCooldown = Math.max(0, e.heatStunCooldown - dt);
      }
      if (e.chillTimer && e.chillTimer > 0) {
        e.chillTimer = Math.max(0, e.chillTimer - dt);
      }
      if (e.snareTimer && e.snareTimer > 0) {
        e.snareTimer = Math.max(0, e.snareTimer - dt);
      }

      // Environmental Cold / Heat / Extreme Climate affects wild monsters just like the player!
      const enemyBiome = getBiomeAt(e.x, e.y, this.biomes);
      const enemyWeather: WeatherKind =
        enemyBiome === 'icefield'
          ? 'extreme-cold'
          : enemyBiome === 'volcano'
            ? 'extreme-heat'
            : this.weather;
      const climateFx = computeEnemyClimateEffects(e.kind, enemyWeather);
      if (climateFx.drainRatioPerSec > 0) {
        e.hp -= e.maxHp * climateFx.drainRatioPerSec * dt;
        if (e.hp <= 0) {
          this.handleEnemyKilled(e, true);
          this.enemies.splice(i, 1);
          continue;
        }
      }
      if (climateFx.chillChance > 0 || climateFx.stunChance > 0) {
        if (e.climateCheckTimer === undefined) {
          e.climateCheckTimer = 0.6 + Math.random() * 1.4;
        }
        e.climateCheckTimer -= dt;
        if (e.climateCheckTimer <= 0) {
          e.climateCheckTimer = 1.8;
          if (climateFx.stunChance > 0 && (e.heatStunCooldown ?? 0) <= 0) {
            if (Math.random() < climateFx.stunChance) {
              e.stunTimer = Math.max(e.stunTimer ?? 0, 0.8);
              e.heatStunCooldown = 8.0;
              if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 360) {
                this.spawnFloat(e.x, e.y - 18, '💫 中暑昏迷!', '#fb923c');
              }
            }
          }
          if (climateFx.chillChance > 0 && Math.random() < climateFx.chillChance) {
            e.chillTimer = Math.max(e.chillTimer ?? 0, 3.0);
          }
        }
      }

      const isSleeping = (e.sleepTimer ?? 0) > 0;
      const isStunned = (e.stunTimer ?? 0) > 0;
      const isSnared = (e.snareTimer ?? 0) > 0;
      const isImmobilized = isSleeping || isStunned || isSnared;
      const climateMoveMult = climateFx.speedMult * ((e.chillTimer ?? 0) > 0 ? 0.58 : 1);

      // Choose nearest Moss Decoy if any exist (multi-decoy splits & lures enemy packs!)
      let decoy: MossDecoy | null = null;
      if (this.mossDecoys.length > 0 && e.kind !== 'boss') {
        let bestDecoyDist = Infinity;
        for (const d of this.mossDecoys) {
          const dd = Math.hypot(d.x - e.x, d.y - e.y);
          if (dd < bestDecoyDist) {
            bestDecoyDist = dd;
            decoy = d;
          }
        }
      }

      const targetX = decoy ? decoy.x : this.playerX;
      const targetY = decoy ? decoy.y : this.playerY;
      const dx = targetX - e.x;
      const dy = targetY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const playerDist = Math.hypot(this.playerX - e.x, this.playerY - e.y) || 1;

      const isRegularWildlife =
        e.kind !== 'boss' &&
        e.kind !== 'ice-guardian' &&
        e.kind !== 'fire-guardian' &&
        e.kind !== 'elite-venom';

      // High Friendship can peacefully recruit nearby wildlife into allies without combat
      // Sleeping/hypnotized beasts are 2.5x easier to peacefully tame (even from slightly farther)
      const recruitRadius = isSleeping ? 128 : 115;
      const recruitChance = isSleeping
        ? Math.max(0.22, hostility.peacefulRecruitChance * 2.5)
        : hostility.peacefulRecruitChance;
      if (
        isRegularWildlife &&
        (hostility.peacefulRecruitChance > 0 || (isSleeping && this.stats.pathPoints.forest >= 10)) &&
        playerDist <= recruitRadius &&
        this.allies.length < 9 &&
        Math.random() < recruitChance * dt
      ) {
        this.enemies.splice(i, 1);
        this.allies.push({
          id: this.nextId++,
          x: e.x,
          y: e.y,
          radius: 10,
          damage: Math.round(this.stats.attack * 0.55),
          orbitAngle: Math.random() * Math.PI * 2,
          attackCooldown: 0,
          life: 16,
          tint: '#86efac',
          elite: getStatTier(this.stats, 'friendship') >= 2,
        });
        this.particles.emitBurst(e.x, e.y, '#86efac', 10, 40, 130, 2, 4, 0.35, 'leaf');
        const gained = this.awardBehaviorXp('forest', 15, 1.2);
        this.ecoStats.tamedCount += 1;
        this.vitalityTimer = 22;
        this.shelterIdleTimer = 0;
        this.spawnFloat(
          e.x,
          e.y - 18,
          isSleeping ? `💚 催眠馴服 +${gained} XP!` : `💚 和平感化 +${gained} XP!`,
          '#86efac',
        );
        continue;
      }

      if (this.herbivoreComfortCooldown > 0) {
        this.herbivoreComfortCooldown = Math.max(0, this.herbivoreComfortCooldown - dt / Math.max(1, this.enemies.length));
      }

      // Multi-path Boss resolution: Endure 60s (Defense/Agility) or Peaceful Forest Calm (Forest)
      if (e.kind === 'boss') {
        const tier = e.bossTier ?? 1;
        e.aliveTimer = (e.aliveTimer ?? 0) + dt;
        const peaceEligible = canPeacefullyCalmBoss(this.stats, this.allies.length, tier);
        if (peaceEligible && playerDist <= 155) {
          e.peaceProgress = (e.peaceProgress ?? 0) + dt;
          if (Math.random() < dt * 4.5) {
            this.particles.emitBurst(e.x, e.y, '#86efac', 4, 25, 95, 2, 3.8, 0.35, 'leaf');
          }
          if (e.peaceProgress >= BOSS_PEACE_SECONDS) {
            this.resolveBossNonCombat(e, i, 'harmony');
            continue;
          }
        } else if ((e.peaceProgress ?? 0) > 0) {
          e.peaceProgress = Math.max(0, (e.peaceProgress ?? 0) - dt * 0.35);
        }

        if (e.aliveTimer >= BOSS_ENDURE_SECONDS) {
          this.resolveBossNonCombat(e, i, 'endure');
          continue;
        }
      }

      // Forest peaceful 1:30 Elite Venom Beetle soothing -> drops Gene Leap Chest without combat
      if (
        e.kind === 'elite-venom' &&
        isPacifistStance(this.stats) &&
        this.stats.pathPoints.forest >= 10
      ) {
        if (playerDist <= 135) {
          e.peaceProgress = (e.peaceProgress ?? 0) + dt;
          if (Math.random() < dt * 4.0) {
            this.particles.emitBurst(e.x, e.y, '#86efac', 3, 20, 80, 2, 3.5, 0.32, 'leaf');
          }
          if (e.peaceProgress >= ELITE_PEACE_SECONDS) {
            this.enemies.splice(i, 1);
            this.pathChests.push({ id: this.nextId++, x: e.x, y: e.y, pulse: 0 });
            this.ecoStats.tamedCount += 1;
            const gained = this.awardBehaviorXp('forest', 24, 1.3);
            this.particles.emitRing(e.x, e.y, '#86efac', 72, 0.42);
            this.spawnFloat(e.x, e.y - 24, `🌿 和平安撫菁英！掉落基因躍遷箱 (+${gained} XP)`, '#86efac');
            continue;
          }
        } else if ((e.peaceProgress ?? 0) > 0) {
          e.peaceProgress = Math.max(0, (e.peaceProgress ?? 0) - dt * 0.35);
        }
      }

      const isHerbivore = e.diet === 'herbivore' || isHerbivoreKind(e.kind);
      // Forest pacifist symbiosis: staying near gentle forest herbivores restores HP & Forest XP
      if (
        isHerbivore &&
        isPacifistStance(this.stats) &&
        playerDist <= 95 &&
        this.herbivoreComfortCooldown <= 0
      ) {
        this.herbivoreComfortCooldown = 6.0;
        const effCap = Math.max(20, Math.round(this.stats.maxHp * this.getDebuffMult('hp')));
        const comfortHeal = Math.max(6, Math.round(this.stats.maxHp * 0.06));
        this.stats.hp = Math.min(effCap, this.stats.hp + comfortHeal);
        const gained = this.awardBehaviorXp('forest', 6, 1.0);
        this.particles.emitBurst(e.x, e.y, '#86efac', 8, 25, 95, 2, 3.8, 0.35, 'leaf');
        this.spawnFloat(this.playerX, this.playerY - 28, `💚 群居安心 +${comfortHeal}HP +${gained}XP`, '#86efac');
      }

      const lostAggro =
        !decoy &&
        e.kind !== 'boss' &&
        (e.pacified === true ||
          this.stealthTimer > 0 ||
          e.aggroLostTimer > 0 ||
          playerDist > detectRadius + 160);
      const diff = getDifficultyConfig(this.difficulty);

      if (isImmobilized) {
        // Hypnotized, stunned (heatstroke/lightning), or snared (bear trap) beasts cannot move or shoot
        e.vx = 0;
        e.vy = 0;
        e.fleeing = false;
      } else if (isHerbivore) {
        // Herbivores NEVER attack — they flee from nearby players, carnivores, or the Hunter!
        const playerFleeR = computeHerbivoreFleeRadius(this.stats.friendship);
        let threatX = 0;
        let threatY = 0;
        let nearestThreatDist = Infinity;

        if (this.stealthTimer <= 0 && !this.inBush && !isPacifistStance(this.stats) && playerDist < playerFleeR) {
          threatX = this.playerX;
          threatY = this.playerY;
          nearestThreatDist = playerDist;
        }
        if (this.hunter.active) {
          const hd = Math.hypot(this.hunter.x - e.x, this.hunter.y - e.y);
          if (hd < 210 && hd < nearestThreatDist) {
            threatX = this.hunter.x;
            threatY = this.hunter.y;
            nearestThreatDist = hd;
          }
        }
        for (const other of this.enemies) {
          if (other.id === e.id || other.diet === 'herbivore' || isHerbivoreKind(other.kind)) {
            continue;
          }
          const od = Math.hypot(other.x - e.x, other.y - e.y);
          if (od < 165 && od < nearestThreatDist) {
            threatX = other.x;
            threatY = other.y;
            nearestThreatDist = od;
          }
        }

        if (nearestThreatDist < Infinity) {
          e.fleeing = true;
          const awayAng = Math.atan2(e.y - threatY, e.x - threatX);
          const fleeSpd = e.speed * 1.28 * climateMoveMult;
          e.vx = Math.cos(awayAng) * fleeSpd;
          e.vy = Math.sin(awayAng) * fleeSpd;
        } else {
          e.fleeing = false;
          const wander = Math.sin(e.wobble * 0.35 + e.id * 1.7) * 1.8;
          e.vx = Math.cos(wander) * e.speed * 0.38 * climateMoveMult;
          e.vy = Math.sin(wander) * e.speed * 0.38 * climateMoveMult;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      } else if (lostAggro) {
        // Real forest food chain: roaming wild carnivores hunt nearby herbivores!
        let prey: Enemy | null = null;
        if (isRegularWildlife) {
          let bestPreyDist = 195;
          for (const other of this.enemies) {
            if (other.id === e.id || !isHerbivoreKind(other.kind) || other.hp <= 0) continue;
            const pd = Math.hypot(other.x - e.x, other.y - e.y);
            if (pd < bestPreyDist) {
              bestPreyDist = pd;
              prey = other;
            }
          }
        }
        if (prey) {
          const pdx = prey.x - e.x;
          const pdy = prey.y - e.y;
          const pdist = Math.hypot(pdx, pdy) || 1;
          e.vx = (pdx / pdist) * e.speed * 0.92 * climateMoveMult;
          e.vy = (pdy / pdist) * e.speed * 0.92 * climateMoveMult;
          if (pdist <= e.radius + prey.radius + 8) {
            prey.hp -= e.damage * dt * 1.45;
            prey.hitFlash = 0.45;
            if (prey.hp <= 0) {
              prey.hp = -999;
            }
          }
        } else {
          const wander = Math.sin(e.wobble * 0.4 + e.id) * 1.4;
          e.vx = Math.cos(wander) * e.speed * 0.42 * climateMoveMult;
          e.vy = Math.sin(wander) * e.speed * 0.42 * climateMoveMult;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      } else {
        const chaseFactor = (e.kind === 'boss' ? 1 : trackingSpeedFactor) * climateMoveMult;
        e.vx = (dx / dist) * e.speed * chaseFactor;
        e.vy = (dy / dist) * e.speed * chaseFactor;
        e.x += e.vx * dt;
        e.y += e.vy * dt;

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
              damage: Math.max(4, Math.round(e.damage * 0.85 * hostility.damageMult)),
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
              this.bossSkillTimer = 3.5 / diff.bossCadenceMult;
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
              this.bossSkillTimer = 3.1 / diff.bossCadenceMult;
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
                    damage: Math.round(20 * diff.enemyDamageMult),
                    life: 2.2,
                    pierce: 0,
                    color: '#a855f7',
                    fromEnemy: true,
                  });
                }
                if (this.enemies.length < 40) {
                  for (let h = 0; h < 2; h++) {
                    const ha = ang + (h === 0 ? -1.1 : 1.1);
                    const sumHp = Math.round(65 * diff.enemyHpMult);
                    this.enemies.push({
                      id: this.nextId++,
                      kind: 'hornet',
                      x: e.x + Math.cos(ha) * 44,
                      y: e.y + Math.sin(ha) * 44,
                      vx: 0,
                      vy: 0,
                      radius: 12,
                      hp: sumHp,
                      maxHp: sumHp,
                      speed: 145 * diff.enemySpeedMult,
                      damage: Math.round(14 * diff.enemyDamageMult),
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
              this.bossSkillTimer = 2.9 / diff.bossCadenceMult;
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

      if (!isHerbivore && !isSleeping && !isStunned && playerDist <= e.radius + 17) {
        this.handlePlayerHit(e);
      } else if (
        !isHerbivore &&
        !isSleeping &&
        !isStunned &&
        !e.pacified &&
        this.grazeCooldown <= 0 &&
        this.flightTimer <= 0 &&
        this.hitInvuln <= 0 &&
        playerDist <= e.radius + 17 + 20
      ) {
        this.triggerNearMissGraze();
      }
    }
  }

  private triggerNearMissGraze(): void {
    this.grazeCooldown = 0.9;
    this.ecoStats.dodgeCount += 1;
    const baseXp = computeAgilityGrazeXp(this.stats.pathPoints.agility, false);
    const gained = this.awardBehaviorXp('agility', baseXp, 1.25);
    this.kineticCharge = Math.min(100, this.kineticCharge + 28);
    this.particles.emitRing(this.playerX, this.playerY, '#5eead4', 44, 0.25);
    this.spawnFloat(this.playerX, this.playerY - 26, `⚡ 擦彈 +${gained} XP`, '#5eead4');
    if (this.kineticCharge >= 100) {
      this.kineticCharge = 0;
      this.triggerKineticWindBlades();
    }
  }

  /**
   * Collects an XP gem at `gemIndex` for the player.
   * When harvested by Forest allies/tamed beasts or Forest active skills, credits Forest behavior affinity too.
   */
  private collectXpGem(gemIndex: number, source: 'player' | 'ally' | 'skill'): number {
    const g = this.gems[gemIndex];
    if (!g) return 0;
    const diff = getDifficultyConfig(this.difficulty);
    const gained = Math.max(1, Math.round(g.value * this.stats.xpBonus * diff.xpGainMult));
    this.xp += gained;
    if (source === 'player') {
      this.behaviorXpBreakdown.offense += gained;
      recordBehaviorAffinity(this.stats, 'offense', gained * 0.45);
    } else {
      this.behaviorXpBreakdown.forest += gained;
      recordBehaviorAffinity(this.stats, 'forest', gained * 0.65);
    }
    this.gems.splice(gemIndex, 1);
    this.audio.playPickup('orb');
    this.checkLevelUp();
    return gained;
  }

  /**
   * Forest active skills immediately gather all XP gems within `collectRadius`
   * and pull outer XP gems within `magnetRadius` toward the player.
   */
  private sweepForestXpGems(collectRadius: number, magnetRadius: number): number {
    let totalCollected = 0;
    let gemCount = 0;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dist = Math.hypot(g.x - this.playerX, g.y - this.playerY);
      if (dist <= collectRadius) {
        const gx = g.x;
        const gy = g.y;
        const gained = this.collectXpGem(i, 'skill');
        if (gained > 0) {
          totalCollected += gained;
          gemCount += 1;
          if (gemCount <= 8) {
            this.particles.emitBurst(gx, gy, '#a3e635', 4, 25, 90, 1.8, 3.2, 0.28, 'leaf');
          }
        }
      } else if (dist <= magnetRadius) {
        g.magnetized = true;
      }
    }
    if (totalCollected > 0) {
      this.spawnFloat(this.playerX, this.playerY - 46, `🌿 靈風採集 +${totalCollected}XP`, '#bef264');
    }
    return totalCollected;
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
        this.collectXpGem(i, 'player');
      }
    }
  }

  private damageEnemy(enemy: Enemy, amount: number, isCrit: boolean): void {
    const vulnMult = enemy.vulnerableTimer > 0 ? 1.18 : 1;
    const finalAmt = Math.round(amount * vulnMult);
    enemy.hp -= finalAmt;
    enemy.hitFlash = 1;
    if (enemy.sleepTimer && enemy.sleepTimer > 0) {
      enemy.sleepTimer = 0;
    }

    // Offense behavior progression: dealing damage directly accumulates Predator XP & Hunt Combo
    if (finalAmt > 0) {
      this.huntCombo = Math.min(5, this.huntCombo + 1);
      this.huntComboTimer = 3.5;
      this.offenseDmgBank += finalAmt;
      const dmgTicks = Math.floor(this.offenseDmgBank / 150);
      if (dmgTicks > 0) {
        this.offenseDmgBank -= dmgTicks * 150;
        const baseXp = computeOffenseDamageXp(dmgTicks, this.stats.pathPoints.offense);
        this.awardBehaviorXp('offense', baseXp, 1.15);
      }
    }

    if (isCrit) {
      this.particles.emitBurst(enemy.x, enemy.y, '#fde047', 5, 70, 175, 3, 5, 0.28, 'spark');
    }

    const effectiveLifesteal =
      (this.stats.lifesteal + (this.crimsonMawTimer > 0 ? this.crimsonMawLifestealBonus : 0)) *
      this.getDebuffMult('lifesteal');
    if (effectiveLifesteal > 0) {
      const heal = finalAmt * effectiveLifesteal;
      const missing = this.stats.maxHp - this.stats.hp;
      if (missing > 0) {
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
      } else if (getStatTier(this.stats, 'lifesteal') >= 1 || this.crimsonMawTimer > 0) {
        // 15pt/30pt Lifesteal (or active Crimson Maw buff): overheal converts into temp shield!
        const capRatio = getStatTier(this.stats, 'lifesteal') >= 2 ? 0.35 : 0.22;
        const maxShield = Math.round(this.stats.maxHp * capRatio);
        this.barrierShield = Math.min(maxShield, this.barrierShield + heal * 0.6);
      }
    }

    this.spawnFloat(
      enemy.x + (Math.random() - 0.5) * 14,
      enemy.y - enemy.radius,
      isCrit ? `${finalAmt}!` : `${finalAmt}`,
      isCrit ? '#fde047' : '#fef3c7',
      isCrit,
    );
  }

  private handleEnemyKilled(enemy: Enemy, byEnvironment = false): void {
    if (!byEnvironment) {
      this.kills += 1;
      this.vitalityTimer = 22;
      this.shelterIdleTimer = 0;
    }

    // Offense composite stat bonus on defeating regular/ambush mobs
    const isSpecial =
      enemy.kind === 'boss' ||
      enemy.kind === 'ice-guardian' ||
      enemy.kind === 'fire-guardian';
    const offBonus =
      !byEnvironment && !isSpecial
        ? computeOffenseKillBonus(this.stats.pathPoints.offense)
        : { xpMult: 1, huntBuffDuration: 0 };
    if (!byEnvironment && offBonus.huntBuffDuration > 0) {
      this.huntBuffTimer = Math.max(this.huntBuffTimer, offBonus.huntBuffDuration);
    }

    // Friendship charm chance: convert player-defeated small foes into temporary forest allies!
    const charmChance = computeKillCharmChance(this.stats);
    if (
      !byEnvironment &&
      !isSpecial &&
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
      enemy.kind === 'boss'
        ? '#f59e0b'
        : enemy.kind === 'ice-guardian'
          ? '#7dd3fc'
          : enemy.kind === 'fire-guardian'
            ? '#fb923c'
            : '#a3e635',
      isSpecial ? 30 : 8,
      50,
      200,
      3,
      5.5,
      0.45,
      isSpecial ? 'spark' : 'leaf',
    );
    if (isSpecial || enemy.kind === 'elite-venom') {
      this.particles.emitRing(
        enemy.x,
        enemy.y,
        enemy.kind === 'ice-guardian'
          ? '#38bdf8'
          : enemy.kind === 'fire-guardian'
            ? '#f97316'
            : enemy.kind === 'boss'
              ? '#fde047'
              : '#34d399',
        68,
        0.38,
      );
    }
    this.gems.push({
      id: this.nextId++,
      x: enemy.x,
      y: enemy.y,
      value: Math.round(enemy.xpValue * offBonus.xpMult),
      magnetized: false,
    });

    // Predator meat-hunt: defeated forest herbivores drop a carcass that takes time to feed on (with upset stomach risk)
    if (
      !byEnvironment &&
      (enemy.kind === 'forest-rabbit' || enemy.kind === 'moss-tortoise')
    ) {
      this.carcasses.push({
        id: this.nextId++,
        kind: enemy.kind,
        x: enemy.x,
        y: enemy.y,
        life: 14,
        maxLife: 14,
        eatProgress: 0,
      });
      this.spawnFloat(enemy.x, enemy.y - 22, '🍖 掉落獵物！靠近進食', '#fca5a5');
    }

    if (enemy.kind === 'ice-guardian' || enemy.kind === 'fire-guardian') {
      this.grantSpeciesLeapGene(enemy.biomeId, enemy.x, enemy.y, false);
      return;
    }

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
        this.victoryStyle = resolveBossVictoryStyle(getDominantPath(this.stats), 'kill');
        this.phase = 'victory';
        this.loop.setPaused(true);
        const summary = this.getSummary();
        this.callbacks.onRunFinished(summary);
        this.callbacks.onPhaseChange(this.phase, summary);
      } else {
        this.speciesLeapGenes += 1;
        this.levelCapNotified = false;
        const newCap = computeLevelCap(this.speciesLeapGenes, this.endlessMode);
        this.spawnFloat(
          enemy.x,
          enemy.y - 26,
          tier === 1
            ? `3:00 首領擊破！上限→Lv.${newCap}`
            : tier === 2
              ? `6:00 首領擊破！上限→Lv.${newCap}`
              : '無盡首領擊破！',
          '#fde047',
        );
        this.checkLevelUp();
      }
    }
  }

  /**
   * Resolves an active 3:00 / 6:00 / 9:00 Boss without requiring a DPS kill:
   * - 'endure': survived 60s under boss pressure (Defense/Agility/all paths)
   * - 'harmony': calmed via Forest resonance & allies (Forest peaceful path)
   */
  private resolveBossNonCombat(enemy: Enemy, enemyIndex: number, mode: 'endure' | 'harmony'): void {
    this.enemies.splice(enemyIndex, 1);
    this.bossTelegraphs = [];
    this.audio.playVictory();
    const tier = enemy.bossTier ?? 1;
    const healRatio = mode === 'harmony' ? 0.35 : 0.25;
    const heal = Math.round(this.stats.maxHp * healRatio);
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
    this.particles.emitRing(enemy.x, enemy.y, mode === 'harmony' ? '#86efac' : '#fde047', 88, 0.45);
    this.particles.emitBurst(
      enemy.x,
      enemy.y,
      mode === 'harmony' ? '#86efac' : '#7dd3fc',
      28,
      50,
      200,
      3,
      5.5,
      0.5,
      mode === 'harmony' ? 'leaf' : 'spark',
    );

    if (mode === 'harmony') {
      for (let k = 0; k < 2 && this.allies.length < 9; k++) {
        this.allies.push({
          id: this.nextId++,
          x: enemy.x + (k === 0 ? -24 : 24),
          y: enemy.y,
          radius: 13,
          damage: Math.round(this.stats.attack * 0.9),
          orbitAngle: k * Math.PI,
          attackCooldown: 0,
          life: 24,
          tint: '#86efac',
          elite: true,
        });
      }
    }

    if (tier === 3 && !this.bossDefeated) {
      this.bossDefeated = true;
      this.victoryStyle = resolveBossVictoryStyle(getDominantPath(this.stats), mode);
      this.phase = 'victory';
      this.loop.setPaused(true);
      const summary = this.getSummary();
      this.callbacks.onRunFinished(summary);
      this.callbacks.onPhaseChange(this.phase, summary);
      return;
    }

    this.speciesLeapGenes += 1;
    this.levelCapNotified = false;
    const newCap = computeLevelCap(this.speciesLeapGenes, this.endlessMode);
    this.spawnFloat(
      this.playerX,
      this.playerY - 34,
      mode === 'harmony'
        ? `🌿 森林共鳴安撫首領！上限→Lv.${newCap}`
        : `👑 成功撐過首領考驗！上限→Lv.${newCap}`,
      mode === 'harmony' ? '#86efac' : '#fde047',
      true,
    );
    this.checkLevelUp();
  }

  private applyDirectPlayerDamage(rawDamage: number): void {
    if (this.hitInvuln > 0) return;
    if (!this.debug.godMode) {
      const dodgeChance = computeAgilityDodgeChance(this.stats);
      if (dodgeChance > 0 && Math.random() < dodgeChance) {
        this.hitInvuln = 0.28;
        this.ecoStats.dodgeCount += 1;
        this.vitalityTimer = Math.max(this.vitalityTimer, 18);
        const dodgeBaseXp = computeAgilityGrazeXp(this.stats.pathPoints.agility, true);
        const gained = this.awardBehaviorXp('agility', dodgeBaseXp, 1.35);
        this.kineticCharge = Math.min(100, this.kineticCharge + 34);
        this.kineticSurgeTimer = Math.max(this.kineticSurgeTimer, 0.8);
        this.particles.emitRing(this.playerX, this.playerY, '#5eead4', 52, 0.3);
        this.spawnFloat(this.playerX, this.playerY - 24, `⚡ 閃避 +${gained} XP!`, '#5eead4');
        if (this.kineticCharge >= 100) {
          this.kineticCharge = 0;
          this.triggerKineticWindBlades();
        }
        return;
      }

      // Defense behavior progression: absorbing raw incoming damage (even through armor/shield!) grants Temper XP
      this.ecoStats.damageAbsorbed += rawDamage;
      this.haptics?.pulse('hit');
      const temperBaseXp = computeDefenseTakenXp(rawDamage, this.stats.pathPoints.defense);
      const temperXpGained = this.awardBehaviorXp('defense', temperBaseXp, 1.3);
      this.temperCharge = Math.min(
        100,
        this.temperCharge + (rawDamage / Math.max(60, this.stats.maxHp)) * 285,
      );

      const fortressDR = this.fortressTimer > 0 ? 0.52 : 0;
      const hpTierDR =
        getStatTier(this.stats, 'hp') >= 2 ? 0.16 : getStatTier(this.stats, 'hp') >= 1 ? 0.08 : 0;
      const effDefense = this.stats.defense * this.getDebuffMult('defense');
      const armorMit = effDefense / (effDefense + 40);
      const totalDR = Math.min(0.84, armorMit + hpTierDR + fortressDR);
      let dmg = Math.max(2, Math.round(rawDamage * (1 - totalDR)));

      if (this.barrierShield > 0) {
        const absorbed = Math.min(this.barrierShield, dmg);
        this.barrierShield -= absorbed;
        dmg -= absorbed;
        if (this.barrierShield <= 0) {
          this.audio.playShieldBreak();
          this.awardBehaviorXp('defense', 3, 1.1);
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
        this.spawnFloat(
          this.playerX,
          this.playerY - 22,
          `-${dmg} (鍛甲+${temperXpGained})`,
          '#fb7185',
        );
        // Defense safety valve: slow 30% recovery over 2s when defense >= 5 so tanking stays viable early
        if (this.stats.pathPoints.defense >= 5 && this.stats.hp > 0) {
          this.temperRegenTimer = 2.0;
          this.temperRegenRate = (dmg * 0.3) / 2.0;
        }
      } else if (temperXpGained > 0) {
        this.spawnFloat(this.playerX, this.playerY - 22, `🛡️ 格擋 +${temperXpGained} XP`, '#fde047');
      }

      if (this.temperCharge >= 100 && this.stats.hp > 0) {
        this.temperCharge = 0;
        this.triggerTemperedShockwave();
      }
    }

    this.hitInvuln = 0.55;

    // 30pt Friendship Apex: Elite Guardian Sacrifice saves from lethal hit once every 20s!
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
      this.spawnFloat(this.playerX, this.playerY - 36, '百獸護主！免死一次', '#a3e635');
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
    if (this.flightTimer > 0) {
      if (!attacker.pacified && this.grazeCooldown <= 0) {
        this.grazeCooldown = 0.9;
        this.ecoStats.dodgeCount += 1;
        const baseXp = computeAgilityGrazeXp(this.stats.pathPoints.agility, false);
        const gained = this.awardBehaviorXp('agility', baseXp, 1.2);
        this.spawnFloat(this.playerX, this.playerY - 26, `🪽 飛空閃避 +${gained} XP`, '#5eead4');
      }
      return;
    }
    if (this.hitInvuln > 0) return;
    if (attacker.pacified) return;

    const hostility = computeWildlifeHostility(this.stats.friendship);
    const effectiveDamage =
      attacker.kind === 'boss'
        ? attacker.damage
        : Math.max(2, Math.round(attacker.damage * hostility.damageMult));
    this.applyDirectPlayerDamage(effectiveDamage);

    const thorns = computeThornsDamage(effectiveDamage, this.stats, this.fortressTimer > 0);
    if (thorns > 0) {
      const defTier = getStatTier(this.stats, 'defense');
      const radius = defTier >= 2 ? 125 : 78;
      let hitCount = 0;
      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
        if (dist <= radius + e.radius) {
          this.damageEnemy(e, thorns, false);
          hitCount += 1;
          if (defTier >= 2 && e.kind !== 'boss') {
            const ang = Math.atan2(e.y - this.playerY, e.x - this.playerX);
            e.x += Math.cos(ang) * 32;
            e.y += Math.sin(ang) * 32;
          }
        }
      }
      if (hitCount > 0) {
        this.awardBehaviorXp('defense', 3, 1.0);
      }
      this.particles.emitBurst(this.playerX, this.playerY, '#f59e0b', 14, 60, 190, 2, 4.5, 0.35);
      this.spawnFloat(attacker.x, attacker.y - 20, `THORN ${thorns}`, '#fbbf24');
    }
  }

  private updateWorldInteractions(dt: number): void {
    const swarmEcoBoost = this.survivalTime >= 120 ? 1.45 : 1;
    const ecoRate = this.stats.ecoSpawnBonus * swarmEcoBoost;

    // 1. Tiered Forest Foraging (Berry 0+ -> Mushroom 10+ -> Fruit 20+ -> Nut 30+, regenerates over time)
    const forestPts = this.stats.pathPoints.forest;
    const regenRate = ecoRate * (1 + forestPts * 0.025);
    for (const fruit of this.fruits) {
      if (fruit.consumed) {
        if (fruit.respawnTimer > 0) {
          fruit.respawnTimer -= dt * regenRate;
          if (fruit.respawnTimer <= 0) {
            fruit.consumed = false;
            fruit.respawnTimer = 0;
          }
        }
        continue;
      }

      const reqForest = getRequiredForestPointsForFood(fruit.kind);
      if (forestPts < reqForest) continue;

      const nearFruit =
        this.flightTimer <= 0 && Math.hypot(this.playerX - fruit.x, this.playerY - fruit.y) <= 34;
      if (nearFruit) {
        const eatDur = computeFruitEatDuration(fruit.kind, forestPts);
        fruit.eatProgress = Math.min(1, (fruit.eatProgress ?? 0) + dt / eatDur);
        if (Math.random() < dt * 4) {
          this.particles.emitBurst(fruit.x, fruit.y, '#bef264', 1, 15, 45, 1.8, 3, 0.25, 'leaf');
        }
      } else if ((fruit.eatProgress ?? 0) > 0) {
        fruit.eatProgress = Math.max(0, (fruit.eatProgress ?? 0) - dt * 0.5);
      }

      if ((fruit.eatProgress ?? 0) >= 1) {
        fruit.eatProgress = 0;
        fruit.consumed = true;
        this.ecoStats.forageCount += 1;
        this.vitalityTimer = 22;
        this.shelterIdleTimer = 0;
        fruit.respawnTimer = 30;
        this.audio.playPickup('shield');

        const forestBonus = computeForestFruitBonus(forestPts, fruit.kind);
        const baseHealRatio =
          fruit.kind === 'nut'
            ? 0.4
            : fruit.kind === 'fruit'
              ? 0.32
              : fruit.kind === 'mushroom'
                ? 0.22
                : 0.12;
        const heal = Math.round(this.stats.maxHp * baseHealRatio * forestBonus.healMult);

        if (this.stats.hp < this.stats.maxHp) {
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
          this.particles.emitBurst(fruit.x, fruit.y, '#4ade80', 14, 50, 160, 2.5, 5, 0.4);
          this.spawnFloat(fruit.x, fruit.y - 18, `+${heal} HP`, '#4ade80');
        } else {
          const baseFrenzy = fruit.kind === 'nut' ? 6.0 : fruit.kind === 'berry' ? 3.0 : 4.5;
          const frenzyDur = Number((baseFrenzy * forestBonus.buffMult).toFixed(1));
          this.frenzyTimer = Math.max(this.frenzyTimer, frenzyDur);
          this.particles.emitBurst(fruit.x, fruit.y, '#fb923c', 18, 70, 210, 3, 5.5, 0.45);
          this.spawnFloat(fruit.x, fruit.y - 20, `飽食狂熱 ${frenzyDur}s!`, '#fb923c');
        }

        if (fruit.kind === 'mushroom') {
          this.stealthTimer = Math.max(this.stealthTimer, 3.5);
          this.spawnFloat(fruit.x, fruit.y - 34, '🍄 香菇孢子隱匿 3.5s!', '#c4b5fd');
        } else if (fruit.kind === 'fruit') {
          const bonusShield = Math.round(this.stats.maxHp * 0.14 * forestBonus.buffMult);
          this.barrierShield = Math.max(this.barrierShield, bonusShield);
          this.heatStunTimer = 0;
          this.chillSlowTimer = 0;
          this.stomachAcheTimer = 0;
          this.spawnFloat(fruit.x, fruit.y - 34, `🍎 鮮果護盾 +${bonusShield} & 淨化!`, '#fde047');
        } else if (fruit.kind === 'nut') {
          this.stats.maxHp += 6;
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 6);
          this.frenzyTimer = Math.max(this.frenzyTimer, Number((6.0 * forestBonus.buffMult).toFixed(1)));
          this.spawnFloat(fruit.x, fruit.y - 34, '🌰 古樹堅果 MaxHP +6!', '#fdba74');
        }

        // Grove Abundance mastery: foraging empowers allies & summons a Spirit Bee
        if (forestPts >= 10) {
          this.allyFrenzyTimer = Math.max(this.allyFrenzyTimer, 5.0);
          for (const ally of this.allies) {
            if (ally.life > 0) ally.life = Math.max(ally.life, 14);
          }
          if (this.allies.length < 10) {
            this.allies.push({
              id: this.nextId++,
              x: fruit.x,
              y: fruit.y,
              radius: 8,
              damage: Math.round(this.stats.attack * 0.24),
              orbitAngle: Math.random() * Math.PI * 2,
              attackCooldown: 0,
              life: 12,
              tint: '#bef264',
              elite: forestPts >= 30,
            });
          }
        }

        const gainedXp = this.awardBehaviorXp('forest', forestBonus.bonusXp, 1.3);
        this.spawnFloat(fruit.x, fruit.y - 48, `🌿 覓食 +${gainedXp} XP`, '#86efac');

        // Wild food poisoning risk (lowered by Forest mastery & Keen Nose >= 25)
        const poisonChance = computeFoodPoisonChance(
          'forage',
          fruit.kind,
          forestPts,
          this.stats.perception,
        );
        if (Math.random() < poisonChance) {
          this.stomachAcheTimer = Math.max(this.stomachAcheTimer, STOMACH_ACHE_DURATION);
          this.haptics?.pulse('hit');
          this.particles.emitBurst(this.playerX, this.playerY, '#84cc16', 14, 40, 120, 2.5, 4.5, 0.45);
          this.spawnFloat(this.playerX, this.playerY - 60, '🤢 吃壞肚子！緩速＋腹痛 5s', '#a3e635', true);
        }
      }
    }

    // 1b. Timed Predator Carcass Feeding (requires staying near hunted herbivore carcass; carries upset stomach risk)
    for (let i = this.carcasses.length - 1; i >= 0; i--) {
      const c = this.carcasses[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.carcasses.splice(i, 1);
        continue;
      }
      const nearCarcass =
        this.flightTimer <= 0 && Math.hypot(this.playerX - c.x, this.playerY - c.y) <= 34;
      if (nearCarcass) {
        const huntDur = computeHuntEatDuration(c.kind, this.stats.pathPoints.offense);
        c.eatProgress = Math.min(1, c.eatProgress + dt / huntDur);
        if (Math.random() < dt * 4) {
          this.particles.emitBurst(c.x, c.y, '#fca5a5', 1, 15, 45, 1.8, 3, 0.24);
        }
      } else if (c.eatProgress > 0) {
        c.eatProgress = Math.max(0, c.eatProgress - dt * 0.5);
      }
      if (c.eatProgress >= 1) {
        this.carcasses.splice(i, 1);
        const meatHeal = computeHerbivorePredatorHeal(c.kind, this.stats.maxHp);
        if (meatHeal > 0) {
          const effCap = Math.max(20, Math.round(this.stats.maxHp * this.getDebuffMult('hp')));
          this.stats.hp = Math.min(effCap, this.stats.hp + meatHeal);
          recordBehaviorAffinity(this.stats, 'offense', 4.5);
          this.vitalityTimer = 22;
          this.shelterIdleTimer = 0;
          this.audio.playPickup('shield');
          this.particles.emitBurst(c.x, c.y, '#f87171', 12, 40, 140, 2, 4.5, 0.35);
          this.spawnFloat(c.x, c.y - 22, `🍖 獵食完畢 +${meatHeal} HP`, '#fca5a5');
        }
        const poisonChance = computeFoodPoisonChance(
          'hunt',
          c.kind,
          this.stats.pathPoints.offense,
          this.stats.perception,
        );
        if (Math.random() < poisonChance) {
          this.stomachAcheTimer = Math.max(this.stomachAcheTimer, STOMACH_ACHE_DURATION);
          this.haptics?.pulse('hit');
          this.particles.emitBurst(this.playerX, this.playerY, '#84cc16', 14, 40, 120, 2.5, 4.5, 0.45);
          this.spawnFloat(this.playerX, this.playerY - 46, '🤢 吃壞肚子！生肉腹痛 5s', '#a3e635', true);
        }
      }
    }

    // 2. Owl (40s cycle -> Agility composite score governs capture probability)
    if (this.owl.active) {
      this.owl.bob += dt * 5;
      this.owl.life -= dt;
      if ((this.owl.fleeCooldown ?? 0) > 0) {
        this.owl.fleeCooldown = Math.max(0, (this.owl.fleeCooldown ?? 0) - dt);
      }
      if (this.owl.life <= 0) {
        this.owl.active = false;
      } else if (
        (this.owl.fleeCooldown ?? 0) <= 0 &&
        Math.hypot(this.playerX - this.owl.x, this.playerY - this.owl.y) <= 58
      ) {
        const captureChance = computeOwlCaptureChance(this.stats.pathPoints.agility);
        if (Math.random() < captureChance) {
          this.owl.active = false;
          this.audio.playVictory();
          this.particles.emitBurst(this.owl.x, this.owl.y, '#fde047', 26, 80, 260, 3, 6, 0.55);
          this.spawnFloat(this.owl.x, this.owl.y - 24, '🦉 捕獲成功！全圖磁鐵', '#fde047');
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
        } else {
          // Owl startled and flees to another great tree, dropping 2 consolation feather XP gems
          const otherTrees = this.greatTrees.filter(
            (t) => Math.hypot(t.x - this.owl.x, t.y - this.owl.y) > 160,
          );
          const nextTree =
            otherTrees.length > 0
              ? otherTrees[Math.floor(Math.random() * otherTrees.length)]
              : null;
          for (let i = 0; i < 2; i++) {
            this.gems.push({
              id: this.nextId++,
              x: this.owl.x + (i === 0 ? -14 : 14),
              y: this.owl.y,
              value: 8,
              magnetized: true,
            });
          }
          this.spawnFloat(this.owl.x, this.owl.y - 24, '🦉 貓頭鷹驚飛了！（提升敏增加捕獲率）', '#fef08a');
          if (nextTree) {
            this.owl.x = nextTree.x;
            this.owl.y = nextTree.y - 16;
            this.owl.fleeCooldown = 1.4;
          } else {
            this.owl.active = false;
          }
        }
      }
    } else {
      this.owlSpawnTimer -= dt * ecoRate;
      if (this.owlSpawnTimer <= 0 && this.greatTrees.length > 0) {
        this.owlSpawnTimer = 40;
        const tree = this.greatTrees[Math.floor(Math.random() * this.greatTrees.length)];
        this.owl = { active: true, x: tree.x, y: tree.y - 16, life: 26, bob: 0, fleeCooldown: 0 };
        this.spawnFloat(this.playerX, this.playerY - 36, '貓頭鷹現身！', '#fde047');
      }
    }

    // 3. Bushes (Lowered evade XP, stealth heal, Forest-scaled stealth duration, 3s Forage at Forest>=10, low-Forest Bee Sting!)
    const bushThreshold = getStatTier(this.stats, 'stealth') >= 1 ? 0.3 : 0.48;
    const forestPtsNow = this.stats.pathPoints.forest;
    let activeBush: MapBush | null = null;
    for (const b of this.bushes) {
      const dist = Math.hypot(this.playerX - b.x, this.playerY - b.y);
      if (dist <= b.radius) {
        activeBush = b;
      }
      if (
        this.flightTimer <= 0 &&
        b.ambush &&
        !b.ambush.triggered &&
        dist <= b.radius + 14
      ) {
        b.ambush.triggered = true;
        this.spawnAmbushEnemy(b.x, b.y, b.ambush);
      }
    }
    this.inBush = activeBush !== null && this.flightTimer <= 0;
    if (this.inBush && activeBush) {
      if (this.activeBushId !== activeBush.id) {
        this.activeBushId = activeBush.id;
        this.bushDwellTimer = 0;
        this.bushForageTimer = 0;
        this.bushAmbushGranted = false;

        // Low Forest (< 10pt) risk: Bee Sting lowers one of Offense's 3 stats for 12s!
        if (activeBush.stingCooldown <= 0 && !this.debug.godMode) {
          const stingChance = computeTerrainHazardChance(forestPtsNow);
          if (stingChance > 0 && Math.random() < stingChance) {
            activeBush.stingCooldown = 25;
            this.applyTerrainDebuff('bee-sting', 'offense');
          }
        }
      }

      this.bushDwellTimer += dt;
      // Count nearby CARNIVORE threats only (herbivores and pacified beasts never trigger bush evade XP)
      let nearbyCarnivores = 0;
      for (const e of this.enemies) {
        if (
          !e.pacified &&
          e.diet !== 'herbivore' &&
          !isHerbivoreKind(e.kind) &&
          Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 340
        ) {
          nearbyCarnivores += 1;
        }
      }

      if (this.bushDwellTimer >= bushThreshold && !this.bushAmbushGranted) {
        this.bushAmbushGranted = true;
        this.ambushStacks = 1;
        // Higher Forest composite points grant longer hiding/stealth & de-aggro duration!
        const hideDur = Math.max(
          computeDeaggroDuration(this.stats.stealth),
          computeBushHideDuration(forestPtsNow, this.stats.stealth),
        );
        this.stealthTimer = Math.max(this.stealthTimer, hideDur * 0.65);
        for (const e of this.enemies) {
          if (e.kind !== 'boss') {
            e.aggroLostTimer = Math.max(e.aggroLostTimer, hideDur);
          }
        }

        // Successful concealment heals a small amount of HP (30s per-bush cooldown)
        if (activeBush.healCooldown <= 0) {
          activeBush.healCooldown = 30;
          const effCap = Math.max(20, Math.round(this.stats.maxHp * this.getDebuffMult('hp')));
          const bushHeal = Math.max(5, Math.round(this.stats.maxHp * 0.05));
          this.stats.hp = Math.min(effCap, this.stats.hp + bushHeal);
          this.particles.emitBurst(this.playerX, this.playerY, '#4ade80', 8, 25, 95, 2, 3.8, 0.35, 'leaf');
          this.spawnFloat(
            this.playerX,
            this.playerY - 24,
            `🌿 隱蔽回血 +${bushHeal} (${hideDur.toFixed(1)}s)`,
            '#86efac',
          );
        } else {
          this.spawnFloat(this.playerX, this.playerY - 24, `伏擊就緒 (${hideDur.toFixed(1)}s)`, '#84cc16');
        }

        if (nearbyCarnivores > 0) {
          const evadeBase = computeForestBushEvadeXp(nearbyCarnivores, forestPtsNow);
          const gained = this.awardBehaviorXp('forest', evadeBase, 1.1);
          this.spawnFloat(this.playerX, this.playerY - 40, `🌿 躲避 +${gained}XP`, '#bef264');
        }
      }

      // Sustained hiding in bushes while carnivores prowl grants lowered periodic Forest XP (every 2.5s)
      if (nearbyCarnivores > 0) {
        this.bushHideXpTimer += dt;
        if (this.bushHideXpTimer >= 2.5) {
          this.bushHideXpTimer -= 2.5;
          const evadeBase = computeForestBushEvadeXp(nearbyCarnivores, forestPtsNow);
          const gained = this.awardBehaviorXp('forest', evadeBase, 1.1);
          this.ecoStats.bushEvades += 1;
          this.particles.emitBurst(this.playerX, this.playerY, '#86efac', 5, 22, 80, 1.8, 3.4, 0.3, 'leaf');
          this.spawnFloat(this.playerX, this.playerY - 34, `🌿 隱蔽避敵 +${gained}XP`, '#86efac');
        }
      } else {
        this.bushHideXpTimer = 0;
      }

      // Forest >= 10pt: dwelling inside a bush for 3.0s triggers "Foraging" (find wild fruit!)
      if (forestPtsNow >= 10 && activeBush.forageCooldown <= 0) {
        this.bushForageTimer += dt;
        if (this.bushForageTimer >= BUSH_FORAGE_DWELL_SECONDS) {
          this.bushForageTimer = 0;
          activeBush.forageCooldown = 30;
          const foundKind = pickBushForageFruit(forestPtsNow);
          const bonus = computeForestFruitBonus(forestPtsNow, foundKind);
          const baseHealRatio =
            foundKind === 'nut' ? 0.28 : foundKind === 'fruit' ? 0.22 : foundKind === 'mushroom' ? 0.16 : 0.1;
          const effCap = Math.max(20, Math.round(this.stats.maxHp * this.getDebuffMult('hp')));
          const heal = Math.max(6, Math.round(this.stats.maxHp * baseHealRatio * bonus.healMult));
          this.stats.hp = Math.min(effCap, this.stats.hp + heal);
          const xpGained = this.awardBehaviorXp('forest', Math.max(5, Math.round(bonus.bonusXp * 0.85)), 1.25);
          this.ecoStats.forageCount += 1;
          this.vitalityTimer = 22;
          this.shelterIdleTimer = 0;
          const fruitLabel =
            foundKind === 'nut' ? '🌰堅果' : foundKind === 'fruit' ? '🍎野果' : foundKind === 'mushroom' ? '🍄香菇' : '🫐漿果';
          this.audio.playPickup('shield');
          this.particles.emitBurst(this.playerX, this.playerY, '#a3e635', 14, 45, 145, 2.5, 4.8, 0.42, 'leaf');
          this.spawnFloat(
            this.playerX,
            this.playerY - 46,
            `🌿 採集成功！${fruitLabel} +${heal}HP +${xpGained}XP`,
            '#bef264',
          );
        }
      } else {
        this.bushForageTimer = 0;
      }
    } else {
      this.bushDwellTimer = 0;
      this.bushHideXpTimer = 0;
      this.bushForageTimer = 0;
      this.activeBushId = null;
      this.bushAmbushGranted = false;
    }

    // 4. Great Trees (High Agility -> Flight + 30s per-tree XP cooldown; Low Agility -> Falcon Pursuit!)
    const agiPtsNow = this.stats.pathPoints.agility;
    for (const t of this.greatTrees) {
      const dist = Math.hypot(this.playerX - t.x, this.playerY - t.y);
      if (
        this.flightTimer <= 0 &&
        t.ambush &&
        !t.ambush.triggered &&
        dist <= t.radius + 18
      ) {
        t.ambush.triggered = true;
        this.spawnAmbushEnemy(t.x, t.y, t.ambush);
      }
      // Low Agility (< 10pt) risk near Great Tree: Falcon Dive lowers one of Defense's 3 stats for 12s!
      if (
        this.flightTimer <= 0 &&
        dist <= t.radius + 14 &&
        t.falconCooldown <= 0 &&
        !this.debug.godMode
      ) {
        const falconChance = computeTerrainHazardChance(agiPtsNow);
        if (falconChance > 0 && Math.random() < falconChance) {
          t.falconCooldown = 25;
          this.particles.emitRing(t.x, t.y, '#fb923c', 58, 0.35);
          this.applyTerrainDebuff('falcon-dive', 'defense');
        }
      }
    }
    if (canTriggerTreeFlight(this.stats) && this.flightTimer <= 0 && this.flightCooldown <= 0) {
      const hitTree = this.greatTrees.find(
        (t) => Math.hypot(this.playerX - t.x, this.playerY - t.y) <= t.radius + 14,
      );
      if (hitTree) {
        const apexWings = hasApexWings(this.stats) || agiPtsNow >= 30;
        this.flightTimer = apexWings ? 6.0 : 4.2;
        this.flightCooldown = apexWings ? 3.5 : 6.5;
        this.audio.playSkill();
        this.particles.emitBurst(this.playerX, this.playerY, '#bef264', 18, 60, 180, 2.5, 5, 0.45);
        if (hitTree.xpCooldown <= 0) {
          hitTree.xpCooldown = GREAT_TREE_XP_COOLDOWN;
          hitTree.used = true;
          const treeXp = this.awardBehaviorXp('agility', computeGreatTreeFlightXp(agiPtsNow), 1.15);
          this.spawnFloat(
            this.playerX,
            this.playerY - 34,
            apexWings ? `🦅 皇翼飛空 6s +${treeXp}XP` : `🪽 展翅飛空 +${treeXp}XP`,
            '#38bdf8',
          );
        } else {
          this.spawnFloat(
            this.playerX,
            this.playerY - 34,
            apexWings ? '🦅 皇翼飛空 6s (此樹經驗冷卻中)' : '🪽 展翅飛空 (此樹經驗冷卻中)',
            '#7dd3fc',
          );
        }
      }
    }

    // 4b. Mossy Rock Caves (Climate/Lightning shelter; Defense>=10 -> 3s Dwelling heal+XP; Defense<10 -> Beast Attack!)
    const defPtsNow = this.stats.pathPoints.defense;
    let activeCave: MapCave | null = null;
    if (this.flightTimer <= 0) {
      for (const c of this.caves) {
        if (Math.hypot(this.playerX - c.x, this.playerY - c.y) <= c.radius) {
          activeCave = c;
          break;
        }
      }
    }
    this.inCave = activeCave !== null;
    if (this.inCave && activeCave) {
      if (this.activeCaveId !== activeCave.id) {
        this.activeCaveId = activeCave.id;
        this.caveDwellTimer = 0;

        // Low Defense (< 10pt) risk entering a cave: Cave Beast Attack lowers one of Agility's 3 stats for 12s!
        if (activeCave.hazardCooldown <= 0 && !this.debug.godMode) {
          const beastChance = computeTerrainHazardChance(defPtsNow);
          if (beastChance > 0 && Math.random() < beastChance) {
            activeCave.hazardCooldown = 25;
            this.applyTerrainDebuff('cave-beast', 'agility');
          }
        }
      }

      if (defPtsNow >= 10 && activeCave.dwellCooldown <= 0) {
        this.caveDwellTimer += dt;
        if (this.caveDwellTimer >= CAVE_DWELL_SECONDS) {
          this.caveDwellTimer = 0;
          activeCave.dwellCooldown = 30;
          const reward = computeCaveDwellReward(defPtsNow, this.stats.maxHp);
          const effCap = Math.max(20, Math.round(this.stats.maxHp * this.getDebuffMult('hp')));
          this.stats.hp = Math.min(effCap, this.stats.hp + reward.heal);
          const gainedXp = this.awardBehaviorXp('defense', reward.xp, 1.25);
          this.ecoStats.caveDwells += 1;
          this.vitalityTimer = 22;
          this.shelterIdleTimer = 0;
          this.audio.playPickup('shield');
          this.particles.emitBurst(this.playerX, this.playerY, '#fbbf24', 16, 45, 150, 2.5, 5, 0.45);
          this.spawnFloat(
            this.playerX,
            this.playerY - 40,
            `🪨 穴居休養 +${reward.heal}HP +${gainedXp}XP`,
            '#fde047',
          );
        }
      } else {
        this.caveDwellTimer = 0;
      }
    } else {
      this.caveDwellTimer = 0;
      this.activeCaveId = null;
    }

    // 5. Thorn & Rock Terrain Hazards (mitigated / negated by Defense composite score; tempers Defense XP!)
    this.hazardSlowFactor = 1;
    let touchingHazard = false;
    if (this.flightTimer <= 0) {
      const hazardMit = computeHazardMitigation(this.stats.pathPoints.defense);
      for (const h of this.hazards) {
        const dist = Math.hypot(this.playerX - h.x, this.playerY - h.y);
        if (dist <= h.radius + 10) {
          touchingHazard = true;
          if (!hazardMit.immune) {
            this.hazardSlowFactor = Math.min(this.hazardSlowFactor, hazardMit.slowFactor);
            if (this.hazardDamageCooldown <= 0 && !this.debug.godMode) {
              this.hazardDamageCooldown = 0.65;
              const baseDmg = h.kind === 'thorn' ? 15 : 12;
              const dmg = Math.max(1, Math.round(baseDmg * hazardMit.damageMult));
              this.applyDirectPlayerDamage(dmg);
              this.spawnFloat(
                this.playerX,
                this.playerY - 30,
                h.kind === 'thorn' ? `🌿 荊棘刺傷 -${dmg}` : `🪨 岩石擦傷 -${dmg}`,
                '#fca5a5',
              );
            }
          }
          // Defense Temper Loop: brushing through thorns/rocks tempers carapace for Defense XP (even when immune!)
          this.hazardTemperTimer += dt;
          if (this.hazardTemperTimer >= 1.2) {
            this.hazardTemperTimer -= 1.2;
            const gained = this.awardBehaviorXp('defense', 5, 1.15);
            if (gained > 0) {
              this.spawnFloat(this.playerX, this.playerY - 44, `🛡️ 磨甲 +${gained}XP`, '#fbbf24');
            }
          }
          break;
        }
      }
    }
    if (!touchingHazard) {
      this.hazardTemperTimer = 0;
    }

    // 6. Extreme Biomes (Icefield & Volcano): Spawn & Respawn Center Guardian for Repeatable Breakthroughs
    for (const biome of this.biomes) {
      if (biome.geneCollected) {
        if (biome.respawnTimer > 0) {
          biome.respawnTimer -= dt;
          if (biome.respawnTimer <= 0) {
            biome.geneCollected = false;
            biome.guardianSpawned = false;
            biome.respawnTimer = 0;
            this.spawnFloat(
              this.playerX,
              this.playerY - 40,
              biome.kind === 'icefield' ? '❄️ 冰原霸主再度甦醒！可再次突破' : '🌋 火山霸主再度甦醒！可再次突破',
              biome.kind === 'icefield' ? '#7dd3fc' : '#fb923c',
            );
          }
        }
        continue;
      }
      const distToCenter = Math.hypot(this.playerX - biome.x, this.playerY - biome.y);
      if (!biome.guardianSpawned && distToCenter <= biome.radius + 120) {
        biome.guardianSpawned = true;
        this.spawnBiomeGuardian(biome);
      }

      // Agility breakthrough: snatch Biome Gene Crystal directly via high Agility or Flight!
      if (canSnatchBiomeCrystal(this.stats, this.flightTimer > 0)) {
        const crystalDist = Math.hypot(this.playerX - biome.crystalX, this.playerY - biome.crystalY);
        if (crystalDist <= 42) {
          this.grantSpeciesLeapGene(biome.id, biome.crystalX, biome.crystalY, 'snatch');
          continue;
        }
      }

      // Defense breakthrough: endure harsh Icefield/Volcano outside caves to temper a Species Leap Gene!
      if (!this.inCave && canTemperBiomeGene(this.stats) && distToCenter <= biome.radius) {
        this.biomeTemperTimer += dt;
        if (Math.random() < dt * 3.5) {
          this.particles.emitBurst(this.playerX, this.playerY, '#fde047', 4, 25, 95, 2, 3.8, 0.3);
        }
        if (this.biomeTemperTimer >= BIOME_TEMPER_SECONDS) {
          this.biomeTemperTimer = 0;
          this.grantSpeciesLeapGene(biome.id, this.playerX, this.playerY, 'temper');
          continue;
        }
      }
    }
    if (this.currentBiome === 'forest' || this.inCave) {
      this.biomeTemperTimer = Math.max(0, this.biomeTemperTimer - dt * 0.6);
    }

    // Forest Friend recruitment check for Biome Guardians
    if (this.stats.friendship >= 28 || this.stats.pathPoints.forest >= 15) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.kind !== 'ice-guardian' && e.kind !== 'fire-guardian') continue;
        const dist = Math.hypot(this.playerX - e.x, this.playerY - e.y);
        const canDirectCharm = this.stats.friendship >= 55;
        const hpRatio = e.hp / Math.max(1, e.maxHp);
        if (dist <= 92 && (canDirectCharm || hpRatio <= 0.65)) {
          this.enemies.splice(i, 1);
          this.allies.push({
            id: this.nextId++,
            x: e.x,
            y: e.y,
            radius: 15,
            damage: Math.round(this.stats.attack * 1.1),
            orbitAngle: Math.random() * Math.PI * 2,
            attackCooldown: 0,
            life: -1,
            tint: e.kind === 'ice-guardian' ? '#38bdf8' : '#f97316',
            elite: true,
          });
          this.grantSpeciesLeapGene(e.biomeId, e.x, e.y, true);
        }
      }
    }

    // 7. Pure-Negative Human Hunter Patrol & Bear Trap Hazards (Untargetable, Zero XP / Zero Affinity)
    this.updateHunterAndTraps(dt);

    // 8. Environmental Sky Lightning Strikes (Impartial wilderness hazard, Perception extends warning!)
    this.updateLightningStrikes(dt);
  }

  /**
   * Applies damage from pure-negative human hazards (Hunter rifle shots & Bear Traps).
   * Strictly awards ZERO XP, ZERO behavior affinity, ZERO dodge/graze/temper charge, and ZERO thorns.
   */
  private applyPureNegativeHazardDamage(
    rawDamage: number,
    label: string,
    knockbackAng?: number,
    knockbackDist = 0,
    bypassMitigation = false,
  ): void {
    if (this.debug.godMode) {
      this.spawnFloat(this.playerX, this.playerY - 26, `${label}（無敵免疫）`, '#fca5a5');
      return;
    }

    let dmg: number;
    if (bypassMitigation) {
      dmg = Math.max(1, Math.round(rawDamage));
    } else {
      // Defense armor/fortress reduces up to 55% so human weapons remain threatening even to tanks
      const fortressDR = this.fortressTimer > 0 ? 0.25 : 0;
      const armorMit = (this.stats.defense / (this.stats.defense + 45)) * 0.55;
      const totalDR = Math.min(0.58, armorMit + fortressDR);
      dmg = Math.max(4, Math.round(rawDamage * (1 - totalDR)));

      if (this.barrierShield > 0) {
        const absorbed = Math.min(this.barrierShield, dmg);
        this.barrierShield -= absorbed;
        dmg -= absorbed;
        if (this.barrierShield <= 0) {
          this.audio.playShieldBreak();
        }
      }
    }

    if (knockbackAng !== undefined && knockbackDist > 0) {
      this.playerX += Math.cos(knockbackAng) * knockbackDist;
      this.playerY += Math.sin(knockbackAng) * knockbackDist;
    }

    if (dmg > 0) {
      this.stats.hp = Math.max(0, this.stats.hp - dmg);
      this.audio.playHit();
      this.shakeTimer = 0.22;
      this.spawnFloat(this.playerX, this.playerY - 24, `${label} -${dmg}`, '#ef4444');
    } else {
      this.spawnFloat(this.playerX, this.playerY - 24, `${label}（護盾抵擋）`, '#fca5a5');
    }

    this.hitInvuln = Math.max(this.hitInvuln, 0.35);

    // Preserve 30pt Friendship lethal-hit save if active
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
      this.spawnFloat(this.playerX, this.playerY - 36, '百獸護主！免死一次', '#a3e635');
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

  private updateHunterAndTraps(dt: number): void {
    const hasBoss = this.enemies.some((e) => e.kind === 'boss');
    const diff = getDifficultyConfig(this.difficulty);

    // 1. Forest Hunter Patrol Lifecycle (completely outside enemies[] -> unattackable & zero XP)
    if (this.hunter.active) {
      if (hasBoss || this.currentBiome !== 'forest') {
        this.hunter.active = false;
        this.hunterTargetEnemyId = null;
        this.hunterNextTimer = 32;
        this.hunterOmenAnnounced = false;
        this.spawnFloat(
          this.playerX,
          this.playerY - 38,
          hasBoss ? '🎯 獵人畏懼首領威壓撤離了' : '🎯 獵人未進入極端地帶',
          '#cbd5e1',
        );
      } else {
        this.hunter.life -= dt;
        if (this.hunter.life <= 0) {
          this.hunter.active = false;
          this.hunterTargetEnemyId = null;
          this.hunterNextTimer = 38 + Math.random() * 14;
          this.hunterOmenAnnounced = false;
          this.spawnFloat(this.playerX, this.playerY - 38, '🎯 獵人結束巡邏離開森林', '#cbd5e1');
        } else {
          const dx = this.playerX - this.hunter.x;
          const dy = this.playerY - this.hunter.y;
          const dist = Math.hypot(dx, dy) || 1;
          const angleToPlayer = Math.atan2(dy, dx);

          if (this.hunter.state === 'patrol') {
            // Stalk & strafe at medium-far range (235-295px)
            const targetDist = 250;
            const radialPush = dist > targetDist + 35 ? 1 : dist < targetDist - 35 ? -0.75 : 0;
            const strafeAngle = angleToPlayer + Math.PI * 0.5;
            const moveX = (dx / dist) * radialPush + Math.cos(strafeAngle) * 0.65;
            const moveY = (dy / dist) * radialPush + Math.sin(strafeAngle) * 0.65;
            const norm = Math.hypot(moveX, moveY) || 1;
            const spd = 112;
            const nextX = this.hunter.x + (moveX / norm) * spd * dt;
            const nextY = this.hunter.y + (moveY / norm) * spd * dt;
            if (getBiomeAt(nextX, nextY, this.biomes) === 'forest') {
              this.hunter.vx = (moveX / norm) * spd;
              this.hunter.vy = (moveY / norm) * spd;
              this.hunter.x = nextX;
              this.hunter.y = nextY;
              this.hunter.walkCycle += dt * 7.5;
            }
            this.hunter.aimAngle = angleToPlayer;

            // Periodically place a Bear Trap along the patrol trail (max 9 active)
            this.hunter.trapCooldown -= dt;
            if (this.hunter.trapCooldown <= 0 && this.bearTraps.length < 9) {
              this.hunter.trapCooldown = 4.6;
              this.bearTraps.push({
                id: this.nextId++,
                x: this.hunter.x,
                y: this.hunter.y + 8,
                radius: 17,
                life: 65,
                armed: true,
              });
              this.particles.emitBurst(this.hunter.x, this.hunter.y + 8, '#94a3b8', 8, 25, 80, 1.8, 3.5, 0.25);
              this.spawnFloat(this.hunter.x, this.hunter.y - 24, '🪤 設下捕獸夾', '#f87171');
            }

            // Transition to Sniper Aim: targets player if visible, or shoots wild monsters if player hides or beast approaches
            this.hunter.stateTimer -= dt;
            if (this.hunter.stateTimer <= 0) {
              const nearestBeast = this.findNearestEnemy(350, this.hunter.x, this.hunter.y);
              const beastDist = nearestBeast
                ? Math.hypot(nearestBeast.x - this.hunter.x, nearestBeast.y - this.hunter.y)
                : Infinity;
              const playerVisible =
                this.stealthTimer <= 0 && !this.inBush && !this.inCave && dist <= 390;

              // If player hides inside a cave nearby, Hunter sets a Bear Trap outside the cave mouth!
              if (
                this.inCave &&
                dist <= 230 &&
                this.hunter.trapCooldown <= 0 &&
                this.bearTraps.length < 9
              ) {
                this.hunter.trapCooldown = 6.5;
                const trapX = this.playerX - (dx / dist) * 58;
                const trapY = this.playerY - (dy / dist) * 58;
                this.bearTraps.push({
                  id: this.nextId++,
                  x: trapX,
                  y: trapY,
                  radius: 17,
                  life: 65,
                  armed: true,
                });
                this.particles.emitBurst(trapX, trapY, '#f87171', 8, 25, 80, 1.8, 3.5, 0.25);
                this.spawnFloat(trapX, trapY - 22, '🪤 獵人在洞口設伏！', '#f87171');
              }

              if (playerVisible && beastDist > 135) {
                this.hunterTargetEnemyId = null;
                this.hunter.state = 'aim';
                this.hunter.aimDuration = 1.35;
                this.hunter.stateTimer = 1.35;
                this.hunter.aimLocked = false;
                this.hunter.aimAngle = angleToPlayer;
                this.hunter.vx = 0;
                this.hunter.vy = 0;
                this.spawnFloat(
                  this.playerX,
                  this.playerY - 40,
                  '🎯 獵人架槍鎖定！快閃避或進草叢',
                  '#ef4444',
                );
              } else if (nearestBeast) {
                this.hunterTargetEnemyId = nearestBeast.id;
                this.hunter.state = 'aim';
                this.hunter.aimDuration = 1.15;
                this.hunter.stateTimer = 1.15;
                this.hunter.aimLocked = false;
                this.hunter.aimAngle = Math.atan2(
                  nearestBeast.y - this.hunter.y,
                  nearestBeast.x - this.hunter.x,
                );
                this.hunter.vx = 0;
                this.hunter.vy = 0;
                this.spawnFloat(this.hunter.x, this.hunter.y - 26, '🎯 獵人瞄準野怪！', '#fca5a5');
              }
            }
          } else if (this.hunter.state === 'aim') {
            const targetEnemy =
              this.hunterTargetEnemyId !== null
                ? this.enemies.find((e) => e.id === this.hunterTargetEnemyId) ?? null
                : null;

            if (this.hunterTargetEnemyId !== null && !targetEnemy) {
              // Targeted wild beast died before shot fired -> quickly resume patrol
              this.hunterTargetEnemyId = null;
              this.hunter.state = 'patrol';
              this.hunter.stateTimer = 0.8;
              this.hunter.aimLocked = false;
            } else if (this.hunterTargetEnemyId === null && (this.stealthTimer > 0 || this.inBush)) {
              // Entering stealth / hiding in bush immediately breaks Hunter's aim lock on player!
              this.hunter.state = 'patrol';
              this.hunter.stateTimer = 2.2;
              this.hunter.aimLocked = false;
              this.spawnFloat(this.playerX, this.playerY - 36, '🌿 隱匿脫離獵人鎖定！', '#86efac');
            } else {
              const desiredAngle = targetEnemy
                ? Math.atan2(targetEnemy.y - this.hunter.y, targetEnemy.x - this.hunter.x)
                : angleToPlayer;
              this.hunter.stateTimer -= dt;
              if (this.hunter.stateTimer > 0.35) {
                // Track target smoothly until final 0.35s sidestep window
                let diffAng = desiredAngle - this.hunter.aimAngle;
                while (diffAng > Math.PI) diffAng -= Math.PI * 2;
                while (diffAng < -Math.PI) diffAng += Math.PI * 2;
                this.hunter.aimAngle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diffAng));
              } else {
                this.hunter.aimLocked = true;
              }

              if (this.hunter.stateTimer <= 0) {
                // Fire high-velocity rifle slug (1020 px/s, 38% MaxHP damage — hits both player & wild monsters!)
                const shotAng = this.hunter.aimAngle;
                const bullet = computeHunterBulletStats(this.stats.maxHp, diff.enemyDamageMult);
                this.projectiles.push({
                  id: this.nextId++,
                  x: this.hunter.x + Math.cos(shotAng) * 20,
                  y: this.hunter.y + Math.sin(shotAng) * 20,
                  vx: Math.cos(shotAng) * bullet.speed,
                  vy: Math.sin(shotAng) * bullet.speed,
                  radius: 6,
                  damage: bullet.damage,
                  life: 1.25,
                  pierce: 0,
                  color: '#ef4444',
                  fromEnemy: true,
                  isHunterHazard: true,
                });
                this.audio.playHit();
                this.particles.emitBurst(
                  this.hunter.x + Math.cos(shotAng) * 22,
                  this.hunter.y + Math.sin(shotAng) * 22,
                  '#fef08a',
                  12,
                  60,
                  200,
                  2,
                  4.5,
                  0.25,
                );
                this.hunterTargetEnemyId = null;
                this.hunter.state = 'reload';
                this.hunter.stateTimer = 1.75;
                this.hunter.aimLocked = false;
              }
            }
          } else {
            // Reload cooldown before returning to patrol
            this.hunter.stateTimer -= dt;
            if (this.hunter.stateTimer <= 0) {
              this.hunter.state = 'patrol';
              this.hunter.stateTimer = 2.2;
            }
          }
        }
      }
    } else if (!hasBoss && this.currentBiome === 'forest' && this.survivalTime >= 15) {
      this.hunterNextTimer -= dt;
      const omenLead = computeHunterOmenLead(this.stats.perception);
      if (!this.hunterOmenAnnounced && this.hunterNextTimer <= omenLead && this.hunterNextTimer > 0) {
        this.hunterOmenAnnounced = true;
        this.spawnFloat(
          this.playerX,
          this.playerY - 42,
          `⚠️ 腳步聲逼近…${Math.ceil(this.hunterNextTimer)}s 後獵人巡邏森林！`,
          '#fca5a5',
        );
      }
      if (this.hunterNextTimer <= 0) {
        const spawnAng = Math.random() * Math.PI * 2;
        this.hunter = {
          active: true,
          x: this.playerX + Math.cos(spawnAng) * 330,
          y: this.playerY + Math.sin(spawnAng) * 330,
          vx: 0,
          vy: 0,
          state: 'patrol',
          life: 28,
          stateTimer: 1.9,
          aimAngle: spawnAng + Math.PI,
          aimDuration: 1.35,
          aimLocked: false,
          trapCooldown: 2.0,
          walkCycle: 0,
        };
        this.hunterTargetEnemyId = null;
        this.hunterOmenAnnounced = false;
        this.spawnFloat(
          this.playerX,
          this.playerY - 42,
          '🎯 人類獵人出沒！（無法攻擊・零經驗・請閃避）',
          '#ef4444',
        );
      }
    }

    // Periodically replenish wilderness bear traps in the forest so traps remain an ongoing threat
    if (!hasBoss && this.currentBiome === 'forest') {
      this.wildTrapRespawnTimer -= dt;
      if (this.wildTrapRespawnTimer <= 0) {
        this.wildTrapRespawnTimer = 18 + Math.random() * 6;
        if (this.bearTraps.length < 5) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 215 + Math.random() * 175;
          const tx = this.playerX + Math.cos(ang) * dist;
          const ty = this.playerY + Math.sin(ang) * dist;
          if (getBiomeAt(tx, ty, this.biomes) === 'forest') {
            this.bearTraps.push({
              id: this.nextId++,
              x: tx,
              y: ty,
              radius: 17,
              life: 70,
              armed: true,
            });
          }
        }
      }
    }

    // 2. Bear Traps: Player ground trigger & Wild Animal trigger (wild mob deaths drop XP!)
    for (let i = this.bearTraps.length - 1; i >= 0; i--) {
      const trap = this.bearTraps[i];
      trap.life -= dt;
      if (!trap.armed || trap.life <= 0) {
        this.bearTraps.splice(i, 1);
        continue;
      }

      // Ground player trigger (flying glides safely over bear traps)
      if (this.flightTimer <= 0) {
        const pDist = Math.hypot(this.playerX - trap.x, this.playerY - trap.y);
        if (pDist <= trap.radius + 11) {
          trap.armed = false;
          this.bearTraps.splice(i, 1);
          const trapDmg = Math.max(15, Math.round(this.stats.maxHp * 0.16));
          const snareDur = computeBearTrapSnareDuration(this.stats.pathPoints.defense);
          if (!this.debug.godMode) {
            this.trapSnareTimer = Math.max(this.trapSnareTimer, snareDur);
          }
          this.particles.emitBurst(trap.x, trap.y, '#94a3b8', 16, 60, 180, 2, 4.5, 0.35);
          this.applyPureNegativeHazardDamage(
            trapDmg,
            `🪤 捕獸夾定身${snareDur.toFixed(1)}s`,
          );
          continue;
        }
      }

      // Wild animals suffer snare + heavy damage from bear traps and drop XP if killed!
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (e.kind === 'boss' || e.kind === 'ice-guardian' || e.kind === 'fire-guardian') {
          continue;
        }
        const eDist = Math.hypot(e.x - trap.x, e.y - trap.y);
        if (eDist <= trap.radius + e.radius * 0.7) {
          trap.armed = false;
          this.bearTraps.splice(i, 1);
          const eDmg = Math.max(24, Math.round(e.maxHp * 0.52));
          e.hp -= eDmg;
          e.hitFlash = 0.25;
          e.snareTimer = Math.max(e.snareTimer ?? 0, 1.6);
          e.aggroLostTimer = Math.max(e.aggroLostTimer, 2.0);
          if (e.sleepTimer) e.sleepTimer = 0;
          this.particles.emitBurst(trap.x, trap.y, '#cbd5e1', 12, 40, 140, 2, 4, 0.3);
          this.spawnFloat(e.x, e.y - 18, `🪤 野怪中夾定身 -${eDmg}`, '#cbd5e1');
          if (e.hp <= 0) {
            this.handleEnemyKilled(e, true);
            this.enemies.splice(j, 1);
          }
          break;
        }
      }
    }
  }

  private updateLightningStrikes(dt: number): void {
    const effWeather = this.getEffectiveWeather();
    const isHarsh =
      effWeather === 'extreme-cold' ||
      effWeather === 'extreme-heat' ||
      effWeather === 'cold' ||
      effWeather === 'heat';

    this.nextLightningTimer -= dt;
    if (this.nextLightningTimer <= 0) {
      const interval = computeLightningIntervalRange(isHarsh);
      this.nextLightningTimer =
        interval.min + Math.random() * (interval.max - interval.min);
      const boltCount = isHarsh
        ? Math.random() < 0.5
          ? 2
          : 1
        : Math.random() < 0.25
          ? 2
          : 1;
      const warnDur = computeLightningWarningDuration(this.stats.perception);

      for (let k = 0; k < boltCount; k++) {
        let lx: number;
        let ly: number;
        if (k === 0) {
          // Primary bolt targets near the player's vicinity (45-165px) so it demands active dodging
          const ang = this.facingAngle + (Math.random() - 0.5) * 1.9;
          const dist = 45 + Math.random() * 120;
          lx = this.playerX + Math.cos(ang) * dist;
          ly = this.playerY + Math.sin(ang) * dist;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const dist = 95 + Math.random() * 135;
          lx = this.playerX + Math.cos(ang) * dist;
          ly = this.playerY + Math.sin(ang) * dist;
        }
        const strikeDur = warnDur + k * 0.16;
        this.lightningStrikes.push({
          id: this.nextId++,
          x: lx,
          y: ly,
          radius: 54 + Math.round(Math.random() * 10),
          timer: strikeDur,
          duration: strikeDur,
          struck: false,
          flashLife: 0,
        });
      }
      this.spawnFloat(
        this.playerX,
        this.playerY - 46,
        isHarsh ? '⚡ 暴風落雷逼近！快離開電圈' : '⚡ 高空落雷預警！',
        '#7dd3fc',
      );
    }

    for (let i = this.lightningStrikes.length - 1; i >= 0; i--) {
      const s = this.lightningStrikes[i];
      if (!s.struck) {
        s.timer -= dt;
        if (s.timer <= 0) {
          s.struck = true;
          s.flashLife = 0.45;
          this.shakeTimer = Math.max(this.shakeTimer, 0.26);
          this.audio.playHit();
          this.particles.emitRing(s.x, s.y, '#7dd3fc', s.radius, 0.36);
          this.particles.emitBurst(s.x, s.y, '#fef08a', 20, 70, 240, 2.5, 5.5, 0.42, 'spark');

          // Player shock check: Caves completely shelter the player from sky lightning!
          const pDist = Math.hypot(this.playerX - s.x, this.playerY - s.y);
          if (pDist <= s.radius + 10) {
            if (this.inCave) {
              this.spawnFloat(this.playerX, this.playerY - 28, '🪨 岩洞抵擋雷擊！', '#fde047');
            } else {
              const shockDmg = computeLightningDamage(this.stats.maxHp);
              if (!this.debug.godMode) {
                this.heatStunTimer = Math.max(this.heatStunTimer, 0.45);
              }
              this.applyPureNegativeHazardDamage(
                shockDmg,
                '⚡ 遭到雷擊(-50%血量)',
                undefined,
                0,
                true,
              );
            }
          }

          // Impartial wilderness hazard: wild monsters also lose 50% Max HP & drop XP if slain!
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (Math.hypot(e.x - s.x, e.y - s.y) <= s.radius + e.radius) {
              const eDmg = e.kind === 'boss' ? 180 : computeLightningDamage(e.maxHp);
              e.hp -= eDmg;
              e.hitFlash = 1;
              if (e.kind !== 'boss') {
                e.stunTimer = Math.max(e.stunTimer ?? 0, 0.6);
              }
              if (e.sleepTimer) e.sleepTimer = 0;
              this.spawnFloat(e.x, e.y - 18, `⚡ 雷擊 -${eDmg}`, '#7dd3fc');
              if (e.hp <= 0) {
                this.handleEnemyKilled(e, true);
                this.enemies.splice(j, 1);
              }
            }
          }
        }
      } else {
        s.flashLife -= dt;
        if (s.flashLife <= 0) {
          this.lightningStrikes.splice(i, 1);
        }
      }
    }
  }

  private spawnAmbushEnemy(x: number, y: number, ambush: AmbushEncounter): void {
    const diff = getDifficultyConfig(this.difficulty);
    const hostility = computeWildlifeHostility(this.stats.friendship);
    const pacified = Math.random() > hostility.aggroChance;
    const tierScale = ambush.tier === 3 ? 1.85 : ambush.tier === 2 ? 1.35 : 1.0;
    const baseHp = ambush.kind === 'beetle-brute' ? 95 : ambush.kind === 'hornet' ? 42 : 34;
    const hp = Math.round(baseHp * tierScale * diff.enemyHpMult);
    const speed = ambush.kind === 'hornet' ? 142 : ambush.kind === 'beetle-brute' ? 86 : 104;
    const radius = ambush.kind === 'beetle-brute' ? 21 : ambush.kind === 'hornet' ? 13 : 14;
    const dmg = Math.round((ambush.kind === 'beetle-brute' ? 20 : 13) * tierScale * diff.enemyDamageMult);

    this.enemies.push({
      id: this.nextId++,
      kind: ambush.kind,
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 16,
      vx: 0,
      vy: 0,
      radius,
      hp,
      maxHp: hp,
      speed: speed * diff.enemySpeedMult,
      damage: dmg,
      xpValue: ambush.tier * 10,
      hitFlash: 0,
      wobble: 0,
      markedTimer: 0,
      vulnerableTimer: 0,
      aggroLostTimer: 0,
      shootTimer: 1.8,
      pacified,
    });
    this.particles.emitBurst(x, y, pacified ? '#86efac' : '#fb7185', 14, 50, 170, 2.5, 5, 0.35, 'leaf');
    this.spawnFloat(
      x,
      y - 28,
      pacified ? '💚 友善動物無視了你' : `⚠️ Lv.${ambush.tier} 伏擊突襲！`,
      pacified ? '#86efac' : '#fb7185',
      !pacified,
    );
  }

  private spawnBiomeGuardian(biome: MapBiomeZone): void {
    const diff = getDifficultyConfig(this.difficulty);
    const isIce = biome.kind === 'icefield';
    const hp = Math.round(680 * diff.bossHpMult * (1 + this.speciesLeapGenes * 0.18));
    this.audio.playBossSpawn();
    this.enemies.push({
      id: this.nextId++,
      kind: isIce ? 'ice-guardian' : 'fire-guardian',
      x: biome.x,
      y: biome.y,
      vx: 0,
      vy: 0,
      radius: 30,
      hp,
      maxHp: hp,
      speed: 78 * diff.enemySpeedMult,
      damage: Math.round(24 * diff.enemyDamageMult),
      xpValue: 55,
      hitFlash: 0,
      wobble: 0,
      markedTimer: 0,
      vulnerableTimer: 0,
      aggroLostTimer: 0,
      shootTimer: 2.2,
      biomeId: biome.id,
    });
    this.spawnFloat(
      biome.x,
      biome.y - 44,
      isIce ? '❄️ 冰原霸主・猛獁霜獸現身！' : '🌋 火山霸主・熔岩巨蠍現身！',
      isIce ? '#7dd3fc' : '#fb923c',
      true,
    );
  }

  private grantSpeciesLeapGene(
    biomeId: string | undefined,
    x: number,
    y: number,
    source: boolean | 'combat' | 'recruit' | 'snatch' | 'temper',
  ): void {
    const biome = this.biomes.find((b) => b.id === biomeId);
    if (biome && biome.geneCollected) return;
    if (biome) {
      biome.geneCollected = true;
      biome.respawnTimer = 85;
    }

    this.speciesLeapGenes += 1;
    this.levelCapNotified = false;
    const newCap = computeLevelCap(this.speciesLeapGenes, this.endlessMode);
    this.audio.playVictory();
    this.particles.emitRing(x, y, '#f472b6', 96, 0.55);
    this.particles.emitBurst(x, y, '#fde047', 30, 80, 260, 3, 6, 0.55, 'spark');

    const heal = Math.round(this.stats.maxHp * 0.35);
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
    const boostStat = pickGeneLeapStat(this.stats);
    addStatPoints(this.stats, boostStat, 5);
    this.syncPermanentAllies();

    const mode = source === true ? 'recruit' : source === false ? 'combat' : source;
    const msg =
      mode === 'recruit'
        ? `🧬 收編霸主！物種躍進基因（上限 Lv.${newCap}）`
        : mode === 'snatch'
          ? `⚡ 疾風掠奪極境結晶！（上限 Lv.${newCap}）`
          : mode === 'temper'
            ? `🛡️ 極境抗壓領悟基因！（上限 Lv.${newCap}）`
            : `🧬 獲得物種躍進基因！（上限 Lv.${newCap}）`;

    this.spawnFloat(x, y - 38, msg, '#f472b6', true);
    this.checkLevelUp();
  }

  private checkLevelUp(): void {
    const needed = xpForNextLevel(this.level);
    if (this.xp < needed) return;

    const cap = computeLevelCap(this.speciesLeapGenes, this.endlessMode);
    if (this.level >= cap) {
      this.xp = needed;
      if (!this.levelCapNotified) {
        this.levelCapNotified = true;
        this.spawnFloat(
          this.playerX,
          this.playerY - 40,
          `🔒 已達 Lv.${cap} 上限！擊敗冰原/火山霸主或首領突破`,
          '#f472b6',
          true,
        );
      }
      return;
    }

    this.xp -= needed;
    this.level += 1;

    const weatherHint =
      this.getEffectiveWeather() !== 'normal'
        ? this.getEffectiveWeather()
        : this.getForecastState().forecastWeather;
    const choices = rollEvolutionChoices(this.stats, Math.random, weatherHint);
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
    const spawnDist = Math.max(this.width, this.height) * 0.62;

    const count =
      this.survivalTime < 35
        ? 1
        : this.survivalTime < 60
          ? Math.random() < 0.55
            ? 1
            : 2
          : this.survivalTime < 120
            ? 2 + (Math.random() < 0.4 ? 1 : 0)
            : 2 + Math.floor(Math.random() * 3);

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const roll = Math.random();
      let kind: EnemyKind = 'mite';
      if (roll < 0.32) {
        // Peaceful herbivores (flee from threats, drop XP on kill)
        kind = Math.random() < 0.55 ? 'forest-rabbit' : 'moss-tortoise';
      } else if (this.survivalTime >= 60) {
        if (roll < 0.5) kind = 'beetle-brute';
        else if (roll < 0.78) kind = 'hornet';
      } else if (roll < 0.48 && this.survivalTime >= 25) {
        kind = 'hornet';
      }

      const sx = this.playerX + Math.cos(ang) * spawnDist;
      const sy = this.playerY + Math.sin(ang) * spawnDist;
      this.enemies.push(this.createWildCreature(kind, sx, sy));
    }
  }

  private spawnEliteVenomBeetle(): void {
    const diff = getDifficultyConfig(this.difficulty);
    this.audio.playBossSpawn();
    const ang = -Math.PI / 4;
    const spawnDist = Math.min(this.width, this.height) * 0.48;
    const hp = Math.round(420 * diff.bossHpMult);
    this.enemies.push({
      id: this.nextId++,
      kind: 'elite-venom',
      x: this.playerX + Math.cos(ang) * spawnDist,
      y: this.playerY + Math.sin(ang) * spawnDist,
      vx: 0,
      vy: 0,
      radius: 27,
      hp,
      maxHp: hp,
      speed: 86 * diff.enemySpeedMult,
      damage: Math.round(20 * diff.enemyDamageMult),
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
        this.particles.emitBurst(c.x, c.y, '#fde047', 22, 70, 240, 3.5, 6, 0.55, 'spark');
        this.particles.emitRing(c.x, c.y, '#fde047', 60, 0.38);
        this.spawnFloat(c.x, c.y - 24, `基因躍遷 +10！`, '#fde047', true);
      }
    }
  }

  private updateBossTelegraphs(dt: number): void {
    const diff = getDifficultyConfig(this.difficulty);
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
            this.applyDirectPlayerDamage(
              Math.round((tg.bossTier === 3 ? 42 : 32) * diff.enemyDamageMult),
            );
          }
        }
      } else if (tg.kind === 'cone') {
        this.particles.emitBurst(
          tg.x + Math.cos(tg.angle) * 90,
          tg.y + Math.sin(tg.angle) * 90,
          '#ef4444',
          22,
          80,
          260,
          3.5,
          6,
          0.45,
          'spark',
        );
        if (this.flightTimer <= 0) {
          const dx = this.playerX - tg.x;
          const dy = this.playerY - tg.y;
          const dist = Math.hypot(dx, dy);
          let diffAng = Math.abs(Math.atan2(dy, dx) - tg.angle);
          if (diffAng > Math.PI) diffAng = Math.PI * 2 - diffAng;
          if (dist <= tg.length + 12 && diffAng <= tg.width) {
            this.applyDirectPlayerDamage(Math.round(36 * diff.enemyDamageMult));
          }
        }
      } else if (tg.kind === 'ring') {
        // Radial poison/thorn nova + projectile ring (projectiles hit airborne too!)
        const boltCount = tg.bossTier === 3 ? 12 : 10;
        const boltColor = tg.bossTier === 3 ? '#f59e0b' : '#a855f7';
        this.particles.emitBurst(tg.x, tg.y, boltColor, 24, 90, 280, 3.5, 6, 0.5, 'spark');
        this.particles.emitRing(tg.x, tg.y, boltColor, tg.length, 0.36);
        for (let b = 0; b < boltCount; b++) {
          const a = (b * Math.PI * 2) / boltCount + tg.angle;
          this.projectiles.push({
            id: this.nextId++,
            x: tg.x,
            y: tg.y,
            vx: Math.cos(a) * 235,
            vy: Math.sin(a) * 235,
            radius: 5.5,
            damage: Math.round((tg.bossTier === 3 ? 26 : 20) * diff.enemyDamageMult),
            life: 2.2,
            pierce: 0,
            color: boltColor,
            fromEnemy: true,
          });
        }
        if (this.flightTimer <= 0 && Math.hypot(this.playerX - tg.x, this.playerY - tg.y) <= tg.length) {
          this.applyDirectPlayerDamage(
            Math.round((tg.bossTier === 3 ? 38 : 30) * diff.enemyDamageMult),
          );
        }
      } else if (tg.kind === 'cross') {
        // 9:00 Boss Cross Fissure (two perpendicular corridors centered on boss)
        this.particles.emitBurst(tg.x, tg.y, '#ef4444', 28, 100, 300, 3.5, 6.5, 0.5, 'spark');
        this.particles.emitRing(tg.x, tg.y, '#f59e0b', 90, 0.36);
        if (this.flightTimer <= 0) {
          const rx = this.playerX - tg.x;
          const ry = this.playerY - tg.y;
          const u = Math.abs(rx * Math.cos(tg.angle) + ry * Math.sin(tg.angle));
          const v = Math.abs(-rx * Math.sin(tg.angle) + ry * Math.cos(tg.angle));
          const halfW = tg.width * 0.5 + 12;
          const hitArmA = u <= tg.length && v <= halfW;
          const hitArmB = v <= tg.length && u <= halfW;
          if (hitArmA || hitArmB) {
            this.applyDirectPlayerDamage(Math.round(44 * diff.enemyDamageMult));
          }
        }
      }
    }
  }

  private spawnBoss(tier: BossTier): void {
    const diff = getDifficultyConfig(this.difficulty);
    this.audio.playBossSpawn();
    this.haptics?.pulse('boss');
    const ang = -Math.PI / 2;
    const spawnDist = this.height * 0.42;
    const endlessScale = this.endlessMode
      ? 1 + Math.max(0, this.survivalTime - FINAL_BOSS_TIME_SECONDS) / 150
      : 1;
    const maxHp = computeBossMaxHp(tier, this.level, diff.bossHpMult, endlessScale);
    const radius = tier === 1 ? 38 : tier === 2 ? 40 : 46;
    const speed = (tier === 1 ? 78 : tier === 2 ? 88 : 74) * diff.enemySpeedMult;
    const damage = tier === 1 ? 24 : tier === 2 ? 30 : 38;

    this.bossPatternStep = 0;
    this.bossSkillTimer = 2.6 / diff.bossCadenceMult;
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
      damage: Math.round(damage * endlessScale * diff.enemyDamageMult),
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
    this.spawnFloat(this.playerX, this.playerY - 46, label, '#fbbf24', true);
  }

  private findNearestEnemy(
    maxRange: number,
    fromX = this.playerX,
    fromY = this.playerY,
    filter?: (enemy: Enemy) => boolean,
  ): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (filter && !filter(e)) continue;
      const d = Math.hypot(e.x - fromX, e.y - fromY);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private spawnFloat(x: number, y: number, text: string, color: string, isCrit = false): void {
    this.floatingNums.push({ x, y, text, color, life: 0.7, maxLife: 0.7, isCrit });
  }

  private render(): void {
    const cap = computeLevelCap(this.speciesLeapGenes, this.endlessMode);
    this.renderer.render(this.ctx, {
      width: this.width,
      height: this.height,
      cameraZoom: this.cameraZoom,
      visionClearRadius: this.visionClearRadius,
      visionFogAlpha: this.visionFogAlpha,
      flightBlend: this.flightBlend,
      shakeTimer: this.shakeTimer,
      phase: this.phase,
      survivalTime: this.survivalTime,
      weather: this.getEffectiveWeather(),
      nightFactor: this.displayNightFactor,
      biome: this.currentBiome,
      heatStunTimer: this.heatStunTimer,
      chillSlowTimer: this.chillSlowTimer,
      trapSnareTimer: this.trapSnareTimer,
      stomachAcheTimer: this.stomachAcheTimer,
      levelAtCap: this.level >= cap,
      playerX: this.playerX,
      playerY: this.playerY,
      facingAngle: this.facingAngle,
      walkCycle: this.walkCycle,
      hitInvuln: this.hitInvuln,
      stealthTimer: this.stealthTimer,
      fortressTimer: this.fortressTimer,
      frenzyTimer: this.frenzyTimer,
      flightTimer: this.flightTimer,
      barrierShield: this.barrierShield,
      ambushStacks: this.ambushStacks,
      inBush: this.inBush,
      inCave: this.inCave,
      bushForageProgress: Math.min(1, this.bushForageTimer / BUSH_FORAGE_DWELL_SECONDS),
      caveDwellProgress: Math.min(1, this.caveDwellTimer / CAVE_DWELL_SECONDS),
      stats: this.stats,
      debug: this.debug,
      bushes: this.bushes,
      greatTrees: this.greatTrees,
      caves: this.caves,
      fruits: this.fruits,
      carcasses: this.carcasses,
      hazards: this.hazards,
      bearTraps: this.bearTraps,
      biomes: this.biomes,
      owl: this.owl,
      hunter: this.hunter,
      enemies: this.enemies,
      allies: this.allies,
      mossDecoys: this.mossDecoys,
      lightningStrikes: this.lightningStrikes,
      projectiles: this.projectiles,
      gems: this.gems,
      pathChests: this.pathChests,
      bossTelegraphs: this.bossTelegraphs,
      slashes: this.slashes,
      afterimages: this.afterimages,
      floatingNums: this.floatingNums,
      particles: this.particles,
      joystickVisual: this.joystick.getVisualState(),
    });
  }
}
