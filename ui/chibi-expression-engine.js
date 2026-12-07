// Dedicated Chibi Facial Expression & 2-Zone Articulated Live-Rig Synthesizer
// Brings ANY single uploaded image (anime PNG, Pikachu, cat photo, sticker) genuinely alive across all 12 poses:
//  1. Alpha-silhouette landmark detector (auto-locates head, neck pivot, eyes, cheeks, mouth + preset/offset controls)
//  2. Feathered 2-zone Head/Body independent articulation (head tilts/bobs independently of torso; hip-sway shear on dance/walk)
//  3. Clipped head-alpha Manga mood shading (forehead dread gloom, rosy /// anime blush, sleep bubble, anger vein, sparkles)
//  4. Optional "Tái tạo Mắt-Miệng Anime Động" mode (local median skin/fur sampling + dynamic anime eyes/mouths for all 12 poses!)

const FRAME_SIZE = 320;
const BASELINE_Y = 310;

export const EXPRESSION_MODES = [
  { id: 'anime-express', nameVi: 'Biểu cảm Manga + Khớp động', nameEn: 'Manga Express + Live Rig' },
  { id: 'anime-face-rebuild', nameVi: 'Tái tạo Mắt-Miệng Anime', nameEn: 'Rebuild Dynamic Anime Face' },
  { id: 'rig-only', nameVi: 'Chỉ Khớp chuyển động 2D', nameEn: '2D Motion Rig Only' }
];

export const RIG_PRESETS = [
  { id: 'auto', nameVi: 'Tự động', nameEn: 'Auto' },
  { id: 'chibi', nameVi: 'Anime đầu to', nameEn: 'Anime Chibi' },
  { id: 'round', nameVi: 'Thú tròn (Pikachu...)', nameEn: 'Round Mascot' }
];

/**
 * Analyze normalized 320x320 RGBA character silhouette to detect head, neck pivot, eye/cheek/mouth bands.
 */
export function detectCharacterRig(canvas, { rigPreset = 'auto', faceOffsetY = 0 } = {}) {
  const w = canvas.width || FRAME_SIZE;
  const h = canvas.height || FRAME_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, w, h).data;

  let minY = h;
  let maxY = 0;
  let minX = w;
  let maxX = 0;
  const rowMinX = new Int16Array(h).fill(w);
  const rowMaxX = new Int16Array(h).fill(-1);
  const rowMass = new Int32Array(h);

  for (let y = 0; y < h; y++) {
    let rMin = w;
    let rMax = -1;
    let cnt = 0;
    const rowOff = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (data[rowOff + x * 4 + 3] >= 48) {
        if (x < rMin) rMin = x;
        if (x > rMax) rMax = x;
        cnt++;
      }
    }
    if (cnt > 0) {
      rowMinX[y] = rMin;
      rowMaxX[y] = rMax;
      rowMass[y] = cnt;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (rMin < minX) minX = rMin;
      if (rMax > maxX) maxX = rMax;
    }
  }

  if (maxY <= minY) {
    return {
      minY: 50, maxY: 310, height: 260, width: 180,
      headCx: 160, neckY: 196, headCy: 132, headR: 54,
      eyeY: 140, eyeSpread: 24, cheekY: 156, mouthY: 164
    };
  }

  const charH = maxY - minY + 1;
  const charW = maxX - minX + 1;

  // Detect head top ignoring thin antenna / tall ears (e.g. Pikachu ears / ahoge): first row with >= 42% of charW
  let solidHeadTopY = minY;
  const solidThresh = Math.max(24, charW * 0.42);
  for (let y = minY; y <= Math.min(maxY, minY + Math.round(charH * 0.48)); y++) {
    if (rowMass[y] >= solidThresh) {
      solidHeadTopY = y;
      break;
    }
  }
  const effectiveH = Math.max(80, maxY - solidHeadTopY + 1);

  // Scan middle band for natural neck pinch width minimum (works for chibi AND round mascots like Pikachu!)
  const scanStart = solidHeadTopY + Math.round(effectiveH * 0.34);
  const scanEnd = solidHeadTopY + Math.round(effectiveH * 0.70);
  const fallbackFrac = rigPreset === 'round' ? 0.56 : rigPreset === 'chibi' ? 0.54 : 0.56;
  let neckY = solidHeadTopY + Math.round(effectiveH * fallbackFrac);
  if (scanEnd > scanStart + 6) {
    let minSpan = 99999;
    let pinchY = neckY;
    for (let y = scanStart; y <= scanEnd; y++) {
      const span = rowMaxX[y] >= rowMinX[y] ? (rowMaxX[y] - rowMinX[y] + 1) : 99999;
      if (span < minSpan && span > 18) {
        minSpan = span;
        pinchY = y;
      }
    }
    let headPeakW = 0;
    for (let y = solidHeadTopY; y <= scanStart; y++) {
      const span = rowMaxX[y] >= rowMinX[y] ? (rowMaxX[y] - rowMinX[y] + 1) : 0;
      if (span > headPeakW) headPeakW = span;
    }
    if (headPeakW > 0 && minSpan < headPeakW * 0.90) {
      neckY = pinchY;
    }
  }

  // Head horizontal center & radius across the upper-head solid rows
  const headMidY = Math.round((solidHeadTopY + neckY) * 0.5);
  let sumCx = 0;
  let sumW = 0;
  let nRows = 0;
  for (let y = Math.max(solidHeadTopY, headMidY - 14); y <= Math.min(neckY, headMidY + 14); y++) {
    if (rowMaxX[y] >= rowMinX[y]) {
      sumCx += (rowMinX[y] + rowMaxX[y]) * 0.5;
      sumW += (rowMaxX[y] - rowMinX[y] + 1);
      nRows++;
    }
  }
  const headCx = nRows > 0 ? sumCx / nRows : (minX + maxX) * 0.5;
  const headW = nRows > 0 ? sumW / nRows : charW * 0.68;
  const headR = Math.max(28, Math.min(82, headW * 0.44));

  const offsetPx = (Number(faceOffsetY) || 0) * charH * 0.01;
  const eyeFrac = rigPreset === 'round' ? 0.48 : rigPreset === 'chibi' ? 0.52 : 0.50;
  const headSpan = Math.max(48, neckY - solidHeadTopY);
  const eyeY = Math.max(solidHeadTopY + 16, Math.min(maxY - 36, solidHeadTopY + headSpan * eyeFrac + offsetPx));
  const eyeSpread = Math.max(15, Math.min(36, headR * 0.44));
  const cheekY = eyeY + Math.max(11, headR * 0.24);
  const mouthY = eyeY + Math.max(15, headR * 0.34);

  return {
    minY,
    solidHeadTopY,
    maxY,
    height: charH,
    width: charW,
    headCx,
    neckY,
    headCy: (solidHeadTopY + neckY) * 0.5,
    headR,
    eyeY,
    eyeSpread,
    cheekY,
    mouthY
  };
}

function sampleMedianFaceColor(canvas, rig) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width;
  const h = canvas.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  const rs = [];
  const gs = [];
  const bs = [];
  const x0 = Math.max(0, Math.round(rig.headCx - rig.eyeSpread * 0.7));
  const x1 = Math.min(w - 1, Math.round(rig.headCx + rig.eyeSpread * 0.7));
  const y0 = Math.max(0, Math.round(rig.eyeY - rig.headR * 0.32));
  const y1 = Math.min(h - 1, Math.round(rig.mouthY + 6));

  for (let y = y0; y <= y1; y += 2) {
    for (let x = x0; x <= x1; x += 2) {
      const idx = (y * w + x) * 4;
      const a = data[idx + 3];
      if (a < 210) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // Exclude dark ink outlines/pupils so we sample true skin/fur tone!
      if (r + g + b < 170) continue;
      rs.push(r);
      gs.push(g);
      bs.push(b);
    }
  }
  if (rs.length < 6) return { r: 255, g: 233, b: 220, css: '#FFE9DC' };
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = Math.floor(rs.length * 0.55);
  const r = rs[mid];
  const g = gs[mid];
  const b = bs[mid];
  return { r, g, b, css: `rgb(${r},${g},${b})` };
}

function getPoseArticulation(pose) {
  switch (pose) {
    case 'walk1':
      return { bodyY: -7, bodyDeg: -3.0, bodySx: 1.01, bodySy: 1.02, hipShear: -0.04, headDeg: -4.5, headDy: -2, headDx: -2 };
    case 'walk2':
      return { bodyY: -4, bodyDeg: 3.0, bodySx: 1.02, bodySy: 0.99, hipShear: 0.04, headDeg: 4.5, headDy: 0, headDx: 2 };
    case 'typing':
      return { bodyY: 3, bodyDeg: 1.5, bodySx: 1.02, bodySy: 0.97, hipShear: 0, headDeg: 5.5, headDy: 3, headDx: 2 };
    case 'peek':
      return { bodyY: -2, bodyDeg: 3.0, bodySx: 1.0, bodySy: 1.01, hipShear: 0.03, headDeg: 10.5, headDy: -1, headDx: 5 };
    case 'thinking':
      return { bodyY: 1, bodyDeg: -1.2, bodySx: 1.0, bodySy: 1.0, hipShear: 0, headDeg: -11.5, headDy: 1, headDx: -4 };
    case 'working':
      return { bodyY: -5, bodyDeg: -2.5, bodySx: 1.02, bodySy: 1.02, hipShear: -0.02, headDeg: -4.0, headDy: -2, headDx: -1 };
    case 'happy':
      return { bodyY: -16, bodyDeg: -1.5, bodySx: 0.95, bodySy: 1.07, hipShear: 0, headDeg: -6.5, headDy: -4, headDx: 0 };
    case 'alert':
      return { bodyY: -9, bodyDeg: 1.8, bodySx: 0.95, bodySy: 1.06, hipShear: 0.02, headDeg: 4.5, headDy: -3, headDx: 2 };
    case 'sleep':
      return { bodyY: 8, bodyDeg: -3.2, bodySx: 1.07, bodySy: 0.89, hipShear: -0.03, headDeg: -12.0, headDy: 7, headDx: -4 };
    case 'butt':
      return { bodyY: -6, bodyDeg: 2.5, bodySx: 1.04, bodySy: 0.97, hipShear: 0.11, headDeg: -8.0, headDy: -1, headDx: -4 };
    case 'shy':
      return { bodyY: 3, bodyDeg: -2.0, bodySx: 0.97, bodySy: 0.97, hipShear: -0.02, headDeg: -9.5, headDy: 3, headDx: -3 };
    default:
      return { bodyY: 0, bodyDeg: 0, bodySx: 1, bodySy: 1, hipShear: 0, headDeg: 0, headDy: 0, headDx: 0 };
  }
}

/**
 * Porter-Duff-exact 2-zone Head/Body split around `rig.neckY`:
 *  - Lower Body stays 100% opaque across `[splitY, h)` and feathers 0->1 strictly ABOVE `[splitY - 14, splitY]`.
 *  - Upper Head stays 100% opaque across `[0, splitY]` and feathers 1->0 across `[splitY, splitY + 16]`.
 *  - Compositing Head `source-over` Body yields alpha_out = a_head + 1.0 * (1 - a_head) === 1.000 everywhere (ZERO dark alpha seam!).
 */
function buildSplitHeadBodyCanvases(baseCanvas, rig) {
  const w = baseCanvas.width;
  const h = baseCanvas.height;
  const splitY = Math.max(48, Math.min(h - 32, Math.round(rig.neckY)));

  const bodyCv = document.createElement('canvas');
  bodyCv.width = w; bodyCv.height = h;
  const bctx = bodyCv.getContext('2d', { willReadFrequently: true });
  bctx.drawImage(baseCanvas, 0, 0);
  const bImg = bctx.getImageData(0, 0, w, h);

  const headCv = document.createElement('canvas');
  headCv.width = w; headCv.height = h;
  const hctx = headCv.getContext('2d', { willReadFrequently: true });
  hctx.drawImage(baseCanvas, 0, 0);
  const hImg = hctx.getImageData(0, 0, w, h);

  const bd = bImg.data;
  const hd = hImg.data;
  const bodyFadeStart = splitY - 14;
  const headFadeEnd = splitY + 16;

  for (let y = 0; y < h; y++) {
    let headWeight = 1.0;
    if (y >= headFadeEnd) headWeight = 0.0;
    else if (y > splitY) {
      const t = (y - splitY) / (headFadeEnd - splitY);
      headWeight = 1.0 - (t * t * (3 - 2 * t));
    }

    let bodyWeight = 1.0;
    if (y <= bodyFadeStart) bodyWeight = 0.0;
    else if (y < splitY) {
      const t = (y - bodyFadeStart) / (splitY - bodyFadeStart);
      bodyWeight = t * t * (3 - 2 * t);
    }

    const rowOff = y * w * 4;
    for (let x = 0; x < w; x++) {
      const aIdx = rowOff + x * 4 + 3;
      const origA = hd[aIdx];
      if (origA > 0) {
        hd[aIdx] = Math.round(origA * headWeight);
        bd[aIdx] = Math.round(origA * bodyWeight);
      }
    }
  }
  bctx.putImageData(bImg, 0, 0);
  hctx.putImageData(hImg, 0, 0);
  return { headCv, bodyCv, splitY };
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

function drawAnimeBlush(ctx, rig, strength = 0.72) {
  const lx = rig.headCx - rig.eyeSpread * 1.15;
  const rx = rig.headCx + rig.eyeSpread * 1.15;
  const cy = rig.cheekY;
  const rX = Math.max(9, rig.headR * 0.24);
  const rY = Math.max(5, rX * 0.5);
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.fillStyle = '#FB7185';
  ctx.beginPath(); ctx.ellipse(lx, cy, rX, rY, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(rx, cy, rX, rY, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#E11D48';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lx - 4, cy + 3); ctx.lineTo(lx - 1, cy - 3);
  ctx.moveTo(lx + 1, cy + 3); ctx.lineTo(lx + 4, cy - 3);
  ctx.moveTo(rx - 4, cy + 3); ctx.lineTo(rx - 1, cy - 3);
  ctx.moveTo(rx + 1, cy + 3); ctx.lineTo(rx + 4, cy - 3);
  ctx.stroke();
  ctx.restore();
}

/**
 * Paint real rebuilt cel-shaded Japanese Anime Eyes & Mouths onto the character's head canvas
 * (sampled skin/fur patch fill + 12 pose-reactive anime expressions!).
 */
function paintRebuiltAnimeFaceOnHead(hctx, rig, faceColor, pose) {
  const ink = '#1F1229';
  const cx = rig.headCx;
  const ey = rig.eyeY;
  const sp = rig.eyeSpread;
  const my = rig.mouthY;
  const eyeW = Math.max(9, Math.min(15, rig.headR * 0.24));

  // 1. Softly blend feathered skin/fur mask strictly over original eyes, cheeks & mouth (source-atop keeps silhouette crisp!)
  hctx.save();
  hctx.globalCompositeOperation = 'source-atop';
  const patchRadX = Math.max(sp + eyeW + 18, rig.headR * 0.98);
  const patchRadY = Math.max(26, (my - ey) + eyeW * 1.55);
  const patchCy = (ey + my) * 0.50;
  const grd = hctx.createRadialGradient(cx, patchCy, patchRadX * 0.42, cx, patchCy, patchRadX * 1.08);
  grd.addColorStop(0, `rgba(${faceColor.r},${faceColor.g},${faceColor.b},0.99)`);
  grd.addColorStop(0.84, `rgba(${faceColor.r},${faceColor.g},${faceColor.b},0.96)`);
  grd.addColorStop(1, `rgba(${faceColor.r},${faceColor.g},${faceColor.b},0)`);
  hctx.fillStyle = grd;
  hctx.beginPath();
  hctx.ellipse(cx, patchCy, patchRadX, patchRadY, 0, 0, Math.PI * 2);
  hctx.fill();
  hctx.restore();

  // 2. Draw crisp anime blush underneath eyes for emotional poses
  if (pose === 'happy' || pose === 'shy' || pose === 'butt' || pose === 'idle') {
    drawAnimeBlush(hctx, rig, pose === 'shy' ? 0.92 : pose === 'happy' ? 0.78 : 0.45);
  }

  // 3. Draw dynamic Japanese Anime Eyes for each pose
  hctx.save();
  hctx.lineCap = 'round';
  hctx.lineJoin = 'round';

  const drawGlossEye = (ex, isRight, { gazeX = 0, gazeY = 0, sharp = false, sparkle = false, big = false } = {}) => {
    const rX = eyeW * (big ? 0.94 : 0.85);
    const rY = eyeW * (sharp ? 0.82 : big ? 1.06 : 0.96);
    hctx.fillStyle = '#FFFFFF';
    hctx.beginPath(); hctx.ellipse(ex, ey, rX, rY, 0, 0, Math.PI * 2); hctx.fill();
    // Deep iris
    const ir = rX * 0.78;
    const ig = hctx.createLinearGradient(ex, ey - ir, ex, ey + ir);
    ig.addColorStop(0, '#1E1B4B');
    ig.addColorStop(0.55, '#0EA5E9');
    ig.addColorStop(1, '#7DD3FC');
    hctx.fillStyle = ig;
    hctx.beginPath(); hctx.ellipse(ex + gazeX, ey + 1 + gazeY, ir, ir * 1.08, 0, 0, Math.PI * 2); hctx.fill();
    // Pupil
    hctx.fillStyle = '#180D24';
    hctx.beginPath(); hctx.ellipse(ex + gazeX, ey + 1.5 + gazeY, ir * 0.46, ir * 0.54, 0, 0, Math.PI * 2); hctx.fill();
    // Upper glossy catchlight + star
    hctx.fillStyle = '#FFFFFF';
    hctx.beginPath(); hctx.ellipse(ex - ir * 0.36 + gazeX, ey - ir * 0.36 + gazeY, ir * 0.34, ir * 0.28, 0, 0, Math.PI * 2); hctx.fill();
    if (sparkle || big) {
      hctx.beginPath(); hctx.arc(ex + ir * 0.34 + gazeX, ey + ir * 0.44 + gazeY, Math.max(1.8, ir * 0.2), 0, Math.PI * 2); hctx.fill();
    }
    // Bold anime upper eyelash arch
    const dir = isRight ? 1 : -1;
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.4, eyeW * 0.32);
    hctx.beginPath();
    if (sharp) {
      hctx.moveTo(ex - rX * 1.12 * dir, ey - rY * 0.2);
      hctx.quadraticCurveTo(ex, ey - rY * 1.08, ex + rX * 1.15 * dir, ey - rY * 0.45);
    } else {
      hctx.moveTo(ex - rX * 1.05 * dir, ey - rY * 0.15);
      hctx.quadraticCurveTo(ex, ey - rY * 1.18, ex + rX * 1.15 * dir, ey - rY * 0.3);
    }
    hctx.stroke();
  };

  if (pose === 'happy') {
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.6, eyeW * 0.34);
    hctx.beginPath();
    hctx.moveTo(cx - sp - eyeW * 0.85, ey + 2);
    hctx.quadraticCurveTo(cx - sp, ey - eyeW * 0.95, cx - sp + eyeW * 0.85, ey + 2);
    hctx.moveTo(cx + sp - eyeW * 0.85, ey + 2);
    hctx.quadraticCurveTo(cx + sp, ey - eyeW * 0.95, cx + sp + eyeW * 0.85, ey + 2);
    hctx.stroke();
  } else if (pose === 'sleep') {
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.2, eyeW * 0.28);
    hctx.beginPath();
    hctx.moveTo(cx - sp - eyeW * 0.8, ey);
    hctx.quadraticCurveTo(cx - sp, ey + eyeW * 0.72, cx - sp + eyeW * 0.8, ey);
    hctx.moveTo(cx + sp - eyeW * 0.8, ey);
    hctx.quadraticCurveTo(cx + sp, ey + eyeW * 0.72, cx + sp + eyeW * 0.8, ey);
    hctx.stroke();
  } else if (pose === 'alert') {
    // Classic anime `> <` startled shock eyes!
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.6, eyeW * 0.32);
    const s = eyeW * 0.78;
    hctx.beginPath();
    hctx.moveTo(cx - sp - s, ey - s * 0.65); hctx.lineTo(cx - sp + s * 0.6, ey); hctx.lineTo(cx - sp - s, ey + s * 0.65);
    hctx.moveTo(cx + sp + s, ey - s * 0.65); hctx.lineTo(cx + sp - s * 0.6, ey); hctx.lineTo(cx + sp + s, ey + s * 0.65);
    hctx.stroke();
  } else if (pose === 'butt') {
    drawGlossEye(cx - sp, false, { sparkle: true });
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.4, eyeW * 0.32);
    hctx.beginPath();
    hctx.moveTo(cx + sp - eyeW * 0.8, ey + 1);
    hctx.quadraticCurveTo(cx + sp, ey - eyeW * 0.75, cx + sp + eyeW * 0.8, ey + 2);
    hctx.stroke();
  } else if (pose === 'thinking') {
    drawGlossEye(cx - sp, false, { gazeX: 2.5, gazeY: -2.5 });
    drawGlossEye(cx + sp, true, { gazeX: 2.5, gazeY: -2.5 });
  } else if (pose === 'working' || pose === 'typing') {
    drawGlossEye(cx - sp, false, { sharp: true, gazeY: 1 });
    drawGlossEye(cx + sp, true, { sharp: true, gazeY: 1 });
    hctx.strokeStyle = ink;
    hctx.lineWidth = 2.6;
    hctx.beginPath();
    hctx.moveTo(cx - sp - eyeW * 0.7, ey - eyeW * 1.15); hctx.lineTo(cx - sp + eyeW * 0.7, ey - eyeW * 0.72);
    hctx.moveTo(cx + sp + eyeW * 0.7, ey - eyeW * 1.15); hctx.lineTo(cx + sp - eyeW * 0.7, ey - eyeW * 0.72);
    hctx.stroke();
  } else if (pose === 'shy') {
    drawGlossEye(cx - sp, false, { big: true, sparkle: true });
    drawGlossEye(cx + sp, true, { big: true, sparkle: true });
  } else if (pose === 'peek') {
    drawGlossEye(cx - sp, false, { sparkle: true, gazeX: 1.5 });
    drawGlossEye(cx + sp, true, { sparkle: true, gazeX: 1.5 });
  } else {
    drawGlossEye(cx - sp, false, { sparkle: true });
    drawGlossEye(cx + sp, true, { sparkle: true });
  }

  // 4. Draw dynamic Anime Mouth for each pose
  hctx.strokeStyle = ink;
  hctx.lineWidth = 2.5;
  if (pose === 'happy') {
    hctx.fillStyle = '#F43F5E';
    hctx.beginPath();
    hctx.moveTo(cx - 9, my - 2);
    hctx.quadraticCurveTo(cx, my + 12, cx + 9, my - 2);
    hctx.closePath();
    hctx.fill(); hctx.stroke();
  } else if (pose === 'alert') {
    hctx.fillStyle = '#F43F5E';
    hctx.beginPath(); hctx.ellipse(cx, my + 2, 5.5, 6.8, 0, 0, Math.PI * 2); hctx.fill(); hctx.stroke();
  } else if (pose === 'sleep') {
    hctx.fillStyle = '#FB7185';
    hctx.beginPath(); hctx.ellipse(cx, my + 1, 3.8, 2.8, 0, 0, Math.PI * 2); hctx.fill(); hctx.stroke();
  } else if (pose === 'shy') {
    hctx.beginPath();
    hctx.moveTo(cx - 7, my + 1);
    hctx.quadraticCurveTo(cx - 3.5, my - 3, cx, my + 1);
    hctx.quadraticCurveTo(cx + 3.5, my + 5, cx + 7, my);
    hctx.stroke();
  } else if (pose === 'thinking') {
    hctx.beginPath(); hctx.moveTo(cx - 4, my + 1); hctx.quadraticCurveTo(cx, my + 3, cx + 5, my); hctx.stroke();
  } else if (pose === 'peek') {
    hctx.fillStyle = '#FB7185';
    hctx.beginPath(); hctx.arc(cx, my + 1, 4.2, 0, Math.PI * 2); hctx.fill(); hctx.stroke();
  } else if (pose === 'working' || pose === 'typing') {
    hctx.fillStyle = '#FFFFFF';
    hctx.beginPath();
    hctx.moveTo(cx - 8, my - 1); hctx.quadraticCurveTo(cx, my + 8, cx + 8, my - 1); hctx.closePath();
    hctx.fill(); hctx.stroke();
  } else {
    // Classic cute anime `:3` cat smile
    hctx.beginPath();
    hctx.moveTo(cx - 8, my);
    hctx.quadraticCurveTo(cx - 4, my + 5.5, cx, my);
    hctx.quadraticCurveTo(cx + 4, my + 5.5, cx + 8, my);
    hctx.stroke();
  }
  hctx.restore();
}

/**
 * Paint clipped Manga head mood shading (e.g., anime dark-indigo shock dread, rosy cheeks, nasal sleep bubble)
 * directly on the Head layer so it moves 1:1 with the tilted/bobbing head!
 */
function paintHeadLocalMood(hctx, rig, pose, exprMode) {
  const ink = '#1F1229';
  if (exprMode === 'rig-only') return;

  // Forehead-only dark-indigo anime gloom/shock gradient strictly ABOVE the eyes (zero jail bars over eyes/mouth!)
  if (pose === 'alert') {
    hctx.save();
    hctx.globalCompositeOperation = 'source-atop';
    const topY = rig.solidHeadTopY;
    const gloomEndY = Math.max(topY + 18, rig.eyeY - 12);
    const g = hctx.createLinearGradient(0, topY, 0, gloomEndY + 8);
    g.addColorStop(0, 'rgba(30, 27, 75, 0.52)');
    g.addColorStop(0.65, 'rgba(49, 46, 129, 0.22)');
    g.addColorStop(1, 'rgba(49, 46, 129, 0)');
    hctx.fillStyle = g;
    hctx.fillRect(0, topY, FRAME_SIZE, gloomEndY - topY + 10);
    // Short anime forehead dread lines terminating strictly above brows
    const lineGrad = hctx.createLinearGradient(0, topY, 0, gloomEndY);
    lineGrad.addColorStop(0, 'rgba(15, 23, 42, 0.56)');
    lineGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    hctx.strokeStyle = lineGrad;
    hctx.lineWidth = 1.8;
    for (let x = rig.headCx - rig.headR * 0.65; x <= rig.headCx + rig.headR * 0.65; x += 8) {
      hctx.beginPath();
      hctx.moveTo(x, topY + 2);
      hctx.lineTo(x, gloomEndY);
      hctx.stroke();
    }
    hctx.restore();

    // Classic anime anger/shock cross-vein `#` on upper-left temple
    const vx = rig.headCx - rig.headR * 0.58;
    const vy = rig.solidHeadTopY + 26;
    hctx.save();
    hctx.strokeStyle = '#E11D48';
    hctx.lineWidth = 2.8;
    hctx.lineCap = 'round';
    hctx.beginPath();
    hctx.moveTo(vx - 7, vy - 2); hctx.quadraticCurveTo(vx - 2, vy - 2, vx - 2, vy - 7);
    hctx.moveTo(vx + 7, vy - 2); hctx.quadraticCurveTo(vx + 2, vy - 2, vx + 2, vy - 7);
    hctx.moveTo(vx - 7, vy + 2); hctx.quadraticCurveTo(vx - 2, vy + 2, vx - 2, vy + 7);
    hctx.moveTo(vx + 7, vy + 2); hctx.quadraticCurveTo(vx + 2, vy + 2, vx + 2, vy + 7);
    hctx.stroke();
    hctx.restore();
  }

  // Soft cheek blush in `anime-express` mode (rebuilt face already draws blush!)
  if (exprMode === 'anime-express' && (pose === 'happy' || pose === 'shy' || pose === 'butt')) {
    drawAnimeBlush(hctx, rig, pose === 'shy' ? 0.85 : 0.62);
  }

  // Translucent anime nasal sleep bubble anchored right next to mouth/nose!
  if (pose === 'sleep') {
    const bx = rig.headCx + rig.headR * 0.28;
    const by = rig.mouthY + 4;
    hctx.save();
    hctx.fillStyle = 'rgba(224, 242, 254, 0.76)';
    hctx.strokeStyle = '#38BDF8';
    hctx.lineWidth = 2.2;
    hctx.beginPath();
    hctx.ellipse(bx + 10, by + 6, 13, 10.5, 0.35, 0, Math.PI * 2);
    hctx.fill();
    hctx.stroke();
    hctx.fillStyle = '#FFFFFF';
    hctx.beginPath();
    hctx.ellipse(bx + 6, by + 2, 4, 2.4, -0.3, 0, Math.PI * 2);
    hctx.fill();
    hctx.restore();
  }

  // Sparkling highlight beside eyes in `happy` / `peek` / `shy`
  if (exprMode === 'anime-express' && (pose === 'happy' || pose === 'peek')) {
    drawFourPointSparkle(hctx, rig.headCx + rig.headR * 0.82, rig.eyeY - 12, 8.5, '#FDE047', ink);
  }
}

function drawPureVectorZzz(ctx, x0, y0) {
  const ink = '#1F1229';
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const drawZ = (x, y, sz, fillCol, inkW, colW) => {
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + sz, y); ctx.lineTo(x, y + sz); ctx.lineTo(x + sz, y + sz);
    ctx.strokeStyle = ink; ctx.lineWidth = inkW; ctx.stroke();
    ctx.strokeStyle = fillCol; ctx.lineWidth = colW; ctx.stroke();
  };
  drawZ(x0, y0 + 36, 12, '#FFFFFF', 6.5, 3.2);
  drawZ(x0 + 16, y0 + 16, 16, '#E0F2FE', 7.4, 3.8);
  drawZ(x0 + 36, y0 - 8, 20, '#38BDF8', 8.2, 4.2);
  ctx.restore();
}

function drawWorldMangaFx(ctx, rig, pose, exprMode) {
  if (exprMode === 'rig-only') return;
  const ink = '#1F1229';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (pose === 'typing') {
    ctx.save();
    ctx.translate(160, 256);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(-50, -11, 100, 22, 8); ctx.fill(); ctx.stroke();
    const cols = ['#38BDF8', '#F472B6', '#38BDF8', '#A855F7', '#38BDF8'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.roundRect(-42 + i * 17, -5, 13, 4.5, 2); ctx.fill();
    }
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath(); ctx.roundRect(-32, 3, 64, 4, 2); ctx.fill();
    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-34, -17); ctx.lineTo(-42, -25);
    ctx.moveTo(34, -17); ctx.lineTo(42, -25);
    ctx.moveTo(0, -19); ctx.lineTo(0, -28);
    ctx.stroke();
    ctx.restore();
  } else if (pose === 'thinking') {
    const qx = Math.min(266, rig.headCx + rig.headR + 24);
    const qy = Math.max(46, rig.solidHeadTopY + 12);
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(qx - 18, qy + 38, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(qx - 9, qy + 26, 5.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(qx - 6, qy);
    ctx.bezierCurveTo(qx - 6, qy - 14, qx + 15, qy - 14, qx + 15, qy - 1);
    ctx.bezierCurveTo(qx + 15, qy + 8, qx + 4, qy + 9, qx + 4, qy + 15);
    ctx.strokeStyle = ink; ctx.lineWidth = 8; ctx.stroke();
    ctx.strokeStyle = '#FBBF24'; ctx.lineWidth = 4.4; ctx.stroke();
    ctx.fillStyle = '#FBBF24'; ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(qx + 4, qy + 24, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (pose === 'alert') {
    ctx.save();
    ctx.translate(256, 56);
    ctx.rotate(0.16);
    ctx.fillStyle = '#F43F5E'; ctx.strokeStyle = ink; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.roundRect(-5.5, -22, 11, 28, 5.5); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 15, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Anime blue sweatdrop on right temple
    const sx = Math.min(248, rig.headCx + rig.headR * 0.92);
    const sy = Math.max(66, rig.eyeY - 22);
    ctx.fillStyle = '#38BDF8'; ctx.strokeStyle = ink; ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.bezierCurveTo(sx + 8, sy + 12, sx + 9, sy + 21, sx, sy + 25);
    ctx.bezierCurveTo(sx - 9, sy + 21, sx - 8, sy + 12, sx, sy);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(sx - 2, sy + 15, 2, 0, Math.PI * 2); ctx.fill();
  } else if (pose === 'happy') {
    drawFourPointSparkle(ctx, 52, 68, 15, '#FDE047', ink);
    drawFourPointSparkle(ctx, 246, 46, 11, '#F472B6', ink);
    ctx.strokeStyle = ink; ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(256, 94); ctx.lineTo(256, 70); ctx.lineTo(272, 66); ctx.lineTo(272, 88);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8'; ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.ellipse(251, 95, 5.5, 4, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(267, 89, 5.5, 4, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (pose === 'sleep') {
    drawPureVectorZzz(ctx, 218, 52);
  } else if (pose === 'working') {
    // Crisp floating `>_` cyber terminal HUD + golden energy sparks
    ctx.save();
    ctx.translate(58, 72);
    ctx.fillStyle = '#0F172A'; ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(-24, -15, 48, 30, 8); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-13, -5); ctx.lineTo(-4, 0); ctx.lineTo(-13, 5); ctx.stroke();
    ctx.strokeStyle = '#F472B6';
    ctx.beginPath(); ctx.moveTo(2, 5); ctx.lineTo(13, 5); ctx.stroke();
    ctx.restore();
    drawFourPointSparkle(ctx, 260, 74, 11, '#FBBF24', ink);
  } else if (pose === 'peek') {
    // Cute gleaming anime magnifying glass peeking from upper-right
    ctx.save();
    ctx.translate(248, 86);
    ctx.rotate(0.45);
    ctx.strokeStyle = ink; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, 34); ctx.stroke();
    ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, 34); ctx.stroke();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)'; ctx.strokeStyle = ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-4, -4, 7, 3.4, 4.7); ctx.stroke();
    ctx.restore();
  } else if (pose === 'butt') {
    drawFourPointSparkle(ctx, 56, 86, 12, '#F472B6', ink);
    drawFourPointSparkle(ctx, 262, 82, 12, '#38BDF8', ink);
    ctx.strokeStyle = '#F472B6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(54, 188, 16, 2.3, 4.0); ctx.stroke();
    ctx.strokeStyle = '#38BDF8';
    ctx.beginPath(); ctx.arc(266, 188, 16, -0.8, 0.9); ctx.stroke();
  } else if (pose === 'shy') {
    ctx.fillStyle = '#FB7185'; ctx.strokeStyle = ink; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(252, 92);
    ctx.bezierCurveTo(252, 82, 266, 82, 266, 92);
    ctx.bezierCurveTo(266, 102, 252, 111, 252, 111);
    ctx.bezierCurveTo(252, 111, 238, 102, 238, 92);
    ctx.bezierCurveTo(238, 82, 252, 82, 252, 92);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (pose === 'walk1') {
    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(212, 294); ctx.quadraticCurveTo(224, 292, 232, 286);
    ctx.moveTo(218, 300); ctx.quadraticCurveTo(228, 299, 235, 295);
    ctx.stroke();
  } else if (pose === 'walk2') {
    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(108, 294); ctx.quadraticCurveTo(96, 292, 88, 286);
    ctx.moveTo(102, 300); ctx.quadraticCurveTo(92, 299, 85, 295);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Full Expressive 2-Zone Articulated Pose Synthesizer for any single uploaded image.
 * @param {HTMLCanvasElement} baseCanvas - Normalized 320x320 cutout canvas
 * @param {string} pose - One of the 12 canonical PET_STATES
 * @param {object} [opts] { expressionMode, rigPreset, faceOffsetY }
 */
export function synthesizeExpressiveChibiPose(baseCanvas, pose, opts = {}) {
  const exprMode = opts.expressionMode || 'anime-express';
  const rigPreset = opts.rigPreset || 'auto';
  const faceOffsetY = Number(opts.faceOffsetY) || 0;

  const rig = detectCharacterRig(baseCanvas, { rigPreset, faceOffsetY });
  const art = getPoseArticulation(pose);
  const { headCv, bodyCv, splitY } = buildSplitHeadBodyCanvases(baseCanvas, rig);

  // Paint local face expression directly onto the Head layer BEFORE rotating head so face & mood track head 1:1!
  const hctx = headCv.getContext('2d', { willReadFrequently: true });
  if (exprMode === 'anime-face-rebuild') {
    const faceColor = sampleMedianFaceColor(baseCanvas, rig);
    paintRebuiltAnimeFaceOnHead(hctx, rig, faceColor, pose);
    paintHeadLocalMood(hctx, rig, pose, exprMode);
  } else if (exprMode === 'anime-express') {
    paintHeadLocalMood(hctx, rig, pose, exprMode);
  }

  const out = document.createElement('canvas');
  out.width = FRAME_SIZE;
  out.height = FRAME_SIZE;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Soft ground shadow reactive to jump height
  const shadowScale = Math.max(0.62, 1 + art.bodyY * 0.015);
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(FRAME_SIZE * 0.5, BASELINE_Y - 2, 48 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 1. Draw Lower Body with independent stretch/squash + hip-sway shear
  ctx.save();
  ctx.translate(FRAME_SIZE * 0.5, BASELINE_Y + art.bodyY);
  if (art.bodyDeg) ctx.rotate((art.bodyDeg * Math.PI) / 180);
  if (art.hipShear) ctx.transform(1, 0, art.hipShear, 1, 0, 0);
  ctx.scale(art.bodySx, art.bodySy);
  if (pose === 'sleep') ctx.filter = 'brightness(0.90) saturate(0.86)';
  ctx.drawImage(bodyCv, -FRAME_SIZE * 0.5, -BASELINE_Y);
  ctx.restore();

  // 2. Draw Upper Head pivoting cleanly on neck joint `(rig.headCx, splitY)` with independent tilt/bob!
  ctx.save();
  const neckWorldX = rig.headCx + art.headDx;
  const neckWorldY = splitY + art.bodyY + art.headDy;
  ctx.translate(neckWorldX, neckWorldY);
  if (art.headDeg) ctx.rotate((art.headDeg * Math.PI) / 180);
  ctx.scale(art.bodySx * 0.5 + 0.5, art.bodySy * 0.5 + 0.5);
  if (pose === 'sleep') ctx.filter = 'brightness(0.90) saturate(0.86)';
  ctx.drawImage(headCv, -rig.headCx, -splitY);
  ctx.restore();

  // 3. Overlay world-space Manga props & FX (`typing` keyboard, `?`, `!`, `z Z Z`, `>_`, `♫`, magnifying glass)
  drawWorldMangaFx(ctx, rig, pose, exprMode);

  return {
    canvas: out,
    frameDataUrl: out.toDataURL('image/png'),
    rig
  };
}
