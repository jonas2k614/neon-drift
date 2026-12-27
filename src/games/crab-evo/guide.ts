import type { HubLocale } from '../../hub/types';

export function renderForestKingGuideHtml(locale: HubLocale): string {
  if (locale === 'en') {
    return `
      <div class="card card-nature guide-card">
        <div class="title-block">
          <h2 class="crab-title" style="font-size:22px;">📖 Forest King — Game Guide</h2>
          <p class="game-subtitle">Scroll to review controls, secondary skills &amp; single synergy</p>
        </div>

        <div class="guide-scroll">
          <section class="guide-sec">
            <h3>1. Controls &amp; Primary / Secondary Rules</h3>
            <p>Drag anywhere with one thumb for the floating joystick; attacks fire automatically. Your <strong>highest-level path (Primary)</strong> decides your bottom-right Active Skill &amp; main body. Your <strong>second-highest path (Secondary)</strong> activates a passive <strong>Secondary Skill</strong>. Ties stay with the path that reached the level first.</p>
          </section>

          <section class="guide-sec">
            <h3>2. 9 Core Stats &amp; 3-Slot Draft</h3>
            <p>Core 9: <strong>Attack, Attack Speed, Attack Count, Attack Range, Lifesteal, Max HP, Defense, Move Speed, Stealth</strong> (higher Stealth shrinks enemy detection radius &amp; speeds up de-aggro).</p>
            <p>Every level-up offers 3 fixed slots: <strong>Path Card</strong> / <strong>Core Combat Stat</strong> / <strong>Eco &amp; Mobility</strong>.</p>
          </section>

          <section class="guide-sec">
            <h3>3. Four Paths — Primary Active &amp; Secondary Passive</h3>
            <ul>
              <li><strong style="color:#e05a47;">Titan Claws (Offense)</strong>: Active <em>Crusher Slam</em> · Secondary <strong>Rending Cleave</strong> (every 3rd hit deals +45% follow-up &amp; +15% vuln for 3s).</li>
              <li><strong style="color:#d99b26;">Thorn Shell (Defense)</strong>: Active <em>Thorn Fortress</em> · Secondary <strong>Shell Barrier</strong> (every 10s gains 15% HP shield; breaking bursts thorns &amp; knockback).</li>
              <li><strong style="color:#2aa198;">Swift Spines (Agility)</strong>: Active <em>Gale Volley</em> · Secondary <strong>Skitter Spines</strong> (moving 130px fires homing spines + 10% speed). Lv.2 unlocks Wings.</li>
              <li><strong style="color:#5da649;">Forest Friend</strong>: Active <em>Forest Veil</em> · Secondary <strong>Forest Wisp</strong> (1–2 beetle guards, kill heal chance, 0.3s faster bush ambush). Lv.2 unlocks Wings.</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>4. Single Active Synergy (Primary + Secondary both Lv.2)</h3>
            <p>Only <strong>1 synergy</strong> is active at a time (matching your current Primary + Secondary paths, even if all 4 paths are Lv.2+):</p>
            <ul>
              <li><strong>Heavy Beetle</strong> (Claws + Shell): Crusher Slam grants 3s Thorn Shield.</li>
              <li><strong>Mantis Raid</strong> (Claws + Spines): Speed boosts melee damage + skill lunge &amp; afterimages.</li>
              <li><strong>Ambush Jaws</strong> (Claws + Forest): First hit breaking bush/stealth deals guaranteed 250% Crit.</li>
              <li><strong>Venom Storm</strong> (Shell + Spines): Moving during Thorn Fortress sprays poison needles.</li>
              <li><strong>Thorn Symbiosis</strong> (Shell + Forest): Beetle guards gain spinning thorn rings.</li>
              <li><strong>Phantom Swarm</strong> (Spines + Forest): Ranged needles mark foes for beetle focus-fire.</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>5. Forest Map &amp; Flight</h3>
            <ul>
              <li><strong>Fruits</strong>: Heals 25% HP when hurt; eating at <strong>Full HP</strong> grants 5s <em>Sated Frenzy</em> (+30% Attack Speed).</li>
              <li><strong>Owl (40s)</strong>: Follow the golden edge arrow; startling it drops XP &amp; triggers a <strong>Full-Map XP Magnet</strong>.</li>
              <li><strong>Bushes</strong>: Dwell 0.5s (0.3s with Forest Secondary) to drop aggro &amp; gain <em>Ambush</em> (+30% range, +50% dmg).</li>
              <li><strong>Great Trees &amp; Flight</strong>: With Wings (Agility/Forest Lv.2), passing a Great Tree launches 4s flight (<code>zoom: 0.75</code>, highlights fruits/owl, immune to ground collisions).</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>6. 3-Minute Pacing &amp; Boss</h3>
            <ul>
              <li><strong>0:00–1:00</strong>: Soft mites &amp; fast early levels to pick primary/secondary paths.</li>
              <li><strong>1:30 Elite Venom Beetle</strong>: Drops a guaranteed <strong>Path Evolution Chest</strong> (+1 path level).</li>
              <li><strong>2:00–3:00</strong>: High-density swarm + boosted fruit/owl spawns.</li>
              <li><strong>3:00 Mire Leviathan</strong>: Dodge red <em>Linear Charge</em> &amp; <em>Cone Slam</em> telegraphs; defeat to unlock Endless Mode!</li>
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
        <p class="game-subtitle">上下滑動可隨時查閱主副技能、唯一共鳴與首領攻略</p>
      </div>

      <div class="guide-scroll">
        <section class="guide-sec">
          <h3>一、基本操作與主／副路線規則</h3>
          <p>單指按住螢幕任意處喚出浮動搖桿走位，武器皆<strong>自動攻擊</strong>。等級最高的<strong>主路線</strong>決定右下角主動技能與本體外觀；次高的<strong>副路線</strong>啟動專屬<strong>副技能（被動）</strong>。同級平手採「先達標優先」，被嚴格超越時才會切換。</p>
        </section>

        <section class="guide-sec">
          <h3>二、9 大核心數值與三槽位抽卡</h3>
          <p>基本數值收斂為：<strong>攻擊力、攻速、攻擊數量、攻擊範圍、攻擊吸血、血量、防禦、移動速度、隱匿值</strong>（隱匿值越高，小怪偵測半徑越小且脫戰越快）。</p>
          <p>每次升級固定提供 3 個防卡手槽位：<strong>① 路線卡</strong> ／ <strong>② 核心戰鬥數值</strong> ／ <strong>③ 生態與機動</strong>。</p>
        </section>

        <section class="guide-sec">
          <h3>三、四大路線：主技能 ＆ 副技能</h3>
          <ul>
            <li><strong style="color:#e05a47;">巨鉗猛攻（攻）</strong>：主「<strong>巨鉗裂地</strong>」｜副「<strong>裂甲追擊</strong>」（每第 3 擊追加 45% 赤紅剪擊，並使敵人 3 秒內受傷 +15%）。</li>
            <li><strong style="color:#d99b26;">棘甲壁壘（防）</strong>：主「<strong>反甲堡壘</strong>」｜副「<strong>自動護甲</strong>」（每 10 秒生成 15% 血量護盾，破盾自動反傷並擊退貼身小怪）。</li>
            <li><strong style="color:#2aa198;">疾行遠程（敏）</strong>：主「<strong>疾風棘射</strong>」｜副「<strong>滑步毒針</strong>」（每移動 130px 自動射出追蹤毒針並短暫加速；Lv.2 解鎖薄翅）。</li>
            <li><strong style="color:#5da649;">森林之友（森）</strong>：主「<strong>森隱呼喚</strong>」｜副「<strong>森靈庇護</strong>」（常駐 1–2 隻甲蟲護衛、擊殺機率回血、樹叢伏擊縮短為 0.3 秒；Lv.2 解鎖薄翅）。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>四、唯一雙路線共鳴（主＋副皆達 Lv.2）</h3>
          <p>即使 4 條路線皆達 Lv.2 以上，<strong>同時只會生效「主路線＋副路線」對應的那 1 種共鳴</strong>：</p>
          <ul>
            <li><strong>重裝甲蟲</strong>（巨鉗＋棘甲）：巨鉗裂地後附帶 3 秒反傷護盾（金刺環外觀）。</li>
            <li><strong>螳螂突襲</strong>（巨鉗＋疾行）：移速越高普攻越痛，主動技附帶突進與殘影。</li>
            <li><strong>伏擊巨顎</strong>（巨鉗＋森隱）：樹叢或隱身破隱第一擊必為 250% 暴擊（苔蘚巨鉗）。</li>
            <li><strong>毒刺風暴</strong>（棘甲＋疾行）：反甲堡壘期間移動自動向四周噴射毒針（翠綠毒光環）。</li>
            <li><strong>荊棘共生</strong>（棘甲＋森隱）：甲蟲護衛自帶小型反傷棘刺環。</li>
            <li><strong>幽影蜂群</strong>（疾行＋森隱）：遠程毒針標記敵人，森林精靈優先集火（螢光花粉軌跡）。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>五、森林地圖互動與飛空</h3>
          <ul>
            <li><strong>樹木果實</strong>：未滿血回血 25%；<strong>滿血吃下</strong>觸發 5 秒「飽食狂熱」（攻速 +30%）。</li>
            <li><strong>貓頭鷹（每 40 秒）</strong>：跟隨畫面邊緣金色箭頭靠近驚動，掉落大量經驗並觸發<strong>全圖經驗磁鐵</strong>。</li>
            <li><strong>樹叢伏擊</strong>：停留 0.5 秒（森林副路線 0.3 秒）脫戰，獲得 1 層「伏擊」（範圍 +30%、傷害 +50%）。</li>
            <li><strong>大樹起飛</strong>：擁有薄翅（疾行或森友 Lv.2）穿過大樹飛空 4 秒：鏡頭平滑拉遠（<code>0.75</code>）、高亮果實與貓頭鷹，且<strong>空中免疫地面碰撞傷害</strong>（仍會被遠程毒針擊中）。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>六、3 分鐘節奏與首領戰</h3>
          <ul>
            <li><strong>0:00–1:00 築基期</strong>：軟甲小蟲為主、前期升級快，迅速選定主／副路線。</li>
            <li><strong>1:30 菁英毒甲蟲</strong>：擊敗必掉「<strong>路線進化箱</strong>」，拾取直接 +1 主／副路線等級。</li>
            <li><strong>2:00–3:00 狂潮期</strong>：怪群密度大增，果實與貓頭鷹出現率同步提升。</li>
            <li><strong>3:00 森海巨顎領主</strong>：閃避紅色<strong>直線衝撞</strong>與<strong>扇形地裂</strong>預警，擊敗後可選進入無盡模式！</li>
          </ul>
        </section>
      </div>

      <button class="btn btn-nature" id="btn-close-guide">關閉說明書</button>
    </div>
  `;
}
