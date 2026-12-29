"""
v=83 Modern AAA Monsters, Dragons & Minions Pass — SHIESTY Sovereign's Reach
Rebuilds ALL 17 live-game GLBs (verified against renderer3d.js:84!):
  - 9 Jungle Monsters & Bosses: blue_buff, red_buff, krug, wolf, stag, raptor, toad, beetle, void_leviathan
  - 3 Live Elemental/Elder Dragons: ancient_wyrm, guardian_dragon, guardian_dragon_red
  - 5 Lane Minions: minion_melee, minion_caster, minion_cannon, minion_super, minion_medic

v=83 AAA Upgrades:
  - Tactile Cycles CUDA DUAL-BAKE: Hand-Painted sRGB Albedo (warm-top/cool-trough shading,
    deep cool-slate AO, Voronoi scales/cracks/veins, magma seams, ember-bark)
    + Tangent-Space NORMAL RELIEF MAP (stone chiseling, bark grain, dragon scales, hammered bronze!)
    packed directly inside every GLB for dynamic Three.js & UE5 lighting.
  - 9 Jungle Monsters & Bosses: finer layered armor/chitin plates, runic glow inlays,
    crisp curved horn/claw silhouettes, sculpted musculature (zero blockiness!).
  - Dragons: preserved praised Voronoi-veined emissive-feel wing membranes + sharper sculpted
    horn crowns, continuous dorsal spine crests, layered armored chest scutes & articulated jaw fangs!
  - Minions: gilded armor filigree, crested knight helms, upgraded brass-oak siege carriage,
    and upgraded minion_medic.glb with forged-brass EMERALD LANTERN CORE CAGE + sculpted
    multi-ripple billowing cloth pennant animated via its own dedicated BannerFlag bone!
  - Preserves TailBody split & claw_1 fix + Idle/Walk/Attack NLA clips.
  - Renders 3 crisp BLENDER_EEVEE studio sheets:
      v83_monsters_eevee.png (all 9 camps: 3x3 grid, each tile [3/4 | 55°]!)
      v83_dragons_eevee.png  (4 epic bosses: 4x2, row 1 3/4 Walk f6, row 2 55° Walk f6!)
      v83_minions_eevee.png  (5 minions incl. medic: 5x2, row 1 3/4, row 2 55°!)
"""

import os
import math
import shutil
import random
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

OUT_DIR = r"C:\Users\ahmis\.gemini\antigravity\scratch\inkbrawl-moba\public\models\ai_monsters"
UE5_MON_DIR = r"C:\Users\ahmis\Documents\Unreal Projects\InkBrawlUE5\Content\Models\Monsters"
SCRATCH_DIR = r"C:\Users\ahmis\.gemini\antigravity\brain\c44c44f8-ae52-44d7-8ed8-7df8afa2064b\scratch"
MONSTERS_SHEET = os.path.join(SCRATCH_DIR, "v94_monsters_eevee.png")
DRAGONS_SHEET = os.path.join(SCRATCH_DIR, "v94_dragons_eevee.png")
MINIONS_SHEET = os.path.join(SCRATCH_DIR, "v94_minions_eevee.png")

os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(UE5_MON_DIR, exist_ok=True)
os.makedirs(SCRATCH_DIR, exist_ok=True)

MAT_DEFS = {}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MAT_DEFS.clear()


def hex_to_rgba(h, alpha=1.0):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), alpha)


def make_mat(name, hx, dark_hx=None, edge_hx=None, style="stone", rough=0.70, metal=0.06, emit=None, emit_s=0.0, crack_hx=None, wing_glow=None):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name=name); m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = hex_to_rgba(hx)
        m.diffuse_color = hex_to_rgba(hx)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if emit and emit_s > 0:
            bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emit)
            bsdf.inputs["Emission Strength"].default_value = emit_s
    MAT_DEFS[name] = {
        "base": hx, "dark": dark_hx or hx, "edge": edge_hx or hx,
        "style": style, "rough": rough, "metal": metal,
        "emit": emit, "emit_s": emit_s, "crack": crack_hx, "wing_glow": wing_glow,
    }
    return m


def _is_emissive_mat(m):
    if not m: return False
    info = MAT_DEFS.get(m.name)
    if info and info["emit_s"] > 0.25: return True
    if m.use_nodes:
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf and bsdf.inputs.get("Emission Strength") and bsdf.inputs["Emission Strength"].default_value > 0.25:
            return True
    return False


# ---------------------------------------------------------------------------
# SMOOTH SCULPTING TOOLKIT (FPS-conscious, ZERO blockiness!)
# ---------------------------------------------------------------------------
def _finish_bm(bm, name, mat, loc=(0, 0, 0), rot=(0, 0, 0), subsurf=0, smooth_shade=True, bevel_amt=0.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_amt > 0.0 and len(bm.edges) > 0:
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(34.0)]
        if sharp:
            bmesh.ops.bevel(bm, geom=sharp, offset=bevel_amt, segments=1, affect="EDGES", clamp_overlap=True, profile=0.58)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_M"); bm.to_mesh(mesh); bm.free()
    for p in mesh.polygons: p.use_smooth = smooth_shade
    obj = bpy.data.objects.new(name, mesh); bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    obj.data.materials.append(mat)
    if subsurf > 0:
        mod = obj.modifiers.new("Sub", "SUBSURF"); mod.levels = subsurf; mod.render_levels = subsurf
        bpy.ops.object.select_all(action="DESELECT"); obj.select_set(True); bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        for p in obj.data.polygons: p.use_smooth = smooth_shade
    return obj


def add_sphere(name, loc, scale, mat, rot=(0, 0, 0), seg=12, ring=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1.0, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    o.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o


def add_organic_blob(name, loc, scale, mat, rot=(0, 0, 0), seed=0, subdiv=2, lump=0.14):
    rng = random.Random(seed)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    ph1, ph2 = rng.uniform(0, 6.28), rng.uniform(0, 6.28)
    for v in bm.verts:
        p = v.co
        d = 1.0 + lump * (math.sin(p.x * 3.1 + ph1) * math.cos(p.y * 2.9 + ph2) + 0.45 * math.sin(p.z * 3.7 + ph1))
        v.co = Vector((p.x * scale[0] * d, p.y * scale[1] * d, p.z * scale[2] * d))
    return _finish_bm(bm, name, mat, loc, rot, smooth_shade=True)


def add_lathe(name, profile_rz, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), sx=1.0, sy=1.0, subsurf=0, cap_bot=True, cap_top=True):
    bm = bmesh.new(); rings = []
    for r, z in profile_rz:
        rr = max(0.004, r)
        rings.append([bm.verts.new((math.cos(i / segs * math.tau) * rr * sx, math.sin(i / segs * math.tau) * rr * sy, z)) for i in range(segs)])
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(segs):
            i2 = (i + 1) % segs; bm.faces.new((r0[i], r0[i2], r1[i2], r1[i]))
    if cap_bot: bm.faces.new(list(reversed(rings[0])))
    if cap_top: bm.faces.new(rings[-1])
    return _finish_bm(bm, name, mat, loc, rot, subsurf=subsurf, smooth_shade=True)


def add_torus(name, loc, maj_r, min_r, mat, rot=(0, 0, 0), maj_seg=18, min_seg=6, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_segments=maj_seg, minor_segments=min_seg, major_radius=maj_r, minor_radius=min_r, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    o.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o


def add_tube(name, pts, rads, mat, sides=8, sx=1.0, sy=1.0, ridge_top=0.0, ring_bulge=0.0, cap_start=True, cap_end=True):
    bm = bmesh.new(); rings = []; n = len(pts)
    for i, (pt, rad) in enumerate(zip(pts, rads)):
        p = Vector(pt)
        if i == 0: t = (Vector(pts[1]) - p).normalized()
        elif i == n - 1: t = (p - Vector(pts[i - 1])).normalized()
        else: t = (Vector(pts[i + 1]) - Vector(pts[i - 1])).normalized()
        ref = Vector((0, 0, 1)) if abs(t.z) < 0.85 else Vector((1, 0, 0))
        bn = t.cross(ref).normalized(); nm = bn.cross(t).normalized()
        rm = 1.0 + (ring_bulge if i % 2 == 1 else -ring_bulge * 0.35)
        ring = []
        for s in range(sides):
            a = (s / sides) * math.tau; ca, sa = math.cos(a), math.sin(a)
            extra = ridge_top * max(0.0, sa) ** 3 if ridge_top > 0 else 0.0
            ring.append(bm.verts.new(p + bn * (ca * rad * sx * rm) + nm * (sa * rad * sy * rm + extra * rad)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for s in range(sides):
            s2 = (s + 1) % sides; bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    if cap_start: bm.faces.new(list(reversed(rings[0])))
    if cap_end: bm.faces.new(rings[-1])
    return _finish_bm(bm, name, mat, smooth_shade=True)


def add_blade(name, loc, w, thick, length, mat, rot=(0, 0, 0), sweep_y=0.0, curve_x=0.0, sides=6):
    pts = [
        (0.0, 0.0, 0.0), (curve_x * 0.28, sweep_y * 0.28, length * 0.36),
        (curve_x * 0.65, sweep_y * 0.66, length * 0.72), (curve_x, sweep_y, length),
    ]
    bm = bmesh.new()
    rads = [(w * 0.50, thick * 0.50), (w * 0.44, thick * 0.42), (w * 0.26, thick * 0.26), (w * 0.03, thick * 0.03)]
    rings = []
    for i, (pt, (rx, ry)) in enumerate(zip(pts, rads)):
        p = Vector(pt)
        if i == 0: t = (Vector(pts[1]) - p).normalized()
        elif i == len(pts) - 1: t = (p - Vector(pts[i - 1])).normalized()
        else: t = (Vector(pts[i + 1]) - Vector(pts[i - 1])).normalized()
        bn = Vector((1, 0, 0)) if abs(t.x) < 0.9 else Vector((0, 1, 0))
        nm = t.cross(bn).normalized(); bn = nm.cross(t).normalized()
        rings.append([bm.verts.new(p + bn * (math.cos(s / sides * math.tau) * rx) + nm * (math.sin(s / sides * math.tau) * ry)) for s in range(sides)])
    bm.faces.new(list(reversed(rings[0])))
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for s in range(sides):
            s2 = (s + 1) % sides; bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    bm.faces.new(rings[-1])
    return _finish_bm(bm, name, mat, loc, rot, smooth_shade=True)


def add_rounded_shield(name, loc, w, h, thick, mat, rot=(0, 0, 0), dome=0.14, segs=10, bevel_amt=0.0):
    bm = bmesh.new(); outline = []
    for i in range(segs):
        t = (i / segs) * math.tau; sx, sy = math.sin(t), math.cos(t)
        wm = (1.0 - 0.30 * ((-sy) ** 1.3)) if sy < 0 else (1.0 + 0.08 * math.sin(sy * math.pi))
        z = sy * h * (0.56 if sy < 0 else 0.48)
        outline.append((sx * w * 0.5 * wm, z))
    hy = thick * 0.5
    vf_o = [bm.verts.new((x, -hy, z)) for x, z in outline]
    vb_o = [bm.verts.new((x, hy, z)) for x, z in outline]
    vf_m = [bm.verts.new((x * 0.55, -hy - dome * 0.72, z * 0.55)) for x, z in outline]
    vb_m = [bm.verts.new((x * 0.55, hy + dome * 0.2, z * 0.55)) for x, z in outline]
    cf = bm.verts.new((0.0, -hy - dome, h * 0.04)); cb = bm.verts.new((0.0, hy + dome * 0.3, h * 0.04))
    for i in range(segs):
        i2 = (i + 1) % segs
        bm.faces.new((vf_o[i], vf_o[i2], vf_m[i2], vf_m[i])); bm.faces.new((vf_m[i], vf_m[i2], cf))
        bm.faces.new((vb_o[i2], vb_o[i], vb_m[i], vb_m[i2])); bm.faces.new((vb_m[i2], vb_m[i], cb))
        bm.faces.new((vf_o[i], vb_o[i], vb_o[i2], vf_o[i2]))
    return _finish_bm(bm, name, mat, loc, rot, bevel_amt=bevel_amt, smooth_shade=True)


def add_curved_rim_shield(name, loc, w, h, tube_r, mat, rot=(0, 0, 0), segs=10, sides=4):
    pts = []
    for i in range(segs):
        t = (i / segs) * math.tau; sx, sy = math.sin(t), math.cos(t)
        wm = (1.0 - 0.30 * ((-sy) ** 1.3)) if sy < 0 else (1.0 + 0.08 * math.sin(sy * math.pi))
        pts.append((sx * w * 0.5 * wm, 0.0, sy * h * (0.56 if sy < 0 else 0.48)))
    bm = bmesh.new(); rings = []
    for i in range(segs):
        p = Vector(pts[i]); tv = (Vector(pts[(i + 1) % segs]) - Vector(pts[i - 1])).normalized()
        bn = Vector((0, 1, 0)); nm = bn.cross(tv).normalized()
        rings.append([bm.verts.new(p + (bn * math.cos(s / sides * math.tau) + nm * math.sin(s / sides * math.tau)) * tube_r) for s in range(sides)])
    for i in range(segs):
        r0, r1 = rings[i], rings[(i + 1) % segs]
        for s in range(sides):
            s2 = (s + 1) % sides; bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    return _finish_bm(bm, name, mat, loc, rot, smooth_shade=True)


def add_crystal(name, loc, r, h, mat, rot=(0, 0, 0), sides=8):
    return add_lathe(name, [(0.008, -h * 0.5), (r, -h * 0.04), (r * 0.92, h * 0.06), (0.008, h * 0.52)], sides, mat, loc, rot)


def add_mushroom(name, base_pt, height, cap_r, mat_stem, mat_cap, mat_glow, rot=(0, 0, 0)):
    p = Vector(base_pt); e = Euler(tuple(math.radians(a) for a in rot), "XYZ").to_matrix()
    s0, s1, s2 = p, p + e @ Vector((0.06, 0, height * 0.55)), p + e @ Vector((0, 0, height))
    add_tube(f"{name}_Stem", [s0, s1, s2], [cap_r * 0.30, cap_r * 0.20, cap_r * 0.22], mat_stem, sides=10)
    add_lathe(f"{name}_Cap", [(cap_r * 0.98, -cap_r * 0.06), (cap_r * 0.90, cap_r * 0.22), (cap_r * 0.58, cap_r * 0.44), (cap_r * 0.16, cap_r * 0.54)], 16, mat_cap, s2, rot)
    add_sphere(f"{name}_Gill", s2 + e @ Vector((0, 0, -cap_r * 0.08)), (cap_r * 0.86, cap_r * 0.86, cap_r * 0.12), mat_glow, rot=rot, seg=14, ring=8)


def add_spoked_wheel(name, center, radius, width, mat_wood, mat_iron, mat_brass):
    cx, cy, cz = center
    add_torus(f"{name}_Rim", (cx, cy, cz), radius * 0.88, width * 0.52, mat_iron, (0, 90, 0), maj_seg=10, min_seg=4)
    add_torus(f"{name}_Wood", (cx, cy, cz), radius * 0.72, width * 0.32, mat_wood, (0, 90, 0), maj_seg=8, min_seg=4)
    add_lathe(f"{name}_Hub", [(radius * 0.24, -width * 0.68), (radius * 0.30, 0.0), (radius * 0.24, width * 0.68)], 6, mat_brass, (cx, cy, cz), (0, 90, 0))
    for si in range(4):
        a = math.radians(si * 45)
        add_tube(f"{name}_Spoke_{si}", [(cx, cy - math.cos(a) * radius * 0.74, cz - math.sin(a) * radius * 0.74), (cx, cy + math.cos(a) * radius * 0.74, cz + math.sin(a) * radius * 0.74)], [radius * 0.075, radius * 0.075], mat_wood, sides=4)


def add_rounded_arc(name, center, r_maj, r_min, a0_deg, a1_deg, mat, rot=(0, 0, 0), segs=10, sides=5):
    e = Euler(tuple(math.radians(a) for a in rot), "XYZ").to_matrix(); c = Vector(center)
    pts = [c + e @ Vector((math.cos(math.radians(a0_deg + (a1_deg - a0_deg) * (s / segs))) * r_maj, 0.0, math.sin(math.radians(a0_deg + (a1_deg - a0_deg) * (s / segs))) * r_maj)) for s in range(segs + 1)]
    return add_tube(name, pts, [r_min] * len(pts), mat, sides=sides)


def add_billowing_pennant(name, top_pt, w, h, mat_cloth, mat_trim, mat_cross):
    """Multi-ripple billowing curved double-sided pennant flag + gold border trim + glowing cross emblem!"""
    bm = bmesh.new(); tx, ty, tz = top_pt; nu, nv = 5, 6; th = 0.024
    gt, gb = [], []
    def surf_pt(u, v):
        z = tz - v * h
        taper = 1.0 - 0.14 * v
        # Dynamic S-curve billowing breeze rippling diagonally!
        wave = math.sin(v * math.pi * 1.85 + u * 0.9) * (0.14 + 0.10 * v)
        curl_x = math.sin(v * math.pi * 1.2) * 0.10
        x = tx + (u - 0.5) * w * taper + curl_x
        y = ty + wave + math.sin(u * math.pi) * 0.06
        notch = -0.28 * (1.0 - abs(u - 0.5) * 2.0) * (v ** 2.6)
        return Vector((x, y, z + notch))
    for vi in range(nv + 1):
        v = vi / nv; rt, rb = [], []
        for ui in range(nu + 1):
            p = surf_pt(ui / nu, v)
            rt.append(bm.verts.new(p + Vector((0, -th, 0))))
            rb.append(bm.verts.new(p + Vector((0, th, 0))))
        gt.append(rt); gb.append(rb)
    for vi in range(nv):
        for ui in range(nu):
            bm.faces.new((gt[vi][ui], gt[vi + 1][ui], gt[vi + 1][ui + 1], gt[vi][ui + 1]))
            bm.faces.new((gb[vi][ui + 1], gb[vi + 1][ui + 1], gb[vi + 1][ui], gb[vi][ui]))
    flag = _finish_bm(bm, name, mat_cloth, smooth_shade=True)
    # Gilded edge piping following the exact billowing left & right cloth hems!
    add_tube(f"{name}_TrimL", [surf_pt(0.0, v / 5.0) for v in range(6)], [0.026] * 6, mat_trim, sides=4)
    add_tube(f"{name}_TrimR", [surf_pt(1.0, v / 5.0) for v in range(6)], [0.026] * 6, mat_trim, sides=4)
    # Glowing emerald cross following exact billowing cloth wave on BOTH front & back faces!
    for fside in (-0.042, 0.042):
        s_tag = "F" if fside < 0 else "B"
        off = Vector((0, fside, 0))
        v_pts = [surf_pt(0.5, 0.18 + (0.50 * k / 4.0)) + off for k in range(5)]
        h_pts = [surf_pt(0.18 + (0.64 * k / 3.0), 0.43) + off for k in range(4)]
        add_tube(f"{name}_CrossV_{s_tag}", v_pts, [0.046] * len(v_pts), mat_cross, sides=4)
        add_tube(f"{name}_CrossH_{s_tag}", h_pts, [0.046] * len(h_pts), mat_cross, sides=4)
    return flag


# ---------------------------------------------------------------------------
# CYCLES CUDA DUAL-BAKE: HAND-PAINTED ALBEDO + TANGENT-SPACE NORMAL MAP
# ---------------------------------------------------------------------------
def _configure_cycles(scene, samples=8):
    scene.render.engine = "CYCLES"; scene.cycles.samples = samples
    scene.cycles.use_denoising = False; scene.cycles.use_adaptive_sampling = False; scene.cycles.max_bounces = 2
    try:
        cp = bpy.context.preferences.addons["cycles"].preferences
        cp.compute_device_type = "CUDA"; cp.refresh_devices()
        any_cuda = False
        for d in cp.devices:
            d.use = (d.type == "CUDA"); any_cuda = any_cuda or d.use
        if any_cuda: scene.cycles.device = "GPU"; return
    except Exception:
        pass
    scene.cycles.device = "CPU"


def _build_creature_emit_mat(src_mat, bmin, bmax, ao_dist=0.52):
    info = MAT_DEFS[src_mat.name]; style = info["style"]
    base, dark, edge = hex_to_rgba(info["base"]), hex_to_rgba(info["dark"]), hex_to_rgba(info["edge"])
    z_min, z_max = bmin.z, max(bmin.z + 0.3, bmax.z); span_x = max(1.0, max(abs(bmin.x), abs(bmax.x)))
    nt = src_mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    sep_pos = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(geom.outputs["Position"], sep_pos.inputs["Vector"])
    sep_nrm = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(geom.outputs["Normal"], sep_nrm.inputs["Vector"])

    def mix_rgba(a, b, fac, mode="MIX"):
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = mode
        if isinstance(fac, (int, float)): mx.inputs[0].default_value = fac
        else: nt.links.new(fac, mx.inputs[0])
        if isinstance(a, tuple): mx.inputs[6].default_value = a
        else: nt.links.new(a, mx.inputs[6])
        if isinstance(b, tuple): mx.inputs[7].default_value = b
        else: nt.links.new(b, mx.inputs[7])
        return mx.outputs[2]

    def map_r(val, f0, f1, t0=0.0, t1=1.0):
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = f0; mr.inputs["From Max"].default_value = f1
        mr.inputs["To Min"].default_value = t0; mr.inputs["To Max"].default_value = t1
        nt.links.new(val, mr.inputs["Value"]); return mr.outputs["Result"]

    n_macro = nt.nodes.new("ShaderNodeTexNoise")
    n_macro.inputs["Scale"].default_value = 2.6 if style not in ("scale", "feather", "fur") else 4.2
    n_macro.inputs["Detail"].default_value = 5.0; n_macro.inputs["Roughness"].default_value = 0.62; n_macro.inputs["Distortion"].default_value = 0.48
    nt.links.new(geom.outputs["Position"], n_macro.inputs["Vector"])

    dab_v = nt.nodes.new("ShaderNodeTexVoronoi"); dab_v.feature = "F1"; dab_v.inputs["Scale"].default_value = 4.6
    nt.links.new(geom.outputs["Position"], dab_v.inputs["Vector"])
    col = mix_rgba(mix_rgba(dark, base, n_macro.outputs["Fac"]), edge, map_r(dab_v.outputs["Distance"], 0.0, 0.85, 0.24, 0.0))

    if style in ("stone", "granite", "slate"):
        ve = nt.nodes.new("ShaderNodeTexVoronoi"); ve.feature = "DISTANCE_TO_EDGE"; ve.inputs["Scale"].default_value = 2.6 if style != "slate" else 3.2
        nt.links.new(geom.outputs["Position"], ve.inputs["Vector"])
        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].position = 0.014; cr.color_ramp.elements[0].color = (0.78, 0.78, 0.78, 1)
        cr.color_ramp.elements[1].position = 0.072; cr.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(ve.outputs["Distance"], cr.inputs["Fac"])
        col = mix_rgba(col, hex_to_rgba(info["crack"] or ("#1f2a3a" if style != "slate" else "#0f1622")), cr.outputs["Color"])
        if style == "stone":
            col = mix_rgba(col, hex_to_rgba("#305220"), map_r(sep_nrm.outputs["Z"], 0.52, 0.90, 0.0, 0.54))
            col = mix_rgba(col, hex_to_rgba("#182c19"), map_r(sep_pos.outputs["Z"], z_min, z_min + 1.25, 0.42, 0.0))
    elif style in ("bark", "ember_bark", "wood"):
        mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (4.8, 4.8, 1.2) if style != "wood" else (1.4, 4.6, 4.6)
        nt.links.new(geom.outputs["Position"], mp.inputs["Vector"])
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "X"
        wv.inputs["Scale"].default_value = 2.4; wv.inputs["Distortion"].default_value = 5.5; wv.inputs["Detail"].default_value = 4.0
        nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
        col = mix_rgba(dark, base, wv.outputs["Fac"])
        if style == "ember_bark":
            er = nt.nodes.new("ShaderNodeValToRGB")
            er.color_ramp.elements[0].position = 0.0; er.color_ramp.elements[0].color = (1, 1, 1, 1)
            er.color_ramp.elements[1].position = 0.16; er.color_ramp.elements[1].color = (0, 0, 0, 1)
            nt.links.new(wv.outputs["Fac"], er.inputs["Fac"])
            col = mix_rgba(col, hex_to_rgba(info["crack"] or "#d95916"), er.outputs["Color"])
    elif style == "scale":
        mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (5.0, 4.0, 5.8)
        nt.links.new(geom.outputs["Position"], mp.inputs["Vector"])
        vs = nt.nodes.new("ShaderNodeTexVoronoi"); vs.feature = "DISTANCE_TO_EDGE"; vs.inputs["Scale"].default_value = 1.9
        nt.links.new(mp.outputs["Vector"], vs.inputs["Vector"])
        vf = nt.nodes.new("ShaderNodeTexVoronoi"); vf.feature = "F1"; vf.inputs["Scale"].default_value = 1.9
        nt.links.new(mp.outputs["Vector"], vf.inputs["Vector"])
        sr = nt.nodes.new("ShaderNodeValToRGB")
        sr.color_ramp.elements[0].position = 0.02; sr.color_ramp.elements[0].color = (1, 1, 1, 1)
        sr.color_ramp.elements[1].position = 0.16; sr.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(vs.outputs["Distance"], sr.inputs["Fac"])
        col = mix_rgba(base, edge, map_r(vf.outputs["Distance"], 0.0, 0.62, 0.62, 0.0))
        col = mix_rgba(col, dark, sr.outputs["Color"])
    elif style == "void_scale":
        # Bolder luminous serpentine scales with amethyst-violet rune seams (crisper at 55° & leaner PNG!)
        mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (4.2, 4.2, 3.4)
        nt.links.new(geom.outputs["Position"], mp.inputs["Vector"])
        vs = nt.nodes.new("ShaderNodeTexVoronoi"); vs.feature = "DISTANCE_TO_EDGE"; vs.inputs["Scale"].default_value = 1.9
        nt.links.new(mp.outputs["Vector"], vs.inputs["Vector"])
        vf = nt.nodes.new("ShaderNodeTexVoronoi"); vf.feature = "F1"; vf.inputs["Scale"].default_value = 1.9
        nt.links.new(mp.outputs["Vector"], vf.inputs["Vector"])
        sr = nt.nodes.new("ShaderNodeValToRGB")
        sr.color_ramp.elements[0].position = 0.018; sr.color_ramp.elements[0].color = (1, 1, 1, 1)
        sr.color_ramp.elements[1].position = 0.13; sr.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(vs.outputs["Distance"], sr.inputs["Fac"])
        col = mix_rgba(dark, base, map_r(vf.outputs["Distance"], 0.0, 0.72, 0.88, 0.14))
        col = mix_rgba(col, edge, map_r(vf.outputs["Distance"], 0.0, 0.38, 0.62, 0.0))
        col = mix_rgba(col, hex_to_rgba(info["crack"] or "#e879f9"), sr.outputs["Color"])
    elif style == "wing_mem":
        abs_x = nt.nodes.new("ShaderNodeMath"); abs_x.operation = "ABSOLUTE"
        nt.links.new(sep_pos.outputs["X"], abs_x.inputs[0])
        span_f = map_r(abs_x.outputs["Value"], span_x * 0.16, span_x * 0.88, 0.0, 1.0)
        wg = hex_to_rgba(info["wing_glow"] or info["edge"])
        wr = nt.nodes.new("ShaderNodeValToRGB")
        wr.color_ramp.elements[0].position = 0.0; wr.color_ramp.elements[0].color = dark
        el1 = wr.color_ramp.elements.new(0.36); el1.color = base
        wr.color_ramp.elements[2].position = 0.84; wr.color_ramp.elements[2].color = wg
        nt.links.new(span_f, wr.inputs["Fac"])
        vv = nt.nodes.new("ShaderNodeTexVoronoi"); vv.feature = "DISTANCE_TO_EDGE"; vv.inputs["Scale"].default_value = 2.6
        nt.links.new(geom.outputs["Position"], vv.inputs["Vector"])
        vr = nt.nodes.new("ShaderNodeValToRGB")
        vr.color_ramp.elements[0].position = 0.015; vr.color_ramp.elements[0].color = (0.88, 0.88, 0.88, 1)
        vr.color_ramp.elements[1].position = 0.11; vr.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(vv.outputs["Distance"], vr.inputs["Fac"])
        col = mix_rgba(wr.outputs["Color"], dark, map_r(n_macro.outputs["Fac"], 0.25, 0.78, 0.22, 0.0))
        col = mix_rgba(col, wg, vr.outputs["Color"], mode="MIX")
    elif style == "obsidian_magma":
        ve = nt.nodes.new("ShaderNodeTexVoronoi"); ve.feature = "DISTANCE_TO_EDGE"; ve.inputs["Scale"].default_value = 2.9
        wmix = nt.nodes.new("ShaderNodeMix"); wmix.data_type = "VECTOR"; wmix.inputs[0].default_value = 0.18
        nt.links.new(geom.outputs["Position"], wmix.inputs[4]); nt.links.new(n_macro.outputs["Color"], wmix.inputs[5])
        nt.links.new(wmix.outputs[1], ve.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeValToRGB")
        mr.color_ramp.elements[0].position = 0.015; mr.color_ramp.elements[0].color = (1, 1, 1, 1)
        mr.color_ramp.elements[1].position = 0.088; mr.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(ve.outputs["Distance"], mr.inputs["Fac"])
        col = mix_rgba(col, hex_to_rgba(info["crack"] or "#ff7b18"), mr.outputs["Color"])
    elif style in ("feather", "fur"):
        mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (6.4, 1.8, 5.0)
        nt.links.new(geom.outputs["Position"], mp.inputs["Vector"])
        nf = nt.nodes.new("ShaderNodeTexNoise"); nf.inputs["Scale"].default_value = 3.2; nf.inputs["Detail"].default_value = 6.0
        nt.links.new(mp.outputs["Vector"], nf.inputs["Vector"])
        col = mix_rgba(dark, base, nf.outputs["Fac"])
        col = mix_rgba(col, edge, map_r(sep_nrm.outputs["Z"], 0.15, 0.90, 0.0, 0.44))
    elif style == "chitin":
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "Z"
        wv.inputs["Scale"].default_value = 3.8; wv.inputs["Distortion"].default_value = 1.4
        nt.links.new(geom.outputs["Position"], wv.inputs["Vector"])
        vc = nt.nodes.new("ShaderNodeTexVoronoi"); vc.feature = "DISTANCE_TO_EDGE"; vc.inputs["Scale"].default_value = 3.2
        nt.links.new(geom.outputs["Position"], vc.inputs["Vector"])
        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].position = 0.015; cr.color_ramp.elements[0].color = (0.72, 0.72, 0.72, 1)
        cr.color_ramp.elements[1].position = 0.11; cr.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(vc.outputs["Distance"], cr.inputs["Fac"])
        col = mix_rgba(dark, base, wv.outputs["Fac"])
        col = mix_rgba(col, dark, cr.outputs["Color"])
        col = mix_rgba(col, edge, map_r(sep_nrm.outputs["Z"], 0.28, 0.88, 0.0, 0.62))
    elif style == "cloth":
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value = 14.0; wv.inputs["Distortion"].default_value = 1.0
        nt.links.new(geom.outputs["Position"], wv.inputs["Vector"])
        col = mix_rgba(dark, base, map_r(wv.outputs["Fac"], 0.0, 1.0, 0.50, 0.96))
        col = mix_rgba(dark, col, map_r(sep_pos.outputs["Z"], z_min, z_max, 0.0, 1.0))
    elif style == "bronze":
        col = mix_rgba(col, hex_to_rgba("#1e5b5b"), map_r(n_macro.outputs["Fac"], 0.22, 0.56, 0.32, 0.0))
        col = mix_rgba(col, edge, map_r(sep_nrm.outputs["Z"], 0.24, 0.88, 0.0, 0.38))
    elif style == "moss":
        col = mix_rgba(dark, edge, map_r(sep_nrm.outputs["Z"], -0.1, 0.86, 0.0, 0.86))
    elif style == "bone":
        col = mix_rgba(dark, base, map_r(sep_pos.outputs["Z"], z_min, z_max, 0.0, 1.0))
        col = mix_rgba(col, edge, map_r(sep_nrm.outputs["Z"], 0.15, 0.85, 0.0, 0.44))
    elif style == "carved_bone":
        mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (4.8, 2.4, 5.6)
        nt.links.new(geom.outputs["Position"], mp.inputs["Vector"])
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "X"
        wv.inputs["Scale"].default_value = 2.8; wv.inputs["Distortion"].default_value = 4.2; wv.inputs["Detail"].default_value = 4.0
        nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
        nf = nt.nodes.new("ShaderNodeTexNoise"); nf.inputs["Scale"].default_value = 5.4; nf.inputs["Detail"].default_value = 5.0
        nt.links.new(mp.outputs["Vector"], nf.inputs["Vector"])
        grain = nt.nodes.new("ShaderNodeMath"); grain.operation = "MULTIPLY"
        nt.links.new(wv.outputs["Fac"], grain.inputs[0]); nt.links.new(nf.outputs["Fac"], grain.inputs[1])
        col = mix_rgba(dark, base, map_r(grain.outputs["Value"], 0.10, 0.56, 0.04, 0.98))
        col = mix_rgba(col, edge, map_r(sep_nrm.outputs["Z"], 0.18, 0.86, 0.0, 0.42))
        col = mix_rgba(col, hex_to_rgba("#38472e"), map_r(sep_nrm.outputs["Z"], 0.58, 0.94, 0.0, 0.30))
    elif style == "shroom_cap":
        mottle = nt.nodes.new("ShaderNodeTexNoise"); mottle.inputs["Scale"].default_value = 4.4; mottle.inputs["Detail"].default_value = 4.0
        nt.links.new(geom.outputs["Position"], mottle.inputs["Vector"])
        col = mix_rgba(dark, base, map_r(mottle.outputs["Fac"], 0.22, 0.78, 0.14, 0.96))
        col = mix_rgba(col, hex_to_rgba("#a83fd1"), map_r(sep_nrm.outputs["Z"], 0.22, 0.88, 0.0, 0.42))
        sp = nt.nodes.new("ShaderNodeTexVoronoi"); sp.feature = "F1"; sp.inputs["Scale"].default_value = 4.6
        nt.links.new(geom.outputs["Position"], sp.inputs["Vector"])
        sr = nt.nodes.new("ShaderNodeValToRGB")
        sr.color_ramp.elements[0].position = 0.08; sr.color_ramp.elements[0].color = (1, 1, 1, 1)
        sr.color_ramp.elements[1].position = 0.38; sr.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(sp.outputs["Distance"], sr.inputs["Fac"])
        sp_mask = nt.nodes.new("ShaderNodeMath"); sp_mask.operation = "MULTIPLY"
        nt.links.new(sr.outputs["Color"], sp_mask.inputs[0])
        nt.links.new(map_r(sep_nrm.outputs["Z"], 0.14, 0.68, 0.0, 0.96), sp_mask.inputs[1])
        col = mix_rgba(col, hex_to_rgba("#faeaff"), sp_mask.outputs["Value"])

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion"); ao.samples = 10; ao.inside = False; ao.inputs["Distance"].default_value = ao_dist
    aor = nt.nodes.new("ShaderNodeValToRGB")
    aor.color_ramp.elements[0].position = 0.12; aor.color_ramp.elements[0].color = (0.16, 0.22, 0.39, 1.0)
    aor.color_ramp.elements[1].position = 0.90; aor.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs["AO"], aor.inputs["Fac"])
    col = mix_rgba(col, aor.outputs["Color"], 0.94 if style != "wing_mem" else 0.45, mode="MULTIPLY")

    zr = nt.nodes.new("ShaderNodeValToRGB")
    zr.color_ramp.elements[0].position = 0.0; zr.color_ramp.elements[0].color = (0.52, 0.57, 0.74, 1.0)
    el = zr.color_ramp.elements.new(0.45); el.color = (0.98, 0.99, 1.0, 1.0)
    zr.color_ramp.elements[2].position = 1.0; zr.color_ramp.elements[2].color = (1.22, 1.16, 1.02, 1.0)
    nt.links.new(map_r(sep_pos.outputs["Z"], z_min, z_max, 0.0, 1.0), zr.inputs["Fac"])
    col = mix_rgba(col, zr.outputs["Color"], 0.86 if style != "wing_mem" else 0.55, mode="MULTIPLY")

    hr = nt.nodes.new("ShaderNodeValToRGB")
    hr.color_ramp.elements[0].position = 0.0; hr.color_ramp.elements[0].color = (0.68, 0.78, 0.94, 1.0)
    hr.color_ramp.elements[1].position = 1.0; hr.color_ramp.elements[1].color = (1.16, 1.11, 0.98, 1.0)
    nt.links.new(map_r(sep_nrm.outputs["Z"], -0.7, 0.85, 0.0, 1.0), hr.inputs["Fac"])
    col = mix_rgba(col, hr.outputs["Color"], 0.68, mode="MULTIPLY")

    ptr = nt.nodes.new("ShaderNodeValToRGB")
    ptr.color_ramp.elements[0].position = 0.505; ptr.color_ramp.elements[0].color = (0, 0, 0, 1)
    ptr.color_ramp.elements[1].position = 0.558; ptr.color_ramp.elements[1].color = (0.72, 0.72, 0.72, 1)
    nt.links.new(geom.outputs["Pointiness"], ptr.inputs["Fac"])
    col = mix_rgba(col, edge, ptr.outputs["Color"], mode="MIX")

    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 1.18
    hsv.inputs["Value"].default_value = 1.06
    nt.links.new(col, hsv.inputs["Color"])
    nt.links.new(hsv.outputs["Color"], emit.inputs["Color"]); emit.inputs["Strength"].default_value = 1.0
    return nt


def _build_creature_normal_mat(src_mat):
    info = MAT_DEFS[src_mat.name]; style = info["style"]
    nt = src_mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    bump = nt.nodes.new("ShaderNodeBump")
    if style in ("scale", "wing_mem", "void_scale"):
        vs = nt.nodes.new("ShaderNodeTexVoronoi"); vs.feature = "DISTANCE_TO_EDGE"
        vs.inputs["Scale"].default_value = 3.8 if style == "void_scale" else (4.6 if style == "scale" else 2.6)
        nt.links.new(geom.outputs["Position"], vs.inputs["Vector"])
        nt.links.new(vs.outputs["Distance"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.40 if style == "void_scale" else (0.36 if style == "scale" else 0.24)
        bump.inputs["Distance"].default_value = 0.028 if style == "void_scale" else 0.024
    elif style == "chitin":
        vc = nt.nodes.new("ShaderNodeTexVoronoi"); vc.feature = "DISTANCE_TO_EDGE"; vc.inputs["Scale"].default_value = 2.4
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "Z"
        wv.inputs["Scale"].default_value = 2.6; wv.inputs["Distortion"].default_value = 0.8
        nt.links.new(geom.outputs["Position"], vc.inputs["Vector"])
        nt.links.new(geom.outputs["Position"], wv.inputs["Vector"])
        mh = nt.nodes.new("ShaderNodeMath"); mh.operation = "ADD"
        nt.links.new(vc.outputs["Distance"], mh.inputs[0]); nt.links.new(wv.outputs["Fac"], mh.inputs[1])
        nt.links.new(mh.outputs["Value"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.34; bump.inputs["Distance"].default_value = 0.024
    elif style == "cloth":
        # Macro-readable woven linen bump (zero high-freq moiré, lean PNG entropy!)
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value = 10.5; wv.inputs["Distortion"].default_value = 0.3
        nt.links.new(geom.outputs["Position"], wv.inputs["Vector"])
        nt.links.new(wv.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.20; bump.inputs["Distance"].default_value = 0.012
    elif style == "moss":
        nf = nt.nodes.new("ShaderNodeTexNoise"); nf.inputs["Scale"].default_value = 16.0; nf.inputs["Detail"].default_value = 6.0
        nt.links.new(geom.outputs["Position"], nf.inputs["Vector"])
        nt.links.new(nf.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.40; bump.inputs["Distance"].default_value = 0.024
    elif style in ("stone", "granite", "slate", "obsidian_magma"):
        ve = nt.nodes.new("ShaderNodeTexVoronoi"); ve.feature = "DISTANCE_TO_EDGE"
        ve.inputs["Scale"].default_value = 2.6 if style != "slate" else 3.2
        nt.links.new(geom.outputs["Position"], ve.inputs["Vector"])
        nf = nt.nodes.new("ShaderNodeTexNoise"); nf.inputs["Scale"].default_value = 12.0; nf.inputs["Detail"].default_value = 5.0
        nt.links.new(geom.outputs["Position"], nf.inputs["Vector"])
        mh = nt.nodes.new("ShaderNodeMath"); mh.operation = "ADD"
        nt.links.new(ve.outputs["Distance"], mh.inputs[0]); nt.links.new(nf.outputs["Fac"], mh.inputs[1])
        nt.links.new(mh.outputs["Value"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.38; bump.inputs["Distance"].default_value = 0.03
    elif style in ("bark", "ember_bark", "wood"):
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.inputs["Scale"].default_value = 2.8; wv.inputs["Distortion"].default_value = 4.2
        nt.links.new(geom.outputs["Position"], wv.inputs["Vector"])
        nt.links.new(wv.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.26; bump.inputs["Distance"].default_value = 0.022
    elif style == "carved_bone":
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "X"
        wv.inputs["Scale"].default_value = 2.8; wv.inputs["Distortion"].default_value = 3.8
        nt.links.new(geom.outputs["Position"], wv.inputs["Vector"])
        nt.links.new(wv.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.34; bump.inputs["Distance"].default_value = 0.024
    elif style == "shroom_cap":
        sp = nt.nodes.new("ShaderNodeTexVoronoi"); sp.feature = "F1"; sp.inputs["Scale"].default_value = 4.6
        nf = nt.nodes.new("ShaderNodeTexNoise"); nf.inputs["Scale"].default_value = 7.0; nf.inputs["Detail"].default_value = 4.0
        nt.links.new(geom.outputs["Position"], sp.inputs["Vector"])
        nt.links.new(geom.outputs["Position"], nf.inputs["Vector"])
        mh = nt.nodes.new("ShaderNodeMath"); mh.operation = "ADD"
        nt.links.new(sp.outputs["Distance"], mh.inputs[0]); nt.links.new(nf.outputs["Fac"], mh.inputs[1])
        nt.links.new(mh.outputs["Value"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.26; bump.inputs["Distance"].default_value = 0.018
    elif style == "bronze":
        nf = nt.nodes.new("ShaderNodeTexNoise"); nf.inputs["Scale"].default_value = 18.0; nf.inputs["Detail"].default_value = 5.0
        nt.links.new(geom.outputs["Position"], nf.inputs["Vector"])
        nt.links.new(nf.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.16; bump.inputs["Distance"].default_value = 0.012
    else:
        nf = nt.nodes.new("ShaderNodeTexNoise"); nf.inputs["Scale"].default_value = 11.0; nf.inputs["Detail"].default_value = 5.0
        nt.links.new(geom.outputs["Position"], nf.inputs["Vector"])
        nt.links.new(nf.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.24; bump.inputs["Distance"].default_value = 0.018
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return nt


def bake_league_creature_tex(obj, size=512, ao_dist=0.55, norm_size=None):
    n_sz = norm_size or size
    scene = bpy.context.scene; _configure_cycles(scene, samples=8)
    me = obj.data
    while len(me.color_attributes) > 0: me.color_attributes.remove(me.color_attributes[0])
    bake_mats = [m for m in me.materials if m and not _is_emissive_mat(m)]
    if not bake_mats: return
    em_slots = {i for i, m in enumerate(me.materials) if _is_emissive_mat(m)}
    cos = [obj.matrix_world @ v.co for v in me.vertices]
    bmin = Vector((min(c.x for c in cos), min(c.y for c in cos), min(c.z for c in cos)))
    bmax = Vector((max(c.x for c in cos), max(c.y for c in cos), max(c.z for c in cos)))

    if "UVMap" not in me.uv_layers: me.uv_layers.new(name="UVMap")
    uv = me.uv_layers["UVMap"]; me.uv_layers.active = uv; uv.active_render = True
    bpy.ops.object.select_all(action="DESELECT"); obj.select_set(True); bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="DESELECT"); bpy.ops.object.mode_set(mode="OBJECT")
    for p in me.polygons: p.select = (p.material_index not in em_slots)
    bpy.ops.object.mode_set(mode="EDIT")
    # Wider angle limit + rotate=False keeps curved tube/coil UV islands continuous & tangent-aligned!
    bpy.ops.uv.smart_project(angle_limit=math.radians(82.0), island_margin=0.014, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
    bpy.ops.uv.pack_islands(margin=0.010, rotate=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    # 1. Albedo Emit Bake (full crisp resolution!)
    img_c = bpy.data.images.new(f"{obj.name}_v86C", width=size, height=size, alpha=False, float_buffer=False)
    img_c.colorspace_settings.name = "sRGB"
    for m in bake_mats:
        nt = _build_creature_emit_mat(m, bmin, bmax, ao_dist=ao_dist)
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img_c
        for n in nt.nodes: n.select = False
        tn.select = True; nt.nodes.active = tn
    scene.render.bake.margin = 8; scene.render.bake.margin_type = "EXTEND"; scene.render.bake.use_clear = True
    bpy.ops.object.bake(type="EMIT")
    tmp_c = os.path.join(SCRATCH_DIR, f"_tmp_v86c_{obj.name}.png")
    img_c.filepath_raw = tmp_c; img_c.file_format = "PNG"; img_c.save(); img_c.pack()
    if os.path.exists(tmp_c): os.remove(tmp_c)

    # 2. Tangent-Space Normal Relief Bake (leaner norm_size eliminates PNG bloat while preserving crisp relief!)
    img_n = bpy.data.images.new(f"{obj.name}_v86N", width=n_sz, height=n_sz, alpha=False, float_buffer=False)
    img_n.colorspace_settings.name = "Non-Color"
    for m in bake_mats:
        nt = _build_creature_normal_mat(m)
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img_n
        for n in nt.nodes: n.select = False
        tn.select = True; nt.nodes.active = tn
    scene.render.bake.normal_space = "TANGENT"; scene.cycles.samples = 4
    bpy.ops.object.bake(type="NORMAL")
    tmp_n = os.path.join(SCRATCH_DIR, f"_tmp_v86n_{obj.name}.png")
    img_n.filepath_raw = tmp_n; img_n.file_format = "PNG"; img_n.save(); img_n.pack()
    if os.path.exists(tmp_n): os.remove(tmp_n)

    for m in bake_mats:
        info = MAT_DEFS[m.name]
        nt = m.node_tree; nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial"); bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        uvn = nt.nodes.new("ShaderNodeUVMap"); uvn.uv_map = "UVMap"
        tc = nt.nodes.new("ShaderNodeTexImage"); tc.image = img_c
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img_n
        nmap = nt.nodes.new("ShaderNodeNormalMap"); nmap.inputs["Strength"].default_value = 0.95
        nt.links.new(uvn.outputs["UV"], tc.inputs["Vector"])
        nt.links.new(uvn.outputs["UV"], tn.inputs["Vector"])
        nt.links.new(tc.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(tn.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
        bsdf.inputs["Roughness"].default_value = info["rough"]
        bsdf.inputs["Metallic"].default_value = info["metal"]
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.50 if info["metal"] < 0.5 else 0.74
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


# ---------------------------------------------------------------------------
# RIGGING & EXPORT (+ dedicated BannerFlag waving bone for minion_medic!)
# ---------------------------------------------------------------------------
def _classify_monster_bone(obj_name, is_cannon=False, is_medic=False):
    nl = obj_name.lower()
    if is_cannon:
        if obj_name.startswith("W_") or obj_name.startswith("Hub_"):
            return "WheelF" if ("-0.60" in obj_name or "f_" in nl) else "WheelB"
        if any(k in nl for k in ("barrel", "muzzle", "core", "barrelband", "lens", "vent")):
            return "Barrel"
        if any(k in nl for k in ("lantern", "gem", "halo")):
            return "Halo"
        return "Body"
    if is_medic and "flagcloth" in nl:
        return "BannerFlag"
    if any(k in nl for k in ("backhalo", "haloarch", "haloseg", "halorune", "orbit", "shard_")):
        return "Halo"
    if any(k in nl for k in ("wing_-1", "wywing_-1", "hoodrib_-1", "hoodfin_-1", "hoodmem_-1")):
        return "WingL"
    if any(k in nl for k in ("wing_1", "wywing_1", "hoodrib_1", "hoodfin_1", "hoodmem_1")):
        return "WingR"
    if nl.startswith("tail"):
        return "Tail"
    if any(k in nl for k in (
        "head", "neck", "snout", "nose", "beak", "crest", "ear_", "eye_", "eyem", "eyeb", "brow",
        "antler", "antbranch", "antgem", "tine", "horn", "crownspike", "crownhorn", "hat", "helm",
        "visor", "faceshadow", "hood", "shroom", "jaw", "fang", "mand", "cheek", "maw",
        "throat", "plume", "skull", "mask", "collar"
    )) and "hoodrib" not in nl and "hoodfin" not in nl and "hoodmem" not in nl:
        return "Head"
    if any(k in nl for k in (
        "arm_-1", "armbracer_-1", "armbrace_-1", "armcuff_-1", "armrune_-1", "fist_-1", "knuckle_-1", "finger_-1", "fleg_-1", "fore_-1", "wyfore_-1", "fcuff_-1",
        "tendril_-1", "shield", "pauldron_-1", "paul_-1", "paultrim_-1", "paulband_-1", "paulcrest_-1", "paulspike_-1", "paulrune_-1", "prune_-1", "moss_-1",
        "leaf_-1", "briar_-1", "shld_-1", "gaunt_-1", "larm"
    )) or nl.startswith("claw_-1"):
        return "ArmL"
    if any(k in nl for k in (
        "arm_1", "armbracer_1", "armbrace_1", "armcuff_1", "armrune_1", "fist_1", "knuckle_1", "finger_1", "fleg_1", "fore_1", "wyfore_1", "fcuff_1",
        "tendril_1", "sword", "staff", "banner", "cross", "wreath", "halberd", "blade_",
        "pauldron_1", "paul_1", "paultrim_1", "paulband_1", "paulcrest_1", "paulspike_1", "paulrune_1", "prune_1", "moss_1", "leaf_1", "briar_1", "gaunt_1", "rarm"
    )) or nl.startswith("claw_1"):
        return "ArmR"
    if any(k in nl for k in ("leg_-1", "leggreave_-1", "legband_-1", "shinspur_-1", "hleg_-1", "hind_-1", "wyhind_-1", "hoof_-1", "paw_-1", "talon_-1", "boot_-1", "boottoe_-1", "toe_-1")):
        return "LegL"
    if any(k in nl for k in ("leg_1", "leggreave_1", "legband_1", "shinspur_1", "hleg_1", "hind_1", "wyhind_1", "hoof_1", "paw_1", "talon_1", "boot_1", "boottoe_1", "toe_1")):
        return "LegR"
    return "Body"


def _create_monster_action(arm_obj, action_name, fps, n_frames, key_fn):
    act = bpy.data.actions.new(name=action_name)
    if not arm_obj.animation_data: arm_obj.animation_data_create()
    arm_obj.animation_data.action = act
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"; pb.location = (0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)
    for f in range(1, n_frames + 1):
        t = (f - 1) / max(1, (n_frames - 1))
        for pb in arm_obj.pose.bones: pb.location = (0, 0, 0); pb.rotation_euler = (0, 0, 0)
        key_fn(arm_obj.pose.bones, t)
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="location", frame=f)
            pb.keyframe_insert(data_path="rotation_euler", frame=f)
    track = arm_obj.animation_data.nla_tracks.new(); track.name = action_name
    strip = track.strips.new(action_name, 1, act); strip.name = action_name
    arm_obj.animation_data.action = None
    return act


def export_monster(filename, tex_size=512, ao_dist=0.52, norm_size=None):
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    is_cannon = "minion_cannon" in filename
    is_medic = "minion_medic" in filename
    is_dragon = any(k in filename for k in ("wyrm", "guardian_dragon", "leviathan"))
    is_flying = any(k in filename for k in ("wyrm", "guardian_dragon"))
    is_quad = any(k in filename for k in ("wolf", "stag", "toad", "beetle"))
    bone_tags = {m.name: _classify_monster_bone(m.name, is_cannon=is_cannon, is_medic=is_medic) for m in meshes}

    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes: m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    all_zs = [v.co.z for m in meshes for v in m.data.vertices]
    all_xs = [v.co.x for m in meshes for v in m.data.vertices]
    all_ys = [v.co.y for m in meshes for v in m.data.vertices]
    min_z, cx, cy = min(all_zs), (min(all_xs) + max(all_xs)) * 0.5, (min(all_ys) + max(all_ys)) * 0.5
    for m in meshes:
        for v in m.data.vertices: v.co.x -= cx; v.co.y -= cy; v.co.z -= min_z
        m.data.update()
        vg = m.vertex_groups.get(bone_tags[m.name]) or m.vertex_groups.new(name=bone_tags[m.name])
        vg.add(list(range(len(m.data.vertices))), 1.0, "REPLACE")

    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes: m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1: bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active; obj.name = os.path.splitext(filename)[0]
    for p in obj.data.polygons: p.use_smooth = True
    tris = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)

    bake_league_creature_tex(obj, size=tex_size, ao_dist=ao_dist, norm_size=norm_size)

    vg_pts = {}
    for v in obj.data.vertices:
        for g in v.groups:
            if g.weight > 0.5: vg_pts.setdefault(obj.vertex_groups[g.group].name, []).append(v.co.copy())

    def _pivot(gn):
        pts = vg_pts.get(gn)
        if not pts: return None
        xs, ys, zs = [p.x for p in pts], [p.y for p in pts], [p.z for p in pts]
        mx, my, mz = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, (min(zs) + max(zs)) * 0.5
        if gn == "WingL": return Vector((max(xs), my, mz))
        if gn == "WingR": return Vector((min(xs), my, mz))
        if gn == "Head": return Vector((mx, max(ys) * 0.35 + my * 0.65, min(zs) + 0.12))
        if gn == "Tail": return Vector((mx, min(ys), mz))
        if gn == "BannerFlag": return Vector((mx, my, max(zs) - 0.02))
        if gn in ("ArmL", "ArmR", "LegL", "LegR") and not is_cannon:
            return Vector((mx, my, max(zs) - 0.10))
        return Vector((mx, my, mz))

    arm_data = bpy.data.armatures.new(obj.name + "_ArmData")
    arm_obj = bpy.data.objects.new(obj.name + "_Rig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.ops.object.select_all(action="DESELECT"); arm_obj.select_set(True); bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb_root = arm_data.edit_bones.new("Root"); eb_root.head = (0, 0, 0); eb_root.tail = (0, 0, 0.35)
    body_p = _pivot("Body") or Vector((0, 0, 1.0))
    eb_body = arm_data.edit_bones.new("Body")
    eb_body.head = (0, 0, max(0.25, body_p.z * 0.72)); eb_body.tail = (0, 0, max(0.25, body_p.z * 0.72) + 0.55)
    eb_body.parent = eb_root
    created = {"Body": eb_body}
    for gn in sorted(vg_pts.keys()):
        if gn in ("Body", "BannerFlag"): continue
        pv = _pivot(gn)
        if pv is None: continue
        eb = arm_data.edit_bones.new(gn); eb.head = pv; eb.tail = pv + Vector((0, 0, 0.42))
        eb.parent = eb_root if gn in ("WheelF", "WheelB") else eb_body
        created[gn] = eb
    if "BannerFlag" in vg_pts:
        pv = _pivot("BannerFlag")
        eb = arm_data.edit_bones.new("BannerFlag"); eb.head = pv; eb.tail = pv + Vector((0, 0, -0.45))
        eb.parent = created.get("ArmR", eb_body)
    bpy.ops.object.mode_set(mode="OBJECT")

    obj.parent = arm_obj; mod = obj.modifiers.new("Armature", "ARMATURE"); mod.object = arm_obj

    def _ease_io(u): u = max(0.0, min(1.0, u)); return u * u * (3.0 - 2.0 * u)
    def _asym_wing_flap(t):
        if t < 0.38: u = _ease_io(t / 0.38); return 0.68 - u * 1.18, -0.16 + u * 0.38, -0.20 + u * 0.44
        u = _ease_io((t - 0.38) / 0.62); return -0.50 + u * 1.18, 0.22 - u * 0.38, 0.24 - u * 0.44

    def idle_keys(pb, t):
        s, c, s2 = math.sin(t * math.tau), math.cos(t * math.tau), math.sin(t * math.tau * 2.0)
        b = pb.get("Body")
        if is_flying:
            flap, pitch, lift = _asym_wing_flap(t)
            if b: b.location = (0, lift * 0.50, 0); b.rotation_euler = (0.30 + pitch * 0.14, 0, 0.04 * c)
            if "Head" in pb: pb["Head"].rotation_euler = (-0.26 - pitch * 0.10 + 0.06 * s, 0.09 * s, 0.03 * c)
            if "WingL" in pb: pb["WingL"].rotation_euler = (pitch * 0.42, -0.12 * s, flap)
            if "WingR" in pb: pb["WingR"].rotation_euler = (pitch * 0.42, 0.12 * s, -flap)
            if "ArmL" in pb: pb["ArmL"].rotation_euler = (-0.48 + 0.05 * s, 0, 0.16)
            if "ArmR" in pb: pb["ArmR"].rotation_euler = (-0.48 + 0.05 * s, 0, -0.16)
            if "LegL" in pb: pb["LegL"].rotation_euler = (-0.78 + 0.05 * c, 0, 0.08)
            if "LegR" in pb: pb["LegR"].rotation_euler = (-0.78 - 0.05 * c, 0, -0.08)
            if "Tail" in pb: pb["Tail"].rotation_euler = (-0.16 + 0.10 * s, 0.30 * s, 0.08 * c)
            return
        if b: b.location = (0, 0.055 * s, 0); b.rotation_euler = (0.05 * s, 0, 0.02 * c if not is_cannon else 0)
        if "Head" in pb: pb["Head"].rotation_euler = (0.08 * c, 0.14 * s if not is_dragon else 0.10 * s, 0.04 * s2)
        if "WingL" in pb: pb["WingL"].rotation_euler = (0.07 * c, 0, 0.20 * s)
        if "WingR" in pb: pb["WingR"].rotation_euler = (0.07 * c, 0, -0.20 * s)
        if "Tail" in pb: pb["Tail"].rotation_euler = (0.07 * c, 0.28 * s, 0)
        if "Halo" in pb: pb["Halo"].rotation_euler = (0.12 * s, t * math.tau, 0.08 * c)
        if "ArmL" in pb: pb["ArmL"].rotation_euler = (0.10 * s, 0, -0.06 * c)
        if "ArmR" in pb: pb["ArmR"].rotation_euler = (-0.08 * s if is_medic else -0.10 * s, 0, 0.06 * c)
        if "BannerFlag" in pb: pb["BannerFlag"].rotation_euler = (0.18 * s, 0.14 * c, 0.08 * s2)
        if "Barrel" in pb: pb["Barrel"].rotation_euler = (0.04 * s, 0, 0)

    def walk_keys(pb, t):
        s, c, s2 = math.sin(t * math.tau), math.cos(t * math.tau), math.sin(t * math.tau * 2.0)
        b = pb.get("Body")
        if is_flying:
            flap, pitch, lift = _asym_wing_flap(t)
            if b: b.location = (0, lift * 0.65, 0); b.rotation_euler = (0.38 + pitch * 0.16, 0, 0.05 * s)
            if "Head" in pb: pb["Head"].rotation_euler = (-0.30 + 0.06 * s2, 0.08 * s, 0)
            if "WingL" in pb: pb["WingL"].rotation_euler = (pitch * 0.54, -0.16 * s, flap * 1.08)
            if "WingR" in pb: pb["WingR"].rotation_euler = (pitch * 0.54, 0.16 * s, -flap * 1.08)
            if "ArmL" in pb: pb["ArmL"].rotation_euler = (-0.58 + 0.05 * c, 0, 0.20)
            if "ArmR" in pb: pb["ArmR"].rotation_euler = (-0.58 + 0.05 * c, 0, -0.20)
            if "LegL" in pb: pb["LegL"].rotation_euler = (-0.90 + 0.04 * s, 0, 0.08)
            if "LegR" in pb: pb["LegR"].rotation_euler = (-0.90 - 0.04 * s, 0, -0.08)
            if "Tail" in pb: pb["Tail"].rotation_euler = (-0.20 + 0.09 * s2, 0.38 * s, 0.08 * c)
            return
        if b: b.location = (0, 0.11 * abs(s), 0); b.rotation_euler = (0.09 + 0.06 * s2, 0, 0.07 * s if not is_cannon else 0)
        if "Head" in pb: pb["Head"].rotation_euler = (-0.07 + 0.10 * s2, 0.09 * s, 0)
        if "WingL" in pb: pb["WingL"].rotation_euler = (0.10 * c, 0, 0.34 * s)
        if "WingR" in pb: pb["WingR"].rotation_euler = (0.10 * c, 0, -0.34 * s)
        if "ArmL" in pb: pb["ArmL"].rotation_euler = ((0.58 if not is_dragon else 0.26) * s, 0, -0.05)
        if "ArmR" in pb: pb["ArmR"].rotation_euler = (-(0.24 if is_medic else (0.58 if not is_dragon else 0.26)) * s, 0, 0.05)
        if "BannerFlag" in pb: pb["BannerFlag"].rotation_euler = (0.28 + 0.16 * s, 0.22 * c, 0.10 * s2)
        if "LegL" in pb: pb["LegL"].rotation_euler = (-0.56 * s if is_quad else 0.56 * s, 0, 0)
        if "LegR" in pb: pb["LegR"].rotation_euler = (0.56 * s if is_quad else -0.56 * s, 0, 0)
        if "Tail" in pb: pb["Tail"].rotation_euler = (0.07 * s2, 0.42 * s, 0)
        if "Halo" in pb: pb["Halo"].rotation_euler = (0, t * math.tau, 0)
        if "WheelF" in pb: pb["WheelF"].rotation_euler = (-t * math.tau, 0, 0)
        if "WheelB" in pb: pb["WheelB"].rotation_euler = (-t * math.tau, 0, 0)

    def atk_keys(pb, t):
        if t < 0.38: ant, hit = math.sin((t / 0.38) * math.pi * 0.5), 0.0
        elif t < 0.60: u = (t - 0.38) / 0.22; ant, hit = 1.0 - u, math.sin(u * math.pi)
        else: u = 1.0 - (t - 0.60) / 0.40; ant, hit = 0.0, 0.26 * u * u
        b = pb.get("Body")
        if b: b.location = (0, 0.18 * ant - 0.10 * hit, -0.24 * hit); b.rotation_euler = ((0.16 if is_flying else 0.0) - 0.30 * ant + 0.44 * hit, 0, 0)
        if "Head" in pb: pb["Head"].rotation_euler = (-0.38 * ant + 0.48 * hit, 0, 0)
        if "WingL" in pb: pb["WingL"].rotation_euler = (0.18 * ant - 0.22 * hit, 0, 0.78 * ant - 0.62 * hit)
        if "WingR" in pb: pb["WingR"].rotation_euler = (0.18 * ant - 0.22 * hit, 0, -0.78 * ant + 0.62 * hit)
        if "ArmL" in pb: pb["ArmL"].rotation_euler = (-0.96 * ant + 1.18 * hit, 0, 0.20 * ant)
        if "ArmR" in pb: pb["ArmR"].rotation_euler = (-1.12 * ant + 1.32 * hit, 0, -0.20 * ant)
        if "BannerFlag" in pb: pb["BannerFlag"].rotation_euler = (-0.28 * ant + 0.42 * hit, 0.20 * math.sin(t * math.tau), 0)
        if "Tail" in pb: pb["Tail"].rotation_euler = (0.20 * ant - 0.16 * hit, 0.46 * math.sin(t * math.tau), 0)
        if "Halo" in pb: pb["Halo"].rotation_euler = (0, t * math.tau * 2.0, 0.16 * hit)
        if "Barrel" in pb: pb["Barrel"].location = (0, -0.22 * hit, 0); pb["Barrel"].rotation_euler = (-0.26 * hit, 0, 0)

    _create_monster_action(arm_obj, "Idle", 24, 32, idle_keys)
    _create_monster_action(arm_obj, "Walk", 24, 24, walk_keys)
    _create_monster_action(arm_obj, "Attack", 24, 22, atk_keys)

    bpy.ops.object.select_all(action="DESELECT"); arm_obj.select_set(True); obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    out = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format="GLB", use_selection=True,
        export_apply=False, export_yup=True, export_normals=True,
        export_materials="EXPORT", export_image_format="AUTO",
        export_animations=True, export_nla_strips=True,
        export_animation_mode="NLA_TRACKS", export_force_sampling=True,
    )
    shutil.copy2(out, os.path.join(UE5_MON_DIR, filename))
    print(f"[MONSTER v94] {filename:<24} {os.path.getsize(out)//1024:>4} KB  tris={tris:>6}  bones={len(arm_data.bones)}")


# ---------------------------------------------------------------------------
# 1–9. JUNGLE MONSTERS & BOSSES (v=83 AAA Relief, Inlays & Crisp Silhouettes!)
# ---------------------------------------------------------------------------
def build_blue_buff():
    clear_scene()
    stone = make_mat("BB_Stone", "#4d789e", "#20364d", "#96c7ed", style="stone", rough=0.72, metal=0.14, crack_hx="#142638")
    dark = make_mat("BB_Dark", "#283e57", "#111d2c", "#5d82ab", style="slate", rough=0.64, metal=0.32)
    moss = make_mat("BB_Moss", "#26471b", "#0d1d09", "#588a32", style="moss", rough=0.90, metal=0.01)
    gold = make_mat("BB_Gold", "#e5b444", "#633f0d", "#fff2ae", style="bronze", rough=0.20, metal=0.92)
    rune = make_mat("BB_Rune", "#8cfaff", emit="#18e2ff", emit_s=5.2, rough=0.08)

    add_organic_blob("CoreBody", (0, 0.0, 2.12), (1.14, 0.86, 0.96), stone, seed=1, subdiv=2, lump=0.10)
    add_organic_blob("ChestArmor", (0, -0.34, 2.54), (1.00, 0.62, 0.42), dark, (16, 0, 0), seed=2, subdiv=2, lump=0.08)
    add_torus("CoreTrimOut", (0, -0.70, 2.08), 0.64, 0.055, rune, (90, 0, 0), maj_seg=28)
    add_torus("CoreTrim", (0, -0.76, 2.08), 0.50, 0.105, gold, (90, 0, 0), maj_seg=28)
    add_sphere("CoreGem", (0, -0.78, 2.08), (0.42, 0.24, 0.42), rune)
    add_organic_blob("Pelvis", (0, 0.08, 1.12), (0.78, 0.62, 0.46), dark, seed=3, subdiv=2, lump=0.08)
    add_torus("BeltTrim", (0, 0.04, 1.40), 0.82, 0.075, gold, maj_seg=28, scale=(1.0, 0.78, 1.0))
    add_sphere("Head", (0, -0.56, 2.98), (0.56, 0.52, 0.50), stone, seg=20, ring=14)
    add_sphere("HeadJaw", (0, -0.78, 2.72), (0.38, 0.28, 0.18), dark)
    add_tube("HeadVisor", [(-0.28, -0.96, 3.04), (0, -1.07, 2.98), (0.28, -0.96, 3.04)], [0.055, 0.075, 0.055], rune, sides=8)
    add_blade("HeadCrest", (0, -0.34, 3.38), 0.30, 0.18, 0.78, gold, rot=(-22, 0, 0), sweep_y=0.18)
    for sd in (-1, 1):
        add_blade(f"HeadHorn_{sd}", (sd * 0.42, -0.44, 3.24), 0.20, 0.16, 0.84, gold, rot=(-24, sd * 34, 0), sweep_y=0.18)
        add_organic_blob(f"Pauldron_{sd}", (sd * 1.56, -0.02, 2.70), (0.76, 0.68, 0.58), stone, (0, sd * -18, 0), seed=10 + sd, subdiv=2, lump=0.10)
        add_torus(f"PaulTrim_{sd}", (sd * 1.58, -0.04, 2.38), 0.68, 0.09, gold, (0, sd * -18, 0), maj_seg=24)
        add_tube(f"PaulCrest_{sd}", [(sd * 1.24, -0.58, 2.98), (sd * 1.60, -0.04, 3.30), (sd * 1.68, 0.56, 2.96)], [0.10, 0.14, 0.08], gold, sides=8)
        add_organic_blob(f"Moss_{sd}", (sd * 1.48, 0.14, 3.16), (0.48, 0.36, 0.14), moss, seed=20 + sd, subdiv=2, lump=0.18)
        add_sphere(f"PRune_{sd}", (sd * 2.06, -0.30, 2.72), (0.14, 0.12, 0.28), rune)
        add_tube(f"Arm_{sd}", [(sd * 1.48, -0.06, 2.28), (sd * 1.84, -0.30, 1.48), (sd * 1.72, -0.54, 0.68)], [0.38, 0.34, 0.48], dark, sides=14)
        add_torus(f"ArmBracer_{sd}", (sd * 1.76, -0.44, 1.06), 0.44, 0.075, gold, (22, 0, 0), maj_seg=22)
        add_tube(f"ArmRune_{sd}", [(sd * 1.98, -0.34, 1.66), (sd * 2.06, -0.48, 1.18), (sd * 1.98, -0.60, 0.78)], [0.04, 0.05, 0.04], rune, sides=6)
        add_organic_blob(f"Fist_{sd}", (sd * 1.72, -0.60, 0.52), (0.52, 0.50, 0.42), stone, seed=30 + sd, subdiv=2, lump=0.10)
        add_tube(f"Knuckle_{sd}", [(sd * 1.44, -0.96, 0.56), (sd * 1.72, -1.06, 0.52), (sd * 1.98, -0.94, 0.56)], [0.065, 0.08, 0.065], rune, sides=8)
        add_tube(f"Leg_{sd}", [(sd * 0.58, 0.08, 1.06), (sd * 0.70, 0.10, 0.50), (sd * 0.74, -0.06, 0.12)], [0.40, 0.35, 0.44], dark, sides=14)
        add_torus(f"LegGreave_{sd}", (sd * 0.72, 0.02, 0.44), 0.38, 0.065, gold, maj_seg=20)
    add_torus("BackHalo", (0, 0.78, 2.74), 1.48, 0.095, rune, (78, 0, 0), maj_seg=36)
    add_rounded_arc("HaloArch", (0, 0.80, 2.74), 1.64, 0.115, -18, 198, gold, segs=24)
    for i, ang in enumerate((25, 90, 155)):
        a = math.radians(ang)
        add_crystal(f"Shard_{i}", (math.cos(a) * 1.92, 0.84, 2.74 + math.sin(a) * 1.92), 0.16, 0.50, rune, rot=(0, -ang + 90, 0))
    export_monster("blue_buff.glb", tex_size=1024, ao_dist=0.65, norm_size=640)


def build_red_buff():
    clear_scene()
    bark = make_mat("RB_Bark", "#4a2417", "#190a06", "#8c4e32", style="ember_bark", rough=0.78, metal=0.08, crack_hx="#d95916")
    bark_d = make_mat("RB_Dark", "#331a12", "#140906", "#663628", style="bark", rough=0.84, metal=0.10)
    copper = make_mat("RB_Copper", "#d17e2c", "#4e2207", "#f5cc7d", style="bronze", rough=0.22, metal=0.90)
    leaf = make_mat("RB_Leaf", "#cc3412", "#611005", "#f5b836", style="feather", rough=0.64, metal=0.04)
    ember = make_mat("RB_Ember", "#ffc040", emit="#ff5200", emit_s=5.4, rough=0.08)

    add_organic_blob("FurnaceBack", (0, 0.22, 2.16), (1.06, 0.74, 0.98), bark_d, seed=71, subdiv=2, lump=0.14)
    add_sphere("EmberCore", (0, -0.44, 2.12), (0.60, 0.36, 0.66), ember, seg=18, ring=12)
    add_torus("FurnaceRing", (0, -0.66, 2.12), 0.52, 0.085, copper, (90, 0, 0), maj_seg=26)
    for sd in (-1, 1):
        for ri, rz in enumerate((1.62, 2.14, 2.66)):
            add_tube(f"Rib_{sd}_{ri}", [(sd * 0.78, 0.24, rz), (sd * 1.08, -0.26, rz - 0.04), (sd * 0.38, -0.80, rz + 0.08)], [0.22, 0.18, 0.09], copper if ri == 1 else bark, sides=10, ring_bulge=0.08)
    add_organic_blob("Pelvis", (0, 0.10, 1.12), (0.82, 0.64, 0.46), bark_d, seed=72, subdiv=2, lump=0.10)
    add_organic_blob("Head", (0, -0.56, 3.04), (0.54, 0.50, 0.48), bark, seed=74, subdiv=2, lump=0.12)
    add_sphere("HeadJaw", (0, -0.76, 2.74), (0.38, 0.30, 0.18), bark_d)
    add_tube("HeadEyeL", [(-0.34, -0.96, 3.12), (-0.12, -1.04, 3.04)], [0.048, 0.058], ember, sides=6)
    add_tube("HeadEyeR", [(0.34, -0.96, 3.12), (0.12, -1.04, 3.04)], [0.048, 0.058], ember, sides=6)
    add_blade("HeadCrown", (0, -0.36, 3.36), 0.24, 0.14, 0.72, copper, rot=(-22, 0, 0), sweep_y=0.16)
    for sd in (-1, 1):
        add_tube(f"Antler_{sd}", [(sd * 0.30, -0.44, 3.34), (sd * 0.86, -0.20, 3.98), (sd * 1.38, 0.18, 4.68)], [0.16, 0.10, 0.03], copper, sides=10)
        add_blade(f"TineA_{sd}", (sd * 0.78, -0.26, 3.86), 0.16, 0.12, 0.78, bark_d, rot=(-28, sd * 24, 0), sweep_y=0.14)
        add_blade(f"TineB_{sd}", (sd * 1.08, 0.02, 4.20), 0.16, 0.10, 0.72, ember, rot=(14, sd * 18, 0), sweep_y=0.12)
        add_organic_blob(f"Pauldron_{sd}", (sd * 1.54, -0.02, 2.74), (0.82, 0.74, 0.62), bark_d, (0, sd * -16, 0), seed=20 + sd, subdiv=2, lump=0.14)
        add_torus(f"PaulBand_{sd}", (sd * 1.56, -0.04, 2.44), 0.70, 0.08, copper, (0, sd * -16, 0), maj_seg=22)
        add_tube(f"PaulRune_{sd}", [(sd * 1.98, -0.44, 2.74), (sd * 2.18, 0.0, 2.82), (sd * 1.98, 0.44, 2.74)], [0.045, 0.055, 0.045], ember, sides=8)
        for li, (ox, oy, oz, rx, ry, ln, ml) in enumerate([
            (-0.28, -0.22, 0.48, -24, 22, 0.98, leaf), (0.04, -0.08, 0.56, -12, -4, 1.18, ember),
            (0.32, 0.0, 0.48, -16, -32, 0.94, leaf), (0.0, 0.24, 0.48, 30, 8, 0.98, copper),
            (-0.18, 0.18, 0.50, 22, 24, 0.88, ember),
        ]):
            add_blade(f"Leaf_{sd}_{li}", (sd * (1.50 + ox), oy, 2.76 + oz), 0.42, 0.15, ln, ml, rot=(rx, sd * ry, 0), sweep_y=0.20)
        add_tube(f"Arm_{sd}", [(sd * 1.46, -0.06, 2.34), (sd * 1.92, -0.34, 1.54), (sd * 1.72, -0.62, 0.72)], [0.40, 0.34, 0.48], bark, sides=12, ring_bulge=0.09)
        add_torus(f"ArmBrace_{sd}", (sd * 1.78, -0.48, 1.10), 0.44, 0.07, copper, (20, 0, 0), maj_seg=20)
        add_organic_blob(f"Fist_{sd}", (sd * 1.72, -0.68, 0.56), (0.54, 0.48, 0.42), bark_d, seed=30 + sd, subdiv=2, lump=0.12)
        for fi, fx in enumerate((-0.26, 0.0, 0.26)):
            add_blade(f"Claw_{sd}_{fi}", (sd * 1.72 + fx, -0.94, 0.44), 0.16, 0.12, 0.58, copper if fi == 1 else ember, rot=(118, 0, fx * -28), sweep_y=0.12)
        add_tube(f"Leg_{sd}", [(sd * 0.58, 0.10, 1.04), (sd * 0.78, 0.12, 0.50), (sd * 0.84, -0.08, 0.12)], [0.40, 0.35, 0.46], bark_d, sides=12)
        add_torus(f"LegBand_{sd}", (sd * 0.80, 0.04, 0.42), 0.38, 0.065, copper, maj_seg=20)
    add_torus("BackHalo", (0, 0.78, 2.74), 1.48, 0.095, ember, (78, 0, 0), maj_seg=36)
    add_rounded_arc("HaloArch", (0, 0.80, 2.74), 1.62, 0.105, -18, 198, copper, segs=24)
    export_monster("red_buff.glb", tex_size=1024, ao_dist=0.65, norm_size=576)


def build_wolf():
    clear_scene()
    obs = make_mat("GF_Obs", "#211f30", "#0a0814", "#8c82bd", style="obsidian_magma", rough=0.34, metal=0.62, crack_hx="#ff9d2e")
    armor = make_mat("GF_Armor", "#38324d", "#151122", "#b8a8e6", style="chitin", rough=0.26, metal=0.78)
    gold = make_mat("GF_Gold", "#ebb440", "#613f0b", "#fff3a8", style="bronze", rough=0.20, metal=0.92)
    mane = make_mat("GF_Mane", "#1b1726", "#09070f", "#6e5896", style="fur", rough=0.74, metal=0.12)
    horn = make_mat("GF_Horn", "#efe0c2", "#5e4b34", "#fffaf0", style="bone", rough=0.28, metal=0.22)
    ember = make_mat("GF_Ember", "#ffc947", emit="#ff6a00", emit_s=5.8, rough=0.06)

    add_tube("Body", [(0, 1.24, 1.24), (0, 0.56, 1.22), (0, -0.22, 1.46), (0, -0.88, 1.72), (0, -1.30, 1.98)], [0.34, 0.34, 0.54, 0.72, 0.44], obs, sides=14, sx=0.94, sy=1.12)
    for ci, (cy, cz, sx, sy, sz) in enumerate([(-0.84, 1.96, 0.76, 0.62, 0.46), (-0.20, 1.78, 0.58, 0.52, 0.36), (0.44, 1.54, 0.46, 0.46, 0.28)]):
        add_organic_blob(f"Plate_{ci}", (0, cy, cz), (sx, sy, sz), armor, (18, 0, 0), seed=5 + ci, subdiv=2, lump=0.08)
        add_torus(f"PlateTrim_{ci}", (0, cy, cz - 0.12), sx * 0.88, 0.045, gold, (18, 0, 0), maj_seg=22, scale=(1.0, sy / sx, 1.0))
        add_blade(f"Crest_{ci}", (0, cy + 0.08, cz + sz * 0.68), 0.22, 0.14, 0.84 - ci * 0.14, ember if ci == 0 else obs, rot=(-44, 0, 0), sweep_y=0.18)
    for sd in (-1, 1):
        for mi, (oy, oz, ry, ln) in enumerate([(-0.62, 1.90, 38, 0.90), (-0.34, 1.78, 52, 0.78)]):
            add_blade(f"Mane_{sd}_{mi}", (sd * 0.48, oy, oz), 0.26, 0.12, ln, mane, rot=(-54, sd * ry, 0), sweep_y=0.22)
    add_organic_blob("Head", (0, -1.52, 2.08), (0.44, 0.52, 0.38), obs, (10, 0, 0), seed=12, subdiv=2, lump=0.10)
    add_tube("Snout", [(0, -1.72, 2.04), (0, -2.28, 1.92)], [0.26, 0.13], armor, sides=12)
    add_tube("Jaw", [(0, -1.68, 1.82), (0, -2.18, 1.66)], [0.18, 0.09], obs, sides=10)
    add_sphere("MawGlow", (0, -1.96, 1.84), (0.14, 0.24, 0.08), ember)
    for sd in (-1, 1):
        add_tube(f"Brow_{sd}", [(sd * 0.16, -1.86, 2.26), (sd * 0.36, -1.64, 2.34), (sd * 0.46, -1.38, 2.30)], [0.09, 0.085, 0.05], gold, sides=10)
        add_sphere(f"Eye_{sd}", (sd * 0.28, -1.88, 2.14), (0.09, 0.075, 0.065), ember)
        add_tube(f"Horn_{sd}", [(sd * 0.28, -1.38, 2.24), (sd * 0.62, -1.16, 2.68), (sd * 0.84, -0.74, 3.08), (sd * 0.70, -0.26, 3.30)], [0.14, 0.10, 0.058, 0.018], horn, sides=10, ring_bulge=0.08)
        add_crystal(f"HornTip_{sd}", (sd * 0.70, -0.26, 3.30), 0.055, 0.22, ember, rot=(-62, sd * -18, 0))
        add_blade(f"FangU_{sd}", (sd * 0.10, -2.12, 1.88), 0.055, 0.045, 0.22, horn, rot=(174, 0, 0))
        add_blade(f"FangL_{sd}", (sd * 0.08, -2.04, 1.72), 0.045, 0.04, 0.16, horn, rot=(8, 0, 0))
        add_tube(f"FLeg_{sd}", [(sd * 0.40, -0.78, 1.48), (sd * 0.46, -0.68, 0.74), (sd * 0.48, -0.96, 0.16)], [0.26, 0.15, 0.16], obs, sides=12)
        add_torus(f"FCuff_{sd}", (sd * 0.46, -0.84, 0.44), 0.17, 0.04, gold, (20, 0, 0), maj_seg=16)
        add_organic_blob(f"Paw_{sd}F", (sd * 0.48, -1.08, 0.12), (0.20, 0.26, 0.12), armor, seed=14 + sd, subdiv=1, lump=0.08)
        add_tube(f"HLeg_{sd}", [(sd * 0.36, 0.96, 1.24), (sd * 0.44, 1.34, 0.68), (sd * 0.38, 1.00, 0.16)], [0.30, 0.16, 0.16], obs, sides=12)
        add_organic_blob(f"Paw_{sd}H", (sd * 0.38, 0.90, 0.12), (0.20, 0.26, 0.12), armor, seed=16 + sd, subdiv=1, lump=0.08)
    add_tube("Tail", [(0, 1.22, 1.30), (0, 1.94, 1.48), (0, 2.54, 2.02), (0, 2.38, 2.48)], [0.20, 0.14, 0.09, 0.05], obs, sides=10, ring_bulge=0.06)
    add_blade("TailBlade", (0, 2.38, 2.48), 0.30, 0.12, 0.72, ember, rot=(58, 0, 0), sweep_y=-0.16)
    export_monster("wolf.glb", tex_size=512, ao_dist=0.45, norm_size=320)


def build_raptor():
    clear_scene()
    obs = make_mat("SW_Obs", "#22131d", "#0c050a", "#b3596e", style="scale", rough=0.34, metal=0.58)
    ember_p = make_mat("SW_EmberP", "#d63622", "#520d08", "#ffba3d", style="feather", rough=0.50, metal=0.18)
    gold = make_mat("SW_Gold", "#f0b33c", "#663d0a", "#fff5a8", style="bronze", rough=0.20, metal=0.92)
    glow = make_mat("SW_Glow", "#ffd04d", emit="#ff6e00", emit_s=5.6, rough=0.06)

    add_tube("Spine", [(0, 1.30, 1.08), (0, 0.42, 1.28), (0, -0.34, 1.56), (0, -0.82, 2.16), (0, -1.16, 2.62)], [0.26, 0.46, 0.50, 0.30, 0.28], obs, sides=14)
    add_organic_blob("ChestArmor", (0, -0.44, 1.38), (0.46, 0.50, 0.38), gold, (26, 0, 0), seed=3, subdiv=2, lump=0.06)
    add_sphere("ChestGem", (0, -0.82, 1.48), (0.14, 0.10, 0.18), glow)
    add_organic_blob("Head", (0, -1.24, 2.64), (0.30, 0.42, 0.26), obs, (8, 0, 0), seed=4, subdiv=2, lump=0.08)
    add_blade("Beak", (0, -1.38, 2.64), 0.26, 0.22, 0.90, gold, rot=(106, 0, 0), sweep_y=0.16)
    add_blade("Jaw", (0, -1.30, 2.48), 0.18, 0.12, 0.58, obs, rot=(126, 0, 0))
    for ci, (cy, cz, rx, ln, mc) in enumerate([(-1.18, 2.82, -32, 0.98, gold), (-1.00, 2.78, -50, 0.92, ember_p), (-0.82, 2.64, -68, 0.82, glow)]):
        add_blade(f"Crest_{ci}", (0, cy, cz), 0.22, 0.10, ln, mc, rot=(rx, 0, 0), sweep_y=0.18)
    for sd in (-1, 1):
        add_sphere(f"Eye_{sd}", (sd * 0.22, -1.38, 2.70), (0.075, 0.08, 0.06), glow)
        add_tube(f"Brow_{sd}", [(sd * 0.16, -1.48, 2.76), (sd * 0.32, -1.16, 2.86)], [0.06, 0.04], gold, sides=8)
        add_blade(f"CheekHorn_{sd}", (sd * 0.28, -1.14, 2.58), 0.12, 0.08, 0.46, gold, rot=(-76, sd * 24, 0))
        add_tube(f"Arm_{sd}", [(sd * 0.36, -0.22, 1.54), (sd * 1.04, 0.08, 1.90), (sd * 1.62, 0.44, 1.72)], [0.18, 0.12, 0.05], gold, sides=10)
        add_blade(f"WristSpur_{sd}", (sd * 1.04, 0.04, 1.88), 0.10, 0.08, 0.40, gold, rot=(64, sd * 22, 0))
        for fi in range(6):
            add_blade(f"Wing_{sd}_{fi}", (sd * (0.56 + fi * 0.20), -0.02 + fi * 0.09, 1.66 + (0.14 if fi == 2 else 0.0)),
                      0.28, 0.07, 1.44 - fi * 0.08, glow if fi == 0 else (ember_p if fi % 2 == 1 else obs),
                      rot=(-80, sd * 24, sd * (-16 - fi * 11)), sweep_y=0.18)
        add_tube(f"Leg_{sd}", [(sd * 0.36, 0.10, 1.18), (sd * 0.42, 0.46, 0.64), (sd * 0.36, 0.00, 0.14)], [0.28, 0.15, 0.11], obs, sides=12)
        add_torus(f"ShinSpur_{sd}", (sd * 0.40, 0.24, 0.36), 0.14, 0.035, gold, (22, 0, 0), maj_seg=14)
        for ci_t in (-0.34, 0.0, 0.34):
            add_blade(f"Talon_{sd}_{ci_t:.1f}", (sd * 0.36 + ci_t * 0.22, -0.04, 0.12), 0.10, 0.08, 0.50, gold, rot=(96, 0, math.degrees(-ci_t)), sweep_y=0.08)
    add_tube("Tail", [(0, 1.24, 1.10), (0, 2.02, 1.18), (0, 2.74, 1.44)], [0.22, 0.14, 0.06], obs, sides=10)
    for ti in (-2, -1, 0, 1, 2):
        add_blade(f"TailPlume_{ti}", (ti * 0.10, 2.12, 1.24), 0.24, 0.07, 1.32 - abs(ti) * 0.14, glow if ti == 0 else ember_p, rot=(-78, 0, ti * -18), sweep_y=0.10)
    export_monster("raptor.glb", tex_size=512, ao_dist=0.45, norm_size=320)


def build_krug():
    clear_scene()
    rock = make_mat("KR_Rock", "#7f7462", "#2f2922", "#e8dcc5", style="obsidian_magma", rough=0.74, metal=0.14, crack_hx="#ffae24")
    dark = make_mat("KR_Dark", "#3a3531", "#1a1714", "#7f766b", style="granite", rough=0.80, metal=0.18)
    moss = make_mat("KR_Moss", "#294a1c", "#0e1e0a", "#568232", style="moss", rough=0.90, metal=0.01)
    gold = make_mat("KR_Gold", "#e3b040", "#61410d", "#fff0a6", style="bronze", rough=0.20, metal=0.92)
    amber = make_mat("KR_Amber", "#ffcf40", emit="#f59e0b", emit_s=5.2, rough=0.08)

    # Sleeker carved ancient rune-stone silhouette (tapered bastion torso + beveled rune pauldrons!)
    add_lathe("Carapace", [(0.74, 0.88), (1.06, 1.48), (1.14, 1.98), (0.86, 2.34)], 10, rock, sx=1.08, sy=0.80)
    add_torus("BeltTrim", (0, 0.0, 1.18), 0.92, 0.065, gold, maj_seg=18, min_seg=6, scale=(1.08, 0.80, 1.0))
    add_organic_blob("Pelvis", (0, 0.08, 0.82), (0.76, 0.58, 0.36), dark, seed=2, subdiv=1, lump=0.08)
    add_torus("ChestRim", (0, -0.78, 1.66), 0.40, 0.068, gold, (90, 0, 0), maj_seg=18, min_seg=6)
    add_sphere("ChestCrack", (0, -0.80, 1.66), (0.30, 0.18, 0.42), amber, seg=10, ring=7)
    for i, (cx, cy, cz, r, h, rx, ry) in enumerate([
        (-0.52, 0.24, 2.38, 0.24, 1.24, 16, -24), (0.08, 0.32, 2.54, 0.28, 1.48, 18, 6),
        (0.62, 0.14, 2.30, 0.20, 1.02, 12, 30), (-0.18, -0.06, 2.40, 0.16, 0.88, -14, -12),
        (0.40, 0.46, 2.18, 0.15, 0.78, 28, 18),
    ]):
        add_crystal(f"Shard_{i}", (cx, cy, cz), r, h, amber, rot=(rx, ry, 0), sides=6)
    add_organic_blob("BackMoss", (-0.34, 0.18, 2.28), (0.48, 0.36, 0.12), moss, seed=44, subdiv=1, lump=0.18)
    add_organic_blob("Head", (0, -0.74, 2.18), (0.52, 0.44, 0.40), rock, seed=9, subdiv=1, lump=0.09)
    add_blade("HeadCrest", (0, -0.58, 2.48), 0.20, 0.12, 0.56, gold, rot=(-22, 0, 0))
    add_sphere("HeadJaw", (0, -0.92, 1.94), (0.36, 0.22, 0.14), dark, seg=10, ring=6)
    add_tube("Eye_-1", [(-0.30, -1.10, 2.26), (-0.12, -1.18, 2.20)], [0.045, 0.055], amber, sides=6)
    add_tube("Eye_1", [(0.30, -1.10, 2.26), (0.12, -1.18, 2.20)], [0.045, 0.055], amber, sides=6)
    add_organic_blob("Pauldron_-1", (-1.28, -0.08, 1.96), (0.58, 0.50, 0.38), rock, (0, 22, 0), seed=11, subdiv=1, lump=0.10)
    add_torus("PaulTrim_-1", (-1.28, -0.08, 1.76), 0.52, 0.058, gold, (0, 22, 0), maj_seg=16, min_seg=6)
    add_tube("Arm_-1", [(-1.26, -0.10, 1.66), (-1.48, -0.34, 0.98), (-1.34, -0.58, 0.48)], [0.30, 0.28, 0.36], dark, sides=8)
    add_organic_blob("Fist_-1", (-1.34, -0.66, 0.44), (0.40, 0.38, 0.32), rock, seed=12, subdiv=1, lump=0.10)
    add_organic_blob("Pauldron_1", (1.36, -0.06, 2.04), (0.72, 0.60, 0.48), rock, (0, -20, 0), seed=13, subdiv=1, lump=0.10)
    add_torus("PaulBand_1", (1.38, -0.06, 1.80), 0.64, 0.068, gold, (0, -20, 0), maj_seg=18, min_seg=6)
    add_sphere("PRune_1", (1.84, -0.26, 2.08), (0.10, 0.08, 0.22), amber, seg=8, ring=6)
    add_organic_blob("Moss_1", (1.36, 0.08, 2.44), (0.38, 0.30, 0.11), moss, seed=45, subdiv=1, lump=0.18)
    add_tube("Arm_1", [(1.34, -0.10, 1.76), (1.66, -0.32, 1.08), (1.58, -0.56, 0.54)], [0.38, 0.40, 0.48], dark, sides=8)
    add_torus("ArmBrace_1", (1.62, -0.44, 0.80), 0.42, 0.06, gold, (-18, 0, 0), maj_seg=16, min_seg=6)
    add_organic_blob("Fist_1", (1.58, -0.66, 0.50), (0.58, 0.54, 0.44), rock, seed=14, subdiv=1, lump=0.10)
    add_crystal("Knuckle_1", (1.58, -1.10, 0.56), 0.18, 0.48, amber, rot=(-90, 0, 0), sides=6)
    for sd in (-1, 1):
        add_tube(f"Leg_{sd}", [(sd * 0.56, 0.10, 0.84), (sd * 0.60, 0.10, 0.40), (sd * 0.62, 0.04, 0.10)], [0.34, 0.30, 0.38], dark, sides=8)
        add_torus(f"LegBand_{sd}", (sd * 0.60, 0.08, 0.38), 0.33, 0.05, gold, maj_seg=14, min_seg=5)
    export_monster("krug.glb", tex_size=512, ao_dist=0.52, norm_size=320)


def build_toad():
    clear_scene()
    skin = make_mat("TD_Skin", "#235a46", "#0e2920", "#64b891", style="obsidian_magma", rough=0.50, metal=0.16, crack_hx="#2ef29c")
    dark = make_mat("TD_Dark", "#14332a", "#071410", "#3d7a64", style="chitin", rough=0.54, metal=0.24)
    belly = make_mat("TD_Belly", "#90c98d", "#446e42", "#d0f2cc", style="cloth", rough=0.70, metal=0.02)
    cap_m = make_mat("TD_Cap", "#6f249e", "#2d0b44", "#d57eff", style="shroom_cap", rough=0.52, metal=0.08)
    stem_m = make_mat("TD_Stem", "#d1c29f", "#7a6b50", "#f7ecd2", style="bone", rough=0.74, metal=0.02)
    sac = make_mat("TD_Sac", "#3ef5a2", emit="#0ec978", emit_s=3.8, rough=0.20)
    cryst = make_mat("TD_Cryst", "#d67aff", emit="#a855f7", emit_s=4.0, rough=0.12)
    eye = make_mat("TD_Eye", "#ffe84d", emit="#facc15", emit_s=4.4, rough=0.10)

    add_organic_blob("Body", (0, 0.16, 1.00), (1.22, 1.24, 0.78), skin, seed=21, subdiv=2, lump=0.12)
    add_sphere("Belly", (0, -0.18, 0.58), (0.94, 0.84, 0.36), belly)
    add_sphere("ThroatSac", (0, -0.84, 0.72), (0.68, 0.52, 0.42), sac)
    for sd in (-1, 1):
        add_sphere(f"CheekSac_{sd}", (sd * 0.86, -0.44, 1.16), (0.24, 0.30, 0.20), sac)
        add_torus(f"SacRing_{sd}", (sd * 0.82, -0.44, 1.16), 0.24, 0.036, dark, (0, sd * 80, 0), maj_seg=18)
    add_organic_blob("Head", (0, -0.58, 1.44), (0.92, 0.72, 0.44), dark, seed=23, subdiv=2, lump=0.10)
    add_sphere("MawGlow", (0, -0.96, 1.18), (0.66, 0.28, 0.22), sac)
    add_tube("Jaw", [(-0.84, -0.68, 1.08), (-0.42, -1.16, 1.02), (0.0, -1.24, 1.00), (0.42, -1.16, 1.02), (0.84, -0.68, 1.08)], [0.24, 0.20, 0.22, 0.20, 0.24], skin, sides=12)
    for fx in (-0.54, -0.24, 0.0, 0.24, 0.54):
        add_blade(f"FangL_{fx:.1f}", (fx, -1.16 + abs(fx) * 0.25, 1.06), 0.10, 0.08, 0.30, stem_m, rot=(10, 0, 0))
    for sd in (-1, 1):
        add_tube(f"Brow_{sd}", [(sd * 0.30, -1.10, 1.66), (sd * 0.56, -0.98, 1.72), (sd * 0.74, -0.80, 1.62)], [0.08, 0.075, 0.055], dark, sides=8)
        add_sphere(f"Eye_{sd}", (sd * 0.50, -1.04, 1.56), (0.14, 0.10, 0.085), eye)
        add_tube(f"Horn_{sd}", [(sd * 0.56, -0.52, 1.68), (sd * 0.98, -0.18, 2.08), (sd * 0.88, 0.24, 2.46)], [0.16, 0.10, 0.03], stem_m, sides=10, ring_bulge=0.06)
        add_tube(f"FLeg_{sd}", [(sd * 0.92, -0.34, 0.82), (sd * 1.28, -0.62, 0.34), (sd * 1.12, -0.96, 0.14)], [0.30, 0.23, 0.26], skin, sides=12)
        add_tube(f"HLeg_{sd}", [(sd * 0.98, 0.52, 0.86), (sd * 1.46, 0.66, 0.46), (sd * 1.18, 0.16, 0.14)], [0.40, 0.30, 0.28], dark, sides=12)
        for ti in (-0.24, 0.0, 0.24):
            add_blade(f"Toe_{sd}_{ti:.1f}", (sd * 1.12 + ti, -0.96, 0.10), 0.10, 0.08, 0.38, dark, rot=(94, 0, ti * -36))
    for nm, bp, h, cr, rt in [
        ("ShroomC", (0.0, 0.18, 1.58), 0.76, 0.54, (-12, 4, 0)),
        ("ShroomL", (-0.56, 0.34, 1.46), 0.58, 0.38, (-18, -28, 0)),
        ("ShroomR", (0.58, 0.24, 1.46), 0.52, 0.34, (-8, 32, 0)),
        ("ShroomB", (-0.22, 0.64, 1.40), 0.44, 0.28, (22, -16, 0)),
        ("ShroomF", (0.28, 0.52, 1.44), 0.36, 0.24, (14, 24, 0)),
    ]:
        add_mushroom(nm, bp, h, cr, stem_m, cap_m, cryst, rot=rt)
    export_monster("toad.glb", tex_size=512, ao_dist=0.48, norm_size=320)


def build_stag():
    clear_scene()
    bark = make_mat("WD_Bark", "#2c2826", "#110f0e", "#635a52", style="bark", rough=0.80, metal=0.10)
    mantle = make_mat("WD_Mantle", "#1f3628", "#0c1811", "#446e48", style="moss", rough=0.90, metal=0.04)
    bone = make_mat("WD_Bone", "#dfd3b8", "#7d7057", "#fff9e8", style="bone", rough=0.42, metal=0.12)
    mask_bone = make_mat("WD_Mask", "#c4b292", "#3d3226", "#f0e3c4", style="carved_bone", rough=0.56, metal=0.08)
    gold = make_mat("WD_Gold", "#d9a63c", "#6e5014", "#ffe896", style="bronze", rough=0.24, metal=0.86)
    rune = make_mat("WD_Rune", "#5cf7c8", emit="#14d9a6", emit_s=4.2, rough=0.12)

    # Fuller regal Forest Wendigo presence matching other jungle camps!
    add_tube("Body", [(0, 1.18, 1.56), (0, 0.24, 1.58), (0, -0.70, 1.88)], [0.54, 0.56, 0.84], bark, sides=10, sx=0.92, sy=1.16)
    for ri in (-0.22, 0.16, 0.54):
        add_torus(f"RibArc_{ri:.1f}", (0, ri, 1.58), 0.60, 0.055, bone, (78, 0, 0), maj_seg=16, min_seg=6, scale=(0.88, 1.02, 1.0))
    add_organic_blob("Mantle", (0, -0.60, 2.18), (0.98, 0.78, 0.42), mantle, (14, 0, 0), seed=51, subdiv=2, lump=0.20)
    add_torus("MantleRib", (0, -0.62, 2.08), 0.84, 0.068, bone, (14, 0, 0), maj_seg=18, min_seg=6, scale=(1.02, 0.86, 1.0))
    for sd in (-1, 1):
        add_blade(f"MantleShroud_{sd}", (sd * 0.74, -0.46, 2.10), 0.40, 0.14, 1.04, bark, rot=(-162, sd * -16, 0), sweep_y=0.18)
        add_blade(f"MantleFrond_{sd}", (sd * 0.56, 0.06, 2.20), 0.32, 0.12, 0.86, mantle, rot=(-148, sd * -28, 0))
    add_tube("Neck", [(0, -0.72, 1.94), (0, -1.00, 2.52), (0, -1.20, 3.04)], [0.46, 0.34, 0.26], bark, sides=9)
    add_torus("NeckCollar", (0, -0.92, 2.38), 0.48, 0.075, gold, (58, 0, 0), maj_seg=18, min_seg=6)
    add_torus("NeckRune", (0, -0.94, 2.48), 0.42, 0.042, rune, (58, 0, 0), maj_seg=18, min_seg=5)
    add_sphere("ChestTalisman", (0, -1.32, 2.22), (0.20, 0.14, 0.32), rune, seg=10, ring=7)
    add_organic_blob("Skull", (0, -1.36, 3.16), (0.42, 0.58, 0.38), mask_bone, (16, 0, 0), seed=52, subdiv=2, lump=0.08)
    add_tube("Snout", [(0, -1.52, 3.10), (0, -2.06, 2.82)], [0.22, 0.10], mask_bone, sides=8)
    add_sphere("SkullRune", (0, -1.62, 3.34), (0.11, 0.07, 0.16), rune, seg=8, ring=6)
    add_sphere("SkullMoss", (0, -1.28, 3.40), (0.30, 0.26, 0.14), mantle, seg=10, ring=6)
    for sd in (-1, 1):
        add_sphere(f"Eye_{sd}", (sd * 0.24, -1.54, 3.16), (0.08, 0.09, 0.08), rune, seg=8, ring=6)
        add_tube(f"Antler_{sd}", [(sd * 0.16, -1.26, 3.32), (sd * 0.68, -0.98, 3.88), (sd * 1.04, -0.78, 4.62), (sd * 0.78, -0.56, 5.04)], [0.12, 0.085, 0.052, 0.022], bark, sides=7)
        add_tube(f"AntBranch_{sd}", [(sd * 0.52, -1.06, 3.76), (sd * 1.24, -1.30, 4.34)], [0.072, 0.024], bark, sides=6)
        add_tube(f"AntBranchB_{sd}", [(sd * 0.80, -0.88, 4.22), (sd * 1.28, -0.68, 4.68)], [0.05, 0.02], bark, sides=6)
        add_crystal(f"AntGemA_{sd}", (sd * 1.04, -0.78, 4.62), 0.13, 0.52, rune, rot=(14, sd * 24, 0), sides=6)
        add_crystal(f"AntGemB_{sd}", (sd * 1.24, -1.30, 4.34), 0.11, 0.46, rune, rot=(-18, sd * 42, 0), sides=6)
        add_crystal(f"AntGemC_{sd}", (sd * 1.28, -0.68, 4.68), 0.10, 0.38, gold, rot=(16, sd * 30, 0), sides=6)
        add_tube(f"FLeg_{sd}", [(sd * 0.40, -0.64, 1.62), (sd * 0.42, -0.56, 0.80), (sd * 0.42, -0.64, 0.14)], [0.24, 0.14, 0.11], bark, sides=8)
        add_tube(f"HLeg_{sd}", [(sd * 0.40, 1.00, 1.54), (sd * 0.44, 1.26, 0.80), (sd * 0.40, 0.90, 0.14)], [0.28, 0.15, 0.11], bark, sides=8)
        add_sphere(f"Hoof_{sd}F", (sd * 0.42, -0.66, 0.09), (0.12, 0.14, 0.10), rune, seg=8, ring=6)
        add_sphere(f"Hoof_{sd}H", (sd * 0.40, 0.88, 0.09), (0.12, 0.14, 0.10), rune, seg=8, ring=6)
    add_blade("Tail", (0, 1.26, 1.62), 0.28, 0.16, 0.96, mantle, rot=(-112, 0, 0), sweep_y=0.14)
    export_monster("stag.glb", tex_size=512, ao_dist=0.48, norm_size=320)


def build_beetle():
    clear_scene()
    obs = make_mat("BG_Obs", "#1d192b", "#07060d", "#9588ba", style="obsidian_magma", rough=0.34, metal=0.78, crack_hx="#ff9624")
    gold = make_mat("BG_Gold", "#f2b83e", "#69410b", "#fff6a8", style="bronze", rough=0.18, metal=0.92)
    magma = make_mat("BG_Magma", "#ffcb47", emit="#ff5e00", emit_s=5.8, rough=0.06)

    add_organic_blob("Carapace", (0, 0.12, 0.90), (1.06, 1.28, 0.62), obs, seed=61, subdiv=2, lump=0.05)
    for sd in (-1, 1):
        add_organic_blob(f"Elytra_{sd}", (sd * 0.48, 0.22, 1.16), (0.58, 1.02, 0.42), obs, (0, sd * -16, sd * -6), seed=62 + sd, subdiv=2, lump=0.04)
        add_tube(f"Trim_{sd}", [(sd * 0.92, -0.58, 0.88), (sd * 1.02, 0.14, 0.94), (sd * 0.68, 1.08, 0.86)], [0.085, 0.095, 0.06], gold, sides=10)
        add_tube(f"Mand_{sd}", [(sd * 0.36, -1.16, 0.66), (sd * 0.70, -1.68, 0.70), (sd * 0.28, -2.18, 0.82)], [0.145, 0.095, 0.025], gold, sides=10)
        add_sphere(f"Eye_{sd}", (sd * 0.34, -1.28, 0.84), (0.11, 0.09, 0.08), magma)
    add_tube("DorsalCore", [(0, -0.44, 1.38), (0, 0.18, 1.54), (0, 0.86, 1.34)], [0.09, 0.14, 0.08], magma, sides=10)
    add_torus("Halo", (0, 0.20, 1.56), 0.56, 0.06, gold, (16, 0, 0), maj_seg=28)
    add_organic_blob("Pronotum", (0, -0.80, 0.94), (0.84, 0.50, 0.40), obs, seed=65, subdiv=2, lump=0.06)
    add_torus("PronoTrim", (0, -0.78, 0.92), 0.80, 0.055, gold, (0, 0, 0), maj_seg=26, scale=(1.0, 0.62, 1.0))
    add_organic_blob("Head", (0, -1.22, 0.76), (0.52, 0.38, 0.30), obs, seed=66, subdiv=2, lump=0.06)
    add_tube("Horn", [(0, -1.36, 0.88), (0, -1.96, 1.32), (0, -2.26, 1.88), (0, -2.18, 2.24)], [0.18, 0.115, 0.055, 0.018], gold, sides=12, ring_bulge=0.06)
    add_crystal("HornTip", (0, -2.18, 2.18), 0.065, 0.26, magma, rot=(14, 0, 0))
    for sd in (-1, 1):
        for ly in (-0.64, 0.08, 0.78):
            add_tube(f"Leg_{sd}_{ly}", [(sd * 0.80, ly, 0.78), (sd * 1.44, ly - 0.12, 0.62), (sd * 1.58, ly - 0.24, 0.10)], [0.16, 0.11, 0.06], obs, sides=10)
            add_torus(f"KneeCuff_{sd}_{ly}", (sd * 1.44, ly - 0.12, 0.62), 0.12, 0.032, gold, (0, 90, 0), maj_seg=14)
            add_sphere(f"Knee_{sd}_{ly}", (sd * 1.44, ly - 0.12, 0.62), (0.095, 0.095, 0.095), magma)
    export_monster("beetle.glb", tex_size=512, ao_dist=0.45, norm_size=320)


# ---------------------------------------------------------------------------
# DRAGON & BOSS HELPERS (Sharper Horn Crowns, Dorsal Spines, Chest Plates, Articulated Fangs!)
# ---------------------------------------------------------------------------
def build_dragon_head(prefix, loc, yaw_deg, pitch_deg, sc, mat_scale, mat_belly, mat_horn, mat_eye, mat_glow, horn_style="swept"):
    pivot = Vector(loc)
    rot_m = Euler((math.radians(pitch_deg), 0.0, math.radians(yaw_deg)), "XYZ").to_matrix()

    def xf_o(obj, lp):
        for v in obj.data.vertices:
            v.co = pivot + rot_m @ ((obj.matrix_world @ v.co + Vector(lp)) * sc)
        obj.location = (0, 0, 0); obj.rotation_euler = (0, 0, 0); obj.scale = (1, 1, 1)
        obj.data.update(); return obj

    def l_tube(name, lpts, rads, mat, sides=12, ridge=0.0, rb=0.0):
        return add_tube(f"{prefix}_{name}", [pivot + rot_m @ (Vector(p) * sc) for p in lpts], [r * sc for r in rads], mat, sides=sides, ridge_top=ridge, ring_bulge=rb)

    def l_blade(name, lp, w, th, ln, mat, rot_deg=(0, 0, 0), sy=0.0):
        return xf_o(add_blade(f"{prefix}_{name}", (0, 0, 0), w, th, ln, mat, rot=rot_deg, sweep_y=sy), lp)

    xf_o(add_organic_blob(f"{prefix}_Cranium", (0, 0, 0), (0.48, 0.60, 0.36), mat_scale, seed=90, subdiv=2, lump=0.06), (0, 0.04, 0.14))
    l_tube("Snout", [(0, -0.26, 0.10), (0, -0.86, 0.05), (0, -1.46, -0.04)], [0.34, 0.22, 0.10], mat_scale, sides=12, ridge=0.22)
    l_blade("NoseHorn", (0, -1.22, 0.18), 0.18, 0.13, 0.50, mat_horn, rot_deg=(-36, 0, 0))
    l_tube("Jaw", [(0, -0.18, -0.16), (0, -0.80, -0.38), (0, -1.28, -0.46)], [0.26, 0.17, 0.09], mat_belly, sides=10)
    xf_o(add_sphere(f"{prefix}_MawInner", (0, 0, 0), (0.20, 0.44, 0.14), mat_belly, seg=10, ring=8), (0, -0.66, -0.14))
    xf_o(add_sphere(f"{prefix}_MawGlow", (0, 0, 0), (0.14, 0.30, 0.08), mat_glow, seg=10, ring=8), (0, -0.78, -0.22))
    # Articulated row of upper & lower curved ivory jaw fangs!
    for sd in (-1, 1):
        for fi, (fy, fz, fl) in enumerate([(-1.18, -0.08, 0.28), (-0.88, -0.09, 0.22), (-0.60, -0.10, 0.18)]):
            l_blade(f"UFang_{sd}_{fi}", (sd * (0.13 + fi * 0.03), fy, fz), 0.075, 0.06, fl, mat_horn, rot_deg=(172, 0, 0))
        for fi, (fy, fz, fl) in enumerate([(-1.08, -0.36, 0.24), (-0.78, -0.32, 0.18)]):
            l_blade(f"LFang_{sd}_{fi}", (sd * (0.11 + fi * 0.03), fy, fz), 0.06, 0.05, fl, mat_horn, rot_deg=(-8, 0, 0))
        l_tube(f"Brow_{sd}", [(sd * 0.18, -0.52, 0.26), (sd * 0.40, -0.20, 0.38), (sd * 0.52, 0.18, 0.40)], [0.10, 0.105, 0.06], mat_scale, sides=10)
        xf_o(add_sphere(f"{prefix}_Eye_{sd}", (0, 0, 0), (0.095, 0.13, 0.065), mat_eye, seg=10, ring=8), (sd * 0.34, -0.40, 0.20))
        l_blade(f"Cheek_{sd}", (sd * 0.46, 0.22, 0.02), 0.22, 0.10, 0.84, mat_horn, rot_deg=(-76, 0, sd * -42))
        l_blade(f"CheekLow_{sd}", (sd * 0.42, 0.26, -0.16), 0.16, 0.08, 0.62, mat_horn, rot_deg=(-88, 0, sd * -50))
        if horn_style == "crown":
            l_tube(f"HornMain_{sd}", [(sd * 0.28, 0.18, 0.36), (sd * 0.72, 0.62, 0.78), (sd * 1.12, 1.24, 1.18), (sd * 1.16, 1.88, 1.38)], [0.17, 0.12, 0.072, 0.018], mat_horn, sides=10, rb=0.07)
            l_tube(f"HornSub_{sd}", [(sd * 0.36, 0.34, 0.18), (sd * 0.82, 0.82, 0.34), (sd * 1.10, 1.26, 0.46)], [0.105, 0.07, 0.02], mat_horn, sides=8)
            l_blade(f"BrowCrown_{sd}", (sd * 0.26, -0.02, 0.40), 0.14, 0.10, 0.58, mat_horn, rot_deg=(-58, sd * 34, 0))
        else:
            l_tube(f"HornMain_{sd}", [(sd * 0.24, 0.18, 0.34), (sd * 0.64, 0.62, 0.76), (sd * 0.88, 1.26, 1.06), (sd * 0.78, 1.82, 1.24)], [0.155, 0.11, 0.065, 0.018], mat_horn, sides=10, rb=0.07)
            l_tube(f"HornSub_{sd}", [(sd * 0.34, 0.26, 0.20), (sd * 0.72, 0.68, 0.48), (sd * 0.94, 1.08, 0.66)], [0.10, 0.065, 0.02], mat_horn, sides=8)
    l_blade("HeadCrest", (0, 0.26, 0.46), 0.24, 0.12, 0.96, mat_horn, rot_deg=(-54, 0, 0), sy=0.20)


def build_armored_neck(prefix, pts, rads, mat_scale, mat_plate, mat_fin):
    add_tube(f"{prefix}_Core", pts, rads, mat_scale, sides=10, ridge_top=0.14)
    for i in range(1, len(pts)):
        p0, p1 = Vector(pts[i - 1]), Vector(pts[i])
        for u in (0.35, 0.85):
            mid = p0.lerp(p1, u)
            r = rads[i - 1] * (1.0 - u) + rads[i] * u
            add_sphere(f"{prefix}_Plate_{i}_{u:.1f}", mid + Vector((0, -r * 0.72, -r * 0.12)), (r * 0.80, r * 0.36, r * 0.42), mat_plate, seg=10, ring=6)
            add_blade(f"{prefix}_Fin_{i}_{u:.1f}", mid + Vector((0, r * 0.68, r * 0.54)), r * 0.36, r * 0.16, r * 1.56, mat_fin, rot=(-42, 0, 0), sweep_y=0.18)


def build_dragon_wing(prefix, side, shoulder, mat_mem, mat_bone, mat_claw, span=5.4, chord=2.75, lift=2.15, sweep=-1.45):
    sd = side; sh = Vector(shoulder)
    elbow = sh + Vector((sd * span * 0.28, sweep * 0.18, lift * 0.76))
    wrist = sh + Vector((sd * span * 0.62, sweep * 0.34, lift * 1.24))
    tip0 = sh + Vector((sd * span * 1.04, sweep * 0.72, lift * 0.96))
    add_tube(f"{prefix}_ArmSpar", [sh, elbow, wrist, tip0], [0.28, 0.22, 0.17, 0.055], mat_bone, sides=8)
    add_organic_blob(f"{prefix}_Pauldron", sh + Vector((sd * 0.22, -0.06, 0.18)), (0.46, 0.42, 0.34), mat_bone, seed=1, subdiv=2, lump=0.06)
    add_blade(f"{prefix}_ThumbClaw", wrist + Vector((sd * 0.04, -0.22, 0.16)), 0.18, 0.12, 0.78, mat_claw, rot=(-68, 0, sd * -14), sweep_y=-0.16)
    add_blade(f"{prefix}_WristSpur", wrist + Vector((sd * -0.04, 0.06, 0.12)), 0.12, 0.08, 0.46, mat_claw, rot=(-42, sd * 24, 0))
    tip1 = sh + Vector((sd * span * 0.92, sweep * 1.04 - chord * 0.44, lift * 0.38))
    tip2 = sh + Vector((sd * span * 0.66, sweep * 1.02 - chord * 0.80, lift * -0.06))
    tip3 = sh + Vector((sd * span * 0.38, sweep * 0.72 - chord * 0.92, lift * -0.32))
    flank = sh + Vector((sd * 0.16, -chord * 0.80, -1.08))
    ribs = [
        (wrist, (wrist + tip1) * 0.5 + Vector((0, 0.10, 0.26)), tip1),
        (wrist, (wrist + tip2) * 0.5 + Vector((0, 0.08, 0.18)), tip2),
        (wrist, (wrist + tip3) * 0.5 + Vector((0, 0.04, 0.10)), tip3),
    ]
    for fi, (p0, p1, p2) in enumerate(ribs):
        add_tube(f"{prefix}_Rib_{fi}", [p0, p1, p2], [0.11, 0.075, 0.03], mat_bone, sides=6)

    bm = bmesh.new(); thick = 0.038; su, sv = 4, 5
    def qb(p0, p1, p2, t): it = 1.0 - t; return p0 * (it * it) + p1 * (2.0 * it * t) + p2 * (t * t)
    def bay(hub, ca, cb, sc=0.22):
        gt, gb = [], []
        for ui in range(su + 1):
            u = ui / su; pa, pb = qb(*ca, u), qb(*cb, u); rt, rb = [], []
            for vi in range(sv + 1):
                v = vi / sv; pt = pa.lerp(pb, v); mb = math.sin(v * math.pi)
                inw = hub - (pa + pb) * 0.5
                if inw.length > 0.01: pt = pt + inw.normalized() * (u * u * sc * mb * (pa - pb).length)
                pt = pt + Vector((0, 0, 0.08 * mb * math.sin(u * math.pi)))
                rt.append(bm.verts.new(pt + Vector((0, 0, thick))))
                rb.append(bm.verts.new(pt - Vector((0, 0, thick))))
            gt.append(rt); gb.append(rb)
        for ui in range(su):
            for vi in range(sv):
                bm.faces.new((gt[ui][vi], gt[ui + 1][vi], gt[ui + 1][vi + 1], gt[ui][vi + 1]))
                bm.faces.new((gb[ui][vi + 1], gb[ui + 1][vi + 1], gb[ui + 1][vi], gb[ui][vi]))
        for vi in range(sv):
            bm.faces.new((gt[su][vi], gb[su][vi], gb[su][vi + 1], gt[su][vi + 1]))
    c0 = (wrist, (wrist + tip0) * 0.5 + Vector((0, 0.06, 0.14)), tip0)
    bay(wrist, c0, ribs[0], 0.24); bay(wrist, ribs[0], ribs[1], 0.24)
    bay(wrist, ribs[1], ribs[2], 0.24); bay(wrist, ribs[2], (elbow, (elbow + tip3) * 0.5, tip3), 0.08)
    bay(elbow, (elbow, (elbow + tip3) * 0.5, tip3), (sh, (sh + flank) * 0.5, flank), 0.18)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{prefix}_Mem"); bm.to_mesh(mesh); bm.free()
    for p in mesh.polygons: p.use_smooth = True
    o = bpy.data.objects.new(f"{prefix}_Mem", mesh); bpy.context.collection.objects.link(o); o.data.materials.append(mat_mem)
    return o


def build_dragon_leg(prefix, side, hip, knee, ankle, foot, mat_scale, mat_claw, r_scale=1.0):
    add_tube(f"{prefix}_Limb", [hip, knee, ankle, foot], [0.50 * r_scale, 0.36 * r_scale, 0.24 * r_scale, 0.26 * r_scale], mat_scale, sides=12)
    fx, fy, fz = foot
    add_sphere(f"{prefix}_FootPad", (fx, fy - 0.12 * r_scale, fz), (0.28 * r_scale, 0.30 * r_scale, 0.18 * r_scale), mat_scale, seg=14, ring=8)
    for ti, ao in enumerate((-0.44, 0.0, 0.44)):
        add_blade(f"{prefix}_Claw_{ti}", (fx + math.sin(ao) * 0.16 * r_scale, fy - 0.18 * r_scale, fz + 0.02 * r_scale),
                  0.16 * r_scale, 0.12 * r_scale, 0.64 * r_scale, mat_claw, rot=(94, 0, math.degrees(-ao)), sweep_y=0.04)


def build_tail_spade(prefix, tip_pt, rot_deg, sc, mat_blade, mat_glow):
    add_blade(f"{prefix}_Center", tip_pt, 0.68 * sc, 0.18 * sc, 1.50 * sc, mat_glow, rot=rot_deg)
    for sd in (-1, 1):
        add_blade(f"{prefix}_Fluke_{sd}", (tip_pt[0] + sd * 0.24 * sc, tip_pt[1] - 0.10 * sc, tip_pt[2]),
                  0.46 * sc, 0.14 * sc, 1.14 * sc, mat_blade, rot=(rot_deg[0] - 8, rot_deg[1] + sd * 34, rot_deg[2]))


def build_ancient_wyrm():
    clear_scene()
    scale = make_mat("WY_Scale", "#3b92bd", "#164666", "#8de6ff", style="scale", rough=0.38, metal=0.36)
    dark = make_mat("WY_Dark", "#1f5378", "#0d263b", "#5c9ec4", style="chitin", rough=0.42, metal=0.48)
    belly = make_mat("WY_Belly", "#e6d29e", "#998252", "#fff6d6", style="bone", rough=0.56, metal=0.14)
    gold = make_mat("WY_Gold", "#e8be48", "#8a6216", "#fff0a6", style="bronze", rough=0.22, metal=0.88)
    wing_m = make_mat("WY_Wing", "#2b8ab8", "#0e304a", "#99f5ff", style="wing_mem", rough=0.44, metal=0.16, wing_glow="#6cf7ff")
    horn = make_mat("WY_Horn", "#f5e8c8", "#9e8e68", "#ffffff", style="bone", rough=0.42, metal=0.12)
    glow = make_mat("WY_Glow", "#88f8ff", emit="#18d8ff", emit_s=4.4, rough=0.12)

    add_tube("Body", [(0, 1.25, 2.00), (0, -0.15, 2.95), (0, -0.95, 3.65)], [0.72, 0.90, 0.78], scale, sides=16, ridge_top=0.14)
    add_tube("TailBody", [(0, 1.15, 2.05), (-0.28, 2.60, 1.55), (0.48, 4.10, 1.90), (0, 5.45, 2.55)], [0.68, 0.54, 0.34, 0.18], scale, sides=14, ridge_top=0.14)
    build_armored_neck("Neck", [(0, -0.92, 3.62), (0, -1.36, 4.58), (0, -1.92, 5.26)], [0.68, 0.48, 0.36], scale, belly, gold)
    add_tube("BellyPlates", [(0, 1.05, 1.64), (0, -0.22, 2.52), (0, -0.98, 3.24)], [0.48, 0.64, 0.48], belly, sides=12)
    for py, pz, sx in [(-0.18, 2.48, 0.66), (-0.64, 2.96, 0.60), (-0.98, 3.42, 0.54)]:
        add_sphere(f"ChestScute_{pz:.1f}", (0, py, pz), (sx, 0.24, 0.24), gold, (32, 0, 0), seg=16, ring=8)
    add_torus("ChestCollar", (0, -0.82, 3.36), 0.74, 0.105, gold, (54, 0, 0), maj_seg=28)
    add_sphere("ChestCore", (0, -1.04, 3.26), (0.34, 0.24, 0.38), glow)
    build_dragon_head("WYHead", (0.0, -2.18, 5.40), 0.0, -8.0, 1.18, scale, belly, horn, glow, glow, horn_style="crown")
    for i, (pt, s) in enumerate(zip([(0, -0.15, 3.82), (0, 0.45, 3.24)], [1.10, 1.02])):
        add_blade(f"BackFin_{i}", pt, 0.26 * s, 0.13 * s, 1.02 * s, gold, rot=(-46, 0, 0))
    for i, (pt, s) in enumerate(zip([(0, 0.95, 2.78), (-0.14, 1.80, 2.36), (-0.22, 2.65, 2.08), (0.30, 3.75, 2.28), (0.16, 4.68, 2.44)], [0.96, 0.88, 0.78, 0.64, 0.50])):
        add_blade(f"TailFin_{i}", pt, 0.24 * s, 0.12 * s, 0.94 * s, gold, rot=(-46, 0, 0))
    build_tail_spade("TailSpade", (0.0, 5.38, 2.58), (-66, 0, 0), 1.28, gold, glow)
    for sd in (-1, 1):
        build_dragon_wing(f"WYWing_{sd}", sd, (sd * 0.72, -0.20, 3.40), wing_m, dark, horn, span=5.25, chord=2.60, lift=1.82, sweep=-1.26)
        build_dragon_leg(f"WYFore_{sd}", sd, (sd * 0.66, -0.68, 2.75), (sd * 0.90, -1.24, 2.00), (sd * 0.82, -1.50, 1.38), (sd * 0.84, -1.72, 1.06), scale, horn, r_scale=0.72)
        build_dragon_leg(f"WYHind_{sd}", sd, (sd * 0.58, 1.18, 1.78), (sd * 0.80, 1.58, 1.02), (sd * 0.74, 1.98, 0.46), (sd * 0.74, 1.88, 0.14), scale, horn, r_scale=0.80)
    export_monster("ancient_wyrm.glb", tex_size=1024, ao_dist=0.70, norm_size=640)


def build_guardian_dragon_variant(filename, pal):
    clear_scene()
    m_scale = make_mat("GD_Scale", pal["scale"], pal["scale_d"], pal["scale_e"], style="scale", rough=0.38, metal=0.40)
    m_dark = make_mat("GD_Dark", pal["dark"], pal["dark_d"], pal["scale"], style="chitin", rough=0.44, metal=0.48)
    m_armor = make_mat("GD_Armor", pal["armor"], pal["armor_d"], pal["armor_e"], style="bronze", rough=0.24, metal=0.86)
    m_wing = make_mat("GD_Wing", pal["wing"], pal["wing_d"], pal["wing_g"], style="wing_mem", rough=0.44, metal=0.14, wing_glow=pal["wing_g"])
    m_horn = make_mat("GD_Horn", pal["horn"], pal["horn_d"], pal["horn_e"], style="bone", rough=0.36, metal=0.26)
    m_glow = make_mat("GD_Glow", pal["glow"], emit=pal["emit"], emit_s=4.4, rough=0.12)
    m_glow2 = make_mat("GD_Glow2", pal["glow2"], emit=pal["emit2"], emit_s=3.8, rough=0.14)

    add_tube("Torso", [(0, 2.05, 1.95), (0, 0.92, 2.15), (0, -0.18, 2.85), (0, -0.68, 3.82), (0, -0.82, 4.38)],
             [0.62, 0.92, 1.12, 1.24, 0.94], m_scale, sides=16, ridge_top=0.14)
    for pi, (py, pz, sx, sy, sz) in enumerate([(-0.92, 2.65, 0.76, 0.36, 0.32), (-1.22, 3.24, 0.90, 0.40, 0.36), (-1.36, 3.84, 0.96, 0.42, 0.38)]):
        add_sphere(f"ChestPlate_{pi}", (0, py, pz), (sx, sy, sz), m_armor if pi == 2 else m_dark, (28, 0, 0), seg=18, ring=10)
    add_torus("HeartFrame", (0, -1.62, 3.74), 0.48, 0.095, m_armor, (68, 0, 0), maj_seg=28)
    add_sphere("HeartCore", (0, -1.66, 3.74), (0.36, 0.24, 0.42), m_glow)
    for sd in (-1, 1):
        add_organic_blob(f"Shoulder_{sd}", (sd * 1.18, -0.62, 4.24), (0.64, 0.52, 0.44), m_armor, (14, sd * -22, 0), seed=5 + sd, subdiv=2, lump=0.06)
        add_blade(f"ChestGlow_{sd}", (sd * 0.56, -1.56, 3.66), 0.18, 0.12, 0.58, m_glow2, rot=(22, 0, sd * -56))

    build_armored_neck("Neck_C", [(0, -0.85, 4.25), (0, -1.28, 5.25), (0, -1.84, 6.12)], [0.54, 0.42, 0.34], m_scale, m_dark, m_armor)
    build_dragon_head("Head_C", (0.0, -2.10, 6.28), 0.0, -6.0, 1.24, m_scale, m_dark, m_horn, m_glow, m_glow, horn_style="crown")
    for sd in (-1, 1):
        tag = "L" if sd < 0 else "R"
        build_armored_neck(f"Neck_{tag}", [(sd * 0.78, -0.78, 4.12), (sd * 1.42, -1.16, 4.92), (sd * 1.72, -1.82, 5.52)], [0.42, 0.32, 0.28], m_scale, m_dark, m_armor)
        build_dragon_head(f"Head_{tag}", (sd * 1.88, -2.06, 5.62), sd * 34.0, -10.0, 0.98, m_scale, m_dark, m_horn, m_glow, m_glow, horn_style="swept")

    for sd in (-1, 1):
        build_dragon_wing(f"Wing_{sd}", sd, (sd * 0.96, -0.18, 4.16), m_wing, m_armor, m_horn, span=5.55, chord=2.76, lift=2.24, sweep=-1.46)
        build_dragon_leg(f"Hind_{sd}", sd, (sd * 0.98, 0.98, 2.15), (sd * 1.28, 0.62, 1.28), (sd * 1.20, 1.08, 0.56), (sd * 1.20, 0.72, 0.14), m_scale, m_horn, r_scale=1.14)
        build_dragon_leg(f"Fore_{sd}", sd, (sd * 1.08, -0.68, 3.45), (sd * 1.60, -1.14, 2.75), (sd * 1.48, -1.60, 2.38), (sd * 1.48, -1.88, 2.22), m_scale, m_horn, r_scale=0.90)

    add_tube("Tail", [(0, 1.98, 1.92), (0.28, 3.12, 1.58), (-0.18, 4.35, 1.48), (-0.36, 5.42, 1.90), (-0.16, 6.26, 2.56)], [0.60, 0.46, 0.32, 0.22, 0.14], m_scale, sides=14, ridge_top=0.14)
    for i, (pt, s) in enumerate(zip([(0, 0.25, 3.65), (0, 0.74, 3.30), (0, 1.22, 2.95)], [1.08, 0.98, 0.92])):
        add_blade(f"BackSpine_{i}", pt, 0.26 * s, 0.14 * s, 0.96 * s, m_armor, rot=(-46, 0, 0))
    for i, (pt, s) in enumerate(zip([(0.14, 2.55, 2.12), (0.04, 3.16, 1.96), (-0.08, 3.78, 1.88), (-0.28, 4.92, 2.02), (-0.20, 5.58, 2.24)], [0.80, 0.74, 0.66, 0.54, 0.44])):
        add_blade(f"TailSpine_{i}", pt, 0.26 * s, 0.14 * s, 0.94 * s, m_armor, rot=(-46, 0, 0))
    build_tail_spade("TailSpade", (-0.18, 6.18, 2.50), (-66, 0, 0), 1.32, m_armor, m_glow)
    export_monster(filename, tex_size=1024, ao_dist=0.72, norm_size=640)


def build_guardian_dragon():
    build_guardian_dragon_variant("guardian_dragon.glb", {
        "scale": "#2458ba", "scale_d": "#102454", "scale_e": "#6aa8ff",
        "dark": "#152b63", "dark_d": "#0a1430",
        "armor": "#eab63a", "armor_d": "#855e14", "armor_e": "#ffe994",
        "wing": "#1f58c4", "wing_d": "#0c1d4a", "wing_g": "#66e8ff",
        "horn": "#ebd07a", "horn_d": "#8f7634", "horn_e": "#fff7d1",
        "glow": "#7ef2ff", "emit": "#0ea5e9", "glow2": "#38bdf8", "emit2": "#0284c7",
    })


def build_guardian_dragon_red():
    build_guardian_dragon_variant("guardian_dragon_red.glb", {
        "scale": "#381c22", "scale_d": "#14090d", "scale_e": "#8f323c",
        "dark": "#1e0f14", "dark_d": "#0a0407",
        "armor": "#b32428", "armor_d": "#520d10", "armor_e": "#ff7a52",
        "wing": "#8c151b", "wing_d": "#260508", "wing_g": "#ff8f26",
        "horn": "#6e3d32", "horn_d": "#291410", "horn_e": "#c9866e",
        "glow": "#ffbf38", "emit": "#ff4500", "glow2": "#ff6a14", "emit2": "#ea580c",
    })


def build_void_leviathan():
    clear_scene()
    chitin = make_mat("VL_Chitin", "#45207a", "#170930", "#ab70fa", style="chitin", rough=0.42, metal=0.48)
    dark = make_mat("VL_Dark", "#2b164d", "#0b0518", "#9d5cff", style="void_scale", rough=0.44, metal=0.46, crack_hx="#d946ef")
    gold = make_mat("VL_Gold", "#e3ab40", "#785114", "#ffe996", style="bronze", rough=0.24, metal=0.88)
    hood_m = make_mat("VL_Hood", "#5e1fa8", "#18082b", "#f054ff", style="wing_mem", rough=0.44, metal=0.14, wing_glow="#ff6eff")
    glow = make_mat("VL_Glow", "#f054ff", emit="#c026d3", emit_s=4.6, rough=0.12)
    eye = make_mat("VL_Eye", "#ffeaff", emit="#f472b6", emit_s=4.8, rough=0.10)

    coil_pts, coil_rads = [], []
    for k in range(22):
        t = k / 21.0; ang = t * math.tau * 1.48 - 0.6; r = 2.45 - 0.85 * t; z = 0.42 + 0.88 * (t ** 1.35)
        coil_pts.append((math.cos(ang) * r, math.sin(ang) * r + 0.24, z))
        coil_rads.append(0.32 + 0.54 * (t ** 0.85))
    add_tube("BaseCoil", coil_pts, coil_rads, dark, sides=14, ridge_top=0.14, ring_bulge=0.0)
    for k in range(2, 20, 3):
        px, py, pz = coil_pts[k]
        add_blade(f"CoilFin_{k}", (px * 1.04, py * 1.04, pz + coil_rads[k] * 0.65), 0.24, 0.14, 0.78, glow if k % 2 == 0 else gold, rot=(-16, 0, math.degrees(math.atan2(py, px))))
        # Segmented raised chitin/gold collar bands wrapping snugly around the continuous coil!
        if k + 1 < len(coil_pts):
            tvec = (Vector(coil_pts[k + 1]) - Vector(coil_pts[k - 1])).normalized()
            q = tvec.to_track_quat("Z", "Y").to_euler("XYZ")
            deg = tuple(math.degrees(a) for a in q)
            add_torus(f"CoilBand_{k}", (px, py, pz), coil_rads[k] * 0.91, 0.062, gold if k % 6 == 2 else chitin, rot=deg, maj_seg=14, min_seg=6)

    add_tube("Torso", [(0, 0.95, 1.02), (0, 0.78, 2.30), (0, 0.16, 3.55), (0, -0.48, 4.72), (0, -0.98, 5.58)], [0.98, 0.88, 0.84, 0.72, 0.56], chitin, sides=12, ridge_top=0.16, ring_bulge=0.05)
    for bi, (by, bz, rad) in enumerate([(0.64, 2.25, 0.88), (0.28, 3.12, 0.84), (-0.18, 3.98, 0.76), (-0.58, 4.76, 0.64)]):
        add_rounded_arc(f"Belly_{bi}", (0, by, bz), rad * 0.94, 0.16, 48, 132, gold if bi % 2 == 0 else dark, rot=(90, 0, 0), segs=12)
        add_sphere(f"BellyGlow_{bi}", (0, by - rad * 0.94, bz + 0.12), (rad * 0.36, 0.08, 0.08), glow)

    for sd in (-1, 1):
        ribs = [
            [(sd * 0.56, -0.34, 3.45), (sd * 1.48, -0.20, 3.68), (sd * 1.92, 0.08, 3.88)],
            [(sd * 0.62, -0.28, 4.22), (sd * 1.78, -0.10, 4.54), (sd * 2.36, 0.18, 4.82)],
            [(sd * 0.60, -0.24, 5.02), (sd * 1.66, -0.06, 5.42), (sd * 2.08, 0.24, 5.84)],
        ]
        for ri, rpts in enumerate(ribs):
            add_tube(f"HoodRib_{sd}_{ri}", rpts, [0.14, 0.11, 0.04], dark if ri == 1 else gold, sides=10)
        bm = bmesh.new()
        rr = [[bm.verts.new(Vector(p)) for p in r] for r in ribs]
        rb = [[bm.verts.new(v.co + Vector((0, 0.06, 0))) for v in row] for row in rr]
        for ri in range(2):
            for ci in range(2):
                bm.faces.new((rr[ri][ci], rr[ri][ci + 1], rr[ri + 1][ci + 1], rr[ri + 1][ci]))
                bm.faces.new((rb[ri + 1][ci], rb[ri + 1][ci + 1], rb[ri][ci + 1], rb[ri][ci]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        hm = bpy.data.meshes.new(f"HoodMem_{sd}_M"); bm.to_mesh(hm); bm.free()
        for p in hm.polygons: p.use_smooth = True
        ho = bpy.data.objects.new(f"HoodMem_{sd}", hm); bpy.context.collection.objects.link(ho); ho.data.materials.append(hood_m)

    build_dragon_head("VLHead", (0.0, -1.28, 5.76), 0.0, -6.0, 1.32, dark, chitin, glow, eye, glow, horn_style="crown")
    for sd in (-1, 1):
        add_sphere(f"EyeM1_{sd}", (sd * 0.44, -1.66, 6.26), (0.065, 0.085, 0.055), eye)
        add_sphere(f"EyeM2_{sd}", (sd * 0.24, -1.84, 6.38), (0.055, 0.075, 0.048), eye)
        add_tube(f"EyeBrowVL_{sd}", [(sd * 0.14, -1.90, 6.46), (sd * 0.46, -1.72, 6.36), (sd * 0.62, -1.46, 6.22)], [0.065, 0.06, 0.04], gold, sides=8)
    for ci, ad in enumerate((-56, -28, 0, 28, 56)):
        a = math.radians(ad); ln = 2.22 if ci == 2 else (1.82 if ci in (1, 3) else 1.48)
        p0 = Vector((math.sin(a) * 0.42, -0.78, 6.08 + math.cos(a) * 0.34))
        add_tube(f"CrownSpike_{ci}", [p0, p0 + Vector((math.sin(a) * ln * 0.55, 0.28, math.cos(a) * ln * 0.58)), p0 + Vector((math.sin(a) * ln * 0.92, 0.86, math.cos(a) * ln * 0.96))], [0.16, 0.10, 0.025], glow if ci % 2 == 0 else gold, sides=10)

    for sd in (-1, 1):
        add_tube(f"Tendril_{sd}", [(sd * 1.92, 0.22, 1.08), (sd * 2.86, -0.22, 2.18), (sd * 3.16, -0.94, 3.32), (sd * 2.74, -1.58, 3.92)], [0.46, 0.36, 0.28, 0.34], dark, sides=12, ring_bulge=0.06)
        add_torus(f"TendrilBrace_{sd}", (sd * 2.94, -1.26, 3.62), 0.34, 0.065, gold, (38, 0, 0), maj_seg=20)
        cx, cy, cz = sd * 2.74, -1.68, 3.92
        add_organic_blob(f"ClawPalm_{sd}", (cx, cy, cz), (0.48, 0.54, 0.36), chitin, seed=80 + sd, subdiv=2, lump=0.10)
        add_sphere(f"ClawRune_{sd}", (cx, cy - 0.12, cz + 0.34), (0.18, 0.18, 0.22), glow)
        for fi, fx in enumerate((-0.34, -0.10, 0.14, 0.36)):
            add_blade(f"ClawFinger_{sd}_{fi}", (cx + fx * sd, cy - 0.24, cz - 0.02), 0.17, 0.12, 1.22, glow if fi in (1, 2) else chitin, rot=(106, sd * 8, fx * -24), sweep_y=0.18)

    orb_c = Vector((0.0, 0.55, 4.35))
    add_torus("OrbitRing", orb_c, 2.80, 0.085, gold, rot=(78, 14, 0), maj_seg=28, min_seg=6)
    add_torus("OrbitRingB", orb_c, 3.06, 0.05, glow, rot=(68, -22, 0), maj_seg=28, min_seg=6)
    orb_m = Euler((math.radians(78), math.radians(14), 0.0), "XYZ").to_matrix()
    for i, ang in enumerate((0, 90, 180, 270)):
        a = math.radians(ang)
        add_sphere(f"OrbitGem_{i}", orb_c + orb_m @ Vector((math.cos(a) * 2.80, math.sin(a) * 2.80, 0.0)), (0.16, 0.16, 0.24), glow)
    export_monster("void_leviathan.glb", tex_size=1024, ao_dist=0.72, norm_size=640)


# ---------------------------------------------------------------------------
# 12–16. AAA LANE MINIONS (Gilded Filigree, Crested Helms & Medic Pennant Rig!)
# ---------------------------------------------------------------------------
def build_minion_melee():
    clear_scene()
    cloth = make_mat("MM_Cloth", "#2861c7", "#142c5c", "#7cb2ff", style="cloth", rough=0.70, metal=0.08)
    steel = make_mat("MM_Steel", "#cbd5e1", "#68788f", "#f8fafc", style="bronze", rough=0.25, metal=0.84)
    gold = make_mat("MM_Gold", "#edb940", "#8a6016", "#fff2a6", style="bronze", rough=0.22, metal=0.90)
    dark = make_mat("MM_Dark", "#1d2230", "#0b0e17", "#485470", style="slate", rough=0.74, metal=0.20)
    eye = make_mat("MM_Eye", "#78f0ff", emit="#22d3ee", emit_s=4.6, rough=0.10)

    add_lathe("Cloak", [(0.60, 0.30), (0.50, 0.64), (0.38, 0.88), (0.48, 1.24), (0.34, 1.44)], 10, cloth, sx=1.06, sy=0.92)
    add_torus("HemTrim", (0, 0, 0.32), 0.58, 0.04, gold, maj_seg=12, min_seg=4, scale=(1.06, 0.92, 1.0))
    add_torus("Belt", (0, 0, 0.84), 0.40, 0.068, gold, maj_seg=12, min_seg=4)
    add_sphere("BeltBuckle", (0, -0.40, 0.84), (0.12, 0.08, 0.12), eye, seg=6, ring=4)
    add_sphere("ChestPlate", (0, -0.22, 1.12), (0.42, 0.24, 0.32), steel, seg=10, ring=6)
    add_torus("ChestTrim", (0, -0.34, 1.12), 0.26, 0.036, gold, (90, 0, 0), maj_seg=10, min_seg=4)
    for sd in (-1, 1):
        add_tube(f"Boot_{sd}", [(sd * 0.22, 0.0, 0.38), (sd * 0.22, -0.04, 0.06)], [0.165, 0.19], dark, sides=5)
        add_sphere(f"BootToe_{sd}", (sd * 0.22, -0.14, 0.08), (0.16, 0.20, 0.10), steel, seg=6, ring=4)
        add_sphere(f"Paul_{sd}", (sd * 0.52, 0.0, 1.24), (0.27, 0.27, 0.22), steel, seg=10, ring=6)
        add_torus(f"PaulTrim_{sd}", (sd * 0.54, 0.0, 1.12), 0.25, 0.048, gold, (0, sd * -16, 0), maj_seg=10, min_seg=4)
    add_lathe("Hood", [(0.42, 1.38), (0.44, 1.66), (0.32, 1.94), (0.14, 2.12)], 10, cloth, loc=(0, 0.02, 0), sx=0.98, sy=1.04)
    add_blade("HelmCrest", (0, -0.04, 1.98), 0.14, 0.10, 0.44, gold, rot=(-28, 0, 0), sweep_y=0.14, sides=5)
    add_blade("HoodPeak", (0, 0.10, 1.88), 0.42, 0.34, 0.56, cloth, rot=(-54, 0, 0), sweep_y=0.18, sides=5)
    add_sphere("FaceShadow", (0, -0.18, 1.62), (0.28, 0.24, 0.26), dark, seg=8, ring=5)
    add_tube("Visor", [(-0.15, -0.42, 1.66), (0, -0.46, 1.63), (0.15, -0.42, 1.66)], [0.040, 0.048, 0.040], eye, sides=5)

    ms_c = Vector((-0.72, -0.34, 0.92))
    ms_n = Euler((math.radians(8), 0.0, math.radians(-48)), "XYZ").to_matrix() @ Vector((0, -1, 0))
    add_tube("ShieldArm", [(-0.46, -0.02, 1.14), (-0.64, -0.22, 0.92)], [0.13, 0.11], steel, sides=5)
    add_rounded_shield("Shield", ms_c, 0.88, 1.26, 0.14, cloth, rot=(8, 0, -48), dome=0.14, segs=10, bevel_amt=0.0)
    add_curved_rim_shield("ShieldRim", ms_c + ms_n * 0.02, 0.88, 1.26, 0.068, gold, rot=(8, 0, -48), segs=10, sides=4)
    add_sphere("ShieldBoss", ms_c + ms_n * 0.16, (0.14, 0.08, 0.16), gold, rot=(8, 0, -48), seg=6, ring=4)
    add_sphere("ShieldGem", ms_c + ms_n * 0.22, (0.075, 0.06, 0.095), eye, rot=(8, 0, -48), seg=6, ring=4)

    add_tube("SwordArm", [(0.46, -0.02, 1.14), (0.64, -0.26, 0.92)], [0.13, 0.11], steel, sides=5)
    add_tube("SwordGuard", [(0.48, -0.38, 0.92), (0.80, -0.38, 0.92)], [0.055, 0.055], gold, sides=4)
    add_sphere("SwordPommel", (0.64, -0.32, 0.84), (0.07, 0.07, 0.07), gold, seg=6, ring=4)
    add_blade("SwordBlade", (0.64, -0.40, 0.94), 0.24, 0.08, 1.26, steel, rot=(46, 0, 0), sides=5)
    export_monster("minion_melee.glb", tex_size=512, ao_dist=0.42, norm_size=320)


def build_minion_caster():
    clear_scene()
    robe = make_mat("MC_Robe", "#2352b0", "#10244d", "#74aaff", style="cloth", rough=0.72, metal=0.06)
    mantle = make_mat("MC_Mantle", "#3b75db", "#1b3a78", "#94c4ff", style="cloth", rough=0.68, metal=0.08)
    trim = make_mat("MC_Trim", "#edb940", "#8a6016", "#fff2a6", style="bronze", rough=0.22, metal=0.90)
    dark = make_mat("MC_Dark", "#181d29", "#0a0d14", "#404b63", style="slate", rough=0.78, metal=0.14)
    wood = make_mat("MC_Wood", "#734828", "#331e0e", "#b57d4f", style="wood", rough=0.76, metal=0.04)
    gem = make_mat("MC_Gem", "#7cf4ff", emit="#06d6f2", emit_s=4.6, rough=0.10)

    add_lathe("Robe", [(0.62, 0.0), (0.50, 0.42), (0.34, 0.88), (0.46, 1.22), (0.30, 1.42)], 10, robe)
    add_torus("HemTrim", (0, 0, 0.06), 0.60, 0.04, trim, maj_seg=11, min_seg=4)
    add_torus("Belt", (0, 0, 0.86), 0.36, 0.065, trim, maj_seg=11, min_seg=4)
    add_lathe("Mantle", [(0.54, 1.10), (0.42, 1.32), (0.28, 1.44)], 10, mantle, cap_bot=False)
    add_torus("MantleTrim", (0, 0, 1.11), 0.53, 0.036, trim, maj_seg=11, min_seg=4)
    add_sphere("Clasp", (0, -0.38, 1.24), (0.10, 0.07, 0.10), gem, seg=6, ring=4)
    for sd in (-1, 1): add_sphere(f"Paul_{sd}", (sd * 0.46, 0.0, 1.24), (0.18, 0.22, 0.14), trim, seg=6, ring=4)
    add_sphere("Head", (0, -0.02, 1.56), (0.28, 0.28, 0.26), dark, seg=8, ring=5)
    add_tube("Eyes", [(-0.12, -0.29, 1.56), (0.12, -0.29, 1.56)], [0.042, 0.042], gem, sides=4)
    add_lathe("HatBrim", [(0.70, 1.72), (0.64, 1.78), (0.38, 1.84)], 14, robe, rot=(10, 0, 0))
    add_torus("HatBrimTrim", (0.0, -0.299, 1.694), 0.695, 0.032, trim, rot=(10, 0, 0), maj_seg=16, min_seg=4)
    add_torus("HatBand", (0, 0.02, 1.82), 0.37, 0.058, trim, rot=(10, 0, 0), maj_seg=11, min_seg=4)
    add_sphere("HatBuckle", (0, -0.35, 1.88), (0.10, 0.05, 0.10), gem, seg=6, ring=4)
    add_tube("HatCone", [(0, 0.04, 1.84), (0, 0.16, 2.28), (0, 0.42, 2.66)], [0.36, 0.20, 0.03], robe, sides=8)
    add_tube("Staff", [(0.60, -0.20, 0.06), (0.62, -0.26, 1.88)], [0.055, 0.048], wood, sides=4)
    add_rounded_arc("StaffCradle", (0.62, -0.26, 2.06), 0.24, 0.05, -200, 20, trim, segs=7, sides=4)
    add_torus("StaffHalo", (0.62, -0.26, 2.08), 0.30, 0.028, gem, (65, 22, 0), maj_seg=14, min_seg=4)
    add_crystal("StaffGem", (0.62, -0.26, 2.08), 0.16, 0.44, gem, sides=5)
    export_monster("minion_caster.glb", tex_size=512, ao_dist=0.40, norm_size=320)


def build_minion_cannon():
    clear_scene()
    oak = make_mat("MN_Wood", "#734626", "#301a0c", "#b87c49", style="wood", rough=0.74, metal=0.06)
    gold = make_mat("MN_Bronze", "#edb940", "#805814", "#fff2a0", style="bronze", rough=0.22, metal=0.90)
    iron = make_mat("MN_Iron", "#2b3d59", "#141a24", "#708bb5", style="slate", rough=0.30, metal=0.78)
    gem = make_mat("MN_Gem", "#70f2ff", emit="#0ea5e9", emit_s=4.6, rough=0.10)

    add_organic_blob("Chassis", (0, 0.08, 0.72), (0.76, 1.02, 0.28), oak, seed=4, subdiv=1, lump=0.04)
    add_rounded_shield("ProwShield", (0, -0.96, 0.80), 1.58, 0.92, 0.18, gold, rot=(-22, 0, 0), dome=0.16, segs=10, bevel_amt=0.0)
    add_curved_rim_shield("ProwRim", (0, -0.99, 0.80), 1.58, 0.92, 0.06, iron, rot=(-22, 0, 0), segs=10, sides=4)
    add_sphere("ProwJewel", (0, -1.16, 0.88), (0.14, 0.08, 0.18), gem, seg=6, ring=4)
    add_blade("ProwRam", (0, -1.04, 0.62), 0.48, 0.36, 0.70, iron, rot=(90, 0, 0), sides=5)
    for sd in (-1, 1):
        add_tube(f"SideRail_{sd}", [(sd * 0.72, 0.82, 0.98), (sd * 0.72, -0.78, 1.08)], [0.11, 0.10], gold, sides=4)
        add_tube(f"Arch_{sd}", [(sd * 0.68, 0.56, 0.94), (sd * 0.56, 0.16, 1.72), (0, -0.10, 1.98)], [0.09, 0.075, 0.065], iron, sides=4)
        add_rounded_arc(f"FenderF_{sd}", (sd * 0.88, -0.60, 0.48), 0.61, 0.068, 22, 158, gold, rot=(0, 0, 90), segs=6, sides=4)
        add_rounded_arc(f"FenderB_{sd}", (sd * 0.88, 0.60, 0.48), 0.61, 0.068, 22, 158, gold, rot=(0, 0, 90), segs=6, sides=4)
        add_tube(f"Vent_{sd}", [(sd * 0.36, -0.14, 1.28), (sd * 0.32, -0.84, 1.38)], [0.05, 0.045], gem, sides=4)
    add_lathe("Barrel", [(0.46, -0.78), (0.42, -0.20), (0.36, 0.40), (0.32, 0.96), (0.28, 1.24), (0.18, 1.18)], 10, iron, loc=(0, -0.14, 1.26), rot=(-82, 0, 0))
    add_torus("BarrelBand0", (0, 0.22, 1.22), 0.44, 0.075, gold, (82, 0, 0), maj_seg=10, min_seg=4)
    add_torus("BarrelBand1", (0, -0.34, 1.29), 0.37, 0.075, gold, (82, 0, 0), maj_seg=10, min_seg=4)
    add_torus("BarrelBand2", (0, -1.16, 1.40), 0.31, 0.075, gold, (82, 0, 0), maj_seg=10, min_seg=4)
    add_sphere("Core", (0, -1.10, 1.39), (0.20, 0.16, 0.20), gem, seg=6, ring=5)
    add_tube("TailBrace", [(0, 0.86, 0.86), (0, 1.08, 1.56)], [0.12, 0.09], iron, sides=4)
    add_torus("LanternCage0", (0, 1.08, 1.66), 0.24, 0.036, gold, maj_seg=8, min_seg=4)
    add_torus("LanternCage1", (0, 1.08, 1.98), 0.20, 0.036, gold, maj_seg=8, min_seg=4)
    add_crystal("Lantern", (0, 1.08, 1.82), 0.20, 0.50, gem, sides=5)
    for sx in (-0.88, 0.88):
        for sy in (-0.60, 0.60):
            add_spoked_wheel(f"W_{sx}_{sy}", (sx, sy, 0.48), 0.48, 0.20, oak, iron, gold)
    export_monster("minion_cannon.glb", tex_size=512, ao_dist=0.45, norm_size=288)


def build_minion_super():
    clear_scene()
    armor = make_mat("MS_Armor", "#235399", "#0e2242", "#72b0ff", style="slate", rough=0.30, metal=0.74)
    dark = make_mat("MS_Dark", "#16263d", "#09101c", "#42618c", style="slate", rough=0.40, metal=0.68)
    gold = make_mat("MS_Gold", "#f0bb3c", "#825b14", "#fff2a0", style="bronze", rough=0.22, metal=0.90)
    gem = make_mat("MS_Gem", "#7af4ff", emit="#22d3ee", emit_s=4.6, rough=0.10)

    add_lathe("Torso", [(0.52, 0.96), (0.68, 1.38), (0.82, 1.88), (0.68, 2.24)], 10, armor, sx=1.08, sy=0.74)
    add_torus("WaistTrim", (0, 0, 1.04), 0.58, 0.065, gold, maj_seg=10, min_seg=4, scale=(1.08, 0.78, 1.0))
    add_torus("CoreOut", (0, -0.56, 1.66), 0.46, 0.036, gem, (90, 0, 0), maj_seg=10, min_seg=4)
    add_torus("CoreTrim", (0, -0.58, 1.66), 0.36, 0.075, gold, (90, 0, 0), maj_seg=10, min_seg=4)
    add_sphere("Core", (0, -0.60, 1.66), (0.28, 0.16, 0.30), gem, seg=7, ring=5)
    add_organic_blob("Pelvis", (0, 0.0, 0.96), (0.58, 0.46, 0.28), dark, seed=6, subdiv=1, lump=0.06)
    add_lathe("Helm", [(0.42, 2.20), (0.42, 2.58), (0.30, 2.86), (0.12, 2.98)], 10, gold, loc=(0, -0.06, 0))
    add_tube("Visor", [(-0.22, -0.44, 2.54), (0, -0.48, 2.50), (0.22, -0.44, 2.54)], [0.04, 0.05, 0.04], gem, sides=4)
    add_blade("Crest", (0, 0.04, 2.80), 0.26, 0.14, 0.98, gem, rot=(-28, 0, 0), sweep_y=0.24, sides=5)
    add_torus("Halo", (0, 0.62, 2.28), 0.98, 0.075, gem, (78, 0, 0), maj_seg=18, min_seg=4)
    add_rounded_arc("HaloArch", (0, 0.64, 2.28), 1.12, 0.09, -12, 192, gold, segs=10, sides=5)
    for sd in (-1, 1):
        add_blade(f"HelmWing_{sd}", (sd * 0.38, -0.04, 2.66), 0.16, 0.08, 0.56, gold, rot=(-28, sd * 36, 0), sides=5)
        add_sphere(f"Paul_{sd}", (sd * 1.04, 0.0, 2.02), (0.54, 0.48, 0.42), gold, (0, sd * -16, 0), seg=8, ring=5)
        add_torus(f"PaulTrim_{sd}", (sd * 1.06, 0.0, 1.80), 0.46, 0.06, armor, (0, sd * -16, 0), maj_seg=10, min_seg=4)
        add_blade(f"PaulSpike_{sd}", (sd * 1.18, 0.06, 2.34), 0.22, 0.14, 0.58, armor, rot=(14, sd * 28, 0), sides=5)
        add_tube(f"Arm_{sd}", [(sd * 0.98, -0.04, 1.84), (sd * 1.18, -0.22, 1.18), (sd * 1.12, -0.34, 0.72)], [0.24, 0.22, 0.28], armor, sides=6)
        add_torus(f"ArmCuff_{sd}", (sd * 1.14, -0.30, 0.88), 0.255, 0.048, gold, (-15, 0, 0), maj_seg=10, min_seg=4)
        add_tube(f"Leg_{sd}", [(sd * 0.42, 0.0, 0.96), (sd * 0.44, 0.0, 0.46), (sd * 0.46, -0.04, 0.10)], [0.26, 0.24, 0.28], dark, sides=6)
    add_tube("HalberdShaft", [(1.14, -0.34, 0.14), (1.14, -0.48, 2.74)], [0.07, 0.06], gold, sides=4)
    add_torus("HalberdCollar", (1.14, -0.48, 2.66), 0.11, 0.04, gold, maj_seg=10, min_seg=4)
    add_blade("HalberdSpear", (1.14, -0.50, 2.78), 0.26, 0.10, 0.88, gem, rot=(-6, 0, 0), sides=5)
    add_blade("HalberdAxe", (1.20, -0.49, 2.54), 0.56, 0.10, 0.72, armor, rot=(0, 112, 0), sweep_y=0.14, sides=5)
    add_blade("HalberdBack", (1.08, -0.49, 2.54), 0.30, 0.08, 0.46, gold, rot=(0, -112, 0), sides=5)
    export_monster("minion_super.glb", tex_size=512, ao_dist=0.50, norm_size=288)


def build_minion_medic():
    """v=87 ULTRA-LEAN Sanctuary Banner-Medic Trooper: forged-brass Lantern Core Cage + Billowing Waving Pennant!"""
    clear_scene()
    robe = make_mat("MD_Robe", "#1f8c66", "#0d3d2e", "#76f0b9", style="cloth", rough=0.68, metal=0.06)
    ivory = make_mat("MD_Ivory", "#d8cab0", "#7d715c", "#f7eed8", style="cloth", rough=0.74, metal=0.04)
    gold = make_mat("MD_Gold", "#edb940", "#7d5812", "#fff2a0", style="bronze", rough=0.22, metal=0.90)
    copper = make_mat("MD_Copper", "#c9763a", "#5e3112", "#fab275", style="bronze", rough=0.28, metal=0.84)
    dark = make_mat("MD_Dark", "#182422", "#0a1110", "#3a544e", style="slate", rough=0.74, metal=0.18)
    heal = make_mat("MD_Heal", "#5cff9e", emit="#10e56d", emit_s=4.8, rough=0.10)

    add_lathe("Robe", [(0.58, 0.0), (0.48, 0.48), (0.32, 0.96), (0.44, 1.38), (0.30, 1.60)], 10, robe, sx=1.02, sy=0.94)
    add_torus("HemTrim", (0, 0, 0.06), 0.56, 0.036, gold, maj_seg=11, min_seg=4)
    add_lathe("Mantle", [(0.52, 1.24), (0.42, 1.48), (0.28, 1.62)], 10, ivory, cap_bot=False)
    add_torus("MantleTrim", (0, 0, 1.25), 0.51, 0.036, gold, maj_seg=11, min_seg=4)
    add_torus("Belt", (0, 0, 0.96), 0.34, 0.065, gold, maj_seg=11, min_seg=4)
    add_sphere("ApronTrim", (0, -0.34, 0.56), (0.18, 0.08, 0.36), ivory, seg=6, ring=4)
    add_sphere("ChestSigil", (0, -0.40, 1.36), (0.14, 0.08, 0.14), heal, seg=6, ring=4)
    for sd in (-1, 1): add_sphere(f"Paul_{sd}", (sd * 0.46, 0.0, 1.42), (0.21, 0.23, 0.16), gold, seg=6, ring=4)
    add_lathe("Hood", [(0.38, 1.56), (0.40, 1.82), (0.30, 2.08), (0.12, 2.24)], 10, ivory, loc=(0, 0.02, 0))
    add_torus("HoodTrim", (0, -0.06, 1.80), 0.34, 0.032, gold, rot=(78, 0, 0), maj_seg=11, min_seg=4)
    add_blade("HoodCrest", (0, -0.02, 2.12), 0.12, 0.08, 0.32, gold, rot=(-28, 0, 0), sides=5)
    add_blade("HoodPeak", (0, 0.12, 2.06), 0.36, 0.28, 0.46, ivory, rot=(-52, 0, 0), sweep_y=0.14, sides=5)
    add_sphere("FaceShadow", (0, -0.18, 1.78), (0.24, 0.22, 0.24), dark, seg=8, ring=5)
    add_tube("Eyes", [(-0.11, -0.38, 1.82), (0.11, -0.38, 1.82)], [0.042, 0.042], heal, sides=4)

    # Forged-brass EMERALD LANTERN CORE CAGE backpack (4 curved bars + crown caps + twin glass vials!)
    add_lathe("BackpackBase", [(0.32, 0.88), (0.38, 1.02), (0.34, 1.08)], 8, copper, loc=(0, 0.50, 0))
    add_lathe("BackpackCrown", [(0.34, 1.50), (0.30, 1.62), (0.16, 1.70), (0.04, 1.78)], 8, gold, loc=(0, 0.50, 0))
    add_sphere("BackpackGlass", (0, 0.52, 1.29), (0.24, 0.24, 0.28), heal, seg=8, ring=5)
    add_torus("CageRingMid", (0, 0.52, 1.29), 0.30, 0.032, gold, maj_seg=10, min_seg=4)
    for bi in range(4):
        a = math.radians(45 + bi * 90)
        ca, sa = math.cos(a), math.sin(a)
        add_tube(f"CageBar_{bi}", [
            (ca * 0.29, 0.52 + sa * 0.29, 1.04),
            (ca * 0.33, 0.52 + sa * 0.33, 1.29),
            (ca * 0.29, 0.52 + sa * 0.29, 1.54),
        ], [0.030, 0.032, 0.030], gold, sides=4)
    for sd in (-1, 1):
        add_lathe(f"BackpackTank_{sd}", [(0.10, 1.00), (0.11, 1.38), (0.04, 1.48)], 6, gold, loc=(sd * 0.38, 0.44, 0))
        add_tube(f"Strap_{sd}", [(sd * 0.26, 0.34, 1.48), (sd * 0.24, -0.22, 1.44), (sd * 0.22, -0.30, 1.06)], [0.045, 0.04, 0.04], copper, sides=4)

    # Tall Healing Cross Banner Staff + Tasseled Crossbar + Multi-Ripple Billowing Pennant (`BannerFlag` bone!)
    add_tube("BannerStaff", [(0.62, -0.18, 0.04), (0.64, -0.20, 3.16)], [0.056, 0.048], gold, sides=4)
    add_tube("BannerCrossbar", [(0.22, -0.20, 2.74), (1.06, -0.20, 2.74)], [0.042, 0.042], gold, sides=4)
    add_sphere("CrossbarTipL", (0.20, -0.20, 2.74), (0.068, 0.068, 0.068), gold, seg=6, ring=4)
    add_sphere("CrossbarTipR", (1.08, -0.20, 2.74), (0.068, 0.068, 0.068), gold, seg=6, ring=4)
    add_billowing_pennant("FlagCloth", (0.64, -0.16, 2.72), 0.72, 1.04, robe, gold, heal)
    add_torus("WreathRingOut", (0.64, -0.20, 3.40), 0.40, 0.026, heal, (90, 0, 0), maj_seg=11, min_seg=4)
    add_torus("WreathRing", (0.64, -0.20, 3.40), 0.33, 0.058, gold, (90, 0, 0), maj_seg=11, min_seg=4)
    add_tube("CrossV", [(0.64, -0.20, 3.10), (0.64, -0.20, 3.70)], [0.078, 0.078], heal, sides=4)
    add_tube("CrossH", [(0.34, -0.20, 3.40), (0.94, -0.20, 3.40)], [0.078, 0.078], heal, sides=4)
    export_monster("minion_medic.glb", tex_size=512, ao_dist=0.42, norm_size=288)


# ---------------------------------------------------------------------------
# BLENDER_EEVEE STUDIO SHEETS (v83_monsters, v83_dragons, v83_minions!)
# ---------------------------------------------------------------------------
def _setup_eevee(scene, rx, ry):
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = rx; scene.render.resolution_y = ry
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.08
    if hasattr(scene.eevee, "taa_render_samples"): scene.eevee.taa_render_samples = 24
    world = bpy.data.worlds.new("SW"); world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg: bg.inputs["Color"].default_value = (0.10, 0.14, 0.21, 1.0); bg.inputs["Strength"].default_value = 0.80
    scene.world = world

    def lt(name, kind, loc, energy, color, size=8.0):
        ld = bpy.data.lights.new(name, type=kind); ld.energy = energy; ld.color = color
        if kind == "AREA": ld.size = size
        elif kind == "SUN": ld.angle = math.radians(6.0)
        lo = bpy.data.objects.new(name, ld); scene.collection.objects.link(lo)
        lo.location = Vector(loc); lo.rotation_euler = (Vector((0, 0, 0)) - lo.location).to_track_quat("-Z", "Y").to_euler()
    lt("Key", "SUN", (12, -16, 18), 3.6, (1.0, 0.94, 0.85))
    lt("Fill", "AREA", (-16, -12, 12), 1650.0, (0.64, 0.82, 1.0), size=14.0)
    lt("Rim", "AREA", (2, 18, 12), 2300.0, (0.62, 0.90, 1.0), size=12.0)


def _render_one_view(fname, cell_w, cell_h, pitch_deg, yaw_deg, tag, pose_walk=False, is_dragon=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene; _setup_eevee(scene, cell_w, cell_h)
    before, before_a = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT_DIR, fname))
    added = [o for o in bpy.data.objects if o not in before]
    added_a = [a for a in bpy.data.actions if a not in before_a]
    arm = next((o for o in added if o.type == "ARMATURE"), None)
    if arm and pose_walk and "leviathan" not in fname:
        act = next((a for a in added_a if a.name.startswith("Walk")), None)
        if act:
            arm.animation_data_create(); arm.animation_data.action = act
            if hasattr(arm.animation_data, "action_slot") and hasattr(act, "slots") and len(act.slots) > 0:
                arm.animation_data.action_slot = act.slots[0]
            scene.frame_set(6); bpy.context.view_layer.update()
    meshes = [o for o in added if o.type == "MESH"]
    xs = [(m.matrix_world @ Vector(co)).x for m in meshes for co in m.bound_box]
    ys = [(m.matrix_world @ Vector(co)).y for m in meshes for co in m.bound_box]
    zs = [(m.matrix_world @ Vector(co)).z for m in meshes for co in m.bound_box]
    cx, cy, cz = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, (min(zs) + max(zs)) * 0.5
    span = max(max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs))
    rad = max(0.9, span * 0.56)

    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=rad * 1.15, depth=0.06, location=(cx, cy, min(zs) - 0.03))
    disc = bpy.context.active_object; fm = bpy.data.materials.new("DM"); fm.use_nodes = True
    fb = fm.node_tree.nodes.get("Principled BSDF")
    fb.inputs["Base Color"].default_value = (0.18, 0.22, 0.29, 1.0); fb.inputs["Roughness"].default_value = 0.86
    disc.data.materials.append(fm)

    p, y = math.radians(pitch_deg), math.radians(yaw_deg)
    dist = rad * (3.10 if is_dragon else 2.85)
    loc = Vector((cx + math.sin(y) * math.cos(p) * dist, cy - math.cos(y) * math.cos(p) * dist, cz + math.sin(p) * dist))
    cd = bpy.data.cameras.new("C"); cd.lens = 42; cam = bpy.data.objects.new("C", cd)
    scene.collection.objects.link(cam); cam.location = loc
    cam.rotation_euler = (Vector((cx, cy, cz)) - loc).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam; tp = os.path.join(SCRATCH_DIR, f"_v83_{tag}.png")
    scene.render.filepath = tp; bpy.ops.render.render(write_still=True)
    return tp


def _stitch_sheet(panels, cols, rows, cell_w, cell_h, out_path):
    gap = 4; w_tot = cols * cell_w + (cols - 1) * gap; h_tot = rows * cell_h + (rows - 1) * gap
    canvas = np.ones((h_tot, w_tot, 4), dtype=np.float32) * np.array([0.07, 0.10, 0.14, 1.0], dtype=np.float32)
    for r, c, tp in panels:
        im = bpy.data.images.load(tp)
        arr = np.array(im.pixels[:], dtype=np.float32).reshape((cell_h, cell_w, 4))
        bpy.data.images.remove(im)
        y0 = (rows - 1 - r) * (cell_h + gap); x0 = c * (cell_w + gap)
        canvas[y0:y0 + cell_h, x0:x0 + cell_w, :] = arr
        if os.path.exists(tp): os.remove(tp)
    out_im = bpy.data.images.new("S", width=w_tot, height=h_tot, alpha=False)
    out_im.pixels.foreach_set(canvas.ravel()); out_im.filepath_raw = out_path; out_im.file_format = "PNG"; out_im.save()
    bpy.data.images.remove(out_im)
    print(f"[SHEET v94] {out_path} ({w_tot}x{h_tot})")


if __name__ == "__main__":
    all_builders = [
        ("blue_buff.glb", build_blue_buff), ("red_buff.glb", build_red_buff),
        ("wolf.glb", build_wolf), ("raptor.glb", build_raptor),
        ("krug.glb", build_krug), ("toad.glb", build_toad),
        ("stag.glb", build_stag), ("beetle.glb", build_beetle),
        ("ancient_wyrm.glb", build_ancient_wyrm),
        ("guardian_dragon.glb", build_guardian_dragon),
        ("guardian_dragon_red.glb", build_guardian_dragon_red),
        ("void_leviathan.glb", build_void_leviathan),
        ("minion_melee.glb", build_minion_melee), ("minion_caster.glb", build_minion_caster),
        ("minion_cannon.glb", build_minion_cannon), ("minion_super.glb", build_minion_super),
        ("minion_medic.glb", build_minion_medic),
    ]
    for _, fn in all_builders: fn()

    # 1. All 9 jungle monsters & bosses in 3x3 paired tiles [3/4 | 55°]!
    monsters9 = ["blue_buff.glb", "red_buff.glb", "krug.glb", "wolf.glb", "stag.glb", "raptor.glb", "toad.glb", "beetle.glb", "void_leviathan.glb"]
    mp = []
    for idx, fn in enumerate(monsters9):
        r, c = idx // 3, (idx % 3) * 2
        mp.append((r, c, _render_one_view(fn, 360, 360, 18, 32, f"m34_{idx}")))
        mp.append((r, c + 1, _render_one_view(fn, 360, 360, 55, 24, f"m55_{idx}")))
    _stitch_sheet(mp, 6, 3, 360, 360, MONSTERS_SHEET)

    # 2. Dragons & Bosses (4x2: row 1 3/4 Walk f6, row 2 55° Walk f6)
    dragons = ["ancient_wyrm.glb", "guardian_dragon.glb", "guardian_dragon_red.glb", "void_leviathan.glb"]
    dp = []
    for idx, fn in enumerate(dragons):
        y34 = 32 if idx % 2 == 0 else -32; y55 = 24 if idx % 2 == 0 else -24
        dp.append((0, idx, _render_one_view(fn, 520, 420, 18, y34, f"d34_{idx}", pose_walk=True, is_dragon=True)))
        dp.append((1, idx, _render_one_view(fn, 520, 420, 55, y55, f"d55_{idx}", pose_walk=True, is_dragon=True)))
    _stitch_sheet(dp, 4, 2, 520, 420, DRAGONS_SHEET)

    # 3. All 5 Lane Minions (incl. upgraded Banner-Medic!) 5x2
    minions = ["minion_melee.glb", "minion_caster.glb", "minion_cannon.glb", "minion_super.glb", "minion_medic.glb"]
    np_list = []
    for idx, fn in enumerate(minions):
        np_list.append((0, idx, _render_one_view(fn, 420, 460, 18, 32 if idx < 4 else 148, f"n34_{idx}")))
        np_list.append((1, idx, _render_one_view(fn, 420, 460, 55, 24 if idx < 4 else 148, f"n55_{idx}")))
    _stitch_sheet(np_list, 5, 2, 420, 460, MINIONS_SHEET)
    print("[DONE v94] All 17 AAA monsters, dragons & minions built, normal-mapped, synced & rendered!")
