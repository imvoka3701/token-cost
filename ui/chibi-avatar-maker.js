// Procedural 12-Pose Articulated Cel-Shaded Chibi Avatar Maker (320x320 True RGBA)
// Zero external dependencies, zero background cutout artifacts, genuine per-pose kinematics across all 12 AI states.

import { PET_STATES } from './pet-sprites.js';

const SIZE = 320;
const SHEET_CELL = 224;
const INK = '#141926';

export const AVATAR_ARCHETYPES = [
  {
    id: 'cyber-hoodie',
    nameVi: 'Coder Áo Hoodie',
    nameEn: 'Tech Hoodie Coder',
    headStyle: 'spiky',
    eyeStyle: 'anime',
    gearProp: 'keyboard',
    suitColor: '#2563EB',
    hairColor: '#1E293B',
    eyeColor: '#38BDF8',
    skinTone: '#FFE4D6'
  },
  {
    id: 'mecha-unit',
    nameVi: 'Cơ Giáp Aegis SD',
    nameEn: 'Aegis SD Mecha',
    headStyle: 'mecha',
    eyeStyle: 'visor',
    gearProp: 'katana',
    suitColor: '#E2E8F0',
    hairColor: '#334155',
    eyeColor: '#10B981',
    skinTone: '#F1F5F9'
  },
  {
    id: 'neko-hacker',
    nameVi: 'Neko Netrunner',
    nameEn: 'Neko Netrunner',
    headStyle: 'twintail',
    eyeStyle: 'starry',
    gearProp: 'orb',
    suitColor: '#7C3AED',
    hairColor: '#F472B6',
    eyeColor: '#22D3EE',
    skinTone: '#FFE6DC'
  },
  {
    id: 'kitsune-sage',
    nameVi: 'Hồ Ly Tinh Anh',
    nameEn: 'Astral Kitsune',
    headStyle: 'bob',
    eyeStyle: 'focused',
    gearProp: 'coffee',
    suitColor: '#DC2626',
    hairColor: '#F8FAFC',
    eyeColor: '#F59E0B',
    skinTone: '#FFE4D6'
  }
];

export const AVATAR_HEAD_STYLES = [
  { id: 'spiky',    nameVi: 'Tóc Anime Rối',   nameEn: 'Anime Messy' },
  { id: 'bob',      nameVi: 'Tóc Bob Layer',   nameEn: 'Layered Bob' },
  { id: 'twintail', nameVi: 'Tai Mèo Cyber',   nameEn: 'Cyber Neko' },
  { id: 'hood',     nameVi: 'Trùm Mũ Tech',    nameEn: 'Tech Hood' },
  { id: 'mecha',    nameVi: 'Giáp V-Fin SD',   nameEn: 'Mecha V-Fin' }
];

export const AVATAR_EYE_STYLES = [
  { id: 'anime',   nameVi: 'Mắt Anime Sáng', nameEn: 'Bright Anime' },
  { id: 'visor',   nameVi: 'Kính LED Cyber', nameEn: 'Cyber Visor' },
  { id: 'focused', nameVi: 'Điềm Tĩnh Sắc',  nameEn: 'Sharp Focus' },
  { id: 'starry',  nameVi: 'Mắt Quang Tinh', nameEn: 'Starlight' },
  { id: 'glasses', nameVi: 'Kính Gọng Dev',  nameEn: 'Dev Frames' }
];

export const AVATAR_GEAR_PROPS = [
  { id: 'keyboard', nameVi: 'Phím Cơ Holo',   nameEn: 'Holo Mech Key' },
  { id: 'katana',   nameVi: 'Kiếm Quang Code',nameEn: 'Code Katana' },
  { id: 'orb',      nameVi: 'Lõi Lượng Tử',   nameEn: 'Quantum Core' },
  { id: 'coffee',   nameVi: 'Ly Espresso',    nameEn: 'Dark Espresso' },
  { id: 'none',     nameVi: 'Tối Giản',       nameEn: 'Clean Hands' }
];

export const AVATAR_COLOR_PRESETS = [
  { nameVi: 'Midnight Cyan',   suitColor: '#1E293B', hairColor: '#0F172A', eyeColor: '#38BDF8', skinTone: '#FFE4D6', accent: '#38BDF8' },
  { nameVi: 'Edgerunner',      suitColor: '#FACC15', hairColor: '#E2E8F0', eyeColor: '#22D3EE', skinTone: '#FFE4D6', accent: '#FACC15' },
  { nameVi: 'Unit-01 Violet',  suitColor: '#6D28D9', hairColor: '#1E1B4B', eyeColor: '#34D399', skinTone: '#F8FAFC', accent: '#A855F7' },
  { nameVi: 'Crimson Ronin',   suitColor: '#B91C1C', hairColor: '#F1F5F9', eyeColor: '#F59E0B', skinTone: '#FFE4D6', accent: '#EF4444' },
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
  const isNeko = spec.archetype === 'neko-hacker' || spec.headStyle === 'twintail';
  const isKitsune = spec.archetype === 'kitsune-sage';
  if (!isNeko && !isKitsune) return;

  const wag = pose === 'walk1' ? 14 : pose === 'walk2' ? -10 : pose === 'happy' ? 18 : pose === 'butt' ? -18 : 0;
  ctx.save();
  ctx.translate(188, 252);
  ctx.rotate((wag * Math.PI) / 180);

  if (isKitsune) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(42, -8, 68, -48, 52, -78);
    ctx.bezierCurveTo(32, -82, 4, -52, -4, -14);
    ctx.closePath();
    strokeAndFill(ctx, spec.hairColor, 5.2);
    // White kitsune tail tip
    ctx.beginPath();
    ctx.moveTo(32, -56);
    ctx.bezierCurveTo(50, -64, 58, -72, 52, -78);
    ctx.bezierCurveTo(40, -80, 26, -68, 24, -56);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(44, 6, 58, -36, 42, -56);
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 7.5;
    ctx.strokeStyle = spec.hairColor;
    ctx.stroke();
  }
  ctx.restore();
}

function drawLegs(ctx, spec, pose) {
  const bootDark = '#1E293B';
  const pantsCol = shadeHex(spec.suitColor, -0.42);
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

    // Leg upper
    roundRectPath(ctx, -12, -4, 24, 32, 10);
    strokeAndFill(ctx, pantsCol, 5.0);

    // High-top sneaker / mecha boot
    roundRectPath(ctx, -14, 18, 28, 19, 9);
    strokeAndFill(ctx, bootDark, 5.0);

    // Crisp white sneaker sole + accent tongue stripe
    roundRectPath(ctx, -14, 30, 28, 7, 3.5);
    strokeAndFill(ctx, soleCol, 3.8);

    ctx.fillStyle = spec.eyeColor;
    ctx.fillRect(-5, 20, 10, 4);
    ctx.restore();
  }
}

function drawTorso(ctx, spec) {
  const suitBase = spec.suitColor;
  const suitShadow = shadeHex(suitBase, -0.22);
  const suitHi = shadeHex(suitBase, 0.24);
  const isMecha = spec.archetype === 'mecha-unit' || spec.headStyle === 'mecha';

  // Oversized chibi A-line hoodie / armor torso
  ctx.beginPath();
  ctx.moveTo(122, 188);
  ctx.quadraticCurveTo(160, 180, 198, 188);
  ctx.lineTo(208, 262);
  ctx.quadraticCurveTo(160, 272, 112, 262);
  ctx.closePath();
  strokeAndFill(ctx, suitBase, 5.4);

  // Right-side cel shadow slice
  ctx.save();
  ctx.clip();
  ctx.fillStyle = suitShadow;
  ctx.fillRect(174, 180, 44, 100);
  // Kangaroo pocket or chest armor core
  if (isMecha) {
    // Chest vent plates + glowing core
    roundRectPath(ctx, 132, 206, 56, 34, 8);
    strokeAndFill(ctx, '#1E293B', 4.2);
    ctx.beginPath();
    ctx.arc(160, 223, 10, 0, Math.PI * 2);
    ctx.fillStyle = spec.eyeColor;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(157, 220, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  } else {
    // Hoodie center zip/seam + kangaroo pocket + glowing aglet drawstrings
    ctx.beginPath();
    ctx.moveTo(134, 236);
    ctx.lineTo(186, 236);
    ctx.lineTo(192, 258);
    ctx.lineTo(128, 258);
    ctx.closePath();
    strokeAndFill(ctx, suitShadow, 3.8);

    // Collar trim
    ctx.beginPath();
    ctx.arc(160, 192, 22, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.strokeStyle = suitHi;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Glowing cyber aglet drawstrings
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

  // Re-stroke torso outer ink cleanly
  ctx.beginPath();
  ctx.moveTo(122, 188);
  ctx.quadraticCurveTo(160, 180, 198, 188);
  ctx.lineTo(208, 262);
  ctx.quadraticCurveTo(160, 272, 112, 262);
  ctx.closePath();
  strokeAndFill(ctx, null, 5.4);
}

function drawArm(ctx, x, y, rotDeg, suitColor, skinTone) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rotDeg * Math.PI) / 180);

  // Sleeve
  roundRectPath(ctx, -11, -6, 22, 42, 10);
  strokeAndFill(ctx, suitColor, 4.8);

  // Chubby chibi hand
  ctx.beginPath();
  ctx.arc(0, 38, 9.5, 0, Math.PI * 2);
  strokeAndFill(ctx, skinTone, 4.4);
  ctx.restore();
}

function drawArmsAndProps(ctx, spec, pose) {
  const suit = spec.suitColor;
  const skin = spec.skinTone;
  const prop = spec.gearProp || 'keyboard';

  let lRot = 22;
  let rRot = -22;
  let ly = 198;
  let ry = 198;

  if (pose === 'walk1') { lRot = -28; rRot = 30; }
  else if (pose === 'walk2') { lRot = 30; rRot = -28; }
  else if (pose === 'happy') { lRot = 142; rRot = -142; ly = 194; ry = 194; }
  else if (pose === 'alert') { lRot = 118; rRot = -118; }
  else if (pose === 'thinking') { lRot = 18; rRot = -128; }
  else if (pose === 'peek') { lRot = 16; rRot = -112; }
  else if (pose === 'shy') { lRot = 24; rRot = -146; }
  else if (pose === 'typing') { lRot = -34; rRot = 34; ly = 204; ry = 204; }
  else if (pose === 'working') { lRot = 26; rRot = -26; ly = 198; ry = 198; }
  else if (pose === 'butt') { lRot = 58; rRot = -68; }
  else if (pose === 'sleep') { lRot = 12; rRot = -12; ly = 208; ry = 208; }

  drawArm(ctx, 118, ly, lRot, suit, skin);
  drawArm(ctx, 202, ry, rRot, suit, skin);

  // State-specific or equipped signature props
  if (pose === 'typing' || (prop === 'keyboard' && (pose === 'idle' || pose === 'working'))) {
    // Glowing angled holographic mechanical keyboard in front!
    ctx.save();
    ctx.translate(160, pose === 'typing' ? 248 : 254);
    roundRectPath(ctx, -56, -10, 112, 22, 7);
    strokeAndFill(ctx, '#0F172A', 4.4);
    ctx.strokeStyle = spec.eyeColor;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(-49, -5, 98, 12);
    for (let kx = -42; kx <= 36; kx += 13) {
      ctx.fillStyle = kx % 26 === 0 ? spec.eyeColor : '#94A3B8';
      ctx.fillRect(kx, -2.5, 8, 3.5);
      ctx.fillRect(kx + 2, 2.5, 8, 3.5);
    }
    ctx.restore();
    return;
  }

  if (pose === 'peek') {
    // High-tech cyan scanner lens held up!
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
    ctx.save();
    ctx.translate(220, 220);
    ctx.rotate((-32 * Math.PI) / 180);
    // Blade
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -68);
    ctx.lineTo(8, -78);
    ctx.lineTo(9, 6);
    ctx.closePath();
    strokeAndFill(ctx, '#E2E8F0', 4.4);
    // Glowing plasma edge
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.lineTo(2, -66);
    ctx.strokeStyle = spec.eyeColor;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Hilt & tsuba
    roundRectPath(ctx, -6, 4, 20, 6, 2);
    strokeAndFill(ctx, '#F59E0B', 3.6);
    roundRectPath(ctx, 0, 10, 9, 20, 3);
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
    ctx.restore();
  }
}

function drawBackHairOrHood(ctx, spec) {
  const hair = spec.hairColor;
  const hairDark = shadeHex(hair, -0.24);

  if (spec.headStyle === 'twintail') {
    // Twin dynamic side tails behind shoulders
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
  } else if (spec.headStyle === 'bob') {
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
  const hairHi = shadeHex(hair, 0.28);
  const eyeCol = spec.eyeColor;

  // Ears
  for (const ex of [92, 228]) {
    ctx.beginPath();
    ctx.arc(ex, 142, 13, 0, Math.PI * 2);
    strokeAndFill(ctx, skin, 4.8);
  }

  // Chubby anime chibi head shape (wide soft lower cheeks)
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

  // Re-stroke head contour
  ctx.beginPath();
  ctx.moveTo(94, 116);
  ctx.bezierCurveTo(94, 62, 226, 62, 226, 116);
  ctx.bezierCurveTo(232, 168, 206, 194, 160, 194);
  ctx.bezierCurveTo(114, 194, 88, 168, 94, 116);
  ctx.closePath();
  strokeAndFill(ctx, null, 5.4);

  // Cheek blush strokes
  const strongBlush = pose === 'shy' || pose === 'happy';
  ctx.fillStyle = strongBlush ? 'rgba(244, 63, 94, 0.45)' : 'rgba(251, 113, 133, 0.26)';
  ctx.beginPath();
  ctx.ellipse(115, 160, strongBlush ? 13 : 10, 5.5, 0, 0, Math.PI * 2);
  ctx.ellipse(205, 160, strongBlush ? 13 : 10, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes & Visors
  const isClosedHappy = pose === 'happy' || pose === 'shy';
  const isSleep = pose === 'sleep';
  const isAlert = pose === 'alert';

  if (spec.eyeStyle === 'visor') {
    // Angled V-Notch SD Cyber / Mecha Tactical Visor!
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
      // Sharp angled dual optical glow lenses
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
      // Sclera
      ctx.beginPath();
      ctx.ellipse(ex, 143, 15, isAlert ? 18 : 16, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#FFFFFF', 4.2);

      // Iris
      const ix = ex + lookX;
      const iy = 144 + lookY;
      ctx.beginPath();
      ctx.ellipse(ix, iy, isAlert ? 8.5 : 11, isAlert ? 9.5 : 12.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = eyeCol;
      ctx.fill();

      // Deep upper pupil crescent
      ctx.beginPath();
      ctx.arc(ix, iy - 1, isAlert ? 4.5 : 6.2, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();

      // Starlight or crisp anime specular highlights
      if (spec.eyeStyle === 'starry') {
        drawStarSparkle(ctx, ix + 3, iy - 3, 6.5, 2.5, '#FFFFFF');
      } else {
        ctx.beginPath();
        ctx.arc(ix - 4, iy - 5, 4.2, 0, Math.PI * 2);
        ctx.arc(ix + 4, iy + 4, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }

      // Upper heavy anime eyelash
      ctx.beginPath();
      ctx.moveTo(ex - 16, 134);
      ctx.quadraticCurveTo(ex, 123, ex + 16, 134);
      ctx.lineWidth = spec.eyeStyle === 'focused' ? 6.5 : 5.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    if (spec.eyeStyle === 'glasses') {
      roundRectPath(ctx, 108, 127, 42, 31, 8);
      strokeAndFill(ctx, 'rgba(255,255,255,0.14)', 3.8);
      roundRectPath(ctx, 170, 127, 42, 31, 8);
      strokeAndFill(ctx, 'rgba(255,255,255,0.14)', 3.8);
      ctx.beginPath();
      ctx.moveTo(150, 140);
      ctx.lineTo(170, 140);
      ctx.lineWidth = 3.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  // Eyebrows (skip when full mecha helmet + visor already frames brow)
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

  // Mouth
  ctx.beginPath();
  if (pose === 'happy') {
    ctx.moveTo(148, 166);
    ctx.lineTo(172, 166);
    ctx.quadraticCurveTo(160, 184, 148, 166);
    strokeAndFill(ctx, '#FB7185', 3.8);
  } else if (pose === 'alert' || pose === 'peek' || pose === 'sleep') {
    ctx.arc(160, 171, pose === 'alert' ? 6.5 : 4.2, 0, Math.PI * 2);
    strokeAndFill(ctx, '#FB7185', 3.8);
  } else if (pose === 'shy' || spec.archetype === 'neko-hacker') {
    // Crisp neko `:3` smile
    ctx.moveTo(150, 169);
    ctx.quadraticCurveTo(155, 175, 160, 169);
    ctx.quadraticCurveTo(165, 175, 170, 169);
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
    // Side SD Gundam Cheek-Guards & Comms Ear-Pods (frames the jaw so it reads like sharp mecha armor!)
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(160 + dir * 68, 140);
      ctx.scale(dir, 1);
      // Outer ear comms pod
      ctx.beginPath();
      ctx.moveTo(-8, -28);
      ctx.lineTo(14, -20);
      ctx.lineTo(16, 18);
      ctx.lineTo(-4, 34);
      ctx.lineTo(-14, 24);
      ctx.closePath();
      strokeAndFill(ctx, hair, 4.8);
      // Glowing cyan comms slit
      ctx.fillStyle = eyeCol;
      ctx.fillRect(2, -8, 6, 18);
      // Angled cheek-vent armor plate hugging face
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(-2, 34);
      ctx.lineTo(-24, 44);
      ctx.lineTo(-20, 20);
      ctx.closePath();
      strokeAndFill(ctx, armorMain, 4.4);
      ctx.restore();
    }

    // Mecha crimson/accent chin guard crest
    roundRectPath(ctx, 150, 181, 20, 12, 4);
    strokeAndFill(ctx, '#EF4444', 3.8);

    // Tactical SD Mecha Helmet Dome + Brow Guard
    ctx.beginPath();
    ctx.moveTo(86, 118);
    ctx.bezierCurveTo(86, 50, 234, 50, 234, 118);
    ctx.lineTo(212, 108);
    ctx.lineTo(160, 120);
    ctx.lineTo(108, 108);
    ctx.closePath();
    strokeAndFill(ctx, hair, 5.4);

    // Helmet upper armor ridge
    ctx.beginPath();
    ctx.moveTo(144, 58);
    ctx.lineTo(176, 58);
    ctx.lineTo(172, 92);
    ctx.lineTo(148, 92);
    ctx.closePath();
    strokeAndFill(ctx, armorMain, 4.4);

    // Iconic Mecha V-Fin Antenna!
    ctx.beginPath();
    ctx.moveTo(160, 94);
    ctx.lineTo(88, 44);
    ctx.lineTo(106, 38);
    ctx.lineTo(160, 75);
    ctx.lineTo(214, 38);
    ctx.lineTo(232, 44);
    ctx.closePath();
    strokeAndFill(ctx, '#FACC15', 4.8);

    // Forehead sensor gem
    roundRectPath(ctx, 151, 72, 18, 22, 4);
    strokeAndFill(ctx, eyeCol, 4.0);
  } else if (spec.headStyle === 'hood') {
    // Oversized Techwear Hood framing bangs
    ctx.beginPath();
    ctx.moveTo(86, 140);
    ctx.bezierCurveTo(80, 48, 240, 48, 234, 140);
    ctx.quadraticCurveTo(220, 94, 160, 92);
    ctx.quadraticCurveTo(100, 94, 86, 140);
    ctx.closePath();
    strokeAndFill(ctx, spec.suitColor, 5.4);

    // Inner bangs peeking under hood
    ctx.beginPath();
    ctx.moveTo(112, 96);
    ctx.lineTo(132, 122);
    ctx.lineTo(154, 102);
    ctx.lineTo(174, 124);
    ctx.lineTo(206, 96);
    ctx.closePath();
    strokeAndFill(ctx, hair, 4.4);
  } else {
    // Layered Anime Hair Cap + Spiky Bangs + Halo Highlight Band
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

    // Anime hair angel-ring gloss highlight
    ctx.beginPath();
    ctx.arc(160, 98, 42, 1.18 * Math.PI, 1.82 * Math.PI);
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = hairHi;
    ctx.stroke();

    // Top ahoge / spiky tuft for 'spiky'
    if (spec.headStyle === 'spiky') {
      ctx.beginPath();
      ctx.moveTo(152, 66);
      ctx.quadraticCurveTo(168, 34, 192, 48);
      ctx.quadraticCurveTo(174, 58, 170, 68);
      ctx.closePath();
      strokeAndFill(ctx, hair, 4.8);
    }

    // Cyber Neko or Kitsune ears on top!
    if (spec.headStyle === 'twintail' || spec.archetype === 'neko-hacker' || spec.archetype === 'kitsune-sage') {
      const earFill = spec.archetype === 'kitsune-sage' ? hair : '#1E293B';
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(160 + dir * 48, 72);
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.moveTo(-18, 12);
        ctx.lineTo(8, -32);
        ctx.lineTo(24, 18);
        ctx.closePath();
        strokeAndFill(ctx, earFill, 5.0);
        // Glowing inner ear triangle
        ctx.beginPath();
        ctx.moveTo(-8, 8);
        ctx.lineTo(6, -18);
        ctx.lineTo(14, 12);
        ctx.closePath();
        ctx.fillStyle = eyeCol;
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

function drawPoseEmoteGlyph(ctx, spec, pose) {
  if (pose === 'working') {
    // Compact crisp dark-inked `>_` terminal badge with luminous inner rim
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
    // Crisp dark-outlined `?` glyph with luminous inner rim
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
  const baseArch = AVATAR_ARCHETYPES.find((a) => a.id === specInput?.archetype) || AVATAR_ARCHETYPES[0];
  const spec = { ...baseArch, ...(specInput || {}) };

  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, SIZE, SIZE);

  // Per-pose whole-body transform around foot anchor (160, 298)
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

  // Measure exact top-of-head crown socket from rendered alpha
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

export function buildProceduralChibiBundle({ id, name, catchphrase, spec }) {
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
    const { canvas, socket } = renderProceduralPoseCanvas(spec, pose);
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

  const arch = AVATAR_ARCHETYPES.find((a) => a.id === spec?.archetype) || AVATAR_ARCHETYPES[0];
  return {
    id: id || undefined,
    name: String(name || '').trim() || arch.nameVi,
    subtitle: `${arch.nameVi} · Studio Modular`,
    accent: /^#[0-9a-fA-F]{6}$/.test(spec?.eyeColor || '') ? spec.eyeColor.toUpperCase() : '#38BDF8',
    catchphrase: String(catchphrase || '').trim().slice(0, 80),
    thumbDataUrl: toFastUrl(thumb),
    sheetDataUrl: toFastUrl(strip),
    frames,
    sockets
  };
}
