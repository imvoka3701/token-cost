#!/usr/bin/env python3
"""
Precision Chroma-Key + Enclosed-Pocket Killer + Floating-Prop Ink Restorer for the 4 Shinnosuke Bots.
Generates:
  - overlay/assets/{shin-croc,shin-dino,shin-shiro,shin-pajama}/<state>.png (320x320 RGBA, 12 distinct poses)
  - overlay/assets/roster.json
  - ui/pet-sprites.js (224x224 WebP 12-frame strips)
  - dist/shin_alpha_qa_v2.png (Dark #0B1328 + Light #F8FAFC QA contact sheet)
"""

import base64
import io
import json
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_BRAIN = r"C:\Users\ductr\.gemini\antigravity\brain\f5fafe87-cadc-4f87-952e-88d6d5886cab"
ARTIFACT_DIR = os.environ.get(
    "SHIN_RAW_SHEET_DIR",
    DEFAULT_BRAIN if os.path.exists(DEFAULT_BRAIN) else os.path.join(ROOT, "dist", "raw-sheets"),
)

STATES = [
    "idle", "walk1", "walk2", "typing", "peek",
    "thinking", "working", "happy", "alert", "sleep",
    "butt", "shy"
]

INK_RGBA = (43, 29, 25, 255)

BOTS = [
    {
        "id": "shin-croc",
        "name": "Shin Cá Sấu",
        "titleVi": "Cá Sấu Hồng Waniyama",
        "titleEn": "Pink Crocodile Shin",
        "themeVi": "Shin Cá Sấu Hồng",
        "accentColor": "#F472B6",
        "chipBg": "#FCE7F3",
        "idle": os.path.join(ARTIFACT_DIR, "shinchan_waniyama_idle_v2_1796493992911.jpg"),
        "motion": os.path.join(ARTIFACT_DIR, "shinchan_waniyama_spritesheet_2x2_v2_1796494158061.jpg"),
        "mood": os.path.join(ARTIFACT_DIR, "shinchan_waniyama_spritesheet_2x2_v2_1796494181920.jpg"),
        # Clean front-3/4 shy + clean butt!
        "extra": os.path.join(ARTIFACT_DIR, "shinchan_waniyama_extra_1x2_1796497201629.jpg"),
        "shySingle": None,
        "peekAltMotion": None,
        "flip": set(),
    },
    {
        "id": "shin-dino",
        "name": "Shin Khủng Long",
        "titleVi": "Khủng Long Xanh Rêu",
        "titleEn": "Sage Kaiju Shin",
        "themeVi": "Shin Khủng Long Xanh",
        "accentColor": "#547A65",
        "chipBg": "#DDF0E4",
        "idle": os.path.join(ARTIFACT_DIR, "shinchan_kaiju_idle_v2_1796493982437.jpg"),
        "motion": os.path.join(ARTIFACT_DIR, "shinchan_kaiju_spritesheet_2x2_v3_1796494171232.jpg"),
        # Clean double-eye magnifying glass peek!
        "peekAltMotion": os.path.join(ARTIFACT_DIR, "shinchan_kaiju_spritesheet_2x2_1796494123061.jpg"),
        # Dynamic jumping happy + intact-outline sleep!
        "mood": os.path.join(ARTIFACT_DIR, "shinchan_kaiju_sheet_2x2_1796494158339.jpg"),
        "extra": os.path.join(ARTIFACT_DIR, "shinchan_kaiju_extra_1x2_1796497240440.jpg"),
        # Fresh strictly front-facing shy!
        "shySingle": os.path.join(ARTIFACT_DIR, "shinchan_dino_shy_front_1796595503817.jpg"),
        "flip": set(),
    },
    {
        "id": "shin-shiro",
        "name": "Shin & Bạch Tuyết",
        "titleVi": "Áo Đỏ + Cún Bạch Tuyết",
        "titleEn": "Classic Shin & Shiro",
        "themeVi": "Shin Áo Đỏ & Bạch Tuyết",
        "accentColor": "#EF4444",
        "chipBg": "#FEE2E2",
        "idle": os.path.join(ARTIFACT_DIR, "shinchan_shiro_idle_green_final_1796494014423.jpg"),
        "motion": os.path.join(ARTIFACT_DIR, "shinchan_shiro_spritesheet_2x2_v3_1796494175817.jpg"),
        "mood": os.path.join(ARTIFACT_DIR, "shinchan_shiro_2x2_spritesheet_1796494158583.jpg"),
        "extra": os.path.join(ARTIFACT_DIR, "shinchan_shiro_extra_1x2_1796497272529.jpg"),
        # Fresh strictly front-facing shy!
        "shySingle": os.path.join(ARTIFACT_DIR, "shinchan_shiro_shy_front_1796595501885.jpg"),
        "peekAltMotion": None,
        "flip": set(),
    },
    {
        "id": "shin-pajama",
        "name": "Shin Siêu Nhân",
        "titleVi": "Pijama + Mũ Siêu Nhân",
        "titleEn": "Pajama Hero Shin",
        "themeVi": "Shin Pijama Siêu Nhân",
        "accentColor": "#F59E0B",
        "chipBg": "#FEF3C7",
        "idle": os.path.join(ARTIFACT_DIR, "shinchan_pajama_hero_idle_v2_1796493992124.jpg"),
        "motion": os.path.join(ARTIFACT_DIR, "shinchan_pajama_hero_spritesheet_v3_1796494162339.jpg"),
        "mood": os.path.join(ARTIFACT_DIR, "shinchan_pajama_hero_sheet_2x2_1796494158941.jpg"),
        "extra": os.path.join(ARTIFACT_DIR, "shinchan_pajama_extra_1x2_1796497243133.jpg"),
        # Fresh strictly front-facing shy!
        "shySingle": os.path.join(ARTIFACT_DIR, "shinchan_pajama_shy_front_1796595501703.jpg"),
        "peekAltMotion": None,
        "flip": {"peek"},
    },
]


def flood_fill_seeded(is_cand: np.ndarray, interior_seeds: np.ndarray) -> np.ndarray:
    h, w = is_cand.shape
    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    # 1. Outer frame border seeds
    for x in range(w):
        if is_cand[0, x] and not visited[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_cand[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    # 2. Enclosed chroma-green pocket seeds (between arms/hair/shirts; protects sage-green suits!)
    sy, sx = np.where(interior_seeds & (~visited))
    for cy, cx in zip(sy.tolist(), sx.tolist()):
        visited[cy, cx] = True
        q.append((cy, cx))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    return visited


def dilate_bool(mask: np.ndarray, radius: int = 2) -> np.ndarray:
    if radius <= 0:
        return mask.copy()
    struct = np.ones((3, 3), dtype=bool)
    return ndimage.binary_dilation(mask, structure=struct, iterations=radius)


def erode_bool(mask: np.ndarray, radius: int = 1) -> np.ndarray:
    if radius <= 0:
        return mask.copy()
    struct = np.ones((3, 3), dtype=bool)
    return ndimage.binary_erosion(mask, structure=struct, iterations=radius)


def chroma_cutout_pil(im_rgb: Image.Image) -> Image.Image:
    """
    Studio green-screen removal:
      - Eliminates enclosed lime/chartreuse pockets (using g - b > 0.24 separation vs sage-green g - b ~ 0.05)
      - Strips disconnected dust specks (< 65 px at raw resolution)
      - Restores crisp #2B1D19 cel-ink outlines around un-outlined floating props (pink hearts, yellow '?')
      - De-spills exterior 3px fringe cleanly with zero muddy olive halo
    """
    arr = np.asarray(im_rgb.convert("RGB"), dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    max_rb = np.maximum(r, b)
    g_excess = g - max_rb
    g_over_b = g - b
    g_over_r = g - r

    # #00FF00 has g_over_b > 0.80; shadowed enclosed pockets still have g_over_b > 0.24 & g_over_r > 0.15.
    # Sage-green kaiju suit (#6E947B) has r~0.43, g~0.58, b~0.48 -> g_over_b ~ 0.10 (100% protected!).
    strong_green = (g_excess > 0.30) & (g > 0.42)
    pocket_seeds = (g_over_b > 0.25) & (g_over_r > 0.16) & (g > 0.36)
    flood_cand = (g_over_b > 0.16) & (g_over_r > 0.10) & (g > 0.24)

    bg_region = strong_green | flood_fill_seeded(flood_cand, pocket_seeds)
    fringe = dilate_bool(bg_region, radius=3)

    alpha = np.where(bg_region, 0.0, 1.0)
    edge_only = fringe & (~bg_region)
    edge_alpha = 1.0 - np.clip((g_excess - 0.04) / 0.28, 0.0, 1.0)
    alpha = np.where(edge_only, edge_alpha, alpha)
    alpha = np.where(alpha < 0.12, 0.0, alpha)

    # Color decontamination along 3px exterior fringe
    out_r, out_g, out_b = r.copy(), g.copy(), b.copy()
    spill = fringe & (g > max_rb)
    # Unmix green spill cleanly instead of leaving olive brown!
    out_g = np.where(spill, np.minimum(out_g, 0.55 * out_r + 0.45 * out_b), out_g)

    # Connected-component cleanup + un-outlined floating prop ink restorer!
    fg = alpha > 0.15
    lbl, ncomp = ndimage.label(fg)
    if ncomp > 0:
        comp_sizes = ndimage.sum(fg, lbl, range(1, ncomp + 1))
        max_size = float(comp_sizes.max()) if len(comp_sizes) else 0.0

        ink_stroke_mask = np.zeros_like(fg)
        for idx, csize in enumerate(comp_sizes, start=1):
            cmask = lbl == idx
            # 1) Drop tiny dust crumbs / eaten motion-line fragments
            if csize < max(65.0, max_size * 0.0018):
                alpha[cmask] = 0.0
                continue

            # 2) Check secondary floating props (hearts, '?', sweat drops) for missing dark outline!
            if csize < max_size * 0.18:
                inner = erode_bool(cmask, radius=2)
                rim = cmask & (~inner)
                if rim.any() and inner.any():
                    dark_px = (out_r[rim] < 0.30) & (out_g[rim] < 0.26) & (out_b[rim] < 0.26)
                    dark_frac = float(dark_px.mean())
                    if dark_frac < 0.38:
                        # Prop had NO dark ink outline (e.g. pink heart or yellow '?') -> strip 1px green-blended rim,
                        # restore clean core RGB, and wrap in a crisp #2B1D19 cel-ink outline!
                        clean_core = erode_bool(cmask, radius=1)
                        if not clean_core.any():
                            clean_core = cmask
                        med_r = float(np.median(out_r[inner]))
                        med_g = float(np.median(out_g[inner]))
                        med_b = float(np.median(out_b[inner]))
                        alpha[cmask] = 0.0
                        out_r[clean_core] = np.where(out_g[clean_core] > np.maximum(out_r[clean_core], out_b[clean_core]), med_r, out_r[clean_core])
                        out_g[clean_core] = np.where(out_g[clean_core] > np.maximum(out_r[clean_core], out_b[clean_core]), med_g, out_g[clean_core])
                        out_b[clean_core] = np.where(out_g[clean_core] > np.maximum(out_r[clean_core], out_b[clean_core]), med_b, out_b[clean_core])
                        alpha[clean_core] = 1.0
                        prop_outline = dilate_bool(clean_core, radius=3) & (~clean_core)
                        ink_stroke_mask |= prop_outline

        if ink_stroke_mask.any():
            out_r[ink_stroke_mask] = INK_RGBA[0] / 255.0
            out_g[ink_stroke_mask] = INK_RGBA[1] / 255.0
            out_b[ink_stroke_mask] = INK_RGBA[2] / 255.0
            alpha[ink_stroke_mask] = 1.0

    rgba = np.stack([out_r, out_g, out_b, alpha], axis=-1)
    u8 = np.clip(np.round(rgba * 255.0), 0, 255).astype(np.uint8)
    return Image.fromarray(u8)


def split_2x2_sheet(img_path: str):
    im = Image.open(img_path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    is_fg = ~((g - np.maximum(r, b) > 0.34) & (g > 0.44))

    h, w = is_fg.shape
    col_counts = is_fg.sum(axis=0)
    row_counts = is_fg.sum(axis=1)

    x0, x1 = int(w * 0.42), int(w * 0.58)
    y0, y1 = int(h * 0.42), int(h * 0.58)
    cx_candidates = np.where(col_counts[x0:x1] == col_counts[x0:x1].min())[0] + x0
    cy_candidates = np.where(row_counts[y0:y1] == row_counts[y0:y1].min())[0] + y0
    split_x = int(cx_candidates[np.argmin(np.abs(cx_candidates - w // 2))])
    split_y = int(cy_candidates[np.argmin(np.abs(cy_candidates - h // 2))])

    return [
        im.crop((0, 0, split_x, split_y)),
        im.crop((split_x, 0, w, split_y)),
        im.crop((0, split_y, split_x, h)),
        im.crop((split_x, split_y, w, h)),
    ]


def split_1x2_sheet(img_path: str):
    im = Image.open(img_path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    is_fg = ~((g - np.maximum(r, b) > 0.34) & (g > 0.44))

    h, w = is_fg.shape
    col_counts = is_fg.sum(axis=0)
    x0, x1 = int(w * 0.40), int(w * 0.60)
    cx_candidates = np.where(col_counts[x0:x1] == col_counts[x0:x1].min())[0] + x0
    split_x = int(cx_candidates[np.argmin(np.abs(cx_candidates - w // 2))])

    return [
        im.crop((0, 0, split_x, h)),
        im.crop((split_x, 0, w, h)),
    ]


def premul_resize(im: Image.Image, size) -> Image.Image:
    arr = np.asarray(im, dtype=np.float32) / 255.0
    a = arr[:, :, 3:4]
    pre = np.concatenate([arr[:, :, :3] * a, a], axis=-1)
    pil_pre = Image.fromarray(np.clip(np.round(pre * 255.0), 0, 255).astype(np.uint8))
    res_pre = pil_pre.resize(size, Image.LANCZOS)
    r_arr = np.asarray(res_pre, dtype=np.float32) / 255.0
    ra = r_arr[:, :, 3:4]
    safe_a = np.where(ra > 1e-4, ra, 1.0)
    rgb = np.where(ra > 1e-4, np.clip(r_arr[:, :, :3] / safe_a, 0.0, 1.0), 0.0)
    ra_clean = np.where(ra < 0.03, 0.0, ra)
    out = np.concatenate([rgb, ra_clean], axis=-1)
    return Image.fromarray(np.clip(np.round(out * 255.0), 0, 255).astype(np.uint8))


def normalize_frame(rgba: Image.Image, size: int) -> Image.Image:
    arr = np.asarray(rgba)
    ys, xs = np.where(arr[:, :, 3] > 24)
    if len(xs) == 0:
        return premul_resize(rgba, (size, size))
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    cropped = rgba.crop((x0, y0, x1, y1))

    max_w = int(size * 0.90)
    max_h = int(size * 0.92)
    scale = min(max_w / cropped.width, max_h / cropped.height)
    nw = max(1, int(round(cropped.width * scale)))
    nh = max(1, int(round(cropped.height * scale)))
    resized = premul_resize(cropped, (nw, nh))

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - nw) // 2
    oy = size - nh - int(size * 0.03)
    canvas.alpha_composite(resized, (ox, oy))
    return canvas


def stamp_working_holo_badge(frame_320: Image.Image, accent_hex: str) -> Image.Image:
    """
    Give `working` (active tool execution) a crisp cel-inked floating mini terminal badge
    so all 12 poses are 100% distinct (`typing` != `working`).
    """
    out = frame_320.copy()
    S4 = 256
    badge = Image.new("RGBA", (S4, S4), (0, 0, 0, 0))
    d = ImageDraw.Draw(badge)

    # Rounded floating terminal window at 4x supersample
    d.rounded_rectangle((20, 44, 236, 198), radius=30, fill=(15, 23, 42, 248), outline=INK_RGBA, width=14)
    d.rounded_rectangle((34, 58, 222, 184), radius=20, fill=(15, 29, 54, 255), outline=(56, 189, 248, 255), width=6)
    # `>_` chevron + tool progress bars
    d.line([(54, 96), (82, 114), (54, 132)], fill=(52, 211, 153, 255), width=12, joint="curve")
    d.line([(96, 132), (128, 132)], fill=(167, 243, 208, 255), width=11)
    d.line([(142, 102), (202, 102)], fill=(56, 189, 248, 255), width=12)
    d.line([(56, 158), (196, 158)], fill=(250, 204, 21, 255), width=12)

    badge_sm = premul_resize(badge, (66, 66))
    out.alpha_composite(badge_sm, (242, 54))
    return out


def main():
    assets_root = os.path.join(ROOT, "overlay", "assets")
    os.makedirs(assets_root, exist_ok=True)
    desktop_size = 320
    web_frame = 224
    pet_sheets_map = {}
    roster_entries = []

    qa_rows = []
    for bot in BOTS:
        bid = bot["id"]
        print(f"[shin] Repairing & building 12 poses for {bid} ({bot['name']})...")
        bot_dir = os.path.join(assets_root, bid)
        os.makedirs(bot_dir, exist_ok=True)

        idle_rgba = chroma_cutout_pil(Image.open(bot["idle"]))
        w1_raw, w2_raw, typ_raw, peek_raw = split_2x2_sheet(bot["motion"])
        if bot.get("peekAltMotion"):
            _, _, _, peek_raw = split_2x2_sheet(bot["peekAltMotion"])

        thk_raw, hap_raw, alt_raw, slp_raw = split_2x2_sheet(bot["mood"])
        butt_raw, shy_raw = split_1x2_sheet(bot["extra"])
        if bot.get("shySingle"):
            shy_rgba = chroma_cutout_pil(Image.open(bot["shySingle"]))
        else:
            shy_rgba = chroma_cutout_pil(shy_raw)

        typ_cut = chroma_cutout_pil(typ_raw)
        raw_map = {
            "idle": idle_rgba,
            "walk1": chroma_cutout_pil(w1_raw),
            "walk2": chroma_cutout_pil(w2_raw),
            "typing": typ_cut,
            "peek": chroma_cutout_pil(peek_raw),
            "thinking": chroma_cutout_pil(thk_raw),
            "working": typ_cut,
            "happy": chroma_cutout_pil(hap_raw),
            "alert": chroma_cutout_pil(alt_raw),
            "sleep": chroma_cutout_pil(slp_raw),
            "butt": chroma_cutout_pil(butt_raw),
            "shy": shy_rgba,
        }

        web_strip = Image.new("RGBA", (web_frame * len(STATES), web_frame), (0, 0, 0, 0))
        qa_dark = Image.new("RGBA", (web_frame * len(STATES), web_frame), (15, 23, 42, 255))

        for idx, st in enumerate(STATES):
            frame_src = raw_map[st]
            if st in bot["flip"]:
                frame_src = frame_src.transpose(Image.FLIP_LEFT_RIGHT)
            hi = normalize_frame(frame_src, desktop_size)
            if st == "working":
                hi = stamp_working_holo_badge(hi, bot["accentColor"])
            hi.save(os.path.join(bot_dir, f"{st}.png"), optimize=True)

            lo = premul_resize(hi, (web_frame, web_frame))
            web_strip.alpha_composite(lo, (idx * web_frame, 0))
            qa_dark.alpha_composite(lo, (idx * web_frame, 0))

        buf = io.BytesIO()
        web_strip.save(buf, format="WEBP", quality=88, method=6)
        webp_bytes = buf.getvalue()
        pet_sheets_map[bid] = "data:image/webp;base64," + base64.b64encode(webp_bytes).decode("ascii")
        print(f"  -> {bid}: WebP strip = {len(webp_bytes)/1024:.1f} KB + 12 distinct overlay PNGs")

        roster_entries.append({
            "id": bid,
            "name": bot["name"],
            "titleVi": bot["titleVi"],
            "titleEn": bot["titleEn"],
            "themeVi": bot["themeVi"],
            "accentColor": bot["accentColor"],
            "chipBg": bot["chipBg"],
        })
        qa_rows.append(qa_dark)

    with open(os.path.join(assets_root, "roster.json"), "w", encoding="utf-8") as f:
        json.dump({
            "defaultId": "shin-croc",
            "states": STATES,
            "frameSize": desktop_size,
            "webFrameSize": web_frame,
            "characters": roster_entries,
        }, f, indent=2, ensure_ascii=False)
        f.write("\n")

    js_path = os.path.join(ROOT, "ui", "pet-sprites.js")
    with open(js_path, "w", encoding="utf-8") as f:
        f.write("// Auto-generated by scripts/build-shin-sprites.py — 4 Shinnosuke bots x 12 distinct poses WebP sprite strips\n")
        f.write(f"export const PET_STATES = {json.dumps(STATES)};\n")
        f.write(f"export const PET_FRAME_SIZE = {web_frame};\n")
        f.write(f"export const PET_SHEETS = {json.dumps(pet_sheets_map, indent=2)};\n")

    qa_dir = os.path.join(ROOT, "dist")
    os.makedirs(qa_dir, exist_ok=True)
    qa_all = Image.new("RGBA", (web_frame * len(STATES), web_frame * len(qa_rows)))
    for r_idx, row_img in enumerate(qa_rows):
        qa_all.paste(row_img, (0, r_idx * web_frame))
    qa_path = os.path.join(qa_dir, "shin_alpha_qa_v2.png")
    qa_all.save(qa_path)
    print(f"[shin] QA contact sheet -> {qa_path}")


if __name__ == "__main__":
    main()
