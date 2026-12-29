import * as THREE from 'three';
import { createBotWToonMat, convertGltfToBotWToon, getPainterlyToonGradient } from './ps2Textures.js?v=94';

// 2027 Next-Gen Environment Engine for SHIESTY — Sovereign's Reach
// - Unified 4-layer PolyHaven 1K PBR splat-mapped displaced 3D terrain (carved river canyon + foothills!)
// - Real Quaternius CC0 stylized branched trees (CommonTree, Pine, Birch, Autumn) & real medieval architecture
// - Real PolyHaven 1K photogrammetric cliff rocks, mossy boulders, shrubs & medieval props
// - Volumetric golden-hour sunbeam shafts drifting over lanes and river valley!

const ENV_GLB_BASE = '/models/env_2027/';
const PH_GLB_BASE = '/models/ph/';
const BOTW_ENV_BASE = '/models/botw_env/';

const envGlbCache = new Map();
const envGlbLoading = new Set();

export function loadEnvAsset(gltfLoader, key, isPH = false, onReady = null) {
  if (envGlbCache.has(key)) {
    if (onReady) onReady(envGlbCache.get(key));
    return;
  }
  if (envGlbLoading.has(key)) return;
  envGlbLoading.add(key);
  const url = key.startsWith('botw_')
    ? `${BOTW_ENV_BASE}${key}?v=94`
    : (isPH ? `${PH_GLB_BASE}${key}/model.gltf?v=94` : `${ENV_GLB_BASE}${key}?v=94`);
  gltfLoader.load(
    url,
    (gltf) => {
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const entry = { scene: gltf.scene, size, center, minY: box.min.y, height: Math.max(0.05, size.y), key, isPH };
      envGlbCache.set(key, entry);
      envGlbLoading.delete(key);
      if (onReady) onReady(entry);
    },
    undefined,
    () => { envGlbLoading.delete(key); }
  );
}

export function getEnvAsset(key) {
  return envGlbCache.get(key) || null;
}

// Preload all core 2027 trees, bushes, rocks, village buildings & citadel modules + cohesive BotW GLBs
export const CORE_ENV_KEYS = [
  ['botw_river_bridge.glb', false],
  ['botw_tower.glb', false],
  ['botw_golem_tower.glb', false],
  ['botw_tree_broadleaf.glb', false],
  ['botw_tree_pine.glb', false],
  ['botw_boulder.glb', false],
  ['botw_base_fountain.glb', false],
  ['botw_nexus.glb', false],
  ['botw_base_gate.glb', false],
  ['botw_base_gate_red.glb', false],
  ['botw_teleport_shrine.glb', false],
  ['botw_base_wall.glb', false],
  ['botw_guardian_statue.glb', false],
  ['botw_shrine_lantern.glb', false],
  ['botw_fallen_log.glb', false],
  ['botw_supply_crate.glb', false],
  ['botw_fern_cluster.glb', false],
  ['nature_pack__CommonTree_1.glb', false],
  ['nature_pack__CommonTree_2.glb', false],
  ['nature_pack__CommonTree_Autumn_1.glb', false],
  ['nature_pack__PineTree_1.glb', false],
  ['nature_pack__PineTree_2.glb', false],
  ['nature_pack__BirchTree_1.glb', false],
  ['nature_pack__BirchTree_Autumn_1.glb', false],
  ['nature_pack__Bush_1.glb', false],
  ['nature_pack__BushBerries_1.glb', false],
  ['nature_pack__Rock_Moss_1.glb', false],
  ['medieval_village_pack__House_1.glb', false],
  ['medieval_village_pack__House_2.glb', false],
  ['medieval_village_pack__Inn.glb', false],
  ['medieval_village_pack__Blacksmith.glb', false],
  ['medieval_village_pack__Bell_Tower.glb', false],
  ['medieval_village_pack__Gazebo.glb', false],
  ['medieval_village_pack__Well.glb', false],
  ['medieval_village_pack__Cart.glb', false],
  ['real_time_strategy_pack__WatchTower_SecondAge_Level3.glb', false],
  ['modular_dungeon_1__Arch.glb', false],
  ['modular_dungeon_1__Column.glb', false],
  ['modular_dungeon_1__Banner.glb', false]
];

export function preloadAll2027Assets(gltfLoader, onAnyReady) {
  CORE_ENV_KEYS.forEach(([k, isPH]) => loadEnvAsset(gltfLoader, k, isPH, onAnyReady));
}

// Helper: clone a loaded GLB/GLTF cleanly grounded at y=0, scaled to targetH, with PBR sheen upgrade
export function placeEnvModel(entry, x, y, z, targetH, rotY = 0, opts = {}) {
  if (!entry) return null;
  const g = new THREE.Group();
  const model = entry.scene.clone(true);
  const sc = targetH / Math.max(0.05, entry.height);
  model.position.set(-entry.center.x, -entry.minY, -entry.center.z);
  g.add(model);
  const sx = opts.sx || 1.0, sy = opts.sy || 1.0, sz = opts.sz || 1.0;
  g.scale.set(sc * sx, sc * sy, sc * sz);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  if (opts.stoneMat) {
    g.traverse((c) => {
      if (!c.isMesh) return;
      c.castShadow = opts.castShadow !== false;
      c.receiveShadow = opts.receiveShadow !== false;
      c.material = opts.stoneMat;
    });
  } else if (opts.rawPBR) {
    g.traverse((c) => {
      if (!c.isMesh) return;
      c.castShadow = opts.castShadow !== false;
      c.receiveShadow = opts.receiveShadow !== false;
      if (c.material) {
        const m = opts.tint || opts.rough !== undefined || opts.metal !== undefined ? c.material.clone() : c.material;
        if (opts.tint && 'color' in m) m.color.lerp(new THREE.Color(opts.tint), opts.tintAmt ?? 0.45);
        if (opts.rough !== undefined && 'roughness' in m) m.roughness = opts.rough;
        if (opts.metal !== undefined && 'metalness' in m) m.metalness = opts.metal;
        if ('envMapIntensity' in m) m.envMapIntensity = opts.envMapIntensity ?? 0.72;
        if (m.map) m.map.anisotropy = 4;
        c.material = m;
      }
    });
  } else {
    convertGltfToBotWToon(model, {
      tint: opts.tint,
      tintAmt: opts.tintAmt ?? 0.0,
      rim: opts.rim !== false,
      rimColor: opts.rimColor ?? 0xb8e8ff,
      rimStrength: opts.rimStrength ?? 0.16,
      rimPower: opts.rimPower ?? 3.0,
      specStrength: opts.specStrength ?? 0.10,
      inkEdge: opts.inkEdge !== false,
      castShadow: opts.castShadow !== false,
      receiveShadow: opts.receiveShadow !== false
    });
  }
  return g;
}

// Extract normalized mesh+material sub-parts for ultra-fast GPU InstancedMesh forest rendering!
export function buildInstancedAssetGroup(entry, spots, opts = {}) {
  if (!entry || !spots.length) return null;
  const grp = new THREE.Group();
  const scBase = (opts.targetH || 10.5) / Math.max(0.05, entry.height);
  entry.scene.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(entry.scene.matrixWorld).invert();
  const parts = [];
  entry.scene.traverse((c) => {
    if (!c.isMesh || !c.geometry) return;
    const localM = new THREE.Matrix4().multiplyMatrices(rootInv, c.matrixWorld);
    parts.push({ geo: c.geometry, mat: c.material, localM });
  });
  if (!parts.length) return null;

  const dummy = new THREE.Object3D();
  const partM = new THREE.Matrix4();
  const instM = new THREE.Matrix4();
  const col = new THREE.Color();

  parts.forEach(({ geo, mat }) => {
    let m;
    if (opts.botwFoliage) {
      m = createBotWToonMat({
        color: mat && mat.color ? mat.color.getHex() : 0x4f9f34,
        map: (mat && mat.map) || null,
        rim: true,
        rimColor: 0xccf48c,
        rimStrength: 0.14,
        rimPower: 3.2,
        specStrength: 0.0,
        inkEdge: false,
        vertGrad: true,
        gradMinY: entry.minY,
        gradSpanY: Math.max(0.8, entry.height),
        windSway: opts.windSway !== undefined ? Boolean(opts.windSway) : true,
        side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
      });
    } else {
      const hasVC = Boolean(geo && geo.attributes && geo.attributes.color);
      m = createBotWToonMat({
        color: mat && mat.color ? mat.color.getHex() : 0xa99e87,
        map: (mat && mat.map) || null,
        vertexColors: hasVC,
        rim: true,
        rimColor: opts.rimColor ?? 0xcce8ff,
        rimStrength: opts.rimStrength ?? 0.14,
        rimPower: 3.1,
        specStrength: opts.specStrength ?? 0.08,
        inkEdge: false,
        windSway: Boolean(opts.windSway),
        side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
      });
    }

    const im = new THREE.InstancedMesh(geo, m, spots.length);
    im.castShadow = opts.castShadow !== false;
    im.receiveShadow = opts.receiveShadow !== false;

    const localObj = parts.find((p) => p.geo === geo)?.localM;
    spots.forEach((sp, i) => {
      const s = scBase * (sp.s || 1.0);
      dummy.position.set(sp.x, sp.y || 0, sp.z);
      dummy.rotation.set(sp.rx || 0, sp.ry !== undefined ? sp.ry : (i * 2.399), sp.rz || 0);
      dummy.scale.set(s * (sp.sx || 1.0), s * (sp.sy || 1.0), s * (sp.sz || 1.0));
      dummy.updateMatrix();
      partM.makeTranslation(-entry.center.x, -entry.minY, -entry.center.z);
      if (localObj) partM.multiply(localObj);
      instM.multiplyMatrices(dummy.matrix, partM);
      im.setMatrixAt(i, instM);
      if (opts.tintFn) {
        opts.tintFn(sp, i, col);
        im.setColorAt(i, col);
      }
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    grp.add(im);
    if (!grp.userData._instMeshes) grp.userData._instMeshes = [];
    grp.userData._instMeshes.push({ mesh: im, localM: localObj || null, scBase, center: entry.center, minY: entry.minY });
  });
  return grp;
}

// Helper: distance from (px, pz) to closest polyline segment
function distToSeg(px, pz, x1, z1, x2, z2) {
  const vx = x2 - x1, vz = z2 - z1;
  const l2 = vx * vx + vz * vz;
  if (l2 < 1e-4) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / l2));
  return Math.hypot(px - (x1 + t * vx), pz - (z1 + t * vz));
}

// Shared sinuous river centerline in 3D meters (matches MobaEngine.riverCenterX 1:1!)
export function riverCenterX(wz, W) {
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mask = sm(14, 34, Math.abs(wz - 56)) * sm(14, 34, Math.abs(wz - 304))
             * sm(20, 42, Math.abs(wz - 114)) * sm(20, 42, Math.abs(wz - 248));
  return W * 0.5 + (Math.sin(wz * 0.017) * 5.2 + Math.cos(wz * 0.031) * 2.4) * mask;
}

// Smooth organic rounded 3D hill height field for ALL 14 WALLS (zero pill-cake flat ExtrudeGeometry walls!)
export function sampleHillHeight(wx, wz, WALLS, SCALE = 0.1) {
  if (!WALLS || !WALLS.length) return 0;
  let maxY = 0;
  for (let i = 0; i < WALLS.length; i++) {
    const w = WALLS[i];
    const hw = (w.w * SCALE) * 0.5;
    const hh = (w.h * SCALE) * 0.5;
    const cx = w.x * SCALE + hw;
    const cz = w.y * SCALE + hh;
    const nx = (wx - cx) / Math.max(1.0, hw + 5.8);
    const nz = (wz - cz) / Math.max(1.0, hh + 5.8);
    const r = Math.hypot(nx, nz);
    if (r >= 1.18) continue;
    // Slight organic ridge wobble on flanks while keeping summit plateau cleanly flat at y = 5.6m!
    const wobble = (Math.sin(wx * 0.18 + wz * 0.13 + i * 1.7) * 0.045 + Math.cos(wz * 0.21 - wx * 0.11 + i) * 0.032) * Math.min(1, r);
    const re = r + wobble;
    if (re >= 1.0) continue;
    // Flat playable hilltop summit up to re <= 0.54, sweeping organic rocky flank down to 0 at re = 1.0
    const t = Math.max(0, Math.min(1, (1.0 - re) / 0.46));
    const s = t * t * (3 - 2 * t);
    const y = s * 5.62;
    if (y > maxY) maxY = y;
  }
  return maxY;
}

// Build ONE seamless 4-layer PolyHaven 1K PBR splat-mapped displaced 3D terrain mesh!
export function createUnifiedPBRTerrain(W, H, TOP_Y, BOT_Y, SCALE, JUNGLE_TRAILS, timeUniform, WALLS = []) {
  const padX = 160, padZ = 140;
  const tW = W + padX * 2, tH = H + padZ * 2;
  const topZ = TOP_Y * SCALE, botZ = BOT_Y * SCALE;

  const trailSegs = [];
  (JUNGLE_TRAILS || []).forEach((tr) => {
    const pts = tr.pts || [];
    const tw = (tr.w || 90) * SCALE * 0.56;
    for (let i = 0; i < pts.length - 1; i++) {
      trailSegs.push([pts[i][0] * SCALE, pts[i][1] * SCALE, pts[i + 1][0] * SCALE, pts[i + 1][1] * SCALE, tw]);
    }
  });

  // 1. High-Res Displaced 3D Terrain Geometry (carved sinuous river + 14 sculpted organic hills + rolling foothills!)
  const segX = 220, segZ = 136;
  const geo = new THREE.PlaneGeometry(tW, tH, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = lx + W * 0.5;
    const wz = lz + H * 0.5;
    let y = 0.0;

    // Gentle sunken sinuous river canyon matching MobaEngine.riverCenterX 1:1!
    const rivCX = riverCenterX(wz, W);
    const dxRiv = Math.abs(wx - rivCX);
    const inLaneBridge = Math.abs(wz - topZ) < 15.5 || Math.abs(wz - botZ) < 15.5;
    if (dxRiv < 22.0 && wz > -20 && wz < H + 20) {
      const riverDip = Math.max(0, 1.0 - Math.max(0, dxRiv - 8.5) / 13.5);
      const s = riverDip * riverDip * (3 - 2 * riverDip);
      y -= s * (inLaneBridge ? 1.85 : 2.35);
    }

    // ALL 14 WALLS sculpted smoothly into real rounded 3D hills (flat summit y = 5.62m!)
    const hillY = sampleHillHeight(wx, wz, WALLS, SCALE);
    if (hillY > 0.001) y = Math.max(y, hillY);

    // Subtle organic meadow undulation outside playable borders & rolling distant horizon foothills
    const outX = Math.max(0, Math.max(-wx, wx - W));
    const outZ = Math.max(0, Math.max(-wz, wz - H));
    const outD = Math.hypot(outX, outZ);
    if (outD > 2.0) {
      const hill = Math.min(1.0, (outD - 2.0) / 56.0);
      const n = Math.sin(wx * 0.025) * Math.cos(wz * 0.029) * 0.5 + Math.sin(wx * 0.055 - wz * 0.041) * 0.35 + 0.55;
      y += hill * hill * (14.0 + n * 24.0);
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  // 2. Two OPAQUE 1024x640 RGB Splatmaps (alpha=255 ALWAYS so WebGL never premultiplies R/G/B to zero!):
  //    uSplat: R = Weathered Cobblestones (Top/Bot lanes + Base plazas) | G = Warm Forest Earth Trails | B = Sandy Riverbank & Bed
  //    uBiome: R = Golden-Amber Highland Biome (East/Red side of river)
  const sw = 1024, sh = 640;
  const sc = document.createElement('canvas');
  sc.width = sw; sc.height = sh;
  const sctx = sc.getContext('2d');
  const img = sctx.createImageData(sw, sh);
  const data = img.data;

  const bc = document.createElement('canvas');
  bc.width = sw; bc.height = sh;
  const bctx = bc.getContext('2d');
  const bimg = bctx.createImageData(sw, sh);
  const bdata = bimg.data;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / Math.max(1e-4, e1 - e0)); return t * t * (3 - 2 * t); };

  for (let py = 0; py < sh; py++) {
    const wz = (py / (sh - 1)) * tH - padZ;
    for (let px = 0; px < sw; px++) {
      const wx = (px / (sw - 1)) * tW - padX;
      const nEdge = Math.sin(wx * 0.14 + wz * 0.11) * 1.4 + Math.cos(wx * 0.27 - wz * 0.19) * 0.8;

      // R: Carved weathered flagstone lanes & base courtyards
      const dTop = Math.abs(wz - topZ);
      const dBot = Math.abs(wz - botZ);
      let r = 0;
      if (wx > 32 && wx < W - 32) {
        r = Math.max(r, 1.0 - smooth(9.6, 13.4, dTop + nEdge * 0.50));
        r = Math.max(r, 1.0 - smooth(9.6, 13.4, dBot + nEdge * 0.50));
      }
      // Blue & Red Base Plazas
      if (wz > 36 && wz < H - 36) {
        r = Math.max(r, 1.0 - smooth(54, 70, wx + nEdge));
        r = Math.max(r, 1.0 - smooth(54, 70, (W - wx) + nEdge));
      }

      // G: Warm Forest Earth Jungle Trails
      let g = 0;
      let minTD = 999;
      for (let ti = 0; ti < trailSegs.length; ti++) {
        const ts = trailSegs[ti];
        const d = distToSeg(wx, wz, ts[0], ts[1], ts[2], ts[3]) - ts[4];
        if (d < minTD) minTD = d;
      }
      if (minTD < 7.5) {
        g = Math.max(g, 1.0 - smooth(-1.2, 5.2, minTD + nEdge * 0.85));
      }

      // B: Sinuous Riverbank Sand & Sunken Canyon Bed
      const dxR = Math.abs(wx - riverCenterX(wz, W));
      const b = 1.0 - smooth(12.2, 23.5, dxR + nEdge * 1.2);

      // uBiome.R: Golden Highland / Autumn Dire Biome (east of river with soft organic border!)
      const a = smooth(riverCenterX(wz, W) - 12, riverCenterX(wz, W) + 34, wx + nEdge * 4.5);

      const idx = (py * sw + px) * 4;
      data[idx] = Math.round(clamp01(r) * 255);
      data[idx + 1] = Math.round(clamp01(g * (1 - r * 0.85)) * 255);
      data[idx + 2] = Math.round(clamp01(b * (1 - r * 0.65)) * 255);
      data[idx + 3] = 255;

      bdata[idx] = Math.round(clamp01(a) * 255);
      bdata[idx + 1] = 0;
      bdata[idx + 2] = 0;
      bdata[idx + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  const splatTex = new THREE.CanvasTexture(sc);
  splatTex.wrapS = THREE.ClampToEdgeWrapping;
  splatTex.wrapT = THREE.ClampToEdgeWrapping;
  splatTex.magFilter = THREE.LinearFilter;
  splatTex.minFilter = THREE.LinearFilter;
  splatTex.premultiplyAlpha = false;
  splatTex.needsUpdate = true;

  const biomeTex = new THREE.CanvasTexture(bc);
  biomeTex.wrapS = THREE.ClampToEdgeWrapping;
  biomeTex.wrapT = THREE.ClampToEdgeWrapping;
  biomeTex.magFilter = THREE.LinearFilter;
  biomeTex.minFilter = THREE.LinearFilter;
  biomeTex.premultiplyAlpha = false;
  biomeTex.needsUpdate = true;

  // 3. Load 5 Seamless 1024x1024 Hand-Painted Summoner's Rift x Deadlock Terrain Textures!
  const _tl = (typeof window !== 'undefined' && typeof Image !== 'undefined') ? new THREE.TextureLoader() : null;
  const _loadSR = (file, fallbackHex) => {
    if (!_tl) {
      const fb = new THREE.DataTexture(new Uint8Array([
        (fallbackHex >> 16) & 255, (fallbackHex >> 8) & 255, fallbackHex & 255, 255
      ]), 1, 1, THREE.RGBAFormat);
      fb.colorSpace = THREE.SRGBColorSpace; fb.needsUpdate = true;
      return fb;
    }
    const t = _tl.load(`/assets/textures/env/${file}?v=94`);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  const texMeadowBlue = _loadSR('sr_meadow_blue.jpg', 0x48783c);
  const texMeadowRed  = _loadSR('sr_meadow_red.jpg', 0x625a48);
  const texFlagstone  = _loadSR('sr_lane_flagstone.jpg', 0xaba698);
  const texTrail      = _loadSR('sr_jungle_trail.jpg', 0x7c6a50);
  const texCliff      = _loadSR('sr_cliff_slate.jpg', 0x626a74);

  // 4. Unified Summoner's Rift x Deadlock Hand-Painted Wrapped-Lighting Terrain Shader!
  const mat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    gradientMap: getPainterlyToonGradient()
  });

  mat.customProgramCacheKey = () => 'shiesty_sr_terrain_v94';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplat = { value: splatTex };
    shader.uniforms.uBiome = { value: biomeTex };
    shader.uniforms.uTexBlue = { value: texMeadowBlue };
    shader.uniforms.uTexRed = { value: texMeadowRed };
    shader.uniforms.uTexRoad = { value: texFlagstone };
    shader.uniforms.uTexTrail = { value: texTrail };
    shader.uniforms.uTexCliff = { value: texCliff };
    shader.uniforms.uInvArenaSize = { value: new THREE.Vector2(1.0 / Math.max(1.0, W), 1.0 / Math.max(1.0, H)) };
    shader.uniforms.uLaneZ = { value: new THREE.Vector2(topZ, botZ) };
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uFogCol = { value: new THREE.Color(0x9acdf2) };

    shader.vertexShader = 'varying vec3 vTWPos;\nvarying vec2 vTSplatUv;\nvarying vec3 vTWNormal;\n' + shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
       vTWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
       vTWNormal = normalize(mat3(modelMatrix) * objectNormal);
       vTSplatUv = uv;`
    );

    shader.fragmentShader = `
      uniform sampler2D uSplat;
      uniform sampler2D uBiome;
      uniform sampler2D uTexBlue;
      uniform sampler2D uTexRed;
      uniform sampler2D uTexRoad;
      uniform sampler2D uTexTrail;
      uniform sampler2D uTexCliff;
      uniform vec2 uInvArenaSize;
      uniform vec2 uLaneZ;
      uniform float uTime;
      uniform vec3 uFogCol;
      varying vec3 vTWPos;
      varying vec2 vTSplatUv;
      varying vec3 vTWNormal;

      // Trig-free hash (zero sin() GPU ALU!)
      float _bwHash(vec2 p) {
        p = fract(p * vec2(0.1031, 0.1030));
        p += dot(p, p.yx + 33.33);
        return fract((p.x + p.y) * p.x);
      }
      float _bwNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(_bwHash(i), _bwHash(i + vec2(1.0, 0.0)), u.x),
          mix(_bwHash(i + vec2(0.0, 1.0)), _bwHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      const mat2 _SR_R2 = mat2(0.80, -0.60, 0.60, 0.80);
      vec3 _srSampleNoTile(sampler2D tex, vec2 wp, float sc1, float sc2) {
        vec3 c1 = texture2D(tex, wp * sc1).rgb;
        vec3 c2 = texture2D(tex, _SR_R2 * (wp * sc2) + vec2(0.37, 0.71)).rgb;
        return mix(c1, c2, 0.30);
      }
    ` + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 _sp = texture2D(uSplat, vTSplatUv).rgb;
      float _bm = texture2D(uBiome, vTSplatUv).r;
      vec2 _wp = vTWPos.xz;

      // Real 1024x1024 hand-painted meadows — v=90 milestone lean ALU (zero pow(), fast dry meadows & river edges!)
      float _slope = clamp(1.0 - abs(vTWNormal.y), 0.0, 1.0);
      float _rockMask = (_slope > 0.078) ? smoothstep(0.08, 0.30, _slope) : 0.0;
      bool _pureLane = (_sp.r > 0.94 && _rockMask < 0.004 && _sp.g < 0.004 && _sp.b < 0.004);
      vec3 _col;
      if (_pureLane) {
        // ULTRA-FAST Top Lane / Base Plaza core: 3 total fetches (uSplat, uBiome, uTexRoad), 0 noise hashes, 0 vig/cliff/trail ops!
        vec3 _biomeBase = mix(vec3(0.29, 0.40, 0.25), vec3(0.36, 0.34, 0.26), _bm);
        vec3 _cRoad = texture2D(uTexRoad, _wp * 0.050).rgb;
        float _roadLum = dot(_cRoad, vec3(0.333));
        _cRoad = mix(vec3(_roadLum), _cRoad, 1.08) * mix(0.94, 1.08, smoothstep(0.28, 0.74, _roadLum));
        vec3 _cRoadEarth = _cRoad * 0.92 + vec3(0.0448, 0.03944, 0.03048);
        float _dLane = min(abs(_wp.y - uLaneZ.x), abs(_wp.y - uLaneZ.y));
        float _wornCenter = 1.0 - smoothstep(1.4, 9.2, _dLane);
        float _laneShoulder = smoothstep(7.2, 11.4, _dLane);
        _cRoad = mix(_cRoadEarth, _cRoad * vec3(1.08, 1.04, 0.95), _wornCenter * 0.68);
        _cRoad = mix(_cRoad, _cRoad * vec3(0.84, 0.92, 0.86), _laneShoulder * 0.28);
        _cRoad *= mix(vec3(0.97, 0.98, 0.93), vec3(1.02, 0.95, 0.89), _bm * 0.52);
        _col = mix(_biomeBase, _cRoad, 0.88);
      } else {
        bool _laneShoulderZone = (_sp.r > 0.50);
        bool _skipMicro = (_laneShoulderZone && _sp.g < 0.004 && _sp.b < 0.004);
        float _nMacro = _bwNoise(_wp * 0.015);
        float _nMicro = _skipMicro ? 0.5 : _bwNoise(_wp * 0.145 + vec2(3.7, 9.1));
        float _microPop = _skipMicro ? 1.0 : mix(0.93, 1.07, smoothstep(0.22, 0.78, _nMicro));
        float _hillLift = (vTWPos.y > 1.2) ? smoothstep(1.2, 5.5, vTWPos.y) : 0.0;
        float _nGust = 0.5 + 0.5 * sin(_wp.x * 0.036 + _wp.y * 0.022 - uTime * 0.55 + _nMacro * 3.1);
        float _sunMask = clamp(smoothstep(0.24, 0.78, _nMacro) * 0.76 + _hillLift * 0.34 + _nGust * 0.20, 0.0, 1.0);
        float _bSunWave = _nGust * (0.45 + 0.55 * _hillLift);

        vec3 _cBlueTex = vec3(0.0);
        vec3 _cRedTex = vec3(0.0);
        if (_bm < 0.985) {
          _cBlueTex = _laneShoulderZone ? texture2D(uTexBlue, _wp * 0.024).rgb : _srSampleNoTile(uTexBlue, _wp, 0.024, 0.012);
          _cBlueTex *= _microPop * mix(vec3(0.80, 0.90, 1.02), vec3(1.18, 1.15, 0.84), _sunMask);
          _cBlueTex += vec3(0.035, 0.045, 0.012) * _bSunWave;
        }
        if (_bm > 0.015) {
          _cRedTex = _laneShoulderZone ? texture2D(uTexRed, _wp * 0.024).rgb : _srSampleNoTile(uTexRed, _wp, 0.024, 0.012);
          _cRedTex *= _microPop * mix(vec3(0.84, 0.87, 0.99), vec3(1.20, 1.08, 0.85), _sunMask);
          _cRedTex += vec3(0.038, 0.026, 0.008) * _bSunWave;
        }
        vec3 _biomeBase = (_bm < 0.015) ? _cBlueTex : ((_bm > 0.985) ? _cRedTex : mix(_cBlueTex, _cRedTex, _bm * 0.94));

        _col = _biomeBase;
        vec3 _cEarth = vec3(0.50, 0.44, 0.34) * _microPop;
        if (_sp.g > 0.004 || _sp.b > 0.004) {
          _cEarth = _srSampleNoTile(uTexTrail, _wp, 0.036, 0.019) * mix(0.94, 1.07, smoothstep(0.24, 0.76, _nMicro));
        } else if (_sp.r > 0.004 && !_laneShoulderZone) {
          _cEarth = texture2D(uTexTrail, _wp * 0.036).rgb * _microPop;
        }
        if (_sp.b > 0.004) {
          vec3 _cBank = mix(vec3(0.56, 0.52, 0.42), vec3(0.71, 0.65, 0.51), _nMacro);
          _cBank = mix(_cBank, _cEarth * 1.08, 0.35);
          _col = mix(_col, _cBank, smoothstep(0.10, 0.74, _sp.b));
        }
        if (_sp.g > 0.004) {
          _col = mix(_col, _cEarth, smoothstep(0.12, 0.72, _sp.g));
        }

        float _roadEdge = 0.0;
        if (_sp.r > 0.004) {
          _roadEdge = smoothstep(0.08, 0.56, _sp.r);
          vec3 _cRoad = texture2D(uTexRoad, _wp * 0.050).rgb;
          float _roadLum = dot(_cRoad, vec3(0.333));
          _cRoad = mix(vec3(_roadLum), _cRoad, 1.08) * mix(0.94, 1.08, smoothstep(0.28, 0.74, _roadLum));
          vec3 _cRoadEarth = mix(_cRoad, _cEarth * 1.12, 0.24);
          float _dLane = min(abs(_wp.y - uLaneZ.x), abs(_wp.y - uLaneZ.y));
          float _wornCenter = 1.0 - smoothstep(1.4, 9.2, _dLane);
          float _laneShoulder = smoothstep(7.2, 11.4, _dLane);
          _cRoad = mix(_cRoadEarth, _cRoad * vec3(1.08, 1.04, 0.95), _wornCenter * 0.68);
          _cRoad = mix(_cRoad, _cRoad * vec3(0.84, 0.92, 0.86), _laneShoulder * 0.28);
          _cRoad *= mix(vec3(0.97, 0.98, 0.93), vec3(1.02, 0.95, 0.89), _bm * 0.52);
          _col = mix(_col, _cRoad, _roadEdge * 0.88);
        }

        if (_rockMask > 0.004) {
          vec2 _cliffUv = vec2((_wp.x + _wp.y * 0.85) * 0.042, vTWPos.y * 0.145);
          vec3 _cCliff = texture2D(uTexCliff, _cliffUv).rgb;
          float _strWave = sin(vTWPos.y * 3.4 + _nMacro * 5.2) * 0.5 + 0.5;
          _cCliff *= mix(vec3(0.73, 0.80, 0.94), vec3(1.16, 1.10, 0.95), smoothstep(0.22, 0.80, _strWave));
          _cCliff *= mix(vec3(0.74, 0.80, 0.94), vec3(1.0), smoothstep(0.15, 1.9, vTWPos.y));
          _cCliff *= mix(vec3(0.98, 1.00, 1.02), vec3(1.08, 0.94, 0.90), _bm * 0.68);
          float _mossRim = smoothstep(3.9, 5.42, vTWPos.y) * smoothstep(0.48, 0.08, _slope);
          _cCliff = mix(_cCliff, _biomeBase * vec3(1.07, 1.11, 0.92), _mossRim * 0.88);
          _col = mix(_col, _cCliff, _rockMask);
        }
        if (_slope > 0.055) {
          float _mossFoot = smoothstep(0.06, 0.22, _slope) * (1.0 - smoothstep(0.6, 2.2, vTWPos.y));
          _col = mix(_col, mix(_biomeBase, vec3(0.28, 0.44, 0.26), 0.32), _mossFoot * 0.38);
        }

        // Summoner's Rift Focal Vignetting (multiply by uInvArenaSize, sqrt-free squared distance!)
        vec2 _dvVig = ((_wp * uInvArenaSize) - 0.5) * vec2(1.72, 1.85);
        float _edgeVig = smoothstep(0.46, 1.64, dot(_dvVig, _dvVig));
        float _focusClear = max(_roadEdge, smoothstep(0.35, 0.85, _sp.b));
        float _deepFlank = clamp((_edgeVig * 0.65 + (1.0 - _focusClear) * 0.24) * (1.0 - _focusClear * 0.82), 0.0, 1.0);
        _col = mix(_col, _col * vec3(0.76, 0.82, 0.92), _deepFlank * 0.42);
      }

      diffuseColor.rgb *= _col;
      `
    ).replace(
      '#include <dithering_fragment>',
      `
      // Soft drifting cumulus cloud shadows (2 trig ops instead of 4!)
      vec2 _cuv = vTWPos.xz * 0.0072 + vec2(-uTime * 0.014, -uTime * 0.006);
      float _cn = sin(_cuv.x * 3.1 + _cuv.y * 1.4) * cos(_cuv.y * 2.5 - _cuv.x * 1.1);
      float _cSh = smoothstep(0.22, 0.66, _cn);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.78, 0.86, 1.04), _cSh * 0.20);

      // Skip inversesqrt() + sun-scatter haze math completely inside playable range (< 175m!)
      vec3 _vToH = vTWPos - cameraPosition;
      float _d2H = dot(_vToH, _vToH);
      if (_d2H > 30625.0) {
        float _invDH = inversesqrt(_d2H + 1e-4);
        float _haze = smoothstep(175.0, 470.0, _d2H * _invDH) * 0.36;
        vec3 _viewDirH = _vToH * _invDH;
        float _sunAlignH = smoothstep(0.10, 0.85, dot(_viewDirH, vec3(0.758, 0.303, 0.579)));
        vec3 _atmosCol = mix(mix(uFogCol, vec3(0.76, 0.87, 0.98), 0.24), vec3(1.00, 0.91, 0.72), _sunAlignH * 0.44);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, _atmosCol, _haze);
      }
      #include <dithering_fragment>
      `
    );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(W * 0.5, 0, H * 0.5);
  mesh.receiveShadow = true;
  return mesh;
}

// Create translucent slanted volumetric golden-hour sunbeam shafts drifting over lanes & river!
export function createVolumetricSunbeams(W, H) {
  const grp = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, 'rgba(255, 236, 178, 0.0)');
  g.addColorStop(0.22, 'rgba(255, 236, 178, 0.22)');
  g.addColorStop(0.68, 'rgba(255, 224, 150, 0.14)');
  g.addColorStop(1.0, 'rgba(255, 220, 140, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  const mask = ctx.createLinearGradient(0, 0, 128, 0);
  mask.addColorStop(0.0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.28, 'rgba(0,0,0,0)');
  mask.addColorStop(0.72, 'rgba(0,0,0,0)');
  mask.addColorStop(1.0, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(c);
  const bMat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0.20,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const geo = new THREE.PlaneGeometry(26, 78);
  const spots = [
    [W * 0.22, 34, H * 0.28], [W * 0.50, 38, H * 0.46],
    [W * 0.36, 36, H * 0.68], [W * 0.72, 36, H * 0.34],
    [W * 0.18, 34, H * 0.72], [W * 0.66, 36, H * 0.72]
  ];
  spots.forEach(([sx, sy, sz], i) => {
    const beam = new THREE.Mesh(geo, bMat);
    beam.position.set(sx, sy, sz);
    beam.rotation.set(-0.22, i * 0.45, -0.46);
    grp.add(beam);
  });
  return grp;
}

// 2027 Custom GLSL River Water Shader — v=92 Lean 2-Tap Warped Ripples + Trig-Free Voronoi Caustics (ZERO pow()!)
export function createRealisticRiverWater(W, H, topZ, botZ, timeUniform) {
  const rW = 36.0;
  const rH = H + 56.0;
  const geo = new THREE.PlaneGeometry(rW, rH, 28, 128);
  geo.rotateX(-Math.PI / 2);
  // Follow the exact sinuous riverCenterX curve so shoreline aligns perfectly with carved riverbed!
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lz = pos.getZ(i);
    const wz = lz + H * 0.5;
    const dxCenter = riverCenterX(wz, W) - W * 0.5;
    pos.setX(i, pos.getX(i) + dxCenter);
  }
  geo.computeVertexNormals();

  const uniforms = {
    uTime: timeUniform,
    uTopZ: { value: topZ },
    uBotZ: { value: botZ },
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
    uDeepCol: { value: new THREE.Color(0x0a3e54) },
    uMidCol: { value: new THREE.Color(0x16748a) },
    uShallowCol: { value: new THREE.Color(0x42b2b6) },
    uSkyCol: { value: new THREE.Color(0x82b8d4) },
    uFoamCol: { value: new THREE.Color(0xe2f2f0) }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWPos;
      varying vec2 vUvW;
      void main() {
        vec3 p = position;
        float w1 = sin(p.z * 0.19 + uTime * 1.45 + p.x * 0.28) * 0.055;
        float w2 = cos(p.z * 0.37 - uTime * 1.15 - p.x * 0.41) * 0.032;
        p.y += w1 + w2;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWPos = wp.xyz;
        vUvW = uv;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uTopZ;
      uniform float uBotZ;
      uniform vec3 uSunDir;
      uniform vec3 uDeepCol;
      uniform vec3 uMidCol;
      uniform vec3 uShallowCol;
      uniform vec3 uSkyCol;
      uniform vec3 uFoamCol;
      varying vec3 vWPos;
      varying vec2 vUvW;

      // Trig-free hashes (ZERO sin() overhead inside Voronoi 3x3 & FBM noise!)
      vec2 hash22(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
      }
      float _whash(vec2 p) {
        p = fract(p * vec2(0.1031, 0.1030));
        p += dot(p, p.yx + 33.33);
        return fract((p.x + p.y) * p.x);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(_whash(i), _whash(i + vec2(1.0, 0.0)), u.x),
          mix(_whash(i + vec2(0.0, 1.0)), _whash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);
      // Fast trig-free cellular Voronoi caustic filaments (ZERO sin() inside 3x3 loop, ZERO polka dots!)
      float voronoiCaustic(vec2 p) {
        vec2 n = floor(p);
        vec2 f = fract(p);
        float md1 = 8.0;
        float md2 = 8.0;
        float tw = uTime * 0.135;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash22(n + g);
            // Smooth triangle wave replaces 18 sin() calls per pixel!
            o = 0.10 + 0.80 * abs(fract(o + tw) * 2.0 - 1.0);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < md1) { md2 = md1; md1 = d; }
            else if (d < md2) { md2 = d; }
          }
        }
        return smoothstep(0.24, 0.015, (md2 - md1) / (md1 + md2 + 0.16));
      }

      // Lean v=87 2-tap warped ripple height (drops waveHeight x3 from 9 -> 6 vnoise calls!)
      float waveHeightWarped(vec2 p, vec2 q) {
        float h1 = vnoise(p * 0.24 + q * 1.45 + vec2(0.0, uTime * 0.42));
        float h2 = vnoise(ROT * p * 0.46 - q * 0.85 + vec2(uTime * 0.18, -uTime * 0.34));
        return h1 * 0.64 + h2 * 0.36;
      }

      void main() {
        vec2 p = vWPos.xz;
        // Compute domain-warp ONCE & reuse for nShore + foamBreak + wakeWave!
        vec2 q = vec2(
          vnoise(p * 0.14 + vec2(0.0, uTime * 0.24)),
          vnoise(p * 0.14 + vec2(5.2, -uTime * 0.19))
        );
        float e = 0.40;
        float h0 = waveHeightWarped(p, q);
        float hx = waveHeightWarped(p + vec2(e, 0.0), q);
        float hz = waveHeightWarped(p + vec2(0.0, e), q);
        vec3 N = normalize(vec3((h0 - hx) * 1.92, 1.0, (h0 - hz) * 1.92));
        vec3 V = normalize(cameraPosition - vWPos);

        float edgeDist = abs(vUvW.x - 0.5) * 2.0;
        float nShore = q.x * 0.24;
        float shallow = smoothstep(0.32, 0.94, edgeDist + nShore * 0.35);
        float foamBreak = mix(vnoise(vec2(p.y * 0.42 - uTime * 0.55, p.x * 0.62)), q.y, 0.38);
        // Gate all 5 shoreline foam smoothsteps + sin pulse off center-channel water (edgeDist <= 0.44)!
        float foamEdge = 0.0;
        float foamInner = 0.0;
        if (edgeDist > 0.44) {
          float foamPulse = 0.03 * sin(uTime * 1.8 + p.y * 0.24);
          float shoreD = edgeDist + nShore * 0.45;
          foamEdge = smoothstep(0.73 + foamPulse, 0.94, edgeDist + nShore * 0.65) * smoothstep(0.26, 0.66, foamBreak);
          foamInner = smoothstep(0.61, 0.69, shoreD + foamPulse * 0.5)
                    * (1.0 - smoothstep(0.69, 0.77, shoreD))
                    * smoothstep(0.40, 0.72, foamBreak) * 0.50;
        }

        // Gate bridge wake wave & foam strictly near both lane bridges!
        float _bwMax = max(smoothstep(17.5, 9.0, abs(vWPos.z - uTopZ)), smoothstep(17.5, 9.0, abs(vWPos.z - uBotZ)));
        float bridgeFoam = 0.0;
        if (_bwMax > 0.004) {
          float wakeWave = 0.5 + 0.5 * sin(p.y * 0.72 - uTime * 2.2 + q.x * 3.0);
          bridgeFoam = _bwMax * smoothstep(0.36, 0.76, foamBreak * 0.65 + wakeWave * 0.35) * 0.74;
        }

        vec3 baseCol = mix(uDeepCol, uMidCol, smoothstep(0.26, 0.74, h0));
        if (shallow < 0.98) {
          float curStreak = smoothstep(0.56, 0.86, foamBreak * 0.5 + (0.5 + 0.5 * sin(p.x * 0.95 + q.y * 2.4 - uTime * 0.55)) * 0.5) * (1.0 - shallow) * 0.17;
          baseCol += vec3(0.08, 0.22, 0.27) * curStreak;
        }
        baseCol = mix(baseCol, uShallowCol, shallow * 0.84);
        float totalFoam = clamp(foamEdge * 0.88 + foamInner + bridgeFoam, 0.0, 0.93);
        vec3 col = baseCol;
        if (totalFoam < 0.90) {
          // ZERO GLSL pow() — exact cubic Schlick Fresnel (skipped inside opaque wake foam!)
          float _f1 = 1.0 - max(dot(N, V), 0.0);
          float fres = _f1 * _f1 * _f1;
          const vec3 _WARM_GOLD = vec3(1.00, 0.91, 0.72);
          vec3 skyGlintCol = mix(uSkyCol, _WARM_GOLD, 0.28 * fres);
          col = mix(baseCol, skyGlintCol, clamp(fres * 0.68, 0.0, 0.76));

          // 1 crisp Voronoi caustic pass + 1 ultra-lean analytic counter-filament (ZERO pow()!)
          float cA = voronoiCaustic(p * 0.32 + vec2(0.0, uTime * 0.18) + q * 0.35);
          float cW = abs(sin((p.x * 0.42 + p.y * 0.34 - uTime * 0.55) + q.y * 3.2));
          float _cw1 = 1.0 - cW;
          float _cw2 = _cw1 * _cw1;
          float cB = _cw2 * _cw2 * 0.55;
          float caust = clamp(cA * 0.72 + cB, 0.0, 1.0);
          if (caust > 0.01) {
            float cShimmer = 0.86 + 0.14 * sin(uTime * 2.1 + p.y * 0.18 + p.x * 0.14);
            col += vec3(0.38, 0.74, 0.76) * caust * cShimmer * (0.19 + shallow * 0.26);
          }

          // Crisp golden-hour sun glints gated at ndh > 0.55 (0.55^28 < 5e-8 — skips 9 mults on ~85% of water!)
          vec3 H = normalize(uSunDir + V);
          float ndh = max(dot(N, H), 0.0);
          if (ndh > 0.55) {
            float _s2 = ndh * ndh;
            float _s4 = _s2 * _s2;
            float _s8 = _s4 * _s4;
            float _s16 = _s8 * _s8;
            float _s32 = _s16 * _s16;
            float _s64 = _s32 * _s32;
            float specSharp = _s64 * _s32;
            float specBroad = _s16 * _s8 * _s4;
            float sparkle = _s64 * _s64 * _s64 * smoothstep(0.50, 0.86, foamBreak) * (0.50 + shallow * 0.50);
            col += _WARM_GOLD * (specSharp * 0.46 + specBroad * 0.16 + sparkle * 0.44);
          }
        }
        col = mix(col, uFoamCol, totalFoam);
        col = clamp(col, 0.0, 0.96);

        float alpha = mix(0.88, 0.24, smoothstep(0.82, 1.0, edgeDist));
        gl_FragColor = vec4(col, clamp(alpha + totalFoam * 0.35, 0.0, 0.96));
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(W * 0.5, -0.26, H * 0.5);
  mesh.renderOrder = 1;
  return mesh;
}
