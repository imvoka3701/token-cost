import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PLUGIN_SRC = path.join(ROOT, 'plugin');
const IDE_SRC = path.join(ROOT, 'ide-extension');
const UI_SRC = path.join(ROOT, 'ui');

const flags = new Set(process.argv.slice(2));
const doSyncPlugin = flags.has('--sync-plugin') || flags.has('--all');
const doVsix = flags.has('--vsix') || flags.has('--all');

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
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
  const cssCode = fs.readFileSync(path.join(UI_SRC, 'styles.css'), 'utf8');
  const tpl = fs.readFileSync(path.join(UI_SRC, 'template.html'), 'utf8');
  const html = tpl
    .replace('/*__INLINE_CSS__*/', () => cssCode)
    .replace('/*__INLINE_JS__*/', () => jsCode);
  ensureDir(path.dirname(outHtmlPath));
  fs.writeFileSync(outHtmlPath, html, 'utf8');
  return Buffer.byteLength(html, 'utf8');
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

  if (doSyncPlugin) {
    const targetDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'token-cost');
    console.log(`[build] Syncing plugin -> ${targetDir}`);
    ensureDir(targetDir);
    for (const file of ['plugin.json', 'README.md', 'mcp_config.json', 'hooks.json']) {
      fs.copyFileSync(path.join(PLUGIN_SRC, file), path.join(targetDir, file));
    }
    for (const dir of ['assets', 'skills', 'hooks', 'dist']) {
      copyDir(path.join(PLUGIN_SRC, dir), path.join(targetDir, dir));
    }
    console.log('[build] Plugin synced cleanly.');
  }

  if (doVsix) {
    const outDir = path.join(ROOT, 'dist');
    ensureDir(outDir);
    const vsixOut = path.join(outDir, 'antigravity-token-cost-1.0.0.vsix');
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
