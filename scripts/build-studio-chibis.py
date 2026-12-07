#!/usr/bin/env python3
"""
Builds the curated 7-bot Built-In Studio Chibi Roster:
  - Kept Shinnosuke bots (2): shin-shiro, shin-dino (removes shin-croc & shin-pajama)
  - Upgraded Vector SVG v3 Anime bots (2): anime-yuki, anime-ren
  - Official Studio Anime Chibi bots (3): anime-hutao (Hu Tao), anime-march7 (March 7th), anime-pompom (Pom-Pom)

Outputs:
  - overlay/assets/{anime-hutao,anime-march7,anime-pompom}/<pose>.png (320x320 RGBA)
  - overlay/assets/roster.json (defaultId="shin-shiro", 7 built-in bots)
  - overlay/assets/sockets.json (7 built-in bots)
  - ui/pet-accessories.js (updates BOT_CROWN_SOCKETS cleanly)
  - ui/pet-sprites.js (5 WebP strips + 2 pure Vector SVG v3 strips)
  - optional dual-theme (dark + light) QA contact sheet via --qa-out <path.png>
"""

import base64
import io
import json
import os
import re
import shutil
import sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(ROOT, "overlay", "assets")
DEFAULT_SRC_ROOT = r"C:\Users\ductr\.gemini\antigravity\brain\f5fafe87-cadc-4f87-952e-88d6d5886cab\scratch\sticker-inspect"
SRC_ROOT = os.environ.get("STUDIO_CHIBI_SRC_DIR", DEFAULT_SRC_ROOT)

STATES = [
    "idle", "walk1", "walk2", "typing", "peek",
    "thinking", "working", "happy", "alert", "sleep",
    "butt", "shy"
]

DESKTOP_SIZE = 320
WEB_FRAME_SIZE = 224

REMOVED_BOTS = ["shin-croc", "shin-pajama"]

# Curated 12-pose mappings (100% verified single-outfit, solo-character, zero-text, 32-bit RGBA)
STUDIO_PACKS = [
    {
        "id": "anime-hutao",
        "name": "Hu Tao",
        "titleVi": "Đường Chủ Vãng Sinh · Genshin",
        "titleEn": "Wangsheng Director · Genshin",
        "themeVi": "Hu Tao Lửa Ma Trơi",
        "accentColor": "#EF4444",
        "chipBg": "#FEE2E2",
        "srcDir": os.path.join(SRC_ROOT, "hutao"),
        "poses": {
            "idle":     "06_Icon_Emoji_Paimon_s_Paintings_05_Hu_Tao_6.png",   # 880x880 sparkling finger-gun smile
            "walk1":    "10_Icon_Emoji_Paimon_s_Paintings_10_Hu_Tao_2.png",   # 300x300 joyful waving bounce
            "walk2":    "08_Icon_Emoji_Paimon_s_Paintings_05_Hu_Tao_8.png",   # 880x880 lively laughing stride
            "typing":   "02_Icon_Emoji_Paimon_s_Paintings_05_Hu_Tao_2.png",   # 880x880 writing notes with brush pen
            "peek":     "14_Icon_Emoji_Paimon_s_Paintings_27_Hu_Tao_1.png",   # 340x340 sharp arms-crossed X-inspect
            "thinking": "01_Icon_Emoji_Paimon_s_Paintings_05_Hu_Tao_1.png",   # 880x880 sly chin-finger plotting
            "working":  "13_Icon_Emoji_Paimon_s_Paintings_24_Hu_Tao_1.png",   # 340x340 casting twin blazing mini ghosts
            "happy":    "04_Icon_Emoji_Paimon_s_Paintings_05_Hu_Tao_4.png",   # 880x880 winking finger-guns + sakura bursts
            "alert":    "09_Icon_Emoji_Paimon_s_Paintings_10_Hu_Tao_1.png",   # 300x300 startled gasp + bold yellow !
            "sleep":    "15_Icon_Emoji_Paimon_s_Paintings_27_Hu_Tao_2.png",   # 340x340 cozy closed-eye sleepy yawn
            "butt":     "05_Icon_Emoji_Paimon_s_Paintings_05_Hu_Tao_5.png",   # 880x880 playful Boo Tao ghost prank
            "shy":      "11_Icon_Emoji_Paimon_s_Paintings_10_Hu_Tao_3.png",   # 300x300 winking blowing pink heart kiss
        },
    },
    {
        "id": "anime-march7",
        "name": "March 7th",
        "titleVi": "Nữ Thần Ảnh Chụp · Star Rail",
        "titleEn": "Astral Shutterbug · Star Rail",
        "themeVi": "March 7th Pastel Hồng",
        "accentColor": "#F472B6",
        "chipBg": "#FCE7F3",
        "srcDir": os.path.join(SRC_ROOT, "march7"),
        "poses": {
            "idle":     "03_Sticker_PPG_01_March_7th_03.png",                 # 800x800 winking thumbs-up
            "walk1":    "16_Sticker_PPG_01_March_7th_16.png",                 # 800x800 sprinting full-speed + !
            "walk2":    "08_Sticker_PPG_01_March_7th_08.png",                 # 800x800 proud breezy sakura stride
            "typing":   "10_Sticker_PPG_01_March_7th_10.png",                 # 800x800 focused sweating hustle
            "peek":     "01_Sticker_PPG_01_March_7th_01.png",                 # 800x800 peeking behind swirl lollipop
            "thinking": "05_Sticker_PPG_01_March_7th_05.png",                 # 800x800 sly squinting hand-over-mouth
            "working":  "11_Sticker_PPG_01_March_7th_11.png",                 # 800x800 heart-shades boss mode
            "happy":    "02_Sticker_PPG_01_March_7th_02.png",                 # 800x800 radiant winking star-flash
            "alert":    "06_Sticker_PPG_01_March_7th_06.png",                 # 800x800 angry steam puff + anger mark
            "sleep":    "15_Sticker_PPG_01_March_7th_15.png",                 # 800x800 sleeping Zzz bubble + camera
            "butt":     "09_Sticker_PPG_01_March_7th_09.png",                 # 800x800 cheering lightsticks + megaphone
            "shy":      "07_Sticker_PPG_01_March_7th_07.png",                 # 800x800 rosy cheeks cupping face
        },
    },
    {
        "id": "anime-pompom",
        "name": "Pom-Pom",
        "titleVi": "Trưởng Tàu Tinh Tú · Star Rail",
        "titleEn": "Astral Conductor · Star Rail",
        "themeVi": "Pom-Pom Trưởng Tàu",
        "accentColor": "#E11D48",
        "chipBg": "#FFE4E6",
        "srcDir": os.path.join(SRC_ROOT, "pompom_only"),
        "poses": {
            "idle":     "01_Sticker_PPG_07_Pom-Pom_01.png",                   # 510x510 cheerful waving + blossoms
            "walk1":    "14_Sticker_PPG_07_Pom-Pom_14.png",                   # 510x510 bustling with feather duster
            "walk2":    "19_Sticker_PPG_29_Pom-Pom_01.png",                   # 256x256 trotting happily with gift
            "typing":   "05_Sticker_PPG_07_Pom-Pom_05.png",                   # 510x510 checkmark clipboard
            "peek":     "16_Sticker_PPG_07_Pom-Pom_16.png",                   # 510x510 magnifying glass + ?
            "thinking": "07_Sticker_PPG_07_Pom-Pom_07.png",                   # 510x510 head tilt + golden ?
            "working":  "09_Sticker_PPG_07_Pom-Pom_09.png",                   # 510x510 chalkboard/terminal + !
            "happy":    "06_Sticker_PPG_07_Pom-Pom_06.png",                   # 510x510 starry eyes + golden thumbs-up
            "alert":    "08_Sticker_PPG_07_Pom-Pom_08.png",                   # 510x510 startled jump + double !!
            "sleep":    "11_Sticker_PPG_07_Pom-Pom_11.png",                   # 510x510 cozy warm tea/noodle break
            "butt":     "12_Sticker_PPG_07_Pom-Pom_12.png",                   # 510x510 joyful dance + music notes
            "shy":      "03_Sticker_PPG_07_Pom-Pom_03.png",                   # 510x510 heart-ears hugging red heart
        },
    },
]

ROSTER_META = [
    {
        "id": "shin-shiro",
        "name": "Shin & Bạch Tuyết",
        "titleVi": "Áo Đỏ + Cún Bạch Tuyết",
        "titleEn": "Classic Shin & Shiro",
        "themeVi": "Shin Áo Đỏ & Bạch Tuyết",
        "accentColor": "#EF4444",
        "chipBg": "#FEE2E2",
    },
    {
        "id": "shin-dino",
        "name": "Shin Khủng Long",
        "titleVi": "Khủng Long Xanh Rêu",
        "titleEn": "Sage Kaiju Shin",
        "themeVi": "Shin Khủng Long Xanh",
        "accentColor": "#547A65",
        "chipBg": "#DDF0E4",
    },
    {
        "id": "anime-yuki",
        "name": "Yuki Cyber",
        "titleVi": "Idol Twintail · Anime SVG",
        "titleEn": "Cyber Twintail · Anime SVG",
        "themeVi": "Yuki Idol Cyber SVG",
        "accentColor": "#06B6D4",
        "chipBg": "#CFFAFE",
    },
    {
        "id": "anime-ren",
        "name": "Ren Kitsune",
        "titleVi": "Hồ Ly Đền Thờ · Anime SVG",
        "titleEn": "Shrine Kitsune · Anime SVG",
        "themeVi": "Ren Hồ Ly Samurai SVG",
        "accentColor": "#F43F5E",
        "chipBg": "#FFE4E6",
    },
    {
        "id": "anime-hutao",
        "name": "Hu Tao",
        "titleVi": "Đường Chủ Vãng Sinh · Genshin",
        "titleEn": "Wangsheng Director · Genshin",
        "themeVi": "Hu Tao Lửa Ma Trơi",
        "accentColor": "#EF4444",
        "chipBg": "#FEE2E2",
    },
    {
        "id": "anime-march7",
        "name": "March 7th",
        "titleVi": "Nữ Thần Ảnh Chụp · Star Rail",
        "titleEn": "Astral Shutterbug · Star Rail",
        "themeVi": "March 7th Pastel Hồng",
        "accentColor": "#F472B6",
        "chipBg": "#FCE7F3",
    },
    {
        "id": "anime-pompom",
        "name": "Pom-Pom",
        "titleVi": "Trưởng Tàu Tinh Tú · Star Rail",
        "titleEn": "Astral Conductor · Star Rail",
        "themeVi": "Pom-Pom Trưởng Tàu",
        "accentColor": "#E11D48",
        "chipBg": "#FFE4E6",
    },
]


def premul_resize(im: Image.Image, size) -> Image.Image:
    arr = np.asarray(im.convert("RGBA"), dtype=np.float32) / 255.0
    a = arr[:, :, 3:4]
    pre = np.concatenate([arr[:, :, :3] * a, a], axis=-1)
    pil_pre = Image.fromarray(np.clip(np.round(pre * 255.0), 0, 255).astype(np.uint8))
    res_pre = pil_pre.resize(size, Image.LANCZOS)
    r_arr = np.asarray(res_pre, dtype=np.float32) / 255.0
    ra = r_arr[:, :, 3:4]
    safe_a = np.where(ra > 1e-4, ra, 1.0)
    rgb = np.where(ra > 1e-4, np.clip(r_arr[:, :, :3] / safe_a, 0.0, 1.0), 0.0)
    ra_clean = np.where(ra < 0.025, 0.0, ra)
    out = np.concatenate([rgb, ra_clean], axis=-1)
    return Image.fromarray(np.clip(np.round(out * 255.0), 0, 255).astype(np.uint8))


def normalize_rgba_frame(rgba: Image.Image, size: int) -> Image.Image:
    arr = np.asarray(rgba.convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > 20)
    if len(xs) == 0:
        return premul_resize(rgba, (size, size))
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    cropped = rgba.crop((x0, y0, x1, y1))

    max_w = int(size * 0.90)
    max_h = int(size * 0.90)
    scale = min(max_w / cropped.width, max_h / cropped.height)
    nw = max(1, int(round(cropped.width * scale)))
    nh = max(1, int(round(cropped.height * scale)))
    resized = premul_resize(cropped, (nw, nh))

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - nw) // 2
    oy = size - nh - int(size * 0.04)
    canvas.alpha_composite(resized, (ox, oy))
    return canvas


def measure_crown_socket(tile_320: Image.Image):
    a_ch = np.asarray(tile_320)[:, :, 3]
    ys = np.where(np.any(a_ch >= 96, axis=1))[0]
    if len(ys) == 0:
        return [0.5, 0.14]
    top_y = int(ys[0])
    band = a_ch[top_y:min(DESKTOP_SIZE, top_y + 18), :]
    xs = np.where(band >= 96)[1]
    cx = float(np.mean(xs) / DESKTOP_SIZE) if len(xs) else 0.5
    cy = float((top_y + 4) / DESKTOP_SIZE)
    return [
        round(max(0.24, min(0.76, cx)), 3),
        round(max(0.05, min(0.45, cy)), 3),
    ]


def build_webp_strip_from_dir(bot_dir: str, quality: int = 86) -> bytes:
    strip = Image.new("RGBA", (WEB_FRAME_SIZE * len(STATES), WEB_FRAME_SIZE), (0, 0, 0, 0))
    for idx, st in enumerate(STATES):
        fp = os.path.join(bot_dir, f"{st}.png")
        hi = Image.open(fp).convert("RGBA")
        lo = premul_resize(hi, (WEB_FRAME_SIZE, WEB_FRAME_SIZE))
        strip.alpha_composite(lo, (idx * WEB_FRAME_SIZE, 0))
    buf = io.BytesIO()
    strip.save(buf, format="WEBP", quality=quality, method=6)
    return buf.getvalue()


def update_pet_accessories_sockets(all_sockets: dict):
    acc_path = os.path.join(ROOT, "ui", "pet-accessories.js")
    src = open(acc_path, "r", encoding="utf-8").read()
    m = re.search(r"(export const BOT_CROWN_SOCKETS = )(\{[\s\S]*?\n\});", src)
    if not m:
        raise RuntimeError("Could not locate BOT_CROWN_SOCKETS in ui/pet-accessories.js")
    formatted = json.dumps(all_sockets, indent=2)
    next_src = src[:m.start()] + m.group(1) + formatted + ";" + src[m.end():]
    open(acc_path, "w", encoding="utf-8", newline="\n").write(next_src)


def main():
    qa_out = None
    if "--qa-out" in sys.argv:
        i = sys.argv.index("--qa-out")
        if i + 1 < len(sys.argv):
            qa_out = sys.argv[i + 1]

    # 1. Remove dropped Shin skins cleanly
    for old_id in REMOVED_BOTS:
        old_dir = os.path.join(ASSETS_DIR, old_id)
        if os.path.exists(old_dir):
            shutil.rmtree(old_dir)
            print(f"[roster] Removed legacy skin directory: overlay/assets/{old_id}")

    # 2. Load existing sockets and strip removed skins
    sockets_path = os.path.join(ASSETS_DIR, "sockets.json")
    sockets_doc = json.load(open(sockets_path, "r", encoding="utf-8"))
    for old_id in REMOVED_BOTS:
        sockets_doc.pop(old_id, None)

    # 3. Process the 3 new Studio Chibi packs -> 320x320 RGBA PNGs + crown sockets
    qa_strips = []
    for pack in STUDIO_PACKS:
        bid = pack["id"]
        out_dir = os.path.join(ASSETS_DIR, bid)
        os.makedirs(out_dir, exist_ok=True)
        sockets_doc[bid] = {}

        row_dark = Image.new("RGBA", (WEB_FRAME_SIZE * len(STATES), WEB_FRAME_SIZE), (11, 19, 40, 255))
        row_light = Image.new("RGBA", (WEB_FRAME_SIZE * len(STATES), WEB_FRAME_SIZE), (248, 250, 252, 255))
        draw_d = ImageDraw.Draw(row_dark)
        draw_l = ImageDraw.Draw(row_light)

        for idx, st in enumerate(STATES):
            src_fp = os.path.join(pack["srcDir"], pack["poses"][st])
            if not os.path.exists(src_fp):
                raise FileNotFoundError(f"Missing studio source for {bid}/{st}: {src_fp}")
            raw_im = Image.open(src_fp).convert("RGBA")
            hi = normalize_rgba_frame(raw_im, DESKTOP_SIZE)
            hi.save(os.path.join(out_dir, f"{st}.png"), optimize=True)
            sockets_doc[bid][st] = measure_crown_socket(hi)

            lo = premul_resize(hi, (WEB_FRAME_SIZE, WEB_FRAME_SIZE))
            row_dark.alpha_composite(lo, (idx * WEB_FRAME_SIZE, 0))
            row_light.alpha_composite(lo, (idx * WEB_FRAME_SIZE, 0))
            draw_d.text((idx * WEB_FRAME_SIZE + 8, 6), f"{bid}:{st}", fill=(148, 163, 184, 255))
            draw_l.text((idx * WEB_FRAME_SIZE + 8, 6), f"{bid}:{st}", fill=(51, 65, 85, 255))

        qa_strips.append(row_dark)
        qa_strips.append(row_light)
        total_kb = sum(os.path.getsize(os.path.join(out_dir, f"{st}.png")) for st in STATES) / 1024.0
        print(f"[studio] Built {bid} ({pack['name']}): 12x 320px RGBA PNGs ({total_kb:.1f} KB)")

    # 4. Reorder sockets cleanly to match the 7-bot roster
    ordered_sockets = {}
    for meta in ROSTER_META:
        bid = meta["id"]
        if bid not in sockets_doc:
            raise RuntimeError(f"Missing crown sockets for {bid}")
        ordered_sockets[bid] = sockets_doc[bid]

    with open(sockets_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(ordered_sockets, f, indent=2)
        f.write("\n")
    update_pet_accessories_sockets(ordered_sockets)
    print(f"[sockets] Synced 7 built-in bots to overlay/assets/sockets.json & ui/pet-accessories.js")

    # 5. Write overlay/assets/roster.json
    roster_path = os.path.join(ASSETS_DIR, "roster.json")
    with open(roster_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump({
            "defaultId": "shin-shiro",
            "states": STATES,
            "frameSize": DESKTOP_SIZE,
            "webFrameSize": WEB_FRAME_SIZE,
            "characters": ROSTER_META,
        }, f, indent=2, ensure_ascii=False)
        f.write("\n")

    # 6. Build ui/pet-sprites.js (5 WebP strips + 2 pure Vector SVG v3 strips)
    raster_ids = ["shin-shiro", "shin-dino", "anime-hutao", "anime-march7", "anime-pompom"]
    webp_entries = {}
    for bid in raster_ids:
        bot_dir = os.path.join(ASSETS_DIR, bid)
        q = 86 if bid.startswith("anime-") else 88
        wb = build_webp_strip_from_dir(bot_dir, quality=q)
        webp_entries[bid] = "data:image/webp;base64," + base64.b64encode(wb).decode("ascii")
        print(f"[sprites] {bid}: WebP strip = {len(wb)/1024:.1f} KB")

    js_lines = [
        "import { ANIME_BUILTIN_SPECS, buildAnimeSvgSpriteStrip } from './anime-svg-engine.js';",
        "// Auto-generated by scripts/build-studio-chibis.py — 7 built-in Studio Chibis x 12 distinct poses",
        f"export const PET_STATES = {json.dumps(STATES)};",
        f"export const PET_FRAME_SIZE = {WEB_FRAME_SIZE};",
        "export const PET_SHEETS = {",
        f'  "shin-shiro": {json.dumps(webp_entries["shin-shiro"])},',
        f'  "shin-dino": {json.dumps(webp_entries["shin-dino"])},',
        "  \"anime-yuki\": buildAnimeSvgSpriteStrip(ANIME_BUILTIN_SPECS['anime-yuki']),",
        "  \"anime-ren\": buildAnimeSvgSpriteStrip(ANIME_BUILTIN_SPECS['anime-ren']),",
        f'  "anime-hutao": {json.dumps(webp_entries["anime-hutao"])},',
        f'  "anime-march7": {json.dumps(webp_entries["anime-march7"])},',
        f'  "anime-pompom": {json.dumps(webp_entries["anime-pompom"])}',
        "};",
        ""
    ]
    sprites_path = os.path.join(ROOT, "ui", "pet-sprites.js")
    with open(sprites_path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(js_lines))
    print(f"[sprites] Wrote ui/pet-sprites.js ({os.path.getsize(sprites_path)/1024:.1f} KB)")

    # 7. Optional dual-theme QA contact sheet
    if qa_out:
        os.makedirs(os.path.dirname(qa_out), exist_ok=True)
        qa_all = Image.new("RGBA", (WEB_FRAME_SIZE * len(STATES), WEB_FRAME_SIZE * len(qa_strips)))
        for idx, row_im in enumerate(qa_strips):
            qa_all.paste(row_im, (0, idx * WEB_FRAME_SIZE))
        qa_all.save(qa_out)
        print(f"[qa] Saved dual-theme 36-frame studio QA sheet -> {qa_out}")


if __name__ == "__main__":
    main()
