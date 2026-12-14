'use strict';

const path = require('path');
const { readJsonSafe } = require('./storage');
const {
  loadPricingConfig,
  calculateStepCost,
  estimateTokensFromText,
  resolveModel,
  normalizePlanId,
  getLiveStatePath
} = require('./pricing');
const {
  loadRegisteredProjects,
  loadWorkspaceMap
} = require('./scanner');
const {
  PLAN_PROFILES,
  readCachedAntigravityUsage
} = require('./quota');
const {
  listWorkspaceCandidateFiles
} = require('./autopilot');

const FILLER_PREFIX_RE = /^(?:(?:chào|xin chào|hello|hi|hey|ê|mày ơi|bạn ơi|anh ơi|em ơi|ad ơi|please|kindly|can you(?: please)?|could you(?: please)?|would you(?: please)?|i want you to|i need you to|tao muốn mày|mình muốn bạn|nhờ bạn|nhờ mày|làm ơn|giúp mình|hãy giúp tôi|giúp tôi|giúp tao|hãy)\s*[,.!?:;-]*\s*)+/iu;
const FILLER_SUFFIX_RE = /\s*(?:giúp\s+(?:mình|tôi|tao)(?:\s+với)?(?:\s+nhé|\s+nha|\s+ạ)?|với\s+(?:nhé|nha|ạ)|nhé\s+bạn|cảm ơn(?:\s+bạn|\s+nhiều)?|thanks?(?:\s+a\s+lot|\s+in\s+advance)?|thank\s+you(?:\s+so\s+much)?)\s*[.!~]*$/iu;

const FILE_ANCHOR_RE = /@[a-zA-Z0-9_.\-\/]+|(?:[a-zA-Z0-9_\-]+\/)+[a-zA-Z0-9_.\-]+\.[a-zA-Z0-9]+|\b[a-zA-Z0-9_\-]+\.(?:js|mjs|cjs|ts|tsx|jsx|py|go|rs|java|kt|cpp|c|h|cs|php|rb|css|scss|html|json|md|sql|yaml|yml|vue|svelte|toml)\b|`[^`\s]+\.[a-zA-Z0-9]+`/;
const BROAD_SCOPE_RE = /(?<![\p{L}\p{N}_])(?:toàn bộ(?:\s+dự án|\s+repo|\s+code)?|tất cả(?:\s+các)?\s+file|cả\s+(?:dự án|repo|project)|fix\s+hết\s+lỗi|hết\s+lỗi|tất cả\s+lỗi|làm lại từ đầu|viết lại toàn bộ|entire\s+(?:codebase|project|repo)|whole\s+(?:project|codebase|repo)|all\s+files|every\s+file|fix\s+all\s+bugs|refactor\s+everything|rewrite\s+everything|audit\s+everything)(?![\p{L}\p{N}_])/iu;
const BROWSER_QA_RE = /(?:https?:\/\/|localhost:\d+|127\.0\.0\.1:\d+|(?<![\p{L}\p{N}_])(?:mở trình duyệt|trên trình duyệt|kiểm tra\s+(?:từng\s+)?trang|lỗi\s+console|console\s+error|open\s+in\s+browser|run\s+browser|check\s+(?:each|every|all)\s+page)(?![\p{L}\p{N}_]))/iu;
const SUBAGENT_TRIGGER_RE = /(?<![\p{L}\p{N}_])(?:từng\s+trang(?:\s+một|\s+riêng)?|mỗi\s+trang(?:\s+riêng)?|riêng\s+lẻ|tách\s+(?:nhiều\s+)?subagent|nhiều\s+(?:sub)?agent|spawn\s+(?:multiple|separate)|check\s+all\s+pages|verify\s+every\s+page|each\s+page\s+separately|run\s+browser\s+on\s+each)(?![\p{L}\p{N}_])/iu;
const OUTPUT_GUARD_RE = /(?<![\p{L}\p{N}_])(?:ngắn gọn|không giải thích|chỉ trả về|chỉ sửa|không lặp lại|tóm tắt|concise|brief|code only|no explanation|patch only|only output|direct edit|tối đa\s+\d+\s+dòng)(?![\p{L}\p{N}_])/iu;
const IMAGE_PROMPT_RE = /(?:\.(?:png|jpe?g|webp|gif)\b|(?<![\p{L}\p{N}_])(?:ảnh\s+chụp|màn\s+hình|screenshot|hình\s+đính\s+kèm|attached\s+image|mockup)(?![\p{L}\p{N}_]))/iu;

const DEEP_COMPLEX_RE = /(?<![\p{L}\p{N}_])(?:kiến trúc|architecture|race condition|deadlock|memory leak|security audit|bảo mật|exploit|kernel|syscall|compiler|concurrency|distributed|migration|schema redesign|performance bottleneck|tối ưu thuật toán|reverse engineer)(?![\p{L}\p{N}_])/iu;
const SIMPLE_TASK_RE = /(?<![\p{L}\p{N}_])(?:đổi màu|đổi chữ|sửa text|đổi tên|rename|css|padding|margin|spacing|viền|border|typo|comment|format|lint|sửa nhỏ|nút bấm|button|label|title|copy|dịch|translate|giải thích|explain|what is|là gì|tại sao|why does)(?![\p{L}\p{N}_])/iu;
const FEATURE_TASK_RE = /(?<![\p{L}\p{N}_])(?:tạo|xây dựng|build|implement|thêm tính năng|add feature|crud|api|endpoint|component|dashboard|trang|page|form|modal|table|unit test|viết test|tích hợp|integrate)(?![\p{L}\p{N}_])/iu;

const STOP_TOKENS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'only', 'check', 'fix', 'all', 'code', 'file', 'files',
  'project', 'app', 'make', 'update', 'add', 'change', 'please', 'help', 'cac', 'cho', 'cua', 'trong', 'tren', 'voi',
  'nhung', 'toan', 'sua', 'kiem', 'tra', 'giup', 'minh', 'ban', 'nay', 'khi', 'cung', 'nhu', 'mot', 'nhieu', 'het',
  'loi', 'tinh', 'nang', 'them', 'doi', 'lai', 'xem', 'thu', 'muc', 'du', 'an'
]);

const CONCEPT_STEM_HINTS = [
  { re: /\b(?:css|padding|margin|border|viền|màu|color|font|glass|layout|theme|responsive)\b/iu, stems: ['styles', 'style', 'theme', 'globals', 'app'] },
  { re: /\b(?:giao diện|dashboard|bảng|tab|nút|button|modal|drawer|chart|biểu đồ)\b/iu, stems: ['dashboard', 'index', 'app', 'page', 'layout'] },
  { re: /\b(?:quota|hạn mức|cửa sổ 5h|5 giờ|tuần|weekly|pro|plus|ultra|burn)\b/iu, stems: ['quota', 'autopilot', 'usage'] },
  { re: /\b(?:prompt|tối ưu|soạn|optimizer|rewrite)\b/iu, stems: ['optimizer', 'autopilot'] },
  { re: /\b(?:giá|tỷ giá|vnd|usd|pricing|model)\b/iu, stems: ['pricing'] },
  { re: /\b(?:chibi|bot|pet|shin|overlay|skin)\b/iu, stems: ['pet', 'pet-widget', 'antigravitychibioverlay'] },
  { re: /\b(?:hook|sessionstart|postinvocation|live)\b/iu, stems: ['hook-track-cost', 'hooks', 'autopilot'] },
  { re: /\b(?:mcp|tool|server)\b/iu, stems: ['server', 'extension'] },
  { re: /\b(?:login|auth|đăng nhập|token|jwt|session)\b/iu, stems: ['login', 'auth', 'session', 'middleware'] },
  { re: /\b(?:test|kiểm thử|spec)\b/iu, stems: ['test', 'spec'] }
];

function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function classifyTask(prompt) {
  const s = String(prompt || '').trim();
  if (BROWSER_QA_RE.test(s) && !BROAD_SCOPE_RE.test(s)) return 'browser_qa';
  if (BROAD_SCOPE_RE.test(s)) return 'broad_sweep';
  if (DEEP_COMPLEX_RE.test(s)) return 'deep_complex';
  if (SIMPLE_TASK_RE.test(s) && !FEATURE_TASK_RE.test(s)) return 'simple_edit';
  if (FEATURE_TASK_RE.test(s)) return 'feature_impl';
  if (s.length < 130 && /(?:\?|(?<![\p{L}\p{N}_])(?:tại sao|như thế nào|là gì|how|what|why)(?![\p{L}\p{N}_]))/iu.test(s)) {
    return 'qa_explain';
  }
  return 'general_code';
}

function resolveActiveWorkspace({ workspacePath = null, projectId = null, geminiHome = null } = {}) {
  if (workspacePath && typeof workspacePath === 'string' && workspacePath.trim()) {
    return {
      folderPath: workspacePath.trim(),
      name: path.basename(workspacePath.trim().replace(/[\\/]+$/, ''))
    };
  }

  const reg = loadRegisteredProjects(geminiHome);
  if (projectId && projectId !== 'all') {
    const matched = reg.find((p) => p.id === projectId || p.name === projectId || p.folderPath === projectId);
    if (matched?.folderPath) {
      return { folderPath: matched.folderPath, name: matched.name };
    }
  }

  try {
    const live = readJsonSafe(getLiveStatePath(), { retries: 1 }).data;
    if (live?.activeProject?.folderPath) {
      return {
        folderPath: live.activeProject.folderPath,
        name: live.activeProject.name || path.basename(live.activeProject.folderPath)
      };
    }
  } catch {}

  try {
    const wsMap = loadWorkspaceMap();
    const list = Object.values(wsMap || {}).filter((x) => x && x.folderPath);
    list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    if (list[0]) {
      return { folderPath: list[0].folderPath, name: list[0].name || path.basename(list[0].folderPath) };
    }
  } catch {}

  if (reg[0]?.folderPath) {
    return { folderPath: reg[0].folderPath, name: reg[0].name };
  }
  return null;
}

/**
 * Score real workspace files against prompt keywords + domain hints.
 * Never invents non-existent paths.
 */
function matchWorkspaceFiles(rawPrompt, workspaceDir) {
  if (!workspaceDir) return { matchedFiles: [], suggestedFiles: [] };
  const candidates = listWorkspaceCandidateFiles(workspaceDir, { maxFiles: 320, timeoutMs: 110 });
  if (!candidates.length) return { matchedFiles: [], suggestedFiles: [] };

  const lowPrompt = String(rawPrompt || '').toLowerCase();
  const asciiPrompt = stripAccents(lowPrompt);
  const rawTokens = asciiPrompt
    .split(/[^a-z0-9_.\-\/]+/)
    .map((t) => t.replace(/^@+/, '').trim())
    .filter((t) => t.length >= 3 && !STOP_TOKENS.has(t));

  const hintedStems = new Set();
  for (const h of CONCEPT_STEM_HINTS) {
    if (h.re.test(rawPrompt)) {
      for (const st of h.stems) hintedStems.add(st);
    }
  }

  const scored = candidates.map((f) => {
    let score = 0;
    const relLow = f.relPath.toLowerCase();
    const nameLow = f.name.toLowerCase();
    const stemLow = f.stem.toLowerCase();

    if (lowPrompt.includes(relLow)) score += 100;
    else if (nameLow.length >= 5 && lowPrompt.includes(nameLow)) score += 80;

    for (const tok of rawTokens) {
      if (tok === stemLow && stemLow.length >= 3 && stemLow !== 'index') {
        score += 48;
      } else if (stemLow.length >= 4 && tok.length >= 4 && (stemLow.includes(tok) || tok.includes(stemLow))) {
        score += 22;
      } else if (relLow.includes(`/${tok}/`) || relLow.startsWith(`${tok}/`)) {
        score += 15;
      }
    }

    if (hintedStems.has(stemLow)) score += 30;
    // Slight preference for implementation files over markdown docs unless docs were asked
    if (f.ext === '.md' && !/\b(?:readme|doc|tài liệu|markdown)\b/iu.test(rawPrompt)) {
      score -= 12;
    }
    const basePriority = (f.isPriority ? 6 : 0) - f.depth;
    return { ...f, score, basePriority };
  });

  scored.sort((a, b) => (b.score - a.score) || (b.basePriority - a.basePriority) || a.relPath.localeCompare(b.relPath));

  const matchedFiles = scored
    .filter((f) => f.score >= 30)
    .slice(0, 3)
    .map((f) => f.relPath);

  const suggestedFiles = scored
    .slice(0, 10)
    .map((f) => f.relPath);

  return { matchedFiles, suggestedFiles };
}

function recommendModelForPlan(taskType, planId, { minRemainingPct = null, alternateGroup = null } = {}) {
  const isTightPlan = planId === 'free' || planId === 'plus' || planId === 'pro';
  const isLowLiveQuota = minRemainingPct != null && Number.isFinite(minRemainingPct) && minRemainingPct <= 30;
  const isCritLiveQuota = minRemainingPct != null && Number.isFinite(minRemainingPct) && minRemainingPct <= 20;

  if (planId === 'free') {
    return {
      modelId: 'gemini-4-hydrogen',
      reasonVi: 'Gói Free giới hạn theo tuần — giữ Gemini 4 Hydrogen giúp tối đa số lượt gọi.',
      reasonEn: 'Free tier resets weekly — Gemini 4 Hydrogen maximizes remaining turns.'
    };
  }

  if (isCritLiveQuota) {
    const altVi = alternateGroup ? ` (hoặc chuyển sang nhóm ${alternateGroup.name} đang còn ${Math.round(alternateGroup.remainingPct)}%)` : '';
    const altEn = alternateGroup ? ` (or switch to ${alternateGroup.name} at ${Math.round(alternateGroup.remainingPct)}% left)` : '';
    return {
      modelId: 'gemini-4-hydrogen',
      reasonVi: `Quota thực tế chỉ còn ${Math.round(minRemainingPct)}% — hạ về Gemini 4 Hydrogen để kéo dài ~2.5× số lượt${altVi}.`,
      reasonEn: `Live quota is down to ${Math.round(minRemainingPct)}% — use Gemini 4 Hydrogen for ~2.5× more turns${altEn}.`
    };
  }

  if (taskType === 'simple_edit' || taskType === 'qa_explain' || taskType === 'browser_qa') {
    return {
      modelId: 'gemini-4-hydrogen',
      reasonVi: taskType === 'browser_qa'
        ? 'Kiểm tra trình duyệt / UI dùng Gemini 4 Hydrogen là nhanh và tiết kiệm nhất (~2.6× nhẹ hơn Carbon).'
        : 'Chỉnh sửa gọn / hỏi đáp ngắn — Gemini 4 Hydrogen rẻ hơn 2× so với Neon và 2.67× so với Carbon.',
      reasonEn: taskType === 'browser_qa'
        ? 'Browser/UI verification runs fastest and ~2.6× cheaper on Gemini 4 Hydrogen.'
        : 'Focused edit / Q&A — Gemini 4 Hydrogen is 2× cheaper than Neon and 2.67× cheaper than Carbon.'
    };
  }

  if (taskType === 'deep_complex') {
    if (isTightPlan || isLowLiveQuota) {
      return {
        modelId: 'gemini-4-neon',
        reasonVi: isLowLiveQuota
          ? `Tác vụ sâu nhưng quota hiện còn ${Math.round(minRemainingPct)}% — dùng Gemini 4 Neon thay vì Carbon để giữ trần.`
          : 'Tác vụ logic sâu — trên Plus/Pro, Gemini 4 Neon cân bằng tốt nhất giữa độ chính xác và tốc độ hao quota.',
        reasonEn: isLowLiveQuota
          ? `Complex task with ${Math.round(minRemainingPct)}% quota left — Gemini 4 Neon preserves headroom vs Carbon.`
          : 'Complex reasoning — on Plus/Pro, Gemini 4 Neon balances depth without draining your cap.'
      };
    }
    return {
      modelId: 'gemini-4-carbon',
      reasonVi: 'Bài toán kiến trúc / debug sâu trên gói dư địa cao — phù hợp dùng Gemini 4 Carbon (hoặc Claude Opus 5.5).',
      reasonEn: 'Architecture / deep debugging with healthy quota — warrants Gemini 4 Carbon (or Claude Opus 5.5).'
    };
  }

  if (taskType === 'broad_sweep') {
    return {
      modelId: isTightPlan || isLowLiveQuota ? 'gemini-4-hydrogen' : 'gemini-4-neon',
      reasonVi: 'Yêu cầu rộng dễ làm phình ngữ cảnh — giữ ở Hydrogen/Neon và khoanh vùng từng cụm file thay vì bật Carbon.',
      reasonEn: 'Broad scope inflates context fast — use Hydrogen/Neon and target one module at a time instead of Carbon.'
    };
  }

  // feature_impl / general_code
  if (isTightPlan || isLowLiveQuota) {
    const altVi = alternateGroup ? ` Hoặc chuyển sang nhóm ${alternateGroup.name} đang còn ${Math.round(alternateGroup.remainingPct)}%.` : '';
    const altEn = alternateGroup ? ` Or switch to ${alternateGroup.name} (${Math.round(alternateGroup.remainingPct)}% left).` : '';
    return {
      modelId: 'gemini-4-hydrogen',
      reasonVi: isLowLiveQuota
        ? `Quota còn ${Math.round(minRemainingPct)}% — ưu tiên code bằng Gemini 4 Hydrogen, chỉ lên Neon cho khúc mắc khó.${altVi}`
        : 'Gói Plus/Pro nên code chính bằng Gemini 4 Hydrogen, chỉ nâng lên Neon khi xử lý logic phức tạp.',
      reasonEn: isLowLiveQuota
        ? `${Math.round(minRemainingPct)}% quota left — implement on Gemini 4 Hydrogen and reserve Neon for hard bugs.${altEn}`
        : 'On Plus/Pro, implement primarily with Gemini 4 Hydrogen and escalate to Neon only for hard logic.'
    };
  }
  return {
    modelId: 'gemini-4-neon',
    reasonVi: 'Xây dựng tính năng trên gói Ultra — Gemini 4 Neon (hoặc Claude Sonnet 5.5) đạt tỷ lệ chất lượng/quota tốt nhất.',
    reasonEn: 'Feature work on Ultra — Gemini 4 Neon (or Claude Sonnet 5.5) gives the best quality-per-quota ratio.'
  };
}

function cleanNaturalPromptCore(rawPrompt, lang) {
  let core = String(rawPrompt || '').trim();
  if (!core) return '';
  core = core.replace(FILLER_PREFIX_RE, '').trim();
  core = core.replace(FILLER_SUFFIX_RE, '').trim();
  if (!core) core = String(rawPrompt || '').trim();

  // Tighten broad-sweep phrasing naturally without changing intent
  if (lang === 'vi') {
    core = core
      .replace(/kiểm tra từng trang một/giu, 'kiểm tra các trang')
      .replace(/\s*và kiểm tra lỗi console từng trang riêng lẻ/giu, ' và kiểm tra lỗi console')
      .replace(/từng trang riêng lẻ/giu, 'các trang');
  }

  core = core.charAt(0).toUpperCase() + core.slice(1);
  if (!/[.!?…]$/.test(core)) core += '.';
  return core;
}

/**
 * Natural, zero-slop prompt tightener:
 * - Zero robotic labels ("Phạm vi file:", "Yêu cầu:", "Ràng buộc tiết kiệm quota:")
 * - Zero fake placeholders ("@[điền tên file hoặc thư mục cụ thể]")
 * - Uses ONLY real workspace @files (pinned by user or high-confidence repo match)
 */
function buildRewrittenPrompt(rawPrompt, {
  taskType,
  findings,
  anchorFiles = [],
  hasUserFileAnchor = false,
  lang = 'vi'
} = {}) {
  const core = cleanNaturalPromptCore(rawPrompt, lang);
  if (!core) return '';

  const has = (id) => findings.some((f) => f.id === id);

  // Attach real @file anchors naturally if not already mentioned in rawPrompt
  const lowRaw = String(rawPrompt || '').toLowerCase();
  const cleanAnchors = anchorFiles
    .map((f) => String(f || '').trim().replace(/^@+/, ''))
    .filter((f) => f && !lowRaw.includes(f.toLowerCase()));

  let sentence1 = core;
  if (cleanAnchors.length > 0 && taskType !== 'browser_qa' && taskType !== 'qa_explain') {
    const refs = cleanAnchors.slice(0, 3).map((f) => `@${f}`).join(', ');
    const loweredCore = core.charAt(0).toLowerCase() + core.slice(1);
    sentence1 = lang === 'en'
      ? `In ${refs}, ${loweredCore}`
      : `Trong ${refs}, ${loweredCore}`;
  }

  // Build at most ONE natural engineering tail sentence — zero bullet walls
  let tail = '';
  if (taskType === 'browser_qa') {
    if (has('subagent_cold_start') || has('unbounded_output')) {
      tail = lang === 'en'
        ? 'Run all route checks in a single browser session instead of separate subagents, and list only pages with console or UI errors.'
        : 'Gom kiểm tra tất cả trang trong một phiên trình duyệt duy nhất thay vì tách subagent lẻ, chỉ liệt kê ngắn gọn trang nào có lỗi console hoặc giao diện.';
    }
  } else if (taskType === 'qa_explain') {
    if (has('unbounded_output')) {
      tail = lang === 'en'
        ? 'Answer concisely on the core mechanism without filler.'
        : 'Giải thích trực tiếp vào trọng tâm, ngắn gọn không lan man.';
    }
  } else {
    const clausesVi = [];
    const clausesEn = [];

    if (has('broad_scope')) {
      clausesVi.push('chỉ khoanh vùng đọc và sửa đúng các file liên quan trực tiếp thay vì quét cả repo');
      clausesEn.push('scope reads and edits strictly to directly relevant files instead of scanning the repo');
    } else if (has('missing_file_anchor') && cleanAnchors.length === 0 && !hasUserFileAnchor) {
      clausesVi.push('xác định đúng file đích trước khi đọc vùng liên quan');
      clausesEn.push('locate the exact target file first and read only relevant line ranges');
    }

    if (has('subagent_cold_start')) {
      clausesVi.push('gộp bước kiểm tra vào một lượt thay vì tách nhiều subagent');
      clausesEn.push('batch checks into one pass instead of spawning separate subagents');
    }

    if (has('image_high_ctx')) {
      clausesVi.push('ủy quyền đọc ảnh cho subagent chỉ trả về ghi chú text để giữ KV cache');
      clausesEn.push('delegate image inspection to a subagent returning text notes to preserve KV cache');
    }

    if (has('unbounded_output')) {
      clausesVi.push('sửa trực tiếp vào code và tóm tắt ngắn gọn thay đổi');
      clausesEn.push('apply edits directly without restating full files and summarize changes briefly');
    }

    if (lang === 'en' && clausesEn.length > 0) {
      const joined = clausesEn.join(', ');
      tail = joined.charAt(0).toUpperCase() + joined.slice(1) + '.';
    } else if (lang !== 'en' && clausesVi.length > 0) {
      const joined = clausesVi.join(', ');
      tail = joined.charAt(0).toUpperCase() + joined.slice(1) + '.';
    }
  }

  return tail ? `${sentence1} ${tail}` : sentence1;
}

/**
 * Analyze a user prompt 100% locally (0 API tokens), resolve real workspace @files,
 * factor in live remaining quota %, detect quota traps, and produce a natural, zero-slop prompt.
 */
function analyzeAndOptimizePrompt({
  prompt = '',
  plan = null,
  currentModel = null,
  currentContextTokens = 0,
  remaining5hPct = null,
  remaining7dPct = null,
  workspacePath = null,
  projectId = null,
  pinnedFiles = [],
  lang = 'vi',
  liveGroups = null,
  geminiHome = null,
  configPath = null
} = {}) {
  const catalog = loadPricingConfig(configPath);
  const vndRate = Number(catalog.settings?.vndPerUsd) || 26075;
  const planId = normalizePlanId(plan || catalog.settings?.subscriptionPlan || 'pro');
  const profile = PLAN_PROFILES[planId] || PLAN_PROFILES.pro;
  const raw = String(prompt || '').trim();
  const promptTokens = raw ? estimateTokensFromText(raw) : 0;
  const ctxTok = Math.max(0, Number(currentContextTokens) || 0);

  // Pull live cached quota if caller omitted remaining %
  let rem5 = remaining5hPct != null && Number.isFinite(Number(remaining5hPct)) ? Number(remaining5hPct) : null;
  let rem7 = remaining7dPct != null && Number.isFinite(Number(remaining7dPct)) ? Number(remaining7dPct) : null;
  let alternateGroup = null;

  if (rem5 == null && rem7 == null) {
    const groups = Array.isArray(liveGroups)
      ? liveGroups
      : (!geminiHome && !configPath ? readCachedAntigravityUsage()?.groups : null);
    if (Array.isArray(groups) && groups.length > 0) {
      const lowCur = String(currentModel || '').toLowerCase();
      const wantClaude = lowCur.includes('claude') || lowCur.includes('gpt');
      const grp = groups.find((g) => g.id === (wantClaude ? 'claude_gpt' : 'gemini')) || groups[0];
      if (grp?.fiveHour?.remainingPct != null && profile.has5hWindow) rem5 = grp.fiveHour.remainingPct;
      if (grp?.weekly?.remainingPct != null) rem7 = grp.weekly.remainingPct;
      const other = groups.find((g) => g.id !== grp.id);
      const otherRem = [other?.fiveHour?.remainingPct, other?.weekly?.remainingPct].filter((v) => v != null);
      if (other && otherRem.length) {
        const otherMin = Math.min(...otherRem);
        const curMin = Math.min(...[rem5, rem7].filter((v) => v != null));
        if (otherMin >= 50 && Number.isFinite(curMin) && otherMin >= curMin + 20) {
          alternateGroup = { id: other.id, name: other.name, remainingPct: otherMin };
        }
      }
    }
  }

  const remList = [rem5, rem7].filter((v) => v != null && Number.isFinite(v));
  const minRemainingPct = remList.length ? Math.min(...remList) : null;

  // Workspace file resolution
  const ws = resolveActiveWorkspace({ workspacePath, projectId, geminiHome });
  const { matchedFiles, suggestedFiles } = raw && ws?.folderPath
    ? matchWorkspaceFiles(raw, ws.folderPath)
    : (ws?.folderPath
        ? { matchedFiles: [], suggestedFiles: listWorkspaceCandidateFiles(ws.folderPath, { maxFiles: 80, timeoutMs: 70 }).slice(0, 10).map((f) => f.relPath) }
        : { matchedFiles: [], suggestedFiles: [] });

  const cleanPinned = Array.isArray(pinnedFiles)
    ? pinnedFiles.map((f) => String(f || '').trim().replace(/^@+/, '')).filter(Boolean)
    : [];

  // Anchor files: user-pinned chips take top priority; else high-confidence single/dual repo matches
  const anchorFiles = cleanPinned.length > 0 ? cleanPinned : matchedFiles.slice(0, 2);

  const taskType = classifyTask(raw);
  const rec = recommendModelForPlan(taskType, planId, { minRemainingPct, alternateGroup });
  const recSpec = catalog.models[rec.modelId] || catalog.models['gemini-4-hydrogen'];

  const curResolved = resolveModel(currentModel || profile.recommendedHeavy || 'gemini-4-neon', catalog);
  const curModelId = curResolved.matched ? curResolved.canonicalId : 'gemini-4-neon';
  const curSpec = catalog.models[curModelId] || catalog.models['gemini-4-neon'];

  const findings = [];
  const wordCount = raw ? raw.split(/\s+/).length : 0;
  const hasUserFileAnchor = FILE_ANCHOR_RE.test(raw) || cleanPinned.length > 0;
  const hasBroadScope = BROAD_SCOPE_RE.test(raw);
  const hasSubagentRisk = SUBAGENT_TRIGGER_RE.test(raw);
  const hasOutputGuard = OUTPUT_GUARD_RE.test(raw);
  const hasImageMention = IMAGE_PROMPT_RE.test(raw);

  let estStepsBefore =
    taskType === 'qa_explain' ? 1
      : taskType === 'simple_edit' ? 3
      : taskType === 'browser_qa' ? 5
      : taskType === 'broad_sweep' ? 14
      : 6;
  let estStepsAfter =
    taskType === 'qa_explain' ? 1
      : taskType === 'simple_edit' ? 2
      : taskType === 'browser_qa' ? 2
      : taskType === 'broad_sweep' ? 5
      : 4;
  let estOutPerStepBefore = taskType === 'qa_explain' ? 1300 : 2600;
  let estOutPerStepAfter = taskType === 'qa_explain' ? 650 : 1350;
  let estFreshInPerStepBefore = taskType === 'broad_sweep' ? 18000 : 8000;
  let estFreshInPerStepAfter = taskType === 'broad_sweep' ? 5800 : 4200;

  if (hasBroadScope) {
    findings.push({
      id: 'broad_scope',
      severity: 'high',
      impact: '3×–5× quota',
      titleVi: 'Yêu cầu quét rộng toàn dự án',
      titleEn: 'Repo-wide unbounded scope',
      detailVi: 'Cụm "toàn bộ dự án / tất cả các file / fix hết lỗi" khiến agent đọc tràn hàng chục file (81.9% dung lượng tool-return là đọc nguyên file).',
      detailEn: 'Repo-wide phrasing triggers full-file scans across dozens of files, multiplying turn count and context.',
      fixVi: suggestedFiles.length > 0
        ? `Bấm chọn 1–3 @file bên dưới (vd: @${suggestedFiles[0]}) để khóa thẳng phạm vi sửa.`
        : 'Khoanh vùng 1 module hoặc 1–3 file đích cho lượt này.',
      fixEn: suggestedFiles.length > 0
        ? `Pin 1–3 @file chips below (e.g. @${suggestedFiles[0]}) to lock scope.`
        : 'Target one module or 1–3 explicit files in this turn.'
    });
  }

  if (
    raw &&
    !hasUserFileAnchor &&
    wordCount >= 6 &&
    taskType !== 'qa_explain' &&
    taskType !== 'browser_qa'
  ) {
    estStepsBefore += 2;
    estFreshInPerStepBefore += 4500;
    findings.push({
      id: 'missing_file_anchor',
      severity: 'medium',
      impact: '+2–3 lượt dò',
      titleVi: matchedFiles.length > 0
        ? `Đã khớp tự động ${matchedFiles.map((f) => `@${f}`).join(', ')} từ dự án`
        : 'Chưa gắn đường dẫn @file đích',
      titleEn: matchedFiles.length > 0
        ? `Auto-matched ${matchedFiles.map((f) => `@${f}`).join(', ')} from workspace`
        : 'No explicit @file anchor yet',
      detailVi: matchedFiles.length > 0
        ? 'Bản prompt gọt lại đã gắn sẵn đường dẫn thật trong dự án để agent vào thẳng file không tốn lượt tìm kiếm.'
        : 'Thiếu @file khiến agent mất thêm 2–3 lượt grep/ls đầu phiên trước khi chạm tới dòng code cần sửa.',
      detailEn: matchedFiles.length > 0
        ? 'Grounded your prompt with real workspace paths so the agent jumps straight to the file.'
        : 'Without @file paths, the agent spends extra search turns locating code.',
      fixVi: suggestedFiles.length > 0
        ? 'Bấm vào chip @file bên dưới để ghim chính xác file bạn muốn sửa.'
        : 'Gắn @tên_file thật của dự án vào câu lệnh.',
      fixEn: 'Click any @file chip below to pin exact targets.'
    });
  }

  if (raw && !hasOutputGuard && taskType !== 'qa_explain') {
    findings.push({
      id: 'unbounded_output',
      severity: 'medium',
      impact: 'Out đắt 5×',
      titleVi: 'Chưa khóa độ dài lời giải thích sau khi sửa',
      titleEn: 'Unbounded post-edit prose',
      detailVi: 'Output (+ thinking) đắt gấp 5 lần input mới và gấp 100 lần cache read; để agent chép lại code và tóm tắt dài làm hao quota rất nhanh.',
      detailEn: 'Output + thinking tokens cost 5× fresh input and 100× cache reads; post-edit recaps burn quota fast.',
      fixVi: 'Yêu cầu sửa trực tiếp vào file và tóm tắt gọn kết quả.',
      fixEn: 'Apply edits directly and keep the summary concise.'
    });
  }

  if (curSpec.outputPer1M > recSpec.outputPer1M) {
    const ratio = (curSpec.outputPer1M / Math.max(recSpec.outputPer1M, 0.01)).toFixed(1);
    findings.push({
      id: 'heavy_model_overkill',
      severity: curSpec.outputPer1M >= recSpec.outputPer1M * 2 ? 'high' : 'medium',
      impact: `${ratio}× giá`,
      titleVi: `${curSpec.displayName} nặng hơn mức cần cho việc này`,
      titleEn: `${curSpec.displayName} is heavier than needed here`,
      detailVi: `${recSpec.displayName} đủ sức xử lý dạng tác vụ này trên gói ${profile.label} với mức tiêu hao thấp hơn ${ratio}×.`,
      detailEn: `${recSpec.displayName} handles this task cleanly on ${profile.label} at ${ratio}× lower burn.`,
      fixVi: `Đổi sang ${recSpec.displayName} trước khi bấm gửi (nhớ đổi đầu phiên để không mất KV cache).`,
      fixEn: `Select ${recSpec.displayName} before starting the session.`
    });
  }

  if (hasSubagentRisk) {
    estStepsBefore += 4;
    estFreshInPerStepBefore += 12000;
    findings.push({
      id: 'subagent_cold_start',
      severity: 'high',
      impact: '+25K/agent',
      titleVi: 'Dễ kích hoạt nhiều subagent gây cold-start 0% cache',
      titleEn: 'Multi-subagent cold-start cache penalty',
      detailVi: 'Mỗi subagent tách lẻ phải nạp mới toàn bộ system prompt & công cụ ở 0% cache (~20K–30K fresh input mỗi agent).',
      detailEn: 'Each separate subagent starts cold at 0% cache (~20K–30K uncached input tokens).',
      fixVi: 'Gom toàn bộ các trang/mục kiểm tra vào một lượt chạy duy nhất.',
      fixEn: 'Batch all checks into a single pass instead of separate subagents.'
    });
  }

  if (hasImageMention && ctxTok >= 150_000) {
    estFreshInPerStepBefore += 15000;
    findings.push({
      id: 'image_high_ctx',
      severity: 'high',
      impact: '3–7× TTFT',
      titleVi: 'Nạp ảnh trực tiếp khi ngữ cảnh đã >150K token',
      titleEn: 'Direct image load past 150K context cliff',
      detailVi: 'Đọc file ảnh trực tiếp trong phiên >150K token làm chậm tốc độ phản hồi 3–7 lần và tăng gấp đôi nguy cơ trượt sạch KV cache.',
      detailEn: 'Loading images directly past 150K context triggers a 3–7× latency spike and doubles zero-cache misses.',
      fixVi: 'Ủy quyền xem ảnh cho subagent chỉ đọc hoặc gõ /compact trước khi gửi ảnh.',
      fixEn: 'Delegate image inspection to a read-only subagent or run /compact first.'
    });
  }

  const compactLimit = planId === 'ultra' || planId === 'enterprise' ? 250_000 : 180_000;
  if (ctxTok >= compactLimit) {
    findings.push({
      id: 'context_bloat_session',
      severity: ctxTok >= 320_000 ? 'high' : 'medium',
      impact: `${Math.round(ctxTok / 1000)}K ctx`,
      titleVi: `Ngữ cảnh phiên hiện tại đã dày (${Math.round(ctxTok / 1000)}K token)`,
      titleEn: `Session context is heavy (${Math.round(ctxTok / 1000)}K tokens)`,
      detailVi: `Vượt ngưỡng ${Math.round(compactLimit / 1000)}K của gói ${profile.label} khiến mỗi lượt phải trả phí đọc lại lượng lịch sử lớn.`,
      detailEn: `Past the ${Math.round(compactLimit / 1000)}K sweet spot for ${profile.label}, every turn pays extra history drag.`,
      fixVi: 'Gõ /compact ngay bây giờ hoặc mở chat mới nếu bạn đang chuyển sang đầu việc khác.',
      fixEn: 'Run /compact now or start a fresh chat if switching tasks.'
    });
  }

  const baseCtxBefore = Math.max(25_000, ctxTok);
  const baseCtxAfter = ctxTok >= compactLimit ? 25_000 : baseCtxBefore;

  const beforeCost = calculateStepCost({
    model: curModelId,
    inputTokens: promptTokens + estFreshInPerStepBefore * estStepsBefore,
    cacheReadTokens: baseCtxBefore * estStepsBefore,
    outputTokens: estOutPerStepBefore * estStepsBefore,
    catalog
  });

  const optimizedPrompt = raw
    ? buildRewrittenPrompt(raw, {
        taskType,
        findings,
        anchorFiles,
        hasUserFileAnchor,
        lang
      })
    : '';
  const optPromptTokens = optimizedPrompt ? estimateTokensFromText(optimizedPrompt) : 0;

  // If anchor files were attached, agent skips search turns
  if (anchorFiles.length > 0 && estStepsAfter > 2) {
    estStepsAfter = Math.max(2, estStepsAfter - 1);
  }

  const afterCost = calculateStepCost({
    model: rec.modelId,
    inputTokens: optPromptTokens + estFreshInPerStepAfter * estStepsAfter,
    cacheReadTokens: baseCtxAfter * estStepsAfter,
    outputTokens: estOutPerStepAfter * estStepsAfter,
    catalog
  });

  const savingsUsd = Math.max(0, beforeCost.totalCostUsd - afterCost.totalCostUsd);
  const savingsPct = beforeCost.totalCostUsd > 0 ? (savingsUsd / beforeCost.totalCostUsd) * 100 : 0;

  let score = 100;
  for (const f of findings) {
    if (f.id === 'missing_file_anchor' && matchedFiles.length > 0) {
      score -= 6;
    } else {
      score -= f.severity === 'high' ? 24 : 12;
    }
  }
  score = Math.max(15, Math.min(100, score));
  const grade = score >= 80 ? 'low' : score >= 55 ? 'medium' : 'high';

  return {
    planId,
    planLabel: profile.label,
    taskType,
    promptTokens,
    currentContextTokens: ctxTok,
    minRemainingPct,
    score,
    burnLevel: grade,
    workspaceName: ws?.name || null,
    suggestedFiles,
    matchedFiles,
    pinnedFiles: cleanPinned,
    anchorFiles,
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
