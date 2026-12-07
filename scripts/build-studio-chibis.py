#!/usr/bin/env python3
"""
Builds the curated 7-bot 100% FULL-BODY Built-In Studio Chibi Roster:
  - Kept Full-Body Shinnosuke bots (2): shin-shiro, shin-dino
  - Upgraded Full-Body Vector SVG v3 Anime bots (2): anime-yuki, anime-ren
  - Official Full-Body Studio Anime Chibi bots (3):
      * anime-paimon (Paimon — Genshin Impact, 460x480 full-body official sprites)
      * anime-elysia (Elysia / Miss Pink Elf — Honkai Impact 3rd, 550x700 full-body + 12 CV studio expressions)
      * anime-pompom (Pom-Pom — Honkai: Star Rail, 510x510 full-body official sprites)

Removes bust-only legacy packs (anime-hutao, anime-march7) and retired Shin skins (shin-croc, shin-pajama).
"""

import base64
import io
import json
import os
import re
import shutil
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(ROOT, "overlay", "assets")
DEFAULT_SCRATCH = r"C:\Users\ductr\.gemini\antigravity\brain\f5fafe87-cadc-4f87-952e-88d6d5886cab\scratch"
SCRATCH = os.environ.get("STUDIO_CHIBI_SCRATCH", DEFAULT_SCRATCH)

STATES = [
    "idle", "walk1", "walk2", "typing", "peek",
    "thinking", "working", "happy", "alert", "sleep",
    "butt", "shy"
]

DESKTOP_SIZE = 320
WEB_FRAME_SIZE = 224
INK_RGBA = (43, 29, 25, 255)

REMOVED_BOTS = ["shin-croc", "shin-pajama", "anime-hutao", "anime-march7"]

PAIMON_TPRGT = os.path.join(SCRATCH, "true-fullbody")
SYNTH_V2 = os.path.join(SCRATCH, "fullbody-synth-v2")
POMPOM_SRC = os.path.join(SCRATCH, "sticker-inspect", "pompom_only")

STUDIO_PACKS = [
    {
        "id": "anime-paimon",
        "name": "Paimon",
        "titleVi": "Hộ Vệ Tinh Tú · Genshin",
        "titleEn": "Starlight Guide · Genshin",
        "themeVi": "Paimon Toàn Thân",
        "accentColor": "#F59E0B",
        "chipBg": "#FEF3C7",
        "workingBadge": True,
        "poses": {
            "idle":     (os.path.join(PAIMON_TPRGT, "paimon_08_TPRGT_Sprite_Paimon_Neutral.png"), 0.0),
            "walk1":    (os.path.join(PAIMON_TPRGT, "paimon_07_TPRGT_Sprite_Paimon_Happy.png"), -4.5),
            "walk2":    (os.path.join(PAIMON_TPRGT, "paimon_07_TPRGT_Sprite_Paimon_Happy.png"), 4.5),
            "typing":   (os.path.join(PAIMON_TPRGT, "paimon_05_TPRGT_Sprite_Paimon_Distressed.png"), 0.0),
            "peek":     (os.path.join(PAIMON_TPRGT, "paimon_10_TPRGT_Sprite_Paimon_Surprised.png"), 0.0),
            "thinking": (os.path.join(PAIMON_TPRGT, "paimon_01_TPRGT_Sprite_Paimon_Angry.png"), 0.0),
            "working":  (os.path.join(PAIMON_TPRGT, "paimon_06_TPRGT_Sprite_Paimon_Excited.png"), 0.0),
            "happy":    (os.path.join(PAIMON_TPRGT, "paimon_02_TPRGT_Sprite_Paimon_Cheer.png"), 0.0),
            "alert":    (os.path.join(PAIMON_TPRGT, "paimon_09_TPRGT_Sprite_Paimon_Shocked.png"), 0.0),
            "sleep":    (os.path.join(SYNTH_V2, "anime-paimon", "sleep.png"), 0.0),
            "butt":     (os.path.join(PAIMON_TPRGT, "paimon_03_TPRGT_Sprite_Paimon_Clap.png"), 0.0),
            "shy":      (os.path.join(PAIMON_TPRGT, "paimon_04_TPRGT_Sprite_Paimon_Cry.png"), 0.0),
        },
        "preNormalized": {"sleep"},
    },
    {
        "id": "anime-elysia",
        "name": "Elysia Elf",
        "titleVi": "Tiên Tộc Hồng · Honkai",
        "titleEn": "Miss Pink Elf · Honkai",
        "themeVi": "Elysia Tiên Tộc Hồng",
        "accentColor": "#EC4899",
        "chipBg": "#FCE7F3",
        "workingBadge": False,
        "sharpenRgb": (1.1, 130, 2),
        "poses": {st: (os.path.join(SYNTH_V2, "anime-elysia", f"{st}.png"), 0.0) for st in STATES},
        "preNormalized": set(STATES),
    },
    {
        "id": "anime-pompom",
        "name": "Pom-Pom",
        "titleVi": "Trưởng Tàu Tinh Tú · Star Rail",
        "titleEn": "Astral Conductor · Star Rail",
        "themeVi": "Pom-Pom Trưởng Tàu",
        "accentColor": "#E11D48",
        "chipBg": "#FFE4E6",
        "workingBadge": False,
        "poses": {
            "idle":     (os.path.join(POMPOM_SRC, "01_Sticker_PPG_07_Pom-Pom_01.png"), 0.0),
            "walk1":    (os.path.join(POMPOM_SRC, "14_Sticker_PPG_07_Pom-Pom_14.png"), 0.0),
            "walk2":    (os.path.join(POMPOM_SRC, "19_Sticker_PPG_29_Pom-Pom_01.png"), 0.0),
            "typing":   (os.path.join(POMPOM_SRC, "05_Sticker_PPG_07_Pom-Pom_05.png"), 0.0),
            "peek":     (os.path.join(POMPOM_SRC, "16_Sticker_PPG_07_Pom-Pom_16.png"), 0.0),
            "thinking": (os.path.join(POMPOM_SRC, "07_Sticker_PPG_07_Pom-Pom_07.png"), 0.0),
            "working":  (os.path.join(POMPOM_SRC, "09_Sticker_PPG_07_Pom-Pom_09.png"), 0.0),
            "happy":    (os.path.join(POMPOM_SRC, "06_Sticker_PPG_07_Pom-Pom_06.png"), 0.0),
            "alert":    (os.path.join(POMPOM_SRC, "08_Sticker_PPG_07_Pom-Pom_08.png"), 0.0),
            "sleep":    (os.path.join(POMPOM_SRC, "11_Sticker_PPG_07_Pom-Pom_11.png"), 0.0),
            "butt":     (os.path.join(POMPOM_SRC, "12_Sticker_PPG_07_Pom-Pom_12.png"), 0.0),
            "shy":      (os.path.join(POMPOM_SRC, "03_Sticker_PPG_07_Pom-Pom_03.png"), 0.0),
        },
        "preNormalized": set(),
    },
]

ROSTER_META = [
    {
        "id": "anime-paimon",
        "name": "Paimon",
        "titleVi": "Hộ Vệ Tinh Tú · Genshin",
        "titleEn": "Starlight Guide · Genshin",
        "themeVi": "Paimon Toàn Thân",
        "accentColor": "#F59E0B",
        "chipBg": "#FEF3C7",
    },
    {
        "id": "anime-elysia",
        "name": "Elysia Elf",
        "titleVi": "Tiên Tộc Hồng · Honkai",
        "titleEn": "Miss Pink Elf · Honkai",
        "themeVi": "Elysia Tiên Tộc Hồng",
        "accentColor": "#EC4899",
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


def normalize_rgba_frame(rgba: Image.Image, size: int, tilt_deg: float = 0.0) -> Image.Image:
    src = rgba.convert("RGBA")
    if abs(tilt_deg) > 0.1:
        src = src.rotate(tilt_deg, resample=Image.BICUBIC, expand=True)
    arr = np.asarray(src)
    ys, xs = np.where(arr[:, :, 3] > 20)
    if len(xs) == 0:
        return premul_resize(src, (size, size))
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    cropped = src.crop((x0, y0, x1, y1))

    max_w = int(size * 0.88)
    max_h = int(size * 0.90)
    scale = min(max_w / cropped.width, max_h / cropped.height)
    nw = max(1, int(round(cropped.width * scale)))
    nh = max(1, int(round(cropped.height * scale)))
    resized = premul_resize(cropped, (nw, nh))

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - nw) // 2
    oy = size - nh - int(size * 0.03)
    canvas.alpha_composite(resized, (ox, oy))
    return canvas


def stamp_working_holo_badge(frame_320: Image.Image) -> Image.Image:
    out = frame_320.copy()
    S4 = 256
    badge = Image.new("RGBA", (S4, S4), (0, 0, 0, 0))
    d = ImageDraw.Draw(badge)
    d.rounded_rectangle((20, 44, 236, 198), radius=30, fill=(15, 23, 42, 248), outline=INK_RGBA, width=14)
    d.rounded_rectangle((34, 58, 222, 184), radius=20, fill=(15, 29, 54, 255), outline=(56, 189, 248, 255), width=6)
    d.line([(54, 96), (82, 114), (54, 132)], fill=(52, 211, 153, 255), width=12, joint="curve")
    d.line([(96, 132), (128, 132)], fill=(167, 243, 208, 255), width=11)
    d.line([(142, 102), (202, 102)], fill=(56, 189, 248, 255), width=12)
    d.line([(56, 158), (196, 158)], fill=(250, 204, 21, 255), width=12)
    badge_sm = premul_resize(badge, (66, 66))
    out.alpha_composite(badge_sm, (242, 48))
    return out


def sharpen_rgba_rgb_only(im: Image.Image, radius: float, percent: int, threshold: int) -> Image.Image:
    rgba = im.convert("RGBA")
    r, g, b, a = rgba.split()
    rgb = Image.merge("RGB", (r, g, b)).filter(
        ImageFilter.UnsharpMask(radius=radius, percent=percent, threshold=threshold)
    )
    sr, sg, sb = rgb.split()
    return Image.merge("RGBA", (sr, sg, sb, a))


def measure_crown_socket(tile_320: Image.Image):
    """Find the true head-dome crown, ignoring narrow pointy hairpins or floating Zzz badges."""
    a_ch = np.asarray(tile_320)[:, :, 3]
    x_lo = int(DESKTOP_SIZE * 0.16)
    x_hi = int(DESKTOP_SIZE * 0.84)
    for min_span in (68, 44, 16):
        for y in range(DESKTOP_SIZE):
            row = a_ch[y, x_lo:x_hi] >= 96
            if not np.any(row):
                continue
            # Find longest contiguous opaque span on this row
            best_len = 0
            best_start = 0
            cur_len = 0
            cur_start = 0
            for idx, val in enumerate(row):
                if val:
                    if cur_len == 0:
                        cur_start = idx
                    cur_len += 1
                    if cur_len > best_len:
                        best_len = cur_len
                        best_start = cur_start
                else:
                    cur_len = 0
            if best_len >= min_span:
                # Sample a small band below this crown row to stabilize cx
                band_lo = max(x_lo, x_lo + best_start - 10)
                band_hi = min(x_hi, x_lo + best_start + best_len + 10)
                band = a_ch[y:min(DESKTOP_SIZE, y + 14), band_lo:band_hi]
                xs = np.where(band >= 96)[1]
                cx = float((band_lo + np.mean(xs)) / DESKTOP_SIZE) if len(xs) else ((x_lo + best_start + best_len * 0.5) / DESKTOP_SIZE)
                cy = float(max(0, y - 2) / DESKTOP_SIZE)
                return [
                    round(max(0.28, min(0.72, cx)), 3),
                    round(max(0.05, min(0.45, cy)), 3),
                ]
    return [0.5, 0.14]


def build_webp_strip_from_dir(bot_dir: str, quality: int = 88) -> bytes:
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

    for old_id in REMOVED_BOTS:
        old_dir = os.path.join(ASSETS_DIR, old_id)
        if os.path.exists(old_dir):
            shutil.rmtree(old_dir)
            print(f"[roster] Removed legacy/bust directory: overlay/assets/{old_id}")

    sockets_path = os.path.join(ASSETS_DIR, "sockets.json")
    sockets_doc = json.load(open(sockets_path, "r", encoding="utf-8"))
    for old_id in REMOVED_BOTS:
        sockets_doc.pop(old_id, None)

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
            src_fp, tilt_deg = pack["poses"][st]
            if not os.path.exists(src_fp):
                raise FileNotFoundError(f"Missing studio source for {bid}/{st}: {src_fp}")
            raw_im = Image.open(src_fp).convert("RGBA")
            if st in pack["preNormalized"] and raw_im.size == (DESKTOP_SIZE, DESKTOP_SIZE):
                hi = raw_im
            else:
                hi = normalize_rgba_frame(raw_im, DESKTOP_SIZE, tilt_deg=tilt_deg)
            if pack.get("sharpenRgb"):
                rad, pct, thr = pack["sharpenRgb"]
                hi = sharpen_rgba_rgb_only(hi, rad, pct, thr)
            if st == "working" and pack.get("workingBadge"):
                hi = stamp_working_holo_badge(hi)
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
        print(f"[studio] Built {bid} ({pack['name']}): 12x 320px full-body RGBA PNGs ({total_kb:.1f} KB)")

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
    print(f"[sockets] Synced 7 full-body built-in bots to sockets.json & ui/pet-accessories.js")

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

    raster_ids = ["shin-shiro", "shin-dino", "anime-paimon", "anime-elysia", "anime-pompom"]
    webp_entries = {}
    for bid in raster_ids:
        bot_dir = os.path.join(ASSETS_DIR, bid)
        wb = build_webp_strip_from_dir(bot_dir, quality=88)
        webp_entries[bid] = "data:image/webp;base64," + base64.b64encode(wb).decode("ascii")
        print(f"[sprites] {bid}: WebP strip = {len(wb)/1024:.1f} KB")

    js_lines = [
        "import { ANIME_BUILTIN_SPECS, buildAnimeSvgSpriteStrip } from './anime-svg-engine.js';",
        "// Auto-generated by scripts/build-studio-chibis.py — 7 full-body Studio Chibis x 12 distinct poses",
        f"export const PET_STATES = {json.dumps(STATES)};",
        f"export const PET_FRAME_SIZE = {WEB_FRAME_SIZE};",
        "export const PET_SHEETS = {",
        f'  "shin-shiro": {json.dumps(webp_entries["shin-shiro"])},',
        f'  "shin-dino": {json.dumps(webp_entries["shin-dino"])},',
        "  \"anime-yuki\": buildAnimeSvgSpriteStrip(ANIME_BUILTIN_SPECS['anime-yuki']),",
        "  \"anime-ren\": buildAnimeSvgSpriteStrip(ANIME_BUILTIN_SPECS['anime-ren']),",
        f'  "anime-paimon": {json.dumps(webp_entries["anime-paimon"])},',
        f'  "anime-elysia": {json.dumps(webp_entries["anime-elysia"])},',
        f'  "anime-pompom": {json.dumps(webp_entries["anime-pompom"])}',
        "};",
        ""
    ]
    sprites_path = os.path.join(ROOT, "ui", "pet-sprites.js")
    with open(sprites_path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(js_lines))
    print(f"[sprites] Wrote ui/pet-sprites.js ({os.path.getsize(sprites_path)/1024:.1f} KB)")

    if qa_out:
        os.makedirs(os.path.dirname(qa_out), exist_ok=True)
        qa_all = Image.new("RGBA", (WEB_FRAME_SIZE * len(STATES), WEB_FRAME_SIZE * len(qa_strips)))
        for idx, row_im in enumerate(qa_strips):
            qa_all.paste(row_im, (0, idx * WEB_FRAME_SIZE))
        qa_all.save(qa_out)
        print(f"[qa] Saved dual-theme 36-frame full-body QA sheet -> {qa_out}")


if __name__ == "__main__":
    main()
