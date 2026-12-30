import { I18n, SafeStorage } from '../../engine';
import type { HubLocale, HubMountContext, MiniGameEntry, MiniGameHandle } from '../../hub/types';
import { CrabEvoGame } from './CrabEvoGame';
import type { SandboxPresetId } from './CrabEvoGame';
import { getCardArtUrl, isFullSceneCardArt, preloadAllCardArt } from './cardArt';
import { DIFFICULTY_ORDER, getDifficultyConfig, isValidDifficulty } from './difficulty';
import { PATH_COLORS, computeSurvivalTitle } from './evolution';
import {
  renderForestKingGuideHtml,
  renderPauseEvolutionPanelHtml,
  renderPlaytestHudHtml,
  renderSkillLabHtml,
  renderSkillPreviewPanelHtml,
} from './guide';
import type { SkillLabTab } from './guide';
import { CRAB_LOCALES } from './locales';
import type { CrabTextKey } from './locales';
import {
  ALL_PREVIEW_SKILL_IDS,
  SkillPreviewPlayer,
  buildSkillPreviewSpec,
  isFusionPreviewId,
} from './skillPreview';
import type { SkillPreviewId } from './skillPreview';
import type {
  CoreStatId,
  CrabPhase,
  CrabRunSummary,
  CrabSaveData,
  DifficultyId,
  EvoCard,
  EvoPath,
} from './types';

const DEFAULT_SAVE: CrabSaveData = {
  bestTime: 0,
  bestKills: 0,
  clears: 0,
  totalRuns: 0,
  difficulty: 'normal',
  clearedDifficulties: [],
  playtestMode: false,
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function loadCrabSave(): CrabSaveData {
  const loaded = new SafeStorage<CrabSaveData>('crab-evo-save', 1, DEFAULT_SAVE).load();
  if (!isValidDifficulty(loaded.difficulty)) loaded.difficulty = 'normal';
  if (!Array.isArray(loaded.clearedDifficulties)) loaded.clearedDifficulties = [];
  return loaded;
}

function mountCrabEvo(ctx: HubMountContext): MiniGameHandle {
  preloadAllCardArt();
  const storage = new SafeStorage<CrabSaveData>('crab-evo-save', 1, DEFAULT_SAVE);
  const saveData = loadCrabSave();
  const i18n = new I18n<HubLocale, CrabTextKey>(ctx.getSharedSettings().locale, CRAB_LOCALES);

  let currentFps = 60;
  let lastSummary: CrabRunSummary | null = null;
  let activeChoices: EvoCard[] = [];
  let showGuide = false;
  let showSkillLab = false;
  let skillLabTab: SkillLabTab = 'forms';
  let previewSkillId: SkillPreviewId | null = null;
  let previewExpanded = true;
  let previewSimApex: boolean | undefined = undefined;
  let previewPlayer: SkillPreviewPlayer | null = null;
  let playtestMode = Boolean(saveData.playtestMode);
  let playtestToolsExpanded = false;
  let destroyed = false;

  const stopPreviewPlayer = () => {
    if (previewPlayer) {
      previewPlayer.destroy();
      previewPlayer = null;
    }
  };

  const game = new CrabEvoGame(
    ctx.canvas,
    ctx.audio,
    {
      onPhaseChange: (phase, summary, choices) => {
        if (destroyed) return;
        lastSummary = summary;
        activeChoices = choices ?? [];
        renderUI(phase);
      },
      onHudUpdate: (summary, fps) => {
        if (destroyed) return;
        currentFps = fps;
        lastSummary = summary;
        renderHud(summary);
        renderDebugPanel();
      },
      onRunFinished: (summary) => {
        saveData.totalRuns += 1;
        if (summary.survivalTime > saveData.bestTime) {
          saveData.bestTime = Math.floor(summary.survivalTime);
        }
        if (summary.kills > saveData.bestKills) {
          saveData.bestKills = summary.kills;
        }
        if (summary.bossDefeated) {
          saveData.clears += 1;
          if (!saveData.clearedDifficulties.includes(summary.difficulty)) {
            saveData.clearedDifficulties.push(summary.difficulty);
          }
        }
        storage.save(saveData);
      },
    },
    saveData.difficulty,
  );

  const selectDifficulty = (diffId: DifficultyId, phase: CrabPhase) => {
    ctx.audio.playClick();
    saveData.difficulty = diffId;
    storage.save(saveData);
    game.setDifficulty(diffId);
    renderUI(phase);
  };

  const renderDifficultySelector = () => {
    const active = saveData.difficulty;
    const activeCfg = getDifficultyConfig(active);
    const pills = DIFFICULTY_ORDER.map((id) => {
      const cfg = getDifficultyConfig(id);
      const isSelected = id === active;
      const cleared = saveData.clearedDifficulties.includes(id);
      return `
        <button
          class="diff-pill ${isSelected ? 'active' : ''}"
          data-diff-id="${id}"
          style="--diff-color:${cfg.color};"
          type="button"
        >
          <span>${i18n.t(`diff_${id}` as CrabTextKey)}${cleared ? ' ✓' : ''}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="diff-box">
        <div class="diff-header">
          <span class="diff-title">${i18n.t('difficultyLabel')}</span>
          <span class="diff-current" style="color:${activeCfg.color};">${i18n.t(`diff_${active}` as CrabTextKey)}</span>
        </div>
        <div class="diff-pills">${pills}</div>
        <div class="diff-desc">${i18n.t(`diff_${active}_desc` as CrabTextKey)}</div>
      </div>
    `;
  };

  const bindDifficultySelector = (phase: CrabPhase) => {
    ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-diff-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.diffId;
        if (isValidDifficulty(id)) selectDifficulty(id, phase);
      });
    });
  };

  const renderHud = (s: CrabRunSummary) => {
    const xpPct = Math.min(100, Math.round((s.xp / Math.max(1, s.xpNeeded)) * 100));
    const hpPct = Math.min(100, Math.round((s.hp / Math.max(1, s.maxHp)) * 100));
    const skillReady = s.skillCooldown <= 0.05;
    const isFusion = s.fusionSkill !== null;
    const skillName = isFusion
      ? i18n.t(`fusion_${s.fusionSkill}` as CrabTextKey)
      : i18n.t(`skill_${s.primarySkillStat}` as CrabTextKey);
    const pathColor = s.creatureForm === 'proto' ? '#94d2bd' : PATH_COLORS[s.dominantPath];
    const primaryPts = s.pathPoints[s.dominantPath];
    const formName = s.pureMasteryPath
      ? i18n.t(`pure_${s.pureMasteryPath}` as CrabTextKey)
      : i18n.t(`form_${s.creatureForm}` as CrabTextKey);
    const diffCfg = getDifficultyConfig(s.difficulty);

    const secReady = s.secondarySkillCooldown <= 0.05;
    const secPath = s.secondarySkillPath ?? s.secondaryPath;
    const secColor = secPath ? PATH_COLORS[secPath] : '#fde047';
    const secReadyTag = isFusion ? '副招' : '共鳴';
    const secSkillHtml = s.secondarySkillStat
      ? `<button
          class="skill-fab skill-fab-secondary ${secReady ? 'ready' : 'cooling'}"
          id="btn-secondary-skill"
          style="--skill-color: ${secColor};"
        >
          <span class="skill-fab-label">${i18n.t(`skill_${s.secondarySkillStat}` as CrabTextKey)}</span>
          <span class="skill-fab-cd">${secReady ? secReadyTag : `${s.secondarySkillCooldown.toFixed(1)}s`}</span>
        </button>`
      : '';

    const synBadge = s.pureMasteryPath
      ? `<span class="badge badge-nature" style="color:#fef08a;border-color:${pathColor};">✨ 專精・${i18n.t(`pure_${s.pureMasteryPath}` as CrabTextKey)}</span>`
      : s.fusionSkill
        ? `<span class="badge badge-nature" style="color:#f472b6;border-color:#f472b6;">✦ ${i18n.t(`fusion_${s.fusionSkill}` as CrabTextKey)}</span>`
        : s.activeSynergy
          ? `<span class="badge badge-nature" style="color:#fde047;border-color:#fde047;">★ ${i18n.t(`syn_${s.activeSynergy}` as CrabTextKey)}</span>`
          : '';

    const weatherBadge =
      s.weather === 'extreme-cold'
        ? `<span class="badge badge-nature" style="color:#7dd3fc;border-color:#38bdf8;">🥶 極寒${s.weatherTimer > 0 ? ` ${Math.ceil(s.weatherTimer)}s` : ''}</span>`
        : s.weather === 'cold'
          ? `<span class="badge badge-nature" style="color:#38bdf8;border-color:#38bdf8;">❄️ 寒流 ${Math.ceil(s.weatherTimer)}s</span>`
          : s.weather === 'extreme-heat'
            ? `<span class="badge badge-nature" style="color:#fb923c;border-color:#f97316;">🔥 酷熱${s.weatherTimer > 0 ? ` ${Math.ceil(s.weatherTimer)}s` : ''}</span>`
            : s.weather === 'heat'
              ? `<span class="badge badge-nature" style="color:#fdba74;border-color:#fb923c;">☀️ 熱浪 ${Math.ceil(s.weatherTimer)}s</span>`
              : s.forecastWeather
                ? `<span class="badge badge-nature" style="color:#fef08a;border-color:#eab308;">${
                    s.forecastWeather === 'cold' || s.forecastWeather === 'extreme-cold' ? '❄️' : '🔥'
                  } 預兆 ${Math.ceil(s.forecastCountdown)}s</span>`
                : '';

    const nightBadge =
      s.nightFactor >= 0.45
        ? `<span class="badge badge-nature" style="color:#c7d2fe;border-color:#818cf8;">🌙 黑夜</span>`
        : '';

    const biomeBadge =
      s.biome === 'icefield'
        ? `<span class="badge badge-nature" style="color:#bae6fd;border-color:#38bdf8;">❄️ 冰原</span>`
        : s.biome === 'volcano'
          ? `<span class="badge badge-nature" style="color:#fed7aa;border-color:#f97316;">🌋 火山</span>`
          : '';

    const capLocked = !s.endlessMode && s.level >= s.levelCap;
    const capBadge = capLocked
      ? `<span class="badge badge-nature" style="color:#f472b6;border-color:#f472b6;">🔒 上限 Lv.${s.levelCap} · 擊破冰原/火山霸主或首領突破</span>`
      : '';

    const hunterBadge = s.hunterActive
      ? `<span class="badge badge-nature" style="color:#fecaca;border-color:#ef4444;">${
          s.hunterState === 'aim'
            ? '🎯 獵人鎖定！快閃避'
            : `🎯 獵人巡邏 ${Math.ceil(s.hunterTimer ?? 0)}s`
        }</span>`
      : (s.hunterOmenCountdown ?? 0) > 0
        ? `<span class="badge badge-nature" style="color:#fca5a5;border-color:#f87171;">⚠️ 獵人逼近 ${Math.ceil(s.hunterOmenCountdown ?? 0)}s</span>`
        : '';

    const debuffStatShort: Partial<Record<CoreStatId, string>> = {
      attack: '攻',
      lifesteal: '吸',
      crit: '暴',
      hp: '血',
      defense: '防',
      shieldRate: '盾',
      attackSpeed: '攻速',
      moveSpeed: '移速',
      attackRange: '射程',
    };
    const debuffBadges = (s.activeDebuffs ?? [])
      .map((d) => {
        const ico = d.source === 'bee-sting' ? '🐝' : d.source === 'falcon-dive' ? '🦅' : '🐾';
        const nm = debuffStatShort[d.stat] ?? d.stat;
        return `<span class="badge badge-nature" style="color:#fecaca;border-color:#ef4444;">${ico} ${nm}-${Math.round(d.ratio * 100)}% ${Math.ceil(d.timer)}s</span>`;
      })
      .join('');

    const statusBadges = [
      biomeBadge,
      weatherBadge,
      nightBadge,
      s.inCave
        ? `<span class="badge badge-nature" style="color:#fde68a;border-color:#d97706;">🪨 岩洞庇護</span>`
        : '',
      debuffBadges,
      hunterBadge,
      capBadge,
      (s.trapSnareTimer ?? 0) > 0
        ? `<span class="badge badge-nature" style="color:#fca5a5;border-color:#ef4444;">🪤 定身 ${(s.trapSnareTimer ?? 0).toFixed(1)}s</span>`
        : '',
      (s.lightningActiveCount ?? 0) > 0
        ? `<span class="badge badge-nature" style="color:#fef08a;border-color:#38bdf8;">⚡ 雷擊預警×${s.lightningActiveCount}</span>`
        : '',
      (s.bloomRegenTimer ?? 0) > 0
        ? `<span class="badge badge-nature" style="color:#86efac;border-color:#4ade80;">🌿 綻放回血 ${(s.bloomRegenTimer ?? 0).toFixed(1)}s</span>`
        : '',
      s.heatStunTimer > 0 ? `<span class="badge badge-nature" style="color:#fb923c;border-color:#f97316;">💫 昏迷</span>` : '',
      s.chillSlowTimer > 0 ? `<span class="badge badge-nature" style="color:#7dd3fc;border-color:#38bdf8;">🥶 緩速</span>` : '',
      s.overdriveStacks > 0 ? `<span class="badge badge-nature" style="color:#fda4af;border-color:#f43f5e;">超限 x${s.overdriveStacks}</span>` : '',
      s.barrierShield > 0 ? `<span class="badge badge-nature" style="color:#fde68a;border-color:#fbbf24;">🛡️ ${s.barrierShield}</span>` : '',
      (s.crimsonMawTimer ?? 0) > 0
        ? `<span class="badge badge-nature" style="color:#fda4af;border-color:#e11d48;">🩸 吸血+${Math.round((s.crimsonMawLifestealBonus ?? 0) * 100)}% ${(s.crimsonMawTimer ?? 0).toFixed(1)}s</span>`
        : '',
      s.frenzyTimer > 0 ? `<span class="badge badge-nature" style="color:#fed7aa;border-color:#fb923c;">飽食+30%</span>` : '',
      s.flightTimer > 0 ? `<span class="badge badge-nature" style="color:#bae6fd;border-color:#38bdf8;">飛空 ${s.flightTimer.toFixed(1)}s</span>` : '',
      s.ambushStacks > 0 ? `<span class="badge badge-nature" style="color:#d9f99d;border-color:#84cc16;">伏擊</span>` : '',
      s.climateMasteryActive === 'cold'
        ? `<span class="badge badge-nature" style="color:#7dd3fc;border-color:#38bdf8;">❄️ 極寒主宰</span>`
        : s.climateMasteryActive === 'heat'
          ? `<span class="badge badge-nature" style="color:#fdba74;border-color:#f97316;">🔥 炎域主宰</span>`
          : '',
      (s.biomeTemperProgress ?? 0) > 0.04
        ? `<span class="badge badge-nature" style="color:#fde047;border-color:#eab308;">🛡️ 極境鍛體 ${Math.round((s.biomeTemperProgress ?? 0) * 100)}%</span>`
        : '',
      s.shelterFatigued
        ? `<span class="badge badge-nature" style="color:#fca5a5;border-color:#f87171;">💤 該出門探索</span>`
        : s.vitalityActive
          ? `<span class="badge badge-nature" style="color:#bbf7d0;border-color:#4ade80;">✨ 精力充沛</span>`
          : '',
    ].join('');

    const locale = ctx.getSharedSettings().locale;
    const playtestHtml = playtestMode
      ? renderPlaytestHudHtml(s, locale, playtestToolsExpanded, game.getDebugOptions().godMode)
      : '';

    ctx.hudEl.innerHTML = `
      <div class="crab-hud-panel">
        <div class="hud-row">
          <div class="hud-score-box">
            <div class="crab-timer">⏱ ${formatTime(s.survivalTime)}${s.endlessMode ? ' ∞' : ' / 9:00'}</div>
            <div class="crab-hud-sub">Lv.${s.level}${s.endlessMode ? '' : `/${s.levelCap}`} · ${i18n.t('kills')} ${s.kills} · <span style="color:${diffCfg.color};">${i18n.t(`diff_${s.difficulty}` as CrabTextKey)}</span></div>
          </div>
          <div class="hud-badges">
            <span class="badge badge-nature" style="color:${pathColor};border-color:${pathColor};">${formName}${primaryPts > 0 ? ` ${primaryPts}` : ''}</span>
            <button class="hud-playtest-btn" id="btn-skill-lab-hud" aria-label="Skill Overview & Test" title="升級技能總覽與實測">📚</button>
            <button class="hud-playtest-btn ${playtestMode ? 'on' : ''}" id="btn-playtest-hud" aria-label="Playtest Mode" title="實測模式">🧪</button>
            <button class="hud-pause-btn hud-pause-nature" id="btn-pause" aria-label="Pause">II</button>
          </div>
        </div>

        <div class="crab-bars">
          <div class="bar-track bar-track-nature">
            <div class="bar-fill-hp" style="width:${hpPct}%"></div>
            <span class="bar-label-inline">HP ${s.hp} / ${s.maxHp}</span>
          </div>
          <div class="bar-track bar-track-sm bar-track-nature">
            <div class="bar-fill-xp" style="width:${xpPct}%"></div>
          </div>
        </div>
      </div>

      ${synBadge || statusBadges ? `<div class="hud-badges" style="flex-wrap:wrap;">${synBadge}${statusBadges}</div>` : ''}

      ${playtestHtml}

      ${
        s.bossHpRatio !== null
          ? `<div class="boss-banner">
              <div class="boss-label">👑 ${i18n.t(`bossName_${s.activeBossTier ?? 1}` as CrabTextKey)}${
                s.bossEndureRemaining != null
                  ? ` · <span style="color:#fde68a;">${
                      locale === 'zh-TW'
                        ? `撐過 ${Math.ceil(s.bossEndureRemaining)}s 即可過關`
                        : `Endure ${Math.ceil(s.bossEndureRemaining)}s`
                    }</span>`
                  : ''
              }</div>
              <div class="bar-track bar-track-nature"><div class="bar-fill-boss" style="width:${Math.round(s.bossHpRatio * 100)}%"></div></div>
              ${
                s.bossPeaceEligible
                  ? `<div style="margin-top:3px;font-size:10px;font-weight:800;color:#86efac;">🌿 ${
                      locale === 'zh-TW'
                        ? `森林共鳴就緒：靠近安撫首領 ${Math.round((s.bossPeaceProgress ?? 0) * 100)}%`
                        : `Forest Harmony Ready: Approach to Calm ${Math.round((s.bossPeaceProgress ?? 0) * 100)}%`
                    }</div>`
                  : ''
              }
            </div>`
          : ''
      }

      ${secSkillHtml}

      <button
        class="skill-fab ${skillReady ? 'ready' : 'cooling'} ${s.isApexSkill ? 'apex' : ''}"
        id="btn-active-skill"
        style="--skill-color: ${isFusion ? '#f472b6' : s.isApexSkill ? '#fbbf24' : pathColor};"
      >
        <span class="skill-fab-label">${isFusion ? `✦ ${skillName}` : s.isApexSkill ? `★ ${skillName}` : skillName}</span>
        <span class="skill-fab-cd">${skillReady ? (isFusion ? '融合' : s.isApexSkill ? 'APEX' : 'READY') : `${s.skillCooldown.toFixed(1)}s`}</span>
      </button>
    `;

    const openSkillLab = () => {
      ctx.audio.playClick();
      showSkillLab = true;
      showGuide = false;
      if (game.getPhase() === 'playing') {
        game.pause();
      } else {
        renderUI(game.getPhase());
      }
    };

    document.getElementById('btn-pause')?.addEventListener('click', () => {
      showSkillLab = false;
      game.pause();
    });
    document.getElementById('btn-skill-lab-hud')?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      openSkillLab();
    });
    document.getElementById('btn-playtest-hud')?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      ctx.audio.playClick();
      playtestMode = !playtestMode;
      saveData.playtestMode = playtestMode;
      storage.save(saveData);
      renderHud(game.getSummary());
    });
    const bindPt = (id: string, fn: () => void) => {
      document.getElementById(id)?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        fn();
        renderHud(game.getSummary());
      });
    };
    bindPt('pt-toggle-tools', () => {
      playtestToolsExpanded = !playtestToolsExpanded;
    });
    document.getElementById('pt-lab')?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      openSkillLab();
    });
    bindPt('pt-lvl', () => game.debugForceLevelUp());
    bindPt('pt-gene', () => game.debugGrantSpeciesLeapGene());
    bindPt('pt-ice', () => game.debugTeleportBiome('icefield'));
    bindPt('pt-fire', () => game.debugTeleportBiome('volcano'));
    bindPt('pt-forest', () => game.debugTeleportBiome('forest'));
    bindPt('pt-wth', () => game.debugCycleWeather());
    bindPt('pt-night', () => game.debugToggleDayNight());
    bindPt('pt-hunter', () => game.debugSpawnHunterNow());
    bindPt('pt-lightning', () => game.debugSpawnLightningStorm());
    bindPt('pt-god', () => {
      const cur = game.getDebugOptions();
      game.setDebugOptions({ godMode: !cur.godMode });
      renderDebugPanel();
    });
    document.getElementById('btn-active-skill')?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      game.triggerActiveSkill();
    });
    document.getElementById('btn-secondary-skill')?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      game.triggerSecondarySkill();
    });
    syncDebugPanelPosition();
  };

  const syncDebugPanelPosition = () => {
    if (ctx.debugEl.classList.contains('hidden')) return;
    if (!ctx.hudEl.classList.contains('hidden') && ctx.hudEl.offsetHeight > 0) {
      ctx.debugEl.style.top = `${ctx.hudEl.offsetHeight + 4}px`;
    } else {
      ctx.debugEl.style.top = '';
    }
  };

  const renderDebugPanel = () => {
    if (!ctx.getSharedSettings().debugEnabled) {
      ctx.debugEl.classList.add('hidden');
      ctx.debugEl.style.top = '';
      return;
    }
    const dbg = game.getDebugOptions();
    ctx.debugEl.classList.remove('hidden');

    if (!ctx.debugEl.querySelector('#crab-dbg-fps')) {
      ctx.debugEl.innerHTML = `
        <span id="crab-dbg-fps"></span>
        <div class="debug-actions">
          <button class="debug-chip" id="dbg-hit">BOX</button>
          <button class="debug-chip" id="dbg-god">GOD</button>
          <button class="debug-chip" id="dbg-lvl">LVL+</button>
          <button class="debug-chip" id="dbg-boss">BOSS</button>
          <button class="debug-chip" id="dbg-wth">WTH</button>
        </div>
      `;
      ctx.debugEl.querySelector('#dbg-hit')?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const cur = game.getDebugOptions();
        game.setDebugOptions({ showHitboxes: !cur.showHitboxes });
        renderDebugPanel();
      });
      ctx.debugEl.querySelector('#dbg-god')?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const cur = game.getDebugOptions();
        game.setDebugOptions({ godMode: !cur.godMode });
        renderDebugPanel();
      });
      ctx.debugEl.querySelector('#dbg-lvl')?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        game.debugForceLevelUp();
      });
      ctx.debugEl.querySelector('#dbg-boss')?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        game.debugSpawnBossNow();
      });
      ctx.debugEl.querySelector('#dbg-wth')?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        game.debugCycleWeather();
      });
    }

    const fpsEl = ctx.debugEl.querySelector('#crab-dbg-fps');
    if (fpsEl) {
      fpsEl.textContent = `FPS:${currentFps} · #${__APP_COMMIT__}`;
    }
    ctx.debugEl.querySelector('#dbg-hit')?.classList.toggle('on', dbg.showHitboxes);
    ctx.debugEl.querySelector('#dbg-god')?.classList.toggle('on', dbg.godMode);
    syncDebugPanelPosition();
  };

  const renderUI = (phase: CrabPhase) => {
    if (phase === 'menu' || phase === 'gameover' || phase === 'victory') {
      showSkillLab = false;
    }
    stopPreviewPlayer();
    if (phase === 'playing') {
      showSkillLab = false;
      ctx.hudEl.classList.remove('hidden');
      ctx.overlayEl.classList.add('hidden');
      renderDebugPanel();
      return;
    }

    ctx.overlayEl.classList.remove('hidden');
    if (phase === 'menu') ctx.hudEl.classList.add('hidden');
    else ctx.hudEl.classList.remove('hidden');
    renderDebugPanel();

    if (showGuide) {
      ctx.overlayEl.innerHTML = renderForestKingGuideHtml(ctx.getSharedSettings().locale);
      document.getElementById('btn-close-guide')?.addEventListener('click', () => {
        ctx.audio.playClick();
        showGuide = false;
        renderUI(phase);
      });
      return;
    }

    if (showSkillLab && phase === 'paused') {
      const s = game.getSummary();
      lastSummary = s;
      const locale = ctx.getSharedSettings().locale;
      const resolveActivePreviewId = (): SkillPreviewId => {
        if (previewSkillId) return previewSkillId;
        if (s.fusionSkill && isFusionPreviewId(s.fusionSkill)) return s.fusionSkill;
        return s.primarySkillStat;
      };
      const activePreviewId = resolveActivePreviewId();
      previewSkillId = activePreviewId;
      const initialSpec = buildSkillPreviewSpec(
        activePreviewId,
        game.getStatsSnapshot(),
        s.level,
        locale,
        previewSimApex,
      );

      ctx.overlayEl.innerHTML = renderSkillLabHtml(
        s,
        locale,
        skillLabTab,
        game.getDebugOptions().godMode,
        initialSpec,
        previewExpanded,
      );

      const bindPreviewViewport = (spec: ReturnType<typeof buildSkillPreviewSpec>) => {
        stopPreviewPlayer();
        // Highlight active preview buttons without resetting list scroll
        ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-lab-preview]').forEach((b) => {
          b.classList.toggle('on', b.dataset.labPreview === spec.id);
        });

        if (previewExpanded) {
          const canvas = document.getElementById('skill-preview-canvas') as HTMLCanvasElement | null;
          if (canvas) {
            previewPlayer = new SkillPreviewPlayer(canvas, spec);
          }
        }

        const refreshPreviewInPlace = () => {
          const mountEl = document.getElementById('lab-preview-mount');
          if (!mountEl) return;
          const nextSummary = game.getSummary();
          const nextId = previewSkillId ?? resolveActivePreviewId();
          const nextSpec = buildSkillPreviewSpec(
            nextId,
            game.getStatsSnapshot(),
            nextSummary.level,
            locale,
            previewSimApex,
          );
          mountEl.innerHTML = renderSkillPreviewPanelHtml(nextSpec, locale, previewExpanded);
          bindPreviewViewport(nextSpec);
        };

        document.getElementById('preview-btn-toggle')?.addEventListener('click', () => {
          ctx.audio.playClick();
          previewExpanded = !previewExpanded;
          refreshPreviewInPlace();
        });
        document.getElementById('preview-btn-replay')?.addEventListener('click', () => {
          ctx.audio.playClick();
          previewPlayer?.replay();
        });
        document.getElementById('preview-btn-apex')?.addEventListener('click', () => {
          ctx.audio.playClick();
          previewSimApex = !spec.isApexSimulated;
          refreshPreviewInPlace();
        });
        document.getElementById('preview-btn-prev')?.addEventListener('click', () => {
          ctx.audio.playClick();
          const idx = ALL_PREVIEW_SKILL_IDS.indexOf(spec.id);
          const prevIdx = (idx - 1 + ALL_PREVIEW_SKILL_IDS.length) % ALL_PREVIEW_SKILL_IDS.length;
          previewSkillId = ALL_PREVIEW_SKILL_IDS[prevIdx];
          previewExpanded = true;
          refreshPreviewInPlace();
        });
        document.getElementById('preview-btn-next')?.addEventListener('click', () => {
          ctx.audio.playClick();
          const idx = ALL_PREVIEW_SKILL_IDS.indexOf(spec.id);
          const nextIdx = (idx + 1) % ALL_PREVIEW_SKILL_IDS.length;
          previewSkillId = ALL_PREVIEW_SKILL_IDS[nextIdx];
          previewExpanded = true;
          refreshPreviewInPlace();
        });
        document.getElementById('preview-btn-live-cast')?.addEventListener('click', () => {
          ctx.audio.playClick();
          stopPreviewPlayer();
          if (isFusionPreviewId(spec.id)) {
            game.debugApplyPresetBuild(`fusion-${spec.id}`);
            showSkillLab = false;
            game.debugCastSkillNow();
          } else {
            showSkillLab = false;
            game.debugCastSkillNow(spec.id);
          }
        });
      };

      bindPreviewViewport(initialSpec);

      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-lab-preview]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetId = btn.dataset.labPreview as SkillPreviewId | undefined;
          if (!targetId) return;
          ctx.audio.playClick();
          previewSkillId = targetId;
          previewExpanded = true;
          const mountEl = document.getElementById('lab-preview-mount');
          if (!mountEl) return;
          const curSummary = game.getSummary();
          const nextSpec = buildSkillPreviewSpec(
            targetId,
            game.getStatsSnapshot(),
            curSummary.level,
            locale,
            previewSimApex,
          );
          mountEl.innerHTML = renderSkillPreviewPanelHtml(nextSpec, locale, true);
          bindPreviewViewport(nextSpec);
        });
      });

      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-lab-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tab = btn.dataset.labTab as SkillLabTab | undefined;
          if (tab) {
            ctx.audio.playClick();
            skillLabTab = tab;
            renderUI(phase);
          }
        });
      });

      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-lab-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = btn.dataset.labPreset as SandboxPresetId | undefined;
          if (preset) {
            game.debugApplyPresetBuild(preset);
            if (preset.startsWith('fusion-')) {
              const syn = preset.replace('fusion-', '');
              if (isFusionPreviewId(syn)) previewSkillId = syn;
            } else {
              previewSkillId = null;
            }
            renderUI(phase);
          }
        });
      });

      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-lab-preset-cast]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = btn.dataset.labPresetCast as SandboxPresetId | undefined;
          if (preset) {
            game.debugApplyPresetBuild(preset);
            showSkillLab = false;
            game.debugCastSkillNow();
          }
        });
      });

      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-lab-stat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const statId = btn.dataset.labStat as CoreStatId | undefined;
          const val = Number(btn.dataset.labVal ?? '5');
          const mode = (btn.dataset.labMode === 'target' ? 'target' : 'add') as 'add' | 'target';
          if (statId) {
            game.debugAdjustStat(statId, val, mode);
            previewSkillId = statId;
            renderUI(phase);
          }
        });
      });

      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-lab-cast]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const statId = btn.dataset.labCast as CoreStatId | undefined;
          showSkillLab = false;
          game.debugCastSkillNow(statId);
        });
      });

      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-lab-env]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cardId = btn.dataset.labEnv as
            | 'eco-fur'
            | 'eco-sweat'
            | 'eco-vision'
            | 'eco-perception'
            | undefined;
          const times = Number(btn.dataset.labTimes ?? '1');
          if (cardId) {
            game.debugApplyEnvCard(cardId, times);
            renderUI(phase);
          }
        });
      });

      document.getElementById('lab-cast-current')?.addEventListener('click', () => {
        showSkillLab = false;
        game.debugCastSkillNow();
      });
      document.getElementById('lab-act-wave')?.addEventListener('click', () => {
        game.debugSpawnTargetWave();
        showSkillLab = false;
        game.resume();
      });
      document.getElementById('lab-act-cd')?.addEventListener('click', () => {
        game.debugResetCooldowns();
        renderUI(phase);
      });
      document.getElementById('lab-act-hunter')?.addEventListener('click', () => {
        showSkillLab = false;
        game.resume();
        game.debugSpawnHunterNow();
      });
      document.getElementById('lab-act-lightning')?.addEventListener('click', () => {
        showSkillLab = false;
        game.resume();
        game.debugSpawnLightningStorm();
      });
      document.getElementById('lab-act-boss')?.addEventListener('click', () => {
        showSkillLab = false;
        game.resume();
        game.debugSpawnBossNow();
      });
      document.getElementById('lab-act-wth')?.addEventListener('click', () => {
        showSkillLab = false;
        game.resume();
        game.debugCycleWeather();
      });
      document.getElementById('lab-act-night')?.addEventListener('click', () => {
        showSkillLab = false;
        game.resume();
        game.debugToggleDayNight();
      });
      document.getElementById('lab-act-god')?.addEventListener('click', () => {
        const cur = game.getDebugOptions();
        game.setDebugOptions({ godMode: !cur.godMode });
        renderDebugPanel();
        renderUI(phase);
      });
      document.getElementById('btn-close-lab')?.addEventListener('click', () => {
        ctx.audio.playClick();
        showSkillLab = false;
        game.resume();
      });
      return;
    }

    const guideBtnLabel =
      ctx.getSharedSettings().locale === 'zh-TW' ? '📖 遊戲說明書' : '📖 Game Guide';

    if (phase === 'menu') {
      const isZh = ctx.getSharedSettings().locale === 'zh-TW';
      const playtestBtnLabel = isZh
        ? `🧪 實測模式：${playtestMode ? '開啟' : '關閉'}`
        : `🧪 Playtest: ${playtestMode ? 'ON' : 'OFF'}`;
      ctx.overlayEl.innerHTML = `
        <div class="card card-nature">
          <div class="title-block">
            <h1 class="crab-title">${i18n.t('title')}</h1>
            <p class="game-subtitle">${i18n.t('subtitle')}</p>
          </div>
          <div class="stat-strip">
            <div class="stat-box stat-box-nature">
              <div class="stat-label">${i18n.t('bestTime')}</div>
              <div class="stat-val" style="color:#fde047;">${formatTime(saveData.bestTime)}</div>
            </div>
            <div class="stat-box stat-box-nature">
              <div class="stat-label">${i18n.t('clears')}</div>
              <div class="stat-val" style="color:#86efac;">${saveData.clears}</div>
            </div>
          </div>
          ${renderDifficultySelector()}
          <div class="path-pills">
            <span class="path-pill" style="border-color:${PATH_COLORS.offense};color:${PATH_COLORS.offense};">${i18n.t('path_offense')}</span>
            <span class="path-pill" style="border-color:${PATH_COLORS.defense};color:${PATH_COLORS.defense};">${i18n.t('path_defense')}</span>
            <span class="path-pill" style="border-color:${PATH_COLORS.agility};color:${PATH_COLORS.agility};">${i18n.t('path_agility')}</span>
            <span class="path-pill" style="border-color:${PATH_COLORS.forest};color:${PATH_COLORS.forest};">${i18n.t('path_forest')}</span>
          </div>
          <button class="btn btn-nature" id="btn-play">${i18n.t('play')}</button>
          <button class="btn btn-secondary playtest-menu-toggle ${playtestMode ? 'on' : ''}" id="btn-playtest-menu" type="button">${playtestBtnLabel}</button>
          <div class="btn-row">
            <button class="btn btn-secondary" id="btn-guide">${guideBtnLabel}</button>
            <button class="btn btn-ghost" id="btn-hub">${i18n.t('hub')}</button>
          </div>
          <p class="hint-text">${i18n.t('hintControls')}</p>
        </div>
      `;
      bindDifficultySelector(phase);
      document.getElementById('btn-play')?.addEventListener('click', () => game.startRun());
      document.getElementById('btn-playtest-menu')?.addEventListener('click', () => {
        ctx.audio.playClick();
        playtestMode = !playtestMode;
        saveData.playtestMode = playtestMode;
        storage.save(saveData);
        renderUI(phase);
      });
      document.getElementById('btn-guide')?.addEventListener('click', () => {
        ctx.audio.playClick();
        showGuide = true;
        renderUI(phase);
      });
      document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
      return;
    }

    if (phase === 'levelup') {
      const s = lastSummary ?? game.getSummary();
      const locale = ctx.getSharedSettings().locale;
      const isZh = locale === 'zh-TW';
      const pathShortLabels: Record<EvoPath, string> = isZh
        ? { offense: '攻 +5', defense: '防 +5', agility: '敏 +5', forest: '森 +5' }
        : { offense: 'Off +5', defense: 'Def +5', agility: 'Agi +5', forest: 'For +5' };
      const cardsHtml = activeChoices
        .map((card) => {
          const color = card.path ? PATH_COLORS[card.path] : '#38bdf8';
          const slotLabel = i18n.t(`slot_${card.slot}` as CrabTextKey);
          const name = i18n.t(`card_${card.id}_name` as CrabTextKey);
          const desc = i18n.t(`card_${card.id}_desc` as CrabTextKey);
          const artUrl = getCardArtUrl(card.id);
          const fullSceneCls = isFullSceneCardArt(card.id) ? 'full-scene' : '';
          const artHtml = artUrl
            ? `<img class="evo-card-art ${fullSceneCls}" src="${artUrl}" alt="${name}" />`
            : `<span class="evo-card-art-fallback">${card.icon}</span>`;

          let progressBadge = slotLabel;
          let isMilestone = false;
          if (card.statId && card.path) {
            const cur = s.statPoints[card.statId];
            const next = cur + 5;
            const pathTag = pathShortLabels[card.path];
            if (cur < 15 && next >= 15) {
              progressBadge = `${pathTag} · ${cur}→${next} ★${isZh ? '覺醒' : 'TIER 1'}`;
              isMilestone = true;
            } else if (cur < 30 && next >= 30) {
              progressBadge = `${pathTag} · ${cur}→${next} ★${isZh ? '極限' : 'APEX'}`;
              isMilestone = true;
            } else {
              progressBadge = `${pathTag} · ${cur}→${next}`;
            }
          }
          return `
            <button class="evo-card ${isMilestone ? 'milestone' : ''}" data-card-id="${card.id}" style="--path-color:${color};">
              <div class="evo-card-head">
                <span class="evo-card-name">${name}</span>
                <span class="evo-card-path ${isMilestone ? 'milestone' : ''}" style="--badge-color:${isMilestone ? '#fde047' : color};">${progressBadge}</span>
              </div>
              <div class="evo-card-content">
                <div class="evo-card-art-stage ${fullSceneCls}">
                  ${artHtml}
                </div>
                <div class="evo-card-desc">${desc}</div>
              </div>
            </button>
          `;
        })
        .join('');

      const playtestBanner = playtestMode
        ? renderPlaytestHudHtml(s, locale, false, game.getDebugOptions().godMode)
        : '';

      const affinityLabels = isZh
        ? {
            offense: '🔥 狩獵傾向（攻系主線卡加權）',
            defense: '🛡️ 鍛甲傾向（防系主線卡加權）',
            agility: '⚡ 疾行傾向（敏系主線卡加權）',
            forest: '🌿 覓食傾向（森系主線卡加權）',
          }
        : {
            offense: '🔥 Hunt Affinity (Offense Slot 1 Boost)',
            defense: '🛡️ Temper Affinity (Defense Slot 1 Boost)',
            agility: '⚡ Kinetic Affinity (Agility Slot 1 Boost)',
            forest: '🌿 Forage Affinity (Forest Slot 1 Boost)',
          };
      const affinityPill = s.dominantAffinity
        ? `<div class="evo-affinity-pill" style="margin:6px auto 2px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;display:inline-block;background:rgba(15,23,42,0.55);border:1px solid ${PATH_COLORS[s.dominantAffinity]}88;color:${PATH_COLORS[s.dominantAffinity]};">🧬 ${affinityLabels[s.dominantAffinity]}</div>`
        : '';

      ctx.overlayEl.innerHTML = `
        <div class="card card-nature levelup-card">
          <div class="title-block">
            <h2 class="crab-title" style="font-size:22px;">${i18n.t('levelUpTitle')}</h2>
            <p class="game-subtitle" style="margin-top:3px;">${i18n.t('levelUpHint')}</p>
            ${affinityPill}
          </div>
          ${playtestBanner}
          <div class="evo-card-list">${cardsHtml}</div>
        </div>
      `;
      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-card-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.cardId;
          if (id) game.pickEvolution(id);
        });
      });
      return;
    }

    if (phase === 'paused') {
      const s = lastSummary ?? game.getSummary();
      const isZh = ctx.getSharedSettings().locale === 'zh-TW';
      const statusPanelHtml = renderPauseEvolutionPanelHtml(s, ctx.getSharedSettings().locale);
      ctx.overlayEl.innerHTML = `
        <div class="card card-nature pause-card">
          <div class="title-block"><h2 class="crab-title" style="font-size:22px;">${i18n.t('paused')}</h2></div>
          ${statusPanelHtml}
          <button class="btn btn-nature" id="btn-resume">${i18n.t('resume')}</button>
          <button class="btn btn-secondary playtest-menu-toggle on" id="btn-skill-lab-pause">${
            isZh ? '📚 升級技能總覽＆即時實測' : '📚 Skill Overview & Live Lab'
          }</button>
          <div class="btn-row">
            <button class="btn btn-secondary" id="btn-guide">${guideBtnLabel}</button>
            <button class="btn btn-secondary" id="btn-restart">${i18n.t('restart')}</button>
          </div>
          <button class="btn btn-ghost" id="btn-hub">${i18n.t('hub')}</button>
        </div>
      `;
      document.getElementById('btn-resume')?.addEventListener('click', () => game.resume());
      document.getElementById('btn-skill-lab-pause')?.addEventListener('click', () => {
        ctx.audio.playClick();
        showSkillLab = true;
        renderUI(phase);
      });
      document.getElementById('btn-guide')?.addEventListener('click', () => {
        ctx.audio.playClick();
        showGuide = true;
        renderUI(phase);
      });
      document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
      document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
      return;
    }

    const s = lastSummary ?? game.getSummary();
    const isZhEnd = ctx.getSharedSettings().locale === 'zh-TW';
    const survivalTitle = computeSurvivalTitle(s);
    const survivalTitleBanner = `
      <div style="padding:8px 11px;border-radius:12px;background:rgba(12,24,16,0.78);border:1.5px solid ${survivalTitle.color}88;text-align:center;">
        <div style="font-size:14px;font-weight:900;color:${survivalTitle.color};">${isZhEnd ? survivalTitle.titleZh : survivalTitle.titleEn}</div>
        <div style="font-size:11px;color:#d1fae5;margin-top:2px;">${isZhEnd ? survivalTitle.highlightZh : survivalTitle.highlightEn}</div>
      </div>
    `;
    if (phase === 'victory') {
      const isZh = isZhEnd;
      const styleMeta: Record<string, { titleZh: string; titleEn: string; descZh: string; descEn: string; color: string }> = {
        predator: {
          titleZh: '👑 荒野掠食之王誕生！',
          titleEn: '👑 APEX PREDATOR CROWNED!',
          descZh: '你以壓倒性狩獵實力擊敗 9:00 蒼穹古樹暴君！要進入無盡超限模式嗎？',
          descEn: 'You hunted down the 9:00 Elder Canopy Tyrant! Enter Endless Overdrive?',
          color: '#e05a47',
        },
        endurance: {
          titleZh: '👑 不滅磐石之王誕生！',
          titleEn: '👑 IMMORTAL BASTION CROWNED!',
          descZh: '你以堅不可摧的玄岩防禦征服 9:00 蒼穹古樹暴君考驗！要繼續無盡超限嗎？',
          descEn: 'You conquered the 9:00 Elder Canopy Tyrant trial through sheer resilience! Enter Endless Overdrive?',
          color: '#d99b26',
        },
        'sky-ghost': {
          titleZh: '👑 天際疾影之王誕生！',
          titleEn: '👑 SKY PHANTOM CROWNED!',
          descZh: '你憑極致機動與疾影飛空制霸 9:00 蒼穹古樹暴君考驗！要繼續無盡超限嗎？',
          descEn: 'You dominated the 9:00 Tyrant trial across the canopy! Enter Endless Overdrive?',
          color: '#2aa198',
        },
        harmony: {
          titleZh: '👑 萬物共生之王誕生！',
          titleEn: '👑 HARMONY SOVEREIGN CROWNED!',
          descZh: '你以森林共鳴與夥伴之力和平安撫了 9:00 蒼穹古樹暴君！要繼續無盡超限嗎？',
          descEn: 'You calmed the 9:00 Elder Canopy Tyrant through forest harmony! Enter Endless Overdrive?',
          color: '#5da649',
        },
      };
      const vm = s.victoryStyle ? styleMeta[s.victoryStyle] : null;
      const vTitle = vm ? (isZh ? vm.titleZh : vm.titleEn) : `👑 ${i18n.t('victoryTitle')}`;
      const vDesc = vm ? (isZh ? vm.descZh : vm.descEn) : i18n.t('victoryDesc');
      ctx.overlayEl.innerHTML = `
        <div class="card card-nature">
          <div class="title-block">
            <h2 class="crab-title" style="font-size:24px;${vm ? `color:${vm.color};` : ''}">${vTitle}</h2>
            <p class="game-subtitle">${vDesc}</p>
          </div>
          ${survivalTitleBanner}
          <div class="stat-strip">
            <div class="stat-box stat-box-nature">
              <div class="stat-label">${i18n.t('bestTime')}</div>
              <div class="stat-val" style="color:#fde047;">${formatTime(s.survivalTime)}</div>
            </div>
            <div class="stat-box stat-box-nature">
              <div class="stat-label">${i18n.t('level')}</div>
              <div class="stat-val" style="color:#86efac;">Lv.${s.level}</div>
            </div>
          </div>
          ${renderDifficultySelector()}
          <button class="btn btn-nature" id="btn-endless">${i18n.t('enterEndless')}</button>
          <div class="btn-row">
            <button class="btn btn-secondary" id="btn-restart">${i18n.t('restart')}</button>
            <button class="btn btn-ghost" id="btn-hub">${i18n.t('hub')}</button>
          </div>
        </div>
      `;
      bindDifficultySelector(phase);
      document.getElementById('btn-endless')?.addEventListener('click', () => game.continueEndless());
      document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
      document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
      return;
    }

    ctx.overlayEl.innerHTML = `
      <div class="card card-nature">
        <div class="title-block"><h2 class="crab-title" style="font-size:26px;">${i18n.t('gameOver')}</h2></div>
        ${survivalTitleBanner}
        <div class="stat-strip">
          <div class="stat-box stat-box-nature">
            <div class="stat-label">${i18n.t('bestTime')}</div>
            <div class="stat-val" style="color:#fde047;">${formatTime(s.survivalTime)}</div>
          </div>
          <div class="stat-box stat-box-nature">
            <div class="stat-label">${i18n.t('level')}</div>
            <div class="stat-val" style="color:#86efac;">Lv.${s.level}</div>
          </div>
        </div>
        ${renderDifficultySelector()}
        <button class="btn btn-nature" id="btn-restart">${i18n.t('restart')}</button>
        <button class="btn btn-ghost" id="btn-hub">${i18n.t('hub')}</button>
      </div>
    `;
    bindDifficultySelector(phase);
    document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
    document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
  };

  renderUI('menu');

  return {
    destroy: () => {
      destroyed = true;
      stopPreviewPlayer();
      game.destroy();
      ctx.hudEl.innerHTML = '';
      ctx.overlayEl.innerHTML = '';
      ctx.debugEl.innerHTML = '';
      ctx.debugEl.style.top = '';
    },
    onSharedSettingsChanged: () => {
      i18n.setLocale(ctx.getSharedSettings().locale);
      renderUI(game.getPhase());
    },
  };
}

export const crabEvoEntry: MiniGameEntry = {
  id: 'crab-evo',
  accentColor: '#ea5a47',
  secondaryColor: '#60b84b',
  iconSvg: `<svg viewBox="0 0 48 48" fill="none"><ellipse cx="24" cy="27" rx="14" ry="11" fill="#ea5a47" stroke="#1e2b1f" stroke-width="2.5"/><ellipse cx="19" cy="22" rx="4" ry="2.2" fill="rgba(255,255,255,0.35)"/><circle cx="12" cy="33" r="5" fill="#f97316" stroke="#1e2b1f" stroke-width="2.2"/><circle cx="36" cy="33" r="5" fill="#f97316" stroke="#1e2b1f" stroke-width="2.2"/><ellipse cx="19" cy="14" rx="4.5" ry="2.4" transform="rotate(-25 19 14)" fill="#84cc16" stroke="#1e2b1f" stroke-width="1.8"/><ellipse cx="29" cy="14" rx="4.5" ry="2.4" transform="rotate(25 29 14)" fill="#84cc16" stroke="#1e2b1f" stroke-width="1.8"/><circle cx="19" cy="25" r="3.4" fill="#fff" stroke="#1e2b1f" stroke-width="1.8"/><circle cx="29" cy="25" r="3.4" fill="#fff" stroke="#1e2b1f" stroke-width="1.8"/><circle cx="19.5" cy="25" r="1.7" fill="#1e2b1f"/><circle cx="29.5" cy="25" r="1.7" fill="#1e2b1f"/></svg>`,
  badge: { 'zh-TW': 'Q版演化', en: 'FOREST KING' },
  title: { 'zh-TW': '森林之王', en: 'Forest King' },
  subtitle: {
    'zh-TW': '12項數值Q版怪物演化・4段通關難度・飛空與首領戰',
    en: 'Q-style 12-stat monster evolution · 4 difficulties · flight & bosses',
  },
  getRecordSummary: (locale: HubLocale) => {
    const data = loadCrabSave();
    return locale === 'zh-TW'
      ? `通關 ${data.clears} 次 · 最長 ${formatTime(data.bestTime)}`
      : `${data.clears} Clears · Best ${formatTime(data.bestTime)}`;
  },
  mount: mountCrabEvo,
};
