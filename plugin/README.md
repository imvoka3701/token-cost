# Antigravity Token Cost & Quota Guard (`v2.4.0`)

100% local Antigravity native plugin + MCP App for active **Free / Plus / Pro / Ultra / Enterprise** quota protection, live dual-pool **Gemini vs Claude & GPT** pacing, 7-day KV-cache leak forensics, zero-token workspace `@file` prompt tightening, USD/VND cost analytics across 15+ models, and the **Chibi Studio** companion.

## Highlights

- **Interactive Liquid Glass Dashboard (`open_dashboard`)**: Open from the left sidebar or Aux Pane `+` menu (`Overview`, `Quota & Prompt`, `Projects`, `Sessions`, `Compare`, `Chibi`, `Settings`) with Dark/Light Glass themes and instant live first-install sync.
- **Active Quota Guard & Leak Forensics (`get_quota_status`, `optimize_prompt`, `calibrate_quota`)**: Parallel `agy /usage`, `/credits`, and `agy models` sync; once-per-session `SessionStart` guard preserving 99%+ KV-cache prefix alignment; 0-token workspace-grounded prompt tightener with automatic cross-pool model routing.
- **Chibi Studio & Zero-Bloat Windows Overlay (`plugin/dist/overlay/`)**: 7 built-in Studio Chibis × 12 live hook poses (`Paimon`, `Elysia Elf`, `Pom-Pom`, `Yuki Cyber`, `Ren Kitsune`, `Shin & Shiro`, `Shin Dino`), 8 orbital sidekick gear modules, up to 5 simultaneous squad companions, per-window `HWND` project isolation, `60–180 MB` RAM Guard (`SoftwareOnly` + Lazy LRU), and Zero-Token Avatar Lab (Gen Z Vibe, Modular SVG v3, 1-photo 12-pose CV auto-rig, native `.zip` / `.chibipack` import & export).
- **Crash-Hardened Lifecycle Hooks (`hooks.json`)**: Sub-2ms atomic state tracking in `~/.gemini/plugin_data/token-cost/` across `SessionStart`, `PreInvocation`, `PostToolUse`, `PostInvocation`, and `Stop`, with optional 0-context inline cost badges.
- **Standalone CLI (`dist/cli.cjs`)**: Run `today`, `summary`, `projects`, `quota`, `optimize`, `session`, `models`, and `compare` directly from any terminal.
