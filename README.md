# Antigravity Token Cost

Real-time token counter, USD/VND cost analytics, per-project spend breakdown, Antigravity plan quota monitor, zero-token prompt optimizer, and all-model cost comparator for **Antigravity App**, **Antigravity IDE**, and **Antigravity CLI**.

## Architecture

- `core/` — Shared pricing engine (15+ Antigravity models, `>200K` tiered pricing, automatic live USD→VND FX sync), transcript scanner (per-project & recursive subagent attribution), 5h/7d quota tracker, local 0-token prompt optimizer, and CLI.
- `ui/` — Shared Liquid Glass interactive dashboard (`dashboard.js`, `styles.css`, `template.html`, `mcp-entry.js`, `vscode-entry.js`) with LIVE auto-sync, customizable backdrop/accent/border/glass studio, and compact side-pane mode.
- `plugin/` — Native Antigravity plugin (`plugin.json`, MCP App server `src/server.mjs`, lifecycle hook `src/hook-track-cost.js`, `hooks.json`, skill `skills/token-cost/SKILL.md`).
- `ide-extension/` — Antigravity IDE (VS Code) extension with live Status Bar counter, `ViewColumn.Beside` dashboard panel, dockable Activity Bar sidebar view, and active-file/selection cost estimator.
- `scripts/` — `esbuild` single-file bundler, plugin sync, VSIX packager (`build.mjs`), and automated unit/integration/MCP test suite (`test.mjs`).

## Build & Install

```bash
npm install

# Build bundles, sync native plugin to ~/.gemini/config/plugins/token-cost, and package .vsix
node scripts/build.mjs --all

# Run automated test suite
npm test
```

Install the packaged IDE extension:

```bash
antigravity-ide --install-extension dist/antigravity-token-cost-1.0.0.vsix --force
```
