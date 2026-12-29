(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const ICONS = window.OSRS_ICONS;

  const WORLD = { w: 6400, h: 3600 };
  const TOP_Y = 560;
  const BOT_Y = 3040;
  const MID_Y = 1800;

  // Asymmetrical Hideable Tall-Grass Stealth Bushes (100% trail-clear, wall-clear, lane-clear!)
  const BRUSHES = [
    { x: 2740, y: 210, w: 300, h: 130 }, { x: 3360, y: 210, w: 300, h: 130 },
    { x: 2740, y: 3260, w: 300, h: 130 }, { x: 3360, y: 3260, w: 300, h: 130 },
    { x: 2690, y: 1560, w: 190, h: 200 }, { x: 3500, y: 1840, w: 190, h: 200 },
    // Blue Sunlit Glade bushes (verified off all jungle trails!)
    { x: 2160, y: 820, w: 190, h: 160 }, { x: 960, y: 1090, w: 190, h: 150 },
    { x: 2150, y: 2600, w: 190, h: 160 }, { x: 960, y: 2400, w: 190, h: 150 },
    { x: 2680, y: 1350, w: 170, h: 150 },
    // Red Ash Highlands (deliberately asymmetrical & verified off all trails!)
    { x: 4120, y: 740, w: 190, h: 150 }, { x: 5280, y: 1090, w: 190, h: 150 },
    { x: 3600, y: 2720, w: 180, h: 150 }, { x: 5340, y: 1740, w: 190, h: 150 },
    { x: 3580, y: 1390, w: 170, h: 150 }
  ];

  // Asymmetrical Jumpable High-Ground Cliff Plateaus (top surface height z = 58!)
  const WALLS = [
    // Blue Radiant Glade (wider central grove ridge + staggered flanking plateaus)
    { x: 1160, y: 820, w: 340, h: 180 }, { x: 1860, y: 920, w: 250, h: 210 },
    { x: 1480, y: 1480, w: 300, h: 170 }, { x: 2300, y: 1620, w: 250, h: 360 },
    { x: 1140, y: 2580, w: 360, h: 190 }, { x: 1880, y: 2470, w: 240, h: 210 },
    { x: 1480, y: 1960, w: 310, h: 160 },
    // Red Ash Highlands (deliberately asymmetrical angles & openings!)
    { x: 4920, y: 840, w: 320, h: 185 }, { x: 4340, y: 960, w: 270, h: 190 },
    { x: 4680, y: 1460, w: 340, h: 180 }, { x: 3820, y: 1660, w: 280, h: 320 },
    { x: 4840, y: 2540, w: 330, h: 205 }, { x: 4220, y: 2410, w: 250, h: 215 },
    { x: 4540, y: 1980, w: 280, h: 165 }
  ];

  const JUNGLE_TRAILS = [
    // Blue Side: connects Citadel Sanctuary Jungle Gates (580, 1520/2080) cleanly to all 7 camps & boss pits!
    { w: 96, pts: [[580, 1520], [880, 1440], [1640, 1260], [2340, 1280], [2640, 940], [2920, 1140], [3120, 1140]] },
    { w: 96, pts: [[580, 2080], [920, 2200], [1760, 2320], [2440, 2380], [2720, 2680], [2980, 2500], [3120, 2480]] },
    { w: 88, pts: [[1640, 1260], [1340, 1780], [1760, 2320]] },
    { w: 84, pts: [[2640, 940], [2500, 740], [2380, 560]] },
    { w: 84, pts: [[1760, 2320], [1560, 2680], [1480, 3040]] },
    { w: 84, pts: [[2720, 2680], [2580, 2860], [2460, 3040]] },
    // Red Side: non-mirrored flowing highland loops connecting Citadel Gates to all 7 Red camps (including Basalt Queen!)
    { w: 96, pts: [[5820, 1520], [5460, 1480], [4680, 1320], [4060, 1260], [3780, 980], [3460, 1140], [3280, 1140]] },
    { w: 96, pts: [[5820, 2080], [5420, 2180], [4680, 2360], [4220, 2740], [3760, 2580], [3460, 2480], [3280, 2480]] },
    { w: 88, pts: [[4680, 1320], [5040, 1820], [4680, 2360]] },
    { w: 80, pts: [[4680, 2360], [3940, 2240], [3760, 2580]] },
    { w: 84, pts: [[3780, 980], [3880, 760], [3980, 560]] },
    { w: 84, pts: [[4680, 2360], [4920, 2720], [5040, 3040]] },
    { w: 84, pts: [[4220, 2740], [4060, 2900], [3940, 3040]] }
  ];

  // v=81 Walk-To Uninterruptible Base Teleport Wayshrines (replaces free [F] recall backing!)
  const TELEPORT_SHRINES = [
    { id: 'tp_bt', team: 'blue', x: 1660, y: TOP_Y + 175, r: 78, label: 'NORTH WAYSHRINE' },
    { id: 'tp_bb', team: 'blue', x: 1660, y: BOT_Y - 175, r: 78, label: 'SOUTH WAYSHRINE' },
    { id: 'tp_rt', team: 'red', x: WORLD.w - 1660, y: TOP_Y + 175, r: 78, label: 'NORTH WAYSHRINE' },
    { id: 'tp_rb', team: 'red', x: WORLD.w - 1660, y: BOT_Y - 175, r: 78, label: 'SOUTH WAYSHRINE' }
  ];
  let tpPingTimer = 0;

  function findAlliedShrineAt(c, padSlack = 0) {
    if (!c) return null;
    for (let i = 0; i < TELEPORT_SHRINES.length; i++) {
      const sh = TELEPORT_SHRINES[i];
      if (sh.team === c.team && Math.hypot(c.x - sh.x, c.y - sh.y) <= sh.r + padSlack) return sh;
    }
    return null;
  }
  function findNearestAlliedShrine(c) {
    if (!c) return null;
    let best = null, bestD = 1e9;
    for (let i = 0; i < TELEPORT_SHRINES.length; i++) {
      const sh = TELEPORT_SHRINES[i];
      if (sh.team !== c.team) continue;
      const d = Math.hypot(c.x - sh.x, c.y - sh.y);
      if (d < bestD) { bestD = d; best = sh; }
    }
    return best;
  }
  function startShrineTeleport(c, sh) {
    if (!c || !sh || c.respawn > 0 || c.tpTimer > 0 || (c.tpCooldown || 0) > 0) return false;
    c.tpTimer = 3.0; c.tpShrineId = sh.id; c.tpCancelGrace = 0.25;
    c.moveTarget = null; c.attackTarget = null; c.windupTimer = 0;
    emitVFX('tp_channel_beam', sh.x, sh.y, { color: c.team === 'blue' ? 0x38bdf8 : 0xf43f5e, life: 3.0 });
    if (c.isPlayer) {
      if (window.SFX && window.SFX.recall) window.SFX.recall();
      addSfx(sh.x, sh.y - 42, 'WAYSHRINE TELEPORT (3.0s)', '#38bdf8', 17, 'status');
    }
    return true;
  }
  function cancelShrineTeleport(c) {
    if (!c) return;
    c.tpTimer = 0; c.tpShrineId = null;
  }

  // Clean Figma sheiusty-game-art Armory/UI + Live 3D Face-Shot Portraits (?v=84 cache bust!)
  const IMG_V = 'v=94';
  const portraitSrc = (id) => `assets/portraits/${id}.jpg?${IMG_V}`;
  const uiIconHtml = (id, alt = '', fb = '') => `<img src="assets/ui/${id}.png?${IMG_V}" alt="${alt}" onerror="this.onerror=null;${fb ? `this.parentElement.innerHTML='${fb.replace(/'/g, "\\'")}'` : "this.style.display='none'"}"/>`;
  const itemImgHtml = (id, name = '') => `<img src="assets/items/${id}.png?${IMG_V}" alt="${name}" onerror="this.style.display='none'"/>`;
  const abImgHtml = (champId, slot, name = '') => `<img src="assets/abilities/${champId}_${slot}.png?${IMG_V}" alt="${name}" onerror="this.style.display='none'"/>`;
  const MOBA = window.MobaEngine;
  const portraitImgs = {};
  (window.CHAMPIONS || []).forEach((ch) => { const im = new Image(); im.src = portraitSrc(ch.id); portraitImgs[ch.id] = im; });

  let selectedRole = 'top';
  let selectedChampId = 'jb';
  let running = false;
  let pausedForUpgrade = false;
  let time = 0;
  let waveCount = 0;
  let waveTimer = 2.0;
  let vfxSeq = 1, minionSeq = 1, wardSeq = 1;

  let impactFlash = 0, invertCanvas = 0, screenShake = 0, hitStop = 0, hitSlowMo = 0, hitSlowScale = 1.0;
  let cutIn = null;
  let blueKills = 0, redKills = 0, blueSeals = 0, redSeals = 0;
  let firstBloodDone = false;
  let bossRallyTarget = null, bossRallyTimer = 0;
  let scoreboardOpen = false, turretWarnCooldown = 0;
  let cameraZoom = 1.0;
  let selectedShopItemId = 'tidewalker_boots';
  let attackMoveArmed = false;
  let heldAbilitySlot = null, hoverAbilitySlot = null;
  let lastPlayerInputTime = 0;
  let aiPolicy = window.AdaptiveAI ? window.AdaptiveAI.loadPolicy() : null;
  fetch('/botWeights.json?v=14')
    .then((r) => r.ok ? r.json() : null)
    .then((data) => {
      if (data && window.AdaptiveAI) {
        window.PRETRAINED_BOT_WEIGHTS = data;
        aiPolicy = window.AdaptiveAI.loadPolicy(data);
      }
    })
    .catch(() => {});

  let player = null;
  let activeMP = null; // Option A Hybrid MP match context ({ roomCode, hostId, humans, clientId })
  const peerHeroTargets = new Map();
  let champions = [], minions = [], turrets = [], cores = [], crates = [], jungleBosses = [], soulOrbs = [];
  let destructibles = [], debrisChunks = [], dustVeils = [];
  let orbs = [], projectiles = [], zones = [], particles = [], castFootprints = [];
  let sfxPopups = [], clickRipples = [], effigies = [], vfxEvents = [], wards = [];
  let minimapBg = null;

  let mouse = { x: 0, y: 0, worldX: 0, worldY: 0 };
  let hudTickAccum = 0.1;
  let fpsSmooth = 60, fpsFrames = 0, fpsTimer = 0;

  // Inject crisp painted UI icons (with SVG fallback only on error!)
  function injectStaticOSRSIcons() {
    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    set('lobby-crest-icon', uiIconHtml('cs', 'Crest'));
    if (ICONS) {
      set('role-ico-top', ICONS.UI.roleTop);
      set('role-ico-bot', ICONS.UI.roleBot);
      set('role-ico-jungle', ICONS.UI.roleJungle);
    }
    set('ico-swords', uiIconHtml('cs', 'KDA'));
    set('ico-coins', uiIconHtml('gold', 'Gold'));
    set('ico-cs', uiIconHtml('cs', 'CS'));
    set('shop-brand-icon', uiIconHtml('shop', 'Armory'));
    set('shop-coin-icon', uiIconHtml('gold', 'Gold'));
    set('shop-toggle-icon', uiIconHtml('shop', 'Shop'));
    set('ab-spc-icon', uiIconHtml('vault', 'Jump'));
    set('ab-d-icon', uiIconHtml('dash', 'Dash'));
    set('ab-f-icon', uiIconHtml('recall', 'Wayshrine Teleport'));
    set('ab-4-icon', uiIconHtml('ward', 'Ward'));
    set('ab-g-icon', uiIconHtml('role_active', 'Role Power'));
    set('ab-t-icon', uiIconHtml('endgame_ascend', 'Ascension'));
  }
  injectStaticOSRSIcons();

  document.querySelectorAll('.role-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedRole = btn.dataset.role;
      document.querySelectorAll('.role-btn').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      if (window.ShiestyMP?.getState?.().room) window.ShiestyMP.updateSlot({ lane: selectedRole });
    });
  });

  let bossTelegraphs = [];
  let topWaveTracker = MOBA ? MOBA.createLaneWaveTracker(TOP_Y) : null;
  let botWaveTracker = MOBA ? MOBA.createLaneWaveTracker(BOT_Y) : null;

  function applyChampionUITheme(def) {
    if (!def || !def.uiTheme || typeof document === 'undefined') return;
    const t = def.uiTheme;
    const r = document.documentElement.style;
    r.setProperty('--champ-primary', t.primary || def.accent || '#38bdf8');
    r.setProperty('--champ-secondary', t.secondary || '#fde047');
    r.setProperty('--champ-glow', t.glow || 'rgba(56,189,248,0.40)');
    r.setProperty('--champ-bg', t.bg || 'rgba(10,15,25,0.88)');
    r.setProperty('--champ-border', t.border || 'rgba(212,178,102,0.44)');
  }

  function triggerParkourTakedownReset(c) {
    if (!c || !MOBA) return;
    MOBA.applyParkourTakedownReset(c);
    if (c.isPlayer) {
      if (window.SFX && window.SFX.parkourReset) window.SFX.parkourReset();
      emitVFX('parkour_reset', c.x, c.y, { z: c.z || 0, color: c.def?.uiTheme?.parkourBurst || '#67e8f9', life: 0.72 });
      addSfx(c.x, c.y - 54, 'PARKOUR RESET!', '#67e8f9', 22, 'status');
      const spcSlot = document.querySelector('.ab-slot[data-util="spc"]');
      if (spcSlot) {
        spcSlot.classList.remove('parkour-reset-flash');
        void spcSlot.offsetWidth;
        spcSlot.classList.add('parkour-reset-flash');
      }
    }
  }

  function spawnStructureDebris(wx, wy, kind, count = 7) {
    const isWood = kind === 'timber_barricade';
    const colors = isWood ? [0x6b472a, 0x8b5e3c, 0x4f3420] : [0x8b8676, 0x6f7468, 0xb5ab95];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 95 + Math.random() * 195;
      debrisChunks.push({
        x: wx + Math.cos(a) * 14, y: wy + Math.sin(a) * 14, z: 22 + Math.random() * 34,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, vz: 185 + Math.random() * 210,
        rotX: Math.random() * 6, rotY: Math.random() * 6,
        rxSpd: (Math.random() - 0.5) * 9, rySpd: (Math.random() - 0.5) * 9,
        size: 0.75 + Math.random() * 0.95,
        color: colors[i % colors.length],
        settled: false, life: 45
      });
    }
    if (debrisChunks.length > 96) debrisChunks.splice(0, debrisChunks.length - 96);
  }

  // The Finals-style Multi-Stage World Destruction (Trees + Timber Barricades + Ruin Pillars + Chain Splash + Dust Veils!)
  function damageWorldStructureInRadius(wx, wy, rad, dmg, srcX = wx, srcY = wy, opts = {}) {
    const mult = opts.isUlt ? 2.6 : (opts.isBoss ? 2.4 : (opts.isAbility ? 1.8 : 1.0));
    if (window.WORLD_TREES && MOBA) {
      for (let i = 0; i < window.WORLD_TREES.length; i++) {
        const tr = window.WORLD_TREES[i];
        if (!tr || tr.state !== 'standing') continue;
        if (Math.hypot(tr.x - wx, tr.y - wy) <= rad + (tr.r || 14)) {
          const fell = MOBA.damageTree(tr, dmg * mult, srcX, srcY);
          tr._dirtyInst = true;
          if (fell) {
            if (window.SFX && window.SFX.hitThud) window.SFX.hitThud();
            spawnParticles(tr.x, tr.y, '#4ade80', 12, 165);
            spawnStructureDebris(tr.x, tr.y, 'timber_barricade', 4);
            // Tree Crush: stun & bruise enemies along the trunk fall line!
            const fdx = tr.fallDirX || 1, fdy = tr.fallDirY || 0;
            champions.forEach((ch) => {
              if (ch.respawn > 0 || (ch.z || 0) >= 34) return;
              const px = ch.x - tr.x, py = ch.y - tr.y;
              const proj = clamp(px * fdx + py * fdy, 0, tr.fallenLen || 80);
              if (Math.hypot(px - fdx * proj, py - fdy * proj) <= 32) {
                dealDamage(null, ch, 58 + (ch.lvl || 1) * 7, true, { dmgType: 'physical' });
                if (MOBA) MOBA.applyCC(ch, 'stun', 0.55);
                if (ch.isPlayer) addSfx(ch.x, ch.y - 44, 'TREE CRUSH!', '#fde047', 17, 'status');
              }
            });
          }
        }
      }
    }
    if (!MOBA || !destructibles.length || opts._depth > 1) return;
    for (let i = 0; i < destructibles.length; i++) {
      const d = destructibles[i];
      if (!d || d.stage === 'collapsing' || d.stage === 'rubble') continue;
      if (Math.hypot(d.x - wx, d.y - wy) <= rad + (d.r || 32)) {
        const res = MOBA.damageDestructible(d, dmg, srcX, srcY, mult);
        if (res.collapsed) {
          spawnStructureDebris(d.x, d.y, d.kind, d.kind === 'cliff_monolith' ? 8 : 6);
          dustVeils.push({ x: d.x, y: d.y, r: 135, life: 5.5, maxLife: 5.5 });
          screenShake = Math.max(screenShake, 7);
          emitVFX('hit_impact', d.x, d.y, { z: 24, r: 118, color: d.kind === 'timber_barricade' ? 0xd97706 : 0x94a3b8, life: 0.45 });
          if (window.SFX && window.SFX.plateBreak) window.SFX.plateBreak();
          addSfx(d.x, d.y - 48, d.kind === 'timber_barricade' ? 'BARRICADE BREACHED!' : 'PILLAR SHATTERED!', '#fbbf24', 18, 'status');
          // Chain-reaction structural splash opens adjacent trees & barricades!
          damageWorldStructureInRadius(d.x, d.y, 130, 95, d.x, d.y, { isBoss: true, _depth: (opts._depth || 0) + 1 });
        } else if (res.stageChanged) {
          spawnStructureDebris(d.x, d.y, d.kind, 3);
          addSfx(d.x, d.y - 40, 'CRACKING!', '#fde68a', 13, 'status');
        }
      }
    }
  }

  function damageTreesInRadius(wx, wy, rad, dmg, srcX = wx, srcY = wy) {
    damageWorldStructureInRadius(wx, wy, rad, dmg, srcX, srcY, { isAbility: true });
  }

  // Dynamic Green / Yellow / Red Jungle Threat Tier (scales smoothly as player levels & buys items!)
  function getCampThreatTier(jb, refChamp) {
    if (!jb) return 'green';
    const ref = refChamp || player;
    if (!ref) return jb.isBoss ? 'red' : 'yellow';
    if (jb.isBoss && !jb.isGuardianDragon && (ref.lvl || 1) < 10) return 'red';
    const bossPower = (jb.maxHp / 1100) * (jb.dmg / 42) * (jb.isBoss ? 1.9 : (jb.buffType ? 1.35 : (jb.isMiniBoss ? 1.15 : 0.72)));
    const playerPower = (0.75 + (ref.lvl || 1) * 0.24) * (ref.dmgMult || 1) * ((ref.maxHp || 1650) / 1650);
    const ratio = bossPower / Math.max(0.25, playerPower);
    if (ratio >= 1.35) return 'red';
    if (ratio >= 0.82) return 'yellow';
    return 'green';
  }

  // Elden Ring / Dark Souls Poise & Stance-Break System (6s decay window, 3.2s kneel-down Riposte!)
  function applyBossPoiseDamage(jb, amount, attacker = null) {
    if (!jb || jb.respawn > 0 || jb.isGuardianDragon || jb.isMinionAdd || !(jb.maxPoise > 0)) return;
    if (jb.staggerTimer > 0) return;
    jb.poiseDecayDelay = 6.0;
    jb.poise = Math.max(0, (jb.poise !== undefined ? jb.poise : jb.maxPoise) - Math.max(0, amount));
    if (jb.poise <= 0) {
      jb.staggerTimer = 3.2;
      jb.exposedTimer = Math.max(jb.exposedTimer || 0, 3.4);
      jb.activeTelegraph = null;
      jb.comboQueue = [];
      jb.followUpTg = null;
      hitStop = Math.max(hitStop, 0.075);
      screenShake = Math.max(screenShake, 9);
      emitVFX('combo_finisher', jb.x, jb.y, { z: jb.groundZ || 0, r: 155, color: 0xfde047, life: 0.55 });
      if (window.SFX && window.SFX.bossExposed) window.SFX.bossExposed();
      if (!attacker || attacker.isPlayer || dist(player, jb) < 520) {
        addSfx(jb.x, jb.y - 54, 'STANCE BROKEN! +55% RIPOSTE', '#fde047', 21, 'status');
      }
    }
  }

  let lobbyTab = 'abilities';
  const _hudCache = {};
  const setHudText = (id, val) => {
    const s = String(val);
    if (_hudCache[id] === s) return;
    _hudCache[id] = s;
    const el = document.getElementById(id);
    if (el) el.textContent = s;
  };
  let fogLastAt = -1;

  let wlActiveTab = 'atlas';
  let wlSelectedId = 'jb';
  const WL_MAP_PINS = {
    jb:          { x: 46, y: 74, faction: 'Under-Dock Syndicate' },
    abu:         { x: 20, y: 30, faction: 'Sunlit Citadel Court' },
    uncle_lu:    { x: 31, y: 58, faction: 'Artificer Foundry' },
    icy_bur:     { x: 29, y: 15, faction: 'Northern Ridge' },
    demon:       { x: 76, y: 24, faction: 'Obsidian Protocol' },
    ultra:       { x: 16, y: 52, faction: 'Sunlit Citadel Court' },
    smoke:       { x: 64, y: 70, faction: 'Plague Mist Marsh' },
    sprite626:   { x: 52, y: 49, faction: 'Free Valley Wanderers' },
    jay_money:   { x: 68, y: 44, faction: 'Ironforge Cartel' },
    king_jan_un: { x: 84, y: 58, faction: 'Obsidian Protocol' }
  };

  function getChampionMentions(c) {
    const loreLow = (c.lore || '').toLowerCase();
    return (window.CHAMPIONS || []).filter((other) => other.id !== c.id && loreLow.includes(other.name.toLowerCase()));
  }

  function renderWorldLoreModal() {
    const box = document.getElementById('world-lore-body');
    if (!box) return;
    const champs = window.CHAMPIONS || [];
    const active = champs.find((x) => x.id === wlSelectedId) || champs[0];
    document.querySelectorAll('#wl-tabs .wl-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.wltab === wlActiveTab);
    });

    if (wlActiveTab === 'factions') {
      const groups = [
        { name: 'SUNLIT CITADEL COURT', desc: 'Rivals contesting legitimacy, decrees, and defenses on the emerald western plateau.', ids: ['abu', 'ultra'] },
        { name: 'UNDER-DOCK & FOUNDRY', desc: 'Scrap-tech survivors, cyber runners, and inventors bridging river trade beneath the docks.', ids: ['jb', 'uncle_lu', 'sprite626'] },
        { name: 'NORTHERN RIDGE & MARSH', desc: 'Wilderness wardens and alchemists defending ancient glaciers and toxic mist basins.', ids: ['icy_bur', 'smoke'] },
        { name: 'OBSIDIAN PROTOCOL & CARTEL', desc: 'Vault war-machines, broadcast autocrats, and gilded financiers fueling the eastern front.', ids: ['demon', 'king_jan_un', 'jay_money'] }
      ];
      box.innerHTML = `<div class="wl-factions-grid">${groups.map((g) => `
        <div class="wl-fac-card">
          <div class="wl-fac-hdr">${g.name}</div>
          <div class="wl-fac-desc">${g.desc}</div>
          <div class="wl-fac-roster">${g.ids.map((id) => {
            const ch = champs.find((x) => x.id === id);
            if (!ch) return '';
            return `<button type="button" class="wl-rchip" data-wl-jump="${ch.id}" style="--rc:${ch.accent || '#f0be42'}"><img src="${portraitSrc(ch.id)}" alt="${ch.name}" onerror="this.style.display='none'"/><span>${ch.name}</span></button>`;
          }).join('')}</div>
        </div>`).join('')}</div>`;
    } else if (wlActiveTab === 'rivals') {
      const cards = champs.map((ch) => {
        const links = getChampionMentions(ch);
        return `<div class="wl-fac-card" style="border-color:${ch.accent || 'rgba(232,200,128,0.3)'}">
          <div class="wl-dos-hero" style="margin-bottom:8px;">
            <img src="${portraitSrc(ch.id)}" alt="${ch.name}" style="width:52px;height:52px;border-color:${ch.accent || '#f0be42'}" onerror="this.style.display='none'"/>
            <div><div class="wl-dos-name" style="font-size:1.05rem;">${ch.name}</div><div class="wl-dos-sub">${ch.motive || ch.role} &bull; ${ch.homeZone || ''}</div></div>
          </div>
          <div class="wl-dos-rivals">${links.map((o) => `<button type="button" class="wl-rchip" data-wl-jump="${o.id}" style="--rc:${o.accent || '#f0be42'}"><img src="${portraitSrc(o.id)}" alt="${o.name}" onerror="this.style.display='none'"/><span>${o.name}</span></button>`).join('')}</div>
        </div>`;
      }).join('');
      box.innerHTML = `<div class="wl-factions-grid">${cards}</div>`;
    } else {
      const links = getChampionMentions(active);
      const aPin = WL_MAP_PINS[active.id] || { x: 50, y: 50 };
      const linesSvg = links.map((o) => {
        const p = WL_MAP_PINS[o.id];
        if (!p) return '';
        return `<line x1="${aPin.x}%" y1="${aPin.y}%" x2="${p.x}%" y2="${p.y}%" stroke="${active.accent || '#fde047'}" stroke-width="2.2" stroke-dasharray="6 5" opacity="0.72" />`;
      }).join('');
      const pinsHtml = champs.map((ch) => {
        const p = WL_MAP_PINS[ch.id] || { x: 50, y: 50 };
        return `<button type="button" class="wl-pin ${ch.id === active.id ? 'active' : ''}" data-wl-pin="${ch.id}" style="left:${p.x}%;top:${p.y}%;--pin-col:${ch.accent || '#fde047'}" title="${ch.name} — ${ch.homeZone || ''}">
          <img src="${portraitSrc(ch.id)}" alt="${ch.name}" onerror="this.style.display='none'"/>
          <span>${ch.name}</span>
        </button>`;
      }).join('');
      box.innerHTML = `
        <div class="wl-atlas-layout">
          <div class="wl-valley-map">
            <svg class="wl-map-svg" viewBox="0 0 1000 562" preserveAspectRatio="none">
              <path d="M475,0 C515,120 460,210 500,281 C545,355 480,455 520,562 L575,562 C535,455 595,355 552,281 C512,210 568,120 530,0 Z" fill="rgba(42,188,214,0.42)" stroke="rgba(165,243,252,0.55)" stroke-width="3"/>
              <path d="M70,120 C240,85 760,85 930,120" fill="none" stroke="rgba(232,208,162,0.34)" stroke-width="22" stroke-linecap="round"/>
              <path d="M70,442 C240,478 760,478 930,442" fill="none" stroke="rgba(232,208,162,0.34)" stroke-width="22" stroke-linecap="round"/>
              <circle cx="88" cy="281" r="46" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="3"/>
              <circle cx="912" cy="281" r="46" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" stroke-width="3"/>
              <text x="88" y="286" text-anchor="middle" fill="#bae6fd" font-size="14" font-family="Oxanium, sans-serif" font-weight="700">BLUE</text>
              <text x="912" y="286" text-anchor="middle" fill="#fecdd3" font-size="14" font-family="Oxanium, sans-serif" font-weight="700">RED</text>
              <circle cx="515" cy="185" r="22" fill="rgba(192,132,252,0.24)" stroke="#c084fc" stroke-width="2"/>
              <text x="515" y="190" text-anchor="middle" fill="#e9d5ff" font-size="10" font-family="Oxanium, sans-serif">LEVIATHAN</text>
              <circle cx="515" cy="390" r="20" fill="rgba(103,232,249,0.24)" stroke="#67e8f9" stroke-width="2"/>
              <text x="515" y="394" text-anchor="middle" fill="#cffafe" font-size="10" font-family="Oxanium, sans-serif">WYRM</text>
            </svg>
            <svg class="wl-map-svg" style="z-index:2">${linesSvg}</svg>
            <div class="wl-map-badge">SOVEREIGN'S REACH &bull; THE FRACTURED RIVER VALLEY</div>
            <div class="wl-map-legend"><span><i style="color:#4ade80">&#9679;</i> Sunlit Glade</span><span><i style="color:#38bdf8">&#9679;</i> Abyssal River</span><span><i style="color:#f43f5e">&#9679;</i> Ash Highlands</span></div>
            ${pinsHtml}
          </div>
          <div class="wl-dossier" style="--d-accent:${active.accent || '#f0be42'}">
            <div class="wl-dos-hero">
              <img src="${portraitSrc(active.id)}" alt="${active.name}" onerror="this.style.display='none'"/>
              <div>
                <div class="wl-dos-name">${active.name}</div>
                <div class="wl-dos-sub">${active.title} &bull; ${active.motive || active.role}</div>
                <div class="wl-dos-zone">${active.homeZone || active.role}</div>
              </div>
            </div>
            <p class="wl-dos-lore">${active.lore || ''}</p>
            <div class="wl-dos-rivals-lbl">RIVALRY &amp; ALLIANCE LINKS (${links.length})</div>
            <div class="wl-dos-rivals">${links.map((o) => `<button type="button" class="wl-rchip" data-wl-pin="${o.id}" style="--rc:${o.accent || '#f0be42'}"><img src="${portraitSrc(o.id)}" alt="${o.name}" onerror="this.style.display='none'"/><span>${o.name}</span></button>`).join('')}</div>
            <button type="button" class="wl-dos-pick" data-wl-select="${active.id}">SELECT ${active.name.toUpperCase()} IN LOBBY</button>
          </div>
        </div>`;
    }

    box.querySelectorAll('[data-wl-pin]').forEach((btn) => {
      btn.addEventListener('click', () => { wlSelectedId = btn.dataset.wlPin; renderWorldLoreModal(); });
    });
    box.querySelectorAll('[data-wl-jump]').forEach((btn) => {
      btn.addEventListener('click', () => { wlSelectedId = btn.dataset.wlJump; wlActiveTab = 'atlas'; renderWorldLoreModal(); });
    });
    box.querySelectorAll('[data-wl-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectLobbyChampion(btn.dataset.wlSelect);
        document.getElementById('world-lore-modal')?.classList.add('hidden');
      });
    });
  }

  document.querySelectorAll('#wl-tabs .wl-tab').forEach((btn) => {
    btn.addEventListener('click', () => { wlActiveTab = btn.dataset.wltab || 'atlas'; renderWorldLoreModal(); });
  });
  document.getElementById('world-lore-btn')?.addEventListener('click', () => {
    wlSelectedId = selectedChampId || 'jb';
    renderWorldLoreModal();
    document.getElementById('world-lore-modal')?.classList.remove('hidden');
  });
  document.getElementById('world-lore-close-btn')?.addEventListener('click', () => {
    document.getElementById('world-lore-modal')?.classList.add('hidden');
  });

  function selectLobbyChampion(id) {
    const c = (window.CHAMPIONS || []).find((x) => x.id === id);
    if (!c) return;
    selectedChampId = c.id;
    applyChampionUITheme(c);
    document.querySelectorAll('.champ-card').forEach((el) => {
      el.classList.toggle('selected', el.dataset.champId === c.id);
    });
    if (window.ShiestyMP?.getState?.().room) window.ShiestyMP.updateSlot({ champId: c.id, lane: selectedRole });
    renderLobbyDetail(c);
  }

  function renderLobbyDetail(c) {
    const el = document.getElementById('lobby-champ-detail');
    if (!el || !c) return;
    const offPct = Math.min(100, Math.round((c.atkDmg / 64) * 78 + (c.atkRange > 135 ? 18 : 10)));
    const toughPct = Math.min(100, Math.round((c.hp / 1920) * 92));
    const mobPct = Math.min(100, Math.round(((c.speed - 170) / 96) * 88 + 12));
    const ccCount = ['q', 'w', 'e', 'r'].filter((k) => /stun|trap/i.test(c.abilities[k]?.cc || '')).length;
    const ctrlPct = Math.min(100, 28 + ccCount * 18);
    const rngPct = Math.min(100, Math.round((c.atkRange / 260) * 92 + 8));
    const abRows = ['q', 'w', 'e', 'r'].map((k) => `
      <div class="plaque-ab-row">
        <div class="plaque-ab-ico">${abImgHtml(c.id, k, c.abilities[k].name)}</div>
        <div class="plaque-ab-txt"><b>${k.toUpperCase()}: ${c.abilities[k].name}</b><small>${c.abilities[k].cc || ''}</small><span>${c.abilities[k].desc}</span></div>
      </div>`).join('');
    // Discover every rival/ally mentioned inside c.lore for clickable relationship pills!
    const loreLow = (c.lore || '').toLowerCase();
    const mentions = (window.CHAMPIONS || []).filter((other) => other.id !== c.id && loreLow.includes(other.name.toLowerCase()));
    const rivalPills = mentions.map((o) => `
      <button type="button" class="rival-pill" data-rival="${o.id}" style="--rv-accent:${o.accent || '#f0be42'}">
        <img src="${portraitSrc(o.id)}" alt="${o.name}" onerror="this.style.display='none'"/>
        <span><b>${o.name}</b><small>${o.motive || o.role}</small></span>
      </button>`).join('');
    el.style.setProperty('--hero-accent', c.accent || '#f0be42');
    el.innerHTML = `
      <div class="plaque-top">
        <img class="plaque-portrait" src="${portraitSrc(c.id)}" alt="${c.name}" onerror="this.style.display='none'"/>
        <div style="min-width:0;flex:1;">
          <div class="plaque-name-row">
            <div class="plaque-name">${c.name}</div>
            ${c.motive ? `<span class="motive-pill">${c.motive}</span>` : ''}
          </div>
          <div class="plaque-meta">${c.title} &bull; ${c.role}</div>
          ${c.homeZone ? `<div class="plaque-zone">${c.homeZone}</div>` : ''}
        </div>
      </div>
      <div class="stat-bars">
        <div class="sbar"><span>ATK</span><div class="sbar-trk"><i style="width:${offPct}%"></i></div><b>${c.atkDmg}</b></div>
        <div class="sbar"><span>HP</span><div class="sbar-trk"><i class="hp" style="width:${toughPct}%"></i></div><b>${c.hp}</b></div>
        <div class="sbar"><span>SPD</span><div class="sbar-trk"><i class="spd" style="width:${mobPct}%"></i></div><b>${c.speed}</b></div>
        <div class="sbar"><span>CTRL</span><div class="sbar-trk"><i class="ctrl" style="width:${ctrlPct}%"></i></div><b>${ccCount} CC</b></div>
        <div class="sbar"><span>RNG</span><div class="sbar-trk"><i class="rng" style="width:${rngPct}%"></i></div><b>${c.atkRange}</b></div>
      </div>
      <div class="plaque-tabs">
        <button type="button" class="ptab ${lobbyTab === 'abilities' ? 'active' : ''}" data-ptab="abilities">ABILITIES</button>
        <button type="button" class="ptab ${lobbyTab === 'lore' ? 'active' : ''}" data-ptab="lore">LORE &amp; RIVALS</button>
      </div>
      ${lobbyTab === 'abilities' ? `
        <div class="plaque-abilities">${abRows}</div>
        ${c.comboHint ? `<div class="plaque-combo-row">COMBO: ${c.comboHint}</div>` : ''}
      ` : `
        <div class="plaque-lore-tab">${c.lore || ''}</div>
        <div class="rivals-head">INTERTWINED RIVALS &amp; ALLIES (${mentions.length})</div>
        <div class="rivals-grid">${rivalPills}</div>
      `}`;
    el.querySelectorAll('[data-ptab]').forEach((btn) => {
      btn.addEventListener('click', () => { lobbyTab = btn.dataset.ptab; renderLobbyDetail(c); });
    });
    el.querySelectorAll('[data-rival]').forEach((btn) => {
      btn.addEventListener('click', () => selectLobbyChampion(btn.dataset.rival));
    });
  }

  const rosterGrid = document.getElementById('roster-grid');
  window.CHAMPIONS.forEach((c) => {
    const card = document.createElement('div');
    card.dataset.champId = c.id;
    card.className = 'champ-card' + (c.id === selectedChampId ? ' selected' : '');
    card.innerHTML = `
      <img src="${portraitSrc(c.id)}" alt="${c.name}" onerror="this.style.display='none'"/>
      <div class="champ-card-info">
        <div class="champ-name">${c.name}</div>
        <div class="champ-role-tag">${c.atkRange > 135 ? 'RANGED' : 'MELEE'}</div>
      </div>`;
    card.addEventListener('click', () => selectLobbyChampion(c.id));
    rosterGrid.appendChild(card);
  });
  renderLobbyDetail(window.CHAMPIONS.find((c) => c.id === selectedChampId) || window.CHAMPIONS[0]);

  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  window.addEventListener('resize', resize);
  resize();

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpAngle = (a, b, t) => {
    const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    return a + diff * Math.min(1, t);
  };
  const inBrush = (ent) => BRUSHES.some((b) => ent.x >= b.x && ent.x <= b.x + b.w && ent.y >= b.y && ent.y <= b.y + b.h);
  const pointInsideWall = (x, y, r = 10) => WALLS.some((w) => x > w.x - r && x < w.x + w.w + r && y > w.y - r && y < w.y + w.h + r);

  // Height-Aware Walkable Surface Query (smooth 14 hills + Tree Canopies + Turret Crowns + ALL World Props, Destructibles, Crates & Rocks!)
  function getSurfaceHeightAt(x, y, curZ = 0) {
    let h = MOBA && MOBA.sampleHillHeightWorld ? MOBA.sampleHillHeightWorld(x, y, WALLS) : 0;
    if (curZ >= 68) {
      for (const t of turrets) {
        if (t.hp > 0 && Math.hypot(x - t.x, y - t.y) <= t.r + 40) h = Math.max(h, 98);
      }
    }
    if (curZ >= 42 && window.WORLD_TREES) {
      for (const tr of window.WORLD_TREES) {
        if (tr.state && tr.state !== 'standing') continue;
        if (curZ >= (tr.zTop || 68) - 22 && Math.hypot(x - tr.x, y - tr.y) <= (tr.canopyR || 34) + 18) h = Math.max(h, tr.zTop || 68);
      }
    }
    if (curZ >= 12 && window.WORLD_ROCKS) {
      for (const rk of window.WORLD_ROCKS) {
        if (Math.hypot(x - rk.x, y - rk.y) <= (rk.r || 12) + 22) h = Math.max(h, rk.zTop || 24);
      }
    }
    if (curZ >= 10 && window.WORLD_PROPS) {
      for (const pr of window.WORLD_PROPS) {
        if (curZ >= Math.max(10, (pr.zTop || 28) - 22) && Math.hypot(x - pr.x, y - pr.y) <= (pr.landR || (pr.r || 18) + 18)) {
          h = Math.max(h, pr.zTop || 28);
        }
      }
    }
    if (curZ >= 14 && destructibles.length) {
      for (const dObj of destructibles) {
        if (dObj.blocksMovement && curZ >= Math.max(14, (dObj.height || 72) - 24) && Math.hypot(x - dObj.x, y - dObj.y) <= (dObj.r || 32) + 18) {
          h = Math.max(h, dObj.height || 72);
        }
      }
    }
    if (curZ >= 12 && crates.length) {
      for (const cr of crates) {
        if (cr.respawn <= 0 && cr.hp > 0 && Math.hypot(x - cr.x, y - cr.y) <= (cr.r || 18) + 16) {
          h = Math.max(h, 26);
        }
      }
    }
    return h;
  }

  function pushOutOfWalls(ent, r) {
    ent.x = clamp(ent.x, r + 24, WORLD.w - r - 24);
    ent.y = clamp(ent.y, r + 24, WORLD.h - r - 24);

    // Deep River Barrier: blocks walking AND jumping/vaulting over water unless Tidewalker Greaves are equipped!
    if (MOBA && ent.def && MOBA.pushOutOfRiver(ent, r)) {
      if (ent.moveTarget && MOBA.isInDeepWater(ent.moveTarget.x, ent.moveTarget.y)) {
        const slide = MOBA.getRiverBankSlideVector(ent, ent.moveTarget.x, ent.moveTarget.y);
        if (slide) ent.moveTarget = slide;
        else ent.moveTarget.x = ent.x;
      }
      if (ent.isPlayer && (ent.riverWarnCd || 0) <= 0) {
        ent.riverWarnCd = 2.4;
        addSfx(ent.x, ent.y - 36, 'DEEP RIVER! USE BRIDGE OR TIDEWALKER BOOTS', '#fde047', 14);
      }
    }

    const isDragonFlying = Boolean(ent.ascendRole === 'jungle' && (ent.ascendTimer || 0) > 0);
    if (isDragonFlying) return;

    // 3-pass smooth slide solver (standing tree trunks + fallen log capsules + sparse boulders — ALL 14 HILLS ARE WALKABLE!)
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      if (!ent.leapArc && window.WORLD_TREES) {
        for (const tr of window.WORLD_TREES) {
          if (tr.state === 'fallen') {
            if ((ent.z || 0) >= 16) continue;
            const ax = tr.x, ay = tr.y;
            const bx = ax + (tr.fallDirX || 1) * (tr.fallenLen || 70);
            const by = ay + (tr.fallDirY || 0) * (tr.fallenLen || 70);
            const abx = bx - ax, aby = by - ay;
            const l2 = abx * abx + aby * aby || 1;
            const t = clamp(((ent.x - ax) * abx + (ent.y - ay) * aby) / l2, 0, 1);
            const cx = ax + abx * t, cy = ay + aby * t;
            const dx = ent.x - cx, dy = ent.y - cy, d = Math.hypot(dx, dy);
            const minD = r + 10;
            if (d < minD) {
              if (d < 0.01) ent.y += minD;
              else { ent.x += (dx / d) * (minD - d); ent.y += (dy / d) * (minD - d); }
              moved = true;
            }
          } else if ((ent.z || 0) < (tr.zTop || 68) - 16) {
            const dx = ent.x - tr.x, dy = ent.y - tr.y;
            const d = Math.hypot(dx, dy);
            const minD = r + Math.min(13, tr.r || 12);
            if (d < minD) {
              if (d < 0.01) ent.x += minD;
              else { ent.x += (dx / d) * (minD - d); ent.y += (dy / d) * (minD - d); }
              moved = true;
            }
          }
        }
      }
      if (!ent.leapArc && (ent.z || 0) < 18 && window.WORLD_ROCKS) {
        for (const rk of window.WORLD_ROCKS) {
          const dx = ent.x - rk.x, dy = ent.y - rk.y;
          const d = Math.hypot(dx, dy);
          const minD = r + Math.min(12, rk.r || 12);
          if (d < minD) {
            if (d < 0.01) ent.x += minD;
            else { ent.x += (dx / d) * (minD - d); ent.y += (dy / d) * (minD - d); }
            moved = true;
          }
        }
      }
      // Solid collision against INTACT / CRACKED destructible barricades & pillars (breaching opens the path!)
      if (!ent.leapArc && destructibles.length) {
        for (let di = 0; di < destructibles.length; di++) {
          const dObj = destructibles[di];
          if (!dObj.blocksMovement || (ent.z || 0) >= (dObj.height || 72) * 0.72) continue;
          const dx = ent.x - dObj.x, dy = ent.y - dObj.y;
          const dd = Math.hypot(dx, dy);
          const minD = r + (dObj.r || 32);
          if (dd < minD) {
            if (dd < 0.01) ent.x += minD;
            else { ent.x += (dx / dd) * (minD - dd); ent.y += (dy / dd) * (minD - dd); }
            moved = true;
          }
        }
      }
      if (!moved) break;
    }
    ent.x = clamp(ent.x, r + 24, WORLD.w - r - 24);
    ent.y = clamp(ent.y, r + 24, WORLD.h - r - 24);
  }

  function moveWithWallSlide(ent, vx, vy, dt) {
    const startX = ent.x;
    ent.x += vx * dt; pushOutOfWalls(ent, ent.r);
    const blockedX = Math.abs(ent.x - startX) < Math.abs(vx * dt) * 0.25;
    ent.y += vy * dt; pushOutOfWalls(ent, ent.r);
    if (blockedX && Math.abs(vy) < 40 && (ent.z || 0) < 46) {
      const nudge = ent.y < MID_Y ? -1 : 1;
      ent.y += nudge * Math.hypot(vx, vy) * 0.65 * dt; pushOutOfWalls(ent, ent.r);
    }
  }

  function emitVFX(kind, x, y, opts = {}) {
    const life = opts.life || 0.65;
    vfxEvents.push({
      id: vfxSeq++, kind, x, y, z: opts.z || 0,
      tx: opts.tx !== undefined ? opts.tx : x,
      ty: opts.ty !== undefined ? opts.ty : y,
      angle: opts.angle || 0, r: opts.r || 110,
      color: opts.color || '#ffd700', life, maxLife: life
    });
  }

  function addSfx(x, y, text, color = '#ffd700', size = 18, style = null) {
    let kind = style;
    const str = String(text || '');
    if (!kind) {
      if (/\+\d+G|CS \+|CAMP \+|PLATE \+/.test(str)) kind = 'gold';
      else if (/\+\d+\s*HP/i.test(str)) kind = 'heal';
      else if (str.startsWith('-') && color === '#67e8f9') kind = 'magic';
      else if (str.startsWith('-') && color === '#ffffff') kind = 'true';
      else if (str.startsWith('-')) kind = size >= 18 ? 'crit' : 'phys';
      else if (/ELIMINAT|SHUTDOWN|SOVEREIGNTY|LEVEL|METEOR|SIEGE/.test(str)) kind = 'status';
      else kind = 'default';
    }
    const displayTxt = kind === 'gold' ? str.replace(/^CS\s+/i, '').replace(/G\b/i, 'g') : str;
    const life = kind === 'gold' ? 1.05 : (kind === 'status' ? 1.25 : 0.78);
    sfxPopups.push({
      x, y, text: displayTxt, color, size, kind,
      life, maxLife: life,
      vx: kind === 'phys' || kind === 'crit' || kind === 'magic' ? (Math.random() - 0.5) * 42 : 0,
      vy: kind === 'gold' ? -44 : -58
    });
  }

  function feedBadgeSvg(kind) {
    if (kind === 'kill') return '<svg viewBox="0 0 16 16"><path d="M2 13L11 4l1.5-1.5L14 2l-.5 1.5L12 5 3 14z" fill="currentColor"/><path d="M3 3l10 10" stroke="currentColor" stroke-width="1.6"/></svg>';
    if (kind === 'boss') return '<svg viewBox="0 0 16 16"><path d="M2 12L4 5l4 3 4-3 2 7H2z" fill="currentColor"/><circle cx="8" cy="4" r="1.4" fill="currentColor"/></svg>';
    if (kind === 'turret') return '<svg viewBox="0 0 16 16"><path d="M4 14V6h2V3h2v3h2V3h2v11H4z" fill="currentColor"/></svg>';
    if (kind === 'rally') return '<svg viewBox="0 0 16 16"><path d="M3 9V7l8-4v10L3 9zm9-4l2-1v8l-2-1V5z" fill="currentColor"/></svg>';
    return '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="4" fill="currentColor"/></svg>';
  }

  function buildFeedEntryEl(text, kind, teamCls, ts, compact = false) {
    const div = document.createElement('div');
    div.className = `feed-item hx-feed-card kind-${kind} team-${teamCls}${compact ? ' compact' : ''}`;
    div.innerHTML = `<span class="kf-ico">${feedBadgeSvg(kind)}</span><span class="kf-msg"></span><span class="kf-time">${ts}</span>`;
    div.querySelector('.kf-msg').textContent = text;
    return div;
  }

  function addFeed(text, kind = null, team = null) {
    const str = String(text || '');
    const inferredKind = kind || (/slew|slain|awakened|leviathan|wyrm|dragon/i.test(str) ? 'boss' : (/turret|seal|core/i.test(str) ? 'turret' : (/rallied/i.test(str) ? 'rally' : 'kill')));
    const inferredTeam = team || (/blue|allies/i.test(str) ? 'blue' : (/red|foe/i.test(str) ? 'red' : (inferredKind === 'boss' ? 'purple' : 'gold')));
    const ts = formatTime(time);

    // Top-Right Persistent Battle Log (auto-shown once events occur!)
    const kfBox = document.getElementById('kill-feed');
    if (kfBox) kfBox.classList.remove('hidden');
    const topList = document.getElementById('kill-feed-list') || document.getElementById('kill-feed');
    if (topList) {
      topList.prepend(buildFeedEntryEl(str, inferredKind, inferredTeam, ts, false));
      while (topList.children.length > 6) topList.lastElementChild.remove();
    }
    // Bottom-Right Recent Kill & Objective Feed above Minimap (STAYS — latest 3!)
    const botFeed = document.getElementById('bottom-kill-feed');
    if (botFeed) {
      botFeed.prepend(buildFeedEntryEl(str, inferredKind, inferredTeam, ts, true));
      while (botFeed.children.length > 3) botFeed.lastElementChild.remove();
    }
  }

  function spawnParticles(x, y, color, count = 8, speed = 175) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.3 + Math.random() * 0.9);
      particles.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, color, size: 3 + Math.random() * 5, life: 0.28 + Math.random() * 0.34, maxLife: 0.62 });
    }
  }

  function triggerCutIn(title, sub, color, champId = null, isUlt = false) {
    cutIn = { title, sub, color, isUlt, life: isUlt ? 1.85 : 2.3, maxLife: isUlt ? 1.85 : 2.3 };
    const el = document.getElementById('event-banner');
    const tEl = document.getElementById('event-banner-title');
    const sEl = document.getElementById('event-banner-sub');
    const pEl = document.getElementById('event-banner-portrait');
    if (el && tEl && sEl) {
      tEl.textContent = title;
      sEl.textContent = sub;
      el.style.setProperty('--eb-accent', color || '#c8aa6e');
      el.classList.toggle('smash-ult', Boolean(isUlt));
      if (pEl) {
        if (isUlt && champId) { pEl.src = portraitSrc(champId); pEl.classList.remove('hidden'); }
        else { pEl.classList.add('hidden'); }
      }
      el.classList.remove('hidden', 'anim');
      void el.offsetWidth;
      el.classList.add('anim');
    }
  }

  // ============================================================================
  // PARKOUR / JUMP / TURRET & CLIFF VAULT (SPACE KEY!)
  // ============================================================================
  function consumeParkourCooldown(c, forceEvenIfUnlimited = false) {
    if (!c) return;
    if (forceEvenIfUnlimited || (c.lvl || 1) < 13) {
      c.cds.parkour = Math.max(c.cds.parkour || 0, 30.0);
    }
    c.parkourChain = 0;
    c.lastPerchKey = null;
    c.parkourUsedThisChain = false;
  }

  function triggerParkourEnemyDive(c, foe) {
    if (!c || !foe) return;
    cancelShrineTeleport(c);
    const flyDist = Math.hypot(foe.x - c.x, foe.y - c.y);
    const dur = clamp(flyDist / 1080, 0.20, 0.36);
    emitVFX('tree_leap', c.x, c.y, { z: c.z || 0, angle: Math.atan2(foe.y - c.y, foe.x - c.x), life: 0.34 });
    c.leapArc = {
      sx: c.x, sy: c.y, sz: c.z || 0,
      tx: foe.x, ty: foe.y, tz: foe.groundZ || 0,
      t: 0, dur, kind: 'enemy_grapple', targetRef: foe, peakBoost: 68
    };
    c.cds.jump = 0.35;
    c.dodgeIframe = Math.max(c.dodgeIframe || 0, 0.32);
    c.angle = Math.atan2(foe.y - c.y, foe.x - c.x);
    c.moveTarget = null;
    c.attackTarget = foe;
    if (c.isPlayer && window.SFX) window.SFX.vault();
    if (c.isPlayer) addSfx(c.x, c.y - 44, 'GRAPPLE DIVE!', '#38bdf8', 17, 'status');
  }

  function nearParkourLedge(c) {
    return WALLS.some((w) => c.x > w.x - 58 && c.x < w.x + w.w + 58 && c.y > w.y - 58 && c.y < w.y + w.h + 58);
  }

  function getExtraParkourProps() {
    const out = window.WORLD_PROPS ? window.WORLD_PROPS.slice() : [];
    for (let i = 0; i < destructibles.length; i++) {
      const d = destructibles[i];
      if (d && d.blocksMovement) {
        out.push({ key: `dest_${d.id}`, x: d.x, y: d.y, zTop: d.height || 72, kind: 'barricade' });
      }
    }
    for (let i = 0; i < crates.length; i++) {
      const cr = crates[i];
      if (cr && cr.respawn <= 0 && cr.hp > 0) {
        out.push({ key: `crate_${cr.id}`, x: cr.x, y: cr.y, zTop: 26, kind: 'crate' });
      }
    }
    return out;
  }
  function findParkourTarget(c, aimX, aimY) {
    if (!MOBA || !c) return null;
    return MOBA.findNextParkourPerch(
      c, aimX, aimY,
      window.WORLD_TREES || [], WALLS, window.WORLD_ROCKS || [], turrets,
      c.lastPerchKey, getExtraParkourProps()
    );
  }

  function triggerJumpOrParkour(c, aimX = undefined, aimY = undefined) {
    if (!c || c.respawn > 0 || c.stun > 0) return;
    if ((c.trapped || 0) > 0) { if (c.isPlayer) addSfx(c.x, c.y - 36, 'TRAPPED!', '#4ade80', 15); return; }

    // Instant Parkour Chain Buffer! Pressing SPACE in final 45% of a leap queues immediate next hop with ZERO pause!
    if (c.leapArc) {
      const lp = c.leapArc.t / Math.max(0.05, c.leapArc.dur);
      if (lp >= 0.55 && c.leapArc.kind !== 'super_slam' && c.leapArc.kind !== 'enemy_grapple') {
        c.parkourChainBuffered = { x: aimX ?? mouse.worldX, y: aimY ?? mouse.worldY };
      }
      return;
    }
    if ((c.perchLandLock || 0) > 0) return;

    // Allow SPACE to cancel auto-attack windup & close slow-mo perch decision window cleanly!
    c.windupTimer = 0;
    c.perchDecisionTimer = 0;

    // Turret Sky-Launch SUPER JUMP! EXCLUSIVELY from live towers, ALWAYS consumes ALL remaining jumps & locks parkour for 30s (even at LV 13+)!
    const onLiveTurret = (c.groundZ || 0) >= 90 && (c.perchedKind === 'turret' || turrets.some((t) => t.hp > 0 && Math.hypot(c.x - t.x, c.y - t.y) <= t.r + 44));
    if (onLiveTurret && !c.leapArc) {
      if ((c.cds.parkour || 0) > 0) {
        c.groundZ = 0;
        c.vz = 320;
        if (c.isPlayer) addSfx(c.x, c.y - 52, `SUPER JUMP CD ${Math.ceil(c.cds.parkour)}s`, '#fbbf24', 18, 'status');
        return;
      }
      const wantX = aimX ?? mouse.worldX, wantY = aimY ?? mouse.worldY;
      // Optional aim-lock onto nearby enemy champion for satisfying Super-Jump Knock-Up Slam!
      let slamTarget = null, bestSd = 195;
      for (const f of getDamageableTargets(c.team)) {
        if (!f.def || f.hp <= 0 || f.respawn > 0) continue;
        const dc = Math.hypot(f.x - wantX, f.y - wantY);
        if (dc < bestSd && dist(c, f) <= 520) { bestSd = dc; slamTarget = f; }
      }
      const ang = slamTarget ? Math.atan2(slamTarget.y - c.y, slamTarget.x - c.x) : Math.atan2(wantY - c.y, wantX - c.x);
      const launchDist = slamTarget ? Math.min(460, dist(c, slamTarget)) : 230;
      cancelShrineTeleport(c);
      c.vz = 920;
      c.superJumpSlam = true;
      c.jumpCount = c.maxJumps || 1;
      c.parkourChain = 0;
      c.lastPerchKey = null;
      c.parkourUsedThisChain = false;
      c.cds.parkour = 30.0; // Always triggers 30s CD even when LV 13+ unlimited!
      c.cds.jump = 0.6;
      c.dodgeIframe = 0.55;
      c.groundZ = 0;
      c.leapArc = {
        sx: c.x, sy: c.y, sz: c.z || 98,
        tx: clamp(c.x + Math.cos(ang) * launchDist, 60, WORLD.w - 60),
        ty: clamp(c.y + Math.sin(ang) * launchDist, 60, WORLD.h - 60),
        tz: 0, t: 0, dur: 0.66, kind: 'super_slam', targetRef: slamTarget || null, peakBoost: 155
      };
      emitVFX('combo_finisher', c.x, c.y, { z: 98, r: 105, color: 0xfde047, life: 0.45 });
      if (c.isPlayer && window.SFX) window.SFX.vault();
      if (c.isPlayer) addSfx(c.x, c.y - 54, slamTarget ? 'SUPER SLAM INCOMING!' : 'SUPER JUMP! (30s CD)', '#fde047', 20, 'status');
      return;
    }

    const maxChain = MOBA ? MOBA.getMaxParkourChain(c.lvl || 1, c.equippedBootsId === 'skyhopper_boots') : 3;
    const isUnlimited = !Number.isFinite(maxChain);
    const inActiveChain = Boolean(c.parkourUsedThisChain) && ((c.groundZ || 0) >= 18 || (c.parkourChain || 0) > 0);

    // Parkour-onto-Enemy GRAPPLE DIVE ATTACK! Catch & SLOW an enemy from any parkour perch (jump 1/2/3+!)
    if (inActiveChain && (c.cds.jump || 0) <= 0) {
      const wantX = aimX ?? mouse.worldX, wantY = aimY ?? mouse.worldY;
      let diveFoe = null, bestFd = 175;
      for (const f of getDamageableTargets(c.team)) {
        if (!f.def || f.hp <= 0 || f.respawn > 0) continue;
        const dc = Math.hypot(f.x - wantX, f.y - wantY);
        if (dc < bestFd && dist(c, f) <= 460 && dist(c, f) >= 48) { bestFd = dc; diveFoe = f; }
      }
      if (diveFoe) {
        triggerParkourEnemyDive(c, diveFoe);
        return;
      }
    }

    // Level-Scaled All-Object Parkour (3 -> 5 -> 8 -> UNLIMITED; 30s CD strictly enforced whenever cds.parkour > 0!)
    const canStartOrContinueParkour = inActiveChain || (c.cds.parkour || 0) <= 0;
    if (MOBA && canStartOrContinueParkour && (c.parkourChain || 0) < maxChain && (c.cds.jump || 0) <= 0) {
      const perch = findParkourTarget(c, aimX ?? mouse.worldX, aimY ?? mouse.worldY);
      if (perch) {
        cancelShrineTeleport(c);
        const flyDist = Math.hypot(perch.x - c.x, perch.y - c.y);
        const dur = clamp(flyDist / 920, 0.24, 0.42);
        emitVFX('tree_leap', c.x, c.y, { z: c.z || 0, angle: Math.atan2(perch.y - c.y, perch.x - c.x), life: 0.42 });
        c.leapArc = { sx: c.x, sy: c.y, sz: c.z || 0, tx: perch.x, ty: perch.y, tz: perch.zTop, t: 0, dur, perchKey: perch.key, kind: perch.kind };
        c.parkourChain = (c.parkourChain || 0) + 1;
        c.parkourUsedThisChain = true;
        c.lastPerchKey = perch.key;
        c.cds.jump = 0.38;
        c.dodgeIframe = Math.max(c.dodgeIframe || 0, 0.26);
        c.angle = Math.atan2(perch.y - c.y, perch.x - c.x);
        c.moveTarget = null;
        if (c.isPlayer && window.SFX) window.SFX.vault();
        if (c.isPlayer) {
          const capLabel = isUnlimited ? '∞' : maxChain;
          const kindLabels = {
            tree: 'TREE HOP', turret: 'TURRET CLIMB', cliff: 'HILL VAULT',
            statue: 'STATUE VAULT', wall: 'WALL VAULT', gate: 'WALL VAULT',
            arch: 'WALL VAULT', tower: 'WALL VAULT', barricade: 'BARRICADE HOP',
            boulder: 'BOULDER HOP', rock: 'BOULDER HOP', shrine: 'SHRINE VAULT',
            fountain: 'SHRINE VAULT', nexus: 'SHRINE VAULT', obelisk: 'SHRINE VAULT'
          };
          addSfx(c.x, c.y - 42, `${kindLabels[perch.kind] || 'PARKOUR'} ${c.parkourChain}/${capLabel}!`, '#4ade80', 16, 'status');
        }
        return;
      }
    } else if (c.isPlayer && !inActiveChain && (c.cds.parkour || 0) > 0 && (c.jumpWarnCd || 0) <= 0) {
      const checkPerch = findParkourTarget(c, aimX ?? mouse.worldX, aimY ?? mouse.worldY);
      if (checkPerch) {
        c.jumpWarnCd = 1.6;
        addSfx(c.x, c.y - 46, `PARKOUR CD ${Math.ceil(c.cds.parkour)}s`, '#fbbf24', 18, 'status');
      }
    }

    const bonusJump = c.jumpBoost || 0;
    const onGround = (c.z || 0) <= (c.groundZ || 0) + 5;
    const ledge = nearParkourLedge(c);

    if (onGround) {
      if ((c.cds.jump || 0) > 0) return;
      cancelShrineTeleport(c);
      c.jumpCount = 1;
      c.cds.jump = 0.85;
      c.dodgeIframe = Math.max(c.dodgeIframe || 0, 0.20);
      if (ledge && (c.cds.parkour || 0) <= 0) {
        c.vz = 560 + bonusJump;
        c.vaultSpin = 1.0;
        const ang = c.angle || 0;
        c.x += Math.cos(ang) * 56; c.y += Math.sin(ang) * 56;
        if (c.isPlayer && window.SFX) window.SFX.vault();
        addSfx(c.x, c.y - 38, 'PARKOUR VAULT!', '#fde047', 19, 'status');
      } else if ((c.groundZ || 0) >= 18) {
        // Perch dismount leap forward toward cursor when no next perch is in range
        const ang = Math.atan2((aimY ?? mouse.worldY) - c.y, (aimX ?? mouse.worldX) - c.x);
        c.angle = ang;
        c.x += Math.cos(ang) * 46;
        c.y += Math.sin(ang) * 46;
        pushOutOfWalls(c, c.r);
        c.vz = 380;
        if (c.isPlayer && window.SFX) window.SFX.jump();
      } else {
        // Crisp normal ground hop (peak ~63u — clears low boulders/logs/crates, NEVER bypasses turret-climb cooldown!)
        c.vz = 380;
        if (c.isPlayer && window.SFX) window.SFX.jump();
      }
      emitVFX('parkour_land', c.x, c.y, { z: c.groundZ || 0, life: 0.32 });
    } else if ((c.jumpCount || 0) < (c.maxJumps || 1) && (ledge || c.z < 145)) {
      // Mid-air Double-Jump — UNLOCKED BY SKYHOPPER GREAVES!
      c.jumpCount = (c.jumpCount || 1) + 1;
      c.vz = 540 + bonusJump;
      c.vaultSpin = 1.0;
      c.dodgeIframe = Math.max(c.dodgeIframe || 0, 0.22);
      const ang = c.angle || 0;
      c.x += Math.cos(ang) * 54; c.y += Math.sin(ang) * 54;
      if (c.isPlayer && window.SFX) window.SFX.doubleJump ? window.SFX.doubleJump() : window.SFX.vault();
      emitVFX('double_jump', c.x, c.y, { z: c.z || 0, life: 0.48 });
      addSfx(c.x, c.y - 44, 'AIR DOUBLE-JUMP!', '#38bdf8', 16);
    } else if (c.isPlayer && (c.maxJumps || 1) < 2 && (c.jumpWarnCd || 0) <= 0) {
      c.jumpWarnCd = 2.4;
      addSfx(c.x, c.y - 42, 'EQUIP SKYHOPPER BOOTS FOR 2× JUMP!', '#fde047', 13);
    }
  }

  // Pre-render rich Dota/League Tactical Minimap (264x152) ONCE on match start!
  const MM_W = 264, MM_H = 152;
  function buildMinimapBg() {
    const mw = MM_W, mh = MM_H;
    const oc = document.createElement('canvas'); oc.width = mw; oc.height = mh;
    const mctx = oc.getContext('2d');
    const sxm = mw / WORLD.w, sym = mh / WORLD.h;
    // Shaded Radiant forest vs Dire obsidian highlands
    const gRad = mctx.createLinearGradient(0, 0, mw * 0.5, mh);
    gRad.addColorStop(0, '#1c4020'); gRad.addColorStop(0.5, '#2b5e26'); gRad.addColorStop(1, '#19381d');
    mctx.fillStyle = gRad; mctx.fillRect(0, 0, mw / 2, mh);
    const gDire = mctx.createLinearGradient(mw * 0.5, 0, mw, mh);
    gDire.addColorStop(0, '#2a1f2d'); gDire.addColorStop(0.5, '#3b2530'); gDire.addColorStop(1, '#1d1420');
    mctx.fillStyle = gDire; mctx.fillRect(mw / 2, 0, mw / 2, mh);
    // Glowing cerulean river corridor
    const gRiv = mctx.createLinearGradient(mw * 0.475, 0, mw * 0.525, 0);
    gRiv.addColorStop(0, '#0e4c6b'); gRiv.addColorStop(0.5, '#22a6d4'); gRiv.addColorStop(1, '#0e4c6b');
    mctx.fillStyle = gRiv; mctx.fillRect(mw * 0.476, 0, mw * 0.048, mh);
    // Connected Citadel Sanctuary Base Courtyards + Fountains
    mctx.fillStyle = '#334155';
    mctx.fillRect(0, 460 * sym, 640 * sxm, 2680 * sym);
    mctx.fillRect((WORLD.w - 640) * sxm, 460 * sym, 640 * sxm, 2680 * sym);
    mctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    mctx.beginPath(); mctx.arc(145 * sxm, MID_Y * sym, 220 * sxm, 0, Math.PI * 2); mctx.fill();
    mctx.fillStyle = 'rgba(248, 113, 113, 0.35)';
    mctx.beginPath(); mctx.arc((WORLD.w - 145) * sxm, MID_Y * sym, 220 * sxm, 0, Math.PI * 2); mctx.fill();
    // Stone lanes with subtle curbs
    mctx.fillStyle = '#475569';
    mctx.fillRect(10, TOP_Y * sym - 5, mw - 20, 10);
    mctx.fillRect(10, BOT_Y * sym - 5, mw - 20, 10);
    mctx.fillStyle = '#cbd5e1';
    mctx.fillRect(10, TOP_Y * sym - 3, mw - 20, 6);
    mctx.fillRect(10, BOT_Y * sym - 3, mw - 20, 6);
    // Smooth quadratic-curved winding jungle paths on minimap!
    mctx.strokeStyle = 'rgba(202, 168, 102, 0.78)'; mctx.lineWidth = 2.4; mctx.lineCap = 'round'; mctx.lineJoin = 'round';
    JUNGLE_TRAILS.forEach((tr) => {
      const p = tr.pts;
      if (!p || p.length < 2) return;
      mctx.beginPath();
      mctx.moveTo(p[0][0] * sxm, p[0][1] * sym);
      for (let i = 1; i < p.length - 1; i++) {
        const mx = ((p[i][0] + p[i + 1][0]) * 0.5) * sxm;
        const my = ((p[i][1] + p[i + 1][1]) * 0.5) * sym;
        mctx.quadraticCurveTo(p[i][0] * sxm, p[i][1] * sym, mx, my);
      }
      mctx.lineTo(p[p.length - 1][0] * sxm, p[p.length - 1][1] * sym);
      mctx.stroke();
    });
    // Bridges, Docks & Boss Sanctuary Runes
    mctx.fillStyle = '#e2e8f0';
    mctx.fillRect(mw * 0.468, TOP_Y * sym - 5.5, mw * 0.064, 11);
    mctx.fillRect(mw * 0.468, BOT_Y * sym - 5.5, mw * 0.064, 11);
    mctx.fillStyle = 'rgba(147, 51, 234, 0.65)';
    mctx.beginPath(); mctx.arc(3200 * sxm, 1140 * sym, 220 * sxm, 0, Math.PI * 2); mctx.fill();
    mctx.strokeStyle = '#e879f9'; mctx.lineWidth = 1.2; mctx.stroke();
    mctx.fillStyle = 'rgba(217, 119, 6, 0.65)';
    mctx.beginPath(); mctx.arc(3200 * sxm, 2480 * sym, 195 * sxm, 0, Math.PI * 2); mctx.fill();
    mctx.strokeStyle = '#fde047'; mctx.lineWidth = 1.2; mctx.stroke();
    // Cliff plateaus with dark outline
    WALLS.forEach((w) => {
      mctx.fillStyle = '#0f172a'; mctx.fillRect(w.x * sxm - 0.5, w.y * sym - 0.5, w.w * sxm + 1, w.h * sym + 1);
      mctx.fillStyle = w.x < WORLD.w / 2 ? '#1e3523' : '#261b26';
      mctx.fillRect(w.x * sxm, w.y * sym, w.w * sxm, w.h * sym);
    });
    minimapBg = oc;
  }

  function createChamp(def, team, isPlayer, x, y, roleTag = 'top') {
    const startAngle = team === 'blue' ? 0 : Math.PI;
    return {
      id: `${team}_${def.id}_${Math.random().toString(36).slice(2, 6)}`,
      def, team, isPlayer, x, y, roleTag,
      z: 0, vz: 0, groundZ: 0, jumpCount: 0, vaultSpin: 0, airCastTimer: 0, landSquash: 0, hitFlash: 0,
      angle: startAngle, visualAngle: startAngle,
      r: def.style === 'grandpa' ? 17 : 22,
      hp: def.hp, displayHp: def.hp, maxHp: def.hp, shield: 0,
      // Gradual Lv 1 -> 18 Skill Progression + Dota Talent Tiers (Lv 5/10/15)!
      lvl: 1, xp: 0, xpToNext: 150, skillPoints: 1,
      abRank: { q: 0, w: 0, e: 0, r: 0 },
      talentTiersClaimed: 0, pendingTalents: [], pickedTalents: [],
      gold: 500, kills: 0, deaths: 0, assists: 0, cs: 0, dmgDealt: 0, dmgTaken: 0, healingDone: 0, ccLanded: 0, comboFinishers: 0, perfectDodges: 0, turretDmg: 0, killStreak: 0,
      parkourChain: 0, lastPerchKey: null, parkourUsedThisChain: false, superJumpSlam: false, leapArc: null, dodgeIframe: 0, counterWindow: 0, scorchBoost: 0, comboState: null,
      perchLandLock: 0, perchDecisionTimer: 0, perchDecisionMax: 1.65, perchStealthReveal: 0, perchedKind: null,
      holdPosition: false, lastKilledBy: null, lastRespawnMax: 10,
      dmgMult: 1.0, speedMult: 1.0, cdMult: 0.94, lifesteal: 0,
      inventory: [],
      itemBonuses: { dmgMult: 0, speedMult: 0, cdFactor: 1, maxHp: 0, lifesteal: 0 },
      autoBonusMult: 0, abilityBonusMult: 0, dmgReduction: 0, spellDmgReduction: 0, execLowHpBonus: 0,
      frostSlowDur: 0, cleaveSplash: 0, cleaveRange: 95, voidBurnDps: 0,
      critChance: 0, armorPen: 0, magicPen: 0, hasSpellblade: false, hasGrievous: false,
      spellbladeTimer: 0, grievousTimer: 0,
      hasKingAegis: false, aegisCd: 0, dashCdFactor: 1, jumpBoost: 0, bonusRange: 0,
      maxJumps: 1, canWalkWater: false, onWater: false, waterRippleCd: 0, riverWarnCd: 0, jumpWarnCd: 0,
      soloWarnCd: 0, siegeHits: 0, lastHitPeakZ: 0,
      deathAnim: 0, plungeWindow: 0, kiteBoost: 0, dodgeCd: 0,
      tenacity: 0, atkSpdMult: 1.0, bonusArmor: 0, bonusMr: 0, airStrikeBonus: 0, equippedBootsId: null,
      hpRegen: 0, healPower: 0, hasHeartbloom: false, heartbloomCd: 0,
      ascendTimer: 0, ascendRole: null, windstrideTimer: 0, trapProcCd: 0,
      bufferedCast: null, animAction: null, animTimer: 0, animMax: 0.3, recentAttackers: new Map(),
      blueBuff: 0, redBuff: 0, baronBuff: 0,
      burnTimer: 0, burnTick: 0, burnDps: 0, burnOwner: null,
      aiShopTimer: 12 + Math.random() * 5,
      crateBonus: 0, autoCount: 0,
      cds: { q: 0, w: 0, e: 0, r: 0, d: 0, f: 0, ward: 0, g: 0, t: 0, atk: 0, jump: 0, parkour: 0 },
      windupTimer: 0, windupTarget: null,
      moveTarget: null, attackTarget: null, hoverTarget: null, attackMove: false,
      tpTimer: 0, tpShrineId: null, tpCooldown: 0, tpCancelGrace: 0,
      soulStreak: 0, soulStreakTimer: 0, soulHaste: 0,
      respawn: 0, stun: 0, trapped: 0, slow: 0, invis: 0, overdrive: 0,
      ledgerMark: 0, brittle: 0, brittleDist: 0,
      trail: [], smearTimer: 0, smearAngle: 0,
      lane: roleTag === 'bot' ? BOT_Y : TOP_Y,
      aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
      aiStrafeTimer: 0.5 + Math.random() * 0.7
    };
  }

  function startMatchNow(mpConfig = null) {
    activeMP = (mpConfig && mpConfig.roomCode) ? mpConfig : null;
    peerHeroTargets.clear();
    time = 0; waveCount = 0; waveTimer = 2.0; blueKills = 0; redKills = 0; blueSeals = 0; redSeals = 0;
    firstBloodDone = false; hitStop = 0; hitSlowMo = 0; hitSlowScale = 1.0; cutIn = null; bossRallyTarget = null; bossRallyTimer = 0;
    scoreboardOpen = false; turretWarnCooldown = 0; cameraZoom = 1.0;
    champions = []; minions = []; turrets = []; cores = []; crates = []; jungleBosses = []; soulOrbs = [];
    destructibles = []; debrisChunks = []; dustVeils = [];
    orbs = []; projectiles = []; zones = []; particles = []; castFootprints = [];
    sfxPopups = []; clickRipples = []; effigies = []; vfxEvents = []; wards = [];
    const kfList = document.getElementById('kill-feed-list'); if (kfList) kfList.innerHTML = '';
    document.getElementById('kill-feed')?.classList.add('hidden');
    const bkf = document.getElementById('bottom-kill-feed'); if (bkf) bkf.innerHTML = '';
    document.getElementById('event-banner')?.classList.add('hidden');
    buildMinimapBg();

    const myDef = window.CHAMPIONS.find((c) => c.id === selectedChampId) || window.CHAMPIONS[0];
    // Bidirectional Random Team Spawn (Blue OR Red Sanctuary — full multiplayer-ready side parity!)
    const sideParam = new URLSearchParams(window.location.search).get('side');
    const mpHumans = activeMP && Array.isArray(activeMP.humans) ? activeMP.humans : [];
    const myMP = mpHumans.find((h) => h.id === activeMP?.clientId) || null;
    const playerTeam = myMP ? myMP.team : ((sideParam === 'red' || sideParam === 'blue') ? sideParam : (Math.random() < 0.5 ? 'blue' : 'red'));
    const enemyTeam = playerTeam === 'blue' ? 'red' : 'blue';
    const isBlueSide = playerTeam === 'blue';
    window.__playerTeam = playerTeam;
    // Open Universal Jungle — 2 Champions Per Lane (4v4: 2 Top, 2 Bot, ZERO forced jungle role!)
    const playerLane = myMP ? (myMP.lane === 'bot' ? 'bot' : 'top') : (selectedRole === 'bot' ? 'bot' : 'top');
    const otherLane = playerLane === 'top' ? 'bot' : 'top';
    const pSpawnY = playerLane === 'top' ? MID_Y - 75 : MID_Y + 75;
    const pX = (off) => (isBlueSide ? off : WORLD.w - off);
    const eX = (off) => (isBlueSide ? WORLD.w - off : off);
    const localDef = myMP ? (window.CHAMPIONS.find((c) => c.id === myMP.champId) || myDef) : myDef;
    player = createChamp(localDef, playerTeam, true, pX(165), pSpawnY, playerLane);
    player.displayName = myMP?.displayName || window.ShiestySupabase?.getState?.().displayName || localDef.name;
    champions.push(player);

    const usedIds = new Set([localDef.id]);
    const slotCounters = { blue_top: playerTeam === 'blue' && playerLane === 'top' ? 1 : 0, blue_bot: playerTeam === 'blue' && playerLane === 'bot' ? 1 : 0, red_top: playerTeam === 'red' && playerLane === 'top' ? 1 : 0, red_bot: playerTeam === 'red' && playerLane === 'bot' ? 1 : 0 };
    const slotPos = (team, lane, idx) => {
      const baseX = team === 'blue' ? 165 : WORLD.w - 165;
      const dx = team === 'blue' ? idx * 52 : -idx * 52;
      const by = lane === 'top' ? MID_Y - 75 - idx * 36 : MID_Y + 75 + idx * 36;
      return { x: baseX + dx, y: by };
    };
    mpHumans.forEach((h) => {
      if (myMP && h.id === myMP.id) return;
      const hDef = window.CHAMPIONS.find((c) => c.id === h.champId) || window.CHAMPIONS[0];
      const hTeam = h.team === 'red' ? 'red' : 'blue';
      const hLane = h.lane === 'bot' ? 'bot' : 'top';
      const sk = `${hTeam}_${hLane}`;
      const pos = slotPos(hTeam, hLane, slotCounters[sk]++);
      const peerChamp = createChamp(hDef, hTeam, false, pos.x, pos.y, hLane);
      peerChamp.remoteClientId = h.id;
      peerChamp.displayName = h.displayName || hDef.name;
      champions.push(peerChamp);
      usedIds.add(hDef.id);
    });
    // Deterministic Mulberry32 shuffle seeded by matchSeed so all MP clients spawn identical 8 champions/teams/lanes!
    let _seed = (activeMP && Number.isFinite(activeMP.matchSeed)) ? (activeMP.matchSeed >>> 0) : Math.floor(Math.random() * 4294967295);
    const nextRand = () => {
      _seed = (_seed + 0x6D2B79F5) >>> 0;
      let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const seriousOthers = window.CHAMPIONS.filter((c) => !usedIds.has(c.id) && !c.isJoke).sort((a, b) => a.id.localeCompare(b.id));
    for (let i = seriousOthers.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand() * (i + 1));
      [seriousOthers[i], seriousOthers[j]] = [seriousOthers[j], seriousOthers[i]];
    }
    let botCursor = 0;
    [['blue', 'top'], ['blue', 'bot'], ['red', 'top'], ['red', 'bot']].forEach(([tm, ln]) => {
      const sk = `${tm}_${ln}`;
      while (slotCounters[sk] < 2) {
        const bDef = seriousOthers[botCursor++ % seriousOthers.length] || window.CHAMPIONS[0];
        const pos = slotPos(tm, ln, slotCounters[sk]++);
        champions.push(createChamp(bDef, tm, false, pos.x, pos.y, ln));
      }
    });

    cores.push(
      { team: 'blue', x: 330, y: MID_Y, r: 58, hp: 12000, maxHp: 12000 },
      { team: 'red', x: WORLD.w - 330, y: MID_Y, r: 58, hp: 12000, maxHp: 12000 }
    );

    turrets.push(
      { team: 'blue', lane: TOP_Y, tier: 'outer', plates: 4, x: 2420, y: TOP_Y, r: 30, hp: 6400, maxHp: 6400, atkCd: 0, range: 335, target: null },
      { team: 'blue', lane: TOP_Y, tier: 'inner', plates: 4, x: 1460, y: TOP_Y, r: 30, hp: 7400, maxHp: 7400, atkCd: 0, range: 335, target: null },
      { team: 'blue', lane: TOP_Y, tier: 'inhib', plates: 0, x: 680, y: TOP_Y, r: 32, hp: 5600, maxHp: 5600, atkCd: 0, range: 315, target: null },
      { team: 'blue', lane: BOT_Y, tier: 'outer', plates: 4, x: 2420, y: BOT_Y, r: 30, hp: 6400, maxHp: 6400, atkCd: 0, range: 335, target: null },
      { team: 'blue', lane: BOT_Y, tier: 'inner', plates: 4, x: 1460, y: BOT_Y, r: 30, hp: 7400, maxHp: 7400, atkCd: 0, range: 335, target: null },
      { team: 'blue', lane: BOT_Y, tier: 'inhib', plates: 0, x: 680, y: BOT_Y, r: 32, hp: 5600, maxHp: 5600, atkCd: 0, range: 315, target: null },
      { team: 'red', lane: TOP_Y, tier: 'outer', plates: 4, x: WORLD.w - 2420, y: TOP_Y, r: 30, hp: 6400, maxHp: 6400, atkCd: 0, range: 335, target: null },
      { team: 'red', lane: TOP_Y, tier: 'inner', plates: 4, x: WORLD.w - 1460, y: TOP_Y, r: 30, hp: 7400, maxHp: 7400, atkCd: 0, range: 335, target: null },
      { team: 'red', lane: TOP_Y, tier: 'inhib', plates: 0, x: WORLD.w - 680, y: TOP_Y, r: 32, hp: 5600, maxHp: 5600, atkCd: 0, range: 315, target: null },
      { team: 'red', lane: BOT_Y, tier: 'outer', plates: 4, x: WORLD.w - 2420, y: BOT_Y, r: 30, hp: 6400, maxHp: 6400, atkCd: 0, range: 335, target: null },
      { team: 'red', lane: BOT_Y, tier: 'inner', plates: 4, x: WORLD.w - 1460, y: BOT_Y, r: 30, hp: 7400, maxHp: 7400, atkCd: 0, range: 335, target: null },
      { team: 'red', lane: BOT_Y, tier: 'inhib', plates: 0, x: WORLD.w - 680, y: BOT_Y, r: 32, hp: 5600, maxHp: 5600, atkCd: 0, range: 315, target: null }
    );

    function mkMob(id, name, monsterType, x, y, hp, gold, xp, respawn, opts = {}) {
      const isMinor = !opts.isBoss && !opts.isGuardianDragon;
      const isMB = Boolean(isMinor && !opts.isMinionAdd);
      // v=79 Elden Ring / Dark Souls Multi-Phase Bosses (+20% HP, +25% DMG, poise bar, phase transitions!)
      const scaledHp = isMB ? Math.round(hp * 2.66) : (isMinor ? Math.round(hp * 1.56) : Math.round(hp * 1.15));
      const scaledDmg = isMB ? Math.round((opts.dmg || 32) * 1.52) : (opts.dmg || 32);
      const scaledGold = isMinor ? Math.round(gold * 1.38) : gold;
      const scaledXp = isMinor ? Math.round(xp * 1.38) : xp;
      const maxPoise = opts.isBoss ? 180 : ((isMB || opts.buffType) ? 100 : 50);
      return {
        id, name, monsterType, x, y, homeX: x, homeY: y,
        groundZ: opts.groundZ || 0, z: opts.groundZ || 0,
        r: opts.r || 24, hp: scaledHp, maxHp: scaledHp, baseMaxHp: scaledHp,
        gold: scaledGold, xp: scaledXp,
        armor: isMB ? 16 : (opts.isBoss ? 26 : 5),
        mr: isMB ? 14 : (opts.isBoss ? 22 : 5),
        maxPoise, poise: maxPoise, poiseDecayDelay: 0, staggerTimer: 0,
        comboQueue: [], phase2Done: false, threatTier: 'yellow',
        shield: 0, enraged: false, enrageShieldUsed: false, followUpTg: null,
        atkCd: 0, slamTimer: 0, atkCount: 0, angle: x < WORLD.w / 2 ? 0 : Math.PI,
        respawn, respawnCd: opts.respawnCd || 55, dmg: scaledDmg,
        isBoss: Boolean(opts.isBoss), isGuardianDragon: Boolean(opts.isGuardianDragon),
        isMiniBoss: isMB,
        team: opts.team || 'neutral', buffType: opts.buffType || null,
        campKey: opts.campKey || id.replace(/_add\d*$|_\d+$/, ''),
        isMinionAdd: Boolean(opts.isMinionAdd), scale: opts.scale || 1.0,
        leashR: opts.leashR || (opts.isGuardianDragon ? 460 : (opts.isBoss ? 400 : (opts.groundZ >= 40 ? 235 : (opts.buffType ? 340 : 300))))
      };
    }

    // ORIGINAL ASYMMETRICAL JUNGLE CAMPS + FULL ESCORT MINIONS + 10:00 VOID LEVIATHAN + GUARDIAN DRAGONS!
    jungleBosses = [
      // Blue Sunlit Emerald Glade (every mini-boss & buff camp accompanied by escort minions!)
      mkMob('b_blue', 'AZURE WARDEN', 'blue_buff', 1640, 1260, 1250, 110, 145, 8, { r: 30, dmg: 44, buffType: 'blue', respawnCd: 90 }),
      mkMob('b_blue_add1', 'RUNE SENTRY', 'beetle', 1555, 1320, 320, 26, 36, 8, { r: 17, dmg: 16, isMinionAdd: true, respawnCd: 90 }),
      mkMob('b_blue_add2', 'RUNE SENTRY', 'beetle', 1725, 1320, 320, 26, 36, 8, { r: 17, dmg: 16, isMinionAdd: true, respawnCd: 90 }),
      mkMob('b_wolf_a', 'GLOOMFANG ALPHA', 'wolf', 1320, 1770, 580, 65, 72, 8, { r: 24, dmg: 28, respawnCd: 55 }),
      mkMob('b_wolf_1', 'GLOOMFANG HOUND', 'wolf', 1240, 1835, 340, 28, 38, 8, { r: 19, dmg: 18, isMinionAdd: true, respawnCd: 55 }),
      mkMob('b_wolf_2', 'GLOOMFANG HOUND', 'wolf', 1400, 1835, 340, 28, 38, 8, { r: 19, dmg: 18, isMinionAdd: true, respawnCd: 55 }),
      mkMob('b_rap_a', 'SUNCREST MATRIARCH', 'raptor', 2340, 1290, 540, 62, 70, 8, { r: 24, dmg: 28, respawnCd: 55 }),
      mkMob('b_rap_1', 'SUNCREST TALON', 'raptor', 2420, 1345, 310, 26, 34, 8, { r: 18, dmg: 18, isMinionAdd: true, respawnCd: 55 }),
      mkMob('b_rap_2', 'SUNCREST TALON', 'raptor', 2260, 1350, 310, 26, 34, 8, { r: 18, dmg: 18, isMinionAdd: true, respawnCd: 55 }),
      mkMob('b_stag', 'BRAMBLE STAG', 'stag', 2640, 940, 680, 78, 92, 10, { r: 26, dmg: 34, respawnCd: 62 }),
      mkMob('b_stag_add1', 'FAWN RUNNER', 'wolf', 2565, 995, 290, 24, 32, 10, { r: 16, dmg: 14, isMinionAdd: true, respawnCd: 62 }),
      mkMob('b_red', 'CINDERHEART TREANT', 'red_buff', 1760, 2320, 1300, 110, 145, 8, { r: 30, dmg: 46, buffType: 'red', respawnCd: 90 }),
      mkMob('b_red_add1', 'EMBER SPRITE', 'raptor', 1675, 2380, 320, 26, 36, 8, { r: 17, dmg: 16, isMinionAdd: true, respawnCd: 90 }),
      mkMob('b_red_add2', 'EMBER SPRITE', 'raptor', 1845, 2380, 320, 26, 36, 8, { r: 17, dmg: 16, isMinionAdd: true, respawnCd: 90 }),
      mkMob('b_krug_a', 'ELDER MOSSCRAG', 'krug', 1200, 2480, 720, 72, 85, 8, { r: 26, dmg: 34, respawnCd: 60 }),
      mkMob('b_krug_1', 'SHALE CRAG', 'krug', 1280, 2530, 340, 30, 42, 8, { r: 18, dmg: 18, isMinionAdd: true, respawnCd: 60 }),
      mkMob('b_toad', 'MOSSBACK ELDER', 'toad', 2720, 2680, 640, 74, 86, 10, { r: 25, dmg: 32, respawnCd: 58 }),
      mkMob('b_toad_add1', 'SPORE HOPPER', 'toad', 2645, 2735, 290, 24, 32, 10, { r: 16, dmg: 14, isMinionAdd: true, campKey: 'b_toad', respawnCd: 58 }),
      // 2 Extra Isolated Blue Jungle Camps!
      mkMob('b_grove_stag', 'VERDANT SENTINEL', 'stag', 960, 1420, 660, 78, 90, 10, { r: 26, dmg: 34, respawnCd: 60 }),
      mkMob('b_grove_stag_add1', 'GROVE FAWN', 'wolf', 900, 1480, 280, 24, 32, 10, { r: 16, dmg: 15, isMinionAdd: true, campKey: 'b_grove_stag', respawnCd: 60 }),
      mkMob('b_hollow_beetle', 'MOSSBACK BROODLORD', 'beetle', 2160, 2120, 740, 84, 96, 12, { r: 27, dmg: 36, respawnCd: 62 }),
      mkMob('b_hollow_beetle_add1', 'MOSS MITE', 'beetle', 2235, 2175, 290, 24, 32, 12, { r: 16, dmg: 15, isMinionAdd: true, campKey: 'b_hollow_beetle', respawnCd: 62 }),

      // Red Ash-Twilight Highlands (asymmetrical camps + escort minions!)
      mkMob('r_blue', 'AZURE WARDEN', 'blue_buff', 4680, 1320, 1250, 110, 145, 8, { r: 30, dmg: 44, buffType: 'blue', respawnCd: 90 }),
      mkMob('r_blue_add1', 'RUNE SENTRY', 'beetle', 4595, 1380, 320, 26, 36, 8, { r: 17, dmg: 16, isMinionAdd: true, respawnCd: 90 }),
      mkMob('r_blue_add2', 'RUNE SENTRY', 'beetle', 4765, 1380, 320, 26, 36, 8, { r: 17, dmg: 16, isMinionAdd: true, respawnCd: 90 }),
      mkMob('r_wolf_a', 'GLOOMFANG ALPHA', 'wolf', 5040, 1820, 580, 65, 72, 8, { r: 24, dmg: 28, respawnCd: 55 }),
      mkMob('r_wolf_1', 'ASH HOUND', 'wolf', 5110, 1885, 340, 28, 38, 8, { r: 19, dmg: 18, isMinionAdd: true, respawnCd: 55 }),
      mkMob('r_wolf_2', 'ASH HOUND', 'wolf', 4965, 1885, 340, 28, 38, 8, { r: 19, dmg: 18, isMinionAdd: true, respawnCd: 55 }),
      mkMob('r_beetle', 'BASALT SCARAB', 'beetle', 3780, 980, 760, 82, 96, 10, { r: 26, dmg: 38, respawnCd: 64 }),
      mkMob('r_beetle_add1', 'CINDER MITE', 'beetle', 3855, 1035, 300, 25, 34, 10, { r: 16, dmg: 15, isMinionAdd: true, respawnCd: 64 }),
      mkMob('r_rap_a', 'SUNCREST MATRIARCH', 'raptor', 4060, 1260, 540, 62, 70, 8, { r: 24, dmg: 28, respawnCd: 55 }),
      mkMob('r_rap_1', 'SUNCREST TALON', 'raptor', 3990, 1315, 310, 26, 34, 8, { r: 18, dmg: 18, isMinionAdd: true, respawnCd: 55 }),
      mkMob('r_rap_2', 'SUNCREST TALON', 'raptor', 4135, 1315, 310, 26, 34, 8, { r: 18, dmg: 18, isMinionAdd: true, respawnCd: 55 }),
      mkMob('r_red', 'CINDERHEART TREANT', 'red_buff', 4680, 2360, 1300, 110, 145, 8, { r: 30, dmg: 46, buffType: 'red', respawnCd: 90 }),
      mkMob('r_red_add1', 'EMBER SPRITE', 'raptor', 4595, 2420, 320, 26, 36, 8, { r: 17, dmg: 16, isMinionAdd: true, respawnCd: 90 }),
      mkMob('r_red_add2', 'EMBER SPRITE', 'raptor', 4765, 2420, 320, 26, 36, 8, { r: 17, dmg: 16, isMinionAdd: true, respawnCd: 90 }),
      mkMob('r_ash', 'CRAG STALKERS', 'wolf', 4220, 2740, 590, 68, 78, 10, { r: 24, dmg: 31, respawnCd: 56 }),
      mkMob('r_ash_1', 'CRAG HOUND', 'wolf', 4305, 2795, 330, 28, 36, 10, { r: 18, dmg: 18, isMinionAdd: true, respawnCd: 56 }),
      mkMob('r_krug_a', 'ELDER MOSSCRAG', 'krug', 5240, 2490, 720, 72, 85, 8, { r: 26, dmg: 34, respawnCd: 60 }),
      mkMob('r_krug_1', 'SHALE CRAG', 'krug', 5165, 2545, 340, 30, 42, 8, { r: 18, dmg: 18, isMinionAdd: true, respawnCd: 60 }),
      mkMob('r_toad', 'BASALT QUEEN', 'toad', 3940, 2240, 740, 82, 95, 10, { r: 26, dmg: 36, respawnCd: 62 }),
      mkMob('r_toad_add1', 'SPORE HOPPER', 'toad', 4015, 2295, 290, 24, 32, 10, { r: 16, dmg: 14, isMinionAdd: true, campKey: 'r_toad', respawnCd: 62 }),
      // 2 Extra Isolated Red Jungle Camps!
      mkMob('r_cinder_raptor', 'ASHCREST ALPHA', 'raptor', 5360, 1440, 660, 78, 90, 10, { r: 26, dmg: 34, respawnCd: 60 }),
      mkMob('r_cinder_raptor_add1', 'ASH TALON', 'raptor', 5430, 1500, 280, 24, 32, 10, { r: 16, dmg: 15, isMinionAdd: true, campKey: 'r_cinder_raptor', respawnCd: 60 }),
      mkMob('r_basalt_krug', 'OBSIDIAN CRAGWARD', 'krug', 4260, 2120, 760, 84, 96, 12, { r: 27, dmg: 36, respawnCd: 62 }),
      mkMob('r_basalt_krug_add1', 'OBSIDIAN SHARD', 'krug', 4185, 2175, 290, 24, 32, 12, { r: 16, dmg: 15, isMinionAdd: true, campKey: 'r_basalt_krug', respawnCd: 62 }),

      // ALL 14 Elevated WALKABLE HILLTOP RIDGE GUARDIANS + Escort Minions (z=56 atop every sculpted hill!)
      mkMob('hill_b_1', 'GLADECRAG GOLEM', 'krug', 1330, 910, 1080, 140, 150, 10, { r: 28, dmg: 44, groundZ: 56, respawnCd: 68 }),
      mkMob('hill_b_1a', 'PEBBLE WARDEN', 'krug', 1255, 955, 320, 28, 36, 10, { r: 16, dmg: 16, groundZ: 56, isMinionAdd: true, respawnCd: 68 }),
      mkMob('hill_b_2', 'SKYCREST SENTINEL', 'krug', 1985, 1025, 1180, 155, 165, 12, { r: 30, dmg: 48, groundZ: 56, respawnCd: 72 }),
      mkMob('hill_b_3', 'SILVERHORN STAG', 'stag', 1630, 1565, 1040, 138, 148, 10, { r: 28, dmg: 42, groundZ: 56, respawnCd: 68 }),
      mkMob('hill_b_4', 'WATCHTOWER RAPTOR', 'raptor', 2425, 1800, 1120, 148, 158, 12, { r: 28, dmg: 46, groundZ: 56, respawnCd: 72 }),
      mkMob('hill_b_4a', 'RIDGE TALON', 'raptor', 2350, 1845, 300, 26, 34, 12, { r: 16, dmg: 15, groundZ: 56, isMinionAdd: true, respawnCd: 72 }),
      mkMob('hill_b_5', 'MOSSBACK BEETLE', 'beetle', 1320, 2675, 1060, 140, 152, 10, { r: 28, dmg: 44, groundZ: 56, respawnCd: 68 }),
      mkMob('hill_b_6', 'RIDGEBACK ALPHA', 'wolf', 2000, 2575, 1120, 150, 160, 12, { r: 28, dmg: 46, groundZ: 56, respawnCd: 72 }),
      mkMob('hill_b_6a', 'RIDGE PUP', 'wolf', 1925, 2620, 300, 26, 34, 12, { r: 16, dmg: 15, groundZ: 56, isMinionAdd: true, respawnCd: 72 }),
      mkMob('hill_b_7', 'HOLLOW CROAKER', 'toad', 1635, 2040, 1020, 135, 145, 10, { r: 27, dmg: 40, groundZ: 56, respawnCd: 65 }),
      mkMob('hill_r_1', 'BASALT CRAGLORD', 'krug', 5080, 932, 1080, 140, 150, 10, { r: 28, dmg: 44, groundZ: 56, respawnCd: 68 }),
      mkMob('hill_r_1a', 'PEBBLE WARDEN', 'krug', 5155, 975, 320, 28, 36, 10, { r: 16, dmg: 16, groundZ: 56, isMinionAdd: true, respawnCd: 68 }),
      mkMob('hill_r_2', 'EMBERPEAK SCARAB', 'beetle', 4475, 1055, 1180, 155, 165, 12, { r: 30, dmg: 48, groundZ: 56, respawnCd: 72 }),
      mkMob('hill_r_3', 'ASHWING MATRIARCH', 'raptor', 4850, 1550, 1040, 138, 148, 10, { r: 28, dmg: 42, groundZ: 56, respawnCd: 68 }),
      mkMob('hill_r_4', 'HIGHLAND HOWLER', 'wolf', 3960, 1820, 1120, 148, 158, 12, { r: 28, dmg: 46, groundZ: 56, respawnCd: 72 }),
      mkMob('hill_r_4a', 'HIGHLAND PUP', 'wolf', 4035, 1865, 300, 26, 34, 12, { r: 16, dmg: 15, groundZ: 56, isMinionAdd: true, respawnCd: 72 }),
      mkMob('hill_r_5', 'CINDERBACK TOAD', 'toad', 5005, 2642, 1060, 140, 152, 10, { r: 28, dmg: 44, groundZ: 56, respawnCd: 68 }),
      mkMob('hill_r_6', 'CLIFFSTALKER ELDER', 'stag', 4345, 2518, 1150, 150, 160, 12, { r: 29, dmg: 46, groundZ: 56, respawnCd: 72 }),
      mkMob('hill_r_7', 'OBSIDIAN SCARAB', 'beetle', 4680, 2062, 1020, 135, 145, 10, { r: 27, dmg: 40, groundZ: 56, respawnCd: 65 }),

      // Lower River Boss: SOLARIS SKYWYRM (Spawns at 4:00 = 240s, y=2480 — 1,340u away from Void Leviathan!)
      mkMob('boss_wyrm', 'SOLARIS SKYWYRM', 'ancient_wyrm', 3200, 2480, 3600, 260, 240, 240, { r: 44, dmg: 95, isBoss: true, respawnCd: 150 }),
      // UPPER RIVER GRAND TEAM RAID BOSS: VOID LEVIATHAN (Spawns at 10:00 = 600s, y=1140!)
      mkMob('boss_leviathan', 'VOID LEVIATHAN', 'void_leviathan', 3200, 1140, 8200, 450, 480, 600, { r: 56, dmg: 195, isBoss: true, respawnCd: 180 }),

      // Lethal Endgame Base NEXUS GUARDIAN DRAGONS (orbiting high around Citadel Core, swooping in combat!)
      mkMob('blue_guard_dragon', 'AZURE GUARDIAN DRAGON', 'guardian_dragon', 535, 1800, 4800, 360, 300, 0, { r: 48, dmg: 235, isBoss: true, isGuardianDragon: true, team: 'blue', groundZ: 95, respawnCd: 95 }),
      mkMob('red_guard_dragon', 'CRIMSON GUARDIAN DRAGON', 'guardian_dragon', WORLD.w - 535, 1800, 4800, 360, 300, 0, { r: 48, dmg: 235, isBoss: true, isGuardianDragon: true, team: 'red', groundZ: 95, respawnCd: 95 })
    ];

    // Natural River Honeyfruit Flora Shrines + 4 Deadlock-style Lane Relic Crates + 2 Bridge Spirit Runes!
    crates = [
      { id: 'hf1', x: 3010, y: 1520, r: 18, hp: 50, maxHp: 50, type: 'honeyfruit', respawn: 0 },
      { id: 'hf2', x: 3390, y: 1520, r: 18, hp: 50, maxHp: 50, type: 'honeyfruit', respawn: 0 },
      { id: 'hf3', x: 3010, y: 2080, r: 18, hp: 50, maxHp: 50, type: 'honeyfruit', respawn: 0 },
      { id: 'hf4', x: 3390, y: 2080, r: 18, hp: 50, maxHp: 50, type: 'honeyfruit', respawn: 0 },
      { id: 'lc_bt', x: 2020, y: TOP_Y - 115, r: 20, hp: 60, maxHp: 60, type: 'relic_crate', respawn: 0 },
      { id: 'lc_rt', x: WORLD.w - 2020, y: TOP_Y - 115, r: 20, hp: 60, maxHp: 60, type: 'relic_crate', respawn: 0 },
      { id: 'lc_bb', x: 2020, y: BOT_Y + 115, r: 20, hp: 60, maxHp: 60, type: 'relic_crate', respawn: 0 },
      { id: 'lc_rb', x: WORLD.w - 2020, y: BOT_Y + 115, r: 20, hp: 60, maxHp: 60, type: 'relic_crate', respawn: 0 },
      { id: 'br_top', x: WORLD.w / 2, y: TOP_Y, r: 20, hp: 40, maxHp: 40, type: 'bridge_rune', respawn: 90 },
      { id: 'br_bot', x: WORLD.w / 2, y: BOT_Y, r: 20, hp: 40, maxHp: 40, type: 'bridge_rune', respawn: 90 }
    ];

    // 16 Secluded-Jungle Destructible Structures (The Finals-style breaches opening sneak routes & sightlines!)
    if (MOBA && MOBA.createDestructible) {
      const ds = [
        ['db_bt1', 'timber_barricade', 1940, 790, 34, 210, 68],
        ['db_bt2', 'timber_barricade', 2520, 760, 34, 210, 68],
        ['db_bb1', 'timber_barricade', 1940, 2810, 34, 210, 68],
        ['db_bb2', 'timber_barricade', 2560, 2840, 34, 210, 68],
        ['db_rt1', 'timber_barricade', 4440, 790, 34, 210, 68],
        ['db_rt2', 'timber_barricade', 3860, 760, 34, 210, 68],
        ['db_rb1', 'timber_barricade', 4440, 2810, 34, 210, 68],
        ['db_rb2', 'timber_barricade', 3880, 2840, 34, 210, 68],
        ['dp_bm1', 'ruin_pillar', 2840, 1280, 30, 320, 96],
        ['dp_bm2', 'ruin_pillar', 2840, 2320, 30, 320, 96],
        ['dp_rm1', 'ruin_pillar', 3560, 1280, 30, 320, 96],
        ['dp_rm2', 'ruin_pillar', 3560, 2320, 30, 320, 96],
        ['dm_b1', 'cliff_monolith', 1120, 1340, 36, 400, 108],
        ['dm_b2', 'cliff_monolith', 1120, 2260, 36, 400, 108],
        ['dm_r1', 'cliff_monolith', 5280, 1340, 36, 400, 108],
        ['dm_r2', 'cliff_monolith', 5280, 2260, 36, 400, 108]
      ];
      destructibles = ds.map(([id, kind, x, y, r, hp, h]) => MOBA.createDestructible(id, kind, x, y, r, hp, h));
    }

    // Populate HUD with Detailed Painted Ability Icons, 3D Face Portrait & Champion Reactive UI Theme!
    applyChampionUITheme(localDef);
    document.getElementById('hud-name').textContent = localDef.name;
    document.getElementById('hud-portrait').innerHTML = `<img src="${portraitSrc(localDef.id)}" alt="${localDef.name}" style="width:100%;height:100%;object-fit:cover;"/>`;
    topWaveTracker = MOBA ? MOBA.createLaneWaveTracker(TOP_Y) : null;
    botWaveTracker = MOBA ? MOBA.createLaneWaveTracker(BOT_Y) : null;
    bossTelegraphs = [];
    for (let i = castFootprints.length - 1; i >= 0; i--) {
      const fp = castFootprints[i];
      fp.life -= dt;
      if (fp.life <= 0) castFootprints.splice(i, 1);
      else bossTelegraphs.push({ ...fp, progress: 1 - fp.life / Math.max(0.05, fp.maxLife) });
    }
    attackMoveArmed = false;
    heldAbilitySlot = null; hoverAbilitySlot = null;
    lastPlayerInputTime = 0;
    document.body.classList.remove('cursor-enemy');
    refreshAbilitySlotUI(player);
    refreshRoleUtilityUI(player);

    closeShopModal(); resetShopHudCaches(); refreshInventoryUI(true); refreshShopUI(true);
    document.getElementById('lobby').classList.add('hidden');
    document.getElementById('end-modal').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    if (window.Engine3D) {
      window.Engine3D.resetMatch(WORLD, TOP_Y, BOT_Y, BRUSHES, WALLS, champions, crates, turrets, cores, jungleBosses, selectedRole, JUNGLE_TRAILS, playerTeam, destructibles, TELEPORT_SHRINES);
    // Clean brief side-assignment match toast so player immediately knows Blue vs Red push direction!
    const toast = document.getElementById('side-spawn-toast');
    if (toast) {
      toast.className = `side-spawn-toast ${playerTeam}`;
      toast.textContent = isBlueSide ? 'BLUE SANCTUARY — PUSH EAST →' : '← RED SANCTUARY — PUSH WEST';
      clearTimeout(window.__sideToastTid);
      window.__sideToastTid = setTimeout(() => toast.classList.add('hidden'), 4200);
    }
    }
    running = true; pausedForUpgrade = false;
  }

  document.getElementById('start-btn').addEventListener('click', () => startMatchNow(null));
  document.getElementById('continue-streak-btn').addEventListener('click', () => { document.getElementById('end-modal').classList.add('hidden'); startMatchNow(activeMP); });
  document.getElementById('lobby-btn').addEventListener('click', () => {
    closeShopModal(); document.getElementById('end-modal').classList.add('hidden');
    if (window.ShiestyMP) window.ShiestyMP.markMatchEnded();
    activeMP = null;
    document.getElementById('mp-ping-chip')?.classList.add('hidden');
    document.getElementById('lobby').classList.remove('hidden'); document.getElementById('hud').classList.add('hidden'); running = false;
  });

  function isTeamBehind(team) {
    const myK = team === 'blue' ? blueKills : redKills, foeK = team === 'blue' ? redKills : blueKills;
    return (foeK - myK >= 2) || (turrets.filter((t) => t.team === team && t.hp > 0).length < turrets.filter((t) => t.team !== team && t.hp > 0).length);
  }

  function finishMatch(won) {
    if (!running) return;
    running = false; closeShopModal();
    heldAbilitySlot = null; hoverAbilitySlot = null;
    const myTeam = player?.team || 'blue';
    const foeTeam = myTeam === 'blue' ? 'red' : 'blue';
    const loserCore = cores.find((co) => co.team === (won ? foeTeam : myTeam));
    if (loserCore) {
      const winHex = myTeam === 'blue' ? 0x4d9de0 : 0xd14d5c;
      const loseHex = foeTeam === 'blue' ? 0x4d9de0 : 0xd14d5c;
      emitVFX('kill_pillar', loserCore.x, loserCore.y, { r: 280, color: won ? winHex : loseHex, life: 1.8 });
      emitVFX('leviathan_slam', loserCore.x, loserCore.y, { r: 260, life: 1.2 });
    }
    const isAFK = (time - lastPlayerInputTime) > 45;
    if (window.AdaptiveAI && aiPolicy) {
      aiPolicy = window.AdaptiveAI.evolveAfterMatch(aiPolicy, {
        winner: won ? myTeam : foeTeam,
        durationSec: time,
        isPlayerAFK: isAFK,
        playerWon: isAFK ? null : won
      });
    }
    const cardEl = document.querySelector('.victory-royale-card');
    if (cardEl) cardEl.classList.toggle('defeat-mode', !won);
    const crownEl = document.getElementById('end-crown-badge');
    if (crownEl) crownEl.textContent = won ? '#1 VICTORY ROYALE' : 'MATCH CONCLUDED';
    const titleEl = document.getElementById('end-title');
    if (titleEl) { titleEl.textContent = won ? 'VICTORY' : 'DEFEAT'; titleEl.classList.toggle('defeat', !won); }
    const subEl = document.getElementById('end-sub');
    if (subEl) subEl.textContent = won ? `ENEMY ANCIENT CORE SHATTERED IN ${formatTime(time)}` : `YOUR ANCIENT CORE FELL AT ${formatTime(time)}`;
    const bk = document.getElementById('end-blue-kills'); if (bk) bk.textContent = String(blueKills);
    const rk = document.getElementById('end-red-kills'); if (rk) rk.textContent = String(redKills);

    // Animated Golden Confetti Rain on Victory!
    const confBox = document.getElementById('victory-confetti');
    if (confBox) {
      confBox.innerHTML = '';
      if (won) {
        const colors = ['#fde047', '#38bdf8', '#4ade80', '#f97316', '#e879f9', '#ffffff'];
        for (let i = 0; i < 72; i++) {
          const piece = document.createElement('span');
          piece.className = 'confetti-piece';
          piece.style.left = `${(Math.random() * 100).toFixed(1)}%`;
          piece.style.background = colors[i % colors.length];
          piece.style.setProperty('--dur', `${(2.8 + Math.random() * 2.2).toFixed(2)}s`);
          piece.style.setProperty('--delay', `${(Math.random() * 1.8).toFixed(2)}s`);
          confBox.appendChild(piece);
        }
      }
    }

    // Personal Post-Match Accurate Damage & Combat Recap Tiles!
    const recapEl = document.getElementById('end-your-recap');
    if (recapEl && player) {
      recapEl.innerHTML = `
        <div class="recap-stat-tile dmg"><small>DMG DEALT</small><b>${Math.round(player.dmgDealt || 0).toLocaleString()}</b></div>
        <div class="recap-stat-tile"><small>DMG TAKEN</small><b>${Math.round(player.dmgTaken || 0).toLocaleString()}</b></div>
        <div class="recap-stat-tile heal"><small>HEALED</small><b>${Math.round(player.healingDone || 0).toLocaleString()}</b></div>
        <div class="recap-stat-tile cc"><small>CC LANDED</small><b>${(player.ccLanded || 0).toFixed(1)}s</b></div>
        <div class="recap-stat-tile combo"><small>COMBOS</small><b>${player.comboFinishers || 0}</b></div>
        <div class="recap-stat-tile"><small>DODGES</small><b>${player.perfectDodges || 0}</b></div>`;
    }

    // Compute MVP by overall combat, objective & combo score
    const scored = [...champions].sort((a, b) => {
      const sa = a.kills * 3 + a.assists * 1.5 + a.cs * 0.12 + (a.dmgDealt || 0) * 0.002 + (a.comboFinishers || 0) * 1.2 - a.deaths;
      const sb = b.kills * 3 + b.assists * 1.5 + b.cs * 0.12 + (b.dmgDealt || 0) * 0.002 + (b.comboFinishers || 0) * 1.2 - b.deaths;
      return sb - sa;
    });
    const mvp = scored[0];
    const escName = (s) => String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const humanTag = (c) => (c.remoteClientId || (activeMP && c.isPlayer)) ? `${c.displayName || c.def.name} (${c.def.name})` : c.def.name;
    const mvpEl = document.getElementById('end-mvp-badge');
    if (mvpEl && mvp) mvpEl.textContent = `MVP: ${humanTag(mvp)} (${mvp.kills}/${mvp.deaths}/${mvp.assists})`;

    const tbl = document.getElementById('end-stats-table');
    if (tbl) {
      const hdr = '<div class="end-row hdr"><span></span><span>CHAMPION</span><span>LV</span><span>K/D/A</span><span>CS</span><span>DMG</span><span>TAKEN</span><span>HEAL</span><span>COMBO</span><span>ITEMS</span></div>';
      const rows = champions.map((c) => `
        <div class="end-row ${c.team}${c.isPlayer ? ' is-you' : ''}">
          <img src="${portraitSrc(c.def.id)}" alt="${c.def.name}" onerror="this.style.visibility='hidden'"/>
          <span><b>${escName(humanTag(c))}</b>${c.isPlayer ? ' <small style="color:#c5a15b;">YOU</small>' : (c.remoteClientId ? ' <small style="color:#38bdf8;">MP</small>' : '')}</span>
          <span>${c.lvl}</span>
          <span>${c.kills}/${c.deaths}/${c.assists}</span>
          <span>${c.cs}</span>
          <span style="color:#fb923c;font-weight:700;">${Math.round(c.dmgDealt || 0)}</span>
          <span style="color:#cbd5e1;">${Math.round(c.dmgTaken || 0)}</span>
          <span style="color:#4ade80;">${Math.round(c.healingDone || 0)}</span>
          <span style="color:#e879f9;font-weight:700;">${c.comboFinishers || 0}</span>
          <div class="end-items">${c.inventory.slice(0, 6).map((it) => `<span class="it">${itemImgHtml(it.id, it.name)}</span>`).join('')}</div>
        </div>`).join('');
      tbl.innerHTML = hdr + rows;
    }
    const aiEl = document.getElementById('end-ai-telemetry');
    if (aiEl) {
      aiEl.textContent = aiPolicy
        ? `ADAPTIVE AI GEN #${aiPolicy.generation} • RATING ${aiPolicy.skillRating} • ${aiPolicy.matchesTrained} MATCHES LEARNED • WEIGHTS UPDATED`
        : 'MATCH COMPLETE';
    }
    document.getElementById('end-modal').classList.remove('hidden');
    if (window.ShiestyMP) window.ShiestyMP.markMatchEnded();
    if (window.ShiestySupabase) {
      window.ShiestySupabase.recordMatchResult({
        roomCode: activeMP?.roomCode || 'SOLO',
        mode: selectedRole,
        winnerTeam: won ? myTeam : foeTeam,
        durationSec: time,
        blueKills,
        redKills,
        champions,
        playerTeam: myTeam,
        isMvp: Boolean(mvp && mvp.isPlayer)
      }).then((res) => {
        if (res && res.mmrDelta && aiEl) {
          const sign = res.mmrDelta.totalDelta >= 0 ? '+' : '';
          const bSign = res.mmrDelta.baseDelta >= 0 ? '+' : '';
          const pSign = res.mmrDelta.perfBonus >= 0 ? '+' : '';
          const sTxt = res.mmrDelta.streakBonus > 0 ? `, +${res.mmrDelta.streakBonus} STREAK` : '';
          const mTxt = res.mmrDelta.mvpBonus > 0 ? ', MVP' : '';
          const promoTxt = res.promoted ? ' • ★ RANK UP!' : '';
          aiEl.textContent = `${res.rank.label} • ${res.newElo} MMR (${sign}${res.mmrDelta.totalDelta}: ${bSign}${res.mmrDelta.baseDelta} ${won ? 'WIN' : 'LOSS'}, ${pSign}${res.mmrDelta.perfBonus} KDA/DMG${mTxt}${sTxt})${promoTxt}`;
          aiEl.style.color = res.rank.color;
        }
      }).catch(() => {});
    }
  }

  function recordHeal(c, amount) {
    if (!c || amount <= 0 || c.hp <= 0 || c.respawn > 0) return 0;
    const before = c.hp;
    c.hp = Math.min(c.maxHp, c.hp + amount);
    const actual = Math.max(0, c.hp - before);
    if (c.def && actual > 0) c.healingDone = (c.healingDone || 0) + actual;
    return actual;
  }

  function applyCCTracked(caster, target, type, dur) {
    if (!target || !target.def || dur <= 0) return;
    if (MOBA) MOBA.applyCC(target, type, dur);
    else if (type === 'stun') target.stun = Math.max(target.stun || 0, dur);
    else target.trapped = Math.max(target.trapped || 0, dur);
    if (caster && caster.def && target.team !== caster.team && !(target.ascendRole === 'top' && target.ascendTimer > 0)) {
      caster.ccLanded = (caster.ccLanded || 0) + dur * (1 - Math.min(0.65, target.tenacity || 0));
    }
  }

  function applyAbilityHit(caster, target, slot, baseDmg, dmgType = 'magic', extraOpts = {}) {
    if (!caster || !target || target.hp <= 0 || target.respawn > 0) return;
    const isChamp = Boolean(target.def);
    const combo = (MOBA && slot && (isChamp || target.isBoss))
      ? MOBA.evaluateComboHit(caster, target, slot, time)
      : { stage: 1, mult: 1.0, bonusPctHp: 0, flatTrueBonus: 0, label: null, isFinisher: false, nextKey: null };
    const counterMult = (caster.counterWindow || 0) > 0 ? 1.25 : 1.0;
    if (counterMult > 1) {
      caster.counterWindow = 0;
      if (caster.isPlayer) addSfx(target.x, target.y - 54, 'COUNTER +25%!', '#38bdf8', 16, 'status');
    }
    const bonusDmg = (combo.bonusPctHp ? Math.min(480, target.maxHp * combo.bonusPctHp) : 0);
    dealDamage(caster, target, baseDmg + bonusDmg, true, {
      dmgType,
      comboMult: combo.mult,
      comboStage: combo.stage,
      isComboFinisher: Boolean(combo.isFinisher),
      counterMult,
      ...extraOpts
    });
    if (combo.flatTrueBonus > 0 && target.hp > 0) {
      dealDamage(caster, target, combo.flatTrueBonus, true, { dmgType: 'true', isComboFinisher: true });
    }
    if (caster.isPlayer && (isChamp || target.isBoss) && slot) {
      const isUltSlot = slot === 'r';
      hitSlowMo = Math.max(hitSlowMo, isUltSlot ? 0.48 : 0.26);
      hitSlowScale = isUltSlot ? 0.18 : Math.min(hitSlowScale, 0.26);
      screenShake = Math.max(screenShake, isUltSlot ? 16 : 8);
      impactFlash = Math.max(impactFlash, isUltSlot ? 0.22 : 0.11);
      emitVFX('hit_impact', target.x, target.y, { z: target.z || 0, r: isUltSlot ? 168 : 108, color: caster.def?.accent || '#38bdf8', life: isUltSlot ? 0.48 : 0.34 });
    }
    if (combo.stage >= 2 && isChamp) {
      if (combo.stage === 2) {
        emitVFX('combo_link', target.x, target.y, { r: 95, color: caster.def?.accent || '#fde047', life: 0.44 });
        if (caster.isPlayer) {
          hitStop = Math.max(hitStop, 0.04);
          addSfx(target.x, target.y - 44, combo.label || '2× COMBO LINK!', '#fde047', 19, 'status');
        }
      } else {
        caster.comboFinishers = (caster.comboFinishers || 0) + 1;
        emitVFX('combo_finisher', target.x, target.y, { r: 135, color: caster.def?.accent || '#f97316', life: 0.72 });
        if (caster.isPlayer) {
          hitStop = Math.max(hitStop, 0.075);
          hitSlowMo = Math.max(hitSlowMo, 0.32);
          hitSlowScale = 0.20;
          screenShake = Math.max(screenShake, 13);
          impactFlash = Math.max(impactFlash, 0.16);
          addSfx(target.x, target.y - 48, combo.label || '3× FINISHER!', '#f97316', 24, 'status');
        }
      }
    }
    return combo;
  }
  function tryTriggerKingAegis(c) {
    if (!c || !c.def || !c.hasKingAegis || c.aegisCd > 0 || c.hp <= 0 || c.respawn > 0) return;
    c.aegisCd = 20; c.shield += 280;
    spawnParticles(c.x, c.y, '#ffd700', 14, 195);
    addSfx(c.x, c.y - 38, 'OATHKEEPER SHIELD (+280)', '#ffd700', 16);
  }

  function dealDamage(attacker, target, amount, isAbility = false, opts = null) {
    if (!target || target.hp <= 0 || target.respawn > 0) return;
    // Do NOT hurt friendly Guardian Dragon!
    if (target.isGuardianDragon && attacker && attacker.team === target.team) return;

    const isCore = cores.includes(target);
    if (target.tier === 'inner' && turrets.some((t) => t.team === target.team && t.lane === target.lane && t.tier === 'outer' && t.hp > 0)) {
      if (attacker?.isPlayer) addSfx(target.x, target.y - 38, 'OUTER TURRET FIRST!', '#f59e0b', 14); return;
    } else if (target.tier === 'inhib' && turrets.some((t) => t.team === target.team && t.lane === target.lane && t.tier === 'inner' && t.hp > 0)) {
      if (attacker?.isPlayer) addSfx(target.x, target.y - 38, 'INNER TURRET FIRST!', '#f59e0b', 14); return;
    } else if (isCore) {
      const attackerSeals = target.team === 'red' ? blueSeals : redSeals;
      if (attackerSeals < 2 && turrets.filter((t) => t.team === target.team && t.tier === 'inhib' && t.hp > 0).length >= 2) {
        if (attacker?.isPlayer) addSfx(target.x, target.y - 45, `SEALED (${attackerSeals}/2 BASE SEALS)`, '#ef4444', 16); return;
      }
    }

      // v=81: Wayshrine teleport is strictly UNINTERRUPTIBLE by damage/CC! (Only walking off the pad or dying ends it.)

    const isBurnTick = Boolean(opts && opts.isBurnTick);
    const dmgType = opts?.dmgType || (isBurnTick ? 'true' : (isAbility ? 'magic' : 'physical'));
    const coreDragonGuard = (isCore && jungleBosses.some((jb) => jb.isGuardianDragon && jb.team === target.team && jb.respawn <= 0)) ? 0.65 : 1.0;
    const comebackMult = (attacker?.def && isTeamBehind(attacker.team)) ? 1.08 : 1.0;
    const isStructTurret = Boolean(target.range && !target.def && !isCore);
    // Deadlock-style Early Guardian Resistance (-35% dmg before 8:00 when poked with ZERO enemy minions nearby!)
    let earlyBackdoorMult = 1.0;
    if (isStructTurret && attacker?.def && time < 480) {
      const wavePresent = minions.some((m) => m.team === attacker.team && m.hp > 0 && dist(m, target) <= 360);
      if (!wavePresent) {
        earlyBackdoorMult = 0.65;
        if (attacker.isPlayer && Math.random() < 0.35) addSfx(target.x, target.y - 54, 'GUARDIAN ARMOR (-35%)', '#94a3b8', 13);
      }
    }
    const waveCrashBonus = (isStructTurret && attacker?.def && minions.filter((m) => m.team === attacker.team && m.hp > 0 && dist(m, target) <= 340).length >= 4) ? 1.20 : 1.0;

    let finalDmg = 1;
    if (opts?.isRawNet) {
      finalDmg = Math.max(1, Math.round(amount));
    } else if (MOBA) {
      finalDmg = MOBA.computeDamage(attacker, target, amount * waveCrashBonus * earlyBackdoorMult, dmgType, {
        isAbility,
        isBurnTick,
        isUlt: Boolean(opts?.isUlt),
        isTurret: Boolean(opts?.isTurret),
        isCrit: Boolean(opts?.isCrit),
        isCoreTarget: isCore,
        comboMult: opts?.comboMult || 1.0,
        comboStage: opts?.comboStage || 1,
        isComboFinisher: Boolean(opts?.isComboFinisher),
        counterMult: opts?.counterMult || 1.0,
        matchTime: time,
        comebackMult,
        coreDragonGuard
      });
    } else {
      const baseMit = target.def ? (0.20 + Math.min(0.22, (target.lvl - 1) * 0.015)) : 0;
      const defMult = 1 - Math.min(0.60, baseMit + (target.dmgReduction || 0));
      finalDmg = Math.max(1, Math.round(amount * waveCrashBonus * earlyBackdoorMult * (attacker?.dmgMult || 1) * defMult * coreDragonGuard));
    }

    if (target.staggerTimer > 0) finalDmg = Math.round(finalDmg * 1.55);
    else if (target.exposedTimer > 0) finalDmg = Math.round(finalDmg * 1.35);
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, finalDmg);
      target.shield -= absorbed; finalDmg -= absorbed;
    }
    target.hp -= finalDmg;
    target.hitFlash = 0.11;
    if (!opts?.fromNet && activeMP && attacker?.isPlayer && target?.remoteClientId && finalDmg > 0 && window.ShiestyMP) {
      window.ShiestyMP.sendEvent({
        kind: 'dmg_peer',
        to: target.remoteClientId,
        dmg: Math.round(finalDmg),
        isAbility: Boolean(isAbility)
      });
    }
    // Elden Ring Poise Damage on Jungle Mini-Bosses & Epic Bosses!
    if (!isBurnTick && target.homeX !== undefined && target.maxPoise > 0 && attacker?.def) {
      const isPlunge = (attacker.plungeWindow || 0) > 0 || (attacker.z || 0) > 18;
      const pDmg = isPlunge ? 34 : (opts?.isUlt ? 38 : (isAbility ? 22 : 7));
      applyBossPoiseDamage(target, pDmg, attacker);
      if (target.staggerTimer > 0 && attacker.isPlayer) addSfx(target.x, target.y - 68, 'RIPOSTE!', '#fde047', 16, 'crit');
    }
    if (target.def && finalDmg > 0) target.dmgTaken = (target.dmgTaken || 0) + finalDmg;
    if (attacker && attacker.def && finalDmg > 0 && attacker.team !== target.team) {
      attacker.dmgDealt = (attacker.dmgDealt || 0) + finalDmg;
      if (isStructTurret || isCore) attacker.turretDmg = (attacker.turretDmg || 0) + finalDmg;
    }
    if (target.def && attacker && attacker.def && attacker.team !== target.team) {
      if (!target.recentAttackers) target.recentAttackers = new Map();
      target.recentAttackers.set(attacker, time);
    }

    if ((target.tier === 'outer' || target.tier === 'inner') && target.plates > 0 && target.hp > 0) {
      if (target.hp / target.maxHp <= target.plates * 0.25) {
        target.plates--;
        if (attacker && attacker.def) {
          const rolePlateBonus = attacker.roleTag === 'top' ? 35 : 0;
          attacker.gold += 140 + rolePlateBonus;
          if (attacker.isPlayer) { if (window.SFX) window.SFX.plateBreak(); addSfx(target.x, target.y - 44, `GOLEM PLATE +${140 + rolePlateBonus}G!`, '#ffd700', 18); }
        }
        spawnParticles(target.x, target.y, '#ffd700', 14, 210);
      }
    }

    if (!isBurnTick && attacker && attacker.lifesteal > 0 && attacker.hp > 0 && finalDmg > 0) {
      const healMult = (attacker.grievousTimer > 0 ? 0.60 : 1.0) * (1 + (attacker.healPower || 0));
      recordHeal(attacker, finalDmg * attacker.lifesteal * healMult * 0.72);
    }
    if (!isBurnTick && attacker && attacker.hasGrievous && target.def) target.grievousTimer = 3.0;
    if (!isBurnTick && attacker && target.hp > 0 && (target.def || target.laneY !== undefined || target.homeX !== undefined)) {
      if (isAbility && attacker.voidBurnDps > 0) {
        target.burnTimer = 2.5; target.burnDps = Math.max(target.burnDps || 0, attacker.voidBurnDps); target.burnOwner = attacker;
        if (!(target.burnTick > 0)) target.burnTick = 0.5;
      } else if (!isAbility && attacker.redBuff > 0) {
        target.burnTimer = 2.5; target.burnDps = Math.max(target.burnDps || 0, 24); target.burnOwner = attacker;
        if (!(target.burnTick > 0)) target.burnTick = 0.5;
        if (target.def && (target.trapProcCd || 0) <= 0) {
          target.trapProcCd = 6.0;
          MOBA ? MOBA.applyCC(target, 'trapped', 0.45) : (target.trapped = Math.max(target.trapped || 0, 0.45));
        }
      }
      // Strict 2-CC: Winter's Spindle traps foes briefly on internal 6s per-target CD!
      if (attacker.frostSlowDur > 0 && target.def && (target.trapProcCd || 0) <= 0) {
        target.trapProcCd = 6.0;
        MOBA ? MOBA.applyCC(target, 'trapped', Math.min(0.85, attacker.frostSlowDur)) : (target.trapped = Math.max(target.trapped || 0, 0.6));
      }
    }
    if (target.def && target.hp > 0 && target.hp <= target.maxHp * 0.35) tryTriggerKingAegis(target);

    if (attacker && attacker.def && target.def && attacker.team !== target.team) {
      for (const t of turrets) {
        if (t.hp > 0 && t.team === target.team && dist(attacker, t) <= t.range) {
          if (t.target !== attacker && attacker.isPlayer && turretWarnCooldown <= 0) { if (window.SFX) window.SFX.turretWarn(); turretWarnCooldown = 1.4; }
          t.target = attacker;
          t.diveAggro = true;
        }
      }
      for (const m of minions) { if (m.team === target.team && m.hp > 0 && dist(m, attacker) < 260) { m.aggroTarget = attacker; m.aggroTimer = 2.2; } }
    }

    if (!isBurnTick && isAbility && target) {
      damageWorldStructureInRadius(target.x, target.y, 128, 72, attacker ? attacker.x : target.x, attacker ? attacker.y : target.y, { isAbility: true, isUlt: Boolean(opts?.isUlt) });
    }
    if (!isBurnTick) {
      const pCol = attacker?.def?.accent || (dmgType === 'magic' ? '#38bdf8' : '#ffd700');
      spawnParticles(target.x, target.y, pCol, isAbility ? 10 : 5, 165);
      if (target.def || target.isBoss || isAbility) {
        emitVFX('hit_impact', target.x, target.y, { z: target.z || 0, r: isAbility ? 78 : 54, color: pCol, life: 0.24 });
      }
      if (attacker && attacker.isPlayer && finalDmg > 0) {
        if (window.SFX) {
          if (isAbility && window.SFX.hitMagic) window.SFX.hitMagic();
          else if (!isAbility) window.SFX.hitThud();
        }
        const isCrit = Boolean(opts?.isCrit);
        const popCol = isCrit ? '#fde047' : (dmgType === 'magic' ? '#60a5fa' : (dmgType === 'true' ? '#f8fafc' : '#fb923c'));
        addSfx(target.x + (Math.random() - 0.5) * 16, target.y - 30, isCrit ? `-${finalDmg}!` : `-${finalDmg}`, popCol, isCrit ? 22 : (isAbility ? 18 : 14), isCrit ? 'crit' : (dmgType === 'magic' ? 'magic' : (dmgType === 'true' ? 'true' : 'phys')));
      }
    }

    if (!isBurnTick && attacker && target && attacker.baronBuff > 0 && attacker.def && (target.range || target.isGuardianDragon)) {
      attacker.siegeHits = ((attacker.siegeHits || 0) + 1);
      if (attacker.siegeHits % 3 === 0) {
        const siegeDmg = 180;
        target.hp -= siegeDmg;
        emitVFX('hit_impact', target.x, target.y, { z: 3, r: 96, color: '#e879f9', life: 0.34 });
        if (attacker.isPlayer) addSfx(target.x, target.y - 52, `VOID SIEGE -${siegeDmg}!`, '#e879f9', 18);
      }
    }

    if (target.hp <= 0) {
      if (target.type === 'honeyfruit' || target.type === 'relic_crate' || target.type === 'bridge_rune') {
        target.respawn = target.type === 'bridge_rune' ? 90 : (target.type === 'relic_crate' ? 75 : 45);
        if (window.SFX) window.SFX.pickup();
        if (attacker && attacker.def) {
          if (target.type === 'relic_crate') {
            attacker.gold += 32; attacker.crateBonus = (attacker.crateBonus || 0) + 0.20;
            attacker.kiteBoost = Math.max(attacker.kiteBoost || 0, 3.0);
            recordHeal(attacker, 70);
            addSfx(target.x, target.y - 28, 'RELIC +32G & +SPEED!', '#fbbf24', 17);
          } else if (target.type === 'bridge_rune') {
            attacker.gold += 45; attacker.overdrive = Math.max(attacker.overdrive || 0, 6.0);
            recordHeal(attacker, 130);
            addSfx(target.x, target.y - 32, 'BRIDGE SPIRIT RUNE!', '#67e8f9', 19, 'status');
          } else {
            const healAmt = Math.round(185 * (attacker.grievousTimer > 0 ? 0.60 : 1.0) * (1 + (attacker.healPower || 0)));
            recordHeal(attacker, healAmt);
            addSfx(target.x, target.y - 24, `+${healAmt} HP HONEYFRUIT!`, '#4ade80', 17);
          }
        }
        return;
      }
      if (target.laneY !== undefined && !target.def) {
        const isMedicDrop = target.type === 'medic';
        emitVFX('minion_death', target.x, target.y, { color: target.team === 'blue' ? 0x38bdf8 : 0xf43f5e, team: target.team, life: 0.65 });
        const gVal = Math.round((target.goldValue || 28) * (1 + (attacker?.crateBonus || 0) * 0.25));
        const xpVal = target.xpValue || 34;
        if (attacker && attacker.def) {
          const isMeleeSecure = getChampAtkRange(attacker) <= 135 || dist(attacker, target) <= 130;
          attacker.cs++;
          if (isMeleeSecure) {
            // Authentic Deadlock Melee Auto-Secure: grants 100% instantly (+ medic sustain if medic!)
            attacker.gold += gVal; attacker.xp += xpVal;
            if (isMedicDrop) recordHeal(attacker, 65 * (attacker.grievousTimer > 0 ? 0.6 : 1));
            if (attacker.isPlayer) {
              if (window.SFX) window.SFX.lastHit();
              addSfx(target.x, target.y - 26, isMedicDrop ? `MEDIC SECURE +${gVal}G +65HP` : `MELEE SECURE +${gVal}G`, '#4ade80', 17);
              spawnParticles(target.x, target.y, '#4ade80', 8, 140);
            }
          } else {
            // Ranged Last-Hit -> 50% instant + 50% Floating Soul Orb (SECURE or DENY!)
            const halfG = Math.ceil(gVal * 0.5), orbG = Math.max(8, gVal - halfG);
            const halfX = Math.ceil(xpVal * 0.5), orbX = Math.max(10, xpVal - halfX);
            attacker.gold += halfG; attacker.xp += halfX;
            soulOrbs.push({
              id: minionSeq++, ownerTeam: attacker.team, owner: attacker, isMedicOrb: isMedicDrop,
              x: target.x + (Math.random() - 0.5) * 20, y: target.y + (Math.random() - 0.5) * 20,
              z: 18, vx: (Math.random() - 0.5) * 18, vy: (Math.random() - 0.5) * 14,
              gold: isMedicDrop ? Math.round(orbG * 1.5) : orbG, xp: isMedicDrop ? Math.round(orbX * 1.5) : orbX, life: 2.6, maxLife: 2.6
            });
            if (attacker.isPlayer) {
              if (window.SFX) window.SFX.lastHit();
              addSfx(target.x, target.y - 26, isMedicDrop ? `+${halfG}G • EMERALD ORB!` : `+${halfG}G • SHOOT ORB!`, isMedicDrop ? '#34d399' : '#fde047', 16);
            }
          }
        } else if (champions.some((c) => c.respawn <= 0 && dist(c, target) <= 620)) {
          // Trooper killed by minions near a champion still floats a contested orb!
          const ownerTeam = target.team === 'blue' ? 'red' : 'blue';
          soulOrbs.push({
            id: minionSeq++, ownerTeam, owner: null, isMedicOrb: isMedicDrop,
            x: target.x, y: target.y, z: 18, vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 14,
            gold: Math.max(10, Math.round(gVal * (isMedicDrop ? 0.82 : 0.55))), xp: Math.max(12, Math.round(xpVal * (isMedicDrop ? 0.82 : 0.55))), life: 2.6, maxLife: 2.6
          });
        }
        return;
      }
      if (target.def) {
        target.respawn = Math.min(26, 6 + Math.floor(time / 48)); target.lastRespawnMax = target.respawn; target.hp = 0; target.deaths++; target.deathAnim = 0.65;
        target.lastKilledBy = attacker?.def
          ? { name: attacker.def.name, id: attacker.def.id, method: isAbility ? (attacker.def.abilities?.[attacker.lastCastSlot || 'q']?.name || 'ABILITY') : 'BASIC ATTACK' }
          : (opts?.isTurret ? { name: 'CITADEL GUARDIAN', id: null, method: 'GOLEM / DRAGON FIRE' } : { name: 'JUNGLE BEAST', id: null, method: 'CAMP STRIKE' });
        const shutdown = target.killStreak >= 2 ? target.killStreak * 100 : 0; target.killStreak = 0;
        impactFlash = 0.16; screenShake = 14; hitStop = 0.085;
        emitVFX('kill_pillar', target.x, target.y, { r: 165, color: attacker?.def?.accent || '#ffd700', life: 1.15 });
        spawnParticles(target.x, target.y, attacker?.def?.accent || '#fde047', 18, 250);
        if (window.SFX) window.SFX.ko();
        addSfx(target.x, target.y - 26, shutdown > 0 ? 'SHUTDOWN!' : 'ELIMINATED!', attacker?.def?.accent || '#f43f5e', 26, 'status');
        if (target.team === 'red') blueKills++; else redKills++;
        // League-style 10s Assist Credit + 100% Parkour Cooldown Reset!
        if (target.recentAttackers) {
          for (const [assister, tStamp] of target.recentAttackers.entries()) {
            if (assister && assister !== attacker && assister.def && time - tStamp <= 10.0) {
              assister.assists++; assister.gold += 150; assister.xp += 85;
              triggerParkourTakedownReset(assister);
              if (assister.isPlayer) addSfx(assister.x, assister.y - 32, 'ASSIST +150G', '#38bdf8', 16);
            }
          }
          target.recentAttackers.clear();
        }
        if (attacker && attacker.def) {
          attacker.kills++; attacker.killStreak++;
          triggerParkourTakedownReset(attacker);
          const fb = !firstBloodDone ? 120 : 0; firstBloodDone = true;
          attacker.gold += 300 + shutdown + fb; attacker.xp += 170 + shutdown;
          if (attacker.isPlayer) {
            const labels = fb > 0 ? ['FIRST BLOOD!'] : ['ELIMINATION', 'DOUBLE DROP', 'TRIPLE THREAT', 'UNTOUCHABLE', 'SHIESTY-LIKE', 'SOVEREIGN OF SHIESTY'];
            const title = fb > 0 ? 'FIRST BLOOD!' : labels[Math.min(labels.length - 1, Math.max(0, attacker.killStreak - 1))];
            const bannerCol = attacker.killStreak >= 5 ? '#fde047' : (attacker.killStreak >= 3 ? '#f97316' : '#ef4444');
            triggerCutIn(title, `${attacker.def.name} SLAIN ${target.def.name} (+${300 + shutdown + fb}G)`, bannerCol, attacker.def.id, attacker.killStreak >= 4);
          }
          if (window.AdaptiveAI && aiPolicy) {
            if (!attacker.isPlayer) window.AdaptiveAI.recordCombatEvent(aiPolicy, attacker.roleTag, 1.0, 'kill');
            if (!target.isPlayer) window.AdaptiveAI.recordCombatEvent(aiPolicy, target.roleTag, -1.0, 'death');
          }
          addFeed(`${attacker.def.name} eliminated ${target.def.name}${fb > 0 ? ' (FIRST BLOOD!)' : (shutdown > 0 ? ` (+${shutdown}G SHUTDOWN)` : '')}!`);
        }
        return;
      }
      if (target.homeX !== undefined) {
        target.respawn = target.respawnCd || 55;
        if (attacker && attacker.def) {
          attacker.gold += target.gold; attacker.xp += target.xp; attacker.cs += target.isBoss ? 5 : 1;
          if (target.buffType === 'blue') {
            attacker.blueBuff = 90; if (attacker.isPlayer && window.SFX) window.SFX.buffGain();
            addSfx(attacker.x, attacker.y - 38, `+${target.gold}G • AZURE BOON (-20% CD)`, '#38bdf8', 18);
          } else if (target.buffType === 'red') {
            attacker.redBuff = 90; if (attacker.isPlayer && window.SFX) window.SFX.buffGain();
            addSfx(attacker.x, attacker.y - 38, `+${target.gold}G • EMBER BOON (BURN + TRAP)`, '#f97316', 18);
          } else if (!target.isBoss && attacker.isPlayer) {
            if (window.SFX) window.SFX.lastHit();
            addSfx(target.x, target.y - 28, `CAMP +${target.gold}G`, '#ffd700', 18);
          }
        }
        if (target.isBoss) {
          impactFlash = 0.18; screenShake = 15;
          if (window.SFX) window.SFX.dragonRoar();
          const kTeam = attacker?.team || 'blue';
          champions.filter((al) => al.team === kTeam).forEach((al) => {
            al.gold += target.gold; al.xp += target.xp;
            if (target.monsterType === 'void_leviathan') {
              // LEVIATHAN'S SOVEREIGNTY (120s Team Raid Reward!)
              al.baronBuff = 120; al.shield = Math.max(al.shield || 0, 350);
              al.hp = Math.min(al.maxHp, al.hp + 450);
              if (al.isPlayer) addSfx(al.x, al.y - 44, `SOVEREIGNTY! +${target.gold}G +350 SHIELD`, '#e879f9', 19);
            } else if (target.isGuardianDragon) {
              al.hp = Math.min(al.maxHp, al.hp + 300);
            } else {
              al.dmgMult += 0.12; al.speedMult += 0.08; al.hp = Math.min(al.maxHp, al.hp + 280);
            }
          });
          const subTxt = target.monsterType === 'void_leviathan'
            ? `${kTeam.toUpperCase()} CLAIMED LEVIATHAN'S SOVEREIGNTY (120s: +35% DMG, +30% AS, +15% SPD, VOID SIEGE!)`
            : (target.isGuardianDragon ? `THE ${target.team.toUpperCase()} ANCIENT CORE LOST ITS -35% DRAGON GUARD!` : `${kTeam.toUpperCase()} TEAM CLAIMED +${target.gold}G & BUFF`);
          triggerCutIn(`${target.name} SLAIN!`, subTxt, target.monsterType === 'void_leviathan' ? '#c084fc' : '#f97316');
          addFeed(`${attacker?.def?.name || kTeam} slew ${target.name}!`);
        }
        return;
      }
      if (target.range && !target.def) {
        impactFlash = 0.14; screenShake = 12; if (attacker && attacker.def) attacker.gold += 220;
        if (target.tier === 'inhib') {
          if (target.team === 'red') blueSeals++; else redSeals++;
          addSfx(target.x, target.y - 26, 'BASE SEAL SHATTERED!', '#ffd700', 22);
          if ((target.team === 'red' && blueSeals === 2) || (target.team === 'blue' && redSeals === 2)) {
            triggerCutIn('CORE UNSEALED — SLAY THE GUARDIAN DRAGON!', 'CORE TAKES -35% DMG WHILE ITS LETHAL DRAGON LIVES!', target.team === 'red' ? '#f59e0b' : '#ef4444');
          }
        } else addSfx(target.x, target.y - 26, 'GOLEM DESTROYED (+220G)', '#ffd700', 20);
        addFeed(`${target.team.toUpperCase()} ${target.tier.toUpperCase()} Golem Guardian destroyed!`);
        return;
      }
      if (isCore) finishMatch(target.team !== player.team);
    }
  }

  function getEnemyUnits(team) {
    const out = [];
    champions.forEach((c) => { if (c.team !== team && c.respawn <= 0) out.push(c); });
    minions.forEach((m) => { if (m.team !== team && m.hp > 0) out.push(m); });
    turrets.forEach((t) => { if (t.team !== team && t.hp > 0) out.push(t); });
    cores.forEach((c) => { if (c.team !== team && c.hp > 0) out.push(c); });
    return out;
  }

  function getDamageableTargets(team) {
    const out = getEnemyUnits(team);
    crates.forEach((cr) => { if (cr.respawn <= 0) out.push(cr); });
    jungleBosses.forEach((jb) => { if (jb.respawn <= 0 && jb.team !== team) out.push(jb); });
    return out;
  }

  const getChampAtkRange = (c) => (c.def.atkRange || 68) + (c.bonusRange || 0) + ((c.z || 0) >= 16 ? 32 : 0) + ((c.groundZ || 0) >= 16 ? 45 : 0) + ((c.ascendTimer > 0 && c.ascendRole === 'bot') ? 110 : 0);
  const getTargetReachBonus = (target) => (target && target.isGuardianDragon && (target.z || 0) < 60) ? 40 : 0;

  function releaseAutoAttack(c, target) {
    if (!target || target.hp <= 0 || target.respawn > 0) return;
    const isRanged = c.def.atkRange > 135 || (c.ascendTimer > 0 && c.ascendRole === 'bot');
    const isStarfall = c.ascendTimer > 0 && c.ascendRole === 'bot';
    const isDragonRider = c.ascendTimer > 0 && c.ascendRole === 'jungle';
    c.autoCount++;
    const windAs = (c.windstrideTimer || 0) > 0 ? 1.32 : 1.0;
    const starAs = isStarfall ? 1.45 : 1.0;
    const spdFactor = Math.max(0.45, c.atkSpdMult || 1.0) * (c.overdrive > 0 ? 1.28 : 1.0) * windAs * starAs;
    c.cds.atk = (c.def.atkCd || 0.56) / spdFactor;
    c.angle = Math.atan2(target.y - c.y, target.x - c.x);
    c.smearTimer = 0.18; c.smearAngle = c.angle;
    c.perchStealthReveal = 2.2;
    c.animAction = isRanged ? 'ranged_shot' : 'melee_slash';
    c.animMax = isRanged ? 0.18 : 0.22; c.animTimer = c.animMax;

    // Silky Kiting Stride boost (enhanced by Stormfeather Bow!) after striking champions/monsters!
    if (c.isPlayer && (target.def || target.homeX !== undefined)) c.kiteBoost = c.hasStormfeather ? 0.72 : 0.42;

    // Active auto-attack damage, Spellblade & Crit Roll (+25% crit during Starfall Barrage!) — zero passive bonuses!
    const effCrit = (c.critChance || 0) + (isStarfall ? 0.25 : 0);
    const isCrit = effCrit > 0 && Math.random() < effCrit;
    let spellbladeBonus = 0;
    if (c.spellbladeTimer > 0 && c.hasSpellblade) {
      c.spellbladeTimer = 0;
      spellbladeBonus = 75 + c.def.atkDmg * 0.30;
      emitVFX('hit_impact', target.x, target.y, { z: target.z || 0, r: 88, color: '#fde047', life: 0.30 });
      if (c.isPlayer) addSfx(target.x, target.y - 46, 'SPELLBLADE!', '#fde047', 19, 'status');
    }
    const baseAutoDmg = c.def.atkDmg + spellbladeBonus;

    if (c.isPlayer && window.SFX) isRanged ? window.SFX.autoRanged() : window.SFX.autoMelee();
    if (isRanged) {
      const pSpeed = c.def.projSpeed || 1100;
      projectiles.push({
        x: c.x, y: c.y, z: c.z || 0,
        vx: Math.cos(c.angle) * pSpeed, vy: Math.sin(c.angle) * pSpeed,
        homingTarget: target, speed: pSpeed, projStyle: c.def.projStyle || 'orb',
        owner: c, team: c.team, dmg: baseAutoDmg, dmgType: 'physical', isCrit,
        color: isCrit ? '#fde047' : (c.frostSlowDur > 0 ? '#38bdf8' : c.def.accent), r: 10,
        life: 0.88, maxLife: 0.88
      });
      if (c.cleaveSplash > 0) {
        const cr = 72;
        getDamageableTargets(c.team).forEach((t) => { if (t !== target && dist(t, target) <= cr + (t.r || 16)) dealDamage(c, t, c.def.atkDmg * c.cleaveSplash * 0.5, false, { dmgType: 'physical' }); });
      }
    } else {
      dealDamage(c, target, baseAutoDmg, false, { dmgType: 'physical', isCrit });
      if (c.def.id === 'sprite626') addSfx(target.x, target.y - 16, 'bonk', '#84cc16', 16);
      if (c.cleaveSplash > 0) {
        const cr = c.cleaveRange || 95;
        emitVFX('ultra_w', target.x, target.y, { r: cr * 0.65, life: 0.22 });
        getDamageableTargets(c.team).forEach((t) => { if (t !== target && dist(t, target) <= cr + (t.r || 16)) dealDamage(c, t, c.def.atkDmg * c.cleaveSplash, false, { dmgType: 'physical' }); });
      }
    }
    // Dragon Rider Endgame [T]: Dragonfire AoE splash on every attack!
    if (isDragonRider) {
      const fireDmg = 110 + (c.lvl || 1) * 18;
      emitVFX('hit_impact', target.x, target.y, { r: 105, color: '#f97316', life: 0.34 });
      getDamageableTargets(c.team).forEach((t) => {
        if (t !== target && dist(t, target) <= 115 + (t.r || 16)) dealDamage(c, t, fireDmg, true, { dmgType: 'magic' });
      });
    }
    // Starfall Barrage Endgame [T]: 2 extra homing star-bolts on every attack!
    if (isStarfall) {
      const extras = getDamageableTargets(c.team).filter((t) => t !== target && dist(c, t) <= getChampAtkRange(c) + 80).slice(0, 2);
      const starTargets = extras.length >= 2 ? extras : (extras.length === 1 ? [extras[0], target] : [target, target]);
      starTargets.forEach((st, si) => {
        const sa = Math.atan2(st.y - c.y, st.x - c.x) + (si === 0 ? -0.18 : 0.18);
        projectiles.push({
          x: c.x, y: c.y, z: 12,
          vx: Math.cos(sa) * 1180, vy: Math.sin(sa) * 1180,
          homingTarget: st, speed: 1180, projStyle: 'royal_bolt',
          owner: c, team: c.team, dmg: Math.round(baseAutoDmg * 0.42), dmgType: 'magic', isCrit: false,
          color: '#fde047', r: 9, life: 0.9, maxLife: 0.9
        });
      });
    }
    // Uncle Lu Overclocked Rig R: chain-lightning arc sparks on every auto attack!
    if (c.def.id === 'uncle_lu' && c.overdrive > 0) {
      getDamageableTargets(c.team).filter((t) => t !== target && dist(t, target) <= 145).slice(0, 2).forEach((t) => {
        dealDamage(c, t, 35 * (1 + (c.abRank.r || 1) * 0.2), true, { dmgType: 'magic' });
        emitVFX('hit_impact', t.x, t.y, { r: 46, color: '#22d3ee', life: 0.20 });
      });
    }
  }

  function refreshAbilitySlotUI(c) {
    if (!c || !c.isPlayer) return;
    const def = c.def;
    ['q', 'w', 'e', 'r'].forEach((k) => {
      const ab = def.abilities[k]; if (!ab) return;
      const maxR = k === 'r' ? 3 : 5;
      const rank = c.abRank[k] || 0;
      const slotEl = document.querySelector(`.ab-slot[data-slot="${k}"]`);
      if (slotEl) slotEl.classList.toggle('unlearned', rank === 0);
      const icEl = document.getElementById(`ab-${k}-icon`);
      if (icEl) icEl.innerHTML = abImgHtml(def.id, k, ab.name);
      const nmEl = document.getElementById(`ab-${k}-name`);
      if (nmEl) nmEl.textContent = ab.name;
      const pip = document.getElementById(`pip-${k}`);
      if (pip) {
        pip.classList.toggle('upgraded', rank > 0);
        pip.textContent = '◆'.repeat(rank) + '◇'.repeat(maxR - rank);
      }
      const curDmgPct = Math.round((1 + Math.max(0, rank - 1) * 0.24) * 100);
      const curCd = (ab.cd * c.cdMult * Math.pow(0.92, Math.max(0, rank - 1))).toFixed(1);
      const ccTxt = ab.cc || '';
      const ccCls = /STUN/i.test(ccTxt) ? 'cc-stun' : (/TRAP/i.test(ccTxt) ? 'cc-trap' : (/HEAL/i.test(ccTxt) ? 'cc-heal' : ''));
      const tip = document.getElementById(`tip-${k}`);
      if (tip) {
        tip.innerHTML = `<b>${ab.name}</b><div class="tip-chips"><span>${k.toUpperCase()} &bull; LV ${rank}/${maxR}</span><span>CD ${curCd}s</span><span>${curDmgPct}%</span>${ccTxt ? `<span class="${ccCls}">${ccTxt}</span>` : ''}</div>${ab.desc}`;
      }
    });
  }

  function refreshRoleUtilityUI(c) {
    if (!c || !c.isPlayer) return;
    const role = c.roleTag || 'top';
    const tipG = document.getElementById('tip-g');
    const tipT = document.getElementById('tip-t');
    if (tipG) {
      if (role === 'jungle') tipG.innerHTML = `<b>Wild Rend</b><div class="tip-chips"><span>ACTIVE [G]</span><span>CD 22s</span><span class="cc-heal">+140 HP</span></div>True DMG burst to nearest monster or boss.`;
      else if (role === 'bot') tipG.innerHTML = `<b>Windstride</b><div class="tip-chips"><span>BOT [G]</span><span>CD 22s</span><span>2.5s</span></div>+32% Attack Speed &amp; +24% Move Speed surge.`;
      else tipG.innerHTML = `<b>Iron Fortify</b><div class="tip-chips"><span>TOP [G]</span><span>CD 24s</span><span>SHIELD</span></div>Absorbs DMG &amp; cleanses TRAPPED.`;
    }
    if (tipT) {
      if (role === 'jungle') tipT.innerHTML = `<b>Dragon Rider</b><div class="tip-chips"><span>LV 10 / 7:00</span><span>CD 55s</span><span>12s</span></div>Mount a Wyrm: fly over walls &amp; water, +35% SPD, +350 shield, fire splash autos.`;
      else if (role === 'bot') tipT.innerHTML = `<b>Starfall Barrage</b><div class="tip-chips"><span>LV 10 / 7:00</span><span>CD 55s</span><span>12s</span></div>+140 range, +45% AS, +25% crit, and 2 extra homing star-bolts per attack.`;
      else tipT.innerHTML = `<b>Titan Colossus</b><div class="tip-chips"><span>LV 10 / 7:00</span><span>CD 55s</span><span>12s</span></div>+600 HP, CC immune, +80% siege DMG, and shockwave slam.`;
    }
  }

  function triggerRoleActive(c) {
    if (!c || c.respawn > 0 || c.stun > 0 || (c.cds.g || 0) > 0) return false;
    const role = c.roleTag || 'top';
    cancelShrineTeleport(c);
    if (role === 'jungle') {
      const mTargets = jungleBosses.filter((jb) => jb.respawn <= 0 && !jb.isGuardianDragon && dist(c, jb) <= 460).sort((a, b) => dist(c, a) - dist(c, b));
      const cTargets = champions.filter((e) => e.team !== c.team && e.respawn <= 0 && dist(c, e) <= 460).sort((a, b) => dist(c, a) - dist(c, b));
      const target = mTargets[0] || cTargets[0];
      const dmg = mTargets[0] ? (420 + (c.lvl || 1) * 45) : (120 + (c.lvl || 1) * 12);
      const healAmt = Math.round(140 * (c.grievousTimer > 0 ? 0.60 : 1.0) * (1 + (c.healPower || 0)));
      c.hp = Math.min(c.maxHp, c.hp + healAmt);
      if (target) {
        emitVFX('hit_impact', target.x, target.y, { r: 105, color: '#fde047', life: 0.4 });
        dealDamage(c, target, dmg, true, { dmgType: 'true' });
      }
      c.cds.g = 22 * c.cdMult;
      if (c.isPlayer) { if (window.SFX) window.SFX.ability(); addSfx(c.x, c.y - 40, `WILD REND! +${healAmt} HP`, '#fde047', 18, 'status'); }
    } else if (role === 'bot') {
      c.windstrideTimer = 2.5;
      c.cds.g = 22 * c.cdMult;
      emitVFX('aerial_cast', c.x, c.y, { z: c.z || 0, life: 0.45 });
      if (c.isPlayer) { if (window.SFX) window.SFX.buffGain(); addSfx(c.x, c.y - 40, 'WINDSTRIDE! (+32% AS)', '#38bdf8', 18, 'status'); }
    } else {
      const shAmt = 240 + (c.lvl || 1) * 25;
      c.shield = (c.shield || 0) + shAmt;
      c.trapped = 0;
      c.cds.g = 24 * c.cdMult;
      emitVFX('level_up', c.x, c.y, { z: c.groundZ || 0, life: 0.45 });
      if (c.isPlayer) { if (window.SFX) window.SFX.buffGain(); addSfx(c.x, c.y - 40, `IRON FORTIFY (+${shAmt})`, '#f0be42', 18, 'status'); }
    }
    return true;
  }

  function triggerEndgameAscension(c) {
    if (!c || c.respawn > 0 || (c.cds.t || 0) > 0) return false;
    if ((c.lvl || 1) < 10 && time < 420) {
      if (c.isPlayer) addSfx(c.x, c.y - 38, 'ASCEND UNLOCKS LV 10 OR 7:00', '#f59e0b', 15);
      return false;
    }
    const role = c.roleTag || 'top';
    c.ascendRole = role;
    c.ascendTimer = 12.0;
    c.cds.t = 55;
    cancelShrineTeleport(c);
    impactFlash = Math.max(impactFlash, 0.14); screenShake = Math.max(screenShake, 12);
    if (window.SFX) window.SFX.dragonRoar();
    if (role === 'jungle') {
      c.shield = (c.shield || 0) + 350;
      c.trapped = 0;
      emitVFX('kill_pillar', c.x, c.y, { r: 190, color: 0xf97316, life: 0.9 });
      if (c.isPlayer) triggerCutIn('DRAGON RIDER!', 'SOAR OVER WALLS & WATER — DRAGONFIRE SPLASH (12s)!', '#f97316');
      addFeed(`${c.def.name} mounted the DRAGON RIDER!`, 'boss', c.team);
    } else if (role === 'bot') {
      emitVFX('kill_pillar', c.x, c.y, { r: 190, color: 0xfde047, life: 0.9 });
      if (c.isPlayer) triggerCutIn('STARFALL BARRAGE!', '+140 RANGE • +45% AS • +25% CRIT • HOMING STAR-BOLTS (12s)!', '#fde047');
      addFeed(`${c.def.name} ignited STARFALL BARRAGE!`, 'boss', c.team);
    } else {
      c.maxHp += 600;
      c.hp = Math.min(c.maxHp, c.hp + 600);
      c.stun = 0; c.trapped = 0;
      emitVFX('leviathan_slam', c.x, c.y, { r: 215, life: 0.72 });
      getDamageableTargets(c.team).forEach((t) => {
        if (dist(c, t) <= 215) {
          dealDamage(c, t, 140 + (c.lvl || 1) * 16, true, { dmgType: 'physical' });
          if (t.def && MOBA) MOBA.applyCC(t, 'stun', 0.65);
        }
      });
      if (c.isPlayer) triggerCutIn('TITAN COLOSSUS!', '+600 HP • CC IMMUNE • +80% SIEGE DMG (12s)!', '#f0be42');
      addFeed(`${c.def.name} ascended into TITAN COLOSSUS!`, 'boss', c.team);
    }
    return true;
  }

  function rankUpSkill(c, k) {
    if (!c || c.skillPoints <= 0) return false;
    const maxR = k === 'r' ? 3 : 5;
    if (c.abRank[k] >= maxR) return false;
    if (k === 'r' && c.lvl < (c.abRank.r === 0 ? 6 : (c.abRank.r === 1 ? 11 : 16))) return false;
    if (k !== 'r' && c.abRank[k] >= Math.ceil(c.lvl / 2)) return false;
    c.skillPoints--; c.abRank[k]++;
    if (c.isPlayer) {
      if (window.SFX) window.SFX.upgrade();
      refreshAbilitySlotUI(c);
      addSfx(c.x, c.y - 38, `${k.toUpperCase()} RANK ${c.abRank[k]}!`, '#fde047', 19, 'status');
      updateHUD();
    }
    return true;
  }

  // Removed random level-up talent rolls per user request (clean natural level growth + manual Q/W/E/R rank-ups!)

  function castAbility(c, slot, tx, ty, opts = null) {
    if (c.respawn > 0 || c.stun > 0) return;

    if (slot === 'ward') {
      if (c.cds.ward > 0) return;
      const ang = Math.atan2(ty - c.y, tx - c.x);
      const d = Math.min(420, Math.hypot(tx - c.x, ty - c.y));
      const wx = clamp(c.x + Math.cos(ang) * d, 40, WORLD.w - 40), wy = clamp(c.y + Math.sin(ang) * d, 40, WORLD.h - 40);
      wards.push({ id: wardSeq++, team: c.team, x: wx, y: wy, r: 420, life: 60 });
      c.cds.ward = 45; if (c.isPlayer && window.SFX) window.SFX.ward();
      addSfx(wx, wy - 22, 'WARD PLACED (60s)', '#4ade80', 14); return;
    }

    if (c.cds[slot] > 0) return;
    if (slot !== 'f') cancelShrineTeleport(c);
    c.perchDecisionTimer = 0;
    c.perchStealthReveal = 2.2;
    c.holdPosition = false;

    if (slot === 'd') {
      if ((c.trapped || 0) > 0) { if (c.isPlayer) addSfx(c.x, c.y - 34, 'TRAPPED!', '#4ade80', 15); return; }
      const ang = Math.atan2(ty - c.y, tx - c.x);
      const sx = c.x, sy = c.y;
      const d = Math.min(385, Math.max(150, Math.hypot(tx - c.x, ty - c.y)));
      let nx = c.x + Math.cos(ang) * d, ny = c.y + Math.sin(ang) * d;
      if (pointInsideWall(nx, ny, c.r) && (c.z || 0) < 46) {
        for (let extra = 24; extra <= 180; extra += 24) {
          const px = c.x + Math.cos(ang) * (d + extra), py = c.y + Math.sin(ang) * (d + extra);
          if (!pointInsideWall(px, py, c.r)) { nx = px; ny = py; break; }
        }
      }
      c.x = nx; c.y = ny; pushOutOfWalls(c, c.r);
      c.windupTimer = 0; c.dodgeIframe = 0.34;
      c.animAction = 'cast_dash'; c.lastCastSlot = 'e'; c.dashTimer = 0.28; c.animMax = 0.30; c.animTimer = 0.30;
      emitVFX('flash_burst', c.x, c.y, { z: c.z || 0, life: 0.36 });
      emitVFX('dash_afterimage', sx, sy, { z: c.z || 0, color: '#fde047', life: 0.34 });
      if (c.isPlayer) { screenShake = Math.max(screenShake, 1.5); }
      addSfx(c.x, c.y - 24, 'FLASH!', '#fde047', 16, 'status');
      c.cds.d = 16.0 * c.cdMult * (c.blueBuff > 0 ? 0.85 : 1) * (c.dashCdFactor || 1);
      if (!opts?.fromNet && activeMP && c?.isPlayer && window.ShiestyMP) {
        window.ShiestyMP.sendEvent({ kind: 'cast', slot: 'd', tx: Math.round(tx), ty: Math.round(ty) });
      }
      return;
    }

    if (slot === 'f') {
      const sh = findAlliedShrineAt(c, 14);
      if (sh) {
        startShrineTeleport(c, sh);
      } else {
        const nearSh = findNearestAlliedShrine(c);
        if (c.isPlayer) {
          tpPingTimer = 3.5;
          addSfx(c.x, c.y - 30, nearSh ? `WALK TO ${nearSh.label} TO TELEPORT!` : 'WALK TO AN ALLIED WAYSHRINE!', '#38bdf8', 16, 'status');
        }
      }
      return;
    }

    const ab = c.def.abilities[slot]; if (!ab) return;
    if ((c.trapped || 0) > 0 && ab.shape === 'dash') {
      if (c.isPlayer) addSfx(c.x, c.y - 34, 'TRAPPED! DASH BLOCKED', '#4ade80', 15);
      return;
    }
    if (slot === 'r' && c.lvl < 6) { if (c.isPlayer) addSfx(c.x, c.y - 26, 'ULT UNLOCKS AT LV 6', '#ef4444', 15); return; }
    // Smart auto-learn on first Q/W/E/R press if player has an unspent point -> zero friction!
    if (c.abRank[slot] === 0) {
      if (c.skillPoints > 0 && rankUpSkill(c, slot)) { /* learned! */ }
      else { if (c.isPlayer) addSfx(c.x, c.y - 26, 'LEVEL UP TO LEARN', '#f59e0b', 14); return; }
    }

    const rank = Math.max(1, c.abRank[slot]);
    const rankDmg = 1 + (rank - 1) * 0.24;
    const upCd = Math.pow(0.92, Math.max(0, rank - 1));
    c.cds[slot] = ab.cd * c.cdMult * upCd * (c.blueBuff > 0 ? 0.80 : 1.0);
    if (!opts?.fromNet && activeMP && c?.isPlayer && window.ShiestyMP && ['q', 'w', 'e', 'r'].includes(slot)) {
      window.ShiestyMP.sendEvent({ kind: 'cast', slot, tx: Math.round(tx), ty: Math.round(ty) });
    }
    c.windupTimer = 0;
    if (c.isPlayer && ['q', 'w', 'e', 'r'].includes(slot)) {
      const slotEl = document.querySelector(`.ab-slot[data-slot="${slot}"]`);
      if (slotEl) { slotEl.classList.remove('just-cast'); void slotEl.offsetWidth; slotEl.classList.add('just-cast'); setTimeout(() => slotEl.classList.remove('just-cast'), 290); }
      const angFp = Math.atan2(ty - c.y, tx - c.x);
      castFootprints.push({
        shape: ab.shape === 'cone' ? 'cone' : (ab.shape === 'line' || ab.shape === 'dash' ? 'line' : 'circle'),
        x: c.x, y: c.y, r: ab.radius || 125, outerR: ab.radius || 125,
        length: ab.range || 240, halfW: (ab.width || 62) * 0.5, halfAngle: (ab.angle || 0.6) * 0.5,
        angle: angFp, color: c.def.accent || '#38bdf8', groundZ: c.groundZ || 0, life: 0.38, maxLife: 0.38
      });
    }
    if (c.hasSpellblade) c.spellbladeTimer = 4.0;
    // Heartbloom Chalice Mythic Aura: heal self & nearby allies on spell cast (4s CD)!
    if (c.hasHeartbloom && (c.heartbloomCd || 0) <= 0) {
      c.heartbloomCd = 4.0;
      const hbAmt = Math.round((65 + (c.lvl || 1) * 4) * (1 + (c.healPower || 0)));
      champions.forEach((al) => {
        if (al.team === c.team && al.respawn <= 0 && dist(al, c) <= 260) {
          const eff = Math.round(hbAmt * (al.grievousTimer > 0 ? 0.60 : 1.0));
          recordHeal(al, eff);
          if (al.isPlayer || c.isPlayer) addSfx(al.x, al.y - 36, `+${eff} HP`, '#4ade80', 14, 'heal');
        }
      });
      zones.push({ x: c.x, y: c.y, r: 220, color: '#4ade80', life: 0.42, maxLife: 0.42 });
    }

    // Pure Active Cast Scaling (zero passive mid-air damage bonus!)
    const isAerial = (c.z || 0) > (c.groundZ || 0) + 14;
    if (isAerial) {
      c.vz = Math.max(c.vz || 0, 108);
      c.airCastTimer = 0.28;
      emitVFX('aerial_cast', c.x, c.y, { z: c.z, life: 0.36 });
      if (c.isPlayer && window.SFX) window.SFX.aerialCast();
    }
    const scale = rankDmg;
    const isUltCast = slot === 'r';
    c.lastCastSlot = slot;
    if (ab.shape === 'dash') c.dashTimer = 0.28;
    c.animAction = isUltCast ? 'cast_ult' : (slot === 'q' ? 'cast_burst' : (slot === 'e' ? 'cast_dash' : 'cast_burst'));
    c.animMax = isUltCast ? 0.46 : 0.28; c.animTimer = c.animMax;

    if (isUltCast) {
      hitStop = 0.085;
      screenShake = Math.max(screenShake, 10);
      impactFlash = Math.max(impactFlash, 0.14);
      if (window.SFX) c.def.isJoke ? window.SFX.cough() : window.SFX.ult();
      triggerCutIn(ab.name.toUpperCase(), `${c.def.name.toUpperCase()} — FINAL STRIKE!`, c.def.accent, c.def.id, true);
      tryTriggerKingAegis(c);
    } else if (c.isPlayer && window.SFX && !isAerial) window.SFX.ability();
    emitVFX('cast_flash', c.x, c.y, { z: c.z || 0, r: isUltCast ? 115 : 54, color: c.def.accent, life: isUltCast ? 0.38 : 0.20 });

    // League Aim-Assist + Velocity Lead + Exact Indicator Range Clamp!
    const targets = getDamageableTargets(c.team);
    const aimMaxRange = ab.range || ((slot === 'r' || c.def.atkRange > 135) ? 460 : 360);
    const aim = MOBA ? MOBA.resolveSkillshotAim(c, tx, ty, aimMaxRange, targets, 92) : { tx, ty, angle: Math.atan2(ty - c.y, tx - c.x) };
    tx = aim.tx; ty = aim.ty;
    const ang = aim.angle; c.angle = ang;
    const spellOpts = { dmgType: 'magic', isUlt: isUltCast };
    const physOpts = { dmgType: 'physical', isUlt: isUltCast };

    if (c.def.id === 'sprite626') {
      if (slot === 'q') { c.x += Math.cos(ang) * 44; c.y += Math.sin(ang) * 44; pushOutOfWalls(c, c.r); applyCCTracked(c, c, 'stun', 0.4); emitVFX('gp_q', c.x, c.y, { life: 0.9 }); addSfx(c.x, c.y - 22, 'MY BACK!!', '#84cc16', 20); targets.forEach((t) => { if (dist(c, t) < 88) applyAbilityHit(c, t, 'q', 1, 'physical', physOpts); }); }
      else if (slot === 'w') { emitVFX('gp_w', c.x, c.y, { life: 1.0 }); addSfx(c.x, c.y - 24, 'LOST MY GLASSES!', '#84cc16', 17); }
      else if (slot === 'e') { c.trapped = 1.4; emitVFX('gp_e', c.x, c.y, { life: 1.1 }); addSfx(c.x, c.y - 28, '"BACK IN MY DAY..."', '#84cc16', 17); }
      else if (slot === 'r') { impactFlash = 0.2; screenShake = 16; invertCanvas = 0.55; emitVFX('gp_r', c.x, c.y, { life: 1.6, r: 240 }); addSfx(c.x, c.y - 36, '626% AURA!! *cough*', '#84cc16', 26); targets.forEach((t) => { if (dist(c, t) < 280) applyAbilityHit(c, t, 'r', 6, 'magic', spellOpts); }); }
      return;
    }

    if (c.def.id === 'jb') {
      if (slot === 'q') {
        const ox = c.x, oy = c.y, d = Math.min(320, Math.hypot(tx - c.x, ty - c.y));
        c.x += Math.cos(ang) * d; c.y += Math.sin(ang) * d; pushOutOfWalls(c, c.r);
        c.smearTimer = 0.24; emitVFX('dash_afterimage', ox, oy, { z: c.z || 0, color: '#facc15', life: 0.42 });
        emitVFX('jb_q', ox, oy, { tx: c.x, ty: c.y, angle: ang, life: 0.45 });
        targets.forEach((t) => {
          const l2 = Math.max(1, (c.x - ox) ** 2 + (c.y - oy) ** 2);
          const u = clamp(((t.x - ox) * (c.x - ox) + (t.y - oy) * (c.y - oy)) / l2, 0, 1);
          if (Math.hypot(t.x - (ox + u * (c.x - ox)), t.y - (oy + u * (c.y - oy))) < 74) {
            applyAbilityHit(c, t, 'q', 84 * scale, 'physical', physOpts); t.ledgerMark = 6;
            if (t.def) applyCCTracked(c, t, 'stun', 0.5);
          }
        });
      } else if (slot === 'w') {
        projectiles.push({ x: c.x, y: c.y, vx: Math.cos(ang) * 840, vy: Math.sin(ang) * 840, projStyle: 'monowire', owner: c, team: c.team, abSlot: 'w', dmg: 76 * scale, dmgType: 'physical', color: c.def.accent, r: 27, pierce: true, hitSet: new Set(), trapOnHit: 1.1, pullFrac: 0.30, markLedger: true, life: 0.72, maxLife: 0.72 });
        emitVFX('jb_w', c.x, c.y, { life: 0.35 });
      } else if (slot === 'e') {
        let count = 0;
        targets.forEach((t) => {
          if (t.ledgerMark > 0 && dist(c, t) <= 680) {
            t.ledgerMark = 0; count++;
            const execMult = t.maxHp > 0 && (t.hp / t.maxHp) < 0.50 ? 1.32 : 1.0;
            emitVFX('jb_e', t.x, t.y, { life: 0.55 });
            applyAbilityHit(c, t, 'e', 102 * scale * execMult, 'magic', spellOpts);
          }
        });
        if (count > 0) {
          c.overdrive = Math.max(c.overdrive, 2.4);
          c.cds.q = Math.max(0, (c.cds.q || 0) - 1.5 * count);
          if (c.isPlayer) addSfx(c.x, c.y - 42, `OVERCLOCK ×${count}!`, '#22d3ee', 17, 'status');
        } else addSfx(c.x, c.y - 20, 'NO MARKS', '#d6c39c', 13);
      } else if (slot === 'r') {
        c.vz = Math.max(c.vz || 0, 320); c.overdrive = Math.max(c.overdrive, 5.5); invertCanvas = 0.65; impactFlash = 0.16; screenShake = 14; c.cds.q = 0;
        if (c.isPlayer) addSfx(c.x, c.y - 54, 'SANDEVISTAN INJECTED!', '#22d3ee', 20, 'status');
        emitVFX('jb_r', c.x, c.y, { r: 265, life: 0.85 });
        targets.forEach((t) => { if (dist(c, t) < 265) { applyAbilityHit(c, t, 'r', 180 * scale, 'physical', physOpts); t.ledgerMark = 6; if (t.def) applyCCTracked(c, t, 'stun', 0.48); } });
      }
    } else if (c.def.id === 'abu') {
      if (slot === 'q') {
        projectiles.push({ x: c.x, y: c.y, vx: Math.cos(ang) * 900, vy: Math.sin(ang) * 900, projStyle: 'royal_bolt', owner: c, team: c.team, abSlot: 'q', dmg: 88 * scale, dmgType: 'magic', color: c.def.accent, r: 30, pierce: true, hitSet: new Set(), bonusVsMarked: 1.25, trapOnHit: 0.85, markLedger: true, life: 0.62, maxLife: 0.62 });
        emitVFX('abu_q', c.x + Math.cos(ang) * Math.min(260, Math.hypot(tx - c.x, ty - c.y)), c.y + Math.sin(ang) * Math.min(260, Math.hypot(tx - c.x, ty - c.y)), { r: 120, life: 0.65 });
      } else if (slot === 'w') {
        const nearChamps = champions.filter((e) => e.team !== c.team && e.respawn <= 0 && dist(c, e) <= 260).length;
        c.shield += 130 + 35 * rank + nearChamps * 45;
        emitVFX('abu_w', c.x, c.y, { r: 200, life: 0.55 });
        targets.forEach((t) => { if (dist(c, t) < 200) { applyAbilityHit(c, t, 'w', 80 * scale, 'magic', spellOpts); if (t.def) applyCCTracked(c, t, 'stun', 0.65); } });
      } else if (slot === 'e') {
        effigies.push({ x: tx, y: ty, r: 18, team: c.team, owner: c, hp: 220, maxHp: 220, life: 8.0, fireCd: 0.45, color: c.def.accent });
        emitVFX('abu_e', tx, ty, { r: 135, life: 0.65 });
        targets.forEach((t) => { if (dist({ x: tx, y: ty }, t) < 135) applyAbilityHit(c, t, 'e', 64 * scale, 'magic', spellOpts); });
      } else if (slot === 'r') {
        impactFlash = 0.16; screenShake = 14;
        c.shield += 280 + 60 * rank;
        c.overdrive = Math.max(c.overdrive, 6.0);
        zones.push({ x: c.x, y: c.y, r: 270, color: '#f0be42', life: 5.5, maxLife: 5.5, pullBorder: true, dotDps: 44 * scale, dotTick: 0.5, drainOwner: true, followOwner: true, owner: c });
        targets.forEach((t) => { if (dist(c, t) < 270) { applyAbilityHit(c, t, 'r', 155 * scale, 'magic', spellOpts); if (t.def) applyCCTracked(c, t, 'stun', 0.85); } });
        emitVFX('abu_r', c.x, c.y, { r: 270, life: 4.5 });
        if (c.isPlayer) addSfx(c.x, c.y - 54, 'FOR I AM ABU!', '#fde047', 24, 'status');
      }
    } else if (c.def.id === 'uncle_lu') {
      if (slot === 'q') {
        projectiles.push({ x: c.x, y: c.y, vx: Math.cos(ang) * 860, vy: Math.sin(ang) * 860, speed: 860, projStyle: 'code_wave', owner: c, team: c.team, abSlot: 'q', dmg: 74 * scale, dmgType: 'magic', color: c.def.accent, r: 30, pierce: true, boomerang: true, hitSet: new Set(), life: 1.24, maxLife: 1.24 });
        emitVFX('lu_q', c.x, c.y, { angle: ang, tx, ty, life: 0.55 });
      } else if (slot === 'w') {
        emitVFX('lu_w', tx, ty, { r: 145, life: 0.72 });
        zones.push({
          x: tx, y: ty, r: 145, color: '#38d9f5', life: 1.65, maxLife: 1.65,
          delayedBoom: true, boomAt: 1.0, owner: c,
          onBoom: () => {
            emitVFX('lu_w', tx, ty, { r: 145, life: 0.6 });
            getDamageableTargets(c.team).forEach((t) => {
              if (t.hp > 0 && t.respawn <= 0 && dist({ x: tx, y: ty }, t) < 155) {
                if (t.def) { t.x = lerp(t.x, tx, 0.55); t.y = lerp(t.y, ty, 0.55); pushOutOfWalls(t, t.r); applyCCTracked(c, t, 'trapped', 1.25); }
                applyAbilityHit(c, t, 'w', 88 * scale, 'magic', spellOpts);
              }
            });
          }
        });
      } else if (slot === 'e') {
        const ox = c.x, oy = c.y; c.vz = Math.max(c.vz || 0, 260);
        c.x += Math.cos(ang) * 220; c.y += Math.sin(ang) * 220; pushOutOfWalls(c, c.r);
        c.shield += 95 + 25 * rank;
        effigies.forEach((ef) => { if (ef.owner === c) ef.fireCd = 0; });
        emitVFX('dash_afterimage', ox, oy, { z: c.z || 0, color: '#38d9f5', life: 0.36 });
        emitVFX('lu_e', c.x, c.y, { r: 170, life: 0.58 });
        targets.forEach((t) => { if (dist(c, t) < 170 && !(t.def && (t.z || 0) >= 26)) { applyAbilityHit(c, t, 'e', 92 * scale, 'magic', spellOpts); if (t.def) { t.vz = 280; applyCCTracked(c, t, 'stun', 0.75); } } });
      } else if (slot === 'r') {
        impactFlash = 0.16; screenShake = 13;
        c.overdrive = 6.0; c.cds.q = 0;
        for (let di = 0; di < 3; di++) {
          const da = ang + (di * Math.PI * 2) / 3;
          effigies.push({
            x: clamp(tx + Math.cos(da) * 115, 60, WORLD.w - 60),
            y: clamp(ty + Math.sin(da) * 115, 60, WORLD.h - 60),
            r: 16, team: c.team, owner: c, hp: 220, maxHp: 220,
            life: 7.5, fireCd: 0.25, isClaudeDrone: true,
            dmg: Math.round(38 * scale), color: '#38d9f5'
          });
        }
        zones.push({ x: tx, y: ty, r: 240, color: '#38d9f5', life: 4.5, maxLife: 4.5, dotDps: 36 * scale, dotTick: 0.5, trapZone: true, owner: c });
        targets.forEach((t) => { if (dist({ x: tx, y: ty }, t) < 240) applyAbilityHit(c, t, 'r', 95 * scale, 'magic', spellOpts); });
        emitVFX('lu_r', tx, ty, { r: 240, life: 2.2 });
        if (c.isPlayer) addSfx(tx, ty - 54, 'CLAUDE TAKEOVER!', '#38d9f5', 24, 'status');
      }
    } else if (c.def.id === 'icy_bur') {
      if (slot === 'q') {
        targets.forEach((t) => {
          if (dist(c, t) <= 130) {
            applyAbilityHit(c, t, 'q', 84 * scale, 'physical', physOpts);
            if (t.def) { t.brittle = 3.0; applyCCTracked(c, t, 'trapped', 0.55); }
          }
        });
        projectiles.push({ x: c.x, y: c.y, vx: Math.cos(ang) * 920, vy: Math.sin(ang) * 920, projStyle: 'frost_arrow', owner: c, team: c.team, abSlot: 'q', dmg: 84 * scale, dmgType: 'physical', color: c.def.accent, r: 28, pierce: true, hitSet: new Set(), trapOnHit: 0.7, applyBrittle: true, refundOnChamp: 1.4, life: 0.52, maxLife: 0.52 });
        emitVFX('icy_q', c.x + Math.cos(ang) * 70, c.y + Math.sin(ang) * 70, { angle: ang, r: 120, life: 0.45 });
      } else if (slot === 'w') {
        emitVFX('icy_w', tx, ty, { r: 130, life: 1.2 });
        zones.push({ x: tx, y: ty, r: 130, color: '#7be6fa', life: 3.5, maxLife: 3.5, pushBarrier: true, owner: c });
        targets.forEach((t) => {
          if (dist({ x: tx, y: ty }, t) < 135) {
            const shatter = (t.brittle || 0) > 0 || (t.trapped || 0) > 0;
            applyAbilityHit(c, t, 'w', 88 * scale * (shatter ? 1.28 : 1.0), 'magic', spellOpts);
            if (t.def) {
              const pa = Math.atan2(t.y - ty, t.x - tx);
              t.x = tx + Math.cos(pa) * 96; t.y = ty + Math.sin(pa) * 96; pushOutOfWalls(t, t.r);
              if (shatter) applyCCTracked(c, t, 'stun', 0.75);
              else applyCCTracked(c, t, 'trapped', 0.85);
            }
          }
        });
      } else if (slot === 'e') {
        c.animAction = 'cast_burst'; c.animMax = 0.32; c.animTimer = 0.32;
        c.vz = Math.max(c.vz || 0, 300); c.vaultSpin = 0.9;
        c.x += Math.cos(ang) * 255; c.y += Math.sin(ang) * 255; pushOutOfWalls(c, c.r);
        let hitChamp = false;
        targets.forEach((t) => {
          if (dist(c, t) <= 145) {
            applyAbilityHit(c, t, 'e', 94 * scale, 'physical', physOpts);
            if (t.def) { hitChamp = true; applyCCTracked(c, t, 'stun', 0.6); }
          }
        });
        if (hitChamp) recordHeal(c, Math.round((c.maxHp - c.hp) * 0.10));
        damageWorldStructureInRadius(c.x, c.y, 145, 110, c.x, c.y, { isAbility: true });
        emitVFX('icy_e', c.x, c.y, { angle: ang, tx: c.x, ty: c.y, life: 0.45 });
      } else if (slot === 'r') {
        impactFlash = 0.16; screenShake = 13;
        c.x = tx; c.y = ty; pushOutOfWalls(c, c.r); c.vz = 260;
        c.shield += 240 + 50 * rank; c.overdrive = Math.max(c.overdrive, 4.5);
        zones.push({ x: tx, y: ty, r: 235, color: '#7be6fa', life: 4.2, maxLife: 4.2, pullBorder: true, trapZone: true, dotDps: 42 * scale, dotTick: 0.5, owner: c });
        emitVFX('icy_r', tx, ty, { r: 235, life: 4.2 });
        targets.forEach((t) => { if (dist({ x: tx, y: ty }, t) < 235) { applyAbilityHit(c, t, 'r', 120 * scale, 'magic', spellOpts); if (t.def) applyCCTracked(c, t, 'trapped', 1.2); } });
        if (c.isPlayer) addSfx(tx, ty - 54, 'PUT EM IN THE COOP!', '#7be6fa', 24, 'status');
      }
    } else if (c.def.id === 'demon') {
      if (slot === 'q') {
        emitVFX('demon_q', c.x, c.y, { angle: ang, life: 0.52 });
        targets.forEach((t) => {
          if (dist(c, t) < 340) {
            const ta = Math.atan2(t.y - c.y, t.x - c.x);
            if (Math.abs(Math.atan2(Math.sin(ta - ang), Math.cos(ta - ang))) < 0.72) {
              applyAbilityHit(c, t, 'q', 86 * scale, 'physical', physOpts);
              t.burnTimer = 2.5; t.burnDps = 20 * scale; t.burnOwner = c; if (!(t.burnTick > 0)) t.burnTick = 0.5;
              if (t.def) { t.x = lerp(t.x, c.x, 0.52); t.y = lerp(t.y, c.y, 0.52); pushOutOfWalls(t, t.r); applyCCTracked(c, t, 'trapped', 1.0); }
            }
          }
        });
      } else if (slot === 'w') {
        const ox = c.x, oy = c.y; c.vz = Math.max(c.vz || 0, 390);
        c.x += Math.cos(ang) * 245; c.y += Math.sin(ang) * 245; pushOutOfWalls(c, c.r);
        emitVFX('dash_afterimage', ox, oy, { z: c.z || 0, color: '#ff6a00', life: 0.40 });
        emitVFX('demon_w', ox, oy, { tx: c.x, ty: c.y, angle: ang, life: 0.48 });
        targets.forEach((t) => { if (dist(c, t) < 155) { applyAbilityHit(c, t, 'w', 92 * scale, 'physical', physOpts); if (t.def) { t.vz = 340; applyCCTracked(c, t, 'stun', 0.65); } } });
      } else if (slot === 'e') {
        emitVFX('demon_e', c.x, c.y, { r: 220, life: 0.72 });
        let totalDrain = 0;
        targets.forEach((t) => {
          if (dist(c, t) < 220 && !(t.def && (t.z || 0) >= 26)) {
            const bonus = ((t.trapped || 0) > 0 || (t.burnTimer || 0) > 0) ? 1.25 : 1.0;
            const dmgAmt = 90 * scale * bonus;
            applyAbilityHit(c, t, 'e', dmgAmt, 'magic', spellOpts);
            totalDrain += dmgAmt * 0.45;
          }
        });
        if (totalDrain > 0) recordHeal(c, Math.round(Math.min(340, totalDrain) * (c.grievousTimer > 0 ? 0.6 : 1.0) * (1 + (c.healPower || 0))));
      } else if (slot === 'r') {
        invertCanvas = 3.2; c.overdrive = 5.5; c.shield += 200 + 45 * rank; impactFlash = 0.16; screenShake = 14;
        zones.push({ x: c.x, y: c.y, r: 265, color: '#ff6b2b', life: 5.0, maxLife: 5.0, dotDps: 40 * scale, dotTick: 0.5, drainOwner: true, followOwner: true, owner: c });
        emitVFX('demon_r', c.x, c.y, { r: 265, life: 1.8 });
        targets.forEach((t) => { if (dist(c, t) < 265) { applyAbilityHit(c, t, 'r', 175 * scale, 'magic', spellOpts); if (t.def) applyCCTracked(c, t, 'stun', 0.75); } });
      }
    } else if (c.def.id === 'ultra') {
      if (slot === 'q') {
        const empowered = (c.scorchBoost || 0) > 0;
        if (empowered) { c.scorchBoost = 0; if (c.isPlayer) addSfx(c.x, c.y - 44, 'OVERCHARGED KA-RA-CHI +30%!', '#fde047', 18, 'status'); }
        const ex = c.x + Math.cos(ang) * 580, ey = c.y + Math.sin(ang) * 580;
        const beamW = empowered ? 78 : 64;
        emitVFX('ultra_q', c.x, c.y, { tx: ex, ty: ey, angle: ang, life: 0.52 });
        if (c.isPlayer) addSfx(c.x + Math.cos(ang) * 90, c.y + Math.sin(ang) * 90 - 40, 'KA-RA-CHI!', '#fde047', 20, 'status');
        let refunded = false;
        targets.forEach((t) => {
          const l2 = Math.max(1, (ex - c.x) ** 2 + (ey - c.y) ** 2);
          const u = clamp(((t.x - c.x) * (ex - c.x) + (t.y - c.y) * (ey - c.y)) / l2, 0, 1);
          if (Math.hypot(t.x - (c.x + u * (ex - c.x)), t.y - (c.y + u * (ey - c.y))) < beamW) {
            const refract = (t.ledgerMark > 0 || (t.trapped || 0) > 0 || (t.gapShock || 0) > 0);
            const mult = (empowered ? 1.30 : 1.0) * (refract ? 1.30 : 1.0);
            applyAbilityHit(c, t, 'q', 96 * scale * mult, 'magic', spellOpts);
            t.burnTimer = 2.5; t.burnDps = 20 * scale; t.burnOwner = c; if (!(t.burnTick > 0)) t.burnTick = 0.5;
            if (refract && !refunded) { refunded = true; c.cds.q = Math.max(0, (c.cds.q || 0) - 1.5); }
          }
        });
      } else if (slot === 'w') {
        c.shield += 95 + 28 * rank;
        emitVFX('ultra_w', tx, ty, { r: 135, life: 0.58 });
        targets.forEach((t) => {
          const d = dist({ x: tx, y: ty }, t);
          if (d < 165) {
            if (t.def && d >= 45) { t.x = lerp(t.x, tx, 0.42); t.y = lerp(t.y, ty, 0.42); pushOutOfWalls(t, t.r); }
            t.ledgerMark = 4.5;
            applyAbilityHit(c, t, 'w', 82 * scale, 'magic', spellOpts);
            if (t.def) applyCCTracked(c, t, 'trapped', 0.95);
          }
        });
      } else if (slot === 'e') {
        const ox = c.x, oy = c.y; c.vz = Math.max(c.vz || 0, 320); c.scorchBoost = 4.5;
        c.overdrive = Math.max(c.overdrive, 1.8);
        c.x += Math.cos(ang) * 265; c.y += Math.sin(ang) * 265; pushOutOfWalls(c, c.r);
        emitVFX('dash_afterimage', ox, oy, { z: c.z || 0, color: '#38bdf8', life: 0.38 });
        emitVFX('ultra_e', ox, oy, { tx: c.x, ty: c.y, angle: ang, life: 0.5 });
        targets.forEach((t) => {
          const l2 = Math.max(1, (c.x - ox) ** 2 + (c.y - oy) ** 2);
          const u = clamp(((t.x - ox) * (c.x - ox) + (t.y - oy) * (c.y - oy)) / l2, 0, 1);
          if (Math.hypot(t.x - (ox + u * (c.x - ox)), t.y - (oy + u * (c.y - oy))) < 82) applyAbilityHit(c, t, 'e', 78 * scale, 'magic', spellOpts);
        });
      } else if (slot === 'r') {
        const ox = c.x, oy = c.y;
        const fx = Math.cos(ang), fy = Math.sin(ang);
        const px = -fy, py = fx;
        impactFlash = 0.18; screenShake = 15;
        targets.forEach((t) => {
          if (dist({ x: ox, y: oy }, t) <= 440) {
            const ta = Math.atan2(t.y - oy, t.x - ox);
            if (Math.abs(Math.atan2(Math.sin(ta - ang), Math.cos(ta - ang))) <= 0.68) {
              applyAbilityHit(c, t, 'r', 165 * scale, 'magic', spellOpts);
              if (t.def) {
                t.x += fx * 260; t.y += fy * 260; pushOutOfWalls(t, t.r);
                t.gapShock = 4.0;
                applyCCTracked(c, t, 'stun', 0.7);
              }
            }
          }
        });
        c.x -= fx * 85; c.y -= fy * 85; pushOutOfWalls(c, c.r); c.vz = 240;
        const midX = ox + fx * 165, midY = oy + fy * 165;
        zones.push({
          x: midX, y: midY, r: 210, color: '#fde047', life: 4.0, maxLife: 4.0,
          pushBarrier: true, dotDps: 36 * scale, dotTick: 0.5, scale, owner: c,
          barrierLine: {
            ax: midX - px * 195, ay: midY - py * 195,
            bx: midX + px * 195, by: midY + py * 195,
            nx: fx, ny: fy, halfThick: 34
          }
        });
        emitVFX('ultra_r', midX, midY, { r: 220, angle: ang, tx: midX + px * 195, ty: midY + py * 195, life: 1.6 });
        if (c.isPlayer) addSfx(midX, midY - 52, 'MIND THE GAP!', '#fde047', 24, 'status');
      }
    } else if (c.def.id === 'smoke') {
      if (slot === 'q') {
        projectiles.push({ x: c.x, y: c.y, vx: Math.cos(ang) * 780, vy: Math.sin(ang) * 780, projStyle: 'smoke_ribbon', owner: c, team: c.team, abSlot: 'q', dmg: 86 * scale, dmgType: 'magic', color: c.def.accent, r: 32, pierce: true, hitSet: new Set(), applyBurnDps: 24, bonusVsMarked: 1.30, consumeMark: true, life: 0.80, maxLife: 0.80 });
        emitVFX('smoke_q', c.x, c.y, { tx, ty, angle: ang, life: 0.8 });
      } else if (slot === 'w') {
        emitVFX('smoke_w', tx, ty, { r: 165, life: 0.72 });
        zones.push({ x: tx, y: ty, r: 165, color: '#c59df7', life: 3.2, maxLife: 3.2, trapZone: true, dotDps: 30 * scale, dotTick: 0.5, owner: c });
        targets.forEach((t) => { if (dist({ x: tx, y: ty }, t) < 165) { t.ledgerMark = 5.5; applyAbilityHit(c, t, 'w', 84 * scale, 'magic', spellOpts); if (t.def) applyCCTracked(c, t, 'trapped', 1.0); } });
      } else if (slot === 'e') {
        const ox = c.x, oy = c.y;
        effigies.push({ x: ox, y: oy, r: 18, team: c.team, owner: c, hp: 140, maxHp: 140, life: 1.6, fireCd: 99, isDecoy: true, dmg: Math.round(72 * scale), color: '#c59df7' });
        c.x += Math.cos(ang) * 230; c.y += Math.sin(ang) * 230; pushOutOfWalls(c, c.r);
        c.invis = 1.8; c.overdrive = Math.max(c.overdrive, 1.8);
        emitVFX('smoke_e', ox, oy, { life: 1.2 });
      } else if (slot === 'r') {
        impactFlash = 0.16; screenShake = 14;
        const cxZ = c.x + Math.cos(ang) * 190, cyZ = c.y + Math.sin(ang) * 190;
        zones.push({ x: cxZ, y: cyZ, r: 185, color: '#d97706', life: 2.6, maxLife: 2.6, dotDps: 36 * scale, dotTick: 0.5, trapZone: true, owner: c });
        emitVFX('smoke_r', c.x, c.y, { angle: ang, r: 245, life: 2.2 });
        targets.forEach((t) => {
          if (dist(c, t) <= 430) {
            const ta = Math.atan2(t.y - c.y, t.x - c.x);
            if (Math.abs(Math.atan2(Math.sin(ta - ang), Math.cos(ta - ang))) <= 0.68) {
              applyAbilityHit(c, t, 'r', 160 * scale, 'magic', spellOpts);
              if (t.def) {
                applyCCTracked(c, t, 'stun', 1.35);
                targets.forEach((st) => {
                  if (st !== t && st.hp > 0 && st.respawn <= 0 && dist(t, st) <= 135) {
                    dealDamage(c, st, 55 * scale, true, { dmgType: 'magic' });
                  }
                });
              }
            }
          }
        });
        if (c.isPlayer) addSfx(c.x, c.y - 54, 'FACE OF CLAY!', '#c59df7', 24, 'status');
      }
    } else if (c.def.id === 'jay_money') {
      if (slot === 'q') {
        projectiles.push({ x: c.x, y: c.y, vx: Math.cos(ang) * 1060, vy: Math.sin(ang) * 1060, projStyle: 'royal_bolt', owner: c, team: c.team, abSlot: 'q', dmg: 88 * scale, dmgType: 'physical', color: '#10b981', r: 24, pierce: true, stopOnChamp: true, ricochetCount: 2, bonusVsMarked: 1.30, consumeMark: true, goldOnHit: 20, hitSet: new Set(), life: 0.62, maxLife: 0.62 });
        emitVFX('jm_q', c.x, c.y, { angle: ang, tx, ty, life: 0.5 });
      } else if (slot === 'w') {
        emitVFX('jm_w', tx, ty, { r: 150, life: 0.72 });
        zones.push({
          x: tx, y: ty, r: 150, color: '#fbbf24', life: 1.0, maxLife: 1.0,
          delayedBoom: true, boomAt: 0.55, owner: c,
          onBoom: () => {
            emitVFX('jm_w', tx, ty, { r: 150, life: 0.65 });
            getDamageableTargets(c.team).forEach((t) => {
              if (t.hp > 0 && t.respawn <= 0 && dist({ x: tx, y: ty }, t) < 150) {
                t.ledgerMark = 6;
                applyAbilityHit(c, t, 'w', 90 * scale, 'physical', physOpts);
                if (t.def) {
                  applyCCTracked(c, t, 'stun', 0.75);
                  c.gold += 35;
                  if (c.isPlayer) addSfx(t.x, t.y - 42, '+35g', '#fbbf24', 15);
                }
              }
            });
          }
        });
      } else if (slot === 'e') {
        const ox = c.x, oy = c.y;
        c.x += Math.cos(ang) * 260; c.y += Math.sin(ang) * 260; pushOutOfWalls(c, c.r);
        c.shield += 115 + 35 * rank;
        emitVFX('jm_e', ox, oy, { tx: c.x, ty: c.y, angle: ang, life: 0.48 });
        targets.forEach((t) => { if (dist(c, t) < 115) applyAbilityHit(c, t, 'e', 74 * scale, 'physical', physOpts); });
        const dartTargets = targets.filter((t) => t.hp > 0 && t.respawn <= 0 && dist(c, t) <= 380).sort((a, b) => dist(c, a) - dist(c, b)).slice(0, 2);
        dartTargets.forEach((dtg) => {
          const da = Math.atan2(dtg.y - c.y, dtg.x - c.x);
          projectiles.push({ x: c.x, y: c.y, vx: Math.cos(da) * 980, vy: Math.sin(da) * 980, speed: 980, projStyle: 'royal_bolt', owner: c, team: c.team, dmg: 44 * scale, dmgType: 'physical', homingTarget: dtg, color: '#fbbf24', r: 10, life: 0.75 });
        });
      } else if (slot === 'r') {
        zones.push({
          x: tx, y: ty, r: 225, color: '#fbbf24', life: 1.35, maxLife: 1.35,
          delayedBoom: true, boomAt: 0.80, owner: c,
          onBoom: () => {
            impactFlash = 0.18; screenShake = 15;
            emitVFX('jm_r', tx, ty, { r: 225, life: 1.4 });
            let killedChamp = false;
            getDamageableTargets(c.team).forEach((t) => {
              if (t.hp > 0 && t.respawn <= 0 && dist({ x: tx, y: ty }, t) < 225) {
                const execBonus = Math.min(420, Math.max(0, t.maxHp - t.hp) * 0.28);
                const wasAlive = t.def && t.hp > 0 && !(t.respawn > 0);
                applyAbilityHit(c, t, 'r', 165 * scale + execBonus, 'physical', physOpts);
                if (t.def && t.hp > 0 && !(t.respawn > 0)) applyCCTracked(c, t, 'trapped', 1.1);
                if (wasAlive && (t.hp <= 0 || t.respawn > 0)) killedChamp = true;
              }
            });
            if (killedChamp) {
              c.gold += 150;
              c.cds.r = (c.cds.r || 0) * 0.60;
              if (c.isPlayer) addSfx(tx, ty - 52, 'DEAD ON ARRIVAL! +150g', '#fde047', 24, 'status');
            } else if (c.isPlayer) {
              addSfx(tx, ty - 52, 'DEAD ON ARRIVAL!', '#fde047', 22, 'status');
            }
          }
        });
        if (c.isPlayer) addSfx(tx, ty - 42, 'DOA LOCKED...', '#fbbf24', 18, 'status');
      }
    } else if (c.def.id === 'king_jan_un') {
      if (slot === 'q') {
        emitVFX('kju_q', c.x, c.y, { angle: ang, life: 0.5 });
        targets.forEach((t) => {
          if (dist(c, t) < 480) {
            const ta = Math.atan2(t.y - c.y, t.x - c.x);
            if (Math.abs(Math.atan2(Math.sin(ta - ang), Math.cos(ta - ang))) < 0.46) {
              t.ledgerMark = 5.5;
              applyAbilityHit(c, t, 'q', 84 * scale, 'magic', spellOpts);
              if (t.def) { t.x += Math.cos(ta) * 65; t.y += Math.sin(ta) * 65; pushOutOfWalls(t, t.r); applyCCTracked(c, t, 'trapped', 0.9); }
            }
          }
        });
      } else if (slot === 'w') {
        c.shield += 165 + 42 * rank;
        c.overdrive = Math.max(c.overdrive, 1.8);
        emitVFX('kju_w', c.x, c.y, { r: 205, life: 0.58 });
        targets.forEach((t) => { if (dist(c, t) < 205) { applyAbilityHit(c, t, 'w', 78 * scale, 'physical', physOpts); if (t.def) { t.vz = 300; applyCCTracked(c, t, 'stun', 0.65); } } });
      } else if (slot === 'e') {
        projectiles.push({ x: c.x, y: c.y, vx: Math.cos(ang) * 780, vy: Math.sin(ang) * 780, projStyle: 'ember_orb', owner: c, team: c.team, abSlot: 'e', dmg: 90 * scale, dmgType: 'magic', color: '#ef4444', r: 30, splashR: 105, splashDmg: 50 * scale, applyBurnDps: 24, bonusVsMarked: 1.30, consumeMark: true, stunOnMark: 0.45, life: 0.85, maxLife: 0.85 });
        emitVFX('kju_e', c.x, c.y, { tx, ty, angle: ang, life: 0.5 });
      } else if (slot === 'r') {
        zones.push({
          x: tx, y: ty, r: 270, color: '#ef4444', life: 2.4, maxLife: 2.4,
          dotDps: 42 * scale, dotTick: 0.5, delayedBoom: true, boomAt: 1.75, owner: c,
          onBoom: () => {
            impactFlash = 0.18; screenShake = 16;
            emitVFX('kju_r', tx, ty, { r: 270, life: 1.3 });
            getDamageableTargets(c.team).forEach((t) => {
              if (t.hp > 0 && t.respawn <= 0 && dist({ x: tx, y: ty }, t) < 270) {
                applyAbilityHit(c, t, 'r', 185 * scale, 'magic', spellOpts);
                if (t.def) applyCCTracked(c, t, 'stun', 1.0);
              }
            });
            if (c.isPlayer) addSfx(tx, ty - 50, 'BOOM! PARADE DAY!', '#ef4444', 24, 'status');
          }
        });
      }
    }
  }

  function cCanDiveOnto(c, foe) {
    return Boolean(c && foe && foe.def && !c.leapArc && c.parkourUsedThisChain && ((c.groundZ || 0) >= 18 || (c.parkourChain || 0) > 0) && dist(c, foe) <= 460 && dist(c, foe) >= 48);
  }
  function getWorldCursor(cx, cy) { return window.Engine3D ? window.Engine3D.screenToWorld(cx, cy) : { x: cx, y: cy }; }
  function findClosestEnemyToPoint(team, wx, wy, maxRad = 125, preferLowMinion = false) {
    let best = null, bestScore = maxRad;
    const execDmg = player ? player.def.atkDmg * (player.dmgMult + player.autoBonusMult) : 0;
    getDamageableTargets(team).forEach((t) => {
      const d = Math.hypot(t.x - wx, t.y - wy) - (t.r || 16) * 0.4;
      if (d >= maxRad) return;
      const isLastHit = preferLowMinion && t.laneY !== undefined && !t.def && t.hp <= execDmg;
      const score = isLastHit ? d - 42 : d;
      if (score < bestScore) { bestScore = score; best = t; }
    });
    return best;
  }

  // Smooth Mouse-Wheel Camera Zoom (0.55x cinematic close-up <-> 1.45x wide tactical!)
  canvas.addEventListener('wheel', (e) => {
    if (!running || isShopOpen() || !document.getElementById('blueprint-modal')?.classList.contains('hidden')) return;
    e.preventDefault();
    cameraZoom = clamp(cameraZoom + Math.sign(e.deltaY) * 0.08, 0.55, 1.45);
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    const w = getWorldCursor(e.clientX, e.clientY); mouse.worldX = w.x; mouse.worldY = w.y;
    if (running && player) {
      player.hoverTarget = findClosestEnemyToPoint(player.team, w.x, w.y, 48);
      document.body.classList.toggle('cursor-enemy', Boolean(player.hoverTarget || attackMoveArmed));
    }
  });
  canvas.addEventListener('mousedown', (e) => {
    if (!running || pausedForUpgrade || !player || player.respawn > 0) return;
    lastPlayerInputTime = time;
    // Right-click cancels an active hold-to-aim ground indicator cleanly!
    if (e.button === 2 && heldAbilitySlot) { heldAbilitySlot = null; return; }
    // Interactive Right-Click Minimap Navigation!
    const mmX = canvas.width - MM_W - 12, mmY = canvas.height - MM_H - 12;
    if (e.button === 2 && e.clientX >= mmX && e.clientX <= mmX + MM_W && e.clientY >= mmY && e.clientY <= mmY + MM_H) {
      const tx = ((e.clientX - mmX) / MM_W) * WORLD.w;
      const ty = ((e.clientY - mmY) / MM_H) * WORLD.h;
      if (player.tpTimer > 0) {
        const sh = TELEPORT_SHRINES.find((s) => s.id === player.tpShrineId);
        if (!sh || Math.hypot(tx - sh.x, ty - sh.y) > sh.r + 14) cancelShrineTeleport(player);
      }
      player.attackTarget = null; player.attackMove = false;
      player.moveTarget = { x: clamp(tx, 100, WORLD.w - 100), y: clamp(ty, 100, WORLD.h - 100) };
      clickRipples.push({ x: player.moveTarget.x, y: player.moveTarget.y, color: '#38bdf8', life: 0.45, maxLife: 0.45 });
      return;
    }
    const { x: wx, y: wy } = getWorldCursor(e.clientX, e.clientY);
    // Skill-Based Soul Orb Secure / Deny (tight 28u aim hitbox + sweet-spot timing bonus!)
    const orbHit = soulOrbs.find((so) => Math.hypot(so.x - wx, so.y - wy) <= 28 && dist(player, so) <= Math.max(300, getChampAtkRange(player) + 175));
    if (orbHit && (e.button === 0 || e.button === 2)) {
      claimSoulOrb(orbHit, player);
      return;
    }
    // Deliberate attack/breach targeting on intact jungle destructibles!
    const structHit = (e.button === 0 || e.button === 2)
      ? destructibles.find((d) => d.blocksMovement && Math.hypot(d.x - wx, d.y - wy) <= (d.r || 32) + 16 && dist(player, d) <= Math.max(150, getChampAtkRange(player) + 90))
      : null;
    if (structHit) {
      damageWorldStructureInRadius(structHit.x, structHit.y, 18, player.def.atkDmg * player.dmgMult, player.x, player.y, { isAbility: false });
      clickRipples.push({ x: structHit.x, y: structHit.y, color: '#fbbf24', life: 0.28, maxLife: 0.28 });
      return;
    }
    if (e.button === 2) {
      attackMoveArmed = Boolean(e.shiftKey);
      document.body.classList.toggle('cursor-enemy', attackMoveArmed);
      player.windupTimer = 0; player.holdPosition = false; player.attackMove = attackMoveArmed;
      const hit = findClosestEnemyToPoint(player.team, wx, wy, 38);
      if (hit) {
        if (cCanDiveOnto(player, hit)) { triggerParkourEnemyDive(player, hit); return; }
        player.attackTarget = hit; player.moveTarget = null; clickRipples.push({ x: hit.x, y: hit.y, color: '#f43f5e', life: 0.26, maxLife: 0.26 });
      }
      else {
        const slide = (MOBA && !player.canWalkWater) ? MOBA.getRiverBankSlideVector(player, wx, wy) : null;
        const dest = slide || { x: wx, y: wy };
        player.attackTarget = null; player.moveTarget = dest; player.perchDecisionTimer = 0;
        clickRipples.push({ x: dest.x, y: dest.y, color: attackMoveArmed ? '#f97316' : '#4ade80', life: 0.26, maxLife: 0.26 });
      }
    } else if (e.button === 0) {
      if (player.tpTimer > 0) {
        const sh = TELEPORT_SHRINES.find((s) => s.id === player.tpShrineId);
        if (!sh || Math.hypot(wx - sh.x, wy - sh.y) > sh.r + 18) cancelShrineTeleport(player);
      }
      player.holdPosition = false;
      const near = findClosestEnemyToPoint(player.team, wx, wy, 125, true);
      attackMoveArmed = false; document.body.classList.remove('cursor-enemy');
      if (near) {
        if (cCanDiveOnto(player, near)) { triggerParkourEnemyDive(player, near); return; }
        player.attackTarget = near; player.moveTarget = null; player.attackMove = false; clickRipples.push({ x: near.x, y: near.y, color: '#f43f5e', life: 0.24, maxLife: 0.24 });
      }
      else { player.attackMove = true; player.attackTarget = null; player.moveTarget = { x: wx, y: wy }; clickRipples.push({ x: wx, y: wy, color: '#f97316', life: 0.24, maxLife: 0.24 }); }
    }
  });

  // ============================================================================
  // IRONFORGE ARMORY — 26 STAT-CATEGORIZED ITEMS (STARTERS, BOOTS, PARTS, HEALING, MYTHICS & LEGENDS!)
  // ============================================================================
  const SHOP_ITEMS = [
    // 2 CONSUMABLES (Instant Early Sustain / Vision!)
    { id: 'crimson_tonic', name: 'Crimson Tonic', category: 'CONSUMABLE', tags: ['EARLY', 'HEALING'], tier: 'consumable', isConsumable: true, cost: 75, statsText: 'INSTANT +220 HP', passiveText: 'Restores 220 HP immediately on purchase without using a bag slot!', stats: { instantHeal: 220 } },
    { id: 'warding_charm', name: 'Trailblazer Charm', category: 'CONSUMABLE', tags: ['EARLY', 'SPD'], tier: 'consumable', isConsumable: true, cost: 100, statsText: 'RESET WARD • +10% SPD', passiveText: 'Refreshes Stealth Ward CD and grants a brief speed burst.', stats: { refreshWard: true } },

    // 6 STARTERS (300–350G) — Rich Early-Game Build Choices!
    { id: 'iron_dirk', name: "Mercenary's Dirk", category: 'STARTER', tags: ['EARLY', 'AD', 'HEALING'], tier: 'starter', cost: 350, statsText: '+12% Auto DMG • +120 HP', passiveText: 'Worn steel edge favored by bridge raiders.', stats: { autoBonusMult: 0.12, maxHp: 120, lifesteal: 0.04 } },
    { id: 'runed_band', name: 'Hearthstone Signet', category: 'STARTER', tags: ['EARLY', 'AP'], tier: 'starter', cost: 350, statsText: '+15% Spell DMG • +100 HP', passiveText: 'Warm ember ring that hums when spells land.', stats: { abilityBonusMult: 0.15, maxHp: 100, cdFactor: 0.94 } },
    { id: 'oaken_targe', name: "Watchman's Targe", category: 'STARTER', tags: ['EARLY', 'TANK'], tier: 'starter', cost: 350, statsText: '+220 HP • +14 ARM', passiveText: 'Banded oak shield built to hold the bridge.', stats: { maxHp: 220, bonusArmor: 14, dmgReduction: 0.06 } },
    { id: 'tracker_idol', name: "Houndmaster's Idol", category: 'STARTER', tags: ['EARLY', 'AD', 'SPD'], tier: 'starter', cost: 350, statsText: '+10% DMG • +8% SPD', passiveText: 'Carved wolfbone charm tuned for open jungle farming.', stats: { dmgMult: 0.10, speedMult: 0.08, maxHp: 120 } },
    { id: 'swiftblade_charm', name: 'Swiftblade Charm', category: 'STARTER', tags: ['EARLY', 'AD', 'CRIT'], tier: 'starter', cost: 300, statsText: '+10% AS • +8% Crit', passiveText: 'Feather-light grip for crisp early orb-walking.', stats: { atkSpdBonus: 0.10, critChance: 0.08, maxHp: 80 } },
    { id: 'menders_blossom', name: "Mender's Blossom", category: 'STARTER', tags: ['EARLY', 'HEALING', 'SPIRIT'], tier: 'starter', cost: 300, statsText: '+6 HP/s • +12 SPR', passiveText: 'Glowing meadow petal that sustains tough lanes.', stats: { hpRegen: 6, bonusMr: 12, maxHp: 100 } },

    // 5 BOOTS (Tier 1 -> 4 Distinct Tier-2 Boots! Max 1 Equipped!)
    { id: 'wind_spurs', name: "Traveler's Boots", category: 'BOOTS', tags: ['BOOTS', 'SPD'], tier: 'boots', isBoots: true, cost: 300, statsText: '+14% Move Speed', passiveText: 'Swift leather boots. Upgrade into Water-Walk, Double-Jump, Spirit Res, or Haste!', stats: { speedMult: 0.14 } },
    { id: 'tidewalker_boots', name: 'Tidewalker Greaves', category: 'BOOTS', tags: ['BOOTS', 'SPD'], tier: 'boots', isBoots: true, isTier2Boots: true, buildsFrom: ['wind_spurs'], cost: 850, statsText: '+22% SPD • WATER WALK', passiveText: 'Walk & FIGHT freely on deep river water! +10% DMG while fighting on water.', stats: { speedMult: 0.22, canWalkWater: true } },
    { id: 'skyhopper_boots', name: 'Skyhopper Greaves', category: 'BOOTS', tags: ['BOOTS', 'SPD'], tier: 'boots', isBoots: true, isTier2Boots: true, buildsFrom: ['wind_spurs'], cost: 850, statsText: '+22% SPD • 2× JUMP', passiveText: 'Unlocks mid-air DOUBLE-JUMP (SPACE×2)! +65 Jump Height & +10% Air Strike DMG.', stats: { speedMult: 0.22, maxJumps: 2, jumpBoost: 65, airStrikeBonus: 0.10 } },
    { id: 'ironwill_treads', name: 'Ironwill Treads', category: 'BOOTS', tags: ['BOOTS', 'SPD', 'SPIRIT', 'TANK'], tier: 'boots', isBoots: true, isTier2Boots: true, buildsFrom: ['wind_spurs'], cost: 850, statsText: '+20% SPD • 35% TEN • +18 SPR', passiveText: 'Reduces STUN & TRAPPED durations by 35% and spell DMG taken by 10%.', stats: { speedMult: 0.20, tenacity: 0.35, bonusMr: 18, spellDmgReduction: 0.10 } },
    { id: 'vanguard_sabatons', name: 'Vanguard Sabatons', category: 'BOOTS', tags: ['BOOTS', 'SPD', 'AD'], tier: 'boots', isBoots: true, isTier2Boots: true, buildsFrom: ['wind_spurs'], cost: 850, statsText: '+22% SPD • +18% AS • -16% CD', passiveText: 'Tempered duelist greaves built for silky auto-kiting & rapid spell rotations.', stats: { speedMult: 0.22, atkSpdBonus: 0.18, cdFactor: 0.84 } },

    // 10 BASIC COMPONENTS (250–420G) — Crisp Early Power Spikes!
    { id: 'iron_shortsword', name: 'Iron Shortsword', category: 'BASIC', tags: ['BASIC', 'AD'], tier: 'basic', cost: 250, statsText: '+8% Auto DMG', passiveText: 'Reliable basic blade. Upgrades into Broadsteel & Claymore.', stats: { autoBonusMult: 0.08 } },
    { id: 'apprentice_wand', name: 'Apprentice Wand', category: 'BASIC', tags: ['BASIC', 'AP'], tier: 'basic', cost: 260, statsText: '+9% Spell DMG', passiveText: 'Carved ash focus. Upgrades into Lens & Catalyst.', stats: { abilityBonusMult: 0.09 } },
    { id: 'cloth_brigandine', name: 'Cloth Brigandine', category: 'BASIC', tags: ['BASIC', 'TANK'], tier: 'basic', cost: 250, statsText: '+12 ARM', passiveText: 'Quilted leather vest for early physical trades.', stats: { bonusArmor: 12 } },
    { id: 'null_magic_charm', name: 'Null-Magic Charm', category: 'BASIC', tags: ['BASIC', 'SPIRIT'], tier: 'basic', cost: 260, statsText: '+14 SPR', passiveText: 'Wards off early lane poke damage.', stats: { bonusMr: 14 } },
    { id: 'ruby_gem', name: 'Ruby Vitality Gem', category: 'BASIC', tags: ['BASIC', 'TANK', 'HEALING'], tier: 'basic', cost: 280, statsText: '+180 Max HP', passiveText: 'Sturdy uncut ruby that pads early duels.', stats: { maxHp: 180 } },
    { id: 'recurve_twig', name: 'Recurve Twig', category: 'BASIC', tags: ['BASIC', 'AD', 'SPD'], tier: 'basic', cost: 300, statsText: '+12% AS', passiveText: 'Supple yew bow stave speeding up auto attacks.', stats: { atkSpdBonus: 0.12 } },
    { id: 'broad_steel', name: 'Broadsteel Edge', category: 'BASIC', tags: ['BASIC', 'AD', 'CRIT'], tier: 'basic', cost: 360, statsText: '+14% Auto DMG • +12% Crit', passiveText: 'Cleanly balanced smithy blade. Forges Mythics & Legends.', stats: { autoBonusMult: 0.14, critChance: 0.12 } },
    { id: 'amber_lens', name: 'Amber Focusing Lens', category: 'BASIC', tags: ['BASIC', 'AP'], tier: 'basic', cost: 380, statsText: '+16% Spell DMG', passiveText: 'Cut crystal focusing fire, frost, and lightning spells.', stats: { abilityBonusMult: 0.16 } },
    { id: 'leech_needle', name: 'Bloodletter Fang', category: 'BASIC', tags: ['BASIC', 'AD', 'HEALING', 'ANTIHEAL'], tier: 'basic', cost: 420, statsText: '+12% LS • Anti-Heal 40%', passiveText: 'Cuts enemy healing by 40% for 3s on hit.', stats: { lifesteal: 0.12, dmgMult: 0.08, hasGrievous: true } },
    { id: 'spring_vial', name: 'Fairie Spring Vial', category: 'BASIC', tags: ['BASIC', 'HEALING'], tier: 'basic', cost: 350, statsText: '+7 HP/s • +10% Heal Power', passiveText: 'Gentle spring tonic for lane trades.', stats: { hpRegen: 7, healPower: 0.10, maxHp: 90 } },

    // 7 EPIC MID-TIER COMPONENTS (650–900G) — Bridge Early to Mythic/Legend!
    { id: 'serrated_claymore', name: 'Serrated Claymore', category: 'EPIC', tags: ['EPIC', 'AD', 'CRIT'], tier: 'epic', buildsFrom: ['iron_shortsword', 'broad_steel'], cost: 740, statsText: '+18% Auto DMG • +16% Crit', passiveText: 'Keen serrated blade forging into Dawnbreaker & Bow.', stats: { autoBonusMult: 0.18, critChance: 0.16 } },
    { id: 'keen_scope', name: 'Hawk-Eye Lens', category: 'RANGE EPIC', tags: ['EPIC', 'AD', 'RANGE', 'CRIT'], tier: 'epic', buildsFrom: ['recurve_twig', 'amber_lens'], cost: 900, statsText: '+35 RNG • +12% Crit • +10% AS', passiveText: 'Calibrated brass optics that extend attack range for safer trades.', stats: { bonusRange: 35, critChance: 0.12, atkSpdBonus: 0.10 } },
    { id: 'runed_catalyst', name: 'Runed Catalyst', category: 'EPIC', tags: ['EPIC', 'AP'], tier: 'epic', buildsFrom: ['apprentice_wand', 'amber_lens'], cost: 760, statsText: '+20% Spell DMG • +100 HP', passiveText: 'Concentrated mana core for burst mages.', stats: { abilityBonusMult: 0.20, maxHp: 100 } },
    { id: 'giants_buckle', name: 'Stoneback Buckle', category: 'EPIC', tags: ['EPIC', 'TANK'], tier: 'epic', buildsFrom: ['ruby_gem', 'cloth_brigandine'], cost: 680, statsText: '+300 Max HP • +18 ARM', passiveText: 'Heavy riveted belt hammered for frontline brawlers.', stats: { maxHp: 300, bonusArmor: 18 } },
    { id: 'pocket_sundial', name: 'Gilded Sundial', category: 'EPIC', tags: ['EPIC', 'AP', 'SPD'], tier: 'epic', buildsFrom: ['apprentice_wand'], cost: 650, statsText: '-15% CD • +8% SPD', passiveText: 'Arcane compass that speeds spell recovery.', stats: { cdFactor: 0.85, speedMult: 0.08 } },
    { id: 'mending_mantle', name: 'Sylvan Mending Mantle', category: 'EPIC', tags: ['EPIC', 'HEALING', 'SPIRIT'], tier: 'epic', buildsFrom: ['null_magic_charm', 'spring_vial'], cost: 720, statsText: '+28 SPR • +8 HP/s • +140 HP', passiveText: 'Blocks magic pokes & steadily mends.', stats: { bonusMr: 28, hpRegen: 8, maxHp: 140 } },
    { id: 'exec_hook', name: "Executioner's Hook", category: 'EPIC', tags: ['EPIC', 'AD', 'ANTIHEAL'], tier: 'epic', buildsFrom: ['iron_shortsword', 'leech_needle'], cost: 820, statsText: '+14% DMG • +14% LS • Anti-Heal', passiveText: 'Tears wounds open and cuts healing by 40%.', stats: { dmgMult: 0.14, lifesteal: 0.14, hasGrievous: true } },

    // 5 MYTHICS (Max 1 Equipped! Combine Discount from Parts & Epics!)
    { id: 'dawnbreaker', name: 'Dawnbreaker', category: 'MYTHICS', tags: ['MYTHIC', 'AD', 'CRIT', 'HEALING'], tier: 'mythic', isMythic: true, buildsFrom: ['serrated_claymore', 'leech_needle'], cost: 1450, statsText: '+28% DMG • +25% Crit • Spellblade', passiveText: 'Bonus hit after spells. Finishers <40% HP.', stats: { dmgMult: 0.28, lifesteal: 0.11, maxHp: 180, execLowHpBonus: 0.20, critChance: 0.25, hasSpellblade: true } },
    { id: 'whispering_orrery', name: 'Glass Orrery', category: 'MYTHICS', tags: ['MYTHIC', 'AP'], tier: 'mythic', isMythic: true, buildsFrom: ['runed_catalyst', 'pocket_sundial'], cost: 1450, statsText: '+30% Spell DMG • +18% M-Pen', passiveText: 'Spells burn foes & pierce magic resist.', stats: { abilityBonusMult: 0.30, cdFactor: 0.82, maxHp: 160, voidBurnDps: 36, magicPen: 0.18 } },
    { id: 'gale_recurve', name: 'Stormfeather Bow', category: 'MYTHICS', tags: ['MYTHIC', 'AD', 'RANGE', 'CRIT', 'SPD'], tier: 'mythic', isMythic: true, buildsFrom: ['recurve_twig', 'serrated_claymore'], cost: 1400, statsText: '+30 RNG • +24% DMG • +25% Crit', passiveText: 'Extends attack range & grants move-speed bursts on hit.', stats: { bonusRange: 30, dmgMult: 0.24, atkSpdBonus: 0.20, speedMult: 0.10, maxHp: 120, critChance: 0.25, hasStormfeather: true } },
    { id: 'bastion_heart', name: "Oathkeeper's Heart", category: 'MYTHICS', tags: ['MYTHIC', 'TANK'], tier: 'mythic', isMythic: true, buildsFrom: ['giants_buckle', 'pocket_sundial'], cost: 1500, statsText: '+520 HP • +24 ARM • -12% DMG', passiveText: 'Auto-shield on low HP or Ultimate.', stats: { maxHp: 520, bonusArmor: 24, dmgReduction: 0.12, cdFactor: 0.88, hasKingAegis: true } },
    { id: 'heartbloom_chalice', name: 'Heartbloom Chalice', category: 'MYTHICS', tags: ['MYTHIC', 'HEALING', 'AP', 'SPIRIT'], tier: 'mythic', isMythic: true, buildsFrom: ['spring_vial', 'mending_mantle'], cost: 1420, statsText: '+18% Heal Pwr • +12 HP/s • +32 SPR', passiveText: 'Casts mend nearby allies (4s CD).', stats: { healPower: 0.18, hpRegen: 12, bonusMr: 32, abilityBonusMult: 0.16, cdFactor: 0.85, maxHp: 220, hasHeartbloom: true } },

    // 5 LEGENDS (Craft from Components/Epics! Boost Mythic Passive!)
    { id: 'night_shiv', name: 'Marrow Twinblade', category: 'LEGENDS', tags: ['LEGEND', 'AD', 'AP', 'SPD'], tier: 'legend', isLegend: true, buildsFrom: ['broad_steel', 'amber_lens'], cost: 1180, statsText: '+22% DMG • Spellblade • +Jump', passiveText: 'Shorter Flash CD & higher leaps!', stats: { dmgMult: 0.22, speedMult: 0.12, dashCdFactor: 0.75, jumpBoost: 55, hasSpellblade: true } },
    { id: 'crimson_chalice', name: 'Grimtooth Cleaver', category: 'LEGENDS', tags: ['LEGEND', 'AD', 'HEALING', 'ANTIHEAL'], tier: 'legend', isLegend: true, buildsFrom: ['exec_hook', 'broad_steel'], cost: 1250, statsText: '+20% DMG • Splash • Anti-Heal', passiveText: 'Hits splash nearby & cut enemy healing.', stats: { dmgMult: 0.20, lifesteal: 0.11, cleaveSplash: 0.38, hasGrievous: true } },
    { id: 'rime_spindle', name: "Winter's Spindle", category: 'LEGENDS', tags: ['LEGEND', 'AP', 'TANK'], tier: 'legend', isLegend: true, buildsFrom: ['amber_lens', 'giants_buckle'], cost: 1220, statsText: '+24% Spell DMG • +240 HP • Trap', passiveText: 'Briefly TRAPS enemies you hit (6s CD).', stats: { abilityBonusMult: 0.24, maxHp: 240, frostSlowDur: 0.6 } },
    { id: 'kings_laurel', name: "Usurper's Laurel", category: 'LEGENDS', tags: ['LEGEND', 'AD', 'AP', 'CRIT'], tier: 'legend', isLegend: true, buildsFrom: ['runed_catalyst', 'pocket_sundial'], cost: 1320, statsText: '+26% DMG • +20% Pen • +20% Crit', passiveText: 'Shreds armor & magic resist cleanly.', stats: { dmgMult: 0.26, cdFactor: 0.84, maxHp: 220, armorPen: 0.20, magicPen: 0.20, critChance: 0.20 } },
    { id: 'spirit_aegis', name: 'Spiritwarden Aegis', category: 'LEGENDS', tags: ['LEGEND', 'TANK', 'SPIRIT', 'HEALING'], tier: 'legend', isLegend: true, buildsFrom: ['mending_mantle', 'giants_buckle'], cost: 1240, statsText: '+380 HP • +42 SPR • +9 HP/s', passiveText: 'Reduces spell burst & boosts heals.', stats: { maxHp: 380, bonusMr: 42, bonusArmor: 16, hpRegen: 9, healPower: 0.12, spellDmgReduction: 0.14 } },
    { id: 'rapidfire_longbow', name: 'Solaris Longshot', category: 'ATTACK / RANGE', tags: ['LEGEND', 'AD', 'RANGE', 'CRIT', 'SPD'], tier: 'legend', isLegend: true, buildsFrom: ['keen_scope', 'recurve_twig'], cost: 2750, statsText: '+75 RNG • +28% AS • +25% Crit', passiveText: 'Extends attack range dramatically for lethal long-range kiting.', stats: { bonusRange: 75, atkSpdBonus: 0.28, critChance: 0.25, speedMult: 0.08, autoBonusMult: 0.18 } },
    { id: 'skyreach_halberd', name: "Titan's Reach", category: 'TANK / REACH', tags: ['LEGEND', 'AD', 'RANGE', 'TANK'], tier: 'legend', isLegend: true, buildsFrom: ['serrated_claymore', 'giants_buckle'], cost: 2650, statsText: '+45 RNG • +18% DMG • +320 HP', passiveText: 'Extends melee/bruiser reach and cleaves nearby foes for 42% splash.', stats: { bonusRange: 45, dmgMult: 0.18, maxHp: 320, cleaveSplash: 0.42 } }
  ];

  const RECOMMENDED_BUILDS = {
    jb: ['iron_dirk', 'skyhopper_boots', 'dawnbreaker', 'skyreach_halberd'],
    abu: ['oaken_targe', 'ironwill_treads', 'heartbloom_chalice', 'spirit_aegis'],
    uncle_lu: ['tracker_idol', 'tidewalker_boots', 'whispering_orrery', 'skyreach_halberd'],
    icy_bur: ['iron_dirk', 'ironwill_treads', 'dawnbreaker', 'skyreach_halberd'],
    demon: ['iron_dirk', 'tidewalker_boots', 'dawnbreaker', 'skyreach_halberd'],
    ultra: ['runed_band', 'vanguard_sabatons', 'whispering_orrery', 'rapidfire_longbow'],
    smoke: ['spring_vial', 'tidewalker_boots', 'heartbloom_chalice', 'spirit_aegis'],
    sprite626: ['oaken_targe', 'skyhopper_boots', 'bastion_heart', 'spirit_aegis'],
    jay_money: ['iron_dirk', 'vanguard_sabatons', 'gale_recurve', 'rapidfire_longbow'],
    king_jan_un: ['oaken_targe', 'ironwill_treads', 'bastion_heart', 'rapidfire_longbow']
  };

  function getCraftingQuote(c, item) {
    const ownedIndices = [];
    let discount = 0;
    if (item.buildsFrom && c) {
      const used = new Set();
      item.buildsFrom.forEach((partId) => {
        const idx = c.inventory.findIndex((it, i) => it.id === partId && !used.has(i));
        if (idx >= 0) { used.add(idx); ownedIndices.push(idx); discount += c.inventory[idx].cost; }
      });
    }
    const combineCost = Math.max(0, item.cost - discount);
    const mythBlocked = Boolean(item.isMythic && c && c.inventory.some((it) => it.isMythic));
    // Max 1 Boots rule (Tier-2 upgrades seamlessly consume base wind_spurs!)
    const bootsBlocked = Boolean(item.isBoots && c && c.inventory.some((it, i) => it.isBoots && !ownedIndices.includes(i)));
    const slotsAfter = c ? (c.inventory.length - ownedIndices.length + 1) : 1;
    return { combineCost, discount, ownedIndices, mythBlocked, bootsBlocked, slotsAfter, canAfford: Boolean(c && c.gold >= combineCost && slotsAfter <= 6 && !mythBlocked && !bootsBlocked) };
  }

  function recalcItemStats(c) {
    if (!c) return;
    const prev = c.itemBonuses || { dmgMult: 0, speedMult: 0, cdFactor: 1, maxHp: 0, lifesteal: 0 };
    c.dmgMult -= prev.dmgMult; c.speedMult -= prev.speedMult; c.cdMult /= (prev.cdFactor || 1); c.maxHp -= prev.maxHp; c.lifesteal -= prev.lifesteal;
    const next = { dmgMult: 0, speedMult: 0, cdFactor: 1, maxHp: 0, lifesteal: 0 };
    let autoB = 0, abB = 0, red = 0, spRed = 0, exec = 0, fr = 0, cl = 0, burn = 0, aegis = false, df = 1, jb = 0;
    let canWater = false, maxJ = 1, ten = 0, asB = 0, bArm = 0, bMr = 0, airB = 0, bootsId = null;
    let critC = 0, aPen = 0, mPen = 0, spBlade = false, griev = false, hRegen = 0, hPow = 0, hBloom = false, sFeath = false, bRng = 0;
    const legendCount = (c.inventory || []).filter((it) => it.isLegend).length;
    (c.inventory || []).forEach((it) => {
      const s = it.stats || {};
      if (it.isBoots) bootsId = it.id;
      if (s.dmgMult) next.dmgMult += s.dmgMult;
      if (s.speedMult) next.speedMult += s.speedMult;
      if (s.cdFactor) next.cdFactor *= s.cdFactor;
      if (s.maxHp) next.maxHp += s.maxHp;
      if (s.lifesteal) next.lifesteal += s.lifesteal;
      if (s.autoBonusMult) autoB += s.autoBonusMult;
      if (s.abilityBonusMult) abB += s.abilityBonusMult;
      if (s.dmgReduction) red += s.dmgReduction;
      if (s.spellDmgReduction) spRed += s.spellDmgReduction;
      if (s.execLowHpBonus) exec = Math.max(exec, s.execLowHpBonus);
      if (s.frostSlowDur) fr += s.frostSlowDur;
      if (s.cleaveSplash) cl = Math.max(cl, s.cleaveSplash);
      if (s.voidBurnDps) burn = Math.max(burn, s.voidBurnDps);
      if (s.hasKingAegis) aegis = true;
      if (s.dashCdFactor) df = Math.min(df, s.dashCdFactor);
      if (s.jumpBoost) jb = jb > 0 ? Math.min(130, jb + Math.round(s.jumpBoost * 0.5)) : s.jumpBoost;
      if (s.canWalkWater) canWater = true;
      if (s.maxJumps) maxJ = Math.max(maxJ, s.maxJumps);
      if (s.tenacity) ten = Math.max(ten, s.tenacity);
      if (s.atkSpdBonus) asB += s.atkSpdBonus;
      if (s.bonusArmor) bArm += s.bonusArmor;
      if (s.bonusMr) bMr += s.bonusMr;
      if (s.airStrikeBonus) airB = Math.max(airB, s.airStrikeBonus);
      if (s.critChance) critC += s.critChance;
      if (s.armorPen) aPen = Math.max(aPen, s.armorPen);
      if (s.magicPen) mPen = Math.max(mPen, s.magicPen);
      if (s.hasSpellblade) spBlade = true;
      if (s.hasGrievous) griev = true;
      if (s.hpRegen) hRegen += s.hpRegen;
      if (s.healPower) hPow += s.healPower;
      if (s.hasHeartbloom) hBloom = true;
      if (s.hasStormfeather) sFeath = true;
      if (s.bonusRange) bRng += s.bonusRange;
      // Mythic Passive Aura per completed Legend!
      if (it.id === 'dawnbreaker') next.dmgMult += 0.06 * legendCount;
      if (it.id === 'whispering_orrery') next.cdFactor *= Math.pow(0.95, legendCount);
      if (it.id === 'gale_recurve') next.speedMult += 0.05 * legendCount;
      if (it.id === 'bastion_heart') next.maxHp += 120 * legendCount;
      if (it.id === 'heartbloom_chalice') hPow += 0.05 * legendCount;
    });
    c.dmgMult = Math.round((c.dmgMult + next.dmgMult) * 1000) / 1000;
    c.speedMult = Math.round((c.speedMult + next.speedMult) * 1000) / 1000;
    c.cdMult = Math.max(0.32, Math.round(0.94 * next.cdFactor * 1000) / 1000);
    c.maxHp = Math.max(100, Math.round(c.maxHp + next.maxHp));
    c.lifesteal = Math.max(0, Math.round((c.lifesteal + next.lifesteal) * 1000) / 1000);
    c.autoBonusMult = autoB; c.abilityBonusMult = abB; c.dmgReduction = Math.min(0.45, red); c.spellDmgReduction = Math.min(0.35, spRed);
    c.execLowHpBonus = exec; c.frostSlowDur = Math.min(1.8, fr); c.cleaveSplash = cl; c.voidBurnDps = burn;
    c.hasKingAegis = aegis; c.dashCdFactor = df; c.jumpBoost = jb;
    c.canWalkWater = canWater; c.maxJumps = maxJ; c.tenacity = Math.min(0.65, ten);
    c.atkSpdMult = Math.round((1 + asB) * 1000) / 1000; c.bonusArmor = bArm; c.bonusMr = bMr;
    c.airStrikeBonus = airB; c.equippedBootsId = bootsId; c.itemBonuses = next;
    c.critChance = Math.min(0.85, critC); c.armorPen = aPen; c.magicPen = mPen;
    c.hasSpellblade = spBlade; c.hasGrievous = griev;
    c.hpRegen = hRegen; c.healPower = Math.min(0.80, hPow); c.hasHeartbloom = hBloom; c.hasStormfeather = sFeath;
    c.bonusRange = bRng;
    c.hp = Math.min(c.maxHp, c.hp);
  }

  function buyItemForChamp(c, item) {
    if (!c || !item) return false;
    if (item.isConsumable) {
      if (c.gold < item.cost) { if (c.isPlayer) addSfx(c.x, c.y - 32, `NEED ${Math.ceil(item.cost - c.gold)}G MORE`, '#ef4444', 15); return false; }
      c.gold -= item.cost;
      if (item.stats?.instantHeal) { recordHeal(c, item.stats.instantHeal); if (c.isPlayer) addSfx(c.x, c.y - 36, `+${item.stats.instantHeal} HP TONIC!`, '#4ade80', 18); }
      if (item.stats?.refreshWard) { c.cds.ward = 0; c.kiteBoost = Math.max(c.kiteBoost || 0, 12.0); if (c.isPlayer) addSfx(c.x, c.y - 36, 'WARD READY + SPEED!', '#67e8f9', 18); }
      if (c.isPlayer) { if (window.SFX) window.SFX.buy(); refreshShopUI(true); }
      return true;
    }
    const q = getCraftingQuote(c, item);
    if (q.mythBlocked) { if (c.isPlayer) addSfx(c.x, c.y - 32, 'MAX 1 MYTHIC EQUIPPED', '#f59e0b', 15); return false; }
    if (q.bootsBlocked) { if (c.isPlayer) addSfx(c.x, c.y - 32, 'MAX 1 BOOTS — SELL OLD BOOTS FIRST', '#f59e0b', 14); return false; }
    if (q.slotsAfter > 6) { if (c.isPlayer) addSfx(c.x, c.y - 32, 'INVENTORY FULL (6/6)', '#ef4444', 15); return false; }
    if (c.gold < q.combineCost) { if (c.isPlayer) addSfx(c.x, c.y - 32, `NEED ${Math.ceil(q.combineCost - c.gold)}G MORE`, '#ef4444', 15); return false; }
    // Consume matching crafting parts in descending index order!
    q.ownedIndices.sort((a, b) => b - a).forEach((idx) => c.inventory.splice(idx, 1));
    c.gold -= q.combineCost; c.inventory.push(item); recalcItemStats(c);
    if (item.stats.maxHp && c.hp > 0 && c.respawn <= 0) c.hp = Math.min(c.maxHp, c.hp + item.stats.maxHp);
    if (c.isPlayer) {
      selectedShopItemId = item.id;
      if (window.SFX) (item.isMythic || item.isLegend || item.isTier2Boots) ? window.SFX.craftMythic() : window.SFX.buy();
      const extraTag = item.id === 'tidewalker_boots' ? ' (WATER WALK!)' : (item.id === 'skyhopper_boots' ? ' (2× JUMP!)' : '');
      addSfx(c.x, c.y - 34, `${q.ownedIndices.length ? 'FORGED' : 'BOUGHT'} ${item.name.toUpperCase()}${extraTag}!`, item.isMythic ? '#ffd700' : (item.isBoots ? '#22d3ee' : '#4ade80'), item.isMythic ? 20 : 16);
      refreshInventoryUI(true); refreshShopUI(true);
    }
    return true;
  }

  function sellInventorySlot(slotIdx) {
    if (!player || !player.inventory[slotIdx]) return;
    const rem = player.inventory.splice(slotIdx, 1)[0];
    const ref = Math.round(rem.cost * 0.7);
    player.gold += ref; recalcItemStats(player);
    if (window.SFX) window.SFX.sell(); addSfx(player.x, player.y - 34, `SOLD +${ref}G`, '#ffd700', 16);
    refreshInventoryUI(true); refreshShopUI(true);
  }

  function runBotAutoShop(bot) {
    if (!bot || bot.isPlayer) return;
    if (bot.inventory.length === 0) {
      const s = SHOP_ITEMS.find((it) => it.id === (bot.roleTag === 'jungle' ? 'tracker_idol' : (bot.def.atkRange > 135 ? 'runed_band' : 'iron_dirk')));
      if (s && bot.gold >= s.cost) { buyItemForChamp(bot, s); return; }
    }
    // Bots smartly buy Tier-2 Boots (Junglers pick Tidewalker for river ganks!)
    if (!bot.inventory.some((x) => x.isTier2Boots)) {
      const wantBootId = bot.roleTag === 'jungle' ? 'tidewalker_boots' : (bot.def.atkRange > 135 ? 'vanguard_sabatons' : (bot.def.id === 'abu' ? 'ironwill_treads' : 'skyhopper_boots'));
      const bItem = SHOP_ITEMS.find((x) => x.id === wantBootId);
      if (bItem && getCraftingQuote(bot, bItem).canAfford) { buyItemForChamp(bot, bItem); return; }
      if (!bot.inventory.some((x) => x.id === 'wind_spurs')) {
        const t1 = SHOP_ITEMS.find((x) => x.id === 'wind_spurs');
        if (t1 && bot.gold >= t1.cost) { buyItemForChamp(bot, t1); return; }
      }
    }
    const targetMythic = SHOP_ITEMS.find((it) => it.isMythic && it.id === (bot.def.atkRange > 135 ? 'gale_recurve' : 'dawnbreaker'));
    if (targetMythic && !bot.inventory.some((x) => x.isMythic)) {
      const q = getCraftingQuote(bot, targetMythic);
      if (q.canAfford) { buyItemForChamp(bot, targetMythic); return; }
      for (const pid of targetMythic.buildsFrom) {
        if (!bot.inventory.some((x) => x.id === pid)) {
          const p = SHOP_ITEMS.find((x) => x.id === pid);
          if (p && bot.gold >= p.cost) { buyItemForChamp(bot, p); return; }
        }
      }
    }
    const leg = SHOP_ITEMS.find((it) => it.isLegend && !bot.inventory.some((x) => x.id === it.id) && getCraftingQuote(bot, it).canAfford);
    if (leg) buyItemForChamp(bot, leg);
  }

  let activeShopCat = 'all', shopSearchQuery = '', shopGridCatBuilt = '', lastInvSig = '', lastShopGold = -1, lastShopInvLen = -1;
  function resetShopHudCaches() { shopGridCatBuilt = ''; lastInvSig = '__r__'; lastShopGold = -1; lastShopInvLen = -1; }
  function isShopOpen() { const m = document.getElementById('shop-modal'); return Boolean(m && !m.classList.contains('hidden')); }
  function openShopModal() { document.getElementById('shop-modal')?.classList.remove('hidden'); document.getElementById('shop-toggle-btn')?.classList.add('active'); refreshShopUI(true); }
  function closeShopModal() { document.getElementById('shop-modal')?.classList.add('hidden'); document.getElementById('shop-toggle-btn')?.classList.remove('active'); }
  function toggleShopModal() { if (isShopOpen()) closeShopModal(); else openShopModal(); }
  function getVisibleShopItems() {
    let list;
    if (activeShopCat === 'all') list = SHOP_ITEMS;
    else if (activeShopCat === 'BOOTS') list = SHOP_ITEMS.filter((i) => i.isBoots);
    else if (activeShopCat === 'TANK_ALL') list = SHOP_ITEMS.filter((i) => (i.tags || []).some((t) => t === 'TANK' || t === 'SPIRIT'));
    else if (activeShopCat === 'PARTS') list = SHOP_ITEMS.filter((i) => (i.tags || []).some((t) => t === 'BASIC' || t === 'EPIC'));
    else if (activeShopCat === 'COMPLETED') list = SHOP_ITEMS.filter((i) => (i.tags || []).some((t) => t === 'MYTHIC' || t === 'LEGEND'));
    else list = SHOP_ITEMS.filter((i) => (i.tags || []).includes(activeShopCat));
    const q = (shopSearchQuery || '').trim().toLowerCase();
    if (q) list = list.filter((i) => (`${i.name} ${i.category} ${i.statsText} ${i.passiveText} ${(i.tags || []).join(' ')}`).toLowerCase().includes(q));
    return list;
  }
  function getQuickBuyCandidate(c) {
    if (!c) return null;
    const recIds = RECOMMENDED_BUILDS[c.def.id] || RECOMMENDED_BUILDS.jb;
    for (const rid of recIds) {
      const target = SHOP_ITEMS.find((x) => x.id === rid);
      if (!target || c.inventory.some((o) => o.id === target.id)) continue;
      if (target.isMythic && c.inventory.some((o) => o.isMythic)) continue;
      const qt = getCraftingQuote(c, target);
      if (qt.canAfford) return { item: target, quote: qt };
      if (target.buildsFrom) {
        for (const pid of target.buildsFrom) {
          if (c.inventory.some((o) => o.id === pid)) continue;
          const part = SHOP_ITEMS.find((x) => x.id === pid);
          if (!part) continue;
          const qp = getCraftingQuote(c, part);
          if (qp.canAfford) return { item: part, quote: qp };
        }
      }
    }
    return null;
  }

  ['shop-modal', 'inventory-grid', 'shop-toggle-btn', 'blueprint-modal'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('mousedown', (e) => e.stopPropagation());
      el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    }
  });
  document.querySelector('.bottom-bar')?.addEventListener('mousedown', (e) => e.stopPropagation());
  document.getElementById('shop-toggle-btn')?.addEventListener('click', toggleShopModal);
  document.getElementById('shop-close-btn')?.addEventListener('click', closeShopModal);
  document.getElementById('guide-help-btn')?.addEventListener('click', () => {
    document.getElementById('blueprint-modal')?.classList.toggle('hidden');
  });
  document.getElementById('blueprint-close-btn')?.addEventListener('click', () => {
    document.getElementById('blueprint-modal')?.classList.add('hidden');
  });
  document.querySelectorAll('#shop-cat-bar .shop-cat-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeShopCat = tab.dataset.cat || 'all';
      document.querySelectorAll('#shop-cat-bar .shop-cat-tab').forEach((t) => t.classList.toggle('active', t === tab));
      shopGridCatBuilt = ''; refreshShopUI(true);
    });
  });
  document.getElementById('shop-search')?.addEventListener('input', (e) => {
    shopSearchQuery = e.target.value || '';
    shopGridCatBuilt = ''; refreshShopUI(true);
  });
  document.getElementById('shop-quick-buy')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const qb = getQuickBuyCandidate(player);
    if (qb) buyItemForChamp(player, qb.item);
  });

  function ensureInventorySlotsDOM() {
    const g = document.getElementById('inventory-grid'); if (!g || g.children.length === 6) return g;
    g.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const sl = document.createElement('div'); sl.className = 'inv-slot';
      sl.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); sellInventorySlot(i); });
      g.appendChild(sl);
    }
    return g;
  }

  function refreshInventoryUI(force = false) {
    const g = ensureInventorySlotsDOM(); if (!g || !player) return;
    const sig = player.inventory.map((i) => i.id).join('|');
    if (!force && sig === lastInvSig) return; lastInvSig = sig;
    for (let i = 0; i < 6; i++) {
      const sl = g.children[i], it = player.inventory[i];
      sl.className = 'inv-slot' + (it ? ` filled tier-${it.tier}` : '');
      sl.innerHTML = it
        ? `${itemImgHtml(it.id, it.name)}<span class="inv-slot-idx">${i + 1}</span>
           <div class="inv-tooltip"><div class="inv-tip-head"><span>${it.name}</span><span>${it.cost}G</span></div>
           <div class="inv-tip-cat">${it.category}</div><div class="inv-tip-stats">${it.statsText}</div>
           <div>${it.passiveText}</div><div class="inv-tip-sell">Right-click to sell (+${Math.round(it.cost * 0.7)}G)</div></div>`
        : `${ICONS ? ICONS.UI.emptySlot : ''}<span class="inv-slot-idx">${i + 1}</span>`;
    }
  }

  function renderRecipeInspector(it) {
    const insp = document.getElementById('shop-inspector'); if (!insp || !player || !it) return;
    selectedShopItemId = it.id;
    document.querySelectorAll('#shop-modal-grid .shop-card').forEach((c) => c.classList.toggle('selected-insp', c.dataset.itemId === it.id));
    const q = getCraftingQuote(player, it);
    let treeHtml = '';
    if (it.buildsFrom && it.buildsFrom.length) {
      const used = new Set();
      const chips = it.buildsFrom.map((pid) => {
        const p = SHOP_ITEMS.find((x) => x.id === pid);
        const idx = player.inventory.findIndex((o, oi) => o.id === pid && !used.has(oi));
        const has = idx >= 0; if (has) used.add(idx);
        return `<button type="button" class="tree-node ${has ? 'owned' : ''}" data-part="${pid}">${itemImgHtml(pid, p.name)}<span>${has ? '✓ ' : ''}${p.name.split(' ')[0]}</span><span style="color:${has ? '#4ade80' : '#fde047'}">${has ? 'OWNED' : `${p.cost}G`}</span></button>`;
      }).join('<span style="color:#ffd700;font-weight:900;">+</span>');
      treeHtml = `<div class="insp-tree"><div class="insp-tree-lbl">RECIPE TREE (Click part to buy)</div><div class="insp-tree-row">${chips}</div></div>`;
    }
    const upgradesInto = SHOP_ITEMS.filter((x) => (x.buildsFrom || []).includes(it.id));
    let intoHtml = '';
    if (upgradesInto.length) {
      const ichips = upgradesInto.map((u) => `<button type="button" class="builds-into-chip" data-into="${u.id}">${itemImgHtml(u.id, u.name)}<span>${u.name}</span></button>`).join('');
      intoHtml = `<div class="insp-tree"><div class="insp-tree-lbl">BUILDS INTO</div><div class="builds-into-row">${ichips}</div></div>`;
    }
    const blockTxt = itemBlockedText(it, q);
    insp.innerHTML = `
      <div class="insp-head">
        ${itemImgHtml(it.id, it.name)}
        <div><div class="insp-name">${it.name}</div><div class="insp-cat">${it.category}${it.isBoots ? ' • MAX 1 BOOTS' : (it.isMythic ? ' • MAX 1 MYTHIC' : '')}</div></div>
      </div>
      <div class="insp-stats">${it.statsText}</div>
      <div class="insp-passive">${it.passiveText}</div>
      ${treeHtml}
      ${intoHtml}
      <button type="button" id="insp-buy-action" class="insp-buy-btn ${q.canAfford ? '' : 'blocked'}">${blockTxt}</button>`;
    insp.querySelectorAll('.tree-node').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const part = SHOP_ITEMS.find((x) => x.id === btn.dataset.part);
        if (part) buyItemForChamp(player, part);
      });
    });
    insp.querySelectorAll('[data-into]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const up = SHOP_ITEMS.find((x) => x.id === btn.dataset.into);
        if (up) renderRecipeInspector(up);
      });
    });
    insp.querySelector('#insp-buy-action')?.addEventListener('click', (e) => {
      e.stopPropagation(); buyItemForChamp(player, it);
    });
  }

  function itemBlockedText(it, q) {
    if (it.isConsumable) return player.gold < it.cost ? `NEED ${Math.ceil(it.cost - player.gold)}G` : `DRINK / USE — ${it.cost}G`;
    return q.mythBlocked ? 'MAX 1 MYTHIC' : (q.bootsBlocked ? 'SELL OLD BOOTS FIRST' : (q.slotsAfter > 6 ? 'BAG FULL (6/6)' : (player.gold < q.combineCost ? `NEED ${Math.ceil(q.combineCost - player.gold)}G` : `${q.ownedIndices.length ? 'FORGE' : 'BUY'} — ${q.combineCost}G`)));
  }

  function refreshRecommendedStrip() {
    const strip = document.getElementById('shop-rec-strip'); if (!strip || !player) return;
    const ids = RECOMMENDED_BUILDS[player.def.id] || RECOMMENDED_BUILDS.jb;
    strip.innerHTML = `<span class="shop-rec-lbl">CORE:</span>` + ids.map((id) => {
      const it = SHOP_ITEMS.find((x) => x.id === id);
      if (!it) return '';
      return `<button type="button" class="rec-chip" data-rec="${it.id}">${itemImgHtml(it.id, it.name)}<span>${it.name.split(' ')[0]}</span></button>`;
    }).join('');
    strip.querySelectorAll('.rec-chip').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const it = SHOP_ITEMS.find((x) => x.id === b.dataset.rec);
        if (it) renderRecipeInspector(it);
      });
    });
  }

  let _shop2027Mounted = false;
  function ensureShop2027Mounted() {
    if (_shop2027Mounted || !window.Shop2027 || !window.Shop2027.mount) return _shop2027Mounted;
    try {
      window.Shop2027.mount({
        getPlayer: () => player,
        getItems: () => SHOP_ITEMS,
        getQuote: getCraftingQuote,
        buyItem: (ch, it) => buyItemForChamp(ch || player, it),
        sellItem: (_ch, slotIdx) => sellInventorySlot(slotIdx),
        closeShop: closeShopModal,
        uiIconHtml
      });
      _shop2027Mounted = true;
    } catch (err) { console.warn('Shop2027 mount failed:', err); }
    return _shop2027Mounted;
  }

  function refreshShopUI(force = false) {
    if (!player) return;
    if (ensureShop2027Mounted()) {
      const gInt = Math.floor(player.gold);
      const pill = document.getElementById('shop-gold-pill'); if (pill) pill.textContent = `${gInt}G`;
      refreshInventoryUI(force);
      window.Shop2027.refresh(force);
      return;
    }
    const gInt = Math.floor(player.gold), invLen = player.inventory.length;
    const pill = document.getElementById('shop-gold-pill'); if (pill) pill.textContent = `${gInt}G`;
    refreshInventoryUI(force);
    const grid = document.getElementById('shop-modal-grid'); if (!grid) return;
    const items = getVisibleShopItems();
    const buildKey = `${activeShopCat}|${(shopSearchQuery || '').trim().toLowerCase()}`;
    if (shopGridCatBuilt !== buildKey) {
      grid.innerHTML = '';
      const addSection = (title) => {
        const hdr = document.createElement('div');
        hdr.className = 'shop-section-hdr';
        hdr.textContent = title;
        grid.appendChild(hdr);
      };
      const appendCard = (it) => {
        const card = document.createElement('button');
        card.type = 'button'; card.className = `shop-card tier-${it.tier}` + (it.id === selectedShopItemId ? ' selected-insp' : ''); card.dataset.itemId = it.id;
        const shortBadges = String(it.statsText || '').split('•').map((s) => s.trim()).filter(Boolean).slice(0, 2).map((b) => `<span class="sbadge">${b}</span>`).join('');
        const perkChip = it.id === 'tidewalker_boots' ? '<span class="sbadge perk">RIVER +10% DMG</span>'
          : (it.id === 'skyhopper_boots' ? '<span class="sbadge perk">TREE HOP +2</span>'
          : (it.isMythic ? '<span class="sbadge perk">MYTHIC</span>'
          : (it.isLegend ? '<span class="sbadge perk">LEGEND</span>' : '')));
        card.innerHTML = `
          <div class="shop-card-icon">${itemImgHtml(it.id, it.name)}<span class="shop-quick-key hidden"></span><span class="shop-owned-badge hidden"></span></div>
          <div class="shop-card-body">
            <div class="shop-card-top"><span class="shop-card-name">${it.name}</span><span class="shop-card-cost">${it.cost}G</span></div>
            <div class="shop-card-badges">${shortBadges}${perkChip}</div>
          </div>`;
        card.addEventListener('click', () => {
          if (selectedShopItemId === it.id) buyItemForChamp(player, it);
          else renderRecipeInspector(it);
        });
        card.addEventListener('dblclick', () => buyItemForChamp(player, it));
        card.addEventListener('mouseenter', () => { if (selectedShopItemId !== it.id) renderRecipeInspector(it); });
        grid.appendChild(card);
      };
      if (items.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'shop-empty';
        empty.textContent = 'No items match your search.';
        grid.appendChild(empty);
      } else if (!(shopSearchQuery || '').trim()) {
        const sections = activeShopCat === 'all'
          ? [['CONSUMABLES', (i) => i.tier === 'consumable'], ['STARTER ITEMS', (i) => i.tier === 'starter'], ['BOOTS', (i) => i.tier === 'boots'], ['BASIC COMPONENTS', (i) => i.tier === 'basic'], ['EPIC COMPONENTS', (i) => i.tier === 'epic'], ['MYTHICS (MAX 1)', (i) => i.tier === 'mythic'], ['LEGENDARIES', (i) => i.tier === 'legend']]
          : [['STARTERS & CONSUMABLES', (i) => i.tier === 'consumable' || i.tier === 'starter'], ['BOOTS', (i) => i.tier === 'boots'], ['COMPONENTS', (i) => i.tier === 'basic' || i.tier === 'epic'], ['MYTHICS & LEGENDS', (i) => i.tier === 'mythic' || i.tier === 'legend']];
        let groupedAny = false;
        sections.forEach(([label, fn]) => {
          const group = items.filter(fn);
          if (group.length) { groupedAny = true; addSection(label); group.forEach(appendCard); }
        });
        if (!groupedAny) items.forEach(appendCard);
      } else {
        items.forEach(appendCard);
      }
      shopGridCatBuilt = buildKey; force = true;
      refreshRecommendedStrip();
    }
    const qbBtn = document.getElementById('shop-quick-buy');
    if (qbBtn) {
      const qb = getQuickBuyCandidate(player);
      qbBtn.classList.toggle('hidden', !qb);
      if (qb) qbBtn.textContent = `QUICK BUY: ${qb.item.name.toUpperCase()} (${qb.quote.combineCost}G)`;
    }
    if (!force && gInt === lastShopGold && invLen === lastShopInvLen) return;
    lastShopGold = gInt; lastShopInvLen = invLen;
    const mg = document.getElementById('shop-modal-gold'); if (mg) mg.textContent = `${gInt}G`;
    const sp = document.getElementById('shop-slot-pill'); if (sp) sp.textContent = `${invLen} / 6`;
    const bagSlots = document.getElementById('shop-bag-slots');
    if (bagSlots) {
      bagSlots.innerHTML = [0, 1, 2, 3, 4, 5].map((i) => {
        const it = player.inventory[i];
        return `<div class="bag-mini ${it ? 'filled' : ''}" data-slot="${i}" title="${it ? `${it.name} (Right-click to sell)` : 'Empty Slot'}">${it ? itemImgHtml(it.id, it.name) : ''}</div>`;
      }).join('');
      bagSlots.querySelectorAll('.bag-mini.filled').forEach((el) => {
        el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); sellInventorySlot(Number(el.dataset.slot)); });
      });
    }
    const owned = {}; player.inventory.forEach((x) => { owned[x.id] = (owned[x.id] || 0) + 1; });
    let qIdx = 0;
    grid.querySelectorAll('.shop-card').forEach((card) => {
      const it = SHOP_ITEMS.find((x) => x.id === card.dataset.itemId); if (!it) return;
      const q = getCraftingQuote(player, it);
      card.classList.toggle('unaffordable', !q.canAfford);
      const costEl = card.querySelector('.shop-card-cost');
      if (costEl) costEl.innerHTML = q.discount > 0 ? `<span class="shop-cost-strike">${it.cost}</span>${q.combineCost}G` : `${it.cost}G`;
      const qb = card.querySelector('.shop-quick-key');
      if (qb) { if (q.canAfford && qIdx < 6) { qb.textContent = String(++qIdx); qb.classList.remove('hidden'); } else qb.classList.add('hidden'); }
      const ob = card.querySelector('.shop-owned-badge');
      if (ob) { const cnt = owned[it.id] || 0; if (cnt > 0) { ob.textContent = `x${cnt}`; ob.classList.remove('hidden'); } else ob.classList.add('hidden'); }
    });
    const sel = SHOP_ITEMS.find((x) => x.id === selectedShopItemId) || SHOP_ITEMS[0];
    if (sel) renderRecipeInspector(sel);
  }

  function renderScoreboard() {
    const body = document.getElementById('scoreboard-body'); if (!body) return;
    const bs = document.getElementById('sb-blue-score'); if (bs) bs.textContent = blueKills;
    const rs = document.getElementById('sb-red-score'); if (rs) rs.textContent = redKills;
    const bSeal = document.getElementById('sb-blue-seals'); if (bSeal) bSeal.textContent = `${blueSeals}/2 SEALS`;
    const rSeal = document.getElementById('sb-red-seals'); if (rSeal) rSeal.textContent = `${redSeals}/2 SEALS`;
    const clk = document.getElementById('sb-clock'); if (clk) clk.textContent = formatTime(time);

    const mins = Math.max(0.25, time / 60);
    const buffDots = (c) => {
      const out = [];
      if (c.blueBuff > 0) out.push('<span class="sb-buff blue" title="Azure Boon">AZR</span>');
      if (c.redBuff > 0) out.push('<span class="sb-buff red" title="Ember Boon">EMB</span>');
      if (c.baronBuff > 0) out.push('<span class="sb-buff lev" title="Leviathan Sovereignty">LEV</span>');
      return out.join('');
    };
    const row = (c) => {
      const kdaRatio = ((c.kills + c.assists) / Math.max(1, c.deaths)).toFixed(1);
      const csMin = time > 10 ? (c.cs / mins).toFixed(1) : '0.0';
      return `
      <div class="sb-row${c.isPlayer ? ' is-you' : ''}${c.respawn > 0 ? ' is-dead' : ''}">
        <div class="sb-port-wrap">
          <img src="${portraitSrc(c.def.id)}" alt="${c.def.name}" onerror="this.style.visibility='hidden'"/>
          <span class="sb-lvl-pip">${c.lvl}</span>
        </div>
        <div class="sb-champ-meta">
          <span class="sb-cname">${(c.remoteClientId || (activeMP && c.isPlayer)) ? `${String(c.displayName || c.def.name).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]))} <small style="color:#94a3b8;">(${c.def.name})</small>` : c.def.name}${c.isPlayer ? ' <em class="sb-you-tag">YOU</em>' : (c.remoteClientId ? ' <em class="sb-you-tag" style="background:rgba(56,189,248,0.2);color:#7dd3fc;">MP</em>' : '')}</span>
          <span class="sb-role">${(c.roleTag || 'LANE').toUpperCase()}${c.respawn > 0 ? ` • ${Math.ceil(c.respawn)}s` : ''}</span>
        </div>
        <div class="sb-kda"><b>${c.kills}</b> / <span class="d">${c.deaths}</span> / <b>${c.assists}</b><div class="sb-ratio">${kdaRatio} KDA</div></div>
        <div class="sb-cs"><b>${c.cs}</b><div>${csMin}/m</div></div>
        <div class="sb-gold">${Math.floor(c.gold)}g</div>
        <div class="sb-items">${[0, 1, 2, 3, 4, 5].map((i) => `<div class="sb-item-box">${c.inventory[i] ? itemImgHtml(c.inventory[i].id, c.inventory[i].name) : ''}</div>`).join('')}</div>
        <div class="sb-buffs">${buffDots(c)}</div>
      </div>`;
    };
    const myTeam = player?.team || 'blue';
    const foeTeam = myTeam === 'blue' ? 'red' : 'blue';
    const myKills = myTeam === 'blue' ? blueKills : redKills;
    const foeKills = foeTeam === 'blue' ? blueKills : redKills;
    const colHdr = '<div class="sb-col-hdr"><span></span><span>CHAMPION</span><span>K / D / A</span><span>CS</span><span>GOLD</span><span>BUILD</span><span>BUFFS</span></div>';
    body.innerHTML = `<div class="sb-team-hdr ${myTeam}"><span>${myTeam.toUpperCase()} ALLIES (YOUR TEAM)</span><span>${myKills} KILLS</span></div>${colHdr}${champions.filter((c) => c.team === myTeam).map(row).join('')}
      <div class="sb-team-hdr ${foeTeam}"><span>${foeTeam.toUpperCase()} FOES (ENEMY TEAM)</span><span>${foeKills} KILLS</span></div>${colHdr}${champions.filter((c) => c.team === foeTeam).map(row).join('')}`;
  }

  function triggerBossRally() {
    if (!running || !player) return;
    const boss = jungleBosses.find((jb) => jb.id === 'boss_leviathan' && jb.respawn <= 0)
      || jungleBosses.find((jb) => jb.isBoss && !jb.isGuardianDragon && jb.respawn <= 0)
      || jungleBosses.find((jb) => jb.buffType && jb.respawn <= 0);
    if (!boss) { addSfx(player.x, player.y - 30, 'NO OBJECTIVE UP YET!', '#f59e0b', 16); return; }
    bossRallyTarget = boss; bossRallyTimer = 24;
    if (window.SFX) window.SFX.rally();
    triggerCutIn('TEAM RALLY!', `ALLIES ROTATING TO ${boss.name}!`, '#c084fc');
    addFeed(`${player.def.name} rallied team to ${boss.name}!`);
  }
  document.getElementById('rally-btn')?.addEventListener('click', triggerBossRally);

  // Hover Preview Wire-up for Ability Ground Range Indicators!
  document.querySelectorAll('.ab-slot[data-slot]').forEach((el) => {
    const sl = el.getAttribute('data-slot');
    el.addEventListener('mouseenter', () => { hoverAbilitySlot = sl; });
    el.addEventListener('mouseleave', () => { if (hoverAbilitySlot === sl) hoverAbilitySlot = null; });
  });

  function computeAbilityIndicator() {
    if (!running || !player || player.respawn > 0) return null;
    const slot = heldAbilitySlot || hoverAbilitySlot;
    if (!slot) return null;
    const wx = mouse.worldX, wy = mouse.worldY;
    const dx = wx - player.x, dy = wy - player.y;
    const angle = Math.atan2(dy, dx);
    const rawDist = Math.hypot(dx, dy);
    const foes = champions.filter((c) => c.team !== player.team && c.respawn <= 0);

    if (slot === 'd') {
      const range = 385, width = 86;
      const tx = player.x + Math.cos(angle) * Math.min(range, Math.max(150, rawDist));
      const ty = player.y + Math.sin(angle) * Math.min(range, Math.max(150, rawDist));
      return { shape: 'dash', range, width, angle, tx, ty, hasEnemy: false };
    }
    if (slot === '4') {
      const range = 420, radius = 420;
      const d = Math.min(range, rawDist);
      return { shape: 'aoe', range, radius: 135, angle, tx: player.x + Math.cos(angle) * d, ty: player.y + Math.sin(angle) * d, hasEnemy: false };
    }
    const ab = player.def.abilities[slot];
    if (!ab) return null;
    const range = ab.range || 360;
    const shape = ab.shape || 'line';
    const dClamped = Math.min(range, rawDist);
    const tx = player.x + Math.cos(angle) * dClamped;
    const ty = player.y + Math.sin(angle) * dClamped;
    let hasEnemy = false;
    if (shape === 'self') hasEnemy = foes.some((f) => dist(player, f) <= (ab.radius || range) + f.r);
    else if (shape === 'aoe') hasEnemy = foes.some((f) => dist({ x: tx, y: ty }, f) <= (ab.radius || 140) + f.r);
    else if (shape === 'cone') hasEnemy = foes.some((f) => { const d = dist(player, f); const a = Math.atan2(f.y - player.y, f.x - player.x); return d <= range + f.r && Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle))) <= (ab.angle || 0.6) * 0.55; });
    else if (shape === 'mark') hasEnemy = foes.some((f) => f.ledgerMark > 0 && dist(player, f) <= range);
    else {
      const ex = player.x + Math.cos(angle) * range, ey = player.y + Math.sin(angle) * range;
      const l2 = range * range;
      hasEnemy = foes.some((f) => {
        const u = clamp(((f.x - player.x) * (ex - player.x) + (f.y - player.y) * (ey - player.y)) / l2, 0, 1);
        return Math.hypot(f.x - (player.x + u * (ex - player.x)), f.y - (player.y + u * (ey - player.y))) <= (ab.width || 60) * 0.65 + f.r;
      });
    }
    return { shape, range, width: ab.width || 60, radius: ab.radius || 140, halfAngle: (ab.angle || 0.6) * 0.5, angle, tx, ty, hasEnemy };
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && running) {
      e.preventDefault();
      if (!scoreboardOpen) { scoreboardOpen = true; renderScoreboard(); document.getElementById('scoreboard-modal')?.classList.remove('hidden'); }
      return;
    }
    if (e.key === 'Escape') {
      const wlModal = document.getElementById('world-lore-modal');
      if (wlModal && !wlModal.classList.contains('hidden')) { wlModal.classList.add('hidden'); return; }
      if (heldAbilitySlot) { heldAbilitySlot = null; return; }
      if (isShopOpen()) { closeShopModal(); return; }
      document.getElementById('blueprint-modal')?.classList.add('hidden');
    }
    if (!running || pausedForUpgrade || !player) return;
    lastPlayerInputTime = time;
    if (e.code === 'Space') { e.preventDefault(); triggerJumpOrParkour(player); return; }
    const k = e.key.toLowerCase();
    if (e.key === '?') { document.getElementById('blueprint-modal')?.classList.toggle('hidden'); return; }
    if (e.ctrlKey && ['q', 'w', 'e', 'r'].includes(k)) { e.preventDefault(); rankUpSkill(player, k); return; }
    if (k === 'b') { toggleShopModal(); return; }
    if (isShopOpen() && ['1', '2', '3', '4', '5', '6'].includes(k)) {
      const aff = getVisibleShopItems().filter((i) => getCraftingQuote(player, i).canAfford);
      if (aff[Number(k) - 1]) buyItemForChamp(player, aff[Number(k) - 1]); return;
    }
    const { x: wx, y: wy } = getWorldCursor(mouse.x, mouse.y);
    if (k === 'g') { triggerRoleActive(player); return; }
    if (k === 't') { triggerEndgameAscension(player); return; }
    if (k === 'f') { castAbility(player, 'f', wx, wy); return; }
    if (['q', 'w', 'e', 'r', 'd', '4'].includes(k)) {
      if (e.repeat) return;
      const cdKey = k === '4' ? 'ward' : k;
      if (['q', 'w', 'e', 'r'].includes(k) && k === 'r' && player.lvl < 6) { addSfx(player.x, player.y - 26, 'ULT UNLOCKS AT LV 6', '#ef4444', 15); return; }
      if (player.cds[cdKey] <= 0.18) heldAbilitySlot = k;
      else castAbility(player, k, wx, wy);
      return;
    }
    else if (k === 's') { heldAbilitySlot = null; attackMoveArmed = false; player.moveTarget = null; player.attackTarget = null; player.attackMove = false; player.windupTimer = 0; player.perchDecisionTimer = 0; player.holdPosition = true; }
    else if (k === 'a') {
      attackMoveArmed = true;
      document.body.classList.add('cursor-enemy');
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Tab') { scoreboardOpen = false; document.getElementById('scoreboard-modal')?.classList.add('hidden'); return; }
    if (!running || pausedForUpgrade || !player) return;
    const k = e.key.toLowerCase();
    if (heldAbilitySlot === k && ['q', 'w', 'e', 'r', 'd', '4'].includes(k)) {
      heldAbilitySlot = null;
      const { x: wx, y: wy } = getWorldCursor(mouse.x, mouse.y);
      const slot = k === '4' ? 'ward' : k;
      if (['q', 'w', 'e', 'r'].includes(k) && ((player.cds[k] > 0 && player.cds[k] <= 0.18) || player.windupTimer > 0)) {
        player.bufferedCast = { slot: k, tx: wx, ty: wy, timer: 0.20 };
        player.windupTimer = 0;
      }
      castAbility(player, slot, wx, wy);
    }
  });

  // Adaptive Self-Learning Bot AI (safe recall, skillshot dodge, wave last-hit, River Boss contests & AFK Base Siege!)
  function updateBotAI(b, dt) {
    if (b.respawn > 0 || b.stun > 0) return;
    const bw = window.AdaptiveAI ? window.AdaptiveAI.getRoleWeights(aiPolicy, b.roleTag) : {
      aggression: 0.92, kiteFactor: 0.92, dodgeSensitivity: 0.9, siegeCommitment: 0.98, bossPriority: 0.9, retreatHpRatio: 0.32
    };
    b.aiStrafeTimer -= dt;
    if (b.aiStrafeTimer <= 0) { b.aiStrafeTimer = 0.4 + Math.random() * 0.6; b.aiStrafeDir = Math.random() < 0.5 ? 1 : -1; }
    if (b.skillPoints > 0) { rankUpSkill(b, 'r') || rankUpSkill(b, 'q') || rankUpSkill(b, 'w') || rankUpSkill(b, 'e'); }

    const enemyCore = cores.find((co) => co.team !== b.team);
    const enemyGuard = jungleBosses.find((jb) => jb.isGuardianDragon && jb.team !== b.team && jb.respawn <= 0);
    const mySeals = b.team === 'blue' ? blueSeals : redSeals;
    const enemyInhibsAlive = turrets.filter((t) => t.team !== b.team && t.tier === 'inhib' && t.hp > 0).length;

    const targetingTower = turrets.find((t) => t.hp > 0 && t.team !== b.team && t.target === b);
    if (targetingTower) {
      b.moveTarget = { x: b.team === 'blue' ? Math.max(240, b.x - 320) : Math.min(WORLD.w - 240, b.x + 320), y: b.y };
      b.attackTarget = null; return;
    }
    // Safe-Retreat to Nearest Allied Teleport Wayshrine (only when >480u from enemy champions!)
    if (b.hp < b.maxHp * (bw.retreatHpRatio || 0.32)) {
      const nearSh = findNearestAlliedShrine(b);
      const distHome = Math.hypot(b.x - (b.team === 'blue' ? 145 : WORLD.w - 145), b.y - MID_Y);
      if (b.tpTimer > 0) { b.moveTarget = null; b.attackTarget = null; return; }
      if (nearSh && distHome > 820) {
        if (Math.hypot(b.x - nearSh.x, b.y - nearSh.y) <= nearSh.r - 12 && (b.tpCooldown || 0) <= 0) {
          startShrineTeleport(b, nearSh); return;
        }
        b.moveTarget = { x: nearSh.x, y: nearSh.y }; b.attackTarget = null; return;
      }
      b.moveTarget = { x: b.team === 'blue' ? 145 : WORLD.w - 145, y: MID_Y }; b.attackTarget = null; return;
    }

    const dodgeRad = 150 * (bw.dodgeSensitivity || 0.9);
    for (const p of projectiles) {
      if (p.team === b.team || p.homingTarget) continue;
      if (Math.hypot(p.x - b.x, p.y - b.y) < dodgeRad) {
        const pa = Math.atan2(p.vy, p.vx) + (Math.PI / 2) * b.aiStrafeDir;
        if (b.cds.d <= 0 && b.hp < b.maxHp * 0.72 && Math.hypot(p.x - b.x, p.y - b.y) < 95) {
          castAbility(b, 'd', b.x + Math.cos(pa) * 280, b.y + Math.sin(pa) * 280);
          return;
        }
        b.moveTarget = { x: b.x + Math.cos(pa) * 115, y: b.y + Math.sin(pa) * 115 }; return;
      }
    }

    const foes = getEnemyUnits(b.team);
    let nearChamp = null, bestCD = Infinity;
    for (const f of foes) {
      const hiddenCanopy = MOBA && MOBA.isCanopyStealthed(f);
      if (!f.def || f.invis > 0 || ((inBrush(f) || hiddenCanopy) && dist(b, f) > (hiddenCanopy ? 165 : 140))) continue;
      const d = dist(b, f); if (d < bestCD) { bestCD = d; nearChamp = f; }
    }
    if (nearChamp && bestCD < 410 * (bw.aggression || 1)) {
      if ((b.lvl >= 10 || time >= 420) && b.cds.t <= 0 && bestCD < 340) triggerEndgameAscension(b);
      if (b.cds.g <= 0 && b.roleTag !== 'jungle' && bestCD < 320) triggerRoleActive(b);
      const ang = Math.atan2(nearChamp.y - b.y, nearChamp.x - b.x);
      // Smart Combo-Route Sequencing (follows champion's W->Q->E->R / Q->W->E->R chain!)
      const route = b.def.comboRoute || ['q', 'w', 'e', 'r'];
      const wantIdx = (b.comboState && b.comboState.target === nearChamp && time - b.comboState.lastAt < 2.2) ? Math.min(route.length - 1, b.comboState.stage) : 0;
      const nextSlot = route[wantIdx];
      if (nextSlot && b.cds[nextSlot] <= 0 && (nextSlot !== 'r' || (b.lvl >= 6 && nearChamp.hp < nearChamp.maxHp * 0.78))) {
        const wantR = (b.def.abilities[nextSlot]?.range || 320) * 0.92;
        if (bestCD < wantR && Math.random() < (wantIdx > 0 ? 0.16 : 0.055) * (bw.aggression || 1)) {
          castAbility(b, nextSlot, nearChamp.x, nearChamp.y);
        }
      } else {
        if (bestCD < 280 && b.cds.q <= 0 && Math.random() < 0.025 * (bw.aggression || 1)) castAbility(b, 'q', nearChamp.x, nearChamp.y);
        if (bestCD < 260 && b.cds.w <= 0 && Math.random() < 0.020 * (bw.aggression || 1)) castAbility(b, 'w', nearChamp.x, nearChamp.y);
        if (bestCD < 220 && b.cds.e <= 0 && Math.random() < 0.018 * (bw.aggression || 1)) castAbility(b, 'e', nearChamp.x, nearChamp.y);
      }
      const atkR = getChampAtkRange(b);
      if (b.cds.atk <= 0 && bestCD <= atkR + nearChamp.r) { b.attackTarget = nearChamp; b.moveTarget = null; }
      else {
        const ideal = atkR > 135 ? atkR * Math.min(0.95, 0.78 + (bw.kiteFactor || 0.9) * 0.14) : 60;
        const rad = bestCD < ideal - 25 ? -1 : (bestCD > ideal + 25 ? 1 : 0);
        const sa = ang + (Math.PI / 2) * b.aiStrafeDir;
        b.moveTarget = { x: b.x + Math.cos(ang) * rad * 85 + Math.cos(sa) * 90, y: b.y + Math.sin(ang) * rad * 85 + Math.sin(sa) * 90 };
        b.attackTarget = null;
      }
      return;
    }

    // Autonomous River Boss Contest (Skywyrm 4:00 & Void Leviathan 10:00) or Player Rally!
    const liveBoss = (b.team === (player ? player.team : 'blue') && bossRallyTimer > 0 && bossRallyTarget && bossRallyTarget.respawn <= 0)
      ? bossRallyTarget
      : ((bw.bossPriority || 0.9) >= 0.85 && time >= 250 && b.hp > b.maxHp * 0.62
        ? jungleBosses.find((jb) => jb.isBoss && !jb.isGuardianDragon && jb.respawn <= 0 && dist(b, jb) < 1600)
        : null);
    if (liveBoss) {
      if (dist(b, liveBoss) > 165) {
        const bwp = (!b.canWalkWater && MOBA) ? MOBA.getBridgeWaypoint(b.x, b.y, liveBoss.x, liveBoss.y) : null;
        b.moveTarget = bwp || { x: liveBoss.x, y: liveBoss.y }; b.attackTarget = null;
      } else { b.attackTarget = liveBoss; b.moveTarget = null; }
      return;
    }

    // AFK Endgame Base Siege: once Core is unsealed, group up, focus Guardian Dragon & Shatter Core!
    if ((mySeals >= 2 || enemyInhibsAlive < 2) && enemyCore && enemyCore.hp > 0 && (bw.siegeCommitment || 0.98) > 0.72) {
      const targetObj = (enemyGuard && dist(b, enemyGuard) < 380) ? enemyGuard : enemyCore;
      if (dist(b, targetObj) > 260) {
        const bwp = (!b.canWalkWater && MOBA) ? MOBA.getBridgeWaypoint(b.x, b.y, targetObj.x, targetObj.y) : null;
        b.moveTarget = bwp || { x: targetObj.x, y: targetObj.y }; b.attackTarget = null;
      } else { b.attackTarget = targetObj; b.moveTarget = null; }
      return;
    }

    if (b.roleTag === 'jungle') {
      const myHalf = (jb) => b.team === 'blue' ? jb.homeX < 2900 : jb.homeX > 3500;
      const camp = jungleBosses.find((jb) => jb.respawn <= 0 && !jb.isBoss && !jb.isGuardianDragon && myHalf(jb));
      if (camp) {
        if (b.cds.g <= 0 && dist(b, camp) < 380 && camp.hp < 560) triggerRoleActive(b);
        b.attackTarget = camp; b.moveTarget = null; return;
      }
    }

    const lowMinion = minions.filter((m) => m.team !== b.team && m.hp > 0 && Math.abs(m.y - b.lane) < 220 && dist(b, m) < 360).sort((a, c) => a.hp - c.hp)[0];
    if (lowMinion) { b.attackTarget = lowMinion; b.moveTarget = null; return; }

    const isProtected = (t) => {
      if (t.tier === 'inner') return turrets.some((o) => o.team === t.team && o.lane === t.lane && o.tier === 'outer' && o.hp > 0);
      if (t.tier === 'inhib') return turrets.some((o) => o.team === t.team && o.lane === t.lane && o.tier === 'inner' && o.hp > 0);
      if (cores.includes(t)) return turrets.filter((o) => o.team === t.team && o.tier === 'inhib' && o.hp > 0).length >= 2;
      return false;
    };
    const valid = getEnemyUnits(b.team).find((t) => !isProtected(t) && dist(b, t) < 360);
    if (valid) { b.attackTarget = valid; b.moveTarget = null; return; }

    // Smart Lane Rotation: if assigned lane is cleared of enemy turrets, rotate to other living lane!
    const laneEnemyTurret = turrets.find((t) => t.team !== b.team && t.hp > 0 && Math.abs(t.lane - b.lane) < 120);
    if (!laneEnemyTurret) {
      const otherTurret = turrets.filter((t) => t.team !== b.team && t.hp > 0).sort((a, c) => b.team === 'blue' ? a.x - c.x : c.x - a.x)[0];
      const pushGoal = otherTurret || enemyGuard || enemyCore;
      if (pushGoal) {
        b.lane = otherTurret ? otherTurret.lane : MID_Y;
        const bwp = (!b.canWalkWater && MOBA) ? MOBA.getBridgeWaypoint(b.x, b.y, pushGoal.x, pushGoal.y) : null;
        b.moveTarget = bwp || { x: pushGoal.x, y: pushGoal.y }; b.attackTarget = null; return;
      }
    }

    const laneAllies = minions.filter((m) => m.team === b.team && m.hp > 0 && Math.abs(m.y - b.lane) < 160);
    if (laneAllies.length) {
      const lead = laneAllies.sort((a, c) => b.team === 'blue' ? c.x - a.x : a.x - c.x)[0];
      b.moveTarget = { x: lead.x + (b.team === 'blue' ? -52 : 52), y: b.lane };
    } else {
      b.moveTarget = { x: b.team === 'blue' ? 2150 : WORLD.w - 2150, y: b.lane };
    }
    b.attackTarget = null;
  }

  function claimSoulOrb(so, champ) {
    const idx = soulOrbs.indexOf(so);
    if (idx < 0 || !champ) return;
    soulOrbs.splice(idx, 1);
    const riseP = clamp(1 - (so.life / Math.max(0.1, so.maxLife || 2.6)), 0, 1);
    const isSweetSpot = riseP >= 0.30 && riseP <= 0.65;
    const isDeny = so.ownerTeam !== champ.team;
    champ.soulStreak = (champ.soulStreakTimer || 0) > 0 ? Math.min(5, (champ.soulStreak || 0) + 1) : 1;
    champ.soulStreakTimer = 14.0;
    champ.soulHaste = 2.2;
    const streakMult = 1 + (champ.soulStreak - 1) * 0.15;
    const baseMult = isDeny ? (isSweetSpot ? 1.65 : 1.15) : (isSweetSpot ? 1.50 : 1.0);
    const gainG = Math.round(so.gold * baseMult * streakMult);
    const gainX = Math.round(so.xp * baseMult);
    champ.gold += gainG; champ.xp += gainX;
    if (so.isMedicOrb) recordHeal(champ, 85 * (champ.grievousTimer > 0 ? 0.6 : 1));
    else if (isSweetSpot && !isDeny) recordHeal(champ, 28 * (champ.grievousTimer > 0 ? 0.6 : 1));
    emitVFX(isDeny ? 'soul_deny' : 'soul_secure', so.x, so.y, { z: so.z || 40, r: isSweetSpot ? 68 : 48, color: so.isMedicOrb ? 0x34d399 : (isDeny ? 0xf43f5e : 0xfde047), life: 0.45 });
    if (champ.isPlayer) {
      if (window.SFX && window.SFX.pickup) window.SFX.pickup();
      const sTag = champ.soulStreak > 1 ? ` x${champ.soulStreak}` : '';
      const healTag = so.isMedicOrb ? ' +85HP' : (isSweetSpot && !isDeny ? ' +28HP' : '');
      const tag = isSweetSpot ? (isDeny ? `PERFECT DENY!${sTag} +${gainG}G` : `PERFECT SECURE!${sTag} +${gainG}G${healTag}`) : (isDeny ? `DENIED!${sTag} +${gainG}G` : `SECURED${sTag} +${gainG}G${healTag}`);
      addSfx(so.x, so.y - 44, tag, isSweetSpot ? '#fde047' : (so.isMedicOrb ? '#34d399' : (isDeny ? '#f43f5e' : '#4ade80')), isSweetSpot ? 20 : 17, 'status');
    }
  }

  function spawnMinionWave() {
    waveCount++;
    const hasCannon = waveCount % 3 === 0;
    const hpScale = 1 + Math.min(1.4, (time / 60) * 0.08);
    const dmgScale = 1 + Math.min(1.2, (time / 60) * 0.07);
    [TOP_Y, BOT_Y].forEach((laneY) => {
      for (const team of ['blue', 'red']) {
        const bx = team === 'blue' ? 580 : WORLD.w - 580, dir = team === 'blue' ? -1 : 1;
        const enemyInhibDown = !turrets.some((t) => t.team !== team && t.tier === 'inhib' && Math.abs(t.lane - laneY) < 120 && t.hp > 0);
        // Bigger, tankier minions + Deadlock-style Sanctuary Banner-Bearer Medic trooper!
        for (let i = 0; i < 3; i++) minions.push({ id: minionSeq++, team, type: 'melee', label: 'Vanguard Squire', x: bx + dir * (i * 34), y: laneY + (i - 1) * 38, laneY, r: 16, hp: Math.round(330 * hpScale), maxHp: Math.round(330 * hpScale), atkRange: 48, dmg: Math.round(16 * dmgScale), goldValue: 22, xpValue: 36, atkCd: 0, angle: team === 'blue' ? 0 : Math.PI, baronBuff: false });
        for (let i = 0; i < 2; i++) minions.push({ id: minionSeq++, team, type: 'caster', label: 'Rune Acolyte', x: bx + dir * (112 + i * 28), y: laneY + (i === 0 ? -36 : 36), laneY, r: 14, hp: Math.round(215 * hpScale), maxHp: Math.round(215 * hpScale), atkRange: 175, dmg: Math.round(20 * dmgScale), goldValue: 16, xpValue: 26, atkCd: 0, angle: team === 'blue' ? 0 : Math.PI, baronBuff: false });
        // Deadlock Medic Trooper: Banner-Bearer heals allied lane minions & champions!
        minions.push({ id: minionSeq++, team, type: 'medic', label: 'Banner Medic', x: bx + dir * 138, y: laneY, laneY, r: 15, hp: Math.round(275 * hpScale), maxHp: Math.round(275 * hpScale), atkRange: 165, dmg: Math.round(14 * dmgScale), healCd: 4.5, goldValue: 28, xpValue: 34, atkCd: 0, angle: team === 'blue' ? 0 : Math.PI, baronBuff: false });
        if (hasCannon) minions.push({ id: minionSeq++, team, type: 'cannon', label: 'Relic Siege-Cart', x: bx + dir * 185, y: laneY, laneY, r: 22, hp: Math.round(720 * hpScale), maxHp: Math.round(720 * hpScale), atkRange: 195, dmg: Math.round(42 * dmgScale), goldValue: 68, xpValue: 62, atkCd: 0, angle: team === 'blue' ? 0 : Math.PI, baronBuff: false });
        if (enemyInhibDown) minions.push({ id: minionSeq++, team, type: 'cannon', label: 'Sovereign Sentinel', x: bx + dir * 215, y: laneY, laneY, r: 26, hp: Math.round(1320 * hpScale), maxHp: Math.round(1320 * hpScale), atkRange: 185, dmg: Math.round(74 * dmgScale), goldValue: 96, xpValue: 90, atkCd: 0, angle: team === 'blue' ? 0 : Math.PI, baronBuff: true, isSuper: true });
      }
    });
  }

  function tickUnitBurn(u, dt) {
    if (!u || !(u.burnTimer > 0)) return;
    if (u.hp <= 0 || u.respawn > 0) { u.burnTimer = 0; return; }
    u.burnTimer = Math.max(0, u.burnTimer - dt); u.burnTick = (u.burnTick || 0.5) - dt;
    if (u.burnTick <= 0) { u.burnTick += 0.5; dealDamage(u.burnOwner, u, (u.burnDps || 24) * 0.5, true, { isBurnTick: true }); }
  }

  function update(rawDt) {
    if (!running || pausedForUpgrade) return;
    if (hitStop > 0) { hitStop = Math.max(0, hitStop - rawDt); return; }
    if (player) {
      if (player.perchLandLock > 0) player.perchLandLock = Math.max(0, player.perchLandLock - rawDt);
      if (player.perchDecisionTimer > 0) player.perchDecisionTimer = Math.max(0, player.perchDecisionTimer - rawDt);
    }
    let dt = rawDt;
    if (hitSlowMo > 0) {
      hitSlowMo = Math.max(0, hitSlowMo - rawDt);
      dt = rawDt * hitSlowScale;
      if (hitSlowMo <= 0) hitSlowScale = 1.0;
    } else if (player && player.perchDecisionTimer > 0 && !player.leapArc && (player.groundZ || 0) >= 18) {
      const pRem = player.perchDecisionTimer;
      const pkSlow = pRem < 0.25 ? lerp(1.0, 0.42, pRem / 0.25) : 0.42;
      dt = rawDt * pkSlow;
    }
    if (tpPingTimer > 0) tpPingTimer = Math.max(0, tpPingTimer - dt);
    if (bossRallyTimer > 0) bossRallyTimer = Math.max(0, bossRallyTimer - dt);
    if (turretWarnCooldown > 0) turretWarnCooldown = Math.max(0, turretWarnCooldown - dt);
    time += dt;
    if (cutIn) { cutIn.life -= dt; if (cutIn.life <= 0) { cutIn = null; document.getElementById('event-banner')?.classList.add('hidden'); } }
    if (impactFlash > 0) impactFlash = Math.max(0, impactFlash - dt);
    if (invertCanvas > 0) invertCanvas = Math.max(0, invertCanvas - dt);
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 34);

    for (let i = vfxEvents.length - 1; i >= 0; i--) { vfxEvents[i].life -= dt; if (vfxEvents[i].life <= 0) vfxEvents.splice(i, 1); }
    for (let i = wards.length - 1; i >= 0; i--) { wards[i].life -= dt; if (wards[i].life <= 0) wards.splice(i, 1); }

    waveTimer -= dt; if (waveTimer <= 0) { waveTimer = 28; spawnMinionWave(); }
    crates.forEach((cr) => { if (cr.respawn > 0) { cr.respawn -= dt; if (cr.respawn <= 0) cr.hp = cr.maxHp; } });

    for (const c of champions) {
      Object.keys(c.cds).forEach((k) => { if (c.cds[k] > 0) c.cds[k] = Math.max(0, c.cds[k] - dt); });
      if (c.aegisCd > 0) c.aegisCd = Math.max(0, c.aegisCd - dt);
      if (c.stun > 0) c.stun = Math.max(0, c.stun - dt);
      if (c.trapped > 0) c.trapped = Math.max(0, c.trapped - dt);
      if (c.slow > 0) c.slow = Math.max(0, c.slow - dt);
      if (c.invis > 0) c.invis = Math.max(0, c.invis - dt);
      if (c.overdrive > 0) c.overdrive = Math.max(0, c.overdrive - dt);
      if (c.ledgerMark > 0) c.ledgerMark = Math.max(0, c.ledgerMark - dt);
      if (c.gapShock > 0) c.gapShock = Math.max(0, c.gapShock - dt);
      if (c.smearTimer > 0) c.smearTimer = Math.max(0, c.smearTimer - dt);
      if (c.airCastTimer > 0) c.airCastTimer = Math.max(0, c.airCastTimer - dt);
      if (c.windstrideTimer > 0) c.windstrideTimer = Math.max(0, c.windstrideTimer - dt);
      if (c.heartbloomCd > 0) c.heartbloomCd = Math.max(0, c.heartbloomCd - dt);
      if (c.trapProcCd > 0) c.trapProcCd = Math.max(0, c.trapProcCd - dt);
      if (c.perchStealthReveal > 0) c.perchStealthReveal = Math.max(0, c.perchStealthReveal - dt);
      if (!c.isPlayer && c.perchLandLock > 0) c.perchLandLock = Math.max(0, c.perchLandLock - dt);
      if (c.ascendTimer > 0) {
        c.ascendTimer = Math.max(0, c.ascendTimer - dt);
        if (c.ascendTimer === 0) {
          if (c.ascendRole === 'top') { c.maxHp = Math.max(400, c.maxHp - 600); c.hp = Math.min(c.hp, c.maxHp); }
          c.ascendRole = null;
        }
      }
      if (c.hpRegen > 0 && c.hp > 0 && c.respawn <= 0) {
        const regMult = (c.grievousTimer > 0 ? 0.60 : 1.0) * (1 + (c.healPower || 0));
        recordHeal(c, c.hpRegen * regMult * dt);
      }
      if (c.dodgeIframe > 0) c.dodgeIframe = Math.max(0, c.dodgeIframe - dt);
      if (c.counterWindow > 0) c.counterWindow = Math.max(0, c.counterWindow - dt);
      if (c.scorchBoost > 0) c.scorchBoost = Math.max(0, c.scorchBoost - dt);
      if (c.comboState && (time - c.comboState.lastAt > 2.6 || c.comboState.target?.hp <= 0 || c.comboState.target?.respawn > 0)) c.comboState = null;
      if (c.riverWarnCd > 0) c.riverWarnCd = Math.max(0, c.riverWarnCd - dt);
      if (c.jumpWarnCd > 0) c.jumpWarnCd = Math.max(0, c.jumpWarnCd - dt);
      if (c.waterRippleCd > 0) c.waterRippleCd = Math.max(0, c.waterRippleCd - dt);
      if (c.animTimer > 0) { c.animTimer = Math.max(0, c.animTimer - dt); if (c.animTimer === 0) c.animAction = null; }
      if (c.dashTimer > 0) c.dashTimer = Math.max(0, c.dashTimer - dt);
      if (c.prevX !== undefined) {
        const instSpd = Math.hypot(c.x - c.prevX, c.y - c.prevY) / Math.max(0.008, dt);
        c.moveSpeedNow = c.moveSpeedNow !== undefined ? lerp(c.moveSpeedNow, instSpd, Math.min(1, 14 * dt)) : instSpd;
      }
      c.prevX = c.x; c.prevY = c.y;
      if (c.bufferedCast) {
        c.bufferedCast.timer -= dt;
        if (c.cds[c.bufferedCast.slot] <= 0 && c.stun <= 0 && c.respawn <= 0) {
          const bc = c.bufferedCast; c.bufferedCast = null;
          castAbility(c, bc.slot, bc.tx, bc.ty);
        } else if (c.bufferedCast.timer <= 0) c.bufferedCast = null;
      }
      if (c.vaultSpin > 0) c.vaultSpin = Math.max(0, c.vaultSpin - dt * 2.2);
      if (c.landSquash > 0) c.landSquash = Math.max(0, c.landSquash - dt * 4.5);
      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
      if (c.deathAnim > 0) c.deathAnim = Math.max(0, c.deathAnim - dt);
      if (c.plungeWindow > 0) c.plungeWindow = Math.max(0, c.plungeWindow - dt);
      if (c.kiteBoost > 0) c.kiteBoost = Math.max(0, c.kiteBoost - dt);
      if (c.spellbladeTimer > 0) c.spellbladeTimer = Math.max(0, c.spellbladeTimer - dt);
      if (c.grievousTimer > 0) c.grievousTimer = Math.max(0, c.grievousTimer - dt);
      if (c.dodgeCd > 0) c.dodgeCd = Math.max(0, c.dodgeCd - dt);
      c.displayHp = c.displayHp !== undefined ? lerp(c.displayHp, Math.max(0, c.hp), Math.min(1, 7.5 * dt)) : c.hp;
      if (c.blueBuff > 0) { c.blueBuff -= dt; if (c.hp > 0 && c.respawn <= 0) recordHeal(c, 4 * dt * (c.grievousTimer > 0 ? 0.6 : 1)); }
      if (c.redBuff > 0) { c.redBuff -= dt; if (c.hp > 0 && c.respawn <= 0) recordHeal(c, 3 * dt * (c.grievousTimer > 0 ? 0.6 : 1)); }
      if (c.baronBuff > 0) { c.baronBuff -= dt; if (c.cds.atk > 0) c.cds.atk = Math.max(0, c.cds.atk - dt * 0.30); if (c.hp > 0 && c.respawn <= 0) recordHeal(c, 6 * dt * (c.grievousTimer > 0 ? 0.6 : 1)); }
      if (c.soloWarnCd > 0) c.soloWarnCd = Math.max(0, c.soloWarnCd - dt);

      if (c.remoteClientId) {
        const tgt = peerHeroTargets.get(c.remoteClientId);
        if (tgt) {
          const alpha = Math.min(1, dt * 14);
          c.x = lerp(c.x, tgt.x, alpha);
          c.y = lerp(c.y, tgt.y, alpha);
          c.z = lerp(c.z || 0, tgt.z || 0, alpha);
          c.groundZ = tgt.groundZ || 0;
          c.angle = tgt.angle ?? c.angle;
          c.visualAngle = lerpAngle(c.visualAngle, c.angle, 18 * dt);
          c.hp = tgt.hp ?? c.hp;
          c.maxHp = tgt.maxHp ?? c.maxHp;
          c.shield = tgt.shield ?? c.shield;
          c.lvl = tgt.lvl ?? c.lvl;
          c.kills = tgt.kills ?? c.kills;
          c.deaths = tgt.deaths ?? c.deaths;
          c.assists = tgt.assists ?? c.assists;
          c.cs = tgt.cs ?? c.cs;
          c.respawn = tgt.respawn ?? 0;
          c.tpTimer = tgt.tpTimer ?? 0;
          c.moveSpeedNow = tgt.spd || 0;
          if (tgt.animAction && tgt.animTimer > 0) { c.animAction = tgt.animAction; c.animTimer = Math.max(c.animTimer, tgt.animTimer); }
          if (tgt.smearTimer > 0) c.smearTimer = Math.max(c.smearTimer, tgt.smearTimer);
        }
        continue;
      }
      if (!c.isPlayer) { c.aiShopTimer -= dt; if (c.aiShopTimer <= 0) { c.aiShopTimer = 14 + Math.random() * 5; runBotAutoShop(c); } }

      // Smooth Canopy Tree-Hopping, Grapple Dive & Tower Super-Jump Slam Arc + Gravity!
      if (c.leapArc) {
        const la = c.leapArc;
        la.t += dt;
        const p = Math.min(1, la.t / Math.max(0.05, la.dur));
        const ease = p * p * (3 - 2 * p);
        if (la.targetRef && la.targetRef.hp > 0 && la.targetRef.respawn <= 0) {
          la.tx = la.targetRef.x;
          la.ty = la.targetRef.y;
          la.tz = la.targetRef.groundZ || 0;
        }
        c.x = lerp(la.sx, la.tx, ease);
        c.y = lerp(la.sy, la.ty, ease);
        c.z = lerp(la.sz, la.tz, ease) + Math.sin(p * Math.PI) * (la.peakBoost || 56);
        c.angle = Math.atan2(la.ty - la.sy, la.tx - la.sx);
        c.groundZ = p >= 0.85 ? la.tz : getSurfaceHeightAt(c.x, c.y, c.z);
        if (p >= 1) {
          c.x = la.tx; c.y = la.ty; c.z = la.tz; c.groundZ = la.tz; c.vz = 0;
          c.plungeWindow = 0.45; c.landSquash = 0.92; c.leapArc = null;
          if (la.kind === 'enemy_grapple') {
            const foe = la.targetRef;
            if (foe && foe.hp > 0 && foe.respawn <= 0) {
              const grappleDmg = (68 + (c.lvl || 1) * 11) * (c.dmgMult || 1);
              dealDamage(c, foe, grappleDmg, true, { dmgType: 'physical' });
              // Catch-on SLOW (NOT a stun!)
              if (foe.def) foe.slow = Math.max(foe.slow || 0, 2.2);
              addSfx(foe.x, foe.y - 44, 'CAUGHT! SLOWED', '#38bdf8', 17, 'status');
            }
            emitVFX('parkour_land', c.x, c.y, { z: c.groundZ, life: 0.36 });
            consumeParkourCooldown(c, false);
            if (c.isPlayer && (c.lvl || 1) < 13) addSfx(c.x, c.y - 62, 'PARKOUR CD 30s', '#fbbf24', 13, 'status');
          } else if (la.kind === 'super_slam') {
            c.superJumpSlam = false;
            const slamDmg = (110 + (c.lvl || 1) * 18) * (c.dmgMult || 1);
            let hitAny = false;
            zones.push({ x: c.x, y: c.y, r: 175, color: '#fde047', life: 0.46, maxLife: 0.46 });
            emitVFX('combo_finisher', c.x, c.y, { z: c.groundZ, r: 150, color: 0xfde047, life: 0.55 });
            getDamageableTargets(c.team).forEach((t) => {
              if (t.hp <= 0 || t.respawn > 0 || dist(c, t) > 175) return;
              dealDamage(c, t, slamDmg, true, { dmgType: 'physical' });
              if (t.def) { t.vz = Math.max(t.vz || 0, 460); applyCCTracked(c, t, 'stun', 0.85); addSfx(t.x, t.y - 48, 'KNOCKED UP!', '#fde047', 17, 'status'); }
              hitAny = true;
            });
            if (c.isPlayer && hitAny) { screenShake = Math.max(screenShake, 7); addSfx(c.x, c.y - 54, 'TOWER SLAM KNOCK-UP!', '#fde047', 20, 'status'); }
            consumeParkourCooldown(c, true);
          } else {
            c.lastPerchKey = la.perchKey;
            c.perchLandLock = 0;
            c.perchGrace = 0.14;
            c.cds.jump = 0; // INSTANT jump readiness on touchdown!
            c.perchedKind = la.kind;
            if (c.parkourChainBuffered) {
              const buf = c.parkourChainBuffered;
              c.parkourChainBuffered = null;
              c.perchDecisionTimer = 0;
              triggerJumpOrParkour(c, buf.x, buf.y);
            } else if (c.isPlayer && la.kind !== 'enemy_grapple' && la.kind !== 'super_slam') {
              c.perchDecisionTimer = 1.50;
              c.perchDecisionMax = 1.50;
            }
            emitVFX('parkour_land', c.x, c.y, { z: la.tz, life: 0.36 });
          }
          if (c.isPlayer && window.SFX) window.SFX.land();
          pushOutOfWalls(c, c.r);
        }
      } else {
        if ((c.perchGrace || 0) > 0) c.perchGrace = Math.max(0, c.perchGrace - dt);
        const hillZ = MOBA && MOBA.sampleHillHeightWorld ? MOBA.sampleHillHeightWorld(c.x, c.y, WALLS) : 0;
        const rawGroundZ = getSurfaceHeightAt(c.x, c.y, Math.max(c.z || 0, c.perchGrace > 0 ? (c.groundZ || 0) : 0));
        c.groundZ = c.perchGrace > 0 ? Math.max(rawGroundZ, c.groundZ || 0) : rawGroundZ;
        if ((c.z || 0) <= 0.5 && c.groundZ <= 0.5 && (c.vz || 0) <= 0 && (c.parkourUsedThisChain || (c.parkourChain || 0) > 0)) {
          const hadChain = Boolean(c.parkourUsedThisChain);
          consumeParkourCooldown(c, false);
          if (hadChain && c.isPlayer && (c.lvl || 1) < 13) addSfx(c.x, c.y - 48, 'PARKOUR CD 30s (∞ @ LV13)', '#fbbf24', 13, 'status');
        }
        if ((c.z || 0) < c.groundZ && (c.vz || 0) <= 0) {
          // Smoothly ride UP walkable hill slopes (FIXES walking inside hills without jumping!)
          c.z = c.groundZ;
          c.vz = 0;
        } else if ((c.z || 0) > c.groundZ && (c.vz || 0) <= 0 && ((c.z || 0) - c.groundZ) <= 10 && Math.abs(c.groundZ - hillZ) <= 2) {
          // Smoothly walk DOWN hill slopes without micro-hopping!
          c.z = c.groundZ;
          c.vz = 0;
        } else if ((c.z || 0) > c.groundZ || (c.vz || 0) > 0) {
          c.lastHitPeakZ = Math.max(c.lastHitPeakZ || 0, c.z || 0);
          c.vz = (c.vz || 0) - 1150 * dt;
          c.z = (c.z || 0) + c.vz * dt;
          if (c.z < hillZ) c.z = hillZ;
          if (c.z <= c.groundZ) {
            const hard = c.vz < -260;
            c.z = c.groundZ; c.vz = 0; c.jumpCount = 0; c.vaultSpin = 0; c.lastHitPeakZ = 0; c.plungeWindow = 0.35;
            if (c.groundZ <= 0 && (c.parkourUsedThisChain || (c.parkourChain || 0) > 0)) {
              const hadChain = Boolean(c.parkourUsedThisChain);
              consumeParkourCooldown(c, false);
              if (hadChain && c.isPlayer && (c.lvl || 1) < 13) addSfx(c.x, c.y - 48, 'PARKOUR CD 30s (∞ @ LV13)', '#fbbf24', 16, 'status');
            }
            if (hard) {
              c.landSquash = 0.85;
              emitVFX('parkour_land', c.x, c.y, { z: c.groundZ, life: 0.34 });
              if (c.isPlayer && window.SFX) window.SFX.land();
            }
            pushOutOfWalls(c, c.r);
          }
        }
      }

      const deepEnemy = c.team === 'blue' ? (c.x > 4100) : (c.x < 2300);
      const bothOutersUp = turrets.filter((t) => t.team !== c.team && t.tier === 'outer' && t.hp > 0).length >= 2;
      if (c.respawn <= 0 && deepEnemy && bothOutersUp) {
        c.slow = Math.max(c.slow, 0.25); c.hp = Math.max(1, c.hp - 48 * dt);
        if (c.isPlayer && Math.floor((time + dt) * 1.4) !== Math.floor(time * 1.4)) addSfx(c.x, c.y - 38, 'TRESPASSING! BREAK OUTER TURRET', '#ef4444', 13);
      }

      tickUnitBurn(c, dt);
      c.gold += dt * 0.8; c.xp += dt * 4.2;
      if (c.xp >= c.xpToNext && c.lvl < 18) {
        c.xp -= c.xpToNext; c.lvl++; c.xpToNext = Math.round(c.xpToNext * 1.22);
        c.maxHp += 82; recordHeal(c, 55); c.dmgMult += 0.04; c.skillPoints++;
        if (c.isPlayer) {
          if (window.SFX) window.SFX.levelUp();
          emitVFX('level_up', c.x, c.y, { z: c.groundZ || 0, life: 0.9 });
          addSfx(c.x, c.y - 32, c.lvl === 6 ? 'LV 6 — ULTIMATE UNLOCKED!' : `LEVEL ${c.lvl}! (+1 SKILL PT)`, '#fde047', 21, 'status');
          refreshAbilitySlotUI(c);
        }
      }

      if (c.respawn > 0) {
        c.respawn -= dt;
        if (c.respawn <= 0) {
          if (c.ascendRole === 'top' && c.ascendTimer > 0) c.maxHp = Math.max(400, c.maxHp - 600);
          c.ascendTimer = 0; c.ascendRole = null; c.trapped = 0; c.stun = 0;
          c.hp = c.maxHp; c.shield = 0; c.burnTimer = 0; c.z = 0; c.vz = 0; c.groundZ = 0;
          c.x = c.team === 'blue' ? 165 : WORLD.w - 165; c.y = MID_Y;
          c.moveTarget = null; c.attackTarget = null; c.windupTimer = 0;
        }
        continue;
      }

      if (c.tpCooldown > 0) c.tpCooldown = Math.max(0, c.tpCooldown - dt);
      if (c.tpCancelGrace > 0) c.tpCancelGrace = Math.max(0, c.tpCancelGrace - dt);
      if (c.soulStreakTimer > 0) { c.soulStreakTimer = Math.max(0, c.soulStreakTimer - dt); if (c.soulStreakTimer <= 0) c.soulStreak = 0; }
      if (c.soulHaste > 0) c.soulHaste = Math.max(0, c.soulHaste - dt);
      const fountainX = c.team === 'blue' ? 145 : WORLD.w - 145;
      if (Math.hypot(c.x - fountainX, c.y - MID_Y) < 220) c.hp = Math.min(c.maxHp, c.hp + 340 * dt);
      // v=81 Walk-On Uninterruptible 3.0s Wayshrine Teleport (damage/CC NEVER cancels!)
      const activeSh = findAlliedShrineAt(c, 22);
      if (c.tpTimer > 0) {
        if (!activeSh || activeSh.id !== c.tpShrineId) {
          if ((c.tpCancelGrace || 0) <= 0) cancelShrineTeleport(c);
        } else {
          c.tpTimer -= dt;
          if (c.tpTimer <= 0) {
            c.tpTimer = 0; c.tpShrineId = null; c.tpCooldown = 8.0;
            c.x = fountainX + (c.team === 'blue' ? 40 : -40); c.y = MID_Y; c.z = 0; c.vz = 0;
            c.hp = Math.min(c.maxHp, c.hp + 360);
            emitVFX('tp_arrive', c.x, c.y, { color: c.team === 'blue' ? 0x38bdf8 : 0xf43f5e, life: 0.72 });
            if (c.isPlayer && window.SFX && window.SFX.pickup) window.SFX.pickup();
            addSfx(c.x, c.y - 26, 'TELEPORTED TO SANCTUARY!', '#38bdf8', 18, 'status');
          }
        }
      } else if (activeSh && Math.hypot(c.x - activeSh.x, c.y - activeSh.y) <= activeSh.r - 4 && (c.tpCooldown || 0) <= 0 && (!c.moveTarget || Math.hypot(c.moveTarget.x - activeSh.x, c.moveTarget.y - activeSh.y) <= activeSh.r)) {
        startShrineTeleport(c, activeSh);
      }

      if (c.remoteClientId) {
        const tgt = peerHeroTargets.get(c.remoteClientId);
        if (tgt) {
          const alpha = Math.min(1, dt * 14);
          c.x = lerp(c.x, tgt.x, alpha);
          c.y = lerp(c.y, tgt.y, alpha);
          c.z = lerp(c.z || 0, tgt.z || 0, alpha);
          c.groundZ = tgt.groundZ || 0;
          c.angle = tgt.angle ?? c.angle;
          c.visualAngle = lerpAngle(c.visualAngle, c.angle, 18 * dt);
          c.hp = tgt.hp ?? c.hp;
          c.maxHp = tgt.maxHp ?? c.maxHp;
          c.shield = tgt.shield ?? c.shield;
          c.lvl = tgt.lvl ?? c.lvl;
          c.kills = tgt.kills ?? c.kills;
          c.deaths = tgt.deaths ?? c.deaths;
          c.assists = tgt.assists ?? c.assists;
          c.cs = tgt.cs ?? c.cs;
          c.respawn = tgt.respawn ?? 0;
          c.tpTimer = tgt.tpTimer ?? 0;
          c.moveSpeedNow = tgt.spd || 0;
          if (tgt.animAction && tgt.animTimer > 0) { c.animAction = tgt.animAction; c.animTimer = Math.max(c.animTimer, tgt.animTimer); }
          if (tgt.smearTimer > 0) c.smearTimer = Math.max(c.smearTimer, tgt.smearTimer);
        }
        continue;
      }
      if (!c.isPlayer) {
        updateBotAI(c, dt);
        const flying = c.ascendRole === 'jungle' && c.ascendTimer > 0;
        if (c.moveTarget && !c.canWalkWater && !flying && MOBA) {
          const bw = MOBA.getBridgeWaypoint(c.x, c.y, c.moveTarget.x, c.moveTarget.y);
          if (bw) c.moveTarget = bw;
        }
      }
      const oldX = c.x, oldY = c.y;
      const spd = c.def.speed * c.speedMult * (c.overdrive > 0 ? 1.32 : 1) * (c.windstrideTimer > 0 ? 1.24 : 1) * ((c.ascendTimer > 0 && c.ascendRole === 'jungle') ? 1.35 : 1) * (c.baronBuff > 0 ? 1.15 : 1) * (c.kiteBoost > 0 ? 1.14 : 1) * (c.soulHaste > 0 ? 1.10 : 1);
      const atkRange = getChampAtkRange(c);

      if (c.stun <= 0) {
        if (c.windupTimer > 0) {
          c.windupTimer -= dt;
          if (c.windupTarget && c.windupTarget.hp > 0) c.angle = Math.atan2(c.windupTarget.y - c.y, c.windupTarget.x - c.x);
          if (c.windupTimer <= 0 && c.windupTarget) { releaseAutoAttack(c, c.windupTarget); c.windupTarget = null; }
        } else {
          if (c.attackMove && !c.attackTarget) {
            const near = getDamageableTargets(c.team).filter((t) => dist(c, t) <= atkRange + 120).sort((a, b) => dist(c, a) - dist(c, b))[0];
            if (near) c.attackTarget = near;
          }
          if (c.attackTarget) {
            const t = c.attackTarget;
            if (t.hp <= 0 || t.respawn > 0) c.attackTarget = null;
            else if (dist(c, t) <= atkRange + (t.r || 16) + getTargetReachBonus(t)) {
              c.angle = Math.atan2(t.y - c.y, t.x - c.x);
              if (c.cds.atk <= 0) { c.windupTarget = t; c.windupTimer = c.def.atkRange > 135 ? 0.085 : 0.095; }
            } else if ((c.trapped || 0) <= 0) {
              const a = Math.atan2(t.y - c.y, t.x - c.x); c.angle = a;
              moveWithWallSlide(c, Math.cos(a) * spd, Math.sin(a) * spd, dt);
            }
          } else if (c.moveTarget && (c.trapped || 0) <= 0) {
            const d = dist(c, c.moveTarget);
            if (d > 8) { const a = Math.atan2(c.moveTarget.y - c.y, c.moveTarget.x - c.x); c.angle = a; moveWithWallSlide(c, Math.cos(a) * spd, Math.sin(a) * spd, dt); }
            else { c.moveTarget = null; c.attackMove = false; }
          } else if (c.isPlayer && !c.holdPosition && !(c.tpTimer > 0) && !inBrush(c) && !(MOBA && MOBA.isCanopyStealthed(c))) {
            // Smooth idle auto-acquire inside atkRange + 42u (zero annoyance; press [S] to hold position!)
            const execDmg = c.def.atkDmg * (c.dmgMult + c.autoBonusMult);
            const autoPick = getDamageableTargets(c.team)
              .filter((t) => dist(c, t) <= atkRange + 42 + (t.r || 16) + getTargetReachBonus(t))
              .sort((a, b) => {
                const la = (a.laneY !== undefined && !a.def && a.hp <= execDmg) ? -1000 : 0;
                const lb = (b.laneY !== undefined && !b.def && b.hp <= execDmg) ? -1000 : 0;
                return (la + dist(c, a)) - (lb + dist(c, b));
              })[0];
            if (autoPick) c.attackTarget = autoPick;
          }
        }
      }
      c.visualAngle = lerpAngle(c.visualAngle, c.angle, 18 * dt);
      if (c.brittle > 0) {
        c.brittle -= dt; c.brittleDist += Math.hypot(c.x - oldX, c.y - oldY);
        if (c.brittleDist > 110) { c.brittle = 0; c.stun = 0.9; dealDamage(null, c, 70, true); addSfx(c.x, c.y - 24, 'FROST SHATTER!', '#38bdf8', 18); }
      }
      c.trail.unshift({ x: c.x, y: c.y }); if (c.trail.length > 6) c.trail.pop();
      // Tidewalker Greaves: detect river walking & emit shimmering aqua wake ripples!
      c.onWater = Boolean(MOBA && c.canWalkWater && MOBA.isInDeepWater(c.x, c.y) && (c.z || 0) < 16);
      if (c.onWater && c.waterRippleCd <= 0) {
        const movingNow = Math.hypot(c.x - oldX, c.y - oldY) > 0.3;
        c.waterRippleCd = movingNow ? 0.20 : 0.48;
        emitVFX('water_ripple', c.x, c.y, { r: movingNow ? 64 : 48, life: 0.58 });
        if (c.isPlayer && movingNow && window.SFX && window.SFX.waterSplash && Math.random() < 0.35) window.SFX.waterSplash();
      }
    }

    // Advance destructible falling trees cleanly (tilt -> bounce -> stay fallen forever!)
    if (window.WORLD_TREES) {
      for (let ti = 0; ti < window.WORLD_TREES.length; ti++) {
        const tr = window.WORLD_TREES[ti];
        if (tr.shakeTimer > 0) { tr.shakeTimer = Math.max(0, tr.shakeTimer - dt); tr._dirtyInst = true; }
        if (tr.state === 'falling') {
          tr.fallProgress = Math.min(1, (tr.fallProgress || 0) + dt / 0.65);
          tr._dirtyInst = true;
          if (tr.fallProgress >= 1) {
            tr.state = 'fallen';
            emitVFX('tree_fall', tr.x + (tr.fallDirX || 1) * 32, tr.y + (tr.fallDirY || 0) * 32, { z: 0, isAutumn: tr.x > WORLD.w * 0.5, life: 0.95 });
          }
        }
      }
    }

    // Real-time dual-lane Wave State tracking (weighted score + EMA velocity + 1.75s hysteresis!)
    if (MOBA && topWaveTracker && botWaveTracker) {
      MOBA.computeLaneWaveState(topWaveTracker, TOP_Y, minions, turrets, player ? player.team : 'blue', dt, time);
      MOBA.computeLaneWaveState(botWaveTracker, BOT_Y, minions, turrets, player ? player.team : 'blue', dt, time);
    }

    // Jungle Camps, 6-State Tactical Mini-Bosses (with telegraph decals & EXPOSED +35%), Wyrm, Leviathan & Guardians!
    bossTelegraphs = [];
    for (let i = castFootprints.length - 1; i >= 0; i--) {
      const fp = castFootprints[i];
      fp.life -= dt;
      if (fp.life <= 0) castFootprints.splice(i, 1);
      else bossTelegraphs.push({ ...fp, progress: 1 - fp.life / Math.max(0.05, fp.maxLife) });
    }
    // Track active camp aggro so pulling a mini-boss rallies its pack escorts cleanly!
    const activeCampAggro = new Map();
    jungleBosses.forEach((jb) => {
      if (jb.respawn <= 0 && jb.hp < jb.maxHp && !jb.isGuardianDragon && !jb.isBoss) {
        const near = champions.find((c) => c.respawn <= 0 && Math.hypot(c.x - jb.homeX, c.y - jb.homeY) < (jb.leashR || 300) + 50);
        if (near) activeCampAggro.set(jb.campKey || jb.id, near);
      }
    });

    // Step The Finals-style destructible collapses, ballistic debris rubble & smoke dust veils!
    for (let di = 0; di < destructibles.length; di++) {
      const d = destructibles[di];
      if (d.shakeTimer > 0) d.shakeTimer = Math.max(0, d.shakeTimer - dt);
      if (d.stage === 'collapsing') {
        d.collapseProgress = Math.min(1, d.collapseProgress + dt / 0.48);
        if (d.collapseProgress >= 1) d.stage = 'rubble';
      }
    }
    for (let i = debrisChunks.length - 1; i >= 0; i--) {
      const ch = debrisChunks[i];
      ch.life -= dt;
      if (ch.life <= 0) { debrisChunks.splice(i, 1); continue; }
      if (!ch.settled) {
        ch.vz -= 920 * dt;
        ch.x += ch.vx * dt; ch.y += ch.vy * dt; ch.z += ch.vz * dt;
        ch.rotX += ch.rxSpd * dt; ch.rotY += ch.rySpd * dt;
        if (ch.z <= 5) {
          ch.z = 5;
          if (Math.abs(ch.vz) < 95) { ch.settled = true; ch.vx = 0; ch.vy = 0; ch.vz = 0; }
          else { ch.vz = -ch.vz * 0.38; ch.vx *= 0.62; ch.vy *= 0.62; ch.rxSpd *= 0.55; ch.rySpd *= 0.55; }
        }
      }
    }
    for (let i = dustVeils.length - 1; i >= 0; i--) {
      dustVeils[i].life -= dt;
      if (dustVeils[i].life <= 0) dustVeils.splice(i, 1);
    }

    function buildMiniBossTelegraph(jb, target, forceShape = null) {
      const col = (jb.phase2Done || jb.enraged) ? '#ef4444' : (jb.buffType === 'blue' ? '#38bdf8' : (jb.buffType === 'red' ? '#f97316' : (jb.groundZ >= 40 ? '#facc15' : '#a855f7')));
      const mt = jb.monsterType || 'wolf';
      // Elden Ring / Dark Souls delayed wind-up rhythm (longer suspense hold -> rapid flash snap!)
      const dur = jb.phase2Done ? 0.86 : 1.12;
      const alt = (jb.atkCount % 3 === 0);
      const shapePick = forceShape || (() => {
        if (mt === 'blue_buff') return alt ? 'cross' : 'ring';
        if (mt === 'red_buff') return alt ? 'circle' : 'line';
        if (mt === 'stag') return alt ? 'ring' : 'line';
        if (mt === 'raptor') return alt ? 'circle' : 'cone';
        if (mt === 'beetle') return alt ? 'line' : 'cross';
        if (mt === 'wolf') return alt ? 'cone' : 'line';
        if (mt === 'toad') return alt ? 'cone' : 'circle';
        if (mt === 'krug') return alt ? 'ring' : 'circle';
        return 'circle';
      })();
      if (shapePick === 'ring') {
        return { shape: 'ring', x: jb.x, y: jb.y, r: 170, outerR: 170, innerR: 58, angle: jb.angle, elapsed: 0, dur, color: col, groundZ: jb.groundZ || 0, isPoison: mt === 'toad' };
      }
      if (shapePick === 'cross') {
        return { shape: 'cross', x: jb.x, y: jb.y, r: 165, len: 165, angle: jb.enraged ? jb.angle : 0, elapsed: 0, dur, color: col, groundZ: jb.groundZ || 0 };
      }
      if (shapePick === 'cone') {
        return { shape: 'cone', x: jb.x, y: jb.y, r: 178, halfAngle: jb.enraged ? 0.72 : 0.60, angle: jb.angle, elapsed: 0, dur, color: col, groundZ: jb.groundZ || 0 };
      }
      if (shapePick === 'line') {
        const len = mt === 'red_buff' ? 225 : 195;
        const doDash = (mt === 'stag' || mt === 'wolf');
        const dashTo = doDash ? { x: jb.x + Math.cos(jb.angle) * 145, y: jb.y + Math.sin(jb.angle) * 145 } : null;
        return { shape: 'line', x: jb.x, y: jb.y, r: len, len, length: len, w: 72, halfW: 36, angle: jb.angle, dashTo, elapsed: 0, dur, color: col, groundZ: jb.groundZ || 0 };
      }
      const slamR = jb.isBoss ? 158 : (jb.enraged ? 138 : 122);
      const tx = (jb.isBoss || mt === 'raptor' || mt === 'toad') && target ? target.x : jb.x;
      const ty = (jb.isBoss || mt === 'raptor' || mt === 'toad') && target ? target.y : jb.y;
      return { shape: 'circle', x: tx, y: ty, r: slamR, outerR: slamR, angle: jb.angle, elapsed: 0, dur, color: col, groundZ: jb.groundZ || 0, isPoison: mt === 'toad' };
    }

    jungleBosses.forEach((jb) => {
      if (jb.respawn > 0) {
        jb.respawn -= dt;
        if (jb.respawn <= 0) {
          const minScale = 1 + Math.min(0.65, (time / 60) * 0.04);
          jb.maxHp = Math.round((jb.baseMaxHp || jb.maxHp) * (jb.isMiniBoss ? minScale : 1));
          jb.hp = jb.maxHp; jb.burnTimer = 0; jb.x = jb.homeX; jb.y = jb.homeY;
          jb.activeTelegraph = null; jb.followUpTg = null; jb.enraged = false; jb.enrageShieldUsed = false; jb.shield = 0; jb.exposedTimer = 0;
          if (jb.isBoss) {
            if (window.SFX) window.SFX.bossSpawn();
            triggerCutIn(`${jb.name} HAS AWAKENED!`, jb.id === 'boss_leviathan' ? "TEAM RAID IN UPPER RIVER — CLAIM LEVIATHAN'S SOVEREIGNTY!" : 'LOWER RIVER BOSS — PRESS [G] TO RALLY!', '#c084fc');
          }
        }
        return;
      }
      if (jb.respawn <= 0) jb.threatTier = getCampThreatTier(jb, player);
      tickUnitBurn(jb, dt); if (jb.hp <= 0 || jb.respawn > 0) return;
      if (jb.exposedTimer > 0) jb.exposedTimer = Math.max(0, jb.exposedTimer - dt);
      if (jb.atkCd > 0) jb.atkCd -= dt; if (jb.slamTimer > 0) jb.slamTimer -= dt;
      // Elden Ring 6s Poise Decay & Knee-Drop Stagger Lock!
      if (jb.staggerTimer > 0) {
        jb.staggerTimer = Math.max(0, jb.staggerTimer - dt);
        if (jb.staggerTimer === 0) jb.poise = jb.maxPoise;
        return;
      }
      if (jb.poiseDecayDelay > 0) jb.poiseDecayDelay = Math.max(0, jb.poiseDecayDelay - dt);
      else if (jb.poise < jb.maxPoise) jb.poise = Math.min(jb.maxPoise, jb.poise + jb.maxPoise * 0.14 * dt);
      // True Elden Ring Phase-2 Transition Shockwave at 50% HP (smashes nearby trees & barricades!)
      if ((jb.isMiniBoss || jb.buffType || (jb.isBoss && !jb.isGuardianDragon)) && !jb.phase2Done && jb.hp <= jb.maxHp * 0.50) {
        jb.phase2Done = true;
        jb.enraged = true;
        jb.poise = Math.min(jb.maxPoise, (jb.poise || 0) + jb.maxPoise * 0.35);
        jb.atkCd = Math.min(jb.atkCd, 0.45);
        jb.activeTelegraph = null;
        jb.comboQueue = [];
        addSfx(jb.x, jb.y - 48, `${jb.name} — PHASE II!`, '#f87171', 21, 'status');
        screenShake = Math.max(screenShake, 11);
        emitVFX('hit_impact', jb.x, jb.y, { z: jb.groundZ || 0, r: 185, color: 0xef4444, life: 0.65 });
        zones.push({ x: jb.x, y: jb.y, r: 185, color: '#ef4444', life: 0.55, maxLife: 0.55 });
        damageWorldStructureInRadius(jb.x, jb.y, 210, 260, jb.x, jb.y, { isBoss: true });
        champions.forEach((ch) => {
          if (ch.respawn > 0) return;
          const dd = dist(jb, ch);
          if (dd <= 125 && dd > 0.1) {
            const ka = Math.atan2(ch.y - jb.y, ch.x - jb.x);
            ch.x += Math.cos(ka) * 85; ch.y += Math.sin(ka) * 85; pushOutOfWalls(ch, ch.r);
            dealDamage(null, ch, Math.round(jb.dmg * 0.85), true, { dmgType: 'magic' });
          }
        });
        if (jb.monsterType === 'beetle' && !jb.enrageShieldUsed) {
          jb.enrageShieldUsed = true;
          jb.shield = Math.round(jb.maxHp * 0.16);
          addSfx(jb.x, jb.y - 68, 'CARAPACE SHIELD!', '#fbbf24', 15, 'status');
        }
      }

      // Keep non-guardian jungle monsters & hilltop bosses seated flush on hill terrain slopes!
      if (!jb.isGuardianDragon && MOBA && MOBA.sampleHillHeightWorld) {
        jb.groundZ = MOBA.sampleHillHeightWorld(jb.x, jb.y, WALLS);
        jb.z = jb.groundZ;
      }

      // Tight Hit & Leash Ranges (Hilltop Guardians stay tethered strictly to their hill plateau!)
      const leash = jb.leashR || (jb.isGuardianDragon ? 460 : (jb.isBoss ? 400 : (jb.groundZ >= 40 ? 235 : 300)));
      const aggroR = jb.isGuardianDragon ? 440 : (jb.isBoss ? 340 : (jb.groundZ >= 40 ? 205 : 225));
      let target = null, bestD = aggroR;
      let nearChamps = 0;
      champions.forEach((c) => {
        if (c.respawn > 0 || (jb.isGuardianDragon && c.team === jb.team)) return;
        // Elevation check: hilltop guardians ignore players far below on ground until climbed/engaged!
        if (jb.groundZ >= 40 && Math.abs((c.z || 0) - jb.groundZ) > 95) return;
        const d = dist(jb, c);
        if (d < 420) nearChamps++;
        if (d < bestD) { bestD = d; target = c; }
      });
      if (!target && jb.isMinionAdd) {
        const packTgt = activeCampAggro.get(jb.campKey);
        if (packTgt && packTgt.respawn <= 0 && Math.hypot(packTgt.x - jb.homeX, packTgt.y - jb.homeY) < leash) target = packTgt;
      }
      if (!target && jb.isGuardianDragon) {
        minions.forEach((m) => { if (m.hp > 0 && m.team !== jb.team && dist(jb, m) < bestD) { bestD = dist(jb, m); target = m; } });
      }
      const distHome = Math.hypot(jb.x - jb.homeX, jb.y - jb.homeY);

      // Resolve continuous telegraphed windups WITHOUT skipping exposedTimer decay or leash safety!
      if (jb.activeTelegraph) {
        if (distHome > leash + 130) {
          jb.activeTelegraph = null;
          jb.followUpTg = null;
        } else {
          const tg = jb.activeTelegraph;
          tg.elapsed += dt;
          const progress = clamp(tg.elapsed / Math.max(0.1, tg.dur), 0, 1);
          bossTelegraphs.push({ ...tg, progress });
          if (tg.elapsed >= tg.dur) {
            jb.activeTelegraph = null;
            jb.slamTimer = 0.42;
            damageTreesInRadius(tg.x, tg.y, tg.r || 130, 140, jb.x, jb.y);
            if (tg.shape === 'line' && tg.dashTo) {
              jb.x = clamp(tg.dashTo.x, 120, WORLD.w - 120);
              jb.y = clamp(tg.dashTo.y, 120, WORLD.h - 120);
              // Keep dash strictly inside leash & out of walls/river!
              if (Math.hypot(jb.x - jb.homeX, jb.y - jb.homeY) > leash) {
                const backA = Math.atan2(jb.y - jb.homeY, jb.x - jb.homeX);
                jb.x = jb.homeX + Math.cos(backA) * (leash - 12);
                jb.y = jb.homeY + Math.sin(backA) * (leash - 12);
              }
              pushOutOfWalls(jb, jb.r);
              if (MOBA && MOBA.pushOutOfRiver) MOBA.pushOutOfRiver(jb, jb.r);
            }
            zones.push({ x: tg.x, y: tg.y, r: tg.r || 125, color: tg.isPoison ? '#84cc16' : tg.color, life: tg.isPoison ? 2.4 : 0.45, maxLife: tg.isPoison ? 2.4 : 0.45 });
            emitVFX('hit_impact', tg.x, tg.y, { z: jb.groundZ || 0, r: (tg.r || 125) * 0.85, color: tg.color, life: 0.42 });
            const inHitArea = (c) => {
              if ((c.z || 0) >= (jb.groundZ || 0) + 28 || (c.dodgeIframe || 0) > 0) return false;
              const dx = c.x - tg.x, dy = c.y - tg.y, d = Math.hypot(dx, dy);
              if (tg.shape === 'ring' || tg.shape === 'donut') return d >= (tg.innerR || 55) && d <= (tg.outerR || 155);
              if (tg.shape === 'cone') {
                const ca = Math.atan2(dy, dx);
                return d <= (tg.r || 165) && Math.abs(Math.atan2(Math.sin(ca - tg.angle), Math.cos(ca - tg.angle))) <= (tg.halfAngle || 0.58);
              }
              if (tg.shape === 'line') {
                const ln = tg.length || tg.len || 210, ux = Math.cos(tg.angle), uy = Math.sin(tg.angle);
                const proj = clamp(dx * ux + dy * uy, 0, ln);
                return Math.hypot(dx - ux * proj, dy - uy * proj) <= (tg.halfW || 36);
              }
              if (tg.shape === 'cross') {
                const ln = tg.r || tg.len || 160;
                const ca = Math.cos(-tg.angle), sa = Math.sin(-tg.angle);
                const rx = dx * ca - dy * sa, ry = dx * sa + dy * ca;
                return (Math.abs(rx) <= 30 && Math.abs(ry) <= ln) || (Math.abs(ry) <= 30 && Math.abs(rx) <= ln);
              }
              return d <= (tg.r || 125);
            };
            let hitAnyone = false;
            const nearbyBefore = champions.filter((c) => c.respawn <= 0 && dist(jb, c) <= (tg.r || 175) + 75);
            const hitMult = jb.enraged ? 1.68 : 1.48;
            champions.forEach((c) => {
              if (c.respawn <= 0 && inHitArea(c)) {
                hitAnyone = true;
                dealDamage(null, c, Math.round(jb.dmg * hitMult), true, { dmgType: 'magic' });
                if (tg.isPoison && c.def) c.slow = Math.max(c.slow || 0, 1.4);
                if (c.def && (jb.monsterType === 'krug' || jb.monsterType === 'red_buff' || jb.isBoss)) {
                  c.vz = Math.max(c.vz || 0, 260); c.z = Math.max(c.z || 0, 4);
                }
              }
            });
            // Chain Elden Ring Multi-Hit Branching Combo Telegraphs (Phase 1: 2-hit | Phase 2: 3-hit reactive!)
            if ((jb.comboQueue && jb.comboQueue.length > 0) && target) {
              const fShape = jb.comboQueue.shift();
              jb.activeTelegraph = buildMiniBossTelegraph(jb, target, fShape);
              jb.activeTelegraph.dur = jb.phase2Done ? 0.68 : 0.78;
            } else if (!hitAnyone && nearbyBefore.length > 0 && !jb.isMinionAdd) {
              jb.exposedTimer = 3.2;
              applyBossPoiseDamage(jb, 32, nearbyBefore.find((c) => c.isPlayer) || nearbyBefore[0]);
              if (window.SFX && window.SFX.bossExposed) window.SFX.bossExposed();
              const dodger = nearbyBefore.find((c) => c.isPlayer) || nearbyBefore[0];
              if (dodger) {
                recordHeal(dodger, jb.enraged ? 65 : 45);
                orbs.push({ x: jb.x + (Math.random() - 0.5) * 40, y: jb.y + (Math.random() - 0.5) * 40, gold: jb.enraged ? 28 : 18, life: 14 });
                if (dodger.isPlayer) addSfx(jb.x, jb.y - 46, 'PERFECT DODGE! -32 POISE', '#fde047', 19, 'status');
              }
            }
          }
          return;
        }
      }
      if (target && distHome < leash) {
        jb.angle = Math.atan2(target.y - jb.y, target.x - jb.x);
        if (jb.isGuardianDragon) {
          const ang = Math.atan2(target.y - jb.y, target.x - jb.x);
          const tx = target.x - Math.cos(ang) * 145;
          const ty = target.y - Math.sin(ang) * 145;
          jb.x = lerp(jb.x, tx, Math.min(1, 2.2 * dt));
          jb.y = lerp(jb.y, ty, Math.min(1, 2.2 * dt));
          const tgtZ = 36 + Math.sin(time * 3.4) * 5;
          jb.pitchTilt = lerp(jb.pitchTilt || 0, clamp((tgtZ - (jb.z ?? 95)) * 0.012, -0.28, 0.24), Math.min(1, 4 * dt));
          jb.z = lerp(jb.z ?? 95, tgtZ, Math.min(1, 3.0 * dt));
          jb.groundZ = 0;
          jb.bankRoll = lerp(jb.bankRoll || 0, Math.sin(time * 2.6) * 0.14, Math.min(1, 4 * dt));
          jb.angle = ang;
          if (jb.atkCd <= 0) {
            jb.atkCount = (jb.atkCount || 0) + 1;
            jb.atkCd = 1.15; jb.slamTimer = 0.34;
            if (jb.atkCount % 3 === 0) {
              jb.activeTelegraph = { shape: 'line', x: jb.x, y: jb.y, r: 245, len: 245, length: 245, w: 88, halfW: 44, angle: jb.angle, elapsed: 0, dur: 0.90, color: jb.team === 'blue' ? '#38bdf8' : '#f97316', groundZ: 0 };
              zones.push({ x: jb.x, y: jb.y, r: 155, color: jb.team === 'blue' ? '#7dd3fc' : '#fb923c', life: 0.42, maxLife: 0.42 });
            } else {
              projectiles.push({
                x: jb.x, y: jb.y, z: Math.max(0, jb.z - 14), vx: Math.cos(jb.angle) * 680, vy: Math.sin(jb.angle) * 680,
                homingTarget: target, speed: 680, projStyle: 'dragon_fire', splashR: 95, splashDmg: 110, isTurret: true,
                owner: null, team: jb.team, dmg: jb.dmg, dmgType: 'magic', color: jb.team === 'blue' ? '#38bdf8' : '#f97316', r: 16, life: 0.95
              });
              emitVFX('guardian_breath', jb.x, jb.y, { tx: target.x, ty: target.y, angle: jb.angle, color: jb.team === 'blue' ? 0x38bdf8 : 0xf97316, life: 0.38 });
            }
          }
        } else if (jb.monsterType === 'void_leviathan') {
          if (target.isPlayer && nearChamps === 1 && target.soloWarnCd <= 0) {
            target.soloWarnCd = 5.0;
            addSfx(target.x, target.y - 48, 'RAID BOSS! PRESS [G] TO RALLY TEAM!', '#e879f9', 16);
          }
          if (jb.atkCd <= 0) {
            jb.atkCount = (jb.atkCount || 0) + 1;
            jb.atkCd = 1.45; jb.slamTimer = 0.42;
            const soloMult = nearChamps === 1 ? 1.30 : 1.0;
            if (jb.atkCount % 3 === 0) {
              jb.activeTelegraph = { shape: 'ring', x: jb.x, y: jb.y, r: 210, outerR: 210, innerR: 40, angle: jb.angle, elapsed: 0, dur: 0.95, color: '#c084fc', groundZ: jb.groundZ || 0 };
            } else {
              projectiles.push({
                x: jb.x, y: jb.y, vx: Math.cos(jb.angle) * 580, vy: Math.sin(jb.angle) * 580,
                homingTarget: target, speed: 580, projStyle: 'void_spit', splashR: 80, splashDmg: Math.round(jb.dmg * 0.65 * soloMult), isTurret: true,
                owner: null, team: 'neutral', dmg: Math.round(jb.dmg * soloMult), dmgType: 'magic', color: '#e879f9', r: 15, life: 1.0
              });
            }
          }
        } else if (bestD > 78) {
          const flankOff = jb.isMinionAdd ? ((jb.id.endsWith('1') ? 1 : -1) * 0.42) : 0;
          const moveSpd = jb.enraged ? 152 : 122;
          jb.x += Math.cos(jb.angle + flankOff) * moveSpd * dt;
          jb.y += Math.sin(jb.angle + flankOff) * moveSpd * dt;
        } else if (jb.atkCd <= 0) {
          jb.atkCount = (jb.atkCount || 0) + 1;
          jb.atkCd = jb.isBoss ? 1.50 : (jb.isMiniBoss ? (jb.enraged ? 1.15 : 1.45) : 1.15);
          if ((jb.isBoss || jb.isMiniBoss) && jb.atkCount % 2 === 0) {
            jb.activeTelegraph = buildMiniBossTelegraph(jb, target);
            // Branching Soulslike combo queue (Phase 1: 2-hit | Phase 2: 3-hit reactive!)
            const mt = jb.monsterType;
            const dTgt = dist(jb, target);
            if (jb.phase2Done) {
              const reactive = dTgt > 165 ? 'line' : (dTgt < 95 ? 'ring' : 'circle');
              jb.comboQueue = [mt === 'wolf' ? 'cone' : 'cross', reactive];
            } else if (jb.isMiniBoss || jb.buffType) {
              jb.comboQueue = [mt === 'red_buff' || mt === 'raptor' || mt === 'toad' ? 'circle' : 'ring'];
            }
          } else {
            jb.slamTimer = 0.28;
            dealDamage(null, target, Math.round(jb.dmg * (jb.enraged ? 1.22 : 1.0)), false);
          }
        }
      } else if (jb.isGuardianDragon) {
        const dirSign = jb.team === 'blue' ? 1 : -1;
        const cx = jb.team === 'blue' ? 430 : WORLD.w - 430;
        const cy = MID_Y;
        jb.orbitPhase = (jb.orbitPhase || 0) + dt * 0.42 * dirSign;
        const radX = 165, radY = 225;
        const nx = cx + Math.cos(jb.orbitPhase) * radX;
        const ny = cy + Math.sin(jb.orbitPhase) * radY;
        const vx = -Math.sin(jb.orbitPhase) * radX * dirSign;
        const vy = Math.cos(jb.orbitPhase) * radY * dirSign;
        const tgtZ = 95 + Math.sin(time * 2.0 + jb.orbitPhase) * 14;
        jb.pitchTilt = lerp(jb.pitchTilt || 0, Math.cos(time * 2.0 + jb.orbitPhase) * -0.10, Math.min(1, 2.5 * dt));
        jb.x = lerp(jb.x, nx, Math.min(1, 3.2 * dt));
        jb.y = lerp(jb.y, ny, Math.min(1, 3.2 * dt));
        jb.z = lerp(jb.z ?? 95, tgtZ, Math.min(1, 2.2 * dt));
        jb.angle = Math.atan2(vy, vx);
        jb.bankRoll = lerp(jb.bankRoll || 0, 0.26 * dirSign, Math.min(1, 3.0 * dt));
        jb.hp = Math.min(jb.maxHp, jb.hp + 60 * dt);
      } else {
        jb.activeTelegraph = null; jb.followUpTg = null;
        jb.x = lerp(jb.x, jb.homeX, 2.8 * dt); jb.y = lerp(jb.y, jb.homeY, 2.8 * dt);
        if (distHome < 24 && jb.hp < jb.maxHp) { jb.enraged = false; jb.phase2Done = false; jb.enrageShieldUsed = false; jb.shield = 0; jb.poise = jb.maxPoise; jb.comboQueue = []; }
        jb.hp = Math.min(jb.maxHp, jb.hp + 68 * dt);
      }
    });

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i]; o.life -= dt; let picked = false;
      for (const c of champions) {
        if (c.respawn > 0) continue; const d = dist(c, o);
        if (d < 120) { o.x = lerp(o.x, c.x, 10 * dt); o.y = lerp(o.y, c.y, 10 * dt); }
        if (d < c.r + 16) { c.gold += o.gold; c.xp += 35; if (c.isPlayer && window.SFX) window.SFX.pickup(); picked = true; break; }
      }
      if (picked || o.life <= 0) orbs.splice(i, 1);
    }

    // Skill-Based Floating Soul Orbs (arc wobble, sweet-spot timing, ZERO free auto-grant!)
    for (let i = soulOrbs.length - 1; i >= 0; i--) {
      const so = soulOrbs[i];
      so.life -= dt;
      const maxL = Math.max(0.1, so.maxLife || 2.2);
      const riseP = clamp(1 - (so.life / maxL), 0, 1);
      so.z = lerp(18, 108, riseP);
      so.x = clamp(so.x + ((so.vx || 0) + Math.sin(time * 4.5 + so.id) * 26) * dt, 180, WORLD.w - 180);
      so.y = clamp(so.y + ((so.vy || 0) + Math.cos(time * 3.8 + so.id) * 18) * dt, TOP_Y - 140, BOT_Y + 140);
      if (so.life <= 0) {
        // Missed orb dissipates into wisps — NO free gold! Must actively secure or deny!
        spawnParticles(so.x, so.y, '#94a3b8', 4, 80);
        soulOrbs.splice(i, 1);
        continue;
      }
      // Lane AI bots attempt to secure/deny inside the golden sweet spot window!
      if (riseP > 0.34 && riseP < 0.72 && Math.random() < dt * 0.55) {
        const bot = champions.find((c) => !c.isPlayer && c.respawn <= 0 && dist(c, so) <= Math.max(240, getChampAtkRange(c) + 140));
        if (bot) { claimSoulOrb(so, bot); }
      }
    }

    // Advanced Minion AI: Empowerment, Flocking, Priority Targeting, Wave Freeze & Objective Routing!
    for (let i = minions.length - 1; i >= 0; i--) {
      const m = minions[i]; tickUnitBurn(m, dt);
      if (m.hp <= 0) { minions.splice(i, 1); continue; }
      const emp = champions.some((c) => c.team === m.team && c.respawn <= 0 && c.baronBuff > 0 && dist(c, m) < 480);
      if (emp && !m.baronBuff) { m.baronBuff = true; m.maxHp = Math.round(m.maxHp * 1.55); m.hp = Math.round(m.hp * 1.55); m.dmg = Math.round(m.dmg * 1.5); }
      else if (!emp && m.baronBuff) { m.baronBuff = false; }

      m.atkCd = Math.max(0, m.atkCd - dt);
      if (m.type === 'medic') {
        m.healCd = (m.healCd !== undefined ? m.healCd : 3.5) - dt;
        if (m.healCd <= 0) {
          m.healCd = 4.0;
          let healed = false;
          for (const al of minions) {
            if (al.team === m.team && al.hp > 0 && al.hp < al.maxHp && dist(m, al) <= 260) {
              al.hp = Math.min(al.maxHp, al.hp + 52); healed = true;
            }
          }
          for (const al of champions) {
            if (al.team === m.team && al.respawn <= 0 && al.hp < al.maxHp && dist(m, al) <= 280) {
              const hAmt = Math.round((65 + al.maxHp * 0.04) * (al.grievousTimer > 0 ? 0.6 : 1));
              recordHeal(al, hAmt);
              if (al.isPlayer) addSfx(al.x, al.y - 34, `+${hAmt} HP MEDIC`, '#34d399', 15);
              healed = true;
            }
          }
          if (healed) emitVFX('medic_heal_pulse', m.x, m.y, { z: 10, r: 155, color: 0x34d399, life: 0.72 });
        }
      }
      if (m.aggroTimer > 0) { m.aggroTimer -= dt; if (m.aggroTimer <= 0 || (m.aggroTarget && (m.aggroTarget.hp <= 0 || m.aggroTarget.respawn > 0))) m.aggroTarget = null; }

      // League Priority Targeting: champ aggro -> cannon turret focus -> frontline minion -> champ -> dragon/structure
      const enemyGuard = jungleBosses.find((jb) => jb.isGuardianDragon && jb.team !== m.team && jb.respawn <= 0);
      let near = (m.aggroTarget && dist(m, m.aggroTarget) < 270) ? m.aggroTarget : null;
      let best = near ? dist(m, near) : 230;
      if (!near) {
        const candidates = [...getEnemyUnits(m.team)];
        if (enemyGuard) candidates.push(enemyGuard);
        let bestScore = -1e9;
        for (const f of candidates) {
          if (f.hp <= 0 || f.respawn > 0) continue;
          const d = dist(m, f);
          if (d > (m.type === 'cannon' ? 275 : 230)) continue;
          let prio = 0;
          if (m.type === 'cannon' && (f.range || f.isGuardianDragon || cores.includes(f))) prio = 220;
          else if (f.laneY !== undefined && !f.def) prio = 160;
          else if (f.range || cores.includes(f)) prio = 120;
          else if (f.isGuardianDragon) prio = 110;
          else if (f.def) prio = 60;
          const score = prio - d;
          if (score > bestScore) { bestScore = score; near = f; best = d; }
        }
      }

      // Soft flocking separation so waves form clean ranks instead of stacking
      let sepX = 0, sepY = 0;
      for (let j = 0; j < minions.length; j++) {
        if (i === j) continue;
        const o = minions[j];
        if (o.team !== m.team || Math.abs(o.laneY - m.laneY) > 120) continue;
        const dx = m.x - o.x, dy = m.y - o.y, dd = Math.hypot(dx, dy);
        if (dd > 0.1 && dd < 34) { const push = (34 - dd) / 34; sepX += (dx / dd) * push * 68; sepY += (dy / dd) * push * 68; }
      }

      const range = m.atkRange || 44;
      if (near && best <= range + (near.r || 12)) {
        m.angle = Math.atan2(near.y - m.y, near.x - m.x);
        if (m.atkCd <= 0) {
          m.atkCd = m.type === 'cannon' ? 1.25 : 1.05;
          if (m.type === 'melee') dealDamage(m, near, m.dmg, false);
          else projectiles.push({ x: m.x, y: m.y, vx: Math.cos(m.angle) * 620, vy: Math.sin(m.angle) * 620, homingTarget: near, speed: 620, projStyle: m.type === 'cannon' ? 'cannon_ball' : 'caster_bolt', owner: m, team: m.team, dmg: m.dmg, color: m.team === 'blue' ? '#60a5fa' : '#f87171', r: 5, life: 0.7 });
        }
        m.x += sepX * dt * 0.3; m.y += sepY * dt * 0.3;
      } else if (near) {
        const a = Math.atan2(near.y - m.y, near.x - m.x); m.angle = a;
        m.x += (Math.cos(a) * 112 + sepX) * dt; m.y += (Math.sin(a) * 112 + sepY) * dt;
      } else {
        // Wave Freeze Check: if enemy holds >=3 extra minions just outside our Outer Turret, hold the freeze!
        const outerX = m.team === 'blue' ? 2420 : WORLD.w - 2420;
        const nearHomeOuter = Math.abs(m.x - outerX) < 380;
        let freezeHold = false;
        if (nearHomeOuter) {
          let allyCnt = 0, enemyCnt = 0;
          for (const o of minions) {
            if (o.hp <= 0 || Math.abs(o.laneY - m.laneY) > 150 || Math.abs(o.x - m.x) > 420) continue;
            if (o.team === m.team) allyCnt++; else enemyCnt++;
          }
          if (enemyCnt >= allyCnt + 3) freezeHold = true;
        }
        // Objective Routing: next living turret in lane -> enemy Guardian Dragon -> enemy Core!
        const laneTurret = turrets
          .filter((t) => t.team !== m.team && t.hp > 0 && Math.abs(t.lane - m.laneY) < 120)
          .sort((a, b) => m.team === 'blue' ? a.x - b.x : b.x - a.x)[0];
        const enemyCore = cores.find((co) => co.team !== m.team);
        const nav = laneTurret
          ? { x: laneTurret.x, y: m.laneY }
          : (enemyGuard ? { x: enemyGuard.x, y: enemyGuard.y } : { x: enemyCore.x, y: enemyCore.y });
        if (!freezeHold) {
          const a = Math.atan2(nav.y - m.y, nav.x - m.x); m.angle = a;
          m.x += (Math.cos(a) * 112 + sepX) * dt; m.y += (Math.sin(a) * 112 + sepY) * dt;
        } else {
          m.x += sepX * dt * 0.4; m.y = lerp(m.y, m.laneY, 2.0 * dt);
        }
      }
      // Hard map clamp so minions NEVER march off the ends of the world!
      m.x = clamp(m.x, 200, WORLD.w - 200);
      m.y = clamp(m.y, TOP_Y - 120, BOT_Y + 120);
    }

    for (const t of turrets) {
      if (t.hp <= 0) continue; t.atkCd = Math.max(0, t.atkCd - dt);
      if (t.target && (t.target.hp <= 0 || t.target.respawn > 0 || dist(t, t.target) > t.range)) { t.target = null; t.heatStacks = 0; t.diveAggro = false; }
      if (!t.target) {
        t.target = minions.find((m) => m.team !== t.team && m.hp > 0 && dist(t, m) <= t.range) || champions.find((c) => c.team !== t.team && c.respawn <= 0 && dist(t, c) <= t.range) || null;
        t.heatStacks = 0; t.diveAggro = false;
      }
      if (t.target && t.atkCd <= 0) {
        const isChamp = Boolean(t.target.def);
        t.atkCd = isChamp ? 0.90 : 1.05;
        const a = Math.atan2(t.target.y - t.y, t.target.x - t.x);
        if (isChamp) t.heatStacks = Math.min(5, (t.heatStacks || 0) + 1);
        // v=78 Lethal Golem Guardian Towers (+40% base dmg, steeper +50% ramp, 1.45x dive punishment!)
        const baseTDmg = 260 + Math.floor(time / 60) * 18;
        const diveMult = t.diveAggro ? 1.45 : 1.0;
        const tDmg = isChamp ? Math.round(baseTDmg * (1 + (t.heatStacks - 1) * 0.50) * diveMult) : 135;
        projectiles.push({ x: t.x, y: t.y, vx: Math.cos(a) * 720, vy: Math.sin(a) * 720, homingTarget: t.target, speed: 720, projStyle: 'turret_shot', owner: t, team: t.team, dmg: tDmg, dmgType: 'physical', isTurret: true, color: t.team === 'blue' ? '#38bdf8' : '#ef4444', r: 10, life: 0.75, maxLife: 0.75 });
      }
    }

    for (let i = effigies.length - 1; i >= 0; i--) {
      const ef = effigies[i]; ef.life -= dt; ef.fireCd -= dt;
      if (ef.isDecoy) {
        if (ef.life <= 0) {
          emitVFX('smoke_w', ef.x, ef.y, { r: 165, life: 0.65 });
          getDamageableTargets(ef.team).forEach((t) => {
            if (t.hp > 0 && t.respawn <= 0 && dist(ef, t) <= 165) {
              dealDamage(ef.owner, t, ef.dmg || 72, true, { dmgType: 'magic' });
              if (t.def) MOBA ? MOBA.applyCC(t, 'trapped', 0.8) : (t.trapped = Math.max(t.trapped || 0, 0.8));
            }
          });
          effigies.splice(i, 1);
        }
        continue;
      }
      if (ef.isClaudeDrone) {
        if (ef.fireCd <= 0) {
          ef.fireCd = (ef.owner && ef.owner.overdrive > 0 && dist(ef, ef.owner) < 420) ? 0.28 : 0.48;
          const allFoes = getEnemyUnits(ef.team);
          const nearChamp = allFoes.find((u) => u.def && u.hp > 0 && !(u.respawn > 0) && dist(ef, u) < 360);
          const near = nearChamp || allFoes.find((u) => u.hp > 0 && !(u.respawn > 0) && dist(ef, u) < 340);
          if (near) {
            const a = Math.atan2(near.y - ef.y, near.x - ef.x);
            projectiles.push({ x: ef.x, y: ef.y, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, speed: 760, projStyle: 'code_wave', owner: ef.owner, team: ef.team, dmg: ef.dmg || 38, dmgType: 'magic', color: ef.color || '#38d9f5', r: 9, homingTarget: near, life: 0.65 });
          }
        }
        if (ef.life <= 0) effigies.splice(i, 1);
        continue;
      }
      if (ef.fireCd <= 0) {
        ef.fireCd = 1.0;
        const near = getEnemyUnits(ef.team).find((u) => dist(ef, u) < 260);
        if (near) { const a = Math.atan2(near.y - ef.y, near.x - ef.x); projectiles.push({ x: ef.x, y: ef.y, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, projStyle: 'royal_bolt', owner: ef.owner, team: ef.team, dmg: 44, color: ef.color, r: 7, life: 0.65 }); }
        champions.forEach((al) => { if (al.team === ef.team && al.respawn <= 0 && dist(ef, al) < 210) recordHeal(al, 16); });
      }
      if (ef.life <= 0) effigies.splice(i, 1);
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      if (p.boomerang) {
        if (!p.returning && p.life <= (p.maxLife || 1.2) * 0.50) {
          p.returning = true;
          p.hitSet = new Set();
          p.dmg *= 1.30;
        }
        if (p.returning && p.owner && p.owner.respawn <= 0) {
          const rx = p.owner.x - p.x, ry = p.owner.y - p.y;
          if (Math.hypot(rx, ry) < 36) { projectiles.splice(i, 1); continue; }
          const ra = Math.atan2(ry, rx);
          const rSpd = p.speed || 840;
          p.vx = Math.cos(ra) * rSpd; p.vy = Math.sin(ra) * rSpd;
        }
      }
      if (p.homingTarget && p.homingTarget.hp > 0 && !(p.homingTarget.respawn > 0)) {
        const ha = Math.atan2(p.homingTarget.y - p.y, p.homingTarget.x - p.x);
        p.vx = Math.cos(ha) * (p.speed || 900); p.vy = Math.sin(ha) * (p.speed || 900);
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      let hit = false;
      const effR = MOBA ? MOBA.getLollipopRadius(p) : (p.r || 12);
      const targets = p.homingTarget ? [p.homingTarget] : getDamageableTargets(p.team);
      for (const t of targets) {
        if (t.hp <= 0 || t.respawn > 0) continue;
        // Perfect Dodge! Flash/airborne leap cleanly evades ground skillshots -> +25% Counter Strike!
        if (!p.homingTarget && t.def && ((t.z || 0) >= 26 || (t.dodgeIframe || 0) > 0)) {
          if (Math.hypot(t.x - p.x, t.y - p.y) <= (t.r || 16) + effR + 12 && (t.dodgeCd || 0) <= 0) {
            t.dodgeCd = 0.65; t.counterWindow = 2.4; t.kiteBoost = Math.max(t.kiteBoost || 0, 1.4); t.cds.d = Math.max(0, (t.cds.d || 0) - 1.2);
            t.perfectDodges = (t.perfectDodges || 0) + 1;
            emitVFX('perfect_dodge', t.x, t.y, { z: t.z || 0, color: '#38bdf8', life: 0.45 });
            if (t.isPlayer) addSfx(t.x, t.y - 42, 'PERFECT DODGE! +25% COUNTER', '#38bdf8', 17, 'status');
          }
          continue;
        }
        if (Math.hypot(t.x - p.x, t.y - p.y) <= (t.r || 16) + effR + 8) {
          // CRITICAL ONE-SHOT FIX: every piercing projectile hits each target AT MOST ONCE!
          if (MOBA && !MOBA.canProjectileHit(p, t)) continue;
          const vMult = MOBA ? MOBA.getVolleyMultiplier(p, t) : 1.0;
          const markBonus = (p.bonusVsMarked && (t.ledgerMark > 0 || (t.trapped || 0) > 0)) ? p.bonusVsMarked : 1.0;
          if (markBonus > 1 && p.consumeMark) t.ledgerMark = 0;
          if (p.abSlot && p.owner && p.owner.def) {
            applyAbilityHit(p.owner, t, p.abSlot, p.dmg * vMult * markBonus, p.dmgType || 'magic', { isTurret: Boolean(p.isTurret), isCrit: Boolean(p.isCrit) });
          } else {
            dealDamage(p.owner, t, p.dmg * vMult * markBonus, Boolean(p.pierce || p.volleyHits), {
              dmgType: p.dmgType || (p.pierce ? 'magic' : 'physical'),
              isTurret: Boolean(p.isTurret),
              isCrit: Boolean(p.isCrit)
            });
          }
          if (markBonus > 1 && p.stunOnMark && t.def) MOBA ? MOBA.applyCC(t, 'stun', p.stunOnMark) : (t.stun = Math.max(t.stun || 0, p.stunOnMark));
          if (p.pullFrac && t.def && p.owner) {
            t.x = lerp(t.x, p.owner.x, p.pullFrac); t.y = lerp(t.y, p.owner.y, p.pullFrac); pushOutOfWalls(t, t.r);
          }
          if (p.refundOnChamp && t.def && p.owner && p.abSlot) {
            p.owner.cds[p.abSlot] = Math.max(0, (p.owner.cds[p.abSlot] || 0) - p.refundOnChamp);
          }
          if (p.goldOnHit && t.def && p.owner) {
            p.owner.gold += p.goldOnHit;
            if (p.owner.isPlayer) addSfx(t.x, t.y - 42, `+${p.goldOnHit}g`, '#fbbf24', 15);
          }
          if (p.applyBrittle && t.def) { t.brittle = 3.0; t.brittleDist = 0; }
          if (p.applyBurnDps && (t.def || t.homeX !== undefined)) { t.burnTimer = 2.5; t.burnDps = p.applyBurnDps; t.burnOwner = p.owner; if (!(t.burnTick > 0)) t.burnTick = 0.5; }
          if (p.splashR > 0) {
            zones.push({ x: t.x, y: t.y, r: p.splashR, color: p.color || '#f97316', life: 0.28, maxLife: 0.28 });
            getDamageableTargets(p.team).forEach((st) => {
              if (st === t || st.hp <= 0 || st.respawn > 0 || dist(t, st) > p.splashR) return;
              dealDamage(p.owner, st, (p.splashDmg || p.dmg * 0.55) * markBonus, true, { dmgType: p.dmgType || 'magic', isTurret: Boolean(p.isTurret) });
            });
          }
          if (p.markLedger) t.ledgerMark = 6;
          if (p.stunOnHit && t.def) MOBA ? MOBA.applyCC(t, 'stun', p.stunOnHit) : (t.stun = Math.max(t.stun || 0, p.stunOnHit));
          if (p.trapOnHit && t.def && (t.trapProcCd || 0) <= 0) {
            t.trapProcCd = p.volleyHits ? 4.5 : 0.0;
            MOBA ? MOBA.applyCC(t, 'trapped', p.trapOnHit) : (t.trapped = Math.max(t.trapped || 0, p.trapOnHit));
          }
          if (p.ricochetCount > 0 && p.owner && (!p.stopOnChamp || t.def)) {
            const nearFoes = getDamageableTargets(p.team)
              .filter((rf) => rf !== t && rf.hp > 0 && rf.respawn <= 0 && dist(t, rf) <= 270)
              .sort((a, b) => dist(t, a) - dist(t, b))
              .slice(0, p.ricochetCount);
            nearFoes.forEach((rf) => {
              const ra = Math.atan2(rf.y - t.y, rf.x - t.x);
              projectiles.push({ x: t.x, y: t.y, vx: Math.cos(ra) * 980, vy: Math.sin(ra) * 980, speed: 980, projStyle: 'royal_bolt', owner: p.owner, team: p.team, dmg: p.dmg * 0.55, dmgType: p.dmgType || 'physical', homingTarget: rf, color: p.color || '#10b981', r: 10, life: 0.55 });
            });
            p.ricochetCount = 0;
          }
          if (p.stopOnChamp && t.def) { hit = true; break; }
          if (!p.pierce) { hit = true; break; }
        }
      }
      if (hit || p.life <= 0) projectiles.splice(i, 1);
    }

    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i]; z.life -= dt;
      if (z.followOwner && z.owner && z.owner.respawn <= 0) { z.x = z.owner.x; z.y = z.owner.y; }
      if (z.delayedBoom && !z.boomDone && z.life <= (z.boomAt || 0.05)) {
        z.boomDone = true;
        if (typeof z.onBoom === 'function') z.onBoom();
      }
      if (z.pushBarrier && z.owner) {
        if (z.barrierLine) {
          const bl = z.barrierLine;
          const abx = bl.bx - bl.ax, aby = bl.by - bl.ay;
          const l2 = Math.max(1, abx * abx + aby * aby);
          champions.forEach((c) => {
            if (c.team === z.owner.team || c.respawn > 0) return;
            const u = clamp(((c.x - bl.ax) * abx + (c.y - bl.ay) * aby) / l2, 0, 1);
            const cx = bl.ax + abx * u, cy = bl.ay + aby * u;
            const dd = Math.hypot(c.x - cx, c.y - cy);
            const minD = (bl.halfThick || 32) + (c.r || 18);
            if (dd < minD) {
              c.x = cx + bl.nx * minD; c.y = cy + bl.ny * minD;
              pushOutOfWalls(c, c.r);
              if ((c.trapProcCd || 0) <= 0) {
                c.trapProcCd = 1.4;
                dealDamage(z.owner, c, 45 * (z.scale || 1), true, { dmgType: 'magic' });
                c.slow = Math.max(c.slow || 0, 0.35);
                addSfx(c.x, c.y - 36, 'MIND THE GAP!', '#fde047', 14);
              }
            }
          });
        } else {
          const rad = z.r * 0.58;
          champions.forEach((c) => {
            if (c.team === z.owner.team || c.respawn > 0) return;
            const d = dist(c, z);
            if (d < rad + (c.r || 18)) {
              const pa = d > 0.01 ? Math.atan2(c.y - z.y, c.x - z.x) : 0;
              c.x = z.x + Math.cos(pa) * (rad + (c.r || 18));
              c.y = z.y + Math.sin(pa) * (rad + (c.r || 18));
              pushOutOfWalls(c, c.r);
            }
          });
        }
      }
      if (z.pullBorder && z.owner) champions.forEach((c) => { if (c.team !== z.owner.team && c.respawn <= 0) { const d = dist(c, z); if (d > z.r - 18 && d < z.r + 32) { c.x = lerp(c.x, z.x, 0.25); c.y = lerp(c.y, z.y, 0.25); } } });
      if ((z.trapZone || z.slowZone) && z.owner) champions.forEach((c) => { if (c.team !== z.owner.team && dist(c, z) < z.r && (c.trapProcCd || 0) <= 0) { c.trapProcCd = 2.8; MOBA ? MOBA.applyCC(c, 'trapped', 0.65) : (c.trapped = Math.max(c.trapped || 0, 0.65)); } });
      if (z.dotDps && z.owner) {
        z.dotTick = (z.dotTick || 0.5) - dt;
        if (z.dotTick <= 0) {
          z.dotTick += 0.5;
          let hitCount = 0;
          getDamageableTargets(z.owner.team).forEach((t) => {
            if (t.hp > 0 && t.respawn <= 0 && dist(z, t) < z.r) {
              dealDamage(z.owner, t, z.dotDps * 0.5, true, { dmgType: 'magic' });
              hitCount++;
            }
          });
          if (z.drainOwner && hitCount > 0 && z.owner.respawn <= 0) {
            recordHeal(z.owner, Math.round(hitCount * 24 * (1 + (z.owner.healPower || 0)) * (z.owner.grievousTimer > 0 ? 0.6 : 1)));
          }
        }
      }
      if (z.life <= 0) zones.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt; if (p.life <= 0) particles.splice(i, 1); }
    for (let i = sfxPopups.length - 1; i >= 0; i--) {
      const sp = sfxPopups[i];
      sp.x += (sp.vx || 0) * dt;
      sp.y += (sp.vy || -46) * dt;
      if (sp.vy) sp.vy *= 0.96;
      if (sp.vx) sp.vx *= 0.92;
      sp.life -= dt;
      if (sp.life <= 0) sfxPopups.splice(i, 1);
    }
    for (let i = clickRipples.length - 1; i >= 0; i--) { clickRipples[i].life -= dt; if (clickRipples[i].life <= 0) clickRipples.splice(i, 1); }

    hudTickAccum += dt;
    if (hudTickAccum >= 0.08) { hudTickAccum = 0; updateHUD(); if (scoreboardOpen) renderScoreboard(); }
  }

  function formatTime(s) { return `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, '0')}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`; }

  function updateHUD() {
    setHudText('score-blue', blueKills);
    setHudText('score-red', redKills);
    setHudText('match-timer', formatTime(time));
    setHudText('kda-display', `${player.kills}/${player.deaths}/${player.assists}`);
    setHudText('gold-display', `${Math.floor(player.gold)}g`);
    const csMin = time > 10 ? (player.cs / (time / 60)).toFixed(1) : '0.0';
    setHudText('cs-display', `${player.cs} (${csMin}/m)`);

    // Real-time dual-lane stabilized Wave State Badge (from mobaEngine.js 9-state hysteresis tracker!)
    const wsPill = document.getElementById('wave-state-pill');
    const wsLabel = document.getElementById('wave-state-label');
    const wsCount = document.getElementById('wave-state-count');
    const activeLaneY = Math.abs(player.y - TOP_Y) <= Math.abs(player.y - BOT_Y) ? TOP_Y : BOT_Y;
    const trk = activeLaneY === TOP_Y ? topWaveTracker : botWaveTracker;
    if (wsPill && wsLabel && wsCount && trk) {
      if (trk.allyCount + trk.enemyCount >= 2) {
        const prettyMap = {
          NEUTRAL: ['EVEN', 'ws-even'],
          SLOW_PUSH_ALLY: ['SLOW PUSH', 'ws-slow-push'],
          FAST_PUSH_ALLY: ['FAST PUSH', 'ws-fast-push'],
          CRASHING_ENEMY: ['CRASHING', 'ws-crashing'],
          FROZEN_ALLY: ['FREEZE', 'ws-freeze'],
          SLOW_PUSH_ENEMY: ['HOLDING', 'ws-holding'],
          FAST_PUSH_ENEMY: ['INCOMING', 'ws-holding'],
          CRASHING_ALLY: ['DEFEND', 'ws-crashing'],
          FROZEN_ENEMY: ['OVEREXTEND', 'ws-freeze']
        };
        const [stateTxt, cls] = prettyMap[trk.stableState] || ['EVEN', 'ws-even'];
        wsPill.className = `wave-state-pill ${cls}`;
        wsLabel.textContent = stateTxt;
        wsCount.textContent = `${trk.allyCount}v${trk.enemyCount}`;
      } else {
        wsPill.classList.add('hidden');
      }
    }

    // Live Bush & Canopy Stealth Status Pill + Slow-Mo Perch Decision Card!
    const stPill = document.getElementById('stealth-pill');
    const onPerch = player && player.respawn <= 0 && !player.leapArc && (player.groundZ || 0) >= 20;
    const pkHud = document.getElementById('parkour-decision-hud');
    if (pkHud) {
      pkHud.classList.toggle('hidden', !onPerch);
      if (onPerch) {
        const jLbl = document.getElementById('pkd-jump-label');
        if (jLbl) jLbl.textContent = (player.groundZ || 0) >= 90 ? 'SUPER SLAM' : 'JUMP NEXT';
        const dMax = player.perchDecisionMax || 1.65;
        const dFrac = clamp((player.perchDecisionTimer || 0) / dMax, 0, 1);
        const barFill = document.getElementById('pkd-bar-fill');
        if (barFill) barFill.style.transform = `scaleX(${dFrac.toFixed(3)})`;
        pkHud.classList.toggle('compact', (player.perchDecisionTimer || 0) <= 0);
      }
    }
    if (stPill) {
      const playerInBush = inBrush(player) && player.respawn <= 0;
      const canopyStealthed = Boolean(MOBA && MOBA.isCanopyStealthed(player));
      if (playerInBush || onPerch) {
        const wardSpotted = wards.some((wd) => wd.team !== player.team && dist(wd, player) <= wd.r);
        const closeFoe = champions.some((e) => e.team !== player.team && e.respawn <= 0 && (dist(e, player) <= 165 || (onPerch && (e.groundZ || 0) >= 20 && dist(e, player) <= 460)));
        const spotted = wardSpotted || closeFoe || (onPerch && !canopyStealthed);
        stPill.classList.remove('hidden');
        stPill.classList.toggle('revealed', spotted);
        stPill.textContent = spotted ? 'SPOTTED' : (onPerch ? 'HIDDEN IN CANOPY' : 'HIDDEN');
      } else {
        stPill.classList.add('hidden');
      }
    }
    document.getElementById('lvl-display').textContent = `LV ${player.lvl}`;
    document.getElementById('hud-lvl-badge').textContent = player.lvl;
    const xpPct = clamp(player.xp / Math.max(1, player.xpToNext), 0, 1);
    const xpFillEl = document.getElementById('hud-xp-fill'); if (xpFillEl) xpFillEl.style.width = `${xpPct * 100}%`;
    const xpRingEl = document.getElementById('hud-xp-ring'); if (xpRingEl) xpRingEl.style.strokeDashoffset = String((232.5 * (1 - xpPct)).toFixed(1));
    document.getElementById('fps-display').textContent = `${Math.round(fpsSmooth)} FPS`;

    const aliveCount = champions.filter((c) => c.respawn <= 0).length;
    document.getElementById('royale-tracker').textContent = `K:${player.kills} • ${aliveCount}/${champions.length}`;

    const wbB = document.getElementById('wb-blue-seals'); if (wbB) wbB.textContent = `${blueSeals}/2`;
    const wbR = document.getElementById('wb-red-seals'); if (wbR) wbR.textContent = `${redSeals}/2`;
    const wyrm = jungleBosses.find((jb) => jb.id === 'boss_wyrm');
    const lev = jungleBosses.find((jb) => jb.id === 'boss_leviathan');
    const btEl = document.getElementById('boss-timer-text');
    if (btEl) {
      const wTxt = (wyrm && wyrm.respawn <= 0) ? 'WYRM UP' : `WYRM ${formatTime(wyrm ? wyrm.respawn : 0)}`;
      const lTxt = (lev && lev.respawn <= 0) ? 'LEV UP' : `LEV ${formatTime(lev ? lev.respawn : 0)}`;
      btEl.textContent = `${wTxt} • ${lTxt}`;
    }

    // Horizontal Modern League × BotW Health Bar + Drain Trail!
    const shInt = Math.ceil(player.shield || 0);
    const hpInt = Math.max(0, Math.ceil(player.hp));
    const hpCurEl = document.getElementById('hud-hp-cur'); if (hpCurEl) hpCurEl.textContent = String(hpInt);
    const hpTxtEl = document.getElementById('hud-hp-text'); if (hpTxtEl) hpTxtEl.textContent = shInt > 0 ? `+${shInt} / ${player.maxHp}` : `/ ${player.maxHp}`;
    const hpRatio = clamp(player.hp / Math.max(1, player.maxHp), 0, 1);
    const isCritHp = player.respawn <= 0 && hpRatio <= 0.28;
    const lowVig = document.getElementById('low-hp-vignette'); if (lowVig) lowVig.classList.toggle('hidden', !isCritHp);
    const hpModernWrap = document.getElementById('hud-hp-bar-modern'); if (hpModernWrap) hpModernWrap.classList.toggle('low-hp', isCritHp);
    const hpFillEl = document.getElementById('hud-hp-fill');
    if (hpFillEl) hpFillEl.style.width = `${hpRatio * 100}%`;
    const drEl = document.getElementById('hud-hp-drain');
    if (drEl) drEl.style.width = `${clamp(((player.displayHp ?? player.hp) / Math.max(1, player.maxHp)) * 100, 0, 100)}%`;
    const shRing = document.getElementById('hud-shield-ring'); if (shRing) shRing.classList.toggle('active', shInt > 0);
    const shFillLegacy = document.getElementById('hud-shield-fill'); if (shFillLegacy) shFillLegacy.style.width = `${clamp((shInt / Math.max(1, player.maxHp)) * 100, 0, 100)}%`;

    const bb = document.getElementById('buff-blue'); if (bb) { bb.classList.toggle('hidden', !(player.blueBuff > 0)); bb.textContent = `AZURE ${Math.ceil(player.blueBuff)}s (-20% CD)`; }
    const br = document.getElementById('buff-red'); if (br) { br.classList.toggle('hidden', !(player.redBuff > 0)); br.textContent = `EMBER ${Math.ceil(player.redBuff)}s`; }
    const bbar = document.getElementById('buff-baron'); if (bbar) { bbar.classList.toggle('hidden', !(player.baronBuff > 0)); bbar.textContent = `SOVEREIGNTY ${Math.ceil(player.baronBuff)}s`; }
    const basc = document.getElementById('buff-ascend');
    if (basc) {
      const aRole = player.ascendTimer > 0 ? player.ascendRole : null;
      basc.classList.toggle('hidden', !aRole);
      if (aRole) basc.textContent = `${aRole === 'jungle' ? 'DRAGON RIDER' : (aRole === 'bot' ? 'STARFALL' : 'COLOSSUS')} ${Math.ceil(player.ascendTimer)}s`;
    }
    const bbt = document.getElementById('buff-boots');
    if (bbt) {
      const bootLabel = player.equippedBootsId === 'tidewalker_boots' ? (player.onWater ? 'ON WATER +10%' : 'WATER WALK')
        : (player.equippedBootsId === 'skyhopper_boots' ? '2× JUMP'
        : (player.equippedBootsId === 'ironwill_treads' ? '35% TEN'
        : (player.equippedBootsId === 'vanguard_sabatons' ? 'HASTE +AS' : '')));
      bbt.classList.toggle('hidden', !bootLabel); bbt.textContent = bootLabel;
    }
    const hgEl = document.getElementById('buff-highground'); if (hgEl) hgEl.classList.toggle('hidden', !((player.groundZ || 0) >= 16));
    const maxPk = MOBA ? MOBA.getMaxParkourChain(player.lvl || 1, player.equippedBootsId === 'skyhopper_boots') : 3;
    const capTxt = Number.isFinite(maxPk) ? String(maxPk) : '∞';
    const pkEl = document.getElementById('buff-parkour');
    if (pkEl) {
      const activePk = Boolean(player.parkourUsedThisChain) && ((player.parkourChain || 0) > 0 || (player.groundZ || 0) >= 18);
      const pkCd = player.cds.parkour || 0;
      const showPk = activePk || pkCd > 0 || !Number.isFinite(maxPk);
      pkEl.classList.toggle('hidden', !showPk);
      if (pkCd > 0) pkEl.textContent = `PARKOUR ${Math.ceil(pkCd)}s`;
      else if (activePk) pkEl.textContent = Number.isFinite(maxPk) ? `TREE HOP ${player.parkourChain || 0}/${capTxt} • DIVE [SPC]` : 'CANOPY ∞ • DIVE [SPC]';
      else pkEl.textContent = 'PARKOUR ∞';
      pkEl.classList.toggle('on-cd', pkCd > 0);
    }
    const comboEl = document.getElementById('combo-hud-pill');
    if (comboEl) {
      const cs = player.comboState;
      const aliveCombo = cs && (time - cs.lastAt <= 2.6) && cs.target && cs.target.hp > 0;
      comboEl.classList.toggle('hidden', !aliveCombo);
      if (aliveCombo) {
        const nextK = cs.nextKey ? cs.nextKey.toUpperCase() : null;
        comboEl.classList.toggle('finisher', cs.stage >= 2);
        comboEl.textContent = cs.stage >= 3
          ? `${cs.stage}× COMBO FINISHER!`
          : (nextK ? `${cs.stage}× LINK — NEXT [${nextK}]` : `${cs.stage}× COMBO`);
      }
    }
    const spcNameEl = document.getElementById('ab-spc-name');
    if (spcNameEl) spcNameEl.textContent = Number.isFinite(maxPk) ? `Hop×${maxPk}` : 'Hop×∞';
    const spcCd = document.getElementById('ab-spc-cd');
    const spcSlot = spcCd?.parentElement;
    if (spcCd) {
      const pkCd = player.cds.parkour || 0;
      if (pkCd > 0) {
        spcCd.textContent = String(Math.ceil(pkCd));
        spcCd.style.setProperty('--cd-pct', `${clamp((pkCd / 30.0) * 100, 0, 100)}%`);
        spcCd.classList.remove('ready');
        spcSlot?.classList.add('is-on-cd');
      } else if ((player.cds.jump || 0) > 0.08) {
        spcCd.textContent = player.cds.jump.toFixed(1);
        spcCd.style.setProperty('--cd-pct', `${clamp((player.cds.jump / 0.85) * 100, 0, 100)}%`);
        spcCd.classList.remove('ready');
        spcSlot?.classList.add('is-on-cd');
      } else {
        spcCd.style.setProperty('--cd-pct', '0%');
        spcCd.classList.add('ready');
        spcSlot?.classList.remove('is-on-cd');
      }
    }
    const spb = document.getElementById('skill-pts-banner');
    if (spb) {
      const showSp = player.skillPoints > 0 && ['q', 'w', 'e', 'r'].some((k) => { const maxR = k === 'r' ? 3 : 5; return player.abRank[k] < maxR && (k === 'r' ? player.lvl >= (player.abRank.r === 0 ? 6 : (player.abRank.r === 1 ? 11 : 16)) : player.abRank[k] < Math.ceil(player.lvl / 2)); });
      spb.classList.toggle('hidden', !showSp);
      if (showSp) spb.textContent = `+${player.skillPoints} SKILL POINT${player.skillPoints > 1 ? 'S' : ''} — CLICK ▲ OR CTRL+Q/W/E/R`;
    }
    const defs = MOBA ? MOBA.getChampionDefenses(player) : { armor: 36, mr: 32 };
    document.getElementById('hud-stats').textContent = `DMG ${Math.round((player.dmgMult + player.autoBonusMult) * 100)}% • ARM ${Math.round(defs.armor)} • SPR ${Math.round(defs.mr)} • SPD ${Math.round(player.speedMult * 100)}%`;
    const sDmg = document.getElementById('stat-dmg'); if (sDmg) sDmg.textContent = `${Math.round((player.dmgMult + player.autoBonusMult) * 100)}%`;
    const sArm = document.getElementById('stat-arm'); if (sArm) sArm.textContent = `${Math.round(defs.armor)}`;
    const sSpr = document.getElementById('stat-spr'); if (sSpr) sSpr.textContent = `${Math.round(defs.mr)}`;
    const sSpd = document.getElementById('stat-spd'); if (sSpd) sSpd.textContent = `${Math.round(player.speedMult * 100)}%`;
    const sRng = document.getElementById('stat-rng'); if (sRng) sRng.textContent = `${Math.round(getChampAtkRange(player))}`;
    const sCrit = document.getElementById('stat-crit'); if (sCrit) sCrit.textContent = `${Math.round((player.critChance || 0) * 100)}%`;

    // Match Guide removed cleanly per user request — zero quest/gold-reward spam!

    const obj = document.getElementById('objective-banner');
    const myTeamObj = player?.team || 'blue';
    const mySealsObj = myTeamObj === 'blue' ? blueSeals : redSeals;
    const foeDragAlive = jungleBosses.some((jb) => jb.isGuardianDragon && jb.team !== myTeamObj && jb.respawn <= 0);
    if (obj) {
      if (mySealsObj >= 2) obj.textContent = foeDragAlive ? 'ENDGAME: GUARDIAN DRAGON PROTECTS CORE (-35% DMG & HIGH FIRE!) — SLAY BOTH!' : 'GUARDIAN SLAIN — DESTROY THE ENEMY ANCIENT CORE!';
      else if (time >= 600) obj.textContent = "10:00 ENDGAME: RAID VOID LEVIATHAN IN UPPER RIVER FOR LEVIATHAN'S SOVEREIGNTY!";
      else if (time >= 240) obj.textContent = `MID-GAME: CONTEST SOLARIS SKYWYRM (LOWER RIVER) & BREAK SEALS (${mySealsObj}/2)`;
      else obj.textContent = `LANING PHASE (0:00–4:00): FARM CS, SECURE SOUL ORBS & CRAFT MYTHIC (${mySealsObj}/2 SEALS)`;
    }

    ['q', 'w', 'e', 'r'].forEach((k) => {
      const btn = document.getElementById(`up-${k}-btn`);
      const maxR = k === 'r' ? 3 : 5;
      const canUp = player.skillPoints > 0 && player.abRank[k] < maxR && (k === 'r' ? player.lvl >= (player.abRank.r === 0 ? 6 : (player.abRank.r === 1 ? 11 : 16)) : player.abRank[k] < Math.ceil(player.lvl / 2));
      btn?.classList.toggle('hidden', !canUp);
    });
    ['q', 'w', 'e', 'r', 'd', 'f', 'g'].forEach((k) => {
      const el = document.getElementById(`ab-${k}-cd`); if (!el) return;
      const slotEl = el.parentElement;
      const maxCdRef = (k === 'd') ? 16.0 : (k === 'f' ? (player.baronBuff > 0 ? 2.0 : 4.0) : (k === 'g' ? 30.0 : Math.max(1, (player.def.abilities?.[k]?.cd || 6) * (player.cdMult || 1))));
      if (k === 'r' && player.lvl < 6) { el.textContent = 'LV6'; el.style.setProperty('--cd-pct', '100%'); el.classList.remove('ready'); slotEl?.classList.add('is-on-cd'); }
      else if (k === 'f') {
        if (player.tpTimer > 0) { el.textContent = player.tpTimer.toFixed(1); el.style.setProperty('--cd-pct', `${clamp((player.tpTimer / 3.0) * 100, 0, 100)}%`); el.classList.remove('ready'); slotEl?.classList.add('is-on-cd'); }
        else if ((player.tpCooldown || 0) > 0) { el.textContent = player.tpCooldown.toFixed(0); el.style.setProperty('--cd-pct', `${clamp((player.tpCooldown / 8.0) * 100, 0, 100)}%`); el.classList.remove('ready'); slotEl?.classList.add('is-on-cd'); }
        else { el.textContent = findAlliedShrineAt(player, 14) ? 'HERE' : 'PAD'; el.style.setProperty('--cd-pct', '0%'); el.classList.add('ready'); slotEl?.classList.remove('is-on-cd'); }
      }
      else if (player.cds[k] > 0) {
        const val = player.cds[k];
        el.textContent = val >= 10 ? String(Math.ceil(val)) : val.toFixed(1);
        el.style.setProperty('--cd-pct', `${clamp((val / maxCdRef) * 100, 0, 100)}%`);
        el.classList.remove('ready');
        slotEl?.classList.add('is-on-cd');
      } else { el.style.setProperty('--cd-pct', '0%'); el.classList.add('ready'); slotEl?.classList.remove('is-on-cd'); }
    });
    const tEl = document.getElementById('ab-t-cd');
    if (tEl) {
      const tSlot = tEl.parentElement;
      if (player.lvl < 10 && time < 420) { tEl.textContent = 'LV10'; tEl.style.setProperty('--cd-pct', '100%'); tEl.classList.remove('ready'); tSlot?.classList.add('is-on-cd'); }
      else if ((player.cds.t || 0) > 0) { tEl.textContent = String(Math.ceil(player.cds.t)); tEl.style.setProperty('--cd-pct', `${clamp((player.cds.t / 90) * 100, 0, 100)}%`); tEl.classList.remove('ready'); tSlot?.classList.add('is-on-cd'); }
      else { tEl.style.setProperty('--cd-pct', '0%'); tEl.classList.add('ready'); tSlot?.classList.remove('is-on-cd'); }
    }
    const tpBar = document.getElementById('tp-channel-bar');
    if (tpBar) {
      const ch = player && player.respawn <= 0 && player.tpTimer > 0;
      tpBar.classList.toggle('hidden', !ch);
      if (ch) {
        const sEl = document.getElementById('tp-channel-sec');
        if (sEl) sEl.textContent = `${player.tpTimer.toFixed(1)}s`;
        const fEl = document.getElementById('tp-channel-fill');
        if (fEl) fEl.style.width = `${clamp((1 - player.tpTimer / 3.0) * 100, 0, 100)}%`;
      }
    }
    const wEl = document.getElementById('ab-4-cd');
    if (wEl) {
      const wSlot = wEl.parentElement;
      if (player.cds.ward > 0) { wEl.textContent = String(Math.ceil(player.cds.ward)); wEl.style.setProperty('--cd-pct', `${clamp((player.cds.ward / 45) * 100, 0, 100)}%`); wEl.classList.remove('ready'); wSlot?.classList.add('is-on-cd'); }
      else { wEl.style.setProperty('--cd-pct', '0%'); wEl.classList.add('ready'); wSlot?.classList.remove('is-on-cd'); }
    }
    refreshShopUI();
  }

  document.querySelector('.ab-slot[data-util="g"]')?.addEventListener('click', (e) => { e.stopPropagation(); triggerRoleActive(player); });
  document.querySelector('.ab-slot[data-util="t"]')?.addEventListener('click', (e) => { e.stopPropagation(); triggerEndgameAscension(player); });

  ['q', 'w', 'e', 'r'].forEach((k) => {
    const btn = document.getElementById(`up-${k}-btn`);
    btn?.addEventListener('mousedown', (e) => e.stopPropagation());
    btn?.addEventListener('click', (e) => { e.stopPropagation(); rankUpSkill(player, k); });
  });

  // Jungle Isolation Helpers: deep jungle cannot see lanes through cliffs (central river Mid-Boss stays open!)
  function isInJungle(x, y) {
    return x > 760 && x < WORLD.w - 760 && y > TOP_Y + 140 && y < BOT_Y - 140 && Math.abs(x - WORLD.w * 0.5) > 220;
  }
  function segmentBlockedByJungleWalls(x1, y1, x2, y2) {
    const j1 = isInJungle(x1, y1), j2 = isInJungle(x2, y2);
    // Crossing directly between isolated jungle and outer Top/Bot lane is blocked unless near a river bridge!
    if (j1 !== j2 && Math.abs((x1 + x2) * 0.5 - WORLD.w * 0.5) > 260) {
      return true;
    }
    for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i];
      const minX = w.x, maxX = w.x + w.w, minY = w.y, maxY = w.y + w.h;
      let t0 = 0, t1 = 1;
      const dx = x2 - x1, dy = y2 - y1;
      const checks = [[-dx, x1 - minX], [dx, maxX - x1], [-dy, y1 - minY], [dy, maxY - y1]];
      let hit = true;
      for (let k = 0; k < 4; k++) {
        const p = checks[k][0], q = checks[k][1];
        if (Math.abs(p) < 1e-6) { if (q < 0) { hit = false; break; } }
        else {
          const r = q / p;
          if (p < 0) { if (r > t1) { hit = false; break; } if (r > t0) t0 = r; }
          else { if (r < t0) { hit = false; break; } if (r < t1) t1 = r; }
        }
      }
      if (hit && t0 <= t1) return true;
    }
    // Intact destructible barricades & pillars block jungle line-of-sight until breached!
    for (let i = 0; i < destructibles.length; i++) {
      const d = destructibles[i];
      if (!d.blocksVision) continue;
      const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
      const t = clamp(((d.x - x1) * dx + (d.y - y1) * dy) / l2, 0, 1);
      if (Math.hypot(d.x - (x1 + dx * t), d.y - (y1 + dy * t)) <= (d.r || 32)) return true;
    }
    // Tactical Dust Veil smoke clouds from collapsed structures obscure sightlines (The Finals!)
    for (let i = 0; i < dustVeils.length; i++) {
      const dv = dustVeils[i];
      const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
      const t = clamp(((dv.x - x1) * dx + (dv.y - y1) * dy) / l2, 0, 1);
      if (Math.hypot(dv.x - (x1 + dx * t), dv.y - (y1 + dy * t)) <= dv.r * 0.72) return true;
    }
    return false;
  }

  // Vision Helper: true allied line-of-sight across champions, minions, turrets, cores & wards (with Jungle Isolation!)
  function hasAlliedVisionOf(x, y, extraCheckBrush = null) {
    const team = player?.team || 'blue';
    const canopyHidden = Boolean(extraCheckBrush && MOBA && MOBA.isCanopyStealthed(extraCheckBrush));
    if (extraCheckBrush && (inBrush(extraCheckBrush) || canopyHidden)) {
      const wardSees = wards.some((wd) => wd.team === team && Math.hypot(wd.x - x, wd.y - y) <= wd.r);
      const closeChamp = champions.some((c) => c.team === team && c.respawn <= 0 && (Math.hypot(c.x - x, c.y - y) <= 165 || (canopyHidden && (c.groundZ || 0) >= 20 && Math.hypot(c.x - x, c.y - y) <= 460)));
      return wardSees || closeChamp;
    }
    if (wards.some((wd) => wd.team === team && Math.hypot(wd.x - x, wd.y - y) <= wd.r)) return true;
    const playerInJung = Boolean(player && player.respawn <= 0 && isInJungle(player.x, player.y) && (player.groundZ || 0) < 40);
    if (champions.some((c) => {
      if (c.team !== team || c.respawn > 0) return false;
      const d = Math.hypot(c.x - x, c.y - y);
      if (d > ((c.groundZ || 0) >= 40 ? 780 : 620)) return false;
      if (c.isPlayer && playerInJung && d > 210 && segmentBlockedByJungleWalls(c.x, c.y, x, y)) return false;
      return true;
    })) return true;
    // Deep inside isolated jungle, player doesn't passively see distant lanes through cliffs unless warded!
    if (playerInJung && !isInJungle(x, y) && Math.abs(x - WORLD.w * 0.5) > 280) return false;
    if (turrets.some((t) => t.team === team && t.hp > 0 && Math.hypot(t.x - x, t.y - y) <= 500)) return true;
    if (cores.some((co) => co.team === team && co.hp > 0 && Math.hypot(co.x - x, co.y - y) <= 640)) return true;
    if (minions.some((m) => m.team === team && m.hp > 0 && Math.hypot(m.x - x, m.y - y) <= 340)) return true;
    return false;
  }
  const fogCanvas = document.createElement('canvas'); fogCanvas.width = MM_W; fogCanvas.height = MM_H;
  const fogCtx = fogCanvas.getContext('2d');

  function computeRoleWaypoint(p) {
    if (!p || p.respawn > 0 || time >= 240) return null;
    const isBlue = p.team !== 'red';
    if (p.roleTag === 'jungle') {
      const camp = jungleBosses.find((jb) => jb.respawn <= 0 && !jb.isBoss && !jb.isGuardianDragon && (isBlue ? jb.homeX < 2900 : jb.homeX > 3500));
      if (camp && dist(p, camp) > 210) return { x: camp.x, y: camp.y, label: `JUNGLE ${isBlue ? '→' : '←'} ${camp.name.toUpperCase()}`, onTarget: false };
      return camp ? { x: camp.x, y: camp.y, label: `JUNGLE: CLEAR ${camp.name.toUpperCase()}`, onTarget: true } : { x: WORLD.w / 2, y: MID_Y, label: 'JUNGLE: GANK LANES', onTarget: true };
    }
    const isTop = p.roleTag === 'top';
    const laneY = isTop ? TOP_Y : BOT_Y;
    const tx = isBlue ? 1960 : WORLD.w - 1960;
    const arrived = Math.abs(p.y - laneY) < 280 && (isBlue ? p.x > 700 : p.x < WORLD.w - 700);
    return { x: tx, y: laneY, label: arrived ? `${isTop ? 'TOP' : 'BOT'} LANE ✓` : `GO ${isTop ? 'TOP' : 'BOT'} LANE ${isBlue ? '→' : '←'}`, onTarget: arrived };
  }

  function render() {
    if (window.Engine3D && player) {
      const roleWp = computeRoleWaypoint(player);
      const rgEl = document.getElementById('role-guide-pill');
      if (rgEl) {
        rgEl.classList.toggle('hidden', !roleWp);
        if (roleWp) {
          rgEl.textContent = roleWp.label;
          rgEl.classList.toggle('arrived', Boolean(roleWp.onTarget));
        }
      }
      const pkAllowed = Boolean(player.parkourUsedThisChain && (player.groundZ || 0) >= 18) || (player.cds.parkour || 0) <= 0;
      const parkourPerch = (MOBA && pkAllowed && (player.parkourChain || 0) < MOBA.getMaxParkourChain(player.lvl || 1, player.equippedBootsId === 'skyhopper_boots') && player.respawn <= 0)
        ? findParkourTarget(player, mouse.worldX, mouse.worldY)
        : null;
      const indAim = computeAbilityIndicator();
      let trackedTarget = null, trackedLead = null;
      if (MOBA && indAim && indAim.range && player.respawn <= 0) {
        const aimR = MOBA.resolveSkillshotAim(player, mouse.worldX, mouse.worldY, indAim.range, getDamageableTargets(player.team), 92);
        trackedTarget = aimR.lockedTarget || null;
        if (aimR.leadX !== undefined && trackedTarget) trackedLead = { x: aimR.leadX, y: aimR.leadY };
      }
      window.Engine3D.renderFrame({
        player, champions, crates, turrets, cores, jungleBosses, minions, projectiles, orbs, soulOrbs, zones,
        destructibles, debrisChunks, dustVeils,
        effigies, clickRipples, particles, vfxEvents, wards, blueSeals, redSeals, time,
        invertCanvas, screenShake, playerAtkRange: getChampAtkRange(player), inBrushFn: inBrush, distFn: dist,
        hasVisionFn: hasAlliedVisionOf, cameraZoom, activeWaypoint: (roleWp && !roleWp.onTarget) ? { x: roleWp.x, y: roleWp.y } : null,
        cursorWorld: { x: mouse.worldX, y: mouse.worldY }, attackMoveArmed,
        abilityIndicator: indAim, parkourPerch, trackedTarget, trackedLead, bossTelegraphs
      });
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const proj = (wx, wy, wz = 0) => window.Engine3D ? window.Engine3D.worldToScreen(wx, wy, wz) : { x: wx, y: wy };
    const nearCam = (u) => Math.abs(u.x - player.x) < 1100 && Math.abs(u.y - player.y) < 860;

    clickRipples.forEach((r) => {
      const sp = proj(r.x, r.y, 0.35), frac = clamp(r.life / Math.max(0.05, r.maxLife || 0.26), 0, 1), t = 1 - frac;
      const rad = 4.5 + t * 9.5;
      ctx.save(); ctx.translate(sp.x, sp.y); ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = r.color; ctx.globalAlpha = 0.70 * frac; ctx.lineWidth = 1.5;
      ctx.strokeRect(-rad * 0.5, -rad * 0.5, rad, rad);
      ctx.restore();
    });

    const execThresh = player.def.atkDmg * (player.dmgMult + player.autoBonusMult);
    minions.forEach((m) => {
      if (m.hp <= 0 || !nearCam(m)) return;
      const isSiege = m.type === 'cannon';
      const sp = proj(m.x, m.y, isSiege ? 3.8 : 3.2), bw = isSiege ? 36 : 24;
      ctx.fillStyle = '#0d0a08'; ctx.fillRect(sp.x - bw / 2, sp.y, bw, 4.5);
      ctx.fillStyle = m.baronBuff ? '#c084fc' : (m.team === 'blue' ? '#38bdf8' : '#ef4444');
      ctx.fillRect(sp.x - bw / 2, sp.y, bw * clamp(m.hp / m.maxHp, 0, 1), 4.5);
      if (m.team !== player.team && m.hp <= execThresh) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6; ctx.strokeRect(sp.x - bw / 2 - 1.5, sp.y - 1.5, bw + 3, 7.5);
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(sp.x, sp.y - 8); ctx.lineTo(sp.x + 3.5, sp.y - 4.5); ctx.lineTo(sp.x, sp.y - 1); ctx.lineTo(sp.x - 3.5, sp.y - 4.5); ctx.closePath(); ctx.fill();
      }
      if (m.type === 'medic') {
        ctx.fillStyle = '#34d399';
        ctx.fillRect(sp.x - 1.5, sp.y - 9.5, 3, 7.5);
        ctx.fillRect(sp.x - 3.75, sp.y - 7.25, 7.5, 3);
      }
    });

    // Skill-Based Floating Soul Orb 2D Reticles (Sweet-Spot Shrinking Timing Ring!)
    soulOrbs.forEach((so) => {
      if (!nearCam(so)) return;
      const sp = proj(so.x, so.y, (so.z || 40) * 0.1 + 0.4);
      const isAlly = so.ownerTeam === player.team;
      const riseP = clamp(1 - (so.life / Math.max(0.1, so.maxLife || 2.2)), 0, 1);
      const inSweet = riseP >= 0.30 && riseP <= 0.65;
      const nearCursor = Math.hypot(so.x - mouse.worldX, so.y - mouse.worldY) <= 38;
      const ringR = 26 - riseP * 16;
      ctx.save();
      ctx.beginPath(); ctx.arc(sp.x, sp.y, Math.max(6, ringR), 0, Math.PI * 2);
      ctx.strokeStyle = inSweet ? '#fde047' : (isAlly ? '#4ade80' : '#fb7185');
      ctx.lineWidth = inSweet ? 2.6 : 1.6;
      ctx.stroke();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(Math.PI / 4 + time * 2.2);
      const rad = nearCursor ? 14 : 10;
      ctx.strokeStyle = inSweet ? '#fef08a' : (isAlly ? '#4ade80' : '#fb7185');
      ctx.lineWidth = nearCursor ? 2.6 : 1.6;
      ctx.strokeRect(-rad * 0.5, -rad * 0.5, rad, rad);
      ctx.restore();
      if (nearCursor || inSweet) {
        ctx.font = '800 9px "Oxanium", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#060a12'; ctx.lineWidth = 2.6;
        const lbl = inSweet ? (isAlly ? 'PERFECT!' : 'DENY!') : (isAlly ? 'SECURE' : 'DENY');
        ctx.strokeText(lbl, sp.x, sp.y - 18);
        ctx.fillStyle = inSweet ? '#fde047' : (isAlly ? '#86efac' : '#fda4af');
        ctx.fillText(lbl, sp.x, sp.y - 18);
      }
    });

    // League-Style Segmented Champion Health Bars (Level Square + White Drain Trail + 250/1000 HP Ticks!)
    champions.forEach((c) => {
      if (c.respawn > 0 || !nearCam(c)) return;
      if (c.team !== player.team && ((c.invis > 0) || !hasAlliedVisionOf(c.x, c.y, c))) return;
      const sp = proj(c.x, c.y, (c.def.style === 'grandpa' ? 4.9 : 6.5) + (c.z || 0) * 0.1);
      const bw = 82, bh = 10, x0 = sp.x - bw / 2 + 8, y0 = sp.y;
      const total = Math.max(c.maxHp, c.hp + (c.shield || 0));
      const hpW = bw * clamp(c.hp / total, 0, 1);
      const drW = bw * clamp((c.displayHp !== undefined ? c.displayHp : c.hp) / total, 0, 1);
      const shW = bw * clamp((c.shield || 0) / total, 0, 1);
      // Obsidian outer frame + level badge box
      ctx.fillStyle = '#060a12'; ctx.fillRect(x0 - 18, y0 - 2, bw + 20, bh + 4);
      ctx.fillStyle = c.isPlayer ? '#14532d' : (c.team === 'blue' ? '#0c4a6e' : '#7f1d1d');
      ctx.fillRect(x0 - 16, y0 - 1, 15, bh + 2);
      ctx.font = '700 9.5px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#fef08a';
      ctx.fillText(String(c.lvl), x0 - 8.5, y0 + 8.2);
      // Background track + white damage drain trail + crisp team HP fill + shield
      ctx.fillStyle = '#141923'; ctx.fillRect(x0, y0, bw, bh);
      if (drW > hpW) { ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.fillRect(x0, y0, drW, bh); }
      ctx.fillStyle = c.isPlayer ? '#22c55e' : (c.team === 'blue' ? '#38bdf8' : '#ef4444');
      ctx.fillRect(x0, y0, hpW, bh);
      if (shW > 0.5) { ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x0 + hpW, y0, shW, bh); }
      // Vertical 250 HP minor & 1000 HP bold dividers (authentic League readability!)
      for (let hpMark = 250; hpMark < total; hpMark += 250) {
        const tx = x0 + (hpMark / total) * bw;
        const major = hpMark % 1000 === 0;
        ctx.fillStyle = major ? 'rgba(0,0,0,0.92)' : 'rgba(0,0,0,0.48)';
        ctx.fillRect(tx, y0, major ? 1.8 : 1, major ? bh : bh * 0.55);
      }
      ctx.strokeStyle = c.isPlayer ? '#c8aa6e' : '#020617'; ctx.lineWidth = 1.2; ctx.strokeRect(x0 - 17, y0 - 1.5, bw + 18, bh + 3);
      const plateName = (c.remoteClientId || (activeMP && c.isPlayer)) ? (c.displayName || c.def.name) : c.def.name;
      ctx.font = '700 11px "Oxanium", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(6,8,14,0.85)';
      ctx.strokeText(plateName, x0 + bw / 2 - 4, y0 - 5); ctx.fillStyle = c.isPlayer ? '#e8cfa0' : (c.remoteClientId ? '#7dd3fc' : '#edeae1'); ctx.fillText(plateName, x0 + bw / 2 - 4, y0 - 5);
      // Prominent Overhead Crowd-Control Pill & Draining Bar (STUNNED / TRAPPED!)
      const ccDur = Math.max(c.stun || 0, c.trapped || 0);
      if (ccDur > 0.05) {
        const isStun = (c.stun || 0) >= (c.trapped || 0);
        const pulse = 0.85 + Math.sin(time * 20) * 0.15;
        const ccLabel = isStun ? `STUNNED ${ccDur.toFixed(1)}s` : `TRAPPED ${ccDur.toFixed(1)}s`;
        const pw = 96, ph = 18, px = x0 + bw / 2 - pw / 2, py = y0 - 38;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = isStun ? 'rgba(62, 34, 6, 0.96)' : 'rgba(8, 48, 30, 0.96)';
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = isStun ? '#fbbf24' : '#4ade80';
        ctx.fillRect(px + 2, py + ph - 4, (pw - 4) * clamp(ccDur / 1.4, 0, 1), 3);
        ctx.strokeStyle = isStun ? '#fef08a' : '#86efac';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(px, py, pw, ph);
        ctx.font = '700 10px "Oxanium", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(ccLabel, x0 + bw / 2, py + 11.5);
        ctx.restore();
      }
      // Combo Primed Marker on Player's Current Combo Target!
      if (!c.isPlayer && player.comboState && player.comboState.target === c && (time - player.comboState.lastAt < 2.6)) {
        const nk = player.comboState.nextKey ? player.comboState.nextKey.toUpperCase() : 'R';
        ctx.font = '700 9.5px "Oxanium", sans-serif';
        ctx.strokeStyle = '#090b10'; ctx.lineWidth = 2.5;
        ctx.strokeText(`PRIMED → ${nk}`, x0 + bw / 2, y0 + bh + 18);
        ctx.fillStyle = '#fde047'; ctx.fillText(`PRIMED → ${nk}`, x0 + bw / 2, y0 + bh + 18);
      }
    });

    turrets.forEach((t) => {
      if (t.hp <= 0 || !nearCam(t)) return;
      const sp = proj(t.x, t.y, 13.0);
      ctx.fillStyle = '#14110e'; ctx.fillRect(sp.x - 30, sp.y, 60, 7);
      ctx.fillStyle = t.team === 'blue' ? '#38bdf8' : '#ef4444'; ctx.fillRect(sp.x - 30, sp.y, 60 * (t.hp / t.maxHp), 7);
      ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 1.5; ctx.strokeRect(sp.x - 30, sp.y, 60, 7);
    });

    // Prominent 124px Nexus / Ancient Core Health Bars (shows SEALED or DRAGON GUARD -35%!)
    cores.forEach((co) => {
      if (co.hp <= 0 || !nearCam(co)) return;
      const sp = proj(co.x, co.y, 14.8), bw = 124;
      const sealsLeft = turrets.filter((t) => t.team === co.team && t.tier === 'inhib' && t.hp > 0).length;
      const dragonUp = jungleBosses.some((jb) => jb.isGuardianDragon && jb.team === co.team && jb.respawn <= 0);
      const status = sealsLeft >= 2 ? 'SEALED' : (dragonUp ? 'DRAGON GUARD (-35%)' : 'VULNERABLE');
      ctx.fillStyle = '#14110e'; ctx.fillRect(sp.x - bw / 2, sp.y, bw, 12);
      ctx.fillStyle = co.team === 'blue' ? '#38bdf8' : '#ef4444';
      ctx.fillRect(sp.x - bw / 2, sp.y, bw * clamp(co.hp / co.maxHp, 0, 1), 12);
      ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2; ctx.strokeRect(sp.x - bw / 2, sp.y, bw, 12);
      ctx.font = '800 10.5px "Oxanium", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(7,9,13,0.9)';
      const label = `${co.team === 'blue' ? 'BLUE' : 'RED'} CORE • ${status}`;
      ctx.strokeText(label, sp.x, sp.y - 5); ctx.fillStyle = '#e8cfa0'; ctx.fillText(label, sp.x, sp.y - 5);
      ctx.font = '700 9px "Outfit", sans-serif';
      ctx.fillStyle = '#fff'; ctx.fillText(`${Math.max(0, Math.ceil(co.hp))} / ${co.maxHp}`, sp.x, sp.y + 9.5);
    });

    jungleBosses.forEach((jb) => {
      if (!nearCam(jb)) return;
      if (!jb.isBoss && !jb.isGuardianDragon && jb.respawn <= 0 && !hasAlliedVisionOf(jb.x, jb.y)) return;
      if (jb.respawn > 0) {
        if (jb.isMinionAdd) return;
        // In-world Jungle & Boss Respawn Timer!
        const sp = proj(jb.homeX, jb.homeY, 3.0);
        ctx.save();
        ctx.fillStyle = 'rgba(7,12,22,0.78)'; ctx.fillRect(sp.x - 28, sp.y - 10, 56, 18);
        ctx.strokeStyle = jb.isBoss ? '#c084fc' : '#c8aa6e'; ctx.lineWidth = 1; ctx.strokeRect(sp.x - 28, sp.y - 10, 56, 18);
        ctx.font = '700 10px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#f8fafc';
        ctx.fillText(formatTime(jb.respawn), sp.x, sp.y + 3);
        ctx.restore();
        return;
      }
      const barH = jb.isGuardianDragon ? ((jb.z || 0) * 0.1 + 8.5) : (jb.isBoss ? 10.6 : (jb.isMinionAdd ? 3.8 : 5.6));
      const sp = proj(jb.x, jb.y, barH), bw = jb.isBoss ? 102 : (jb.isMinionAdd ? 38 : 62), bh = jb.isMinionAdd ? 5 : 8;
      ctx.fillStyle = '#060a12'; ctx.fillRect(sp.x - bw / 2, sp.y, bw, bh);
      ctx.fillStyle = jb.isGuardianDragon ? (jb.team === 'blue' ? '#38bdf8' : '#ef4444') : (jb.isBoss ? '#c084fc' : (jb.buffType === 'blue' ? '#38bdf8' : (jb.buffType === 'red' ? '#f97316' : (jb.isMinionAdd ? '#eab308' : '#f59e0b'))));
      ctx.fillRect(sp.x - bw / 2, sp.y, bw * clamp(jb.hp / jb.maxHp, 0, 1), bh);
      ctx.strokeStyle = '#c8aa6e'; ctx.lineWidth = jb.isMinionAdd ? 0.9 : 1.2; ctx.strokeRect(sp.x - bw / 2, sp.y, bw, bh);
      if (!jb.isMinionAdd) {
        const tier = jb.threatTier || 'yellow';
        const tierCol = tier === 'red' ? '#ef4444' : (tier === 'green' ? '#22c55e' : '#eab308');
        // Elden Ring Golden Poise / Stance Bar underneath boss HP bar!
        if (!jb.isGuardianDragon && jb.maxPoise > 0) {
          const pFrac = clamp((jb.poise !== undefined ? jb.poise : jb.maxPoise) / jb.maxPoise, 0, 1);
          ctx.fillStyle = '#060a12'; ctx.fillRect(sp.x - bw / 2, sp.y + bh + 1.5, bw, 4);
          ctx.fillStyle = jb.staggerTimer > 0 ? '#ffffff' : '#facc15';
          ctx.fillRect(sp.x - bw / 2, sp.y + bh + 1.5, bw * (jb.staggerTimer > 0 ? 1 : pFrac), 4);
        }
        // Difficulty tier dot + crisp name!
        ctx.fillStyle = tierCol;
        ctx.beginPath(); ctx.arc(sp.x - bw / 2 - 7, sp.y + bh * 0.5, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#020617'; ctx.lineWidth = 1; ctx.stroke();
        ctx.font = '700 10.5px "Oxanium", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#020617';
        ctx.strokeText(jb.name, sp.x, sp.y - 4); ctx.fillStyle = '#f8fafc'; ctx.fillText(jb.name, sp.x, sp.y - 4);
      }
      if (jb.staggerTimer > 0) {
        ctx.font = '800 10px "Oxanium", sans-serif'; ctx.textAlign = 'center';
        ctx.strokeStyle = '#020617'; ctx.lineWidth = 3;
        ctx.strokeText('STANCE BROKEN — RIPOSTE!', sp.x, sp.y - 17);
        ctx.fillStyle = '#fef08a'; ctx.fillText('STANCE BROKEN — RIPOSTE!', sp.x, sp.y - 17);
      } else if (jb.exposedTimer > 0) {
        ctx.font = '700 10px "Oxanium", sans-serif'; ctx.textAlign = 'center';
        ctx.strokeStyle = '#020617'; ctx.lineWidth = 3;
        ctx.strokeText('EXPOSED +35%', sp.x, sp.y - 16);
        ctx.fillStyle = '#fde047'; ctx.fillText('EXPOSED +35%', sp.x, sp.y - 16);
      } else if (jb.phase2Done || jb.enraged) {
        ctx.font = '800 9.5px "Oxanium", sans-serif'; ctx.textAlign = 'center';
        ctx.strokeStyle = '#020617'; ctx.lineWidth = 3;
        ctx.strokeText('PHASE II', sp.x, sp.y - 16);
        ctx.fillStyle = '#f87171'; ctx.fillText('PHASE II', sp.x, sp.y - 16);
      }
    });

    // Clean League-Style Floating Combat Text & Gold Popups!
    sfxPopups.forEach((s) => {
      if (!nearCam(s)) return;
      const sp = proj(s.x, s.y, 4.8);
      const age = s.maxLife - s.life;
      const frac = clamp(s.life / s.maxLife, 0, 1);
      const pop = age < 0.10 ? (0.72 + (age / 0.10) * 0.68) : (age < 0.24 ? (1.40 - ((age - 0.10) / 0.14) * 0.40) : 1.0);
      const alpha = frac < 0.28 ? frac / 0.28 : 1.0;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.scale(pop, pop);
      ctx.globalAlpha = alpha;
      const fSize = s.kind === 'crit' ? Math.max(26, Math.round(s.size * 1.4)) : (s.kind === 'status' ? Math.max(20, Math.round(s.size * 1.18)) : (s.kind === 'gold' ? Math.max(17, Math.round(s.size * 1.08)) : Math.max(18, Math.round(s.size * 1.24))));
      ctx.font = `800 ${fSize}px "Oxanium", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = 'rgba(7, 9, 13, 0.94)';
      const drawColor = s.kind === 'gold' ? '#e8cfa0' : (s.kind === 'magic' ? '#56ccf2' : (s.kind === 'phys' ? '#f59e0b' : (s.kind === 'crit' ? '#fde047' : (s.kind === 'heal' ? '#2ab673' : (s.kind === 'true' ? '#edeae1' : s.color)))));
      if (s.kind === 'gold') {
        const tw = ctx.measureText(s.text).width;
        const cx = -tw / 2 - 7;
        ctx.beginPath(); ctx.arc(cx, 0, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#eab308'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#0a0f18'; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx - 1.2, -1.2, 1.8, 0, Math.PI * 2); ctx.fillStyle = '#fef9c3'; ctx.fill();
        ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(7, 12, 20, 0.92)';
        ctx.strokeText(s.text, 4, 0); ctx.fillStyle = drawColor; ctx.fillText(s.text, 4, 0);
      } else {
        ctx.strokeText(s.text, 0, 0); ctx.fillStyle = drawColor; ctx.fillText(s.text, 0, 0);
      }
      ctx.restore();
    });

    if (impactFlash > 0) { ctx.fillStyle = `rgba(255,250,235,${Math.min(0.24, impactFlash * 1.05)})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    // Player Self-CC Screen-Edge Alert Vignette + Bold Label!
    if (player && player.respawn <= 0 && (player.stun > 0.06 || player.trapped > 0.06)) {
      const isStun = (player.stun || 0) >= (player.trapped || 0);
      const rem = isStun ? player.stun : player.trapped;
      ctx.save();
      ctx.strokeStyle = isStun ? 'rgba(251,191,36,0.72)' : 'rgba(74,222,128,0.68)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
      ctx.font = '800 18px "Oxanium", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(9,11,16,0.88)';
      ctx.fillRect(canvas.width / 2 - 118, 126, 236, 30);
      ctx.strokeStyle = isStun ? '#fde047' : '#4ade80';
      ctx.lineWidth = 2;
      ctx.strokeRect(canvas.width / 2 - 118, 126, 236, 30);
      ctx.fillStyle = isStun ? '#fde047' : '#86efac';
      ctx.fillText(isStun ? `STUNNED — ${rem.toFixed(1)}s` : `TRAPPED — ${rem.toFixed(1)}s`, canvas.width / 2, 146);
      ctx.restore();
    }
    const deathEl = document.getElementById('death-overlay');
    if (deathEl) {
      const isDead = Boolean(player && player.respawn > 0);
      deathEl.classList.toggle('hidden', !isDead);
      if (isDead) {
        const rem = Math.max(0, player.respawn);
        const maxR = Math.max(1, player.lastRespawnMax || 10);
        const numEl = document.getElementById('death-timer-num'); if (numEl) numEl.textContent = String(Math.ceil(rem));
        const ringEl = document.getElementById('death-ring-fg'); if (ringEl) ringEl.style.strokeDashoffset = String((251.3 * (1 - clamp(rem / maxR, 0, 1))).toFixed(1));
        const kb = player.lastKilledBy || { name: 'GUARDIAN', id: null, method: 'STRIKE' };
        const kImg = document.getElementById('death-killer-img');
        if (kImg) { if (kb.id) { kImg.src = portraitSrc(kb.id); kImg.classList.remove('hidden'); } else kImg.classList.add('hidden'); }
        const kName = document.getElementById('death-killer-name'); if (kName) kName.textContent = kb.name;
        const kMeth = document.getElementById('death-killer-method'); if (kMeth) kMeth.textContent = kb.method;
        const stLine = document.getElementById('death-stats-line'); if (stLine) stLine.textContent = `K/D/A ${player.kills}/${player.deaths}/${player.assists} • DMG ${Math.round(player.dmgDealt || 0)}`;
        const tipEl = document.getElementById('death-shop-tip'); if (tipEl) tipEl.classList.toggle('hidden', player.gold < 300);
      }
    }

    // Upgraded Dota/League Tactical Minimap (264x152 — Portraits, Fog, Respawn Timers, Camera Box!)
    const mw = MM_W, mh = MM_H, mx = canvas.width - mw - 12, my = canvas.height - mh - 12;
    const sxm = mw / WORLD.w, sym = mh / WORLD.h;
    ctx.save();
    ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
    if (minimapBg) ctx.drawImage(minimapBg, mx, my);
    // TRUE Real-Time Offscreen Fog-of-War Cutout Mask (throttled to 10 Hz for locked 60+ FPS!)
    if (fogCtx) {
      if (fogLastAt < 0 || Math.abs(time - fogLastAt) >= 0.10) {
        fogLastAt = time;
        fogCtx.globalCompositeOperation = 'source-over';
        fogCtx.clearRect(0, 0, mw, mh);
        fogCtx.fillStyle = 'rgba(6, 11, 20, 0.62)';
        fogCtx.fillRect(0, 0, mw, mh);
        fogCtx.globalCompositeOperation = 'destination-out';
        const punch = (wx, wy, radW) => {
          const px = wx * sxm, py = wy * sym, rr = radW * sxm;
          const gr = fogCtx.createRadialGradient(px, py, rr * 0.45, px, py, rr);
          gr.addColorStop(0, 'rgba(0,0,0,1)');
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          fogCtx.fillStyle = gr;
          fogCtx.beginPath(); fogCtx.arc(px, py, rr, 0, Math.PI * 2); fogCtx.fill();
        };
        champions.forEach((c) => { if (c.team === player.team && c.respawn <= 0) punch(c.x, c.y, 700); });
        turrets.forEach((t) => { if (t.team === player.team && t.hp > 0) punch(t.x, t.y, 540); });
        cores.forEach((co) => { if (co.team === player.team && co.hp > 0) punch(co.x, co.y, 680); });
        minions.forEach((m) => { if (m.team === player.team && m.hp > 0) punch(m.x, m.y, 340); });
        wards.forEach((wd) => { if (wd.team === player.team) punch(wd.x, wd.y, wd.r); });
        fogCtx.globalCompositeOperation = 'source-over';
      }
      ctx.drawImage(fogCanvas, mx, my);
    }

    wards.forEach((wd) => {
      ctx.strokeStyle = 'rgba(74,222,128,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(mx + wd.x * sxm, my + wd.y * sym, wd.r * sxm, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#4ade80'; ctx.fillRect(mx + wd.x * sxm - 2, my + wd.y * sym - 2, 4, 4);
    });
    // Live Jungle Camp & Boss icons + RESPAWN TIMERS on minimap!
    jungleBosses.forEach((jb) => {
      if (jb.isMinionAdd) return;
      const bx = mx + jb.homeX * sxm, by = my + jb.homeY * sym;
      if (jb.respawn > 0) {
        if (jb.isBoss || jb.buffType) {
          ctx.fillStyle = 'rgba(5,9,16,0.85)'; ctx.beginPath(); ctx.arc(bx, by, jb.isBoss ? 7.5 : 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.font = jb.isBoss ? '800 7.5px "JetBrains Mono", monospace' : '700 6.5px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = jb.isBoss ? '#e879f9' : '#fde047';
          ctx.fillText(Math.ceil(jb.respawn) >= 60 ? `${Math.floor(jb.respawn / 60)}m` : `${Math.ceil(jb.respawn)}`, bx, by + 0.5);
        }
        return;
      }
      const tier = jb.threatTier || 'yellow';
      ctx.fillStyle = jb.isGuardianDragon ? (jb.team === 'blue' ? '#38bdf8' : '#ef4444') : (tier === 'red' ? '#ef4444' : (tier === 'green' ? '#22c55e' : '#eab308'));
      ctx.beginPath(); ctx.arc(mx + jb.x * sxm, my + jb.y * sym, jb.isBoss ? 5.6 : 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#020617'; ctx.lineWidth = 1; ctx.stroke();
    });
    minions.forEach((m) => { ctx.fillStyle = m.baronBuff ? '#e879f9' : (m.team === 'blue' ? '#60a5fa' : '#f87171'); ctx.fillRect(mx + m.x * sxm - 1.1, my + m.y * sym - 1.1, 2.2, 2.2); });
    // Teleport Wayshrine diamond markers on minimap!
    TELEPORT_SHRINES.forEach((sh) => {
      const sx = mx + sh.x * sxm, sy = my + sh.y * sym;
      const isAlly = sh.team === player.team;
      const pulsing = isAlly && (tpPingTimer > 0 || (player.tpTimer > 0 && player.tpShrineId === sh.id));
      const sz = pulsing ? 4.8 + Math.sin(time * 12) * 1.3 : 3.6;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = isAlly ? (pulsing ? '#fde047' : '#22d3ee') : '#fb7185';
      ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
      ctx.strokeStyle = '#020617'; ctx.lineWidth = 1; ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    });
    // Distinct diamond turret icons & crystal cores
    turrets.forEach((t) => {
      if (t.hp <= 0) return;
      const tx = mx + t.x * sxm, ty = my + t.y * sym;
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = t.team === 'blue' ? '#38bdf8' : '#f43f5e'; ctx.fillRect(-3, -3, 6, 6);
      ctx.strokeStyle = '#020617'; ctx.lineWidth = 1; ctx.strokeRect(-3, -3, 6, 6);
      ctx.restore();
    });
    cores.forEach((co) => {
      if (co.hp <= 0) return;
      const cx = mx + co.x * sxm, cy = my + co.y * sym;
      ctx.fillStyle = co.team === 'blue' ? '#38bdf8' : '#f43f5e';
      ctx.beginPath(); ctx.arc(cx, cy, 5.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.4; ctx.stroke();
    });
    // Circular clipped Champion Mini-Portraits on minimap (respecting Fog-of-War & Bush Stealth!)
    champions.forEach((c) => {
      if (c.respawn > 0) return;
      if (c.team !== player.team && ((c.invis > 0) || !hasAlliedVisionOf(c.x, c.y, c))) return;
      const cx = mx + c.x * sxm, cy = my + c.y * sym, rad = c.isPlayer ? 7.2 : 5.8;
      const im = portraitImgs[c.def.id];
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.clip();
      if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, cx - rad, cy - rad, rad * 2, rad * 2);
      else { ctx.fillStyle = c.team === 'blue' ? '#38bdf8' : '#f43f5e'; ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
      ctx.restore();
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.strokeStyle = c.isPlayer ? '#4ade80' : (c.team === 'blue' ? '#38bdf8' : '#f43f5e');
      ctx.lineWidth = c.isPlayer ? 2.2 : 1.5; ctx.stroke();
    });
    // Camera viewport rectangle (scales dynamically with Mouse-Wheel Zoom!)
    const vw = 1040 * cameraZoom * sxm, vh = 660 * cameraZoom * sym;
    ctx.strokeStyle = 'rgba(255,255,255,0.62)'; ctx.lineWidth = 1;
    ctx.strokeRect(mx + player.x * sxm - vw / 2, my + player.y * sym - vh / 2, vw, vh);
    ctx.restore();
    // Sleek dark-steel + metallic gold outer frame
    ctx.strokeStyle = '#020617'; ctx.lineWidth = 3; ctx.strokeRect(mx, my, mw, mh);
    ctx.strokeStyle = '#c8aa6e'; ctx.lineWidth = 1.5; ctx.strokeRect(mx + 1, my + 1, mw - 2, mh - 2);
  }

  let last = performance.now();
  function loop(now) {
    const rawDt = (now - last) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    last = now;
    fpsFrames++; fpsTimer += rawDt;
    if (fpsTimer >= 0.4) { fpsSmooth = fpsFrames / fpsTimer; fpsFrames = 0; fpsTimer = 0; }
    update(dt);
    if (running && activeMP && player && window.ShiestyMP) {
      const mpSt = window.ShiestyMP.getState();
      const pingEl = document.getElementById('mp-ping-chip');
      if (pingEl) { pingEl.classList.remove('hidden'); pingEl.textContent = `MP • ${mpSt.rttMs || 1}ms`; }
      window.ShiestyMP.sendHeroState({
        x: Math.round(player.x), y: Math.round(player.y), z: Math.round(player.z || 0),
        groundZ: Math.round(player.groundZ || 0), angle: Number((player.angle || 0).toFixed(2)),
        hp: Math.round(player.hp), maxHp: Math.round(player.maxHp), shield: Math.round(player.shield || 0),
        lvl: player.lvl, kills: player.kills, deaths: player.deaths, assists: player.assists, cs: player.cs,
        respawn: Number((player.respawn || 0).toFixed(1)), tpTimer: Number((player.tpTimer || 0).toFixed(1)),
        animAction: player.animAction || null, animTimer: Number((player.animTimer || 0).toFixed(2)),
        smearTimer: Number((player.smearTimer || 0).toFixed(2)), spd: Math.round(player.moveSpeedNow || 0)
      });
      if (mpSt.isHost) {
        window.ShiestyMP.sendWorldState({
          t: Number(time.toFixed(1)), bk: blueKills, rk: redKills,
          tur: turrets.map((t) => Math.round(t.hp)),
          cor: cores.map((co) => Math.round(co.hp))
        });
      }
    }
    if (running) render();
    else if (window.Engine3D && window.Engine3D.renderShowcase) {
      const selDef = window.CHAMPIONS.find((c) => c.id === selectedChampId) || window.CHAMPIONS[0];
      window.Engine3D.renderShowcase(selDef, now * 0.001);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ---- Option A Hybrid Multiplayer & Supabase Account / Leaderboard UI ----
  (function initHybridMPAndSupabase() {
    const mpModal = document.getElementById('mp-modal');
    const acctModal = document.getElementById('account-modal');
    const escTxt = (s) => String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

    function renderMPUI() {
      const mp = window.ShiestyMP ? window.ShiestyMP.getState() : { connected: false, room: null, roomList: [] };
      const dot = document.getElementById('mp-nav-dot');
      if (dot) dot.className = `mp-status-dot${mp.room ? ' in-room' : (mp.connected ? ' on' : '')}`;
      const stEl = document.getElementById('mp-conn-status');
      if (stEl) stEl.textContent = mp.connected ? `Connected • Ping ${mp.rttMs || 1}ms • Authoritative WebSocket` : 'Reconnecting to game server…';
      const roomView = document.getElementById('mp-room-view');
      const browseView = document.getElementById('mp-browse-view');
      if (mp.room) {
        roomView?.classList.remove('hidden'); browseView?.classList.add('hidden');
        const codeEl = document.getElementById('mp-room-code'); if (codeEl) codeEl.textContent = mp.room.roomCode;
        const renderTeam = (team) => (mp.room.players || []).filter((p) => p.team === team).map((p) => `
          <div class="mp-slot-row">
            <span><b>${escTxt(p.displayName)}</b>${p.isHost ? ' ★' : ''} <small style="color:#94a3b8;">(${escTxt(p.champId)})</small></span>
            <span class="${p.ready ? 'mp-tag-rdy' : 'mp-tag-wait'}">${p.ready ? 'READY' : 'WAITING'}</span>
          </div>`).join('') || '<div class="mp-empty">Open (AI fill)</div>';
        const bEl = document.getElementById('mp-roster-blue'); if (bEl) bEl.innerHTML = renderTeam('blue');
        const rEl = document.getElementById('mp-roster-red'); if (rEl) rEl.innerHTML = renderTeam('red');
        const startBtn = document.getElementById('mp-start-btn');
        if (startBtn) startBtn.classList.toggle('hidden', mp.room.hostId !== mp.clientId);
      } else {
        roomView?.classList.add('hidden'); browseView?.classList.remove('hidden');
        const listEl = document.getElementById('mp-rooms-list');
        if (listEl) {
          const rows = mp.roomList || [];
          listEl.innerHTML = rows.length
            ? rows.map((r) => `<div class="mp-room-item"><span><b>${escTxt(r.roomCode)}</b> &bull; ${escTxt(r.hostName)} (${r.playerCount}/${r.maxPlayers})</span><button type="button" class="mp-btn-teal" data-join-code="${escTxt(r.roomCode)}">JOIN</button></div>`).join('')
            : '<div class="mp-empty">No open rooms yet — create one to invite friends!</div>';
          listEl.querySelectorAll('[data-join-code]').forEach((b) => b.addEventListener('click', () => window.ShiestyMP.joinRoom(b.dataset.joinCode, { champId: selectedChampId, lane: selectedRole })));
        }
      }
    }

    async function renderFriendsUI() {
      const fEl = document.getElementById('acct-friends-list');
      if (!fEl || !window.ShiestySupabase) return;
      const list = await window.ShiestySupabase.listFriends();
      fEl.innerHTML = list.length
        ? list.map((f) => {
            const canAccept = f.status === 'pending' && f.direction === 'incoming';
            const canInvite = f.status === 'accepted';
            const stTxt = f.status === 'accepted' ? escTxt(f.rank_tier || '') : (canAccept ? 'INCOMING REQUEST' : 'PENDING');
            return `<div class="acct-fr-row">
              <div><b>${escTxt(f.display_name)}</b><div style="font-size:0.62rem;color:#94a3b8;">${stTxt}</div></div>
              <div class="acct-fr-btns">
                ${canAccept ? `<button type="button" class="acct-fr-btn ok" data-fr-acc="${escTxt(f.friendshipId)}">ACCEPT</button>` : ''}
                ${canInvite ? `<button type="button" class="acct-fr-btn" data-fr-inv="${escTxt(f.display_name)}">INVITE</button>` : ''}
                <button type="button" class="acct-fr-btn rm" data-fr-rm="${escTxt(f.friendshipId)}">&times;</button>
              </div>
            </div>`;
          }).join('')
        : '<div class="mp-empty">No friends added yet — add friends by Display Name!</div>';
      fEl.querySelectorAll('[data-fr-acc]').forEach((b) => b.addEventListener('click', async () => { await window.ShiestySupabase.acceptFriend(b.dataset.frAcc); renderFriendsUI(); }));
      fEl.querySelectorAll('[data-fr-rm]').forEach((b) => b.addEventListener('click', async () => { await window.ShiestySupabase.removeFriend(b.dataset.frRm); renderFriendsUI(); }));
      fEl.querySelectorAll('[data-fr-inv]').forEach((b) => b.addEventListener('click', () => {
        if (!window.ShiestyMP?.getState().room) window.ShiestyMP?.createRoom({ champId: selectedChampId, lane: selectedRole, mode: selectedRole });
        setTimeout(() => {
          const url = window.ShiestyMP?.getInviteUrl() || location.href;
          try { navigator.clipboard?.writeText(url); } catch (_) {}
          const fm = document.getElementById('friend-msg');
          if (fm) fm.textContent = `Room invite link copied for ${b.dataset.frInv}!`;
        }, 250);
      }));
    }

    async function renderAccountUI() {
      const sb = window.ShiestySupabase ? window.ShiestySupabase.getState() : { configured: false, profile: { display_name: 'Warden', elo_rating: 1200, peak_elo: 1200, wins: 0, losses: 0, total_kills: 0, total_deaths: 0, total_assists: 0, total_cs: 0, mvp_count: 0, isGuest: true }, rank: { label: 'BRONZE GUARDIAN III', shortLabel: 'GUARDIAN III', division: 'III', color: '#cd8c52', progressPct: 50 } };
      const rk = sb.rank || { label: 'BRONZE GUARDIAN III', shortLabel: 'GUARDIAN III', division: 'III', color: '#cd8c52', progressPct: 50 };
      const p = sb.profile || {};
      const acctBtn = document.getElementById('account-btn');
      if (acctBtn) acctBtn.textContent = `${rk.shortLabel} • ${p.elo_rating || 1200}`;
      const nmEl = document.getElementById('acct-display-name'); if (nmEl) nmEl.textContent = sb.displayName || 'Warden';
      const rlEl = document.getElementById('acct-rank-label'); if (rlEl) { rlEl.textContent = rk.label; rlEl.style.color = rk.color; }
      const badgeEl = document.getElementById('acct-medal-badge');
      if (badgeEl) { badgeEl.textContent = rk.division || '★'; badgeEl.style.background = `linear-gradient(145deg, ${rk.color}, #1e293b)`; }
      const fillEl = document.getElementById('acct-mmr-fill');
      if (fillEl) { fillEl.style.width = `${rk.progressPct || 0}%`; fillEl.style.background = `linear-gradient(90deg, ${rk.color}, #fef08a)`; }
      const metaEl = document.getElementById('acct-stats-line');
      if (metaEl) metaEl.textContent = `${p.elo_rating || 1200} MMR • Peak ${p.peak_elo || p.elo_rating || 1200} • ${p.wins || 0}W/${p.losses || 0}L • ${sb.user ? 'Ranked' : 'Guest'}`;
      const cLine = document.getElementById('acct-combat-line');
      const kda = (((p.total_kills || 0) + (p.total_assists || 0)) / Math.max(1, p.total_deaths || 0)).toFixed(2);
      if (cLine) cLine.textContent = `KDA ${kda} • ${p.total_cs || 0} CS • ${p.mvp_count || 0} MVPs`;
      const subEl = document.getElementById('acct-sub');
      if (subEl) subEl.textContent = sb.configured ? 'Connected to Supabase (shiesty-moba)' : 'Offline Guest Mode';
      document.getElementById('acct-auth-box')?.classList.toggle('hidden', Boolean(sb.user) || !sb.configured);
      document.getElementById('acct-signout-btn')?.classList.toggle('hidden', !sb.user);
      const lbEl = document.getElementById('acct-leaderboard');
      if (lbEl && window.ShiestySupabase) {
        const rows = await window.ShiestySupabase.fetchLeaderboard(10);
        lbEl.innerHTML = rows.length
          ? rows.map((row, i) => {
              const rr = window.ShiestySupabase.computeRank(row.elo_rating || 1200);
              return `<div class="acct-lb-row medal${i === 0 ? ' top1' : ''}"><span>#${i + 1}</span><b>${escTxt(row.display_name)}</b><span class="tier" style="color:${rr.color}">${escTxt(rr.shortLabel)}</span><span class="elo">${row.elo_rating}</span><span class="wl">${row.wins}W/${row.losses}L</span></div>`;
            }).join('')
          : '<div class="mp-empty">No ranked matches yet — play a match to claim #1!</div>';
      }
      renderFriendsUI();
    }

    if (window.ShiestySupabase) {
      window.ShiestySupabase.onChange(renderAccountUI);
      window.ShiestySupabase.init().then(renderAccountUI);
    }
    if (window.ShiestyMP) {
      window.ShiestyMP.on('onConnection', renderMPUI);
      window.ShiestyMP.on('onRoomState', renderMPUI);
      window.ShiestyMP.on('onRoomList', renderMPUI);
      window.ShiestyMP.on('onError', (msg) => {
        const el = document.getElementById('mp-error-line');
        if (el) { el.textContent = msg; el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 4200); }
      });
      window.ShiestyMP.on('onMatchStart', (msg) => {
        mpModal?.classList.add('hidden');
        const st = window.ShiestyMP.getState();
        startMatchNow({ ...msg, clientId: st.clientId });
      });
      window.ShiestyMP.on('onPeerHero', (msg) => { if (msg?.from && msg?.hero) peerHeroTargets.set(msg.from, msg.hero); });
      window.ShiestyMP.on('onPeerEvent', (msg) => {
        const ev = msg?.event;
        if (!ev || !running || !activeMP) return;
        if (ev.kind === 'dmg_peer' && ev.to === activeMP.clientId && player && player.respawn <= 0) {
          const attacker = champions.find((c) => c.remoteClientId === msg.from) || null;
          const netDmg = Math.max(1, Math.min(2500, Math.round(Number(ev.dmg) || 0)));
          if (netDmg > 0) dealDamage(attacker, player, netDmg, Boolean(ev.isAbility), { fromNet: true, isRawNet: true });
        } else if (ev.kind === 'cast' && ev.slot) {
          const peer = champions.find((c) => c.remoteClientId === msg.from);
          if (peer && peer.respawn <= 0) {
            if (['q', 'w', 'e', 'r'].includes(ev.slot)) {
              if (ev.slot === 'r' && peer.lvl < 6) peer.lvl = 6;
              if (peer.abRank && peer.abRank[ev.slot] === 0) peer.abRank[ev.slot] = 1;
            }
            if (peer.cds) peer.cds[ev.slot] = 0;
            castAbility(peer, ev.slot, Number(ev.tx) || peer.x, Number(ev.ty) || peer.y, { fromNet: true });
          }
        }
      });
      window.ShiestyMP.on('onWorldState', (msg) => {
        const w = msg?.world;
        if (!w || !running) return;
        if (typeof w.t === 'number' && w.t >= 0 && Math.abs(w.t - time) > 0.75) time = w.t;
        if (typeof w.bk === 'number') blueKills = w.bk;
        if (typeof w.rk === 'number') redKills = w.rk;
        if (Array.isArray(w.tur)) w.tur.forEach((hp, i) => { if (turrets[i] && typeof hp === 'number') turrets[i].hp = hp; });
        if (Array.isArray(w.cor)) w.cor.forEach((hp, i) => { if (cores[i] && typeof hp === 'number') cores[i].hp = hp; });
      });
      window.ShiestyMP.on('onPeerLeft', (msg) => {
        const peer = champions.find((c) => c.remoteClientId === msg?.id);
        if (peer) peer.remoteClientId = null; // Seamless Adaptive AI takeover!
        peerHeroTargets.delete(msg?.id);
      });
      window.ShiestyMP.on('onHostMigrated', (msg) => { if (activeMP) activeMP.hostId = msg.hostId; });
      window.ShiestyMP.connect();
    }

    document.getElementById('mp-lobby-btn')?.addEventListener('click', () => { renderMPUI(); window.ShiestyMP?.listRooms(); mpModal?.classList.remove('hidden'); });
    document.getElementById('mp-close-btn')?.addEventListener('click', () => mpModal?.classList.add('hidden'));
    document.getElementById('mp-refresh-btn')?.addEventListener('click', () => window.ShiestyMP?.listRooms());
    document.getElementById('mp-create-btn')?.addEventListener('click', () => window.ShiestyMP?.createRoom({ champId: selectedChampId, lane: selectedRole, mode: selectedRole }));
    document.getElementById('mp-join-btn')?.addEventListener('click', () => {
      const code = document.getElementById('mp-code-input')?.value || '';
      window.ShiestyMP?.joinRoom(code, { champId: selectedChampId, lane: selectedRole });
    });
    document.getElementById('mp-copy-btn')?.addEventListener('click', () => {
      const url = window.ShiestyMP?.getInviteUrl() || location.href;
      try { navigator.clipboard?.writeText(url); } catch (_) {}
      const btn = document.getElementById('mp-copy-btn');
      if (btn) { btn.textContent = 'COPIED!'; setTimeout(() => { btn.textContent = 'COPY INVITE LINK'; }, 1600); }
    });
    document.getElementById('mp-swap-team-btn')?.addEventListener('click', () => {
      const r = window.ShiestyMP?.getState().room;
      const me = r?.players?.find((p) => p.id === window.ShiestyMP.getState().clientId);
      if (me) window.ShiestyMP.updateSlot({ team: me.team === 'blue' ? 'red' : 'blue' });
    });
    document.getElementById('mp-ready-btn')?.addEventListener('click', () => {
      const r = window.ShiestyMP?.getState().room;
      const me = r?.players?.find((p) => p.id === window.ShiestyMP.getState().clientId);
      if (me) window.ShiestyMP.updateSlot({ ready: !me.ready, champId: selectedChampId, lane: selectedRole });
    });
    document.getElementById('mp-leave-btn')?.addEventListener('click', () => window.ShiestyMP?.leaveRoom());
    document.getElementById('mp-start-btn')?.addEventListener('click', () => window.ShiestyMP?.startMatch());

    document.getElementById('account-btn')?.addEventListener('click', () => { renderAccountUI(); acctModal?.classList.remove('hidden'); });
    document.getElementById('acct-close-btn')?.addEventListener('click', () => acctModal?.classList.add('hidden'));
    const acctMsg = (t) => { const el = document.getElementById('acct-msg'); if (el) el.textContent = t; };
    document.getElementById('acct-save-name-btn')?.addEventListener('click', async () => {
      const name = document.getElementById('acct-name-input')?.value || '';
      const res = await window.ShiestySupabase?.updateDisplayName(name);
      acctMsg(res?.ok ? 'Display name saved!' : (res?.error || 'Could not save name.'));
    });
    document.getElementById('acct-signin-btn')?.addEventListener('click', async () => {
      const res = await window.ShiestySupabase?.signIn(document.getElementById('acct-email-input')?.value, document.getElementById('acct-pass-input')?.value);
      acctMsg(res?.ok ? 'Signed in!' : (res?.error || 'Sign-in failed.'));
    });
    document.getElementById('acct-signup-btn')?.addEventListener('click', async () => {
      const res = await window.ShiestySupabase?.signUp(document.getElementById('acct-email-input')?.value, document.getElementById('acct-pass-input')?.value, document.getElementById('acct-name-input')?.value);
      acctMsg(res?.ok ? (res.needsConfirm ? 'Account created — check email to confirm!' : 'Account created & signed in!') : (res?.error || 'Sign-up failed.'));
    });
    document.getElementById('acct-signout-btn')?.addEventListener('click', async () => {
      await window.ShiestySupabase?.signOut();
      acctMsg('Signed out.');
    });
    document.getElementById('acct-tab-lb')?.addEventListener('click', () => {
      document.getElementById('acct-tab-lb')?.classList.add('active');
      document.getElementById('acct-tab-friends')?.classList.remove('active');
      document.getElementById('acct-lb-pane')?.classList.remove('hidden');
      document.getElementById('acct-friends-pane')?.classList.add('hidden');
    });
    document.getElementById('acct-tab-friends')?.addEventListener('click', () => {
      document.getElementById('acct-tab-friends')?.classList.add('active');
      document.getElementById('acct-tab-lb')?.classList.remove('active');
      document.getElementById('acct-friends-pane')?.classList.remove('hidden');
      document.getElementById('acct-lb-pane')?.classList.add('hidden');
      renderFriendsUI();
    });
    document.getElementById('friend-add-btn')?.addEventListener('click', async () => {
      const inp = document.getElementById('friend-add-input');
      const fm = document.getElementById('friend-msg');
      const res = await window.ShiestySupabase?.addFriendByName(inp?.value || '');
      if (res?.ok) {
        if (inp) inp.value = '';
        if (fm) fm.textContent = res.localOnly ? 'Added locally (sign in to sync cross-device)!' : 'Friend request sent!';
        renderFriendsUI();
      } else if (fm) {
        fm.textContent = res?.error || 'Could not add friend.';
      }
    });

    const urlRoom = new URLSearchParams(window.location.search).get('room');
    if (urlRoom) {
      const inp = document.getElementById('mp-code-input');
      if (inp) inp.value = urlRoom.toUpperCase();
      mpModal?.classList.remove('hidden');
      setTimeout(() => window.ShiestyMP?.joinRoom(urlRoom, { champId: selectedChampId, lane: selectedRole }), 600);
    }
  })();
})();
