"""
Build cohesive Riot Games (Summoner's Rift) x Valve (Deadlock) stylized
environment assets in Blender 5.3.1 with Cycles CUDA hand-painted diffuse baking
(Ambient Occlusion + Pointiness chiseled bevels + Z-height gradient + painterly grain)
and export them to BOTH:
  - Browser WebGL: C:/Users/ahmis/.gemini/antigravity/scratch/inkbrawl-moba/public/models/botw_env/
  - Unreal Engine 5: C:/Users/ahmis/Documents/Unreal Projects/InkBrawlUE5/Content/Models/BotWEnv/

NEVER touches botw_golem_tower.glb (owned by MonsterStructureArtDirector).

Assets produced (14 cohesive GLBs):
  1.  botw_river_bridge.glb    - NEW sculpted arched masonry river bridge w/ cutwater piers, rune parapets & corner lanterns
  2.  botw_tower.glb           - Octagonal stepped mossy plinth, fluted limestone buttresses, bronze collars, flared crown spires
  3.  botw_tree_broadleaf.glb  - Soft rounded painterly broadleaf oak (curving trunk, roots, 4 limbs, 9 pillowed canopy puffs)
  4.  botw_tree_pine.glb       - Soft scalloped painterly pine (warm trunk, 5 undulating drooping bough tiers)
  5.  botw_boulder.glb         - SHARP chiseled angular cliff boulder cluster (plane-cut facets + beveled edges + moss cap)
  6.  botw_base_fountain.glb   - Terraced octagonal lotus basin, bronze edging, fluted chalice spire & crystal finial
  7.  botw_nexus.glb           - Stepped 12-sided carved sanctum dais, 4 sweeping buttress arches & keystone collar
  8.  botw_base_gate.glb       - Battered octagonal piers, pointed masonry gothic arch, flared slate-tiled gable roof
  9.  botw_base_wall.glb       - Chamfered curtain wall w/ pilasters, sloped coping, beveled merlons & moss cushions
  10. botw_guardian_statue.glb - Winged hooded guardian shrine statue w/ bronze halo, greatsword & rune gem
  11. botw_shrine_lantern.glb  - Carved octagonal limestone toro shrine lantern
  12. botw_fallen_log.glb      - Hollow gnarled mossy log + stylized woodland mushrooms
  13. botw_supply_crate.glb    - Stylized bronze-banded chest + barrel (kept for UE5 / legacy asset parity)
  14. botw_fern_cluster.glb    - Sweeping arched woodland fern cluster
"""

import os
import math
import random
import shutil
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

WEB_OUT = r"C:\Users\ahmis\.gemini\antigravity\scratch\inkbrawl-moba\public\models\botw_env"
UE5_OUT = r"C:\Users\ahmis\Documents\Unreal Projects\InkBrawlUE5\Content\Models\BotWEnv"
CONTACT_PATH = r"C:\Users\ahmis\.gemini\antigravity\brain\c44c44f8-ae52-44d7-8ed8-7df8afa2064b\scratch\v94_env_eevee.png"
BRIDGE_CLOSEUP_PATH = r"C:\Users\ahmis\.gemini\antigravity\brain\c44c44f8-ae52-44d7-8ed8-7df8afa2064b\scratch\v94_bridge_closeup_eevee.png"
os.makedirs(WEB_OUT, exist_ok=True)
os.makedirs(UE5_OUT, exist_ok=True)
os.makedirs(os.path.dirname(CONTACT_PATH), exist_ok=True)

FORBIDDEN_GLBS = {"botw_golem_tower.glb"}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_to_rgba(h, alpha=1.0):
    h = h.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0

    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (lin(r), lin(g), lin(b), alpha)


def make_mat(name, hex_color, roughness=0.82, metallic=0.0, emission_hex=None, emission_strength=0.0, grain_scale=3.8, bevel_boost=0.28, is_foliage=False, moss_blend=None, base_moss=None, strata=0.0, base_moss_h=0.26, base_moss_hex="#4c743a"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.22 if metallic < 0.2 else 0.55
        if emission_hex and emission_strength > 0:
            bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission_hex)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    mat["sr_hex"] = hex_color
    mat["sr_grain"] = float(grain_scale)
    mat["sr_bevel"] = float(bevel_boost)
    mat["sr_foliage"] = bool(is_foliage)
    mat["sr_metallic"] = float(metallic)
    mat["sr_roughness"] = float(roughness)
    # Default gentle BotW weathered stone moss for matte non-foliage materials unless explicitly overridden
    if moss_blend is None:
        moss_blend = 0.0 if (is_foliage or metallic > 0.25) else 0.14
    if base_moss is None:
        base_moss = 0.0 if (is_foliage or metallic > 0.25) else 0.24
    mat["sr_moss_blend"] = float(moss_blend)
    mat["sr_base_moss"] = float(base_moss)
    mat["sr_base_moss_h"] = float(base_moss_h)
    mat["sr_base_moss_hex"] = str(base_moss_hex)
    mat["sr_strata"] = float(strata)
    return mat


def _is_emissive_mat(m):
    if not m or not m.use_nodes:
        return False
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if not bsdf:
        return False
    es = bsdf.inputs.get("Emission Strength")
    return bool(es and es.default_value > 0.25)


def set_smooth(obj):
    if obj.type != "MESH" or not obj.data:
        return
    for p in obj.data.polygons:
        p.use_smooth = True


def set_flat(obj):
    if obj.type != "MESH" or not obj.data:
        return
    for p in obj.data.polygons:
        p.use_smooth = False


def apply_upward_spherical_normals(obj, center=Vector((0, 0, 0)), up_bias=0.60):
    mesh = obj.data
    normals = []
    inv_up = 1.0 - up_bias
    mw = obj.matrix_world
    m3 = mw.to_3x3()
    m3_inv = m3.inverted_safe()
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            wpos = mw @ mesh.vertices[vi].co
            rad = (wpos - center)
            if rad.length < 1e-4:
                rad = Vector((0, 0, 1))
            else:
                rad.normalize()
            wn = (rad * inv_up + Vector((0, 0, 1)) * up_bias).normalized()
            ln = (m3_inv @ wn).normalized()
            normals.append(ln)
    try:
        mesh.normals_split_custom_set(normals)
    except Exception as e:
        print(f"[WARN] Could not set custom normals on {obj.name}: {e}")


# ---------------------------------------------------------------------------
# CYCLES CUDA HAND-PAINTED DIFFUSE BAKE ENGINE
# Bakes AO + Pointiness chiseled bevel highlights + Z-height gradient + painterly grain!
# ---------------------------------------------------------------------------
def _configure_cycles_bake(samples=20):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.render.bake.margin = 6
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_clear = True
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "CUDA"
        prefs.get_devices()
        any_gpu = False
        for d in prefs.devices:
            if d.type == "CUDA":
                d.use = True
                any_gpu = True
            else:
                d.use = False
        scene.cycles.device = "GPU" if any_gpu else "CPU"
    except Exception as e:
        print(f"[BAKE] GPU fallback to CPU: {e}")
        scene.cycles.device = "CPU"


def _build_painterly_emit_shader(mat, z_min, z_max, ao_dist):
    """Build Cycles procedural BotW Hyrule hand-painted node graph wired into Emission for crisp zero-poly baking."""
    base_rgba = hex_to_rgba(mat.get("sr_hex", "#cfc7b4"))
    grain_scale = float(mat.get("sr_grain", 3.6))
    bevel_boost = float(mat.get("sr_bevel", 0.28))
    is_foliage = bool(mat.get("sr_foliage", False))
    metallic = float(mat.get("sr_metallic", 0.0))
    moss_blend = float(mat.get("sr_moss_blend", 0.0))
    base_moss = float(mat.get("sr_base_moss", 0.0))
    base_moss_h = float(mat.get("sr_base_moss_h", 0.26))
    base_moss_hex = str(mat.get("sr_base_moss_hex", "#4c743a"))
    strata = float(mat.get("sr_strata", 0.0))

    # Harmonized Breath of the Wild golden-hour shadow/highlight palette (cool indigo-teal crevices, honey-gold tops!)
    if is_foliage:
        sh_mul = (0.45, 0.62, 0.66, 1.0)
        hi_col = (min(1.0, base_rgba[0] * 1.46 + 0.11), min(1.0, base_rgba[1] * 1.36 + 0.08), min(1.0, base_rgba[2] * 0.86 + 0.01), 1.0)
        z_bot = (0.56, 0.68, 0.72, 1.0)
        z_top = (1.22, 1.19, 0.86, 1.0)
    elif metallic > 0.4:
        sh_mul = (0.44, 0.37, 0.32, 1.0)
        hi_col = (min(1.0, base_rgba[0] * 1.50 + 0.16), min(1.0, base_rgba[1] * 1.40 + 0.11), min(1.0, base_rgba[2] * 1.08 + 0.04), 1.0)
        z_bot = (0.74, 0.68, 0.62, 1.0)
        z_top = (1.18, 1.13, 0.95, 1.0)
    else:
        sh_mul = (0.45, 0.52, 0.66, 1.0)
        hi_col = (min(1.0, base_rgba[0] * 1.38 + 0.10), min(1.0, base_rgba[1] * 1.32 + 0.08), min(1.0, base_rgba[2] * 1.08 + 0.03), 1.0)
        z_bot = (0.64, 0.71, 0.68, 1.0)
        z_top = (1.15, 1.10, 0.92, 1.0)

    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geom.outputs["Position"], sep.inputs["Vector"])
    sep_n = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geom.outputs["Normal"], sep_n.inputs["Vector"])

    # 1. Two-octave painterly organic brushstroke grain (macro wash + fine detail)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = grain_scale
    noise.inputs["Detail"].default_value = 3.8
    noise.inputs["Roughness"].default_value = 0.58
    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

    noise_mac = nt.nodes.new("ShaderNodeTexNoise")
    noise_mac.inputs["Scale"].default_value = max(0.75, grain_scale * 0.34)
    noise_mac.inputs["Detail"].default_value = 2.0
    noise_mac.inputs["Roughness"].default_value = 0.50
    nt.links.new(geom.outputs["Position"], noise_mac.inputs["Vector"])

    n_blend = nt.nodes.new("ShaderNodeMath")
    n_blend.operation = "MULTIPLY_ADD"
    n_blend.inputs[1].default_value = 0.60
    nt.links.new(noise.outputs["Fac"], n_blend.inputs[0])
    n_mac_sc = nt.nodes.new("ShaderNodeMath")
    n_mac_sc.operation = "MULTIPLY"
    n_mac_sc.inputs[1].default_value = 0.40
    nt.links.new(noise_mac.outputs["Fac"], n_mac_sc.inputs[0])
    nt.links.new(n_mac_sc.outputs["Value"], n_blend.inputs[2])

    n_ramp = nt.nodes.new("ShaderNodeValToRGB")
    n_ramp.color_ramp.elements[0].position = 0.24
    n_ramp.color_ramp.elements[0].color = (0.83, 0.85, 0.90, 1.0)
    n_ramp.color_ramp.elements[1].position = 0.78
    n_ramp.color_ramp.elements[1].color = (1.14, 1.11, 1.02, 1.0)
    nt.links.new(n_blend.outputs["Value"], n_ramp.inputs["Fac"])

    mix_grain = nt.nodes.new("ShaderNodeMix")
    mix_grain.data_type = "RGBA"
    mix_grain.blend_type = "MULTIPLY"
    mix_grain.inputs["Factor"].default_value = 0.78 if not is_foliage else 0.56
    mix_grain.inputs[6].default_value = base_rgba
    nt.links.new(n_ramp.outputs["Color"], mix_grain.inputs[7])
    cur_col = mix_grain.outputs[2]

    # 1B. Optional horizontal stratified limestone / roof-shingle banding (zero extra geometry!)
    if strata > 0.01:
        comb_st = nt.nodes.new("ShaderNodeCombineXYZ")
        st_x = nt.nodes.new("ShaderNodeMath")
        st_x.operation = "MULTIPLY"
        st_x.inputs[1].default_value = 0.22
        nt.links.new(sep.outputs["X"], st_x.inputs[0])
        st_y = nt.nodes.new("ShaderNodeMath")
        st_y.operation = "MULTIPLY"
        st_y.inputs[1].default_value = 0.18
        nt.links.new(sep.outputs["Y"], st_y.inputs[0])
        st_z = nt.nodes.new("ShaderNodeMath")
        st_z.operation = "MULTIPLY_ADD"
        st_z.inputs[1].default_value = 3.2
        nt.links.new(sep.outputs["Z"], st_z.inputs[0])
        st_nz = nt.nodes.new("ShaderNodeMath")
        st_nz.operation = "MULTIPLY"
        st_nz.inputs[1].default_value = 0.55
        nt.links.new(noise_mac.outputs["Fac"], st_nz.inputs[0])
        nt.links.new(st_nz.outputs["Value"], st_z.inputs[2])
        nt.links.new(st_x.outputs["Value"], comb_st.inputs["X"])
        nt.links.new(st_y.outputs["Value"], comb_st.inputs["Y"])
        nt.links.new(st_z.outputs["Value"], comb_st.inputs["Z"])

        n_strata = nt.nodes.new("ShaderNodeTexNoise")
        n_strata.inputs["Scale"].default_value = 1.9
        n_strata.inputs["Detail"].default_value = 2.8
        n_strata.inputs["Roughness"].default_value = 0.58
        nt.links.new(comb_st.outputs["Vector"], n_strata.inputs["Vector"])

        st_ramp = nt.nodes.new("ShaderNodeValToRGB")
        st_ramp.color_ramp.elements[0].position = 0.30
        st_ramp.color_ramp.elements[0].color = (0.64, 0.70, 0.80, 1.0)
        st_ramp.color_ramp.elements[1].position = 0.72
        st_ramp.color_ramp.elements[1].color = (1.20, 1.14, 0.98, 1.0)
        nt.links.new(n_strata.outputs["Fac"], st_ramp.inputs["Fac"])

        mix_st = nt.nodes.new("ShaderNodeMix")
        mix_st.data_type = "RGBA"
        mix_st.blend_type = "MULTIPLY"
        mix_st.inputs["Factor"].default_value = min(0.95, strata)
        nt.links.new(cur_col, mix_st.inputs[6])
        nt.links.new(st_ramp.outputs["Color"], mix_st.inputs[7])
        cur_col = mix_st.outputs[2]

    # 2. World Z-height painterly gradient (cool grounded base -> warm sunlit top!)
    map_z = nt.nodes.new("ShaderNodeMapRange")
    map_z.clamp = True
    map_z.inputs["From Min"].default_value = z_min
    map_z.inputs["From Max"].default_value = max(z_min + 0.5, z_max)
    nt.links.new(sep.outputs["Z"], map_z.inputs["Value"])

    z_ramp = nt.nodes.new("ShaderNodeValToRGB")
    z_ramp.color_ramp.elements[0].position = 0.0
    z_ramp.color_ramp.elements[0].color = z_bot
    z_ramp.color_ramp.elements[1].position = 0.92
    z_ramp.color_ramp.elements[1].color = z_top
    nt.links.new(map_z.outputs["Result"], z_ramp.inputs["Fac"])

    mix_z = nt.nodes.new("ShaderNodeMix")
    mix_z.data_type = "RGBA"
    mix_z.blend_type = "MULTIPLY"
    mix_z.inputs["Factor"].default_value = 0.92
    nt.links.new(cur_col, mix_z.inputs[6])
    nt.links.new(z_ramp.outputs["Color"], mix_z.inputs[7])
    cur_col = mix_z.outputs[2]

    # 2B. Foliage crown-vs-underside sunlit cushion shading (golden-emerald top planes vs cool teal bottoms!)
    if is_foliage:
        fn_ramp = nt.nodes.new("ShaderNodeValToRGB")
        fn_ramp.color_ramp.elements[0].position = 0.0
        fn_ramp.color_ramp.elements[0].color = (0.64, 0.78, 0.84, 1.0)
        fn_ramp.color_ramp.elements[1].position = 0.86
        fn_ramp.color_ramp.elements[1].color = (1.18, 1.18, 0.82, 1.0)
        nt.links.new(sep_n.outputs["Z"], fn_ramp.inputs["Fac"])

        mix_fn = nt.nodes.new("ShaderNodeMix")
        mix_fn.data_type = "RGBA"
        mix_fn.blend_type = "MULTIPLY"
        mix_fn.inputs["Factor"].default_value = 0.68
        nt.links.new(cur_col, mix_fn.inputs[6])
        nt.links.new(fn_ramp.outputs["Color"], mix_fn.inputs[7])
        cur_col = mix_fn.outputs[2]

    # 2C. Soft organic top-facing painterly moss/lichen gradient (eliminates hard sticker seams on boulders!)
    if moss_blend > 0.01:
        n_moss = nt.nodes.new("ShaderNodeTexNoise")
        n_moss.inputs["Scale"].default_value = 1.65
        n_moss.inputs["Detail"].default_value = 4.5
        n_moss.inputs["Roughness"].default_value = 0.66
        nt.links.new(geom.outputs["Position"], n_moss.inputs["Vector"])

        moss_jit = nt.nodes.new("ShaderNodeMapRange")
        moss_jit.clamp = False
        moss_jit.inputs["From Min"].default_value = 0.0
        moss_jit.inputs["From Max"].default_value = 1.0
        moss_jit.inputs["To Min"].default_value = -0.22
        moss_jit.inputs["To Max"].default_value = 0.34
        nt.links.new(n_moss.outputs["Fac"], moss_jit.inputs["Value"])

        moss_sum = nt.nodes.new("ShaderNodeMath")
        moss_sum.operation = "ADD"
        nt.links.new(sep_n.outputs["Z"], moss_sum.inputs[0])
        nt.links.new(moss_jit.outputs["Result"], moss_sum.inputs[1])

        m_mask = nt.nodes.new("ShaderNodeValToRGB")
        m_mask.color_ramp.elements[0].position = 0.22
        m_mask.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        e_mid = m_mask.color_ramp.elements.new(0.44)
        e_mid.color = (0.62, 0.62, 0.62, 1.0)
        m_mask.color_ramp.elements[-1].position = 0.62
        m_mask.color_ramp.elements[-1].color = (1.0, 1.0, 1.0, 1.0)
        nt.links.new(moss_sum.outputs["Value"], m_mask.inputs["Fac"])

        m_fac = nt.nodes.new("ShaderNodeMath")
        m_fac.operation = "MULTIPLY"
        m_fac.inputs[1].default_value = min(0.95, moss_blend)
        nt.links.new(m_mask.outputs["Color"], m_fac.inputs[0])

        # Rich painterly deep-emerald -> sunlit Hyrule moss color ramp (holds saturation cleanly under AgX/ACESFilmic!)
        m_col_r = nt.nodes.new("ShaderNodeValToRGB")
        m_col_r.color_ramp.elements[0].position = 0.24
        m_col_r.color_ramp.elements[0].color = hex_to_rgba("#245e1e")
        m_col_r.color_ramp.elements[1].position = 0.76
        m_col_r.color_ramp.elements[1].color = hex_to_rgba("#4fa230")
        nt.links.new(noise_mac.outputs["Fac"], m_col_r.inputs["Fac"])

        mix_moss = nt.nodes.new("ShaderNodeMix")
        mix_moss.data_type = "RGBA"
        mix_moss.blend_type = "MIX"
        nt.links.new(m_fac.outputs["Value"], mix_moss.inputs["Factor"])
        nt.links.new(cur_col, mix_moss.inputs[6])
        nt.links.new(m_col_r.outputs["Color"], mix_moss.inputs[7])
        cur_col = mix_moss.outputs[2]
        moss_fac_out = m_fac.outputs["Value"]
    else:
        moss_fac_out = None

    # 2D. Ground-contact / river waterline mossy weathering creep around plinth bottoms & steep cutwater piers
    if base_moss > 0.01:
        bm_inv = nt.nodes.new("ShaderNodeMapRange")
        bm_inv.clamp = True
        bm_inv.inputs["From Min"].default_value = 0.0
        bm_inv.inputs["From Max"].default_value = max(0.08, base_moss_h)
        bm_inv.inputs["To Min"].default_value = 1.0
        bm_inv.inputs["To Max"].default_value = 0.0
        nt.links.new(map_z.outputs["Result"], bm_inv.inputs["Value"])

        bm_noise_lift = nt.nodes.new("ShaderNodeMapRange")
        bm_noise_lift.clamp = True
        bm_noise_lift.inputs["From Min"].default_value = 0.22
        bm_noise_lift.inputs["From Max"].default_value = 0.78
        bm_noise_lift.inputs["To Min"].default_value = 0.42 if base_moss_h > 0.30 else 0.0
        bm_noise_lift.inputs["To Max"].default_value = 1.0
        nt.links.new(noise_mac.outputs["Fac"], bm_noise_lift.inputs["Value"])

        bm_mul_n = nt.nodes.new("ShaderNodeMath")
        bm_mul_n.operation = "MULTIPLY"
        nt.links.new(bm_inv.outputs["Result"], bm_mul_n.inputs[0])
        nt.links.new(bm_noise_lift.outputs["Result"], bm_mul_n.inputs[1])

        bm_fac = nt.nodes.new("ShaderNodeMath")
        bm_fac.operation = "MULTIPLY"
        bm_fac.inputs[1].default_value = min(0.94, base_moss)
        nt.links.new(bm_mul_n.outputs["Value"], bm_fac.inputs[0])

        mix_bm = nt.nodes.new("ShaderNodeMix")
        mix_bm.data_type = "RGBA"
        mix_bm.blend_type = "MIX"
        nt.links.new(bm_fac.outputs["Value"], mix_bm.inputs["Factor"])
        nt.links.new(cur_col, mix_bm.inputs[6])
        mix_bm.inputs[7].default_value = hex_to_rgba(base_moss_hex)
        cur_col = mix_bm.outputs[2]
        bm_fac_out = bm_fac.outputs["Value"]
    else:
        bm_fac_out = None

    # 3. Cycles Ambient Occlusion crevice tint (cool indigo-slate occlusion, never black mud!)
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 12
    ao.inputs["Distance"].default_value = ao_dist
    nt.links.new(cur_col, ao.inputs["Color"])

    ao_ramp = nt.nodes.new("ShaderNodeValToRGB")
    ao_ramp.color_ramp.elements[0].position = 0.12
    ao_ramp.color_ramp.elements[0].color = sh_mul
    ao_ramp.color_ramp.elements[1].position = 0.88
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.inputs["Factor"].default_value = 0.88
    nt.links.new(cur_col, mix_ao.inputs[6])
    nt.links.new(ao_ramp.outputs["Color"], mix_ao.inputs[7])

    # 4. Pointiness chiseled bevel edge highlight (makes angular stone, bronze, gates POP!)
    p_ramp = nt.nodes.new("ShaderNodeValToRGB")
    p_ramp.color_ramp.elements[0].position = 0.495 if not is_foliage else 0.515
    p_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    p_ramp.color_ramp.elements[1].position = 0.555 if not is_foliage else 0.585
    p_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(geom.outputs["Pointiness"], p_ramp.inputs["Fac"])

    mix_bev = nt.nodes.new("ShaderNodeMix")
    mix_bev.data_type = "RGBA"
    mix_bev.blend_type = "MIX"
    math_mul = nt.nodes.new("ShaderNodeMath")
    math_mul.operation = "MULTIPLY"
    math_mul.inputs[1].default_value = bevel_boost
    nt.links.new(p_ramp.outputs["Color"], math_mul.inputs[0])
    # Suppress pale stone edge-bevel bleed where top moss OR damp waterline base moss covers the face!
    eff_moss_out = None
    if moss_fac_out is not None and bm_fac_out is not None:
        m_max = nt.nodes.new("ShaderNodeMath")
        m_max.operation = "MAXIMUM"
        nt.links.new(moss_fac_out, m_max.inputs[0])
        nt.links.new(bm_fac_out, m_max.inputs[1])
        eff_moss_out = m_max.outputs["Value"]
    elif moss_fac_out is not None:
        eff_moss_out = moss_fac_out
    elif bm_fac_out is not None:
        eff_moss_out = bm_fac_out
    if eff_moss_out is not None:
        inv_moss = nt.nodes.new("ShaderNodeMapRange")
        inv_moss.clamp = True
        inv_moss.inputs["From Min"].default_value = 0.0
        inv_moss.inputs["From Max"].default_value = 1.0
        inv_moss.inputs["To Min"].default_value = 1.0
        inv_moss.inputs["To Max"].default_value = 0.14
        nt.links.new(eff_moss_out, inv_moss.inputs["Value"])
        bev_mask = nt.nodes.new("ShaderNodeMath")
        bev_mask.operation = "MULTIPLY"
        nt.links.new(math_mul.outputs["Value"], bev_mask.inputs[0])
        nt.links.new(inv_moss.outputs["Result"], bev_mask.inputs[1])
        nt.links.new(bev_mask.outputs["Value"], mix_bev.inputs["Factor"])
    else:
        nt.links.new(math_mul.outputs["Value"], mix_bev.inputs["Factor"])
    nt.links.new(mix_ao.outputs[2], mix_bev.inputs[6])
    mix_bev.inputs[7].default_value = hi_col

    nt.links.new(mix_bev.outputs[2], emit.inputs["Color"])


def bake_handpainted_atlas(target_obj, asset_key, tex_size=512, samples=16):
    """Unwrap non-emissive geometry cleanly into one UV atlas, bake Cycles AO+Pointiness+Gradient+Grain, pack into GLB."""
    me = target_obj.data
    mat_slots = list(me.materials)
    if not mat_slots:
        return

    em_indices = {i for i, m in enumerate(mat_slots) if _is_emissive_mat(m)}
    non_em_indices = [i for i in range(len(mat_slots)) if i not in em_indices]
    if not non_em_indices:
        return

    metal_indices = {i for i in non_em_indices if float(mat_slots[i].get("sr_metallic", 0.0)) > 0.45}

    # Measure bounds for Z gradient & AO distance
    zs = [v.co.z for v in me.vertices]
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    z_min, z_max = min(zs), max(zs)
    span = max(max(xs) - min(xs), max(ys) - min(ys), z_max - z_min, 1.0)
    ao_dist = max(0.85, min(3.8, span * 0.16))

    # Smart UV unwrap ALL faces (so UV islands never overlap)
    if len(me.uv_layers) == 0:
        me.uv_layers.new(name="UVMap")
    me.uv_layers.active_index = 0
    bpy.ops.object.select_all(action="DESELECT")
    target_obj.select_set(True)
    bpy.context.view_layer.objects.active = target_obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.022, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Configure Cycles CUDA emit bake
    _configure_cycles_bake(samples=samples)
    img_name = f"{asset_key}_albedo"
    bake_img = bpy.data.images.new(img_name, width=tex_size, height=tex_size, alpha=False, float_buffer=False)
    bake_img.colorspace_settings.name = "sRGB"

    # Build procedural painterly emit shader on every non-emissive material & insert active bake target node
    for i in non_em_indices:
        m = mat_slots[i]
        _build_painterly_emit_shader(m, z_min, z_max, ao_dist)
        nt = m.node_tree
        img_node = nt.nodes.new("ShaderNodeTexImage")
        img_node.image = bake_img
        img_node.select = True
        nt.nodes.active = img_node

    # Temporarily assign bake image node active on emissive mats too so Cycles never complains about unbacked slots
    # Wait: better, deselect emissive faces? Cycles bakes selected objects' all materials; we simply let emissive slots keep their own output and re-assign cleanly.
    for i in em_indices:
        m = mat_slots[i]
        nt = m.node_tree
        img_node = nt.nodes.new("ShaderNodeTexImage")
        img_node.name = "__tmp_bake"
        img_node.image = bake_img
        img_node.select = False

    bpy.ops.object.select_all(action="DESELECT")
    target_obj.select_set(True)
    bpy.context.view_layer.objects.active = target_obj
    bpy.ops.object.bake(type="EMIT")

    # Pack baked image into Blender file -> embedded cleanly inside GLB!
    bake_img.pack()

    # Rebuild clean GLTF-friendly Principled BSDF materials referencing packed albedo image
    baked_matte = bpy.data.materials.new(name=f"{asset_key}_BakedMatte")
    baked_matte.use_nodes = True
    bsdf_m = baked_matte.node_tree.nodes.get("Principled BSDF")
    tex_m = baked_matte.node_tree.nodes.new("ShaderNodeTexImage")
    tex_m.image = bake_img
    baked_matte.node_tree.links.new(tex_m.outputs["Color"], bsdf_m.inputs["Base Color"])
    bsdf_m.inputs["Roughness"].default_value = 0.82
    bsdf_m.inputs["Metallic"].default_value = 0.04

    baked_metal = None
    if metal_indices:
        avg_r = sum(float(mat_slots[i].get("sr_roughness", 0.42)) for i in metal_indices) / len(metal_indices)
        baked_metal = bpy.data.materials.new(name=f"{asset_key}_BakedMetal")
        baked_metal.use_nodes = True
        bsdf_mt = baked_metal.node_tree.nodes.get("Principled BSDF")
        tex_mt = baked_metal.node_tree.nodes.new("ShaderNodeTexImage")
        tex_mt.image = bake_img
        baked_metal.node_tree.links.new(tex_mt.outputs["Color"], bsdf_mt.inputs["Base Color"])
        bsdf_mt.inputs["Roughness"].default_value = max(0.38, min(0.72, avg_r + 0.08))
        bsdf_mt.inputs["Metallic"].default_value = 0.68

    # Map old material indices -> consolidated clean slots (slashes draw calls to 1-3!)
    new_mats = [baked_matte]
    matte_slot = 0
    metal_slot = 0
    if baked_metal:
        metal_slot = len(new_mats)
        new_mats.append(baked_metal)
    em_remap = {}
    for ei in sorted(em_indices):
        m = mat_slots[ei]
        tmp_n = m.node_tree.nodes.get("__tmp_bake")
        if tmp_n:
            m.node_tree.nodes.remove(tmp_n)
        em_remap[ei] = len(new_mats)
        new_mats.append(m)

    # Save polygon assignments before swapping material list
    poly_new_idx = []
    for p in me.polygons:
        oi = p.material_index
        if oi in em_remap:
            poly_new_idx.append(em_remap[oi])
        elif oi in metal_indices:
            poly_new_idx.append(metal_slot)
        else:
            poly_new_idx.append(matte_slot)

    me.materials.clear()
    for nm in new_mats:
        me.materials.append(nm)
    for p, ni in zip(me.polygons, poly_new_idx):
        p.material_index = ni
    me.update()
    print(f"[BAKE] {asset_key}: {tex_size}x{tex_size} Cycles hand-painted atlas packed ({len(new_mats)} GLTF slot(s))")


def export_glb(filename, tex_size=512, samples=16):
    if filename in FORBIDDEN_GLBS:
        raise RuntimeError(f"Refusing to touch forbidden GLB: {filename}")
    web_path = os.path.join(WEB_OUT, filename)
    ue5_path = os.path.join(UE5_OUT, filename)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if len(meshes) > 1:
        bpy.ops.object.select_all(action="DESELECT")
        for m in meshes:
            m.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.join()
        target_obj = meshes[0]
    else:
        target_obj = meshes[0]
    asset_key = os.path.splitext(filename)[0]
    target_obj.name = asset_key
    bpy.ops.object.select_all(action="DESELECT")
    target_obj.select_set(True)
    bpy.context.view_layer.objects.active = target_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Ground bottom cleanly to Z=0.0 before baking Z-height gradient
    zs = [v.co.z for v in target_obj.data.vertices]
    min_z = min(zs)
    if abs(min_z) > 1e-4:
        for v in target_obj.data.vertices:
            v.co.z -= min_z
        target_obj.data.update()

    bake_handpainted_atlas(target_obj, asset_key, tex_size=tex_size, samples=samples)

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=web_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    shutil.copy2(web_path, ue5_path)
    kb = os.path.getsize(web_path) // 1024
    tris = sum(max(1, len(p.vertices) - 2) for p in target_obj.data.polygons)
    print(f"[ENV] Exported {filename} -> {kb} KB | {tris} tris (Cycles baked, web + UE5)")


def link_obj(name, mesh, mat):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        if len(obj.data.materials) == 0:
            obj.data.materials.append(mat)
        else:
            obj.data.materials[0] = mat
    set_smooth(obj)
    return obj


def add_beveled_cube(name, loc, scale, mat, rot=(0, 0, 0), bev_w=0.05, segs=2, smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    bev = o.modifiers.new("Bev", "BEVEL")
    bev.width = bev_w
    bev.segments = segs
    bpy.ops.object.modifier_apply(modifier="Bev")
    o.data.materials.append(mat)
    if smooth:
        set_smooth(o)
    else:
        set_flat(o)
    return o


def add_beveled_cyl(name, r1, r2, depth, loc, verts=8, mat=None, rot=(0, 0, 0), bev_w=0.05, smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    if bev_w > 0:
        bev = o.modifiers.new("Bev", "BEVEL")
        bev.width = min(bev_w, max(0.01, min(r1, r2) * 0.08))
        bev.segments = 2
        bpy.ops.object.modifier_apply(modifier="Bev")
    if smooth:
        set_smooth(o)
    else:
        set_flat(o)
    return o


def build_tapered_branch(name, pts, radii, sides, mat):
    bm = bmesh.new()
    rings = []
    for idx, (pt, rad) in enumerate(zip(pts, radii)):
        if idx == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif idx == len(pts) - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[idx + 1] - pts[idx - 1]).normalized()
        ref = Vector((1, 0, 0)) if abs(tangent.x) < 0.8 else Vector((0, 1, 0))
        binorm = tangent.cross(ref).normalized()
        norm = binorm.cross(tangent).normalized()
        ring = []
        for s in range(sides):
            ang = (s / sides) * math.tau
            offset = (binorm * math.cos(ang) + norm * math.sin(ang)) * rad
            ring.append(bm.verts.new(pt + offset))
        rings.append(ring)
    for r in range(len(rings) - 1):
        r0, r1 = rings[r], rings[r + 1]
        for s in range(sides):
            s2 = (s + 1) % sides
            bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    bm.faces.new(rings[-1])
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat)


# ---------------------------------------------------------------------------
# 1. NEW! BOTW_RIVER_BRIDGE (Summoner's Rift x Deadlock Arched Masonry Bridge)
# Spans X = 36m, Y = 25.6m, riverbed piers Z = 0..2.2, deck Z = 2.2..2.85, lanterns -> Z = 8.0
# ---------------------------------------------------------------------------
def build_botw_river_bridge():
    clear_scene()
    # v=92: gentle weathered sandstone bevel warmth & subtle deck-seam contrast (0 extra tris, matte-satin runner + waterline moss intact!)
    m_deck = make_mat("BR_DeckStone", "#8b907f", roughness=0.86, grain_scale=2.0, bevel_boost=0.58, moss_blend=0.22, base_moss=0.16, strata=0.38)
    m_slate = make_mat("BR_Slate", "#4e5a63", roughness=0.90, grain_scale=2.8, bevel_boost=0.42, moss_blend=0.52, base_moss=0.92, base_moss_h=0.38, base_moss_hex="#265f34", strata=0.58)
    m_trim = make_mat("BR_TrimStone", "#d2c3a2", roughness=0.78, grain_scale=2.4, bevel_boost=0.62, moss_blend=0.22, base_moss=0.30, strata=0.24)
    m_pier_trim = make_mat("BR_PierTrim", "#a6a18b", roughness=0.87, grain_scale=2.6, bevel_boost=0.30, moss_blend=0.52, base_moss=0.96, base_moss_h=0.38, base_moss_hex="#296434", strata=0.72)
    m_deck_alt = make_mat("BR_DeckAlt", "#afa78f", roughness=0.84, grain_scale=2.1, bevel_boost=0.60, moss_blend=0.20, base_moss=0.16, strata=0.36)
    m_runner_bronze = make_mat("BR_RunnerAged", "#a6803c", roughness=0.68, metallic=0.34, grain_scale=4.5, bevel_boost=0.30, moss_blend=0.12, base_moss=0.10)
    m_bronze = make_mat("BR_Bronze", "#cfa042", roughness=0.44, metallic=0.72, grain_scale=5.0, bevel_boost=0.38)
    m_moss = make_mat("BR_Moss", "#4c9636", roughness=0.90, grain_scale=4.5, bevel_boost=0.12, is_foliage=True)
    m_rune = make_mat("BR_Rune", "#5ce1f5", roughness=0.12, emission_hex="#22d3ee", emission_strength=2.8)
    m_lantern = make_mat("BR_Lantern", "#ffe59e", roughness=0.12, emission_hex="#fbbf24", emission_strength=3.2)

    span = 36.0
    width = 25.2
    base_z = 2.25
    crown_h = 0.78

    def arch_z(t):
        return base_z + math.sin(t * math.pi) * crown_h

    # Arched masonry deck slabs (12 courses, crisp 1-seg beveled edges -> brighter edge wear & ~55% fewer tris!)
    segs = 12
    for i in range(segs):
        t = (i + 0.5) / segs
        x = (t - 0.5) * span
        z = arch_z(t)
        slope = math.cos(t * math.pi) * crown_h * math.pi / span
        slab_w = span / segs + 0.14
        add_beveled_cube(
            f"Deck_{i}", (x, 0.0, z - 0.44), (slab_w, width, 0.92),
            m_deck if i % 2 == 0 else m_deck_alt, rot=(0.0, -slope, 0.0), bev_w=0.08, segs=1, smooth=False
        )
        # Subtle carved center matte-satin aged bronze runner strip inset flush along lane center (zero glare!)
        add_beveled_cube(
            f"CenterRun_{i}", (x, 0.0, z + 0.025), (slab_w - 0.06, 1.45, 0.08),
            m_runner_bronze if i in (2, 5, 6, 9) else m_slate, rot=(0.0, -slope, 0.0), bev_w=0.02, segs=1, smooth=False
        )
        # Sculpted deeper underside masonry voussoir arch fascia
        arch_thick = 1.15 + 1.25 * (1.0 - math.sin(t * math.pi))
        add_beveled_cube(
            f"SubArch_{i}", (x, 0.0, z - 0.88 - arch_thick * 0.48), (slab_w + 0.10, width - 0.25, arch_thick),
            m_slate, rot=(0.0, -slope, 0.0), bev_w=0.09, segs=1, smooth=False
        )
    # Tapered approach apron curb lips at X = +-18.0 for crisp flush lane transition
    for sx in (-1, 1):
        add_beveled_cube(f"Apron_{sx}", (sx * (span * 0.5 + 0.35), 0.0, base_z - 0.52), (0.95, width + 0.4, 0.62), m_trim, rot=(0.0, sx * 0.22, 0.0), bev_w=0.06, segs=1, smooth=False)

    # 3 heavy river piers with angled gothic cutwater prows + matching triangular bronze-capped crowns (zero floating square overhang!)
    for px in (-10.0, 0.0, 10.0):
        t_p = (px / span) + 0.5
        pz_top = arch_z(t_p) - 0.60
        for side in (-1, 1):
            py = side * (width * 0.5 - 1.35)
            prow_rot_z = math.pi / 2 if side > 0 else -math.pi / 2
            add_beveled_cube(f"Pier_{px}_{side}", (px, py, pz_top * 0.5), (3.4, 3.4, pz_top + 0.2), m_slate, bev_w=0.14, segs=1, smooth=False)
            bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=2.35, radius2=1.62, depth=pz_top + 0.12, location=(px, side * (width * 0.5 + 0.56), (pz_top + 0.12) * 0.5), rotation=(0, 0, prow_rot_z))
            prow = bpy.context.active_object
            prow.scale = (0.82, 1.0, 1.0)
            prow.data.materials.append(m_pier_trim)
            set_flat(prow)
            # Matched triangular bronze prow crown cap seated cleanly flush on top of cutwater cone!
            bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=1.80, radius2=1.52, depth=0.30, location=(px, side * (width * 0.5 + 0.56), pz_top + 0.24), rotation=(0, 0, prow_rot_z))
            pcap = bpy.context.active_object
            pcap.scale = (0.84, 1.04, 1.0)
            pcap.data.materials.append(m_bronze)
            set_flat(pcap)
        add_beveled_cube(f"PierMid_{px}", (px, 0.0, 0.78), (2.6, width - 5.0, 1.56), m_slate, bev_w=0.10, segs=1)

    # Sculpted chiseled stone parapets along north & south edges (+ glowing recessed runes + lean mossy base tufts!)
    rng = random.Random(2027)
    for side in (-1, 1):
        py = side * (width * 0.5 - 0.80)
        for i in range(segs):
            t = (i + 0.5) / segs
            x = (t - 0.5) * span
            z = arch_z(t)
            slope = math.cos(t * math.pi) * crown_h * math.pi / span
            seg_len = span / segs + 0.08
            add_beveled_cube(f"Parapet_{side}_{i}", (x, py, z + 0.74), (seg_len, 1.38, 1.52), m_slate, rot=(0, -slope, 0), bev_w=0.09, segs=1)
            add_beveled_cube(f"Coping_{side}_{i}", (x, py, z + 1.62), (seg_len + 0.08, 1.76, 0.32), m_trim, rot=(0, -slope, 0), bev_w=0.06, segs=1)
            if i in (1, 3, 5, 6, 8, 10):
                add_beveled_cube(f"Butt_{side}_{i}", (x, py + side * 0.48, z + 0.78), (0.98, 0.76, 1.64), m_trim, bev_w=0.06, segs=1)
                add_beveled_cube(f"ButtCap_{side}_{i}", (x, py + side * 0.48, z + 1.68), (1.14, 0.90, 0.22), m_bronze, bev_w=0.04, segs=1)
                add_beveled_cube(f"ButtBoss_{side}_{i}", (x, py + side * 0.84, z + 0.98), (0.34, 0.14, 0.34), m_bronze, rot=(0.0, math.pi / 4, 0.0), bev_w=0.02, segs=1)
                if i in (3, 5, 6, 8):
                    add_beveled_cube(f"Rune_{side}_{i}", (x, py - side * 0.72, z + 0.78), (1.42, 0.16, 0.30), m_rune, rot=(0, -slope, 0), bev_w=0.02, segs=1)
        for mi in range(7):
            mx = -15.0 + mi * 5.0 + rng.uniform(-0.9, 0.9)
            mz = arch_z((mx / span) + 0.5) + 0.14
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.0, location=(mx, py - side * 0.80, mz))
            ms = bpy.context.active_object
            ms.scale = (rng.uniform(0.85, 1.38), rng.uniform(0.38, 0.58), rng.uniform(0.24, 0.40))
            ms.data.materials.append(m_moss)
            set_smooth(ms)
            apply_upward_spherical_normals(ms, center=Vector((mx, py, mz - 0.3)), up_bias=0.72)

    # 4 heroic corner Arcane Bridge Gate Lantern Obelisks
    for sx in (-1, 1):
        for sy in (-1, 1):
            px = sx * (span * 0.5 - 1.2)
            py = sy * (width * 0.5 - 0.88)
            pz = arch_z((px / span) + 0.5)
            add_beveled_cyl(f"LanBase_{sx}_{sy}", 1.56, 1.32, 0.96, (px, py, pz + 0.48), 8, m_slate, (0, 0, math.pi / 8), 0.07, False)
            add_beveled_cyl(f"LanShaft_{sx}_{sy}", 1.12, 0.88, 3.15, (px, py, pz + 2.48), 8, m_trim, (0, 0, math.pi / 8), 0.06, False)
            add_beveled_cyl(f"LanCollar_{sx}_{sy}", 1.22, 1.14, 0.28, (px, py, pz + 4.12), 8, m_bronze, (0, 0, math.pi / 8), 0.04, False)
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.66, location=(px, py, pz + 4.92))
            gem = bpy.context.active_object
            gem.scale = (0.80, 0.80, 1.36)
            gem.data.materials.append(m_lantern if sy > 0 else m_rune)
            set_flat(gem)
            for ci in range(4):
                ca = ci * (math.pi / 2) + math.pi / 4
                add_beveled_cube(f"Cage_{sx}_{sy}_{ci}", (px + math.cos(ca) * 0.78, py + math.sin(ca) * 0.78, pz + 4.92), (0.18, 0.18, 1.30), m_bronze, bev_w=0.02, segs=1)
            add_beveled_cyl(f"LanRoof_{sx}_{sy}", 1.54, 0.30, 0.96, (px, py, pz + 5.96), 8, m_slate, (0, 0, math.pi / 8), 0.06, False)
            add_beveled_cyl(f"LanFin_{sx}_{sy}", 0.28, 0.04, 0.82, (px, py, pz + 6.76), 6, m_bronze, (0, 0, 0), 0.02, False)

    export_glb("botw_river_bridge.glb", tex_size=1024, samples=18)


# ---------------------------------------------------------------------------
# 2. BOTW_TOWER (Summoner's Rift fluted limestone turret w/ angular merlons & runes)
# ---------------------------------------------------------------------------
def build_botw_tower():
    clear_scene()
    # v=89 sunlit cream-ochre stone warmth, mossy slate plinth & satin crest gold (0 extra tris!)
    m_stone_main = make_mat("TowerLimestone", "#dcd1b4", roughness=0.83, grain_scale=3.0, bevel_boost=0.46, moss_blend=0.20, base_moss=0.34, base_moss_h=0.30, base_moss_hex="#3f7834", strata=0.24)
    m_stone_dark = make_mat("TowerBaseStone", "#636d70", roughness=0.88, grain_scale=3.2, bevel_boost=0.44, moss_blend=0.38, base_moss=0.70, base_moss_h=0.34, base_moss_hex="#2f6834", strata=0.34)
    m_stone_trim = make_mat("TowerTrimStone", "#ece2c6", roughness=0.77, grain_scale=2.6, bevel_boost=0.50, moss_blend=0.12, base_moss=0.16, base_moss_h=0.26, base_moss_hex="#447c36")
    m_bronze = make_mat("TowerBronze", "#daa440", roughness=0.40, metallic=0.74, grain_scale=5.0, bevel_boost=0.42)
    m_bronze_dark = make_mat("TowerBronzeDark", "#6b5028", roughness=0.48, metallic=0.68, grain_scale=4.5, bevel_boost=0.32)
    m_moss = make_mat("TowerMoss", "#5aa438", roughness=0.88, grain_scale=4.5, bevel_boost=0.12, is_foliage=True)
    m_crystal = make_mat("TowerCrystal", "#54e6ff", roughness=0.12, emission_hex="#22d3ee", emission_strength=3.4)

    add_beveled_cyl("Plinth_0", 3.05, 2.82, 0.58, (0, 0, 0.29), 8, m_stone_dark, (0, 0, math.pi / 8), 0.07, False)
    add_beveled_cyl("Plinth_1", 2.52, 2.28, 0.68, (0, 0, 0.88), 8, m_stone_main, (0, 0, math.pi / 8), 0.06, False)
    add_beveled_cyl("Plinth_Collar", 2.38, 2.32, 0.20, (0, 0, 1.28), 8, m_bronze_dark, (0, 0, math.pi / 8), 0.04, False)

    rng = random.Random(42)
    for i in range(8):
        ang = (i / 8.0) * math.tau + rng.uniform(-0.14, 0.14)
        dist = rng.uniform(2.12, 2.68)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(math.cos(ang) * dist, math.sin(ang) * dist, 0.45 + rng.uniform(0, 0.22)))
        m = bpy.context.active_object
        m.scale = (rng.uniform(0.45, 0.72), rng.uniform(0.35, 0.62), rng.uniform(0.20, 0.32))
        m.data.materials.append(m_moss)
        set_smooth(m)
        apply_upward_spherical_normals(m, center=Vector((0, 0, 0.2)), up_bias=0.70)

    add_beveled_cyl("Shaft_Lower", 1.92, 1.58, 3.0, (0, 0, 2.82), 8, m_stone_main, (0, 0, math.pi / 8), 0.05, False)
    add_beveled_cyl("Mid_Belt", 1.78, 1.70, 0.32, (0, 0, 4.38), 8, m_bronze, (0, 0, math.pi / 8), 0.04, False)
    add_beveled_cyl("Shaft_Upper", 1.56, 1.36, 2.25, (0, 0, 5.58), 8, m_stone_trim, (0, 0, math.pi / 8), 0.05, False)
    add_beveled_cyl("Rune_Glow_Mid", 1.73, 1.73, 0.12, (0, 0, 4.38), 16, m_crystal, (0, 0, 0), 0.0, True)

    for i in range(8):
        ang = (i / 8.0) * math.tau
        rib = add_beveled_cube(f"Buttress_{i}", (math.cos(ang) * 1.74, math.sin(ang) * 1.74, 3.74), (0.30, 0.56, 5.20), m_stone_dark if i % 2 == 0 else m_stone_main, (0, 0, ang + math.pi / 2), 0.05, 2, False)
        for v in rib.data.vertices:
            t = (v.co.z - 1.1) / 5.20
            v.co.x = math.cos(ang) * (1.74 + (0.14 - 0.14 * t)) + (v.co.x - math.cos(ang) * 1.74)
        add_beveled_cube(f"RibCap_{i}", (math.cos(ang) * 1.56, math.sin(ang) * 1.56, 6.32), (0.34, 0.46, 0.28), m_bronze, (0, 0, ang + math.pi / 2), 0.04, 2, False)

    add_beveled_cyl("Crown_Base", 1.40, 2.15, 0.68, (0, 0, 6.98), 8, m_stone_dark, (0, 0, math.pi / 8), 0.06, False)
    add_beveled_cyl("Crown_Collar", 2.22, 2.22, 0.24, (0, 0, 7.40), 8, m_bronze, (0, 0, math.pi / 8), 0.04, False)
    add_beveled_cyl("Crown_Gallery", 2.06, 2.10, 0.60, (0, 0, 7.76), 8, m_stone_main, (0, 0, math.pi / 8), 0.05, False)
    add_beveled_cyl("Crown_Rune", 2.14, 2.14, 0.13, (0, 0, 7.76), 16, m_crystal, (0, 0, 0), 0.0, True)
    add_beveled_cyl("Crown_TopTrim", 2.18, 2.12, 0.14, (0, 0, 8.08), 8, m_bronze, (0, 0, math.pi / 8), 0.03, False)

    for i in range(8):
        ang = (i / 8.0) * math.tau + math.pi / 8
        add_beveled_cube(f"CrownProng_{i}", (math.cos(ang) * 1.98, math.sin(ang) * 1.98, 8.42), (0.62, 0.36, 0.96), m_stone_trim, (0, 0, ang + math.pi / 2), 0.05, 2, False)
        add_beveled_cyl(f"CrownSpire_{i}", 0.15, 0.03, 0.72, (math.cos(ang) * 2.12, math.sin(ang) * 2.12, 9.12), 4, m_bronze, (math.sin(ang) * 0.22, -math.cos(ang) * 0.22, ang), 0.0, False)

    add_beveled_cyl("Pedestal_Top", 0.96, 0.68, 0.46, (0, 0, 8.24), 8, m_bronze_dark, (0, 0, 0), 0.04, False)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.50, location=(0, 0, 9.24))
    core = bpy.context.active_object
    core.scale = (0.82, 0.82, 1.52)
    core.data.materials.append(m_crystal)
    set_flat(core)

    export_glb("botw_tower.glb", tex_size=1024, samples=16)


# ---------------------------------------------------------------------------
# 3. BOTW_TREE_BROADLEAF (SOFT ROUNDED PAINTERLY Summoner's Rift Oak!)
# ---------------------------------------------------------------------------
def build_fluffy_puff(name, loc, scale, seed, mat, canopy_center, subdiv=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    sx, sy, sz = scale
    for v in obj.data.vertices:
        p = v.co
        bump = (
            1.0
            + 0.15 * math.sin(p.x * 3.4 + seed) * math.cos(p.y * 3.1 + seed * 0.7)
            + 0.09 * math.sin(p.z * 4.2 + p.x * 2.0 + seed * 1.3)
        )
        z_squash = 0.74 if p.z < 0 else 1.06
        v.co = Vector((p.x * sx * bump, p.y * sy * bump, p.z * sz * bump * z_squash))
    obj.data.materials.append(mat)
    set_smooth(obj)
    apply_upward_spherical_normals(obj, center=canopy_center, up_bias=0.64)
    return obj


def build_botw_tree_broadleaf():
    clear_scene()
    # v=93 unified golden-hour sunlit oak crown -> cool indigo-emerald shadow depth + mossy oak roots (0 extra tris!)
    m_bark = make_mat("BotW_Bark", "#724d30", roughness=0.92, grain_scale=6.2, bevel_boost=0.14, moss_blend=0.32, base_moss=0.52, base_moss_h=0.34, base_moss_hex="#3b7434")
    m_leaf_main = make_mat("BotW_LeafMain", "#3f9238", roughness=0.79, grain_scale=3.2, bevel_boost=0.12, is_foliage=True)
    m_leaf_hi = make_mat("BotW_LeafHi", "#68bc42", roughness=0.74, grain_scale=3.2, bevel_boost=0.15, is_foliage=True)
    m_leaf_sun = make_mat("BotW_LeafSun", "#8fcf48", roughness=0.69, grain_scale=3.0, bevel_boost=0.18, is_foliage=True)
    m_leaf_deep = make_mat("BotW_LeafDeep", "#1c4a3c", roughness=0.86, grain_scale=3.0, bevel_boost=0.08, is_foliage=True)
    m_moss = make_mat("BotW_RootMoss", "#5ea83a", roughness=0.88, grain_scale=4.2, bevel_boost=0.12, is_foliage=True)

    trunk_pts = [
        Vector((0.0, 0.0, 0.0)),
        Vector((0.08, -0.04, 0.9)),
        Vector((0.18, 0.08, 2.0)),
        Vector((0.08, 0.14, 3.15)),
        Vector((-0.04, 0.08, 4.15)),
    ]
    build_tapered_branch("Trunk", trunk_pts, [0.66, 0.44, 0.35, 0.28, 0.20], 9, m_bark)

    for i in range(4):
        ang = i * (math.tau / 4) + 0.35
        rpts = [
            Vector((math.cos(ang) * 0.92, math.sin(ang) * 0.92, -0.04)),
            Vector((math.cos(ang) * 0.50, math.sin(ang) * 0.50, 0.34)),
            Vector((math.cos(ang) * 0.22, math.sin(ang) * 0.22, 0.80)),
        ]
        build_tapered_branch(f"Root_{i}", rpts, [0.15, 0.24, 0.26], 6, m_bark)

    limbs = [
        ([Vector((0.12, 0.06, 2.65)), Vector((0.92, 0.44, 3.48)), Vector((1.54, 0.68, 4.10))], [0.22, 0.16, 0.10]),
        ([Vector((0.06, 0.12, 2.85)), Vector((-0.86, 0.58, 3.68)), Vector((-1.48, 0.82, 4.24))], [0.21, 0.15, 0.09]),
        ([Vector((0.02, 0.05, 3.00)), Vector((-0.18, -0.92, 3.74)), Vector((-0.26, -1.52, 4.30))], [0.20, 0.14, 0.09]),
        ([Vector((0.05, 0.10, 2.95)), Vector((0.35, 0.92, 3.70)), Vector((0.46, 1.48, 4.22))], [0.19, 0.13, 0.09]),
    ]
    for i, (pts, rads) in enumerate(limbs):
        build_tapered_branch(f"Limb_{i}", pts, rads, 7, m_bark)

    canopy_center = Vector((0.0, 0.0, 4.15))
    puffs = [
        ("Puff_Crown",  (0.02,  0.08, 5.28), (1.78, 1.62, 1.32), 11, m_leaf_hi, 3),
        ("Puff_TopR",   (1.28,  0.52, 4.68), (1.48, 1.38, 1.12), 23, m_leaf_main, 3),
        ("Puff_TopL",   (-1.32, 0.64, 4.76), (1.54, 1.36, 1.14), 37, m_leaf_main, 3),
        ("Puff_Front",  (-0.18, -1.30, 4.56), (1.48, 1.32, 1.08), 51, m_leaf_hi, 3),
        ("Puff_Back",   (0.32,  1.34, 4.56), (1.46, 1.28, 1.04), 67, m_leaf_main, 3),
        ("Puff_LowR",   (1.52, -0.54, 3.86), (1.24, 1.18, 0.90), 83, m_leaf_deep, 2),
        ("Puff_LowL",   (-1.42, -0.64, 3.92), (1.26, 1.16, 0.90), 97, m_leaf_deep, 2),
        ("Puff_LowB",   (0.92,  1.16, 3.88), (1.16, 1.08, 0.86), 113, m_leaf_deep, 2),
        ("Puff_MidHi",  (-0.56, -0.32, 5.66), (1.18, 1.10, 0.88), 127, m_leaf_sun, 2),
        ("Puff_SunCrest", (0.64, -0.24, 5.82), (1.06, 0.96, 0.82), 149, m_leaf_sun, 2),
    ]
    for name, loc, scale, seed, mat, sd_lvl in puffs:
        build_fluffy_puff(name, loc, scale, seed, mat, canopy_center, subdiv=sd_lvl)

    # Mossy emerald cushion hugging root buttresses for BotW grounding
    for mi in range(3):
        ma = mi * (math.tau / 3.0) + 0.65
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.42, location=(math.cos(ma) * 0.56, math.sin(ma) * 0.56, 0.16))
        ms = bpy.context.active_object
        ms.scale = (1.18, 0.88, 0.45)
        ms.data.materials.append(m_moss)
        set_smooth(ms)
        apply_upward_spherical_normals(ms, center=Vector((0, 0, 0.0)), up_bias=0.74)

    export_glb("botw_tree_broadleaf.glb", tex_size=512, samples=14)


# ---------------------------------------------------------------------------
# 4. BOTW_TREE_PINE (SOFT scalloped painterly pine — 5 lush tiers!)
# ---------------------------------------------------------------------------
def build_pine_tier(name, z_base, height, r_bot, r_top, lobes, seed, mat, center):
    bm = bmesh.new()
    segs = lobes * 5
    rings = 4
    ring_verts = []
    for ri in range(rings + 1):
        t = ri / rings
        r_ring = r_bot * (1.0 - t) + r_top * t
        if ri == 0:
            r_ring *= 1.10
        z_ring = z_base + t * height
        verts = []
        for s in range(segs):
            ang = (s / segs) * math.tau + seed * 0.42
            lobe_wave = 0.5 + 0.5 * math.cos(ang * lobes)
            scallop_r = r_ring * (0.76 + 0.34 * lobe_wave * (1.0 - 0.5 * t))
            droop_z = -0.24 * (1.0 - t) * lobe_wave
            verts.append(bm.verts.new(Vector((
                math.cos(ang) * scallop_r,
                math.sin(ang) * scallop_r,
                z_ring + droop_z,
            ))))
        ring_verts.append(verts)
    for ri in range(rings):
        r0, r1 = ring_verts[ri], ring_verts[ri + 1]
        for s in range(segs):
            s2 = (s + 1) % segs
            bm.faces.new((r0[s], r0[s2], r1[s2], r1[s]))
    bot_c = bm.verts.new(Vector((0, 0, z_base + 0.16)))
    top_c = bm.verts.new(Vector((0, 0, z_base + height + 0.14)))
    for s in range(segs):
        s2 = (s + 1) % segs
        bm.faces.new((ring_verts[0][s2], ring_verts[0][s], bot_c))
        bm.faces.new((ring_verts[-1][s], ring_verts[-1][s2], top_c))
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = link_obj(name, mesh, mat)
    apply_upward_spherical_normals(obj, center=center, up_bias=0.60)
    return obj


def build_botw_tree_pine():
    clear_scene()
    m_bark = make_mat("BotW_PineBark", "#64432e", roughness=0.92, grain_scale=6.0, bevel_boost=0.14, moss_blend=0.28, base_moss=0.46, base_moss_h=0.34, base_moss_hex="#366c36")
    # v=93 unified golden-hour warm pine tips <-> cool indigo-teal root skirt (0 extra tris!)
    m_p0 = make_mat("BotW_PineSkirt", "#183b42", roughness=0.86, grain_scale=3.4, bevel_boost=0.08, is_foliage=True)
    m_p1 = make_mat("BotW_PineDark", "#215346", roughness=0.82, grain_scale=3.4, bevel_boost=0.10, is_foliage=True)
    m_p2 = make_mat("BotW_PineMid", "#348248", roughness=0.78, grain_scale=3.4, bevel_boost=0.12, is_foliage=True)
    m_p3 = make_mat("BotW_PineHigh", "#56a946", roughness=0.73, grain_scale=3.4, bevel_boost=0.15, is_foliage=True)
    m_p4 = make_mat("BotW_PineTip", "#90cf4a", roughness=0.69, grain_scale=3.4, bevel_boost=0.18, is_foliage=True)
    m_moss = make_mat("BotW_PineMoss", "#4c923a", roughness=0.88, grain_scale=4.2, bevel_boost=0.10, is_foliage=True)

    trunk_pts = [
        Vector((0, 0, 0)),
        Vector((0.03, 0.01, 2.2)),
        Vector((-0.02, 0.02, 4.6)),
        Vector((0, 0, 6.8)),
    ]
    build_tapered_branch("PineTrunk", trunk_pts, [0.50, 0.32, 0.19, 0.08], 8, m_bark)

    # Lean mossy base collar grounding pine cleanly onto meadows & hill flanks
    for mi in range(3):
        ma = mi * (math.tau / 3.0) + 0.4
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.38, location=(math.cos(ma) * 0.44, math.sin(ma) * 0.44, 0.14))
        ms = bpy.context.active_object
        ms.scale = (1.15, 0.88, 0.42)
        ms.data.materials.append(m_moss)
        set_smooth(ms)
        apply_upward_spherical_normals(ms, center=Vector((0, 0, 0.0)), up_bias=0.72)

    center = Vector((0, 0, 4.4))
    build_pine_tier("Tier_0", 1.72, 2.20, 2.46, 0.72, 7, 1, m_p0, center)
    build_pine_tier("Tier_1", 3.08, 2.02, 2.02, 0.58, 7, 2, m_p1, center)
    build_pine_tier("Tier_2", 4.38, 1.88, 1.64, 0.44, 6, 3, m_p2, center)
    build_pine_tier("Tier_3", 5.64, 1.70, 1.24, 0.30, 6, 4, m_p3, center)
    build_pine_tier("Tier_4", 6.76, 1.56, 0.84, 0.06, 5, 5, m_p4, center)

    export_glb("botw_tree_pine.glb", tex_size=512, samples=14)


# ---------------------------------------------------------------------------
# 5. BOTW_BOULDER (SHARP CHISELED ANGULAR Summoner's Rift Cliff Rock!)
# Hard dichotomy vs soft rounded trees: planar-chiseled bevel facets + moss cap
# ---------------------------------------------------------------------------
def make_chiseled_rock(name, loc, scale, seed, mat, cuts=14):
    rng = random.Random(seed)
    bm = bmesh.new()
    # Start from subdivided icosphere (ZERO raw cube end-faces!)
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.25)
    for _ in range(cuts):
        n = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.65, 1.0))).normalized()
        dist = rng.uniform(0.68, 1.02)
        plane_co = n * dist
        geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
        res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=plane_co, plane_no=n, clear_outer=True)
        cut_edges = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        if cut_edges:
            try:
                bmesh.ops.contextual_create(bm, geom=cut_edges)
            except Exception:
                pass
    geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
    res_b = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector((0, 0, -0.52)), plane_no=Vector((0, 0, -1)), clear_outer=True)
    base_edges = [e for e in res_b["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
    if base_edges:
        try:
            bmesh.ops.contextual_create(bm, geom=base_edges)
        except Exception:
            pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.02)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bev = obj.modifiers.new("Bev", "BEVEL")
    bev.width = 0.032
    bev.segments = 1
    bev.use_clamp_overlap = True
    bev.limit_method = "ANGLE"
    bev.angle_limit = math.radians(24)
    bpy.ops.object.modifier_apply(modifier="Bev")
    obj.data.materials.append(mat)
    set_flat(obj)
    return obj


def build_botw_boulder():
    clear_scene()
    # v=90 lifted sunlit Hyrule limestone-moss warmth (0 extra tris!)
    m_rock = make_mat("BotW_BoulderSlate", "#7d8074", roughness=0.88, grain_scale=3.4, bevel_boost=0.52, moss_blend=0.92, base_moss=0.52, base_moss_h=0.36, base_moss_hex="#2b6430", strata=0.68)
    m_rock_dark = make_mat("BotW_BoulderDark", "#535d62", roughness=0.92, grain_scale=3.6, bevel_boost=0.48, moss_blend=0.82, base_moss=0.56, base_moss_h=0.36, base_moss_hex="#275c2f", strata=0.72)
    m_rock_hi = make_mat("BotW_BoulderWarm", "#9a957f", roughness=0.85, grain_scale=3.0, bevel_boost=0.52, moss_blend=0.88, base_moss=0.42, base_moss_h=0.34, base_moss_hex="#346f32", strata=0.60)

    make_chiseled_rock("BoulderMain", (0.0, 0.0, 0.65), (1.42, 1.12, 1.18), 17, m_rock, cuts=15)
    make_chiseled_rock("BoulderShoulder", (1.02, 0.42, 0.36), (0.88, 0.74, 0.76), 31, m_rock_dark, cuts=13)
    make_chiseled_rock("BoulderShard", (-0.98, -0.38, 0.32), (0.72, 0.60, 0.70), 53, m_rock_dark, cuts=12)
    make_chiseled_rock("BoulderLedge", (0.28, -0.78, 0.34), (0.74, 0.62, 0.52), 83, m_rock_hi, cuts=10)

    export_glb("botw_boulder.glb", tex_size=512, samples=16)


# ---------------------------------------------------------------------------
# 6. BOTW_BASE_FOUNTAIN (Terraced octagonal lotus basin + chalice crystal spire)
# ---------------------------------------------------------------------------
def build_botw_base_fountain():
    clear_scene()
    # v=88 sunlit BotW mossy warmth on limestone basin, slate plinth & satin bronze
    m_stone = make_mat("FntLimestone", "#dacfb4", roughness=0.82, grain_scale=2.8, bevel_boost=0.46, moss_blend=0.22, base_moss=0.38, base_moss_h=0.34, base_moss_hex="#417a34", strata=0.24)
    m_dark = make_mat("FntBaseStone", "#6d736e", roughness=0.88, grain_scale=3.0, bevel_boost=0.44, moss_blend=0.38, base_moss=0.68, base_moss_h=0.38, base_moss_hex="#346c36", strata=0.34)
    m_trim = make_mat("FntTrimStone", "#e8dec4", roughness=0.77, grain_scale=2.4, bevel_boost=0.50, moss_blend=0.18, base_moss=0.22, base_moss_h=0.28, base_moss_hex="#457e36")
    m_bronze = make_mat("FntBronze", "#d8a642", roughness=0.40, metallic=0.72, grain_scale=5.0, bevel_boost=0.38)
    m_moss = make_mat("FntMoss", "#5ca838", roughness=0.88, grain_scale=4.5, bevel_boost=0.14, is_foliage=True)
    m_water = make_mat("FntWater", "#1fb8da", roughness=0.12, emission_hex="#18b4dc", emission_strength=1.05)
    m_crystal = make_mat("FntCrystal", "#72ecff", roughness=0.10, emission_hex="#22d3ee", emission_strength=3.4)

    add_beveled_cyl("Step0", 5.85, 5.55, 0.34, (0, 0, 0.17), 8, m_dark, (0, 0, math.pi / 8), 0.06, False)
    add_beveled_cyl("Step1", 4.95, 4.65, 0.36, (0, 0, 0.51), 8, m_stone, (0, 0, math.pi / 8), 0.06, False)
    bpy.ops.mesh.primitive_torus_add(major_segments=24, minor_segments=10, major_radius=3.95, minor_radius=0.46, location=(0, 0, 0.94))
    rim = bpy.context.active_object
    rim.data.materials.append(m_trim)
    set_smooth(rim)
    bpy.ops.mesh.primitive_torus_add(major_segments=24, minor_segments=8, major_radius=3.95, minor_radius=0.13, location=(0, 0, 1.35))
    gtrim = bpy.context.active_object
    gtrim.data.materials.append(m_bronze)
    set_smooth(gtrim)

    add_beveled_cyl("WaterPool", 3.62, 3.62, 0.24, (0, 0, 0.80), 24, m_water, (0, 0, 0), 0.0, True)
    # Concentric water ripple accent ring inside lower healing pool
    bpy.ops.mesh.primitive_torus_add(major_segments=28, minor_segments=6, major_radius=2.25, minor_radius=0.055, location=(0, 0, 0.92))
    rip = bpy.context.active_object
    rip.data.materials.append(m_crystal)
    set_smooth(rip)
    add_beveled_cyl("SpireBase", 1.24, 0.74, 1.50, (0, 0, 1.55), 8, m_stone, (0, 0, math.pi / 8), 0.05, False)
    add_beveled_cyl("SpireShaft", 0.58, 0.42, 1.65, (0, 0, 2.86), 8, m_trim, (0, 0, math.pi / 8), 0.04, False)
    add_beveled_cyl("UpperBowl", 0.54, 1.56, 0.72, (0, 0, 3.38), 16, m_stone, (0, 0, 0), 0.05, True)
    add_beveled_cyl("UpperWater", 1.36, 1.26, 0.18, (0, 0, 3.68), 16, m_water, (0, 0, 0), 0.0, True)
    bpy.ops.mesh.primitive_torus_add(major_segments=20, minor_segments=8, major_radius=1.50, minor_radius=0.10, location=(0, 0, 3.72))
    ut = bpy.context.active_object
    ut.data.materials.append(m_bronze)
    set_smooth(ut)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.54, location=(0, 0, 5.05))
    cr = bpy.context.active_object
    cr.scale = (0.72, 0.72, 1.56)
    cr.data.materials.append(m_crystal)
    set_flat(cr)

    # 4 graceful curved bronze scroll buttress ribs cradling upper chalice bowl
    for i in range(4):
        a = (i / 4.0) * math.tau + math.pi / 4
        spts = [
            Vector((math.cos(a) * 1.65, math.sin(a) * 1.65, 1.05)),
            Vector((math.cos(a) * 1.48, math.sin(a) * 1.48, 2.05)),
            Vector((math.cos(a) * 0.85, math.sin(a) * 0.85, 2.95)),
            Vector((math.cos(a) * 1.32, math.sin(a) * 1.32, 3.45)),
        ]
        build_tapered_branch(f"ScrollRib_{i}", spts, [0.22, 0.16, 0.12, 0.16], 7, m_bronze)

    for i in range(8):
        a = (i / 8.0) * math.tau
        if i % 2 == 0:
            add_beveled_cube(f"Spout_{i}", (math.cos(a) * 4.48, math.sin(a) * 4.48, 0.68), (0.95, 0.58, 0.56), m_trim, (0, 0, a), 0.05, 2, False)
            add_beveled_cube(f"SpoutLip_{i}", (math.cos(a) * 4.22, math.sin(a) * 4.22, 1.06), (0.64, 0.34, 0.16), m_bronze, (0, 0, a), 0.02, 1, False)
        else:
            add_beveled_cube(f"CopingBlock_{i}", (math.cos(a) * 4.02, math.sin(a) * 4.02, 1.38), (0.58, 0.92, 0.18), m_trim, (0, 0, a), 0.04, 2, False)
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.62, location=(math.cos(a) * 4.55, math.sin(a) * 4.55, 0.58))
            pt = bpy.context.active_object
            pt.scale = (1.20, 0.72, 0.44)
            pt.rotation_euler = (0, 0, a)
            pt.data.materials.append(m_moss)
            set_smooth(pt)
            apply_upward_spherical_normals(pt, center=Vector((0, 0, 0.2)), up_bias=0.72)

    export_glb("botw_base_fountain.glb", tex_size=1024, samples=16)


# ---------------------------------------------------------------------------
# 7. BOTW_NEXUS (Stepped 12-sided carved sanctum dais + 4 sweeping arch ribs)
# ---------------------------------------------------------------------------
def build_botw_nexus():
    clear_scene()
    # v=89 sunlit cream-ochre sanctum warmth, mossy slate dais & satin crest gold (0 extra tris!)
    m_stone = make_mat("NxLimestone", "#dad0b4", roughness=0.82, grain_scale=2.8, bevel_boost=0.46, moss_blend=0.20, base_moss=0.36, base_moss_h=0.34, base_moss_hex="#3f7834", strata=0.24)
    m_dark = make_mat("NxDarkStone", "#626a6c", roughness=0.88, grain_scale=3.0, bevel_boost=0.44, moss_blend=0.36, base_moss=0.68, base_moss_h=0.36, base_moss_hex="#2f6634", strata=0.32)
    m_trim = make_mat("NxTrim", "#ece2c4", roughness=0.76, grain_scale=2.4, bevel_boost=0.52, moss_blend=0.14, base_moss=0.18, base_moss_h=0.28, base_moss_hex="#447c36")
    m_bronze = make_mat("NxBronze", "#dea840", roughness=0.40, metallic=0.74, grain_scale=5.0, bevel_boost=0.44)
    m_moss = make_mat("NxMoss", "#5ca838", roughness=0.88, grain_scale=4.5, bevel_boost=0.14, is_foliage=True)
    m_rune = make_mat("NxRune", "#60e8ff", roughness=0.12, emission_hex="#22d3ee", emission_strength=2.6)

    add_beveled_cyl("Dais0", 4.75, 4.42, 0.46, (0, 0, 0.23), 12, m_dark, (0, 0, 0), 0.07, False)
    # 12 chamfered plinth fascia buttress blocks ringing outer sanctum dais
    for bi in range(12):
        ba = (bi / 12.0) * math.tau
        add_beveled_cube(f"DaisButt_{bi}", (math.cos(ba) * 4.58, math.sin(ba) * 4.58, 0.22), (0.48, 0.62, 0.44), m_stone if bi % 2 == 0 else m_dark, (0, 0, ba), 0.04, 2, False)
    add_beveled_cyl("Dais1", 3.72, 3.42, 0.48, (0, 0, 0.68), 12, m_stone, (0, 0, 0), 0.06, False)
    bpy.ops.mesh.primitive_torus_add(major_segments=28, minor_segments=8, major_radius=3.52, minor_radius=0.16, location=(0, 0, 0.92))
    t = bpy.context.active_object
    t.data.materials.append(m_bronze)
    set_smooth(t)
    # Recessed bronze compass inlay & subtle glowing arcane core ring on walkable dais floor
    bpy.ops.mesh.primitive_torus_add(major_segments=28, minor_segments=6, major_radius=1.92, minor_radius=0.075, location=(0, 0, 0.94))
    cr_ring = bpy.context.active_object
    cr_ring.data.materials.append(m_rune)
    set_smooth(cr_ring)
    for si in range(4):
        sa = (si / 4.0) * math.tau
        add_beveled_cube(f"Spoke_{si}", (math.cos(sa) * 2.55, math.sin(sa) * 2.55, 0.93), (1.35, 0.24, 0.08), m_bronze, (0, 0, sa), 0.02, 1)
        # 4 sculpted outer crystal anchor plinth spurs around lower step
        add_beveled_cyl(f"Spur_{si}", 0.56, 0.34, 1.38, (math.cos(sa) * 4.55, math.sin(sa) * 4.55, 0.72), 6, m_dark, (0, 0, sa), 0.04, False)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.28, location=(math.cos(sa) * 4.55, math.sin(sa) * 4.55, 1.62))
        spg = bpy.context.active_object
        spg.scale = (0.72, 0.72, 1.48)
        spg.data.materials.append(m_rune)
        set_flat(spg)

    # Upper hovering carved bronze halo collar framing the nexus crystal
    bpy.ops.mesh.primitive_torus_add(major_segments=24, minor_segments=8, major_radius=1.50, minor_radius=0.12, location=(0, 0, 5.42))
    halo = bpy.context.active_object
    halo.data.materials.append(m_bronze)
    set_smooth(halo)

    for i in range(4):
        a = (i / 4.0) * math.tau + math.pi / 4
        pts = [
            Vector((math.cos(a) * 3.22, math.sin(a) * 3.22, 0.85)),
            Vector((math.cos(a) * 3.58, math.sin(a) * 3.58, 2.42)),
            Vector((math.cos(a) * 2.62, math.sin(a) * 2.62, 4.12)),
            Vector((math.cos(a) * 1.48, math.sin(a) * 1.48, 5.40)),
        ]
        build_tapered_branch(f"Arch_{i}", pts, [0.50, 0.44, 0.34, 0.22], 8, m_trim)
        add_beveled_cyl(f"ArchClasp_{i}", 0.56, 0.52, 0.26, (math.cos(a) * 3.52, math.sin(a) * 3.52, 2.38), 8, m_bronze, (0, 0, a), 0.04, False)
        add_beveled_cyl(f"ArchFin_{i}", 0.36, 0.14, 0.56, (math.cos(a) * 1.48, math.sin(a) * 1.48, 5.66), 8, m_bronze, (0, 0, a), 0.04, False)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.52, location=(math.cos(a) * 3.92, math.sin(a) * 3.92, 0.46))
        ms = bpy.context.active_object
        ms.scale = (1.12, 0.86, 0.46)
        ms.data.materials.append(m_moss)
        set_smooth(ms)
        apply_upward_spherical_normals(ms, center=Vector((0, 0, 0.2)), up_bias=0.72)

    export_glb("botw_nexus.glb", tex_size=1024, samples=16)


# ---------------------------------------------------------------------------
# 8. BOTW_BASE_GATE (Battered piers + pointed segmented masonry arch + flared gable)
# ---------------------------------------------------------------------------
def build_botw_base_gate(is_red=False):
    clear_scene()
    if is_red:
        # v=89 dedicated crimson-tile roof & warm sunlit ochre-stone/mossy plinth + satin crest gold (zero navy bleed!)
        m_stone = make_mat("GtRedLimestone", "#d8bfa4", roughness=0.83, grain_scale=2.8, bevel_boost=0.46, moss_blend=0.16, base_moss=0.30, base_moss_h=0.30, base_moss_hex="#467236", strata=0.22)
        m_dark = make_mat("GtRedDark", "#5e504e", roughness=0.88, grain_scale=3.0, bevel_boost=0.44, moss_blend=0.28, base_moss=0.58, base_moss_h=0.36, base_moss_hex="#3a6434", strata=0.32)
        m_roof = make_mat("GtRedRoof", "#882a27", roughness=0.66, grain_scale=3.8, bevel_boost=0.34, moss_blend=0.06, base_moss=0.0, strata=0.56)
        m_wood = make_mat("GtRedWood", "#4f3224", roughness=0.86, grain_scale=5.0, bevel_boost=0.22, moss_blend=0.0, base_moss=0.0)
        m_gold = make_mat("GtRedGold", "#e2a840", roughness=0.40, metallic=0.74, grain_scale=5.0, bevel_boost=0.44)
        m_rune = make_mat("GtRedRune", "#ff8a44", roughness=0.14, emission_hex="#ef4444", emission_strength=3.0)
        out_name = "botw_base_gate_red.glb"
    else:
        # v=89 sunlit cream-ochre stone warmth, cool mossy slate plinth & satin crest gold (preserves botw_base_gate.glb!)
        m_stone = make_mat("GtLimestone", "#ddd1b4", roughness=0.83, grain_scale=2.8, bevel_boost=0.46, moss_blend=0.18, base_moss=0.32, base_moss_h=0.30, base_moss_hex="#407a34", strata=0.22)
        m_dark = make_mat("GtDark", "#68706e", roughness=0.88, grain_scale=3.0, bevel_boost=0.44, moss_blend=0.34, base_moss=0.66, base_moss_h=0.36, base_moss_hex="#316834", strata=0.32)
        m_roof = make_mat("GtRoof", "#2b5882", roughness=0.64, grain_scale=3.8, bevel_boost=0.32, moss_blend=0.08, base_moss=0.0, strata=0.56)
        m_wood = make_mat("GtWood", "#5d3f28", roughness=0.86, grain_scale=5.0, bevel_boost=0.22, moss_blend=0.0, base_moss=0.0)
        m_gold = make_mat("GtGold", "#dca740", roughness=0.40, metallic=0.74, grain_scale=5.0, bevel_boost=0.44)
        m_rune = make_mat("GtRune", "#5ce1f5", roughness=0.14, emission_hex="#22d3ee", emission_strength=2.8)
        out_name = "botw_base_gate.glb"

    for sd in (-1, 1):
        add_beveled_cyl(f"Base_{sd}", 1.62, 1.48, 0.72, (0, sd * 3.25, 0.36), 8, m_dark, (0, 0, math.pi / 8), 0.06, False)
        add_beveled_cyl(f"Pier_{sd}", 1.38, 1.12, 5.15, (0, sd * 3.25, 3.05), 8, m_stone, (0, 0, math.pi / 8), 0.06, False)
        # Fluted front/back architectural pilasters & gilded capital springline collar
        for fx in (-1, 1):
            add_beveled_cube(f"Pil_{sd}_{fx}", (fx * 1.16, sd * 3.25, 2.95), (0.34, 0.62, 4.35), m_dark, bev_w=0.04, segs=1)
        add_beveled_cyl(f"Belt_{sd}", 1.28, 1.22, 0.24, (0, sd * 3.25, 4.45), 8, m_gold, (0, 0, math.pi / 8), 0.03, False)
        add_beveled_cyl(f"CapCollar_{sd}", 1.40, 1.32, 0.28, (0, sd * 3.25, 5.12), 8, m_gold, (0, 0, math.pi / 8), 0.03, False)

    # Seamless solid pointed gothic masonry arch voussoirs (ZERO triangular gaps!)
    n_v = 11
    for i in range(n_v):
        t = i / (n_v - 1)
        ang = -math.pi * 0.48 + t * math.pi * 0.96
        py = math.sin(ang) * 3.12
        pz = 4.95 + math.cos(ang) * 2.58
        if i == n_v // 2:
            pz += 0.22
        is_key = (i == n_v // 2)
        # Rotate -ang around +X so local Y aligns tangent along the arch curve!
        add_beveled_cube(
            f"Voussoir_{i}", (0.0, py, pz),
            (2.05 if is_key else 1.82, 1.24 if is_key else 1.16, 1.38 if is_key else 1.18),
            m_gold if is_key else (m_stone if i % 2 == 0 else m_dark),
            rot=(-ang, 0, 0), bev_w=0.06, segs=2, smooth=False
        )
    # Recessed bronze corner spandrels anchoring arch cleanly into eave beam
    for sd in (-1, 1):
        add_beveled_cube(f"Spandrel_{sd}", (0.0, sd * 3.05, 6.95), (1.76, 1.75, 1.45), m_dark, bev_w=0.06, segs=1)
    # Recessed glowing rune diamond in keystone
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.34, location=(0.98, 0, 7.66))
    kg1 = bpy.context.active_object
    kg1.scale = (0.35, 0.82, 1.15)
    kg1.data.materials.append(m_rune)
    set_flat(kg1)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.34, location=(-0.98, 0, 7.66))
    kg2 = bpy.context.active_object
    kg2.scale = (0.35, 0.82, 1.15)
    kg2.data.materials.append(m_rune)
    set_flat(kg2)

    add_beveled_cube("Eave", (0, 0, 7.82), (3.15, 9.15, 0.50), m_wood, bev_w=0.06, segs=1)
    # Authentic extruded pitched gabled slate roof prism aligned cleanly along Y (ZERO skewed diamond cone!)
    bm_rf = bmesh.new()
    rx_w, ry_l, rz0, rz1 = 2.05, 4.95, 8.05, 10.35
    v_fl = bm_rf.verts.new((-rx_w, -ry_l, rz0))
    v_fr = bm_rf.verts.new((rx_w, -ry_l, rz0))
    v_bl = bm_rf.verts.new((-rx_w, ry_l, rz0))
    v_br = bm_rf.verts.new((rx_w, ry_l, rz0))
    v_rf = bm_rf.verts.new((0.0, -ry_l * 0.86, rz1))
    v_rb = bm_rf.verts.new((0.0, ry_l * 0.86, rz1))
    bm_rf.faces.new((v_fl, v_fr, v_br, v_bl))
    bm_rf.faces.new((v_fl, v_bl, v_rb, v_rf))
    bm_rf.faces.new((v_fr, v_rf, v_rb, v_br))
    bm_rf.faces.new((v_fr, v_fl, v_rf))
    bm_rf.faces.new((v_bl, v_br, v_rb))
    me_rf = bpy.data.meshes.new("GateRoof_Mesh")
    bm_rf.to_mesh(me_rf)
    bm_rf.free()
    rf_obj = bpy.data.objects.new("GateRoof", me_rf)
    bpy.context.collection.objects.link(rf_obj)
    rf_obj.data.materials.append(m_roof)
    set_flat(rf_obj)
    # Ornate bronze ridge cresting, sloped gable bargeboards & finials
    add_beveled_cube("RidgeGold", (0, 0, rz1 + 0.08), (0.32, ry_l * 1.72, 0.28), m_gold, bev_w=0.04, segs=1)
    for gy_s in (-1, 1):
        for gx_s in (-1, 1):
            add_beveled_cube(
                f"Barge_{gy_s}_{gx_s}",
                (gx_s * rx_w * 0.52, gy_s * ry_l * 0.96, (rz0 + rz1) * 0.5),
                (3.05, 0.24, 0.22), m_gold, rot=(0.0, gx_s * math.atan2(rz1 - rz0, rx_w), 0.0), bev_w=0.03, segs=1
            )
    for fy in (-ry_l * 0.86, 0.0, ry_l * 0.86):
        add_beveled_cyl(f"Finial_{fy}", 0.24, 0.05, 0.72, (0, fy, rz1 + 0.50), 6, m_gold, (0, 0, 0), 0.02, False)

    export_glb(out_name, tex_size=512, samples=16)


# ---------------------------------------------------------------------------
# 8B. NEW! BOTW_TELEPORT_SHRINE (Sheikah/Sovereign Base Teleport Wayshrine)
# Flat walkable ~4.6m limestone plinth + glowing cyan/gold floor runes + twin arched rune obelisks
# ---------------------------------------------------------------------------
def build_botw_teleport_shrine():
    clear_scene()
    # v=88 sunlit BotW mossy warmth on carved sandstone shrine plinth & obelisks (flush runes untouched!)
    m_stone = make_mat("TP_Limestone", "#d5cab0", roughness=0.82, grain_scale=2.8, bevel_boost=0.48, moss_blend=0.16, base_moss=0.30, base_moss_h=0.30, base_moss_hex="#3e7834", strata=0.20)
    m_dark = make_mat("TP_DarkStone", "#5f6b6e", roughness=0.88, grain_scale=3.0, bevel_boost=0.46, moss_blend=0.36, base_moss=0.66, base_moss_h=0.36, base_moss_hex="#306634", strata=0.32)
    m_trim = make_mat("TP_TrimStone", "#ecdfb9", roughness=0.76, grain_scale=2.4, bevel_boost=0.56, moss_blend=0.18, base_moss=0.26, base_moss_h=0.28, base_moss_hex="#437d35")
    m_bronze = make_mat("TP_Bronze", "#daa640", roughness=0.40, metallic=0.72, grain_scale=5.0, bevel_boost=0.38)
    m_moss = make_mat("TP_Moss", "#5ea83a", roughness=0.86, grain_scale=4.2, bevel_boost=0.14, is_foliage=True)
    m_rune_c = make_mat("TP_RuneCyan", "#62ebff", roughness=0.12, emission_hex="#22d3ee", emission_strength=3.2)
    m_rune_g = make_mat("TP_RuneGold", "#ffe082", roughness=0.14, emission_hex="#f59e0b", emission_strength=2.4)

    # Flat walkable ~4.6m circular mossy limestone plinth + gilded carved bezel collar (zero center bump!)
    add_beveled_cyl("PadOuter", 2.46, 2.30, 0.22, (0, 0, 0.11), 24, m_dark, (0, 0, 0), 0.04, True)
    add_beveled_cyl("PadWalk", 2.12, 2.06, 0.18, (0, 0, 0.26), 24, m_stone, (0, 0, 0), 0.03, True)
    # Gilded carved outer plinth bezel + 12 beveled rim coping wedges framing walk-on pad
    bpy.ops.mesh.primitive_torus_add(major_segments=32, minor_segments=8, major_radius=2.12, minor_radius=0.072, location=(0, 0, 0.31))
    bezel = bpy.context.active_object
    bezel.data.materials.append(m_bronze)
    set_smooth(bezel)
    for wi in range(12):
        wa = (wi / 12.0) * math.tau + math.pi / 12.0
        add_beveled_cube(f"RimWedge_{wi}", (math.cos(wa) * 2.28, math.sin(wa) * 2.28, 0.19), (0.34, 0.58, 0.22), m_trim if wi % 2 == 0 else m_dark, (0, 0, wa), 0.03, 1, False)
    # Subtle beveled entry step tabs along open X walk-on axis (lean segs=1!)
    for sx in (-1, 1):
        add_beveled_cube(f"EntryTab_{sx}", (sx * 2.48, 0.0, 0.11), (0.48, 1.38, 0.22), m_trim, bev_w=0.04, segs=1, smooth=False)
        add_beveled_cube(f"EntryGold_{sx}", (sx * 2.42, 0.0, 0.23), (0.28, 1.18, 0.06), m_bronze, bev_w=0.01, segs=1, smooth=False)

    # Concentric inlaid glowing cyan & gilded-bronze teleport rune rings flush on walkable pad
    for r, tube, mat in [(1.88, 0.065, m_bronze), (1.56, 0.048, m_rune_c), (0.94, 0.042, m_rune_g)]:
        bpy.ops.mesh.primitive_torus_add(major_segments=32, minor_segments=8, major_radius=r, minor_radius=tube, location=(0, 0, 0.35))
        rg = bpy.context.active_object
        rg.data.materials.append(mat)
        set_smooth(rg)
    for i in range(8):
        a = (i / 8.0) * math.tau
        add_beveled_cube(f"Spoke_{i}", (math.cos(a) * 1.25, math.sin(a) * 1.25, 0.345), (0.60, 0.10, 0.04), m_bronze, (0, 0, a), 0.01, 1)
    # Subtle flush glowing diamond emblem right in pad center
    bpy.ops.mesh.primitive_cylinder_add(vertices=4, radius=0.34, depth=0.04, location=(0, 0, 0.348))
    cd = bpy.context.active_object
    cd.data.materials.append(m_rune_c)
    set_flat(cd)

    # Twin arched carved Sheikah rune obelisks framing Y=±2.05 (leaving X walk-on lane wide open!)
    for sd in (-1, 1):
        pts = [
            Vector((0.0, sd * 2.15, 0.22)),
            Vector((0.0, sd * 2.32, 1.55)),
            Vector((0.0, sd * 1.92, 3.05)),
            Vector((0.0, sd * 1.02, 4.18)),
        ]
        rads = [0.46, 0.38, 0.28, 0.16]
        build_tapered_branch(f"Obelisk_{sd}", pts, rads, 6, m_trim)
        add_beveled_cyl(f"ObBase_{sd}", 0.64, 0.52, 0.56, (0.0, sd * 2.15, 0.42), 6, m_dark, (0, 0, 0), 0.04, False)
        # Match collar tilt orthogonally with ample flat-face radius so bronze wraps cleanly over rune channel!
        add_beveled_cyl(f"ObCollar_{sd}", 0.51, 0.47, 0.20, (0.0, sd * 2.31, 1.54), 6, m_bronze, (sd * 0.08, 0, 0), 0.02, False)
        add_beveled_cyl(f"ObCollarHi_{sd}", 0.41, 0.36, 0.18, (0.0, sd * 1.92, 3.05), 6, m_bronze, (sd * 0.44, 0, 0), 0.02, False)

        # EXACT CURVE-MATCHED inner cyan rune strip inlaid cleanly between ObBase and ObCollarHi (0.00m protrusion!)
        def sample_ob(u):
            segs_f = u * 3.0
            i0 = min(2, max(0, int(segs_f)))
            f = segs_f - i0
            p = pts[i0].lerp(pts[i0 + 1], f)
            r = rads[i0] * (1.0 - f) + rads[i0 + 1] * f
            p_prev = pts[max(0, i0)].lerp(pts[min(3, i0 + 1)], max(0.0, f - 0.05))
            p_next = pts[max(0, i0)].lerp(pts[min(3, i0 + 1)], min(1.0, f + 0.05))
            tan = (p_next - p_prev).normalized()
            n_in = Vector((0.0, -sd * tan.z, sd * tan.y)).normalized()
            return p, r, n_in

        bm_r = bmesh.new()
        r_steps = 10
        rows_r = []
        for si in range(r_steps + 1):
            u = 0.11 + (si / r_steps) * 0.555  # terminates cleanly inside ObCollarHi (0.665), zero upper overhang!
            sp, sr, n_in = sample_ob(u)
            hw = 0.056 * (0.72 + 0.48 * (sr / 0.46))
            # Tight ~0.6cm proud past the hex ridge vertex so center stays crisp & collars wrap cleanly over it!
            p_in = sp + n_in * (sr * 0.80)
            p_out = sp + n_in * (sr * 1.018)
            v0 = bm_r.verts.new(p_out + Vector((-hw, 0.0, 0.0)))
            v1 = bm_r.verts.new(p_out + Vector((hw, 0.0, 0.0)))
            v2 = bm_r.verts.new(p_in + Vector((hw, 0.0, 0.0)))
            v3 = bm_r.verts.new(p_in + Vector((-hw, 0.0, 0.0)))
            rows_r.append((v0, v1, v2, v3))
        for si in range(r_steps):
            a = rows_r[si]
            b = rows_r[si + 1]
            for k in range(4):
                k2 = (k + 1) % 4
                bm_r.faces.new((a[k], a[k2], b[k2], b[k]))
        bm_r.faces.new(rows_r[0][::-1])
        bm_r.faces.new(rows_r[-1])
        me_r = bpy.data.meshes.new(f"ObRune_{sd}_Mesh")
        bm_r.to_mesh(me_r)
        bm_r.free()
        ob_r = bpy.data.objects.new(f"ObRune_{sd}", me_r)
        bpy.context.collection.objects.link(ob_r)
        ob_r.data.materials.append(m_rune_c)
        set_flat(ob_r)

        # Clean sculpted gilded bronze finial cap seated upright on halo apex
        add_beveled_cyl(f"ObTip_{sd}", 0.22, 0.06, 0.50, (0.0, sd * 1.02, 4.39), 6, m_bronze, (sd * 0.14, 0, 0), 0.02, False)

    # Refined floating Sheikah halo ring + cardinal bronze chevron teeth + inner energy ring + central beacon crystal
    bpy.ops.mesh.primitive_torus_add(major_segments=28, minor_segments=8, major_radius=0.88, minor_radius=0.072, location=(0.0, 0.0, 4.24))
    apex = bpy.context.active_object
    apex.data.materials.append(m_bronze)
    set_smooth(apex)
    bpy.ops.mesh.primitive_torus_add(major_segments=24, minor_segments=6, major_radius=0.60, minor_radius=0.032, location=(0.0, 0.0, 4.24))
    apex_in = bpy.context.active_object
    apex_in.rotation_euler = (math.radians(16), math.radians(-12), 0)
    apex_in.data.materials.append(m_rune_c)
    set_smooth(apex_in)
    for ti in range(4):
        ta = (ti / 4.0) * math.tau + math.pi / 4.0
        add_beveled_cube(f"HaloTooth_{ti}", (math.cos(ta) * 0.96, math.sin(ta) * 0.96, 4.24), (0.20, 0.14, 0.12), m_bronze, (0, 0, ta), 0.02, 1, False)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.28, location=(0.0, 0.0, 4.30))
    core = bpy.context.active_object
    core.scale = (0.72, 0.72, 1.38)
    core.data.materials.append(m_rune_c)
    set_flat(core)

    # Soft emerald moss cushions nestled along plinth outer rim (lean subdiv=1!)
    for ma in (0.45, 1.15, 2.55, 3.65, 5.10, 5.80):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.38, location=(math.cos(ma) * 2.26, math.sin(ma) * 2.26, 0.20))
        ms = bpy.context.active_object
        ms.scale = (1.15, 0.82, 0.42)
        ms.rotation_euler = (0, 0, ma)
        ms.data.materials.append(m_moss)
        set_smooth(ms)
        apply_upward_spherical_normals(ms, center=Vector((0, 0, 0.0)), up_bias=0.74)

    export_glb("botw_teleport_shrine.glb", tex_size=1024, samples=16)


# ---------------------------------------------------------------------------
# 9. BOTW_BASE_WALL (Chamfered curtain wall w/ pilasters, coping & merlons)
# ---------------------------------------------------------------------------
def build_botw_base_wall():
    clear_scene()
    # v=90 sunlit Hyrule cream-ochre curtain masonry, cool mossy slate plinth & satin crest gold (0 extra tris!)
    m_stone = make_mat("WlLimestone", "#ded2b4", roughness=0.83, grain_scale=2.8, bevel_boost=0.46, moss_blend=0.20, base_moss=0.34, base_moss_h=0.32, base_moss_hex="#3f7834", strata=0.28)
    m_dark = make_mat("WlDark", "#656e6f", roughness=0.88, grain_scale=3.0, bevel_boost=0.44, moss_blend=0.38, base_moss=0.72, base_moss_h=0.36, base_moss_hex="#2f6734", strata=0.36)
    m_bronze = make_mat("WlBronze", "#daa440", roughness=0.40, metallic=0.74, grain_scale=5.0, bevel_boost=0.42)
    m_moss = make_mat("WlMoss", "#5aa638", roughness=0.88, grain_scale=4.5, bevel_boost=0.12, is_foliage=True)

    add_beveled_cube("WallCore", (0, 0, 1.92), (1.72, 8.10, 3.72), m_stone, bev_w=0.09, segs=2)
    add_beveled_cube("Plinth", (0, 0, 0.42), (2.18, 8.20, 0.84), m_dark, bev_w=0.08, segs=2)
    add_beveled_cube("BronzeBand", (0, 0, 3.60), (1.92, 8.18, 0.20), m_bronze, bev_w=0.03, segs=1)
    add_beveled_cube("Coping", (0, 0, 3.88), (2.08, 8.26, 0.36), m_dark, bev_w=0.06, segs=2)
    # Recessed decorative stone buttress bays + gilded rosette medallions for crisp wall rhythm
    for bay_y in (-1.8, 1.8):
        add_beveled_cube(f"BayTrim_{bay_y}", (0.90, bay_y, 2.15), (0.20, 2.25, 1.95), m_dark, bev_w=0.05, segs=1)
        add_beveled_cube(f"BayInset_{bay_y}", (0.97, bay_y, 2.15), (0.12, 1.72, 1.44), m_stone, bev_w=0.04, segs=1)
        add_beveled_cube(f"BayBoss_{bay_y}", (1.05, bay_y, 2.15), (0.10, 0.46, 0.46), m_bronze, rot=(math.pi / 4, 0, 0), bev_w=0.02, segs=1)
        add_beveled_cube(f"BayTrimB_{bay_y}", (-0.90, bay_y, 2.15), (0.20, 2.25, 1.95), m_dark, bev_w=0.05, segs=1)
        add_beveled_cube(f"BayInsetB_{bay_y}", (-0.97, bay_y, 2.15), (0.12, 1.72, 1.44), m_stone, bev_w=0.04, segs=1)
        add_beveled_cube(f"BayBossB_{bay_y}", (-1.05, bay_y, 2.15), (0.10, 0.46, 0.46), m_bronze, rot=(math.pi / 4, 0, 0), bev_w=0.02, segs=1)
    for py in (-3.6, 0.0, 3.6):
        add_beveled_cube(f"Pilaster_{py}", (0, py, 2.04), (2.22, 0.78, 3.98), m_dark, bev_w=0.07, segs=2)
        add_beveled_cube(f"PilCap_{py}", (0, py, 4.18), (2.36, 0.90, 0.26), m_bronze, bev_w=0.04, segs=1)
    for my in (-3.0, -1.0, 1.0, 3.0):
        add_beveled_cube(f"Merlon_{my}", (0.58, my, 4.48), (0.78, 1.22, 0.90), m_stone, bev_w=0.06, segs=2)
        add_beveled_cube(f"MerlonCap_{my}", (0.58, my, 4.98), (0.90, 1.32, 0.16), m_dark, bev_w=0.03, segs=1)
    for my in (-2.4, 2.2):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.60, location=(0.90, my, 0.42))
        ms = bpy.context.active_object
        ms.scale = (0.55, 1.35, 0.42)
        ms.data.materials.append(m_moss)
        set_smooth(ms)
        apply_upward_spherical_normals(ms, center=Vector((0.8, my, 0.1)), up_bias=0.72)

    export_glb("botw_base_wall.glb", tex_size=512, samples=14)


# ---------------------------------------------------------------------------
# 10. BOTW_GUARDIAN_STATUE (Winged shrine guardian w/ baked sandstone & bronze!)
# ---------------------------------------------------------------------------
def build_botw_guardian_statue():
    clear_scene()
    # v=91 sunlit Hyrule cream-ochre guardian statue, mossy slate plinth & satin bronze/steel (0 extra tris!)
    m_stone = make_mat("GS_Stone", "#ddd1b4", roughness=0.83, grain_scale=2.8, bevel_boost=0.46, moss_blend=0.22, base_moss=0.38, base_moss_h=0.32, base_moss_hex="#3e7834", strata=0.22)
    m_dark = make_mat("GS_DarkStone", "#626c6e", roughness=0.88, grain_scale=3.0, bevel_boost=0.44, moss_blend=0.38, base_moss=0.72, base_moss_h=0.36, base_moss_hex="#2f6834", strata=0.34)
    m_trim = make_mat("GS_Trim", "#ece2c4", roughness=0.77, grain_scale=2.5, bevel_boost=0.50, moss_blend=0.14, base_moss=0.16, base_moss_h=0.26, base_moss_hex="#447c36")
    m_bronze = make_mat("GS_Bronze", "#dca640", roughness=0.40, metallic=0.74, grain_scale=5.0, bevel_boost=0.44)
    m_moss = make_mat("GS_Moss", "#5ca838", roughness=0.87, grain_scale=4.5, bevel_boost=0.14, is_foliage=True)
    m_blade = make_mat("GS_Blade", "#94a6b8", roughness=0.40, metallic=0.72, grain_scale=4.0, bevel_boost=0.44)
    m_rune = make_mat("GS_Rune", "#54e6ff", roughness=0.12, emission_hex="#22d3ee", emission_strength=2.8)

    add_beveled_cyl("Plinth0", 2.68, 2.50, 0.52, (0, 0, 0.26), 8, m_dark, (0, 0, math.pi / 8), 0.06, False)
    add_beveled_cyl("Plinth1", 2.15, 1.96, 0.58, (0, 0, 0.80), 8, m_stone, (0, 0, math.pi / 8), 0.05, False)
    add_beveled_cyl("PlinthCollar", 2.02, 1.96, 0.20, (0, 0, 1.18), 8, m_bronze, (0, 0, math.pi / 8), 0.03, False)

    rng = random.Random(75)
    for i in range(8):
        a = (i / 8.0) * math.tau + rng.uniform(-0.18, 0.18)
        d = rng.uniform(1.88, 2.40)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(math.cos(a) * d, math.sin(a) * d, 0.42 + rng.uniform(0, 0.18)))
        ms = bpy.context.active_object
        ms.scale = (rng.uniform(0.45, 0.72), rng.uniform(0.36, 0.58), rng.uniform(0.20, 0.30))
        ms.data.materials.append(m_moss)
        set_smooth(ms)
        apply_upward_spherical_normals(ms, center=Vector((0, 0, 0.2)), up_bias=0.70)

    add_beveled_cyl("RobeSkirt", 1.38, 0.96, 3.25, (0, 0.08, 2.86), 12, m_stone, (0, 0, 0), 0.04, True)
    for fi in range(5):
        a = math.radians(-68 + fi * 34) - math.pi / 2
        fx, fy = math.cos(a) * 0.98, 0.08 + math.sin(a) * 0.96
        fd = add_beveled_cyl(f"Fold_{fi}", 0.28, 0.14, 3.1, (fx, fy, 2.82), 6, m_trim if fi % 2 == 0 else m_dark, (0, 0, a + math.pi / 2), 0.02, True)
        fd.scale = (1.0, 0.65, 1.0)

    add_beveled_cyl("Torso", 0.98, 1.16, 1.65, (0, 0.05, 5.02), 10, m_stone, (0, 0, 0), 0.05, True)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=1.0, location=(0, 0.02, 5.75))
    sh = bpy.context.active_object
    sh.scale = (1.42, 0.88, 0.56)
    sh.data.materials.append(m_trim)
    set_smooth(sh)
    bpy.ops.mesh.primitive_torus_add(major_segments=18, minor_segments=8, major_radius=0.38, minor_radius=0.075, location=(0, -0.92, 5.15))
    med = bpy.context.active_object
    med.rotation_euler = (math.pi / 2, 0, 0)
    med.data.materials.append(m_bronze)
    set_smooth(med)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.72, location=(0, -0.02, 6.72))
    hood = bpy.context.active_object
    hood.scale = (0.98, 1.10, 1.18)
    hood.data.materials.append(m_stone)
    set_smooth(hood)
    add_beveled_cyl("HoodTip", 0.68, 0.14, 1.18, (0, 0.44, 7.05), 8, m_stone, (math.radians(-42), 0, 0), 0.02, True)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.44, location=(0, -0.44, 6.64))
    veil = bpy.context.active_object
    veil.scale = (0.86, 0.52, 1.05)
    veil.data.materials.append(m_dark)
    set_smooth(veil)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.16, location=(0, -0.74, 7.04))
    hrune = bpy.context.active_object
    hrune.scale = (0.72, 0.45, 1.25)
    hrune.data.materials.append(m_rune)
    set_flat(hrune)

    bpy.ops.mesh.primitive_torus_add(major_segments=28, minor_segments=8, major_radius=1.18, minor_radius=0.088, location=(0, 0.52, 6.85))
    halo = bpy.context.active_object
    halo.rotation_euler = (math.pi / 2, 0, 0)
    halo.data.materials.append(m_bronze)
    set_smooth(halo)

    for sd in (-1, 1):
        pts = [Vector((sd * 1.18, -0.02, 5.55)), Vector((sd * 1.05, -0.58, 4.78)), Vector((sd * 0.34, -1.04, 4.38))]
        build_tapered_branch(f"Sleeve_{sd}", pts, [0.42, 0.35, 0.25], 8, m_trim)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.26, location=(sd * 0.24, -1.08, 4.36))
        gn = bpy.context.active_object
        gn.data.materials.append(m_bronze)
        set_smooth(gn)

    bld = add_beveled_cube("Blade", (0, -1.10, 2.52), (0.36, 0.12, 2.95), m_blade, bev_w=0.03, segs=1, smooth=False)
    for v in bld.data.vertices:
        if v.co.z < 1.2:
            v.co.x *= 0.45
    add_beveled_cube("Guard", (0, -1.10, 3.88), (1.18, 0.24, 0.22), m_bronze, bev_w=0.03, segs=1)
    add_beveled_cyl("Grip", 0.11, 0.11, 0.72, (0, -1.10, 4.34), 8, m_dark, (0, 0, 0), 0.01, True)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.22, location=(0, -1.10, 4.76))
    pom = bpy.context.active_object
    pom.scale = (0.85, 0.72, 1.12)
    pom.data.materials.append(m_bronze)
    set_flat(pom)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.18, location=(0, -1.24, 3.88))
    sgem = bpy.context.active_object
    sgem.scale = (0.78, 0.45, 1.18)
    sgem.data.materials.append(m_rune)
    set_flat(sgem)

    for sd in (-1, 1):
        spine_pts = [Vector((sd * 0.56, 0.56, 5.42)), Vector((sd * 1.48, 0.84, 6.26)), Vector((sd * 2.48, 1.02, 6.82)), Vector((sd * 3.16, 1.06, 7.05))]
        build_tapered_branch(f"WingBone_{sd}", spine_pts, [0.36, 0.30, 0.22, 0.11], 8, m_trim)
        feathers = [
            (0.92, 0.66, 5.96, 2.55, 0.74, 0.12),
            (1.36, 0.78, 6.26, 2.85, 0.74, 0.20),
            (1.80, 0.88, 6.52, 2.95, 0.70, 0.28),
            (2.22, 0.96, 6.68, 2.75, 0.66, 0.36),
            (2.60, 1.02, 6.78, 2.38, 0.60, 0.44),
            (2.94, 1.06, 6.82, 1.92, 0.52, 0.54),
        ]
        for fi, (fx, fy, fz, flen, fw, tilt) in enumerate(feathers):
            fe = add_beveled_cube(f"Feather_{sd}_{fi}", (sd * fx, fy, fz - flen * 0.36), (fw, 0.24, flen), m_stone if fi % 2 == 0 else m_trim, (math.radians(8), sd * -tilt, sd * math.radians(-12)), 0.045, 2, False)
            for v in fe.data.vertices:
                if v.co.z < fz - flen * 0.54:
                    v.co.x = sd * fx + (v.co.x - sd * fx) * 0.32

    export_glb("botw_guardian_statue.glb", tex_size=1024, samples=16)


# ---------------------------------------------------------------------------
# 11. BOTW_SHRINE_LANTERN (Toro carved limestone lantern)
# ---------------------------------------------------------------------------
def build_botw_shrine_lantern():
    clear_scene()
    # v=90 sunlit Hyrule toro lantern warmth, deep mossy slate roof/base & satin brass (preserves botw_shrine_lantern.glb!)
    m_stone = make_mat("LN_Stone", "#dad0b2", roughness=0.83, grain_scale=3.0, bevel_boost=0.46, moss_blend=0.22, base_moss=0.34, base_moss_h=0.30, base_moss_hex="#407a34", strata=0.24)
    m_dark = make_mat("LN_Dark", "#606a6c", roughness=0.89, grain_scale=3.2, bevel_boost=0.44, moss_blend=0.42, base_moss=0.70, base_moss_h=0.36, base_moss_hex="#2f6834", strata=0.34)
    m_bronze = make_mat("LN_Bronze", "#dca642", roughness=0.40, metallic=0.74, grain_scale=5.0, bevel_boost=0.42)
    m_moss = make_mat("LN_Moss", "#5da83a", roughness=0.87, grain_scale=4.5, bevel_boost=0.14, is_foliage=True)
    m_glow = make_mat("LN_Glow", "#ffe292", roughness=0.12, emission_hex="#f59e0b", emission_strength=3.4)

    add_beveled_cyl("Base0", 0.80, 0.72, 0.24, (0, 0, 0.12), 8, m_dark, (0, 0, math.pi / 8), 0.03, False)
    add_beveled_cyl("Base1", 0.62, 0.50, 0.22, (0, 0, 0.35), 8, m_stone, (0, 0, math.pi / 8), 0.03, False)
    add_beveled_cyl("Column", 0.25, 0.21, 1.48, (0, 0, 1.18), 8, m_stone, (0, 0, 0), 0.02, False)
    add_beveled_cyl("Collar", 0.31, 0.31, 0.12, (0, 0, 1.25), 8, m_bronze, (0, 0, 0), 0.02, False)
    add_beveled_cyl("Tray", 0.34, 0.66, 0.26, (0, 0, 2.02), 8, m_dark, (0, 0, 0), 0.03, False)
    add_beveled_cyl("TrayRim", 0.70, 0.66, 0.08, (0, 0, 2.16), 8, m_bronze, (0, 0, 0), 0.02, False)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.30, location=(0, 0, 2.48))
    core = bpy.context.active_object
    core.scale = (0.85, 0.85, 1.22)
    core.data.materials.append(m_glow)
    set_flat(core)
    for i in range(4):
        a = (i / 4.0) * math.tau + math.pi / 4
        add_beveled_cube(f"Pil_{i}", (math.cos(a) * 0.44, math.sin(a) * 0.44, 2.48), (0.12, 0.12, 0.62), m_stone, (0, 0, a), 0.02, 1)

    add_beveled_cyl("RoofLower", 1.06, 0.58, 0.28, (0, 0, 2.90), 4, m_dark, (0, 0, math.pi / 4), 0.03, False)
    add_beveled_cyl("RoofUpper", 0.64, 0.16, 0.34, (0, 0, 3.16), 4, m_stone, (0, 0, math.pi / 4), 0.03, False)
    # 4 delicate upturned bronze eaves finials attached flush onto the 4 rotated roof corners (pi/4 offset!)
    for ci in range(4):
        ca = ci * (math.pi / 2.0) + math.pi / 4.0
        add_beveled_cube(f"EaveHorn_{ci}", (math.cos(ca) * 0.96, math.sin(ca) * 0.96, 2.83), (0.26, 0.12, 0.18), m_bronze, (0, -0.45, ca), 0.02, 1, False)
    add_beveled_cyl("Finial", 0.16, 0.04, 0.28, (0, 0, 3.44), 8, m_bronze, (0, 0, 0), 0.01, False)

    for mx, my in [(0.50, -0.22), (-0.46, 0.34)]:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.36, location=(mx, my, 0.22))
        ms = bpy.context.active_object
        ms.scale = (1.15, 0.85, 0.48)
        ms.data.materials.append(m_moss)
        set_smooth(ms)
        apply_upward_spherical_normals(ms, center=Vector((mx, my, 0.0)), up_bias=0.72)

    export_glb("botw_shrine_lantern.glb", tex_size=512, samples=14)


# ---------------------------------------------------------------------------
# 12. BOTW_FALLEN_LOG (Hollow gnarled mossy log + woodland mushrooms)
# ---------------------------------------------------------------------------
def build_botw_fallen_log():
    clear_scene()
    # v=91 warm Hyrule chestnut bark, lush emerald moss & storybook mushroom caps (0 extra tris!)
    m_bark = make_mat("FL_Bark", "#745034", roughness=0.92, grain_scale=6.0, bevel_boost=0.16, moss_blend=0.66, base_moss=0.42, base_moss_h=0.38, base_moss_hex="#3c7634")
    m_inner = make_mat("FL_Inner", "#3e2b1d", roughness=0.94, grain_scale=5.0, bevel_boost=0.06, moss_blend=0.0, base_moss=0.0)
    m_moss = make_mat("FL_Moss", "#5ca838", roughness=0.87, grain_scale=4.5, bevel_boost=0.12, is_foliage=True)
    m_stem = make_mat("FL_Stem", "#f4ead2", roughness=0.79, grain_scale=3.0, bevel_boost=0.14, moss_blend=0.0, base_moss=0.0)
    m_cap_r = make_mat("FL_CapRed", "#d64b36", roughness=0.70, grain_scale=3.5, bevel_boost=0.16, moss_blend=0.0, base_moss=0.0)
    m_cap_g = make_mat("FL_CapGold", "#e6a836", roughness=0.66, grain_scale=3.5, bevel_boost=0.16, moss_blend=0.0, base_moss=0.0)

    log_pts = [Vector((-2.25, -0.10, 0.56)), Vector((-1.10, 0.16, 0.54)), Vector((0.20, 0.08, 0.52)), Vector((1.35, -0.14, 0.50)), Vector((2.25, -0.04, 0.52))]
    build_tapered_branch("MainLog", log_pts, [0.62, 0.55, 0.50, 0.48, 0.52], 12, m_bark)
    for ex, ey, ez, r in [(-2.26, -0.10, 0.56, 0.48), (2.26, -0.04, 0.52, 0.40)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=r, depth=0.08, location=(ex, ey, ez), rotation=(0, math.pi / 2, 0))
        d = bpy.context.active_object
        d.data.materials.append(m_inner)
        set_smooth(d)
    for i, ang_y in enumerate((-0.75, 0.0, 0.72)):
        rpts = [Vector((-2.05, ang_y * 0.45, 0.48)), Vector((-2.58, ang_y * 0.92, 0.34)), Vector((-2.88, ang_y * 1.18, 0.06))]
        build_tapered_branch(f"Root_{i}", rpts, [0.22, 0.16, 0.09], 7, m_bark)
    for mx, my, mz, sx, sy, sz in [(-1.15, 0.12, 0.96, 0.92, 0.56, 0.24), (0.18, 0.06, 0.92, 1.05, 0.58, 0.26), (1.30, -0.12, 0.88, 0.82, 0.48, 0.22)]:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(mx, my, mz))
        ms = bpy.context.active_object
        ms.scale = (sx, sy, sz)
        ms.data.materials.append(m_moss)
        set_smooth(ms)
        apply_upward_spherical_normals(ms, center=Vector((mx, my, 0.5)), up_bias=0.70)
    for sx, sy, h, r, mc in [(-0.55, -0.68, 0.62, 0.26, m_cap_r), (-0.22, -0.82, 0.42, 0.18, m_cap_g), (0.85, -0.72, 0.56, 0.24, m_cap_g), (1.18, -0.58, 0.38, 0.17, m_cap_r)]:
        add_beveled_cyl("ShroomStem", r * 0.34, r * 0.22, h, (sx, sy, h * 0.5), 8, m_stem, (0, 0, 0), 0.0, True)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=r, location=(sx, sy, h))
        cap = bpy.context.active_object
        cap.scale = (1.18, 1.18, 0.62)
        cap.data.materials.append(mc)
        set_smooth(cap)

    export_glb("botw_fallen_log.glb", tex_size=512, samples=14)


# ---------------------------------------------------------------------------
# 13. BOTW_SUPPLY_CRATE (kept for UE5 parity, not cluttered on arena map)
# ---------------------------------------------------------------------------
def build_botw_supply_crate():
    clear_scene()
    # v=90 warm sunlit cedar-honey oak chest & barrel w/ satin brass straps (preserves botw_supply_crate.glb!)
    m_wood = make_mat("SC_Wood", "#925e34", roughness=0.78, grain_scale=4.8, bevel_boost=0.28, moss_blend=0.0, base_moss=0.14, base_moss_h=0.24, base_moss_hex="#4c7238")
    m_wood_d = make_mat("SC_WoodDark", "#5e3b22", roughness=0.84, grain_scale=4.8, bevel_boost=0.24, moss_blend=0.0, base_moss=0.06)
    m_bronze = make_mat("SC_Bronze", "#dba642", roughness=0.39, metallic=0.74, grain_scale=5.0, bevel_boost=0.42)
    m_gem = make_mat("SC_Gem", "#4ee8ff", roughness=0.14, emission_hex="#22d3ee", emission_strength=2.8)

    add_beveled_cube("Box", (-0.52, 0.0, 0.42), (1.28, 0.88, 0.78), m_wood, bev_w=0.04, segs=2)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.45, depth=1.32, location=(-0.52, 0.0, 0.80), rotation=(0, math.pi / 2, 0))
    lid = bpy.context.active_object
    lid.scale = (1.0, 0.78, 1.0)
    lid.data.materials.append(m_wood_d)
    set_smooth(lid)
    for ox in (-0.48, 0.0, 0.48):
        add_beveled_cube("Strap", (-0.52 + ox, 0.0, 0.43), (0.10, 0.94, 0.84), m_bronze, bev_w=0.01, segs=1)
        bpy.ops.mesh.primitive_torus_add(major_segments=16, minor_segments=6, major_radius=0.47, minor_radius=0.055, location=(-0.52 + ox, 0.0, 0.80), rotation=(0, math.pi / 2, 0))
        ls = bpy.context.active_object
        ls.scale = (1.0, 0.78, 1.0)
        ls.data.materials.append(m_bronze)
        set_smooth(ls)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.14, location=(-0.52, -0.49, 0.76))
    lk = bpy.context.active_object
    lk.scale = (0.85, 0.48, 1.15)
    lk.data.materials.append(m_gem)
    set_flat(lk)

    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.44, depth=1.22, location=(0.78, 0.14, 0.61))
    brl = bpy.context.active_object
    bm_b = bmesh.new()
    bm_b.from_mesh(brl.data)
    bmesh.ops.subdivide_edges(bm_b, edges=bm_b.edges, cuts=2, use_grid_fill=True)
    for v in bm_b.verts:
        t = max(0.0, min(1.0, (v.co.z + 0.61) / 1.22))
        bulge = 0.94 + 0.22 * math.sin(t * math.pi)
        v.co.x *= bulge
        v.co.y *= bulge
    bm_b.to_mesh(brl.data)
    bm_b.free()
    brl.data.materials.append(m_wood)
    set_smooth(brl)
    for hz, hr in [(0.18, 0.46), (0.61, 0.51), (1.04, 0.46)]:
        bpy.ops.mesh.primitive_torus_add(major_segments=18, minor_segments=6, major_radius=hr, minor_radius=0.04, location=(0.78, 0.14, hz))
        hp = bpy.context.active_object
        hp.data.materials.append(m_bronze)
        set_smooth(hp)

    export_glb("botw_supply_crate.glb", tex_size=512, samples=14)


# ---------------------------------------------------------------------------
# 14. BOTW_FERN_CLUSTER (Sweeping arched woodland fern cluster)
# ---------------------------------------------------------------------------
def build_botw_fern_cluster():
    clear_scene()
    # v=91 cool indigo-emerald base -> lush mid -> golden sunlit fern tips (0 extra tris!)
    m_base = make_mat("FN_Base", "#21523c", roughness=0.86, grain_scale=3.8, bevel_boost=0.08, is_foliage=True)
    m_mid = make_mat("FN_Mid", "#388838", roughness=0.80, grain_scale=3.8, bevel_boost=0.12, is_foliage=True)
    m_tip = make_mat("FN_Tip", "#78c448", roughness=0.74, grain_scale=3.8, bevel_boost=0.14, is_foliage=True)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.38, location=(0, 0, 0.12))
    mnd = bpy.context.active_object
    mnd.scale = (1.2, 1.2, 0.55)
    mnd.data.materials.append(m_base)
    set_smooth(mnd)

    center = Vector((0, 0, 0.55))

    def add_frond(name, yaw, length, width, arch_h, mat):
        bm = bmesh.new()
        segs = 6
        rows = []
        ca, sa = math.cos(yaw), math.sin(yaw)
        fwd = Vector((ca, sa, 0))
        side = Vector((-sa, ca, 0))
        for i in range(segs + 1):
            t = i / segs
            r = 0.08 + t * length
            z = 0.12 + math.sin(t * math.pi * 0.82) * arch_h
            if t > 0.72:
                z -= (t - 0.72) * length * 0.25
            w = width * math.sin(t * math.pi * 0.92 + 0.12) * (1.0 - t * 0.45)
            spine_p = fwd * r + Vector((0, 0, z))
            vL = bm.verts.new(spine_p - side * w)
            vC = bm.verts.new(spine_p + Vector((0, 0, 0.045 * (1.0 - t))))
            vR = bm.verts.new(spine_p + side * w)
            rows.append((vL, vC, vR))
        for i in range(segs):
            a0, a1, a2 = rows[i]
            b0, b1, b2 = rows[i + 1]
            bm.faces.new((a0, a1, b1, b0))
            bm.faces.new((a1, a2, b2, b1))
        mesh = bpy.data.meshes.new(name + "_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        obj = link_obj(name, mesh, mat)
        apply_upward_spherical_normals(obj, center=center, up_bias=0.68)
        return obj

    for i in range(6):
        add_frond(f"FrondOut_{i}", (i / 6.0) * math.tau + 0.2, 1.38, 0.26, 0.78, m_mid if i % 2 == 0 else m_base)
    for i in range(3):
        add_frond(f"FrondIn_{i}", (i / 3.0) * math.tau + 0.75, 1.05, 0.22, 1.18, m_tip)

    export_glb("botw_fern_cluster.glb", tex_size=512, samples=12)


# ---------------------------------------------------------------------------
# EEVEE STUDIO CONTACT SHEET (5x2 showcase of ALL 10 hero environment GLBs!)
# ---------------------------------------------------------------------------
def render_env_contact_sheet_eevee(names):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    # Blender 5.3 uses BLENDER_EEVEE (fallback to NEXT just in case)
    try:
        scene.render.engine = "BLENDER_EEVEE"
    except Exception:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = 2400
    scene.render.resolution_y = 1960
    scene.render.resolution_percentage = 100
    if hasattr(scene, "eevee"):
        try:
            scene.eevee.taa_render_samples = 24
        except Exception:
            pass
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.25

    world = bpy.data.worlds.new("StudioWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.14, 0.24, 0.34, 1.0)
        bg.inputs["Strength"].default_value = 0.95
    scene.world = world

    # Golden-hour Summoner's Rift key sun + cool sky fill light
    key_d = bpy.data.lights.new("KeySun", "SUN")
    key_d.energy = 3.2
    key_d.color = (1.0, 0.91, 0.76)
    key_o = bpy.data.objects.new("KeySun", key_d)
    key_o.rotation_euler = (math.radians(48), math.radians(-18), math.radians(32))
    scene.collection.objects.link(key_o)

    fill_d = bpy.data.lights.new("FillSun", "SUN")
    fill_d.energy = 0.95
    fill_d.color = (0.62, 0.80, 1.0)
    fill_o = bpy.data.objects.new("FillSun", fill_d)
    fill_o.rotation_euler = (math.radians(65), 0, math.radians(-145))
    scene.collection.objects.link(fill_o)

    cols = 4
    sx, sy = 5.0, 4.9
    disc_mat = bpy.data.materials.new("Pedestal")
    disc_mat.use_nodes = True
    bsdf_d = disc_mat.node_tree.nodes.get("Principled BSDF")
    bsdf_d.inputs["Base Color"].default_value = hex_to_rgba("#384a3e")
    bsdf_d.inputs["Roughness"].default_value = 0.88

    for idx, fname in enumerate(names):
        r, c = idx // cols, idx % cols
        px = (c - 1.5) * sx
        py_row = 0.0
        pz_row = (1.5 - r) * sy
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(WEB_OUT, fname))
        added = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in added if o.type == "MESH"]
        if meshes:
            bpy.context.view_layer.update()
            pts = [m.matrix_world @ Vector(co) for m in meshes for co in m.bound_box]
            xs = [p.x for p in pts]
            ys = [p.y for p in pts]
            zs = [p.z for p in pts]
            cx = (min(xs) + max(xs)) * 0.5
            cy = (min(ys) + max(ys)) * 0.5
            min_z = min(zs)
            h = max(0.1, max(zs) - min_z)
            w = max(0.1, max(xs) - min(xs), max(ys) - min(ys))
            sc = min(3.2 / h, 3.65 / w)
            for o in added:
                if o.parent is None:
                    o.rotation_mode = "XYZ"
                    o.scale = (sc, sc, sc)
                    o.location.x = px - cx * sc
                    o.location.y = py_row - cy * sc
                    o.location.z = pz_row - min_z * sc
                    if "bridge" in fname:
                        o.rotation_euler = (0, 0, math.radians(24))
                    elif "gate" in fname or "wall" in fname:
                        o.rotation_euler = (0, 0, math.radians(58))
                    elif "teleport" in fname:
                        o.rotation_euler = (0, 0, math.radians(16))
                    else:
                        o.rotation_euler = (0, 0, math.radians(26))
        bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=1.90, depth=0.10, location=(px, py_row, pz_row - 0.05))
        d = bpy.context.active_object
        d.data.materials.append(disc_mat)

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.type = "ORTHO"
    cam_d.ortho_scale = 26.8
    cam = bpy.data.objects.new("Cam", cam_d)
    scene.collection.objects.link(cam)
    cam.location = (0.0, -26.0, 10.6)
    cam.rotation_euler = (math.radians(68), 0, 0)
    scene.camera = cam
    scene.render.filepath = CONTACT_PATH
    bpy.ops.render.render(write_still=True)
    print(f"[ENV_CONTACT_EEVEE] Rendered {CONTACT_PATH}")

    # Dedicated close-up verification shot of v=85 botw_river_bridge.glb (cream-ochre bevels, deck contrast, mossy buttresses!)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc2 = bpy.context.scene
    try:
        sc2.render.engine = "BLENDER_EEVEE"
    except Exception:
        sc2.render.engine = "BLENDER_EEVEE_NEXT"
    sc2.render.resolution_x = 1280
    sc2.render.resolution_y = 960
    sc2.view_settings.view_transform = "AgX"
    sc2.view_settings.exposure = 0.25
    w2 = bpy.data.worlds.new("W2")
    w2.use_nodes = True
    w2.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.14, 0.24, 0.34, 1.0)
    sc2.world = w2
    kd = bpy.data.lights.new("K2", "SUN"); kd.energy = 3.2; kd.color = (1.0, 0.91, 0.76)
    ko = bpy.data.objects.new("K2", kd); ko.rotation_euler = (math.radians(48), math.radians(-18), math.radians(32)); sc2.collection.objects.link(ko)
    fd = bpy.data.lights.new("F2", "SUN"); fd.energy = 1.0; fd.color = (0.62, 0.80, 1.0)
    fo = bpy.data.objects.new("F2", fd); fo.rotation_euler = (math.radians(65), 0, math.radians(-145)); sc2.collection.objects.link(fo)
    bpy.ops.import_scene.gltf(filepath=os.path.join(WEB_OUT, "botw_river_bridge.glb"))
    for o in sc2.objects:
        if o.parent is None and o.type == "MESH":
            o.rotation_mode = "XYZ"
            o.rotation_euler = (0, 0, math.radians(24))
    bpy.ops.mesh.primitive_plane_add(size=90.0, location=(0, 0, 0.58))
    pd = bpy.context.active_object
    dm2 = bpy.data.materials.new("River2"); dm2.use_nodes = True
    dm2.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = hex_to_rgba("#16748a")
    dm2.node_tree.nodes.get("Principled BSDF").inputs["Roughness"].default_value = 0.22
    pd.data.materials.append(dm2)
    cd2 = bpy.data.cameras.new("CamClose")
    cd2.lens = 36.0
    cam2 = bpy.data.objects.new("CamClose", cd2)
    sc2.collection.objects.link(cam2)
    cam2.location = (26.0, -34.0, 21.0)
    direction = Vector((0.0, 0.0, 2.2)) - cam2.location
    cam2.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    sc2.camera = cam2
    sc2.render.filepath = BRIDGE_CLOSEUP_PATH
    bpy.ops.render.render(write_still=True)
    print(f"[BRIDGE_CLOSEUP_EEVEE] Rendered {BRIDGE_CLOSEUP_PATH}")


if __name__ == "__main__":
    build_botw_river_bridge()
    build_botw_nexus()
    build_botw_base_fountain()
    build_botw_base_gate(is_red=False)
    build_botw_base_gate(is_red=True)
    build_botw_teleport_shrine()
    build_botw_base_wall()
    build_botw_guardian_statue()
    build_botw_tower()
    build_botw_tree_broadleaf()
    build_botw_tree_pine()
    build_botw_boulder()
    build_botw_shrine_lantern()
    build_botw_fallen_log()
    build_botw_supply_crate()
    build_botw_fern_cluster()
    render_env_contact_sheet_eevee([
        "botw_boulder.glb",
        "botw_teleport_shrine.glb",
        "botw_base_gate.glb",
        "botw_base_gate_red.glb",
        "botw_river_bridge.glb",
        "botw_base_fountain.glb",
        "botw_nexus.glb",
        "botw_base_wall.glb",
        "botw_shrine_lantern.glb",
        "botw_tower.glb",
        "botw_tree_broadleaf.glb",
        "botw_tree_pine.glb",
        "botw_guardian_statue.glb",
        "botw_fallen_log.glb",
        "botw_supply_crate.glb",
        "botw_fern_cluster.glb",
    ])
    print("[ENV] All 16 v=94 Launch-Ready BotW Hyrule GLBs complete! (botw_golem_tower.glb untouched)")
