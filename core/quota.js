'use strict';

const fs = require('fs');
const path = require('path');
const {
  loadPricingConfig,
  calculateStepCost,
  getConfigDir
} = require('./pricing');
const {
  listTranscriptFiles,
  parseTranscriptRaw,
  loadRegisteredProjects,
  loadWorkspaceMap,
  getUsageSummary
} = require('./scanner');

/**
 * Antigravity plan quota structures (Dec 2026):
 * - Free / Plus: weekly rolling reset only, no overage.
 * - Pro: 5-hour rolling window + weekly ceiling + optional AI Credits overage.
 * - Ultra 5x: 5x Pro baseline capacity (5h rolling + weekly ceiling + AI Credits).
 * - Ultra 20x: 20x Pro baseline capacity (5h rolling + weekly ceiling + AI Credits).
 * - Enterprise: org-pooled / GCP billing.
 *
 * Because Google meters by workload and does not expose server-side % via local API,
 * default USD ceilings serve as calibrated baselines and can be locked to the user's
 * real limit in 1 click via calibrateQuota().
 */
const PLAN_PROFILES = {
  free: {
    id: 'free',
    label: 'Free',
    monthlyUsd: 0,
    has5hWindow: false,
    hasWeeklyWindow: true,
    hasOverageCredits: false,
    default5hUsd: null,
    defaultWeeklyUsd: 15,
    recommendedPrimary: 'gemini-4-hydrogen',
    recommendedHeavy: 'gemini-4-hydrogen',
    summaryVi: 'Reset theo tuần · Không có overage · Nên ưu tiên Gemini 4 Hydrogen',
    summaryEn: 'Weekly reset only · No overage · Stick to Gemini 4 Hydrogen'
  },
  plus: {
    id: 'plus',
    label: 'Google AI Plus',
    monthlyUsd: 4.99,
    has5hWindow: false,
    hasWeeklyWindow: true,
    hasOverageCredits: false,
    default5hUsd: null,
    defaultWeeklyUsd: 25,
    recommendedPrimary: 'gemini-4-hydrogen',
    recommendedHeavy: 'gemini-4-neon',
    summaryVi: 'Reset theo tuần · Giữ hạn mức bằng Hydrogen cho tác vụ thường',
    summaryEn: 'Weekly reset · Preserve cap with Hydrogen on routine tasks'
  },
  pro: {
    id: 'pro',
    label: 'Google AI Pro',
    monthlyUsd: 19.99,
    has5hWindow: true,
    hasWeeklyWindow: true,
    hasOverageCredits: true,
    default5hUsd: 18,
    defaultWeeklyUsd: 120,
    recommendedPrimary: 'gemini-4-hydrogen',
    recommendedHeavy: 'gemini-4-neon',
    summaryVi: 'Cửa sổ lăn 5 giờ + Trần tuần · Có AI Credits dự phòng',
    summaryEn: '5h rolling window + Weekly ceiling · Optional AI Credits overage'
  },
  ultra5x: {
    id: 'ultra5x',
    label: 'Google AI Ultra 5x',
    monthlyUsd: 99.99,
    has5hWindow: true,
    hasWeeklyWindow: true,
    hasOverageCredits: true,
    default5hUsd: 90,
    defaultWeeklyUsd: 600,
    recommendedPrimary: 'gemini-4-neon',
    recommendedHeavy: 'gemini-4-carbon',
    summaryVi: 'Hạn mức 5x Pro · Cửa sổ 5 giờ + Trần tuần · Cần kiểm soát Subagent & Carbon',
    summaryEn: '5x Pro capacity · 5h rolling + Weekly cap · Watch subagent & Carbon burn'
  },
  ultra20x: {
    id: 'ultra20x',
    label: 'Google AI Ultra 20x',
    monthlyUsd: 199.99,
    has5hWindow: true,
    hasWeeklyWindow: true,
    hasOverageCredits: true,
    default5hUsd: 360,
    defaultWeeklyUsd: 2400,
    recommendedPrimary: 'gemini-4-neon',
    recommendedHeavy: 'gemini-4-carbon',
    summaryVi: 'Hạn mức 20x Pro · Phù hợp chạy đa luồng dài hạn và agent nặng',
    summaryEn: '20x Pro capacity · Built for sustained multi-agent workloads'
  },
  enterprise: {
    id: 'enterprise',
    label: 'Enterprise / Cloud',
    monthlyUsd: 30,
    has5hWindow: true,
    hasWeeklyWindow: true,
    hasOverageCredits: true,
    default5hUsd: 60,
    defaultWeeklyUsd: 400,
    recommendedPrimary: 'gemini-4-neon',
    recommendedHeavy: 'gemini-4-carbon',
    summaryVi: 'Hạn mức theo tổ chức / Google Cloud Pay-As-You-Go',
    summaryEn: 'Organization seat pool / Google Cloud pay-as-you-go'
  },
  api: {
    id: 'api',
    label: 'Direct API',
    monthlyUsd: 0,
    has5hWindow: false,
    hasWeeklyWindow: true,
    hasOverageCredits: false,
    default5hUsd: null,
    defaultWeeklyUsd: 100,
    recommendedPrimary: 'gemini-4-hydrogen',
    recommendedHeavy: 'gemini-4-neon',
    summaryVi: 'Trả trực tiếp theo token API · Quản lý theo ngân sách tuần tự đặt',
    summaryEn: 'Direct per-token API billing · Tracked against weekly target budget'
  }
};

const HEAVY_MODELS = new Set([
  'gemini-4-carbon',
  'gemini-4-argon',
  'claude-opus-5-5',
  'claude-opus-4-6'
]);

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getQuotaStatePath(customPath) {
  if (customPath) return customPath;
  return path.join(getConfigDir(), 'token-cost-quota.json');
}

function loadQuotaState(customPath) {
  const fp = getQuotaStatePath(customPath);
  try {
    if (fs.existsSync(fp)) {
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return {
          calibrations: parsed.calibrations && typeof parsed.calibrations === 'object' ? parsed.calibrations : {},
          projectBudgets: parsed.projectBudgets && typeof parsed.projectBudgets === 'object' ? parsed.projectBudgets : {}
        };
      }
    }
  } catch {
    // Fall back to empty state.
  }
  return { calibrations: {}, projectBudgets: {} };
}

function saveQuotaState(state, customPath) {
  const fp = getQuotaStatePath(customPath);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  const tmp = `${fp}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, fp);
  return state;
}

function severityForPct(pct) {
  if (pct == null || !Number.isFinite(pct)) return 'ok';
  if (pct >= 100) return 'exceeded';
  if (pct >= 85) return 'critical';
  if (pct >= 70) return 'warning';
  return 'ok';
}

function getEffectiveLimits(planId, quotaState) {
  const profile = PLAN_PROFILES[planId] || PLAN_PROFILES.pro;
  const cal = quotaState?.calibrations?.[profile.id] || {};
  const limit5hUsd = profile.has5hWindow
    ? (Number(cal.fiveHourUsd) > 0 ? Number(cal.fiveHourUsd) : profile.default5hUsd)
    : null;
  const limitWeeklyUsd = profile.hasWeeklyWindow
    ? (Number(cal.weeklyUsd) > 0 ? Number(cal.weeklyUsd) : profile.defaultWeeklyUsd)
    : null;

  return {
    profile,
    limit5hUsd,
    limitWeeklyUsd,
    calibrated5h: Boolean(Number(cal.fiveHourUsd) > 0),
    calibratedWeekly: Boolean(Number(cal.weeklyUsd) > 0),
    calibratedAt: cal.calibratedAt || null
  };
}

/**
 * Compute real-time 5-hour rolling window, 7-day weekly window, burn rate,
 * quota release countdown, top quota drivers, and per-project budget status.
 */
function getQuotaStatus({
  plan = null,
  nowMs = Date.now(),
  summary30d = null,
  geminiHome = null,
  configPath = null,
  quotaStatePath = null
} = {}) {
  const catalog = loadPricingConfig(configPath);
  const vndRate = Number(catalog.settings?.vndPerUsd) || 26075;
  const planId = plan || catalog.settings?.subscriptionPlan || 'pro';
  const qState = loadQuotaState(quotaStatePath);
  const limits = getEffectiveLimits(planId, qState);

  const cutoff7d = nowMs - SEVEN_DAYS_MS;
  const cutoff5h = nowMs - FIVE_HOURS_MS;
  const cutoff1h = nowMs - ONE_HOUR_MS;
  const nextHourEdge5h = cutoff5h + ONE_HOUR_MS;

  const files = listTranscriptFiles({ surface: 'all', geminiHome });

  const w1h = { costUsd: 0, tokens: 0, steps: 0 };
  const w5h = {
    costUsd: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    steps: 0,
    subagentCostUsd: 0,
    subagentSteps: 0,
    heavyModelCostUsd: 0,
    highContextSteps: 0,
    checkpointCostUsd: 0,
    oldestStepMs: null,
    releasingNextHourUsd: 0,
    sessions: new Set(),
    subagentSessions: new Set()
  };
  const w7d = {
    costUsd: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    steps: 0,
    subagentCostUsd: 0,
    subagentSteps: 0,
    subagentColdStartInputTokens: 0,
    heavyModelCostUsd: 0,
    highContextSteps: 0,
    checkpointCostUsd: 0,
    oldestStepMs: null,
    sessions: new Set(),
    subagentSessions: new Set()
  };

  let latestActiveSession = null;
  const detectedLimitEvents = [];

  for (const meta of files) {
    if (meta.mtimeMs < cutoff7d - 60_000) continue;
    const raw = parseTranscriptRaw(meta);
    if (!raw || !raw.hasExactTokens || raw.steps.length === 0) continue;

    if (Array.isArray(raw.quotaEvents)) {
      for (const ev of raw.quotaEvents) {
        const evMs = ev.createdAt ? Date.parse(ev.createdAt) : 0;
        if (evMs >= cutoff7d) detectedLimitEvents.push(ev);
      }
    }

    let sessionPeakCtx = 0;
    let sessionLastModel = null;
    let sessionFirstStepSeen = false;

    for (const s of raw.steps) {
      const tsMs = s.createdAt ? Date.parse(s.createdAt) : meta.mtimeMs;
      if (!Number.isFinite(tsMs) || tsMs < cutoff7d || tsMs > nowMs + 60_000) continue;

      const c = calculateStepCost({
        model: s.model,
        inputTokens: s.inputTokens,
        cacheReadTokens: s.cacheReadTokens,
        outputTokens: s.outputTokens,
        catalog
      });

      if (c.totalContextTokens > sessionPeakCtx) sessionPeakCtx = c.totalContextTokens;
      if (c.matched) sessionLastModel = c.canonicalId;

      const isHeavy = HEAVY_MODELS.has(c.canonicalId);
      const isHighCtx = c.totalContextTokens >= 300_000;
      const isCheckpoint = s.type === 'CHECKPOINT';

      // 7-day accumulation
      w7d.costUsd += c.totalCostUsd;
      w7d.inputTokens += c.inputTokens;
      w7d.cacheReadTokens += c.cacheReadTokens;
      w7d.outputTokens += c.outputTokens;
      w7d.totalTokens += c.totalTokens;
      w7d.steps += 1;
      w7d.sessions.add(raw.conversationId);
      if (raw.isSubagent) {
        w7d.subagentCostUsd += c.totalCostUsd;
        w7d.subagentSteps += 1;
        w7d.subagentSessions.add(raw.conversationId);
        if (!sessionFirstStepSeen) {
          w7d.subagentColdStartInputTokens += c.inputTokens;
        }
      }
      sessionFirstStepSeen = true;
      if (isHeavy) w7d.heavyModelCostUsd += c.totalCostUsd;
      if (isHighCtx) w7d.highContextSteps += 1;
      if (isCheckpoint) w7d.checkpointCostUsd += c.totalCostUsd;
      if (w7d.oldestStepMs == null || tsMs < w7d.oldestStepMs) w7d.oldestStepMs = tsMs;

      // 5-hour rolling accumulation
      if (tsMs >= cutoff5h) {
        w5h.costUsd += c.totalCostUsd;
        w5h.inputTokens += c.inputTokens;
        w5h.cacheReadTokens += c.cacheReadTokens;
        w5h.outputTokens += c.outputTokens;
        w5h.totalTokens += c.totalTokens;
        w5h.steps += 1;
        w5h.sessions.add(raw.conversationId);
        if (raw.isSubagent) {
          w5h.subagentCostUsd += c.totalCostUsd;
          w5h.subagentSteps += 1;
          w5h.subagentSessions.add(raw.conversationId);
        }
        if (isHeavy) w5h.heavyModelCostUsd += c.totalCostUsd;
        if (isHighCtx) w5h.highContextSteps += 1;
        if (isCheckpoint) w5h.checkpointCostUsd += c.totalCostUsd;
        if (w5h.oldestStepMs == null || tsMs < w5h.oldestStepMs) w5h.oldestStepMs = tsMs;
        if (tsMs < nextHourEdge5h) w5h.releasingNextHourUsd += c.totalCostUsd;
      }

      // 1-hour burn rate
      if (tsMs >= cutoff1h) {
        w1h.costUsd += c.totalCostUsd;
        w1h.tokens += c.totalTokens;
        w1h.steps += 1;
      }
    }

    if (!latestActiveSession && !raw.isSubagent) {
      latestActiveSession = {
        conversationId: raw.conversationId,
        title: raw.title,
        peakContextTokens: sessionPeakCtx,
        modelId: sessionLastModel || 'gemini-4-neon',
        updatedAt: raw.updatedAt
      };
    }
  }

  // Percentages, remaining, release timers & runway
  const pct5h = limits.limit5hUsd ? (w5h.costUsd / limits.limit5hUsd) * 100 : null;
  const rem5hUsd = limits.limit5hUsd != null ? Math.max(0, limits.limit5hUsd - w5h.costUsd) : null;
  const nextRelease5hMs = w5h.oldestStepMs != null ? w5h.oldestStepMs + FIVE_HOURS_MS : null;
  const nextRelease5hMin = nextRelease5hMs != null ? Math.max(0, Math.round((nextRelease5hMs - nowMs) / 60000)) : null;

  const pct7d = limits.limitWeeklyUsd ? (w7d.costUsd / limits.limitWeeklyUsd) * 100 : null;
  const rem7dUsd = limits.limitWeeklyUsd != null ? Math.max(0, limits.limitWeeklyUsd - w7d.costUsd) : null;
  const safeDailyUsd = limits.limitWeeklyUsd ? limits.limitWeeklyUsd / 7 : null;

  const burnRateUsdPerHour = w1h.costUsd;
  const runway5hMinutes =
    rem5hUsd != null && burnRateUsdPerHour > 0.02
      ? Math.round((rem5hUsd / burnRateUsdPerHour) * 60)
      : null;

  const overage5hUsd = limits.limit5hUsd != null ? Math.max(0, w5h.costUsd - limits.limit5hUsd) : 0;
  const overage7dUsd = limits.limitWeeklyUsd != null ? Math.max(0, w7d.costUsd - limits.limitWeeklyUsd) : 0;

  // Per-project budget guards (evaluated over last 30 days)
  const s30 = summary30d || getUsageSummary({ days: 30, surface: 'all', limitSessions: 5, geminiHome, configPath });
  const projectBudgets = (s30.byProject || []).map((p) => {
    const b = qState.projectBudgets[p.id];
    const limitUsd = b && Number(b.limitUsd) > 0 ? Number(b.limitUsd) : null;
    const pct = limitUsd ? (p.totalCostUsd / limitUsd) * 100 : null;
    return {
      projectId: p.id,
      projectName: p.name,
      folderPath: p.folderPath,
      spent30dUsd: p.totalCostUsd,
      spent30dVnd: p.totalCostUsd * vndRate,
      limitUsd,
      limitVnd: limitUsd != null ? limitUsd * vndRate : null,
      pct,
      status: severityForPct(pct)
    };
  });

  // Overall status = worst of 5h & 7d
  const sev5h = severityForPct(pct5h);
  const sev7d = severityForPct(pct7d);
  const rank = { ok: 0, warning: 1, critical: 2, exceeded: 3 };
  const overallStatus = rank[sev5h] >= rank[sev7d] ? sev5h : sev7d;

  detectedLimitEvents.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const activeCooldown = detectedLimitEvents.find((ev) => ev.resetAt && Date.parse(ev.resetAt) > nowMs) || null;

  return {
    generatedAt: new Date(nowMs).toISOString(),
    vndPerUsd: vndRate,
    plan: limits.profile,
    allPlans: Object.values(PLAN_PROFILES),
    overallStatus: activeCooldown ? 'exceeded' : overallStatus,
    calibrated: {
      fiveHour: limits.calibrated5h,
      weekly: limits.calibratedWeekly,
      calibratedAt: limits.calibratedAt
    },
    detectedLimitEvents: detectedLimitEvents.slice(0, 5),
    activeCooldown,
    window5h: {
      enabled: limits.profile.has5hWindow,
      usedUsd: w5h.costUsd,
      usedVnd: w5h.costUsd * vndRate,
      limitUsd: limits.limit5hUsd,
      limitVnd: limits.limit5hUsd != null ? limits.limit5hUsd * vndRate : null,
      remainingUsd: rem5hUsd,
      remainingVnd: rem5hUsd != null ? rem5hUsd * vndRate : null,
      overageUsd: overage5hUsd,
      pct: pct5h,
      status: sev5h,
      steps: w5h.steps,
      sessions: w5h.sessions.size,
      subagentSessions: w5h.subagentSessions.size,
      subagentSharePct: w5h.costUsd > 0 ? (w5h.subagentCostUsd / w5h.costUsd) * 100 : 0,
      heavyModelSharePct: w5h.costUsd > 0 ? (w5h.heavyModelCostUsd / w5h.costUsd) * 100 : 0,
      highContextSteps: w5h.highContextSteps,
      totalTokens: w5h.totalTokens,
      nextReleaseAt: nextRelease5hMs ? new Date(nextRelease5hMs).toISOString() : null,
      nextReleaseInMinutes: nextRelease5hMin,
      releasingNextHourUsd: w5h.releasingNextHourUsd,
      releasingNextHourVnd: w5h.releasingNextHourUsd * vndRate
    },
    window7d: {
      enabled: limits.profile.hasWeeklyWindow,
      usedUsd: w7d.costUsd,
      usedVnd: w7d.costUsd * vndRate,
      limitUsd: limits.limitWeeklyUsd,
      limitVnd: limits.limitWeeklyUsd != null ? limits.limitWeeklyUsd * vndRate : null,
      remainingUsd: rem7dUsd,
      remainingVnd: rem7dUsd != null ? rem7dUsd * vndRate : null,
      overageUsd: overage7dUsd,
      pct: pct7d,
      status: sev7d,
      safeDailyUsd,
      safeDailyVnd: safeDailyUsd != null ? safeDailyUsd * vndRate : null,
      avgDailyUsd: w7d.costUsd / 7,
      steps: w7d.steps,
      sessions: w7d.sessions.size,
      subagentSessions: w7d.subagentSessions.size,
      subagentCostUsd: w7d.subagentCostUsd,
      subagentSharePct: w7d.costUsd > 0 ? (w7d.subagentCostUsd / w7d.costUsd) * 100 : 0,
      subagentColdStartInputTokens: w7d.subagentColdStartInputTokens,
      heavyModelCostUsd: w7d.heavyModelCostUsd,
      heavyModelSharePct: w7d.costUsd > 0 ? (w7d.heavyModelCostUsd / w7d.costUsd) * 100 : 0,
      highContextSteps: w7d.highContextSteps,
      checkpointCostUsd: w7d.checkpointCostUsd,
      totalTokens: w7d.totalTokens
    },
    burnRate: {
      lastHourUsd: burnRateUsdPerHour,
      lastHourVnd: burnRateUsdPerHour * vndRate,
      lastHourTokens: w1h.tokens,
      lastHourSteps: w1h.steps,
      runway5hMinutes
    },
    latestActiveSession,
    projectBudgets
  };
}

/**
 * Calibrate 5h or weekly ceiling from the user's real observed spend when hitting a limit,
 * reset calibration, or configure per-project monthly budget guards.
 */
function updateQuotaCalibration({
  action, // 'mark_5h_limit' | 'mark_weekly_limit' | 'reset_calibration' | 'set_project_budget' | 'clear_project_budget'
  plan = null,
  customLimitUsd = null,
  projectId = null,
  budgetLimitUsd = null,
  geminiHome = null,
  configPath = null,
  quotaStatePath = null
} = {}) {
  const status = getQuotaStatus({ plan, geminiHome, configPath, quotaStatePath });
  const planId = status.plan.id;
  const qState = loadQuotaState(quotaStatePath);

  if (action === 'mark_5h_limit') {
    const measured = Number(customLimitUsd) > 0 ? Number(customLimitUsd) : status.window5h.usedUsd;
    if (measured < 0.5) {
      throw new Error('5-hour usage is too small (< $0.50) to calibrate a real limit.');
    }
    qState.calibrations[planId] = {
      ...(qState.calibrations[planId] || {}),
      fiveHourUsd: Number(measured.toFixed(2)),
      calibratedAt: new Date().toISOString()
    };
  } else if (action === 'mark_weekly_limit') {
    const measured = Number(customLimitUsd) > 0 ? Number(customLimitUsd) : status.window7d.usedUsd;
    if (measured < 1) {
      throw new Error('7-day usage is too small (< $1.00) to calibrate a real limit.');
    }
    qState.calibrations[planId] = {
      ...(qState.calibrations[planId] || {}),
      weeklyUsd: Number(measured.toFixed(2)),
      calibratedAt: new Date().toISOString()
    };
  } else if (action === 'reset_calibration') {
    delete qState.calibrations[planId];
  } else if (action === 'set_project_budget' && projectId) {
    const matched = status.projectBudgets.find(
      (p) => p.projectId === projectId || p.projectName.toLowerCase() === String(projectId).toLowerCase()
    );
    const key = matched ? matched.projectId : projectId;
    const val = Number(budgetLimitUsd);
    if (!Number.isFinite(val) || val <= 0) {
      delete qState.projectBudgets[key];
    } else {
      qState.projectBudgets[key] = {
        limitUsd: Number(val.toFixed(2)),
        updatedAt: new Date().toISOString()
      };
    }
  } else if (action === 'clear_project_budget' && projectId) {
    const matched = status.projectBudgets.find(
      (p) => p.projectId === projectId || p.projectName.toLowerCase() === String(projectId).toLowerCase()
    );
    const key = matched ? matched.projectId : projectId;
    delete qState.projectBudgets[key];
  }

  saveQuotaState(qState, quotaStatePath);
  return getQuotaStatus({ plan: planId, geminiHome, configPath, quotaStatePath });
}

module.exports = {
  PLAN_PROFILES,
  getQuotaStatePath,
  loadQuotaState,
  getQuotaStatus,
  updateQuotaCalibration
};
