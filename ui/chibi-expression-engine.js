// Dedicated Chibi Facial Expression & 2-Zone Articulated Live-Rig Synthesizer (v2 — CV Eye-Pair Edition)
// Brings ANY single uploaded image (Pikachu, anime PNG, mascot, cat photo, sticker) genuinely alive across all 12 poses:
//  1. Main-core horizontal-run tracker (ignores protruding tails, weapons, or floating Pokéballs!)
//  2. Automatic CV dark eye-pair + mouth landmark detector & original eye-style/color classifier (chibi-dot vs anime-iris)
//  3. Surgical 3-zone local skin/fur patcher (replaces ONLY eyes & mouth — preserves iconic cheeks, ears, hair & props!)
//  4. Porter-Duff-exact 2-zone Head/Body independent articulation (zero dark alpha seam)
//  5. 12 distinct cel-shaded facial expressions + Manga head mood & world FX

const FRAME_SIZE = 320;
const BASELINE_Y = 310;

export const EXPRESSION_MODES = [
  { id: 'anime-face-rebuild', nameVi: 'Tái tạo Mắt-Miệng Động', nameEn: 'Dynamic Eyes & Mouth' },
  { id: 'anime-express', nameVi: 'Giữ mặt gốc + Hiệu ứng Manga', nameEn: 'Keep Face + Manga FX' },
  { id: 'rig-only', nameVi: 'Chỉ Khớp chuyển động 2D', nameEn: '2D Motion Rig Only' }
];

export const EYE_STYLES = [
  { id: 'auto', nameVi: 'Tự nhận theo ảnh', nameEn: 'Auto-match' },
  { id: 'chibi-dot', nameVi: 'Mắt Chibi Tròn', nameEn: 'Round Chibi' },
  { id: 'anime-iris', nameVi: 'Mắt Anime Màu', nameEn: 'Anime Iris' }
];

export const RIG_PRESETS = [
  { id: 'auto', nameVi: 'Tự động', nameEn: 'Auto' },
  { id: 'chibi', nameVi: 'Anime đầu to', nameEn: 'Anime Chibi' },
  { id: 'round', nameVi: 'Thú tròn (Pikachu...)', nameEn: 'Round Mascot' }
];

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function rgbToHslSat(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max - min;
}

function colorDistSqRgb(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

/**
 * Expand a detected dark pupil/eye blob outward across contiguous non-skin eye pixels
 * (colored anime iris + white sclera + dark upper eyelash) so big anime eyes are 100% covered!
 */
function measureFullEyeExtent(data, w, h, blob, skinCol, maxR) {
  let minX = blob.minX;
  let maxX = blob.maxX;
  let minY = blob.minY;
  let maxY = blob.maxY;
  const xLo = Math.max(2, Math.round(blob.cx - maxR));
  const xHi = Math.min(w - 3, Math.round(blob.cx + maxR));
  const yLo = Math.max(2, Math.round(blob.cy - maxR * 1.08));
  const yHi = Math.min(h - 3, Math.round(blob.cy + maxR * 1.05));
  const bwW = xHi - xLo + 1;
  const bwH = yHi - yLo + 1;
  if (bwW <= 4 || bwH <= 4) return { minX, maxX, minY, maxY, cx: blob.cx, cy: blob.cy, rx: blob.bw * 0.52, ry: blob.bh * 0.52 };

  const skinTolSq = 46 * 46 * 3;
  const vis = new Uint8Array(bwW * bwH);
  const q = new Int32Array(bwW * bwH);
  let qh = 0;
  let qt = 0;

  const isEyePixel = (gx, gy) => {
    const p = (gy * w + gx) * 4;
    if (data[p + 3] < 170) return false;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    // Stop strictly at face skin/fur pixels!
    if (colorDistSqRgb(r, g, b, skinCol.r, skinCol.g, skinCol.b) <= skinTolSq) return false;
    // Also stop at red/pink cheek circles if skin is yellow/light
    if (r > 185 && r - g > 80 && g < 110 && skinCol.g > 160) return false;
    return true;
  };

  // Seed from the detected dark blob pixels
  for (let gy = Math.max(yLo, blob.minY); gy <= Math.min(yHi, blob.maxY); gy++) {
    for (let gx = Math.max(xLo, blob.minX); gx <= Math.min(xHi, blob.maxX); gx++) {
      if (!isEyePixel(gx, gy)) continue;
      const li = (gy - yLo) * bwW + (gx - xLo);
      if (!vis[li]) {
        vis[li] = 1;
        q[qt++] = li;
      }
    }
  }

  let count = 0;
  while (qh < qt) {
    const li = q[qh++];
    const lx = li % bwW;
    const ly = (li - lx) / bwW;
    const gx = xLo + lx;
    const gy = yLo + ly;
    count++;
    if (gx < minX) minX = gx;
    if (gx > maxX) maxX = gx;
    if (gy < minY) minY = gy;
    if (gy > maxY) maxY = gy;

    // Limit total flood area so eyelashes touching bangs don't flood into hair!
    if (count > Math.PI * maxR * maxR * 0.92) break;

    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let k = 0; k < 4; k++) {
      const nx = lx + dirs[k][0];
      const ny = ly + dirs[k][1];
      if (nx < 0 || nx >= bwW || ny < 0 || ny >= bwH) continue;
      const nli = ny * bwW + nx;
      if (vis[nli]) continue;
      const ngx = xLo + nx;
      const ngy = yLo + ny;
      // Keep expansion within elliptical eye envelope around blob center so bangs above don't leak sideways
      const dx = (ngx - blob.cx) / maxR;
      const dy = (ngy - blob.cy) / (maxR * 1.08);
      if (dx * dx + dy * dy > 1.0) continue;
      if (isEyePixel(ngx, ngy)) {
        vis[nli] = 1;
        q[qt++] = nli;
      }
    }
  }

  const rx = clamp((maxX - minX + 1) * 0.52, blob.bw * 0.5, maxR);
  const ry = clamp((maxY - minY + 1) * 0.52, blob.bh * 0.5, maxR * 1.05);
  return {
    minX, maxX, minY, maxY,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    rx,
    ry
  };
}

/**
 * Detect actual left/right eye blobs and mouth position inside the character's main opaque head core.
 */
function detectFaceLandmarksCV(data, w, h, coreMinX, coreMaxX, solidHeadTopY, neckY, headCxFallback, headW) {
  const headSpan = Math.max(48, neckY - solidHeadTopY);
  const searchY0 = Math.max(4, Math.round(solidHeadTopY + headSpan * 0.14));
  const searchY1 = Math.min(h - 6, Math.round(solidHeadTopY + headSpan * 0.88));
  if (searchY1 <= searchY0 + 10) return null;

  // Compute safe interior mask: pixel is dark AND at least marginPx inside the horizontal & vertical silhouette
  const marginX = Math.max(10, Math.round(headW * 0.08));
  const visited = new Uint8Array(w * h);
  const darkMask = new Uint8Array(w * h);

  for (let y = searchY0; y <= searchY1; y++) {
    const cL = coreMinX[y];
    const cR = coreMaxX[y];
    if (cR <= cL + marginX * 2 + 12) continue;
    const xStart = cL + marginX;
    const xEnd = cR - marginX;
    const rowOff = y * w * 4;
    for (let x = xStart; x <= xEnd; x++) {
      const idx = rowOff + x * 4;
      if (data[idx + 3] < 190) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      // Dark eye/pupil/lash pixel (exclude pure red cheeks: R high & G,B low has luma ~76, so require r < 110)
      if (luma < 82 && r < 110) {
        // Verify opaque body above & below (not outer top/bottom contour)
        const upIdx = (Math.max(0, y - 6) * w + x) * 4 + 3;
        const dnIdx = (Math.min(h - 1, y + 6) * w + x) * 4 + 3;
        if (data[upIdx] >= 160 && data[dnIdx] >= 160) {
          darkMask[y * w + x] = 1;
        }
      }
    }
  }

  // BFS connected components for candidate dark eye blobs
  const blobs = [];
  const queue = new Int32Array(w * h);
  for (let y = searchY0; y <= searchY1; y++) {
    for (let x = 4; x < w - 4; x++) {
      const start = y * w + x;
      if (!darkMask[start] || visited[start]) continue;
      let qh = 0;
      let qt = 0;
      visited[start] = 1;
      queue[qt++] = start;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let sumX = 0;
      let sumY = 0;
      let area = 0;

      while (qh < qt) {
        const cur = queue[qh++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        area++;
        sumX += cx;
        sumY += cy;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const nb = [cur - 1, cur + 1, cur - w, cur + w];
        for (let k = 0; k < 4; k++) {
          const ni = nb[k];
          if (ni >= 0 && ni < w * h && darkMask[ni] && !visited[ni]) {
            visited[ni] = 1;
            queue[qt++] = ni;
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      if (area < 24 || area > 2200) continue;
      if (bw < 5 || bh < 5 || bw > 54 || bh > 54) continue;
      const ratio = bw / bh;
      if (ratio < 0.42 || ratio > 2.4) continue;
      const density = area / (bw * bh);
      if (density < 0.28) continue;

      blobs.push({
        cx: sumX / area,
        cy: sumY / area,
        minX, maxX, minY, maxY, bw, bh, area, density
      });
    }
  }

  if (blobs.length < 2) return null;

  const expectedY = solidHeadTopY + headSpan * 0.50;
  let bestPair = null;
  let bestScore = -1e9;

  for (let i = 0; i < blobs.length; i++) {
    for (let j = i + 1; j < blobs.length; j++) {
      const a = blobs[i].cx <= blobs[j].cx ? blobs[i] : blobs[j];
      const b = blobs[i].cx <= blobs[j].cx ? blobs[j] : blobs[i];
      const dx = b.cx - a.cx;
      const dy = Math.abs(b.cy - a.cy);

      if (dx < Math.max(18, headW * 0.16) || dx > headW * 0.72) continue;
      if (dy > Math.max(11, dx * 0.22)) continue;

      const sizeSim = Math.min(a.area, b.area) / Math.max(a.area, b.area);
      if (sizeSim < 0.42) continue;
      const dimSim = Math.min(a.bw + a.bh, b.bw + b.bh) / Math.max(a.bw + a.bh, b.bw + b.bh);
      if (dimSim < 0.55) continue;

      const midX = (a.cx + b.cx) * 0.5;
      const midY = (a.cy + b.cy) * 0.5;
      const symErr = Math.abs(midX - headCxFallback) / Math.max(30, headW * 0.5);
      const yErr = Math.abs(midY - expectedY) / Math.max(30, headSpan * 0.5);

      // Prefer compact filled round/oval eyes on bright skin/fur background
      const avgDensity = (a.density + b.density) * 0.5;
      const avgSize = Math.min(1.0, Math.sqrt((a.area + b.area) * 0.5) / 14);
      const score =
        sizeSim * 3.0 +
        dimSim * 2.0 +
        avgDensity * 2.2 +
        avgSize * 1.6 -
        (dy / Math.max(10, dx)) * 4.5 -
        symErr * 1.8 -
        yErr * 1.4;

      if (score > bestScore) {
        bestScore = score;
        bestPair = [a, b];
      }
    }
  }

  if (!bestPair || bestScore < 2.2) return null;

  const [leftBlob, rightBlob] = bestPair;
  const rawCx = (leftBlob.cx + rightBlob.cx) * 0.5;
  const rawEyeY = (leftBlob.cy + rightBlob.cy) * 0.5;
  const rawSpread = (rightBlob.cx - leftBlob.cx) * 0.5;

  // Sample true face skin/fur tone strictly from the nose-bridge triangle between & just below the two eyes!
  const bridgeSkin = sampleLocalSkinRing(
    data, w, h, rawCx, rawEyeY + Math.max(6, rawSpread * 0.25),
    0, Math.max(12, rawSpread * 0.52),
    { r: 255, g: 233, b: 220 }
  );

  // Expand each detected pupil/eye blob across contiguous non-skin eye pixels (covers full anime iris + sclera + lashes!)
  const maxEyeExpandR = clamp(rawSpread * 0.62, 11, 22);
  const leftExt = measureFullEyeExtent(data, w, h, leftBlob, bridgeSkin, maxEyeExpandR);
  const rightExt = measureFullEyeExtent(data, w, h, rightBlob, bridgeSkin, maxEyeExpandR);

  const cx = (leftExt.cx + rightExt.cx) * 0.5;
  const eyeY = (leftExt.cy + rightExt.cy) * 0.5;
  const eyeSpread = clamp((rightExt.cx - leftExt.cx) * 0.5, 14, 48);
  const eyeRx = clamp((leftExt.rx + rightExt.rx) * 0.5, 7.0, 21);
  const eyeRy = clamp((leftExt.ry + rightExt.ry) * 0.5, 7.0, 22);

  // Classify original eye style (compact black/comic chibi-dot vs colorful anime-iris) + extract true iris color (excluding skin & skin-shaded AA borders!)
  let scleraCount = 0;
  let irisR = 0;
  let irisG = 0;
  let irisB = 0;
  let irisCount = 0;
  let totalEyePx = 0;
  const skinExclSq = 48 * 48 * 3;
  const skinMax = Math.max(1, bridgeSkin.r, bridgeSkin.g, bridgeSkin.b);
  const sRn = bridgeSkin.r / skinMax;
  const sGn = bridgeSkin.g / skinMax;
  const sBn = bridgeSkin.b / skinMax;
  for (const eb of [leftExt, rightExt]) {
    const x0 = Math.max(0, eb.minX);
    const x1 = Math.min(w - 1, eb.maxX);
    const y0 = Math.max(0, eb.minY);
    const y1 = Math.min(h - 1, eb.maxY);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const p = (y * w + x) * 4;
        if (data[p + 3] < 180) continue;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        if (colorDistSqRgb(r, g, b, bridgeSkin.r, bridgeSkin.g, bridgeSkin.b) <= skinExclSq) continue;
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = rgbToHslSat(r, g, b);
        totalEyePx++;
        if (luma > 220 && sat < 30) scleraCount++;
        else if (sat > 55 && luma >= 42 && luma <= 215) {
          // Exclude darker anti-aliased shades of the character's own fur/skin color (e.g. dark yellow AA around Pikachu's black eyes!)
          const pMax = Math.max(1, r, g, b);
          const sameSkinHue =
            Math.abs(r / pMax - sRn) < 0.16 &&
            Math.abs(g / pMax - sGn) < 0.16 &&
            Math.abs(b / pMax - sBn) < 0.16;
          if (!sameSkinHue) {
            irisR += r;
            irisG += g;
            irisB += b;
            irisCount++;
          }
        }
      }
    }
  }

  // Only classify as colored `anime-iris` when genuine non-skin saturated iris pixels exist!
  const hasRealColoredIris = irisCount >= Math.max(22, totalEyePx * 0.16);
  const detectedEyeStyle = hasRealColoredIris ? 'anime-iris' : 'chibi-dot';
  const detectedIrisColor = hasRealColoredIris
    ? `rgb(${Math.round(irisR / irisCount)},${Math.round(irisG / irisCount)},${Math.round(irisB / irisCount)})`
    : '#0EA5E9';

  // Detect actual mouth below the eyes, staying strictly above chin/collar outline!
  const minMouthY = eyeY + Math.max(eyeRy * 1.05, eyeSpread * 0.48);
  const maxMouthY = Math.min(neckY - 12, eyeY + Math.max(30, eyeSpread * 1.28));
  const mScanY0 = Math.min(h - 14, Math.round(minMouthY));
  const mScanY1 = Math.max(mScanY0 + 2, Math.min(h - 10, Math.round(maxMouthY)));
  const mScanX0 = Math.max(4, Math.round(cx - eyeSpread * 1.05));
  const mScanX1 = Math.min(w - 5, Math.round(cx + eyeSpread * 1.05));

  // First check centered mouth band for clean dark mouth strokes (Pikachu, anime chibis)
  const narrowX0 = Math.max(mScanX0, Math.round(cx - eyeSpread * 0.44));
  const narrowX1 = Math.min(mScanX1, Math.round(cx + eyeSpread * 0.44));
  let mSumX = 0;
  let mSumY = 0;
  let mMinX = narrowX1;
  let mMaxX = narrowX0;
  let mMinY = mScanY1;
  let mMaxY = mScanY0;
  let mCnt = 0;
  for (let y = mScanY0; y <= mScanY1; y++) {
    const cL = coreMinX[y];
    const cR = coreMaxX[y];
    for (let x = narrowX0; x <= narrowX1; x++) {
      if (x <= cL + 10 || x >= cR - 10) continue;
      const p = (y * w + x) * 4;
      if (data[p + 3] < 185) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const isWarmOpenMouth = (r > 130 && r - b > 35 && colorDistSqRgb(r, g, b, bridgeSkin.r, bridgeSkin.g, bridgeSkin.b) > 58 * 58 * 3);
      if (luma < 95 || isWarmOpenMouth) {
        mSumX += x;
        mSumY += y;
        mCnt++;
        if (x < mMinX) mMinX = x;
        if (x > mMaxX) mMaxX = x;
        if (y < mMinY) mMinY = y;
        if (y > mMaxY) mMaxY = y;
      }
    }
  }

  // Fallback for side-placed open cartoon mouths (e.g. Shin-chan's side oval mouth!)
  let mouthCx = cx;
  if (mCnt < 6 && mScanY1 > mScanY0 + 4) {
    let sSumX = 0;
    let sSumY = 0;
    let sMinX = mScanX1;
    let sMaxX = mScanX0;
    let sMinY = mScanY1;
    let sMaxY = mScanY0;
    let sCnt = 0;
    const warmStartY = Math.round(eyeY + eyeRy * 1.15);
    const warmEndY = Math.min(h - 10, Math.round(Math.min(neckY - 6, eyeY + eyeSpread * 1.85)));
    for (let y = Math.max(mScanY0, warmStartY); y <= warmEndY; y++) {
      const cL = coreMinX[y];
      const cR = coreMaxX[y];
      for (let x = mScanX0; x <= mScanX1; x++) {
        if (x <= cL + 8 || x >= cR - 8) continue;
        const p = (y * w + x) * 4;
        if (data[p + 3] < 190) continue;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const dSkin = colorDistSqRgb(r, g, b, bridgeSkin.r, bridgeSkin.g, bridgeSkin.b);
        if (dSkin > 48 * 48 * 3 && r > 105 && r >= g + 14 && r >= b + 14 && !(r > 215 && g < 60 && b < 60)) {
          sSumX += x;
          sSumY += y;
          sCnt++;
          if (x < sMinX) sMinX = x;
          if (x > sMaxX) sMaxX = x;
          if (y < sMinY) sMinY = y;
          if (y > sMaxY) sMaxY = y;
        }
      }
    }
    if (sCnt >= 20 && (sMaxX - sMinX) <= eyeSpread * 1.5 && (sMaxY - sMinY) <= 38) {
      mouthCx = sSumX / sCnt;
      mSumY = sSumY;
      mCnt = sCnt;
      mMinX = sMinX;
      mMaxX = sMaxX;
      mMinY = sMinY;
      mMaxY = sMaxY;
    }
  }

  const mouthY = mCnt >= 4 ? clamp(mSumY / mCnt, minMouthY, Math.max(minMouthY + 2, maxMouthY)) : (eyeY + Math.max(eyeRy * 1.25, eyeSpread * 0.72));
  const mouthRx = mCnt >= 4 ? clamp((mMaxX - mMinX) * 0.58 + 4, 8, Math.max(15, eyeSpread * 0.65)) : Math.max(9, eyeSpread * 0.34);
  const mouthRy = mCnt >= 4 ? clamp((mMaxY - mMinY) * 0.58 + 4, 7, 17) : 9;

  return {
    detected: true,
    headCx: cx,
    eyeY,
    eyeSpread,
    eyeRx,
    eyeRy,
    mouthCx,
    mouthY,
    mouthRx,
    mouthRy,
    detectedEyeStyle,
    detectedIrisColor
  };
}

/**
 * Analyze normalized 320x320 RGBA character silhouette to detect main head core, neck pivot, and CV eye/mouth landmarks.
 */
export function detectCharacterRig(canvas, { rigPreset = 'auto', faceOffsetX = 0, faceOffsetY = 0, eyeScale = 0 } = {}) {
  const w = canvas.width || FRAME_SIZE;
  const h = canvas.height || FRAME_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, w, h).data;

  let minY = h;
  let maxY = 0;
  let minX = w;
  let maxX = 0;
  const coreMinX = new Int16Array(h).fill(w);
  const coreMaxX = new Int16Array(h).fill(-1);
  const coreWidth = new Int16Array(h);

  // Per row, find the WIDEST contiguous opaque run (isolates the real character body from detached tails or floating Pokéballs!)
  for (let y = 0; y < h; y++) {
    const rowOff = y * w * 4;
    let bestL = w;
    let bestR = -1;
    let bestLen = 0;
    let runL = -1;
    for (let x = 0; x <= w; x++) {
      const opaque = x < w && data[rowOff + x * 4 + 3] >= 64;
      if (opaque) {
        if (runL < 0) runL = x;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      } else if (runL >= 0) {
        const len = x - runL;
        if (len > bestLen) {
          bestLen = len;
          bestL = runL;
          bestR = x - 1;
        }
        runL = -1;
      }
    }
    if (bestLen > 0) {
      coreMinX[y] = bestL;
      coreMaxX[y] = bestR;
      coreWidth[y] = bestLen;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (maxY <= minY) {
    return {
      minY: 50, solidHeadTopY: 70, maxY: 310, height: 260, width: 180,
      headCx: 160, neckY: 196, headCy: 132, headR: 54,
      eyeY: 140, eyeSpread: 24, eyeRx: 10, eyeRy: 10,
      cheekY: 156, mouthY: 164, mouthRx: 10, mouthRy: 8,
      cvDetected: false, detectedEyeStyle: 'anime-iris', detectedIrisColor: '#0EA5E9'
    };
  }

  const charH = maxY - minY + 1;
  const charW = maxX - minX + 1;

  // Peak contiguous core width (used to ignore thin protruding ears/ahoge at top of head)
  let peakCoreW = 0;
  for (let y = minY; y <= maxY; y++) {
    if (coreWidth[y] > peakCoreW) peakCoreW = coreWidth[y];
  }
  const solidThresh = Math.max(28, peakCoreW * 0.56);
  let solidHeadTopY = minY;
  for (let y = minY; y <= Math.min(maxY, minY + Math.round(charH * 0.50)); y++) {
    if (coreWidth[y] >= solidThresh) {
      solidHeadTopY = y;
      break;
    }
  }
  const effectiveH = Math.max(80, maxY - solidHeadTopY + 1);

  // Scan middle band for natural neck pinch width minimum
  const scanStart = solidHeadTopY + Math.round(effectiveH * 0.36);
  const scanEnd = solidHeadTopY + Math.round(effectiveH * 0.72);
  const fallbackFrac = rigPreset === 'round' ? 0.64 : rigPreset === 'chibi' ? 0.54 : 0.60;
  let neckY = solidHeadTopY + Math.round(effectiveH * fallbackFrac);
  if (scanEnd > scanStart + 6) {
    let minSpan = 99999;
    let pinchY = neckY;
    for (let y = scanStart; y <= scanEnd; y++) {
      const span = coreWidth[y] > 0 ? coreWidth[y] : 99999;
      if (span < minSpan && span > 20) {
        minSpan = span;
        pinchY = y;
      }
    }
    let headPeakW = 0;
    for (let y = solidHeadTopY; y <= scanStart; y++) {
      if (coreWidth[y] > headPeakW) headPeakW = coreWidth[y];
    }
    if (headPeakW > 0 && minSpan < headPeakW * 0.88) {
      neckY = pinchY;
    }
  }

  // Head horizontal center & width from widest contiguous core (ignores detached tail/Pokéball!)
  const headMidY = Math.round((solidHeadTopY + neckY) * 0.5);
  let sumCx = 0;
  let sumW = 0;
  let nRows = 0;
  for (let y = Math.max(solidHeadTopY, headMidY - 16); y <= Math.min(neckY, headMidY + 16); y++) {
    if (coreWidth[y] > 0) {
      sumCx += (coreMinX[y] + coreMaxX[y]) * 0.5;
      sumW += coreWidth[y];
      nRows++;
    }
  }
  let headCx = nRows > 0 ? sumCx / nRows : (minX + maxX) * 0.5;
  const headW = nRows > 0 ? sumW / nRows : peakCoreW;
  const headR = Math.max(28, Math.min(82, headW * 0.44));

  const headSpan = Math.max(48, neckY - solidHeadTopY);
  const eyeFrac = rigPreset === 'round' ? 0.52 : rigPreset === 'chibi' ? 0.50 : 0.50;

  let eyeY = solidHeadTopY + headSpan * eyeFrac;
  let eyeSpread = clamp(headR * 0.44, 16, 38);
  let eyeRx = clamp(headR * 0.18, 8, 15);
  let eyeRy = clamp(headR * 0.19, 8, 16);
  let mouthCx = headCx;
  let mouthY = eyeY + Math.max(15, headR * 0.34);
  let mouthRx = 10;
  let mouthRy = 8;
  let cvDetected = false;
  let detectedEyeStyle = rigPreset === 'round' ? 'chibi-dot' : 'anime-iris';
  let detectedIrisColor = '#0EA5E9';

  // Run automatic CV eye-pair + mouth detector!
  const cv = detectFaceLandmarksCV(data, w, h, coreMinX, coreMaxX, solidHeadTopY, neckY, headCx, headW);
  if (cv && cv.detected) {
    cvDetected = true;
    headCx = cv.headCx;
    eyeY = cv.eyeY;
    eyeSpread = cv.eyeSpread;
    eyeRx = cv.eyeRx;
    eyeRy = cv.eyeRy;
    mouthCx = cv.mouthCx != null ? cv.mouthCx : cv.headCx;
    mouthY = cv.mouthY;
    mouthRx = cv.mouthRx;
    mouthRy = cv.mouthRy;
    detectedEyeStyle = cv.detectedEyeStyle;
    detectedIrisColor = cv.detectedIrisColor;
    // Ensure neck split sits strictly below the detected mouth so mouth never splits across head/body!
    if (neckY < mouthY + 18) {
      neckY = Math.min(maxY - 14, Math.round(mouthY + 20));
    }
  }

  // Detect wide hanging twintails / capes / bust-only sprites so head rotation stays smooth without shearing side hair!
  let hasLongSideOverhang = false;
  if (neckY < maxY - 22) {
    const probeY = Math.min(maxY - 6, neckY + 14);
    let totalRowSpan = 0;
    const rowOff = probeY * w * 4;
    let rL = w;
    let rR = -1;
    for (let x = 0; x < w; x++) {
      if (data[rowOff + x * 4 + 3] >= 64) {
        if (x < rL) rL = x;
        if (x > rR) rR = x;
      }
    }
    if (rR > rL) totalRowSpan = rR - rL + 1;
    if (totalRowSpan > coreWidth[probeY] * 1.55 && coreWidth[probeY] > 24) {
      hasLongSideOverhang = true;
    }
  }
  const isBustOnly = (maxY - mouthY) < headSpan * 0.36;
  if (isBustOnly) neckY = maxY;

  // Apply user fine-tune offsets (X / Y / Eye scale)
  const offXPx = (Number(faceOffsetX) || 0) * headW * 0.008;
  const offYPx = (Number(faceOffsetY) || 0) * charH * 0.008;
  const scaleMul = clamp(1 + (Number(eyeScale) || 0) * 0.012, 0.7, 1.45);

  headCx = clamp(headCx + offXPx, 56, w - 56);
  mouthCx = clamp(mouthCx + offXPx, 48, w - 48);
  eyeY = clamp(eyeY + offYPx, solidHeadTopY + 14, maxY - 30);
  mouthY = clamp(mouthY + offYPx, eyeY + 10, maxY - 14);
  eyeRx = clamp(eyeRx * scaleMul, 6, 24);
  eyeRy = clamp(eyeRy * scaleMul, 6, 26);

  const cheekY = eyeY + Math.max(11, eyeRy * 1.45);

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
    eyeRx,
    eyeRy,
    cheekY,
    mouthCx,
    mouthY,
    mouthRx,
    mouthRy,
    cvDetected,
    detectedEyeStyle,
    detectedIrisColor,
    hasLongSideOverhang,
    isBustOnly
  };
}

/**
 * Sample true local skin/fur tone from a ring directly around a feature `(fx, fy)` —
 * excludes dark ink outlines AND excludes saturated red/pink cheeks so yellow/peach fur stays pure!
 */
function sampleLocalSkinRing(data, w, h, fx, fy, innerR, outerR, fallback) {
  const rs = [];
  const gs = [];
  const bs = [];
  const x0 = Math.max(0, Math.floor(fx - outerR));
  const x1 = Math.min(w - 1, Math.ceil(fx + outerR));
  const y0 = Math.max(0, Math.floor(fy - outerR));
  const y1 = Math.min(h - 1, Math.ceil(fy + outerR));
  const inSq = innerR * innerR;
  const outSq = outerR * outerR;

  for (let y = y0; y <= y1; y += 2) {
    for (let x = x0; x <= x1; x += 2) {
      const dx = x - fx;
      const dy = y - fy;
      const dSq = dx * dx + dy * dy;
      if (dSq < inSq || dSq > outSq) continue;
      const idx = (y * w + x) * 4;
      if (data[idx + 3] < 215) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      // Exclude dark outlines/pupils & bright red cheek circles
      if (luma < 115) continue;
      if (r > 175 && r - g > 75 && g < 110) continue;
      rs.push(r);
      gs.push(g);
      bs.push(b);
    }
  }
  if (rs.length < 5) return fallback;
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = Math.floor(rs.length * 0.55);
  return { r: rs[mid], g: gs[mid], b: bs[mid] };
}

function sampleMedianFaceColor(canvas, rig) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width;
  const h = canvas.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  const fallback = { r: 255, g: 233, b: 220 };
  // Sample nose-bridge / lower-center face skin first (never contaminated by colored hair bangs above the eyes!)
  const bridgeY = rig.eyeY + Math.max(6, (rig.mouthY - rig.eyeY) * 0.42);
  const center = sampleLocalSkinRing(data, w, h, rig.headCx, bridgeY, 0, Math.max(16, rig.eyeSpread * 0.58), fallback);
  // Also sample directly beneath each eye (cheek/under-eye skin) to avoid cyan/pink bangs above the eyes!
  const left = sampleLocalSkinRing(data, w, h, rig.headCx - rig.eyeSpread * 0.75, rig.eyeY + rig.eyeRy * 1.15, 0, Math.max(12, rig.eyeRx * 0.9), center);
  const right = sampleLocalSkinRing(data, w, h, rig.headCx + rig.eyeSpread * 0.75, rig.eyeY + rig.eyeRy * 1.15, 0, Math.max(12, rig.eyeRx * 0.9), center);
  const mouth = sampleLocalSkinRing(data, w, h, rig.mouthCx ?? rig.headCx, rig.mouthY, Math.max(5, rig.mouthRx * 0.95), Math.max(14, rig.mouthRx * 1.85), center);
  return { center, left, right, mouth };
}

function getPoseArticulation(pose) {
  switch (pose) {
    case 'walk1':
      return { bodyY: -7, bodyDeg: -3.2, bodySx: 1.01, bodySy: 1.03, hipShear: -0.04, headDeg: -4.8, headDy: -2, headDx: -2 };
    case 'walk2':
      return { bodyY: -4, bodyDeg: 3.2, bodySx: 1.02, bodySy: 0.99, hipShear: 0.04, headDeg: 4.8, headDy: 0, headDx: 2 };
    case 'typing':
      return { bodyY: 3, bodyDeg: 1.5, bodySx: 1.02, bodySy: 0.97, hipShear: 0, headDeg: 5.5, headDy: 3, headDx: 2 };
    case 'peek':
      return { bodyY: -2, bodyDeg: 3.2, bodySx: 1.0, bodySy: 1.01, hipShear: 0.03, headDeg: 10.5, headDy: -1, headDx: 5 };
    case 'thinking':
      return { bodyY: 1, bodyDeg: -1.4, bodySx: 1.0, bodySy: 1.0, hipShear: 0, headDeg: -11.5, headDy: 1, headDx: -4 };
    case 'working':
      return { bodyY: -5, bodyDeg: -2.5, bodySx: 1.02, bodySy: 1.02, hipShear: -0.02, headDeg: -4.2, headDy: -2, headDx: -1 };
    case 'happy':
      return { bodyY: -16, bodyDeg: -1.6, bodySx: 0.95, bodySy: 1.07, hipShear: 0, headDeg: -6.5, headDy: -4, headDx: 0 };
    case 'alert':
      return { bodyY: -10, bodyDeg: 2.0, bodySx: 0.95, bodySy: 1.06, hipShear: 0.02, headDeg: 4.8, headDy: -3, headDx: 2 };
    case 'sleep':
      return { bodyY: 8, bodyDeg: -3.5, bodySx: 1.07, bodySy: 0.89, hipShear: -0.03, headDeg: -12.0, headDy: 7, headDx: -4 };
    case 'butt':
      return { bodyY: -6, bodyDeg: 2.8, bodySx: 1.04, bodySy: 0.97, hipShear: 0.11, headDeg: -8.0, headDy: -1, headDx: -4 };
    case 'shy':
      return { bodyY: 3, bodyDeg: -2.2, bodySx: 0.97, bodySy: 0.97, hipShear: -0.02, headDeg: -9.5, headDy: 3, headDx: -3 };
    default:
      return { bodyY: 0, bodyDeg: 0, bodySx: 1, bodySy: 1, hipShear: 0, headDeg: 0, headDy: 0, headDx: 0 };
  }
}

/**
 * Porter-Duff-exact 2-zone Head/Body split around `rig.neckY`:
 *  - Lower Body stays 100% opaque across `[splitY, h)` and feathers 0->1 strictly ABOVE `[splitY - 14, splitY]`.
 *  - Upper Head stays 100% opaque across `[0, splitY]` and feathers 1->0 across `[splitY, splitY + 16]`.
 *  - Compositing Head `source-over` Body yields alpha_out === 1.000 everywhere (ZERO dark alpha seam!).
 */
function buildSplitHeadBodyCanvases(baseCanvas, rig) {
  const w = baseCanvas.width;
  const h = baseCanvas.height;
  const splitY = Math.max(48, Math.min(h - 24, Math.round(rig.neckY)));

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
  const lx = rig.headCx - rig.eyeSpread * 1.12;
  const rx = rig.headCx + rig.eyeSpread * 1.12;
  const cy = rig.cheekY;
  const rX = Math.max(8, rig.eyeRx * 1.05);
  const rY = Math.max(4.5, rX * 0.48);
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

function paintSurgicalPatch(ctx, x, y, rx, ry, col) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const maxR = Math.max(rx, ry);
  ctx.translate(x, y);
  ctx.scale(rx / maxR, ry / maxR);
  const g = ctx.createRadialGradient(0, 0, maxR * 0.48, 0, 0, maxR);
  g.addColorStop(0, `rgba(${col.r},${col.g},${col.b},1)`);
  g.addColorStop(0.76, `rgba(${col.r},${col.g},${col.b},0.98)`);
  g.addColorStop(1, `rgba(${col.r},${col.g},${col.b},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, maxR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Surgically replace ONLY the character's eyes & mouth (preserving cheeks, hair, ears, props!)
 * and paint style-matched cel-shaded facial expressions across all active poses.
 */
function paintRebuiltDynamicFaceOnHead(hctx, rig, faceColors, pose, eyeStylePref = 'auto') {
  // Keep `idle` 100% faithful to the user's original art unless eyes were explicitly overridden,
  // so the character stays instantly recognizable at rest and springs to life on every emotion/action!
  if (pose === 'idle') return;

  const ink = '#1B1124';
  const cx = rig.headCx;
  const ey = rig.eyeY;
  const sp = rig.eyeSpread;
  const my = rig.mouthY;
  const exR = Math.max(7.5, Math.min(18, rig.eyeRx));
  const eyR = Math.max(7.5, Math.min(20, rig.eyeRy));
  const resolvedStyle = (eyeStylePref === 'chibi-dot' || eyeStylePref === 'anime-iris')
    ? eyeStylePref
    : (rig.detectedEyeStyle || 'chibi-dot');

  // 1. Surgical 3-spot patch (left eye, right eye, original mouth) — NEVER touches iconic cheeks or ears!
  // Limit patch horizontally so left & right patches stay inside eye spread and never overwrite cheeks
  const patchEyeRx = Math.min(sp * 0.86, exR * 1.42 + 3);
  const patchEyeRy = eyR * 1.40 + 3;
  paintSurgicalPatch(hctx, cx - sp, ey, patchEyeRx, patchEyeRy, faceColors.left);
  paintSurgicalPatch(hctx, cx + sp, ey, patchEyeRx, patchEyeRy, faceColors.right);
  const origMouthX = rig.mouthCx != null ? rig.mouthCx : cx;
  paintSurgicalPatch(hctx, origMouthX, my, Math.max(12, rig.mouthRx * 1.55), Math.max(11, rig.mouthRy * 1.55), faceColors.mouth);
  // If original mouth sat off-center (like Shin-chan), also clean a small center-mouth spot so new mouth sits cleanly
  if (Math.abs(origMouthX - cx) > 6) {
    paintSurgicalPatch(hctx, cx, my, 10, 9, faceColors.center);
  }

  // 2. Soft blush on shy/happy if not already a red-cheeked mascot (or subtle extra sparkle-blush on shy)
  if (pose === 'shy') {
    drawAnimeBlush(hctx, rig, 0.72);
  } else if ((pose === 'happy' || pose === 'butt') && resolvedStyle === 'anime-iris') {
    drawAnimeBlush(hctx, rig, 0.65);
  }

  // 3. Draw style-matched Eyes for each pose
  hctx.save();
  hctx.lineCap = 'round';
  hctx.lineJoin = 'round';

  const drawOpenEye = (ex, isRight, { gazeX = 0, gazeY = 0, sharp = false, sparkle = false, big = false, startled = false } = {}) => {
    const rX = exR * (big ? 1.12 : 1.0);
    const rY = eyR * (sharp ? 0.88 : big ? 1.16 : 1.02);

    if (resolvedStyle === 'chibi-dot') {
      if (startled) {
        // Huge startled white cartoon eye with tiny pinpoint pupil!
        hctx.fillStyle = '#FFFFFF';
        hctx.strokeStyle = ink;
        hctx.lineWidth = 2.6;
        hctx.beginPath(); hctx.ellipse(ex, ey, rX * 1.18, rY * 1.24, 0, 0, Math.PI * 2); hctx.fill(); hctx.stroke();
        hctx.fillStyle = ink;
        hctx.beginPath(); hctx.arc(ex + gazeX, ey + gazeY, Math.max(2.6, rX * 0.34), 0, Math.PI * 2); hctx.fill();
        return;
      }
      // Glossy kawaii rounded jet-black chibi eye (matches Pikachu / Shin / Sanrio style 1:1!)
      hctx.fillStyle = '#120C18';
      hctx.beginPath();
      hctx.ellipse(ex + gazeX * 0.7, ey + gazeY * 0.7, rX, rY, 0, 0, Math.PI * 2);
      hctx.fill();
      // Main crisp white catchlight
      hctx.fillStyle = '#FFFFFF';
      hctx.beginPath();
      hctx.ellipse(ex - rX * 0.28 + gazeX, ey - rY * 0.28 + gazeY, rX * 0.36, rY * 0.34, -0.25, 0, Math.PI * 2);
      hctx.fill();
      if (sparkle || big) {
        // Secondary lower-right kawaii twinkle dot
        hctx.beginPath();
        hctx.arc(ex + rX * 0.32 + gazeX, ey + rY * 0.36 + gazeY, Math.max(1.8, rX * 0.20), 0, Math.PI * 2);
        hctx.fill();
      }
      if (sharp) {
        // Determined anime slant brow lid
        const dir = isRight ? 1 : -1;
        hctx.strokeStyle = ink;
        hctx.lineWidth = Math.max(2.8, rX * 0.28);
        hctx.beginPath();
        hctx.moveTo(ex - rX * 1.05 * dir, ey - rY * 0.72);
        hctx.lineTo(ex + rX * 1.05 * dir, ey - rY * 1.22);
        hctx.stroke();
      }
      return;
    }

    // Full cel-shaded Japanese Anime Iris eye using character's sampled iris color
    hctx.fillStyle = '#FFFFFF';
    hctx.beginPath(); hctx.ellipse(ex, ey, rX, rY, 0, 0, Math.PI * 2); hctx.fill();
    const ir = rX * 0.78;
    const irisCol = rig.detectedIrisColor || '#0EA5E9';
    const ig = hctx.createLinearGradient(ex, ey - ir, ex, ey + ir);
    ig.addColorStop(0, '#1E1B4B');
    ig.addColorStop(0.58, irisCol);
    ig.addColorStop(1, '#E0F2FE');
    hctx.fillStyle = ig;
    hctx.beginPath(); hctx.ellipse(ex + gazeX, ey + 1 + gazeY, ir, ir * 1.08, 0, 0, Math.PI * 2); hctx.fill();
    hctx.fillStyle = '#140B1F';
    hctx.beginPath(); hctx.ellipse(ex + gazeX, ey + 1.5 + gazeY, ir * 0.45, ir * 0.52, 0, 0, Math.PI * 2); hctx.fill();
    hctx.fillStyle = '#FFFFFF';
    hctx.beginPath(); hctx.ellipse(ex - ir * 0.34 + gazeX, ey - ir * 0.34 + gazeY, ir * 0.34, ir * 0.28, 0, 0, Math.PI * 2); hctx.fill();
    if (sparkle || big) {
      hctx.beginPath(); hctx.arc(ex + ir * 0.34 + gazeX, ey + ir * 0.42 + gazeY, Math.max(1.8, ir * 0.22), 0, Math.PI * 2); hctx.fill();
    }
    const dir = isRight ? 1 : -1;
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.2, exR * 0.30);
    hctx.beginPath();
    if (sharp) {
      hctx.moveTo(ex - rX * 1.10 * dir, ey - rY * 0.22);
      hctx.quadraticCurveTo(ex, ey - rY * 1.08, ex + rX * 1.15 * dir, ey - rY * 0.48);
    } else {
      hctx.moveTo(ex - rX * 1.04 * dir, ey - rY * 0.14);
      hctx.quadraticCurveTo(ex, ey - rY * 1.18, ex + rX * 1.14 * dir, ey - rY * 0.30);
    }
    hctx.stroke();
  };

  if (pose === 'happy') {
    // Joyful anime `^ ^` smiling eyes!
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.4, exR * 0.34);
    hctx.beginPath();
    hctx.moveTo(cx - sp - exR * 0.92, ey + 2);
    hctx.quadraticCurveTo(cx - sp, ey - eyR * 1.08, cx - sp + exR * 0.92, ey + 2);
    hctx.moveTo(cx + sp - exR * 0.92, ey + 2);
    hctx.quadraticCurveTo(cx + sp, ey - eyR * 1.08, cx + sp + exR * 0.92, ey + 2);
    hctx.stroke();
  } else if (pose === 'sleep') {
    // Peaceful curved closed `u u` sleeping eyes
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.1, exR * 0.30);
    hctx.beginPath();
    hctx.moveTo(cx - sp - exR * 0.88, ey - 1);
    hctx.quadraticCurveTo(cx - sp, ey + eyR * 0.82, cx - sp + exR * 0.88, ey - 1);
    hctx.moveTo(cx + sp - exR * 0.88, ey - 1);
    hctx.quadraticCurveTo(cx + sp, ey + eyR * 0.82, cx + sp + exR * 0.88, ey - 1);
    hctx.stroke();
  } else if (pose === 'alert') {
    // Classic manga `> <` shock eyes!
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.5, exR * 0.34);
    const s = exR * 0.86;
    hctx.beginPath();
    hctx.moveTo(cx - sp - s, ey - s * 0.68); hctx.lineTo(cx - sp + s * 0.68, ey); hctx.lineTo(cx - sp - s, ey + s * 0.68);
    hctx.moveTo(cx + sp + s, ey - s * 0.68); hctx.lineTo(cx + sp - s * 0.68, ey); hctx.lineTo(cx + sp + s, ey + s * 0.68);
    hctx.stroke();
  } else if (pose === 'butt') {
    // Playful WINK (left eye glossy + right eye happy wink `>`)
    drawOpenEye(cx - sp, false, { sparkle: true });
    hctx.strokeStyle = ink;
    hctx.lineWidth = Math.max(3.3, exR * 0.32);
    hctx.beginPath();
    hctx.moveTo(cx + sp - exR * 0.85, ey + 1);
    hctx.quadraticCurveTo(cx + sp, ey - eyR * 0.88, cx + sp + exR * 0.85, ey + 2);
    hctx.stroke();
  } else if (pose === 'thinking') {
    // Sideways upward pondering gaze + raised brow
    drawOpenEye(cx - sp, false, { gazeX: 2.6, gazeY: -2.4 });
    drawOpenEye(cx + sp, true, { gazeX: 2.6, gazeY: -2.4 });
    hctx.strokeStyle = ink;
    hctx.lineWidth = 2.4;
    hctx.beginPath();
    hctx.moveTo(cx - sp - exR * 0.65, ey - eyR * 1.25);
    hctx.quadraticCurveTo(cx - sp, ey - eyR * 1.55, cx - sp + exR * 0.65, ey - eyR * 1.22);
    hctx.moveTo(cx + sp - exR * 0.65, ey - eyR * 1.38);
    hctx.quadraticCurveTo(cx + sp, ey - eyR * 1.72, cx + sp + exR * 0.65, ey - eyR * 1.32);
    hctx.stroke();
  } else if (pose === 'working' || pose === 'typing') {
    // Focused determined eyes with angled anime brows
    drawOpenEye(cx - sp, false, { sharp: true, sparkle: true, gazeY: 1 });
    drawOpenEye(cx + sp, true, { sharp: true, sparkle: true, gazeY: 1 });
  } else if (pose === 'shy') {
    // Big shimmering starry puppy-dog eyes!
    drawOpenEye(cx - sp, false, { big: true, sparkle: true });
    drawOpenEye(cx + sp, true, { big: true, sparkle: true });
  } else if (pose === 'peek') {
    // Curious wide eyes peering sideways
    drawOpenEye(cx - sp, false, { big: true, sparkle: true, gazeX: 2.4 });
    drawOpenEye(cx + sp, true, { big: true, sparkle: true, gazeX: 2.4 });
  } else {
    // walk1 / walk2 cheerful bright eyes
    drawOpenEye(cx - sp, false, { sparkle: true });
    drawOpenEye(cx + sp, true, { sparkle: true });
  }

  // 4. Draw expressive anime Mouth matched to each pose
  hctx.strokeStyle = ink;
  hctx.lineWidth = 2.5;
  const mW = clamp(exR * 0.92, 7.5, 13);
  if (pose === 'happy') {
    // Big cheerful open `:D` smile with rosy tongue!
    hctx.fillStyle = '#F43F5E';
    hctx.beginPath();
    hctx.moveTo(cx - mW, my - 2);
    hctx.quadraticCurveTo(cx, my + mW * 1.35, cx + mW, my - 2);
    hctx.closePath();
    hctx.fill(); hctx.stroke();
    hctx.fillStyle = '#FDA4AF';
    hctx.beginPath();
    hctx.ellipse(cx, my + mW * 0.55, mW * 0.52, mW * 0.28, 0, 0, Math.PI * 2);
    hctx.fill();
  } else if (pose === 'alert') {
    // Startled wavy `Д` / open shock mouth
    hctx.fillStyle = '#F43F5E';
    hctx.beginPath();
    hctx.ellipse(cx, my + 2, mW * 0.62, mW * 0.78, 0, 0, Math.PI * 2);
    hctx.fill(); hctx.stroke();
  } else if (pose === 'sleep') {
    // Tiny snoring `o` mouth
    hctx.fillStyle = '#FB7185';
    hctx.beginPath();
    hctx.ellipse(cx, my + 1, 4.0, 3.0, 0, 0, Math.PI * 2);
    hctx.fill(); hctx.stroke();
  } else if (pose === 'shy') {
    // Cute squiggly `ω` flustered mouth
    hctx.beginPath();
    hctx.moveTo(cx - mW * 0.85, my + 1);
    hctx.quadraticCurveTo(cx - mW * 0.42, my - 3.2, cx, my + 1);
    hctx.quadraticCurveTo(cx + mW * 0.42, my + 5.2, cx + mW * 0.85, my);
    hctx.stroke();
  } else if (pose === 'thinking') {
    // Asymmetric pondering `~` mouth
    hctx.beginPath();
    hctx.moveTo(cx - 5, my + 1);
    hctx.quadraticCurveTo(cx, my + 3.5, cx + 6, my - 1);
    hctx.stroke();
  } else if (pose === 'peek') {
    // Curious surprised `o` mouth
    hctx.fillStyle = '#FB7185';
    hctx.beginPath();
    hctx.arc(cx, my + 1, 4.5, 0, Math.PI * 2);
    hctx.fill(); hctx.stroke();
  } else if (pose === 'working' || pose === 'typing') {
    // Confident determined grin
    hctx.fillStyle = '#FFFFFF';
    hctx.beginPath();
    hctx.moveTo(cx - mW * 0.85, my - 1);
    hctx.quadraticCurveTo(cx, my + mW * 0.85, cx + mW * 0.85, my - 1);
    hctx.closePath();
    hctx.fill(); hctx.stroke();
  } else {
    // Cute `:3` cat smile (walk1, walk2, butt)
    hctx.beginPath();
    hctx.moveTo(cx - mW * 0.85, my);
    hctx.quadraticCurveTo(cx - mW * 0.42, my + 5.5, cx, my);
    hctx.quadraticCurveTo(cx + mW * 0.42, my + 5.5, cx + mW * 0.85, my);
    hctx.stroke();
  }
  hctx.restore();
}

/**
 * Paint clipped Manga head mood shading (forehead shock gloom, rosy blush, sleep bubble)
 * directly on the Head layer so it moves 1:1 with the tilted/bobbing head!
 */
function paintHeadLocalMood(hctx, rig, pose, exprMode) {
  const ink = '#1B1124';
  if (exprMode === 'rig-only' || pose === 'idle') return;

  // Forehead-only dark-indigo anime gloom/shock gradient strictly ABOVE the eyes
  if (pose === 'alert') {
    hctx.save();
    hctx.globalCompositeOperation = 'source-atop';
    const topY = rig.solidHeadTopY;
    const gloomEndY = Math.max(topY + 18, rig.eyeY - rig.eyeRy - 10);
    const g = hctx.createLinearGradient(0, topY, 0, gloomEndY + 8);
    g.addColorStop(0, 'rgba(30, 27, 75, 0.50)');
    g.addColorStop(0.65, 'rgba(49, 46, 129, 0.20)');
    g.addColorStop(1, 'rgba(49, 46, 129, 0)');
    hctx.fillStyle = g;
    hctx.fillRect(0, topY, FRAME_SIZE, gloomEndY - topY + 10);

    const lineGrad = hctx.createLinearGradient(0, topY, 0, gloomEndY);
    lineGrad.addColorStop(0, 'rgba(15, 23, 42, 0.54)');
    lineGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    hctx.strokeStyle = lineGrad;
    hctx.lineWidth = 1.8;
    for (let x = rig.headCx - rig.headR * 0.62; x <= rig.headCx + rig.headR * 0.62; x += 8) {
      hctx.beginPath();
      hctx.moveTo(x, topY + 2);
      hctx.lineTo(x, gloomEndY);
      hctx.stroke();
    }
    hctx.restore();

    // Classic anime shock cross-vein `#` on upper-left temple
    const vx = rig.headCx - rig.headR * 0.56;
    const vy = Math.max(rig.solidHeadTopY + 18, rig.eyeY - rig.eyeRy - 20);
    hctx.save();
    hctx.strokeStyle = '#E11D48';
    hctx.lineWidth = 2.6;
    hctx.lineCap = 'round';
    hctx.beginPath();
    hctx.moveTo(vx - 6.5, vy - 2); hctx.quadraticCurveTo(vx - 2, vy - 2, vx - 2, vy - 6.5);
    hctx.moveTo(vx + 6.5, vy - 2); hctx.quadraticCurveTo(vx + 2, vy - 2, vx + 2, vy - 6.5);
    hctx.moveTo(vx - 6.5, vy + 2); hctx.quadraticCurveTo(vx - 2, vy + 2, vx - 2, vy + 6.5);
    hctx.moveTo(vx + 6.5, vy + 2); hctx.quadraticCurveTo(vx + 2, vy + 2, vx + 2, vy + 6.5);
    hctx.stroke();
    hctx.restore();
  }

  // Soft cheek blush in `anime-express` mode
  if (exprMode === 'anime-express' && (pose === 'happy' || pose === 'shy' || pose === 'butt')) {
    drawAnimeBlush(hctx, rig, pose === 'shy' ? 0.85 : 0.62);
  }

  // Translucent anime nasal sleep bubble anchored right next to mouth/nose
  if (pose === 'sleep') {
    const bx = rig.headCx + rig.eyeSpread * 0.42;
    const by = rig.mouthY + 2;
    hctx.save();
    hctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
    hctx.strokeStyle = '#38BDF8';
    hctx.lineWidth = 2.2;
    hctx.beginPath();
    hctx.ellipse(bx + 10, by + 6, 12.5, 10, 0.35, 0, Math.PI * 2);
    hctx.fill();
    hctx.stroke();
    hctx.fillStyle = '#FFFFFF';
    hctx.beginPath();
    hctx.ellipse(bx + 6, by + 2, 4, 2.3, -0.3, 0, Math.PI * 2);
    hctx.fill();
    hctx.restore();
  }

  if (exprMode === 'anime-express' && (pose === 'happy' || pose === 'peek')) {
    drawFourPointSparkle(hctx, rig.headCx + rig.headR * 0.82, rig.eyeY - 12, 8.5, '#FDE047', ink);
  }
}

function drawPureVectorZzz(ctx, x0, y0) {
  const ink = '#1B1124';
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
  if (exprMode === 'rig-only' || pose === 'idle') return;
  const ink = '#1B1124';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (pose === 'typing') {
    ctx.save();
    ctx.translate(160, 260);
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
    const qx = Math.min(268, rig.headCx + rig.headR + 22);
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
    const sx = Math.min(254, rig.headCx + rig.headR * 0.88);
    const sy = Math.max(66, rig.eyeY - 26);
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
    ctx.save();
    ctx.translate(252, 86);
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
    ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3;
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
 * @param {object} [opts] { expressionMode, eyeStyle, rigPreset, faceOffsetX, faceOffsetY, eyeScale }
 */
export function synthesizeExpressiveChibiPose(baseCanvas, pose, opts = {}) {
  const exprMode = opts.expressionMode || 'anime-face-rebuild';
  const eyeStyle = opts.eyeStyle || 'auto';
  const rigPreset = opts.rigPreset || 'auto';
  const faceOffsetX = Number(opts.faceOffsetX) || 0;
  const faceOffsetY = Number(opts.faceOffsetY) || 0;
  const eyeScale = Number(opts.eyeScale) || 0;

  const rig = detectCharacterRig(baseCanvas, { rigPreset, faceOffsetX, faceOffsetY, eyeScale });
  if (opts.irisColor) rig.detectedIrisColor = opts.irisColor;
  const art = getPoseArticulation(pose);
  const { headCv, bodyCv, splitY } = buildSplitHeadBodyCanvases(baseCanvas, rig);

  // Paint local face expression directly onto Head layer BEFORE rotating head so eyes/mouth track head 1:1!
  const hctx = headCv.getContext('2d', { willReadFrequently: true });
  if (exprMode === 'anime-face-rebuild') {
    const faceColors = sampleMedianFaceColor(baseCanvas, rig);
    paintRebuiltDynamicFaceOnHead(hctx, rig, faceColors, pose, eyeStyle);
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

  // Soft ground shadow reactive to jump height (optional; disabled for floating studio sticker sprites)
  if (opts.showGroundShadow !== false) {
    const shadowScale = Math.max(0.62, 1 + art.bodyY * 0.015);
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(FRAME_SIZE * 0.5, BASELINE_Y - 2, 48 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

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
  // Damp differential head tilt gently when long twintails/capes overhang below neckY so hair never shears!
  const headDegEff = rig.hasLongSideOverhang ? art.headDeg * 0.42 : art.headDeg;
  ctx.save();
  const neckWorldX = rig.headCx + art.headDx * (rig.hasLongSideOverhang ? 0.5 : 1.0);
  const neckWorldY = splitY + art.bodyY + art.headDy;
  ctx.translate(neckWorldX, neckWorldY);
  if (headDegEff) ctx.rotate((headDegEff * Math.PI) / 180);
  ctx.scale(art.bodySx * 0.5 + 0.5, art.bodySy * 0.5 + 0.5);
  if (pose === 'sleep') ctx.filter = 'brightness(0.90) saturate(0.86)';
  ctx.drawImage(headCv, -rig.headCx, -splitY);
  ctx.restore();

  // 3. Overlay world-space Manga props & FX
  drawWorldMangaFx(ctx, rig, pose, exprMode);

  return {
    canvas: out,
    frameDataUrl: out.toDataURL('image/png'),
    rig
  };
}
