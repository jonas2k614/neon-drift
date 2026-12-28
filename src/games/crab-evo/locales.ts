import type { HubLocale } from '../../hub/types';

export type CrabTextKey =
  | 'title'
  | 'subtitle'
  | 'play'
  | 'resume'
  | 'restart'
  | 'hub'
  | 'paused'
  | 'gameOver'
  | 'victoryTitle'
  | 'victoryDesc'
  | 'enterEndless'
  | 'bestTime'
  | 'clears'
  | 'kills'
  | 'level'
  | 'bossName_1'
  | 'bossName_2'
  | 'bossName_3'
  | 'levelUpTitle'
  | 'levelUpHint'
  | 'hintControls'
  | 'slot_primary-stat'
  | 'slot_cross-stat'
  | 'slot_eco'
  | 'path_offense'
  | 'path_defense'
  | 'path_agility'
  | 'path_forest'
  | 'skill_attack'
  | 'skill_lifesteal'
  | 'skill_crit'
  | 'skill_hp'
  | 'skill_defense'
  | 'skill_shieldRate'
  | 'skill_attackSpeed'
  | 'skill_moveSpeed'
  | 'skill_attackRange'
  | 'skill_stealth'
  | 'skill_friendship'
  | 'skill_regen'
  | 'syn_heavy-beetle'
  | 'syn_mantis-raid'
  | 'syn_ambush-jaws'
  | 'syn_venom-storm'
  | 'syn_thorn-symbiosis'
  | 'syn_phantom-swarm'
  | 'fusion_heavy-beetle'
  | 'fusion_mantis-raid'
  | 'fusion_thorn-symbiosis'
  | 'fusion_phantom-swarm'
  | 'form_proto'
  | 'form_stag-crab'
  | 'form_armored-beetle'
  | 'form_swift-mantis'
  | 'form_forest-spirit'
  | 'card_stat-attack_name'
  | 'card_stat-attack_desc'
  | 'card_stat-lifesteal_name'
  | 'card_stat-lifesteal_desc'
  | 'card_stat-crit_name'
  | 'card_stat-crit_desc'
  | 'card_stat-hp_name'
  | 'card_stat-hp_desc'
  | 'card_stat-defense_name'
  | 'card_stat-defense_desc'
  | 'card_stat-shieldRate_name'
  | 'card_stat-shieldRate_desc'
  | 'card_stat-attackSpeed_name'
  | 'card_stat-attackSpeed_desc'
  | 'card_stat-moveSpeed_name'
  | 'card_stat-moveSpeed_desc'
  | 'card_stat-attackRange_name'
  | 'card_stat-attackRange_desc'
  | 'card_stat-stealth_name'
  | 'card_stat-stealth_desc'
  | 'card_stat-friendship_name'
  | 'card_stat-friendship_desc'
  | 'card_stat-regen_name'
  | 'card_stat-regen_desc'
  | 'card_eco-fur_name'
  | 'card_eco-fur_desc'
  | 'card_eco-sweat_name'
  | 'card_eco-sweat_desc'
  | 'card_eco-vision_name'
  | 'card_eco-vision_desc'
  | 'card_eco-perception_name'
  | 'card_eco-perception_desc'
  | 'card_eco-xpBonus_name'
  | 'card_eco-xpBonus_desc'
  | 'card_eco-worldRate_name'
  | 'card_eco-worldRate_desc'
  | 'card_eco-magnet_name'
  | 'card_eco-magnet_desc'
  | 'difficultyLabel'
  | 'diff_relaxed'
  | 'diff_normal'
  | 'diff_hard'
  | 'diff_king'
  | 'diff_relaxed_desc'
  | 'diff_normal_desc'
  | 'diff_hard_desc'
  | 'diff_king_desc';

export const CRAB_LOCALES: Record<HubLocale, Record<CrabTextKey, string>> = {
  'zh-TW': {
    title: '森林之王',
    subtitle: '12 項數值驅動演化・15/30/45+ 進階蛻變・飛空與首領戰',
    play: '踏入森林',
    resume: '繼續生存',
    restart: '重新演化',
    hub: '← 返回大廳',
    paused: '暫停中',
    gameOver: '演化終止',
    victoryTitle: '森林之王誕生！',
    victoryDesc: '你依序擊敗了 3:00 / 6:00 / 9:00 三大首領！要繼續挑戰無盡超限模式嗎？',
    enterEndless: '進入無盡超限模式',
    bestTime: '最長生存',
    clears: '通關次數',
    kills: '擊敗數',
    level: '等級',
    bossName_1: '3:00 森海巨顎領主',
    bossName_2: '6:00 毒霧棘皇蛛',
    bossName_3: '9:00 蒼穹古樹暴君',
    levelUpTitle: '強化數值與環境',
    levelUpHint: '無路線卡！單項達 15 點長出器官，達 30 點極限蛻變',
    hintControls: '單指搖桿走位・自動攻擊・數值達標自動長出皮甲、翅膀與毒針',
    'slot_primary-stat': '主線數值',
    'slot_cross-stat': '跨線數值',
    slot_eco: '環境生態',
    path_offense: '巨鉗猛攻',
    path_defense: '棘甲壁壘',
    path_agility: '疾行遠程',
    path_forest: '森林之友',
    skill_attack: '巨鉗裂地',
    skill_lifesteal: '血顎噬咬',
    skill_crit: '狂爪連斬',
    skill_hp: '泰坦衝壓',
    skill_defense: '棘甲堡壘',
    skill_shieldRate: '琥珀晶盾',
    skill_attackSpeed: '疾影閃襲',
    skill_moveSpeed: '皇翼升空',
    skill_attackRange: '萬針齊射',
    skill_stealth: '幽影幻分',
    skill_friendship: '森靈呼喚',
    skill_regen: '古樹綻放',
    'syn_heavy-beetle': '重裝甲蟲',
    'syn_mantis-raid': '螳螂突襲',
    'syn_ambush-jaws': '伏擊巨顎',
    'syn_venom-storm': '毒刺風暴',
    'syn_thorn-symbiosis': '荊棘共生',
    'syn_phantom-swarm': '幽影蜂群',
    'fusion_heavy-beetle': '重裝震甲裂',
    'fusion_mantis-raid': '緋刃螳螂瞬斬',
    'fusion_thorn-symbiosis': '荊棘古樹堡壘',
    'fusion_phantom-swarm': '幽影毒針蜂暴',
    form_proto: '原始生物',
    'form_stag-crab': '巨顎赤鉗獸',
    'form_armored-beetle': '重裝甲蟲',
    'form_swift-mantis': '疾風螳螂蜂',
    'form_forest-spirit': '苔蘚森靈',
    'card_stat-attack_name': '攻擊力 (+5 攻)',
    'card_stat-attack_desc': '攻擊力 +7｜15 點：每 3 擊破甲追擊｜30 點：普攻震波劍氣',
    'card_stat-lifesteal_name': '攻擊吸血 (+5 攻)',
    'card_stat-lifesteal_desc': '吸血 +5%｜15 點：滿血溢流轉護盾｜30 點：高上限嗜血盾',
    'card_stat-crit_name': '爆擊率 (+5 攻)',
    'card_stat-crit_desc': '爆擊率 +10%｜15 點：210% 裂甲爆擊｜30 點：250% 處決巨顎',
    'card_stat-hp_name': '血量強化 (+5 防)',
    'card_stat-hp_desc': '血量 +36｜15 點：厚重背甲減傷｜30 點：不滅岩甲高減傷',
    'card_stat-defense_name': '防禦力 (+5 防)',
    'card_stat-defense_desc': '防禦 +5｜15 點：皮甲棘刺範圍反傷｜30 點：金刺重甲大範圍震退',
    'card_stat-shieldRate_name': '護盾生成速度 (+5 防)',
    'card_stat-shieldRate_desc': '護盾 CD 縮短｜15 點：自動琥珀盾｜30 點：破盾回血反震',
    'card_stat-attackSpeed_name': '攻速強化 (+5 敏)',
    'card_stat-attackSpeed_desc': '攻速提升｜15 點：疾風連擊加速｜30 點：35% 狂嵐雙重打擊',
    'card_stat-moveSpeed_name': '移動速度 (+5 敏)',
    'card_stat-moveSpeed_desc': '移速 +18｜15 點：長出昆蟲薄翅飛空 4s｜30 點：疾風皇翼 6s 灑風刃',
    'card_stat-attackRange_name': '攻擊距離 (+5 敏)',
    'card_stat-attackRange_desc': '距離 +12｜15 點：自動遠程毒針｜30 點：貫穿分裂毒刺',
    'card_stat-stealth_name': '隱匿值 (+5 森)',
    'card_stat-stealth_desc': '降低小怪追蹤速度｜15 點：0.3s 樹叢伏擊｜30 點：破隱留林間誘餌',
    'card_stat-friendship_name': '友好值 (+5 森)',
    'card_stat-friendship_desc': '降低野生動物敵意與攻擊力、可和平感化或使其無視你｜15 點：2 甲蟲｜30 點：4 菁英＋免死',
    'card_stat-regen_name': '血量恢復力 (+5 森)',
    'card_stat-regen_desc': '回血 +1.8/s｜15 點：苔蘚葉冠再生｜30 點：每 6 秒古樹生機脈衝',
    'card_eco-fur_name': '環境適應：厚實毛皮（抗寒）',
    'card_eco-fur_desc': '抗寒 +25｜減免寒流緩速與極寒每秒扣血（達 75 完全免疫極寒與冰原）',
    'card_eco-sweat_name': '環境適應：發達汗腺（抗熱）',
    'card_eco-sweat_desc': '抗熱 +25｜降低熱浪昏迷機率與酷熱每秒扣血（達 75 完全免疫酷熱與火山）',
    'card_eco-vision_name': '環境適應：林間視力',
    'card_eco-vision_desc': '視力 +25｜擴大林間與黑夜清晰視野半徑並驅散周圍濃霧',
    'card_eco-perception_name': '環境適應：嗅覺感知力',
    'card_eco-perception_desc': '感知 +25｜提早預知氣溫變化、擴大貓頭鷹追蹤，並依等級識破樹叢／大樹伏擊野怪',
    'card_eco-xpBonus_name': '環境：豐饒經驗',
    'card_eco-xpBonus_desc': '所有經驗球獲取量 +25%',
    'card_eco-worldRate_name': '環境：生態繁盛',
    'card_eco-worldRate_desc': '樹木果實再生與貓頭鷹出現率 +30%',
    'card_eco-magnet_name': '環境：森海磁場',
    'card_eco-magnet_desc': '經驗拾取範圍 +28 並立即吸取周圍散落經驗',
    difficultyLabel: '通關難度',
    diff_relaxed: '休閒',
    diff_normal: '標準',
    diff_hard: '狂野',
    diff_king: '王者',
    diff_relaxed_desc: '怪血 75% · 傷害 72% · 經驗 125%（輕鬆通關）',
    diff_normal_desc: '怪血 100% · 傷害 100% · 經驗 100%（標準平衡）',
    diff_hard_desc: '怪血 135% · 首領 140% · 傷害 130%（高壓狩獵）',
    diff_king_desc: '怪血 175% · 首領 185% · 傷害 160%（極限王者）',
  },
  en: {
    title: 'FOREST KING',
    subtitle: '12-Stat Organic Evolution · 15/30/45+ Apex Tiers · Flight & Bosses',
    play: 'ENTER FOREST',
    resume: 'RESUME',
    restart: 'RETRY',
    hub: '← Arcade Hub',
    paused: 'PAUSED',
    gameOver: 'EXTINCT',
    victoryTitle: 'FOREST KING CROWNED!',
    victoryDesc: 'You conquered all three 3:00 / 6:00 / 9:00 Bosses! Enter Endless Overdrive?',
    enterEndless: 'ENDLESS OVERDRIVE',
    bestTime: 'BEST TIME',
    clears: 'CLEARS',
    kills: 'KILLS',
    level: 'LVL',
    bossName_1: '3:00 MIRE LEVIATHAN',
    bossName_2: '6:00 VENOM MATRIARCH',
    bossName_3: '9:00 ELDER CANOPY TYRANT',
    levelUpTitle: 'EVOLVE STATS & WORLD',
    levelUpHint: 'No path cards! Reach 15 pts to awaken organs, 30 pts for Apex form',
    hintControls: 'Drag to move · Auto-attack · Stats evolve armor, wings & spines',
    'slot_primary-stat': 'PRIMARY',
    'slot_cross-stat': 'CROSS-PATH',
    slot_eco: 'WORLD',
    path_offense: 'Titan Claws',
    path_defense: 'Thorn Shell',
    path_agility: 'Swift Spines',
    path_forest: 'Forest Friend',
    skill_attack: 'Pincer Slam',
    skill_lifesteal: 'Crimson Maw',
    skill_crit: 'Claw Flurry',
    skill_hp: 'Titan Quake',
    skill_defense: 'Thorn Fort',
    skill_shieldRate: 'Amber Nova',
    skill_attackSpeed: 'Mirage Rush',
    skill_moveSpeed: 'Wing Updraft',
    skill_attackRange: 'Spine Storm',
    skill_stealth: 'Moss Decoy',
    skill_friendship: 'Swarm Call',
    skill_regen: 'Elder Bloom',
    'syn_heavy-beetle': 'Heavy Beetle',
    'syn_mantis-raid': 'Mantis Raid',
    'syn_ambush-jaws': 'Ambush Jaws',
    'syn_venom-storm': 'Venom Storm',
    'syn_thorn-symbiosis': 'Thorn Symbiosis',
    'syn_phantom-swarm': 'Phantom Swarm',
    'fusion_heavy-beetle': 'Titan Juggernaut',
    'fusion_mantis-raid': 'Mantis Flash',
    'fusion_thorn-symbiosis': 'Thorn Bastion',
    'fusion_phantom-swarm': 'Swarm Volley',
    form_proto: 'Proto-Blob',
    'form_stag-crab': 'Crimson Stag',
    'form_armored-beetle': 'Rhino-Beetle',
    'form_swift-mantis': 'Swift Mantis',
    'form_forest-spirit': 'Forest Sprite',
    'card_stat-attack_name': 'Attack (+5 Off)',
    'card_stat-attack_desc': '+7 ATK | 15: 3rd-hit Rending | 30: Emperor Shockwave',
    'card_stat-lifesteal_name': 'Lifesteal (+5 Off)',
    'card_stat-lifesteal_desc': '+5% Leach | 15: Overheal Shield | 30: High-cap Blood Shield',
    'card_stat-crit_name': 'Crit Rate (+5 Off)',
    'card_stat-crit_desc': '+10% Crit | 15: 210% Armor-Break | 30: 250% Execution',
    'card_stat-hp_name': 'Max HP (+5 Def)',
    'card_stat-hp_desc': '+36 HP | 15: Heavy Carapace DR | 30: Immortal Rock Shell',
    'card_stat-defense_name': 'Defense (+5 Def)',
    'card_stat-defense_desc': '+5 DEF | 15: Leather Thorns AoE | 30: Gold-Spiked Knockback',
    'card_stat-shieldRate_name': 'Shield Rate (+5 Def)',
    'card_stat-shieldRate_desc': 'Faster Barrier | 15: Auto Amber Shield | 30: Shatter Heal',
    'card_stat-attackSpeed_name': 'Attack Speed (+5 Agi)',
    'card_stat-attackSpeed_desc': 'Faster Swings | 15: Gale Cadence | 30: 35% Double-Strike',
    'card_stat-moveSpeed_name': 'Move Speed (+5 Agi)',
    'card_stat-moveSpeed_desc': '+18 SPD | 15: Insect Wings (4s Flight) | 30: 6s Flight + Wind Blades',
    'card_stat-attackRange_name': 'Attack Range (+5 Agi)',
    'card_stat-attackRange_desc': '+12 RNG | 15: Auto Ranged Spines | 30: Piercing Split Spines',
    'card_stat-stealth_name': 'Stealth (+5 For)',
    'card_stat-stealth_desc': 'Slows foe pursuit | 15: 0.3s Bush Ambush | 30: 2.5s Taunt Decoy',
    'card_stat-friendship_name': 'Friendship (+5 For)',
    'card_stat-friendship_desc': 'Boosts charm rate | 15: 2 Beetle Guards | 30: 4 Elites + Lethal Save',
    'card_stat-regen_name': 'HP Regen (+5 For)',
    'card_stat-regen_desc': '+1.8 HP/s | 15: Moss Crown Regen | 30: 6s Ancient Heal Pulse',
    'card_eco-fur_name': 'Adapt: Thick Fur (Cold)',
    'card_eco-fur_desc': '+25 Cold Resist | Mitigates Cold slow & Extreme Cold HP drain (immune at 75)',
    'card_eco-sweat_name': 'Adapt: Sweat Glands (Heat)',
    'card_eco-sweat_desc': '+25 Heat Resist | Lowers Heat stun chance & Extreme Heat HP drain (immune at 75)',
    'card_eco-vision_name': 'Adapt: Forest Vision',
    'card_eco-vision_desc': '+25 Vision | Widens clear sight radius in daytime mist and night darkness',
    'card_eco-perception_name': 'Adapt: Smell & Sense',
    'card_eco-perception_desc': '+25 Sense | Earlier climate forecast, Owl tracking & reveals hidden Bush/Tree ambushes by tier',
    'card_eco-xpBonus_name': 'World: Rich XP',
    'card_eco-xpBonus_desc': '+25% XP gained from all gems',
    'card_eco-worldRate_name': 'World: Lush Forest',
    'card_eco-worldRate_desc': '+30% faster fruit regrowth & owl spawns',
    'card_eco-magnet_name': 'World: Forest Magnet',
    'card_eco-magnet_desc': '+28 gem pickup radius & pulls nearby gems now',
    difficultyLabel: 'DIFFICULTY',
    diff_relaxed: 'Relaxed',
    diff_normal: 'Normal',
    diff_hard: 'Wild',
    diff_king: 'King',
    diff_relaxed_desc: 'HP 75% · DMG 72% · XP 125% (Casual Clear)',
    diff_normal_desc: 'HP 100% · DMG 100% · XP 100% (Balanced)',
    diff_hard_desc: 'HP 135% · Boss 140% · DMG 130% (Intense)',
    diff_king_desc: 'HP 175% · Boss 185% · DMG 160% (Apex Trial)',
  },
};
