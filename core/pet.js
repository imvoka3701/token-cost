'use strict';

const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const {
  getPluginDataDir,
  resolveDataFile,
  readJsonSafe,
  writeJsonAtomic
} = require('./storage');
const {
  getLiveStatePath,
  getPhaseStatePath,
  getPricingConfigPath,
  loadPricingConfig,
  resolveModel
} = require('./pricing');
const { listTranscriptFiles } = require('./scanner');
const { getQuotaStatus, getLiveUsageCachePath, readCachedAntigravityUsage } = require('./quota');
const { analyzeAndOptimizePrompt } = require('./optimizer');

const ROSTER_CHARACTERS = ['shin-croc', 'shin-dino', 'shin-shiro', 'shin-pajama'];
const DEFAULT_PET_ID = 'shin-croc';

const JAGGED_FINDING_IDS = new Set([
  'broad_scope',
  'heavy_model_overkill',
  'subagent_cold_start',
  'context_bloat_session'
]);

const HEAVY_CANONICAL_MODELS = new Set([
  'gemini-4-carbon',
  'gemini-4-argon',
  'claude-opus-5-5',
  'claude-opus-4-6'
]);

function normalizeCompactTranscriptPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return null;
  const compact = rawPath.replace(/transcript_full\.jsonl$/i, 'transcript.jsonl');
  if (compact !== rawPath) {
    try {
      if (fs.existsSync(compact)) return compact;
    } catch {}
  }
  return rawPath;
}

function extractUserInputText(content) {
  let raw = '';
  if (typeof content === 'string') {
    raw = content;
  } else if (Array.isArray(content)) {
    raw = content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
          if (typeof part.text === 'string') return part.text;
          if (typeof part.content === 'string') return part.content;
        }
        return '';
      })
      .filter(Boolean)
      .join(' ');
  }
  if (!raw) return '';
  return raw
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, ' ')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, ' ')
    .replace(/<\/?USER_REQUEST>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tail-read the last `maxBytes` of a compact transcript.jsonl file.
 */
function readTailLines(filePath, maxBytes = 65536) {
  let fd;
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile() || st.size === 0) return [];
    const readSize = Math.min(st.size, maxBytes);
    const startPos = Math.max(0, st.size - readSize);
    const buf = Buffer.alloc(readSize);
    fd = fs.openSync(filePath, 'r');
    fs.readSync(fd, buf, 0, readSize, startPos);
    let text = buf.toString('utf8');
    if (startPos > 0) {
      const nl = text.indexOf('\n');
      if (nl !== -1) text = text.slice(nl + 1);
    }
    return text.split(/\r?\n/).filter((l) => l && l[0] === '{');
  } catch {
    return [];
  } finally {
    if (fd != null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function buildFastTranscriptMeta(rawPath) {
  try {
    const transcriptPath = normalizeCompactTranscriptPath(rawPath);
    if (!transcriptPath || !fs.existsSync(transcriptPath)) return null;
    const st = fs.statSync(transcriptPath);
    if (!st.isFile() || st.size === 0) return null;
    const norm = transcriptPath.replace(/\\/g, '/');
    const low = norm.toLowerCase();
    let surface = 'antigravity';
    if (low.includes('antigravity-ide')) surface = 'antigravity-ide';
    else if (low.includes('antigravity-cli')) surface = 'antigravity-cli';
    const m = norm.match(/\/brain\/([^/]+)\//);
    return {
      conversationId: m ? m[1] : null,
      surface,
      transcriptPath,
      size: st.size,
      mtimeMs: st.mtimeMs
    };
  } catch {
    return null;
  }
}

/**
 * Deterministic Chibi Companion State Machine + Live Token Cost Telemetry.
 *
 * Strict state hierarchy (zero erratic guessing):
 *  - 'working'  : active tool execution (`PostToolUse` OR `PLANNER_RESPONSE` with `tool_calls` during active turn)
 *  - 'thinking' : active LLM reasoning (`PreInvocation` before tool_calls flush)
 *  - 'happy'    : turn just completed cleanly (`Stop: NO_TOOL_CALL` within 4.2s window)
 *  - 'alert'    : active turn error (`Stop: ERROR` within 10s) OR live Antigravity quota remaining <= 30%
 *  - 'sleep'    : >= 5 minutes (300s) of complete inactivity
 *  - 'idle'     : calm resting state
 */
function getLivePetState({ geminiHome = null, plan = null, includeQuota = true } = {}) {
  const nowMs = Date.now();
  const cfg = loadPricingConfig();
  const vndRate = Number(cfg.settings?.vndPerUsd) || 26075;

  let liveMtime = 0;
  let liveAt = '';
  let liveDoc = null;
  let phaseDoc = null;
  let phaseUpdatedMs = 0;
  let phaseSeq = 0;
  let agUsageMtime = 0;
  let pricingMtime = 0;

  try {
    const pCfgPath = getPricingConfigPath();
    if (fs.existsSync(pCfgPath)) pricingMtime = Math.round(fs.statSync(pCfgPath).mtimeMs);
  } catch {}
  try {
    const agPath = getLiveUsageCachePath();
    if (fs.existsSync(agPath)) agUsageMtime = Math.round(fs.statSync(agPath).mtimeMs);
  } catch {}

  try {
    const pp = geminiHome
      ? (process.env.TOKEN_COST_PHASE_PATH || path.join(getPluginDataDir(geminiHome), 'phase.json'))
      : getPhaseStatePath();
    if (fs.existsSync(pp)) {
      const parsedPhase = readJsonSafe(pp, { retries: 2 }).data;
      if (parsedPhase && typeof parsedPhase === 'object') {
        phaseDoc = parsedPhase;
        phaseSeq = Number(parsedPhase.seq) || 0;
        const ts = Number(parsedPhase.updatedAtMs) || Date.parse(parsedPhase.updatedAt || '');
        if (Number.isFinite(ts) && ts > 0) phaseUpdatedMs = ts;
        else phaseUpdatedMs = Math.round(fs.statSync(pp).mtimeMs);
      }
    }
  } catch {}

  try {
    const lp = geminiHome
      ? path.join(getPluginDataDir(geminiHome), 'live.json')
      : getLiveStatePath();
    if (fs.existsSync(lp)) {
      const st = fs.statSync(lp);
      liveMtime = Math.round(st.mtimeMs);
      const parsedLive = readJsonSafe(lp, { retries: 2 }).data;
      if (parsedLive && typeof parsedLive === 'object') {
        liveDoc = parsedLive;
        liveAt = parsedLive.updatedAt || '';
      }
    }
  } catch {}

  let latestFile = null;
  if (phaseDoc?.transcriptPath && (nowMs - phaseUpdatedMs) <= 60_000) {
    latestFile = buildFastTranscriptMeta(phaseDoc.transcriptPath);
  }
  if (!latestFile) {
    const files = listTranscriptFiles({ surface: 'all', geminiHome });
    latestFile = files[0] || null;
  }

  let transcriptState = 'idle';
  let ageSeconds = 9999;
  let model = null;
  let modelLabel = null;
  let lastTool = null;
  let errorSnippet = null;
  let lastType = null;
  let transcriptMtime = 0;
  let latestUserInput = null;
  let latestUserInputCreatedAt = null;
  let currentContextTokens = null;
  let anchorHasTools = false;
  let anchorType = null;

  if (latestFile) {
    transcriptMtime = Math.round(latestFile.mtimeMs);
    ageSeconds = Math.max(0, Math.round((nowMs - latestFile.mtimeMs) / 1000));
    const tail = readTailLines(latestFile.transcriptPath, 98304);

    let lastObj = null;
    let lastAnchorObj = null;
    for (let i = tail.length - 1; i >= 0; i--) {
      try {
        const obj = JSON.parse(tail[i]);
        if (!lastObj) lastObj = obj;
        const stepType = obj.type || 'UNKNOWN';
        if (!lastAnchorObj && (stepType === 'USER_INPUT' || stepType === 'PLANNER_RESPONSE')) {
          lastAnchorObj = obj;
        }
        if (!model && obj.model) model = obj.model;
        if (!lastTool && Array.isArray(obj.tool_calls) && obj.tool_calls.length > 0) {
          const tc = obj.tool_calls[obj.tool_calls.length - 1];
          lastTool = tc?.name || tc?.function?.name || null;
        }
        if (latestUserInput == null && stepType === 'USER_INPUT') {
          const cleaned = extractUserInputText(obj.content);
          if (cleaned) {
            latestUserInput = cleaned;
            latestUserInputCreatedAt = obj.created_at || null;
          }
        }
        const hasTokenFields =
          obj.input_tokens != null ||
          obj.output_tokens != null ||
          obj.cache_read_tokens != null;
        if (currentContextTokens == null && hasTokenFields && (stepType === 'PLANNER_RESPONSE' || stepType === 'CHECKPOINT')) {
          currentContextTokens = (Number(obj.input_tokens) || 0) + (Number(obj.cache_read_tokens) || 0);
        }
        if (lastObj && lastAnchorObj && model && lastTool && latestUserInput != null && currentContextTokens != null) break;
      } catch {}
    }

    if (lastObj) {
      lastType = lastObj.type || 'UNKNOWN';
      const hasTools = Array.isArray(lastObj.tool_calls) && lastObj.tool_calls.length > 0;
      const hasErr = Boolean(lastObj.error);
      anchorType = lastAnchorObj ? (lastAnchorObj.type || 'UNKNOWN') : null;
      anchorHasTools = Boolean(lastAnchorObj && Array.isArray(lastAnchorObj.tool_calls) && lastAnchorObj.tool_calls.length > 0);

      if (hasErr && ageSeconds < 12) {
        transcriptState = 'alert';
        errorSnippet = String(typeof lastObj.error === 'string' ? lastObj.error : JSON.stringify(lastObj.error)).slice(0, 120);
      } else if (ageSeconds >= 300) {
        transcriptState = 'sleep';
      } else if (lastType === 'PLANNER_RESPONSE') {
        transcriptState = hasTools && ageSeconds <= 90 ? 'working' : 'idle';
      } else if (lastType === 'USER_INPUT') {
        transcriptState = ageSeconds <= 90 ? 'thinking' : 'idle';
      } else if (ageSeconds <= 75) {
        if (anchorType === 'PLANNER_RESPONSE' && anchorHasTools) transcriptState = 'working';
        else if (anchorType === 'USER_INPUT') transcriptState = 'thinking';
        else transcriptState = 'idle';
      } else {
        transcriptState = 'idle';
      }
    }
  }

  // Deterministic FSM resolution: `phase.json` from Antigravity hooks is the single authority when present!
  let state = transcriptState;
  let turnToolCount = 0;

  if (phaseDoc && phaseUpdatedMs > 0) {
    const phaseAgeSec = Math.max(0, Math.round((nowMs - phaseUpdatedMs) / 1000));
    const hookPhase = typeof phaseDoc.phase === 'string' ? phaseDoc.phase : '';
    const hookTool = typeof phaseDoc.activeTool === 'string' && phaseDoc.activeTool ? phaseDoc.activeTool : null;
    const hookModel = typeof phaseDoc.modelName === 'string' && phaseDoc.modelName ? phaseDoc.modelName : null;
    const stoppedAtMs = Number(phaseDoc.stoppedAtMs) || 0;
    const happyUntilMs = Number(phaseDoc.happyUntilMs) || 0;
    const alertUntilMs = Number(phaseDoc.alertUntilMs) || 0;
    turnToolCount = Number(phaseDoc.turnToolCount) || 0;

    if (hookTool) lastTool = hookTool;
    if (hookModel && !model) model = hookModel;

    const isTurnActive = phaseDoc.turnActive === true || (phaseDoc.turnActive === undefined && (hookPhase === 'thinking' || hookPhase === 'working'));
    // Only let transcript override a stopped turn if another un-hooked surface wrote >2.5s AFTER Stop!
    const externalSurfaceStartedAfterStop = stoppedAtMs > 0 && transcriptMtime > stoppedAtMs + 2500 && (transcriptState === 'thinking' || transcriptState === 'working');

    if (isTurnActive && phaseAgeSec <= 180) {
      if (hookPhase === 'working') {
        state = 'working';
      } else if (hookPhase === 'thinking') {
        // Promote immediately to 'working' the millisecond LLM flushes tool_calls to transcript.jsonl!
        if (transcriptMtime > phaseUpdatedMs + 80 && anchorType === 'PLANNER_RESPONSE' && anchorHasTools) {
          state = 'working';
          if (turnToolCount < 1) turnToolCount = 1;
        } else {
          state = 'thinking';
        }
      }
      ageSeconds = Math.min(ageSeconds, phaseAgeSec);
    } else if (!externalSurfaceStartedAfterStop) {
      if ((hookPhase === 'alert' && (nowMs < alertUntilMs || phaseAgeSec <= 10))) {
        state = 'alert';
        if (!errorSnippet && typeof phaseDoc.error === 'string' && phaseDoc.error) {
          errorSnippet = phaseDoc.error.slice(0, 120);
        }
      } else if (hookPhase === 'done_happy' && nowMs < happyUntilMs) {
        state = 'happy';
      } else {
        const lastActivityMs = Math.max(phaseUpdatedMs, transcriptMtime);
        state = (nowMs - lastActivityMs) >= 300_000 ? 'sleep' : 'idle';
      }
    }
  }

  let resolvedModelObj = null;
  if (model) {
    resolvedModelObj = resolveModel(model, cfg);
    modelLabel = resolvedModelObj.pricing?.displayName || model;
  }
  const activeCanonicalModel = resolvedModelObj && resolvedModelObj.matched ? resolvedModelObj.canonicalId : (model || null);
  const isHeavyModel = Boolean(activeCanonicalModel && HEAVY_CANONICAL_MODELS.has(activeCanonicalModel));

  // Real Quota resolution (ONLY from live/cached Antigravity `/usage` or explicit user calibration)
  let quotaSource = liveDoc?.quota?.quotaSource || 'unavailable';
  let quota5hPct = null;
  let quota7dPct = null;
  let reset5hMinutes = liveDoc?.quota?.nextReleaseInMinutes ?? null;
  let planLabel = liveDoc?.quota?.planLabel || cfg.settings.subscriptionPlan.toUpperCase();

  if (includeQuota) {
    try {
      const q = getQuotaStatus({ plan: plan || null, geminiHome });
      quotaSource = q.quotaSource;
      quota5hPct = q.window5h.enabled && q.window5h.pct != null ? Number(q.window5h.pct.toFixed(1)) : null;
      quota7dPct = q.window7d.pct != null ? Number(q.window7d.pct.toFixed(1)) : null;
      reset5hMinutes = q.window5h.nextReleaseInMinutes ?? null;
      planLabel = q.plan.label;
    } catch {}
  } else if (!geminiHome) {
    const cachedLiveUsage = readCachedAntigravityUsage();
    if (cachedLiveUsage && Array.isArray(cachedLiveUsage.groups) && cachedLiveUsage.groups.length > 0) {
      quotaSource = cachedLiveUsage.stale ? 'antigravity_cached' : 'antigravity_live';
      const lowMod = String(model || '').toLowerCase();
      const wantClaude = lowMod.includes('claude') || lowMod.includes('gpt');
      const grp =
        cachedLiveUsage.groups.find((g) => g.id === (wantClaude ? 'claude_gpt' : 'gemini')) ||
        cachedLiveUsage.groups.find((g) => g.id === 'gemini') ||
        cachedLiveUsage.groups[0];
      if (grp) {
        if (grp.fiveHour && Number.isFinite(Number(grp.fiveHour.usedPct))) {
          quota5hPct = Number(Number(grp.fiveHour.usedPct).toFixed(1));
          const rMs = grp.fiveHour.resetAt ? Date.parse(grp.fiveHour.resetAt) : null;
          reset5hMinutes = rMs && rMs > nowMs ? Math.max(1, Math.ceil((rMs - nowMs) / 60000)) : null;
        }
        if (grp.weekly && Number.isFinite(Number(grp.weekly.usedPct))) {
          quota7dPct = Number(Number(grp.weekly.usedPct).toFixed(1));
        }
      }
    } else if (liveDoc?.quota) {
      if (liveDoc.quota.pct5h != null && Number.isFinite(Number(liveDoc.quota.pct5h))) {
        quota5hPct = Number(Number(liveDoc.quota.pct5h).toFixed(1));
      }
      if (liveDoc.quota.pct7d != null && Number.isFinite(Number(liveDoc.quota.pct7d))) {
        quota7dPct = Number(Number(liveDoc.quota.pct7d).toFixed(1));
      }
    }
  }

  const quota5hRemainingPct = quota5hPct != null ? Number(Math.max(0, 100 - quota5hPct).toFixed(1)) : null;
  const quota7dRemainingPct = quota7dPct != null ? Number(Math.max(0, 100 - quota7dPct).toFixed(1)) : null;
  const remVals = [quota5hRemainingPct, quota7dRemainingPct].filter((v) => v != null && Number.isFinite(v));
  const minRemainingPct = remVals.length ? Math.min(...remVals) : null;
  const quotaLow30 = quotaSource !== 'unavailable' && minRemainingPct != null && minRemainingPct <= 30;

  let promptAgeSeconds = ageSeconds;
  if (latestUserInputCreatedAt) {
    const parsedTs = Date.parse(latestUserInputCreatedAt);
    if (Number.isFinite(parsedTs)) {
      promptAgeSeconds = Math.max(0, Math.round((nowMs - parsedTs) / 1000));
    }
  }

  let promptPeek = {
    hasPrompt: false,
    promptAgeSeconds,
    taskType: null,
    score: null,
    burnLevel: null,
    currentModelId: activeCanonicalModel,
    recommendedModelId: null,
    savingsPct: null,
    topFindingId: null,
    currentContextTokens: currentContextTokens || null,
    bubbleKind: state === 'alert' || quotaLow30 ? 'jagged' : 'oval',
    tipVi: null,
    tipEn: null
  };

  if (latestUserInput && promptAgeSeconds <= 20) {
    try {
      const opt = analyzeAndOptimizePrompt({
        prompt: latestUserInput,
        plan: plan || null,
        currentModel: model || null,
        currentContextTokens: currentContextTokens || 0,
        lang: 'vi'
      });
      const topFinding =
        opt.findings.find((f) => f.severity === 'high') ||
        opt.findings[0] ||
        null;
      const topFindingId = topFinding ? topFinding.id : null;
      const isJagged =
        state === 'alert' ||
        quotaLow30 ||
        opt.burnLevel === 'high' ||
        opt.score < 65 ||
        (topFindingId != null && JAGGED_FINDING_IDS.has(topFindingId));
      promptPeek = {
        hasPrompt: true,
        promptAgeSeconds,
        taskType: opt.taskType,
        score: opt.score,
        burnLevel: opt.burnLevel,
        currentModelId: opt.currentModel?.id || activeCanonicalModel,
        recommendedModelId: opt.recommendedModel?.id || null,
        savingsPct: Number((opt.estimate?.savingsPct || 0).toFixed(1)),
        topFindingId,
        currentContextTokens: currentContextTokens || null,
        bubbleKind: isJagged ? 'jagged' : 'oval',
        tipVi: topFinding ? topFinding.fixVi : (opt.recommendedModel?.reasonVi || null),
        tipEn: topFinding ? topFinding.fixEn : (opt.recommendedModel?.reasonEn || null)
      };
    } catch {}
  }

  // Extract rich, real Token Cost telemetry from liveDoc + active transcript
  const todayObj = liveDoc?.today || {};
  const sessObj = liveDoc?.activeSession || {};
  const lastTurnObj = liveDoc?.lastTurn || phaseDoc || {};

  const todayCostUsd = Number(todayObj.totalCostUsd || 0);
  const todayCostVnd = Number(todayObj.totalCostVnd || todayCostUsd * vndRate);
  const todayCacheSavedUsd = Number(todayObj.cacheSavingsUsd || 0);
  const todayCacheSavedVnd = Number(todayObj.cacheSavingsVnd || todayCacheSavedUsd * vndRate);
  const todayCacheHitPct = Number(todayObj.cacheHitRate || 0);
  const todaySteps = Number(todayObj.steps || 0);
  const todaySessions = Number(todayObj.sessions || 0);
  const todayTokens = Number(todayObj.totalTokens || 0);

  const sessionCostUsd = Number(sessObj.totalCostUsd || 0);
  const sessionCostVnd = Number(sessObj.totalCostVnd || sessionCostUsd * vndRate);
  const sessionSteps = Number(sessObj.stepCount || 0);
  const sessionCacheHitPct = Number(sessObj.cacheHitRate || todayCacheHitPct || 0);
  const sessionCacheSavedUsd = Number(sessObj.cacheSavingsUsd || 0);
  const sessionCacheSavedVnd = Number(sessObj.cacheSavingsVnd || sessionCacheSavedUsd * vndRate);

  const lastTurnSteps = Number(lastTurnObj.steps ?? phaseDoc?.lastTurnSteps ?? 0);
  const lastTurnCostUsd = Number(lastTurnObj.costUsd ?? phaseDoc?.lastTurnCostUsd ?? 0);
  const lastTurnCostVnd = Number(lastTurnObj.costVnd ?? phaseDoc?.lastTurnCostVnd ?? lastTurnCostUsd * vndRate);

  const projectId = liveDoc?.activeProject?.id || null;
  const projectName = liveDoc?.activeProject?.name || null;

  return {
    state,
    ageSeconds,
    surface: latestFile?.surface || 'antigravity',
    conversationId: phaseDoc?.conversationId || liveDoc?.activeConversationId || latestFile?.conversationId || null,
    projectId,
    projectName,
    model,
    modelLabel,
    isHeavyModel,
    lastType,
    lastTool,
    activeTool: lastTool,
    turnToolCount: Math.max(0, turnToolCount),
    errorSnippet,
    todayCostUsd,
    todayCostVnd,
    todayCacheSavedUsd,
    todayCacheSavedVnd,
    todayCacheHitPct,
    todayTokens,
    todaySteps,
    todaySessions,
    sessionCostUsd,
    sessionCostVnd,
    sessionSteps,
    sessionCacheHitPct,
    sessionCacheSavedUsd,
    sessionCacheSavedVnd,
    lastTurnSteps,
    lastTurnCostUsd,
    lastTurnCostVnd,
    quotaSource,
    quota5hPct,
    quota7dPct,
    quota5hRemainingPct,
    quota7dRemainingPct,
    reset5hMinutes,
    minRemainingPct,
    quotaLow30,
    planLabel,
    liveMtime,
    phaseSeq,
    agUsageMtime,
    pricingMtime,
    transcriptMtime,
    liveAt,
    currentContextTokens: currentContextTokens || Number(sessObj.peakContextTokens || 0) || null,
    promptPeek
  };
}

function getOverlayDir() {
  return resolveDataFile('overlay');
}

function findOverlayExe() {
  const candidates = [
    path.resolve(__dirname, 'overlay', 'AntigravityChibiOverlay.exe'),
    path.resolve(__dirname, '..', 'dist', 'overlay', 'AntigravityChibiOverlay.exe'),
    path.resolve(__dirname, '..', 'plugin', 'dist', 'overlay', 'AntigravityChibiOverlay.exe'),
    path.join(getOverlayDir(), 'AntigravityChibiOverlay.exe'),
    path.resolve(__dirname, '..', 'dist', 'AntigravityChibiOverlay', 'AntigravityChibiOverlay.exe')
  ];
  for (const fp of candidates) {
    try {
      if (fs.existsSync(fp)) return fp;
    } catch {}
  }
  return null;
}

function getPlatformCapabilities() {
  const isWin = process.platform === 'win32';
  const exe = isWin ? findOverlayExe() : null;
  return {
    platform: process.platform,
    windowOverlaySupported: Boolean(isWin && exe),
    overlayBundled: Boolean(exe)
  };
}

let _lastOverlaySpawnMs = 0;

function launchAntigravityOverlay(opts = {}) {
  if (process.platform !== 'win32') {
    return { launched: false, error: 'Antigravity Window Overlay currently supports Windows 10/11.' };
  }
  const exe = findOverlayExe();
  if (!exe) {
    return { launched: false, error: 'AntigravityChibiOverlay.exe not built yet. Run node scripts/build.mjs --all.' };
  }
  const force = Boolean(opts && opts.force);
  const nowMs = Date.now();
  if (!force && (nowMs - _lastOverlaySpawnMs) < 3500) {
    return { launched: true, exePath: exe, throttled: true };
  }
  _lastOverlaySpawnMs = nowMs;
  if (force) {
    try {
      // Write a wake timestamp into phase.json ONLY on explicit user start so an already-running overlay immediately raises topmost
      const pp = getPhaseStatePath();
      const cur = readJsonSafe(pp, { retries: 1 }).data || {};
      writeJsonAtomic(
        pp,
        { ...(typeof cur === 'object' ? cur : {}), wakeOverlayAtMs: nowMs },
        { keepBackup: false }
      );
    } catch {}
  }
  try {
    const child = spawn(exe, [], {
      cwd: path.dirname(exe),
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });
    child.unref();
    return { launched: true, exePath: exe };
  } catch (err) {
    return { launched: false, error: err?.message || String(err) };
  }
}

function stopAntigravityOverlay() {
  if (process.platform !== 'win32') return { stopped: true };
  _lastOverlaySpawnMs = 0;
  try {
    execFileSync('taskkill', ['/IM', 'AntigravityChibiOverlay.exe', '/F'], { stdio: 'ignore' });
    // Brief settle so rapid OFF -> ON toggle never collides with the terminating process mutex
    const waitBuf = new Int32Array(new SharedArrayBuffer(4));
    Atomics.wait(waitBuf, 0, 0, 90);
  } catch {
    // Already not running
  }
  return { stopped: true };
}

function triggerOverlayPreview(pose, durationMs = 5000) {
  const validPoses = new Set(['idle', 'walk1', 'walk2', 'typing', 'peek', 'thinking', 'working', 'happy', 'alert', 'sleep', 'butt', 'shy']);
  const p = String(pose || '').trim().toLowerCase();
  if (!validPoses.has(p)) return { ok: false, error: 'Invalid pose' };
  const dur = Math.max(1000, Math.min(15000, Number(durationMs) || 5000));
  const pp = getPhaseStatePath();
  const cur = readJsonSafe(pp, { retries: 2 }).data || {};
  const next = {
    ...(typeof cur === 'object' ? cur : {}),
    previewPose: p,
    previewUntilMs: Date.now() + dur,
    previewNonce: Date.now()
  };
  const ok = writeJsonAtomic(pp, next, { keepBackup: false });
  return ok ? { ok: true, pose: p, durationMs: dur } : { ok: false, error: 'Failed to write phase preview' };
}

function notifyOverlayTyping({ text = '', modelId = null, lang = 'vi' } = {}) {
  try {
    const nowMs = Date.now();
    const pp = getPhaseStatePath();
    const cur = readJsonSafe(pp, { retries: 1 }).data || {};
    if (cur.turnActive === true && (cur.phase === 'thinking' || cur.phase === 'working')) {
      return { ok: false, busy: true };
    }
    let draftMeta = null;
    const trimmed = String(text || '').trim();
    if (trimmed.length >= 8) {
      const opt = analyzeAndOptimizePrompt({
        prompt: trimmed,
        currentModel: modelId || cur.modelName || null,
        lang
      });
      const top = opt.findings.find((f) => f.severity === 'high') || opt.findings[0] || null;
      const topId = top ? top.id : null;
      draftMeta = {
        score: opt.score,
        burnLevel: opt.burnLevel,
        topFindingId: topId,
        bubbleKind: (opt.burnLevel === 'high' || opt.score < 65 || (topId && JAGGED_FINDING_IDS.has(topId))) ? 'jagged' : 'oval',
        tipVi: top ? top.fixVi : (opt.recommendedModel?.reasonVi || null)
      };
    }
    const next = {
      ...(typeof cur === 'object' ? cur : {}),
      typingUntilMs: nowMs + 2200,
      typingNonce: nowMs,
      typingDraft: draftMeta
    };
    writeJsonAtomic(pp, next, { keepBackup: false });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

module.exports = {
  ROSTER_CHARACTERS,
  DEFAULT_PET_ID,
  normalizeCompactTranscriptPath,
  getLivePetState,
  getOverlayDir,
  findOverlayExe,
  getPlatformCapabilities,
  launchAntigravityOverlay,
  stopAntigravityOverlay,
  triggerOverlayPreview,
  notifyOverlayTyping
};
