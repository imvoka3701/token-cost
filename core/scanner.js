'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  loadPricingConfig,
  calculateStepCost,
  estimateTokensFromText,
  getWorkspaceMapPath
} = require('./pricing');

const SURFACES = [
  { id: 'antigravity', label: 'Antigravity App', dir: 'antigravity' },
  { id: 'antigravity-ide', label: 'Antigravity IDE', dir: 'antigravity-ide' },
  { id: 'antigravity-cli', label: 'Antigravity CLI', dir: 'antigravity-cli' }
];

const OUTSIDE_PROJECT = {
  id: 'outside-of-project',
  name: 'Outside of Project',
  folderPath: ''
};

// In-memory cache keyed by filepath -> { mtimeMs, size, projectsSig, parsed }
const _fileCache = new Map();

function normalizePathStr(p) {
  if (!p || typeof p !== 'string') return '';
  let s = p.trim();
  if (/^file:\/\//i.test(s)) {
    try {
      s = decodeURIComponent(s.replace(/^file:\/\/\/?/i, ''));
    } catch {
      s = s.replace(/^file:\/\/\/?/i, '');
    }
  }
  s = s.replace(/\\+/g, '/').replace(/\/+$/, '');
  // On Windows strip leading slash before drive letter (e.g. /d:/foo -> d:/foo)
  if (/^\/[a-zA-Z]:\//.test(s)) s = s.slice(1);
  return s;
}

function getSurfaceBrainDirs(geminiHome) {
  const root = geminiHome || path.join(os.homedir(), '.gemini');
  return SURFACES.map((s) => ({
    ...s,
    brainDir: path.join(root, s.dir, 'brain')
  }));
}

/**
 * Load all user projects registered in ~/.gemini/config/projects/*.json
 * Supports both direct folderUri and gitFolder.folderUri resources.
 */
function loadRegisteredProjects(geminiHome) {
  const root = geminiHome || path.join(os.homedir(), '.gemini');
  const projDir = path.join(root, 'config', 'projects');
  const projects = [];
  if (!fs.existsSync(projDir)) return projects;

  let files;
  try {
    files = fs.readdirSync(projDir);
  } catch {
    return projects;
  }

  for (const fn of files) {
    if (!fn.endsWith('.json')) continue;
    try {
      const p = JSON.parse(fs.readFileSync(path.join(projDir, fn), 'utf8'));
      if (!p || typeof p !== 'object' || p.sidecar) continue;
      const rawUris = (p.projectResources?.resources || [])
        .map((r) => r?.folderUri || r?.gitFolder?.folderUri)
        .filter(Boolean);
      const folders = rawUris.map((u) => normalizePathStr(u)).filter(Boolean);
      const foldersLower = folders.map((f) => f.toLowerCase());
      projects.push({
        id: p.id || fn.replace(/\.json$/, ''),
        name: p.name || (folders[0] ? path.basename(folders[0]) : p.id),
        folderPath: folders[0] || '',
        folders,
        foldersLower
      });
    } catch {
      // Ignore malformed project JSON.
    }
  }

  return projects;
}

function loadWorkspaceMap() {
  const fp = getWorkspaceMapPath();
  try {
    if (fs.existsSync(fp)) {
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore malformed file.
  }
  return {};
}

function resolveProjectByFolder(folderPath, projects) {
  const norm = normalizePathStr(folderPath);
  if (!norm) return null;
  const lower = norm.toLowerCase();
  const list = projects || loadRegisteredProjects();

  let best = null;
  let bestLen = -1;
  for (const p of list) {
    for (const fl of p.foldersLower || []) {
      if (!fl) continue;
      if ((lower === fl || lower.startsWith(fl + '/')) && fl.length > bestLen) {
        best = p;
        bestLen = fl.length;
      }
    }
  }
  if (best) {
    return {
      id: best.id,
      name: best.name,
      folderPath: best.folderPath || norm
    };
  }

  // Ad-hoc workspace folder (e.g. opened in Antigravity IDE outside registered projects)
  const base = norm.split('/').filter(Boolean).pop() || norm;
  const slug = 'ws:' + lower;
  return {
    id: slug,
    name: base,
    folderPath: norm
  };
}

function recordConversationWorkspace({ conversationId, workspacePaths, cwd, geminiHome = null } = {}) {
  if (!conversationId) return null;
  const rawFolder = (Array.isArray(workspacePaths) && workspacePaths[0]) || cwd || '';
  const norm = normalizePathStr(rawFolder);
  if (!norm) return null;

  const projects = loadRegisteredProjects(geminiHome);
  const resolved = resolveProjectByFolder(norm, projects);
  if (!resolved) return null;

  const map = loadWorkspaceMap();
  const prev = map[conversationId];
  if (prev && prev.id === resolved.id && prev.folderPath === resolved.folderPath) {
    return resolved;
  }

  map[conversationId] = {
    id: resolved.id,
    name: resolved.name,
    folderPath: resolved.folderPath,
    updatedAt: new Date().toISOString()
  };

  // Cap map size to 2000 most recent entries.
  const keys = Object.keys(map);
  if (keys.length > 2000) {
    keys
      .sort((a, b) => (map[a].updatedAt || '').localeCompare(map[b].updatedAt || ''))
      .slice(0, keys.length - 1500)
      .forEach((k) => delete map[k]);
  }

  const fp = getWorkspaceMapPath();
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  const tmp = `${fp}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(map, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, fp);
  return resolved;
}

function buildFolderIndex(projects) {
  const entries = [];
  for (const p of projects) {
    for (let i = 0; i < (p.foldersLower || []).length; i++) {
      const fl = p.foldersLower[i];
      if (!fl) continue;
      entries.push({
        folderLower: fl,
        folderDisplay: p.folders[i] || fl,
        project: {
          id: p.id,
          name: p.name,
          folderPath: p.folderPath || p.folders[i] || ''
        }
      });
    }
  }
  entries.sort((a, b) => b.folderLower.length - a.folderLower.length);
  return entries;
}

function detectProjectFromTranscriptText(content, folderIndex) {
  if (!content || !folderIndex || folderIndex.length === 0) return null;
  const norm = content.replace(/\\+/g, '/').toLowerCase();
  let best = null;
  let bestHits = 0;
  let bestLen = 0;
  for (const item of folderIndex) {
    const needle = item.folderLower;
    let idx = 0;
    let hits = 0;
    while ((idx = norm.indexOf(needle, idx)) !== -1 && hits < 25) {
      const after = norm[idx + needle.length];
      // Ensure folder boundary so d:/foo doesn't match d:/foobar
      if (!after || after === '/' || after === '"' || after === '\'' || after === '`' || after === ' ' || after === '\n' || after === '\r' || after === ')' || after === ']') {
        hits++;
      }
      idx += needle.length;
    }
    if (hits > bestHits || (hits > 0 && hits === bestHits && needle.length > bestLen)) {
      bestHits = hits;
      bestLen = needle.length;
      best = item.project;
    }
  }
  return best;
}

function listTranscriptFiles({ surface = 'all', geminiHome = null } = {}) {
  const dirs = getSurfaceBrainDirs(geminiHome);
  const results = [];

  for (const s of dirs) {
    if (surface !== 'all' && surface !== s.id) continue;
    if (!fs.existsSync(s.brainDir)) continue;

    let entries;
    try {
      entries = fs.readdirSync(s.brainDir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const convId = ent.name;
      const logsDir = path.join(s.brainDir, convId, '.system_generated', 'logs');
      const fp = path.join(logsDir, 'transcript.jsonl');
      let st;
      try {
        st = fs.statSync(fp);
      } catch {
        continue;
      }
      if (!st.isFile() || st.size === 0) continue;
      results.push({
        conversationId: convId,
        surface: s.id,
        surfaceLabel: s.label,
        transcriptPath: fp,
        mtimeMs: st.mtimeMs,
        size: st.size
      });
    }
  }

  results.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return results;
}

/**
 * Parse raw token steps + detected project from one transcript.jsonl (cached by mtime + size + folderIndexSig).
 */
function parseTranscriptRaw(meta, folderIndex = null, folderIndexSig = '') {
  const cached = _fileCache.get(meta.transcriptPath);
  if (cached && cached.mtimeMs === meta.mtimeMs && cached.size === meta.size) {
    // Reuse cached parsed steps; only refresh detectedProject when a new folderIndexSig is provided.
    if (!folderIndex || cached.folderIndexSig === folderIndexSig) {
      return cached.parsed;
    }
    try {
      const content = fs.readFileSync(meta.transcriptPath, 'utf8');
      cached.parsed.detectedProject = detectProjectFromTranscriptText(content, folderIndex);
      cached.folderIndexSig = folderIndexSig;
    } catch {
      // Keep existing detectedProject.
    }
    return cached.parsed;
  }

  let content;
  try {
    content = fs.readFileSync(meta.transcriptPath, 'utf8');
  } catch {
    return null;
  }

  const lines = content.split(/\r?\n/);
  const steps = [];
  const quotaEvents = [];
  let title = '';
  let fallbackTitle = '';
  let isSubagent = false;
  let parentConversationId = null;
  let startedAt = null;
  let updatedAt = null;
  let lastKnownModel = null;
  let hasExactTokens = false;

  let legacyPromptChars = 0;
  const legacySteps = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || line[0] !== '{') continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }

    const ts = obj.created_at || null;
    if (ts) {
      if (!startedAt || ts < startedAt) startedAt = ts;
      if (!updatedAt || ts > updatedAt) updatedAt = ts;
    }

    const stepType = obj.type || 'UNKNOWN';
    if (!title && stepType === 'USER_INPUT' && typeof obj.content === 'string') {
      const stripped = obj.content
        .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, ' ')
        .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, ' ')
        .replace(/<\/?USER_REQUEST>/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (stripped) title = stripped.slice(0, 120);
    } else if (!title && !fallbackTitle && stepType === 'SYSTEM_MESSAGE' && typeof obj.content === 'string') {
      const rawSys = obj.content;
      const senderMatch = rawSys.match(/\[Message\][^\n]*?sender=([a-zA-Z0-9_-]+)/);
      if (senderMatch) {
        isSubagent = true;
        parentConversationId = senderMatch[1];
      }
      const contentMatch = rawSys.match(/\[Message\][^\n]*?content=([\s\S]*)/);
      if (contentMatch && contentMatch[1]) {
        const cleanTask = contentMatch[1]
          .replace(/<\/SYSTEM_MESSAGE>[\s\S]*/i, '')
          .replace(/\[TRUNCATED[\s\S]*$/i, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleanTask) fallbackTitle = cleanTask.slice(0, 120);
      } else {
        const cleanSys = rawSys
          .replace(/^The following is a <SYSTEM_MESSAGE>[\s\S]*?<SYSTEM_MESSAGE>/i, '')
          .replace(/<\/?SYSTEM_MESSAGE>/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleanSys) fallbackTitle = cleanSys.slice(0, 120);
      }
    }

    if (obj.error) {
      const errStr = typeof obj.error === 'string' ? obj.error : JSON.stringify(obj.error);
      const lowErr = errStr.toLowerCase();
      const isImageOnly = lowErr.includes('image failed to generate') || lowErr.includes('image generation quota');
      if (
        !isImageOnly &&
        (lowErr.includes('out of quota') ||
          lowErr.includes('resourceexhausted') ||
          lowErr.includes('exhausted your capacity') ||
          lowErr.includes('quota exceeded') ||
          lowErr.includes('rate limit'))
      ) {
        const untilMatch = errStr.match(/until\s+(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)/i);
        const afterMatch = errStr.match(/reset after\s+(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i);
        let resetAt = untilMatch ? untilMatch[1] : null;
        if (!resetAt && afterMatch && ts) {
          const addMs =
            (Number(afterMatch[1] || 0) * 3600 +
              Number(afterMatch[2] || 0) * 60 +
              Number(afterMatch[3] || 0)) * 1000;
          if (addMs > 0) resetAt = new Date(Date.parse(ts) + addMs).toISOString();
        }
        quotaEvents.push({
          createdAt: ts,
          model: obj.model || lastKnownModel || null,
          resetAt,
          message: errStr.slice(0, 180)
        });
      }
    }

    const hasTokenFields =
      obj.input_tokens != null ||
      obj.output_tokens != null ||
      obj.cache_read_tokens != null;

    if (hasTokenFields && (stepType === 'PLANNER_RESPONSE' || stepType === 'CHECKPOINT')) {
      hasExactTokens = true;
      let model = obj.model || null;
      if (model) {
        lastKnownModel = model;
      } else if (stepType === 'CHECKPOINT' && lastKnownModel) {
        model = lastKnownModel;
      }
      steps.push({
        stepIndex: obj.step_index != null ? obj.step_index : i,
        type: stepType,
        createdAt: ts,
        model: model || 'unknown',
        modelInferred: !obj.model && Boolean(model),
        inputTokens: Number(obj.input_tokens) || 0,
        cacheReadTokens: Number(obj.cache_read_tokens) || 0,
        outputTokens: Number(obj.output_tokens) || 0,
        estimated: false
      });
    } else if (!hasExactTokens) {
      const textLen =
        (typeof obj.content === 'string' ? obj.content.length : 0) +
        (typeof obj.thinking === 'string' ? obj.thinking.length : 0) +
        (obj.tool_calls ? JSON.stringify(obj.tool_calls).length : 0);

      if (stepType === 'PLANNER_RESPONSE') {
        const outStr =
          (typeof obj.content === 'string' ? obj.content : '') +
          (typeof obj.thinking === 'string' ? obj.thinking : '') +
          (obj.tool_calls ? JSON.stringify(obj.tool_calls) : '');
        const estOut = estimateTokensFromText(outStr);
        const estIn = Math.max(100, Math.ceil(legacyPromptChars / 3.8));
        legacySteps.push({
          stepIndex: obj.step_index != null ? obj.step_index : i,
          type: stepType,
          createdAt: ts,
          model: obj.model || 'unknown',
          modelInferred: false,
          inputTokens: estIn,
          cacheReadTokens: 0,
          outputTokens: estOut,
          estimated: true
        });
        legacyPromptChars += outStr.length;
      } else {
        legacyPromptChars += textLen;
      }
    }
  }

  const detectedProject = folderIndex ? detectProjectFromTranscriptText(content, folderIndex) : null;

  const parsed = {
    conversationId: meta.conversationId,
    surface: meta.surface,
    surfaceLabel: meta.surfaceLabel,
    transcriptPath: meta.transcriptPath,
    mtimeMs: meta.mtimeMs,
    title: title || fallbackTitle || meta.conversationId.slice(0, 8),
    isSubagent: !title && isSubagent,
    parentConversationId: !title ? parentConversationId : null,
    detectedProject,
    startedAt: startedAt || new Date(meta.mtimeMs).toISOString(),
    updatedAt: updatedAt || new Date(meta.mtimeMs).toISOString(),
    hasExactTokens,
    quotaEvents,
    steps: hasExactTokens ? steps : legacySteps
  };

  _fileCache.set(meta.transcriptPath, {
    mtimeMs: meta.mtimeMs,
    size: meta.size,
    folderIndexSig,
    parsed
  });

  return parsed;
}

function priceTranscript(raw, catalog, projectInfo, { includeSteps = false, sinceIso = null, untilIso = null } = {}) {
  const vndRate = Number(catalog.settings?.vndPerUsd) || 26075;
  const byModel = new Map();
  const byRawModel = new Map();
  const byDay = new Map();
  const pricedSteps = [];

  let inputTokens = 0;
  let cacheReadTokens = 0;
  let outputTokens = 0;
  let totalCostUsd = 0;
  let inputCostUsd = 0;
  let cacheReadCostUsd = 0;
  let outputCostUsd = 0;
  let cacheSavingsUsd = 0;
  let stepCount = 0;
  let checkpointCount = 0;
  let unpricedSteps = 0;
  let peakContextTokens = 0;

  for (const s of raw.steps) {
    const ts = s.createdAt || raw.updatedAt;
    if (sinceIso && ts && ts < sinceIso) continue;
    if (untilIso && ts && ts > untilIso) continue;

    const c = calculateStepCost({
      model: s.model,
      inputTokens: s.inputTokens,
      cacheReadTokens: s.cacheReadTokens,
      outputTokens: s.outputTokens,
      catalog
    });

    stepCount++;
    if (s.type === 'CHECKPOINT') checkpointCount++;
    if (!c.matched) unpricedSteps++;

    inputTokens += c.inputTokens;
    cacheReadTokens += c.cacheReadTokens;
    outputTokens += c.outputTokens;
    inputCostUsd += c.inputCostUsd;
    cacheReadCostUsd += c.cacheReadCostUsd;
    outputCostUsd += c.outputCostUsd;
    totalCostUsd += c.totalCostUsd;
    cacheSavingsUsd += c.cacheSavingsUsd;
    if (c.totalContextTokens > peakContextTokens) {
      peakContextTokens = c.totalContextTokens;
    }

    accumulateBucket(byModel, c.canonicalId, c.displayName, c);
    accumulateBucket(byRawModel, c.model || 'unknown', c.model || 'unknown', c);

    const dayKey = (ts || raw.updatedAt || '').slice(0, 10) || 'unknown';
    accumulateBucket(byDay, dayKey, dayKey, c);

    if (includeSteps) {
      pricedSteps.push({
        stepIndex: s.stepIndex,
        type: s.type,
        createdAt: s.createdAt,
        model: c.model,
        canonicalId: c.canonicalId,
        displayName: c.displayName,
        effort: c.effort,
        matched: c.matched,
        estimated: s.estimated,
        modelInferred: s.modelInferred,
        longContextTierApplied: c.longContextTierApplied,
        inputTokens: c.inputTokens,
        cacheReadTokens: c.cacheReadTokens,
        outputTokens: c.outputTokens,
        totalContextTokens: c.totalContextTokens,
        inputCostUsd: c.inputCostUsd,
        cacheReadCostUsd: c.cacheReadCostUsd,
        outputCostUsd: c.outputCostUsd,
        totalCostUsd: c.totalCostUsd,
        totalCostVnd: c.totalCostVnd,
        cacheSavingsUsd: c.cacheSavingsUsd
      });
    }
  }

  const totalPromptTokens = inputTokens + cacheReadTokens;
  const cacheHitRate = totalPromptTokens > 0 ? (cacheReadTokens / totalPromptTokens) * 100 : 0;
  const proj = projectInfo || OUTSIDE_PROJECT;

  return {
    conversationId: raw.conversationId,
    surface: raw.surface,
    surfaceLabel: raw.surfaceLabel,
    transcriptPath: raw.transcriptPath,
    title: raw.title,
    isSubagent: Boolean(raw.isSubagent),
    parentConversationId: raw.parentConversationId || null,
    projectId: proj.id,
    projectName: proj.name,
    projectPath: proj.folderPath || '',
    startedAt: raw.startedAt,
    updatedAt: raw.updatedAt,
    exact: raw.hasExactTokens,
    stepCount,
    checkpointCount,
    unpricedSteps,
    peakContextTokens,
    inputTokens,
    cacheReadTokens,
    outputTokens,
    totalTokens: totalPromptTokens + outputTokens,
    cacheHitRate,
    inputCostUsd,
    cacheReadCostUsd,
    outputCostUsd,
    totalCostUsd,
    totalCostVnd: totalCostUsd * vndRate,
    cacheSavingsUsd,
    cacheSavingsVnd: cacheSavingsUsd * vndRate,
    models: Array.from(byModel.values()).sort((a, b) => b.totalCostUsd - a.totalCostUsd || b.totalTokens - a.totalTokens),
    rawModels: Array.from(byRawModel.values()).sort((a, b) => b.totalCostUsd - a.totalCostUsd || b.totalTokens - a.totalTokens),
    byDay: Array.from(byDay.values()),
    steps: includeSteps ? pricedSteps : undefined
  };
}

function accumulateBucket(map, id, label, c) {
  let b = map.get(id);
  if (!b) {
    b = {
      id,
      label,
      provider: c.provider || 'Unknown',
      family: c.family || 'Other',
      matched: c.matched,
      steps: 0,
      inputTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      inputCostUsd: 0,
      cacheReadCostUsd: 0,
      outputCostUsd: 0,
      totalCostUsd: 0,
      cacheSavingsUsd: 0
    };
    map.set(id, b);
  }
  b.steps += 1;
  b.inputTokens += c.inputTokens;
  b.cacheReadTokens += c.cacheReadTokens;
  b.outputTokens += c.outputTokens;
  b.totalTokens += c.totalTokens;
  b.inputCostUsd += c.inputCostUsd;
  b.cacheReadCostUsd += c.cacheReadCostUsd;
  b.outputCostUsd += c.outputCostUsd;
  b.totalCostUsd += c.totalCostUsd;
  b.cacheSavingsUsd += c.cacheSavingsUsd;
}

function mergeBuckets(targetMap, sourceList) {
  for (const s of sourceList) {
    let b = targetMap.get(s.id);
    if (!b) {
      b = { ...s };
      targetMap.set(s.id, b);
    } else {
      b.steps += s.steps;
      b.inputTokens += s.inputTokens;
      b.cacheReadTokens += s.cacheReadTokens;
      b.outputTokens += s.outputTokens;
      b.totalTokens += s.totalTokens;
      b.inputCostUsd += s.inputCostUsd;
      b.cacheReadCostUsd += s.cacheReadCostUsd;
      b.outputCostUsd += s.outputCostUsd;
      b.totalCostUsd += s.totalCostUsd;
      b.cacheSavingsUsd += s.cacheSavingsUsd;
    }
  }
}

function computeSinceIso(days) {
  if (days == null || days <= 0 || days === 'all') return null;
  const now = new Date();
  if (days === 1 || days === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return start.toISOString();
  }
  const d = new Date(now.getTime() - Number(days) * 86400 * 1000);
  return d.toISOString();
}

function resolveProjectFilter(projectArg, registeredProjects) {
  if (!projectArg || projectArg === 'all') return null;
  const q = String(projectArg).trim();
  const qLower = q.toLowerCase();
  const qPath = normalizePathStr(q).toLowerCase();

  if (qLower === OUTSIDE_PROJECT.id || qLower === 'outside of project') {
    return OUTSIDE_PROJECT.id;
  }

  for (const p of registeredProjects) {
    if (p.id === q || p.name.toLowerCase() === qLower) return p.id;
    if (p.foldersLower.some((fl) => fl === qPath || qPath.startsWith(fl + '/'))) return p.id;
  }
  return q;
}

/**
 * Build full conversationId -> project map (hook workspace map + transcript path match + recursive parent inheritance).
 */
function resolveAllConversationProjects(rawList, registeredProjects, workspaceMap) {
  const convProj = new Map();
  const parentMap = new Map();

  for (const raw of rawList) {
    if (raw.parentConversationId) {
      parentMap.set(raw.conversationId, raw.parentConversationId);
    }
    const ws = workspaceMap[raw.conversationId];
    if (ws && ws.id) {
      convProj.set(raw.conversationId, {
        id: ws.id,
        name: ws.name,
        folderPath: ws.folderPath || ''
      });
    } else if (raw.detectedProject) {
      convProj.set(raw.conversationId, raw.detectedProject);
    }
  }

  // Propagate parent conversation's project down to child/grandchild subagents.
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const [cid, pid] of parentMap) {
      if (!convProj.has(cid) && convProj.has(pid)) {
        convProj.set(cid, convProj.get(pid));
        changed = true;
      }
    }
    if (!changed) break;
  }

  return convProj;
}

/**
 * Aggregate usage and cost across all conversations matching surface, date, and project filters.
 * Always computes `byProject` across all projects in the date/surface window so the UI project switcher stays populated.
 */
function getUsageSummary({
  surface = 'all',
  days = 0,
  project = 'all',
  includeLegacyEstimated = null,
  limitSessions = 60,
  geminiHome = null,
  configPath = null
} = {}) {
  const catalog = loadPricingConfig(configPath);
  const vndRate = Number(catalog.settings?.vndPerUsd) || 26075;
  const useEstimated =
    includeLegacyEstimated !== null
      ? Boolean(includeLegacyEstimated)
      : Boolean(catalog.settings?.includeLegacyEstimated);

  const registeredProjects = loadRegisteredProjects(geminiHome);
  const folderIndex = buildFolderIndex(registeredProjects);
  const folderIndexSig = folderIndex.map((x) => `${x.project.id}:${x.folderLower}`).join('|');
  const workspaceMap = loadWorkspaceMap();
  const targetProjectId = resolveProjectFilter(project, registeredProjects);

  const sinceIso = computeSinceIso(days);
  const sinceMs = sinceIso ? Date.parse(sinceIso) : 0;

  // Parse all files so parent -> child project inheritance resolves even if parent wasn't modified today.
  const allFiles = listTranscriptFiles({ surface, geminiHome });
  const allRaw = [];
  let legacySkippedCount = 0;

  for (const meta of allFiles) {
    // Fast skip files untouched before sinceMs unless needed for parent inheritance (only main/active files matter).
    if (sinceMs && meta.mtimeMs < sinceMs - 7 * 86400_000) continue;
    const raw = parseTranscriptRaw(meta, folderIndex, folderIndexSig);
    if (!raw || raw.steps.length === 0) continue;
    allRaw.push({ meta, raw });
  }

  const convProjMap = resolveAllConversationProjects(
    allRaw.map((x) => x.raw),
    registeredProjects,
    workspaceMap
  );

  const sessions = [];
  const byModel = new Map();
  const byRawModel = new Map();
  const byDay = new Map();
  const bySurface = new Map();
  const byProject = new Map();

  let totalInputTokens = 0;
  let totalCacheReadTokens = 0;
  let totalOutputTokens = 0;
  let totalInputCostUsd = 0;
  let totalCacheReadCostUsd = 0;
  let totalOutputCostUsd = 0;
  let totalCostUsd = 0;
  let totalCacheSavingsUsd = 0;
  let totalSteps = 0;
  let unpricedSteps = 0;
  let allProjectsTotalUsd = 0;

  for (const { meta, raw } of allRaw) {
    if (sinceMs && meta.mtimeMs < sinceMs - 60_000) continue;
    if (!raw.hasExactTokens && !useEstimated) {
      legacySkippedCount++;
      continue;
    }

    const projInfo = convProjMap.get(raw.conversationId) || OUTSIDE_PROJECT;
    const priced = priceTranscript(raw, catalog, projInfo, { sinceIso });
    if (priced.stepCount === 0) continue;

    // Always aggregate into byProject (for project switcher & Projects tab)
    allProjectsTotalUsd += priced.totalCostUsd;
    let pb = byProject.get(projInfo.id);
    if (!pb) {
      pb = {
        id: projInfo.id,
        name: projInfo.name,
        folderPath: projInfo.folderPath || '',
        sessions: 0,
        mainSessions: 0,
        subagentSessions: 0,
        steps: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        totalCostUsd: 0,
        totalCostVnd: 0,
        cacheSavingsUsd: 0,
        lastActiveAt: priced.updatedAt || '',
        _models: new Map()
      };
      byProject.set(projInfo.id, pb);
    }
    pb.sessions += 1;
    if (priced.isSubagent) pb.subagentSessions += 1;
    else pb.mainSessions += 1;
    pb.steps += priced.stepCount;
    pb.inputTokens += priced.inputTokens;
    pb.cacheReadTokens += priced.cacheReadTokens;
    pb.outputTokens += priced.outputTokens;
    pb.totalTokens += priced.totalTokens;
    pb.totalCostUsd += priced.totalCostUsd;
    pb.totalCostVnd = pb.totalCostUsd * vndRate;
    pb.cacheSavingsUsd += priced.cacheSavingsUsd;
    if ((priced.updatedAt || '') > pb.lastActiveAt) pb.lastActiveAt = priced.updatedAt || '';
    mergeBuckets(pb._models, priced.models);

    // Filter main summary strictly to targetProjectId if requested
    if (targetProjectId && projInfo.id !== targetProjectId) continue;

    totalInputTokens += priced.inputTokens;
    totalCacheReadTokens += priced.cacheReadTokens;
    totalOutputTokens += priced.outputTokens;
    totalInputCostUsd += priced.inputCostUsd;
    totalCacheReadCostUsd += priced.cacheReadCostUsd;
    totalOutputCostUsd += priced.outputCostUsd;
    totalCostUsd += priced.totalCostUsd;
    totalCacheSavingsUsd += priced.cacheSavingsUsd;
    totalSteps += priced.stepCount;
    unpricedSteps += priced.unpricedSteps;

    mergeBuckets(byModel, priced.models);
    mergeBuckets(byRawModel, priced.rawModels);
    mergeBuckets(byDay, priced.byDay);

    let sb = bySurface.get(priced.surface);
    if (!sb) {
      sb = {
        surface: priced.surface,
        label: priced.surfaceLabel,
        sessions: 0,
        steps: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        totalCostUsd: 0,
        totalCostVnd: 0
      };
      bySurface.set(priced.surface, sb);
    }
    sb.sessions += 1;
    sb.steps += priced.stepCount;
    sb.inputTokens += priced.inputTokens;
    sb.cacheReadTokens += priced.cacheReadTokens;
    sb.outputTokens += priced.outputTokens;
    sb.totalTokens += priced.totalTokens;
    sb.totalCostUsd += priced.totalCostUsd;
    sb.totalCostVnd = sb.totalCostUsd * vndRate;

    sessions.push({
      conversationId: priced.conversationId,
      surface: priced.surface,
      surfaceLabel: priced.surfaceLabel,
      title: priced.title,
      isSubagent: Boolean(priced.isSubagent),
      parentConversationId: priced.parentConversationId || null,
      projectId: priced.projectId,
      projectName: priced.projectName,
      projectPath: priced.projectPath,
      startedAt: priced.startedAt,
      updatedAt: priced.updatedAt,
      exact: priced.exact,
      stepCount: priced.stepCount,
      peakContextTokens: priced.peakContextTokens,
      inputTokens: priced.inputTokens,
      cacheReadTokens: priced.cacheReadTokens,
      outputTokens: priced.outputTokens,
      totalTokens: priced.totalTokens,
      cacheHitRate: priced.cacheHitRate,
      totalCostUsd: priced.totalCostUsd,
      totalCostVnd: priced.totalCostVnd,
      cacheSavingsUsd: priced.cacheSavingsUsd,
      primaryModel: priced.models[0]?.id || 'unknown',
      primaryModelLabel: priced.models[0]?.label || 'Unknown',
      modelIds: priced.models.map((m) => m.id)
    });
  }

  sessions.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  const byProjectArr = Array.from(byProject.values())
    .map((p) => {
      const topModel = Array.from(p._models.values()).sort((a, b) => b.totalCostUsd - a.totalCostUsd)[0];
      const promptTok = p.inputTokens + p.cacheReadTokens;
      const out = {
        id: p.id,
        name: p.name,
        folderPath: p.folderPath,
        sessions: p.sessions,
        mainSessions: p.mainSessions,
        subagentSessions: p.subagentSessions,
        steps: p.steps,
        inputTokens: p.inputTokens,
        cacheReadTokens: p.cacheReadTokens,
        outputTokens: p.outputTokens,
        totalTokens: p.totalTokens,
        cacheHitRate: promptTok > 0 ? (p.cacheReadTokens / promptTok) * 100 : 0,
        totalCostUsd: p.totalCostUsd,
        totalCostVnd: p.totalCostVnd,
        cacheSavingsUsd: p.cacheSavingsUsd,
        costSharePct: allProjectsTotalUsd > 0 ? (p.totalCostUsd / allProjectsTotalUsd) * 100 : 0,
        primaryModelLabel: topModel?.label || 'Unknown',
        lastActiveAt: p.lastActiveAt
      };
      return out;
    })
    .sort((a, b) => b.totalCostUsd - a.totalCostUsd || b.lastActiveAt.localeCompare(a.lastActiveAt));

  const activeProjectObj = targetProjectId
    ? byProjectArr.find((p) => p.id === targetProjectId) ||
      (() => {
        const reg = registeredProjects.find((p) => p.id === targetProjectId);
        return reg ? { id: reg.id, name: reg.name, folderPath: reg.folderPath } : { id: targetProjectId, name: targetProjectId, folderPath: '' };
      })()
    : null;

  const totalPromptTokens = totalInputTokens + totalCacheReadTokens;
  const cacheHitRate = totalPromptTokens > 0 ? (totalCacheReadTokens / totalPromptTokens) * 100 : 0;

  const modelsArr = Array.from(byModel.values())
    .map((m) => ({
      ...m,
      totalCostVnd: m.totalCostUsd * vndRate,
      cacheSavingsVnd: m.cacheSavingsUsd * vndRate,
      costSharePct: totalCostUsd > 0 ? (m.totalCostUsd / totalCostUsd) * 100 : 0
    }))
    .sort((a, b) => b.totalCostUsd - a.totalCostUsd || b.totalTokens - a.totalTokens);

  const rawModelsArr = Array.from(byRawModel.values())
    .map((m) => ({
      ...m,
      totalCostVnd: m.totalCostUsd * vndRate,
      costSharePct: totalCostUsd > 0 ? (m.totalCostUsd / totalCostUsd) * 100 : 0
    }))
    .sort((a, b) => b.totalCostUsd - a.totalCostUsd || b.totalTokens - a.totalTokens);

  const dailyArr = Array.from(byDay.values())
    .map((d) => ({
      day: d.id,
      steps: d.steps,
      inputTokens: d.inputTokens,
      cacheReadTokens: d.cacheReadTokens,
      outputTokens: d.outputTokens,
      totalTokens: d.totalTokens,
      totalCostUsd: d.totalCostUsd,
      totalCostVnd: d.totalCostUsd * vndRate
    }))
    .sort((a, b) => a.day.localeCompare(b.day));

  const planUsd = Number(catalog.settings?.subscriptionMonthlyUsd) || 0;

  return {
    generatedAt: new Date().toISOString(),
    filter: {
      surface,
      days,
      project: targetProjectId || 'all',
      sinceIso,
      includeLegacyEstimated: useEstimated
    },
    activeProject: activeProjectObj,
    settings: catalog.settings,
    totals: {
      sessions: sessions.length,
      legacyEstimatedSkipped: legacySkippedCount,
      steps: totalSteps,
      unpricedSteps,
      inputTokens: totalInputTokens,
      cacheReadTokens: totalCacheReadTokens,
      outputTokens: totalOutputTokens,
      totalTokens: totalPromptTokens + totalOutputTokens,
      cacheHitRate,
      inputCostUsd: totalInputCostUsd,
      cacheReadCostUsd: totalCacheReadCostUsd,
      outputCostUsd: totalOutputCostUsd,
      totalCostUsd,
      totalCostVnd: totalCostUsd * vndRate,
      cacheSavingsUsd: totalCacheSavingsUsd,
      cacheSavingsVnd: totalCacheSavingsUsd * vndRate,
      planValueMultiplier: planUsd > 0 ? totalCostUsd / planUsd : null
    },
    byProject: byProjectArr,
    bySurface: Array.from(bySurface.values()),
    byModel: modelsArr,
    byRawModel: rawModelsArr,
    daily: dailyArr,
    sessions: limitSessions > 0 ? sessions.slice(0, limitSessions) : sessions
  };
}

function getConversationCost({
  conversationId = null,
  transcriptPath = null,
  includeSteps = true,
  geminiHome = null,
  configPath = null
} = {}) {
  const catalog = loadPricingConfig(configPath);
  const registeredProjects = loadRegisteredProjects(geminiHome);
  const folderIndex = buildFolderIndex(registeredProjects);
  const folderIndexSig = folderIndex.map((x) => `${x.project.id}:${x.folderLower}`).join('|');
  const workspaceMap = loadWorkspaceMap();
  let targetMeta = null;

  if (transcriptPath && fs.existsSync(transcriptPath)) {
    const st = fs.statSync(transcriptPath);
    const norm = transcriptPath.replace(/\\/g, '/');
    const surf = norm.includes('/antigravity-ide/')
      ? 'antigravity-ide'
      : norm.includes('/antigravity-cli/')
        ? 'antigravity-cli'
        : 'antigravity';
    const match = norm.match(/\/brain\/([^/]+)\//);
    targetMeta = {
      conversationId: conversationId || (match ? match[1] : 'custom'),
      surface: surf,
      surfaceLabel: SURFACES.find((s) => s.id === surf)?.label || surf,
      transcriptPath,
      mtimeMs: st.mtimeMs,
      size: st.size
    };
  } else {
    const files = listTranscriptFiles({ surface: 'all', geminiHome });
    const wantId = conversationId || process.env.ANTIGRAVITY_CONVERSATION_ID || null;
    if (wantId) {
      targetMeta =
        files.find((f) => f.conversationId === wantId) ||
        files.find((f) => f.conversationId.startsWith(wantId));
    } else {
      targetMeta = files[0] || null;
    }
  }

  if (!targetMeta) return null;
  const raw = parseTranscriptRaw(targetMeta, folderIndex, folderIndexSig);
  if (!raw) return null;

  let projInfo = workspaceMap[raw.conversationId] || raw.detectedProject || null;
  if (!projInfo && raw.parentConversationId) {
    const parentMeta = listTranscriptFiles({ surface: 'all', geminiHome }).find(
      (f) => f.conversationId === raw.parentConversationId
    );
    if (parentMeta) {
      const pRaw = parseTranscriptRaw(parentMeta, folderIndex, folderIndexSig);
      projInfo = workspaceMap[raw.parentConversationId] || pRaw?.detectedProject || null;
    }
  }

  return priceTranscript(raw, catalog, projInfo || OUTSIDE_PROJECT, { includeSteps });
}

module.exports = {
  SURFACES,
  OUTSIDE_PROJECT,
  normalizePathStr,
  loadRegisteredProjects,
  loadWorkspaceMap,
  resolveProjectByFolder,
  recordConversationWorkspace,
  listTranscriptFiles,
  parseTranscriptRaw,
  getUsageSummary,
  getConversationCost
};
