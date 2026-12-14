#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const {
  loadPricingConfig,
  savePricingConfig,
  calculateStepCost,
  compareModels,
  estimateTokensFromText,
  formatUsd,
  formatVnd,
  formatTokens
} = require('./pricing');
const { getUsageSummary, getConversationCost } = require('./scanner');
const { getQuotaStatus, updateQuotaCalibration } = require('./quota');
const { analyzeAndOptimizePrompt } = require('./optimizer');
const { getLivePetState } = require('./pet');

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) {
        args[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        const key = a.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('--')) {
          args[key] = next;
          i++;
        } else {
          args[key] = true;
        }
      }
    } else {
      args._.push(a);
    }
  }
  return args;
}

function pad(str, len, right = false) {
  const s = String(str);
  if (s.length >= len) return s;
  return right ? ' '.repeat(len - s.length) + s : s + ' '.repeat(len - s.length);
}

function printSummary(res, jsonMode) {
  if (jsonMode) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  const t = res.totals;
  const label =
    res.filter.days === 1 ? 'Today' :
    res.filter.days > 1 ? `Last ${res.filter.days} days` : 'All time';

  console.log(`\n=== Antigravity Token Cost (${label} · surface=${res.filter.surface}) ===`);
  console.log(`Sessions : ${t.sessions} (${t.steps} steps${t.unpricedSteps ? `, ${t.unpricedSteps} unpriced` : ''})`);
  console.log(`Tokens   : In ${formatTokens(t.inputTokens)} | Cache ${formatTokens(t.cacheReadTokens)} (${t.cacheHitRate.toFixed(1)}% hit) | Out ${formatTokens(t.outputTokens)} | Total ${formatTokens(t.totalTokens)}`);
  console.log(`Cost     : ${formatUsd(t.totalCostUsd)}  (${formatVnd(t.totalCostVnd)})`);
  console.log(`Saved    : ${formatUsd(t.cacheSavingsUsd)}  (${formatVnd(t.cacheSavingsVnd)}) via prompt caching`);
  if (t.planValueMultiplier != null && res.filter.days === 30) {
    console.log(`Plan ROI : ${t.planValueMultiplier.toFixed(2)}x vs ${res.settings.subscriptionPlan} ($${res.settings.subscriptionMonthlyUsd}/mo)`);
  }

  console.log('\nBy Model:');
  console.log(`${pad('Model', 26)} ${pad('Steps', 7, true)} ${pad('Input', 9, true)} ${pad('Cache', 10, true)} ${pad('Output', 9, true)} ${pad('USD', 10, true)} ${pad('VND', 14, true)}`);
  console.log('-'.repeat(92));
  for (const m of res.byModel) {
    console.log(
      `${pad(m.label.slice(0, 26), 26)} ${pad(m.steps, 7, true)} ${pad(formatTokens(m.inputTokens), 9, true)} ${pad(formatTokens(m.cacheReadTokens), 10, true)} ${pad(formatTokens(m.outputTokens), 9, true)} ${pad(formatUsd(m.totalCostUsd), 10, true)} ${pad(formatVnd(m.totalCostVnd), 14, true)}`
    );
  }

  if (res.sessions.length > 0) {
    console.log('\nRecent Sessions (top 10):');
    for (const s of res.sessions.slice(0, 10)) {
      console.log(
        `  ${s.conversationId.slice(0, 8)} [${s.surface}] ${pad(formatUsd(s.totalCostUsd), 9, true)} (${pad(formatVnd(s.totalCostVnd), 11, true)})  ${pad(s.primaryModelLabel, 20)}  ${s.title.slice(0, 48)}`
      );
    }
  }
  console.log('');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0] || 'summary';
  const jsonMode = Boolean(args.json);

  if (cmd === 'quota') {
    const q = getQuotaStatus({ plan: args.plan || null });
    if (jsonMode) {
      console.log(JSON.stringify(q, null, 2));
      return;
    }
    console.log(`\n=== Antigravity Quota (${q.plan.label} · ${q.quotaSource || 'local_est'}) ===`);
    if (q.window5h.enabled) {
      const pct5Str = q.window5h.pct != null ? `${q.window5h.pct.toFixed(1)}%` : 'n/a';
      const rem5Str = q.window5h.remainingPct != null ? ` (${q.window5h.remainingPct.toFixed(0)}% left)` : '';
      const cap5Str = q.window5h.limitUsd != null
        ? `${formatUsd(q.window5h.usedUsd)} / ${formatUsd(q.window5h.limitUsd)}${q.calibrated.fiveHour ? ' calibrated' : ' ref'}`
        : `API-equiv ${formatUsd(q.window5h.usedUsd)}`;
      console.log(`5h Rolling : ${pct5Str}${rem5Str}  [${cap5Str}]`);
      if (q.window5h.nextReleaseInMinutes != null) {
        console.log(`Next Relief: in ${q.window5h.nextReleaseInMinutes} min`);
      }
    }
    const pct7Str = q.window7d.pct != null ? `${q.window7d.pct.toFixed(1)}%` : 'n/a';
    const rem7Str = q.window7d.remainingPct != null ? ` (${q.window7d.remainingPct.toFixed(0)}% left)` : '';
    const cap7Str = q.window7d.limitUsd != null
      ? `${formatUsd(q.window7d.usedUsd)} / ${formatUsd(q.window7d.limitUsd)}${q.calibrated.weekly ? ' calibrated' : ' ref'}`
      : `API-equiv ${formatUsd(q.window7d.usedUsd)}`;
    console.log(`Weekly (7d): ${pct7Str}${rem7Str}  [${cap7Str}]`);
    console.log(`Burn Rate  : ${formatUsd(q.burnRate.lastHourUsd)}/h (${formatTokens(q.burnRate.lastHourTokens)} tok/h)${q.burnRate.runway5hMinutes != null ? ` · 5h runway ~${q.burnRate.runway5hMinutes} min` : ''}`);
    console.log(`Drivers 7d : Heavy models ${q.window7d.heavyModelSharePct.toFixed(0)}% · Subagents ${q.window7d.subagentSharePct.toFixed(0)}% (${q.window7d.subagentSessions} sub) · >300K steps ${q.window7d.highContextSteps}\n`);
    return;
  }

  if (cmd === 'optimize') {
    const prompt = args.prompt || args._.slice(1).join(' ');
    const res = analyzeAndOptimizePrompt({
      prompt,
      plan: args.plan || null,
      currentModel: args.model || null,
      currentContextTokens: Number(args.ctx || 0),
      lang: args.lang || 'vi'
    });
    if (jsonMode) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    console.log(`\n=== Prompt Optimizer (${res.planLabel} · Score ${res.score}/100) ===`);
    console.log(`Recommended Model: ${res.recommendedModel.displayName} (${res.recommendedModel.reasonVi})`);
    console.log(`Est. Turn Cost   : ${formatUsd(res.estimate.beforeUsd)} -> ${formatUsd(res.estimate.afterUsd)} (save ${res.estimate.savingsPct.toFixed(0)}%)`);
    for (const f of res.findings) {
      console.log(`  - [${f.severity.toUpperCase()} · ${f.impact}] ${f.titleVi}: ${f.fixVi}`);
    }
    console.log('\nOptimized Prompt:\n' + res.optimizedPrompt + '\n');
    return;
  }

  if (cmd === 'projects') {
    const days = Number(args.days || 0);
    const res = getUsageSummary({ surface: args.surface || 'all', days, limitSessions: 5 });
    if (jsonMode) {
      console.log(JSON.stringify(res.byProject, null, 2));
      return;
    }
    console.log(`\n=== Antigravity Cost by Project (${days > 0 ? `Last ${days}d` : 'All time'}) ===`);
    console.log(`${pad('Project', 28)} ${pad('Sessions', 10, true)} ${pad('Tokens', 10, true)} ${pad('USD', 10, true)} ${pad('VND', 14, true)}  Folder`);
    console.log('-'.repeat(100));
    for (const p of res.byProject) {
      console.log(
        `${pad(p.name.slice(0, 28), 28)} ${pad(`${p.mainSessions}+${p.subagentSessions}`, 10, true)} ${pad(formatTokens(p.totalTokens), 10, true)} ${pad(formatUsd(p.totalCostUsd), 10, true)} ${pad(formatVnd(p.totalCostVnd), 14, true)}  ${p.folderPath}`
      );
    }
    console.log('');
    return;
  }

  if (cmd === 'summary' || cmd === 'today' || cmd === 'week' || cmd === 'month') {
    const days =
      cmd === 'today' ? 1 :
      cmd === 'week' ? 7 :
      cmd === 'month' ? 30 :
      Number(args.days || 0);
    const res = getUsageSummary({
      surface: args.surface || 'all',
      days,
      project: args.project || 'all',
      includeLegacyEstimated: args['include-estimated'] ? true : null,
      limitSessions: Number(args.limit || 50)
    });
    printSummary(res, jsonMode);
    return;
  }

  if (cmd === 'session') {
    const conv = getConversationCost({
      conversationId: args.id || args._[1] || null,
      transcriptPath: args.transcript || null,
      includeSteps: Boolean(args.steps || jsonMode)
    });
    if (!conv) {
      console.error('No matching conversation transcript found.');
      process.exit(1);
    }
    if (jsonMode) {
      console.log(JSON.stringify(conv, null, 2));
      return;
    }
    console.log(`\n=== Session ${conv.conversationId} (${conv.surfaceLabel}) ===`);
    console.log(`Title    : ${conv.title}`);
    console.log(`Steps    : ${conv.stepCount} (${conv.checkpointCount} compactions) · Peak ctx: ${formatTokens(conv.peakContextTokens)}`);
    console.log(`Tokens   : In ${formatTokens(conv.inputTokens)} | Cache ${formatTokens(conv.cacheReadTokens)} (${conv.cacheHitRate.toFixed(1)}%) | Out ${formatTokens(conv.outputTokens)}`);
    console.log(`Cost     : ${formatUsd(conv.totalCostUsd)} (${formatVnd(conv.totalCostVnd)}) · Cache saved ${formatUsd(conv.cacheSavingsUsd)}`);
    for (const m of conv.models) {
      console.log(`  - ${pad(m.label, 24)} ${pad(m.steps + ' steps', 10, true)}  ${formatUsd(m.totalCostUsd)} (${formatVnd(m.totalCostUsd * loadPricingConfig().settings.vndPerUsd)})`);
    }
    console.log('');
    return;
  }

  if (cmd === 'models') {
    const cfg = loadPricingConfig();
    if (jsonMode) {
      console.log(JSON.stringify(cfg, null, 2));
      return;
    }
    console.log(`\n=== Antigravity Model Pricing (USD / 1M tokens · FX ${cfg.settings.vndPerUsd}₫/$) ===`);
    console.log(`${pad('ID', 20)} ${pad('Name', 24)} ${pad('Input', 8, true)} ${pad('Cache', 8, true)} ${pad('Output', 8, true)}  Notes`);
    console.log('-'.repeat(98));
    for (const m of Object.values(cfg.models)) {
      console.log(
        `${pad(m.id, 20)} ${pad(m.displayName, 24)} ${pad('$' + m.inputPer1M.toFixed(2), 8, true)} ${pad('$' + m.cacheReadPer1M.toFixed(3), 8, true)} ${pad('$' + m.outputPer1M.toFixed(2), 8, true)}  ${m.notes || ''}`
      );
    }
    console.log('');
    return;
  }

  if (cmd === 'calc' || cmd === 'compare') {
    let inputTokens = Number(args.in || args.input || 0);
    const cacheReadTokens = Number(args.cache || 0);
    const outputTokens = Number(args.out || args.output || 0);
    let inputText = args.text || null;
    if (args.file) {
      const fp = path.resolve(args.file);
      inputText = fs.readFileSync(fp, 'utf8');
      inputTokens = estimateTokensFromText(inputText);
    }
    if (cmd === 'calc' && args.model) {
      const res = calculateStepCost({
        model: args.model,
        inputTokens: inputText ? estimateTokensFromText(inputText) : inputTokens,
        cacheReadTokens,
        outputTokens
      });
      if (jsonMode) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`${res.displayName}: In=${formatTokens(res.inputTokens)} Cache=${formatTokens(res.cacheReadTokens)} Out=${formatTokens(res.outputTokens)} => ${formatUsd(res.totalCostUsd)} (${formatVnd(res.totalCostVnd)})`);
      }
      return;
    }
    const cmp = compareModels({
      inputTokens,
      cacheReadTokens,
      outputTokens,
      inputText,
      baselineModel: args.baseline || 'gemini-4-neon'
    });
    if (jsonMode) {
      console.log(JSON.stringify(cmp, null, 2));
      return;
    }
    const w = cmp.workload;
    console.log(`\n=== Model Cost Comparison (In ${formatTokens(w.inputTokens)} | Cache ${formatTokens(w.cacheReadTokens)} | Out ${formatTokens(w.outputTokens)}) ===`);
    console.log(`${pad('Model', 25)} ${pad('Input$', 9, true)} ${pad('Cache$', 9, true)} ${pad('Output$', 9, true)} ${pad('Total USD', 11, true)} ${pad('Total VND', 14, true)} ${pad('vs Base', 9, true)}`);
    console.log('-'.repeat(92));
    for (const m of cmp.models) {
      const ratio = `${m.vsBaselineRatio.toFixed(2)}x`;
      console.log(
        `${pad(m.displayName, 25)} ${pad(formatUsd(m.inputCostUsd), 9, true)} ${pad(formatUsd(m.cacheReadCostUsd), 9, true)} ${pad(formatUsd(m.outputCostUsd), 9, true)} ${pad(formatUsd(m.totalCostUsd), 11, true)} ${pad(formatVnd(m.totalCostVnd), 14, true)} ${pad(ratio, 9, true)}`
      );
    }
    console.log('');
    return;
  }

  if (cmd === 'pet-state') {
    const st = getLivePetState({ plan: args.plan || null });
    console.log(JSON.stringify(st, null, jsonMode ? 2 : 0));
    return;
  }

  if (cmd === 'refresh-fx') {
    require('./pricing').refreshLiveFxRate({ force: true })
      .then((fx) => {
        console.log(`Live USD->VND rate: 1 USD = ${fx.vndPerUsd}₫ (source: ${fx.source}, updated: ${fx.updatedUtc || fx.fetchedAt})`);
      })
      .catch((err) => {
        console.error('FX refresh failed:', err?.message || err);
        process.exit(1);
      });
    return;
  }

  console.log(`Usage: node cli.js <command> [options]
Commands:
  quota [--plan free|plus|pro|ultra|enterprise] [--json]
  optimize --prompt "..." [--plan ...] [--model ...] [--ctx N] [--json]
  projects [--days N] [--surface ...] [--json]
  summary [--days N] [--project <id|name|path>] [--surface all|antigravity|antigravity-ide|antigravity-cli] [--include-estimated] [--json]
  today | week | month [--project ...] [--surface ...] [--json]
  session [conversationId] [--steps] [--json]
  models [--json]
  compare --in <tok> [--cache <tok>] --out <tok> [--file <path>] [--baseline gemini-4-neon] [--json]
  calc --model <id> --in <tok> [--cache <tok>] --out <tok> [--json]
  refresh-fx`);
}

main();
