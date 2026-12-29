// 30 Completely Unique Customizable Auto-Attack Weapons across 3 Rarity Tiers
// Tier 1: Graphite (15) | Tier 2: Sumi-Inked (10) | Tier 3: Sovereign Print (5)
window.WEAPONS = [
  // --- GRAPHITE (15) ---
  { id: 'w01', name: 'Drafting Dirk', rarity: 'Graphite', color: '#52525b', dmg: 1.0, range: 90, cd: 0.40, style: 'melee', perk: 'Fast crisp melee slashes' },
  { id: 'w02', name: 'Charcoal Sling', rarity: 'Graphite', color: '#52525b', dmg: 0.92, range: 230, cd: 0.46, style: 'ranged', perk: 'Steady ranged ink pellets' },
  { id: 'w03', name: 'Nib Halberd', rarity: 'Graphite', color: '#52525b', dmg: 1.12, range: 125, cd: 0.54, style: 'melee', perk: 'Extended melee poke reach' },
  { id: 'w04', name: 'Paperweight Flail', rarity: 'Graphite', color: '#52525b', dmg: 1.18, range: 95, cd: 0.60, style: 'cleave', perk: 'Heavy small-arc splash' },
  { id: 'w05', name: 'Twin Stylus', rarity: 'Graphite', color: '#52525b', dmg: 0.78, range: 85, cd: 0.30, style: 'melee', perk: 'Rapid double-cadence strikes' },
  { id: 'w06', name: 'Ruler Greatsword', rarity: 'Graphite', color: '#52525b', dmg: 1.24, range: 112, cd: 0.64, style: 'cleave', perk: 'Wide straight-edge cleave' },
  { id: 'w07', name: 'Pin-Dart Quill', rarity: 'Graphite', color: '#52525b', dmg: 0.88, range: 270, cd: 0.48, style: 'ranged', perk: 'Long-range needle bolts' },
  { id: 'w08', name: 'Crowbar of Margins', rarity: 'Graphite', color: '#52525b', dmg: 1.05, range: 95, cd: 0.46, style: 'melee', crateMult: 1.6, perk: '+60% damage to crates' },
  { id: 'w09', name: 'Blotter Knuckles', rarity: 'Graphite', color: '#52525b', dmg: 0.96, range: 78, cd: 0.34, style: 'melee', speedBonus: 0.06, perk: '+6% move speed while equipped' },
  { id: 'w10', name: 'Compass Glaive', rarity: 'Graphite', color: '#52525b', dmg: 1.08, range: 118, cd: 0.50, style: 'cleave', perk: 'Sweeping arc hits minions & crates' },
  { id: 'w11', name: 'Staple Carbine', rarity: 'Graphite', color: '#52525b', dmg: 0.84, range: 215, cd: 0.36, style: 'ranged', perk: 'High-tempo short-range bursts' },
  { id: 'w12', name: 'Chalk Chakram', rarity: 'Graphite', color: '#52525b', dmg: 0.95, range: 245, cd: 0.50, style: 'pierce', perk: 'Pierces straight through targets' },
  { id: 'w13', name: 'Lead Plumb-Mace', rarity: 'Graphite', color: '#52525b', dmg: 1.22, range: 92, cd: 0.62, style: 'melee', slowOnHit: 0.3, perk: 'Briefly slows target on hit' },
  { id: 'w14', name: 'Binder Whip', rarity: 'Graphite', color: '#52525b', dmg: 1.02, range: 155, cd: 0.48, style: 'melee', perk: 'Mid-range instant whip crack' },
  { id: 'w15', name: 'Worn Eraser Club', rarity: 'Graphite', color: '#52525b', dmg: 0.90, range: 85, cd: 0.44, style: 'melee', lifesteal: 0.08, perk: '+8% life siphon on autos' },

  // --- SUMI-INKED (10) ---
  { id: 'w16', name: 'Sumi Nodachi', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 1.26, range: 128, cd: 0.48, style: 'cleave', perk: 'Long samurai ink-cleave arc' },
  { id: 'w17', name: 'Blood-Quill Revolver', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 1.15, range: 265, cd: 0.44, style: 'ranged', critEvery: 4, perk: 'Every 4th shot crits for 1.8x' },
  { id: 'w18', name: 'Calligrapher Bo', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 1.12, range: 115, cd: 0.40, style: 'cleave', speedBonus: 0.08, perk: 'Fluid cleave +8% move speed' },
  { id: 'w19', name: 'Screentone Shotgun', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 0.68, range: 195, cd: 0.56, style: 'spread', perk: 'Fires a 3-bolt halftone spread' },
  { id: 'w20', name: 'Chain-Ink Kusarigama', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 1.14, range: 165, cd: 0.46, style: 'melee', crateMult: 1.7, perk: 'Long instant lash + crate shatter' },
  { id: 'w21', name: 'Hollow Razor Fan', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 1.05, range: 240, cd: 0.46, style: 'pierce', slowOnHit: 0.4, perk: 'Piercing wind-ink wave that slows' },
  { id: 'w22', name: 'Vampiric Fountain-Spear', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 1.16, range: 132, cd: 0.48, style: 'melee', lifesteal: 0.16, perk: '16% life siphon on every thrust' },
  { id: 'w23', name: 'Ash-Cinder Gauntlets', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 1.02, range: 86, cd: 0.30, style: 'melee', critEvery: 3, perk: 'Blistering punches; 3rd hit crits' },
  { id: 'w24', name: 'Guillotine Paper-Cutter', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 1.38, range: 112, cd: 0.60, style: 'cleave', perk: 'Executes targets under 15% HP' },
  { id: 'w25', name: 'Prism Ink-Rail', rarity: 'Sumi-Inked', color: '#2563eb', dmg: 1.22, range: 300, cd: 0.54, style: 'pierce', perk: 'High-velocity piercing sniper line' },

  // --- SOVEREIGN PRINT (5) ---
  { id: 'w26', name: 'The Final Draft', rarity: 'Sovereign Print', color: '#d97706', dmg: 1.36, range: 135, cd: 0.42, style: 'cleave', critEvery: 3, perk: 'Mythic ink-cleave; every 3rd hit triggers impact crit' },
  { id: 'w27', name: 'Doom-Seal Scepter', rarity: 'Sovereign Print', color: '#d97706', dmg: 1.28, range: 280, cd: 0.44, style: 'pierce', slowOnHit: 0.5, perk: 'Piercing sovereign beams that slow & shred crates' },
  { id: 'w28', name: 'Eclipse Fang Blades', rarity: 'Sovereign Print', color: '#d97706', dmg: 1.12, range: 100, cd: 0.27, style: 'melee', lifesteal: 0.18, speedBonus: 0.10, perk: 'Relentless speed, +10% MS & 18% siphon' },
  { id: 'w29', name: 'Zero-Margin Railbow', rarity: 'Sovereign Print', color: '#d97706', dmg: 1.18, range: 290, cd: 0.48, style: 'spread', pierce: true, perk: '3-bolt piercing barrage across the lane' },
  { id: 'w30', name: 'Grandmaster Brush-Glaive', rarity: 'Sovereign Print', color: '#d97706', dmg: 1.42, range: 145, cd: 0.46, style: 'cleave', crateMult: 2.2, lifesteal: 0.12, perk: 'Massive ink arcs, 2.2x crate smash & siphon' }
];

// Win-Streak Auto-Attack Enhancements (Last ONLY while your win streak stays alive!)
window.STREAK_ENHANCEMENTS = [
  { id: 'se_bleed', name: 'Bleeding Nib', desc: 'Autos deal +18% bonus damage & burst every 3rd hit', apply: (p) => { p.streakAutoDmg += 0.18; p.streakEvery3 += 1; } },
  { id: 'se_haste', name: 'Overclocked Stroke', desc: '-20% Auto-Attack Cooldown & +8% Move Speed', apply: (p) => { p.streakAtkSpd *= 0.80; p.speedMult += 0.08; } },
  { id: 'se_splash', name: 'Ink-Splatter Edge', desc: 'Every auto splashes 35% AoE ink damage around target', apply: (p) => { p.streakSplash += 0.35; } },
  { id: 'se_siphon', name: 'Sovereign Drain', desc: '+15% Auto Lifesteal & +120 Max HP', apply: (p) => { p.lifesteal += 0.15; p.maxHp += 120; p.hp += 120; } },
  { id: 'se_crate', name: 'Smuggler Edge', desc: 'Autos deal +80% to crates & turrets', apply: (p) => { p.streakObjMult += 0.8; } }
];
