// Procedural 12-Pose Articulated Cel-Shaded Chibi Avatar Studio Engine (320x320 True RGBA)
// Zero external dependencies, zero cutout artifacts, live per-part cropped thumbnails & non-destructive spec persistence.

import { PET_STATES } from './pet-sprites.js';

const SIZE = 320;
const SHEET_CELL = 224;
const INK = '#141926';

export const AVATAR_PRESETS = [
  {
    id: 'kuro-dev',
    nameVi: 'Kuro Dev',
    nameEn: 'Kuro Dev',
    tagVi: 'Hoodie',
    tagEn: 'Hoodie',
    archetype: 'cyber-hoodie',
    outfitStyle: 'hoodie',
    headStyle: 'spiky',
    eyeStyle: 'anime',
    mouthStyle: 'smile',
    gearProp: 'keyboard',
    suitColor: '#2563EB',
    hairColor: '#1E293B',
    eyeColor: '#38BDF8',
    skinTone: '#FFE4D6'
  },
  {
    id: 'aegis-01',
    nameVi: 'Aegis-01',
    nameEn: 'Aegis-01',
    tagVi: 'Mecha',
    tagEn: 'Mecha',
    archetype: 'mecha-unit',
    outfitStyle: 'mecha',
    headStyle: 'mecha',
    eyeStyle: 'visor',
    mouthStyle: 'calm',
    gearProp: 'katana',
    suitColor: '#E2E8F0',
    hairColor: '#334155',
    eyeColor: '#10B981',
    skinTone: '#F1F5F9'
  },
  {
    id: 'mimi-cyber',
    nameVi: 'Mimi Neko',
    nameEn: 'Mimi Neko',
    tagVi: 'Neko',
    tagEn: 'Neko',
    archetype: 'neko-hacker',
    outfitStyle: 'jacket',
    headStyle: 'twintail',
    eyeStyle: 'starry',
    mouthStyle: 'cat',
    gearProp: 'orb',
    suitColor: '#7C3AED',
    hairColor: '#F472B6',
    eyeColor: '#22D3EE',
    skinTone: '#FFE6DC'
  },
  {
    id: 'haku-kitsune',
    nameVi: 'Haku Hồ Ly',
    nameEn: 'Haku Kitsune',
    tagVi: 'Ronin',
    tagEn: 'Ronin',
    archetype: 'kitsune-sage',
    outfitStyle: 'haori',
    headStyle: 'kitsune',
    eyeStyle: 'focused',
    mouthStyle: 'smirk',
    gearProp: 'katana',
    suitColor: '#DC2626',
    hairColor: '#F8FAFC',
    eyeColor: '#F59E0B',
    skinTone: '#FFE4D6'
  },
  {
    id: 'sora-street',
    nameVi: 'Sora Coder',
    nameEn: 'Sora Coder',
    tagVi: 'Street',
    tagEn: 'Street',
    archetype: 'cyber-hoodie',
    outfitStyle: 'jacket',
    headStyle: 'bob',
    eyeStyle: 'glasses',
    mouthStyle: 'grin',
    gearProp: 'coffee',
    suitColor: '#F59E0B',
    hairColor: '#312E81',
    eyeColor: '#38BDF8',
    skinTone: '#FCDCC7'
  },
  {
    id: 'matcha-kigu',
    nameVi: 'Matcha Ếch',
    nameEn: 'Matcha Kigu',
    tagVi: 'Kigu',
    tagEn: 'Kigu',
    archetype: 'cyber-hoodie',
    outfitStyle: 'onesie',
    headStyle: 'hood',
    eyeStyle: 'anime',
    mouthStyle: 'cat',
    gearProp: 'coffee',
    suitColor: '#10B981',
    hairColor: '#1F2937',
    eyeColor: '#FACC15',
    skinTone: '#FFE8DC'
  }
];

// Kept for backward compatibility with existing tests/imports
export const AVATAR_ARCHETYPES = AVATAR_PRESETS.slice(0, 4).map((p) => ({
  ...p,
  id: p.archetype
}));

export const AVATAR_HEAD_STYLES = [
  { id: 'spiky',    nameVi: 'Tóc Nhím',    nameEn: 'Spiky Hair' },
  { id: 'bob',      nameVi: 'Tóc Bob',     nameEn: 'Layered Bob' },
  { id: 'twintail', nameVi: 'Tai Mèo',     nameEn: 'Cyber Neko' },
  { id: 'kitsune',  nameVi: 'Tai Hồ Ly',   nameEn: 'Kitsune Ears' },
  { id: 'hood',     nameVi: 'Trùm Mũ',     nameEn: 'Tech Hood' },
  { id: 'mecha',    nameVi: 'Giáp V-Fin',  nameEn: 'Mecha V-Fin' }
];

export const AVATAR_OUTFITS = [
  { id: 'hoodie', nameVi: 'Hoodie Tech', nameEn: 'Tech Hoodie' },
  { id: 'mecha',  nameVi: 'Cơ Giáp SD',  nameEn: 'SD Mecha' },
  { id: 'jacket', nameVi: 'Bomber Cyber',nameEn: 'Cyber Bomber' },
  { id: 'haori',  nameVi: 'Áo Haori',    nameEn: 'Ronin Haori' },
  { id: 'onesie', nameVi: 'Đồ Kigurumi', nameEn: 'Cozy Onesie' }
];

export const AVATAR_EYE_STYLES = [
  { id: 'anime',   nameVi: 'Mắt Anime',   nameEn: 'Anime Eyes' },
  { id: 'visor',   nameVi: 'Kính LED',    nameEn: 'Cyber Visor' },
  { id: 'focused', nameVi: 'Mắt Sắc',     nameEn: 'Sharp Focus' },
  { id: 'starry',  nameVi: 'Quang Tinh',  nameEn: 'Starlight' },
  { id: 'glasses', nameVi: 'Kính Dev',    nameEn: 'Dev Glasses' }
];

export const AVATAR_MOUTH_STYLES = [
  { id: 'smile', nameVi: 'Cười Tươi', nameEn: 'Warm Smile' },
  { id: 'cat',   nameVi: 'Mèo :3',    nameEn: 'Cat :3' },
  { id: 'grin',  nameVi: 'Hào Hứng',  nameEn: 'Bright Grin' },
  { id: 'smirk', nameVi: 'Tự Tin',    nameEn: 'Confident' },
  { id: 'calm',  nameVi: 'Điềm Tĩnh', nameEn: 'Calm' }
];

export const AVATAR_GEAR_PROPS = [
  { id: 'keyboard', nameVi: 'Phím Holo',  nameEn: 'Holo Keys' },
  { id: 'katana',   nameVi: 'Kiếm Code',  nameEn: 'Code Katana' },
  { id: 'orb',      nameVi: 'Lõi Năng',   nameEn: 'Energy Orb' },
  { id: 'coffee',   nameVi: 'Espresso',   nameEn: 'Espresso' },
  { id: 'none',     nameVi: 'Tay Không',  nameEn: 'Clean Hands' }
];

export const SKIN_SWATCHES = ['#FFF0E6', '#FFE4D6', '#FCD5BC', '#E8B692', '#C58C64', '#F1F5F9'];
export const HAIR_SWATCHES = ['#1E293B', '#0F172A', '#F8FAFC', '#F472B6', '#7C3AED', '#2563EB', '#EF4444', '#F59E0B', '#10B981', '#78350F'];
export const SUIT_SWATCHES = ['#2563EB', '#1E293B', '#7C3AED', '#DC2626', '#10B981', '#F59E0B', '#EC4899', '#0EA5E9', '#E2E8F0', '#334155'];
export const EYE_SWATCHES  = ['#38BDF8', '#10B981', '#F472B6', '#F59E0B', '#A855F7', '#EF4444', '#FACC15', '#22D3EE'];

export const AVATAR_COLOR_PRESETS = [
  { nameVi: 'Midnight Cyan',   suitColor: '#1E293B', hairColor: '#0F172A', eyeColor: '#38BDF8', skinTone: '#FFE4D6', accent: '#38BDF8' },
  { nameVi: 'Edgerunner',      suitColor: '#F59E0B', hairColor: '#E2E8F0', eyeColor: '#22D3EE', skinTone: '#FFE4D6', accent: '#F59E0B' },
  { nameVi: 'Unit-01 Violet',  suitColor: '#6D28D9', hairColor: '#1E1B4B', eyeColor: '#34D399', skinTone: '#F8FAFC', accent: '#A855F7' },
  { nameVi: 'Crimson Ronin',   suitColor: '#B91C1C', hairColor: '#F8FAFC', eyeColor: '#F59E0B', skinTone: '#FFE4D6', accent: '#EF4444' },
  { nameVi: 'Glacial Matcha',  suitColor: '#059669', hairColor: '#134E4A', eyeColor: '#6EE7B7', skinTone: '#FFE6DC', accent: '#10B981' },
  { nameVi: 'Aegis Titanium',  suitColor: '#CBD5E1', hairColor: '#334155', eyeColor: '#0EA5E9', skinTone: '#F1F5F9', accent: '#38BDF8' }
];

function hexToRgb(hex) {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex || '') ? hex.slice(1) : '38BDF8';
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function shadeHex(hex, factor) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => {
    const v = factor >= 0 ? c + (255 - c) * factor : c * (1 + factor);
    return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  };
  return `#${f(r)}${f(g)}${f(b)}`;
}

function normalizeModularSpec(raw) {
  const base = AVATAR_PRESETS[0];
  const s = { ...base, ...(raw || {}) };
  if (!s.outfitStyle) {
    if (s.archetype === 'mecha-unit' || s.headStyle === 'mecha') s.outfitStyle = 'mecha';
    else if (s.archetype === 'kitsune-sage') s.outfitStyle = 'haori';
    else if (s.archetype === 'neko-hacker') s.outfitStyle = 'jacket';
    else s.outfitStyle = 'hoodie';
  }
  if (!s.mouthStyle) {
    s.mouthStyle = s.archetype === 'neko-hacker' ? 'cat' : 'smile';
  }
  return s;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function strokeAndFill(ctx, fillStyle, lineWidth = 5.2, strokeStyle = INK) {
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (lineWidth > 0) {
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = strokeStyle;
    ctx.stroke();
  }
}

function drawStarSparkle(ctx, cx, cy, rOuter, rInner, fillCol) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = (Math.PI / 4) * i - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const px = cx + Math.cos(rad) * r;
    const py = cy + Math.sin(rad) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  strokeAndFill(ctx, fillCol, 3.6);
}

function drawTail(ctx, spec, pose) {
  const isKitsune = spec.headStyle === 'kitsune' || spec.archetype === 'kitsune-sage';
  const isNeko = !isKitsune && (spec.headStyle === 'twintail' || spec.archetype === 'neko-hacker');
  if (!isNeko && !isKitsune) return;

  const wag = pose === 'walk1' ? 14 : pose === 'walk2' ? -10 : pose === 'happy' ? 18 : pose === 'butt' ? -18 : 0;
  ctx.save();
  ctx.translate(188, 250);
  ctx.rotate((wag * Math.PI) / 180);

  if (isKitsune) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(44, -8, 70, -50, 52, -82);
    ctx.bezierCurveTo(30, -86, 2, -54, -4, -14);
    ctx.closePath();
    strokeAndFill(ctx, spec.hairColor, 5.2);
    // Crisp white spirit tip
    ctx.beginPath();
    ctx.moveTo(30, -56);
    ctx.bezierCurveTo(50, -65, 58, -74, 52, -82);
    ctx.bezierCurveTo(38, -84, 24, -70, 22, -56);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(44, 6, 58, -36, 42, -58);
    ctx.lineWidth = 13.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 7.8;
    ctx.strokeStyle = spec.hairColor;
    ctx.stroke();
  }
  ctx.restore();
}

function drawLegs(ctx, spec, pose) {
  const bootDark = '#1E293B';
  const pantsCol = spec.outfitStyle === 'onesie' ? spec.suitColor : shadeHex(spec.suitColor, -0.44);
  const soleCol = '#F8FAFC';

  let lOff = { x: -21, y: 266, rot: 0 };
  let rOff = { x: 21, y: 266, rot: 0 };

  if (pose === 'walk1') {
    lOff = { x: -25, y: 260, rot: 22 };
    rOff = { x: 24, y: 264, rot: -20 };
  } else if (pose === 'walk2') {
    lOff = { x: -24, y: 264, rot: -20 };
    rOff = { x: 25, y: 260, rot: 22 };
  } else if (pose === 'happy') {
    lOff = { x: -24, y: 256, rot: 16 };
    rOff = { x: 24, y: 256, rot: -16 };
  } else if (pose === 'sleep') {
    lOff = { x: -26, y: 274, rot: 55 };
    rOff = { x: 26, y: 274, rot: -55 };
  } else if (pose === 'butt') {
    lOff = { x: -24, y: 264, rot: -12 };
    rOff = { x: 24, y: 258, rot: 18 };
  }

  for (const leg of [lOff, rOff]) {
    ctx.save();
    ctx.translate(160 + leg.x, leg.y);
    ctx.rotate((leg.rot * Math.PI) / 180);

    roundRectPath(ctx, -12, -4, 24, 32, 10);
    strokeAndFill(ctx, pantsCol, 5.0);

    roundRectPath(ctx, -14, 18, 28, 19, 9);
    strokeAndFill(ctx, spec.outfitStyle === 'onesie' ? shadeHex(spec.suitColor, -0.18) : bootDark, 5.0);

    roundRectPath(ctx, -14, 30, 28, 7, 3.5);
    strokeAndFill(ctx, soleCol, 3.8);

    ctx.fillStyle = spec.eyeColor;
    ctx.fillRect(-5, 20, 10, 4);
    ctx.restore();
  }
}

function drawTorso(ctx, spec) {
  const suitBase = spec.suitColor;
  const suitShadow = shadeHex(suitBase, -0.24);
  const suitHi = shadeHex(suitBase, 0.28);
  const outfit = spec.outfitStyle || 'hoodie';

  // Base torso silhouette
  ctx.beginPath();
  if (outfit === 'haori') {
    // Wider flaring kimono / haori robe
    ctx.moveTo(118, 186);
    ctx.quadraticCurveTo(160, 180, 202, 186);
    ctx.lineTo(216, 266);
    ctx.quadraticCurveTo(160, 276, 104, 266);
  } else if (outfit === 'mecha') {
    // Structured geometric SD mecha torso
    ctx.moveTo(116, 188);
    ctx.lineTo(204, 188);
    ctx.lineTo(200, 258);
    ctx.lineTo(160, 268);
    ctx.lineTo(120, 258);
  } else {
    ctx.moveTo(122, 188);
    ctx.quadraticCurveTo(160, 180, 198, 188);
    ctx.lineTo(208, 262);
    ctx.quadraticCurveTo(160, 272, 112, 262);
  }
  ctx.closePath();
  strokeAndFill(ctx, suitBase, 5.4);

  // Inner clipped details & cel-shading
  ctx.save();
  ctx.clip();
  ctx.fillStyle = suitShadow;
  ctx.fillRect(174, 180, 50, 102);

  // Subtle left-edge rim highlight for collectible vinyl sheen
  ctx.fillStyle = suitHi;
  ctx.fillRect(108, 182, 16, 94);

  if (outfit === 'mecha') {
    // Armored chest plates + glowing energy reactor core
    roundRectPath(ctx, 130, 203, 60, 36, 8);
    strokeAndFill(ctx, '#1E293B', 4.2);
    // Gold/accent shoulder collar vents
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(134, 192, 14, 6);
    ctx.fillRect(172, 192, 14, 6);
    // Glowing reactor orb
    ctx.beginPath();
    ctx.arc(160, 221, 11, 0, Math.PI * 2);
    strokeAndFill(ctx, spec.eyeColor, 3.0);
    ctx.beginPath();
    ctx.arc(156, 217, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    // Waist armored belt
    ctx.fillStyle = '#334155';
    ctx.fillRect(114, 246, 92, 14);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(150, 248, 20, 10);
  } else if (outfit === 'jacket') {
    // Open cyber bomber over dark inner graphic tee + chest tech buckle
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(142, 182, 36, 90);
    // Glowing vertical neon trim strips along jacket lapels
    ctx.fillStyle = spec.eyeColor;
    ctx.fillRect(138, 186, 5, 78);
    ctx.fillRect(177, 186, 5, 78);
    // High tech bomber collar
    roundRectPath(ctx, 130, 182, 60, 16, 6);
    strokeAndFill(ctx, '#1E293B', 3.6);
    // Diagonal tactical chest strap
    ctx.beginPath();
    ctx.moveTo(143, 212);
    ctx.lineTo(177, 224);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#334155';
    ctx.stroke();
    ctx.fillStyle = spec.eyeColor;
    ctx.fillRect(155, 213, 10, 10);
  } else if (outfit === 'haori') {
    // White inner kimono V-neck + dark obi sash + gold knot
    ctx.beginPath();
    ctx.moveTo(136, 182);
    ctx.lineTo(160, 226);
    ctx.lineTo(184, 182);
    ctx.closePath();
    strokeAndFill(ctx, '#F8FAFC', 4.0);
    // Left lapel fold
    ctx.beginPath();
    ctx.moveTo(142, 184);
    ctx.lineTo(165, 220);
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Obi sash
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(102, 234, 116, 18);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(104, 243);
    ctx.lineTo(216, 243);
    ctx.stroke();
    // Central gold obi knot
    roundRectPath(ctx, 151, 236, 18, 14, 5);
    strokeAndFill(ctx, '#FACC15', 3.4);
  } else if (outfit === 'onesie') {
    // Cozy cream plush belly patch + paw-cuff seams + oversized kigurumi buttons
    ctx.beginPath();
    ctx.ellipse(160, 236, 28, 30, 0, 0, Math.PI * 2);
    strokeAndFill(ctx, '#FEF9C3', 3.8);
    // Cute stitched pouch pocket curve across belly
    ctx.beginPath();
    ctx.arc(160, 240, 16, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#D97706';
    ctx.stroke();
    // Cozy neckline zip & plush buttons
    ctx.beginPath();
    ctx.moveTo(160, 186);
    ctx.lineTo(160, 206);
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    for (const by of [198, 212]) {
      ctx.beginPath();
      ctx.arc(160, by, 4.2, 0, Math.PI * 2);
      strokeAndFill(ctx, '#FFFFFF', 2.6);
    }
  } else {
    // Oversized Tech Hoodie: collar trim, kangaroo pocket, glowing drawstrings
    ctx.beginPath();
    ctx.moveTo(134, 236);
    ctx.lineTo(186, 236);
    ctx.lineTo(192, 258);
    ctx.lineTo(128, 258);
    ctx.closePath();
    strokeAndFill(ctx, suitShadow, 3.8);

    ctx.beginPath();
    ctx.arc(160, 192, 22, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.strokeStyle = suitHi;
    ctx.lineWidth = 4;
    ctx.stroke();

    for (const sx of [148, 172]) {
      ctx.beginPath();
      ctx.moveTo(sx, 198);
      ctx.lineTo(sx, 224);
      ctx.lineWidth = 3.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = spec.eyeColor;
      ctx.fillRect(sx - 2.5, 220, 5, 8);
    }
  }
  ctx.restore();

  // Crisp outer ink contour re-stroke
  ctx.beginPath();
  if (outfit === 'haori') {
    ctx.moveTo(118, 186);
    ctx.quadraticCurveTo(160, 180, 202, 186);
    ctx.lineTo(216, 266);
    ctx.quadraticCurveTo(160, 276, 104, 266);
  } else if (outfit === 'mecha') {
    ctx.moveTo(116, 188);
    ctx.lineTo(204, 188);
    ctx.lineTo(200, 258);
    ctx.lineTo(160, 268);
    ctx.lineTo(120, 258);
  } else {
    ctx.moveTo(122, 188);
    ctx.quadraticCurveTo(160, 180, 198, 188);
    ctx.lineTo(208, 262);
    ctx.quadraticCurveTo(160, 272, 112, 262);
  }
  ctx.closePath();
  strokeAndFill(ctx, null, 5.4);

  // Mecha shoulder pauldrons outside torso contour
  if (outfit === 'mecha') {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(160 + dir * 48, 194);
      ctx.scale(dir, 1);
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.lineTo(16, -6);
      ctx.lineTo(22, 14);
      ctx.lineTo(-8, 16);
      ctx.closePath();
      strokeAndFill(ctx, suitBase, 4.6);
      ctx.fillStyle = spec.eyeColor;
      ctx.fillRect(2, -1, 10, 5);
      ctx.restore();
    }
  }
}

function drawArm(ctx, x, y, rotDeg, spec) {
  const outfit = spec.outfitStyle || 'hoodie';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rotDeg * Math.PI) / 180);

  if (outfit === 'haori') {
    // Wide draped kimono sleeve
    ctx.beginPath();
    ctx.moveTo(-11, -6);
    ctx.lineTo(11, -6);
    ctx.lineTo(16, 36);
    ctx.lineTo(-14, 36);
    ctx.closePath();
    strokeAndFill(ctx, spec.suitColor, 4.8);
  } else {
    roundRectPath(ctx, -11, -6, 22, 42, 10);
    strokeAndFill(ctx, spec.suitColor, 4.8);
  }

  // Chubby cel-shaded hand
  ctx.beginPath();
  ctx.arc(0, 38, 9.5, 0, Math.PI * 2);
  strokeAndFill(ctx, outfit === 'mecha' ? '#334155' : spec.skinTone, 4.4);
  ctx.restore();
}

function drawArmsAndProps(ctx, spec, pose) {
  const prop = spec.gearProp || 'keyboard';

  let lRot = 22;
  let rRot = -22;
  let ly = 198;
  let ry = 198;

  const holdingKeys = pose === 'typing' || (prop === 'keyboard' && (pose === 'idle' || pose === 'working'));

  if (pose === 'walk1') { lRot = -28; rRot = 30; }
  else if (pose === 'walk2') { lRot = 30; rRot = -28; }
  else if (pose === 'happy') { lRot = 142; rRot = -142; ly = 194; ry = 194; }
  else if (pose === 'alert') { lRot = 118; rRot = -118; }
  else if (pose === 'thinking') { lRot = 18; rRot = -128; }
  else if (pose === 'peek') { lRot = 16; rRot = -112; }
  else if (pose === 'shy') { lRot = 24; rRot = -146; }
  else if (holdingKeys) { lRot = -28; rRot = 28; ly = 200; ry = 200; }
  else if (pose === 'working') { lRot = 26; rRot = -26; ly = 198; ry = 198; }
  else if (pose === 'butt') { lRot = 58; rRot = -68; }
  else if (pose === 'sleep') { lRot = 12; rRot = -12; ly = 208; ry = 208; }

  drawArm(ctx, 118, ly, lRot, spec);
  drawArm(ctx, 202, ry, rRot, spec);

  if (holdingKeys) {
    // Sleek compact holographic cyber deck held naturally at hand height!
    ctx.save();
    ctx.translate(160, pose === 'typing' ? 242 : 238);
    roundRectPath(ctx, -48, -9, 96, 20, 6);
    strokeAndFill(ctx, '#0F172A', 4.2);
    ctx.strokeStyle = spec.eyeColor;
    ctx.lineWidth = 2.0;
    ctx.strokeRect(-42, -4.5, 84, 11);
    for (let kx = -36; kx <= 30; kx += 12) {
      ctx.fillStyle = kx % 24 === 0 ? spec.eyeColor : '#94A3B8';
      ctx.fillRect(kx, -2, 7.5, 3);
      ctx.fillRect(kx + 1.5, 2.5, 7.5, 3);
    }
    ctx.restore();
    return;
  }

  if (pose === 'peek') {
    ctx.save();
    ctx.translate(216, 160);
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(-8, 42);
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4, 0, 20, 0, Math.PI * 2);
    strokeAndFill(ctx, 'rgba(56, 189, 248, 0.42)', 4.8);
    ctx.beginPath();
    ctx.arc(-2, -6, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
    return;
  }

  if (pose === 'sleep') return;

  if (prop === 'katana' && (pose === 'idle' || pose === 'working' || pose === 'walk1' || pose === 'walk2' || pose === 'alert')) {
    // Angled outward-right away from the face/eyes so blade never crosses the head!
    ctx.save();
    ctx.translate(216, 232);
    ctx.rotate((28 * Math.PI) / 180);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -68);
    ctx.lineTo(8, -78);
    ctx.lineTo(9, 6);
    ctx.closePath();
    strokeAndFill(ctx, '#E2E8F0', 4.4);
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.lineTo(2, -66);
    ctx.strokeStyle = spec.eyeColor;
    ctx.lineWidth = 3;
    ctx.stroke();
    roundRectPath(ctx, -6, 4, 20, 6, 2);
    strokeAndFill(ctx, '#F59E0B', 3.6);
    roundRectPath(ctx, 0, 10, 9, 18, 3);
    strokeAndFill(ctx, '#1E293B', 3.8);
    ctx.restore();
  } else if (prop === 'orb' && (pose === 'idle' || pose === 'working' || pose === 'happy' || pose === 'thinking')) {
    ctx.save();
    ctx.translate(228, 198);
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    strokeAndFill(ctx, spec.eyeColor, 4.2);
    ctx.beginPath();
    ctx.arc(-4, -4, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
  } else if (prop === 'coffee' && (pose === 'idle' || pose === 'working' || pose === 'thinking')) {
    ctx.save();
    ctx.translate(218, 222);
    roundRectPath(ctx, -11, -12, 22, 24, 5);
    strokeAndFill(ctx, '#FFFFFF', 4.2);
    ctx.fillStyle = spec.suitColor;
    ctx.fillRect(-9, -4, 18, 8);
    // Warm steam curls
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-4, -18); ctx.quadraticCurveTo(-8, -24, -3, -29);
    ctx.moveTo(4, -17); ctx.quadraticCurveTo(8, -23, 3, -28);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBackHairOrHood(ctx, spec) {
  const hair = spec.hairColor;
  const hairDark = shadeHex(hair, -0.24);

  if (spec.headStyle === 'twintail') {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(160 + dir * 68, 128);
      ctx.scale(dir, 1);
      ctx.beginPath();
      ctx.moveTo(-6, -12);
      ctx.bezierCurveTo(28, -6, 38, 42, 20, 78);
      ctx.bezierCurveTo(4, 70, 0, 38, -10, 14);
      ctx.closePath();
      strokeAndFill(ctx, hair, 5.2);
      ctx.restore();
    }
  } else if (spec.headStyle === 'bob' || spec.headStyle === 'kitsune') {
    roundRectPath(ctx, 84, 72, 152, 122, 56);
    strokeAndFill(ctx, hairDark, 5.4);
  } else if (spec.headStyle === 'hood') {
    ctx.beginPath();
    ctx.arc(160, 128, 78, 0, Math.PI * 2);
    strokeAndFill(ctx, shadeHex(spec.suitColor, -0.15), 5.6);
  }
}

function drawHeadAndFace(ctx, spec, pose) {
  const skin = spec.skinTone;
  const skinShadow = shadeHex(skin, -0.10);
  const hair = spec.hairColor;
  const hairHi = shadeHex(hair, 0.30);
  const eyeCol = spec.eyeColor;

  // Ears (skip when mecha ear-pods replace them)
  if (spec.headStyle !== 'mecha') {
    for (const ex of [92, 228]) {
      ctx.beginPath();
      ctx.arc(ex, 142, 13, 0, Math.PI * 2);
      strokeAndFill(ctx, skin, 4.8);
    }
  }

  // Chubby anime chibi head contour
  ctx.beginPath();
  ctx.moveTo(94, 116);
  ctx.bezierCurveTo(94, 62, 226, 62, 226, 116);
  ctx.bezierCurveTo(232, 168, 206, 194, 160, 194);
  ctx.bezierCurveTo(114, 194, 88, 168, 94, 116);
  ctx.closePath();
  strokeAndFill(ctx, skin, 5.4);

  // Subtle forehead/cheek cel-shadow
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.ellipse(160, 86, 68, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Re-stroke head contour cleanly
  ctx.beginPath();
  ctx.moveTo(94, 116);
  ctx.bezierCurveTo(94, 62, 226, 62, 226, 116);
  ctx.bezierCurveTo(232, 168, 206, 194, 160, 194);
  ctx.bezierCurveTo(114, 194, 88, 168, 94, 116);
  ctx.closePath();
  strokeAndFill(ctx, null, 5.4);

  // Soft anime cheek blush
  const strongBlush = pose === 'shy' || pose === 'happy';
  ctx.fillStyle = strongBlush ? 'rgba(244, 63, 94, 0.46)' : 'rgba(251, 113, 133, 0.28)';
  ctx.beginPath();
  ctx.ellipse(115, 160, strongBlush ? 13 : 10, 5.5, 0, 0, Math.PI * 2);
  ctx.ellipse(205, 160, strongBlush ? 13 : 10, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const isClosedHappy = pose === 'happy' || pose === 'shy';
  const isSleep = pose === 'sleep';
  const isAlert = pose === 'alert';

  if (spec.eyeStyle === 'visor') {
    ctx.beginPath();
    ctx.moveTo(105, 128);
    ctx.lineTo(146, 128);
    ctx.lineTo(160, 134);
    ctx.lineTo(174, 128);
    ctx.lineTo(215, 128);
    ctx.lineTo(211, 154);
    ctx.lineTo(174, 158);
    ctx.lineTo(160, 152);
    ctx.lineTo(146, 158);
    ctx.lineTo(109, 154);
    ctx.closePath();
    strokeAndFill(ctx, '#0F172A', 4.6);

    const visorCol = isAlert ? '#FB7185' : eyeCol;
    ctx.strokeStyle = visorCol;
    ctx.lineWidth = 4.0;
    ctx.lineCap = 'round';

    if (isSleep) {
      ctx.beginPath();
      ctx.moveTo(120, 143); ctx.lineTo(146, 143);
      ctx.moveTo(174, 143); ctx.lineTo(200, 143);
      ctx.stroke();
    } else if (isClosedHappy) {
      ctx.beginPath();
      ctx.moveTo(120, 147); ctx.quadraticCurveTo(133, 134, 146, 147);
      ctx.moveTo(174, 147); ctx.quadraticCurveTo(187, 134, 200, 147);
      ctx.stroke();
    } else {
      ctx.fillStyle = visorCol;
      ctx.beginPath();
      ctx.moveTo(116, 135); ctx.lineTo(147, 137); ctx.lineTo(145, 150); ctx.lineTo(118, 148); ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(204, 135); ctx.lineTo(173, 137); ctx.lineTo(175, 150); ctx.lineTo(202, 148); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(121, 137, 9, 3.5);
      ctx.fillRect(178, 137, 9, 3.5);
    }
  } else if (isSleep) {
    for (const ex of [130, 190]) {
      ctx.beginPath();
      ctx.moveTo(ex - 14, 144);
      ctx.quadraticCurveTo(ex, 152, ex + 14, 144);
      ctx.lineWidth = 4.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  } else if (isClosedHappy) {
    for (const ex of [130, 190]) {
      ctx.beginPath();
      ctx.moveTo(ex - 14, 148);
      ctx.quadraticCurveTo(ex, 130, ex + 14, 148);
      ctx.lineWidth = 5.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  } else {
    const lookX = pose === 'thinking' ? -3 : pose === 'peek' ? 4 : 0;
    const lookY = pose === 'thinking' ? -3 : 0;
    for (const ex of [130, 190]) {
      ctx.beginPath();
      ctx.ellipse(ex, 143, 15, isAlert ? 18 : 16, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#FFFFFF', 4.2);

      const ix = ex + lookX;
      const iy = 144 + lookY;
      ctx.beginPath();
      ctx.ellipse(ix, iy, isAlert ? 8.5 : 11, isAlert ? 9.5 : 12.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = eyeCol;
      ctx.fill();

      // Rich lower iris glow
      ctx.beginPath();
      ctx.arc(ix, iy + 5, 6.2, 0, Math.PI);
      ctx.fillStyle = shadeHex(eyeCol, 0.42);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ix, iy - 1, isAlert ? 4.5 : 6.0, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();

      if (spec.eyeStyle === 'starry') {
        drawStarSparkle(ctx, ix + 3, iy - 3, 6.5, 2.5, '#FFFFFF');
      } else {
        ctx.beginPath();
        ctx.arc(ix - 4, iy - 5, 4.2, 0, Math.PI * 2);
        ctx.arc(ix + 4, iy + 4, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }

      ctx.beginPath();
      ctx.moveTo(ex - 16, 134);
      ctx.quadraticCurveTo(ex, 123, ex + 16, 134);
      ctx.lineWidth = spec.eyeStyle === 'focused' ? 6.5 : 5.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    if (spec.eyeStyle === 'glasses') {
      roundRectPath(ctx, 108, 127, 42, 31, 8);
      strokeAndFill(ctx, 'rgba(255,255,255,0.16)', 3.8);
      roundRectPath(ctx, 170, 127, 42, 31, 8);
      strokeAndFill(ctx, 'rgba(255,255,255,0.16)', 3.8);
      ctx.beginPath();
      ctx.moveTo(150, 140);
      ctx.lineTo(170, 140);
      ctx.lineWidth = 3.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  // Eyebrows
  if (!(spec.headStyle === 'mecha' && spec.eyeStyle === 'visor')) {
    for (const [bx, dir] of [[130, -1], [190, 1]]) {
      ctx.beginPath();
      if (isAlert) {
        ctx.moveTo(bx - dir * 12, 115);
        ctx.lineTo(bx + dir * 12, 121);
      } else if (pose === 'shy') {
        ctx.moveTo(bx - dir * 12, 122);
        ctx.lineTo(bx + dir * 12, 116);
      } else {
        ctx.moveTo(bx - 11, 119);
        ctx.quadraticCurveTo(bx, 115, bx + 11, 119);
      }
      ctx.lineWidth = 4.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  // Mouth (respects spec.mouthStyle on calm poses, adapts expressively on happy/alert/sleep)
  const mStyle = spec.mouthStyle || 'smile';
  ctx.beginPath();
  if (pose === 'happy' || (pose !== 'alert' && pose !== 'sleep' && pose !== 'peek' && mStyle === 'grin')) {
    ctx.moveTo(148, 166);
    ctx.lineTo(172, 166);
    ctx.quadraticCurveTo(160, 184, 148, 166);
    strokeAndFill(ctx, '#FB7185', 3.8);
  } else if (pose === 'alert' || pose === 'peek' || pose === 'sleep') {
    ctx.arc(160, 171, pose === 'alert' ? 6.5 : 4.2, 0, Math.PI * 2);
    strokeAndFill(ctx, '#FB7185', 3.8);
  } else if (pose === 'shy' || mStyle === 'cat') {
    ctx.moveTo(150, 169);
    ctx.quadraticCurveTo(155, 175, 160, 169);
    ctx.quadraticCurveTo(165, 175, 170, 169);
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else if (mStyle === 'smirk') {
    ctx.moveTo(150, 172);
    ctx.quadraticCurveTo(162, 173, 171, 166);
    ctx.lineWidth = 4.0;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else if (mStyle === 'calm') {
    ctx.moveTo(153, 171);
    ctx.lineTo(167, 171);
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    ctx.moveTo(151, 169);
    ctx.quadraticCurveTo(160, 176, 169, 169);
    ctx.lineWidth = 4.0;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // Front Bangs / Helmet / Ears
  if (spec.headStyle === 'mecha') {
    const armorMain = spec.suitColor || '#E2E8F0';
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(160 + dir * 68, 140);
      ctx.scale(dir, 1);
      ctx.beginPath();
      ctx.moveTo(-8, -28);
      ctx.lineTo(14, -20);
      ctx.lineTo(16, 18);
      ctx.lineTo(-4, 34);
      ctx.lineTo(-14, 24);
      ctx.closePath();
      strokeAndFill(ctx, hair, 4.8);
      ctx.fillStyle = eyeCol;
      ctx.fillRect(2, -8, 6, 18);
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(-2, 34);
      ctx.lineTo(-24, 44);
      ctx.lineTo(-20, 20);
      ctx.closePath();
      strokeAndFill(ctx, armorMain, 4.4);
      ctx.restore();
    }

    roundRectPath(ctx, 150, 181, 20, 12, 4);
    strokeAndFill(ctx, '#EF4444', 3.8);

    ctx.beginPath();
    ctx.moveTo(86, 118);
    ctx.bezierCurveTo(86, 50, 234, 50, 234, 118);
    ctx.lineTo(212, 108);
    ctx.lineTo(160, 120);
    ctx.lineTo(108, 108);
    ctx.closePath();
    strokeAndFill(ctx, hair, 5.4);

    ctx.beginPath();
    ctx.moveTo(144, 58);
    ctx.lineTo(176, 58);
    ctx.lineTo(172, 92);
    ctx.lineTo(148, 92);
    ctx.closePath();
    strokeAndFill(ctx, armorMain, 4.4);

    ctx.beginPath();
    ctx.moveTo(160, 94);
    ctx.lineTo(88, 44);
    ctx.lineTo(106, 38);
    ctx.lineTo(160, 75);
    ctx.lineTo(214, 38);
    ctx.lineTo(232, 44);
    ctx.closePath();
    strokeAndFill(ctx, '#FACC15', 4.8);

    roundRectPath(ctx, 151, 72, 18, 22, 4);
    strokeAndFill(ctx, eyeCol, 4.0);
  } else if (spec.headStyle === 'hood') {
    ctx.beginPath();
    ctx.moveTo(86, 140);
    ctx.bezierCurveTo(80, 48, 240, 48, 234, 140);
    ctx.quadraticCurveTo(220, 94, 160, 92);
    ctx.quadraticCurveTo(100, 94, 86, 140);
    ctx.closePath();
    strokeAndFill(ctx, spec.suitColor, 5.4);

    // Cute frog/bear hood ears when wearing onesie!
    if (spec.outfitStyle === 'onesie') {
      for (const ex of [112, 208]) {
        ctx.beginPath();
        ctx.arc(ex, 62, 18, 0, Math.PI * 2);
        strokeAndFill(ctx, spec.suitColor, 5.0);
        ctx.beginPath();
        ctx.arc(ex, 62, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#FEF9C3';
        ctx.fill();
      }
    }

    ctx.beginPath();
    ctx.moveTo(112, 96);
    ctx.lineTo(132, 122);
    ctx.lineTo(154, 102);
    ctx.lineTo(174, 124);
    ctx.lineTo(206, 96);
    ctx.closePath();
    strokeAndFill(ctx, hair, 4.4);
  } else {
    // Layered Anime Hair Cap + Spiky Bangs + Angel-Ring Gloss
    ctx.beginPath();
    ctx.moveTo(88, 128);
    ctx.bezierCurveTo(84, 52, 236, 52, 232, 128);
    ctx.lineTo(216, 108);
    ctx.lineTo(198, 130);
    ctx.lineTo(182, 104);
    ctx.lineTo(162, 132);
    ctx.lineTo(142, 104);
    ctx.lineTo(122, 128);
    ctx.lineTo(104, 108);
    ctx.closePath();
    strokeAndFill(ctx, hair, 5.4);

    ctx.beginPath();
    ctx.arc(160, 98, 42, 1.18 * Math.PI, 1.82 * Math.PI);
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = hairHi;
    ctx.stroke();

    if (spec.headStyle === 'spiky') {
      ctx.beginPath();
      ctx.moveTo(152, 66);
      ctx.quadraticCurveTo(168, 34, 192, 48);
      ctx.quadraticCurveTo(174, 58, 170, 68);
      ctx.closePath();
      strokeAndFill(ctx, hair, 4.8);
    }

    if (spec.headStyle === 'twintail' || spec.headStyle === 'kitsune') {
      const isKitsune = spec.headStyle === 'kitsune';
      const earFill = isKitsune ? hair : '#1E293B';
      const innerFill = isKitsune ? '#FDA4AF' : eyeCol;
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(160 + dir * 48, 72);
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.moveTo(-18, 12);
        ctx.lineTo(isKitsune ? 12 : 8, isKitsune ? -38 : -32);
        ctx.lineTo(24, 18);
        ctx.closePath();
        strokeAndFill(ctx, earFill, 5.0);
        ctx.beginPath();
        ctx.moveTo(-8, 8);
        ctx.lineTo(isKitsune ? 8 : 6, isKitsune ? -22 : -18);
        ctx.lineTo(14, 12);
        ctx.closePath();
        ctx.fillStyle = innerFill;
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

function drawPoseEmoteGlyph(ctx, spec, pose) {
  if (pose === 'working') {
    ctx.save();
    ctx.translate(242, 74);
    roundRectPath(ctx, -23, -18, 46, 36, 9);
    strokeAndFill(ctx, '#0F172A', 4.2);
    roundRectPath(ctx, -19.5, -14.5, 39, 29, 6.5);
    strokeAndFill(ctx, null, 1.8, spec.eyeColor);
    ctx.font = '900 18px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = spec.eyeColor;
    ctx.fillText('>_', 0, 1);
    ctx.restore();
  } else if (pose === 'thinking') {
    ctx.save();
    ctx.translate(242, 74);
    roundRectPath(ctx, -20, -24, 40, 48, 12);
    strokeAndFill(ctx, '#0F172A', 4.2);
    roundRectPath(ctx, -16.5, -20.5, 33, 41, 9);
    strokeAndFill(ctx, null, 1.8, spec.eyeColor);
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = spec.eyeColor;
    ctx.fillText('?', 0, 1);
    ctx.restore();
  } else if (pose === 'alert') {
    ctx.save();
    ctx.translate(244, 72);
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(24, 18);
    ctx.lineTo(-24, 18);
    ctx.closePath();
    strokeAndFill(ctx, '#EF4444', 4.6);
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('!', 0, 5);
    ctx.restore();
  } else if (pose === 'happy') {
    drawStarSparkle(ctx, 84, 74, 14, 5, '#FACC15');
    drawStarSparkle(ctx, 240, 68, 16, 6, spec.eyeColor);
  } else if (pose === 'sleep') {
    ctx.save();
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#7DD3FC';
    ctx.strokeText('Z', 226, 92);
    ctx.fillText('Z', 226, 92);
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.strokeText('z', 246, 72);
    ctx.fillText('z', 246, 72);
    ctx.restore();
  } else if (pose === 'butt') {
    drawStarSparkle(ctx, 242, 92, 13, 5, '#F472B6');
  }
}

export function renderProceduralPoseCanvas(specInput, pose = 'idle') {
  const spec = normalizeModularSpec(specInput);

  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, SIZE, SIZE);

  let bodyDy = 0;
  let bodyTilt = 0;
  if (pose === 'walk1') { bodyDy = -6; bodyTilt = 4.2; }
  else if (pose === 'walk2') { bodyDy = -4; bodyTilt = -4.2; }
  else if (pose === 'happy') { bodyDy = -16; bodyTilt = -2.5; }
  else if (pose === 'peek') { bodyTilt = 5.5; }
  else if (pose === 'butt') { bodyDy = -5; bodyTilt = 6.5; }
  else if (pose === 'shy') { bodyTilt = -3.2; }
  else if (pose === 'sleep') { bodyDy = 8; }

  ctx.save();
  ctx.translate(160, 298 + bodyDy);
  if (bodyTilt !== 0) ctx.rotate((bodyTilt * Math.PI) / 180);
  ctx.translate(-160, -298);

  drawBackHairOrHood(ctx, spec);
  drawTail(ctx, spec, pose);
  drawLegs(ctx, spec, pose);
  drawTorso(ctx, spec);
  drawHeadAndFace(ctx, spec, pose);
  drawArmsAndProps(ctx, spec, pose);
  ctx.restore();

  drawPoseEmoteGlyph(ctx, spec, pose);

  const px = ctx.getImageData(0, 0, SIZE, SIZE).data;
  let topY = 48;
  for (let y = 0; y < SIZE; y++) {
    let hit = false;
    for (let x = 60; x < 260; x++) {
      if (px[(y * SIZE + x) * 4 + 3] > 96) { topY = y; hit = true; break; }
    }
    if (hit) break;
  }
  const socket = [0.5, Number(Math.max(0.04, Math.min(0.35, (topY + 6) / SIZE)).toFixed(3))];

  return { canvas: c, socket };
}

// Fast in-memory LRU thumbnail cache for visual part cards (zero text-only guessing!)
const _partThumbCache = new Map();

export function renderAvatarThumbDataUrl(specInput, cropMode = 'full', outPx = 84) {
  const baseSpec = normalizeModularSpec(specInput);
  // For 'body' outfit thumbnails, strip weapons/tails so garments read cleanly from neck to boots!
  const spec = cropMode === 'body'
    ? { ...baseSpec, gearProp: 'none', archetype: 'cyber-hoodie', headStyle: 'spiky' }
    : baseSpec;
  const key = `${cropMode}|${outPx}|${spec.outfitStyle}|${spec.headStyle}|${spec.eyeStyle}|${spec.mouthStyle}|${spec.gearProp}|${spec.suitColor}|${spec.hairColor}|${spec.eyeColor}|${spec.skinTone}`;
  if (_partThumbCache.has(key)) return _partThumbCache.get(key);

  const { canvas } = renderProceduralPoseCanvas(spec, 'idle');
  const out = document.createElement('canvas');
  out.width = outPx;
  out.height = outPx;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Smart crop rectangles inside 320x320 space so each category highlights the exact part cleanly!
  let sx = 14;
  let sy = 14;
  let sw = 292;
  let sh = 292;
  if (cropMode === 'head') {
    sx = 54; sy = 22; sw = 212; sh = 212;
  } else if (cropMode === 'face') {
    sx = 76; sy = 76; sw = 168; sh = 168;
  } else if (cropMode === 'body') {
    // Clean collar-down mannequin bust (zero severed eyes, zero blocking weapons!)
    sx = 82; sy = 180; sw = 156; sh = 134;
  } else if (cropMode === 'prop') {
    sx = 62; sy = 122; sw = 230; sh = 192;
  }
  ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, outPx, outPx);

  let url = '';
  try {
    const w = out.toDataURL('image/webp', 0.88);
    if (w && w.startsWith('data:image/webp')) url = w;
  } catch {}
  if (!url) url = out.toDataURL('image/png');

  if (_partThumbCache.size > 180) {
    const firstKey = _partThumbCache.keys().next().value;
    _partThumbCache.delete(firstKey);
  }
  _partThumbCache.set(key, url);
  return url;
}

export function buildProceduralChibiBundle({ id, name, catchphrase, spec }) {
  const cleanSpec = normalizeModularSpec(spec);
  const frames = {};
  const sockets = {};
  const strip = document.createElement('canvas');
  strip.width = SHEET_CELL * PET_STATES.length;
  strip.height = SHEET_CELL;
  const sctx = strip.getContext('2d');
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';

  let idleCanvas = null;
  for (let i = 0; i < PET_STATES.length; i++) {
    const pose = PET_STATES[i];
    const { canvas, socket } = renderProceduralPoseCanvas(cleanSpec, pose);
    if (pose === 'idle') idleCanvas = canvas;
    frames[pose] = canvas.toDataURL('image/png');
    sockets[pose] = socket;
    sctx.drawImage(canvas, 0, 0, SIZE, SIZE, i * SHEET_CELL, 0, SHEET_CELL, SHEET_CELL);
  }

  const thumb = document.createElement('canvas');
  thumb.width = 128;
  thumb.height = 128;
  const tctx = thumb.getContext('2d');
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(idleCanvas, 0, 0, 128, 128);

  const toFastUrl = (cv) => {
    try {
      const w = cv.toDataURL('image/webp', 0.92);
      if (w && w.startsWith('data:image/webp')) return w;
    } catch {}
    return cv.toDataURL('image/png');
  };

  const preset = AVATAR_PRESETS.find((p) => p.headStyle === cleanSpec.headStyle && p.outfitStyle === cleanSpec.outfitStyle) || AVATAR_PRESETS[0];
  return {
    id: id || undefined,
    name: String(name || '').trim() || preset.nameVi,
    subtitle: `${preset.nameVi} · Tự thiết kế`,
    accent: /^#[0-9a-fA-F]{6}$/.test(cleanSpec.eyeColor || '') ? cleanSpec.eyeColor.toUpperCase() : '#38BDF8',
    catchphrase: String(catchphrase || '').trim().slice(0, 80),
    thumbDataUrl: toFastUrl(thumb),
    sheetDataUrl: toFastUrl(strip),
    frames,
    sockets,
    modularSpec: {
      archetype: cleanSpec.archetype || 'cyber-hoodie',
      outfitStyle: cleanSpec.outfitStyle,
      headStyle: cleanSpec.headStyle,
      eyeStyle: cleanSpec.eyeStyle,
      mouthStyle: cleanSpec.mouthStyle,
      gearProp: cleanSpec.gearProp,
      suitColor: cleanSpec.suitColor,
      hairColor: cleanSpec.hairColor,
      eyeColor: cleanSpec.eyeColor,
      skinTone: cleanSpec.skinTone
    }
  };
}
