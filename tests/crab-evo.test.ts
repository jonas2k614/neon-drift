import { describe, expect, it } from 'vitest';
import { computeJoystickVector } from '../src/engine';
import { DIFFICULTY_ORDER, getDifficultyConfig, isValidDifficulty } from '../src/games/crab-evo/difficulty';
import {
  addStatPoints,
  applyEvolutionCard,
  computeActiveSkillCooldown,
  computeEnemyDetectRadius,
  computeEnemyTrackingSpeedFactor,
  computeOverdriveDamageMult,
  computePermanentAllyCap,
  computeThornsDamage,
  createBaseCrabStats,
  estimateBuildBalance,
  getDominantPath,
  getSecondaryPath,
  getStatTier,
  hasApexWings,
  hasInsectWings,
  hasSynergy,
  pickGeneLeapStat,
  rollEvolutionChoices,
  xpForNextLevel,
} from '../src/games/crab-evo/evolution';
import { renderForestKingGuideHtml } from '../src/games/crab-evo/guide';
import { computeEdgeArrow, generateForestWorld } from '../src/games/crab-evo/world';

describe('VirtualJoystick math', () => {
  it('returns zero inside deadzone and clamps magnitude to 1 outside maxRadius', () => {
    const inside = computeJoystickVector(3, 2, 50, 0.15);
    expect(inside.magnitude).toBe(0);
    const far = computeJoystickVector(120, 0, 50, 0.15);
    expect(far.magnitude).toBeCloseTo(1, 5);
    expect(far.x).toBeCloseTo(1, 5);
  });
});

describe('Forest King: 12-Stat Organic Evolution (15/30/45+ Tiers)', () => {
  it('drafts ONLY basic stat cards and environment cards (no path cards)', () => {
    const stats = createBaseCrabStats();
    const choices = rollEvolutionChoices(stats, () => 0.35);
    expect(choices).toHaveLength(3);
    for (const c of choices) {
      expect(c.id.startsWith('path-')).toBe(false);
    }
    expect(choices[2].slot).toBe('eco');
  });

  it('awakens organs at 15 pts and Apex Metamorphosis at 30 pts independently of primary path', () => {
    const stats = createBaseCrabStats();
    // Primary Offense (20 pts)
    addStatPoints(stats, 'attack', 20);
    expect(getDominantPath(stats)).toBe('offense');
    expect(getStatTier(stats, 'attack')).toBe(1);

    // Cross-path Defense -> 15 pts unlocks leather thorns!
    expect(computeThornsDamage(20, stats, false)).toBe(0);
    addStatPoints(stats, 'defense', 15);
    expect(getStatTier(stats, 'defense')).toBe(1);
    expect(computeThornsDamage(20, stats, false)).toBeGreaterThan(0);

    // Cross-path Move Speed -> 15 pts unlocks Insect Wings, 30 pts unlocks Apex Wings!
    expect(hasInsectWings(stats)).toBe(false);
    addStatPoints(stats, 'moveSpeed', 15);
    expect(hasInsectWings(stats)).toBe(true);
    expect(hasApexWings(stats)).toBe(false);
    addStatPoints(stats, 'moveSpeed', 15);
    expect(hasApexWings(stats)).toBe(true);

    // Friendship 15 -> 2 beetles, 30 -> 4 elite beetles
    addStatPoints(stats, 'friendship', 15);
    expect(computePermanentAllyCap(stats)).toBe(2);
    addStatPoints(stats, 'friendship', 15);
    expect(computePermanentAllyCap(stats)).toBe(4);
  });

  it('unlocks APEX active skill at 30 primary pts, Overdrive at 45/60+, and single synergy', () => {
    const stats = createBaseCrabStats();
    addStatPoints(stats, 'attack', 15);
    addStatPoints(stats, 'defense', 10);
    expect(getDominantPath(stats)).toBe('offense');
    expect(getSecondaryPath(stats)).toBe('defense');
    expect(stats.activeSynergy).toBe('heavy-beetle');
    expect(hasSynergy(stats, 'heavy-beetle')).toBe(true);
    expect(stats.isApexSkill).toBe(false);

    // Push Offense to 30 -> APEX Active Skill (-20% CD)
    addStatPoints(stats, 'crit', 15);
    expect(stats.pathPoints.offense).toBe(30);
    expect(stats.isApexSkill).toBe(true);
    expect(computeActiveSkillCooldown(stats, 6.5)).toBeLessThan(6.5);

    // Push Offense to 60 -> 2 Overdrive stacks (+24% dmg)
    addStatPoints(stats, 'lifesteal', 30);
    expect(stats.overdriveStacks).toBe(2);
    expect(computeOverdriveDamageMult(stats)).toBeCloseTo(1.24, 2);
  });

  it('stealth slows enemy tracking speed and shrinks detection radius; Gene Leap picks closest milestone', () => {
    expect(computeEnemyTrackingSpeedFactor(80)).toBeLessThan(computeEnemyTrackingSpeedFactor(5));
    expect(computeEnemyDetectRadius(80)).toBeLessThan(computeEnemyDetectRadius(5));

    const s = createBaseCrabStats();
    addStatPoints(s, 'attack', 5);
    addStatPoints(s, 'moveSpeed', 10); // only 5 away from 15!
    expect(pickGeneLeapStat(s)).toBe('moveSpeed');
    expect(xpForNextLevel(6)).toBeGreaterThan(xpForNextLevel(1));
  });

  it('keeps all 4 stat-driven paths within a balanced DPS/EHP band at 3:00 Boss stage', () => {
    const builds: Record<string, string[]> = {
      offense: ['stat-attack', 'stat-attack', 'stat-attack', 'stat-crit', 'stat-lifesteal', 'stat-attackSpeed'],
      defense: ['stat-defense', 'stat-defense', 'stat-defense', 'stat-hp', 'stat-shieldRate', 'stat-attack'],
      agility: ['stat-attackRange', 'stat-attackRange', 'stat-attackRange', 'stat-attackSpeed', 'stat-moveSpeed', 'stat-attack'],
      forest: ['stat-friendship', 'stat-friendship', 'stat-friendship', 'stat-stealth', 'stat-regen', 'stat-attack'],
    };

    const results = Object.fromEntries(
      Object.entries(builds).map(([name, cards]) => {
        const s = createBaseCrabStats();
        for (const id of cards) applyEvolutionCard(s, id);
        return [name, estimateBuildBalance(s)];
      }),
    );

    const combatDps = [results.offense.dps, results.defense.dps, results.agility.dps];
    expect(Math.max(...combatDps) / Math.min(...combatDps)).toBeLessThanOrEqual(1.9);
    for (const dps of combatDps) {
      expect(dps).toBeGreaterThanOrEqual(50);
      expect(dps).toBeLessThanOrEqual(190);
    }
    // Forest is intentionally a low-DPS pacifist/control path (relies on hypnosis, taming, decoys & calming)
    expect(results.forest.dps).toBeLessThan(results.offense.dps);
    expect(results.defense.ehp).toBeGreaterThan(results.offense.ehp * 1.45);
  });
});

describe('Forest King World & Game Guide', () => {
  it('generates forest landmarks and clamps off-screen owl arrow', () => {
    const world = generateForestWorld();
    expect(world.bushes.length).toBeGreaterThan(10);
    expect(world.greatTrees.length).toBeGreaterThan(5);
    expect(world.fruits.length).toBeGreaterThan(5);

    expect(computeEdgeArrow(20, 20, 0, 0, 400, 800, 1).visible).toBe(false);
    const offScreen = computeEdgeArrow(900, 0, 0, 0, 400, 800, 0.75, 34);
    expect(offScreen.visible).toBe(true);
    expect(offScreen.screenX).toBeCloseTo(400 - 34, 1);
  });

  it('renders bilingual Game Guide documenting 15/30/40pt Pure Mastery & Hybrid tiers', () => {
    const zh = renderForestKingGuideHtml('zh-TW');
    const en = renderForestKingGuideHtml('en');
    expect(zh).toContain('林間原初幼體');
    expect(zh).toContain('純血專精進化');
    expect(zh).toContain('雙路線融合亞種');
    expect(zh).toContain('長鬃劍齒豹');
    expect(zh).toContain('鱗甲劍齒貓');
    expect(zh).toContain('基因躍遷箱');
    expect(en).toContain('Pure Mastery');
    expect(en).toContain('Dual-Path Hybrid');
    expect(en).toContain('Apex Metamorphosis');
  });

  it('selects organ active skills dynamically by highest stat in primary & resonance paths', async () => {
    const { getDominantStatInPath } = await import('../src/games/crab-evo/evolution');
    const s = createBaseCrabStats();
    // Offense highest stat: lifesteal -> Crimson Maw (血顎噬咬)
    addStatPoints(s, 'attack', 5);
    addStatPoints(s, 'lifesteal', 10);
    expect(getDominantStatInPath(s, 'offense')).toBe('lifesteal');

    // Crit overtakes lifesteal -> Claw Flurry (狂爪連斬)
    addStatPoints(s, 'crit', 15);
    expect(getDominantStatInPath(s, 'offense')).toBe('crit');

    // Resonance secondary path (Agility): moveSpeed highest -> Winged Updraft (皇翼升空)
    addStatPoints(s, 'moveSpeed', 10);
    expect(getSecondaryPath(s)).toBe('agility');
    expect(s.activeSynergy).toBe('mantis-raid');
    expect(getDominantStatInPath(s, 'agility')).toBe('moveSpeed');
  });

  it('scales organ active skill power by both route total and governing stat score, with unbiased Slot 1 draft', async () => {
    const { computeOrganSkillPower } = await import('../src/games/crab-evo/evolution');
    const s = createBaseCrabStats();
    addStatPoints(s, 'attackRange', 10);
    const p1 = computeOrganSkillPower(s, 'attackRange', false);

    // Adding sibling stat in same route (Agility) increases route total -> stronger skill
    addStatPoints(s, 'moveSpeed', 10);
    const p2 = computeOrganSkillPower(s, 'attackRange', false);
    expect(p2).toBeGreaterThan(p1);

    // Adding governing stat itself (attackRange) increases power even more
    addStatPoints(s, 'attackRange', 10);
    const p3 = computeOrganSkillPower(s, 'attackRange', false);
    expect(p3).toBeGreaterThan(p2);

    // Unbiased Slot 1 draft can draw non-primary/secondary paths (e.g. rng = 0 -> stat-attack while primary is agility)
    const choices = rollEvolutionChoices(s, () => 0);
    expect(choices[0].path).toBe('offense');
  });

  it('enforces mutual exclusion between Offense/Forest and Defense/Agility when forming resonance', async () => {
    const { arePathsMutuallyExclusive } = await import('../src/games/crab-evo/evolution');
    expect(arePathsMutuallyExclusive('offense', 'forest')).toBe(true);
    expect(arePathsMutuallyExclusive('forest', 'offense')).toBe(true);
    expect(arePathsMutuallyExclusive('defense', 'agility')).toBe(true);
    expect(arePathsMutuallyExclusive('agility', 'defense')).toBe(true);
    expect(arePathsMutuallyExclusive('offense', 'defense')).toBe(false);
    expect(arePathsMutuallyExclusive('agility', 'forest')).toBe(false);

    // Offense + Forest -> NO resonance
    const ofStats = createBaseCrabStats();
    addStatPoints(ofStats, 'attack', 20);
    addStatPoints(ofStats, 'friendship', 15);
    expect(ofStats.activeSynergy).toBeNull();

    // Defense + Agility -> NO resonance
    const daStats = createBaseCrabStats();
    addStatPoints(daStats, 'defense', 20);
    addStatPoints(daStats, 'moveSpeed', 15);
    expect(daStats.activeSynergy).toBeNull();

    // Compatible pair: Agility + Forest -> phantom-swarm
    const afStats = createBaseCrabStats();
    addStatPoints(afStats, 'moveSpeed', 20);
    addStatPoints(afStats, 'friendship', 15);
    expect(afStats.activeSynergy).toBe('phantom-swarm');
    expect(afStats.fusionSkill).toBeNull(); // 20 + 15 = 35 < 40

    // Push combined Primary + Secondary to 40 -> Fusion Skill unlocks!
    addStatPoints(afStats, 'attackSpeed', 5);
    expect(afStats.fusionSkill).toBe('phantom-swarm');

    // Mutually exclusive pair NEVER unlocks Fusion Skill even at 50 combined pts
    addStatPoints(ofStats, 'attack', 15); // Offense 35 + Forest 15 = 50
    expect(ofStats.fusionSkill).toBeNull();
  });

  it('starts as undefined proto-organism and evolves into path-specific species at 10 pts', async () => {
    const { getCreatureForm } = await import('../src/games/crab-evo/evolution');
    const s = createBaseCrabStats();
    expect(getCreatureForm(s)).toBe('proto');

    addStatPoints(s, 'stealth', 5);
    expect(getCreatureForm(s)).toBe('proto'); // still < 10 pts

    addStatPoints(s, 'friendship', 5); // Forest reaches 10 pts
    expect(getCreatureForm(s)).toBe('forest-spirit');

    const off = createBaseCrabStats();
    addStatPoints(off, 'attack', 10);
    expect(getCreatureForm(off)).toBe('stag-crab');

    const def = createBaseCrabStats();
    addStatPoints(def, 'defense', 10);
    expect(getCreatureForm(def)).toBe('armored-beetle');

    const agi = createBaseCrabStats();
    addStatPoints(agi, 'moveSpeed', 10);
    expect(getCreatureForm(agi)).toBe('swift-mantis');
  });

  it('initializes single-use flags on fruits/greatTrees and renders Pause Evolution Status Panel', async () => {
    const { renderPauseEvolutionPanelHtml } = await import('../src/games/crab-evo/guide');
    const world = generateForestWorld();
    expect(world.fruits.every((f) => f.consumed === false)).toBe(true);
    expect(world.greatTrees.every((t) => t.used === false)).toBe(true);
    expect(world.hazards.length).toBeGreaterThan(0);
    expect(world.biomes.map((b) => b.kind)).toEqual(['icefield', 'volcano']);
    expect(world.bushes.some((b) => b.ambush !== undefined)).toBe(true);
    expect(world.greatTrees.some((t) => t.ambush !== undefined)).toBe(true);

    const mockSummary = {
      difficulty: 'normal' as const,
      survivalTime: 90,
      kills: 42,
      level: 8,
      levelCap: 12,
      speciesLeapGenes: 0,
      dominantPath: 'offense' as const,
      secondaryPath: 'defense' as const,
      activeSynergy: 'heavy-beetle' as const,
      fusionSkill: null,
      creatureForm: 'stag-crab' as const,
      isApexSkill: false,
      overdriveStacks: 0,
      bossDefeated: false,
      endlessMode: false,
      hp: 150,
      maxHp: 180,
      barrierShield: 0,
      xp: 10,
      xpNeeded: 50,
      skillCooldown: 0,
      skillMaxCooldown: 6.5,
      primarySkillStat: 'attack' as const,
      secondarySkillStat: 'defense' as const,
      secondarySkillCooldown: 0,
      secondarySkillMaxCooldown: 8,
      stealthTimer: 0,
      fortressTimer: 0,
      frenzyTimer: 0,
      flightTimer: 0,
      ambushStacks: 0,
      hasWings: false,
      bossHpRatio: null,
      activeBossTier: null,
      weather: 'cold' as const,
      weatherTimer: 12,
      forecastWeather: null,
      forecastCountdown: 0,
      biome: 'forest' as const,
      nightFactor: 0,
      heatStunTimer: 0,
      chillSlowTimer: 0,
      coldAdapt: 25,
      heatAdapt: 50,
      vision: 40,
      perception: 40,
      pathPoints: { offense: 20, defense: 15, agility: 5, forest: 0 },
      statPoints: {
        attack: 15,
        lifesteal: 5,
        crit: 0,
        hp: 0,
        defense: 15,
        shieldRate: 0,
        attackSpeed: 5,
        moveSpeed: 0,
        attackRange: 0,
        stealth: 0,
        friendship: 0,
        regen: 0,
      },
    };
    const html = renderPauseEvolutionPanelHtml(mockSummary, 'zh-TW');
    expect(html).toContain('劍齒山貓');
    expect(html).toContain('赤紋山貓');
    expect(html).toContain('40/40');
    expect(html).toContain('✓ 15 破甲追擊');
    expect(html).toContain('互斥');
    expect(html).toContain('毛皮 25 · 汗腺 50');
    expect(html).toContain('Lv.8/12');
  });

  it('upgrades Fur/Sweat, Vision (day & night), Perception (forecast & ambush tiers), Biomes, Level Cap, and 4-path environment bonuses', async () => {
    const {
      computeForestFruitBonus,
      computeHazardMitigation,
      computeLevelCap,
      computeNightFactor,
      computeOffenseKillBonus,
      computeOwlCaptureChance,
      computePerceptionRange,
      computeVisionClarity,
      computeWeatherForecastLead,
      computeWeatherPenaltyFactor,
    } = await import('../src/games/crab-evo/evolution');
    const { getBiomeAt } = await import('../src/games/crab-evo/world');

    const s = createBaseCrabStats();
    expect(s.coldAdapt).toBe(0);
    expect(s.heatAdapt).toBe(0);
    expect(s.vision).toBe(0);
    expect(s.perception).toBe(0);

    const baseColdPenalty = computeWeatherPenaltyFactor(s.coldAdapt);
    const baseHeatPenalty = computeWeatherPenaltyFactor(s.heatAdapt);
    const baseDayVision = computeVisionClarity(s.vision, false, 0);
    const baseNightVision = computeVisionClarity(s.vision, false, 1);
    expect(baseNightVision.clearRadius).toBeLessThan(baseDayVision.clearRadius);
    expect(computeNightFactor(20)).toBe(0);
    expect(computeNightFactor(65)).toBe(1);

    const basePerc = computePerceptionRange(s.perception);
    expect(basePerc.maxAmbushDetectTier).toBe(0);
    expect(computeWeatherForecastLead(0)).toBe(15);

    expect(applyEvolutionCard(s, 'eco-fur')).toBe(true);
    expect(applyEvolutionCard(s, 'eco-sweat')).toBe(true);
    expect(applyEvolutionCard(s, 'eco-vision')).toBe(true);
    expect(applyEvolutionCard(s, 'eco-perception')).toBe(true);
    expect(applyEvolutionCard(s, 'eco-perception')).toBe(true);

    expect(computeWeatherPenaltyFactor(s.coldAdapt)).toBeLessThan(baseColdPenalty);
    expect(computeWeatherPenaltyFactor(s.heatAdapt)).toBeLessThan(baseHeatPenalty);
    expect(computeVisionClarity(s.vision, false, 0).clearRadius).toBeGreaterThan(baseDayVision.clearRadius);
    expect(computeVisionClarity(s.vision, false, 0).fogAlpha).toBeLessThan(baseDayVision.fogAlpha);

    const upgradedPerc = computePerceptionRange(s.perception);
    expect(upgradedPerc.dangerRange).toBeGreaterThan(basePerc.dangerRange);
    expect(upgradedPerc.detectRegularThreats).toBe(true);
    expect(upgradedPerc.maxAmbushDetectTier).toBe(2);
    expect(upgradedPerc.forecastLeadSeconds).toBeGreaterThan(15);

    // Level cap & Biomes
    expect(computeLevelCap(0, false)).toBe(12);
    expect(computeLevelCap(1, false)).toBe(18);
    expect(computeLevelCap(2, false)).toBe(24);
    expect(computeLevelCap(0, true)).toBe(999);
    const world = generateForestWorld();
    expect(getBiomeAt(0, 0, world.biomes)).toBe('forest');
    expect(getBiomeAt(world.biomes[0].x, world.biomes[0].y, world.biomes)).toBe('icefield');
    expect(getBiomeAt(world.biomes[1].x, world.biomes[1].y, world.biomes)).toBe('volcano');

    // 4-path environment synergies & Forest foraging / Friendship hostility
    const { computeWildlifeHostility, getRequiredForestPointsForFood } = await import(
      '../src/games/crab-evo/evolution'
    );
    expect(computeOwlCaptureChance(35)).toBeGreaterThan(computeOwlCaptureChance(0));
    expect(getRequiredForestPointsForFood('berry')).toBe(0);
    expect(getRequiredForestPointsForFood('mushroom')).toBe(10);
    expect(getRequiredForestPointsForFood('fruit')).toBe(20);
    expect(getRequiredForestPointsForFood('nut')).toBe(30);
    expect(computeForestFruitBonus(0, 'berry').bonusXp).toBe(16);
    expect(computeForestFruitBonus(30, 'nut').bonusXp).toBeGreaterThan(
      computeForestFruitBonus(30, 'mushroom').bonusXp,
    );

    const lowHostility = computeWildlifeHostility(0);
    const highHostility = computeWildlifeHostility(80);
    expect(highHostility.damageMult).toBeLessThan(lowHostility.damageMult);
    expect(highHostility.aggroChance).toBeLessThan(lowHostility.aggroChance);
    expect(highHostility.peacefulRecruitChance).toBeGreaterThan(0);
    expect(lowHostility.peacefulRecruitChance).toBe(0);

    expect(computeHazardMitigation(0).immune).toBe(false);
    expect(computeHazardMitigation(20).immune).toBe(true);
    expect(computeOffenseKillBonus(20).xpMult).toBeGreaterThan(1);
    expect(computeOffenseKillBonus(20).huntBuffDuration).toBeGreaterThan(0);
  });

  it('scales difficulty presets monotonically and validates difficulty ids', () => {
    expect(DIFFICULTY_ORDER).toEqual(['relaxed', 'normal', 'hard', 'king']);
    const configs = DIFFICULTY_ORDER.map((id) => getDifficultyConfig(id));

    for (let i = 1; i < configs.length; i++) {
      expect(configs[i].enemyHpMult).toBeGreaterThan(configs[i - 1].enemyHpMult);
      expect(configs[i].bossHpMult).toBeGreaterThan(configs[i - 1].bossHpMult);
      expect(configs[i].enemyDamageMult).toBeGreaterThan(configs[i - 1].enemyDamageMult);
      expect(configs[i].spawnRateMult).toBeGreaterThan(configs[i - 1].spawnRateMult);
    }

    expect(getDifficultyConfig('relaxed').xpGainMult).toBeGreaterThan(
      getDifficultyConfig('normal').xpGainMult,
    );
    expect(isValidDifficulty('king')).toBe(true);
    expect(isValidDifficulty('unknown')).toBe(false);
  });

  it('renders live Playtest Mode inspector with creature form, active skills, awakened organs, upgrade diff, and tools', async () => {
    const { renderPlaytestHudHtml } = await import('../src/games/crab-evo/guide');
    const summary = {
      difficulty: 'normal' as const,
      survivalTime: 120,
      kills: 50,
      level: 10,
      levelCap: 12,
      speciesLeapGenes: 0,
      dominantPath: 'agility' as const,
      secondaryPath: 'forest' as const,
      activeSynergy: 'phantom-swarm' as const,
      fusionSkill: null,
      creatureForm: 'swift-mantis' as const,
      isApexSkill: false,
      overdriveStacks: 0,
      bossDefeated: false,
      endlessMode: false,
      hp: 120,
      maxHp: 120,
      barrierShield: 0,
      xp: 0,
      xpNeeded: 80,
      skillCooldown: 0,
      skillMaxCooldown: 6.5,
      primarySkillStat: 'attackRange' as const,
      secondarySkillStat: 'friendship' as const,
      secondarySkillCooldown: 0,
      secondarySkillMaxCooldown: 8,
      stealthTimer: 0,
      fortressTimer: 0,
      frenzyTimer: 0,
      flightTimer: 0,
      ambushStacks: 0,
      hasWings: true,
      bossHpRatio: null,
      activeBossTier: null,
      weather: 'normal' as const,
      weatherTimer: 0,
      forecastWeather: null,
      forecastCountdown: 0,
      biome: 'forest' as const,
      nightFactor: 0,
      heatStunTimer: 0,
      chillSlowTimer: 0,
      coldAdapt: 25,
      heatAdapt: 25,
      vision: 25,
      perception: 25,
      dominantAffinity: 'agility' as const,
      behaviorXpBreakdown: { offense: 12, defense: 5, agility: 88, forest: 20 },
      kineticCharge: 65,
      pathPoints: { offense: 0, defense: 0, agility: 30, forest: 15 },
      statPoints: {
        attack: 0,
        lifesteal: 0,
        crit: 0,
        hp: 0,
        defense: 0,
        shieldRate: 0,
        attackSpeed: 0,
        moveSpeed: 15,
        attackRange: 15,
        stealth: 0,
        friendship: 15,
        regen: 0,
      },
      lastUpgrade: {
        cardId: 'stat-attackRange',
        formChanged: true,
        prevForm: 'proto' as const,
        nextForm: 'swift-mantis' as const,
        primarySkillChanged: true,
        primarySkillStat: 'attackRange' as const,
        secondarySkillStat: 'friendship' as const,
        unlockedTier1: ['attackRange' as const],
        unlockedTier2: [],
        unlockedSynergy: null,
        unlockedFusion: null,
        unlockedApex: false,
      },
    };
    const html = renderPlaytestHudHtml(summary, 'zh-TW', true, false);
    expect(html).toContain('風翼飛鼯');
    expect(html).toContain('長尾風鼯');
    expect(html).toContain('疾行傾向');
    expect(html).toContain('行為XP');
    expect(html).toContain('動能65%');
    expect(html).toContain('萬針齊射');
    expect(html).toContain('森靈呼喚');
    expect(html).toContain('🆕');
    expect(html).toContain('✓自動毒針');
    expect(html).toContain('❄️冰原');
    expect(html).toContain('🌙日夜');
  });

  it('computes 4-path behavior XP, biases Slot 1 via behavior affinity, and balances XP/min across all 4 paths', async () => {
    const {
      computeAgilityDodgeChance,
      computeAgilityGrazeXp,
      computeAgilityMoveXp,
      computeDefenseTakenXp,
      computeOffenseDamageXp,
      getDominantBehaviorAffinity,
      recordBehaviorAffinity,
      simulatePathXpPerMinute,
    } = await import('../src/games/crab-evo/evolution');

    // 1. Individual behavior XP calculators scale cleanly with path investment
    expect(computeOffenseDamageXp(100, 0)).toBeGreaterThan(0);
    expect(computeOffenseDamageXp(100, 25)).toBeGreaterThan(computeOffenseDamageXp(100, 0));

    expect(computeDefenseTakenXp(20, 0)).toBeGreaterThan(0);
    expect(computeDefenseTakenXp(20, 25)).toBeGreaterThan(computeDefenseTakenXp(20, 0));

    const groundMoveXp = computeAgilityMoveXp(1, 0);
    const highAgiMoveXp = computeAgilityMoveXp(1, 30);
    expect(groundMoveXp).toBeGreaterThan(0);
    expect(highAgiMoveXp).toBeGreaterThan(groundMoveXp);
    expect(computeAgilityGrazeXp(15, true)).toBeGreaterThan(computeAgilityGrazeXp(15, false));
    const baseStats = createBaseCrabStats();
    expect(computeAgilityDodgeChance(baseStats)).toBeGreaterThanOrEqual(0.05);
    addStatPoints(baseStats, 'moveSpeed', 30);
    expect(computeAgilityDodgeChance(baseStats)).toBeGreaterThan(0.12);

    // 2. Soft-guided behavior-affinity draft weighting on Slot 1
    const s = createBaseCrabStats();
    expect(getDominantBehaviorAffinity(s)).toBeNull();
    recordBehaviorAffinity(s, 'forest', 10);
    expect(getDominantBehaviorAffinity(s)).toBeNull(); // still below threshold 15
    recordBehaviorAffinity(s, 'forest', 25);
    expect(getDominantBehaviorAffinity(s)).toBe('forest');

    let forestSlot1Hits = 0;
    const trials = 200;
    for (let i = 0; i < trials; i++) {
      const r = (i + 0.5) / trials;
      let step = 0;
      const choices = rollEvolutionChoices(s, () => (step++ === 0 ? r : 0.5));
      if (choices[0].path === 'forest') forestSlot1Hits += 1;
      expect(choices[1].path).not.toBe(choices[0].path);
    }
    // With 3.2x weighting on forest (3 cards * 3.2 = 9.6 vs 9 * 1 = 9 -> ~51.6% share)
    expect(forestSlot1Hits / trials).toBeGreaterThan(0.45);
    expect(forestSlot1Hits / trials).toBeLessThan(0.65);

    // 3. Cross-path XP/min balance parity at early (0), mid (15), and apex (30) stages
    const paths = ['offense', 'defense', 'agility', 'forest'] as const;
    for (const pts of [0, 15, 30]) {
      const xpRates = paths.map((p) => simulatePathXpPerMinute(p, pts));
      const ratio = Math.max(...xpRates) / Math.min(...xpRates);
      expect(ratio).toBeLessThanOrEqual(1.15);
      for (const rate of xpRates) {
        expect(rate).toBeGreaterThanOrEqual(125);
      }
    }
  });

  it('defines complete Scheme 1 Forest species (10/15/30/40pt Pure Mastery), hybrid subspecies, and environmental organ visual references', async () => {
    const {
      ENV_ORGAN_VISUALS,
      HYBRID_SPECIES_CATALOG,
      SPECIES_CATALOG,
      getSpeciesStage,
    } = await import('../src/games/crab-evo/species');

    expect(Object.keys(SPECIES_CATALOG)).toEqual([
      'proto',
      'stag-crab',
      'armored-beetle',
      'swift-mantis',
      'forest-spirit',
    ]);
    expect(SPECIES_CATALOG['stag-crab'].speciesZh).toBe('劍齒山貓');
    expect(SPECIES_CATALOG['armored-beetle'].speciesZh).toBe('岩甲穿山甲');
    expect(SPECIES_CATALOG['swift-mantis'].speciesZh).toBe('風翼飛鼯');
    expect(SPECIES_CATALOG['forest-spirit'].speciesZh).toBe('林間角鹿');

    expect(getSpeciesStage('stag-crab', 10, false).nameZh).toBe('幼山貓');
    expect(getSpeciesStage('stag-crab', 15, false).nameZh).toBe('赤紋山貓');
    expect(getSpeciesStage('stag-crab', 30, false).nameZh).toBe('劍齒山貓');
    expect(getSpeciesStage('stag-crab', 40, false).nameZh).toBe('劍齒山貓');
    expect(getSpeciesStage('stag-crab', 40, true).nameZh).toBe('長鬃劍齒豹');
    expect(getSpeciesStage('armored-beetle', 40, true).nameZh).toBe('玄岩巨穿山甲');
    expect(getSpeciesStage('swift-mantis', 40, true).nameZh).toBe('四翼冠飛鼯');
    expect(getSpeciesStage('forest-spirit', 40, true).nameZh).toBe('共生古樹鹿');

    expect(Object.keys(HYBRID_SPECIES_CATALOG)).toEqual([
      'heavy-beetle',
      'mantis-raid',
      'thorn-symbiosis',
      'phantom-swarm',
    ]);
    expect(HYBRID_SPECIES_CATALOG['heavy-beetle'].speciesZh).toBe('鱗甲劍齒貓');
    expect(HYBRID_SPECIES_CATALOG['mantis-raid'].speciesZh).toBe('翼膜飛貓');
    expect(HYBRID_SPECIES_CATALOG['thorn-symbiosis'].speciesZh).toBe('荊花苔甲獸');
    expect(HYBRID_SPECIES_CATALOG['phantom-swarm'].speciesZh).toBe('葉翼角鹿');
    expect(ENV_ORGAN_VISUALS.map((o) => o.id)).toEqual(['fur', 'sweat', 'vision', 'perception']);
  });

  it('branches 40pt evolution into Pure Mastery (>=70% primary share) vs Dual Fusion (<70% share)', async () => {
    const {
      computeActiveSkillCooldown,
      computeAgilityDodgeChance,
      computeOrganSkillPower,
      computePermanentAllyCap,
      computePrimaryPathShare,
    } = await import('../src/games/crab-evo/evolution');

    // Pure 40/0 single-path -> Pure Mastery (100% >= 70%), no hybrid fusion
    const pureOff = createBaseCrabStats();
    addStatPoints(pureOff, 'attack', 20);
    addStatPoints(pureOff, 'crit', 10);
    addStatPoints(pureOff, 'lifesteal', 10);
    expect(computePrimaryPathShare(pureOff.primaryPath, pureOff.pathPoints)).toBe(1);
    expect(pureOff.pureMasteryPath).toBe('offense');
    expect(pureOff.fusionSkill).toBeNull();

    // High-specialization 35/10 on compatible pair (77.8% >= 70%) -> stays Pure Mastery, NOT forced into Fusion!
    const specOff = createBaseCrabStats();
    addStatPoints(specOff, 'attack', 25);
    addStatPoints(specOff, 'crit', 10);
    addStatPoints(specOff, 'defense', 10);
    expect(specOff.activeSynergy).toBe('heavy-beetle');
    expect(specOff.pureMasteryPath).toBe('offense');
    expect(specOff.fusionSkill).toBeNull();

    // Exact boundary 35/15 (70.0% >= 70%) -> Pure Mastery
    const edgePure = createBaseCrabStats();
    addStatPoints(edgePure, 'attack', 35);
    addStatPoints(edgePure, 'defense', 15);
    expect(edgePure.pureMasteryPath).toBe('offense');
    expect(edgePure.fusionSkill).toBeNull();

    // Balanced dual-path 25/15 (62.5% < 70%) -> Dual Fusion Hybrid!
    const hybridOd = createBaseCrabStats();
    addStatPoints(hybridOd, 'attack', 25);
    addStatPoints(hybridOd, 'defense', 15);
    expect(hybridOd.pureMasteryPath).toBeNull();
    expect(hybridOd.fusionSkill).toBe('heavy-beetle');

    // Balanced dual-path 30/15 (66.7% < 70%) -> Dual Fusion Hybrid!
    const hybrid3015 = createBaseCrabStats();
    addStatPoints(hybrid3015, 'attack', 30);
    addStatPoints(hybrid3015, 'defense', 15);
    expect(hybrid3015.pureMasteryPath).toBeNull();
    expect(hybrid3015.fusionSkill).toBe('heavy-beetle');

    // Pure Mastery boosts skill power, lowers cooldown, boosts agility dodge & forest ally cap
    const nonPure30 = createBaseCrabStats();
    addStatPoints(nonPure30, 'attack', 30);
    expect(computeOrganSkillPower(pureOff, 'attack', true)).toBeGreaterThan(
      computeOrganSkillPower(nonPure30, 'attack', true),
    );
    expect(computeActiveSkillCooldown(pureOff, 6.5)).toBeLessThan(
      computeActiveSkillCooldown(nonPure30, 6.5),
    );

    const pureAgi = createBaseCrabStats();
    addStatPoints(pureAgi, 'moveSpeed', 30);
    addStatPoints(pureAgi, 'attackSpeed', 10);
    expect(pureAgi.pureMasteryPath).toBe('agility');
    expect(computeAgilityDodgeChance(pureAgi)).toBe(0.32);

    const pureFor = createBaseCrabStats();
    addStatPoints(pureFor, 'friendship', 30);
    addStatPoints(pureFor, 'regen', 10);
    expect(pureFor.pureMasteryPath).toBe('forest');
    expect(computePermanentAllyCap(pureFor)).toBe(5);
  });

  it('computes pure-negative Hunter omen lead, Bear Trap snare reduction, trap visibility, and Playtest/Guide coverage', async () => {
    const {
      canSpotBearTrap,
      computeBearTrapSnareDuration,
      computeHunterOmenLead,
    } = await import('../src/games/crab-evo/evolution');
    const { renderPlaytestHudHtml } = await import('../src/games/crab-evo/guide');

    expect(computeHunterOmenLead(0)).toBe(8);
    expect(computeHunterOmenLead(50)).toBe(12);
    expect(computeHunterOmenLead(100)).toBe(14);

    expect(computeBearTrapSnareDuration(0)).toBeCloseTo(1.6, 2);
    expect(computeBearTrapSnareDuration(20)).toBeLessThan(computeBearTrapSnareDuration(0));
    expect(computeBearTrapSnareDuration(60)).toBeCloseTo(0.85, 2);

    expect(canSpotBearTrap(0, 0)).toBe(false);
    expect(canSpotBearTrap(25, 0)).toBe(true);
    expect(canSpotBearTrap(0, 25)).toBe(true);

    const zhGuide = renderForestKingGuideHtml('zh-TW');
    const enGuide = renderForestKingGuideHtml('en');
    expect(zhGuide).toContain('人類獵人與捕獸夾');
    expect(enGuide).toContain('Human Hunter &amp; Bear Traps');

    const baseStats = createBaseCrabStats();
    const playtestHtml = renderPlaytestHudHtml(
      {
        difficulty: 'normal',
        survivalTime: 70,
        kills: 10,
        level: 4,
        levelCap: 12,
        speciesLeapGenes: 0,
        dominantPath: 'forest',
        secondaryPath: null,
        activeSynergy: null,
        fusionSkill: null,
        creatureForm: 'proto',
        isApexSkill: false,
        overdriveStacks: 0,
        bossDefeated: false,
        endlessMode: false,
        hp: 100,
        maxHp: 100,
        barrierShield: 0,
        xp: 0,
        xpNeeded: 40,
        skillCooldown: 0,
        skillMaxCooldown: 6.5,
        primarySkillStat: 'stealth',
        secondarySkillStat: null,
        secondarySkillCooldown: 0,
        secondarySkillMaxCooldown: 8,
        stealthTimer: 0,
        fortressTimer: 0,
        frenzyTimer: 0,
        flightTimer: 0,
        ambushStacks: 0,
        hasWings: false,
        bossHpRatio: null,
        activeBossTier: null,
        weather: 'normal',
        weatherTimer: 0,
        forecastWeather: null,
        forecastCountdown: 0,
        biome: 'forest',
        nightFactor: 0,
        heatStunTimer: 0,
        chillSlowTimer: 0,
        coldAdapt: 0,
        heatAdapt: 0,
        vision: 0,
        perception: 0,
        pathPoints: { ...baseStats.pathPoints },
        statPoints: { ...baseStats.statPoints },
      },
      'zh-TW',
      true,
      false,
    );
    expect(playtestHtml).toContain('id="pt-hunter"');
    expect(playtestHtml).toContain('🎯獵人');
    expect(playtestHtml).toContain('id="pt-lab"');
  });

  it('renders In-Game Skill Overview & Live Lab across forms, 12 stats/skills, and env tabs', async () => {
    const { renderSkillLabHtml } = await import('../src/games/crab-evo/guide');
    const base = createBaseCrabStats();
    const summary = {
      difficulty: 'normal' as const,
      survivalTime: 45,
      kills: 8,
      level: 3,
      levelCap: 12,
      speciesLeapGenes: 0,
      dominantPath: 'offense' as const,
      secondaryPath: null,
      activeSynergy: null,
      fusionSkill: null,
      creatureForm: 'stag-crab' as const,
      isApexSkill: false,
      overdriveStacks: 0,
      bossDefeated: false,
      endlessMode: false,
      hp: 100,
      maxHp: 100,
      barrierShield: 0,
      xp: 0,
      xpNeeded: 30,
      skillCooldown: 0,
      skillMaxCooldown: 6.5,
      primarySkillStat: 'attack' as const,
      secondarySkillStat: null,
      secondarySkillCooldown: 0,
      secondarySkillMaxCooldown: 8,
      stealthTimer: 0,
      fortressTimer: 0,
      frenzyTimer: 0,
      flightTimer: 0,
      ambushStacks: 0,
      hasWings: false,
      bossHpRatio: null,
      activeBossTier: null,
      weather: 'normal' as const,
      weatherTimer: 0,
      forecastWeather: null,
      forecastCountdown: 0,
      biome: 'forest' as const,
      nightFactor: 0,
      heatStunTimer: 0,
      chillSlowTimer: 0,
      coldAdapt: 25,
      heatAdapt: 0,
      vision: 0,
      perception: 0,
      pathPoints: { ...base.pathPoints, offense: 15 },
      statPoints: { ...base.statPoints, attack: 15 },
    };

    const formsHtml = renderSkillLabHtml(summary, 'zh-TW', 'forms', false);
    expect(formsHtml).toContain('劍齒山貓');
    expect(formsHtml).toContain('岩甲穿山甲');
    expect(formsHtml).toContain('風翼飛鼯');
    expect(formsHtml).toContain('林間角鹿');
    expect(formsHtml).toContain('鱗甲劍齒貓');
    expect(formsHtml).toContain('長鬃劍齒豹');
    expect(formsHtml).toContain('data-lab-preset="offense-30"');
    expect(formsHtml).toContain('data-lab-preset="offense-40"');
    expect(formsHtml).toContain('data-lab-preset-cast="fusion-heavy-beetle"');

    const statsHtml = renderSkillLabHtml(summary, 'zh-TW', 'stats', false);
    expect(statsHtml).toContain('巨鉗裂地');
    expect(statsHtml).toContain('血顎噬咬');
    expect(statsHtml).toContain('萬針齊射');
    expect(statsHtml).toContain('古木綻放');
    expect(statsHtml).toContain('data-lab-cast="attack"');
    expect(statsHtml).toContain('data-lab-stat="moveSpeed"');

    const envHtml = renderSkillLabHtml(summary, 'zh-TW', 'env', true);
    expect(envHtml).toContain('毛皮');
    expect(envHtml).toContain('汗腺');
    expect(envHtml).toContain('夜視雙眼');
    expect(envHtml).toContain('靈敏鼻子');
    expect(envHtml).toContain('data-lab-env="eco-fur"');
    expect(envHtml).toContain('id="lab-act-wave"');
    expect(envHtml).toContain('無敵：開');
  });

  it('widens base daytime vision clarity and expands Pincer Slam fan cone with player level', async () => {
    const { computePincerSlamCone, computeVisionClarity } = await import(
      '../src/games/crab-evo/evolution'
    );

    const baseDay = computeVisionClarity(0, false, 0);
    const baseNight = computeVisionClarity(0, false, 1);
    expect(baseDay.clearRadius).toBeGreaterThanOrEqual(170);
    expect(baseDay.fogAlpha).toBeLessThanOrEqual(0.6);
    expect(baseNight.clearRadius).toBeLessThan(baseDay.clearRadius * 0.7);
    expect(baseNight.fogAlpha).toBeGreaterThan(baseDay.fogAlpha + 0.2);

    const coneLv1 = computePincerSlamCone(1, 56, 10, false);
    const coneLv10 = computePincerSlamCone(10, 56, 10, false);
    const coneApex = computePincerSlamCone(10, 56, 30, true);
    expect(coneLv10.radius).toBeGreaterThan(coneLv1.radius);
    expect(coneLv10.halfAngle).toBeGreaterThan(coneLv1.halfAngle);
    expect(coneApex.radius).toBeGreaterThan(coneLv10.radius);
    expect(coneApex.halfAngle).toBeGreaterThan(coneLv10.halfAngle);
  });

  it('computes progressive camera zoom-out for Vision & Flight and smoothly damps zoom-in/zoom-out without overshoot', async () => {
    const { computeTargetCameraZoom, smoothDamp } = await import(
      '../src/games/crab-evo/evolution'
    );

    const zBase = computeTargetCameraZoom(0, false, 0);
    const zVis50 = computeTargetCameraZoom(50, false, 0);
    const zVis100 = computeTargetCameraZoom(100, false, 0);
    const zFly0 = computeTargetCameraZoom(0, true, 0);
    const zFly100 = computeTargetCameraZoom(100, true, 0);
    const zNight0 = computeTargetCameraZoom(0, false, 1);

    expect(zBase).toBe(1);
    expect(zVis50).toBeLessThan(zBase);
    expect(zVis100).toBeLessThan(zVis50);
    expect(zFly0).toBeLessThan(zBase - 0.15);
    expect(zFly100).toBeGreaterThanOrEqual(0.68);
    expect(zFly100).toBeLessThan(zVis100);
    expect(zNight0).toBeGreaterThan(zBase);

    // Simulate 60fps zoom-out (1.0 -> 0.78): gentle ease-in, monotonic decrease, zero overshoot
    let val = 1.0;
    let vel = 0;
    const targetOut = zFly0;
    let prev = val;
    const firstStep = smoothDamp(val, targetOut, vel, 0.44, 1 / 60);
    // Ease-in check: first frame moves gently (< 5% of total gap)
    expect(Math.abs(firstStep.value - val)).toBeLessThan(Math.abs(targetOut - val) * 0.05);
    for (let i = 0; i < 180; i++) {
      const next = smoothDamp(val, targetOut, vel, 0.44, 1 / 60);
      val = next.value;
      vel = next.velocity;
      expect(val).toBeLessThanOrEqual(prev + 1e-9);
      expect(val).toBeGreaterThanOrEqual(targetOut - 1e-9);
      prev = val;
    }
    expect(val).toBeCloseTo(targetOut, 3);

    // Simulate 60fps zoom-in back (0.78 -> 1.0): monotonic increase, zero overshoot
    vel = 0;
    prev = val;
    for (let i = 0; i < 200; i++) {
      const next = smoothDamp(val, 1.0, vel, 0.5, 1 / 60);
      val = next.value;
      vel = next.velocity;
      expect(val).toBeGreaterThanOrEqual(prev - 1e-9);
      expect(val).toBeLessThanOrEqual(1.0 + 1e-9);
      prev = val;
    }
    expect(val).toBeCloseTo(1.0, 3);
  });

  it('scales shortened lightning warning with Perception, deals 50% MaxHP direct shock at lower frequency, and assigns Fusion Subspecies primary/secondary skills accurately', async () => {
    const {
      computeForestBushEvadeXp,
      computeHazardMitigation,
      computeLightningDamage,
      computeLightningIntervalRange,
      computeLightningWarningDuration,
      resolveSecondarySkillSlot,
    } = await import('../src/games/crab-evo/evolution');
    const { generateForestWorld } = await import('../src/games/crab-evo/world');
    const { renderForestKingGuideHtml, renderPlaytestHudHtml, renderSkillLabHtml } = await import(
      '../src/games/crab-evo/guide'
    );

    // 1. Shortened lightning warning (0.95s base -> 1.45s at 100 Perception), 50% MaxHP direct damage, lower frequency
    expect(computeLightningWarningDuration(0)).toBeCloseTo(0.95, 2);
    expect(computeLightningWarningDuration(50)).toBeGreaterThan(computeLightningWarningDuration(0));
    expect(computeLightningWarningDuration(100)).toBeCloseTo(1.45, 2);
    expect(computeLightningDamage(200)).toBe(100);
    expect(computeLightningDamage(125)).toBe(63);
    const normalInt = computeLightningIntervalRange(false);
    const harshInt = computeLightningIntervalRange(true);
    expect(normalInt.min).toBeGreaterThanOrEqual(24);
    expect(harshInt.min).toBeGreaterThanOrEqual(14);
    expect(harshInt.min).toBeLessThan(normalInt.min);

    // 1b. Fusion Subspecies: Primary = Fusion Exclusive Skill, Secondary = higher-point path's organ skill
    const preFusion = createBaseCrabStats();
    addStatPoints(preFusion, 'attack', 15);
    addStatPoints(preFusion, 'defense', 10);
    expect(preFusion.fusionSkill).toBeNull();
    // Before 40pt fusion: Resonance secondary uses the secondary path (defense)
    expect(resolveSecondarySkillSlot(preFusion)).toEqual({
      kind: 'organ',
      path: 'defense',
      statId: 'defense',
      isApex: false,
    });

    // 40pt Hybrid (Offense 25 > Defense 15 -> Scale-Lynx): Secondary switches to higher-point Offense skill!
    const scaleLynxOff = createBaseCrabStats();
    addStatPoints(scaleLynxOff, 'lifesteal', 15);
    addStatPoints(scaleLynxOff, 'attack', 10);
    addStatPoints(scaleLynxOff, 'defense', 15);
    expect(scaleLynxOff.fusionSkill).toBe('heavy-beetle');
    expect(resolveSecondarySkillSlot(scaleLynxOff)).toEqual({
      kind: 'organ',
      path: 'offense',
      statId: 'lifesteal',
      isApex: false,
    });

    // 40pt Hybrid (Defense 30 > Offense 15 -> Scale-Lynx with Apex Defense): Secondary uses Defense (isApex=true)!
    const scaleLynxDef = createBaseCrabStats();
    addStatPoints(scaleLynxDef, 'defense', 20);
    addStatPoints(scaleLynxDef, 'hp', 10);
    addStatPoints(scaleLynxDef, 'attack', 15);
    expect(scaleLynxDef.fusionSkill).toBe('heavy-beetle');
    expect(resolveSecondarySkillSlot(scaleLynxDef)).toEqual({
      kind: 'organ',
      path: 'defense',
      statId: 'defense',
      isApex: true,
    });

    // 2. Bush-evade Forest XP requires nearby hostile beasts and scales with threat count + Forest investment (lowered balance)
    expect(computeForestBushEvadeXp(0, 0)).toBe(0);
    expect(computeForestBushEvadeXp(0, 30)).toBe(0);
    const xp1 = computeForestBushEvadeXp(1, 0);
    const xp3 = computeForestBushEvadeXp(3, 0);
    const xp3HighForest = computeForestBushEvadeXp(3, 30);
    expect(xp1).toBeGreaterThanOrEqual(2);
    expect(xp1).toBeLessThanOrEqual(5);
    expect(xp3).toBeGreaterThan(xp1);
    expect(xp3HighForest).toBeGreaterThan(xp3);

    // 3. Heightened thorn/rock terrain hazard density & stronger low-defense slow
    const world = generateForestWorld();
    expect(world.hazards.length).toBeGreaterThanOrEqual(40);
    const lowDefHaz = computeHazardMitigation(0);
    expect(lowDefHaz.immune).toBe(false);
    expect(lowDefHaz.slowFactor).toBeLessThanOrEqual(0.6);
    expect(computeHazardMitigation(20).immune).toBe(true);

    // 4. Playtest, Skill Lab & Guide expose lightning trigger and Forest decoy/hypnosis/tame/bush-evade mechanics
    const guideZh = renderForestKingGuideHtml('zh-TW');
    expect(guideZh).toContain('天降雷擊');
    expect(guideZh).toContain('躲在樹叢中避開附近敵人');
    expect(guideZh).toContain('催眠');

    const mockSummary = {
      difficulty: 'normal' as const,
      survivalTime: 45,
      kills: 10,
      level: 5,
      levelCap: 12,
      speciesLeapGenes: 0,
      dominantPath: 'forest' as const,
      secondaryPath: null,
      activeSynergy: null,
      pureMasteryPath: null,
      primaryPathShare: 1,
      fusionSkill: null,
      creatureForm: 'forest-spirit' as const,
      isApexSkill: false,
      overdriveStacks: 0,
      bossDefeated: false,
      endlessMode: false,
      hp: 100,
      maxHp: 100,
      barrierShield: 0,
      xp: 0,
      xpNeeded: 50,
      skillCooldown: 0,
      skillMaxCooldown: 6.5,
      primarySkillStat: 'stealth' as const,
      secondarySkillStat: null,
      secondarySkillCooldown: 0,
      secondarySkillMaxCooldown: 8,
      stealthTimer: 0,
      fortressTimer: 0,
      frenzyTimer: 0,
      flightTimer: 0,
      ambushStacks: 0,
      hasWings: false,
      bossHpRatio: null,
      activeBossTier: null,
      weather: 'normal' as const,
      weatherTimer: 0,
      forecastWeather: null,
      forecastCountdown: 0,
      biome: 'forest' as const,
      nightFactor: 0,
      heatStunTimer: 0,
      chillSlowTimer: 0,
      coldAdapt: 0,
      heatAdapt: 0,
      vision: 0,
      perception: 25,
      lightningActiveCount: 2,
      bloomRegenTimer: 4.5,
      pathPoints: { offense: 0, defense: 0, agility: 0, forest: 15 },
      statPoints: {
        attack: 0,
        lifesteal: 0,
        crit: 0,
        hp: 0,
        defense: 0,
        shieldRate: 0,
        attackSpeed: 0,
        moveSpeed: 0,
        attackRange: 0,
        stealth: 10,
        friendship: 5,
        regen: 0,
      },
      lastUpgrade: null,
    };
    expect(renderPlaytestHudHtml(mockSummary, 'zh-TW', true, false)).toContain('id="pt-lightning"');
    expect(renderSkillLabHtml(mockSummary, 'zh-TW', 'env', false)).toContain('id="lab-act-lightning"');
  });

  it('applies cold/heat climate effects to wild enemies with guardian immunities and scales Forest ally XP gather radius', async () => {
    const { computeEnemyClimateEffects, computeForestAllyGatherRadius } = await import(
      '../src/games/crab-evo/evolution'
    );
    const { renderForestKingGuideHtml } = await import('../src/games/crab-evo/guide');

    // 1. Wild monsters suffer cold slow/chill, heat stun, and extreme HP drain
    const normalFx = computeEnemyClimateEffects('mite', 'normal');
    expect(normalFx).toEqual({ speedMult: 1, chillChance: 0, stunChance: 0, drainRatioPerSec: 0 });

    const coldFx = computeEnemyClimateEffects('mite', 'cold');
    expect(coldFx.speedMult).toBeLessThan(1);
    expect(coldFx.chillChance).toBeGreaterThan(0);

    const extColdFx = computeEnemyClimateEffects('mite', 'extreme-cold');
    expect(extColdFx.speedMult).toBeLessThan(coldFx.speedMult);
    expect(extColdFx.drainRatioPerSec).toBeGreaterThan(0);

    const heatFx = computeEnemyClimateEffects('hornet', 'heat');
    expect(heatFx.stunChance).toBeGreaterThan(0);

    const extHeatFx = computeEnemyClimateEffects('hornet', 'extreme-heat');
    expect(extHeatFx.stunChance).toBeGreaterThan(heatFx.stunChance);
    expect(extHeatFx.drainRatioPerSec).toBeGreaterThan(0);

    // 2. Elemental guardians are immune to their native climate, and Bosses resist heatstroke stun
    expect(computeEnemyClimateEffects('ice-guardian', 'extreme-cold').drainRatioPerSec).toBe(0);
    expect(computeEnemyClimateEffects('ice-guardian', 'extreme-heat').drainRatioPerSec).toBeGreaterThan(0);
    expect(computeEnemyClimateEffects('fire-guardian', 'extreme-heat').drainRatioPerSec).toBe(0);
    expect(computeEnemyClimateEffects('fire-guardian', 'extreme-cold').drainRatioPerSec).toBeGreaterThan(0);

    const bossHeatFx = computeEnemyClimateEffects('boss', 'extreme-heat');
    expect(bossHeatFx.stunChance).toBe(0);
    expect(bossHeatFx.drainRatioPerSec).toBeGreaterThan(0);
    expect(bossHeatFx.drainRatioPerSec).toBeLessThan(extHeatFx.drainRatioPerSec);

    // 3. Forest ally/tamed-beast XP gather radius scales with Forest investment & frenzy
    const r0 = computeForestAllyGatherRadius(0, false);
    const r20 = computeForestAllyGatherRadius(20, false);
    const r20Frenzy = computeForestAllyGatherRadius(20, true);
    expect(r0).toBeGreaterThanOrEqual(200);
    expect(r20).toBeGreaterThan(r0);
    expect(r20Frenzy).toBeGreaterThan(r20);

    // 4. Guide documents universal mob hazards + XP drops and Forest ally/skill XP gathering
    const zh = renderForestKingGuideHtml('zh-TW');
    expect(zh).toContain('野怪與角色同樣會受冷熱緩速、中暑與極端扣血影響');
    expect(zh).toContain('主動協助採集經驗值');
  });

  it('maps every player evolution stage, hybrid subspecies, wild monster, guardian, and boss to its HD Q-pixel sprite', async () => {
    const {
      SPRITE_MANIFEST,
      getLoadedSprite,
      resolveEnemySpriteKey,
      resolvePlayerSpriteKey,
    } = await import('../src/games/crab-evo/renderer/SpriteBank');

    // All 26 HD WebP sprites registered with explicit naturalFacing and non-empty URLs
    const keys = Object.keys(SPRITE_MANIFEST) as Array<keyof typeof SPRITE_MANIFEST>;
    expect(keys).toHaveLength(33);
    for (const k of keys) {
      expect(SPRITE_MANIFEST[k].url).toBeTruthy();
      expect(['left', 'right']).toContain(SPRITE_MANIFEST[k].naturalFacing);
    }

    // Node/SSR environment returns null gracefully without throwing
    expect(getLoadedSprite('proto')).toBeNull();

    // Proto-Sprout (<10pt)
    const proto = createBaseCrabStats();
    expect(resolvePlayerSpriteKey(proto)).toBe('proto');

    // 10-19pt Young juvenile forms
    const youngLynx = createBaseCrabStats();
    addStatPoints(youngLynx, 'attack', 10);
    expect(resolvePlayerSpriteKey(youngLynx)).toBe('young_lynx');

    const youngPangolin = createBaseCrabStats();
    addStatPoints(youngPangolin, 'defense', 15);
    expect(resolvePlayerSpriteKey(youngPangolin)).toBe('young_pangolin');

    const youngGlider = createBaseCrabStats();
    addStatPoints(youngGlider, 'moveSpeed', 10);
    expect(resolvePlayerSpriteKey(youngGlider)).toBe('young_glider');

    const youngStag = createBaseCrabStats();
    addStatPoints(youngStag, 'friendship', 15);
    expect(resolvePlayerSpriteKey(youngStag)).toBe('young_stag');

    // 20pt+ Mature & 40pt Pure Mastery forms
    addStatPoints(youngLynx, 'attack', 10);
    expect(resolvePlayerSpriteKey(youngLynx)).toBe('pure_lynx');
    addStatPoints(youngPangolin, 'defense', 15);
    expect(resolvePlayerSpriteKey(youngPangolin)).toBe('pure_pangolin');
    addStatPoints(youngGlider, 'moveSpeed', 20);
    expect(resolvePlayerSpriteKey(youngGlider)).toBe('pure_glider');
    addStatPoints(youngStag, 'friendship', 25);
    expect(youngStag.pureMasteryPath).toBe('forest');
    expect(resolvePlayerSpriteKey(youngStag)).toBe('pure_stag');

    // 40pt Dual-Path Hybrid Subspecies
    const scaleLynx = createBaseCrabStats();
    addStatPoints(scaleLynx, 'attack', 25);
    addStatPoints(scaleLynx, 'defense', 15);
    expect(resolvePlayerSpriteKey(scaleLynx)).toBe('scale_lynx');

    const wingLynx = createBaseCrabStats();
    addStatPoints(wingLynx, 'attack', 25);
    addStatPoints(wingLynx, 'moveSpeed', 15);
    expect(resolvePlayerSpriteKey(wingLynx)).toBe('wing_lynx');

    const mossPangolin = createBaseCrabStats();
    addStatPoints(mossPangolin, 'defense', 25);
    addStatPoints(mossPangolin, 'friendship', 15);
    expect(resolvePlayerSpriteKey(mossPangolin)).toBe('moss_pangolin');

    const leafStag = createBaseCrabStats();
    addStatPoints(leafStag, 'moveSpeed', 25);
    addStatPoints(leafStag, 'friendship', 15);
    expect(resolvePlayerSpriteKey(leafStag)).toBe('leaf_stag');

    // All wild monsters, biome guardians & 3 Bosses
    expect(resolveEnemySpriteKey('mite')).toBe('mite');
    expect(resolveEnemySpriteKey('hornet')).toBe('hornet');
    expect(resolveEnemySpriteKey('beetle-brute')).toBe('beetle-brute');
    expect(resolveEnemySpriteKey('elite-venom')).toBe('elite-venom');
    expect(resolveEnemySpriteKey('ice-guardian')).toBe('ice-guardian');
    expect(resolveEnemySpriteKey('fire-guardian')).toBe('fire-guardian');
    expect(resolveEnemySpriteKey('boss', 1)).toBe('boss-1');
    expect(resolveEnemySpriteKey('boss', 2)).toBe('boss-2');
    expect(resolveEnemySpriteKey('boss', 3)).toBe('boss-3');
  });

  it('builds exact live-formula range & numeric parameter specs for all 16 skills and renders the same-page preview viewport', async () => {
    const { ALL_PREVIEW_SKILL_IDS, buildSkillPreviewSpec } = await import(
      '../src/games/crab-evo/skillPreview'
    );
    const { renderSkillLabHtml, renderSkillPreviewPanelHtml } = await import(
      '../src/games/crab-evo/guide'
    );

    const stats = createBaseCrabStats();
    addStatPoints(stats, 'attack', 15);
    addStatPoints(stats, 'defense', 10);

    // Every one of the 16 skills (12 organ + 4 fusion) yields rich range summary, numeric metrics, and HD sprite
    expect(ALL_PREVIEW_SKILL_IDS).toHaveLength(16);
    for (const id of ALL_PREVIEW_SKILL_IDS) {
      const specZh = buildSkillPreviewSpec(id, stats, 8, 'zh-TW', false);
      const specEn = buildSkillPreviewSpec(id, stats, 8, 'en', false);
      expect(specZh.rangeSummary).toContain('px');
      expect(specEn.rangeSummary).toContain('px');
      expect(specZh.metrics.length).toBeGreaterThanOrEqual(4);
      expect(specZh.detailNote.length).toBeGreaterThan(15);
      expect(specZh.casterSprite).toBeTruthy();
    }

    // Attack Pincer Slam cone scales with level & Apex simulation
    const slamLv1 = buildSkillPreviewSpec('attack', stats, 1, 'zh-TW', false);
    const slamLv10Apex = buildSkillPreviewSpec('attack', stats, 10, 'zh-TW', true);
    expect(slamLv10Apex.visual.primaryRadius).toBeGreaterThan(slamLv1.visual.primaryRadius);
    expect(slamLv10Apex.visual.coneHalfAngle ?? 0).toBeGreaterThan(slamLv1.visual.coneHalfAngle ?? 0);

    // Same-page preview panel renders canvas, range bar, numeric metrics, and controls
    const panelHtml = renderSkillPreviewPanelHtml(slamLv10Apex, 'zh-TW', true);
    expect(panelHtml).toContain('id="skill-preview-canvas"');
    expect(panelHtml).toContain('施放範圍');
    expect(panelHtml).toContain('扇形半徑');
    expect(panelHtml).toContain('id="preview-btn-replay"');
    expect(panelHtml).toContain('id="preview-btn-apex"');

    // Collapsed mode stays compact with expand button
    const collapsedHtml = renderSkillPreviewPanelHtml(slamLv10Apex, 'zh-TW', false);
    expect(collapsedHtml).toContain('▼ 展開預覽');
    expect(collapsedHtml).not.toContain('id="skill-preview-canvas"');

    // Embedded directly inside renderSkillLabHtml with [data-lab-preview] buttons
    const labHtml = renderSkillLabHtml(
      {
        difficulty: 'normal',
        survivalTime: 90,
        kills: 12,
        level: 8,
        levelCap: 12,
        speciesLeapGenes: 0,
        dominantPath: 'offense',
        secondaryPath: 'defense',
        activeSynergy: 'heavy-beetle',
        fusionSkill: null,
        creatureForm: 'stag-crab',
        isApexSkill: false,
        overdriveStacks: 0,
        bossDefeated: false,
        endlessMode: false,
        hp: 100,
        maxHp: 100,
        barrierShield: 0,
        xp: 0,
        xpNeeded: 50,
        skillCooldown: 0,
        skillMaxCooldown: 6.5,
        primarySkillStat: 'attack',
        secondarySkillStat: 'defense',
        secondarySkillPath: 'defense',
        secondarySkillCooldown: 0,
        secondarySkillMaxCooldown: 8,
        stealthTimer: 0,
        fortressTimer: 0,
        frenzyTimer: 0,
        flightTimer: 0,
        ambushStacks: 0,
        hasWings: false,
        bossHpRatio: null,
        activeBossTier: null,
        weather: 'normal',
        weatherTimer: 0,
        forecastWeather: null,
        forecastCountdown: 0,
        biome: 'forest',
        nightFactor: 0,
        heatStunTimer: 0,
        chillSlowTimer: 0,
        coldAdapt: 0,
        heatAdapt: 0,
        vision: 0,
        perception: 0,
        pathPoints: { ...stats.pathPoints },
        statPoints: { ...stats.statPoints },
      },
      'zh-TW',
      'stats',
      false,
      slamLv10Apex,
      true,
    );
    expect(labHtml).toContain('id="lab-preview-mount"');
    expect(labHtml).toContain('data-lab-preview="attack"');
    expect(labHtml).toContain('data-lab-preview="defense"');
    expect(labHtml).toContain('id="skill-preview-canvas"');
  });

  it('supports Carnivore vs Herbivore ecology, irregular terrain & caves, timed terrain debuffs, and Bush/Tree/Cave rules', async () => {
    const {
      BUSH_FORAGE_DWELL_SECONDS,
      CAVE_DWELL_SECONDS,
      GREAT_TREE_XP_COOLDOWN,
      PATH_STATS,
      canTriggerTreeFlight,
      computeBushHideDuration,
      computeCaveDwellReward,
      computeGreatTreeFlightXp,
      computeHerbivoreFleeRadius,
      computeTerrainHazardChance,
      isHerbivoreKind,
      pickBushForageFruit,
      pickTerrainDebuffStat,
    } = await import('../src/games/crab-evo/evolution');
    const { resolveEnemySpriteKey } = await import('../src/games/crab-evo/renderer/SpriteBank');

    // 1. Herbivores vs Carnivores classification & calming via Friendship
    expect(isHerbivoreKind('forest-rabbit')).toBe(true);
    expect(isHerbivoreKind('moss-tortoise')).toBe(true);
    expect(isHerbivoreKind('mite')).toBe(false);
    expect(isHerbivoreKind('hornet')).toBe(false);
    expect(isHerbivoreKind('beetle-brute')).toBe(false);
    expect(resolveEnemySpriteKey('forest-rabbit')).toBe('forest-rabbit');
    expect(resolveEnemySpriteKey('moss-tortoise')).toBe('moss-tortoise');
    expect(computeHerbivoreFleeRadius(0)).toBeGreaterThan(computeHerbivoreFleeRadius(80));

    // 2. Irregular forest world contains non-overlapping caves, bushes, trees & safe origin clearing
    let seed = 1337;
    const seededRng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const world = generateForestWorld(seededRng);
    expect(world.caves.length).toBeGreaterThanOrEqual(8);
    expect(world.bushes.length).toBeGreaterThanOrEqual(20);
    expect(world.greatTrees.length).toBeGreaterThanOrEqual(18);
    expect(world.hazards.length).toBeGreaterThanOrEqual(38);
    // Safe clearing at (0,0) and irregular radial variance (not all on one exact circle!)
    const bushRadii = world.bushes.map((b) => Math.hypot(b.x, b.y));
    const uniqueRoundedRadii = new Set(bushRadii.map((r) => Math.round(r / 10)));
    expect(uniqueRoundedRadii.size).toBeGreaterThanOrEqual(10);
    for (const c of world.caves) {
      expect(Math.hypot(c.x, c.y)).toBeGreaterThanOrEqual(180);
    }

    // 3. Low-stat terrain hazard probability (<10pt risky, >=10pt immune) & 3-stat debuff pools
    expect(computeTerrainHazardChance(0)).toBeCloseTo(0.35, 3);
    expect(computeTerrainHazardChance(5)).toBeCloseTo(0.175, 3);
    expect(computeTerrainHazardChance(10)).toBe(0);
    expect(PATH_STATS.offense).toContain(pickTerrainDebuffStat('offense', () => 0.4));
    expect(PATH_STATS.defense).toContain(pickTerrainDebuffStat('defense', () => 0.8));
    expect(PATH_STATS.agility).toContain(pickTerrainDebuffStat('agility', () => 0.1));

    // 4. Bush (Forest): longer hide duration with Forest pts + 3s Foraging tiers
    expect(BUSH_FORAGE_DWELL_SECONDS).toBe(3);
    expect(computeBushHideDuration(30, 0)).toBeGreaterThan(computeBushHideDuration(0, 0));
    expect(pickBushForageFruit(10)).toBe('mushroom');
    expect(pickBushForageFruit(20)).toBe('fruit');
    expect(pickBushForageFruit(30)).toBe('nut');

    // 5. Great Tree (Agility): >=15 Agility composite unlocks flight + 30s per-tree XP cooldown
    expect(GREAT_TREE_XP_COOLDOWN).toBe(30);
    const agiBuild = createBaseCrabStats();
    expect(canTriggerTreeFlight(agiBuild)).toBe(false);
    addStatPoints(agiBuild, 'attackSpeed', 10);
    addStatPoints(agiBuild, 'attackRange', 5);
    expect(canTriggerTreeFlight(agiBuild)).toBe(true);
    expect(computeGreatTreeFlightXp(15)).toBeGreaterThanOrEqual(8);

    // 6. Cave (Defense): 3s Cave Dwelling requires Defense >= 10 and grants heal + Defense XP
    expect(CAVE_DWELL_SECONDS).toBe(3);
    expect(computeCaveDwellReward(5, 120)).toEqual({ heal: 0, xp: 0 });
    const caveRew = computeCaveDwellReward(15, 150);
    expect(caveRew.heal).toBeGreaterThanOrEqual(18);
    expect(caveRew.xp).toBeGreaterThanOrEqual(10);
  });

  it('provides Q-style card art for all 19 draft cards and unifies evolutionary names across locales, Pause panel, and Skill Lab', async () => {
    const { ALL_CARDS } = await import('../src/games/crab-evo/evolution');
    const { getCardArtUrl } = await import('../src/games/crab-evo/cardArt');
    const { CRAB_LOCALES } = await import('../src/games/crab-evo/locales');
    const { renderPauseEvolutionPanelHtml, renderSkillLabHtml } = await import(
      '../src/games/crab-evo/guide'
    );

    expect(ALL_CARDS).toHaveLength(19);
    for (const card of ALL_CARDS) {
      const url = getCardArtUrl(card.id);
      expect(url, `Missing card art for ${card.id}`).toBeTruthy();
    }

    // Core requested evolutionary names in zh-TW locales
    expect(CRAB_LOCALES['zh-TW']['card_stat-attack_name']).toBe('強壯肌肉');
    expect(CRAB_LOCALES['zh-TW']['card_stat-crit_name']).toBe('利爪');
    expect(CRAB_LOCALES['zh-TW']['card_stat-stealth_name']).toBe('保護色');
    expect(CRAB_LOCALES['zh-TW']['card_eco-fur_name']).toBe('毛皮');
    expect(CRAB_LOCALES['zh-TW']['card_eco-perception_name']).toBe('靈敏鼻子');

    const base = createBaseCrabStats();
    const summary: Parameters<typeof renderPauseEvolutionPanelHtml>[0] = {
      difficulty: 'normal',
      survivalTime: 60,
      kills: 10,
      level: 5,
      levelCap: 12,
      speciesLeapGenes: 0,
      dominantPath: 'offense',
      secondaryPath: null,
      activeSynergy: null,
      fusionSkill: null,
      creatureForm: 'proto',
      isApexSkill: false,
      overdriveStacks: 0,
      bossDefeated: false,
      endlessMode: false,
      hp: 100,
      maxHp: 100,
      barrierShield: 0,
      xp: 0,
      xpNeeded: 50,
      skillCooldown: 0,
      skillMaxCooldown: 6.5,
      primarySkillStat: 'attack',
      secondarySkillStat: null,
      secondarySkillCooldown: 0,
      secondarySkillMaxCooldown: 8,
      stealthTimer: 0,
      fortressTimer: 0,
      frenzyTimer: 0,
      flightTimer: 0,
      ambushStacks: 0,
      hasWings: false,
      bossHpRatio: null,
      activeBossTier: null,
      weather: 'normal',
      weatherTimer: 0,
      forecastWeather: null,
      forecastCountdown: 0,
      biome: 'forest',
      nightFactor: 0,
      heatStunTimer: 0,
      chillSlowTimer: 0,
      coldAdapt: 25,
      heatAdapt: 25,
      vision: 25,
      perception: 25,
      pathPoints: { ...base.pathPoints },
      statPoints: { ...base.statPoints },
    };

    const pauseHtml = renderPauseEvolutionPanelHtml(summary, 'zh-TW');
    const labStatsHtml = renderSkillLabHtml(summary, 'zh-TW', 'stats', false);
    const labEnvHtml = renderSkillLabHtml(summary, 'zh-TW', 'env', false);

    for (const trait of [
      '強壯肌肉',
      '嗜血尖牙',
      '利爪',
      '厚實體格',
      '硬質鱗甲',
      '琥珀分泌',
      '疾速反射',
      '迅捷奔躍',
      '彈射棘刺',
      '保護色',
      '親和氣息',
      '細胞再生',
    ]) {
      expect(pauseHtml).toContain(trait);
      expect(labStatsHtml).toContain(trait);
    }

    for (const envName of ['毛皮', '汗腺', '夜視雙眼', '靈敏鼻子']) {
      expect(pauseHtml).toContain(envName);
      expect(labEnvHtml).toContain(envName);
    }
  });

  it('Batch 1: enforces stealth auto-attack restraint, pacifist herbivore/sleep sparing, predator meat heal, and multi-path boss victory rules', async () => {
    const {
      BOSS_ENDURE_SECONDS,
      BOSS_PEACE_SECONDS,
      canPeacefullyCalmBoss,
      computeHerbivorePredatorHeal,
      isPacifistStance,
      resolveBossEndureVictoryStyle,
      shouldSkipAutoTarget,
      shouldSuppressAutoAttack,
    } = await import('../src/games/crab-evo/evolution');

    expect(BOSS_ENDURE_SECONDS).toBe(60);
    expect(BOSS_PEACE_SECONDS).toBeGreaterThanOrEqual(4);

    // Stealth & bush concealment suppress auto-attacks cleanly
    expect(shouldSuppressAutoAttack(true, 0, 120, false)).toBe(true);
    expect(shouldSuppressAutoAttack(false, 2.5, 90, false)).toBe(true);
    expect(shouldSuppressAutoAttack(true, 0, 30, false)).toBe(false); // predator touching non-pacifist breaks ambush
    expect(shouldSuppressAutoAttack(true, 0, 30, true)).toBe(true); // pacifist stays peaceful in bush
    expect(shouldSuppressAutoAttack(false, 0, 80, false)).toBe(false);

    // Pacifist Forest stance spares herbivores & sleeping beasts; always spares pacified non-bosses
    const forestBuild = createBaseCrabStats();
    addStatPoints(forestBuild, 'friendship', 15);
    addStatPoints(forestBuild, 'stealth', 5);
    expect(isPacifistStance(forestBuild)).toBe(true);

    expect(shouldSkipAutoTarget({ kind: 'forest-rabbit', diet: 'herbivore' }, true)).toBe(true);
    expect(shouldSkipAutoTarget({ kind: 'forest-rabbit', diet: 'herbivore' }, false)).toBe(false);
    expect(shouldSkipAutoTarget({ kind: 'mite', sleepTimer: 3 }, true)).toBe(true);
    expect(shouldSkipAutoTarget({ kind: 'mite', sleepTimer: 3 }, false)).toBe(false);
    expect(shouldSkipAutoTarget({ kind: 'hornet', pacified: true }, false)).toBe(true);
    expect(shouldSkipAutoTarget({ kind: 'boss', sleepTimer: 2 }, true)).toBe(false);

    // Predator meat-hunt heal on herbivores
    expect(computeHerbivorePredatorHeal('forest-rabbit', 120)).toBeGreaterThanOrEqual(10);
    expect(computeHerbivorePredatorHeal('moss-tortoise', 120)).toBeGreaterThan(
      computeHerbivorePredatorHeal('forest-rabbit', 120),
    );
    expect(computeHerbivorePredatorHeal('mite', 120)).toBe(0);

    // Forest peaceful boss calming & endurance victory style mapping
    expect(canPeacefullyCalmBoss(forestBuild, 2, 1)).toBe(true);
    expect(canPeacefullyCalmBoss(forestBuild, 2, 3)).toBe(false);
    expect(canPeacefullyCalmBoss(forestBuild, 3, 3)).toBe(true);
    expect(resolveBossEndureVictoryStyle('agility')).toBe('sky-ghost');
    expect(resolveBossEndureVictoryStyle('defense')).toBe('endurance');
  });

  it('Batch 2: rewards 100pt Climate Mastery, Lamarckian storm acclimation, biome gene crystals, and Agility/Defense biome breakthroughs', async () => {
    const {
      BIOME_TEMPER_SECONDS,
      applyNaturalStormAcclimation,
      canSnatchBiomeCrystal,
      canTemperBiomeGene,
      computeClimateMasteryBonus,
    } = await import('../src/games/crab-evo/evolution');

    expect(BIOME_TEMPER_SECONDS).toBe(10);

    // 100pt Cold & Heat Mastery bonuses
    const coldMaster = computeClimateMasteryBonus(100, 0, 'extreme-cold');
    expect(coldMaster.active).toBe('cold');
    expect(coldMaster.moveMult).toBeGreaterThan(1.1);
    expect(coldMaster.shieldMult).toBeGreaterThan(1.1);

    const heatMaster = computeClimateMasteryBonus(0, 100, 'heat');
    expect(heatMaster.active).toBe('heat');
    expect(heatMaster.attackSpeedMult).toBeGreaterThan(1.1);
    expect(heatMaster.regenMult).toBeGreaterThan(1.3);

    expect(computeClimateMasteryBonus(75, 75, 'extreme-cold').active).toBeNull();
    expect(computeClimateMasteryBonus(100, 100, 'normal').active).toBeNull();

    // Natural storm acclimation caps at 75
    const s = createBaseCrabStats();
    const res1 = applyNaturalStormAcclimation(s, 'cold');
    expect(res1).toEqual({ kind: 'cold', amount: 5 });
    expect(s.coldAdapt).toBe(5);
    s.heatAdapt = 75;
    expect(applyNaturalStormAcclimation(s, 'extreme-heat')).toBeNull();

    // Agility crystal snatch & Defense biome temper eligibility
    const agi = createBaseCrabStats();
    expect(canSnatchBiomeCrystal(agi, false)).toBe(false);
    expect(canSnatchBiomeCrystal(agi, true)).toBe(true);
    addStatPoints(agi, 'moveSpeed', 15);
    expect(canSnatchBiomeCrystal(agi, false)).toBe(true);

    const def = createBaseCrabStats();
    expect(canTemperBiomeGene(def)).toBe(false);
    addStatPoints(def, 'defense', 15);
    expect(canTemperBiomeGene(def)).toBe(true);

    // World includes gene crystal coordinates & 2 rim relay caves per extreme biome
    const world = generateForestWorld(() => 0.42);
    for (const biome of world.biomes) {
      expect(typeof biome.crystalX).toBe('number');
      expect(typeof biome.crystalY).toBe('number');
      const crystalDist = Math.hypot(biome.crystalX - biome.x, biome.crystalY - biome.y);
      expect(crystalDist).toBeGreaterThan(80);
      expect(crystalDist).toBeLessThan(biome.radius);
      const nearCaves = world.caves.filter(
        (c) => Math.hypot(c.x - biome.x, c.y - biome.y) <= biome.radius + 40,
      );
      expect(nearCaves.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('Batch 3: verifies Keen Nose terrain hazard alerts, Vitality vs Shelter Fatigue rhythm, ecological Survival Titles, and updated guide', async () => {
    const {
      canSenseTerrainHazard,
      computeSurvivalTitle,
      computeVitalityBonus,
    } = await import('../src/games/crab-evo/evolution');
    const { renderForestKingGuideHtml } = await import('../src/games/crab-evo/guide');

    // 1. Keen Nose reveals low-path terrain hazard risks at perception >= 25
    expect(canSenseTerrainHazard(0, 5)).toBe(false);
    expect(canSenseTerrainHazard(25, 5)).toBe(true);
    expect(canSenseTerrainHazard(25, 10)).toBe(false);
    expect(canSenseTerrainHazard(50, 0)).toBe(true);

    // 2. Vitality boost vs neutral vs Shelter Fatigue (>= 18s idle in one shelter)
    const activeVit = computeVitalityBonus(10, 0);
    expect(activeVit.active).toBe(true);
    expect(activeVit.fatigued).toBe(false);
    expect(activeVit.moveMult).toBeGreaterThan(1.05);
    expect(activeVit.regenMult).toBeGreaterThan(1.1);

    const neutralVit = computeVitalityBonus(0, 5);
    expect(neutralVit.active).toBe(false);
    expect(neutralVit.fatigued).toBe(false);
    expect(neutralVit.moveMult).toBe(1);
    expect(neutralVit.regenMult).toBe(1);

    const fatiguedVit = computeVitalityBonus(5, 18);
    expect(fatiguedVit.active).toBe(false);
    expect(fatiguedVit.fatigued).toBe(true);
    expect(fatiguedVit.regenMult).toBeLessThan(0.6);

    // 3. Ecological Survival Titles celebrate all survival paths
    const harmony = computeSurvivalTitle({
      dominantPath: 'forest',
      kills: 2,
      victoryStyle: 'harmony',
      ecoStats: {
        tamedCount: 6,
        forageCount: 14,
        dodgeCount: 3,
        flightSeconds: 0,
        damageAbsorbed: 80,
        stormsSurvived: 2,
        caveDwells: 1,
        bushEvades: 5,
      },
    });
    expect(harmony.id).toBe('harmony');
    expect(harmony.titleZh).toContain('和平共生');

    const skyGhost = computeSurvivalTitle({
      dominantPath: 'agility',
      kills: 4,
      victoryStyle: 'sky-ghost',
      ecoStats: {
        tamedCount: 0,
        forageCount: 3,
        dodgeCount: 12,
        flightSeconds: 32,
        damageAbsorbed: 40,
        stormsSurvived: 3,
        caveDwells: 0,
        bushEvades: 1,
      },
    });
    expect(skyGhost.id).toBe('sky-ghost');
    expect(skyGhost.titleZh).toContain('天際疾影');

    const bastion = computeSurvivalTitle({
      dominantPath: 'defense',
      kills: 8,
      victoryStyle: 'endurance',
      ecoStats: {
        tamedCount: 0,
        forageCount: 2,
        dodgeCount: 1,
        flightSeconds: 0,
        damageAbsorbed: 920,
        stormsSurvived: 4,
        caveDwells: 5,
        bushEvades: 0,
      },
    });
    expect(bastion.id).toBe('bastion');
    expect(bastion.titleZh).toContain('玄岩穴居王');

    const predator = computeSurvivalTitle({
      dominantPath: 'offense',
      kills: 64,
      victoryStyle: 'predator',
    });
    expect(predator.id).toBe('predator');
    expect(predator.titleZh).toContain('荒野掠食者');

    const adapter = computeSurvivalTitle({
      dominantPath: 'forest',
      kills: 3,
      ecoStats: {
        tamedCount: 0,
        forageCount: 2,
        dodgeCount: 1,
        flightSeconds: 0,
        damageAbsorbed: 50,
        stormsSurvived: 1,
        caveDwells: 0,
        bushEvades: 0,
      },
    });
    expect(adapter.id).toBe('adapter');
    expect(adapter.titleZh).toContain('荒野適應者');

    // 4. Updated Game Guide documents new multi-path survival systems
    const zhGuide = renderForestKingGuideHtml('zh-TW');
    const enGuide = renderForestKingGuideHtml('en');
    expect(zhGuide).toContain('100 點氣候大師');
    expect(zhGuide).toContain('真實食物鏈');
    expect(zhGuide).toContain('多元過關');
    expect(enGuide).toContain('100pt Mastery');
    expect(enGuide).toContain('Forest Food Chain');
    expect(enGuide).toContain('Multi-Path');
  });

  it('requires Friendship >= 25 or Forest >= 15 before on-kill charm can spawn spirit guards', async () => {
    const { computeKillCharmChance } = await import('../src/games/crab-evo/evolution');

    // Offense build with only 1 splash card of Friendship (+5 Forest pts -> friendship 14): must be 0
    const offenseSplash = createBaseCrabStats();
    addStatPoints(offenseSplash, 'attack', 20);
    addStatPoints(offenseSplash, 'friendship', 5);
    expect(offenseSplash.pathPoints.forest).toBe(5);
    expect(offenseSplash.friendship).toBe(14);
    expect(computeKillCharmChance(offenseSplash)).toBe(0);

    // 15 Forest pts without any Friendship stat still gives 0
    const stealthOnly = createBaseCrabStats();
    addStatPoints(stealthOnly, 'stealth', 15);
    expect(computeKillCharmChance(stealthOnly)).toBe(0);

    // 15 Forest pts including 1 Friendship card unlocks kill-charm
    const forestCombo = createBaseCrabStats();
    addStatPoints(forestCombo, 'stealth', 10);
    addStatPoints(forestCombo, 'friendship', 5);
    expect(computeKillCharmChance(forestCombo)).toBeGreaterThan(0);

    // 2 Friendship cards (10 pts -> friendship 28 >= 25) unlocks kill-charm
    const friendshipTwo = createBaseCrabStats();
    addStatPoints(friendshipTwo, 'friendship', 10);
    expect(friendshipTwo.friendship).toBe(28);
    expect(computeKillCharmChance(friendshipTwo)).toBeCloseTo(0.112, 3);
  });

  it('resolves 9:00 boss victory titles by dominant path and supports pacifist boss restraint & stealth/regen calming', async () => {
    const {
      canPeacefullyCalmBoss,
      resolveBossVictoryStyle,
      shouldSkipAutoTarget,
    } = await import('../src/games/crab-evo/evolution');

    // Boss kill victory style must follow dominant path, never mislabeling Forest/Agility/Defense as predator
    expect(resolveBossVictoryStyle('forest', 'kill')).toBe('harmony');
    expect(resolveBossVictoryStyle('agility', 'kill')).toBe('sky-ghost');
    expect(resolveBossVictoryStyle('defense', 'kill')).toBe('endurance');
    expect(resolveBossVictoryStyle('offense', 'kill')).toBe('predator');
    expect(resolveBossVictoryStyle('forest', 'endure')).toBe('harmony');
    expect(resolveBossVictoryStyle('offense', 'harmony')).toBe('harmony');

    // Pacifist boss restraint skips auto-targeting the Boss when calmBoss is true
    expect(shouldSkipAutoTarget({ kind: 'boss' }, true, true)).toBe(true);
    expect(shouldSkipAutoTarget({ kind: 'boss' }, true, false)).toBe(false);

    // Pure Stealth/Regen Forest build can peacefully calm Bosses even without Friendship allies
    const stealthForest = createBaseCrabStats();
    addStatPoints(stealthForest, 'stealth', 15);
    addStatPoints(stealthForest, 'regen', 10);
    expect(stealthForest.primaryPath).toBe('forest');
    expect(stealthForest.pathPoints.forest).toBe(25);
    expect(canPeacefullyCalmBoss(stealthForest, 0, 3)).toBe(true);
  });

  it('renders complete path upgrades, species appearance gallery with HD sprites, and full 12+4+4 skills in the Game Guide', () => {
    const zh = renderForestKingGuideHtml('zh-TW');
    const en = renderForestKingGuideHtml('en');

    // Path progression & 12 core stat milestones
    for (const term of ['0pt 原初幼體', '10pt 路線定型', '15pt 器官覺醒', '30pt APEX 成熟', '強壯肌肉', '硬質鱗甲', '迅捷奔躍', '親和氣息']) {
      expect(zh).toContain(term);
    }
    expect(en).toContain('Complete Path Upgrades &amp; 12 Organ Milestones');

    // Species appearances with HD sprite images & stage cues + 4 hybrids
    expect(zh).toContain('guide-sprite-img');
    for (const species of ['幼山貓', '長鬃劍齒豹', '玄岩巨穿山甲', '四翼冠飛鼯', '共生古樹鹿', '鱗甲劍齒貓', '翼膜飛貓', '荊花苔甲獸', '葉翼角鹿']) {
      expect(zh).toContain(species);
    }
    expect(en).toContain('Species Appearances &amp; Evolution Gallery');

    // Complete 12 core active skills + 4 pure mastery + 4 fusion exclusive skills
    for (const skill of [
      '巨鉗裂地',
      '血顎噬咬',
      '狂爪連斬',
      '岩甲震地',
      '棘甲堡壘',
      '琥珀晶盾',
      '疾影閃襲',
      '風翼升空',
      '萬針齊射',
      '幽影幻分',
      '森靈呼喚',
      '古木綻放',
      '專精猛攻追擊',
      '玄岩護盾震波',
      '四翼升空・追蹤風刃',
      '古樹共生',
      '鱗甲裂地衝',
      '翼爪疾風斬',
      '荊花苔甲陣',
      '葉翼花粉潮',
    ]) {
      expect(zh).toContain(skill);
    }
    expect(en).toContain('Complete Skills Encyclopedia (12 Core · 4 Pure · 4 Fusion)');
    expect(en).toContain('Scale-Shell Slam');
    expect(en).toContain('Leaf-Wing Pollen Gale');
  });

  it('Phase 1-3: supports Pure Mastery dual active skills (Scheme A), 9:00 Boss HP scaling, Codex unlocking, Haptics, and Sandbox presets', async () => {
    const {
      computeBossMaxHp,
      mergeCrabCodex,
      resolveSecondarySkillSlot,
    } = await import('../src/games/crab-evo/evolution');
    const { buildSandboxPresetStats } = await import(
      '../src/games/crab-evo/systems/sandboxPresets'
    );
    const { HapticFeedback } = await import('../src/engine');

    // 1. Pure Mastery (40pt >=70%) unlocks independent pure-mastery secondary skill & overrides off-path resonance
    const pureDef = createBaseCrabStats();
    addStatPoints(pureDef, 'defense', 25);
    addStatPoints(pureDef, 'hp', 15);
    addStatPoints(pureDef, 'attack', 10); // 40/50 = 80% defense -> Pure Mastery overrides offense resonance!
    expect(pureDef.pureMasteryPath).toBe('defense');
    const pureSec = resolveSecondarySkillSlot(pureDef);
    expect(pureSec?.kind).toBe('pure-mastery');
    expect(pureSec?.path).toBe('defense');

    // 2. 9:00 Boss HP scaling: 16,500 base + gentle Lv>35 scaling capped at +45%
    expect(computeBossMaxHp(1, 20, 1, 1)).toBe(1350);
    expect(computeBossMaxHp(2, 30, 1, 1)).toBe(4500);
    expect(computeBossMaxHp(3, 35, 1, 1)).toBe(16500);
    expect(computeBossMaxHp(3, 50, 1, 1)).toBe(Math.round(16500 * 1.45));
    expect(computeBossMaxHp(3, 80, 1, 1)).toBe(Math.round(16500 * 1.45));

    // 3. Codex unlocking deduplicates species & King titles
    const save: { unlockedSpecies?: string[]; unlockedTitles?: ('predator' | 'endurance' | 'sky-ghost' | 'harmony')[] } = {};
    const r1 = mergeCrabCodex(save, {
      pureMasteryPath: 'forest',
      fusionSkill: null,
      bossDefeated: true,
      victoryStyle: 'harmony',
    });
    expect(r1.newSpecies).toBe('pure:forest');
    expect(r1.newTitle).toBe('harmony');
    const r2 = mergeCrabCodex(save, {
      pureMasteryPath: 'forest',
      fusionSkill: null,
      bossDefeated: true,
      victoryStyle: 'harmony',
    });
    expect(r2.newSpecies).toBeNull();
    expect(r2.newTitle).toBeNull();
    expect(save.unlockedSpecies).toEqual(['pure:forest']);
    expect(save.unlockedTitles).toEqual(['harmony']);

    // 4. Sandbox preset builder preserves environmental organs
    const presetStats = buildSandboxPresetStats('forest-40', {
      coldAdapt: 50,
      heatAdapt: 25,
      vision: 75,
      perception: 50,
    });
    expect(presetStats.pureMasteryPath).toBe('forest');
    expect(presetStats.coldAdapt).toBe(50);
    expect(presetStats.vision).toBe(75);

    // 5. HapticFeedback safely no-ops in headless test environments
    const haptics = new HapticFeedback(true);
    expect(() => haptics.pulse('skill')).not.toThrow();
    haptics.setEnabled(false);
    expect(haptics.isEnabled()).toBe(false);
  });

  it('requires channeled time for foraging/hunting, rolls food poisoning mitigated by mastery & Keen Nose, and buffs Hunter bullets', async () => {
    const {
      STOMACH_ACHE_DURATION,
      computeFoodPoisonChance,
      computeFruitEatDuration,
      computeHuntEatDuration,
      computeHunterBulletStats,
    } = await import('../src/games/crab-evo/evolution');

    // 1. Foraging duration scales by fruit tier and speeds up with Forest points (floor 0.65s)
    const berry0 = computeFruitEatDuration('berry', 0);
    const mush0 = computeFruitEatDuration('mushroom', 0);
    const nut0 = computeFruitEatDuration('nut', 0);
    expect(berry0).toBeCloseTo(1.0, 2);
    expect(mush0).toBeGreaterThan(berry0);
    expect(nut0).toBeGreaterThan(mush0);
    expect(computeFruitEatDuration('berry', 40)).toBeGreaterThanOrEqual(0.65);
    expect(computeFruitEatDuration('berry', 40)).toBeLessThan(berry0);

    // 2. Hunting carcass feeding duration scales by prey size and speeds up with Offense points (floor 0.85s)
    const rabbit0 = computeHuntEatDuration('forest-rabbit', 0);
    const tortoise0 = computeHuntEatDuration('moss-tortoise', 0);
    expect(rabbit0).toBeCloseTo(1.4, 2);
    expect(tortoise0).toBeGreaterThan(rabbit0);
    expect(computeHuntEatDuration('forest-rabbit', 45)).toBeGreaterThanOrEqual(0.85);
    expect(computeHuntEatDuration('forest-rabbit', 45)).toBeLessThan(rabbit0);

    // 3. Food poisoning risk: mushrooms riskier than berries, reduced by path mastery, halved by Keen Nose (>=25)
    expect(STOMACH_ACHE_DURATION).toBe(5.0);
    const pBerry = computeFoodPoisonChance('forage', 'berry', 0, 0);
    const pMush = computeFoodPoisonChance('forage', 'mushroom', 0, 0);
    const pHunt = computeFoodPoisonChance('hunt', 'forest-rabbit', 0, 0);
    expect(pMush).toBeGreaterThan(pBerry);
    expect(pHunt).toBeGreaterThan(pBerry);
    expect(computeFoodPoisonChance('forage', 'mushroom', 30, 0)).toBeLessThan(pMush);
    expect(computeFoodPoisonChance('forage', 'mushroom', 0, 25)).toBeCloseTo(pMush * 0.5, 4);
    expect(computeFoodPoisonChance('hunt', 'moss-tortoise', 30, 25)).toBeLessThan(pHunt * 0.5);

    // 4. Buffed Human Hunter bullet speed (1020 px/s) and lethal damage (~38% MaxHP, min 34)
    const statsLow = computeHunterBulletStats(80, 1);
    const statsHigh = computeHunterBulletStats(200, 1);
    expect(statsLow.speed).toBe(1020);
    expect(statsLow.damage).toBe(34);
    expect(statsHigh.damage).toBe(Math.round(200 * 0.38));
    expect(statsHigh.wildDamageRatio).toBeGreaterThanOrEqual(0.85);
    expect(statsHigh.bossDamageMult).toBeGreaterThanOrEqual(2.8);
  });
});



