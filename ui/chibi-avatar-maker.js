// Japanese Anime / Wibu Pure Vector SVG Chibi Builder Adapter
// Powers the interactive Modular Anime SVG Studio, Gen Z Vibe Generator, .svg export,
// and seamless client-side 320x320 RGBA rasterization for the Windows WPF Antigravity Overlay.

import { PET_STATES } from './pet-sprites.js';
import {
  ANIME_BUILTIN_SPECS,
  AVATAR_PRESETS,
  AVATAR_ARCHETYPES,
  AVATAR_HEAD_STYLES,
  AVATAR_OUTFITS,
  AVATAR_EYE_STYLES,
  AVATAR_MOUTH_STYLES,
  AVATAR_GEAR_PROPS,
  AVATAR_COLOR_PRESETS,
  SKIN_SWATCHES,
  HAIR_SWATCHES,
  SUIT_SWATCHES,
  EYE_SWATCHES,
  GENZ_VIBE_CHIPS,
  parseGenZVibeToSpec,
  renderAnimeChibiSvg,
  svgToDataUrl,
  buildAnimeSvgSpriteStrip,
  renderAnimeThumbSvgUrl
} from './anime-svg-engine.js';

export {
  ANIME_BUILTIN_SPECS,
  AVATAR_PRESETS,
  AVATAR_ARCHETYPES,
  AVATAR_HEAD_STYLES,
  AVATAR_OUTFITS,
  AVATAR_EYE_STYLES,
  AVATAR_MOUTH_STYLES,
  AVATAR_GEAR_PROPS,
  AVATAR_COLOR_PRESETS,
  SKIN_SWATCHES,
  HAIR_SWATCHES,
  SUIT_SWATCHES,
  EYE_SWATCHES,
  GENZ_VIBE_CHIPS,
  parseGenZVibeToSpec,
  renderAnimeChibiSvg,
  buildAnimeSvgSpriteStrip
};

const FRAME_SIZE = 320;

export function renderAvatarThumbDataUrl(spec, cropMode = 'full') {
  return renderAnimeThumbSvgUrl(spec, cropMode);
}

export function renderModularChibiSvgDataUrl(spec, pose = 'idle') {
  return svgToDataUrl(renderAnimeChibiSvg(spec, pose));
}

export function exportModularChibiSvg(spec, pose = 'idle') {
  return renderAnimeChibiSvg(spec, pose);
}

function loadSvgToImage(svgDataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể raster hóa ảnh SVG sang khung hình PNG.'));
    img.src = svgDataUrl;
  });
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
  if (topY < 0) return [0.5, 0.14];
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
  return [
    Number(Math.max(0.24, Math.min(0.76, count ? sumX / count / size : 0.5)).toFixed(3)),
    Number(Math.max(0.05, Math.min(0.45, (topY + 4) / size)).toFixed(3))
  ];
}

export async function renderModularChibiCanvas(spec, pose = 'idle') {
  const svgUrl = renderModularChibiSvgDataUrl(spec, pose);
  const img = await loadSvgToImage(svgUrl);
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_SIZE;
  canvas.height = FRAME_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, FRAME_SIZE, FRAME_SIZE);
  return {
    canvas,
    frameDataUrl: canvas.toDataURL('image/png'),
    svgDataUrl: svgUrl,
    socket: measureCrownSocket(ctx, FRAME_SIZE)
  };
}

export async function buildProceduralChibiBundle({
  id,
  name,
  subtitle,
  accent,
  catchphrase,
  spec
}) {
  const cleanSpec = {
    archetype: spec?.archetype || 'yuki',
    headStyle: spec?.headStyle || 'twintail',
    outfitStyle: spec?.outfitStyle || 'sailor',
    eyeStyle: spec?.eyeStyle || 'idol',
    mouthStyle: spec?.mouthStyle || 'cat',
    gearProp: spec?.gearProp || 'holo-kb',
    skinTone: spec?.skinTone || '#FFE9DC',
    hairColor: spec?.hairColor || '#22D3EE',
    hairTipColor: spec?.hairTipColor || '#EC4899',
    suitColor: spec?.suitColor || '#1E293B',
    eyeColor: spec?.eyeColor || '#06B6D4'
  };

  // Rasterize all 12 crisp SVG poses to 320x320 RGBA PNGs for Windows WPF Overlay 1:1 sync
  const renderedAll = await Promise.all(
    PET_STATES.map((pose) => renderModularChibiCanvas(cleanSpec, pose))
  );

  const frames = {};
  const sockets = {};
  for (let i = 0; i < PET_STATES.length; i++) {
    const pose = PET_STATES[i];
    frames[pose] = renderedAll[i].frameDataUrl;
    sockets[pose] = renderedAll[i].socket;
  }

  // Pure Vector SVG Sprite Strip for infinite-resolution Web / Antigravity Side Pane rendering!
  const sheetDataUrl = buildAnimeSvgSpriteStrip(cleanSpec);
  const thumbDataUrl = renderAnimeThumbSvgUrl(cleanSpec, 'full');

  return {
    id: id || undefined,
    name: String(name || '').trim() || 'Anime Chibi SVG',
    subtitle: String(subtitle || '').trim() || 'Anime Vector SVG · 12 tư thế',
    accent: /^#[0-9a-fA-F]{6}$/.test(accent || '') ? accent.toUpperCase() : cleanSpec.eyeColor.toUpperCase(),
    catchphrase: String(catchphrase || '').trim().slice(0, 80),
    modularSpec: cleanSpec,
    thumbDataUrl,
    sheetDataUrl,
    frames,
    sockets
  };
}
