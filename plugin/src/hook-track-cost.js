'use strict';

const fs = require('fs');
const path = require('path');
const {
  loadPricingConfig,
  getLiveStatePath,
  formatUsd,
  formatVnd,
  formatTokens
} = require('../../core/pricing');
const {
  getUsageSummary,
  getConversationCost,
  recordConversationWorkspace
} = require('../../core/scanner');
const { getQuotaStatus } = require('../../core/quota');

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

async function main() {
  try {
    const raw = await readStdin();
    const payload = raw && raw.trim() ? JSON.parse(raw) : {};
    const cfg = loadPricingConfig();

    const activeProject = recordConversationWorkspace({
      conversationId: payload.conversationId || null,
      workspacePaths: payload.workspacePaths || null,
      cwd: payload.cwd || null
    });

    const session = getConversationCost({
      conversationId: payload.conversationId || null,
      transcriptPath: payload.transcriptPath || null,
      includeSteps: false
    });

    const today = getUsageSummary({
      days: 1,
      surface: 'all',
      limitSessions: 5
    });

    const quota = getQuotaStatus();

    const liveState = {
      updatedAt: new Date().toISOString(),
      event: payload.hookEventName || 'unknown',
      modelName: payload.modelName || (session && session.models[0]?.id) || null,
      activeProject: activeProject || (session ? { id: session.projectId, name: session.projectName, folderPath: session.projectPath } : null),
      quota: {
        planId: quota.plan.id,
        planLabel: quota.plan.label,
        overallStatus: quota.overallStatus,
        pct5h: quota.window5h.pct,
        pct7d: quota.window7d.pct,
        nextReleaseInMinutes: quota.window5h.nextReleaseInMinutes
      },
      activeSession: session
        ? {
            conversationId: session.conversationId,
            surface: session.surface,
            title: session.title,
            stepCount: session.stepCount,
            inputTokens: session.inputTokens,
            cacheReadTokens: session.cacheReadTokens,
            outputTokens: session.outputTokens,
            totalTokens: session.totalTokens,
            cacheHitRate: session.cacheHitRate,
            totalCostUsd: session.totalCostUsd,
            totalCostVnd: session.totalCostVnd,
            cacheSavingsUsd: session.cacheSavingsUsd,
            models: session.models.slice(0, 5)
          }
        : null,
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
        byModel: today.byModel.slice(0, 6)
      }
    };

    const livePath = getLiveStatePath();
    fs.mkdirSync(path.dirname(livePath), { recursive: true });
    const tmp = `${livePath}.tmp.${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(liveState, null, 2) + '\n', 'utf8');
    fs.renameSync(tmp, livePath);

    if (
      payload.hookEventName === 'PostInvocation' &&
      cfg.settings.inlineHookBadge &&
      session &&
      session.stepCount > 0
    ) {
      const mLabel = session.models[0]?.label || payload.modelName || 'Model';
      const md =
        `> **Token Cost** (${mLabel}) · Session: **${formatUsd(session.totalCostUsd)}** (${formatVnd(session.totalCostVnd)}) ` +
        `· In \`${formatTokens(session.inputTokens)}\` · Cache \`${formatTokens(session.cacheReadTokens)}\` (${session.cacheHitRate.toFixed(0)}%) · Out \`${formatTokens(session.outputTokens)}\` ` +
        `· Today: **${formatUsd(today.totals.totalCostUsd)}**`;
      process.stdout.write(
        JSON.stringify({
          injectSteps: [
            {
              systemMessage: {
                systemMessage: '',
                metadata: { user_markdown: md }
              }
            }
          ]
        })
      );
      return;
    }

    process.stdout.write('{}');
  } catch {
    process.stdout.write('{}');
  }
}

main();
