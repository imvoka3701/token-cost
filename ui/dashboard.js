// iOS 26 Liquid Glass Token Cost Dashboard
// Shared by Antigravity MCP App + Antigravity IDE Webview
import { createPetCompanion, buildMangaBubbleSvg } from './pet-widget.js';
import { PET_STATES, PET_SHEETS } from './pet-sprites.js';
import { PET_ROSTER, PET_ROSTER_MAP, DEFAULT_PET_ID } from './pet-roster.js';
import {
  ACCESSORY_IMAGES,
  BOT_CROWN_SOCKETS,
  PET_ACCESSORIES,
  PET_ACCESSORY_MAP,
  POSE_TILT_DEG,
  PET_FX_STYLES,
  PET_BUBBLE_THEMES,
  PET_BUBBLE_THEME_MAP,
  PET_AURA_STYLES
} from './pet-accessories.js';
import {
  EXPRESSION_MODES,
  EYE_STYLES,
  RIG_PRESETS,
  detectCharacterRig,
  processImageDataUrl,
  processUploadedPoseFile,
  sliceSpriteGridFile,
  sliceHorizontalStripFile,
  buildCompositeChibiBundle,
  normalizeSourceCanvasToFrame,
  reprocessRawCanvas,
  renderSynthesizedVariant,
  buildAi12PosePrompt,
  sliceSheetDataUrlToPoseFrames,
  parseChibiZipArchive
} from './chibi-studio.js';
import {
  AVATAR_PRESETS,
  AVATAR_HEAD_STYLES,
  AVATAR_OUTFITS,
  AVATAR_EYE_STYLES,
  AVATAR_MOUTH_STYLES,
  AVATAR_GEAR_PROPS,
  SKIN_SWATCHES,
  HAIR_SWATCHES,
  SUIT_SWATCHES,
  EYE_SWATCHES,
  AVATAR_COLOR_PRESETS,
  GENZ_VIBE_CHIPS,
  parseGenZVibeToSpec,
  renderModularChibiSvgDataUrl,
  exportModularChibiSvg,
  renderAvatarThumbDataUrl,
  buildProceduralChibiBundle
} from './chibi-avatar-maker.js';

const ICONS = {
  coins: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/></svg>',
  folder: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>',
  refresh: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/></svg>',
  info: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
  lock: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  search: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
  x: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
  arrowUpRight: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>',
  gauge: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>',
  copy: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
  sliders: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>',
  check: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  database: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg>',
  calendar: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>',
  zap: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  trendingUp: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>',
  chevronDown: '<svg class="icon gselect-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  palette: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
  image: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
  trash: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
  send: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
  sparkles: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/></svg>',
  shield: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>',
  popout: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
  plus: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>',
  upload: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
  download: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  edit: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  fxHearts: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
  fxStars: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2z"/></svg>',
  fxBolts: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>',
  fxSakura: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.5 5.5 6 10 6 14a6 6 0 0 0 12 0c0-4-2.5-8.5-6-12zm0 4.2l1.6 2.1L12 6.8l-1.6 1.5L12 6.2z"/></svg>',
  fxCoins: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="9.5"/><rect x="10.6" y="7" width="2.8" height="10" rx="1.2" fill="#FFFBEB"/></svg>'
};

const ACCENT_PRESETS = [
  { id: 'blue', name: 'Apple Blue', hex: '#1877F2' },
  { id: 'violet', name: 'Iris Violet', hex: '#7C3AED' },
  { id: 'rose', name: 'Rose Pink', hex: '#E11D74' },
  { id: 'coral', name: 'Sunset Coral', hex: '#F97316' },
  { id: 'emerald', name: 'Emerald', hex: '#10B981' },
  { id: 'cyan', name: 'Cyan Sky', hex: '#06B6D4' },
  { id: 'amber', name: 'Amber Gold', hex: '#D97706' },
  { id: 'slate', name: 'Graphite', hex: '#334155' }
];

function deriveAccentPalette(hexRaw, isDark = false) {
  const hex = /^#[0-9a-fA-F]{6}$/.test(hexRaw || '') ? hexRaw.toUpperCase() : '#1877F2';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const toHex = (rr, gg, bb) =>
    '#' + [rr, gg, bb].map((v) => clamp(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const hi = toHex(r + (255 - r) * 0.30, g + (255 - g) * 0.30, b + (255 - b) * 0.30);
  const lo = toHex(r * 0.84, g * 0.84, b * 0.84);
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const fg = lum > 0.45 ? '#090F1E' : '#FFFFFF';
  // Guard dark accents (e.g. Graphite #334155) in Dark Mode & bright accents in Light Mode
  let text = hex;
  if (isDark && lum < 0.26) {
    text = toHex(r + (255 - r) * 0.52, g + (255 - g) * 0.52, b + (255 - b) * 0.52);
  } else if (!isDark && lum > 0.56) {
    text = toHex(r * 0.68, g * 0.68, b * 0.68);
  }
  return { hex, hi, lo, text, rgb: `${r}, ${g}, ${b}`, fg };
}

const BG_PRESETS = {
  'liquid-blue': {
    id: 'liquid-blue',
    nameVi: 'Liquid Blue',
    nameEn: 'Liquid Blue',
    dark: false,
    preview: 'linear-gradient(135deg, #D9E7FA 0%, #9BC4FF 55%, #C6C1FA 100%)',
    base: 'linear-gradient(145deg, #D9E7FA 0%, #EBF2FC 42%, #E5E8FA 74%, #D7E5F8 100%)',
    vars: {
      '--scene-bloom-1': '#94C0FF', '--scene-bloom-2': '#7AA7F8', '--scene-bloom-3': '#B5A9F6', '--scene-bloom-4': '#8AC8FF',
      '--ribbon-a': '#6CA4F8', '--ribbon-b': '#A8CCF9', '--ribbon-c': '#5C8CE8', '--ribbon-d': '#A392F2', '--ribbon-e': '#D4CEFB'
    }
  },
  'aurora-mint': {
    id: 'aurora-mint',
    nameVi: 'Aurora Mint',
    nameEn: 'Aurora Mint',
    dark: false,
    preview: 'linear-gradient(135deg, #D5F5EE 0%, #92E0DC 55%, #B8DBFA 100%)',
    base: 'linear-gradient(145deg, #DDF6F2 0%, #ECF9F7 45%, #E3F0FA 78%, #D4F1EC 100%)',
    vars: {
      '--scene-bloom-1': '#7CE0D3', '--scene-bloom-2': '#89C8F7', '--scene-bloom-3': '#A7E8D8', '--scene-bloom-4': '#7BD0F0',
      '--ribbon-a': '#4FC6BE', '--ribbon-b': '#9EE6DF', '--ribbon-c': '#4AA4DF', '--ribbon-d': '#6CCBB8', '--ribbon-e': '#C4F0E8'
    }
  },
  'warm-quartz': {
    id: 'warm-quartz',
    nameVi: 'Warm Quartz',
    nameEn: 'Warm Quartz',
    dark: false,
    preview: 'linear-gradient(135deg, #FCE7DB 0%, #F7C2B6 52%, #E8C7F5 100%)',
    base: 'linear-gradient(145deg, #FAF0EA 0%, #FDF4EE 45%, #F6ECF9 78%, #F8E8DF 100%)',
    vars: {
      '--scene-bloom-1': '#F9C4AE', '--scene-bloom-2': '#F5B5C8', '--scene-bloom-3': '#DFC0F6', '--scene-bloom-4': '#FAD3AE',
      '--ribbon-a': '#F29F8A', '--ribbon-b': '#FAD1C2', '--ribbon-c': '#E58FA9', '--ribbon-d': '#CE9CEB', '--ribbon-e': '#EDD5FA'
    }
  },
  'pure-frost': {
    id: 'pure-frost',
    nameVi: 'Pure Frost',
    nameEn: 'Pure Frost',
    dark: false,
    preview: 'linear-gradient(135deg, #ECEFF5 0%, #D9DFE9 55%, #F4F6FA 100%)',
    base: 'linear-gradient(145deg, #E8EDF4 0%, #F4F6FA 48%, #EAEEF5 100%)',
    vars: {
      '--scene-bloom-1': '#CBD5E1', '--scene-bloom-2': '#DBE3EE', '--scene-bloom-3': '#CBD5E1', '--scene-bloom-4': '#E2E8F0',
      '--ribbon-a': '#94A3B8', '--ribbon-b': '#CBD5E1', '--ribbon-c': '#64748B', '--ribbon-d': '#94A3B8', '--ribbon-e': '#E2E8F0'
    }
  },
  'obsidian-cobalt': {
    id: 'obsidian-cobalt',
    nameVi: 'Obsidian Dark',
    nameEn: 'Obsidian Dark',
    dark: true,
    preview: 'linear-gradient(135deg, #091026 0%, #1D4ED8 55%, #5B21B6 100%)',
    base: 'linear-gradient(145deg, #060B18 0%, #0B1328 48%, #10132C 78%, #070C1A 100%)',
    vars: {
      '--scene-bloom-1': '#1E40AF', '--scene-bloom-2': '#1D4ED8', '--scene-bloom-3': '#4C1D95', '--scene-bloom-4': '#0369A1',
      '--ribbon-a': '#2563EB', '--ribbon-b': '#38BDF8', '--ribbon-c': '#1D4ED8', '--ribbon-d': '#7C3AED', '--ribbon-e': '#6366F1'
    }
  }
};

function fmtMinutes(mins, lang) {
  if (mins == null || !Number.isFinite(mins)) return '—';
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return lang === 'vi' ? `${m} phút` : `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (lang === 'vi') return rem > 0 ? `${h}g ${rem}p` : `${h} giờ`;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

const PROMPT_SAMPLES = [
  {
    id: 'broad',
    vi: 'Sửa lỗi toàn dự án',
    en: 'Fix all project bugs',
    textVi: 'Xin chào bạn ơi giúp mình kiểm tra và refactor toàn bộ dự án, fix hết lỗi bảo mật và tối ưu lại tất cả các file giúp mình với nhé.',
    textEn: 'Please check and refactor the entire codebase, fix all bugs, and optimize every file in the project.'
  },
  {
    id: 'ui',
    vi: 'Chỉnh UI nhỏ',
    en: 'Small UI tweak',
    textVi: 'Sửa lại padding của nút Lưu và đổi màu viền card trong ui/styles.css cho gọn hơn.',
    textEn: 'Adjust button padding and tighten card borders in ui/styles.css.'
  },
  {
    id: 'browser',
    vi: 'Kiểm tra nhiều trang',
    en: 'Multi-page QA',
    textVi: 'Mở trình duyệt kiểm tra từng trang một trên localhost:3000 (home, pricing, login, settings) và kiểm tra lỗi console từng trang riêng lẻ.',
    textEn: 'Run browser on each page separately on localhost:3000 (home, pricing, login, settings) and audit every page.'
  }
];

function fmtUsd(v) {
  const n = Number(v) || 0;
  if (n === 0) return '$0.00';
  if (n < 0.001) return '<$0.001';
  if (n < 0.1) return '$' + n.toFixed(3);
  if (n < 10) return '$' + n.toFixed(2);
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function normalizePlanClient(planRaw) {
  if (!planRaw || typeof planRaw !== 'string') return 'pro';
  const k = planRaw.trim().toLowerCase();
  if (k.startsWith('ultra')) return 'ultra';
  if (['free', 'plus', 'pro', 'ultra', 'enterprise', 'api'].includes(k)) return k;
  return 'pro';
}

function fmtVnd(v) {
  return Math.round(Number(v) || 0).toLocaleString('en-US') + '₫';
}

function fmtTok(n) {
  const v = Number(n) || 0;
  if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K';
  return String(Math.round(v));
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function timeAgo(iso, lang) {
  if (!iso) return '';
  const diff = Math.max(0, Date.now() - Date.parse(iso));
  const m = Math.floor(diff / 60000);
  if (m < 1) return lang === 'vi' ? 'vừa xong' : 'just now';
  if (m < 60) return lang === 'vi' ? `${m} phút trước` : `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return lang === 'vi' ? `${h} giờ trước` : `${h}h ago`;
  const d = Math.floor(h / 24);
  return lang === 'vi' ? `${d} ngày trước` : `${d}d ago`;
}

function estTokensClient(text) {
  if (!text) return 0;
  let ascii = 0, ext = 0, cjk = 0, sym = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c <= 0x7f) {
      if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 32) ascii++;
      else sym++;
    } else if (c >= 0x3000 && c <= 0x9fff) cjk++;
    else ext++;
  }
  return Math.max(1, Math.ceil(ascii / 3.8 + sym / 2.2 + ext / 2.2 + cjk / 1.4));
}

const SCENARIOS = [
  { id: 'ask', vi: 'Hỏi đáp nhanh', en: 'Quick query', meta: '4K in · 0.9K out', inTok: 4000, cacheTok: 8000, outTok: 900 },
  { id: 'bug', vi: 'Sửa lỗi nhỏ', en: 'Small bugfix', meta: '18K in · 65K cache', inTok: 18000, cacheTok: 65000, outTok: 3500 },
  { id: 'ui', vi: 'Tạo giao diện', en: 'UI component', meta: '45K in · 180K cache', inTok: 45000, cacheTok: 180000, outTok: 12000 },
  { id: 'feat', vi: 'Tính năng lớn', en: 'Full feature', meta: '120K in · 600K cache', inTok: 120000, cacheTok: 600000, outTok: 28000 },
  { id: 'long', vi: 'Ngữ cảnh >200K', en: 'Long ctx >200K', meta: '250K in · 10K out', inTok: 250000, cacheTok: 0, outTok: 10000 }
];

const COPY = {
  vi: {
    brandSub: 'Antigravity App & IDE',
    allProjects: 'Tất cả dự án',
    tabOverview: 'Tổng quan',
    tabQuota: 'Quota & Prompt',
    tabProjects: 'Dự án',
    tabSessions: 'Phiên',
    tabCalc: 'So giá',
    tabChibi: 'Chibi',
    tabSettings: 'Cài đặt',
    quotaHead: 'Quản lý Quota theo gói Antigravity',
    quota5h: 'Cửa sổ lăn 5 giờ',
    quota7d: 'Trần tuần (7 ngày)',
    quotaManageBtn: 'Quota & Tối ưu Prompt',
    quotaBurn1h: 'Tốc độ đốt (1h gần nhất)',
    quotaHeavy7d: 'Model hạng nặng (7 ngày)',
    quotaSub7d: 'Tiêu hao từ Subagent (7 ngày)',
    quotaHighCtx: 'Lượt ngữ cảnh >300K (7 ngày)',
    optHead: 'Gọt Prompt Thực chiến & Gắn @file Dự án',
    optSub: 'Xử lý tức thì trên máy (0 token) · Khớp file thật trong workspace, chọn model theo quota còn lại và viết tự nhiên không văn mẫu.',
    optPlaceholder: 'Nhập yêu cầu cho Antigravity... hệ thống sẽ tự khớp @file và gọt gọn trực tiếp khi bạn gõ',
    optAnalyzeBtn: 'Gọt gọn ngay',
    optCopyBtn: 'Sao chép',
    optCopied: 'Đã sao chép prompt.',
    optScore: 'Độ gọn Quota',
    optRecModel: 'Model tối ưu lúc này',
    optEstSave: 'Giảm hao ước tính',
    optRewritten: 'Prompt đã gọt gọn (tự nhiên · gửi được ngay)',
    optClean: 'Prompt đã gọn và đi thẳng vào trọng tâm.',
    budgetHead: 'Giới hạn ngân sách theo dự án (30 ngày)',
    budgetSub: 'Đặt mức cảnh báo chi phí riêng cho từng thư mục dự án.',
    projectsHead: 'Chi phí theo từng dự án / thư mục',
    projectsSub: 'Chọn một dự án để xem chi tiết riêng toàn bộ biểu đồ, model và phiên làm việc.',
    viewingProject: 'Đang xem riêng dự án',
    clearProject: 'Xem tất cả dự án',
    colProject: 'Dự án',
    colSessions: 'Phiên',
    colPrimaryModel: 'Model chính',
    colLastActive: 'Cập nhật',
    days: [[1, 'Hôm nay'], [7, '7 ngày'], [30, '30 ngày'], [0, 'Tất cả']],
    surfaces: [['all', 'Tất cả'], ['antigravity', 'App'], ['antigravity-ide', 'IDE']],
    kpiPeriod: (d) => d === 1 ? 'Chi phí hôm nay' : d === 7 ? 'Chi phí 7 ngày' : d === 30 ? 'Chi phí 30 ngày' : 'Tổng chi phí',
    kpiToday: 'Hôm nay',
    kpiTotalTok: 'Tổng token',
    kpiCache: 'Tiết kiệm nhờ Cache',
    kpiLatest: 'Phiên gần nhất',
    sessionsUnit: 'phiên',
    stepsUnit: 'lượt gọi',
    dailyChart: 'Chi phí theo ngày',
    activeDays: 'ngày hoạt động',
    modelTable: 'Phân bổ theo model',
    rawVariantToggle: 'Tách theo mức effort',
    colModel: 'Model',
    colSteps: 'Lượt',
    colIn: 'Input',
    colCache: 'Cache Read',
    colOut: 'Output',
    colTokens: 'Tổng token',
    colCost: 'Chi phí',
    colShare: 'Tỷ trọng',
    searchPlaceholder: 'Tìm tiêu đề phiên, ID hoặc model...',
    sortLatest: 'Mới nhất',
    sortCost: 'Chi phí cao',
    sortTok: 'Nhiều token',
    calcHead: 'Ước tính & so sánh chi phí theo model',
    modeScenario: 'Kịch bản mẫu',
    modeText: 'Từ văn bản / mã nguồn',
    customTokens: 'Tuỳ chỉnh số token cụ thể',
    baselineLabel: 'Model đối chiếu',
    calcBtn: 'Tính chi phí',
    resultsHead: 'Bảng so sánh chi phí',
    lowest: 'Thấp nhất',
    settingsHead: 'Tỷ giá & tuỳ chọn hiển thị',
    fxLabel: 'Tỷ giá thị trường USD / VND',
    fxRefreshBtn: 'Cập nhật tỷ giá',
    planLabel: 'Gói Antigravity đối chiếu',
    planHint: 'Antigravity không công khai gói tài khoản qua local API; chọn 1 lần để tính tỷ lệ đối chiếu.',
    hookLabel: 'Hiển thị chi phí inline sau mỗi lượt gọi công cụ',
    hookDesc: 'Chèn 1 dòng user_markdown qua PostInvocation hook, không cộng vào ngữ cảnh model.',
    legacyLabel: 'Bao gồm ước tính cho log IDE cũ',
    legacyDesc: 'Áp dụng cho log IDE trước 11/2026 chưa ghi nhận trường token từ API.',
    officialHead: 'Bảng giá niêm yết chính thức (USD / 1M token)',
    officialSub: 'Nguồn: Google AI Studio & Anthropic (12/2026) · Khoá cố định',
    lockedTag: 'Chỉ đọc',
    noData: 'Không có dữ liệu trong khoảng thời gian đã chọn.',
    loading: 'Đang tải dữ liệu...'
  },
  en: {
    brandSub: 'Antigravity App & IDE',
    allProjects: 'All projects',
    tabOverview: 'Overview',
    tabQuota: 'Quota & Prompt',
    tabProjects: 'Projects',
    tabSessions: 'Sessions',
    tabCalc: 'Compare',
    tabChibi: 'Chibi',
    tabSettings: 'Settings',
    quotaHead: 'Antigravity Plan Quota Monitor',
    quota5h: '5-hour rolling window',
    quota7d: 'Weekly ceiling (7 days)',
    quotaManageBtn: 'Quota & Prompt Optimizer',
    quotaBurn1h: 'Burn rate (last 1h)',
    quotaHeavy7d: 'Heavy models (7d)',
    quotaSub7d: 'Subagent spend (7d)',
    quotaHighCtx: 'High-context steps >300K',
    optHead: 'Workspace-Grounded Prompt Tightener',
    optSub: 'Runs locally in 0 tokens · Resolves real workspace @files, routes by live remaining quota, and writes clean natural prompts.',
    optPlaceholder: 'Type your task... live @file matching and tightening updates automatically as you type',
    optAnalyzeBtn: 'Tighten prompt',
    optCopyBtn: 'Copy',
    optCopied: 'Copied prompt.',
    optScore: 'Quota lean score',
    optRecModel: 'Best model right now',
    optEstSave: 'Est. burn reduction',
    optRewritten: 'Tightened prompt (natural · ready to send)',
    optClean: 'Prompt is direct and focused.',
    budgetHead: 'Per-project monthly budget guard (30 days)',
    budgetSub: 'Set an optional spend alert cap per workspace folder.',
    projectsHead: 'Spend by project / workspace',
    projectsSub: 'Select any project to isolate KPIs, daily spend, models, and sessions.',
    viewingProject: 'Scoped to project',
    clearProject: 'All projects',
    colProject: 'Project',
    colSessions: 'Sessions',
    colPrimaryModel: 'Top model',
    colLastActive: 'Updated',
    days: [[1, 'Today'], [7, '7D'], [30, '30D'], [0, 'All']],
    surfaces: [['all', 'All'], ['antigravity', 'App'], ['antigravity-ide', 'IDE']],
    kpiPeriod: (d) => d === 1 ? 'Spend today' : d === 7 ? '7-day spend' : d === 30 ? '30-day spend' : 'Total spend',
    kpiToday: 'Today',
    kpiTotalTok: 'Total tokens',
    kpiCache: 'Cache savings',
    kpiLatest: 'Latest session',
    sessionsUnit: 'sessions',
    stepsUnit: 'steps',
    dailyChart: 'Daily spend',
    activeDays: 'active days',
    modelTable: 'Breakdown by model',
    rawVariantToggle: 'Split by effort level',
    colModel: 'Model',
    colSteps: 'Steps',
    colIn: 'Input',
    colCache: 'Cache Read',
    colOut: 'Output',
    colTokens: 'Tokens',
    colCost: 'Cost',
    colShare: 'Share',
    searchPlaceholder: 'Filter by title, ID, or model...',
    sortLatest: 'Latest',
    sortCost: 'Highest cost',
    sortTok: 'Most tokens',
    calcHead: 'Cost estimator & model comparison',
    modeScenario: 'Presets',
    modeText: 'From text / code',
    customTokens: 'Custom token counts',
    baselineLabel: 'Baseline model',
    calcBtn: 'Calculate',
    resultsHead: 'Model comparison',
    lowest: 'Lowest',
    settingsHead: 'Market FX & display preferences',
    fxLabel: 'Live market USD / VND rate',
    fxRefreshBtn: 'Refresh FX',
    planLabel: 'Reference Antigravity plan',
    planHint: 'Antigravity does not expose account billing tier via local API; used only for ROI ratio.',
    hookLabel: 'Show inline cost summary after tool turns',
    hookDesc: 'Injects a single user_markdown row via PostInvocation hook with zero model context overhead.',
    legacyLabel: 'Include estimated legacy IDE logs',
    legacyDesc: 'Applies to pre-Nov 2026 IDE logs without API token fields.',
    officialHead: 'Official published rates (USD / 1M tokens)',
    officialSub: 'Source: Google AI Studio & Anthropic (Dec 2026) · Locked',
    lockedTag: 'Read-only',
    noData: 'No usage data in the selected range.',
    loading: 'Loading...'
  }
};

export function mountDashboard(root, bridge) {
  const state = {
    lang: 'vi',
    currency: 'VND',
    tab: 'overview',
    days: 30,
    surface: 'all',
    project: 'all',
    detectedProjectId: null,
    groupByVariant: (() => {
      try { return localStorage.getItem('ag-token-cost-effort-split') === '1'; } catch { return false; }
    })(),
    includeLegacyEstimated: false,
    autoRefresh: true,
    loading: true,
    summary: null,
    todayTotals: null,
    activeSession: null,
    quota: null,
    catalog: null,
    selectedSession: null,
    sessionSearch: '',
    sessionSort: 'latest',
    sessionKind: 'all', // 'all' | 'main' | 'subagent'
    // Prompt optimizer & active Quota Guard state
    optPrompt: '',
    optModel: 'gemini-4-carbon',
    optCtxTokens: 0,
    optUseActiveCtx: true,
    optPinnedFiles: [],
    optResult: null,
    quotaRefreshing: false,
    quotaGuard: {
      mode: 'smart',
      injectWorkspaceMap: true,
      autoTightenLowQuota: true,
      lowQuotaThresholdPct: 35,
      compactWarnTokens: 180000,
      inlineAlerts: true
    },
    // Appearance / Background & Accent Customizer state
    appearance: {
      bgType: 'preset',
      presetId: 'liquid-blue',
      color1: '#D9E7FA',
      color2: '#E5E8FA',
      accentColor: '#1877F2',
      textTone: 'auto',
      glassBlur: 26,
      glassOpacity: 52,
      glassBorder: 0,
      bgDim: 0,
      showRibbons: true,
      hasCustomImage: false
    },
    studioOpen: false,
    wallpaperDataUrl: null,
    wallpaperLoaded: false,
    // Shinnosuke Companion Roster + Chibi Atelier Wardrobe & Custom Creator
    pet: {
      enabled: true,
      mode: 'panel',
      skin: DEFAULT_PET_ID,
      accessory: 'none',
      accOffsetX: 0,
      accOffsetY: 0,
      accScale: 1.0,
      fxStyle: 'bolts',
      bubbleTheme: 'manga-classic',
      auraStyle: 'soft',
      customName: '',
      customCatchphrase: '',
      scale: 1.0,
      showBubble: true,
      roamEnabled: true,
      affinity: 0,
      patCount: 0
    },
    customChibis: [],
    atelierTab: 'roster', // 'roster' | 'accessories' | 'style' | 'creator'
    atelierStageBg: 'dark', // 'dark' | 'light' | 'grid'
    atelierPreviewPose: 'idle',
    atelierBusy: false,
    creator: {
      mode: 'modular', // 'modular' | 'upload'
      partTab: 'preset', // 'preset' | 'head' | 'face' | 'outfit' | 'prop' | 'identity'
      editId: null,
      name: '',
      accent: '#06B6D4',
      catchphrase: '',
      vibePrompt: '',
      urlDraft: '',
      urlLoading: false,
      autoCutout: true,
      cutoutTolerance: 42,
      expressionMode: 'anime-face-rebuild',
      eyeStyle: 'auto',
      rigPreset: 'auto',
      faceOffsetX: 0,
      faceOffsetY: 0,
      eyeScale: 0,
      pro12Mode: false,
      advOpen: false,
      slots: {},
      history: [],
      modular: {
        archetype: 'yuki',
        outfitStyle: 'sailor',
        headStyle: 'twintail',
        eyeStyle: 'idol',
        mouthStyle: 'cat',
        gearProp: 'holo-kb',
        suitColor: '#1E293B',
        hairColor: '#22D3EE',
        hairTipColor: '#EC4899',
        eyeColor: '#06B6D4',
        skinTone: '#FFE9DC'
      }
    },
    petLive: {
      state: 'idle',
      modelLabel: null,
      lastTool: null,
      todayCostUsd: 0,
      quota5hPct: null,
      quota7dPct: null,
      errorSnippet: null,
      promptPeek: null
    },
    capabilities: { platform: 'win32', windowOverlaySupported: true },
    selectedQuotaGroupId: null,
    // Calculator
    calcMode: 'preset',
    activeScenario: 'ui',
    calcIn: 45000,
    calcCache: 180000,
    calcOut: 12000,
    calcTextIn: '',
    calcTextOut: '',
    calcBaseline: 'gemini-4-neon',
    calcResult: null,
    toast: null
  };

  let toastTimer = null;
  let lastTabRect = null;
  let lastRenderedTab = null;
  let animateBarsNext = true;
  let openSelectId = null;
  let openSelectKbIdx = -1;
  let openSelectChoose = null;
  let apSaveTimer = null;
  let petSaveTimer = null;
  let lastLiveStamp = '';
  let liveTickCount = 0;
  let liveInFlight = false;
  let deferredLiveRender = false;
  let lastDataSig = '';
  let hostThemeFallback = document.documentElement.dataset.hostTheme || document.documentElement.getAttribute('data-theme') || 'light';
  let wallpaperLum = null;
  const selectRegistry = new Map();

  function persistAppearance(patch, immediate = false) {
    state.appearance = { ...state.appearance, ...patch };
    applyAppearanceToDom();
    clearTimeout(apSaveTimer);
    const doSave = async () => {
      try {
        state.catalog = await bridge.callTool('update_pricing', {
          settings: { appearance: state.appearance }
        });
      } catch {
        // Non-fatal UI preference save error.
      }
    };
    if (immediate) doSave();
    else apSaveTimer = setTimeout(doSave, 240);
  }

  async function uploadWallpaperFile(file) {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      state.wallpaperDataUrl = dataUrl;
      state.wallpaperLoaded = true;
      sampleImageLuminance(dataUrl);
      const res = await bridge.callTool('save_wallpaper', { dataUrl });
      state.appearance = { ...state.appearance, ...(res?.settings?.appearance || {}), bgType: 'image', hasCustomImage: true };
      applyAppearanceToDom();
      render();
      if (state.studioOpen) renderStudioDrawer();
      showToast(state.lang === 'vi' ? 'Đã lưu ảnh nền tuỳ chỉnh.' : 'Custom wallpaper saved.');
    } catch (err) {
      showToast((state.lang === 'vi' ? 'Không thể tải ảnh: ' : 'Upload failed: ') + (err?.message || err));
    }
  }

  async function clearWallpaperFile() {
    try {
      const res = await bridge.callTool('save_wallpaper', { dataUrl: null });
      state.wallpaperDataUrl = null;
      wallpaperLum = null;
      state.appearance = { ...state.appearance, ...(res?.settings?.appearance || {}), bgType: 'preset', hasCustomImage: false };
      applyAppearanceToDom();
      render();
      if (state.studioOpen) renderStudioDrawer();
      showToast(state.lang === 'vi' ? 'Đã xoá ảnh nền.' : 'Wallpaper removed.');
    } catch (err) {
      showToast('Error: ' + (err?.message || err));
    }
  }

  function resetAppearanceToDefault() {
    persistAppearance({
      bgType: 'preset',
      presetId: 'liquid-blue',
      color1: '#D9E7FA',
      color2: '#E5E8FA',
      accentColor: '#1877F2',
      textTone: 'auto',
      glassBlur: 26,
      glassOpacity: 52,
      glassBorder: 0,
      bgDim: 0,
      showRibbons: true
    }, true);
    render();
    if (state.studioOpen) renderStudioDrawer();
    showToast(state.lang === 'vi' ? 'Đã đặt lại giao diện mặc định.' : 'Appearance reset to defaults.');
  }

  function petSettingsChanged(prev, next) {
    if (!next || typeof next !== 'object') return false;
    const keys = [
      'enabled', 'mode', 'skin', 'accessory', 'accOffsetX', 'accOffsetY', 'accScale',
      'fxStyle', 'bubbleTheme', 'auraStyle', 'customName', 'customCatchphrase',
      'scale', 'showBubble', 'roamEnabled', 'ramLimitMb'
    ];
    if (keys.some((k) => next[k] !== undefined && prev[k] !== next[k])) return true;
    if (Array.isArray(next.squad)) {
      const a = Array.isArray(prev.squad) ? prev.squad : [];
      if (a.length !== next.squad.length || a.some((v, idx) => v !== next.squad[idx])) return true;
    }
    return false;
  }

  let petDirtyUntil = 0;
  let petSaveInFlight = false;
  const loadingCustomIds = new Set();

  async function ensureActiveCustomChibiLoaded(skinId) {
    if (!skinId || typeof skinId !== 'string' || !skinId.startsWith('u-')) return;
    const existing = state.customChibis.find((c) => c.id === skinId);
    if (existing?.sheetDataUrl || loadingCustomIds.has(skinId)) return;
    loadingCustomIds.add(skinId);
    try {
      const full = await bridge.callTool('get_custom_chibi', { id: skinId });
      if (full?.id) {
        const idx = state.customChibis.findIndex((c) => c.id === full.id);
        if (idx >= 0) state.customChibis[idx] = { ...state.customChibis[idx], ...full };
        else state.customChibis.push(full);
        syncPetWidget();
        if ((state.tab === 'pricing' || state.tab === 'chibi') && !isEditingNow()) render();
      }
    } catch {
      // non-fatal
    } finally {
      loadingCustomIds.delete(skinId);
    }
  }

  function applyIncomingPetSettings(incomingPet) {
    if (!incomingPet || typeof incomingPet !== 'object') return false;
    if (petSaveInFlight || Date.now() < petDirtyUntil) return false;
    if (!petSettingsChanged(state.pet, incomingPet)) return false;
    state.pet = { ...state.pet, ...incomingPet };
    if (state.pet.skin && state.pet.skin.startsWith('u-')) {
      ensureActiveCustomChibiLoaded(state.pet.skin);
    }
    syncPetWidget();
    if (state.studioOpen) renderStudioDrawer();
    if ((state.tab === 'pricing' || state.tab === 'chibi') && !isEditingNow()) {
      animateBarsNext = false;
      render();
    }
    return true;
  }

  function syncPetWidget() {
    if (!petWidget) return;
    const vndRate = state.summary?.settings?.vndPerUsd || state.catalog?.settings?.vndPerUsd || 26075;
    const isLocked = Boolean(state.pet?.projectScope && state.pet.projectScope !== 'all');
    const activeProjName = isLocked
      ? (state.pet.projectScopeName || state.petLive.projectName || null)
      : (state.petLive.projectName || state.activeSession?.projectName || null);
    const hasScopedLive = isLocked || (Number(state.petLive.liveMtime) || 0) > 0;
    const hasModelQuota = state.petLive.quota5hPct != null || state.petLive.quota7dPct != null;
    const mergedLive = {
      ...state.petLive,
      projectName: state.petLive.projectName || activeProjName,
      todayCostUsd: hasScopedLive ? (state.petLive.todayCostUsd ?? 0) : (state.todayTotals?.totalCostUsd ?? state.petLive.todayCostUsd ?? 0),
      todayCostVnd: hasScopedLive ? (state.petLive.todayCostVnd ?? 0) : (state.todayTotals?.totalCostVnd ?? state.petLive.todayCostVnd ?? 0),
      todayCacheSavedUsd: hasScopedLive ? (state.petLive.todayCacheSavedUsd ?? 0) : (state.todayTotals?.cacheSavingsUsd ?? state.petLive.todayCacheSavedUsd ?? 0),
      todayCacheSavedVnd: hasScopedLive ? (state.petLive.todayCacheSavedVnd ?? 0) : ((state.todayTotals?.cacheSavingsUsd != null ? state.todayTotals.cacheSavingsUsd * vndRate : state.petLive.todayCacheSavedVnd) ?? 0),
      todayCacheHitPct: hasScopedLive ? (state.petLive.todayCacheHitPct ?? 0) : (state.todayTotals?.cacheHitRate ?? state.petLive.todayCacheHitPct ?? 0),
      todaySteps: hasScopedLive ? (state.petLive.todaySteps ?? 0) : (state.todayTotals?.steps ?? state.petLive.todaySteps ?? 0),
      todaySessions: hasScopedLive ? (state.petLive.todaySessions ?? 0) : (state.todayTotals?.sessions ?? state.petLive.todaySessions ?? 0),
      sessionCostUsd: hasScopedLive ? (state.petLive.sessionCostUsd ?? 0) : (state.activeSession?.totalCostUsd ?? state.petLive.sessionCostUsd ?? 0),
      sessionCostVnd: hasScopedLive ? (state.petLive.sessionCostVnd ?? 0) : (state.activeSession?.totalCostVnd ?? state.petLive.sessionCostVnd ?? 0),
      sessionSteps: hasScopedLive ? (state.petLive.sessionSteps ?? 0) : (state.activeSession?.stepCount ?? state.petLive.sessionSteps ?? 0),
      sessionCacheHitPct: hasScopedLive ? (state.petLive.sessionCacheHitPct ?? 0) : (state.activeSession?.cacheHitRate ?? state.petLive.sessionCacheHitPct ?? 0),
      sessionCacheSavedUsd: hasScopedLive ? (state.petLive.sessionCacheSavedUsd ?? 0) : (state.activeSession?.cacheSavingsUsd ?? state.petLive.sessionCacheSavedUsd ?? 0),
      sessionCacheSavedVnd: hasScopedLive ? (state.petLive.sessionCacheSavedVnd ?? 0) : ((state.activeSession?.cacheSavingsUsd != null ? state.activeSession.cacheSavingsUsd * vndRate : state.petLive.sessionCacheSavedVnd) ?? 0),
      quotaSource: hasModelQuota ? (state.petLive.quotaSource || state.quota?.quotaSource || 'unavailable') : (state.quota?.quotaSource ?? state.petLive.quotaSource ?? 'unavailable'),
      quotaGroupLabel: state.petLive.quotaGroupLabel || null,
      quota5hPct: hasModelQuota ? state.petLive.quota5hPct : (state.quota?.window5h?.enabled ? state.quota.window5h.pct : state.petLive.quota5hPct),
      quota7dPct: hasModelQuota ? state.petLive.quota7dPct : (state.quota?.window7d?.pct ?? state.petLive.quota7dPct),
      quota5hRemainingPct: hasModelQuota ? state.petLive.quota5hRemainingPct : (state.quota?.window5h?.enabled ? state.quota.window5h.remainingPct : state.petLive.quota5hRemainingPct),
      quota7dRemainingPct: hasModelQuota ? state.petLive.quota7dRemainingPct : (state.quota?.window7d?.remainingPct ?? state.petLive.quota7dRemainingPct),
      reset5hMinutes: hasModelQuota ? state.petLive.reset5hMinutes : (state.quota?.window5h?.enabled ? state.quota.window5h.nextReleaseInMinutes : state.petLive.reset5hMinutes),
      quotaLow30: hasModelQuota ? Boolean(state.petLive.quotaLow30) : Boolean(state.quota?.isLowQuota30 ?? state.petLive.quotaLow30)
    };
    const showPanelPet = Boolean(state.pet.enabled && state.pet.mode !== 'window' && state.tab !== 'chibi');
    document.documentElement.dataset.panelPet = showPanelPet ? '1' : '0';
    petWidget.update({
      pet: {
        ...state.pet,
        enabled: showPanelPet
      },
      customChibis: state.customChibis,
      live: mergedLive,
      lang: state.lang,
      currency: state.currency,
      vndRate,
      capabilities: state.capabilities
    });
  }

  function persistPet(patch, immediate = false) {
    state.pet = { ...state.pet, ...patch };
    petDirtyUntil = Date.now() + 3000;
    syncPetWidget();
    clearTimeout(petSaveTimer);
    const doSave = async () => {
      petSaveInFlight = true;
      try {
        state.catalog = await bridge.callTool('update_pricing', {
          settings: { pet: state.pet }
        });
        const cosmeticChanged = [
          'skin', 'accessory', 'accOffsetX', 'accOffsetY', 'accScale',
          'bubbleTheme', 'fxStyle', 'auraStyle', 'customName', 'customCatchphrase',
          'squad', 'ramLimitMb', 'projectScope'
        ].some(
          (k) => patch && patch[k] !== undefined
        );
        const overlayAlreadyRunning = Boolean(state.petLive?.overlayHealth?.running);
        if (cosmeticChanged && state.pet.enabled && state.pet.mode === 'window' && !overlayAlreadyRunning) {
          bridge.callTool('control_ag_overlay', { action: 'start' }).catch(() => {});
        }
      } catch {
        // non-fatal
      } finally {
        petSaveInFlight = false;
        petDirtyUntil = Date.now() + 1200;
      }
    };
    if (immediate) return doSave();
    petSaveTimer = setTimeout(doSave, 260);
    return Promise.resolve();
  }

  // Dashboard project filter ONLY updates analytics views — NEVER permanently locks Chibi!
  async function applyDashboardProjectFilter(projId, { switchToOverview = false } = {}) {
    const nextProj = projId && projId !== 'all' ? String(projId) : 'all';
    const projChanged = nextProj !== state.project;
    state.project = nextProj;
    state.selectedSession = null;
    if (projChanged) {
      state.optPinnedFiles = [];
    }
    if (switchToOverview) {
      captureTabRect();
      state.tab = 'overview';
    }
    await refreshSummary();
    if (projChanged && state.optPrompt.trim()) {
      await runOptimizePrompt({ inPlace: false });
    }
  }

  // Explicit Chibi window lock / unlock (default = 'all' automatic HWND per-window routing)
  async function setChibiProjectLock(projId, { notify = true } = {}) {
    const nextScope = projId && projId !== 'all' ? String(projId) : 'all';
    const matched = nextScope !== 'all'
      ? (state.summary?.byProject || []).find((p) => p.id === nextScope)
      : null;
    const scopeName = matched?.name || (nextScope !== 'all' ? nextScope : '');
    const scopePath = matched?.folderPath || '';

    await persistPet({
      projectScope: nextScope,
      projectScopeName: scopeName,
      projectScopePath: scopePath
    }, true);

    try {
      const stamp = await bridge.callTool('get_live_stamp', { project: nextScope });
      if (stamp?.petState) {
        state.petLive = { ...state.petLive, ...stamp.petState };
        syncPetWidget();
        patchLiveSquadRamBadge();
      }
    } catch {}

    if (notify) {
      showToast(
        nextScope !== 'all'
          ? (state.lang === 'vi'
              ? `Đã khoá Chibi riêng theo dự án "${scopeName}"`
              : `Chibi locked strictly to "${scopeName}"`)
          : (state.lang === 'vi'
              ? 'Đã mở khoá — Chibi tự nhận dự án theo từng cửa sổ Antigravity'
              : 'Unlocked — Chibi auto-routes per Antigravity window')
      );
    }
    render();
  }

  function getActiveChibiDisplayName() {
    if (state.pet?.customName && String(state.pet.customName).trim()) {
      return String(state.pet.customName).trim();
    }
    const sk = state.pet?.skin || DEFAULT_PET_ID;
    if (sk.startsWith('u-')) {
      const cust = (state.customChibis || []).find((c) => c.id === sk);
      if (cust?.name) return cust.name;
    }
    return PET_ROSTER_MAP[sk]?.name || 'Chibi';
  }

  async function setPetMode(nextMode) {
    const mode = nextMode === 'window' ? 'window' : 'panel';
    const petName = getActiveChibiDisplayName();
    try {
      const patch = mode === 'window' ? { enabled: true, mode } : { mode };
      await persistPet(patch, true);
      if (mode === 'window') {
        const res = await bridge.callTool('control_ag_overlay', { action: 'start' });
        if (!res?.launched) {
          await persistPet({ mode: 'panel' }, true);
          render();
          if (state.studioOpen) renderStudioDrawer();
          showToast(res?.error || (state.lang === 'vi' ? `Không bật được ${petName} Overlay.` : 'Could not launch overlay.'));
          return;
        }
        showToast(state.lang === 'vi' ? `${petName} đang chạy khắp cửa sổ Antigravity (tự ẩn khi rời app).` : `${petName} is now running across Antigravity (auto-hides outside Antigravity).`);
      } else {
        await bridge.callTool('control_ag_overlay', { action: 'stop' });
        showToast(state.lang === 'vi' ? `Đã đưa ${petName} về gọn trong tab Token Cost.` : `${petName} is now docked inside Token Cost.`);
      }
      render();
      if (state.studioOpen) renderStudioDrawer();
    } catch (err) {
      showToast('Error: ' + (err?.message || err));
    }
  }

  async function setPetEnabled(nextEnabled) {
    const enabled = Boolean(nextEnabled);
    try {
      state.pet = { ...state.pet, enabled };
      syncPetWidget();
      render();
      if (state.studioOpen) renderStudioDrawer();
      await persistPet({ enabled }, true);
      if (enabled && state.pet.mode === 'window') {
        await bridge.callTool('control_ag_overlay', { action: 'start' });
      } else if (!enabled) {
        await bridge.callTool('control_ag_overlay', { action: 'stop' });
      }
    } catch (err) {
      showToast('Error: ' + (err?.message || err));
    }
  }

  function startAntigravityOverlay() {
    return setPetMode('window');
  }

  function stopAntigravityOverlayAndDock() {
    return setPetMode('panel');
  }

  const petWidget = createPetCompanion({
    onPat: () => {
      persistPet({
        patCount: (state.pet.patCount || 0) + 1,
        affinity: (state.pet.affinity || 0) + 5
      }, false);
    },
    onToggleEnabled: (enabled) => {
      setPetEnabled(enabled);
    },
    onToggleBubble: () => {
      persistPet({ showBubble: !state.pet.showBubble }, true);
    },
    onConfigChange: (patch) => {
      persistPet(patch, true);
      if (state.studioOpen) renderStudioDrawer();
      if (state.tab === 'pricing' || state.tab === 'chibi') render();
    },
    onStartOverlay: () => {
      startAntigravityOverlay();
    },
    onOpenSettings: () => {
      captureTabRect();
      state.tab = 'chibi';
      render();
    }
  });

  function sampleImageLuminance(dataUrl) {
    if (!dataUrl) { wallpaperLum = null; return; }
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 16;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 16, 16);
        const px = ctx.getImageData(0, 0, 16, 16).data;
        let sum = 0;
        const n = px.length / 4;
        for (let i = 0; i < px.length; i += 4) {
          sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        }
        wallpaperLum = sum / n;
        if (state.appearance?.bgType === 'image') applyAppearanceToDom();
      } catch {
        // ignore canvas errors
      }
    };
    img.src = dataUrl;
  }

  function safeRemovePortalNodes(portal, selector) {
    if (!portal) return;
    Array.from(portal.querySelectorAll(selector)).forEach((n) => {
      try {
        if (document.activeElement && n.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
        if (n.parentNode) n.parentNode.removeChild(n);
      } catch {}
    });
  }

  function closeGlassSelect() {
    openSelectId = null;
    openSelectKbIdx = -1;
    openSelectChoose = null;
    const portal = document.getElementById('portal-root');
    safeRemovePortalNodes(portal, '.gselect-popover');
    root.querySelectorAll('.gselect-trigger.open').forEach((el) => {
      el.classList.remove('open');
      el.setAttribute('aria-expanded', 'false');
    });
  }

  function closeStudioDrawer() {
    state.studioOpen = false;
    const portal = document.getElementById('portal-root');
    safeRemovePortalNodes(portal, '.studio-drawer');
    const btn = root.querySelector('#btn-open-bg');
    if (btn) btn.classList.remove('active-studio');
  }

  function renderStudioDrawer() {
    const portal = document.getElementById('portal-root');
    const anchor = root.querySelector('#btn-open-bg');
    if (!portal) return;
    portal.querySelectorAll('.studio-drawer').forEach((n) => n.remove());
    if (!state.studioOpen) {
      if (anchor) anchor.classList.remove('active-studio');
      return;
    }
    if (anchor) anchor.classList.add('active-studio');

    const ap = state.appearance || {};
    const activeAcc = (ap.accentColor || '#1877F2').toUpperCase();
    const tone = ap.textTone || 'auto';
    const isVi = state.lang === 'vi';

    const box = document.createElement('div');
    box.className = 'studio-drawer';
    box.innerHTML = `
      <div class="studio-head">
        <span class="studio-title">${ICONS.palette} ${isVi ? 'Studio Giao diện' : 'Appearance Studio'}</span>
        <div class="studio-head-actions">
          <button type="button" class="btn" style="padding:3px 9px;font-size:11px;" id="st-reset">${isVi ? 'Đặt lại' : 'Reset'}</button>
          <button type="button" class="btn icon-only" id="st-close" aria-label="Close">${ICONS.x}</button>
        </div>
      </div>
      <div class="studio-scroll">
      <div class="studio-sec">
        <div class="studio-label">
          <span>${isVi ? 'Màu nút & điểm nhấn' : 'Button & accent color'}</span>
          <span class="mono subtle" id="st-acc-hex">${esc(activeAcc)}</span>
        </div>
        <div class="accent-orb-row">
          ${ACCENT_PRESETS.map((c) => `
            <button type="button" class="accent-orb ${activeAcc === c.hex ? 'active' : ''}"
              data-st-acc="${c.hex}" title="${c.name}"
              style="background:linear-gradient(145deg, ${deriveAccentPalette(c.hex).hi}, ${c.hex});"></button>
          `).join('')}
          <label class="accent-custom-chip" title="${isVi ? 'Tự chọn màu bất kỳ' : 'Pick any custom color'}">
            <input type="color" class="color-dot-input" id="st-acc-custom" value="${esc(activeAcc)}"/>
            <span>${isVi ? 'Tuỳ chọn' : 'Custom'}</span>
          </label>
        </div>
      </div>

      <div class="studio-sec">
        <div class="studio-label">
          <span>${isVi ? 'Tone kính & độ rõ chữ' : 'Glass & text contrast'}</span>
        </div>
        <div class="seg" style="width:100%;justify-content:space-between;">
          ${[
            ['auto', isVi ? 'Tự động' : 'Auto'],
            ['light', isVi ? 'Kính sáng' : 'Light glass'],
            ['dark', isVi ? 'Kính tối' : 'Dark glass']
          ].map(([k, lbl]) => `<button type="button" class="seg-btn ${tone === k ? 'active' : ''}" style="flex:1;" data-st-tone="${k}">${lbl}</button>`).join('')}
        </div>
      </div>

      <div class="studio-sec">
        <div class="studio-label">
          <span>${isVi ? 'Nền phía sau' : 'Backdrop'}</span>
          <div style="display:flex;gap:5px;">
            <input type="file" id="st-file-in" accept="image/*" style="display:none;"/>
            <button type="button" class="btn" style="padding:3px 9px;font-size:11px;" id="st-upload">${ICONS.image} ${isVi ? 'Ảnh máy' : 'Photo'}</button>
            ${ap.hasCustomImage ? `<button type="button" class="btn" style="padding:3px 8px;font-size:11px;" id="st-clear">${ICONS.trash}</button>` : ''}
          </div>
        </div>
        <div class="studio-swatches">
          ${Object.values(BG_PRESETS).map((p) => {
            const isAct = ap.bgType === 'preset' && ap.presetId === p.id;
            return `
              <button type="button" class="bg-swatch-card ${isAct ? 'active' : ''}" data-st-bg="${esc(p.id)}">
                <div class="bg-swatch-preview" style="background:${p.preview};"></div>
                <span class="bg-swatch-name">${esc(isVi ? p.nameVi : p.nameEn)}</span>
              </button>
            `;
          }).join('')}
          ${ap.hasCustomImage ? `
            <button type="button" class="bg-swatch-card ${ap.bgType === 'image' ? 'active' : ''}" id="st-use-img">
              <div class="bg-swatch-preview" style="${state.wallpaperDataUrl ? `background-image:url('${state.wallpaperDataUrl}');background-size:cover;background-position:center;` : 'background:linear-gradient(135deg,#94A3B8,#CBD5E1);'}"></div>
              <span class="bg-swatch-name">${isVi ? 'Ảnh của bạn' : 'Your photo'}</span>
            </button>
          ` : ''}
        </div>
      </div>

      <div class="studio-sec">
        <div class="studio-label"><span>${isVi ? 'Pha 2 màu nền trực tiếp' : 'Live 2-color gradient'}</span></div>
        <div class="color-pair">
          <input type="color" class="color-dot-input" id="st-c1" value="${esc(ap.color1 || '#D9E7FA')}"/>
          <input type="color" class="color-dot-input" id="st-c2" value="${esc(ap.color2 || '#E5E8FA')}"/>
          <label class="check-inline" style="margin-left:auto;font-size:11.5px;">
            <input class="ios-switch" type="checkbox" id="st-ribbons" ${ap.showRibbons !== false ? 'checked' : ''}/>
            ${isVi ? 'Dải kính 3D' : '3D ribbons'}
          </label>
        </div>
      </div>

      <div class="studio-sec">
        <div class="studio-sliders">
          <div class="slider-box">
            <div class="slider-head"><span>${isVi ? 'Độ mờ kính (Blur)' : 'Glass blur'}</span><strong class="tabular" id="st-v-blur">${ap.glassBlur || 26}px</strong></div>
            <input type="range" class="ios-range" id="st-r-blur" min="4" max="44" value="${ap.glassBlur || 26}"/>
          </div>
          <div class="slider-box">
            <div class="slider-head"><span>${isVi ? 'Độ đục thẻ kính' : 'Glass opacity'}</span><strong class="tabular" id="st-v-op">${ap.glassOpacity || 52}%</strong></div>
            <input type="range" class="ios-range" id="st-r-op" min="15" max="90" value="${ap.glassOpacity || 52}"/>
          </div>
          <div class="slider-box">
            <div class="slider-head"><span>${isVi ? 'Viền kính' : 'Glass border'}</span><strong class="tabular" id="st-v-brd">${ap.glassBorder || 0}%</strong></div>
            <input type="range" class="ios-range" id="st-r-brd" min="0" max="100" value="${ap.glassBorder || 0}"/>
          </div>
          <div class="slider-box">
            <div class="slider-head"><span>${isVi ? 'Lớp phủ tối nền' : 'Backdrop dim'}</span><strong class="tabular" id="st-v-dim">${ap.bgDim || 0}%</strong></div>
            <input type="range" class="ios-range" id="st-r-dim" min="0" max="70" value="${ap.bgDim || 0}"/>
          </div>
        </div>
      </div>

      <div class="studio-sec">
        <div class="studio-label">
          <span>${isVi ? 'Đội hình Bot Chibi' : 'Chibi Companion'}</span>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" class="btn" style="padding:2px 8px;font-size:10.5px;" id="st-open-atelier">${ICONS.sparkles} ${isVi ? 'Xưởng Chibi' : 'Chibi Atelier'}</button>
            <label class="check-inline" style="font-size:11px;">
              <input class="ios-switch" type="checkbox" id="st-pet-on" ${state.pet.enabled ? 'checked' : ''}/>
              ${state.pet.enabled ? (isVi ? 'Bật' : 'On') : (isVi ? 'Ẩn' : 'Off')}
            </label>
          </div>
        </div>
        <div class="studio-pet-pills">
          ${[
            ...PET_ROSTER.map((c) => ({ id: c.id, name: c.name, accent: c.accent, title: isVi ? c.titleVi : c.titleEn })),
            ...state.customChibis.map((c) => ({ id: c.id, name: c.name, accent: c.accent || '#F472B6', title: c.subtitle || 'Custom Chibi' }))
          ].map((c) => {
            const isAct = state.pet.skin === c.id || (!PET_ROSTER_MAP[state.pet.skin] && !state.pet.skin?.startsWith('u-') && c.id === DEFAULT_PET_ID);
            return `
              <button type="button" class="studio-pet-pill ${isAct ? 'active' : ''}" data-st-pet-skin="${esc(c.id)}" title="${esc(c.title)}">
                <span class="studio-pet-dot" style="background:${esc(c.accent)};"></span>
                <span>${esc(c.name)}</span>
              </button>
            `;
          }).join('')}
        </div>
        <div style="display:flex;gap:6px;align-items:center;margin-top:8px;">
          <label class="check-inline" style="font-size:11px;white-space:nowrap;">
            <input class="ios-switch" type="checkbox" id="st-pet-roam" ${state.pet.roamEnabled !== false ? 'checked' : ''}/>
            ${isVi ? 'Chạy đợi AI' : 'Run on AI'}
          </label>
          <input type="range" class="ios-range" id="st-pet-scale" min="60" max="150" value="${Math.round((state.pet.scale || 1) * 100)}" style="flex:1;"/>
          <strong class="tabular" id="st-v-pscale" style="font-size:11px;min-width:34px;text-align:right;">${Math.round((state.pet.scale || 1) * 100)}%</strong>
        </div>
        ${state.capabilities?.windowOverlaySupported !== false ? `
        <div class="seg" style="margin-top:8px;width:100%;">
          <button type="button" class="seg-btn ${state.pet.mode !== 'window' ? 'active' : ''}" data-st-pet-mode="panel" style="flex:1;">${isVi ? 'Trong Token Cost' : 'In Token Cost'}</button>
          <button type="button" class="seg-btn ${state.pet.mode === 'window' ? 'active' : ''}" data-st-pet-mode="window" style="flex:1;">${ICONS.popout} ${isVi ? 'Khắp Antigravity' : 'Across App'}</button>
        </div>
        ` : ''}
      </div>
      </div>
    `;

    portal.appendChild(box);
    const r = anchor ? anchor.getBoundingClientRect() : { right: window.innerWidth - 14, bottom: 56 };
    const boxW = box.offsetWidth || 360;
    const left = Math.max(12, Math.min(window.innerWidth - boxW - 12, r.right - boxW));
    const top = Math.max(12, Math.min(window.innerHeight - 240, r.bottom + 8));
    box.style.left = `${Math.round(left)}px`;
    box.style.top = `${Math.round(top)}px`;
    box.style.maxHeight = `${Math.max(220, window.innerHeight - Math.round(top) - 14)}px`;

    box.querySelector('#st-close')?.addEventListener('click', closeStudioDrawer);
    box.querySelector('#st-reset')?.addEventListener('click', resetAppearanceToDefault);
    box.querySelectorAll('[data-st-acc]').forEach((orb) => {
      orb.addEventListener('click', () => {
        const hex = orb.getAttribute('data-st-acc');
        persistAppearance({ accentColor: hex }, true);
        box.querySelectorAll('[data-st-acc]').forEach((o) => o.classList.toggle('active', o === orb));
        const hx = box.querySelector('#st-acc-hex');
        const cp = box.querySelector('#st-acc-custom');
        if (hx) hx.textContent = hex;
        if (cp) cp.value = hex;
      });
    });
    const stAccCustom = box.querySelector('#st-acc-custom');
    if (stAccCustom) {
      stAccCustom.addEventListener('input', () => {
        const hex = stAccCustom.value.toUpperCase();
        persistAppearance({ accentColor: hex }, false);
        box.querySelectorAll('[data-st-acc]').forEach((o) => o.classList.toggle('active', o.getAttribute('data-st-acc') === hex));
        const hx = box.querySelector('#st-acc-hex');
        if (hx) hx.textContent = hex;
      });
    }
    box.querySelectorAll('[data-st-tone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-st-tone');
        persistAppearance({ textTone: val }, true);
        box.querySelectorAll('[data-st-tone]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
    box.querySelectorAll('[data-st-bg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-st-bg');
        persistAppearance({ bgType: 'preset', presetId: pid }, true);
        renderStudioDrawer();
      });
    });
    box.querySelector('#st-use-img')?.addEventListener('click', async () => {
      if (!state.wallpaperDataUrl) { state.wallpaperLoaded = false; await ensureWallpaperLoaded(); }
      persistAppearance({ bgType: 'image' }, true);
      renderStudioDrawer();
    });
    const stFile = box.querySelector('#st-file-in');
    box.querySelector('#st-upload')?.addEventListener('click', () => stFile?.click());
    stFile?.addEventListener('change', () => uploadWallpaperFile(stFile.files?.[0]));
    box.querySelector('#st-clear')?.addEventListener('click', clearWallpaperFile);

    const stC1 = box.querySelector('#st-c1');
    const stC2 = box.querySelector('#st-c2');
    const onStGrad = () => persistAppearance({ bgType: 'gradient', color1: stC1?.value || '#D9E7FA', color2: stC2?.value || '#E5E8FA' }, false);
    stC1?.addEventListener('input', onStGrad);
    stC2?.addEventListener('input', onStGrad);
    box.querySelector('#st-ribbons')?.addEventListener('change', (e) => persistAppearance({ showRibbons: Boolean(e.target.checked) }, true));

    box.querySelector('#st-r-blur')?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      const lb = box.querySelector('#st-v-blur');
      if (lb) lb.textContent = `${v}px`;
      persistAppearance({ glassBlur: v }, false);
    });
    box.querySelector('#st-r-op')?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      const lb = box.querySelector('#st-v-op');
      if (lb) lb.textContent = `${v}%`;
      persistAppearance({ glassOpacity: v }, false);
    });
    box.querySelector('#st-r-brd')?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      const lb = box.querySelector('#st-v-brd');
      if (lb) lb.textContent = `${v}%`;
      persistAppearance({ glassBorder: v }, false);
    });
    box.querySelector('#st-r-dim')?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      const lb = box.querySelector('#st-v-dim');
      if (lb) lb.textContent = `${v}%`;
      persistAppearance({ bgDim: v }, false);
    });
    box.querySelector('#st-open-atelier')?.addEventListener('click', () => {
      closeStudioDrawer();
      captureTabRect();
      state.tab = 'chibi';
      render();
    });
    box.querySelector('#st-pet-on')?.addEventListener('change', (e) => {
      setPetEnabled(e.target.checked);
    });
    box.querySelectorAll('[data-st-pet-skin]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sk = btn.getAttribute('data-st-pet-skin');
        if (sk && sk.startsWith('u-')) await ensureActiveCustomChibiLoaded(sk);
        await persistPet({ skin: sk }, true);
        if (state.pet.enabled && state.pet.mode === 'window') {
          bridge.callTool('control_ag_overlay', { action: 'start' }).catch(() => {});
        }
        renderStudioDrawer();
        if (state.tab === 'pricing' || state.tab === 'chibi') render();
      });
    });
    box.querySelector('#st-pet-roam')?.addEventListener('change', (e) => {
      persistPet({ roamEnabled: Boolean(e.target.checked) }, true);
      if (state.tab === 'pricing' || state.tab === 'chibi') render();
    });
    box.querySelector('#st-pet-scale')?.addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      const lb = box.querySelector('#st-v-pscale');
      if (lb) lb.textContent = `${pct}%`;
      persistPet({ scale: pct / 100 }, false);
    });
    box.querySelectorAll('[data-st-pet-mode]').forEach((btn) => {
      btn.addEventListener('click', () => setPetMode(btn.getAttribute('data-st-pet-mode')));
    });
  }

  function renderGlassSelect({ id, value, options, pill = false, ariaLabel = '' }) {
    const selected = options.find((o) => String(o.value) === String(value)) || options[0] || { value: '', label: '' };
    selectRegistry.set(id, { value: selected.value, options });
    return `
      <button type="button" class="gselect-trigger ${pill ? 'pill' : ''} ${openSelectId === id ? 'open' : ''}"
        data-gselect="${esc(id)}" aria-haspopup="listbox" aria-expanded="${openSelectId === id ? 'true' : 'false'}"
        ${ariaLabel ? `aria-label="${esc(ariaLabel)}"` : ''}>
        <span class="gselect-label">${esc(selected.label)}</span>
        ${ICONS.chevronDown}
      </button>
    `;
  }

  function openGlassSelectPopover(id, triggerEl, onChoose) {
    const portal = document.getElementById('portal-root');
    const reg = selectRegistry.get(id);
    if (!portal || !reg) return;

    if (openSelectId === id) {
      closeGlassSelect();
      return;
    }
    closeStudioDrawer();
    closeGlassSelect();
    openSelectId = id;
    openSelectChoose = onChoose;
    openSelectKbIdx = Math.max(0, reg.options.findIndex((o) => String(o.value) === String(reg.value)));
    triggerEl.classList.add('open');
    triggerEl.setAttribute('aria-expanded', 'true');

    const rect = triggerEl.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'gselect-popover';
    pop.setAttribute('role', 'listbox');
    pop.innerHTML = `<div class="gselect-list">${reg.options.map((opt) => {
      const isSel = String(opt.value) === String(reg.value);
      return `
        <button type="button" class="gselect-opt ${isSel ? 'selected' : ''}" role="option"
          aria-selected="${isSel ? 'true' : 'false'}" data-gopt="${esc(opt.value)}">
          <span class="gselect-opt-text">${esc(opt.label)}</span>
          ${opt.sub ? `<span class="gselect-opt-sub">${esc(opt.sub)}</span>` : ''}
          ${isSel ? ICONS.check : ''}
        </button>
      `;
    }).join('')}</div>`;

    portal.appendChild(pop);

    const popW = Math.max(rect.width, Math.min(290, pop.offsetWidth || 200));
    pop.style.width = `${popW}px`;
    const left = Math.max(10, Math.min(window.innerWidth - popW - 10, rect.left));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const popH = Math.min(288, pop.scrollHeight + 12);
    const top = spaceBelow >= popH || spaceBelow >= rect.top
      ? rect.bottom + 6
      : Math.max(10, rect.top - popH - 6);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;

    pop.querySelectorAll('[data-gopt]').forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => {
        openSelectKbIdx = idx;
        pop.querySelectorAll('.kb-focus').forEach((n) => n.classList.remove('kb-focus'));
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = btn.getAttribute('data-gopt');
        closeGlassSelect();
        onChoose(val);
      });
    });
  }

  document.addEventListener('click', (e) => {
    if (openSelectId && !e.target.closest('.gselect-popover') && !e.target.closest('.gselect-trigger')) {
      closeGlassSelect();
    }
    if (state.studioOpen && !e.target.closest('.studio-drawer') && !e.target.closest('#btn-open-bg')) {
      closeStudioDrawer();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (openSelectId) closeGlassSelect();
      if (state.studioOpen) closeStudioDrawer();
      return;
    }
    if (!openSelectId) return;
    const pop = document.querySelector('#portal-root .gselect-popover');
    if (!pop) return;
    const opts = Array.from(pop.querySelectorAll('[data-gopt]'));
    if (!opts.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openSelectKbIdx = e.key === 'ArrowDown'
        ? (openSelectKbIdx + 1) % opts.length
        : (openSelectKbIdx - 1 + opts.length) % opts.length;
      opts.forEach((b, i) => b.classList.toggle('kb-focus', i === openSelectKbIdx));
      opts[openSelectKbIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && openSelectKbIdx >= 0 && opts[openSelectKbIdx]) {
      e.preventDefault();
      const val = opts[openSelectKbIdx].getAttribute('data-gopt');
      const fn = openSelectChoose;
      closeGlassSelect();
      if (fn) fn(val);
    }
  });
  window.addEventListener('scroll', (e) => {
    if (!openSelectId) return;
    if (e.target && e.target.closest && e.target.closest('.gselect-popover')) return;
    closeGlassSelect();
  }, true);

  function applyAppearanceToDom() {
    const a = state.appearance || {};
    const docEl = document.documentElement;
    const scene = document.getElementById('liquid-scene');
    const sceneImg = document.getElementById('scene-img');
    const sceneSvg = document.getElementById('scene-svg');

    docEl.dataset.customThemeLock = '1';
    const hasPhoto = a.bgType === 'image' && Boolean(state.wallpaperDataUrl);
    docEl.dataset.hasPhoto = hasPhoto ? '1' : '0';

    const blurPx = Math.max(4, Math.min(44, Number(a.glassBlur) || 26));
    const rawAlpha = Math.max(0.15, Math.min(0.90, (Number(a.glassOpacity) || 52) / 100));
    const effAlpha = hasPhoto ? Math.max(0.54, rawAlpha) : rawAlpha;
    const alphaLow = hasPhoto ? Math.max(0.46, effAlpha - 0.06) : Math.max(0.14, effAlpha - 0.14);
    const rimAlpha = Math.max(0, Math.min(0.85, ((Number(a.glassBorder) || 0) / 100) * 0.85));
    const dim = Math.max(0, Math.min(0.70, (Number(a.bgDim) || 0) / 100));

    docEl.style.setProperty('--glass-blur', `${blurPx}px`);
    docEl.style.setProperty('--glass-alpha', effAlpha.toFixed(2));
    docEl.style.setProperty('--glass-alpha-low', alphaLow.toFixed(2));
    docEl.style.setProperty('--rim-alpha', rimAlpha.toFixed(2));
    docEl.style.setProperty('--scene-dim', dim.toFixed(2));

    let autoTheme = 'light';
    if (hasPhoto) {
      if (sceneImg) {
        sceneImg.style.backgroundImage = `url("${state.wallpaperDataUrl}")`;
        sceneImg.classList.add('active');
      }
      if (sceneSvg) sceneSvg.classList.toggle('hidden', !a.showRibbons);
      const effLum = wallpaperLum != null ? wallpaperLum * (1 - dim) : (dim >= 0.35 ? 80 : 185);
      autoTheme = effLum < 130 ? 'dark' : 'light';
    } else if (a.bgType === 'gradient') {
      if (sceneImg) { sceneImg.classList.remove('active'); sceneImg.style.backgroundImage = ''; }
      if (sceneSvg) sceneSvg.classList.toggle('hidden', !a.showRibbons);
      const c1 = a.color1 || '#D9E7FA';
      const c2 = a.color2 || '#E5E8FA';
      docEl.style.setProperty('--scene-base', `linear-gradient(145deg, ${c1} 0%, ${c2} 100%)`);
      docEl.style.setProperty('--scene-bloom-1', c1);
      docEl.style.setProperty('--scene-bloom-2', c2);
      docEl.style.setProperty('--scene-bloom-3', c1);
      docEl.style.setProperty('--scene-bloom-4', c2);
      docEl.style.setProperty('--ribbon-a', c1);
      docEl.style.setProperty('--ribbon-b', c2);
      docEl.style.setProperty('--ribbon-c', c1);
      docEl.style.setProperty('--ribbon-d', c2);
      docEl.style.setProperty('--ribbon-e', c1);
      const lum = (hex) => {
        const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
        if (!m) return 200;
        return 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16);
      };
      const avgLum = ((lum(c1) + lum(c2)) / 2) * (1 - dim);
      autoTheme = avgLum < 122 ? 'dark' : 'light';
    } else {
      const preset = BG_PRESETS[a.presetId] || BG_PRESETS['liquid-blue'];
      if (sceneImg) { sceneImg.classList.remove('active'); sceneImg.style.backgroundImage = ''; }
      if (sceneSvg) sceneSvg.classList.toggle('hidden', !a.showRibbons);
      docEl.style.setProperty('--scene-base', preset.base);
      for (const [k, v] of Object.entries(preset.vars)) {
        docEl.style.setProperty(k, v);
      }
      autoTheme = preset.dark || dim >= 0.42 ? 'dark' : 'light';
    }

    const finalTheme = a.textTone === 'light' ? 'light' : a.textTone === 'dark' ? 'dark' : autoTheme;
    docEl.setAttribute('data-theme', finalTheme);
    docEl.style.colorScheme = finalTheme;

    // Apply custom accent color with dark/light legibility guard (--accent-text)
    const pal = deriveAccentPalette(a.accentColor, finalTheme === 'dark');
    docEl.style.setProperty('--accent', pal.hex);
    docEl.style.setProperty('--accent-hi', pal.hi);
    docEl.style.setProperty('--accent-lo', pal.lo);
    docEl.style.setProperty('--accent-text', pal.text);
    docEl.style.setProperty('--accent-rgb', pal.rgb);
    docEl.style.setProperty('--accent-fg', pal.fg);

    if (scene) scene.style.background = getComputedStyle(docEl).getPropertyValue('--scene-base');
  }

  async function ensureWallpaperLoaded() {
    if (state.wallpaperLoaded) return;
    if (!state.appearance?.hasCustomImage && state.appearance?.bgType !== 'image') return;
    state.wallpaperLoaded = true;
    try {
      const res = await bridge.callTool('get_wallpaper', {});
      if (res?.dataUrl) {
        state.wallpaperDataUrl = res.dataUrl;
        sampleImageLuminance(res.dataUrl);
        applyAppearanceToDom();
        if (state.tab === 'pricing') render();
        if (state.studioOpen) renderStudioDrawer();
      }
    } catch {
      // Ignore if unavailable.
    }
  }

  function compressImageToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          const maxDim = 1600;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          let out = canvas.toDataURL('image/jpeg', 0.82);
          if (out.length > 680_000) out = canvas.toDataURL('image/jpeg', 0.65);
          resolve(out);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function captureTabRect() {
    const activeEl = root.querySelector('.tabs .tab.active');
    if (activeEl) {
      lastTabRect = { left: activeEl.offsetLeft, width: activeEl.offsetWidth };
    }
  }

  function positionTabIndicator() {
    const ind = root.querySelector('.tab-indicator');
    const activeEl = root.querySelector('.tabs .tab.active');
    if (!ind || !activeEl) return;
    const targetLeft = activeEl.offsetLeft;
    const targetWidth = activeEl.offsetWidth;

    if (lastTabRect && (lastTabRect.left !== targetLeft || lastTabRect.width !== targetWidth)) {
      ind.style.transition = 'none';
      ind.style.transform = `translateX(${lastTabRect.left}px)`;
      ind.style.width = `${lastTabRect.width}px`;
      void ind.offsetWidth;
      ind.style.transition = 'transform 0.36s var(--spring), width 0.36s var(--spring)';
    } else {
      ind.style.transition = 'none';
    }
    ind.style.transform = `translateX(${targetLeft}px)`;
    ind.style.width = `${targetWidth}px`;
    lastTabRect = { left: targetLeft, width: targetWidth };
  }

  window.addEventListener('resize', () => {
    closeGlassSelect();
    if (state.studioOpen) renderStudioDrawer();
    const ind = root.querySelector('.tab-indicator');
    const activeEl = root.querySelector('.tabs .tab.active');
    if (ind && activeEl) {
      ind.style.transition = 'none';
      ind.style.transform = `translateX(${activeEl.offsetLeft}px)`;
      ind.style.width = `${activeEl.offsetWidth}px`;
      lastTabRect = { left: activeEl.offsetLeft, width: activeEl.offsetWidth };
    }
  });

  function showToast(msg) {
    state.toast = msg;
    render();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { state.toast = null; render(); }, 2600);
  }

  function moneyPrimary(usd, vndRate) {
    const vnd = (Number(usd) || 0) * (vndRate || 25500);
    return state.currency === 'VND' ? fmtVnd(vnd) : fmtUsd(usd);
  }

  function moneySecondary(usd, vndRate) {
    const vnd = (Number(usd) || 0) * (vndRate || 25500);
    return state.currency === 'VND' ? fmtUsd(usd) : fmtVnd(vnd);
  }

  let lastPointerInteractionMs = 0;
  let lastHeavyPollMs = 0;
  root.addEventListener('pointerdown', () => { lastPointerInteractionMs = Date.now(); }, true);

  const isEditingNow = () => {
    if (openSelectId || state.studioOpen || state.atelierBusy) return true;
    if (state.tab === 'chibi' && state.atelierTab === 'creator') return true;
    if ((Date.now() - lastPointerInteractionMs) < 1200) return true;
    const ae = document.activeElement;
    return Boolean(ae && /^(INPUT|TEXTAREA)$/i.test(ae.tagName));
  };

  function formatOverlayRamText(ovHealth, ramLimit, isVi) {
    if (!ovHealth?.running) {
      return isVi ? `Zero-Bloat Engine ≤ ${ramLimit} MB · Lazy LRU` : `Zero-Bloat Engine <= ${ramLimit} MB · Lazy LRU`;
    }
    const fpsStr = ovHealth.fps ? ` · ${ovHealth.fps}fps` : '';
    const frStr = ovHealth.cachedFrames ? ` · ${ovHealth.cachedFrames}f` : '';
    const ecoStr = ovHealth.ecoMode
      ? (ovHealth.sysRamPct >= 80 ? ` · Eco (${ovHealth.sysRamPct}%)` : ' · Eco')
      : '';
    return `RAM: ${ovHealth.ramMb || 0}/${ovHealth.budgetMb || ramLimit} MB · ${ovHealth.decodePx || 112}px${fpsStr}${frStr}${ecoStr}`;
  }

  function releaseCreatorCanvases(slotsObj) {
    if (!slotsObj || typeof slotsObj !== 'object') return;
    for (const sl of Object.values(slotsObj)) {
      if (sl?.canvas) { try { sl.canvas.width = 0; sl.canvas.height = 0; } catch {} }
      if (sl?.rawCanvas) { try { sl.rawCanvas.width = 0; sl.rawCanvas.height = 0; } catch {} }
    }
  }

  function patchLiveSquadRamBadge() {
    const el = root.querySelector('#squad-ram-badge');
    if (!el) return;
    const ovHealth = state.petLive?.overlayHealth || null;
    const ramLimit = Math.max(60, Math.min(180, Number(state.pet?.ramLimitMb) || 85));
    const isVi = state.lang === 'vi';
    el.className = `tag ${(ovHealth?.guarded || ovHealth?.ecoMode) ? 'warn' : 'accent'}`;
    el.innerHTML = `${ICONS.shield} ${formatOverlayRamText(ovHealth, ramLimit, isVi)}`;
  }

  if (typeof document !== 'undefined') {
    const syncBgPause = () => {
      document.body?.classList?.toggle('perf-paused', document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', syncBgPause);
    syncBgPause();
  }

  const computeSig = (sum, q, act) =>
    `${sum?.totals?.steps || 0}:${Math.round(sum?.totals?.totalTokens || 0)}:${q?.window5h?.steps || 0}:${act?.stepCount || 0}`;

  async function refreshSummarySilentKeepScroll() {
    if (liveInFlight) return;
    liveInFlight = true;
    try {
      const [summary, quota] = await Promise.all([
        bridge.callTool('get_usage_summary', {
          days: state.days,
          surface: state.surface,
          project: state.project,
          includeLegacyEstimated: state.includeLegacyEstimated,
          limitSessions: 80
        }),
        bridge.callTool('get_quota_status', {})
      ]);
      state.summary = summary;
      state.quota = quota;
      if (summary?.todayTotals) state.todayTotals = summary.todayTotals;
      if (isEditingNow()) deferredLiveRender = true;
      else { animateBarsNext = false; render(); }
    } catch {
      // ignore
    } finally {
      liveInFlight = false;
    }
  }

  let lastAgUsageMtime = 0;
  let lastPricingMtime = 0;
  let overlayTypingTimer = null;

  function notifyCompanionTyping(text, modelId) {
    if (petWidget) {
      petWidget.notifyTyping({ text, modelId: modelId || state.optModel });
    }
    if (state.pet.enabled && state.pet.mode === 'window') {
      clearTimeout(overlayTypingTimer);
      overlayTypingTimer = setTimeout(() => {
        bridge.callTool('notify_typing', {
          text: String(text || '').slice(0, 600),
          modelId: modelId || state.optModel,
          lang: state.lang
        }).catch(() => {});
      }, 280);
    }
  }

  function applyStampSettings(stamp) {
    if (!stamp) return false;
    let uiNeedsRender = false;
    if (stamp.activeProjectId && stamp.activeProjectId !== state.detectedProjectId) {
      state.detectedProjectId = stamp.activeProjectId;
      uiNeedsRender = true;
    }
    if (stamp.pet) {
      applyIncomingPetSettings(stamp.pet);
      //Also render Header/Overview if Chibi enabled/mode changed externally via Overlay right-click!
      if (stamp.pricingMtime && stamp.pricingMtime !== lastPricingMtime) {
        uiNeedsRender = true;
      }
    }
    if (stamp.quotaGuard && (!petSaveInFlight && Date.now() >= petDirtyUntil)) {
      if (stamp.quotaGuard.mode && stamp.quotaGuard.mode !== state.quotaGuard?.mode) {
        state.quotaGuard = { ...state.quotaGuard, ...stamp.quotaGuard };
        if (state.quota) state.quota.quotaGuard = { ...state.quotaGuard };
        uiNeedsRender = true;
      }
    }
    if (stamp.pricingMtime) lastPricingMtime = stamp.pricingMtime;
    return uiNeedsRender;
  }

  async function refreshLiveSilent() {
    if (!state.autoRefresh || state.loading || liveInFlight) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    liveInFlight = true;
    try {
      liveTickCount++;
      const forceFallback = liveTickCount % 24 === 0; // fallback scan every ~30s for CLI
      const stamp = await bridge.callTool('get_live_stamp', { project: (state.pet?.projectScope && state.pet.projectScope !== 'all') ? state.pet.projectScope : 'all' });
      const settingsChangedUi = applyStampSettings(stamp);
      if (stamp?.petState) {
        state.petLive = { ...state.petLive, ...stamp.petState };
        syncPetWidget();
        patchLiveSquadRamBadge();
      }
      const key = `${stamp?.liveMtime || 0}:${stamp?.liveSteps || 0}:${stamp?.activeProjectId || ''}:${stamp?.activeConversationId || ''}`;
      const hookChanged = key !== lastLiveStamp;
      if (hookChanged) lastLiveStamp = key;

      const agUsageChanged = Boolean(stamp?.agUsageMtime && stamp.agUsageMtime !== lastAgUsageMtime);
      if (stamp?.agUsageMtime) lastAgUsageMtime = stamp.agUsageMtime;

      if (!hookChanged && !agUsageChanged && !forceFallback) {
        if (settingsChangedUi && !isEditingNow()) {
          animateBarsNext = false;
          render();
        }
        return;
      }

      const nowMs = Date.now();
      if (agUsageChanged && !hookChanged && !forceFallback) {
        const quota = await bridge.callTool('get_quota_status', {});
        state.quota = quota;
        syncPetWidget();
        if (isEditingNow() || state.tab === 'chibi') deferredLiveRender = true;
        else { animateBarsNext = false; render(); }
        return;
      }

      // Throttle heavy summary/quota RPCs to <= once per 4.5s to keep MCP responsive and prevent Sessions row detachment
      if (!forceFallback && (nowMs - lastHeavyPollMs) < 4500) {
        if (settingsChangedUi && !isEditingNow()) {
          animateBarsNext = false;
          render();
        }
        return;
      }
      lastHeavyPollMs = nowMs;

      const [summary, quota, active] = await Promise.all([
        bridge.callTool('get_usage_summary', {
          days: state.days,
          surface: state.surface,
          project: state.project,
          includeLegacyEstimated: state.includeLegacyEstimated,
          limitSessions: 80
        }),
        bridge.callTool('get_quota_status', {}),
        state.project === 'all'
          ? bridge.callTool('get_conversation_cost', { includeSteps: false }).catch(() => null)
          : Promise.resolve(null)
      ]);
      const newSig = computeSig(summary, quota, active || state.activeSession);
      if (newSig === lastDataSig && !settingsChangedUi) return;
      lastDataSig = newSig;
      state.summary = summary;
      state.quota = quota;
      if (summary?.todayTotals) state.todayTotals = summary.todayTotals;
      else if (state.days === 1 && summary?.totals) state.todayTotals = summary.totals;
      if (active) state.activeSession = active;
      if (quota?.latestActiveSession?.modelId && !isEditingNow()) {
        state.optModel = quota.latestActiveSession.modelId;
      }

      if (isEditingNow() || state.tab === 'chibi' || state.tab === 'calculator') {
        deferredLiveRender = true;
      } else {
        animateBarsNext = false;
        render();
      }
    } catch {
      // Non-fatal background sync error.
    } finally {
      liveInFlight = false;
    }
  }

  if (typeof bridge.onLivePush === 'function') {
    bridge.onLivePush((data) => {
      if (!data || !state.autoRefresh) return;
      if (data.quota) state.quota = data.quota;
      if (data.activeSession) state.activeSession = data.activeSession;
      if (data.catalog?.settings?.pet) {
        applyIncomingPetSettings(data.catalog.settings.pet);
      }
      if (data.petState) {
        state.petLive = { ...state.petLive, ...data.petState };
        syncPetWidget();
      }
      if (state.project === 'all' && state.days === 30 && state.surface === 'all') {
        if (data.summary) state.summary = data.summary;
        if (data.todayTotals) state.todayTotals = data.todayTotals;
        if (isEditingNow()) deferredLiveRender = true;
        else { animateBarsNext = false; render(); }
      } else {
        refreshSummarySilentKeepScroll();
      }
    });
  }

  if (!bridge.isLivePush) {
    setInterval(refreshLiveSilent, 1250);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') refreshLiveSilent();
    });
  } else {
    // Fast 1200ms 1:1 pet & settings poller inside Antigravity IDE so Shin reacts crisply to thinking/coding/menu intents
    setInterval(async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const stamp = await bridge.callTool('get_live_stamp', { project: (state.pet?.projectScope && state.pet.projectScope !== 'all') ? state.pet.projectScope : 'all' });
        const uiNeedsRender = applyStampSettings(stamp);
        if (stamp?.petState) {
          state.petLive = { ...state.petLive, ...stamp.petState };
          if (state.pet.enabled) syncPetWidget();
          patchLiveSquadRamBadge();
        }
        if (uiNeedsRender && !isEditingNow()) {
          animateBarsNext = false;
          render();
        }
      } catch {}
    }, 1200);
  }
  document.addEventListener('focusout', () => {
    if (deferredLiveRender && !isEditingNow()) {
      deferredLiveRender = false;
      animateBarsNext = false;
      render();
    }
  });

  async function refreshSummary() {
    state.loading = true;
    render();
    try {
      const [summary, quota] = await Promise.all([
        bridge.callTool('get_usage_summary', {
          days: state.days,
          surface: state.surface,
          project: state.project,
          includeLegacyEstimated: state.includeLegacyEstimated,
          limitSessions: 80
        }),
        bridge.callTool('get_quota_status', {})
      ]);
      state.summary = summary;
      state.quota = quota;
      if (summary.todayTotals) state.todayTotals = summary.todayTotals;
      else if (state.days === 1) state.todayTotals = summary.totals;
    } catch (err) {
      showToast((state.lang === 'vi' ? 'Lỗi tải dữ liệu: ' : 'Refresh error: ') + (err?.message || err));
    } finally {
      state.loading = false;
      animateBarsNext = true;
      render();
    }
  }

  let optDebounceTimer = null;

  async function updateQuotaGuard(patch) {
    const prevGuard = { ...state.quotaGuard };
    state.quotaGuard = { ...state.quotaGuard, ...patch };
    render();
    try {
      const updated = await bridge.callTool('update_pricing', {
        settings: { quotaGuard: state.quotaGuard }
      });
      if (updated?.settings?.quotaGuard) {
        state.quotaGuard = { ...state.quotaGuard, ...updated.settings.quotaGuard };
      }
      if (state.quota) state.quota.quotaGuard = { ...state.quotaGuard };
      const modeNameVi = state.quotaGuard.mode === 'strict' ? 'Tiết kiệm gắt' : state.quotaGuard.mode === 'smart' ? 'Cân bằng' : 'Tắt';
      const modeNameEn = state.quotaGuard.mode === 'strict' ? 'Strict' : state.quotaGuard.mode === 'smart' ? 'Balanced' : 'Off';
      if (patch.mode) {
        showToast(state.lang === 'vi'
          ? `Quota Guard: ${modeNameVi} (áp dụng tự động cho các phiên chat)`
          : `Quota Guard: ${modeNameEn}`);
      }
      render();
    } catch (err) {
      state.quotaGuard = prevGuard;
      render();
      showToast('Error: ' + (err?.message || err));
    }
  }

  async function runOptimizePrompt({ inPlace = false } = {}) {
    const prompt = (state.optPrompt || '').trim();
    if (!prompt) {
      state.optResult = null;
      if (inPlace) {
        const resMount = root.querySelector('#opt-results-mount');
        const chipMount = root.querySelector('#opt-file-chips-mount');
        if (resMount) resMount.innerHTML = '';
        if (chipMount) chipMount.innerHTML = renderOptFileChipsHtml();
        bindOptInPlaceControls();
        return;
      }
      render();
      return;
    }
    try {
      const ctxTok = state.optUseActiveCtx
        ? (state.quota?.latestActiveSession?.peakContextTokens || state.activeSession?.peakContextTokens || 0)
        : Number(state.optCtxTokens || 0);
      const hasLiveGroups = Array.isArray(state.quota?.liveUsage?.groups) && state.quota.liveUsage.groups.length > 0;
      const optPayload = {
        prompt,
        plan: state.quota?.plan?.id || state.catalog?.settings?.subscriptionPlan || 'pro',
        currentModel: state.optModel,
        currentContextTokens: ctxTok,
        projectId: state.project !== 'all' ? state.project : (state.detectedProjectId || undefined),
        pinnedFiles: state.optPinnedFiles,
        lang: state.lang
      };
      if (!hasLiveGroups) {
        if (state.quota?.window5h?.remainingPct != null) optPayload.remaining5hPct = state.quota.window5h.remainingPct;
        if (state.quota?.window7d?.remainingPct != null) optPayload.remaining7dPct = state.quota.window7d.remainingPct;
      }
      state.optResult = await bridge.callTool('optimize_prompt', optPayload);
      if (inPlace) {
        const resMount = root.querySelector('#opt-results-mount');
        const chipMount = root.querySelector('#opt-file-chips-mount');
        if (resMount && chipMount) {
          const vndRate = state.quota?.vndPerUsd || state.catalog?.settings?.vndPerUsd || 26075;
          chipMount.innerHTML = renderOptFileChipsHtml();
          resMount.innerHTML = renderOptResultHtml(state.optResult, vndRate, COPY[state.lang]);
          bindOptInPlaceControls();
          return;
        }
      }
      render();
    } catch (err) {
      if (!inPlace) {
        showToast((state.lang === 'vi' ? 'Lỗi phân tích: ' : 'Analyze error: ') + (err?.message || err));
      }
    }
  }

  function bindOptInPlaceControls() {
    root.querySelectorAll('[data-pin-file]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const fp = chip.getAttribute('data-pin-file');
        if (!fp) return;
        const idx = state.optPinnedFiles.indexOf(fp);
        if (idx >= 0) {
          state.optPinnedFiles.splice(idx, 1);
        } else {
          state.optPinnedFiles.push(fp);
        }
        if (state.optPrompt.trim()) {
          runOptimizePrompt({ inPlace: true });
        } else {
          state.optPrompt = `@${fp} `;
          render();
          const inp = root.querySelector('#opt-input');
          if (inp) {
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
          }
        }
      });
    });

    const btnOptCopy = root.querySelector('#btn-opt-copy');
    if (btnOptCopy && state.optResult?.optimizedPrompt) {
      btnOptCopy.addEventListener('click', async () => {
        const text = state.optResult.optimizedPrompt;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
          } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          }
          showToast(COPY[state.lang].optCopied);
        } catch {
          showToast(state.lang === 'vi' ? 'Hãy bôi đen và Ctrl+C khung prompt.' : 'Select text and press Ctrl+C.');
        }
      });
    }

    const btnOptSend = root.querySelector('#btn-opt-send');
    if (btnOptSend && state.optResult?.optimizedPrompt && bridge.sendMessage) {
      btnOptSend.addEventListener('click', async () => {
        try {
          await bridge.sendMessage(state.optResult.optimizedPrompt);
          showToast(state.lang === 'vi' ? 'Đã gửi prompt vào ô chat.' : 'Sent prompt to chat.');
        } catch (err) {
          showToast((state.lang === 'vi' ? 'Không gửi được: ' : 'Send failed: ') + (err?.message || err));
        }
      });
    }
  }

  let calcLiveTimer = null;
  async function runCompare(opts = {}) {
    try {
      const payload = state.calcMode === 'paste'
        ? {
            inputText: state.calcTextIn || 'Refactor the authentication middleware to support key rotation.',
            outputText: state.calcTextOut || '',
            outputTokens: state.calcTextOut ? 0 : Math.max(800, Math.round(estTokensClient(state.calcTextIn || 'x') * 0.5)),
            cacheReadTokens: 0,
            baselineModel: state.calcBaseline
          }
        : {
            inputTokens: Number(state.calcIn) || 0,
            cacheReadTokens: Number(state.calcCache) || 0,
            outputTokens: Number(state.calcOut) || 0,
            baselineModel: state.calcBaseline
          };
      state.calcResult = await bridge.callTool('calculate_cost', payload);
      if (opts.inPlaceOnly && state.tab === 'calculator') {
        const slot = root.querySelector('#calc-results-slot');
        if (slot) {
          const t = COPY[state.lang];
          const vndRate = state.catalog?.settings?.vndPerUsd || 26075;
          slot.innerHTML = renderCalcResultsHtml(state.calcResult, vndRate, t);
          return;
        }
      }
      render();
    } catch (err) {
      showToast((state.lang === 'vi' ? 'Lỗi tính chi phí: ' : 'Calculation error: ') + (err?.message || err));
    }
  }

  async function openSessionDetail(conversationId) {
    try {
      state.selectedSession = await bridge.callTool('get_conversation_cost', {
        conversationId,
        includeSteps: true
      });
      render();
    } catch (err) {
      showToast((state.lang === 'vi' ? 'Không đọc được phiên: ' : 'Session error: ') + (err?.message || err));
    }
  }

  bridge.onInitialData((data) => {
    if (!data) return;
    if (data.initialTab) state.tab = data.initialTab;
    if (data.detectedProjectId) state.detectedProjectId = data.detectedProjectId;
    if (data.capabilities && typeof data.capabilities === 'object') {
      state.capabilities = data.capabilities;
    }
    if (data.summary) {
      state.summary = data.summary;
      state.days = data.summary.filter?.days ?? state.days;
      state.surface = data.summary.filter?.surface ?? state.surface;
      state.project = data.summary.filter?.project ?? 'all';
      state.includeLegacyEstimated = Boolean(data.summary.filter?.includeLegacyEstimated);
    }
    if (data.todayTotals) state.todayTotals = data.todayTotals;
    if (data.activeSession) state.activeSession = data.activeSession;
    if (data.quota) {
      state.quota = data.quota;
      if (data.quota.latestActiveSession?.modelId) {
        state.optModel = data.quota.latestActiveSession.modelId;
      }
      if (data.quota.latestActiveSession?.peakContextTokens) {
        state.optCtxTokens = data.quota.latestActiveSession.peakContextTokens;
      }
      if (data.quota.quotaGuard) {
        state.quotaGuard = { ...state.quotaGuard, ...data.quota.quotaGuard };
      }
    }
    if (data.petState) {
      state.petLive = { ...state.petLive, ...data.petState };
    }
    if (Array.isArray(data.customChibis)) {
      state.customChibis = data.customChibis;
    }
    if (data.catalog) {
      state.catalog = data.catalog;
      if (data.catalog.settings?.quotaGuard) {
        state.quotaGuard = { ...state.quotaGuard, ...data.catalog.settings.quotaGuard };
      }
      if (data.catalog.settings?.appearance) {
        state.appearance = { ...state.appearance, ...data.catalog.settings.appearance };
      }
      if (data.catalog.settings?.pet) {
        state.pet = { ...state.pet, ...data.catalog.settings.pet };
      }
    }
    if (state.pet.skin && state.pet.skin.startsWith('u-')) {
      ensureActiveCustomChibiLoaded(state.pet.skin);
    }
    hostThemeFallback = document.documentElement.dataset.hostTheme || document.documentElement.getAttribute('data-theme') || 'light';
    lastDataSig = `${state.summary?.totals?.steps || 0}:${Math.round(state.summary?.totals?.totalTokens || 0)}:${state.quota?.window5h?.steps || 0}:${state.activeSession?.stepCount || 0}`;
    applyAppearanceToDom();
    ensureWallpaperLoaded();
    state.loading = false;
    render();
    syncPetWidget();
    if (state.pet.enabled && state.pet.mode === 'window') {
      bridge.callTool('control_ag_overlay', { action: 'start' }).catch(() => {});
    }
    if (!state.calcResult) runCompare();
  });
  if (typeof bridge.onCapabilitiesReady === 'function') {
    bridge.onCapabilitiesReady(() => {
      if (state.tab === 'quota' && state.optResult) render();
    });
  }

  function getCalloutText(summary, vndRate) {
    const models = summary.byModel || [];
    const heavy = models.find((m) => m.id === 'gemini-4-carbon' || m.id === 'claude-opus-5-5' || m.id === 'claude-opus-4-6');
    if (heavy && heavy.costSharePct >= 25) {
      const estSave = heavy.totalCostUsd * 0.62;
      return state.lang === 'vi'
        ? `<strong>Tối ưu chi phí:</strong> ${esc(heavy.label)} chiếm <strong>${heavy.costSharePct.toFixed(1)}%</strong> tổng chi phí. Chuyển các tác vụ ngắn sang Gemini 4 Hydrogen ước tính tiết kiệm khoảng <strong>${moneyPrimary(estSave, vndRate)}</strong>.`
        : `<strong>Cost note:</strong> ${esc(heavy.label)} accounts for <strong>${heavy.costSharePct.toFixed(1)}%</strong> of spend. Routing routine tasks to Gemini 4 Hydrogen saves roughly <strong>${moneyPrimary(estSave, vndRate)}</strong>.`;
    }
    const tot = summary.totals;
    if (tot.cacheHitRate >= 70) {
      return state.lang === 'vi'
        ? `<strong>Hiệu quả cache:</strong> Tỷ lệ tái sử dụng đạt <strong>${tot.cacheHitRate.toFixed(1)}%</strong>, giảm <strong>${moneyPrimary(tot.cacheSavingsUsd, vndRate)}</strong> so với gửi input mới hoàn toàn.`
        : `<strong>Cache efficiency:</strong> <strong>${tot.cacheHitRate.toFixed(1)}%</strong> prompt reuse saved <strong>${moneyPrimary(tot.cacheSavingsUsd, vndRate)}</strong> versus uncached input.`;
    }
    return null;
  }

  function renderDailyChart(daily, vndRate) {
    const t = COPY[state.lang];
    if (!daily || daily.length === 0) {
      return `<div class="empty">${t.noData}</div>`;
    }
    const sliced = daily.slice(-24);
    const maxUsd = Math.max(...sliced.map((d) => d.totalCostUsd), 0.0001);
    let peakIdx = 0;
    for (let i = 1; i < sliced.length; i++) {
      if (sliced[i].totalCostUsd > sliced[peakIdx].totalCostUsd) peakIdx = i;
    }

    const fmtAxis = (valUsd) => {
      if (valUsd <= 0) return '0';
      if (state.currency === 'VND') {
        const v = valUsd * vndRate;
        if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
        if (v >= 1e3) return `${Math.round(v / 1e3)}K`;
        return `${Math.round(v)}₫`;
      }
      if (valUsd >= 1000) return `$${(valUsd / 1e3).toFixed(1)}K`;
      if (valUsd >= 10) return `$${valUsd.toFixed(0)}`;
      return `$${valUsd.toFixed(2)}`;
    };

    const yTicks = [1, 0.5, 0].map((frac) => fmtAxis(maxUsd * frac));
    const totalSliceUsd = sliced.reduce((acc, d) => acc + (d.totalCostUsd || 0), 0) || 1;
    const densityClass = sliced.length >= 12 ? 'dense' : sliced.length <= 5 ? 'sparse' : '';

    const colsHtml = sliced.map((d, idx) => {
      const pct = Math.max(4, Math.min(100, ((d.totalCostUsd || 0) / maxUsd) * 100));
      const lbl = d.day.slice(5);
      const showLbl = sliced.length <= 8 || idx % Math.ceil(sliced.length / 7) === 0 || idx === sliced.length - 1;
      const delay = Math.min(260, idx * 14);
      const isPeak = idx === peakIdx && d.totalCostUsd > 0;
      const sharePct = ((d.totalCostUsd || 0) / totalSliceUsd * 100).toFixed(1);
      const peakVal = isPeak ? fmtAxis(d.totalCostUsd) + (state.currency === 'VND' && d.totalCostUsd * vndRate >= 1000 ? '₫' : '') : '';
      return `
        <div class="bchart-col"
          data-tip-day="${esc(d.day)}"
          data-tip-pri="${esc(moneyPrimary(d.totalCostUsd, vndRate))}"
          data-tip-sec="${esc(moneySecondary(d.totalCostUsd, vndRate))}"
          data-tip-tok="${esc(fmtTok(d.totalTokens))}"
          data-tip-steps="${d.steps}"
          data-tip-share="${sharePct}">
          ${isPeak ? `<span class="bchart-peak-tag">${esc(peakVal)}</span>` : ''}
          <div class="bchart-bar ${isPeak ? 'peak' : ''} ${animateBarsNext ? 'bar-reveal' : ''}" style="height:${pct.toFixed(1)}%;--bar-delay:${delay}ms;"></div>
          ${showLbl ? `<span class="bchart-x-lbl">${esc(lbl)}</span>` : ''}
        </div>
      `;
    }).join('');

    return `
      <div class="bchart-wrap" id="daily-chart-box">
        <div class="chart-tooltip" id="chart-tip"></div>
        <div class="bchart-body">
          <div class="bchart-yaxis">
            ${yTicks.map((lbl) => `<span class="bchart-y-lbl">${esc(lbl)}</span>`).join('')}
          </div>
          <div class="bchart-plot">
            <div class="bchart-gridlines">
              <div class="bchart-gridline"></div>
              <div class="bchart-gridline"></div>
              <div class="bchart-gridline"></div>
            </div>
            <div class="bchart-bars ${densityClass}">
              ${colsHtml}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderModelDistRowsHtml(rows, vndRate, t, isSplitVariant) {
    if (!rows || rows.length === 0) {
      return `<tr><td colspan="7" class="empty">${t.noData}</td></tr>`;
    }
    return rows.map((m) => {
      const baseName = isSplitVariant ? (m.baseLabel || m.label) : m.label;
      const effBadge = isSplitVariant && m.matched
        ? (m.effortLabel
            ? `<span class="tag ${m.effort === 'xhigh' || m.effort === 'max' ? 'accent' : ''}" style="margin-left:7px;">${esc(m.effortLabel)}</span>`
            : `<span class="tag" style="margin-left:7px;">Standard</span>`)
        : '';
      return `
        <tr>
          <td>
            <span style="font-weight:500;">${esc(baseName)}</span>${effBadge}
            ${!m.matched ? `<span class="tag" style="margin-left:6px;">unpriced</span>` : ''}
          </td>
          <td class="num muted">${m.steps.toLocaleString('en-US')}</td>
          <td class="num muted col-hide-sm">${fmtTok(m.inputTokens)}</td>
          <td class="num muted col-hide-sm">${fmtTok(m.cacheReadTokens)}</td>
          <td class="num muted col-hide-sm">${fmtTok(m.outputTokens)}</td>
          <td class="num">
            <div style="font-weight:600;">${moneyPrimary(m.totalCostUsd, vndRate)}</div>
            <div class="subtle" style="font-size:11px;">${moneySecondary(m.totalCostUsd, vndRate)}</div>
          </td>
          <td class="num">
            <span class="bar-cell">
              <span class="track"><span class="fill" style="width:${Math.min(100, m.costSharePct || 0).toFixed(1)}%"></span></span>
              <span style="min-width:38px;">${(m.costSharePct || 0).toFixed(1)}%</span>
            </span>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderOverview() {
    const t = COPY[state.lang];
    const s = state.summary;
    if (!s) return `<div class="empty">${t.loading}</div>`;
    const tot = s.totals;
    const vndRate = s.settings?.vndPerUsd || 25500;
    const planUsd = Number(s.settings?.subscriptionMonthlyUsd) || 0;
    const planRatio = planUsd > 0 && state.days === 30
      ? ` · ${(tot.totalCostUsd / planUsd).toFixed(1)}x ${s.settings.subscriptionPlan.toUpperCase()}`
      : '';

    const today = state.todayTotals;
    const active = state.project !== 'all'
      ? (s.sessions && s.sessions[0]) || null
      : state.activeSession;
    const callout = getCalloutText(s, vndRate);
    const rows = state.groupByVariant ? s.byRawModel : s.byModel;
    const activeProj = s.activeProject;
    const projList = s.byProject || [];

    // Avoid duplicating "Today" when the active period filter is already Today (days === 1)
    const secondKpi = state.days === 1
      ? {
          label: t.kpiTotalTok,
          value: fmtTok(tot.totalTokens),
          meta: `In ${fmtTok(tot.inputTokens)} · Cache ${fmtTok(tot.cacheReadTokens)} · Out ${fmtTok(tot.outputTokens)}`
        }
      : {
          label: t.kpiToday,
          value: today ? moneyPrimary(today.totalCostUsd, vndRate) : moneyPrimary(0, vndRate),
          meta: today
            ? `${moneySecondary(today.totalCostUsd, vndRate)} · ${today.sessions} ${t.sessionsUnit}`
            : `0 ${t.sessionsUnit}`
        };

    return `
      ${activeProj ? `
        <div class="scope-bar">
          <div class="scope-bar-left">
            ${ICONS.folder}
            <span class="muted">${t.viewingProject}:</span>
            <strong>${esc(activeProj.name)}</strong>
            ${activeProj.folderPath ? `<span class="subtle mono" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(activeProj.folderPath)}</span>` : ''}
          </div>
          <button class="btn" id="btn-clear-project">${t.clearProject}</button>
        </div>
      ` : ''}

      <div class="kpi-grid">
        <div class="kpi clickable" id="kpi-spend">
          <div class="kpi-content">
            <div class="kpi-label">${t.kpiPeriod(state.days)}</div>
            <div class="kpi-value">${moneyPrimary(tot.totalCostUsd, vndRate)}</div>
            <div class="kpi-meta">${moneySecondary(tot.totalCostUsd, vndRate)}${esc(planRatio)}</div>
          </div>
          <div class="kpi-medallion">${ICONS.database}</div>
        </div>
        <div class="kpi clickable" id="kpi-today">
          <div class="kpi-content">
            <div class="kpi-label">${secondKpi.label}</div>
            <div class="kpi-value">${secondKpi.value}</div>
            <div class="kpi-meta">${secondKpi.meta}</div>
          </div>
          <div class="kpi-medallion">${ICONS.calendar}</div>
        </div>
        <div class="kpi clickable" id="kpi-cache">
          <div class="kpi-content">
            <div class="kpi-label">${t.kpiCache}</div>
            <div class="kpi-value">${moneyPrimary(tot.cacheSavingsUsd, vndRate)}</div>
            <div class="kpi-meta">${tot.cacheHitRate.toFixed(1)}% cache hit · ${fmtTok(tot.cacheReadTokens)} tok</div>
          </div>
          <div class="kpi-medallion">${ICONS.zap}</div>
        </div>
        <div class="kpi clickable" id="kpi-latest" data-latest-id="${active ? esc(active.conversationId) : ''}">
          <div class="kpi-content">
            <div class="kpi-label">${t.kpiLatest}</div>
            <div class="kpi-value">${active ? moneyPrimary(active.totalCostUsd, vndRate) : '—'}</div>
            <div class="kpi-meta" title="${active ? esc(active.title) : ''}">${active ? esc(active.title) : '—'}</div>
          </div>
          <div class="kpi-medallion">${ICONS.trendingUp}</div>
        </div>
      </div>

      ${renderOverviewQuotaStrip(vndRate, t)}

      ${callout ? `<div class="callout">${ICONS.info}<span>${callout}</span></div>` : ''}

      <div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">${t.dailyChart}</h2>
          <span class="panel-sub tabular">${s.daily.length} ${t.activeDays} · ${tot.sessions} ${t.sessionsUnit} · ${fmtTok(tot.totalTokens)} tok</span>
        </div>
        ${renderDailyChart(s.daily, vndRate)}
      </div>

      ${!activeProj && projList.length > 0 ? `
        <div class="panel">
          <div class="panel-head">
            <h2 class="panel-title">${t.projectsHead}</h2>
            <span class="panel-sub">${projList.length} ${state.lang === 'vi' ? 'dự án · bấm dòng để lọc riêng' : 'projects · click row to filter'}</span>
          </div>
          ${renderProjectsTableHtml(projList.slice(0, 8), vndRate, t)}
        </div>
      ` : ''}

      <div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">${t.modelTable}</h2>
          <label class="check-inline">
            <input class="ios-switch" type="checkbox" id="chk-variant" ${state.groupByVariant ? 'checked' : ''}/>
            ${t.rawVariantToggle}
          </label>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>${t.colModel}</th>
                <th class="num">${t.colSteps}</th>
                <th class="num col-hide-sm">${t.colIn}</th>
                <th class="num col-hide-sm">${t.colCache}</th>
                <th class="num col-hide-sm">${t.colOut}</th>
                <th class="num">${t.colCost}</th>
                <th class="num">${t.colShare}</th>
              </tr>
            </thead>
            <tbody id="model-dist-tbody">
              ${renderModelDistRowsHtml(rows, vndRate, t, state.groupByVariant)}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderOverviewQuotaStrip(vndRate, t) {
    const q = state.quota;
    if (!q) return '';
    const w5 = q.window5h;
    const w7 = q.window7d;
    const pct5 = w5.enabled && w5.pct != null ? w5.pct : null;
    const rem5 = w5.remainingPct != null ? w5.remainingPct : (pct5 != null ? Math.max(0, 100 - pct5) : null);
    const hasPct7 = w7.pct != null && Number.isFinite(w7.pct);
    const pct7 = hasPct7 ? w7.pct : 0;
    const rem7 = w7.remainingPct != null ? w7.remainingPct : (hasPct7 ? Math.max(0, 100 - pct7) : null);
    const relTxt = w5.enabled && w5.nextReleaseInMinutes != null && w5.nextReleaseInMinutes > 0
      ? (state.lang === 'vi' ? `nhả sau ${fmtMinutes(w5.nextReleaseInMinutes, 'vi')}` : `relief in ${fmtMinutes(w5.nextReleaseInMinutes, 'en')}`)
      : '';
    const safeDaily = q.pacing?.safeDailyPct;
    const safeTxt = safeDaily != null
      ? (state.lang === 'vi' ? ` · <=${safeDaily}%/ngày` : ` · <=${safeDaily}%/d`)
      : '';
    const gm = state.quotaGuard?.mode || 'smart';
    const guardLbl = state.lang === 'vi'
      ? (gm === 'strict' ? 'Guard: Gắt' : gm === 'smart' ? 'Guard: Bật' : 'Guard: Tắt')
      : (gm === 'strict' ? 'Guard: Strict' : gm === 'smart' ? 'Guard: On' : 'Guard: Off');

    const lowLiveGroup = (() => {
      const grps = Array.isArray(q.liveUsage?.groups) ? q.liveUsage.groups : [];
      let worst = null;
      for (const g of grps) {
        const vals = [g.fiveHour?.remainingPct, g.weekly?.remainingPct].filter((v) => v != null && Number.isFinite(v));
        if (!vals.length) continue;
        const m = Math.min(...vals);
        if (m <= 30 && (!worst || m < worst.minRem)) {
          const shortName = g.id === 'claude_gpt' ? 'Claude' : 'Gemini';
          worst = { id: g.id, shortName, minRem: m };
        }
      }
      return worst;
    })();

    return `
      <div class="quota-strip">
        <div class="quota-plan-cluster">
          <span class="quota-plan-icon">${ICONS.gauge}</span>
          <strong>${esc(q.plan.label)}</strong>
          <button class="guard-quick-pill ${gm !== 'off' ? 'on' : ''}" id="btn-cycle-guard" title="${state.lang === 'vi' ? 'Bấm để chuyển chế độ tự động bảo vệ Quota (Tắt / Cân bằng / Gắt)' : 'Click to cycle Quota Guard mode'}">
            ${ICONS.shield} ${esc(guardLbl)}
          </button>
          ${lowLiveGroup
            ? `<button type="button" class="tag accent" data-goto-quota-group="${esc(lowLiveGroup.id)}" style="cursor:pointer;border:1px solid rgba(244,63,94,0.55);" title="${state.lang === 'vi' ? 'Bấm để xem nhóm hạn mức sắp cạn' : 'Click to inspect low quota pool'}">${state.lang === 'vi' ? `${esc(lowLiveGroup.shortName)} còn ${Math.round(lowLiveGroup.minRem)}%` : `${esc(lowLiveGroup.shortName)} ${Math.round(lowLiveGroup.minRem)}% left`}</button>`
            : (q.overallStatus === 'critical' || q.overallStatus === 'exceeded' || q.isLowQuota30
                ? `<span class="tag accent">${state.lang === 'vi' ? 'Quota <= 30%' : 'Low quota'}</span>`
                : '')}
        </div>
        <div class="quota-strip-bars ${pct5 == null ? 'single' : ''}">
          ${pct5 != null ? `
            <div class="meter-inline">
              <div class="meter-head">
                <span class="meter-title">${state.lang === 'vi' ? 'Cửa sổ 5 giờ' : '5h window'}${relTxt ? ` · ${esc(relTxt)}` : ''}</span>
                <span class="meter-num">${pct5.toFixed(0)}% · ${state.lang === 'vi' ? `còn ${rem5.toFixed(0)}%` : `${rem5.toFixed(0)}% left`}</span>
              </div>
              <div class="track wide"><div class="fill ${pct5 >= 70 ? 'accent' : 'navy'}" style="width:${Math.min(100, pct5).toFixed(1)}%"></div></div>
            </div>
          ` : ''}
          <div class="meter-inline">
            <div class="meter-head">
              <span class="meter-title">${state.lang === 'vi' ? 'Trần tuần (7n)' : '7d ceiling'}${esc(safeTxt)}</span>
              <span class="meter-num">${hasPct7 ? `${pct7.toFixed(0)}% · ${state.lang === 'vi' ? `còn ${rem7.toFixed(0)}%` : `${rem7.toFixed(0)}% left`}` : moneyPrimary(w7.usedUsd, vndRate)}</span>
            </div>
            <div class="track wide"><div class="fill ${pct7 >= 70 ? 'accent' : 'navy'}" style="width:${Math.min(100, pct7).toFixed(1)}%"></div></div>
          </div>
        </div>
        <button class="btn" id="btn-goto-quota">${t.quotaManageBtn} ${ICONS.arrowUpRight}</button>
      </div>
    `;
  }

  function renderOptFileChipsHtml() {
    const opt = state.optResult;
    const wsFiles = opt?.suggestedFiles?.length
      ? opt.suggestedFiles
      : (state.quota?.activeWorkspace?.files || []);
    if (!wsFiles || wsFiles.length === 0) return '';
    const wsName = opt?.workspaceName || state.quota?.activeWorkspace?.name || '';
    const activeSet = new Set([
      ...(state.optPinnedFiles || []),
      ...(state.optPinnedFiles?.length === 0 ? (opt?.matchedFiles || []).slice(0, 2) : [])
    ]);
    return `
      <div class="file-chip-bar">
        <span class="subtle" style="font-size:11px;">
          ${state.lang === 'vi'
            ? `Ghim nhanh @file${wsName ? ` (${esc(wsName)})` : ''}:`
            : `Quick-pin @file${wsName ? ` (${esc(wsName)})` : ''}:`}
        </span>
        ${wsFiles.slice(0, 10).map((fp) => {
          const isPinned = state.optPinnedFiles.includes(fp);
          const isMatched = !isPinned && activeSet.has(fp);
          return `<button type="button" class="file-chip ${isPinned || isMatched ? 'active' : ''}" data-pin-file="${esc(fp)}" title="${isPinned ? 'Bấm để bỏ ghim' : 'Bấm để ghim @' + esc(fp)}">@${esc(fp)}</button>`;
        }).join('')}
      </div>
    `;
  }

  function renderOptResultHtml(opt, vndRate, t) {
    if (!opt) return '';
    return `
      <div class="opt-result-grid">
        <div>
          <div class="opt-kpis">
            <div class="driver-cell">
              <div class="driver-label">${t.optScore}</div>
              <div class="driver-val">${opt.score}/100</div>
              <div class="driver-sub">${opt.promptTokens} tok input</div>
            </div>
            <div class="driver-cell">
              <div class="driver-label">${t.optRecModel}</div>
              <div class="driver-val" style="font-size:13px;">${esc(opt.recommendedModel.displayName)}</div>
              <div class="driver-sub">${esc(opt.planLabel)}${opt.minRemainingPct != null ? ` · còn ${Math.round(opt.minRemainingPct)}%` : ''}</div>
            </div>
            <div class="driver-cell">
              <div class="driver-label">${t.optEstSave}</div>
              <div class="driver-val">${opt.estimate.savingsPct > 0 ? `-${opt.estimate.savingsPct.toFixed(0)}%` : '0%'}</div>
              <div class="driver-sub">${moneyPrimary(opt.estimate.beforeUsd, vndRate)} → ${moneyPrimary(opt.estimate.afterUsd, vndRate)}</div>
            </div>
          </div>

          <div class="callout" style="margin-bottom:10px;">
            ${ICONS.info}
            <span>${esc(state.lang === 'vi' ? opt.recommendedModel.reasonVi : opt.recommendedModel.reasonEn)}</span>
          </div>

          <div class="finding-list">
            ${opt.findings.length === 0 ? `
              <div class="finding-item">
                <div class="finding-title">${ICONS.check} ${t.optClean}</div>
              </div>
            ` : opt.findings.map((f) => `
              <div class="finding-item ${f.severity === 'high' ? 'high' : ''}">
                <div class="finding-head">
                  <span class="finding-title">${esc(state.lang === 'vi' ? f.titleVi : f.titleEn)}</span>
                  <span class="tag ${f.severity === 'high' ? 'accent' : ''}">${esc(f.impact)}</span>
                </div>
                <div class="finding-desc">${esc(state.lang === 'vi' ? f.detailVi : f.detailEn)}</div>
                <div class="finding-fix">${state.lang === 'vi' ? 'Cách xử lý: ' : 'Action: '}${esc(state.lang === 'vi' ? f.fixVi : f.fixEn)}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <span style="font-size:12px;font-weight:600;">${t.optRewritten}</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn ${bridge.canSendMessage?.() ? '' : 'primary'}" id="btn-opt-copy">${ICONS.copy} ${t.optCopyBtn}</button>
              ${bridge.canSendMessage?.() ? `<button class="btn primary" id="btn-opt-send">${ICONS.send} ${state.lang === 'vi' ? 'Gửi vào chat' : 'Send to chat'}</button>` : ''}
            </div>
          </div>
          <div class="prompt-out-box" id="opt-output">${esc(opt.optimizedPrompt)}</div>
          <div class="subtle" style="font-size:11px;margin-top:6px;">
            ${state.lang === 'vi'
              ? `Ước tính vòng lặp agent: ${opt.estimate.beforeSteps} lượt → ${opt.estimate.afterSteps} lượt · Không dùng văn mẫu máy móc.`
              : `Est. agent loop: ${opt.estimate.beforeSteps} → ${opt.estimate.afterSteps} turns · Zero boilerplate templates.`}
          </div>
        </div>
      </div>
    `;
  }

  function renderQuotaTab() {
    const t = COPY[state.lang];
    const q = state.quota;
    if (!q) return `<div class="empty">${t.loading}</div>`;
    const vndRate = q.vndPerUsd || state.catalog?.settings?.vndPerUsd || 26075;
    const groups = Array.isArray(q.liveUsage?.groups) ? q.liveUsage.groups : [];
    const activeGroupId = (state.selectedQuotaGroupId && groups.some((g) => g.id === state.selectedQuotaGroupId))
      ? state.selectedQuotaGroupId
      : (q.liveUsage?.activeGroupId || groups[0]?.id || null);
    const selGrp = groups.find((g) => g.id === activeGroupId) || null;
    const nowMs = Date.now();
    const severityForUsed = (usedPct) => (usedPct == null ? 'ok' : usedPct >= 99.5 ? 'exceeded' : usedPct >= 80 ? 'critical' : usedPct >= 65 ? 'warning' : 'ok');

    const w5 = (() => {
      const base5 = q.window5h;
      if (!selGrp || selGrp.id === q.liveUsage?.activeGroupId || !base5.enabled) return base5;
      if (!selGrp.fiveHour) return { ...base5, pct: null, remainingPct: null, nextReleaseInMinutes: null };
      const rMs = selGrp.fiveHour.resetAt ? Date.parse(selGrp.fiveHour.resetAt) : null;
      return {
        ...base5,
        pct: selGrp.fiveHour.usedPct,
        remainingPct: selGrp.fiveHour.remainingPct,
        status: severityForUsed(selGrp.fiveHour.usedPct),
        nextReleaseInMinutes: rMs && rMs > nowMs ? Math.max(1, Math.ceil((rMs - nowMs) / 60000)) : null
      };
    })();
    const w7 = (() => {
      const base7 = q.window7d;
      if (!selGrp || selGrp.id === q.liveUsage?.activeGroupId || !selGrp.weekly) return base7;
      const rMs = selGrp.weekly.resetAt ? Date.parse(selGrp.weekly.resetAt) : null;
      return {
        ...base7,
        pct: selGrp.weekly.usedPct,
        remainingPct: selGrp.weekly.remainingPct,
        status: severityForUsed(selGrp.weekly.usedPct),
        nextReleaseInMinutes: rMs && rMs > nowMs ? Math.max(1, Math.ceil((rMs - nowMs) / 60000)) : null
      };
    })();
    const f = q.forensics || {};
    const pc = (() => {
      const basePc = q.pacing || {};
      if (!selGrp || selGrp.id === q.liveUsage?.activeGroupId) return basePc;
      const r7Ms = selGrp.weekly?.resetAt ? Date.parse(selGrp.weekly.resetAt) : null;
      const daysRem = r7Ms && r7Ms > nowMs ? Math.max(0.25, (r7Ms - nowMs) / 86_400_000) : (basePc.weeklyDaysRemaining || 7);
      const safeDailyPct = selGrp.weekly?.remainingPct != null
        ? Number((selGrp.weekly.remainingPct / Math.max(0.5, daysRem)).toFixed(1))
        : basePc.safeDailyPct;
      const minSelRem = Math.min(
        selGrp.fiveHour?.remainingPct ?? 100,
        selGrp.weekly?.remainingPct ?? 100
      );
      if (minSelRem <= 20) {
        const gLabel = selGrp.id === 'claude_gpt' ? 'Claude & GPT' : 'Gemini';
        const altGrp = groups.find((g) => g.id !== selGrp.id);
        const altRem = altGrp ? Math.min(altGrp.fiveHour?.remainingPct ?? 100, altGrp.weekly?.remainingPct ?? 100) : null;
        return {
          ...basePc,
          verdict: 'critical',
          safeDailyPct,
          headlineVi: `Nhóm ${gLabel} đang sát đáy (chỉ còn ${Math.round(minSelRem)}%)`,
          headlineEn: `${gLabel} pool critically low (${Math.round(minSelRem)}% left)`,
          actionVi: altGrp && altRem != null && altRem >= 50
            ? `Chuyển sang nhóm ${altGrp.id === 'gemini' ? 'Gemini (Hydrogen / Neon)' : 'Claude'} đang còn ${Math.round(altRem)}%, bật Quota Guard mức Gắt và gõ /compact cho phiên dài.`
            : 'Chuyển ngay sang Gemini 4 Hydrogen, gõ /compact cho phiên dài và bật Quota Guard mức Tiết kiệm gắt.',
          actionEn: altGrp && altRem != null && altRem >= 50
            ? `Switch tasks to ${altGrp.id === 'gemini' ? 'Gemini (Hydrogen / Neon)' : 'Claude'} (${Math.round(altRem)}% remaining), set Quota Guard to Strict, and run /compact.`
            : 'Switch to Gemini 4 Hydrogen, run /compact on active sessions, and set Quota Guard to Strict.'
        };
      }
      return { ...basePc, safeDailyPct };
    })();
    const guard = state.quotaGuard || { mode: 'smart', injectWorkspaceMap: true, inlineAlerts: true };
    const models = state.catalog?.models || [];
    const activeCtx = q.latestActiveSession?.peakContextTokens || state.activeSession?.peakContextTokens || 0;
    const opt = state.optResult;
    const rem5 = w5.remainingPct != null ? w5.remainingPct : Math.max(0, 100 - (w5.pct || 0));
    const rem7 = w7.remainingPct != null ? w7.remainingPct : Math.max(0, 100 - (w7.pct || 0));
    const compactThresholdK = Math.round((f.compactThresholdTokens || 180000) / 1000);

    const statusLabel = (st) => {
      if (state.lang === 'vi') {
        return st === 'exceeded' ? 'Chạm trần' : st === 'critical' ? 'Sát giới hạn' : st === 'warning' ? 'Đang tăng cao' : 'Ổn định';
      }
      return st === 'exceeded' ? 'At limit' : st === 'critical' ? 'Critical' : st === 'warning' ? 'Elevated' : 'Healthy';
    };

    const guardDesc = state.lang === 'vi'
      ? (guard.mode === 'strict'
          ? 'Chế độ Tiết kiệm gắt: Sửa thẳng vào file không chép lại code, khóa câu trả lời <= 4 dòng, chặn tách subagent thăm dò và nhắc /compact sớm từ 140K token.'
          : guard.mode === 'smart'
            ? 'Chế độ Cân bằng: Nạp bản đồ thư mục 1 lần đầu phiên (giữ 99% KV cache), đọc file theo vùng <= 200 dòng song song, chặn đọc ảnh trực tiếp khi phiên > 150K token và tự siết sang Gắt khi quota <= 35%.'
            : 'Đang tắt bảo vệ chủ động đầu phiên. Hệ thống chỉ đo chi phí và theo dõi hạn mức thụ động.')
      : (guard.mode === 'strict'
          ? 'Strict mode: Direct file edits without code recaps, <= 4-line replies, no exploratory subagent fan-out, and /compact nudges at 140K context.'
          : guard.mode === 'smart'
            ? 'Balanced mode: Injects compact workspace map once at SessionStart (99% KV-cache aligned), enforces parallel ranged reads (<= 200 lines), guards > 150K image loads, and auto-escalates to Strict below 35% quota.'
            : 'Active SessionStart protection is off; passive tracking only.');

    return `
      <div class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${t.quotaHead}</h2>
            <div class="panel-sub">${esc(state.lang === 'vi' ? q.plan.summaryVi : q.plan.summaryEn)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="seg">
              ${['free', 'plus', 'pro', 'ultra', 'enterprise'].map((pid) => {
                const lbl = pid === 'free' ? 'Free' : pid === 'plus' ? 'Plus' : pid === 'pro' ? 'Pro' : pid === 'ultra' ? 'Ultra' : 'Enterprise';
                return `<button class="seg-btn ${q.plan.id === pid ? 'active' : ''}" data-qplan="${pid}">${lbl}</button>`;
              }).join('')}
            </div>
            <button class="btn" id="btn-refresh-ag-quota" ${state.quotaRefreshing ? 'disabled' : ''} title="${state.lang === 'vi' ? 'Đồng bộ % quota trực tiếp từ Antigravity' : 'Sync live Antigravity quota'}">
              ${ICONS.refresh} ${state.quotaRefreshing ? '...' : (state.lang === 'vi' ? 'Đồng bộ' : 'Sync')}
            </button>
          </div>
        </div>
        <div class="panel-body">
          <div class="autopilot-hero ${guard.mode !== 'off' ? 'active' : ''}">
            <div class="autopilot-top">
              <div class="autopilot-title-row">
                <span class="autopilot-title">${ICONS.shield} ${state.lang === 'vi' ? 'Quota Guard tự động (SessionStart)' : 'Active Quota Guard (SessionStart)'}</span>
                ${guard.mode !== 'off'
                  ? `<span class="tag accent">${state.lang === 'vi' ? 'Giảm ~25–35% hao quota' : '-25–35% quota burn'}</span>`
                  : `<span class="tag">${state.lang === 'vi' ? 'Đang tắt' : 'Off'}</span>`}
                ${q.agyFastDetected
                  ? `<span class="tag" title="Tự động nhường snapshot thư mục cho agy-fast để không lặp token">agy-fast detected</span>`
                  : ''}
              </div>
              <div class="seg">
                <button class="seg-btn ${guard.mode === 'off' ? 'active' : ''}" data-guard-mode="off">${state.lang === 'vi' ? 'Tắt' : 'Off'}</button>
                <button class="seg-btn ${guard.mode === 'smart' ? 'active' : ''}" data-guard-mode="smart">${state.lang === 'vi' ? 'Cân bằng' : 'Balanced'}</button>
                <button class="seg-btn ${guard.mode === 'strict' ? 'active' : ''}" data-guard-mode="strict">${state.lang === 'vi' ? 'Tiết kiệm gắt' : 'Strict'}</button>
              </div>
            </div>
            <div class="autopilot-desc">${esc(guardDesc)}</div>
            ${guard.mode !== 'off' ? `
              <div class="autopilot-toggles">
                <label class="check-inline">
                  <input class="ios-switch" type="checkbox" id="chk-guard-ws" ${guard.injectWorkspaceMap !== false ? 'checked' : ''}/>
                  ${state.lang === 'vi' ? 'Nạp sẵn cấu trúc thư mục đầu phiên (bỏ lượt mò file)' : 'Inject workspace map at SessionStart'}
                </label>
                <label class="check-inline">
                  <input class="ios-switch" type="checkbox" id="chk-guard-alerts" ${guard.inlineAlerts !== false ? 'checked' : ''}/>
                  ${state.lang === 'vi' ? 'Nhắc inline khi phiên chạm 180K token hoặc quota <= 30% (0 token)' : 'Zero-token inline nudges at 180K ctx & <= 30% quota'}
                </label>
              </div>
            ` : ''}
          </div>

          ${q.activeCooldown ? `
            <div class="scope-bar" style="margin-bottom:12px;">
              <div class="scope-bar-left">
                ${ICONS.info}
                <span>${state.lang === 'vi'
                  ? `Phát hiện giới hạn thật từ tài khoản (${esc(q.activeCooldown.model || 'model')}) · Mở lại lúc <strong>${esc(q.activeCooldown.resetAt.slice(11, 16))} UTC</strong>`
                  : `Live account limit detected (${esc(q.activeCooldown.model || 'model')}) · Resets at <strong>${esc(q.activeCooldown.resetAt.slice(11, 16))} UTC</strong>`}</span>
              </div>
              <span class="tag accent">${state.lang === 'vi' ? 'Từ log tài khoản' : 'Account log'}</span>
            </div>
          ` : ''}

          ${groups.length > 0 ? `
            <div class="bucket-strip" role="tablist" aria-label="Quota model pools">
              ${groups.map((g) => {
                const isAct = g.id === activeGroupId;
                const g5 = g.fiveHour ? (state.lang === 'vi' ? `5h còn ${g.fiveHour.remainingPct.toFixed(0)}%` : `5h ${g.fiveHour.remainingPct.toFixed(0)}% left`) : null;
                const g7 = g.weekly ? (state.lang === 'vi' ? `Tuần còn ${g.weekly.remainingPct.toFixed(0)}%` : `7d ${g.weekly.remainingPct.toFixed(0)}% left`) : null;
                const parts = [g5, g7].filter(Boolean).join(' · ');
                const gVals = [g.fiveHour?.remainingPct, g.weekly?.remainingPct].filter((v) => v != null && Number.isFinite(v));
                const gMin = gVals.length ? Math.min(...gVals) : null;
                const sevCls = gMin != null && gMin <= 20 ? 'danger' : (gMin != null && gMin <= 35 ? 'warn' : '');
                const gName = state.lang === 'vi'
                  ? String(g.name || '')
                      .replace(/^Claude and GPT models$/i, 'Nhóm Claude & GPT')
                      .replace(/^Gemini models$/i, 'Nhóm Gemini')
                  : g.name;
                return `<button type="button" class="bucket-pill ${isAct ? 'active' : ''} ${sevCls}" data-quota-group="${esc(g.id)}" title="${state.lang === 'vi' ? 'Bấm để xem chi tiết cửa sổ 5h & trần tuần của nhóm này' : 'Click to inspect 5h & weekly windows for this model pool'}">${sevCls ? '<span class="bucket-low-dot" aria-hidden="true"></span>' : ''}<strong>${esc(gName)}</strong> <span>${esc(parts)}</span></button>`;
              }).join('')}
              ${q.liveUsage?.remainingCredits != null ? `
                <span class="bucket-pill"><strong>AI Credits</strong> ${Number(q.liveUsage.remainingCredits).toLocaleString('en-US')}</span>
              ` : ''}
            </div>
          ` : ''}

          <div class="${w5.enabled ? 'quota-grid-2' : ''}" style="${w5.enabled ? '' : 'margin-bottom:12px;'}">
            ${w5.enabled ? `
              <div class="quota-card">
                <div class="quota-card-top">
                  <div>
                    <div class="kpi-label" style="margin-bottom:2px;">${t.quota5h}</div>
                    <div class="quota-pct">${w5.pct != null ? `${state.lang === 'vi' ? 'Còn ' : ''}${rem5.toFixed(0)}%` : moneyPrimary(w5.usedUsd, vndRate)}</div>
                  </div>
                  <div class="num">
                    <div style="font-weight:600;">${w5.pct != null ? `${state.lang === 'vi' ? `Đã dùng ${w5.pct.toFixed(1)}%` : `${w5.pct.toFixed(1)}% used`}` : '—'}</div>
                    <div class="subtle" style="font-size:11px;">API ~${moneyPrimary(w5.usedUsd, vndRate)} · ${statusLabel(w5.status)}</div>
                  </div>
                </div>
                <div class="track wide"><div class="fill ${(w5.pct || 0) >= 70 ? 'accent' : 'navy'}" style="width:${Math.min(100, w5.pct || 0).toFixed(1)}%"></div></div>
                <div class="quota-foot">
                  <span>${w5.nextReleaseInMinutes != null
                    ? (state.lang === 'vi'
                        ? `Nhả hạn mức sau <strong>${fmtMinutes(w5.nextReleaseInMinutes, 'vi')}</strong>`
                        : `Resets in <strong>${fmtMinutes(w5.nextReleaseInMinutes, 'en')}</strong>`)
                    : (state.lang === 'vi' ? 'Đầy hạn mức 5h (100%)' : 'Full 5h capacity (100%)')}</span>
                  <span class="subtle tabular">${pc.estTurnsLeft5h != null
                    ? (state.lang === 'vi' ? `Ước còn ~${pc.estTurnsLeft5h} lượt · ${w5.steps} đã gọi` : `~${pc.estTurnsLeft5h} turns left · ${w5.steps} used`)
                    : `${w5.steps} ${t.stepsUnit}`}</span>
                </div>
              </div>
            ` : ''}

            <div class="quota-card">
              <div class="quota-card-top">
                <div>
                  <div class="kpi-label" style="margin-bottom:2px;">${t.quota7d}</div>
                  <div class="quota-pct">${w7.pct != null ? `${state.lang === 'vi' ? 'Còn ' : ''}${rem7.toFixed(0)}%` : moneyPrimary(w7.usedUsd, vndRate)}</div>
                </div>
                <div class="num">
                  <div style="font-weight:600;">${w7.pct != null ? `${state.lang === 'vi' ? `Đã dùng ${w7.pct.toFixed(1)}%` : `${w7.pct.toFixed(1)}% used`}` : '—'}</div>
                  <div class="subtle" style="font-size:11px;">API ~${moneyPrimary(w7.usedUsd, vndRate)} · ${statusLabel(w7.status)}</div>
                </div>
              </div>
              <div class="track wide"><div class="fill ${(w7.pct || 0) >= 70 ? 'accent' : 'navy'}" style="width:${Math.min(100, w7.pct || 0).toFixed(1)}%"></div></div>
              <div class="quota-foot">
                <span>${pc.safeDailyPct != null
                  ? (state.lang === 'vi'
                      ? `Định mức an toàn: <strong><= ${pc.safeDailyPct}% / ngày</strong>`
                      : `Safe budget: <strong><= ${pc.safeDailyPct}% / day</strong>`)
                  : (state.lang === 'vi'
                      ? `Trung bình: <strong>${moneyPrimary(w7.avgDailyUsd, vndRate)}/ngày</strong>`
                      : `Avg pace: <strong>${moneyPrimary(w7.avgDailyUsd, vndRate)}/day</strong>`)}</span>
                <span class="subtle tabular">${w7.nextReleaseInMinutes != null
                  ? (state.lang === 'vi' ? `Làm mới sau ${fmtMinutes(w7.nextReleaseInMinutes, 'vi')}` : `Resets in ${fmtMinutes(w7.nextReleaseInMinutes, 'en')}`)
                  : `${w7.sessions} ${t.sessionsUnit}`}</span>
              </div>
            </div>
          </div>

          <div class="pacing-banner ${esc(pc.verdict || 'comfortable')}">
            <div class="pacing-main">
              <div class="pacing-headline">${esc(state.lang === 'vi' ? pc.headlineVi : pc.headlineEn)}</div>
              <div class="pacing-action">${esc(state.lang === 'vi' ? pc.actionVi : pc.actionEn)}</div>
            </div>
            ${activeCtx >= 150000 ? `
              <button class="btn primary" id="btn-copy-compact" title="${state.lang === 'vi' ? 'Sao chép hoặc gửi lệnh /compact cho phiên đang mở' : 'Copy or send /compact'}">
                ${ICONS.zap} /compact (${fmtTok(activeCtx)})
              </button>
            ` : ''}
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${state.lang === 'vi' ? 'Chẩn đoán Rò rỉ Quota Thực tế (7 Ngày)' : 'Measured Quota Leak Forensics (7 Days)'}</h2>
            <div class="panel-sub">${state.lang === 'vi'
              ? 'Đo trực tiếp từ transcript trên máy bạn: độ khớp KV cache, hiệu suất gộp tool, ngữ cảnh phình và model dư tải.'
              : 'Measured directly from your local session transcripts: KV cache alignment, tool batching, context drift, and model overkill.'}</div>
          </div>
          ${(f.recoverableTotalUsd || 0) > 0.05 ? `
            <span class="tag accent">${state.lang === 'vi'
              ? `Có thể giữ lại ~${moneyPrimary(f.recoverableTotalUsd, vndRate)}`
              : `~${moneyPrimary(f.recoverableTotalUsd, vndRate)} recoverable`}</span>
          ` : `<span class="tag">${state.lang === 'vi' ? '7 ngày qua' : 'Last 7d'}</span>`}
        </div>
        <div class="panel-body">
          <div class="driver-grid" style="margin-bottom:0;">
            <div class="driver-cell">
              <div class="driver-label">${state.lang === 'vi' ? 'Độ khớp KV Cache' : 'KV Cache Alignment'}</div>
              <div class="driver-val">${f.prefixAlignmentPct != null ? `${f.prefixAlignmentPct.toFixed(1)}%` : '—'}</div>
              <div class="driver-sub">${state.lang === 'vi'
                ? `${f.cacheBreakCount || 0} lần vỡ cache (${f.idleGapBreaks || 0} nghỉ >5p · ${f.modelSwitchBreaks || 0} đổi model) · Hao ${moneyPrimary(f.cacheBreakWasteUsd || 0, vndRate)}`
                : `${f.cacheBreakCount || 0} breaks (${f.idleGapBreaks || 0} >5m idle · ${f.modelSwitchBreaks || 0} model switch) · ${moneyPrimary(f.cacheBreakWasteUsd || 0, vndRate)}`}</div>
            </div>
            <div class="driver-cell">
              <div class="driver-label">${state.lang === 'vi' ? 'Gộp lệnh (lượt / 10 tool)' : 'Batching (turns / 10 tools)'}</div>
              <div class="driver-val">${f.turnsPer10Tools != null ? f.turnsPer10Tools.toFixed(1) : '—'} <span class="subtle" style="font-size:11px;font-weight:500;">${state.lang === 'vi' ? '(chuẩn <=3.8)' : '(target <=3.8)'}</span></div>
              <div class="driver-sub">${state.lang === 'vi'
                ? `${f.singleToolTurns || 0} lượt gọi lẻ 1 tool / ${f.totalToolCalls || 0} lệnh`
                : `${f.singleToolTurns || 0} single-tool turns / ${f.totalToolCalls || 0} calls`}</div>
            </div>
            <div class="driver-cell">
              <div class="driver-label">${state.lang === 'vi' ? `Bước vượt ${compactThresholdK}K ctx` : `Steps >${compactThresholdK}K ctx`}</div>
              <div class="driver-val">${(f.overCompactSteps || 0).toLocaleString('en-US')}</div>
              <div class="driver-sub">${state.lang === 'vi'
                ? `${f.overCompactSessions || 0} phiên dài${f.multimodalHighCtxCount ? ` · ${f.multimodalHighCtxCount} nạp ảnh >150K` : ''} · Thuế dư ${moneyPrimary(f.overCompactTaxUsd || 0, vndRate)}`
                : `${f.overCompactSessions || 0} sessions${f.multimodalHighCtxCount ? ` · ${f.multimodalHighCtxCount} >150K images` : ''} · ${moneyPrimary(f.overCompactTaxUsd || 0, vndRate)} drag`}</div>
            </div>
            <div class="driver-cell">
              <div class="driver-label">${state.lang === 'vi' ? 'Lượt ngắn dùng Carbon/Opus' : 'Short Carbon/Opus turns'}</div>
              <div class="driver-val">${(f.heavyShortTurns || 0).toLocaleString('en-US')}</div>
              <div class="driver-sub">${state.lang === 'vi'
                ? `Hao dư ${moneyPrimary(f.heavyShortWasteUsd || 0, vndRate)} · Subagent: ${w7.subagentSharePct.toFixed(0)}% tổng chi`
                : `${moneyPrimary(f.heavyShortWasteUsd || 0, vndRate)} extra · Subagents: ${w7.subagentSharePct.toFixed(0)}%`}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${t.optHead}</h2>
            <div class="panel-sub">${t.optSub}</div>
          </div>
          <span class="tag">${ICONS.sliders} Local · 0 token</span>
        </div>
        <div class="panel-body">
          <div class="opt-samples">
            <span class="subtle" style="font-size:11.5px;">${state.lang === 'vi' ? 'Mẫu thử nhanh:' : 'Quick samples:'}</span>
            ${PROMPT_SAMPLES.map((sp) => `<button class="btn" data-sample="${sp.id}">${esc(state.lang === 'vi' ? sp.vi : sp.en)}</button>`).join('')}
            ${state.optPrompt ? `<button class="btn" id="btn-opt-clear">${ICONS.x} ${state.lang === 'vi' ? 'Xoá' : 'Clear'}</button>` : ''}
          </div>

          <textarea id="opt-input" placeholder="${t.optPlaceholder}">${esc(state.optPrompt)}</textarea>

          <div id="opt-file-chips-mount">${renderOptFileChipsHtml()}</div>

          <div class="opt-controls">
            <div class="field" style="min-width:210px;">
              <label>${state.lang === 'vi' ? 'Model đang định dùng' : 'Intended model'}</label>
              ${renderGlassSelect({
                id: 'opt-model',
                value: state.optModel,
                options: models.map((m) => ({ value: m.id, label: m.displayName }))
              })}
            </div>
            <div class="field" style="min-width:200px;">
              <label>${state.lang === 'vi' ? 'Ngữ cảnh phiên hiện tại' : 'Session context'}</label>
              ${renderGlassSelect({
                id: 'opt-ctx-mode',
                value: state.optUseActiveCtx ? 'active' : (state.optCtxTokens >= 350000 ? 'heavy' : 'fresh'),
                options: [
                  { value: 'active', label: state.lang === 'vi' ? `Phiên đang mở (${fmtTok(activeCtx)})` : `Active session (${fmtTok(activeCtx)})` },
                  { value: 'fresh', label: state.lang === 'vi' ? 'Phiên chat mới (0 token)' : 'Fresh chat (0 tokens)' },
                  { value: 'heavy', label: state.lang === 'vi' ? 'Phiên dài nặng (400K token)' : 'Long heavy chat (400K)' }
                ]
              })}
            </div>
            <button class="btn primary" id="btn-opt-run">${t.optAnalyzeBtn}</button>
          </div>

          <div id="opt-results-mount">${renderOptResultHtml(opt, vndRate, t)}</div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${t.budgetHead}</h2>
            <div class="panel-sub">${t.budgetSub}</div>
          </div>
          <span class="panel-sub">${state.currency === 'VND' ? 'VND / 30d' : 'USD / 30d'}</span>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>${t.colProject}</th>
                <th class="num">${state.lang === 'vi' ? 'Đã chi (30 ngày)' : 'Spent (30d)'}</th>
                <th class="num">${state.lang === 'vi' ? 'Hạn mức cảnh báo' : 'Alert cap'}</th>
                <th class="num">${state.lang === 'vi' ? 'Tiến độ' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              ${(q.projectBudgets || []).length === 0 ? `<tr><td colspan="4" class="empty">${t.noData}</td></tr>` : q.projectBudgets.map((pb) => {
                const displayLimit = pb.limitUsd != null
                  ? (state.currency === 'VND' ? Math.round(pb.limitVnd) : Number(pb.limitUsd.toFixed(2)))
                  : '';
                return `
                  <tr>
                    <td>
                      <div style="font-weight:500;">${esc(pb.projectName)}</div>
                      ${pb.folderPath ? `<div class="subtle mono" style="font-size:11px;">${esc(pb.folderPath)}</div>` : ''}
                    </td>
                    <td class="num">
                      <div style="font-weight:600;">${moneyPrimary(pb.spent30dUsd, vndRate)}</div>
                      <div class="subtle" style="font-size:11px;">${moneySecondary(pb.spent30dUsd, vndRate)}</div>
                    </td>
                    <td class="num">
                      <span class="budget-input-wrap">
                        <input class="input budget-input" type="number" min="0" step="${state.currency === 'VND' ? '50000' : '5'}" data-budget-input="${esc(pb.projectId)}" placeholder="${state.currency === 'VND' ? 'vd: 500000' : 'e.g. 20'}" value="${displayLimit}"/>
                        <button type="button" class="btn" data-budget-save="${esc(pb.projectId)}">${state.lang === 'vi' ? 'Lưu' : 'Set'}</button>
                        ${pb.limitUsd != null ? `<button type="button" class="btn icon-only" data-budget-clear="${esc(pb.projectId)}" title="${state.lang === 'vi' ? 'Xoá hạn mức dự án' : 'Clear project budget'}">${ICONS.x}</button>` : ''}
                      </span>
                    </td>
                    <td class="num">
                      ${pb.pct != null ? `
                        <span class="bar-cell">
                          <span class="track"><span class="fill ${pb.pct >= 80 ? 'accent' : ''}" style="width:${Math.min(100, pb.pct).toFixed(1)}%"></span></span>
                          <span style="min-width:42px;font-weight:${pb.pct >= 100 ? '600' : '400'};">${pb.pct.toFixed(0)}%</span>
                        </span>
                      ` : `<span class="subtle">${state.lang === 'vi' ? 'Chưa đặt' : 'None'}</span>`}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderProjectsTableHtml(list, vndRate, t) {
    if (!list || list.length === 0) return `<div class="empty">${t.noData}</div>`;
    return `
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>${t.colProject}</th>
              <th class="num">${t.colSessions}</th>
              <th class="col-hide-sm">${t.colPrimaryModel}</th>
              <th class="num">${t.colTokens}</th>
              <th class="num">${t.colCost}</th>
              <th class="num col-hide-sm">${t.colShare}</th>
              <th class="num col-hide-sm">${t.colLastActive}</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((p) => {
              const isSelected = state.project === p.id;
              const isCurrent = state.detectedProjectId === p.id;
              const sessLbl = p.subagentSessions > 0 ? `${p.mainSessions} + ${p.subagentSessions} sub` : String(p.sessions);
              return `
                <tr class="row-click ${isSelected ? 'row-active' : ''}" data-pick-proj="${esc(p.id)}">
                  <td style="max-width:300px;">
                    <div style="display:flex;align-items:center;gap:7px;">
                      <span class="muted">${ICONS.folder}</span>
                      <span style="font-weight:500;">${esc(p.name)}</span>
                      ${isCurrent ? `<span class="tag accent">${state.lang === 'vi' ? 'Hiện tại' : 'Active'}</span>` : ''}
                    </div>
                    ${p.folderPath ? `<div class="subtle mono" style="font-size:11px;padding-left:21px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.folderPath)}</div>` : ''}
                  </td>
                  <td class="num muted">${esc(sessLbl)}</td>
                  <td class="muted col-hide-sm">${esc(p.primaryModelLabel)}</td>
                  <td class="num muted">${fmtTok(p.totalTokens)}</td>
                  <td class="num">
                    <div style="font-weight:600;">${moneyPrimary(p.totalCostUsd, vndRate)}</div>
                    <div class="subtle" style="font-size:11px;">${moneySecondary(p.totalCostUsd, vndRate)}</div>
                  </td>
                  <td class="num col-hide-sm">
                    <span class="bar-cell">
                      <span class="track"><span class="fill ${isSelected ? 'accent' : ''}" style="width:${Math.min(100, p.costSharePct || 0).toFixed(1)}%"></span></span>
                      <span style="min-width:38px;">${(p.costSharePct || 0).toFixed(1)}%</span>
                    </span>
                  </td>
                  <td class="num subtle col-hide-sm" style="font-size:11.5px;">${timeAgo(p.lastActiveAt, state.lang)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderProjectsTab() {
    const t = COPY[state.lang];
    const s = state.summary;
    if (!s) return `<div class="empty">${t.loading}</div>`;
    const vndRate = s.settings?.vndPerUsd || 26075;
    const list = s.byProject || [];

    return `
      <div class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${t.projectsHead} (${list.length})</h2>
            <div class="panel-sub">${t.projectsSub}</div>
          </div>
          ${state.project !== 'all' ? `<button class="btn" id="btn-clear-project">${t.clearProject}</button>` : ''}
        </div>
        ${renderProjectsTableHtml(list, vndRate, t)}
      </div>
    `;
  }

  function renderSessions() {
    const t = COPY[state.lang];
    const s = state.summary;
    if (!s) return `<div class="empty">${t.loading}</div>`;
    const vndRate = s.settings?.vndPerUsd || 25500;

    let list = [...(s.sessions || [])];
    if (state.sessionKind === 'main') list = list.filter((x) => !x.isSubagent);
    else if (state.sessionKind === 'subagent') list = list.filter((x) => x.isSubagent);
    if (state.sessionSearch.trim()) {
      const q = state.sessionSearch.trim().toLowerCase();
      list = list.filter((x) =>
        x.title.toLowerCase().includes(q) ||
        x.primaryModelLabel.toLowerCase().includes(q) ||
        x.conversationId.toLowerCase().includes(q) ||
        (x.parentConversationId || '').toLowerCase().includes(q)
      );
    }
    if (state.sessionSort === 'cost') list.sort((a, b) => b.totalCostUsd - a.totalCostUsd);
    else if (state.sessionSort === 'tokens') list.sort((a, b) => b.totalTokens - a.totalTokens);
    else list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

    const d = state.selectedSession;
    return `
      <div class="session-toolbar">
        <div class="search-box">
          ${ICONS.search}
          <input class="input" id="sess-search" placeholder="${t.searchPlaceholder}" value="${esc(state.sessionSearch)}"/>
          ${state.sessionSearch ? `<button type="button" class="search-clear" id="btn-clear-search" aria-label="Clear">${ICONS.x}</button>` : ''}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <div class="seg">
            ${[
              ['all', state.lang === 'vi' ? 'Tất cả' : 'All'],
              ['main', state.lang === 'vi' ? 'Phiên chính' : 'Main'],
              ['subagent', 'Subagent']
            ].map(([k, lbl]) =>
              `<button class="seg-btn ${state.sessionKind === k ? 'active' : ''}" data-kind="${k}">${lbl}</button>`
            ).join('')}
          </div>
          <div class="seg">
            ${[['latest', t.sortLatest], ['cost', t.sortCost], ['tokens', t.sortTok]].map(([k, lbl]) =>
              `<button class="seg-btn ${state.sessionSort === k ? 'active' : ''}" data-sort="${k}">${lbl}</button>`
            ).join('')}
          </div>
        </div>
      </div>

      ${d ? `
        <div class="panel">
          <div class="panel-head">
            <div style="min-width:0;flex:1;">
              <h2 class="panel-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(d.title)}</h2>
              <div class="panel-sub tabular">${esc(d.surfaceLabel)} · ${esc(d.conversationId.slice(0, 8))} · ${d.stepCount} ${t.stepsUnit} · ${state.lang === 'vi' ? 'Đỉnh ngữ cảnh' : 'Peak ctx'} ${fmtTok(d.peakContextTokens)} / 1M · ${state.lang === 'vi' ? 'Cache tiết kiệm' : 'Cache saved'} ${moneyPrimary(d.cacheSavingsUsd, vndRate)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <div class="num">
                <div style="font-weight:600;">${moneyPrimary(d.totalCostUsd, vndRate)}</div>
                <div class="subtle" style="font-size:11px;">${moneySecondary(d.totalCostUsd, vndRate)}</div>
              </div>
              <button class="btn icon-only" id="btn-close-detail" aria-label="Close">${ICONS.x}</button>
            </div>
          </div>
          <div class="table-scroll sticky-head" style="max-height:260px;overflow-y:auto;">
            <table>
              <thead>
                <tr><th>#</th><th class="col-hide-sm">${state.lang === 'vi' ? 'Loại' : 'Type'}</th><th>Model</th><th class="num">Input</th><th class="num col-hide-sm">Cache</th><th class="num">Output</th><th class="num">${t.colCost}</th></tr>
              </thead>
              <tbody>
                ${(d.steps || []).slice().reverse().slice(0, 60).map((st) => `
                  <tr>
                    <td class="mono muted">${st.stepIndex}</td>
                    <td class="col-hide-sm"><span class="tag">${st.type === 'CHECKPOINT' ? 'COMPACT' : 'STEP'}</span></td>
                    <td class="mono">${esc(st.model)}${st.longContextTierApplied ? ' <span class="tag">&gt;200K</span>' : ''}</td>
                    <td class="num muted">${fmtTok(st.inputTokens)}</td>
                    <td class="num muted col-hide-sm">${fmtTok(st.cacheReadTokens)}</td>
                    <td class="num muted">${fmtTok(st.outputTokens)}</td>
                    <td class="num" style="font-weight:600;">${moneyPrimary(st.totalCostUsd, vndRate)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}

      <div class="panel">
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>${state.lang === 'vi' ? 'Phiên' : 'Session'}</th>
                ${state.project === 'all' ? `<th>${t.colProject}</th>` : ''}
                <th class="col-hide-sm">${state.lang === 'vi' ? 'Nền tảng' : 'Surface'}</th>
                <th>Model</th>
                <th class="num col-hide-sm">${t.colSteps}</th>
                <th class="num">${t.colTokens}</th>
                <th class="num">${t.colCost}</th>
              </tr>
            </thead>
            <tbody>
              ${list.length === 0 ? `<tr><td colspan="${state.project === 'all' ? 7 : 6}" class="empty">${t.noData}</td></tr>` : list.map((x) => `
                <tr class="row-click ${d && d.conversationId === x.conversationId ? 'row-active' : ''}" data-conv="${esc(x.conversationId)}">
                  <td style="max-width:340px;">
                    <div style="display:flex;align-items:center;gap:6px;">
                      ${x.isSubagent ? '<span class="tag">Subagent</span>' : ''}
                      <span style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(x.title)}">${esc(x.title)}</span>
                    </div>
                    <div class="subtle mono" style="font-size:11px;">${esc(x.conversationId.slice(0, 8))}${x.parentConversationId ? ' · parent ' + esc(x.parentConversationId.slice(0, 8)) : ''} · ${timeAgo(x.updatedAt, state.lang)}</div>
                  </td>
                  ${state.project === 'all' ? `<td><span class="tag">${esc(x.projectName || 'Outside')}</span></td>` : ''}
                  <td class="col-hide-sm"><span class="tag">${esc(x.surface === 'antigravity-ide' ? 'IDE' : x.surface === 'antigravity-cli' ? 'CLI' : 'App')}</span></td>
                  <td class="muted">${esc(x.primaryModelLabel)}</td>
                  <td class="num muted col-hide-sm">${x.stepCount}</td>
                  <td class="num muted">${fmtTok(x.totalTokens)}</td>
                  <td class="num">
                    <div style="font-weight:600;">${moneyPrimary(x.totalCostUsd, vndRate)}</div>
                    <div class="subtle" style="font-size:11px;">${moneySecondary(x.totalCostUsd, vndRate)}</div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderCalcResultsHtml(cmp, vndRate, t) {
    if (!cmp) return '';
    const maxCost = Math.max(...cmp.models.map((m) => m.totalCostUsd), 0.0001);
    return `
      <div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">${t.resultsHead} (${cmp.models.length})</h2>
          <span class="panel-sub mono">In ${fmtTok(cmp.workload.inputTokens)} · Cache ${fmtTok(cmp.workload.cacheReadTokens)} · Out ${fmtTok(cmp.workload.outputTokens)}</span>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>${t.colModel}</th>
                <th class="num col-hide-sm">Input</th>
                <th class="num col-hide-sm">Cache</th>
                <th class="num col-hide-sm">Output</th>
                <th class="num">${t.colCost}</th>
                <th class="num">${state.lang === 'vi' ? 'So với gốc' : 'vs Baseline'}</th>
              </tr>
            </thead>
            <tbody>
              ${cmp.models.map((m, idx) => {
                const pct = Math.min(100, (m.totalCostUsd / maxCost) * 100);
                const isBase = m.canonicalId === cmp.baselineModel;
                return `
                  <tr class="${isBase ? 'row-active' : ''}">
                    <td>
                      <span style="font-weight:500;">${esc(m.displayName)}</span>
                      <span class="subtle" style="font-size:11px;margin-left:5px;">${esc(m.provider)}</span>
                      ${idx === 0 ? `<span class="tag accent" style="margin-left:6px;">${t.lowest}</span>` : ''}
                      ${m.longContextTierApplied ? `<span class="tag" style="margin-left:5px;">&gt;200K</span>` : ''}
                    </td>
                    <td class="num muted col-hide-sm">${fmtUsd(m.inputCostUsd)}</td>
                    <td class="num muted col-hide-sm">${fmtUsd(m.cacheReadCostUsd)}</td>
                    <td class="num muted col-hide-sm">${fmtUsd(m.outputCostUsd)}</td>
                    <td class="num">
                      <div style="font-weight:600;">${moneyPrimary(m.totalCostUsd, vndRate)}</div>
                      <div class="subtle" style="font-size:11px;">${moneySecondary(m.totalCostUsd, vndRate)}</div>
                    </td>
                    <td class="num">
                      <span class="bar-cell">
                        <span class="track"><span class="fill ${isBase ? 'accent' : ''}" style="width:${pct.toFixed(1)}%"></span></span>
                        <span style="min-width:42px;">${m.vsBaselineRatio.toFixed(2)}x</span>
                      </span>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderCalculator() {
    const t = COPY[state.lang];
    const models = state.catalog?.models || [];
    const vndRate = state.catalog?.settings?.vndPerUsd || 26075;
    const cmp = state.calcResult;

    return `
      <div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">${t.calcHead}</h2>
          <div class="seg">
            <button class="seg-btn ${state.calcMode === 'preset' ? 'active' : ''}" data-calcmode="preset">${t.modeScenario}</button>
            <button class="seg-btn ${state.calcMode === 'paste' ? 'active' : ''}" data-calcmode="paste">${t.modeText}</button>
          </div>
        </div>
        <div class="panel-body">
          ${state.calcMode === 'preset' ? `
            <div class="preset-row">
              ${SCENARIOS.map((sc) => `
                <button class="preset-btn ${state.activeScenario === sc.id ? 'active' : ''}" data-preset="${sc.id}">
                  <span class="preset-title">${state.lang === 'vi' ? sc.vi : sc.en}</span>
                  <span class="preset-meta">${sc.meta}</span>
                </button>
              `).join('')}
            </div>
            <div class="form-grid">
              <div class="field"><label>Input tokens</label><input class="input mono" type="number" id="calc-in" min="0" step="1000" value="${state.calcIn}"/></div>
              <div class="field"><label>Cache Read tokens</label><input class="input mono" type="number" id="calc-cache" min="0" step="5000" value="${state.calcCache}"/></div>
              <div class="field"><label>Output + Thinking tokens</label><input class="input mono" type="number" id="calc-out" min="0" step="500" value="${state.calcOut}"/></div>
            </div>
          ` : `
            <div class="form-grid-2">
              <div class="field">
                <label>Input (~${fmtTok(estTokensClient(state.calcTextIn))} tok)</label>
                <textarea id="calc-text-in" placeholder="${state.lang === 'vi' ? 'Dán prompt hoặc mã nguồn...' : 'Paste prompt or source code...'}">${esc(state.calcTextIn)}</textarea>
              </div>
              <div class="field">
                <label>Output (${state.calcTextOut ? '~' + fmtTok(estTokensClient(state.calcTextOut)) + ' tok' : 'auto'})</label>
                <textarea id="calc-text-out" placeholder="${state.lang === 'vi' ? 'Để trống để ước lượng tự động...' : 'Leave blank to auto-estimate...'}">${esc(state.calcTextOut)}</textarea>
              </div>
            </div>
          `}
          <div style="display:flex;align-items:flex-end;gap:10px;flex-wrap:wrap;">
            <div class="field" style="min-width:180px;flex:1 1 190px;max-width:300px;">
              <label>${t.baselineLabel}</label>
              ${renderGlassSelect({
                id: 'calc-baseline',
                value: state.calcBaseline,
                options: models.map((m) => ({ value: m.id, label: m.displayName }))
              })}
            </div>
            <button class="btn primary" id="btn-calc">${t.calcBtn}</button>
          </div>
        </div>
      </div>

      <div id="calc-results-slot">${renderCalcResultsHtml(cmp, vndRate, t)}</div>
    `;
  }

  function hexRgbCsv(hex) {
    const clean = /^#[0-9a-fA-F]{6}$/.test(hex || '') ? hex.slice(1) : '38BDF8';
    return `${parseInt(clean.slice(0, 2), 16)}, ${parseInt(clean.slice(2, 4), 16)}, ${parseInt(clean.slice(4, 6), 16)}`;
  }

  function renderChibiTab() {
    const pet = state.pet || {};
    const isVi = state.lang === 'vi';
    const vndRate = state.summary?.settings?.vndPerUsd || state.catalog?.settings?.vndPerUsd || 26075;
    const customMap = Object.fromEntries((state.customChibis || []).map((c) => [c.id, c]));
    const activeCustom = pet.skin && pet.skin.startsWith('u-') ? customMap[pet.skin] : null;
    const activeBotId = activeCustom ? activeCustom.id : (PET_ROSTER_MAP[pet.skin] ? pet.skin : DEFAULT_PET_ID);
    const poseLabels = isVi
      ? {
          idle: 'Nghỉ',
          walk1: 'Bước 1',
          walk2: 'Bước 2',
          typing: 'Gõ phím',
          peek: 'Soi lệnh',
          thinking: 'Suy luận',
          working: 'Chạy tool',
          happy: 'Hoàn tất',
          alert: 'Cảnh báo',
          sleep: 'Tạm nghỉ',
          butt: 'Quẩy nhịp',
          shy: 'Ngượng'
        }
      : {
          idle: 'Idle',
          walk1: 'Step A',
          walk2: 'Step B',
          typing: 'Typing',
          peek: 'Inspect',
          thinking: 'Think',
          working: 'Exec',
          happy: 'Done',
          alert: 'Alert',
          sleep: 'Standby',
          butt: 'Groove',
          shy: 'Bashful'
        };

    const subTab = ['roster', 'accessories', 'style', 'creator'].includes(state.atelierTab)
      ? state.atelierTab
      : 'roster';
    const creatorMode = state.creator.mode === 'upload' ? 'upload' : 'modular';

    const pvPose = PET_STATES.includes(state.atelierPreviewPose) ? state.atelierPreviewPose : 'idle';
    const pvIdx = Math.max(0, PET_STATES.indexOf(pvPose));
    const useModularLive = subTab === 'creator' && creatorMode === 'modular';
    const creatorExprOpts = {
      expressionMode: state.creator.expressionMode || 'anime-face-rebuild',
      eyeStyle: state.creator.eyeStyle || 'auto',
      rigPreset: state.creator.rigPreset || 'auto',
      faceOffsetX: Number(state.creator.faceOffsetX) || 0,
      faceOffsetY: Number(state.creator.faceOffsetY) || 0,
      eyeScale: Number(state.creator.eyeScale) || 0
    };
    let draftSlot = null;
    if (subTab === 'creator' && creatorMode === 'upload') {
      if (state.creator.slots[pvPose] && pvPose === 'idle') {
        draftSlot = state.creator.slots.idle;
      } else if (state.creator.slots[pvPose]) {
        draftSlot = state.creator.slots[pvPose];
      } else if (state.creator.slots.idle) {
        if (state.creator.slots.idle.canvas && pvPose !== 'idle') {
          try {
            draftSlot = renderSynthesizedVariant(state.creator.slots.idle.canvas, pvPose, creatorExprOpts);
          } catch {
            draftSlot = state.creator.slots.idle;
          }
        } else {
          draftSlot = state.creator.slots.idle;
        }
      }
    }

    let pvSheetStyle = '';
    let pvSingleClass = '';
    let pvSocket = [0.5, 0.08];
    let pvCharName = '';
    let pvAccent = '#38BDF8';
    let pvCatchphrase = '';

    if (useModularLive) {
      const presetMatch = AVATAR_PRESETS.find((a) => a.headStyle === state.creator.modular?.headStyle && a.outfitStyle === state.creator.modular?.outfitStyle) || AVATAR_PRESETS[0];
      pvSocket = [0.5, 0.14];
      pvCharName = state.creator.name.trim() || (isVi ? presetMatch.nameVi : presetMatch.nameEn);
      pvAccent = state.creator.modular?.eyeColor || '#38BDF8';
      pvCatchphrase = state.creator.catchphrase.trim();
    } else if (draftSlot?.frameDataUrl) {
      pvSheetStyle = `background-image:url('${draftSlot.frameDataUrl}');`;
      pvSingleClass = 'atelier-preview-single';
      pvSocket = draftSlot.socket || [0.5, 0.08];
      pvCharName = state.creator.name.trim() || (isVi ? 'Chibi Mới' : 'New Chibi');
      pvAccent = state.creator.accent || '#38BDF8';
      pvCatchphrase = state.creator.catchphrase.trim();
    } else if (activeCustom) {
      if (activeCustom.sheetDataUrl) {
        pvSheetStyle = `background-image:url('${activeCustom.sheetDataUrl}');background-position:${(pvIdx / (PET_STATES.length - 1)) * 100}% 0%;`;
      } else if (activeCustom.thumbDataUrl) {
        pvSheetStyle = `background-image:url('${activeCustom.thumbDataUrl}');`;
        pvSingleClass = 'atelier-preview-single';
      }
      pvSocket = activeCustom.sockets?.[pvPose] || activeCustom.sockets?.idle || [0.5, 0.08];
      pvCharName = pet.customName || activeCustom.name || 'Custom Chibi';
      pvAccent = activeCustom.accent || '#38BDF8';
      pvCatchphrase = pet.customCatchphrase || activeCustom.catchphrase || '';
    } else {
      const builtInMeta = PET_ROSTER_MAP[activeBotId] || PET_ROSTER[0];
      const builtInSheet = PET_SHEETS[activeBotId] || PET_SHEETS[DEFAULT_PET_ID];
      pvSheetStyle = `background-image:url('${builtInSheet}');background-position:${(pvIdx / (PET_STATES.length - 1)) * 100}% 0%;`;
      pvSocket = BOT_CROWN_SOCKETS[activeBotId]?.[pvPose] || BOT_CROWN_SOCKETS[activeBotId]?.idle || [0.53, 0.055];
      pvCharName = pet.customName || builtInMeta.name;
      pvAccent = builtInMeta.accent;
      pvCatchphrase = pet.customCatchphrase || '';
    }

    const accId = pet.accessory || 'none';
    const accSpec = PET_ACCESSORY_MAP[accId];
    const accUrl = ACCESSORY_IMAGES[accId];
    const figPx = 148;
    const userOffX = Number(pet.accOffsetX) || 0;
    const userOffY = Number(pet.accOffsetY) || 0;
    const userAccScale = Math.max(0.6, Math.min(1.5, Number(pet.accScale) || 1));
    let pvAccHtml = '';
    let pvBubGapPx = 18;
    if (accSpec && accId !== 'none' && accUrl) {
      const accFrac = Math.max(0.16, accSpec.sizeRatio * userAccScale);
      const cxFrac = (pvSocket[0] + (accSpec.offsetXRatio || 0) + userOffX) - accFrac * 0.5;
      const cyFrac = (pvSocket[1] + (accSpec.seatRatio || 0) + userOffY) - accFrac * 0.55;
      const tilt = POSE_TILT_DEG[pvPose] || 0;
      const cyApproxPx = Math.round(cyFrac * figPx);
      if (cyApproxPx < 6) pvBubGapPx = Math.max(18, Math.round(16 - cyApproxPx));
      pvAccHtml = `<div class="atelier-preview-acc ${(accSpec.floatAmp || 0) > 0 ? 'floating' : ''} ${accSpec.behind ? 'behind' : ''}" id="stage-preview-acc" role="img" aria-label="" style="background-image:url('${accUrl}');width:${(accFrac * 100).toFixed(2)}%;height:${(accFrac * 100).toFixed(2)}%;left:${(cxFrac * 100).toFixed(2)}%;top:${(cyFrac * 100).toFixed(2)}%;--acc-tilt:${tilt}deg;"></div>`;
    }

    const bTheme = PET_BUBBLE_THEME_MAP[pet.bubbleTheme] || PET_BUBBLE_THEME_MAP['manga-classic'];
    const pvBubStyle = (pvPose === 'thinking' || pvPose === 'sleep')
      ? 'thought'
      : pvPose === 'alert'
        ? 'jagged'
        : (pvPose === 'happy' || pvPose === 'shy')
          ? 'burst'
          : 'oval';
    const rem5 = state.petLive?.quota5hRemainingPct != null
      ? Math.round(state.petLive.quota5hRemainingPct)
      : (state.quota?.window5h?.remainingPct != null ? Math.round(state.quota.window5h.remainingPct) : 88);
    const qGrpTag = state.petLive?.quotaGroupLabel ? ` ${state.petLive.quotaGroupLabel}` : '';
    const hasScopedPet = Boolean(state.pet?.projectScope && state.pet.projectScope !== 'all');
    const rawUsd = Number((hasScopedPet ? state.petLive?.todayCostUsd : (state.petLive?.todayCostUsd ?? state.todayTotals?.totalCostUsd)) || 0);
    const todaySpendStr = state.currency === 'VND'
      ? (() => {
          const v = Math.round(rawUsd * vndRate);
          if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M₫`;
          if (v >= 1_000) return `${Math.round(v / 1_000)}K₫`;
          return `${v}₫`;
        })()
      : `$${rawUsd.toFixed(2)}`;
    const pvBubbleMsg = pvCatchphrase
      ? `${pvCatchphrase} · ${isVi ? `Quota 5h${qGrpTag} còn ${rem5}%` : `5h${qGrpTag} quota ${rem5}% left`}`
      : (isVi ? `Hôm nay ${todaySpendStr} · Quota 5h${qGrpTag} còn ${rem5}% nha!` : `Today ${todaySpendStr} · 5h${qGrpTag} quota ${rem5}% left!`);

    const fxIconMap = {
      hearts: ICONS.fxHearts,
      stars: ICONS.fxStars,
      bolts: ICONS.fxBolts,
      sakura: ICONS.fxSakura,
      coins: ICONS.fxCoins
    };

    const creatorSlotDefs = state.creator.pro12Mode
      ? PET_STATES.map((stKey) => ({
          pose: stKey,
          required: stKey === 'idle',
          title: poseLabels[stKey] || stKey,
          hint: stKey === 'idle' ? (isVi ? 'Bắt buộc' : 'Required') : (isVi ? 'Tuỳ chọn' : 'Optional')
        }))
      : [
          { pose: 'idle', required: true, title: isVi ? '1. Đứng chờ (Idle)' : '1. Idle Pose', hint: isVi ? 'Bắt buộc · Khung gốc' : 'Required · Base frame' },
          { pose: 'walk1', required: false, title: isVi ? '2. Chạy / Thực thi' : '2. Run / Exec', hint: isVi ? 'Tuỳ chọn · Tự nghiêng' : 'Optional · Auto-lean' },
          { pose: 'happy', required: false, title: isVi ? '3. Hoàn tất lượt' : '3. Turn Done', hint: isVi ? 'Tuỳ chọn · Ăn mừng' : 'Optional · Done' },
          { pose: 'alert', required: false, title: isVi ? '4. Cảnh báo Quota' : '4. Low Quota Alert', hint: isVi ? 'Tuỳ chọn · Báo động' : 'Optional · Alert' }
        ];

    const equippedAccObj = PET_ACCESSORY_MAP[accId] || PET_ACCESSORIES[0];
    const mod = state.creator.modular || AVATAR_PRESETS[0];
    const partTab = ['preset', 'head', 'face', 'outfit', 'prop', 'identity'].includes(state.creator.partTab)
      ? state.creator.partTab
      : 'preset';
    const stageBg = ['dark', 'light', 'grid'].includes(state.atelierStageBg) ? state.atelierStageBg : 'dark';
    const renderSwatchBar = (label, field, colors, activeHex, customId) => `
      <div class="swatch-row-wrap">
        <span class="atelier-field-lbl" style="margin:0;">${esc(label)}</span>
        <div class="swatch-dots">
          ${colors.map((hex) => `
            <button type="button" class="swatch-dot ${(activeHex || '').toUpperCase() === hex.toUpperCase() ? 'active' : ''}"
              data-mod-swatch-field="${esc(field)}" data-mod-swatch-hex="${esc(hex)}"
              style="background:${esc(hex)};" title="${esc(hex)}" aria-label="${esc(hex)}"></button>
          `).join('')}
          <label class="swatch-custom-btn" title="${isVi ? 'Chọn màu tuỳ ý' : 'Custom color'}">
            <input type="color" class="color-dot-input" id="${esc(customId)}" value="${esc(activeHex || '#38BDF8')}"/>
            <span>+</span>
          </label>
        </div>
      </div>
    `;

    return `
      <div class="panel" id="pet-studio-panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${isVi ? 'Chibi Studio — Đồng Hành AI, Module Hộ Vệ & Thiết Kế Nhân Vật' : 'Chibi Studio — AI Companion, Sidekick Modules & Avatar Lab'}</h2>
            <div class="panel-sub">${isVi ? 'Đồng bộ trực tiếp (<25ms) sang bot trên cửa sổ Antigravity · 0 token gọi model.' : 'Syncs in <25ms directly to the live Antigravity window companion · Zero model tokens.'}</div>
          </div>
          <div class="studio-head-actions">
            <input type="file" id="atelier-import-pack" accept=".json,.chibipack,.zip" style="display:none;"/>
            <button type="button" class="btn" id="btn-import-chibipack" ${state.atelierBusy ? 'disabled' : ''}>
              ${ICONS.upload} ${isVi ? 'Nhập .chibipack / .zip' : 'Import .chibipack / .zip'}
            </button>
            <span class="tag ${pet.enabled ? 'accent' : ''}">
              ${pet.enabled
                ? (pet.mode === 'window'
                    ? (isVi ? 'Đồng bộ 1:1 · Cửa sổ Antigravity' : '1:1 Sync · Window Overlay')
                    : (isVi ? 'Đang chạy · Trong Panel' : 'Active · In Panel'))
                : (isVi ? 'Đang tạm ẩn' : 'Paused')}
            </span>
          </div>
        </div>
        <div class="panel-body">
          ${(() => {
            const scId = pet.projectScope && pet.projectScope !== 'all' ? pet.projectScope : '';
            const scName = pet.projectScopeName || (state.summary?.byProject || []).find((p) => p.id === scId)?.name || scId;
            const ovh = state.petLive?.overlayHealth || null;
            const liveBoundName = ovh?.activeProjectName || state.petLive?.projectName || '';
            const routeMode = ovh?.routingMode || '';
            const candidateLockProj =
              (state.project && state.project !== 'all' ? (state.summary?.byProject || []).find((p) => p.id === state.project) : null) ||
              (state.summary?.byProject || []).find((p) => p.id === state.detectedProjectId) ||
              null;
            return `
              <div class="scope-bar" style="margin-bottom:10px;padding:7px 11px;">
                <div class="scope-bar-left" style="font-size:11.5px;">
                  ${ICONS.folder}
                  ${scId
                    ? `<span>${isVi ? 'Đang khoá cứng Chibi vào dự án:' : 'Chibi strictly locked to:'} <strong>${esc(scName)}</strong> <span class="subtle">(${isVi ? 'chỉ hiện model, ngữ cảnh, chi phí & quota nhóm của dự án này' : 'isolated model, context, spend & model-group quota'})</span></span>`
                    : `<span>${isVi ? 'Chế độ cửa sổ:' : 'Window routing:'} <strong>${isVi ? 'Tự động theo từng cửa sổ Antigravity' : 'Auto per Antigravity window'}</strong>${liveBoundName ? ` · <span class="tag accent" style="font-size:10px;">${esc(liveBoundName)}${routeMode === 'auto-hwnd' ? ' (HWND)' : routeMode === 'auto-title' ? ' (Title)' : ''}</span>` : ''} <span class="subtle">(${isVi ? 'dropdown phía trên chỉ lọc bảng thống kê' : 'top dropdown filters analytics only'})</span></span>`}
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${scId
                    ? `<button type="button" class="mini-act-btn" id="btn-chibi-scope-clear">${ICONS.x} ${isVi ? 'Mở khoá về Tự động' : 'Unlock to Auto'}</button>`
                    : (candidateLockProj ? `<button type="button" class="mini-act-btn" id="btn-chibi-scope-lock" data-lock-proj="${esc(candidateLockProj.id)}">${ICONS.shield} ${isVi ? `Khoá riêng ${candidateLockProj.name}` : `Lock to ${candidateLockProj.name}`}</button>` : '')}
                </div>
              </div>
            `;
          })()}
          <div class="atelier-topbar">
            <div class="atelier-topbar-left">
              <label class="check-inline">
                <input class="ios-switch" type="checkbox" id="set-pet-enabled" ${pet.enabled ? 'checked' : ''}/>
                <strong>${isVi ? 'Bật Chibi' : 'Enable Chibi'}</strong>
              </label>
              ${state.capabilities?.windowOverlaySupported !== false ? `
                <div class="seg">
                  <button type="button" class="seg-btn ${pet.mode !== 'window' ? 'active' : ''}" id="btn-stop-ag-overlay" data-pet-mode="panel">${isVi ? 'Trong Panel' : 'In Panel'}</button>
                  <button type="button" class="seg-btn ${pet.mode === 'window' ? 'active' : ''}" id="btn-start-ag-overlay" data-pet-mode="window">${ICONS.popout} ${isVi ? 'Khắp Antigravity' : 'Window Overlay'}</button>
                </div>
              ` : ''}
              <label class="check-inline">
                <input class="ios-switch" type="checkbox" id="set-pet-bubble" ${pet.showBubble ? 'checked' : ''}/>
                ${isVi ? 'Bóng thoại' : 'Comic Bubble'}
              </label>
              <label class="check-inline">
                <input class="ios-switch" type="checkbox" id="set-pet-roam" ${pet.roamEnabled !== false ? 'checked' : ''}/>
                ${isVi ? 'Di chuyển theo tool' : 'Roam on tool'}
              </label>
            </div>
            <div class="atelier-topbar-right">
              <span class="subtle" style="font-size:11.5px;">${isVi ? 'Tỉ lệ hiển thị:' : 'Scale:'}</span>
              <input type="range" class="ios-range" id="rng-pet-scale" min="60" max="150" value="${Math.round((pet.scale || 1) * 100)}" style="width:96px;"/>
              <strong class="tabular" id="val-pet-scale" style="font-size:11.5px;min-width:34px;">${Math.round((pet.scale || 1) * 100)}%</strong>
            </div>
          </div>

          <div class="atelier-layout">
            <div class="atelier-stage-card">
              <div class="atelier-stage-viewport" data-stage-bg="${esc(stageBg)}" style="--accent-rgb:${hexRgbCsv(pvAccent)};">
                <div class="atelier-stage-tools">
                  <span class="stage-live-badge">${esc((poseLabels[pvPose] || pvPose).toUpperCase())}</span>
                  <div class="stage-bg-pills">
                    <button type="button" class="stage-bg-btn ${stageBg === 'dark' ? 'active' : ''}" data-stage-bg-btn="dark">${isVi ? 'Nền tối' : 'Dark'}</button>
                    <button type="button" class="stage-bg-btn ${stageBg === 'light' ? 'active' : ''}" data-stage-bg-btn="light">${isVi ? 'Nền sáng' : 'Light'}</button>
                    <button type="button" class="stage-bg-btn ${stageBg === 'grid' ? 'active' : ''}" data-stage-bg-btn="grid">${isVi ? 'Lưới' : 'Grid'}</button>
                  </div>
                </div>

                <div class="atelier-preview-bubble" id="stage-preview-bubble" data-bubble-style="${esc(pvBubStyle)}" style="--bub-gap:${Math.max(18, pvBubGapPx)}px;">
                  <div class="atelier-preview-bubble-bg" id="stage-preview-bubble-bg">${buildMangaBubbleSvg(pvBubStyle, 218, 60, bTheme)}</div>
                  <div class="atelier-preview-msg" style="color:${esc(bTheme.text)};">${esc(pvBubbleMsg)}</div>
                </div>

                <div class="atelier-preview-figure" id="stage-preview-figure" data-pose="${esc(pvPose)}" title="${isVi ? 'Bấm vào nhân vật để thử hiệu ứng tương tác' : 'Click character to test FX'}">
                  <div class="pet-aura" data-aura="${esc(pet.auraStyle || 'soft')}" style="--pet-accent:${esc(pvAccent)};"></div>
                  ${useModularLive
                    ? `<div id="atelier-live-modular-svg" class="atelier-preview-sprite atelier-preview-single" style="background-image:url('${renderModularChibiSvgDataUrl(state.creator.modular, pvPose)}');" role="img" aria-label="Anime SVG Preview"></div>`
                    : `<div class="atelier-preview-sprite ${pvSingleClass}" style="${pvSheetStyle}"></div>`}
                  ${pvAccHtml}
                  <div class="pet-fx" id="stage-preview-fx"></div>
                </div>
              </div>

              <div class="atelier-pose-mini-grid">
                ${PET_STATES.map((stName) => `
                  <button type="button" class="atelier-pose-chip ${pvPose === stName ? 'active' : ''}" data-pet-preview="${esc(stName)}">
                    ${esc(poseLabels[stName] || stName)}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="atelier-deck-card">
              <div class="atelier-subbar">
                <div class="seg">
                  <button type="button" class="seg-btn ${subTab === 'roster' ? 'active' : ''}" data-atelier-tab="roster">
                    ${isVi ? `Nhân vật (${PET_ROSTER.length + (state.customChibis?.length || 0)})` : `Characters (${PET_ROSTER.length + (state.customChibis?.length || 0)})`}
                  </button>
                  <button type="button" class="seg-btn ${subTab === 'accessories' ? 'active' : ''}" data-atelier-tab="accessories">
                    ${isVi ? 'Module hộ vệ (8)' : 'Sidekick Gear (8)'}
                  </button>
                  <button type="button" class="seg-btn ${subTab === 'style' ? 'active' : ''}" data-atelier-tab="style">
                    ${isVi ? 'Bóng thoại & FX' : 'Comic Bubble & FX'}
                  </button>
                  <button type="button" class="seg-btn ${subTab === 'creator' ? 'active' : ''}" data-atelier-tab="creator">
                    ${ICONS.plus} ${isVi ? (state.creator.editId ? 'Đang chỉnh sửa' : 'Tạo Chibi mới') : (state.creator.editId ? 'Editing' : 'Avatar Lab')}
                  </button>
                </div>
                ${accId !== 'none' ? `
                  <span class="tag accent">${esc(isVi ? equippedAccObj.nameVi : equippedAccObj.nameEn)}</span>
                ` : ''}
              </div>

              ${subTab === 'roster' ? (() => {
                const squadList = Array.isArray(pet.squad) ? pet.squad.slice(0, 4) : [];
                const totalSpawned = 1 + squadList.length;
                const squadFull = totalSpawned >= 5;
                const ramLimit = Math.max(60, Math.min(180, Number(pet.ramLimitMb) || 85));
                const ovHealth = state.petLive?.overlayHealth || state.petState?.overlayHealth || null;
                const resolveBotLabel = (bid) => {
                  const built = PET_ROSTER_MAP[bid];
                  if (built) return built.name;
                  const cust = (state.customChibis || []).find((x) => x.id === bid);
                  return cust ? cust.name : bid;
                };
                const resolveBotThumbStyle = (bid) => {
                  if (PET_SHEETS[bid]) return `background-image:url('${PET_SHEETS[bid]}');background-size:1200% 100%;background-position:0% 0%;`;
                  const cust = (state.customChibis || []).find((x) => x.id === bid);
                  const u = cust?.thumbDataUrl || cust?.sheetDataUrl || '';
                  return u ? `background-image:url('${u}');background-size:contain;` : '';
                };
                const leaderId = activeCustom ? activeCustom.id : activeBotId;
                return `
                <div class="squad-guard-bar">
                  <div class="squad-guard-head">
                    <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                      <strong style="font-size:12px;">${isVi ? `Đội hình trên Antigravity (${totalSpawned}/5)` : `Antigravity Squad (${totalSpawned}/5)`}</strong>
                      <span id="squad-ram-badge" class="tag ${(ovHealth?.guarded || ovHealth?.ecoMode) ? 'warn' : 'accent'}" style="font-size:10px;">
                        ${ICONS.shield} ${formatOverlayRamText(ovHealth, ramLimit, isVi)}
                      </span>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <div style="display:inline-flex;align-items:center;gap:5px;">
                        <span class="subtle" style="font-size:10.5px;">${isVi ? 'Trần RAM:' : 'RAM cap:'}</span>
                        <input type="range" class="ios-range" id="rng-ram-limit" min="60" max="180" step="5" value="${ramLimit}" style="width:74px;"/>
                        <strong class="tabular" id="val-ram-limit" style="font-size:10.5px;min-width:40px;">${ramLimit}MB</strong>
                      </div>
                      ${squadList.length > 0 ? `
                        <button type="button" class="mini-act-btn" id="btn-squad-clear">${isVi ? 'Chỉ giữ 1 con' : 'Leader only'}</button>
                      ` : ''}
                    </div>
                  </div>
                  <div class="squad-slot-pills">
                    <span class="squad-pill leader">
                      <span class="squad-pill-ico" style="${resolveBotThumbStyle(leaderId)}"></span>
                      <span>#1 ${esc(resolveBotLabel(leaderId))}</span>
                      <span class="subtle" style="font-size:9.5px;">${isVi ? '(Chính)' : '(Lead)'}</span>
                    </span>
                    ${squadList.map((sid, sIdx) => `
                      <span class="squad-pill">
                        <span class="squad-pill-ico" style="${resolveBotThumbStyle(sid)}"></span>
                        <span>#${sIdx + 2} ${esc(resolveBotLabel(sid))}</span>
                        <button type="button" class="squad-pill-rm" data-squad-remove="${sIdx}" title="${isVi ? 'Cho Chibi này nghỉ' : 'Despawn'}">${ICONS.x}</button>
                      </span>
                    `).join('')}
                    ${!squadFull ? `
                      <span class="subtle" style="font-size:10.5px;padding:0 4px;">
                        ${isVi ? `Bấm "+ Thả thêm" trên thẻ bất kỳ (còn ${5 - totalSpawned} chỗ)` : `Click "+ Spawn" on any card (${5 - totalSpawned} slots left)`}
                      </span>
                    ` : `<span class="tag" style="font-size:10px;">${isVi ? 'Đã đủ tối đa 5 con' : 'Max 5/5 active'}</span>`}
                  </div>
                </div>

                <div class="atelier-roster-grid">
                  ${PET_ROSTER.map((c) => {
                    const isSelected = !activeCustom && activeBotId === c.id;
                    const inSquadIdx = squadList.indexOf(c.id);
                    return `
                      <div class="pet-roster-card ${isSelected ? 'active' : ''}" data-pet-skin="${esc(c.id)}" role="button" tabindex="0">
                        <div class="pet-roster-top">
                          <div class="pet-roster-thumb" style="--char-rgb:${hexRgbCsv(c.accent)};background-image:url('${PET_SHEETS[c.id]}');background-position:0% 0%;"></div>
                          <div class="pet-roster-meta">
                            <div class="pet-roster-name-row">
                              <strong>${esc(c.name)}</strong>
                              ${c.isSvg ? `<span class="tag" style="font-size:9.5px;padding:1px 6px;">SVG</span>` : ''}
                              ${isSelected ? `<span class="tag accent">${isVi ? 'Đang dùng' : 'Active'}</span>` : ''}
                            </div>
                            <div class="pet-roster-theme">${esc(isVi ? c.titleVi : c.titleEn)}</div>
                          </div>
                        </div>
                        <div class="pet-roster-tagline">${esc(isVi ? c.taglineVi : c.taglineEn)}</div>
                        <div class="custom-bot-actions" style="margin-top:6px;">
                          ${isSelected
                            ? `<span class="mini-act-btn" style="opacity:0.78;cursor:default;">${ICONS.check} ${isVi ? 'Bot chính (#1)' : 'Leader (#1)'}</span>`
                            : inSquadIdx >= 0
                              ? `<button type="button" class="mini-act-btn active-chip" data-squad-remove="${inSquadIdx}" title="${isVi ? 'Bấm để rút khỏi đội hình' : 'Click to despawn'}">${ICONS.check} ${isVi ? `Trong đội (#${inSquadIdx + 2})` : `In squad (#${inSquadIdx + 2})`}</button>`
                              : `<button type="button" class="mini-act-btn" data-squad-add="${esc(c.id)}" ${squadFull ? 'disabled' : ''}>
                                  ${squadFull ? (isVi ? 'Đủ 5/5' : 'Max 5/5') : `${ICONS.plus} ${isVi ? 'Thả thêm' : 'Spawn +1'}`}
                                </button>`}
                        </div>
                      </div>
                    `;
                  }).join('')}
                  ${(state.customChibis || []).map((c) => {
                    const isSelected = activeCustom?.id === c.id;
                    const inSquadIdx = squadList.indexOf(c.id);
                    const bgUrl = c.thumbDataUrl || c.sheetDataUrl || '';
                    return `
                      <div class="pet-roster-card ${isSelected ? 'active' : ''}" data-pet-skin="${esc(c.id)}" role="button" tabindex="0">
                        <div class="pet-roster-top">
                          <div class="pet-roster-thumb custom-bot-thumb" style="--char-rgb:${hexRgbCsv(c.accent || '#38BDF8')};${bgUrl ? `background-image:url('${bgUrl}');` : ''}"></div>
                          <div class="pet-roster-meta">
                            <div class="pet-roster-name-row">
                              <strong>${esc(c.name)}</strong>
                              ${isSelected ? `<span class="tag accent">${isVi ? 'Đang dùng' : 'Active'}</span>` : `<span class="tag">${isVi ? 'Tự thiết kế' : 'Custom'}</span>`}
                            </div>
                            <div class="pet-roster-theme">${esc(c.catchphrase || c.subtitle || (isVi ? 'Nhân vật riêng' : 'Custom character'))}</div>
                          </div>
                        </div>
                        <div class="custom-bot-actions">
                          ${isSelected
                            ? `<span class="mini-act-btn" style="opacity:0.78;cursor:default;">${ICONS.check} ${isVi ? 'Bot chính (#1)' : 'Leader (#1)'}</span>`
                            : inSquadIdx >= 0
                              ? `<button type="button" class="mini-act-btn active-chip" data-squad-remove="${inSquadIdx}" title="${isVi ? 'Bấm để rút khỏi đội hình' : 'Click to despawn'}">${ICONS.check} ${isVi ? `Trong đội (#${inSquadIdx + 2})` : `In squad (#${inSquadIdx + 2})`}</button>`
                              : `<button type="button" class="mini-act-btn" data-squad-add="${esc(c.id)}" ${squadFull ? 'disabled' : ''}>${squadFull ? (isVi ? 'Đủ 5/5' : 'Max 5/5') : `${ICONS.plus} ${isVi ? 'Thả thêm' : 'Spawn +1'}`}</button>`}
                          <button type="button" class="mini-act-btn" data-edit-custom="${esc(c.id)}">${ICONS.edit} ${isVi ? 'Sửa' : 'Edit'}</button>
                          <button type="button" class="mini-act-btn" data-export-custom="${esc(c.id)}">${ICONS.download} .chibipack</button>
                          <button type="button" class="mini-act-btn danger" data-delete-custom="${esc(c.id)}" title="${isVi ? 'Xoá nhân vật này' : 'Delete'}">${ICONS.trash}</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                  <button type="button" class="atelier-new-char-card" id="btn-open-creator-new">
                    <span>${ICONS.plus}</span>
                    <span>${isVi ? 'Mở Xưởng Thiết Kế Chibi Mới' : 'Open Custom Avatar Lab'}</span>
                    <span class="subtle" style="font-size:10.5px;font-weight:500;">${isVi ? 'Lắp Anime SVG hoặc tái tạo 12 biểu cảm từ 1 ảnh' : 'Anime SVG lab or 12-expression rig from 1 image'}</span>
                  </button>
                </div>`;
              })() : ''}

              ${subTab === 'accessories' ? `
                <div>
                  <div class="subtle" style="font-size:11.5px;margin-bottom:10px;">
                    ${isVi ? 'Module hộ vệ bay lơ lửng cạnh vai / đỉnh đầu — không đè lên mũ giáp hay thú cưng, sắc nét trên cả nền tối lẫn nền sáng:' : 'Orbital sidekick drones, holo-HUDs & energy halos — zero hood collision, crisp on dark and light themes:'}
                  </div>
                  <div class="atelier-acc-grid">
                    ${PET_ACCESSORIES.map((a) => {
                      const isAct = accId === a.id;
                      const imgSrc = ACCESSORY_IMAGES[a.id];
                      return `
                        <button type="button" class="atelier-acc-card ${isAct ? 'active' : ''}" data-pet-acc="${esc(a.id)}">
                          <span class="atelier-acc-tag">${esc(isVi ? (a.tagVi || 'Gear') : (a.tagEn || 'Gear'))}</span>
                          <div class="atelier-acc-thumb">
                            ${imgSrc
                              ? `<img src="${imgSrc}" alt="${esc(isVi ? a.nameVi : a.nameEn)}"/>`
                              : `<span class="atelier-acc-none">${ICONS.x}</span>`}
                          </div>
                          <span class="atelier-acc-lbl">${esc(isVi ? a.nameVi : a.nameEn)}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>

                  ${accId !== 'none' ? `
                    <div class="atelier-rig-bar">
                      <div>
                        <div class="slider-head"><span>${isVi ? 'Lệch ngang (X)' : 'Orbit X'}</span><strong class="tabular" id="val-acc-x">${Math.round(userOffX * 100)}%</strong></div>
                        <input type="range" class="ios-range" id="rng-acc-x" min="-45" max="45" value="${Math.round(userOffX * 100)}"/>
                      </div>
                      <div>
                        <div class="slider-head"><span>${isVi ? 'Độ cao (Y)' : 'Orbit Y'}</span><strong class="tabular" id="val-acc-y">${Math.round(userOffY * 100)}%</strong></div>
                        <input type="range" class="ios-range" id="rng-acc-y" min="-35" max="35" value="${Math.round(userOffY * 100)}"/>
                      </div>
                      <div>
                        <div class="slider-head"><span>${isVi ? 'Cỡ module' : 'Module Size'}</span><strong class="tabular" id="val-acc-scale">${Math.round(userAccScale * 100)}%</strong></div>
                        <input type="range" class="ios-range" id="rng-acc-scale" min="65" max="145" value="${Math.round(userAccScale * 100)}"/>
                      </div>
                      <button type="button" class="btn" id="btn-reset-acc-rig">${isVi ? 'Đặt chuẩn' : 'Reset'}</button>
                    </div>
                  ` : ''}
                </div>
              ` : ''}

              ${subTab === 'style' ? `
                <div class="atelier-style-stack">
                  <div class="atelier-style-block">
                    <span class="atelier-field-lbl">${isVi ? 'Giấy & nét mực bóng thoại truyện tranh' : 'Manga speech bubble paper & ink'}</span>
                    <div class="atelier-chip-row">
                      ${PET_BUBBLE_THEMES.map((th) => `
                        <button type="button" class="atelier-swatch-pill ${(pet.bubbleTheme || 'manga-classic') === th.id ? 'active' : ''}" data-pet-btheme="${esc(th.id)}">
                          <span class="atelier-swatch-dot" style="background:${th.preview};"></span>
                          <span>${esc(isVi ? th.nameVi : th.nameEn)}</span>
                        </button>
                      `).join('')}
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
                    <div class="atelier-style-block">
                      <span class="atelier-field-lbl">${isVi ? 'Hiệu ứng tia sáng khi hoàn tất lượt' : 'Turn completion & click FX'}</span>
                      <div class="atelier-chip-row">
                        ${PET_FX_STYLES.map((fx) => `
                          <button type="button" class="atelier-swatch-pill ${(pet.fxStyle || 'bolts') === fx.id ? 'active' : ''}" data-pet-fx="${esc(fx.id)}">
                            <span class="atelier-fx-ico" style="color:${esc(fx.color)};">${fxIconMap[fx.id] || ICONS.fxBolts}</span>
                            <span>${esc(isVi ? fx.nameVi : fx.nameEn)}</span>
                          </button>
                        `).join('')}
                      </div>
                    </div>
                    <div class="atelier-style-block">
                      <span class="atelier-field-lbl">${isVi ? 'Đế quang ảnh dưới chân' : 'Ground holo pad'}</span>
                      <div class="atelier-chip-row">
                        ${PET_AURA_STYLES.map((au) => `
                          <button type="button" class="atelier-swatch-pill ${(pet.auraStyle || 'soft') === au.id ? 'active' : ''}" data-pet-aura="${esc(au.id)}">
                            <span>${esc(isVi ? au.nameVi : au.nameEn)}</span>
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  </div>
                  <div class="atelier-style-block">
                    <div class="atelier-id-grid">
                      <div>
                        <label class="atelier-field-lbl" for="atelier-custom-name">${isVi ? 'Định danh hiển thị (<=24 ký tự)' : 'Display callsign'}</label>
                        <input type="text" class="atelier-input" id="atelier-custom-name" maxlength="24" value="${esc(pet.customName || '')}" placeholder="${esc(activeCustom?.name || PET_ROSTER_MAP[activeBotId]?.name || 'Shin Cá Sấu')}"/>
                      </div>
                      <div>
                        <label class="atelier-field-lbl" for="atelier-custom-cp">${isVi ? 'Thông điệp gắn kèm báo cáo Quota' : 'Custom status prefix'}</label>
                        <input type="text" class="atelier-input" id="atelier-custom-cp" maxlength="80" value="${esc(pet.customCatchphrase || '')}" placeholder="${isVi ? 'VD: Khoá chặt ngữ cảnh <150K!' : 'e.g. Keep context <150K!'}"/>
                      </div>
                      <div style="display:flex;gap:6px;">
                        <button type="button" class="btn primary" id="btn-save-pet-identity">${ICONS.check} ${isVi ? 'Áp dụng' : 'Apply'}</button>
                        ${(pet.customName || pet.customCatchphrase) ? `<button type="button" class="btn" id="btn-clear-pet-identity">${isVi ? 'Mặc định' : 'Reset'}</button>` : ''}
                      </div>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${subTab === 'creator' ? `
                <div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                    <div class="seg">
                      <button type="button" class="seg-btn ${creatorMode === 'modular' ? 'active' : ''}" data-creator-mode="modular">
                        ${ICONS.sparkles} ${isVi ? 'Lắp Anime SVG' : 'Anime SVG Lab'}
                      </button>
                      <button type="button" class="seg-btn ${creatorMode === 'upload' ? 'active' : ''}" data-creator-mode="upload">
                        ${ICONS.image} ${isVi ? '1 Ảnh / Link / AI' : '1-Image / URL / AI'}
                      </button>
                    </div>
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                      ${creatorMode === 'modular' ? `
                        <button type="button" class="btn" id="btn-modular-undo" ${(state.creator.history || []).length === 0 ? 'disabled' : ''}>
                          ${isVi ? 'Hoàn tác' : 'Undo'}
                        </button>
                        <button type="button" class="btn" id="btn-modular-random">
                          ${ICONS.refresh} ${isVi ? 'Random Gu' : 'Random'}
                        </button>
                        <button type="button" class="btn" id="btn-modular-export-svg" title="${isVi ? 'Tải file vector .SVG sắc nét' : 'Download crisp .SVG vector'}">
                          ${ICONS.download} .SVG
                        </button>
                      ` : ''}
                      ${state.creator.editId ? `
                        <button type="button" class="btn" id="btn-cancel-creator-edit">${ICONS.x} ${isVi ? 'Huỷ sửa' : 'Cancel'}</button>
                      ` : ''}
                    </div>
                  </div>

                  ${creatorMode === 'modular' ? `
                    <div class="atelier-style-stack" style="gap:10px;">
                      <div class="genz-vibe-box">
                        <div class="genz-vibe-row">
                          <input type="text" class="atelier-input genz-vibe-input" id="genz-vibe-input" maxlength="90" value="${esc(state.creator.vibePrompt || '')}" placeholder="${isVi ? 'Gõ gu Gen Z tự lắp ngay (vd: hồ ly tóc trắng kiếm đỏ, mèo hồng trà sữa)...' : 'Type anime vibe (e.g. white-hair kitsune katana, pink neko boba)...'}"/>
                          <button type="button" class="btn primary" id="btn-genz-vibe-apply" style="white-space:nowrap;">
                            ${ICONS.zap} ${isVi ? 'Lắp nhanh' : 'Auto-Build'}
                          </button>
                        </div>
                        <div class="genz-vibe-chips">
                          ${GENZ_VIBE_CHIPS.map((vc) => `
                            <button type="button" class="genz-vibe-chip" data-genz-vibe="${esc(vc.promptVi)}">${esc(isVi ? vc.labelVi : vc.labelEn)}</button>
                          `).join('')}
                        </div>
                      </div>

                      <div class="creator-part-tabs">
                        ${[
                          ['preset', isVi ? 'Mẫu đẹp' : 'Presets'],
                          ['head', isVi ? 'Tóc & Mũ' : 'Hair & Ears'],
                          ['face', isVi ? 'Mặt & Mắt' : 'Face & Eyes'],
                          ['outfit', isVi ? 'Trang phục' : 'Outfit'],
                          ['prop', isVi ? 'Đạo cụ' : 'Gear'],
                          ['identity', isVi ? 'Lời thoại' : 'Speech']
                        ].map(([tk, tLbl]) => `
                          <button type="button" class="creator-part-tab ${partTab === tk ? 'active' : ''}" data-creator-part-tab="${tk}">${tLbl}</button>
                        `).join('')}
                      </div>

                      ${partTab === 'preset' ? `
                        <div class="part-visual-grid">
                          ${AVATAR_PRESETS.map((pr) => {
                            const isAct = mod.headStyle === pr.headStyle && mod.outfitStyle === pr.outfitStyle && (mod.suitColor || '').toUpperCase() === pr.suitColor.toUpperCase();
                            const thumb = renderAvatarThumbDataUrl(pr, 'full', 92);
                            return `
                              <button type="button" class="part-visual-card ${isAct ? 'active' : ''}" data-mod-preset="${esc(pr.id)}">
                                <span class="part-visual-badge">${esc(isVi ? pr.tagVi : pr.tagEn)}</span>
                                <div class="part-visual-thumb"><img src="${thumb}" alt="${esc(pr.nameVi)}"/></div>
                                <span class="part-visual-lbl">${esc(isVi ? pr.nameVi : pr.nameEn)}</span>
                              </button>
                            `;
                          }).join('')}
                        </div>
                        <div class="swatch-row-wrap">
                          <span class="atelier-field-lbl" style="margin:0;">${isVi ? 'Phối màu nhanh:' : 'Quick palettes:'}</span>
                          <div class="atelier-chip-row">
                            ${AVATAR_COLOR_PRESETS.map((cp, idx) => `
                              <button type="button" class="mini-act-btn" data-mod-palette="${idx}">
                                <span style="width:8px;height:8px;border-radius:999px;background:${esc(cp.suitColor)};display:inline-block;"></span>
                                <span style="width:8px;height:8px;border-radius:999px;background:${esc(cp.eyeColor)};display:inline-block;"></span>
                                <span>${esc(cp.nameVi)}</span>
                              </button>
                            `).join('')}
                          </div>
                        </div>
                      ` : ''}

                      ${partTab === 'head' ? `
                        <div class="part-visual-grid">
                          ${AVATAR_HEAD_STYLES.map((hs) => {
                            const thumb = renderAvatarThumbDataUrl({ ...mod, headStyle: hs.id }, 'head', 92);
                            return `
                              <button type="button" class="part-visual-card ${mod.headStyle === hs.id ? 'active' : ''}" data-mod-head="${esc(hs.id)}">
                                <div class="part-visual-thumb"><img src="${thumb}" alt="${esc(hs.nameVi)}"/></div>
                                <span class="part-visual-lbl">${esc(isVi ? hs.nameVi : hs.nameEn)}</span>
                              </button>
                            `;
                          }).join('')}
                        </div>
                        ${renderSwatchBar(isVi ? 'Màu tóc / mũ giáp' : 'Hair / helm color', 'hairColor', HAIR_SWATCHES, mod.hairColor, 'mod-col-hair')}
                      ` : ''}

                      ${partTab === 'face' ? `
                        <div>
                          <span class="atelier-field-lbl">${isVi ? 'Ánh mắt & Kính' : 'Eyes & Visor'}</span>
                          <div class="part-visual-grid">
                            ${AVATAR_EYE_STYLES.map((es) => {
                              const thumb = renderAvatarThumbDataUrl({ ...mod, eyeStyle: es.id }, 'face', 88);
                              return `
                                <button type="button" class="part-visual-card ${mod.eyeStyle === es.id ? 'active' : ''}" data-mod-eye="${esc(es.id)}">
                                  <div class="part-visual-thumb"><img src="${thumb}" alt="${esc(es.nameVi)}"/></div>
                                  <span class="part-visual-lbl">${esc(isVi ? es.nameVi : es.nameEn)}</span>
                                </button>
                              `;
                            }).join('')}
                          </div>
                        </div>
                        ${renderSwatchBar(isVi ? 'Màu mắt / LED' : 'Eye / LED glow', 'eyeColor', EYE_SWATCHES, mod.eyeColor, 'mod-col-eye')}
                        <div>
                          <span class="atelier-field-lbl">${isVi ? 'Biểu cảm miệng' : 'Mouth Expression'}</span>
                          <div class="part-visual-grid">
                            ${AVATAR_MOUTH_STYLES.map((ms) => {
                              const thumb = renderAvatarThumbDataUrl({ ...mod, mouthStyle: ms.id }, 'face', 88);
                              return `
                                <button type="button" class="part-visual-card ${(mod.mouthStyle || 'smile') === ms.id ? 'active' : ''}" data-mod-mouth="${esc(ms.id)}">
                                  <div class="part-visual-thumb"><img src="${thumb}" alt="${esc(ms.nameVi)}"/></div>
                                  <span class="part-visual-lbl">${esc(isVi ? ms.nameVi : ms.nameEn)}</span>
                                </button>
                              `;
                            }).join('')}
                          </div>
                        </div>
                        ${renderSwatchBar(isVi ? 'Tông da' : 'Skin tone', 'skinTone', SKIN_SWATCHES, mod.skinTone, 'mod-col-skin')}
                      ` : ''}

                      ${partTab === 'outfit' ? `
                        <div class="part-visual-grid">
                          ${AVATAR_OUTFITS.map((of) => {
                            const thumb = renderAvatarThumbDataUrl({ ...mod, outfitStyle: of.id }, 'body', 92);
                            return `
                              <button type="button" class="part-visual-card ${(mod.outfitStyle || 'hoodie') === of.id ? 'active' : ''}" data-mod-outfit="${esc(of.id)}">
                                <div class="part-visual-thumb"><img src="${thumb}" alt="${esc(of.nameVi)}"/></div>
                                <span class="part-visual-lbl">${esc(isVi ? of.nameVi : of.nameEn)}</span>
                              </button>
                            `;
                          }).join('')}
                        </div>
                        ${renderSwatchBar(isVi ? 'Màu trang phục' : 'Outfit color', 'suitColor', SUIT_SWATCHES, mod.suitColor, 'mod-col-suit')}
                      ` : ''}

                      ${partTab === 'prop' ? `
                        <div class="part-visual-grid">
                          ${AVATAR_GEAR_PROPS.map((gp) => {
                            const thumb = renderAvatarThumbDataUrl({ ...mod, gearProp: gp.id }, 'prop', 92);
                            return `
                              <button type="button" class="part-visual-card ${mod.gearProp === gp.id ? 'active' : ''}" data-mod-prop="${esc(gp.id)}">
                                <div class="part-visual-thumb"><img src="${thumb}" alt="${esc(gp.nameVi)}"/></div>
                                <span class="part-visual-lbl">${esc(isVi ? gp.nameVi : gp.nameEn)}</span>
                              </button>
                            `;
                          }).join('')}
                        </div>
                      ` : ''}

                      ${partTab === 'identity' ? `
                        <div class="atelier-style-block">
                          <label class="atelier-field-lbl" for="creator-cp">${isVi ? 'Câu cửa miệng hiển thị trong bóng thoại truyện tranh' : 'Signature comic speech line'}</label>
                          <input type="text" class="atelier-input" id="creator-cp" maxlength="80" value="${esc(state.creator.catchphrase)}" placeholder="${isVi ? 'VD: Khoá chặt quota, code mượt cả ngày!' : 'e.g. Context locked & clean!'}"/>
                          <div class="subtle" style="font-size:11px;margin-top:6px;">
                            ${isVi ? 'Gõ thử để xem bóng thoại trên sân khấu cập nhật trực tiếp.' : 'Type to preview live in the comic speech bubble.'}
                          </div>
                        </div>
                      ` : ''}

                      <div class="creator-deploy-bar">
                        <input type="text" class="atelier-input" id="creator-name" maxlength="24" value="${esc(state.creator.name)}" placeholder="${isVi ? 'Đặt tên cho Chibi (VD: Kuro, Aegis...)' : 'Name your Chibi...'}"/>
                        <button type="button" class="btn primary" id="btn-modular-deploy" ${state.atelierBusy ? 'disabled' : ''}>
                          ${ICONS.check} ${state.atelierBusy
                            ? (isVi ? 'Đang tạo 12 tư thế...' : 'Building...')
                            : (state.creator.editId ? (isVi ? 'Cập nhật ngay' : 'Update Chibi') : (isVi ? 'Lưu & Dùng ngay' : 'Save & Equip'))}
                        </button>
                      </div>
                    </div>
                  ` : `
                    <div class="atelier-style-stack" style="gap:11px;">
                      <input type="file" id="creator-slot-file-input" accept="image/*" style="display:none;"/>
                      <input type="file" id="creator-strip-input" accept="image/*" style="display:none;"/>

                      ${state.creator.slots.idle?.frameDataUrl ? (() => {
                        const baseCv = state.creator.slots.idle.canvas;
                        const extraSlotsCount = Object.keys(state.creator.slots || {}).filter((k) => k !== 'idle').length;
                        const cvRigInfo = baseCv ? detectCharacterRig(baseCv, creatorExprOpts) : null;
                        const liveGalleryPoses = ['happy', 'alert', 'sleep', 'thinking', 'working', 'shy'];
                        const galleryCardsHtml = baseCv
                          ? liveGalleryPoses.map((gp) => {
                              let gpUrl = state.creator.slots[gp]?.frameDataUrl || '';
                              if (!gpUrl) {
                                try {
                                  gpUrl = renderSynthesizedVariant(baseCv, gp, creatorExprOpts).frameDataUrl;
                                } catch {
                                  gpUrl = state.creator.slots.idle.frameDataUrl;
                                }
                              }
                              return `
                                <button type="button" class="expr-live-card ${pvPose === gp ? 'active' : ''}" data-pet-preview="${esc(gp)}" title="${esc(poseLabels[gp] || gp)}">
                                  <img src="${gpUrl}" alt="${esc(poseLabels[gp] || gp)}"/>
                                  <span>${esc(poseLabels[gp] || gp)}</span>
                                </button>
                              `;
                            }).join('')
                          : '';
                        const cvBadgeText = cvRigInfo?.cvDetected
                          ? (isVi
                              ? `CV Tự bắt trúng mắt · ${cvRigInfo.detectedEyeStyle === 'chibi-dot' ? 'Mắt Chibi Tròn' : 'Mắt Anime Màu'}`
                              : `CV Eyes Locked · ${cvRigInfo.detectedEyeStyle === 'chibi-dot' ? 'Round Chibi' : 'Anime Iris'}`)
                          : (isVi ? 'Khớp khung mặt tự động' : 'Auto Face Rig');
                        return `
                        <div class="creator-hero-filled">
                          <div class="creator-slot-preview" style="width:82px;height:82px;">
                            <img src="${state.creator.slots.idle.frameDataUrl}" alt="Chibi" style="width:76px;height:76px;"/>
                          </div>
                          <div style="display:flex;flex-direction:column;gap:8px;min-width:0;width:100%;">
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                                <strong style="font-size:12.5px;">${isVi ? 'Tự tái tạo đủ 12 biểu cảm từ ảnh này' : '12 Live Expressions Auto-Rigged'}</strong>
                                <span class="tag accent" style="font-size:9.5px;padding:1.5px 6px;">${esc(cvBadgeText)}</span>
                              </div>
                              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                                ${extraSlotsCount > 0 ? `<button type="button" class="mini-act-btn" id="btn-creator-regen-from-idle">${ICONS.refresh} ${isVi ? 'Sinh lại 12 biểu cảm' : 'Regenerate 12'}</button>` : ''}
                                <button type="button" class="mini-act-btn" id="btn-hero-replace-img">${ICONS.upload} ${isVi ? 'Đổi ảnh' : 'Replace'}</button>
                                <button type="button" class="mini-act-btn danger" id="btn-creator-clear-all">${ICONS.trash} ${isVi ? 'Xoá' : 'Clear'}</button>
                              </div>
                            </div>
                            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
                              <label class="check-inline" style="font-size:11.5px;">
                                <input class="ios-switch" type="checkbox" id="creator-auto-cutout" ${state.creator.autoCutout !== false ? 'checked' : ''}/>
                                ${isVi ? 'Tự tách nền' : 'Auto cutout'}
                              </label>
                              <div style="display:inline-flex;align-items:center;gap:6px;flex:1;min-width:140px;">
                                <span class="subtle" style="font-size:11px;white-space:nowrap;">${isVi ? 'Độ sạch viền:' : 'Edge clean:'}</span>
                                <input type="range" class="ios-range" id="rng-cutout-tol" min="15" max="85" value="${state.creator.cutoutTolerance || 42}"/>
                                <strong class="tabular" id="val-cutout-tol" style="font-size:11px;min-width:22px;">${state.creator.cutoutTolerance || 42}</strong>
                              </div>
                            </div>
                            <div class="expr-rig-panel">
                              <div class="expr-rig-row">
                                <span class="subtle" style="font-size:10.5px;font-weight:600;white-space:nowrap;">${isVi ? 'Biểu cảm:' : 'Expression:'}</span>
                                <div class="atelier-chip-row" style="gap:4px;">
                                  ${EXPRESSION_MODES.map((em) => `
                                    <button type="button" class="mini-act-btn ${creatorExprOpts.expressionMode === em.id ? 'active-chip' : ''}" data-expr-mode="${esc(em.id)}">
                                      ${esc(isVi ? em.nameVi : em.nameEn)}
                                    </button>
                                  `).join('')}
                                </div>
                              </div>
                              ${creatorExprOpts.expressionMode === 'anime-face-rebuild' ? `
                                <div class="expr-rig-row" style="margin-top:6px;">
                                  <span class="subtle" style="font-size:10.5px;font-weight:600;white-space:nowrap;">${isVi ? 'Kiểu mắt:' : 'Eye style:'}</span>
                                  <div class="atelier-chip-row" style="gap:4px;">
                                    ${EYE_STYLES.map((es) => `
                                      <button type="button" class="mini-act-btn ${creatorExprOpts.eyeStyle === es.id ? 'active-chip' : ''}" data-eye-style="${esc(es.id)}">
                                        ${esc(isVi ? es.nameVi : es.nameEn)}
                                      </button>
                                    `).join('')}
                                  </div>
                                </div>
                              ` : ''}
                              <div class="expr-rig-row" style="margin-top:6px;">
                                <span class="subtle" style="font-size:10.5px;font-weight:600;white-space:nowrap;">${isVi ? 'Khớp mặt:' : 'Face rig:'}</span>
                                <div class="atelier-chip-row" style="gap:4px;">
                                  ${RIG_PRESETS.map((rp) => `
                                    <button type="button" class="mini-act-btn ${creatorExprOpts.rigPreset === rp.id ? 'active-chip' : ''}" data-rig-preset="${esc(rp.id)}">
                                      ${esc(isVi ? rp.nameVi : rp.nameEn)}
                                    </button>
                                  `).join('')}
                                </div>
                              </div>
                              <div class="expr-sliders-grid">
                                <div class="expr-slider-cell">
                                  <span class="subtle">${isVi ? 'Tâm X:' : 'Face X:'}</span>
                                  <input type="range" class="ios-range" id="rng-face-offset-x" min="-22" max="22" value="${creatorExprOpts.faceOffsetX}"/>
                                  <strong class="tabular" id="val-face-offset-x">${creatorExprOpts.faceOffsetX}%</strong>
                                </div>
                                <div class="expr-slider-cell">
                                  <span class="subtle">${isVi ? 'Tầm Y:' : 'Face Y:'}</span>
                                  <input type="range" class="ios-range" id="rng-face-offset" min="-22" max="22" value="${creatorExprOpts.faceOffsetY}"/>
                                  <strong class="tabular" id="val-face-offset">${creatorExprOpts.faceOffsetY}%</strong>
                                </div>
                                <div class="expr-slider-cell">
                                  <span class="subtle">${isVi ? 'Cỡ mắt:' : 'Eye sz:'}</span>
                                  <input type="range" class="ios-range" id="rng-eye-scale" min="-20" max="25" value="${creatorExprOpts.eyeScale}"/>
                                  <strong class="tabular" id="val-eye-scale">${creatorExprOpts.eyeScale}%</strong>
                                </div>
                              </div>
                              ${galleryCardsHtml ? `
                                <div class="expr-live-gallery-wrap">
                                  <div class="subtle" style="font-size:10px;margin-bottom:4px;">${isVi ? 'Xem nhanh 6 biểu cảm động vừa tái tạo (bấm để thử trên sân khấu):' : 'Live preview of synthesized expressions (click to stage):'}</div>
                                  <div class="expr-live-strip" id="expr-live-strip">${galleryCardsHtml}</div>
                                </div>
                              ` : ''}
                            </div>
                          </div>
                        </div>`;
                      })() : `
                        <div class="creator-hero-drop" id="creator-hero-dropzone" role="button" tabindex="0">
                          <span style="color:var(--accent-text);">${ICONS.upload}</span>
                          <strong style="font-size:13px;">${isVi ? 'Thả 1 ảnh (.PNG / .JPG / .WebP / .SVG), gói .ZIP / .chibipack hoặc Ctrl+V ngay!' : 'Drop 1 image (PNG / JPG / WebP / SVG), .ZIP / .chibipack archive, or press Ctrl+V!'}</strong>
                          <span class="subtle" style="font-size:11.5px;max-width:410px;line-height:1.45;">
                            ${isVi ? 'Copy ảnh từ Pinterest/web rồi Ctrl+V thẳng vào đây, hoặc thả thẳng file .ZIP chứa ảnh Chibi. Tool tự giải nén, tách nền sạch viền và tự ghép đủ 12 biểu cảm.' : 'Paste an image from Pinterest/web with Ctrl+V, or drop a .ZIP containing Chibi images. Auto-extracts, removes background, and synthesizes all 12 expressions.'}
                          </span>
                          <label class="check-inline" style="font-size:11.5px;margin-top:4px;" id="creator-drop-cutout-wrap">
                            <input class="ios-switch" type="checkbox" id="creator-auto-cutout" ${state.creator.autoCutout !== false ? 'checked' : ''}/>
                            ${isVi ? 'Tự động tách nền khi tải lên' : 'Auto remove background on upload'}
                          </label>
                        </div>
                      `}

                      <div class="genz-url-row">
                        <input type="url" class="atelier-input" id="creator-image-url" value="${esc(state.creator.urlDraft || '')}" placeholder="${isVi ? 'Hoặc dán link ảnh trực tiếp từ Pinterest / web (https://...)...' : 'Or paste direct image / Pinterest URL (https://...)...'}"/>
                        <button type="button" class="btn" id="btn-creator-fetch-url" ${state.creator.urlLoading ? 'disabled' : ''} style="white-space:nowrap;">
                          ${ICONS.download} ${state.creator.urlLoading ? (isVi ? 'Đang nạp...' : 'Loading...') : (isVi ? 'Nạp link ảnh' : 'Fetch URL')}
                        </button>
                      </div>

                      <div class="atelier-id-grid">
                        <div>
                          <label class="atelier-field-lbl" for="creator-name">${isVi ? 'Tên nhân vật' : 'Name'}</label>
                          <input type="text" class="atelier-input" id="creator-name" maxlength="24" value="${esc(state.creator.name)}" placeholder="${isVi ? 'VD: Yuki, Bocchi, Mèo Đen...' : 'e.g. Yuki, Bocchi...'}"/>
                        </div>
                        <div>
                          <label class="atelier-field-lbl" for="creator-cp">${isVi ? 'Câu cửa miệng (tuỳ chọn)' : 'Catchphrase'}</label>
                          <input type="text" class="atelier-input" id="creator-cp" maxlength="80" value="${esc(state.creator.catchphrase)}" placeholder="${isVi ? 'VD: Canh gác từng đồng token!' : 'e.g. Guarding every token!'}"/>
                        </div>
                        <button type="button" class="btn primary" id="btn-creator-save" ${state.atelierBusy || !state.creator.slots.idle ? 'disabled' : ''}>
                          ${ICONS.check} ${state.atelierBusy
                            ? (isVi ? 'Đang lưu...' : 'Saving...')
                            : (isVi ? (state.creator.editId ? 'Cập nhật ngay' : 'Lưu & Dùng ngay') : 'Save & Equip')}
                        </button>
                      </div>

                      <details class="creator-adv-drawer" id="creator-adv-drawer" ${state.creator.advOpen ? 'open' : ''}>
                        <summary>
                          <span>${isVi ? 'Tầng AI & Nâng cao: Sinh lưới 12 dáng đồng bộ hoặc cắt Sprite (2×2 / 4×3 / 12×1)' : 'AI 12-Pose Sheet & Advanced: Copy 4x3 AI Prompt or Slice Grid'}</span>
                          <span class="subtle" style="font-size:10.5px;">${Object.keys(state.creator.slots || {}).length}/12</span>
                        </summary>
                        <div class="genz-ai-pipeline-box">
                          <div style="font-size:11.5px;line-height:1.45;color:var(--fg-2);">
                            ${isVi
                              ? '<strong>Tự động hoá 1 ảnh → 12 tư thế cùng 1 nhân vật:</strong> Bấm chép Prompt chuẩn nền xanh <code>#00FF00</code>, dán kèm 1 ảnh gốc vào Gemini / Antigravity / ChatGPT, rồi thả ảnh lưới kết quả (2×2 hoặc 4×3) vào nút cắt tự động bên dưới.'
                              : '<strong>1-Image → 12 Coherent Poses AI Pipeline:</strong> Copy the tuned #00FF00 green-screen 4x3 prompt, attach your 1 photo in Gemini / Antigravity, then drop the generated grid into Auto-Slice below.'}
                          </div>
                          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                            <button type="button" class="btn" id="btn-copy-ai-12pose-prompt">
                              ${ICONS.copy} ${isVi ? 'Chép Prompt AI Lưới 4×3 (#00FF00)' : 'Copy 4x3 AI Sheet Prompt'}
                            </button>
                            <button type="button" class="btn primary" id="btn-creator-slice-strip" ${state.atelierBusy ? 'disabled' : ''}>
                              ${ICONS.image} ${isVi ? 'Cắt tự động lưới 2×2 / 4×3 / Dải 12' : 'Auto-Slice 2x2 / 4x3 / Strip'}
                            </button>
                          </div>
                        </div>
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:8px 0;">
                          <label class="check-inline" style="font-size:11.5px;">
                            <input class="ios-switch" type="checkbox" id="creator-pro12" ${state.creator.pro12Mode ? 'checked' : ''}/>
                            ${isVi ? 'Mở đủ 12 ô tải tay từng dáng' : 'Show all 12 manual pose slots'}
                          </label>
                        </div>
                        <div class="creator-slots-grid">
                          ${creatorSlotDefs.map((sd) => {
                            const slotData = state.creator.slots[sd.pose];
                            return `
                              <div class="creator-slot-card ${slotData ? 'filled' : ''} ${sd.required ? 'required' : ''}" data-creator-slot="${esc(sd.pose)}" role="button" tabindex="0">
                                ${slotData ? `<button type="button" class="creator-slot-clear" data-clear-slot="${esc(sd.pose)}" title="${isVi ? 'Xoá ô này' : 'Clear slot'}">${ICONS.x}</button>` : ''}
                                <div class="creator-slot-preview">
                                  ${slotData?.frameDataUrl
                                    ? `<img src="${slotData.frameDataUrl}" alt="${esc(sd.title)}"/>`
                                    : `<span style="color:var(--fg-3);">${ICONS.upload}</span>`}
                                </div>
                                <div>
                                  <div class="creator-slot-title">${esc(sd.title)}</div>
                                  <div class="creator-slot-hint">${esc(slotData ? (isVi ? 'Đã nạp' : 'Loaded') : sd.hint)}</div>
                                </div>
                              </div>
                            `;
                          }).join('')}
                        </div>
                      </details>
                    </div>
                  `}
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderSettingsShortcutToChibi() {
    const isVi = state.lang === 'vi';
    const pet = state.pet || {};
    const accObj = PET_ACCESSORY_MAP[pet.accessory || 'none'] || PET_ACCESSORIES[0];
    return `
      <div class="scope-bar" style="margin-bottom:14px;">
        <div class="scope-bar-left">
          ${ICONS.sparkles}
          <strong>${isVi ? 'Xưởng Chibi & Phối Đồ:' : 'Chibi Atelier & Wardrobe:'}</strong>
          <span class="muted">${isVi
            ? `Đang ${pet.enabled ? 'bật' : 'ẩn'} (${pet.mode === 'window' ? 'Khắp Antigravity' : 'Trong Panel'}) · Phụ kiện: ${accObj.nameVi}`
            : `${pet.enabled ? 'Active' : 'Hidden'} · Accessory: ${accObj.nameEn}`}</span>
        </div>
        <button type="button" class="btn primary" id="btn-goto-chibi-tab">${isVi ? 'Mở Xưởng Chibi' : 'Open Chibi Atelier'} ${ICONS.arrowUpRight}</button>
      </div>
    `;
  }

  function renderSettings() {
    const t = COPY[state.lang];
    const cat = state.catalog;
    if (!cat) return `<div class="empty">${t.loading}</div>`;
    const st = cat.settings || {};
    const ap = state.appearance || {};
    const fxNum = Number(st.vndPerUsd || 26075).toLocaleString('en-US');
    const fxSrc = st.fxSource || 'open.er-api.com';
    const fxTime = st.fxFetchedAt ? timeAgo(st.fxFetchedAt, state.lang) : (st.fxUpdatedUtc || 'default');

    const planOptions = [
      { value: 'free', label: 'Individual (Free)' },
      { value: 'plus', label: 'Google AI Plus' },
      { value: 'pro', label: 'Google AI Pro' },
      { value: 'ultra', label: 'Google AI Ultra' },
      { value: 'enterprise', label: 'Gemini Enterprise' },
      { value: 'api', label: 'Direct Gemini API' }
    ];

    return `
      ${renderSettingsShortcutToChibi()}
      <div class="panel" id="bg-studio-panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${state.lang === 'vi' ? 'Tuỳ chỉnh nền & hiệu ứng Liquid Glass' : 'Background & Liquid Glass Customizer'}</h2>
            <div class="panel-sub">${state.lang === 'vi' ? 'Chọn bộ nền sẵn, tự pha màu gradient, hoặc tải ảnh nền riêng từ máy — đồng bộ tự động giữa App và IDE.' : 'Pick a preset, custom colors, or upload your own wallpaper — synced across App & IDE.'}</div>
          </div>
          <div class="studio-head-actions">
            <button type="button" class="btn" id="btn-reset-appearance">${state.lang === 'vi' ? 'Đặt lại mặc định' : 'Reset defaults'}</button>
            <span class="tag accent">${ICONS.palette} ${state.lang === 'vi' ? 'Tự tuỳ biến' : 'Customizable'}</span>
          </div>
        </div>
        <div class="panel-body">
          <div class="accent-bar">
            <div>
              <div class="setting-title" style="font-size:12.5px;">${state.lang === 'vi' ? 'Màu sắc nút chủ đạo & điểm nhấn' : 'Primary button & accent color'}</div>
              <div class="setting-desc">${state.lang === 'vi' ? 'Đổi toàn bộ nút chính, tab đang chọn, biểu đồ và thanh tiến độ — tự cân màu chữ rõ nét.' : 'Recolors primary buttons, active tabs, chart highlights, and progress fills with automatic contrast.'}</div>
            </div>
            <div class="accent-orb-row">
              ${ACCENT_PRESETS.map((c) => {
                const isAct = (ap.accentColor || '#1877F2').toUpperCase() === c.hex;
                return `<button type="button" class="accent-orb ${isAct ? 'active' : ''}" data-accent-hex="${c.hex}" title="${c.name}" style="background:linear-gradient(145deg, ${deriveAccentPalette(c.hex).hi}, ${c.hex});"></button>`;
              }).join('')}
              <label class="accent-custom-chip" title="${state.lang === 'vi' ? 'Tự chọn mã màu bất kỳ' : 'Pick any custom color'}">
                <input type="color" class="color-dot-input" id="accent-custom-input" value="${esc((ap.accentColor || '#1877F2').toUpperCase())}"/>
                <span class="mono" id="accent-hex-lbl">${esc((ap.accentColor || '#1877F2').toUpperCase())}</span>
              </label>
            </div>
          </div>

          <div class="accent-bar">
            <div>
              <div class="setting-title" style="font-size:12.5px;">${state.lang === 'vi' ? 'Tone kính & độ tương phản chữ' : 'Glass & text contrast tone'}</div>
              <div class="setting-desc">${state.lang === 'vi' ? 'Chuyển nhanh Kính sáng / Kính tối nếu ảnh nền phía sau có vùng sáng tối lẫn lộn.' : 'Override light or dark glass manually over high-contrast photo wallpapers.'}</div>
            </div>
            <div class="seg">
              ${[
                ['auto', state.lang === 'vi' ? 'Tự động' : 'Auto'],
                ['light', state.lang === 'vi' ? 'Kính sáng' : 'Light'],
                ['dark', state.lang === 'vi' ? 'Kính tối' : 'Dark']
              ].map(([k, lbl]) => `<button type="button" class="seg-btn ${(ap.textTone || 'auto') === k ? 'active' : ''}" data-text-tone="${k}">${lbl}</button>`).join('')}
            </div>
          </div>

          <div class="bg-preset-grid">
            ${Object.values(BG_PRESETS).map((p) => {
              const isAct = ap.bgType === 'preset' && ap.presetId === p.id;
              return `
                <button type="button" class="bg-swatch-card ${isAct ? 'active' : ''}" data-bg-preset="${esc(p.id)}">
                  <div class="bg-swatch-preview" style="background:${p.preview};"></div>
                  <span class="bg-swatch-name">${esc(state.lang === 'vi' ? p.nameVi : p.nameEn)}</span>
                </button>
              `;
            }).join('')}
            ${ap.hasCustomImage ? `
              <button type="button" class="bg-swatch-card ${ap.bgType === 'image' ? 'active' : ''}" id="btn-use-uploaded-bg">
                <div class="bg-swatch-preview" style="${state.wallpaperDataUrl ? `background-image:url('${state.wallpaperDataUrl}');background-size:cover;background-position:center;` : 'background:linear-gradient(135deg,#94A3B8,#CBD5E1);'}"></div>
                <span class="bg-swatch-name">${state.lang === 'vi' ? 'Ảnh của bạn' : 'Your photo'}</span>
              </button>
            ` : ''}
          </div>

          <div class="bg-custom-row">
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
              <div>
                <div class="setting-title" style="font-size:12.5px;">${state.lang === 'vi' ? 'Tự pha màu nền' : 'Custom color gradient'}</div>
                <div class="setting-desc">${state.lang === 'vi' ? 'Chọn 2 màu để tạo nền kính riêng' : 'Pick 2 colors for a custom backdrop'}</div>
              </div>
              <div class="color-pair">
                <input type="color" class="color-dot-input" id="bg-color-1" value="${esc(ap.color1 || '#D9E7FA')}" title="Color 1"/>
                <input type="color" class="color-dot-input" id="bg-color-2" value="${esc(ap.color2 || '#E5E8FA')}" title="Color 2"/>
                <button type="button" class="btn" id="btn-apply-grad">${state.lang === 'vi' ? 'Áp dụng màu' : 'Apply colors'}</button>
              </div>
            </div>

            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <input type="file" id="bg-file-input" accept="image/*" style="display:none;"/>
              <button type="button" class="btn primary" id="btn-upload-bg">${ICONS.image} ${state.lang === 'vi' ? 'Tải ảnh nền từ máy' : 'Upload wallpaper'}</button>
              ${ap.hasCustomImage ? `<button type="button" class="btn" id="btn-clear-bg">${ICONS.trash} ${state.lang === 'vi' ? 'Xoá ảnh' : 'Remove'}</button>` : ''}
            </div>
          </div>

          <div class="slider-grid">
            <div class="slider-box">
              <div class="slider-head">
                <span>${state.lang === 'vi' ? 'Độ mờ kính (Blur)' : 'Glass blur'}</span>
                <strong class="tabular" id="val-blur">${ap.glassBlur || 26}px</strong>
              </div>
              <input type="range" class="ios-range" id="rng-blur" min="4" max="44" value="${ap.glassBlur || 26}"/>
            </div>
            <div class="slider-box">
              <div class="slider-head">
                <span>${state.lang === 'vi' ? 'Độ đục thẻ kính' : 'Glass opacity'}</span>
                <strong class="tabular" id="val-opacity">${ap.glassOpacity || 52}%</strong>
              </div>
              <input type="range" class="ios-range" id="rng-opacity" min="15" max="90" value="${ap.glassOpacity || 52}"/>
            </div>
            <div class="slider-box">
              <div class="slider-head">
                <span>${state.lang === 'vi' ? 'Viền kính (0% = bỏ viền)' : 'Glass border'}</span>
                <strong class="tabular" id="val-border">${ap.glassBorder || 0}%</strong>
              </div>
              <input type="range" class="ios-range" id="rng-border" min="0" max="100" value="${ap.glassBorder || 0}"/>
            </div>
            <div class="slider-box">
              <div class="slider-head">
                <span>${state.lang === 'vi' ? 'Lớp phủ tối nền' : 'Backdrop dim'}</span>
                <strong class="tabular" id="val-dim">${ap.bgDim || 0}%</strong>
              </div>
              <input type="range" class="ios-range" id="rng-dim" min="0" max="70" value="${ap.bgDim || 0}"/>
            </div>
          </div>

          <label class="setting-item" style="padding-bottom:0;">
            <div>
              <div class="setting-title">${state.lang === 'vi' ? 'Hiển thị dải kính 3D nổi phía sau' : 'Show 3D sculpted glass ribbons'}</div>
              <div class="setting-desc">${state.lang === 'vi' ? 'Tắt nếu bạn muốn ảnh nền hoặc màu phẳng hoàn toàn tối giản.' : 'Turn off for a clean photo wallpaper or minimal flat gradient.'}</div>
            </div>
            <input class="ios-switch" type="checkbox" id="set-ribbons" ${ap.showRibbons !== false ? 'checked' : ''}/>
          </label>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">${t.settingsHead}</h2>
          <span class="tag">${ICONS.lock} ${state.lang === 'vi' ? 'Tự động lưu' : 'Auto-saved'}</span>
        </div>
        <div class="panel-body">
          <div class="setting-item" style="cursor:default;padding-top:0;">
            <div>
              <div class="setting-title">${t.fxLabel}</div>
              <div class="setting-desc tabular">
                <strong style="color:var(--fg);">1 USD = ${esc(fxNum)}₫</strong>
                · ${state.lang === 'vi' ? 'Nguồn' : 'Source'}: ${esc(fxSrc)} · ${esc(fxTime)}
              </div>
            </div>
            <button class="btn" id="btn-refresh-fx">${ICONS.refresh} ${t.fxRefreshBtn}</button>
          </div>

          <div class="setting-item" style="cursor:default;">
            <div style="min-width:0;flex:1;">
              <div class="setting-title">${t.planLabel}</div>
              <div class="setting-desc">${t.planHint}</div>
            </div>
            <div class="setting-select-wrap">
              ${renderGlassSelect({
                id: 'set-plan',
                value: normalizePlanClient(st.subscriptionPlan),
                options: planOptions
              })}
            </div>
          </div>

          <label class="setting-item">
            <div>
              <div class="setting-title">${t.hookLabel}</div>
              <div class="setting-desc">${t.hookDesc}</div>
            </div>
            <input class="ios-switch" type="checkbox" id="set-hook-badge" ${st.inlineHookBadge ? 'checked' : ''}/>
          </label>

          <label class="setting-item">
            <div>
              <div class="setting-title">${t.legacyLabel}</div>
              <div class="setting-desc">${t.legacyDesc}</div>
            </div>
            <input class="ios-switch" type="checkbox" id="set-legacy-default" ${st.includeLegacyEstimated ? 'checked' : ''}/>
          </label>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${t.officialHead}</h2>
            <div class="panel-sub">${t.officialSub}</div>
          </div>
          <span class="tag">${ICONS.lock} ${t.lockedTag}</span>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th class="col-hide-sm">Provider</th>
                <th class="num">Input ($/1M)</th>
                <th class="num">Cache ($/1M)</th>
                <th class="num">Output ($/1M)</th>
                <th class="col-hide-sm">${state.lang === 'vi' ? 'Ghi chú' : 'Notes'}</th>
              </tr>
            </thead>
            <tbody>
              ${(cat.models || []).map((m) => `
                <tr>
                  <td>
                    <div style="font-weight:500;">${esc(m.displayName)}</div>
                    <div class="subtle mono" style="font-size:11px;">${esc(m.id)}</div>
                  </td>
                  <td class="muted col-hide-sm">${esc(m.provider || '')}</td>
                  <td class="num mono">$${Number(m.inputPer1M).toFixed(2)}</td>
                  <td class="num mono muted">$${Number(m.cacheReadPer1M).toFixed(3)}</td>
                  <td class="num mono">$${Number(m.outputPer1M).toFixed(2)}</td>
                  <td class="muted col-hide-sm" style="font-size:11.5px;">${esc(m.notes || '')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function render() {
    closeGlassSelect();
    selectRegistry.clear();
    const t = COPY[state.lang];
    const showFilters = state.tab === 'overview' || state.tab === 'projects' || state.tab === 'sessions';
    const projList = state.summary?.byProject || [];
    const tabChanged = lastRenderedTab !== state.tab;
    const prevScrollY = !tabChanged && typeof window !== 'undefined' ? window.scrollY : 0;
    lastRenderedTab = state.tab;

    const projOptions = [{ value: 'all', label: t.allProjects }];
    for (const p of projList) {
      projOptions.push({ value: p.id, label: p.name });
    }
    if (state.project !== 'all' && !projOptions.some((o) => o.value === state.project)) {
      projOptions.push({
        value: state.project,
        label: state.summary?.activeProject?.name || state.project
      });
    }

    root.innerHTML = `
      <div class="shell">
        <div class="glass-dock" id="glass-dock">
          <div class="header">
            <div class="brand">
              <div class="brand-mark">${ICONS.coins}</div>
              <h1 class="brand-title">Token Cost</h1>
              <span class="brand-sep">/</span>
              ${renderGlassSelect({
                id: 'proj-select',
                value: state.project,
                options: projOptions,
                pill: true,
                ariaLabel: 'Project'
              })}
            </div>
            <div class="header-controls">
              <button type="button" class="live-pill ${state.autoRefresh ? 'active' : ''}" id="btn-live-toggle" title="${state.lang === 'vi' ? 'Tự cập nhật sau mỗi lượt chat (~2 giây)' : 'Auto-sync after each turn (~2s)'}">
                <span class="live-dot"></span><span>LIVE</span>
              </button>
              <div class="seg">
                <button class="seg-btn ${state.currency === 'VND' ? 'active' : ''}" data-curr="VND">VND</button>
                <button class="seg-btn ${state.currency === 'USD' ? 'active' : ''}" data-curr="USD">USD</button>
              </div>
              <div class="seg">
                <button class="seg-btn ${state.lang === 'vi' ? 'active' : ''}" data-lang="vi">VI</button>
                <button class="seg-btn ${state.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
              </div>
              <button class="btn icon-only ${state.pet.enabled ? 'active-studio' : ''}" id="btn-pet-toggle" title="${state.lang === 'vi' ? 'Bật / Ẩn bot Chibi đồng hành' : 'Toggle Chibi Companion'}">${ICONS.sparkles}</button>
              <button class="btn icon-only ${state.studioOpen ? 'active-studio' : ''}" id="btn-open-bg" title="${state.lang === 'vi' ? 'Studio Giao diện (Màu nút & Nền)' : 'Live Appearance Studio'}">${ICONS.palette}</button>
            </div>
          </div>

          <div class="toolbar">
            <div class="tabs">
              <span class="tab-indicator" aria-hidden="true"></span>
              <button class="tab ${state.tab === 'overview' ? 'active' : ''}" data-tab="overview">${t.tabOverview}</button>
              <button class="tab ${state.tab === 'quota' ? 'active' : ''}" data-tab="quota">${t.tabQuota}</button>
              <button class="tab ${state.tab === 'projects' ? 'active' : ''}" data-tab="projects">${t.tabProjects}</button>
              <button class="tab ${state.tab === 'sessions' ? 'active' : ''}" data-tab="sessions">${t.tabSessions}</button>
              <button class="tab ${state.tab === 'calculator' ? 'active' : ''}" data-tab="calculator">${t.tabCalc}</button>
              <button class="tab ${state.tab === 'chibi' ? 'active' : ''}" data-tab="chibi">${t.tabChibi}</button>
              <button class="tab ${state.tab === 'pricing' ? 'active' : ''}" data-tab="pricing">${t.tabSettings}</button>
            </div>
            ${showFilters ? `
              <div class="toolbar-right">
                <div class="seg">
                  ${t.days.map(([d, lbl]) => `<button class="seg-btn ${state.days === d ? 'active' : ''}" data-days="${d}">${lbl}</button>`).join('')}
                </div>
                <div class="seg">
                  ${t.surfaces.map(([id, lbl]) => `<button class="seg-btn ${state.surface === id ? 'active' : ''}" data-surface="${id}">${lbl}</button>`).join('')}
                </div>
                <button class="btn icon-only ${state.loading ? 'spinning' : ''}" id="btn-refresh" title="${state.lang === 'vi' ? 'Làm mới' : 'Refresh'}">${ICONS.refresh}</button>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="view-stage ${tabChanged ? 'animate-in' : ''}">
          ${state.tab === 'overview' ? renderOverview() : ''}
          ${state.tab === 'quota' ? renderQuotaTab() : ''}
          ${state.tab === 'projects' ? renderProjectsTab() : ''}
          ${state.tab === 'sessions' ? renderSessions() : ''}
          ${state.tab === 'calculator' ? renderCalculator() : ''}
          ${state.tab === 'chibi' ? renderChibiTab() : ''}
          ${state.tab === 'pricing' ? renderSettings() : ''}
        </div>
      </div>
      ${state.toast ? `<div class="toast">${esc(state.toast)}</div>` : ''}
    `;

    animateBarsNext = false;
    positionTabIndicator();
    bindEvents();
    syncPetWidget();
    if (!tabChanged && prevScrollY > 0 && typeof window !== 'undefined') {
      window.scrollTo(0, prevScrollY);
    }
  }

  function bindEvents() {
    // Dynamic pointer specular highlight across floating Liquid Glass Dock, KPI cards, and Quota cards
    const wireSpecular = (el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${Math.round(e.clientX - r.left)}px`);
        el.style.setProperty('--my', `${Math.round(e.clientY - r.top)}px`);
      });
    };
    const dock = root.querySelector('#glass-dock');
    if (dock) wireSpecular(dock);
    root.querySelectorAll('.kpi, .quota-card').forEach(wireSpecular);

    root.querySelectorAll('[data-curr]').forEach((el) => {
      el.addEventListener('click', () => { state.currency = el.getAttribute('data-curr'); render(); });
    });
    root.querySelectorAll('[data-lang]').forEach((el) => {
      el.addEventListener('click', () => { state.lang = el.getAttribute('data-lang'); render(); });
    });
    root.querySelectorAll('[data-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        captureTabRect();
        state.tab = el.getAttribute('data-tab');
        if (state.tab === 'overview') animateBarsNext = true;
        render();
        if (state.tab === 'calculator' && !state.calcResult) runCompare();
      });
    });
    root.querySelectorAll('[data-days]').forEach((el) => {
      el.addEventListener('click', () => { state.days = Number(el.getAttribute('data-days')); refreshSummary(); });
    });
    root.querySelectorAll('[data-surface]').forEach((el) => {
      el.addEventListener('click', () => { state.surface = el.getAttribute('data-surface'); refreshSummary(); });
    });

    // Wire ALL custom Liquid Glass dropdowns
    const gselectHandlers = {
      'proj-select': (val) => {
        applyDashboardProjectFilter(val);
      },
      'opt-model': (val) => {
        state.optModel = val;
        if (state.optPrompt.trim()) runOptimizePrompt();
        else render();
      },
      'opt-ctx-mode': (val) => {
        if (val === 'active') {
          state.optUseActiveCtx = true;
        } else {
          state.optUseActiveCtx = false;
          state.optCtxTokens = val === 'heavy' ? 400000 : 0;
        }
        if (state.optPrompt.trim()) runOptimizePrompt();
        else render();
      },
      'calc-baseline': (val) => {
        state.calcBaseline = val;
        runCompare();
      },
      'set-plan': (val) => {
        savePrefsAuto({ subscriptionPlan: val });
      }
    };

    root.querySelectorAll('[data-gselect]').forEach((trigger) => {
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = trigger.getAttribute('data-gselect');
        const handler = gselectHandlers[id];
        if (handler) openGlassSelectPopover(id, trigger, handler);
      });
    });

    const btnLive = root.querySelector('#btn-live-toggle');
    if (btnLive) {
      btnLive.addEventListener('click', () => {
        state.autoRefresh = !state.autoRefresh;
        render();
        if (state.autoRefresh && !bridge.isLivePush) refreshLiveSilent();
      });
    }

    const btnPetToggle = root.querySelector('#btn-pet-toggle');
    if (btnPetToggle) {
      btnPetToggle.addEventListener('click', () => {
        setPetEnabled(!state.pet.enabled);
      });
    }

    const btnOpenBg = root.querySelector('#btn-open-bg');
    if (btnOpenBg) {
      btnOpenBg.addEventListener('click', (e) => {
        e.stopPropagation();
        closeGlassSelect();
        state.studioOpen = !state.studioOpen;
        renderStudioDrawer();
      });
    }

    const btnClearSearch = root.querySelector('#btn-clear-search');
    if (btnClearSearch) {
      btnClearSearch.addEventListener('click', () => {
        state.sessionSearch = '';
        render();
      });
    }

    const btnClearProj = root.querySelector('#btn-clear-project');
    if (btnClearProj) {
      btnClearProj.addEventListener('click', () => {
        applyDashboardProjectFilter('all');
      });
    }

    const btnChibiScopeClear = root.querySelector('#btn-chibi-scope-clear');
    if (btnChibiScopeClear) {
      btnChibiScopeClear.addEventListener('click', () => {
        setChibiProjectLock('all', { notify: true });
      });
    }
    const btnChibiScopeLock = root.querySelector('#btn-chibi-scope-lock');
    if (btnChibiScopeLock) {
      btnChibiScopeLock.addEventListener('click', () => {
        const pid = btnChibiScopeLock.getAttribute('data-lock-proj');
        if (pid) setChibiProjectLock(pid, { notify: true });
      });
    }

    root.querySelectorAll('[data-pick-proj]').forEach((el) => {
      el.addEventListener('click', () => {
        applyDashboardProjectFilter(el.getAttribute('data-pick-proj'), { switchToOverview: true });
      });
    });

    const btnCycleGuard = root.querySelector('#btn-cycle-guard');
    if (btnCycleGuard) {
      btnCycleGuard.addEventListener('click', (e) => {
        e.stopPropagation();
        const cur = state.quotaGuard?.mode || 'smart';
        const next = cur === 'smart' ? 'strict' : (cur === 'strict' ? 'off' : 'smart');
        updateQuotaGuard({ mode: next });
      });
    }

    root.querySelectorAll('[data-guard-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-guard-mode');
        if (mode && mode !== state.quotaGuard?.mode) {
          updateQuotaGuard({ mode });
        }
      });
    });

    const chkGuardWs = root.querySelector('#chk-guard-ws');
    if (chkGuardWs) {
      chkGuardWs.addEventListener('change', () => {
        updateQuotaGuard({ injectWorkspaceMap: Boolean(chkGuardWs.checked) });
      });
    }

    const chkGuardAlerts = root.querySelector('#chk-guard-alerts');
    if (chkGuardAlerts) {
      chkGuardAlerts.addEventListener('change', () => {
        updateQuotaGuard({ inlineAlerts: Boolean(chkGuardAlerts.checked) });
      });
    }

    const btnCopyCompact = root.querySelector('#btn-copy-compact');
    if (btnCopyCompact) {
      btnCopyCompact.addEventListener('click', async () => {
        if (bridge.canSendMessage?.() && bridge.sendMessage) {
          try {
            await bridge.sendMessage('/compact');
            showToast(state.lang === 'vi' ? 'Đã gửi /compact vào ô chat.' : 'Sent /compact to chat.');
            return;
          } catch {}
        }
        try {
          await navigator.clipboard.writeText('/compact');
          showToast(state.lang === 'vi' ? 'Đã sao chép /compact — dán vào ô chat để nén ngữ cảnh.' : 'Copied /compact to clipboard.');
        } catch {}
      });
    }

    const btnGotoQuota = root.querySelector('#btn-goto-quota');
    if (btnGotoQuota) {
      btnGotoQuota.addEventListener('click', () => {
        captureTabRect();
        state.tab = 'quota';
        render();
      });
    }
    root.querySelectorAll('[data-goto-quota-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gid = btn.getAttribute('data-goto-quota-group');
        if (gid) state.selectedQuotaGroupId = gid;
        captureTabRect();
        state.tab = 'quota';
        render();
      });
    });
    root.querySelectorAll('[data-quota-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gid = btn.getAttribute('data-quota-group');
        if (gid && state.selectedQuotaGroupId !== gid) {
          state.selectedQuotaGroupId = gid;
          render();
        }
      });
    });

    const btnRefreshAgQuota = root.querySelector('#btn-refresh-ag-quota');
    if (btnRefreshAgQuota) {
      btnRefreshAgQuota.addEventListener('click', async () => {
        state.quotaRefreshing = true;
        render();
        try {
          state.quota = await bridge.callTool('get_quota_status', { refresh: true });
          syncPetWidget();
          showToast(state.lang === 'vi' ? 'Đã đồng bộ % quota mới nhất từ Antigravity.' : 'Synced latest quota from Antigravity.');
        } catch (err) {
          showToast('Error: ' + (err?.message || err));
        } finally {
          state.quotaRefreshing = false;
          render();
        }
      });
    }

    // Quota plan switcher (auto-saves active plan)
    root.querySelectorAll('[data-qplan]').forEach((el) => {
      el.addEventListener('click', async () => {
        const pid = el.getAttribute('data-qplan');
        try {
          state.catalog = await bridge.callTool('update_pricing', { settings: { subscriptionPlan: pid } });
          state.quota = await bridge.callTool('get_quota_status', { plan: pid });
          if (state.optPrompt.trim()) await runOptimizePrompt();
          else render();
          showToast((state.lang === 'vi' ? 'Đã chuyển sang gói ' : 'Switched plan to ') + state.quota.plan.label);
        } catch (err) {
          showToast('Error: ' + (err?.message || err));
        }
      });
    });

    // Prompt Optimizer events (with IME-safe live debounce + clickable @file chips)
    root.querySelectorAll('[data-sample]').forEach((el) => {
      el.addEventListener('click', () => {
        const sp = PROMPT_SAMPLES.find((x) => x.id === el.getAttribute('data-sample'));
        if (!sp) return;
        state.optPinnedFiles = [];
        state.optPrompt = state.lang === 'vi' ? sp.textVi : sp.textEn;
        runOptimizePrompt({ inPlace: false });
      });
    });
    const btnOptClear = root.querySelector('#btn-opt-clear');
    if (btnOptClear) {
      btnOptClear.addEventListener('click', () => {
        state.optPrompt = '';
        state.optPinnedFiles = [];
        state.optResult = null;
        render();
      });
    }
    const optInput = root.querySelector('#opt-input');
    if (optInput) {
      optInput.addEventListener('input', (e) => {
        state.optPrompt = e.target.value;
        notifyCompanionTyping(state.optPrompt, state.optModel);
        clearTimeout(optDebounceTimer);
        optDebounceTimer = setTimeout(() => {
          runOptimizePrompt({ inPlace: true });
        }, 280);
      });
      optInput.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          clearTimeout(optDebounceTimer);
          runOptimizePrompt({ inPlace: true });
        }
      });
    }
    const btnOptRun = root.querySelector('#btn-opt-run');
    if (btnOptRun) {
      btnOptRun.addEventListener('click', () => {
        clearTimeout(optDebounceTimer);
        runOptimizePrompt({ inPlace: false });
      });
    }

    bindOptInPlaceControls();

    // Per-project budget guards (click button OR press Enter inside input)
    const saveBudgetFor = async (pid) => {
      const inp = root.querySelector(`[data-budget-input="${CSS.escape(pid)}"]`);
      const rawVal = inp ? Number(inp.value) : 0;
      const vndRate = state.quota?.vndPerUsd || state.catalog?.settings?.vndPerUsd || 26075;
      const limitUsd = rawVal > 0 ? (state.currency === 'VND' ? rawVal / vndRate : rawVal) : 0;
      try {
        state.quota = await bridge.callTool('calibrate_quota', {
          action: limitUsd > 0 ? 'set_project_budget' : 'clear_project_budget',
          projectId: pid,
          budgetLimitUsd: limitUsd
        });
        render();
        showToast(limitUsd > 0
          ? (state.lang === 'vi' ? 'Đã lưu hạn mức dự án.' : 'Project budget saved.')
          : (state.lang === 'vi' ? 'Đã xoá hạn mức dự án.' : 'Project budget cleared.'));
      } catch (err) {
        showToast('Error: ' + (err?.message || err));
      }
    };
    root.querySelectorAll('[data-budget-save]').forEach((btn) => {
      btn.addEventListener('click', () => saveBudgetFor(btn.getAttribute('data-budget-save')));
    });
    root.querySelectorAll('[data-budget-clear]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = btn.getAttribute('data-budget-clear');
        if (!pid) return;
        try {
          state.quota = await bridge.callTool('calibrate_quota', {
            action: 'clear_project_budget',
            projectId: pid
          });
          render();
          showToast(state.lang === 'vi' ? 'Đã xoá hạn mức dự án.' : 'Project budget cleared.');
        } catch (err) {
          showToast('Error: ' + (err?.message || err));
        }
      });
    });
    root.querySelectorAll('[data-budget-input]').forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          saveBudgetFor(inp.getAttribute('data-budget-input'));
        }
      });
    });

    const btnRefresh = root.querySelector('#btn-refresh');
    if (btnRefresh) btnRefresh.addEventListener('click', refreshSummary);

    const chkVar = root.querySelector('#chk-variant');
    if (chkVar) {
      chkVar.addEventListener('change', () => {
        state.groupByVariant = chkVar.checked;
        try { localStorage.setItem('ag-token-cost-effort-split', state.groupByVariant ? '1' : '0'); } catch {}
        const tbody = root.querySelector('#model-dist-tbody');
        if (tbody && state.summary) {
          const vndRate = state.summary.settings?.vndPerUsd || state.catalog?.settings?.vndPerUsd || 26075;
          const rows = state.groupByVariant ? (state.summary.byRawModel || []) : (state.summary.byModel || []);
          tbody.innerHTML = renderModelDistRowsHtml(rows, vndRate, COPY[state.lang], state.groupByVariant);
        } else {
          render();
        }
      });
    }

    root.querySelector('#kpi-spend')?.addEventListener('click', () => {
      if (state.project === 'all') {
        captureTabRect();
        state.tab = 'projects';
        render();
      } else {
        root.querySelector('#daily-chart-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    root.querySelector('#kpi-today')?.addEventListener('click', () => {
      if (state.days !== 1) {
        state.days = 1;
        refreshSummary();
      } else {
        captureTabRect();
        state.tab = 'sessions';
        render();
      }
    });
    root.querySelector('#kpi-cache')?.addEventListener('click', () => {
      captureTabRect();
      state.tab = 'calculator';
      render();
      if (!state.calcResult) runCompare();
    });
    const kpiLatest = root.querySelector('#kpi-latest');
    if (kpiLatest) {
      const lid = kpiLatest.getAttribute('data-latest-id');
      if (lid) {
        kpiLatest.addEventListener('click', () => {
          captureTabRect();
          state.tab = 'sessions';
          openSessionDetail(lid);
        });
      }
    }

    // Hover tooltip on responsive HTML/CSS Daily Spend glass bars
    const chartBox = root.querySelector('#daily-chart-box');
    const tipEl = root.querySelector('#chart-tip');
    if (chartBox && tipEl) {
      chartBox.querySelectorAll('.bchart-col').forEach((bar) => {
        bar.addEventListener('mouseenter', () => {
          const day = bar.getAttribute('data-tip-day');
          const pri = bar.getAttribute('data-tip-pri');
          const sec = bar.getAttribute('data-tip-sec');
          const tok = bar.getAttribute('data-tip-tok');
          const steps = bar.getAttribute('data-tip-steps');
          const share = bar.getAttribute('data-tip-share');
          tipEl.innerHTML = `<div style="display:flex;align-items:center;gap:6px;font-weight:700;"><span style="width:7px;height:7px;border-radius:999px;background:var(--accent);display:inline-block;"></span>${esc(day)}<span style="margin-left:auto;font-weight:500;opacity:0.7;">${esc(share)}%</span></div><div style="font-weight:600;margin-top:2px;">${esc(pri)} <span style="opacity:0.72;font-weight:400;">(${esc(sec)})</span></div><div style="opacity:0.75;font-size:11px;">${esc(tok)} tok · ${esc(steps)} steps</div>`;
          tipEl.classList.add('visible');
        });
        bar.addEventListener('mousemove', (e) => {
          const rect = chartBox.getBoundingClientRect();
          const left = Math.min(rect.width - tipEl.offsetWidth - 8, Math.max(8, e.clientX - rect.left + 10));
          const top = Math.max(6, e.clientY - rect.top - tipEl.offsetHeight - 8);
          tipEl.style.left = left + 'px';
          tipEl.style.top = top + 'px';
        });
        bar.addEventListener('mouseleave', () => {
          tipEl.classList.remove('visible');
        });
      });
    }

    // Sessions
    const sessSearch = root.querySelector('#sess-search');
    if (sessSearch) {
      sessSearch.addEventListener('input', (e) => {
        state.sessionSearch = e.target.value;
        render();
        const inp = root.querySelector('#sess-search');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      });
    }
    root.querySelectorAll('[data-kind]').forEach((el) => {
      el.addEventListener('click', () => { state.sessionKind = el.getAttribute('data-kind'); render(); });
    });
    root.querySelectorAll('[data-sort]').forEach((el) => {
      el.addEventListener('click', () => { state.sessionSort = el.getAttribute('data-sort'); render(); });
    });
    root.querySelectorAll('[data-conv]').forEach((el) => {
      el.addEventListener('click', () => openSessionDetail(el.getAttribute('data-conv')));
    });
    const btnCloseDetail = root.querySelector('#btn-close-detail');
    if (btnCloseDetail) btnCloseDetail.addEventListener('click', () => { state.selectedSession = null; render(); });

    // Calculator
    root.querySelectorAll('[data-calcmode]').forEach((el) => {
      el.addEventListener('click', () => { state.calcMode = el.getAttribute('data-calcmode'); render(); });
    });
    root.querySelectorAll('[data-preset]').forEach((el) => {
      el.addEventListener('click', () => {
        const pid = el.getAttribute('data-preset');
        const sc = SCENARIOS.find((x) => x.id === pid);
        if (!sc) return;
        state.activeScenario = pid;
        state.calcIn = sc.inTok;
        state.calcCache = sc.cacheTok;
        state.calcOut = sc.outTok;
        runCompare();
      });
    });
    const syncCalc = () => {
      const i = root.querySelector('#calc-in');
      const c = root.querySelector('#calc-cache');
      const o = root.querySelector('#calc-out');
      const ti = root.querySelector('#calc-text-in');
      const to = root.querySelector('#calc-text-out');
      if (i) state.calcIn = Number(i.value) || 0;
      if (c) state.calcCache = Number(c.value) || 0;
      if (o) state.calcOut = Number(o.value) || 0;
      if (ti) state.calcTextIn = ti.value;
      if (to) state.calcTextOut = to.value;
    };
    const scheduleLiveCalc = () => {
      syncCalc();
      clearTimeout(calcLiveTimer);
      calcLiveTimer = setTimeout(() => runCompare({ inPlaceOnly: true }), 160);
    };
    ['#calc-in', '#calc-cache', '#calc-out'].forEach((sel) => {
      const inp = root.querySelector(sel);
      if (inp) inp.addEventListener('input', scheduleLiveCalc);
    });
    const btnCalc = root.querySelector('#btn-calc');
    if (btnCalc) btnCalc.addEventListener('click', () => { clearTimeout(calcLiveTimer); syncCalc(); runCompare(); });
    const calcTextInEl = root.querySelector('#calc-text-in');
    if (calcTextInEl) {
      calcTextInEl.addEventListener('input', (e) => {
        state.calcTextIn = e.target.value;
        notifyCompanionTyping(state.calcTextIn, state.calcBaseline);
        scheduleLiveCalc();
      });
    }
    const calcTextOutEl = root.querySelector('#calc-text-out');
    if (calcTextOutEl) {
      calcTextOutEl.addEventListener('input', () => scheduleLiveCalc());
    }

    // Chibi Atelier events (Wardrobe, Orbital Sidekick Modules, Manga Comic Bubbles, Visual Chibi Lab & .chibipack)
    const defaultCreatorState = (prevMod = null) => ({
      mode: 'modular',
      partTab: 'preset',
      editId: null,
      name: '',
      accent: '#06B6D4',
      catchphrase: '',
      vibePrompt: '',
      urlDraft: '',
      urlLoading: false,
      autoCutout: true,
      cutoutTolerance: 42,
      expressionMode: 'anime-face-rebuild',
      eyeStyle: 'auto',
      rigPreset: 'auto',
      faceOffsetX: 0,
      faceOffsetY: 0,
      eyeScale: 0,
      pro12Mode: false,
      advOpen: false,
      slots: {},
      history: [],
      modular: prevMod
        ? { ...prevMod }
        : {
            archetype: 'yuki',
            outfitStyle: 'sailor',
            headStyle: 'twintail',
            eyeStyle: 'idol',
            mouthStyle: 'cat',
            gearProp: 'holo-kb',
            suitColor: '#1E293B',
            hairColor: '#22D3EE',
            hairTipColor: '#EC4899',
            eyeColor: '#06B6D4',
            skinTone: '#FFE9DC'
          }
    });

    const pushModularHistory = () => {
      if (!Array.isArray(state.creator.history)) state.creator.history = [];
      state.creator.history.push({ ...state.creator.modular });
      if (state.creator.history.length > 20) state.creator.history.shift();
    };

    let liveModularSocket = [0.5, 0.14];
    const syncStageAccessoryLayout = () => {
      const accEl = root.querySelector('#stage-preview-acc');
      if (!accEl) return;
      const accId = state.pet?.accessory || 'none';
      const accSpec = PET_ACCESSORY_MAP[accId];
      if (!accSpec || accId === 'none') return;
      const figPx = 148;
      const pvPose = PET_STATES.includes(state.atelierPreviewPose) ? state.atelierPreviewPose : 'idle';
      let sock = [0.53, 0.055];
      if (state.atelierTab === 'creator' && state.creator.mode !== 'upload') {
        sock = liveModularSocket || [0.5, 0.14];
      } else if (state.atelierTab === 'creator' && state.creator.mode === 'upload') {
        const sl = state.creator.slots[pvPose] || state.creator.slots.idle;
        sock = sl?.socket || [0.5, 0.08];
      } else if (state.pet?.skin && state.pet.skin.startsWith('u-')) {
        const cItem = (state.customChibis || []).find((x) => x.id === state.pet.skin);
        sock = cItem?.sockets?.[pvPose] || cItem?.sockets?.idle || [0.5, 0.08];
      } else {
        const bid = PET_ROSTER_MAP[state.pet?.skin] ? state.pet.skin : DEFAULT_PET_ID;
        sock = BOT_CROWN_SOCKETS[bid]?.[pvPose] || BOT_CROWN_SOCKETS[bid]?.idle || [0.53, 0.055];
      }
      const ox = Number(state.pet?.accOffsetX) || 0;
      const oy = Number(state.pet?.accOffsetY) || 0;
      const sc = Math.max(0.6, Math.min(1.5, Number(state.pet?.accScale) || 1));
      const accFrac = Math.max(0.16, accSpec.sizeRatio * sc);
      const cxFrac = (sock[0] + (accSpec.offsetXRatio || 0) + ox) - accFrac * 0.5;
      const cyFrac = (sock[1] + (accSpec.seatRatio || 0) + oy) - accFrac * 0.55;
      accEl.style.width = `${(accFrac * 100).toFixed(2)}%`;
      accEl.style.height = `${(accFrac * 100).toFixed(2)}%`;
      accEl.style.left = `${(cxFrac * 100).toFixed(2)}%`;
      accEl.style.top = `${(cyFrac * 100).toFixed(2)}%`;
      accEl.classList.toggle('behind', Boolean(accSpec.behind));
      const cyApproxPx = Math.round(cyFrac * figPx);
      const bubEl = root.querySelector('#stage-preview-bubble');
      if (bubEl) bubEl.style.setProperty('--bub-gap', `${cyApproxPx < 6 ? Math.max(18, Math.round(16 - cyApproxPx)) : 18}px`);
    };

    const paintLiveModularPreview = () => {
      const svgEl = root.querySelector('#atelier-live-modular-svg');
      if (!svgEl) return;
      const pvPose = PET_STATES.includes(state.atelierPreviewPose) ? state.atelierPreviewPose : 'idle';
      const svgUrl = renderModularChibiSvgDataUrl(state.creator.modular, pvPose);
      if (svgEl.tagName === 'IMG') svgEl.src = svgUrl;
      else svgEl.style.backgroundImage = `url('${svgUrl}')`;
      liveModularSocket = [0.5, 0.14];
      const vp = root.querySelector('.atelier-stage-viewport');
      const auraEl = root.querySelector('#stage-preview-figure .pet-aura');
      const eyeHex = state.creator.modular?.eyeColor || '#06B6D4';
      if (vp) vp.style.setProperty('--accent-rgb', hexRgbCsv(eyeHex));
      if (auraEl) auraEl.style.setProperty('--pet-accent', eyeHex);
      syncStageAccessoryLayout();
    };
    const syncStageMangaBubbleSvg = () => {
      const bubEl = root.querySelector('#stage-preview-bubble');
      const bgEl = root.querySelector('#stage-preview-bubble-bg');
      if (!bubEl || !bgEl) return;
      const st = bubEl.getAttribute('data-bubble-style') || 'oval';
      const th = PET_BUBBLE_THEME_MAP[state.pet?.bubbleTheme] || PET_BUBBLE_THEME_MAP['manga-classic'];
      bgEl.innerHTML = buildMangaBubbleSvg(st, bubEl.offsetWidth || 218, bubEl.offsetHeight || 60, th);
    };
    syncStageMangaBubbleSvg();
    paintLiveModularPreview();

    root.querySelectorAll('[data-stage-bg-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextBg = btn.getAttribute('data-stage-bg-btn');
        if (!['dark', 'light', 'grid'].includes(nextBg)) return;
        state.atelierStageBg = nextBg;
        const vp = root.querySelector('.atelier-stage-viewport');
        if (vp) vp.setAttribute('data-stage-bg', nextBg);
        root.querySelectorAll('[data-stage-bg-btn]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    root.querySelector('#stage-preview-figure')?.addEventListener('click', () => {
      const fxBox = root.querySelector('#stage-preview-fx');
      if (!fxBox) return;
      const fxKey = state.pet?.fxStyle || 'bolts';
      const fxObj = PET_FX_STYLES.find((x) => x.id === fxKey) || PET_FX_STYLES[0];
      const svgMap = {
        hearts: ICONS.fxHearts,
        stars: ICONS.fxStars,
        bolts: ICONS.fxBolts,
        sakura: ICONS.fxSakura,
        coins: ICONS.fxCoins
      };
      for (let i = 0; i < 6; i++) {
        const sp = document.createElement('span');
        sp.className = 'pet-heart';
        sp.style.left = `${34 + Math.random() * 80}px`;
        sp.style.top = `${16 + Math.random() * 34}px`;
        sp.style.color = fxObj.color || '#38BDF8';
        sp.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 48)}px`);
        sp.innerHTML = svgMap[fxKey] || ICONS.fxBolts;
        fxBox.appendChild(sp);
        setTimeout(() => sp.remove(), 1150);
      }
    });

    root.querySelector('#btn-start-ag-overlay')?.addEventListener('click', startAntigravityOverlay);
    root.querySelector('#btn-stop-ag-overlay')?.addEventListener('click', stopAntigravityOverlayAndDock);

    root.querySelector('#btn-goto-chibi-tab')?.addEventListener('click', () => {
      captureTabRect();
      state.tab = 'chibi';
      render();
    });

    root.querySelectorAll('[data-atelier-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextSub = btn.getAttribute('data-atelier-tab');
        if (['roster', 'accessories', 'style', 'creator'].includes(nextSub)) {
          state.atelierTab = nextSub;
          render();
        }
      });
    });
    root.querySelector('#btn-open-creator-new')?.addEventListener('click', () => {
      state.creator = defaultCreatorState();
      state.atelierTab = 'creator';
      render();
    });
    root.querySelector('#btn-cancel-creator-edit')?.addEventListener('click', () => {
      state.creator = defaultCreatorState(state.creator.modular);
      render();
    });

    root.querySelectorAll('[data-pet-preview]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const poseName = btn.getAttribute('data-pet-preview');
        state.atelierPreviewPose = poseName;
        render();
        if (!state.pet.enabled) return;
        if (state.pet.mode === 'window') {
          await bridge.callTool('control_ag_overlay', { action: 'start' }).catch(() => {});
          await bridge.callTool('control_ag_overlay', { action: 'preview', pose: poseName, durationMs: 5000 }).catch(() => {});
        } else {
          petWidget.previewPose(poseName, 5000);
        }
      });
    });

    root.querySelector('#set-pet-enabled')?.addEventListener('change', (e) => {
      setPetEnabled(e.target.checked);
    });
    root.querySelector('#set-pet-bubble')?.addEventListener('change', (e) => {
      persistPet({ showBubble: Boolean(e.target.checked) }, true);
    });
    root.querySelector('#set-pet-roam')?.addEventListener('change', (e) => {
      persistPet({ roamEnabled: Boolean(e.target.checked) }, true);
    });
    const rngPetScale = root.querySelector('#rng-pet-scale');
    if (rngPetScale) {
      rngPetScale.addEventListener('input', () => {
        const pct = Number(rngPetScale.value);
        const lb = root.querySelector('#val-pet-scale');
        if (lb) lb.textContent = `${pct}%`;
        persistPet({ scale: pct / 100 }, false);
      });
    }

    root.querySelectorAll('[data-pet-skin]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        if (e.target.closest('[data-edit-custom], [data-export-custom], [data-delete-custom]')) return;
        const sk = btn.getAttribute('data-pet-skin');
        if (!sk) return;
        if (sk.startsWith('u-')) await ensureActiveCustomChibiLoaded(sk);
        await persistPet({ skin: sk }, true);
        if (state.pet.enabled && state.pet.mode === 'window') {
          bridge.callTool('control_ag_overlay', { action: 'start' }).catch(() => {});
        }
        render();
      });
    });

    root.querySelectorAll('[data-pet-acc]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const acc = btn.getAttribute('data-pet-acc') || 'none';
        await persistPet({ accessory: acc }, true);
        render();
      });
    });

    const rngAccX = root.querySelector('#rng-acc-x');
    if (rngAccX) {
      rngAccX.addEventListener('input', () => {
        const pct = Number(rngAccX.value);
        const lb = root.querySelector('#val-acc-x');
        if (lb) lb.textContent = `${pct}%`;
        persistPet({ accOffsetX: Number((pct / 100).toFixed(3)) }, false);
        syncStageAccessoryLayout();
      });
    }
    const rngAccY = root.querySelector('#rng-acc-y');
    if (rngAccY) {
      rngAccY.addEventListener('input', () => {
        const pct = Number(rngAccY.value);
        const lb = root.querySelector('#val-acc-y');
        if (lb) lb.textContent = `${pct}%`;
        persistPet({ accOffsetY: Number((pct / 100).toFixed(3)) }, false);
        syncStageAccessoryLayout();
      });
    }
    const rngAccScale = root.querySelector('#rng-acc-scale');
    if (rngAccScale) {
      rngAccScale.addEventListener('input', () => {
        const pct = Number(rngAccScale.value);
        const lb = root.querySelector('#val-acc-scale');
        if (lb) lb.textContent = `${pct}%`;
        persistPet({ accScale: Number((pct / 100).toFixed(2)) }, false);
        syncStageAccessoryLayout();
      });
    }
    root.querySelector('#btn-reset-acc-rig')?.addEventListener('click', async () => {
      await persistPet({ accOffsetX: 0, accOffsetY: 0, accScale: 1.0 }, true);
      render();
    });

    root.querySelectorAll('[data-pet-btheme]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const th = btn.getAttribute('data-pet-btheme') || 'manga-classic';
        await persistPet({ bubbleTheme: th }, true);
        render();
      });
    });

    root.querySelectorAll('[data-pet-fx]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const fx = btn.getAttribute('data-pet-fx') || 'hearts';
        await persistPet({ fxStyle: fx }, true);
        render();
      });
    });

    root.querySelectorAll('[data-pet-aura]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const au = btn.getAttribute('data-pet-aura') || 'soft';
        await persistPet({ auraStyle: au }, true);
        render();
      });
    });

    const saveIdentityNow = async () => {
      const nmEl = root.querySelector('#atelier-custom-name');
      const cpEl = root.querySelector('#atelier-custom-cp');
      const customName = nmEl ? nmEl.value.trim().slice(0, 24) : '';
      const customCatchphrase = cpEl ? cpEl.value.trim().slice(0, 80) : '';
      await persistPet({ customName, customCatchphrase }, true);
      render();
      showToast(state.lang === 'vi' ? 'Đã lưu biệt danh & câu cửa miệng.' : 'Saved custom nickname & catchphrase.');
    };
    root.querySelector('#btn-save-pet-identity')?.addEventListener('click', saveIdentityNow);
    root.querySelector('#atelier-custom-name')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); saveIdentityNow(); }
    });
    root.querySelector('#atelier-custom-cp')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); saveIdentityNow(); }
    });
    root.querySelector('#btn-clear-pet-identity')?.addEventListener('click', async () => {
      await persistPet({ customName: '', customCatchphrase: '' }, true);
      render();
      showToast(state.lang === 'vi' ? 'Đã khôi phục tên gốc của nhân vật.' : 'Restored default character identity.');
    });

    // Multi-Chibi Squad Spawner (max 5 total, deduplicated) + RAM Governor Controls
    root.querySelectorAll('[data-squad-add]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const bid = btn.getAttribute('data-squad-add');
        if (!bid) return;
        const curLeader = state.pet?.skin || DEFAULT_PET_ID;
        const curSquad = Array.isArray(state.pet?.squad) ? [...state.pet.squad] : [];
        if (bid === curLeader || curSquad.includes(bid)) {
          showToast(state.lang === 'vi' ? 'Nhân vật này đã có mặt trong đội hình!' : 'Character is already in your active squad!');
          return;
        }
        if (curSquad.length >= 4) {
          showToast(state.lang === 'vi' ? 'Đã đạt giới hạn tối đa 5 Chibi để bảo vệ RAM!' : 'Max 5 Chibis active (RAM Guard limit)!');
          return;
        }
        curSquad.push(bid);
        const canWinOverlay = Boolean(state.capabilities?.windowOverlaySupported);
        const nextMode = canWinOverlay ? 'window' : (state.pet?.mode || 'panel');
        const botName = PET_ROSTER_MAP[bid]?.name || (state.customChibis || []).find((c) => c.id === bid)?.name || 'Chibi';
        await persistPet({ squad: curSquad, enabled: true, mode: nextMode }, true);
        if (canWinOverlay) {
          bridge.callTool('control_ag_overlay', { action: 'start' }).catch(() => {});
        }
        render();
        showToast(state.lang === 'vi'
          ? `Đã thả thêm ${botName} lên cửa sổ Antigravity (${1 + curSquad.length}/5 · RAM Guard đang canh)!`
          : `Spawned ${botName} on Antigravity (${1 + curSquad.length}/5 · RAM Guard active)!`);
      });
    });

    root.querySelectorAll('[data-squad-remove]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute('data-squad-remove'));
        const curSquad = Array.isArray(state.pet?.squad) ? [...state.pet.squad] : [];
        if (idx >= 0 && idx < curSquad.length) {
          curSquad.splice(idx, 1);
          await persistPet({ squad: curSquad }, true);
          render();
          showToast(state.lang === 'vi' ? `Đã cho 1 Chibi nghỉ (${1 + curSquad.length}/5).` : `Despawned companion (${1 + curSquad.length}/5).`);
        }
      });
    });

    root.querySelector('#btn-squad-clear')?.addEventListener('click', async () => {
      await persistPet({ squad: [] }, true);
      render();
      showToast(state.lang === 'vi' ? 'Đã thu gọn đội hình về 1 Chibi chính.' : 'Reset squad to 1 primary Chibi.');
    });

    const rngRamEl = root.querySelector('#rng-ram-limit');
    if (rngRamEl) {
      rngRamEl.addEventListener('input', () => {
        const lb = root.querySelector('#val-ram-limit');
        if (lb) lb.textContent = `${rngRamEl.value}MB`;
      });
      rngRamEl.addEventListener('change', async () => {
        const cap = Math.max(60, Math.min(180, Number(rngRamEl.value) || 85));
        await persistPet({ ramLimitMb: cap }, true);
        showToast(state.lang === 'vi' ? `Đã đặt trần bảo vệ RAM Overlay: ${cap} MB.` : `Set Overlay RAM Guard cap: ${cap} MB.`);
      });
    }

    // Export / Edit / Delete custom Chibi actions
    const triggerTextFileDownload = async (filename, mimeType, textContent) => {
      if (typeof bridge.downloadFile === 'function') {
        try {
          const ok = await bridge.downloadFile(filename, mimeType, textContent);
          if (ok) return;
        } catch {}
      }
      const blob = new Blob([textContent], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    };

    root.querySelectorAll('[data-export-custom]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const cid = btn.getAttribute('data-export-custom');
        try {
          const res = await bridge.callTool('export_custom_chibi', { id: cid });
          if (!res?.pack) throw new Error(res?.error || 'Export failed');
          const safeSlug = String(res.pack.name || cid).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || cid;
          await triggerTextFileDownload(`${safeSlug}.chibipack.json`, 'application/json', JSON.stringify(res.pack, null, 2));
          showToast(state.lang === 'vi' ? 'Đã xuất gói .chibipack thành công!' : 'Exported .chibipack!');
        } catch (err) {
          showToast('Error: ' + (err?.message || err));
        }
      });
    });

    root.querySelectorAll('[data-edit-custom]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const cid = btn.getAttribute('data-edit-custom');
        state.atelierBusy = true;
        render();
        try {
          const full = await bridge.callTool('get_custom_chibi', { id: cid });
          if (!full?.id || !full?.sheetDataUrl) throw new Error('Không tải được dữ liệu Chibi.');
          if (full.modularSpec && typeof full.modularSpec === 'object') {
            // Non-destructive re-edit: reopen directly inside the Visual Modular Builder!
            state.creator = {
              ...defaultCreatorState(full.modularSpec),
              mode: 'modular',
              partTab: 'head',
              editId: full.id,
              name: full.name || '',
              accent: full.accent || full.modularSpec.eyeColor || '#38BDF8',
              catchphrase: full.catchphrase || ''
            };
          } else {
            const img = await new Promise((resolve, reject) => {
              const im = new Image();
              im.onload = () => resolve(im);
              im.onerror = reject;
              im.src = full.sheetDataUrl;
            });
            const cellW = Math.round((img.naturalWidth || img.width) / PET_STATES.length);
            const cellH = img.naturalHeight || img.height;
            // Hydrate ONLY the base Idle frame so Expression Engine unlocks live 12-expression regeneration on existing custom images!
            const cIdle = document.createElement('canvas');
            cIdle.width = cellW;
            cIdle.height = cellH;
            cIdle.getContext('2d').drawImage(img, 0, 0, cellW, cellH, 0, 0, cellW, cellH);
            const hydratedSlots = {};
            try {
              hydratedSlots.idle = normalizeSourceCanvasToFrame(cIdle, { autoCutout: false });
            } catch {}
            state.creator = {
              ...defaultCreatorState(state.creator.modular),
              mode: 'upload',
              editId: full.id,
              name: full.name || '',
              accent: full.accent || '#38BDF8',
              catchphrase: full.catchphrase || '',
              autoCutout: false,
              cutoutTolerance: 42,
              expressionMode: 'anime-face-rebuild',
              eyeStyle: 'auto',
              rigPreset: 'auto',
              faceOffsetX: 0,
              faceOffsetY: 0,
              eyeScale: 0,
              pro12Mode: false,
              advOpen: false,
              slots: hydratedSlots
            };
            state.atelierPreviewPose = 'happy';
          }
          state.atelierTab = 'creator';
        } catch (err) {
          showToast('Error: ' + (err?.message || err));
        } finally {
          state.atelierBusy = false;
          render();
        }
      });
    });

    root.querySelectorAll('[data-delete-custom]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const cid = btn.getAttribute('data-delete-custom');
        try {
          const res = await bridge.callTool('delete_custom_chibi', { id: cid });
          state.customChibis = state.customChibis.filter((x) => x.id !== cid);
          if (res?.activeSkin && res.activeSkin !== state.pet.skin) {
            state.pet = { ...state.pet, skin: res.activeSkin };
          }
          syncPetWidget();
          if (state.studioOpen) renderStudioDrawer();
          render();
          showToast(state.lang === 'vi' ? 'Đã xoá nhân vật tuỳ chỉnh.' : 'Deleted custom character.');
        } catch (err) {
          showToast('Error: ' + (err?.message || err));
        }
      });
    });

    // Import .chibipack / .json / .zip (auto-extracts ZIP archives, slices strip-only packs, preserves modularSpec)
    const importChibiPackOrZipFile = async (f) => {
      if (!f) return;
      state.atelierBusy = true;
      render();
      try {
        const lowerName = String(f.name || '').toLowerCase();
        const isZipFile = lowerName.endsWith('.zip') || /zip/i.test(String(f.type || ''));
        let bundleToSave = null;

        if (isZipFile) {
          const zipRes = await parseChibiZipArchive(f, {
            autoCutout: state.creator.autoCutout !== false,
            tolerance: state.creator.cutoutTolerance || 42,
            fileName: f.name || ''
          });
          if (zipRes.kind === 'slots') {
            const idleCv = zipRes.slots?.idle?.canvas;
            const autoRig = idleCv ? detectCharacterRig(idleCv, { rigPreset: 'auto' }) : { cvDetected: false };
            bundleToSave = await buildCompositeChibiBundle({
              name: zipRes.name,
              subtitle: zipRes.subtitle,
              accent: zipRes.accent,
              catchphrase: zipRes.catchphrase,
              slots: zipRes.slots,
              expressionMode: autoRig.cvDetected ? 'anime-face-rebuild' : 'anime-express'
            });
            releaseCreatorCanvases(zipRes.slots);
          } else if (zipRes.kind === 'pack') {
            bundleToSave = zipRes.pack;
          }
        } else {
          const txt = await f.text();
          const parsed = JSON.parse(txt);
          bundleToSave = (parsed && typeof parsed === 'object')
            ? (parsed.pack || parsed.character || parsed)
            : null;
        }

        if (!bundleToSave || typeof bundleToSave !== 'object' || !bundleToSave.sheetDataUrl) {
          throw new Error(state.lang === 'vi' ? 'File .chibipack / .zip không hợp lệ.' : 'Invalid .chibipack / .zip file.');
        }

        let framesObj = (bundleToSave.frames && typeof bundleToSave.frames === 'object')
          ? bundleToSave.frames
          : (bundleToSave.posePngs && typeof bundleToSave.posePngs === 'object' ? bundleToSave.posePngs : null);
        let socketsObj = bundleToSave.sockets && typeof bundleToSave.sockets === 'object' ? bundleToSave.sockets : undefined;

        if (!framesObj || !framesObj.idle) {
          const sliced = await sliceSheetDataUrlToPoseFrames(bundleToSave.sheetDataUrl);
          framesObj = sliced.frames;
          if (!socketsObj) socketsObj = sliced.sockets;
        }

        const saved = await bridge.callTool('save_custom_chibi', {
          name: String(bundleToSave.name || 'Imported Chibi').trim().slice(0, 24) || 'Imported Chibi',
          subtitle: String(bundleToSave.subtitle || (isZipFile ? 'Nhập từ .zip' : 'Imported .chibipack')).trim().slice(0, 36),
          accent: /^#[0-9a-fA-F]{6}$/.test(bundleToSave.accent || '') ? bundleToSave.accent : '#F472B6',
          catchphrase: String(bundleToSave.catchphrase || '').trim().slice(0, 80),
          thumbDataUrl: bundleToSave.thumbDataUrl || undefined,
          sheetDataUrl: bundleToSave.sheetDataUrl,
          frames: framesObj,
          sockets: socketsObj,
          modularSpec: bundleToSave.modularSpec && typeof bundleToSave.modularSpec === 'object'
            ? bundleToSave.modularSpec
            : undefined
        });
        if (!saved?.ok || !saved?.item?.id) throw new Error(saved?.error || 'Import failed');
        const newId = saved.item.id;
        const listRes = await bridge.callTool('list_custom_chibis', { activeId: newId });
        if (Array.isArray(listRes?.items)) state.customChibis = listRes.items;
        await ensureActiveCustomChibiLoaded(newId);
        await persistPet({ skin: newId, enabled: true }, true);
        if (state.pet.mode === 'window') {
          bridge.callTool('control_ag_overlay', { action: 'start' }).catch(() => {});
        }
        state.atelierTab = 'roster';
        showToast((state.lang === 'vi' ? 'Đã nhập & trang bị: ' : 'Imported & equipped: ') + saved.item.name);
      } catch (err) {
        showToast('Error: ' + (err?.message || err));
      } finally {
        state.atelierBusy = false;
        render();
      }
    };

    const packInput = root.querySelector('#atelier-import-pack');
    root.querySelector('#btn-import-chibipack')?.addEventListener('click', () => packInput?.click());
    packInput?.addEventListener('change', async () => {
      const f = packInput.files?.[0];
      packInput.value = '';
      if (f) await importChibiPackOrZipFile(f);
    });

    // Creator tab: Visual Guided Builder + 1-Drop / Ctrl+V Live Cutout Importer
    root.querySelectorAll('[data-creator-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.getAttribute('data-creator-mode');
        if (m === 'modular' || m === 'upload') {
          if (m === 'upload' && state.creator.mode === 'modular' && !state.creator.editId) {
            if (state.creator.autoPrefilledName && state.creator.name === state.creator.autoPrefilledName) {
              state.creator.name = '';
            }
            if (state.creator.autoPrefilledCp && state.creator.catchphrase === state.creator.autoPrefilledCp) {
              state.creator.catchphrase = '';
            }
          }
          state.creator.mode = m;
          render();
        }
      });
    });

    root.querySelectorAll('[data-creator-part-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tk = btn.getAttribute('data-creator-part-tab');
        if (['preset', 'head', 'face', 'outfit', 'prop', 'identity'].includes(tk)) {
          state.creator.partTab = tk;
          render();
        }
      });
    });

    root.querySelector('#btn-modular-undo')?.addEventListener('click', () => {
      if (!Array.isArray(state.creator.history) || state.creator.history.length === 0) return;
      state.creator.modular = state.creator.history.pop();
      state.creator.accent = state.creator.modular.eyeColor || '#38BDF8';
      render();
    });

    root.querySelectorAll('[data-mod-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-mod-preset');
        const pr = AVATAR_PRESETS.find((p) => p.id === pid);
        if (!pr) return;
        pushModularHistory();
        state.creator.modular = {
          archetype: pr.archetype,
          outfitStyle: pr.outfitStyle,
          headStyle: pr.headStyle,
          eyeStyle: pr.eyeStyle,
          mouthStyle: pr.mouthStyle,
          gearProp: pr.gearProp,
          suitColor: pr.suitColor,
          hairColor: pr.hairColor,
          hairTipColor: pr.hairTipColor || pr.eyeColor,
          eyeColor: pr.eyeColor,
          skinTone: pr.skinTone
        };
        if (!state.creator.name.trim()) state.creator.name = state.lang === 'vi' ? pr.nameVi : pr.nameEn;
        state.creator.accent = pr.eyeColor;
        render();
      });
    });

    root.querySelectorAll('[data-mod-head]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pushModularHistory();
        state.creator.modular.headStyle = btn.getAttribute('data-mod-head');
        render();
      });
    });
    root.querySelectorAll('[data-mod-outfit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pushModularHistory();
        state.creator.modular.outfitStyle = btn.getAttribute('data-mod-outfit');
        render();
      });
    });
    root.querySelectorAll('[data-mod-eye]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pushModularHistory();
        state.creator.modular.eyeStyle = btn.getAttribute('data-mod-eye');
        render();
      });
    });
    root.querySelectorAll('[data-mod-mouth]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pushModularHistory();
        state.creator.modular.mouthStyle = btn.getAttribute('data-mod-mouth');
        render();
      });
    });
    root.querySelectorAll('[data-mod-prop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pushModularHistory();
        state.creator.modular.gearProp = btn.getAttribute('data-mod-prop');
        render();
      });
    });
    root.querySelectorAll('[data-mod-swatch-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.getAttribute('data-mod-swatch-field');
        const hex = btn.getAttribute('data-mod-swatch-hex');
        if (!field || !hex) return;
        pushModularHistory();
        state.creator.modular[field] = hex.toUpperCase();
        if (field === 'eyeColor') state.creator.accent = hex.toUpperCase();
        render();
      });
    });
    root.querySelectorAll('[data-mod-palette]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-mod-palette'));
        const pal = AVATAR_COLOR_PRESETS[idx];
        if (!pal) return;
        pushModularHistory();
        state.creator.modular = {
          ...state.creator.modular,
          suitColor: pal.suitColor,
          hairColor: pal.hairColor,
          hairTipColor: pal.hairTipColor || pal.eyeColor,
          eyeColor: pal.eyeColor,
          skinTone: pal.skinTone
        };
        state.creator.accent = pal.accent || pal.eyeColor;
        render();
      });
    });

    root.querySelector('#btn-modular-random')?.addEventListener('click', () => {
      const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
      pushModularHistory();
      const pal = pick(AVATAR_COLOR_PRESETS);
      state.creator.modular = {
        archetype: pick(AVATAR_PRESETS).archetype,
        outfitStyle: pick(AVATAR_OUTFITS).id,
        headStyle: pick(AVATAR_HEAD_STYLES).id,
        eyeStyle: pick(AVATAR_EYE_STYLES).id,
        mouthStyle: pick(AVATAR_MOUTH_STYLES).id,
        gearProp: pick(AVATAR_GEAR_PROPS).id,
        suitColor: pal.suitColor,
        hairColor: pal.hairColor,
        hairTipColor: pal.hairTipColor || pal.eyeColor,
        eyeColor: pal.eyeColor,
        skinTone: pal.skinTone
      };
      state.creator.accent = pal.accent || pal.eyeColor;
      render();
    });

    // Gen Z Instant Vibe Auto-Builder (<2ms, zero token)
    const applyGenZVibe = (rawText) => {
      const q = String(rawText || '').trim();
      if (!q) return;
      pushModularHistory();
      const parsed = parseGenZVibeToSpec(q);
      state.creator.vibePrompt = q;
      state.creator.modular = { ...state.creator.modular, ...parsed.spec };
      state.creator.name = parsed.name;
      state.creator.catchphrase = parsed.catchphrase;
      state.creator.autoPrefilledName = parsed.name;
      state.creator.autoPrefilledCp = parsed.catchphrase;
      state.creator.accent = parsed.spec.eyeColor || '#06B6D4';
      render();
      showToast((state.lang === 'vi' ? 'Đã tự lắp Anime SVG theo gu: ' : 'Auto-built Anime SVG: ') + parsed.name);
    };
    const vibeInputEl = root.querySelector('#genz-vibe-input');
    vibeInputEl?.addEventListener('input', () => { state.creator.vibePrompt = vibeInputEl.value; });
    vibeInputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyGenZVibe(vibeInputEl.value);
      }
    });
    root.querySelector('#btn-genz-vibe-apply')?.addEventListener('click', () => applyGenZVibe(vibeInputEl?.value || state.creator.vibePrompt));
    root.querySelectorAll('[data-genz-vibe]').forEach((chip) => {
      chip.addEventListener('click', () => applyGenZVibe(chip.getAttribute('data-genz-vibe')));
    });

    // Download crisp standalone .SVG vector file
    root.querySelector('#btn-modular-export-svg')?.addEventListener('click', async () => {
      try {
        const pvPose = PET_STATES.includes(state.atelierPreviewPose) ? state.atelierPreviewPose : 'idle';
        const svgStr = exportModularChibiSvg(state.creator.modular, pvPose);
        const slug = (state.creator.name.trim() || 'anime-chibi').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
        await triggerTextFileDownload(`${slug}-${pvPose}.svg`, 'image/svg+xml;charset=utf-8', svgStr);
        showToast(state.lang === 'vi' ? `Đã xuất file Vector ${slug}-${pvPose}.svg` : `Exported ${slug}-${pvPose}.svg`);
      } catch (err) {
        showToast('Error: ' + (err?.message || err));
      }
    });

    const wireModColor = (sel, field) => {
      const el = root.querySelector(sel);
      if (!el) return;
      el.addEventListener('input', () => {
        state.creator.modular[field] = el.value.toUpperCase();
        if (field === 'eyeColor') state.creator.accent = state.creator.modular.eyeColor;
        paintLiveModularPreview();
      });
    };
    wireModColor('#mod-col-suit', 'suitColor');
    wireModColor('#mod-col-hair', 'hairColor');
    wireModColor('#mod-col-eye', 'eyeColor');
    wireModColor('#mod-col-skin', 'skinTone');

    root.querySelector('#btn-modular-deploy')?.addEventListener('click', async () => {
      state.atelierBusy = true;
      render();
      try {
        const bundle = await buildProceduralChibiBundle({
          id: state.creator.editId || undefined,
          name: state.creator.name.trim(),
          catchphrase: state.creator.catchphrase,
          spec: state.creator.modular
        });
        const saved = await bridge.callTool('save_custom_chibi', bundle);
        if (!saved?.ok || !saved?.item?.id) throw new Error(saved?.error || 'Save failed');
        const newId = saved.item.id;
        const listRes = await bridge.callTool('list_custom_chibis', { activeId: newId });
        if (Array.isArray(listRes?.items)) state.customChibis = listRes.items;
        await ensureActiveCustomChibiLoaded(newId);
        await persistPet({ skin: newId, enabled: true }, true);
        if (state.pet.mode === 'window') {
          bridge.callTool('control_ag_overlay', { action: 'start' }).catch(() => {});
        }
        state.creator = defaultCreatorState(state.creator.modular);
        state.atelierTab = 'roster';
        showToast((state.lang === 'vi' ? 'Đã tạo & trang bị lên Antigravity: ' : 'Deployed 12-pose companion: ') + saved.item.name);
      } catch (err) {
        showToast('Error: ' + (err?.message || err));
      } finally {
        state.atelierBusy = false;
        render();
      }
    });

    const creatorNameEl = root.querySelector('#creator-name');
    creatorNameEl?.addEventListener('input', () => {
      state.creator.name = creatorNameEl.value;
    });
    const creatorCpEl = root.querySelector('#creator-cp');
    creatorCpEl?.addEventListener('input', () => {
      state.creator.catchphrase = creatorCpEl.value;
      const msgEl = root.querySelector('#stage-preview-bubble .atelier-preview-msg');
      if (msgEl) {
        const rem5 = state.petLive?.quota5hRemainingPct != null
          ? Math.round(state.petLive.quota5hRemainingPct)
          : (state.quota?.window5h?.remainingPct != null ? Math.round(state.quota.window5h.remainingPct) : 88);
        const qGrpTag = state.petLive?.quotaGroupLabel ? ` ${state.petLive.quotaGroupLabel}` : '';
        const cp = creatorCpEl.value.trim();
        msgEl.textContent = cp
          ? `${cp} · ${state.lang === 'vi' ? `Quota 5h${qGrpTag} còn ${rem5}%` : `5h${qGrpTag} quota ${rem5}% left`}`
          : (state.lang === 'vi' ? `Quota 5h${qGrpTag} còn ${rem5}% nha!` : `5h${qGrpTag} quota ${rem5}% left!`);
        syncStageMangaBubbleSvg();
      }
    });

    // Live 60fps non-destructive re-cutout when toggling Auto Cutout or dragging Edge Clean slider!
    let recutTimer = null;
    const liveRecutUploadedSlots = (immediate = false) => {
      const runRecut = () => {
        let changed = false;
        for (const [poseKey, slot] of Object.entries(state.creator.slots || {})) {
          if (slot && slot.rawCanvas) {
            try {
              state.creator.slots[poseKey] = reprocessRawCanvas(slot.rawCanvas, {
                autoCutout: state.creator.autoCutout !== false,
                tolerance: state.creator.cutoutTolerance || 42
              });
              changed = true;
            } catch {
              // Keep previous valid cutout if tolerance is too aggressive
            }
          }
        }
        if (changed) {
          const pvPose = PET_STATES.includes(state.atelierPreviewPose) ? state.atelierPreviewPose : 'idle';
          const heroImg = root.querySelector('.creator-hero-filled .creator-slot-preview img');
          if (heroImg && state.creator.slots.idle?.frameDataUrl) {
            heroImg.src = state.creator.slots.idle.frameDataUrl;
          }
          if (state.creator.slots.idle?.canvas && pvPose !== 'idle' && !state.creator.slots[pvPose]) {
            repaintLiveExpressionsFromSliders();
          } else {
            const activeSlot = state.creator.slots[pvPose] || state.creator.slots.idle;
            const sprEl = root.querySelector('.atelier-preview-sprite');
            if (sprEl && activeSlot?.frameDataUrl) {
              sprEl.style.backgroundImage = `url('${activeSlot.frameDataUrl}')`;
            }
          }
          syncStageAccessoryLayout();
        }
      };
      clearTimeout(recutTimer);
      if (immediate) runRecut();
      else recutTimer = setTimeout(runRecut, 45);
    };

    root.querySelector('#creator-drop-cutout-wrap')?.addEventListener('click', (e) => e.stopPropagation());
    root.querySelector('#creator-auto-cutout')?.addEventListener('change', (e) => {
      state.creator.autoCutout = Boolean(e.target.checked);
      liveRecutUploadedSlots(true);
    });
    const rngCutTol = root.querySelector('#rng-cutout-tol');
    if (rngCutTol) {
      rngCutTol.addEventListener('input', () => {
        const tol = Number(rngCutTol.value) || 42;
        state.creator.cutoutTolerance = tol;
        const lb = root.querySelector('#val-cutout-tol');
        if (lb) lb.textContent = String(tol);
        liveRecutUploadedSlots(false);
      });
    }
    root.querySelector('#creator-adv-drawer')?.addEventListener('toggle', (e) => {
      state.creator.advOpen = Boolean(e.target.open);
    });
    root.querySelector('#creator-pro12')?.addEventListener('change', (e) => {
      state.creator.pro12Mode = Boolean(e.target.checked);
      state.creator.advOpen = true;
      render();
    });

    let activeSlotTarget = 'idle';
    const slotFileInput = root.querySelector('#creator-slot-file-input');
    const handleSlotUpload = async (poseKey, file) => {
      if (!file) return;
      try {
        const processed = await processUploadedPoseFile(file, {
          autoCutout: state.creator.autoCutout !== false,
          tolerance: state.creator.cutoutTolerance || 42
        });
        state.creator.slots[poseKey] = processed;
        if (poseKey === 'idle' && processed?.canvas) {
          const autoRig = detectCharacterRig(processed.canvas, { rigPreset: state.creator.rigPreset || 'auto' });
          state.creator.expressionMode = autoRig.cvDetected ? 'anime-face-rebuild' : 'anime-express';
        }
        state.atelierPreviewPose = poseKey === 'idle' ? 'happy' : poseKey;
        if (!state.creator.name.trim() && file.name) {
          const baseNm = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 20);
          if (baseNm && !/^image$/i.test(baseNm)) state.creator.name = baseNm;
        }
        render();
      } catch (err) {
        showToast('Error: ' + (err?.message || err));
      }
    };
    slotFileInput?.addEventListener('change', () => {
      const f = slotFileInput.files?.[0];
      slotFileInput.value = '';
      if (f) handleSlotUpload(activeSlotTarget, f);
    });

    const heroDrop = root.querySelector('#creator-hero-dropzone');
    if (heroDrop) {
      heroDrop.addEventListener('click', (e) => {
        if (e.target.closest('#creator-drop-cutout-wrap')) return;
        activeSlotTarget = 'idle';
        slotFileInput?.click();
      });
      heroDrop.addEventListener('dragover', (e) => { e.preventDefault(); heroDrop.classList.add('dragover'); });
      heroDrop.addEventListener('dragleave', () => heroDrop.classList.remove('dragover'));
      heroDrop.addEventListener('drop', (e) => {
        e.preventDefault();
        heroDrop.classList.remove('dragover');
        const f = e.dataTransfer?.files?.[0];
        if (!f) return;
        const nm = String(f.name || '').toLowerCase();
        if (nm.endsWith('.zip') || nm.endsWith('.chibipack') || nm.endsWith('.json')) {
          importChibiPackOrZipFile(f);
        } else {
          handleSlotUpload('idle', f);
        }
      });
    }
    root.querySelector('#btn-hero-replace-img')?.addEventListener('click', () => {
      activeSlotTarget = 'idle';
      slotFileInput?.click();
    });

    root.querySelectorAll('[data-creator-slot]').forEach((card) => {
      const poseKey = card.getAttribute('data-creator-slot');
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-clear-slot]')) return;
        activeSlotTarget = poseKey;
        slotFileInput?.click();
      });
      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        card.classList.add('dragover');
      });
      card.addEventListener('dragleave', () => card.classList.remove('dragover'));
      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('dragover');
        const f = e.dataTransfer?.files?.[0];
        if (f) handleSlotUpload(poseKey, f);
      });
    });

    root.querySelectorAll('[data-clear-slot]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const k = btn.getAttribute('data-clear-slot');
        delete state.creator.slots[k];
        render();
      });
    });

    const urlInputEl = root.querySelector('#creator-image-url');
    urlInputEl?.addEventListener('input', () => { state.creator.urlDraft = urlInputEl.value; });
    const runFetchImageUrl = async () => {
      const rawUrl = String(urlInputEl?.value || state.creator.urlDraft || '').trim();
      if (!rawUrl) {
        showToast(state.lang === 'vi' ? 'Hãy dán đường dẫn ảnh (https://...) trước.' : 'Paste an https:// image URL first.');
        return;
      }
      state.creator.urlLoading = true;
      render();
      try {
        const res = await bridge.callTool('fetch_chibi_image_url', { url: rawUrl });
        if (!res?.ok || !res?.dataUrl) {
          throw new Error(res?.error || (state.lang === 'vi' ? 'Không tải được ảnh từ link này.' : 'Failed to fetch image from URL.'));
        }
        const processed = await processImageDataUrl(res.dataUrl, {
          autoCutout: state.creator.autoCutout !== false,
          tolerance: state.creator.cutoutTolerance || 42
        });
        state.creator.slots.idle = processed;
        if (processed?.canvas) {
          const autoRig = detectCharacterRig(processed.canvas, { rigPreset: state.creator.rigPreset || 'auto' });
          state.creator.expressionMode = autoRig.cvDetected ? 'anime-face-rebuild' : 'anime-express';
        }
        state.atelierPreviewPose = 'happy';
        state.creator.urlDraft = '';
        showToast(state.lang === 'vi' ? 'Đã nạp ảnh từ link & tự tổng hợp đủ 12 trạng thái!' : 'Image imported from URL & 12 poses ready!');
      } catch (err) {
        showToast(err?.message || String(err));
      } finally {
        state.creator.urlLoading = false;
        render();
      }
    };
    urlInputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runFetchImageUrl();
      }
    });
    root.querySelector('#btn-creator-fetch-url')?.addEventListener('click', runFetchImageUrl);

    root.querySelector('#btn-copy-ai-12pose-prompt')?.addEventListener('click', async () => {
      const promptText = buildAi12PosePrompt(state.creator.name.trim(), state.lang);
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(promptText);
        } else {
          const ta = document.createElement('textarea');
          ta.value = promptText;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        showToast(state.lang === 'vi'
          ? 'Đã chép Prompt AI Lưới 4×3! Dán kèm 1 ảnh gốc vào Gemini/Antigravity rồi thả lưới vào đây.'
          : 'Copied 4x3 AI Sprite Sheet prompt! Paste with your photo in Gemini/Antigravity, then drop the grid here.');
      } catch {
        showToast(state.lang === 'vi' ? 'Không thể truy cập clipboard tự động.' : 'Clipboard copy unavailable.');
      }
    });

    const stripInput = root.querySelector('#creator-strip-input');
    root.querySelector('#btn-creator-slice-strip')?.addEventListener('click', () => stripInput?.click());
    stripInput?.addEventListener('change', async () => {
      const f = stripInput.files?.[0];
      stripInput.value = '';
      if (!f) return;
      state.atelierBusy = true;
      render();
      try {
        const res = await sliceSpriteGridFile(f, {
          autoCutout: state.creator.autoCutout !== false,
          tolerance: state.creator.cutoutTolerance || 42
        });
        state.creator.slots = { ...state.creator.slots, ...res.slots };
        if (res.count > 4) state.creator.pro12Mode = true;
        showToast(res.singleDetected
          ? (state.lang === 'vi'
              ? 'Ảnh đơn 1 nhân vật — đã nạp thẳng vào dáng gốc & bật tái tạo 12 biểu cảm!'
              : 'Single character detected — loaded into Idle slot with 12-expression rig!')
          : (state.lang === 'vi'
              ? `Đã cắt tự động lưới ${res.cols}×${res.rows} (${res.count} tư thế sạch nền)!`
              : `Auto-sliced ${res.cols}x${res.rows} grid (${res.count} clean poses)!`));
      } catch (err) {
        showToast('Error: ' + (err?.message || err));
      } finally {
        state.atelierBusy = false;
        render();
      }
    });

    root.querySelector('#btn-creator-clear-all')?.addEventListener('click', () => {
      releaseCreatorCanvases(state.creator.slots);
      state.creator = { ...defaultCreatorState(state.creator.modular), mode: 'upload' };
      render();
    });
    root.querySelector('#btn-creator-regen-from-idle')?.addEventListener('click', () => {
      if (state.creator.slots?.idle) {
        state.creator.slots = { idle: state.creator.slots.idle };
        state.atelierPreviewPose = 'happy';
        render();
        showToast(state.lang === 'vi' ? 'Đã bật tái tạo đủ 12 biểu cảm động từ ảnh gốc!' : 'Enabled 12-pose expression synthesis from base image!');
      }
    });

    root.querySelectorAll('[data-expr-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.creator.expressionMode = btn.getAttribute('data-expr-mode') || 'anime-face-rebuild';
        if (state.atelierPreviewPose === 'idle') {
          state.atelierPreviewPose = 'happy';
        }
        render();
      });
    });
    root.querySelectorAll('[data-eye-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.creator.eyeStyle = btn.getAttribute('data-eye-style') || 'auto';
        if (state.atelierPreviewPose === 'idle') state.atelierPreviewPose = 'happy';
        render();
      });
    });
    root.querySelectorAll('[data-rig-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.creator.rigPreset = btn.getAttribute('data-rig-preset') || 'auto';
        render();
      });
    });

    let faceTuneTimer = null;
    const repaintLiveExpressionsFromSliders = () => {
      if (!state.creator.slots?.idle?.canvas) return;
      const opts = {
        expressionMode: state.creator.expressionMode || 'anime-face-rebuild',
        eyeStyle: state.creator.eyeStyle || 'auto',
        rigPreset: state.creator.rigPreset || 'auto',
        faceOffsetX: Number(state.creator.faceOffsetX) || 0,
        faceOffsetY: Number(state.creator.faceOffsetY) || 0,
        eyeScale: Number(state.creator.eyeScale) || 0
      };
      const pvPose = PET_STATES.includes(state.atelierPreviewPose) && state.atelierPreviewPose !== 'idle'
        ? state.atelierPreviewPose
        : 'happy';
      const synth = renderSynthesizedVariant(state.creator.slots.idle.canvas, pvPose, opts);
      const sprEl = root.querySelector('.atelier-preview-sprite');
      if (sprEl && synth?.frameDataUrl) sprEl.style.backgroundImage = `url('${synth.frameDataUrl}')`;
      clearTimeout(faceTuneTimer);
      faceTuneTimer = setTimeout(() => {
        if (!state.creator.slots?.idle?.canvas) return;
        root.querySelectorAll('#expr-live-strip [data-pet-preview]').forEach((card) => {
          const gp = card.getAttribute('data-pet-preview');
          const img = card.querySelector('img');
          if (gp && img) {
            try {
              img.src = renderSynthesizedVariant(state.creator.slots.idle.canvas, gp, opts).frameDataUrl;
            } catch {}
          }
        });
      }, 65);
    };

    const wireFaceSlider = (sel, valSel, field) => {
      const el = root.querySelector(sel);
      if (!el) return;
      el.addEventListener('input', () => {
        const v = Number(el.value) || 0;
        state.creator[field] = v;
        const lb = root.querySelector(valSel);
        if (lb) lb.textContent = `${v}%`;
        repaintLiveExpressionsFromSliders();
      });
    };
    wireFaceSlider('#rng-face-offset-x', '#val-face-offset-x', 'faceOffsetX');
    wireFaceSlider('#rng-face-offset', '#val-face-offset', 'faceOffsetY');
    wireFaceSlider('#rng-eye-scale', '#val-eye-scale', 'eyeScale');

    root.querySelector('#btn-creator-save')?.addEventListener('click', async () => {
      if (!state.creator.slots.idle) {
        showToast(state.lang === 'vi'
          ? 'Hãy tải lên ít nhất ô số 1 "Đứng chờ (Idle)" trước khi lưu.'
          : 'Please upload at least Slot 1 (Idle) before saving.');
        return;
      }
      state.atelierBusy = true;
      render();
      try {
        const bundle = await buildCompositeChibiBundle({
          id: state.creator.editId || undefined,
          name: state.creator.name.trim() || (state.lang === 'vi' ? 'Chibi Của Tôi' : 'My Chibi'),
          subtitle: state.lang === 'vi' ? '12 biểu cảm động · Live Rig' : '12 Live Expressions',
          accent: state.creator.accent,
          catchphrase: state.creator.catchphrase,
          slots: state.creator.slots,
          expressionMode: state.creator.expressionMode || 'anime-face-rebuild',
          eyeStyle: state.creator.eyeStyle || 'auto',
          rigPreset: state.creator.rigPreset || 'auto',
          faceOffsetX: Number(state.creator.faceOffsetX) || 0,
          faceOffsetY: Number(state.creator.faceOffsetY) || 0,
          eyeScale: Number(state.creator.eyeScale) || 0
        });
        const saved = await bridge.callTool('save_custom_chibi', bundle);
        if (!saved?.ok || !saved?.item?.id) throw new Error(saved?.error || 'Save failed');
        const newId = saved.item.id;
        const listRes = await bridge.callTool('list_custom_chibis', { activeId: newId });
        if (Array.isArray(listRes?.items)) state.customChibis = listRes.items;
        await ensureActiveCustomChibiLoaded(newId);
        await persistPet({ skin: newId, enabled: true }, true);
        if (state.pet.mode === 'window') {
          bridge.callTool('control_ag_overlay', { action: 'start' }).catch(() => {});
        }
        releaseCreatorCanvases(state.creator.slots);
        state.creator = defaultCreatorState(state.creator.modular);
        state.atelierTab = 'roster';
        showToast((state.lang === 'vi' ? 'Đã tạo & trang bị Chibi mới: ' : 'Created & equipped: ') + saved.item.name);
      } catch (err) {
        showToast('Error: ' + (err?.message || err));
      } finally {
        state.atelierBusy = false;
        render();
      }
    });

    // Settings panel Appearance Studio events (accent color, text tone, backdrop, sliders)
    root.querySelector('#btn-reset-appearance')?.addEventListener('click', resetAppearanceToDefault);
    root.querySelectorAll('[data-accent-hex]').forEach((orb) => {
      orb.addEventListener('click', () => {
        const hex = orb.getAttribute('data-accent-hex');
        persistAppearance({ accentColor: hex }, true);
        root.querySelectorAll('[data-accent-hex]').forEach((o) => o.classList.toggle('active', o === orb));
        const cp = root.querySelector('#accent-custom-input');
        const lb = root.querySelector('#accent-hex-lbl');
        if (cp) cp.value = hex;
        if (lb) lb.textContent = hex;
        showToast(state.lang === 'vi' ? 'Đã đổi màu nút chủ đạo.' : 'Accent color updated.');
      });
    });

    const accentCustomInput = root.querySelector('#accent-custom-input');
    if (accentCustomInput) {
      accentCustomInput.addEventListener('input', () => {
        const hex = accentCustomInput.value.toUpperCase();
        persistAppearance({ accentColor: hex }, false);
        root.querySelectorAll('[data-accent-hex]').forEach((o) => o.classList.toggle('active', o.getAttribute('data-accent-hex') === hex));
        const lb = root.querySelector('#accent-hex-lbl');
        if (lb) lb.textContent = hex;
      });
    }

    root.querySelectorAll('[data-text-tone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-text-tone');
        persistAppearance({ textTone: val }, true);
        root.querySelectorAll('[data-text-tone]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    root.querySelectorAll('[data-bg-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-bg-preset');
        persistAppearance({ bgType: 'preset', presetId: pid }, true);
        render();
        showToast(state.lang === 'vi' ? 'Đã đổi nền giao diện.' : 'Background updated.');
      });
    });

    const btnUseUploaded = root.querySelector('#btn-use-uploaded-bg');
    if (btnUseUploaded) {
      btnUseUploaded.addEventListener('click', async () => {
        if (!state.wallpaperDataUrl) {
          state.wallpaperLoaded = false;
          await ensureWallpaperLoaded();
        }
        persistAppearance({ bgType: 'image' }, true);
        render();
        showToast(state.lang === 'vi' ? 'Đã áp dụng ảnh nền của bạn.' : 'Applied your wallpaper.');
      });
    }

    const color1El = root.querySelector('#bg-color-1');
    const color2El = root.querySelector('#bg-color-2');
    const onColorLive = () => {
      const c1 = color1El?.value || '#D9E7FA';
      const c2 = color2El?.value || '#E5E8FA';
      persistAppearance({ bgType: 'gradient', color1: c1, color2: c2 }, false);
    };
    if (color1El) color1El.addEventListener('input', onColorLive);
    if (color2El) color2El.addEventListener('input', onColorLive);

    const btnApplyGrad = root.querySelector('#btn-apply-grad');
    if (btnApplyGrad) {
      btnApplyGrad.addEventListener('click', () => {
        const c1 = color1El?.value || '#D9E7FA';
        const c2 = color2El?.value || '#E5E8FA';
        persistAppearance({ bgType: 'gradient', color1: c1, color2: c2 }, true);
        render();
        showToast(state.lang === 'vi' ? 'Đã áp dụng màu nền tự chọn.' : 'Custom gradient applied.');
      });
    }

    const bgFileInput = root.querySelector('#bg-file-input');
    const btnUploadBg = root.querySelector('#btn-upload-bg');
    if (btnUploadBg && bgFileInput) {
      btnUploadBg.addEventListener('click', () => bgFileInput.click());
      bgFileInput.addEventListener('change', () => uploadWallpaperFile(bgFileInput.files?.[0]));
    }

    const btnClearBg = root.querySelector('#btn-clear-bg');
    if (btnClearBg) {
      btnClearBg.addEventListener('click', clearWallpaperFile);
    }

    const rngBlur = root.querySelector('#rng-blur');
    if (rngBlur) {
      rngBlur.addEventListener('input', () => {
        const v = Number(rngBlur.value);
        const lbl = root.querySelector('#val-blur');
        if (lbl) lbl.textContent = `${v}px`;
        persistAppearance({ glassBlur: v }, false);
      });
    }
    const rngOpacity = root.querySelector('#rng-opacity');
    if (rngOpacity) {
      rngOpacity.addEventListener('input', () => {
        const v = Number(rngOpacity.value);
        const lbl = root.querySelector('#val-opacity');
        if (lbl) lbl.textContent = `${v}%`;
        persistAppearance({ glassOpacity: v }, false);
      });
    }
    const rngBorder = root.querySelector('#rng-border');
    if (rngBorder) {
      rngBorder.addEventListener('input', () => {
        const v = Number(rngBorder.value);
        const lbl = root.querySelector('#val-border');
        if (lbl) lbl.textContent = `${v}%`;
        persistAppearance({ glassBorder: v }, false);
      });
    }
    const rngDim = root.querySelector('#rng-dim');
    if (rngDim) {
      rngDim.addEventListener('input', () => {
        const v = Number(rngDim.value);
        const lbl = root.querySelector('#val-dim');
        if (lbl) lbl.textContent = `${v}%`;
        persistAppearance({ bgDim: v }, false);
      });
    }
    const setRibbons = root.querySelector('#set-ribbons');
    if (setRibbons) {
      setRibbons.addEventListener('change', () => {
        persistAppearance({ showRibbons: Boolean(setRibbons.checked) }, true);
      });
    }

    // Settings (auto-save + live market FX refresh)
    const savePrefsAuto = async (patch) => {
      try {
        state.catalog = await bridge.callTool('update_pricing', { settings: patch });
        await refreshSummary();
        await runCompare();
        if (state.optPrompt.trim()) await runOptimizePrompt();
        showToast(state.lang === 'vi' ? 'Đã lưu tuỳ chọn.' : 'Preferences saved.');
      } catch (err) {
        showToast((state.lang === 'vi' ? 'Lỗi lưu: ' : 'Save error: ') + (err?.message || err));
      }
    };

    const btnFx = root.querySelector('#btn-refresh-fx');
    if (btnFx) {
      btnFx.addEventListener('click', async () => {
        try {
          state.catalog = await bridge.callTool('get_model_pricing', { refreshFx: true });
          await refreshSummary();
          await runCompare();
          const fx = Number(state.catalog?.settings?.vndPerUsd || 0).toLocaleString('en-US');
          showToast(state.lang === 'vi' ? `Đã cập nhật tỷ giá: 1 USD = ${fx}₫` : `Updated live FX: 1 USD = ${fx}₫`);
        } catch (err) {
          showToast((state.lang === 'vi' ? 'Lỗi cập nhật tỷ giá: ' : 'FX update error: ') + (err?.message || err));
        }
      });
    }

    const chkHook = root.querySelector('#set-hook-badge');
    if (chkHook) chkHook.addEventListener('change', () => savePrefsAuto({ inlineHookBadge: Boolean(chkHook.checked) }));

    const chkLeg = root.querySelector('#set-legacy-default');
    if (chkLeg) chkLeg.addEventListener('change', () => savePrefsAuto({ includeLegacyEstimated: Boolean(chkLeg.checked) }));
  }

  // Typing reaction strictly scoped to the Prompt Optimizer textarea (#opt-input) — never on search/number fields!
  const handleUiTyping = (e) => {
    const target = e.target;
    if (!target || target.id !== 'opt-input') return;
    petWidget.notifyTyping({
      text: target.value || '',
      modelId: state.optModel
    });
  };
  document.addEventListener('input', handleUiTyping);

  // Instant Ctrl+V clipboard image (or image URL) paste inside Chibi Studio!
  const handleCreatorPaste = async (e) => {
    if (state.tab !== 'chibi' || state.atelierTab !== 'creator') return;
    const items = e.clipboardData?.items;
    if (!items) return;
    let imgFile = null;
    for (const it of items) {
      if (it.type && it.type.startsWith('image/')) {
        imgFile = it.getAsFile();
        break;
      }
    }
    if (!imgFile) {
      const ae = document.activeElement;
      const inInput = Boolean(ae && /^(INPUT|TEXTAREA)$/i.test(ae.tagName));
      const clipText = String(e.clipboardData?.getData?.('text/plain') || '').trim();
      if (!inInput && state.creator.mode === 'upload' && /^https:\/\/\S+/i.test(clipText)) {
        e.preventDefault();
        state.creator.urlDraft = clipText;
        const urlEl = root.querySelector('#creator-image-url');
        if (urlEl) urlEl.value = clipText;
        root.querySelector('#btn-creator-fetch-url')?.click();
      }
      return;
    }
    e.preventDefault();
    try {
      state.creator.mode = 'upload';
      const processed = await processUploadedPoseFile(imgFile, {
        autoCutout: state.creator.autoCutout !== false,
        tolerance: state.creator.cutoutTolerance || 42
      });
      state.creator.slots.idle = processed;
      if (processed?.canvas) {
        const autoRig = detectCharacterRig(processed.canvas, { rigPreset: state.creator.rigPreset || 'auto' });
        state.creator.expressionMode = autoRig.cvDetected ? 'anime-face-rebuild' : 'anime-express';
      }
      state.atelierPreviewPose = 'happy';
      render();
      showToast(state.lang === 'vi' ? 'Đã dán ảnh từ clipboard & tự tổng hợp đủ 12 biểu cảm!' : 'Pasted image & synthesized 12 expressions!');
    } catch (err) {
      showToast('Error: ' + (err?.message || err));
    }
  };
  document.addEventListener('paste', handleCreatorPaste);

  applyAppearanceToDom();
  render();
}
