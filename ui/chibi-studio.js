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

export async function processUploadedPoseFile(file, { autoCutout = true, tolerance = 42 } = {}) {
  if (!file) throw new Error('Chưa chọn file ảnh.');
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImageFromBlobOrUrl(rawUrl);
  const maxDim = 960;
  const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width || 1, img.naturalHeight || img.height || 1));
  const w = Math.max(4, Math.round((img.naturalWidth || img.width) * ratio));
  const h = Math.max(4, Math.round((img.naturalHeight || img.height) * ratio));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  wctx.drawImage(img, 0, 0, w, h);
  return normalizeSourceCanvasToFrame(work, { autoCutout, tolerance });
}

export async function sliceHorizontalStripFile(file, { autoCutout = true, tolerance = 42 } = {}) {
  if (!file) throw new Error('Chưa chọn ảnh Sprite Strip.');
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImageFromBlobOrUrl(rawUrl);
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw < ih * 1.6) {
    throw new Error('Ảnh này không phải dải ngang (chiều rộng cần gấp ít nhất 2 lần chiều cao).');
  }
  let count = Math.round(iw / ih);
  if (count >= 11 && count <= 13) count = 12;
  count = Math.max(2, Math.min(12, count));
  const cellW = iw / count;

  const orderByCount =
    count >= 12
      ? PET_STATES
      : count === 4
        ? ['idle', 'walk1', 'happy', 'alert']
        : PET_STATES.slice(0, count);

  const results = {};
  for (let i = 0; i < orderByCount.length; i++) {
    const pose = orderByCount[i];
    const cell = document.createElement('canvas');
    const cw = Math.max(4, Math.round(cellW));
    cell.width = cw;
    cell.height = ih;
    const cctx = cell.getContext('2d', { willReadFrequently: true });
    cctx.drawImage(img, Math.round(i * cellW), 0, cw, ih, 0, 0, cw, ih);
    try {
      results[pose] = normalizeSourceCanvasToFrame(cell, { autoCutout, tolerance });
    } catch {
      // Skip empty frame cells
    }
  }
  if (!results.idle) {
    const firstKey = Object.keys(results)[0];
    if (firstKey) results.idle = results[firstKey];
  }
  if (!results.idle) {
    throw new Error('Không tách được khung hình hợp lệ từ dải Sprite này.');
  }
  return { count, slots: results };
}

function renderSynthesizedVariant(baseCanvas, pose) {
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
  if (pose === 'walk1') { deg = -3.4; dy = -5; sy = 1.02; }
  else if (pose === 'walk2') { deg = 3.4; dy = -2; sx = 1.015; sy = 0.99; }
  else if (pose === 'happy') { deg = -2.5; dy = -7; sx = 1.02; sy = 1.02; }
  else if (pose === 'peek') { deg = 4.5; dy = -1; }
  else if (pose === 'butt') { deg = 3.2; sx = 1.02; sy = 0.98; }
  else if (pose === 'shy') { deg = -2.8; sy = 0.99; }
  else if (pose === 'sleep') { sy = 0.96; sx = 1.02; }

  ctx.save();
  ctx.translate(FRAME_SIZE * 0.5, BASELINE_Y + dy);
  if (deg !== 0) ctx.rotate((deg * Math.PI) / 180);
  ctx.scale(sx, sy);
  ctx.drawImage(baseCanvas, -FRAME_SIZE * 0.5, -BASELINE_Y);
  ctx.restore();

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
