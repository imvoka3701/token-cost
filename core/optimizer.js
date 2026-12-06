'use strict';

const {
  loadPricingConfig,
  calculateStepCost,
  estimateTokensFromText,
  resolveModel,
  normalizePlanId
} = require('./pricing');
const { PLAN_PROFILES } = require('./quota');

const FILLER_PREFIX_RE = /^(?:(?:chào|xin chào|hello|hi|hey|mày ơi|bạn ơi|anh ơi|em ơi|ad ơi|please|kindly|can you please|could you please|i want you to|tao muốn mày|mình muốn bạn|giúp mình|hãy giúp tôi|giúp tôi)\s*[,.!?:;-]*\s*)+/i;
const FILE_ANCHOR_RE = /@[a-zA-Z0-9_.\-\/]+|(?:[a-zA-Z0-9_\-]+\/)+[a-zA-Z0-9_.\-]+|\b[a-zA-Z0-9_\-]+\.(?:js|mjs|cjs|ts|tsx|jsx|py|go|rs|java|cpp|c|h|cs|php|rb|css|scss|html|json|md|sql|yaml|yml|vue|svelte)\b|`[^`]+`/;
const BROAD_SCOPE_RE = /(?<![\p{L}\p{N}_])(?:toàn bộ|tất cả các file|cả dự án|cả repo|hết lỗi|tất cả lỗi|làm lại từ đầu|viết lại toàn bộ|entire codebase|whole project|all files|every file|fix all bugs|refactor everything|rewrite everything|audit everything)(?![\p{L}\p{N}_])/iu;
const SUBAGENT_TRIGGER_RE = /(?<![\p{L}\p{N}_])(?:từng trang|mỗi trang|mở trình duyệt kiểm tra|spawn|subagent|nhiều agent|check all pages|verify every page|audit every|each page separately|run browser on)(?![\p{L}\p{N}_])/iu;
const OUTPUT_GUARD_RE = /(?<![\p{L}\p{N}_])(?:ngắn gọn|không giải thích|chỉ trả về|chỉ sửa code|không lặp lại|diff|concise|brief|code only|no explanation|patch only|only output|tối đa \d+ dòng)(?![\p{L}\p{N}_])/iu;

const DEEP_COMPLEX_RE = /(?<![\p{L}\p{N}_])(?:kiến trúc|architecture|race condition|deadlock|memory leak|security audit|bảo mật|exploit|kernel|syscall|compiler|concurrency|distributed|migration|schema redesign|performance bottleneck|tối ưu thuật toán|reverse engineer)(?![\p{L}\p{N}_])/iu;
const SIMPLE_TASK_RE = /(?<![\p{L}\p{N}_])(?:đổi màu|đổi chữ|sửa text|đổi tên|rename|css|padding|margin|spacing|typo|comment|format|lint|sửa nhỏ|nút bấm|button|label|title|copy|dịch|translate|giải thích|explain|what is|là gì|tại sao|why does)(?![\p{L}\p{N}_])/iu;
const FEATURE_TASK_RE = /(?<![\p{L}\p{N}_])(?:tạo|xây dựng|build|implement|thêm tính năng|add feature|crud|api|endpoint|component|dashboard|trang|page|form|modal|table|unit test|viết test|tích hợp|integrate)(?![\p{L}\p{N}_])/iu;

function classifyTask(prompt) {
  const s = String(prompt || '').trim();
  if (BROAD_SCOPE_RE.test(s)) return 'broad_sweep';
  if (DEEP_COMPLEX_RE.test(s)) return 'deep_complex';
  if (SIMPLE_TASK_RE.test(s) && !FEATURE_TASK_RE.test(s)) return 'simple_edit';
  if (FEATURE_TASK_RE.test(s)) return 'feature_impl';
  if (s.length < 120 && /(?:\?|(?<![\p{L}\p{N}_])(?:tại sao|như thế nào|how|what|why)(?![\p{L}\p{N}_]))/iu.test(s)) return 'qa_explain';
  return 'general_code';
}

function recommendModelForPlan(taskType, planId) {
  const isTightPlan = planId === 'free' || planId === 'plus' || planId === 'pro';

  if (planId === 'free') {
    return {
      modelId: 'gemini-4-hydrogen',
      reasonVi: 'Gói Free giới hạn theo tuần, Gemini 4 Hydrogen tối ưu nhất cho mọi tác vụ.',
      reasonEn: 'Free tier resets weekly; Gemini 4 Hydrogen maximizes remaining turns.'
    };
  }

  if (taskType === 'simple_edit' || taskType === 'qa_explain') {
    return {
      modelId: 'gemini-4-hydrogen',
      reasonVi: 'Tác vụ nhẹ / hỏi đáp ngắn — Gemini 4 Hydrogen rẻ hơn 2x so với Neon và 2.67x so với Carbon.',
      reasonEn: 'Lightweight edit/Q&A — Gemini 4 Hydrogen is 2x cheaper than Neon and 2.67x cheaper than Carbon.'
    };
  }

  if (taskType === 'deep_complex') {
    if (isTightPlan) {
      return {
        modelId: 'gemini-4-neon',
        reasonVi: 'Tác vụ logic phức tạp — gói Plus/Pro nên dùng Gemini 4 Neon để cân bằng chất lượng và giữ trần quota.',
        reasonEn: 'Complex reasoning — on Plus/Pro, Gemini 4 Neon balances depth without draining your cap.'
      };
    }
    return {
      modelId: 'gemini-4-carbon',
      reasonVi: 'Bài toán kiến trúc / debug sâu — xứng đáng dùng Gemini 4 Carbon (hoặc Claude Opus 5.5) trên gói Ultra.',
      reasonEn: 'Architecture / deep debugging — warrants Gemini 4 Carbon (or Claude Opus 5.5) on Ultra.'
    };
  }

  if (taskType === 'broad_sweep') {
    return {
      modelId: isTightPlan ? 'gemini-4-hydrogen' : 'gemini-4-neon',
      reasonVi: 'Tác vụ phạm vi rộng dễ phình context — giữ ở Hydrogen/Neon và chia nhỏ theo từng module thay vì bật Carbon.',
      reasonEn: 'Broad scope inflates context quickly — keep on Hydrogen/Neon and split by module instead of Carbon.'
    };
  }

  // feature_impl / general_code
  if (isTightPlan) {
    return {
      modelId: 'gemini-4-hydrogen',
      reasonVi: 'Gói Plus/Pro nên implement chính bằng Gemini 4 Hydrogen, chỉ nâng lên Neon khi gặp bug khó.',
      reasonEn: 'On Plus/Pro, implement with Gemini 4 Hydrogen and escalate to Neon only for hard bugs.'
    };
  }
  return {
    modelId: 'gemini-4-neon',
    reasonVi: 'Tác vụ xây dựng tính năng — Gemini 4 Neon (hoặc Claude Sonnet 5.5) cho hiệu năng/chi phí tối ưu nhất.',
    reasonEn: 'Feature implementation — Gemini 4 Neon (or Claude Sonnet 5.5) gives the best quality-per-quota ratio.'
  };
}

function buildRewrittenPrompt(rawPrompt, findings, lang) {
  let core = String(rawPrompt || '').trim().replace(FILLER_PREFIX_RE, '').trim();
  if (!core) core = String(rawPrompt || '').trim();
  // Capitalize first letter cleanly
  core = core.charAt(0).toUpperCase() + core.slice(1);

  const has = (id) => findings.some((f) => f.id === id);
  const lines = [];

  if (lang === 'vi') {
    if (has('missing_file_anchor') || has('broad_scope')) {
      lines.push('Phạm vi file: @[điền tên file hoặc thư mục cụ thể]');
    }
    lines.push(`Yêu cầu: ${core}`);
    const rules = [];
    if (has('broad_scope') || has('missing_file_anchor')) {
      rules.push('Chỉ đọc và sửa đúng các file liên quan trực tiếp, không quét toàn bộ dự án.');
    }
    if (has('subagent_cold_start')) {
      rules.push('Gom toàn bộ bước kiểm tra vào 1 lượt duy nhất, không tách nhiều subagent lẻ.');
    }
    if (has('unbounded_output')) {
      rules.push('Áp dụng thay đổi trực tiếp; tóm tắt kết quả tối đa 3 dòng, không giải thích dài.');
    }
    if (rules.length > 0) {
      lines.push('Ràng buộc tiết kiệm quota:');
      for (const r of rules) lines.push(`- ${r}`);
    }
  } else {
    if (has('missing_file_anchor') || has('broad_scope')) {
      lines.push('Scope: @[specify target file or directory]');
    }
    lines.push(`Task: ${core}`);
    const rules = [];
    if (has('broad_scope') || has('missing_file_anchor')) {
      rules.push('Read and edit only directly relevant files; avoid repo-wide scans.');
    }
    if (has('subagent_cold_start')) {
      rules.push('Batch verification into a single pass rather than spawning multiple subagents.');
    }
    if (has('unbounded_output')) {
      rules.push('Apply edits directly; summarize in <= 3 lines without verbose commentary.');
    }
    if (rules.length > 0) {
      lines.push('Quota constraints:');
      for (const r of rules) lines.push(`- ${r}`);
    }
  }

  return lines.join('\n');
}

/**
 * Analyze a user prompt 100% locally (0 API tokens), detect quota-burning traps,
 * recommend the right model for the user's subscription plan, estimate before/after
 * turn cost, and produce a copy-ready optimized prompt.
 */
function analyzeAndOptimizePrompt({
  prompt = '',
  plan = null,
  currentModel = null,
  currentContextTokens = 0,
  lang = 'vi',
  configPath = null
} = {}) {
  const catalog = loadPricingConfig(configPath);
  const vndRate = Number(catalog.settings?.vndPerUsd) || 26075;
  const planId = normalizePlanId(plan || catalog.settings?.subscriptionPlan || 'pro');
  const profile = PLAN_PROFILES[planId] || PLAN_PROFILES.pro;
  const raw = String(prompt || '').trim();
  const promptTokens = raw ? estimateTokensFromText(raw) : 0;
  const ctxTok = Math.max(0, Number(currentContextTokens) || 0);

  const taskType = classifyTask(raw);
  const rec = recommendModelForPlan(taskType, planId);
  const recSpec = catalog.models[rec.modelId] || catalog.models['gemini-4-hydrogen'];

  const curResolved = resolveModel(currentModel || profile.recommendedHeavy || 'gemini-4-neon', catalog);
  const curModelId = curResolved.matched ? curResolved.canonicalId : 'gemini-4-neon';
  const curSpec = catalog.models[curModelId] || catalog.models['gemini-4-neon'];

  const findings = [];
  const wordCount = raw ? raw.split(/\s+/).length : 0;
  const hasFileAnchor = FILE_ANCHOR_RE.test(raw);
  const hasBroadScope = BROAD_SCOPE_RE.test(raw);
  const hasSubagentRisk = SUBAGENT_TRIGGER_RE.test(raw);
  const hasOutputGuard = OUTPUT_GUARD_RE.test(raw);

  // Estimate expected agent step multiplier before vs after optimization
  let estStepsBefore = taskType === 'qa_explain' ? 1 : taskType === 'simple_edit' ? 3 : taskType === 'broad_sweep' ? 14 : 6;
  let estStepsAfter = taskType === 'qa_explain' ? 1 : taskType === 'simple_edit' ? 2 : taskType === 'broad_sweep' ? 5 : 4;
  let estOutPerStepBefore = taskType === 'qa_explain' ? 1400 : 2800;
  let estOutPerStepAfter = taskType === 'qa_explain' ? 700 : 1500;
  let estFreshInPerStepBefore = taskType === 'broad_sweep' ? 18000 : 8000;
  let estFreshInPerStepAfter = taskType === 'broad_sweep' ? 6000 : 4500;

  if (hasBroadScope) {
    findings.push({
      id: 'broad_scope',
      severity: 'high',
      impact: '3x–5x',
      titleVi: 'Phạm vi yêu cầu quá rộng',
      titleEn: 'Unbounded repo-wide scope',
      detailVi: 'Các cụm như "toàn bộ dự án / fix hết lỗi" khiến agent quét nhiều file, phình ngữ cảnh và tốn gấp nhiều lần quota.',
      detailEn: 'Phrases like "entire codebase / fix everything" trigger broad file reads and multi-step context bloat.',
      fixVi: 'Chia theo từng module hoặc nêu rõ 1–3 file đích cần xử lý trong lượt này.',
      fixEn: 'Split by module and target 1–3 explicit files per turn.'
    });
  }

  if (raw && !hasFileAnchor && wordCount >= 8 && taskType !== 'qa_explain') {
    estStepsBefore += 3;
    estFreshInPerStepBefore += 5000;
    findings.push({
      id: 'missing_file_anchor',
      severity: 'medium',
      impact: '+2–4 bước',
      titleVi: 'Chưa chỉ định tên file / thư mục đích',
      titleEn: 'No explicit file or symbol anchor',
      detailVi: 'Thiếu đường dẫn hoặc @file khiến agent phải chạy thêm 2–4 lệnh tìm kiếm & đọc nhầm file trước khi sửa.',
      detailEn: 'Without @file or file paths, the agent spends extra search/read turns locating code.',
      fixVi: 'Gắn @tên_file hoặc nêu rõ đường dẫn (vd: ui/dashboard.js) ngay dòng đầu.',
      fixEn: 'Attach @filename or list the exact path at the top of your prompt.'
    });
  }

  if (raw && !hasOutputGuard && taskType !== 'qa_explain') {
    findings.push({
      id: 'unbounded_output',
      severity: 'medium',
      impact: 'Output đắt 5x',
      titleVi: 'Chưa khoá độ dài phản hồi',
      titleEn: 'No output brevity constraint',
      detailVi: 'Token output (+ thinking) đắt gấp 5 lần input mới và gấp 100 lần cache read; giải thích dài làm hao quota nhanh.',
      detailEn: 'Output + thinking tokens cost 5x fresh input and 100x cache reads; verbose explanations burn quota quickly.',
      fixVi: 'Thêm ràng buộc "áp dụng sửa trực tiếp, tóm tắt <= 3 dòng".',
      fixEn: 'Add "apply edits directly; summarize in <= 3 lines".'
    });
  }

  if (curSpec.outputPer1M > recSpec.outputPer1M) {
    const ratio = (curSpec.outputPer1M / Math.max(recSpec.outputPer1M, 0.01)).toFixed(1);
    findings.push({
      id: 'heavy_model_overkill',
      severity: curSpec.outputPer1M >= recSpec.outputPer1M * 2 ? 'high' : 'medium',
      impact: `${ratio}x giá`,
      titleVi: `Model hiện tại (${curSpec.displayName}) dư tải cho tác vụ này`,
      titleEn: `Current model (${curSpec.displayName}) is heavier than needed`,
      detailVi: `Với gói ${profile.label} và dạng việc này, ${recSpec.displayName} xử lý đủ tốt với chi phí thấp hơn ${ratio}x.`,
      detailEn: `For ${profile.label} on this task type, ${recSpec.displayName} delivers similar quality at ${ratio}x lower cost.`,
      fixVi: `Chuyển model sang ${recSpec.displayName} trước khi gửi.`,
      fixEn: `Switch model to ${recSpec.displayName} before sending.`
    });
  }

  if (hasSubagentRisk) {
    estStepsBefore += 4;
    estFreshInPerStepBefore += 12000;
    findings.push({
      id: 'subagent_cold_start',
      severity: 'high',
      impact: '+25K in/agent',
      titleVi: 'Nguy cơ kích hoạt nhiều subagent gây cold-start cache',
      titleEn: 'Subagent cold-start cache penalty',
      detailVi: 'Mỗi subagent tách riêng bắt đầu ở 0% cache (tốn ~20K–30K input mới ngay bước đầu).',
      detailEn: 'Each spawned subagent starts at 0% cache (~20K–30K fresh input tokens immediately).',
      fixVi: 'Yêu cầu gom tất cả hạng mục cần kiểm tra vào 1 lượt kiểm tra duy nhất.',
      fixEn: 'Instruct the agent to batch checks into one pass instead of separate subagents.'
    });
  }

  if (ctxTok >= 260_000) {
    findings.push({
      id: 'context_bloat_session',
      severity: ctxTok >= 400_000 ? 'high' : 'medium',
      impact: `${Math.round(ctxTok / 1000)}K ctx`,
      titleVi: `Phiên đang mở đã phình ngữ cảnh (${Math.round(ctxTok / 1000)}K token)`,
      titleEn: `Active session context is heavy (${Math.round(ctxTok / 1000)}K tokens)`,
      detailVi: 'Mỗi bước tiếp theo đều gánh phí đọc lượng cache lớn và sắp kích hoạt bước nén (compaction ~500K token).',
      detailEn: 'Every turn pays to read a large cached history and risks triggering a ~500K compaction step.',
      fixVi: 'Nếu chuyển sang tính năng mới, mở phiên chat mới hoặc chạy /compact trước khi gửi.',
      fixEn: 'Start a fresh conversation or run /compact before starting a new task.'
    });
  }

  // Cost simulation: original prompt on currentModel + currentContext vs optimized prompt on recModel (with fresh context if bloated)
  const baseCtxBefore = Math.max(25_000, ctxTok);
  const baseCtxAfter = ctxTok >= 260_000 ? 25_000 : baseCtxBefore;

  const beforeCost = calculateStepCost({
    model: curModelId,
    inputTokens: promptTokens + estFreshInPerStepBefore * estStepsBefore,
    cacheReadTokens: baseCtxBefore * estStepsBefore,
    outputTokens: estOutPerStepBefore * estStepsBefore,
    catalog
  });

  const optimizedPrompt = raw ? buildRewrittenPrompt(raw, findings, lang) : '';
  const optPromptTokens = optimizedPrompt ? estimateTokensFromText(optimizedPrompt) : 0;

  const afterCost = calculateStepCost({
    model: rec.modelId,
    inputTokens: optPromptTokens + estFreshInPerStepAfter * estStepsAfter,
    cacheReadTokens: baseCtxAfter * estStepsAfter,
    outputTokens: estOutPerStepAfter * estStepsAfter,
    catalog
  });

  const savingsUsd = Math.max(0, beforeCost.totalCostUsd - afterCost.totalCostUsd);
  const savingsPct = beforeCost.totalCostUsd > 0 ? (savingsUsd / beforeCost.totalCostUsd) * 100 : 0;

  // Score 0–100 (100 = leanest)
  let score = 100;
  for (const f of findings) {
    score -= f.severity === 'high' ? 24 : 13;
  }
  score = Math.max(15, Math.min(100, score));
  const grade = score >= 80 ? 'low' : score >= 55 ? 'medium' : 'high';

  return {
    planId,
    planLabel: profile.label,
    taskType,
    promptTokens,
    currentContextTokens: ctxTok,
    score,
    burnLevel: grade, // 'low' | 'medium' | 'high'
    currentModel: {
      id: curSpec.id,
      displayName: curSpec.displayName
    },
    recommendedModel: {
      id: recSpec.id,
      displayName: recSpec.displayName,
      reasonVi: rec.reasonVi,
      reasonEn: rec.reasonEn
    },
    findings,
    optimizedPrompt,
    estimate: {
      beforeSteps: estStepsBefore,
      afterSteps: estStepsAfter,
      beforeUsd: beforeCost.totalCostUsd,
      beforeVnd: beforeCost.totalCostUsd * vndRate,
      afterUsd: afterCost.totalCostUsd,
      afterVnd: afterCost.totalCostUsd * vndRate,
      savingsUsd,
      savingsVnd: savingsUsd * vndRate,
      savingsPct
    }
  };
}

module.exports = {
  classifyTask,
  recommendModelForPlan,
  analyzeAndOptimizePrompt
};
