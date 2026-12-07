'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const SCHEMA_VERSION = 2;

function sleepSyncMs(ms) {
  try {
    const sab = new SharedArrayBuffer(4);
    Atomics.wait(new Int32Array(sab), 0, 0, ms);
  } catch {
    const end = Date.now() + ms;
    while (Date.now() < end) { /* short fallback */ }
  }
}

function getGeminiRoot(geminiHome) {
  if (geminiHome) return geminiHome;
  if (process.env.TOKEN_COST_GEMINI_HOME) return process.env.TOKEN_COST_GEMINI_HOME;
  return path.join(os.homedir(), '.gemini');
}

function getLegacyConfigDir(geminiHome) {
  return path.join(getGeminiRoot(geminiHome), 'config');
}

/**
 * Official Antigravity plugin state namespace: ~/.gemini/plugin_data/token-cost
 */
function getPluginDataDir(geminiHome) {
  if (process.env.TOKEN_COST_DATA_DIR && !geminiHome) {
    return process.env.TOKEN_COST_DATA_DIR;
  }
  return path.join(getGeminiRoot(geminiHome), 'plugin_data', 'token-cost');
}

const LEGACY_FILE_MIGRATIONS = [
  ['token-cost-pricing.json', 'pricing.json'],
  ['token-cost-pricing.json.bak', 'pricing.json.bak'],
  ['token-cost-live.json', 'live.json'],
  ['token-cost-phase.json', 'phase.json'],
  ['token-cost-ag-usage.json', 'ag-usage.json'],
  ['token-cost-fx-cache.json', 'fx-cache.json'],
  ['token-cost-quota.json', 'quota.json'],
  ['token-cost-workspaces.json', 'workspaces.json'],
  ['token-cost-wallpaper.txt', 'wallpaper.txt'],
  ['token-cost-overlay-pos.json', 'overlay-pos.json']
];

let _migratedRoots = new Set();

/**
 * One-time idempotent migration from legacy ~/.gemini/config/token-cost-*
 * into ~/.gemini/plugin_data/token-cost/, preserving all user preferences,
 * wallpaper, custom sprites, and cached manifests without data loss.
 */
function ensureDataDirMigrated(geminiHome) {
  const dataDir = getPluginDataDir(geminiHome);
  if (_migratedRoots.has(dataDir)) return dataDir;

  try {
    fs.mkdirSync(dataDir, { recursive: true });
  } catch {
    return dataDir;
  }

  // Clean up retired Petdex / custom static sprite artifacts if present
  for (const retired of ['petdex-manifest.json', 'pet-sprite.txt']) {
    try {
      const rp = path.join(dataDir, retired);
      if (fs.existsSync(rp)) fs.unlinkSync(rp);
    } catch {}
  }
  try {
    const retiredDir = path.join(dataDir, 'petdex-cache');
    if (fs.existsSync(retiredDir)) fs.rmSync(retiredDir, { recursive: true, force: true });
  } catch {}

  const markerPath = path.join(dataDir, '.migrated-v2');
  if (fs.existsSync(markerPath)) {
    _migratedRoots.add(dataDir);
    return dataDir;
  }

  const legacyDir = getLegacyConfigDir(geminiHome);
  if (fs.existsSync(legacyDir)) {
    for (const [oldName, newName] of LEGACY_FILE_MIGRATIONS) {
      const src = path.join(legacyDir, oldName);
      const dst = path.join(dataDir, newName);
      try {
        if (fs.existsSync(src) && !fs.existsSync(dst)) {
          fs.copyFileSync(src, dst);
        }
      } catch {
        // non-fatal per-file migration
      }
    }
  }

  try {
    fs.writeFileSync(
      markerPath,
      JSON.stringify({ schemaVersion: SCHEMA_VERSION, migratedAt: new Date().toISOString() }) + '\n',
      'utf8'
    );
  } catch {}

  _migratedRoots.add(dataDir);
  return dataDir;
}

function resolveDataFile(fileName, geminiHome) {
  const dir = ensureDataDirMigrated(geminiHome);
  return path.join(dir, fileName);
}

function stripUtf8Bom(txt) {
  if (typeof txt !== 'string' || !txt) return '';
  return txt.charCodeAt(0) === 0xFEFF ? txt.slice(1) : txt;
}

function readJsonSafe(fp, { retries = 4, useBackup = false } = {}) {
  for (let i = 0; i < retries; i++) {
    try {
      if (!fs.existsSync(fp)) break;
      const txt = stripUtf8Bom(fs.readFileSync(fp, 'utf8'));
      if (txt && txt.trim()) {
        const parsed = JSON.parse(txt);
        if (parsed && typeof parsed === 'object') {
          return { exists: true, data: parsed, fromBackup: false };
        }
      }
    } catch {
      // Transient Windows file lock or concurrent rename; retry briefly
    }
    if (i < retries - 1) sleepSyncMs(20);
  }

  if (useBackup) {
    const bak = `${fp}.bak`;
    try {
      if (fs.existsSync(bak)) {
        const txt = stripUtf8Bom(fs.readFileSync(bak, 'utf8'));
        if (txt && txt.trim()) {
          const parsed = JSON.parse(txt);
          if (parsed && typeof parsed === 'object') {
            return { exists: true, data: parsed, fromBackup: true };
          }
        }
      }
    } catch {}
  }

  return { exists: fs.existsSync(fp), data: null, fromBackup: false };
}

function writeJsonAtomic(fp, obj, { keepBackup = false, compact = false } = {}) {
  const dir = path.dirname(fp);
  fs.mkdirSync(dir, { recursive: true });
  const payload =
    obj && typeof obj === 'object' && !Array.isArray(obj) && obj.schemaVersion == null
      ? { schemaVersion: SCHEMA_VERSION, ...obj }
      : obj;
  const serialized = (compact ? JSON.stringify(payload) : JSON.stringify(payload, null, 2)) + '\n';

  if (keepBackup && fs.existsSync(fp)) {
    try {
      const existing = readJsonSafe(fp, { retries: 2 });
      if (existing.data) {
        fs.writeFileSync(`${fp}.bak`, JSON.stringify(existing.data, null, 2) + '\n', 'utf8');
      }
    } catch {}
  }

  const nonce = `${process.pid}.${Date.now()}.${Math.floor(Math.random() * 100000)}`;
  const tmp = `${fp}.tmp.${nonce}`;
  fs.writeFileSync(tmp, serialized, 'utf8');

  for (let i = 0; i < 5; i++) {
    try {
      fs.renameSync(tmp, fp);
      return true;
    } catch (err) {
      if (i === 4) {
        try { fs.copyFileSync(tmp, fp); } catch {}
        try { fs.unlinkSync(tmp); } catch {}
        if (!fs.existsSync(fp)) throw err;
        return true;
      }
      sleepSyncMs(20);
    }
  }
}

/**
 * Enforce bounded disk cache (LRU by mtimeMs) on directory of binary files (e.g. petdex-cache/*.webp).
 */
function pruneDirectoryLru(dirPath, { maxFiles = 60, maxBytes = 8 * 1024 * 1024, ext = null } = {}) {
  try {
    if (!fs.existsSync(dirPath)) return;
    const entries = [];
    let totalBytes = 0;
    for (const name of fs.readdirSync(dirPath)) {
      if (name.includes('.tmp.')) {
        try { fs.unlinkSync(path.join(dirPath, name)); } catch {}
        continue;
      }
      if (ext && !name.toLowerCase().endsWith(ext)) continue;
      const fp = path.join(dirPath, name);
      try {
        const st = fs.statSync(fp);
        if (!st.isFile()) continue;
        totalBytes += st.size;
        entries.push({ fp, size: st.size, mtimeMs: st.mtimeMs });
      } catch {}
    }

    if (entries.length <= maxFiles && totalBytes <= maxBytes) return;
    // Oldest modified first
    entries.sort((a, b) => a.mtimeMs - b.mtimeMs);
    let idx = 0;
    while (idx < entries.length && (entries.length - idx > maxFiles || totalBytes > maxBytes)) {
      try {
        fs.unlinkSync(entries[idx].fp);
        totalBytes -= entries[idx].size;
      } catch {}
      idx++;
    }
  } catch {
    // non-fatal cleanup
  }
}

/**
 * Format any ISO timestamp or epoch ms into local YYYY-MM-DD (never UTC slice(0,10)!).
 */
function formatLocalDayKey(tsOrMs) {
  let d;
  if (typeof tsOrMs === 'number') {
    d = new Date(tsOrMs);
  } else if (typeof tsOrMs === 'string' && tsOrMs) {
    const ms = Date.parse(tsOrMs);
    if (!Number.isFinite(ms)) return 'unknown';
    d = new Date(ms);
  } else {
    return 'unknown';
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

module.exports = {
  SCHEMA_VERSION,
  sleepSyncMs,
  getGeminiRoot,
  getLegacyConfigDir,
  getPluginDataDir,
  ensureDataDirMigrated,
  resolveDataFile,
  readJsonSafe,
  writeJsonAtomic,
  pruneDirectoryLru,
  formatLocalDayKey
};
