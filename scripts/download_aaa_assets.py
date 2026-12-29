"""
Phase 1: Download clean artist-modeled CC0 characters, 76-95 clip animations,
detached 3D weapons, PolyHaven 1K photogrammetric shrubs/grass/rocks, and check dragon GLB.
Idempotent — skips existing non-empty cached files.
"""
import json
import os
import urllib.request

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KAYKIT_DIR = os.path.join(REPO_ROOT, "public", "models", "kaykit")
QUAT_CHAR_DIR = os.path.join(REPO_ROOT, "public", "models", "quaternius_chars")
ENV_DIR = os.path.join(REPO_ROOT, "public", "models", "env_2027")
PH_DIR = os.path.join(REPO_ROOT, "public", "models", "ph")
MODELS_DIR = os.path.join(REPO_ROOT, "public", "models")

for d in (KAYKIT_DIR, QUAT_CHAR_DIR, ENV_DIR, PH_DIR, MODELS_DIR):
    os.makedirs(d, exist_ok=True)

HEADERS = {"User-Agent": "shiesty-moba-dev/2.0"}


def fetch_json(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read())


def download_file(url, dst):
    if os.path.exists(dst) and os.path.getsize(dst) > 512:
        print(f"  [SKIP] {os.path.relpath(dst, REPO_ROOT)} ({os.path.getsize(dst)/1e3:.0f} KB)")
        return True
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
    with open(dst, "wb") as f:
        f.write(data)
    print(f"  [OK]   {os.path.relpath(dst, REPO_ROOT)} ({len(data)/1e3:.0f} KB)")
    return True


def main():
    print("=== 1. KayKit CC0 Characters & Animation Libraries ===")
    kaykit_files = [
        (
            "https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/main/addons/kaykit_character_pack_adventures/Characters/gltf/Knight.glb",
            os.path.join(KAYKIT_DIR, "Knight.glb"),
        ),
        (
            "https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0/main/addons/kaykit_character_pack_skeletons/Characters/gltf/Skeleton_Mage.glb",
            os.path.join(KAYKIT_DIR, "Skeleton_Mage.glb"),
        ),
    ]
    for url, dst in kaykit_files:
        download_file(url, dst)

    print("=== 2. Quaternius CC0 Artist Humanoids & Weapons ===")
    qbase = "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/"
    quat_files = [
        ("cyberpunk_pack/Character.glb", "cyberpunk_Character.glb"),
        ("single_knight_pack/KnightCharacter.glb", "KnightCharacter.glb"),
        ("single_knight_pack/Katana.glb", "Katana.glb"),
        ("single_knight_pack/Sword.glb", "Sword.glb"),
        ("single_knight_pack/Helmet1.glb", "Helmet1.glb"),
        ("rpg_items_pack/Axe_Double.glb", "Axe_Double.glb"),
        ("rpg_items_pack/Axe_Double_Golden.glb", "Axe_Double_Golden.glb"),
        ("medieval_weapons_pack/Claymore.glb", "Claymore.glb"),
        ("medieval_weapons_pack/Scythe.glb", "Scythe.glb"),
        ("medieval_weapons_pack/Spear.glb", "Spear.glb"),
        ("medieval_weapons_pack/Shield_Celtic_Golden.glb", "Shield_Celtic_Golden.glb"),
        ("medieval_weapons_pack/Hammer_Double.glb", "Hammer_Double.glb"),
        ("rpg_items_pack/Armor_Golden.glb", "Armor_Golden.glb"),
        ("medieval_weapons_pack/Bow_Golden.glb", "Bow_Golden.glb"),
        ("medieval_weapons_pack/Dagger.glb", "Dagger.glb"),
        ("modular_men/Suit.glb", "Suit.glb"),
        ("modular_men/King.glb", "King.glb"),
        ("modular_men/Adventurer.glb", "Adventurer.glb"),
        ("modular_women/Witch.glb", "Witch.glb"),
    ]
    for rel, out_name in quat_files:
        download_file(qbase + rel, os.path.join(QUAT_CHAR_DIR, out_name))

    print("=== 3. PolyHaven 1K Photogrammetric Shrubs, Grass & Cliff Rock ===")
    for aid in ["shrub_02", "grass_medium_02", "rock_face_02"]:
        out_dir = os.path.join(PH_DIR, aid)
        gltf_dst = os.path.join(out_dir, "model.gltf")
        if os.path.exists(gltf_dst) and os.path.getsize(gltf_dst) > 512:
            print(f"  [SKIP] public/models/ph/{aid}/model.gltf")
            continue
        info = fetch_json(f"https://api.polyhaven.com/files/{aid}")
        g = info["gltf"]["1k"]["gltf"]
        download_file(g["url"], gltf_dst)
        for rel, meta in g.get("include", {}).items():
            download_file(meta["url"], os.path.join(out_dir, rel.replace("/", os.sep)))

    print("=== 4. Quaternius Modular Medieval Buildings Check & Download ===")
    for rel in [
        "modular_medieval_buildings_pack/PointyTower.glb",
        "modular_medieval_buildings_pack/LargeSquareTowerBricks.glb",
        "modular_medieval_buildings_pack/Tower.glb",
        "modular_medieval_buildings_pack/Bridge.glb",
        "real_time_strategy_pack/WatchTower_SecondAge_Level3.glb",
        "real_time_strategy_pack/TowerHouse_SecondAge.glb",
    ]:
        out_name = rel.replace("/", "__")
        download_file(qbase + rel, os.path.join(ENV_DIR, out_name))

    print("=== 5. Lunar Dragon CC0 Check ===")
    dragon_dst = os.path.join(MODELS_DIR, "dragon_lunar.glb")
    try:
        download_file(
            "https://raw.githubusercontent.com/ToxSam/cc0-models-Polygonal-Mind/main/projects/lunar-year/Dragon.glb",
            dragon_dst,
        )
        import trimesh
        sc = trimesh.load(dragon_dst, force="scene")
        print(f"  [DRAGON] extents={list(round(float(x), 2) for x in sc.extents)} geoms={len(sc.geometry)}")
    except Exception as e:
        print(f"  [DRAGON] ERR: {e}")

    print("=== PHASE 1 DOWNLOAD COMPLETE ===")


if __name__ == "__main__":
    main()
