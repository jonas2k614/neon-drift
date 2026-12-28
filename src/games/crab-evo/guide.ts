import type { HubLocale } from '../../hub/types';
import {
  CREATURE_MORPH_THRESHOLD,
  FUSION_COMBINED_THRESHOLD,
  PATH_COLORS,
  PATH_STATS,
  arePathsMutuallyExclusive,
} from './evolution';
import type { CoreStatId, CrabRunSummary, EvoPath } from './types';

interface StatMeta {
  zh: string;
  en: string;
  t15Zh: string;
  t30Zh: string;
  t15En: string;
  t30En: string;
}

const STAT_META: Record<CoreStatId, StatMeta> = {
  attack: { zh: '攻擊力', en: 'Attack', t15Zh: '破甲追擊', t30Zh: '震波劍氣', t15En: 'Rending', t30En: 'Shockwave' },
  lifesteal: { zh: '攻擊吸血', en: 'Lifesteal', t15Zh: '溢流血盾', t30Zh: '高上限血盾', t15En: 'Blood Shield', t30En: 'Apex Shield' },
  crit: { zh: '爆擊率', en: 'Crit Rate', t15Zh: '210%裂甲', t30Zh: '250%處決', t15En: '210% Crit', t30En: '250% Exec' },
  hp: { zh: '血量', en: 'Max HP', t15Zh: '厚重背甲', t30Zh: '不滅岩甲', t15En: 'Heavy Shell', t30En: 'Immortal Shell' },
  defense: { zh: '防禦力', en: 'Defense', t15Zh: '皮甲反傷', t30Zh: '金刺震退', t15En: 'Leather Thorns', t30En: 'Gold Spikes' },
  shieldRate: { zh: '護盾生成', en: 'Shield Rate', t15Zh: '自動琥珀盾', t30Zh: '破盾回血', t15En: 'Amber Shield', t30En: 'Shatter Heal' },
  attackSpeed: { zh: '攻速', en: 'Atk Speed', t15Zh: '疾風連擊', t30Zh: '狂嵐雙擊', t15En: 'Gale Cadence', t30En: 'Double Strike' },
  moveSpeed: { zh: '移動速度', en: 'Move Speed', t15Zh: '薄翅飛空4s', t30Zh: '皇翼飛空6s', t15En: 'Wings 4s', t30En: 'Apex Wings 6s' },
  attackRange: { zh: '攻擊距離', en: 'Range', t15Zh: '自動毒針', t30Zh: '貫穿分裂刺', t15En: 'Auto Spines', t30En: 'Split Spines' },
  stealth: { zh: '隱匿值', en: 'Stealth', t15Zh: '0.3s伏擊', t30Zh: '破隱誘餌', t15En: '0.3s Ambush', t30En: 'Moss Decoy' },
  friendship: { zh: '友好值', en: 'Friendship', t15Zh: '雙甲蟲護衛', t30Zh: '四菁英+免死', t15En: '2 Beetles', t30En: '4 Elites+Save' },
  regen: { zh: '血量恢復', en: 'Regen', t15Zh: '苔蘚葉冠', t30Zh: '6s生機脈衝', t15En: 'Moss Crown', t30En: '6s Heal Pulse' },
};

const PATH_META: Record<EvoPath, { zh: string; en: string; formZh: string; formEn: string }> = {
  offense: { zh: '攻・巨鉗猛攻', en: 'Offense', formZh: '巨顎赤鉗獸', formEn: 'Crimson Stag' },
  defense: { zh: '防・棘甲壁壘', en: 'Defense', formZh: '重裝甲蟲', formEn: 'Rhino-Beetle' },
  agility: { zh: '敏・疾行遠程', en: 'Agility', formZh: '疾風螳螂蜂', formEn: 'Swift Mantis' },
  forest: { zh: '森・森林之友', en: 'Forest', formZh: '苔蘚森靈', formEn: 'Forest Sprite' },
};

export function renderPauseEvolutionPanelHtml(s: CrabRunSummary, locale: HubLocale): string {
  const isZh = locale === 'zh-TW';
  const primary = s.dominantPath;
  const primaryPts = s.pathPoints[primary];
  const secondary = s.secondaryPath;
  const secondaryPts = secondary ? s.pathPoints[secondary] : 0;
  const combinedPts = secondary ? primaryPts + secondaryPts : primaryPts;
  const isMutuallyExclusive = secondary ? arePathsMutuallyExclusive(primary, secondary) : false;

  const formLine =
    s.creatureForm === 'proto'
      ? isZh
        ? `原始生物（任一路線達 ${CREATURE_MORPH_THRESHOLD} 點進化，目前最高 ${primaryPts}/${CREATURE_MORPH_THRESHOLD}）`
        : `Proto-Blob (Evolves at ${CREATURE_MORPH_THRESHOLD} pts, best ${primaryPts}/${CREATURE_MORPH_THRESHOLD})`
      : isZh
        ? `已進化：${PATH_META[primary].formZh}（主線 ${primaryPts} 點 · APEX 門檻 ${Math.min(primaryPts, 30)}/30）`
        : `Evolved: ${PATH_META[primary].formEn} (Primary ${primaryPts} pts · APEX ${Math.min(primaryPts, 30)}/30)`;

  let resonanceLine: string;
  if (s.fusionSkill) {
    resonanceLine = isZh
      ? `✦ 融合技能已啟動！（主+副 = ${combinedPts} ≥ ${FUSION_COMBINED_THRESHOLD}）`
      : `✦ Fusion Skill ACTIVE! (Combined ${combinedPts} ≥ ${FUSION_COMBINED_THRESHOLD})`;
  } else if (isMutuallyExclusive) {
    resonanceLine = isZh
      ? `⚠ 主副路線互斥（攻✕森、防✕敏無法共鳴）`
      : `⚠ Primary & Secondary mutually exclusive (Off✕For, Def✕Agi)`;
  } else if (s.activeSynergy) {
    resonanceLine = isZh
      ? `★ 共鳴啟動中｜融合技能門檻：主+副 ${combinedPts}/${FUSION_COMBINED_THRESHOLD}（還差 ${Math.max(0, FUSION_COMBINED_THRESHOLD - combinedPts)} 點）`
      : `★ Synergy Active | Fusion threshold: ${combinedPts}/${FUSION_COMBINED_THRESHOLD} (${Math.max(0, FUSION_COMBINED_THRESHOLD - combinedPts)} left)`;
  } else {
    resonanceLine = isZh
      ? `共鳴門檻：主 ≥ 15 且 副 ≥ 10（目前主 ${primaryPts} / 副 ${secondaryPts}，攻✕森、防✕敏互斥）`
      : `Synergy: Primary ≥ 15 & Secondary ≥ 10 (Now ${primaryPts} / ${secondaryPts}; Off✕For, Def✕Agi excluded)`;
  }

  const paths: EvoPath[] = ['offense', 'defense', 'agility', 'forest'];
  const branchesHtml = paths
    .map((path) => {
      const pts = s.pathPoints[path];
      const color = PATH_COLORS[path];
      const isPrimary = primaryPts > 0 && path === primary;
      const isSecondary = secondaryPts > 0 && path === secondary;
      const isExcluded = primaryPts > 0 && arePathsMutuallyExclusive(primary, path);
      const roleTag = isPrimary
        ? isZh
          ? '主路線'
          : 'PRIMARY'
        : isSecondary
          ? isZh
            ? '副路線'
            : 'SECONDARY'
          : isExcluded
            ? isZh
              ? '互斥'
              : 'EXCLUDED'
            : '';

      const statsHtml = PATH_STATS[path]
        .map((statId) => {
          const val = s.statPoints[statId];
          const meta = STAT_META[statId];
          const label = isZh ? meta.zh : meta.en;
          let thresholdHtml: string;
          if (val >= 30) {
            thresholdHtml = `<span class="evo-threshold-pill tier2">${isZh ? `★ 30 ${meta.t30Zh}` : `★ 30 ${meta.t30En}`}</span>`;
          } else if (val >= 15) {
            thresholdHtml = `<span class="evo-threshold-pill tier1">${isZh ? `✓ 15 ${meta.t15Zh} · 差${30 - val}→30 ${meta.t30Zh}` : `✓ 15 ${meta.t15En} · ${30 - val}→30`}</span>`;
          } else {
            thresholdHtml = `<span class="evo-threshold-pill tier0">${isZh ? `15 ${meta.t15Zh} (差${15 - val})` : `15 ${meta.t15En} (-${15 - val})`}</span>`;
          }
          return `
            <div class="evo-stat-row">
              <span class="evo-stat-name">${label} <strong>${val}</strong></span>
              ${thresholdHtml}
            </div>
          `;
        })
        .join('');

      return `
        <div class="evo-branch-box" style="border-color:${color}55;">
          <div class="evo-branch-head">
            <span style="color:${color};font-weight:900;">${isZh ? PATH_META[path].zh : PATH_META[path].en}</span>
            <span class="evo-branch-pts">
              ${roleTag ? `<em class="evo-role-tag ${isExcluded ? 'excl' : ''}">${roleTag}</em>` : ''}
              <strong>${pts}</strong> ${isZh ? '點' : 'pts'}
            </span>
          </div>
          ${statsHtml}
        </div>
      `;
    })
    .join('');

  const weatherText =
    s.weather === 'extreme-cold'
      ? isZh
        ? `🥶 極寒${s.weatherTimer > 0 ? ` (${Math.ceil(s.weatherTimer)}s)` : ''}`
        : `🥶 Extreme Cold${s.weatherTimer > 0 ? ` (${Math.ceil(s.weatherTimer)}s)` : ''}`
      : s.weather === 'cold'
        ? isZh
          ? `❄️ 寒流 (${Math.ceil(s.weatherTimer)}s)`
          : `❄️ Cold (${Math.ceil(s.weatherTimer)}s)`
        : s.weather === 'extreme-heat'
          ? isZh
            ? `🔥 酷熱${s.weatherTimer > 0 ? ` (${Math.ceil(s.weatherTimer)}s)` : ''}`
            : `🔥 Extreme Heat${s.weatherTimer > 0 ? ` (${Math.ceil(s.weatherTimer)}s)` : ''}`
          : s.weather === 'heat'
            ? isZh
              ? `☀️ 熱浪 (${Math.ceil(s.weatherTimer)}s)`
              : `☀️ Heat (${Math.ceil(s.weatherTimer)}s)`
            : isZh
              ? '🌤️ 平穩'
              : '🌤️ Mild';

  const capLine = isZh
    ? `等級上限：Lv.${s.level}/${s.endlessMode ? '∞' : s.levelCap}（物種躍進基因 ${s.speciesLeapGenes}）`
    : `Level Cap: Lv.${s.level}/${s.endlessMode ? '∞' : s.levelCap} (Species Leap Genes: ${s.speciesLeapGenes})`;

  const envLine = isZh
    ? `氣候：${weatherText}｜毛皮 ${s.coldAdapt} · 汗腺 ${s.heatAdapt} · 視力 ${s.vision} · 感知 ${s.perception}`
    : `Weather: ${weatherText} | Fur ${s.coldAdapt} · Sweat ${s.heatAdapt} · Vision ${s.vision} · Sense ${s.perception}`;

  return `
    <div class="pause-status-panel">
      <div class="evo-summary-bar">
        <div class="evo-summary-line">${formLine}</div>
        <div class="evo-summary-sub">${resonanceLine}</div>
        <div class="evo-summary-sub" style="color:#f9a8d4;">${capLine}</div>
        <div class="evo-summary-sub" style="color:#a5f3fc;">${envLine}</div>
      </div>
      <div class="pause-status-scroll">
        ${branchesHtml}
      </div>
    </div>
  `;
}

const SKILL_LABEL: Record<CoreStatId, { zh: string; en: string }> = {
  attack: { zh: '巨鉗裂地', en: 'Pincer Slam' },
  lifesteal: { zh: '血顎噬咬', en: 'Crimson Maw' },
  crit: { zh: '狂爪連斬', en: 'Claw Flurry' },
  hp: { zh: '泰坦衝壓', en: 'Titan Quake' },
  defense: { zh: '棘甲堡壘', en: 'Thorn Fort' },
  shieldRate: { zh: '琥珀晶盾', en: 'Amber Nova' },
  attackSpeed: { zh: '疾影閃襲', en: 'Mirage Rush' },
  moveSpeed: { zh: '皇翼升空', en: 'Wing Updraft' },
  attackRange: { zh: '萬針齊射', en: 'Spine Storm' },
  stealth: { zh: '幽影幻分', en: 'Moss Decoy' },
  friendship: { zh: '森靈呼喚', en: 'Swarm Call' },
  regen: { zh: '古樹綻放', en: 'Elder Bloom' },
};

const FUSION_LABEL: Record<string, { zh: string; en: string }> = {
  'heavy-beetle': { zh: '重裝震甲裂', en: 'Titan Juggernaut' },
  'mantis-raid': { zh: '緋刃螳螂瞬斬', en: 'Mantis Flash' },
  'thorn-symbiosis': { zh: '荊棘古樹堡壘', en: 'Thorn Bastion' },
  'phantom-swarm': { zh: '幽影毒針蜂暴', en: 'Swarm Volley' },
};

/**
 * Renders the live Playtest Mode inspector strip so players can immediately see
 * their evolved creature form, active skills (Normal / APEX / Fusion / Resonance),
 * awakened organs (15/30), latest upgrade diff, and quick playtest controls.
 */
export function renderPlaytestHudHtml(
  s: CrabRunSummary,
  locale: HubLocale,
  toolsExpanded: boolean,
  godMode: boolean,
): string {
  const isZh = locale === 'zh-TW';
  const primary = s.dominantPath;
  const primaryPts = s.pathPoints[primary];
  const formText =
    s.creatureForm === 'proto'
      ? isZh
        ? `原始生物 (${primaryPts}/${CREATURE_MORPH_THRESHOLD})`
        : `Proto (${primaryPts}/${CREATURE_MORPH_THRESHOLD})`
      : isZh
        ? PATH_META[primary].formZh
        : PATH_META[primary].formEn;

  const primarySkillName = s.fusionSkill
    ? `✦ ${isZh ? FUSION_LABEL[s.fusionSkill]?.zh : FUSION_LABEL[s.fusionSkill]?.en}`
    : `${s.isApexSkill ? '★ ' : ''}${isZh ? SKILL_LABEL[s.primarySkillStat].zh : SKILL_LABEL[s.primarySkillStat].en}`;

  const secondarySkillName = s.secondarySkillStat
    ? isZh
      ? SKILL_LABEL[s.secondarySkillStat].zh
      : SKILL_LABEL[s.secondarySkillStat].en
    : isZh
      ? '未解鎖'
      : 'Locked';

  // Awakened organs (15pt / 30pt)
  const organChips: string[] = [];
  for (const statId of Object.keys(s.statPoints) as CoreStatId[]) {
    const pts = s.statPoints[statId];
    if (pts >= 30) {
      const m = STAT_META[statId];
      organChips.push(
        `<span class="pt-chip tier2">★${isZh ? m.t30Zh : m.t30En}</span>`,
      );
    } else if (pts >= 15) {
      const m = STAT_META[statId];
      organChips.push(
        `<span class="pt-chip tier1">✓${isZh ? m.t15Zh : m.t15En}</span>`,
      );
    }
  }

  // Latest upgrade diff highlight
  let diffHtml = '';
  if (s.lastUpgrade) {
    const u = s.lastUpgrade;
    const parts: string[] = [];
    if (u.formChanged) {
      parts.push(isZh ? `型態→${formText}` : `Form→${formText}`);
    }
    if (u.unlockedFusion) {
      parts.push(
        isZh
          ? `融合技→${FUSION_LABEL[u.unlockedFusion]?.zh ?? u.unlockedFusion}`
          : `Fusion→${FUSION_LABEL[u.unlockedFusion]?.en ?? u.unlockedFusion}`,
      );
    } else if (u.unlockedApex) {
      parts.push(isZh ? 'APEX強化！' : 'APEX Unlocked!');
    } else if (u.primarySkillChanged) {
      parts.push(
        isZh
          ? `主招→${SKILL_LABEL[u.primarySkillStat].zh}`
          : `Skill→${SKILL_LABEL[u.primarySkillStat].en}`,
      );
    }
    for (const id of u.unlockedTier2) {
      parts.push(isZh ? `蛻變30:${STAT_META[id].t30Zh}` : `Apex30:${STAT_META[id].t30En}`);
    }
    for (const id of u.unlockedTier1) {
      parts.push(isZh ? `覺醒15:${STAT_META[id].t15Zh}` : `Tier15:${STAT_META[id].t15En}`);
    }
    if (parts.length > 0) {
      diffHtml = `<div class="pt-diff">🆕 ${parts.join(' · ')}</div>`;
    }
  }

  const ptsSummary = isZh
    ? `攻${s.pathPoints.offense} 防${s.pathPoints.defense} 敏${s.pathPoints.agility} 森${s.pathPoints.forest}`
    : `O${s.pathPoints.offense} D${s.pathPoints.defense} A${s.pathPoints.agility} F${s.pathPoints.forest}`;

  const toolsHtml = toolsExpanded
    ? `
      <div class="pt-tools">
        <button class="pt-btn" id="pt-lvl">LVL+</button>
        <button class="pt-btn" id="pt-gene">${isZh ? '基因+1' : 'Gene+1'}</button>
        <button class="pt-btn" id="pt-ice">${isZh ? '❄️冰原' : '❄️Ice'}</button>
        <button class="pt-btn" id="pt-fire">${isZh ? '🌋火山' : '🌋Volc'}</button>
        <button class="pt-btn" id="pt-forest">${isZh ? '🌲森林' : '🌲Home'}</button>
        <button class="pt-btn" id="pt-wth">${isZh ? '🌤️氣候' : '🌤️Wth'}</button>
        <button class="pt-btn" id="pt-night">${isZh ? '🌙日夜' : '🌙Day'}</button>
        <button class="pt-btn ${godMode ? 'on' : ''}" id="pt-god">${isZh ? '🛡️無敵' : '🛡️God'}</button>
      </div>
    `
    : '';

  return `
    <div class="playtest-panel">
      <div class="pt-row">
        <span class="pt-form">🧪 ${isZh ? '型態' : 'Form'}：<strong>${formText}</strong></span>
        <span class="pt-pts">${ptsSummary}</span>
        <button class="pt-toggle-tools" id="pt-toggle-tools" type="button">${toolsExpanded ? (isZh ? '▴收合' : '▴Hide') : (isZh ? '▾工具' : '▾Tools')}</button>
      </div>
      <div class="pt-row pt-skills">
        <span>${isZh ? '主招' : 'Main'}：<strong>${primarySkillName}</strong></span>
        <span>${isZh ? '共鳴副招' : 'Sub'}：<strong>${secondarySkillName}</strong></span>
      </div>
      ${diffHtml}
      ${organChips.length > 0 ? `<div class="pt-organs">${organChips.join('')}</div>` : ''}
      ${toolsHtml}
    </div>
  `;
}

export function renderForestKingGuideHtml(locale: HubLocale): string {
  if (locale === 'en') {
    return `
      <div class="card card-nature guide-card">
        <div class="title-block">
          <h2 class="crab-title" style="font-size:22px;">📖 Forest King — Game Guide</h2>
          <p class="game-subtitle">12-Stat Organic Evolution · 15 / 30 / 45+ Tiers</p>
        </div>

        <div class="guide-scroll">
          <section class="guide-sec">
            <h3>1. Stat-Driven Evolution (No Path Cards!)</h3>
            <p>Level-up drafts only offer <strong>12 Basic Stats (+5 pts each)</strong> and <strong>Environment Cards</strong>. Your <strong>highest-point path</strong> decides your main weapon &amp; bottom-right Active Skill, while any single stat reaching <strong>15 pts</strong> awakens its organ trait &amp; visuals, and <strong>30 pts</strong> triggers Apex Metamorphosis!</p>
          </section>

          <section class="guide-sec">
            <h3>2. 12 Stats → 15pt Awakening &amp; 30pt Apex Form</h3>
            <ul>
              <li><strong style="color:#e05a47;">Offense</strong>: <strong>Attack</strong> (15: 3rd-hit Rending / 30: Shockwave), <strong>Lifesteal</strong> (15/30: Overheal Shield), <strong>Crit</strong> (15: 210% Armor-Break / 30: 250% Execution). <em>High Offense boosts mob kill XP &amp; Hunt Frenzy.</em></li>
              <li><strong style="color:#d99b26;">Defense</strong>: <strong>HP</strong> (15/30: Heavy/Immortal Shell DR), <strong>Defense</strong> (15: Leather Thorns AoE / 30: Gold-Spiked Knockback), <strong>Shield Rate</strong> (15: Auto Amber Shield / 30: Shatter Heal). <em>Defense ≥ 20 negates Thorn &amp; Rock terrain damage.</em></li>
              <li><strong style="color:#2aa198;">Agility</strong>: <strong>Attack Speed</strong> (15: Gale Cadence / 30: 35% Double-Strike), <strong>Move Speed</strong> (15: Insect Wings 4s Flight / 30: 6s Flight + Wind Blades), <strong>Range</strong> (15: Auto Spines / 30: Piercing Split Spines). <em>High Agility boosts Owl capture rate.</em></li>
              <li><strong style="color:#5da649;">Forest</strong>: <strong>Stealth</strong> (slows foe pursuit · 15: 0.3s Bush Ambush / 30: Taunt Decoy), <strong>Friendship</strong> (charm foes · 15: 2 Beetles / 30: 4 Elites + Lethal Save), <strong>Regen</strong> (15: Moss Crown / 30: 6s Heal Pulse). <em>Forest ≥ 10 grants bonus XP &amp; stronger buffs from Fruits.</em></li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>3. Fusion Skill, Climate, Day/Night, Vision &amp; Smell Perception</h3>
            <ul>
              <li><strong>Single Synergy &amp; 40pt Fusion Skill</strong>: Primary ≥ 15 &amp; Secondary ≥ 10 activates 1 synergy (Offense ✕ Forest, Defense ✕ Agility excluded); combined ≥ 40 pts unlocks a <strong>Fusion Skill</strong>.</li>
              <li><strong>Fur (Cold) &amp; Sweat Glands (Heat)</strong>: Cold risks chill slow; Heat risks 0.8s heatstroke stun (8s CD). Extreme Cold/Heat drains % Max HP per second until negated at 75 adapt.</li>
              <li><strong>15s+ Climate Omen &amp; Smell Perception</strong>: Weather changes warn 15s ahead (+3s per 20 Perception). Higher Perception also reveals hidden <strong>Bush/Tree Ambush animals</strong> by tier (Lv.1/2/3 at 25/50/75).</li>
              <li><strong>Day/Night &amp; Vision</strong>: Night shrinks sight radius—upgrade Vision to pierce mist &amp; darkness.</li>
              <li><strong>Icefield (NW) &amp; Volcano (SE)</strong>: Perpetual Extreme Cold/Heat biomes. Defeat or recruit (via Friendship) their center Guardians to obtain a <strong>Species Leap Gene</strong> and raise your <strong>Level Cap (+6)</strong>!</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>4. Fruits, 1:30 Gene Chest &amp; 3/6/9-Min Bosses</h3>
            <ul>
              <li><strong>4 Fruit Types</strong>: Berry (HP/Frenzy), Honey Fig (HP + Shield), Frost Plum (cools heat), Sun Nut (warms cold). Forest ≥ 10 adds bonus XP!</li>
              <li><strong>Great Trees &amp; Owl</strong>: Pass through fresh Great Trees to fly (Wings); watch for canopy ambushes! Catch Owls for Full-Map Magnet (Agility raises capture chance).</li>
              <li><strong>1:30 Elite Venom Beetle &amp; 3/6/9-Min Bosses</strong>: Drops Gene Leap Chest (+10 pts); defeat the 9:00 Elder Canopy Tyrant to unlock Endless Overdrive!</li>
            </ul>
          </section>
        </div>

        <button class="btn btn-nature" id="btn-close-guide">CLOSE GUIDE</button>
      </div>
    `;
  }

  return `
    <div class="card card-nature guide-card">
      <div class="title-block">
        <h2 class="crab-title" style="font-size:22px;">📖 森林之王・遊戲說明書</h2>
        <p class="game-subtitle">12 項數值驅動演化・極端氣候與冰原火山突破・日夜視野</p>
      </div>

      <div class="guide-scroll">
        <section class="guide-sec">
          <h3>一、原始生物演化、器官主動技與四系環境關聯</h3>
          <p>開局為<strong>原始生物</strong>，升級只出現<strong>12 項基本數值 (+5)</strong>與<strong>環境生態卡</strong>。單項達 15 點覺醒、30 點極限蛻變；主副相容共鳴合計 40 點升級<strong>融合技能</strong>（攻✕森、防✕敏互斥）。主技能依最高特質動態變換（如攻系：巨鉗裂地／<strong>血顎噬咬</strong>／<strong>狂爪連斬</strong>）。</p>
          <ul>
            <li><strong style="color:#e05a47;">攻（綜合數值）</strong>：打敗小怪獲得額外經驗倍率與狩獵亢奮增益。</li>
            <li><strong style="color:#d99b26;">防（綜合數值）</strong>：減免經過<strong>荊棘／岩石</strong>地形的傷害與緩速（防達 20 完全免疫）。</li>
            <li><strong style="color:#2aa198;">敏（綜合數值）</strong>：提高<strong>貓頭鷹捕獲機率</strong>（45% 起，高敏可達 100%）。</li>
            <li><strong style="color:#5da649;">森（綜合數值）</strong>：放大果實回血與增益，森達 10 以上食用果實額外獲得<strong>經驗值</strong>。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>二、氣候因子、日夜視野與嗅覺感知</h3>
          <ul>
            <li><strong>毛皮（抗寒）＆ 汗腺（抗熱）</strong>：熱浪有機率中暑昏迷 0.8s（8s 冷卻），寒流有機率凍僵緩速；<strong>酷熱／極寒</strong>每秒依最大血量比例扣血（對應適應達 75 完全免疫）。</li>
            <li><strong>氣溫預兆與嗅覺感知</strong>：氣溫變化前 15 秒發出預兆，感知愈高愈早得知；感知達 25/50/75 可依序偵測出樹叢與大樹中潛伏的 Lv.1/2/3 突襲動物！</li>
            <li><strong>日夜循環與視力</strong>：初始視野與感知極弱，黑夜時視野會進一步縮小，需適時投資視力與感知。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>三、冰原／火山地形與物種躍進基因（可重複突破上限）</h3>
          <ul>
            <li><strong>角色等級上限</strong>：初始上限為 <strong>Lv.12</strong>；擊敗／收編冰原與火山中心霸主，<strong>或</strong>擊破 <strong>3:00／6:00 首領</strong>皆可獲得物種躍進基因，每次上限 <strong>+6 級</strong>（冰原／火山霸主於 85 秒後會再度甦醒，可持續突破！）。</li>
            <li><strong>極寒冰原（西北）＆ 熾熱火山（東南）</strong>：長年極寒／酷熱，建議先強化毛皮／汗腺再前往挑戰。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>四、森系採集路線、友善降敵意與首領戰</h3>
          <ul>
            <li><strong>四階採集食物（會隨時間再生）</strong>：<strong>野漿果</strong>（森 0+，回少量血）→ <strong>林間香菇</strong>（森 10+，回血＋經驗＋孢子隱匿）→ <strong>鮮甜水果</strong>（森 20+，高回血＋經驗＋護盾＋解除異常）→ <strong>古樹堅果</strong>（森 30+，海量經驗＋永久 MaxHP +6＋狂熱）。</li>
            <li><strong>森林友善降低敵意</strong>：友好值愈高，野生動物的攻擊力與追擊意願愈低，會主動無視角色（💚）或靠近時直接和平感化加入己方！</li>
            <li><strong>1:30 菁英毒甲蟲 ＆ 3/6/9 分鐘首領</strong>：擊敗菁英必掉<strong>基因躍遷箱</strong>（+10 點），依序擊敗三大首領即可通關並進入無盡超限模式！</li>
          </ul>
        </section>
      </div>

      <button class="btn btn-nature" id="btn-close-guide">關閉說明書</button>
    </div>
  `;
}
