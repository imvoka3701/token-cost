import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { execFileSync, spawn } from 'child_process';
import { fileURLToPath } from 'url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PLUGIN_SRC = path.join(ROOT, 'plugin');
const IDE_SRC = path.join(ROOT, 'ide-extension');
const UI_SRC = path.join(ROOT, 'ui');

const flags = new Set(process.argv.slice(2));
const doSyncPlugin = flags.has('--sync-plugin') || flags.has('--all');
const doZipPlugin = flags.has('--zip-plugin') || flags.has('--all');
const doVsix = flags.has('--vsix') || flags.has('--all');
const doOverlay = flags.has('--overlay') || flags.has('--all');

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Write a strict PKWARE APPNOTE-compliant ZIP using POSIX `/` forward-slash paths
 * (avoids PowerShell Compress-Archive backslash `\` paths that break cross-platform ZIP installers).
 */
function writePosixZipFromDir(srcDir, outZipPath) {
  const files = [];
  const walk = (dir, relBase) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      const abs = path.join(dir, ent.name);
      const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
      if (ent.isDirectory()) walk(abs, rel);
      else if (ent.isFile()) files.push({ abs, rel });
    }
  };
  walk(srcDir, '');

  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);

  for (const f of files) {
    const raw = fs.readFileSync(f.abs);
    const nameBuf = Buffer.from(f.rel.replace(/\\/g, '/'), 'utf8');
    const crc = crc32(raw);
    const deflated = zlib.deflateRawSync(raw, { level: 6 });
    const useDeflate = deflated.length < raw.length;
    const comp = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(dosTime, 10);
    lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    localParts.push(lh, nameBuf, comp);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE((3 << 8) | 20, 4); // Unix + version 2.0
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(dosTime, 12);
    ch.writeUInt16LE(dosDate, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + comp.length;
  }

  const cdBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(outZipPath, Buffer.concat([...localParts, cdBuf, eocd]));
}

function copyDir(src, dst) {
  ensureDir(dst);
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function mirrorDir(src, dst, allowedTopEntries = null) {
  ensureDir(dst);
  const keep = new Set(allowedTopEntries || fs.readdirSync(src));
  for (const ent of fs.readdirSync(dst, { withFileTypes: true })) {
    if (!keep.has(ent.name)) {
      try {
        fs.rmSync(path.join(dst, ent.name), { recursive: true, force: true });
      } catch {}
    }
  }
  for (const name of keep) {
    const s = path.join(src, name);
    const d = path.join(dst, name);
    if (!fs.existsSync(s)) continue;
    const st = fs.statSync(s);
    if (st.isDirectory()) {
      mirrorDir(s, d);
    } else {
      try {
        fs.copyFileSync(s, d);
      } catch (err) {
        if (err && (err.code === 'EBUSY' || err.code === 'EPERM')) {
          stopRunningPluginProcesses();
          fs.copyFileSync(s, d);
        } else {
          throw err;
        }
      }
    }
  }
}

function stopRunningPluginProcesses() {
  if (process.platform !== 'win32') return;
  try {
    execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        [
          'Get-Process AntigravityChibiOverlay -ErrorAction SilentlyContinue | Stop-Process -Force;',
          "Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'plugins[\\\\/]token-cost[\\\\/]dist[\\\\/]server\\.cjs' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue };",
          'Start-Sleep -Milliseconds 500'
        ].join(' ')
      ],
      { stdio: 'ignore' }
    );
  } catch {
    // ignore if not running
  }
}

function buildAntigravityOverlay() {
  if (process.platform !== 'win32') return;
  const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
  const wpfDir = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\WPF';
  const fxDir = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319';
  const srcFile = path.join(ROOT, 'overlay', 'AntigravityChibiOverlay.cs');
  if (!fs.existsSync(csc) || !fs.existsSync(srcFile)) {
    console.log('[build] Skipping Antigravity Overlay (csc.exe or source missing).');
    return;
  }

  stopRunningPluginProcesses();

  const distOvDir = path.join(ROOT, 'dist', 'AntigravityChibiOverlay');
  const pluginOvDir = path.join(PLUGIN_SRC, 'dist', 'overlay');
  const dataOvDir = path.join(os.homedir(), '.gemini', 'plugin_data', 'token-cost', 'overlay');

  ensureDir(distOvDir);
  const exeOut = path.join(distOvDir, 'AntigravityChibiOverlay.exe');

  console.log('[build] Compiling Antigravity-Scoped Shinnosuke Overlay v2 -> dist/AntigravityChibiOverlay/AntigravityChibiOverlay.exe');
  execFileSync(
    csc,
    [
      '/nologo',
      '/utf8output',
      '/codepage:65001',
      '/target:winexe',
      '/optimize+',
      `/out:${exeOut}`,
      `/r:${path.join(wpfDir, 'PresentationFramework.dll')}`,
      `/r:${path.join(wpfDir, 'PresentationCore.dll')}`,
      `/r:${path.join(wpfDir, 'WindowsBase.dll')}`,
      `/r:${path.join(fxDir, 'System.Xaml.dll')}`,
      `/r:${path.join(fxDir, 'System.Web.Extensions.dll')}`,
      `/r:${path.join(fxDir, 'System.Windows.Forms.dll')}`,
      `/r:${path.join(fxDir, 'System.Drawing.dll')}`,
      srcFile
    ],
    { stdio: 'inherit' }
  );

  const assetsSrc = path.join(ROOT, 'overlay', 'assets');
  if (fs.existsSync(assetsSrc)) {
    mirrorDir(assetsSrc, path.join(distOvDir, 'assets'));
  }

  // 1. Bundle directly inside `plugin/dist/overlay/` so the plugin folder is 100% self-contained on any Windows PC
  ensureDir(pluginOvDir);
  fs.copyFileSync(exeOut, path.join(pluginOvDir, 'AntigravityChibiOverlay.exe'));
  if (fs.existsSync(assetsSrc)) {
    mirrorDir(assetsSrc, path.join(pluginOvDir, 'assets'));
  }

  // 2. Sync to unified user plugin_data directory (`~/.gemini/plugin_data/token-cost/overlay/`)
  ensureDir(dataOvDir);
  try {
    fs.copyFileSync(exeOut, path.join(dataOvDir, 'AntigravityChibiOverlay.exe'));
  } catch (err) {
    console.log(`[build] Note: could not overwrite ${dataOvDir} (${err.code || err.message})`);
  }
  if (fs.existsSync(assetsSrc)) {
    mirrorDir(assetsSrc, path.join(dataOvDir, 'assets'));
  }

  const sz = (fs.statSync(exeOut).size / 1024).toFixed(1);
  console.log(`[build] Antigravity Overlay ready (${sz} KB) -> bundled in plugin/dist/overlay + ${dataOvDir}`);
}

function buildSingleFileHtml(entryFile, outHtmlPath) {
  const res = esbuild.buildSync({
    entryPoints: [entryFile],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: true
  });
  const jsCode = res.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');
  const comicCssPath = path.join(UI_SRC, 'comic-font.css');
  const comicCss = fs.existsSync(comicCssPath) ? fs.readFileSync(comicCssPath, 'utf8') + '\n' : '';
  const cssCode = comicCss + fs.readFileSync(path.join(UI_SRC, 'styles.css'), 'utf8');
  const tpl = fs.readFileSync(path.join(UI_SRC, 'template.html'), 'utf8');
  const html = tpl
    .replace('/*__INLINE_CSS__*/', () => cssCode)
    .replace('/*__INLINE_JS__*/', () => jsCode);
  ensureDir(path.dirname(outHtmlPath));
  fs.writeFileSync(outHtmlPath, html, 'utf8');
  return Buffer.byteLength(html, 'utf8');
}

async function main() {
  console.log('[build] Bundling plugin MCP server...');
  await esbuild.build({
    entryPoints: [path.join(PLUGIN_SRC, 'src', 'server.mjs')],
    outfile: path.join(PLUGIN_SRC, 'dist', 'server.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    minify: false
  });

  console.log('[build] Bundling plugin CLI helper...');
  await esbuild.build({
    entryPoints: [path.join(ROOT, 'core', 'cli.js')],
    outfile: path.join(PLUGIN_SRC, 'dist', 'cli.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20'
  });

  console.log('[build] Bundling plugin lifecycle hook...');
  await esbuild.build({
    entryPoints: [path.join(PLUGIN_SRC, 'src', 'hook-track-cost.js')],
    outfile: path.join(PLUGIN_SRC, 'hooks', 'track-cost.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20'
  });

  console.log('[build] Bundling MCP App single-file HTML...');
  const mcpHtmlBytes = buildSingleFileHtml(
    path.join(UI_SRC, 'mcp-entry.js'),
    path.join(PLUGIN_SRC, 'dist', 'app.html')
  );
  console.log(`[build] plugin/dist/app.html = ${(mcpHtmlBytes / 1024).toFixed(1)} KB`);

  console.log('[build] Bundling IDE extension & Webview HTML...');
  await esbuild.build({
    entryPoints: [path.join(IDE_SRC, 'src', 'extension.js')],
    outfile: path.join(IDE_SRC, 'dist', 'extension.js'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    external: ['vscode']
  });
  const ideHtmlBytes = buildSingleFileHtml(
    path.join(UI_SRC, 'vscode-entry.js'),
    path.join(IDE_SRC, 'media', 'webview.html')
  );
  console.log(`[build] ide-extension/media/webview.html = ${(ideHtmlBytes / 1024).toFixed(1)} KB`);

  // Build overlay BEFORE syncing plugin so `plugin/dist/overlay/` is copied into `~/.gemini/config/plugins/token-cost/`!
  if (doOverlay) {
    buildAntigravityOverlay();
  }

  if (doSyncPlugin) {
    if (process.platform === 'win32') {
      stopRunningPluginProcesses();
    }
    const targetDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'token-cost');
    console.log(`[build] Clean-installing self-contained plugin -> ${targetDir}`);
    mirrorDir(PLUGIN_SRC, targetDir, ['plugin.json', 'README.md', 'mcp_config.json', 'hooks.json', 'assets', 'skills', 'hooks', 'dist']);
    console.log('[build] Plugin clean-installed.');

    // Auto-relaunch AntigravityChibiOverlay.exe if user currently has Window Overlay enabled in pricing.json
    if (process.platform === 'win32') {
      try {
        const prPath = path.join(os.homedir(), '.gemini', 'plugin_data', 'token-cost', 'pricing.json');
        if (fs.existsSync(prPath)) {
          const pr = JSON.parse(fs.readFileSync(prPath, 'utf8'));
          const pet = pr?.settings?.pet;
          if (pet && pet.enabled !== false && pet.mode === 'window') {
            const ovExe = path.join(targetDir, 'dist', 'overlay', 'AntigravityChibiOverlay.exe');
            if (fs.existsSync(ovExe)) {
              const child = spawn(ovExe, [], { cwd: path.dirname(ovExe), detached: true, stdio: 'ignore' });
              child.unref();
              console.log('[build] Relaunched updated AntigravityChibiOverlay.exe for active window mode.');
            }
          }
        }
      } catch {}
    }
  }

  if (doZipPlugin) {
    const outDir = path.join(ROOT, 'dist');
    ensureDir(outDir);
    const pluginMeta = JSON.parse(fs.readFileSync(path.join(PLUGIN_SRC, 'plugin.json'), 'utf8'));
    const stageDir = path.join(outDir, '_plugin_stage');
    if (fs.existsSync(stageDir)) fs.rmSync(stageDir, { recursive: true, force: true });
    mirrorDir(PLUGIN_SRC, stageDir, ['plugin.json', 'README.md', 'mcp_config.json', 'hooks.json', 'assets', 'skills', 'hooks', 'dist']);
    const zipOut = path.join(outDir, `token-cost-plugin-${pluginMeta.version || '2.1.0'}.zip`);
    if (fs.existsSync(zipOut)) fs.unlinkSync(zipOut);
    writePosixZipFromDir(stageDir, zipOut);
    fs.rmSync(stageDir, { recursive: true, force: true });
    const zipKb = (fs.statSync(zipOut).size / 1024).toFixed(1);
    console.log(`[build] Self-contained POSIX Plugin ZIP ready (${zipKb} KB): ${zipOut}`);
  }

  if (doVsix) {
    const outDir = path.join(ROOT, 'dist');
    ensureDir(outDir);
    const idePkg = JSON.parse(fs.readFileSync(path.join(IDE_SRC, 'package.json'), 'utf8'));
    const vsixOut = path.join(outDir, `antigravity-token-cost-${idePkg.version || '2.1.0'}.vsix`);
    const vsceBin = path.join(
      ROOT,
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'vsce.cmd' : 'vsce'
    );
    console.log(`[build] Packaging VSIX -> ${vsixOut}`);
    execFileSync(
      process.platform === 'win32' ? 'cmd.exe' : vsceBin,
      process.platform === 'win32'
        ? ['/c', vsceBin, 'package', '--no-dependencies', '--allow-missing-repository', '-o', vsixOut]
        : ['package', '--no-dependencies', '--allow-missing-repository', '-o', vsixOut],
      { cwd: IDE_SRC, stdio: 'inherit' }
    );
    console.log(`[build] VSIX ready: ${vsixOut}`);
  }
}

main().catch((err) => {
  console.error('[build] FAILED:', err);
  process.exit(1);
});
