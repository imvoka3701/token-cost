# Token Cost Tracker Plugin

Antigravity native plugin + MCP App for tracking real input, prompt-cache-read, and output tokens and calculating USD & VND costs across all Antigravity models (Gemini 4 Hydrogen/Neon/Carbon/Argon, Gemini 3.x/2.5, Claude Sonnet/Opus 5.5 & 4.x, and custom models).

## Included

- **MCP App Dashboard** (`open_dashboard`): Interactive side-pane (`+` menu -> **Token Cost**) and left-sidebar full-page analytics + model comparator + live pricing editor.
- **Skill** (`token-cost`): Ask naturally about session spend, daily/monthly totals, cache savings, or compare model costs.
- **Self-Contained Chibi Companion** (`plugin/dist/overlay/`): Bundled Shinnosuke 4-costume companion inside Token Cost or across the Antigravity window (`FileSystemWatcher` + lazy sprite loader, zero OS keyboard hooks).
- **Live Hooks** (`hooks.json`): Updates `~/.gemini/plugin_data/token-cost/` (`phase.json`, `live.json`, `ag-usage.json`) in real time on `SessionStart`, `PreInvocation`, `PostToolUse`, `PostInvocation`, and `Stop`, with optional zero-context-overhead inline cost badges (`inlineHookBadge: true`).
