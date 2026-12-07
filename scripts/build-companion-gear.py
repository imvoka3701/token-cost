#!/usr/bin/env python3
"""
Studio-Grade 4x Supersampled (640x640 -> 160x160) Premultiplied-Safe RGBA Companion Gear Builder.
Generates:
  - overlay/assets/accessories/<id>.png (8 crisp anime/cyber companion modules, zero white matte fringe)
  - overlay/assets/sockets.json (measured per-pose sockets across all 4 Shinnosuke bots)
  - ui/pet-accessories.js (embedded base64 PNGs + orbital/crown socket specs + HUD bubble themes)
  - scratch/companion_gear_qa.png (side-by-side Dark #0B1328 & Light #F8FAFC visual QA sheet)
"""

import base64
import io
import json
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ACC_DIR = os.path.join(ROOT, "overlay", "assets", "accessories")
ASSETS_DIR = os.path.join(ROOT, "overlay", "assets")
UI_JS_PATH = os.path.join(ROOT, "ui", "pet-accessories.js")

INK = (20, 25, 38, 255)
INK_SOFT = (30, 41, 59, 255)
WHITE = (255, 255, 255, 255)
S = 640  # 4x supersampling -> 160x160

STATES = [
    "idle", "walk1", "walk2", "typing", "peek",
    "thinking", "working", "happy", "alert", "sleep",
    "butt", "shy"
]

BOTS = ["shin-croc", "shin-dino", "shin-shiro", "shin-pajama"]


def new_layer():
    return Image.new("RGBA", (S, S), (0, 0, 0, 0))


def merge(base: Image.Image, top: Image.Image) -> Image.Image:
    return Image.alpha_composite(base, top)


def rot_pt(x, y, cx, cy, deg):
    rad = math.radians(deg)
    ca, sa = math.cos(rad), math.sin(rad)
    dx, dy = x - cx, y - cy
    return (cx + dx * ca - dy * sa, cy + dx * sa + dy * ca)


def rot_poly(pts, cx, cy, deg):
    return [rot_pt(x, y, cx, cy, deg) for (x, y) in pts]


def ellipse_pts(cx, cy, rx, ry, deg=0.0, steps=96):
    pts = []
    for i in range(steps):
        t = 2.0 * math.pi * i / steps
        px = cx + rx * math.cos(t)
        py = cy + ry * math.sin(t)
        pts.append(rot_pt(px, py, cx, cy, deg) if deg else (px, py))
    return pts


def draw_thick_poly(draw: ImageDraw.ImageDraw, pts, fill=None, outline=INK, width=16):
    if fill is not None:
        draw.polygon(pts, fill=fill)
    if outline is not None and width > 0:
        closed = list(pts) + [pts[0]]
        draw.line(closed, fill=outline, width=width, joint="curve")
        r = width * 0.46
        for px, py in pts:
            draw.ellipse((px - r, py - r, px + r, py + r), fill=outline)


def draw_thick_line(draw: ImageDraw.ImageDraw, p1, p2, fill=INK, width=16):
    draw.line([p1, p2], fill=fill, width=width)
    r = width * 0.48
    for px, py in (p1, p2):
        draw.ellipse((px - r, py - r, px + r, py + r), fill=fill)


def add_masked_detail(shape_mask: Image.Image, fn):
    detail = new_layer()
    fn(ImageDraw.Draw(detail))
    out = new_layer()
    out.paste(detail, (0, 0), mask=shape_mask)
    return out


def finalize_icon(art: Image.Image, glow_rgb, target_fill=126) -> Image.Image:
    """
    1. Tight-crop artwork and center uniformly inside 640x640 (target_fill*4 max span) so all 8 icons have balanced weight.
    2. Add a subtle luminous outer rim-glow behind the #141926 cel-ink outline so dark outlines pop on Dark Mode (#0B1328)
       AND remain razor-crisp on Light Mode (#FFFFFF), with ZERO white-matte contamination!
    3. Premultiplied-alpha Lanczos downsample 640x640 -> 160x160.
    """
    arr = np.asarray(art)
    ys, xs = np.where(arr[:, :, 3] > 12)
    if len(xs) > 0:
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        cropped = art.crop((x0, y0, x1, y1))
        max_span = target_fill * 4
        scale = min(max_span / cropped.width, max_span / cropped.height)
        nw = max(4, int(round(cropped.width * scale)))
        nh = max(4, int(round(cropped.height * scale)))
        resized = premul_resize(cropped, (nw, nh))
        centered = new_layer()
        ox = (S - nw) // 2
        oy = (S - nh) // 2
        centered.alpha_composite(resized, (ox, oy))
        art = centered

    # Build outer rim-glow strictly from silhouette alpha
    alpha_ch = art.split()[3]
    dilated = alpha_ch.filter(ImageFilter.MaxFilter(15))
    blurred = dilated.filter(ImageFilter.GaussianBlur(radius=9.5))
    b_arr = np.asarray(blurred, dtype=np.float32) / 255.0
    glow_a = np.clip(b_arr * 0.62, 0.0, 0.58)
    glow_rgba = np.zeros((S, S, 4), dtype=np.uint8)
    glow_rgba[:, :, 0] = glow_rgb[0]
    glow_rgba[:, :, 1] = glow_rgb[1]
    glow_rgba[:, :, 2] = glow_rgb[2]
    glow_rgba[:, :, 3] = np.round(glow_a * 255.0).astype(np.uint8)
    composed = Image.alpha_composite(Image.fromarray(glow_rgba), art)
    return premul_resize(composed, (160, 160))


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
    ra_clean = np.where(ra < 0.02, 0.0, ra)
    rgb = np.where(ra_clean > 0.0, rgb, 0.0)
    out = np.concatenate([rgb, ra_clean], axis=-1)
    return Image.fromarray(np.clip(np.round(out * 255.0), 0, 255).astype(np.uint8))


# ==============================================================================
# 1. BIT DRONE MK-II (`bit-drone`) — Sleek Cyber-Anime Floating Pod
# ==============================================================================
def draw_bit_drone() -> Image.Image:
    im = new_layer()
    d = ImageDraw.Draw(im)

    # Anti-grav cyan thruster plume under pod
    plume = [(278, 458), (320, 548), (362, 458)]
    d.polygon(plume, fill=(34, 211, 238, 185))
    d.polygon([(294, 460), (320, 518), (346, 460)], fill=(224, 242, 254, 235))

    # Swept stabilizer wings (left + right)
    l_wing = [(192, 290), (84, 236), (68, 286), (178, 356)]
    r_wing = [(448, 290), (556, 236), (572, 286), (462, 356)]
    for wpts in (l_wing, r_wing):
        draw_thick_poly(d, wpts, fill=(226, 232, 240, 255), outline=INK, width=16)
    # Cyan wing accent stripes
    draw_thick_line(d, (102, 266), (168, 304), fill=(14, 165, 233, 255), width=14)
    draw_thick_line(d, (538, 266), (472, 304), fill=(14, 165, 233, 255), width=14)

    # Top telemetry antenna
    draw_thick_line(d, (356, 178), (392, 98), fill=INK, width=16)
    d.ellipse((374, 74, 416, 116), fill=(56, 189, 248, 255), outline=INK, width=12)

    # Main spherical titanium body + cel shadow
    body_mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(body_mask).ellipse((168, 168, 472, 472), fill=255)
    body = new_layer()
    bd = ImageDraw.Draw(body)
    bd.ellipse((168, 168, 472, 472), fill=(248, 250, 252, 255))
    # Lower-right cool cel shadow
    bd.pieslice((150, 150, 490, 490), start=18, end=162, fill=(203, 213, 225, 255))
    bd.ellipse((182, 176, 444, 412), fill=(248, 250, 252, 255))
    # Top anime specular pill
    bd.ellipse((232, 194, 326, 234), fill=WHITE)
    im = merge(im, add_masked_detail(body_mask, lambda _: None))
    im.paste(body, (0, 0), mask=body_mask)

    d = ImageDraw.Draw(im)
    # Equatorial panel seam
    d.arc((168, 264, 472, 396), start=10, end=170, fill=INK, width=11)
    # Dark obsidian visor band
    visor = ellipse_pts(320, 322, 118, 62)
    draw_thick_poly(d, visor, fill=(15, 23, 42, 255), outline=INK, width=15)
    # Glowing cyan optic ring + pupil highlight
    d.ellipse((274, 276, 366, 368), fill=(6, 182, 212, 255))
    d.ellipse((290, 292, 350, 352), fill=(165, 243, 252, 255))
    d.ellipse((278, 282, 304, 308), fill=WHITE)
    # Outer main body ink ring
    d.ellipse((168, 168, 472, 472), outline=INK, width=17)
    # Cheek status LEDs
    d.ellipse((222, 314, 242, 334), fill=(56, 189, 248, 255))
    d.ellipse((398, 314, 418, 334), fill=(56, 189, 248, 255))

    return finalize_icon(im, (56, 189, 248), target_fill=130)


# ==============================================================================
# 2. CONTEXT RADAR HUD (`holo-hud`) — Floating Isometric Code & Quota Screen
# ==============================================================================
def draw_holo_hud() -> Image.Image:
    im = new_layer()
    d = ImageDraw.Draw(im)

    # Isometric tilted screen quad
    quad = [(118, 164), (526, 132), (504, 468), (96, 500)]
    shadow_quad = [(x + 14, y + 18) for (x, y) in quad]
    d.polygon(shadow_quad, fill=(8, 47, 73, 190))
    draw_thick_poly(d, quad, fill=(13, 25, 48, 246), outline=INK, width=17)

    # Inner glowing cyan rim
    inner = [(138, 182), (504, 154), (484, 448), (118, 476)]
    draw_thick_poly(d, inner, fill=(15, 34, 64, 255), outline=(34, 211, 238, 255), width=8)

    # Header bar inside HUD
    hbar = [(138, 182), (504, 154), (500, 214), (134, 242)]
    d.polygon(hbar, fill=(14, 116, 144, 255))
    # 3 window dots
    d.ellipse((156, 200, 176, 220), fill=(52, 211, 153, 255))
    d.ellipse((188, 198, 208, 218), fill=(250, 204, 21, 255))
    d.ellipse((220, 195, 240, 215), fill=(56, 189, 248, 255))

    # Crisp `>_` prompt chevron + telemetry bars
    draw_thick_line(d, (166, 278), (202, 300), fill=(52, 211, 153, 255), width=16)
    draw_thick_line(d, (202, 300), (164, 326), fill=(52, 211, 153, 255), width=16)
    draw_thick_line(d, (224, 322), (272, 318), fill=(167, 243, 208, 255), width=15)

    # Code / cache bars
    draw_thick_line(d, (304, 286), (464, 273), fill=(56, 189, 248, 255), width=18)
    draw_thick_line(d, (164, 372), (446, 350), fill=(125, 211, 252, 235), width=16)
    draw_thick_line(d, (162, 418), (356, 403), fill=(52, 211, 153, 255), width=18)
    draw_thick_line(d, (384, 401), (456, 395), fill=(250, 204, 21, 255), width=18)

    # Diagonal glass sheen
    sheen = [(286, 170), (352, 165), (248, 466), (186, 471)]
    sheen_layer = new_layer()
    ImageDraw.Draw(sheen_layer).polygon(sheen, fill=(255, 255, 255, 38))
    im = merge(im, sheen_layer)
    d = ImageDraw.Draw(im)

    # Floating outer corner targeting brackets
    for b1, b2, b3 in [
        ((84, 206), (88, 134), (160, 128)),
        ((486, 102), (558, 96), (554, 168)),
        ((536, 428), (532, 498), (460, 504)),
    ]:
        draw_thick_line(d, b1, b2, fill=(56, 189, 248, 255), width=12)
        draw_thick_line(d, b2, b3, fill=(56, 189, 248, 255), width=12)

    return finalize_icon(im, (34, 211, 238), target_fill=128)


# ==============================================================================
# 3. AETHER CYBER RING (`aether-ring`) — Unbroken Luminous Gold & Cyan Halo
# ==============================================================================
def draw_aether_ring() -> Image.Image:
    im = new_layer()

    # Build tilted torus mask (outer ellipse minus inner ellipse) so ring is 100% continuous & crisp
    outer_pts = ellipse_pts(320, 326, 236, 98, deg=-11, steps=140)
    inner_pts = ellipse_pts(320, 332, 146, 50, deg=-11, steps=140)

    ring_mask = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(ring_mask)
    md.polygon(outer_pts, fill=255)
    md.polygon(inner_pts, fill=0)

    ring_fill = new_layer()
    rd = ImageDraw.Draw(ring_fill)
    rd.rectangle((0, 0, S, S), fill=(251, 191, 36, 255))
    # Warm amber lower cel-band + bright lemon-white upper crest
    rd.polygon(ellipse_pts(320, 356, 244, 96, deg=-11), fill=(217, 119, 6, 255))
    rd.polygon(ellipse_pts(320, 314, 224, 82, deg=-11), fill=(253, 224, 71, 255))
    rd.polygon(ellipse_pts(296, 292, 180, 56, deg=-11), fill=(254, 249, 195, 255))
    im.paste(ring_fill, (0, 0), mask=ring_mask)

    d = ImageDraw.Draw(im)
    # Crisp unbroken outer & inner cel ink contours
    draw_thick_poly(d, outer_pts, fill=None, outline=INK, width=16)
    draw_thick_poly(d, inner_pts, fill=None, outline=INK, width=15)

    # Inner floating cyan energy filament
    cyan_ring = ellipse_pts(320, 328, 192, 74, deg=-11, steps=120)
    draw_thick_poly(d, cyan_ring, fill=None, outline=(56, 189, 248, 235), width=8)

    # 3 faceted diamond relay nodes on the ring
    for cx, cy, sc in [(104, 366, 1.0), (534, 282, 1.0), (332, 224, 0.88)]:
        rx, ry = int(26 * sc), int(38 * sc)
        dia = [(cx, cy - ry), (cx + rx, cy), (cx, cy + ry), (cx - rx, cy)]
        draw_thick_poly(d, dia, fill=(103, 232, 249, 255), outline=INK, width=13)
        d.polygon([(cx, cy - ry + 8), (cx + rx - 8, cy), (cx, cy)], fill=WHITE)

    return finalize_icon(im, (250, 204, 21), target_fill=132)


def cubic_bezier(p0, p1, p2, p3, steps=36):
    pts = []
    for i in range(steps):
        t = i / float(steps)
        mt = 1.0 - t
        x = (mt**3) * p0[0] + 3 * (mt**2) * t * p1[0] + 3 * mt * (t**2) * p2[0] + (t**3) * p3[0]
        y = (mt**3) * p0[1] + 3 * (mt**2) * t * p1[1] + 3 * mt * (t**2) * p2[1] + (t**3) * p3[1]
        pts.append((x, y))
    return pts


def build_bezier_loop(segments, steps=36):
    pts = []
    for p0, p1, p2, p3 in segments:
        pts.extend(cubic_bezier(p0, p1, p2, p3, steps=steps))
    return pts


# ==============================================================================
# 4. KITSUNE SPIRIT WISP (`kitsune-flame`) — Smooth Bézier Foxfire Orb
# ==============================================================================
def draw_kitsune_flame() -> Image.Image:
    im = new_layer()
    d = ImageDraw.Draw(im)

    # Fluid cubic Bézier S-curve spirit flame (lush round base + 3 organic curling flame tongues)
    outer_flame = build_bezier_loop([
        ((320, 536), (176, 536), (124, 412), (166, 294)),
        ((166, 294), (182, 246), (168, 198), (196, 164)),
        ((196, 164), (206, 206), (228, 224), (246, 196)),
        ((246, 196), (264, 152), (268, 96), (336, 62)),
        ((336, 62), (318, 124), (356, 158), (388, 196)),
        ((388, 196), (408, 220), (434, 194), (446, 152)),
        ((446, 152), (484, 196), (482, 266), (476, 314)),
        ((476, 314), (508, 424), (456, 536), (320, 536)),
    ], steps=32)
    draw_thick_poly(d, outer_flame, fill=(99, 102, 241, 255), outline=INK, width=17)

    # Smooth mid electric-cyan S-flame
    mid_flame = build_bezier_loop([
        ((320, 498), (218, 498), (188, 404), (222, 318)),
        ((222, 318), (246, 256), (284, 212), (326, 148)),
        ((326, 148), (334, 212), (392, 248), (418, 322)),
        ((418, 322), (446, 404), (416, 498), (320, 498)),
    ], steps=30)
    d.polygon(mid_flame, fill=(34, 211, 238, 255))

    # Soft rounded luminous wisp heart + specular highlight
    d.ellipse((248, 312, 392, 464), fill=(224, 242, 254, 255))
    d.ellipse((272, 344, 368, 444), fill=WHITE)

    # Two smooth teardrop orbiting spirit motes
    for mx, my, sc in [(106, 256, 1.0), (534, 236, 0.9)]:
        r = 26 * sc
        mote = build_bezier_loop([
            ((mx, my + r), (mx - r * 1.1, my + r), (mx - r, my - r * 0.3), (mx, my - r * 1.6)),
            ((mx, my - r * 1.6), (mx + r, my - r * 0.3), (mx + r * 1.1, my + r), (mx, my + r)),
        ], steps=20)
        draw_thick_poly(d, mote, fill=(56, 189, 248, 255), outline=INK, width=12)
        d.ellipse((mx - 8, my - 4, mx + 8, my + 12), fill=WHITE)

    return finalize_icon(im, (99, 102, 241), target_fill=128)


# ==============================================================================
# 5. 8-BIT ARCADE SPECTER (`pixel-ghost`) — Crisp Pixel Companion
# ==============================================================================
def draw_pixel_ghost() -> Image.Image:
    grid = [
        "......BBBBBB......",
        "....BBCCCCCCBB....",
        "...BCCCCCCCCCCB...",
        "..BCCLLLLCCCCCCB..",
        "..BCCLLCCCCCCCDB..",
        ".BCCCCCCCCCCCCDDB.",
        ".BCCWWWWCCWWWWCDB.",
        ".BCCWKKWCCWKKWCDB.",
        ".BCCWKKWCCWKKWCDB.",
        ".BCCCCCCCCCCCCDDB.",
        ".BPPCCCCCCCCPPDDB.",
        ".BCCCCCCCCCCCCDDB.",
        ".BCCCCCCCCCCCCDDB.",
        ".BCCCCCCCCCCCCDDB.",
        ".BCCDBCCCCDBCCDDB.",
        ".BCDB.BCCDB.BCDDB.",
        "..BB...BBB...BBB..",
        "..................",
    ]
    pal = {
        ".": (0, 0, 0, 0),
        "B": INK,
        "C": (129, 140, 248, 255),  # Electric periwinkle-indigo
        "L": (224, 231, 255, 255),  # Crisp pixel highlight
        "D": (79, 70, 229, 255),    # Deep indigo shadow
        "W": WHITE,
        "K": (15, 23, 42, 255),
        "P": (244, 114, 182, 255),  # Pixel cheek glow
    }
    gh = len(grid)
    gw = len(grid[0])
    px_im = Image.new("RGBA", (gw, gh), (0, 0, 0, 0))
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            px_im.putpixel((x, y), pal[ch])
    big = px_im.resize((522, 522), Image.NEAREST)
    im = new_layer()
    im.alpha_composite(big, ((S - 522) // 2, (S - 522) // 2 + 12))
    return finalize_icon(im, (129, 140, 248), target_fill=124)


# ==============================================================================
# 6. CHRONO PRISM SHARD (`prism-crystal`) — Multi-Faceted Anime Mana Crystal
# ==============================================================================
def draw_prism_crystal() -> Image.Image:
    im = new_layer()
    d = ImageDraw.Draw(im)

    # Two flanking floating micro-shards
    for spts, col in [
        ([(118, 248), (168, 294), (144, 408), (94, 356)], (56, 189, 248, 255)),
        ([(522, 232), (554, 336), (500, 392), (474, 286)], (192, 132, 252, 255)),
    ]:
        draw_thick_poly(d, spts, fill=col, outline=INK, width=14)

    # Main central crystal vertices
    top = (320, 74)
    ul = (206, 228)
    ur = (434, 228)
    ml = (192, 366)
    mr = (448, 366)
    mid = (320, 312)
    bot = (320, 556)

    # 6 cel-shaded crystal facets
    d.polygon([top, ul, mid], fill=(165, 243, 252, 255))       # Bright icy-cyan lit facet
    d.polygon([top, mid, ur], fill=(168, 85, 247, 255))        # Vivid violet facet
    d.polygon([ul, ml, mid], fill=(56, 189, 248, 255))         # Sky cyan left facet
    d.polygon([ur, mid, mr], fill=(126, 34, 206, 255))         # Deep royal amethyst facet
    d.polygon([ml, bot, mid], fill=(14, 165, 233, 255))        # Cobalt-cyan lower-left
    d.polygon([mid, bot, mr], fill=(88, 28, 135, 255))         # Deep shadow lower-right

    # Internal facet crisp lines
    for p1, p2 in [(top, mid), (ul, mid), (ur, mid), (ml, mid), (mr, mid), (mid, bot)]:
        draw_thick_line(d, p1, p2, fill=(240, 249, 255, 190), width=7)

    # Specular star-gleam on upper-left facet
    gleam = [(266, 174), (278, 212), (316, 224), (278, 236), (266, 274), (254, 236), (216, 224), (254, 212)]
    d.polygon(gleam, fill=WHITE)

    # Outer heavy cel ink silhouette
    hull = [top, ur, mr, bot, ml, ul]
    draw_thick_poly(d, hull, fill=None, outline=INK, width=17)

    return finalize_icon(im, (168, 85, 247), target_fill=128)


# ==============================================================================
# 7. VALKYRIE FIN POD (`mecha-wing`) — 3-Feather Swept Mecha Energy Wing
# ==============================================================================
def draw_mecha_wing() -> Image.Image:
    im = new_layer()
    d = ImageDraw.Draw(im)

    # 3 splayed hard-light cyan/emerald plasma feathers fanning out unmistakably like a wing!
    f3 = [(164, 344), (496, 404), (434, 468), (154, 392)]
    f2 = [(166, 298), (558, 272), (496, 354), (160, 352)]
    f1 = [(172, 254), (566, 134), (518, 232), (168, 312)]
    for fpts, fill_c, core_c in [
        (f3, (14, 165, 233, 255), (186, 230, 253, 255)),
        (f2, (16, 185, 129, 255), (167, 243, 208, 255)),
        (f1, (34, 211, 238, 255), (224, 242, 254, 255)),
    ]:
        draw_thick_poly(d, fpts, fill=fill_c, outline=INK, width=15)
        cx1 = (fpts[0][0] * 0.65 + fpts[1][0] * 0.35, fpts[0][1] * 0.65 + fpts[1][1] * 0.35)
        cx2 = (fpts[1][0] * 0.85 + fpts[2][0] * 0.15, fpts[1][1] * 0.85 + fpts[2][1] * 0.15)
        draw_thick_line(d, cx1, cx2, fill=core_c, width=8)
        draw_thick_poly(d, fpts, fill=None, outline=INK, width=15)

    # Upper swept titanium & crimson main wing binder
    binder = [(92, 312), (206, 146), (484, 72), (424, 168), (226, 248), (144, 368)]
    draw_thick_poly(d, binder, fill=(248, 250, 252, 255), outline=INK, width=17)
    red_trim = [(206, 146), (484, 72), (446, 132), (218, 198)]
    draw_thick_poly(d, red_trim, fill=(239, 68, 68, 255), outline=INK, width=13)

    # Articulated dark gunmetal shoulder pylon + glowing emerald pivot core
    pylon = [(76, 272), (192, 224), (212, 384), (112, 434)]
    draw_thick_poly(d, pylon, fill=(30, 41, 59, 255), outline=INK, width=16)
    d.ellipse((118, 294, 174, 350), fill=(52, 211, 153, 255), outline=INK, width=11)
    d.ellipse((132, 306, 152, 326), fill=WHITE)

    return finalize_icon(im, (34, 211, 238), target_fill=132)


# ==============================================================================
# 8. STARLINK MICRO-RELAY (`orbital-sat`) — Deep-Space Telemetry Satellite
# ==============================================================================
def draw_orbital_sat() -> Image.Image:
    im = new_layer()
    d = ImageDraw.Draw(im)

    # Connecting solar boom rod
    draw_thick_line(d, (96, 398), (544, 242), fill=INK, width=18)

    # Left & Right sapphire solar wings (tilted parallelograms)
    l_panel = [(64, 356), (218, 302), (248, 394), (94, 448)]
    r_panel = [(392, 242), (546, 188), (576, 280), (422, 334)]
    for p in (l_panel, r_panel):
        draw_thick_poly(d, p, fill=(29, 78, 216, 255), outline=INK, width=15)
        mx1 = ((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2)
        mx2 = ((p[3][0] + p[2][0]) / 2, (p[3][1] + p[2][1]) / 2)
        my1 = ((p[0][0] + p[3][0]) / 2, (p[0][1] + p[3][1]) / 2)
        my2 = ((p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2)
        draw_thick_line(d, mx1, mx2, fill=(147, 197, 253, 220), width=6)
        draw_thick_line(d, my1, my2, fill=(147, 197, 253, 220), width=6)
        draw_thick_poly(d, p, fill=None, outline=INK, width=15)

    # Central gold-foil hexagonal satellite bus
    bus = rot_poly([(256, 248), (384, 248), (404, 384), (236, 384)], 320, 316, -19)
    draw_thick_poly(d, bus, fill=(245, 158, 11, 255), outline=INK, width=17)
    bus_hi = rot_poly([(268, 260), (344, 260), (352, 368), (254, 368)], 320, 316, -19)
    d.polygon(bus_hi, fill=(253, 224, 71, 255))
    draw_thick_poly(d, bus, fill=None, outline=INK, width=17)

    # Parabolic telemetry dish on top-left + high-contrast dark-backed cyan signal waves!
    dish = ellipse_pts(290, 212, 62, 26, deg=-22)
    draw_thick_poly(d, dish, fill=(241, 245, 249, 255), outline=INK, width=14)
    draw_thick_line(d, (290, 212), (272, 160), fill=INK, width=13)
    d.ellipse((258, 144, 286, 172), fill=(14, 165, 233, 255), outline=INK, width=10)

    # Ink-backed signal arcs so they pop crisply on BOTH #FFFFFF Light and #0B1328 Dark!
    d.arc((202, 92, 342, 218), start=214, end=316, fill=INK, width=19)
    d.arc((202, 92, 342, 218), start=216, end=314, fill=(56, 189, 248, 255), width=11)
    d.arc((174, 58, 370, 238), start=219, end=311, fill=INK, width=17)
    d.arc((174, 58, 370, 238), start=221, end=309, fill=(14, 165, 233, 255), width=9)

    # Center status optic on bus
    d.ellipse((302, 302, 344, 344), fill=(15, 23, 42, 255))
    d.ellipse((310, 310, 336, 336), fill=(56, 189, 248, 255))

    return finalize_icon(im, (59, 130, 246), target_fill=132)


def measure_bot_sockets():
    sockets = {}
    for bot in BOTS:
        sockets[bot] = {}
        for st in STATES:
            fp = os.path.join(ASSETS_DIR, bot, f"{st}.png")
            im = Image.open(fp).convert("RGBA")
            arr = np.asarray(im)
            a = arr[:, :, 3]
            h, w = a.shape
            ys, xs = np.where(a >= 96)
            if len(xs) == 0:
                sockets[bot][st] = [0.5, 0.08]
                continue
            top_y = int(ys.min())
            band = (ys >= top_y) & (ys <= min(h - 1, top_y + 18))
            cx = float(xs[band].mean()) / w if band.any() else 0.5
            cy = float(top_y + 4) / h
            sockets[bot][st] = [round(cx, 3), round(cy, 3)]
    return sockets


def main():
    os.makedirs(ACC_DIR, exist_ok=True)
    builders = [
        ("bit-drone", draw_bit_drone),
        ("holo-hud", draw_holo_hud),
        ("aether-ring", draw_aether_ring),
        ("kitsune-flame", draw_kitsune_flame),
        ("pixel-ghost", draw_pixel_ghost),
        ("prism-crystal", draw_prism_crystal),
        ("mecha-wing", draw_mecha_wing),
        ("orbital-sat", draw_orbital_sat),
    ]

    acc_b64 = {}
    rendered = []
    for acc_id, fn in builders:
        png_im = fn()
        out_fp = os.path.join(ACC_DIR, f"{acc_id}.png")
        png_im.save(out_fp, optimize=True)
        buf = io.BytesIO()
        png_im.save(buf, format="PNG", optimize=True)
        raw = buf.getvalue()
        acc_b64[acc_id] = "data:image/png;base64," + base64.b64encode(raw).decode("ascii")
        rendered.append((acc_id, png_im))
        print(f"[gear] {acc_id:15s} -> {len(raw)/1024:5.1f} KB  bbox={png_im.getbbox()}")

    # Clean up retired baby-toy PNGs so overlay/assets/accessories stays 100% clean
    valid_files = {f"{k}.png" for k, _ in builders}
    for old_f in os.listdir(ACC_DIR):
        if old_f.endswith(".png") and old_f not in valid_files:
            os.remove(os.path.join(ACC_DIR, old_f))

    sockets = measure_bot_sockets()
    with open(os.path.join(ASSETS_DIR, "sockets.json"), "w", encoding="utf-8") as f:
        json.dump(sockets, f, indent=2)
        f.write("\n")

    # Build Dark + Light QA Contact Sheet for Visual Verification
    cell = 196
    cols = 4
    rows = 2
    qa_w = cols * cell * 2 + 24
    qa_h = rows * cell
    qa = Image.new("RGBA", (qa_w, qa_h), (11, 19, 40, 255))
    qd = ImageDraw.Draw(qa)
    # Left 4x2 = Dark Glass (#0F172A cards), Right 4x2 = Light Glass (#F8FAFC)
    qd.rectangle((cols * cell + 24, 0, qa_w, qa_h), fill=(241, 245, 249, 255))
    for idx, (acc_id, im) in enumerate(rendered):
        r, c = divmod(idx, cols)
        # Dark cell card
        dx, dy = c * cell + 10, r * cell + 10
        qd.rounded_rectangle((dx, dy, dx + cell - 20, dy + cell - 20), radius=18, fill=(20, 27, 48, 255), outline=(51, 65, 85, 255), width=2)
        qa.alpha_composite(im, (dx + (cell - 20 - 160) // 2, dy + (cell - 20 - 160) // 2))
        # Light cell card
        lx, ly = cols * cell + 24 + c * cell + 10, r * cell + 10
        qd.rounded_rectangle((lx, ly, lx + cell - 20, ly + cell - 20), radius=18, fill=(255, 255, 255, 255), outline=(203, 213, 225, 255), width=2)
        qa.alpha_composite(im, (lx + (cell - 20 - 160) // 2, ly + (cell - 20 - 160) // 2))

    qa_dir = os.path.join(ROOT, "dist")
    os.makedirs(qa_dir, exist_ok=True)
    qa_fp = os.path.join(qa_dir, "companion_gear_qa.png")
    qa.save(qa_fp)
    print(f"[gear] QA sheet -> {qa_fp}")

    # Write ui/pet-accessories.js
    js = f"""// Auto-generated Companion Gear, Orbital Drones & Developer HUD Themes
export const ACCESSORY_IMAGES = {json.dumps(acc_b64, indent=2)};

export const BOT_CROWN_SOCKETS = {json.dumps(sockets, indent=2)};

export const PET_ACCESSORIES = [
  {{ id: 'none',          tagVi: 'Mặc định', tagEn: 'Clean',   nameVi: 'Không gắn module',   nameEn: 'No Module',         sizeRatio: 0,    seatRatio: 0,     offsetXRatio: 0,     floatAmp: 0,   behind: false }},
  {{ id: 'bit-drone',     tagVi: 'Drone',    tagEn: 'Drone',   nameVi: 'Drone Hộ Vệ MK-II',  nameEn: 'Bit Drone MK-II',   sizeRatio: 0.34, seatRatio: 0.14,  offsetXRatio: -0.31, floatAmp: 4.5, behind: false }},
  {{ id: 'holo-hud',      tagVi: 'HUD',      tagEn: 'HUD',     nameVi: 'Màn Hình Radar Code',nameEn: 'Context Radar HUD', sizeRatio: 0.34, seatRatio: 0.16,  offsetXRatio: 0.32,  floatAmp: 3.6, behind: false }},
  {{ id: 'aether-ring',   tagVi: 'Halo',     tagEn: 'Halo',    nameVi: 'Vòng Quang Năng',    nameEn: 'Aether Cyber Ring', sizeRatio: 0.35, seatRatio: -0.14, offsetXRatio: 0,     floatAmp: 3.8, behind: false }},
  {{ id: 'kitsune-flame', tagVi: 'Linh hỏa', tagEn: 'Spirit',  nameVi: 'Linh Hỏa Hồ Ly',     nameEn: 'Kitsune Foxfire',   sizeRatio: 0.33, seatRatio: 0.15,  offsetXRatio: -0.34, floatAmp: 5.0, behind: false }},
  {{ id: 'pixel-ghost',   tagVi: '8-Bit',    tagEn: '8-Bit',   nameVi: 'Bóng Ma 8-Bit',      nameEn: '8-Bit Specter',     sizeRatio: 0.31, seatRatio: 0.15,  offsetXRatio: 0.31,  floatAmp: 4.4, behind: false }},
  {{ id: 'prism-crystal', tagVi: 'Mana',     tagEn: 'Crystal', nameVi: 'Tinh Thể Lăng Kính', nameEn: 'Chrono Prism',      sizeRatio: 0.33, seatRatio: 0.13,  offsetXRatio: -0.30, floatAmp: 4.2, behind: false }},
  {{ id: 'mecha-wing',    tagVi: 'Mecha',    tagEn: 'Mecha',   nameVi: 'Cánh Quang Cơ Giáp', nameEn: 'Valkyrie Fin Pod',  sizeRatio: 0.38, seatRatio: 0.25,  offsetXRatio: 0.28,  floatAmp: 3.8, behind: true }},
  {{ id: 'orbital-sat',   tagVi: 'Relay',    tagEn: 'Relay',   nameVi: 'Vệ Tinh Viễn Thám',  nameEn: 'Orbital Micro-Sat', sizeRatio: 0.34, seatRatio: 0.11,  offsetXRatio: 0.32,  floatAmp: 4.2, behind: false }}
];

export const PET_ACCESSORY_MAP = Object.fromEntries(PET_ACCESSORIES.map((x) => [x.id, x]));

export const POSE_TILT_DEG = {{
  idle: 0,
  walk1: -4,
  walk2: 4,
  typing: 3,
  peek: 6,
  thinking: -3,
  working: 2,
  happy: -4,
  alert: 0,
  sleep: -6,
  butt: 4,
  shy: -4
}};

export const PET_FX_STYLES = [
  {{ id: 'bolts',  nameVi: 'Tia Điện Cyber',  nameEn: 'Cyber Sparks',  color: '#38BDF8' }},
  {{ id: 'stars',  nameVi: 'Sao Quang Phổ',   nameEn: 'Prism Stars',   color: '#FACC15' }},
  {{ id: 'coins',  nameVi: 'Đồng Token Vàng', nameEn: 'Token Coins',   color: '#F59E0B' }},
  {{ id: 'sakura', nameVi: 'Cánh Anh Đào',    nameEn: 'Sakura Petals', color: '#FB7185' }},
  {{ id: 'hearts', nameVi: 'Nhịp Tim Đỏ',     nameEn: 'Pulse Hearts',  color: '#F43F5E' }}
];

export const PET_BUBBLE_THEMES = [
  {{
    id: 'manga-classic',
    nameVi: 'Truyện Tranh Trắng',
    nameEn: 'Classic Manga',
    fill: '#FFFFFF',
    burstFill: '#FFFDF7',
    stroke: '#141414',
    text: '#111827',
    pillBg: '#141414',
    pillFg: '#FFFFFF',
    chipBg: '#F1F5F9',
    chipFg: '#111827',
    preview: 'linear-gradient(135deg, #FFFFFF 54%, #141414 54%)'
  }},
  {{
    id: 'cream-retro',
    nameVi: 'Giấy Truyện Cổ Điển',
    nameEn: 'Vintage Manga Paper',
    fill: '#FFFDF2',
    burstFill: '#FEF3C7',
    stroke: '#27130A',
    text: '#231108',
    pillBg: '#27130A',
    pillFg: '#FEF3C7',
    chipBg: '#FDE68A',
    chipFg: '#27130A',
    preview: 'linear-gradient(135deg, #FFFDF2 54%, #27130A 54%)'
  }},
  {{
    id: 'sakura-blush',
    nameVi: 'Truyện Shoujo Hồng',
    nameEn: 'Shoujo Sakura',
    fill: '#FFF1F5',
    burstFill: '#FFE4EC',
    stroke: '#4C0519',
    text: '#3B0714',
    pillBg: '#4C0519',
    pillFg: '#FFE4EC',
    chipBg: '#FBCFE8',
    chipFg: '#4C0519',
    preview: 'linear-gradient(135deg, #FFF1F5 54%, #9F1239 54%)'
  }},
  {{
    id: 'mint-soda',
    nameVi: 'Giấy Bạc Hà',
    nameEn: 'Mint Soda Comic',
    fill: '#F0FDF4',
    burstFill: '#DCFCE7',
    stroke: '#064E3B',
    text: '#052E16',
    pillBg: '#064E3B',
    pillFg: '#DCFCE7',
    chipBg: '#A7F3D0',
    chipFg: '#052E16',
    preview: 'linear-gradient(135deg, #F0FDF4 54%, #065F46 54%)'
  }},
  {{
    id: 'cyber-frost',
    nameVi: 'Đêm Neon',
    nameEn: 'Night Neon Comic',
    fill: '#0F172A',
    burstFill: '#172554',
    stroke: '#38BDF8',
    text: '#F8FAFC',
    pillBg: '#16243E',
    pillFg: '#7DD3FC',
    chipBg: '#0EA5E9',
    chipFg: '#082F49',
    preview: 'linear-gradient(135deg, #0F172A 54%, #38BDF8 54%)'
  }}
];

export const PET_BUBBLE_THEME_MAP = Object.fromEntries(PET_BUBBLE_THEMES.map((x) => [x.id, x]));

export const PET_AURA_STYLES = [
  {{ id: 'soft',  nameVi: 'Quang Ảnh Dịu',    nameEn: 'Ambient Glow' }},
  {{ id: 'ring',  nameVi: 'Đĩa Holo Dưới Chân',nameEn: 'Holo Pad' }},
  {{ id: 'prism', nameVi: 'Quỹ Đạo Đa Sắc',   nameEn: 'Prism Orbit' }},
  {{ id: 'off',   nameVi: 'Tắt Đế Sáng',      nameEn: 'Off' }}
];
"""
    with open(UI_JS_PATH, "w", encoding="utf-8") as f:
        f.write(js)
    print(f"[gear] Wrote {UI_JS_PATH}")


if __name__ == "__main__":
    main()
