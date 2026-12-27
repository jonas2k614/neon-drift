import type { HubLocale } from '../../hub/types';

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
              <li><strong>Single Active Synergy</strong>: Primary ≥ 15 &amp; Secondary ≥ 10 activates 1 synergy (Heavy Beetle, Mantis Raid, Ambush Jaws, Venom Storm, Thorn Symbiosis, Phantom Swarm).</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>4. Forest Map, 1:30 Gene Chest &amp; 3/6/9-Min Bosses</h3>
            <ul>
              <li><strong>Fruits</strong>: Heals 25% HP; at <strong>Full HP</strong> grants 5s Sated Frenzy (+30% Attack Speed).</li>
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
          <h3>一、無路線卡！數值驅動自然演化</h3>
          <p>升級抽卡只會出現<strong>12 項基本數值（每張 +5 點）</strong>與<strong>環境生態卡</strong>。總點數最高的路線決定你的<strong>主武器與右下角主動技</strong>；其他三線只要任一單項數值達 <strong>15 點</strong> 就會自然長出器官特徵，達 <strong>30 點</strong> 觸發二階極限蛻變！</p>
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
          <h3>三、超階主動技（30）、王者超限（45+）與唯一共鳴</h3>
          <ul>
            <li><strong>APEX 超階主動技</strong>：主路線 3 項總和達 <strong>30 點</strong>，主動技升級金色 APEX（冷卻 -20%、威力與範圍強化）。</li>
            <li><strong>無盡王者超限</strong>：主路線達 <strong>45 / 60 / 75...</strong> 點，每層額外 +12% 全傷害、-5% 主動技冷卻。</li>
            <li><strong>唯一雙路線共鳴</strong>：主路線 ≥ 15 點且次高路線 ≥ 10 點時，僅生效對應的 <strong>1 種共鳴</strong>（重裝甲蟲、螳螂突襲、伏擊巨顎、毒刺風暴、荊棘共生、幽影蜂群）。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>四、森林互動、1:30 基因躍遷箱與 3/6/9 分鐘首領戰</h3>
          <ul>
            <li><strong>樹木果實</strong>：未滿血回血 25%；<strong>滿血吃下</strong>觸發 5 秒「飽食狂熱」（攻速 +30%）。</li>
            <li><strong>貓頭鷹（每 40 秒）</strong>：跟隨畫面邊緣金色箭頭驚動，掉落大量經驗並觸發<strong>全圖經驗磁鐵</strong>。</li>
            <li><strong>大樹起飛</strong>：移動速度 ≥ 15 長出薄翅後，穿過大樹起飛 4s（30 點 6s），鏡頭拉遠 <code>0.75</code> 高亮果實與貓頭鷹，且免疫地面碰撞。</li>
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
