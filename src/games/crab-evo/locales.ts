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
  | 'pure_offense'
  | 'pure_defense'
  | 'pure_agility'
  | 'pure_forest'
  | 'pureSkill_offense'
  | 'pureSkill_defense'
  | 'pureSkill_agility'
  | 'pureSkill_forest'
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
    levelUpTitle: '演化特徵覺醒',
    levelUpHint: '依你的行動自動加權主線卡！15 點覺醒器官，30 點極限蛻變',
    hintControls: '單指搖桿走位・攻打怪／防承傷／敏疾行閃避／森覓食皆可驅動升級',
    'slot_primary-stat': '主線演化',
    'slot_cross-stat': '跨線演化',
    'slot_eco': '環境生態',
    path_offense: '攻・劍齒山貓',
    path_defense: '防・岩甲穿山甲',
    path_agility: '敏・風翼飛鼯',
    path_forest: '森・林間角鹿',
    skill_attack: '巨鉗裂地',
    skill_lifesteal: '血顎噬咬',
    skill_crit: '狂爪連斬',
    skill_hp: '岩甲震地',
    skill_defense: '棘甲堡壘',
    skill_shieldRate: '琥珀晶盾',
    skill_attackSpeed: '疾影閃襲',
    skill_moveSpeed: '風翼升空',
    skill_attackRange: '萬針齊射',
    skill_stealth: '幽影幻分',
    skill_friendship: '森靈呼喚',
    skill_regen: '古木綻放',
    'syn_heavy-beetle': '鱗甲山貓',
    'syn_mantis-raid': '翼膜飛貓',
    'syn_ambush-jaws': '伏擊巨顎',
    'syn_venom-storm': '毒刺風暴',
    'syn_thorn-symbiosis': '荊花甲獸',
    'syn_phantom-swarm': '葉翼角鹿',
    'fusion_heavy-beetle': '鱗甲裂地衝',
    'fusion_mantis-raid': '翼爪疾風斬',
    'fusion_thorn-symbiosis': '荊花苔甲陣',
    'fusion_phantom-swarm': '葉翼花粉潮',
    pure_offense: '長鬃劍齒豹',
    pure_defense: '玄岩巨穿山甲',
    pure_agility: '四翼冠飛鼯',
    pure_forest: '共生古樹鹿',
    pureSkill_offense: '獵皇血獄斬',
    pureSkill_defense: '玄岩山崩震',
    pureSkill_agility: '蒼穹疾影風暴',
    pureSkill_forest: '古樹共生領域',
    form_proto: '林間原初幼體',
    'form_stag-crab': '劍齒山貓',
    'form_armored-beetle': '岩甲穿山甲',
    'form_swift-mantis': '風翼飛鼯',
    'form_forest-spirit': '林間角鹿',
    'card_stat-attack_name': '強壯肌肉',
    'card_stat-attack_desc': '攻擊力 +7｜15 點：每 3 擊破甲追擊｜30 點：普攻震波劍氣',
    'card_stat-lifesteal_name': '嗜血尖牙',
    'card_stat-lifesteal_desc': '吸血 +5%｜15 點：滿血溢流轉護盾｜30 點：高上限嗜血盾',
    'card_stat-crit_name': '利爪',
    'card_stat-crit_desc': '爆擊率 +10%｜15 點：210% 裂甲爆擊｜30 點：250% 處決巨顎',
    'card_stat-hp_name': '厚實體格',
    'card_stat-hp_desc': '血量 +36｜15 點：厚重背甲減傷｜30 點：不滅岩甲高減傷',
    'card_stat-defense_name': '硬質鱗甲',
    'card_stat-defense_desc': '防禦 +5｜15 點：皮甲棘刺範圍反傷｜30 點：金刺重甲大範圍震退',
    'card_stat-shieldRate_name': '琥珀分泌',
    'card_stat-shieldRate_desc': '護盾 CD 縮短｜15 點：自動琥珀盾｜30 點：破盾回血反震',
    'card_stat-attackSpeed_name': '疾速反射',
    'card_stat-attackSpeed_desc': '攻速提升｜15 點：疾風連擊加速｜30 點：35% 狂嵐雙重打擊',
    'card_stat-moveSpeed_name': '迅捷奔躍',
    'card_stat-moveSpeed_desc': '移速 +18｜15 點：長出滑翔翼膜飛空 4s｜30 點：皇翼天鼯 6s 灑風刃',
    'card_stat-attackRange_name': '彈射棘刺',
    'card_stat-attackRange_desc': '距離 +12｜15 點：自動遠程毒針｜30 點：貫穿分裂毒刺',
    'card_stat-stealth_name': '保護色',
    'card_stat-stealth_desc': '樹叢躲避獲森經驗、降低追蹤｜主動：多假分身引怪＋催眠＋吸取周圍經驗｜15 點：0.3s 伏擊',
    'card_stat-friendship_name': '親和氣息',
    'card_stat-friendship_desc': '降低野獸敵意，召喚精靈與馴服野獸會自動採集經驗｜主動：優先馴服催眠野獸並群體催眠＋採集經驗',
    'card_stat-regen_name': '細胞再生',
    'card_stat-regen_desc': '回血 +1.8/s｜主動：巨量回血（溢流轉護盾）＋持續再生＋催眠波並席捲周圍經驗｜30 點：6s 生機脈衝',
    'card_eco-fur_name': '毛皮',
    'card_eco-fur_desc': '抗寒 +25｜75 免疫極寒與冰原｜100 極寒主宰（寒流移速 +14%、護盾 +20%）',
    'card_eco-sweat_name': '汗腺',
    'card_eco-sweat_desc': '抗熱 +25｜75 免疫酷熱與火山｜100 炎域主宰（熱浪攻速 +18%、回血 +50%）',
    'card_eco-vision_name': '夜視雙眼',
    'card_eco-vision_desc': '視力 +25｜擴大林間與黑夜清晰視野半徑並驅散周圍濃霧',
    'card_eco-perception_name': '靈敏鼻子',
    'card_eco-perception_desc': '感知 +25｜提早預知氣溫變化與雷擊預警、擴大貓頭鷹追蹤，並識破樹叢／大樹伏擊野怪',
    'card_eco-xpBonus_name': '高效消化',
    'card_eco-xpBonus_desc': '所有經驗球與行為經驗獲取量 +25%',
    'card_eco-worldRate_name': '豐饒棲地',
    'card_eco-worldRate_desc': '森林食物再生與貓頭鷹出現率 +30%',
    'card_eco-magnet_name': '感應觸鬚',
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
    subtitle: 'Behavior-Driven Evolution · 4 Forest Beast Lineages · Flight & Bosses',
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
    levelUpTitle: 'EVOLVE TRAITS & HABITAT',
    levelUpHint: 'Your actions weight Slot 1! 15 pts awakens organs, 30 pts unlocks Apex',
    hintControls: 'Fight (Off) · Tank (Def) · Run & Graze (Agi) · Forage (For) to evolve',
    'slot_primary-stat': 'PRIMARY',
    'slot_cross-stat': 'CROSS-PATH',
    'slot_eco': 'HABITAT',
    path_offense: 'Saber-Lynx',
    path_defense: 'Crag Pangolin',
    path_agility: 'Wind Glider',
    path_forest: 'Woodland Stag',
    skill_attack: 'Pincer Slam',
    skill_lifesteal: 'Crimson Maw',
    skill_crit: 'Claw Flurry',
    skill_hp: 'Crag Stomp',
    skill_defense: 'Thorn Fort',
    skill_shieldRate: 'Amber Nova',
    skill_attackSpeed: 'Mirage Rush',
    skill_moveSpeed: 'Wing Updraft',
    skill_attackRange: 'Spine Storm',
    skill_stealth: 'Moss Decoy',
    skill_friendship: 'Swarm Call',
    skill_regen: 'Elder Bloom',
    'syn_heavy-beetle': 'Scale Lynx',
    'syn_mantis-raid': 'Wing Lynx',
    'syn_ambush-jaws': 'Ambush Jaws',
    'syn_venom-storm': 'Venom Storm',
    'syn_thorn-symbiosis': 'Moss Pangolin',
    'syn_phantom-swarm': 'Leaf-Wing Stag',
    'fusion_heavy-beetle': 'Scale-Shell Slam',
    'fusion_mantis-raid': 'Wing-Claw Gust',
    'fusion_thorn-symbiosis': 'Thorn-Moss Bastion',
    'fusion_phantom-swarm': 'Leaf-Wing Pollen Gale',
    pure_offense: 'Long-Mane Saber Cat',
    pure_defense: 'Obsidian Giant Pangolin',
    pure_agility: 'Four-Wing Canopy Glider',
    pure_forest: 'Living-Canopy Stag',
    pureSkill_offense: 'Crimson Sovereign',
    pureSkill_defense: 'Obsidian Quake',
    pureSkill_agility: 'Canopy Tempest',
    pureSkill_forest: 'Living Sanctuary',
    form_proto: 'Proto-Sprout',
    'form_stag-crab': 'Saber-Lynx',
    'form_armored-beetle': 'Crag Pangolin',
    'form_swift-mantis': 'Wind Glider',
    'form_forest-spirit': 'Woodland Stag',
    'card_stat-attack_name': 'Brawny Muscles',
    'card_stat-attack_desc': '+7 ATK | 15: 3rd-hit Rending | 30: Emperor Shockwave',
    'card_stat-lifesteal_name': 'Vampiric Fangs',
    'card_stat-lifesteal_desc': '+5% Leach | 15: Overheal Shield | 30: High-cap Blood Shield',
    'card_stat-crit_name': 'Razor Claws',
    'card_stat-crit_desc': '+10% Crit | 15: 210% Armor-Break | 30: 250% Execution',
    'card_stat-hp_name': 'Stout Physique',
    'card_stat-hp_desc': '+36 HP | 15: Heavy Carapace DR | 30: Immortal Rock Shell',
    'card_stat-defense_name': 'Hardened Scales',
    'card_stat-defense_desc': '+5 DEF | 15: Leather Thorns AoE | 30: Gold-Spiked Knockback',
    'card_stat-shieldRate_name': 'Amber Secretion',
    'card_stat-shieldRate_desc': 'Faster Barrier | 15: Auto Amber Shield | 30: Shatter Heal',
    'card_stat-attackSpeed_name': 'Quick Reflexes',
    'card_stat-attackSpeed_desc': 'Faster Swings | 15: Gale Cadence | 30: 35% Double-Strike',
    'card_stat-moveSpeed_name': 'Swift Stride',
    'card_stat-moveSpeed_desc': '+18 SPD | 15: Insect Wings (4s Flight) | 30: 6s Flight + Wind Blades',
    'card_stat-attackRange_name': 'Launching Quills',
    'card_stat-attackRange_desc': '+12 RNG | 15: Auto Ranged Spines | 30: Piercing Split Spines',
    'card_stat-stealth_name': 'Camouflage',
    'card_stat-stealth_desc': 'Bush-evade grants Forest XP | Active: 2-3 Decoys + Sleep + Sweep XP gems | 15: 0.3s Bush Ambush',
    'card_stat-friendship_name': 'Soothing Scent',
    'card_stat-friendship_desc': 'Spirits & tamed beasts auto-gather XP | Active: Tames sleeping beasts, lulls foes & sweeps XP',
    'card_stat-regen_name': 'Rapid Healing',
    'card_stat-regen_desc': '+1.8 HP/s | Active: Major Heal (overheal shield) + HoT + Sleep Pulse + Sweep XP | 30: 6s Heal Pulse',
    'card_eco-fur_name': 'Thick Fur',
    'card_eco-fur_desc': '+25 Cold Resist | Immune at 75 | 100 Cold Mastery (+14% SPD & +20% Shield in Cold)',
    'card_eco-sweat_name': 'Sweat Glands',
    'card_eco-sweat_desc': '+25 Heat Resist | Immune at 75 | 100 Heat Mastery (+18% ASPD & +50% Regen in Heat)',
    'card_eco-vision_name': 'Keen Eyes',
    'card_eco-vision_desc': '+25 Vision | Widens clear sight radius in daytime mist and night darkness',
    'card_eco-perception_name': 'Keen Nose',
    'card_eco-perception_desc': '+25 Sense | Earlier climate/lightning warnings, Owl tracking & reveals Bush/Tree ambushes by tier',
    'card_eco-xpBonus_name': 'Fast Metabolism',
    'card_eco-xpBonus_desc': '+25% XP gained from all gems',
    'card_eco-worldRate_name': 'Lush Habitat',
    'card_eco-worldRate_desc': '+30% faster fruit regrowth & owl spawns',
    'card_eco-magnet_name': 'Foraging Whiskers',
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
