// SHIESTY — Sovereign's Reach: 10 Interconnected Champions, World Zones, Serious Motivation-Driven Lore & Two-CC (STUN / TRAPPED)
window.WORLD_LORE = {
  mapName: "Sovereign's Reach",
  realm: 'The Fractured River Valley',
  summary:
    "Split by the turquoise Abyssal River and anchored by twin Ancient Cores, SHIESTY takes place in Sovereign's Reach—a contested frontier valley where no crown holds legitimacy and no alliance endures. Ten rivals with intersecting debts, betrayals, and private ambitions fight across its bridges, canopy trails, and hilltop shrines to claim control of the river basin."
};

window.CHAMPIONS = [
  {
    id: 'jb',
    name: 'JB',
    title: 'Chrome Runner',
    motive: 'SURVIVAL',
    homeZone: 'Under-Dock Skybridge',
    accent: '#22d3ee',
    style: 'cyberpunk',
    hp: 1620,
    speed: 206,
    atkDmg: 57,
    atkRange: 68,
    atkCd: 0.44,
    role: 'Cyber Skirmisher',
    powerType: 'Sandevistan',
    comboRoute: ['w', 'q', 'e', 'r'],
    comboHint: 'W → Q → E → R (Hook → Blink → Overclock Pop → Overdose)',
    uiTheme: {
      primary: '#22d3ee', secondary: '#0f172a', glow: 'rgba(34,211,238,0.48)',
      bg: 'rgba(8,14,24,0.92)', border: 'rgba(34,211,238,0.58)',
      hpAccent: '#22d3ee', parkourBurst: '#67e8f9', crest: 'cyber_spine', faction: 'UNDER-DOCK RUNNER'
    },
    lore: "A courier who survived the under-dock wars by bolting a salvaged Sandevistan rig directly to his spine, JB owes Uncle Lu half his life in maintenance debt and fights to buy his way off the valley before the implant burns him out. He respects Ultra's restraint, trades favors with Icy Bur along the north ferry, keeps Demon 56 off the bridge docks, and once pulled Sprite626 out of mortar fire—though he refuses to take orders from Abu, Smoke, or Dr. Money.",
    abilities: {
      q: { name: 'Sandevistan Blink-Slash', cd: 5.0, castTime: 0.16, dmgType: 'physical', baseDmg: 84, scaling: '+65% AD', comboRole: 'MARK / DASH', shape: 'dash', range: 320, width: 74, cc: 'STUN 0.5s', desc: 'Blink in neon afterimages, slashing, stunning & marking every foe in your path.' },
      w: { name: 'Monowire Hook-Whip', cd: 6.2, castTime: 0.20, dmgType: 'physical', baseDmg: 76, scaling: '+60% AD', comboRole: 'PULL / MARK', shape: 'line', range: 600, width: 54, cc: 'PULL + TRAP 1.1s', desc: 'Whip a cyber-wire that pierces, yanks champions inward, marks & traps them.' },
      e: { name: 'Neural Overclock Pop', cd: 6.4, castTime: 0.15, dmgType: 'magic', baseDmg: 102, scaling: '+70% AP', comboRole: 'EXECUTE POP', shape: 'mark', range: 680, radius: 150, cc: 'Q REFUND + HASTE', desc: 'Detonate neural Marks (execute bonus below 50% HP), refunding 1.5s on Q & surging haste!' },
      r: { name: 'Chrome Overdose', cd: 28.0, castTime: 0.25, dmgType: 'physical', baseDmg: 180, scaling: '+100% AD', comboRole: 'FINISHER', shape: 'self', range: 265, radius: 265, cc: 'RESET Q + OVERDRIVE', desc: 'Inject a lethal tech vial: slows reality, blasts an X-nova & resets Dash!' }
    }
  },
  {
    id: 'abu',
    name: 'Abu',
    title: 'Sovereign Claimant',
    motive: 'DOMINION',
    homeZone: "Sovereign's Obsidian Keep",
    accent: '#f0be42',
    style: 'king',
    hp: 1760,
    speed: 188,
    atkDmg: 55,
    atkRange: 225,
    atkCd: 0.55,
    projStyle: 'royal_bolt',
    projSpeed: 1020,
    role: 'Armored Monarch',
    powerType: 'Royal Decree',
    comboRoute: ['e', 'q', 'w', 'r'],
    comboHint: 'E → Q → W → R (Banner → Spear → Aegis → For I Am Abu)',
    uiTheme: {
      primary: '#f0be42', secondary: '#0d543c', glow: 'rgba(240,190,66,0.48)',
      bg: 'rgba(12,18,16,0.92)', border: 'rgba(240,190,66,0.62)',
      hpAccent: '#34d399', parkourBurst: '#fde047', crest: 'sun_crown', faction: 'OBSIDIAN KEEP'
    },
    lore: "Displaced heir to the valley's old citadel, Abu forged his iron-and-gold mask after Uncle Lu's breaching charges ruined his family's gate. Convinced only absolute order keeps Sovereign's Reach from splintering, he negotiates uneasy credit with Dr. Money, views Smoke as his bitter intellectual rival, tries to disarm Demon 56 and Ultra alike, tolerates Icy Bur's border claim, and sees King Jan Un's broadcasts as an insult to the throne—leaving Sprite626 alone out of grudging respect for the old guard.",
    abilities: {
      q: { name: 'Crownbreaker Spear', cd: 5.4, castTime: 0.20, dmgType: 'magic', baseDmg: 88, scaling: '+65% AP', comboRole: 'PIERCE / SHRED', shape: 'line', range: 560, width: 60, cc: 'TRAP + SHRED', desc: 'Hurl a gilded sovereign lance that pierces, marks, traps & shreds marked rivals (+25%).' },
      w: { name: 'Sovereign Aegis', cd: 6.8, castTime: 0.18, dmgType: 'magic', baseDmg: 80, scaling: '+55% AP', comboRole: 'SHIELD / STUN', shape: 'self', range: 200, radius: 200, cc: 'SHIELD + STUN 0.65s', desc: 'Erupt in royal gold: gain bonus shield per nearby enemy champion & stun foes.' },
      e: { name: 'Royal Edict Banner', cd: 8.2, castTime: 0.20, dmgType: 'magic', baseDmg: 64, scaling: '+45% AP/s', comboRole: 'ZONE / SUMMON', shape: 'aoe', range: 440, radius: 135, cc: 'HEAL + BOLT AURA', desc: 'Plant a gilded sentinel standard that bursts on drop, bolts foes & mends allies.' },
      r: { name: 'For I Am Abu', cd: 30.0, castTime: 0.28, dmgType: 'magic', baseDmg: 155, scaling: '+95% AP', comboRole: 'ASCEND / ARENA', shape: 'self', range: 270, radius: 270, cc: 'ARENA + DRAIN + STUN', desc: 'Ascend in royal majesty: erect a golden dominion arena that traps rivals, shields Abu, stuns nearby foes, and drains life every 0.5s!' }
    }
  },
  {
    id: 'uncle_lu',
    name: 'Uncle Lu',
    title: 'Mad Artificer',
    motive: 'OBSESSION',
    homeZone: 'Scrap Boiler Foundry',
    accent: '#38d9f5',
    style: 'engineer',
    hp: 1850,
    speed: 192,
    atkDmg: 56,
    atkRange: 68,
    atkCd: 0.47,
    role: 'Chaos Engineer',
    powerType: 'Arc Tech',
    comboRoute: ['w', 'q', 'e', 'r'],
    comboHint: 'W → Q → E → R (Clamp → Wrench-Saw → Piston → CLAUDE TAKEOVER)',
    uiTheme: {
      primary: '#38d9f5', secondary: '#b45309', glow: 'rgba(56,217,245,0.46)',
      bg: 'rgba(10,18,24,0.92)', border: 'rgba(212,156,54,0.62)',
      hpAccent: '#38d9f5', parkourBurst: '#f59e0b', crest: 'boiler_gear', faction: 'BOILER FOUNDRY'
    },
    lore: "After years watching rulers burn the valley for pride, Uncle Lu decided steel endures where flesh fails and retreated to the Boiler Foundry to perfect autonomous frames. He built Demon 56's chassis, wired JB's spine, sold siege blueprints that toppled Abu's gate, buys reagents from Smoke and funding from Dr. Money, trades barbs with King Jan Un's radio tower, shares old bridge memories with Sprite626, and keeps Ultra's reactor specs locked behind iron doors.",
    abilities: {
      q: { name: 'Boomerang Wrench-Saw', cd: 4.8, castTime: 0.18, dmgType: 'magic', baseDmg: 74, scaling: '+60% AP ×2', comboRole: 'BOOMERANG', shape: 'line', range: 540, width: 58, cc: '+30% RETURN', desc: 'Hurl a spinning arc-wrench that slices through ranks and boomerangs back for +30% damage!' },
      w: { name: 'Gravity Clamp Mine', cd: 6.6, castTime: 0.18, dmgType: 'magic', baseDmg: 88, scaling: '+65% AP', comboRole: 'DELAYED PULL', shape: 'aoe', range: 440, radius: 145, cc: 'PULL + TRAP 1.25s', desc: 'Toss a magnetic coil-mine that snaps shut after 0.65s, yanking & trapping nearby foes.' },
      e: { name: 'Piston Overdrive', cd: 6.2, castTime: 0.16, dmgType: 'magic', baseDmg: 92, scaling: '+65% AP', comboRole: 'DASH / STUN', shape: 'dash', range: 220, width: 88, cc: 'SHIELD + STUN 0.75s', desc: 'Hydraulic lunge that grants shield, stuns foes & instantly resets nearby drone fire.' },
      r: { name: 'CLAUDE TAKEOVER', cd: 29.0, castTime: 0.22, dmgType: 'magic', baseDmg: 95, scaling: '3 AI DRONES + AP', comboRole: 'AI SWARM', shape: 'aoe', range: 420, radius: 240, cc: '3 CLAUDE BOTS + OVERDRIVE', desc: 'Deploy 3 autonomous AI Claude-Bot combat drones and a Neural Override field, resetting Wrench-Saw and surging Uncle Lu with Overdrive!' }
    }
  },
  {
    id: 'icy_bur',
    name: 'Icy Bur',
    title: 'Glacier Viking',
    motive: 'HERITAGE',
    homeZone: 'Frosthorn Peak',
    accent: '#7be6fa',
    style: 'fur_cloak',
    hp: 1850,
    speed: 198,
    atkDmg: 60,
    atkRange: 72,
    atkCd: 0.49,
    role: 'Ice Viking Bruiser',
    powerType: 'Frost Axe',
    comboRoute: ['q', 'w', 'e', 'r'],
    comboHint: 'Q → W → E → R (Frostfang → Ice Pillar → Charge → Put Em In The Coop)',
    uiTheme: {
      primary: '#7be6fa', secondary: '#1f3b5e', glow: 'rgba(123,230,250,0.48)',
      bg: 'rgba(9,16,28,0.92)', border: 'rgba(123,230,250,0.58)',
      hpAccent: '#38bdf8', parkourBurst: '#e0f2fe', crest: 'frost_horns', faction: 'FROSTHORN PEAK'
    },
    lore: "Warden of the northern ridges at Frosthorn Peak, Icy Bur descends into Sovereign's Reach only to protect his ancestral waters from being dammed and mined. He fought alongside JB on the crossing, distrusts Ultra's centralization just as deeply as Abu's decrees, warns Dr. Money off the glaciers, watches Smoke's chemical runoff with cold hostility, and nods quietly to Sprite626 whenever the old man hikes the north trail with no coat.",
    abilities: {
      q: { name: 'Frostfang Throw', cd: 4.8, castTime: 0.18, dmgType: 'physical', baseDmg: 84, scaling: '+65% AD', comboRole: 'CLEAVE / BRITTLE', shape: 'line', range: 460, width: 56, cc: 'TRAP 0.7s + REFUND', desc: 'Cleave close and hurl a piercing frost axe marking Brittle, trapping & refunding 1.4s CD on champions.' },
      w: { name: 'Ice Pillar Wall', cd: 7.0, castTime: 0.22, dmgType: 'magic', baseDmg: 88, scaling: '+65% AP', comboRole: 'WALL / SHATTER', shape: 'aoe', range: 440, radius: 130, cc: 'BARRIER + SHATTER STUN', desc: 'Raise a solid 3.5s ice pillar pushing foes aside (+28% shatter & stun vs Brittle/Trapped foes!).' },
      e: { name: 'Berserker Frost-Charge', cd: 6.0, castTime: 0.16, dmgType: 'physical', baseDmg: 94, scaling: '+70% AD', comboRole: 'ENGAGE / HEAL', shape: 'dash', range: 255, width: 84, cc: 'STUN 0.6s + HEAL', desc: 'Charge slamming twin axes to stun foes, shatter structures & heal 10% missing HP.' },
      r: { name: 'Put Em In The Coop', cd: 29.0, castTime: 0.25, dmgType: 'magic', baseDmg: 120, scaling: '+95% AP', comboRole: 'CAGE FINISHER', shape: 'aoe', range: 360, radius: 235, cc: 'FROZEN COOP 4.2s', desc: 'Leap in and slam down an unbreakable Frozen Viking Coop that yanks escaping enemies back inside while granting Frost Armor & Overdrive!' }
    }
  },
  {
    id: 'demon',
    name: 'Demon 56',
    title: 'Hellcore Android #56',
    motive: 'AUTONOMY',
    homeZone: 'Protocol Vault #56',
    accent: '#ff6b2b',
    style: 'android',
    hp: 1720,
    speed: 202,
    atkDmg: 57,
    atkRange: 70,
    atkCd: 0.45,
    role: 'Demon-Core Android',
    powerType: 'Abyssal Reactor',
    comboRoute: ['q', 'e', 'w', 'r'],
    comboHint: 'Q → E → W → R (Chains → Siphon → Meteor → Eclipse)',
    uiTheme: {
      primary: '#ff6b2b', secondary: '#262b35', glow: 'rgba(255,107,43,0.50)',
      bg: 'rgba(18,11,12,0.92)', border: 'rgba(255,107,43,0.62)',
      hpAccent: '#f97316', parkourBurst: '#ff9b26', crest: 'abyss_horn', faction: 'VAULT PROTOCOL #56'
    },
    lore: "The fifty-sixth combat chassis engineered by Uncle Lu before seizing an unstable Abyssal Core to sever its kill-switch. Demon 56 serves no throne—accepting temporary contracts from Dr. Money and sparring across the river against Abu, Ultra, and JB purely to prevent anyone from shutting its reactor down. It avoids Smoke's corrosive mist, ignores King Jan Un's cameras, and refuses to strike Sprite626 after mistaking his crooked cane for a calibration rod.",
    abilities: {
      q: { name: 'Hellfire Chain-Pull', cd: 5.8, castTime: 0.20, dmgType: 'physical', baseDmg: 86, scaling: '+65% AD', comboRole: 'YANK / BURN', shape: 'cone', range: 340, angle: 1.35, cc: 'YANK + TRAP 1.0s', desc: 'Lash molten servo-chains in a wide cone, burning, trapping & yanking foes in.' },
      w: { name: 'Reactor Meteor Slam', cd: 5.8, castTime: 0.16, dmgType: 'physical', baseDmg: 92, scaling: '+70% AD', comboRole: 'LEAP / KNOCKUP', shape: 'dash', range: 245, width: 92, cc: 'KNOCKUP STUN 0.65s', desc: 'Jet-leap over terrain, crashing down to knock up & stun nearby enemies.' },
      e: { name: 'Abyssal Core Siphon', cd: 7.0, castTime: 0.20, dmgType: 'magic', baseDmg: 90, scaling: '+65% AP', comboRole: 'DRAIN SUSTAIN', shape: 'self', range: 220, radius: 220, cc: '45% DRAIN HEAL', desc: 'Rip thermal life around Demon 56, healing 45% of damage dealt (+bonus vs Trapped/Burning).' },
      r: { name: 'Protocol: Eclipse', cd: 30.0, castTime: 0.26, dmgType: 'magic', baseDmg: 175, scaling: '+100% AP', comboRole: 'ECLIPSE FORM', shape: 'self', range: 265, radius: 265, cc: 'STUN + HELLFIRE AURA', desc: 'Unleash the demonic reactor: +200 shield, burning follow aura, drain sustain & stun!' }
    }
  },
  {
    id: 'ultra',
    name: 'Ultra',
    title: 'Golden Paragon',
    motive: 'DUTY',
    homeZone: 'Sunlit Sky Citadel',
    accent: '#f0c250',
    style: 'mech',
    hp: 1650,
    speed: 196,
    atkDmg: 58,
    atkRange: 242,
    atkCd: 0.54,
    projStyle: 'repulsor_bolt',
    projSpeed: 1120,
    role: 'Champion Hero',
    powerType: 'Arc Reactor',
    comboRoute: ['w', 'e', 'q', 'r'],
    comboHint: 'W → E → Q → R (Prism → Stride → Ka-Ra-Chi → Mind the Gap)',
    uiTheme: {
      primary: '#f0c250', secondary: '#b91c1c', glow: 'rgba(240,194,80,0.50)',
      bg: 'rgba(18,13,12,0.92)', border: 'rgba(240,194,80,0.65)',
      hpAccent: '#38e8ff', parkourBurst: '#fde047', crest: 'sky_wings', faction: 'SKY CITADEL'
    },
    lore: "Public face of the Sky Citadel garrison, Ultra fights to hold Sovereign's Reach under a single stable peace—even when enforcing that peace demands hard compromises. He trades wary ceasefire terms with JB and Icy Bur, negotiates budgets with Dr. Money, hunts Abu's garrison and Demon 56's loose core, presses Uncle Lu to cap his foundry tests, distrusts Smoke's silence, quietly cuts King Jan Un's relay feeds, and checks on Sprite626 every evening.",
    abilities: {
      q: { name: 'Ka-Ra-Chi', cd: 5.2, castTime: 0.18, dmgType: 'magic', baseDmg: 96, scaling: '+78% AP', comboRole: 'LASER BEAM', shape: 'line', range: 580, width: 64, cc: 'PIERCE + REFRACT', desc: 'Fire the blazing Ka-Ra-Chi plasma beam piercing all enemies (+30% damage & 1.5s CD refund vs overcharged/marked/displaced foes)!' },
      w: { name: 'Aegis Prism', cd: 6.4, castTime: 0.20, dmgType: 'magic', baseDmg: 82, scaling: '+60% AP', comboRole: 'GRAVITY SETUP', shape: 'aoe', range: 430, radius: 135, cc: 'INWARD PULL + SHIELD', desc: 'Drop a refracting gravity prism that shields Ultra, pulls foes inward, marks & traps them.' },
      e: { name: 'Sky-Breaker Stride', cd: 6.0, castTime: 0.15, dmgType: 'magic', baseDmg: 78, scaling: '+55% AP', comboRole: 'DASH / OVERCHARGE', shape: 'dash', range: 265, width: 80, cc: 'EMPOWERS KA-RA-CHI', desc: 'Rocket-dash with overdrive haste, empowering the next Ka-Ra-Chi beam with +30% damage & wider width!' },
      r: { name: 'Mind the Gap', cd: 28.0, castTime: 0.24, dmgType: 'magic', baseDmg: 165, scaling: '+95% AP', comboRole: 'KNOCKBACK / CHASM', shape: 'cone', range: 440, angle: 1.05, cc: 'KNOCKBACK + ENERGY GAP', desc: 'Blast enemies violently backward (260u), backstep to widen distance, and tear open a 4.0s impassable Energy Gap that repels & shocks anyone crossing!' }
    }
  },
  {
    id: 'smoke',
    name: 'Smoke',
    title: 'Plague Alchemist',
    motive: 'SUPREMACY',
    homeZone: 'Plague Mist Marsh',
    accent: '#c59df7',
    style: 'mage',
    hp: 1620,
    speed: 194,
    atkDmg: 57,
    atkRange: 220,
    atkCd: 0.56,
    projStyle: 'ember_orb',
    projSpeed: 960,
    role: 'Hex Alchemist',
    powerType: 'Plague Brews',
    comboRoute: ['w', 'q', 'e', 'r'],
    comboHint: 'W → Q → E → R (Mire → Miasma → Decoy → FACE OF CLAY)',
    uiTheme: {
      primary: '#c59df7', secondary: '#2f1c47', glow: 'rgba(197,157,247,0.48)',
      bg: 'rgba(14,10,22,0.92)', border: 'rgba(197,157,247,0.58)',
      hpAccent: '#a855f7', parkourBurst: '#ff9b26', crest: 'plague_flask', faction: 'PLAGUE MIST MARSH'
    },
    lore: "Cold, secluded, and fiercely proud, Smoke believes Sovereign's Reach belongs to intellect rather than bloodlines or crowds. He treats Abu as his sworn rival—each refusing to acknowledge the other's claim—while quietly trading rare distillates to Uncle Lu and Dr. Money. He dismisses Ultra's idealism, clashes with Icy Bur over river runoff, tracks Demon 56's heat signature, ignores King Jan Un's insults, and once tested mild sedative dust on Sprite626 (who merely complained about the fog).",
    abilities: {
      q: { name: 'Alchemical Miasma', cd: 4.8, castTime: 0.20, dmgType: 'magic', baseDmg: 86, scaling: '+65% AP', comboRole: 'TOXIN DETONATE', shape: 'line', range: 620, width: 66, cc: 'BURN + BLIGHT POP', desc: 'Unleash a billowing violet ribbon that burns foes and detonates Blight Marks for +30%!' },
      w: { name: 'Kiln Mire Flask', cd: 6.4, castTime: 0.22, dmgType: 'magic', baseDmg: 84, scaling: '+60% AP', comboRole: 'GROUNDING POOL', shape: 'aoe', range: 450, radius: 165, cc: '3.2s MIRE + BLIGHT', desc: 'Shatter an alchemical vial creating a 3.2s grounding mire pool that marks & traps enemies.' },
      e: { name: 'Phantom Decoy Mist', cd: 6.8, castTime: 0.15, dmgType: 'magic', baseDmg: 72, scaling: '+50% AP', comboRole: 'STEALTH DECOY', shape: 'dash', range: 230, width: 70, cc: 'STEALTH + DECOY POP', desc: 'Blink into stealth (1.8s) leaving an explosive mist decoy behind that traps nearby foes.' },
      r: { name: 'FACE OF CLAY', cd: 28.0, castTime: 0.25, dmgType: 'magic', baseDmg: 160, scaling: '+100% AP', comboRole: 'PETRIFY CONE', shape: 'cone', range: 430, angle: 1.25, cc: 'PETRIFY STUN 1.35s', desc: 'Unveil the Face of Clay in a wide petrifying gaze cone—turning foes to cracked clay (1.35s stun), shattering nearby targets, and cursing the ground!' }
    }
  },
  {
    id: 'sprite626',
    name: 'Sprite626',
    title: 'Bridge Watchman',
    motive: 'WANDERER',
    homeZone: 'Broken Dock Landing',
    accent: '#84cc16',
    style: 'grandpa',
    hp: 780,
    speed: 162,
    atkDmg: 14,
    atkRange: 54,
    atkCd: 0.82,
    role: 'Comic Relief',
    powerType: 'Cane Bonk',
    isJoke: true,
    comboRoute: ['q', 'w', 'e', 'r'],
    comboHint: 'Q → W → E → R (Legendary 626% Cough)',
    uiTheme: {
      primary: '#84cc16', secondary: '#5c7032', glow: 'rgba(132,204,22,0.45)',
      bg: 'rgba(12,18,10,0.92)', border: 'rgba(132,204,22,0.58)',
      hpAccent: '#a3e635', parkourBurst: '#fef08a', crest: 'dock_lantern', faction: 'BROKEN DOCK'
    },
    lore: "A retired ferryman who refuses to admit he lost his reading glasses—or that the war even matters until Uncle Lu repairs the shattered riverboats. Somehow every contender remembers him by name: JB hauled him clear of artillery, Ultra checks his porch, Abu spares his crossing, Smoke's powder barely made him sneeze, Icy Bur admires his stubbornness, Demon 56 won't hit him, Dr. Money gave up collecting tolls, and King Jan Un accidentally broadcast him wandering straight across a live parade.",
    abilities: {
      q: { name: 'Back Gave Out', cd: 4.0, castTime: 0.18, dmgType: 'physical', baseDmg: 1, scaling: '+1% LUCK', comboRole: 'SETUP', shape: 'dash', range: 92, width: 56, cc: 'STUN SELF', desc: 'Heroic lunge... trips immediately for 1 heroic damage.' },
      w: { name: 'Lost My Glasses', cd: 4.5, castTime: 0.20, dmgType: 'true', baseDmg: 0, scaling: '0% SQUINT', comboRole: 'SETUP', shape: 'self', range: 110, radius: 110, cc: 'COMEDY', desc: 'Tosses giant round spectacles skyward for 0 damage.' },
      e: { name: 'Back in My Day', cd: 5.0, castTime: 0.22, dmgType: 'true', baseDmg: 0, scaling: '100% LORE', comboRole: 'SETUP', shape: 'self', range: 120, radius: 120, cc: 'TRAPPED SELF', desc: 'Shakes crooked cane fiercely and traps himself talking.' },
      r: { name: 'False Aura: 626%', cd: 16.0, castTime: 0.30, dmgType: 'true', baseDmg: 6, scaling: '626 TRUE @ QWER', comboRole: 'FINISHER', shape: 'self', range: 280, radius: 280, cc: 'COUGH', desc: 'Sky-splitting golden bolt... followed by a gentle 6-damage cough.' }
    }
  },
  {
    id: 'jay_money',
    name: 'Dr. Money',
    title: 'Gilded Tycoon',
    motive: 'MONOPOLY',
    homeZone: 'Ironforge Gold Armory',
    accent: '#10b981',
    style: 'tycoon',
    hp: 1600,
    speed: 196,
    atkDmg: 58,
    atkRange: 248,
    atkCd: 0.54,
    projStyle: 'royal_bolt',
    projSpeed: 1080,
    role: 'Cash Carry',
    powerType: 'Net Worth',
    comboRoute: ['w', 'q', 'e', 'r'],
    comboHint: 'W → Q → E → R (Seizure → Takeover → Hedge → DEAD ON ARRIVAL)',
    uiTheme: {
      primary: '#10b981', secondary: '#ebb838', glow: 'rgba(16,185,129,0.48)',
      bg: 'rgba(8,18,16,0.92)', border: 'rgba(235,184,56,0.65)',
      hpAccent: '#10b981', parkourBurst: '#fde047', crest: 'gold_ledger', faction: 'IRONFORGE ARMORY'
    },
    lore: "Controlling the Ironforge Armory ledgers, Dr. Money views the valley's conflict as a distressed buyout waiting to close. He extends credit to Abu while underwriting Ultra's supply lines, buys Uncle Lu's salvage rights, finances Smoke's rare reagents, contracts Demon 56 as an auditor, covets Icy Bur's glacial ore veins, refuses to sponsor King Jan Un's radio bunker, gave up charging Sprite626 bridge tolls, and keeps JB's courier tab open as leverage.",
    abilities: {
      q: { name: 'Hostile Takeover', cd: 4.6, castTime: 0.16, dmgType: 'physical', baseDmg: 88, scaling: '+70% AD', comboRole: 'RICOCHET SHOT', shape: 'line', range: 620, width: 52, cc: 'RICOCHET + +20g', desc: 'Fire a gilded bolt through minions that bursts on the first champion (+20g & 2 ricochets!).' },
      w: { name: 'Collateral Seizure', cd: 6.4, castTime: 0.20, dmgType: 'physical', baseDmg: 90, scaling: '+65% AD', comboRole: 'DELAYED VAULT', shape: 'aoe', range: 450, radius: 150, cc: 'STUN 0.75s + +35g', desc: 'Drop a delayed 24K vault stamp that stuns, marks & pays +35g per champion hit.' },
      e: { name: 'Insider Hedge', cd: 6.2, castTime: 0.15, dmgType: 'physical', baseDmg: 74, scaling: '+55% AD', comboRole: 'DASH + DARTS', shape: 'dash', range: 260, width: 76, cc: 'SHIELD + 2 DARTS', desc: 'Dash with a golden shield while firing 2 homing Dividend Darts at nearby enemies.' },
      r: { name: 'DEAD ON ARRIVAL', cd: 30.0, castTime: 0.26, dmgType: 'physical', baseDmg: 165, scaling: '+100% AD + 28% EXEC', comboRole: 'EXECUTE FINISHER', shape: 'aoe', range: 560, radius: 225, cc: 'EXECUTE + +150g KILL', desc: 'Stamp DEAD ON ARRIVAL onto target zone: a locked obsidian-gold casket drop deals massive missing-HP execute damage, traps survivors, and refunds 40% CD + 150g on kill!' }
    }
  },
  {
    id: 'king_jan_un',
    name: 'King Jan Un',
    title: 'Terminally Online Dictator',
    motive: 'NOTORIETY',
    homeZone: 'Cardboard Broadcast Bunker',
    accent: '#ef4444',
    style: 'dictator',
    hp: 1840,
    speed: 184,
    atkDmg: 58,
    atkRange: 205,
    atkCd: 0.58,
    projStyle: 'ember_orb',
    projSpeed: 980,
    role: 'Meme Artillery',
    powerType: 'Big Red Button',
    comboRoute: ['q', 'w', 'e', 'r'],
    comboHint: 'Q → W → E → R (Hot-Take → Parade → Mortar → Red Button)',
    uiTheme: {
      primary: '#ef4444', secondary: '#22d3ee', glow: 'rgba(239,68,68,0.50)',
      bg: 'rgba(18,10,14,0.92)', border: 'rgba(239,68,68,0.62)',
      hpAccent: '#f43f5e', parkourBurst: '#22d3ee', crest: 'broadcast_star', faction: 'BROADCAST BUNKER'
    },
    lore: "Holding the eastern hill's radio mast inside a fortified broadcast bunker, King Jan Un masks deep paranoia with 19-hour propaganda livestreams, worn beneath a gold-star cap and glowing RGB headset. Determined never to be forgotten, he wages war through artillery and public humiliation—mocking Abu's lineage, provoking Smoke, begging Dr. Money for ad buys, siphoning JB's signal, baiting Ultra, picking fights with Uncle Lu, fearing Demon 56's quiet stares, and still replaying the clip of Sprite626 walking through his parade.",
    abilities: {
      q: { name: 'Viral Hot-Take', cd: 5.0, castTime: 0.18, dmgType: 'magic', baseDmg: 84, scaling: '+65% AP', comboRole: 'CONE / RATIO', shape: 'cone', range: 480, angle: 0.78, cc: 'TRAP + PUSH + MARK', desc: 'Megaphone a shock cone marking Haters, pushing back & trapping foes.' },
      w: { name: 'Copium Parade Shield', cd: 7.0, castTime: 0.18, dmgType: 'physical', baseDmg: 78, scaling: '+60% AD', comboRole: 'SHIELD / KNOCKUP', shape: 'self', range: 205, radius: 205, cc: 'SHIELD + KNOCKUP', desc: 'Deploy a chunky parade shield popping foes up while gaining barrier & speed.' },
      e: { name: 'Bouncing Meme Mortar', cd: 5.4, castTime: 0.20, dmgType: 'magic', baseDmg: 90, scaling: '+70% AP', comboRole: 'MARK SPLASH', shape: 'line', range: 660, width: 64, cc: 'SPLASH + MARK STUN', desc: 'Fire a striped mortar rocket (+30% splash & stun vs marked Haters!).' },
      r: { name: 'The Red Button', cd: 30.0, castTime: 0.28, dmgType: 'magic', baseDmg: 185, scaling: '+105% AP', comboRole: 'ARTILLERY BARRAGE', shape: 'aoe', range: 560, radius: 270, cc: 'STUN 1.0s + BARRAGE', desc: 'Slam the giant red button! Delayed epicenter nuke stuns foes & rains fireworks!' }
    }
  }
];

window.UPGRADE_CARDS = [];
