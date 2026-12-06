---
name: token-cost
description: >-
  Manage Antigravity subscription quota (Google AI Plus, Pro, Ultra, Free,
  Enterprise), active SessionStart Quota Guard, KV-cache & tool-batching leak
  forensics, workspace-grounded prompt tightening, and exact input/cache-read/output
  token USD/VND costs across all models (Gemini 4 Hydrogen, Neon, Carbon, Argon;
  Claude Sonnet/Opus 5.5 and 4.x) across Antigravity App, IDE, and CLI. Use whenever
  the user asks about remaining quota %, Plus/Pro/Ultra pacing, saving quota,
  tightening prompts, session cost, daily/monthly spend, cache savings, or model
  pricing (e.g. "kiểm tra quota", "còn bao nhiêu % quota", "bật tiết kiệm quota",
  "gọt prompt", "tính tiền token", "token cost", "show usage dashboard").
---

# Antigravity Token Cost & Quota Guard

## Token & Quota Accounting Semantics

Antigravity transcripts (`~/.gemini/{antigravity,antigravity-ide,antigravity-cli}/brain/<id>/.system_generated/logs/transcript.jsonl`) record exact per-step token counts on `PLANNER_RESPONSE` and `CHECKPOINT` steps:

- `input_tokens`: **uncached (fresh) input tokens only** (excludes `cache_read_tokens`).
- `cache_read_tokens`: **cached prompt read tokens** (95% discount on Gemini 4 & Claude 5.5; 90% on Gemini 3.x & Claude 4.x).
- `output_tokens`: **generated output + thinking/reasoning tokens** (`5x` fresh input and `100x` cache-read price).
- Live quota percentages & reset timers come directly from `agy -p "/usage" --output-format json` + `/credits` across both **Gemini Models** and **Claude / GPT Models** buckets.

## Primary Workflow: Use MCP Tools

Prefer the bundled `token-cost_token_cost_mcp` MCP tools whenever available:

1. **Interactive Dashboard (`Overview` / `Quota & Prompt` / `Projects` / `Sessions` / `Compare` / `Settings`)**:
   Call `open_dashboard` (optional args: `days`, `surface`, `project`, `tab`: `"overview" | "quota" | "projects" | "sessions" | "calculator" | "pricing"`).
   - Use `tab: "quota"` when the user asks to manage Plus/Pro/Ultra quota, toggle Quota Guard, inspect 7-day quota leaks, or tighten prompts.
2. **Plan Quota, Safe Daily Pace & 7-Day Leak Forensics**:
   Call `get_quota_status` with `{ refresh?: true, plan?: "plus" | "pro" | "ultra" | "free" | "enterprise" }`.
   - Returns 5-hour & weekly remaining `%`, `pacing.safeDailyPct` (`% / day` safe allowance until weekly reset), cross-family bucket availability (`Gemini` vs `Claude/GPT`), and `forensics` (`prefixAlignmentPct`, `cacheBreakCount`, `turnsPer10Tools`, `overCompactSteps`, `heavyShortTurns`).
3. **Active SessionStart Quota Guard (`off` | `smart` | `strict`)**:
   Call `update_pricing` with `{ settings: { quotaGuard: { mode: "smart" | "strict" | "off", injectWorkspaceMap?: true, inlineAlerts?: true } } }`.
   - Injects a static `<=1.4 KB` workspace map + parallel ranged-read & cache-protection rules **once** at `SessionStart` (preserving 99%+ KV-cache prefix alignment on turns 2..N, and automatically yielding workspace snapshot if `agy-fast` is also installed).
4. **Workspace-Grounded Zero-Slop Prompt Tightener (0 API Tokens)**:
   Call `optimize_prompt` with `{ prompt, plan?, currentModel?, currentContextTokens?, pinnedFiles?, lang? }`.
   - Resolves real `@file` paths from the active workspace, factors in live remaining quota `%`, and outputs natural, direct developer instructions without robotic template labels.
5. **Usage Summary & Session Drill-Down**:
   Call `get_usage_summary` (`{ days, surface, project }`) or `get_conversation_cost` (`{ conversationId?, includeSteps?: true }`).
6. **Model Cost Comparator & Official Pricing**:
   Call `calculate_cost` or `get_model_pricing`.

## CLI Fallback (If MCP Server Is Not Connected)

```bash
node ../../dist/cli.cjs today
node ../../dist/cli.cjs summary --days 30 --surface all
node ../../dist/cli.cjs session
node ../../dist/cli.cjs compare --in 50000 --cache 200000 --out 8000
```

## Reporting Guidelines

- Report **live server quota `%` & reset timers** separately from **API-equivalent USD & VND spend**.
- Highlight **Plus / Pro / Ultra safe daily pace (`%/day`)**, **KV cache alignment %**, and whether switching model tier (`Carbon -> Neon -> Hydrogen`) or model family bucket (`Gemini <-> Claude/GPT`) extends remaining turns.
