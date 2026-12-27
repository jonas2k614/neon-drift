import type { HubLocale } from '../../hub/types';

export function renderForestKingGuideHtml(locale: HubLocale): string {
  if (locale === 'en') {
    return `
      <div class="card card-nature guide-card">
        <div class="title-block">
          <h2 class="crab-title" style="font-size:22px;">📖 Forest King — Game Guide</h2>
          <p class="game-subtitle">Scroll to review controls, synergies &amp; boss tips</p>
        </div>

        <div class="guide-scroll">
          <section class="guide-sec">
            <h3>1. Controls &amp; Active Skill</h3>
            <p>Drag anywhere with one thumb to spawn the floating joystick. Melee &amp; ranged weapons fire automatically. Tap the bottom-right skill button when ready—its effect adapts to your <strong>Primary Path</strong>.</p>
          </section>

          <section class="guide-sec">
            <h3>2. 9 Core Stats &amp; 3-Slot Draft</h3>
            <p>Core 9: <strong>Attack, Attack Speed, Attack Count, Attack Range, Lifesteal, Max HP, Defense, Move Speed, Stealth</strong> (higher Stealth shrinks enemy detection radius &amp; speeds up de-aggro).</p>
            <p>Every level-up guarantees 3 fixed slots: <strong>Path Card</strong> / <strong>Core Combat Stat</strong> / <strong>Eco &amp; Mobility</strong>.</p>
          </section>

          <section class="guide-sec">
            <h3>3. Four Evolution Paths</h3>
            <ul>
              <li><strong style="color:#e05a47;">Titan Claws (Offense)</strong>: High melee burst &amp; cleave. Active: <em>Crusher Slam</em>.</li>
              <li><strong style="color:#d99b26;">Thorn Shell (Defense)</strong>: High HP, passive regen &amp; AoE thorn burst. Active: <em>Thorn Fortress</em>.</li>
              <li><strong style="color:#2aa198;">Swift Spines (Agility)</strong>: Auto ranged needles, high speed; unlocks <strong>Insect Wings at Lv.2</strong>. Active: <em>Gale Volley</em>.</li>
              <li><strong style="color:#5da649;">Forest Friend</strong>: Stealth recovery + beetle guards; unlocks <strong>Insect Wings at Lv.2</strong>. Active: <em>Forest Veil</em>.</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>4. Six Dual-Path Synergies (Both Lv.2)</h3>
            <ul>
              <li><strong>Heavy Beetle</strong> (Claws + Shell): Crusher Slam grants 3s Thorn Shield.</li>
              <li><strong>Mantis Raid</strong> (Claws + Spines): Higher speed boosts melee damage + skill lunge &amp; afterimages.</li>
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
              <li><strong>Owl (40s)</strong>: Track the golden edge arrow; startling it drops XP &amp; triggers a <strong>Full-Map XP Magnet</strong>.</li>
              <li><strong>Bushes</strong>: Dwell 0.5s to drop aggro &amp; gain 1 <em>Ambush</em> stack (+30% range, +50% dmg).</li>
              <li><strong>Great Trees &amp; Flight</strong>: With Wings (Agility/Forest Lv.2), passing a Great Tree launches 4s flight (<code>zoom: 0.75</code>, highlights fruits/owl, immune to ground collisions—watch out for ranged stingers!).</li>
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
        <p class="game-subtitle">上下滑動可隨時查閱操作、共鳴與首領攻略</p>
      </div>

      <div class="guide-scroll">
        <section class="guide-sec">
          <h3>一、基本操作與主動技</h3>
          <p>單指按住螢幕任意處滑動即可喚出浮動搖桿 360° 走位，近戰與遠程武器皆<strong>自動攻擊</strong>。右下角主動技能鈕會依你的<strong>主路線</strong>自動變化，冷卻完成即可單手點擊施放。</p>
        </section>

        <section class="guide-sec">
          <h3>二、9 大核心數值與三槽位抽卡</h3>
          <p>基本數值收斂為：<strong>攻擊力、攻速、攻擊數量、攻擊範圍、攻擊吸血、血量、防禦、移動速度、隱匿值</strong>（隱匿值越高，小怪偵測半徑越小且脫戰越快）。</p>
          <p>每次升級固定提供 3 個防卡手槽位：<strong>① 路線卡</strong> ／ <strong>② 核心戰鬥數值</strong> ／ <strong>③ 生態與機動</strong>。</p>
        </section>

        <section class="guide-sec">
          <h3>三、四大進化路線</h3>
          <ul>
            <li><strong style="color:#e05a47;">巨鉗猛攻（攻）</strong>：高近戰爆發與揮砍範圍；主動技「<strong>巨鉗裂地</strong>」。</li>
            <li><strong style="color:#d99b26;">棘甲壁壘（防）</strong>：高血防、被動回血與受擊範圍反傷；主動技「<strong>反甲堡壘</strong>」。</li>
            <li><strong style="color:#2aa198;">疾行遠程（敏）</strong>：自動發射毒針、高移速，<strong>Lv.2 解鎖昆蟲薄翅</strong>；主動技「<strong>疾風棘射</strong>」。</li>
            <li><strong style="color:#5da649;">森林之友（森）</strong>：隱身回血＋召喚甲蟲護衛，<strong>Lv.2 解鎖昆蟲薄翅</strong>；主動技「<strong>森隱呼喚</strong>」。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>四、6 種雙路線共鳴（任意兩線達 Lv.2 自動解鎖）</h3>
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
            <li><strong>樹叢伏擊</strong>：停留 0.5 秒讓小怪失去仇恨，獲得 1 層「伏擊」（下次攻擊範圍 +30%、傷害 +50%）。</li>
            <li><strong>大樹起飛</strong>：擁有薄翅（疾行或森友 Lv.2）穿過大樹自動飛空 4 秒：鏡頭平滑拉遠（<code>0.75</code>）、高亮標示果實與貓頭鷹，且<strong>空中免疫地面碰撞傷害</strong>（仍會被黃蜂遠程毒針擊中）。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>六、3 分鐘節奏與首領戰</h3>
          <ul>
            <li><strong>0:00–1:00 築基期</strong>：軟甲小蟲為主、前期升級快，迅速選定主／副路線。</li>
            <li><strong>1:30 菁英毒甲蟲</strong>：擊敗必掉「<strong>路線進化箱</strong>」，拾取直接 +1 主／副路線等級。</li>
            <li><strong>2:00–3:00 狂潮期</strong>：怪群密度大增，果實與貓頭鷹出現率同步提升。</li>
            <li><strong>3:00 森海巨顎領主</strong>：注意閃避紅色<strong>直線衝撞</strong>與<strong>扇形地裂</strong>預警（可用主動技、樹叢或飛空規避），擊敗後可選進入無盡模式！</li>
          </ul>
        </section>
      </div>

      <button class="btn btn-nature" id="btn-close-guide">關閉說明書</button>
    </div>
  `;
}
