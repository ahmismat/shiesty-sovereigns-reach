import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildBotWChampionFromGlb, buildPS2JungleMonster, buildPS2Minion, buildDragonMountMesh, buildSculptedMonsterFromGlb, buildSculptedMinionFromGlb } from './championBuilder.js?v=94';
import { getPS2EnvMaterials, createBotWToonMat, botwTimeUniform } from './ps2Textures.js?v=94';
import { createVFXManager, VFX_TEX } from './vfx3d.js?v=94c';
import { preloadAll2027Assets, loadEnvAsset, getEnvAsset, placeEnvModel, buildInstancedAssetGroup, createUnifiedPBRTerrain, createVolumetricSunbeams, createRealisticRiverWater, riverCenterX, sampleHillHeight } from './env2027.js?v=94';

// Ultra-Fast Living Breath-of-the-Wild x League 3D Arena Renderer (v=70)
// - Cohesive Blender-sculpted BotW champions, LoL/Dota x BotW monsters/minions & Sanctuary Citadel!
// - Destructible falling trees, walkable 14-hill terrain, painterly flower meadows & clamped GLSL river!
// - Anime 3D celestial lobby backdrop, creative compass cursor, parkour arc & GLSL skillshot telegraphs!

const SCALE = 0.1;
const gltfLoader = new GLTFLoader();
const glbCache = { aiMonsters: {}, weapons: {}, botwChamps: {}, botwAnims: [] };
const aiMonsterLoading = new Set();
let glbLoadedCount = 0;
const activeMixers = [];

// Pre-allocated scratch math objects (zero per-frame GC allocations!)
const _scratchM4 = new THREE.Matrix4();
const _scratchPartM = new THREE.Matrix4();
const _scratchQ = new THREE.Quaternion();
const _scratchAxis = new THREE.Vector3();
const _scratchPos = new THREE.Vector3();
const _scratchScl = new THREE.Vector3();
const _scratchYawQ = new THREE.Quaternion();
const _scratchTiltQ = new THREE.Quaternion();
const _scratchUp = new THREE.Vector3(0, 1, 0);

// Preload ALL 10 custom stylized Breath-of-the-Wild champions + standardized 19-clip rotation-only animation pack!
const BOTW_CHAMP_IDS = ['jb', 'abu', 'uncle_lu', 'icy_bur', 'demon', 'ultra', 'smoke', 'sprite626', 'jay_money', 'king_jan_un'];
BOTW_CHAMP_IDS.forEach((cid) => {
  gltfLoader.load(`/models/botw_champions/${cid}.glb?v=94`, (gltf) => {
    glbCache.botwChamps[cid] = gltf;
    glbLoadedCount++;
  }, undefined, () => {});
});
gltfLoader.load('/models/botw_anims.glb?v=94', (gltf) => {
  glbCache.botwAnims = (gltf.animations || []).map((clip) => {
    const qTracks = clip.tracks.filter((tr) => tr.name.endsWith('.quaternion'));
    return new THREE.AnimationClip(clip.name, clip.duration, qTracks.length ? qTracks : clip.tracks);
  });
  glbLoadedCount++;
}, undefined, () => {});

// Filter shared BotW clips cleanly onto a matching 49-bone skeleton (ZERO retarget distortion!)
function bindBotWClipsToModel(clips, model) {
  const validNames = new Set();
  model.traverse((n) => { if (n.name) validNames.add(n.name); });
  return (clips || []).map((clip) => {
    const kept = clip.tracks.filter((tr) => {
      if (!tr.name.endsWith('.quaternion')) return false;
      const nodePart = tr.name.slice(0, tr.name.lastIndexOf('.'));
      return validNames.has(nodePart);
    });
    return kept.length ? new THREE.AnimationClip(clip.name, clip.duration, kept) : null;
  }).filter(Boolean);
}

function ensureAIMonsterLoaded(key) {
  if (!key || glbCache.aiMonsters[key] || aiMonsterLoading.has(key)) return;
  aiMonsterLoading.add(key);
  gltfLoader.load(`/models/ai_monsters/${key}.glb?v=94`, (gltf) => {
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const sz = new THREE.Vector3();
    const ctr = new THREE.Vector3();
    box.getSize(sz); box.getCenter(ctr);
    glbCache.aiMonsters[key] = { scene: gltf.scene, animations: gltf.animations || [], size: sz, center: ctr, minY: box.min.y, height: Math.max(0.05, sz.y) };
    glbLoadedCount++;
    aiMonsterLoading.delete(key);
  }, undefined, () => {
    aiMonsterLoading.delete(key);
  });
}

// Preload ALL 15 stylized LoL/Dota x BotW sculpted monsters, dragons & minions + cohesive BotW env GLBs!
['wolf', 'stag', 'raptor', 'red_buff', 'blue_buff', 'void_leviathan', 'ancient_wyrm', 'guardian_dragon', 'guardian_dragon_red', 'toad', 'beetle', 'krug', 'minion_melee', 'minion_caster', 'minion_cannon', 'minion_super', 'minion_medic'].forEach((k) => ensureAIMonsterLoaded(k));
let env2027LoadedCount = 0;
preloadAll2027Assets(gltfLoader, () => { env2027LoadedCount++; });

function flatMat(color, _r = 0.8, _m = 0.1, emissive = 0x000000, emissiveIntensity = 0) {
  return createBotWToonMat({ color, emissive, emissiveIntensity, rim: true, rimStrength: emissiveIntensity > 1 ? 0.08 : 0.18 });
}

function hash01(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Reusable scratch vectors (ZERO per-frame GC allocations!)
const _hitVec = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3(320, 2, 180);
const _camLookTarget = new THREE.Vector3();

// Shared soft radial-gradient contact shadow texture (smooth Dota/League grounding!)
function makeSoftShadowTex() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(6, 10, 14, 0.56)');
  g.addColorStop(0.55, 'rgba(6, 10, 14, 0.28)');
  g.addColorStop(1, 'rgba(6, 10, 14, 0.0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
}
const SHADOW_GEO = new THREE.PlaneGeometry(2.2, 2.2);
const SHADOW_TEX = makeSoftShadowTex();
const SHADOW_MAT = new THREE.MeshBasicMaterial({
  map: SHADOW_TEX || null, color: SHADOW_TEX ? 0xffffff : 0x0a0d08,
  transparent: true, opacity: SHADOW_TEX ? 1.0 : 0.42, depthWrite: false
});

function makeShadowBlob(rad = 2.0, y = 0.08) {
  const m = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.scale.set(rad, rad, 1);
  return m;
}

function createGrassTuftGeometry() {
  const positions = [];
  const uvs = [];
  // 3 gently fanned tapered curved blades (lush feathery BotW meadow silhouette, zero blocky crosses!)
  const blades = [
    { ang: 0.0, ox: -0.18, oz: 0.0, h: 1.18, w: 0.24, lean: 0.22 },
    { ang: 2.08, ox: 0.16, oz: -0.12, h: 1.38, w: 0.26, lean: 0.30 },
    { ang: 4.18, ox: 0.04, oz: 0.18, h: 1.04, w: 0.22, lean: 0.18 }
  ];
  blades.forEach((b) => {
    const c = Math.cos(b.ang) * b.w;
    const s = Math.sin(b.ang) * b.w;
    const lx = Math.sin(b.ang + 0.65) * b.lean;
    const lz = Math.cos(b.ang + 0.65) * b.lean;
    const bx1 = b.ox - c, bz1 = b.oz - s, bx2 = b.ox + c, bz2 = b.oz + s;
    const mx1 = b.ox - c * 0.56 + lx * 0.42, mz1 = b.oz - s * 0.56 + lz * 0.42, my = b.h * 0.55;
    const mx2 = b.ox + c * 0.56 + lx * 0.42, mz2 = b.oz + s * 0.56 + lz * 0.42;
    const tx = b.ox + lx, tz = b.oz + lz, ty = b.h;
    positions.push(
      bx1, 0, bz1, bx2, 0, bz2, mx2, my, mz2,
      bx1, 0, bz1, mx2, my, mz2, mx1, my, mz1,
      mx1, my, mz1, mx2, my, mz2, tx, ty, tz
    );
    uvs.push(0, 0, 1, 0, 1, 0.55, 0, 0, 1, 0.55, 0, 0.55, 0.2, 0.55, 0.8, 0.55, 0.5, 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

// Curved Ghibli/BotW alpha-cutout leaf cluster card with sphericalized upward normals (ZERO flat plastic planes or spheres!)
function createCurvedLeafCardGeo(w = 5.4, h = 4.6, domeDepth = 0.95) {
  const geo = new THREE.PlaneGeometry(w, h, 3, 3);
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const nx = x / (w * 0.5), ny = y / (h * 0.5);
    const r2 = nx * nx + ny * ny;
    pos.setZ(i, -r2 * domeDepth);
    v.set(nx * 0.55, ny * 0.45 + 0.65, 1.0 - r2 * 0.22).normalize();
    nrm.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true; nrm.needsUpdate = true;
  return geo;
}

// Drooping radial feathery pine/cedar bough tier disc (zero smooth party-hat cones!)
function createPineBoughTierGeo(radius = 4.1, droop = 1.05) {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, 4, 4);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.min(1.4, Math.hypot(x, z) / Math.max(0.01, radius));
    pos.setY(i, -r * r * droop);
    v.set(x * 0.16, 1.0, z * 0.16).normalize();
    nrm.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true; nrm.needsUpdate = true;
  return geo;
}

// Merged crossed vertical alpha-cutout card cluster (1 draw call per instanced shrub/wildflower batch!)
function createCrossedCardGeo(w = 2.8, h = 2.4, cards = 3) {
  const pos = [], nrm = [], uvs = [], idx = [];
  let vOff = 0;
  for (let c = 0; c < cards; c++) {
    const ang = (c / cards) * Math.PI;
    const hw = w * 0.5, cs = Math.cos(ang), sn = Math.sin(ang);
    const pts = [
      [-hw * cs, 0, -hw * sn, 0, 0],
      [hw * cs, 0, hw * sn, 1, 0],
      [-hw * cs * 0.9, h, -hw * sn * 0.9, 0, 1],
      [hw * cs * 0.9, h, hw * sn * 0.9, 1, 1]
    ];
    pts.forEach(([x, y, z, u, v]) => {
      pos.push(x, y, z);
      // Upward-biased radial normal so cel-shading glows softly like BotW bushes!
      const len = Math.max(0.001, Math.hypot(x * 0.35, 1.0, z * 0.35));
      nrm.push((x * 0.35) / len, 1.0 / len, (z * 0.35) / len);
      uvs.push(u, v);
    });
    idx.push(vOff, vOff + 1, vOff + 3, vOff, vOff + 3, vOff + 2);
    vOff += 4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

// Notched heraldic swallowtail pennant flag geometry
function createSwallowtailFlagGeo(w = 3.4, h = 2.0) {
  const s = new THREE.Shape();
  s.moveTo(0, -h * 0.5);
  s.lineTo(w, -h * 0.5);
  s.lineTo(w * 0.76, 0);
  s.lineTo(w, h * 0.5);
  s.lineTo(0, h * 0.5);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  const pos = geo.attributes.position;
  const uvArr = [];
  for (let i = 0; i < pos.count; i++) uvArr.push(pos.getX(i) / w, (pos.getY(i) + h * 0.5) / h);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  return geo;
}

const grassWindUniforms = { uTime: { value: 0 } };
let sharedGrassMat = null;
function getWindGrassMaterial() {
  if (sharedGrassMat) return sharedGrassMat;
  // MeshBasicMaterial is 100% immune to DoubleSide backface normal-flip blackness!
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'botw_wind_grass_v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassWindUniforms.uTime;
    shader.vertexShader = 'uniform float uTime;\nvarying float vBladeH;\nvarying vec3 vGWPos;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vBladeH = clamp(uv.y, 0.0, 1.0);
      vec4 _gwInst = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        vec3 _instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float _gust = sin(uTime * 1.4 + _instPos.x * 0.045 - _instPos.z * 0.032) * 0.5 + 0.5;
        float _sway = (sin(uTime * 2.4 + _instPos.x * 0.14 + _instPos.z * 0.11) * 0.24 + _gust * 0.18) * (vBladeH * vBladeH);
        transformed.x += _sway;
        transformed.z += _sway * 0.35;
        _gwInst = instanceMatrix * vec4(transformed, 1.0);
      #endif
      vGWPos = (modelMatrix * _gwInst).xyz;
      `
    );
    shader.fragmentShader = 'uniform float uTime;\nvarying float vBladeH;\nvarying vec3 vGWPos;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      // Lush sunlit BotW root-to-tip gradient + subtle sweeping wind-gust sheen + matching cloud shadows (ZERO white blowout!)
      float _grad = mix(0.46, 1.04, smoothstep(0.0, 1.0, vBladeH));
      float _gustWave = smoothstep(0.38, 0.88, sin(uTime * 1.15 - vGWPos.x * 0.038 + vGWPos.z * 0.025) * 0.5 + 0.5);
      vec2 _cuv = vGWPos.xz * 0.0085 + vec2(-uTime * 0.019, -uTime * 0.006);
      float _cn = sin(_cuv.x * 3.1 + sin(_cuv.y * 2.3)) * cos(_cuv.y * 2.9 - cos(_cuv.x * 1.7));
      float _cShad = smoothstep(0.24, 0.62, _cn);
      diffuseColor.rgb *= _grad * (1.0 + _gustWave * 0.14 * vBladeH);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.76, 0.85, 0.99), _cShad * 0.30);
      `
    );
  };
  sharedGrassMat = mat;
  return mat;
}

// Legacy ambient sky-dragon helpers removed in v=81 for maximum FPS.

function buildChampionRig(def, team = 'blue') {
  const accent = new THREE.Color(def.accent || '#fbbf24');
  const root = new THREE.Group();
  const shadowBlob = makeShadowBlob(def.style === 'grandpa' ? 1.85 : 2.35, 0.10);
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.65, 2.05, 14),
    new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.12;

  // Pass 13 Two-CC 3D Indicators: Emerald TRAPPED Ground Snare + Spinning Gold STUN Stars!
  const trapRing = new THREE.Mesh(
    new THREE.RingGeometry(1.55, 2.35, 8),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false })
  );
  trapRing.rotation.x = -Math.PI / 2; trapRing.position.y = 0.18; trapRing.visible = false;

  const stunStars = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 3; i++) {
    const sa = (i / 3) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), starMat);
    st.position.set(Math.cos(sa) * 1.55, 0, Math.sin(sa) * 1.55);
    stunStars.add(st);
  }
  stunStars.position.y = 6.8; stunStars.visible = false;

  // Pass 13 Endgame Ascension 3D Visuals: Golden Starfall Halo + Dragon Rider Mount!
  const starfallHalo = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.12, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 })
  );
  starfallHalo.rotation.x = Math.PI / 2; starfallHalo.position.y = 2.6; starfallHalo.visible = false;

  const dragonMount = buildDragonMountMesh(team);
  dragonMount.visible = false;

  root.add(shadowBlob, auraRing, trapRing, stunStars, starfallHalo);

  const actorPivot = new THREE.Group();
  actorPivot.add(dragonMount);
  root.add(actorPivot);

  const botwGltf = glbCache.botwChamps[def.id] || null;
  if (botwGltf) {
    const built = buildBotWChampionFromGlb(def, botwGltf);
    const { root: meshRoot, model, skinnedRoot, bones, bootMeshes, orbiter, wings, rigType } = built;
    actorPivot.add(meshRoot);
    const mixer = new THREE.AnimationMixer(skinnedRoot || model);
    const acts = {};
    const oneShotSet = new Set(['Attack_Slash', 'Attack_Chop', 'Attack_Dual', 'Attack_Heavy', 'Attack_Ranged', 'Ability_Q', 'Ability_W', 'Ability_E', 'Ability_R', 'Dodge_Roll', 'Jump_Start', 'Jump_Land', 'Hit_React', 'Death']);
    const bindAction = (slotKey, clip, isOnce = false, clampEnd = false) => {
      if (!clip) return null;
      const act = mixer.clipAction(clip);
      if (isOnce) act.setLoop(THREE.LoopOnce, 1);
      if (clampEnd) act.clampWhenFinished = true;
      acts[slotKey] = act;
      return act;
    };

    if (glbCache.botwAnims && glbCache.botwAnims.length) {
      const matched = bindBotWClipsToModel(glbCache.botwAnims, model);
      matched.forEach((clip) => {
        bindAction(clip.name, clip, oneShotSet.has(clip.name), clip.name === 'Death');
      });
    }

    const activeAct = acts.Idle || acts.Walk || null;
    if (activeAct) activeAct.play();
    activeMixers.push({ mixer, ownerRoot: root });

    const slashArc = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 8.6),
      new THREE.MeshBasicMaterial({
        color: accent, map: VFX_TEX.slashArc || null, side: THREE.DoubleSide,
        transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    slashArc.rotation.x = -Math.PI / 2;
    slashArc.position.set(0, 2.35, 2.1); slashArc.visible = false;
    actorPivot.add(slashArc);

    return {
      root, actorPivot, model, bones, bootMeshes: bootMeshes || [], lastBootId: null, isGlb: true, rigType: rigType || 'botw_glb',
      hasAnims: Boolean(glbCache.botwAnims?.length),
      hasWeapons: 0,
      isBotW: true,
      acts, idleAct: acts.Idle || null, runAct: acts.Run || acts.Walk || null, atkAct: acts.Attack_Slash || acts.Attack_Ranged || null,
      castAct: acts.Ability_Q || acts.Ability_R || null, jumpAct: acts.Jump_Air || acts.Jump_Start || null, deathAct: acts.Death || null,
      activeAct, isRunning: false, atkToggle: 0, wasInAir: false, landAnimTimer: 0,
      orbiter, wings, slashArc, auraRing, shadowBlob, trapRing, stunStars, starfallHalo, dragonMount
    };
  }

  const fallback = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.35, 32),
    new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
  );
  fallback.rotation.x = -Math.PI / 2;
  fallback.position.y = 0.25;
  actorPivot.add(fallback);
  const slashArc = new THREE.Mesh(new THREE.RingGeometry(1.5, 3.6, 8), new THREE.MeshBasicMaterial({ color: accent, visible: false }));
  actorPivot.add(slashArc);
  return { root, actorPivot, model: fallback, bones: {}, bootMeshes: [], lastBootId: null, isGlb: false, slashArc, auraRing, shadowBlob, trapRing, stunStars, starfallHalo, dragonMount };
}

function buildHoneyfruitShrine() {
  const g = new THREE.Group();
  const env = getPS2EnvMaterials();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1.4, 5), env.bark); stem.position.y = 0.7;
  const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 0), flatMat(0x22c55e));
  leaf.scale.set(1.2, 0.72, 1.2); leaf.position.y = 1.45;
  g.add(stem, leaf, makeShadowBlob(1.7, 0.08));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), flatMat(0x86efac, 0, 0, 0x22c55e, 2.2));
    orb.position.set(Math.cos(a) * 1.15, 1.9, Math.sin(a) * 1.15);
    g.add(orb);
  }
  return g;
}

function buildRelicCrateShrine() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.9, 2.3), createBotWToonMat({ color: 0xb45309, rim: true, rimColor: 0xfde047, rimStrength: 0.32 }));
  base.position.y = 0.95;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.42, 2.55), createBotWToonMat({ color: 0xf59e0b, specStrength: 0.45 }));
  lid.position.y = 2.02;
  const bandX = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.05, 0.36), createBotWToonMat({ color: 0xfde047, specStrength: 0.55 }));
  bandX.position.y = 1.02;
  const bandZ = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.05, 2.6), createBotWToonMat({ color: 0xfde047, specStrength: 0.55 }));
  bandZ.position.y = 1.02;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), flatMat(0xfef08a, 0, 0, 0xf59e0b, 2.2));
  gem.position.y = 2.95;
  g.add(base, lid, bandX, bandZ, gem, makeShadowBlob(2.1, 0.08));
  return g;
}

function buildBridgeRuneShrine() {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 0.65, 8), createBotWToonMat({ color: 0xd8d2be, rim: false }));
  plinth.position.y = 0.32;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), flatMat(0x67e8f9, 0, 0, 0x22d3ee, 2.5));
  crystal.scale.set(0.85, 1.65, 0.85); crystal.position.y = 2.85;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.09, 6, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 2.4;
  g.add(plinth, crystal, ring, makeShadowBlob(1.9, 0.08));
  return g;
}

function distToTrailSegment(px, pz, x1, z1, x2, z2) {
  const vx = x2 - x1, vz = z2 - z1;
  const l2 = vx * vx + vz * vz;
  if (l2 < 1e-4) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / l2));
  return Math.hypot(px - (x1 + t * vx), pz - (z1 + t * vz));
}

window.Engine3D = (() => {
  const container = document.getElementById('webgl-container');
  const scene = new THREE.Scene();
  // Bright sunlit Summoner's Rift x Deadlock stylized sky & crisp aerial perspective!
  const SKY_HEX = 0x4b90c8;
  scene.background = new THREE.Color(SKY_HEX);
  scene.fog = new THREE.FogExp2(0x8ec2e2, 0.00042);

  const camera = new THREE.PerspectiveCamera(37, window.innerWidth / window.innerHeight, 1.5, 760);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let shadowTick = 0;
  let fpsAccumFrames = 0, fpsAccumSec = 0, lowFpsDuration = 0, perfDowngraded = false;
  window.__liveFps = 60;
  container.appendChild(renderer.domElement);

  // Real 2027 Golden-Hour HDRI Sky Reflections (valley_1k.hdr -> PMREM) balanced cleanly with ZERO glare!
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    new RGBELoader().load('/assets/hdri/valley_1k.hdr', (hdrTex) => {
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      scene.environment = pmrem.fromEquirectangular(hdrTex).texture;
      if ('environmentIntensity' in scene) scene.environmentIntensity = 0.48;
      hdrTex.dispose();
      pmrem.dispose();
    }, undefined, () => {
      pmrem.dispose();
    });
  } catch (_) {}

  // Multisampled HDR EffectComposer + Selective Bloom (ONLY neon blades/runes/crystals glow — ZERO milky haze!) + OutputPass
  let composer = null;
  let bloomPass = null;
  try {
    const rtW = Math.max(1, window.innerWidth), rtH = Math.max(1, window.innerHeight);
    const hdrTarget = new THREE.WebGLRenderTarget(rtW, rtH, { type: THREE.HalfFloatType, samples: 0 });
    composer = new EffectComposer(renderer, hdrTarget);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(rtW, rtH);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.max(1, Math.floor(rtW * 0.5)), Math.max(1, Math.floor(rtH * 0.5))), 0.12, 0.34, 1.48);
    composer.addPass(bloomPass);
    // 2027 Cinematic Golden-Hour Split-Tone, Local Contrast & Filmic Vignette Pass!
    const botwGradePass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uVibrance: { value: 0.18 },
        uVignette: { value: 0.22 }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uVibrance;
        uniform float uVignette;
        varying vec2 vUv;
        void main() {
          vec4 tex = texture2D(tDiffuse, vUv);
          vec3 c = tex.rgb;
          float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(c, smoothstep(vec3(0.0), vec3(1.0), c), 0.16);
          c = mix(c * vec3(0.92, 0.96, 1.06), c * vec3(1.06, 1.02, 0.94), smoothstep(0.18, 0.78, lum));
          float mx = max(c.r, max(c.g, c.b));
          float mn = min(c.r, min(c.g, c.b));
          float sat = mx - mn;
          c = mix(vec3(lum), c, 1.0 + uVibrance * (1.0 - clamp(sat * 1.4, 0.0, 0.9)));
          vec2 d = vUv - 0.5;
          float vig = 1.0 - dot(d, d) * uVignette * 2.1;
          c *= clamp(vig, 0.70, 1.0);
          gl_FragColor = vec4(c, tex.a);
        }
      `
    });
    composer.addPass(botwGradePass);
    composer.addPass(new OutputPass());
  } catch (_) {
    composer = null;
    bloomPass = null;
  }

  function renderScene() {
    // 120 FPS crisp direct single-pass cel-shaded rendering (toggle window.__enablePostBloom=true for optional HDR bloom)
    if (window.__enablePostBloom && composer) {
      try { composer.render(); return; } catch (_) { composer = null; }
    }
    renderer.render(scene, camera);
  }

  // Painted BotW Gradient Sky Dome + Warm Sun Halo (follows camera smoothly!)
  const skyUniforms = {
    uZenith: { value: new THREE.Color(0x2c78d4) },
    uMid: { value: new THREE.Color(0x60b4f4) },
    uHorizon: { value: new THREE.Color(0xd8f0ff) },
    uSunColor: { value: new THREE.Color(0xfff2d6) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() }
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(520, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uHorizon;
        uniform vec3 uSunColor; uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.36, h));
          col = mix(col, uZenith, smoothstep(0.28, 0.92, h));
          float sunDot = max(dot(normalize(vDir), uSunDir), 0.0);
          col += uSunColor * (pow(sunDot, 22.0) * 0.14 + pow(sunDot, 220.0) * 0.36);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    })
  );
  scene.add(skyDome);

  // Summoner's Rift x Deadlock Golden-Daylight 3-Point Lighting (crisp readable shadows!)
  const hemi = new THREE.HemisphereLight(0x9bcaf2, 0x2a3c28, 0.54);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe5b8, 1.68);
  sun.position.set(55, 88, 42);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 2.2;
  sun.shadow.camera.near = 15;
  sun.shadow.camera.far = 260;
  sun.shadow.camera.left = -62;
  sun.shadow.camera.right = 62;
  sun.shadow.camera.top = 62;
  sun.shadow.camera.bottom = -62;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0x6fb4f0, 0.46);
  rim.position.set(-55, 45, -45);
  scene.add(rim);
  // Subtle dynamic Lobby rim/back light colored to selected champion's accent!
  const showcaseRim = new THREE.PointLight(0x22d3ee, 18.0, 28.0, 1.6);
  showcaseRim.position.set(4.5, 6.5, -5.0);
  showcaseRim.visible = false;
  scene.add(showcaseRim);

  const vfx = createVFXManager(scene, SCALE);
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2();

  let envGroup = null;
  let _cachedWalls = [];
  let fireflyPoints = null;
  let prevFrameTime = 0;

  const champRigs = new Map();
  const champDefs = new Map();
  const crateMeshes = new Map();
  const turretMeshes = new Map();
  const coreMeshes = new Map();
  const bossMeshes = new Map();
  const destructibleMeshes = new Map();

  // Recycled Minion Pools (ZERO GC / material leaks!)
  const minionActive = new Map(); // id -> mesh
  const minionFreePools = new Map(); // "blue_melee" -> [mesh,...]
  const projPoolByStyle = new Map();
  const orbPool = [];
  const soulOrbPool = [];
  const debrisPool = [];
  const dustVeilPool = [];
  const _aliveMinionIds = new Set();
  const _groundZones = [];
  const _beamZones = [];
  const zonePool = [];
  const beamPool = [];
  const clickPool = [];
  const effigyPool = [];
  const wardPool = [];
  const torchFlames = [];
  const windmillBlades = [];
  const driftingClouds = [];
  const bobbingBoats = [];
  const wavingBanners = [];
  const riverRapids = [];
  const butterflies = [];
  const teleportShrineRings = [];

  // Pass 12 Procedural Alpha Textures & Organic Curved Geometry Helpers
  function makeSoftDiscTex(innerAlpha = 0.55) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d').createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0.0, `rgba(255,255,255,${innerAlpha})`);
    g.addColorStop(0.55, `rgba(255,255,255,${(innerAlpha * 0.45).toFixed(2)})`);
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    const ctx = c.getContext('2d'); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
  }
  const GROUND_PATCH_TEX = makeSoftDiscTex(0.46);
  const CLOUD_SHADOW_TEX = makeSoftDiscTex(0.65);
  const SOFT_CLEAR_TEX = makeSoftDiscTex(0.88);

  function createRoundedRectShape(w, h, r) {
    const rad = Math.max(0.5, Math.min(r, w * 0.48, h * 0.48));
    const hw = w / 2, hh = h / 2;
    const s = new THREE.Shape();
    s.moveTo(-hw + rad, -hh);
    s.lineTo(hw - rad, -hh);
    s.absarc(hw - rad, -hh + rad, rad, -Math.PI / 2, 0, false);
    s.lineTo(hw, hh - rad);
    s.absarc(hw - rad, hh - rad, rad, 0, Math.PI / 2, false);
    s.lineTo(-hw + rad, hh);
    s.absarc(-hw + rad, hh - rad, rad, Math.PI / 2, Math.PI, false);
    s.lineTo(-hw, -hh + rad);
    s.absarc(-hw + rad, -hh + rad, rad, Math.PI, Math.PI * 1.5, false);
    return s;
  }

  function buildSmoothRibbonMesh(pts2D, width, y, mat, segs = 28, vScale = 1.0) {
    const vPts = pts2D.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(vPts, false, 'centripetal', 0.5);
    const sampled = curve.getPoints(segs);
    const pos = [], uvs = [], idx = [];
    const hw = width * 0.5;
    let distAcc = 0;
    for (let i = 0; i < sampled.length; i++) {
      const p = sampled[i];
      if (i > 0) distAcc += p.distanceTo(sampled[i - 1]);
      const prev = sampled[Math.max(0, i - 1)];
      const next = sampled[Math.min(sampled.length - 1, i + 1)];
      const tx = next.x - prev.x, tz = next.z - prev.z;
      const tl = Math.max(1e-4, Math.hypot(tx, tz));
      const nx = -tz / tl, nz = tx / tl;
      pos.push(p.x + nx * hw, y, p.z + nz * hw);
      pos.push(p.x - nx * hw, y, p.z - nz * hw);
      const u = distAcc * 0.08;
      uvs.push(u, 0, u, vScale);
      if (i < sampled.length - 1) {
        const b = i * 2;
        idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    return { mesh: m, sampled };
  }

  let targetRingMesh = null;
  let hoverRingMesh = null;
  let rangeRingMesh = null;
  let waypointArrowMesh = null;
  let cursorRingMesh = null;
  let canopyRingMesh = null;
  let parkourArcMesh = null;
  let lockReticleMesh = null;
  let leadDotMesh = null;
  let abilityIndGroup = null;
  let lastConeKey = '';
  const fallenStumps = new Map();
  let stumpGeo = null, stumpMat = null;

  function clearGroup(map) {
    for (const obj of map.values()) scene.remove(obj.root || obj);
    map.clear();
  }

  function releaseAllMinions() {
    for (const m of minionActive.values()) {
      m.visible = false;
      const key = `${m.userData.team}_${m.userData.minionType}`;
      let pool = minionFreePools.get(key);
      if (!pool) { pool = []; minionFreePools.set(key, pool); }
      pool.push(m);
    }
    minionActive.clear();
  }

  function acquireMinion(team, type, isSuper = false) {
    const isMedic = type === 'medic';
    const mKey = isSuper ? 'super' : type;
    const baseType = type;
    const key = `${team}_${mKey}`;
    const glbKey = `minion_${isSuper ? 'super' : baseType}`;
    const glbData = glbCache.aiMonsters[glbKey];
    let pool = minionFreePools.get(key);
    if (pool && pool.length) {
      const m = pool.pop();
      if (glbData && !m.userData.isSculptedMinion) {
        scene.remove(m);
      } else {
        m.visible = true;
        return m;
      }
    }
    const fallbackType = isMedic ? 'caster' : baseType;
    const m = (glbData && buildSculptedMinionFromGlb(team, baseType, isSuper, glbData)) || buildPS2Minion(team, fallbackType, isSuper);
    m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    m.userData.minionType = mKey;
    if (isMedic) {
      const medRing = new THREE.Mesh(
        new THREE.RingGeometry(1.18, 1.48, 24),
        new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
      );
      medRing.rotation.x = -Math.PI / 2; medRing.position.y = 0.14;
      m.add(medRing);
      m.userData.medicRing = medRing;
    }
    m.add(makeShadowBlob(type === 'cannon' || isSuper ? 1.85 : (isMedic ? 1.15 : 1.05), 0.08));
    scene.add(m);
    return m;
  }

  function makeCourtyardStoneMat(isBlue) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = isBlue ? '#7a8870' : '#5a423e';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const cw = 512 / cols;
      const ox = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const px = col * cw + ox + 4;
        const py = r * rh + 4;
        const w = cw - 8;
        const h = rh - 8;
        const j = ((r * 31 + (col + 4) * 53) % 19) - 9;
        if (isBlue) {
          // Pale carved limestone + subtle celadon-moss mortar
          ctx.fillStyle = `rgb(${220 + j},${213 + j},${196 + j})`;
        } else {
          // Brightened warm russet-slate stone (~rgb(118,96,92)) so dragon shadows never muddy the courtyard!
          ctx.fillStyle = `rgb(${118 + j},${96 + j},${92 + j})`;
        }
        ctx.beginPath();
        ctx.roundRect(px, py, w, h, 7);
        ctx.fill();
        // Crisp chiseled top-left sunlit bevel highlight
        ctx.fillStyle = isBlue ? 'rgba(255,252,238,0.28)' : 'rgba(255,214,174,0.22)';
        ctx.fillRect(px + 6, py + 4, w - 12, 5);
        // Subtle recessed stone joint outline
        ctx.strokeStyle = isBlue ? 'rgba(104,118,90,0.42)' : 'rgba(72,48,44,0.52)';
        ctx.lineWidth = 2.0;
        ctx.stroke();
        // Subtle inlaid gold/crimson-gold rune trim accents on alternating courtyard flagstones
        if ((r + col) % 4 === 0) {
          ctx.strokeStyle = isBlue ? 'rgba(208,176,92,0.42)' : 'rgba(218,124,84,0.40)';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(px + 14, py + 12, w - 28, h - 24);
        } else if ((r + col) % 3 === 0) {
          ctx.fillStyle = isBlue ? 'rgba(112,134,86,0.22)' : 'rgba(196,132,96,0.18)';
          ctx.fillRect(px + w * 0.14, py + h * 0.72, 12, 5);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.068, 0.068);
    tex.anisotropy = 4;
    return createBotWToonMat({ color: 0xffffff, map: tex, painterlyWrap: true, rim: false, specStrength: 0.10, inkEdge: false });
  }

  function makeSpiralPitFloorMat(isVoid) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256, cy = 256;
    ctx.fillStyle = isVoid ? '#222130' : '#3a2d28';
    ctx.fillRect(0, 0, 512, 512);
    // Concentric carved Summoner's Rift dragon-pit stone rings with recessed mossy seams!
    const ringCount = 5;
    for (let r = ringCount; r >= 1; r--) {
      const outerR = (r / ringCount) * 248;
      const innerR = ((r - 1) / ringCount) * 248;
      const segs = 6 + r * 2;
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2 + r * 0.35;
        const a1 = ((s + 1) / segs) * Math.PI * 2 + r * 0.35;
        const v = (((r * 17 + s * 29) % 15) - 7);
        ctx.fillStyle = isVoid
          ? `rgb(${58 + v + r * 3},${54 + v + r * 2},${76 + v + r * 3})`
          : `rgb(${94 + v + r * 3},${76 + v + r * 2},${64 + v + r * 2})`;
        ctx.beginPath();
        ctx.arc(cx, cy, outerR - 3, a0 + 0.025, a1 - 0.025);
        ctx.arc(cx, cy, Math.max(2, innerR + 3), a1 - 0.025, a0 + 0.025, true);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isVoid ? 'rgba(136,104,196,0.20)' : 'rgba(198,136,78,0.22)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    // Soft carved spiral rune swirl in center
    ctx.strokeStyle = isVoid ? 'rgba(192,132,252,0.48)' : 'rgba(245,158,11,0.48)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let t = 0; t < 3.6 * Math.PI; t += 0.1) {
      const rad = t * 14.5;
      const px = cx + Math.cos(t) * rad, py = cy + Math.sin(t) * rad;
      if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    // Moss crevices hugging outer pit border
    const mg = ctx.createRadialGradient(cx, cy, 175, cx, cy, 256);
    mg.addColorStop(0, 'rgba(62,102,52,0)');
    mg.addColorStop(1, isVoid ? 'rgba(54,88,60,0.45)' : 'rgba(84,96,52,0.42)');
    ctx.fillStyle = mg; ctx.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return createBotWToonMat({ color: 0xffffff, map: tex, painterlyWrap: true, rim: false, specStrength: 0.12, inkEdge: false });
  }

  function buildDestructibleMesh(d) {
    const g = new THREE.Group();
    const isWood = d.kind === 'timber_barricade';
    const isMon = d.kind === 'cliff_monolith';
    const stoneMat = createBotWToonMat({ color: isMon ? 0x747c72 : 0xc4bca6, rim: true, rimColor: 0xe8f4d4, rimStrength: 0.18 });
    const woodMat = createBotWToonMat({ color: 0x6f4a2e, rim: true, rimColor: 0xd9a86c, rimStrength: 0.16 });
    const mossMat = createBotWToonMat({ color: 0x5c9646, rim: false });
    const crackMat = new THREE.MeshBasicMaterial({ color: isWood ? 0xf59e0b : 0x67e8f9, transparent: true, opacity: 0.0, depthWrite: false });
    const upper = new THREE.Group();
    if (isWood) {
      for (let i = -2; i <= 2; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 6.2 + (i % 2) * 0.9, 8), woodMat);
        log.position.set(i * 1.05, 3.1, (i % 2) * 0.25);
        log.rotation.z = i * 0.05;
        upper.add(log);
      }
      const cross = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.62, 0.68), woodMat);
      cross.position.set(0, 2.6, 0.55);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.54, 0.62), woodMat);
      brace.position.set(0, 4.4, -0.45);
      const crack = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.24, 1.55), crackMat);
      crack.position.set(0, 3.4, 0);
      upper.add(cross, brace, crack);
    } else if (isMon) {
      const rock = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 3.2, 9.8, 7), stoneMat);
      rock.position.y = 4.9;
      const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), mossMat);
      cap.scale.set(1.25, 0.45, 1.15); cap.position.y = 9.4;
      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.4, 4.2), crackMat);
      rune.position.y = 4.6;
      upper.add(rock, cap, rune);
    } else {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.25, 8.6, 8), stoneMat);
      col.position.y = 4.3;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 4.4), stoneMat);
      cap.position.y = 8.8;
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 0), mossMat);
      moss.scale.set(1.3, 0.4, 1.2); moss.position.y = 9.35;
      const seam = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.16, 6, 16), crackMat);
      seam.rotation.x = Math.PI / 2; seam.position.y = 4.4;
      upper.add(col, cap, moss, seam);
    }
    const baseRubble = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 0.72, 8), isWood ? woodMat : stoneMat);
    baseRubble.position.y = 0.36;
    g.add(baseRubble, upper, makeShadowBlob(3.4, 0.08));
    g.position.set(d.x * SCALE, 0, d.y * SCALE);
    g.userData = { upper, crackMat, kind: d.kind };
    return g;
  }

  function buildArena(WORLD, TOP_Y, BOT_Y, BRUSHES, WALLS, playerRole = 'top', jungleBosses = [], JUNGLE_TRAILS = [], playerTeam = 'blue', teleportShrines = []) {
    if (envGroup) scene.remove(envGroup);
    envGroup = new THREE.Group();
    torchFlames.length = 0; windmillBlades.length = 0; driftingClouds.length = 0;
    _cachedWalls = WALLS || [];
    window.WORLD_PROPS = [];
    let propSeq = 1;
    const registerWorldProp = (keyPrefix, x3, z3, rWorld, landRWorld, zTopWorld, kind) => {
      window.WORLD_PROPS.push({
        id: propSeq++,
        key: `${keyPrefix}_${propSeq}`,
        x: x3 / SCALE,
        y: z3 / SCALE,
        r: rWorld,
        landR: landRWorld,
        zTop: zTopWorld,
        kind
      });
    };

    const W = WORLD.w * SCALE, H = WORLD.h * SCALE;
    const env = getPS2EnvMaterials();
    const topZ = TOP_Y * SCALE, botZ = BOT_Y * SCALE;
    bobbingBoats.length = 0; wavingBanners.length = 0; riverRapids.length = 0;
    butterflies.length = 0; teleportShrineRings.length = 0;

    // 1. Unified 4-Layer PolyHaven 1K PBR Splat-Mapped Displaced 3D Terrain (sinuous river + 14 organic sculpted hills + rock flanks!)
    const terrain2027 = createUnifiedPBRTerrain(W, H, TOP_Y, BOT_Y, SCALE, JUNGLE_TRAILS, botwTimeUniform, WALLS);
    envGroup.add(terrain2027);
    const sunbeams2027 = createVolumetricSunbeams(W, H);
    envGroup.add(sunbeams2027);
    const patchGeo = new THREE.PlaneGeometry(1, 1);

    // 2. Seamless Connected Curved Spline Jungle Roads (soft feathered dirt blends cleanly into ANY meadow/autumn grass!)
    const trailSegs3D = [];
    if (env.dirtTrail) env.dirtTrail.depthWrite = false;
    const stepStoneGeo = new THREE.DodecahedronGeometry(0.95, 0);
    const capGeo = new THREE.PlaneGeometry(2.0, 2.0);
    const trailCapMat = new THREE.MeshBasicMaterial({ map: SOFT_CLEAR_TEX, color: 0xdfb97a, transparent: true, opacity: 0.82, depthWrite: false });
    (JUNGLE_TRAILS || []).forEach((tr) => {
      const pts2D = (tr.pts || []).map(([x, y]) => [x * SCALE, y * SCALE]);
      if (pts2D.length < 2) return;
      const w3 = (tr.w || 90) * SCALE;
      const road = buildSmoothRibbonMesh(pts2D, w3, 0.085, env.dirtTrail, 32, 1.0);
      // Unified 4-layer PBR splat terrain already paints seamless forest earth trails!
      for (let i = 0; i < road.sampled.length - 1; i++) {
        const a = road.sampled[i], b = road.sampled[i + 1];
        trailSegs3D.push([a.x, a.z, b.x, b.z, w3 * 0.78]);
        if (i > 0 && i < road.sampled.length - 1 && i % 6 === 0) {
          const st = new THREE.Mesh(stepStoneGeo, env.boulder);
          st.scale.set(0.88, 0.08, 0.68); st.position.set(a.x + (hash01(i * 11) - 0.5) * 2.4, 0.095, a.z + (hash01(i * 17) - 0.5) * 2.4);
          st.rotation.y = i * 1.2; st.receiveShadow = true; envGroup.add(st);
        }
      }
    });
    const isOnTrail = (px, pz, pad = 2.8) => trailSegs3D.some((ts) => distToTrailSegment(px, pz, ts[0], ts[1], ts[2], ts[3]) < ts[4] + pad);

    // 3. Epic Summoner's Rift River Boss Pits (North: VOID LEVIATHAN y=1140 | South: ANCIENT WYRM y=2480!)
    const rockRimSpots = [];
    const levSanctZ = 114;
    const wyrmSanctZ = 248;
    const midSanctX = W / 2;
    const voidPitFloorMat = makeSpiralPitFloorMat(true);
    const wyrmPitFloorMat = makeSpiralPitFloorMat(false);
    const obsidianMat = createBotWToonMat({ color: 0x322b44, rim: true, rimColor: 0xc084fc, rimStrength: 0.22, specStrength: 0.18 });
    const sunSlateMat = createBotWToonMat({ color: 0x6c5848, rim: true, rimColor: 0xf5b864, rimStrength: 0.22, specStrength: 0.18 });
    const midStepOuter = new THREE.Mesh(new THREE.CylinderGeometry(20.6, 22.8, 0.42, 24), obsidianMat);
    midStepOuter.position.set(midSanctX, 0.14, levSanctZ); midStepOuter.receiveShadow = true; envGroup.add(midStepOuter);
    const midFloor = new THREE.Mesh(new THREE.CylinderGeometry(18.2, 19.6, 0.50, 24), voidPitFloorMat);
    midFloor.position.set(midSanctX, 0.28, levSanctZ); midFloor.receiveShadow = true; envGroup.add(midFloor);
    const midRune = new THREE.Mesh(new THREE.RingGeometry(15.2, 16.4, 24), new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide, transparent: true, opacity: 0.68, depthWrite: false }));
    midRune.rotation.x = -Math.PI / 2; midRune.position.set(midSanctX, 0.56, levSanctZ); envGroup.add(midRune);
    const innerRune = new THREE.Mesh(new THREE.RingGeometry(7.2, 7.9, 24), new THREE.MeshBasicMaterial({ color: 0xe879f9, side: THREE.DoubleSide, transparent: true, opacity: 0.44, depthWrite: false }));
    innerRune.rotation.x = -Math.PI / 2; innerRune.position.set(midSanctX, 0.57, levSanctZ); envGroup.add(innerRune);
    // Curved rear Void Crest Monolith Wall + glowing sigil opening SOUTH toward Mid-River!
    const voidCrestWall = new THREE.Mesh(new THREE.CylinderGeometry(19.0, 20.2, 5.8, 12, 1, false, Math.PI * 0.72, Math.PI * 0.56), obsidianMat);
    voidCrestWall.position.set(midSanctX, 2.8, levSanctZ); voidCrestWall.castShadow = true; voidCrestWall.receiveShadow = true;
    const voidSigil = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.35, 6), flatMat(0xe879f9, 0, 0, 0xa855f7, 2.6));
    voidSigil.position.set(midSanctX, 3.6, levSanctZ - 18.2);
    envGroup.add(voidCrestWall, voidSigil); torchFlames.push(voidSigil);
    // Sharp chiseled angular boulders embracing the pit rim (uses real Cycles-baked botw_boulder.glb!)
    const pitEnvRef = envGroup;
    loadEnvAsset(gltfLoader, 'botw_boulder.glb', false, (entry) => {
      if (envGroup !== pitEnvRef || !entry) return;
      for (let s = 0; s < 9; s++) {
        const ang = Math.PI / 2 + 0.85 + (s / 8) * (Math.PI * 2 - 1.70);
        const wx = midSanctX + Math.cos(ang) * 19.6, wz = levSanctZ + Math.sin(ang) * 19.6;
        const rk = placeEnvModel(entry, wx, -0.35, wz, 5.4 + (s % 2) * 1.4, -ang + s * 0.5, {
          sx: 1.25, sz: 1.15, tint: 0x4b4363, tintAmt: 0.42, rimColor: 0xc084fc, rimStrength: 0.22
        });
        if (rk) pitEnvRef.add(rk);
      }
    });
    for (let a = 0; a < 4; a++) {
      const ang = (a / 4) * Math.PI * 2 + 0.785;
      const px = midSanctX + Math.cos(ang) * 16.0, pz = levSanctZ + Math.sin(ang) * 16.0;
      if (pz > levSanctZ + 11) continue;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.92, 4.8, 6), obsidianMat); pil.position.set(px, 2.4, pz);
      const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.76, 0), flatMat(0xc084fc, 0, 0, 0xa855f7, 2.6)); fl.position.set(px, 5.4, pz);
      envGroup.add(pil, fl); torchFlames.push(fl);
    }

    (jungleBosses || []).forEach((jb) => {
      if (jb.isMinionAdd || jb.isGuardianDragon || jb.id === 'boss_leviathan') return;
      const jx = jb.homeX * SCALE, jz = jb.homeY * SCALE;
      if (jb.isBoss) {
        // South Ancient Wyrm Crater (Summoner's Rift dragon pit: carved sun-stone spiral + bronze rune rim + angular rocks!)
        const pitStep = new THREE.Mesh(new THREE.CylinderGeometry(20.8, 23.0, 0.44, 24), sunSlateMat);
        pitStep.position.set(jx, 0.14, jz); pitStep.receiveShadow = true; envGroup.add(pitStep);
        const pitFloor = new THREE.Mesh(new THREE.CylinderGeometry(18.4, 19.8, 0.50, 24), wyrmPitFloorMat);
        pitFloor.position.set(jx, 0.28, jz); pitFloor.receiveShadow = true; envGroup.add(pitFloor);
        const wyrmRune = new THREE.Mesh(new THREE.RingGeometry(15.2, 16.5, 24), new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.70, depthWrite: false }));
        wyrmRune.rotation.x = -Math.PI / 2; wyrmRune.position.set(jx, 0.56, jz); envGroup.add(wyrmRune);
        const wyrmCrestWall = new THREE.Mesh(new THREE.CylinderGeometry(19.0, 20.4, 5.8, 12, 1, false, -Math.PI * 0.28, Math.PI * 0.56), sunSlateMat);
        wyrmCrestWall.position.set(jx, 2.8, jz); wyrmCrestWall.castShadow = true; wyrmCrestWall.receiveShadow = true;
        const wyrmSigil = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.35, 6), flatMat(0xfbbf24, 0, 0, 0xf97316, 2.6));
        wyrmSigil.position.set(jx, 3.6, jz + 18.2); wyrmSigil.rotation.y = Math.PI;
        envGroup.add(wyrmCrestWall, wyrmSigil); torchFlames.push(wyrmSigil);
        loadEnvAsset(gltfLoader, 'botw_boulder.glb', false, (entry) => {
          if (envGroup !== pitEnvRef || !entry) return;
          const openDir = -Math.PI / 2;
          for (let s = 0; s < 9; s++) {
            const ang = openDir + 0.82 + (s / 8) * (Math.PI * 2 - 1.64);
            const wx = jx + Math.cos(ang) * 19.6, wz = jz + Math.sin(ang) * 19.6;
            const rk = placeEnvModel(entry, wx, -0.35, wz, 5.4 + (s % 2) * 1.4, -ang + s * 0.6, {
              sx: 1.25, sz: 1.15, tint: 0x8a6d52, tintAmt: 0.36, rimColor: 0xf59e0b, rimStrength: 0.22
            });
            if (rk) pitEnvRef.add(rk);
          }
        });
        for (let a = 0; a < 4; a++) {
          const ang = (a / 4) * Math.PI * 2 + 0.4;
          const px = jx + Math.cos(ang) * 16.0, pz = jz + Math.sin(ang) * 16.0;
          if (pz < jz - 11) continue;
          const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.96, 4.8, 6), sunSlateMat); pil.position.set(px, 2.4, pz); pil.castShadow = true;
          const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.80, 0), flatMat(0xf97316, 0, 0, 0xfb923c, 2.4)); fl.position.set(px, 5.5, pz);
          envGroup.add(pil, fl); torchFlames.push(fl);
        }
      } else {
        // Feathered alpha-blended BotW dirt clearing (ZERO harsh geometric disc cut!)
        const rad = jb.buffType ? 13.5 : 10.5;
        const cMat = new THREE.MeshBasicMaterial({
          map: SOFT_CLEAR_TEX, color: jb.homeX < W / (2 * SCALE) ? 0xb8a06e : 0x8a6d5a,
          transparent: true, opacity: 0.76, depthWrite: false
        });
        const clearing = new THREE.Mesh(patchGeo, cMat);
        clearing.rotation.x = -Math.PI / 2; clearing.position.set(jx, 0.088, jz);
        clearing.scale.set(rad * 2.55, rad * 2.55, 1); envGroup.add(clearing);
        const openAng = jb.homeX < W / (2 * SCALE) ? 0 : Math.PI;
        for (let r = 0; r < 5; r++) {
          const ang = openAng + 0.9 + (r / 4) * (Math.PI * 2 - 1.8);
          const rx = jx + Math.cos(ang) * (rad + 3.0), rz = jz + Math.sin(ang) * (rad + 3.0);
          if (!isOnTrail(rx, rz, 3.2)) rockRimSpots.push({ x: rx, z: rz, sx: 1.4, sy: 1.15, sz: 1.4 });
        }
        if (jb.buffType) {
          const rCol = jb.buffType === 'blue' ? 0x38bdf8 : 0xf97316;
          const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.2, 10), new THREE.MeshBasicMaterial({ color: rCol, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
          ring.rotation.x = -Math.PI / 2; ring.position.set(jx, 0.14, jz); envGroup.add(ring);
        }
      }
    });

    // 4. Sunken Organic Curved River Shorelines + Shimmering Cerulean Water + Cattail Reeds!
    const bankPtsL = [], bankPtsR = [];
    for (let bz = -20; bz <= H + 20; bz += 26) {
      const sway = Math.sin(bz * 0.032) * 1.9 + Math.cos(bz * 0.068) * 0.9;
      bankPtsL.push([W / 2 - 14.2 + sway, bz]);
      bankPtsR.push([W / 2 + 14.2 + sway * 0.85, bz]);
    }
    // Custom 2027 GLSL Fresnel River Water Shader (dual waves, turquoise shallows, sapphire depth & shoreline foam!)
    const river = createRealisticRiverWater(W, H, topZ, botZ, botwTimeUniform);
    envGroup.add(river);

    // Subtle river-edge pebble clusters & grass border tufts following sinuous riverCenterX!
    const pebbleGeo = new THREE.DodecahedronGeometry(0.65, 0);
    const pebbleMat = flatMat(0x8c8578);
    const tuftGeo = new THREE.ConeGeometry(0.45, 1.15, 4);
    const tuftMat = flatMat(0x3f8a2c);
    for (let sz = 16; sz < H - 16; sz += 14) {
      if (Math.abs(sz - topZ) < 15 || Math.abs(sz - botZ) < 15 || Math.abs(sz - levSanctZ) < 22 || Math.abs(sz - wyrmSanctZ) < 22) continue;
      if (Math.abs(sz - 166) < 7 || Math.abs(sz - 194) < 7) continue;
      const rcx = riverCenterX(sz, W);
      [-1, 1].forEach((side) => {
        const px = rcx + side * (16.2 + hash01(sz * (side > 0 ? 5.1 : 3.7)) * 1.4);
        const pb = new THREE.Mesh(pebbleGeo, pebbleMat);
        pb.scale.set(1.2, 0.48, 0.9); pb.position.set(px, 0.16, sz); pb.rotation.y = sz * 0.4;
        const tf = new THREE.Mesh(tuftGeo, tuftMat);
        tf.position.set(px + side * 1.1, 0.48, sz + 2.2); tf.rotation.z = side * -0.18;
        envGroup.add(pb, tf);
      });
    }

    // OSRS river docks & rowboats removed for clean Summoner's Rift river sightlines!
    const postMat = flatMat(0x523118);

    // Emerald Cattail Reeds lining sinuous riverbanks!
    const reedPositions = [];
    for (let rz = 20; rz < H - 20; rz += 9) {
      if (Math.abs(rz - topZ) < 16 || Math.abs(rz - botZ) < 16 || Math.abs(rz - levSanctZ) < 27 || Math.abs(rz - wyrmSanctZ) < 24 || Math.abs(rz - 166) < 8 || Math.abs(rz - 194) < 8) continue;
      const rcx = riverCenterX(rz, W);
      if (hash01(rz * 6.7) > 0.42) reedPositions.push({ x: rcx - 12.2 - hash01(rz) * 2.4, z: rz });
      if (hash01(rz * 9.1) > 0.42) reedPositions.push({ x: rcx + 12.2 + hash01(rz + 3) * 2.4, z: rz });
    }
    if (reedPositions.length) {
      const dummyR = new THREE.Object3D();
      const reedStalk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.16, 2.5, 4), flatMat(0x2e7d2b), reedPositions.length);
      const reedTip = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 5), flatMat(0x5c3415), reedPositions.length);
      reedPositions.forEach((rp, idx) => {
        dummyR.position.set(rp.x, 1.25, rp.z); dummyR.rotation.set(0, idx * 0.7, (hash01(idx) - 0.5) * 0.14); dummyR.updateMatrix();
        reedStalk.setMatrixAt(idx, dummyR.matrix);
        dummyR.position.set(rp.x, 2.35, rp.z); dummyR.updateMatrix();
        reedTip.setMatrixAt(idx, dummyR.matrix);
      });
      reedStalk.instanceMatrix.needsUpdate = true; reedTip.instanceMatrix.needsUpdate = true;
      envGroup.add(reedStalk, reedTip);
    }

    const lilyMat = flatMat(0x38b349);
    const lotusMat = flatMat(0xf472b6, 0, 0, 0xf472b6, 0.4);
    for (let lp = 0; lp < 16; lp++) {
      const lz = 30 + hash01(lp * 13) * (H - 60);
      const lx = riverCenterX(lz, W) + (hash01(lp * 7) - 0.5) * 14;
      if (Math.abs(lz - topZ) < 16 || Math.abs(lz - botZ) < 16 || Math.abs(lz - levSanctZ) < 28 || Math.abs(lz - wyrmSanctZ) < 25 || Math.abs(lz - 166) < 10 || Math.abs(lz - 194) < 10) continue;
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.12, 7, 1, false, 0.2, Math.PI * 1.8), lilyMat);
      pad.position.set(lx, 0.16, lz); pad.rotation.y = lp * 1.3; envGroup.add(pad);
      if (lp % 3 === 0) {
        const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), lotusMat);
        fl.position.set(lx, 0.42, lz); envGroup.add(fl);
      }
    }

    // 5. Connected Citadel Base Sanctuaries — bright weathered Hyrule cream-ochre stone matching lanes cleanly!
    const baseCourtMat = flatMat(0xd2c7ae);
    const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd782 });
    const makeTowerWindows = (x, y, z, rad, count = 4) => {
      for (let wi = 0; wi < count; wi++) {
        const wa = (wi / count) * Math.PI * 2 + 0.35;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.95), winGlowMat);
        win.position.set(x + Math.cos(wa) * (rad + 0.08), y, z + Math.sin(wa) * (rad + 0.08));
        win.rotation.y = -wa + Math.PI / 2;
        envGroup.add(win);
      }
    };
    const makeBattlements = (x, y, z, rad, mat, count = 8) => {
      for (let bi = 0; bi < count; bi++) {
        const ba = (bi / count) * Math.PI * 2;
        const mer = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.25, 1.15), mat);
        mer.position.set(x + Math.cos(ba) * rad, y, z + Math.sin(ba) * rad);
        mer.rotation.y = -ba + Math.PI / 2;
        envGroup.add(mer);
      }
    };
    [true, false].forEach((isBlue) => {
      const baseCenterX = isBlue ? 32 : (W - 32);
      const fountainX = isBlue ? 12.2 : (W - 12.2);
      const gateX = isBlue ? 64 : (W - 64);
      const trimCol = isBlue ? 0x2563eb : 0xc0392b;
      const waterCol = isBlue ? 0x1e88c9 : 0x9b2c38;
      const trimMat = flatMat(trimCol, 0, 0, trimCol, 0.45);
      const fountainWaterMat = flatMat(waterCol, 0, 0, isBlue ? 0x38bdf8 : 0xef4444, 0.48);
      const roofMat = isBlue ? (env.roofShingleBlue || flatMat(0x2d5e9c)) : (env.roofShingleRed || flatMat(0xa83b32));
      const millRoofMat = isBlue ? (env.roofShingleTeal || flatMat(0x2e828f)) : roofMat;

      // Grounded, 100% Un-Stretched Breath-of-the-Wild Citadel Stone Courtyard (zero warped oval dartboards!)
      const plazaStoneMat = makeCourtyardStoneMat(isBlue);
      const plazaTrimMat = createBotWToonMat({ color: isBlue ? 0xb4a78d : 0x7a5f58, rim: false, specStrength: 0.10, inkEdge: false });
      const softBaseEdge = new THREE.Mesh(
        patchGeo,
        new THREE.MeshBasicMaterial({ map: SOFT_CLEAR_TEX, color: isBlue ? 0x6ea25a : 0x785448, transparent: true, opacity: 0.56, depthWrite: false })
      );
      softBaseEdge.rotation.x = -Math.PI / 2; softBaseEdge.position.set(baseCenterX, 0.05, H / 2);
      softBaseEdge.scale.set(96, 244, 1);
      envGroup.add(softBaseEdge);
      const outerCurb = new THREE.Mesh(new THREE.ShapeGeometry(createRoundedRectShape(72, 180, 20), 10), plazaTrimMat);
      outerCurb.rotation.x = -Math.PI / 2; outerCurb.position.set(baseCenterX, 0.09, H / 2); outerCurb.receiveShadow = true;
      const innerPlaza = new THREE.Mesh(new THREE.ShapeGeometry(createRoundedRectShape(67, 174, 17), 10), plazaStoneMat);
      innerPlaza.rotation.x = -Math.PI / 2; innerPlaza.position.set(baseCenterX, 0.16, H / 2); innerPlaza.receiveShadow = true;
      // Strictly 1:1 circular carved stone dais beneath Nexus Core (muted antique brass rim, ZERO giant neon circles!)
      const daisMat = createBotWToonMat({ color: isBlue ? 0xe0d7c2 : 0x8b6e68, rim: false, specStrength: 0.14 });
      const coreDais = new THREE.Mesh(new THREE.CylinderGeometry(13.8, 14.8, 0.24, 32), daisMat);
      coreDais.position.set(isBlue ? 33 : (W - 33), 0.18, H / 2); coreDais.receiveShadow = true;
      const daisRim = new THREE.Mesh(new THREE.RingGeometry(12.6, 13.15, 36), createBotWToonMat({ color: isBlue ? 0xc8a458 : 0xb56d45, specStrength: 0.45 }));
      daisRim.rotation.x = -Math.PI / 2; daisRim.position.set(isBlue ? 33 : (W - 33), 0.31, H / 2);
      const fStep = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.6, 0.28, 8), daisMat);
      fStep.position.set(fountainX, 0.18, H / 2); fStep.receiveShadow = true;
      envGroup.add(outerCurb, innerPlaza, coreDais, daisRim, fStep);

      // Cohesive Blender-sculpted BotW Healing Fountain (replaces old stacked cylinders!)
      registerWorldProp('fountain', fountainX, H / 2, 52, 64, 76, 'fountain');
      const fBaseStep = new THREE.Mesh(new THREE.CylinderGeometry(8.0, 8.8, 0.26, 16), env.mossStone || env.boulder);
      fBaseStep.position.set(fountainX, 0.13, H / 2); fBaseStep.receiveShadow = true;
      envGroup.add(fBaseStep);
      const fKeepRef = envGroup;
      loadEnvAsset(gltfLoader, 'botw_base_fountain.glb', false, (entry) => {
        if (envGroup !== fKeepRef) return;
        const fm = placeEnvModel(entry, fountainX, 0.16, H / 2, 10.6, 0, {
          rough: 0.78, metal: 0.12, envMapIntensity: 0.38,
          tint: isBlue ? 0xd9edf7 : 0xf2d4cc, tintAmt: 0.14
        });
        if (fm) fKeepRef.add(fm);
      });
      const fCrownOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), flatMat(isBlue ? 0x38bdf8 : 0xf97316, 0, 0, isBlue ? 0x0ea5e9 : 0xea580c, 2.2));
      fCrownOrb.position.set(fountainX, 9.6, H / 2);
      torchFlames.push(fCrownOrb);
      envGroup.add(fCrownOrb);

      const coreX = isBlue ? 33 : (W - 33);
      registerWorldProp('nexus', coreX, H / 2, 60, 72, 86, 'nexus');
      loadEnvAsset(gltfLoader, 'botw_nexus.glb', false, (entry) => {
        if (envGroup !== fKeepRef) return;
        const nx = placeEnvModel(entry, coreX, 0.20, H / 2, 11.4, isBlue ? Math.PI / 2 : -Math.PI / 2, {
          rough: 0.80, metal: 0.14, envMapIntensity: 0.40,
          tint: isBlue ? 0xdae8f5 : 0xf0d2c8, tintAmt: 0.16
        });
        if (nx) fKeepRef.add(nx);
      });

      // Dedicated Guardian Dragon Roost Pedestal cleanly separated from Core ring!
      const roostX = isBlue ? 55.2 : (W - 55.2);
      const roostBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.0, 0.34, 12), env.mossStone || env.boulder);
      roostBase.position.set(roostX, 0.17, H / 2); roostBase.receiveShadow = true;
      const roostRing = new THREE.Mesh(new THREE.RingGeometry(4.3, 4.9, 12), trimMat);
      roostRing.rotation.x = -Math.PI / 2; roostRing.position.set(roostX, 0.36, H / 2);
      envGroup.add(roostBase, roostRing);

      // Cohesive Blender-sculpted BotW Curtain Walls (cleanly clear of lanes!)
      const wallKeepRef = envGroup;
      const keepTint = isBlue ? 0xd9e8f5 : 0xeed4c2;
      [82, 102, 122, 180, 238, 258, 278].forEach((wz) => {
        registerWorldProp('wall', gateX, wz, 28, 46, 52, 'wall');
      });
      loadEnvAsset(gltfLoader, 'botw_base_wall.glb', false, (entry) => {
        if (envGroup !== wallKeepRef) return;
        [82, 102, 122, 180, 238, 258, 278].forEach((wz) => {
          const wm = placeEnvModel(entry, gateX, 0.0, wz, 5.2, isBlue ? 0 : Math.PI, {
            rough: 0.84, metal: 0.04, envMapIntensity: 0.28, tint: keepTint, tintAmt: 0.16, sz: 1.5
          });
          if (wm) wallKeepRef.add(wm);
        });
      });
      // Cohesive Blender-sculpted BotW Gatehouses (dedicated crimson roof GLB for Red Base!)
      [152, 208].forEach((gz) => {
        registerWorldProp('gate', gateX, gz, 38, 54, 94, 'gate');
        loadEnvAsset(gltfLoader, isBlue ? 'botw_base_gate.glb' : 'botw_base_gate_red.glb', false, (entry) => {
          if (envGroup !== wallKeepRef) return;
          const gm = placeEnvModel(entry, gateX, 0.0, gz, 13.8, isBlue ? 0 : Math.PI, {
            rough: 0.82, metal: 0.06, envMapIntensity: 0.30,
            tint: isBlue ? keepTint : 0xc0392b,
            tintAmt: isBlue ? 0.14 : 0.08
          });
          if (gm) wallKeepRef.add(gm);
        });
      });
      // Corner Watchtowers using single cohesive botw_tower.glb (NO colliding duplicate towers!)
      [34, H - 34].forEach((tz) => {
        registerWorldProp('tower', gateX, tz, 40, 56, 104, 'tower');
        loadEnvAsset(gltfLoader, 'botw_tower.glb', false, (entry) => {
          if (envGroup !== wallKeepRef) return;
          const tm = placeEnvModel(entry, gateX, 0.0, tz, 24.0, isBlue ? Math.PI / 2 : -Math.PI / 2, {
            rough: 0.82, metal: 0.08, envMapIntensity: 0.34, tint: keepTint, tintAmt: 0.18
          });
          if (tm) wallKeepRef.add(tm);
        });
      });
      // Grand Horizon Castle Keep Spires behind each base — cohesive stylized BotW towers!
      const keepX = isBlue ? -20 : W + 20;
      [-48, 0, 48].forEach((kz, ki) => {
        const th = ki === 1 ? 48 : 34;
        loadEnvAsset(gltfLoader, 'botw_tower.glb', false, (entry) => {
          if (envGroup !== wallKeepRef) return;
          const m = placeEnvModel(entry, keepX, 0, H / 2 + kz, th, isBlue ? Math.PI / 2 : -Math.PI / 2, {
            rough: 0.84, metal: 0.08, envMapIntensity: 0.36, tint: keepTint, tintAmt: 0.16
          });
          if (m) wallKeepRef.add(m);
        });
      });

      // Lore-Unified Environmental Landmarks (Weathered BotW Limestone Sky-Paragon Obelisks vs Obsidian Mist Pylons!)
      const spireGlow = isBlue ? 0x38bdf8 : 0xc084fc;
      const spireMat = isBlue ? (env.limestone || flatMat(0xdcd3be)) : flatMat(0x3a3246);
      const glowOrbMat = flatMat(spireGlow, 0, 0, spireGlow, 1.85);
      [-58, 58].forEach((oz) => {
        const px = isBlue ? 46 : (W - 46);
        const pz = H / 2 + oz;
        registerWorldProp('obelisk', px, pz, 24, 38, 96, 'obelisk');
        const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.3, 2.0, 6), env.mossStone || spireMat);
        base.position.set(px, 1.0, pz);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.75, 13.0, 6), spireMat);
        shaft.position.set(px, 8.0, pz);
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.55, 6), env.gold);
        collar.position.set(px, 14.3, pz);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), glowOrbMat);
        orb.position.set(px, 16.4, pz);
        envGroup.add(base, shaft, collar, orb);
        torchFlames.push(orb);
      });
      // Cohesive BotW carved limestone shrine lanterns flanking courtyard entry (replaces plain cylinder pedestals!)
      const lanternGemCol = isBlue ? 0x38bdf8 : 0xf97316;
      const colStoneMat = isBlue ? (env.limestone || flatMat(0xdcd3be)) : flatMat(0x463a42);
      [[isBlue ? 24 : W - 24, H / 2 - 22], [isBlue ? 24 : W - 24, H / 2 + 22], [isBlue ? 44 : W - 44, H / 2 - 22], [isBlue ? 44 : W - 44, H / 2 + 22]].forEach(([bx, bz]) => {
        registerWorldProp('lantern', bx, bz, 16, 30, 50, 'lantern');
        loadEnvAsset(gltfLoader, 'botw_shrine_lantern.glb', false, (entry) => {
          if (envGroup !== wallKeepRef) return;
          const lm = placeEnvModel(entry, bx, 0.0, bz, 5.2, isBlue ? 0 : Math.PI, {
            rough: 0.82, metal: 0.08, envMapIntensity: 0.32,
            tint: isBlue ? 0xeef6ff : 0xffcbb5, tintAmt: isBlue ? 0.08 : 0.16
          });
          if (lm) wallKeepRef.add(lm);
        });
      });
      [topZ, botZ].forEach((ly) => {
        const dirX = isBlue ? 1 : -1;
        const ax = isBlue ? 52 : (W - 52);
        const az = H / 2 + (ly - H / 2) * 0.62;
        registerWorldProp('arch', ax, az, 32, 48, 96, 'arch');
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 9.2, 6), colStoneMat);
        pL.position.set(ax, 4.6, az - 8.2);
        const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 9.2, 6), colStoneMat);
        pR.position.set(ax, 4.6, az + 8.2);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 19.2), colStoneMat);
        lintel.position.set(ax, 9.6, az);
        const crest = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0), flatMat(lanternGemCol, 0, 0, lanternGemCol, 2.0));
        crest.position.set(ax, 11.4, az);
        envGroup.add(pL, pR, lintel, crest);
        torchFlames.push(crest);
      });
    });

    // Golden lane directional chevrons starting cleanly outside PLAYER'S assigned Sanctuary Gate!
    const arrowMat = flatMat(0xfbbf24, 0, 0, 0xf59e0b, 1.6);
    const arrowGeo = new THREE.ConeGeometry(2.0, 3.8, 3);
    const guideY = playerRole === 'top' ? topZ : (playerRole === 'bot' ? botZ : (H / 2));
    const guideBlue = playerTeam !== 'red';
    for (let i = 0; i < 5; i++) {
      const ax = guideBlue ? (76 + i * 30) : (W - 76 - i * 30);
      const arr = new THREE.Mesh(arrowGeo, arrowMat);
      arr.rotation.x = Math.PI / 2;
      arr.rotation.z = guideBlue ? -Math.PI / 2 : Math.PI / 2;
      arr.scale.set(1, 1, 0.14);
      arr.position.set(ax, 0.50, guideY); envGroup.add(arr);
    }

    // 6. Overgrown Hyrule Flagstone Lanes, Arched Masonry Bridges, Segmented Mossy Curbs, Tōrō Lanterns & Heraldic Pennants!
    const flameMat = flatMat(0xffa94d, 0, 0, 0xf97316, 2.2);
    const foamRapidMat = new THREE.MeshBasicMaterial({ map: SOFT_CLEAR_TEX, color: 0xe6f8ff, transparent: true, opacity: 0.62, depthWrite: false });
    const blueBannerMat = createBotWToonMat({ color: 0x2c64b8, map: env.bannerTex || null, side: THREE.DoubleSide, rim: true, rimStrength: 0.12 });
    const redBannerMat = createBotWToonMat({ color: 0xc23832, map: env.bannerTex || null, side: THREE.DoubleSide, rim: true, rimStrength: 0.12 });
    const flagGeo = createSwallowtailFlagGeo(3.4, 2.1);
    const fenceMat = flatMat(0x7c5432);
    const stoneCurbMat = env.mossStone || env.boulder;
    [topZ, botZ].forEach((lz) => {
      // Unified BotW GLSL terrain already paints feathered cream-sandstone roads cleanly into meadow grass!
      // Sparse weathered mossy milestone markers only (ZERO harsh dark rectangular curb strips!).
      [-12.2, 12.2].forEach((cz) => {
        for (let sx = 86; sx < W - 86; sx += 46) {
          if (Math.abs(sx - W / 2) < 22) continue;
          if (isOnTrail(sx, lz + cz, 3.6)) continue;
          const mile = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), flatMat(0xc4bba4));
          mile.position.set(sx, 0.24, lz + cz + (cz > 0 ? 0.45 : -0.45));
          mile.scale.set(1.05, 1.15, 0.90); mile.receiveShadow = true; envGroup.add(mile);
        }
      });

      // Sculpted Cycles-Baked Summoner's Rift x Deadlock Stone Masonry Bridge (exact span 36m x 25.2m!)
      const bridgeEnvRef = envGroup;
      const bridgePlaceholder = new THREE.Mesh(
        new THREE.BoxGeometry(34.0, 0.56, 24.4),
        createBotWToonMat({ color: 0x8e8c84, rim: false, specStrength: 0.08 })
      );
      bridgePlaceholder.position.set(W / 2, 0.14, lz);
      bridgePlaceholder.receiveShadow = true;
      envGroup.add(bridgePlaceholder);
      loadEnvAsset(gltfLoader, 'botw_river_bridge.glb', false, (entry) => {
        if (envGroup !== bridgeEnvRef || !entry) return;
        const spanTargetH = (entry.height / Math.max(1.0, entry.size.x)) * 36.2;
        const bridgeModel = placeEnvModel(entry, W / 2, -2.20, lz, spanTargetH, 0, {
          tint: 0x76786b, tintAmt: 0.34, rimColor: 0x9ad8ff, rimStrength: 0.14, specStrength: 0.12, inkEdge: false
        });
        if (bridgeModel) {
          bridgeEnvRef.remove(bridgePlaceholder);
          bridgeEnvRef.add(bridgeModel);
        }
      });

      // Soft feathered foaming water rapids streaming beneath both bridge edges!
      [-13.8, 13.8].forEach((fz) => {
        const rapid = new THREE.Mesh(patchGeo, foamRapidMat);
        rapid.rotation.x = -Math.PI / 2; rapid.scale.set(22, 4.6, 1);
        rapid.position.set(W / 2, 0.16, lz + fz);
        envGroup.add(rapid); riverRapids.push(rapid);
      });

      // Sparse Cohesive Carved Stone Shrine Lanterns + Heraldic Pennants (fences removed for clean sightlines!)
      const laneEnvRef = envGroup;
      for (let bx = 92; bx < W - 76; bx += 84) {
        if (Math.abs(bx - W / 2) < 30) continue;
        if (!isOnTrail(bx, lz - 13.2, 2.6)) {
          registerWorldProp('lantern', bx, lz - 13.2, 15, 28, 44, 'lantern');
          loadEnvAsset(gltfLoader, 'botw_shrine_lantern.glb', false, (entry) => {
            if (envGroup !== laneEnvRef || !entry) return;
            const lm = placeEnvModel(entry, bx, 0, lz - 13.2, 4.4, bx * 0.1, {
              rimColor: bx < W / 2 ? 0x7dd3fc : 0xfb923c, rimStrength: 0.18, inkEdge: false
            });
            if (lm) laneEnvRef.add(lm);
          });
        }
        if (isOnTrail(bx, lz + 13.6, 3.2)) continue;
        if (Math.round(bx) % 168 === 92) {
          registerWorldProp('banner', bx, lz + 14.6, 14, 26, 72, 'banner');
          const bPole = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.28, 7.8, 6), postMat); bPole.position.set(bx, 3.9, lz + 14.6);
          const pCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), env.gold); pCap.position.set(bx, 8.0, lz + 14.6);
          const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 1.2, 5), env.gold); cross.rotation.x = Math.PI / 2; cross.position.set(bx, 7.2, lz + 14.6);
          const flag = new THREE.Mesh(flagGeo, bx < W / 2 ? blueBannerMat : redBannerMat);
          flag.position.set(bx + 0.15, 6.2, lz + 14.6);
          envGroup.add(bPole, pCap, cross, flag); wavingBanners.push(flag);
        }
      }
    });

    // 7. Organic Sculpted 3D Hills (terrain mesh rises cleanly to y=5.62m!) — ZERO flat ExtrudeGeometry pill-cakes!
    const oakTrees = [];
    const pineTrees = [];
    const bushSpots = [];
    const cliffEnvRef = envGroup;
    WALLS.forEach((w, wIdx) => {
      const x0 = w.x * SCALE, z0 = w.y * SCALE, ww = w.w * SCALE, wh = w.h * SCALE;
      const cx = x0 + ww / 2, cz = z0 + wh / 2;
      const isRad = cx < W / 2;

      // Every single one of the 14 sculpted hilltops hosts a Guardian Monster sanctuary ring & corner torches seated cleanly at y=5.65m!
      const hilltopBoss = (jungleBosses || []).find((jb) => jb.groundZ > 10 && jb.homeX * SCALE >= x0 - 4 && jb.homeX * SCALE <= x0 + ww + 4 && jb.homeY * SCALE >= z0 - 4 && jb.homeY * SCALE <= z0 + wh + 4);
      const bx = hilltopBoss ? hilltopBoss.homeX * SCALE : cx;
      const bz = hilltopBoss ? hilltopBoss.homeY * SCALE : cz;

      // Seamless stratified BotW limestone cliffs are baked directly into the GLSL hill shader!
      // Accent flanks slightly down-slope with sparse clean mossy BotW boulders (never occluding hilltop arenas!).
      for (let ri = 0; ri < 4; ri++) {
        const ang = (ri / 4) * Math.PI * 2 + wIdx * 0.85 + 0.3;
        const rx = cx + Math.cos(ang) * (ww * 0.62 + 3.0);
        const rz = cz + Math.sin(ang) * (wh * 0.62 + 3.0);
        if (Math.hypot(rx - bx, rz - bz) < 9.5) continue;
        const hy = Math.max(0, sampleHillHeight(rx, rz, WALLS, SCALE) - 0.55);
        registerWorldProp('boulder', rx, rz, 18, 34, Math.round(hy * 10 + 26), 'boulder');
      }
      loadEnvAsset(gltfLoader, 'botw_boulder.glb', false, (entry) => {
        if (!entry || envGroup !== cliffEnvRef) return;
        for (let ri = 0; ri < 4; ri++) {
          const ang = (ri / 4) * Math.PI * 2 + wIdx * 0.85 + 0.3;
          const rx = cx + Math.cos(ang) * (ww * 0.62 + 3.0);
          const rz = cz + Math.sin(ang) * (wh * 0.62 + 3.0);
          if (Math.hypot(rx - bx, rz - bz) < 9.5) continue;
          const hy = Math.max(0, sampleHillHeight(rx, rz, WALLS, SCALE) - 0.55);
          const m = placeEnvModel(entry, rx, hy, rz, 2.5 + hash01(rx + rz + ri) * 1.1, ang + ri * 1.1, {
            sx: 1.18, sz: 1.05, rimStrength: 0.14, inkEdge: false,
            tint: isRad ? 0x9aa08c : 0x9c7b62, tintAmt: 0.24
          });
          if (m) cliffEnvRef.add(m);
        }
      });

      for (let b = 0; b < 4; b++) {
        const ba = (b / 4) * Math.PI * 2 + 0.6 + wIdx * 0.3;
        const bxB = cx + Math.cos(ba) * (ww * 0.62 + 2.4), bzB = cz + Math.sin(ba) * (wh * 0.62 + 2.4);
        bushSpots.push({ x: bxB, z: bzB, s: 0.85 + hash01(b * 7 + cx) * 0.55, isRad });
      }
      const hyTop = sampleHillHeight(bx, bz, WALLS, SCALE);
      const arenaY = Math.max(5.64, hyTop + 0.08);
      const arenaRing = new THREE.Mesh(new THREE.RingGeometry(6.4, 7.3, 24), new THREE.MeshBasicMaterial({ color: isRad ? 0x7dd3fc : 0xfb923c, side: THREE.DoubleSide, transparent: true, opacity: 0.62 }));
      arenaRing.rotation.x = -Math.PI / 2; arenaRing.position.set(bx, arenaY, bz);
      envGroup.add(arenaRing);
      for (let ci = 0; ci < 4; ci++) {
        const ca = (ci / 4) * Math.PI * 2 + Math.PI / 4;
        const tx = bx + Math.cos(ca) * 7.8, tz = bz + Math.sin(ca) * 7.8;
        const ty = Math.max(5.2, sampleHillHeight(tx, tz, WALLS, SCALE));
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 2.6, 6), env.limestone || env.boulder);
        pil.position.set(tx, ty + 1.2, tz);
        const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.50, 0), flatMat(isRad ? 0x38bdf8 : 0xf97316, 0, 0, isRad ? 0x0ea5e9 : 0xea580c, 2.2));
        fl.position.set(tx, ty + 2.85, tz);
        envGroup.add(pil, fl); torchFlames.push(fl);
      }
      // Subtle rim grove accent on non-center corner of wider hills (never blocks hilltop boss arena!)
      if (ww > 28) {
        const rxT = cx + (isRad ? -ww * 0.34 : ww * 0.34), rzT = cz - wh * 0.28;
        const hT = sampleHillHeight(rxT, rzT, WALLS, SCALE);
        if (hT > 4.2) (wIdx % 2 === 0 ? oakTrees : pineTrees).push({ x: rxT, z: rzT, y: hT, s: 0.86 });
      }
    });

    // Scenic Rolling Meadow Hillocks along ALL 4 edges for continuous horizon (ZERO outer side gaps!)
    const hillGeo = new THREE.SphereGeometry(28, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    [
      [85, -32, 1.4, 0.55, 1.0, true], [235, -34, 1.6, 0.62, 1.1, true],
      [410, -34, 1.5, 0.58, 1.1, false], [555, -32, 1.4, 0.52, 1.0, false],
      [95, H + 32, 1.4, 0.55, 1.0, true], [245, H + 34, 1.6, 0.62, 1.1, true],
      [405, H + 34, 1.5, 0.58, 1.1, false], [545, H + 32, 1.4, 0.55, 1.0, false],
      [-48, 80, 1.5, 0.72, 1.8, true], [-52, 280, 1.5, 0.72, 1.8, true],
      [W + 48, 80, 1.5, 0.72, 1.8, false], [W + 52, 280, 1.5, 0.72, 1.8, false]
    ].forEach(([hx, hz, sx, sy, sz, isRad]) => {
      const hm = new THREE.Mesh(hillGeo, isRad ? env.cliffCapGreen : env.cliffCapDire);
      hm.position.set(hx, -2.5, hz); hm.scale.set(sx, sy, sz); hm.receiveShadow = true; envGroup.add(hm);
    });

    // 8. Full 360-Degree Mountain Horizon Backdrop + 4 Floating Sky-Islands + Twin Waterfalls + 3 Sky-Dragons + Clouds!
    const mtnSnowMat = flatMat(0xf1f5f9);
    const mtnGeo = new THREE.DodecahedronGeometry(30, 0);
    const peakGeo = new THREE.ConeGeometry(16, 28, 6);
    for (let mx = -90; mx <= W + 90; mx += 48) {
      if (Math.abs(mx - W / 2) < 22) continue;
      [-46, H + 46].forEach((mz, idx) => {
        const hScale = 0.95 + ((Math.abs(mx * 7 + idx * 13) % 5) * 0.22);
        const baseMtn = new THREE.Mesh(mtnGeo, env.cliffBrick);
        baseMtn.position.set(mx, 14 * hScale, mz); baseMtn.scale.set(1.34, 1.12 * hScale, 1.14);
        const snowCap = new THREE.Mesh(peakGeo, mtnSnowMat);
        snowCap.position.set(mx, 36 * hScale, mz); snowCap.scale.set(1.15, hScale, 1.05);
        envGroup.add(baseMtn, snowCap);
      });
    }
    // Left & Right mountain walls framing behind Citadel Keeps!
    for (let mz = 24; mz <= H - 24; mz += 52) {
      [-68, W + 68].forEach((mx, idx) => {
        const hScale = 0.95 + ((Math.abs(mz * 5 + idx * 11) % 4) * 0.20);
        const bm = new THREE.Mesh(mtnGeo, env.cliffBrick);
        bm.position.set(mx, 15 * hScale, mz); bm.scale.set(1.28, 1.2 * hScale, 1.38);
        const sc = new THREE.Mesh(peakGeo, mtnSnowMat);
        sc.position.set(mx, 38 * hScale, mz); sc.scale.set(1.1, hScale, 1.1);
        envGroup.add(bm, sc);
      });
    }

    // Ambient outer-rim skyDragons & drifting cloudShadows removed in v=81 for maximum FPS!
    // 22 Visible Multi-Puff Stylized 3D Clouds (warm sunlit tops + cool sky-blue bellies)
    const cloudTopMat = flatMat(0xfefcf5, 0.92, 0.0, 0xfff8e7, 0.16, true);
    const cloudBotMat = flatMat(0xc7dff2, 0.95, 0.0, 0x7cb5db, 0.08, true);
    for (let cl = 0; cl < 22; cl++) {
      const cg = new THREE.Group();
      const baseP = new THREE.Mesh(new THREE.DodecahedronGeometry(9.5, 0), cloudTopMat); baseP.scale.set(1.5, 0.65, 1.0);
      const p2 = new THREE.Mesh(new THREE.DodecahedronGeometry(7.2, 0), cloudTopMat); p2.position.set(9.5, -0.8, 1.6);
      const p3 = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 0), cloudTopMat); p3.position.set(-8.8, -1.2, -1.2);
      const p4 = new THREE.Mesh(new THREE.DodecahedronGeometry(6.2, 0), cloudBotMat); p4.position.set(1.5, -3.6, 0.5); p4.scale.set(2.2, 0.45, 1.15);
      cg.add(baseP, p2, p3, p4);
      const edgeBand = cl < 14 ? (cl % 2 === 0 ? -42 - (cl % 3) * 18 : H + 42 + (cl % 3) * 18) : (cl % 2 === 0 ? 18 : H - 18);
      cg.position.set(hash01(cl * 17) * W, 46 + (cl % 4) * 11, edgeBand);
      cg.userData.spd = 3.2 + (cl % 4) * 1.1;
      envGroup.add(cg); driftingClouds.push(cg);
    }

    // Feathered waterfall mist & sculpted natural limestone cliff crags flanking north/south riverfalls (zero white donut or box walls!)
    const wfMistMat = new THREE.MeshBasicMaterial({ map: SOFT_CLEAR_TEX, color: 0xe6f8ff, transparent: true, opacity: 0.72, depthWrite: false });
    const wfFoamCoreMat = new THREE.MeshBasicMaterial({ map: SOFT_CLEAR_TEX, color: 0xffffff, transparent: true, opacity: 0.80, depthWrite: false });
    [-16, H + 16].forEach((wfZ, wfIdx) => {
      const fallSheet = new THREE.Mesh(new THREE.PlaneGeometry(22, 46), env.water);
      fallSheet.position.set(W / 2, 22, wfZ); if (wfIdx === 1) fallSheet.rotation.y = Math.PI;
      const splashOuter = new THREE.Mesh(patchGeo, wfMistMat);
      splashOuter.rotation.x = -Math.PI / 2; splashOuter.scale.set(34, 18, 1);
      splashOuter.position.set(W / 2, 0.20, wfIdx === 0 ? 1.5 : H - 1.5);
      const splashInner = new THREE.Mesh(patchGeo, wfFoamCoreMat);
      splashInner.rotation.x = -Math.PI / 2; splashInner.scale.set(20, 10, 1);
      splashInner.position.set(W / 2, 0.24, wfIdx === 0 ? -4 : H + 4);
      [-15.5, 15.5].forEach((cliffOff) => {
        const isL = cliffOff < 0;
        const cragX = W / 2 + cliffOff;
        // 3 stacked naturally proportioned limestone boulder tiers (ZERO vertically stretched texture stripes!)
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(8.8, 1), env.limestone || env.boulder);
        c1.scale.set(1.15, 0.95, 1.10); c1.position.set(cragX, 6.5, wfZ); c1.rotation.y = wfIdx + cliffOff;
        const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(7.8, 1), env.mossStone || env.boulder);
        c2.scale.set(1.08, 1.05, 1.05); c2.position.set(cragX + (isL ? -2.2 : 2.2), 16.5, wfZ - 1.2); c2.rotation.y = -wfIdx;
        const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(7.4, 1), env.limestone || env.boulder);
        c3.scale.set(1.12, 0.92, 1.08); c3.position.set(cragX + (isL ? -3.4 : 3.4), 26.8, wfZ + 0.6);
        const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(7.8, 1), isL ? env.cliffCapGreen : env.cliffCapDire);
        cap.scale.set(1.22, 0.42, 1.15); cap.position.set(cragX + (isL ? -3.4 : 3.4), 32.8, wfZ + 0.4);
        envGroup.add(c1, c2, c3, cap);
      });
      envGroup.add(fallSheet, splashOuter, splashInner);
    });

    // Dense 4-sided rim forest framing outside lane & base borders (zero blank edges!)
    for (let tx = -36; tx <= W + 36; tx += 22) {
      [5, 16, H - 5, H - 16].forEach((tz, rIdx) => {
        if (Math.abs(tx - W / 2) < 22) return;
        const sp = { x: tx + ((rIdx * 11 + Math.round(tx)) % 9) - 4, z: tz, y: 0, s: rIdx % 2 === 0 ? 1.32 : 1.04 };
        if ((Math.round(tx) + rIdx) % 2 === 0) oakTrees.push(sp);
        else pineTrees.push(sp);
      });
    }
    for (let tz = 18; tz < H - 18; tz += 24) {
      [-14, -30, W + 14, W + 30].forEach((tx, sIdx) => {
        if (Math.abs(tz - H / 2) < 62 && Math.abs(tx) < W + 24 && tx > -24) return;
        pineTrees.push({ x: tx, z: tz + (sIdx % 2) * 6, y: 0, s: 1.25 });
      });
    }

    // Strict trail/lane/river/citadel clearing check — ZERO trees, rocks, or bushes on any trail!
    const campClearingsPre = (jungleBosses || []).filter((jb) => !jb.isMinionAdd && !jb.isGuardianDragon).map((jb) => [jb.homeX * SCALE, jb.homeY * SCALE, jb.isBoss ? 27 : 18]);

    // Removed random floating mid-map torus arch loops for clean BotW sightlines!
    const isClearForProp = (px, pz, pad = 4) => {
      if (Math.abs(pz - topZ) < 13.5 + pad || Math.abs(pz - botZ) < 13.5 + pad) return false;
      if (Math.abs(px - W / 2) < 19.5 + pad) return false;
      if ((px < 70 || px > W - 70) && pz > 38 && pz < H - 38) return false;
      if (WALLS.some((w) => px > w.x * SCALE - pad && px < (w.x + w.w) * SCALE + pad && pz > w.y * SCALE - pad && pz < (w.y + w.h) * SCALE + pad)) return false;
      if (isOnTrail(px, pz, pad + 1.2)) return false;
      if (campClearingsPre.some(([cx, cz, cr]) => Math.hypot(px - cx, pz - cz) < cr + pad * 0.5)) return false;
      return true;
    };
    const isInBrush = (px, pz, pad = 2.0) => (BRUSHES || []).some((b) => px > b.x * SCALE - pad && px < (b.x + b.w) * SCALE + pad && pz > b.y * SCALE - pad && pz < (b.y + b.h) * SCALE + pad);
    // Restructured Map-Wide Canopy Parkour Network (215-285u ideal hop spacing, min 160u separation — ZERO awkward clumps!)
    const placedCanopyPts = [];
    const tryAddParkourTree = (px, pz, kind, s = 1.06, minSep = 15.5, tactical = true) => {
      if (!isClearForProp(px, pz, 2.0)) return false;
      if (placedCanopyPts.some(([ex, ez]) => Math.hypot(ex - px, ez - pz) < minSep)) return false;
      placedCanopyPts.push([px, pz]);
      const sp = { x: px, z: pz, y: 0, s, tactical };
      if (kind === 'oak') oakTrees.push(sp); else pineTrees.push(sp);
      return true;
    };
    const parkourRoutes = [
      // Blue Top Lane flank chain (Base -> Outer -> River Bridge, 240-290u hops)
      [[84, 78, 'oak'], [108, 76, 'pine'], [134, 74, 'oak'], [162, 74, 'pine'], [190, 74, 'oak'], [218, 76, 'pine'], [246, 78, 'oak'], [274, 82, 'pine']],
      // Blue Mid-North Jungle chain (curving cleanly around Azure Warden at (164,126)!)
      [[84, 134, 'oak'], [110, 126, 'pine'], [138, 120, 'oak'], [164, 104, 'pine'], [164, 148, 'oak'], [192, 126, 'pine'], [216, 110, 'oak'], [244, 102, 'pine'], [272, 112, 'oak'], [286, 136, 'pine']],
      // Blue Central Crossing & Hilltop connectors (continuous bridge <= 320u!)
      [[102, 166, 'pine'], [130, 168, 'oak'], [160, 174, 'pine'], [188, 168, 'oak'], [214, 162, 'pine'], [244, 156, 'oak'], [272, 152, 'pine'], [274, 184, 'oak'], [274, 212, 'pine']],
      // Blue Mid-South Jungle chain (curving cleanly around Cinderheart at (176,232)!)
      [[84, 224, 'pine'], [112, 226, 'oak'], [140, 232, 'pine'], [168, 210, 'oak'], [172, 254, 'pine'], [200, 236, 'oak'], [226, 244, 'pine'], [254, 250, 'oak'], [282, 242, 'pine']],
      // Blue Bot Lane flank chain (Base -> Outer -> River Bridge)
      [[88, 280, 'oak'], [116, 282, 'pine'], [146, 280, 'oak'], [176, 280, 'pine'], [206, 282, 'oak'], [236, 282, 'pine'], [266, 278, 'oak']],
      // Red Top Lane flank chain (symmetrical distance cadence, asymmetrical pathing!)
      [[556, 78, 'pine'], [530, 76, 'oak'], [502, 74, 'pine'], [474, 74, 'oak'], [446, 76, 'pine'], [418, 76, 'oak'], [390, 78, 'pine'], [364, 84, 'oak']],
      // Red Mid-North Highland chain (curving cleanly around Red Azure Warden at (468,132)!)
      [[554, 132, 'pine'], [524, 128, 'oak'], [494, 122, 'pine'], [468, 108, 'oak'], [468, 154, 'pine'], [438, 120, 'oak'], [410, 110, 'pine'], [382, 104, 'oak'], [362, 124, 'pine']],
      // Red Central Ridge & River Bank connectors (continuous bridge <= 320u!)
      [[538, 166, 'oak'], [508, 174, 'pine'], [478, 176, 'oak'], [450, 172, 'pine'], [422, 168, 'oak'], [394, 162, 'pine'], [366, 154, 'oak'], [366, 186, 'pine'], [366, 214, 'oak']],
      // Red Mid-South Highland chain (curving cleanly around Red Cinderheart at (468,236)!)
      [[556, 226, 'oak'], [526, 228, 'pine'], [496, 232, 'oak'], [468, 214, 'pine'], [468, 258, 'oak'], [434, 238, 'pine'], [406, 244, 'oak'], [376, 238, 'pine'], [358, 256, 'oak']],
      // Red Bot Lane flank chain
      [[552, 280, 'pine'], [522, 282, 'oak'], [492, 280, 'pine'], [462, 282, 'oak'], [432, 280, 'pine'], [402, 282, 'oak'], [372, 278, 'pine']]
    ];
    parkourRoutes.forEach((route) => {
      route.forEach(([px, pz, kind], ri) => {
        tryAddParkourTree(px, pz, kind, 1.02 + (ri % 2) * 0.08, 15.0, true);
      });
    });
    // Sparse atmospheric framing trees ONLY in far scenic outer pockets (min 185u apart — never clumps or blocks parkour lines!)
    [
      [176, 22, 'oak'], [262, 22, 'pine'], [486, 20, 'oak'], [394, 22, 'pine'],
      [184, H - 22, 'oak'], [268, H - 22, 'pine'], [472, H - 20, 'pine'], [396, H - 22, 'oak'],
      [96, 102, 'pine'], [546, 102, 'oak'], [98, 256, 'oak'], [546, 254, 'pine']
    ].forEach(([fx, fz, kind], i) => {
      tryAddParkourTree(fx, fz, kind, 0.96 + (i % 3) * 0.12, 18.0, false);
    });

    // 4 Purposeful Non-Mirrored Regional BotW Landmarks (strictly camp/wall/trail-clear!)
    const findClearSpot = (tx, tz, pad = 4.8) => {
      const tries = [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8], [14, 10], [-14, 10], [14, -10], [-14, -10], [20, 0], [-20, 0]];
      for (const [dx, dz] of tries) {
        if (isClearForProp(tx + dx, tz + dz, pad) && !isInBrush(tx + dx, tz + dz, 3.0)) return [tx + dx, tz + dz];
      }
      return null;
    };
    // 2. SW Sunken Fairy Spring Pool + Lotus + Standing Ruin Stones
    const swSpot = findClearSpot(106, 232);
    if (swSpot) {
      const [sx, sz] = swSpot;
      registerWorldProp('ruin', sx, sz, 36, 52, 34, 'ruin');
      const sg = new THREE.Group(); sg.position.set(sx, 0, sz);
      const sRim = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.36, 16), env.mossStone || env.boulder); sRim.position.y = 0.18;
      const sPool = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.42, 16), flatMat(0x38d9f5, 0, 0, 0x0ea5e9, 0.55)); sPool.position.y = 0.22;
      for (let st = 0; st < 5; st++) {
        const a = (st / 5) * Math.PI * 2;
        const rk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 3.2 + (st % 2) * 1.4, 6), env.limestone || env.boulder);
        rk.position.set(Math.cos(a) * 5.6, 1.5, Math.sin(a) * 5.6); rk.rotation.y = -a; rk.castShadow = true; sg.add(rk);
      }
      const lPad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 8), flatMat(0x34b84a)); lPad.position.set(-1.5, 0.46, 0.8);
      const lot = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), flatMat(0xf472b6, 0, 0, 0xf472b6, 0.8)); lot.position.set(-1.5, 0.72, 0.8);
      sg.add(sRim, sPool, lPad, lot); envGroup.add(sg); torchFlames.push(lot);
    }
    // 3. NE Akkala Watch-Ruins + Cairns + Ember Braziers + Basalt Columns (matches Figma Z05!)
    const neSpot = findClearSpot(532, 118);
    if (neSpot) {
      const [nx, nz] = neSpot;
      registerWorldProp('ruin', nx, nz, 38, 54, 62, 'ruin');
      const ng = new THREE.Group(); ng.position.set(nx, 0, nz);
      const rw = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.0, 6.2, 8, 1, false, 0, Math.PI * 1.25), env.limestone || env.boulder);
      rw.position.y = 3.1; rw.castShadow = true;
      const braz = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 2.2, 6), env.mossStone || env.boulder); braz.position.set(-2.6, 1.1, 2.2);
      const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), flatMat(0xff8a2b, 0, 0, 0xf97316, 2.4)); fl.position.set(-2.6, 2.6, 2.2);
      const cairn1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), env.boulder); cairn1.position.set(3.2, 0.65, 2.4);
      const cairn2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), env.boulder); cairn2.position.set(3.2, 1.55, 2.4);
      const basMatNE = flatMat(0x3a3240, 0.72, 0.28);
      [[4.6, -2.0, 4.2], [5.8, -1.0, 2.6], [-4.8, -1.8, 3.8], [-3.8, -3.1, 2.4]].forEach(([bx, bz, bh]) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.94, bh, 6), basMatNE);
        col.position.set(bx, bh * 0.5, bz); col.castShadow = true; ng.add(col);
      });
      ng.add(rw, braz, fl, cairn1, cairn2, makeShadowBlob(4.2, 0.08)); envGroup.add(ng); torchFlames.push(fl);
    }
    // 4. SE Eldin Basalt Quarry Hexagonal Columns & Glowing Amber Obelisk (matches Figma Z05!)
    const seSpot = findClearSpot(528, 224);
    if (seSpot) {
      const [ex, ez] = seSpot;
      registerWorldProp('ruin', ex, ez, 34, 50, 54, 'ruin');
      const eg = new THREE.Group(); eg.position.set(ex, 0, ez);
      const basMat = flatMat(0x3a3240, 0.72, 0.25);
      [[0, 0, 5.4], [1.8, 0.9, 3.8], [-1.9, 0.7, 3.2], [0.8, -1.7, 2.8], [-1.2, -1.5, 4.1], [3.1, -0.4, 2.4], [-3.2, -0.6, 2.2]].forEach(([bx, bz, bh]) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.08, bh, 6), basMat);
        col.position.set(bx, bh * 0.5, bz); col.castShadow = true; eg.add(col);
      });
      const oGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.78, 0), flatMat(0xf97316, 0, 0, 0xea580c, 2.5)); oGem.position.set(0, 6.2, 0);
      eg.add(oGem, makeShadowBlob(4.4, 0.08)); envGroup.add(eg); torchFlames.push(oGem);
    }

    // 5. Cohesive Blender-Sculpted BotW Hero Props (Guardian Shrine Statues, Lanterns, Boulders, Fallen Logs, Ferns & Supply Crates!)
    const botwPropSpecs = [
      { key: 'botw_guardian_statue.glb', targetH: 9.6, inkEdge: true, spots: [
        [62, 162, 0], [62, 198, Math.PI], [578, 162, Math.PI], [578, 198, 0]
      ]},
      { key: 'botw_shrine_lantern.glb', targetH: 3.4, inkEdge: true, spots: [
        [72, 152, 0], [72, 208, 0], [568, 152, 0], [568, 208, 0], [292, 174, 0], [348, 186, 0]
      ]},
      { key: 'botw_boulder.glb', targetH: 4.0, inkEdge: false, spots: [
        [152, 134, 0.4], [198, 218, 1.8], [248, 156, 2.4], [412, 146, 0.9], [468, 224, 2.1], [492, 140, 1.3]
      ]},
      { key: 'botw_fallen_log.glb', targetH: 2.4, inkEdge: true, spots: [
        [168, 222, 0.8], [268, 212, 2.2], [442, 136, 1.1], [504, 232, 0.3]
      ]},
      { key: 'botw_fern_cluster.glb', targetH: 2.2, inkEdge: false, spots: [
        [136, 148, 0], [186, 162, 1.1], [234, 228, 2.0], [278, 128, 0.6], [392, 234, 1.7], [434, 168, 0.9]
      ]}
    ];
    const targetEnvRef = envGroup;
    const nearShrinePad = (x, z) => (teleportShrines || []).some((sh) => Math.hypot(x - sh.x * SCALE, z - sh.y * SCALE) < 16.5);
    const propMetaMap = {
      'botw_guardian_statue.glb': [26, 44, 84, 'statue'],
      'botw_shrine_lantern.glb': [15, 30, 34, 'lantern'],
      'botw_boulder.glb': [22, 38, 38, 'boulder'],
      'botw_fallen_log.glb': [24, 40, 24, 'log']
    };
    botwPropSpecs.forEach((spec) => {
      const pMeta = propMetaMap[spec.key];
      if (pMeta) {
        spec.spots.forEach(([px, pz]) => {
          if (isOnTrail(px, pz, 1.5) || nearShrinePad(px, pz)) return;
          registerWorldProp(pMeta[3], px, pz, pMeta[0], pMeta[1], pMeta[2], pMeta[3]);
        });
      }
      loadEnvAsset(gltfLoader, spec.key, false, (entry) => {
        if (envGroup !== targetEnvRef || !entry) return;
        spec.spots.forEach(([px, pz, ry], i) => {
          if (isOnTrail(px, pz, 1.5) || nearShrinePad(px, pz)) return;
          const isRad = px < W / 2;
          const isStatue = spec.key === 'botw_guardian_statue.glb';
          const m = placeEnvModel(entry, px, 0, pz, spec.targetH * (0.92 + (i % 3) * 0.06), ry, {
            tint: isStatue ? (isRad ? 0xdbeafe : 0xfed7aa) : undefined,
            tintAmt: isStatue ? (isRad ? 0.12 : 0.14) : 0.0,
            rimColor: isStatue ? (isRad ? 0x7dd3fc : 0xfb923c) : 0xcce8ff,
            rimStrength: isStatue ? 0.26 : 0.16,
            inkEdge: spec.inkEdge,
            castShadow: spec.key !== 'botw_fern_cluster.glb',
            receiveShadow: true
          });
          if (m) targetEnvRef.add(m);
        });
      });
    });

    // GPU-Instanced Painterly BotW Foliage Trees: Ancient Oaks + Silver Birch / Akkala Golden Maples + Feathery Pines!
    const dummy = new THREE.Object3D();
    const colTmp = new THREE.Color();
    const treeShadMat = SHADOW_MAT;
    const oakDepthMat = env.leafClusterOakTex ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: env.leafClusterOakTex, alphaTest: 0.38 }) : null;
    const pineDepthMat = env.leafClusterPineTex ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: env.leafClusterPineTex, alphaTest: 0.36 }) : null;

    // Split ~30% of oak spots into slender pale-bark Silver Birch (Blue) / Scarlet Maple (Red) trees for richer silhouettes!
    const oakOnly = [];
    const birchTrees = [];
    oakTrees.forEach((tp, i) => {
      if (i % 3 === 1 && !tp.tactical) birchTrees.push(tp);
      else oakOnly.push(tp);
    });
    // Export ALL Playable Oak & Pine Trees into window.WORLD_TREES FIRST so InstancedMesh handles bind 1:1 for destructible physics!
    window.WORLD_TREES = [];
    for (const s of fallenStumps.values()) scene.remove(s);
    fallenStumps.clear();
    let treeSeq = 1;
    const registerTree = (tp, isPine) => {
      if (tp.x < 68 || tp.x > W - 68 || tp.z < 18 || tp.z > H - 18) return;
      if (isOnTrail(tp.x, tp.z, 1.8) || nearShrinePad(tp.x, tp.z)) return;
      const s = tp.s || 1.0;
      const obj = {
        id: treeSeq++,
        x: tp.x / SCALE,
        y: tp.z / SCALE,
        r: Math.round(14 * s),
        canopyR: Math.round(34 * s),
        zTop: Math.round((tp.y || 0) * 10 + (isPine ? 74 : 68) * s),
        kind: isPine ? 'pine' : 'oak',
        hp: 120,
        maxHp: 120,
        state: 'standing',
        fallProgress: 0,
        fallDirX: 1,
        fallDirY: 0,
        fallenLen: Math.round(70 * s),
        shakeTimer: 0,
        _instRef: null
      };
      tp._treeObj = obj;
      window.WORLD_TREES.push(obj);
    };
    oakOnly.forEach((tp) => registerTree(tp, false));
    birchTrees.forEach((tp) => registerTree(tp, false));
    pineTrees.forEach((tp) => registerTree(tp, true));

    // Cohesive Blender-sculpted Breath-of-the-Wild Instanced Broadleaf & Pine Forests (destructible in-place!)
    const treeEnvRef = envGroup;
    const mountBotWForest = (key, spots, targetH, tintFn) => {
      if (!spots.length) return;
      loadEnvAsset(gltfLoader, key, false, (entry) => {
        if (envGroup !== treeEnvRef || !entry) return;
        const spotData = spots.filter((tp) => !nearShrinePad(tp.x, tp.z)).map((tp, i) => ({
          x: tp.x, y: (tp.y || 0) - 0.12, z: tp.z, s: tp.s || 1.0, ry: hash01(i * 11.7 + tp.x) * Math.PI * 2, _treeObj: tp._treeObj
        }));
        if (!spotData.length) return;
        const grp = buildInstancedAssetGroup(entry, spotData, {
          targetH,
          rough: 0.80,
          metal: 0.02,
          envMapIntensity: 0.28,
          windSway: true,
          botwFoliage: true,
          uTime: botwTimeUniform,
          tintFn
        });
        if (grp) {
          const sh = new THREE.InstancedMesh(SHADOW_GEO, treeShadMat, spotData.length);
          spotData.forEach((sp, idx) => {
            const s = sp.s || 1.0;
            dummy.position.set(sp.x, (sp.y || 0) + 0.14, sp.z);
            dummy.rotation.set(-Math.PI / 2, 0, 0);
            dummy.scale.set(4.5 * s, 4.5 * s, 1);
            dummy.updateMatrix();
            sh.setMatrixAt(idx, dummy.matrix);
            if (sp._treeObj) {
              sp._treeObj._instRef = {
                parts: grp.userData._instMeshes || [],
                shadowMesh: sh,
                idx,
                baseX: sp.x,
                baseY: sp.y,
                baseZ: sp.z,
                baseScale: s,
                baseYaw: sp.ry,
                targetH
              };
            }
          });
          sh.instanceMatrix.needsUpdate = true;
          grp.add(sh);
          treeEnvRef.add(grp);
        }
      });
    };
    mountBotWForest('botw_tree_broadleaf.glb', oakOnly, 11.6, (sp, i, col) => {
      const isRad = sp.x < W / 2;
      const v = 0.90 + hash01(i * 17.3) * 0.20;
      if (isRad) col.setHex(0xffffff).multiplyScalar(v);
      else col.setHex(i % 2 === 0 ? 0xf59e0b : 0xea580c).lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(v);
    });
    mountBotWForest('botw_tree_broadleaf.glb', birchTrees, 12.2, (sp, i, col) => {
      const isRad = sp.x < W / 2;
      const v = 0.92 + hash01(i * 23.7) * 0.18;
      if (isRad) col.setHex(0xcbe866).lerp(new THREE.Color(0xffffff), 0.28).multiplyScalar(v);
      else col.setHex(0xef4444).lerp(new THREE.Color(0xfbbf24), 0.38).multiplyScalar(v);
    });
    mountBotWForest('botw_tree_pine.glb', pineTrees, 13.4, (sp, i, col) => {
      const isRad = sp.x < W / 2;
      const v = 0.90 + hash01(i * 19.1) * 0.20;
      if (isRad) col.setHex(0xffffff).multiplyScalar(v);
      else col.setHex(0xd4a373).lerp(new THREE.Color(0xffffff), 0.32).multiplyScalar(v);
    });

    // Sparse well-spaced standalone jump-boulders along sinuous riverbanks (r = 12 for silky zero-snag movement!)
    for (let rz = 26; rz < H - 26; rz += 32) {
      if (Math.abs(rz - topZ) < 18 || Math.abs(rz - botZ) < 18 || Math.abs(rz - levSanctZ) < 28 || Math.abs(rz - wyrmSanctZ) < 25 || Math.abs(rz - 166) < 12 || Math.abs(rz - 194) < 12) continue;
      const rcx = riverCenterX(rz, W);
      rockRimSpots.push({ x: rcx - 14.5, z: rz, sx: 1.05, sy: 0.68, sz: 1.05 });
      rockRimSpots.push({ x: rcx + 14.5, z: rz + 8, sx: 1.08, sy: 0.72, sz: 1.02 });
    }
    const cleanRocks = rockRimSpots.filter((rs) => !isOnTrail(rs.x, rs.z, 3.6) && !nearShrinePad(rs.x, rs.z));
    // 2027 Real 3D Mossy Rock Outcrops (sparse jump-boulders only — hill skirts NEVER snag players!)
    window.WORLD_ROCKS = [];
    cleanRocks.forEach((rs) => {
      window.WORLD_ROCKS.push({ x: rs.x / SCALE, y: rs.z / SCALE, r: 12, zTop: 24 });
    });
    const rockEnvRef = envGroup;
    loadEnvAsset(gltfLoader, 'botw_boulder.glb', false, (entry) => {
      if (envGroup !== rockEnvRef || !cleanRocks.length) return;
      const rGrp = buildInstancedAssetGroup(entry, cleanRocks.map((rs, i) => ({
        x: rs.x, y: -0.18, z: rs.z, s: 0.96 + (i % 3) * 0.14, sx: rs.sx, sy: rs.sy * 1.15, sz: rs.sz, ry: i * 1.7
      })), {
        targetH: 3.2, rough: 0.88, metal: 0.02, envMapIntensity: 0.28,
        tintFn: (sp, i, col) => {
          const isRad = sp.x < W / 2;
          col.setHex(isRad ? 0xffffff : 0xdfd0be);
        }
      });
      if (rGrp) rockEnvRef.add(rGrp);
    });
    const rockShad = new THREE.InstancedMesh(SHADOW_GEO, SHADOW_MAT, cleanRocks.length);
    cleanRocks.forEach((rs, idx) => {
      dummy.position.set(rs.x + 0.25, 0.08, rs.z + 0.2); dummy.rotation.set(-Math.PI / 2, 0, 0); dummy.scale.set(rs.sx * 2.1, rs.sz * 1.9, 1); dummy.updateMatrix();
      rockShad.setMatrixAt(idx, dummy.matrix);
    });
    rockShad.instanceMatrix.needsUpdate = true;
    envGroup.add(rockShad);

    // 280+ Multi-Cluster Crossed Alpha-Cutout Bushes & Ferns hugging lanes, cliffs, bridges & trees (STRICTLY trail-clear!)
    for (let bx = 28; bx < W - 28; bx += 22) {
      [topZ - 14.5, topZ + 14.8, botZ - 14.8, botZ + 14.5].forEach((bz, bi) => {
        if (Math.abs(bx - W / 2) < 22 || bx < 72 || bx > W - 72) return;
        if (isOnTrail(bx, bz, 2.8)) return;
        if (hash01(bx * 0.31 + bi * 17) > 0.35) bushSpots.push({ x: bx, z: bz, s: 0.75 + hash01(bx + bi) * 0.55, isRad: bx < W / 2 });
      });
    }
    for (let bi = 0; bi < 190; bi++) {
      const bx = 26 + hash01(bi * 9.7 + 2) * (W - 52);
      const bz = 24 + hash01(bi * 15.1 + 8) * (H - 48);
      if (!isClearForProp(bx, bz, 3.0)) continue;
      bushSpots.push({ x: bx, z: bz, s: 0.65 + hash01(bi * 5.2) * 0.6, isRad: bx < W / 2 });
    }
    const cleanBushes = bushSpots.filter((bs) => !isOnTrail(bs.x, bs.z, 2.6));
    // Single cohesive stylized instanced bush & fern pass (village cottages, supply crates, duplicate cards & 145 propSpots removed!)
    const villageRef = envGroup;
    if (cleanBushes.length) {
      loadEnvAsset(gltfLoader, 'nature_pack__Bush_1.glb', false, (entry) => {
        if (envGroup !== villageRef) return;
        const bGrp = buildInstancedAssetGroup(entry, cleanBushes.filter((_, i) => i % 2 === 0).map((b) => ({ x: b.x, y: 0, z: b.z, s: b.s })), {
          targetH: 2.6, botwFoliage: true, windSway: true, doubleSide: true
        });
        if (bGrp) villageRef.add(bGrp);
      });
      loadEnvAsset(gltfLoader, 'botw_fern_cluster.glb', false, (entry) => {
        if (envGroup !== villageRef) return;
        const sGrp = buildInstancedAssetGroup(entry, cleanBushes.filter((_, i) => i % 2 === 1).map((b) => ({ x: b.x, y: 0, z: b.z, s: b.s * 0.96 })), {
          targetH: 2.1, botwFoliage: true, windSway: true, doubleSide: true
        });
        if (sGrp) villageRef.add(sGrp);
      });
    }
    const phBrushSpots = (BRUSHES || []).flatMap((b) => [
      { x: (b.x + b.w * 0.32) * SCALE, y: 0, z: (b.y + b.h * 0.45) * SCALE, s: 1.05 },
      { x: (b.x + b.w * 0.68) * SCALE, y: 0, z: (b.y + b.h * 0.55) * SCALE, s: 0.95 }
    ]);
    if (phBrushSpots.length) {
      loadEnvAsset(gltfLoader, 'botw_fern_cluster.glb', false, (entry) => {
        if (envGroup !== villageRef) return;
        const gGrp = buildInstancedAssetGroup(entry, phBrushSpots, {
          targetH: 1.95, botwFoliage: true, windSway: true, doubleSide: true
        });
        if (gGrp) villageRef.add(gGrp);
      });
    }

    // 9. 4-Quadrant Frustum-Culled Lush Wind Grass + Wildflower Sprigs!
    const grassQuads = [[], [], [], []];
    const addGrass = (gs) => {
      const q = (gs.z < H / 2 ? 0 : 2) + (gs.x < W / 2 ? 0 : 1);
      grassQuads[q].push(gs);
    };
    // Feathered organic stealth tall-grass meadows matching BRUSHES bounds (Radiant emerald vs Akkala golden-russet!)
    BRUSHES.forEach((b) => {
      const bIsRad = (b.x + b.w / 2) * SCALE < W / 2;
      const bFloor = new THREE.Mesh(
        patchGeo,
        new THREE.MeshBasicMaterial({ map: SOFT_CLEAR_TEX, color: bIsRad ? 0x1e5c26 : 0x5c3e26, transparent: true, opacity: 0.58, depthWrite: false })
      );
      bFloor.rotation.x = -Math.PI / 2;
      bFloor.scale.set(b.w * SCALE * 1.25, b.h * SCALE * 1.25, 1);
      bFloor.position.set((b.x + b.w / 2) * SCALE, 0.06, (b.y + b.h / 2) * SCALE);
      envGroup.add(bFloor);
      for (let gx = b.x + 12; gx < b.x + b.w - 8; gx += 18) {
        for (let gy = b.y + 12; gy < b.y + b.h - 8; gy += 18) {
          addGrass({ x: gx * SCALE + (hash01(gx + gy) - 0.5) * 1.4, z: gy * SCALE + (hash01(gx * 3 + gy) - 0.5) * 1.4, s: 2.05 + hash01(gx * 7 + gy) * 0.45, tallBrush: true, isRad: bIsRad });
        }
      }
    });

    const flowerSpots = [];
    const campClearings = campClearingsPre;
    for (let i = 0; i < 4200; i++) {
      const isRad = i < 2550;
      const gx = isRad ? (14 + hash01(i * 3.1) * (W * 0.48 - 22)) : (W * 0.52 + 14 + hash01(i * 3.7) * (W * 0.48 - 26));
      const gz = 14 + hash01(i * 5.3 + 19) * (H - 28);
      if (Math.abs(gz - topZ) < 12.2 || Math.abs(gz - botZ) < 12.2 || Math.abs(gx - W / 2) < 18.8) continue;
      // Keep grass lush outside Citadel corner walls while keeping courtyards clear!
      if ((gx < 68 || gx > W - 68) && gz > 42 && gz < H - 42) continue;
      if (WALLS.some((w) => gx > w.x * SCALE - 2 && gx < (w.x + w.w) * SCALE + 2 && gz > w.y * SCALE - 2 && gz < (w.y + w.h) * SCALE + 2)) continue;
      if (trailSegs3D.some((ts) => distToTrailSegment(gx, gz, ts[0], ts[1], ts[2], ts[3]) < ts[4])) continue;
      if (campClearings.some(([cx, cz, cr]) => Math.hypot(gx - cx, gz - cz) < cr)) continue;
      addGrass({ x: gx, z: gz, s: (0.72 + hash01(i * 11.7) * 0.52) * 1.28, tallBrush: false, isRad });
      if (flowerSpots.length < 1100 && hash01(i * 29.3) > 0.42) flowerSpots.push({ x: gx, z: gz, cIdx: i % 4, isRad });
    }

    const grassGeo = createGrassTuftGeometry();
    const grassMat = getWindGrassMaterial();
    grassQuads.forEach((spots) => {
      if (!spots.length) return;
      const im = new THREE.InstancedMesh(grassGeo, grassMat, spots.length);
      spots.forEach((gs, idx) => {
        dummy.position.set(gs.x, 0.02, gs.z); dummy.rotation.set(0, hash01(idx * 9.3) * Math.PI * 2, 0);
        dummy.scale.set(gs.s * (gs.tallBrush ? 1.42 : 1.15), gs.s * (gs.tallBrush ? 1.08 : 0.96), gs.s * (gs.tallBrush ? 1.42 : 1.15)); dummy.updateMatrix();
        im.setMatrixAt(idx, dummy.matrix);
        const v = 0.90 + hash01(idx * 23.1) * 0.20;
        if (gs.tallBrush && gs.isRad !== false) colTmp.setRGB(0.20 * v, 0.54 * v, 0.16 * v, THREE.SRGBColorSpace);
        else if (gs.tallBrush) colTmp.setRGB(0.66 * v, 0.44 * v, 0.17 * v, THREE.SRGBColorSpace);
        else if (gs.isRad) colTmp.setRGB(0.36 * v, 0.72 * v, 0.22 * v, THREE.SRGBColorSpace);
        else colTmp.setRGB(0.74 * v, 0.56 * v, 0.24 * v, THREE.SRGBColorSpace);
        im.setColorAt(idx, colTmp);
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      envGroup.add(im);
    });

    // 16 Animated Fluttering Meadow Butterflies & Ember Wisps!
    const bfGeo = new THREE.PlaneGeometry(0.75, 0.45);
    for (let bf = 0; bf < 16; bf++) {
      const isRad = bf < 10;
      const bMesh = new THREE.Mesh(bfGeo, new THREE.MeshBasicMaterial({ color: isRad ? (bf % 2 ? 0xfde047 : 0x7dd3fc) : 0xfb923c, side: THREE.DoubleSide }));
      const bx = isRad ? (60 + hash01(bf * 9) * 220) : (360 + hash01(bf * 11) * 220);
      const bz = 60 + hash01(bf * 13) * (H - 120);
      bMesh.position.set(bx, 2.2 + (bf % 3) * 0.8, bz);
      bMesh.userData = { cx: bx, cz: bz, ph: bf * 1.4 };
      envGroup.add(bMesh); butterflies.push(bMesh);
    }

    if (flowerSpots.length) {
      const fColors = [0xfef08a, 0xffffff, 0x93c5fd, 0xfbcfe8];
      const dColors = [0xfdba74, 0xd8b4fe, 0xfda4af, 0xfef08a];
      const fGeo = createCrossedCardGeo(1.15, 1.05, 2);
      const fMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: env.flowerSprigTex || null,
        alphaTest: env.flowerSprigTex ? 0.35 : 0.0,
        side: THREE.DoubleSide
      });
      const fInst = new THREE.InstancedMesh(fGeo, fMat, flowerSpots.length);
      flowerSpots.forEach((fs, idx) => {
        const sc = 0.85 + hash01(idx * 5.7) * 0.45;
        dummy.position.set(fs.x, 0.0, fs.z); dummy.rotation.set(0, idx * 0.7, 0); dummy.scale.setScalar(sc); dummy.updateMatrix();
        fInst.setMatrixAt(idx, dummy.matrix);
        fInst.setColorAt(idx, colTmp.setHex(fs.isRad ? fColors[fs.cIdx] : dColors[fs.cIdx]));
      });
      fInst.instanceMatrix.needsUpdate = true; if (fInst.instanceColor) fInst.instanceColor.needsUpdate = true;
      envGroup.add(fInst);
    }

    // 10. Floating Fireflies & Embers
    const moteCount = 220;
    const motePos = new Float32Array(moteCount * 3);
    const moteCol = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const mx = hash01(i * 2.1) * W;
      motePos[i * 3] = mx; motePos[i * 3 + 1] = 1.4 + hash01(i * 4.7) * 7.6; motePos[i * 3 + 2] = hash01(i * 8.3) * H;
      if (mx < W / 2) { moteCol[i * 3] = 0.65; moteCol[i * 3 + 1] = 1.0; moteCol[i * 3 + 2] = 0.60; }
      else { moteCol[i * 3] = 1.0; moteCol[i * 3 + 1] = 0.52; moteCol[i * 3 + 2] = 0.16; }
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
    fireflyPoints = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: VFX_TEX.softGlow || null, size: 1.55, vertexColors: true, transparent: true, opacity: 0.88, alphaTest: 0.01, blending: THREE.AdditiveBlending, depthWrite: false }));
    envGroup.add(fireflyPoints);

    // v=81 Walk-On Uninterruptible Base Teleport Wayshrines (BotW Sheikah/Sovereign plinths!)
    const tpEnvRef = envGroup;
    (teleportShrines || []).forEach((sh) => {
      const sx = sh.x * SCALE, sz = sh.y * SCALE, sr = (sh.r || 78) * SCALE;
      registerWorldProp('shrine', sx, sz, 28, 44, 68, 'shrine');
      const isB = sh.team === 'blue';
      const padCol = isB ? 0x38bdf8 : 0xf43f5e;
      const padRing = new THREE.Mesh(
        new THREE.RingGeometry(sr * 0.72, sr * 0.96, 36),
        new THREE.MeshBasicMaterial({ color: padCol, side: THREE.DoubleSide, transparent: true, opacity: 0.56, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      padRing.rotation.x = -Math.PI / 2;
      padRing.position.set(sx, 0.26, sz);
      padRing.userData = { shrineId: sh.id, baseOpacity: 0.56, color: padCol };
      envGroup.add(padRing);
      teleportShrineRings.push(padRing);
      loadEnvAsset(gltfLoader, 'botw_teleport_shrine.glb', false, (entry) => {
        if (envGroup !== tpEnvRef || !entry) return;
        const sm = placeEnvModel(entry, sx, 0.0, sz, 9.2, isB ? 0 : Math.PI, {
          rough: 0.78, metal: 0.14, envMapIntensity: 0.38,
          tint: isB ? 0xe0f2fe : 0xffd5cc, tintAmt: isB ? 0.08 : 0.18
        });
        if (sm) tpEnvRef.add(sm);
      });
    });

    envGroup.updateMatrixWorld(true);
    const dynamicSet = new Set([fireflyPoints, ...torchFlames, ...windmillBlades, ...driftingClouds, ...butterflies, ...bobbingBoats, ...wavingBanners, ...riverRapids, ...teleportShrineRings]);
    envGroup.traverse((obj) => {
      if (!dynamicSet.has(obj) && !windmillBlades.includes(obj.parent)) {
        obj.matrixAutoUpdate = false;
      }
    });
    scene.add(envGroup);

    if (!targetRingMesh) {
      targetRingMesh = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.0, 12), new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }));
      targetRingMesh.rotation.x = -Math.PI / 2; targetRingMesh.position.y = 0.38; targetRingMesh.visible = false;
      scene.add(targetRingMesh);
    }
    if (!hoverRingMesh) {
      hoverRingMesh = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.85, 10), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
      hoverRingMesh.rotation.x = -Math.PI / 2; hoverRingMesh.position.y = 0.36; hoverRingMesh.visible = false;
      scene.add(hoverRingMesh);
    }
    if (!rangeRingMesh) {
      rangeRingMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.991, 1.0, 72),
        new THREE.MeshBasicMaterial({ color: 0x56ccf2, side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthWrite: false })
      );
      rangeRingMesh.rotation.x = -Math.PI / 2; rangeRingMesh.position.y = 0.30;
      scene.add(rangeRingMesh);
    }
    if (!abilityIndGroup) {
      abilityIndGroup = new THREE.Group();
      const indRingMat = new THREE.MeshBasicMaterial({ color: 0x56ccf2, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false });
      const indFillMat = new THREE.MeshBasicMaterial({ color: 0x56ccf2, side: THREE.DoubleSide, transparent: true, opacity: 0.12, depthWrite: false });
      const indRangeRing = new THREE.Mesh(new THREE.RingGeometry(0.988, 1.0, 72), indRingMat);
      indRangeRing.rotation.x = -Math.PI / 2;
      const indRangeFill = new THREE.Mesh(new THREE.CircleGeometry(1, 56), indFillMat.clone());
      indRangeFill.material.opacity = 0.06; indRangeFill.rotation.x = -Math.PI / 2;
      const indRangeGrp = new THREE.Group();
      indRangeGrp.add(indRangeRing, indRangeFill);

      // Directional Line / Dash Arrow Telegraph
      const lineGrp = new THREE.Group();
      const lineBody = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), indFillMat.clone());
      lineBody.material.opacity = 0.22; lineBody.rotation.x = -Math.PI / 2;
      const lineL = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1), indRingMat.clone());
      lineL.rotation.x = -Math.PI / 2; lineL.position.x = -0.5;
      const lineR = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1), indRingMat.clone());
      lineR.rotation.x = -Math.PI / 2; lineR.position.x = 0.5;
      const lineArrow = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.2, 3), indRingMat.clone());
      lineArrow.rotation.x = -Math.PI / 2; lineArrow.scale.set(1, 1, 0.16);
      lineGrp.add(lineBody, lineL, lineR, lineArrow);

      // Target Circle AoE Telegraph
      const aoeGrp = new THREE.Group();
      const aoeRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 48), indRingMat.clone());
      aoeRing.rotation.x = -Math.PI / 2;
      const aoeFill = new THREE.Mesh(new THREE.CircleGeometry(1, 48), indFillMat.clone());
      aoeFill.material.opacity = 0.20; aoeFill.rotation.x = -Math.PI / 2;
      const aoeDot = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), indRingMat.clone());
      aoeDot.rotation.x = -Math.PI / 2; aoeDot.position.y = 0.03;
      aoeGrp.add(aoeRing, aoeFill, aoeDot);

      // Dynamic Cone / Sector Fan Telegraph
      const coneMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 24, -0.3, 0.6), indFillMat.clone());
      coneMesh.material.opacity = 0.24; coneMesh.rotation.x = -Math.PI / 2;
      const coneArc = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.0, 28, 1, -0.3, 0.6), indRingMat.clone());
      coneArc.rotation.x = -Math.PI / 2; coneArc.position.y = 0.02;
      const coneGrp = new THREE.Group(); coneGrp.add(coneMesh, coneArc);

      abilityIndGroup.add(indRangeGrp, lineGrp, aoeGrp, coneGrp);
      abilityIndGroup.visible = false;
      abilityIndGroup.userData = {
        indRangeGrp, indRangeRing, indRangeFill,
        lineGrp, lineBody, lineL, lineR, lineArrow,
        aoeGrp, aoeRing, aoeFill, aoeDot,
        coneGrp, coneMesh, coneArc
      };
      scene.add(abilityIndGroup);
    }
    if (!waypointArrowMesh) {
      waypointArrowMesh = new THREE.Group();
      const head = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.4, 3), flatMat(0xffd700, 0, 0, 0xf59e0b, 2.2));
      head.rotation.x = Math.PI / 2; head.scale.set(1, 1, 0.25);
      waypointArrowMesh.add(head);
      scene.add(waypointArrowMesh);
    }
    if (!cursorRingMesh) {
      // Refined calm minimalist cursor reticle (smaller, crisp, zero distracting brackets!)
      cursorRingMesh = new THREE.Group();
      const cOuter = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.00, 28), new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.52, depthWrite: false }));
      cOuter.rotation.x = -Math.PI / 2;
      const cDot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.80, depthWrite: false }));
      cDot.rotation.x = -Math.PI / 2; cDot.position.y = 0.02;
      cursorRingMesh.add(cOuter, cDot);
      cursorRingMesh.userData = { cOuter, cDot };
      scene.add(cursorRingMesh);
    }
    if (!canopyRingMesh) {
      canopyRingMesh = new THREE.Group();
      const cpRing = new THREE.Mesh(new THREE.RingGeometry(2.85, 3.24, 28), new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.68, depthWrite: false }));
      cpRing.rotation.x = -Math.PI / 2;
      const cpHex = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 5.8), new THREE.MeshBasicMaterial({ map: VFX_TEX.hexRing || null, color: 0xfde047, transparent: true, opacity: 0.60, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      cpHex.rotation.x = -Math.PI / 2; cpHex.position.y = 0.05;
      // Hovering emerald/gold upward parkour diamond beacon above target perch!
      const cpBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.92 }));
      cpBeacon.scale.set(0.8, 1.55, 0.8);
      cpBeacon.position.y = 2.6;
      canopyRingMesh.add(cpRing, cpHex, cpBeacon);
      canopyRingMesh.visible = false;
      canopyRingMesh.userData = { cpRing, cpHex, cpBeacon };
      scene.add(canopyRingMesh);
    }
    if (!parkourArcMesh) {
      // Glowing 16-segment parabolic wind-arc trajectory connecting player feet to next parkour perch!
      const arcPts = new Float32Array(17 * 3);
      const arcGeo = new THREE.BufferGeometry();
      arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPts, 3));
      const arcMat = new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.88, depthWrite: false });
      parkourArcMesh = new THREE.Line(arcGeo, arcMat);
      parkourArcMesh.visible = false;
      scene.add(parkourArcMesh);
    }
    if (!lockReticleMesh) {
      lockReticleMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(6.8, 6.8),
        new THREE.MeshBasicMaterial({ map: VFX_TEX.hexRing || null, color: 0xfde047, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      lockReticleMesh.rotation.x = -Math.PI / 2;
      lockReticleMesh.visible = false;
      scene.add(lockReticleMesh);
    }
    if (!leadDotMesh) {
      leadDotMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.85, 16),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
      );
      leadDotMesh.rotation.x = -Math.PI / 2;
      leadDotMesh.visible = false;
      scene.add(leadDotMesh);
    }
  }

  function buildTurretGroup(t) {
    const g = new THREE.Group();
    const isBastion = t.tier === 'inner' || t.tier === 'inhib';
    const isBlue = t.team === 'blue';
    const hScale = isBastion ? 1.12 : 1.0;
    const teamHex = isBlue ? 0x38bdf8 : 0xe84855;
    const env = getPS2EnvMaterials();
    const limestoneMat = env.limestone || flatMat(0x8e8679);
    const mossBaseMat = env.mossStone || flatMat(0x6c7560);
    const bronzeMat = env.gold || flatMat(0xd4a442);
    const runeMat = flatMat(teamHex, 0, 0, teamHex, 2.2);

    // Cohesive Blender-sculpted Living Deadlock x BotW Ancient Golem Lane Guardian!
    const towerKey = 'botw_golem_tower.glb';
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.4, 0.8, 10), flatMat(0x5da838));
    plinth.position.y = 0.4; plinth.receiveShadow = true;
    const fallbackCore = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.9, 8.2 * hScale, 8), flatMat(0xd9cfb8));
    fallbackCore.position.y = 4.6 * hScale; fallbackCore.castShadow = true;
    g.add(plinth, fallbackCore);
    const golemParts = { torso: null, head: null, armL: null, armR: null, baseYaw: isBlue ? Math.PI / 2 : -Math.PI / 2 };
    const mountTower = (entry) => {
      if (!entry) return;
      const m = placeEnvModel(entry, 0, 0.2, 0, 13.6 * hScale, golemParts.baseYaw, {
        rough: 0.80, metal: 0.14, envMapIntensity: 0.40,
        tint: isBlue ? 0xd9e8f5 : 0xf2d9cc, tintAmt: 0.14
      });
      if (m) {
        fallbackCore.visible = false;
        m.traverse((obj) => {
          if (obj.name === 'GolemTorso') golemParts.torso = obj;
          else if (obj.name === 'GolemHead') golemParts.head = obj;
          else if (obj.name === 'GolemArmL') golemParts.armL = obj;
          else if (obj.name === 'GolemArmR') golemParts.armR = obj;
        });
        g.add(m);
      }
    };
    const cachedT = getEnvAsset(towerKey);
    if (cachedT) mountTower(cachedT);
    else loadEnvAsset(gltfLoader, towerKey, false, mountTower);

    // Floating faceted crystal beacon + bronze astrolabe halo + soft glow sprite (zTop=98 parkour perch!)
    const crystalY = 14.4 * hScale;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.42, 0), runeMat);
    orb.scale.set(0.85, 1.55, 0.85); orb.position.y = crystalY;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.11, 6, 24), bronzeMat);
    halo.rotation.x = Math.PI / 2; halo.position.y = crystalY;
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(7.8, 7.8),
      new THREE.MeshBasicMaterial({ map: VFX_TEX.softGlow || null, color: teamHex, transparent: true, opacity: 0.44, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    glow.position.y = crystalY; glow.rotation.x = -Math.PI / 4;
    const teamRing = new THREE.Mesh(
      new THREE.RingGeometry(4.9, 5.4, 24),
      new THREE.MeshBasicMaterial({ color: teamHex, side: THREE.DoubleSide, transparent: true, opacity: 0.56 })
    );
    teamRing.rotation.x = -Math.PI / 2; teamRing.position.y = 0.16;
    g.add(orb, halo, glow, teamRing, makeShadowBlob(5.6, 0.08));

    const plateRings = [];
    if (t.tier === 'outer' || t.tier === 'inner') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.28, 6), bronzeMat);
        plate.position.set(Math.cos(a) * 3.85, 2.35, Math.sin(a) * 3.85);
        plate.rotation.set(Math.PI / 2, 0, -a + Math.PI / 2);
        g.add(plate); plateRings.push(plate);
      }
    }
    g.position.set(t.x * SCALE, 0, t.y * SCALE);
    g.userData = { orb, halo, glow, crystalY, plateRings, golemParts, data: t };
    return g;
  }

  function resetMatch(WORLD, TOP_Y, BOT_Y, BRUSHES, WALLS, champions, crates, turrets, cores, jungleBosses, playerRole = 'top', JUNGLE_TRAILS = [], playerTeam = 'blue', destructibles = [], teleportShrines = []) {
    if (showcaseGroup) { scene.remove(showcaseGroup); showcaseGroup = null; showcaseChampId = null; }
    buildArena(WORLD, TOP_Y, BOT_Y, BRUSHES, WALLS, playerRole, jungleBosses, JUNGLE_TRAILS, playerTeam, teleportShrines);
    clearGroup(champRigs); clearGroup(crateMeshes); clearGroup(turretMeshes); clearGroup(coreMeshes); clearGroup(bossMeshes); clearGroup(destructibleMeshes);
    releaseAllMinions();
    champDefs.clear();
    activeMixers.length = 0;

    (destructibles || []).forEach((d) => {
      const dm = buildDestructibleMesh(d);
      scene.add(dm); destructibleMeshes.set(d.id, dm);
    });

    champions.forEach((c) => {
      const rig = buildChampionRig(c.def, c.team);
      scene.add(rig.root); champRigs.set(c.id, rig); champDefs.set(c.id, { def: c.def, team: c.team });
    });
    // ONLY natural Honeyfruit Flora Shrines (all wooden boxes/crates removed!)
    (crates || []).forEach((cr) => {
      const m = cr.type === 'relic_crate'
        ? buildRelicCrateShrine()
        : (cr.type === 'bridge_rune' ? buildBridgeRuneShrine() : buildHoneyfruitShrine());
      m.position.set(cr.x * SCALE, 0, cr.y * SCALE); scene.add(m); crateMeshes.set(cr.id, m);
    });
    (jungleBosses || []).forEach((jb) => {
      const monKey = (jb.monsterType === 'guardian_dragon' && jb.team === 'red') ? 'guardian_dragon_red' : jb.monsterType;
      const monGlb = glbCache.aiMonsters[monKey] || glbCache.aiMonsters[jb.monsterType];
      const m = monGlb ? buildSculptedMonsterFromGlb(jb, monGlb) : buildPS2JungleMonster(jb, null);
      if (jb.isMiniBoss || jb.buffType) {
        const er = new THREE.Mesh(
          new THREE.RingGeometry(jb.isBoss ? 4.4 : 2.35, jb.isBoss ? 5.2 : 2.85, 24),
          new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        er.rotation.x = -Math.PI / 2; er.position.y = 0.22; er.visible = false;
        m.add(er); m.userData.enrageRing = er;
      }
      // Dynamic Green / Yellow / Red Difficulty Circle beneath every jungle monster & boss!
      if (!jb.isGuardianDragon && !jb.isMinionAdd) {
        const dr1 = jb.isBoss ? 5.4 : 2.75;
        const dr2 = jb.isBoss ? 6.0 : 3.22;
        const dr = new THREE.Mesh(
          new THREE.RingGeometry(dr1, dr2, 32),
          new THREE.MeshBasicMaterial({ color: 0xeab308, side: THREE.DoubleSide, transparent: true, opacity: 0.80, depthWrite: false })
        );
        dr.rotation.x = -Math.PI / 2; dr.position.y = 0.16;
        m.add(dr); m.userData.diffRing = dr;
      }
      m.add(makeShadowBlob(jb.isBoss || jb.isGuardianDragon ? 4.8 : 2.1, 0.08));
      m.position.set(jb.x * SCALE, (jb.groundZ || 0) * SCALE, jb.y * SCALE); scene.add(m); bossMeshes.set(jb.id, m);
    });
    turrets.forEach((t, idx) => { const g = buildTurretGroup(t); scene.add(g); turretMeshes.set(idx, g); });

    const env = getPS2EnvMaterials();
    cores.forEach((co, idx) => {
      const g = new THREE.Group();
      const col = co.team === 'blue' ? 0x38bdf8 : 0xe85348;
      const brass = env.gold || flatMat(0xd4a442);
      const cryst = flatMat(col, 0, 0, col, 1.45);
      // Floating crystal core, gyroscopic bronze rings & aura shield centered cleanly inside botw_nexus.glb!
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), cryst);
      gem.scale.set(0.82, 1.50, 0.82); gem.position.y = 7.4; g.add(gem);
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.11, 6, 28), brass); r1.position.y = 7.4;
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(3.9, 0.09, 6, 28), cryst); r2.position.y = 7.4; r2.rotation.x = Math.PI / 2;
      const shield = new THREE.Mesh(new THREE.SphereGeometry(7.6, 20, 14), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
      shield.position.y = 5.8;
      const cGlow = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: VFX_TEX.softGlow || null, color: col, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      cGlow.rotation.x = -Math.PI / 2; cGlow.position.y = 2.0;
      g.add(r1, r2, shield, cGlow, makeShadowBlob(8.8, 0.08));
      g.position.set(co.x * SCALE, 0, co.y * SCALE);
      g.userData = { gem, r1, r2, shield };
      scene.add(g); coreMeshes.set(idx, g);
    });
    renderer.shadowMap.needsUpdate = true;
  }

  let _hotUpgradeTick = 0;
  function hotUpgradeLoadedModels() {
    if ((_hotUpgradeTick++ % 15) !== 0) return;
    const hasBotWAnims = Boolean(glbCache.botwAnims && glbCache.botwAnims.length);
    for (const [cid, rig] of champRigs.entries()) {
      const entry = champDefs.get(cid);
      const def = entry?.def || entry;
      const team = entry?.team || 'blue';
      if (!def) continue;
      const hasBotW = Boolean(glbCache.botwChamps[def.id]);
      const needsUpgrade = hasBotW && (!rig.isBotW || (hasBotWAnims && !rig.hasAnims));
      if (needsUpgrade) {
        for (let i = activeMixers.length - 1; i >= 0; i--) {
          if (activeMixers[i].ownerRoot === rig.root) activeMixers.splice(i, 1);
        }
        scene.remove(rig.root);
        const upgraded = buildChampionRig(def, team);
        scene.add(upgraded.root);
        champRigs.set(cid, upgraded);
      }
    }
    // Upgrade active jungle bosses, dragons & camps to stylized LoL/Dota x BotW sculpted GLBs as soon as loaded!
    for (const [bid, bm] of bossMeshes.entries()) {
      const mt = bm.userData?.monsterType;
      if (!mt || bm.userData?.isSculptedMonster) continue;
      const teamKey = bid.startsWith('red_') ? 'red' : (bid.startsWith('blue_') ? 'blue' : 'neutral');
      const monKey = (mt === 'guardian_dragon' && teamKey === 'red') ? 'guardian_dragon_red' : mt;
      const monGlb = glbCache.aiMonsters[monKey] || glbCache.aiMonsters[mt];
      if (!monGlb) continue;
      const fakeJb = {
        monsterType: mt,
        isBoss: mt === 'void_leviathan' || mt === 'ancient_wyrm' || mt === 'guardian_dragon',
        isGuardianDragon: mt === 'guardian_dragon',
        team: teamKey,
        isMinionAdd: bid.includes('_add') || bm.userData?.isAdd,
        buffType: mt === 'blue_buff' ? 'blue' : (mt === 'red_buff' ? 'red' : null)
      };
      const upgraded = buildSculptedMonsterFromGlb(fakeJb, monGlb);
      if (upgraded) {
        upgraded.position.copy(bm.position);
        upgraded.rotation.y = bm.rotation.y;
        upgraded.add(makeShadowBlob(fakeJb.isBoss ? 4.4 : 2.1, 0.08));
        scene.remove(bm);
        scene.add(upgraded);
        bossMeshes.set(bid, upgraded);
      }
    }
    // Upgrade any active blocky minions in place when sculpted GLBs finish loading!
    for (const [mid, mm] of minionActive.entries()) {
      if (mm.userData?.isSculptedMinion) continue;
      const mKey = mm.userData?.minionType || 'melee';
      const glbData = glbCache.aiMonsters[`minion_${mKey}`];
      if (!glbData) continue;
      const up = buildSculptedMinionFromGlb(mm.userData.team, mKey === 'super' ? 'melee' : mKey, mKey === 'super', glbData);
      if (up) {
        up.position.copy(mm.position); up.rotation.y = mm.rotation.y; up.visible = mm.visible;
        up.add(makeShadowBlob(mKey === 'cannon' || mKey === 'super' ? 1.65 : 0.92, 0.08));
        scene.remove(mm); scene.add(up); minionActive.set(mid, up);
      }
    }
  }

  function syncPool(pool, items, makeFn, updateFn) {
    while (pool.length < items.length) { const m = makeFn(); scene.add(m); pool.push(m); }
    for (let i = 0; i < pool.length; i++) {
      if (i < items.length) { pool[i].visible = true; updateFn(pool[i], items[i]); }
      else pool[i].visible = false;
    }
  }

  function screenToWorld(clientX, clientY) {
    ndc.x = (clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const ox = raycaster.ray.origin.x;
    const oy = raycaster.ray.origin.y;
    const oz = raycaster.ray.origin.z;
    const dx = raycaster.ray.direction.x;
    const dy = raycaster.ray.direction.y;
    const dz = raycaster.ray.direction.z;
    if (!raycaster.ray.intersectPlane(groundPlane, _hitVec)) return { x: 0, y: 0 };
    if (_cachedWalls.length > 0 && dy < -0.05) {
      const t0 = -oy / dy;
      const tTop = (6.0 - oy) / dy;
      if (tTop < t0) {
        const tStart = Math.max(0, tTop);
        const steps = 14;
        let tPrev = tStart;
        for (let s = 1; s <= steps; s++) {
          const tCur = tStart + ((t0 - tStart) * s) / steps;
          const rx = ox + dx * tCur;
          const ry = oy + dy * tCur;
          const rz = oz + dz * tCur;
          if (ry <= sampleHillHeight(rx, rz, _cachedWalls, SCALE)) {
            let lo = tPrev, hi = tCur;
            for (let b = 0; b < 5; b++) {
              const mid = (lo + hi) * 0.5;
              const mx = ox + dx * mid;
              const my = oy + dy * mid;
              const mz = oz + dz * mid;
              if (my <= sampleHillHeight(mx, mz, _cachedWalls, SCALE)) hi = mid;
              else lo = mid;
            }
            const th = (lo + hi) * 0.5;
            return { x: (ox + dx * th) / SCALE, y: (oz + dz * th) / SCALE };
          }
          tPrev = tCur;
        }
      }
    }
    return { x: _hitVec.x / SCALE, y: _hitVec.z / SCALE };
  }

  function worldToScreen(wx, wy, wz = 0) {
    _projVec.set(wx * SCALE, wz, wy * SCALE);
    _projVec.project(camera);
    return { x: (_projVec.x * 0.5 + 0.5) * window.innerWidth, y: (-_projVec.y * 0.5 + 0.5) * window.innerHeight };
  }

  function renderFrame(state) {
    const {
      player, champions, crates, turrets, cores, jungleBosses, minions,
      projectiles, orbs, zones, time, invertCanvas, screenShake, inBrushFn, distFn
    } = state;

    const dt = prevFrameTime > 0 ? Math.min(0.05, Math.max(0.004, time - prevFrameTime)) : 0.016;
    prevFrameTime = time;
    fpsAccumFrames++; fpsAccumSec += dt;
    if (fpsAccumFrames >= 45 || fpsAccumSec >= 0.75) {
      window.__liveFps = Math.round(fpsAccumFrames / Math.max(0.01, fpsAccumSec));
      fpsAccumFrames = 0; fpsAccumSec = 0;
      if (!perfDowngraded) {
        if (window.__liveFps < 48) {
          lowFpsDuration += 0.75;
          if (lowFpsDuration >= 1.5) {
            perfDowngraded = true;
            if (bloomPass) bloomPass.enabled = false;
            renderer.setPixelRatio(1.0);
            const rw = Math.max(1, window.innerWidth), rh = Math.max(1, window.innerHeight);
            renderer.setSize(rw, rh);
            if (composer) { composer.setPixelRatio(1.0); composer.setSize(rw, rh); }
          }
        } else {
          lowFpsDuration = 0;
        }
      }
    }
    const shCad = (window.__liveFps || 60) < 55 ? 12 : 8;
    if ((shadowTick++ % shCad) === 0) renderer.shadowMap.needsUpdate = true;
    grassWindUniforms.uTime.value = time;
    botwTimeUniform.value = time;
    hotUpgradeLoadedModels();

    const targetBg = invertCanvas > 0 ? 0x160722 : SKY_HEX;
    scene.background.setHex(targetBg);
    scene.fog.color.setHex(invertCanvas > 0 ? 0x160722 : 0x9fdcf7);
    if (invertCanvas > 0) {
      skyUniforms.uZenith.value.setHex(0x0c0416); skyUniforms.uMid.value.setHex(0x1e0a34); skyUniforms.uHorizon.value.setHex(0x2c1144);
    } else {
      skyUniforms.uZenith.value.setHex(0x2c78d4); skyUniforms.uMid.value.setHex(0x60b4f4); skyUniforms.uHorizon.value.setHex(0xd8f0ff);
    }

    const px = player.x * SCALE, pz = player.y * SCALE;
    const py = (player.z || 0) * SCALE * 0.45;
    const sx = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 0.22 : 0;
    const sz = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 0.22 : 0;
    // Clamp camera smoothly inside arena bounds & scale smoothly by Mouse-Wheel cameraZoom!
    const zoom = Math.max(0.55, Math.min(1.45, state.cameraZoom || 1.0));
    const expectedAspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (Math.abs(camera.aspect - expectedAspect) > 0.01) {
      const rw = Math.max(1, window.innerWidth), rh = Math.max(1, window.innerHeight);
      camera.aspect = expectedAspect; camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      if (composer) composer.setSize(rw, rh);
      if (bloomPass) bloomPass.resolution.set(Math.max(1, Math.floor(rw * 0.5)), Math.max(1, Math.floor(rh * 0.5)));
    }
    // League-of-Legends crisp isometric camera framing (fov 37, steeper angle & crisp unit clarity!)
    if (Math.abs(camera.fov - 37) > 0.1) { camera.fov = 37; camera.updateProjectionMatrix(); }
    showcaseRim.visible = false;
    const camAlpha = 1 - Math.exp(-8.5 * dt);
    const txCam = Math.max(20, Math.min(620, px + sx));
    const tzCam = Math.max(18, Math.min(342, pz));
    _camTarget.set(txCam, 52 * zoom + py, Math.max(20, Math.min(390, pz + 37 * zoom + sz)));
    _camLookTarget.set(txCam, 1.8 + py * 0.75, tzCam);
    camera.position.lerp(_camTarget, camAlpha);
    _camLook.lerp(_camLookTarget, camAlpha);
    camera.lookAt(_camLook);
    skyDome.position.copy(camera.position);
    // Texel-snap directional sun shadow frustum -> ZERO shadow crawling/shimmering during camera motion!
    const texelWorld = (176.0 / 1024.0);
    const snapX = Math.round(px / texelWorld) * texelWorld;
    const snapZ = Math.round(pz / texelWorld) * texelWorld;
    sun.position.set(snapX + 55, 88, snapZ + 42);
    sun.target.position.set(snapX, 0, snapZ);
    sun.target.updateMatrixWorld();

    const cullPad = Math.max(1.0, zoom);
    const inView = (x3, z3) => Math.abs(x3 - px) < 104 * cullPad && Math.abs(z3 - pz) < 88 * cullPad;

    // Living outer-rim & OSRS world animations (dragons, windmills, clouds, boats, banners, rapids, braziers!)
    if (fireflyPoints) fireflyPoints.position.y = Math.sin(time * 1.8) * 0.5;
    for (let i = 0; i < bobbingBoats.length; i++) {
      const bt = bobbingBoats[i];
      if (!inView(bt.position.x, bt.position.z)) continue;
      bt.position.y = 0.02 + Math.sin(time * 2.0 + i * 1.7) * 0.04;
      bt.rotation.z = (i % 2 ? 0.22 : -0.22) + Math.sin(time * 1.6 + i) * 0.03;
    }
    for (let i = 0; i < wavingBanners.length; i++) {
      const bn = wavingBanners[i];
      if (!inView(bn.position.x, bn.position.z)) continue;
      bn.rotation.y = Math.sin(time * 4.5 + i * 1.3) * 0.24;
    }
    for (let i = 0; i < riverRapids.length; i++) {
      const rp = riverRapids[i];
      rp.scale.y = 3.8 + Math.sin(time * 6.5 + i * 2.1) * 1.1;
    }
    for (let i = 0; i < torchFlames.length; i++) {
      const f = torchFlames[i];
      if (!inView(f.position.x, f.position.z)) continue;
      f.scale.setScalar(0.88 + Math.sin(time * 11 + i * 2.1) * 0.16);
      f.rotation.y = time * 2.2 + i;
    }
    for (let i = 0; i < windmillBlades.length; i++) windmillBlades[i].rotation.x = time * 0.9 + i;
    for (let i = 0; i < teleportShrineRings.length; i++) {
      const rMesh = teleportShrineRings[i];
      const sid = rMesh.userData.shrineId;
      const activeChan = champions.some((c) => c.respawn <= 0 && c.tpTimer > 0 && c.tpShrineId === sid);
      rMesh.rotation.z = time * (activeChan ? 2.6 : 0.45);
      rMesh.material.opacity = activeChan ? (0.85 + Math.sin(time * 12) * 0.14) : (0.42 + Math.sin(time * 2.4 + i) * 0.12);
      const rs = activeChan ? (1.06 + Math.sin(time * 10) * 0.05) : 1.0;
      rMesh.scale.set(rs, rs, 1);
    }
    for (let i = 0; i < driftingClouds.length; i++) {
      const cg = driftingClouds[i];
      cg.position.x += cg.userData.spd * dt;
      if (cg.position.x > 700) cg.position.x = -60;
    }
    for (let i = 0; i < butterflies.length; i++) {
      const bf = butterflies[i], u = bf.userData;
      bf.position.set(u.cx + Math.sin(time * 0.9 + u.ph) * 6.5, 2.2 + Math.sin(time * 3.8 + u.ph) * 0.75, u.cz + Math.cos(time * 0.7 + u.ph) * 5.2);
      bf.rotation.y = Math.sin(time * 12 + u.ph) * 0.85;
    }

    // Champions with FULL Vertical Parkour Height, Ground-Pinned Shadow, Vault Flip & Land Squash!
    champions.forEach((c) => {
      const rig = champRigs.get(c.id);
      if (!rig) return;
      const wardSeen = (state.wards || []).some((wd) => wd.team === player.team && distFn(wd, c) <= wd.r);
      const hidden = (c.respawn > 0 && !(c.deathAnim > 0)) || (c.team !== player.team && ((c.invis > 0) || (state.hasVisionFn ? !state.hasVisionFn(c.x, c.y, c) : (inBrushFn(c) && !wardSeen && distFn(c, player) > 165))));
      const x3 = c.x * SCALE, z3 = c.y * SCALE;
      rig.root.visible = !hidden && inView(x3, z3);
      if (!rig.root.visible) return;
      // Visual bush or canopy perch stealth shimmer for player/allies!
      const isStealthed = c.team === player.team && (c.invis > 0 || inBrushFn(c) || (window.MobaEngine && window.MobaEngine.isCanopyStealthed && window.MobaEngine.isCanopyStealthed(c)));
      rig.auraRing.material.opacity = isStealthed ? 0.34 : 0.72;
      if (rig.lastStealthed !== isStealthed) {
        rig.lastStealthed = isStealthed;
        rig.actorPivot.traverse((o) => {
          if (o.isMesh && o.material && o !== rig.slashArc) {
            if (!o.userData._stealthCloned) { o.material = o.material.clone(); o.userData._stealthCloned = true; }
            o.material.transparent = isStealthed || o.material.opacity < 1;
            o.material.opacity = isStealthed ? 0.56 : 1.0;
          }
        });
      }

      rig.root.position.set(x3, 0, z3);
      const groundY3 = (c.groundZ || 0) * SCALE;
      const curY3 = (c.z || 0) * SCALE;
      const slopeBias = (groundY3 > 0.08 && groundY3 < 5.54 && Math.abs(curY3 - groundY3) < 0.25) ? 0.16 : 0;
      const hover = c.def.id === 'smoke' ? (0.48 + Math.sin(time * 3.8) * 0.24) : 0;
      const heightOff = Math.max(0, curY3 - groundY3);

      // Shadow & aura stay pinned cleanly to ground/cliff/turret surface underneath hero!
      rig.shadowBlob.position.y = groundY3 + slopeBias + 0.10;
      const shScale = (c.def.style === 'grandpa' ? 1.85 : 2.35) * Math.max(0.45, 1 - heightOff * 0.04);
      rig.shadowBlob.scale.set(shScale, shScale, 1);
      rig.auraRing.position.y = groundY3 + slopeBias + 0.12;
      rig.auraRing.visible = c.overdrive > 0 || c.killStreak >= 2 || c.isPlayer;
      rig.auraRing.rotation.z = time * 1.8;

      const isDragonRider = c.ascendTimer > 0 && c.ascendRole === 'jungle';
      const isColossus = c.ascendTimer > 0 && c.ascendRole === 'top';
      const isStarfall = c.ascendTimer > 0 && c.ascendRole === 'bot';
      const dragonLift = isDragonRider ? (2.2 + Math.sin(time * 4.5) * 0.35) : 0;

      rig.actorPivot.position.y = curY3 + slopeBias + hover + dragonLift;
      const ang = c.visualAngle !== undefined ? c.visualAngle : c.angle;
      rig.actorPivot.rotation.y = Math.atan2(Math.cos(ang), Math.sin(ang));

      // Pass 13 Two-CC 3D Visuals & Endgame Role Ascension Visuals!
      if (rig.trapRing) {
        rig.trapRing.visible = (c.trapped || 0) > 0;
        if (rig.trapRing.visible) {
          rig.trapRing.position.y = groundY3 + slopeBias + 0.18;
          const tp = 0.92 + Math.sin(time * 12) * 0.12;
          rig.trapRing.scale.set(tp, tp, 1);
          rig.trapRing.rotation.z = time * 1.4;
        }
      }
      if (rig.stunStars) {
        rig.stunStars.visible = (c.stun || 0) > 0;
        if (rig.stunStars.visible) {
          rig.stunStars.position.y = curY3 + hover + dragonLift + (isColossus ? 9.6 : 6.8);
          rig.stunStars.rotation.y = time * 6.5;
        }
      }
      if (rig.starfallHalo) {
        rig.starfallHalo.visible = isStarfall;
        if (rig.starfallHalo.visible) {
          rig.starfallHalo.position.y = curY3 + 2.8 + Math.sin(time * 5.0) * 0.35;
          rig.starfallHalo.rotation.z = time * 3.2;
        }
      }
      if (rig.dragonMount) {
        rig.dragonMount.visible = isDragonRider;
        if (isDragonRider && rig.dragonMount.userData) {
          const fl = Math.sin(time * 6.8) * 0.48;
          rig.dragonMount.userData.wL.rotation.z = fl;
          rig.dragonMount.userData.wR.rotation.z = -fl;
        }
      }

      // Dramatic Death Collapse Spin / Unique Per-Character Parkour Leap / Recall Levitation / Titan Scale!
      rig.actorPivot.rotation.z = 0;
      const isRecalling = (c.recallTimer || 0) > 0 && !c.deathAnim;
      const inAirLeap = Boolean(c.leapArc) || heightOff > 0.6;
      if (c.deathAnim > 0) {
        const dp = 1 - (c.deathAnim / 0.65);
        rig.actorPivot.rotation.x = dp * Math.PI * 0.5;
        rig.actorPivot.rotation.y += dp * 1.4;
        rig.actorPivot.position.y = Math.max(0.2, curY3 + Math.sin(dp * Math.PI) * 1.6);
      } else if (isRecalling) {
        // Expressive Recall Channeling Levitation + Gentle Spin!
        rig.actorPivot.position.y = curY3 + hover + 0.9 + Math.sin(time * 5.0) * 0.35;
        rig.actorPivot.rotation.x = -0.10;
        rig.actorPivot.rotation.y += Math.sin(time * 3.8) * 0.45;
      // Smooth athletic jump arc pose (ZERO chaotic 360 tumbling flips or jitter!)
      } else if (inAirLeap) {
        const lp = c.leapArc ? Math.min(1, c.leapArc.t / Math.max(0.05, c.leapArc.dur)) : Math.min(1, Math.max(0, 0.5 - (c.vz || 0) * 0.0009));
        const arcPitch = (1 - lp * 2) * -0.24; // forward lean ascending, upright/brace landing
        const sideLean = c.leapArc ? Math.sin(lp * Math.PI) * 0.06 : 0;
        rig.actorPivot.rotation.x = arcPitch;
        rig.actorPivot.rotation.z = sideLean;
      } else if (c.vaultSpin > 0) {
        rig.actorPivot.rotation.x = Math.sin((1 - c.vaultSpin) * Math.PI) * -0.20;
      } else {
        rig.actorPivot.rotation.x = 0;
      }
      const baseScale = isColossus ? 1.52 : 1.0;
      if (c.landSquash > 0) {
        const sq = c.landSquash * 0.22;
        rig.actorPivot.scale.set(baseScale * (1 + sq * 0.65), baseScale * (1 - sq), baseScale * (1 + sq * 0.65));
      } else {
        rig.actorPivot.scale.setScalar(baseScale);
      }

      const moveSpeed = c.moveSpeedNow !== undefined
        ? c.moveSpeedNow
        : (c.trail.length > 1 ? Math.hypot(c.x - c.trail[1].x, c.y - c.trail[1].y) / Math.max(0.01, dt) : 0);
      const moving = moveSpeed > 18;
      if (!c.deathAnim && !isRecalling && !c.vaultSpin && !inAirLeap) {
        rig.actorPivot.rotation.x = moving ? Math.min(0.16, moveSpeed / 2200) : 0;
      }
      if (rig.isGlb && rig.acts) {
        const A = rig.acts;
        if (rig.wasInAir && heightOff <= 0.45) rig.landAnimTimer = 0.24;
        rig.wasInAir = heightOff > 0.55;
        if (rig.landAnimTimer > 0) rig.landAnimTimer = Math.max(0, rig.landAnimTimer - dt);

        const isRanged = c.def.atkRange > 135;
        const isBruiser = c.def.id === 'abu' || c.def.id === 'icy_bur' || c.def.id === 'uncle_lu' || c.def.id === 'demon';
        let wantKey = 'Idle';
        let ts = 1.0;
        let fade = 0.14;
        if (c.deathAnim > 0 && A.Death) {
          wantKey = 'Death'; fade = 0.08;
        } else if ((c.dashTimer || 0) > 0.04 && A.Dodge_Roll) {
          wantKey = 'Dodge_Roll'; ts = 1.45; fade = 0.06;
        } else if (heightOff > 0.55) {
          wantKey = (c.vz || 0) > 120 && A.Jump_Start ? 'Jump_Start' : (A.Jump_Air ? 'Jump_Air' : 'Idle');
          ts = 1.15; fade = 0.08;
        } else if (rig.landAnimTimer > 0 && A.Jump_Land) {
          wantKey = 'Jump_Land'; ts = 1.5; fade = 0.06;
        } else if (c.animTimer > 0 && (c.animAction === 'cast_ult' || c.animAction === 'cast_burst' || c.animAction === 'cast_dash')) {
          const slot = (c.lastCastSlot || 'q').toUpperCase();
          wantKey = A[`Ability_${slot}`] ? `Ability_${slot}` : (c.animAction === 'cast_ult' ? 'Ability_R' : 'Ability_Q');
          ts = slot === 'R' ? 1.15 : 1.45; fade = 0.06;
        } else if (c.smearTimer > 0.04) {
          if (isRanged && A.Attack_Ranged) wantKey = 'Attack_Ranged';
          else if (c.def.id === 'jb' && A.Attack_Dual) wantKey = (rig.atkToggle % 2 ? 'Attack_Dual' : 'Attack_Slash');
          else if (isBruiser && A.Attack_Heavy) wantKey = (rig.atkToggle % 2 ? 'Attack_Heavy' : 'Attack_Chop');
          else wantKey = 'Attack_Slash';
          if (rig.lastSmearOn !== true) rig.atkToggle = (rig.atkToggle || 0) + 1;
          ts = 1.65; fade = 0.05;
        } else if ((c.hitFlash || 0) > 0.04 && A.Hit_React) {
          wantKey = 'Hit_React'; ts = 1.35; fade = 0.05;
        } else if (moving) {
          if (moveSpeed > 305 && A.Sprint) { wantKey = 'Sprint'; ts = Math.min(1.45, moveSpeed / 290); }
          else if (moveSpeed > 165 && A.Run) { wantKey = 'Run'; ts = Math.min(1.38, Math.max(0.85, moveSpeed / 245)); }
          else if (A.Walk) { wantKey = 'Walk'; ts = Math.min(1.3, Math.max(0.75, moveSpeed / 135)); }
          else { wantKey = 'Run'; }
        }
        rig.lastSmearOn = c.smearTimer > 0.04;
        const wantAct = A[wantKey] || A.Idle || rig.idleAct;
        if (wantAct && wantAct !== rig.activeAct) {
          if (rig.activeAct) rig.activeAct.fadeOut(fade);
          wantAct.reset().setEffectiveTimeScale(ts).fadeIn(fade).play();
          rig.activeAct = wantAct;
          rig.isRunning = moving;
        } else if (wantAct && moving && wantKey !== 'Attack_Slash' && wantKey !== 'Attack_Dual') {
          wantAct.setEffectiveTimeScale(ts);
        }
        if (rig.orbiter) {
          rig.orbiter.rotation.y = time * 2.6;
          if (c.def.id === 'smoke') { rig.orbiter.rotation.x = 0; rig.orbiter.rotation.z = 0; }
        }
        if (rig.wings) {
          const flap = Math.sin(time * (moving || heightOff > 0.5 ? 9.5 : 3.2)) * 0.26;
          rig.wings[0].rotation.y = flap; rig.wings[1].rotation.y = -flap;
        }
        rig.slashArc.visible = c.smearTimer > 0;
        if (rig.slashArc.visible) {
          const sp = 1 - (c.smearTimer / 0.18);
          rig.slashArc.scale.setScalar(0.8 + Math.sin(sp * Math.PI) * 0.55);
          rig.slashArc.rotation.z = -0.7 + sp * 1.9;
        }

        // Live 3D Boot Upgrade Tinting (visually shows Tidewalker / Skyhopper / Ironwill / Vanguard boots!)
        const bId = c.equippedBootsId || null;
        if (rig.lastBootId !== bId && rig.bootMeshes.length) {
          rig.lastBootId = bId;
          const bCol = bId === 'tidewalker_boots' ? 0x22d3ee : (bId === 'skyhopper_boots' ? 0xfde047 : (bId === 'ironwill_treads' ? 0x34d399 : (bId === 'vanguard_sabatons' ? 0xf43f5e : null)));
          rig.bootMeshes.forEach((bm) => {
            if (!bm || !bm.material) return;
            if (!bm.userData.clonedMat) { bm.material = bm.material.clone(); bm.userData.clonedMat = true; }
            if (bCol !== null) { bm.material.color.setHex(bCol); bm.material.emissive.setHex(bCol); bm.material.emissiveIntensity = 0.65; }
            else { bm.material.emissive.setHex(0x000000); bm.material.emissiveIntensity = 0; }
          });
        }
      }
    });

    crates.forEach((cr) => {
      const m = crateMeshes.get(cr.id);
      if (m) m.visible = cr.respawn <= 0 && inView(cr.x * SCALE, cr.y * SCALE);
    });

    (jungleBosses || []).forEach((jb) => {
      const m = bossMeshes.get(jb.id); if (!m) return;
      const x3 = jb.x * SCALE, z3 = jb.y * SCALE;
      const campSeen = jb.isBoss || jb.isGuardianDragon || !state.hasVisionFn || state.hasVisionFn(jb.x, jb.y);
      m.visible = jb.respawn <= 0 && campSeen && inView(x3, z3);
      if (!m.visible) return;
      const liveY = (jb.isGuardianDragon ? (jb.z ?? jb.groundZ ?? 0) : (jb.groundZ || 0)) * SCALE;
      m.position.set(x3, liveY, z3);
      m.rotation.y = Math.atan2(Math.cos(jb.angle), Math.sin(jb.angle));
      m.rotation.z = jb.isGuardianDragon ? (jb.bankRoll || 0) : 0;
      m.rotation.x = jb.isGuardianDragon ? (jb.pitchTilt || 0) : 0;
      const u = m.userData;
      const chasing = Math.hypot(jb.x - jb.homeX, jb.y - jb.homeY) > 12;
      const speed = chasing ? 10.5 : 3.2;
      if (!u.mixer) {
        u.body.position.y = (u.baseY || 0) + Math.sin(time * speed + jb.homeX) * ((jb.monsterType === 'ancient_wyrm' || jb.monsterType === 'guardian_dragon') ? 0.65 : 0.14);
        if (jb.slamTimer > 0) u.body.position.y += Math.sin((jb.slamTimer / 0.3) * Math.PI) * 1.4;
      } else {
        u.body.position.y = u.baseY || 0;
        // Subtle anticipation coil tilt during telegraphed windup!
        u.body.rotation.x = jb.activeTelegraph ? -0.14 * Math.min(1, (jb.activeTelegraph.elapsed / Math.max(0.1, jb.activeTelegraph.dur))) : 0;
      }
      if (u.mixer) {
        u.mixer.update(dt);
        if (chasing && !u.isWalking && u.walkAct) {
          if (u.idleAct) u.idleAct.fadeOut(0.14);
          u.walkAct.reset().fadeIn(0.14).play(); u.isWalking = true;
        } else if (!chasing && u.isWalking && u.idleAct) {
          if (u.walkAct) u.walkAct.fadeOut(0.14);
          u.idleAct.reset().fadeIn(0.14).play(); u.isWalking = false;
        }
        if ((jb.slamTimer > 0.18 || (jb.activeTelegraph && jb.activeTelegraph.elapsed > jb.activeTelegraph.dur * 0.55)) && u.atkAct && !u.atkAct.isRunning()) {
          u.atkAct.reset().setEffectiveTimeScale(jb.isBoss ? 1.25 : 1.45).play();
        }
      }
      if (u.enrageRing) {
        u.enrageRing.visible = Boolean(jb.enraged || jb.phase2Done);
        if (u.enrageRing.visible) {
          const ep = 0.55 + Math.sin(time * 9.5) * 0.35;
          u.enrageRing.material.opacity = ep;
          u.enrageRing.scale.setScalar(0.95 + Math.sin(time * 6.5) * 0.12);
        }
      }
      if (u.diffRing) {
        const tier = jb.threatTier || 'yellow';
        u.diffRing.material.color.setHex(tier === 'red' ? 0xef4444 : (tier === 'green' ? 0x22c55e : 0xeab308));
        u.diffRing.material.opacity = jb.staggerTimer > 0 ? 0.95 : (0.66 + Math.sin(time * 3.8) * 0.14);
      }
      // Kneel-down Stance Break visual feedback!
      if (u.body) {
        if (jb.staggerTimer > 0) {
          u.body.rotation.x = 0.28;
          u.body.scale.y = 0.86;
        } else {
          u.body.scale.y = 1.0;
        }
      }
      if (u.legs) u.legs.forEach((lg, idx) => { lg.rotation.x = chasing ? Math.sin(time * 12 + idx * Math.PI) * 0.45 : 0; });
      if (u.wings && u.wings.length === 2) {
        const fl = Math.sin(time * 4.4) * 0.44;
        u.wings[0].rotation.z = fl; u.wings[1].rotation.z = -fl;
      }
      if (u.floaters) u.floaters.forEach((fl, idx) => {
        if (jb.monsterType === 'void_leviathan') {
          if (idx < 2) fl.rotation.y = Math.sin(time * 2.2 + idx * Math.PI) * 0.28 + (idx === 0 ? -0.32 : 0.32);
          else fl.rotation.z = time * (idx === 2 ? 1.8 : -1.5);
        } else if (jb.monsterType === 'blue_buff') {
          if (idx === 0) fl.rotation.y = time * 2.6;
          else if (idx === 1) fl.rotation.z = time * 1.4;
          else fl.position.y = 2.45 + Math.sin(time * 3.4 + idx) * 0.28;
        } else if (jb.monsterType === 'wolf') {
          fl.rotation.y = Math.sin(time * 7.5 + jb.homeX) * 0.28;
        } else if (jb.monsterType === 'red_buff') {
          fl.rotation.y = time * 2.4; fl.scale.setScalar(0.92 + Math.sin(time * 5.0) * 0.14);
        } else {
          fl.position.y = (jb.monsterType === 'blue_buff' ? 3.65 : 1.65) + Math.sin(time * 3.8 + idx) * 0.25;
        }
      });
    });

    for (let i = 0; i < activeMixers.length; i++) {
      const entry = activeMixers[i];
      if (!entry.ownerRoot || !entry.ownerRoot.visible) continue;
      entry.mixer.update(dt);
    }

    // Procedural Combat Bone Animations overlaid smoothly after mixer.update()!
    champions.forEach((c) => {
      const rig = champRigs.get(c.id);
      if (!rig || !rig.root.visible || !rig.isGlb || !rig.bones) return;
      const b = rig.bones;
      if (c.animAction && c.animTimer > 0 && !rig.hasAnims) {
        const p = 1 - (c.animTimer / Math.max(0.05, c.animMax || 0.28));
        // Snappy windup pullback + explosive whip follow-through ("edge"!)
        const snap = p < 0.22 ? -0.35 * (p / 0.22) : Math.sin(((p - 0.22) / 0.78) * Math.PI) * 1.32;
        if (c.animAction === 'melee_slash') {
          if (b.Spine2) b.Spine2.rotation.y += snap * 0.78;
          if (b.RightArm) { b.RightArm.rotation.x += -1.3 * snap; b.RightArm.rotation.y += 1.65 * (p - 0.28); }
          if (b.LeftArm && c.def.id === 'jb') { b.LeftArm.rotation.x += -1.1 * snap; b.LeftArm.rotation.y += -1.55 * (p - 0.28); }
        } else if (c.animAction === 'bow_release' || c.animAction === 'ranged_shot') {
          if (b.LeftArm) b.LeftArm.rotation.x += -0.68 * snap;
          if (b.RightArm) b.RightArm.rotation.x += -0.95 * snap;
          if (b.Spine2) b.Spine2.rotation.x += 0.14 * snap;
        } else if (c.animAction === 'cast_ult') {
          if (b.RightArm) b.RightArm.rotation.z += -1.45 * snap;
          if (b.LeftArm) b.LeftArm.rotation.z += 1.45 * snap;
          if (b.Spine2) b.Spine2.rotation.x += -0.3 * snap;
        } else if (c.animAction === 'cast_burst') {
          if (b.RightArm) b.RightArm.rotation.x += -1.28 * snap;
          if (b.LeftArm) b.LeftArm.rotation.x += -1.15 * snap;
        } else if (c.animAction === 'cast_dash') {
          if (b.Spine2) b.Spine2.rotation.x += 0.48 * snap;
        }
      } else if (c.animAction && c.animTimer > 0 && rig.rigType === 'skinned_glb' && b.Spine2) {
        const p = 1 - (c.animTimer / Math.max(0.05, c.animMax || 0.28));
        const snap = p < 0.22 ? -0.25 * (p / 0.22) : Math.sin(((p - 0.22) / 0.78) * Math.PI) * 0.45;
        b.Spine2.rotation.y += (c.animAction === 'melee_slash' ? snap * 0.42 : 0);
        b.Spine2.rotation.x += (c.animAction === 'cast_dash' ? 0.24 * snap : (c.animAction === 'cast_ult' ? -0.18 * snap : 0));
      }
      // Hit flinch lean on taking damage!
      if (c.hitFlash > 0 && b.Spine2 && !rig.hasAnims) {
        b.Spine2.rotation.x -= (c.hitFlash / 0.11) * 0.22;
      }
      // Unique Per-Character Airborne / Canopy-Leap & Recall Channeling Bone Poses!
      const isRecalling = (c.recallTimer || 0) > 0 && !c.deathAnim;
      const inAir = Boolean(c.leapArc) || Math.max(0, (c.z || 0) - (c.groundZ || 0)) > 6;
      if (isRecalling) {
        if (b.RightArm) { b.RightArm.rotation.z -= 1.35 + Math.sin(time * 5) * 0.18; b.RightArm.rotation.x -= 0.45; }
        if (b.LeftArm) { b.LeftArm.rotation.z += 1.35 + Math.sin(time * 5) * 0.18; b.LeftArm.rotation.x -= 0.45; }
        if (b.Spine2) b.Spine2.rotation.x -= 0.18;
      } else if (inAir && !c.deathAnim && !rig.hasAnims) {
        // Gentle balanced airborne arms for fallback non-GLB rigs (animated GLBs use Jump_Start/Jump_Air/Jump_Land!)
        if (b.RightArm) { b.RightArm.rotation.x -= 0.42; b.RightArm.rotation.z -= 0.35; }
        if (b.LeftArm) { b.LeftArm.rotation.x -= 0.32; b.LeftArm.rotation.z += 0.35; }
        if (b.Spine2) b.Spine2.rotation.x += 0.16;
      }
    });

    const env = getPS2EnvMaterials();
    if (env.water && env.water.map) env.water.map.offset.y = (time * 0.16) % 1;

    turrets.forEach((t, idx) => {
      const g = turretMeshes.get(idx); if (!g) return;
      g.visible = t.hp > 0 && inView(t.x * SCALE, t.y * SCALE);
      if (!g.visible) return;
      const cy = g.userData.crystalY || 12.2;
      g.userData.orb.rotation.y = time * 2.4;
      g.userData.orb.position.y = cy + Math.sin(time * 3.6 + idx) * 0.42;
      g.userData.halo.rotation.z = -time * 1.6;
      if (g.userData.glow) g.userData.glow.scale.setScalar(0.92 + Math.sin(time * 5 + idx) * 0.12);
      if (g.userData.plateRings) {
        const platesLeft = t.plates !== undefined ? t.plates : 3;
        g.userData.plateRings.forEach((pr, pi) => { pr.visible = pi < platesLeft; });
      }
      const gp = g.userData.golemParts;
      if (gp && gp.torso) {
        // Living Deadlock x BotW Golem Guardian: breathe, track active target & lunge strike arm!
        let wantRelYaw = Math.sin(time * 0.55 + idx) * 0.16;
        if (t.target && t.target.hp > 0 && !(t.target.respawn > 0)) {
          const absYaw = Math.atan2(t.target.x - t.x, t.target.y - t.y);
          wantRelYaw = absYaw - gp.baseYaw;
          while (wantRelYaw > Math.PI) wantRelYaw -= Math.PI * 2;
          while (wantRelYaw < -Math.PI) wantRelYaw += Math.PI * 2;
        }
        gp.torso.rotation.y += (wantRelYaw - gp.torso.rotation.y) * Math.min(1, 6.0 * dt);
        if (gp.head) gp.head.rotation.y = Math.sin(time * 1.1 + idx) * 0.08 + wantRelYaw * 0.22;
        if (gp.armR) {
          const atk = (t.atkCd || 0) > 0.72 ? Math.sin(((1.05 - t.atkCd) / 0.33) * Math.PI) : 0;
          gp.armR.rotation.x = -0.10 + Math.sin(time * 2.0 + idx) * 0.06 - atk * 0.92;
        }
        if (gp.armL) {
          gp.armL.rotation.x = 0.08 - Math.sin(time * 1.8 + idx) * 0.05;
        }
      }
    });

    cores.forEach((co, idx) => {
      const g = coreMeshes.get(idx); if (!g) return;
      g.visible = co.hp > 0 && inView(co.x * SCALE, co.y * SCALE);
      if (!g.visible) return;
      g.userData.gem.rotation.y = time * 1.6; g.userData.gem.position.y = 8.6 + Math.sin(time * 3.5) * 0.6;
      g.userData.r1.rotation.x = time * 1.1; g.userData.r2.rotation.z = -time * 1.4;
      g.userData.shield.visible = co.team === 'red' ? state.blueSeals < 2 : state.redSeals < 2;
    });

    targetRingMesh.visible = Boolean(player.attackTarget && player.attackTarget.hp > 0);
    if (targetRingMesh.visible) { targetRingMesh.position.set(player.attackTarget.x * SCALE, 0.38, player.attackTarget.y * SCALE); targetRingMesh.rotation.z = time * 3.2; }
    hoverRingMesh.visible = Boolean(player.hoverTarget && player.hoverTarget.hp > 0 && player.hoverTarget !== player.attackTarget);
    if (hoverRingMesh.visible) { hoverRingMesh.position.set(player.hoverTarget.x * SCALE, 0.36, player.hoverTarget.y * SCALE); hoverRingMesh.rotation.z = -time * 2.4; }
    rangeRingMesh.visible = player.respawn <= 0;
    if (rangeRingMesh.visible) {
      const r3d = state.playerAtkRange * SCALE;
      rangeRingMesh.position.set(px, (player.groundZ || 0) * SCALE + 0.30, pz);
      rangeRingMesh.scale.set(r3d, r3d, 1);
    }
    // Floating 3D Golden Objective Waypoint Arrow orbiting player's feet!
    if (waypointArrowMesh) {
      const wp = state.activeWaypoint;
      const showWp = Boolean(wp && player.respawn <= 0 && Math.hypot(wp.x - player.x, wp.y - player.y) > 220);
      waypointArrowMesh.visible = showWp;
      if (showWp) {
        const wa = Math.atan2(wp.y - player.y, wp.x - player.x);
        const bob = Math.sin(time * 6.0) * 0.35;
        waypointArrowMesh.position.set(px + Math.cos(wa) * (4.2 + bob), (player.groundZ || 0) * SCALE + 0.85, pz + Math.sin(wa) * (4.2 + bob));
        waypointArrowMesh.rotation.y = Math.atan2(Math.cos(wa), Math.sin(wa));
      }
    }
    // Destructible Falling Trees — update ONLY shaking/falling trees inside InstancedMesh with ZERO extra draw calls!
    if (window.WORLD_TREES) {
      if (!stumpGeo) {
        stumpGeo = new THREE.CylinderGeometry(0.62, 0.92, 1.05, 8);
        stumpMat = createBotWToonMat({ color: 0x6f5037, rim: false, specStrength: 0.05 });
      }
      for (let ti = 0; ti < window.WORLD_TREES.length; ti++) {
        const tr = window.WORLD_TREES[ti];
        const ref = tr._instRef;
        if (!ref || (!tr._dirtyInst && (tr.shakeTimer || 0) <= 0 && tr.state !== 'falling')) continue;
        const p = Math.min(1, Math.max(0, tr.fallProgress || 0));
        // Ease-in gravity + subtle bounce when trunk hits ground!
        const eased = tr.state === 'fallen' ? 1 : (p < 0.82 ? (p / 0.82) * (p / 0.82) : (1.0 - Math.sin(((p - 0.82) / 0.18) * Math.PI) * 0.06));
        const tilt = eased * 1.48;
        const shake = (tr.shakeTimer || 0) > 0 && tr.state === 'standing' ? Math.sin(time * 54 + ti) * (tr.shakeTimer / 0.22) * 0.09 : 0;
        const fx = tr.fallDirX || 1, fz = tr.fallDirY || 0;
        // Tilt axis perpendicular to fall direction (in XZ plane)
        _scratchAxis.set(-fz, 0, fx).normalize();
        _scratchTiltQ.setFromAxisAngle(_scratchAxis, tilt + shake);
        _scratchYawQ.setFromAxisAngle(_scratchUp, ref.baseYaw);
        _scratchQ.multiplyQuaternions(_scratchTiltQ, _scratchYawQ);
        const sVal = (ref.parts[0]?.scBase || 1.0) * ref.baseScale;
        _scratchPos.set(ref.baseX, ref.baseY + eased * 0.45, ref.baseZ);
        _scratchScl.setScalar(sVal);
        _scratchM4.compose(_scratchPos, _scratchQ, _scratchScl);
        for (let pi = 0; pi < ref.parts.length; pi++) {
          const pt = ref.parts[pi];
          _scratchPartM.makeTranslation(-pt.center.x, -pt.minY, -pt.center.z);
          if (pt.localM) _scratchPartM.multiply(pt.localM);
          _scratchPartM.premultiply(_scratchM4);
          pt.mesh.setMatrixAt(ref.idx, _scratchPartM);
          pt.mesh.instanceMatrix.needsUpdate = true;
        }
        if (tr.state === 'fallen' && !fallenStumps.has(tr.id)) {
          const st = new THREE.Mesh(stumpGeo, stumpMat);
          st.position.set(ref.baseX, ref.baseY + 0.55, ref.baseZ);
          st.castShadow = true; st.receiveShadow = true;
          scene.add(st);
          fallenStumps.set(tr.id, st);
          tr._dirtyInst = false;
        } else if (tr.state === 'standing' && (tr.shakeTimer || 0) <= 0) {
          tr._dirtyInst = false;
        }
      }
    }

    // Arcane Compass Cursor Reticle (tightens & turns crimson on enemy hover / attack-move!)
    if (cursorRingMesh && state.cursorWorld) {
      cursorRingMesh.visible = player.respawn <= 0;
      const cx3 = state.cursorWorld.x * SCALE, cz3 = state.cursorWorld.y * SCALE;
      cursorRingMesh.position.set(cx3, sampleHillHeight(cx3, cz3, _cachedWalls, SCALE) + 0.34, cz3);
      const hot = Boolean(player.hoverTarget || state.attackMoveArmed);
      const u = cursorRingMesh.userData;
      u.cOuter.scale.setScalar(hot ? 1.12 : 0.96);
      u.cOuter.material.color.setHex(hot ? 0xf43f5e : 0xfde047);
      u.cOuter.material.opacity = hot ? 0.72 : 0.46;
      u.cDot.material.color.setHex(hot ? 0xfecdd3 : 0xffffff);
    }
    // Parabolic Wind-Arc Parkour Trajectory + Next-Perch Beacon!
    if (canopyRingMesh) {
      const perch = state.parkourPerch;
      canopyRingMesh.visible = Boolean(perch && player.respawn <= 0);
      if (canopyRingMesh.visible) {
        const py3 = (perch.zTop || 68) * SCALE + 0.48;
        canopyRingMesh.position.set(perch.x * SCALE, py3, perch.y * SCALE);
        const pulse = 1.24 + Math.sin(time * 10) * 0.18;
        canopyRingMesh.userData.cpRing.scale.setScalar(pulse);
        canopyRingMesh.userData.cpHex.scale.setScalar(1.22);
        canopyRingMesh.userData.cpHex.rotation.z = time * 2.6;
        if (canopyRingMesh.userData.cpBeacon) {
          canopyRingMesh.userData.cpBeacon.position.y = 2.8 + Math.sin(time * 6.5) * 0.55;
          canopyRingMesh.userData.cpBeacon.rotation.y = time * 3.0;
        }
        if (parkourArcMesh) {
          parkourArcMesh.visible = true;
          const attr = parkourArcMesh.geometry.attributes.position;
          const sxA = player.x * SCALE, syA = (player.z || 0) * SCALE + 1.2, szA = player.y * SCALE;
          const exA = perch.x * SCALE, eyA = py3, ezA = perch.y * SCALE;
          const peak = Math.max(syA, eyA) + 5.2;
          for (let k = 0; k <= 16; k++) {
            const u = k / 16;
            const ax = sxA + (exA - sxA) * u;
            const az = szA + (ezA - szA) * u;
            const ay = (1 - u) * (1 - u) * syA + 2 * (1 - u) * u * peak + u * u * eyA;
            attr.setXYZ(k, ax, ay, az);
          }
          attr.needsUpdate = true;
        }
      } else if (parkourArcMesh) {
        parkourArcMesh.visible = false;
      }
    }
    if (lockReticleMesh) {
      const tt = state.trackedTarget;
      lockReticleMesh.visible = Boolean(tt && tt.hp > 0 && player.respawn <= 0);
      if (lockReticleMesh.visible) {
        lockReticleMesh.position.set(tt.x * SCALE, (tt.groundZ || 0) * SCALE + 0.38, tt.y * SCALE);
        lockReticleMesh.rotation.z = -time * 3.8;
        lockReticleMesh.scale.setScalar(0.92 + Math.sin(time * 12) * 0.12);
      }
    }
    if (leadDotMesh) {
      const lp = state.trackedLead;
      leadDotMesh.visible = Boolean(lp && state.trackedTarget && player.respawn <= 0);
      if (leadDotMesh.visible) {
        leadDotMesh.position.set(lp.x * SCALE, sampleHillHeight(lp.x * SCALE, lp.y * SCALE, _cachedWalls, SCALE) + 0.44, lp.y * SCALE);
      }
    }
    if (rangeRingMesh && state.attackMoveArmed) {
      rangeRingMesh.material.color.setHex(0x56ccf2);
      rangeRingMesh.material.opacity = 0.48;
    } else if (rangeRingMesh) {
      rangeRingMesh.material.color.setHex(player.groundZ > 10 ? 0xf5c563 : 0x56ccf2);
      rangeRingMesh.material.opacity = 0.16;
    }
    // Live 3D Ground Ability Range & Skillshot Telegraph System!
    if (abilityIndGroup) {
      const ind = state.abilityIndicator;
      abilityIndGroup.visible = Boolean(ind && player.respawn <= 0);
      if (abilityIndGroup.visible) {
        const u = abilityIndGroup.userData;
        const gy = (player.groundZ || 0) * SCALE + 0.34;
        const tint = ind.hasEnemy ? 0xf5c563 : 0x56ccf2;
        const rng3 = Math.max(4, (ind.range || 300) * SCALE);

        u.indRangeGrp.position.set(px, gy, pz);
        u.indRangeGrp.scale.set(rng3, 1, rng3);
        u.indRangeRing.material.color.setHex(tint);
        u.indRangeFill.material.color.setHex(tint);

        u.lineGrp.visible = ind.shape === 'line' || ind.shape === 'dash';
        u.aoeGrp.visible = ind.shape === 'aoe' || ind.shape === 'self' || ind.shape === 'mark';
        u.coneGrp.visible = ind.shape === 'cone';

        if (u.lineGrp.visible) {
          const w3 = Math.max(2.2, (ind.width || 60) * SCALE);
          const yaw = Math.atan2(Math.cos(ind.angle || 0), Math.sin(ind.angle || 0));
          u.lineGrp.position.set(px + Math.sin(yaw) * (rng3 / 2), gy + 0.04, pz + Math.cos(yaw) * (rng3 / 2));
          u.lineGrp.rotation.y = yaw;
          u.lineBody.scale.set(w3, rng3, 1); u.lineBody.material.color.setHex(tint);
          u.lineL.position.x = -w3 / 2; u.lineL.scale.set(1, rng3, 1); u.lineL.material.color.setHex(tint);
          u.lineR.position.x = w3 / 2; u.lineR.scale.set(1, rng3, 1); u.lineR.material.color.setHex(tint);
          u.lineArrow.position.set(0, 0.05, rng3 / 2 - 0.6); u.lineArrow.scale.set(w3 * 0.52, 1.4, 0.16);
          u.lineArrow.rotation.set(Math.PI / 2, 0, 0); u.lineArrow.material.color.setHex(tint);
        }
        if (u.aoeGrp.visible) {
          const ar3 = Math.max(3, (ind.radius || 140) * SCALE);
          const ax = (ind.shape === 'self' ? player.x : ind.tx) * SCALE;
          const az = (ind.shape === 'self' ? player.y : ind.ty) * SCALE;
          u.aoeGrp.position.set(ax, gy + 0.05, az);
          u.aoeGrp.scale.set(ar3, 1, ar3);
          u.aoeRing.material.color.setHex(tint);
          u.aoeFill.material.color.setHex(tint);
          u.aoeDot.material.color.setHex(tint);
        }
        if (u.coneGrp.visible) {
          const halfA = Math.max(0.15, (ind.halfAngle || 0.45));
          const cKey = halfA.toFixed(2);
          if (cKey !== lastConeKey) {
            u.coneMesh.geometry.dispose();
            u.coneArc.geometry.dispose();
            u.coneMesh.geometry = new THREE.CircleGeometry(1, 24, -halfA, halfA * 2);
            u.coneArc.geometry = new THREE.RingGeometry(0.955, 1.0, 28, 1, -halfA, halfA * 2);
            lastConeKey = cKey;
          }
          u.coneGrp.position.set(px, gy + 0.05, pz);
          u.coneGrp.scale.set(rng3, 1, rng3);
          u.coneGrp.rotation.y = -(ind.angle || 0);
          u.coneMesh.material.color.setHex(tint);
          u.coneArc.material.color.setHex(tint);
        }
      }
    }

    // Recycled & Proximity-Culled ORIGINAL Faction Minion Waves + Baron Empowerment!
    _aliveMinionIds.clear();
    const _staggerMinions = minions.length >= 16;
    for (let mi = 0; mi < minions.length; mi++) {
      const item = minions[mi];
      _aliveMinionIds.add(item.id);
      const x3 = item.x * SCALE, z3 = item.y * SCALE;
      let m = minionActive.get(item.id);
      if (!inView(x3, z3)) { if (m) m.visible = false; continue; }
      if (!m) { m = acquireMinion(item.team, item.type || 'melee', Boolean(item.isSuper)); minionActive.set(item.id, m); }
      m.visible = true;
      m.position.set(x3, 0, z3);
      m.scale.setScalar(item.isSuper ? 1.48 : (item.baronBuff ? 1.56 : (item.type === 'medic' ? 1.36 : 1.28)));
      const u = m.userData;
      if (u.medicRing) { u.medicRing.material.opacity = 0.62 + Math.sin(time * 3.8 + item.id) * 0.16; }
      if (u.mixer) {
        if (!_staggerMinions || (((mi + shadowTick) & 1) === 0)) u.mixer.update(_staggerMinions ? dt * 2 : dt);
        if (item.atkCd > 0.72 && u.atkAct && !u.atkAct.isRunning()) {
          u.atkAct.reset().setEffectiveTimeScale(1.45).play();
        }
      }
      if (u.baronRing) u.baronRing.visible = Boolean(item.baronBuff);
      m.rotation.y = item.angle !== undefined ? Math.atan2(Math.cos(item.angle), Math.sin(item.angle)) : (item.team === 'blue' ? Math.PI / 2 : -Math.PI / 2);
      const s = Math.sin(time * 12 + item.x * 0.2) * 0.55;
      if (u.legL && u.legR) { u.legL.rotation.x = s; u.legR.rotation.x = -s; }
      if (u.weaponArm) u.weaponArm.rotation.x = (item.atkCd > 0.72) ? Math.sin(((1.05 - item.atkCd) / 0.33) * Math.PI) * 1.15 : Math.sin(time * 5 + item.id) * 0.14;
      if (u.hoverGrp) u.hoverGrp.position.y = 0.28 + Math.sin(time * 4.2 + item.id) * 0.16;
      if (u.orbiters) {
        for (let oi = 0; oi < u.orbiters.length; oi++) {
          const orb = u.orbiters[oi];
          const oa = time * 3.8 + oi * Math.PI + item.id;
          orb.position.set(Math.cos(oa) * 1.05, 1.95 + Math.sin(oa * 1.5) * 0.2, Math.sin(oa) * 1.05);
          orb.rotation.y = time * 4;
        }
      }
      if (u.wheels) {
        for (let wi = 0; wi < u.wheels.length; wi++) u.wheels[wi].rotation.x = time * 3.5;
      }
    }
    for (const [id, m] of minionActive.entries()) {
      if (!_aliveMinionIds.has(id)) {
        m.visible = false;
        const key = `${m.userData.team}_${m.userData.minionType}`;
        let pool = minionFreePools.get(key); if (!pool) { pool = []; minionFreePools.set(key, pool); }
        pool.push(m); minionActive.delete(id);
      }
    }

    for (const pool of projPoolByStyle.values()) pool.forEach((m) => { m.visible = false; });
    const styleCounts = {};
    projectiles.forEach((item) => {
      const x3 = item.x * SCALE, z3 = item.y * SCALE;
      if (!inView(x3, z3)) return;
      const st = item.projStyle || 'orb';
      const idx = styleCounts[st] || 0; styleCounts[st] = idx + 1;
      let pool = projPoolByStyle.get(st); if (!pool) { pool = []; projPoolByStyle.set(st, pool); }
      let grp = pool[idx]; if (!grp) { grp = vfx.buildProjectileVisual(item); scene.add(grp); pool.push(grp); }
      grp.visible = true; grp.position.set(x3, 2.5 + (item.z || 0) * SCALE, z3);
      grp.rotation.y = Math.atan2(item.vx || 1, item.vy || 0);
      if (st === 'monowire' || st === 'royal_bolt') grp.rotation.y += time * 14;
    });

    syncPool(orbPool, orbs, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), flatMat(0xfacc15, 0, 0, 0xf59e0b, 2.2)), (m, item) => {
      m.position.set(item.x * SCALE, 1.45 + Math.sin(time * 6) * 0.35, item.y * SCALE); m.rotation.y = time * 3.2;
    });
    syncPool(soulOrbPool, state.soulOrbs || [], () => {
      const sg = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
      const halo = new THREE.Mesh(new THREE.SphereGeometry(1.18, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
      sg.add(core, halo); sg.userData = { core, halo }; return sg;
    }, (sg, so) => {
      const isAlly = so.ownerTeam === player.team;
      sg.position.set(so.x * SCALE, (so.z || 40) * SCALE + Math.sin(time * 7 + so.id) * 0.25, so.y * SCALE);
      sg.userData.core.rotation.y = time * 4.2;
      sg.userData.core.material.color.setHex(isAlly ? 0x4ade80 : 0xfb7185);
      sg.userData.halo.material.color.setHex(isAlly ? 0xfde047 : 0xf59e0b);
      sg.userData.halo.scale.setScalar(0.92 + Math.sin(time * 10 + so.id) * 0.16);
    });
    _groundZones.length = 0; _beamZones.length = 0;
    for (let zi = 0; zi < zones.length; zi++) {
      if (zones[zi].line) _beamZones.push(zones[zi]);
      else _groundZones.push(zones[zi]);
    }
    syncPool(zonePool, _groundZones, () => {
      const grp = new THREE.Group();
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(2.05, 2.05),
        new THREE.MeshBasicMaterial({ map: VFX_TEX.runeCircle || VFX_TEX.softGlow || null, color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.56, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      decal.rotation.x = -Math.PI / 2; decal.position.y = 0.16;
      grp.add(decal); grp.userData = { decal }; return grp;
    }, (grp, item) => {
      const r3d = item.r * SCALE;
      const frac = Math.min(1, Math.max(0, (item.life || 0.2) / Math.max(0.08, item.maxLife || 0.45)));
      grp.position.set(item.x * SCALE, 0.16, item.y * SCALE); grp.scale.set(r3d, 1, r3d);
      grp.userData.decal.rotation.z = time * 1.4;
      grp.userData.decal.material.color.set(item.color || '#38bdf8');
      grp.userData.decal.material.opacity = 0.52 * frac;
    });
    syncPool(effigyPool, state.effigies || [], () => {
      const eg = new THREE.Group();
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.15, 4.4, 6), flatMat(0xfbbf24, 0, 0, 0xd97706, 0.6)); pil.position.y = 2.2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), flatMat(0x10b981, 0, 0, 0x34d399, 2.2)); gem.position.y = 5.1;
      eg.add(pil, gem, makeShadowBlob(1.8, 0.08)); eg.userData = { gem }; return eg;
    }, (eg, ef) => { eg.position.set(ef.x * SCALE, 0, ef.y * SCALE); eg.userData.gem.rotation.y = time * 4; });
    // Crisp 3D Stealth Ward Totems with translucent sight-radius ring!
    syncPool(wardPool, state.wards || [], () => {
      const wg = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 2.6, 5), flatMat(0x3f4752)); stem.position.y = 1.3;
      const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), flatMat(0x4ade80, 0, 0, 0x22c55e, 2.4)); eye.position.y = 3.1;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.0, 48), new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.22, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.28;
      wg.add(stem, eye, ring); wg.userData = { eye, ring }; return wg;
    }, (wg, wd) => {
      wg.position.set(wd.x * SCALE, 0, wd.y * SCALE);
      wg.userData.eye.rotation.y = time * 3.0;
      const sr = (wd.r || 420) * SCALE;
      wg.userData.ring.scale.set(sr, sr, 1);
    });
    syncPool(clickPool, state.clickRipples || [], () => {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.62, 0.78, 4),
        new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.68, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      grp.add(ring); grp.userData = { ring }; return grp;
    }, (grp, item) => {
      const maxL = Math.max(0.05, item.maxLife || 0.26);
      const frac = Math.max(0, item.life / maxL);
      const p = 1 - frac;
      grp.position.set(item.x * SCALE, 0.30, item.y * SCALE);
      grp.userData.ring.scale.setScalar(0.75 + p * 0.95);
      grp.userData.ring.rotation.z = p * 0.45;
      grp.userData.ring.material.color.set(item.color || '#4ade80');
      grp.userData.ring.material.opacity = 0.68 * frac;
    });
    syncPool(beamPool, _beamZones, () => {
      const bg = new THREE.Group();
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1, 6), flatMat(0xffffff, 0, 0, 0xffffff, 2.6));
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
      bg.add(inner, outer); bg.userData = { inner, outer }; return bg;
    }, (bg, item) => {
      const dx = (item.ex - item.x) * SCALE, dz = (item.ey - item.y) * SCALE;
      bg.position.set(((item.x + item.ex) / 2) * SCALE, 2.5, ((item.y + item.ey) / 2) * SCALE);
      bg.scale.set(1.15, Math.max(1, Math.hypot(dx, dz)), 1.15);
      bg.rotation.set(Math.PI / 2, 0, -Math.atan2(dx, dz));
      bg.userData.inner.material.emissive.set(item.color); bg.userData.outer.material.color.set(item.color);
    });

    // The Finals-style Destructible Jungle Structures, Ballistic Rubble Debris & Tactical Dust Veils!
    (state.destructibles || []).forEach((d) => {
      const dm = destructibleMeshes.get(d.id);
      if (!dm) return;
      dm.visible = inView(d.x * SCALE, d.y * SCALE);
      if (!dm.visible) return;
      const u = dm.userData;
      if (d.stage === 'rubble') {
        u.upper.visible = false;
      } else {
        u.upper.visible = true;
        if (d.stage === 'collapsing') {
          const cp = Math.min(1, d.collapseProgress || 0);
          const ease = cp * cp;
          u.upper.rotation.set(Math.sin(d.collapseAngle) * ease * 1.48, 0, -Math.cos(d.collapseAngle) * ease * 1.48);
          u.upper.position.y = -ease * 1.4;
          u.crackMat.opacity = 0.85 * (1 - cp);
        } else {
          const shk = d.shakeTimer > 0 ? Math.sin(time * 52) * 0.08 : 0;
          u.upper.rotation.set(shk, 0, shk * 0.7);
          u.upper.position.y = 0;
          u.crackMat.opacity = d.stage === 'cracked' ? (0.48 + Math.sin(time * 9) * 0.25) : 0.0;
        }
      }
    });
    syncPool(debrisPool, state.debrisChunks || [], () => new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.82, 0),
      createBotWToonMat({ color: 0x8b8676, rim: false })
    ), (mesh, ch) => {
      mesh.position.set(ch.x * SCALE, ch.z * SCALE, ch.y * SCALE);
      mesh.rotation.set(ch.rotX, ch.rotY, ch.rotX * 0.6);
      mesh.scale.setScalar(ch.size || 1.0);
      mesh.material.color.setHex(ch.color || 0x8b8676);
    });
    syncPool(dustVeilPool, state.dustVeils || [], () => new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xd8d2c0, transparent: true, opacity: 0.34, depthWrite: false })
    ), (mesh, dv) => {
      const f = Math.min(1, Math.max(0, dv.life / Math.max(0.1, dv.maxLife || 5.5)));
      const rad = dv.r * SCALE * (0.72 + (1 - f) * 0.52);
      mesh.position.set(dv.x * SCALE, 4.2, dv.y * SCALE);
      mesh.scale.set(rad, rad * 0.45, rad);
      mesh.material.opacity = f * 0.36;
    });

    vfx.updateVFX(state, time);
    renderScene();
  }

  window.addEventListener('resize', () => {
    const rw = Math.max(1, window.innerWidth), rh = Math.max(1, window.innerHeight);
    camera.aspect = rw / rh;
    camera.updateProjectionMatrix();
    renderer.setSize(rw, rh);
    if (composer) composer.setSize(rw, rh);
    if (bloomPass) bloomPass.resolution.set(Math.max(1, Math.floor(rw * 0.5)), Math.max(1, Math.floor(rh * 0.5)));
  });

  // Live Anime 3D Celestial Overlook Lobby Showcase (ZERO flat world_panorama.png!)
  let showcaseGroup = null, showcaseChampId = null, showcaseRigKey = '', showcaseEnvReady = false, prevShowcaseT = 0;
  function setShowcaseAnim(_mode) {}
  function renderShowcase(champDef, t) {
    if (!champDef) return;
    const dt = prevShowcaseT > 0 ? Math.min(0.05, Math.max(0.004, t - prevShowcaseT)) : 0.016;
    prevShowcaseT = t; grassWindUniforms.uTime.value = t; botwTimeUniform.value = t;
    scene.background.setHex(0x6ec3ff); scene.fog.color.setHex(0xbbe6ff);

    const rigKeyNow = `botw_${Boolean(glbCache.botwChamps[champDef.id])}_${Boolean(glbCache.botwAnims?.length)}`;
    const hasEnvNow = Boolean(getEnvAsset('botw_boulder.glb') && getEnvAsset('botw_tree_broadleaf.glb'));
    if (showcaseChampId !== champDef.id || showcaseRigKey !== rigKeyNow || showcaseEnvReady !== hasEnvNow) {
      if (showcaseGroup) scene.remove(showcaseGroup);
      activeMixers.length = 0;
      showcaseGroup = new THREE.Group();
      const themeHex = (champDef.uiTheme && champDef.uiTheme.primary) || champDef.accent || '#38bdf8';

      // Floating sunlit Hyrule meadow pedestal above celestial cloud sea!
      const meadow = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 9.2, 3.2, 24), createBotWToonMat({ color: 0x62b840, rim: true, rimColor: 0xc2f57c, rimStrength: 0.22 }));
      meadow.position.y = -1.55;
      const cliffUnder = new THREE.Mesh(new THREE.ConeGeometry(9.6, 12.0, 12), createBotWToonMat({ color: 0xa89b82, rim: false }));
      cliffUnder.rotation.x = Math.PI; cliffUnder.position.y = -8.6;
      const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 0.42, 24), createBotWToonMat({ color: 0xe6decb, rim: false }));
      plaza.position.y = 0.22;
      const runeAura = new THREE.Mesh(
        new THREE.RingGeometry(3.65, 4.22, 36),
        new THREE.MeshBasicMaterial({ color: themeHex, side: THREE.DoubleSide, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      runeAura.rotation.x = -Math.PI / 2; runeAura.position.y = 0.445;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(4.42, 0.12, 8, 32), createBotWToonMat({ color: 0xd9a845, specStrength: 0.4 }));
      trim.rotation.x = Math.PI / 2; trim.position.y = 0.44;
      showcaseGroup.add(meadow, cliffUnder, plaza, runeAura, trim);
      showcaseGroup.userData.runeAura = runeAura;

      // Painted anime cel-shaded sky dome gradient (cerulean -> aqua -> warm peach horizon!)
      const animeSky = new THREE.Mesh(
        new THREE.SphereGeometry(78, 28, 18),
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          uniforms: {
            uTop: { value: new THREE.Color(0x1f6cd6) },
            uMid: { value: new THREE.Color(0x64bfff) },
            uHoriz: { value: new THREE.Color(0xffe1be) },
            uGlow: { value: new THREE.Color(themeHex) }
          },
          vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
          fragmentShader: `
            uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHoriz; uniform vec3 uGlow;
            varying vec3 vD;
            void main(){
              float h = clamp(vD.y * 0.5 + 0.5, 0.0, 1.0);
              vec3 c = mix(uHoriz, uMid, smoothstep(0.42, 0.68, h));
              c = mix(c, uTop, smoothstep(0.65, 0.96, h));
              float sun = pow(max(dot(vD, normalize(vec3(-0.35, 0.30, -0.88))), 0.0), 18.0);
              c += vec3(1.0, 0.94, 0.78) * sun * 0.55 + uGlow * smoothstep(0.6, 0.38, h) * 0.14;
              gl_FragColor = vec4(c, 1.0);
            }
          `
        })
      );
      showcaseGroup.add(animeSky);

      // Stylized fluffy drifting anime cumulus clouds
      const clouds = [];
      const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, fog: false });
      const cloudDefs = [
        [-22, 11, -34, 2.2], [20, 13, -38, 2.6], [-34, -2, -26, 1.9],
        [32, 3, -30, 2.1], [0, 17, -46, 3.0], [-14, -5, -18, 1.4], [16, -4, -19, 1.5]
      ];
      cloudDefs.forEach(([cx, cy, cz, cs], ci) => {
        const cg = new THREE.Group();
        const cMid = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), cloudMat);
        const cL = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 10), cloudMat);
        cL.position.set(-2.1, -0.5, 0);
        const cR = new THREE.Mesh(new THREE.SphereGeometry(2.0, 12, 10), cloudMat);
        cR.position.set(2.2, -0.4, 0.2);
        cg.add(cMid, cL, cR);
        cg.scale.set(cs * 1.35, cs * 0.72, cs);
        cg.position.set(cx, cy, cz);
        cg.userData = { bx: cx, by: cy, ph: ci * 1.3 };
        showcaseGroup.add(cg);
        clouds.push(cg);
      });
      showcaseGroup.userData.clouds = clouds;

      // Drifting glowing anime petals & light motes
      const pCount = 90;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (hash01(i * 3.1) - 0.5) * 26;
        pPos[i * 3 + 1] = 0.5 + hash01(i * 5.7) * 14;
        pPos[i * 3 + 2] = (hash01(i * 7.3) - 0.5) * 18 - 2;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const petals = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xffeef6, map: VFX_TEX.softGlow || null, size: 0.78, transparent: true, opacity: 0.88, alphaTest: 0.01, depthWrite: false }));
      showcaseGroup.add(petals);
      showcaseGroup.userData.petals = petals;

      const sTree = getEnvAsset('botw_tree_broadleaf.glb');
      const sRock1 = getEnvAsset('botw_boulder.glb');
      if (sTree) {
        const tL = placeEnvModel(sTree, -9.8, -0.1, -5.8, 9.8, 0.5, { rough: 0.80, envMapIntensity: 0.28 });
        const tR = placeEnvModel(sTree, 10.2, -0.1, -6.4, 10.6, 2.2, { rough: 0.80, envMapIntensity: 0.28 });
        if (tL) showcaseGroup.add(tL); if (tR) showcaseGroup.add(tR);
      }
      if (sRock1) {
        const mr1 = placeEnvModel(sRock1, -7.2, -0.1, -3.5, 2.2, 0.8, { rough: 0.88, envMapIntensity: 0.26 });
        const mr2 = placeEnvModel(sRock1, 7.6, -0.1, -3.8, 2.0, 2.6, { rough: 0.88, envMapIntensity: 0.26 });
        if (mr1) showcaseGroup.add(mr1); if (mr2) showcaseGroup.add(mr2);
      }

      const rig = buildChampionRig(champDef);
      rig.root.position.y = 0.44; rig.root.scale.setScalar(1.16);
      showcaseGroup.add(rig.root); showcaseGroup.userData.rig = rig;

      // MENU-ONLY Bespoke 3D Champion Aura Effects (NEVER rendered during match gameplay!)
      const champAura = new THREE.Group();
      champAura.position.y = 0.50;
      const cid = champDef.id;
      const mkRing = (r, tube, col, rx, ry, rz, op = 0.72) => {
        const m = new THREE.Mesh(
          new THREE.TorusGeometry(r, tube, 8, 42),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        m.rotation.set(rx, ry, rz);
        return m;
      };
      const mkParticles = (cnt, col, radMin, radMax, yMin, yMax, sz = 0.30, op = 0.85, mode = 'rise') => {
        const pos = new Float32Array(cnt * 3);
        const seeds = new Float32Array(cnt);
        for (let i = 0; i < cnt; i++) {
          const a = hash01(i * 7.1 + cid.length) * Math.PI * 2;
          const r = radMin + hash01(i * 3.7) * (radMax - radMin);
          pos[i * 3] = Math.cos(a) * r;
          pos[i * 3 + 1] = yMin + hash01(i * 11.3) * (yMax - yMin);
          pos[i * 3 + 2] = Math.sin(a) * r;
          seeds[i] = hash01(i * 13.7);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: col, map: VFX_TEX.softGlow || null, size: sz * 2.5, transparent: true, opacity: op, alphaTest: 0.01, blending: THREE.AdditiveBlending, depthWrite: false }));
        pts.userData = { seeds, yMin, yMax, mode };
        return pts;
      };
      const auraSpinners = [];
      const auraParts = [];
      if (cid === 'jb') {
        const r1 = mkRing(3.2, 0.055, 0x22d3ee, Math.PI * 0.44, 0.25, 0, 0.85);
        const r2 = mkRing(3.6, 0.045, 0xf43f5e, Math.PI * 0.56, -0.30, 0, 0.82);
        champAura.add(r1, r2); auraSpinners.push([r1, 0, 0, 1.4], [r2, 0, 0, -1.8]);
        const p1 = mkParticles(56, 0x22d3ee, 1.8, 4.4, 0.2, 7.6, 0.28, 0.90, 'rise');
        const p2 = mkParticles(34, 0xf43f5e, 1.9, 4.2, 0.4, 7.0, 0.26, 0.86, 'rise');
        champAura.add(p1, p2); auraParts.push(p1, p2);
      } else if (cid === 'abu') {
        const halo = mkRing(3.5, 0.075, 0xfde047, Math.PI / 2, 0, 0, 0.82);
        const crown = mkRing(2.8, 0.050, 0x34d399, Math.PI / 2, 0, 0, 0.72); crown.position.y = 0.25;
        champAura.add(halo, crown); auraSpinners.push([halo, 0, 0, 0.7], [crown, 0, 0, -1.1]);
        const motes = mkParticles(70, 0xfde047, 1.4, 4.6, 0.2, 8.2, 0.34, 0.92, 'rise');
        champAura.add(motes); auraParts.push(motes);
      } else if (cid === 'smoke') {
        for (let wi = 0; wi < 4; wi++) {
          const wMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(4.2, 3.0),
            new THREE.MeshBasicMaterial({ map: VFX_TEX.smokeWisp || null, color: wi % 2 ? 0x9333ea : 0x581c87, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
          );
          const a = (wi / 4) * Math.PI * 2;
          wMesh.position.set(Math.cos(a) * 2.3, 1.2 + wi * 0.45, Math.sin(a) * 2.3);
          wMesh.userData = { ang: a, rad: 2.3, by: 1.2 + wi * 0.45 };
          champAura.add(wMesh); auraSpinners.push([wMesh, 'orbit', 0.9 + wi * 0.14]);
        }
        const embers = mkParticles(54, 0xff9b26, 1.6, 4.0, 0.3, 7.6, 0.30, 0.90, 'rise');
        const mist = mkParticles(46, 0xc084fc, 1.3, 4.5, 0.1, 5.2, 0.44, 0.65, 'rise');
        champAura.add(embers, mist); auraParts.push(embers, mist);
      } else if (cid === 'icy_bur') {
        const ring = mkRing(3.4, 0.06, 0x7dd3fc, Math.PI / 2, 0, 0, 0.78);
        champAura.add(ring); auraSpinners.push([ring, 0, 0, -0.8]);
        const snow = mkParticles(86, 0xe0f2fe, 0.8, 5.0, 0.2, 8.8, 0.32, 0.90, 'fall');
        champAura.add(snow); auraParts.push(snow);
      } else if (cid === 'demon') {
        // Seated cleanly flush on outer pedestal rim & upper halo so armored ankles stay unobstructed!
        const r1 = mkRing(3.72, 0.065, 0xf97316, Math.PI / 2, 0, 0, 0.78);
        r1.position.y = -0.05;
        const r2 = mkRing(3.45, 0.045, 0xef4444, Math.PI * 0.46, 0.24, 0, 0.62);
        r2.position.y = 2.65;
        champAura.add(r1, r2); auraSpinners.push([r1, 0, 0, 1.0], [r2, 0, 0, -1.2]);
        const sparks = mkParticles(80, 0xff7714, 1.2, 4.4, 0.2, 8.5, 0.34, 0.95, 'rise');
        champAura.add(sparks); auraParts.push(sparks);
      } else if (cid === 'ultra') {
        // Seated cleanly flat on pedestal base + golden floating back-halo (zero leg slicing!)
        const r1 = mkRing(3.65, 0.055, 0x38bdf8, Math.PI / 2, 0, 0, 0.72);
        r1.position.y = 0.08;
        const r2 = mkRing(3.75, 0.050, 0xfde047, Math.PI * 0.46, 0.16, 0, 0.56);
        r2.position.y = 3.3;
        champAura.add(r1, r2); auraSpinners.push([r1, 0, 0, 0.9], [r2, 0, 0, -0.7]);
        const sparks = mkParticles(54, 0x7dd3fc, 1.6, 4.2, 0.5, 7.6, 0.28, 0.88, 'rise');
        champAura.add(sparks); auraParts.push(sparks);
      } else if (cid === 'uncle_lu') {
        const g1 = mkRing(3.4, 0.06, 0xd9a038, Math.PI / 2, 0, 0, 0.76);
        const g2 = mkRing(2.9, 0.045, 0x22d3ee, Math.PI * 0.46, 0.2, 0, 0.80);
        champAura.add(g1, g2); auraSpinners.push([g1, 0, 0, 0.6], [g2, 0, 0, -1.9]);
        const arcs = mkParticles(56, 0x38bdf8, 1.6, 4.2, 0.4, 7.2, 0.30, 0.92, 'rise');
        champAura.add(arcs); auraParts.push(arcs);
      } else if (cid === 'jay_money') {
        const r1 = mkRing(3.3, 0.06, 0xfbbf24, Math.PI / 2, 0, 0, 0.80);
        champAura.add(r1); auraSpinners.push([r1, 0, 0, 0.9]);
        const goldP = mkParticles(52, 0xfde047, 1.5, 4.4, 0.4, 7.8, 0.32, 0.92, 'rise');
        const cashP = mkParticles(34, 0x10b981, 1.6, 4.2, 0.6, 7.4, 0.34, 0.88, 'rise');
        champAura.add(goldP, cashP); auraParts.push(goldP, cashP);
      } else if (cid === 'sprite626') {
        const leaves = mkParticles(50, 0x86efac, 1.2, 4.8, 0.4, 7.2, 0.30, 0.88, 'fall');
        const flies = mkParticles(36, 0xfef08a, 1.2, 4.2, 0.6, 6.4, 0.30, 0.92, 'rise');
        champAura.add(leaves, flies); auraParts.push(leaves, flies);
      } else {
        // King Jan Un: pulsing broadcast signal rings & static sparks!
        const s1 = mkRing(2.8, 0.055, 0xef4444, Math.PI / 2, 0, 0, 0.82);
        const s2 = mkRing(3.5, 0.045, 0x22d3ee, Math.PI / 2, 0, 0, 0.78);
        const s3 = mkRing(4.1, 0.040, 0xfbbf24, Math.PI / 2, 0, 0, 0.70);
        champAura.add(s1, s2, s3);
        auraSpinners.push([s1, 'pulse', 0.0], [s2, 'pulse', 2.1], [s3, 'pulse', 4.2]);
        const sparks = mkParticles(44, 0xec4899, 1.6, 4.4, 0.5, 7.6, 0.28, 0.88, 'rise');
        champAura.add(sparks); auraParts.push(sparks);
      }
      showcaseGroup.add(champAura);
      showcaseGroup.userData.champAura = { group: champAura, spinners: auraSpinners, parts: auraParts };

      scene.add(showcaseGroup);
      showcaseChampId = champDef.id; showcaseRigKey = rigKeyNow; showcaseEnvReady = hasEnvNow;
    }

    for (let i = 0; i < activeMixers.length; i++) activeMixers[i].mixer.update(dt);
    if (showcaseGroup) {
      const rig = showcaseGroup.userData.rig;
      rig.actorPivot.rotation.y = 0.14 + Math.sin(t * 0.55) * 0.46;
      rig.actorPivot.position.y = champDef.id === 'smoke' ? (0.42 + Math.sin(t * 3.4) * 0.18) : 0;
      if (showcaseGroup.userData.runeAura) showcaseGroup.userData.runeAura.rotation.z = t * 0.7;
      if (showcaseGroup.userData.clouds) {
        showcaseGroup.userData.clouds.forEach((cg) => {
          cg.position.x = cg.userData.bx + Math.sin(t * 0.18 + cg.userData.ph) * 3.6;
          cg.position.y = cg.userData.by + Math.cos(t * 0.22 + cg.userData.ph) * 0.55;
        });
      }
      if (showcaseGroup.userData.petals) {
        showcaseGroup.userData.petals.rotation.y = t * 0.08;
        showcaseGroup.userData.petals.position.y = Math.sin(t * 0.8) * 0.35;
      }
      if (showcaseGroup.userData.champAura) {
        const ca = showcaseGroup.userData.champAura;
        ca.spinners.forEach((sp) => {
          const obj = sp[0];
          if (sp[1] === 'orbit') {
            const a = obj.userData.ang + t * sp[2];
            obj.position.set(Math.cos(a) * obj.userData.rad, obj.userData.by + Math.sin(t * 2.2 + obj.userData.ang) * 0.35, Math.sin(a) * obj.userData.rad);
            obj.lookAt(0, obj.position.y, 14);
          } else if (sp[1] === 'pulse') {
            const u = ((t * 0.85 + sp[2]) % 6.283) / 6.283;
            obj.scale.setScalar(0.55 + u * 0.85);
            obj.position.y = 0.35 + u * 4.8;
            obj.material.opacity = (1 - u) * 0.82;
          } else {
            obj.rotation.z += dt * sp[3];
            obj.rotation.y += dt * (sp[2] || 0);
          }
        });
        ca.parts.forEach((pts) => {
          const attr = pts.geometry.attributes.position;
          const u = pts.userData;
          const dir = u.mode === 'fall' ? -1.45 : 1.75;
          const span = u.yMax - u.yMin;
          for (let i = 0; i < attr.count; i++) {
            let py = attr.getY(i) + dir * (0.55 + u.seeds[i] * 0.9) * dt;
            if (py > u.yMax) py -= span;
            if (py < u.yMin) py += span;
            attr.setY(i, py);
          }
          attr.needsUpdate = true;
          pts.rotation.y = t * (u.mode === 'fall' ? 0.16 : 0.36);
        });
      }
      showcaseRim.visible = true;
      showcaseRim.color.set((champDef.uiTheme && champDef.uiTheme.primary) || champDef.accent || '#38bdf8');
      if (Math.abs(camera.fov - 38) > 0.1) { camera.fov = 38; camera.updateProjectionMatrix(); }
      sun.position.set(14, 28, 22);
      sun.target.position.set(0, 1.8, 0);
      sun.target.updateMatrixWorld();
      camera.position.set(0.0, 4.95, 25.4);
      camera.lookAt(0.0, 3.85, 0);
      skyDome.position.copy(camera.position);
      renderer.shadowMap.needsUpdate = true;
      renderScene();
    }
  }

  return { resetMatch, renderFrame, renderShowcase, setShowcaseAnim, screenToWorld, worldToScreen };
})();
