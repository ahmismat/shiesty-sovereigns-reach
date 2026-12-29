"""
v=83 Modern AAA Art Direction Pass — Ancient Golem Lane Guardian (BotW x Deadlock x LoL)
Enhances the graceful curved BotW Guardian silhouette with:
  - Physical 3D weathered stone relief carvings (fluted dais pilasters, recessed rune tablets,
    buttress clamp straps, chest chevron vents, embossed Sheikah eye-sigil shield rings,
    siege-cannon side energy flutes & bronze stabilizer fins)
  - Gilded bronze layered shoulder armor (limestone dome + bronze crest ridge + rivet bosses
    + flared filigree guard rim + twin sweeping shoulder wing-spurs)
  - Glowing Sheikah cyan rune inlays throughout pedestal, torso, shield, helm & cannon
  - Shared 1024x1024 Cycles CUDA hand-painted Base Color atlas (warm-top/cool-trough shading,
    deep cool-slate AO, stone weathering, antique verdigris bronze, natural olive moss)
    + PACKED 1024x1024 Tangent-Space NORMAL RELIEF MAP for true dynamic lighting in Three.js & UE5!

STRICT CONTRACT preserved for renderer3d.js:2259-2262 (verified!):
  - GolemPedestal  (origin (0, 0, 0), parent=None)
  - GolemTorso     (origin (0, 0, 3.0), parent=None, facing -Y)
  - GolemHead      (origin (0, -0.10, 6.6), parent=GolemTorso)
  - GolemArmL      (origin (-2.7, 0, 5.4), parent=GolemTorso)
  - GolemArmR      (origin (2.7, 0, 5.4), parent=GolemTorso)
  - Exported with export_apply=False

Renders 3-panel BLENDER_EEVEE studio sheet:
  C:\\...\\scratch\\v83_golem_eevee.png (3/4 Hero | 55° Top-Down | Shield/Side 3/4)
"""

import os
import math
import shutil
import random
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

WEB_OUT = r"C:\Users\ahmis\.gemini\antigravity\scratch\inkbrawl-moba\public\models\botw_env"
UE5_OUT = r"C:\Users\ahmis\Documents\Unreal Projects\InkBrawlUE5\Content\Models\BotWEnv"
SCRATCH_DIR = r"C:\Users\ahmis\.gemini\antigravity\brain\c44c44f8-ae52-44d7-8ed8-7df8afa2064b\scratch"
RENDER_OUT = os.path.join(SCRATCH_DIR, "v94_golem_eevee.png")
os.makedirs(WEB_OUT, exist_ok=True)
os.makedirs(UE5_OUT, exist_ok=True)
os.makedirs(SCRATCH_DIR, exist_ok=True)

MAT_DEFS = {}


def hex_rgba(h, a=1.0):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), a)


def make_mat(name, hx, dark_hx=None, edge_hx=None, style="stone", rough=0.76, metal=0.06, emit=None, emit_s=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = hex_rgba(hx)
        m.diffuse_color = hex_rgba(hx)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if emit and emit_s > 0:
            bsdf.inputs["Emission Color"].default_value = hex_rgba(emit)
            bsdf.inputs["Emission Strength"].default_value = emit_s
    MAT_DEFS[name] = {
        "base": hx, "dark": dark_hx or hx, "edge": edge_hx or hx,
        "style": style, "rough": rough, "metal": metal, "emit": emit, "emit_s": emit_s,
    }
    return m


def _is_emissive_mat(m):
    if not m:
        return False
    info = MAT_DEFS.get(m.name)
    if info and info["emit_s"] > 0.25:
        return True
    if m.use_nodes:
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf and bsdf.inputs.get("Emission Strength") and bsdf.inputs["Emission Strength"].default_value > 0.25:
            return True
    return False


def _finish_mesh(bm, name, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel_amt=0.0, subsurf=0, smooth_shade=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_amt > 0.0 and len(bm.edges) > 0:
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(32.0)]
        if sharp:
            bmesh.ops.bevel(bm, geom=sharp, offset=bevel_amt, segments=1, affect="EDGES", clamp_overlap=True, profile=0.6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_M")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = smooth_shade
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    obj.data.materials.append(mat)
    if subsurf > 0:
        mod = obj.modifiers.new("Sub", "SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        for p in obj.data.polygons:
            p.use_smooth = smooth_shade
    return obj


def add_smooth_sphere(name, loc, scale, mat, rot=(0, 0, 0), seg=12, ring=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1.0, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def add_smooth_lathe(name, profile_rz, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), sx=1.0, sy=1.0, subsurf=0, cap_bot=True, cap_top=True):
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        rr = max(0.004, r)
        rings.append([bm.verts.new((math.cos(i / segs * math.tau) * rr * sx, math.sin(i / segs * math.tau) * rr * sy, z)) for i in range(segs)])
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(segs):
            i2 = (i + 1) % segs
            bm.faces.new((r0[i], r0[i2], r1[i2], r1[i]))
    if cap_bot: bm.faces.new(list(reversed(rings[0])))
    if cap_top: bm.faces.new(rings[-1])
    return _finish_mesh(bm, name, mat, loc, rot, subsurf=subsurf, smooth_shade=True)


def add_torus(name, loc, maj_r, min_r, mat, rot=(0, 0, 0), maj_seg=22, min_seg=7, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=maj_seg, minor_segments=min_seg,
        major_radius=maj_r, minor_radius=min_r, location=loc
    )
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.rotation_euler = Euler(tuple(math.radians(a) for a in rot), "XYZ")
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def add_smooth_tube(name, pts, rads, mat, sides=8, sx=1.0, sy=1.0, cap_start=True, cap_end=True):
    bm = bmesh.new()
    rings = []
    n = len(pts)
    for i, (pt, rad) in enumerate(zip(pts, rads)):
        p = Vector(pt)
        if i == 0: t = (Vector(pts[1]) - p).normalized()
        elif i == n - 1: t = (p - Vector(pts[i - 1])).normalized()
        else: t = (Vector(pts[i + 1]) - Vector(pts[i - 1])).normalized()
        ref = Vector((0, 0, 1)) if abs(t.z) < 0.85 else Vector((1, 0, 0))
        bn = t.cross(ref).normalized(); nm = bn.cross(t).normalized()
        rings.append([bm.verts.new(p + bn * (math.cos(s / sides * math.tau) * rad * sx) + nm * (math.sin(s / sides * math.tau) * rad * sy)) for s in range(sides)])
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for s in range(sides):
            s2 = (s + 1) % sides
            bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    if cap_start: bm.faces.new(list(reversed(rings[0])))
    if cap_end: bm.faces.new(rings[-1])
    return _finish_mesh(bm, name, mat, smooth_shade=True)


def add_relief_block(name, loc, size, mat, rot=(0, 0, 0), bevel=0.04):
    """Smoothly beveled carved stone relief tablet / pilaster / trim bar."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    return _finish_mesh(bm, name, mat, loc, rot, bevel_amt=bevel, smooth_shade=True)


def add_rounded_shield(name, loc, w, h, thick, mat, rot=(0, 0, 0), dome=0.22):
    bm = bmesh.new()
    segs = 18
    outline = []
    for i in range(segs):
        t = (i / segs) * math.tau
        sx, sy = math.sin(t), math.cos(t)
        wm = (1.0 - 0.30 * ((-sy) ** 1.3)) if sy < 0 else (1.0 + 0.08 * math.sin(sy * math.pi))
        z = sy * h * (0.56 if sy < 0 else 0.48)
        outline.append((sx * w * 0.5 * wm, z))
    hy = thick * 0.5
    vf_out = [bm.verts.new((x, -hy, z)) for x, z in outline]
    vb_out = [bm.verts.new((x, hy, z)) for x, z in outline]
    vf_mid = [bm.verts.new((x * 0.56, -hy - dome * 0.72, z * 0.56)) for x, z in outline]
    vb_mid = [bm.verts.new((x * 0.56, hy + dome * 0.25, z * 0.56)) for x, z in outline]
    cf = bm.verts.new((0.0, -hy - dome, h * 0.04))
    cb = bm.verts.new((0.0, hy + dome * 0.35, h * 0.04))
    for i in range(segs):
        i2 = (i + 1) % segs
        bm.faces.new((vf_out[i], vf_out[i2], vf_mid[i2], vf_mid[i]))
        bm.faces.new((vf_mid[i], vf_mid[i2], cf))
        bm.faces.new((vb_out[i2], vb_out[i], vb_mid[i], vb_mid[i2]))
        bm.faces.new((vb_mid[i2], vb_mid[i], cb))
        bm.faces.new((vf_out[i], vb_out[i], vb_out[i2], vf_out[i2]))
    return _finish_mesh(bm, name, mat, loc, rot, bevel_amt=0.025, smooth_shade=True)


def add_curved_rim_shield(name, loc, w, h, tube_r, mat, rot=(0, 0, 0)):
    segs = 18; pts = []
    for i in range(segs):
        t = (i / segs) * math.tau
        sx, sy = math.sin(t), math.cos(t)
        wm = (1.0 - 0.30 * ((-sy) ** 1.3)) if sy < 0 else (1.0 + 0.08 * math.sin(sy * math.pi))
        z = sy * h * (0.56 if sy < 0 else 0.48)
        pts.append((sx * w * 0.5 * wm, 0.0, z))
    bm = bmesh.new(); rings = []; sides = 6
    for i in range(segs):
        p = Vector(pts[i])
        tvec = (Vector(pts[(i + 1) % segs]) - Vector(pts[i - 1])).normalized()
        bn = Vector((0, 1, 0)); nm = bn.cross(tvec).normalized()
        rings.append([bm.verts.new(p + (bn * math.cos(s / sides * math.tau) + nm * math.sin(s / sides * math.tau)) * tube_r) for s in range(sides)])
    for i in range(segs):
        r0, r1 = rings[i], rings[(i + 1) % segs]
        for s in range(sides):
            s2 = (s + 1) % sides
            bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    return _finish_mesh(bm, name, mat, loc, rot, smooth_shade=True)


def add_moss_cushion(name, loc, scale, mat, seed=0, rot=(0, 0, 0)):
    rng = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    for v in bm.verts:
        p = v.co
        # Tighter bumpy creeping moss tufts with flattened rim edges
        bump = 1.0 + 0.24 * math.sin(p.x * 6.3 + seed * 1.7) * math.cos(p.y * 5.8 - seed * 0.9) + rng.uniform(-0.07, 0.07)
        radial_d = math.hypot(p.x, p.y)
        edge_tuck = max(0.18, 1.0 - max(0.0, radial_d - 0.55) * 1.25)
        nz = (p.z * 0.34 * edge_tuck) if p.z > -0.1 else -0.10
        v.co = Vector((p.x * scale[0] * bump, p.y * scale[1] * bump, nz * scale[2]))
    return _finish_mesh(bm, name, mat, loc, rot, smooth_shade=True)


def add_smooth_pauldron(name, side, loc, mat, scale=(1.0, 1.0, 1.0), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=1.0)
    for v in bm.verts:
        p = v.co.copy()
        if p.z < -0.22:
            p.z = -0.22 + (p.z + 0.22) * 0.18
        flare = 1.0 + max(0.0, -p.z) * 0.22
        v.co = Vector((p.x * scale[0] * flare, p.y * scale[1] * flare, p.z * scale[2]))
    return _finish_mesh(bm, name, mat, loc, rot, smooth_shade=True)


def add_smooth_buttress(name, ca, sa, mat):
    bm = bmesh.new()
    radial = Vector((ca, sa, 0.0))
    tang = Vector((-sa, ca, 0.0))
    slices = [
        (2.38, 1.38, 0.36, 0.44),
        (2.04, 1.92, 0.31, 0.37),
        (1.68, 2.46, 0.23, 0.29),
        (1.38, 2.76, 0.12, 0.14),
    ]
    rings = []
    for r_c, z, w_t, r_d in slices:
        ctr = radial * r_c + Vector((0, 0, z))
        rings.append([bm.verts.new(ctr + tang * (math.cos(s / 8 * math.tau) * w_t) + radial * (math.sin(s / 8 * math.tau) * r_d)) for s in range(8)])
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for s in range(8):
            s2 = (s + 1) % 8
            bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    return _finish_mesh(bm, name, mat, smooth_shade=True)


def join_parts(parts, name, pivot_world):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(parts) > 1: bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    pv = Vector(pivot_world)
    for v in obj.data.vertices: v.co -= pv
    obj.location = pv
    obj.data.update()
    for p in obj.data.polygons: p.use_smooth = True
    return obj


# ---------------------------------------------------------------------------
# Cycles CUDA 1024x1024 Hand-Painted Base Color + Tangent-Space NORMAL Relief Bake
# ---------------------------------------------------------------------------
def _configure_cycles(scene, samples=8):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 2
    try:
        cp = bpy.context.preferences.addons["cycles"].preferences
        cp.compute_device_type = "CUDA"
        cp.refresh_devices()
        any_cuda = False
        for d in cp.devices:
            d.use = (d.type == "CUDA")
            any_cuda = any_cuda or d.use
        if any_cuda:
            scene.cycles.device = "GPU"
            print("[BAKE] Cycles GPU CUDA enabled")
            return
    except Exception as e:
        print(f"[BAKE] CUDA fallback CPU: {e}")
    scene.cycles.device = "CPU"


def _build_painterly_emit_mat(src_mat, z_min, z_max, ao_dist=0.78):
    info = MAT_DEFS[src_mat.name]
    style = info["style"]
    base, dark, edge = hex_rgba(info["base"]), hex_rgba(info["dark"]), hex_rgba(info["edge"])
    nt = src_mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    sep_pos = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geom.outputs["Position"], sep_pos.inputs["Vector"])
    sep_nrm = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geom.outputs["Normal"], sep_nrm.inputs["Vector"])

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
        nt.links.new(val, mr.inputs["Value"])
        return mr.outputs["Result"]

    n_macro = nt.nodes.new("ShaderNodeTexNoise")
    n_macro.inputs["Scale"].default_value = 1.4 if style in ("stone", "granite", "slate") else 2.6
    n_macro.inputs["Detail"].default_value = 6.0; n_macro.inputs["Roughness"].default_value = 0.64; n_macro.inputs["Distortion"].default_value = 0.50
    nt.links.new(geom.outputs["Position"], n_macro.inputs["Vector"])

    n_dab = nt.nodes.new("ShaderNodeTexVoronoi"); n_dab.feature = "F1"
    n_dab.inputs["Scale"].default_value = 3.0 if style in ("stone", "granite") else 4.4
    nt.links.new(geom.outputs["Position"], n_dab.inputs["Vector"])
    col = mix_rgba(mix_rgba(dark, base, n_macro.outputs["Fac"]), edge, map_r(n_dab.outputs["Distance"], 0.0, 0.85, 0.24, 0.0))

    if style in ("stone", "granite", "slate"):
        # Organic carved stone masonry cracks + subtle horizontal ashlar weathering!
        wmix = nt.nodes.new("ShaderNodeMix"); wmix.data_type = "VECTOR"; wmix.inputs[0].default_value = 0.16
        nt.links.new(geom.outputs["Position"], wmix.inputs[4]); nt.links.new(n_macro.outputs["Color"], wmix.inputs[5])
        vor_e = nt.nodes.new("ShaderNodeTexVoronoi"); vor_e.feature = "DISTANCE_TO_EDGE"
        vor_e.inputs["Scale"].default_value = 1.8 if style == "stone" else 2.4
        nt.links.new(wmix.outputs[1], vor_e.inputs["Vector"])
        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].position = 0.012; cr.color_ramp.elements[0].color = (0.62, 0.62, 0.62, 1)
        cr.color_ramp.elements[1].position = 0.068; cr.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(vor_e.outputs["Distance"], cr.inputs["Fac"])
        col = mix_rgba(col, hex_rgba("#3b342b") if style != "slate" else hex_rgba("#0c121e"), cr.outputs["Color"])
        # Carved ashlar horizontal bands
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "Z"
        wv.inputs["Scale"].default_value = 1.5; wv.inputs["Distortion"].default_value = 0.8
        nt.links.new(geom.outputs["Position"], wv.inputs["Vector"])
        wr = nt.nodes.new("ShaderNodeValToRGB")
        wr.color_ramp.elements[0].position = 0.0; wr.color_ramp.elements[0].color = (0.36, 0.36, 0.36, 1)
        wr.color_ramp.elements[1].position = 0.12; wr.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(wv.outputs["Fac"], wr.inputs["Fac"])
        col = mix_rgba(col, hex_rgba("#2f2a24"), wr.outputs["Color"])
        if style == "stone":
            mm = nt.nodes.new("ShaderNodeMath"); mm.operation = "MULTIPLY"
            nt.links.new(map_r(sep_nrm.outputs["Z"], 0.48, 0.88, 0.0, 0.68), mm.inputs[0])
            nt.links.new(n_macro.outputs["Fac"], mm.inputs[1])
            col = mix_rgba(col, hex_rgba("#2f5420"), mm.outputs["Value"])
            # Grounded damp moss-wash creeping up lower sanctuary dais crevices!
            damp_f = nt.nodes.new("ShaderNodeMath"); damp_f.operation = "MULTIPLY"
            nt.links.new(map_r(sep_pos.outputs["Z"], z_min, z_min + 3.4, 0.44, 0.0), damp_f.inputs[0])
            nt.links.new(n_macro.outputs["Fac"], damp_f.inputs[1])
            col = mix_rgba(col, hex_rgba("#1b3019"), damp_f.outputs["Value"])
    elif style == "bronze":
        col = mix_rgba(col, hex_rgba("#185a5a"), map_r(n_macro.outputs["Fac"], 0.22, 0.56, 0.36, 0.0))
        col = mix_rgba(col, edge, map_r(sep_nrm.outputs["Z"], 0.20, 0.88, 0.0, 0.46))
    elif style == "moss":
        n_tuft = nt.nodes.new("ShaderNodeTexNoise")
        n_tuft.inputs["Scale"].default_value = 9.5; n_tuft.inputs["Detail"].default_value = 5.0; n_tuft.inputs["Roughness"].default_value = 0.68
        nt.links.new(geom.outputs["Position"], n_tuft.inputs["Vector"])
        m_var = mix_rgba(hex_rgba("#162813"), hex_rgba("#3e6226"), map_r(n_macro.outputs["Fac"], 0.24, 0.78, 0.15, 0.95))
        m_var = mix_rgba(m_var, hex_rgba("#6c8037"), map_r(n_tuft.outputs["Fac"], 0.42, 0.80, 0.0, 0.62))
        col = mix_rgba(hex_rgba("#0d1a0e"), m_var, map_r(sep_nrm.outputs["Z"], -0.14, 0.84, 0.22, 1.0))

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion"); ao.samples = 12; ao.inside = False
    ao.inputs["Distance"].default_value = ao_dist
    aor = nt.nodes.new("ShaderNodeValToRGB")
    aor.color_ramp.elements[0].position = 0.14; aor.color_ramp.elements[0].color = (0.16, 0.23, 0.39, 1.0)
    aor.color_ramp.elements[1].position = 0.92; aor.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs["AO"], aor.inputs["Fac"])
    col = mix_rgba(col, aor.outputs["Color"], 0.95, mode="MULTIPLY")

    zr = nt.nodes.new("ShaderNodeValToRGB")
    zr.color_ramp.elements[0].position = 0.0; zr.color_ramp.elements[0].color = (0.50, 0.56, 0.72, 1.0)
    el = zr.color_ramp.elements.new(0.45); el.color = (0.98, 0.99, 1.0, 1.0)
    zr.color_ramp.elements[2].position = 1.0; zr.color_ramp.elements[2].color = (1.20, 1.14, 1.00, 1.0)
    nt.links.new(map_r(sep_pos.outputs["Z"], z_min, z_max, 0.0, 1.0), zr.inputs["Fac"])
    col = mix_rgba(col, zr.outputs["Color"], 0.88, mode="MULTIPLY")

    hr = nt.nodes.new("ShaderNodeValToRGB")
    hr.color_ramp.elements[0].position = 0.0; hr.color_ramp.elements[0].color = (0.68, 0.78, 0.94, 1.0)
    hr.color_ramp.elements[1].position = 1.0; hr.color_ramp.elements[1].color = (1.15, 1.10, 0.97, 1.0)
    nt.links.new(map_r(sep_nrm.outputs["Z"], -0.7, 0.85, 0.0, 1.0), hr.inputs["Fac"])
    col = mix_rgba(col, hr.outputs["Color"], 0.72, mode="MULTIPLY")

    ptr = nt.nodes.new("ShaderNodeValToRGB")
    ptr.color_ramp.elements[0].position = 0.504; ptr.color_ramp.elements[0].color = (0, 0, 0, 1)
    ptr.color_ramp.elements[1].position = 0.552; ptr.color_ramp.elements[1].color = (0.72, 0.72, 0.72, 1)
    nt.links.new(geom.outputs["Pointiness"], ptr.inputs["Fac"])
    col = mix_rgba(col, edge, ptr.outputs["Color"], mode="MIX")

    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 1.12
    hsv.inputs["Value"].default_value = 1.04
    nt.links.new(col, hsv.inputs["Color"])
    nt.links.new(hsv.outputs["Color"], emit.inputs["Color"])
    emit.inputs["Strength"].default_value = 1.0
    return nt


def _build_relief_normal_mat(src_mat):
    """Build procedural surface relief bump shader for tangent-space NORMAL baking."""
    info = MAT_DEFS[src_mat.name]
    style = info["style"]
    nt = src_mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    n_micro = nt.nodes.new("ShaderNodeTexNoise")
    n_micro.inputs["Scale"].default_value = 10.5 if style in ("stone", "granite") else (16.0 if style == "bronze" else 12.0)
    n_micro.inputs["Detail"].default_value = 6.0; n_micro.inputs["Roughness"].default_value = 0.65
    nt.links.new(geom.outputs["Position"], n_micro.inputs["Vector"])

    vor = nt.nodes.new("ShaderNodeTexVoronoi"); vor.feature = "DISTANCE_TO_EDGE"
    vor.inputs["Scale"].default_value = 1.8 if style == "stone" else 2.5
    nt.links.new(geom.outputs["Position"], vor.inputs["Vector"])

    bump = nt.nodes.new("ShaderNodeBump")
    if style in ("stone", "granite", "slate"):
        # Combine carved cracks + micro stone chiseling!
        mix_h = nt.nodes.new("ShaderNodeMath"); mix_h.operation = "ADD"
        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].position = 0.0; cr.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1)
        cr.color_ramp.elements[1].position = 0.08; cr.color_ramp.elements[1].color = (0.65, 0.65, 0.65, 1)
        nt.links.new(vor.outputs["Distance"], cr.inputs["Fac"])
        nt.links.new(cr.outputs["Color"], mix_h.inputs[0])
        nt.links.new(n_micro.outputs["Fac"], mix_h.inputs[1])
        nt.links.new(mix_h.outputs["Value"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.64
        bump.inputs["Distance"].default_value = 0.052
    elif style == "bronze":
        nt.links.new(n_micro.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.34
        bump.inputs["Distance"].default_value = 0.020
    elif style == "moss":
        nt.links.new(n_micro.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.48
        bump.inputs["Distance"].default_value = 0.028
    else:
        nt.links.new(n_micro.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Strength"].default_value = 0.42
        bump.inputs["Distance"].default_value = 0.032
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return nt


def bake_shared_golem_atlas(objs, tex_size=1024):
    scene = bpy.context.scene
    _configure_cycles(scene, samples=8)
    zs = [(o.matrix_world @ v.co).z for o in objs for v in o.data.vertices]
    z_min, z_max = min(zs), max(zs)

    bake_mats, seen = [], set()
    for o in objs:
        for m in o.data.materials:
            if m and not _is_emissive_mat(m) and m.name not in seen:
                seen.add(m.name); bake_mats.append(m)

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        if "UVMap" not in o.data.uv_layers: o.data.uv_layers.new(name="UVMap")
        uv = o.data.uv_layers["UVMap"]; o.data.uv_layers.active = uv; uv.active_render = True
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="DESELECT"); bpy.ops.object.mode_set(mode="OBJECT")
    for o in objs:
        em_slots = {i for i, m in enumerate(o.data.materials) if _is_emissive_mat(m)}
        for p in o.data.polygons: p.select = (p.material_index not in em_slots)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(78.0), island_margin=0.010, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=0.007, rotate=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    # 1. Bake Hand-Painted Base Color atlas
    img_col = bpy.data.images.new("Golem_v94_Albedo", width=tex_size, height=tex_size, alpha=False, float_buffer=False)
    img_col.colorspace_settings.name = "sRGB"
    for m in bake_mats:
        nt = _build_painterly_emit_mat(m, z_min, z_max, ao_dist=0.78)
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img_col
        for n in nt.nodes: n.select = False
        tn.select = True; nt.nodes.active = tn

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    scene.render.bake.margin = 8; scene.render.bake.margin_type = "EXTEND"; scene.render.bake.use_clear = True
    bpy.ops.object.bake(type="EMIT")
    tmp_c = os.path.join(SCRATCH_DIR, "_tmp_golem_v94_c.png")
    img_col.filepath_raw = tmp_c; img_col.file_format = "PNG"; img_col.save(); img_col.pack()
    if os.path.exists(tmp_c): os.remove(tmp_c)

    # 2. Bake Tangent-Space Normal Relief atlas!
    img_nrm = bpy.data.images.new("Golem_v94_Normal", width=tex_size, height=tex_size, alpha=False, float_buffer=False)
    img_nrm.colorspace_settings.name = "Non-Color"
    for m in bake_mats:
        nt = _build_relief_normal_mat(m)
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img_nrm
        for n in nt.nodes: n.select = False
        tn.select = True; nt.nodes.active = tn
    scene.render.bake.normal_space = "TANGENT"
    scene.cycles.samples = 4
    bpy.ops.object.bake(type="NORMAL")
    tmp_n = os.path.join(SCRATCH_DIR, "_tmp_golem_v94_n.png")
    img_nrm.filepath_raw = tmp_n; img_nrm.file_format = "PNG"; img_nrm.save(); img_nrm.pack()
    if os.path.exists(tmp_n): os.remove(tmp_n)

    # 3. Wire clean Principled BSDF with packed Base Color + Normal Map!
    for m in bake_mats:
        info = MAT_DEFS[m.name]
        nt = m.node_tree; nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        uvn = nt.nodes.new("ShaderNodeUVMap"); uvn.uv_map = "UVMap"
        tc = nt.nodes.new("ShaderNodeTexImage"); tc.image = img_col
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img_nrm
        nmap = nt.nodes.new("ShaderNodeNormalMap"); nmap.inputs["Strength"].default_value = 1.10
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
# BUILD THE v=83 AAA ANCIENT GOLEM GUARDIAN
# ---------------------------------------------------------------------------
def build_golem():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MAT_DEFS.clear()

    m_stone = make_mat("GL_Stone", "#cbbca0", "#756852", "#f7eed6", style="stone", rough=0.76, metal=0.05)
    m_dark = make_mat("GL_Dark", "#7a705e", "#40382d", "#b5a890", style="granite", rough=0.82, metal=0.10)
    m_slate = make_mat("GL_Slate", "#243248", "#111824", "#7894bd", style="slate", rough=0.54, metal=0.38)
    m_bronze = make_mat("GL_Bronze", "#dfa836", "#66400e", "#fff2b0", style="bronze", rough=0.20, metal=0.92)
    m_moss = make_mat("GL_Moss", "#355220", "#13220f", "#687a38", style="moss", rough=0.92, metal=0.01)
    m_rune = make_mat("GL_Rune", "#94faff", emit="#20e2ff", emit_s=5.8, rough=0.06, metal=0.12)

    # 1. GolemPedestal (origin (0, 0, 0)) — Sanctuary Dais w/ Relief Tablets & Glowing Runes!
    ped_parts = [
        add_smooth_lathe("BaseDais", [
            (3.74, 0.0), (3.64, 0.42), (3.34, 0.68), (2.94, 0.72),
            (2.82, 1.18), (2.52, 1.46), (2.28, 1.48),
        ], 18, m_dark),
        add_smooth_lathe("StoneTier", [
            (2.90, 0.66), (2.80, 1.12), (2.48, 1.42), (1.35, 1.42),
        ], 18, m_stone),
        add_torus("BaseRingBronze", (0, 0, 1.44), 2.54, 0.14, m_bronze, maj_seg=22, min_seg=7),
        add_torus("LowerRingBronze", (0, 0, 0.68), 3.32, 0.10, m_bronze, maj_seg=22, min_seg=7),
        add_smooth_lathe("WaistPillar", [
            (1.48, 1.40), (1.36, 1.95), (1.18, 2.38), (1.06, 2.86), (1.22, 3.04),
        ], 16, m_slate),
        add_torus("WaistBronzeLow", (0, 0, 2.28), 1.24, 0.105, m_bronze, maj_seg=20, min_seg=6),
        add_torus("WaistRuneRing", (0, 0, 2.50), 1.18, 0.115, m_rune, maj_seg=20, min_seg=6),
        add_torus("WaistBronzeTop", (0, 0, 2.74), 1.12, 0.105, m_bronze, maj_seg=20, min_seg=6),
    ]
    # 8 carved stone relief pilasters seated flush into the lower dais ring
    for i in range(8):
        a = (i / 8.0) * math.tau + math.pi * 0.125
        ca, sa = math.cos(a), math.sin(a)
        deg = math.degrees(a) + 90
        ped_parts.append(add_relief_block(f"Pilaster_{i}", (ca * 3.38, sa * 3.38, 0.34), (0.42, 0.36, 0.62), m_dark, rot=(10, 0, deg), bevel=0.04))
        ped_parts.append(add_relief_block(f"PilCap_{i}", (ca * 3.32, sa * 3.32, 0.60), (0.48, 0.38, 0.12), m_bronze, rot=(0, 0, deg), bevel=0.02))
    # 4 buttresses with proud forged bronze clamp collars, outer glowing Sheikah rune slits & muted moss!
    for i in range(4):
        a = (i / 4.0) * math.tau + math.pi * 0.25
        ca, sa = math.cos(a), math.sin(a)
        deg = math.degrees(a) + 90
        ped_parts.append(add_smooth_buttress(f"Butt_{i}", ca, sa, m_stone))
        ped_parts.append(add_relief_block(f"ButtClamp_{i}", (ca * 2.12, sa * 2.12, 1.84), (0.86, 0.88, 0.22), m_bronze, rot=(28, 0, deg), bevel=0.035))
        ped_parts.append(add_relief_block(f"ButtClampTop_{i}", (ca * 1.74, sa * 1.74, 2.38), (0.64, 0.68, 0.16), m_bronze, rot=(28, 0, deg), bevel=0.03))
        ped_parts.append(add_smooth_tube(f"ButtRune_{i}", [(ca * 2.74, sa * 2.74, 1.50), (ca * 2.40, sa * 2.40, 2.04), (ca * 2.00, sa * 2.00, 2.52)], [0.06, 0.055, 0.04], m_rune, sides=6))
        ped_parts.append(add_moss_cushion(f"PMossA_{i}", (ca * 2.86, sa * 2.86, 0.72), (0.64, 0.44, 0.26), m_moss, seed=10 + i, rot=(0, 0, math.degrees(a))))
        ped_parts.append(add_moss_cushion(f"PMossB_{i}", (ca * 2.28, sa * 2.28, 1.46), (0.44, 0.34, 0.22), m_moss, seed=20 + i, rot=(0, 0, math.degrees(a) + 22)))
    # 4 cardinal recessed stone relief rune tablets with Sheikah cyan glyph inlays!
    for i in range(4):
        a = (i / 4.0) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        deg = math.degrees(a) + 90
        ped_parts.append(add_relief_block(f"Tablet_{i}", (ca * 2.78, sa * 2.78, 1.06), (0.72, 0.22, 0.62), m_slate, rot=(0, 0, deg), bevel=0.03))
        ped_parts.append(add_relief_block(f"TabletRim_{i}", (ca * 2.74, sa * 2.74, 1.06), (0.82, 0.16, 0.70), m_bronze, rot=(0, 0, deg), bevel=0.025))
        ped_parts.append(add_smooth_sphere(f"BaseGem_{i}", (ca * 2.91, sa * 2.91, 1.06), (0.16, 0.14, 0.28), m_rune, seg=8, ring=6))
    pedestal = join_parts(ped_parts, "GolemPedestal", (0, 0, 0))

    # 2. GolemTorso (origin (0, 0, 3.0), facing -Y) — Relief Carvings + Gilded Layered Pauldrons!
    torso_parts = [
        add_smooth_lathe("Chest", [
            (0.98, 3.05), (1.36, 3.60), (1.92, 4.35), (2.22, 5.10), (2.08, 5.82), (1.60, 6.26),
        ], 18, m_stone, sx=1.08, sy=0.72),
        # Sculpted waist belt relief trim framing torso!
        add_torus("WaistSash", (0, 0, 3.62), 1.38, 0.12, m_bronze, maj_seg=20, min_seg=6, scale=(1.08, 0.76, 1.0)),
        add_smooth_sphere("ChestCarapace", (0, -1.04, 4.92), (1.36, 0.70, 1.28), m_slate, seg=16, ring=10),
        # Embossed concentric Sheikah relief ring framing glowing cyan core!
        add_torus("CoreRingOut", (0, -1.58, 4.94), 0.96, 0.08, m_bronze, rot=(90, 0, 0), maj_seg=22, min_seg=6),
        add_torus("CoreRuneRing", (0, -1.62, 4.94), 0.84, 0.045, m_rune, rot=(90, 0, 0), maj_seg=22, min_seg=6),
        add_torus("CoreRing", (0, -1.68, 4.94), 0.72, 0.145, m_bronze, rot=(90, 0, 0), maj_seg=22, min_seg=8),
        add_smooth_sphere("ChestCore", (0, -1.66, 4.94), (0.56, 0.24, 0.56), m_rune, seg=12, ring=8),
        add_smooth_lathe("Collar", [(1.66, 6.06), (1.56, 6.32), (1.32, 6.56)], 18, m_bronze, sx=1.04, sy=0.92),
        add_torus("CollarRune", (0, -0.04, 6.34), 1.54, 0.05, m_rune, maj_seg=20, min_seg=6, scale=(1.04, 0.92, 1.0)),
        # Iconic dual back halo: bronze astrolabe + floating cyan energy ring + back core relief
        add_torus("BackBronzeHalo", (0, 1.44, 5.56), 2.54, 0.155, m_bronze, rot=(78, 0, 0), maj_seg=26, min_seg=7),
        add_torus("BackGlowHalo", (0, 1.48, 5.56), 2.24, 0.085, m_rune, rot=(78, 0, 0), maj_seg=26, min_seg=6),
        add_smooth_sphere("BackHub", (0, 1.48, 5.02), (0.90, 0.44, 0.90), m_slate, seg=12, ring=8),
        add_torus("BackHubRing", (0, 1.86, 5.02), 0.48, 0.095, m_bronze, rot=(90, 0, 0), maj_seg=16, min_seg=6),
        add_smooth_sphere("BackCore", (0, 1.84, 5.02), (0.36, 0.16, 0.36), m_rune, seg=10, ring=6),
    ]
    # Gilded bronze layered shoulder armor + embossed relief chest ribs + Sheikah rune inlays!
    for sd in (-1, 1):
        # Sleeker carved limestone base dome + proud sculpted gilded bronze outer carapace & crest arch!
        torso_parts.append(add_smooth_pauldron(f"Paul_{sd}", sd, (sd * 2.44, -0.02, 5.76), m_stone, scale=(1.12, 0.98, 0.88), rot=(0, sd * -16, 0)))
        torso_parts.append(add_smooth_pauldron(f"PaulGoldCap_{sd}", sd, (sd * 2.52, -0.02, 6.26), m_bronze, scale=(0.94, 0.88, 0.44), rot=(0, sd * -22, 0)))
        torso_parts.append(add_smooth_tube(f"PaulCrest_{sd}", [
            (sd * 1.98, -0.84, 6.08), (sd * 2.50, -0.06, 6.82), (sd * 2.74, 0.78, 6.18)
        ], [0.18, 0.28, 0.16], m_bronze, sides=6))
        torso_parts.append(add_torus(f"PaulRim_{sd}", (sd * 2.44, -0.02, 5.44), 1.00, 0.15, m_bronze, rot=(0, sd * -16, 0), maj_seg=18, min_seg=6, scale=(1.04, 0.95, 1.0)))
        torso_parts.append(add_torus(f"PaulFauld_{sd}", (sd * 2.66, -0.02, 5.84), 0.96, 0.085, m_slate, rot=(0, sd * -22, 0), maj_seg=18, min_seg=6, scale=(1.02, 0.92, 1.0)))
        # Glowing cyan rune arc tucked cleanly along outer pauldron channel + flush bronze rivets on rim!
        torso_parts.append(add_smooth_tube(f"PaulRune_{sd}", [
            (sd * 3.10, -0.58, 5.66), (sd * 3.36, 0.0, 5.74), (sd * 3.10, 0.58, 5.66)
        ], [0.055, 0.072, 0.055], m_rune, sides=6))
        for ry in (-0.56, 0.0, 0.56):
            torso_parts.append(add_smooth_sphere(f"PaulRivet_{sd}_{ry:.1f}", (sd * (3.32 if ry == 0 else 3.14), ry, 5.38), (0.09, 0.09, 0.09), m_bronze, seg=7, ring=5))
        torso_parts.append(add_moss_cushion(f"PaulMoss_{sd}", (sd * 2.10, 0.34, 6.46), (0.48, 0.36, 0.22), m_moss, seed=50 + sd, rot=(0, sd * -14, 0)))
        # Twin sweeping gilded back/shoulder wing-spurs!
        torso_parts.append(add_smooth_tube(f"BackFinA_{sd}", [(sd * 1.24, 1.18, 5.95), (sd * 1.72, 1.38, 6.86), (sd * 2.06, 1.58, 7.72)], [0.32, 0.18, 0.04], m_bronze, sides=6))
        torso_parts.append(add_smooth_tube(f"BackFinB_{sd}", [(sd * 1.56, 1.20, 5.62), (sd * 2.18, 1.36, 6.32), (sd * 2.68, 1.52, 6.88)], [0.22, 0.12, 0.03], m_bronze, sides=6))
        # Forged chest straps & glowing Sheikah chevron vents flanking ChestCarapace!
        torso_parts.append(add_smooth_tube(f"ChestStrap_{sd}", [(sd * 0.72, -1.48, 5.34), (sd * 1.38, -1.22, 5.84), (sd * 1.98, -0.68, 6.18)], [0.175, 0.145, 0.135], m_bronze, sides=7))
        torso_parts.append(add_smooth_tube(f"ChestRune_{sd}", [(sd * 1.16, -1.26, 4.38), (sd * 1.54, -1.04, 4.86), (sd * 1.36, -1.16, 5.42)], [0.048, 0.058, 0.048], m_rune, sides=6))
        torso_parts.append(add_smooth_tube(f"ChestRib_{sd}", [(sd * 1.12, -1.24, 4.02), (sd * 1.66, -0.88, 4.38)], [0.13, 0.105], m_bronze, sides=6))
        torso_parts.append(add_smooth_tube(f"ChestRibSlit_{sd}", [(sd * 1.16, -1.28, 4.10), (sd * 1.62, -0.94, 4.42)], [0.095, 0.08], m_slate, sides=6))
    torso = join_parts(torso_parts, "GolemTorso", (0, 0, 3.0))

    # 3. GolemHead (child of Torso, origin (0, -0.10, 6.6)) — Heroic Carved Sheikah Guardian Helm!
    head_parts = [
        add_smooth_lathe("Neck", [(0.62, 6.50), (0.56, 6.96)], 12, m_slate),
        add_smooth_sphere("Skull", (0, -0.10, 7.46), (0.94, 0.90, 0.88), m_stone, seg=16, ring=10),
        add_smooth_lathe("HelmCap", [(1.02, 7.72), (0.97, 8.06), (0.68, 8.36), (0.28, 8.50)], 18, m_bronze, loc=(0, -0.10, 0.0), sx=1.00, sy=1.04),
        add_torus("HelmBrowRim", (0, -0.14, 7.74), 0.98, 0.095, m_bronze, rot=(8, 0, 0), maj_seg=22, min_seg=6, scale=(1.00, 1.04, 1.0)),
        add_relief_block("HelmForeGem", (0, -1.14, 7.90), (0.20, 0.12, 0.26), m_rune, rot=(18, 0, 0), bevel=0.02),
        add_relief_block("HelmBrowPeak", (0, -1.04, 7.76), (0.24, 0.22, 0.36), m_bronze, rot=(12, 0, 0), bevel=0.03),
        add_smooth_tube("HornSpire", [(0, -0.06, 8.38), (0, 0.04, 8.98), (0, 0.18, 9.54)], [0.22, 0.12, 0.025], m_bronze, sides=8),
        add_smooth_sphere("FaceCavity", (0, -0.78, 7.42), (0.64, 0.28, 0.42), m_slate, seg=12, ring=8),
        add_smooth_sphere("ChinGuard", (0, -0.68, 6.96), (0.62, 0.38, 0.26), m_bronze, seg=12, ring=7),
        add_smooth_tube("VisorArc", [(-0.48, -0.82, 7.52), (-0.22, -1.00, 7.46), (0.0, -1.03, 7.45), (0.22, -1.00, 7.46), (0.48, -0.82, 7.52)], [0.06, 0.075, 0.082, 0.075, 0.06], m_rune, sides=6),
        add_torus("HaloCrown", (0, 0.18, 7.64), 1.24, 0.085, m_rune, rot=(84, 0, 0), maj_seg=22, min_seg=6),
    ]
    for sd in (-1, 1):
        head_parts.append(add_smooth_tube(f"HelmWing_{sd}", [(sd * 0.88, -0.14, 7.82), (sd * 1.16, 0.24, 8.16), (sd * 1.28, 0.62, 8.48)], [0.16, 0.11, 0.03], m_bronze, sides=6))
        head_parts.append(add_smooth_tube(f"HelmCheek_{sd}", [(sd * 0.72, -0.72, 7.64), (sd * 0.66, -0.80, 7.18), (sd * 0.44, -0.82, 6.96)], [0.11, 0.10, 0.08], m_bronze, sides=6))
    head = join_parts(head_parts, "GolemHead", (0, -0.10, 6.6))
    head.parent = torso
    head.matrix_parent_inverse = torso.matrix_world.inverted()

    # 4. GolemArmL (child of Torso, origin (-2.7, 0, 5.4)) — Sheikah Eye-Sigil Shield Arm!
    sh_c = Vector((-4.04, -0.78, 3.66))
    sh_rot = (6, 0, -58)
    sh_m = Euler(tuple(math.radians(a) for a in sh_rot), "XYZ").to_matrix()
    sh_n = sh_m @ Vector((0, -1, 0))
    sh_u = sh_m @ Vector((1, 0, 0))
    sh_v = sh_m @ Vector((0, 0, 1))
    arm_l_parts = [
        add_smooth_tube("LArmUp", [(-2.72, -0.04, 5.26), (-2.94, -0.22, 4.52), (-3.04, -0.34, 4.02)], [0.56, 0.48, 0.44], m_slate, sides=9),
        add_smooth_sphere("LElbow", (-3.04, -0.34, 4.02), (0.48, 0.48, 0.48), m_bronze, seg=10, ring=7),
        add_smooth_tube("LArmFore", [(-3.04, -0.34, 4.02), (-3.22, -0.62, 3.38), (-3.32, -0.86, 3.04)], [0.54, 0.62, 0.56], m_stone, sides=10),
        add_torus("LBangle", (-3.26, -0.72, 3.24), 0.56, 0.08, m_bronze, rot=(64, 0, -12), maj_seg=16, min_seg=6),
        add_smooth_sphere("LFist", (-3.34, -0.94, 2.94), (0.50, 0.50, 0.44), m_dark, seg=10, ring=7),
        add_rounded_shield("ShieldBody", sh_c, 2.38, 3.22, 0.30, m_stone, rot=sh_rot, dome=0.26),
        add_curved_rim_shield("ShieldRim", sh_c + sh_n * 0.04, 2.38, 3.22, 0.165, m_bronze, rot=sh_rot),
        add_rounded_shield("ShieldSlate", sh_c + sh_n * 0.32, 1.40, 2.08, 0.14, m_slate, rot=sh_rot, dome=0.14),
        # Embossed Sheikah concentric eye-and-teardrop rune sigil + radiating bronze ribs!
        add_smooth_sphere("ShieldRune", sh_c + sh_n * 0.50 + sh_v * 0.10, (0.28, 0.16, 0.56), m_rune, rot=sh_rot, seg=10, ring=7),
        add_torus("ShieldRuneRing", sh_c + sh_n * 0.45 + sh_v * 0.10, 0.52, 0.082, m_bronze, rot=(90 + sh_rot[0], 0, sh_rot[2]), maj_seg=18, min_seg=6),
        add_torus("ShieldGlowRing", sh_c + sh_n * 0.45 + sh_v * 0.10, 0.68, 0.048, m_rune, rot=(90 + sh_rot[0], 0, sh_rot[2]), maj_seg=18, min_seg=6),
        add_smooth_tube("ShieldRibV", [sh_c + sh_n * 0.42 - sh_v * 1.18, sh_c + sh_n * 0.48 - sh_v * 0.48], [0.06, 0.08], m_bronze, sides=6),
        add_smooth_tube("ShieldRibL", [sh_c + sh_n * 0.38 - sh_u * 0.88 + sh_v * 0.10, sh_c + sh_n * 0.44 - sh_u * 0.54 + sh_v * 0.10], [0.055, 0.07], m_bronze, sides=6),
        add_smooth_tube("ShieldRibR", [sh_c + sh_n * 0.38 + sh_u * 0.88 + sh_v * 0.10, sh_c + sh_n * 0.44 + sh_u * 0.54 + sh_v * 0.10], [0.055, 0.07], m_bronze, sides=6),
        add_moss_cushion("ShieldMoss", (-3.68, -0.44, 5.08), (0.46, 0.32, 0.20), m_moss, seed=91, rot=sh_rot),
    ]
    for ri, (ru, rv) in enumerate([(-0.88, 0.96), (0.88, 0.96), (-0.98, -0.10), (0.98, -0.10), (-0.54, -1.04), (0.54, -1.04)]):
        arm_l_parts.append(add_smooth_sphere(f"SRivet_{ri}", sh_c + sh_n * 0.22 + sh_u * ru + sh_v * rv, (0.09, 0.09, 0.09), m_bronze, seg=6, ring=5))
    arm_l = join_parts(arm_l_parts, "GolemArmL", (-2.7, 0, 5.4))
    arm_l.parent = torso
    arm_l.matrix_parent_inverse = torso.matrix_world.inverted()

    # 5. GolemArmR (child of Torso, origin (2.7, 0, 5.4)) — Siege Cannon w/ Flutes & Fins!
    arm_r_parts = [
        add_smooth_tube("RArmUp", [(2.72, -0.04, 5.26), (2.94, -0.22, 4.52), (3.04, -0.34, 4.02)], [0.56, 0.48, 0.44], m_slate, sides=9),
        add_smooth_sphere("RElbow", (3.04, -0.34, 4.02), (0.48, 0.48, 0.48), m_bronze, seg=10, ring=7),
        add_smooth_lathe("RCannonShroud", [
            (0.70, -0.92), (0.86, -0.35), (0.82, 0.35), (0.64, 0.96), (0.52, 1.16),
        ], 18, m_stone, loc=(3.20, -1.04, 3.38), rot=(82, 0, 0), cap_bot=True, cap_top=False),
        add_torus("RCannonRing0", (3.20, -1.04, 3.38), 0.85, 0.115, m_bronze, rot=(82, 0, 0), maj_seg=18, min_seg=6),
        add_torus("RCannonRing1", (3.20, -1.58, 3.46), 0.76, 0.115, m_bronze, rot=(82, 0, 0), maj_seg=18, min_seg=6),
        add_torus("RCannonRing2", (3.20, -2.14, 3.53), 0.58, 0.115, m_bronze, rot=(82, 0, 0), maj_seg=18, min_seg=6),
        add_torus("RCannonRuneRing", (3.20, -2.00, 3.51), 0.61, 0.046, m_rune, rot=(82, 0, 0), maj_seg=18, min_seg=5),
        add_torus("RCannonBore", (3.20, -2.16, 3.54), 0.45, 0.085, m_slate, rot=(82, 0, 0), maj_seg=16, min_seg=6),
        add_smooth_sphere("RCannonCore", (3.20, -2.12, 3.53), (0.40, 0.22, 0.40), m_rune, seg=12, ring=8),
        add_smooth_tube("RFinTop", [(3.20, -0.38, 4.08), (3.20, -0.96, 4.50), (3.20, -1.58, 4.26)], [0.22, 0.14, 0.04], m_bronze, sides=6),
    ]
    # Glowing Sheikah energy flute channels along both cannon flanks + flared bronze focusing claws!
    for sd in (-1, 1):
        arm_r_parts.append(add_smooth_tube(f"RFlute_{sd}", [(3.20 + sd * 0.88, -0.92, 3.38), (3.20 + sd * 0.80, -1.52, 3.46), (3.20 + sd * 0.65, -2.06, 3.52)], [0.076, 0.072, 0.052], m_rune, sides=6))
    for i in range(4):
        a = math.radians(45 + i * 90)
        ca, sa = math.cos(a), math.sin(a)
        arm_r_parts.append(add_smooth_tube(f"RProng_{i}", [(3.20 + ca * 0.66, -1.84, 3.50 + sa * 0.66), (3.20 + ca * 0.72, -2.14, 3.54 + sa * 0.72), (3.20 + ca * 0.62, -2.42, 3.58 + sa * 0.62)], [0.115, 0.085, 0.032], m_bronze, sides=6))
    arm_r = join_parts(arm_r_parts, "GolemArmR", (2.7, 0, 5.4))
    arm_r.parent = torso
    arm_r.matrix_parent_inverse = torso.matrix_world.inverted()

    golem_objs = [pedestal, torso, head, arm_l, arm_r]
    tris = sum(sum(max(1, len(p.vertices) - 2) for p in o.data.polygons) for o in golem_objs)
    bake_shared_golem_atlas(golem_objs, tex_size=640)

    bpy.ops.object.select_all(action="DESELECT")
    for o in golem_objs: o.select_set(True)
    bpy.context.view_layer.objects.active = pedestal
    out_web = os.path.join(WEB_OUT, "botw_golem_tower.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_web, export_format="GLB", use_selection=True,
        export_apply=False, export_yup=True, export_normals=True,
        export_materials="EXPORT", export_image_format="AUTO",
    )
    shutil.copy2(out_web, os.path.join(UE5_OUT, "botw_golem_tower.glb"))
    print(f"[GOLEM v94] Exported {out_web} ({os.path.getsize(out_web)//1024} KB, tris={tris})")
    for o in golem_objs:
        print(f"  HIERARCHY {o.name}: loc={tuple(round(v, 3) for v in o.location)} parent={o.parent.name if o.parent else None}")

    render_golem_eevee_sheet()


def _setup_studio_eevee(scene, rx=720, ry=820):
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = rx; scene.render.resolution_y = ry
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.08
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 32
    world = bpy.data.worlds.new("SW"); world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg: bg.inputs["Color"].default_value = (0.10, 0.14, 0.21, 1.0); bg.inputs["Strength"].default_value = 0.80
    scene.world = world
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=9.2, depth=0.14, location=(0, 0, -0.07))
    fl = bpy.context.active_object
    fm = bpy.data.materials.new("FL"); fm.use_nodes = True
    fb = fm.node_tree.nodes.get("Principled BSDF")
    fb.inputs["Base Color"].default_value = (0.17, 0.21, 0.28, 1.0); fb.inputs["Roughness"].default_value = 0.86
    fl.data.materials.append(fm)

    def light(name, kind, loc, target, energy, color, size=6.0):
        ld = bpy.data.lights.new(name, type=kind); ld.energy = energy; ld.color = color
        if kind == "AREA": ld.size = size
        elif kind == "SUN": ld.angle = math.radians(5.5)
        lo = bpy.data.objects.new(name, ld); scene.collection.objects.link(lo)
        lo.location = Vector(loc); lo.rotation_euler = (Vector(target) - lo.location).to_track_quat("-Z", "Y").to_euler()
    light("Key", "SUN", (11, -14, 16), (0, 0, 4.2), 3.6, (1.0, 0.94, 0.84))
    light("Fill", "AREA", (-14, -8, 10), (0, 0, 4.2), 1050.0, (0.64, 0.82, 1.0), size=10.0)
    light("Rim", "AREA", (4, 14, 11), (0, 0, 5.0), 1750.0, (0.58, 0.90, 1.0), size=6.0)


def _render_cam(scene, loc, target, lens, path):
    cd = bpy.data.cameras.new("C"); cd.lens = lens
    cam = bpy.data.objects.new("C", cd); scene.collection.objects.link(cam)
    cam.location = Vector(loc); cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam; scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True); bpy.data.cameras.remove(cd)


def _stitch(paths, out_path):
    arrs = []
    for p in paths:
        im = bpy.data.images.load(p)
        arrs.append(np.array(im.pixels[:], dtype=np.float32).reshape((im.size[1], im.size[0], 4)))
        bpy.data.images.remove(im)
    gap = 6; h = arrs[0].shape[0]; w_tot = sum(a.shape[1] for a in arrs) + gap * (len(arrs) - 1)
    canvas = np.ones((h, w_tot, 4), dtype=np.float32) * np.array([0.07, 0.10, 0.14, 1.0], dtype=np.float32)
    x = 0
    for a in arrs:
        canvas[:, x:x + a.shape[1], :] = a; x += a.shape[1] + gap
    im = bpy.data.images.new("S", width=w_tot, height=h, alpha=False)
    im.pixels.foreach_set(canvas.ravel()); im.filepath_raw = out_path; im.file_format = "PNG"; im.save()
    bpy.data.images.remove(im)
    for p in paths:
        if os.path.exists(p): os.remove(p)


def render_golem_eevee_sheet():
    scene = bpy.context.scene
    _setup_studio_eevee(scene, rx=720, ry=820)
    p1, p2, p3 = os.path.join(SCRATCH_DIR, "_v83g1.png"), os.path.join(SCRATCH_DIR, "_v83g2.png"), os.path.join(SCRATCH_DIR, "_v83g3.png")
    _render_cam(scene, (9.8, -14.2, 6.4), (0.0, 0.0, 4.4), 38, p1)
    _render_cam(scene, (3.2, -11.8, 17.6), (0.0, 0.0, 3.6), 36, p2)
    _render_cam(scene, (-12.5, -10.5, 6.8), (0.0, 0.0, 4.6), 38, p3)
    _stitch([p1, p2, p3], RENDER_OUT)
    print(f"[GOLEM v94] Rendered {RENDER_OUT}")


if __name__ == "__main__":
    build_golem()
