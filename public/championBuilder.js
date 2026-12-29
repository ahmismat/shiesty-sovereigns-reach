import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { getPS2ChampionFaceMat, getPS2ChampionArmorMat, createBotWToonMat, convertGltfToBotWToon } from './ps2Textures.js?v=94';

// Sculpted Retro PS2 / Zelda-meets-OSRS Low-Poly Faceted 3D Builder
// - Ultra-fast MeshLambertMaterial (zero PBR Cook-Torrance ALU overhead!)
// - Zero shadow-caster spam (ground contact shadow discs handle crisp grounding!)
// - Shared cached Minion & Monster materials (zero GC leaks during 15+ min games!)
// - Radically distinct silhouettes for JB, Abu, Uncle Lu, Icy Bur, Smoke + preserved Ultra, Demon, Sprite626!
// - Colossal 10:00 Center River VOID LEVIATHAN & Endgame Base GUARDIAN DRAGONS!

// BotW Cel-Shaded Smooth Stylized Toon Materials w/ ink-edge cel contour & stepped specular!
function flatMat(color, _roughness = 0.64, _metalness = 0.10, emissive = 0x000000, emissiveIntensity = 0, _flat = false) {
  return createBotWToonMat({
    color,
    emissive,
    emissiveIntensity,
    rim: true,
    rimStrength: emissiveIntensity > 1 ? 0.12 : 0.22,
    specStrength: _metalness > 0.4 ? 0.34 : (emissiveIntensity > 1 ? 0.06 : 0.10),
    inkEdge: emissiveIntensity <= 1.2
  });
}

function findMixamoBone(root, shortName) {
  const re = new RegExp(`^(mixamorig:?|_?)?${shortName}$`, 'i');
  let hit = null;
  root.traverse((n) => {
    if (!hit && (n.isBone || n.type === 'Bone' || n.type === 'Object3D') && re.test(n.name || '')) {
      hit = n;
    }
  });
  return hit;
}

function addPart(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, castShadow = false) {
  if (!parent) return null;
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  if (sx !== 1 || sy !== 1 || sz !== 1) m.scale.set(sx, sy, sz);
  m.castShadow = castShadow;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

// Zero-Cube Sculpted Organic Geometry Builders (computed once at load for zero GC / max FPS!)
function makeDragonWingGeo(dir = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(dir * 2.2, 2.2, dir * 5.0, 1.4);
  s.quadraticCurveTo(dir * 6.8, 0.8, dir * 8.2, -0.4);
  s.quadraticCurveTo(dir * 6.2, -0.8, dir * 5.8, -2.5);
  s.quadraticCurveTo(dir * 4.2, -1.6, dir * 3.2, -3.5);
  s.quadraticCurveTo(dir * 1.6, -2.2, dir * 0.6, -3.1);
  s.quadraticCurveTo(dir * 0.2, -1.5, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -0.07);
  return g;
}
function makeAxeBladeGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.42);
  s.quadraticCurveTo(0.45, -0.68, 0.88, -0.92);
  s.quadraticCurveTo(1.18, 0, 0.88, 0.92);
  s.quadraticCurveTo(0.45, 0.68, 0, 0.42);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -0.06);
  g.rotateY(Math.PI / 2);
  return g;
}
function makeKatanaBladeGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.08, 0);
  s.quadraticCurveTo(-0.06, 0.55, 0.09, 1.0);
  s.quadraticCurveTo(0.01, 0.55, 0.08, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -0.025);
  g.rotateX(Math.PI / 2);
  return g;
}
function makeKiteShieldGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.62);
  s.quadraticCurveTo(0.44, -0.22, 0.46, 0.36);
  s.quadraticCurveTo(0.30, 0.54, 0, 0.56);
  s.quadraticCurveTo(-0.30, 0.54, -0.46, 0.36);
  s.quadraticCurveTo(-0.44, -0.22, 0, -0.62);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -0.06);
  return g;
}
function makeRoundedSlabGeo(w = 1, h = 1, r = 0.22) {
  const s = new THREE.Shape();
  const hw = w * 0.5, hh = h * 0.5;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r); s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r); s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 1, curveSegments: 5 });
  g.translate(0, 0, -0.12);
  return g;
}
function makeDragonTorsoGeo() {
  const pts = [
    new THREE.Vector2(0.08, -2.5),
    new THREE.Vector2(0.62, -1.9),
    new THREE.Vector2(1.02, -0.9),
    new THREE.Vector2(1.36, 0.2),
    new THREE.Vector2(1.48, 1.05),
    new THREE.Vector2(1.08, 1.85),
    new THREE.Vector2(0.55, 2.35),
    new THREE.Vector2(0.08, 2.5)
  ];
  const g = new THREE.LatheGeometry(pts, 14);
  g.rotateX(Math.PI / 2);
  return g;
}
function makeCurvedHornGeo() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24, 0.55, -0.25),
    new THREE.Vector3(0.08, 1.15, -0.82),
    new THREE.Vector3(-0.08, 1.52, -1.42)
  ]);
  return new THREE.TubeGeometry(curve, 10, 0.14, 7, false);
}

const GEOS = {
  headSphere: new THREE.SphereGeometry(1, 24, 18),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 16),
  cyl5: new THREE.CylinderGeometry(1, 1, 1, 12),
  taper6: new THREE.CylinderGeometry(0.76, 1.08, 1, 16),
  taperInv: new THREE.CylinderGeometry(1.16, 0.78, 1, 16),
  cone5: new THREE.ConeGeometry(1, 1, 12),
  cone4: new THREE.ConeGeometry(1, 1, 12),
  oct: new THREE.OctahedronGeometry(1, 1),
  ico: new THREE.SphereGeometry(1, 18, 14),
  torus: new THREE.TorusGeometry(1, 0.2, 12, 24),
  halfTorus: new THREE.TorusGeometry(1, 0.22, 12, 20, Math.PI),
  limbCyl: new THREE.CylinderGeometry(0.46, 0.36, 1, 12),
  capsuleArm: new THREE.CylinderGeometry(0.42, 0.34, 1, 12),
  dragonWingL: makeDragonWingGeo(1),
  dragonWingR: makeDragonWingGeo(-1),
  dragonTorso: makeDragonTorsoGeo(),
  hornCurved: makeCurvedHornGeo(),
  curvedCape: new THREE.CylinderGeometry(0.82, 1.48, 1.0, 14, 1, true, Math.PI * 0.66, Math.PI * 0.68),
  axeBlade: makeAxeBladeGeo(),
  katanaBlade: makeKatanaBladeGeo(),
  kiteShield: makeKiteShieldGeo(),
  roundedSlab: makeRoundedSlabGeo(1, 1, 0.20)
};

function attachPS2Body(bones, mats) {
  // Real sculpted heroic BotW x Arcane stylized anatomical body attached directly to live Mixamo bones!
  // Replaces the shiny Xbot.glb robot mannequin silhouette while keeping 100% of Mixamo animations.
  const bScale = mats.bulky || 1.0;
  const lScale = mats.limbScale || 1.0;
  const prim = mats.primary || flatMat(0x2d3748);
  const sec = mats.secondary || prim;
  const trim = mats.trim || prim;
  const belt = mats.belt || trim;
  const skin = mats.skin || flatMat(0xf4d2ba);
  const boot = mats.boot || sec;

  // Pelvis / Belt / Waist (seamless bridge between Hips & Spine — ZERO Z-fighting stacked shells!)
  addPart(bones.Hips, GEOS.ico, sec, 0, -2.5, 0, 0, 0, 0, 13.8 * bScale, 9.8, 10.8 * bScale, true);
  addPart(bones.Hips, GEOS.torus, belt, 0, 4.2, 0, Math.PI / 2, 0, 0, 13.4 * bScale, 10.8 * bScale, 5.2);
  addPart(bones.Hips, GEOS.oct, belt, 0, 4.2, 11.4 * bScale, 0, 0, 0, 3.6, 3.0, 1.6);

  // Sculpted Heroic V-Taper Torso (clean non-overlapping waist -> chest -> collar!)
  addPart(bones.Spine, GEOS.taperInv, prim, 0, 5.0, 0, 0, 0, 0, 12.6 * bScale, 12.5, 9.8 * bScale, true);
  addPart(bones.Spine2, GEOS.ico, prim, 0, 6.2, 0.4, 0, 0, 0, 18.2 * bScale, 13.0, 12.4 * bScale, true);
  // Subtle front inner shirt/tunic V-panel + collar rim for readable 2027 silhouette
  addPart(bones.Spine2, GEOS.taperInv, sec, 0, 5.2, 10.6 * bScale, 0.08, 0, 0, 7.0 * bScale, 11.8, 2.8);
  addPart(bones.Spine2, GEOS.torus, trim, 0, 15.2, -1.2, Math.PI / 2, 0, 0, 8.6 * bScale, 8.0 * bScale, 4.2);

  // Arms (+X left, -X right — exact Mixamo rest pose!)
  [
    [bones.LeftArm, bones.LeftForeArm, bones.LeftHand, 1],
    [bones.RightArm, bones.RightForeArm, bones.RightHand, -1]
  ].forEach(([armB, foreB, handB, sd]) => {
    // Sleek snug shoulder joint cap (uses sec sleeve color — ZERO oversized white bowling balls!)
    addPart(armB, GEOS.ico, sec, sd * 1.2, 0, 0, 0, 0, 0, 6.2 * lScale, 6.0 * lScale, 6.0 * lScale, true);
    // Upper arm sleeve
    addPart(armB, GEOS.taper6, sec, sd * 13.8, 0, 0, 0, 0, -sd * Math.PI / 2, 6.2 * lScale, 28.0, 6.2 * lScale, true);
    // Elbow joint sphere
    addPart(foreB, GEOS.ico, sec, 0, 0, 0, 0, 0, 0, 5.6 * lScale, 5.6 * lScale, 5.6 * lScale);
    // Forearm sleeve / gauntlet
    addPart(foreB, GEOS.taper6, sec, sd * 14.2, 0, 0, 0, 0, -sd * Math.PI / 2, 5.8 * lScale, 28.0, 5.8 * lScale, true);
    // Wrist cuff accent
    addPart(foreB, GEOS.torus, trim, sd * 24.5, 0, 0, 0, Math.PI / 2, 0, 5.0 * lScale, 5.0 * lScale, 3.2);
    // Stylized sculpted gloved/skin hand
    addPart(handB, GEOS.ico, skin, sd * 5.2, 0, 0.4, 0, 0, 0, 6.2 * lScale, 4.4 * lScale, 5.6 * lScale, true);
  });

  // Legs (-Y down — exact Mixamo rest pose!; skip when noLegs=true for hovering spectral Smoke!)
  const bootList = [];
  if (!mats.noLegs) {
    [
      [bones.LeftUpLeg, bones.LeftLeg, bones.LeftFoot],
      [bones.RightUpLeg, bones.RightLeg, bones.RightFoot]
    ].forEach(([upB, legB, footB]) => {
      // Hip & thigh
      addPart(upB, GEOS.ico, sec, 0, -1.5, 0, 0, 0, 0, 8.6 * lScale, 8.6 * lScale, 8.8 * lScale, true);
      addPart(upB, GEOS.taperInv, sec, 0, -22.2, 0.2, 0, 0, 0, 8.0 * lScale, 44.0, 8.2 * lScale, true);
      // Knee pad
      addPart(legB, GEOS.ico, trim, 0, -0.5, 1.4, 0, 0, 0, 6.4 * lScale, 6.2 * lScale, 6.4 * lScale);
      // Lower leg / greave
      addPart(legB, GEOS.taperInv, sec, 0, -21.8, -0.6, 0, 0, 0, 6.4 * lScale, 42.5, 6.6 * lScale, true);
      // Sculpted BotW hero boot (tracked in bootMeshes for live boot upgrade glows!)
      const bShin = addPart(legB, GEOS.taper6, boot, 0, -34.0, -1.4, 0, 0, 0, 6.8 * lScale, 20.5, 7.2 * lScale, true);
      const bFoot = addPart(footB, GEOS.ico, boot, 0, -3.6, 6.2, 0.14, 0, 0, 6.8 * lScale, 4.8, 12.6 * lScale, true);
      const bSole = addPart(footB, GEOS.cyl6, trim, 0, -7.2, 6.0, 0, 0, 0, 6.4 * lScale, 2.2, 12.2 * lScale);
      bootList.push(bShin, bFoot, bSole);
    });
  }
  return bootList;
}

function attachPS2Head(bones, defId, opts) {
  const skinMat = flatMat(opts.skin, 0.65, 0.04, 0, 0, false);
  const hairMat = flatMat(opts.hair, 0.56, 0.14, 0, 0, true);
  const faceMat = getPS2ChampionFaceMat(defId);

  addPart(bones.Neck, GEOS.cyl6, skinMat, 0, 5.0, 0.6, 0, 0, 0, 6.4, 13.5, 6.4);
  addPart(bones.Head, GEOS.headSphere, faceMat, 0, 9.6, 1.2, 0, -Math.PI / 2, 0, 10.0, 11.4, 10.6);

  if (!opts.noNose) {
    addPart(bones.Head, GEOS.cone4, skinMat, 0, 7.0, 11.4, 1.32, 0, Math.PI / 4, 1.6, 3.2, 1.7);
  }
  addPart(bones.Head, GEOS.oct, skinMat, 9.6, 8.2, 0.8, 0, 0, 0, 1.8, 3.2, 2.2);
  addPart(bones.Head, GEOS.oct, skinMat, -9.6, 8.2, 0.8, 0, 0, 0, 1.8, 3.2, 2.2);

  if (opts.hairStyle === 'anime_spiky') {
    // Sculpted rounded cranium dome + swept platinum anime locks (zero box scalp!)
    addPart(bones.Head, GEOS.ico, hairMat, 0, 14.5, -1.6, -0.15, 0, 0, 11.4, 7.8, 11.4);
    [
      [0, 22.8, 3.8, -0.68, 0, 0, 5.4, 14.5, 5.4],
      [6.8, 21.5, 2.0, -0.45, 0, -0.58, 5.0, 13.5, 5.0],
      [-6.8, 21.5, 2.0, -0.45, 0, 0.58, 5.0, 13.5, 5.0],
      [4.8, 21.0, -7.8, -1.12, 0, -0.35, 5.2, 14.0, 4.8],
      [-4.8, 21.0, -7.8, -1.12, 0, 0.35, 5.2, 14.0, 4.8],
      [0, 18.8, -10.2, -1.42, 0, 0, 6.2, 15.5, 5.4]
    ].forEach((sp) => addPart(bones.Head, GEOS.cone4, hairMat, ...sp));
  } else if (opts.hairStyle === 'swept_short') {
    addPart(bones.Head, GEOS.ico, hairMat, 0, 14.6, -1.2, -0.15, 0, 0, 11.0, 7.4, 11.2);
    addPart(bones.Head, GEOS.cone4, hairMat, 2.8, 19.6, 5.2, -0.52, 0.2, -0.22, 6.4, 8.8, 6.0);
    addPart(bones.Head, GEOS.cone4, hairMat, -3.5, 19.0, 4.4, -0.4, -0.2, 0.25, 5.6, 7.6, 5.4);
  } else if (opts.hairStyle === 'royal_long') {
    addPart(bones.Head, GEOS.ico, hairMat, 0, 14.2, -1.4, 0, 0, 0, 11.2, 7.4, 11.2);
    addPart(bones.Head, GEOS.taper6, hairMat, 0, 4.0, -7.4, 0.16, 0, 0, 9.8, 20.5, 5.6);
    addPart(bones.Head, GEOS.taper6, hairMat, 9.0, 6.0, -2.0, 0, 0, -0.1, 3.6, 15.0, 4.8);
    addPart(bones.Head, GEOS.taper6, hairMat, -9.0, 6.0, -2.0, 0, 0, 0.1, 3.6, 15.0, 4.8);
  } else if (opts.hairStyle === 'frost_windswept') {
    addPart(bones.Head, GEOS.ico, hairMat, 0, 14.6, -1.2, -0.12, 0, 0, 11.2, 7.6, 11.4);
    addPart(bones.Head, GEOS.cone4, hairMat, 0, 19.5, -7.2, -1.05, 0, 0, 8.4, 16.0, 7.2);
    addPart(bones.Head, GEOS.taper6, hairMat, 0, 2.5, -7.8, 0.22, 0, 0, 9.8, 22.0, 5.4);
    addPart(bones.Head, GEOS.taper6, hairMat, 9.4, 5.0, -1.5, 0, 0, -0.12, 3.4, 16.0, 4.8);
    addPart(bones.Head, GEOS.taper6, hairMat, -9.4, 5.0, -1.5, 0, 0, 0.12, 3.4, 16.0, 4.8);
  } else if (opts.hairStyle === 'grandpa_tufts') {
    addPart(bones.Head, GEOS.ico, hairMat, 11.2, 10.0, -0.6, 0, 0, -0.4, 4.6, 3.8, 5.8);
    addPart(bones.Head, GEOS.cone4, hairMat, 14.0, 11.8, -0.8, 0, 0, -1.2, 3.4, 6.8, 4.4);
    addPart(bones.Head, GEOS.ico, hairMat, -11.2, 10.0, -0.6, 0, 0, 0.4, 4.6, 3.8, 5.8);
    addPart(bones.Head, GEOS.cone4, hairMat, -14.0, 11.8, -0.8, 0, 0, 1.2, 3.4, 6.8, 4.4);
    addPart(bones.Head, GEOS.oct, hairMat, 0, 7.5, -9.8, 0.14, 0, 0, 7.2, 3.4, 2.8);
  }

  if (opts.beard === 'royal_golden') {
    const bMat = flatMat(0x7c4a1d, 0.65, 0.05, 0, 0, true);
    addPart(bones.Head, GEOS.taper6, bMat, 0, 0.8, 6.8, Math.PI, 0, 0, 8.6, 9.8, 7.6);
    addPart(bones.Head, GEOS.cone4, bMat, 0, -4.4, 8.4, 2.95, 0, Math.PI / 4, 5.8, 7.6, 4.6);
  }
}

export function buildSculptedDragonFromGlb(dragonData, variant = 'blue_guardian') {
  if (!dragonData || !dragonData.mesh) return null;
  const g = new THREE.Group();
  const cloned = dragonData.mesh.clone();
  const palette = {
    blue_guardian: { color: 0x1b4682, emissive: 0x093066, ei: 0.34, metal: 0.58, rough: 0.34, targetH: 9.2, aura: 0x38bdf8 },
    red_guardian:  { color: 0x7f1d22, emissive: 0x450a0a, ei: 0.42, metal: 0.54, rough: 0.34, targetH: 9.2, aura: 0xff5500 },
    sky_wyrm:      { color: 0x2c6e85, emissive: 0x154057, ei: 0.32, metal: 0.60, rough: 0.30, targetH: 10.6, aura: 0x7dd3fc }
  }[variant] || { color: 0x1b4682, emissive: 0x093066, ei: 0.34, metal: 0.58, rough: 0.34, targetH: 9.2, aura: 0x38bdf8 };

  cloned.material = new THREE.MeshStandardMaterial({
    color: palette.color,
    emissive: palette.emissive,
    emissiveIntensity: palette.ei,
    metalness: palette.metal,
    roughness: palette.rough,
    envMapIntensity: 0.88
  });
  cloned.castShadow = true;
  cloned.receiveShadow = true;

  // Reset local transform, center horizontally & rest bottom on y = 0.6 hovering slightly
  const holder = new THREE.Group();
  cloned.position.set(-dragonData.center.x, -dragonData.minY, -dragonData.center.z);
  holder.add(cloned);
  const sc = palette.targetH / Math.max(0.05, dragonData.height);
  holder.scale.setScalar(sc);
  holder.rotation.y = Math.PI;
  holder.position.y = 0.4;
  g.add(holder);

  // Subtle glowing elemental crest aura ring beneath dragon chest
  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.14, 8, 32),
    new THREE.MeshBasicMaterial({ color: palette.aura, transparent: true, opacity: 0.58 })
  );
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.32;
  g.add(auraRing);
  return g;
}

const SOLDIER_CHAMP_IDS = new Set(['jb', 'abu', 'demon', 'ultra']);
const RPM_CHAMP_IDS = new Set(['icy_bur', 'uncle_lu', 'jay_money', 'king_jan_un', 'sprite626', 'smoke']);

function addRigPart(parent, geo, mat, bs, xFlip, zFlip, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, castShadow = false) {
  if (!parent) return null;
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x * bs * xFlip, y * bs, z * bs * zFlip);
  if (rx || ry || rz) m.rotation.set(rx * zFlip, ry, rz * xFlip);
  m.scale.set(sx * bs, sy * bs, sz * bs);
  m.castShadow = castShadow;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

function buildSculptedRobeGeo() {
  const pts = [
    new THREE.Vector2(0.04, -0.78),
    new THREE.Vector2(0.32, -0.68),
    new THREE.Vector2(0.38, -0.42),
    new THREE.Vector2(0.28, -0.18),
    new THREE.Vector2(0.18, 0.04)
  ];
  return new THREE.LatheGeometry(pts, 18);
}
const SMOKE_ROBE_GEO = buildSculptedRobeGeo();

// Helper to clone a real 3D weapon GLB, normalize its length, orient cleanly & optionally tint
function attachWeaponGlb(parent, glbEntry, targetLen, pos, rot, tintHex = null, emissiveHex = null, ei = 0) {
  if (!parent || !glbEntry || !glbEntry.scene) return null;
  const g = new THREE.Group();
  const m = glbEntry.scene.clone(true);
  const box = new THREE.Box3().setFromObject(m);
  const sz = new THREE.Vector3(); const ctr = new THREE.Vector3();
  box.getSize(sz); box.getCenter(ctr);
  const maxDim = Math.max(0.01, sz.x, sz.y, sz.z);
  const sc = targetLen / maxDim;
  m.position.set(-ctr.x, -box.min.y, -ctr.z);
  m.traverse((n) => {
    if (!n.isMesh) return;
    n.castShadow = true;
    n.receiveShadow = false;
    if (n.material) {
      const mat = n.material.clone();
      if (tintHex !== null && 'color' in mat) mat.color.lerp(new THREE.Color(tintHex), 0.55);
      if (emissiveHex !== null && 'emissive' in mat) { mat.emissive.setHex(emissiveHex); mat.emissiveIntensity = ei; }
      if ('roughness' in mat) mat.roughness = 0.34;
      if ('metalness' in mat) mat.metalness = 0.72;
      if ('envMapIntensity' in mat) mat.envMapIntensity = 0.75;
      n.material = mat;
    }
  });
  g.add(m);
  g.scale.setScalar(sc);
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(g);
  return g;
}

function buildSkeletonMageSmoke(def, skelGltf, weapons = {}) {
  const root = new THREE.Group();
  root.name = 'Champion_smoke_KayKit';
  const model = SkeletonUtils.clone(skelGltf.scene);
  const info = skelGltf.userData || { height: 2.2, minY: 0 };
  const targetH = 5.45;
  const s = targetH / Math.max(0.05, info.height);
  model.scale.setScalar(s);
  model.position.y = -info.minY * s;

  const bones = {
    Hips: findMixamoBone(model, 'hips'),
    Spine: findMixamoBone(model, 'spine'),
    Spine2: findMixamoBone(model, 'chest'),
    Head: findMixamoBone(model, 'head'),
    LeftArm: findMixamoBone(model, 'upperarm\\.l'),
    RightArm: findMixamoBone(model, 'upperarm\\.r'),
    LeftHand: findMixamoBone(model, 'handslot\\.l') || findMixamoBone(model, 'hand\\.l'),
    RightHand: findMixamoBone(model, 'handslot\\.r') || findMixamoBone(model, 'hand\\.r'),
    LeftUpLeg: findMixamoBone(model, 'upperleg\\.l'),
    RightUpLeg: findMixamoBone(model, 'upperleg\\.r'),
  };

  model.traverse((n) => {
    if (!n.isMesh && !n.isSkinnedMesh) return;
    const nm = n.name || '';
    n.castShadow = true;
    n.receiveShadow = true;
    n.frustumCulled = false;
    if (n.material && n.material.clone) {
      const m = n.material.clone();
      if (/Eyes/i.test(nm)) {
        if ('color' in m) m.color.setHex(0xc084fc);
        if ('emissive' in m) { m.emissive.setHex(0xa855f7); m.emissiveIntensity = 2.6; }
      } else if (/Hat|Body/i.test(nm)) {
        if ('color' in m) m.color.lerp(new THREE.Color(0x2b1745), 0.72);
        if ('emissive' in m) { m.emissive.setHex(0x1f0b38); m.emissiveIntensity = 0.25; }
        if ('roughness' in m) m.roughness = 0.74;
        if ('metalness' in m) m.metalness = 0.14;
      } else if (/Skull|Jaw/i.test(nm)) {
        if ('color' in m) m.color.setHex(0xebe5d8);
        if ('roughness' in m) m.roughness = 0.56;
      }
      if ('envMapIntensity' in m) m.envMapIntensity = 0.52;
      n.material = m;
    }
  });

  // Attach real Quaternius Scythe.glb + glowing amber alchemical censer orb!
  if (bones.RightHand && weapons.scythe) {
    attachWeaponGlb(bones.RightHand, weapons.scythe, 2.55, [0, 0.0, 0.0], [Math.PI / 2, 0.15, 0], 0x9333ea, 0x7e22ce, 1.35);
  }
  let orbiter = null;
  const wRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.09, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  wRing.rotation.x = Math.PI / 2;
  wRing.position.y = 0.28;
  const vialOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  vialOrb.position.set(1.22, 0.14, 0);
  wRing.add(vialOrb);
  root.add(wRing);
  orbiter = wRing;

  root.add(model);
  return { root, model, skinnedRoot: model, bones, bootMeshes: [], orbiter, wings: null, rigType: 'kaykit_native', clips: skelGltf.animations || [] };
}

function buildSoldierChampion(def, soldierGltf, weapons = {}) {
  const root = new THREE.Group();
  root.name = `Champion_${def.id}`;
  const model = SkeletonUtils.clone(soldierGltf.scene);
  const info = soldierGltf.userData || { height: 1.8, minY: 0 };
  const targetH = def.id === 'demon' ? 5.75 : (def.id === 'ultra' ? 5.45 : (def.id === 'abu' ? 5.42 : 5.20));
  const s = targetH / Math.max(0.01, info.height);
  model.scale.set(s * (def.id === 'demon' ? 1.12 : (def.id === 'abu' ? 1.06 : 1.0)), s, s * (def.id === 'demon' ? 1.08 : 1.0));
  model.position.y = -info.minY * s;
  // Soldier.glb natively faces -Z -> rotate PI so chest & visor face +Z (camera & forward)!
  model.rotation.y = Math.PI;

  const palettes = {
    jb:    { body: 0x262b36, metal: 0.36, rough: 0.54, env: 0.65, visor: 0x06b6d4, visorEm: 0x0891b2, visorEi: 1.55 },
    abu:   { body: 0xdba73a, metal: 0.72, rough: 0.30, env: 0.85, visor: 0x10b981, visorEm: 0x34d399, visorEi: 2.0 },
    demon: { body: 0x2d323e, metal: 0.78, rough: 0.28, env: 0.85, visor: 0xff6a00, visorEm: 0xff5500, visorEi: 2.5 },
    ultra: { body: 0xc81e1e, metal: 0.72, rough: 0.26, env: 0.90, visor: 0x38bdf8, visorEm: 0x22d3ee, visorEi: 2.2 }
  };
  const pal = palettes[def.id] || palettes.jb;
  const bootMeshes = [];

  model.traverse((n) => {
    if (n.isSkinnedMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
      const isVisor = /visor/i.test(n.name || '');
      const baseMat = n.material && n.material.clone ? n.material.clone() : new THREE.MeshStandardMaterial();
      if (isVisor) {
        baseMat.color.setHex(pal.visor);
        baseMat.emissive.setHex(pal.visorEm);
        baseMat.emissiveIntensity = pal.visorEi;
        baseMat.roughness = 0.12;
        baseMat.metalness = 0.4;
      } else {
        baseMat.color.setHex(pal.body);
        baseMat.metalness = pal.metal;
        baseMat.roughness = pal.rough;
        baseMat.envMapIntensity = pal.env;
      }
      n.material = baseMat;
    }
  });

  const bones = {
    Hips: findMixamoBone(model, 'Hips'),
    Spine: findMixamoBone(model, 'Spine'),
    Spine1: findMixamoBone(model, 'Spine1'),
    Spine2: findMixamoBone(model, 'Spine2'),
    Neck: findMixamoBone(model, 'Neck'),
    Head: findMixamoBone(model, 'Head'),
    LeftArm: findMixamoBone(model, 'LeftArm'),
    RightArm: findMixamoBone(model, 'RightArm'),
    LeftForeArm: findMixamoBone(model, 'LeftForeArm'),
    RightForeArm: findMixamoBone(model, 'RightForeArm'),
    LeftHand: findMixamoBone(model, 'LeftHand'),
    RightHand: findMixamoBone(model, 'RightHand'),
    LeftUpLeg: findMixamoBone(model, 'LeftUpLeg'),
    RightUpLeg: findMixamoBone(model, 'RightUpLeg'),
    LeftLeg: findMixamoBone(model, 'LeftLeg'),
    RightLeg: findMixamoBone(model, 'RightLeg'),
    LeftFoot: findMixamoBone(model, 'LeftFoot'),
    RightFoot: findMixamoBone(model, 'RightFoot')
  };

  // Soldier.glb rotated PI already faces +Z in world space: inside bones, +Z = FRONT, -Z = BACK, +X = LEFT, -X = RIGHT!
  const add = (b, g, m, x, y, z, rx, ry, rz, sx, sy, sz, cs) => addRigPart(b, g, m, 1.0, 1, 1, x, y, z, rx, ry, rz, sx, sy, sz, cs);
  let orbiter = null;

  if (def.id === 'jb') {
    const obsidian = flatMat(0x161b26, 0.45, 0.55);
    const darkFur = flatMat(0x3a3634, 0.88, 0.04);
    const strapAmber = flatMat(0xd97706, 0.48, 0.35);
    const crimson = flatMat(0xf43f5e, 0.18, 0.3, 0xe11d48, 1.85, true);
    const cyan = flatMat(0x22d3ee, 0.15, 0.38, 0x06b6d4, 2.2, true);
    const steel = flatMat(0x334155, 0.22, 0.88);
    const brass = flatMat(0xc99c38, 0.28, 0.72);
    // Heavy dark charcoal wolf-fur collar around neck & shoulders!
    add(bones.Spine2, GEOS.curvedCape, darkFur, 0, 14.0, -1.0, 0.16, 0, 0, 21.5, 14.0, 13.5);
    [-1, 1].forEach((sd) => {
      add(bones.Spine2, GEOS.taper6, darkFur, sd * 16.0, 12.0, -1.0, 0.12, 0, -sd * 0.62, 5.5, 13.0, 6.8);
      add(bones.Spine2, GEOS.taperInv, strapAmber, sd * 9.5, 8.0, 11.5, 0, sd * 0.2, sd * 0.22, 2.2, 16.0, 1.4);
    });
    // Glowing cyan dorsal Sandevistan spine vertebrae down back!
    for (let sv = 0; sv < 5; sv++) {
      add(bones.Spine2, GEOS.taper6, cyan, 0, -6.0 + sv * 6.2, -13.5, 0, 0, 0, 4.4, 4.0, 2.6);
    }
    // Dual Swept Artist 3D Katanas (Crimson right, Cyan left) — fallback to sculpted geometry until GLB loads!
    if (weapons.katana && bones.RightHand && bones.LeftHand) {
      attachWeaponGlb(bones.RightHand, weapons.katana, 145, [-4, 0, 8], [Math.PI / 2, 0, -0.1], 0xe11d48, 0xf43f5e, 1.25);
      attachWeaponGlb(bones.LeftHand, weapons.katana, 138, [4, 0, 8], [Math.PI / 2, 0, 0.12], 0x06b6d4, 0x22d3ee, 1.35);
    } else {
      add(bones.RightHand, GEOS.cyl6, obsidian, -4, 0, 2, Math.PI / 2, 0, 0, 2.0, 24, 2.0);
      add(bones.RightHand, GEOS.oct, brass, -4, 0, 14, 0, 0.2, 0, 6.8, 4.0, 2.2);
      add(bones.RightHand, GEOS.katanaBlade, steel, -6, 0, 15, 0, -0.1, 0, 22, 22, 108);
      add(bones.RightHand, GEOS.katanaBlade, crimson, -6.5, -0.8, 15, 0, -0.1, 0, 14, 12, 109);
      add(bones.LeftHand, GEOS.cyl6, obsidian, 4, 0, 2, Math.PI / 2, 0, 0, 2.0, 24, 2.0);
      add(bones.LeftHand, GEOS.oct, brass, 4, 0, 14, 0, -0.2, 0, 6.8, 4.0, 2.2);
      add(bones.LeftHand, GEOS.katanaBlade, steel, 6, 0, 15, 0, 0.12, 0, 22, 22, 102);
      add(bones.LeftHand, GEOS.katanaBlade, cyan, 6.5, -0.8, 15, 0, 0.12, 0, 14, 12, 103);
    }
  } else if (def.id === 'abu') {
    const gold = flatMat(0xfbbf24, 0.24, 0.88, 0xb45309, 0.35);
    const emerald = flatMat(0x065f46, 0.65, 0.16); emerald.side = THREE.DoubleSide;
    const gem = flatMat(0x10b981, 0.18, 0.45, 0x34d399, 2.4);
    // Sunburst Halo-Crown behind head (z = -12 is behind!)
    const halo = new THREE.Group();
    halo.position.set(0, 14.0, -12.0);
    addPart(halo, GEOS.torus, gold, 0, 0, 0, 0, 0, 0, 20.5, 20.5, 14.0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addPart(halo, GEOS.cone4, gold, Math.cos(a) * 26.5, Math.sin(a) * 26.5, 0, 0, 0, a - Math.PI / 2, 3.4, 14.5, 2.4);
    }
    if (bones.Head) bones.Head.add(halo);
    // Emerald Sovereign Cape with Gold Trim behind back!
    add(bones.Spine2, GEOS.curvedCape, emerald, 0, -28.0, -4.0, 0.16, 0, 0, 26.0, 92.0, 14.5);
    add(bones.Spine2, GEOS.curvedCape, gold, 0, -29.0, -4.6, 0.16, 0, 0, 27.6, 94.0, 15.2);
    // Gilded Celtic Shield & Sovereign Spear (real Quaternius 3D props!)
    if (weapons.shield && bones.LeftForeArm) {
      attachWeaponGlb(bones.LeftForeArm, weapons.shield, 76, [12, 0, 12], [0, 0.25, 0], 0xfbbf24, 0x78350f, 0.25);
    } else {
      add(bones.LeftForeArm, GEOS.kiteShield, gold, 14, 0, 10, 0, 0.25, 0, 30, 40, 20);
      add(bones.LeftForeArm, GEOS.kiteShield, emerald, 14, 0, 11.4, 0, 0.25, 0, 23, 31, 14);
      add(bones.LeftForeArm, GEOS.oct, gem, 14, 3, 13.4, 0, 0, 0, 5.8, 7.8, 2.8);
    }
    if (weapons.spear && bones.RightHand) {
      attachWeaponGlb(bones.RightHand, weapons.spear, 185, [-4, 0, 24], [Math.PI / 2, 0, 0], 0xfbbf24, 0xb45309, 0.35);
    } else {
      add(bones.RightHand, GEOS.cyl6, gold, -5, 0, 36, Math.PI / 2, 0, 0, 2.6, 170, 2.6);
      add(bones.RightHand, GEOS.cone4, gold, -5, 0, 128, Math.PI / 2, 0, 0, 7.4, 32, 3.2);
      add(bones.RightHand, GEOS.axeBlade, gold, -5, 12, 108, Math.PI / 2, 0, 0, 17, 20, 20);
      add(bones.RightHand, GEOS.oct, gem, -5, 0, 108, 0, 0, 0, 6.8, 6.8, 6.8);
    }
  } else if (def.id === 'demon') {
    const obsidian = flatMat(0x1f2430, 0.30, 0.85);
    const chrome = flatMat(0x94a3b8, 0.22, 0.88);
    const optic = flatMat(0xff6a00, 0.14, 0.3, 0xff5500, 3.0, true);
    // Swept Obsidian Demon Horns + Crest
    [-1, 1].forEach((sd) => {
      add(bones.Head, GEOS.hornCurved, obsidian, sd * 8, 15, -2, 0.2, sd * 0.3, sd * 0.25, sd * 12, 12, 12);
    });
    add(bones.Head, GEOS.cone4, chrome, 0, 21, -3, -0.5, 0, 0, 2.2, 14, 6.0);
    // Molten Chest Core + Twin Shoulder Jet Thrusters (on BACK z = -16!)
    add(bones.Spine2, GEOS.oct, optic, 0, 9, 13.5, 0, 0, 0, 6.2, 8.8, 3.2);
    [-11, 11].forEach((tx) => {
      add(bones.Spine2, GEOS.cyl6, obsidian, tx, 15, -16, 0.22, 0, 0, 5.6, 26, 5.6);
      add(bones.Spine2, GEOS.cone5, optic, tx, -2, -19, Math.PI + 0.22, 0, 0, 4.4, 15, 4.4);
    });
    // Twin Molten Energy Wrist-Blades
    add(bones.RightHand, GEOS.katanaBlade, optic, -6, 0, 36, 0, 0, 0, 20, 18, 62);
    add(bones.LeftHand, GEOS.katanaBlade, optic, 6, 0, 34, 0, 0, 0, 18, 16, 54);
  } else if (def.id === 'ultra') {
    const gold = flatMat(0xfbbf24, 0.20, 0.88, 0xb45309, 0.28);
    const arc = flatMat(0x45e0f0, 0.14, 0.35, 0x22d3ee, 3.0, true);
    const cape = flatMat(0xb91c1c, 0.65, 0.12); cape.side = THREE.DoubleSide;
    // Golden Winged Helmet Crests
    [-1, 1].forEach((sd) => {
      add(bones.Head, GEOS.cone4, gold, sd * 10.5, 16.5, -2.0, -0.45, 0, -sd * 0.24, 2.8, 15.0, 4.2);
    });
    // Glowing Cyan Arc-Reactor Chest + Palm Repulsors + Flowing Crimson Cape behind back!
    add(bones.Spine2, GEOS.torus, gold, 0, 10.0, 12.8, 0, 0, 0, 6.2, 6.2, 2.2);
    add(bones.Spine2, GEOS.cyl6, arc, 0, 10.0, 13.6, Math.PI / 2, 0, 0, 5.0, 2.4, 5.0);
    add(bones.Spine2, GEOS.curvedCape, cape, 0, -26.0, -4.0, 0.16, 0, 0, 25.0, 90.0, 14.5);
    add(bones.RightHand, GEOS.oct, arc, -6, 0, 5, 0, 0, 0, 5.4, 5.4, 5.4);
    add(bones.LeftHand, GEOS.oct, arc, 6, 0, 5, 0, 0, 0, 5.4, 5.4, 5.4);
  }

  root.add(model);
  return { root, model, bones, bootMeshes, orbiter, wings: null, rigType: 'soldier', clips: soldierGltf.animations || [] };
}

function buildRPMChampion(def, rpmGltf, weapons = {}) {
  const root = new THREE.Group();
  root.name = `Champion_${def.id}`;
  const model = SkeletonUtils.clone(rpmGltf.scene);
  const info = rpmGltf.userData || { height: 1.8, minY: 0 };
  const isGrandpa = def.id === 'sprite626';
  const targetH = isGrandpa ? 4.05 : (def.id === 'icy_bur' ? 5.85 : (def.id === 'jay_money' ? 5.35 : 5.20));
  const s = targetH / Math.max(0.01, info.height);
  const sx = def.id === 'icy_bur' ? s * 1.22 : (def.id === 'king_jan_un' ? s * 1.14 : (isGrandpa ? s * 1.06 : s));
  const sz = def.id === 'icy_bur' ? s * 1.16 : (def.id === 'king_jan_un' ? s * 1.10 : (isGrandpa ? s * 1.06 : s));
  model.scale.set(sx, s, sz);
  model.position.y = -info.minY * s;

  const isSmoke = def.id === 'smoke';
  const tintMap = {
    icy_bur:     { top: 0x223856, bot: 0x232934, foot: 0x2a221d, beard: 0xeef2f7, hideHair: true },
    uncle_lu:    { top: 0x136f75, bot: 0x222933, foot: 0x2f2419, hideBeard: true },
    jay_money:   { top: 0x222630, bot: 0x1e222b, foot: 0x11151d, hideBeard: true, footRough: 0.25 },
    king_jan_un: { top: 0x354432, bot: 0x2d382a, foot: 0x181a1d, hideBeard: true },
    sprite626:   { top: 0x566b30, bot: 0x5c3e26, foot: 0x3f2918, hideBeard: true, hideHair: true },
    smoke:       { top: 0x201533, hideBot: true, hideFoot: true, hideHead: true, hideBeard: true, hideHair: true }
  };
  const tm = tintMap[def.id] || {};
  const bootMeshes = [];

  model.traverse((n) => {
    if (n.isMesh || n.isSkinnedMesh) {
      const nm = n.name || '';
      if (isSmoke && /Bottom|Footwear|Head|Teeth|Beard|Eye|Mesh/i.test(nm) && !/Top/i.test(nm)) { n.visible = false; return; }
      if (tm.hideBeard && /Beard/i.test(nm)) { n.visible = false; return; }
      if (tm.hideHair && /^Mesh$/i.test(nm)) { n.visible = false; return; }
      if (tm.hideBot && /Bottom/i.test(nm)) { n.visible = false; return; }
      if (tm.hideFoot && /Footwear/i.test(nm)) { n.visible = false; return; }
      n.castShadow = true;
      n.receiveShadow = true;
      if (n.material && n.material.clone) {
        const m = n.material.clone();
        if (/Outfit_Top/i.test(nm) && tm.top) { m.color.setHex(tm.top); m.envMapIntensity = 0.55; }
        else if (/Outfit_Bottom/i.test(nm) && tm.bot) { m.color.setHex(tm.bot); m.envMapIntensity = 0.45; }
        else if (/Outfit_Footwear/i.test(nm) && tm.foot) { m.color.setHex(tm.foot); if (tm.footRough) m.roughness = tm.footRough; bootMeshes.push(n); }
        else if (/Beard/i.test(nm) && tm.beard) { m.color.setHex(tm.beard); }
        else if ('envMapIntensity' in m) { m.envMapIntensity = 0.48; }
        n.material = m;
      }
    }
  });

  const bones = {
    Hips: findMixamoBone(model, 'Hips'),
    Spine: findMixamoBone(model, 'Spine'),
    Spine1: findMixamoBone(model, 'Spine1'),
    Spine2: findMixamoBone(model, 'Spine2'),
    Neck: findMixamoBone(model, 'Neck'),
    Head: findMixamoBone(model, 'Head'),
    LeftArm: findMixamoBone(model, 'LeftArm'),
    RightArm: findMixamoBone(model, 'RightArm'),
    LeftForeArm: findMixamoBone(model, 'LeftForeArm'),
    RightForeArm: findMixamoBone(model, 'RightForeArm'),
    LeftHand: findMixamoBone(model, 'LeftHand'),
    RightHand: findMixamoBone(model, 'RightHand'),
    LeftUpLeg: findMixamoBone(model, 'LeftUpLeg'),
    RightUpLeg: findMixamoBone(model, 'RightUpLeg'),
    LeftLeg: findMixamoBone(model, 'LeftLeg'),
    RightLeg: findMixamoBone(model, 'RightLeg'),
    LeftFoot: findMixamoBone(model, 'LeftFoot'),
    RightFoot: findMixamoBone(model, 'RightFoot')
  };

  // ReadyPlayerMe bones are in METERS -> bs = 0.01! Forward = +Z, X = +X
  const add = (b, g, m, x, y, z, rx, ry, rz, sx, sy, sz, cs) => addRigPart(b, g, m, 0.01, 1, 1, x, y, z, rx, ry, rz, sx, sy, sz, cs);
  let orbiter = null;

  if (def.id === 'icy_bur') {
    const wolfFur = flatMat(0xe5ecf4, 0.88, 0.02);
    const iron = flatMat(0x64748b, 0.30, 0.84);
    const navy = flatMat(0x1b304d, 0.65, 0.14); navy.side = THREE.DoubleSide;
    const ice = flatMat(0x67e8f9, 0.15, 0.42, 0x38bdf8, 1.45, true);
    // Horned Iron Viking Helmet + Braided Frost Beard Extension
    add(bones.Head, GEOS.cyl6, iron, 0, 17, 0.5, 0, 0, 0, 11.2, 6.8, 11.8);
    add(bones.Head, GEOS.cone4, wolfFur, 12.5, 21, 0.5, 0.15, 0, -0.78, 3.2, 14.5, 3.2);
    add(bones.Head, GEOS.cone4, wolfFur, -12.5, 21, 0.5, 0.15, 0, 0.78, 3.2, 14.5, 3.2);
    add(bones.Head, GEOS.cone4, wolfFur, 0, -10, 9.5, Math.PI, 0, 0, 5.2, 15.0, 4.2);
    // Draped Snow-White Wolf-Pelt Mantle + Long Deep-Navy Nordic Cape
    add(bones.Spine2, GEOS.curvedCape, wolfFur, 0, 15, -1, 0.15, 0, 0, 22, 18, 12.5);
    add(bones.Spine2, GEOS.halfTorus, wolfFur, 0, 19, 0, Math.PI / 2, 0, Math.PI, 19, 12, 8.5);
    add(bones.Spine2, GEOS.curvedCape, navy, 0, -24, 2, 0.16, 0, 0, 24, 88, 13.8);
    // Artist 3D Frost Double-Axe (real Quaternius Axe_Double.glb!)
    if (weapons.axe && bones.RightHand) {
      attachWeaponGlb(bones.RightHand, weapons.axe, 1.38, [-0.04, 0, 0.14], [Math.PI / 2, 0, 0], 0x38bdf8, 0x0ea5e9, 0.85);
    } else {
      add(bones.RightHand, GEOS.cyl6, flatMat(0x52341c), -4, 0, 22, Math.PI / 2, 0, 0, 2.8, 140, 2.8);
      add(bones.RightHand, GEOS.axeBlade, ice, -4, 5, 84, Math.PI / 2, 0, 0, 22, 28, 24);
    }
    if (weapons.axe && bones.LeftHand) {
      attachWeaponGlb(bones.LeftHand, weapons.axe, 0.92, [0.04, 0, 0.10], [Math.PI / 2, 0, 0], 0x7dd3fc, 0x0ea5e9, 0.72);
    } else {
      add(bones.LeftHand, GEOS.cyl6, flatMat(0x52341c), 4, 0, 12, Math.PI / 2, 0, 0, 2.4, 72, 2.4);
      add(bones.LeftHand, GEOS.axeBlade, ice, 4, 4, 44, Math.PI / 2, 0, 0, 16, 22, 18);
    }
  } else if (def.id === 'uncle_lu') {
    const brass = flatMat(0xb45309, 0.30, 0.80);
    const dark = flatMat(0x1e293b, 0.45, 0.55);
    const cyan = flatMat(0x22d3ee, 0.16, 0.40, 0x22d3ee, 2.5, true);
    // Brass Cyan Goggles on forehead
    [-4.2, 4.2].forEach((gx) => {
      add(bones.Head, GEOS.torus, brass, gx, 16, 10.5, 0.2, 0, 0, 3.6, 3.6, 2.8);
      add(bones.Head, GEOS.cyl6, cyan, gx, 16, 11.2, Math.PI / 2, 0, 0, 3.0, 0.8, 3.0);
    });
    // Twin-Tank Brass Steam-Boiler Backpack + Glowing Cyan Cores
    add(bones.Spine2, GEOS.cyl6, dark, -8, 10, -17, 0, 0, 0, 7.2, 30, 7.2);
    add(bones.Spine2, GEOS.cyl6, dark, 8, 10, -17, 0, 0, 0, 7.2, 30, 7.2);
    add(bones.Spine2, GEOS.ico, brass, -8, 25, -17, 0, 0, 0, 7.4, 4.8, 7.4);
    add(bones.Spine2, GEOS.ico, brass, 8, 25, -17, 0, 0, 0, 7.4, 4.8, 7.4);
    add(bones.Spine2, GEOS.cyl6, cyan, 0, 11, -23.5, Math.PI / 2, 0, 0, 6.8, 2.8, 6.8);
    // Twin Glowing Cyan Plasma Gauntlets + Real Artist 3D Arc Hammer (Hammer_Double.glb!)
    if (weapons.hammer && bones.RightHand) {
      attachWeaponGlb(bones.RightHand, weapons.hammer, 1.48, [-0.04, 0.02, 0.14], [Math.PI / 2, 0.15, 0], 0xd97706, 0x06b6d4, 0.65);
    } else {
      add(bones.RightHand, GEOS.cyl6, brass, -4, 0, 6, Math.PI / 2, 0, 0, 6.8, 28, 6.8);
      add(bones.RightHand, GEOS.oct, cyan, -4, 0, 22, 0, 0, 0, 7.2, 7.2, 9.6);
    }
    add(bones.LeftHand, GEOS.cyl6, brass, 4, 0, 6, Math.PI / 2, 0, 0, 6.4, 24, 6.4);
    add(bones.LeftHand, GEOS.oct, cyan, 4, 0, 18, 0, 0, 0, 6.4, 6.4, 8.4);
    // Orbiting AI Drone
    const dr = new THREE.Group(); dr.position.set(0.36, 0.30, 0.10);
    addPart(dr, GEOS.ico, dark, 0, 0, 0, 0, 0, 0, 0.085, 0.085, 0.085);
    addPart(dr, GEOS.ico, cyan, 0, 0.005, 0.08, 0, 0, 0, 0.048, 0.02, 0.02);
    addPart(dr, GEOS.torus, brass, 0, 0, 0, Math.PI / 2, 0, 0, 0.125, 0.125, 0.018);
    if (bones.Spine2) bones.Spine2.add(dr);
    orbiter = dr;
  } else if (def.id === 'jay_money') {
    const gold = flatMat(0xfbbf24, 0.22, 0.88, 0xb45309, 0.32);
    const emerald = flatMat(0x10b981, 0.32, 0.26, 0x059669, 0.55);
    // Aviator Shades + Emerald Tie + Ornate Briefcase + Orbiting Cash
    [-3.6, 3.6].forEach((gx) => {
      add(bones.Head, GEOS.cyl6, flatMat(0x0f141e, 0.12, 0.92), gx, 10.5, 11.2, Math.PI / 2, 0, 0, 2.8, 1.4, 2.2);
      add(bones.Head, GEOS.torus, gold, gx, 10.5, 11.4, 0, 0, 0, 3.2, 2.4, 0.9);
    });
    add(bones.Spine2, GEOS.cone4, emerald, 0, 10, 13.5, Math.PI, 0, 0, 2.2, 20, 1.4);
    add(bones.RightHand, GEOS.roundedSlab, gold, -6, -12, 8, 0, Math.PI / 2, 0, 30, 20, 24);
    add(bones.RightHand, GEOS.torus, emerald, -6, -12, 8, 0, Math.PI / 2, 0, 11, 10, 11);
    const cash = new THREE.Group(); cash.position.set(-0.34, 0.22, 0.08);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addPart(cash, GEOS.roundedSlab, i % 2 ? emerald : gold, Math.cos(a) * 0.14, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.14, 0.4, a, 0.3, 0.10, 0.05, 0.012);
    }
    if (bones.Spine2) bones.Spine2.add(cash);
    orbiter = cash;
  } else if (def.id === 'king_jan_un') {
    const olive = flatMat(0x2f3c31, 0.65, 0.14);
    const crimson = flatMat(0xdc2626, 0.45, 0.18, 0x991b1b, 0.25);
    const brass = flatMat(0xfbbf24, 0.26, 0.85, 0xb45309, 0.30);
    const ivory = flatMat(0xf8fafc, 0.58, 0.08);
    // Peaked Officer Cap + RGB Headset + Diagonal Sash + Striped Rocket + Megaphone + Phone
    add(bones.Head, GEOS.cyl6, olive, 0, 21.5, 0.5, -0.08, 0, 0, 16.5, 8.2, 17.0);
    add(bones.Head, GEOS.oct, brass, 0, 22.8, 14.8, 0, 0, 0, 4.8, 4.8, 2.4);
    add(bones.Head, GEOS.cyl6, flatMat(0xec4899, 0.1, 0.2, 0xf43f5e, 2.6), 11.5, 10, 0.5, 0, 0, Math.PI / 2, 4.2, 3.0, 4.2);
    add(bones.Head, GEOS.cyl6, flatMat(0x22d3ee, 0.1, 0.2, 0x06b6d4, 2.6), -11.5, 10, 0.5, 0, 0, Math.PI / 2, 4.2, 3.0, 4.2);
    add(bones.Spine2, GEOS.torus, crimson, 0, 8, 1, 0.12, 0, -0.58, 17.5, 17.0, 7.2);
    const rkt = new THREE.Group(); rkt.position.set(0.14, 0.14, -0.18); rkt.rotation.set(-0.22, 0, -0.18);
    addPart(rkt, GEOS.cyl6, ivory, 0, 0, 0, 0, 0, 0, 0.06, 0.34, 0.06);
    addPart(rkt, GEOS.cyl6, crimson, 0, 0.06, 0, 0, 0, 0, 0.062, 0.065, 0.062);
    addPart(rkt, GEOS.cyl6, crimson, 0, -0.08, 0, 0, 0, 0, 0.062, 0.065, 0.062);
    addPart(rkt, GEOS.cone5, crimson, 0, 0.23, 0, 0, 0, 0, 0.064, 0.14, 0.064);
    if (bones.Spine2) bones.Spine2.add(rkt);
    add(bones.RightHand, GEOS.cone5, brass, -5, 0, 22, -Math.PI / 2, 0, 0, 9.5, 22, 9.5);
    add(bones.LeftHand, GEOS.roundedSlab, flatMat(0x38bdf8, 0.1, 0.2, 0x22d3ee, 2.2), 5, 0, 10, -0.3, 0, 0, 7.5, 12, 2.0);
  } else if (def.id === 'sprite626') {
    const hairW = flatMat(0xf8fafc, 0.85, 0.02);
    const rim = flatMat(0x271c15);
    const cane = flatMat(0x714221);
    // Wild white side tufts + wire spectacles + bulging canvas backpack + gnarled walking staff
    [-1, 1].forEach((sd) => {
      add(bones.Head, GEOS.ico, hairW, sd * 10.5, 10, -0.6, 0, 0, -sd * 0.4, 4.6, 3.8, 5.8);
      add(bones.Head, GEOS.torus, rim, sd * 3.8, 9.5, 11.2, 0, 0, 0, 3.4, 3.4, 2.2);
    });
    add(bones.Spine2, GEOS.ico, flatMat(0x8c5b32), 0, 10, -14, 0.08, 0, 0, 13.5, 15.0, 7.6);
    add(bones.Spine2, GEOS.cyl6, flatMat(0xa67448), 0, 23, -15, 0, 0, Math.PI / 2, 4.4, 22, 4.4);
    add(bones.RightHand, GEOS.cyl5, cane, -5, -18, 8, 0.18, 0, 0, 2.4, 110, 2.4);
    add(bones.RightHand, GEOS.halfTorus, cane, -5, 34, 8, 0, Math.PI / 2, 0, 8.0, 8.0, 8.0);
  } else if (def.id === 'smoke') {
    const charcoal = flatMat(0x1a1524, 0.78, 0.10);
    const violetGlow = flatMat(0xa855f7, 0.22, 0.2, 0x9333ea, 1.95, true);
    const bone = flatMat(0xebe7df, 0.55, 0.08);
    const bronze = flatMat(0xc59a3e, 0.34, 0.78);
    const ember = flatMat(0xff9b26, 0.15, 0.3, 0xff7700, 2.8, true);
    const wispMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    // Smooth sculpted flowing tattered reaper robe hanging from Hips (ZERO stacked cylinders!)
    const robeMesh = new THREE.Mesh(SMOKE_ROBE_GEO, charcoal);
    robeMesh.position.set(0, -0.02, 0);
    if (bones.Hips) bones.Hips.add(robeMesh);
    // Swirling violet plasma wisps around robe hem
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(bones.Hips, GEOS.cone4, wispMat, Math.cos(a) * 24, -66, Math.sin(a) * 22, Math.PI + 0.22, a, Math.sin(a) * 0.2, 8.5, 42, 5.5);
    }
    // Deep pointed hooded cowl + bone-white skull/plague mask
    add(bones.Head, GEOS.ico, bone, 0, 9.5, 9.5, 0.08, 0, 0, 6.2, 7.6, 3.6);
    add(bones.Head, GEOS.ico, charcoal, -2.5, 10.6, 12.2, 0, 0, 0, 1.6, 1.1, 1.0);
    add(bones.Head, GEOS.ico, charcoal, 2.5, 10.6, 12.2, 0, 0, 0, 1.6, 1.1, 1.0);
    add(bones.Head, GEOS.halfTorus, charcoal, 0, 12, 0.6, Math.PI / 2, 0, Math.PI, 14.0, 13.5, 18.0);
    add(bones.Head, GEOS.cone5, charcoal, 0, 21, -9.5, -1.15, 0, 0, 13.2, 30, 13.2);
    // Reaper Scythe mounted UPRIGHT beside right shoulder (dramatic curved blade + glowing amber lantern framing skull!)
    const scytheGrp = new THREE.Group();
    scytheGrp.position.set(-0.24, 0.04, 0.06);
    scytheGrp.rotation.set(0.18, -0.32, 0.14);
    addPart(scytheGrp, GEOS.cyl5, flatMat(0x3a2a1e), 0, 0.18, 0, 0, 0, 0, 0.022, 1.48, 0.022);
    addPart(scytheGrp, GEOS.halfTorus, flatMat(0x3a3e4a, 0.28, 0.85), 0.24, 0.84, 0, 0, 0, 0.22, 0.34, 0.26, 0.06);
    addPart(scytheGrp, GEOS.halfTorus, violetGlow, 0.25, 0.86, 0, 0, 0, 0.22, 0.36, 0.28, 0.03);
    addPart(scytheGrp, GEOS.oct, ember, 0.56, 0.68, 0, 0, 0, 0, 0.065, 0.088, 0.065);
    if (bones.Spine2) bones.Spine2.add(scytheGrp);
    // Swinging Brass Alchemical Censer in LeftHand
    const censer = new THREE.Group(); censer.position.set(0.06, -0.10, 0.06);
    addPart(censer, GEOS.cyl6, bronze, 0, 0.04, 0, 0, 0, 0, 0.055, 0.025, 0.055);
    addPart(censer, GEOS.oct, ember, 0, 0, 0, 0, 0, 0, 0.048, 0.062, 0.048);
    if (bones.LeftHand) bones.LeftHand.add(censer);
    orbiter = censer;
  }

  root.add(model);
  return { root, model, bones, bootMeshes, orbiter, wings: null, rigType: 'rpm', clips: [] };
}

export function buildGeneratedChampionFromGlb(def, glbData) {
  if (!glbData || !glbData.scene) return null;
  const root = new THREE.Group();
  root.name = `Champion_${def.id}_AI`;

  const hasSkin = Array.isArray(glbData.animations) && glbData.animations.length > 0;
  const model = SkeletonUtils.clone(glbData.scene);
  const sz = glbData.size || new THREE.Vector3(1, 2, 1);
  const ctr = glbData.center || new THREE.Vector3(0, 1, 0);
  const minY = glbData.minY !== undefined ? glbData.minY : 0;

  const targetH = def.id === 'sprite626' ? 4.15 : (def.id === 'icy_bur' ? 5.95 : (def.id === 'demon' ? 5.85 : (def.id === 'abu' || def.id === 'ultra' ? 5.55 : 5.38)));
  const s = targetH / Math.max(0.05, sz.y);

  const holder = new THREE.Group();
  model.position.set(-ctr.x, -minY, -ctr.z);
  holder.add(model);
  holder.scale.setScalar(s);
  holder.position.y = 0;

  const bones = {};
  model.traverse((n) => {
    if (n.isBone && n.name) {
      const sn = n.name.replace(/^mixamorig:?/i, '');
      bones[sn] = n;
    }
    if (!n.isMesh) return;
    n.castShadow = true;
    n.receiveShadow = true;
    n.frustumCulled = false;
    const srcMat = n.material;
    if (!srcMat) return;
    const mat = srcMat.clone();
    if (mat.map) {
      mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.map.anisotropy = 8;
      mat.map.needsUpdate = true;
    }
    const hasOrm = Boolean(mat.roughnessMap || mat.metalnessMap);
    if (mat.normalMap) {
      mat.normalMap.anisotropy = 8;
      mat.normalScale = new THREE.Vector2(1.12, 1.12);
    }
    if (mat.roughnessMap) mat.roughnessMap.anisotropy = 4;
    if (mat.metalnessMap) mat.metalnessMap.anisotropy = 4;
    if (hasOrm) {
      if ('metalness' in mat) mat.metalness = (def.id === 'abu' || def.id === 'demon' || def.id === 'ultra') ? 0.68 : 0.78;
      if ('roughness' in mat) mat.roughness = 1.0;
      if ('aoMapIntensity' in mat && mat.aoMap) mat.aoMapIntensity = 0.85;
      if ('envMapIntensity' in mat) mat.envMapIntensity = (def.id === 'abu' || def.id === 'icy_bur' || def.id === 'sprite626') ? 0.42 : 0.56;
    } else {
      if ('metalness' in mat) mat.metalness = (def.id === 'abu' || def.id === 'ultra' || def.id === 'demon' || def.id === 'uncle_lu') ? 0.28 : 0.10;
      if ('roughness' in mat) mat.roughness = (def.id === 'abu' || def.id === 'ultra' || def.id === 'demon') ? 0.48 : 0.64;
      if ('envMapIntensity' in mat) mat.envMapIntensity = 0.50;
    }
    if ('color' in mat && (def.id === 'abu' || def.id === 'icy_bur' || def.id === 'sprite626' || def.id === 'demon')) {
      mat.color.setHex(0xe5e0d6);
    }
    mat.side = THREE.DoubleSide;

    if (hasSkin) {
      // TRUE 3D SkinnedMesh — 2K Hunyuan3D-Paint + 2K Normal/AO/ORM PBR under live HDRI + subtle rim + accent bloom!
      mat.customProgramCacheKey = () => `skinned_hero_pbr2027_${def.id}_${hasOrm ? 1 : 0}`;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float _mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          float _mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
          float _sat = (_mx - _mn) / max(0.05, _mx);
          if (_mx > 0.58 && _sat > 0.54) {
            totalEmissiveRadiance += diffuseColor.rgb * ((_sat - 0.54) * (_mx - 0.48) * 1.9);
          }`
        ).replace(
          '#include <dithering_fragment>',
          `float _ndv = max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
           float _rim = pow(1.0 - _ndv, 3.2);
           gl_FragColor.rgb += vec3(0.72, 0.88, 1.0) * _rim * 0.18;
           #include <dithering_fragment>`
        );
      };
    }
    n.material = mat;
  });

  // Subtle rotating violet alchemical ground ring & glowing amber vial orb around Smoke (no opaque shroud!)
  let orbiter = null;
  if (def.id === 'smoke') {
    const wRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.12, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x9333ea, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    wRing.rotation.x = Math.PI / 2;
    wRing.position.y = 0.22;
    const vialOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    vialOrb.position.set(1.05, 0.12, 0);
    wRing.add(vialOrb);
    holder.add(wRing);
    orbiter = wRing;
  }

  root.add(holder);
  return {
    root, model: holder, skinnedRoot: model, bones, bootMeshes: [], orbiter, wings: null,
    rigType: hasSkin ? 'skinned_glb' : 'ai_glb', animUniforms: null, clips: glbData.animations || []
  };
}

export function buildCustomChampionFromXbot(def, glbOrCache) {
  const isCache = glbOrCache && ('xbot' in glbOrCache || 'soldier' in glbOrCache || 'rpm' in glbOrCache || 'skelMage' in glbOrCache || 'aiChamps' in glbOrCache);
  const cache = isCache ? glbOrCache : { xbot: glbOrCache };
  const weapons = cache.weapons || {};
  // Clean artist-modeled symmetric rigs FIRST (ZERO melted AI faces, 19-95 real artist animations!)
  if (def.id === 'smoke' && cache.skelMage) {
    return buildSkeletonMageSmoke(def, cache.skelMage, weapons);
  }
  if ((def.id === 'jb' || def.id === 'abu' || def.id === 'demon' || def.id === 'ultra') && cache.soldier) {
    return buildSoldierChampion(def, cache.soldier, weapons);
  }
  if ((def.id === 'icy_bur' || def.id === 'uncle_lu' || def.id === 'jay_money' || def.id === 'king_jan_un' || def.id === 'sprite626') && cache.rpm) {
    return buildRPMChampion(def, cache.rpm, weapons);
  }
  // Fallback strictly to clean Soldier / RPM before any legacy procedural mesh
  if (cache.soldier) return buildSoldierChampion(def, cache.soldier, weapons);
  if (cache.rpm) return buildRPMChampion(def, cache.rpm, weapons);
  const xbotGltf = cache.xbot;
  if (!xbotGltf) return { root: new THREE.Group(), model: new THREE.Group(), bones: {}, bootMeshes: [], orbiter: null, wings: null, rigType: 'none', clips: [] };
  const root = new THREE.Group();
  root.name = `Champion_${def.id}`;

  const model = SkeletonUtils.clone(xbotGltf.scene);
  const info = xbotGltf.userData || { height: 1.8, minY: 0 };
  const isGrandpa = def.id === 'sprite626';
  const targetH = isGrandpa ? 3.85 : (def.id === 'icy_bur' ? 5.82 : (def.id === 'demon' ? 5.75 : (def.id === 'ultra' ? 5.42 : (def.id === 'abu' ? 5.38 : 5.15))));
  const s = targetH / Math.max(0.01, info.height);
  model.scale.set(
    def.id === 'icy_bur' ? s * 1.24 : (def.id === 'demon' ? s * 1.14 : (isGrandpa ? s * 1.08 : (def.id === 'abu' ? s * 1.06 : s))),
    s,
    def.id === 'icy_bur' ? s * 1.20 : (def.id === 'demon' ? s * 1.10 : (isGrandpa ? s * 1.08 : (def.id === 'abu' ? s * 1.05 : s)))
  );
  model.position.y = -info.minY * s;

  // USE THE REAL SMOOTH 28,374-VERTEX HUMANOID SKINNEDMESH (Beta_Surface + Beta_Joints)!
  // Zero Roblox boxes/cylinders — authentic anatomically sculpted Mixamo hero bodies with fitted PBR gear!
  const REAL_BODY_STYLES = {
    jb:          { surf: 0x242833, surfR: 0.54, surfM: 0.24, joint: 0x151820, jointR: 0.48, jointM: 0.35, surfEm: 0x04121a, surfEi: 0.12 },
    abu:         { surf: 0xd9c28a, surfR: 0.34, surfM: 0.65, joint: 0x065f46, jointR: 0.56, jointM: 0.16, surfEm: 0x1c1404, surfEi: 0.12 },
    uncle_lu:    { surf: 0x266b7d, surfR: 0.58, surfM: 0.18, joint: 0x1e293b, jointR: 0.45, jointM: 0.35, surfEm: 0x041d24, surfEi: 0.14 },
    icy_bur:     { surf: 0x2c5c8a, surfR: 0.54, surfM: 0.16, joint: 0xe2e8f0, jointR: 0.68, jointM: 0.08, surfEm: 0x061b30, surfEi: 0.10 },
    demon:       { surf: 0x64748b, surfR: 0.24, surfM: 0.88, joint: 0x1e2430, jointR: 0.38, jointM: 0.72, surfEm: 0x2e1202, surfEi: 0.18 },
    ultra:       { surf: 0xb91c1c, surfR: 0.24, surfM: 0.76, joint: 0xfbbf24, jointR: 0.22, jointM: 0.88, surfEm: 0x280606, surfEi: 0.14 },
    smoke:       { surf: 0x3b265c, surfR: 0.72, surfM: 0.08, joint: 0x1e152a, jointR: 0.78, jointM: 0.06, surfEm: 0x180a29, surfEi: 0.18 },
    sprite626:   { surf: 0x5c7238, surfR: 0.84, surfM: 0.02, joint: 0x6b472b, jointR: 0.82, jointM: 0.02, surfEm: 0x000000, surfEi: 0.0 },
    jay_money:   { surf: 0x242a36, surfR: 0.48, surfM: 0.14, joint: 0x0f172a, jointR: 0.36, jointM: 0.25, surfEm: 0x051f14, surfEi: 0.10 },
    king_jan_un: { surf: 0x324034, surfR: 0.62, surfM: 0.12, joint: 0x1c2026, jointR: 0.50, jointM: 0.18, surfEm: 0x180606, surfEi: 0.08 }
  };
  const bodyStyle = REAL_BODY_STYLES[def.id] || REAL_BODY_STYLES.jb;
  const jointMat = createBotWToonMat({
    color: bodyStyle.joint,
    rim: true, rimStrength: 0.20,
    specStrength: 0.14,
    inkEdge: true
  });
  const armorTexMat = getPS2ChampionArmorMat(def.id);
  model.traverse((n) => {
    if (n.isSkinnedMesh) {
      // Hide Xbot's shiny wasp-waist robot mannequin — our sculpted attachPS2Body() renders true heroic silhouettes!
      n.visible = false;
      n.castShadow = false;
      n.receiveShadow = false;
      const isJoint = /joint/i.test(n.name || '');
      n.material = isJoint ? jointMat : armorTexMat;
    }
  });

  const bones = {
    Hips: findMixamoBone(model, 'Hips'),
    Spine: findMixamoBone(model, 'Spine'),
    Spine1: findMixamoBone(model, 'Spine1'),
    Spine2: findMixamoBone(model, 'Spine2'),
    Neck: findMixamoBone(model, 'Neck'),
    Head: findMixamoBone(model, 'Head'),
    LeftArm: findMixamoBone(model, 'LeftArm'),
    RightArm: findMixamoBone(model, 'RightArm'),
    LeftForeArm: findMixamoBone(model, 'LeftForeArm'),
    RightForeArm: findMixamoBone(model, 'RightForeArm'),
    LeftHand: findMixamoBone(model, 'LeftHand'),
    RightHand: findMixamoBone(model, 'RightHand'),
    LeftUpLeg: findMixamoBone(model, 'LeftUpLeg'),
    RightUpLeg: findMixamoBone(model, 'RightUpLeg'),
    LeftLeg: findMixamoBone(model, 'LeftLeg'),
    RightLeg: findMixamoBone(model, 'RightLeg'),
    LeftFoot: findMixamoBone(model, 'LeftFoot'),
    RightFoot: findMixamoBone(model, 'RightFoot')
  };

  let orbiter = null;
  let wings = null;
  let bootMeshes = [];

  // =========================================================================
  // 1. JB — Chrome Runner (Figma Turnaround: Matte Charcoal Armored Trench, Dark Wolf-Fur Collar, Cyan Visor, Dorsal Sandevistan & Dual Plasma Katanas!)
  // =========================================================================
  if (def.id === 'jb') {
    const obsidian = flatMat(0x1b1f28, 0.54, 0.30);
    const charcoalCoat = flatMat(0x282d38, 0.62, 0.18);
    const darkFur = flatMat(0x3a3735, 0.86, 0.04);
    const strapAmber = flatMat(0xd97706, 0.48, 0.35);
    const beltBrass = flatMat(0xc99c38, 0.38, 0.72);
    const crimson = flatMat(0xf43f5e, 0.24, 0.32, 0xe11d48, 1.35, true);
    const cyan = flatMat(0x22d3ee, 0.16, 0.42, 0x06b6d4, 1.85, true);
    const skinMat = flatMat(0xf0c9b0, 0.68, 0.02);

    bootMeshes = attachPS2Body(bones, { primary: charcoalCoat, secondary: obsidian, trim: obsidian, belt: beltBrass, skin: skinMat, boot: obsidian, bulky: 1.00, limbScale: 0.98 });
    attachPS2Head(bones, 'jb', { skin: 0xf0c9b0, hair: 0x1e222b, hairStyle: 'anime_spiky' });

    // Heavy sculpted dark charcoal wolf-fur collar wrapping shoulders & neck!
    addPart(bones.Spine2, GEOS.curvedCape, darkFur, 0, 12.2, -1.2, 0.18, 0, 0, 21.0, 14.5, 13.0);
    [-1, 1].forEach((sd) => {
      addPart(bones.Spine2, GEOS.taper6, darkFur, sd * 15.8, 10.6, -1.0, 0.14, 0, -sd * 0.58, 5.8, 14.0, 7.2);
      addPart(bones.Spine2, GEOS.cone5, darkFur, sd * 19.6, 5.8, -1.8, 0.22, 0, -sd * 0.82, 4.0, 10.5, 4.6);
      // Amber tactical harness shoulder strap
      addPart(bones.Spine2, GEOS.taperInv, strapAmber, sd * 9.8, 10.5, 10.4, 0, sd * 0.24, sd * 0.24, 2.2, 15.5, 1.5);
    });
    // Flared charcoal armored trench coat tails
    const coatTailMat = flatMat(0x1f242e, 0.62, 0.18); coatTailMat.side = THREE.DoubleSide;
    addPart(bones.Hips, GEOS.curvedCape, coatTailMat, 0, -16.0, 2.5, 0.16, 0, 0, 19.0, 36.0, 12.0);
    // Glowing cyan dorsal Sandevistan spine vertebrae running down back!
    addPart(bones.Spine2, GEOS.cyl6, obsidian, 0, 5.5, -12.6, 0, 0, 0, 3.8, 30.0, 2.4);
    for (let sv = 0; sv < 6; sv++) {
      addPart(bones.Spine2, GEOS.taper6, cyan, 0, -6.5 + sv * 5.6, -13.8, 0, 0, 0, 4.6, 4.2, 2.8);
    }
    // Iconic dual cyan cyberpunk visor goggles across eyes!
    [-4.2, 4.2].forEach((gx) => {
      addPart(bones.Head, GEOS.cyl6, cyan, gx, 9.8, 11.4, Math.PI / 2, 0, 0, 3.2, 1.6, 2.4);
      addPart(bones.Head, GEOS.torus, obsidian, gx, 9.8, 11.6, 0, 0, 0, 3.6, 2.8, 1.2);
    });
    addPart(bones.Head, GEOS.cyl6, obsidian, 0, 9.8, 11.4, 0, 0, Math.PI / 2, 1.2, 4.5, 1.2);
    // Cyber forearm vents
    addPart(bones.LeftForeArm, GEOS.cyl6, cyan, 14.5, 0, 4.6, 0, 0, Math.PI / 2, 1.2, 12.0, 1.2);
    addPart(bones.RightForeArm, GEOS.cyl6, cyan, -14.5, 0, 4.6, 0, 0, Math.PI / 2, 1.2, 12.0, 1.2);

    // DUAL-WIELDED Swept Plasma Katanas (Crimson-Red right hand, Electric-Cyan left hand!)
    const steelBlade = flatMat(0x2d3748, 0.22, 0.88, 0x0f172a, 0.18, true);
    const brassGuard = flatMat(0xc99c38, 0.28, 0.72, 0, 0, true);
    addPart(bones.RightHand, GEOS.cyl6, obsidian, -6.5, 0, 2.0, Math.PI / 2, 0, 0, 2.2, 26.0, 2.2);
    addPart(bones.RightHand, GEOS.oct, brassGuard, -6.5, 0, 15.5, 0, 0.22, 0, 7.6, 4.4, 2.4);
    addPart(bones.RightHand, GEOS.katanaBlade, steelBlade, -10.8, -0.6, 16.0, -0.04, -0.14, 0, 26.0, 26.0, 118.0);
    addPart(bones.RightHand, GEOS.katanaBlade, crimson, -11.4, -1.5, 16.0, -0.04, -0.14, 0, 16.0, 14.0, 119.0);
    addPart(bones.LeftHand, GEOS.cyl6, obsidian, 6.5, 0, 2.0, Math.PI / 2, 0, 0, 2.2, 24.0, 2.2);
    addPart(bones.LeftHand, GEOS.oct, brassGuard, 6.5, 0, 14.5, 0, -0.28, 0, 7.4, 4.2, 2.4);
    addPart(bones.LeftHand, GEOS.katanaBlade, steelBlade, 12.2, 1.4, 15.0, -0.10, 0.28, 0, 24.0, 24.0, 110.0);
    addPart(bones.LeftHand, GEOS.katanaBlade, cyan, 12.8, 0.6, 15.0, -0.10, 0.28, 0, 15.0, 13.0, 111.0);
  }

  // =========================================================================
  // 2. ABU — Sovereign Armored Monarch (Azir / Dr. Doom Mask, Sunburst Halo-Crown, Emerald Cloak & Halberd!)
  // =========================================================================
  else if (def.id === 'abu') {
    const gold = flatMat(0xfbbf24, 0.28, 0.84, 0xb45309, 0.35);
    const ivory = flatMat(0xf8fafc);
    const emerald = flatMat(0x065f46);
    const gem = flatMat(0x10b981, 0.18, 0.45, 0x34d399, 2.3);
    const maskSteel = flatMat(0xd4af37, 0.26, 0.88, 0x78350f, 0.2, true);
    const skinMat = flatMat(0xe6bc98);

    bootMeshes = attachPS2Body(bones, { primary: gold, secondary: emerald, trim: gold, skin: skinMat, boot: gold, bulky: 1.14, limbScale: 1.08 });
    attachPS2Head(bones, 'abu', { skin: 0xe6bc98, hair: 0x7c4a1d, hairStyle: 'royal_long', beard: 'royal_golden' });

    // Dr. Doom x Azir Sculpted Armored Sovereign Faceplate + Emerald Royal Hood Rim!
    addPart(bones.Head, GEOS.ico, maskSteel, 0, 7.6, 9.8, 0.08, 0, 0, 7.6, 7.2, 3.2);
    addPart(bones.Head, GEOS.ico, gem, 4.0, 9.8, 12.2, 0, 0, 0, 1.8, 1.0, 1.1);
    addPart(bones.Head, GEOS.ico, gem, -4.0, 9.8, 12.2, 0, 0, 0, 1.8, 1.0, 1.1);
    addPart(bones.Head, GEOS.torus, emerald, 0, 12.8, 1.8, Math.PI / 2, 0, 0, 12.2, 11.8, 9.6);

    // Towering Radiant Golden Sunburst Halo-Crown behind head!
    const halo = new THREE.Group();
    halo.position.set(0, 14.5, -11.5);
    addPart(halo, GEOS.torus, gold, 0, 0, 0, 0, 0, 0, 21.5, 21.5, 16.0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addPart(halo, GEOS.cone4, gold, Math.cos(a) * 28.0, Math.sin(a) * 28.0, 0, 0, 0, a - Math.PI / 2, 3.8, 16.0, 2.8);
    }
    if (bones.Head) bones.Head.add(halo);
    addPart(bones.Head, GEOS.cyl6, gold, 0, 20.0, 0.8, 0, 0, 0, 10.8, 6.2, 11.4);

    // Sculpted Curved Golden Armored Pauldrons (matches Figma C02 — ZERO bowling-ball spheres!) + Emerald Sovereign Cape
    [-1, 1].forEach((sd) => {
      addPart(bones.Spine2, GEOS.halfTorus, gold, sd * 18.8, 12.0, 0.4, 0, Math.PI / 2, sd * 0.42, 11.4, 9.2, 8.6);
      addPart(bones.Spine2, GEOS.taper6, gold, sd * 21.6, 8.0, 0.6, 0, 0, -sd * 0.36, 5.2, 9.2, 7.6);
      addPart(bones.Spine2, GEOS.oct, gem, sd * 22.8, 11.4, 6.2, 0, 0, 0, 3.2, 4.2, 2.2);
    });
    // Draped Curved Emerald Sovereign Cape + Tattered Skirt Tabard
    const abuCapeMat = flatMat(0x065f46, 0.68, 0.14); abuCapeMat.side = THREE.DoubleSide;
    const abuTrimMat = flatMat(0xfbbf24, 0.28, 0.84, 0xb45309, 0.3); abuTrimMat.side = THREE.DoubleSide;
    addPart(bones.Spine2, GEOS.curvedCape, abuCapeMat, 0, -28.0, 4.0, 0.14, 0, 0, 26.0, 96.0, 14.5);
    addPart(bones.Spine2, GEOS.curvedCape, abuTrimMat, 0, -29.0, 3.4, 0.14, 0, 0, 27.6, 98.0, 15.2);
    addPart(bones.Hips, GEOS.taperInv, abuCapeMat, 0, -14.0, 9.2, 0.08, 0, 0, 8.4, 24.0, 2.2);
    addPart(bones.Hips, GEOS.taperInv, gold, 0, -14.0, 10.6, 0.08, 0, 0, 2.2, 24.0, 1.4);

    // Sculpted Golden Lion Kite Shield on LeftForeArm!
    addPart(bones.LeftForeArm, GEOS.kiteShield, gold, 18.0, -1.0, 11.2, 0, 0.25, 0, 32.0, 42.0, 22.0);
    addPart(bones.LeftForeArm, GEOS.kiteShield, emerald, 18.0, -1.0, 12.8, 0, 0.25, 0, 25.0, 33.0, 16.0);
    addPart(bones.LeftForeArm, GEOS.oct, gem, 18.0, 3.0, 14.8, 0, 0, 0, 6.5, 8.5, 3.0);

    // Colossal Sovereign Sun-Halberd with Curved Crescent Blade!
    addPart(bones.RightHand, GEOS.cyl6, gold, -6.5, 0, 38.0, Math.PI / 2, 0, 0, 2.8, 178.0, 2.8);
    addPart(bones.RightHand, GEOS.cone4, gold, -6.5, 0, 134.0, Math.PI / 2, 0, 0, 8.0, 34.0, 3.4);
    addPart(bones.RightHand, GEOS.axeBlade, gold, -6.5, 13.0, 114.0, Math.PI / 2, 0, 0, 18.0, 22.0, 22.0);
    addPart(bones.RightHand, GEOS.oct, gem, -6.5, 0, 114.0, 0, 0, 0, 7.2, 7.2, 7.2);
  }

  // =========================================================================
  // 3. UNCLE LU — Steampunk-Cyber Tech-Backpack Inventor (Forehead Goggles, Giant Rig + Servo-Arm + Arc Cannon!)
  // =========================================================================
  else if (def.id === 'uncle_lu') {
    const teal = flatMat(0x0f766e);
    const ivory = flatMat(0xf1f5f9);
    const brass = flatMat(0xb45309);
    const dark = flatMat(0x1e293b);
    const cyan = flatMat(0x22d3ee, 0.2, 0.4, 0x22d3ee, 2.4);
    const skinMat = flatMat(0xecc6a8);

    bootMeshes = attachPS2Body(bones, { primary: armorTexMat, secondary: ivory, trim: brass, skin: skinMat, boot: dark, bulky: 0.98, limbScale: 0.96 });
    attachPS2Head(bones, 'uncle_lu', { skin: 0xecc6a8, hair: 0x5c4635, hairStyle: 'swept_short' });

    // Brass-and-cyan Goggles pushed UP on forehead + right-eye eyepiece
    addPart(bones.Head, GEOS.torus, brass, 4.4, 15.6, 9.8, 0.25, 0, 0, 3.8, 3.8, 3.2);
    addPart(bones.Head, GEOS.cyl6, cyan, 4.4, 15.6, 10.6, Math.PI / 2, 0, 0, 3.2, 0.8, 3.2);
    addPart(bones.Head, GEOS.torus, brass, -4.4, 15.6, 9.8, 0.25, 0, 0, 3.8, 3.8, 3.2);
    addPart(bones.Head, GEOS.cyl6, cyan, -4.4, 15.6, 10.6, Math.PI / 2, 0, 0, 3.2, 0.8, 3.2);

    // Twin Pressurized Brass & Steel Steam-Tank Rig + Articulated Servo-Arm (ZERO box backpack!)
    addPart(bones.Spine2, GEOS.cyl6, dark, -8.5, 8.5, -17.5, 0, 0, 0, 7.8, 32.0, 7.8);
    addPart(bones.Spine2, GEOS.cyl6, dark, 8.5, 8.5, -17.5, 0, 0, 0, 7.8, 32.0, 7.8);
    addPart(bones.Spine2, GEOS.ico, brass, -8.5, 24.5, -17.5, 0, 0, 0, 8.0, 5.2, 8.0);
    addPart(bones.Spine2, GEOS.ico, brass, 8.5, 24.5, -17.5, 0, 0, 0, 8.0, 5.2, 8.0);
    addPart(bones.Spine2, GEOS.cyl6, cyan, 0, 9.5, -24.5, Math.PI / 2, 0, 0, 7.2, 3.0, 7.2);
    // Twin vertical Tesla coil antennas
    [-12.0, 12.0].forEach((ax) => {
      addPart(bones.Spine2, GEOS.cyl5, brass, ax, 32.0, -18.0, -0.1, 0, 0, 2.2, 28.0, 2.2);
      addPart(bones.Spine2, GEOS.oct, cyan, ax, 47.0, -19.5, 0, 0, 0, 4.6, 6.2, 4.6);
    });
    // Articulated overhead cylindrical servo-arm extending over right shoulder!
    addPart(bones.Spine2, GEOS.cyl6, brass, -22.0, 26.0, -12.0, 0.35, 0, 0.55, 3.4, 30.0, 3.4);
    addPart(bones.Spine2, GEOS.ico, brass, -28.0, 34.0, -4.0, 0, 0, 0, 4.6, 4.6, 4.6);
    addPart(bones.Spine2, GEOS.cyl6, dark, -28.0, 34.0, 8.0, 1.15, 0, 0, 3.0, 28.0, 3.0);
    addPart(bones.Spine2, GEOS.oct, cyan, -28.0, 36.0, 22.0, 0, 0, 0, 6.0, 6.0, 6.0);

    // Orbiting mini AI KILLBOT drone (loves AI & robots more than humans!)
    const cubeGrp = new THREE.Group();
    cubeGrp.position.set(36.0, 28.0, 10.0);
    addPart(cubeGrp, GEOS.ico, dark, 0, 0, 0, 0, 0, 0, 9.2, 9.2, 9.2);
    addPart(cubeGrp, GEOS.ico, cyan, 0, 0.5, 8.4, 0, 0, 0, 5.2, 2.0, 2.0);
    addPart(cubeGrp, GEOS.torus, brass, 0, 0, 0, Math.PI / 2, 0, 0, 13.0, 13.0, 1.8);
    addPart(cubeGrp, GEOS.cone4, cyan, 0, 11.5, 0, 0, 0, 0, 2.6, 7.2, 2.6);
    if (bones.Spine2) bones.Spine2.add(cubeGrp);
    orbiter = cubeGrp;

    // Chunky glowing cyan Plasma Arc-Cannon Gauntlet on RightForeArm!
    addPart(bones.RightForeArm, GEOS.cyl6, dark, -22.0, 0, 6.0, Math.PI / 2, 0, Math.PI / 2, 9.2, 34.0, 9.2);
    addPart(bones.RightHand, GEOS.cyl6, brass, -8.5, 0, 14.0, Math.PI / 2, 0, 0, 8.4, 42.0, 8.4);
    addPart(bones.RightHand, GEOS.oct, cyan, -8.5, 0, 40.0, 0, 0, 0, 8.6, 8.6, 12.0);
    addPart(bones.Spine2, GEOS.taper6, teal, 0, 8.8, 10.6, 0, 0, 0, 8.2, 20.0, 3.0);
  }

  // =========================================================================
  // 4. ICY BUR — HUGE Burly Ice Viking Warlord (Horned Frost Helm, Braided Beard, White Wolf Pelt & Twin Glacier Axes!)
  // =========================================================================
  else if (def.id === 'icy_bur') {
    const wolfFur = flatMat(0xdbe3ee, 0.88, 0.02);
    const navy = flatMat(0x1f3554, 0.62, 0.18);
    const leather = flatMat(0x3a2e28, 0.72, 0.12);
    const iron = flatMat(0x64748b, 0.34, 0.82);
    const ice = flatMat(0x67e8f9, 0.16, 0.42, 0x38bdf8, 1.35, true);
    const skinMat = flatMat(0xf4d8c8, 0.65, 0.02);

    bootMeshes = attachPS2Body(bones, { primary: leather, secondary: navy, trim: iron, belt: iron, skin: skinMat, boot: leather, bulky: 1.18, limbScale: 1.08 });
    attachPS2Head(bones, 'icy_bur', { skin: 0xf4d8c8, hair: 0xe2e8f0, hairStyle: 'frost_windswept' });

    // Lowered braided Viking beard (leaves eyes & nose cleanly visible!) + horned iron war-helmet!
    addPart(bones.Head, GEOS.taper6, wolfFur, 0, -5.8, 7.0, Math.PI, 0, 0, 8.6, 13.5, 6.2);
    addPart(bones.Head, GEOS.cone4, wolfFur, 0, -14.2, 8.2, Math.PI, 0, 0, 4.4, 9.0, 3.8);
    addPart(bones.Head, GEOS.cyl6, iron, 0, 17.5, 0.4, 0, 0, 0, 11.4, 7.0, 11.8);
    addPart(bones.Head, GEOS.cone4, wolfFur, 13.0, 21.0, 0.2, 0.15, 0, -0.78, 3.6, 15.0, 3.6);
    addPart(bones.Head, GEOS.cone4, wolfFur, -13.0, 21.0, 0.2, 0.15, 0, 0.78, 3.6, 15.0, 3.6);

    // Rich Draped Layered Wolf-Pelt Mantle hugging collarbone & shoulders (matches Figma C04!)
    const vikingCapeMat = flatMat(0x1b304d, 0.66, 0.14); vikingCapeMat.side = THREE.DoubleSide;
    addPart(bones.Spine2, GEOS.curvedCape, wolfFur, 0, 10.6, -0.8, 0.14, 0, 0, 25.0, 20.0, 14.5);
    addPart(bones.Spine2, GEOS.halfTorus, wolfFur, 0, 14.8, -0.4, Math.PI / 2, 0, Math.PI, 20.5, 13.5, 9.5);
    [-1, 1].forEach((sd) => {
      addPart(bones.Spine2, GEOS.taper6, wolfFur, sd * 18.8, 8.8, -1.2, 0.12, 0, -sd * 0.56, 7.2, 18.0, 8.8);
      addPart(bones.Spine2, GEOS.cone5, wolfFur, sd * 23.0, 2.8, -2.0, 0.25, 0, -sd * 0.78, 5.2, 13.5, 5.6);
    });
    addPart(bones.Spine2, GEOS.curvedCape, vikingCapeMat, 0, -24.0, 4.0, 0.16, 0, 0, 25.5, 88.0, 14.2);

    // GIANT Sculpted Crescent Frost Viking Greataxe + Off-Hand Hatchet (ZERO flat box axe blades!)
    addPart(bones.RightHand, GEOS.cyl6, flatMat(0x52341c), -7.5, 0, 28.0, Math.PI / 2, 0, 0, 3.2, 162.0, 3.2);
    addPart(bones.RightHand, GEOS.axeBlade, ice, -7.5, 6.0, 96.0, Math.PI / 2, 0, 0, 24.0, 32.0, 26.0);
    addPart(bones.RightHand, GEOS.axeBlade, ice, -7.5, -6.0, 96.0, -Math.PI / 2, Math.PI, 0, 18.0, 24.0, 22.0);
    addPart(bones.RightHand, GEOS.cone4, iron, -7.5, 0, 118.0, Math.PI / 2, 0, 0, 5.2, 22.0, 3.6);
    addPart(bones.LeftHand, GEOS.cyl6, flatMat(0x52341c), 6.5, 0, 16.0, Math.PI / 2, 0, 0, 2.4, 68.0, 2.4);
    addPart(bones.LeftHand, GEOS.axeBlade, ice, 6.5, 4.0, 46.0, Math.PI / 2, 0, 0, 15.0, 20.0, 16.0);
  }

  // =========================================================================
  // 5. DEMON 56 — Rogue Chrome/Obsidian Combat Android #56 (NOT a literal flesh demon!)
  // =========================================================================
  else if (def.id === 'demon') {
    const gunmetal = flatMat(0x28303d, 0.36, 0.80, 0, 0, true);
    const chrome = flatMat(0x94a3b8, 0.22, 0.88, 0, 0, true);
    const optic = flatMat(0xff6a00, 0.14, 0.3, 0xff5500, 3.0, true);
    const vent = flatMat(0x111827, 0.55, 0.65);

    bootMeshes = attachPS2Body(bones, { primary: armorTexMat, secondary: gunmetal, trim: chrome, skin: gunmetal, boot: gunmetal, bulky: 1.16, limbScale: 1.12 });

    const faceMat = getPS2ChampionFaceMat('demon');
    addPart(bones.Neck, GEOS.cyl6, vent, 0, 5.0, 0.6, 0, 0, 0, 7.4, 13.5, 7.4);
    addPart(bones.Head, GEOS.headSphere, faceMat, 0, 9.8, 1.2, 0, -Math.PI / 2, 0, 10.6, 11.4, 11.2);
    // Sleek robotic visor crest + servo ear drums + curved fin!
    addPart(bones.Head, GEOS.halfTorus, gunmetal, 0, 11.2, 5.2, Math.PI / 2, 0, Math.PI, 8.8, 7.6, 5.6);
    addPart(bones.Head, GEOS.cyl6, optic, 0, 11.2, 12.6, 0, 0, Math.PI / 2, 1.3, 12.4, 1.3);
    addPart(bones.Head, GEOS.cyl6, chrome, 11.0, 9.5, 0.2, 0, 0, Math.PI / 2, 4.2, 4.0, 4.2);
    addPart(bones.Head, GEOS.cyl6, chrome, -11.0, 9.5, 0.2, 0, 0, Math.PI / 2, 4.2, 4.0, 4.2);
    addPart(bones.Head, GEOS.cone4, chrome, 0, 19.6, -2.5, -0.58, 0, 0, 2.4, 16.5, 6.8);
    // Thermal reactor chest core + curved chrome pauldrons
    addPart(bones.Spine2, GEOS.oct, optic, 0, 10.5, 14.0, 0, 0, 0, 6.8, 9.6, 3.6);
    addPart(bones.LeftArm, GEOS.taperInv, chrome, 6.2, 5.8, 0, 0, 0, -0.28, 7.8, 12.0, 7.6);
    addPart(bones.RightArm, GEOS.taperInv, chrome, -6.2, 5.8, 0, 0, 0, 0.28, 7.8, 12.0, 7.6);
    // Dorsal Jet Thruster Pack (replaces bat wings for true android silhouette!)
    [-10.5, 10.5].forEach((tx) => {
      addPart(bones.Spine2, GEOS.cyl6, gunmetal, tx, 13.5, -16.5, 0.22, 0, 0, 6.2, 28.0, 6.2);
      addPart(bones.Spine2, GEOS.cone5, optic, tx, -3.5, -19.5, Math.PI + 0.22, 0, 0, 4.8, 16.0, 4.8);
    });
    // Twin Heated Curved Plasma Arm-Blades!
    addPart(bones.RightHand, GEOS.taper6, gunmetal, -8.0, 0, 24.0, Math.PI / 2, 0, 0, 3.2, 46.0, 2.8);
    addPart(bones.RightHand, GEOS.katanaBlade, optic, -8.0, 0, 42.0, 0, 0, 0, 22.0, 20.0, 64.0);
    addPart(bones.LeftHand, GEOS.taper6, gunmetal, 8.0, 0, 20.0, Math.PI / 2, 0, 0, 3.2, 38.0, 2.8);
    addPart(bones.LeftHand, GEOS.katanaBlade, optic, 8.0, 0, 36.0, 0, 0, 0, 20.0, 18.0, 52.0);
  }

  // =========================================================================
  // 6. ULTRA REZA — Charismatic Superman x Iron Man Hero (Crimson/Gold Armor, Arc Reactor Core & Swept Hero Cape!)
  // =========================================================================
  else if (def.id === 'ultra') {
    const heroRed = flatMat(0xb91c1c, 0.28, 0.72, 0x7f1d1d, 0.16);
    const gold = flatMat(0xfbbf24, 0.22, 0.88, 0xb45309, 0.28, true);
    const dark = flatMat(0x1e293b, 0.48, 0.45);
    const arc = flatMat(0x45e0f0, 0.14, 0.35, 0x22d3ee, 3.0, true);
    const cape = flatMat(0xdc2626, 0.65, 0.12); cape.side = THREE.DoubleSide;

    bootMeshes = attachPS2Body(bones, { primary: heroRed, secondary: gold, trim: dark, skin: gold, boot: heroRed, bulky: 1.08, limbScale: 1.06 });
    const faceMat = getPS2ChampionFaceMat('ultra');
    addPart(bones.Neck, GEOS.cyl6, dark, 0, 5.0, 0.6, 0, 0, 0, 6.8, 13.5, 6.8);
    addPart(bones.Head, GEOS.headSphere, faceMat, 0, 9.8, 1.2, 0, -Math.PI / 2, 0, 10.6, 11.8, 11.2);
    // Sleek glowing Iron-Man faceplate brow + swept gold wing fins
    addPart(bones.Head, GEOS.halfTorus, gold, 0, 10.2, 5.2, Math.PI / 2, 0, Math.PI, 8.0, 7.2, 5.0);
    addPart(bones.Head, GEOS.ico, arc, -3.5, 10.6, 12.2, 0, 0, 0, 2.2, 1.0, 0.9);
    addPart(bones.Head, GEOS.ico, arc, 3.5, 10.6, 12.2, 0, 0, 0, 2.2, 1.0, 0.9);
    addPart(bones.Head, GEOS.cone4, gold, 10.2, 17.5, -1.5, -0.42, 0, -0.22, 3.0, 15.0, 4.4);
    addPart(bones.Head, GEOS.cone4, gold, -10.2, 17.5, -1.5, -0.42, 0, 0.22, 3.0, 15.0, 4.4);

    // Curved Sweeping Superman Hero Cape + Glowing Arc Reactor Chest!
    addPart(bones.Spine2, GEOS.curvedCape, cape, 0, -24.0, 4.0, 0.16, 0, 0, 25.0, 88.0, 14.0);
    addPart(bones.Spine2, GEOS.cyl6, dark, 0, 9.8, 11.8, Math.PI / 2, 0, 0, 7.2, 3.6, 7.2);
    addPart(bones.Spine2, GEOS.cyl6, arc, 0, 9.8, 13.4, Math.PI / 2, 0, 0, 5.2, 2.6, 5.2);
    addPart(bones.Spine2, GEOS.cone4, gold, 13.2, 17.6, -14.5, 0.45, 0.2, -0.32, 3.2, 28.0, 9.0);
    addPart(bones.Spine2, GEOS.cone4, gold, -13.2, 17.6, -14.5, 0.45, -0.2, 0.32, 3.2, 28.0, 9.0);
    addPart(bones.LeftArm, GEOS.ico, gold, 4.8, 4.5, 0, 0, 0, 0, 12.6, 9.8, 12.4);
    addPart(bones.RightArm, GEOS.ico, gold, -4.8, 4.5, 0, 0, 0, 0, 12.6, 9.8, 12.4);
    addPart(bones.RightHand, GEOS.oct, arc, -9.0, 0, 5.0, 0, 0, 0, 5.8, 5.8, 5.8);
    addPart(bones.LeftHand, GEOS.oct, arc, 9.0, 0, 5.0, 0, 0, 0, 5.8, 5.8, 5.8);
  }

  // =========================================================================
  // 7. SMOKE — Plague Alchemist (Figma Turnaround: Pointed Dark Hood, Bone Skull Mask, Swirling Violet Miasma Hem, Reaper Lantern-Scythe & Brass Censer!)
  // =========================================================================
  else if (def.id === 'smoke') {
    const violet = flatMat(0x3b1e5a, 0.72, 0.14);
    const violetGlow = flatMat(0xa855f7, 0.22, 0.2, 0x9333ea, 1.85, true);
    const charcoal = flatMat(0x191722, 0.76, 0.10);
    const bone = flatMat(0xebe7df, 0.55, 0.08);
    const bronze = flatMat(0xc59a3e, 0.34, 0.78);
    const ember = flatMat(0xff9b26, 0.15, 0.3, 0xff7700, 2.6, true);
    const wispMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const faceMat = getPS2ChampionFaceMat('smoke');

    // Hovering ghostly wraith silhouette completely distinct from all humanoids!
    attachPS2Body(bones, { primary: charcoal, secondary: violet, trim: bronze, skin: charcoal, boot: charcoal, bulky: 0.98, limbScale: 0.94, noLegs: true });

    // Layered tattered reaper robe + swirling translucent violet miasma wisps at lower hem!
    const robeMat = flatMat(0x231a33, 0.78, 0.10); robeMat.side = THREE.DoubleSide;
    addPart(bones.Hips, GEOS.taper6, robeMat, 0, -24.0, 0, Math.PI, 0, 0, 26.0, 48.0, 22.0);
    addPart(bones.Hips, GEOS.cone5, violetGlow, 0, -64.0, -4.0, Math.PI + 0.18, 0, 0, 14.0, 38.0, 13.0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(bones.Hips, GEOS.cone4, wispMat, Math.cos(a) * 18.0, -42.0 - (i % 2) * 12.0, Math.sin(a) * 16.0, Math.PI + 0.25, a, Math.sin(a) * 0.25, 7.2, 42.0, 5.2);
    }
    addPart(bones.Hips, GEOS.torus, wispMat, 0, -48.0, 0, Math.PI / 2, 0, 0, 22.0, 22.0, 3.2);

    // Pointed deep hooded reaper cowl + bone-white skull/plague mask!
    addPart(bones.Neck, GEOS.taper6, charcoal, 0, 4.5, 0, 0, 0, 0, 14.5, 16.0, 13.5);
    addPart(bones.Spine2, GEOS.curvedCape, robeMat, 0, -14.0, 4.5, 0.16, 0, 0, 25.0, 62.0, 14.0);
    addPart(bones.Spine2, GEOS.torus, bronze, 0, 18.8, 0.8, Math.PI / 2, 0, 0, 14.8, 13.5, 12.0);
    addPart(bones.Head, GEOS.headSphere, faceMat, 0, 9.6, 1.8, 0, -Math.PI / 2, 0, 9.2, 11.0, 9.8);
    addPart(bones.Head, GEOS.ico, bone, 0, 8.8, 10.6, 0.08, 0, 0, 6.2, 7.4, 3.2);
    addPart(bones.Head, GEOS.ico, charcoal, -2.6, 10.2, 12.8, 0, 0, 0, 1.8, 1.2, 1.0);
    addPart(bones.Head, GEOS.ico, charcoal, 2.6, 10.2, 12.8, 0, 0, 0, 1.8, 1.2, 1.0);
    // Deep pointed hooded cowl sweeping behind skull mask (matches Figma C07!)
    addPart(bones.Head, GEOS.halfTorus, charcoal, 0, 11.8, 0.6, Math.PI / 2, 0, Math.PI, 13.6, 13.2, 18.0);
    addPart(bones.Head, GEOS.cone5, charcoal, 0, 20.0, -9.8, -1.18, 0, 0, 12.8, 28.0, 12.8);

    // Huge Curved Reaper Scythe sweeping prominently beside hood + Glowing Amber Lantern hanging from tip (matches Figma C07!)
    const ironScythe = flatMat(0x3a3e4a, 0.30, 0.85);
    addPart(bones.RightHand, GEOS.cyl5, flatMat(0x3a2a1e), -8.0, 12.0, 38.0, Math.PI / 2 - 0.32, 0, 0, 2.6, 178.0, 2.6);
    addPart(bones.RightHand, GEOS.halfTorus, ironScythe, -8.0, 42.0, 118.0, 0.2, Math.PI / 2, 0.45, 34.0, 32.0, 14.0);
    addPart(bones.RightHand, GEOS.halfTorus, violetGlow, -8.0, 44.0, 120.0, 0.2, Math.PI / 2, 0.45, 35.6, 33.4, 7.0);
    // Hanging glowing amber lantern at scythe tip
    addPart(bones.RightHand, GEOS.cyl6, bronze, -8.0, 46.0, 146.0, Math.PI / 2, 0, 0, 1.6, 18.0, 1.6);
    addPart(bones.RightHand, GEOS.oct, ember, -8.0, 33.0, 148.0, 0, 0, 0, 7.2, 9.6, 7.2);

    // Swinging Brass Alchemical Censer in LeftHand + glowing purple orbit!
    const censer = new THREE.Group();
    censer.position.set(10.0, -14.0, 10.0);
    addPart(censer, GEOS.cyl6, bronze, 0, 5.0, 0, 0, 0, 0, 6.0, 2.8, 6.0);
    addPart(censer, GEOS.cyl6, bronze, 0, -5.0, 0, 0, 0, 0, 5.4, 2.8, 5.4);
    addPart(censer, GEOS.oct, ember, 0, 0, 0, 0, 0, 0, 5.2, 6.6, 5.2);
    if (bones.LeftHand) bones.LeftHand.add(censer);
    orbiter = censer;
  }

  // =========================================================================
  // 8. SPRITE626 — Comedic Gag Relief Grandpa (PRESERVED + FAIR ROSY SKIN!)
  // =========================================================================
  else if (def.id === 'sprite626') {
    const olive = flatMat(0x52662b);
    const brown = flatMat(0x633c20);
    const rim = flatMat(0x271c15);
    const lens = flatMat(0xe0f2fe, 0, 0, 0xbae6fd, 0.4);
    const cane = flatMat(0x714221);
    const skinMat = flatMat(0xf2c8ae);

    bootMeshes = attachPS2Body(bones, { primary: armorTexMat, secondary: olive, trim: brown, skin: skinMat, boot: brown, bulky: 1.06, limbScale: 0.96 });
    attachPS2Head(bones, 'sprite626', { skin: 0xf2c8ae, hair: 0xf8fafc, hairStyle: 'grandpa_tufts', noNose: true });
    addPart(bones.Head, GEOS.ico, flatMat(0xe89588), 0, 6.6, 12.2, 0, 0, 0, 2.5, 2.3, 2.6);
    [-4.0, 4.0].forEach((gx) => {
      addPart(bones.Head, GEOS.torus, rim, gx, 8.6, 11.4, 0, 0, 0, 3.8, 3.8, 2.8);
      addPart(bones.Head, GEOS.cyl6, lens, gx, 8.6, 11.4, Math.PI / 2, 0, 0, 3.2, 0.5, 3.2);
    });
    addPart(bones.Head, GEOS.halfTorus, rim, 0, 8.4, 11.4, 0, 0, 0, 1.4, 1.4, 1.8);
    addPart(bones.Spine2, GEOS.torus, brown, 0, 19.2, 2.0, Math.PI / 2, 0, 0, 11.2, 11.2, 13.0);
    addPart(bones.RightHand, GEOS.cyl5, cane, -6.5, 0, -34.0, Math.PI / 2, 0, 0, 2.4, 98.0, 2.4);
    addPart(bones.RightHand, GEOS.halfTorus, cane, -6.5, -8.2, 13.0, 0, Math.PI / 2, 0, 8.2, 8.2, 10.6);
  }

  // =========================================================================
  // 9. DR. MONEY (id: jay_money) — Super-Rich Businessman (Pinstripe Suit, Gold Shades, 24K Briefcase & Cash Aura!)
  // =========================================================================
  else if (def.id === 'jay_money') {
    const suit = flatMat(0x222731, 0.56, 0.14);
    const gold = flatMat(0xfbbf24, 0.24, 0.88, 0xb45309, 0.35, true);
    const emerald = flatMat(0x10b981, 0.36, 0.24, 0x059669, 0.48);
    const shirt = flatMat(0xf8fafc, 0.65, 0.05);
    const skinMat = flatMat(0xf2c9ae, 0.65, 0.02);

    bootMeshes = attachPS2Body(bones, { primary: armorTexMat, secondary: suit, trim: gold, skin: skinMat, boot: flatMat(0x111827, 0.32, 0.3), bulky: 0.98, limbScale: 0.96 });
    attachPS2Head(bones, 'jay_money', { skin: 0xf2c9ae, hair: 0x3b2416, hairStyle: 'swept_short' });

    // Gold aviator sunglasses & thick chain!
    [-4.2, 4.2].forEach((gx) => {
      addPart(bones.Head, GEOS.cyl6, flatMat(0x111827, 0.15, 0.9), gx, 9.6, 11.6, Math.PI / 2, 0, 0, 3.2, 1.6, 2.4);
      addPart(bones.Head, GEOS.torus, gold, gx, 9.6, 11.8, 0, 0, 0, 3.6, 2.8, 1.0);
    });
    addPart(bones.Spine2, GEOS.torus, gold, 0, 17.6, 4.6, Math.PI / 2 - 0.35, 0, 0, 9.6, 8.2, 3.2);
    addPart(bones.Spine2, GEOS.cone4, emerald, 0, 9.2, 11.8, Math.PI, 0, 0, 2.2, 18.0, 1.4);
    addPart(bones.Spine2, GEOS.taperInv, shirt, 0, 14.5, 10.6, 0, 0, 0, 5.4, 9.0, 1.8);

    // Floating swirling emerald-and-gold banknote orbiter!
    const cashOrb = new THREE.Group();
    cashOrb.position.set(-34.0, 20.0, 8.0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addPart(cashOrb, GEOS.roundedSlab, i % 2 ? emerald : gold, Math.cos(a) * 14.0, Math.sin(a * 2) * 5.0, Math.sin(a) * 14.0, 0.4, a, 0.3, 10.0, 5.2, 1.2);
    }
    if (bones.Spine2) bones.Spine2.add(cashOrb);
    orbiter = cashOrb;

    // Beveled 24-karat Executive Briefcase in RightHand!
    addPart(bones.RightHand, GEOS.roundedSlab, gold, -8.5, -14.0, 10.0, 0, Math.PI / 2, 0, 32.0, 22.0, 26.0);
    addPart(bones.RightHand, GEOS.torus, emerald, -8.5, -14.0, 10.0, 0, Math.PI / 2, 0, 12.2, 10.8, 12.0);
    addPart(bones.RightHand, GEOS.torus, gold, -8.5, -0.5, 10.0, 0, Math.PI / 2, 0, 6.2, 5.2, 2.0);
  }

  // =========================================================================
  // 10. KING JAN UN — Goofy Cartoon Parade Dictator (Oversized Gold-Star Cap, Medals, Megaphone & Toy Rocket!)
  // =========================================================================
  else if (def.id === 'king_jan_un') {
    const olive = flatMat(0x2f3c31, 0.68, 0.14);
    const crimson = flatMat(0xdc2626, 0.45, 0.18, 0x991b1b, 0.25);
    const brass = flatMat(0xfbbf24, 0.26, 0.85, 0xb45309, 0.30, true);
    const ivory = flatMat(0xf8fafc, 0.58, 0.08);
    const skinMat = flatMat(0xf5d0ba, 0.66, 0.02);

    bootMeshes = attachPS2Body(bones, { primary: armorTexMat, secondary: olive, trim: brass, skin: skinMat, boot: flatMat(0x1e2024, 0.45, 0.22), bulky: 1.18, limbScale: 1.05 });
    attachPS2Head(bones, 'king_jan_un', { skin: 0xf5d0ba, hair: 0x1f2024, hairStyle: 'swept_short' });

    // Comically Oversized Peaked Parade General's Cap + Giant Gold Star!
    addPart(bones.Head, GEOS.cyl6, olive, 0, 21.5, 0.5, -0.08, 0, 0, 17.5, 9.0, 18.0);
    addPart(bones.Head, GEOS.cyl6, flatMat(0x111827, 0.3, 0.5), 0, 17.0, 6.2, 0.22, 0, 0, 12.2, 2.0, 11.5);
    addPart(bones.Head, GEOS.oct, brass, 0, 22.8, 15.8, 0, 0, 0, 5.2, 5.2, 2.6);
    // Curved Brass Epaulettes + crimson sash torus + goofy medals!
    addPart(bones.LeftArm, GEOS.halfTorus, brass, 4.8, 6.5, 0, 0, Math.PI / 2, -0.25, 7.6, 4.2, 7.0);
    addPart(bones.RightArm, GEOS.halfTorus, brass, -4.8, 6.5, 0, 0, Math.PI / 2, 0.25, 7.6, 4.2, 7.0);
    addPart(bones.Spine2, GEOS.torus, crimson, 0, 6.5, 1.0, 0.12, 0, -0.58, 17.5, 17.0, 8.2);
    for (let m = 0; m < 4; m++) {
      addPart(bones.Spine2, GEOS.cyl6, m % 2 ? brass : flatMat(0x38bdf8, 0.3, 0.6), 7.5 + (m % 2) * 5.2, 12.5 - Math.floor(m / 2) * 6.0, 12.8, Math.PI / 2, 0, 0, 2.2, 1.4, 2.2);
    }
    // Goofy striped parade rocket strapped to his back!
    const rkt = new THREE.Group();
    rkt.position.set(14.0, 12.0, -18.0); rkt.rotation.set(-0.22, 0, -0.18);
    addPart(rkt, GEOS.cyl6, ivory, 0, 0, 0, 0, 0, 0, 6.2, 34.0, 6.2);
    addPart(rkt, GEOS.cyl6, crimson, 0, 6.0, 0, 0, 0, 0, 6.4, 6.5, 6.4);
    addPart(rkt, GEOS.cyl6, crimson, 0, -8.0, 0, 0, 0, 0, 6.4, 6.5, 6.4);
    addPart(rkt, GEOS.cone5, crimson, 0, 23.0, 0, 0, 0, 0, 6.4, 14.0, 6.4);
    if (bones.Spine2) bones.Spine2.add(rkt);
    // Brass Parade Megaphone in RightHand + Glowing Smartphone/RGB Headset (Terminally Online!)
    addPart(bones.RightHand, GEOS.cyl6, crimson, -7.0, 0, 8.0, Math.PI / 2, 0, 0, 3.6, 14.0, 3.6);
    addPart(bones.RightHand, GEOS.cone5, brass, -7.0, 0, 26.0, -Math.PI / 2, 0, 0, 10.5, 24.0, 10.5);
    addPart(bones.LeftHand, GEOS.roundedSlab, flatMat(0x111827, 0.2, 0.7), 6.0, 0, 10.0, -0.3, 0, 0, 10.0, 16.0, 6.2);
    addPart(bones.LeftHand, GEOS.roundedSlab, flatMat(0x38bdf8, 0.1, 0.2, 0x22d3ee, 2.2), 6.0, 0.5, 11.4, -0.3, 0, 0, 8.0, 13.0, 2.2);
    // Neon RGB Gamer Headset worn over his cap!
    addPart(bones.Head, GEOS.torus, flatMat(0x111827, 0.3, 0.5), 0, 14.0, 0.5, 0, 0, 0, 12.2, 12.2, 2.2);
    addPart(bones.Head, GEOS.cyl6, flatMat(0xec4899, 0.1, 0.2, 0xf43f5e, 2.6), 12.2, 9.5, 0.5, 0, 0, Math.PI / 2, 4.4, 3.2, 4.4);
    addPart(bones.Head, GEOS.cyl6, flatMat(0x22d3ee, 0.1, 0.2, 0x06b6d4, 2.6), -12.2, 9.5, 0.5, 0, 0, Math.PI / 2, 4.4, 3.2, 4.4);
    // Braided gold parade shoulder cord
    addPart(bones.Spine2, GEOS.torus, brass, -8.8, 12.8, 8.2, 0.4, 0.4, 0.2, 6.2, 6.2, 1.4);
  }

  // Hero silhouette polish accents (JB amber tactical buckle, Abu chest gem, Sprite626 knapsack, Dr. Money lapel pin, Uncle Lu gauge)
  if (def.id === 'jb') {
    addPart(bones.Spine2, GEOS.oct, flatMat(0x22d3ee, 0.2, 0.4, 0x06b6d4, 1.8), 0, 12.2, 13.0, 0, 0, 0, 3.0, 3.4, 1.8);
  } else if (def.id === 'abu') {
    addPart(bones.Spine2, GEOS.oct, flatMat(0x10b981, 0.2, 0.4, 0x34d399, 2.0), 0, 12.2, 13.8, 0, 0, 0, 4.8, 6.2, 2.6);
  } else if (def.id === 'uncle_lu') {
    addPart(bones.Spine2, GEOS.cyl6, flatMat(0xf59e0b, 0.25, 0.7), -9.0, 11.5, 12.5, Math.PI / 2, 0, 0, 3.6, 1.6, 3.6);
  } else if (def.id === 'sprite626') {
    addPart(bones.Spine2, GEOS.ico, flatMat(0x7c4d2b), 0, 8.2, -13.5, 0.08, 0, 0, 12.5, 13.5, 6.8, true);
    addPart(bones.Spine2, GEOS.cyl6, flatMat(0x9a643b), 0, 20.5, -14.0, 0, 0, Math.PI / 2, 4.2, 20.0, 4.2);
  } else if (def.id === 'jay_money') {
    addPart(bones.Spine2, GEOS.oct, flatMat(0x10b981, 0.2, 0.5, 0x34d399, 1.4), 7.2, 14.5, 12.0, 0, 0, 0, 1.8, 2.4, 1.0);
  }

  // Sculpted armored ankle/shin greaves & grounded boot caps (visible live 3D boot upgrades for all non-floating heroes!)
  if (def.id !== 'smoke') {
    const baseBootCol = def.id === 'jb' ? 0x161b26 : (def.id === 'abu' ? 0xd9a936 : (def.id === 'ultra' ? 0xb91c1c : (def.id === 'icy_bur' ? 0x2c4a6e : (def.id === 'jay_money' ? 0x141922 : 0x2a303c))));
    const greaveTrim = def.id === 'abu' || def.id === 'ultra' || def.id === 'jay_money' ? 0xfbbf24 : (def.id === 'jb' || def.id === 'uncle_lu' ? 0x22d3ee : 0x94a3b8);
    const bootM = flatMat(baseBootCol, 0.42, 0.45);
    const trimM = flatMat(greaveTrim, 0.30, 0.65);
    [bones.LeftFoot, bones.RightFoot].forEach((fb) => {
      if (!fb) return;
      const bCap = addPart(fb, GEOS.ico, bootM.clone(), 0, -2.5, 5.2, 0.15, 0, 0, 6.2, 4.4, 9.8, true);
      const bCuff = addPart(fb, GEOS.torus, trimM, 0, 3.5, 0.0, Math.PI / 2, 0, 0, 5.6, 5.6, 1.4);
      if (bCap) bootMeshes.push(bCap);
      if (bCuff) bootMeshes.push(bCuff);
    });
  }

  root.add(model);
  return { root, model, bones, bootMeshes, orbiter, wings, rigType: 'xbot', clips: xbotGltf.animations || [] };
}

// Real PolyHaven 1K Normal/Roughness PBR Dragon Scale Materials (zero flat blue clay!)
let _dragonScaleNor = null, _dragonScaleRough = null, _dragonWingTex = null;
function loadDragonScaleMaps() {
  if (!_dragonScaleNor) {
    const tl = new THREE.TextureLoader();
    _dragonScaleNor = tl.load('/assets/pbr/aerial_rocks_02_nor.jpg');
    _dragonScaleNor.wrapS = _dragonScaleNor.wrapT = THREE.RepeatWrapping;
    _dragonScaleNor.repeat.set(3.5, 3.5);
    _dragonScaleNor.colorSpace = THREE.NoColorSpace;
    _dragonScaleRough = tl.load('/assets/pbr/aerial_rocks_02_rough.jpg');
    _dragonScaleRough.wrapS = _dragonScaleRough.wrapT = THREE.RepeatWrapping;
    _dragonScaleRough.repeat.set(3.5, 3.5);
    _dragonScaleRough.colorSpace = THREE.NoColorSpace;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, '#c8d6e5'); g.addColorStop(0.55, '#9eb0c4'); g.addColorStop(1, '#dce9f5');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(0, i * 18); ctx.quadraticCurveTo(110, 40 + i * 38, 256, 25 + i * 44); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(18,24,38,0.35)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 14; i++) {
        ctx.beginPath(); ctx.moveTo(i * 18, 0); ctx.lineTo(i * 22 - 20, 256); ctx.stroke();
      }
      _dragonWingTex = new THREE.CanvasTexture(c);
      _dragonWingTex.colorSpace = THREE.SRGBColorSpace;
    }
  }
  return { nor: _dragonScaleNor, rough: _dragonScaleRough, wing: _dragonWingTex };
}
const DRAGON_MAT_CACHE = {};
function getDragonPBRMat(hex, emissive = 0x000000, ei = 0, _metal = 0.56, _rough = 0.42, isWing = false) {
  const key = `dr_toon_${hex}_${emissive}_${ei}_${isWing}`;
  if (!DRAGON_MAT_CACHE[key]) {
    const maps = isWing ? loadDragonScaleMaps() : null;
    DRAGON_MAT_CACHE[key] = createBotWToonMat({
      color: hex,
      emissive,
      emissiveIntensity: ei,
      map: isWing && maps ? maps.wing : null,
      transparent: isWing,
      opacity: isWing ? 0.90 : 1.0,
      rim: true,
      rimColor: isWing ? 0xe0f2fe : 0xfff3c4,
      rimStrength: isWing ? 0.22 : 0.28,
      rimPower: 2.6,
      specStrength: isWing ? 0.06 : 0.24,
      inkEdge: !isWing,
      side: isWing ? THREE.DoubleSide : THREE.FrontSide
    });
  }
  return DRAGON_MAT_CACHE[key];
}

// Cached BotW Cel-Shaded Monster & Minion Materials (inkEdge + stepped specular, ZERO raw MeshStandardMaterial!)
const MOB_MAT_CACHE = {};
function getMobMat(hex, emissive = 0x000000, ei = 0, doubleSide = false) {
  const key = `${hex}_${emissive}_${ei}_${doubleSide}`;
  if (!MOB_MAT_CACHE[key]) {
    MOB_MAT_CACHE[key] = createBotWToonMat({
      color: hex,
      emissive,
      emissiveIntensity: ei,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      rim: true,
      rimStrength: ei > 1 ? 0.12 : 0.22,
      specStrength: ei > 1 ? 0.08 : 0.20,
      inkEdge: ei <= 1.2
    });
  }
  return MOB_MAT_CACHE[key];
}

// ============================================================================
// 8 UNIQUE ANIMATED PS2/OSRS MONSTER & BOSS CONSTRUCTORS
// (Includes 10:00 Center River VOID LEVIATHAN & Endgame Base GUARDIAN DRAGONS!)
// ============================================================================
export function buildPS2JungleMonster(jb, dragonData = null) {
  const g = new THREE.Group();
  const type = jb.monsterType || 'wolf';
  const s = jb.scale || 1.0;

  if ((type === 'guardian_dragon' || type === 'sky_wyrm') && dragonData) {
    const isBlueGuard = type === 'guardian_dragon' && jb.team === 'blue';
    const variant = type === 'sky_wyrm' ? 'sky_wyrm' : (isBlueGuard ? 'blue_guardian' : 'red_guardian');
    const padColor = type === 'sky_wyrm' ? 0x38bdf8 : (isBlueGuard ? 0x38bdf8 : 0xef4444);
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 5.2, 24),
      new THREE.MeshBasicMaterial({ color: padColor, side: THREE.DoubleSide, transparent: true, opacity: 0.56 })
    );
    pad.rotation.x = -Math.PI / 2; pad.position.y = 0.10;
    g.add(pad);
    const dMesh = buildSculptedDragonFromGlb(dragonData, variant);
    if (dMesh) {
      g.add(dMesh);
      g.userData = { type, body: dMesh, pad, legs: [], wings: [], floaters: [], baseY: 0.4, ready: true, monsterType: type, isSculptedDragon: true, team: jb.team || 'blue' };
      return g;
    }
  }

  const padColor = jb.isGuardianDragon
    ? (jb.team === 'blue' ? 0x38bdf8 : 0xef4444)
    : (jb.isBoss ? 0xc084fc : (jb.buffType === 'blue' ? 0x38bdf8 : (jb.buffType === 'red' ? 0xf97316 : 0xfbbf24)));
  const pad = new THREE.Mesh(
    new THREE.RingGeometry(jb.isBoss ? 4.4 : (jb.isMinionAdd ? 1.5 : 2.5), jb.isBoss ? 5.2 : (jb.isMinionAdd ? 1.95 : 3.25), jb.isBoss ? 24 : 18),
    new THREE.MeshBasicMaterial({ color: padColor, side: THREE.DoubleSide, transparent: true, opacity: jb.isMinionAdd ? 0.34 : 0.56 })
  );
  pad.rotation.x = -Math.PI / 2; pad.position.y = 0.10;
  g.add(pad);
  if (!jb.isMinionAdd) {
    const padOuter = new THREE.Mesh(
      new THREE.RingGeometry(jb.isBoss ? 5.9 : 3.7, jb.isBoss ? 6.35 : 4.05, 8),
      new THREE.MeshBasicMaterial({ color: padColor, side: THREE.DoubleSide, transparent: true, opacity: 0.34 })
    );
    padOuter.rotation.x = -Math.PI / 2; padOuter.position.y = 0.11;
    g.add(padOuter);
  }

  const body = new THREE.Group(); g.add(body);
  const anim = { type, body, pad, legs: [], wings: [], floaters: [], baseY: 0 };

  if (type === 'wolf') {
    // OSRS Cerberus × BotW Gloom-Hound Boss (Massive Armored 3-Headed Spectral Hellhound!)
    const isAlpha = !jb.isMinionAdd;
    const hide = getMobMat(isAlpha ? 0x2c3c52 : 0x4b5563);
    const chest = getMobMat(0xe2e8f0);
    const armor = getMobMat(isAlpha ? 0x1a2230 : 0x334155);
    const gold = getMobMat(0xdca83b, 0x8f5b12, 0.35);
    const rune = getMobMat(isAlpha ? 0xf97316 : 0x38bdf8, isAlpha ? 0xea580c : 0x0ea5e9, 2.6);
    const fang = getMobMat(0xfef9c3);
    body.scale.setScalar((isAlpha ? 1.72 : 1.12) * s);
    addPart(body, GEOS.ico, hide, 0, 1.92, 0.55, 0.14, 0, 0, 1.24, 1.08, 1.48, true);
    addPart(body, GEOS.ico, chest, 0, 1.88, 1.22, 0.25, 0, 0, 0.90, 0.92, 0.78, true);
    addPart(body, GEOS.ico, hide, 0, 1.66, -0.98, -0.10, 0, 0, 0.94, 0.86, 1.32, true);
    addPart(body, GEOS.ico, armor, 0, 2.48, 0.45, 0.1, 0, 0, 1.18, 0.42, 0.85, true);
    addPart(body, GEOS.torus, rune, 0, 2.25, 1.32, Math.PI / 2 - 0.35, 0, 0, 0.98, 0.92, 0.22);
    if (isAlpha) {
      for (let sp = -2; sp <= 2; sp++) {
        addPart(body, GEOS.cone4, sp % 2 === 0 ? rune : gold, 0, 2.95 - Math.abs(sp) * 0.18, 0.8 - sp * 0.58, -0.58, 0, 0, 0.24, 1.25 - Math.abs(sp) * 0.12, 0.32);
      }
    }
    const mkHead = (ox, oy, oz, yaw, colMat, hs = 1) => {
      const hg = new THREE.Group(); hg.position.set(ox, oy, oz); hg.rotation.y = yaw; hg.scale.setScalar(hs);
      addPart(hg, GEOS.ico, hide, 0, 0, 0.2, 0.08, 0, 0, 0.66, 0.54, 0.82, true);
      addPart(hg, GEOS.ico, armor, 0, 0.18, 0.35, 0.06, 0, 0, 0.50, 0.22, 0.46);
      addPart(hg, GEOS.taper6, armor, 0, -0.06, 0.88, Math.PI / 2 + 0.06, 0, 0, 0.26, 0.84, 0.24);
      addPart(hg, GEOS.cone4, fang, 0.18, -0.26, 1.16, Math.PI, 0, 0, 0.09, 0.28, 0.09);
      addPart(hg, GEOS.cone4, fang, -0.18, -0.26, 1.16, Math.PI, 0, 0, 0.09, 0.28, 0.09);
      addPart(hg, GEOS.cone4, hide, 0.34, 0.56, -0.02, -0.22, 0, -0.28, 0.20, 0.68, 0.24);
      addPart(hg, GEOS.cone4, hide, -0.34, 0.56, -0.02, -0.22, 0, 0.28, 0.20, 0.68, 0.24);
      addPart(hg, GEOS.ico, colMat, 0.25, 0.15, 0.72, 0, 0, 0, 0.12, 0.08, 0.09);
      addPart(hg, GEOS.ico, colMat, -0.25, 0.15, 0.72, 0, 0, 0, 0.12, 0.08, 0.09);
      return hg;
    };
    body.add(mkHead(0, 2.65, 1.82, 0, rune, 1.10));
    if (isAlpha) {
      const hL = mkHead(1.12, 2.30, 1.44, 0.42, getMobMat(0x22d3ee, 0x06b6d4, 2.5), 0.86);
      const hR = mkHead(-1.12, 2.30, 1.44, -0.42, getMobMat(0xfde047, 0xf59e0b, 2.5), 0.86);
      body.add(hL, hR); anim.floaters.push(hL, hR);
    }
    const tail = new THREE.Group(); tail.position.set(0, 1.92, -1.85);
    addPart(tail, GEOS.cone5, chest, 0, 0.36, -0.92, -1.18, 0, 0, 0.34, 1.88, 0.34);
    addPart(tail, GEOS.oct, rune, 0, 0.78, -1.68, 0, 0, 0, 0.34, 0.44, 0.34);
    body.add(tail); anim.floaters.push(tail);
    [[-0.60, 0.92], [0.60, 0.92], [-0.56, -1.02], [0.56, -1.02]].forEach(([lx, lz]) => {
      const lg = new THREE.Group(); lg.position.set(lx, 1.40, lz);
      addPart(lg, GEOS.cyl6, hide, 0, -0.58, 0, lz > 0 ? 0.08 : -0.14, 0, 0, 0.28, 1.24, 0.30, true);
      addPart(lg, GEOS.ico, armor, 0, -1.18, 0.16, 0, 0, 0, 0.30, 0.24, 0.38);
      body.add(lg); anim.legs.push(lg);
    });
  } else if (type === 'raptor') {
    // OSRS Zulrah × Jade Serpent Sovereign Boss (Layered Feathered Sun-Crest Hood & Counter-Spinning Jade Halos!)
    const isMat = !jb.isMinionAdd;
    const scale = getMobMat(isMat ? 0x0f766e : 0x15803d);
    const belly = getMobMat(0xfef08a);
    const gold = getMobMat(0xf59e0b, 0xd97706, 0.45);
    const eye = getMobMat(0xfef08a, 0xf59e0b, 2.8);
    const jadeGlow = getMobMat(0x4ade80, 0x16a34a, 2.2);
    const fang = getMobMat(0xf8fafc);
    body.scale.setScalar((isMat ? 1.76 : 1.14) * s);
    addPart(body, GEOS.torus, scale, 0, 0.62, 0, Math.PI / 2, 0, 0, 1.78, 1.78, 1.32, true);
    addPart(body, GEOS.torus, gold, 0, 0.98, 0.08, Math.PI / 2, 0, 0, 1.38, 1.38, 0.62);
    addPart(body, GEOS.torus, belly, 0, 1.26, 0.12, Math.PI / 2, 0, 0, 1.12, 1.12, 0.92);
    const neck = new THREE.Group(); neck.position.set(0, 1.34, 0.25);
    addPart(neck, GEOS.cyl6, scale, 0, 1.35, 0.24, 0.28, 0, 0, 0.68, 2.7, 0.68, true);
    addPart(neck, GEOS.ico, belly, 0, 1.35, 0.70, 0.28, 0, 0, 0.48, 1.24, 0.24);
    addPart(neck, GEOS.ico, scale, 0, 2.52, 0.35, -0.1, 0, 0, 2.15, 1.48, 0.42, true);
    addPart(neck, GEOS.ico, gold, 0, 2.52, 0.46, -0.1, 0, 0, 1.62, 1.10, 0.32);
    if (isMat) {
      for (let pf = -3; pf <= 3; pf++) {
        addPart(neck, GEOS.cone4, pf % 2 === 0 ? gold : jadeGlow, pf * 0.56, 3.35 - Math.abs(pf) * 0.22, 0.20, -0.22, 0, -pf * 0.32, 0.18, 1.38 - Math.abs(pf) * 0.12, 0.24);
      }
    }
    addPart(neck, GEOS.ico, scale, 0, 3.12, 1.12, 0.1, 0, 0, 0.76, 0.58, 1.04, true);
    addPart(neck, GEOS.ico, eye, 0.40, 3.22, 1.56, 0, 0, 0, 0.14, 0.11, 0.12);
    addPart(neck, GEOS.ico, eye, -0.40, 3.22, 1.56, 0, 0, 0, 0.14, 0.11, 0.12);
    addPart(neck, GEOS.cone4, fang, 0.24, 2.72, 1.78, Math.PI, 0, 0, 0.11, 0.44, 0.11);
    addPart(neck, GEOS.cone4, fang, -0.24, 2.72, 1.78, Math.PI, 0, 0, 0.11, 0.44, 0.11);
    body.add(neck); anim.floaters.push(neck);
    anim.floaters.push(addPart(body, GEOS.torus, eye, 0, 3.45, 0.1, Math.PI / 2, 0, 0, 1.98, 1.98, 0.14));
    if (isMat) anim.floaters.push(addPart(body, GEOS.torus, jadeGlow, 0, 2.25, 0.1, Math.PI / 2, 0.35, 0, 2.45, 2.45, 0.12));
  } else if (type === 'blue_buff') {
    // Ancient Sheikah-Owl Colossus Boss (Marble & Bronze Guardian, Curved Tapered Pinions — ZERO white plank wings!)
    const marble = getMobMat(0xdcd6c8);
    const slate = getMobMat(0x283548);
    const gold = getMobMat(0xe0aa38, 0x9c6812, 0.30);
    const sapphire = getMobMat(0x2ea8e8, 0x0284c7, 1.35);
    const azureFeath = getMobMat(0x4f7fa8, 0x0284c7, 0.45);
    body.scale.setScalar(1.58 * s);
    anim.baseY = 0.78;
    addPart(body, GEOS.ico, marble, 0, 2.95, 0, 0.08, 0, 0, 1.62, 2.08, 1.38, true);
    addPart(body, GEOS.ico, slate, 0, 3.15, 0.95, 0, 0, 0, 1.24, 1.12, 0.56, true);
    addPart(body, GEOS.torus, gold, 0, 3.18, 1.36, 0, 0, 0, 0.76, 0.76, 0.14);
    anim.floaters.push(addPart(body, GEOS.oct, sapphire, 0, 3.18, 1.52, 0, 0, 0, 0.58, 0.92, 0.36));
    anim.floaters.push(addPart(body, GEOS.torus, sapphire, 0, 3.25, 0, Math.PI / 2, 0, 0, 2.38, 2.38, 0.12));
    anim.floaters.push(addPart(body, GEOS.torus, gold, 0, 4.15, -0.3, Math.PI / 2.6, 0, 0, 2.68, 2.68, 0.12));
    addPart(body, GEOS.headSphere, marble, 0, 4.85, 0.42, 0, 0, 0, 1.04, 1.00, 1.06, true);
    addPart(body, GEOS.cone4, gold, 0, 4.68, 1.66, Math.PI / 2 + 0.25, 0, 0, 0.38, 1.10, 0.38);
    addPart(body, GEOS.cone4, gold, 0.76, 5.72, 0.15, -0.22, 0, -0.38, 0.24, 1.22, 0.32);
    addPart(body, GEOS.cone4, gold, -0.76, 5.72, 0.15, -0.22, 0, 0.38, 0.24, 1.22, 0.32);
    addPart(body, GEOS.ico, sapphire, 0.38, 4.92, 1.30, 0, 0, 0, 0.17, 0.11, 0.12);
    addPart(body, GEOS.ico, sapphire, -0.38, 4.92, 1.30, 0, 0, 0, 0.17, 0.11, 0.12);
    [-1, 1].forEach((sd) => {
      const fist = new THREE.Group(); fist.position.set(sd * 2.48, 2.35, 1.32);
      addPart(fist, GEOS.ico, marble, 0, 0, 0, 0, 0, 0, 0.68, 0.64, 0.82, true);
      addPart(fist, GEOS.oct, sapphire, 0, 0, 0.68, 0, 0, 0, 0.34, 0.40, 0.30);
      body.add(fist); anim.floaters.push(fist);
    });
    const mkWing = (side) => {
      const wg = new THREE.Group(); wg.position.set(side * 1.28, 3.62, -0.18);
      // Curved tapered golden spar + 5 swept layered feather pinion blades!
      addPart(wg, GEOS.taper6, gold, side * 1.75, 0.55, 0.05, 0, -side * 0.20, -side * 1.32, 0.26, 3.6, 0.30, true);
      for (let pf = 0; pf < 5; pf++) {
        const span = 1.15 + pf * 0.72;
        const len = 2.65 + (pf < 3 ? pf * 0.55 : (4 - pf) * 0.45);
        const fMat = pf % 2 === 0 ? marble : (pf === 4 ? sapphire : azureFeath);
        addPart(wg, GEOS.cone4, fMat, side * span, 0.25 - pf * 0.18, -0.45 - pf * 0.28, -0.38, -side * (0.28 + pf * 0.08), -side * (1.72 + pf * 0.06), 0.36, len, 0.16, pf < 3);
      }
      return wg;
    };
    const wL = mkWing(1), wR = mkWing(-1);
    body.add(wL, wR); anim.wings.push(wL, wR);
    [-0.84, 0.84].forEach((lx) => {
      const lg = new THREE.Group(); lg.position.set(lx, 1.52, 0);
      addPart(lg, GEOS.cyl6, gold, 0, -0.72, 0, 0, 0, 0, 0.32, 1.44, 0.32, true);
      addPart(lg, GEOS.cone4, slate, 0, -1.42, 0.36, Math.PI / 2, 0, 0, 0.44, 0.82, 0.34);
      body.add(lg); anim.legs.push(lg);
    });
  } else if (type === 'red_buff') {
    // BotW Igneo Talus × OSRS TzTok-Jad Volcanic War-Titan Boss!
    const hide = getMobMat(0x423029);
    const leather = getMobMat(0x281913);
    const iron = getMobMat(0x222731);
    const tusk = getMobMat(0xfef3c7);
    const ember = getMobMat(0xff5500, 0xf97316, 2.8);
    body.scale.setScalar(1.74 * s);
    addPart(body, GEOS.ico, hide, 0, 3.05, 0, 0, 0, 0, 1.98, 2.02, 1.56, true);
    addPart(body, GEOS.torus, leather, 0, 1.68, 0, Math.PI / 2, 0, 0, 1.48, 1.24, 1.85, true);
    addPart(body, GEOS.ico, iron, 2.08, 4.35, 0.1, 0, 0, -0.25, 1.38, 1.06, 1.34, true);
    addPart(body, GEOS.ico, iron, -2.08, 4.35, 0.1, 0, 0, 0.25, 1.24, 0.94, 1.22, true);
    for (let k = 0; k < 4; k++) {
      addPart(body, GEOS.cone4, ember, 2.45 + k * 0.22, 5.25 - k * 0.22, -0.5 + k * 0.38, -0.2, 0, -0.55, 0.28, 1.42, 0.28);
    }
    addPart(body, GEOS.ico, hide, 0, 4.92, 0.45, 0, 0, 0, 1.12, 1.04, 1.06, true);
    addPart(body, GEOS.ico, ember, 0.38, 5.02, 1.42, 0, 0, -0.18, 0.20, 0.13, 0.12);
    addPart(body, GEOS.ico, ember, -0.38, 5.02, 1.42, 0, 0, 0.18, 0.20, 0.13, 0.12);
    [-1, 1].forEach((sd) => {
      addPart(body, GEOS.cone4, tusk, sd * 1.15, 5.75, 0.25, -0.25, 0, -sd * 0.72, 0.30, 1.75, 0.30);
      addPart(body, GEOS.cone4, tusk, sd * 0.52, 4.65, 1.42, -0.8, sd * 0.2, -sd * 0.3, 0.20, 1.02, 0.20);
    });
    anim.floaters.push(addPart(body, GEOS.oct, ember, 0, 2.85, 1.56, 0, 0, 0, 0.72, 0.98, 0.42));
    anim.floaters.push(addPart(body, GEOS.torus, ember, 0, 2.85, 0, Math.PI / 2, 0, 0, 2.55, 2.55, 0.16));
    for (let cb = 0; cb < 3; cb++) {
      const a = (cb / 3) * Math.PI * 2;
      const bld = new THREE.Group(); bld.position.set(Math.cos(a) * 2.95, 3.6 + (cb % 2) * 0.8, Math.sin(a) * 2.95);
      addPart(bld, GEOS.ico, iron, 0, 0, 0, 0, 0, 0, 0.52, 0.46, 0.52);
      addPart(bld, GEOS.oct, ember, 0, 0.1, 0, 0, 0, 0, 0.60, 0.22, 0.60);
      body.add(bld); anim.floaters.push(bld);
    }
    const club = new THREE.Group(); club.position.set(-2.55, 2.05, 1.2);
    addPart(club, GEOS.cyl5, leather, 0, 0, 0.95, Math.PI / 2, 0, 0, 0.28, 2.65, 0.28, true);
    addPart(club, GEOS.cyl6, iron, 0, 0.1, 2.65, 0, 0, Math.PI / 2, 0.72, 1.55, 0.72, true);
    addPart(club, GEOS.oct, ember, 0, 0.15, 3.55, 0, 0, 0, 0.56, 0.56, 0.56);
    body.add(club);
    anim.legs.push(addPart(body, GEOS.cyl6, iron, -0.94, 0.86, 0, 0, 0, 0, 0.72, 1.72, 0.76, true));
    anim.legs.push(addPart(body, GEOS.cyl6, iron, 0.94, 0.86, 0, 0, 0, 0, 0.72, 1.72, 0.76, true));
  } else if (type === 'krug') {
    // BotW Stone Talus Colossus Boss (Terraced Mossy Boulders + Signature Glowing Crystal Ore Weak-Point Spire!)
    const isAncient = !jb.isMinionAdd;
    const rock = getMobMat(isAncient ? 0x6e736b : 0x3b3336);
    const moss = getMobMat(0x4d923a);
    const armor = getMobMat(0x7c4028);
    const lava = getMobMat(0x38bdf8, 0x0ea5e9, 2.8);
    const gold = getMobMat(0xfde047, 0xeab308, 1.8);
    body.scale.setScalar((isAncient ? 1.75 : 1.04) * s);
    addPart(body, GEOS.ico, rock, 0, 1.78, -0.1, 0.12, 0, 0, 1.98, 1.48, 2.02, true);
    addPart(body, GEOS.ico, moss, 0, 2.52, -0.15, 0.18, 0, 0, 1.68, 0.65, 1.68);
    addPart(body, GEOS.ico, armor, -1.65, 2.45, 0.25, 0, 0, 0.25, 0.92, 0.52, 1.05);
    addPart(body, GEOS.ico, armor, 1.65, 2.45, 0.25, 0, 0, -0.25, 0.92, 0.52, 1.05);
    const spire = new THREE.Group(); spire.position.set(0, 3.15, -0.35);
    for (let sp = -1; sp <= 1; sp++) {
      addPart(spire, GEOS.cone4, sp === 0 ? gold : lava, sp * 0.55, 0.45 - Math.abs(sp) * 0.2, -Math.abs(sp) * 0.15, -0.28, 0, -sp * 0.36, 0.36, 1.65 - Math.abs(sp) * 0.28, 0.40);
    }
    body.add(spire); anim.floaters.push(spire);
    addPart(body, GEOS.ico, rock, 0, 1.56, 1.85, 0.12, 0, 0, 0.86, 0.64, 0.76, true);
    addPart(body, GEOS.cyl6, lava, 0, 1.78, 2.48, 0, 0, Math.PI / 2, 0.13, 0.96, 0.11);
    addPart(body, GEOS.ico, rock, 2.28, 1.24, 0.92, 0, 0, 0, 1.08, 0.98, 1.16, true);
    addPart(body, GEOS.ico, rock, -2.28, 1.24, 0.92, 0, 0, 0, 1.08, 0.98, 1.16, true);
    addPart(body, GEOS.oct, gold, 2.28, 1.36, 1.98, 0, 0, 0, 0.46, 0.46, 0.36);
    addPart(body, GEOS.oct, gold, -2.28, 1.36, 1.98, 0, 0, 0, 0.46, 0.46, 0.36);
    anim.legs.push(addPart(body, GEOS.cyl6, rock, -0.96, 0.54, -0.15, 0, 0, 0, 0.64, 1.08, 0.68, true));
    anim.legs.push(addPart(body, GEOS.cyl6, rock, 0.96, 0.54, -0.15, 0, 0, 0, 0.64, 1.08, 0.68, true));
  } else if (type === 'void_leviathan') {
    // OSRS GREAT OLM — Colossal Coiled Crystal-Horned Eldritch Dragon w/ Twin Floating Clawed Hands!
    const bone = getMobMat(0xe5e0f0);
    const scale = getMobMat(0x2a1442);
    const glow = getMobMat(0xe879f9, 0xc084fc, 3.2);
    const gold = getMobMat(0xfbbf24, 0xd97706, 1.8);
    body.scale.setScalar(1.78 * s);
    addPart(body, GEOS.torus, scale, 0, 0.95, 0, Math.PI / 2, 0, 0, 4.1, 4.1, 1.65);
    addPart(body, GEOS.cyl6, scale, 0, 3.6, -0.4, 0.14, 0, 0, 2.35, 6.2, 2.45, true);
    addPart(body, GEOS.cyl6, bone, 0, 7.2, 0.6, 0.34, 0, 0, 1.65, 4.6, 1.75);
    for (let i = 0; i < 5; i++) {
      addPart(body, GEOS.cone4, i % 2 ? gold : glow, 0, 2.8 + i * 1.45, -2.0 + i * 0.12, -0.58, 0, 0, 0.72, 2.45, 0.72);
    }
    // Signature Great Olm wide horned skull
    const head = new THREE.Group(); head.position.set(0, 9.8, 2.6);
    addPart(head, GEOS.ico, bone, 0, 0, 0, 0, 0, 0, 2.15, 1.35, 2.35);
    addPart(head, GEOS.taper6, scale, 0, -0.35, 1.85, Math.PI / 2 + 0.12, 0, 0, 0.78, 1.95, 0.42);
    addPart(head, GEOS.ico, glow, 0.85, 0.35, 1.45, 0, 0, 0, 0.32, 0.22, 0.18);
    addPart(head, GEOS.ico, glow, -0.85, 0.35, 1.45, 0, 0, 0, 0.32, 0.22, 0.18);
    [-1, 1].forEach((sd) => {
      addPart(head, GEOS.cone4, glow, sd * 1.45, 1.55, -0.65, -0.7, 0, -sd * 0.45, 0.42, 3.2, 0.42);
      addPart(head, GEOS.cone4, gold, sd * 1.75, 0.25, -0.85, -0.2, sd * 0.4, -sd * 1.1, 0.30, 1.9, 0.36);
    });
    body.add(head);
    // Iconic Twin Floating Detached Great Olm Clawed Hands!
    [-1, 1].forEach((side) => {
      const hand = new THREE.Group(); hand.position.set(side * 5.2, 4.8, 2.6);
      addPart(hand, GEOS.ico, bone, 0, 0, 0, 0, 0, 0, 1.25, 0.85, 1.45);
      addPart(hand, GEOS.cone4, glow, -0.5, -0.1, 1.3, Math.PI / 2, 0, 0, 0.26, 1.5, 0.26);
      addPart(hand, GEOS.cone4, glow, 0, -0.1, 1.4, Math.PI / 2, 0, 0, 0.28, 1.65, 0.28);
      addPart(hand, GEOS.cone4, glow, 0.5, -0.1, 1.3, Math.PI / 2, 0, 0, 0.26, 1.5, 0.26);
      body.add(hand); anim.floaters.push(hand);
    });
    anim.floaters.push(addPart(body, GEOS.torus, glow, 0, 8.6, 0, Math.PI / 2, 0, 0, 5.4, 5.4, 0.38));
    anim.floaters.push(addPart(body, GEOS.torus, gold, 0, 4.6, 0, Math.PI / 2, 0, 0, 5.9, 5.9, 0.30));
  } else if (type === 'stag') {
    // BotW Lord of the Mountain × OSRS Hunllef Spirit-Elk Boss (6-Tine Crystal Antlers & Armored Mantle!)
    const coat = getMobMat(0x285f70);
    const chest = getMobMat(0x8be9f5);
    const gold = getMobMat(0xe5b242, 0x9c6d14, 0.35);
    const antler = getMobMat(0x4ade80, 0x22c55e, 2.0);
    const hoof = getMobMat(0x16323d);
    const eye = getMobMat(0x7dd3fc, 0x38bdf8, 2.6);
    body.scale.setScalar(1.56 * s);
    addPart(body, GEOS.ico, coat, 0, 1.92, 0.25, 0.05, 0, 0, 1.12, 1.02, 1.65, true);
    addPart(body, GEOS.ico, chest, 0, 2.08, 1.12, 0, 0, 0, 0.92, 0.88, 0.84, true);
    addPart(body, GEOS.ico, gold, 0, 2.55, 0.15, 0.05, 0, 0, 0.82, 0.26, 0.82);
    addPart(body, GEOS.cyl6, coat, 0, 2.88, 1.45, 0.35, 0, 0, 0.46, 1.38, 0.46, true);
    addPart(body, GEOS.ico, coat, 0, 3.62, 1.82, 0.08, 0, 0, 0.60, 0.56, 0.90, true);
    addPart(body, GEOS.ico, eye, 0.30, 3.70, 2.22, 0, 0, 0, 0.11, 0.08, 0.11);
    addPart(body, GEOS.ico, eye, -0.30, 3.70, 2.22, 0, 0, 0, 0.11, 0.08, 0.11);
    [-1, 1].forEach((sd) => {
      addPart(body, GEOS.cyl5, antler, sd * 0.48, 4.42, 1.60, -0.25, 0, -sd * 0.52, 0.11, 1.85, 0.11);
      addPart(body, GEOS.cone4, antler, sd * 1.06, 5.20, 1.38, -0.35, 0, -sd * 0.18, 0.16, 1.24, 0.16);
      addPart(body, GEOS.cone4, eye, sd * 0.72, 4.58, 1.96, 0.5, 0, -sd * 0.3, 0.11, 0.86, 0.11);
      addPart(body, GEOS.cone4, antler, sd * 1.48, 4.92, 1.15, -0.1, 0, -sd * 0.85, 0.12, 0.92, 0.12);
    });
    anim.floaters.push(addPart(body, GEOS.oct, gold, 0, 5.15, 1.42, 0, 0, 0, 0.38, 0.58, 0.38));
    [[-0.48, 0.90], [0.48, 0.90], [-0.45, -0.82], [0.45, -0.82]].forEach(([lx, lz]) => {
      const lg = new THREE.Group(); lg.position.set(lx, 1.48, lz);
      addPart(lg, GEOS.cyl5, coat, 0, -0.66, 0, 0, 0, 0, 0.20, 1.32, 0.20, true);
      addPart(lg, GEOS.torus, gold, 0, -1.12, 0, Math.PI / 2, 0, 0, 0.18, 0.18, 0.32);
      addPart(lg, GEOS.cyl6, hoof, 0, -1.32, 0.06, 0, 0, 0, 0.18, 0.24, 0.22);
      body.add(lg); anim.legs.push(lg);
    });
  } else if (type === 'beetle' || type === 'toad') {
    // OSRS Kalphite Queen × Armored Scarab Boss (Curved Domed Elytra Carapace Shells — ZERO yellow plank wings!)
    const isDire = type === 'beetle';
    const shell = getMobMat(isDire ? 0x3b284e : 0x296952);
    const gold = getMobMat(isDire ? 0xe6a130 : 0x8ecf5e, isDire ? 0x9c5510 : 0x2f6d24, 0.28);
    const wingM = getMobMat(isDire ? 0xf59e0b : 0x4ade80, isDire ? 0xb45309 : 0x16a34a, 0.55, true);
    const eye = getMobMat(isDire ? 0xff7a1a : 0xfef08a, isDire ? 0xea580c : 0xeab308, 1.8);
    body.scale.setScalar(1.54 * s);
    anim.baseY = 0.88;
    addPart(body, GEOS.ico, shell, 0, 1.52, -0.68, -0.15, 0, 0, 1.38, 1.02, 1.92, true);
    addPart(body, GEOS.torus, gold, 0, 1.62, -0.22, Math.PI / 2, 0, 0, 1.24, 1.24, 0.20);
    addPart(body, GEOS.torus, gold, 0, 1.48, -0.98, Math.PI / 2, 0, 0, 1.02, 1.02, 0.18);
    addPart(body, GEOS.ico, shell, 0, 1.84, 1.02, 0.2, 0, 0, 0.96, 0.78, 1.02, true);
    addPart(body, GEOS.cone4, gold, 0, 2.38, 1.78, -0.45, 0, 0, 0.22, 1.08, 0.28);
    addPart(body, GEOS.ico, eye, 0.40, 2.02, 1.76, 0, 0, 0, 0.14, 0.10, 0.11);
    addPart(body, GEOS.ico, eye, -0.40, 2.02, 1.76, 0, 0, 0, 0.14, 0.10, 0.11);
    anim.floaters.push(addPart(body, GEOS.oct, eye, 0, 2.85, -0.15, 0, 0, 0, 0.42, 0.62, 0.42));
    [-1, 1].forEach((sd) => {
      addPart(body, GEOS.cone4, gold, sd * 0.46, 1.58, 2.28, Math.PI / 2, sd * 0.32, 0, 0.20, 1.12, 0.20);
      // Curved raised armored elytra wing-cover shells + sleek tapered amber inner veil!
      const wg1 = new THREE.Group(); wg1.position.set(sd * 0.72, 2.08, -0.18);
      addPart(wg1, GEOS.ico, gold, sd * 0.95, 0.28, -0.65, -0.18, -sd * 0.48, sd * 0.42, 0.88, 0.26, 1.85, true);
      addPart(wg1, GEOS.ico, shell, sd * 0.95, 0.36, -0.65, -0.18, -sd * 0.48, sd * 0.42, 0.72, 0.24, 1.62);
      const wg2 = new THREE.Group(); wg2.position.set(sd * 0.72, 1.92, -0.48);
      addPart(wg2, GEOS.cone4, wingM, sd * 1.48, 0.08, -0.58, -0.14, -sd * 0.56, -sd * 1.48, 0.55, 2.45, 0.12);
      body.add(wg1, wg2); anim.wings.push(wg1, wg2);
      [0.45, -0.45, -1.2].forEach((lz) => {
        const lg = new THREE.Group(); lg.position.set(sd * 1.24, 0.96, lz);
        addPart(lg, GEOS.cyl5, shell, sd * 0.38, -0.36, 0, 0, 0, sd * 0.52, 0.16, 1.18, 0.16, true);
        body.add(lg); anim.legs.push(lg);
      });
    });
  } else {
    // Sculpted PBR-Scaled Sovereign Guardian Dragons (Blue Cobalt/Gold, Red Obsidian/Crimson, Sun-Gold/Emerald Skywyrm!)
    const isBlueGuard = type === 'guardian_dragon' && jb.team === 'blue';
    const isGuard = type === 'guardian_dragon';
    const scales = getDragonPBRMat(isGuard ? (isBlueGuard ? 0x1e40af : 0x26171d) : 0xd9a42f, isGuard ? (isBlueGuard ? 0x0b1f54 : 0x2b080e) : 0x452d05, 0.20, 0.64, 0.36);
    const darkScale = getDragonPBRMat(isGuard ? (isBlueGuard ? 0x0f1f48 : 0x150a0d) : 0x0d5c46, 0x000000, 0, 0.54, 0.44);
    const belly = getDragonPBRMat(isGuard ? (isBlueGuard ? 0xf5c542 : 0xbe123c) : 0xfde68a, isGuard ? (isBlueGuard ? 0x92400e : 0x7f1d1d) : 0x92400e, 0.22, 0.74, 0.30);
    const horn = getDragonPBRMat(0xf5ead2, 0x000000, 0, 0.22, 0.52);
    const fire = getMobMat(isBlueGuard ? 0x38bdf8 : (isGuard ? 0xff5500 : 0x34d399), isBlueGuard ? 0x0ea5e9 : (isGuard ? 0xf97316 : 0x10b981), 2.1);
    const wingMem = getDragonPBRMat(isGuard ? (isBlueGuard ? 0x2563eb : 0x991b1b) : 0x059669, isBlueGuard ? 0x38bdf8 : (isGuard ? 0xf97316 : 0x34d399), 0.38, 0.14, 0.56, true);
    body.scale.setScalar((isGuard ? 1.38 : 1.50) * s);
    anim.baseY = 2.1;
    addPart(body, GEOS.dragonTorso, scales, 0, 2.35, 0.15, 0.08, 0, 0, 1.08, 0.94, 1.20, true);
    addPart(body, GEOS.ico, belly, 0, 1.56, 0.18, 0.08, 0, 0, 0.96, 0.44, 1.90);
    addPart(body, GEOS.oct, fire, 0, 2.25, 2.05, 0, 0, 0, 0.72, 0.72, 0.72);
    for (let sp = -1; sp <= 2; sp++) {
      addPart(body, GEOS.cone4, sp % 2 === 0 ? belly : horn, 0, 3.60, sp * 1.1 - 0.5, -0.42, 0, 0, 0.24, 1.28, 0.32);
    }
    const buildDragonHead = (hx, hy, hz, sc, yaw) => {
      const hg = new THREE.Group(); hg.position.set(hx, hy, hz); hg.rotation.y = yaw; hg.scale.setScalar(sc);
      addPart(hg, GEOS.cyl6, scales, 0, -0.85, -0.65, 0.62, 0, 0, 0.62, 1.9, 0.62, true);
      addPart(hg, GEOS.ico, scales, 0, 0.22, 0.42, 0.05, 0, 0, 0.78, 0.56, 1.04, true);
      addPart(hg, GEOS.taper6, darkScale, 0, 0.05, 1.58, Math.PI / 2 + 0.06, 0, 0, 0.48, 1.48, 0.36);
      addPart(hg, GEOS.taper6, belly, 0, -0.32, 1.32, Math.PI / 2 + 0.22, 0, 0, 0.42, 1.28, 0.24);
      // Fiery inner jaw furnace glow!
      addPart(hg, GEOS.oct, fire, 0, -0.14, 1.18, 0, 0, 0, 0.28, 0.14, 0.42);
      addPart(hg, GEOS.cone4, horn, 0.28, -0.18, 1.95, Math.PI, 0, 0, 0.11, 0.36, 0.11);
      addPart(hg, GEOS.cone4, horn, -0.28, -0.18, 1.95, Math.PI, 0, 0, 0.11, 0.36, 0.11);
      [-1, 1].forEach((side) => {
        addPart(hg, GEOS.hornCurved, horn, side * 0.45, 0.55, -0.12, 0.12, side * 0.28, side * 0.15, side * 0.96, 0.96, 0.96);
        addPart(hg, GEOS.ico, fire, side * 0.46, 0.38, 1.02, 0, 0, 0, 0.18, 0.13, 0.14);
      });
      return hg;
    };
    body.add(buildDragonHead(0, 4.75, 3.85, 1.08, 0));
    if (isGuard) {
      body.add(buildDragonHead(2.35, 4.35, 3.1, 0.84, 0.42));
      body.add(buildDragonHead(-2.35, 4.35, 3.1, 0.84, -0.42));
    }
    [[-1.3, 1.5], [1.3, 1.5], [-1.35, -1.2], [1.35, -1.2]].forEach(([lx, lz]) => {
      addPart(body, GEOS.cyl5, darkScale, lx, 1.32, lz, 0.32, 0, lx > 0 ? -0.22 : 0.22, 0.34, 1.62, 0.34);
      addPart(body, GEOS.cone4, horn, lx, 0.55, lz + 0.35, Math.PI / 2, 0, 0, 0.26, 0.62, 0.26);
    });
    const buildWing = (side) => {
      const wg = new THREE.Group(); wg.position.set(side * 1.02, 2.95, 0.45);
      addPart(wg, GEOS.taper6, scales, side * 2.1, 0.52, 0.05, 0, -side * 0.12, -side * 1.32, 0.26, 4.6, 0.28, true);
      addPart(wg, GEOS.oct, horn, side * 4.2, 1.12, 0.35, 0, 0, 0, 0.40, 0.46, 0.40);
      addPart(wg, side > 0 ? GEOS.dragonWingL : GEOS.dragonWingR, wingMem, 0, 0.1, 0.2, 0.18, 0, side * 0.08, 0.96, 0.96, 0.96);
      return wg;
    };
    const wL = buildWing(1), wR = buildWing(-1);
    body.add(wL, wR); anim.wings.push(wL, wR);
    let tailZ = -2.4, tailY = 2.05;
    for (let ts = 0; ts < 4; ts++) {
      const r = 0.85 - ts * 0.16;
      addPart(body, GEOS.cyl6, ts % 2 ? darkScale : scales, 0, tailY, tailZ, Math.PI / 2 - 0.12, 0, 0, r, 1.45, r, true);
      addPart(body, GEOS.cone4, horn, 0, tailY + r + 0.2, tailZ, -0.45, 0, 0, 0.18, 0.65, 0.22);
      tailZ -= 1.3; tailY -= 0.08;
    }
    addPart(body, GEOS.oct, fire, 0, tailY + 0.1, tailZ - 0.3, 0, 0, 0, 0.65, 0.25, 1.15);
  }
  g.userData = { ...anim, ready: true, monsterType: type };
  return g;
}

// Exported Cel-Shaded Dragon Mount for Endgame [T] Ascension ("DRAGON RIDER")!
export function buildDragonMountMesh(team = 'blue') {
  const g = new THREE.Group();
  const isBlue = team === 'blue';
  const scales = getDragonPBRMat(isBlue ? 0x2552b0 : 0x2d1d24, isBlue ? 0x0c2461 : 0x3b0d12, 0.14, 0.5, 0.4);
  const gold = getDragonPBRMat(isBlue ? 0xebb93a : 0xa82028, isBlue ? 0x92400e : 0x7f1d1d, 0.18, 0.7, 0.3);
  const fire = getMobMat(isBlue ? 0x78ecff : 0xff9a2e, isBlue ? 0x0ea5e9 : 0xff4500, 2.2);
  const wingM = getDragonPBRMat(isBlue ? 0x2c6cd4 : 0xb81f28, isBlue ? 0x38bdf8 : 0xf97316, 0.24, 0.1, 0.5, true);
  addPart(g, GEOS.dragonTorso, scales, 0, 0, 0, 0, 0, 0, 1.02, 0.86, 1.42, true);
  addPart(g, GEOS.oct, fire, 0, 0.25, 1.75, 0, 0, 0, 0.34, 0.34, 0.34);
  addPart(g, GEOS.cyl6, scales, 0, 0.65, 2.45, 0.54, 0, 0, 0.56, 2.0, 0.56, true);
  addPart(g, GEOS.cyl6, scales, 0, 1.42, 3.65, 0.78, 0, 0, 0.44, 1.8, 0.44, true);
  addPart(g, GEOS.ico, scales, 0, 1.85, 4.65, 0.06, 0, 0, 0.68, 0.48, 0.92, true);
  addPart(g, GEOS.taper6, gold, 0, 1.76, 5.55, Math.PI / 2 + 0.06, 0, 0, 0.38, 1.25, 0.28);
  addPart(g, GEOS.ico, fire, 0.36, 1.98, 5.05, 0, 0, 0, 0.14, 0.10, 0.12);
  addPart(g, GEOS.ico, fire, -0.36, 1.98, 5.05, 0, 0, 0, 0.14, 0.10, 0.12);
  addPart(g, GEOS.hornCurved, gold, 0.36, 2.15, 4.25, 0.1, 0.28, 0.12, 0.82, 0.82, 0.82);
  addPart(g, GEOS.hornCurved, gold, -0.36, 2.15, 4.25, 0.1, -0.28, -0.12, -0.82, 0.82, 0.82);
  for (let sp = -1; sp <= 1; sp++) {
    addPart(g, GEOS.cone4, gold, 0, 0.88 - Math.abs(sp) * 0.08, sp * 1.1, -0.45, 0, 0, 0.18, 0.72, 0.22);
  }
  addPart(g, GEOS.cyl6, scales, 0, -0.05, -2.6, Math.PI / 2 - 0.12, 0, 0, 0.58, 2.4, 0.58, true);
  addPart(g, GEOS.cone5, scales, 0, 0.18, -5.2, -Math.PI / 2 + 0.16, 0, 0, 0.52, 3.4, 0.52);
  addPart(g, GEOS.oct, fire, 0, 0.48, -6.9, 0, 0, 0, 0.46, 0.22, 0.95);
  const mkW = (sd) => {
    const wg = new THREE.Group(); wg.position.set(sd * 1.0, 0.45, 0.5);
    addPart(wg, GEOS.taper6, gold, sd * 2.2, 0.40, 0.05, 0, -sd * 0.14, -sd * 1.34, 0.20, 4.6, 0.22, true);
    addPart(wg, GEOS.oct, gold, sd * 4.4, 0.92, 0.34, 0, 0, 0, 0.26, 0.32, 0.26);
    addPart(wg, sd > 0 ? GEOS.dragonWingL : GEOS.dragonWingR, wingM, 0, 0.08, 0.16, 0.14, 0, sd * 0.06, 0.88, 0.88, 0.88);
    return wg;
  };
  const wL = mkW(1), wR = mkW(-1);
  g.add(wL, wR); g.userData = { wL, wR };
  g.position.set(0, -1.8, 0);
  return g;
}

// Exported Cel-Shaded Soaring Sky-Dragon for Lobby & Outer Horizon (Dinraal / Naydra / Farosh!)
export function buildDetailedSkyDragon(bodyHex, wingHex, fireHex) {
  const g = new THREE.Group();
  const sMat = getDragonPBRMat(bodyHex, 0x000000, 0, 0.4, 0.4);
  const bellyMat = getDragonPBRMat(0xf4e8c4, 0x000000, 0, 0.15, 0.5);
  const hMat = getDragonPBRMat(0xf6ebd0, 0x000000, 0, 0.2, 0.5);
  const wMat = getDragonPBRMat(wingHex, fireHex, 0.22, 0.1, 0.5, true);
  const fMat = getMobMat(fireHex, fireHex, 2.0);
  addPart(g, GEOS.dragonTorso, sMat, 0, 0, 0, 0, 0, 0, 1.12, 0.92, 1.62, true);
  addPart(g, GEOS.ico, bellyMat, 0, -0.58, 0.2, 0, 0, 0, 0.86, 0.36, 1.95);
  addPart(g, GEOS.oct, fMat, 0, 0.15, 2.45, 0, 0, 0, 0.55, 0.55, 0.55);
  // Graceful S-curved neck
  addPart(g, GEOS.cyl6, sMat, 0, 0.45, 3.3, 0.38, 0, 0, 0.86, 2.6, 0.86, true);
  addPart(g, GEOS.cyl6, sMat, 0, 1.45, 5.1, 0.82, 0, 0, 0.68, 2.8, 0.68, true);
  addPart(g, GEOS.cyl6, sMat, 0, 2.05, 6.8, 0.42, 0, 0, 0.54, 1.6, 0.54, true);
  // Sculpted horned brow head
  addPart(g, GEOS.ico, sMat, 0, 2.25, 7.6, 0.04, 0, 0, 0.96, 0.72, 1.42, true);
  addPart(g, GEOS.taper6, sMat, 0, 2.12, 9.2, Math.PI / 2 + 0.08, 0, 0, 0.62, 2.2, 0.46);
  addPart(g, GEOS.taper6, bellyMat, 0, 1.72, 8.9, Math.PI / 2 + 0.18, 0, 0, 0.48, 1.85, 0.28);
  addPart(g, GEOS.ico, fMat, 0.56, 2.46, 8.2, 0, 0, 0, 0.22, 0.16, 0.20);
  addPart(g, GEOS.ico, fMat, -0.56, 2.46, 8.2, 0, 0, 0, 0.22, 0.16, 0.20);
  addPart(g, GEOS.hornCurved, hMat, 0.58, 2.75, 6.8, 0.12, 0.26, 0.15, 1.42, 1.42, 1.42);
  addPart(g, GEOS.hornCurved, hMat, -0.58, 2.75, 6.8, 0.12, -0.26, -0.15, -1.42, 1.42, 1.42);
  // Dorsal crest spines sweeping neck -> back -> tail
  for (let sp = -2; sp <= 3; sp++) {
    addPart(g, GEOS.cone4, hMat, 0, 1.38 - Math.abs(sp) * 0.12, sp * 1.45 - 0.6, -0.52, 0, 0, 0.24, 1.32, 0.30);
  }
  // Long sinuous undulating tail + elemental spade flame
  addPart(g, GEOS.cyl6, sMat, 0, -0.18, -4.4, Math.PI / 2 - 0.12, 0, 0, 0.84, 3.6, 0.84, true);
  addPart(g, GEOS.cyl6, sMat, 0, 0.35, -7.8, Math.PI / 2 + 0.18, 0, 0, 0.56, 3.6, 0.56, true);
  addPart(g, GEOS.cone5, sMat, 0, 0.08, -11.4, -Math.PI / 2 - 0.12, 0, 0, 0.48, 4.4, 0.48);
  addPart(g, GEOS.oct, fMat, 0, 0.35, -13.8, 0, 0, 0, 0.78, 0.28, 1.75);
  const mkWing = (side) => {
    const wg = new THREE.Group(); wg.position.set(side * 1.15, 0.68, 0.85);
    addPart(wg, GEOS.taper6, sMat, side * 3.2, 0.82, 0.15, 0, -side * 0.14, -side * 1.32, 0.34, 7.2, 0.36, true);
    addPart(wg, GEOS.oct, hMat, side * 6.5, 1.65, 0.65, 0, 0, 0, 0.44, 0.52, 0.44);
    addPart(wg, side > 0 ? GEOS.dragonWingL : GEOS.dragonWingR, wMat, 0, 0.15, 0.25, 0.16, 0, side * 0.06, 1.42, 1.42, 1.42);
    return wg;
  };
  const wL = mkWing(1), wR = mkWing(-1);
  g.add(wL, wR); g.userData = { wL, wR }; g.scale.setScalar(1.9);
  return g;
}

// Shared static materials for ALL minions — zero per-spawn material leaks!
let SHARED_MINION_MATS = null;
function getSharedMinionMats() {
  if (SHARED_MINION_MATS) return SHARED_MINION_MATS;
  SHARED_MINION_MATS = {
    blue: getMobMat(0x2d74d6),
    blueDark: getMobMat(0x163f7d),
    blueLight: getMobMat(0x7dd3fc),
    red: getMobMat(0xc4313b),
    redDark: getMobMat(0x3b1820),
    redCloak: getMobMat(0x7a1c28),
    ivory: getMobMat(0xf4efe3),
    gold: getMobMat(0xe0b24c, 0xa87616, 0.35),
    bronze: getMobMat(0x9a6b32),
    blueGlow: getMobMat(0x7ce8ff, 0x0ea5e9, 2.2),
    redGlow: getMobMat(0xff9442, 0xea580c, 2.2),
    cowlDark: getMobMat(0x181920),
    dark: getMobMat(0x262933),
    steel: getMobMat(0xcad4e0),
    wood: getMobMat(0x8c5b32),
    woodDark: getMobMat(0x57361a)
  };
  return SHARED_MINION_MATS;
}

// ============================================================================
// BREATH-OF-THE-WILD MEETS LEAGUE STYLIZED MINION MINIATURES!
// Crisp, charming, readable silhouettes with soft rounded forms & gold trim:
//  - Melee: Sun-Crest Squire Knight vs Horned Iron Footman
//  - Caster: Hooded Aether Sage (+floating staff & wisp) vs Ember Cultist
//  - Cannon: Spoked Timber-and-Brass Field Cannon / Sun-Ballista w/ Pennant!
//  - Super: Colossal Crested Halberdier Golem w/ Glowing Core & Cape!
// ============================================================================
export function buildPS2Minion(team = 'blue', type = 'melee', isSuper = false) {
  const g = new THREE.Group();
  const sm = getSharedMinionMats();
  const isBlue = team === 'blue';
  const mainMat = isBlue ? sm.blue : sm.red;
  const darkMat = isBlue ? sm.blueDark : sm.redDark;
  const glowMat = isBlue ? sm.blueGlow : sm.redGlow;
  const capeMat = isBlue ? sm.ivory : sm.redCloak;

  const baronRing = new THREE.Mesh(
    new THREE.RingGeometry(type === 'cannon' || isSuper ? 1.65 : 1.05, type === 'cannon' || isSuper ? 2.0 : 1.36, 18),
    new THREE.MeshBasicMaterial({ color: isSuper ? 0xfbbf24 : 0xc084fc, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  baronRing.rotation.x = -Math.PI / 2; baronRing.position.y = 0.12; baronRing.visible = isSuper; g.add(baronRing);

  if (isSuper) {
    // SUPER SIEGE GOLEM — Towering Crested Halberdier w/ Cape & Glowing Core!
    const weaponArm = new THREE.Group();
    addPart(g, GEOS.taper6, darkMat, 0, 2.05, 0, Math.PI, 0, 0, 1.55, 2.1, 1.18, true);
    addPart(g, GEOS.ico, sm.gold, 0, 2.25, 0.72, 0, 0, 0, 0.58, 0.68, 0.24);
    addPart(g, GEOS.oct, glowMat, 0, 2.35, 0.96, 0, 0, 0, 0.36, 0.56, 0.22);
    // Broad sculpted pauldrons & curved draped cape
    addPart(g, GEOS.ico, sm.gold, 1.48, 2.75, 0, 0, 0, -0.22, 0.85, 0.68, 0.85);
    addPart(g, GEOS.ico, sm.gold, -1.48, 2.75, 0, 0, 0, 0.22, 0.85, 0.68, 0.85);
    addPart(g, GEOS.curvedCape, capeMat, 0, 1.85, 0.2, 0.16, 0, 0, 0.96, 2.45, 0.72);
    // Crowned Knight Helm
    addPart(g, GEOS.headSphere, sm.steel, 0, 3.45, 0.05, 0, 0, 0, 0.72, 0.74, 0.72);
    addPart(g, GEOS.cyl6, glowMat, 0, 3.45, 0.68, 0, 0, Math.PI / 2, 0.10, 0.72, 0.10);
    addPart(g, GEOS.cone4, sm.gold, 0, 4.38, -0.05, -0.35, 0, 0, 0.28, 1.15, 0.52);
    // Giant Sun/Ember Halberd with curved axe blade!
    weaponArm.position.set(1.52, 2.15, 0.2);
    addPart(weaponArm, GEOS.cyl5, sm.woodDark, 0, 0.8, 0.45, 0.52, 0, 0, 0.14, 3.9, 0.14);
    addPart(weaponArm, GEOS.oct, glowMat, 0, 2.65, 1.42, 0.52, 0, 0, 0.36, 0.92, 0.16);
    addPart(weaponArm, GEOS.axeBlade, sm.steel, 0, 2.35, 1.25, 0.52, 0, 0, 0.68, 0.78, 0.72);
    g.add(weaponArm);
    g.userData = {
      legL: addPart(g, GEOS.cyl6, sm.dark, -0.55, 0.62, 0, 0, 0, 0, 0.42, 1.24, 0.44),
      legR: addPart(g, GEOS.cyl6, sm.dark, 0.55, 0.62, 0, 0, 0, 0, 0.42, 1.24, 0.44),
      weaponArm, baronRing, minionType: 'super', team
    };
    return g;
  }

  if (type === 'cannon') {
    // Charming Timber-and-Brass Field Cannon / Sun-Ballista w/ Spoked Wheels & Pennant Flag!
    const wheels = [];
    addPart(g, GEOS.roundedSlab, sm.wood, 0, 0.88, 0, Math.PI / 2, 0, 0, 1.92, 2.65, 1.85, true);
    addPart(g, GEOS.roundedSlab, sm.gold, 0, 1.02, 0.05, Math.PI / 2, 0, 0, 2.08, 1.85, 0.82);
    addPart(g, GEOS.cyl6, sm.woodDark, 0, 1.22, -0.78, 0, 0, Math.PI / 2, 0.38, 1.65, 0.42);
    // Tiny heraldic pennant on rear mast
    addPart(g, GEOS.cyl5, sm.woodDark, -0.75, 2.15, -1.05, 0, 0, 0, 0.06, 1.9, 0.06);
    addPart(g, GEOS.cone4, mainMat, -0.75, 2.82, -1.42, -Math.PI / 2, 0, 0, 0.28, 0.88, 0.08);
    if (isBlue) {
      // Polished Sun-Bronze Barrel + Crystal Core Ring
      addPart(g, GEOS.cyl6, sm.gold, 0, 1.78, 0.35, Math.PI / 2 - 0.16, 0, 0, 0.56, 2.45, 0.56);
      addPart(g, GEOS.torus, mainMat, 0, 1.92, 1.05, 0, 0, 0, 0.58, 0.58, 0.16);
      addPart(g, GEOS.oct, glowMat, 0, 1.98, 1.56, 0, 0, 0, 0.34, 0.34, 0.34);
    } else {
      // Heavy Iron-Bronze Mortar Barrel + Ember Bore
      addPart(g, GEOS.cyl6, sm.dark, 0, 1.82, 0.28, Math.PI / 2 - 0.32, 0, 0, 0.64, 2.25, 0.64);
      addPart(g, GEOS.torus, sm.bronze, 0, 2.02, 0.96, 0.32, 0, 0, 0.66, 0.66, 0.18);
      addPart(g, GEOS.oct, glowMat, 0, 2.18, 1.38, 0, 0, 0, 0.38, 0.38, 0.38);
    }
    // 4 Charming Rim-Banded Spoked Wheels
    [[-1.14, 0.88], [1.14, 0.88], [-1.14, -0.88], [1.14, -0.88]].forEach(([wx, wz]) => {
      const wGrp = new THREE.Group(); wGrp.position.set(wx, 0.58, wz);
      addPart(wGrp, GEOS.torus, sm.dark, 0, 0, 0, 0, Math.PI / 2, 0, 0.54, 0.54, 0.22);
      addPart(wGrp, GEOS.cyl6, sm.gold, 0, 0, 0, 0, 0, Math.PI / 2, 0.18, 0.36, 0.18);
      addPart(wGrp, GEOS.cyl5, sm.wood, 0, 0, 0, 0, 0, 0, 0.06, 1.0, 0.06);
      addPart(wGrp, GEOS.cyl5, sm.wood, 0, 0, 0, Math.PI / 2, 0, 0, 0.06, 1.0, 0.06);
      g.add(wGrp); wheels.push(wGrp);
    });
    g.userData = { legL: wheels[0], legR: wheels[1], wheels, baronRing, minionType: 'cannon', team };
    return g;
  }

  if (type === 'caster') {
    // Hooded BotW-style Arcane Sage / Ember Cultist w/ Layered Cloak, Rune Staff & Orbiting Wisp!
    const hoverGrp = new THREE.Group(); g.add(hoverGrp);
    const orbiters = [];
    // Soft bell-shaped mage robe + golden sash trim
    addPart(hoverGrp, GEOS.taper6, mainMat, 0, 1.15, 0, 0, 0, 0, 0.96, 1.72, 0.96, true);
    addPart(hoverGrp, GEOS.torus, sm.gold, 0, 1.38, 0, Math.PI / 2, 0, 0, 0.62, 0.62, 0.12);
    addPart(hoverGrp, GEOS.ico, capeMat, 0, 1.85, -0.05, 0, 0, 0, 0.88, 0.45, 0.72);
    // Dark shadowed cowl + cute glowing eyes!
    addPart(hoverGrp, GEOS.headSphere, sm.cowlDark, 0, 2.38, 0.04, 0, 0, 0, 0.56, 0.58, 0.56);
    addPart(hoverGrp, GEOS.ico, glowMat, -0.18, 2.40, 0.54, 0, 0, 0, 0.10, 0.09, 0.08);
    addPart(hoverGrp, GEOS.ico, glowMat, 0.18, 2.40, 0.54, 0, 0, 0, 0.10, 0.09, 0.08);
    // Pointed swept wizard hood tip
    addPart(hoverGrp, GEOS.cone5, mainMat, 0, 3.05, -0.26, -0.45, 0, 0, 0.58, 1.15, 0.58);
    // Rune Staff floating beside caster
    addPart(hoverGrp, GEOS.cyl5, sm.wood, 0.86, 1.65, 0.25, 0.12, 0, -0.08, 0.07, 2.5, 0.07);
    const orb1 = addPart(hoverGrp, GEOS.oct, glowMat, 0.92, 2.95, 0.36, 0, 0, 0, 0.26, 0.36, 0.26);
    const orb2 = addPart(hoverGrp, GEOS.oct, sm.gold, -0.92, 1.95, 0.05, 0, 0, 0, 0.18, 0.24, 0.18);
    orbiters.push(orb1, orb2);
    g.userData = { hoverGrp, orbiters, baronRing, minionType: 'caster', team };
    return g;
  }

  // MELEE: Charming Rounded Sun-Crest Squire Knight vs Horned Iron Footman!
  const weaponArm = new THREE.Group();
  // Cute stout armored tunic + tabard + shoulder caps
  addPart(g, GEOS.taper6, capeMat, 0, 1.12, 0, 0, 0, 0, 0.92, 1.25, 0.78);
  addPart(g, GEOS.ico, mainMat, 0, 1.32, 0.04, 0, 0, 0, 0.56, 0.50, 0.44, true);
  addPart(g, GEOS.torus, sm.gold, 0, 1.04, 0, Math.PI / 2, 0, 0, 0.56, 0.56, 0.10);
  addPart(g, GEOS.ico, isBlue ? sm.steel : darkMat, 0.64, 1.66, 0, 0, 0, 0, 0.38, 0.34, 0.38);
  addPart(g, GEOS.ico, isBlue ? sm.steel : darkMat, -0.64, 1.66, 0, 0, 0, 0, 0.38, 0.34, 0.38);
  // Domed stylized helmet with bright readable glowing visor slit
  addPart(g, GEOS.headSphere, isBlue ? sm.steel : sm.dark, 0, 2.28, 0, 0, 0, 0, 0.58, 0.58, 0.56);
  addPart(g, GEOS.halfTorus, sm.cowlDark, 0, 2.28, 0.24, Math.PI / 2, 0, Math.PI, 0.44, 0.36, 0.32);
  addPart(g, GEOS.ico, glowMat, -0.16, 2.28, 0.53, 0, 0, 0, 0.09, 0.07, 0.06);
  addPart(g, GEOS.ico, glowMat, 0.16, 2.28, 0.53, 0, 0, 0, 0.09, 0.07, 0.06);

  if (isBlue) {
    // Swept feather knight plume + curved kite shield + gleaming tapered short broadsword!
    addPart(g, GEOS.cone4, sm.blueLight, 0, 2.92, -0.22, -0.78, 0, 0, 0.22, 0.88, 0.42);
    addPart(g, GEOS.kiteShield, sm.gold, -0.82, 1.32, 0.42, 0, Math.PI / 2 + 0.22, 0, 1.05, 1.08, 0.72);
    addPart(g, GEOS.kiteShield, sm.blue, -0.90, 1.32, 0.42, 0, Math.PI / 2 + 0.22, 0, 0.84, 0.86, 0.52);
    addPart(g, GEOS.oct, sm.blueGlow, -0.94, 1.42, 0.42, 0, 0, 0, 0.12, 0.28, 0.22);
    weaponArm.position.set(0.76, 1.56, 0.18);
    addPart(weaponArm, GEOS.cyl6, sm.gold, 0, 0.18, 0.34, 0.45, 0, Math.PI / 2, 0.07, 0.38, 0.07);
    addPart(weaponArm, GEOS.katanaBlade, sm.steel, 0, 0.22, 0.38, 0.45, 0, 0, 0.82, 0.90, 1.42);
  } else {
    // Curved ivory horns + spiked buckler + ember-edged curved cleaver!
    addPart(g, GEOS.cone4, sm.ivory, 0.42, 2.76, 0.06, 0.22, 0, -0.62, 0.15, 0.68, 0.15);
    addPart(g, GEOS.cone4, sm.ivory, -0.42, 2.76, 0.06, 0.22, 0, 0.62, 0.15, 0.68, 0.15);
    addPart(g, GEOS.ico, sm.redDark, -0.82, 1.32, 0.42, 0, 0, 0, 0.24, 0.68, 0.64);
    addPart(g, GEOS.oct, sm.redGlow, -1.0, 1.32, 0.42, 0, 0, 0, 0.16, 0.26, 0.26);
    weaponArm.position.set(0.78, 1.56, 0.18);
    addPart(weaponArm, GEOS.cyl5, sm.woodDark, 0, 0.25, 0.25, 0.55, 0, 0, 0.09, 1.45, 0.09);
    addPart(weaponArm, GEOS.axeBlade, sm.steel, 0, 0.88, 0.72, 0.55, 0, 0, 0.62, 0.62, 0.58);
    addPart(weaponArm, GEOS.oct, sm.redGlow, 0, 0.96, 1.02, 0.55, 0, 0, 0.16, 0.34, 0.16);
  }
  g.add(weaponArm);
  g.userData = {
    legL: addPart(g, GEOS.cyl5, sm.dark, -0.26, 0.36, 0, 0, 0, 0, 0.20, 0.72, 0.24),
    legR: addPart(g, GEOS.cyl5, sm.dark, 0.26, 0.36, 0, 0, 0, 0, 0.20, 0.72, 0.24),
    weaponArm, baronRing, minionType: 'melee', team
  };
  return g;
}

// === SCULPTED, RIGGED & SKELETALLY ANIMATED LoL/Dota x BotW MONSTER & MINION BUILDERS ===
const MONSTER_STYLES = {
  blue_buff:       { h: 8.8,  tint: 0x3b82f6, emissive: 0x0c4a6e, ei: 0.24, metal: 0.32, rough: 0.54 },
  red_buff:        { h: 9.2,  tint: 0xd94826, emissive: 0x7c2d12, ei: 0.28, metal: 0.16, rough: 0.62 },
  void_leviathan:  { h: 12.6, tint: 0x8b5cf6, emissive: 0x4c1d95, ei: 0.34, metal: 0.28, rough: 0.44 },
  ancient_wyrm:    { h: 12.2, tint: 0x5daed1, emissive: 0x0c4a6e, ei: 0.24, metal: 0.30, rough: 0.46 },
  guardian_dragon: { h: 13.0, tint: 0x3b82f6, emissive: 0x0c4a6e, ei: 0.28, metal: 0.42, rough: 0.38 },
  wolf:            { h: 4.8,  tint: 0xb8cbe0, emissive: 0x1e3a5f, ei: 0.10, metal: 0.08, rough: 0.72 },
  stag:            { h: 5.8,  tint: 0xe6e0c8, emissive: 0x14532d, ei: 0.12, metal: 0.06, rough: 0.68 },
  raptor:          { h: 5.4,  tint: 0xef4444, emissive: 0x7f1d1d, ei: 0.14, metal: 0.08, rough: 0.62 },
  krug:            { h: 5.8,  tint: 0x9ab08e, emissive: 0x14532d, ei: 0.12, metal: 0.10, rough: 0.76 },
  toad:            { h: 4.2,  tint: 0x34d399, emissive: 0x064e3b, ei: 0.14, metal: 0.06, rough: 0.60 },
  beetle:          { h: 4.0,  tint: 0xf59e0b, emissive: 0x78350f, ei: 0.16, metal: 0.38, rough: 0.44 }
};

export function buildSculptedMonsterFromGlb(jb, monData) {
  if (!monData || !monData.scene) return null;
  const type = jb.monsterType || 'wolf';
  const baseSt = MONSTER_STYLES[type] || MONSTER_STYLES.wolf;
  const isRedGuard = type === 'guardian_dragon' && jb.team === 'red';
  const st = isRedGuard
    ? { ...baseSt, tint: 0xd93838, emissive: 0x7f1d1d }
    : baseSt;
  const isAdd = Boolean(jb.isMinionAdd);
  const targetH = st.h * (isAdd ? 0.60 : (jb.isBoss ? 1.15 : 1.0));

  const g = new THREE.Group();
  let pad = null;
  if (jb.isBoss || jb.buffType || jb.isGuardianDragon) {
    const padColor = jb.isGuardianDragon
      ? (jb.team === 'blue' ? 0x38bdf8 : 0xef4444)
      : (jb.isBoss ? 0xc084fc : (jb.buffType === 'blue' ? 0x38bdf8 : 0xf97316));
    pad = new THREE.Mesh(
      new THREE.RingGeometry(jb.isBoss ? 4.4 : 2.6, jb.isBoss ? 5.1 : 3.2, 28),
      new THREE.MeshBasicMaterial({ color: padColor, side: THREE.DoubleSide, transparent: true, opacity: jb.isBoss ? 0.44 : 0.34, depthWrite: false })
    );
    pad.rotation.x = -Math.PI / 2; pad.position.y = 0.08;
    g.add(pad);
  }

  const model = SkeletonUtils.clone(monData.scene);
  const s = targetH / Math.max(0.05, monData.height);
  const holder = new THREE.Group();
  model.position.set(-monData.center.x, -monData.minY, -monData.center.z);
  holder.add(model);
  holder.scale.setScalar(s);
  g.add(holder);

  const isEpicBoss = type === 'ancient_wyrm' || type === 'guardian_dragon' || type === 'void_leviathan';
  convertGltfToBotWToon(model, {
    tint: st.tint,
    tintAmt: isEpicBoss ? 0.05 : (type === 'wolf' || type === 'stag' || type === 'raptor' ? 0.14 : 0.24),
    satBoost: isEpicBoss ? 1.04 : 1.08,
    emissive: isEpicBoss ? undefined : st.emissive,
    emissiveIntensity: isEpicBoss ? undefined : st.ei * 0.65,
    rim: true,
    rimColor: isRedGuard ? 0xfb923c : (type === 'void_leviathan' ? 0xe879f9 : (type === 'blue_buff' || type === 'ancient_wyrm' || type === 'guardian_dragon' ? 0x7be6fa : (type === 'red_buff' ? 0xfbbf24 : 0xd8f3ff))),
    rimStrength: isEpicBoss ? 0.28 : 0.24,
    specStrength: isEpicBoss ? 0.24 : (type === 'blue_buff' ? 0.32 : 0.14),
    inkEdge: true,
    castShadow: true,
    receiveShadow: true
  });

  const clips = monData.animations || [];
  let mixer = null, idleAct = null, walkAct = null, atkAct = null;
  if (clips.length) {
    mixer = new THREE.AnimationMixer(model);
    const idleC = clips.find((a) => /idle|fly/i.test(a.name) && !/attack|dead|death/i.test(a.name)) || clips[0];
    const walkC = clips.find((a) => /(walk|walking|run|gallop|jump)/i.test(a.name) && !/attack|slash|bite|dead|death/i.test(a.name)) || idleC;
    const atkC = clips.find((a) => /attack|bite|punch|slash|headbutt/i.test(a.name)) || null;
    idleAct = idleC ? mixer.clipAction(idleC) : null;
    walkAct = walkC ? mixer.clipAction(walkC) : null;
    atkAct = atkC ? mixer.clipAction(atkC) : null;
    if (atkAct) atkAct.setLoop(THREE.LoopOnce, 1);
    if (idleAct) idleAct.play();
  }

  g.userData = {
    type, body: holder, pad, legs: [], wings: [], floaters: [], baseY: 0,
    ready: true, monsterType: type, isSculptedMonster: true,
    mixer, idleAct, walkAct, atkAct, isWalking: false
  };
  return g;
}

export function buildBotWChampionFromGlb(def, champGltf) {
  if (!champGltf || !champGltf.scene) return null;
  const root = new THREE.Group();
  const model = SkeletonUtils.clone(champGltf.scene);

  // Known exact Blender metric rest heights (feet sit cleanly at local y = 0.0, centered at x=0, z=0!)
  // Avoids Box3.setFromObject() blowing up on Quaternius CharacterArmature scale=100 or hidden bone-shape Icosphere!
  const rawHeightMap = {
    sprite626: 1.43,
    ultra: 2.01,
    jay_money: 1.91,
    king_jan_un: 1.93,
    uncle_lu: 1.86,
    demon: 2.22,
    jb: 1.81,
    icy_bur: 2.12,
    abu: 1.95,
    smoke: 1.71
  };
  const targetHMap = {
    sprite626: 4.55,
    icy_bur: 6.10,
    demon: 5.95,
    abu: 6.15,
    ultra: 5.65,
    smoke: 6.15,
    king_jan_un: 5.45,
    jay_money: 5.55,
    uncle_lu: 5.65,
    jb: 5.75
  };
  const rawH = rawHeightMap[def.id] || 2.18;
  const targetH = targetHMap[def.id] || 5.65;
  const sc = targetH / rawH;
  model.scale.setScalar(sc);
  model.position.set(0, 0, 0);

  const bootMeshes = convertGltfToBotWToon(model, {
    hideIcosphere: true,
    rim: true,
    rimColor: def.accent || 0x8be2ff,
    rimStrength: 0.34,
    rimPower: 2.5,
    specStrength: 0.24,
    inkEdge: true,
    castShadow: true,
    receiveShadow: true
  });
  const bones = {};
  model.traverse((n) => {
    if (n.isBone && n.name) bones[n.name] = n;
  });

  root.add(model);
  return {
    root,
    model,
    skinnedRoot: model,
    bones,
    bootMeshes,
    orbiter: null,
    wings: null,
    rigType: 'botw_glb',
    clips: champGltf.animations || []
  };
}

export function buildSculptedMinionFromGlb(team = 'blue', type = 'melee', isSuper = false, minData) {
  if (!minData || !minData.scene) return null;
  const g = new THREE.Group();
  const isBlue = team === 'blue';
  const mainCol = isBlue ? 0x1e3a8a : 0x7f1d1d;
  const trimCol = isBlue ? 0x38bdf8 : 0xf97316;
  const targetH = isSuper ? 3.85 : (type === 'cannon' ? 2.40 : (type === 'medic' ? 3.05 : (type === 'caster' ? 2.55 : 2.75)));

  const baronRing = new THREE.Mesh(
    new THREE.RingGeometry(type === 'cannon' || isSuper ? 1.65 : 1.05, type === 'cannon' || isSuper ? 2.0 : 1.36, 18),
    new THREE.MeshBasicMaterial({ color: isSuper ? 0xfbbf24 : 0xc084fc, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  baronRing.rotation.x = -Math.PI / 2; baronRing.position.y = 0.12; baronRing.visible = isSuper;
  g.add(baronRing);

  const model = SkeletonUtils.clone(minData.scene);
  const sz = minData.size;
  const refDim = type === 'caster' && sz
    ? Math.max(minData.height, sz.x * 0.72, sz.z * 0.72)
    : minData.height;
  const s = targetH / Math.max(0.05, refDim);
  const holder = new THREE.Group();
  model.position.set(-minData.center.x, -minData.minY, -minData.center.z);
  holder.add(model);
  holder.scale.setScalar(s);
  g.add(holder);

  convertGltfToBotWToon(model, {
    tint: mainCol,
    tintAmt: type === 'cannon' ? 0.38 : 0.52,
    satBoost: 1.12,
    emissive: trimCol,
    emissiveIntensity: isSuper ? 0.30 : 0.14,
    rim: true,
    rimColor: trimCol,
    rimStrength: 0.24,
    specStrength: type === 'caster' ? 0.10 : 0.28,
    inkEdge: true,
    castShadow: isSuper || type === 'cannon',
    receiveShadow: true
  });

  const clips = minData.animations || [];
  let mixer = null, walkAct = null, atkAct = null;
  if (clips.length) {
    mixer = new THREE.AnimationMixer(model);
    const walkC = clips.find((a) => /(run|walk|walking)/i.test(a.name) && !/attack|slash|bite|dead|death/i.test(a.name))
      || clips.find((a) => /idle/i.test(a.name)) || clips[0];
    const atkC = clips.find((a) => /attack|slash|shoot|punch/i.test(a.name)) || null;
    walkAct = walkC ? mixer.clipAction(walkC) : null;
    atkAct = atkC ? mixer.clipAction(atkC) : null;
    if (atkAct) atkAct.setLoop(THREE.LoopOnce, 1);
    if (walkAct) walkAct.play();
  }

  g.userData = {
    baronRing, minionType: isSuper ? 'super' : type, team, isSculptedMinion: true,
    holder, mixer, walkAct, atkAct, wheels: null, legL: null, legR: null, weaponArm: null, hoverGrp: type === 'caster' ? holder : null
  };
  return g;
}
