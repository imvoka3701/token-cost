'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { readJsonSafe, writeJsonAtomic } = require('../../core/storage');
const {
  loadPricingConfig,
  getLiveStatePath,
  getPhaseStatePath,
  formatUsd,
  formatVnd,
  formatTokens
} = require('../../core/pricing');
const {
  getUsageSummary,
  getConversationCost,
  recordConversationWorkspace,
  loadWorkspaceMap
} = require('../../core/scanner');
const { getQuotaStatus, refreshLiveAntigravityUsage, readCachedAntigravityUsage } = require('../../core/quota');
const {
  isAgyFastActive,
  buildSessionStartInjection,
  checkMilestoneInlineAlert
} = require('../../core/autopilot');
const { launchAntigravityOverlay } = require('../../core/pet');

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', () => resolve(''));
    setTimeout(() => resolve(data), 1500).unref();
  });
}

/**
 * Normalize Antigravity hook transcriptPath (`transcript_full.jsonl` -> compact `transcript.jsonl`)
 * so tail readers never hit multi-MB un-truncated tool result lines.
 */
function normalizeCompactTranscriptPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return null;
  const compact = rawPath.replace(/transcript_full\.jsonl$/i, 'transcript.jsonl');
  if (compact !== rawPath) {
    try {
      if (fs.existsSync(compact)) return compact;
    } catch {}
  }
  return rawPath;
}

function inspectLatestTranscriptToolCall(tp) {
  if (!tp) return null;
  try {
    if (!fs.existsSync(tp)) return null;
    const st = fs.statSync(tp);
    if (st.size <= 0) return null;
    const readSize = Math.min(st.size, 32768);
    const buf = Buffer.alloc(readSize);
    const fd = fs.openSync(tp, 'r');
    let bytesRead = 0;
    try {
      bytesRead = fs.readSync(fd, buf, 0, readSize, st.size - readSize);
    } finally {
      fs.closeSync(fd);
    }
    let text = buf.subarray(0, bytesRead).toString('utf8');
    if (st.size > readSize) {
      const nl = text.indexOf('\n');
      if (nl !== -1) text = text.slice(nl + 1);
    }
    const lines = text.trim().split(/\r?\n/);
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (!line || line[0] !== '{') continue;
      try {
        const obj = JSON.parse(line);
        if (obj.type === 'PLANNER_RESPONSE' || obj.type === 'USER_INPUT') {
          if (obj.type === 'PLANNER_RESPONSE' && Array.isArray(obj.tool_calls) && obj.tool_calls.length > 0) {
            const tc = obj.tool_calls[obj.tool_calls.length - 1];
            return tc?.name || tc?.function?.name || 'tool';
          }
          return null;
        }
      } catch {}
    }
  } catch {}
  return null;
}

const MAX_TRACKED_PROJECTS = 12;

function pruneProjectBuckets(mapObj, maxItems = MAX_TRACKED_PROJECTS) {
  if (!mapObj || typeof mapObj !== 'object') return {};
  const entries = Object.entries(mapObj).filter(([, v]) => v && typeof v === 'object');
  if (entries.length <= maxItems) {
    const out = {};
    for (const [k, v] of entries) out[k] = v;
    return out;
  }
  entries.sort((a, b) => (Number(b[1].updatedAtMs) || 0) - (Number(a[1].updatedAtMs) || 0));
  const out = {};
  for (const [k, v] of entries.slice(0, maxItems)) out[k] = v;
  return out;
}

function resolveHookProject(payload, prev) {
  const convId = payload.conversationId || null;
  const recorded = recordConversationWorkspace({
    conversationId: convId,
    workspacePaths: payload.workspacePaths || null,
    cwd: payload.cwd || null
  });
  if (recorded && recorded.id) return recorded;
  if (convId) {
    try {
      const wsMap = loadWorkspaceMap();
      if (wsMap && wsMap[convId] && wsMap[convId].id) return wsMap[convId];
    } catch {}
    if (prev && prev.projects && typeof prev.projects === 'object') {
      for (const p of Object.values(prev.projects)) {
        if (p && p.conversationId === convId && p.projectId) {
          return { id: p.projectId, name: p.projectName || p.projectId, folderPath: p.folderPath || '' };
        }
      }
    }
    if (prev && prev.conversationId === convId && prev.projectId) {
      return { id: prev.projectId, name: prev.projectName || prev.projectId, folderPath: prev.folderPath || '' };
    }
  }
  return null;
}

function readPhaseDoc(pp) {
  const parsed = readJsonSafe(pp, { retries: 2 }).data;
  return parsed && typeof parsed === 'object' ? parsed : {};
}

function writePhaseDoc(pp, patch, projInfo = null) {
  const prev = readPhaseDoc(pp);
  const nowMs = Date.now();
  const nextSeq = (Number(prev.seq) || 0) + 1;
  const projKey = projInfo && projInfo.id ? String(projInfo.id) : null;
  const projects = { ...(prev.projects && typeof prev.projects === 'object' ? prev.projects : {}) };

  if (projKey) {
    const prevProj = projects[projKey] && typeof projects[projKey] === 'object' ? projects[projKey] : {};
    const projEntry = {
      ...prevProj,
      ...patch,
      projectId: projKey,
      projectName: projInfo.name || prevProj.projectName || projKey,
      folderPath: projInfo.folderPath || prevProj.folderPath || '',
      seq: (Number(prevProj.seq) || 0) + 1,
      updatedAt: new Date(nowMs).toISOString(),
      updatedAtMs: nowMs
    };
    delete projEntry.projects;
    delete projEntry.milestoneAlerts;
    projects[projKey] = projEntry;
  }

  const next = {
    ...prev,
    ...patch,
    ...(projKey ? { projectId: projKey, projectName: projInfo.name || projKey, folderPath: projInfo.folderPath || '' } : {}),
    projects: pruneProjectBuckets(projects, MAX_TRACKED_PROJECTS),
    seq: nextSeq,
    updatedAt: new Date(nowMs).toISOString(),
    updatedAtMs: nowMs
  };
  if (next.previewUntilMs && Number(next.previewUntilMs) <= nowMs) {
    delete next.previewPose;
    delete next.previewUntilMs;
    delete next.previewNonce;
  }
  writeJsonAtomic(pp, next, { keepBackup: false });
  return next;
}

function patchLiveContextFast({ eventName, activeProject, conversationId, modelName, transcriptPath }) {
  try {
    const lp = getLiveStatePath();
    const cur = readJsonSafe(lp, { retries: 1 }).data;
    const base = cur && typeof cur === 'object' ? { ...cur } : {};
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    base.updatedAt = nowIso;
    base.event = eventName;
    if (conversationId) base.activeConversationId = conversationId;
    if (modelName) base.modelName = modelName;
    if (activeProject) base.activeProject = activeProject;
    if (activeProject && activeProject.id) {
      const projects = { ...(base.projects && typeof base.projects === 'object' ? base.projects : {}) };
      const prevProj = projects[activeProject.id] && typeof projects[activeProject.id] === 'object' ? projects[activeProject.id] : {};
      projects[activeProject.id] = {
        ...prevProj,
        id: activeProject.id,
        name: activeProject.name || prevProj.name || activeProject.id,
        folderPath: activeProject.folderPath || prevProj.folderPath || '',
        updatedAt: nowIso,
        updatedAtMs: nowMs,
        event: eventName,
        ...(conversationId ? { conversationId } : {}),
        ...(transcriptPath ? { transcriptPath } : {}),
        ...(modelName ? { modelName } : {})
      };
      base.projects = pruneProjectBuckets(projects, MAX_TRACKED_PROJECTS);
    }
    writeJsonAtomic(lp, base, { keepBackup: false });
  } catch {
    // non-fatal
  }
}

function spawnDetachedQuotaRefresh() {
  if (process.env.TOKEN_COST_NO_BG_USAGE === '1') return;
  try {
    const child = spawn(process.execPath, [__filename, '--bg-refresh-usage'], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    });
    child.unref();
  } catch {
    // non-fatal
  }
}

function ensureWindowOverlayAlive(cfg) {
  if (process.platform !== 'win32' || process.env.TOKEN_COST_NO_AUTO_OVERLAY === '1') return;
  if (cfg?.settings?.pet?.enabled && cfg?.settings?.pet?.mode === 'window') {
    try { launchAntigravityOverlay(); } catch { /* non-fatal */ }
  }
}

let _hookOutputSent = false;
function emitHookOutputOnce(str) {
  if (_hookOutputSent) return;
  _hookOutputSent = true;
  try { process.stdout.write(str); } catch {}
}

async function main() {
  if (process.argv.includes('--bg-refresh-usage')) {
    await refreshLiveAntigravityUsage({ force: true }).catch(() => {});
    return;
  }

  try {
    const raw = await readStdin();
    const payload = raw && raw.trim() ? JSON.parse(raw) : {};
    const eventName = payload.hookEventName || 'unknown';
    const phasePath = getPhaseStatePath();
    const prev = readPhaseDoc(phasePath);
    const nowMs = Date.now();
    const hookProj = resolveHookProject(payload, prev);
    const prevScoped = (hookProj && hookProj.id && prev.projects && prev.projects[hookProj.id])
      ? prev.projects[hookProj.id]
      : ((payload.conversationId && prev.conversationId === payload.conversationId) ? prev : {});
    const normTp = normalizeCompactTranscriptPath(payload.transcriptPath) || normalizeCompactTranscriptPath(prevScoped.transcriptPath) || null;

    if (eventName === 'SessionStart') {
      const wsProj = hookProj;
      writePhaseDoc(phasePath, {
        phase: 'idle',
        turnActive: false,
        stoppedAtMs: nowMs,
        happyUntilMs: 0,
        alertUntilMs: 0,
        event: 'SessionStart',
        invocationNum: 0,
        turnToolCount: 0,
        conversationId: payload.conversationId || prevScoped.conversationId || null,
        transcriptPath: normTp,
        modelName: payload.modelName || null,
        activeTool: null,
        error: null
      }, wsProj);
      const cfgFast = loadPricingConfig();
      patchLiveContextFast({
        eventName: 'SessionStart',
        activeProject: wsProj,
        conversationId: payload.conversationId || prevScoped.conversationId || null,
        modelName: payload.modelName || null,
        transcriptPath: normTp
      });
      ensureWindowOverlayAlive(cfgFast);
      spawnDetachedQuotaRefresh();

      let outJson = '{}';
      try {
        const wsFolder =
          wsProj?.folderPath ||
          (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) ||
          payload.cwd ||
          null;

        // Read cached live quota (<1ms, zero subprocess stall)
        let minRemPct = null;
        const cachedAg = readCachedAntigravityUsage();
        if (cachedAg && Array.isArray(cachedAg.groups) && cachedAg.groups.length > 0) {
          const lowModel = String(payload.modelName || '').toLowerCase();
          const wantClaude = lowModel.includes('claude') || lowModel.includes('gpt');
          const grp = cachedAg.groups.find((g) => g.id === (wantClaude ? 'claude_gpt' : 'gemini')) || cachedAg.groups[0];
          const rems = [grp?.fiveHour?.remainingPct, grp?.weekly?.remainingPct].filter((v) => v != null && Number.isFinite(v));
          if (rems.length > 0) minRemPct = Math.min(...rems);
        }

        const inj = buildSessionStartInjection({
          workspaceDir: wsFolder,
          planId: cfgFast.settings?.subscriptionPlan || 'pro',
          quotaGuard: cfgFast.settings?.quotaGuard || null,
          minRemainingPct: minRemPct,
          agyFastActive: isAgyFastActive()
        });

        if (inj.injected && inj.systemMessage) {
          const sysMsg = { systemMessage: inj.systemMessage };
          if (inj.userMarkdown) {
            sysMsg.metadata = { user_markdown: inj.userMarkdown };
          }
          outJson = JSON.stringify({
            injectSteps: [{ systemMessage: sysMsg }]
          });
        }
      } catch {
        outJson = '{}';
      }

      emitHookOutputOnce(outJson);
      return;
    }

    if (eventName === 'PreInvocation') {
      const invNum = Number(payload.invocationNum || 1);
      const isSameConv = Boolean(payload.conversationId && prevScoped.conversationId && payload.conversationId === prevScoped.conversationId);
      const isNewTurn = !prevScoped.turnActive || !isSameConv || invNum <= 1;
      const wsProj = hookProj;
      writePhaseDoc(phasePath, {
        phase: 'thinking',
        turnActive: true,
        turnStartedAtMs: isNewTurn ? nowMs : (Number(prevScoped.turnStartedAtMs) || nowMs),
        stoppedAtMs: 0,
        happyUntilMs: 0,
        alertUntilMs: 0,
        typingUntilMs: 0,
        event: 'PreInvocation',
        invocationNum: invNum,
        turnToolCount: isNewTurn ? 0 : (Number(prevScoped.turnToolCount) || 0),
        turnStartSessionCostUsd: isNewTurn ? (isSameConv ? (Number(prevScoped.lastSessionCostUsd) || 0) : 0) : (Number(prevScoped.turnStartSessionCostUsd) || 0),
        turnStartSessionSteps: isNewTurn ? (isSameConv ? (Number(prevScoped.lastSessionSteps) || 0) : 0) : (Number(prevScoped.turnStartSessionSteps) || 0),
        conversationId: payload.conversationId || prevScoped.conversationId || null,
        transcriptPath: normTp,
        modelName: payload.modelName || prevScoped.modelName || null,
        activeTool: null,
        error: null
      }, wsProj);
      if (isNewTurn) {
        patchLiveContextFast({
          eventName: 'PreInvocation',
          activeProject: wsProj,
          conversationId: payload.conversationId || prevScoped.conversationId || null,
          modelName: payload.modelName || prevScoped.modelName || null,
          transcriptPath: normTp
        });
      }
      emitHookOutputOnce('{}');
      return;
    }

    if (eventName === 'PostToolUse') {
      const toolName =
        (payload.toolCall && payload.toolCall.name) ||
        payload.toolName ||
        payload.tool_name ||
        prevScoped.activeTool ||
        null;
      writePhaseDoc(phasePath, {
        phase: 'working',
        turnActive: true,
        stoppedAtMs: 0,
        happyUntilMs: 0,
        event: 'PostToolUse',
        turnToolCount: (Number(prevScoped.turnToolCount) || 0) + 1,
        conversationId: payload.conversationId || prevScoped.conversationId || null,
        transcriptPath: normTp,
        modelName: payload.modelName || prevScoped.modelName || null,
        activeTool: toolName,
        error: payload.error ? String(payload.error).slice(0, 120) : null
      }, hookProj);
      emitHookOutputOnce('{}');
      return;
    }

    const termReason = String(payload.terminationReason || payload.stopReason || '');
    const isStopErr = eventName === 'Stop' && (termReason === 'ERROR' || termReason === 'MAX_TOKEN_BUDGET_EXCEEDED' || Boolean(payload.error));
    const isStopCanceled = eventName === 'Stop' && termReason === 'USER_CANCELED';

    if (eventName === 'Stop') {
      // Immediate <2ms phase transition so Chibi reacts instantaneously when turn completes
      writePhaseDoc(phasePath, {
        phase: isStopErr ? 'alert' : (isStopCanceled ? 'idle' : 'done_happy'),
        turnActive: false,
        stoppedAtMs: nowMs,
        happyUntilMs: (!isStopErr && !isStopCanceled) ? (nowMs + 4200) : 0,
        alertUntilMs: isStopErr ? (nowMs + 10000) : 0,
        terminationReason: termReason || 'NO_TOOL_CALL',
        event: 'Stop',
        conversationId: payload.conversationId || prevScoped.conversationId || null,
        transcriptPath: normTp,
        modelName: payload.modelName || prevScoped.modelName || null,
        activeTool: null,
        error: isStopErr ? String(payload.error || termReason || 'error').slice(0, 120) : null
      }, hookProj);
    } else if (eventName === 'PostInvocation') {
      const detectedTool = inspectLatestTranscriptToolCall(normTp);
      const nextWorking = Boolean(detectedTool) || prevScoped.phase === 'working';
      writePhaseDoc(phasePath, {
        phase: nextWorking ? 'working' : 'thinking',
        turnActive: true,
        stoppedAtMs: 0,
        event: 'PostInvocation',
        turnToolCount: Number(prevScoped.turnToolCount) || 0,
        conversationId: payload.conversationId || prevScoped.conversationId || null,
        transcriptPath: normTp,
        modelName: payload.modelName || prevScoped.modelName || null,
        activeTool: detectedTool || (prevScoped.phase === 'working' ? (prevScoped.activeTool || null) : null),
        error: null
      }, hookProj);
    }

    const cfg = loadPricingConfig();
    const vndRate = Number(cfg.settings?.vndPerUsd) || 26075;
    if (eventName === 'Stop') {
      ensureWindowOverlayAlive(cfg);
      spawnDetachedQuotaRefresh();
    }

    const activeProject = hookProj || recordConversationWorkspace({
      conversationId: payload.conversationId || null,
      workspacePaths: payload.workspacePaths || null,
      cwd: payload.cwd || null
    });

    const session = getConversationCost({
      conversationId: payload.conversationId || null,
      transcriptPath: normTp,
      includeSteps: false
    });

    const resolvedProj = activeProject || (session && session.projectId
      ? { id: session.projectId, name: session.projectName, folderPath: session.projectPath || '' }
      : null);

    const today = getUsageSummary({
      days: 1,
      surface: 'all',
      limitSessions: 5
    });

    const projToday = resolvedProj && resolvedProj.id
      ? getUsageSummary({
          days: 1,
          surface: 'all',
          project: resolvedProj.id,
          limitSessions: 5
        })
      : null;

    const quota = getQuotaStatus({ skipProjectBudgets: true });

    let lastTurnSteps = Number(prevScoped.lastTurnSteps) || 0;
    let lastTurnCostUsd = Number(prevScoped.lastTurnCostUsd) || 0;
    let lastTurnCostVnd = Number(prevScoped.lastTurnCostVnd) || 0;

    if (eventName === 'Stop' && session) {
      const startSteps = Math.max(0, Number(prevScoped.turnStartSessionSteps) || 0);
      const startUsd = Math.max(0, Number(prevScoped.turnStartSessionCostUsd) || 0);
      if (session.stepCount > startSteps) {
        lastTurnSteps = Math.max(1, session.stepCount - startSteps);
        lastTurnCostUsd = Math.max(0, session.totalCostUsd - startUsd);
      } else {
        lastTurnSteps = Math.max(1, Number(prevScoped.turnToolCount) || 1);
        lastTurnCostUsd = session.stepCount === startSteps && startUsd > 0 ? 0 : Math.max(0, session.totalCostUsd - startUsd);
      }
      lastTurnCostVnd = Math.round(lastTurnCostUsd * vndRate);

      writePhaseDoc(phasePath, {
        lastSessionCostUsd: session.totalCostUsd,
        lastSessionSteps: session.stepCount,
        lastTurnSteps,
        lastTurnCostUsd,
        lastTurnCostVnd
      }, resolvedProj);
    } else if (session && !prevScoped.lastSessionSteps) {
      writePhaseDoc(phasePath, {
        lastSessionCostUsd: session.totalCostUsd,
        lastSessionSteps: session.stepCount
      }, resolvedProj);
    }

    const prevLiveDoc = readJsonSafe(getLiveStatePath(), { retries: 1 }).data || {};
    const mergedLiveProjects = {
      ...(prevLiveDoc && typeof prevLiveDoc === 'object' && prevLiveDoc.projects && typeof prevLiveDoc.projects === 'object'
        ? prevLiveDoc.projects
        : {})
    };
    const compactSession = session
      ? {
          conversationId: session.conversationId,
          surface: session.surface,
          title: session.title,
          stepCount: session.stepCount,
          peakContextTokens: session.peakContextTokens || 0,
          inputTokens: session.inputTokens,
          cacheReadTokens: session.cacheReadTokens,
          outputTokens: session.outputTokens,
          totalTokens: session.totalTokens,
          cacheHitRate: session.cacheHitRate,
          totalCostUsd: session.totalCostUsd,
          totalCostVnd: session.totalCostVnd,
          cacheSavingsUsd: session.cacheSavingsUsd,
          cacheSavingsVnd: Math.round((session.cacheSavingsUsd || 0) * vndRate),
          models: session.models.slice(0, 5)
        }
      : null;

    if (resolvedProj && resolvedProj.id) {
      const pTotals = projToday?.totals || today.totals;
      mergedLiveProjects[resolvedProj.id] = {
        id: resolvedProj.id,
        name: resolvedProj.name || resolvedProj.id,
        folderPath: resolvedProj.folderPath || '',
        updatedAt: new Date().toISOString(),
        updatedAtMs: Date.now(),
        event: eventName,
        conversationId: payload.conversationId || session?.conversationId || null,
        transcriptPath: normTp,
        modelName: payload.modelName || (session && session.models[0]?.id) || null,
        lastTurn: {
          steps: lastTurnSteps,
          costUsd: lastTurnCostUsd,
          costVnd: lastTurnCostVnd
        },
        session: compactSession,
        today: {
          sessions: pTotals.sessions,
          steps: pTotals.steps,
          inputTokens: pTotals.inputTokens,
          cacheReadTokens: pTotals.cacheReadTokens,
          outputTokens: pTotals.outputTokens,
          totalTokens: pTotals.totalTokens,
          cacheHitRate: pTotals.cacheHitRate,
          totalCostUsd: pTotals.totalCostUsd,
          totalCostVnd: pTotals.totalCostVnd,
          cacheSavingsUsd: pTotals.cacheSavingsUsd,
          cacheSavingsVnd: Math.round((pTotals.cacheSavingsUsd || 0) * vndRate)
        }
      };
    }

    const liveState = {
      updatedAt: new Date().toISOString(),
      event: eventName,
      activeConversationId: payload.conversationId || session?.conversationId || null,
      modelName: payload.modelName || (session && session.models[0]?.id) || null,
      activeProject: resolvedProj,
      lastTurn: {
        steps: lastTurnSteps,
        costUsd: lastTurnCostUsd,
        costVnd: lastTurnCostVnd
      },
      quota: {
        planId: quota.plan.id,
        planLabel: quota.plan.label,
        quotaSource: quota.quotaSource,
        activeGroupId: quota.liveUsage?.activeGroupId || 'gemini',
        activeGroupName: quota.liveUsage?.activeGroupName || 'Gemini Models',
        overallStatus: quota.overallStatus,
        pct5h: quota.window5h.pct,
        pct7d: quota.window7d.pct,
        rem5hPct: quota.window5h.remainingPct,
        rem7dPct: quota.window7d.remainingPct,
        minRemainingPct: quota.minRemainingPct,
        isLowQuota30: quota.isLowQuota30,
        nextReleaseInMinutes: quota.window5h.nextReleaseInMinutes,
        remainingCredits: quota.liveUsage?.remainingCredits ?? null,
        groups: quota.liveUsage?.groups || []
      },
      activeSession: compactSession,
      today: {
        sessions: today.totals.sessions,
        steps: today.totals.steps,
        inputTokens: today.totals.inputTokens,
        cacheReadTokens: today.totals.cacheReadTokens,
        outputTokens: today.totals.outputTokens,
        totalTokens: today.totals.totalTokens,
        cacheHitRate: today.totals.cacheHitRate,
        totalCostUsd: today.totals.totalCostUsd,
        totalCostVnd: today.totals.totalCostVnd,
        cacheSavingsUsd: today.totals.cacheSavingsUsd,
        cacheSavingsVnd: Math.round((today.totals.cacheSavingsUsd || 0) * vndRate),
        byModel: today.byModel.slice(0, 6)
      },
      projects: pruneProjectBuckets(mergedLiveProjects, MAX_TRACKED_PROJECTS)
    };

    writeJsonAtomic(getLiveStatePath(), liveState, { keepBackup: false });

    if (eventName === 'PostInvocation') {
      const mdBlocks = [];
      if (cfg.settings.inlineHookBadge && session && session.stepCount > 0) {
        const mLabel = session.models[0]?.label || payload.modelName || 'Model';
        mdBlocks.push(
          `> **Token Cost** (${mLabel}) · Session: **${formatUsd(session.totalCostUsd)}** (${formatVnd(session.totalCostVnd)}) ` +
          `· In \`${formatTokens(session.inputTokens)}\` · Cache \`${formatTokens(session.cacheReadTokens)}\` (${session.cacheHitRate.toFixed(0)}%) · Out \`${formatTokens(session.outputTokens)}\` ` +
          `· Today: **${formatUsd(today.totals.totalCostUsd)}**`
        );
      }

      const convIdForAlert = payload.conversationId || session?.conversationId || null;
      if (convIdForAlert) {
        const alertCheck = checkMilestoneInlineAlert({
          conversationId: convIdForAlert,
          prevMilestones: prev.milestoneAlerts || null,
          peakContextTokens: session?.peakContextTokens || 0,
          quota,
          quotaGuard: cfg.settings?.quotaGuard || null
        });
        if (alertCheck.userMarkdown) {
          writePhaseDoc(phasePath, { milestoneAlerts: alertCheck.nextMilestones });
          mdBlocks.push(alertCheck.userMarkdown);
        }
      }

      if (mdBlocks.length > 0) {
        emitHookOutputOnce(
          JSON.stringify({
            injectSteps: [
              {
                systemMessage: {
                  systemMessage: '',
                  metadata: { user_markdown: mdBlocks.join('\n\n') }
                }
              }
            ]
          })
        );
        return;
      }
    }

    emitHookOutputOnce('{}');
  } catch {
    emitHookOutputOnce('{}');
  }
}

process.on('uncaughtException', () => {
  if (!process.argv.includes('--bg-refresh-usage')) emitHookOutputOnce('{}');
  process.exit(0);
});
process.on('unhandledRejection', () => {
  if (!process.argv.includes('--bg-refresh-usage')) emitHookOutputOnce('{}');
  process.exit(0);
});

main().catch(() => {
  if (!process.argv.includes('--bg-refresh-usage')) emitHookOutputOnce('{}');
});
