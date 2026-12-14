'use strict';

const fs = require('fs');
const path = require('path');
const { getGeminiRoot, readJsonSafe } = require('./storage');
const { DEFAULT_QUOTA_GUARD, sanitizeQuotaGuard, normalizePlanId } = require('./pricing');

const MAX_INJECTION_BYTES = 1420;
const FILE_CACHE_TTL_MS = 10_000;

const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', 'out', '.next', '.nuxt', '.svelte-kit',
  'coverage', 'target', 'bin', 'obj', 'vendor', '__pycache__', '.venv', 'venv',
  '.idea', '.vscode', '.gemini', '.turbo', '.cache', '.parcel-cache', 'tmp'
]);

const SKIP_FILES = new Set([
  'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'cargo.lock',
  'poetry.lock', 'composer.lock', '.ds_store', 'thumbs.db'
]);

const CODE_DOC_EXT = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.svelte',
  '.py', '.go', '.rs', '.java', '.kt', '.cs', '.cpp', '.c', '.h', '.hpp',
  '.php', '.rb', '.swift', '.dart', '.css', '.scss', '.html',
  '.json', '.md', '.toml', '.yaml', '.yml', '.sql', '.sh', '.ps1'
]);

const ENTRY_PRIORITY_NAMES = new Set([
  'package.json', 'tsconfig.json', 'pyproject.toml', 'cargo.toml', 'go.mod',
  'readme.md', 'agents.md', 'index.js', 'index.ts', 'main.ts', 'main.py',
  'app.tsx', 'app.jsx', 'app.js', 'server.js', 'server.mjs', 'extension.js',
  'dashboard.js', 'styles.css', 'quota.js', 'optimizer.js', 'pricing.js'
]);

let _workspaceFileCache = new Map();

function normalizeFolder(rawFolder) {
  if (!rawFolder || typeof rawFolder !== 'string') return '';
  let s = rawFolder.trim();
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

/**
 * Detect if INK-Q/agy-fast is installed & active so we never duplicate workspace snapshots.
 */
function isAgyFastActive(geminiHome = null) {
  try {
    const root = getGeminiRoot(geminiHome);
    const candidates = [
      path.join(root, 'config', 'plugins', 'agy-fast', 'plugin.json'),
      path.join(root, 'antigravity', 'plugins', 'agy-fast', 'plugin.json')
    ];
    const found = candidates.some((p) => fs.existsSync(p));
    if (!found) return false;

    const cfgPath = path.join(root, 'config', 'config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = readJsonSafe(cfgPath, { retries: 1 }).data;
      if (cfg && typeof cfg === 'object') {
        if (Array.isArray(cfg.disabledPlugins) && cfg.disabledPlugins.includes('agy-fast')) return false;
        if (cfg.plugins && cfg.plugins['agy-fast'] && cfg.plugins['agy-fast'].enabled === false) return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Fast bounded breadth-first workspace file indexer (<120ms, cached 10s in RAM).
 * Used both for real `@file` resolution in Prompt Optimizer and compact SessionStart context.
 */
function listWorkspaceCandidateFiles(workspaceDir, { maxFiles = 340, maxDepth = 3, timeoutMs = 140 } = {}) {
  const normRoot = normalizeFolder(workspaceDir);
  if (!normRoot) return [];

  const nowMs = Date.now();
  const cached = _workspaceFileCache.get(normRoot);
  if (cached && (nowMs - cached.atMs) < FILE_CACHE_TTL_MS) {
    return cached.files;
  }

  let nativeRoot = normRoot;
  if (process.platform === 'win32') nativeRoot = normRoot.replace(/\//g, path.sep);

  try {
    if (!fs.existsSync(nativeRoot) || !fs.statSync(nativeRoot).isDirectory()) return [];
  } catch {
    return [];
  }

  const deadline = nowMs + Math.max(30, timeoutMs);
  const queue = [{ abs: nativeRoot, rel: '', depth: 0 }];
  const files = [];

  while (queue.length > 0 && files.length < maxFiles) {
    if (Date.now() > deadline) break;
    const cur = queue.shift();
    let entries;
    try {
      entries = fs.readdirSync(cur.abs, { withFileTypes: true });
    } catch {
      continue;
    }

    // Deterministic order: files in shallower directories first, alphabetical
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const ent of entries) {
      if (files.length >= maxFiles) break;
      const name = ent.name;
      if (!name) continue;
      const low = name.toLowerCase();

      if (ent.isDirectory()) {
        if (name.startsWith('.') || SKIP_DIRS.has(low)) continue;
        if (cur.depth < maxDepth) {
          queue.push({
            abs: path.join(cur.abs, name),
            rel: cur.rel ? `${cur.rel}/${name}` : name,
            depth: cur.depth + 1
          });
        }
        continue;
      }

      if (!ent.isFile()) continue;
      if (SKIP_FILES.has(low)) continue;
      const ext = path.extname(low);
      if (!CODE_DOC_EXT.has(ext)) continue;

      const relPath = cur.rel ? `${cur.rel}/${name}` : name;
      files.push({
        relPath,
        name,
        stem: path.basename(low, ext),
        ext,
        depth: cur.depth,
        isPriority: ENTRY_PRIORITY_NAMES.has(low) || cur.depth === 0
      });
    }
  }

  if (_workspaceFileCache.size > 16) _workspaceFileCache.clear();
  _workspaceFileCache.set(normRoot, { atMs: Date.now(), files });
  return files;
}

function readGitBranchFast(nativeRoot) {
  try {
    const headFp = path.join(nativeRoot, '.git', 'HEAD');
    if (!fs.existsSync(headFp)) return null;
    const raw = fs.readFileSync(headFp, 'utf8').trim();
    const m = raw.match(/^ref:\s*refs\/heads\/(.+)$/);
    if (m) return m[1].trim().slice(0, 40);
    return raw.slice(0, 8);
  } catch {
    return null;
  }
}

/**
 * Pure-fs (<8ms, zero child_process spawn) compact workspace snapshot for SessionStart.
 */
function collectCompactWorkspaceSnapshot(workspaceDir) {
  const normRoot = normalizeFolder(workspaceDir);
  if (!normRoot) return null;
  const nativeRoot = process.platform === 'win32' ? normRoot.replace(/\//g, path.sep) : normRoot;
  try {
    if (!fs.existsSync(nativeRoot) || !fs.statSync(nativeRoot).isDirectory()) return null;
  } catch {
    return null;
  }

  const projectName = normRoot.split('/').filter(Boolean).pop() || 'workspace';
  const branch = readGitBranchFast(nativeRoot);
  let scripts = [];
  try {
    const pkgFp = path.join(nativeRoot, 'package.json');
    if (fs.existsSync(pkgFp)) {
      const pkg = JSON.parse(fs.readFileSync(pkgFp, 'utf8'));
      if (pkg && pkg.scripts && typeof pkg.scripts === 'object') {
        scripts = Object.keys(pkg.scripts).slice(0, 6);
      }
    }
  } catch {}

  let topDirs = [];
  let rootFiles = [];
  try {
    const entries = fs.readdirSync(nativeRoot, { withFileTypes: true });
    for (const ent of entries) {
      const low = ent.name.toLowerCase();
      if (ent.name.startsWith('.') || SKIP_DIRS.has(low) || SKIP_FILES.has(low)) continue;
      if (ent.isDirectory()) {
        let subSample = [];
        try {
          subSample = fs.readdirSync(path.join(nativeRoot, ent.name))
            .filter((n) => !n.startsWith('.') && !SKIP_DIRS.has(n.toLowerCase()) && !SKIP_FILES.has(n.toLowerCase()))
            .slice(0, 4);
        } catch {}
        topDirs.push(subSample.length > 0 ? `${ent.name}/(${subSample.join(',')})` : `${ent.name}/`);
      } else if (ent.isFile() && CODE_DOC_EXT.has(path.extname(low))) {
        rootFiles.push(ent.name);
      }
    }
  } catch {}

  topDirs = topDirs.slice(0, 7);
  rootFiles = rootFiles.slice(0, 6);

  const headerParts = [`root=${projectName}`];
  if (branch) headerParts.push(`branch=${branch}`);
  if (scripts.length > 0) headerParts.push(`scripts=${scripts.join(',')}`);

  const treeParts = [...topDirs, ...rootFiles];
  if (treeParts.length === 0) return null;

  return `[Workspace: ${headerParts.join(' | ')} | layout: ${treeParts.join(' ')}]`;
}

function getCompactTargetK(planId, effectiveMode) {
  if (effectiveMode === 'strict') return 140;
  if (planId === 'free' || planId === 'plus') return 150;
  if (planId === 'pro') return 180;
  return 250;
}

function clampUtf8Bytes(str, maxBytes) {
  if (Buffer.byteLength(str, 'utf8') <= maxBytes) return str;
  const lines = str.split('\n');
  while (lines.length > 1 && Buffer.byteLength(lines.join('\n'), 'utf8') > maxBytes) {
    lines.pop();
  }
  return lines.join('\n');
}

/**
 * Build once-per-session `SessionStart` injection (`<= 1,420` UTF-8 bytes) so turns 2..N
 * keep 99%+ KV-cache prefix alignment while eliminating cold-start exploration & unbounded output.
 */
function buildSessionStartInjection({
  workspaceDir = null,
  planId = 'pro',
  quotaGuard = null,
  minRemainingPct = null,
  agyFastActive = false,
  lang = 'vi'
} = {}) {
  const guard = sanitizeQuotaGuard(quotaGuard, DEFAULT_QUOTA_GUARD);
  if (guard.mode === 'off') {
    return {
      injected: false,
      effectiveMode: 'off',
      autoEscalated: false,
      systemMessage: '',
      userMarkdown: ''
    };
  }

  const normPlan = normalizePlanId(planId);
  const hasRem = minRemainingPct != null && Number.isFinite(minRemainingPct);
  const autoEscalated =
    guard.mode === 'smart' &&
    guard.autoTightenLowQuota &&
    hasRem &&
    minRemainingPct <= guard.lowQuotaThresholdPct;
  const effectiveMode = guard.mode === 'strict' || autoEscalated ? 'strict' : 'smart';
  const compactK = getCompactTargetK(normPlan, effectiveMode);

  const lines = [];
  if (guard.injectWorkspaceMap && !agyFastActive && workspaceDir) {
    const snap = collectCompactWorkspaceSnapshot(workspaceDir);
    if (snap) lines.push(snap);
  }

  if (agyFastActive) {
    // Complement agy-fast without repeating its workspace map or core read/batch rules
    lines.push(
      `[Quota Guard: plan=${normPlan} mode=${effectiveMode}] ` +
      (effectiveMode === 'strict'
        ? `Low-quota preservation active: apply edits directly without restating code, cap prose to <=4 lines unless asked, avoid exploratory subagent fan-out, and suggest /compact past ${compactK}K context.`
        : `Pacing target: prefer ranged edits without code recaps and suggest /compact once session context passes ${compactK}K tokens.`)
    );
  } else {
    lines.push(`[Quota Guard: plan=${normPlan} mode=${effectiveMode}]`);
    lines.push(
      `- Navigation & batching: use the [Workspace] layout above instead of cold-start repo listing; batch independent searches, ranged read_file (StartLine/EndLine <=200), and edits in one parallel turn.`
    );
    lines.push(
      `- Cache & >150K image guard: past 150K context, do not load .png/.jpg/.webp directly in the main thread (delegate image inspection to a read-only subagent returning text notes); do not spawn subagents for routine <150K code lookups.`
    );
    if (effectiveMode === 'strict') {
      lines.push(
        `- Strict low-quota output: skip preambles and post-edit recaps, edit target files directly without repeating unchanged code, keep replies <=4 lines unless asked for detail, and suggest /compact past ${compactK}K context.`
      );
    } else {
      lines.push(
        `- Output & context: skip filler preambles and post-code recaps; suggest /compact or a new thread when switching topics past ${compactK}K context.`
      );
    }
  }

  const systemMessage = clampUtf8Bytes(lines.join('\n'), MAX_INJECTION_BYTES);

  let userMarkdown = '';
  if (autoEscalated && guard.inlineAlerts) {
    const remStr = Math.max(0, Math.round(minRemainingPct));
    userMarkdown = lang === 'en'
      ? `> **Quota Guard (Strict auto-enabled)** · Remaining quota at **${remStr}%** — tightened parallel ranged reads & concise output for this session.`
      : `> **Quota Guard (Tự động bật Tiết kiệm gắt)** · Hạn mức còn **${remStr}%** — đã siết đọc file theo vùng, gộp lệnh song song & rút gọn phản hồi cho phiên này.`;
  }

  return {
    injected: Boolean(systemMessage),
    effectiveMode,
    autoEscalated,
    byteLength: Buffer.byteLength(systemMessage, 'utf8'),
    systemMessage,
    userMarkdown
  };
}

function fmtMinsShort(mins, lang) {
  if (mins == null || !Number.isFinite(mins) || mins <= 0) return '';
  const m = Math.round(mins);
  if (m < 60) return lang === 'en' ? ` (resets in ${m}m)` : ` (nhả sau ${m}p)`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return lang === 'en'
    ? ` (resets in ${rem > 0 ? `${h}h ${rem}m` : `${h}h`})`
    : ` (nhả sau ${rem > 0 ? `${h}g ${rem}p` : `${h}g`})`;
}

/**
 * Check once-per-conversation milestone alerts for PostInvocation (`systemMessage: ""` -> 0 LLM tokens).
 */
function checkMilestoneInlineAlert({
  conversationId,
  prevMilestones = null,
  peakContextTokens = 0,
  quota = null,
  quotaGuard = null,
  lang = 'vi'
} = {}) {
  const guard = sanitizeQuotaGuard(quotaGuard, DEFAULT_QUOTA_GUARD);
  if (!conversationId || guard.mode === 'off' || !guard.inlineAlerts) {
    return { userMarkdown: null, nextMilestones: prevMilestones || {} };
  }

  const map = prevMilestones && typeof prevMilestones === 'object' ? { ...prevMilestones } : {};
  const entry = map[conversationId] && typeof map[conversationId] === 'object'
    ? { ...map[conversationId] }
    : { ctxWarn: false, low30: false, low15: false, updatedAtMs: 0 };

  let userMarkdown = null;
  const minRem = quota?.minRemainingPct;
  const planLabel = quota?.plan?.label || 'Antigravity';
  const r5 = quota?.window5h?.remainingPct;
  const r7 = quota?.window7d?.remainingPct;
  const isWeeklyBottleneck = r7 != null && Number.isFinite(r7) && (r5 == null || !Number.isFinite(r5) || r7 < r5);
  const resetHint = fmtMinsShort(isWeeklyBottleneck ? quota?.window7d?.nextReleaseInMinutes : quota?.window5h?.nextReleaseInMinutes, lang);
  const altGroup = quota?.pacing?.alternateGroup;

  if (minRem != null && Number.isFinite(minRem) && minRem <= 15 && !entry.low15) {
    entry.low15 = true;
    entry.low30 = true;
    const altNoteVi = altGroup ? ` Nhóm **${altGroup.name}** hiện vẫn còn **${Math.round(altGroup.remainingPct)}%**.` : '';
    const altNoteEn = altGroup ? ` **${altGroup.name}** still has **${Math.round(altGroup.remainingPct)}%** left.` : '';
    userMarkdown = lang === 'en'
      ? `> **Quota Critical (${planLabel}: ${Math.round(minRem)}% left${resetHint})** · Switch to **Gemini 4 Hydrogen** (~2.6× lighter) or run \`/compact\` before heavy edits.${altNoteEn}`
      : `> **Quota chạm vùng đỏ (${planLabel}: còn ${Math.round(minRem)}%${resetHint})** · Đề xuất hạ sang **Gemini 4 Hydrogen** (nhẹ hơn ~2.6×) hoặc gõ \`/compact\` trước bước sửa lớn.${altNoteVi}`;
  } else if (minRem != null && Number.isFinite(minRem) && minRem <= 30 && !entry.low30) {
    entry.low30 = true;
    userMarkdown = lang === 'en'
      ? `> **Quota Notice (${planLabel}: ${Math.round(minRem)}% left${resetHint})** · Pin explicit \`@file\` targets and keep turns focused to stretch remaining quota.`
      : `> **Lưu ý Quota (${planLabel}: còn ${Math.round(minRem)}%${resetHint})** · Ưu tiên gắn thẳng \`@file\` cần sửa và tránh quét rộng để giữ lượt gọi.`;
  } else if (peakContextTokens >= guard.compactWarnTokens && !entry.ctxWarn) {
    entry.ctxWarn = true;
    const ctxK = Math.round(peakContextTokens / 1000);
    userMarkdown = lang === 'en'
      ? `> **Context reached ${ctxK}K tokens** · Run \`/compact\` (or open a fresh thread for a new topic) to avoid high cache-read drag and compaction spikes.`
      : `> **Ngữ cảnh phiên đã chạm ${ctxK}K token** · Gõ \`/compact\` (hoặc mở chat mới nếu sang việc khác) để tránh gánh phí đọc lịch sử dài mỗi lượt.`;
  }

  if (userMarkdown) {
    entry.updatedAtMs = Date.now();
    map[conversationId] = entry;
    // Prune map to 12 most recent conversations so phase.json stays tiny
    const keys = Object.keys(map);
    if (keys.length > 12) {
      keys
        .sort((a, b) => (Number(map[b]?.updatedAtMs) || 0) - (Number(map[a]?.updatedAtMs) || 0))
        .slice(12)
        .forEach((k) => { delete map[k]; });
    }
  }

  return { userMarkdown, nextMilestones: map };
}

module.exports = {
  MAX_INJECTION_BYTES,
  isAgyFastActive,
  listWorkspaceCandidateFiles,
  collectCompactWorkspaceSnapshot,
  buildSessionStartInjection,
  checkMilestoneInlineAlert
};
