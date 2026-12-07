// Client-Side HTML5 Canvas Chibi Studio Processor
// - Automatic 4-corner BFS background cutout with 1px anti-aliased edge feathering (preserves interior white eyes/shirts)
// - Proportional 320x320 normalization anchored to Shin's exact y = 310/320 foot baseline
// - Automatic alpha-channel [crownX, crownY] head-socket measurement for all 8 accessories
// - 1-click horizontal sprite-strip slicer + synthesized motion frames for 1-to-4 image uploads

import { PET_STATES } from './pet-sprites.js';
import {
  EXPRESSION_MODES,
  EYE_STYLES,
  RIG_PRESETS,
  detectCharacterRig,
  synthesizeExpressiveChibiPose
} from './chibi-expression-engine.js';

export { EXPRESSION_MODES, EYE_STYLES, RIG_PRESETS, detectCharacterRig };

const FRAME_SIZE = 320;
const SHEET_CELL = 224;
const BASELINE_Y = 310;

function loadImageFromBlobOrUrl(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không đọc được định dạng ảnh này.'));
    img.src = src;
  });
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc file từ máy.'));
    reader.readAsDataURL(file);
  });
}

function removeUniformBackgroundBfs(imageData, tolerance = 42) {
  const { width: w, height: h, data } = imageData;
  if (w < 4 || h < 4) return;

  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4
  ];

  // If at least 2 corners are already transparent, decontaminate existing bright matte edge only
  let transparentCorners = 0;
  const opaqueSamples = [];
  for (const idx of corners) {
    if (data[idx + 3] < 32) {
      transparentCorners++;
    } else {
      opaqueSamples.push([data[idx], data[idx + 1], data[idx + 2]]);
    }
  }
  if (transparentCorners >= 2 || opaqueSamples.length === 0) return;

  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const [r, g, b] of opaqueSamples) {
    bgR += r;
    bgG += g;
    bgB += b;
  }
  bgR = Math.round(bgR / opaqueSamples.length);
  bgG = Math.round(bgG / opaqueSamples.length);
  bgB = Math.round(bgB / opaqueSamples.length);

  // Detect pure green-screen (#00FF00) so interior arm/leg loops are also keyed cleanly
  const isGreenScreen = bgG > 175 && bgG - Math.max(bgR, bgB) > 95;
  const tol = Math.max(12, Math.min(95, Number(tolerance) || 42));
  const tolSq = tol * tol * 3;
  const softDist = (tol + 22) * Math.sqrt(3);
  const softSq = softDist * softDist;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const colorDistSq = (p4) => {
    const dr = data[p4] - bgR;
    const dg = data[p4 + 1] - bgG;
    const db = data[p4 + 2] - bgB;
    return dr * dr + dg * dg + db * db;
  };

  const trySeed = (x, y) => {
    const i = y * w + x;
    if (visited[i]) return;
    const p4 = i * 4;
    const greenHit = isGreenScreen && data[p4 + 1] > 110 && (data[p4 + 1] - Math.max(data[p4], data[p4 + 2])) > 55;
    if (data[p4 + 3] < 24 || greenHit || colorDistSq(p4) <= tolSq) {
      visited[i] = 1;
      queue[tail++] = i;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }
  if (isGreenScreen) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p4 = (y * w + x) * 4;
        if (data[p4 + 1] > 140 && (data[p4 + 1] - Math.max(data[p4], data[p4 + 2])) > 75) {
          trySeed(x, y);
        }
      }
    }
  }

  while (head < tail) {
    const cur = queue[head++];
    data[cur * 4 + 3] = 0;
    data[cur * 4] = 0;
    data[cur * 4 + 1] = 0;
    data[cur * 4 + 2] = 0;
    const cx = cur % w;
    const cy = (cur - cx) / w;

    if (cx > 0) trySeed(cx - 1, cy);
    if (cx + 1 < w) trySeed(cx + 1, cy);
    if (cy > 0) trySeed(cx, cy - 1);
    if (cy + 1 < h) trySeed(cx, cy + 1);
  }

  // 2px anti-aliased edge feathering + un-premultiply RGB decontamination (kills white/green matte halos!)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (visited[i]) continue;
      const p4 = i * 4;
      if (data[p4 + 3] === 0) continue;
      const nearBg =
        visited[i - 1] || visited[i + 1] || visited[i - w] || visited[i + w] ||
        visited[i - w - 1] || visited[i - w + 1] || visited[i + w - 1] || visited[i + w + 1];
      if (nearBg) {
        const dSq = colorDistSq(p4);
        if (dSq < softSq) {
          const aFrac = Math.max(0.16, Math.min(1, Math.sqrt(dSq) / softDist));
          const invBg = 1 - aFrac;
          // Unmix background color from semi-transparent edge RGB
          data[p4] = Math.max(0, Math.min(255, Math.round((data[p4] - bgR * invBg) / aFrac)));
          data[p4 + 1] = Math.max(0, Math.min(255, Math.round((data[p4 + 1] - bgG * invBg) / aFrac)));
          data[p4 + 2] = Math.max(0, Math.min(255, Math.round((data[p4 + 2] - bgB * invBg) / aFrac)));
          data[p4 + 3] = Math.round(data[p4 + 3] * aFrac);
        }
      }
    }
  }
}

function measureCrownSocket(ctx, size = FRAME_SIZE) {
  const imgData = ctx.getImageData(0, 0, size, size).data;
  let topY = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (imgData[(y * size + x) * 4 + 3] >= 96) {
        topY = y;
        break;
      }
    }
    if (topY >= 0) break;
  }
  if (topY < 0) return [0.5, 0.08];

  const bandEnd = Math.min(size - 1, topY + 14);
  let sumX = 0;
  let count = 0;
  for (let y = topY; y <= bandEnd; y++) {
    for (let x = 0; x < size; x++) {
      if (imgData[(y * size + x) * 4 + 3] >= 96) {
        sumX += x;
        count++;
      }
    }
  }
  const cx = count > 0 ? sumX / count / size : 0.5;
  const cy = (topY + 4) / size;
  return [
    Number(Math.max(0.2, Math.min(0.8, cx)).toFixed(3)),
    Number(Math.max(0.02, Math.min(0.48, cy)).toFixed(3))
  ];
}

export function normalizeSourceCanvasToFrame(srcCanvas, { autoCutout = true, tolerance = 42 } = {}) {
  const sw = srcCanvas.width;
  const sh = srcCanvas.height;
  // Clone source pixels non-destructively so users can adjust cutout tolerance live without re-uploading!
  const work = document.createElement('canvas');
  work.width = sw;
  work.height = sh;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  wctx.drawImage(srcCanvas, 0, 0);
  const imgData = wctx.getImageData(0, 0, sw, sh);

  if (autoCutout) {
    removeUniformBackgroundBfs(imgData, tolerance);
    wctx.putImageData(imgData, 0, 0);
  }

  // Tight non-transparent bounding box
  const px = imgData.data;
  let minX = sw;
  let minY = sh;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (px[(y * sw + x) * 4 + 3] >= 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    throw new Error('Ảnh trống hoặc đã bị tách hết nền. Hãy kéo thanh "Độ sạch viền" thấp hơn hoặc tắt "Tự tách nền".');
  }

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const targetMaxW = 282;
  const targetMaxH = 286;
  const scale = Math.min(targetMaxW / bw, targetMaxH / bh);
  const dw = Math.max(1, Math.round(bw * scale));
  const dh = Math.max(1, Math.round(bh * scale));
  const dx = Math.round((FRAME_SIZE - dw) * 0.5);
  const dy = Math.round(BASELINE_Y - dh);

  const out = document.createElement('canvas');
  out.width = FRAME_SIZE;
  out.height = FRAME_SIZE;
  const octx = out.getContext('2d', { willReadFrequently: true });
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(work, minX, minY, bw, bh, dx, dy, dw, dh);

  const socket = measureCrownSocket(octx, FRAME_SIZE);
  return {
    rawCanvas: srcCanvas,
    canvas: out,
    frameDataUrl: out.toDataURL('image/png'),
    socket
  };
}

export function reprocessRawCanvas(rawCanvas, { autoCutout = true, tolerance = 42 } = {}) {
  if (!rawCanvas) return null;
  return normalizeSourceCanvasToFrame(rawCanvas, { autoCutout, tolerance });
}

export async function processImageDataUrl(rawUrl, { autoCutout = true, tolerance = 42 } = {}) {
  if (!rawUrl || typeof rawUrl !== 'string') throw new Error('Dữ liệu ảnh không hợp lệ.');
  const img = await loadImageFromBlobOrUrl(rawUrl);
  const maxDim = 960;
  const natW = img.naturalWidth || img.width || 320;
  const natH = img.naturalHeight || img.height || 320;
  const ratio = Math.min(1, maxDim / Math.max(natW, natH, 1));
  const w = Math.max(4, Math.round(natW * ratio));
  const h = Math.max(4, Math.round(natH * ratio));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  wctx.drawImage(img, 0, 0, w, h);
  return normalizeSourceCanvasToFrame(work, { autoCutout, tolerance });
}

export async function processUploadedPoseFile(file, { autoCutout = true, tolerance = 42 } = {}) {
  if (!file) throw new Error('Chưa chọn file ảnh.');
  const rawUrl = await readFileAsDataUrl(file);
  return processImageDataUrl(rawUrl, { autoCutout, tolerance });
}

function hasCleanGridSeparators(img, gridCols, gridRows) {
  if (gridCols <= 1 && gridRows <= 1) return true;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  // Probe at compact scale to verify whether real empty/background gutters separate cells
  const pw = Math.min(iw, 240);
  const ph = Math.min(ih, 240);
  const c = document.createElement('canvas');
  c.width = pw;
  c.height = ph;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, pw, ph);
  const d = ctx.getImageData(0, 0, pw, ph).data;

  // Sample 4 corners as background reference
  const corners = [0, (pw - 1) * 4, (ph - 1) * pw * 4, ((ph - 1) * pw + (pw - 1)) * 4];
  let transCorners = 0;
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let opCount = 0;
  for (const idx of corners) {
    if (d[idx + 3] < 32) transCorners++;
    else {
      bgR += d[idx];
      bgG += d[idx + 1];
      bgB += d[idx + 2];
      opCount++;
    }
  }
  const useAlpha = transCorners >= 2 || opCount === 0;
  if (opCount > 0) {
    bgR /= opCount;
    bgG /= opCount;
    bgB /= opCount;
  }
  const isBg = (x, y) => {
    const p = (y * pw + x) * 4;
    if (d[p + 3] < 28) return true;
    if (useAlpha) return false;
    const dr = d[p] - bgR;
    const dg = d[p + 1] - bgG;
    const db = d[p + 2] - bgB;
    return (dr * dr + dg * dg + db * db) <= 42 * 42 * 3;
  };

  // Check each internal vertical divider (find cleanest column within +/-5% band)
  for (let col = 1; col < gridCols; col++) {
    const cx = Math.round((col / gridCols) * pw);
    const band = Math.max(2, Math.round(pw * 0.05));
    let bestEmptyRatio = 0;
    for (let x = Math.max(1, cx - band); x <= Math.min(pw - 2, cx + band); x++) {
      let empty = 0;
      for (let y = 0; y < ph; y++) {
        if (isBg(x, y)) empty++;
      }
      bestEmptyRatio = Math.max(bestEmptyRatio, empty / ph);
    }
    if (bestEmptyRatio < 0.88) return false;
  }

  // Check each internal horizontal divider
  for (let row = 1; row < gridRows; row++) {
    const cy = Math.round((row / gridRows) * ph);
    const band = Math.max(2, Math.round(ph * 0.05));
    let bestEmptyRatio = 0;
    for (let y = Math.max(1, cy - band); y <= Math.min(ph - 2, cy + band); y++) {
      let empty = 0;
      for (let x = 0; x < pw; x++) {
        if (isBg(x, y)) empty++;
      }
      bestEmptyRatio = Math.max(bestEmptyRatio, empty / pw);
    }
    if (bestEmptyRatio < 0.88) return false;
  }
  return true;
}

export async function sliceSpriteGridFile(fileOrDataUrl, { autoCutout = true, tolerance = 42, cols = 0, rows = 0 } = {}) {
  if (!fileOrDataUrl) throw new Error('Chưa chọn ảnh Sprite Sheet.');
  const rawUrl = typeof fileOrDataUrl === 'string' ? fileOrDataUrl : await readFileAsDataUrl(fileOrDataUrl);
  const img = await loadImageFromBlobOrUrl(rawUrl);
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw < 64 || ih < 64) {
    throw new Error('Ảnh quá nhỏ để cắt lưới Sprite Sheet.');
  }

  let gridCols = Number(cols) || 0;
  let gridRows = Number(rows) || 0;
  const autoDetected = !gridCols || !gridRows;
  if (autoDetected) {
    const aspect = iw / ih;
    if (aspect >= 10.5) {
      gridCols = 12; gridRows = 1;
    } else if (aspect >= 3.2) {
      gridCols = Math.max(2, Math.min(12, Math.round(aspect))); gridRows = 1;
    } else if (aspect >= 1.55) {
      gridCols = 4; gridRows = 2;
      if (Math.abs(aspect - 4 / 3) < 0.22) { gridCols = 4; gridRows = 3; }
      else if (Math.abs(aspect - 2) < 0.25) { gridCols = 2; gridRows = 1; }
    } else if (aspect >= 1.18) {
      gridCols = 4; gridRows = 3;
    } else if (aspect <= 0.85) {
      gridCols = 3; gridRows = 4;
    } else {
      gridCols = 2; gridRows = 2;
    }

    // Guard against false-positive 2x2 / 4x3 / 3x4 slicing on a single centered character portrait!
    if ((gridCols * gridRows > 1) && (gridCols <= 4 && gridRows <= 4) && !hasCleanGridSeparators(img, gridCols, gridRows)) {
      const processed = await processImageDataUrl(rawUrl, { autoCutout, tolerance });
      return {
        count: 1,
        cols: 1,
        rows: 1,
        singleDetected: true,
        slots: { idle: processed }
      };
    }
  }

  const totalCells = gridCols * gridRows;
  const orderByCount =
    totalCells >= 12
      ? PET_STATES
      : totalCells === 4
        ? ['idle', 'walk1', 'happy', 'alert']
        : totalCells === 8
          ? ['idle', 'walk1', 'walk2', 'typing', 'thinking', 'working', 'happy', 'alert']
          : PET_STATES.slice(0, totalCells);

  const cellW = iw / gridCols;
  const cellH = ih / gridRows;
  const results = {};
  let idx = 0;
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      if (idx >= orderByCount.length) break;
      const pose = orderByCount[idx++];
      const cw = Math.max(4, Math.round(cellW));
      const ch = Math.max(4, Math.round(cellH));
      const cell = document.createElement('canvas');
      cell.width = cw;
      cell.height = ch;
      const cctx = cell.getContext('2d', { willReadFrequently: true });
      cctx.drawImage(img, Math.round(c * cellW), Math.round(r * cellH), cw, ch, 0, 0, cw, ch);
      try {
        results[pose] = normalizeSourceCanvasToFrame(cell, { autoCutout, tolerance });
      } catch {
        // Skip empty cells
      }
    }
  }
  if (!results.idle) {
    const firstKey = Object.keys(results)[0];
    if (firstKey) results.idle = results[firstKey];
  }
  if (!results.idle) {
    throw new Error('Không tách được khung hình hợp lệ từ lưới Sprite Sheet này.');
  }
  return { count: Object.keys(results).length, cols: gridCols, rows: gridRows, slots: results };
}

export async function sliceHorizontalStripFile(file, { autoCutout = true, tolerance = 42 } = {}) {
  return sliceSpriteGridFile(file, { autoCutout, tolerance });
}

export function buildAi12PosePrompt(characterName = 'my character', lang = 'vi') {
  const cleanName = String(characterName || '').trim() || (lang === 'vi' ? 'nhân vật trong ảnh mẫu' : 'the attached character');
  return [
    `Create a clean 4x3 (4 columns x 3 rows, 12 equal square cells) Japanese anime chibi sprite sheet of ${cleanName}, strictly matching the exact character design, hair, face, and outfit of the reference image.`,
    'Solid flat pure chroma-key green background (#00FF00) with ZERO grid lines, ZERO text labels, ZERO drop shadows, and generous padding around each character.',
    'Crisp cel-shaded anime ink outline (#211528), full-body SD chibi proportions, same scale and foot baseline in all 12 cells:',
    'Row 1: (1) idle cheerful standing, (2) walk step left, (3) walk step right, (4) typing on tiny glowing holo keyboard.',
    'Row 2: (5) curious peek leaning in, (6) thinking with hand on chin, (7) determined working aura, (8) happy jumping celebration.',
    'Row 3: (9) shocked alert reaction, (10) cozy sleeping curled up, (11) playful victory wink, (12) shy blushing pose.'
  ].join('\n');
}

export function renderSynthesizedVariant(baseCanvas, pose, opts = {}) {
  const res = synthesizeExpressiveChibiPose(baseCanvas, pose, opts);
  const ctx = res.canvas.getContext('2d', { willReadFrequently: true });
  return {
    canvas: res.canvas,
    frameDataUrl: res.frameDataUrl,
    socket: measureCrownSocket(ctx, FRAME_SIZE),
    rig: res.rig
  };
}

function canvasToPreferredDataUrl(canvas, quality = 0.9) {
  try {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp && webp.startsWith('data:image/webp')) return webp;
  } catch {}
  return canvas.toDataURL('image/png');
}

export async function ensureSlotHasCanvas(slot) {
  if (!slot) return null;
  if (slot.canvas) return slot;
  if (!slot.frameDataUrl) return null;
  const img = await loadImageFromBlobOrUrl(slot.frameDataUrl);
  const c = document.createElement('canvas');
  c.width = FRAME_SIZE;
  c.height = FRAME_SIZE;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, FRAME_SIZE, FRAME_SIZE);
  return {
    ...slot,
    canvas: c,
    socket: slot.socket || measureCrownSocket(ctx, FRAME_SIZE)
  };
}

export async function buildCompositeChibiBundle({
  id,
  name,
  subtitle,
  accent,
  catchphrase,
  slots,
  expressionMode = 'anime-face-rebuild',
  eyeStyle = 'auto',
  rigPreset = 'auto',
  faceOffsetX = 0,
  faceOffsetY = 0,
  eyeScale = 0
}) {
  const exprOpts = { expressionMode, eyeStyle, rigPreset, faceOffsetX, faceOffsetY, eyeScale };
  const hydrated = {};
  for (const st of PET_STATES) {
    if (slots[st]) {
      hydrated[st] = await ensureSlotHasCanvas(slots[st]);
    }
  }
  if (!hydrated.idle) {
    throw new Error('Cần tải lên ít nhất ô "Đứng chờ (Idle)" để tạo nhân vật.');
  }

  const fallbackOrder = {
    idle: ['idle'],
    walk1: ['walk1', 'working', 'idle'],
    walk2: ['walk2', 'walk1', 'working', 'idle'],
    typing: ['typing', 'working', 'walk1', 'idle'],
    peek: ['peek', 'typing', 'idle'],
    thinking: ['thinking', 'sleep', 'idle'],
    working: ['working', 'walk1', 'typing', 'idle'],
    happy: ['happy', 'idle'],
    alert: ['alert', 'happy', 'idle'],
    sleep: ['sleep', 'alert', 'thinking', 'idle'],
    butt: ['butt', 'happy', 'idle'],
    shy: ['shy', 'happy', 'idle']
  };

  const resolved = {};
  const frames = {};
  const sockets = {};

  const strip = document.createElement('canvas');
  strip.width = SHEET_CELL * PET_STATES.length;
  strip.height = SHEET_CELL;
  const sctx = strip.getContext('2d');
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';

  const onlyIdleUploaded = Object.keys(hydrated).length === 1 && Boolean(hydrated.idle);

  for (let i = 0; i < PET_STATES.length; i++) {
    const pose = PET_STATES[i];
    if (hydrated[pose]) {
      // If user chose full Dynamic Anime Face Rebuild on a 1-image character, rebuild Idle face too so it matches all 12 poses seamlessly!
      resolved[pose] = (pose === 'idle' && onlyIdleUploaded && expressionMode === 'anime-face-rebuild')
        ? renderSynthesizedVariant(hydrated.idle.canvas, 'idle', exprOpts)
        : hydrated[pose];
    } else {
      const chain = fallbackOrder[pose] || ['idle'];
      let pickedKey = 'idle';
      for (const k of chain) {
        if (hydrated[k]) {
          pickedKey = k;
          break;
        }
      }
      const base = hydrated[pickedKey] || hydrated.idle;
      resolved[pose] = pickedKey === 'idle' && pose !== 'idle'
        ? renderSynthesizedVariant(base.canvas, pose, exprOpts)
        : base;
    }
    frames[pose] = resolved[pose].frameDataUrl;
    sockets[pose] = resolved[pose].socket;
    sctx.drawImage(
      resolved[pose].canvas,
      0,
      0,
      FRAME_SIZE,
      FRAME_SIZE,
      i * SHEET_CELL,
      0,
      SHEET_CELL,
      SHEET_CELL
    );
  }

  const thumb = document.createElement('canvas');
  thumb.width = 128;
  thumb.height = 128;
  const tctx = thumb.getContext('2d');
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(resolved.idle.canvas, 0, 0, 128, 128);

  return {
    id: id || undefined,
    name: String(name || '').trim() || 'Chibi Tự Tạo',
    subtitle: String(subtitle || '').trim() || 'Nhân vật riêng',
    accent: /^#[0-9a-fA-F]{6}$/.test(accent || '') ? accent.toUpperCase() : '#F472B6',
    catchphrase: String(catchphrase || '').trim().slice(0, 80),
    thumbDataUrl: canvasToPreferredDataUrl(thumb, 0.9),
    sheetDataUrl: canvasToPreferredDataUrl(strip, 0.9),
    frames,
    sockets
  };
}
