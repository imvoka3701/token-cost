# Antigravity Token Cost (`v2.1.0`)

Real-time token counter, live Antigravity `/usage` quota monitor, USD/VND cost analytics, per-project & effort-variant spend breakdown, zero-token prompt optimizer, all-model cost comparator, and Shinnosuke Chibi companion for **Antigravity App**, **Antigravity IDE**, and **Antigravity CLI**.

## Architecture

- `core/` — Shared pricing engine (15+ Antigravity models, effort variant extraction, `>200K` tiered context pricing, live USD->VND FX sync), incremental byte-offset transcript indexer (`usage-index-v2.json`), real Antigravity `/usage` + `/credits` quota engine (zero invented USD caps), local 0-token prompt optimizer, deterministic Chibi FSM (`pet.js`), and unified atomic `~/.gemini/plugin_data/token-cost/` storage (`storage.js`).
- `ui/` — Shared iOS 26 Liquid Glass interactive dashboard (`dashboard.js`, `pet-widget.js`, `pet-roster.js`, `pet-sprites.js`, `styles.css`, `template.html`) with LIVE auto-sync, effort-level breakdown, customizable backdrop/accent/glass studio, and data-grounded 4-costume Shinnosuke companion.
- `overlay/` — Self-contained Windows WPF Shinnosuke companion (`AntigravityChibiOverlay.cs` + 4x12 sprite assets) strictly scoped inside the Antigravity window frame (`DwmGetWindowAttribute` + `GetAncestor` WebView2 support + `FileSystemWatcher` + 6-guard anti-scroll human typing detector, zero OS keyboard hooks).
- `plugin/` — Native Antigravity plugin (`plugin.json`, MCP App server `src/server.mjs`, lifecycle hook `src/hook-track-cost.js`, `hooks.json`, skill `skills/token-cost/SKILL.md`).
- `ide-extension/` — Antigravity IDE (VS Code) extension with live Status Bar counter, `ViewColumn.Beside` dashboard panel, dockable Activity Bar sidebar view, and active-file/selection cost estimator.
- `scripts/` — `esbuild` + `csc.exe` bundler, clean plugin installer, self-contained `.zip` & `.vsix` packager (`build.mjs`), and automated unit/integration/MCP test suite (`test.mjs`).

## Build & Package

```bash
npm install

# Build all bundles, compile Windows overlay, sync plugin, and package .zip + .vsix
npm run build:all

# Run automated test suite
npm test
```

## Release Artifacts (`dist/`)

Running `npm run build:all` outputs two self-contained distributables in `dist/`:
- `dist/token-cost-plugin-2.1.0.zip` — Self-contained Antigravity App plugin bundle (verified via `agy plugin validate --strict`).
- `dist/antigravity-token-cost-2.1.0.vsix` — Antigravity IDE / VS Code extension package:

```bash
antigravity --install-extension dist/antigravity-token-cost-2.1.0.vsix --force
```
