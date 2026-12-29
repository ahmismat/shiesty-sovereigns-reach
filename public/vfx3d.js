import * as THREE from 'three';

// v=93 Snappy Combat Micro-Timing & Ink-Contrast VFX Engine (zero pow() ALU, zero updateVFX allocs!)
// - Tuned hit_impact, combo_link, flash_burst & dash_afterimage snaps + crisp calligraphic ink rims.
// - Tiny-scale (scale.x/y <= 0.015) + opacity <= 0.015 visibility skip across combat VFX & pooled bursts.
// - Soft-eviction cap (SOFT_ACTIVE_CAP = 30) retires oldest Priority-1 bursts under 3+ hero CC/Q/W pressure; hard cap = 48.

const MAX_ACTIVE_VFX = 48;
const SOFT_ACTIVE_CAP = 30;

const V_GEOS = {
  sphere: new THREE.SphereGeometry(1, 10, 8),
  oct: new THREE.OctahedronGeometry(1, 0),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  openCyl: new THREE.CylinderGeometry(1, 1, 1, 14, 1, true),
  taperCyl: new THREE.CylinderGeometry(0.68, 1.0, 1, 14, 1, true),
  cone: new THREE.ConeGeometry(1, 1, 7),
  ring: new THREE.RingGeometry(0.92, 1.0, 20),
  turretRing: new THREE.RingGeometry(0.991, 1.0, 48),
  turretInner: new THREE.RingGeometry(0.96, 1.0, 24),
  plane: new THREE.PlaneGeometry(1, 1),
  torus: new THREE.TorusGeometry(1, 0.08, 6, 20),
  torusThin: new THREE.TorusGeometry(1, 0.045, 5, 18)
};

function makeTex(key, size, drawFn, height = size) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  drawFn(ctx, size, height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  t.userData = { vfxKey: key };
  return t;
}

function buildVFXTextures() {
  // 1. Exponential soft radial white-hot bloom core
  const softGlow = makeTex('softGlow', 256, (ctx, s) => {
    const h = s / 2;
    const g = ctx.createRadialGradient(h, h, 2, h, h, h);
    g.addColorStop(0.0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.34)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.08)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // 2. Razor-bright swept crescent blade/scythe slash smear with soft calligraphic ink taper & wake
  const slashArc = makeTex('slashArc', 256, (ctx, s) => {
    const cx = s * 0.5, cy = s * 0.56;
    for (let i = 0; i < 160; i++) {
      const f = i / 159;
      const ang = -Math.PI * 0.90 + f * Math.PI * 0.80;
      const taper = Math.sin(f * Math.PI);
      const inkTaper = taper * taper;
      const rOut = s * 0.43;
      const rMid = rOut - (4 + taper * 54);
      const x1 = cx + Math.cos(ang) * rOut;
      const y1 = cy + Math.sin(ang) * rOut;
      const x2 = cx + Math.cos(ang) * rMid;
      const y2 = cy + Math.sin(ang) * rMid;
      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0.0, `rgba(255,255,255,${(0.98 * Math.min(1, taper * 1.65)).toFixed(3)})`);
      grad.addColorStop(0.22, `rgba(255,255,255,${(0.80 * taper).toFixed(3)})`);
      grad.addColorStop(0.62, `rgba(255,255,255,${(0.26 * inkTaper).toFixed(3)})`);
      grad.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.0 + taper * 3.0;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    // Tapered razor leading edge (breaks smoothly to needle tips instead of blunt ends!)
    ctx.lineCap = 'round';
    for (let i = 0; i < 64; i++) {
      const f0 = i / 64, f1 = (i + 1) / 64;
      const midT = Math.sin(((f0 + f1) * 0.5) * Math.PI);
      const a0 = -Math.PI * 0.89 + f0 * Math.PI * 0.78;
      const a1 = -Math.PI * 0.89 + f1 * Math.PI * 0.78;
      ctx.strokeStyle = `rgba(255,255,255,${(0.45 + 0.55 * midT).toFixed(3)})`;
      ctx.lineWidth = 0.8 + midT * 4.6;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.425, a0, a1);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.44)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.365, -Math.PI * 0.80, -Math.PI * 0.20);
    ctx.stroke();
  });

  // 3. Geometric arcane rune circle (hairline concentric rings + cardinal glyphs)
  const runeCircle = makeTex('runeCircle', 256, (ctx, s) => {
    const h = s / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.94)';
    ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.arc(h, h, h * 0.88, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(h, h, h * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(h, h, h * 0.54, 0, Math.PI * 2); ctx.stroke();
    const g = ctx.createRadialGradient(h, h, h * 0.72, h, h, h * 0.98);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.32)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.58)';
    ctx.lineWidth = 2.4;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const a = (i / 4) * Math.PI * 2 + k * (Math.PI / 4);
        const px = h + Math.cos(a) * h * 0.78;
        const py = h + Math.sin(a) * h * 0.78;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r0 = i % 4 === 0 ? h * 0.62 : h * 0.72;
      const r1 = i % 4 === 0 ? h * 0.94 : h * 0.86;
      ctx.beginPath();
      ctx.moveTo(h + Math.cos(a) * r0, h + Math.sin(a) * r0);
      ctx.lineTo(h + Math.cos(a) * r1, h + Math.sin(a) * r1);
      ctx.stroke();
    }
  });

  // 4. Radial impact shockwave ring with crisp edge & outward speed-lines
  const shockwave = makeTex('shockwave', 256, (ctx, s) => {
    const h = s / 2;
    const g = ctx.createRadialGradient(h, h, h * 0.42, h, h, h * 0.96);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.20)');
    g.addColorStop(0.82, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.90, 'rgba(255,255,255,0.58)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (i % 3) * 0.04;
      const len = i % 2 === 0 ? 0.22 : 0.13;
      ctx.lineWidth = i % 2 === 0 ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.moveTo(h + Math.cos(a) * h * (0.86 - len), h + Math.sin(a) * h * (0.86 - len));
      ctx.lineTo(h + Math.cos(a) * h * 0.95, h + Math.sin(a) * h * 0.95);
      ctx.stroke();
    }
  });

  // 5. Elongated needle-spark streak for directional impact bursts & comet tails
  const sparkStreak = makeTex('sparkStreak', 128, (ctx, s) => {
    const h = s / 2;
    const g = ctx.createRadialGradient(h * 1.15, h, 2, h, h, h);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.translate(h, h);
    ctx.scale(1.0, 0.22);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, h, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.98)';
    ctx.beginPath(); ctx.ellipse(h * 1.05, h, h * 0.34, h * 0.075, 0, 0, Math.PI * 2); ctx.fill();
  });

  // 6. Layered soft wispy cloud puff (fire, frost mist, smoke, landing dust)
  const smokeWisp = makeTex('smokeWisp', 256, (ctx, s) => {
    const puffs = [
      [0.50, 0.50, 0.34, 0.42],
      [0.36, 0.46, 0.25, 0.32],
      [0.64, 0.48, 0.26, 0.30],
      [0.48, 0.34, 0.24, 0.28],
      [0.52, 0.65, 0.24, 0.26],
      [0.32, 0.62, 0.18, 0.22],
      [0.68, 0.60, 0.19, 0.22]
    ];
    puffs.forEach(([px, py, rad, a]) => {
      const gx = px * s, gy = py * s, r = rad * s;
      const g = ctx.createRadialGradient(gx, gy, r * 0.08, gx, gy, r);
      g.addColorStop(0.0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.55, `rgba(255,255,255,${(a * 0.5).toFixed(3)})`);
      g.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
  });

  // 7. Jagged branching high-voltage lightning bolt on transparent canvas
  const lightningBolt = makeTex('lightningBolt', 256, (ctx, s) => {
    const pts = [[s * 0.5, 4]];
    let cx = s * 0.5;
    for (let y = 24; y < s - 16; y += 22) {
      cx = s * 0.5 + ((Math.sin(y * 0.37) * 0.6 + Math.cos(y * 0.91) * 0.4) * s * 0.14);
      pts.push([cx, y]);
    }
    pts.push([s * 0.5, s - 4]);
    const drawChain = (arr, w, alpha) => {
      ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      arr.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.stroke();
    };
    const branches = [
      [pts[2], [pts[2][0] - 42, pts[2][1] + 28], [pts[2][0] - 62, pts[2][1] + 64]],
      [pts[5], [pts[5][0] + 46, pts[5][1] + 26], [pts[5][0] + 66, pts[5][1] + 58]],
      [pts[7], [pts[7][0] - 34, pts[7][1] + 32]]
    ];
    drawChain(pts, 18, 0.25);
    drawChain(pts, 9, 0.62);
    drawChain(pts, 3.8, 1.0);
    branches.forEach((b) => {
      drawChain(b, 8, 0.22);
      drawChain(b, 2.5, 0.92);
    });
  });

  // 8. Jagged radial ground impact cracks with glowing energy veins
  const groundCrack = makeTex('groundCrack', 256, (ctx, s) => {
    const h = s / 2;
    for (let i = 0; i < 10; i++) {
      let a = (i / 10) * Math.PI * 2 + (i % 3) * 0.14;
      let cx = h, cy = h;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let st = 0; st < 5; st++) {
        const len = 18 + ((i * 7 + st * 13) % 16);
        a += ((st % 2 === 0 ? 1 : -1) * 0.25);
        cx += Math.cos(a) * len; cy += Math.sin(a) * len;
        ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 10.5; ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3.2; ctx.stroke();
    }
    const g = ctx.createRadialGradient(h, h, 2, h, h, 38);
    g.addColorStop(0, 'rgba(255,255,255,0.96)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  });

  // 9. Cel-shaded swirling BotW wind-leaf burst
  const leafBurst = makeTex('leafBurst', 256, (ctx, s) => {
    const h = s / 2;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const rad = 46 + (i % 3) * 24;
      ctx.save();
      ctx.translate(h + Math.cos(a) * rad, h + Math.sin(a) * rad);
      ctx.rotate(a + Math.PI * 0.65);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.94)' : 'rgba(220,255,230,0.82)';
      ctx.beginPath(); ctx.ellipse(0, 0, 18, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.68)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(h, h, 64, 0, Math.PI * 1.45); ctx.stroke();
  });

  // 10. Crisp geometric 6-sided targeting & combo-primer hex reticle
  const hexRing = makeTex('hexRing', 256, (ctx, s) => {
    const h = s / 2;
    const drawHex = (r, w, a) => {
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const x = h + Math.cos(ang) * r, y = h + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = w; ctx.stroke();
    };
    drawHex(h * 0.86, 6, 0.96);
    drawHex(h * 0.68, 2.5, 0.62);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(h + Math.cos(ang) * h * 0.56, h + Math.sin(ang) * h * 0.56);
      ctx.lineTo(h + Math.cos(ang) * h * 0.95, h + Math.sin(ang) * h * 0.95);
      ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineWidth = 4; ctx.stroke();
    }
  });

  // 11. BotW Sheikah-inspired ancient compass rune ring (tp_channel_beam, tp_arrive, soul_secure)
  const sheikahRune = makeTex('sheikahRune', 256, (ctx, s) => {
    const h = s / 2;
    const g = ctx.createRadialGradient(h, h, h * 0.60, h, h, h * 0.98);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.30)');
    g.addColorStop(0.84, 'rgba(255,255,255,0.68)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // Concentric crisp rings
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.arc(h, h, h * 0.89, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(h, h, h * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(h, h, h * 0.44, 0, Math.PI * 2); ctx.stroke();
    // Broken ancient glyph arcs between rings
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 6.0;
    ctx.lineCap = 'butt';
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2 + 0.06;
      const span = (i % 3 === 0) ? 0.32 : 0.16;
      ctx.beginPath(); ctx.arc(h, h, h * 0.805, a0, a0 + span); ctx.stroke();
    }
    // 4 cardinal Sheikah diamond notches
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.save();
      ctx.translate(h + Math.cos(a) * h * 0.58, h + Math.sin(a) * h * 0.58);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.beginPath();
      ctx.moveTo(11, 0); ctx.lineTo(0, 7); ctx.lineTo(-11, 0); ctx.lineTo(0, -7);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.86)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(h + Math.cos(a) * h * 0.44, h + Math.sin(a) * h * 0.44);
      ctx.lineTo(h + Math.cos(a) * h * 0.96, h + Math.sin(a) * h * 0.96);
      ctx.stroke();
    }
    // Inner subtle diamond eye motif
    ctx.strokeStyle = 'rgba(255,255,255,0.84)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(h - 24, h); ctx.quadraticCurveTo(h, h - 18, h + 24, h);
    ctx.quadraticCurveTo(h, h + 18, h - 24, h); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(h, h, 6, 0, Math.PI * 2); ctx.fill();
  });

  // 12. Radiant healing ground wave ring with delicate floating leaf/cross pips
  const healWave = makeTex('healWave', 256, (ctx, s) => {
    const h = s / 2;
    const g = ctx.createRadialGradient(h, h, h * 0.40, h, h, h * 0.96);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.80, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.92, 'rgba(255,255,255,0.40)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(h, h, h * 0.64, 0, Math.PI * 2); ctx.stroke();
    // 8 soft plus pips around the perimeter
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = h + Math.cos(a) * h * 0.78;
      const py = h + Math.sin(a) * h * 0.78;
      ctx.fillRect(px - 2.5, py - 9, 5, 18);
      ctx.fillRect(px - 9, py - 2.5, 18, 5);
    }
  });

  // 13. Crisp glowing 4-point healing cross / chime star sprite
  const healCross = makeTex('healCross', 128, (ctx, s) => {
    const h = s / 2;
    const g = ctx.createRadialGradient(h, h, 2, h, h, h * 0.85);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.38)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.98)';
    ctx.beginPath();
    ctx.moveTo(h, 10); ctx.quadraticCurveTo(h + 10, h - 10, s - 10, h);
    ctx.quadraticCurveTo(h + 10, h + 10, h, s - 10);
    ctx.quadraticCurveTo(h - 10, h + 10, 10, h);
    ctx.quadraticCurveTo(h - 10, h - 10, h, 10);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(h - 6, 22, 12, s - 44);
    ctx.fillRect(22, h - 6, s - 44, 12);
  });

  // 14. Razor-sharp jagged crimson shatter X-cross (soul_deny, boss_stagger, crits)
  const shatterCross = makeTex('shatterCross', 256, (ctx, s) => {
    const h = s / 2;
    const g = ctx.createRadialGradient(h, h, 4, h, h, h * 0.86);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.36)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const drawArm = (ang, len, w, jagged) => {
      ctx.save(); ctx.translate(h, h); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.beginPath();
      ctx.moveTo(0, -w);
      ctx.lineTo(len * 0.35, -w * 0.85 - jagged);
      ctx.lineTo(len * 0.68, -w * 0.45 + jagged * 0.6);
      ctx.lineTo(len, 0);
      ctx.lineTo(len * 0.68, w * 0.45 + jagged * 0.5);
      ctx.lineTo(len * 0.35, w * 0.85 - jagged * 0.5);
      ctx.lineTo(0, w);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * 0.25 + i * Math.PI * 0.5;
      drawArm(a, h * 0.94, 16, 8);
      drawArm(a + Math.PI * 0.25, h * 0.56, 7, 5);
    }
    ctx.fillStyle = 'rgba(255,255,255,1.0)';
    ctx.beginPath();
    ctx.arc(h, h, 18, 0, Math.PI * 2); ctx.fill();
  });

  // 15. Soft vertical feathered energy pillar gradient (for billboard beam accents)
  const beamGrad = makeTex('beamGrad', 128, (ctx, w, h) => {
    const gX = ctx.createLinearGradient(0, 0, w, 0);
    gX.addColorStop(0.0, 'rgba(255,255,255,0)');
    gX.addColorStop(0.28, 'rgba(255,255,255,0.38)');
    gX.addColorStop(0.50, 'rgba(255,255,255,1.0)');
    gX.addColorStop(0.72, 'rgba(255,255,255,0.38)');
    gX.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = gX;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';
    const gY = ctx.createLinearGradient(0, 0, 0, h);
    gY.addColorStop(0.0, 'rgba(255,255,255,0)');
    gY.addColorStop(0.25, 'rgba(255,255,255,0.75)');
    gY.addColorStop(0.85, 'rgba(255,255,255,1.0)');
    gY.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = gY;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }, 256);

  // 16. Bright faceted soul/chime starburst core (soul_secure, minion_death, tp motes)
  const soulOrb = makeTex('soulOrb', 128, (ctx, s) => {
    const h = s / 2;
    const g = ctx.createRadialGradient(h, h, 2, h, h, h * 0.92);
    g.addColorStop(0.0, 'rgba(255,255,255,1)');
    g.addColorStop(0.24, 'rgba(255,255,255,0.88)');
    g.addColorStop(0.52, 'rgba(255,255,255,0.28)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // Crisp 8-ray chime diamond flare
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? h * 0.92 : h * 0.56;
      const wid = i % 2 === 0 ? 7 : 4;
      ctx.save(); ctx.translate(h, h); ctx.rotate(a);
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath();
      ctx.moveTo(0, -wid); ctx.lineTo(len, 0); ctx.lineTo(0, wid);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  });

  // 17. Painterly calligraphic BotW ink-flare contrast ring (tapered brush crescents, NormalBlending behind bright cores!)
  const inkFlare = makeTex('inkFlare', 256, (ctx, s) => {
    const h = s / 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2 + 0.08;
      const span = 0.62 + (i % 2) * 0.16;
      const rad = h * (0.64 + (i % 3) * 0.04);
      const peakW = 14.5 - (i % 2) * 4.0;
      const segs = 16;
      for (let j = 0; j < segs; j++) {
        const f0 = j / segs, f1 = (j + 1) / segs;
        const tp = Math.sin(((f0 + f1) * 0.5) * Math.PI);
        ctx.strokeStyle = `rgba(255,255,255,${(0.28 + 0.62 * tp).toFixed(3)})`;
        ctx.lineWidth = 1.2 + tp * peakW;
        ctx.beginPath();
        ctx.arc(h, h, rad + (tp - 0.5) * 3.0, a0 + f0 * span, a0 + f1 * span);
        ctx.stroke();
      }
    }
    // Radiating tapered ink burst flicks with needle tips
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.11;
      const r0 = h * 0.45;
      const r1 = h * (i % 2 === 0 ? 0.94 : 0.78);
      const w = i % 2 === 0 ? 7.2 : 4.2;
      ctx.save(); ctx.translate(h, h); ctx.rotate(a);
      const fg = ctx.createLinearGradient(r0, 0, r1, 0);
      fg.addColorStop(0.0, 'rgba(255,255,255,0.88)');
      fg.addColorStop(0.65, 'rgba(255,255,255,0.68)');
      fg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(r0, -w);
      ctx.quadraticCurveTo(r0 + (r1 - r0) * 0.45, -w * 0.45, r1, 0);
      ctx.quadraticCurveTo(r0 + (r1 - r0) * 0.45, w * 0.45, r0, w);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  });

  return {
    softGlow, slashArc, runeCircle, shockwave, sparkStreak, smokeWisp,
    lightningBolt, groundCrack, leafBurst, hexRing,
    sheikahRune, healWave, healCross, shatterCross, beamGrad, soulOrb, inkFlare
  };
}

export const VFX_TEX = buildVFXTextures();

// ============================================================================
// SHARED GLSL SHADER DEFINITIONS (compiled ONCE across the entire game!)
// ============================================================================
const vfxTimeUniform = { value: 0 };

const BEAM_VERT = `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalV = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BEAM_FRAG = `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSpeed;
  uniform float uProgress;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main() {
    float ndv = abs(dot(normalize(vNormalV), normalize(vViewPos)));
    float core = ndv * mix(1.0, ndv, 0.38);
    float vFade = smoothstep(0.0, 0.09, vUv.y) * (1.0 - smoothstep(0.56, 1.0, vUv.y));
    float helix1 = 0.5 + 0.5 * sin(vUv.x * 18.8496 + vUv.y * 10.0 - uTime * uSpeed * 2.4);
    float helix2 = 0.5 + 0.5 * sin(vUv.x * 25.1327 - vUv.y * 6.5 + uTime * uSpeed * 1.7);
    float band = 0.5 + 0.5 * sin(vUv.y * 16.0 - uTime * uSpeed * 3.6);
    float collar = exp(-vUv.y * 9.5) * 0.88;
    float burstPunch = 1.0 + (1.0 - smoothstep(0.0, 0.22, uProgress)) * 0.48;
    float energy = 0.42 + 0.36 * (helix1 * helix1) + 0.22 * helix2 * band + collar;
    vec3 col = mix(uColor, vec3(1.0, 0.97, 0.84), clamp(core * 0.58 + collar * 0.58 + band * 0.14, 0.0, 0.93));
    float alpha = core * vFade * energy * burstPunch * uOpacity;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

const RING_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// uStyle: 0=crisp double-edge shockwave, 1=tri-layer emerald-gold heal wave, 2=Sheikah dial rune, 3=jagged shatter flare
// v=84: zero pow() calls -> fast algebraic squaring + crisp BotW sparkle modulation
const RING_FRAG = `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uProgress;
  uniform float uStyle;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float ang = atan(p.y, p.x);
    vec3 col = uColor;
    float a = 0.0;
    if (uStyle < 0.5) {
      float lead = mix(0.18, 0.90, clamp(uProgress, 0.0, 1.0));
      float trail = max(0.04, lead - 0.13);
      float d1 = (r - lead) * 18.0;
      float d2 = (r - trail) * 22.0;
      float ring = exp(-d1 * d1);
      float echo = exp(-d2 * d2) * 0.45;
      float wake = smoothstep(lead - 0.36, lead, r) * (1.0 - smoothstep(lead, lead + 0.03, r)) * 0.34;
      float streak = 0.72 + 0.28 * sin(ang * 20.0 + uProgress * 2.0);
      float sparkle = 0.88 + 0.12 * sin(ang * 12.0 - uTime * 3.0);
      a = (ring * 1.14 * sparkle + echo + wake * streak) * uOpacity;
      col = mix(uColor, vec3(1.0, 0.97, 0.86), clamp(ring * 0.74 + echo * 0.32, 0.0, 0.92));
    } else if (uStyle < 1.5) {
      float lead1 = mix(0.16, 0.93, clamp(uProgress, 0.0, 1.0));
      float lead2 = max(0.05, lead1 - 0.19);
      float lead3 = max(0.02, lead1 - 0.36);
      float d1 = (r - lead1) * 15.0;
      float d2 = (r - lead2) * 18.0;
      float d3 = (r - lead3) * 20.0;
      float w1 = exp(-d1 * d1);
      float w2 = exp(-d2 * d2) * 0.74;
      float w3 = exp(-d3 * d3) * 0.40;
      float fill = smoothstep(lead3, lead1, r) * (1.0 - smoothstep(lead1, lead1 + 0.04, r)) * 0.20;
      float ct = max(0.0, cos(ang * 4.0 + uTime * 1.4));
      float ct2 = ct * ct;
      float tick = 0.80 + 0.24 * (ct2 * ct2);
      a = (w1 * 1.10 + w2 + w3 + fill) * tick * uOpacity;
      col = mix(uColor, vec3(1.0, 0.91, 0.44), clamp(w2 * 0.88 + w1 * 0.44, 0.0, 0.93));
    } else if (uStyle < 2.5) {
      float pulse = 0.72 + 0.07 * sin(uTime * 5.8);
      float dO = (r - 0.87) * 20.0;
      float dI = (r - pulse) * 22.0;
      float dM = (r - 0.60) * 18.0;
      float dT = (r - 0.44) * 20.0;
      float outer = exp(-dO * dO);
      float inner = exp(-dI * dI);
      float segA = smoothstep(-0.12, 0.26, sin(ang * 8.0 + uTime * 2.8));
      float segB = smoothstep(0.15, 0.55, cos(ang * 12.0 - uTime * 3.6));
      float mid = exp(-dM * dM) * segA * 0.80;
      float ticks = exp(-dT * dT) * segB * 0.70;
      a = (outer * 1.04 + inner * 0.72 + mid + ticks) * uOpacity;
      col = mix(uColor, vec3(1.0, 0.92, 0.56), clamp(mid * 0.84 + ticks * 0.92 + outer * 0.28, 0.0, 0.93));
    } else {
      float spike = 0.095 * sin(ang * 8.0 + uTime * 10.0) + 0.055 * cos(ang * 16.0 - uTime * 7.5);
      float lead = mix(0.18, 0.84, clamp(uProgress, 0.0, 1.0)) + spike;
      float d1 = (r - lead) * 19.0;
      float d2 = (r - (lead + 0.09)) * 26.0;
      float ring = exp(-d1 * d1);
      float outerEcho = exp(-d2 * d2) * 0.38;
      float core = smoothstep(0.46, 0.0, r) * (1.0 - clamp(uProgress * 1.8, 0.0, 1.0)) * 0.80;
      a = (ring * 1.16 + outerEcho + core) * uOpacity;
      col = mix(uColor, vec3(1.0, 0.96, 0.89), clamp(ring * 0.64 + core * 0.86, 0.0, 0.95));
    }
    if (a < 0.008) discard;
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  }
`;

const _tmpColor = new THREE.Color();
function safeColorHex(c, fallback) {
  if (c === undefined || c === null) return fallback;
  try {
    _tmpColor.set(c);
    return _tmpColor.getHex();
  } catch (_) {
    return fallback;
  }
}

// Priority weights for strict MAX_ACTIVE_VFX = 48 eviction
const HIGH_PRI = new Set([
  'tp_channel_beam', 'tp_arrive', 'leviathan_slam', 'guardian_breath',
  'boss_stagger', 'boss_slam', 'boss_eruption',
  'kill_pillar', 'combo_finisher', 'soul_secure', 'soul_deny',
  'jb_r', 'abu_r', 'lu_r', 'icy_r', 'demon_r', 'ultra_r', 'smoke_r', 'gp_r', 'jm_r', 'kju_r'
]);
const MED_PRI = new Set([
  'medic_heal_pulse', 'level_up', 'perfect_dodge', 'combo_link', 'flash_burst',
  'double_jump', 'tree_leap', 'aerial_cast',
  'jb_q', 'jb_w', 'jb_e', 'abu_q', 'abu_w', 'abu_e', 'lu_q', 'lu_w', 'lu_e',
  'icy_q', 'icy_w', 'icy_e', 'demon_q', 'demon_w', 'demon_e', 'ultra_q', 'ultra_w', 'ultra_e',
  'smoke_q', 'smoke_w', 'smoke_e', 'gp_q', 'gp_w', 'gp_e', 'jm_q', 'jm_w', 'jm_e', 'kju_q', 'kju_w', 'kju_e'
]);
function getVFXPriority(kind) {
  if (HIGH_PRI.has(kind)) return 3;
  if (MED_PRI.has(kind)) return 2;
  return 1;
}

// ============================================================================
// MATERIAL FREE-LIST POOL (ZERO material allocation/dispose churn after warmup!)
// ============================================================================
function createMaterialPool() {
  const texPools = new Map();
  const solidOpaquePool = [];
  const solidTransPool = [];
  const beamPool = [];
  const ringPool = [];

  function acquireTex(tex, color, opacity = 0.95, additive = true, doubleSide = true) {
    const tKey = tex?.userData?.vfxKey || 'none';
    const key = `${tKey}|${additive ? 1 : 0}|${doubleSide ? 1 : 0}`;
    let list = texPools.get(key);
    let m;
    if (list && list.length > 0) {
      m = list.pop();
      m.color.set(color);
      m.opacity = opacity;
    } else {
      m = new THREE.MeshBasicMaterial({
        color,
        map: tex || null,
        transparent: true,
        opacity,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide
      });
      m.userData = { poolType: 'tex', poolKey: key, baseOpacity: opacity };
    }
    m.userData.baseOpacity = opacity;
    return m;
  }

  function acquireSolid(color, emissive = color, ei = 1.9, opacity = 1.0) {
    const isTrans = opacity < 0.999;
    const pool = isTrans ? solidTransPool : solidOpaquePool;
    let m;
    if (pool.length > 0) {
      m = pool.pop();
      m.color.set(color);
      m.emissive.set(emissive);
      m.emissiveIntensity = ei;
      m.opacity = opacity;
    } else {
      m = new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: ei,
        roughness: 0.28,
        metalness: 0.35,
        flatShading: true,
        transparent: isTrans,
        opacity
      });
      m.userData = { poolType: isTrans ? 'solidT' : 'solidO', baseOpacity: opacity };
    }
    m.userData.baseOpacity = opacity;
    return m;
  }

  function acquireBeam(color, opacity = 0.85, speed = 3.0) {
    let m;
    if (beamPool.length > 0) {
      m = beamPool.pop();
      m.uniforms.uColor.value.set(color);
      m.uniforms.uOpacity.value = opacity;
      m.uniforms.uSpeed.value = speed;
      m.uniforms.uProgress.value = 0;
    } else {
      m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: vfxTimeUniform,
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
          uSpeed: { value: speed },
          uProgress: { value: 0 }
        },
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG
      });
      m.userData = { poolType: 'beam', isShaderVFX: true, baseOpacity: opacity };
    }
    m.userData.baseOpacity = opacity;
    return m;
  }

  function acquireRing(color, opacity = 0.92, style = 0) {
    let m;
    if (ringPool.length > 0) {
      m = ringPool.pop();
      m.uniforms.uColor.value.set(color);
      m.uniforms.uOpacity.value = opacity;
      m.uniforms.uProgress.value = 0;
      m.uniforms.uStyle.value = style;
    } else {
      m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: vfxTimeUniform,
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
          uProgress: { value: 0 },
          uStyle: { value: style }
        },
        vertexShader: RING_VERT,
        fragmentShader: RING_FRAG
      });
      m.userData = { poolType: 'ring', isShaderVFX: true, baseOpacity: opacity };
    }
    m.userData.baseOpacity = opacity;
    return m;
  }

  function releaseMat(m) {
    if (!m || !m.userData || m.userData.shared) return;
    const pt = m.userData.poolType;
    if (pt === 'tex') {
      const k = m.userData.poolKey;
      let list = texPools.get(k);
      if (!list) { list = []; texPools.set(k, list); }
      if (list.length < 180) list.push(m); else m.dispose();
    } else if (pt === 'solidO') {
      if (solidOpaquePool.length < 64) solidOpaquePool.push(m); else m.dispose();
    } else if (pt === 'solidT') {
      if (solidTransPool.length < 48) solidTransPool.push(m); else m.dispose();
    } else if (pt === 'beam') {
      if (beamPool.length < 32) beamPool.push(m); else m.dispose();
    } else if (pt === 'ring') {
      if (ringPool.length < 64) ringPool.push(m); else m.dispose();
    }
  }

  return { acquireTex, acquireSolid, acquireBeam, acquireRing, releaseMat };
}

function makeMesh(geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  return m;
}

const EMPTY_ARR = [];
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export function createVFXManager(scene, SCALE) {
  const matPool = createMaterialPool();
  const activeVFX = new Map();
  const activeList = []; // Flat max-48 array -> zero Map.entries() iterator allocations in updateVFX!
  const buffGroupPool = new Map();
  const buffKeyList = [];
  const turretRangePool = new Map();
  const turretLaserPool = [];
  const wardMeshes = new Map();
  const wardKeyList = [];
  const recallPillars = new Map();
  const recallKeyList = [];
  const aliveIds = new Set();
  const evictedIds = new Set();
  const evictedIdList = []; // Flat zero-alloc swap-remove prune list so evicted IDs never thrash respawn
  const aliveChamps = new Set();
  const aliveWards = new Set();
  let spawnCounter = 0;

  // Lightweight scoped helpers that auto-track mats for ZERO-traverse cleanup & fading
  let curFadeMats = null;
  let curShaderMats = null;
  let curAllMats = null;
  const trackMat = (m) => {
    curAllMats.push(m);
    if (m.userData?.isShaderVFX) curShaderMats.push(m);
    else if (m.transparent) curFadeMats.push(m);
    return m;
  };
  const texMat = (tex, color, opacity = 0.95, additive = true, doubleSide = true) =>
    trackMat(matPool.acquireTex(tex, color, opacity, additive, doubleSide));
  const solidMat = (color, emissive = color, ei = 1.9, opacity = 1.0) =>
    trackMat(matPool.acquireSolid(color, emissive, ei, opacity));
  const beamMat = (color, opacity = 0.85, speed = 3.0) =>
    trackMat(matPool.acquireBeam(color, opacity, speed));
  const ringMat = (color, opacity = 0.92, style = 0) =>
    trackMat(matPool.acquireRing(color, opacity, style));

  function addGroundDecal(group, tex, color, size, y = 0.32, opacity = 0.92, additive = true) {
    const m = makeMesh(V_GEOS.plane, texMat(tex, color, opacity, additive), 0, y, 0, size, size, 1, -Math.PI / 2, 0, 0);
    group.add(m);
    return m;
  }

  function addShaderRing(group, color, size, y = 0.36, opacity = 0.94, style = 0) {
    const m = makeMesh(V_GEOS.plane, ringMat(color, opacity, style), 0, y, 0, size, size, 1, -Math.PI / 2, 0, 0);
    group.add(m);
    return m;
  }

  function addEnergyPillar(group, color, height, radius, speed = 3.2, opacity = 0.82, x = 0, z = 0, tapered = false) {
    const geo = tapered ? V_GEOS.taperCyl : V_GEOS.openCyl;
    const m = makeMesh(geo, beamMat(color, opacity, speed), x, height * 0.5, z, radius, height, radius);
    group.add(m);
    return m;
  }

  function addSparkBurst(group, items, count, color, y = 2.4, len = 3.2, spread = 1.6, warmGold = false, minor = false) {
    const n = (curDense && count > 4) ? Math.max(3, Math.ceil(count * 0.5)) : count;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i % 2) * 0.21;
      const spCol = i % 3 === 0 ? 0xffffff : ((warmGold && i % 3 === 1) ? 0xffe07d : color);
      const sp = makeMesh(
        V_GEOS.plane,
        texMat(VFX_TEX.sparkStreak, spCol, 0.96, true),
        Math.cos(a) * spread, y, Math.sin(a) * spread,
        len, len * 0.36, 1, -Math.PI / 2, 0, -a
      );
      sp.userData = { isSpark: true, isMinor: minor, baseLen: len, a, up: 0.35 + (i % 3) * 0.55, baseY: y, spd: 8.0 + (i % 4) * 2.4 };
      group.add(sp);
      items.push(sp);
    }
  }

  function addRisingMotes(group, items, count, tex, colorA, colorB, radius, baseY, riseH, size, modeFlag, additive = true) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const rad = radius * (0.55 + (i % 3) * 0.28);
      const col = i % 2 === 0 ? colorA : colorB;
      const m = makeMesh(
        V_GEOS.plane,
        texMat(tex, col, 0.94, additive),
        Math.cos(a) * rad, baseY, Math.sin(a) * rad,
        size, size, 1, -Math.PI / 3, a, 0
      );
      m.userData = { [modeFlag]: true, a, rad, baseY, riseH, phase: i / count, baseSz: size, spd: 1.8 + (i % 3) * 0.5 };
      group.add(m);
      items.push(m);
    }
  }

  function addCrossBeam(group, tex, color, len, w, y = 2.8, yaw = 0, opacity = 0.92) {
    const midX = Math.sin(yaw) * (len / 2);
    const midZ = Math.cos(yaw) * (len / 2);
    const g = new THREE.Group();
    g.position.set(midX, y, midZ);
    g.rotation.y = yaw;
    const p1 = makeMesh(V_GEOS.plane, texMat(tex, color, opacity, true), 0, 0, 0, w, len, 1, -Math.PI / 2, 0, 0);
    const p2 = makeMesh(V_GEOS.plane, texMat(tex, color, opacity * 0.85, true), 0, 0, 0, w, len, 1, -Math.PI / 2, Math.PI / 2, 0);
    g.add(p1, p2);
    group.add(g);
    return g;
  }

  function addVerticalBolt(group, color, height, width, x = 0, z = 0, opacity = 0.98) {
    const g = new THREE.Group();
    g.position.set(x, height / 2, z);
    const p1 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.lightningBolt, color, opacity, true), 0, 0, 0, width, height, 1);
    const p2 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.lightningBolt, 0xfff6dd, opacity * 0.88, true), 0, 0, 0, width * 0.78, height, 1, 0, Math.PI / 2, 0);
    g.add(p1, p2);
    group.add(g);
    return g;
  }

  // Build angled crossed-plane billboard sprite readable from top-down AND 3/4 MOBA camera
  function addCrossSprite(group, tex, color, size, y, opacity = 0.98, tilt = -Math.PI / 4) {
    const cg = new THREE.Group();
    cg.position.set(0, y, 0);
    const p1 = makeMesh(V_GEOS.plane, texMat(tex, color, opacity, true), 0, 0, 0, size, size, 1, tilt, 0, 0);
    const p2 = makeMesh(V_GEOS.plane, texMat(tex, color, opacity * 0.9, true), 0, 0, 0, size, size, 1, -Math.PI / 2, 0, Math.PI / 4);
    cg.add(p1, p2);
    group.add(cg);
    return cg;
  }

  let curDense = false;
  let curExtreme = false;

  // Painterly BotW calligraphic ink-flare contrast decal (NormalBlending behind bright additive cores!)
  function addInkFlare(group, items, color, size, y = 0.30, opacity = 0.62, hideAt = 0.72, spin = 0.0, skipWhenDense = false) {
    if (skipWhenDense && curDense) return null;
    const m = makeMesh(V_GEOS.plane, texMat(VFX_TEX.inkFlare, color, opacity, false), 0, y, 0, size, size, 1, -Math.PI / 2, 0, spin);
    m.userData = { isInkPop: true, baseSz: size, hideAt, spin };
    group.add(m);
    items.push(m);
    return m;
  }

  function buildVFXActor(ev, isDense = false, isExtreme = false) {
    curDense = isDense;
    curExtreme = isExtreme;
    const g = new THREE.Group();
    const x = ev.x * SCALE;
    const y3 = (ev.z || 0) * SCALE;
    const z = ev.y * SCALE;
    const tx = (ev.tx !== undefined ? ev.tx : ev.x) * SCALE;
    const tz = (ev.ty !== undefined ? ev.ty : ev.y) * SCALE;
    const r3 = Math.max(2.2, (ev.r || 110) * SCALE);
    const dx = tx - x, dz = tz - z;
    const dist3 = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx || Math.cos(ev.angle || 0), dz || Math.sin(ev.angle || 0));
    const k = ev.kind;
    const colHex = safeColorHex(ev.color, 0xf5c563);

    g.position.set(x, y3, z);
    const items = [];
    const fadeMats = [];
    const shaderMats = [];
    const allMats = [];
    curFadeMats = fadeMats;
    curShaderMats = shaderMats;
    curAllMats = allMats;

    let fadeStart = 0.42; // v=85 Tighter pool decay for crisp, uncluttered Top Lane teamfights

    // ========================================================================
    // v=85 PAINTERLY BotW INK/SPARKLE DEDICATED CUES
    // (inkFlare decals append via items.push + isInkPop -> zero index shifts!)
    // ========================================================================
    if (k === 'minion_death') {
      const teamCol = ev.color !== undefined ? colHex : (ev.team === 'red' ? 0xf97316 : 0x38bdf8);
      const sw = addShaderRing(g, teamCol, r3 * 1.42, 0.34, 0.92, 0);
      sw.userData.isLowRing = true;
      const soul = addCrossSprite(g, VFX_TEX.soulOrb, teamCol, r3 * 0.90, 1.85, 0.96);
      const wisp = makeMesh(V_GEOS.plane, texMat(VFX_TEX.smokeWisp, 0x14192b, isDense ? 0.0 : 0.70, false), 0, 1.4, 0, r3 * 1.18, r3 * 1.18, 1, -Math.PI / 2);
      const popFlash = makeMesh(V_GEOS.plane, texMat(VFX_TEX.softGlow, 0xffffff, 0.96, true), 0, 1.9, 0, r3 * 1.05, r3 * 1.05, 1, -Math.PI / 2);
      if (isDense) { wisp.visible = false; popFlash.userData.isMinor = true; }
      g.add(wisp, popFlash);
      items.push(sw, soul, wisp, popFlash);
      addInkFlare(g, items, 0x161c33, r3 * 1.32, 0.30, 0.56, 0.52, yaw, true);
      addRisingMotes(g, items, isDense ? 3 : 5, VFX_TEX.sparkStreak, 0x111827, teamCol, r3 * 0.44, 0.75, 6.2, 1.42, 'isRiseEmber', false);
      fadeStart = 0.28;
    } else if (k === 'medic_heal_pulse') {
      const primaryCol = ev.color !== undefined ? colHex : 0x34d399;
      const wave = addShaderRing(g, primaryCol, r3 * 2.30, 0.38, isExtreme ? 0.72 : 0.80, 1);
      const hw = addGroundDecal(g, VFX_TEX.healWave, primaryCol, r3 * 2.06, 0.34, 0.72);
      const rune = addGroundDecal(g, VFX_TEX.sheikahRune, 0xffe57f, r3 * 1.50, 0.42, 0.76);
      const core = addEnergyPillar(g, primaryCol, 11.4, r3 * 0.42, 2.8, 0.34, 0, 0, true);
      items.push(wave, hw, rune, core);
      addInkFlare(g, items, 0x162d28, r3 * 1.76, 0.31, 0.48, 0.56, 0.4);
      addRisingMotes(g, items, isExtreme ? 6 : 10, VFX_TEX.healCross, 0x6ee7b7, 0xffe57f, r3 * 0.80, 0.8, 8.2, 1.88, 'isRiseCross', true);
      fadeStart = 0.46;
    } else if (k === 'soul_secure') {
      const gold = ev.color !== undefined ? colHex : 0xfde047;
      const burst = addCrossSprite(g, VFX_TEX.soulOrb, gold, 8.0, 2.85, 0.84);
      const chime = addCrossSprite(g, VFX_TEX.healCross, 0xfff3c4, 6.4, 2.95, 0.80, -Math.PI / 2);
      const vortex1 = makeMesh(V_GEOS.torusThin, texMat(null, gold, 0.84), 0, 1.2, 0, 2.75, 2.75, 1.8, Math.PI / 2);
      const vortex2 = makeMesh(V_GEOS.torusThin, texMat(null, 0xfff6d1, 0.76), 0, 0.8, 0, 2.1, 2.1, 1.5, Math.PI / 2);
      const sw = addShaderRing(g, gold, 9.8, 0.42, 0.82, 0);
      const spire = addEnergyPillar(g, gold, 23, 1.48, 4.4, 0.68, 0, 0, true);
      g.add(vortex1, vortex2);
      items.push(burst, chime, vortex1, vortex2, sw, spire);
      addInkFlare(g, items, 0x1e1836, 9.8, 0.32, 0.60, 0.52, 0.2);
      addSparkBurst(g, items, isExtreme ? 6 : 10, gold, 2.8, 3.8, 0.85, true);
      fadeStart = 0.38;
    } else if (k === 'soul_deny') {
      const crim = ev.color !== undefined ? colHex : 0xf43f5e;
      const xMain = addCrossSprite(g, VFX_TEX.shatterCross, crim, 9.4, 2.95, 0.86, -Math.PI / 3);
      const xCore = addCrossSprite(g, VFX_TEX.shatterCross, 0xffe4e6, 6.8, 3.05, 0.80, -Math.PI / 2);
      const flare = addShaderRing(g, crim, 11.0, 0.40, 0.82, 3);
      const bolt1 = addVerticalBolt(g, crim, 16.5, 4.1, -0.55, 0.45, 0.84);
      const bolt2 = addVerticalBolt(g, 0xffe4e6, 14.5, 2.5, 0.55, -0.45, 0.76);
      items.push(xMain, xCore, flare, bolt1, bolt2);
      if (!isExtreme) items.push(addVerticalBolt(g, 0xff7a90, 12.8, 3.0, 0.0, 0.65, 0.74));
      addInkFlare(g, items, 0x260916, 11.0, 0.32, 0.74, 0.58, 0.78);
      addSparkBurst(g, items, isExtreme ? 6 : 10, crim, 2.8, 4.6, 1.0, true);
      fadeStart = 0.30;
    } else if (k === 'tp_channel_beam') {
      const beamCol = ev.color !== undefined ? colHex : 0x22d3ee;
      const accentCol = 0xffda75;
      const outerBeam = addEnergyPillar(g, beamCol, 36, 2.80, 3.4, 0.76, 0, 0, true);
      const innerBeam = addEnergyPillar(g, 0xe6f8ff, 40, 1.08, 5.0, 0.60);
      const runeFloor = addGroundDecal(g, VFX_TEX.sheikahRune, beamCol, 10.8, 0.36, 0.84);
      const goldFloor = addGroundDecal(g, VFX_TEX.runeCircle, accentCol, 8.0, 0.40, 0.82);
      const pulseRing = addShaderRing(g, beamCol, 12.0, 0.44, 0.78, 2);
      const halo1 = makeMesh(V_GEOS.torusThin, texMat(null, beamCol, 0.80), 0, 1.2, 0, 2.75, 2.75, 1.4, Math.PI / 2);
      const halo2 = makeMesh(V_GEOS.torusThin, texMat(null, accentCol, 0.78), 0, 8.0, 0, 2.40, 2.40, 1.4, Math.PI / 2);
      const halo3 = makeMesh(V_GEOS.torusThin, texMat(null, 0xfff4d4, 0.68), 0, 16.0, 0, 2.05, 2.05, 1.2, Math.PI / 2);
      halo1.userData = { isLiftRing: true, phase: 0.0, maxH: 25.0, baseR: 2.75 };
      halo2.userData = { isLiftRing: true, phase: 0.33, maxH: 25.0, baseR: 2.40 };
      halo3.userData = { isLiftRing: true, phase: 0.66, maxH: 25.0, baseR: 2.05 };
      g.add(halo1, halo2, halo3);
      items.push(outerBeam, innerBeam, runeFloor, goldFloor, pulseRing, halo1, halo2, halo3);
      const inkRing = addGroundDecal(g, VFX_TEX.inkFlare, 0x0c243a, 11.6, 0.31, 0.54, false);
      items.push(inkRing);
      addRisingMotes(g, items, isExtreme ? 8 : 12, VFX_TEX.soulOrb, beamCol, accentCol, 2.95, 0.9, 25.5, 1.68, 'isSpiralMote', true);
      fadeStart = 0.82;
    } else if (k === 'tp_arrive') {
      const arrCol = ev.color !== undefined ? colHex : 0x38bdf8;
      const flashPillar = addEnergyPillar(g, 0xfff8e1, 41, 2.55, 5.8, 0.78);
      const sheathPillar = addEnergyPillar(g, arrCol, 37, 4.50, 4.2, 0.74, 0, 0, true);
      const sw = addShaderRing(g, arrCol, 17.0, 0.42, 0.82, 0);
      const rune = addGroundDecal(g, VFX_TEX.sheikahRune, 0xffe07d, 13.0, 0.38, 0.84);
      const flashCore = addGroundDecal(g, VFX_TEX.soulOrb, 0xfff8e1, 11.6, 0.48, 0.78);
      const liftHalo = makeMesh(V_GEOS.torusThin, texMat(null, 0xffe07d, 0.80), 0, 0.9, 0, 3.2, 3.2, 1.6, Math.PI / 2);
      g.add(liftHalo);
      items.push(flashPillar, sheathPillar, sw, rune, flashCore, liftHalo);
      addInkFlare(g, items, 0x0e2844, 15.4, 0.32, 0.62, 0.48, 0.35);
      addSparkBurst(g, items, isExtreme ? 7 : 10, arrCol, 2.5, 4.9, 1.15, true);
      fadeStart = 0.34;
    } else if (k === 'boss_stagger') {
      const goldCol = ev.color !== undefined ? colHex : 0xfde047;
      const xFlare = addCrossSprite(g, VFX_TEX.shatterCross, goldCol, 15.4, 4.0, 0.86, -Math.PI / 3);
      const orb = addCrossSprite(g, VFX_TEX.soulOrb, 0xfff5d6, 12.0, 4.1, 0.78, -Math.PI / 2);
      const ring = addShaderRing(g, goldCol, r3 * 2.22, 0.46, 0.82, 3);
      const pillar = addEnergyPillar(g, goldCol, 33, 2.85, 4.2, 0.74, 0, 0, true);
      const shockTorus = makeMesh(V_GEOS.torusThin, texMat(null, 0xfff0b3, 0.82), 0, 2.8, 0, 3.4, 3.4, 1.8, Math.PI / 2);
      g.add(shockTorus);
      items.push(xFlare, orb, ring, pillar, shockTorus);
      addInkFlare(g, items, 0x1e1838, r3 * 2.22, 0.34, 0.74, 0.54, 0.5);
      addSparkBurst(g, items, isExtreme ? 8 : 12, goldCol, 3.6, 6.0, 1.8, true);
      fadeStart = 0.36;
    } else if (k === 'boss_slam') {
      const slamCol = ev.color !== undefined ? colHex : 0xf97316;
      const crk = addGroundDecal(g, VFX_TEX.groundCrack, slamCol, r3 * 2.34, 0.34, 0.86);
      const sw1 = addShaderRing(g, slamCol, r3 * 2.42, 0.42, 0.84, 0);
      const sw2 = addShaderRing(g, 0xffe07d, r3 * 1.88, 0.46, isExtreme ? 0.68 : 0.74, 3);
      const dust = addGroundDecal(g, VFX_TEX.smokeWisp, 0xc8b89d, r3 * 2.2, 0.54, 0.70, false);
      const pillar = addEnergyPillar(g, slamCol, 27, r3 * 0.50, 4.0, 0.70, 0, 0, true);
      items.push(crk, sw1, sw2, dust, pillar);
      addInkFlare(g, items, 0x241510, r3 * 2.40, 0.30, 0.72, 0.64, yaw);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const sp = makeMesh(V_GEOS.cone, solidMat(i % 2 ? 0x57483f : 0x7c5a44, slamCol, 1.8), Math.cos(a) * r3 * 0.64, 2.4, Math.sin(a) * r3 * 0.64, 1.2, 8.2, 1.2);
        sp.userData = { isSpike: true, h: 8.2 };
        g.add(sp); items.push(sp);
      }
      addSparkBurst(g, items, isExtreme ? 8 : 12, slamCol, 2.2, 5.4, r3 * 0.36, true);
    } else if (k === 'boss_eruption') {
      const erCol = ev.color !== undefined ? colHex : 0xff5a1f;
      const crk = addGroundDecal(g, VFX_TEX.groundCrack, erCol, r3 * 2.2, 0.34, 0.98);
      const sw = addShaderRing(g, erCol, r3 * 2.35, 0.42, 1.0, 3);
      const pillar = addEnergyPillar(g, erCol, 36, r3 * 0.58, 4.6, 0.92, 0, 0, true);
      const innerPillar = addEnergyPillar(g, 0xfef08a, 38, r3 * 0.28, 5.6, 0.82);
      const smoke = makeMesh(V_GEOS.plane, texMat(VFX_TEX.smokeWisp, 0x2f1838, 0.78, false), 0, 2.0, 0, r3 * 2.05, r3 * 2.05, 1, -Math.PI / 2);
      g.add(smoke);
      items.push(crk, sw, pillar, innerPillar, smoke);
      addInkFlare(g, items, 0x24122a, r3 * 2.28, 0.30, 0.66, 0.62, 0.25);
      addRisingMotes(g, items, 12, VFX_TEX.soulOrb, erCol, 0xfde047, r3 * 0.68, 1.2, 20.0, 2.15, 'isRiseEmber', true);
    }
    // ========================================================================
    // COMBAT, PARKOUR, DOUBLE-JUMP, WATER-WALK & KILL PILLAR
    // ========================================================================
    else if (k === 'hit_impact') {
      const sw = addShaderRing(g, colHex, r3 * 1.38, 2.2, 0.78, 0);
      sw.userData.isLowRing = true;
      const core = makeMesh(V_GEOS.plane, texMat(VFX_TEX.soulOrb, 0xfff5d6, 0.74), 0, 2.35, 0, r3 * 1.02, r3 * 1.02, 1, -Math.PI / 3, yaw, 0);
      const slash = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, colHex, 0.84), 0, 2.45, 0, r3 * 1.48, r3 * 1.48, 1, -Math.PI / 2, 0, yaw + 0.5);
      const slashWhite = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xfff8dc, isDense ? 0.0 : 0.72), 0, 2.52, 0, r3 * 1.24, r3 * 1.24, 1, -Math.PI / 2, 0, yaw - 0.65);
      slashWhite.userData.isMinor = true;
      if (isDense) slashWhite.visible = false;
      g.add(core, slash, slashWhite);
      items.push(sw, core, slash, slashWhite);
      addInkFlare(g, items, 0x161c30, r3 * 1.40, 2.12, 0.58, 0.30, yaw, true);
      addSparkBurst(g, items, isDense ? 3 : 5, colHex, 2.35, r3 * 0.62, 0.76, true, true);
      fadeStart = 0.24;
    } else if (k === 'dash_afterimage') {
      const shell = makeMesh(V_GEOS.openCyl, beamMat(colHex, 0.58, 4.4), 0, 2.6, 0, 1.32, 5.2, 1.32);
      const sw = addGroundDecal(g, VFX_TEX.shockwave, colHex, 6.2, 0.32, 0.72);
      sw.userData.isLowRing = true;
      const streak = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xfff5dc, 0.78), 0, 2.6, 0, 7.6, 7.6, 1, -Math.PI / 2, 0, yaw);
      g.add(shell, streak);
      items.push(shell, sw, streak);
      addInkFlare(g, items, 0x162038, 6.4, 0.30, 0.50, 0.32, yaw, true);
      fadeStart = 0.28;
    } else if (k === 'water_ripple') {
      items.push(addShaderRing(g, 0xe0f2fe, 4.2, 0.22, 0.90, 0));
      items.push(addGroundDecal(g, VFX_TEX.runeCircle, 0x38bdf8, 2.7, 0.24, 0.72));
    } else if (k === 'double_jump') {
      items.push(addShaderRing(g, 0xfde047, 7.6, 0.25, 0.96, 0));
      items.push(addGroundDecal(g, VFX_TEX.sheikahRune, 0x7dd3fc, 6.4, 0.35, 0.88));
      addSparkBurst(g, items, 8, 0xfde047, 0.45, 3.4, 1.4);
    } else if (k === 'kill_pillar') {
      const rune = addGroundDecal(g, VFX_TEX.sheikahRune, colHex, 14.5, 0.38, 0.98);
      const sw1 = addShaderRing(g, 0xffffff, 13.0, 0.44, 0.96, 0);
      const sw2 = addShaderRing(g, colHex, 10.5, 0.50, 0.94, 3);
      const bolt1 = addEnergyPillar(g, colHex, 40, 2.4, 4.0, 0.90);
      const bolt2 = addVerticalBolt(g, 0xffffff, 42, 4.6);
      const coreGlow = makeMesh(V_GEOS.plane, texMat(VFX_TEX.soulOrb, colHex, 0.96), 0, 4.2, 0, 14.5, 14.5, 1, -Math.PI / 2);
      g.add(coreGlow);
      items.push(rune, sw1, sw2, bolt1, bolt2, coreGlow);
      addSparkBurst(g, items, 14, colHex, 2.2, 4.8, 1.2);
    } else if (k === 'aerial_cast') {
      items.push(addGroundDecal(g, VFX_TEX.sheikahRune, 0xfde047, 8.6, 0.35, 0.95));
      items.push(addShaderRing(g, 0x56ccf2, 7.2, 0.85, 0.90, 0));
      addSparkBurst(g, items, 6, 0xfde047, 1.0, 2.8, 1.2);
    } else if (k === 'level_up') {
      const rune = addGroundDecal(g, VFX_TEX.sheikahRune, 0xf5c563, 10.2, 0.35, 0.96);
      const beam = addEnergyPillar(g, 0xfde047, 26, 2.1, 3.6, 0.82);
      const sw = addShaderRing(g, 0xfde047, 9.0, 1.2, 0.92, 1);
      items.push(rune, beam, sw);
      addSparkBurst(g, items, 10, 0xf5c563, 1.5, 3.4, 1.1);
    }
    // ----- COMBO, PERFECT DODGE, TREE LEAP & PRE-HIT ANTICIPATION -----
    else if (k === 'combo_link') {
      const s1 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, colHex, 0.84), 0, 2.6, 0, r3 * 1.96, r3 * 1.96, 1, -Math.PI / 2, 0, yaw + 0.5);
      const s2 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xfff6dc, 0.78), 0, 2.8, 0, r3 * 1.66, r3 * 1.66, 1, -Math.PI / 2, 0, yaw - 1.2);
      s2.userData.isMinor = true;
      const hex = addGroundDecal(g, VFX_TEX.hexRing, colHex, r3 * 1.72, 0.44, 0.80);
      hex.userData.isLowRing = true;
      const core = makeMesh(V_GEOS.plane, texMat(VFX_TEX.soulOrb, 0xfff4d4, 0.76), 0, 2.5, 0, r3 * 1.20, r3 * 1.20, 1, -Math.PI / 2);
      if (isExtreme) core.visible = false;
      g.add(s1, s2, core); items.push(s1, s2, hex, core);
      addInkFlare(g, items, 0x141a2e, r3 * 1.70, 2.35, 0.62, 0.32, yaw, isExtreme);
      addSparkBurst(g, items, isExtreme ? 4 : (isDense ? 6 : 8), colHex, 2.5, 3.8, 1.0, true, isDense);
      fadeStart = 0.26;
    } else if (k === 'combo_finisher') {
      const crk = addGroundDecal(g, VFX_TEX.groundCrack, colHex, r3 * 2.2, 0.34, 0.98);
      const rune = addGroundDecal(g, VFX_TEX.sheikahRune, 0xfde047, r3 * 2.05, 0.42, 0.98);
      const sw1 = addShaderRing(g, 0xffffff, r3 * 2.1, 0.48, 0.96, 0);
      const sw2 = addShaderRing(g, colHex, r3 * 1.8, 0.54, 0.94, 3);
      const b1 = addEnergyPillar(g, colHex, 36, 2.6, 4.4, 0.88);
      const b2 = addVerticalBolt(g, 0xfde047, 38, 4.8);
      items.push(crk, rune, sw1, sw2, b1, b2);
      addSparkBurst(g, items, 18, 0xfde047, 2.6, 5.2, 1.3);
    } else if (k === 'perfect_dodge') {
      const hex = addGroundDecal(g, VFX_TEX.hexRing, 0x38bdf8, 8.8, 0.42, 0.98);
      const sw = addShaderRing(g, 0xfde047, 8.6, 0.50, 0.96, 0);
      const r1 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0x38bdf8, 0.96), 0, 2.4, 0, 8.8, 8.8, 1, -Math.PI / 2, 0, yaw);
      const r2 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xffffff, 0.92), 0, 2.7, 0, 7.6, 7.6, 1, -Math.PI / 2, 0, yaw + Math.PI);
      g.add(r1, r2); items.push(hex, sw, r1, r2);
      addSparkBurst(g, items, 8, 0x38bdf8, 2.2, 3.6, 1.2);
    } else if (k === 'tree_leap') {
      const lf = addGroundDecal(g, VFX_TEX.leafBurst, 0x4ade80, 9.4, 0.42, 0.98);
      const wind = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xa7f3d0, 0.95), 0, 1.2, 0, 9.8, 9.8, 1, -Math.PI / 2, 0, yaw);
      g.add(wind); items.push(lf, wind);
      addSparkBurst(g, items, 8, 0x86efac, 1.0, 3.0, 1.2);
    } else if (k === 'cast_flash') {
      const hex = addGroundDecal(g, VFX_TEX.hexRing, colHex, 6.0, 0.42, 0.96);
      const fl = makeMesh(V_GEOS.plane, texMat(VFX_TEX.soulOrb, 0xffffff, 0.95), 0, 2.4, 0, 5.4, 5.4, 1, -Math.PI / 2);
      g.add(fl); items.push(hex, fl);
    } else if (k === 'parkour_land') {
      items.push(addShaderRing(g, 0xf5c563, 6.2, 0.28, 0.85, 0));
      items.push(addGroundDecal(g, VFX_TEX.smokeWisp, 0xd6d3c8, 6.4, 0.34, 0.52, false));
    } else if (k === 'leviathan_slam') {
      const rune = addGroundDecal(g, VFX_TEX.runeCircle, 0xe879f9, r3 * 2.25, 0.34, 0.98);
      const crk = addGroundDecal(g, VFX_TEX.groundCrack, 0xc084fc, r3 * 2.2, 0.32, 0.96);
      const sw = addShaderRing(g, 0xfde047, r3 * 2.25, 0.44, 0.96, 3);
      const bolt = addEnergyPillar(g, 0xc084fc, 32, r3 * 0.46, 3.8, 0.86);
      items.push(rune, crk, sw, bolt);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const sp = makeMesh(V_GEOS.cone, solidMat(i % 2 ? 0x581c87 : 0xa855f7, 0xc084fc, 2.2), Math.cos(a) * r3 * 0.65, 3.0, Math.sin(a) * r3 * 0.65, 1.2, 9.2, 1.2);
        sp.userData = { isSpike: true, h: 9.2 };
        g.add(sp); items.push(sp);
      }
      addSparkBurst(g, items, 12, 0xe879f9, 2.0, 4.6, r3 * 0.3);
    } else if (k === 'guardian_breath') {
      items.push(addCrossBeam(g, VFX_TEX.smokeWisp, colHex, Math.max(8, dist3), 8.2, 3.1, yaw, 0.88));
      items.push(addCrossBeam(g, VFX_TEX.lightningBolt, 0xffffff, Math.max(8, dist3), 3.6, 3.2, yaw, 0.94));
      addRisingMotes(g, items, 6, VFX_TEX.soulOrb, colHex, 0xfde047, 2.5, 2.2, 7.5, 1.8, 'isRiseEmber', true);
    }
    // ----- JB: Razor Twin-Plasma Assassin (v=89 bloom-tempered for crisp silhouettes!) -----
    else if (k === 'jb_q') {
      const beam = addCrossBeam(g, VFX_TEX.lightningBolt, 0xf43f5e, Math.max(6, dist3), 4.6, 2.6, yaw, 0.72);
      const beam2 = addCrossBeam(g, VFX_TEX.lightningBolt, 0x22d3ee, Math.max(6, dist3), 3.0, 2.8, yaw, isDense ? 0.0 : 0.64);
      beam2.userData.isMinor = true;
      if (isDense) beam2.visible = false;
      const s1 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xf43f5e, 0.76), dx * 0.6, 2.6, dz * 0.6, 10.5, 10.5, 1, -Math.PI / 2, 0, yaw + 0.55);
      const s2 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0x22d3ee, 0.72), dx, 2.75, dz, 9.6, 9.6, 1, -Math.PI / 2, 0, yaw - 1.1);
      const sw = addShaderRing(g, 0xf43f5e, 8.8, 0.36, 0.68, 0);
      sw.userData.isLowRing = true;
      g.add(s1, s2);
      items.push(beam, beam2, s1, s2, sw);
      addSparkBurst(g, items, isDense ? 3 : 6, 0x22d3ee, 2.5, 3.6, 0.95, true, true);
      fadeStart = 0.34;
    } else if (k === 'jb_w') {
      const s1 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xf43f5e, 0.74), 0, 2.3, 0, 8.2, 8.2, 1, -Math.PI / 2);
      const s2 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0x38bdf8, 0.68), 0, 2.4, 0, 7.2, 7.2, 1, -Math.PI / 2, 0, Math.PI);
      s2.userData.isMinor = true;
      g.add(s1, s2);
      items.push(s1, s2);
      addSparkBurst(g, items, isDense ? 3 : 4, 0xf43f5e, 2.3, 3.0, 1.05, true, true);
      fadeStart = 0.34;
    } else if (k === 'jb_e') {
      const b1 = addEnergyPillar(g, 0x22d3ee, 22, 1.65, 4.6, 0.72);
      const b2 = addVerticalBolt(g, 0xf43f5e, 19, 4.2);
      const rune = addGroundDecal(g, VFX_TEX.runeCircle, 0xf43f5e, 10.6, 0.34, 0.80);
      const sw = addShaderRing(g, 0x22d3ee, 9.6, 0.38, 0.76, 0);
      sw.userData.isLowRing = true;
      items.push(b1, b2, rune, sw);
      addSparkBurst(g, items, isDense ? 4 : 8, 0x22d3ee, 2.6, 3.8, 0.8, true, true);
      fadeStart = 0.36;
    } else if (k === 'jb_r') {
      const x1 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xf43f5e, 0.76), 0, 3.0, 0, r3 * 2.35, r3 * 2.35, 1, -Math.PI / 2, 0, Math.PI / 4);
      const x2 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0x22d3ee, 0.74), 0, 3.3, 0, r3 * 2.35, r3 * 2.35, 1, -Math.PI / 2, 0, -Math.PI * 0.75);
      const x3 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.shatterCross, 0xffffff, 0.72), 0, 3.6, 0, r3 * 1.85, r3 * 1.85, 1, -Math.PI / 2, 0, 0);
      const rune = addGroundDecal(g, VFX_TEX.runeCircle, 0xf43f5e, r3 * 2.15, 0.38, 0.78);
      const sw = addShaderRing(g, 0x22d3ee, r3 * 2.15, 0.44, 0.76, 3);
      const core = addEnergyPillar(g, 0xffffff, 26, 1.95, 4.8, 0.64);
      g.add(x1, x2, x3);
      items.push(x1, x2, x3, rune, sw, core);
      addSparkBurst(g, items, 10, 0xf43f5e, 2.8, 4.8, 1.4, true);
      fadeStart = 0.38;
    }
    // ----- ABU: Golden Sun-Paladin (v=90 balanced solar bloom) -----
    else if (k === 'abu_q') {
      const crown = new THREE.Group(); crown.position.set(0, 14, 0);
      crown.add(makeMesh(V_GEOS.torus, solidMat(0xf5c563, 0xf59e0b, 2.0), 0, 0, 0, r3 * 0.54, r3 * 0.54, 1.15, Math.PI / 2));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        crown.add(makeMesh(V_GEOS.cone, solidMat(0xfde047, 0xf59e0b, 2.2), Math.cos(a) * r3 * 0.52, 1.8, Math.sin(a) * r3 * 0.52, 0.72, 3.6, 0.72));
      }
      g.add(crown);
      const rune = addGroundDecal(g, VFX_TEX.sheikahRune, 0xf5c563, r3 * 2.05, 0.36, 0.78);
      const crk = addGroundDecal(g, VFX_TEX.groundCrack, 0xfde047, r3 * 1.85, 0.32, 0.72);
      const sw = addShaderRing(g, 0x34d399, r3 * 1.98, 0.42, 0.72, 1);
      sw.userData.isLowRing = true;
      const beam = addEnergyPillar(g, 0xfde047, 22, 1.85, 3.8, 0.66);
      items.push(crown, rune, crk, sw, beam);
      addSparkBurst(g, items, isDense ? 3 : 6, 0xf5c563, 2.0, 3.4, 1.35, true, true);
      fadeStart = 0.38;
    } else if (k === 'abu_w') {
      items.push(addGroundDecal(g, VFX_TEX.healWave, 0xf5c563, 6.8, 0.36, 0.74));
      const sw = addShaderRing(g, 0x34d399, 6.4, 2.2, 0.72, 1);
      sw.userData.isLowRing = true;
      items.push(sw);
      fadeStart = 0.36;
    } else if (k === 'abu_e') {
      items.push(addGroundDecal(g, VFX_TEX.healWave, 0x10b981, 10.8, 0.34, 0.74));
      items.push(addEnergyPillar(g, 0xf5c563, 18, 1.45, 3.2, 0.60));
      fadeStart = 0.38;
    } else if (k === 'abu_r') {
      // FOR I AM ABU: Towering royal gold ascension pillar + hexagonal emerald-gold dominion arena!
      const rune = addGroundDecal(g, VFX_TEX.sheikahRune, 0xfde047, r3 * 2.15, 0.38, 0.80);
      const inner = addShaderRing(g, 0x34d399, r3 * 2.08, 0.44, 0.74, 1);
      const throne = addEnergyPillar(g, 0xfde047, 36, r3 * 0.30, 4.6, isExtreme ? 0.60 : 0.72);
      items.push(rune, inner, throne);
      const pCount = isDense ? 4 : 6;
      for (let i = 0; i < pCount; i++) {
        const a = (i / pCount) * Math.PI * 2;
        items.push(addEnergyPillar(g, i % 2 ? 0xf5c563 : 0x34d399, 18, 0.72, 3.8, 0.66, Math.cos(a) * r3 * 0.92, Math.sin(a) * r3 * 0.92));
      }
      addSparkBurst(g, items, isDense ? 5 : 9, 0xfde047, 2.8, 4.4, 1.6, true);
      fadeStart = 0.44;
    }
    // ----- UNCLE LU: Arc-Tech Artificer (v=90 crisp tempered arc bolts) -----
    else if (k === 'lu_q') {
      const offs = isDense ? [0] : [-0.22, 0, 0.22];
      for (let j = 0; j < offs.length; j++) {
        const off = offs[j];
        const b = addCrossBeam(g, VFX_TEX.lightningBolt, off === 0 ? 0xfde047 : 0x22d3ee, 25, off === 0 ? 3.2 : 2.6, 2.6, yaw + off, off === 0 ? 0.72 : 0.62);
        if (off !== 0) b.userData.isMinor = true;
        items.push(b);
      }
      addSparkBurst(g, items, isDense ? 3 : 4, 0x22d3ee, 2.6, 3.1, 0.95, true, true);
      fadeStart = 0.34;
    } else if (k === 'lu_w') {
      const sw = addShaderRing(g, 0x22d3ee, 13.6, 0.36, 0.74, 0);
      sw.userData.isLowRing = true;
      items.push(sw, addGroundDecal(g, VFX_TEX.sheikahRune, 0xfde047, 10.6, 0.42, 0.72));
      addSparkBurst(g, items, isDense ? 3 : 6, 0x22d3ee, 2.0, 3.4, 1.1, true, true);
      fadeStart = 0.36;
    } else if (k === 'lu_e') {
      items.push(addGroundDecal(g, VFX_TEX.groundCrack, 0x22d3ee, r3 * 2.0, 0.32, 0.76));
      items.push(addGroundDecal(g, VFX_TEX.sheikahRune, 0x22d3ee, r3 * 2.0, 0.36, 0.74));
      const sw = addShaderRing(g, 0xfde047, r3 * 1.92, 0.42, 0.74, 0);
      sw.userData.isLowRing = true;
      items.push(sw);
      const bCount = isDense ? 4 : 6;
      for (let i = 0; i < bCount; i++) {
        const a = (i / bCount) * Math.PI * 2;
        items.push(addVerticalBolt(g, 0x22d3ee, 16, 3.2, Math.cos(a) * r3 * 0.56, Math.sin(a) * r3 * 0.56));
      }
      fadeStart = 0.38;
    } else if (k === 'lu_r') {
      // CLAUDE TAKEOVER: 3 triangular cyan-amber AI drone descent beams + neural hex sigil!
      items.push(addGroundDecal(g, VFX_TEX.sheikahRune, 0x38d9f5, r3 * 1.95, 0.38, 0.80));
      items.push(addGroundDecal(g, VFX_TEX.hexRing, 0xfde047, r3 * 1.65, 0.42, 0.72));
      for (let i = 0; i < 3; i++) {
        const a = yaw + (i * Math.PI * 2) / 3;
        const bx = Math.cos(a) * (r3 * 0.48), bz = Math.sin(a) * (r3 * 0.48);
        items.push(addEnergyPillar(g, i === 0 ? 0xfde047 : 0x38d9f5, 28, 1.35, 4.2, 0.70, bx, bz));
      }
      addSparkBurst(g, items, isDense ? 5 : 9, 0x38d9f5, 2.6, 4.2, 1.5, true);
      fadeStart = 0.42;
    }
    // ----- ICY BUR: Frostmane Ranger (v=91 extreme-clash additive ring trim) -----
    else if (k === 'icy_q') {
      const offs = isExtreme ? [0] : (isDense ? [-0.20, 0, 0.20] : [-0.28, -0.14, 0, 0.14, 0.28]);
      for (let j = 0; j < offs.length; j++) {
        const off = offs[j];
        const s = makeMesh(V_GEOS.plane, texMat(VFX_TEX.sparkStreak, off === 0 ? 0xffffff : 0x67e8f9, off === 0 ? (isExtreme ? 0.70 : 0.78) : 0.66), Math.sin(yaw + off) * 5, 2.4, Math.cos(yaw + off) * 5, 8.0, 2.2, 1, -Math.PI / 2, 0, -(yaw + off));
        if (off !== 0) s.userData.isMinor = true;
        g.add(s); items.push(s);
      }
      if (!isExtreme) {
        const sw = addShaderRing(g, 0x7dd3fc, 10.2, 0.34, 0.68, 0);
        sw.userData.isLowRing = true;
        items.push(sw);
      }
      fadeStart = 0.34;
    } else if (k === 'icy_w') {
      if (!isExtreme) items.push(addGroundDecal(g, VFX_TEX.groundCrack, 0x7dd3fc, r3 * 1.9, 0.32, 0.74));
      items.push(addGroundDecal(g, VFX_TEX.runeCircle, 0x38bdf8, r3 * 1.98, 0.34, isExtreme ? 0.66 : 0.76));
      if (!isDense) items.push(addGroundDecal(g, VFX_TEX.smokeWisp, 0xe0f2fe, r3 * 1.65, 0.72, 0.44));
      [[0, 0, 1.55, 12.8], [2.3, 1.1, 1.05, 8.2], [-2.4, 0.9, 1.05, 8.6], [1.2, -2.3, 0.95, 7.2], [-1.5, -2.0, 0.95, 7.6]].forEach(([ox, oz, rad, h], idx) => {
        const sp = makeMesh(V_GEOS.cone, solidMat(idx === 0 ? 0xe0f2fe : 0x38bdf8, 0x0ea5e9, 1.6, 0.88), ox, h / 2 - 2.0, oz, rad, h, rad, (idx % 2 - 0.5) * 0.22, idx * 0.9, (idx % 3 - 1) * 0.18);
        sp.userData = { isSpike: true, h };
        g.add(sp); items.push(sp);
      });
      fadeStart = 0.38;
    } else if (k === 'icy_e') {
      const wave = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0x7dd3fc, isExtreme ? 0.68 : 0.76), 0, 2.6, 0, 12.2, 12.2, 1, -Math.PI / 2, 0, yaw);
      g.add(wave);
      items.push(wave);
      if (!isDense) items.push(addGroundDecal(g, VFX_TEX.smokeWisp, 0xe0f2fe, 8.4, 0.42, 0.42));
      fadeStart = 0.36;
    } else if (k === 'icy_r') {
      // PUT EM IN THE COOP: Octagonal ring of tall crystalline ice-coop fence spikes + swirling blizzard shards!
      items.push(addGroundDecal(g, VFX_TEX.sheikahRune, 0x38bdf8, r3 * 2.08, 0.36, isExtreme ? 0.66 : 0.78));
      if (!isExtreme) items.push(addGroundDecal(g, VFX_TEX.smokeWisp, 0xe0f2fe, r3 * 1.9, 1.2, 0.34));
      const dCount = isExtreme ? 6 : 8;
      for (let i = 0; i < dCount; i++) {
        const a = (i / dCount) * Math.PI * 2;
        const fx = Math.cos(a) * r3 * 0.92, fz = Math.sin(a) * r3 * 0.92;
        const fence = makeMesh(V_GEOS.cone, solidMat(i % 2 ? 0x7be6fa : 0xe0f2fe, 0x0ea5e9, 1.8, 0.90), fx, 4.8, fz, 1.05, 11.2, 1.05, 0, a, 0);
        fence.userData = { isSpike: true, h: 11.2 };
        g.add(fence); items.push(fence);
        if (!isDense) {
          const rad = r3 * (0.36 + (i % 3) * 0.20);
          const dg = makeMesh(V_GEOS.cone, solidMat(0x38bdf8, 0x38bdf8, 1.9), Math.cos(a) * rad, 2.6 + (i % 3) * 1.1, Math.sin(a) * rad, 0.56, 3.6, 0.56, Math.PI / 2, a, 0);
          dg.userData = { isOrbit: true, a, rad };
          g.add(dg); items.push(dg);
        }
      }
      fadeStart = 0.44;
    }
    // ----- DEMON: Hellfire Raider (v=90 crisp magma contrast, zero bloom wash) -----
    else if (k === 'demon_q') {
      const offs = isDense ? [0] : [-0.34, 0, 0.34];
      for (let j = 0; j < offs.length; j++) {
        const off = offs[j];
        const b = addCrossBeam(g, VFX_TEX.lightningBolt, 0xff5500, 26, off === 0 ? 3.2 : 2.6, 2.4, yaw + off, off === 0 ? 0.74 : 0.62);
        if (off !== 0) b.userData.isMinor = true;
        items.push(b);
      }
      addSparkBurst(g, items, isDense ? 3 : 5, 0xf97316, 2.4, 3.4, 1.1, true, true);
      fadeStart = 0.34;
    } else if (k === 'demon_w') {
      const c1 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xf97316, 0.74), dx * 0.7, 2.8, dz * 0.7, 11.4, 11.4, 1, -Math.PI / 2, 0, yaw + 0.35);
      const c2 = makeMesh(V_GEOS.plane, texMat(VFX_TEX.slashArc, 0xfacc15, isDense ? 0.0 : 0.68), dx * 0.7, 3.1, dz * 0.7, 9.8, 9.8, 1, -Math.PI / 2, 0, yaw - 0.35);
      c2.userData.isMinor = true;
      if (isDense) c2.visible = false;
      const crk = addGroundDecal(g, VFX_TEX.groundCrack, 0xf97316, 11.2, 0.32, 0.74);
      const sw = addShaderRing(g, 0xef4444, 11.4, 0.36, 0.70, 0);
      sw.userData.isLowRing = true;
      g.add(c1, c2);
      items.push(c1, c2, crk, sw);
      addSparkBurst(g, items, isDense ? 3 : 5, 0xf97316, 2.5, 3.5, 0.95, true, true);
      fadeStart = 0.34;
    } else if (k === 'demon_e') {
      items.push(addGroundDecal(g, VFX_TEX.groundCrack, 0xf97316, r3 * 1.92, 0.32, 0.74));
      items.push(addGroundDecal(g, VFX_TEX.runeCircle, 0xc084fc, r3 * 1.98, 0.34, 0.76));
      const sw = addShaderRing(g, 0xf97316, r3 * 1.92, 0.42, 0.72, 3);
      sw.userData.isLowRing = true;
      items.push(sw);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const tooth = makeMesh(V_GEOS.cone, solidMat(0xf8fafc, 0xf97316, 1.7), Math.cos(a) * r3 * 0.60, 1.4, Math.sin(a) * r3 * 0.60, 0.68, 3.4, 0.68);
        tooth.userData = { isSpike: true, h: 3.4 };
        g.add(tooth); items.push(tooth);
      }
      fadeStart = 0.38;
    } else if (k === 'demon_r') {
      items.push(addGroundDecal(g, VFX_TEX.runeCircle, 0xf97316, r3 * 2.15, 0.38, 0.78));
      items.push(addShaderRing(g, 0xa855f7, r3 * 2.1, 0.46, 0.74, 3));
      items.push(addEnergyPillar(g, 0xf97316, 26, r3 * 0.40, 4.2, 0.68));
      addSparkBurst(g, items, isDense ? 5 : 8, 0xf97316, 2.6, 4.4, 1.5, true);
      fadeStart = 0.40;
    }
    // ----- ULTRA: Golden Paragon (Ka-Ra-Chi solar beam & Mind the Gap chasm barrier!) -----
    else if (k === 'ultra_q') {
      items.push(addCrossBeam(g, VFX_TEX.lightningBolt, 0xfde047, Math.max(8, dist3), 6.2, 2.7, yaw, isExtreme ? 0.68 : 0.78));
      if (!isDense) {
        const b2 = addCrossBeam(g, VFX_TEX.lightningBolt, 0x38bdf8, Math.max(8, dist3), 3.4, 2.8, yaw, 0.74);
        b2.userData.isMinor = true;
        items.push(b2);
      }
      addSparkBurst(g, items, isExtreme ? 3 : (isDense ? 4 : 7), 0xfde047, 2.7, 3.8, 1.1, true, true);
      fadeStart = 0.36;
    } else if (k === 'ultra_w') {
      if (!isExtreme) {
        const sw = addShaderRing(g, 0x38bdf8, r3 * 2.02, 0.38, 0.74, 0);
        sw.userData.isLowRing = true;
        items.push(sw);
      }
      items.push(addGroundDecal(g, VFX_TEX.hexRing, 0xfde047, r3 * 1.78, 0.44, isExtreme ? 0.66 : 0.74));
      if (!isDense) {
        const core = makeMesh(V_GEOS.plane, texMat(VFX_TEX.softGlow, 0x38bdf8, 0.50), 0, 2.4, 0, r3 * 1.38, r3 * 1.38, 1, -Math.PI / 2);
        core.userData.isMinor = true;
        g.add(core); items.push(core);
      }
      fadeStart = 0.34;
    } else if (k === 'ultra_e') {
      items.push(addCrossBeam(g, VFX_TEX.smokeWisp, 0xf97316, Math.max(6, dist3), 4.4, 2.2, yaw, isExtreme ? 0.62 : 0.68));
      if (!isExtreme) {
        const sw = addShaderRing(g, 0x38bdf8, 8.2, 0.34, 0.72, 0);
        sw.userData.isLowRing = true;
        items.push(sw);
      }
      addSparkBurst(g, items, isExtreme ? 2 : (isDense ? 3 : 5), 0xfde047, 2.4, 3.2, 0.85, true, true);
      fadeStart = 0.34;
    } else if (k === 'ultra_r') {
      // MIND THE GAP: Blazing perpendicular energy chasm wall + ground crack + knockback shockwave!
      const perpYaw = yaw + Math.PI * 0.5;
      const wallLen = Math.max(24, r3 * 1.9);
      if (!isExtreme) items.push(addGroundDecal(g, VFX_TEX.groundCrack, 0xfde047, wallLen * 0.95, 0.34, 0.76));
      items.push(addCrossBeam(g, VFX_TEX.lightningBolt, 0xfde047, wallLen, 5.4, 2.8, perpYaw, isExtreme ? 0.68 : 0.80));
      items.push(addCrossBeam(g, VFX_TEX.lightningBolt, 0x38bdf8, wallLen, 3.2, 3.4, perpYaw, 0.74));
      const sw = addShaderRing(g, 0x38bdf8, r3 * 1.9, 0.44, isExtreme ? 0.58 : 0.74, 0);
      sw.userData.isLowRing = true;
      items.push(sw);
      addSparkBurst(g, items, isExtreme ? 4 : (isDense ? 6 : 10), 0xfde047, 2.8, 4.8, 1.5, true);
      fadeStart = 0.42;
    }
    // ----- SMOKE: Plague Lantern Wraith (v=86 crisp anti-overdraw smoke stacks!) -----
    else if (k === 'smoke_q') {
      items.push(addCrossBeam(g, VFX_TEX.smokeWisp, 0x7e22ce, 23, 5.2, 2.4, yaw, 0.84));
      if (!isDense) items.push(addCrossBeam(g, VFX_TEX.smokeWisp, 0xf97316, 19, 3.2, 2.6, yaw, 0.70));
      fadeStart = 0.34;
    } else if (k === 'smoke_w') {
      const sw = addShaderRing(g, 0xf97316, r3 * 1.98, 0.36, 0.94, 0);
      sw.userData.isLowRing = true;
      const puff = makeMesh(V_GEOS.plane, texMat(VFX_TEX.smokeWisp, 0x6b21a8, 0.82, false), 0, 2.8, 0, r3 * 1.62, r3 * 1.62, 1, -Math.PI / 2);
      const core = makeMesh(V_GEOS.plane, texMat(VFX_TEX.softGlow, 0xff7700, 0.94), 0, 3.0, 0, r3 * 1.15, r3 * 1.15, 1, -Math.PI / 2);
      if (isDense) core.userData.isMinor = true;
      g.add(puff, core);
      items.push(sw, puff, core);
      addSparkBurst(g, items, isDense ? 3 : 6, 0xf97316, 2.6, 3.4, 1.1, true, true);
      fadeStart = 0.34;
    } else if (k === 'smoke_e') {
      items.push(addGroundDecal(g, VFX_TEX.smokeWisp, 0x3b1f5e, 7.8, 2.0, 0.82, false));
      items.push(addGroundDecal(g, VFX_TEX.runeCircle, 0xf97316, 6.2, 0.36, 0.90));
      fadeStart = 0.34;
    } else if (k === 'smoke_r') {
      // FACE OF CLAY: Wide fan of 3 terracotta-amethyst petrifying gaze beams + shattering clay spikes!
      const gazeOffs = isDense ? [0] : [-0.36, 0, 0.36];
      for (let j = 0; j < gazeOffs.length; j++) {
        const off = gazeOffs[j];
        const b = addCrossBeam(g, VFX_TEX.smokeWisp, j % 2 === 0 ? 0xd97706 : 0xc084fc, Math.max(24, r3 * 1.65), off === 0 ? 6.4 : 4.6, 2.6, yaw + off, off === 0 ? 0.84 : 0.70);
        if (off !== 0) b.userData.isMinor = true;
        items.push(b);
      }
      items.push(addGroundDecal(g, VFX_TEX.runeCircle, 0xc084fc, r3 * 1.9, 0.36, 0.86));
      const sCount = isDense ? 4 : 6;
      for (let i = 0; i < sCount; i++) {
        const a = yaw + ((i / (sCount - 1)) - 0.5) * 1.1;
        const distS = r3 * (0.48 + (i % 2) * 0.25);
        const sp = makeMesh(V_GEOS.cone, solidMat(0xd97706, 0x7e22ce, 1.3, 0.90), Math.sin(a) * distS, 2.2, Math.cos(a) * distS, 0.92, 5.2, 0.92, 0, a, 0);
        sp.userData = { isSpike: true, h: 5.2 };
        g.add(sp); items.push(sp);
      }
      fadeStart = 0.42;
    }
    // ----- SPRITE626, JAY MONEY & KING JAN UN (v=90 unified balanced bloom) -----
    else if (k === 'gp_q' || k === 'gp_e') {
      const sw = addShaderRing(g, 0xfacc15, 6.2, 3.5, 0.72, 0);
      sw.userData.isLowRing = true;
      items.push(sw);
      addSparkBurst(g, items, 3, 0xfacc15, 4.2, 2.2, 1.3, true, true);
      fadeStart = 0.34;
    } else if (k === 'gp_w') {
      items.push(addGroundDecal(g, VFX_TEX.runeCircle, 0xbae6fd, 5.8, 4.2, 0.72));
      fadeStart = 0.34;
    } else if (k === 'gp_r') {
      const bolt = addVerticalBolt(g, 0xfacc15, 30, 7.8);
      const puff = makeMesh(V_GEOS.plane, texMat(VFX_TEX.smokeWisp, 0x9ca3af, 0.68, false), 0, 2.2, 0, 4.0, 4.0, 1, -Math.PI / 2);
      puff.visible = false;
      g.add(puff);
      items.push(bolt, puff);
      fadeStart = 0.38;
    } else if (k === 'flash_burst') {
      const sw = addShaderRing(g, 0xffe07d, 8.8, 0.34, 0.74, 0);
      sw.userData.isLowRing = true;
      items.push(sw, addGroundDecal(g, VFX_TEX.hexRing, 0x38bdf8, 6.8, 0.38, 0.66));
      addInkFlare(g, items, 0x162238, 8.2, 0.30, 0.56, 0.30, yaw, true);
      addSparkBurst(g, items, isDense ? 3 : 5, 0xffe07d, 1.8, 2.9, 0.85, true, true);
      fadeStart = 0.24;
    } else if (k === 'jm_q') {
      const offs = isDense ? [0] : [-0.24, 0, 0.24];
      for (let j = 0; j < offs.length; j++) {
        const off = offs[j];
        const b = addCrossBeam(g, VFX_TEX.sparkStreak, 0x10b981, 22, off === 0 ? 3.2 : 2.6, 2.4, yaw + off, off === 0 ? 0.72 : 0.62);
        if (off !== 0) b.userData.isMinor = true;
        items.push(b);
      }
      addSparkBurst(g, items, isDense ? 3 : 5, 0xfbbf24, 2.4, 3.4, 1.1, true, true);
      fadeStart = 0.34;
    } else if (k === 'jm_w') {
      items.push(addGroundDecal(g, VFX_TEX.groundCrack, 0xfbbf24, r3 * 1.98, 0.34, 0.76));
      const sw = addShaderRing(g, 0xfde047, r3 * 2.0, 0.42, 0.74, 0);
      sw.userData.isLowRing = true;
      items.push(sw);
      addSparkBurst(g, items, isDense ? 3 : 6, 0xfbbf24, 2.6, 4.0, 1.3, true, true);
      fadeStart = 0.36;
    } else if (k === 'jm_e') {
      items.push(addCrossBeam(g, VFX_TEX.lightningBolt, 0xfbbf24, Math.max(8, dist3), 4.4, 2.5, yaw, 0.72));
      const sw = addShaderRing(g, 0x10b981, 10.2, 0.38, 0.72, 1);
      sw.userData.isLowRing = true;
      items.push(sw);
      addSparkBurst(g, items, isDense ? 3 : 5, 0x10b981, 2.4, 3.4, 0.95, true, true);
      fadeStart = 0.36;
    } else if (k === 'jm_r') {
      // DEAD ON ARRIVAL: Obsidian-gold vertical execution casket beam + golden shatter cross + coin burst!
      items.push(addGroundDecal(g, VFX_TEX.sheikahRune, 0xfbbf24, r3 * 2.15, 0.38, 0.80));
      items.push(addShaderRing(g, 0x10b981, r3 * 2.08, 0.44, 0.74, 1));
      items.push(addEnergyPillar(g, 0xfbbf24, 38, r3 * 0.42, 4.6, 0.76));
      items.push(addEnergyPillar(g, 0x10b981, 28, r3 * 0.24, 4.2, 0.64));
      const xMark = makeMesh(V_GEOS.plane, texMat(VFX_TEX.shatterCross, 0xfde047, 0.78), 0, 2.8, 0, r3 * 1.9, r3 * 1.9, 1, -Math.PI / 2, 0, Math.PI / 4);
      g.add(xMark); items.push(xMark);
      addSparkBurst(g, items, isDense ? 6 : 12, 0xfbbf24, 3.4, 5.2, 2.1, true);
      fadeStart = 0.44;
    } else if (k === 'kju_q') {
      items.push(addCrossBeam(g, VFX_TEX.shockwave, 0xfbbf24, 20, 5.0, 2.4, yaw, 0.72));
      const sw = addShaderRing(g, 0xef4444, 11.4, 0.36, 0.72, 0);
      sw.userData.isLowRing = true;
      items.push(sw);
      addSparkBurst(g, items, isDense ? 3 : 5, 0xfbbf24, 2.4, 3.4, 1.1, true, true);
      fadeStart = 0.34;
    } else if (k === 'kju_w') {
      items.push(addGroundDecal(g, VFX_TEX.hexRing, 0x38bdf8, r3 * 1.98, 0.4, 0.76));
      const sw = addShaderRing(g, 0xfbbf24, r3 * 1.92, 0.46, 0.72, 0);
      sw.userData.isLowRing = true;
      items.push(sw);
      fadeStart = 0.36;
    } else if (k === 'kju_e') {
      items.push(addCrossBeam(g, VFX_TEX.smokeWisp, 0xf8fafc, Math.max(8, dist3), 4.0, 2.3, yaw, 0.66));
      const b2 = addCrossBeam(g, VFX_TEX.sparkStreak, 0xef4444, Math.max(8, dist3), 3.0, 2.5, yaw, isDense ? 0.0 : 0.72);
      b2.userData.isMinor = true;
      if (isDense) b2.visible = false;
      items.push(b2);
      fadeStart = 0.34;
    } else if (k === 'kju_r') {
      items.push(addGroundDecal(g, VFX_TEX.groundCrack, 0xef4444, r3 * 2.2, 0.34, 0.76));
      items.push(addGroundDecal(g, VFX_TEX.sheikahRune, 0xfbbf24, r3 * 2.1, 0.4, 0.78));
      items.push(addEnergyPillar(g, 0xef4444, 36, r3 * 0.44, 4.4, 0.70));
      items.push(addVerticalBolt(g, 0xfde047, 32, 5.2));
      addSparkBurst(g, items, isDense ? 7 : 12, 0xfbbf24, 3.6, 5.4, 2.2, true);
      fadeStart = 0.40;
    } else {
      const sw = addShaderRing(g, colHex, r3 * 1.95, 0.36, 0.74, 0);
      sw.userData.isLowRing = true;
      items.push(sw);
    }

    const alphaMeshes = [];
    g.traverse((n) => {
      if (n.isMesh && n.material && (n.material.userData?.isShaderVFX || n.material.transparent)) {
        alphaMeshes.push(n);
      }
    });

    curFadeMats = null;
    curShaderMats = null;
    curAllMats = null;
    curDense = false;
    curExtreme = false;

    return {
      id: ev.id,
      listIdx: -1,
      group: g,
      mode: k,
      r3, dx, dz, dist3, yaw,
      items,
      fadeMats,
      shaderMats,
      allMats,
      alphaMeshes,
      fadeStart,
      lastProg: 0,
      priority: getVFXPriority(k),
      spawnOrder: ++spawnCounter
    };
  }

  function releaseVFXEntry(id, entry) {
    scene.remove(entry.group);
    const mats = entry.allMats;
    for (let i = 0; i < mats.length; i++) matPool.releaseMat(mats[i]);
    const idx = entry.listIdx;
    if (idx >= 0 && idx < activeList.length) {
      const last = activeList.pop();
      if (idx < activeList.length) {
        activeList[idx] = last;
        last.listIdx = idx;
      }
      entry.listIdx = -1;
    }
    activeVFX.delete(id);
  }

  // Pooled stylized BOTW/Souls fill-progress boss telegraph decals (exact 1:1 hitbox bounds!)
  const telegraphPool = [];
  const teleGeo = V_GEOS.plane;
  const makeTelegraphMat = () => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: vfxTimeUniform,
      uColor: { value: new THREE.Color(0xff5e2b) },
      uProgress: { value: 0.0 },
      uShape: { value: 0 }, // 0=circle, 1=cone, 2=line, 3=donut/ring, 4=cross
      uHalfAngle: { value: 0.55 },
      uInnerRatio: { value: 0.40 }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uProgress;
      uniform float uShape;
      uniform float uHalfAngle;
      uniform float uInnerRatio;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float alpha = 0.0;
        float border = 0.0;
        float fill = 0.0;
        float crest = 0.0;
        float pulse = 0.5 + 0.5 * sin(uTime * (uProgress > 0.72 ? 22.0 : 9.0) - r * 10.0);
        if (uShape < 0.5) {
          // Circle
          if (r > 1.0) discard;
          float outerB = smoothstep(0.92, 0.985, r);
          float innerB = smoothstep(0.84, 0.87, r) * (1.0 - smoothstep(0.87, 0.90, r)) * 0.45;
          border = max(outerB, innerB);
          fill = 1.0 - smoothstep(uProgress - 0.035, uProgress + 0.015, r);
          float dc = (r - uProgress) * 26.0;
          crest = exp(-dc * dc);
          alpha = 0.16 + fill * (0.34 + 0.10 * pulse) + crest * 0.55 + border * 0.78;
        } else if (uShape < 1.5) {
          // Cone pointing along +Y (UV origin at bottom center)
          vec2 c = vec2(vUv.x * 2.0 - 1.0, vUv.y);
          float cr = length(c);
          float ang = abs(atan(c.x, max(0.001, c.y)));
          if (cr > 1.0 || ang > uHalfAngle) discard;
          float rimR = smoothstep(0.91, 0.985, cr);
          float rimA = smoothstep(uHalfAngle - 0.065, uHalfAngle, ang);
          border = max(rimR, rimA);
          fill = 1.0 - smoothstep(uProgress - 0.035, uProgress + 0.015, cr);
          float dc = (cr - uProgress) * 26.0;
          crest = exp(-dc * dc);
          alpha = 0.18 + fill * (0.36 + 0.10 * pulse) + crest * 0.55 + border * 0.78;
        } else if (uShape < 2.5) {
          // Line rectangle filling forward along +Y
          border = max(smoothstep(0.85, 0.985, abs(p.x)), smoothstep(0.92, 0.99, abs(p.y)));
          fill = 1.0 - smoothstep(uProgress - 0.04, uProgress + 0.018, vUv.y);
          float dc = (vUv.y - uProgress) * 26.0;
          crest = exp(-dc * dc);
          alpha = 0.18 + fill * (0.35 + 0.10 * pulse) + crest * 0.52 + border * 0.76;
        } else if (uShape < 3.5) {
          // Donut / Shockwave ring (safe center inside uInnerRatio!)
          if (r > 1.0 || r < uInnerRatio) discard;
          float span = max(0.05, 1.0 - uInnerRatio);
          float nr = (r - uInnerRatio) / span;
          border = max(smoothstep(0.89, 0.985, nr), 1.0 - smoothstep(0.015, 0.11, nr));
          fill = 1.0 - smoothstep(uProgress - 0.04, uProgress + 0.015, nr);
          float dc = (nr - uProgress) * 24.0;
          crest = exp(-dc * dc);
          alpha = 0.18 + fill * (0.36 + 0.10 * pulse) + crest * 0.55 + border * 0.80;
        } else {
          // Cross-slash twin beam
          float inX = step(abs(p.y), 0.22);
          float inY = step(abs(p.x), 0.22);
          if (max(inX, inY) < 0.5) discard;
          float edgeX = inX * smoothstep(0.145, 0.22, abs(p.y));
          float edgeY = inY * smoothstep(0.145, 0.22, abs(p.x));
          border = max(edgeX, edgeY);
          fill = 1.0 - smoothstep(uProgress - 0.04, uProgress + 0.015, r);
          float dc = (r - uProgress) * 26.0;
          crest = exp(-dc * dc);
          alpha = 0.20 + fill * (0.36 + 0.10 * pulse) + crest * 0.52 + border * 0.78;
        }
        float snapBoost = uProgress > 0.72 ? (0.30 + 0.24 * pulse) : 0.0;
        float sweep = 0.06 * smoothstep(0.4, 1.0, sin((p.x + p.y) * 9.0 - uTime * 7.5)) * fill;
        vec3 col = mix(uColor, vec3(1.0, 0.97, 0.86), clamp(border * 0.62 + crest * 0.78 + fill * 0.16 * uProgress + sweep + snapBoost, 0.0, 0.95));
        gl_FragColor = vec4(col, clamp(alpha + sweep * 0.4, 0.0, 0.93));
      }
    `
  });

  // Pooled BOTW Parkour Reset wind-spirit burst ring!
  const resetBursts = [];
  const resetRingGeo = new THREE.TorusGeometry(2.6, 0.18, 5, 18);
  const makeResetBurst = () => {
    const g = new THREE.Group();
    const rMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(resetRingGeo, rMat);
    ring.rotation.x = Math.PI / 2;
    const pillar = makeMesh(V_GEOS.openCyl, pMat, 0, 3.2, 0, 1.8, 6.4, 1.8);
    g.add(ring, pillar);
    g.visible = false;
    g.userData = { life: 0, maxLife: 0.75, ring, pillar, rMat, pMat };
    scene.add(g);
    return g;
  };
  for (let i = 0; i < 4; i++) resetBursts.push(makeResetBurst());

  // Pooled leaf-burst + dust-puff VFX for destructible falling trees!
  const treeFallBursts = [];
  const leafBurstGeo = new THREE.OctahedronGeometry(0.42, 0);
  const makeTreeFallBurst = () => {
    const g = new THREE.Group();
    const parts = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        leafBurstGeo,
        new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xd9c39e : 0x67b844, transparent: true, opacity: 0.92 })
      );
      const a = (i / 12) * Math.PI * 2;
      m.userData = { vx: Math.cos(a) * (3.5 + (i % 3) * 1.4), vy: 3.2 + (i % 4) * 1.1, vz: Math.sin(a) * (3.5 + (i % 3) * 1.4) };
      g.add(m);
      parts.push(m);
    }
    g.visible = false;
    g.userData = { life: 0, maxLife: 0.95, parts };
    scene.add(g);
    return g;
  };
  for (let i = 0; i < 4; i++) treeFallBursts.push(makeTreeFallBurst());

  // Shared immutable materials for persistent world objects & projectiles
  const markShared = (m) => { m.userData = { ...(m.userData || {}), shared: true }; return m; };
  const sharedTex = (tex, color, opacity = 0.95) => markShared(new THREE.MeshBasicMaterial({
    color, map: tex || null, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  }));
  const sharedSolid = (color, emissive = color, ei = 1.9) => markShared(new THREE.MeshStandardMaterial({
    color, emissive, emissiveIntensity: ei, roughness: 0.28, metalness: 0.35, flatShading: true
  }));

  const blueGemMat = sharedTex(VFX_TEX.softGlow, 0x38bdf8, 0.95);
  const redGemMat = sharedTex(VFX_TEX.softGlow, 0xf97316, 0.95);
  const baronGemMat = sharedTex(VFX_TEX.softGlow, 0xe879f9, 0.98);
  const wardStoneMat = sharedSolid(0x3f4756, 0x000000, 0);
  const wardEyeMat = sharedSolid(0x4ade80, 0x22c55e, 2.4);
  const wardVisMat = markShared(new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.08, depthWrite: false }));
  const laserMat = sharedTex(VFX_TEX.lightningBolt, 0xf43f5e, 0.94);
  const recallRuneMat = sharedTex(VFX_TEX.sheikahRune, 0x56ccf2, 0.94);
  const recallRingGoldMat = sharedTex(null, 0xf5c563, 0.86);
  const recallRingCyanMat = sharedTex(null, 0x56ccf2, 0.86);
  const recallBeamMat = markShared(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {
      uTime: vfxTimeUniform,
      uColor: { value: new THREE.Color(0x22d3ee) },
      uOpacity: { value: 0.62 },
      uSpeed: { value: 3.0 },
      uProgress: { value: 0 }
    },
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG
  }));

  const PROJ_MATS = {
    cyan: sharedTex(VFX_TEX.softGlow, 0x67e8f9, 0.98),
    white: sharedTex(VFX_TEX.softGlow, 0xffffff, 1.0),
    sparkCyan: sharedTex(VFX_TEX.sparkStreak, 0x67e8f9, 0.98),
    sparkGold: sharedTex(VFX_TEX.sparkStreak, 0xf5c563, 0.98),
    sparkRose: sharedTex(VFX_TEX.sparkStreak, 0xf43f5e, 0.98),
    sparkFire: sharedTex(VFX_TEX.sparkStreak, 0xf97316, 0.98),
    sparkBlue: sharedTex(VFX_TEX.sparkStreak, 0x56ccf2, 0.98),
    smokeDark: sharedTex(VFX_TEX.smokeWisp, 0x6b21a8, 0.92),
    slashRose: sharedTex(VFX_TEX.slashArc, 0xf43f5e, 0.98),
    iceSolid: sharedSolid(0x7dd3fc, 0x38bdf8, 2.2),
    goldSolid: sharedSolid(0xf5c563, 0xd97706, 2.2),
    ironSolid: sharedSolid(0x27303d, 0xf97316, 0.65)
  };

  function buildProjectileVisual(item) {
    const grp = new THREE.Group();
    const st = item.projStyle || 'orb';
    if (st === 'frost_arrow') {
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkCyan, 0, 0, -0.8, 6.2, 1.9, 1, -Math.PI / 2, 0, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkCyan, 0, 0, -0.8, 5.4, 1.5, 1, 0, Math.PI / 2, 0));
      grp.add(makeMesh(V_GEOS.cone, PROJ_MATS.iceSolid, 0, 0, 1.6, 0.42, 1.6, 0.25, Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.white, 0, 0, 0.8, 2.1, 2.1, 1, -Math.PI / 2));
    } else if (st === 'royal_bolt') {
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkGold, 0, 0, -0.6, 5.8, 2.3, 1, -Math.PI / 2, 0, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkGold, 0, 0, -0.6, 5.0, 1.7, 1, 0, Math.PI / 2, 0));
      grp.add(makeMesh(V_GEOS.oct, PROJ_MATS.goldSolid, 0, 0, 0.4, 0.56, 0.45, 0.95));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.white, 0, 0, 0.4, 2.4, 2.4, 1, -Math.PI / 2));
    } else if (st === 'repulsor_bolt') {
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkBlue, 0, 0, -0.8, 6.4, 2.0, 1, -Math.PI / 2, 0, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkBlue, 0, 0, -0.8, 5.4, 1.5, 1, 0, Math.PI / 2, 0));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.white, 0, 0, 0.5, 2.3, 2.3, 1, -Math.PI / 2));
    } else if (st === 'ember_orb') {
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.smokeDark, 0, 0, -0.8, 4.2, 4.2, 1, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkFire, 0, 0, 0.2, 4.4, 2.7, 1, -Math.PI / 2, 0, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkFire, 0, 0, -0.2, 3.8, 2.0, 1, 0, Math.PI / 2, 0));
    } else if (st === 'monowire') {
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.slashRose, 0, 0, 0, 6.8, 6.8, 1, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkCyan, 0, 0.12, 0, 5.8, 2.0, 1, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkRose, 0, 0.1, 0, 5.2, 1.4, 1, 0, Math.PI / 2, 0));
    } else if (st === 'code_wave') {
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.slashRose, 0, 0, 0, 6.2, 4.8, 1, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkCyan, 0, 0.08, 0, 6.4, 2.8, 1, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkCyan, 0, 0.1, 0, 5.2, 1.8, 1, 0, Math.PI / 2, 0));
    } else if (st === 'glacier_wave') {
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkCyan, 0, 0, 0, 7.6, 4.4, 1, -Math.PI / 2, 0, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkCyan, 0, 0.1, 0, 6.4, 2.6, 1, 0, Math.PI / 2, 0));
      for (let i = -1; i <= 1; i++) grp.add(makeMesh(V_GEOS.cone, PROJ_MATS.iceSolid, i * 1.15, 0, 0.6, 0.72, 3.2, 0.58, Math.PI / 2));
    } else if (st === 'smoke_ribbon') {
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.smokeDark, 0, 0, -0.5, 5.8, 5.8, 1, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkFire, 0, 0.12, 0.6, 4.4, 2.4, 1, -Math.PI / 2, 0, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.smokeDark, 0, 0.1, 0, 4.8, 2.2, 1, 0, Math.PI / 2, 0));
    } else if (st === 'cannon_ball') {
      grp.add(makeMesh(V_GEOS.sphere, PROJ_MATS.ironSolid, 0, 0, 0, 0.72, 0.72, 0.72));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.sparkFire, 0, 0, -0.6, 2.6, 1.4, 1, -Math.PI / 2, 0, -Math.PI / 2));
    } else if (st === 'void_spit') {
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.smokeDark, 0, 0, -0.5, 5.6, 5.6, 1, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.white, 0, 0.1, 0.4, 3.0, 3.0, 1, -Math.PI / 2));
    } else if (st === 'dragon_fire') {
      const m = item.team === 'blue' ? PROJ_MATS.sparkBlue : PROJ_MATS.sparkFire;
      grp.add(makeMesh(V_GEOS.plane, m, 0, 0, -0.5, 6.2, 3.8, 1, -Math.PI / 2, 0, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.white, 0, 0.1, 0.5, 3.4, 3.4, 1, -Math.PI / 2));
    } else if (st === 'turret_shot') {
      const m = item.team === 'blue' ? PROJ_MATS.sparkBlue : PROJ_MATS.sparkRose;
      grp.add(makeMesh(V_GEOS.plane, m, 0, 0, -0.5, 5.6, 3.0, 1, -Math.PI / 2, 0, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.oct, item.team === 'blue' ? PROJ_MATS.iceSolid : PROJ_MATS.goldSolid, 0, 0, 0.4, 0.9, 0.9, 0.9));
    } else {
      grp.add(makeMesh(V_GEOS.plane, item.team === 'blue' ? PROJ_MATS.sparkBlue : PROJ_MATS.sparkRose, 0, 0, -0.2, 3.4, 1.5, 1, -Math.PI / 2, 0, -Math.PI / 2));
      grp.add(makeMesh(V_GEOS.plane, PROJ_MATS.white, 0, 0.05, 0.2, 1.6, 1.6, 1, -Math.PI / 2));
    }
    grp.userData.projStyle = st;
    return grp;
  }

  let prevVfxTime = 0;

  function findOldestPri1(minProg = 0.0) {
    let victim = null;
    let victimOrder = Infinity;
    for (let i = 0; i < activeList.length; i++) {
      const entry = activeList[i];
      if (entry.priority === 1 && entry.lastProg >= minProg && entry.spawnOrder < victimOrder) {
        victimOrder = entry.spawnOrder;
        victim = entry;
      }
    }
    return victim;
  }

  function findEvictCandidate(incomingPri) {
    let victim = null;
    let victimPri = incomingPri;
    let victimOrder = Infinity;
    for (let i = 0; i < activeList.length; i++) {
      const entry = activeList[i];
      if (entry.priority < victimPri || (entry.priority === victimPri && entry.spawnOrder < victimOrder)) {
        victimPri = entry.priority;
        victimOrder = entry.spawnOrder;
        victim = entry;
      }
    }
    return victim;
  }

  // Reusable laser list for turret aggro beams
  const laserFrom = [];
  const laserTo = [];

  function updateVFX(state, time) {
    const dt = prevVfxTime > 0 ? Math.min(0.05, Math.max(0.004, time - prevVfxTime)) : 0.016;
    prevVfxTime = time;
    vfxTimeUniform.value = time;

    const evList = state.vfxEvents || EMPTY_ARR;
    aliveIds.clear();
    for (let i = 0; i < evList.length; i++) {
      const k = evList[i].kind;
      if (k !== 'parkour_reset' && k !== 'tree_fall') aliveIds.add(evList[i].id);
    }

    // 1A. Free expired/removed VFX & prune evicted IDs via flat swap-remove (zero iterator allocations!)
    for (let i = activeList.length - 1; i >= 0; i--) {
      const entry = activeList[i];
      if (!aliveIds.has(entry.id)) releaseVFXEntry(entry.id, entry);
    }
    for (let i = evictedIdList.length - 1; i >= 0; i--) {
      const eid = evictedIdList[i];
      if (!aliveIds.has(eid)) {
        evictedIds.delete(eid);
        const last = evictedIdList.pop();
        if (i < evictedIdList.length) evictedIdList[i] = last;
      }
    }

    // 1B. Spawn (soft-evict oldest Priority-1 at SOFT_ACTIVE_CAP = 30; strict hard cap = 48) & animate active VFX
    // v=91 Earlier extreme-clash ring/plane throttle + tiny-scale skip (zero allocations!)
    const isDenseFrame = activeList.length >= 16 || evList.length >= 16;
    const isExtremeFrame = activeList.length >= 24 || evList.length >= 24;
    const burstAlphaMul = isExtremeFrame ? 0.64 : (isDenseFrame ? 0.76 : 1.0);
    const burstScaleMul = isExtremeFrame ? 0.80 : (isDenseFrame ? 0.88 : 1.0);
    let lowRingsVisible = 0;
    let minorPlanesVisible = 0;
    const maxLowRings = isExtremeFrame ? 3 : 6;
    const maxMinorPlanes = isExtremeFrame ? 5 : 12;
    for (let i = 0; i < evList.length; i++) {
      const ev = evList[i];
      const k = ev.kind;

      // Dedicated pooled bursts (do not consume 48-slot combat VFX cap!)
      if (k === 'parkour_reset') {
        if (!ev._spawnedReset) {
          ev._spawnedReset = true;
          let b = resetBursts[0];
          for (let j = 0; j < resetBursts.length; j++) {
            if (!resetBursts[j].visible) { b = resetBursts[j]; break; }
          }
          b.visible = true;
          b.position.set(ev.x * SCALE, (ev.z || 0) * SCALE + 0.6, ev.y * SCALE);
          b.userData.life = 0;
          b.userData.maxLife = 0.72;
          b.userData.rMat.color.set(ev.color || '#67e8f9');
          b.userData.pMat.color.set(ev.color || '#67e8f9');
        }
        continue;
      }
      if (k === 'tree_fall') {
        if (!ev._spawnedTreeFall) {
          ev._spawnedTreeFall = true;
          let b = treeFallBursts[0];
          for (let j = 0; j < treeFallBursts.length; j++) {
            if (!treeFallBursts[j].visible) { b = treeFallBursts[j]; break; }
          }
          b.visible = true;
          b.position.set(ev.x * SCALE, (ev.z || 0) * SCALE + 1.2, ev.y * SCALE);
          b.userData.life = 0;
          const parts = b.userData.parts;
          for (let pIdx = 0; pIdx < parts.length; pIdx++) {
            const m = parts[pIdx];
            m.position.set(0, 0, 0);
            m.scale.setScalar(1.0);
            m.material.opacity = 0.95;
            if (ev.isAutumn && m.material.color.getHex() !== 0xd9c39e) m.material.color.setHex(0xe88b3a);
          }
        }
        continue;
      }

      if (evictedIds.has(ev.id)) continue;
      let entry = activeVFX.get(ev.id);
      if (!entry) {
        const pri = getVFXPriority(k);
        if (activeVFX.size >= MAX_ACTIVE_VFX) {
          const victim = findEvictCandidate(pri);
          if (victim === null) continue;
          evictedIds.add(victim.id);
          evictedIdList.push(victim.id);
          releaseVFXEntry(victim.id, victim);
        } else if (activeList.length >= SOFT_ACTIVE_CAP) {
          // Soft-evict oldest Priority-1 burst under simultaneous 3+ hero CC/Q/W pressure (no respawn churn!)
          const softVictim = pri >= 2 ? findOldestPri1(0.0) : (isExtremeFrame ? findOldestPri1(0.32) : null);
          if (softVictim !== null) {
            evictedIds.add(softVictim.id);
            evictedIdList.push(softVictim.id);
            releaseVFXEntry(softVictim.id, softVictim);
          }
        }
        entry = buildVFXActor(ev, activeList.length >= 16 || isDenseFrame, activeList.length >= 24 || isExtremeFrame);
        entry.listIdx = activeList.length;
        activeList.push(entry);
        scene.add(entry.group);
        activeVFX.set(ev.id, entry);
      }

      const loadBoost = (entry.priority === 1 && isExtremeFrame) ? 1.42 : ((entry.priority === 1 && isDenseFrame) ? 1.24 : 1.0);
      const prog = Math.max(0, Math.min(1, (1 - ev.life / Math.max(0.05, ev.maxLife)) * loadBoost));
      entry.lastProg = prog;
      entry.group.visible = prog < 0.985;
      if (!entry.group.visible) continue;
      const _invP = 1 - prog;
      const easeOut = 1 - _invP * _invP * (0.4 + 0.6 * _invP);
      const items = entry.items;

      // Universal particle/ember/spike/mote animations (zero allocations + dense overdraw throttle!)
      for (let s = 0; s < items.length; s++) {
        const it = items[s];
        const u = it.userData;
        if (!u) continue;
        if (u.isLowRing) {
          if (isDenseFrame && entry.priority < 3) {
            if (lowRingsVisible >= maxLowRings || prog > (isExtremeFrame ? 0.62 : 0.78)) {
              it.visible = false;
              continue;
            }
            lowRingsVisible++;
            it.visible = true;
          } else {
            it.visible = true;
          }
        }
        if (u.isMinor && isDenseFrame) {
          if (minorPlanesVisible >= maxMinorPlanes || prog > (isExtremeFrame ? 0.40 : 0.56)) {
            it.visible = false;
            continue;
          }
          minorPlanesVisible++;
          it.visible = true;
        }
        if (u.isSpark) {
          const d = 0.8 + easeOut * u.spd;
          it.position.set(Math.cos(u.a) * d, u.baseY + easeOut * 3.8 * u.up - prog * prog * 2.4, Math.sin(u.a) * d);
          if (u.isMinor) {
            const sc = Math.max(0.08, 1.0 - prog * (isDenseFrame ? 1.35 : 0.88));
            it.scale.set(u.baseLen * sc, u.baseLen * 0.36 * sc, 1);
          }
        } else if (u.isSpike) {
          const rise = Math.min(1, prog * 4.2) * (1 - Math.max(0, prog - 0.68) * 3.0);
          it.scale.y = Math.max(0.15, (u.h || 8.0) * rise);
          it.position.y = Math.max(0, it.scale.y * 0.42);
        } else if (u.isOrbit) {
          const a = u.a + time * 4.4;
          it.position.set(Math.cos(a) * u.rad, it.position.y, Math.sin(a) * u.rad);
          it.rotation.y = -a;
        } else if (u.isRiseEmber) {
          const a = u.a + prog * 2.6;
          const rad = u.rad * (0.85 + easeOut * 0.75);
          it.position.set(Math.cos(a) * rad, u.baseY + easeOut * u.riseH, Math.sin(a) * rad);
          it.scale.setScalar(u.baseSz * (1.0 - prog * 0.62));
          it.rotation.z = a;
        } else if (u.isRiseCross) {
          const a = u.a + prog * 1.1;
          it.position.set(Math.cos(a) * u.rad, u.baseY + easeOut * u.riseH, Math.sin(a) * u.rad);
          const pop = Math.min(1, prog * 4.0) * (1 - Math.max(0, prog - 0.65) * 2.4);
          it.scale.setScalar(Math.max(0.15, u.baseSz * (0.65 + 0.55 * pop)));
          it.rotation.z = time * 1.8 + u.a;
        } else if (u.isSpiralMote) {
          const cyc = (time * 0.52 + u.phase) % 1.0;
          const a = u.a + time * 3.6 + cyc * 5.2;
          const rad = u.rad * (0.72 + Math.sin(cyc * Math.PI) * 0.35);
          it.position.set(Math.cos(a) * rad, u.baseY + cyc * u.riseH, Math.sin(a) * rad);
          const pulse = Math.sin(cyc * Math.PI);
          it.scale.setScalar(Math.max(0.12, u.baseSz * (0.45 + 0.75 * pulse)));
          it.rotation.y = -a;
        } else if (u.isLiftRing) {
          const cyc = (time * 0.58 + u.phase) % 1.0;
          it.position.y = 0.8 + cyc * u.maxH;
          const sScale = u.baseR * (0.72 + 0.42 * (1 - cyc));
          it.scale.set(sScale, sScale, 1.4);
        } else if (u.isInkPop) {
          it.scale.setScalar(u.baseSz * (0.65 + easeOut * 0.95));
          it.rotation.z = u.spin + prog * 1.4;
          it.visible = prog < u.hideAt;
        }
      }

      // Per-event choreographed animation (v=83 AAA punch & readability!)
      const mode = entry.mode;
      if (mode === 'minion_death') {
        if (items[0] && items[0].visible) items[0].scale.setScalar(0.50 + easeOut * 1.42);
        if (items[1]) { items[1].position.y = 1.6 + easeOut * 4.8; items[1].scale.setScalar(0.70 + easeOut * 0.72); items[1].rotation.y = time * 3.6; }
        if (items[2]) { if (isDenseFrame) items[2].visible = false; else { items[2].visible = true; items[2].position.y = 1.2 + easeOut * 2.8; items[2].scale.setScalar(0.70 + easeOut * 1.08); items[2].rotation.z = prog * 2.2; } }
        if (items[3]) { items[3].visible = !isDenseFrame && prog < 0.28; items[3].scale.setScalar(0.55 + prog * 2.5); }
      } else if (mode === 'medic_heal_pulse') {
        if (items[0]) items[0].scale.setScalar(0.62 + easeOut * 1.22);
        if (items[1]) { items[1].scale.setScalar(0.48 + easeOut * 1.30); items[1].rotation.z = prog * 1.35; }
        if (items[2]) { items[2].scale.setScalar(0.62 + easeOut * 0.90); items[2].rotation.z = -prog * 2.0; }
        if (items[3]) items[3].scale.set(1.0 + prog * 0.65, Math.max(0.25, 1.0 - prog * 0.38), 1.0 + prog * 0.65);
      } else if (mode === 'soul_secure') {
        const pop = Math.min(1, prog * 5.5);
        if (items[0]) { items[0].scale.setScalar(0.42 + pop * 1.02 + easeOut * 0.45); items[0].rotation.y = time * 5.6; }
        if (items[1]) { items[1].scale.setScalar(0.38 + pop * 1.28); items[1].rotation.y = -time * 6.4; }
        if (items[2]) { items[2].position.y = 1.2 + easeOut * 8.6; const rs = 2.9 * (1.0 - prog * 0.36); items[2].scale.set(rs, rs, 1.8); }
        if (items[3]) { items[3].position.y = 0.6 + easeOut * 6.4; const rs2 = 2.2 * (1.0 - prog * 0.30); items[3].scale.set(rs2, rs2, 1.5); }
        if (items[4]) items[4].scale.setScalar(0.55 + easeOut * 1.32);
        if (items[5]) items[5].scale.set(1.25 - prog * 0.85, 0.6 + easeOut * 0.85, 1.25 - prog * 0.85);
      } else if (mode === 'soul_deny') {
        const snap = Math.min(1, prog * 7.2);
        if (items[0]) { items[0].scale.setScalar(0.52 + snap * 0.92 + prog * 0.24); items[0].rotation.y = prog * 0.6 + Math.sin(prog * 32.0) * 0.06 * (1 - prog); }
        if (items[1]) { items[1].scale.setScalar(0.42 + snap * 1.02); items[1].visible = prog < 0.52; }
        if (items[2]) items[2].scale.setScalar(0.52 + easeOut * 1.32);
      } else if (mode === 'tp_channel_beam') {
        const ramp = Math.min(1, prog * 6.5);
        const charge = prog > 0.70 ? (prog - 0.70) / 0.30 : 0.0;
        const swell = 0.92 + Math.sin(time * (9.0 + charge * 12.0)) * 0.08 + prog * 0.16 + charge * 0.22;
        if (items[0]) items[0].scale.set(2.85 * ramp * swell, 36, 2.85 * ramp * swell);
        if (items[1]) items[1].scale.set(1.12 * ramp * (1 + prog * 0.26 + charge * 0.25), 40, 1.12 * ramp * (1 + prog * 0.26 + charge * 0.25));
        if (items[2]) items[2].rotation.z = time * (1.5 + charge * 2.5);
        if (items[3]) items[3].rotation.z = -time * (2.2 + charge * 3.0);
        if (items[4]) items[4].scale.setScalar(1.0 + Math.sin(time * 6.5) * 0.08 + charge * 0.16);
      } else if (mode === 'tp_arrive') {
        const shrink = Math.max(0.06, 1 - easeOut * 0.92);
        if (items[0]) items[0].scale.set(3.0 * shrink, 42, 3.0 * shrink);
        if (items[1]) items[1].scale.set(4.8 * (0.45 + easeOut * 0.70), 38, 4.8 * (0.45 + easeOut * 0.70));
        if (items[2]) items[2].scale.setScalar(0.48 + easeOut * 1.32);
        if (items[3]) { items[3].scale.setScalar(0.55 + easeOut * 1.22); items[3].rotation.z = prog * 2.6; }
        if (items[4]) items[4].scale.setScalar(1.38 - easeOut * 0.72);
        if (items[5]) { items[5].position.y = 0.9 + easeOut * 9.5; const rs = 3.2 + easeOut * 2.8; items[5].scale.set(rs, rs, 1.5); }
      } else if (mode === 'boss_stagger') {
        if (items[0]) { items[0].scale.setScalar(0.55 + easeOut * 1.22); items[0].rotation.y = time * 3.4; }
        if (items[1]) items[1].scale.setScalar(0.62 + easeOut * 0.92);
        if (items[2]) items[2].scale.setScalar(0.52 + easeOut * 1.28);
        if (items[3]) items[3].scale.set(1.35 - prog * 0.72, 1.0, 1.35 - prog * 0.72);
        if (items[4]) { const rs = 3.2 + easeOut * 6.8; items[4].scale.set(rs, rs, 1.6); }
      } else if (mode === 'boss_slam') {
        if (items[0]) items[0].scale.setScalar(0.85 + easeOut * 0.48);
        if (items[1]) items[1].scale.setScalar(0.48 + easeOut * 1.26);
        if (items[2]) items[2].scale.setScalar(0.32 + easeOut * 1.32);
        if (items[3]) items[3].scale.setScalar(0.80 + easeOut * 0.90);
        if (items[4]) items[4].scale.set(1.15 - prog * 0.55, 0.7 + easeOut * 0.45, 1.15 - prog * 0.55);
      } else if (mode === 'boss_eruption') {
        if (items[0]) items[0].scale.setScalar(0.85 + easeOut * 0.46);
        if (items[1]) items[1].scale.setScalar(0.50 + easeOut * 1.24);
        if (items[2]) items[2].scale.set(0.95 + easeOut * 0.35 - prog * 0.55, 0.75 + easeOut * 0.40, 0.95 + easeOut * 0.35 - prog * 0.55);
        if (items[3]) items[3].scale.set(Math.max(0.15, 1.2 - prog * 0.95), 0.8 + easeOut * 0.35, Math.max(0.15, 1.2 - prog * 0.95));
        if (items[4]) items[4].scale.setScalar(0.80 + easeOut * 0.88);
      } else if (mode === 'hit_impact') {
        const snap = Math.min(1, prog * 6.5);
        if (items[0] && items[0].visible) items[0].scale.setScalar(0.46 + easeOut * 1.28);
        if (items[1]) { items[1].scale.setScalar(0.55 + snap * 0.65); items[1].visible = prog < (isDenseFrame ? 0.36 : 0.48); }
        if (items[2]) { items[2].scale.setScalar(0.68 + easeOut * 0.90); items[2].rotation.z += 0.12; }
        if (items[3]) { if (isDenseFrame) items[3].visible = false; else { items[3].visible = true; items[3].scale.setScalar(0.64 + easeOut * 0.90); items[3].rotation.z -= 0.13; } }
      } else if (mode === 'dash_afterimage') {
        if (items[0]) items[0].scale.set(Math.max(0.18, 1.28 - prog * 0.62), 5.2 + easeOut * 1.4, Math.max(0.18, 1.28 - prog * 0.62));
        if (items[1] && items[1].visible) items[1].scale.setScalar(0.62 + easeOut * 0.92);
        if (items[2]) items[2].scale.setScalar(0.72 + easeOut * 0.85);
      } else if (mode === 'flash_burst') {
        if (items[0] && items[0].visible) items[0].scale.setScalar(0.42 + easeOut * 1.15);
        if (items[1]) { items[1].scale.setScalar(0.58 + easeOut * 0.90); items[1].rotation.z = prog * 2.2; }
      } else if (mode === 'water_ripple') {
        if (items[0]) items[0].scale.setScalar(0.75 + easeOut * 2.0);
        if (items[1]) items[1].scale.setScalar(0.55 + easeOut * 1.8);
      } else if (mode === 'combo_link' || mode === 'perfect_dodge' || mode === 'tree_leap') {
        if (items[0]) { items[0].scale.setScalar(0.65 + easeOut * 1.25); items[0].rotation.z += 0.16; }
        if (items[1]) { items[1].scale.setScalar(0.6 + easeOut * 1.35); items[1].rotation.z -= 0.12; }
        if (items[2]) { items[2].scale.setScalar(0.7 + easeOut * 1.1); items[2].rotation.z = prog * 2.4; }
      } else if (mode === 'combo_finisher') {
        if (items[0]) items[0].scale.setScalar(0.85 + easeOut * 0.65);
        if (items[1]) { items[1].scale.setScalar(0.6 + easeOut * 0.9); items[1].rotation.z = prog * 2.6; }
        if (items[2]) items[2].scale.setScalar(0.5 + easeOut * 1.35);
        if (items[3]) items[3].scale.setScalar(0.45 + easeOut * 1.55);
      } else if (mode === 'cast_flash') {
        if (items[0]) { items[0].scale.setScalar(0.55 + easeOut * 0.95); items[0].rotation.z = prog * 3.0; }
        if (items[1]) items[1].scale.setScalar(1.25 - easeOut * 0.5);
      } else if (mode === 'double_jump' || mode === 'parkour_land' || mode === 'aerial_cast') {
        if (items[0]) items[0].scale.setScalar(0.55 + easeOut * 1.35);
        if (items[1]) { items[1].scale.setScalar(0.6 + easeOut * 1.35); items[1].rotation.z = prog * 1.6; }
      } else if (mode === 'kill_pillar') {
        if (items[0]) { items[0].scale.setScalar(0.65 + easeOut * 1.25); items[0].rotation.z = prog * 1.4; }
        if (items[1]) items[1].scale.setScalar(0.5 + easeOut * 1.45);
        if (items[2]) items[2].scale.setScalar(0.45 + easeOut * 1.65);
        if (items[5]) items[5].scale.setScalar(0.9 + easeOut * 1.6);
      } else if (mode === 'level_up') {
        if (items[0]) { items[0].scale.setScalar(0.65 + easeOut * 0.85); items[0].rotation.z = prog * 2.2; }
        if (items[2]) { items[2].position.y = 0.8 + easeOut * 9.0; items[2].scale.setScalar(0.7 + easeOut * 1.1); }
      } else if (mode === 'jb_w') {
        entry.group.rotation.y = time * 16;
        entry.group.scale.setScalar((0.78 + easeOut * 0.36) * burstScaleMul);
      } else if (mode === 'jb_r') {
        if (items[0]) items[0].scale.setScalar(0.75 + easeOut * 0.72);
        if (items[1]) items[1].scale.setScalar(0.75 + easeOut * 0.72);
        if (items[3]) { items[3].scale.setScalar(0.6 + easeOut * 0.75); items[3].rotation.z = prog * 1.2; }
        if (items[4]) items[4].scale.setScalar(0.45 + easeOut * 1.15);
      } else if (mode === 'abu_q') {
        if (items[0]) { items[0].position.y = Math.max(1.2, 14 * (1 - Math.min(1, prog * 2.4))); items[0].rotation.y = prog * 3.0; }
        if (items[2]) items[2].scale.setScalar(0.5 + easeOut * 0.9);
      } else if (mode === 'icy_e') {
        if (items[0]) items[0].position.set(Math.sin(entry.yaw) * prog * 24, 2.6, Math.cos(entry.yaw) * prog * 24);
      } else if (mode === 'gp_r') {
        const epic = prog < 0.55;
        if (items[0]) items[0].visible = epic;
        if (items[1]) { items[1].visible = !epic; items[1].scale.setScalar(epic ? 0.5 : (1.0 + (prog - 0.55) * 2.4)); }
      } else if (mode === 'leviathan_slam' || mode === 'demon_r' || mode === 'ultra_r') {
        if (items[0]) items[0].rotation.z = prog * 1.3;
        if (items[1]) items[1].scale.setScalar(0.48 + easeOut * 1.18);
      }

      // Flat zero-traverse smoothstep tail fade + dense bloom/scale temper + strict opacity <= 0.015 skip
      const fs = entry.fadeStart;
      const fadeLin = prog > fs ? Math.max(0.0, (1 - prog) / (1 - fs)) : 1.0;
      const fade = prog > fs ? fadeLin * fadeLin * (3 - 2 * fadeLin) : 1.0;
      const effAlphaMul = entry.priority < 3 ? fade * burstAlphaMul : fade;
      if (effAlphaMul <= 0.015) {
        entry.group.visible = false;
        continue;
      }
      if (mode !== 'jb_w') {
        const gScale = entry.priority < 3 ? burstScaleMul : 1.0;
        if (gScale <= 0.015) {
          entry.group.visible = false;
          continue;
        }
        entry.group.scale.setScalar(gScale);
      } else if (entry.group.scale.x <= 0.015 || entry.group.scale.y <= 0.015) {
        entry.group.visible = false;
        continue;
      }
      const fMats = entry.fadeMats;
      if (prog > fs || entry.priority < 3) {
        for (let mIdx = 0; mIdx < fMats.length; mIdx++) {
          const fm = fMats[mIdx];
          fm.opacity = (fm.userData?.baseOpacity ?? 0.95) * effAlphaMul;
        }
      }
      const sMats = entry.shaderMats;
      for (let mIdx = 0; mIdx < sMats.length; mIdx++) {
        const sm = sMats[mIdx];
        sm.uniforms.uProgress.value = prog;
        sm.uniforms.uOpacity.value = (sm.userData?.baseOpacity ?? 0.92) * effAlphaMul;
      }
      // v=91 Skip near-zero alpha OR zero/tiny-scale meshes so sub-pixel/invisible geometry pays zero GPU draw cost!
      for (let s = 0; s < items.length; s++) {
        const it = items[s];
        if (it.visible && (it.scale.x <= 0.015 || it.scale.y <= 0.015)) it.visible = false;
      }
      const aMeshes = entry.alphaMeshes;
      for (let mIdx = 0; mIdx < aMeshes.length; mIdx++) {
        const am = aMeshes[mIdx];
        if (!am.visible) continue;
        if (am.scale.x <= 0.015 || am.scale.y <= 0.015) { am.visible = false; continue; }
        const m = am.material;
        const op = m.userData?.isShaderVFX ? m.uniforms.uOpacity.value : m.opacity;
        if (op <= 0.015) am.visible = false;
      }
    }

    // 2. Orbiting Boon Halos & Upgraded Sheikah Recall Pillars (zero iterator allocs!)
    aliveChamps.clear();
    const champs = state.champions || EMPTY_ARR;
    for (let i = 0; i < champs.length; i++) {
      const c = champs[i];
      if (c.respawn > 0) continue;
      aliveChamps.add(c.id);
      let bg = buffGroupPool.get(c.id);
      if (c.blueBuff > 0 || c.redBuff > 0 || c.baronBuff > 0) {
        if (!bg) {
          bg = new THREE.Group();
          const bRing = makeMesh(V_GEOS.turretRing, markShared(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })), 0, 0.26, 0, 2.5, 2.5, 1, -Math.PI / 2);
          const bOrb = makeMesh(V_GEOS.plane, blueGemMat, 2.5, 1.5, 0, 1.8, 1.8, 1, -Math.PI / 2);
          const rRing = makeMesh(V_GEOS.turretRing, markShared(new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })), 0, 0.28, 0, 2.95, 2.95, 1, -Math.PI / 2);
          const rOrb = makeMesh(V_GEOS.plane, redGemMat, -2.95, 1.5, 0, 1.8, 1.8, 1, -Math.PI / 2);
          const barRing = makeMesh(V_GEOS.turretRing, markShared(new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })), 0, 0.30, 0, 3.4, 3.4, 1, -Math.PI / 2);
          const barOrb = makeMesh(V_GEOS.plane, baronGemMat, 0, 1.85, 3.4, 2.3, 2.3, 1, -Math.PI / 2);
          bg.add(bRing, bOrb, rRing, rOrb, barRing, barOrb);
          bg.userData = { bRing, bOrb, rRing, rOrb, barRing, barOrb };
          scene.add(bg);
          buffGroupPool.set(c.id, bg);
          buffKeyList.push(c.id);
        }
        bg.visible = true;
        bg.position.set(c.x * SCALE, (c.z || 0) * SCALE, c.y * SCALE);
        const u = bg.userData;
        u.bRing.visible = u.bOrb.visible = c.blueBuff > 0;
        u.rRing.visible = u.rOrb.visible = c.redBuff > 0;
        u.barRing.visible = u.barOrb.visible = c.baronBuff > 0;
        u.bOrb.position.set(Math.cos(time * 3.8) * 2.5, 1.45, Math.sin(time * 3.8) * 2.5);
        u.rOrb.position.set(Math.cos(-time * 3.4) * 2.95, 1.55, Math.sin(-time * 3.4) * 2.95);
        u.barOrb.position.set(Math.cos(time * 2.6) * 3.4, 1.85, Math.sin(time * 2.6) * 3.4);
      } else if (bg) {
        bg.visible = false;
      }

      let rp = recallPillars.get(c.id);
      if (c.recallTimer > 0) {
        if (!rp) {
          rp = new THREE.Group();
          const rune = makeMesh(V_GEOS.plane, recallRuneMat, 0, 0.34, 0, 6.8, 6.8, 1, -Math.PI / 2);
          const beam = makeMesh(V_GEOS.openCyl, recallBeamMat, 0, 7.0, 0, 2.0, 14.0, 2.0);
          const r1 = makeMesh(V_GEOS.turretInner, recallRingGoldMat, 0, 1.2, 0, 2.5, 2.5, 1, -Math.PI / 2);
          const r2 = makeMesh(V_GEOS.turretInner, recallRingCyanMat, 0, 3.0, 0, 2.1, 2.1, 1, -Math.PI / 2);
          rp.add(rune, beam, r1, r2);
          rp.userData = { rune, r1, r2 };
          scene.add(rp);
          recallPillars.set(c.id, rp);
          recallKeyList.push(c.id);
        }
        rp.visible = true;
        rp.position.set(c.x * SCALE, (c.z || 0) * SCALE, c.y * SCALE);
        rp.userData.rune.rotation.z = time * 1.4;
        rp.userData.r1.position.y = 0.6 + ((time * 3.4) % 4.8);
        rp.userData.r2.position.y = 0.6 + ((time * 3.4 + 2.4) % 4.8);
      } else if (rp) {
        rp.visible = false;
      }
    }
    for (let i = 0; i < buffKeyList.length; i++) {
      const cid = buffKeyList[i];
      if (!aliveChamps.has(cid)) buffGroupPool.get(cid).visible = false;
    }
    for (let i = 0; i < recallKeyList.length; i++) {
      const cid = recallKeyList[i];
      if (!aliveChamps.has(cid)) recallPillars.get(cid).visible = false;
    }

    // 3. RAZOR-THIN Enemy Turret Range Hairline Rings + Laser Aggro Line!
    const player = state.player;
    laserFrom.length = 0;
    laserTo.length = 0;
    const turrets = state.turrets || EMPTY_ARR;
    for (let idx = 0; idx < turrets.length; idx++) {
      const t = turrets[idx];
      let tr = turretRangePool.get(idx);
      const showRing = t.hp > 0 && t.team !== player.team && Math.hypot(player.x - t.x, player.y - t.y) < t.range + 220;
      const targetingMe = Boolean(t.hp > 0 && t.target && t.target.isPlayer && player.respawn <= 0);
      if (showRing) {
        if (!tr) {
          const mat = markShared(new THREE.MeshBasicMaterial({
            color: 0xd14d5c, side: THREE.DoubleSide, transparent: true, opacity: 0.22, depthWrite: false
          }));
          tr = makeMesh(V_GEOS.turretRing, mat, t.x * SCALE, 0.30, t.y * SCALE, t.range * SCALE, t.range * SCALE, 1, -Math.PI / 2);
          scene.add(tr); turretRangePool.set(idx, tr);
        }
        tr.visible = true;
        tr.material.color.setHex(targetingMe ? 0xf43f5e : 0xf5c563);
        tr.material.opacity = targetingMe ? (0.48 + Math.sin(time * 12) * 0.14) : 0.20;
      } else if (tr) {
        tr.visible = false;
      }
      if (targetingMe) {
        laserFrom.push(t);
        laserTo.push(player);
      }
    }
    while (turretLaserPool.length < laserFrom.length) {
      const lm = makeMesh(V_GEOS.plane, laserMat, 0, 0, 0, 1.35, 1, 1);
      scene.add(lm); turretLaserPool.push(lm);
    }
    for (let i = 0; i < turretLaserPool.length; i++) {
      if (i < laserFrom.length) {
        const from = laserFrom[i];
        const to = laserTo[i];
        _v1.set(from.x * SCALE, 10.8, from.y * SCALE);
        _v2.set(to.x * SCALE, 2.6 + (to.z || 0) * SCALE, to.y * SCALE);
        const len = _v1.distanceTo(_v2);
        const m = turretLaserPool[i];
        m.visible = true;
        m.position.copy(_v1).add(_v2).multiplyScalar(0.5);
        m.scale.set(1.2, len, 1);
        _dir.copy(_v2).sub(_v1).normalize();
        m.quaternion.setFromUnitVectors(_up, _dir);
      } else {
        turretLaserPool[i].visible = false;
      }
    }

    // 4. Stealth Ward Totems (flat swap-remove list -> zero iterator allocs!)
    aliveWards.clear();
    const wards = state.wards || EMPTY_ARR;
    for (let i = 0; i < wards.length; i++) {
      const wd = wards[i];
      aliveWards.add(wd.id);
      let wm = wardMeshes.get(wd.id);
      if (!wm) {
        wm = new THREE.Group();
        wm.add(makeMesh(V_GEOS.cyl, wardStoneMat, 0, 0.75, 0, 0.42, 1.5, 0.42));
        const eye = makeMesh(V_GEOS.oct, wardEyeMat, 0, 2.0, 0, 0.48, 0.68, 0.48);
        const vr = makeMesh(V_GEOS.turretRing, wardVisMat, 0, 0.28, 0, wd.r * SCALE, wd.r * SCALE, 1, -Math.PI / 2);
        wm.add(eye, vr); wm.userData = { eye };
        scene.add(wm); wardMeshes.set(wd.id, wm);
        wardKeyList.push(wd.id);
      }
      wm.position.set(wd.x * SCALE, 0, wd.y * SCALE);
      wm.userData.eye.rotation.y = time * 3.0;
      wm.userData.eye.position.y = 2.0 + Math.sin(time * 4.2) * 0.22;
    }
    for (let i = wardKeyList.length - 1; i >= 0; i--) {
      const id = wardKeyList[i];
      if (!aliveWards.has(id)) {
        scene.remove(wardMeshes.get(id));
        wardMeshes.delete(id);
        const last = wardKeyList.pop();
        if (i < wardKeyList.length) wardKeyList[i] = last;
      }
    }

    // 5. Pooled Stylized BOTW/Souls Fill-Progress Boss Telegraph Decals (exact 1:1 hitbox match!)
    const teles = state.bossTelegraphs || EMPTY_ARR;
    while (telegraphPool.length < teles.length) {
      const m = new THREE.Mesh(teleGeo, makeTelegraphMat());
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.renderOrder = 3;
      scene.add(m);
      telegraphPool.push(m);
    }
    for (let i = 0; i < telegraphPool.length; i++) {
      const tm = telegraphPool[i];
      if (i < teles.length) {
        const tg = teles[i];
        tm.visible = true;
        const u = tm.material.uniforms;
        const pVal = Math.min(1, Math.max(0, tg.progress || 0));
        u.uColor.value.set(pVal > 0.72 ? '#fef08a' : (tg.color || '#ff5e2b'));
        u.uProgress.value = pVal;
        u.uHalfAngle.value = tg.halfAngle || 0.52;
        u.uInnerRatio.value = tg.outerR ? Math.min(0.85, (tg.innerR || 0) / tg.outerR) : 0.40;
        const yPos = (tg.groundZ || 0) * SCALE + 0.34;
        if (tg.shape === 'cone') {
          u.uShape.value = 1;
          const sz = (tg.r || 150) * SCALE;
          tm.position.set((tg.x + Math.cos(tg.angle) * (tg.r || 150) * 0.5) * SCALE, yPos, (tg.y + Math.sin(tg.angle) * (tg.r || 150) * 0.5) * SCALE);
          tm.rotation.set(-Math.PI / 2, 0, -(tg.angle - Math.PI / 2));
          tm.scale.set(sz * 2, sz, 1);
        } else if (tg.shape === 'line') {
          u.uShape.value = 2;
          const rawLen = tg.len || tg.length || 240;
          const rawW = tg.w || (tg.halfW ? tg.halfW * 2 : 64);
          const len = rawLen * SCALE;
          const w = rawW * SCALE;
          tm.position.set((tg.x + Math.cos(tg.angle) * rawLen * 0.5) * SCALE, yPos, (tg.y + Math.sin(tg.angle) * rawLen * 0.5) * SCALE);
          tm.rotation.set(-Math.PI / 2, 0, -(tg.angle - Math.PI / 2));
          tm.scale.set(w, len, 1);
        } else if (tg.shape === 'donut' || tg.shape === 'ring') {
          u.uShape.value = 3;
          const sz = (tg.outerR || tg.r || 165) * 2 * SCALE;
          tm.position.set(tg.x * SCALE, yPos, tg.y * SCALE);
          tm.rotation.set(-Math.PI / 2, 0, 0);
          tm.scale.set(sz, sz, 1);
        } else if (tg.shape === 'cross') {
          u.uShape.value = 4;
          const sz = (tg.len || tg.r || 195) * 2 * SCALE;
          tm.position.set(tg.x * SCALE, yPos, tg.y * SCALE);
          tm.rotation.set(-Math.PI / 2, 0, -tg.angle);
          tm.scale.set(sz, sz, 1);
        } else {
          u.uShape.value = 0;
          const sz = (tg.r || 72) * 2 * SCALE;
          tm.position.set(tg.x * SCALE, yPos, tg.y * SCALE);
          tm.rotation.set(-Math.PI / 2, 0, 0);
          tm.scale.set(sz, sz, 1);
        }
      } else {
        tm.visible = false;
      }
    }

    // 6. Animate pooled BOTW Parkour Reset wind-spirit bursts
    for (let i = 0; i < resetBursts.length; i++) {
      const b = resetBursts[i];
      if (!b.visible) continue;
      b.userData.life += dt;
      const p = b.userData.life / b.userData.maxLife;
      if (p >= 1) { b.visible = false; continue; }
      const ease = 1 - Math.pow(1 - p, 3);
      const rOp = (1 - p) * 0.95;
      const pOp = (1 - p) * 0.42;
      if (rOp <= 0.015 && pOp <= 0.015) { b.visible = false; continue; }
      const rScale = 0.55 + ease * 2.15;
      const pScaleX = 1.8 * (1 - p * 0.65);
      const pScaleY = 6.4 * (0.4 + ease * 0.9);
      b.userData.ring.visible = rOp > 0.015 && rScale > 0.015;
      b.userData.pillar.visible = pOp > 0.015 && pScaleX > 0.015 && pScaleY > 0.015;
      b.userData.ring.scale.setScalar(rScale);
      b.userData.ring.position.y = ease * 3.8;
      b.userData.rMat.opacity = rOp;
      b.userData.pillar.scale.set(pScaleX, pScaleY, pScaleX);
      b.userData.pMat.opacity = pOp;
    }

    // 7. Animate Destructible Falling Tree leaf & dust bursts
    for (let i = 0; i < treeFallBursts.length; i++) {
      const b = treeFallBursts[i];
      if (!b.visible) continue;
      b.userData.life += dt;
      const p = b.userData.life / b.userData.maxLife;
      if (p >= 1) { b.visible = false; continue; }
      const partOp = (1 - p) * 0.92;
      if (partOp <= 0.015) { b.visible = false; continue; }
      const parts = b.userData.parts;
      for (let mIdx = 0; mIdx < parts.length; mIdx++) {
        const m = parts[mIdx];
        const u = m.userData;
        m.visible = true;
        m.position.x += u.vx * dt;
        m.position.y = Math.max(0.1, m.position.y + (u.vy - p * 9.5) * dt);
        m.position.z += u.vz * dt;
        m.rotation.x += 5.0 * dt;
        m.rotation.y += 4.2 * dt;
        const pScale = Math.max(0.2, 1.0 - p * 0.72);
        m.visible = pScale > 0.015;
        m.scale.setScalar(pScale);
        m.material.opacity = partOp;
      }
    }
  }

  return { updateVFX, buildProjectileVisual };
}
