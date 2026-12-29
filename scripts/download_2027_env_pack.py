"""
Download lightweight, CC0, 2027-quality 3D environment assets:
  1. PolyHaven 1K photogrammetric rocks, cliffs, bushes, grass, fire pits, lanterns & fort walls -> public/models/ph/
  2. Quaternius CC0 stylized branched trees & medieval village/castle architecture -> public/models/env_2027/
  3. Optional extra PolyHaven 1K PBR texture sets -> public/assets/pbr/
All downloads are cached (skips existing files).
"""
import json
import os
import urllib.request

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PH_DIR = os.path.join(REPO_ROOT, "public", "models", "ph")
ENV_DIR = os.path.join(REPO_ROOT, "public", "models", "env_2027")
PBR_DIR = os.path.join(REPO_ROOT, "public", "assets", "pbr")
os.makedirs(PH_DIR, exist_ok=True)
os.makedirs(ENV_DIR, exist_ok=True)
os.makedirs(PBR_DIR, exist_ok=True)

HEADERS = {"User-Agent": "shiesty-moba-dev/1.0"}


def fetch_json(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read())


def download_file(url, dst):
    if os.path.exists(dst) and os.path.getsize(dst) > 256:
        return False
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=45) as r:
        data = r.read()
    with open(dst, "wb") as f:
        f.write(data)
    return True


def download_polyhaven_models():
    models = [
        "rock_moss_set_01",
        "rock_moss_set_02",
        "rock_face_01",
        "rock_07",
        "shrub_01",
        "grass_medium_01",
        "moss_01",
        "stone_fire_pit",
        "wooden_lantern_01",
        "treasure_chest",
        "modular_fort_01",
    ]
    for aid in models:
        out_dir = os.path.join(PH_DIR, aid)
        gltf_dst = os.path.join(out_dir, "model.gltf")
        if os.path.exists(gltf_dst) and os.path.getsize(gltf_dst) > 512:
            print(f"[PH] cached {aid}")
            continue
        try:
            info = fetch_json(f"https://api.polyhaven.com/files/{aid}")
            g = info["gltf"]["1k"]["gltf"]
            download_file(g["url"], gltf_dst)
            for rel, meta in g.get("include", {}).items():
                download_file(meta["url"], os.path.join(out_dir, rel.replace("/", os.sep)))
            print(f"[PH] OK {aid} ({1 + len(g.get('include', {}))} files)")
        except Exception as e:
            print(f"[PH] ERR {aid}: {e}")


def download_polyhaven_extra_pbr():
    # Check if better medieval stone/grass textures exist and grab 1K diff/nor/rough
    for tid in ["medieval_blocks_05", "mossy_cobblestone", "forest_leaves_02"]:
        if os.path.exists(os.path.join(PBR_DIR, f"{tid}_diff.jpg")):
            print(f"[PBR] cached {tid}")
            continue
        try:
            info = fetch_json(f"https://api.polyhaven.com/files/{tid}")
            got = []
            for ch, out_suf in [("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough")]:
                ch_d = info.get(ch, {}).get("1k", {})
                url = (ch_d.get("jpg") or ch_d.get("png") or {}).get("url")
                if url:
                    ext = ".png" if url.endswith(".png") else ".jpg"
                    download_file(url, os.path.join(PBR_DIR, f"{tid}_{out_suf}{ext}"))
                    got.append(out_suf)
            print(f"[PBR] OK {tid}: {got}")
        except Exception as e:
            print(f"[PBR] skip {tid}: {e}")


def download_quaternius_env():
    raw_base = "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/"
    tree_data = fetch_json("https://api.github.com/repos/trebeljahr/quaternius-showcase/git/trees/main?recursive=1")
    all_glbs = {t["path"] for t in tree_data.get("tree", []) if t["path"].endswith(".glb")}

    # Discover exact available filenames in nature_pack & medieval packs
    wanted = {
        # Stylized branched trees & bushes
        "nature_pack": [
            "CommonTree_1.glb", "CommonTree_2.glb", "CommonTree_3.glb",
            "CommonTree_Autumn_1.glb", "CommonTree_Autumn_2.glb",
            "PineTree_1.glb", "PineTree_2.glb", "PineTree_3.glb",
            "BirchTree_1.glb", "BirchTree_2.glb",
            "BirchTree_Autumn_1.glb", "BirchTree_Autumn_2.glb",
            "Bush_1.glb", "Bush_2.glb", "BushBerries_1.glb", "BushBerries_2.glb",
            "Rock_1.glb", "Rock_2.glb", "Rock_3.glb", "Rock_Moss_1.glb", "Rock_Moss_2.glb",
            "Grass_1.glb", "Grass_2.glb", "Flowers_1.glb", "Flowers_2.glb",
        ],
        # Medieval village landmarks
        "medieval_village_pack": [
            "House_1.glb", "House_2.glb", "House_3.glb", "House_4.glb",
            "Inn.glb", "Blacksmith.glb", "Bell_Tower.glb", "Gazebo.glb",
            "Bonfire_Lit.glb", "Cart.glb", "Well.glb", "Fence.glb",
            "Crate.glb", "Barrel.glb", "Market_Stand_1.glb", "Mill.glb", "Windmill.glb",
        ],
        # Modular castle towers & walls
        "modular_medieval_buildings_pack": [
            "Tower.glb", "PointyTower.glb", "SmallSquareTowerBricks.glb",
            "TallWallBricks.glb", "TallWallEntrance.glb", "WallBricks.glb", "WallEntrance.glb",
        ],
        # Dungeon/temple arches, columns & banners
        "modular_dungeon_1": [
            "Arch.glb", "Arch_Door.glb", "Column.glb", "Column2.glb",
            "Banner.glb", "Banner_wall.glb", "Brazier.glb", "Torch.glb",
        ],
    }

    # Also log available files from each pack if any exact name misses
    for pack, names in wanted.items():
        prefix = f"public/glb/{pack}/"
        pack_files = sorted(p[len(prefix):] for p in all_glbs if p.startswith(prefix))
        downloaded = 0
        for name in names:
            rel = prefix + name
            if rel not in all_glbs:
                continue
            dst = os.path.join(ENV_DIR, f"{pack}__{name}")
            try:
                was_new = download_file(raw_base + rel, dst)
                sz_kb = os.path.getsize(dst) / 1024
                if was_new:
                    print(f"[Q] OK {pack}/{name} ({sz_kb:.0f} KB)")
                downloaded += 1
            except Exception as e:
                print(f"[Q] ERR {pack}/{name}: {e}")
        missing = [n for n in names if (prefix + n) not in all_glbs]
        print(f"[Q] {pack}: {downloaded} ready; missing={missing[:8]} (sample avail: {pack_files[:12]})")


if __name__ == "__main__":
    download_polyhaven_models()
    download_polyhaven_extra_pbr()
    download_quaternius_env()
    print("DONE download_2027_env_pack")
