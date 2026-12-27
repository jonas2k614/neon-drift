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
    s.weather === 'cold'
      ? isZh
        ? `❄️ 寒流 (${Math.ceil(s.weatherTimer)}s)`
        : `❄️ Cold (${Math.ceil(s.weatherTimer)}s)`
      : s.weather === 'heat'
        ? isZh
          ? `🔥 熱浪 (${Math.ceil(s.weatherTimer)}s)`
          : `🔥 Heat (${Math.ceil(s.weatherTimer)}s)`
        : isZh
          ? '🌤️ 平穩'
          : '🌤️ Mild';

  const envLine = isZh
    ? `氣候：${weatherText}｜冷熱適應 ${s.thermalAdapt}/100 · 視力 ${s.vision}/100 · 感知力 ${s.perception}/100`
    : `Weather: ${weatherText} | Thermal ${s.thermalAdapt}/100 · Vision ${s.vision}/100 · Sense ${s.perception}/100`;

  return `
    <div class="pause-status-panel">
      <div class="evo-summary-bar">
        <div class="evo-summary-line">${formLine}</div>
        <div class="evo-summary-sub">${resonanceLine}</div>
        <div class="evo-summary-sub" style="color:#a5f3fc;">${envLine}</div>
      </div>
      <div class="pause-status-scroll">
        ${branchesHtml}
      </div>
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
              <li><strong style="color:#e05a47;">Offense</strong>: <strong>Attack</strong> (15: 3rd-hit Rending / 30: Shockwave), <strong>Lifesteal</strong> (15/30: Overheal Shield), <strong>Crit</strong> (15: 210% Armor-Break / 30: 250% Execution).</li>
              <li><strong style="color:#d99b26;">Defense</strong>: <strong>HP</strong> (15/30: Heavy/Immortal Shell DR), <strong>Defense</strong> (15: Leather Thorns AoE / 30: Gold-Spiked Knockback), <strong>Shield Rate</strong> (15: Auto Amber Shield / 30: Shatter Heal).</li>
              <li><strong style="color:#2aa198;">Agility</strong>: <strong>Attack Speed</strong> (15: Gale Cadence / 30: 35% Double-Strike), <strong>Move Speed</strong> (15: Insect Wings 4s Flight / 30: 6s Flight + Wind Blades), <strong>Range</strong> (15: Auto Spines / 30: Piercing Split Spines).</li>
              <li><strong style="color:#5da649;">Forest</strong>: <strong>Stealth</strong> (slows foe pursuit · 15: 0.3s Bush Ambush / 30: Taunt Decoy), <strong>Friendship</strong> (charm foes · 15: 2 Beetles / 30: 4 Elites + Lethal Save), <strong>Regen</strong> (15: Moss Crown / 30: 6s Heal Pulse).</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>3. Apex Skill (30pt), Overdrive (45+) &amp; Single Synergy</h3>
            <ul>
              <li><strong>APEX Active Skill</strong>: Primary path total ≥ 30 pts unlocks golden APEX skill (-20% CD, bigger blast).</li>
              <li><strong>Endless Overdrive</strong>: Every +15 pts past 30 (45/60/75...) stacks +12% all damage &amp; -5% skill CD.</li>
              <li><strong>Single Active Synergy &amp; 40pt Fusion Skill</strong>: Primary ≥ 15 &amp; Secondary ≥ 10 activates 1 synergy &amp; a 2nd Active Skill button (<strong>Offense ✕ Forest</strong> and <strong>Defense ✕ Agility</strong> are mutually exclusive). When <strong>Primary + Secondary ≥ 40 pts</strong>, your Primary Active Skill upgrades into a <strong>Fusion Skill</strong> (Titan Juggernaut Slam, Crimson Mantis Flash, Thorn Grove Bastion, or Phantom Swarm Volley)!</li>
              <li><strong>Organic Morphing Body</strong>: You start as an undefined pulsing proto-organism and evolve into a distinct species (Crimson Stag, Rhino-Beetle, Swift Mantis, or Forest Sprite) once a path reaches 10 pts!</li>
              <li><strong>Swarm Call (Friendship)</strong>: Forest spirit casts a charm ring converting nearby wild enemies into loyal soldiers!</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>4. Forest Map, 1:30 Gene Chest &amp; 3/6/9-Min Bosses</h3>
            <ul>
              <li><strong>Fruits (Single-Use)</strong>: Heals 25% HP; at <strong>Full HP</strong> grants 5s Sated Frenzy (+30% Attack Speed). Consumed permanently once eaten.</li>
              <li><strong>Great Trees (Single-Use Flight)</strong>: With Wings (Move Speed ≥ 15), pass through a fresh Great Tree to fly 4s/6s; each tree becomes inactive once used.</li>
              <li><strong>Owl (40s)</strong>: Follow golden edge arrow for XP shower + <strong>Full-Map Magnet</strong>.</li>
              <li><strong>1:30 Elite Venom Beetle</strong>: Drops a <strong>Gene Leap Chest</strong> (+10 pts to the stat closest to 15/30!).</li>
              <li><strong>3:00 Mire Leviathan</strong>: Linear Charge &amp; Cone Slam (drops Gene Leap Chest + heal).</li>
              <li><strong>6:00 Venom Matriarch</strong>: Radial Poison Ring (10 bolts) &amp; Tri-Volley + Hornet Summons.</li>
              <li><strong>9:00 Elder Canopy Tyrant</strong>: Cross Fissure, Heavy Charge &amp; 12-Way Thorn Storm—defeat to unlock Endless Overdrive!</li>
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
        <p class="game-subtitle">12 項數值驅動演化・15 一階覺醒・30 二階蛻變・45+ 超限</p>
      </div>

      <div class="guide-scroll">
        <section class="guide-sec">
          <h3>一、原始生物演化！數值決定你的型態</h3>
          <p>開局為一團<strong>特徵不明的原始生物</strong>，升級抽卡只會出現<strong>12 項基本數值（每張 +5 點）</strong>與<strong>環境生態卡</strong>。任一路線達 <strong>10 點</strong> 即逐步演化為專屬生物（巨顎赤鉗獸／重裝甲蟲／疾風螳螂蜂／苔蘚森靈）；任一單項數值達 <strong>15 點</strong> 長出跨線器官特徵，達 <strong>30 點</strong> 觸發二階極限蛻變！</p>
        </section>

        <section class="guide-sec">
          <h3>二、12 項基本數值 → 15 點覺醒 ＆ 30 點極限蛻變</h3>
          <ul>
            <li><strong style="color:#e05a47;">攻（巨鉗）</strong>：<strong>攻擊力</strong>（15 破甲追擊／30 震波劍氣）、<strong>攻擊吸血</strong>（15/30 滿血溢流轉血盾）、<strong>爆擊率</strong>（15 裂甲 210%／30 處決 250%）。</li>
            <li><strong style="color:#d99b26;">防（棘甲）</strong>：<strong>血量</strong>（15 厚重背甲／30 不滅岩甲）、<strong>防禦力</strong>（15 皮甲棘刺反傷／30 金刺重甲震退）、<strong>護盾生成速度</strong>（15 自動琥珀盾／30 破盾回血反震）。</li>
            <li><strong style="color:#2aa198;">敏（疾行）</strong>：<strong>攻速</strong>（15 疾風連擊／30 狂嵐雙擊殘影）、<strong>移動速度</strong>（15 昆蟲薄翅飛空 4s／30 疾風皇翼 6s 灑風刃）、<strong>攻擊距離</strong>（15 自動遠程毒針／30 貫穿分裂毒刺）。</li>
            <li><strong style="color:#5da649;">森（森友）</strong>：<strong>隱匿值</strong>（減緩小怪追蹤速度・15 樹叢 0.3s 伏擊／30 破隱留誘餌）、<strong>友好值</strong>（感化小怪・15 雙甲蟲／30 四菁英甲蟲＋免死護主）、<strong>血量恢復力</strong>（15 苔蘚葉冠／30 每 6 秒生機脈衝）。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>三、12 種器官主動技、共鳴互斥與 40 點融合技能</h3>
          <ul>
            <li><strong>依最高特質動態變換主動技（路線總分＋該特質分數雙重強化）</strong>：
              <br/>攻：攻擊力「<strong>巨鉗裂地</strong>」／吸血「<strong>血顎噬咬</strong>」／爆擊「<strong>狂爪連斬</strong>」
              <br/>防：血量「<strong>泰坦衝壓</strong>」／防禦「<strong>棘甲堡壘</strong>」／護盾速「<strong>琥珀晶盾</strong>」
              <br/>敏：攻速「<strong>疾影閃襲</strong>」／移速「<strong>皇翼升空</strong>」／距離「<strong>萬針齊射（遠程追蹤）</strong>」
              <br/>森：隱匿「<strong>幽影幻分</strong>」／友好「<strong>森靈呼喚（精靈施法收編小怪）</strong>」／回血「<strong>古樹綻放</strong>」
            </li>
            <li><strong>共鳴與互斥規則</strong>：主路線 ≥ 15 且次高路線 ≥ 10 啟動共鳴與共鳴主動技鈕；<strong>「攻與森互斥」、「防與敏互斥」</strong>，僅 4 組有效共鳴（重裝甲蟲、螳螂突襲、荊棘共生、幽影蜂群）。</li>
            <li><strong>✦ 融合技能升級（主＋副總點 ≥ 40）</strong>：有效共鳴下，主副路線總點合計達 <strong>40 點</strong>，主技能自動升級為專屬融合大招：<strong>重裝震甲裂（攻＋防）</strong>、<strong>緋刃螳螂瞬斬（攻＋敏）</strong>、<strong>荊棘古樹堡壘（防＋森）</strong>、<strong>幽影毒針蜂暴（敏＋森）</strong>！</li>
            <li><strong>APEX（30）＆ 超限（45+）</strong>：主線總點達 30 升級金色 APEX 主動技；達 45/60/75... 疊加無盡超限（每層 +12% 傷害、-5% CD）。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>四、森林互動、1:30 基因躍遷箱與 3/6/9 分鐘首領戰</h3>
          <ul>
            <li><strong>樹木果實（單次消耗）</strong>：未滿血回血 25%；<strong>滿血吃下</strong>觸發 5 秒「飽食狂熱」（攻速 +30%），吃掉後該果實即永久消失。</li>
            <li><strong>大樹起飛（單次失效）</strong>：移動速度 ≥ 15 長出薄翅後，穿過未使用的翠綠大樹起飛 4s（30 點 6s），起飛後該棵大樹會轉暗失效，無法重複使用。</li>
            <li><strong>貓頭鷹（每 40 秒）</strong>：跟隨畫面邊緣金色箭頭驚動，掉落大量經驗並觸發<strong>全圖經驗磁鐵</strong>。</li>
            <li><strong>1:30 菁英毒甲蟲</strong>：必掉「<strong>基因躍遷箱</strong>」，自動將最接近 15/30 門檻的數值直接 <strong>+10 點</strong>！</li>
            <li><strong>3:00 森海巨顎領主</strong>：直線衝撞＋扇形地裂（擊敗掉落基因躍遷箱並回血）。</li>
            <li><strong>6:00 毒霧棘皇蛛</strong>：紫色毒環爆裂（10 向毒彈）＋三連毒雨＆召喚黃蜂。</li>
            <li><strong>9:00 蒼穹古樹暴君</strong>：十字裂地＋巨型衝撞＋12 向荊棘風暴，擊敗即通關並可進入無盡超限模式！</li>
          </ul>
        </section>
      </div>

      <button class="btn btn-nature" id="btn-close-guide">關閉說明書</button>
    </div>
  `;
}
