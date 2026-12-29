import * as THREE from 'three';

// Pass 6 Refined OSRS / PS2 NearestFilter Texture Synthesizer
// - Higher-resolution 256x256 lush organic meadow grass, brighter twilight Dire slate,
//   silky rippled water caustics, dedicated bridge flagstones, sandy shore, timber dock planks,
//   mossy granite boulders (no brick-textured rocks!), and 128x128 crisp pixel-art champion faces & armor!

function canCanvas() {
  try {
    if (typeof document === 'undefined' || !document.createElement) return false;
    const c = document.createElement('canvas');
    return Boolean(c && typeof c.getContext === 'function' && c.getContext('2d'));
  } catch (_) {
    return false;
  }
}

function hash(x, y, s = 0) {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

function makePixelCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function canBrowserLoad() {
  return typeof window !== 'undefined' && typeof Image !== 'undefined';
}

function makeSmoothCanvas(w, h, drawFn, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const texLoader = canBrowserLoad() ? new THREE.TextureLoader() : null;
function loadPBR(path, repeatX = 1, repeatY = 1, isColor = true) {
  if (!texLoader) return null;
  const t = texLoader.load(path);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

export const botwTimeUniform = { value: 0 };

let cachedToonGrad = null;
let cachedPainterlyGrad = null;
export function getBotWToonGradient() {
  if (cachedToonGrad) return cachedToonGrad;
  // v=86 Enriched warm BotW 4-band cel ramp: airy sky-bounce shadow -> slate bridge -> warm midtone -> golden sunlit cream
  const data = new Uint8Array([
    118, 134, 186, 255,
    166, 180, 212, 255,
    226, 218, 198, 255,
    255, 248, 220, 255
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGrad = tex;
  return tex;
}

export function getPainterlyToonGradient() {
  if (cachedPainterlyGrad) return cachedPainterlyGrad;
  // v=86 Warm-enriched BotW 3-stop painterly lighting ramp (LinearFilter = zero jagged facets!):
  // Airy cool sky-bounce shadow -> warm painterly midtone -> radiant sunlit gold crest
  const w = 64;
  const data = new Uint8Array(w * 4);
  const smooth = (e0, e1, x) => {
    const k = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return k * k * (3 - 2 * k);
  };
  for (let i = 0; i < w; i++) {
    const t = i / (w - 1);
    const bMid = smooth(0.27, 0.39, t);
    const bSun = smooth(0.58, 0.70, t);
    const shadLift = Math.min(1, t / 0.34);
    const midLift = Math.min(1, Math.max(0, (t - 0.34) / 0.34));
    const sunLift = Math.min(1, Math.max(0, (t - 0.66) / 0.34));

    const rS = 118 + 20 * shadLift, gS = 134 + 22 * shadLift, bS = 188 + 20 * shadLift;
    const rM = 212 + 18 * midLift,  gM = 207 + 15 * midLift,  bM = 198 - 6  * midLift;
    const rL = 250 + 5  * sunLift,  gL = 240 + 9  * sunLift,  bL = 210 + 12 * sunLift;

    const r1 = rM + (rL - rM) * bSun;
    const g1 = gM + (gL - gM) * bSun;
    const b1 = bM + (bL - bM) * bSun;
    data[i * 4]     = Math.round(Math.min(255, rS + (r1 - rS) * bMid));
    data[i * 4 + 1] = Math.round(Math.min(255, gS + (g1 - gS) * bMid));
    data[i * 4 + 2] = Math.round(Math.min(255, bS + (b1 - bS) * bMid));
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, w, 1, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedPainterlyGrad = tex;
  return tex;
}

export function createBotWToonMat(opts = {}) {
  const hasMap = Boolean(opts.map);
  const usePainterlyWrap = opts.painterlyWrap !== undefined ? Boolean(opts.painterlyWrap) : hasMap;
  const hasRim = opts.rim !== false;
  const rimAmt = opts.rimStrength !== undefined ? opts.rimStrength : (usePainterlyWrap ? 0.34 : 0.28);
  const rimPow = opts.rimPower !== undefined ? opts.rimPower : (usePainterlyWrap ? 2.5 : 2.7);
  const worldMacro = Boolean(opts.worldMacro);
  const macroStrength = opts.macroStrength !== undefined ? opts.macroStrength : 1.0;
  const specAmt = opts.specStrength !== undefined ? opts.specStrength : 0.0;
  const metalAmt = Math.min(1.0, Math.max(0.0, opts.metalness !== undefined ? opts.metalness : (specAmt > 0.42 ? 0.68 : 0.14)));
  const inkEdge = Boolean(opts.inkEdge);
  const vertGrad = Boolean(opts.vertGrad);
  const gradMinY = opts.gradMinY !== undefined ? opts.gradMinY : 0.0;
  const gradSpanY = Math.max(0.25, opts.gradSpanY !== undefined ? opts.gradSpanY : 5.0);
  const windSway = Boolean(opts.windSway);
  const bandThresh = opts.bandThreshold !== undefined ? opts.bandThreshold : (usePainterlyWrap ? -0.02 : 0.02);
  const bandSoft = opts.bandSoftness !== undefined ? opts.bandSoftness : (usePainterlyWrap ? 0.09 : 0.075);
  const useSteppedCel = usePainterlyWrap ? false : (opts.steppedCel !== false);
  const matOpts = {
    gradientMap: usePainterlyWrap ? getPainterlyToonGradient() : getBotWToonGradient(),
    color: opts.color !== undefined ? opts.color : 0xffffff,
    emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 0,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity !== undefined ? opts.opacity : 1.0,
    side: opts.side !== undefined ? opts.side : THREE.FrontSide
  };
  if (opts.map) {
    matOpts.map = opts.map;
    if (matOpts.map.anisotropy !== undefined && matOpts.map.anisotropy < 4) matOpts.map.anisotropy = 4;
  }
  if (opts.vertexColors) matOpts.vertexColors = true;
  if (opts.alphaTest !== undefined) matOpts.alphaTest = opts.alphaTest;
  if (opts.normalMap) {
    matOpts.normalMap = opts.normalMap;
    matOpts.normalScale = opts.normalScale || new THREE.Vector2(0.08, 0.08);
  }
  const mat = new THREE.MeshToonMaterial(matOpts);
  if (hasRim || worldMacro || specAmt > 0 || inkEdge || vertGrad || windSway || useSteppedCel || usePainterlyWrap) {
    // STRICT boolean-only cache key: compiles ONCE per feature permutation across all heroes/minions/monsters!
    // (v=94: Launch-ready golden-hour BotW balance — zero pow() ALU, zero extra ALU, crisp cyan-gold crests.)
    const cacheKey = `sr_b_v94_pw${usePainterlyWrap ? 1 : 0}_r${hasRim ? 1 : 0}_m${worldMacro ? 1 : 0}_s${specAmt > 0 ? 1 : 0}_k${inkEdge ? 1 : 0}_vg${vertGrad ? 1 : 0}_ws${windSway ? 1 : 0}_sc${useSteppedCel ? 1 : 0}`;
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      if (hasRim) {
        shader.uniforms.uRimColor = { value: new THREE.Color(opts.rimColor !== undefined ? opts.rimColor : 0x9ad8ff) };
        shader.uniforms.uRimStrength = { value: rimAmt };
        shader.uniforms.uRimPower = { value: rimPow };
      }
      if (specAmt > 0) {
        shader.uniforms.uSpecStrength = { value: specAmt };
        shader.uniforms.uMetalness = { value: metalAmt };
        shader.uniforms.uSpecColor = { value: new THREE.Color(opts.specColor !== undefined ? opts.specColor : (metalAmt > 0.55 ? 0xffe494 : 0xfff6dc)) };
      }
      if (useSteppedCel || usePainterlyWrap) {
        shader.uniforms.uBandThresh = { value: bandThresh };
        shader.uniforms.uBandSoft = { value: bandSoft };
      }
      if (worldMacro || windSway || vertGrad) {
        shader.uniforms.uBotwTime = botwTimeUniform;
      }
      if (worldMacro) shader.uniforms.uMacroStrength = { value: macroStrength };
      if (vertGrad || windSway) {
        shader.uniforms.uGradMinY = { value: gradMinY };
        shader.uniforms.uGradSpanY = { value: gradSpanY };
      }

      let vertHead = '';
      if (worldMacro) vertHead += 'varying vec3 vBotwWPos;\n';
      if (vertGrad) vertHead += 'varying float vBotwLocalY;\n';
      if (windSway) vertHead += 'uniform float uBotwTime;\nuniform float uGradMinY;\nuniform float uGradSpanY;\n';
      if (vertHead) shader.vertexShader = vertHead + shader.vertexShader;

      let beginInsert = '#include <begin_vertex>\n';
      if (windSway) {
        beginInsert += `
          float _wsT = clamp((transformed.y - uGradMinY) / uGradSpanY, 0.0, 1.0);
          vec4 _wsInst = vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            _wsInst = instanceMatrix * _wsInst;
          #endif
          vec3 _wsWorld = (modelMatrix * _wsInst).xyz;
          float _wsPh = _wsWorld.x * 0.07 + _wsWorld.z * 0.05;
          transformed.x += sin(uBotwTime * 1.55 + _wsPh) * 0.058 * _wsT * _wsT;
          transformed.z += cos(uBotwTime * 1.18 + _wsPh * 1.27) * 0.036 * _wsT * _wsT;
        `;
      }
      if (vertGrad) beginInsert += 'vBotwLocalY = transformed.y;\n';
      if (worldMacro) {
        beginInsert += `
          vec4 _bwLocal = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            _bwLocal = instanceMatrix * _bwLocal;
          #endif
          vBotwWPos = (modelMatrix * _bwLocal).xyz;
        `;
      }
      if (windSway || vertGrad || worldMacro) {
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', beginInsert);
      }

      let fragHead = '';
      if (hasRim) fragHead += 'uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\n';
      if (specAmt > 0) fragHead += 'uniform float uSpecStrength;\nuniform float uMetalness;\nuniform vec3 uSpecColor;\n';
      if (useSteppedCel || usePainterlyWrap) fragHead += 'uniform float uBandThresh;\nuniform float uBandSoft;\n';
      if (worldMacro) fragHead += 'uniform float uBotwTime;\nuniform float uMacroStrength;\nvarying vec3 vBotwWPos;\n';
      if (vertGrad) fragHead += 'uniform float uGradMinY;\nuniform float uGradSpanY;\nvarying float vBotwLocalY;\n';
      shader.fragmentShader = fragHead + shader.fragmentShader;

      if (worldMacro || vertGrad) {
        let colorInject = '#include <color_fragment>\n';
        if (vertGrad) {
          colorInject += `
            // Soft painterly vertical foliage gradient: grounded darker base -> sunlit canopy crown
            float _vg = clamp((vBotwLocalY - uGradMinY) / uGradSpanY, 0.0, 1.0);
            diffuseColor.rgb *= mix(vec3(0.74, 0.78, 0.84), vec3(1.10, 1.08, 0.96), smoothstep(0.10, 0.88, _vg));
          `;
        }
        if (worldMacro) {
          colorInject += `
            float _m1 = sin(vBotwWPos.x * 0.017 + vBotwWPos.z * 0.013) * cos(vBotwWPos.z * 0.021 - vBotwWPos.x * 0.009);
            float _m2 = sin(vBotwWPos.x * 0.043 - vBotwWPos.z * 0.037) * 0.5;
            float _macro = clamp((_m1 + _m2) * 0.5 + 0.5, 0.0, 1.0);
            vec3 _warmTint = vec3(1.08, 1.05, 0.90);
            vec3 _coolTint = vec3(0.86, 0.94, 0.98);
            diffuseColor.rgb *= mix(vec3(1.0), mix(_coolTint, _warmTint, _macro), 0.65 * uMacroStrength);
          `;
        }
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', colorInject);
      }

      let postCode = '';
      if (worldMacro) {
        postCode += `
          vec2 _cuv = vBotwWPos.xz * 0.0085 + vec2(-uBotwTime * 0.019, -uBotwTime * 0.006);
          float _cn = sin(_cuv.x * 3.1 + sin(_cuv.y * 2.3)) * cos(_cuv.y * 2.9 - cos(_cuv.x * 1.7));
          float _cShad = smoothstep(0.24, 0.62, _cn);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.78, 0.86, 0.98), _cShad * 0.24 * uMacroStrength);
        `;
      }
      if (usePainterlyWrap || useSteppedCel || specAmt > 0 || hasRim || inkEdge) {
        postCode += `
          vec3 _bwN = normalize(normal);
          vec3 _bwV = normalize(vViewPosition);
          float _bwNoV = clamp(dot(_bwN, _bwV), 0.0, 1.0);
          float _invNoV = 1.0 - _bwNoV;
          float _inv2 = _invNoV * _invNoV;
          float _inv3 = _inv2 * _invNoV;
          float _inv4 = _inv2 * _inv2;
          float _bwSunAlign = 0.65;
          #if NUM_DIR_LIGHTS > 0
            vec3 _bwSunDir = directionalLights[0].direction;
            float _bwNoL = dot(_bwN, _bwSunDir);
            _bwSunAlign = smoothstep(-0.14, 0.42, _bwNoL);
        `;
        if (usePainterlyWrap) {
          postCode += `
            // v=94 Launch-ready golden-hour BotW 3-stop ramp: azure shadow -> sunlit alabaster -> golden-hour crest
            float _sMid = smoothstep(-uBandSoft, uBandSoft, _bwNoL - uBandThresh);
            float _sSun = smoothstep(-uBandSoft, uBandSoft, _bwNoL - (uBandThresh + 0.34));
            vec3 _skyShadow = vec3(0.75, 0.85, 1.09);
            vec3 _midTone   = vec3(1.04, 1.01, 0.94);
            vec3 _warmSun   = vec3(1.21, 1.11, 0.87);
            vec3 _rampTint  = mix(_skyShadow, mix(_midTone, _warmSun, _sSun), _sMid);
            gl_FragColor.rgb *= mix(vec3(1.0), _rampTint, 0.58);
            // Warm meadow bounce underside paired with cool-azure overhead sky lift (0 extra ALU!)
            float _skyUp = _bwN.y * 0.5 + 0.5;
            gl_FragColor.rgb = max(gl_FragColor.rgb, mix(vec3(0.054, 0.058, 0.092), vec3(0.072, 0.092, 0.148), _skyUp) * (0.78 + 0.22 * _sMid));
          `;
        } else if (useSteppedCel) {
          postCode += `
            // v=94 Launch-ready golden-hour BotW stepped cel ramp (0 extra ALU!)
            float _band1 = smoothstep(-uBandSoft, uBandSoft, _bwNoL - uBandThresh);
            float _band2 = smoothstep(-uBandSoft, uBandSoft, _bwNoL - (uBandThresh + 0.38));
            vec3 _shadowTint = vec3(0.75, 0.85, 1.09);
            vec3 _midTint    = vec3(1.04, 1.01, 0.94);
            vec3 _sunTint    = vec3(1.20, 1.10, 0.88);
            vec3 _celMult = mix(_shadowTint, mix(_midTint, _sunTint, _band2), _band1);
            gl_FragColor.rgb *= mix(vec3(1.0), _celMult, 0.50);
            float _skyUp = _bwN.y * 0.5 + 0.5;
            gl_FragColor.rgb = max(gl_FragColor.rgb, mix(vec3(0.050, 0.054, 0.088), vec3(0.068, 0.086, 0.138), _skyUp) * (0.76 + 0.24 * _band1));
          `;
        }
        if (specAmt > 0) {
          postCode += `
            // v=88 Zero-pow() stepped metallic specular w/ crisp cyan-gold sunlit crest contrast (0 extra ALU!)
            vec3 _bwH = normalize(_bwSunDir + _bwV);
            float _nh = max(dot(_bwN, _bwH), 0.0);
            float _nh2 = _nh * _nh;
            float _nh4 = _nh2 * _nh2;
            float _nh8 = _nh4 * _nh4;
            float _nh10 = _nh8 * _nh2;
            float _nh16 = _nh8 * _nh8;
            float _nh20 = _nh16 * _nh4;
            float _nh28 = _nh20 * _nh8;
            float _nh52 = _nh28 * _nh16 * _nh8;
            float _spSun = smoothstep(-0.06, 0.22, _bwNoL);
            float _spSheen = smoothstep(0.48, 0.58, mix(_nh20, _nh10, uMetalness)) * (0.28 + 0.44 * uMetalness);
            float _spCore  = smoothstep(0.66, 0.76, _nh28) * 0.72;
            float _spPeak  = smoothstep(0.86, 0.94, _nh52) * 0.68;
            float _metalFres = smoothstep(0.42, 0.78, mix(_inv2, _inv3, 0.4)) * uMetalness * mix(0.20, 0.58, _spSun);
            vec3 _spTint = mix(uSpecColor, vec3(1.0, 0.97, 0.88), _spPeak);
            gl_FragColor.rgb += _spTint * (_spSheen + _spCore + _spPeak) * uSpecStrength * _spSun;
            gl_FragColor.rgb += mix(vec3(0.56, 0.88, 1.0), uSpecColor, _spSun) * _metalFres * uSpecStrength * 0.66;
          `;
        }
        postCode += `
          #endif
        `;
        if (hasRim) {
          postCode += `
            // v=85 Crisper sunlit warm Fresnel rim (zero pow(), reuses _inv2/_inv3/_inv4!)
            float _rimW = clamp(uRimPower - 2.0, 0.0, 2.0);
            float _rimRaw = mix(mix(_inv2, _inv3, clamp(_rimW, 0.0, 1.0)), _inv4, clamp(_rimW - 1.0, 0.0, 1.0));
            float _rimBand = smoothstep(0.30, 0.52, _rimRaw);
            float _upBias = 0.66 + 0.34 * smoothstep(-0.22, 0.62, _bwN.y);
            float _rimKeyMask = mix(0.14, 1.0, _bwSunAlign) * _upBias;
            vec3 _goldRim = vec3(1.0, 0.91, 0.50);
            vec3 _rimTint = mix(uRimColor, _goldRim, _bwSunAlign * 0.86);
            gl_FragColor.rgb += _rimTint * mix(_rimRaw * 0.28, _rimBand, 0.86) * _rimKeyMask * uRimStrength;
          `;
        }
        if (inkEdge) {
          postCode += `
            // Reuses _invNoV from lighting block (eliminates 2 redundant normalize() calls per fragment!)
            float _inkEdge = smoothstep(0.82, 0.93, _invNoV);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.11, 0.14, 0.28), _inkEdge * 0.28);
          `;
        }
      }
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        postCode + '\n#include <dithering_fragment>'
      );
    };
  }
  return mat;
}

// Unified GLB/GLTF Material Auto-Injection Wrapper (preserves skinning, textures, emissive & animations!)
export function convertGltfToBotWToon(root, opts = {}) {
  if (!root) return [];
  const bootMeshes = [];
  const tintColor = opts.tint !== undefined ? new THREE.Color(opts.tint) : null;
  const tintAmt = opts.tintAmt !== undefined ? opts.tintAmt : 0.0;
  const satBoost = opts.satBoost !== undefined ? opts.satBoost : 1.0;
  const emColorOverride = opts.emissive !== undefined ? new THREE.Color(opts.emissive) : null;
  const emIntOverride = opts.emissiveIntensity;
  const castShadow = opts.castShadow !== undefined ? opts.castShadow : true;
  const receiveShadow = opts.receiveShadow !== undefined ? opts.receiveShadow : true;

  const convertOne = (om, hasVertColors = false, meshName = '') => {
    if (!om) return om;
    const baseCol = om.color ? om.color.clone() : new THREE.Color(0xffffff);
    if (tintColor && tintAmt > 0) baseCol.lerp(tintColor, tintAmt);
    if (satBoost !== 1.0) baseCol.multiplyScalar(satBoost);
    const ownEmLum = om.emissive ? (om.emissive.r + om.emissive.g + om.emissive.b) : 0;
    const hasOwnEm = ownEmLum > 0.08 && (om.emissiveIntensity === undefined || om.emissiveIntensity > 0.15);
    const emHex = hasOwnEm
      ? om.emissive.getHex()
      : (emColorOverride ? emColorOverride.getHex() : (om.emissive ? om.emissive.getHex() : 0x000000));
    const emInt = hasOwnEm
      ? Math.min(2.6, Math.max(1.2, om.emissiveIntensity !== undefined ? om.emissiveIntensity : 1.6))
      : (emIntOverride !== undefined
        ? emIntOverride
        : (om.emissiveIntensity !== undefined ? om.emissiveIntensity : (emHex ? 0.85 : 0)));
    const isTrans = Boolean(om.transparent || (om.opacity !== undefined && om.opacity < 0.98));
    const metal = om.metalness || 0;
    const isMetalName = /blade|sword|scythe|axe|spear|halberd|gun|rifle|cannon|armor|plate|pauldron|helmet|helm|visor|crown|trim|gold|chrome|steel|mech|shield|cyber|gauntlet|exo|brass/i.test(meshName || om.name || '');
    const metalEff = opts.metalness !== undefined ? opts.metalness : (isMetalName ? Math.max(0.72, metal) : metal);
    const isGoldish = baseCol.r > 0.55 && baseCol.g > 0.40 && baseCol.b < baseCol.r * 0.65;
    const specCol = opts.specColor !== undefined ? opts.specColor : (isGoldish ? 0xffe48e : (metalEff > 0.55 ? 0xeaf4ff : 0xfff6dc));
    const hasMap = Boolean(om.map);
    if (om.map && om.map.anisotropy !== undefined) om.map.anisotropy = 4;
    return createBotWToonMat({
      color: baseCol.getHex(),
      map: om.map || null,
      painterlyWrap: opts.painterlyWrap !== undefined ? opts.painterlyWrap : hasMap,
      vertexColors: Boolean(opts.vertexColors !== undefined ? opts.vertexColors : hasVertColors),
      emissive: emHex,
      emissiveIntensity: Math.min(2.6, emInt),
      transparent: isTrans,
      opacity: om.opacity !== undefined ? om.opacity : 1.0,
      rim: opts.rim !== undefined ? opts.rim : true,
      rimColor: opts.rimColor !== undefined ? opts.rimColor : 0x9ad8ff,
      rimStrength: opts.rimStrength !== undefined ? opts.rimStrength : (emInt > 0.8 ? 0.18 : (hasMap ? 0.34 : 0.36)),
      rimPower: opts.rimPower !== undefined ? opts.rimPower : 2.5,
      specStrength: opts.specStrength !== undefined ? opts.specStrength : (metalEff > 0.32 ? 0.64 : 0.24),
      metalness: metalEff,
      specColor: specCol,
      inkEdge: opts.inkEdge !== undefined ? opts.inkEdge : (!isTrans && emInt <= 1.2),
      vertGrad: Boolean(opts.vertGrad),
      gradMinY: opts.gradMinY,
      gradSpanY: opts.gradSpanY,
      windSway: Boolean(opts.windSway),
      side: opts.doubleSide ? THREE.DoubleSide : (om.side !== undefined ? om.side : THREE.FrontSide)
    });
  };

  root.traverse((n) => {
    if (!n.isMesh) return;
    if (opts.hideIcosphere && /^icosphere/i.test(n.name || '')) {
      n.visible = false;
      return;
    }
    n.castShadow = castShadow;
    n.receiveShadow = receiveShadow;
    if (n.isSkinnedMesh) n.frustumCulled = false;
    if (/feet|foot|boot/i.test(n.name || '')) bootMeshes.push(n);
    if (n.material) {
      const hasVC = Boolean(n.geometry && n.geometry.attributes && n.geometry.attributes.color);
      n.material = Array.isArray(n.material)
        ? n.material.map((om) => convertOne(om, hasVC, n.name))
        : convertOne(n.material, hasVC, n.name);
    }
  });
  return bootMeshes;
}

function makeFlatMat(opts) {
  return createBotWToonMat({ ...opts, rim: opts.rim !== undefined ? opts.rim : true });
}

let cachedEnv = null;

export function getPS2EnvMaterials() {
  if (cachedEnv) return cachedEnv;
  if (!canCanvas()) {
    cachedEnv = {
      grass: makeFlatMat({ color: 0x4b9932 }),
      jungleFloor: makeFlatMat({ color: 0x2d6229 }),
      direGround: makeFlatMat({ color: 0x5c4650 }),
      cobble: makeFlatMat({ color: 0xc9c0ab }),
      baseCourtyard: makeFlatMat({ color: 0xbcb5a2 }),
      bridgeStone: makeFlatMat({ color: 0xa69e8e }),
      dirtTrail: makeFlatMat({ color: 0xc49b5a }),
      sandShore: makeFlatMat({ color: 0xd0bc89 }),
      plankWood: makeFlatMat({ color: 0x8a5b32 }),
      boulder: makeFlatMat({ color: 0x6f7268 }),
      limestone: makeFlatMat({ color: 0xcfc7b4 }),
      mossStone: makeFlatMat({ color: 0x7e8a72 }),
      cliffBrick: makeFlatMat({ color: 0x6f6b5e }),
      cliffCapGreen: makeFlatMat({ color: 0x4e9e35 }),
      cliffCapDire: makeFlatMat({ color: 0x5b4246 }),
      roofShingleBlue: makeFlatMat({ color: 0x2c5e9c }),
      roofShingleRed: makeFlatMat({ color: 0xa83a32 }),
      roofShingleTeal: makeFlatMat({ color: 0x2b7a8c }),
      water: makeFlatMat({ color: 0x1e9bc4 }),
      bark: makeFlatMat({ color: 0x5e3b1f }),
      birchBark: makeFlatMat({ color: 0xdfd8c6 }),
      oakFoliage: makeFlatMat({ color: 0x2f7d28 }),
      pineFoliage: makeFlatMat({ color: 0x195428 }),
      bossAltar: makeFlatMat({ color: 0x45365e }),
      wood: makeFlatMat({ color: 0x7c4c26 }),
      iron: makeFlatMat({ color: 0x8a95a6 }),
      gold: makeFlatMat({ color: 0xf7c325 }),
      leafClusterOakTex: null,
      leafClusterPineTex: null,
      shrubFrondTex: null,
      flowerSprigTex: null,
      ivyVineTex: null,
      bannerTex: null,
      petalCarpetTex: null
    };
    return cachedEnv;
  }

  // Helper to stamp a drawing seamlessly across wrap-around tile edges (ZERO checkerboard grid seams!)
  const drawWrapped = (w, h, x, y, drawAt) => {
    for (let ox = -w; ox <= w; ox += w) {
      for (let oy = -h; oy <= h; oy += h) {
        const px = x + ox, py = y + oy;
        if (px > -120 && px < w + 120 && py > -120 && py < h + 120) drawAt(px, py);
      }
    }
  };

  // 1. Hand-Painted Seamless 1024x1024 BotW Rich Hyrule Emerald-Olive-Gold Meadow Grass (NO pastel stripes or white dots!)
  const grassTex = makeSmoothCanvas(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#4e8a2e'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const px = hash(i, 1, 5) * w, py = hash(i, 2, 7) * h;
      const rx = 52 + hash(i, 3, 9) * 124, ry = 36 + hash(i, 4, 11) * 86;
      const rot = hash(i, 5, 13) * Math.PI;
      const mode = i % 4;
      drawWrapped(w, h, px, py, (wx, wy) => {
        const g = ctx.createRadialGradient(wx, wy, 4, wx, wy, Math.max(rx, ry));
        if (mode === 0) { g.addColorStop(0, 'rgba(134, 186, 62, 0.34)'); g.addColorStop(1, 'rgba(134, 186, 62, 0)'); }
        else if (mode === 1) { g.addColorStop(0, 'rgba(42, 96, 28, 0.38)'); g.addColorStop(1, 'rgba(42, 96, 28, 0)'); }
        else if (mode === 2) { g.addColorStop(0, 'rgba(104, 158, 46, 0.28)'); g.addColorStop(1, 'rgba(104, 158, 46, 0)'); }
        else { g.addColorStop(0, 'rgba(164, 192, 72, 0.22)'); g.addColorStop(1, 'rgba(164, 192, 72, 0)'); }
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(wx, wy, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
      });
    }
    ctx.lineCap = 'round';
    // Organic multi-directional 3-blade painted grass tufts (eliminates parallel diagonal stripe look!)
    for (let i = 0; i < 620; i++) {
      const x = hash(i, 1, 15) * w, y = hash(i, 2, 17) * h;
      const len = 10 + hash(i, 3, 19) * 18;
      const baseLean = (hash(i, 6, 31) - 0.5) * 1.15;
      const col = i % 3 === 0 ? 'rgba(148, 198, 72, 0.42)' : (i % 5 === 0 ? 'rgba(176, 206, 86, 0.30)' : 'rgba(34, 80, 22, 0.38)');
      const lw = 1.6 + hash(i, 4, 21) * 1.6;
      drawWrapped(w, h, x, y, (wx, wy) => {
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        for (let b = -1; b <= 1; b++) {
          const lean = baseLean + b * 0.42;
          const bl = len * (b === 0 ? 1.05 : 0.78);
          ctx.beginPath(); ctx.moveTo(wx + b * 3, wy);
          ctx.quadraticCurveTo(wx + b * 3 + lean * bl * 0.55, wy - bl * 0.62, wx + b * 3 + lean * bl, wy - bl);
          ctx.stroke();
        }
      });
    }
    // Subtle warm buttercup & forget-me-not tiny petal flecks (NO white sparkle speckles!)
    const fl = ['#f2d26b', '#8ec4ea', '#e8c456', '#a4d2a0'];
    for (let i = 0; i < 36; i++) {
      const fx = hash(i, 7, 23) * w, fy = hash(i, 9, 25) * h;
      ctx.fillStyle = fl[i % fl.length];
      for (let p = 0; p < 3; p++) {
        const a = (p / 3) * Math.PI * 2 + hash(i, p, 41);
        ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 3.0, fy + Math.sin(a) * 2.4, 2.0 + hash(i, 6, 27) * 1.1, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
  grassTex.repeat.set(16, 11);

  // 2. Smooth seamless painterly shaded forest glade floor
  const jungleTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3d8c37'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      const px = hash(i, 1, 12) * w, py = hash(i, 2, 14) * h, r = 18 + hash(i, 3, 16) * 32;
      const col = i % 3 === 0 ? 'rgba(92, 178, 72, 0.38)' : (i % 3 === 1 ? 'rgba(40, 102, 42, 0.36)' : 'rgba(130, 198, 86, 0.22)');
      drawWrapped(w, h, px, py, (wx, wy) => {
        const g = ctx.createRadialGradient(wx, wy, 2, wx, wy, r);
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(61,140,55,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(wx, wy, r, 0, Math.PI * 2); ctx.fill();
      });
    }
  });
  jungleTex.repeat.set(14, 10);

  // 3. Seamless 1024x1024 sunlit BotW Akkala Golden-Amber & Warm Terracotta Highlands (ZERO muddy dark purple!)
  const direTex = makeSmoothCanvas(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#a87c54'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      const px = hash(i, 1, 29) * w, py = hash(i, 2, 31) * h, rx = 58 + hash(i, 3, 33) * 126, ry = 38 + hash(i, 4, 35) * 82;
      const rot = hash(i, 5, 37) * Math.PI;
      const col = i % 3 === 0 ? 'rgba(226, 166, 94, 0.34)' : (i % 3 === 1 ? 'rgba(136, 86, 56, 0.28)' : 'rgba(238, 198, 122, 0.26)');
      drawWrapped(w, h, px, py, (wx, wy) => {
        const g = ctx.createRadialGradient(wx, wy, 6, wx, wy, Math.max(rx, ry));
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(168,124,84,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(wx, wy, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
      });
    }
    ctx.strokeStyle = 'rgba(236, 194, 122, 0.24)'; ctx.lineWidth = 3.0; ctx.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const cx = hash(i, 1, 41) * w, cy = hash(i, 2, 43) * h;
      const dx = (hash(i, 3, 45) - 0.5) * 68;
      drawWrapped(w, h, cx, cy, (wx, wy) => {
        ctx.beginPath(); ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 58, wy + 28, wx + 116, wy + dx);
        ctx.stroke();
      });
    }
    // Scattered painterly crimson/amber maple leaves & warm sandstone chips
    const lf = ['rgba(234,98,42,0.56)', 'rgba(248,196,76,0.52)', 'rgba(186,58,44,0.52)', 'rgba(196,170,138,0.38)'];
    for (let i = 0; i < 240; i++) {
      const lx = hash(i, 6, 49) * w, ly = hash(i, 8, 51) * h;
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(hash(i, 2, 53) * Math.PI);
      ctx.fillStyle = lf[i % lf.length];
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5 + hash(i, 3, 55) * 5, 2.8 + hash(i, 4, 57) * 2.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  });
  direTex.repeat.set(14, 9);

  // 4. Upscaled 1024x1024 Overgrown Ancient Hyrule Ruin Flagstones (crisp bevels, moss tufts & weathered cracks!)
  const cobbleTex = makeSmoothCanvas(1024, 1024, (ctx, w, h) => {
    ctx.save(); ctx.scale(2, 2);
    const lw = 512, lh = 512;
    ctx.fillStyle = '#5a6144'; ctx.fillRect(0, 0, lw, lh);
    for (let i = 0; i < 110; i++) {
      const mx = hash(i, 1, 61) * lw, my = hash(i, 2, 63) * lh, r = 10 + hash(i, 3, 65) * 28;
      const mg = ctx.createRadialGradient(mx, my, 1, mx, my, r);
      mg.addColorStop(0, i % 2 === 0 ? 'rgba(92, 150, 56, 0.58)' : 'rgba(68, 64, 48, 0.50)');
      mg.addColorStop(1, 'rgba(90, 97, 68, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
    }
    const drawFlagstone = (x, y, sw, sh, seed) => {
      const pad = 5 + hash(seed, 1, 71) * 5;
      const x0 = x + pad, y0 = y + pad, pw = sw - pad * 2, ph = sh - pad * 2;
      const j = (n) => (hash(seed, n, 73) - 0.5) * 10;
      const poly = [
        [x0 + 6 + j(1), y0 + j(2)],
        [x0 + pw * 0.52 + j(3), y0 + j(4) * 0.6],
        [x0 + pw - 6 + j(5), y0 + j(6)],
        [x0 + pw + j(7) * 0.6, y0 + ph * 0.48 + j(8)],
        [x0 + pw - 6 + j(9), y0 + ph + j(10)],
        [x0 + pw * 0.46 + j(11), y0 + ph + j(12) * 0.6],
        [x0 + 6 + j(13), y0 + ph + j(14)],
        [x0 + j(15) * 0.6, y0 + ph * 0.5 + j(16)]
      ];
      const trace = (ox = 0, oy = 0) => {
        ctx.beginPath();
        poly.forEach(([px, py], i) => { if (i === 0) ctx.moveTo(px + ox, py + oy); else ctx.lineTo(px + ox, py + oy); });
        ctx.closePath();
      };
      ctx.fillStyle = 'rgba(28, 36, 22, 0.58)'; trace(2, 4); ctx.fill();
      const pal = ['#dcd2ba', '#cec3a8', '#e8e0cc', '#c2b69c', '#d5cab0', '#cbc3ab'];
      ctx.fillStyle = pal[Math.floor(hash(seed, 9, 77) * pal.length)]; trace(); ctx.fill();
      ctx.save(); trace(); ctx.clip();
      const sg = ctx.createLinearGradient(x0, y0, x0 + pw * 0.7, y0 + ph);
      sg.addColorStop(0, 'rgba(255, 252, 236, 0.42)');
      sg.addColorStop(0.55, 'rgba(220, 210, 186, 0.0)');
      sg.addColorStop(1, 'rgba(78, 72, 62, 0.30)');
      ctx.fillStyle = sg; ctx.fillRect(x0 - 12, y0 - 12, pw + 24, ph + 24);
      // Fine chisel bevel stroke inside sunlit top-left rim
      ctx.strokeStyle = 'rgba(255, 252, 238, 0.46)'; ctx.lineWidth = 2.4; trace(1.5, 1.5); ctx.stroke();
      for (let d = 0; d < 20; d++) {
        ctx.fillStyle = d % 2 === 0 ? 'rgba(255,250,235,0.16)' : 'rgba(84,78,66,0.14)';
        ctx.beginPath();
        ctx.arc(x0 + hash(seed, d + 20, 81) * pw, y0 + hash(seed, d + 40, 82) * ph, 1.4 + hash(seed, d, 83) * 5.0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hash(seed, 7, 89) > 0.40) {
        ctx.strokeStyle = 'rgba(60, 56, 44, 0.36)'; ctx.lineWidth = 1.4;
        const cx = x0 + pw * (0.25 + hash(seed, 3, 90) * 0.5);
        ctx.beginPath(); ctx.moveTo(cx, y0);
        ctx.lineTo(cx + (hash(seed, 4, 91) - 0.5) * 18, y0 + ph * 0.48);
        ctx.lineTo(cx + (hash(seed, 5, 92) - 0.5) * 24, y0 + ph);
        ctx.stroke();
      }
      ctx.restore();
      if (hash(seed, 11, 95) > 0.50) {
        ctx.fillStyle = 'rgba(88, 156, 52, 0.65)';
        const mx = hash(seed, 12, 96) > 0.5 ? x0 + 8 : x0 + pw - 8;
        const my = hash(seed, 13, 97) > 0.5 ? y0 + 8 : y0 + ph - 8;
        ctx.beginPath(); ctx.ellipse(mx, my, 12 + hash(seed, 14, 98) * 10, 7 + hash(seed, 15, 99) * 5, hash(seed, 16, 100) * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
    };
    const rows = [
      { y: 0, h: 128, segs: [0, 148, 256, 392, 512] },
      { y: 128, h: 102, segs: [0, 96, 260, 368, 512] },
      { y: 230, h: 146, segs: [0, 164, 290, 418, 512] },
      { y: 376, h: 136, segs: [0, 118, 238, 384, 512] }
    ];
    let sIdx = 1;
    rows.forEach((r) => {
      for (let i = 0; i < r.segs.length - 1; i++) drawFlagstone(r.segs[i], r.y, r.segs[i + 1] - r.segs[i], r.h, sIdx++);
    });
    const dust = ctx.createLinearGradient(0, 0, 0, lh);
    dust.addColorStop(0, 'rgba(92, 142, 54, 0.22)');
    dust.addColorStop(0.22, 'rgba(220, 192, 136, 0.14)');
    dust.addColorStop(0.5, 'rgba(232, 206, 152, 0.10)');
    dust.addColorStop(0.78, 'rgba(220, 192, 136, 0.14)');
    dust.addColorStop(1, 'rgba(92, 142, 54, 0.22)');
    ctx.fillStyle = dust; ctx.fillRect(0, 0, lw, lh);
    ctx.restore();
  });
  cobbleTex.repeat.set(16, 2);

  // 5. Smooth Arched Bridge Sandstone Deck
  const bridgeTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b9ae99'; ctx.fillRect(0, 0, w, h);
    const pal = ['#ebe3d0', '#dfd5bf', '#f3ede0', '#d4c9b2'];
    for (let row = 0; row < 4; row++) {
      const y = row * 64, off = (row % 2) * 64;
      for (let col = -1; col < 3; col++) {
        const x = col * 128 + off;
        ctx.fillStyle = pal[Math.floor(hash(col + 4, row, 101) * pal.length)];
        ctx.beginPath(); ctx.roundRect(x + 4, y + 4, 120, 56, 10); ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(217, 179, 94, 0.55)';
    ctx.fillRect(0, 118, w, 20);
  });
  bridgeTex.repeat.set(1, 1);

  // 6. Smooth organic Hyrule warm earthen footpath (ZERO vertical barcode banding!)
  const dirtTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c4a26a'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 72; i++) {
      const px = hash(i, 1, 91) * w, py = hash(i, 2, 93) * h, r = 18 + hash(i, 3, 95) * 34;
      drawWrapped(w, h, px, py, (wx, wy) => {
        const g = ctx.createRadialGradient(wx, wy, 2, wx, wy, r);
        g.addColorStop(0, i % 3 === 0 ? 'rgba(228, 198, 144, 0.42)' : (i % 3 === 1 ? 'rgba(154, 120, 74, 0.36)' : 'rgba(186, 152, 96, 0.30)'));
        g.addColorStop(1, 'rgba(196, 162, 106, 0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(wx, wy, r, 0, Math.PI * 2); ctx.fill();
      });
    }
    for (let i = 0; i < 65; i++) {
      const px = hash(i, 4, 97) * w, py = hash(i, 5, 99) * h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 112, 74, 0.38)' : 'rgba(232, 214, 178, 0.32)';
      ctx.beginPath(); ctx.ellipse(px, py, 2.2 + hash(i, 6, 101) * 3.4, 1.8 + hash(i, 7, 102) * 2.4, hash(i, 8, 103) * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
  });
  dirtTex.wrapS = THREE.RepeatWrapping;
  dirtTex.wrapT = THREE.RepeatWrapping;
  dirtTex.repeat.set(1, 1);

  // 7. Smooth sandy-cream riverbank shore
  const sandTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ecdcb0'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      const px = hash(i, 1, 107) * w, py = hash(i, 2, 109) * h, rx = 18 + hash(i, 3, 111) * 36;
      const g = ctx.createRadialGradient(px, py, 2, px, py, rx);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(255, 248, 224, 0.45)' : 'rgba(202, 178, 128, 0.32)');
      g.addColorStop(1, 'rgba(236, 220, 176, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, rx, rx * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }
  });
  sandTex.repeat.set(2, 18);

  // 8. Smooth painted timber planks
  const plankTex = makeSmoothCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#6c4524'; ctx.fillRect(0, 0, w, h);
    const pal = ['#a06e3f', '#b27d4a', '#916236', '#c08b56'];
    for (let row = 0; row < 4; row++) {
      ctx.fillStyle = pal[row % pal.length];
      ctx.beginPath(); ctx.roundRect(2, row * 32 + 2, w - 4, 28, 4); ctx.fill();
    }
  });

  // 9. Smooth weathered mossy granite boulder texture
  const boulderTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    const g0 = ctx.createLinearGradient(0, 0, 0, h);
    g0.addColorStop(0, '#b4b9ae'); g0.addColorStop(0.55, '#9da39a'); g0.addColorStop(1, '#7e847b');
    ctx.fillStyle = g0; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      const px = hash(i, 1, 115) * w, py = hash(i, 2, 117) * h, r = 14 + hash(i, 3, 119) * 32;
      const g = ctx.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, py < h * 0.35 ? 'rgba(116, 182, 74, 0.38)' : 'rgba(218, 224, 212, 0.25)');
      g.addColorStop(1, 'rgba(157,163,154,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  });

  // 10. Sculpted layered BotW limestone cliff strata with moss drips & erosion cracks
  const cliffTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    const strata = ['#d1c6ad', '#bdb29c', '#aba28f', '#c6bca5', '#9d9480', '#afa692'];
    const bandH = h / strata.length;
    strata.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, i * bandH);
      for (let x = 0; x <= w; x += 32) ctx.lineTo(x, i * bandH + (hash(x, i, 121) - 0.5) * 6);
      ctx.lineTo(w, (i + 1) * bandH + 4); ctx.lineTo(0, (i + 1) * bandH + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255, 248, 228, 0.28)';
      ctx.fillRect(0, i * bandH + 2, w, 5);
      ctx.fillStyle = 'rgba(72, 66, 56, 0.20)';
      ctx.fillRect(0, (i + 1) * bandH - 3, w, 3);
    });
    // Vertical geological fissures & rock planes
    ctx.strokeStyle = 'rgba(74, 68, 56, 0.30)'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 10; i++) {
      const x = (i + 0.5) * (w / 10) + (hash(i, 1, 129) - 0.5) * 14;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 12, h * 0.45, x - 8, h); ctx.stroke();
    }
    // Lush overhanging scalloped grass crest + small moss drapes
    ctx.fillStyle = '#5ab038';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, 26);
    for (let x = w; x >= 0; x -= 16) ctx.lineTo(x, 22 + hash(x, 3, 134) * 28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(148, 226, 92, 0.55)';
    ctx.fillRect(0, 0, w, 14);
  });
  cliffTex.repeat.set(2, 1);

  // 11. Silky Luminous Lake Hylia Turquoise River Water!
  const waterTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#24b6dc'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 52; i++) {
      const px = hash(i, 1, 150) * w, py = hash(i, 2, 151) * h, r = 16 + hash(i, 3, 152) * 34;
      const g = ctx.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(224, 252, 255, 0.48)' : 'rgba(62, 220, 248, 0.54)');
      g.addColorStop(1, 'rgba(24, 158, 200, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, r * 1.4, r * 0.65, 0.18, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(242, 252, 255, 0.62)'; ctx.lineWidth = 2.0; ctx.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const x = hash(i, 4, 155) * w, y = hash(i, 5, 156) * h;
      ctx.beginPath(); ctx.arc(x, y, 8 + (i % 5) * 4.5, 0.25, Math.PI - 0.35); ctx.stroke();
    }
  });
  waterTex.repeat.set(1, 12);

  // 12. Deep furrowed painterly oak bark with moss hints
  const barkTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#6e492b'); bg.addColorStop(0.5, '#865b36'); bg.addColorStop(1, '#5c3c22');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    for (let x = 6; x < w; x += 14) {
      ctx.strokeStyle = x % 28 === 6 ? 'rgba(46, 28, 14, 0.42)' : 'rgba(176, 130, 82, 0.24)';
      ctx.lineWidth = 3 + hash(x, 1, 160) * 3;
      ctx.beginPath(); ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (hash(x, 2, 161) - 0.5) * 18, h * 0.33, x - (hash(x, 3, 162) - 0.5) * 16, h * 0.66, x, h);
      ctx.stroke();
    }
    // Soft green moss creeping up lower bark
    const mg = ctx.createLinearGradient(0, h * 0.62, 0, h);
    mg.addColorStop(0, 'rgba(84, 142, 52, 0)'); mg.addColorStop(1, 'rgba(72, 126, 44, 0.55)');
    ctx.fillStyle = mg; ctx.fillRect(0, h * 0.62, w, h * 0.38);
  });

  // 12A2. Silver Birch / Hyrule Maple pale bark w/ horizontal chestnut lenticels & mossy roots
  const birchBarkTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#cfc7b6'); bg.addColorStop(0.5, '#ede7d8'); bg.addColorStop(1, '#c2b9a8');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i++) {
      const lx = hash(i, 1, 171) * w, ly = hash(i, 2, 172) * h;
      const lw = 18 + hash(i, 3, 173) * 42, lh = 2.5 + hash(i, 4, 174) * 5.0;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(84, 68, 56, 0.56)' : 'rgba(130, 114, 96, 0.42)';
      ctx.beginPath(); ctx.ellipse(lx, ly, lw * 0.5, lh * 0.5, (hash(i, 5, 175) - 0.5) * 0.12, 0, Math.PI * 2); ctx.fill();
    }
    const mg = ctx.createLinearGradient(0, h * 0.72, 0, h);
    mg.addColorStop(0, 'rgba(88, 144, 52, 0)'); mg.addColorStop(1, 'rgba(72, 126, 44, 0.45)');
    ctx.fillStyle = mg; ctx.fillRect(0, h * 0.72, w, h * 0.28);
  });

  // 12A3. Scattered Fallen Blossom / Autumn Leaf Carpet Decal (tintable via instanceColor!)
  const petalCarpetTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 68; i++) {
      const a = hash(i, 1, 181) * Math.PI * 2;
      const dist = 16 + Math.pow(hash(i, 2, 182), 0.72) * 98;
      const lx = w * 0.5 + Math.cos(a) * dist;
      const ly = h * 0.5 + Math.sin(a) * dist;
      const v = Math.round(188 + hash(i, 3, 183) * 62);
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(hash(i, 4, 184) * Math.PI * 2);
      ctx.fillStyle = `rgba(${v},${v},${v - 12},${0.45 + hash(i, 5, 185) * 0.42})`;
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5 + hash(i, 6, 186) * 5.5, 3.0 + hash(i, 7, 187) * 2.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }, false);

  // 12B. Upscaled 512x512 Painterly Alpha-Cutout Oak Leaf Cluster Spray (veins, crisp serrated edges & sunlit crown!)
  const leafClusterOakTex = makeSmoothCanvas(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.scale(2, 2);
    const cx = 128, cy = 132;
    const drawLeaf = (lx, ly, rx, ry, ang, fill, vein = false) => {
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(ang);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(-rx, 0);
      ctx.quadraticCurveTo(-rx * 0.2, -ry * 1.18, rx, 0);
      ctx.quadraticCurveTo(-rx * 0.2, ry * 1.18, -rx, 0);
      ctx.closePath(); ctx.fill();
      if (vein) {
        ctx.strokeStyle = 'rgba(255,255,240,0.34)'; ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.moveTo(-rx * 0.72, 0); ctx.lineTo(rx * 0.65, 0); ctx.stroke();
      }
      ctx.restore();
    };
    for (let i = 0; i < 64; i++) {
      const a = hash(i, 1, 201) * Math.PI * 2;
      const dist = Math.sqrt(hash(i, 2, 202)) * 88;
      const lx = cx + Math.cos(a) * dist, ly = cy + Math.sin(a) * dist * 0.90;
      const sz = 14 + hash(i, 3, 203) * 15;
      const v = Math.round(126 + hash(i, 4, 204) * 44);
      drawLeaf(lx, ly, sz, sz * 0.68, a + (hash(i, 5, 205) - 0.5) * 1.2, `rgb(${v - 14},${v},${v - 10})`);
    }
    for (let i = 0; i < 92; i++) {
      const a = hash(i, 1, 211) * Math.PI * 2;
      const dist = Math.sqrt(hash(i, 2, 212)) * 100;
      const lx = cx + Math.cos(a) * dist, ly = cy + Math.sin(a) * dist * 0.88 - 4;
      const sz = 11 + hash(i, 3, 213) * 13;
      const lift = (1 - (ly / 256)) * 36;
      const v = Math.min(248, Math.round(180 + lift + hash(i, 4, 214) * 28));
      drawLeaf(lx, ly, sz, sz * 0.64, a + (hash(i, 5, 215) - 0.5) * 1.4, `rgb(${v - 8},${v},${v - 14})`, i % 2 === 0);
    }
    for (let i = 0; i < 42; i++) {
      const a = hash(i, 1, 221) * Math.PI * 2;
      const dist = Math.sqrt(hash(i, 2, 222)) * 82;
      const lx = cx + Math.cos(a) * dist, ly = cy - 18 + Math.sin(a) * dist * 0.66;
      const sz = 8 + hash(i, 3, 223) * 10;
      drawLeaf(lx, ly, sz, sz * 0.58, a + 0.3, `rgb(252,250,232)`, true);
    }
    ctx.restore();
  }, false);

  // 12C. Upscaled 512x512 Painterly Alpha-Cutout Feathery Pine / Cedar Bough Frond Spray
  const leafClusterPineTex = makeSmoothCanvas(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.scale(2, 2);
    const drawNeedleFan = (bx, by, len, ang, col) => {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
      ctx.fillStyle = col;
      for (let n = -5; n <= 5; n++) {
        ctx.save(); ctx.rotate(n * 0.12);
        ctx.beginPath();
        ctx.moveTo(0, -2.5);
        ctx.quadraticCurveTo(len * 0.55, -6.2, len, 0);
        ctx.quadraticCurveTo(len * 0.55, 6.2, 0, 2.5);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };
    const cx = 128, cy = 132;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + hash(i, 1, 231) * 0.25;
      const dist = 14 + hash(i, 2, 232) * 34;
      const v = Math.round(132 + hash(i, 3, 233) * 44);
      drawNeedleFan(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 56 + hash(i, 4, 234) * 26, a, `rgb(${v - 18},${v},${v - 10})`);
    }
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + hash(i, 5, 235) * 0.3;
      const dist = 8 + hash(i, 6, 236) * 24;
      const v = Math.min(248, Math.round(196 + hash(i, 7, 237) * 44));
      drawNeedleFan(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist - 6, 46 + hash(i, 8, 238) * 22, a, `rgb(${v - 10},${v},${v - 12})`);
    }
    ctx.restore();
  }, false);

  // 12D. Upscaled 512x512 Alpha-Cutout Lush Bush / Fern / Wild-Berry Shrub Spray
  const shrubFrondTex = makeSmoothCanvas(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.scale(2, 2);
    const drawFrond = (bx, by, len, ang, col) => {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.3, -24, len, -4); ctx.quadraticCurveTo(len * 0.3, 24, 0, 0);
      ctx.closePath(); ctx.fill();
      for (let t = 0.20; t < 0.90; t += 0.14) {
        const s = (1 - t) * 24 + 6;
        ctx.beginPath(); ctx.ellipse(len * t, -s * 0.52, s * 0.52, s * 0.32, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(len * t, s * 0.52, s * 0.52, s * 0.32, 0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,235,0.28)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.9, -2); ctx.stroke();
      ctx.restore();
    };
    for (let i = 0; i < 15; i++) {
      const ang = -Math.PI + 0.16 + (i / 14) * (Math.PI - 0.32) + (hash(i, 1, 241) - 0.5) * 0.16;
      const len = 112 + hash(i, 2, 242) * 58;
      const v = Math.round(162 + (i % 3) * 28 + hash(i, 3, 243) * 24);
      drawFrond(128 + (hash(i, 4, 244) - 0.5) * 44, 238, len, ang, `rgb(${v - 8},${v},${v - 12})`);
    }
    for (let b = 0; b < 11; b++) {
      const bx = 56 + hash(b, 1, 250) * 144, by = 68 + hash(b, 2, 251) * 112;
      ctx.fillStyle = b % 2 === 0 ? '#ffe8d6' : '#f2f7ff';
      ctx.beginPath(); ctx.arc(bx, by, 5.2 + hash(b, 3, 252) * 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }, false);

  // 12E. Delicate Painted Wildflower Sprig Card (tintable via instanceColor!)
  const flowerSprigTex = makeSmoothCanvas(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#62a346'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    [[34, 48, 56, 124], [64, 32, 64, 124], [96, 52, 72, 124]].forEach(([fx, fy, bx, by]) => {
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((fx + bx) * 0.5, (fy + by) * 0.5, fx, fy); ctx.stroke();
      // 5 bright rounded petals
      ctx.fillStyle = '#ffffff';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 11, fy + Math.sin(a) * 11, 9, 6.5, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(fx, fy, 6, 0, Math.PI * 2); ctx.fill();
    });
  }, false);

  // 12F. Trailing Cliff & Ruin Hanging Ivy Vine Card
  const ivyVineTex = makeSmoothCanvas(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    [28, 64, 98].forEach((sx, si) => {
      const len = 160 + (si % 2) * 75;
      ctx.strokeStyle = '#2d5c24'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(sx, 0);
      ctx.quadraticCurveTo(sx + (si === 1 ? 10 : -8), len * 0.5, sx + (si === 0 ? 6 : -6), len);
      ctx.stroke();
      for (let y = 14; y < len; y += 20) {
        const lx = sx + Math.sin(y * 0.08 + si) * 12;
        [-1, 1].forEach((side) => {
          ctx.fillStyle = y % 40 === 14 ? '#5bb83e' : '#3a842e';
          ctx.beginPath(); ctx.ellipse(lx + side * 10, y, 11, 7, side * 0.5, 0, Math.PI * 2); ctx.fill();
        });
      }
    });
  }, false);

  // 12G. Scalloped Medieval Hyrule Roof Shingles (neutral grayscale -> tint Blue/Crimson/Teal!)
  const roofShingleTex = makeSmoothCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7c828c'; ctx.fillRect(0, 0, w, h);
    const rows = 8, cols = 6, rh = h / rows, cw = w / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off, y = r * rh;
        const shade = Math.round(170 + hash(c + 4, r, 310) * 65);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.beginPath();
        ctx.moveTo(x + 2, y);
        ctx.lineTo(x + cw - 2, y);
        ctx.lineTo(x + cw - 2, y + rh * 0.65);
        ctx.quadraticCurveTo(x + cw * 0.5, y + rh + 7, x + 2, y + rh * 0.65);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(40,46,56,0.45)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.20)'; ctx.fillRect(x + 4, y + 2, cw - 8, 5);
        if (hash(c + 9, r, 318) > 0.80) {
          ctx.fillStyle = 'rgba(104, 162, 68, 0.36)';
          ctx.beginPath(); ctx.arc(x + cw * 0.5, y + rh * 0.8, 6, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  });
  roofShingleTex.repeat.set(3, 2);

  // 12H. Heraldic Woven Banner Fabric with Gold Trim & Compass Emblem
  const bannerTex = makeSmoothCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f3c653'; ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    // Stylized Hylian-inspired golden diamond crest
    ctx.fillStyle = '#f8d268';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 22); ctx.lineTo(w * 0.72, h * 0.5);
    ctx.lineTo(w * 0.5, h - 22); ctx.lineTo(w * 0.28, h * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, 11, 0, Math.PI * 2); ctx.fill();
  }, false);

  // 13. Void Leviathan Sanctuary Rune Stone
  const altarTex = makePixelCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#382b4d'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#7c5bb8'; ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 60, 60); ctx.strokeRect(10, 10, 44, 44);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(30, 8, 4, 12); ctx.fillRect(30, 44, 4, 12);
    ctx.fillRect(8, 30, 12, 4); ctx.fillRect(44, 30, 12, 4);
    ctx.fillStyle = '#facc15'; ctx.fillRect(26, 26, 12, 12);
    ctx.fillStyle = '#fdf4ff'; ctx.fillRect(30, 30, 4, 4);
  });

  const cliffCapGreenTex = grassTex.clone(); cliffCapGreenTex.needsUpdate = true; cliffCapGreenTex.repeat.set(3, 2);
  const cliffCapDireTex = direTex.clone(); cliffCapDireTex.needsUpdate = true; cliffCapDireTex.repeat.set(3, 2);

  // Real 1K PolyHaven PBR maps (diffuse + normal + roughness, anisotropy 8!) -> true AAA surface depth!
  const pbrGrassDiff = loadPBR('/assets/pbr/aerial_grass_rock_diff.jpg', 18, 12, true);
  const pbrGrassNor = loadPBR('/assets/pbr/aerial_grass_rock_nor.jpg', 18, 12, false);
  const pbrGrassRough = loadPBR('/assets/pbr/aerial_grass_rock_rough.jpg', 18, 12, false);

  const pbrJungleDiff = loadPBR('/assets/pbr/aerial_grass_rock_diff.jpg', 15, 11, true);
  const pbrJungleNor = loadPBR('/assets/pbr/aerial_grass_rock_nor.jpg', 15, 11, false);
  const pbrJungleRough = loadPBR('/assets/pbr/aerial_grass_rock_rough.jpg', 15, 11, false);

  const pbrDireDiff = loadPBR('/assets/pbr/aerial_grass_rock_diff.jpg', 14, 10, true);
  const pbrDireNor = loadPBR('/assets/pbr/aerial_grass_rock_nor.jpg', 14, 10, false);
  const pbrDireRough = loadPBR('/assets/pbr/aerial_grass_rock_rough.jpg', 14, 10, false);

  const pbrCobbleDiff = loadPBR('/assets/pbr/cobblestone_floor_01_diff.jpg', 18, 3, true);
  const pbrCobbleNor = loadPBR('/assets/pbr/cobblestone_floor_01_nor.jpg', 18, 3, false);
  const pbrCobbleRough = loadPBR('/assets/pbr/cobblestone_floor_01_rough.jpg', 18, 3, false);

  const pbrCourtDiff = loadPBR('/assets/pbr/cobblestone_floor_01_diff.jpg', 4, 14, true);
  const pbrCourtNor = loadPBR('/assets/pbr/cobblestone_floor_01_nor.jpg', 4, 14, false);
  const pbrCourtRough = loadPBR('/assets/pbr/cobblestone_floor_01_rough.jpg', 4, 14, false);

  const pbrBlvdDiff = loadPBR('/assets/pbr/cobblestone_floor_01_diff.jpg', 2, 2, true);
  const pbrBlvdNor = loadPBR('/assets/pbr/cobblestone_floor_01_nor.jpg', 2, 2, false);
  const pbrBlvdRough = loadPBR('/assets/pbr/cobblestone_floor_01_rough.jpg', 2, 2, false);

  const pbrBrickDiff = loadPBR('/assets/pbr/brick_moss_001_diff.jpg', 3, 2, true);
  const pbrBrickNor = loadPBR('/assets/pbr/brick_moss_001_nor.jpg', 3, 2, false);
  const pbrBrickRough = loadPBR('/assets/pbr/brick_moss_001_rough.jpg', 3, 2, false);

  const pbrRockDiff = loadPBR('/assets/pbr/aerial_rocks_02_diff.jpg', 3, 2, true);
  const pbrRockNor = loadPBR('/assets/pbr/aerial_rocks_02_nor.jpg', 3, 2, false);
  const pbrRockRough = loadPBR('/assets/pbr/aerial_rocks_02_rough.jpg', 3, 2, false);

  const pbrDirtDiff = loadPBR('/assets/pbr/brown_mud_leaves_01_diff.jpg', 12, 1, true);
  const pbrDirtNor = loadPBR('/assets/pbr/brown_mud_leaves_01_nor.jpg', 12, 1, false);
  const pbrDirtRough = loadPBR('/assets/pbr/brown_mud_leaves_01_rough.jpg', 12, 1, false);

  const pbrSandDiff = loadPBR('/assets/pbr/coast_sand_rocks_02_diff.jpg', 2, 18, true);
  const pbrSandNor = loadPBR('/assets/pbr/coast_sand_rocks_02_nor.jpg', 2, 18, false);
  const pbrSandRough = loadPBR('/assets/pbr/coast_sand_rocks_02_rough.jpg', 2, 18, false);

  // Soft feathered alpha mask so PolyHaven mud/leaf trails blend seamlessly into meadow grass!
  const dirtAlphaTex = makeSmoothCanvas(64, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.0, '#000000');
    g.addColorStop(0.22, '#ffffff');
    g.addColorStop(0.78, '#ffffff');
    g.addColorStop(1.0, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, false);
  dirtAlphaTex.wrapS = THREE.RepeatWrapping;
  dirtAlphaTex.wrapT = THREE.ClampToEdgeWrapping;

  // Next-Gen Breath-of-the-Wild Painterly Hybrid Material (vibrant 1K hand-painted diffuse + subtle 1K PolyHaven normal relief + cloud shadows + golden rim!)
  const makeNextGenBotWMat = (opts = {}) => {
    const m = new THREE.MeshStandardMaterial({
      color: opts.color !== undefined ? opts.color : 0xffffff,
      map: opts.map || null,
      normalMap: opts.normalMap || null,
      normalScale: opts.normalScale || new THREE.Vector2(0.42, 0.42),
      roughness: opts.roughness !== undefined ? opts.roughness : 0.82,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.04,
      envMapIntensity: opts.envMapIntensity !== undefined ? opts.envMapIntensity : 0.52,
      emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts.emissiveIntensity || 0,
      alphaMap: opts.alphaMap || null,
      transparent: Boolean(opts.transparent),
      depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : true,
      side: opts.side !== undefined ? opts.side : THREE.FrontSide
    });
    if (m.map) m.map.anisotropy = 8;
    const macroStr = opts.macroStrength !== undefined ? opts.macroStrength : 0.85;
    const rimAmt = opts.rimStrength !== undefined ? opts.rimStrength : 0.14;
    const hasMacro = opts.worldMacro !== false;
    const hasRimNg = rimAmt > 0;
    if (hasMacro || hasRimNg) {
      m.customProgramCacheKey = () => `botw_ng_v84_m${hasMacro ? 1 : 0}_r${hasRimNg ? 1 : 0}`;
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uBotwTime = botwTimeUniform;
        shader.uniforms.uMacroStrength = { value: opts.worldMacro === false ? 0.0 : macroStr };
        shader.uniforms.uRimStrength = { value: rimAmt };
        shader.vertexShader = 'varying vec3 vBotwNgWPos;\n' + shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nvBotwNgWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
        );
        shader.fragmentShader = 'uniform float uBotwTime;\nuniform float uMacroStrength;\nuniform float uRimStrength;\nvarying vec3 vBotwNgWPos;\n' + shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           if (uMacroStrength > 0.01) {
             float _m1 = sin(vBotwNgWPos.x * 0.015 + vBotwNgWPos.z * 0.011) * cos(vBotwNgWPos.z * 0.019 - vBotwNgWPos.x * 0.008);
             float _m2 = sin(vBotwNgWPos.x * 0.039 - vBotwNgWPos.z * 0.033) * 0.45;
             float _mac = clamp((_m1 + _m2) * 0.55 + 0.5, 0.0, 1.0);
             vec3 _warm = vec3(1.12, 1.07, 0.86);
             vec3 _cool = vec3(0.84, 0.96, 0.96);
             diffuseColor.rgb *= mix(vec3(1.0), mix(_cool, _warm, _mac), 0.72 * uMacroStrength);
           }`
        ).replace(
          '#include <dithering_fragment>',
          `if (uMacroStrength > 0.01) {
             vec2 _cuv = vBotwNgWPos.xz * 0.008 + vec2(-uBotwTime * 0.018, -uBotwTime * 0.006);
             float _cn = sin(_cuv.x * 3.1 + sin(_cuv.y * 2.2)) * cos(_cuv.y * 2.8 - cos(_cuv.x * 1.6));
             float _cSh = smoothstep(0.24, 0.62, _cn);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.76, 0.88, 1.06), _cSh * 0.28 * uMacroStrength);
           }
           if (uRimStrength > 0.01) {
             float _ndv = max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
             float _invN = 1.0 - _ndv;
             float _fr = _invN * _invN * _invN;
             gl_FragColor.rgb += vec3(0.72, 0.92, 1.0) * _fr * uRimStrength;
           }
           #include <dithering_fragment>`
        );
      };
    }
    return m;
  };

  // Smooth bilinear mipmapped filtering on ALL painterly BotW surfaces (anisotropy 8 for razor-sharp oblique roads/grass!)
  const smoothTex = (t, rx, ry) => {
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return t;
  };
  smoothTex(grassTex, 16, 11);
  smoothTex(jungleTex, 14, 10);
  smoothTex(direTex, 14, 9);
  smoothTex(cobbleTex, 16, 2);
  smoothTex(bridgeTex, 1, 1);
  smoothTex(dirtTex, 1, 1);
  dirtTex.wrapT = THREE.ClampToEdgeWrapping;
  smoothTex(sandTex, 2, 18);
  smoothTex(cliffTex, 2, 1);
  smoothTex(boulderTex, 2, 2);
  smoothTex(waterTex, 1, 12);
  smoothTex(cliffCapGreenTex, 2, 2);
  smoothTex(cliffCapDireTex, 2, 2);
  smoothTex(birchBarkTex, 1, 1);

  const baseCourtTex = cobbleTex.clone(); baseCourtTex.needsUpdate = true;
  smoothTex(baseCourtTex, 3, 11);
  const blvdTex = cobbleTex.clone(); blvdTex.needsUpdate = true;
  smoothTex(blvdTex, 1, 1);

  // Custom Animated BotW Lake Hylia Stylized Water Shader (dual-layer scrolling caustics + depth gradient + shore foam + sun glints!)
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: botwTimeUniform,
      uShallow: { value: new THREE.Color(0x40dcf2) },
      uDeep: { value: new THREE.Color(0x1680b8) },
      uFoam: { value: new THREE.Color(0xeefcff) }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      varying vec2 vUv;
      varying vec3 vWPos;
      float hashW(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noiseW(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hashW(i), hashW(i + vec2(1.0, 0.0)), f.x),
          mix(hashW(i + vec2(0.0, 1.0)), hashW(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        float edgeDist = min(vUv.x, 1.0 - vUv.x);
        float depthFactor = smoothstep(0.02, 0.36, edgeDist);
        vec3 base = mix(uShallow, uDeep, depthFactor);
        vec2 p1 = vWPos.xz * 0.22 + vec2(uTime * 0.18, -uTime * 0.65);
        vec2 p2 = vWPos.xz * 0.18 + vec2(-uTime * 0.14, -uTime * 0.42);
        if (abs(vWPos.y) > 2.0) { p1 = vWPos.xy * 0.24 + vec2(0.0, uTime * 1.45); p2 = vWPos.xy * 0.20 + vec2(0.15, uTime * 1.05); }
        float c1 = noiseW(p1);
        float c2 = noiseW(p2);
        float caustic = smoothstep(0.62, 0.80, 1.0 - abs(c1 - c2) * 2.1);
        float _gl = smoothstep(0.74, 0.96, c1 * c2 * 2.2);
        float glint = _gl * _gl * (_gl * 0.8 + 0.2);
        vec3 col = base + vec3(0.24, 0.48, 0.54) * caustic * 0.36 + vec3(0.92, 0.98, 1.0) * glint * 0.24;
        // Frothy animated shoreline foam ribbons along both banks
        float foamWave = sin(vWPos.z * 0.38 - uTime * 2.4 + c1 * 4.0) * 0.025;
        float foamBand = 1.0 - smoothstep(0.0, 0.088 + foamWave, edgeDist);
        col = mix(col, uFoam, foamBand * 0.68);
        // Subtle crisp inner ripple lines
        float rip = smoothstep(0.85, 0.96, sin((vWPos.z * 0.48 + uTime * 1.5) + c2 * 6.0));
        col = mix(col, uFoam, rip * (1.0 - depthFactor * 0.55) * 0.20);
        gl_FragColor = vec4(col, 0.87);
      }
    `
  });

  // Radiant Breath-of-the-Wild Painterly Material Suite (1024px sunlit art diffuse + subtle 1K PolyHaven normal relief + drifting sky cloud shadows!)
  cachedEnv = {
    grass: makeNextGenBotWMat({ color: 0xffffff, map: grassTex, normalMap: pbrGrassNor, normalScale: new THREE.Vector2(0.32, 0.32), roughness: 0.86, envMapIntensity: 0.44, worldMacro: true, macroStrength: 0.92, rimStrength: 0.04 }),
    jungleFloor: makeNextGenBotWMat({ color: 0xffffff, map: jungleTex, normalMap: pbrJungleNor, normalScale: new THREE.Vector2(0.38, 0.38), roughness: 0.88, envMapIntensity: 0.40, worldMacro: true, macroStrength: 0.95, rimStrength: 0.05 }),
    direGround: makeNextGenBotWMat({ color: 0xffe4c4, map: direTex, normalMap: pbrDireNor, normalScale: new THREE.Vector2(0.42, 0.42), roughness: 0.84, envMapIntensity: 0.46, worldMacro: true, macroStrength: 0.86, rimStrength: 0.08 }),
    cobble: makeNextGenBotWMat({ color: 0xf7f0e0, map: cobbleTex, normalMap: pbrCobbleNor, normalScale: new THREE.Vector2(0.48, 0.48), roughness: 0.78, envMapIntensity: 0.56, worldMacro: true, macroStrength: 0.52, rimStrength: 0.08 }),
    baseCourtyard: makeNextGenBotWMat({ color: 0xf5ecd8, map: baseCourtTex, normalMap: pbrCourtNor, normalScale: new THREE.Vector2(0.44, 0.44), roughness: 0.78, envMapIntensity: 0.56, worldMacro: true, macroStrength: 0.46, rimStrength: 0.08 }),
    bridgeStone: makeNextGenBotWMat({ color: 0xf2e9d6, map: bridgeTex, normalMap: pbrBlvdNor, normalScale: new THREE.Vector2(0.46, 0.46), roughness: 0.78, envMapIntensity: 0.54, worldMacro: false, rimStrength: 0.12 }),
  // Richer golden-hour sunlit ground contrast (no washed-out pastel mint!)
    dirtTrail: makeNextGenBotWMat({ color: 0xe6cfa4, map: dirtTex, normalMap: pbrDirtNor, normalScale: new THREE.Vector2(0.18, 0.18), alphaMap: dirtAlphaTex, transparent: true, depthWrite: false, roughness: 0.90, envMapIntensity: 0.30, worldMacro: true, macroStrength: 0.62, rimStrength: 0.0 }),
    courtBlvd: makeNextGenBotWMat({ color: 0xf6eedb, map: blvdTex, normalMap: pbrBlvdNor, normalScale: new THREE.Vector2(0.44, 0.44), roughness: 0.78, envMapIntensity: 0.54, worldMacro: false, rimStrength: 0.08 }),
    sandShore: makeNextGenBotWMat({ color: 0xfaeac0, map: sandTex, normalMap: pbrSandNor, normalScale: new THREE.Vector2(0.38, 0.38), roughness: 0.88, envMapIntensity: 0.42, worldMacro: true, macroStrength: 0.50, rimStrength: 0.04 }),
    plankWood: makeNextGenBotWMat({ color: 0xd4a46a, map: plankTex, roughness: 0.82, envMapIntensity: 0.46, worldMacro: false, rimStrength: 0.08 }),
    boulder: makeNextGenBotWMat({ color: 0x7c8276, map: boulderTex, normalMap: pbrRockNor, normalScale: new THREE.Vector2(0.72, 0.72), roughness: 0.92, envMapIntensity: 0.22, worldMacro: false, rimStrength: 0.08 }),
    limestone: makeNextGenBotWMat({ color: 0x9f9888, map: pbrBrickDiff, normalMap: pbrBrickNor, normalScale: new THREE.Vector2(0.68, 0.68), roughness: 0.90, envMapIntensity: 0.24, worldMacro: false, rimStrength: 0.08 }),
    mossStone: makeNextGenBotWMat({ color: 0x6f8262, map: pbrBrickDiff, normalMap: pbrBrickNor, normalScale: new THREE.Vector2(0.72, 0.72), roughness: 0.92, envMapIntensity: 0.22, worldMacro: false, rimStrength: 0.08 }),
    cliffBrick: makeNextGenBotWMat({ color: 0x7c7462, map: cliffTex, normalMap: pbrBrickNor, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.92, envMapIntensity: 0.22, worldMacro: true, macroStrength: 0.45, rimStrength: 0.08 }),
    cliffCapGreen: makeNextGenBotWMat({ color: 0x6e915c, map: cliffCapGreenTex, normalMap: pbrGrassNor, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.92, envMapIntensity: 0.20, worldMacro: true, macroStrength: 0.80, rimStrength: 0.04 }),
    cliffCapDire: makeNextGenBotWMat({ color: 0x9a7b5c, map: cliffCapDireTex, normalMap: pbrDireNor, normalScale: new THREE.Vector2(0.48, 0.48), roughness: 0.92, envMapIntensity: 0.20, worldMacro: true, macroStrength: 0.76, rimStrength: 0.06 }),
    roofShingleBlue: makeNextGenBotWMat({ color: 0x3b76c2, map: roofShingleTex, roughness: 0.56, metalness: 0.18, envMapIntensity: 0.74, worldMacro: false, rimStrength: 0.18 }),
    roofShingleRed: makeNextGenBotWMat({ color: 0xc4483a, map: roofShingleTex, roughness: 0.56, metalness: 0.18, envMapIntensity: 0.74, worldMacro: false, rimStrength: 0.18 }),
    roofShingleTeal: makeNextGenBotWMat({ color: 0x3298aa, map: roofShingleTex, roughness: 0.56, metalness: 0.18, envMapIntensity: 0.74, worldMacro: false, rimStrength: 0.18 }),
    water: waterMat,
    bark: makeNextGenBotWMat({ color: 0xb8a389, map: barkTex, roughness: 0.92, envMapIntensity: 0.20, worldMacro: false, rimStrength: 0.06 }),
    birchBark: makeNextGenBotWMat({ color: 0xd0c9bc, map: birchBarkTex, roughness: 0.90, envMapIntensity: 0.22, worldMacro: false, rimStrength: 0.06 }),
    oakFoliage: createBotWToonMat({ color: 0x337c24, rim: true, rimStrength: 0.10 }),
    pineFoliage: createBotWToonMat({ color: 0x1a5e2f, rim: true, rimStrength: 0.10 }),
    bossAltar: makeNextGenBotWMat({ color: 0x8d79b3, map: altarTex, roughness: 0.62, metalness: 0.24, envMapIntensity: 0.42, worldMacro: false, rimStrength: 0.16 }),
    wood: makeNextGenBotWMat({ color: 0x7c4c26, roughness: 0.88, envMapIntensity: 0.24, worldMacro: false, rimStrength: 0.06 }),
    iron: makeNextGenBotWMat({ color: 0x7c8ca3, roughness: 0.38, metalness: 0.68, envMapIntensity: 0.58, worldMacro: false, rimStrength: 0.16 }),
    gold: makeNextGenBotWMat({ color: 0xcfa03a, roughness: 0.34, metalness: 0.72, emissive: 0x422a06, emissiveIntensity: 0.12, envMapIntensity: 0.58, worldMacro: false, rimStrength: 0.16 }),
    leafClusterOakTex,
    leafClusterPineTex,
    shrubFrondTex,
    flowerSprigTex,
    ivyVineTex,
    bannerTex,
    petalCarpetTex
  };
  return cachedEnv;
}

// ============================================================================
// UPGRADED 128x128 CRISP PIXEL-ART CHAMPION FACE & ARMOR TEXTURES
// Double resolution (drawn via 2x logical helper -> razor-sharp shading & details!)
// ============================================================================
// Warm sunlit Breath-of-the-Wild cel-shaded champion palettes!
const CHAMP_PALETTES = {
  jb:          { skin: 0xf4d2ba, skinHex: '#f4d2ba', armor: 0xfacc15, accent: 0x0f172a, trim: 0x22d3ee, emissive: 0x1e2008 },
  abu:         { skin: 0xeac4a4, skinHex: '#eac4a4', armor: 0xf7f2e3, accent: 0xf0be42, trim: 0x188c5b, emissive: 0x241905 },
  uncle_lu:    { skin: 0xf0cbb0, skinHex: '#f0cbb0', armor: 0x246b7d, accent: 0x38d9f5, trim: 0xd8b16a, emissive: 0x08262e },
  icy_bur:     { skin: 0xf7dfd0, skinHex: '#f7dfd0', armor: 0x29598a, accent: 0x7be6fa, trim: 0xf4f7fb, emissive: 0x09243d },
  demon:       { skin: 0x2d333d, skinHex: '#2d333d', armor: 0x3e4652, accent: 0xff6a00, trim: 0xcbd5e1, emissive: 0x3d1904 },
  ultra:       { skin: 0xdc2626, skinHex: '#dc2626', armor: 0xc22f2f, accent: 0xf0c250, trim: 0x45e0f0, emissive: 0x2e0b08 },
  smoke:       { skin: 0xdcd8d4, skinHex: '#dcd8d4', armor: 0x4a2f6e, accent: 0xff8a2b, trim: 0xc59df7, emissive: 0x241038 },
  sprite626:   { skin: 0xf6cfb5, skinHex: '#f6cfb5', armor: 0x5f7d3a, accent: 0xb57c42, trim: 0xf8f4e8, emissive: 0x000000 },
  jay_money:   { skin: 0xf2c9ae, skinHex: '#f2c9ae', armor: 0x242833, accent: 0x10b981, trim: 0xfbbf24, emissive: 0x062116 },
  king_jan_un: { skin: 0xf5d0ba, skinHex: '#f5d0ba', armor: 0x354236, accent: 0xdc2626, trim: 0xfbbf24, emissive: 0x1c0808 }
};

const faceMatCache = {};
const armorMatCache = {};

export function getPS2ChampionFaceMat(id) {
  if (faceMatCache[id]) return faceMatCache[id];
  const p = CHAMP_PALETTES[id] || CHAMP_PALETTES.jb;
  if (!canCanvas()) { faceMatCache[id] = makeFlatMat({ color: p.skin }); return faceMatCache[id]; }

  // Smooth 512x512 hand-painted BotW cel-shaded champion face texture (ZERO pixel blocks!)
  const tex = makeSmoothCanvas(512, 512, (ctx, w, h) => {
    ctx.save(); ctx.scale(2, 2); // crisp 256x256 logical painting space -> 512x512 output!
    ctx.fillStyle = p.skinHex; ctx.fillRect(0, 0, 256, 256);

    // Warm peach subsurface facial shading & cool temple contours
    const sideL = ctx.createLinearGradient(0, 0, 88, 0);
    sideL.addColorStop(0, 'rgba(62, 42, 68, 0.28)'); sideL.addColorStop(1, 'rgba(62, 42, 68, 0)');
    ctx.fillStyle = sideL; ctx.fillRect(0, 0, 88, 256);
    const sideR = ctx.createLinearGradient(256, 0, 168, 0);
    sideR.addColorStop(0, 'rgba(62, 42, 68, 0.28)'); sideR.addColorStop(1, 'rgba(62, 42, 68, 0)');
    ctx.fillStyle = sideR; ctx.fillRect(168, 0, 88, 256);
    const cheekGlow = ctx.createRadialGradient(128, 138, 10, 128, 138, 76);
    cheekGlow.addColorStop(0, 'rgba(255, 240, 224, 0.24)'); cheekGlow.addColorStop(1, 'rgba(255, 240, 224, 0)');
    ctx.fillStyle = cheekGlow; ctx.fillRect(40, 60, 176, 150);

    const drawAlmondEye = (ex, ey, ew, eh, irisTop, irisBot, pupilCol = '#0f172a', tilt = 0, lashCol = '#1e2430') => {
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(tilt);
      // Soft sclera
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-ew, 0);
      ctx.quadraticCurveTo(0, -eh * 1.15, ew, 0);
      ctx.quadraticCurveTo(0, eh * 0.92, -ew, 0);
      ctx.closePath(); ctx.fill();
      ctx.save(); ctx.clip();
      const ig = ctx.createLinearGradient(0, -eh * 0.7, 0, eh * 0.7);
      ig.addColorStop(0, irisTop); ig.addColorStop(1, irisBot);
      ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(0, 0, ew * 0.56, eh * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pupilCol; ctx.beginPath(); ctx.ellipse(0, 0, ew * 0.26, eh * 0.36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(-ew * 0.22, -eh * 0.26, ew * 0.20, eh * 0.20, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ew * 0.22, eh * 0.22, ew * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // Tapered upper anime eyelash stroke
      ctx.strokeStyle = lashCol; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-ew - 2, 1); ctx.quadraticCurveTo(0, -eh * 1.24, ew + 2, 2); ctx.stroke();
      ctx.restore();
    };
    const drawBrow = (bx, by, bw, angle, col) => {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(angle);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(-bw, 2); ctx.quadraticCurveTo(0, -5, bw, 3); ctx.quadraticCurveTo(0, 2, -bw, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    const drawNoseShadow = (col = 'rgba(150, 96, 72, 0.34)') => {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(128, 108); ctx.quadraticCurveTo(136, 136, 128, 148); ctx.quadraticCurveTo(124, 144, 128, 108); ctx.fill();
    };

    if (id === 'jb') {
      // Swept platinum-silver fringe + glowing crimson cyber-monocle
      ctx.fillStyle = '#1e2430'; ctx.fillRect(0, 0, 256, 66);
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(i * 44, 0); ctx.lineTo(i * 44 + 48, 0); ctx.lineTo(i * 44 + 22, 68 + (i % 2) * 18); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(248,250,252,0.55)'; ctx.fillRect(28, 10, 200, 12);
      drawBrow(92, 92, 22, 0.14, '#1e293b');
      drawBrow(164, 92, 22, -0.14, '#1e293b');
      drawAlmondEye(92, 114, 19, 13, '#38bdf8', '#0284c7', '#0f172a', 0.05);
      // Glowing crimson Edgerunners cyber-monocle on right eye
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.roundRect(138, 96, 48, 34, 8); ctx.fill();
      const cg = ctx.createLinearGradient(142, 98, 182, 128);
      cg.addColorStop(0, '#fb7185'); cg.addColorStop(1, '#be123c');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.roundRect(143, 101, 38, 24, 6); ctx.fill();
      ctx.fillStyle = '#ffe4e6'; ctx.fillRect(148, 105, 16, 4);
      drawNoseShadow();
      // Confident half-smirk
      ctx.strokeStyle = '#994a42'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(106, 178); ctx.quadraticCurveTo(132, 184, 154, 170); ctx.stroke();
      // Cyan neural cheek line
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(192, 140); ctx.lineTo(168, 156); ctx.lineTo(168, 172); ctx.stroke();
    } else if (id === 'abu') {
      ctx.fillStyle = '#6c3e18'; ctx.fillRect(0, 0, 256, 62); ctx.fillRect(0, 62, 54, 194); ctx.fillRect(202, 62, 54, 194);
      drawBrow(94, 88, 22, 0.22, '#5c3312'); drawBrow(162, 88, 22, -0.22, '#5c3312');
      drawAlmondEye(96, 112, 18, 12, '#fbbf24', '#b45309', '#1c1917', 0.08, '#451a03');
      drawAlmondEye(160, 112, 18, 12, '#fbbf24', '#b45309', '#1c1917', -0.08, '#451a03');
      drawNoseShadow();
      // Sculpted royal trimmed beard & golden clasp
      const bg = ctx.createLinearGradient(0, 150, 0, 256);
      bg.addColorStop(0, '#7c4a1d'); bg.addColorStop(1, '#4a2a0e');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.moveTo(64, 152); ctx.lineTo(192, 152); ctx.quadraticCurveTo(202, 232, 128, 254); ctx.quadraticCurveTo(54, 232, 64, 152); ctx.fill();
      ctx.strokeStyle = '#9a602a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(104, 170); ctx.quadraticCurveTo(128, 178, 152, 170); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.roundRect(112, 224, 32, 14, 5); ctx.fill();
    } else if (id === 'uncle_lu') {
      ctx.fillStyle = '#5c4635'; ctx.fillRect(0, 0, 256, 68);
      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.ellipse(58, 36, 26, 20, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(198, 36, 26, 20, 0.3, 0, Math.PI * 2); ctx.fill();
      drawBrow(92, 92, 22, 0.08, '#4a3525'); drawBrow(164, 92, 22, -0.14, '#4a3525');
      drawAlmondEye(94, 114, 18, 12, '#14b8a6', '#0f766e', '#0f172a', 0.02);
      // Brass & glowing cyan engineer's monocle
      ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.arc(162, 114, 25, 0, Math.PI * 2); ctx.fill();
      const lg = ctx.createRadialGradient(156, 108, 4, 162, 114, 20);
      lg.addColorStop(0, '#ecfeff'); lg.addColorStop(0.5, '#22d3ee'); lg.addColorStop(1, '#0e7490');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(162, 114, 19, 0, Math.PI * 2); ctx.fill();
      drawNoseShadow();
      ctx.fillStyle = '#7f2d28'; ctx.beginPath(); ctx.moveTo(100, 174); ctx.quadraticCurveTo(128, 194, 160, 170); ctx.quadraticCurveTo(130, 176, 100, 174); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(112, 176, 36, 6);
    } else if (id === 'icy_bur') {
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 0, 256, 68);
      drawBrow(92, 90, 24, 0.24, '#cbd5e1'); drawBrow(164, 90, 24, -0.24, '#cbd5e1');
      drawAlmondEye(94, 114, 19, 13, '#bae6fd', '#0ea5e9', '#0c4a6e', 0.08, '#0c4a6e');
      drawAlmondEye(162, 114, 19, 13, '#bae6fd', '#0ea5e9', '#0c4a6e', -0.08, '#0c4a6e');
      // Subtle frost battle scar on cheek
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(148, 136); ctx.lineTo(174, 166); ctx.stroke();
      drawNoseShadow('rgba(130, 110, 115, 0.34)');
      ctx.strokeStyle = '#9f5e56'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(106, 180); ctx.quadraticCurveTo(128, 174, 150, 182); ctx.stroke();
    } else if (id === 'demon') {
      // Brushed gunmetal/titanium combat android #56 faceplate w/ blazing amber HUD visor
      const mg = ctx.createLinearGradient(0, 0, 0, 256);
      mg.addColorStop(0, '#475569'); mg.addColorStop(0.5, '#334155'); mg.addColorStop(1, '#1e293b');
      ctx.fillStyle = mg; ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 256); ctx.stroke();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(48, 148); ctx.lineTo(128, 168); ctx.lineTo(208, 148); ctx.stroke();
      ctx.fillStyle = '#0b1220'; ctx.beginPath(); ctx.roundRect(42, 92, 172, 34, 8); ctx.fill();
      const vg = ctx.createLinearGradient(48, 96, 208, 122);
      vg.addColorStop(0, '#ff4500'); vg.addColorStop(0.5, '#fef08a'); vg.addColorStop(1, '#ff4500');
      ctx.fillStyle = vg; ctx.beginPath(); ctx.roundRect(50, 100, 156, 18, 5); ctx.fill();
      // Vent slats on jaw
      ctx.fillStyle = '#0f172a';
      for (let vy = 176; vy <= 204; vy += 14) ctx.fillRect(92, vy, 72, 6);
    } else if (id === 'jay_money') {
      // Slicked chestnut hair, gold aviators & charismatic grin
      ctx.fillStyle = '#3b2416'; ctx.fillRect(0, 0, 256, 62);
      ctx.strokeStyle = '#6d4428'; ctx.lineWidth = 4;
      for (let x = 20; x < 240; x += 24) { ctx.beginPath(); ctx.moveTo(x, 6); ctx.quadraticCurveTo(x + 14, 34, x + 28, 56); ctx.stroke(); }
      // Gold aviator sunglasses w/ glossy emerald reflection
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(114, 106); ctx.lineTo(142, 106); ctx.stroke();
      [88, 168].forEach((gx) => {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.ellipse(gx, 114, 30, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 6; ctx.stroke();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
        ctx.beginPath(); ctx.ellipse(gx - 8, 106, 12, 6, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(254, 249, 195, 0.65)';
        ctx.beginPath(); ctx.ellipse(gx - 10, 104, 7, 3, -0.4, 0, Math.PI * 2); ctx.fill();
      });
      drawNoseShadow();
      ctx.fillStyle = '#7f2d28'; ctx.beginPath(); ctx.moveTo(96, 174); ctx.quadraticCurveTo(128, 196, 164, 170); ctx.quadraticCurveTo(130, 178, 96, 174); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(108, 175, 42, 7);
    } else if (id === 'king_jan_un') {
      ctx.fillStyle = '#1e2024'; ctx.fillRect(0, 0, 256, 56);
      // Rosy goofy cheeks
      [68, 188].forEach((cx) => {
        const rg = ctx.createRadialGradient(cx, 148, 2, cx, 148, 26);
        rg.addColorStop(0, 'rgba(244, 114, 114, 0.58)'); rg.addColorStop(1, 'rgba(244, 114, 114, 0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, 148, 26, 0, Math.PI * 2); ctx.fill();
      });
      drawBrow(94, 86, 20, -0.18, '#111827'); drawBrow(162, 86, 20, 0.18, '#111827');
      drawAlmondEye(94, 112, 18, 14, '#334155', '#0f172a', '#000000', 0);
      drawAlmondEye(162, 112, 18, 14, '#334155', '#0f172a', '#000000', 0);
      drawNoseShadow('rgba(205, 118, 112, 0.45)');
      // Big goofy gleaming grin
      ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.roundRect(88, 166, 80, 30, 12); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(94, 170, 68, 16, 6); ctx.fill();
    } else if (id === 'ultra') {
      // Sculpted crimson & brushed-gold hero helmet faceplate
      const hg = ctx.createLinearGradient(0, 0, 0, 256);
      hg.addColorStop(0, '#b91c1c'); hg.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = hg; ctx.fillRect(0, 0, 256, 256);
      const gg = ctx.createLinearGradient(68, 48, 188, 210);
      gg.addColorStop(0, '#fde047'); gg.addColorStop(0.55, '#eab308'); gg.addColorStop(1, '#a16207');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.moveTo(64, 54); ctx.lineTo(192, 54); ctx.lineTo(206, 154); ctx.lineTo(176, 214); ctx.lineTo(80, 214); ctx.lineTo(50, 154); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#713f12'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#082f49';
      [94, 162].forEach((ex) => { ctx.beginPath(); ctx.roundRect(ex - 24, 100, 48, 20, 5); ctx.fill(); });
      ctx.fillStyle = '#7dd3fc';
      [94, 162].forEach((ex) => { ctx.beginPath(); ctx.roundRect(ex - 19, 104, 38, 12, 4); ctx.fill(); });
      ctx.fillStyle = '#713f12'; ctx.fillRect(100, 178, 56, 7);
    } else if (id === 'smoke') {
      // Deep violet shroud + carved porcelain plague mask + blazing amber sockets
      ctx.fillStyle = '#251738'; ctx.fillRect(0, 0, 256, 256);
      const pg = ctx.createLinearGradient(72, 44, 184, 230);
      pg.addColorStop(0, '#f5f5f4'); pg.addColorStop(1, '#a8a29e');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.moveTo(128, 36); ctx.lineTo(190, 92); ctx.lineTo(178, 208); ctx.lineTo(128, 240); ctx.lineTo(78, 208); ctx.lineTo(66, 92); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(128, 62); ctx.lineTo(128, 92); ctx.moveTo(116, 76); ctx.lineTo(140, 76); ctx.stroke();
      [96, 160].forEach((ex) => {
        ctx.fillStyle = '#18181b'; ctx.beginPath(); ctx.ellipse(ex, 114, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff6a00'; ctx.beginPath(); ctx.ellipse(ex, 114, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.ellipse(ex, 114, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      });
    } else if (id === 'sprite626') {
      // Warm kindly grandpa face w/ rosy cheeks, white tufts & round glasses
      [76, 180].forEach((cx) => {
        const rg = ctx.createRadialGradient(cx, 156, 2, cx, 156, 24);
        rg.addColorStop(0, 'rgba(235, 148, 138, 0.56)'); rg.addColorStop(1, 'rgba(235, 148, 138, 0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, 156, 24, 0, Math.PI * 2); ctx.fill();
      });
      ctx.strokeStyle = '#c49176'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(86, 60); ctx.quadraticCurveTo(128, 52, 170, 60); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(96, 72); ctx.quadraticCurveTo(128, 66, 160, 72); ctx.stroke();
      drawBrow(92, 90, 22, 0.06, '#f8fafc'); drawBrow(164, 90, 22, -0.06, '#f8fafc');
      drawAlmondEye(94, 118, 16, 13, '#7dd3fc', '#38bdf8', '#0f172a', 0, '#1f1610');
      drawAlmondEye(162, 118, 16, 13, '#7dd3fc', '#38bdf8', '#0f172a', 0, '#1f1610');
      ctx.strokeStyle = '#271c15'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(94, 118, 25, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(162, 118, 25, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(119, 116); ctx.lineTo(137, 116); ctx.stroke();
      ctx.fillStyle = '#e07a70'; ctx.beginPath(); ctx.ellipse(128, 148, 12, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7c3228'; ctx.beginPath(); ctx.roundRect(102, 176, 52, 18, 8); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(112, 179, 12, 8); ctx.fillRect(132, 179, 12, 8);
    }
    ctx.restore();
  }, false);
  const isMetalFace = (id === 'demon' || id === 'ultra');
  faceMatCache[id] = createBotWToonMat({
    map: tex,
    emissive: (id === 'demon' || id === 'smoke') ? 0x521808 : 0x000000,
    emissiveIntensity: (id === 'demon' || id === 'smoke') ? 0.36 : 0,
    bandThreshold: 0.02,
    bandSoftness: 0.12,
    rim: true,
    rimStrength: isMetalFace ? 0.36 : 0.30,
    rimPower: 2.55,
    specStrength: isMetalFace ? 0.62 : 0.10,
    metalness: isMetalFace ? 0.82 : 0.0,
    specColor: id === 'ultra' ? 0xffe484 : (id === 'demon' ? 0xffcca0 : 0xfff6dc),
    inkEdge: true
  });
  return faceMatCache[id];
}

export function getPS2ChampionArmorMat(id) {
  if (armorMatCache[id]) return armorMatCache[id];
  const p = CHAMP_PALETTES[id] || CHAMP_PALETTES.jb;
  if (!canCanvas()) { armorMatCache[id] = makeFlatMat({ color: p.armor }); return armorMatCache[id]; }

  const baseHex = '#' + p.armor.toString(16).padStart(6, '0');
  const accHex = '#' + p.accent.toString(16).padStart(6, '0');
  const trimHex = '#' + p.trim.toString(16).padStart(6, '0');

  // Smooth 512x512 hand-painted BotW outfit/armor cloth & plate texture (applied directly to Beta_Surface!)
  const tex = makeSmoothCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, w, h);
    // Soft vertical painterly fabric/plate gradient
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255, 252, 236, 0.22)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(1, 'rgba(18, 22, 36, 0.26)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // Subtle cloth folds / panel seam shading
    for (let i = 0; i < 16; i++) {
      const fx = i * 32 + 12;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,20,32,0.08)';
      ctx.fillRect(fx, 0, 14, h);
    }

    if (id === 'jb') {
      // Edgerunners neon-yellow jacket panels + slate center + cyan glowing seams
      ctx.fillStyle = '#0f172a'; ctx.fillRect(184, 0, 144, h);
      ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 174, h); ctx.fillRect(338, 0, 174, h);
      ctx.fillStyle = '#22d3ee'; ctx.fillRect(172, 0, 12, h); ctx.fillRect(328, 0, 12, h);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 384, w, 128);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, 128, 336); ctx.strokeRect(360, 24, 128, 336);
    } else if (id === 'abu') {
      // Ivory-gold sovereign plate + emerald trim filigree
      ctx.fillStyle = accHex; ctx.fillRect(0, 0, w, 46); ctx.fillRect(0, 466, w, 46);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(0, 44, w, 8); ctx.fillRect(0, 458, w, 8);
      ctx.fillStyle = trimHex;
      for (let i = 0; i < w; i += 128) {
        ctx.beginPath(); ctx.moveTo(i + 64, 120); ctx.lineTo(i + 96, 172); ctx.lineTo(i + 64, 224); ctx.lineTo(i + 32, 172); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(i + 64, 290); ctx.lineTo(i + 96, 342); ctx.lineTo(i + 64, 394); ctx.lineTo(i + 32, 342); ctx.closePath(); ctx.fill();
      }
    } else if (id === 'uncle_lu') {
      ctx.fillStyle = '#f1f5f9'; ctx.fillRect(0, 0, w, 96);
      ctx.strokeStyle = accHex; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(64, 0); ctx.lineTo(64, 248); ctx.lineTo(188, 248); ctx.moveTo(384, 148); ctx.lineTo(384, 512); ctx.moveTo(288, 336); ctx.lineTo(384, 336); ctx.stroke();
      ctx.fillStyle = '#d97706'; for (let i = 36; i < 480; i += 108) { ctx.beginPath(); ctx.arc(i, 96, 10, 0, Math.PI * 2); ctx.fill(); }
    } else if (id === 'icy_bur') {
      ctx.fillStyle = '#1e3a5f'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#334155'; ctx.fillRect(0, 152, w, 34); ctx.fillRect(0, 356, w, 34);
      ctx.strokeStyle = accHex; ctx.lineWidth = 8;
      for (let i = 32; i < w; i += 96) { ctx.beginPath(); ctx.moveTo(i, 169); ctx.lineTo(i + 48, 169); ctx.stroke(); }
      ctx.fillStyle = 'rgba(241,245,249,0.28)';
      for (let i = 0; i < 42; i++) { ctx.beginPath(); ctx.arc(hash(i, 2, 500) * w, hash(i, 3, 501) * h, 4 + hash(i, 4, 502) * 5, 0, Math.PI * 2); ctx.fill(); }
    } else if (id === 'demon') {
      ctx.fillStyle = '#334155'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 212, w, 44); ctx.fillRect(224, 0, 64, h);
      ctx.fillStyle = '#ff6a00'; ctx.fillRect(72, 128, 104, 14); ctx.fillRect(336, 332, 104, 14);
      ctx.fillStyle = '#cbd5e1'; [[48, 36], [464, 36], [48, 468], [464, 468]].forEach(([rx, ry]) => { ctx.beginPath(); ctx.arc(rx, ry, 10, 0, Math.PI * 2); ctx.fill(); });
    } else if (id === 'ultra') {
      ctx.fillStyle = '#b91c1c'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = accHex; ctx.fillRect(0, 192, w, 44); ctx.fillRect(224, 0, 64, h);
      ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 6; ctx.strokeRect(0, 192, w, 44);
      ctx.fillStyle = '#45e0f0'; ctx.fillRect(244, 0, 24, h);
    } else if (id === 'smoke') {
      ctx.fillStyle = '#2e1f47'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1f1530'; for (let x = 0; x < w; x += 48) ctx.fillRect(x, 368, 30, 144);
      ctx.strokeStyle = trimHex; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, 416); ctx.lineTo(w, 416); ctx.stroke();
      ctx.fillStyle = accHex; for (let x = 36; x < w; x += 96) { ctx.beginPath(); ctx.moveTo(x + 12, 168); ctx.lineTo(x + 28, 208); ctx.lineTo(x + 12, 248); ctx.lineTo(x - 4, 208); ctx.closePath(); ctx.fill(); }
    } else if (id === 'sprite626') {
      ctx.fillStyle = '#536b30'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#455a23';
      for (let y = 0; y < h; y += 32) for (let x = (y % 64 === 0 ? 0 : 16); x < w; x += 32) ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = '#7c4d2b'; ctx.beginPath(); ctx.roundRect(320, 288, 96, 96, 14); ctx.fill();
      ctx.fillStyle = '#f1f5f9'; [[334, 302], [402, 302], [334, 370], [402, 370]].forEach(([bx, by]) => { ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill(); });
    } else if (id === 'jay_money') {
      ctx.fillStyle = '#1f242e'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#475569'; for (let x = 24; x < w; x += 44) ctx.fillRect(x, 0, 5, h);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(176, 0, 160, 256);
      ctx.fillStyle = '#10b981'; ctx.fillRect(232, 0, 48, 290);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(192, 16, 128, 14);
      [[142, 336], [362, 336]].forEach(([bx, by]) => { ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.fill(); });
    } else if (id === 'king_jan_un') {
      ctx.fillStyle = '#2d3b30'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(74, 0); ctx.lineTo(512, 438); ctx.lineTo(512, 512); ctx.lineTo(438, 512); ctx.lineTo(0, 74); ctx.closePath(); ctx.fill();
      const mc = ['#fbbf24', '#38bdf8', '#facc15', '#ef4444'];
      for (let m = 0; m < 6; m++) { ctx.fillStyle = mc[m % mc.length]; ctx.beginPath(); ctx.roundRect(288 + (m % 3) * 62, 92 + Math.floor(m / 3) * 96, 40, 58, 8); ctx.fill(); }
    }
  });
  tex.repeat.set(2, 2);
  tex.anisotropy = 8;
  const armorMetal = { jb: 0.72, demon: 0.88, ultra: 0.86, abu: 0.82, uncle_lu: 0.48, icy_bur: 0.38 }[id] ?? 0.22;
  const armorSpec  = { jb: 0.58, demon: 0.72, ultra: 0.74, abu: 0.68, uncle_lu: 0.44, icy_bur: 0.40 }[id] ?? 0.28;
  const armorSpecCol = { jb: 0xffe48a, demon: 0xffd2a0, ultra: 0xffe484, abu: 0xffe896, uncle_lu: 0xc8f4ff, icy_bur: 0xdcf4ff }[id] ?? 0xfff6dc;
  armorMatCache[id] = createBotWToonMat({
    color: 0xffffff,
    map: tex,
    emissive: p.emissive,
    emissiveIntensity: id === 'demon' ? 0.36 : 0.10,
    rim: true,
    rimStrength: 0.38,
    rimPower: 2.45,
    specStrength: armorSpec,
    metalness: armorMetal,
    specColor: armorSpecCol,
    inkEdge: true
  });
  return armorMatCache[id];
}
