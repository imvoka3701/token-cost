# Token Cost Tracker Plugin

Antigravity native plugin + MCP App for tracking real input, prompt-cache-read, and output tokens and calculating USD & VND costs across all Antigravity models (Gemini 4 Hydrogen/Neon/Carbon/Argon, Gemini 3.x/2.5, Claude Sonnet/Opus 5.5 & 4.x, and custom models).

## Included

- **MCP App Dashboard** (`open_dashboard`): Interactive side-pane (`+` menu -> **Token Cost**) and left-sidebar full-page analytics + model comparator + live pricing editor.
- **Skill** (`token-cost`): Ask naturally about session spend, daily/monthly totals, cache savings, or compare model costs.
- **Live Hooks** (`hooks.json`): Updates `~/.gemini/config/token-cost-live.json` after each invocation/turn so the Antigravity IDE Status Bar stays live in real time, with optional zero-context-overhead inline cost badges (`inlineHookBadge: true`).
