const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const pub = path.join(__dirname, 'public');
const sandbox = { window: {} };
vm.createContext(sandbox);

vm.runInContext(fs.readFileSync(path.join(pub, 'weapons.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(pub, 'champions.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(pub, 'mobaEngine.js'), 'utf8'), sandbox);

const { WEAPONS, STREAK_ENHANCEMENTS, CHAMPIONS, WORLD_LORE, MobaEngine } = sandbox.window;

// 1. Validate World Lore & Map Name
assert.ok(WORLD_LORE && WORLD_LORE.mapName === "Sovereign's Reach", "Expected map name Sovereign's Reach");
assert.ok(WORLD_LORE.summary.includes('SHIESTY'), 'Expected SHIESTY branding in WORLD_LORE');

// 2. Validate 30 unique weapons across 3 rarity tiers
assert.strictEqual(WEAPONS.length, 30, 'Expected exactly 30 weapons');
assert.strictEqual(new Set(WEAPONS.map((w) => w.id)).size, 30, 'Weapon IDs must be unique');
const rarities = WEAPONS.reduce((acc, w) => { acc[w.rarity] = (acc[w.rarity] || 0) + 1; return acc; }, {});
assert.strictEqual(rarities['Graphite'], 15);
assert.strictEqual(rarities['Sumi-Inked'], 10);
assert.strictEqual(rarities['Sovereign Print'], 5);

// 3. Validate 10 Champions with interconnected lore, alignments, homeZones & balanced DPS/HP
assert.strictEqual(CHAMPIONS.length, 10, 'Expected 10 champions');
const expectedNames = ['JB', 'Abu', 'Uncle Lu', 'Icy Bur', 'Demon 56', 'Ultra', 'Smoke', 'Sprite626', 'Dr. Money', 'King Jan Un'];
assert.deepStrictEqual(Array.from(CHAMPIONS.map((c) => c.name)), expectedNames, 'Champion roster mismatch');
for (const c of CHAMPIONS) {
  assert.ok(c.atkRange > 0, `${c.name} missing atkRange`);
  assert.ok(c.lore && c.lore.length > 60, `${c.name} missing rich interconnected lore`);
  assert.ok(typeof c.motive === 'string' && c.motive.length >= 4, `${c.name} missing motive`);
  assert.ok(!c.alignment, `${c.name} must not have good/evil alignment labels`);
  assert.ok(c.homeZone && c.homeZone.length > 4, `${c.name} missing homeZone`);
  assert.ok(Array.isArray(c.comboRoute) && c.comboRoute.length >= 3, `${c.name} missing comboRoute`);
  if (!c.isJoke) {
    const dps = c.atkDmg / c.atkCd;
    assert.ok(c.hp >= 1580 && c.hp <= 1880, `${c.name} HP out of balanced band: ${c.hp}`);
    if (c.atkRange <= 135) assert.ok(dps >= 115 && dps <= 132, `${c.name} melee DPS out of band: ${dps.toFixed(1)}`);
    else assert.ok(dps >= 96 && dps <= 110, `${c.name} ranged DPS out of band: ${dps.toFixed(1)}`);
  }
  ['q', 'w', 'e', 'r'].forEach((slot) => {
    assert.ok(c.abilities[slot] && c.abilities[slot].name && c.abilities[slot].cd > 0, `${c.name} missing ${slot}`);
  });
}

// 4. Validate Pass 14 Two-CC, Parkour Chain Scaling & River Wall
const dummy = { def: CHAMPIONS[0], lvl: 10, tenacity: 0, stun: 0, trapped: 0 };
MobaEngine.applyCC(dummy, 'stun', 1.0);
MobaEngine.applyCC(dummy, 'trapped', 1.2);
assert.strictEqual(dummy.stun, 1.0);
assert.strictEqual(dummy.trapped, 1.2);

const colossus = { def: CHAMPIONS[1], lvl: 12, ascendRole: 'top', ascendTimer: 10, stun: 0, trapped: 0 };
MobaEngine.applyCC(colossus, 'stun', 1.5);
MobaEngine.applyCC(colossus, 'trapped', 1.5);
assert.strictEqual(colossus.stun, 0, 'Titan Colossus immune to stun');
assert.strictEqual(colossus.trapped, 0, 'Titan Colossus immune to trapped');

assert.strictEqual(MobaEngine.getMaxParkourChain(1, false), 3);
assert.strictEqual(MobaEngine.getMaxParkourChain(5, false), 5);
assert.strictEqual(MobaEngine.getMaxParkourChain(9, false), 8);
assert.strictEqual(MobaEngine.getMaxParkourChain(13, false), Infinity);
assert.strictEqual(MobaEngine.getMaxParkourChain(1, true), 5, 'Skyhopper adds +2 parkour leaps');

// Tree-hop forward target selection respects deep river!
const trees = [
  { x: 1120, y: 1800, canopyR: 38, zTop: 68, kind: 'oak' },
  { x: 3200, y: 1800, canopyR: 38, zTop: 68, kind: 'oak' }
];
const p1 = { x: 1000, y: 1800, z: 0, canWalkWater: false, ascendRole: null, ascendTimer: 0, lastPerchKey: null };
const nextTree = MobaEngine.findNextParkourPerch(p1, 1300, 1800, trees, [], [], []);
assert.ok(nextTree && nextTree.kind === 'tree' && nextTree.x === 1120, 'Should lock forward tree perch');
const pRiver = { x: 3000, y: 1800, z: 0, canWalkWater: false, ascendRole: null, ascendTimer: 0, lastPerchKey: null };
const blockedTree = MobaEngine.findNextParkourPerch(pRiver, 3300, 1800, trees, [], [], []);
assert.strictEqual(blockedTree, null, 'Must not tree-hop into deep river without Tidewalker/Dragon Rider');

// 5. Validate Combo Chain Finisher & Anti-1-Shot Cap
const jb = { def: CHAMPIONS[0], lvl: 8, dmgMult: 1.0, abilityBonusMult: 0, autoBonusMult: 0, comboState: null };
const foe = { def: CHAMPIONS[1], lvl: 8, hp: 1760, maxHp: 1760 };
const hit1 = MobaEngine.evaluateComboHit(jb, foe, 'w', 10.0);
assert.strictEqual(hit1.stage, 1);
const hit2 = MobaEngine.evaluateComboHit(jb, foe, 'q', 10.6);
assert.strictEqual(hit2.stage, 2);
const hit3 = MobaEngine.evaluateComboHit(jb, foe, 'e', 11.2);
assert.strictEqual(hit3.stage, 3);
assert.strictEqual(hit3.isFinisher, true, '3rd ability in route must trigger combo finisher');

const unchained = MobaEngine.computeDamage(jb, foe, 9999, 'magic', { isAbility: true, isComboFinisher: false });
assert.ok(unchained < foe.maxHp * 0.4, `Unchained hit must stay capped (got ${unchained})`);
const finisher = MobaEngine.computeDamage(jb, foe, 9999, 'magic', { isAbility: true, isComboFinisher: true });
assert.ok(finisher > unchained * 2.5, `Earned finisher must bypass anti-1-shot cap (${finisher} vs ${unchained})`);

assert.ok(STREAK_ENHANCEMENTS.length >= 5);

// 6. Verify new champion portrait & ability assets exist on disk
CHAMPIONS.forEach((c) => {
  assert.ok(fs.existsSync(path.join(pub, 'assets', 'portraits', `${c.id}.jpg`)), `Missing portrait ${c.id}.jpg`);
  assert.ok(c.uiTheme && c.uiTheme.primary && c.uiTheme.glow, `${c.name} missing uiTheme`);
  ['q', 'w', 'e', 'r'].forEach((sl) => {
    const ab = c.abilities[sl];
    assert.ok(ab.dmgType && typeof ab.baseDmg === 'number' && typeof ab.scaling === 'string' && ab.scaling.length > 0 && ab.comboRole, `${c.name}.${sl} missing standardized ability metadata`);
  });
});
['jay_money', 'king_jan_un'].forEach((id) => {
  ['q', 'w', 'e', 'r'].forEach((sl) => {
    assert.ok(fs.existsSync(path.join(pub, 'assets', 'abilities', `${id}_${sl}.png`)), `Missing icon ${id}_${sl}.png`);
  });
});

// 7. Validate v=70 Parkour Takedown Reset
const pkChamp = { cds: { parkour: 28.4, jump: 0.7 }, parkourChain: 2, parkourUsedThisChain: true, lastPerchKey: 'tree_5' };
MobaEngine.applyParkourTakedownReset(pkChamp);
assert.strictEqual(pkChamp.cds.parkour, 0, 'Parkour CD must reset to 0 on takedown');
assert.strictEqual(pkChamp.cds.jump, 0, 'Jump CD must reset to 0 on takedown');
assert.strictEqual(pkChamp.parkourChain, 0);
assert.strictEqual(pkChamp.lastPerchKey, null);

// 8. Validate v=70 Lane Wave State Engine (hysteresis + immediate CRASHING)
const trk = MobaEngine.createLaneWaveTracker(560);
const slowAllies = [
  { team: 'blue', laneY: 560, x: 3100, hp: 230, maxHp: 230, type: 'melee' },
  { team: 'blue', laneY: 560, x: 3120, hp: 230, maxHp: 230, type: 'melee' },
  { team: 'blue', laneY: 560, x: 3140, hp: 145, maxHp: 145, type: 'caster' }
];
const slowEnemies = [
  { team: 'red', laneY: 560, x: 3250, hp: 230, maxHp: 230, type: 'melee' }
];
MobaEngine.computeLaneWaveState(trk, 560, [...slowAllies, ...slowEnemies], [], 'blue', 0.5, 1.0);
assert.strictEqual(trk.stableState, 'NEUTRAL', 'Hysteresis must hold state before 1.75s');
MobaEngine.computeLaneWaveState(trk, 560, [...slowAllies, ...slowEnemies], [], 'blue', 1.4, 2.4);
assert.ok(trk.stableState === 'SLOW_PUSH_ALLY' || trk.stableState === 'FAST_PUSH_ALLY', `Expected push after hysteresis, got ${trk.stableState}`);
const enemyTurret = [{ team: 'red', lane: 560, x: 3150, hp: 5000, range: 335 }];
MobaEngine.computeLaneWaveState(trk, 560, [...slowAllies, ...slowEnemies], enemyTurret, 'blue', 0.1, 2.5);
assert.strictEqual(trk.stableState, 'CRASHING_ENEMY', 'CRASHING state must enter immediately');

// 9. Validate v=70 Walkable Hill Height & Destructible Tree Physics
const sampleWalls = [{ x: 1160, y: 820, w: 340, h: 180 }];
assert.strictEqual(MobaEngine.sampleHillHeightWorld(100, 100, sampleWalls), 0, 'Flat ground must be height 0');
const topH = MobaEngine.sampleHillHeightWorld(1330, 910, sampleWalls);
assert.ok(topH > 54 && topH <= 56.5, `Hilltop plateau must be ~56.2, got ${topH}`);
const tree = { id: 9, x: 1500, y: 1200, r: 14, hp: 120, maxHp: 120, state: 'standing', fallProgress: 0 };
assert.strictEqual(MobaEngine.damageTree(tree, 50, 1400, 1200), false);
assert.strictEqual(tree.state, 'standing');
assert.strictEqual(MobaEngine.damageTree(tree, 80, 1400, 1200), true);
assert.strictEqual(tree.state, 'falling');
assert.ok(MobaEngine.findNextParkourPerch({ x: 1400, y: 1200, z: 0 }, 1600, 1200, [tree], [], [], []) === null, 'Must skip fallen/falling trees for parkour');

// 9b. Validate close-range perch lock, all-object extraProps hover priority & hill self-skip
const nearTree = { id: 42, x: 1024, y: 1800, r: 14, canopyR: 34, zTop: 68, kind: 'oak', state: 'standing' };
const closeLock = MobaEngine.findNextParkourPerch({ x: 1000, y: 1800, z: 0, groundZ: 0 }, 1030, 1800, [nearTree], [], [], [], null);
assert.ok(closeLock && closeLock.key === 'tree_42', 'Must lock close-range tree perch at d=24 (<38)');
const extraStatue = { key: 'statue_1', x: 1180, y: 1800, zTop: 84, kind: 'statue' };
const statueLock = MobaEngine.findNextParkourPerch({ x: 1000, y: 1800, z: 0, groundZ: 0 }, 1185, 1805, [nearTree], [], [], [], null, [extraStatue]);
assert.ok(statueLock && statueLock.key === 'statue_1', 'Must prioritize hovered extraProps statue over nearby tree');
const hillSkip = MobaEngine.findNextParkourPerch({ x: 1330, y: 910, z: 56, groundZ: 56 }, 1390, 910, [], sampleWalls, [], [], null);
assert.strictEqual(hillSkip, null, 'Must skip self-hill wall_0 when already perched/standing on top of it');

// 9c. Validate redesigned signature ability names & 40/40 global uniqueness
const byId = Object.fromEntries(CHAMPIONS.map((c) => [c.id, c]));
assert.strictEqual(byId.ultra.abilities.q.name, 'Ka-Ra-Chi');
assert.strictEqual(byId.ultra.abilities.r.name, 'Mind the Gap');
assert.strictEqual(byId.abu.abilities.r.name, 'For I Am Abu');
assert.strictEqual(byId.uncle_lu.abilities.r.name, 'CLAUDE TAKEOVER');
assert.strictEqual(byId.icy_bur.abilities.r.name, 'Put Em In The Coop');
assert.strictEqual(byId.smoke.abilities.r.name, 'FACE OF CLAY');
assert.strictEqual(byId.jay_money.abilities.r.name, 'DEAD ON ARRIVAL');
const allAbNames = CHAMPIONS.flatMap((c) => ['q', 'w', 'e', 'r'].map((sl) => c.abilities[sl].name));
assert.strictEqual(allAbNames.length, 40, 'Expected 40 total champion abilities');
assert.strictEqual(new Set(allAbNames).size, 40, 'All 40 ability names must be unique');

// 10. Validate all 16 animated monster GLBs & 14 BotW env GLBs (ZERO /models/ph/, gothic_statue, seamPool, inkSeams, sparkPool!)
['blue_buff', 'red_buff', 'wolf', 'raptor', 'krug', 'toad', 'stag', 'beetle', 'ancient_wyrm', 'guardian_dragon', 'guardian_dragon_red', 'void_leviathan', 'minion_melee', 'minion_caster', 'minion_cannon', 'minion_super'].forEach((m) => {
  const gp = path.join(pub, 'models', 'ai_monsters', `${m}.glb`);
  assert.ok(fs.existsSync(gp), `Missing monster GLB ${m}.glb`);
  const buf = fs.readFileSync(gp);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  assert.ok((gltf.animations || []).length >= 3, `${m}.glb must have >=3 embedded glTF animations (Idle/Walk/Attack)`);
});
['botw_tower', 'botw_golem_tower', 'botw_tree_broadleaf', 'botw_tree_pine', 'botw_boulder', 'botw_base_fountain', 'botw_nexus', 'botw_base_gate', 'botw_base_wall', 'botw_guardian_statue', 'botw_shrine_lantern', 'botw_fallen_log', 'botw_supply_crate', 'botw_fern_cluster'].forEach((e) => {
  assert.ok(fs.existsSync(path.join(pub, 'models', 'botw_env', `${e}.glb`)), `Missing env GLB ${e}.glb`);
});
const r3dSrc = fs.readFileSync(path.join(pub, 'renderer3d.js'), 'utf8');
const envSrc = fs.readFileSync(path.join(pub, 'env2027.js'), 'utf8');
assert.ok(!r3dSrc.includes('/models/ph/') && !r3dSrc.includes('gothic_statue'), 'renderer3d.js must have ZERO /models/ph/ or gothic_statue references');
assert.ok(!r3dSrc.includes('seamPool') && !r3dSrc.includes('sparkPool'), 'renderer3d.js must have ZERO seamPool or sparkPool clutter');
assert.ok(!envSrc.includes('gothic_statue') && !envSrc.includes("['rock_moss_set_01', true]") && !envSrc.includes("['treasure_chest', true]"), 'env2027.js must not preload removed PolyHaven props');

// 11. Validate tighter LoL attack ranges & Canopy Stealth helper
for (const c of CHAMPIONS) {
  if (c.atkRange <= 135) assert.ok(c.atkRange <= 80, `${c.name} melee range must be tightened <=80 (got ${c.atkRange})`);
  else assert.ok(c.atkRange >= 195 && c.atkRange <= 260, `${c.name} ranged range must be 195-260 (got ${c.atkRange})`);
}
assert.strictEqual(MobaEngine.isCanopyStealthed({ groundZ: 68, leapArc: null, respawn: 0, perchStealthReveal: 0 }), true);
assert.strictEqual(MobaEngine.isCanopyStealthed({ groundZ: 68, leapArc: null, respawn: 0, perchStealthReveal: 1.5 }), false);
assert.strictEqual(MobaEngine.isCanopyStealthed({ groundZ: 0, leapArc: null, respawn: 0, perchStealthReveal: 0 }), false);

// 12. Validate every SHOP_ITEMS id has a real PNG icon on disk (>=42 incl. range items) & zero inkSeams
const gameSrc = fs.readFileSync(path.join(pub, 'game.js'), 'utf8');
assert.ok(!gameSrc.includes('inkSeams'), 'game.js must have ZERO inkSeams refs');
const shopBlockMatch = gameSrc.match(/const SHOP_ITEMS = \[([\s\S]*?)\n  \];/);
assert.ok(shopBlockMatch, 'Could not locate SHOP_ITEMS block in game.js');
const shopIds = [...shopBlockMatch[1].matchAll(/\{\s*id:\s*'([^']+)'/g)].map((m) => m[1]);
assert.ok(shopIds.length >= 42, `Expected >=42 SHOP_ITEMS, got ${shopIds.length}`);
['keen_scope', 'rapidfire_longbow', 'skyreach_halberd'].forEach((rid) => assert.ok(shopIds.includes(rid), `Missing range item ${rid}`));
shopIds.forEach((id) => {
  assert.ok(fs.existsSync(path.join(pub, 'assets', 'items', `${id}.png`)), `Missing shop item icon ${id}.png`);
});

// 13. Validate v=79 Overhaul (Zipline Removed, Icy Bur Melee, Base Courtyard Stone, Finals Destruction, Elden Ring Bosses & Difficulty Rings, Move Speed Nerf, Skill Orbs, 120 FPS Single-Pass)
const htmlSrc = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
const cssSrc = fs.readFileSync(path.join(pub, 'style.css'), 'utf8');
const vfxSrc = fs.readFileSync(path.join(pub, 'vfx3d.js'), 'utf8');
const mobaSrc = fs.readFileSync(path.join(pub, 'mobaEngine.js'), 'utf8');
['Cinzel', 'Inter'].forEach((f) => assert.ok(htmlSrc.includes(f) || cssSrc.includes(f), `Missing v=81 font ${f}`));
assert.ok(!htmlSrc.includes('skyrail-hud-btn') && !cssSrc.includes('skyrail-hud-btn') && !gameSrc.includes('skyRail') && !r3dSrc.includes('Spirit Sky-Rails'), 'Zipline / Sky-Rail must be completely removed');
const icyDef = CHAMPIONS.find((c) => c.id === 'icy_bur');
assert.ok(icyDef && icyDef.atkRange <= 80 && !icyDef.projStyle, `Icy Bur must be MELEE (got range ${icyDef?.atkRange})`);
for (const c of CHAMPIONS) {
  assert.ok(c.speed <= 210, `${c.name} move speed should be nerfed <=210 (got ${c.speed})`);
}
assert.ok(r3dSrc.includes('champAura') && r3dSrc.includes('makeCourtyardStoneMat') && !r3dSrc.includes('makeSanctuaryMosaicTex'), 'Missing un-stretched BotW courtyard stone material');
assert.ok(r3dSrc.includes('samples: 0') && r3dSrc.includes('shadowMap.autoUpdate = false') && r3dSrc.includes('window.__liveFps') && r3dSrc.includes('window.__enablePostBloom'), 'Missing 120 FPS optimizations');
assert.ok(r3dSrc.includes('soulOrbPool') && r3dSrc.includes('enrageRing') && r3dSrc.includes('medicRing') && r3dSrc.includes('diffRing') && r3dSrc.includes('destructibleMeshes') && r3dSrc.includes('debrisPool') && r3dSrc.includes('dustVeilPool'), 'Missing v=81 3D visuals');
assert.ok(mobaSrc.includes('createDestructible') && mobaSrc.includes('damageDestructible'), 'Missing Finals-style destruction helpers in mobaEngine.js');
assert.ok(gameSrc.includes('wl-valley-map') && gameSrc.includes('playerTeam') && (gameSrc.includes("get('side')") || gameSrc.includes('side=')), 'Missing atlas or bidirectional team spawn');
assert.ok(gameSrc.includes('parkourChainBuffered') && gameSrc.includes('soulOrbs') && gameSrc.includes("type: 'medic'") && gameSrc.includes('PERFECT SECURE!'), 'Missing Phase 6/79 lane & skill orb mechanics');
assert.ok(gameSrc.includes('260 + Math.floor(time / 60) * 18'), 'Missing lethal turret base damage (260+)');
assert.ok(gameSrc.includes('isInJungle') && gameSrc.includes('segmentBlockedByJungleWalls') && gameSrc.includes('damageWorldStructureInRadius'), 'Missing secluded jungle destruction hooks');
assert.ok(gameSrc.includes('applyBossPoiseDamage') && gameSrc.includes('getCampThreatTier') && gameSrc.includes('staggerTimer') && gameSrc.includes('PHASE II!'), 'Missing Elden Ring boss poise & threat tier logic');
assert.ok(vfxSrc.includes('tg.len || tg.length') && vfxSrc.includes('tg.w ||'), 'Missing vfx3d telegraph length/halfW fix');

// 14. Validate v=80 League x Deadlock Overhaul (Clutter Purged, SR Textures, River Bridge, Spiral Boss Pits, Soft Painterly Shader, Baked GLBs)
const envSrcV80 = fs.readFileSync(path.join(pub, 'env2027.js'), 'utf8');
const ps2SrcV80 = fs.readFileSync(path.join(pub, 'ps2Textures.js'), 'utf8');
['sr_meadow_blue.jpg', 'sr_meadow_red.jpg', 'sr_lane_flagstone.jpg', 'sr_jungle_trail.jpg', 'sr_cliff_slate.jpg'].forEach((f) => {
  assert.ok(fs.existsSync(path.join(pub, 'assets', 'textures', 'env', f)), `Missing SR env texture ${f}`);
});
assert.ok(fs.existsSync(path.join(pub, 'models', 'botw_env', 'botw_river_bridge.glb')), 'Missing botw_river_bridge.glb');
assert.ok(envSrcV80.includes('botw_river_bridge.glb') && envSrcV80.includes('sr_meadow_red.jpg'), 'env2027.js missing v=80 bridge or SR textures');
assert.ok(ps2SrcV80.includes('getPainterlyToonGradient'), 'ps2Textures.js missing soft painterly gradient');
assert.ok(!r3dSrc.includes('function buildBotWCottage') && !r3dSrc.includes('const buildBotWCottage') && !r3dSrc.includes('const buildBroadleafBatch') && !r3dSrc.includes('const propSpots'), 'renderer3d.js still contains purged clutter code');
assert.ok(r3dSrc.includes('makeSpiralPitFloorMat') && r3dSrc.includes('botw_river_bridge.glb'), 'renderer3d.js missing v=80 spiral boss pits or river bridge');
['jb', 'abu', 'uncle_lu', 'icy_bur', 'demon', 'ultra', 'smoke', 'sprite626', 'jay_money', 'king_jan_un'].forEach((cid) => {
  const sz = fs.statSync(path.join(pub, 'models', 'botw_champions', `${cid}.glb`)).size;
  assert.ok(sz > 1_000_000, `Champion ${cid}.glb expected >1MB with baked textures, got ${sz}`);
});

// 15. Validate v=81 6-Specialist Overhaul (No Sky Dragons/Cloud Shadows, Teleport Shrines, Medic Minion GLB, Diablo HUD, LoL Shop, VFX Keys, UE5 Sync)
assert.ok(!r3dSrc.includes('buildDetailedSkyDragon') && !r3dSrc.includes('const skyDragons') && !r3dSrc.includes('const cloudShadows'), 'renderer3d.js must remove ambient skyDragons and cloudShadows for max FPS');
assert.ok(r3dSrc.includes('botw_base_gate_red.glb') && r3dSrc.includes('botw_teleport_shrine.glb') && r3dSrc.includes('minion_medic'), 'renderer3d.js missing v=81 assets');
assert.ok(fs.existsSync(path.join(pub, 'models', 'botw_env', 'botw_base_gate_red.glb')), 'Missing botw_base_gate_red.glb');
assert.ok(fs.existsSync(path.join(pub, 'models', 'botw_env', 'botw_teleport_shrine.glb')), 'Missing botw_teleport_shrine.glb');
assert.ok(fs.existsSync(path.join(pub, 'models', 'ai_monsters', 'minion_medic.glb')), 'Missing minion_medic.glb');
const medicBuf = fs.readFileSync(path.join(pub, 'models', 'ai_monsters', 'minion_medic.glb'));
const medicGltf = JSON.parse(medicBuf.slice(20, 20 + medicBuf.readUInt32LE(12)).toString('utf8'));
assert.ok((medicGltf.animations || []).length >= 3, 'minion_medic.glb must have >=3 embedded animations');
[['hud2027.css', 'v=94'], ['shop2027.css', 'v=94'], ['shop2027.js', 'v=94'], ['supabaseClient.js', 'v=94d'], ['multiplayer.js', 'v=94d']].forEach(([f, v]) => {
  assert.ok(fs.existsSync(path.join(pub, f)), `Missing v=84 file ${f}`);
  assert.ok(htmlSrc.includes(`${f}?${v}`), `index.html missing ${f}?${v} link`);
});
assert.ok(!gameSrc.includes('RECALL INTERRUPTED') && !gameSrc.includes('c.recallTimer'), 'Legacy interruptible recall must be removed');
assert.ok(gameSrc.includes('TELEPORT_SHRINES') && gameSrc.includes('tp_channel_beam') && gameSrc.includes('tp_arrive'), 'Missing uninterruptible Wayshrine teleport logic');
assert.ok(gameSrc.includes('medic_heal_pulse') && gameSrc.includes('minion_death') && gameSrc.includes('soul_secure') && gameSrc.includes('soul_deny'), 'Missing v=81 VFX emit keys in game.js');
assert.ok(gameSrc.includes('Shop2027.mount') && gameSrc.includes('Shop2027.refresh'), 'Missing Shop2027 bridge in game.js');
['minion_death', 'medic_heal_pulse', 'soul_secure', 'soul_deny', 'tp_channel_beam', 'tp_arrive', 'boss_stagger'].forEach((k) => {
  assert.ok(vfxSrc.includes(k), `vfx3d.js missing ${k}`);
});
assert.ok(htmlSrc.includes('tp-channel-bar') && htmlSrc.includes('diablo-orb-shell'), 'index.html missing Diablo HUD / Wayshrine bar');
const ueRoot = 'C:\\Users\\ahmis\\Documents\\Unreal Projects\\InkBrawlUE5\\Content\\Models';
if (fs.existsSync(ueRoot)) {
  assert.ok(fs.existsSync(path.join(ueRoot, 'BotWEnv', 'botw_base_gate_red.glb')), 'UE5 missing botw_base_gate_red.glb');
  assert.ok(fs.existsSync(path.join(ueRoot, 'BotWEnv', 'botw_teleport_shrine.glb')), 'UE5 missing botw_teleport_shrine.glb');
  assert.ok(fs.existsSync(path.join(ueRoot, 'Monsters', 'minion_medic.glb')), 'UE5 missing minion_medic.glb');
}

console.log('ALL v=94 TESTS PASSED:', {
  map: WORLD_LORE.mapName,
  champions: CHAMPIONS.length,
  weapons: WEAPONS.length,
  rarities,
  monsters: 17,
  botwEnv: 17,
  srTextures: 5,
  shopIcons: shopIds.length,
  checks: 'OK'
});
