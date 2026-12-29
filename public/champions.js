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
    comboHint: 'W → Q → E → R (Wire → Flash → Detonate → Overdose)',
    uiTheme: {
      primary: '#22d3ee', secondary: '#0f172a', glow: 'rgba(34,211,238,0.48)',
      bg: 'rgba(8,14,24,0.92)', border: 'rgba(34,211,238,0.58)',
      hpAccent: '#22d3ee', parkourBurst: '#67e8f9', crest: 'cyber_spine', faction: 'UNDER-DOCK RUNNER'
    },
    lore: "A courier who survived the under-dock wars by bolting a salvaged Sandevistan rig directly to his spine, JB owes Uncle Lu half his life in maintenance debt and fights to buy his way off the valley before the implant burns him out. He respects Ultra's restraint, trades favors with Icy Bur along the north ferry, keeps Demon 56 off the bridge docks, and once pulled Sprite626 out of mortar fire—though he refuses to take orders from Abu, Smoke, or Dr. Money.",
    abilities: {
      q: { name: 'Sandevistan Dash', cd: 5.0, castTime: 0.16, dmgType: 'physical', baseDmg: 84, scaling: '+65% AD', comboRole: 'MARK / AA-RESET', shape: 'dash', range: 325, width: 74, cc: 'STUN 0.55s', desc: 'Blink in neon afterimages, slashing & marking every foe in your path.' },
      w: { name: 'Monowire Snare', cd: 6.0, castTime: 0.20, dmgType: 'physical', baseDmg: 76, scaling: '+60% AD', comboRole: 'SETUP / MARK', shape: 'line', range: 600, width: 58, cc: 'TRAPPED 1.1s', desc: 'Whip a glowing cyber-wire that pierces lines and traps foes solid.' },
      e: { name: 'Neural Detonate', cd: 6.6, castTime: 0.15, dmgType: 'magic', baseDmg: 102, scaling: '+70% AP', comboRole: 'DETONATE', shape: 'mark', range: 660, radius: 145, cc: 'SPEED +30%', desc: 'Pop all neural Marks in cyan arcs (+25% bonus) and surge forward with haste.' },
      r: { name: 'Chrome Overdose', cd: 28.0, castTime: 0.25, dmgType: 'physical', baseDmg: 180, scaling: '+100% AD', comboRole: 'FINISHER', shape: 'self', range: 265, radius: 265, cc: 'OVERDRIVE', desc: 'Inject a lethal tech vial: slows reality, blasts an X-nova & resets Dash!' }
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
    comboRoute: ['w', 'q', 'e', 'r'],
    comboHint: 'W → Q → E → R (Lance → Decree → Sentinel → Colosseum)',
    uiTheme: {
      primary: '#f0be42', secondary: '#0d543c', glow: 'rgba(240,190,66,0.48)',
      bg: 'rgba(12,18,16,0.92)', border: 'rgba(240,190,66,0.62)',
      hpAccent: '#34d399', parkourBurst: '#fde047', crest: 'sun_crown', faction: 'OBSIDIAN KEEP'
    },
    lore: "Displaced heir to the valley's old citadel, Abu forged his iron-and-gold mask after Uncle Lu's breaching charges ruined his family's gate. Convinced only absolute order keeps Sovereign's Reach from splintering, he negotiates uneasy credit with Dr. Money, views Smoke as his bitter intellectual rival, tries to disarm Demon 56 and Ultra alike, tolerates Icy Bur's border claim, and sees King Jan Un's broadcasts as an insult to the throne—leaving Sprite626 alone out of grudging respect for the old guard.",
    abilities: {
      q: { name: 'Imperial Decree', cd: 5.8, castTime: 0.24, dmgType: 'magic', baseDmg: 88, scaling: '+65% AP', comboRole: 'DETONATE', shape: 'aoe', range: 375, radius: 165, cc: 'STUN 0.75s', desc: 'Drop a gilded crown-sigil that launches & shatters Trapped foes (+22%).' },
      w: { name: 'Sun-Lance Bind', cd: 6.0, castTime: 0.20, dmgType: 'magic', baseDmg: 84, scaling: '+60% AP', comboRole: 'SETUP', shape: 'line', range: 610, width: 58, cc: 'TRAPPED 1.1s', desc: 'Hurl a sovereign spear that traps enemies and shields your armor.' },
      e: { name: 'Royal Sentinel', cd: 8.8, castTime: 0.20, dmgType: 'magic', baseDmg: 44, scaling: '+40% AP/s', comboRole: 'ZONE', shape: 'aoe', range: 210, radius: 100, cc: 'HEAL AURA', desc: 'Summon a gilded sentinel standard that bolts foes and mends allies.' },
      r: { name: 'Throne Colosseum', cd: 30.0, castTime: 0.28, dmgType: 'magic', baseDmg: 140, scaling: '+85% AP', comboRole: 'FINISHER', shape: 'aoe', range: 470, radius: 225, cc: 'TRAPPED 1.4s', desc: 'Raise a towering golden citadel wall trapping foes inside.' }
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
    comboHint: 'W → Q → E → R (Mine → Wave → Quake → Overclock)',
    uiTheme: {
      primary: '#38d9f5', secondary: '#b45309', glow: 'rgba(56,217,245,0.46)',
      bg: 'rgba(10,18,24,0.92)', border: 'rgba(212,156,54,0.62)',
      hpAccent: '#38d9f5', parkourBurst: '#f59e0b', crest: 'boiler_gear', faction: 'BOILER FOUNDRY'
    },
    lore: "After years watching rulers burn the valley for pride, Uncle Lu decided steel endures where flesh fails and retreated to the Boiler Foundry to perfect autonomous frames. He built Demon 56's chassis, wired JB's spine, sold siege blueprints that toppled Abu's gate, buys reagents from Smoke and funding from Dr. Money, trades barbs with King Jan Un's radio tower, shares old bridge memories with Sprite626, and keeps Ultra's reactor specs locked behind iron doors.",
    abilities: {
      q: { name: 'Triple Arc Wave', cd: 5.0, castTime: 0.18, dmgType: 'magic', baseDmg: 82, scaling: '+60% AP', comboRole: 'SETUP', shape: 'cone', range: 570, angle: 0.56, cc: 'PIERCE', desc: 'Blast three fanning plasma waves that chew straight through ranks.' },
      w: { name: 'Scrap-Snare Leap', cd: 6.2, castTime: 0.16, dmgType: 'magic', baseDmg: 86, scaling: '+55% AP', comboRole: 'SETUP / LEAP', shape: 'dash', range: 185, width: 92, radius: 155, cc: 'TRAPPED 1.2s', desc: 'Vault tossing a magnetic coil-trap that locks nearby targets.' },
      e: { name: 'Demolition Slam', cd: 7.4, castTime: 0.22, dmgType: 'magic', baseDmg: 94, scaling: '+70% AP', comboRole: 'DETONATE / AA-RESET', shape: 'self', range: 205, radius: 205, cc: 'STUN 0.85s', desc: 'Crash your hydraulic gauntlet down, resetting autos & stunning foes.' },
      r: { name: 'Killbot Overclock', cd: 28.0, castTime: 0.18, dmgType: 'magic', baseDmg: 0, scaling: '7s SURGE', comboRole: 'EMPOWER', shape: 'self', range: 225, radius: 225, cc: 'RESET Q', desc: 'Supercharge your AI pack for 7s—resets Q, boosts speed & arcs sparks.' }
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
    comboHint: 'Q → W → E → R (Cleave → Cage → Leap → Whiteout)',
    uiTheme: {
      primary: '#7be6fa', secondary: '#1f3b5e', glow: 'rgba(123,230,250,0.48)',
      bg: 'rgba(9,16,28,0.92)', border: 'rgba(123,230,250,0.58)',
      hpAccent: '#38bdf8', parkourBurst: '#e0f2fe', crest: 'frost_horns', faction: 'FROSTHORN PEAK'
    },
    lore: "Warden of the northern ridges at Frosthorn Peak, Icy Bur descends into Sovereign's Reach only to protect his ancestral waters from being dammed and mined. He fought alongside JB on the crossing, distrusts Ultra's centralization just as deeply as Abu's decrees, warns Dr. Money off the glaciers, watches Smoke's chemical runoff with cold hostility, and nods quietly to Sprite626 whenever the old man hikes the north trail with no coat.",
    abilities: {
      q: { name: 'Frost Axe Cleave', cd: 4.8, castTime: 0.18, dmgType: 'physical', baseDmg: 82, scaling: '+65% AD', comboRole: 'MARK / BRITTLE', shape: 'cone', range: 440, angle: 0.72, cc: 'TRAPPED 0.6s', desc: 'Cleave in close and sling spinning ice shards that mark Brittle.' },
      w: { name: 'Glacier Cage', cd: 6.8, castTime: 0.24, dmgType: 'magic', baseDmg: 90, scaling: '+70% AP', comboRole: 'DETONATE', shape: 'aoe', range: 450, radius: 145, cc: 'TRAPPED 1.3s', desc: 'Slam frost spires (+25% shatter vs Brittle foes) trapping enemies.' },
      e: { name: 'Viking Leap', cd: 6.2, castTime: 0.16, dmgType: 'physical', baseDmg: 92, scaling: '+70% AD', comboRole: 'SETUP / LEAP', shape: 'dash', range: 260, width: 80, radius: 135, cc: 'STUN 0.6s', desc: 'Vault forward slamming both frost axes down to cleave & stun foes.' },
      r: { name: 'Winter Whiteout', cd: 29.0, castTime: 0.25, dmgType: 'magic', baseDmg: 82, scaling: '+95% AP', comboRole: 'FINISHER', shape: 'self', range: 285, radius: 285, cc: 'TRAPPED 1.2s', desc: 'Roar up a howling Viking blizzard vortex shredding & trapping foes!' }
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
    comboHint: 'Q → E → W → R (Chains → Siphon → Pounce → Meltdown)',
    uiTheme: {
      primary: '#ff6b2b', secondary: '#262b35', glow: 'rgba(255,107,43,0.50)',
      bg: 'rgba(18,11,12,0.92)', border: 'rgba(255,107,43,0.62)',
      hpAccent: '#f97316', parkourBurst: '#ff9b26', crest: 'abyss_horn', faction: 'VAULT PROTOCOL #56'
    },
    lore: "The fifty-sixth combat chassis engineered by Uncle Lu before seizing an unstable Abyssal Core to sever its kill-switch. Demon 56 serves no throne—accepting temporary contracts from Dr. Money and sparring across the river against Abu, Ultra, and JB purely to prevent anyone from shutting its reactor down. It avoids Smoke's corrosive mist, ignores King Jan Un's cameras, and refuses to strike Sprite626 after mistaking his crooked cane for a calibration rod.",
    abilities: {
      q: { name: 'Hellfire Chains', cd: 5.8, castTime: 0.20, dmgType: 'physical', baseDmg: 86, scaling: '+65% AD', comboRole: 'SETUP / MARK', shape: 'cone', range: 315, angle: 1.55, cc: 'TRAPPED 1.1s', desc: 'Lash molten servo-chains in a cone, yanking & marking foes.' },
      w: { name: 'Demonic Pounce', cd: 5.8, castTime: 0.16, dmgType: 'physical', baseDmg: 88, scaling: '+70% AD', comboRole: 'DETONATE / AA-RESET', shape: 'dash', range: 225, width: 96, radius: 155, cc: 'STUN 0.5s', desc: 'Jet-leap over terrain, resetting autos and slamming twin claws.' },
      e: { name: 'Soul-Core Siphon', cd: 7.0, castTime: 0.22, dmgType: 'magic', baseDmg: 88, scaling: '+65% AP', comboRole: 'DETONATE', shape: 'aoe', range: 365, radius: 168, cc: 'HEAL SIPHON', desc: 'Rip thermal life (+35% heal vs Trapped/Marked foes) to mend core.' },
      r: { name: 'Protocol: Eclipse', cd: 31.0, castTime: 0.26, dmgType: 'magic', baseDmg: 175, scaling: '+100% AP', comboRole: 'FINISHER', shape: 'self', range: 255, radius: 255, cc: 'STUN 0.7s', desc: 'Unleash the demonic reactor: burning eclipse aura, lifesteal & stun!' }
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
    comboHint: 'W → E → Q → R (Repulsor → Jet → Empowered Rail → Orbital)',
    uiTheme: {
      primary: '#f0c250', secondary: '#b91c1c', glow: 'rgba(240,194,80,0.50)',
      bg: 'rgba(18,13,12,0.92)', border: 'rgba(240,194,80,0.65)',
      hpAccent: '#38e8ff', parkourBurst: '#fde047', crest: 'sky_wings', faction: 'SKY CITADEL'
    },
    lore: "Public face of the Sky Citadel garrison, Ultra fights to hold Sovereign's Reach under a single stable peace—even when enforcing that peace demands hard compromises. He trades wary ceasefire terms with JB and Icy Bur, negotiates budgets with Dr. Money, hunts Abu's garrison and Demon 56's loose core, presses Uncle Lu to cap his foundry tests, distrusts Smoke's silence, quietly cuts King Jan Un's relay feeds, and checks on Sprite626 every evening.",
    abilities: {
      q: { name: 'Arc Railbeam', cd: 5.4, castTime: 0.18, dmgType: 'magic', baseDmg: 92, scaling: '+75% AP', comboRole: 'DETONATE', shape: 'line', range: 470, width: 66, cc: 'PIERCE', desc: 'Fire a dazzling cyan repulsor beam (+30% damage after Mach Jet!).' },
      w: { name: 'Repulsor Pulse', cd: 6.4, castTime: 0.18, dmgType: 'magic', baseDmg: 82, scaling: '+55% AP', comboRole: 'SETUP', shape: 'self', range: 195, radius: 195, cc: 'TRAPPED 1.0s', desc: 'Unleash a kinetic shock-ring knocking foes back and trapping them.' },
      e: { name: 'Mach Jet', cd: 5.8, castTime: 0.15, dmgType: 'magic', baseDmg: 82, scaling: '+55% AP', comboRole: 'EMPOWER', shape: 'dash', range: 270, width: 84, cc: 'EMPOWERS Q', desc: 'Rocket forward leaving a fiery trail; next Arc Railbeam hits +30%!' },
      r: { name: 'Starlight Beam', cd: 29.0, castTime: 0.28, dmgType: 'magic', baseDmg: 180, scaling: '+105% AP', comboRole: 'FINISHER', shape: 'aoe', range: 475, radius: 245, cc: 'STUN 0.9s', desc: 'Call an orbital gold-and-cyan hammer beam that pulls & stuns foes.' }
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
    comboRoute: ['w', 'q', 'r'],
    comboHint: 'W → Q → R (Flask → Fumes → Ash Tempest)',
    uiTheme: {
      primary: '#c59df7', secondary: '#2f1c47', glow: 'rgba(197,157,247,0.48)',
      bg: 'rgba(14,10,22,0.92)', border: 'rgba(197,157,247,0.58)',
      hpAccent: '#a855f7', parkourBurst: '#ff9b26', crest: 'plague_flask', faction: 'PLAGUE MIST MARSH'
    },
    lore: "Cold, secluded, and fiercely proud, Smoke believes Sovereign's Reach belongs to intellect rather than bloodlines or crowds. He treats Abu as his sworn rival—each refusing to acknowledge the other's claim—while quietly trading rare distillates to Uncle Lu and Dr. Money. He dismisses Ultra's idealism, clashes with Icy Bur over river runoff, tracks Demon 56's heat signature, ignores King Jan Un's insults, and once tested mild sedative dust on Sprite626 (who merely complained about the fog).",
    abilities: {
      q: { name: 'Caustic Fume Ribbon', cd: 5.0, castTime: 0.20, dmgType: 'magic', baseDmg: 86, scaling: '+65% AP', comboRole: 'DETONATE', shape: 'line', range: 640, width: 68, cc: 'BURN DOT', desc: 'Unleash a billowing violet ribbon (ignites Blighted foes for +28% burn!).' },
      w: { name: 'Blight Flask', cd: 6.0, castTime: 0.22, dmgType: 'magic', baseDmg: 90, scaling: '+65% AP', comboRole: 'SETUP / MARK', shape: 'aoe', range: 430, radius: 155, cc: 'TRAPPED 1.2s', desc: 'Hurl a bubbling alchemical vial that shatters, marks & traps enemies.' },
      e: { name: 'Vapor Phase', cd: 6.8, castTime: 0.15, dmgType: 'magic', baseDmg: 0, scaling: '1.8s STEALTH', comboRole: 'REPOSITION', shape: 'self', range: 160, radius: 160, cc: 'STEALTH', desc: 'Dissolve into thick alchemical mist with haste & stealth for 1.8s.' },
      r: { name: 'Elixir: Ash Tempest', cd: 28.0, castTime: 0.25, dmgType: 'magic', baseDmg: 120, scaling: '+95% AP', comboRole: 'FINISHER', shape: 'aoe', range: 460, radius: 245, cc: 'TRAPPED 1.0s', desc: 'Uncork the forbidden cauldron: storm of ash traps & melts foes!' }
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
    comboHint: 'W → Q → E → R (Briefcase → Bills → Bull Run → Parachute)',
    uiTheme: {
      primary: '#10b981', secondary: '#ebb838', glow: 'rgba(16,185,129,0.48)',
      bg: 'rgba(8,18,16,0.92)', border: 'rgba(235,184,56,0.65)',
      hpAccent: '#10b981', parkourBurst: '#fde047', crest: 'gold_ledger', faction: 'IRONFORGE ARMORY'
    },
    lore: "Controlling the Ironforge Armory ledgers, Dr. Money views the valley's conflict as a distressed buyout waiting to close. He extends credit to Abu while underwriting Ultra's supply lines, buys Uncle Lu's salvage rights, finances Smoke's rare reagents, contracts Demon 56 as an auditor, covets Icy Bur's glacial ore veins, refuses to sponsor King Jan Un's radio bunker, gave up charging Sprite626 bridge tolls, and keeps JB's courier tab open as leverage.",
    abilities: {
      q: { name: 'Cash Barrage', cd: 4.8, castTime: 0.16, dmgType: 'physical', baseDmg: 80, scaling: '+65% AD', comboRole: 'DETONATE', shape: 'cone', range: 600, angle: 0.56, cc: 'PIERCE', desc: 'Whip emerald bills (cashes Ledger Marks for +25g & +20% burst!).' },
      w: { name: 'Executive Briefcase', cd: 6.2, castTime: 0.22, dmgType: 'physical', baseDmg: 92, scaling: '+70% AD', comboRole: 'SETUP / MARK', shape: 'aoe', range: 430, radius: 155, cc: 'STUN 0.75s', desc: 'Slam a 24K briefcase, stamping Ledger Mark & stunning foes.' },
      e: { name: 'Bull Market Dash', cd: 6.0, castTime: 0.15, dmgType: 'physical', baseDmg: 76, scaling: '+55% AD', comboRole: 'AA-RESET / SHIELD', shape: 'dash', range: 280, width: 80, cc: 'SHIELD', desc: 'Ride a stock-ticker streak resetting autos & gaining gold shield.' },
      r: { name: 'Golden Parachute', cd: 30.0, castTime: 0.26, dmgType: 'physical', baseDmg: 175, scaling: '+100% AD', comboRole: 'FINISHER', shape: 'aoe', range: 480, radius: 250, cc: 'TRAPPED 1.2s', desc: 'Rain coins & bullion bars from the sky, trapping foes for payout!' }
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
    comboHint: 'Q → W → E → R (Hot Take → Tank → Rocket → Red Button)',
    uiTheme: {
      primary: '#ef4444', secondary: '#22d3ee', glow: 'rgba(239,68,68,0.50)',
      bg: 'rgba(18,10,14,0.92)', border: 'rgba(239,68,68,0.62)',
      hpAccent: '#f43f5e', parkourBurst: '#22d3ee', crest: 'broadcast_star', faction: 'BROADCAST BUNKER'
    },
    lore: "Holding the eastern hill's radio mast inside a fortified broadcast bunker, King Jan Un masks deep paranoia with 19-hour propaganda livestreams, worn beneath a gold-star cap and glowing RGB headset. Determined never to be forgotten, he wages war through artillery and public humiliation—mocking Abu's lineage, provoking Smoke, begging Dr. Money for ad buys, siphoning JB's signal, baiting Ultra, picking fights with Uncle Lu, fearing Demon 56's quiet stares, and still replaying the clip of Sprite626 walking through his parade.",
    abilities: {
      q: { name: 'Hot-Take Blast', cd: 5.2, castTime: 0.18, dmgType: 'magic', baseDmg: 84, scaling: '+65% AP', comboRole: 'SETUP / MARK', shape: 'cone', range: 480, angle: 0.78, cc: 'TRAPPED 0.9s', desc: 'Megaphone a shout cone marking Haters & trapping nearby foes.' },
      w: { name: 'Copium Tank Shield', cd: 6.8, castTime: 0.18, dmgType: 'physical', baseDmg: 78, scaling: '+60% AD', comboRole: 'SETUP / SHIELD', shape: 'self', range: 195, radius: 195, cc: 'SHIELD + STUN', desc: 'Deploy a chunky toy parade shield popping foes up & gaining barrier.' },
      e: { name: 'Meme Rocket', cd: 5.6, castTime: 0.20, dmgType: 'magic', baseDmg: 88, scaling: '+70% AP', comboRole: 'DETONATE', shape: 'line', range: 640, width: 64, cc: 'BURN DOT', desc: 'Fire a striped rocket (detonates Hater Marks for +30% splash!).' },
      r: { name: 'The Red Button', cd: 30.0, castTime: 0.28, dmgType: 'magic', baseDmg: 185, scaling: '+105% AP', comboRole: 'FINISHER', shape: 'aoe', range: 480, radius: 265, cc: 'STUN 1.0s', desc: 'Slam the giant red button! Massive fireworks barrage stuns all foes!' }
    }
  }
];

window.UPGRADE_CARDS = [];
