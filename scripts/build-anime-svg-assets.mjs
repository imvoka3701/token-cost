#!/usr/bin/env node
/**
 * Builds crisp Pure Vector SVG + exact difference-matte 320x320 RGBA PNGs + alpha-measured sockets
 * for the 2 built-in Japanese Anime / Wibu SVG Chibi bots (`anime-yuki`, `anime-ren`).
 *
 * Outputs:
 *  - overlay/assets/anime-yuki/<pose>.{svg,png}
 *  - overlay/assets/anime-ren/<pose>.{svg,png}
 *  - overlay/assets/sockets.json (merges measured crown sockets for anime-yuki & anime-ren)
 *  - ui/pet-accessories.js (updates BOT_CROWN_SOCKETS entries for anime-yuki & anime-ren)
 *  - optional QA contact sheet when --qa-out <path.png> is passed
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';
import {
  ANIME_BUILTIN_SPECS,
  ANIME_POSES,
  AVATAR_PRESETS,
  renderAnimeChibiSvg
} from '../ui/anime-svg-engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT, 'overlay', 'assets');
const BOT_IDS = ['anime-yuki', 'anime-ren'];

function findBrowserExe() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Microsoft Edge or Chrome executable for SVG rasterization.');
}

function renderHtmlScreenshot(browserExe, htmlPath, outPng, width, height) {
  const fileUrl = pathToFileURL(htmlPath).href;
  execFileSync(
    browserExe,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${width},${height}`,
      `--screenshot=${outPng}`,
      fileUrl
    ],
    { stdio: 'pipe', timeout: 30000 }
  );
}

function buildGridHtml(bgHex) {
  const rowsHtml = BOT_IDS.map((botId) => {
    const spec = ANIME_BUILTIN_SPECS[botId];
    const cells = ANIME_POSES.map((pose, idx) => {
      const svg = renderAnimeChibiSvg(spec, pose, { uid: `${botId.replace(/[^a-z0-9]/g, '')}_${idx}` });
      return `<div class="cell">${svg}</div>`;
    }).join('');
    return `<div class="row">${cells}</div>`;
  }).join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 3840px; height: 640px; overflow: hidden; background: ${bgHex}; }
  .row { display: flex; width: 3840px; height: 320px; }
  .cell { width: 320px; height: 320px; flex: 0 0 320px; overflow: hidden; }
  .cell svg { display: block; width: 320px; height: 320px; }
</style>
</head>
<body>${rowsHtml}</body>
</html>`;
}

function buildQaSheetHtml() {
  const makeSection = (botId, themeBg, fgCol, borderCol, label) => {
    const spec = ANIME_BUILTIN_SPECS[botId];
    const cells = ANIME_POSES.map((pose, idx) => {
      const svg = renderAnimeChibiSvg(spec, pose, { uid: `qa_${botId.replace(/[^a-z]/g, '')}_${themeBg.slice(1)}_${idx}` });
      return `
        <div class="card" style="background:${themeBg};border-color:${borderCol};color:${fgCol};">
          <div class="imgbox">${svg}</div>
          <div class="lbl">${pose}</div>
        </div>
      `;
    }).join('');
    return `
      <div class="sec">
        <div class="hdr">${label}</div>
        <div class="grid12">${cells}</div>
      </div>
    `;
  };

  const presetCards = AVATAR_PRESETS.map((pr, idx) => {
    const svg = renderAnimeChibiSvg(pr, 'idle', { uid: `qap_${idx}` });
    return `
      <div class="card" style="background:#0B1328;border-color:#263452;color:#E2E8F0;">
        <div class="imgbox">${svg}</div>
        <div class="lbl">${pr.nameVi} (${pr.tagVi})</div>
      </div>
    `;
  }).join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #090E1C; color: #F8FAFC; font-family: "Segoe UI", sans-serif; padding: 14px; width: 1560px; }
  .sec { margin-bottom: 14px; }
  .hdr { font-size: 13px; font-weight: 700; margin-bottom: 6px; letter-spacing: 0.03em; color: #94A3B8; }
  .grid12 { display: grid; grid-template-columns: repeat(12, 1fr); gap: 6px; }
  .grid6 { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
  .card { border: 1px solid; border-radius: 10px; padding: 4px; text-align: center; }
  .imgbox svg { width: 100%; height: auto; display: block; }
  .lbl { font-size: 10px; font-weight: 700; margin-top: 2px; }
</style>
</head>
<body>
  ${makeSection('anime-yuki', '#0B1328', '#E2E8F0', '#24324E', 'YUKI CYBER (anime-yuki) — 12 SVG Poses on DARK')}
  ${makeSection('anime-yuki', '#F8FAFC', '#0F172A', '#CBD5E1', 'YUKI CYBER (anime-yuki) — 12 SVG Poses on LIGHT')}
  ${makeSection('anime-ren', '#0B1328', '#E2E8F0', '#24324E', 'REN KITSUNE (anime-ren) — 12 SVG Poses on DARK')}
  ${makeSection('anime-ren', '#F8FAFC', '#0F172A', '#CBD5E1', 'REN KITSUNE (anime-ren) — 12 SVG Poses on LIGHT')}
  <div class="sec">
    <div class="hdr">6 ANIME PRESETS IN CUSTOM BUILDER (IDLE)</div>
    <div class="grid6">${presetCards}</div>
  </div>
</body>
</html>`;
}

function updatePetAccessoriesSockets(measuredSockets) {
  const fp = path.join(ROOT, 'ui', 'pet-accessories.js');
  let src = fs.readFileSync(fp, 'utf8');
  const startMarker = 'export const BOT_CROWN_SOCKETS = ';
  const startIdx = src.indexOf(startMarker);
  if (startIdx < 0) throw new Error('BOT_CROWN_SOCKETS not found in ui/pet-accessories.js');
  const endIdx = src.indexOf(';\n', startIdx);
  const endIdxCr = src.indexOf(';\r\n', startIdx);
  const semiIdx = endIdxCr >= 0 && (endIdx < 0 || endIdxCr < endIdx) ? endIdxCr : endIdx;
  if (semiIdx < 0) throw new Error('Could not find end of BOT_CROWN_SOCKETS');
  const existingJsonText = src.slice(startIdx + startMarker.length, semiIdx);
  const existingObj = JSON.parse(existingJsonText);
  for (const botId of BOT_IDS) {
    existingObj[botId] = measuredSockets[botId];
  }
  const replacement = startMarker + JSON.stringify(existingObj, null, 2);
  src = src.slice(0, startIdx) + replacement + src.slice(semiIdx);
  fs.writeFileSync(fp, src, 'utf8');
}

function main() {
  const args = process.argv.slice(2);
  const qaIdx = args.indexOf('--qa-out');
  const qaOutPath = qaIdx >= 0 ? args[qaIdx + 1] : null;

  // 1. Write standalone pure .svg frames into overlay/assets/anime-{yuki,ren}/<pose>.svg
  for (const botId of BOT_IDS) {
    const outDir = path.join(ASSETS_DIR, botId);
    fs.mkdirSync(outDir, { recursive: true });
    const spec = ANIME_BUILTIN_SPECS[botId];
    for (let i = 0; i < ANIME_POSES.length; i++) {
      const pose = ANIME_POSES[i];
      const svg = renderAnimeChibiSvg(spec, pose, { uid: `${botId.replace(/[^a-z0-9]/g, '')}_${i}` });
      fs.writeFileSync(path.join(outDir, `${pose}.svg`), svg, 'utf8');
    }
  }

  // 2. Render black & white difference-matte sheets via headless Edge for exact anti-aliased RGBA extraction
  const browserExe = findBrowserExe();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'anime-svg-build-'));
  try {
    const blackHtml = path.join(tmpDir, 'black.html');
    const whiteHtml = path.join(tmpDir, 'white.html');
    const blackPng = path.join(tmpDir, 'black.png');
    const whitePng = path.join(tmpDir, 'white.png');

    fs.writeFileSync(blackHtml, buildGridHtml('#000000'), 'utf8');
    fs.writeFileSync(whiteHtml, buildGridHtml('#FFFFFF'), 'utf8');
    renderHtmlScreenshot(browserExe, blackHtml, blackPng, 3840, 640);
    renderHtmlScreenshot(browserExe, whiteHtml, whitePng, 3840, 640);

    if (qaOutPath) {
      const qaHtml = path.join(tmpDir, 'qa.html');
      fs.writeFileSync(qaHtml, buildQaSheetHtml(), 'utf8');
      fs.mkdirSync(path.dirname(qaOutPath), { recursive: true });
      renderHtmlScreenshot(browserExe, qaHtml, qaOutPath, 1560, 1020);
      console.log(`[anime-svg] QA contact sheet -> ${qaOutPath}`);
    }

    // 3. Exact mathematical difference-matte alpha recovery & socket measurement in Python (PIL + numpy)
    const pyScript = `
import json, os, sys
import numpy as np
from PIL import Image

black_fp, white_fp, assets_dir = sys.argv[1], sys.argv[2], sys.argv[3]
bots = ["anime-yuki", "anime-ren"]
poses = ${JSON.stringify(ANIME_POSES)}

im_b = np.array(Image.open(black_fp).convert("RGB"), dtype=np.float32)
im_w = np.array(Image.open(white_fp).convert("RGB"), dtype=np.float32)

# Exact alpha: W - B = (1 - a) * 255 -> a = 1 - mean(W - B)/255
diff = np.clip(im_w - im_b, 0.0, 255.0)
alpha = np.clip(1.0 - np.mean(diff, axis=2) / 255.0, 0.0, 1.0)
alpha[alpha < (1.5 / 255.0)] = 0.0

safe_a = np.where(alpha > 0.0, alpha, 1.0)[..., None]
rgb = np.where(alpha[..., None] > 0.0, np.clip(im_b / safe_a, 0.0, 255.0), 0.0)
rgba_full = np.dstack([
    np.round(rgb).astype(np.uint8),
    np.round(alpha * 255.0).astype(np.uint8)
])

sockets_out = {}
for row_idx, bot_id in enumerate(bots):
    out_dir = os.path.join(assets_dir, bot_id)
    os.makedirs(out_dir, exist_ok=True)
    sockets_out[bot_id] = {}
    for col_idx, pose in enumerate(poses):
        x0, y0 = col_idx * 320, row_idx * 320
        tile = rgba_full[y0:y0+320, x0:x0+320]
        Image.fromarray(tile, mode="RGBA").save(os.path.join(out_dir, f"{pose}.png"), optimize=True)

        # Measure crown socket from alpha >= 96
        a_ch = tile[:, :, 3]
        ys = np.where(np.any(a_ch >= 96, axis=1))[0]
        if len(ys) == 0:
            sockets_out[bot_id][pose] = [0.5, 0.14]
        else:
            top_y = int(ys[0])
            band = a_ch[top_y:min(320, top_y + 16), :]
            xs = np.where(band >= 96)[1]
            cx = float(np.mean(xs) / 320.0) if len(xs) else 0.5
            cy = float((top_y + 4) / 320.0)
            sockets_out[bot_id][pose] = [
                round(max(0.24, min(0.76, cx)), 3),
                round(max(0.05, min(0.45, cy)), 3)
            ]

print(json.dumps(sockets_out))
`;
    const pyOut = execFileSync('python', ['-c', pyScript, blackPng, whitePng, ASSETS_DIR], {
      encoding: 'utf8',
      timeout: 30000
    });
    const measuredSockets = JSON.parse(pyOut.trim());

    // 4. Merge into overlay/assets/sockets.json & ui/pet-accessories.js
    const socketsJsonPath = path.join(ASSETS_DIR, 'sockets.json');
    const existingSockets = JSON.parse(fs.readFileSync(socketsJsonPath, 'utf8'));
    for (const botId of BOT_IDS) {
      existingSockets[botId] = measuredSockets[botId];
    }
    fs.writeFileSync(socketsJsonPath, JSON.stringify(existingSockets, null, 2) + '\n', 'utf8');
    updatePetAccessoriesSockets(measuredSockets);

    console.log('[anime-svg] Generated 24 pure SVG + 24 exact-alpha 320x320 PNG frames & updated sockets.json + pet-accessories.js');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
