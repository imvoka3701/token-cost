'use strict';

const fs = require('fs');
const path = require('path');
const {
  getGeminiRoot,
  resolveDataFile,
  readJsonSafe,
  writeJsonAtomic,
  formatLocalDayKey
} = require('./storage');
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

const INDEX_VERSION = 3;
const RAW_STEP_LRU_MAX = 32;

const EFFORT_LABELS = {
  xhigh: 'Extra High',
  max: 'Max',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  minimal: 'Minimal',
  thinking: 'Thinking'
};

function resolveEffortVariantMeta(c) {
  if (!c || !c.matched) {
    const raw = (c && c.model) || 'unknown';
    return { id: raw, label: raw, baseLabel: raw, effort: null, effortLabel: null };
  }
  const effort = c.effort || null;
  const effortLabel = effort ? (EFFORT_LABELS[effort] || effort.toUpperCase()) : null;
  return {
    id: effort ? `${c.canonicalId}:${effort}` : c.canonicalId,
    label: effortLabel ? `${c.displayName} · ${effortLabel}` : c.displayName,
    baseLabel: c.displayName,
    effort,
    effortLabel
  };
}

// Bounded LRU cache for on-demand full step inspection (<32 active transcripts in RAM)
const _rawStepLru = new Map();

// Persistent incremental rollup index cache keyed by indexFilePath
const _memIndexes = new Map();

function getUsageIndexPath(geminiHome) {
  return resolveDataFile('usage-index-v2.json', geminiHome);
}

function loadUsageIndex(geminiHome) {
  const fp = getUsageIndexPath(geminiHome);
  const mem = _memIndexes.get(fp);
  try {
    if (fs.existsSync(fp)) {
      const st = fs.statSync(fp);
      if (mem && mem.mtimeMs === st.mtimeMs) {
        return mem.doc;
      }
      const parsed = readJsonSafe(fp, { retries: 2 }).data;
      if (parsed && parsed.indexVersion === INDEX_VERSION && parsed.entries && typeof parsed.entries === 'object') {
        _memIndexes.set(fp, { mtimeMs: st.mtimeMs, doc: parsed });
        return parsed;
      }
    }
  } catch {
    // ignore corrupt index and rebuild cleanly
  }
  const fresh = { indexVersion: INDEX_VERSION, updatedAtMs: Date.now(), entries: {} };
  _memIndexes.set(fp, { mtimeMs: 0, doc: fresh });
  return fresh;
}

function saveUsageIndex(geminiHome, doc) {
  const fp = getUsageIndexPath(geminiHome);
  try {
    doc.indexVersion = INDEX_VERSION;
    doc.updatedAtMs = Date.now();
    writeJsonAtomic(fp, doc, { keepBackup: false, compact: true });
    const st = fs.statSync(fp);
    _memIndexes.set(fp, { mtimeMs: st.mtimeMs, doc });
  } catch {
    // non-fatal index persistence
  }
}

function lruGet(map, key) {
  if (!map.has(key)) return undefined;
  const val = map.get(key);
  map.delete(key);
  map.set(key, val);
  return val;
}

function lruSet(map, key, val, maxEntries) {
  if (map.has(key)) map.delete(key);
  map.set(key, val);
  while (map.size > maxEntries) {
    const oldestKey = map.keys().next().value;
    map.delete(oldestKey);
  }
}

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
  if (/^\/[a-zA-Z]:\//.test(s)) s = s.slice(1);
  return s;
}

function extractContentText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    const parts = [];
    for (const item of content) {
      if (typeof item === 'string') parts.push(item);
      else if (item && typeof item === 'object') {
        if (typeof item.text === 'string') parts.push(item.text);
        else if (typeof item.content === 'string') parts.push(item.content);
      }
    }
    return parts.join(' ');
  }
  return '';
}

function cleanUserPromptTitle(rawText) {
  if (!rawText) return '';
  return rawText
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, ' ')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, ' ')
    .replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/gi, ' ')
    .replace(/<\/?USER_REQUEST>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSurfaceBrainDirs(geminiHome) {
  const root = getGeminiRoot(geminiHome);
  return SURFACES.map((s) => ({
    ...s,
    brainDir: path.join(root, s.dir, 'brain')
  }));
}

function loadRegisteredProjects(geminiHome) {
  const root = getGeminiRoot(geminiHome);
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
  return readJsonSafe(fp, { retries: 2 }).data || {};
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

  const base = norm.split('/').filter(Boolean).pop() || norm;
  return {
    id: 'ws:' + lower,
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

  const keys = Object.keys(map);
  if (keys.length > 2000) {
    keys
      .sort((a, b) => (map[a].updatedAt || '').localeCompare(map[b].updatedAt || ''))
      .slice(0, keys.length - 1500)
      .forEach((k) => delete map[k]);
  }

  writeJsonAtomic(getWorkspaceMapPath(), map, { keepBackup: false });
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

let _dirScanCache = { key: '', atMs: 0, list: null };

function listTranscriptFiles({ surface = 'all', geminiHome = null } = {}) {
  const nowMs = Date.now();
  const cacheKey = !geminiHome ? `${surface}|${process.env.TOKEN_COST_DATA_DIR || ''}` : '';
  if (cacheKey && _dirScanCache.key === cacheKey && _dirScanCache.list && (nowMs - _dirScanCache.atMs) < 220) {
    // Re-stat top 4 most recent transcripts so millisecond writes on active chats + subagents are never stale
    const cloned = _dirScanCache.list.slice();
    const checkN = Math.min(4, cloned.length);
    for (let i = 0; i < checkN; i++) {
      try {
        const st = fs.statSync(cloned[i].transcriptPath);
        if (st.isFile() && st.size > 0) {
          cloned[i] = { ...cloned[i], mtimeMs: st.mtimeMs, size: st.size };
        }
      } catch {}
    }
    cloned.sort((a, b) => b.mtimeMs - a.mtimeMs);
    return cloned;
  }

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
      const fp = path.join(s.brainDir, convId, '.system_generated', 'logs', 'transcript.jsonl');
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
  if (cacheKey) {
    _dirScanCache = { key: cacheKey, atMs: nowMs, list: results };
  }
  return results;
}

function parseQuotaEventIfAny(obj, ts, lastKnownModel) {
  if (!obj.error) return null;
  const errStr = typeof obj.error === 'string' ? obj.error : JSON.stringify(obj.error);
  const lowErr = errStr.toLowerCase();
  const isImageOnly = lowErr.includes('image failed to generate') || lowErr.includes('image generation quota');
  if (
    isImageOnly ||
    !(lowErr.includes('out of quota') ||
      lowErr.includes('resourceexhausted') ||
      lowErr.includes('exhausted your capacity') ||
      lowErr.includes('quota exceeded') ||
      lowErr.includes('rate limit'))
  ) {
    return null;
  }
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
  return {
    createdAt: ts,
    model: obj.model || lastKnownModel || null,
    resetAt,
    message: errStr.slice(0, 180)
  };
}

/**
 * Incremental byte-offset rollup updater: reads ONLY newly appended bytes [byteOffset .. size)
 * and folds token counters into compact hour-level buckets (`${epochHour}|${model}|${isCp}|${isLong200k}`).
 * Zero step arrays retained in RAM!
 */
function syncIncrementalEntry(meta, indexDoc, folderIndex, folderIndexSig) {
  let entry = indexDoc.entries[meta.transcriptPath];
  const needsReset =
    !entry ||
    entry.size > meta.size ||
    entry.byteOffset > meta.size ||
    typeof entry.buckets !== 'object' ||
    entry.buckets === null;

  if (needsReset) {
    entry = {
      conversationId: meta.conversationId,
      surface: meta.surface,
      surfaceLabel: meta.surfaceLabel,
      mtimeMs: 0,
      size: 0,
      byteOffset: 0,
      lastKnownModel: null,
      title: '',
      fallbackTitle: '',
      isSubagent: false,
      parentConversationId: null,
      detectedProject: null,
      folderIndexSig: '',
      startedAt: null,
      updatedAt: null,
      hasExactTokens: false,
      peakContextTokens: 0,
      legacyPromptChars: 0,
      quotaEvents: [],
      buckets: {},
      legacyBuckets: {}
    };
  }

  // Fast path: untouched since last indexed byte
  if (entry.byteOffset === meta.size && entry.mtimeMs === meta.mtimeMs) {
    if (folderIndex && entry.folderIndexSig !== folderIndexSig && !entry.detectedProject) {
      let sampleFd;
      try {
        const sampleSize = Math.min(meta.size, 65536);
        const sampleBuf = Buffer.alloc(sampleSize);
        sampleFd = fs.openSync(meta.transcriptPath, 'r');
        fs.readSync(sampleFd, sampleBuf, 0, sampleSize, 0);
        entry.detectedProject = detectProjectFromTranscriptText(sampleBuf.toString('utf8'), folderIndex);
        entry.folderIndexSig = folderIndexSig;
        indexDoc.entries[meta.transcriptPath] = entry;
        return { entry, dirty: true };
      } catch {
        return { entry, dirty: false };
      } finally {
        if (sampleFd != null) { try { fs.closeSync(sampleFd); } catch {} }
      }
    }
    return { entry, dirty: false };
  }

  const bytesToRead = meta.size - entry.byteOffset;
  if (bytesToRead <= 0) {
    entry.mtimeMs = meta.mtimeMs;
    entry.size = meta.size;
    indexDoc.entries[meta.transcriptPath] = entry;
    return { entry, dirty: true };
  }

  let fd;
  let chunkBuf;
  try {
    chunkBuf = Buffer.alloc(bytesToRead);
    fd = fs.openSync(meta.transcriptPath, 'r');
    const actualRead = fs.readSync(fd, chunkBuf, 0, bytesToRead, entry.byteOffset);
    if (actualRead <= 0) return { entry, dirty: false };
    if (actualRead < bytesToRead) chunkBuf = chunkBuf.subarray(0, actualRead);
  } catch {
    return { entry: needsReset ? null : entry, dirty: false };
  } finally {
    if (fd != null) { try { fs.closeSync(fd); } catch {} }
  }

  // Only consume up to the last newline so partial concurrent writes are never half-parsed
  const lastNlIdx = chunkBuf.lastIndexOf(0x0a); // '\n'
  let consumedBytes = chunkBuf.length;
  let chunkText;
  if (lastNlIdx !== -1) {
    consumedBytes = lastNlIdx + 1;
    chunkText = chunkBuf.subarray(0, consumedBytes).toString('utf8');
  } else {
    // Single line without trailing newline: consume ONLY if JSON.parse proves the object is 100% complete!
    const tentative = chunkBuf.toString('utf8').trim();
    if (tentative.startsWith('{') && tentative.endsWith('}')) {
      try {
        JSON.parse(tentative);
        chunkText = tentative;
        consumedBytes = chunkBuf.length;
      } catch {
        return { entry: needsReset ? null : entry, dirty: false };
      }
    } else {
      return { entry: needsReset ? null : entry, dirty: false };
    }
  }

  if (folderIndex && (!entry.detectedProject || entry.folderIndexSig !== folderIndexSig)) {
    const foundProj = detectProjectFromTranscriptText(chunkText, folderIndex);
    if (foundProj) entry.detectedProject = foundProj;
    entry.folderIndexSig = folderIndexSig;
  }

  const lines = chunkText.split(/\r?\n/);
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
      if (!entry.startedAt || ts < entry.startedAt) entry.startedAt = ts;
      if (!entry.updatedAt || ts > entry.updatedAt) entry.updatedAt = ts;
    }

    const stepType = obj.type || 'UNKNOWN';
    if (!entry.title && stepType === 'USER_INPUT') {
      const cleaned = cleanUserPromptTitle(extractContentText(obj.content));
      if (cleaned) entry.title = cleaned.slice(0, 120);
    } else if (!entry.title && !entry.fallbackTitle && stepType === 'SYSTEM_MESSAGE') {
      const rawSys = extractContentText(obj.content);
      const senderMatch = rawSys.match(/\[Message\][^\n]*?sender=([a-zA-Z0-9_-]+)/);
      if (senderMatch) {
        entry.isSubagent = true;
        entry.parentConversationId = senderMatch[1];
      }
      const contentMatch = rawSys.match(/\[Message\][^\n]*?content=([\s\S]*)/);
      if (contentMatch && contentMatch[1]) {
        const cleanTask = contentMatch[1]
          .replace(/<\/SYSTEM_MESSAGE>[\s\S]*/i, '')
          .replace(/\[TRUNCATED[\s\S]*$/i, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleanTask) entry.fallbackTitle = cleanTask.slice(0, 120);
      } else {
        const cleanSys = rawSys
          .replace(/^The following is a <SYSTEM_MESSAGE>[\s\S]*?<SYSTEM_MESSAGE>/i, '')
          .replace(/<\/?SYSTEM_MESSAGE>/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleanSys) entry.fallbackTitle = cleanSys.slice(0, 120);
      }
    }

    const qEv = parseQuotaEventIfAny(obj, ts, entry.lastKnownModel);
    if (qEv) {
      entry.quotaEvents.push(qEv);
      if (entry.quotaEvents.length > 6) entry.quotaEvents = entry.quotaEvents.slice(-6);
    }

    const hasTokenFields =
      obj.input_tokens != null ||
      obj.output_tokens != null ||
      obj.cache_read_tokens != null;

    const tsMs = ts ? Date.parse(ts) : meta.mtimeMs;
    const epochHour = Number.isFinite(tsMs) ? Math.floor(tsMs / 3600000) : Math.floor(meta.mtimeMs / 3600000);

    if (hasTokenFields && (stepType === 'PLANNER_RESPONSE' || stepType === 'CHECKPOINT')) {
      entry.hasExactTokens = true;
      let model = obj.model || null;
      if (model) entry.lastKnownModel = model;
      else if (entry.lastKnownModel) model = entry.lastKnownModel;

      const inTok = Number(obj.input_tokens) || 0;
      const cacheTok = Number(obj.cache_read_tokens) || 0;
      const outTok = Number(obj.output_tokens) || 0;
      const ctxTok = inTok + cacheTok;
      if (ctxTok > entry.peakContextTokens) entry.peakContextTokens = ctxTok;

      const isCp = stepType === 'CHECKPOINT' ? 1 : 0;
      const isLong200k = ctxTok > 200000 ? 1 : 0;
      const bKey = `${epochHour}|${model || 'unknown'}|${isCp}|${isLong200k}`;
      let b = entry.buckets[bKey];
      if (!b) {
        b = { steps: 0, inTok: 0, cacheTok: 0, outTok: 0 };
        entry.buckets[bKey] = b;
      }
      b.steps += 1;
      b.inTok += inTok;
      b.cacheTok += cacheTok;
      b.outTok += outTok;
    } else if (!entry.hasExactTokens) {
      const contentStr = extractContentText(obj.content);
      const textLen =
        contentStr.length +
        (typeof obj.thinking === 'string' ? obj.thinking.length : 0) +
        (obj.tool_calls ? JSON.stringify(obj.tool_calls).length : 0);

      if (stepType === 'PLANNER_RESPONSE') {
        const outStr =
          contentStr +
          (typeof obj.thinking === 'string' ? obj.thinking : '') +
          (obj.tool_calls ? JSON.stringify(obj.tool_calls) : '');
        const estOut = estimateTokensFromText(outStr);
        const estIn = Math.max(100, Math.ceil(entry.legacyPromptChars / 3.8));
        const isLong200k = estIn > 200000 ? 1 : 0;
        const bKey = `${epochHour}|${obj.model || 'unknown'}|0|${isLong200k}`;
        let lb = entry.legacyBuckets[bKey];
        if (!lb) {
          lb = { steps: 0, inTok: 0, cacheTok: 0, outTok: 0 };
          entry.legacyBuckets[bKey] = lb;
        }
        lb.steps += 1;
        lb.inTok += estIn;
        lb.outTok += estOut;
        entry.legacyPromptChars += outStr.length;
      } else {
        entry.legacyPromptChars += textLen;
      }
    }
  }

  entry.byteOffset += consumedBytes;
  entry.size = entry.byteOffset;
  entry.mtimeMs = entry.byteOffset === meta.size ? meta.mtimeMs : 0;
  if (!entry.startedAt) entry.startedAt = new Date(meta.mtimeMs).toISOString();
  if (!entry.updatedAt) entry.updatedAt = new Date(meta.mtimeMs).toISOString();

  indexDoc.entries[meta.transcriptPath] = entry;
  return { entry, dirty: true };
}

/**
 * Full on-demand step parser (bounded to 32-entry LRU in RAM; used only for single-session drill-down & active <7d window).
 */
function parseTranscriptRaw(meta, folderIndex = null, folderIndexSig = '') {
  const cached = lruGet(_rawStepLru, meta.transcriptPath);
  if (cached && cached.mtimeMs === meta.mtimeMs && cached.size === meta.size) {
    if (!folderIndex || cached.folderIndexSig === folderIndexSig) {
      return cached.parsed;
    }
    try {
      const sampleSize = Math.min(meta.size, 65536);
      const buf = Buffer.alloc(sampleSize);
      const fd = fs.openSync(meta.transcriptPath, 'r');
      try { fs.readSync(fd, buf, 0, sampleSize, 0); } finally { fs.closeSync(fd); }
      cached.parsed.detectedProject = detectProjectFromTranscriptText(buf.toString('utf8'), folderIndex);
      cached.folderIndexSig = folderIndexSig;
    } catch {}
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
    if (!title && stepType === 'USER_INPUT') {
      const stripped = cleanUserPromptTitle(extractContentText(obj.content));
      if (stripped) title = stripped.slice(0, 120);
    } else if (!title && !fallbackTitle && stepType === 'SYSTEM_MESSAGE') {
      const rawSys = extractContentText(obj.content);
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

    const qEv = parseQuotaEventIfAny(obj, ts, lastKnownModel);
    if (qEv) quotaEvents.push(qEv);

    const hasTokenFields =
      obj.input_tokens != null ||
      obj.output_tokens != null ||
      obj.cache_read_tokens != null;

    if (hasTokenFields && (stepType === 'PLANNER_RESPONSE' || stepType === 'CHECKPOINT')) {
      hasExactTokens = true;
      let model = obj.model || null;
      if (model) lastKnownModel = model;
      else if (lastKnownModel) model = lastKnownModel;

      let toolCallCount = 0;
      let imageReadCall = false;
      if (stepType === 'PLANNER_RESPONSE' && Array.isArray(obj.tool_calls)) {
        toolCallCount = obj.tool_calls.length;
        for (let k = 0; k < toolCallCount; k++) {
          const tc = obj.tool_calls[k];
          const tName = tc?.name || tc?.function?.name || '';
          if (tName === 'read_file' || tName === 'view_file') {
            const argStr = typeof tc?.args === 'string' ? tc.args : JSON.stringify(tc?.args || tc?.arguments || '');
            if (/\.(?:png|jpe?g|webp|gif)\b/i.test(argStr)) {
              imageReadCall = true;
              break;
            }
          }
        }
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
        toolCallCount,
        imageReadCall,
        estimated: false
      });
    } else if (!hasExactTokens) {
      const contentStr = extractContentText(obj.content);
      const textLen =
        contentStr.length +
        (typeof obj.thinking === 'string' ? obj.thinking.length : 0) +
        (obj.tool_calls ? JSON.stringify(obj.tool_calls).length : 0);

      if (stepType === 'PLANNER_RESPONSE') {
        const outStr =
          contentStr +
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

  lruSet(_rawStepLru, meta.transcriptPath, {
    mtimeMs: meta.mtimeMs,
    size: meta.size,
    folderIndexSig,
    parsed
  }, RAW_STEP_LRU_MAX);

  return parsed;
}

function accumulateBucketCount(map, id, label, c, count = 1, extra = null) {
  let b = map.get(id);
  if (!b) {
    b = {
      id,
      label,
      ...(extra || {}),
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
  b.steps += count;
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

function priceRollupEntry(entry, catalog, projectInfo, { sinceMs = 0 } = {}) {
  const vndRate = Number(catalog.settings?.vndPerUsd) || 26075;
  const byModel = new Map();
  const byRawModel = new Map();
  const byDay = new Map();
  const activeBuckets = entry.hasExactTokens ? entry.buckets : entry.legacyBuckets;
  const sinceEpochHour = sinceMs > 0 ? Math.floor(sinceMs / 3600000) : 0;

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

  for (const [bKey, bVal] of Object.entries(activeBuckets || {})) {
    const p1 = bKey.indexOf('|');
    const p2 = bKey.indexOf('|', p1 + 1);
    const p3 = bKey.indexOf('|', p2 + 1);
    if (p1 < 0 || p2 < 0 || p3 < 0) continue;

    const epochHour = Number(bKey.slice(0, p1));
    if (sinceEpochHour > 0 && epochHour < sinceEpochHour) continue;

    const rawMod = bKey.slice(p1 + 1, p2);
    const isCp = bKey.slice(p2 + 1, p3) === '1';
    const isLong200k = bKey.slice(p3 + 1) === '1';

    const c = calculateStepCost({
      model: rawMod,
      inputTokens: bVal.inTok,
      cacheReadTokens: bVal.cacheTok,
      outputTokens: bVal.outTok,
      forceLongContext: isLong200k,
      catalog
    });

    const cnt = Number(bVal.steps) || 1;
    stepCount += cnt;
    if (isCp) checkpointCount += cnt;
    if (!c.matched) unpricedSteps += cnt;

    inputTokens += c.inputTokens;
    cacheReadTokens += c.cacheReadTokens;
    outputTokens += c.outputTokens;
    inputCostUsd += c.inputCostUsd;
    cacheReadCostUsd += c.cacheReadCostUsd;
    outputCostUsd += c.outputCostUsd;
    totalCostUsd += c.totalCostUsd;
    cacheSavingsUsd += c.cacheSavingsUsd;

    accumulateBucketCount(byModel, c.canonicalId, c.displayName, c, cnt);
    const vMeta = resolveEffortVariantMeta(c);
    accumulateBucketCount(byRawModel, vMeta.id, vMeta.label, c, cnt, {
      baseLabel: vMeta.baseLabel,
      effort: vMeta.effort,
      effortLabel: vMeta.effortLabel
    });

    const dayKey = formatLocalDayKey(epochHour * 3600000);
    accumulateBucketCount(byDay, dayKey, dayKey, c, cnt);
  }

  const totalPromptTokens = inputTokens + cacheReadTokens;
  const cacheHitRate = totalPromptTokens > 0 ? (cacheReadTokens / totalPromptTokens) * 100 : 0;
  const proj = projectInfo || OUTSIDE_PROJECT;
  const displayTitle = entry.title || entry.fallbackTitle || entry.conversationId.slice(0, 8);
  const isSub = !entry.title && Boolean(entry.isSubagent);

  return {
    conversationId: entry.conversationId,
    surface: entry.surface,
    surfaceLabel: entry.surfaceLabel,
    title: displayTitle,
    isSubagent: isSub,
    parentConversationId: isSub ? entry.parentConversationId : null,
    projectId: proj.id,
    projectName: proj.name,
    projectPath: proj.folderPath || '',
    startedAt: entry.startedAt,
    updatedAt: entry.updatedAt,
    exact: entry.hasExactTokens,
    stepCount,
    checkpointCount,
    unpricedSteps,
    peakContextTokens: entry.peakContextTokens || 0,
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
    byDay: Array.from(byDay.values())
  };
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

    accumulateBucketCount(byModel, c.canonicalId, c.displayName, c, 1);
    const vMeta = resolveEffortVariantMeta(c);
    accumulateBucketCount(byRawModel, vMeta.id, vMeta.label, c, 1, {
      baseLabel: vMeta.baseLabel,
      effort: vMeta.effort,
      effortLabel: vMeta.effortLabel
    });

    const dayKey = formatLocalDayKey(ts || raw.updatedAt || '');
    accumulateBucketCount(byDay, dayKey, dayKey, c, 1);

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

function resolveAllConversationProjects(entriesList, workspaceMap) {
  const convProj = new Map();
  const parentMap = new Map();

  for (const entry of entriesList) {
    const parentId = !entry.title && entry.isSubagent ? entry.parentConversationId : null;
    if (parentId) {
      parentMap.set(entry.conversationId, parentId);
    }
    const ws = workspaceMap[entry.conversationId];
    if (ws && ws.id) {
      convProj.set(entry.conversationId, {
        id: ws.id,
        name: ws.name,
        folderPath: ws.folderPath || ''
      });
    } else if (entry.detectedProject) {
      convProj.set(entry.conversationId, entry.detectedProject);
    }
  }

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

  const indexDoc = loadUsageIndex(geminiHome);
  let indexDirty = false;

  const allFiles = listTranscriptFiles({ surface, geminiHome });
  const indexedItems = [];
  let legacySkippedCount = 0;

  for (const meta of allFiles) {
    if (sinceMs && meta.mtimeMs < sinceMs - 7 * 86400_000) continue;
    const { entry, dirty } = syncIncrementalEntry(meta, indexDoc, folderIndex, folderIndexSig);
    if (dirty) indexDirty = true;
    if (!entry) continue;
    const hasSteps = entry.hasExactTokens
      ? Object.keys(entry.buckets || {}).length > 0
      : Object.keys(entry.legacyBuckets || {}).length > 0;
    if (!hasSteps) continue;
    indexedItems.push({ meta, entry });
  }

  if (indexDirty) {
    saveUsageIndex(geminiHome, indexDoc);
  }

  const convProjMap = resolveAllConversationProjects(
    indexedItems.map((x) => x.entry),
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

  for (const { meta, entry } of indexedItems) {
    if (sinceMs && meta.mtimeMs < sinceMs - 60_000) continue;
    if (!entry.hasExactTokens && !useEstimated) {
      legacySkippedCount++;
      continue;
    }

    const projInfo = convProjMap.get(entry.conversationId) || OUTSIDE_PROJECT;
    const priced = priceRollupEntry(entry, catalog, projInfo, { sinceMs });
    if (priced.stepCount === 0) continue;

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
      return {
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

  // Fast path when step list is NOT requested (e.g. hook-track-cost / overview activeSession!)
  if (!includeSteps) {
    const indexDoc = loadUsageIndex(geminiHome);
    const { entry, dirty } = syncIncrementalEntry(targetMeta, indexDoc, folderIndex, folderIndexSig);
    if (dirty) saveUsageIndex(geminiHome, indexDoc);
    if (entry) {
      let projInfo = workspaceMap[entry.conversationId] || entry.detectedProject || null;
      if (!projInfo && !entry.title && entry.isSubagent && entry.parentConversationId) {
        const parentMeta = listTranscriptFiles({ surface: 'all', geminiHome }).find(
          (f) => f.conversationId === entry.parentConversationId
        );
        if (parentMeta) {
          const pSync = syncIncrementalEntry(parentMeta, indexDoc, folderIndex, folderIndexSig);
          if (pSync.dirty) saveUsageIndex(geminiHome, indexDoc);
          projInfo = workspaceMap[entry.parentConversationId] || pSync.entry?.detectedProject || null;
        }
      }
      return priceRollupEntry(entry, catalog, projInfo || OUTSIDE_PROJECT);
    }
  }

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
  getUsageIndexPath,
  extractContentText,
  cleanUserPromptTitle,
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
