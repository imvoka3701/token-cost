#!/usr/bin/env python3
"""
Precision chroma-key + auto-valley 2x2 quadrant slicer for the 4 Shinnosuke (Crayon Shin-chan) bots.
Generates:
  - desktop-pet/assets/{shin-croc,shin-dino,shin-shiro,shin-pajama}/<state>.png (320x320 RGBA)
  - desktop-pet/assets/<id>/sheet.png + pet.json
  - desktop-pet/assets/roster.json
  - ui/pet-sprites.js (224x224 WebP 10-frame strips)
  - scratch/shin_alpha_qa.png (visual verification sheet on dark + light checkerboards)
"""

import base64
import io
import json
import os
import shutil
from collections import deque
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARTIFACT_DIR = os.environ.get("SHIN_RAW_SHEET_DIR", os.path.join(ROOT, "dist", "raw-sheets"))

STATES = [
    "idle", "walk1", "walk2", "typing", "peek",
    "thinking", "working", "happy", "alert", "sleep",
    "butt", "shy"
]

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
        "extra": os.path.join(ARTIFACT_DIR, "shinchan_waniyama_extra_1x2_1796497226928.jpg"),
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
        "mood": os.path.join(ARTIFACT_DIR, "shinchan_kaiju_sheet_2x2_v2_1796494189004.jpg"),
        "extra": os.path.join(ARTIFACT_DIR, "shinchan_kaiju_extra_1x2_1796497240440.jpg"),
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
        "flip": {"peek"},
    },
]


def flood_fill_bg(is_bg_cand: np.ndarray) -> np.ndarray:
    h, w = is_bg_cand.shape
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg_cand[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_cand[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    return visited


def dilate(mask: np.ndarray, radius: int = 2) -> np.ndarray:
    out = mask.copy()
    for _ in range(radius):
        p = np.pad(out, 1, mode="constant", constant_values=False)
        out = (
            p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] |
            p[1:-1, :-2] | p[1:-1, 2:] |
            p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
        )
    return out


def chroma_cutout_pil(im_rgb: Image.Image) -> Image.Image:
    """Clean green-screen removal tailored for thick-outline flat-color cartoons (protects sage-green suits!)."""
    arr = np.asarray(im_rgb.convert("RGB"), dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    max_rb = np.maximum(r, b)
    g_excess = g - max_rb

    # Pure #00FF00 has g_excess ~ 0.90+, sage-green kaiju has g_excess ~ 0.04-0.12.
    # Use high threshold (0.34) for interior holes (e.g. between arms/legs) and soft 0.16 for border flood-fill.
    strong_green = (g_excess > 0.38) & (g > 0.48)
    border_cand = (g_excess > 0.14) & (g > 0.28)
    bg_region = strong_green | flood_fill_bg(border_cand)
    fringe = dilate(bg_region, radius=2)

    # Smooth alpha ramp across the 2px anti-aliased edge around dark brown outlines
    alpha = np.where(bg_region, 0.0, 1.0)
    edge_only = fringe & (~bg_region)
    edge_alpha = 1.0 - np.clip((g_excess - 0.06) / 0.34, 0.0, 1.0)
    alpha = np.where(edge_only, edge_alpha, alpha)
    alpha = np.where(alpha < 0.08, 0.0, alpha)

    # De-spill any green reflection strictly along the 2px exterior fringe
    out_r, out_g, out_b = r.copy(), g.copy(), b.copy()
    spill = fringe & (g > max_rb)
    out_g = np.where(spill, np.minimum(out_g, max_rb * 0.96), out_g)

    rgba = np.stack([out_r, out_g, out_b, alpha], axis=-1)
    u8 = np.clip(np.round(rgba * 255.0), 0, 255).astype(np.uint8)
    return Image.fromarray(u8)


def split_2x2_sheet(img_path: str):
    """Find cleanest pure-green horizontal & vertical split valley near center and return [TL, TR, BL, BR]."""
    im = Image.open(img_path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    is_fg = ~((g - np.maximum(r, b) > 0.38) & (g > 0.48))

    h, w = is_fg.shape
    col_counts = is_fg.sum(axis=0)
    row_counts = is_fg.sum(axis=1)

    x0, x1 = int(w * 0.42), int(w * 0.58)
    y0, y1 = int(h * 0.42), int(h * 0.58)
    # Pick valley with minimum foreground pixels (closest to center on tie)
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
    """Find cleanest pure-green vertical split valley near center and return [LEFT, RIGHT]."""
    im = Image.open(img_path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    is_fg = ~((g - np.maximum(r, b) > 0.38) & (g > 0.48))

    h, w = is_fg.shape
    col_counts = is_fg.sum(axis=0)
    x0, x1 = int(w * 0.40), int(w * 0.60)
    cx_candidates = np.where(col_counts[x0:x1] == col_counts[x0:x1].min())[0] + x0
    split_x = int(cx_candidates[np.argmin(np.abs(cx_candidates - w // 2))])

    return [
        im.crop((0, 0, split_x, h)),
        im.crop((split_x, 0, w, h)),
    ]


def normalize_frame(rgba: Image.Image, size: int) -> Image.Image:
    arr = np.asarray(rgba)
    ys, xs = np.where(arr[:, :, 3] > 24)
    if len(xs) == 0:
        return rgba.resize((size, size), Image.LANCZOS)
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    cropped = rgba.crop((x0, y0, x1, y1))

    max_w = int(size * 0.90)
    max_h = int(size * 0.92)
    scale = min(max_w / cropped.width, max_h / cropped.height)
    nw = max(1, int(round(cropped.width * scale)))
    nh = max(1, int(round(cropped.height * scale)))
    resized = cropped.resize((nw, nh), Image.LANCZOS)

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - nw) // 2
    oy = size - nh - int(size * 0.03)
    canvas.alpha_composite(resized, (ox, oy))
    return canvas


def make_checker(w: int, h: int, c1, c2, cell=14) -> Image.Image:
    yy, xx = np.indices((h, w))
    pat = ((xx // cell) + (yy // cell)) % 2
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[pat == 0] = c1
    arr[pat == 1] = c2
    return Image.fromarray(arr)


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
        print(f"[shin] Building sprites for {bid} ({bot['name']})...")
        bot_dir = os.path.join(assets_root, bid)
        os.makedirs(bot_dir, exist_ok=True)

        idle_rgba = chroma_cutout_pil(Image.open(bot["idle"]))
        w1_raw, w2_raw, typ_raw, peek_raw = split_2x2_sheet(bot["motion"])
        thk_raw, hap_raw, alt_raw, slp_raw = split_2x2_sheet(bot["mood"])
        butt_raw, shy_raw = split_1x2_sheet(bot["extra"])

        raw_map = {
            "idle": idle_rgba,
            "walk1": chroma_cutout_pil(w1_raw),
            "walk2": chroma_cutout_pil(w2_raw),
            "typing": chroma_cutout_pil(typ_raw),
            "peek": chroma_cutout_pil(peek_raw),
            "thinking": chroma_cutout_pil(thk_raw),
            "working": chroma_cutout_pil(typ_raw),
            "happy": chroma_cutout_pil(hap_raw),
            "alert": chroma_cutout_pil(alt_raw),
            "sleep": chroma_cutout_pil(slp_raw),
            "butt": chroma_cutout_pil(butt_raw),
            "shy": chroma_cutout_pil(shy_raw),
        }

        web_strip = Image.new("RGBA", (web_frame * len(STATES), web_frame), (0, 0, 0, 0))
        qa_strip_dark = make_checker(web_frame * len(STATES), web_frame, (22, 28, 42, 255), (36, 44, 64, 255))

        for idx, st in enumerate(STATES):
            frame_src = raw_map[st]
            if st in bot["flip"]:
                frame_src = frame_src.transpose(Image.FLIP_LEFT_RIGHT)
            hi = normalize_frame(frame_src, desktop_size)
            hi.save(os.path.join(bot_dir, f"{st}.png"), optimize=True)

            lo = normalize_frame(frame_src, web_frame)
            web_strip.alpha_composite(lo, (idx * web_frame, 0))
            qa_strip_dark.alpha_composite(lo, (idx * web_frame, 0))

        buf = io.BytesIO()
        web_strip.save(buf, format="WEBP", quality=84, method=6)
        webp_bytes = buf.getvalue()
        data_url = "data:image/webp;base64," + base64.b64encode(webp_bytes).decode("ascii")
        pet_sheets_map[bid] = data_url
        print(f"  -> {bid}: WebP strip = {len(webp_bytes)/1024:.1f} KB + 12 overlay PNGs")

        roster_entries.append({
            "id": bid,
            "name": bot["name"],
            "titleVi": bot["titleVi"],
            "titleEn": bot["titleEn"],
            "themeVi": bot["themeVi"],
            "accentColor": bot["accentColor"],
            "chipBg": bot["chipBg"],
        })
        qa_rows.append(qa_strip_dark)

    with open(os.path.join(assets_root, "roster.json"), "w", encoding="utf-8") as f:
        json.dump({
            "defaultId": "shin-croc",
            "states": STATES,
            "frameSize": desktop_size,
            "webFrameSize": web_frame,
            "characters": roster_entries,
        }, f, indent=2, ensure_ascii=False)
        f.write("\n")

    # Write ui/pet-sprites.js
    js_path = os.path.join(ROOT, "ui", "pet-sprites.js")
    with open(js_path, "w", encoding="utf-8") as f:
        f.write("// Auto-generated by scripts/build-shin-sprites.py — 4 Shinnosuke bots x 12 poses WebP sprite strips\n")
        f.write(f"export const PET_STATES = {json.dumps(STATES)};\n")
        f.write(f"export const PET_FRAME_SIZE = {web_frame};\n")
        f.write(f"export const PET_SHEETS = {json.dumps(pet_sheets_map, indent=2)};\n")

    # Combine QA rows into one contact sheet
    scratch = os.path.join(ARTIFACT_DIR, "scratch")
    os.makedirs(scratch, exist_ok=True)
    qa_all = Image.new("RGBA", (web_frame * len(STATES), web_frame * len(qa_rows)))
    for r_idx, row_img in enumerate(qa_rows):
        qa_all.paste(row_img, (0, r_idx * web_frame))
    qa_path = os.path.join(scratch, "shin_alpha_qa.png")
    qa_all.save(qa_path)
    print(f"[shin] QA contact sheet -> {qa_path}")


if __name__ == "__main__":
    main()
