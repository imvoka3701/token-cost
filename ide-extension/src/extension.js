'use strict';

const fs = require('fs');
const path = require('path');
const vscode = require('vscode');
const {
  loadPricingConfig,
  savePricingConfig,
  refreshLiveFxRate,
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
  compareModels,
  estimateTokensFromText,
  getPricingConfigPath,
  getLiveStatePath,
  resolveProjectByFolder,
  getUsageSummary,
  getConversationCost,
  getQuotaStatus,
  refreshLiveAntigravityUsage,
  updateQuotaCalibration,
  analyzeAndOptimizePrompt,
  formatUsd,
  formatVnd,
  formatTokens
} = require('../../core/index.js');

function getOpenWorkspaceProject() {
  const folder = vscode.workspace.workspaceFolders?.[0]?.uri?.fsPath;
  if (!folder) return null;
  return resolveProjectByFolder(folder);
}

let dashboardPanel = null;
let sidebarWebviewView = null;
let statusBarItem = null;
let refreshTimer = null;
let watchers = [];
let debounceTimer = null;

function formatCompactVnd(vnd) {
  const v = Math.round(Number(vnd) || 0);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M₫`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k₫`;
  return `${v}₫`;
}

function buildTooltip(today, month, latest, projectInfo, projectSummary, quota) {
  const md = new vscode.MarkdownString('', true);
  md.isTrusted = true;
  md.appendMarkdown('### Antigravity Token Cost\n\n');

  if (quota) {
    md.appendMarkdown(`**Quota (${quota.plan.label})**\n`);
    if (quota.window5h.enabled && quota.window5h.pct != null) {
      const rel = quota.window5h.nextReleaseInMinutes != null ? ` · resets in ${quota.window5h.nextReleaseInMinutes}m` : '';
      const cap5 = quota.window5h.remainingPct != null
        ? `${quota.window5h.remainingPct.toFixed(0)}% left`
        : (quota.window5h.limitUsd != null ? `${formatUsd(quota.window5h.usedUsd)} / ${formatUsd(quota.window5h.limitUsd)}` : formatUsd(quota.window5h.usedUsd));
      md.appendMarkdown(`- 5h Limit: **${quota.window5h.pct.toFixed(0)}% used** (${cap5})${rel}\n`);
    }
    if (quota.window7d.pct != null) {
      const cap7 = quota.window7d.remainingPct != null
        ? `${quota.window7d.remainingPct.toFixed(0)}% left`
        : (quota.window7d.limitUsd != null ? `${formatUsd(quota.window7d.usedUsd)} / ${formatUsd(quota.window7d.limitUsd)}` : formatUsd(quota.window7d.usedUsd));
      md.appendMarkdown(`- Weekly (7d): **${quota.window7d.pct.toFixed(0)}% used** (${cap7})\n\n`);
    } else {
      md.appendMarkdown(`- Weekly (7d): **${formatUsd(quota.window7d.usedUsd)}**\n\n`);
    }
  }

  if (projectInfo && projectSummary) {
    const pt = projectSummary.totals;
    md.appendMarkdown(
      `**Project (${projectInfo.name})**: **${formatUsd(pt.totalCostUsd)}** (${formatVnd(pt.totalCostVnd)}) · ${pt.sessions} sessions · ${formatTokens(pt.totalTokens)} tok\n\n`
    );
  }

  if (latest) {
    md.appendMarkdown(
      `**Latest Session** (${latest.projectName}): **${formatUsd(latest.totalCostUsd)}** (${formatVnd(latest.totalCostVnd)})\n` +
      `- In \`${formatTokens(latest.inputTokens)}\` · Cache \`${formatTokens(latest.cacheReadTokens)}\` (${latest.cacheHitRate.toFixed(0)}%) · Out \`${formatTokens(latest.outputTokens)}\`\n\n`
    );
  }

  const tt = today.totals;
  md.appendMarkdown(
    `**Today (All)**: **${formatUsd(tt.totalCostUsd)}** (${formatVnd(tt.totalCostVnd)}) · ${formatTokens(tt.totalTokens)} tok · Saved ${formatUsd(tt.cacheSavingsUsd)}\n`
  );
  if (today.byModel.length > 0) {
    for (const m of today.byModel.slice(0, 4)) {
      md.appendMarkdown(`- ${m.label}: ${formatUsd(m.totalCostUsd)} (${formatTokens(m.totalTokens)} tok)\n`);
    }
  }

  const mt = month.totals;
  md.appendMarkdown(
    `\n**Last 30 Days (All)**: **${formatUsd(mt.totalCostUsd)}** (${formatVnd(mt.totalCostVnd)}) · ${mt.sessions} sessions\n`
  );
  md.appendMarkdown('\n*Click to open interactive dashboard*');
  return md;
}

function updateStatusBar() {
  if (!statusBarItem) return;
  try {
    const cfg = vscode.workspace.getConfiguration('antigravityTokenCost');
    const period = cfg.get('statusBarPeriod', 'project');
    const showVnd = cfg.get('showVndInStatusBar', true);

    const openProj = getOpenWorkspaceProject();
    const projectSummary = openProj
      ? getUsageSummary({ days: 0, surface: 'all', project: openProj.id, limitSessions: 5 })
      : null;
    const today = getUsageSummary({ days: 1, surface: 'all', limitSessions: 5 });
    const month = getUsageSummary({ days: 30, surface: 'all', limitSessions: 5 });
    const latest = getConversationCost({ includeSteps: false });
    const quota = getQuotaStatus({ summary30d: month });

    const warnIcon = quota.overallStatus === 'critical' || quota.overallStatus === 'exceeded' ? '$(warning)' : '$(graph-line)';

    if (period === 'quota') {
      const q5 = quota.window5h.enabled && quota.window5h.pct != null ? `5h ${quota.window5h.pct.toFixed(0)}% · ` : '';
      const q7 = quota.window7d.pct != null ? `7d ${quota.window7d.pct.toFixed(0)}%` : `7d ${formatUsd(quota.window7d.usedUsd)}`;
      statusBarItem.text = `${warnIcon} ${quota.plan.label}: ${q5}${q7}`;
      statusBarItem.tooltip = buildTooltip(today, month, latest, openProj, projectSummary, quota);
      statusBarItem.show();
      return;
    }

    let label = 'Today';
    let usd = today.totals.totalCostUsd;
    let vnd = today.totals.totalCostVnd;
    let tok = today.totals.totalTokens;

    if (period === 'project' && openProj && projectSummary) {
      label = openProj.name;
      usd = projectSummary.totals.totalCostUsd;
      vnd = projectSummary.totals.totalCostVnd;
      tok = projectSummary.totals.totalTokens;
    } else if (period === 'month') {
      label = '30D';
      usd = month.totals.totalCostUsd;
      vnd = month.totals.totalCostVnd;
      tok = month.totals.totalTokens;
    } else if (period === 'session' && latest) {
      label = 'Session';
      usd = latest.totalCostUsd;
      vnd = latest.totalCostVnd;
      tok = latest.totalTokens;
    }

    const vndPart = showVnd ? ` (${formatCompactVnd(vnd)})` : '';
    const qChip = quota.window5h.enabled && quota.window5h.pct != null
      ? ` · 5h ${quota.window5h.pct.toFixed(0)}%`
      : (quota.window7d.pct != null ? ` · 7d ${quota.window7d.pct.toFixed(0)}%` : '');
    statusBarItem.text = `${warnIcon} ${label}: ${formatUsd(usd)}${vndPart}${qChip}`;
    statusBarItem.tooltip = buildTooltip(today, month, latest, openProj, projectSummary, quota);
    statusBarItem.show();
  } catch (err) {
    statusBarItem.text = '$(graph-line) Token Cost';
    statusBarItem.tooltip = `Token Cost error: ${err?.message || err}`;
    statusBarItem.show();
  }
}

function scheduleRefresh() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    updateStatusBar();
    if (dashboardPanel) {
      sendInitialPayload(dashboardPanel.webview, null);
    }
    if (sidebarWebviewView) {
      sendInitialPayload(sidebarWebviewView.webview, null);
    }
  }, 500);
}

function buildInitialPayload(initialTab = 'overview') {
  const openProj = getOpenWorkspaceProject();
  const initialProject = openProj ? openProj.id : 'all';
  const summary = getUsageSummary({ days: 30, surface: 'all', project: initialProject, limitSessions: 60 });
  const today = getUsageSummary({ days: 1, surface: 'all', project: initialProject, limitSessions: 10 });
  const activeSession = getConversationCost({ includeSteps: false });
  const quota = getQuotaStatus({ summary30d: initialProject === 'all' ? summary : null });
  const petState = getLivePetState({ includeQuota: false, project: openProj ? openProj.id : null });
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
  const catalog = loadPricingConfig();
  const activeSkin = catalog.settings?.pet?.skin || 'shin-shiro';
  return {
    initialTab,
    detectedProjectId: openProj ? openProj.id : null,
    capabilities: getPlatformCapabilities(),
    customChibis: listCustomChibis({ includeActiveSheetFor: activeSkin }),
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
}

function sendInitialPayload(webview, initialTab) {
  const payload = buildInitialPayload(initialTab || undefined);
  if (!initialTab) delete payload.initialTab;
  webview.postMessage({ type: 'init', payload });
}

async function handleWebviewToolCall(name, args = {}) {
  switch (name) {
    case 'get_usage_summary': {
      const summary = getUsageSummary({
        days: args.days != null ? args.days : 0,
        surface: args.surface || 'all',
        project: args.project || 'all',
        includeLegacyEstimated: args.includeLegacyEstimated ?? null,
        limitSessions: args.limitSessions ?? 80
      });
      const today = getUsageSummary({
        days: 1,
        surface: args.surface || 'all',
        project: args.project || 'all',
        includeLegacyEstimated: args.includeLegacyEstimated ?? null,
        limitSessions: 5
      });
      summary.todayTotals = today.totals;
      return summary;
    }
    case 'get_conversation_cost': {
      const conv = getConversationCost({
        conversationId: args.conversationId || null,
        includeSteps: args.includeSteps ?? true
      });
      if (!conv) throw new Error('Conversation not found.');
      if (conv.steps && conv.steps.length > 200) {
        conv.steps = conv.steps.slice(-200);
      }
      return conv;
    }
    case 'calculate_cost':
      return compareModels({
        inputTokens: args.inputTokens || 0,
        cacheReadTokens: args.cacheReadTokens || 0,
        outputTokens: args.outputTokens || 0,
        inputText: args.inputText || null,
        outputText: args.outputText || null,
        baselineModel: args.baselineModel || 'gemini-4-neon'
      });
    case 'get_model_pricing': {
      await refreshLiveFxRate({ force: Boolean(args.refreshFx) }).catch(() => {});
      const cfg = loadPricingConfig();
      return {
        models: Object.values(cfg.models),
        settings: cfg.settings,
        configPath: cfg.configPath
      };
    }
    case 'update_pricing': {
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
      updateStatusBar();
      return {
        models: Object.values(cfg.models),
        settings: cfg.settings,
        configPath: cfg.configPath
      };
    }
    case 'get_quota_status':
      await refreshLiveAntigravityUsage({ force: Boolean(args.refresh) }).catch(() => {});
      return getQuotaStatus({ plan: args.plan || null });
    case 'calibrate_quota': {
      const q = updateQuotaCalibration(args);
      updateStatusBar();
      return q;
    }
    case 'optimize_prompt': {
      const openFolder = vscode.workspace.workspaceFolders?.[0]?.uri?.fsPath || null;
      return analyzeAndOptimizePrompt({
        ...args,
        workspacePath: args.workspacePath || openFolder || null
      });
    }
    case 'get_wallpaper':
      return { dataUrl: loadWallpaper() };
    case 'save_wallpaper': {
      const res = saveWallpaper(args.dataUrl || null);
      const cfg = loadPricingConfig();
      return {
        hasCustomImage: res.hasCustomImage,
        settings: cfg.settings,
        models: Object.values(cfg.models),
        configPath: cfg.configPath
      };
    }
    case 'get_live_stamp': {
      const catalog = loadPricingConfig();
      const pet = getLivePetState({ includeQuota: false, project: args.project || null });
      return {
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
      };
    }
    case 'notify_typing':
      return notifyOverlayTyping(args);
    case 'list_custom_chibis': {
      const cfg = loadPricingConfig();
      const list = listCustomChibis({ includeActiveSheetFor: args.activeId || args.activeSkin || cfg.settings?.pet?.skin || null });
      return { customChibis: list, items: list };
    }
    case 'get_custom_chibi': {
      const chibi = getCustomChibi(args.id);
      if (!chibi) throw new Error('Custom chibi not found.');
      return { ...chibi, chibi };
    }
    case 'save_custom_chibi': {
      const res = saveCustomChibi(args);
      const cfg = loadPricingConfig();
      return { ok: true, saved: res.saved, item: res.saved, customChibis: res.customChibis, settings: cfg.settings };
    }
    case 'delete_custom_chibi': {
      const res = deleteCustomChibi(args.id);
      const cfg = loadPricingConfig();
      return { ...res, settings: cfg.settings };
    }
    case 'export_custom_chibi':
      return exportCustomChibiPack(args.id);
    case 'fetch_chibi_image_url':
      return fetchRemoteChibiImage(args.url);
    case 'control_ag_overlay': {
      const action = args.action === 'stop' ? 'stop' : (args.action === 'preview' ? 'preview' : 'start');
      let res;
      if (action === 'stop') res = stopAntigravityOverlay();
      else if (action === 'preview') res = triggerOverlayPreview(args.pose, args.durationMs || 5000);
      else res = launchAntigravityOverlay({ force: true });
      return { action, ...res };
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function wireWebviewMessages(webview, initialTab) {
  webview.onDidReceiveMessage(async (msg) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'ready') {
      await Promise.all([
        refreshLiveFxRate({ force: false }).catch(() => {}),
        refreshLiveAntigravityUsage({ force: false }).catch(() => {})
      ]);
      sendInitialPayload(webview, initialTab);
    } else if (msg.type === 'downloadFile') {
      try {
        const safeName = path.basename(String(msg.filename || 'chibi-export.json'));
        const defaultDir = vscode.workspace.workspaceFolders?.[0]?.uri?.fsPath || require('os').homedir();
        const uri = await vscode.window.showSaveDialog({
          defaultUri: vscode.Uri.file(path.join(defaultDir, safeName))
        });
        if (uri) {
          fs.writeFileSync(uri.fsPath, String(msg.textContent || ''), 'utf8');
          webview.postMessage({ type: 'toolResult', id: msg.id, result: { ok: true, savedPath: uri.fsPath } });
        } else {
          webview.postMessage({ type: 'toolResult', id: msg.id, result: { ok: false, canceled: true } });
        }
      } catch (err) {
        webview.postMessage({ type: 'toolResult', id: msg.id, error: err?.message || String(err) });
      }
    } else if (msg.type === 'callTool') {
      try {
        const result = await handleWebviewToolCall(msg.name, msg.args || {});
        webview.postMessage({ type: 'toolResult', id: msg.id, result });
      } catch (err) {
        webview.postMessage({
          type: 'toolResult',
          id: msg.id,
          error: err?.message || String(err)
        });
      }
    }
  });
}

function getWebviewHtml(context) {
  const htmlPath = path.join(context.extensionPath, 'media', 'webview.html');
  return fs.existsSync(htmlPath)
    ? fs.readFileSync(htmlPath, 'utf8')
    : '<html><body><p>Missing webview.html — rebuild extension.</p></body></html>';
}

function openDashboard(context, initialTab = 'overview') {
  if (dashboardPanel) {
    dashboardPanel.reveal(vscode.ViewColumn.Beside, true);
    sendInitialPayload(dashboardPanel.webview, initialTab);
    return;
  }

  dashboardPanel = vscode.window.createWebviewPanel(
    'antigravityTokenCostDashboard',
    'Antigravity Token Cost',
    { viewColumn: vscode.ViewColumn.Beside, preserveFocus: false },
    {
      enableScripts: true,
      retainContextWhenHidden: true
    }
  );

  dashboardPanel.webview.html = getWebviewHtml(context);
  wireWebviewMessages(dashboardPanel.webview, initialTab);

  dashboardPanel.onDidDispose(() => {
    dashboardPanel = null;
  });
}

async function estimateSelectionCommand(context) {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showInformationMessage('Open a file or select text to estimate token cost.');
    return;
  }
  const hasSel = !editor.selection.isEmpty;
  const text = hasSel ? editor.document.getText(editor.selection) : editor.document.getText();
  const inTok = estimateTokensFromText(text);
  const estOut = Math.max(500, Math.min(8000, Math.round(inTok * 0.25)));
  const cmp = compareModels({ inputTokens: inTok, cacheReadTokens: 0, outputTokens: estOut });

  const items = cmp.models.map((m) => ({
    label: `${m.displayName}  —  ${formatUsd(m.totalCostUsd)} (${formatVnd(m.totalCostVnd)})`,
    description: `In ${formatUsd(m.inputCostUsd)} + Out ${formatUsd(m.outputCostUsd)} [${m.vsBaselineRatio.toFixed(2)}x]`,
    detail: m.longContextTierApplied ? '>200K long-context tier applied' : `${m.provider} · $${m.rates.inputPer1M}/1M in · $${m.rates.outputPer1M}/1M out`
  }));

  items.unshift({
    label: '$(link-external) Open Full Calculator Dashboard',
    description: `${hasSel ? 'Selection' : path.basename(editor.document.fileName)}: ~${formatTokens(inTok)} input tokens + ~${formatTokens(estOut)} est. output`,
    openCalc: true
  });

  const picked = await vscode.window.showQuickPick(items, {
    title: `Token Cost Estimate (~${formatTokens(inTok)} in / ~${formatTokens(estOut)} out)`,
    placeHolder: 'Compare cost across all Antigravity models'
  });

  if (picked && picked.openCalc) {
    openDashboard(context, 'calculator');
  }
}

function setupWatchers() {
  for (const w of watchers) {
    try { w.close(); } catch { /* ignore */ }
  }
  watchers = [];

  const configDir = path.dirname(getPricingConfigPath());
  if (fs.existsSync(configDir)) {
    try {
      const w = fs.watch(configDir, (ev, fname) => {
        if (fname === 'live.json' || fname === 'phase.json' || fname === 'pricing.json' || fname === 'ag-usage.json' || fname === 'overlay-intent.json' || fname === 'token-cost-live.json' || fname === 'token-cost-pricing.json') {
          scheduleRefresh();
        }
      });
      watchers.push(w);
    } catch {
      // Ignore watch errors on unsupported filesystems.
    }
  }
}

function activate(context) {
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 95);
  statusBarItem.command = 'antigravityTokenCost.openDashboard';
  context.subscriptions.push(statusBarItem);

  // Dockable sidebar view so Token Cost stays open side-by-side with chat/editor in Antigravity IDE
  const sidebarProvider = {
    resolveWebviewView(webviewView) {
      sidebarWebviewView = webviewView;
      webviewView.webview.options = { enableScripts: true };
      webviewView.webview.html = getWebviewHtml(context);
      wireWebviewMessages(webviewView.webview, 'overview');
      webviewView.onDidDispose(() => {
        if (sidebarWebviewView === webviewView) sidebarWebviewView = null;
      });
    }
  };
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('antigravityTokenCost.sidebarView', sidebarProvider, {
      webviewOptions: { retainContextWhenHidden: true }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('antigravityTokenCost.openDashboard', () => openDashboard(context, 'overview')),
    vscode.commands.registerCommand('antigravityTokenCost.openQuota', () => openDashboard(context, 'quota')),
    vscode.commands.registerCommand('antigravityTokenCost.openCalculator', () => openDashboard(context, 'calculator')),
    vscode.commands.registerCommand('antigravityTokenCost.estimateSelection', () => estimateSelectionCommand(context)),
    vscode.commands.registerCommand('antigravityTokenCost.refresh', () => {
      updateStatusBar();
      if (dashboardPanel) sendInitialPayload(dashboardPanel.webview, null);
      if (sidebarWebviewView) sendInitialPayload(sidebarWebviewView.webview, null);
    }),
    vscode.commands.registerCommand('antigravityTokenCost.openPricingConfig', async () => {
      const fp = getPricingConfigPath();
      if (!fs.existsSync(fp)) savePricingConfig({});
      const doc = await vscode.workspace.openTextDocument(fp);
      await vscode.window.showTextDocument(doc);
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('antigravityTokenCost')) {
        updateStatusBar();
      }
    })
  );

  setupWatchers();
  refreshLiveFxRate({ force: false }).catch(() => {}).finally(updateStatusBar);

  const sec = Math.max(5, vscode.workspace.getConfiguration('antigravityTokenCost').get('refreshIntervalSeconds', 30));
  refreshTimer = setInterval(updateStatusBar, sec * 1000);
}

function deactivate() {
  clearInterval(refreshTimer);
  clearTimeout(debounceTimer);
  for (const w of watchers) {
    try { w.close(); } catch { /* ignore */ }
  }
  watchers = [];
}

module.exports = { activate, deactivate };
