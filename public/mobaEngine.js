// INKBRAWL — Authentic League-of-Legends Core Mechanics Blueprint Framework
// Reusable, pure systems module attached to window.MobaEngine:
//   1. Exact LoL Armor / Magic Resist mitigation & anti-early-one-shot cap
//   2. Per-projectile piercing HitSet + multi-projectile volley diminishing returns
//   3. Skillshot Aim-Assist, velocity lead, range clamp & end-of-flight lollipopping
//   4. Tenacity CC duration reduction (stuns / slows)
//   5. Impassable Deep River Water geometry, Bank Pushout & Bridge Pathfinding
//   6. Non-blocking 7-Step Interactive Match Guide / Tutorial state machine

window.MobaEngine = (() => {
  const WORLD_W = 6400;
  const WORLD_H = 3600;
  const RIVER_X = 3200;
  const RIVER_HALF_W = 118; // Deep water spans x in [3082, 3318]
  const TOP_Y = 560;
  const BOT_Y = 3040;
  const MID_Y = 1800;
  const LEVIATHAN_Y = 1140; // Upper River Grand Raid Sanctuary (1,340u away from Skywyrm!)
  const WYRM_Y = 2480;      // Lower River Solaris Skywyrm Pit

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // ============================================================================
  // 1. LEAGUE ARMOR / MAGIC RESIST MITIGATION & DAMAGE SCALING
  // ============================================================================
  function getChampionDefenses(c) {
    if (!c || !c.def) return { armor: 0, mr: 0 };
    const lvl = c.lvl || 1;
    const isTank = c.def.id === 'abu' || c.def.id === 'uncle_lu' || c.def.id === 'demon';
    return {
      armor: (isTank ? 42 : 34) + (lvl - 1) * (isTank ? 4.4 : 3.6) + (c.bonusArmor || 0),
      mr: (isTank ? 36 : 30) + (lvl - 1) * 2.0 + (c.bonusMr || 0)
    };
  }

  function computeDamage(attacker, target, rawAmount, dmgType = 'physical', opts = {}) {
    const isChampTarget = Boolean(target && target.def);
    let resist = 0;
    if (isChampTarget && dmgType !== 'true') {
      const defs = getChampionDefenses(target);
      resist = dmgType === 'magic' ? defs.mr : defs.armor;
      // Armor / Magic Penetration scaling (Orrery, Usurper's Laurel!)
      const pen = dmgType === 'magic' ? (attacker?.magicPen || 0) : (attacker?.armorPen || 0);
      resist = Math.max(0, resist * (1 - Math.min(0.55, pen)));
    }
    // Exact League mitigation curve: 100 / (100 + resist)
    let mit = 100 / (100 + Math.max(0, resist));

    // Extra item/spell percentage damage reduction (e.g., Ironwill Treads, Oathkeeper's Heart, Spiritwarden Mantle)
    const extraRed = Math.min(0.45, target?.dmgReduction || 0);
    const spellRed = dmgType === 'magic' ? Math.min(0.35, target?.spellDmgReduction || 0) : 0;
    const colossusRed = (target?.ascendTimer > 0 && target?.ascendRole === 'top') ? 0.72 : 1.0;
    mit *= (1 - extraRed) * (1 - spellRed) * colossusRed;

    const itemTypeMult = opts.isAbility
      ? (1 + (attacker?.abilityBonusMult || 0))
      : (1 + (attacker?.autoBonusMult || 0));
    const baronMult = attacker?.baronBuff > 0 ? 1.35 : 1.0;
    const waterMult = (attacker?.onWater && attacker?.canWalkWater) ? 1.10 : 1.0;
    const highGroundMult = (attacker?.def && (attacker.z || 0) >= ((target?.z || 0) + 14)) ? 1.12 : 1.0;
    const execMult = (attacker?.execLowHpBonus > 0 && target.maxHp > 0 && (target.hp / target.maxHp) < 0.40)
      ? (1 + attacker.execLowHpBonus)
      : 1.0;
    const comeback = opts.comebackMult || 1.0;
    const coreDragonGuard = opts.coreDragonGuard || 1.0;
    const critMult = opts.isCrit ? 1.75 : 1.0;
    const monsterMult = 1.0; // Open universal jungle: zero role-exclusive passive damage bonus!
    const siegeMult = (target?.range && !target?.def || opts.isCoreTarget)
      ? (attacker?.ascendTimer > 0 && attacker?.ascendRole === 'top' ? 1.80 : 1.0)
      : 1.0;

    let dmg = opts.isBurnTick
      ? rawAmount * mit
      : rawAmount * (attacker?.dmgMult || 1) * itemTypeMult * execMult * baronMult * waterMult * highGroundMult * critMult * monsterMult * siegeMult * comeback * (opts.comboMult || 1.0) * (opts.counterMult || 1.0) * mit * coreDragonGuard;

    // Early/Mid-game Anti-One-Shot Ceiling (unchained hits stay fair; TRUE 3+ combo finishers bypass cap!)
    if (isChampTarget && !opts.isUlt && !opts.isBurnTick && !opts.isTurret && !opts.isComboFinisher) {
      const matchTime = opts.matchTime || 0;
      const baseCap = matchTime < 300 ? 0.24 : (matchTime < 540 ? 0.34 : 0.48);
      const capFrac = (opts.comboStage >= 2) ? Math.max(baseCap, 0.42) : baseCap;
      const capDmg = Math.max(85, target.maxHp * capFrac);
      if (dmg > capDmg) dmg = capDmg;
    }

    return Math.max(1, Math.round(dmg));
  }

  // ============================================================================
  // 1B. HADES/SUPERVIVE ABILITY COMBO CHAIN EVALUATOR (EARNED 1-SHOT POTENTIAL!)
  // ============================================================================
  function evaluateComboHit(attacker, target, slot, nowSec = 0) {
    if (!attacker || !target || !slot) return { stage: 1, mult: 1.0, bonusPctHp: 0, label: null, nextKey: null, isFinisher: false };
    const route = (attacker.def && attacker.def.comboRoute) || ['q', 'w', 'e', 'r'];
    const windowSec = 2.8;
    const prev = target.comboState;
    let steps;
    if (prev && prev.ownerId === attacker.id && nowSec <= prev.expiresAt) {
      steps = [...prev.steps];
      if (!steps.includes(slot)) steps.push(slot);
    } else {
      steps = [slot];
    }
    const count = steps.length;
    const onRoute = count >= 2 && steps[0] === route[0] && steps[1] === route[1];
    let stage = 1, mult = 1.0, bonusPctHp = 0, label = null, isFinisher = false, flatTrueBonus = 0;

    if (attacker.def && attacker.def.id === 'sprite626' && steps.join('') === 'qwer') {
      stage = 4; mult = 1.0; flatTrueBonus = 626; label = '626% GRANDPA BONK!!'; isFinisher = true;
    } else if (count === 2) {
      stage = 2; mult = onRoute ? 1.46 : 1.38; bonusPctHp = 0.04; label = onRoute ? '2× ROUTE LINK!' : '2× COMBO LINK!';
    } else if (count === 3) {
      stage = 3; mult = onRoute ? 1.84 : 1.74; bonusPctHp = 0.14; label = '3× COMBO FINISHER!'; isFinisher = true;
    } else if (count >= 4) {
      stage = 4; mult = 2.15; bonusPctHp = 0.22; label = 'FULL-KIT EXECUTION!'; isFinisher = true;
    }
    const nextKey = route.find((k) => !steps.includes(k)) || null;
    target.comboState = {
      ownerId: attacker.id,
      ownerName: attacker.def ? attacker.def.name : '',
      steps,
      count,
      stage,
      lastTime: nowSec,
      expiresAt: nowSec + windowSec,
      nextKey
    };
    return { stage, mult, bonusPctHp, flatTrueBonus, label, isFinisher, nextKey, steps };
  }

  // ============================================================================
  // 1C. LEVEL-SCALED CANOPY TREE-HOPPING PARKOUR (3 -> 5 -> 8 -> UNLIMITED!)
  // ============================================================================
  function getMaxParkourChain(lvl = 1, hasSkyhopper = false) {
    let base = 3;
    if (lvl >= 13) return Infinity;
    if (lvl >= 9) base = 8;
    else if (lvl >= 5) base = 5;
    return hasSkyhopper ? base + 2 : base;
  }

  function findNextParkourPerch(caster, aimX, aimY, trees, walls, rocks, turrets, lastPerchKey, extraProps = null) {
    if (!caster) return null;
    const MAX_REACH = 430;
    const hasExplicitAim = aimX !== undefined && aimY !== undefined;
    const rawAimX = hasExplicitAim ? aimX : (caster.x + Math.cos(caster.angle || 0) * 220);
    const rawAimY = hasExplicitAim ? aimY : (caster.y + Math.sin(caster.angle || 0) * 220);
    const dxAim = rawAimX - caster.x;
    const dyAim = rawAimY - caster.y;
    const aimLen = Math.hypot(dxAim, dyAim);
    const ax = aimLen > 6 ? dxAim / aimLen : Math.cos(caster.angle || 0);
    const ay = aimLen > 6 ? dyAim / aimLen : Math.sin(caster.angle || 0);
    const clampAimX = caster.x + ax * Math.min(aimLen, MAX_REACH);
    const clampAimY = caster.y + ay * Math.min(aimLen, MAX_REACH);
    const canCrossRiver = Boolean(caster.canWalkWater || (caster.ascendRole === 'jungle' && caster.ascendTimer > 0));

    let best = null;
    let bestScore = Infinity;
    const consider = (key, px, py, zTop, kind) => {
      if (key === lastPerchKey) return;
      const vx = px - caster.x, vy = py - caster.y;
      const d = Math.hypot(vx, vy);
      if (d < 14 || d > MAX_REACH) return;
      const directCursor = Math.hypot(px - rawAimX, py - rawAimY);
      const hoveredDirectly = hasExplicitAim && directCursor <= 96;
      const dot = (vx / d) * ax + (vy / d) * ay;
      if (!hoveredDirectly && dot < 0.15 && d > 175) return;
      if (!canCrossRiver && (isInDeepWater(px, py) || isInDeepWater((caster.x + px) * 0.5, (caster.y + py) * 0.5))) return;
      const distCursor = Math.hypot(px - clampAimX, py - clampAimY);
      const score = hoveredDirectly
        ? (directCursor * 0.55 + d * 0.12 - 140)
        : (distCursor * 0.72 + d * 0.28 - (kind === 'tree' || kind === 'turret' ? 6 : 0));
      if (score < bestScore) {
        bestScore = score;
        best = { key, x: px, y: py, zTop, kind };
      }
    };

    if (trees) {
      for (let i = 0; i < trees.length; i++) {
        const tr = trees[i];
        if (tr.state && tr.state !== 'standing') continue;
        consider(`tree_${tr.id !== undefined ? tr.id : i}`, tr.x, tr.y, tr.zTop || 68, 'tree');
      }
    }
    if (walls) {
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if ((caster.groundZ || 0) >= 38 && caster.x >= w.x - 28 && caster.x <= w.x + w.w + 28 && caster.y >= w.y - 28 && caster.y <= w.y + w.h + 28) continue;
        const cx = clamp(caster.x + ax * 160, w.x + 30, w.x + w.w - 30);
        const cy = clamp(caster.y + ay * 160, w.y + 30, w.y + w.h - 30);
        const cliffZ = Math.max(24, Math.round(sampleHillHeightWorld(cx, cy, walls)));
        consider(`wall_${i}`, cx, cy, cliffZ, 'cliff');
      }
    }
    if (rocks) {
      for (let i = 0; i < rocks.length; i++) {
        const rk = rocks[i];
        consider(`rock_${i}`, rk.x, rk.y, rk.zTop || 24, 'rock');
      }
    }
    if (turrets) {
      for (let i = 0; i < turrets.length; i++) {
        const t = turrets[i];
        if (t && t.hp > 0) consider(`turret_${i}`, t.x, t.y, 98, 'turret');
      }
    }
    if (extraProps) {
      for (let i = 0; i < extraProps.length; i++) {
        const pr = extraProps[i];
        if (!pr) continue;
        consider(pr.key || `prop_${i}`, pr.x, pr.y, pr.zTop || 30, pr.kind || 'prop');
      }
    }
    return best;
  }

  // ============================================================================
  // 2. PIERCING HIT-SET & MULTI-PROJECTILE VOLLEY GUARD (FIXES ONE-SHOT BUG!)
  // ============================================================================
  function canProjectileHit(proj, target) {
    if (!target || target.hp <= 0 || target.respawn > 0) return false;
    if (!proj.hitSet) proj.hitSet = new Set();
    if (proj.hitSet.has(target)) return false;
    proj.hitSet.add(target);
    return true;
  }

  function getVolleyMultiplier(proj, target) {
    if (!proj.volleyHits) return 1.0;
    const count = (proj.volleyHits.get(target) || 0) + 1;
    proj.volleyHits.set(target, count);
    if (count === 1) return 1.0;
    if (count === 2) return 0.16;
    return 0.10;
  }

  function getLollipopRadius(proj) {
    const base = proj.r || 12;
    const maxL = proj.maxLife || proj.life || 0.7;
    return (proj.life <= maxL * 0.18) ? base * 1.25 : base;
  }

  // ============================================================================
  // 3. LEAGUE SKILLSHOT AIM-ASSIST, VELOCITY LEAD & RANGE CLAMP
  // ============================================================================
  function resolveSkillshotAim(caster, cursorX, cursorY, maxRange, enemies, magnetRadius = 92) {
    let best = null;
    let bestScore = magnetRadius;
    for (const e of (enemies || [])) {
      if (!e || e.hp <= 0 || e.respawn > 0) continue;
      if (!e.def && !e.isBoss && !e.isGuardianDragon && !e.buffType) continue;
      const d = Math.hypot(e.x - cursorX, e.y - cursorY);
      const priority = e.def ? d * 0.82 : d;
      if (d <= magnetRadius && priority < bestScore) {
        bestScore = priority;
        best = e;
      }
    }
    let tx = cursorX;
    let ty = cursorY;
    let leadX = tx, leadY = ty;
    if (best) {
      // Silky Hades/Supervive velocity lead for crisp pre-hit tracking!
      let vx = 0, vy = 0;
      if (best.trail && best.trail.length >= 2) {
        vx = (best.trail[0].x - best.trail[1].x) * 60;
        vy = (best.trail[0].y - best.trail[1].y) * 60;
      }
      tx = best.x + clamp(vx * 0.095, -52, 52);
      ty = best.y + clamp(vy * 0.095, -52, 52);
      leadX = tx; leadY = ty;
    }
    if (maxRange && maxRange > 0) {
      const dx = tx - caster.x;
      const dy = ty - caster.y;
      const d = Math.hypot(dx, dy);
      if (d > maxRange) {
        tx = caster.x + (dx / d) * maxRange;
        ty = caster.y + (dy / d) * maxRange;
      }
    }
    const ang = Math.atan2(ty - caster.y, tx - caster.x);
    return { tx, ty, angle: ang, snapped: Boolean(best), target: best, leadX, leadY };
  }

  // ============================================================================
  // 4. TWO-CC SYSTEM (STUN & TRAPPED) + TENACITY REDUCTION
  // ============================================================================
  function applyCC(target, type, baseDur) {
    if (!target || !target.def || baseDur <= 0) return;
    // Titan Colossus Endgame Ascension is immune to Stun & Trapped!
    if (target.ascendTimer > 0 && target.ascendRole === 'top') return;
    const ten = clamp(target.tenacity || 0, 0, 0.65);
    const dur = baseDur * (1 - ten);
    if (type === 'stun') target.stun = Math.max(target.stun || 0, dur);
    else if (type === 'trapped' || type === 'root') target.trapped = Math.max(target.trapped || 0, dur);
    else if (type === 'slow') target.trapped = Math.max(target.trapped || 0, dur * 0.55);
  }

  // ============================================================================
  // 5. IMPASSABLE DEEP RIVER WATER & BRIDGE PATHFINDING
  // ============================================================================
  function isOnDryRiverStructure(x, y) {
    if (Math.abs(y - TOP_Y) <= 132) return true; // Top Arched Stone Bridge
    if (Math.abs(y - BOT_Y) <= 132) return true; // Bot Arched Stone Bridge
    if (Math.hypot(x - RIVER_X, y - LEVIATHAN_Y) <= 232) return true; // Upper River Void Leviathan Sanctuary
    if (Math.hypot(x - RIVER_X, y - WYRM_Y) <= 204) return true;      // Lower River Solaris Skywyrm Pit
    return false;
  }

  // Shared sinuous river centerline matching env2027.js terrain carving & water shader 1:1!
  // Fades smoothly to 0 at Top/Bot bridges (560/3040) and Boss pits (1140/2480) so masonry stays dead-center!
  function riverCenterX(yWorld) {
    const wz = yWorld * 0.1;
    const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const mTop = smoothstep(14, 34, Math.abs(wz - 56));
    const mBot = smoothstep(14, 34, Math.abs(wz - 304));
    const mLev = smoothstep(20, 42, Math.abs(wz - 114));
    const mWyrm = smoothstep(20, 42, Math.abs(wz - 248));
    const mask = mTop * mBot * mLev * mWyrm;
    return WORLD_W * 0.5 + (Math.sin(wz * 0.017) * 52.0 + Math.cos(wz * 0.031) * 24.0) * mask;
  }

  function isInDeepWater(x, y) {
    if (Math.abs(x - riverCenterX(y)) >= RIVER_HALF_W) return false;
    return !isOnDryRiverStructure(x, y);
  }

  function pushOutOfRiver(ent, r = 22) {
    // Deep River blocks walking & jumping unless Tidewalker Greaves OR Dragon Rider Ascension is active!
    if (!ent || ent.canWalkWater || (ent.ascendTimer > 0 && ent.ascendRole === 'jungle')) return false;
    if (!isInDeepWater(ent.x, ent.y)) return false;
    const rcx = riverCenterX(ent.y);
    if (ent.x < rcx) ent.x = rcx - RIVER_HALF_W - r * 0.65;
    else ent.x = rcx + RIVER_HALF_W + r * 0.65;
    return true;
  }

  function getBridgeWaypoint(fromX, fromY, toX, toY) {
    const leftEdge = RIVER_X - RIVER_HALF_W - 20;
    const rightEdge = RIVER_X + RIVER_HALF_W + 20;
    const crossesLeftToRight = fromX < leftEdge && toX > rightEdge;
    const crossesRightToLeft = fromX > rightEdge && toX < leftEdge;
    if (!crossesLeftToRight && !crossesRightToLeft) return null;
    const distTop = Math.abs(fromY - TOP_Y) + Math.abs(toY - TOP_Y);
    const distBot = Math.abs(fromY - BOT_Y) + Math.abs(toY - BOT_Y);
    return { x: RIVER_X, y: distTop <= distBot ? TOP_Y : BOT_Y };
  }

  // ============================================================================
  // 6. 7-STEP NON-BLOCKING INTERACTIVE MATCH GUIDE & 3D WAYPOINT
  // ============================================================================
  function createGuideState() {
    return {
      stepIdx: 0,
      completed: new Set(),
      airSpellDone: false,
      enteredLane: false,
      dismissed: false
    };
  }

  const GUIDE_STEPS = [
    {
      id: 'skill_q',
      title: 'Unlock First Ability',
      hint: 'Click the golden + above Q or press Ctrl+Q',
      reward: 50,
      check: (p) => (p.abRank.q + p.abRank.w + p.abRank.e + p.abRank.r) >= 1,
      waypoint: () => null
    },
    {
      id: 'buy_starter',
      title: 'Gear Up at Armory',
      hint: 'Press B to open Ironforge Armory & buy a Starter or Boots',
      reward: 60,
      check: (p) => p.inventory.length >= 1,
      waypoint: (p) => ({ x: 420, y: p.lane || TOP_Y, label: 'PRESS [B] SHOP', color: '#ffd700' })
    },
    {
      id: 'reach_lane',
      title: 'March to Lane Front',
      hint: 'Follow the golden arrow on your feet to meet the minion wave',
      reward: 50,
      check: (p, _ctx, gs) => {
        if (p.roleTag === 'jungle' ? p.x >= 1200 : p.x >= 1850) gs.enteredLane = true;
        return gs.enteredLane;
      },
      waypoint: (p) => ({ x: p.roleTag === 'jungle' ? 1640 : 2500, y: p.roleTag === 'jungle' ? 1260 : (p.lane || TOP_Y), label: 'LANE FRONT', color: '#fde047' })
    },
    {
      id: 'farm_cs',
      title: 'Last-Hit 3 Enemies (CS)',
      hint: 'Click gold-bordered low minions (LMB/A) to farm gold & XP',
      reward: 80,
      check: (p) => p.cs >= 3,
      waypoint: (p, ctx) => {
        const tgt = ctx.nearestEnemyMinion || { x: 2800, y: p.lane || TOP_Y };
        return { x: tgt.x, y: tgt.y, label: `CS ${p.cs}/3`, color: '#4ade80' };
      }
    },
    {
      id: 'parkour_air',
      title: 'Air Strike Combo!',
      hint: 'Press SPACE to jump, then cast Q/W/E mid-air (+15% DMG!)',
      reward: 75,
      check: (_p, _ctx, gs) => gs.airSpellDone,
      waypoint: (p, ctx) => {
        const foe = ctx.nearestEnemyChamp || { x: 3000, y: p.lane || TOP_Y };
        return { x: foe.x, y: foe.y, label: 'SPACE + Q/W/E', color: '#38bdf8' };
      }
    },
    {
      id: 'forge_boots',
      title: 'Upgrade Tier-2 Boots',
      hint: 'Open B → BOOTS: Tidewalker (River) or Skyhopper (2× Jump!)',
      reward: 100,
      check: (p) => p.inventory.some((it) => it.isTier2Boots),
      waypoint: (p) => ({ x: 3200, y: p.lane || TOP_Y, label: 'BOOTS [B]', color: '#22d3ee' })
    },
    {
      id: 'break_turret',
      title: 'Break Turret & Dragon',
      hint: 'Push Outer Turrets → Rally [G] for Wyrm (4:00) & Leviathan (10:00)',
      reward: 0,
      check: (_p, ctx) => ctx.blueSeals >= 2,
      waypoint: (p, ctx) => {
        if (ctx.activeBoss) return { x: ctx.activeBoss.x, y: ctx.activeBoss.y, label: ctx.activeBoss.name, color: '#c084fc' };
        if (ctx.nextRedTurret) return { x: ctx.nextRedTurret.x, y: ctx.nextRedTurret.y, label: 'PUSH TURRET', color: '#f97316' };
        if (ctx.redGuardian && ctx.redGuardian.respawn <= 0) return { x: ctx.redGuardian.x, y: ctx.redGuardian.y, label: 'SLAY GUARDIAN', color: '#ef4444' };
        return { x: WORLD_W - 260, y: MID_Y, label: 'ENEMY CORE', color: '#ef4444' };
      }
    }
  ];

  function updateGuideState(gs, player, ctx) {
    if (!gs || !player) return { step: null, completedCount: 0, total: GUIDE_STEPS.length, rewardGold: 0, justCompleted: null, waypoint: null };
    let justCompleted = null;
    let rewardGold = 0;
    while (gs.stepIdx < GUIDE_STEPS.length) {
      const cur = GUIDE_STEPS[gs.stepIdx];
      if (cur.check(player, ctx, gs)) {
        if (!gs.completed.has(cur.id)) {
          gs.completed.add(cur.id);
          justCompleted = cur;
          rewardGold += cur.reward || 0;
        }
        gs.stepIdx++;
      } else {
        break;
      }
    }
    const curStep = gs.stepIdx < GUIDE_STEPS.length ? GUIDE_STEPS[gs.stepIdx] : null;
    const wp = curStep && curStep.waypoint ? curStep.waypoint(player, ctx) : null;
    return {
      step: curStep,
      stepNumber: Math.min(GUIDE_STEPS.length, gs.stepIdx + 1),
      total: GUIDE_STEPS.length,
      doneAll: gs.stepIdx >= GUIDE_STEPS.length,
      justCompleted,
      rewardGold,
      waypoint: wp
    };
  }

  // ============================================================================
  // 7. PARKOUR TAKEDOWN COOLDOWN RESET (100% Refresh on Kill or 10s Assist)
  // ============================================================================
  function applyParkourTakedownReset(c) {
    if (!c || !c.cds) return false;
    const hadCd = (c.cds.parkour || 0) > 0 || (c.cds.jump || 0) > 0;
    c.cds.parkour = 0;
    c.cds.jump = 0;
    c.parkourChain = 0;
    c.parkourUsedThisChain = false;
    c.lastPerchKey = null;
    c.parkourResetFlash = 1.6;
    return hadCd || true;
  }

  // ============================================================================
  // 8. REAL-TIME LANE WAVE STATE ENGINE (Weighted Score, EMA Velocity & 1.75s Hysteresis)
  // ============================================================================
  function createLaneWaveTracker(laneY = TOP_Y) {
    return {
      laneY,
      stableState: 'NEUTRAL',
      candidateState: 'NEUTRAL',
      candidateTimer: 0,
      lastCentroidX: WORLD_W * 0.5,
      smoothVelocity: 0,
      allyWeight: 0,
      enemyWeight: 0,
      allyCount: 0,
      enemyCount: 0,
      laneProgress: 0.5,
      centroidX: WORLD_W * 0.5,
      inited: false
    };
  }

  function minionWeight(m) {
    const base = m.isSuper ? 3.5 : (m.type === 'cannon' ? 2.5 : (m.type === 'caster' ? 1.25 : 1.0));
    const hpRatio = m.maxHp > 0 ? clamp(m.hp / m.maxHp, 0, 1) : 1;
    return base * (0.4 + 0.6 * hpRatio);
  }

  function computeLaneWaveState(tracker, laneY, minions, turrets, playerTeam = 'blue', dt = 0.016, _nowSec = 0) {
    if (!tracker) return null;
    tracker.laneY = laneY;
    const isBlue = playerTeam === 'blue';
    let allyW = 0, enemyW = 0, allyC = 0, enemyC = 0;
    let sumX = 0, sumW = 0;

    for (let i = 0; i < (minions ? minions.length : 0); i++) {
      const m = minions[i];
      if (!m || m.hp <= 0 || Math.abs((m.laneY ?? m.y) - laneY) > 165) continue;
      const w = minionWeight(m);
      sumX += m.x * w;
      sumW += w;
      if (m.team === playerTeam) { allyW += w; allyC++; }
      else { enemyW += w; enemyC++; }
    }

    const totalC = allyC + enemyC;
    const centroidX = sumW > 0.01 ? (sumX / sumW) : WORLD_W * 0.5;
    const laneProgress = isBlue ? clamp(centroidX / WORLD_W, 0, 1) : clamp(1 - centroidX / WORLD_W, 0, 1);

    // 2.5s rolling EMA velocity along player's forward axis (+ = toward enemy base)
    if (!tracker.inited) {
      tracker.lastCentroidX = centroidX;
      tracker.inited = true;
    }
    const safeDt = Math.max(0.01, dt);
    const rawVel = ((centroidX - tracker.lastCentroidX) * (isBlue ? 1 : -1)) / safeDt;
    const emaAlpha = clamp(safeDt / 2.5, 0.02, 0.35);
    tracker.smoothVelocity = tracker.smoothVelocity * (1 - emaAlpha) + rawVel * emaAlpha;
    tracker.lastCentroidX = centroidX;
    tracker.centroidX = centroidX;
    tracker.laneProgress = laneProgress;
    tracker.allyWeight = allyW;
    tracker.enemyWeight = enemyW;
    tracker.allyCount = allyC;
    tracker.enemyCount = enemyC;

    // Nearest active outer/inner turret in this lane
    let allyTurret = null, enemyTurret = null;
    for (let i = 0; i < (turrets ? turrets.length : 0); i++) {
      const t = turrets[i];
      if (!t || t.hp <= 0 || Math.abs(t.lane - laneY) > 140) continue;
      if (t.team === playerTeam) {
        if (!allyTurret || (isBlue ? t.x > allyTurret.x : t.x < allyTurret.x)) allyTurret = t;
      } else {
        if (!enemyTurret || (isBlue ? t.x < enemyTurret.x : t.x > enemyTurret.x)) enemyTurret = t;
      }
    }

    const diff = allyW - enemyW;
    const absVel = Math.abs(tracker.smoothVelocity);
    const distAllyT = allyTurret ? Math.abs(centroidX - allyTurret.x) : 9999;
    const distEnemyT = enemyTurret ? Math.abs(centroidX - enemyTurret.x) : 9999;
    const tRangeA = (allyTurret ? allyTurret.range : 335) + 45;
    const tRangeE = (enemyTurret ? enemyTurret.range : 335) + 45;

    let rawState = 'NEUTRAL';
    if (totalC < 2) {
      rawState = 'NEUTRAL';
    } else if (distEnemyT <= tRangeE && allyW >= 2.0) {
      rawState = 'CRASHING_ENEMY';
    } else if (distAllyT <= tRangeA && enemyW >= 2.0) {
      rawState = 'CRASHING_ALLY';
    } else if (laneProgress < 0.39 && (-diff) >= 2.8 && absVel < 26 && allyC >= 1) {
      // Even-Minion Rule: holding near allied turret requires ~3+ caster-eq enemy weight
      rawState = 'FROZEN_ALLY';
    } else if (laneProgress > 0.61 && diff >= 2.8 && absVel < 26 && enemyC >= 1) {
      rawState = 'FROZEN_ENEMY';
    } else if (diff > 3.5 || (diff > 2.2 && tracker.smoothVelocity > 36)) {
      rawState = 'FAST_PUSH_ALLY';
    } else if (diff < -3.5 || (diff < -2.2 && tracker.smoothVelocity < -36)) {
      rawState = 'FAST_PUSH_ENEMY';
    } else if (diff >= 1.0) {
      rawState = 'SLOW_PUSH_ALLY';
    } else if (diff <= -1.0) {
      rawState = 'SLOW_PUSH_ENEMY';
    } else if (laneProgress >= 0.44 && laneProgress <= 0.56) {
      rawState = 'NEUTRAL';
    } else {
      rawState = 'NEUTRAL';
    }

    // 1.75s hysteresis anti-flicker filter (immediate entry into CRASHING states)
    if (rawState === tracker.stableState) {
      tracker.candidateState = rawState;
      tracker.candidateTimer = 0;
    } else if (rawState === 'CRASHING_ALLY' || rawState === 'CRASHING_ENEMY') {
      tracker.stableState = rawState;
      tracker.candidateState = rawState;
      tracker.candidateTimer = 0;
    } else {
      if (rawState !== tracker.candidateState) {
        tracker.candidateState = rawState;
        tracker.candidateTimer = safeDt;
      } else {
        tracker.candidateTimer += safeDt;
        if (tracker.candidateTimer >= 1.75) {
          tracker.stableState = rawState;
          tracker.candidateTimer = 0;
        }
      }
    }

    return tracker;
  }

  // Exact 1:1 mirror of env2027.js sampleHillHeight in game world units (1m = 10u!)
  // Lets champions & bots walk smoothly up & down all 14 hills without needing a jump!
  function sampleHillHeightWorld(x, y, walls) {
    if (!walls || !walls.length) return 0;
    const wx = x * 0.1, wz = y * 0.1;
    let maxY = 0;
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const hw = (w.w * 0.1) * 0.5;
      const hh = (w.h * 0.1) * 0.5;
      const cx = w.x * 0.1 + hw;
      const cz = w.y * 0.1 + hh;
      const nx = (wx - cx) / Math.max(1.0, hw + 5.8);
      const nz = (wz - cz) / Math.max(1.0, hh + 5.8);
      const r = Math.hypot(nx, nz);
      if (r >= 1.18) continue;
      const wobble = (Math.sin(wx * 0.18 + wz * 0.13 + i * 1.7) * 0.045 + Math.cos(wz * 0.21 - wx * 0.11 + i) * 0.032) * Math.min(1, r);
      const re = r + wobble;
      if (re >= 1.0) continue;
      const t = clamp((1.0 - re) / 0.46, 0, 1);
      const s = t * t * (3 - 2 * t);
      const hWorld = s * 56.2;
      if (hWorld > maxY) maxY = hWorld;
    }
    return maxY;
  }

  // Smooth bank-slide steering vector when moving near/across deep river without Tidewalker Greaves
  function getRiverBankSlideVector(ent, tx, ty) {
    if (!ent || ent.canWalkWater || (ent.ascendTimer > 0 && ent.ascendRole === 'jungle')) return null;
    const wp = getBridgeWaypoint(ent.x, ent.y, tx, ty);
    if (!wp) return null;
    const rcx = riverCenterX(ent.y);
    const side = ent.x < rcx ? -1 : 1;
    const safeX = rcx + side * (RIVER_HALF_W + 26);
    return { x: Math.abs(ent.x - safeX) < 120 ? safeX : wp.x, y: wp.y };
  }

  // Pure destructible tree damage helper (computes safe fall direction away from lanes, river & turrets!)
  function damageTree(tr, dmg, hitX = null, hitY = null) {
    if (!tr || (tr.state && tr.state !== 'standing')) return false;
    if (tr.hp === undefined) { tr.hp = 120; tr.maxHp = 120; tr.state = 'standing'; tr.fallProgress = 0; }
    tr.hp = Math.max(0, tr.hp - Math.max(0, dmg || 0));
    tr.shakeTimer = Math.max(tr.shakeTimer || 0, 0.22);
    if (tr.hp <= 0) {
      tr.state = 'falling';
      tr.fallProgress = 0;
      let dx = hitX !== null ? (tr.x - hitX) : 1;
      let dy = hitY !== null ? (tr.y - hitY) : 0;
      const d = Math.hypot(dx, dy);
      if (d < 0.01) { dx = Math.cos(tr.id || 1); dy = Math.sin(tr.id || 1); }
      else { dx /= d; dy /= d; }
      // Nudge fall direction cleanly away from Top/Bot lanes and deep river channel!
      const tipX = tr.x + dx * 72, tipY = tr.y + dy * 72;
      if (Math.abs(tipY - TOP_Y) < 95) dy = tr.y > TOP_Y ? Math.abs(dy) + 0.55 : -(Math.abs(dy) + 0.55);
      if (Math.abs(tipY - BOT_Y) < 95) dy = tr.y > BOT_Y ? Math.abs(dy) + 0.55 : -(Math.abs(dy) + 0.55);
      if (Math.abs(tipX - riverCenterX(tipY)) < RIVER_HALF_W + 45) dx = tr.x < riverCenterX(tr.y) ? -Math.abs(dx) - 0.5 : Math.abs(dx) + 0.5;
      const nLen = Math.hypot(dx, dy) || 1;
      tr.fallDirX = dx / nLen;
      tr.fallDirY = dy / nLen;
      tr.fallenLen = Math.round(70 * Math.max(0.8, (tr.r || 14) / 14));
      return true;
    }
    return false;
  }

  // Pure destructible world structure helpers (The Finals-style multi-stage breach & persistent rubble!)
  function createDestructible(id, kind, x, y, r = 34, hp = 260, height = 72) {
    return {
      id,
      kind,
      x,
      y,
      r,
      hp,
      maxHp: hp,
      height,
      stage: 'intact',
      crackFrac: 0,
      collapseProgress: 0,
      collapseAngle: 0,
      shakeTimer: 0,
      blocksVision: true,
      blocksMovement: true
    };
  }

  function damageDestructible(d, dmg, hitX = null, hitY = null, structuralMult = 1.0) {
    if (!d || d.stage === 'collapsing' || d.stage === 'rubble') {
      return { stageChanged: false, collapsed: false, angle: d ? d.collapseAngle : 0 };
    }
    const prevStage = d.stage;
    const effDmg = Math.max(0, (dmg || 0) * Math.max(0.5, structuralMult || 1.0));
    d.hp = Math.max(0, d.hp - effDmg);
    d.crackFrac = 1 - (d.hp / Math.max(1, d.maxHp));
    d.shakeTimer = Math.max(d.shakeTimer || 0, 0.28);
    if (d.hp <= 0) {
      d.stage = 'collapsing';
      d.collapseProgress = 0;
      d.collapseAngle = hitX !== null && hitY !== null ? Math.atan2(d.y - hitY, d.x - hitX) : 0;
      d.blocksVision = false;
      d.blocksMovement = false;
      return { stageChanged: true, collapsed: true, angle: d.collapseAngle };
    }
    if (d.hp <= d.maxHp * 0.60 && d.stage === 'intact') {
      d.stage = 'cracked';
      return { stageChanged: true, collapsed: false, angle: d.collapseAngle };
    }
    return { stageChanged: prevStage !== d.stage, collapsed: false, angle: d.collapseAngle };
  }

  // Canopy Out-of-Vision Stealth helper (elevated tree/rock/cliff/turret perch hides player until attacking!)
  function isCanopyStealthed(c) {
    return Boolean(c && !(c.respawn > 0) && !c.leapArc && (c.groundZ || 0) >= 20 && (c.perchStealthReveal || 0) <= 0);
  }

  return {
    WORLD_W, WORLD_H, RIVER_X, RIVER_HALF_W, TOP_Y, BOT_Y, MID_Y, LEVIATHAN_Y, WYRM_Y,
    getChampionDefenses,
    computeDamage,
    evaluateComboHit,
    getMaxParkourChain,
    findNextParkourPerch,
    isCanopyStealthed,
    canProjectileHit,
    getVolleyMultiplier,
    getLollipopRadius,
    resolveSkillshotAim,
    applyCC,
    applyParkourTakedownReset,
    createLaneWaveTracker,
    computeLaneWaveState,
    sampleHillHeightWorld,
    getRiverBankSlideVector,
    damageTree,
    createDestructible,
    damageDestructible,
    riverCenterX,
    isInDeepWater,
    pushOutOfRiver,
    getBridgeWaypoint,
    createGuideState,
    updateGuideState,
    GUIDE_STEPS
  };
})();
