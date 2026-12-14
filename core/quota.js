'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const {
  getGeminiRoot,
  getPluginDataDir,
  resolveDataFile,
  readJsonSafe,
  writeJsonAtomic
} = require('./storage');
const {
  loadPricingConfig,
  calculateStepCost,
  normalizePlanId,
  getLiveStatePath
} = require('./pricing');
const {
  listTranscriptFiles,
  parseTranscriptRaw,
  getUsageSummary,
  loadRegisteredProjects,
  loadWorkspaceMap
} = require('./scanner');
const {
  isAgyFastActive,
  listWorkspaceCandidateFiles
} = require('./autopilot');

/**
 * Official Google Antigravity subscription tiers (https://antigravity.google/pricing & /docs/plans).
 * Zero invented USD quota caps: server-side % comes strictly from `agy -p /usage --output-format json`
 * (or explicit user-recorded calibration if set).
 */
const PLAN_PROFILES = {
  free: {
    id: 'free',
    label: 'Individual (Free)',
    has5hWindow: false,
    hasWeeklyWindow: true,
    hasOverageCredits: false,
    recommendedPrimary: 'gemini-4-hydrogen',
    recommendedHeavy: 'gemini-4-hydrogen',
    summaryVi: 'Hạn mức cơ bản làm mới mỗi tuần · Bao gồm Gemini 4 Hydrogen',
    summaryEn: 'Baseline quota refreshed weekly · Includes Gemini 4 Hydrogen'
  },
  plus: {
    id: 'plus',
    label: 'Google AI Plus',
    has5hWindow: false,
    hasWeeklyWindow: true,
    hasOverageCredits: false,
    recommendedPrimary: 'gemini-4-hydrogen',
    recommendedHeavy: 'gemini-4-hydrogen',
    summaryVi: 'Làm mới theo tuần · Bao gồm Gemini 4 Hydrogen',
    summaryEn: 'Weekly refreshed quota · Includes Gemini 4 Hydrogen'
  },
  pro: {
    id: 'pro',
    label: 'Google AI Pro',
    has5hWindow: true,
    hasWeeklyWindow: true,
    hasOverageCredits: true,
    recommendedPrimary: 'gemini-4-hydrogen',
    recommendedHeavy: 'gemini-4-neon',
    summaryVi: 'Làm mới mỗi 5 giờ + giới hạn tuần · Hỗ trợ Gemini 4 Neon/Carbon & Claude 5.5',
    summaryEn: 'Refreshed every 5 hours + weekly limit · Gemini 4 Neon/Carbon & Claude 5.5'
  },
  ultra: {
    id: 'ultra',
    label: 'Google AI Ultra',
    has5hWindow: true,
    hasWeeklyWindow: true,
    hasOverageCredits: true,
    recommendedPrimary: 'gemini-4-neon',
    recommendedHeavy: 'gemini-4-carbon',
    summaryVi: 'Hạn mức cao nhất làm mới mỗi 5 giờ + giới hạn tuần tối đa · Đầy đủ Gemini 4 & Claude 5.5',
    summaryEn: 'Highest 5-hour refreshed quota + maximum weekly limits · Full Gemini 4 & Claude 5.5'
  },
  enterprise: {
    id: 'enterprise',
    label: 'Gemini Enterprise',
    has5hWindow: true,
    hasWeeklyWindow: true,
    hasOverageCredits: true,
    recommendedPrimary: 'gemini-4-neon',
    recommendedHeavy: 'gemini-4-carbon',
    summaryVi: 'Hạn mức doanh nghiệp qua Google Cloud / Gemini Enterprise',
    summaryEn: 'Organization seat or Pay-as-you-go via Google Cloud'
  },
  api: {
    id: 'api',
    label: 'Direct Gemini API',
    has5hWindow: false,
    hasWeeklyWindow: true,
    hasOverageCredits: false,
    recommendedPrimary: 'gemini-4-hydrogen',
    recommendedHeavy: 'gemini-4-neon',
    summaryVi: 'Tính phí trực tiếp theo token qua GEMINI_API_KEY',
    summaryEn: 'Direct per-token consumption via GEMINI_API_KEY'
  }
};

const HEAVY_MODELS = new Set([
  'gemini-4-carbon',
  'gemini-4-argon',
  'claude-opus-5-5',
  'claude-opus-4-6'
]);

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const AG_USAGE_TTL_MS = 45 * 1000;
const AG_CREDITS_TTL_MS = 5 * 60 * 1000;
const AG_MODELS_TTL_MS = 6 * 60 * 60 * 1000;
const CIRCUIT_BREAKER_COOLDOWN_MS = 5 * 60 * 1000;

let _circuitState = {
  consecutiveFailures: 0,
  cooldownUntilMs: 0,
  lastError: null
};

function getQuotaStatePath(customPath) {
  if (customPath) return customPath;
  return resolveDataFile('quota.json');
}

function getLiveUsageCachePath() {
  return resolveDataFile('ag-usage.json');
}

function getLiveUsageLockPath() {
  return resolveDataFile('ag-usage.lock');
}

function loadQuotaState(customPath) {
  const fp = getQuotaStatePath(customPath);
  const parsed = readJsonSafe(fp, { retries: 3 }).data;
  if (parsed && typeof parsed === 'object') {
    return {
      calibrations: parsed.calibrations && typeof parsed.calibrations === 'object' ? parsed.calibrations : {},
      projectBudgets: parsed.projectBudgets && typeof parsed.projectBudgets === 'object' ? parsed.projectBudgets : {}
    };
  }
  return { calibrations: {}, projectBudgets: {} };
}

function saveQuotaState(state, customPath) {
  const fp = getQuotaStatePath(customPath);
  writeJsonAtomic(fp, state, { keepBackup: true });
  return state;
}

function severityForPct(pct) {
  if (pct == null || !Number.isFinite(pct)) return 'ok';
  if (pct >= 100) return 'exceeded';
  if (pct >= 85) return 'critical';
  if (pct >= 70) return 'warning';
  return 'ok';
}

function readHostAntigravityFlags(geminiHome) {
  const root = getGeminiRoot(geminiHome);
  const out = {
    useAiCredits: null,
    hasGcpConfig: false,
    modelProvider: null
  };
  try {
    const appCfg = readJsonSafe(path.join(root, 'config', 'config.json'), { retries: 1 }).data;
    if (appCfg?.userSettings && typeof appCfg.userSettings.useAiCredits === 'boolean') {
      out.useAiCredits = appCfg.userSettings.useAiCredits;
    }
  } catch {}
  try {
    const cliCfg = readJsonSafe(path.join(root, 'antigravity-cli', 'settings.json'), { retries: 1 }).data;
    if (cliCfg && typeof cliCfg === 'object') {
      if (out.useAiCredits === null && typeof cliCfg.useG1Credits === 'boolean') {
        out.useAiCredits = cliCfg.useG1Credits;
      }
      if (cliCfg.gcp && typeof cliCfg.gcp === 'object' && Object.keys(cliCfg.gcp).length > 0) {
        out.hasGcpConfig = true;
      }
      if (typeof cliCfg.modelProvider === 'string' && cliCfg.modelProvider) {
        out.modelProvider = cliCfg.modelProvider;
      }
    }
  } catch {}
  return out;
}

let _cachedAgyBin = undefined;
function findAgyExecutable() {
  if (_cachedAgyBin !== undefined) return _cachedAgyBin;
  const isWin = process.platform === 'win32';
  const exeName = isWin ? 'agy.exe' : 'agy';
  const home = os.homedir();
  const localApp = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');

  const candidates = [];
  const pathEnv = process.env.PATH || process.env.Path || '';
  for (const dir of pathEnv.split(path.delimiter)) {
    if (dir && dir.trim()) candidates.push(path.join(dir.trim(), exeName));
  }
  if (isWin) {
    candidates.push(
      path.join(localApp, 'agy', 'bin', 'agy.exe'),
      path.join(localApp, 'Programs', 'Antigravity', 'bin', 'agy.exe'),
      path.join(home, '.gemini', 'bin', 'agy.exe'),
      path.join(home, '.gemini', 'antigravity-cli', 'bin', 'agy.exe'),
      path.join(home, '.gemini', 'antigravity', 'bin', 'agy.exe')
    );
  } else {
    candidates.push(
      path.join(home, '.gemini', 'bin', 'agy'),
      path.join(home, '.local', 'bin', 'agy'),
      '/usr/local/bin/agy',
      '/opt/homebrew/bin/agy'
    );
  }

  for (const fp of candidates) {
    try {
      if (fp && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
        _cachedAgyBin = fp;
        return fp;
      }
    } catch {}
  }
  _cachedAgyBin = null;
  return null;
}

function execFilePromise(bin, args, timeoutMs = 9000) {
  return new Promise((resolve, reject) => {
    execFile(
      bin,
      args,
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 2 * 1024 * 1024, encoding: 'utf8' },
      (err, stdout) => {
        if (err) return reject(err);
        resolve(stdout || '');
      }
    );
  });
}

function normalizeResetIso(rawReset) {
  if (!rawReset || typeof rawReset !== 'string') return null;
  const ms = Date.parse(rawReset);
  if (!Number.isFinite(ms) || ms <= Date.UTC(2005, 0, 1)) return null;
  return new Date(ms).toISOString();
}

function parseAgyUsageOutput(rawStdout) {
  if (!rawStdout || typeof rawStdout !== 'string') return null;
  const trimmed = rawStdout.trim();
  if (!trimmed) return null;

  let parsedJson = null;
  const firstBrace = trimmed.indexOf('{');
  if (firstBrace >= 0) {
    try {
      parsedJson = JSON.parse(trimmed.slice(firstBrace));
    } catch {
      parsedJson = null;
    }
  }

  const groupsOut = [];
  const rawGroups = parsedJson?.command?.data?.groups;
  if (Array.isArray(rawGroups) && rawGroups.length > 0) {
    for (const g of rawGroups) {
      const name = String(g?.name || 'Models').trim();
      const lowName = name.toLowerCase();
      const groupId = lowName.includes('gemini')
        ? 'gemini'
        : (lowName.includes('claude') || lowName.includes('gpt') ? 'claude_gpt' : lowName.replace(/[^a-z0-9]+/g, '_'));
      let fiveHour = null;
      let weekly = null;
      for (const b of Array.isArray(g?.buckets) ? g.buckets : []) {
        const frac = Number(b?.remaining_fraction);
        if (!Number.isFinite(frac)) continue;
        const remPct = Math.max(0, Math.min(100, frac * 100));
        const usedPct = Math.max(0, Math.min(100, 100 - remPct));
        const bucketObj = {
          id: b.id || '',
          name: b.name || '',
          description: b.description || null,
          remainingFraction: frac,
          remainingPct: Number(remPct.toFixed(2)),
          usedPct: Number(usedPct.toFixed(2)),
          resetAt: normalizeResetIso(b.reset_time)
        };
        const win = String(b.window || b.id || b.name || '').toLowerCase();
        if (win.includes('5h') || win.includes('five')) fiveHour = bucketObj;
        else if (win.includes('week')) weekly = bucketObj;
      }
      groupsOut.push({
        id: groupId,
        name,
        description: g.description || null,
        fiveHour,
        weekly
      });
    }
  } else {
    const byName = new Map();
    const tsvText = parsedJson?.response || trimmed;
    for (const line of String(tsvText).split(/\r?\n/)) {
      const parts = line.split('\t').map((s) => s.trim());
      if (parts.length < 3) continue;
      const [gName, winLabel, pctStr, resetStr] = parts;
      const m = pctStr.match(/(\d+(?:\.\d+)?)\s*%/);
      if (!m) continue;
      const remPct = Math.max(0, Math.min(100, Number(m[1])));
      const usedPct = Math.max(0, Math.min(100, 100 - remPct));
      if (!byName.has(gName)) {
        const low = gName.toLowerCase();
        byName.set(gName, {
          id: low.includes('gemini') ? 'gemini' : (low.includes('claude') || low.includes('gpt') ? 'claude_gpt' : low.replace(/[^a-z0-9]+/g, '_')),
          name: gName,
          description: null,
          fiveHour: null,
          weekly: null
        });
      }
      const bucketObj = {
        id: '',
        name: winLabel,
        description: null,
        remainingFraction: remPct / 100,
        remainingPct: Number(remPct.toFixed(2)),
        usedPct: Number(usedPct.toFixed(2)),
        resetAt: normalizeResetIso(resetStr)
      };
      const lowWin = winLabel.toLowerCase();
      if (lowWin.includes('five') || lowWin.includes('5h') || lowWin.includes('5 hour')) byName.get(gName).fiveHour = bucketObj;
      else if (lowWin.includes('week')) byName.get(gName).weekly = bucketObj;
    }
    groupsOut.push(...byName.values());
  }

  if (groupsOut.length === 0) return null;
  return {
    description: parsedJson?.command?.data?.description || null,
    groups: groupsOut
  };
}

function parseAgyModelsOutput(rawStdout) {
  if (!rawStdout || typeof rawStdout !== 'string') return [];
  const models = [];
  for (const line of rawStdout.split(/\r?\n/)) {
    const parts = line.split('\t').map((s) => s.trim());
    if (parts.length >= 2 && /^[a-z0-9._-]+$/i.test(parts[0])) {
      models.push({ id: parts[0], label: parts[1] });
    }
  }
  return models;
}

function readCachedAntigravityUsage() {
  const parsed = readJsonSafe(getLiveUsageCachePath(), { retries: 2 }).data;
  if (parsed && parsed.available && Array.isArray(parsed.groups) && parsed.groups.length > 0) {
    return parsed;
  }
  return null;
}

function syncLiveJsonQuotaBlock(liveUsageDoc) {
  try {
    const lp = getLiveStatePath();
    if (!fs.existsSync(lp) || !liveUsageDoc?.available) return;
    const cur = readJsonSafe(lp, { retries: 2 }).data;
    if (!cur || typeof cur !== 'object') return;
    const activeModel = String(cur.modelName || '').toLowerCase();
    const wantClaude = activeModel.includes('claude') || activeModel.includes('gpt');
    const grp =
      liveUsageDoc.groups.find((g) => g.id === (wantClaude ? 'claude_gpt' : 'gemini')) ||
      liveUsageDoc.groups.find((g) => g.id === 'gemini') ||
      liveUsageDoc.groups[0];
    if (!grp) return;

    const rem5 = grp.fiveHour ? grp.fiveHour.remainingPct : null;
    const pct5 = grp.fiveHour ? grp.fiveHour.usedPct : null;
    const rem7 = grp.weekly ? grp.weekly.remainingPct : null;
    const pct7 = grp.weekly ? grp.weekly.usedPct : null;
    const remVals = [rem5, rem7].filter((v) => v != null && Number.isFinite(v));
    const minRem = remVals.length ? Math.min(...remVals) : null;
    const low30 = minRem != null && minRem <= 30;
    const resetMs = grp.fiveHour?.resetAt ? Date.parse(grp.fiveHour.resetAt) : null;
    const nextRelMin = resetMs && resetMs > Date.now() ? Math.max(1, Math.ceil((resetMs - Date.now()) / 60000)) : null;

    const sev5 = severityForPct(pct5);
    const sev7 = severityForPct(pct7);
    const rank = { ok: 0, warning: 1, critical: 2, exceeded: 3 };
    cur.quota = {
      ...(cur.quota || {}),
      quotaSource: 'antigravity_live',
      activeGroupId: grp.id,
      activeGroupName: grp.name,
      overallStatus: rank[sev5] >= rank[sev7] ? sev5 : sev7,
      pct5h: pct5,
      pct7d: pct7,
      rem5hPct: rem5,
      rem7dPct: rem7,
      minRemainingPct: minRem,
      isLowQuota30: low30,
      nextReleaseInMinutes: nextRelMin,
      remainingCredits: liveUsageDoc.remainingCredits ?? cur.quota?.remainingCredits ?? null,
      groups: liveUsageDoc.groups
    };
    writeJsonAtomic(lp, cur, { keepBackup: false });
  } catch {
    // non-fatal
  }
}

async function refreshLiveAntigravityUsage({ force = false, ttlMs = AG_USAGE_TTL_MS, includeCredits = false } = {}) {
  const now = Date.now();
  const existing = readCachedAntigravityUsage();
  if (!force && existing && existing.fetchedAtMs && (now - existing.fetchedAtMs) < ttlMs) {
    return existing;
  }

  // Circuit breaker: back off for 5 minutes after 2 consecutive CLI failures/timeouts (unless manual force=true)
  if (!force && _circuitState.cooldownUntilMs > now) {
    return existing ? { ...existing, stale: true, lastError: _circuitState.lastError } : null;
  }

  const agyBin = findAgyExecutable();
  if (!agyBin) return existing ? { ...existing, stale: true } : null;

  const lockFp = getLiveUsageLockPath();
  try {
    if (!force && fs.existsSync(lockFp)) {
      const lst = fs.statSync(lockFp);
      if ((now - lst.mtimeMs) < 12000) {
        return existing || null;
      }
    }
    fs.mkdirSync(path.dirname(lockFp), { recursive: true });
    fs.writeFileSync(lockFp, String(process.pid), 'utf8');
  } catch {}

  try {
    const needCredits = Boolean(includeCredits || force || !existing?.creditsFetchedAtMs || (now - existing.creditsFetchedAtMs) > AG_CREDITS_TTL_MS);
    const needModels = Boolean(!existing?.modelsFetchedAtMs || (now - existing.modelsFetchedAtMs) > AG_MODELS_TTL_MS);

    // Launch /usage, /credits, and `agy models` in PARALLEL so cold first-install finishes in ~2s instead of ~7s!
    const usagePromise = execFilePromise(agyBin, ['-p', '/usage', '--output-format', 'json', '--print-timeout', '8s'], 9500);
    const creditsPromise = needCredits
      ? execFilePromise(agyBin, ['-p', '/credits', '--output-format', 'json', '--print-timeout', '6s'], 7000).catch(() => '')
      : Promise.resolve('');
    const modelsPromise = needModels
      ? execFilePromise(agyBin, ['models'], 6000).catch(() => '')
      : Promise.resolve('');

    const rawUsage = await usagePromise;
    const parsedUsage = parseAgyUsageOutput(rawUsage);
    if (!parsedUsage) throw new Error('Empty or unrecognized /usage output');

    // Reset circuit breaker on clean success
    _circuitState = { consecutiveFailures: 0, cooldownUntilMs: 0, lastError: null };

    let remainingCredits = existing?.remainingCredits ?? null;
    let creditsFetchedAtMs = existing?.creditsFetchedAtMs ?? 0;
    let availableModels = existing?.availableModels || [];
    let modelsFetchedAtMs = existing?.modelsFetchedAtMs || 0;

    // Persist live /usage immediately so first-open dashboard gets live % even if /credits or models take longer
    const baseDoc = {
      available: true,
      stale: false,
      source: 'antigravity_live',
      fetchedAt: new Date().toISOString(),
      fetchedAtMs: Date.now(),
      remainingCredits,
      creditsFetchedAtMs,
      availableModels,
      modelsFetchedAtMs,
      description: parsedUsage.description,
      groups: parsedUsage.groups
    };
    writeJsonAtomic(getLiveUsageCachePath(), baseDoc, { keepBackup: false });
    syncLiveJsonQuotaBlock(baseDoc);

    const [rawCred, rawModels] = await Promise.all([creditsPromise, modelsPromise]);
    let enriched = false;
    if (needCredits && rawCred) {
      try {
        const brace = rawCred.indexOf('{');
        if (brace >= 0) {
          const cj = JSON.parse(rawCred.slice(brace));
          if (cj?.command?.data?.remaining_credits != null) {
            remainingCredits = Number(cj.command.data.remaining_credits) || 0;
            creditsFetchedAtMs = Date.now();
            enriched = true;
          }
        }
      } catch {}
    }
    if (needModels && rawModels) {
      try {
        const parsedModels = parseAgyModelsOutput(rawModels);
        if (parsedModels.length > 0) {
          availableModels = parsedModels;
          modelsFetchedAtMs = Date.now();
          enriched = true;
        }
      } catch {}
    }

    const doc = enriched
      ? {
          ...baseDoc,
          fetchedAt: new Date().toISOString(),
          fetchedAtMs: Date.now(),
          remainingCredits,
          creditsFetchedAtMs,
          availableModels,
          modelsFetchedAtMs
        }
      : baseDoc;

    if (enriched) {
      writeJsonAtomic(getLiveUsageCachePath(), doc, { keepBackup: false });
      syncLiveJsonQuotaBlock(doc);
    }
    return doc;
  } catch (err) {
    _circuitState.consecutiveFailures += 1;
    _circuitState.lastError = err?.message || String(err);
    if (_circuitState.consecutiveFailures >= 2) {
      _circuitState.cooldownUntilMs = Date.now() + CIRCUIT_BREAKER_COOLDOWN_MS;
    }
    return existing ? { ...existing, stale: true, lastError: _circuitState.lastError } : null;
  } finally {
    try { if (fs.existsSync(lockFp)) fs.unlinkSync(lockFp); } catch {}
  }
}

function triggerBackgroundUsageRefresh({ force = false } = {}) {
  const now = Date.now();
  if (!force && _circuitState.cooldownUntilMs > now) return false;
  const existing = readCachedAntigravityUsage();
  if (!force && existing && existing.fetchedAtMs && (now - existing.fetchedAtMs) < AG_USAGE_TTL_MS) {
    return false;
  }
  const lockFp = getLiveUsageLockPath();
  try {
    if (fs.existsSync(lockFp) && (now - fs.statSync(lockFp).mtimeMs) < 12000) return false;
  } catch {}
  if (!findAgyExecutable()) return false;
  refreshLiveAntigravityUsage({ force }).catch(() => {});
  return true;
}

/**
 * Infer real account tier capabilities from live Antigravity buckets, `agy models`, and host settings
 * when no explicit plan override was chosen, or validate whether 5h window actually exists on the account.
 */
function resolveAccountPlanProfile(requestedPlanRaw, liveUsage, hostFlags, userExplicitlySavedPlan) {
  if (requestedPlanRaw) {
    const norm = normalizePlanId(requestedPlanRaw);
    return PLAN_PROFILES[norm] || PLAN_PROFILES.pro;
  }

  if (hostFlags?.modelProvider === 'gemini') return PLAN_PROFILES.api;
  if (hostFlags?.hasGcpConfig) return PLAN_PROFILES.enterprise;

  if (liveUsage?.available) {
    const modelIds = (liveUsage.availableModels || []).map((m) => m.id.toLowerCase());
    const hasEnterpriseModel = modelIds.some((id) => id.includes('gemini-3.8') || id.includes('gemini-3.7') || id.includes('gemini-3.1'));
    if (hasEnterpriseModel) return PLAN_PROFILES.enterprise;

    const gemGrp = liveUsage.groups.find((g) => g.id === 'gemini') || liveUsage.groups[0];
    if (gemGrp && !gemGrp.fiveHour && gemGrp.weekly) {
      return userExplicitlySavedPlan === 'plus' ? PLAN_PROFILES.plus : PLAN_PROFILES.free;
    }
  }

  const savedNorm = normalizePlanId(userExplicitlySavedPlan || 'pro');
  return PLAN_PROFILES[savedNorm] || PLAN_PROFILES.pro;
}

function getEffectiveCalibrations(planId, quotaState) {
  const cal = quotaState?.calibrations?.[planId] || {};
  const limit5hUsd = Number(cal.fiveHourUsd) > 0 ? Number(cal.fiveHourUsd) : null;
  const limitWeeklyUsd = Number(cal.weeklyUsd) > 0 ? Number(cal.weeklyUsd) : null;
  return {
    limit5hUsd,
    limitWeeklyUsd,
    calibrated5h: limit5hUsd != null,
    calibratedWeekly: limitWeeklyUsd != null,
    calibratedAt: cal.calibratedAt || null
  };
}

let _memQuotaRollup = { path: '', mtimeMs: 0, doc: null };

function getQuotaRollupPath(geminiHome) {
  if (geminiHome) return path.join(getPluginDataDir(geminiHome), 'quota-rollup-v2.json');
  return resolveDataFile('quota-rollup-v2.json');
}

function loadQuotaRollupCache(geminiHome) {
  const fp = getQuotaRollupPath(geminiHome);
  try {
    if (fs.existsSync(fp)) {
      const st = fs.statSync(fp);
      if (_memQuotaRollup.path === fp && _memQuotaRollup.doc && _memQuotaRollup.mtimeMs === st.mtimeMs) {
        return { fp, doc: _memQuotaRollup.doc };
      }
      const parsed = readJsonSafe(fp, { retries: 2 }).data;
      if (parsed && parsed.v === 2 && parsed.entries && typeof parsed.entries === 'object') {
        _memQuotaRollup = { path: fp, mtimeMs: st.mtimeMs, doc: parsed };
        return { fp, doc: parsed };
      }
    }
  } catch {}
  return { fp, doc: { v: 2, entries: {} } };
}

function saveQuotaRollupCache(fp, doc, nowMs) {
  try {
    const pruneBefore = nowMs - 8 * 86_400_000;
    for (const [k, v] of Object.entries(doc.entries)) {
      if (!v || (Number(v.mtimeMs) || 0) < pruneBefore) {
        delete doc.entries[k];
      }
    }
    writeJsonAtomic(fp, doc, { keepBackup: false, compact: true });
    const st = fs.statSync(fp);
    _memQuotaRollup = { path: fp, mtimeMs: st.mtimeMs, doc };
  } catch {}
}

function getQuotaStatus({
  plan = null,
  nowMs = Date.now(),
  summary30d = null,
  skipProjectBudgets = false,
  geminiHome = null,
  configPath = null,
  quotaStatePath = null
} = {}) {
  const catalog = loadPricingConfig(configPath);
  const vndRate = Number(catalog.settings?.vndPerUsd) || 26075;
  const hostFlags = readHostAntigravityFlags(geminiHome);

  let liveUsage = null;
  if (!geminiHome && !quotaStatePath) {
    liveUsage = readCachedAntigravityUsage();
    if (!liveUsage || !liveUsage.fetchedAtMs || (nowMs - liveUsage.fetchedAtMs) > AG_USAGE_TTL_MS) {
      if (process.env.TOKEN_COST_NO_BG_USAGE !== '1') {
        triggerBackgroundUsageRefresh({ force: false });
      }
    }
  }

  const profile = resolveAccountPlanProfile(plan, liveUsage, hostFlags, catalog.settings?.subscriptionPlan);
  const qState = loadQuotaState(quotaStatePath);
  const cal = getEffectiveCalibrations(profile.id, qState);

  const cutoff7d = nowMs - SEVEN_DAYS_MS;
  const cutoff5h = nowMs - FIVE_HOURS_MS;
  const cutoff1h = nowMs - ONE_HOUR_MS;
  const nextHourEdge5h = cutoff5h + ONE_HOUR_MS;

  const files = listTranscriptFiles({ surface: 'all', geminiHome });

  const w1h = { costUsd: 0, tokens: 0, steps: 0 };
  const w5h = {
    costUsd: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    steps: 0,
    subagentCostUsd: 0,
    subagentSteps: 0,
    heavyModelCostUsd: 0,
    highContextSteps: 0,
    checkpointCostUsd: 0,
    oldestStepMs: null,
    releasingNextHourUsd: 0,
    sessions: new Set(),
    subagentSessions: new Set()
  };
  const w7d = {
    costUsd: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    steps: 0,
    subagentCostUsd: 0,
    subagentSteps: 0,
    subagentColdStartInputTokens: 0,
    heavyModelCostUsd: 0,
    highContextSteps: 0,
    checkpointCostUsd: 0,
    oldestStepMs: null,
    sessions: new Set(),
    subagentSessions: new Set()
  };

  let latestActiveSession = null;
  const detectedLimitEvents = [];

  const compactThresholdTokens =
    profile.id === 'ultra' || profile.id === 'enterprise' || profile.id === 'api'
      ? 250_000
      : (profile.id === 'free' || profile.id === 'plus' ? 150_000 : 180_000);

  const forensicsAcc = {
    eligibleCacheSteps: 0,
    expectedCachedSum: 0,
    actualAlignedCachedSum: 0,
    cacheBreakCount: 0,
    idleGapBreaks: 0,
    modelSwitchBreaks: 0,
    cacheBreakWasteUsd: 0,
    plannerTurns: 0,
    totalToolCalls: 0,
    singleToolTurns: 0,
    overCompactSteps: 0,
    overCompactSessions: new Set(),
    overCompactTaxUsd: 0,
    multimodalHighCtxCount: 0,
    heavyShortTurns: 0,
    heavyShortWasteUsd: 0
  };

  const { fp: rollupFp, doc: rollupDoc } = loadQuotaRollupCache(geminiHome);
  let rollupDirty = false;

  for (const meta of files) {
    if (meta.mtimeMs < cutoff7d - 60_000) continue;

    let cached = rollupDoc.entries[meta.transcriptPath];
    if (!cached || cached.mtimeMs !== meta.mtimeMs || cached.size !== meta.size || !Array.isArray(cached.steps)) {
      const raw = parseTranscriptRaw(meta);
      cached = {
        mtimeMs: meta.mtimeMs,
        size: meta.size,
        hasExactTokens: Boolean(raw && raw.hasExactTokens && raw.steps.length > 0),
        conversationId: raw?.conversationId || meta.conversationId,
        title: raw?.title || '',
        updatedAt: raw?.updatedAt || null,
        isSubagent: Boolean(raw?.isSubagent),
        quotaEvents: Array.isArray(raw?.quotaEvents) ? raw.quotaEvents : [],
        steps: (raw && raw.hasExactTokens ? raw.steps : []).map((s) => [
          s.createdAt ? Date.parse(s.createdAt) : Math.round(meta.mtimeMs),
          s.model || 'unknown',
          s.type === 'CHECKPOINT' ? 1 : 0,
          Number(s.inputTokens) || 0,
          Number(s.cacheReadTokens) || 0,
          Number(s.outputTokens) || 0,
          Number(s.toolCallCount) || 0,
          s.imageReadCall ? 1 : 0
        ])
      };
      rollupDoc.entries[meta.transcriptPath] = cached;
      rollupDirty = true;
    }

    if (!cached.hasExactTokens || cached.steps.length === 0) continue;

    if (Array.isArray(cached.quotaEvents)) {
      for (const ev of cached.quotaEvents) {
        const evMs = ev.createdAt ? Date.parse(ev.createdAt) : 0;
        if (evMs >= cutoff7d) detectedLimitEvents.push(ev);
      }
    }

    let sessionPeakCtx = 0;
    let sessionLastModel = null;
    let sessionFirstStepSeen = false;
    let prevPlannerCtx = 0;
    let prevPlannerTsMs = null;
    let prevPlannerModel = null;

    for (let idx = 0; idx < cached.steps.length; idx++) {
      const tup = cached.steps[idx];
      const tsMs = tup[0];
      if (!Number.isFinite(tsMs) || tsMs < cutoff7d || tsMs > nowMs + 60_000) continue;

      const sModel = tup[1];
      const isCheckpoint = tup[2] === 1;
      const sIn = tup[3];
      const sCache = tup[4];
      const sOut = tup[5];
      const tcCount = tup[6];
      const sImgRead = tup[7] === 1;

      const c = calculateStepCost({
        model: sModel,
        inputTokens: sIn,
        cacheReadTokens: sCache,
        outputTokens: sOut,
        catalog
      });

      if (c.totalContextTokens > sessionPeakCtx) sessionPeakCtx = c.totalContextTokens;
      if (c.matched) sessionLastModel = c.canonicalId;

      const isHeavy = HEAVY_MODELS.has(c.canonicalId);
      const isHighCtx = c.totalContextTokens >= 300_000;

      if (!isCheckpoint) {
        forensicsAcc.plannerTurns += 1;
        forensicsAcc.totalToolCalls += tcCount;
        if (tcCount === 1) forensicsAcc.singleToolTurns += 1;

        if (prevPlannerCtx >= 25_000) {
          forensicsAcc.eligibleCacheSteps += 1;
          forensicsAcc.expectedCachedSum += prevPlannerCtx;
          forensicsAcc.actualAlignedCachedSum += Math.min(prevPlannerCtx, c.cacheReadTokens);

          if (c.cacheReadTokens < prevPlannerCtx * 0.5 && c.inputTokens >= 15_000) {
            forensicsAcc.cacheBreakCount += 1;
            const lostCacheTok = Math.max(0, Math.min(c.inputTokens, prevPlannerCtx - c.cacheReadTokens));
            const spec = c.pricing || catalog.models['gemini-4-neon'];
            const diffRate = Math.max(0, (spec?.inputPer1M || 2.5) - (spec?.cacheReadPer1M || 0.25));
            forensicsAcc.cacheBreakWasteUsd += (lostCacheTok / 1_000_000) * diffRate;

            if (prevPlannerModel && c.canonicalId !== prevPlannerModel) {
              forensicsAcc.modelSwitchBreaks += 1;
            } else if (prevPlannerTsMs && (tsMs - prevPlannerTsMs) >= 300_000) {
              forensicsAcc.idleGapBreaks += 1;
            }
          }
        }

        if (c.totalContextTokens >= compactThresholdTokens) {
          forensicsAcc.overCompactSteps += 1;
          forensicsAcc.overCompactSessions.add(cached.conversationId);
          const extraCtx = c.totalContextTokens - compactThresholdTokens;
          const cacheRate = c.pricing?.cacheReadPer1M || 0.25;
          forensicsAcc.overCompactTaxUsd += (extraCtx / 1_000_000) * cacheRate;
        }

        if (sImgRead && c.totalContextTokens >= 150_000) {
          forensicsAcc.multimodalHighCtxCount += 1;
        }

        if (isHeavy && c.outputTokens > 0 && c.outputTokens <= 260 && tcCount === 0) {
          forensicsAcc.heavyShortTurns += 1;
          const hydro = calculateStepCost({
            model: 'gemini-4-hydrogen',
            inputTokens: sIn,
            cacheReadTokens: sCache,
            outputTokens: sOut,
            catalog
          });
          forensicsAcc.heavyShortWasteUsd += Math.max(0, c.totalCostUsd - hydro.totalCostUsd);
        }

        prevPlannerCtx = c.totalContextTokens;
        prevPlannerTsMs = tsMs;
        prevPlannerModel = c.canonicalId;
      } else {
        prevPlannerCtx = c.totalContextTokens;
        prevPlannerTsMs = tsMs;
      }

      w7d.costUsd += c.totalCostUsd;
      w7d.inputTokens += c.inputTokens;
      w7d.cacheReadTokens += c.cacheReadTokens;
      w7d.outputTokens += c.outputTokens;
      w7d.totalTokens += c.totalTokens;
      w7d.steps += 1;
      w7d.sessions.add(cached.conversationId);
      if (cached.isSubagent) {
        w7d.subagentCostUsd += c.totalCostUsd;
        w7d.subagentSteps += 1;
        w7d.subagentSessions.add(cached.conversationId);
        if (!sessionFirstStepSeen) {
          w7d.subagentColdStartInputTokens += c.inputTokens;
        }
      }
      sessionFirstStepSeen = true;
      if (isHeavy) w7d.heavyModelCostUsd += c.totalCostUsd;
      if (isHighCtx) w7d.highContextSteps += 1;
      if (isCheckpoint) w7d.checkpointCostUsd += c.totalCostUsd;
      if (w7d.oldestStepMs == null || tsMs < w7d.oldestStepMs) w7d.oldestStepMs = tsMs;

      if (tsMs >= cutoff5h) {
        w5h.costUsd += c.totalCostUsd;
        w5h.inputTokens += c.inputTokens;
        w5h.cacheReadTokens += c.cacheReadTokens;
        w5h.outputTokens += c.outputTokens;
        w5h.totalTokens += c.totalTokens;
        w5h.steps += 1;
        w5h.sessions.add(cached.conversationId);
        if (cached.isSubagent) {
          w5h.subagentCostUsd += c.totalCostUsd;
          w5h.subagentSteps += 1;
          w5h.subagentSessions.add(cached.conversationId);
        }
        if (isHeavy) w5h.heavyModelCostUsd += c.totalCostUsd;
        if (isHighCtx) w5h.highContextSteps += 1;
        if (isCheckpoint) w5h.checkpointCostUsd += c.totalCostUsd;
        if (w5h.oldestStepMs == null || tsMs < w5h.oldestStepMs) w5h.oldestStepMs = tsMs;
        if (tsMs < nextHourEdge5h) w5h.releasingNextHourUsd += c.totalCostUsd;
      }

      if (tsMs >= cutoff1h) {
        w1h.costUsd += c.totalCostUsd;
        w1h.tokens += c.totalTokens;
        w1h.steps += 1;
      }
    }

    if (!latestActiveSession && !cached.isSubagent) {
      latestActiveSession = {
        conversationId: cached.conversationId,
        title: cached.title,
        peakContextTokens: sessionPeakCtx,
        modelId: sessionLastModel || 'gemini-4-neon',
        updatedAt: cached.updatedAt
      };
    }
  }

  if (rollupDirty) {
    saveQuotaRollupCache(rollupFp, rollupDoc, nowMs);
  }

  const activeModelId = String(latestActiveSession?.modelId || '').toLowerCase();
  const preferClaudeGroup = activeModelId.includes('claude') || activeModelId.includes('gpt');
  const activeLiveGroup = liveUsage?.groups
    ? (liveUsage.groups.find((g) => g.id === (preferClaudeGroup ? 'claude_gpt' : 'gemini')) ||
       liveUsage.groups.find((g) => g.id === 'gemini') ||
       liveUsage.groups[0] ||
       null)
    : null;

  // Percentages come ONLY from real Antigravity `/usage` OR explicit user-calibrated cap (NEVER invented defaults!)
  const has5hWindow = plan ? profile.has5hWindow : Boolean(activeLiveGroup ? activeLiveGroup.fiveHour != null : profile.has5hWindow);
  const useLive5h = Boolean(activeLiveGroup?.fiveHour && has5hWindow);
  const useLive7d = Boolean(activeLiveGroup?.weekly && profile.hasWeeklyWindow);

  const calPct5h = cal.limit5hUsd ? (w5h.costUsd / cal.limit5hUsd) * 100 : null;
  const calRem5hPct = calPct5h != null ? Math.max(0, 100 - calPct5h) : null;
  const rem5hUsd = cal.limit5hUsd != null ? Math.max(0, cal.limit5hUsd - w5h.costUsd) : null;

  const calPct7d = cal.limitWeeklyUsd ? (w7d.costUsd / cal.limitWeeklyUsd) * 100 : null;
  const calRem7dPct = calPct7d != null ? Math.max(0, 100 - calPct7d) : null;
  const rem7dUsd = cal.limitWeeklyUsd != null ? Math.max(0, cal.limitWeeklyUsd - w7d.costUsd) : null;

  const pct5h = useLive5h ? activeLiveGroup.fiveHour.usedPct : calPct5h;
  const rem5hPct = useLive5h ? activeLiveGroup.fiveHour.remainingPct : calRem5hPct;
  const liveReset5hMs = useLive5h && activeLiveGroup.fiveHour.resetAt ? Date.parse(activeLiveGroup.fiveHour.resetAt) : null;
  const fallbackRelease5hMs = !useLive5h && cal.calibrated5h && w5h.oldestStepMs != null ? w5h.oldestStepMs + FIVE_HOURS_MS : null;
  const nextRelease5hMs = useLive5h ? liveReset5hMs : fallbackRelease5hMs;
  const nextRelease5hMin =
    nextRelease5hMs != null && nextRelease5hMs > nowMs
      ? Math.max(1, Math.ceil((nextRelease5hMs - nowMs) / 60000))
      : null;

  const pct7d = useLive7d ? activeLiveGroup.weekly.usedPct : calPct7d;
  const rem7dPct = useLive7d ? activeLiveGroup.weekly.remainingPct : calRem7dPct;
  const liveReset7dMs = useLive7d && activeLiveGroup.weekly.resetAt ? Date.parse(activeLiveGroup.weekly.resetAt) : null;
  const nextRelease7dMin =
    liveReset7dMs != null && liveReset7dMs > nowMs
      ? Math.max(1, Math.ceil((liveReset7dMs - nowMs) / 60000))
      : null;

  const remCandidates = [rem5hPct, rem7dPct].filter((v) => v != null && Number.isFinite(v));
  const minRemainingPct = remCandidates.length ? Math.min(...remCandidates) : null;
  const isLowQuota30 = minRemainingPct != null && minRemainingPct <= 30;
  const safeDailyUsd = cal.limitWeeklyUsd ? cal.limitWeeklyUsd / 7 : null;

  const burnRateUsdPerHour = w1h.costUsd;
  let runway5hMinutes = null;
  if (useLive5h && rem5hPct != null && w5h.costUsd > 0.05 && pct5h > 0.2 && burnRateUsdPerHour > 0.02) {
    const pctPerHour = (pct5h / Math.max(0.25, w5h.costUsd)) * burnRateUsdPerHour;
    if (pctPerHour > 0.1) runway5hMinutes = Math.round((rem5hPct / pctPerHour) * 60);
  } else if (rem5hUsd != null && burnRateUsdPerHour > 0.02) {
    runway5hMinutes = Math.round((rem5hUsd / burnRateUsdPerHour) * 60);
  }

  const overage5hUsd = cal.limit5hUsd != null ? Math.max(0, w5h.costUsd - cal.limit5hUsd) : 0;
  const overage7dUsd = cal.limitWeeklyUsd != null ? Math.max(0, w7d.costUsd - cal.limitWeeklyUsd) : 0;

  const s30 = skipProjectBudgets
    ? { byProject: [] }
    : (summary30d || getUsageSummary({ days: 30, surface: 'all', limitSessions: 5, geminiHome, configPath }));
  const projectBudgets = (s30.byProject || []).map((p) => {
    const b = qState.projectBudgets[p.id];
    const limitUsd = b && Number(b.limitUsd) > 0 ? Number(b.limitUsd) : null;
    const pct = limitUsd ? (p.totalCostUsd / limitUsd) * 100 : null;
    return {
      projectId: p.id,
      projectName: p.name,
      folderPath: p.folderPath,
      spent30dUsd: p.totalCostUsd,
      spent30dVnd: p.totalCostUsd * vndRate,
      limitUsd,
      limitVnd: limitUsd != null ? limitUsd * vndRate : null,
      pct,
      status: severityForPct(pct)
    };
  });

  const sev5h = severityForPct(pct5h);
  const sev7d = severityForPct(pct7d);
  const rank = { ok: 0, warning: 1, critical: 2, exceeded: 3 };
  const overallStatus = rank[sev5h] >= rank[sev7d] ? sev5h : sev7d;

  detectedLimitEvents.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const activeCooldown = detectedLimitEvents.find((ev) => ev.resetAt && Date.parse(ev.resetAt) > nowMs) || null;

  let quotaSource = 'unavailable';
  if (useLive5h || useLive7d) quotaSource = liveUsage?.stale ? 'antigravity_cached' : 'antigravity_live';
  else if (cal.calibrated5h || cal.calibratedWeekly) quotaSource = 'user_calibrated';

  // Plan-specific pacing (Plus weekly runway, Pro 5h+weekly dual pacing, Ultra KV/bucket balance)
  const weeklyDaysRemaining =
    liveReset7dMs != null && liveReset7dMs > nowMs
      ? Math.max(0.15, (liveReset7dMs - nowMs) / 86_400_000)
      : 7.0;
  const safeDailyPct =
    rem7dPct != null && Number.isFinite(rem7dPct)
      ? Number(Math.min(100, rem7dPct / weeklyDaysRemaining).toFixed(1))
      : null;
  const hoursUntil5hReset =
    nextRelease5hMin != null && nextRelease5hMin > 0
      ? Math.max(0.25, nextRelease5hMin / 60)
      : 5.0;
  const safeHourly5hPct =
    has5hWindow && rem5hPct != null && Number.isFinite(rem5hPct)
      ? Number(Math.min(100, rem5hPct / hoursUntil5hReset).toFixed(1))
      : null;

  let estTurnsLeft5h = null;
  if (has5hWindow && rem5hPct != null && pct5h != null && pct5h >= 1.5 && w5h.steps >= 3) {
    const pctPerStep5h = pct5h / w5h.steps;
    if (pctPerStep5h > 0.05) estTurnsLeft5h = Math.max(0, Math.round(rem5hPct / pctPerStep5h));
  }
  let estTurnsLeft7d = null;
  if (rem7dPct != null && pct7d != null && pct7d >= 1.5 && w7d.steps >= 4) {
    const pctPerStep7d = pct7d / w7d.steps;
    if (pctPerStep7d > 0.02) estTurnsLeft7d = Math.max(0, Math.round(rem7dPct / pctPerStep7d));
  }

  let alternateGroup = null;
  if (Array.isArray(liveUsage?.groups) && liveUsage.groups.length > 1 && activeLiveGroup) {
    const other = liveUsage.groups.find((g) => g.id !== activeLiveGroup.id);
    if (other) {
      const otherRemCandidates = [
        other.fiveHour?.remainingPct,
        other.weekly?.remainingPct
      ].filter((v) => v != null && Number.isFinite(v));
      const otherMinRem = otherRemCandidates.length ? Math.min(...otherRemCandidates) : null;
      if (otherMinRem != null && otherMinRem >= 50 && (minRemainingPct == null || otherMinRem >= minRemainingPct + 20)) {
        alternateGroup = {
          id: other.id,
          name: other.name,
          remainingPct: otherMinRem
        };
      }
    }
  }

  let paceVerdict = 'comfortable';
  if (activeCooldown || (minRemainingPct != null && minRemainingPct <= 15)) {
    paceVerdict = 'critical';
  } else if (
    (minRemainingPct != null && minRemainingPct <= 35) ||
    (safeDailyPct != null && safeDailyPct < 7.5)
  ) {
    paceVerdict = 'tight';
  } else if (minRemainingPct != null && minRemainingPct <= 65) {
    paceVerdict = 'on_track';
  }

  const buildPacingAdvice = () => {
    const pid = profile.id;
    if (paceVerdict === 'critical') {
      const altVi = alternateGroup ? ` Nhóm ${alternateGroup.name} còn ${Math.round(alternateGroup.remainingPct)}% — có thể đổi qua dùng ngay.` : '';
      const altEn = alternateGroup ? ` ${alternateGroup.name} still has ${Math.round(alternateGroup.remainingPct)}% left — switch family now.` : '';
      return {
        headlineVi: `Quota đang sát đáy${minRemainingPct != null ? ` (còn ${Math.round(minRemainingPct)}%)` : ''}`,
        headlineEn: `Quota critically low${minRemainingPct != null ? ` (${Math.round(minRemainingPct)}% left)` : ''}`,
        actionVi: `Chuyển ngay sang Gemini 4 Hydrogen (kéo dài ~2.5× số lượt), gõ /compact cho phiên dài và bật Quota Guard mức Tiết kiệm gắt.${altVi}`,
        actionEn: `Switch to Gemini 4 Hydrogen (~2.5× more turns), run /compact on active chats, and set Quota Guard to Strict.${altEn}`
      };
    }
    if (pid === 'plus' || pid === 'free') {
      return {
        headlineVi: safeDailyPct != null
          ? `Nhịp an toàn gói ${profile.label}: <= ${safeDailyPct}% / ngày (${weeklyDaysRemaining.toFixed(1)} ngày tới kỳ làm mới)`
          : `Gói ${profile.label} chỉ làm mới theo tuần (không nhả mỗi 5 giờ)`,
        headlineEn: safeDailyPct != null
          ? `Safe daily budget on ${profile.label}: <= ${safeDailyPct}% / day (${weeklyDaysRemaining.toFixed(1)}d until weekly reset)`
          : `${profile.label} resets weekly only (no 5-hour refill)`,
        actionVi: 'Ưu tiên Gemini 4 Hydrogen làm mặc định, gắn thẳng @file cần sửa và chạy /compact từ mốc 150K token để giữ đều quota cả tuần.',
        actionEn: 'Default to Gemini 4 Hydrogen, pin explicit @file targets, and run /compact past 150K context so your weekly cap lasts all 7 days.'
      };
    }
    if (pid === 'pro') {
      return {
        headlineVi: safeDailyPct != null
          ? `Nhịp trần tuần: <= ${safeDailyPct}%/ngày${nextRelease5hMin ? ` · Cửa sổ 5h nhả sau ${nextRelease5hMin} phút` : ''}`
          : 'Điều phối kép cửa sổ 5 giờ & trần tuần trên Google AI Pro',
        headlineEn: safeDailyPct != null
          ? `Weekly pace: <= ${safeDailyPct}%/day${nextRelease5hMin ? ` · 5h window resets in ${nextRelease5hMin}m` : ''}`
          : 'Dual 5-hour & weekly pacing on Google AI Pro',
        actionVi: paceVerdict === 'tight'
          ? 'Cửa sổ Pro đang hẹp: code chính bằng Hydrogen/Neon, hạn chế Carbon/Opus cho tới khi cửa sổ 5h làm mới.'
          : 'Code thường ngày bằng Hydrogen/Neon, chỉ bật Carbon cho kiến trúc/bug sâu và giữ ngữ cảnh dưới 180K token.',
        actionEn: paceVerdict === 'tight'
          ? 'Window is tightening: stick to Hydrogen/Neon and hold off Carbon/Opus until the 5h window resets.'
          : 'Use Hydrogen/Neon for implementation, save Carbon for hard bugs, and compact sessions past 180K tokens.'
      };
    }
    // Ultra / Enterprise / API
    return {
      headlineVi: safeDailyPct != null
        ? `Dư địa tuần gói ${profile.label}: ~${safeDailyPct}%/ngày · Giữ KV Cache không bị đứt quãng`
        : `Tối ưu hiệu suất ngữ cảnh dài & KV Cache cho gói ${profile.label}`,
      headlineEn: safeDailyPct != null
        ? `${profile.label} weekly allowance: ~${safeDailyPct}%/day · Protect KV cache alignment`
        : `Long-context & KV cache optimization for ${profile.label}`,
      actionVi: 'Tránh đổi model/effort giữa phiên (làm mất cache 95%), không nạp ảnh trực tiếp vào phiên >150K token và chạy /compact từ 250K token.',
      actionEn: 'Avoid mid-session model/effort switches (wipes 95% cache discount), delegate images past 150K context, and compact past 250K tokens.'
    };
  };

  const pacingAdvice = buildPacingAdvice();
  const pacing = {
    verdict: paceVerdict,
    weeklyDaysRemaining: Number(weeklyDaysRemaining.toFixed(2)),
    safeDailyPct,
    safeHourly5hPct,
    estTurnsLeft5h,
    estTurnsLeft7d,
    alternateGroup,
    ...pacingAdvice
  };

  const prefixAlignmentPct =
    forensicsAcc.expectedCachedSum > 0
      ? Number(((forensicsAcc.actualAlignedCachedSum / forensicsAcc.expectedCachedSum) * 100).toFixed(1))
      : null;
  const turnsPer10Tools =
    forensicsAcc.totalToolCalls >= 5
      ? Number(((forensicsAcc.plannerTurns / forensicsAcc.totalToolCalls) * 10).toFixed(2))
      : null;
  const recoverableTotalUsd =
    forensicsAcc.cacheBreakWasteUsd +
    forensicsAcc.overCompactTaxUsd +
    forensicsAcc.heavyShortWasteUsd;

  const forensics = {
    prefixAlignmentPct,
    eligibleCacheSteps: forensicsAcc.eligibleCacheSteps,
    cacheBreakCount: forensicsAcc.cacheBreakCount,
    idleGapBreaks: forensicsAcc.idleGapBreaks,
    modelSwitchBreaks: forensicsAcc.modelSwitchBreaks,
    cacheBreakWasteUsd: forensicsAcc.cacheBreakWasteUsd,
    cacheBreakWasteVnd: forensicsAcc.cacheBreakWasteUsd * vndRate,
    turnsPer10Tools,
    plannerTurns: forensicsAcc.plannerTurns,
    totalToolCalls: forensicsAcc.totalToolCalls,
    singleToolTurns: forensicsAcc.singleToolTurns,
    compactThresholdTokens,
    overCompactSteps: forensicsAcc.overCompactSteps,
    overCompactSessions: forensicsAcc.overCompactSessions.size,
    overCompactTaxUsd: forensicsAcc.overCompactTaxUsd,
    overCompactTaxVnd: forensicsAcc.overCompactTaxUsd * vndRate,
    multimodalHighCtxCount: forensicsAcc.multimodalHighCtxCount,
    heavyShortTurns: forensicsAcc.heavyShortTurns,
    heavyShortWasteUsd: forensicsAcc.heavyShortWasteUsd,
    heavyShortWasteVnd: forensicsAcc.heavyShortWasteUsd * vndRate,
    recoverableTotalUsd,
    recoverableTotalVnd: recoverableTotalUsd * vndRate
  };

  // Resolve active workspace candidate @files for instant UI quick-pinning
  let activeWorkspacePath = null;
  let activeWorkspaceName = null;
  try {
    const liveDoc = readJsonSafe(getLiveStatePath(), { retries: 1 }).data;
    if (liveDoc?.activeProject?.folderPath) {
      activeWorkspacePath = liveDoc.activeProject.folderPath;
      activeWorkspaceName = liveDoc.activeProject.name || null;
    }
    if (!activeWorkspacePath) {
      const wsMap = loadWorkspaceMap();
      const entries = Object.values(wsMap || {}).filter((x) => x && x.folderPath);
      entries.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      if (entries[0]) {
        activeWorkspacePath = entries[0].folderPath;
        activeWorkspaceName = entries[0].name || null;
      }
    }
    if (!activeWorkspacePath) {
      const reg = loadRegisteredProjects(geminiHome);
      if (reg[0]?.folderPath) {
        activeWorkspacePath = reg[0].folderPath;
        activeWorkspaceName = reg[0].name || null;
      }
    }
  } catch {}

  const candidateObjs = activeWorkspacePath
    ? listWorkspaceCandidateFiles(activeWorkspacePath, { maxFiles: 220, timeoutMs: 90 })
    : [];
  const workspaceFiles = candidateObjs
    .slice()
    .sort((a, b) => (Number(b.isPriority) - Number(a.isPriority)) || (a.depth - b.depth) || a.relPath.localeCompare(b.relPath))
    .slice(0, 14)
    .map((f) => f.relPath);

  return {
    generatedAt: new Date(nowMs).toISOString(),
    vndPerUsd: vndRate,
    plan: profile,
    allPlans: Object.values(PLAN_PROFILES),
    quotaSource,
    hostFlags,
    liveUsage: liveUsage
      ? {
          available: true,
          stale: Boolean(liveUsage.stale),
          fetchedAt: liveUsage.fetchedAt,
          ageSeconds: liveUsage.fetchedAtMs ? Math.max(0, Math.round((nowMs - liveUsage.fetchedAtMs) / 1000)) : 0,
          activeGroupId: activeLiveGroup?.id || 'gemini',
          activeGroupName: activeLiveGroup?.name || 'Gemini Models',
          remainingCredits: liveUsage.remainingCredits ?? null,
          availableModels: liveUsage.availableModels || [],
          groups: liveUsage.groups
        }
      : { available: false, stale: false, groups: [] },
    overallStatus: activeCooldown ? 'exceeded' : overallStatus,
    minRemainingPct,
    isLowQuota30,
    calibrated: {
      fiveHour: cal.calibrated5h,
      weekly: cal.calibratedWeekly,
      calibratedAt: cal.calibratedAt
    },
    detectedLimitEvents: detectedLimitEvents.slice(0, 5),
    activeCooldown,
    window5h: {
      enabled: has5hWindow,
      usedUsd: w5h.costUsd,
      usedVnd: w5h.costUsd * vndRate,
      limitUsd: cal.limit5hUsd,
      limitVnd: cal.limit5hUsd != null ? cal.limit5hUsd * vndRate : null,
      remainingUsd: rem5hUsd,
      remainingVnd: rem5hUsd != null ? rem5hUsd * vndRate : null,
      remainingPct: rem5hPct,
      overageUsd: overage5hUsd,
      pct: pct5h,
      status: sev5h,
      steps: w5h.steps,
      sessions: w5h.sessions.size,
      subagentSessions: w5h.subagentSessions.size,
      subagentSharePct: w5h.costUsd > 0 ? (w5h.subagentCostUsd / w5h.costUsd) * 100 : 0,
      heavyModelSharePct: w5h.costUsd > 0 ? (w5h.heavyModelCostUsd / w5h.costUsd) * 100 : 0,
      highContextSteps: w5h.highContextSteps,
      totalTokens: w5h.totalTokens,
      nextReleaseAt: nextRelease5hMs ? new Date(nextRelease5hMs).toISOString() : null,
      nextReleaseInMinutes: nextRelease5hMin,
      releasingNextHourUsd: w5h.releasingNextHourUsd,
      releasingNextHourVnd: w5h.releasingNextHourUsd * vndRate
    },
    window7d: {
      enabled: profile.hasWeeklyWindow,
      usedUsd: w7d.costUsd,
      usedVnd: w7d.costUsd * vndRate,
      limitUsd: cal.limitWeeklyUsd,
      limitVnd: cal.limitWeeklyUsd != null ? cal.limitWeeklyUsd * vndRate : null,
      remainingUsd: rem7dUsd,
      remainingVnd: rem7dUsd != null ? rem7dUsd * vndRate : null,
      remainingPct: rem7dPct,
      overageUsd: overage7dUsd,
      pct: pct7d,
      status: sev7d,
      safeDailyUsd,
      safeDailyVnd: safeDailyUsd != null ? safeDailyUsd * vndRate : null,
      avgDailyUsd: w7d.costUsd / 7,
      steps: w7d.steps,
      sessions: w7d.sessions.size,
      subagentSessions: w7d.subagentSessions.size,
      subagentCostUsd: w7d.subagentCostUsd,
      subagentSharePct: w7d.costUsd > 0 ? (w7d.subagentCostUsd / w7d.costUsd) * 100 : 0,
      subagentColdStartInputTokens: w7d.subagentColdStartInputTokens,
      heavyModelCostUsd: w7d.heavyModelCostUsd,
      heavyModelSharePct: w7d.costUsd > 0 ? (w7d.heavyModelCostUsd / w7d.costUsd) * 100 : 0,
      highContextSteps: w7d.highContextSteps,
      checkpointCostUsd: w7d.checkpointCostUsd,
      totalTokens: w7d.totalTokens,
      nextReleaseAt: liveReset7dMs ? new Date(liveReset7dMs).toISOString() : null,
      nextReleaseInMinutes: nextRelease7dMin
    },
    burnRate: {
      lastHourUsd: burnRateUsdPerHour,
      lastHourVnd: burnRateUsdPerHour * vndRate,
      lastHourTokens: w1h.tokens,
      lastHourSteps: w1h.steps,
      runway5hMinutes
    },
    latestActiveSession,
    pacing,
    forensics,
    quotaGuard: catalog.settings?.quotaGuard || null,
    agyFastDetected: isAgyFastActive(geminiHome),
    activeWorkspace: activeWorkspacePath
      ? { name: activeWorkspaceName || path.basename(activeWorkspacePath), folderPath: activeWorkspacePath, files: workspaceFiles }
      : null,
    projectBudgets
  };
}

function updateQuotaCalibration({
  action,
  plan = null,
  customLimitUsd = null,
  projectId = null,
  budgetLimitUsd = null,
  geminiHome = null,
  configPath = null,
  quotaStatePath = null
} = {}) {
  const status = getQuotaStatus({ plan, geminiHome, configPath, quotaStatePath });
  const planId = status.plan.id;
  const qState = loadQuotaState(quotaStatePath);

  if (action === 'mark_5h_limit') {
    const measured = Number(customLimitUsd) > 0 ? Number(customLimitUsd) : status.window5h.usedUsd;
    if (measured < 0.5) {
      throw new Error('5-hour usage is too small (< $0.50) to calibrate a real limit.');
    }
    qState.calibrations[planId] = {
      ...(qState.calibrations[planId] || {}),
      fiveHourUsd: Number(measured.toFixed(2)),
      calibratedAt: new Date().toISOString()
    };
  } else if (action === 'mark_weekly_limit') {
    const measured = Number(customLimitUsd) > 0 ? Number(customLimitUsd) : status.window7d.usedUsd;
    if (measured < 1) {
      throw new Error('7-day usage is too small (< $1.00) to calibrate a real limit.');
    }
    qState.calibrations[planId] = {
      ...(qState.calibrations[planId] || {}),
      weeklyUsd: Number(measured.toFixed(2)),
      calibratedAt: new Date().toISOString()
    };
  } else if (action === 'reset_calibration') {
    delete qState.calibrations[planId];
  } else if (action === 'set_project_budget' && projectId) {
    const matched = status.projectBudgets.find(
      (p) => p.projectId === projectId || p.projectName.toLowerCase() === String(projectId).toLowerCase()
    );
    const key = matched ? matched.projectId : projectId;
    const val = Number(budgetLimitUsd);
    if (!Number.isFinite(val) || val <= 0) {
      delete qState.projectBudgets[key];
    } else {
      qState.projectBudgets[key] = {
        limitUsd: Number(val.toFixed(6)),
        updatedAt: new Date().toISOString()
      };
    }
  } else if (action === 'clear_project_budget' && projectId) {
    const matched = status.projectBudgets.find(
      (p) => p.projectId === projectId || p.projectName.toLowerCase() === String(projectId).toLowerCase()
    );
    const key = matched ? matched.projectId : projectId;
    delete qState.projectBudgets[key];
  }

  saveQuotaState(qState, quotaStatePath);
  return getQuotaStatus({ plan: planId, geminiHome, configPath, quotaStatePath });
}

function resetQuotaCircuitBreakerForTest() {
  _circuitState = { consecutiveFailures: 0, cooldownUntilMs: 0, lastError: null };
}

module.exports = {
  PLAN_PROFILES,
  getQuotaStatePath,
  getLiveUsageCachePath,
  loadQuotaState,
  findAgyExecutable,
  parseAgyUsageOutput,
  parseAgyModelsOutput,
  readCachedAntigravityUsage,
  refreshLiveAntigravityUsage,
  triggerBackgroundUsageRefresh,
  resetQuotaCircuitBreakerForTest,
  getQuotaStatus,
  updateQuotaCalibration
};
