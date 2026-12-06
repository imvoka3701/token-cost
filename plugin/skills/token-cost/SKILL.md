---
name: token-cost
description: >-
  Calculate and track input, prompt-cache-read, and output token counts and
  USD/VND monetary costs across all Antigravity models (Gemini 4 Hydrogen,
  Neon, Carbon, Argon; Gemini 3.8/3 Flash, 3.1 Pro; Claude Sonnet/Opus 5.5
  and 4.x) across Antigravity App, Antigravity IDE, and Antigravity CLI.
  Use whenever the user asks about token usage, session cost, daily/weekly/monthly
  spend, cache savings, model pricing, or comparing costs across models (e.g.
  "tính tiền token", "giá model", "hết bao nhiêu tiền", "token cost", "compare
  model cost", "show usage dashboard").
---

# Antigravity Token Cost Tracker

## Token Accounting Semantics (Verified)

Antigravity transcripts (`~/.gemini/{antigravity,antigravity-ide,antigravity-cli}/brain/<id>/.system_generated/logs/transcript.jsonl`) record exact per-step token counts on `PLANNER_RESPONSE` and `CHECKPOINT` steps:

- `input_tokens`: **uncached (fresh) input tokens only** (does NOT include `cache_read_tokens`).
- `cache_read_tokens`: **cached prompt read tokens** (95% discount on Gemini 4 & Claude 5.5; 90% on Gemini 3.x & Claude 4.x).
- `output_tokens`: **generated output + thinking/reasoning tokens**.
- Total prompt context for a step = `input_tokens + cache_read_tokens` (used for `>200K` tiered models like Gemini 3.1 Pro).
- `CHECKPOINT` steps are context-compaction LLM calls that inherit the conversation's active model.

## Primary Workflow: Use MCP Tools

Prefer the bundled `token-cost_token_cost_mcp` MCP tools whenever available:

1. **Interactive Dashboard (Overview / Projects / Sessions / Compare / Settings)**:
   Call `open_dashboard` (optional args: `days`, `surface`, `project`: `"all"` or project name/ID/folder path, `tab`: `"overview" | "projects" | "sessions" | "calculator" | "pricing"`).
   - Opens the interactive Token Cost MCP App inline or in the side pane (`aux_pane`), and is also available from the left sidebar (`Token Cost`).
2. **Usage Summary (Global or Per-Project — Today / 7d / 30d / All-Time)**:
   Call `get_usage_summary` with `{ days: 1 | 7 | 30 | 0, surface: "all" | "antigravity" | "antigravity-ide" | "antigravity-cli", project?: "all" | "<project-name-or-id>" }`.
   - Automatically groups every session (and its subagents) under its workspace/project folder (`byProject`).
3. **Current or Specific Session Cost**:
   Call `get_conversation_cost` with `{ conversationId?: "<id>", includeSteps?: true }`. Omit `conversationId` to inspect the active/latest conversation.
4. **Calculate or Compare Across All Models**:
   Call `calculate_cost` with `{ inputTokens, cacheReadTokens, outputTokens }` or `{ inputText, outputText }` or `{ filePaths: [...] }`.
   Omit `model` to compare **every Antigravity model** sorted cheapest-to-priciest in both USD and VND.
5. **Plan Quota & Burn-Rate Manager**:
   Call `get_quota_status` (synced live from `agy -p "/usage" --output-format json` + `/credits` for Individual/Free, Google AI Plus, Pro, Ultra, Enterprise, and Direct Gemini API — zero invented USD caps) or `calibrate_quota` (optional user-recorded calibration or per-project budget guard).
6. **Zero-Token Prompt Optimizer**:
   Call `optimize_prompt` with `{ prompt, plan?, currentModel?, currentContextTokens?, lang? }` to detect quota traps, recommend the best model for the user's plan, and produce a tightened prompt.
7. **View Official Pricing / Preferences**:
   Call `get_model_pricing` (locked official rates + live market USD->VND FX) or `update_pricing` (persists display preferences to `~/.gemini/plugin_data/token-cost/pricing.json`).

## CLI Fallback (If MCP Server Is Not Connected)

Run the bundled CLI directly from this plugin directory:

```bash
node ../../dist/cli.cjs today
node ../../dist/cli.cjs summary --days 30 --surface all
node ../../dist/cli.cjs session
node ../../dist/cli.cjs models
node ../../dist/cli.cjs compare --in 50000 --cache 200000 --out 8000
```

## Reporting Guidelines

- Always show **both USD and VND** (using the configured `vndPerUsd` rate), and distinguish **API-equivalent cost** from flat Antigravity subscription tiers (Free / AI Pro / Ultra).
- Report **fresh input**, **cache read** (+ cache hit % and $ saved), and **output** tokens separately so the user sees why prompt caching matters.
- If legacy IDE transcripts lack API token counters, state clearly whether numbers are `exact` or `estimated`.
