'use strict';

const fs = require('fs');
const path = require('path');
const dns = require('dns');
const net = require('net');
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
  savePricingConfig,
  resolveModel,
  CUSTOM_BOT_ID_RE
} = require('./pricing');
const {
  listTranscriptFiles,
  loadWorkspaceMap,
  loadRegisteredProjects,
  getUsageSummary,
  getConversationCost
} = require('./scanner');
const { getQuotaStatus, getLiveUsageCachePath, readCachedAntigravityUsage } = require('./quota');
const { analyzeAndOptimizePrompt } = require('./optimizer');

const ROSTER_CHARACTERS = ['shin-shiro', 'shin-dino', 'anime-yuki', 'anime-ren', 'anime-paimon', 'anime-elysia', 'anime-pompom'];
const DEFAULT_PET_ID = 'shin-shiro';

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

function resolveModelQuotaFromGroups(groups, modelRaw, nowMs = Date.now()) {
  if (!Array.isArray(groups) || groups.length === 0) return null;
  const lowMod = String(modelRaw || '').toLowerCase();
  const wantClaude = lowMod.includes('claude') || lowMod.includes('gpt');
  const grp =
    groups.find((g) => g && g.id === (wantClaude ? 'claude_gpt' : 'gemini')) ||
    groups.find((g) => g && g.id === 'gemini') ||
    groups[0];
  if (!grp) return null;
  const quotaGroupId = grp.id || (wantClaude ? 'claude_gpt' : 'gemini');
  const quotaGroupLabel = quotaGroupId === 'claude_gpt' ? 'Claude' : 'Gemini';
  let quota5hPct = null;
  let quota7dPct = null;
  let reset5hMinutes = null;
  if (grp.fiveHour) {
    if (Number.isFinite(Number(grp.fiveHour.usedPct))) {
      quota5hPct = Number(Number(grp.fiveHour.usedPct).toFixed(1));
    } else if (Number.isFinite(Number(grp.fiveHour.remainingPct))) {
      quota5hPct = Number(Math.max(0, 100 - Number(grp.fiveHour.remainingPct)).toFixed(1));
    }
    const rMs = grp.fiveHour.resetAt ? Date.parse(grp.fiveHour.resetAt) : null;
    if (rMs && rMs > nowMs) reset5hMinutes = Math.max(1, Math.ceil((rMs - nowMs) / 60000));
  }
  if (grp.weekly) {
    if (Number.isFinite(Number(grp.weekly.usedPct))) {
      quota7dPct = Number(Number(grp.weekly.usedPct).toFixed(1));
    } else if (Number.isFinite(Number(grp.weekly.remainingPct))) {
      quota7dPct = Number(Math.max(0, 100 - Number(grp.weekly.remainingPct)).toFixed(1));
    }
  }
  const quota5hRemainingPct = quota5hPct != null ? Number(Math.max(0, 100 - quota5hPct).toFixed(1)) : null;
  const quota7dRemainingPct = quota7dPct != null ? Number(Math.max(0, 100 - quota7dPct).toFixed(1)) : null;
  const remVals = [quota5hRemainingPct, quota7dRemainingPct].filter((v) => v != null && Number.isFinite(v));
  const minRemainingPct = remVals.length ? Math.min(...remVals) : null;
  return {
    quotaGroupId,
    quotaGroupLabel,
    quota5hPct,
    quota7dPct,
    quota5hRemainingPct,
    quota7dRemainingPct,
    reset5hMinutes,
    minRemainingPct
  };
}

function normalizeScopeKey(val) {
  return String(val || '').trim().toLowerCase().replace(/\\/g, '/').replace(/\/+$/, '');
}

function findProjectBucket(projectsMap, wantId, wantName = '', wantPath = '') {
  if (!projectsMap || typeof projectsMap !== 'object') return null;
  if (wantId && projectsMap[wantId] && typeof projectsMap[wantId] === 'object') {
    return projectsMap[wantId];
  }
  const lowId = normalizeScopeKey(wantId);
  const lowName = normalizeScopeKey(wantName);
  const lowPath = normalizeScopeKey(wantPath);
  for (const [k, v] of Object.entries(projectsMap)) {
    if (!v || typeof v !== 'object') continue;
    const ck = normalizeScopeKey(k);
    const cid = normalizeScopeKey(v.id || v.projectId);
    const cname = normalizeScopeKey(v.name || v.projectName);
    const cpath = normalizeScopeKey(v.folderPath);
    if (lowId && (ck === lowId || cid === lowId || cname === lowId || cpath === lowId)) return v;
    if (lowName && cname && cname === lowName) return v;
    if (lowPath && cpath && cpath === lowPath) return v;
  }
  return null;
}

function resolveProjectInfoByScope(scopeVal, { geminiHome = null, fallbackName = '', fallbackPath = '' } = {}) {
  const clean = String(scopeVal || '').trim();
  if (!clean || clean === 'all') return null;
  const low = normalizeScopeKey(clean);
  try {
    const reg = loadRegisteredProjects(geminiHome) || [];
    const hit = reg.find((p) => {
      return (
        normalizeScopeKey(p.id) === low ||
        normalizeScopeKey(p.name) === low ||
        normalizeScopeKey(p.folderPath) === low
      );
    });
    if (hit) return { id: hit.id, name: hit.name, folderPath: hit.folderPath || '' };
  } catch {}
  try {
    const wsMap = loadWorkspaceMap(geminiHome) || {};
    for (const entry of Object.values(wsMap)) {
      if (!entry || typeof entry !== 'object') continue;
      if (
        normalizeScopeKey(entry.id) === low ||
        normalizeScopeKey(entry.name) === low ||
        normalizeScopeKey(entry.folderPath) === low
      ) {
        return { id: entry.id, name: entry.name || entry.id, folderPath: entry.folderPath || '' };
      }
    }
  } catch {}
  return { id: clean, name: fallbackName || clean, folderPath: fallbackPath || '' };
}

function findNewestProjectTranscript(projectInfo, { geminiHome = null } = {}) {
  if (!projectInfo || !projectInfo.id) return null;
  const wantId = normalizeScopeKey(projectInfo.id);
  const wantName = normalizeScopeKey(projectInfo.name);
  const wantPath = normalizeScopeKey(projectInfo.folderPath);
  try {
    const wsMap = loadWorkspaceMap(geminiHome) || {};
    const files = listTranscriptFiles({ surface: 'all', geminiHome });
    for (const f of files) {
      const m = wsMap[f.conversationId];
      if (!m) continue;
      if (
        normalizeScopeKey(m.id) === wantId ||
        (wantName && normalizeScopeKey(m.name) === wantName) ||
        (wantPath && normalizeScopeKey(m.folderPath) === wantPath)
      ) {
        return f;
      }
    }
  } catch {}
  return null;
}

/**
 * Immediately hydrate `live.json.projects[projectId]` & `phase.json.projects[projectId]` when the user
 * picks a project in the Token Cost dropdown so the Windows Overlay switches in <25ms with zero cross-project bleed.
 */
function syncPetProjectScope(projectScope, { projectName = '', projectPath = '', geminiHome = null } = {}) {
  const clean = String(projectScope || '').trim();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const pp = geminiHome
    ? (process.env.TOKEN_COST_PHASE_PATH || path.join(getPluginDataDir(geminiHome), 'phase.json'))
    : getPhaseStatePath();
  const lp = geminiHome
    ? path.join(getPluginDataDir(geminiHome), 'live.json')
    : getLiveStatePath();

  if (!clean || clean === 'all') {
    try {
      const curPhase = readJsonSafe(pp, { retries: 2 }).data || {};
      writeJsonAtomic(pp, {
        ...(typeof curPhase === 'object' ? curPhase : {}),
        pricingUpdatedAtMs: nowMs
      }, { keepBackup: false });
    } catch {}
    return { scope: 'all', project: null };
  }

  const projInfo = resolveProjectInfoByScope(clean, { geminiHome, fallbackName: projectName, fallbackPath: projectPath });
  if (!projInfo || !projInfo.id) return { scope: 'all', project: null };

  const cfg = loadPricingConfig();
  const vndRate = Number(cfg.settings?.vndPerUsd) || 26075;
  const newestFile = findNewestProjectTranscript(projInfo, { geminiHome });

  let projSession = null;
  let projToday = null;
  try {
    projToday = getUsageSummary({ days: 1, surface: 'all', project: projInfo.id, geminiHome, limitSessions: 5 });
  } catch {}
  try {
    const convId = newestFile?.conversationId || projToday?.sessions?.[0]?.conversationId || null;
    if (convId) {
      projSession = getConversationCost({
        conversationId: convId,
        transcriptPath: newestFile?.transcriptPath || null,
        geminiHome,
        includeSteps: false
      });
    }
  } catch {}

  const resolvedTp = newestFile?.transcriptPath || null;
  const resolvedConvId = projSession?.conversationId || newestFile?.conversationId || null;
  const resolvedModel = projSession?.models?.[0]?.id || null;

  try {
    const curLive = readJsonSafe(lp, { retries: 2 }).data || {};
    const liveProjects = { ...(curLive && typeof curLive === 'object' && curLive.projects && typeof curLive.projects === 'object' ? curLive.projects : {}) };
    const prevProjLive = liveProjects[projInfo.id] && typeof liveProjects[projInfo.id] === 'object' ? liveProjects[projInfo.id] : {};
    const t = projToday?.totals || null;
    liveProjects[projInfo.id] = {
      ...prevProjLive,
      id: projInfo.id,
      name: projInfo.name,
      folderPath: projInfo.folderPath || prevProjLive.folderPath || '',
      updatedAt: nowIso,
      updatedAtMs: Math.max(nowMs, Number(prevProjLive.updatedAtMs) || 0),
      conversationId: resolvedConvId || prevProjLive.conversationId || null,
      transcriptPath: resolvedTp || prevProjLive.transcriptPath || null,
      modelName: resolvedModel || prevProjLive.modelName || null,
      session: projSession
        ? {
            conversationId: projSession.conversationId,
            surface: projSession.surface,
            title: projSession.title,
            stepCount: projSession.stepCount,
            peakContextTokens: projSession.peakContextTokens || 0,
            inputTokens: projSession.inputTokens,
            cacheReadTokens: projSession.cacheReadTokens,
            outputTokens: projSession.outputTokens,
            totalTokens: projSession.totalTokens,
            cacheHitRate: projSession.cacheHitRate,
            totalCostUsd: projSession.totalCostUsd,
            totalCostVnd: projSession.totalCostVnd,
            cacheSavingsUsd: projSession.cacheSavingsUsd,
            cacheSavingsVnd: Math.round((projSession.cacheSavingsUsd || 0) * vndRate),
            models: projSession.models.slice(0, 5)
          }
        : (prevProjLive.session || null),
      today: t
        ? {
            sessions: t.sessions,
            steps: t.steps,
            inputTokens: t.inputTokens,
            cacheReadTokens: t.cacheReadTokens,
            outputTokens: t.outputTokens,
            totalTokens: t.totalTokens,
            cacheHitRate: t.cacheHitRate,
            totalCostUsd: t.totalCostUsd,
            totalCostVnd: t.totalCostVnd,
            cacheSavingsUsd: t.cacheSavingsUsd,
            cacheSavingsVnd: Math.round((t.cacheSavingsUsd || 0) * vndRate)
          }
        : (prevProjLive.today || null)
    };
    writeJsonAtomic(lp, {
      ...(typeof curLive === 'object' ? curLive : {}),
      projects: liveProjects
    }, { keepBackup: false });
  } catch {}

  try {
    const curPhase = readJsonSafe(pp, { retries: 2 }).data || {};
    const phaseProjects = { ...(curPhase && typeof curPhase === 'object' && curPhase.projects && typeof curPhase.projects === 'object' ? curPhase.projects : {}) };
    const prevProjPhase = phaseProjects[projInfo.id] && typeof phaseProjects[projInfo.id] === 'object' ? phaseProjects[projInfo.id] : {};
    phaseProjects[projInfo.id] = {
      ...prevProjPhase,
      projectId: projInfo.id,
      projectName: projInfo.name,
      folderPath: projInfo.folderPath || prevProjPhase.folderPath || '',
      conversationId: prevProjPhase.conversationId || resolvedConvId || null,
      transcriptPath: prevProjPhase.transcriptPath || resolvedTp || null,
      modelName: prevProjPhase.modelName || resolvedModel || null,
      updatedAtMs: Number(prevProjPhase.updatedAtMs) || (newestFile ? Math.round(newestFile.mtimeMs) : nowMs)
    };
    writeJsonAtomic(pp, {
      ...(typeof curPhase === 'object' ? curPhase : {}),
      projects: phaseProjects,
      pricingUpdatedAtMs: nowMs
    }, { keepBackup: false });
  } catch {}

  return { scope: projInfo.id, project: projInfo };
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
function getLivePetState({ geminiHome = null, plan = null, includeQuota = true, project = null } = {}) {
  const nowMs = Date.now();
  const cfg = loadPricingConfig();
  const vndRate = Number(cfg.settings?.vndPerUsd) || 26075;

  const explicitProj = (typeof project === 'string' && project.trim() && project.trim() !== 'all')
    ? project.trim()
    : null;
  const savedScope = (!geminiHome && typeof cfg.settings?.pet?.projectScope === 'string' && cfg.settings.pet.projectScope.trim() && cfg.settings.pet.projectScope.trim() !== 'all')
    ? cfg.settings.pet.projectScope.trim()
    : null;
  const scopedProjectId = explicitProj || (project === 'all' ? null : savedScope);
  const scopedProjectInfo = scopedProjectId
    ? resolveProjectInfoByScope(scopedProjectId, {
        geminiHome,
        fallbackName: cfg.settings?.pet?.projectScopeName || '',
        fallbackPath: cfg.settings?.pet?.projectScopePath || ''
      })
    : null;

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

  let rawPhaseDoc = null;
  let phaseFileMtime = 0;
  try {
    const pp = geminiHome
      ? (process.env.TOKEN_COST_PHASE_PATH || path.join(getPluginDataDir(geminiHome), 'phase.json'))
      : getPhaseStatePath();
    if (fs.existsSync(pp)) {
      phaseFileMtime = Math.round(fs.statSync(pp).mtimeMs);
      const parsedPhase = readJsonSafe(pp, { retries: 2 }).data;
      if (parsedPhase && typeof parsedPhase === 'object') {
        rawPhaseDoc = parsedPhase;
      }
    }
  } catch {}

  let rawLiveDoc = null;
  try {
    const lp = geminiHome
      ? path.join(getPluginDataDir(geminiHome), 'live.json')
      : getLiveStatePath();
    if (fs.existsSync(lp)) {
      const st = fs.statSync(lp);
      liveMtime = Math.round(st.mtimeMs);
      const parsedLive = readJsonSafe(lp, { retries: 2 }).data;
      if (parsedLive && typeof parsedLive === 'object') {
        rawLiveDoc = parsedLive;
        liveAt = parsedLive.updatedAt || '';
      }
    }
  } catch {}

  let scopedLiveBucket = null;
  if (scopedProjectInfo) {
    scopedLiveBucket = findProjectBucket(
      rawLiveDoc?.projects,
      scopedProjectInfo.id,
      scopedProjectInfo.name,
      scopedProjectInfo.folderPath
    );
    const scopedPhaseBucket = findProjectBucket(
      rawPhaseDoc?.projects,
      scopedProjectInfo.id,
      scopedProjectInfo.name,
      scopedProjectInfo.folderPath
    );
    if (scopedPhaseBucket) {
      phaseDoc = scopedPhaseBucket;
      phaseSeq = Number(scopedPhaseBucket.seq) || Number(rawPhaseDoc?.seq) || 0;
      const ts = Number(scopedPhaseBucket.updatedAtMs) || Date.parse(scopedPhaseBucket.updatedAt || '');
      phaseUpdatedMs = Number.isFinite(ts) && ts > 0 ? ts : phaseFileMtime;
    } else if (
      rawPhaseDoc &&
      normalizeScopeKey(rawPhaseDoc.projectId || rawPhaseDoc.projectName) === normalizeScopeKey(scopedProjectInfo.id)
    ) {
      phaseDoc = rawPhaseDoc;
      phaseSeq = Number(rawPhaseDoc.seq) || 0;
      const ts = Number(rawPhaseDoc.updatedAtMs) || Date.parse(rawPhaseDoc.updatedAt || '');
      phaseUpdatedMs = Number.isFinite(ts) && ts > 0 ? ts : phaseFileMtime;
    }
    if (scopedLiveBucket) {
      liveDoc = {
        ...rawLiveDoc,
        activeProject: {
          id: scopedLiveBucket.id || scopedProjectInfo.id,
          name: scopedLiveBucket.name || scopedProjectInfo.name,
          folderPath: scopedLiveBucket.folderPath || scopedProjectInfo.folderPath || ''
        },
        activeConversationId: scopedLiveBucket.conversationId || null,
        modelName: scopedLiveBucket.modelName || null,
        activeSession: scopedLiveBucket.session || null,
        today: scopedLiveBucket.today || null,
        lastTurn: scopedLiveBucket.lastTurn || null
      };
      liveAt = scopedLiveBucket.updatedAt || liveAt;
    } else if (
      rawLiveDoc?.activeProject &&
      normalizeScopeKey(rawLiveDoc.activeProject.id) === normalizeScopeKey(scopedProjectInfo.id)
    ) {
      liveDoc = rawLiveDoc;
    } else {
      liveDoc = {
        quota: rawLiveDoc?.quota || null,
        activeProject: scopedProjectInfo,
        activeConversationId: null,
        modelName: null,
        activeSession: null,
        today: null,
        lastTurn: null
      };
    }
  } else {
    liveDoc = rawLiveDoc;
    if (rawPhaseDoc) {
      phaseDoc = rawPhaseDoc;
      phaseSeq = Number(rawPhaseDoc.seq) || 0;
      const ts = Number(rawPhaseDoc.updatedAtMs) || Date.parse(rawPhaseDoc.updatedAt || '');
      phaseUpdatedMs = Number.isFinite(ts) && ts > 0 ? ts : phaseFileMtime;
    }
  }

  let latestFile = null;
  if (scopedProjectInfo) {
    const candidateTp = phaseDoc?.transcriptPath || scopedLiveBucket?.transcriptPath || null;
    if (candidateTp) latestFile = buildFastTranscriptMeta(candidateTp);
    if (!latestFile) latestFile = findNewestProjectTranscript(scopedProjectInfo, { geminiHome });
  } else {
    if (phaseDoc?.transcriptPath && (nowMs - phaseUpdatedMs) <= 60_000) {
      latestFile = buildFastTranscriptMeta(phaseDoc.transcriptPath);
    }
    if (!latestFile) {
      const files = listTranscriptFiles({ surface: 'all', geminiHome });
      latestFile = files[0] || null;
    }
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

  // Real Quota resolution strictly matching THIS project's active model family (Claude vs Gemini!)
  let quotaSource = liveDoc?.quota?.quotaSource || 'unavailable';
  let quotaGroupId = null;
  let quotaGroupLabel = null;
  let quota5hPct = null;
  let quota7dPct = null;
  let reset5hMinutes = null;
  let planLabel = liveDoc?.quota?.planLabel || cfg.settings.subscriptionPlan.toUpperCase();

  if (includeQuota) {
    try {
      const q = getQuotaStatus({ plan: plan || null, geminiHome });
      quotaSource = q.quotaSource;
      planLabel = q.plan.label;
      const byGrp = resolveModelQuotaFromGroups(q.liveUsage?.groups, model, nowMs);
      if (byGrp) {
        quotaGroupId = byGrp.quotaGroupId;
        quotaGroupLabel = byGrp.quotaGroupLabel;
        quota5hPct = byGrp.quota5hPct;
        quota7dPct = byGrp.quota7dPct;
        reset5hMinutes = byGrp.reset5hMinutes;
      } else {
        quota5hPct = q.window5h.enabled && q.window5h.pct != null ? Number(q.window5h.pct.toFixed(1)) : null;
        quota7dPct = q.window7d.pct != null ? Number(q.window7d.pct.toFixed(1)) : null;
        reset5hMinutes = q.window5h.nextReleaseInMinutes ?? null;
      }
    } catch {}
  } else {
    const cachedLiveUsage = !geminiHome ? readCachedAntigravityUsage() : null;
    const grpFromCache = cachedLiveUsage?.groups ? resolveModelQuotaFromGroups(cachedLiveUsage.groups, model, nowMs) : null;
    if (grpFromCache) {
      quotaSource = cachedLiveUsage.stale ? 'antigravity_cached' : 'antigravity_live';
      quotaGroupId = grpFromCache.quotaGroupId;
      quotaGroupLabel = grpFromCache.quotaGroupLabel;
      quota5hPct = grpFromCache.quota5hPct;
      quota7dPct = grpFromCache.quota7dPct;
      reset5hMinutes = grpFromCache.reset5hMinutes;
    } else if (liveDoc?.quota?.groups) {
      const grpFromLive = resolveModelQuotaFromGroups(liveDoc.quota.groups, model, nowMs);
      if (grpFromLive) {
        quotaGroupId = grpFromLive.quotaGroupId;
        quotaGroupLabel = grpFromLive.quotaGroupLabel;
        quota5hPct = grpFromLive.quota5hPct;
        quota7dPct = grpFromLive.quota7dPct;
        reset5hMinutes = grpFromLive.reset5hMinutes;
      }
    } else if (liveDoc?.quota) {
      if (liveDoc.quota.pct5h != null && Number.isFinite(Number(liveDoc.quota.pct5h))) {
        quota5hPct = Number(Number(liveDoc.quota.pct5h).toFixed(1));
      }
      if (liveDoc.quota.pct7d != null && Number.isFinite(Number(liveDoc.quota.pct7d))) {
        quota7dPct = Number(Number(liveDoc.quota.pct7d).toFixed(1));
      }
      reset5hMinutes = liveDoc.quota.nextReleaseInMinutes ?? null;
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

  const projectId = scopedProjectInfo?.id || liveDoc?.activeProject?.id || null;
  const projectName = scopedProjectInfo?.name || liveDoc?.activeProject?.name || null;

  let overlayHealth = null;
  try {
    const aliveFp = geminiHome
      ? path.join(getPluginDataDir(geminiHome), 'overlay-alive.json')
      : resolveDataFile('overlay-alive.json');
    const ad = readJsonSafe(aliveFp, { retries: 1 }).data;
    if (ad && typeof ad === 'object') {
      const pid = Number(ad.pid) || 0;
      const alive = pid > 0 && isPidAlive(pid);
      overlayHealth = {
        running: alive,
        pid,
        rev: Number(ad.rev) || 0,
        ramMb: Number(ad.ramMb) || 0,
        privMb: Number(ad.privMb) || 0,
        budgetMb: Number(ad.budgetMb) || 85,
        activeCount: Math.max(1, Math.min(5, Number(ad.activeCount) || 1)),
        maxCount: 5,
        cachedBots: Number(ad.cachedBots) || 1,
        cachedFrames: Number(ad.cachedFrames) || 1,
        decodePx: Number(ad.decodePx) || 168,
        fps: Number(ad.fps) || 15,
        sysRamPct: Number(ad.sysRamPct) || 0,
        ecoMode: Boolean(ad.ecoMode),
        guarded: Boolean(ad.guarded),
        projectScope: ad.projectScope || 'all',
        routingMode: ad.routingMode || 'global',
        boundWindows: Number(ad.boundWindows) || 0,
        activeProjectId: ad.activeProjectId || '',
        activeProjectName: ad.activeProjectName || '',
        quotaGroup: ad.quotaGroup || ''
      };
    }
  } catch {}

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
    quotaGroupId,
    quotaGroupLabel,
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
    promptPeek,
    overlayHealth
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
const OVERLAY_REV = 266;

function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === 'EPERM');
  }
}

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
  try {
    const pp = getPhaseStatePath();
    const cur = readJsonSafe(pp, { retries: 2 }).data || {};
    const nextPhase = {
      ...(typeof cur === 'object' ? cur : {}),
      requiredOverlayRev: OVERLAY_REV,
      pricingUpdatedAtMs: nowMs
    };
    if (force) nextPhase.wakeOverlayAtMs = nowMs;
    writeJsonAtomic(pp, nextPhase, { keepBackup: false });
  } catch {}

  const aliveFp = resolveDataFile('overlay-alive.json');
  const aliveDoc = readJsonSafe(aliveFp, { retries: 4 }).data;
  const alivePid = Number(aliveDoc?.pid) || 0;
  const aliveRev = Number(aliveDoc?.rev) || 0;
  if (aliveRev === OVERLAY_REV && isPidAlive(alivePid)) {
    return { launched: true, exePath: exe, alreadyRunning: true, pid: alivePid };
  }

  // Only kill when an explicitly known outdated revision is running (never kill on transient read miss!)
  if (aliveRev > 0 && aliveRev !== OVERLAY_REV) {
    try {
      execFileSync('taskkill', ['/IM', 'AntigravityChibiOverlay.exe', '/F'], { stdio: 'ignore' });
      const waitBuf = new Int32Array(new SharedArrayBuffer(4));
      Atomics.wait(waitBuf, 0, 0, 90);
    } catch {}
  }

  if (!force && (nowMs - _lastOverlaySpawnMs) < 3500) {
    return { launched: true, exePath: exe, throttled: true };
  }
  _lastOverlaySpawnMs = nowMs;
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

const CANONICAL_POSES = [
  'idle', 'walk1', 'walk2', 'typing', 'peek',
  'thinking', 'working', 'happy', 'alert', 'sleep',
  'butt', 'shy'
];

const POSE_FALLBACK_ORDER = {
  idle: ['idle'],
  walk1: ['walk1', 'walk2', 'working', 'idle'],
  walk2: ['walk2', 'walk1', 'working', 'idle'],
  typing: ['typing', 'working', 'walk1', 'idle'],
  peek: ['peek', 'thinking', 'idle'],
  thinking: ['thinking', 'peek', 'idle'],
  working: ['working', 'typing', 'walk1', 'idle'],
  happy: ['happy', 'shy', 'idle'],
  alert: ['alert', 'peek', 'idle'],
  sleep: ['sleep', 'idle'],
  butt: ['butt', 'happy', 'walk2', 'idle'],
  shy: ['shy', 'happy', 'idle']
};

function getCustomChibisDir(opts = {}) {
  if (opts && opts.geminiHome) {
    return path.join(opts.geminiHome, 'plugin_data', 'token-cost', 'custom-bots');
  }
  return resolveDataFile('custom-bots');
}

function sanitizeHexColor(hex, fallback = '#F472B6') {
  if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return hex.trim().toUpperCase();
  }
  return fallback;
}

function softChipBgFromHex(hex) {
  const clean = sanitizeHexColor(hex);
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const mix = (c) => Math.min(255, Math.round(c * 0.18 + 255 * 0.82)).toString(16).padStart(2, '0');
  return `#${mix(r)}${mix(g)}${mix(b)}`.toUpperCase();
}

function decodeDataUrlBuffer(dataUrl, maxBytes = 650 * 1024) {
  if (typeof dataUrl !== 'string') return null;
  const trimmed = dataUrl.trim();
  const m = trimmed.match(/^data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/=\s]+)$/);
  if (m) {
    const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
    if (buf.length === 0 || buf.length > maxBytes) return null;
    return { mime: `image/${m[1]}`, ext: m[1] === 'jpeg' ? 'jpg' : m[1], buf };
  }
  const svgB64 = trimmed.match(/^data:image\/svg\+xml(?:;charset=utf-?8)?;base64,([A-Za-z0-9+/=\s]+)$/i);
  const svgUtf = trimmed.match(/^data:image\/svg\+xml(?:;(?:charset=)?utf-?8)?,(.+)$/is);
  if (svgB64 || svgUtf) {
    let rawSvg = '';
    try {
      rawSvg = svgB64 ? Buffer.from(svgB64[1].replace(/\s+/g, ''), 'base64').toString('utf8') : decodeURIComponent(svgUtf[1]);
    } catch {
      return null;
    }
    const buf = Buffer.from(rawSvg, 'utf8');
    if (buf.length === 0 || buf.length > maxBytes) return null;
    // Strict SVG XSS guard with word boundary so valid attributes never false-positive
    if (!/<svg[\s>]/i.test(rawSvg) || /<script|\bon[a-z]+\s*=|javascript:|<foreignObject|<iframe/i.test(rawSvg)) {
      return null;
    }
    return { mime: 'image/svg+xml', ext: 'svg', buf };
  }
  return null;
}

function listCustomChibis({ includeActiveSheetFor = null, geminiHome = null } = {}) {
  const root = getCustomChibisDir({ geminiHome });
  if (!fs.existsSync(root)) return [];
  const items = [];
  let entries = [];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return [];
  }

  for (const ent of entries) {
    if (!ent.isDirectory() || !CUSTOM_BOT_ID_RE.test(ent.name)) continue;
    const metaFp = path.join(root, ent.name, 'meta.json');
    const meta = readJsonSafe(metaFp, { retries: 1 }).data;
    if (!meta || typeof meta !== 'object' || meta.id !== ent.name) continue;
    const includeFull = includeActiveSheetFor && ent.name === includeActiveSheetFor;
    items.push({
      id: meta.id,
      name: String(meta.name || 'Chibi Riêng').slice(0, 24),
      subtitle: String(meta.subtitle || 'Nhân vật tự tạo').slice(0, 36),
      accent: sanitizeHexColor(meta.accent, '#F472B6'),
      chipBg: sanitizeHexColor(meta.chipBg, softChipBgFromHex(meta.accent || '#F472B6')),
      catchphrase: String(meta.catchphrase || '').slice(0, 80),
      sockets: meta.sockets && typeof meta.sockets === 'object' ? meta.sockets : null,
      modularSpec: meta.modularSpec && typeof meta.modularSpec === 'object' ? meta.modularSpec : null,
      thumbDataUrl: typeof meta.thumbDataUrl === 'string' ? meta.thumbDataUrl : null,
      sheetDataUrl: includeFull && typeof meta.sheetDataUrl === 'string' ? meta.sheetDataUrl : null,
      updatedAt: meta.updatedAt || null
    });
  }

  items.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  return items;
}

function getCustomChibi(id, opts = {}) {
  const cleanId = String(id || '').trim().toLowerCase();
  if (!CUSTOM_BOT_ID_RE.test(cleanId)) return null;
  const dir = path.join(getCustomChibisDir(opts), cleanId);
  const meta = readJsonSafe(path.join(dir, 'meta.json'), { retries: 2 }).data;
  if (!meta || typeof meta !== 'object') return null;
  return meta;
}

function touchCustomRegistrySignal(opts = {}) {
  if (opts && opts.geminiHome) return;
  try {
    const pp = getPhaseStatePath();
    const cur = readJsonSafe(pp, { retries: 1 }).data || {};
    writeJsonAtomic(
      pp,
      { ...(typeof cur === 'object' ? cur : {}), customBotsUpdatedAtMs: Date.now() },
      { keepBackup: false }
    );
  } catch {}
}

function saveCustomChibi(payload = {}, opts = {}) {
  let id = typeof payload.id === 'string' ? payload.id.trim().toLowerCase() : '';
  if (!CUSTOM_BOT_ID_RE.test(id)) {
    id = `u-${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`.replace(/[^a-z0-9_-]/g, '');
  }

  const root = getCustomChibisDir(opts);
  fs.mkdirSync(root, { recursive: true });
  const existing = listCustomChibis({ geminiHome: opts?.geminiHome || null });
  if (!existing.some((x) => x.id === id) && existing.length >= 16) {
    throw new Error('Maximum of 16 custom chibi characters reached. Delete an unused character first.');
  }

  const posePngs =
    (payload.posePngs && typeof payload.posePngs === 'object' ? payload.posePngs : null) ||
    (payload.frames && typeof payload.frames === 'object' ? payload.frames : null) ||
    {};
  const decodedPoses = {};
  for (const pose of CANONICAL_POSES) {
    if (posePngs[pose]) {
      const dec = decodeDataUrlBuffer(posePngs[pose], 650 * 1024);
      if (dec && dec.ext === 'png') {
        decodedPoses[pose] = { buf: dec.buf, dataUrl: posePngs[pose] };
      }
    }
  }

  if (!decodedPoses.idle) {
    const firstPose = Object.values(decodedPoses)[0];
    if (firstPose) decodedPoses.idle = firstPose;
  }
  if (!decodedPoses.idle) {
    throw new Error('At least the base Idle frame (PNG) is required to create a custom chibi.');
  }

  const sheetDataUrl = typeof payload.sheetDataUrl === 'string' ? payload.sheetDataUrl.trim() : '';
  const decSheet = decodeDataUrlBuffer(sheetDataUrl, 2560 * 1024);
  if (!decSheet) {
    throw new Error('Valid composite sprite strip (sheetDataUrl) is required.');
  }

  const thumbDataUrl = typeof payload.thumbDataUrl === 'string' && decodeDataUrlBuffer(payload.thumbDataUrl, 180 * 1024)
    ? payload.thumbDataUrl.trim()
    : decodedPoses.idle.dataUrl;

  const botDir = path.join(root, id);
  fs.mkdirSync(botDir, { recursive: true });

  // Write all 12 320x320 PNG frames so Windows AntigravityChibiOverlay.exe loads custom bots natively!
  for (const pose of CANONICAL_POSES) {
    const order = POSE_FALLBACK_ORDER[pose] || ['idle'];
    let chosen = decodedPoses.idle;
    for (const cand of order) {
      if (decodedPoses[cand]) {
        chosen = decodedPoses[cand];
        break;
      }
    }
    const outFp = path.join(botDir, `${pose}.png`);
    const tmpFp = `${outFp}.tmp.${process.pid}`;
    fs.writeFileSync(tmpFp, chosen.buf);
    fs.renameSync(tmpFp, outFp);
  }

  const cleanSockets = {};
  if (payload.sockets && typeof payload.sockets === 'object') {
    for (const pose of CANONICAL_POSES) {
      const arr = payload.sockets[pose];
      if (Array.isArray(arr) && arr.length >= 2) {
        const sx = Math.max(0.15, Math.min(0.85, Number(arr[0]) || 0.5));
        const sy = Math.max(0.01, Math.min(0.45, Number(arr[1]) || 0.08));
        cleanSockets[pose] = [Number(sx.toFixed(3)), Number(sy.toFixed(3))];
      }
    }
  }

  const accent = sanitizeHexColor(payload.accent, '#F472B6');
  const nowIso = new Date().toISOString();
  const prevMeta = readJsonSafe(path.join(botDir, 'meta.json'), { retries: 1 }).data;
  let cleanModularSpec = null;
  if (payload.modularSpec && typeof payload.modularSpec === 'object') {
    const allowedKeys = ['archetype', 'outfitStyle', 'headStyle', 'eyeStyle', 'mouthStyle', 'gearProp', 'suitColor', 'hairColor', 'hairTipColor', 'eyeColor', 'skinTone'];
    const tmpSpec = {};
    for (const k of allowedKeys) {
      if (typeof payload.modularSpec[k] === 'string' && payload.modularSpec[k].trim()) {
        tmpSpec[k] = payload.modularSpec[k].trim().slice(0, 24);
      }
    }
    if (Object.keys(tmpSpec).length >= 3) cleanModularSpec = tmpSpec;
  }
  const meta = {
    id,
    name: String(payload.name || 'Chibi Riêng').replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, 24) || 'Chibi Riêng',
    subtitle: String(payload.subtitle || 'Chibi Tự Tạo').replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, 36) || 'Chibi Tự Tạo',
    accent,
    chipBg: softChipBgFromHex(accent),
    catchphrase: String(payload.catchphrase || '').replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, 80),
    sockets: cleanSockets,
    modularSpec: cleanModularSpec,
    uploadedPoses: Object.keys(decodedPoses),
    thumbDataUrl,
    sheetDataUrl,
    createdAt: prevMeta?.createdAt || nowIso,
    updatedAt: nowIso
  };

  writeJsonAtomic(path.join(botDir, 'meta.json'), meta, { keepBackup: false });

  if (payload.activate !== false && !(opts && opts.geminiHome)) {
    savePricingConfig({ settings: { pet: { skin: id } } });
  }
  touchCustomRegistrySignal(opts);

  return {
    ok: true,
    saved: meta,
    item: meta,
    customChibis: listCustomChibis({ includeActiveSheetFor: id, geminiHome: opts?.geminiHome || null })
  };
}

function deleteCustomChibi(id, opts = {}) {
  const cleanId = String(id || '').trim().toLowerCase();
  if (!CUSTOM_BOT_ID_RE.test(cleanId)) {
    throw new Error('Invalid custom chibi ID.');
  }
  const botDir = path.join(getCustomChibisDir(opts), cleanId);
  if (fs.existsSync(botDir)) {
    fs.rmSync(botDir, { recursive: true, force: true });
  }
  let activeSkin = 'shin-shiro';
  if (!(opts && opts.geminiHome)) {
    const cfg = loadPricingConfig();
    activeSkin = cfg.settings?.pet?.skin || 'shin-shiro';
    const curSquad = Array.isArray(cfg.settings?.pet?.squad) ? cfg.settings.pet.squad : [];
    const nextSquad = curSquad.filter((sid) => sid !== cleanId);
    const petPatch = {};
    if (activeSkin === cleanId) {
      activeSkin = 'shin-shiro';
      petPatch.skin = 'shin-shiro';
    }
    if (nextSquad.length !== curSquad.length) {
      petPatch.squad = nextSquad;
    }
    if (Object.keys(petPatch).length > 0) {
      savePricingConfig({ settings: { pet: petPatch } });
    }
  }
  touchCustomRegistrySignal(opts);
  return {
    ok: true,
    deletedId: cleanId,
    activeSkin,
    customChibis: listCustomChibis({ includeActiveSheetFor: activeSkin, geminiHome: opts?.geminiHome || null })
  };
}

function exportCustomChibiPack(id, opts = {}) {
  const cleanId = String(id || '').trim().toLowerCase();
  const meta = getCustomChibi(cleanId, opts);
  if (!meta) throw new Error('Custom chibi not found.');
  const botDir = path.join(getCustomChibisDir(opts), cleanId);
  const posePngs = {};
  for (const pose of CANONICAL_POSES) {
    const fp = path.join(botDir, `${pose}.png`);
    if (fs.existsSync(fp)) {
      posePngs[pose] = `data:image/png;base64,${fs.readFileSync(fp).toString('base64')}`;
    }
  }
  const pack = {
    format: 'ag-token-cost-chibipack',
    version: 1,
    exportedAt: new Date().toISOString(),
    name: meta.name,
    subtitle: meta.subtitle,
    accent: meta.accent,
    catchphrase: meta.catchphrase,
    sockets: meta.sockets || {},
    modularSpec: meta.modularSpec || null,
    thumbDataUrl: meta.thumbDataUrl,
    sheetDataUrl: meta.sheetDataUrl,
    frames: posePngs,
    posePngs
  };
  return {
    ok: true,
    pack,
    character: pack
  };
}

function isPrivateIpAddress(ip) {
  const s = String(ip || '').trim().toLowerCase();
  if (!s) return true;
  if (net.isIPv4(s)) {
    const parts = s.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(s)) {
    if (s === '::1' || s === '::' || s.startsWith('fe80:') || s.startsWith('fc') || s.startsWith('fd')) return true;
    if (s.startsWith('::ffff:')) return isPrivateIpAddress(s.slice(7));
    return false;
  }
  return true;
}

async function assertSafePublicHttpsUrl(rawUrl) {
  let u;
  try {
    u = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Link không hợp lệ. Hãy dán đường dẫn bắt đầu bằng https://');
  }
  if (u.protocol !== 'https:') {
    throw new Error('Chỉ hỗ trợ link ảnh an toàn (https://).');
  }
  const host = (u.hostname || '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Không hỗ trợ địa chỉ nội bộ.');
  }
  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) throw new Error('Không hỗ trợ địa chỉ IP nội bộ.');
    return u.toString();
  }
  const addrs = await dns.promises.lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error('Không thể phân giải tên miền từ link này.');
  for (const rec of addrs) {
    if (isPrivateIpAddress(rec.address)) {
      throw new Error('Link trỏ về địa chỉ mạng nội bộ không được phép.');
    }
  }
  return u.toString();
}

function extractOgImageUrl(html, baseUrl) {
  const snippet = String(html || '').slice(0, 140000);
  const patterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/i,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i
  ];
  for (const re of patterns) {
    const m = snippet.match(re);
    if (m && m[1]) {
      try {
        const clean = m[1].replace(/&amp;/g, '&').trim();
        return new URL(clean, baseUrl).toString();
      } catch {}
    }
  }
  return null;
}

async function fetchRemoteChibiImage(rawUrl, depth = 0) {
  if (depth > 1) {
    return {
      ok: false,
      error: 'Không tìm thấy ảnh gốc từ link này. Hãy chuột phải ảnh -> "Sao chép hình ảnh" (Copy image) rồi nhấn Ctrl+V.'
    };
  }
  let safeUrl;
  try {
    safeUrl = await assertSafePublicHttpsUrl(rawUrl);
  } catch (err) {
    return { ok: false, error: err?.message || 'Link ảnh không hợp lệ.' };
  }

  let res;
  let currentUrl = safeUrl;
  try {
    for (let hop = 0; hop < 4; hop++) {
      res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'AntigravityTokenCost/2.5 (ChibiImporter)',
          Accept: 'image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.9,text/html;q=0.5'
        }
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) break;
        const nextUrl = new URL(loc, currentUrl).toString();
        currentUrl = await assertSafePublicHttpsUrl(nextUrl);
        continue;
      }
      break;
    }
  } catch (err) {
    return {
      ok: false,
      error: err?.message && /nội bộ|https/i.test(err.message)
        ? err.message
        : 'Hết thời gian tải link này. Hãy chuột phải ảnh -> "Sao chép hình ảnh" (Copy image) rồi nhấn Ctrl+V.'
    };
  }

  if (!res || !res.ok) {
    return {
      ok: false,
      error: `Trang đích trả mã ${res?.status || 'ERR'} (chặn tải trực tiếp). Hãy chuột phải ảnh -> "Sao chép hình ảnh" rồi nhấn Ctrl+V!`
    };
  }

  const ct = String(res.headers.get('content-type') || '').toLowerCase();
  const maxBytes = 5 * 1024 * 1024;
  const arrBuf = await res.arrayBuffer();
  if (arrBuf.byteLength === 0 || arrBuf.byteLength > maxBytes) {
    return { ok: false, error: 'Ảnh rỗng hoặc vượt quá giới hạn 5 MB.' };
  }
  const buf = Buffer.from(arrBuf);

  if (ct.startsWith('image/')) {
    const mime = ct.split(';')[0].trim();
    if (mime === 'image/svg+xml') {
      const svgText = buf.toString('utf8');
      if (!/<svg[\s>]/i.test(svgText) || /<script|\bon[a-z]+\s*=|javascript:|<foreignObject|<iframe/i.test(svgText)) {
        return { ok: false, error: 'File SVG chứa thẻ không an toàn.' };
      }
    }
    return {
      ok: true,
      mime,
      bytes: buf.length,
      sourceUrl: currentUrl,
      dataUrl: `data:${mime};base64,${buf.toString('base64')}`
    };
  }

  if (ct.includes('text/html') && depth === 0) {
    const html = buf.toString('utf8');
    const ogUrl = extractOgImageUrl(html, res.url || safeUrl);
    if (ogUrl) {
      return fetchRemoteChibiImage(ogUrl, depth + 1);
    }
  }

  return {
    ok: false,
    error: 'Link không trỏ thẳng tới file ảnh (hoặc bị trang chặn). Mẹo nhanh: chuột phải vào ảnh -> "Sao chép hình ảnh" rồi bấm Ctrl+V ngay tại đây!'
  };
}

module.exports = {
  ROSTER_CHARACTERS,
  DEFAULT_PET_ID,
  CANONICAL_POSES,
  normalizeCompactTranscriptPath,
  resolveModelQuotaFromGroups,
  syncPetProjectScope,
  getLivePetState,
  getOverlayDir,
  getCustomChibisDir,
  findOverlayExe,
  getPlatformCapabilities,
  launchAntigravityOverlay,
  stopAntigravityOverlay,
  triggerOverlayPreview,
  notifyOverlayTyping,
  listCustomChibis,
  getCustomChibi,
  saveCustomChibi,
  deleteCustomChibi,
  exportCustomChibiPack,
  fetchRemoteChibiImage
};
