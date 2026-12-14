import fs from 'fs';
import path from 'path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import core from '../../core/index.js';

const {
  loadPricingConfig,
  savePricingConfig,
  refreshLiveFxRate,
  getLiveStatePath,
  loadWallpaper,
  saveWallpaper,
  getLivePetState,
  resolveModelQuotaFromGroups,
  syncPetProjectScope,
  getPlatformCapabilities,
  launchAntigravityOverlay,
  stopAntigravityOverlay,
  triggerOverlayPreview,
  notifyOverlayTyping,
  listCustomChibis,
  getCustomChibi,
  saveCustomChibi,
  deleteCustomChibi,
  exportCustomChibiPack,
  fetchRemoteChibiImage,
  calculateStepCost,
  compareModels,
  estimateTokensFromText,
  getUsageSummary,
  getConversationCost,
  getQuotaStatus,
  refreshLiveAntigravityUsage,
  updateQuotaCalibration,
  analyzeAndOptimizePrompt,
  formatUsd,
  formatVnd,
  formatTokens
} = core;

function readDetectedProjectId() {
  if (process.env.ANTIGRAVITY_PROJECT_ID) return process.env.ANTIGRAVITY_PROJECT_ID;
  try {
    const lp = getLiveStatePath();
    if (fs.existsSync(lp)) {
      const live = JSON.parse(fs.readFileSync(lp, 'utf8'));
      if (live?.activeProject?.id) return live.activeProject.id;
    }
  } catch {
    // ignore
  }
  return null;
}

const APP_URI = 'ui://token-cost/app.html';

function readAppHtml() {
  const envPath = process.env.TOKEN_COST_APP_HTML;
  if (envPath && fs.existsSync(envPath)) {
    return fs.readFileSync(envPath, 'utf8');
  }
  const sibling = path.join(__dirname, 'app.html');
  if (fs.existsSync(sibling)) {
    return fs.readFileSync(sibling, 'utf8');
  }
  return '<!doctype html><html><body><p>Token Cost UI asset missing. Rebuild plugin.</p></body></html>';
}

function summarizeText(summary, label) {
  const t = summary.totals;
  const projSuffix = summary.activeProject ? ` · project=${summary.activeProject.name}` : ' · all projects';
  const lines = [
    `Token Cost (${label} · surface=${summary.filter.surface}${projSuffix}):`,
    `- Spend (API-equiv): ${formatUsd(t.totalCostUsd)} (${formatVnd(t.totalCostVnd)})`,
    `- Tokens: In ${formatTokens(t.inputTokens)} | Cache ${formatTokens(t.cacheReadTokens)} (${t.cacheHitRate.toFixed(1)}% hit) | Out ${formatTokens(t.outputTokens)} | Total ${formatTokens(t.totalTokens)}`,
    `- Cache savings: ${formatUsd(t.cacheSavingsUsd)} (${formatVnd(t.cacheSavingsVnd)}) across ${t.sessions} sessions (${t.steps} steps)`
  ];
  if (!summary.activeProject && summary.byProject && summary.byProject.length > 0) {
    lines.push('- Top projects:');
    for (const p of summary.byProject.slice(0, 6)) {
      lines.push(`  * ${p.name}: ${formatUsd(p.totalCostUsd)} (${formatVnd(p.totalCostVnd)}) — ${p.mainSessions} main + ${p.subagentSessions} subagent`);
    }
  }
  if (summary.byModel.length > 0) {
    lines.push('- Top models:');
    for (const m of summary.byModel.slice(0, 6)) {
      lines.push(
        `  * ${m.label}: ${formatUsd(m.totalCostUsd)} (${formatVnd(m.totalCostVnd)}) — In ${formatTokens(m.inputTokens)}, Cache ${formatTokens(m.cacheReadTokens)}, Out ${formatTokens(m.outputTokens)}`
      );
    }
  }
  return lines.join('\n');
}

export function createTokenCostServer() {
  const server = new McpServer(
    { name: 'token-cost', version: '2.4.0' },
    { capabilities: { tools: {}, resources: {} } }
  );

  server.registerResource(
    'token-cost-dashboard',
    APP_URI,
    {
      title: 'Antigravity Token Cost Dashboard',
      description: 'Interactive token usage, USD/VND spend analytics, model comparator, and pricing editor.',
      mimeType: 'text/html;profile=mcp-app',
      _meta: { ui: { prefersBorder: false } }
    },
    async () => ({
      contents: [
        {
          uri: APP_URI,
          mimeType: 'text/html;profile=mcp-app',
          text: readAppHtml()
        }
      ]
    })
  );

  // Main MCP App entrypoint tool (inline + aux_pane + left sidebar global view)
  server.registerTool(
    'open_dashboard',
    {
      title: 'Token Cost Dashboard',
      description:
        'Open the interactive Token Cost dashboard showing input/cache/output tokens, USD & VND spend across Antigravity App, IDE, and CLI, session drill-down, all-model cost calculator, and pricing editor.',
      inputSchema: {
        days: z
          .number()
          .int()
          .min(0)
          .max(3650)
          .optional()
          .describe('Date window in days: 1=today, 7=last 7 days, 30=last 30 days, 0=all time (default 30).'),
        surface: z
          .enum(['all', 'antigravity', 'antigravity-ide', 'antigravity-cli'])
          .optional()
          .describe('Filter by Antigravity surface (default "all").'),
        project: z
          .string()
          .optional()
          .describe('Filter to a specific project ID, project name, or folder path. Default "all".'),
        tab: z
          .enum(['overview', 'quota', 'projects', 'sessions', 'calculator', 'chibi', 'pricing'])
          .optional()
          .describe('Initial dashboard tab (default "overview").'),
        conversationId: z
          .string()
          .optional()
          .describe('Optional conversation ID to pre-select.')
      },
      _meta: {
        ui: { resourceUri: APP_URI },
        'com.google.antigravity/ui': {
          entrypoints: [
            { type: 'aux_pane', title: 'Token Cost' },
            { type: 'global', title: 'Token Cost' }
          ]
        }
      }
    },
    async (args = {}) => {
      const tStart = Date.now();
      const hasCachedUsage = Boolean(core.readCachedAntigravityUsage?.());
      // Start live FX & Antigravity /usage + /credits + models IMMEDIATELY in separate OS processes
      // so they overlap with synchronous transcript scanning instead of stacking sequentially!
      const fxPromise = refreshLiveFxRate({ force: false }).catch(() => {});
      const usagePromise = process.env.TOKEN_COST_NO_BG_USAGE === '1'
        ? Promise.resolve()
        : refreshLiveAntigravityUsage({ force: false }).catch(() => {});

      const days = args.days != null ? args.days : 30;
      const surface = args.surface || 'all';
      const project = args.project || 'all';
      const tab = args.tab || 'overview';
      const summary = getUsageSummary({ days, surface, project, limitSessions: 50 });
      const today = getUsageSummary({ days: 1, surface, project, limitSessions: 10 });
      const activeSession = getConversationCost({
        conversationId: args.conversationId || null,
        includeSteps: false
      });

      // Yield to event loop so completed OS child processes (agy /usage & FX) flush before getQuotaStatus reads ag-usage.json
      const budgetMs = hasCachedUsage ? 2500 : 6500;
      const remainingMs = Math.max(50, budgetMs - (Date.now() - tStart));
      await Promise.all([
        fxPromise,
        new Promise((resolve) => {
          let timer = setTimeout(() => {
            timer = null;
            resolve();
          }, remainingMs);
          if (typeof timer.unref === 'function') timer.unref();
          usagePromise.finally(() => {
            if (timer) clearTimeout(timer);
            resolve();
          });
        })
      ]);

      const quota = getQuotaStatus({ summary30d: days === 30 && surface === 'all' ? summary : null });
      const catalog = loadPricingConfig();
      const petProjectScope = project !== 'all' ? project : (catalog.settings?.pet?.projectScope || 'all');
      if (petProjectScope && petProjectScope !== 'all') {
        try { syncPetProjectScope(petProjectScope); } catch {}
      }
      const petState = getLivePetState({
        includeQuota: false,
        project: petProjectScope !== 'all' ? petProjectScope : null
      });
      petState.quotaSource = quota.quotaSource;
      petState.planLabel = quota.plan.label;
      const modelQuota = resolveModelQuotaFromGroups(quota.liveUsage?.groups, petState.model);
      if (modelQuota) {
        petState.quotaGroupId = modelQuota.quotaGroupId;
        petState.quotaGroupLabel = modelQuota.quotaGroupLabel;
        petState.quota5hPct = modelQuota.quota5hPct;
        petState.quota7dPct = modelQuota.quota7dPct;
        petState.quota5hRemainingPct = modelQuota.quota5hRemainingPct;
        petState.quota7dRemainingPct = modelQuota.quota7dRemainingPct;
        petState.reset5hMinutes = modelQuota.reset5hMinutes;
        petState.minRemainingPct = modelQuota.minRemainingPct;
        petState.quotaLow30 = Boolean(quota.quotaSource !== 'unavailable' && modelQuota.minRemainingPct != null && modelQuota.minRemainingPct <= 30);
      } else {
        petState.reset5hMinutes = quota.window5h?.nextReleaseInMinutes ?? null;
        petState.quota5hPct = quota.window5h.enabled && quota.window5h.pct != null ? Number(quota.window5h.pct.toFixed(1)) : null;
        petState.quota7dPct = quota.window7d.pct != null ? Number(quota.window7d.pct.toFixed(1)) : null;
        petState.quota5hRemainingPct = quota.window5h.enabled && quota.window5h.remainingPct != null ? Number(quota.window5h.remainingPct.toFixed(1)) : null;
        petState.quota7dRemainingPct = quota.window7d.remainingPct != null ? Number(quota.window7d.remainingPct.toFixed(1)) : null;
        petState.minRemainingPct = quota.minRemainingPct != null ? Number(quota.minRemainingPct.toFixed(1)) : null;
        petState.quotaLow30 = Boolean(quota.isLowQuota30);
      }
      if (petState.promptPeek && (petState.state === 'alert' || petState.quotaLow30)) {
        petState.promptPeek.bubbleKind = 'jagged';
      }
      const activeSkin = catalog.settings?.pet?.skin || 'shin-shiro';
      const customChibis = listCustomChibis({ includeActiveSheetFor: activeSkin });
      if (
        process.env.TOKEN_COST_NO_AUTO_OVERLAY !== '1' &&
        catalog.settings?.pet?.enabled &&
        catalog.settings?.pet?.mode === 'window'
      ) {
        try { launchAntigravityOverlay(); } catch { /* non-fatal */ }
      }

      const payload = {
        initialTab: tab,
        detectedProjectId: readDetectedProjectId(),
        capabilities: getPlatformCapabilities(),
        customChibis,
        summary,
        todayTotals: today.totals,
        activeSession,
        quota,
        petState,
        catalog: {
          models: Object.values(catalog.models),
          settings: catalog.settings,
          configPath: catalog.configPath
        }
      };

      const label = days === 1 ? 'Today' : days > 1 ? `Last ${days} days` : 'All time';
      return {
        content: [{ type: 'text', text: summarizeText(summary, label) }],
        structuredContent: payload
      };
    }
  );

  server.registerTool(
    'get_usage_summary',
    {
      title: 'Get Token Usage & Cost Summary',
      description:
        'Aggregate input, cache-read, and output tokens plus USD/VND costs across Antigravity App, IDE, and CLI transcripts, globally or scoped to one project/workspace folder.',
      inputSchema: {
        days: z.number().int().min(0).max(3650).optional().describe('0=all time, 1=today, 7=week, 30=month.'),
        surface: z.enum(['all', 'antigravity', 'antigravity-ide', 'antigravity-cli']).optional(),
        project: z.string().optional().describe('"all" or a project ID, project name, or workspace folder path.'),
        includeLegacyEstimated: z.boolean().optional().describe('Include estimated tokens from legacy IDE logs lacking exact API counters.'),
        limitSessions: z.number().int().min(1).max(200).optional()
      },
      _meta: { ui: { visibility: ['model', 'app'] } }
    },
    async (args = {}) => {
      const days = args.days != null ? args.days : 0;
      const surface = args.surface || 'all';
      const project = args.project || 'all';
      const summary = getUsageSummary({
        days,
        surface,
        project,
        includeLegacyEstimated: args.includeLegacyEstimated ?? null,
        limitSessions: args.limitSessions ?? 60
      });
      const today = getUsageSummary({
        days: 1,
        surface,
        project,
        includeLegacyEstimated: args.includeLegacyEstimated ?? null,
        limitSessions: 5
      });
      summary.todayTotals = today.totals;
      const label = days === 1 ? 'Today' : days > 1 ? `Last ${days} days` : 'All time';
      return {
        content: [{ type: 'text', text: summarizeText(summary, label) }],
        structuredContent: summary
      };
    }
  );

  server.registerTool(
    'get_conversation_cost',
    {
      title: 'Get Conversation Token Cost',
      description:
        'Inspect exact token counts, cache hit rate, model breakdown, and USD/VND cost for the current or a specific conversation.',
      inputSchema: {
        conversationId: z.string().optional().describe('Conversation UUID or prefix; omit for current/latest.'),
        includeSteps: z.boolean().optional().describe('Include per-step breakdown (capped to last 150 steps if huge).')
      },
      _meta: { ui: { visibility: ['model', 'app'] } }
    },
    async (args = {}) => {
      const includeSteps = args.includeSteps ?? true;
      const conv = getConversationCost({
        conversationId: args.conversationId || null,
        includeSteps
      });
      if (!conv) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Conversation transcript not found.' }]
        };
      }
      // Keep trajectory payload safely under 1 MiB.
      if (conv.steps && conv.steps.length > 150) {
        conv.stepsTruncatedFrom = conv.steps.length;
        conv.steps = conv.steps.slice(-150);
      }
      const text = [
        `Session ${conv.conversationId} (${conv.surfaceLabel}): ${conv.title}`,
        `- Spend: ${formatUsd(conv.totalCostUsd)} (${formatVnd(conv.totalCostVnd)}) · Cache saved ${formatUsd(conv.cacheSavingsUsd)}`,
        `- Tokens: In ${formatTokens(conv.inputTokens)} | Cache ${formatTokens(conv.cacheReadTokens)} (${conv.cacheHitRate.toFixed(1)}%) | Out ${formatTokens(conv.outputTokens)} · Peak ctx ${formatTokens(conv.peakContextTokens)}`,
        ...conv.models.map(
          (m) => `  * ${m.label}: ${m.steps} steps, ${formatUsd(m.totalCostUsd)}`
        )
      ].join('\n');
      return {
        content: [{ type: 'text', text }],
        structuredContent: conv
      };
    }
  );

  server.registerTool(
    'calculate_cost',
    {
      title: 'Calculate & Compare Cost Across All Models',
      description:
        'Calculate exact USD/VND cost from token counts, raw text, or local file paths for one model or compare across ALL Antigravity models.',
      inputSchema: {
        inputTokens: z.number().min(0).optional(),
        cacheReadTokens: z.number().min(0).optional(),
        outputTokens: z.number().min(0).optional(),
        inputText: z.string().optional().describe('Optional raw prompt/input text to estimate tokens from.'),
        outputText: z.string().optional().describe('Optional raw output text to estimate tokens from.'),
        filePaths: z.array(z.string()).optional().describe('Optional local file paths whose text will be counted as input tokens.'),
        model: z.string().optional().describe('Specific model ID; omit to compare all models.'),
        baselineModel: z.string().optional().describe('Baseline model for comparison ratio (default gemini-4-neon).')
      },
      _meta: { ui: { visibility: ['model', 'app'] } }
    },
    async (args = {}) => {
      let inTok = Number(args.inputTokens || 0);
      if (args.filePaths && args.filePaths.length > 0) {
        for (const fp of args.filePaths) {
          if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
            inTok += estimateTokensFromText(fs.readFileSync(fp, 'utf8'));
          }
        }
      }
      if (args.inputText) {
        inTok += estimateTokensFromText(args.inputText);
      }
      const cacheTok = Number(args.cacheReadTokens || 0);
      const outTok =
        Number(args.outputTokens || 0) +
        (args.outputText ? estimateTokensFromText(args.outputText) : 0);

      if (args.model) {
        const res = calculateStepCost({
          model: args.model,
          inputTokens: inTok,
          cacheReadTokens: cacheTok,
          outputTokens: outTok
        });
        const text = `${res.displayName}: In ${formatTokens(res.inputTokens)} + Cache ${formatTokens(res.cacheReadTokens)} + Out ${formatTokens(res.outputTokens)} = ${formatUsd(res.totalCostUsd)} (${formatVnd(res.totalCostVnd)})`;
        return {
          content: [{ type: 'text', text }],
          structuredContent: res
        };
      }

      const cmp = compareModels({
        inputTokens: inTok,
        cacheReadTokens: cacheTok,
        outputTokens: outTok,
        baselineModel: args.baselineModel || 'gemini-4-neon'
      });

      const lines = [
        `Cost comparison across ${cmp.models.length} models (In ${formatTokens(inTok)} | Cache ${formatTokens(cacheTok)} | Out ${formatTokens(outTok)}):`,
        ...cmp.models.map(
          (m) =>
            `- ${m.displayName}: ${formatUsd(m.totalCostUsd)} (${formatVnd(m.totalCostVnd)}) [${m.vsBaselineRatio.toFixed(2)}x]`
        )
      ];
      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: cmp
      };
    }
  );

  server.registerTool(
    'get_model_pricing',
    {
      title: 'Get Official Model Prices & Live FX Rate',
      description: 'Return the official locked Antigravity model pricing catalog (USD/1M tokens), live market USD->VND rate, and display preferences.',
      inputSchema: {
        refreshFx: z.boolean().optional().describe('Force re-fetching live USD->VND market rate now.')
      },
      _meta: { ui: { visibility: ['model', 'app'] } }
    },
    async (args = {}) => {
      await refreshLiveFxRate({ force: Boolean(args.refreshFx) }).catch(() => {});
      const cfg = loadPricingConfig();
      const models = Object.values(cfg.models);
      const lines = [
        `Official model pricing (${models.length} models · Live FX ${cfg.settings.vndPerUsd}₫/$ via ${cfg.settings.fxSource}):`,
        ...models.map(
          (m) =>
            `- ${m.displayName} (${m.id}): In $${m.inputPer1M}/1M · Cache $${m.cacheReadPer1M}/1M · Out $${m.outputPer1M}/1M`
        )
      ];
      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: {
          models,
          settings: cfg.settings,
          configPath: cfg.configPath,
          capabilities: getPlatformCapabilities()
        }
      };
    }
  );

  server.registerTool(
    'update_pricing',
    {
      title: 'Update Display Preferences',
      description:
        'Update display preferences (reference Antigravity plan, inline hook badge, legacy IDE logs) or refresh live FX rate. Official model rates and market FX remain read-only.',
      inputSchema: {
        settings: z
          .object({
            subscriptionPlan: z.string().optional().describe('Official Antigravity plan: free, plus, pro, ultra, enterprise, or api.'),
            inlineHookBadge: z.boolean().optional(),
            includeLegacyEstimated: z.boolean().optional(),
            quotaGuard: z
              .object({
                mode: z.enum(['off', 'smart', 'strict']).optional().describe('SessionStart active quota protection mode.'),
                injectWorkspaceMap: z.boolean().optional(),
                autoTightenLowQuota: z.boolean().optional(),
                lowQuotaThresholdPct: z.number().min(10).max(60).optional(),
                compactWarnTokens: z.number().min(80000).max(500000).optional(),
                inlineAlerts: z.boolean().optional()
              })
              .optional(),
            appearance: z
              .object({
                bgType: z.enum(['preset', 'gradient', 'image']).optional(),
                presetId: z.enum(['liquid-blue', 'aurora-mint', 'warm-quartz', 'pure-frost', 'obsidian-cobalt']).optional(),
                color1: z.string().optional(),
                color2: z.string().optional(),
                accentColor: z.string().optional(),
                textTone: z.enum(['auto', 'light', 'dark']).optional(),
                glassBlur: z.number().min(4).max(44).optional(),
                glassOpacity: z.number().min(15).max(90).optional(),
                glassBorder: z.number().min(0).max(100).optional(),
                bgDim: z.number().min(0).max(70).optional(),
                showRibbons: z.boolean().optional(),
                hasCustomImage: z.boolean().optional()
              })
              .optional(),
            pet: z
              .object({
                enabled: z.boolean().optional(),
                mode: z.enum(['panel', 'window']).optional(),
                skin: z.string().optional().describe('Shinnosuke costume or custom character ID (u-<id>).'),
                accessory: z.string().optional(),
                accOffsetX: z.number().min(-0.5).max(0.5).optional(),
                accOffsetY: z.number().min(-0.4).max(0.4).optional(),
                accScale: z.number().min(0.6).max(1.5).optional(),
                fxStyle: z.string().optional(),
                bubbleTheme: z.string().optional(),
                auraStyle: z.string().optional(),
                customName: z.string().max(28).optional(),
                customCatchphrase: z.string().max(90).optional(),
                scale: z.number().min(0.6).max(1.6).optional(),
                showBubble: z.boolean().optional(),
                roamEnabled: z.boolean().optional(),
                squad: z.array(z.string()).max(4).optional(),
                ramLimitMb: z.number().min(60).max(180).optional(),
                projectScope: z.string().max(128).optional(),
                projectScopeName: z.string().max(64).optional(),
                projectScopePath: z.string().max(260).optional(),
                affinity: z.number().min(0).max(99999).optional(),
                patCount: z.number().min(0).max(999999).optional()
              })
              .optional()
          })
          .optional(),
        refreshFx: z.boolean().optional(),
        resetDefaults: z.boolean().optional()
      },
      _meta: { ui: { visibility: ['model', 'app'] } }
    },
    async (args = {}) => {
      if (args.refreshFx) await refreshLiveFxRate({ force: true }).catch(() => {});
      const cfg = args.settings || args.resetDefaults ? savePricingConfig(args) : loadPricingConfig();
      if (args?.settings?.pet && typeof args.settings.pet.projectScope === 'string') {
        try {
          syncPetProjectScope(cfg.settings.pet.projectScope, {
            projectName: cfg.settings.pet.projectScopeName || '',
            projectPath: cfg.settings.pet.projectScopePath || ''
          });
        } catch {}
      }
      return {
        content: [
          {
            type: 'text',
            text: `Updated preferences (plan=${cfg.settings.subscriptionPlan}, live FX=${cfg.settings.vndPerUsd}₫/$ via ${cfg.settings.fxSource}).`
          }
        ],
        structuredContent: {
          models: Object.values(cfg.models),
          settings: cfg.settings,
          configPath: cfg.configPath
        }
      };
    }
  );

  server.registerTool(
    'get_quota_status',
    {
      title: 'Get Antigravity Plan Quota & Burn Status',
      description:
        'Compute 5-hour rolling window usage, 7-day weekly ceiling, next quota release countdown, burn rate, subagent/heavy-model drivers, and per-project budget status for Free, Plus, Pro, Ultra 5x, Ultra 20x, Enterprise, or API plans.',
      inputSchema: {
        plan: z.string().optional().describe('free, plus, pro, ultra, enterprise, or api.'),
        refresh: z.boolean().optional()
      },
      _meta: { ui: { visibility: ['model', 'app'] } }
    },
    async (args = {}) => {
      if (process.env.TOKEN_COST_NO_BG_USAGE !== '1') {
        await refreshLiveAntigravityUsage({ force: Boolean(args.refresh) }).catch(() => {});
      }
      const q = getQuotaStatus({ plan: args.plan || null });
      const srcTag = q.quotaSource === 'antigravity_live' ? 'live Antigravity' : 'local est';
      const lines = [
        `Antigravity Quota (${q.plan.label} · ${srcTag} · status=${q.overallStatus}):`,
        q.window5h.enabled && q.window5h.remainingPct != null
          ? `- 5h Limit: ${q.window5h.remainingPct.toFixed(0)}% left (${q.window5h.pct.toFixed(1)}% used · API-equiv ${formatUsd(q.window5h.usedUsd)})${q.window5h.nextReleaseInMinutes != null ? ` · resets in ${q.window5h.nextReleaseInMinutes}m` : ''}`
          : '- 5h Limit: N/A (weekly reset plan)',
        q.window7d.remainingPct != null
          ? `- Weekly Limit: ${q.window7d.remainingPct.toFixed(0)}% left (${q.window7d.pct.toFixed(1)}% used · API-equiv ${formatUsd(q.window7d.usedUsd)})${q.pacing?.safeDailyPct != null ? ` · safe pace <= ${q.pacing.safeDailyPct}%/day` : ''}`
          : `- Weekly (7d): ${formatUsd(q.window7d.usedUsd)}`,
        `- Burn rate: ${formatUsd(q.burnRate.lastHourUsd)}/h · Guard=${q.quotaGuard?.mode || 'smart'} · KV Prefix Align=${q.forensics?.prefixAlignmentPct != null ? `${q.forensics.prefixAlignmentPct}%` : 'n/a'} · Batch=${q.forensics?.turnsPer10Tools != null ? `${q.forensics.turnsPer10Tools} turns/10 tools` : 'n/a'}`
      ];
      if (Array.isArray(q.liveUsage?.groups) && q.liveUsage.groups.length > 0) {
        for (const g of q.liveUsage.groups) {
          const p5 = g.fiveHour ? `5h ${g.fiveHour.remainingPct.toFixed(1)}% left` : null;
          const p7 = g.weekly ? `Weekly ${g.weekly.remainingPct.toFixed(1)}% left` : null;
          const minG = [g.fiveHour?.remainingPct, g.weekly?.remainingPct].filter((v) => v != null && Number.isFinite(v));
          const lowTag = minG.length && Math.min(...minG) <= 30 ? ' [LOW <=30%]' : '';
          lines.push(`- Pool [${g.name}]: ${[p5, p7].filter(Boolean).join(' · ')}${lowTag}`);
        }
      }
      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: q
      };
    }
  );

  server.registerTool(
    'calibrate_quota',
    {
      title: 'Calibrate Quota Ceiling or Project Budget',
      description:
        'Calibrate the 5-hour or weekly quota ceiling from real observed usage when hitting a limit, reset calibration, or configure a per-project 30-day budget guard.',
      inputSchema: {
        action: z.enum([
          'mark_5h_limit',
          'mark_weekly_limit',
          'reset_calibration',
          'set_project_budget',
          'clear_project_budget'
        ]),
        plan: z.string().optional().describe('free, plus, pro, ultra, enterprise, or api.'),
        customLimitUsd: z.number().positive().optional(),
        projectId: z.string().optional(),
        budgetLimitUsd: z.number().min(0).optional()
      },
      _meta: { ui: { visibility: ['model', 'app'] } }
    },
    async (args) => {
      try {
        const q = updateQuotaCalibration(args);
        return {
          content: [{ type: 'text', text: `Quota updated (${args.action}) for plan ${q.plan.label}.` }],
          structuredContent: q
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err?.message || String(err) }]
        };
      }
    }
  );

  server.registerTool(
    'optimize_prompt',
    {
      title: 'Analyze & Optimize Prompt to Save Quota (Local · 0 Tokens)',
      description:
        'Analyze a draft prompt locally (zero API tokens) to detect quota traps (broad scope, missing file anchors, unbounded output, heavy model overkill, subagent cold starts, heavy session context), recommend the optimal model for the user plan, and return a tightened copy-ready prompt.',
      inputSchema: {
        prompt: z.string().describe('Draft user prompt to analyze and optimize.'),
        plan: z.string().optional().describe('free, plus, pro, ultra, enterprise, or api.'),
        currentModel: z.string().optional(),
        currentContextTokens: z.number().min(0).optional(),
        remaining5hPct: z.number().min(0).max(100).optional(),
        remaining7dPct: z.number().min(0).max(100).optional(),
        workspacePath: z.string().optional(),
        projectId: z.string().optional(),
        pinnedFiles: z.array(z.string()).optional(),
        lang: z.enum(['vi', 'en']).optional()
      },
      _meta: { ui: { visibility: ['model', 'app'] } }
    },
    async (args) => {
      const res = analyzeAndOptimizePrompt(args);
      const lines = [
        `Prompt Quota Analysis (${res.planLabel} · Score ${res.score}/100):`,
        `- Recommended model: ${res.recommendedModel.displayName}`,
        `- Estimated savings: ${res.estimate.savingsPct.toFixed(0)}% (${formatUsd(res.estimate.beforeUsd)} -> ${formatUsd(res.estimate.afterUsd)})`,
        ...res.findings.map((f) => `- [${f.severity}] ${args.lang === 'en' ? f.titleEn : f.titleVi}: ${args.lang === 'en' ? f.fixEn : f.fixVi}`),
        '',
        'Optimized prompt:',
        res.optimizedPrompt
      ];
      return {
        content: [{ type: 'text', text: lines.join('\n') }],
        structuredContent: res
      };
    }
  );

  // App-only tool for low-overhead (<2ms) live-change & pet-state detection in Side Pane polling
  server.registerTool(
    'get_live_stamp',
    {
      title: 'Check Live Usage Stamp & Pet State',
      description: 'Return lightweight timestamp of latest hook write, transcript activity, and live chibi companion state.',
      inputSchema: {
        project: z.string().optional().describe('"all" or a projectId to scope live Chibi telemetry.')
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const catalog = loadPricingConfig();
      const pet = getLivePetState({
        includeQuota: false,
        project: args.project || null
      });
      return {
        content: [{ type: 'text', text: `${pet.liveMtime}:${pet.phaseSeq}:${pet.agUsageMtime}:${pet.todaySteps}:${pet.state}` }],
        structuredContent: {
          liveMtime: pet.liveMtime,
          phaseSeq: pet.phaseSeq,
          agUsageMtime: pet.agUsageMtime,
          pricingMtime: pet.pricingMtime,
          liveSteps: pet.todaySteps,
          liveAt: pet.liveAt,
          transcriptMtime: pet.transcriptMtime,
          activeProjectId: pet.projectId || null,
          activeConversationId: pet.conversationId || null,
          petState: pet,
          pet: catalog.settings.pet,
          quotaGuard: catalog.settings.quotaGuard,
          subscriptionPlan: catalog.settings.subscriptionPlan
        }
      };
    }
  );

  // App-only live typing draft sync so Window Overlay Shin reacts 1:1 to Prompt Tightener typing
  server.registerTool(
    'notify_typing',
    {
      title: 'Notify Chibi Companion of Live Draft Typing',
      description: 'Sync live prompt draft risk metadata to the Shinnosuke Window Overlay.',
      inputSchema: {
        text: z.string().optional(),
        modelId: z.string().optional(),
        lang: z.enum(['vi', 'en']).optional()
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const res = notifyOverlayTyping(args);
      return {
        content: [{ type: 'text', text: res.ok ? 'ok' : 'skip' }],
        structuredContent: res
      };
    }
  );

  // App-only Custom Chibi Atelier tools (create, load, delete, and export .chibipack characters)
  server.registerTool(
    'list_custom_chibis',
    {
      title: 'List User Custom Chibi Characters',
      description: 'Return metadata and thumbnails for user-created custom chibi characters.',
      inputSchema: {
        activeSkin: z.string().optional(),
        activeId: z.string().optional()
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const cfg = loadPricingConfig();
      const list = listCustomChibis({ includeActiveSheetFor: args.activeId || args.activeSkin || cfg.settings?.pet?.skin || null });
      return {
        content: [{ type: 'text', text: `${list.length} custom chibis` }],
        structuredContent: { customChibis: list, items: list }
      };
    }
  );

  server.registerTool(
    'get_custom_chibi',
    {
      title: 'Load Full Custom Chibi Sheet',
      description: 'Load full sprite strip and socket metadata for a user custom chibi character.',
      inputSchema: {
        id: z.string()
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const item = getCustomChibi(args.id);
      if (!item) {
        return { isError: true, content: [{ type: 'text', text: 'Custom chibi not found.' }] };
      }
      return {
        content: [{ type: 'text', text: item.id }],
        structuredContent: { ...item, chibi: item }
      };
    }
  );

  server.registerTool(
    'save_custom_chibi',
    {
      title: 'Save User Custom Chibi Character',
      description: 'Persist a custom chibi character (12 normalized PNG poses for Windows Overlay + composite strip for Web UI).',
      inputSchema: {
        id: z.string().optional(),
        name: z.string().max(64).optional(),
        subtitle: z.string().max(80).optional(),
        accent: z.string().optional(),
        catchphrase: z.string().max(160).optional(),
        sockets: z.record(z.array(z.number())).optional(),
        modularSpec: z.record(z.string()).nullable().optional(),
        thumbDataUrl: z.string().optional(),
        sheetDataUrl: z.string(),
        posePngs: z.record(z.string()).optional(),
        frames: z.record(z.string()).optional(),
        activate: z.boolean().optional()
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const res = saveCustomChibi(args);
      const cfg = loadPricingConfig();
      return {
        content: [{ type: 'text', text: `saved:${res.saved.id}` }],
        structuredContent: {
          ok: true,
          saved: res.saved,
          item: res.saved,
          customChibis: res.customChibis,
          settings: cfg.settings
        }
      };
    }
  );

  server.registerTool(
    'delete_custom_chibi',
    {
      title: 'Delete User Custom Chibi Character',
      description: 'Delete a user custom chibi character and fall back safely if it was active.',
      inputSchema: {
        id: z.string()
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const res = deleteCustomChibi(args.id);
      const cfg = loadPricingConfig();
      return {
        content: [{ type: 'text', text: `deleted:${res.deletedId}` }],
        structuredContent: {
          ...res,
          settings: cfg.settings
        }
      };
    }
  );

  server.registerTool(
    'export_custom_chibi',
    {
      title: 'Export Shareable .chibipack Bundle',
      description: 'Export a custom chibi character as a portable .chibipack JSON object.',
      inputSchema: {
        id: z.string()
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const pack = exportCustomChibiPack(args.id);
      return {
        content: [{ type: 'text', text: 'exported' }],
        structuredContent: pack
      };
    }
  );

  server.registerTool(
    'fetch_chibi_image_url',
    {
      title: 'Fetch Remote Image URL for Custom Chibi Studio',
      description: 'Safely download a public HTTPS image (or public og:image preview) so users can paste image links into Chibi Studio without CORS blocks.',
      inputSchema: {
        url: z.string().min(8).max(2048)
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const res = await fetchRemoteChibiImage(args.url);
      return {
        content: [{ type: 'text', text: res.ok ? `fetched:${res.mime}` : (res.error || 'failed') }],
        structuredContent: res
      };
    }
  );

  // App-only Shinnosuke window overlay control
  server.registerTool(
    'control_ag_overlay',
    {
      title: 'Start, Stop, or Preview Antigravity-Scoped Shinnosuke Overlay',
      description: 'Attach, detach, or preview a pose on the transparent Shinnosuke overlay clipped strictly inside the Antigravity window (never visible on Desktop or other apps).',
      inputSchema: {
        action: z.enum(['start', 'stop', 'preview']).optional(),
        pose: z.string().optional(),
        durationMs: z.number().int().min(1000).max(15000).optional()
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const action = args.action === 'stop' ? 'stop' : (args.action === 'preview' ? 'preview' : 'start');
      let res;
      if (action === 'stop') res = stopAntigravityOverlay();
      else if (action === 'preview') res = triggerOverlayPreview(args.pose, args.durationMs || 5000);
      else res = launchAntigravityOverlay({ force: true });
      return {
        content: [{ type: 'text', text: `${action}:${res.launched || res.stopped || res.ok ? 'ok' : (res.error || 'err')}` }],
        structuredContent: { action, ...res }
      };
    }
  );

  // App-only tools for storing/fetching custom background wallpaper without bloating chat trajectory
  server.registerTool(
    'get_wallpaper',
    {
      title: 'Get Custom Background Wallpaper',
      description: 'Return stored custom wallpaper data URL for the UI.',
      inputSchema: {},
      _meta: { ui: { visibility: ['app'] } }
    },
    async () => {
      const dataUrl = loadWallpaper();
      return {
        content: [{ type: 'text', text: dataUrl ? 'loaded' : 'none' }],
        structuredContent: { dataUrl }
      };
    }
  );

  server.registerTool(
    'save_wallpaper',
    {
      title: 'Save or Clear Custom Background Wallpaper',
      description: 'Persist a compressed data:image/* wallpaper locally for both Antigravity App and IDE.',
      inputSchema: {
        dataUrl: z.string().nullable().optional()
      },
      _meta: { ui: { visibility: ['app'] } }
    },
    async (args = {}) => {
      const res = saveWallpaper(args.dataUrl || null);
      const cfg = loadPricingConfig();
      return {
        content: [{ type: 'text', text: res.hasCustomImage ? 'saved' : 'cleared' }],
        structuredContent: {
          hasCustomImage: res.hasCustomImage,
          settings: cfg.settings,
          models: Object.values(cfg.models),
          configPath: cfg.configPath
        }
      };
    }
  );

  return server;
}

if (require.main === module) {
  process.stdout.on('error', (err) => {
    if (err && (err.code === 'EPIPE' || err.code === 'ERR_STREAM_DESTROYED')) process.exit(0);
  });
  process.on('unhandledRejection', (err) => {
    console.error('[token-cost-mcp] unhandledRejection:', err?.message || err);
  });
  process.on('uncaughtException', (err) => {
    if (err && (err.code === 'EPIPE' || err.code === 'ERR_STREAM_DESTROYED')) process.exit(0);
    console.error('[token-cost-mcp] uncaughtException:', err?.message || err);
  });

  const server = createTokenCostServer();
  const transport = new StdioServerTransport();
  server.connect(transport).catch((err) => {
    console.error('[token-cost-mcp] fatal:', err);
    process.exit(1);
  });
}
