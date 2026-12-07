// Client-Side HTML5 Canvas Chibi Studio Processor
// - Automatic 4-corner BFS background cutout with 1px anti-aliased edge feathering (preserves interior white eyes/shirts)
// - Proportional 320x320 normalization anchored to Shin's exact y = 310/320 foot baseline
// - Automatic alpha-channel [crownX, crownY] head-socket measurement for all 8 accessories
// - 1-click horizontal sprite-strip slicer + synthesized motion frames for 1-to-4 image uploads

import { PET_STATES } from './pet-sprites.js';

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
  if (!gridCols || !gridRows) {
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

function drawFourPointSparkle(ctx, x, y, r, fillCol, strokeCol) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.closePath();
  ctx.fillStyle = fillCol;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = strokeCol;
  ctx.stroke();
  ctx.restore();
}

function drawMangaActingOverlay(ctx, pose) {
  const ink = '#1F1229';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (pose === 'typing') {
    // Floating translucent holographic mini-keyboard at hand height + typing sparks
    ctx.save();
    ctx.translate(160, 250);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-52, -12, 104, 24, 8);
    ctx.fill();
    ctx.stroke();
    const keyCols = ['#38BDF8', '#F472B6', '#38BDF8', '#A855F7', '#38BDF8'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = keyCols[i];
      ctx.beginPath();
      ctx.roundRect(-44 + i * 18, -6, 14, 5, 2);
      ctx.fill();
    }
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.roundRect(-34, 3, 68, 4.5, 2);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-36, -18); ctx.lineTo(-44, -26);
    ctx.moveTo(36, -18); ctx.lineTo(44, -26);
    ctx.moveTo(0, -20); ctx.lineTo(0, -29);
    ctx.stroke();
    ctx.restore();
  } else if (pose === 'thinking') {
    // Classic hand-inked manga question mark + floating dots
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(234, 96, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(244, 84, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(246, 54);
    ctx.bezierCurveTo(246, 39, 268, 39, 268, 53);
    ctx.bezierCurveTo(268, 62, 256, 63, 256, 70);
    ctx.strokeStyle = ink; ctx.lineWidth = 8.5; ctx.stroke();
    ctx.strokeStyle = '#FBBF24'; ctx.lineWidth = 4.6; ctx.stroke();
    ctx.fillStyle = '#FBBF24'; ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(256, 79, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (pose === 'alert') {
    // Bold crimson anime exclamation + panic sweatdrop
    ctx.save();
    ctx.translate(254, 58);
    ctx.rotate(0.16);
    ctx.fillStyle = '#F43F5E';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-6, -24, 12, 30, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 16, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(226, 98);
    ctx.bezierCurveTo(234, 110, 236, 120, 226, 124);
    ctx.bezierCurveTo(216, 120, 218, 110, 226, 98);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (pose === 'happy') {
    drawFourPointSparkle(ctx, 56, 70, 16, '#FDE047', ink);
    drawFourPointSparkle(ctx, 262, 58, 13, '#F472B6', ink);
    // Cute double anime music note
    ctx.strokeStyle = ink; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(248, 108); ctx.lineTo(248, 84); ctx.lineTo(266, 80); ctx.lineTo(266, 102);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(243, 109, 6, 4.5, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(261, 103, 6, 4.5, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (pose === 'sleep') {
    ctx.font = '900 20px "Comic Sans MS", "Trebuchet MS", sans-serif';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = ink;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeText('z', 216, 94); ctx.fillText('z', 216, 94);
    ctx.font = '900 25px "Comic Sans MS", "Trebuchet MS", sans-serif';
    ctx.strokeText('Z', 234, 74); ctx.fillText('Z', 234, 74);
    ctx.font = '900 31px "Comic Sans MS", "Trebuchet MS", sans-serif';
    ctx.strokeText('Z', 254, 52); ctx.fillText('Z', 254, 52);
  } else if (pose === 'working') {
    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(52, 118); ctx.lineTo(74, 108); ctx.lineTo(64, 128); ctx.lineTo(84, 122); ctx.stroke();
    ctx.strokeStyle = '#FBBF24';
    ctx.beginPath(); ctx.moveTo(268, 110); ctx.lineTo(248, 100); ctx.lineTo(256, 120); ctx.lineTo(238, 114); ctx.stroke();
  } else if (pose === 'peek') {
    drawFourPointSparkle(ctx, 252, 74, 15, '#FDE047', ink);
  } else if (pose === 'butt') {
    drawFourPointSparkle(ctx, 64, 88, 13, '#F472B6', ink);
    drawFourPointSparkle(ctx, 256, 86, 13, '#38BDF8', ink);
  } else if (pose === 'shy') {
    ctx.fillStyle = '#FB7185'; ctx.strokeStyle = ink; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(250, 96);
    ctx.bezierCurveTo(250, 86, 264, 86, 264, 96);
    ctx.bezierCurveTo(264, 106, 250, 115, 250, 115);
    ctx.bezierCurveTo(250, 115, 236, 106, 236, 96);
    ctx.bezierCurveTo(236, 86, 250, 86, 250, 96);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (pose === 'walk1') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(214, 298, 7, 0, Math.PI * 2); ctx.arc(227, 293, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (pose === 'walk2') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(106, 298, 7, 0, Math.PI * 2); ctx.arc(93, 293, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function renderSynthesizedVariant(baseCanvas, pose) {
  const c = document.createElement('canvas');
  c.width = FRAME_SIZE;
  c.height = FRAME_SIZE;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  let deg = 0;
  let dy = 0;
  let sx = 1;
  let sy = 1;
  if (pose === 'walk1') { deg = -4.2; dy = -7; sy = 1.02; }
  else if (pose === 'walk2') { deg = 4.2; dy = -4; sx = 1.015; sy = 0.99; }
  else if (pose === 'typing') { deg = 2.4; dy = 2; sx = 1.01; sy = 0.985; }
  else if (pose === 'peek') { deg = 5.5; dy = -2; }
  else if (pose === 'thinking') { deg = -4.8; dy = 0; }
  else if (pose === 'working') { deg = -3.2; dy = -5; sx = 1.02; sy = 1.01; }
  else if (pose === 'happy') { deg = -3.2; dy = -14; sx = 1.03; sy = 1.03; }
  else if (pose === 'alert') { deg = 1.8; dy = -9; sx = 0.97; sy = 1.04; }
  else if (pose === 'sleep') { deg = -5.5; dy = 6; sy = 0.94; sx = 1.04; }
  else if (pose === 'butt') { deg = 5.2; dy = -6; sx = 1.03; sy = 0.98; }
  else if (pose === 'shy') { deg = -4.2; dy = 2; sx = 0.98; sy = 0.98; }

  ctx.save();
  ctx.translate(FRAME_SIZE * 0.5, BASELINE_Y + dy);
  if (deg !== 0) ctx.rotate((deg * Math.PI) / 180);
  ctx.scale(sx, sy);
  if (pose === 'sleep') {
    ctx.filter = 'brightness(0.88) saturate(0.84)';
  }
  ctx.drawImage(baseCanvas, -FRAME_SIZE * 0.5, -BASELINE_Y);
  ctx.restore();

  drawMangaActingOverlay(ctx, pose);

  return {
    canvas: c,
    frameDataUrl: c.toDataURL('image/png'),
    socket: measureCrownSocket(ctx, FRAME_SIZE)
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
  slots
}) {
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

  for (let i = 0; i < PET_STATES.length; i++) {
    const pose = PET_STATES[i];
    if (hydrated[pose]) {
      resolved[pose] = hydrated[pose];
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
        ? renderSynthesizedVariant(base.canvas, pose)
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
