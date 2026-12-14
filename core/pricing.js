'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  SCHEMA_VERSION,
  sleepSyncMs,
  ensureDataDirMigrated,
  resolveDataFile,
  readJsonSafe,
  writeJsonAtomic
} = require('./storage');

/**
 * Default USD per 1,000,000 tokens pricing table (Dec 2026 standard API rates).
 * Antigravity transcripts log:
 *   - input_tokens: uncached (fresh) input tokens
 *   - cache_read_tokens: cached prompt read tokens
 *   - output_tokens: generated output tokens (includes thinking/reasoning tokens)
 * Total prompt context = input_tokens + cache_read_tokens.
 */
const DEFAULT_MODELS = {
  'gemini-4-hydrogen': {
    id: 'gemini-4-hydrogen',
    displayName: 'Gemini 4 Hydrogen',
    provider: 'Google',
    family: 'Gemini 4',
    tier: 'workhorse',
    contextWindow: 1000000,
    inputPer1M: 1.50,
    cacheReadPer1M: 0.075,
    outputPer1M: 7.50,
    aliases: ['flash_lite', 'gemini-4-hydrogen-tiered'],
    notes: 'Everyday coding workhorse; 95% cache read discount.'
  },
  'gemini-4-neon': {
    id: 'gemini-4-neon',
    displayName: 'Gemini 4 Neon',
    provider: 'Google',
    family: 'Gemini 4',
    tier: 'balanced',
    contextWindow: 1000000,
    inputPer1M: 3.00,
    cacheReadPer1M: 0.15,
    outputPer1M: 15.00,
    aliases: ['flash', 'gemini-pro-orchestrator-neon'],
    notes: 'Balanced frontier reasoning; 95% cache read discount.'
  },
  'gemini-4-carbon': {
    id: 'gemini-4-carbon',
    displayName: 'Gemini 4 Carbon',
    provider: 'Google',
    family: 'Gemini 4',
    tier: 'frontier',
    contextWindow: 1000000,
    inputPer1M: 4.00,
    cacheReadPer1M: 0.20,
    outputPer1M: 20.00,
    aliases: ['pro', 'gemini-pro-orchestrator'],
    notes: 'Strongest long-horizon reasoning; 95% cache read discount.'
  },
  'gemini-4-argon': {
    id: 'gemini-4-argon',
    displayName: 'Gemini 4 Argon',
    provider: 'Google',
    family: 'Gemini 4',
    tier: 'enterprise',
    contextWindow: 1000000,
    inputPer1M: 4.00,
    cacheReadPer1M: 0.20,
    outputPer1M: 20.00,
    aliases: ['gemini-pro-orchestrator-argon'],
    notes: 'Enterprise tier (routes to Carbon from Dec 15, 2026).'
  },
  'gemini-3.8-flash': {
    id: 'gemini-3.8-flash',
    displayName: 'Gemini 3.8 Flash',
    provider: 'Google',
    family: 'Gemini 3',
    tier: 'fast',
    contextWindow: 1000000,
    inputPer1M: 0.75,
    cacheReadPer1M: 0.075,
    outputPer1M: 3.75,
    aliases: ['gemini-3-8-flash', 'gemini-3.7-flash', 'gemini-3-7-flash', 'gemini-3.6-flash', 'gemini-3-6-flash'],
    notes: 'Enterprise Gemini 3.x Flash series; 90% cache read discount.'
  },
  'gemini-3.1-pro': {
    id: 'gemini-3.1-pro',
    displayName: 'Gemini 3.1 Pro',
    provider: 'Google',
    family: 'Gemini 3',
    tier: 'pro',
    contextWindow: 1000000,
    inputPer1M: 2.00,
    cacheReadPer1M: 0.20,
    outputPer1M: 12.00,
    longContextThreshold: 200000,
    longContextInputPer1M: 4.00,
    longContextCacheReadPer1M: 0.40,
    longContextOutputPer1M: 18.00,
    aliases: ['gemini-3-1-pro', 'gemini-3-pro'],
    notes: 'Tiered >200K context pricing ($4/$0.40/$18 per 1M).'
  },
  'gemini-3-flash': {
    id: 'gemini-3-flash',
    displayName: 'Gemini 3 Flash',
    provider: 'Google',
    family: 'Gemini 3',
    tier: 'fast',
    contextWindow: 1000000,
    inputPer1M: 0.50,
    cacheReadPer1M: 0.05,
    outputPer1M: 3.00,
    aliases: ['gemini-3.0-flash'],
    notes: 'High-speed budget Gemini 3 tier.'
  },
  'gemini-2.5-pro': {
    id: 'gemini-2.5-pro',
    displayName: 'Gemini 2.5 Pro',
    provider: 'Google',
    family: 'Gemini 2.5',
    tier: 'legacy',
    contextWindow: 1000000,
    inputPer1M: 1.25,
    cacheReadPer1M: 0.125,
    outputPer1M: 10.00,
    longContextThreshold: 200000,
    longContextInputPer1M: 2.50,
    longContextCacheReadPer1M: 0.25,
    longContextOutputPer1M: 15.00,
    aliases: [],
    notes: 'Legacy Gemini 2.5 Pro (>200K tiered).'
  },
  'gemini-2.5-flash': {
    id: 'gemini-2.5-flash',
    displayName: 'Gemini 2.5 Flash',
    provider: 'Google',
    family: 'Gemini 2.5',
    tier: 'legacy',
    contextWindow: 1000000,
    inputPer1M: 0.30,
    cacheReadPer1M: 0.03,
    outputPer1M: 2.50,
    aliases: [],
    notes: 'Legacy Gemini 2.5 Flash.'
  },
  'claude-sonnet-5-5': {
    id: 'claude-sonnet-5-5',
    displayName: 'Claude Sonnet 5.5',
    provider: 'Anthropic',
    family: 'Claude 5.5',
    tier: 'balanced',
    contextWindow: 1000000,
    inputPer1M: 2.00,
    cacheReadPer1M: 0.10,
    outputPer1M: 10.00,
    aliases: ['claude-sonnet-5.5', 'claude-5.5-sonnet'],
    notes: 'Anthropic partner model; 95% cache read discount.'
  },
  'claude-opus-5-5': {
    id: 'claude-opus-5-5',
    displayName: 'Claude Opus 5.5',
    provider: 'Anthropic',
    family: 'Claude 5.5',
    tier: 'frontier',
    contextWindow: 1000000,
    inputPer1M: 4.00,
    cacheReadPer1M: 0.20,
    outputPer1M: 20.00,
    aliases: ['claude-opus-5.5', 'claude-5.5-opus'],
    notes: 'Anthropic flagship partner model; 95% cache read discount.'
  },
  'claude-sonnet-4-6': {
    id: 'claude-sonnet-4-6',
    displayName: 'Claude Sonnet 4.6 / 4.5',
    provider: 'Anthropic',
    family: 'Claude 4.x',
    tier: 'legacy',
    contextWindow: 200000,
    inputPer1M: 3.00,
    cacheReadPer1M: 0.30,
    outputPer1M: 15.00,
    aliases: ['claude-sonnet-4-5', 'claude-sonnet-4.6', 'claude-sonnet-4.5', 'claude-4.6-sonnet', 'claude-4.5-sonnet'],
    notes: 'Previous-gen Claude Sonnet; 90% cache read discount.'
  },
  'claude-opus-4-6': {
    id: 'claude-opus-4-6',
    displayName: 'Claude Opus 4.6 / 4.5',
    provider: 'Anthropic',
    family: 'Claude 4.x',
    tier: 'legacy',
    contextWindow: 200000,
    inputPer1M: 5.00,
    cacheReadPer1M: 0.50,
    outputPer1M: 25.00,
    aliases: ['claude-opus-4-5', 'claude-opus-4-7', 'claude-opus-4-8', 'claude-opus-4.6', 'claude-opus-4.5'],
    notes: 'Previous-gen Claude Opus; 90% cache read discount.'
  },
  'claude-haiku-4-5': {
    id: 'claude-haiku-4-5',
    displayName: 'Claude Haiku 4.5',
    provider: 'Anthropic',
    family: 'Claude 4.x',
    tier: 'fast',
    contextWindow: 200000,
    inputPer1M: 1.00,
    cacheReadPer1M: 0.10,
    outputPer1M: 5.00,
    aliases: ['claude-haiku-4.5', 'claude-4.5-haiku'],
    notes: 'Fast lightweight Claude.'
  },
  'gpt-oss-120b': {
    id: 'gpt-oss-120b',
    displayName: 'GPT-OSS 120B (Legacy)',
    provider: 'OpenAI OSS',
    family: 'GPT-OSS',
    tier: 'legacy',
    contextWindow: 131072,
    inputPer1M: 0.15,
    cacheReadPer1M: 0.015,
    outputPer1M: 0.60,
    aliases: ['gpt-oss-120b-maas'],
    notes: 'Retired Antigravity Vertex MaaS model.'
  }
};

const DEFAULT_APPEARANCE = {
  bgType: 'preset', // 'preset' | 'gradient' | 'image'
  presetId: 'liquid-blue', // 'liquid-blue' | 'aurora-mint' | 'warm-quartz' | 'pure-frost' | 'obsidian-cobalt'
  color1: '#D9E7FA',
  color2: '#E5E8FA',
  accentColor: '#1877F2',
  textTone: 'auto', // 'auto' | 'light' | 'dark'
  glassBlur: 26,
  glassOpacity: 52,
  glassBorder: 0, // 0 = borderless clean glass; 1-100 = subtle..crisp specular rim
  bgDim: 0,
  showRibbons: true,
  hasCustomImage: false
};

const VALID_PET_SKINS = [
  'shin-shiro',
  'shin-dino',
  'anime-yuki',
  'anime-ren',
  'anime-paimon',
  'anime-elysia',
  'anime-pompom'
];
const VALID_PET_ACCESSORIES = [
  'none',
  'bit-drone',
  'holo-hud',
  'aether-ring',
  'kitsune-flame',
  'pixel-ghost',
  'prism-crystal',
  'mecha-wing',
  'orbital-sat'
];
const LEGACY_PET_ACCESSORY_MAP = {
  halo: 'aether-ring',
  ufo: 'bit-drone',
  crown: 'prism-crystal',
  sprout: 'kitsune-flame',
  duck: 'pixel-ghost',
  beret: 'holo-hud',
  devil: 'mecha-wing',
  wizard: 'orbital-sat'
};
const VALID_PET_FX_STYLES = ['hearts', 'stars', 'bolts', 'sakura', 'coins'];
const VALID_PET_BUBBLE_THEMES = ['manga-classic', 'cream-retro', 'sakura-blush', 'cyber-frost', 'mint-soda'];
const VALID_PET_AURA_STYLES = ['soft', 'ring', 'prism', 'off'];
const CUSTOM_BOT_ID_RE = /^u-[a-z0-9_-]{3,28}$/;
const MAX_CHIBI_SQUAD = 5; // Hard memory-safe cap: 1 primary leader + up to 4 roaming squad companions

const LEGACY_PET_SKIN_MAP = {
  'shin-croc': 'shin-shiro',
  'shin-pajama': 'shin-dino',
  'anime-hutao': 'anime-paimon',
  'anime-march7': 'anime-elysia',
  poco: 'shin-shiro',
  bubu: 'shin-dino',
  mochi: 'shin-shiro',
  kapi: 'shin-dino',
  petdex: 'shin-shiro',
  custom: 'shin-shiro'
};

const DEFAULT_PET = {
  enabled: true,
  mode: 'panel', // 'panel' (inside Token Cost) | 'window' (across Antigravity window overlay)
  skin: 'shin-shiro', // built-in roster id or 'u-<id>'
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
  squad: [], // Up to 4 additional companions on Antigravity window (total max 5 including primary `skin`)
  ramLimitMb: 85, // Soft RAM ceiling enforced by ChibiZeroBloat Memory Governor (60..180 MB)
  projectScope: 'all', // 'all' (auto per-window) | specific projectId (strictly isolate Chibi to that workspace/window)
  projectScopeName: '',
  projectScopePath: '',
  affinity: 0,
  patCount: 0
};

const VALID_QUOTA_GUARD_MODES = ['off', 'smart', 'strict'];

const DEFAULT_QUOTA_GUARD = {
  mode: 'smart', // 'off' | 'smart' | 'strict'
  injectWorkspaceMap: true,
  autoTightenLowQuota: true,
  lowQuotaThresholdPct: 35,
  compactWarnTokens: 180000,
  inlineAlerts: true
};

const VALID_PLAN_IDS = ['free', 'plus', 'pro', 'ultra', 'enterprise', 'api'];
const LEGACY_PLAN_MAP = {
  ultra5x: 'ultra',
  ultra20x: 'ultra',
  individual: 'free',
  business: 'enterprise'
};

function normalizePlanId(planRaw) {
  if (!planRaw || typeof planRaw !== 'string') return 'pro';
  const k = planRaw.trim().toLowerCase();
  if (VALID_PLAN_IDS.includes(k)) return k;
  if (LEGACY_PLAN_MAP[k]) return LEGACY_PLAN_MAP[k];
  return 'pro';
}

const DEFAULT_SETTINGS = {
  currency: 'VND',
  vndPerUsd: 26075,
  fxSource: 'fallback',
  fxUpdatedUtc: null,
  fxFetchedAt: null,
  subscriptionPlan: 'pro', // 'free' | 'plus' | 'pro' | 'ultra' | 'enterprise' | 'api'
  subscriptionMonthlyUsd: null,
  inlineHookBadge: false,
  includeLegacyEstimated: false,
  quotaGuard: { ...DEFAULT_QUOTA_GUARD },
  appearance: { ...DEFAULT_APPEARANCE },
  pet: { ...DEFAULT_PET }
};

const FX_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const FX_ENDPOINT = 'https://open.er-api.com/v6/latest/USD';

const PLAN_PRICES_USD = {
  free: 0,
  plus: null,
  pro: null,
  ultra: null,
  enterprise: null,
  api: null
};

function getConfigDir(geminiHome) {
  return ensureDataDirMigrated(geminiHome);
}

function getPricingConfigPath(customPath) {
  if (customPath) return customPath;
  return resolveDataFile('pricing.json');
}

function getLiveStatePath() {
  return resolveDataFile('live.json');
}

function getPhaseStatePath(customPath) {
  if (customPath) return customPath;
  if (process.env.TOKEN_COST_PHASE_PATH) return process.env.TOKEN_COST_PHASE_PATH;
  return resolveDataFile('phase.json');
}

function getOverlayIntentPath() {
  return resolveDataFile('overlay-intent.json');
}

function getFxCachePath() {
  return resolveDataFile('fx-cache.json');
}

function getWorkspaceMapPath() {
  return resolveDataFile('workspaces.json');
}

function getWallpaperPath() {
  return resolveDataFile('wallpaper.txt');
}

function normalizePetSkin(skin) {
  if (typeof skin !== 'string') return 'shin-shiro';
  const k = skin.trim().toLowerCase();
  if (VALID_PET_SKINS.includes(k)) return k;
  if (CUSTOM_BOT_ID_RE.test(k)) return k;
  if (LEGACY_PET_SKIN_MAP[k]) return LEGACY_PET_SKIN_MAP[k];
  return 'shin-shiro';
}

function sanitizeCleanText(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function normalizePetAccessory(acc) {
  if (typeof acc !== 'string') return 'none';
  const k = acc.trim().toLowerCase();
  if (VALID_PET_ACCESSORIES.includes(k)) return k;
  if (LEGACY_PET_ACCESSORY_MAP[k]) return LEGACY_PET_ACCESSORY_MAP[k];
  return 'none';
}

function sanitizePet(raw, prev) {
  const base = { ...DEFAULT_PET, ...(prev || {}) };
  delete base.petdexSlug;
  delete base.hasCustomSprite;
  base.skin = normalizePetSkin(base.skin);
  base.mode = base.mode === 'window' ? 'window' : 'panel';
  base.accessory = normalizePetAccessory(base.accessory);
  base.accOffsetX = Math.max(-0.5, Math.min(0.5, Math.round((Number(base.accOffsetX) || 0) * 1000) / 1000));
  base.accOffsetY = Math.max(-0.4, Math.min(0.4, Math.round((Number(base.accOffsetY) || 0) * 1000) / 1000));
  base.accScale = Math.max(0.6, Math.min(1.5, Math.round((Number(base.accScale) || 1) * 100) / 100));
  if (!VALID_PET_FX_STYLES.includes(base.fxStyle)) base.fxStyle = 'bolts';
  if (!VALID_PET_BUBBLE_THEMES.includes(base.bubbleTheme)) base.bubbleTheme = 'manga-classic';
  if (!VALID_PET_AURA_STYLES.includes(base.auraStyle)) base.auraStyle = 'soft';
  base.customName = sanitizeCleanText(base.customName, 24);
  base.customCatchphrase = sanitizeCleanText(base.customCatchphrase, 80);
  if (typeof base.roamEnabled !== 'boolean') base.roamEnabled = true;
  base.squad = Array.isArray(base.squad)
    ? [...new Set(base.squad.map((id) => normalizePetSkin(id)))].filter((id) => id !== base.skin).slice(0, MAX_CHIBI_SQUAD - 1)
    : [];
  base.ramLimitMb = Math.max(60, Math.min(180, Math.round(Number(base.ramLimitMb) || 85)));
  if (!raw || typeof raw !== 'object') return base;
  if (typeof raw.enabled === 'boolean') base.enabled = raw.enabled;
  if (raw.mode === 'panel' || raw.mode === 'window') base.mode = raw.mode;
  if (raw.skin !== undefined) {
    base.skin = normalizePetSkin(raw.skin);
  }
  if (typeof raw.accessory === 'string') {
    base.accessory = normalizePetAccessory(raw.accessory);
  }
  if (raw.accOffsetX != null) {
    base.accOffsetX = Math.max(-0.5, Math.min(0.5, Math.round((Number(raw.accOffsetX) || 0) * 1000) / 1000));
  }
  if (raw.accOffsetY != null) {
    base.accOffsetY = Math.max(-0.4, Math.min(0.4, Math.round((Number(raw.accOffsetY) || 0) * 1000) / 1000));
  }
  if (raw.accScale != null) {
    base.accScale = Math.max(0.6, Math.min(1.5, Math.round((Number(raw.accScale) || 1) * 100) / 100));
  }
  if (typeof raw.fxStyle === 'string') {
    const fx = raw.fxStyle.trim().toLowerCase();
    if (VALID_PET_FX_STYLES.includes(fx)) base.fxStyle = fx;
  }
  if (typeof raw.bubbleTheme === 'string') {
    const bt = raw.bubbleTheme.trim().toLowerCase();
    if (VALID_PET_BUBBLE_THEMES.includes(bt)) base.bubbleTheme = bt;
  }
  if (typeof raw.auraStyle === 'string') {
    const au = raw.auraStyle.trim().toLowerCase();
    if (VALID_PET_AURA_STYLES.includes(au)) base.auraStyle = au;
  }
  if (raw.customName !== undefined) base.customName = sanitizeCleanText(raw.customName, 24);
  if (raw.customCatchphrase !== undefined) base.customCatchphrase = sanitizeCleanText(raw.customCatchphrase, 80);
  if (raw.scale != null) base.scale = Math.max(0.6, Math.min(1.6, Math.round((Number(raw.scale) || 1) * 100) / 100));
  if (typeof raw.showBubble === 'boolean') base.showBubble = raw.showBubble;
  if (typeof raw.roamEnabled === 'boolean') base.roamEnabled = raw.roamEnabled;
  if (Array.isArray(raw.squad)) {
    base.squad = raw.squad
      .filter((x) => typeof x === 'string' && x.trim())
      .map((id) => normalizePetSkin(id));
  }
  base.squad = [...new Set(base.squad)].filter((id) => id !== base.skin).slice(0, MAX_CHIBI_SQUAD - 1);
  if (raw.ramLimitMb != null) {
    base.ramLimitMb = Math.max(60, Math.min(180, Math.round(Number(raw.ramLimitMb) || 85)));
  }
  if (typeof raw.projectScope === 'string') {
    const ps = raw.projectScope.trim().slice(0, 128);
    base.projectScope = ps || 'all';
    if (base.projectScope === 'all') {
      base.projectScopeName = '';
      base.projectScopePath = '';
    }
  }
  if (typeof raw.projectScopeName === 'string' && base.projectScope !== 'all') {
    base.projectScopeName = sanitizeCleanText(raw.projectScopeName, 64);
  }
  if (typeof raw.projectScopePath === 'string' && base.projectScope !== 'all') {
    base.projectScopePath = raw.projectScopePath.trim().slice(0, 260);
  }
  if (raw.affinity != null) base.affinity = Math.max(0, Math.min(99999, Math.round(Number(raw.affinity) || 0)));
  if (raw.patCount != null) base.patCount = Math.max(0, Math.min(999999, Math.round(Number(raw.patCount) || 0)));
  return base;
}

function loadWallpaper() {
  const fp = getWallpaperPath();
  try {
    if (fs.existsSync(fp)) {
      const txt = fs.readFileSync(fp, 'utf8').trim();
      if (txt.startsWith('data:image/')) return txt;
    }
  } catch {
    // ignore
  }
  return null;
}

function saveWallpaper(dataUrl) {
  const fp = getWallpaperPath();
  if (!dataUrl) {
    try { if (fs.existsSync(fp)) fs.unlinkSync(fp); } catch { /* ignore */ }
    savePricingConfig({ settings: { appearance: { hasCustomImage: false, bgType: 'preset' } } });
    return { hasCustomImage: false };
  }
  const str = String(dataUrl).trim();
  if (!str.startsWith('data:image/')) {
    throw new Error('Only data:image/* wallpaper payloads are allowed.');
  }
  if (Buffer.byteLength(str, 'utf8') > 750 * 1024) {
    throw new Error('Wallpaper image is too large (max 750 KB after compression).');
  }
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  const tmp = `${fp}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, str, 'utf8');
  fs.renameSync(tmp, fp);
  savePricingConfig({ settings: { appearance: { hasCustomImage: true, bgType: 'image' } } });
  return { hasCustomImage: true };
}

function sanitizeQuotaGuard(raw, prev) {
  const base = { ...DEFAULT_QUOTA_GUARD, ...(prev || {}) };
  if (!VALID_QUOTA_GUARD_MODES.includes(base.mode)) base.mode = 'smart';
  if (!raw || typeof raw !== 'object') return base;
  if (typeof raw.mode === 'string') {
    const m = raw.mode.trim().toLowerCase();
    if (VALID_QUOTA_GUARD_MODES.includes(m)) base.mode = m;
  }
  if (typeof raw.injectWorkspaceMap === 'boolean') base.injectWorkspaceMap = raw.injectWorkspaceMap;
  if (typeof raw.autoTightenLowQuota === 'boolean') base.autoTightenLowQuota = raw.autoTightenLowQuota;
  if (raw.lowQuotaThresholdPct != null) {
    base.lowQuotaThresholdPct = Math.max(10, Math.min(60, Math.round(Number(raw.lowQuotaThresholdPct) || 35)));
  }
  if (raw.compactWarnTokens != null) {
    base.compactWarnTokens = Math.max(80000, Math.min(500000, Math.round(Number(raw.compactWarnTokens) || 180000)));
  }
  if (typeof raw.inlineAlerts === 'boolean') base.inlineAlerts = raw.inlineAlerts;
  return base;
}

function sanitizeAppearance(raw, prev) {
  const base = { ...DEFAULT_APPEARANCE, ...(prev || {}) };
  if (!raw || typeof raw !== 'object') return base;
  if (['preset', 'gradient', 'image'].includes(raw.bgType)) base.bgType = raw.bgType;
  if (['liquid-blue', 'aurora-mint', 'warm-quartz', 'pure-frost', 'obsidian-cobalt'].includes(raw.presetId)) {
    base.presetId = raw.presetId;
  }
  if (typeof raw.color1 === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color1)) base.color1 = raw.color1;
  if (typeof raw.color2 === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color2)) base.color2 = raw.color2;
  if (typeof raw.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.accentColor)) base.accentColor = raw.accentColor;
  if (['auto', 'light', 'dark'].includes(raw.textTone)) base.textTone = raw.textTone;
  if (raw.glassBlur != null) base.glassBlur = Math.max(4, Math.min(44, Math.round(Number(raw.glassBlur) || 26)));
  if (raw.glassOpacity != null) base.glassOpacity = Math.max(15, Math.min(90, Math.round(Number(raw.glassOpacity) || 52)));
  if (raw.glassBorder != null) base.glassBorder = Math.max(0, Math.min(100, Math.round(Number(raw.glassBorder) || 0)));
  if (raw.bgDim != null) base.bgDim = Math.max(0, Math.min(70, Math.round(Number(raw.bgDim) || 0)));
  if (typeof raw.showRibbons === 'boolean') base.showRibbons = raw.showRibbons;
  if (typeof raw.hasCustomImage === 'boolean') base.hasCustomImage = raw.hasCustomImage;
  return base;
}

function readFxCache() {
  const fp = getFxCachePath();
  try {
    if (fs.existsSync(fp)) {
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
      if (parsed && Number(parsed.vndPerUsd) > 1000) {
        return parsed;
      }
    }
  } catch {
    // Ignore malformed cache.
  }
  return null;
}

async function refreshLiveFxRate({ force = false } = {}) {
  const cached = readFxCache();
  if (!force && cached && cached.fetchedAt) {
    const age = Date.now() - Date.parse(cached.fetchedAt);
    if (Number.isFinite(age) && age < FX_TTL_MS) {
      return cached;
    }
  }
  try {
    const res = await fetch(FX_ENDPOINT, {
      signal: AbortSignal.timeout(4500),
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const rawVnd = Number(data?.rates?.VND);
    if (!Number.isFinite(rawVnd) || rawVnd < 1000) {
      throw new Error('Invalid VND rate in response');
    }
    const entry = {
      vndPerUsd: Math.round(rawVnd),
      vndExact: rawVnd,
      source: 'open.er-api.com',
      updatedUtc: data.time_last_update_utc || null,
      fetchedAt: new Date().toISOString()
    };
    const fp = getFxCachePath();
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    const tmp = `${fp}.tmp.${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(entry, null, 2) + '\n', 'utf8');
    fs.renameSync(tmp, fp);
    return entry;
  } catch {
    return cached || {
      vndPerUsd: DEFAULT_SETTINGS.vndPerUsd,
      source: 'fallback',
      updatedUtc: null,
      fetchedAt: null
    };
  }
}

function consumeOverlayIntentIfPresent(fp, currentRaw) {
  const intentFp = getOverlayIntentPath();
  if (!fs.existsSync(intentFp)) return currentRaw;
  try {
    const intentDoc = readJsonSafe(intentFp, { retries: 2 }).data;
    try { fs.unlinkSync(intentFp); } catch {}
    if (!intentDoc || typeof intentDoc !== 'object') return currentRaw;
    const base = currentRaw && typeof currentRaw === 'object' ? { ...currentRaw } : { settings: {} };
    base.settings = { ...(base.settings || {}) };
    base.settings.pet = sanitizePet(intentDoc, base.settings.pet);
    if (typeof intentDoc.quotaGuardMode === 'string') {
      base.settings.quotaGuard = sanitizeQuotaGuard(
        { mode: intentDoc.quotaGuardMode },
        base.settings.quotaGuard
      );
    }
    base.updatedAtMs = Date.now();
    writeJsonAtomic(fp, base, { keepBackup: true });
    return base;
  } catch {
    return currentRaw;
  }
}

function loadPricingConfig(configPath) {
  const fp = getPricingConfigPath(configPath);
  const models = JSON.parse(JSON.stringify(DEFAULT_MODELS));
  const settings = {
    ...DEFAULT_SETTINGS,
    quotaGuard: { ...DEFAULT_QUOTA_GUARD },
    appearance: { ...DEFAULT_APPEARANCE },
    pet: { ...DEFAULT_PET }
  };

  let raw = readJsonSafe(fp, { retries: 4, useBackup: true }).data;
  if (!configPath) {
    raw = consumeOverlayIntentIfPresent(fp, raw);
  }

  try {
    if (raw && typeof raw === 'object' && raw.settings && typeof raw.settings === 'object') {
      if (raw.settings.subscriptionPlan) {
        const normPlan = normalizePlanId(raw.settings.subscriptionPlan);
        settings.subscriptionPlan = normPlan;
        settings.subscriptionMonthlyUsd = PLAN_PRICES_USD[normPlan] ?? null;
      }
      if (typeof raw.settings.inlineHookBadge === 'boolean') {
        settings.inlineHookBadge = raw.settings.inlineHookBadge;
      }
      if (typeof raw.settings.includeLegacyEstimated === 'boolean') {
        settings.includeLegacyEstimated = raw.settings.includeLegacyEstimated;
      }
      if (raw.settings.quotaGuard && typeof raw.settings.quotaGuard === 'object') {
        settings.quotaGuard = sanitizeQuotaGuard(raw.settings.quotaGuard, DEFAULT_QUOTA_GUARD);
      }
      if (raw.settings.appearance && typeof raw.settings.appearance === 'object') {
        settings.appearance = sanitizeAppearance(raw.settings.appearance, DEFAULT_APPEARANCE);
      }
      if (raw.settings.pet && typeof raw.settings.pet === 'object') {
        settings.pet = sanitizePet(raw.settings.pet, DEFAULT_PET);
      }
    }
  } catch {
    // Fall back to defaults on malformed user file.
  }

  settings.appearance.hasCustomImage = fs.existsSync(getWallpaperPath());
  if (settings.appearance.bgType === 'image' && !settings.appearance.hasCustomImage) {
    settings.appearance.bgType = 'preset';
  }

  // Always apply live cached market USD -> VND rate (read-only, never user-edited).
  const fx = readFxCache();
  if (fx && Number(fx.vndPerUsd) > 1000) {
    settings.vndPerUsd = Math.round(Number(fx.vndPerUsd));
    settings.fxSource = fx.source || 'open.er-api.com';
    settings.fxUpdatedUtc = fx.updatedUtc || null;
    settings.fxFetchedAt = fx.fetchedAt || null;
  }

  return { schemaVersion: SCHEMA_VERSION, models, settings, configPath: fp };
}

function savePricingConfig(update, configPath) {
  const fp = getPricingConfigPath(configPath);
  let existing = { schemaVersion: SCHEMA_VERSION, settings: {} };

  const primary = readJsonSafe(fp, { retries: 5, useBackup: true });
  const loaded = primary.data;
  if (!loaded && primary.exists && !(update && update.resetDefaults)) {
    // Refuse to wipe user's existing subscription plan & appearance if the file is temporarily locked/unreadable.
    return loadPricingConfig(fp);
  }
  if (loaded && typeof loaded === 'object' && loaded.settings && typeof loaded.settings === 'object') {
    existing.settings = { ...loaded.settings };
  }

  const hasCustomImg = fs.existsSync(configPath ? path.join(path.dirname(fp), 'wallpaper.txt') : getWallpaperPath());

  if (update && update.resetDefaults) {
    existing = {
      schemaVersion: SCHEMA_VERSION,
      settings: {
        subscriptionPlan: DEFAULT_SETTINGS.subscriptionPlan,
        inlineHookBadge: DEFAULT_SETTINGS.inlineHookBadge,
        includeLegacyEstimated: DEFAULT_SETTINGS.includeLegacyEstimated,
        quotaGuard: { ...DEFAULT_QUOTA_GUARD },
        appearance: { ...DEFAULT_APPEARANCE, hasCustomImage: hasCustomImg },
        pet: { ...DEFAULT_PET }
      }
    };
  } else if (update && update.settings && typeof update.settings === 'object') {
    const u = update.settings;
    if (u.subscriptionPlan) {
      existing.settings.subscriptionPlan = normalizePlanId(u.subscriptionPlan);
    }
    if (typeof u.inlineHookBadge === 'boolean') {
      existing.settings.inlineHookBadge = u.inlineHookBadge;
    }
    if (typeof u.includeLegacyEstimated === 'boolean') {
      existing.settings.includeLegacyEstimated = u.includeLegacyEstimated;
    }
    if (u.quotaGuard && typeof u.quotaGuard === 'object') {
      existing.settings.quotaGuard = sanitizeQuotaGuard(u.quotaGuard, existing.settings.quotaGuard);
    }
    if (u.appearance && typeof u.appearance === 'object') {
      existing.settings.appearance = sanitizeAppearance(u.appearance, existing.settings.appearance);
    }
    if (u.pet && typeof u.pet === 'object') {
      existing.settings.pet = sanitizePet(u.pet, existing.settings.pet);
    }
  }

  if (existing.settings.appearance && typeof existing.settings.appearance === 'object') {
    existing.settings.appearance.hasCustomImage = hasCustomImg;
    if (existing.settings.appearance.bgType === 'image' && !hasCustomImg) {
      existing.settings.appearance.bgType = 'preset';
    }
  }

  delete existing.settings.vndPerUsd;
  delete existing.settings.subscriptionMonthlyUsd;
  existing.updatedAtMs = Date.now();

  writeJsonAtomic(fp, existing, { keepBackup: !(update && update.resetDefaults) });
  if (!configPath) {
    try {
      const pp = resolveDataFile('phase.json');
      const curPhase = readJsonSafe(pp, { retries: 1 }).data || {};
      writeJsonAtomic(
        pp,
        { ...(typeof curPhase === 'object' ? curPhase : {}), pricingUpdatedAtMs: existing.updatedAtMs },
        { keepBackup: false }
      );
    } catch {}
  }
  return loadPricingConfig(fp);
}

/**
 * Normalize a raw Antigravity transcript model identifier (e.g.
 * "gemini-4-neon-xhigh", "gemini-4-hydrogen-tiered-high",
 * "claude-opus-4-6-thinking", "claude-sonnet-5-5-medium")
 * to its canonical model entry + extracted effort/variant label.
 */
function resolveModel(rawModel, catalog) {
  const models = (catalog && catalog.models) || DEFAULT_MODELS;
  if (!rawModel || typeof rawModel !== 'string') {
    return {
      raw: rawModel || 'unknown',
      canonicalId: 'unknown',
      effort: null,
      pricing: null,
      matched: false
    };
  }

  const trimmed = rawModel.trim();
  const lower = trimmed.toLowerCase();

  // Direct exact key match first (supports custom overrides for exact variants too).
  if (models[lower]) {
    return {
      raw: trimmed,
      canonicalId: lower,
      effort: extractEffort(lower),
      pricing: models[lower],
      matched: true
    };
  }
  if (models[trimmed]) {
    return {
      raw: trimmed,
      canonicalId: trimmed,
      effort: extractEffort(lower),
      pricing: models[trimmed],
      matched: true
    };
  }

  const effort = extractEffort(lower);
  const stripped = stripVariantSuffixes(lower);

  if (models[stripped]) {
    return {
      raw: trimmed,
      canonicalId: stripped,
      effort,
      pricing: models[stripped],
      matched: true
    };
  }

  // Check aliases & prefix matches (longest match wins).
  let best = null;
  let bestLen = -1;
  for (const [id, spec] of Object.entries(models)) {
    const candidates = [id.toLowerCase(), ...(spec.aliases || []).map((a) => String(a).toLowerCase())];
    for (const cand of candidates) {
      if (stripped === cand || lower === cand) {
        return { raw: trimmed, canonicalId: id, effort, pricing: spec, matched: true };
      }
      if ((stripped.startsWith(cand + '-') || stripped.startsWith(cand + '.') || lower.startsWith(cand + '-')) && cand.length > bestLen) {
        best = { raw: trimmed, canonicalId: id, effort, pricing: spec, matched: true };
        bestLen = cand.length;
      }
    }
  }
  if (best) return best;

  // Family-level resilient fallback for newly launched model variants (never silently price at $0 unless placeholder/unknown!)
  if (!lower.startsWith('model_placeholder_') && lower !== 'unknown') {
    let fallbackKey = null;
    if (lower.includes('gemini-4') && lower.includes('hydrogen')) fallbackKey = 'gemini-4-hydrogen';
    else if (lower.includes('gemini-4') && (lower.includes('carbon') || lower.includes('argon') || lower.includes('pro') || lower.includes('ultra'))) fallbackKey = 'gemini-4-carbon';
    else if (lower.includes('gemini-4')) fallbackKey = 'gemini-4-neon';
    else if (lower.includes('gemini-3') && lower.includes('pro')) fallbackKey = 'gemini-3.1-pro';
    else if (lower.includes('gemini-3')) fallbackKey = 'gemini-3.8-flash';
    else if (lower.includes('gemini-2')) fallbackKey = lower.includes('pro') ? 'gemini-2.5-pro' : 'gemini-2.5-flash';
    else if (lower.includes('claude') && lower.includes('opus')) fallbackKey = 'claude-opus-5-5';
    else if (lower.includes('claude') && lower.includes('haiku')) fallbackKey = 'claude-haiku-4-5';
    else if (lower.includes('claude')) fallbackKey = 'claude-sonnet-5-5';

    if (fallbackKey && models[fallbackKey]) {
      return {
        raw: trimmed,
        canonicalId: fallbackKey,
        effort,
        pricing: models[fallbackKey],
        matched: true,
        inferredFamily: true
      };
    }
  }

  // Placeholder / unknown models (e.g. MODEL_PLACEHOLDER_M530)
  return {
    raw: trimmed,
    canonicalId: lower.startsWith('model_placeholder_') ? trimmed : 'unknown',
    effort,
    pricing: null,
    matched: false
  };
}

function extractEffort(lower) {
  const m = lower.match(/(?:^|[-_])(xhigh|high|medium|low|max|minimal|thinking)$/);
  return m ? m[1] : null;
}

function stripVariantSuffixes(lower) {
  let s = lower;
  // Strip repeated Antigravity suffixes like -tiered-xhigh, -thinking, -preview, -latest, -high
  const suffixRe = /(?:[-_](?:xhigh|high|medium|low|max|minimal|tiered|thinking|preview|latest|exp|maas))+$/;
  s = s.replace(suffixRe, '');
  // Normalize dot/dash minor versions for claude (e.g. claude-sonnet-5.5 -> claude-sonnet-5-5)
  s = s.replace(/^(claude-(?:sonnet|opus|haiku)-)(\d+)\.(\d+)$/, '$1$2-$3');
  return s;
}

/**
 * Calculate USD & VND cost for a single invocation / token tuple.
 * inputTokens = fresh/uncached input tokens
 * cacheReadTokens = cached input read tokens
 * outputTokens = output + thinking tokens
 */
function calculateStepCost({
  model,
  inputTokens = 0,
  cacheReadTokens = 0,
  outputTokens = 0,
  forceLongContext = null,
  catalog = null
}) {
  const cfg = catalog || loadPricingConfig();
  const resolved = resolveModel(model, cfg);
  const inTok = Math.max(0, Number(inputTokens) || 0);
  const cacheTok = Math.max(0, Number(cacheReadTokens) || 0);
  const outTok = Math.max(0, Number(outputTokens) || 0);
  const totalContextTokens = inTok + cacheTok;
  const totalTokens = totalContextTokens + outTok;

  const p = resolved.pricing;
  if (!p) {
    const rawStr = String(resolved.raw || '').trim();
    const phMatch = rawStr.match(/^MODEL_PLACEHOLDER_([A-Za-z0-9_-]+)$/i);
    const cleanLabel = phMatch
      ? `Antigravity Preview (${phMatch[1].toUpperCase()})`
      : (!rawStr || rawStr.toLowerCase() === 'unknown' ? 'Unmapped Model' : rawStr);
    return {
      model: resolved.raw,
      canonicalId: resolved.canonicalId,
      displayName: cleanLabel,
      effort: resolved.effort,
      matched: false,
      inferredFamily: false,
      longContextTierApplied: false,
      inputTokens: inTok,
      cacheReadTokens: cacheTok,
      outputTokens: outTok,
      totalContextTokens,
      totalTokens,
      rates: null,
      inputCostUsd: 0,
      cacheReadCostUsd: 0,
      outputCostUsd: 0,
      totalCostUsd: 0,
      cacheSavingsUsd: 0,
      totalCostVnd: 0
    };
  }

  const useLong = Boolean(
    p.longContextThreshold &&
    p.longContextInputPer1M != null &&
    (typeof forceLongContext === 'boolean' ? forceLongContext : totalContextTokens > p.longContextThreshold)
  );

  const inRate = useLong ? Number(p.longContextInputPer1M) : Number(p.inputPer1M);
  const cacheRate = useLong
    ? Number(p.longContextCacheReadPer1M != null ? p.longContextCacheReadPer1M : inRate * 0.1)
    : Number(p.cacheReadPer1M != null ? p.cacheReadPer1M : inRate * 0.1);
  const outRate = useLong
    ? Number(p.longContextOutputPer1M != null ? p.longContextOutputPer1M : p.outputPer1M)
    : Number(p.outputPer1M);

  const inputCostUsd = (inTok * inRate) / 1e6;
  const cacheReadCostUsd = (cacheTok * cacheRate) / 1e6;
  const outputCostUsd = (outTok * outRate) / 1e6;
  const totalCostUsd = inputCostUsd + cacheReadCostUsd + outputCostUsd;
  const cacheSavingsUsd = (cacheTok * Math.max(0, inRate - cacheRate)) / 1e6;
  const vndRate = Number(cfg.settings?.vndPerUsd) || DEFAULT_SETTINGS.vndPerUsd;

  return {
    model: resolved.raw,
    canonicalId: resolved.canonicalId,
    displayName: p.displayName || resolved.canonicalId,
    provider: p.provider || 'Unknown',
    family: p.family || 'Other',
    effort: resolved.effort,
    matched: true,
    inferredFamily: Boolean(resolved.inferredFamily),
    longContextTierApplied: useLong,
    inputTokens: inTok,
    cacheReadTokens: cacheTok,
    outputTokens: outTok,
    totalContextTokens,
    totalTokens,
    rates: {
      inputPer1M: inRate,
      cacheReadPer1M: cacheRate,
      outputPer1M: outRate
    },
    inputCostUsd,
    cacheReadCostUsd,
    outputCostUsd,
    totalCostUsd,
    cacheSavingsUsd,
    totalCostVnd: totalCostUsd * vndRate
  };
}

/**
 * Multi-script calibrated token estimator for raw prompts / source files / legacy transcripts.
 * Handles ASCII/code (~3.7 chars/tok), Vietnamese/Latin-extended (~2.3 chars/tok), CJK (~1.4 chars/tok).
 */
function estimateTokensFromText(text) {
  if (!text || typeof text !== 'string') return 0;
  let ascii = 0;
  let latinExt = 0;
  let cjk = 0;
  let symbols = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) {
      if ((code >= 0x30 && code <= 0x39) || (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a) || code === 0x20) {
        ascii++;
      } else {
        symbols++;
      }
    } else if ((code >= 0x00c0 && code <= 0x024f) || (code >= 0x1e00 && code <= 0x1eff)) {
      latinExt++;
    } else if (code >= 0x3000 && code <= 0x9fff) {
      cjk++;
    } else {
      latinExt++;
    }
  }
  return Math.max(1, Math.ceil(ascii / 3.8 + symbols / 2.2 + latinExt / 2.2 + cjk / 1.4));
}

/**
 * Compare cost for a given token workload across ALL models in the catalog.
 */
function compareModels({
  inputTokens = 0,
  cacheReadTokens = 0,
  outputTokens = 0,
  inputText = null,
  outputText = null,
  baselineModel = 'gemini-4-neon',
  catalog = null
}) {
  const cfg = catalog || loadPricingConfig();
  const effIn = inputText ? estimateTokensFromText(inputText) : Math.max(0, Number(inputTokens) || 0);
  const effCache = Math.max(0, Number(cacheReadTokens) || 0);
  const effOut = outputText ? estimateTokensFromText(outputText) : Math.max(0, Number(outputTokens) || 0);

  const rows = Object.values(cfg.models).map((spec) =>
    calculateStepCost({
      model: spec.id,
      inputTokens: effIn,
      cacheReadTokens: effCache,
      outputTokens: effOut,
      catalog: cfg
    })
  );

  rows.sort((a, b) => a.totalCostUsd - b.totalCostUsd);

  const base = rows.find((r) => r.canonicalId === resolveModel(baselineModel, cfg).canonicalId) || rows[0];
  const baseUsd = base ? base.totalCostUsd : 0;

  return {
    workload: {
      inputTokens: effIn,
      cacheReadTokens: effCache,
      outputTokens: effOut,
      totalContextTokens: effIn + effCache,
      totalTokens: effIn + effCache + effOut,
      estimatedFromText: Boolean(inputText || outputText)
    },
    baselineModel: base ? base.canonicalId : null,
    vndPerUsd: cfg.settings.vndPerUsd,
    models: rows.map((r) => ({
      ...r,
      vsBaselineRatio: baseUsd > 0 ? r.totalCostUsd / baseUsd : 1,
      vsBaselineDiffUsd: r.totalCostUsd - baseUsd
    }))
  };
}

function formatUsd(usd) {
  const v = Number(usd) || 0;
  if (v === 0) return '$0.00';
  if (v < 0.0001) return '<$0.0001';
  if (v < 0.01) return `$${v.toFixed(4)}`;
  if (v < 10) return `$${v.toFixed(3)}`;
  return `$${v.toFixed(2)}`;
}

function formatVnd(vnd) {
  const v = Math.round(Number(vnd) || 0);
  return `${v.toLocaleString('en-US')}₫`;
}

function formatTokens(n) {
  const v = Number(n) || 0;
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return String(Math.round(v));
}

module.exports = {
  DEFAULT_MODELS,
  DEFAULT_APPEARANCE,
  DEFAULT_PET,
  DEFAULT_QUOTA_GUARD,
  VALID_QUOTA_GUARD_MODES,
  VALID_PET_SKINS,
  VALID_PET_ACCESSORIES,
  VALID_PET_FX_STYLES,
  VALID_PET_BUBBLE_THEMES,
  VALID_PET_AURA_STYLES,
  CUSTOM_BOT_ID_RE,
  VALID_PLAN_IDS,
  DEFAULT_SETTINGS,
  PLAN_PRICES_USD,
  normalizePlanId,
  sanitizeQuotaGuard,
  sanitizePet,
  getConfigDir,
  getPricingConfigPath,
  getLiveStatePath,
  getPhaseStatePath,
  getOverlayIntentPath,
  getFxCachePath,
  getWorkspaceMapPath,
  getWallpaperPath,
  loadWallpaper,
  saveWallpaper,
  readFxCache,
  refreshLiveFxRate,
  loadPricingConfig,
  savePricingConfig,
  resolveModel,
  calculateStepCost,
  estimateTokensFromText,
  compareModels,
  formatUsd,
  formatVnd,
  formatTokens
};
