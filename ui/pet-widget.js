import { PET_STATES, PET_SHEETS } from './pet-sprites.js';
import { PET_ROSTER, PET_ROSTER_MAP, DEFAULT_PET_ID, getPetDialogue } from './pet-roster.js';
import {
  ACCESSORY_IMAGES,
  BOT_CROWN_SOCKETS,
  PET_ACCESSORY_MAP,
  POSE_TILT_DEG,
  PET_BUBBLE_THEME_MAP
} from './pet-accessories.js';

const PET_ICONS = {
  spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>',
  sakura: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.5 5.5 6 10 6 14a6 6 0 0 0 12 0c0-4-2.5-8.5-6-12zm0 4.2l1.6 2.1L12 6.8l-1.6 1.5L12 6.2z"/></svg>',
  coin: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="9.5"/><rect x="10.6" y="7" width="2.8" height="10" rx="1.2" fill="#FFFBEB"/></svg>',
  bubble: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  popout: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
  close: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
};

const FILE_ANCHOR_RE = /@[a-zA-Z0-9_.\-\/]+|(?:[a-zA-Z0-9_\-]+\/)+[a-zA-Z0-9_.\-]+|\b[a-zA-Z0-9_\-]+\.(?:js|mjs|cjs|ts|tsx|jsx|py|go|rs|java|cpp|c|h|cs|php|rb|css|scss|html|json|md|sql|yaml|yml|vue|svelte)\b|`[^`]+`/;
const BROAD_SCOPE_RE = /(?<![\p{L}\p{N}_])(?:toàn bộ|tất cả các file|cả dự án|cả repo|hết lỗi|tất cả lỗi|làm lại từ đầu|viết lại toàn bộ|entire codebase|whole project|all files|every file|fix all|refactor everything|rewrite everything|audit everything)(?![\p{L}\p{N}_])/iu;
const SUBAGENT_TRIGGER_RE = /(?<![\p{L}\p{N}_])(?:từng trang|mỗi trang|mở trình duyệt kiểm tra|spawn|subagent|nhiều agent|check all pages|verify every page|audit every|each page separately|run browser on)(?![\p{L}\p{N}_])/iu;
const OUTPUT_GUARD_RE = /(?<![\p{L}\p{N}_])(?:ngắn gọn|không giải thích|chỉ trả về|chỉ sửa code|không lặp lại|diff|concise|brief|code only|no explanation|patch only|only output|tối đa \d+ dòng|<=\s*\d+)(?![\p{L}\p{N}_])/iu;
const HEAVY_MODEL_RE = /(carbon|argon|opus)/i;

function fmtCompactMoney(usd, vndRate, currency) {
  const u = Number(usd) || 0;
  if (currency === 'VND') {
    const v = Math.round(u * (vndRate || 26075));
    if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M₫`;
    if (v >= 1e3) return `${Math.round(v / 1e3)}K₫`;
    return `${v}₫`;
  }
  return u >= 10 ? `$${u.toFixed(1)}` : `$${u.toFixed(2)}`;
}

function evaluateLocalDraftHint(text, modelId, lang) {
  const s = String(text || '').trim();
  const isVi = lang !== 'en';
  if (s.length < 10) return null;

  const words = s.split(/\s+/).length;
  if (BROAD_SCOPE_RE.test(s)) {
    return {
      isLiveDraft: true,
      bubbleKind: 'jagged',
      topFindingId: 'broad_scope',
      burnLevel: 'high',
      tipVi: 'KHOAN! Gõ "toàn bộ / fix hết" dễ đốt token gấp 3-4 lần! Chỉ định 1-2 file cụ thể thôi!',
      tipEn: 'WAIT! "Entire codebase / fix all" burns 3-4x tokens! Pin 1-2 target files!'
    };
  }
  if (SUBAGENT_TRIGGER_RE.test(s)) {
    return {
      isLiveDraft: true,
      bubbleKind: 'jagged',
      topFindingId: 'subagent_cold_start',
      burnLevel: 'high',
      tipVi: 'Đừng tách nhiều subagent lẻ! Gom chung vào 1 lượt để tái sử dụng prompt cache!',
      tipEn: 'Batch into one pass instead of separate subagents to preserve prompt cache!'
    };
  }
  if (modelId && HEAVY_MODEL_RE.test(modelId) && words < 45) {
    return {
      isLiveDraft: true,
      bubbleKind: 'jagged',
      topFindingId: 'heavy_model_overkill',
      burnLevel: 'high',
      tipVi: `Đang chọn ${modelId.toUpperCase()} cho tác vụ ngắn — hạ sang Hydrogen tiết kiệm ~62% chi phí!`,
      tipEn: `Using ${modelId.toUpperCase()} for a short task — switch to Hydrogen to save ~62%!`
    };
  }
  if (words >= 6 && !FILE_ANCHOR_RE.test(s)) {
    return {
      isLiveDraft: true,
      bubbleKind: 'oval',
      topFindingId: 'missing_file_anchor',
      burnLevel: 'medium',
      tipVi: 'Thiếu @tên_file đích — gắn đường dẫn file giúp giảm đáng kể số lượt agent đọc dò!',
      tipEn: 'Attach @filename so the agent skips repo-wide search turns!'
    };
  }
  if (words >= 6 && !OUTPUT_GUARD_RE.test(s)) {
    return {
      isLiveDraft: true,
      bubbleKind: 'oval',
      topFindingId: 'unbounded_output',
      burnLevel: 'medium',
      tipVi: 'Thêm "sửa trực tiếp, tóm tắt <= 3 dòng" vào cuối để tiết kiệm output token đắt đỏ!',
      tipEn: 'Add "apply edits directly, summarize <= 3 lines" to cut output tokens!'
    };
  }
  return {
    isLiveDraft: true,
    bubbleKind: 'oval',
    topFindingId: null,
    burnLevel: 'low',
    tipVi: isVi ? 'Prompt gọn chuẩn! Đã có file đích + giới hạn đầu ra rõ ràng.' : 'Clean prompt! Clear file target and output cap.',
    tipEn: 'Clean prompt! Clear file target and output cap.'
  };
}

export function buildMangaBubbleSvg(style, wRaw, hRaw, themeObj) {
  const w = Math.max(164, Math.round(wRaw || 218));
  const h = Math.max(46, Math.round(hRaw || 64));
  const tailH = 11.5;
  const tailY = h + tailH;
  const cx = Number((w * 0.5).toFixed(1));
  const th = themeObj || PET_BUBBLE_THEME_MAP['manga-classic'];
  const fillCol = style === 'burst' ? (th.burstFill || th.fill) : th.fill;
  const strokeCol = style === 'jagged' ? '#BE123C' : th.stroke;
  const sw = style === 'jagged' ? 2.5 : 2.3;
  const pad = 8;
  const vbX = -pad;
  const vbY = -pad;
  const vbW = w + pad * 2;
  const vbH = Math.ceil(tailY + 12 + pad);

  if (style === 'thought') {
    const x0 = 6, y0 = 6, x1 = w - 6, y1 = h - 6;
    const d = [
      `M ${x0 + 12} ${y0}`,
      `Q ${(w * 0.30).toFixed(1)} -5 ${(w * 0.44).toFixed(1)} ${y0}`,
      `Q ${(w * 0.56).toFixed(1)} -5.5 ${(w * 0.70).toFixed(1)} ${y0}`,
      `Q ${(w * 0.84).toFixed(1)} -4 ${x1 - 8} ${y0 + 2}`,
      `Q ${w + 5} ${(h * 0.26).toFixed(1)} ${x1} ${(h * 0.50).toFixed(1)}`,
      `Q ${w + 5} ${(h * 0.76).toFixed(1)} ${x1 - 8} ${y1 - 2}`,
      `Q ${(w * 0.82).toFixed(1)} ${h + 4.5} ${(w * 0.68).toFixed(1)} ${y1}`,
      `Q ${(w * 0.50).toFixed(1)} ${h + 5.5} ${(w * 0.34).toFixed(1)} ${y1}`,
      `Q ${(w * 0.18).toFixed(1)} ${h + 4.5} ${x0 + 8} ${y1 - 2}`,
      `Q -5 ${(h * 0.76).toFixed(1)} ${x0} ${(h * 0.50).toFixed(1)}`,
      `Q -5 ${(h * 0.26).toFixed(1)} ${x0 + 12} ${y0} Z`
    ].join(' ');
    return `
      <svg class="pet-bubble-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}" style="left:${-pad}px;top:${-pad}px;width:${vbW}px;height:${vbH}px;" aria-hidden="true">
        <path d="${d}" fill="rgba(17,24,39,0.22)" transform="translate(2.4, 3.2)"/>
        <path d="${d}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${sw}" stroke-linejoin="round"/>
        <circle cx="${cx + 3}" cy="${h + 7.5}" r="4.8" fill="${fillCol}" stroke="${strokeCol}" stroke-width="2.1"/>
        <circle cx="${cx - 4}" cy="${h + 16}" r="3.1" fill="${fillCol}" stroke="${strokeCol}" stroke-width="2"/>
      </svg>
    `;
  }

  if (style === 'jagged') {
    const ix0 = 7, iy0 = 7, ix1 = w - 7, iy1 = h - 7;
    const pts = [
      [ix0, iy0],
      [w * 0.18, 0.5],
      [w * 0.30, iy0],
      [w * 0.44, 0],
      [w * 0.56, iy0],
      [w * 0.70, 0],
      [w * 0.82, iy0],
      [w - 2, 1.5],
      [ix1, h * 0.28],
      [w + 4.5, h * 0.50],
      [ix1, h * 0.72],
      [w - 2, h - 1.5],
      [w * 0.78, iy1],
      [w * 0.66, h + 2],
      [cx + 9, iy1],
      [cx - 3, tailY + 2],
      [cx - 7, iy1],
      [w * 0.34, h + 2],
      [w * 0.22, iy1],
      [2, h - 1.5],
      [ix0, h * 0.72],
      [-4.5, h * 0.50],
      [ix0, h * 0.28],
      [2, 1.5]
    ];
    const d = pts.map(([px, py], i) => `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`).join(' ') + ' Z';
    return `
      <svg class="pet-bubble-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}" style="left:${-pad}px;top:${-pad}px;width:${vbW}px;height:${vbH}px;" aria-hidden="true">
        <path d="${d}" fill="rgba(190,18,60,0.24)" transform="translate(2.4, 3.2)"/>
        <path d="${d}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${sw}" stroke-linejoin="round"/>
      </svg>
    `;
  }

  if (style === 'burst') {
    const x0 = 6, y0 = 6, x1 = w - 6, y1 = h - 6;
    const d = [
      `M ${x0 + 10} ${y0}`,
      `Q ${(w * 0.28).toFixed(1)} -3.5 ${(w * 0.40).toFixed(1)} ${y0}`,
      `Q ${(w * 0.50).toFixed(1)} -4.5 ${(w * 0.60).toFixed(1)} ${y0}`,
      `Q ${(w * 0.72).toFixed(1)} -3.5 ${x1 - 10} ${y0}`,
      `Q ${x1 + 5} ${y0} ${x1} ${y0 + 14}`,
      `Q ${w + 4.5} ${(h * 0.50).toFixed(1)} ${x1} ${y1 - 14}`,
      `Q ${x1 + 5} ${y1} ${x1 - 10} ${y1}`,
      `Q ${(w * 0.72).toFixed(1)} ${h + 3} ${cx + 9} ${y1}`,
      `Q ${cx + 4} ${h + 5} ${cx - 3.5} ${tailY}`,
      `Q ${cx - 2} ${h + 4} ${cx - 7.5} ${y1}`,
      `Q ${(w * 0.28).toFixed(1)} ${h + 3} ${x0 + 10} ${y1}`,
      `Q ${x0 - 5} ${y1} ${x0} ${y1 - 14}`,
      `Q -4.5 ${(h * 0.50).toFixed(1)} ${x0} ${y0 + 14}`,
      `Q ${x0 - 5} ${y0} ${x0 + 10} ${y0} Z`
    ].join(' ');
    return `
      <svg class="pet-bubble-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}" style="left:${-pad}px;top:${-pad}px;width:${vbW}px;height:${vbH}px;" aria-hidden="true">
        <path d="${d}" fill="rgba(17,24,39,0.22)" transform="translate(2.4, 3.2)"/>
        <path d="${d}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${sw}" stroke-linejoin="round"/>
      </svg>
    `;
  }

  // Classic hand-inked Manga Rounded Speech Balloon + Curved Hook Tail
  const r = Math.min(23, Math.round(Math.min(w * 0.26, h * 0.46)));
  const d = [
    `M ${r + 2} 2`,
    `L ${w - r - 2} 2`,
    `Q ${w - 2} 2 ${w - 2} ${r + 2}`,
    `L ${w - 2} ${h - r - 2}`,
    `Q ${w - 2} ${h - 2} ${w - r - 2} ${h - 2}`,
    `L ${cx + 9.5} ${h - 2}`,
    `Q ${cx + 4.5} ${h + 6} ${cx - 4} ${tailY}`,
    `Q ${cx - 2} ${h + 4.5} ${cx - 7.5} ${h - 2}`,
    `L ${r + 2} ${h - 2}`,
    `Q 2 ${h - 2} 2 ${h - r - 2}`,
    `L 2 ${r + 2}`,
    `Q 2 2 ${r + 2} 2 Z`
  ].join(' ');
  return `
    <svg class="pet-bubble-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}" style="left:${-pad}px;top:${-pad}px;width:${vbW}px;height:${vbH}px;" aria-hidden="true">
      <path d="${d}" fill="rgba(17,24,39,0.22)" transform="translate(2.4, 3.2)"/>
      <path d="${d}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${sw}" stroke-linejoin="round"/>
    </svg>
  `;
}

export function createPetCompanion({
  onPat,
  onToggleEnabled,
  onToggleBubble,
  onStartOverlay,
  onOpenSettings,
  onConfigChange
}) {
  const host = document.getElementById('pet-root');
  if (!host) {
    return { update() {}, notifyTyping() {}, previewPose() {}, destroy() {} };
  }

  let cfg = {
    enabled: true,
    skin: DEFAULT_PET_ID,
    accessory: 'none',
    accOffsetX: 0,
    accOffsetY: 0,
    accScale: 1.0,
    fxStyle: 'bolts',
    bubbleTheme: 'manga-classic',
    auraStyle: 'soft',
    customName: '',
    customCatchphrase: '',
    scale: 1.0,
    showBubble: true,
    roamEnabled: true,
    affinity: 0,
    patCount: 0
  };
  let customMap = {};
  let live = {
    state: 'idle',
    modelLabel: null,
    lastTool: null,
    todayCostUsd: 0,
    quota5hPct: null,
    quota7dPct: null,
    errorSnippet: null,
    promptPeek: null
  };
  let lang = 'vi';
  let currency = 'VND';
  let vndRate = 26075;

  // Deterministic FSM state — zero random chatter, strictly driven by hooks & user interaction!
  let manualPose = null;
  let manualTimer = null;
  let clickPose = null; // 'happy' | 'shy' | 'butt'
  let clickCount = 0;
  let recentPokeTimes = [];
  let patTimer = null;
  let typingOverride = false;
  let typingTimer = null;
  let typingPeekTimer = null;
  let typingHint = null;
  let peekOverride = false;
  let peekTimer = null;
  let peekCooldownUntil = 0;
  let buttOverride = false;
  let buttTimer = null;
  let nextButtAt = Date.now() + 150_000; // Calm: at most once every 2.5-3 minutes of pure idle
  let customTrigger = null;
  let triggerTimer = null;
  let dialogueSeed = 0;

  let hovered = false;
  let dragging = false;
  let walkDir = -1;
  let walkFrame = 0;
  let lastStepMs = 0;
  let lastFrameMs = 0;
  let rafId = null;

  let pos = { right: 20, bottom: 16 };
  try {
    const raw = localStorage.getItem('ag-token-cost-pet-pos');
    if (raw) {
      const p = JSON.parse(raw);
      if (Number.isFinite(p?.right) && Number.isFinite(p?.bottom)) pos = p;
    }
  } catch {}

  const wrap = document.createElement('div');
  wrap.className = 'pet-stage';
  wrap.dataset.dir = walkDir < 0 ? 'left' : 'right';
  wrap.dataset.state = 'idle';
  wrap.dataset.pose = 'idle';
  wrap.innerHTML = `
    <div class="pet-bubble" id="pet-bubble" data-bubble-style="oval">
      <div class="pet-bubble-bg" id="pet-bubble-bg"></div>
      <div class="pet-bubble-inner">
        <div class="pet-bubble-msg" id="pet-msg"></div>
      </div>
    </div>
    <div class="pet-avatar-shell" id="pet-avatar" title="Bấm để tương tác · Kéo để di chuyển">
      <div class="pet-aura" id="pet-aura" data-aura="soft"></div>
      <div class="pet-flip" id="pet-flip">
        <div class="pet-sprite chibi-sheet" id="pet-sprite"></div>
        <img class="pet-acc-img hidden" id="pet-acc" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="" draggable="false"/>
      </div>
      <div class="pet-fx" id="pet-fx"></div>
    </div>
    <div class="pet-dock" id="pet-dock">
      <button type="button" class="pet-mini-btn" id="pet-btn-bubble" title="Bật/tắt HUD thoại">${PET_ICONS.bubble}</button>
      <button type="button" class="pet-mini-btn accent" id="pet-btn-overlay" title="Chạy khắp cửa sổ Antigravity">${PET_ICONS.popout}</button>
      <button type="button" class="pet-mini-btn" id="pet-btn-hide" title="Ẩn bot chibi">${PET_ICONS.close}</button>
    </div>
  `;
  host.innerHTML = '';
  host.appendChild(wrap);

  const elBubble = wrap.querySelector('#pet-bubble');
  const elBubbleBg = wrap.querySelector('#pet-bubble-bg');
  const elMsg = wrap.querySelector('#pet-msg');
  const elAura = wrap.querySelector('#pet-aura');
  const elAvatar = wrap.querySelector('#pet-avatar');
  const elSprite = wrap.querySelector('#pet-sprite');
  const elAcc = wrap.querySelector('#pet-acc');
  const elFx = wrap.querySelector('#pet-fx');

  let lastBubbleRenderKey = '';
  let lastSpriteRenderKey = '';
  let lastAccRenderKey = '';
  let lastBubbleContentKey = '';

  function activeBotId() {
    if (PET_ROSTER_MAP[cfg.skin]) return cfg.skin;
    if (cfg.skin && customMap[cfg.skin]?.sheetDataUrl) return cfg.skin;
    return DEFAULT_PET_ID;
  }

  function resolveCrownSocket(botId, pose) {
    const customSock = customMap[botId]?.sockets?.[pose] || customMap[botId]?.sockets?.idle;
    if (Array.isArray(customSock) && customSock.length >= 2) return customSock;
    const builtIn = BOT_CROWN_SOCKETS[botId]?.[pose] || BOT_CROWN_SOCKETS[DEFAULT_PET_ID]?.[pose];
    return builtIn || [0.5, 0.06];
  }

  function isErrorAlertLive() {
    return live?.state === 'alert';
  }

  function isActiveQuotaLow30() {
    if (live?.quotaSource === 'unavailable') return false;
    if (typeof live?.quotaLow30 === 'boolean') return live.quotaLow30;
    const rems = [];
    if (live?.quota5hPct != null && Number.isFinite(Number(live.quota5hPct))) {
      rems.push(Math.max(0, 100 - Number(live.quota5hPct)));
    }
    if (live?.quota7dPct != null && Number.isFinite(Number(live.quota7dPct))) {
      rems.push(Math.max(0, 100 - Number(live.quota7dPct)));
    }
    return rems.length > 0 && Math.min(...rems) <= 30;
  }

  function resolvePoseAndStatus() {
    const liveSt = live?.state || 'idle';
    if (manualPose) {
      return { pose: manualPose, status: manualPose === 'walk1' || manualPose === 'walk2' ? 'working' : manualPose };
    }
    // 1. Direct user click / poke combo
    if (clickPose) {
      return { pose: clickPose, status: clickPose === 'butt' ? 'idle' : 'happy' };
    }
    // 2. AI executing tools: run (walk1/walk2) when roamEnabled & not hovered; stand at desk ('working') when hovered or roam off!
    if (liveSt === 'working') {
      const shouldRun = cfg.roamEnabled !== false && !hovered;
      return { pose: shouldRun ? (walkFrame === 0 ? 'walk1' : 'walk2') : 'working', status: 'working' };
    }
    // 3. AI reasoning (PreInvocation)
    if (liveSt === 'thinking') {
      return { pose: 'thinking', status: 'thinking' };
    }
    // 4. Turn just completed cleanly (Stop: NO_TOOL_CALL -> 4.2s celebration)
    if (liveSt === 'happy') {
      return { pose: 'happy', status: 'happy' };
    }
    // 5. User typing in Prompt Optimizer
    if (typingOverride) {
      return { pose: 'typing', status: 'working' };
    }
    if (peekOverride) {
      return { pose: 'peek', status: 'idle' };
    }
    // 6. Active turn error OR verified live quota <= 30%
    if (isErrorAlertLive() || isActiveQuotaLow30()) {
      return { pose: 'alert', status: 'alert' };
    }
    // 7. Quiet >= 5 minutes
    if (liveSt === 'sleep') {
      return { pose: 'sleep', status: 'sleep' };
    }
    // 8. Rare stretch butt-wiggle during long idle
    if (buttOverride) {
      return { pose: 'butt', status: 'idle' };
    }
    return { pose: 'idle', status: 'idle' };
  }

  function clampPos() {
    const w = 248;
    const h = Math.max(168, wrap.offsetHeight || 190);
    const maxR = Math.max(12, window.innerWidth - w - 12);
    const maxB = Math.max(12, window.innerHeight - h - 12);
    pos.right = Math.max(12, Math.min(maxR, pos.right));
    pos.bottom = Math.max(12, Math.min(maxB, pos.bottom));
    wrap.style.right = `${Math.round(pos.right)}px`;
    wrap.style.bottom = `${Math.round(pos.bottom)}px`;
  }

  function spawnParticles(overrideStyle = null) {
    const fxId = overrideStyle || cfg.fxStyle || 'hearts';
    const count = 5;
    const iconSvg =
      fxId === 'stars' ? PET_ICONS.spark
        : fxId === 'bolts' ? PET_ICONS.bolt
        : fxId === 'sakura' ? PET_ICONS.sakura
        : fxId === 'coins' ? PET_ICONS.coin
        : PET_ICONS.heart;

    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = `pet-particle fx-${fxId}`;
      p.innerHTML = iconSvg;
      const dx = (Math.random() - 0.5) * 80;
      const dy = -42 - Math.random() * 46;
      p.style.setProperty('--dx', `${dx.toFixed(0)}px`);
      p.style.setProperty('--dy', `${dy.toFixed(0)}px`);
      p.style.left = `${44 + (Math.random() - 0.5) * 28}%`;
      p.style.top = `${26 + (Math.random() - 0.5) * 16}%`;
      p.style.animationDelay = `${i * 55}ms`;
      elFx.appendChild(p);
      setTimeout(() => p.remove(), 950);
    }
  }

  function updateBubbleGeometry(style) {
    if (!elBubbleBg) return;
    const w = elBubble.offsetWidth || 216;
    const h = elBubble.offsetHeight || 70;
    const th = PET_BUBBLE_THEME_MAP[cfg.bubbleTheme] || PET_BUBBLE_THEME_MAP['manga-classic'];
    const key = `${style}:${th.id}:${w}x${h}`;
    if (key === lastBubbleRenderKey) return;
    lastBubbleRenderKey = key;
    elBubbleBg.innerHTML = buildMangaBubbleSvg(style, w, h, th);
  }

  function paint() {
    if (!cfg.enabled) {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');

    const { pose, status } = resolvePoseAndStatus();
    const botId = activeBotId();
    const customChar = customMap[botId] || null;
    const charMeta = customChar || PET_ROSTER_MAP[botId] || PET_ROSTER[0];
    const idx = Math.max(0, PET_STATES.indexOf(pose));
    const scale = Math.max(0.6, Math.min(1.6, Number(cfg.scale) || 1));
    const px = Math.round(138 * scale);

    if (wrap.dataset.state !== status) wrap.dataset.state = status;
    if (wrap.dataset.pose !== pose) wrap.dataset.pose = pose;
    const dirStr = walkDir < 0 ? 'left' : 'right';
    if (wrap.dataset.dir !== dirStr) wrap.dataset.dir = dirStr;
    if (wrap.dataset.bot !== botId) wrap.dataset.bot = botId;
    if (elAura) {
      const auraMode = cfg.auraStyle || 'soft';
      if (elAura.dataset.aura !== auraMode) elAura.dataset.aura = auraMode;
    }
    if (elAvatar.style.width !== `${px}px`) {
      elAvatar.style.width = `${px}px`;
      elAvatar.style.height = `${px}px`;
    }

    const sheetUrl = customChar?.sheetDataUrl || PET_SHEETS[botId] || PET_SHEETS[DEFAULT_PET_ID];
    const spriteKey = `${botId}:${pose}:${px}:${sheetUrl.length}`;
    if (spriteKey !== lastSpriteRenderKey) {
      lastSpriteRenderKey = spriteKey;
      elSprite.className = 'pet-sprite chibi-sheet';
      elSprite.style.backgroundImage = `url("${sheetUrl}")`;
      elSprite.style.backgroundSize = `${PET_STATES.length * 100}% 100%`;
      elSprite.style.backgroundPosition = `${(idx / (PET_STATES.length - 1)) * 100}% 0%`;
    }

    // Render Socket-Rigged Head/Companion Accessory on exact measured (crownX, crownY)
    const accId = cfg.accessory || 'none';
    const accMeta = PET_ACCESSORY_MAP[accId];
    const accImgUrl = ACCESSORY_IMAGES[accId];
    const hasAcc = Boolean(accMeta && accId !== 'none' && accImgUrl);
    if (wrap.dataset.hasAcc !== (hasAcc ? '1' : '0')) {
      wrap.dataset.hasAcc = hasAcc ? '1' : '0';
    }
    const userOffX = Number(cfg.accOffsetX) || 0;
    const userOffY = Number(cfg.accOffsetY) || 0;
    const userAccScale = Math.max(0.6, Math.min(1.5, Number(cfg.accScale) || 1));
    const accKey = `${botId}:${pose}:${px}:${accId}:${userOffX}:${userOffY}:${userAccScale}`;
    if (elAcc && accKey !== lastAccRenderKey) {
      lastAccRenderKey = accKey;
      if (!accMeta || accId === 'none' || !accImgUrl) {
        elAcc.classList.add('hidden');
      } else {
        const [sockX, sockY] = resolveCrownSocket(botId, pose);
        const accPx = Math.max(22, Math.round(px * accMeta.sizeRatio * userAccScale));
        const cxPx = Math.round((sockX + (accMeta.offsetXRatio || 0) + userOffX) * px - accPx * 0.5);
        const cyPx = Math.round((sockY + (accMeta.seatRatio || 0) + userOffY) * px - accPx * 0.55);
        const tilt = POSE_TILT_DEG[pose] || 0;
        if (elAcc.getAttribute('src') !== accImgUrl) elAcc.setAttribute('src', accImgUrl);
        elAcc.style.width = `${accPx}px`;
        elAcc.style.height = `${accPx}px`;
        elAcc.style.left = `${cxPx}px`;
        elAcc.style.top = `${cyPx}px`;
        elAcc.style.setProperty('--acc-tilt', `${tilt}deg`);
        elAcc.classList.toggle('floating', (accMeta.floatAmp || 0) > 0);
        elAcc.classList.toggle('behind', Boolean(accMeta.behind));
        elAcc.classList.remove('hidden');
        if (elBubble) elBubble.style.marginBottom = cyPx < 4 ? `${Math.max(10, Math.round(8 - cyPx))}px` : '';
      }
    }

    const effectiveLive = typingHint
      ? { ...live, promptPeek: { ...(live.promptPeek || {}), ...typingHint, hasPrompt: true } }
      : live;

    const charOverride = {
      name: cfg.customName || customChar?.name || '',
      catchphrase: cfg.customCatchphrase || customChar?.catchphrase || ''
    };

    let dlg;
    if (manualPose && customTrigger === 'preview') {
      dlg = getPetDialogue({
        botId,
        pose,
        live: effectiveLive,
        lang,
        isTyping: pose === 'typing',
        customTrigger: pose === 'happy' ? 'click_happy' : pose === 'shy' ? 'click_shy' : null,
        charOverride,
        seed: dialogueSeed
      });
    } else {
      dlg = getPetDialogue({
        botId,
        pose,
        live: effectiveLive,
        lang,
        isTyping: typingOverride,
        customTrigger,
        charOverride,
        seed: dialogueSeed
      });
    }

    const bStyle = dlg?.bubbleStyle || 'oval';
    const bTheme = PET_BUBBLE_THEME_MAP[cfg.bubbleTheme] || PET_BUBBLE_THEME_MAP['manga-classic'];
    const msgText = dlg?.text || '';

    const showBub =
      cfg.showBubble ||
      Boolean(customTrigger) ||
      Boolean(clickPose) ||
      typingOverride ||
      peekOverride ||
      live.state === 'happy' ||
      bStyle === 'jagged' ||
      pose === 'alert';

    const contentKey = `${bStyle}|${bTheme.id}|${msgText}|${showBub ? 1 : 0}`;
    if (contentKey !== lastBubbleContentKey) {
      lastBubbleContentKey = contentKey;
      elBubble.dataset.bubbleStyle = bStyle;
      elBubble.dataset.bubbleTheme = bTheme.id;
      elMsg.style.color = bTheme.text;
      elMsg.textContent = msgText;
      elBubble.classList.toggle('visible', showBub);
      wrap.querySelector('#pet-btn-bubble')?.classList.toggle('active', cfg.showBubble !== false);
      updateBubbleGeometry(bStyle);
      if (showBub && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => updateBubbleGeometry(bStyle));
      }
    }
    clampPos();
  }

  function schedulePeek(durationMs = 3600) {
    peekOverride = true;
    peekCooldownUntil = Date.now() + 12_000;
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => {
      peekOverride = false;
      typingHint = null;
      paint();
    }, durationMs);
  }

  function triggerButtWiggle(durationMs = 2800) {
    buttOverride = true;
    clearTimeout(buttTimer);
    buttTimer = setTimeout(() => {
      buttOverride = false;
      paint();
    }, durationMs);
  }

  function tickRoam(nowMs) {
    rafId = requestAnimationFrame(tickRoam);
    if (!lastFrameMs) lastFrameMs = nowMs;
    const dt = Math.min(0.1, Math.max(0, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    if (!cfg.enabled || dragging) return;

    const nowWall = Date.now();
    const liveSt = live?.state || 'idle';
    const userInteracting = Boolean(manualPose) || Boolean(clickPose) || typingOverride || peekOverride;

    if (!userInteracting && liveSt === 'working') {
      if (buttOverride) {
        buttOverride = false;
        clearTimeout(buttTimer);
      }
      if (!hovered && cfg.roamEnabled !== false) {
        const w = 248;
        const maxR = Math.max(12, window.innerWidth - w - 12);
        const speedPx = 68;
        pos.right -= walkDir * speedPx * dt;

        let dirFlipped = false;
        if (pos.right <= 12) {
          pos.right = 12;
          if (walkDir > 0) { walkDir = -1; dirFlipped = true; }
        } else if (pos.right >= maxR) {
          pos.right = maxR;
          if (walkDir < 0) { walkDir = 1; dirFlipped = true; }
        }
        wrap.style.right = `${Math.round(pos.right)}px`;
        if (dirFlipped) wrap.dataset.dir = walkDir < 0 ? 'left' : 'right';

        if (nowMs - lastStepMs >= 165) {
          lastStepMs = nowMs;
          walkFrame = walkFrame === 0 ? 1 : 0;
          const nextPose = walkFrame === 0 ? 'walk1' : 'walk2';
          wrap.dataset.pose = nextPose;
          const idx = PET_STATES.indexOf(nextPose);
          const curBot = activeBotId();
          const curPx = Math.round(138 * Math.max(0.6, Math.min(1.6, Number(cfg.scale) || 1)));
          if (idx >= 0) {
            elSprite.style.backgroundPosition = `${(idx / (PET_STATES.length - 1)) * 100}% 0%`;
            lastSpriteRenderKey = `${curBot}:${nextPose}:${curPx}`;
          }
          const curAccId = cfg.accessory || 'none';
          const curAccMeta = PET_ACCESSORY_MAP[curAccId];
          if (elAcc && curAccId !== 'none' && curAccMeta) {
            const [sx, sy] = resolveCrownSocket(curBot, nextPose);
            const accPx = Math.max(22, Math.round(curPx * curAccMeta.sizeRatio));
            elAcc.style.left = `${Math.round((sx + (curAccMeta.offsetXRatio || 0)) * curPx - accPx * 0.5)}px`;
            elAcc.style.top = `${Math.round((sy + (curAccMeta.seatRatio || 0)) * curPx - accPx * 0.92)}px`;
            elAcc.style.setProperty('--acc-tilt', `${POSE_TILT_DEG[nextPose] || 0}deg`);
            lastAccRenderKey = `${curBot}:${nextPose}:${curPx}:${curAccId}`;
          }
        }
      }
      return;
    }

    if (hovered || userInteracting || liveSt !== 'idle' || isErrorAlertLive() || isActiveQuotaLow30()) {
      return;
    }

    // Calm idle: subtle stretch only once every 2.5 - 3 minutes of pure quiet idle
    if (!buttOverride && nowWall >= nextButtAt) {
      nextButtAt = nowWall + 150_000 + Math.floor(Math.random() * 30_000);
      triggerButtWiggle(2800);
      paint();
    }
  }
  rafId = requestAnimationFrame(tickRoam);

  wrap.addEventListener('pointerenter', () => {
    hovered = true;
    if (live?.state === 'working') paint();
  });
  wrap.addEventListener('pointerleave', () => {
    hovered = false;
    if (live?.state === 'working') paint();
  });

  let moved = false;
  let startX = 0;
  let startY = 0;
  let startR = 0;
  let startB = 0;

  elAvatar.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    startR = pos.right;
    startB = pos.bottom;
    elAvatar.setPointerCapture(e.pointerId);
    wrap.classList.add('dragging');
  });

  elAvatar.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!moved && Math.hypot(dx, dy) >= 5) moved = true;
    if (moved) {
      pos.right = startR - dx;
      pos.bottom = startB - dy;
      clampPos();
    }
  });

  const finishPointer = (e) => {
    if (!dragging) return;
    dragging = false;
    wrap.classList.remove('dragging');
    try { elAvatar.releasePointerCapture(e.pointerId); } catch {}
    if (moved) {
      try { localStorage.setItem('ag-token-cost-pet-pos', JSON.stringify(pos)); } catch {}
    } else {
      const now = Date.now();
      recentPokeTimes = recentPokeTimes.filter((t) => now - t <= 2200);
      recentPokeTimes.push(now);
      clickCount++;

      let nextClickPose;
      let nextTrig;
      if (recentPokeTimes.length >= 3) {
        recentPokeTimes = [];
        nextClickPose = 'butt';
        nextTrig = 'poke_butt';
      } else {
        nextClickPose = clickCount % 2 === 1 ? 'happy' : 'shy';
        nextTrig = nextClickPose === 'happy' ? 'click_happy' : 'click_shy';
      }

      manualPose = null;
      clickPose = nextClickPose;
      buttOverride = false;
      customTrigger = nextTrig;
      dialogueSeed++;
      clearTimeout(manualTimer);
      clearTimeout(patTimer);
      clearTimeout(triggerTimer);
      clearTimeout(buttTimer);
      patTimer = setTimeout(() => {
        clickPose = null;
        if (customTrigger === 'click_happy' || customTrigger === 'click_shy' || customTrigger === 'poke_butt') {
          customTrigger = null;
        }
        paint();
      }, 3000);
      spawnParticles(nextClickPose === 'butt' ? 'stars' : null);
      paint();
      if (onPat) onPat();
    }
  };
  elAvatar.addEventListener('pointerup', finishPointer);
  elAvatar.addEventListener('pointercancel', finishPointer);

  wrap.querySelector('#pet-btn-bubble')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (onToggleBubble) onToggleBubble();
    else if (onConfigChange) onConfigChange({ showBubble: !cfg.showBubble });
  });

  wrap.querySelector('#pet-btn-overlay')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (onStartOverlay) onStartOverlay();
  });

  wrap.querySelector('#pet-btn-hide')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (onToggleEnabled) onToggleEnabled(false);
    else if (onConfigChange) onConfigChange({ enabled: false });
  });

  elBubble.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!cfg.enabled) return;
    dialogueSeed += 1;
    paint();
  });

  const onResize = () => {
    clampPos();
    lastBubbleRenderKey = '';
    updateBubbleGeometry(elBubble.dataset.bubbleStyle || 'oval');
  };
  window.addEventListener('resize', onResize);

  return {
    previewPose(poseName, durationMs = 5000) {
      if (!cfg.enabled || !PET_STATES.includes(poseName)) return;
      manualPose = poseName;
      customTrigger = 'preview';
      clickPose = null;
      typingOverride = false;
      peekOverride = false;
      buttOverride = false;
      dialogueSeed++;
      lastSpriteRenderKey = '';
      lastBubbleContentKey = '';
      clearTimeout(manualTimer);
      clearTimeout(patTimer);
      clearTimeout(triggerTimer);
      clearTimeout(buttTimer);
      if (poseName === 'happy' || poseName === 'shy') spawnParticles(null);
      else if (poseName === 'butt') spawnParticles('stars');
      manualTimer = setTimeout(() => {
        manualPose = null;
        if (customTrigger === 'preview') customTrigger = null;
        paint();
      }, durationMs);
      paint();
    },

    notifyTyping({ text = '', modelId = null } = {}) {
      if (!cfg.enabled) return;
      if (live?.state === 'working' || live?.state === 'thinking') return;
      manualPose = null;
      buttOverride = false;
      const wasTyping = typingOverride;
      typingOverride = true;
      customTrigger = null;
      if (!wasTyping) dialogueSeed++;
      clearTimeout(manualTimer);
      clearTimeout(typingTimer);
      clearTimeout(typingPeekTimer);
      clearTimeout(buttTimer);

      const hint = evaluateLocalDraftHint(text, modelId, lang);
      typingHint = hint;

      typingPeekTimer = setTimeout(() => {
        typingOverride = false;
        if (hint || Date.now() >= peekCooldownUntil) {
          customTrigger = hint ? 'typing_hint' : null;
          schedulePeek(3600);
          clearTimeout(triggerTimer);
          triggerTimer = setTimeout(() => { customTrigger = null; paint(); }, 3600);
        }
        paint();
      }, 1100);

      typingTimer = setTimeout(() => {
        typingOverride = false;
        paint();
      }, 1600);

      paint();
    },

    update(opts = {}) {
      if (opts.customChibis && Array.isArray(opts.customChibis)) {
        const nextMap = {};
        for (const item of opts.customChibis) {
          if (item && item.id) {
            nextMap[item.id] = { ...(customMap[item.id] || {}), ...item };
          }
        }
        customMap = nextMap;
      }
      if (opts.pet) cfg = { ...cfg, ...opts.pet };
      if (opts.live) {
        const prevState = live.state;
        live = { ...live, ...opts.live };
        if (live.state !== prevState) {
          if (live.state === 'thinking' || live.state === 'working') {
            typingOverride = false;
            peekOverride = false;
            buttOverride = false;
            clearTimeout(typingTimer);
            clearTimeout(typingPeekTimer);
            clearTimeout(peekTimer);
            clearTimeout(buttTimer);
          } else if (live.state === 'happy') {
            spawnParticles(null);
          }
          dialogueSeed++;
        }
      }
      if (opts.lang) lang = opts.lang;
      if (opts.currency) currency = opts.currency;
      if (opts.vndRate) vndRate = opts.vndRate;
      if (opts.capabilities && typeof opts.capabilities === 'object') {
        const ovBtn = wrap.querySelector('#pet-btn-overlay');
        if (ovBtn) {
          ovBtn.style.display = opts.capabilities.windowOverlaySupported === false ? 'none' : '';
        }
      }
      paint();
    },

    destroy() {
      if (rafId != null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      clearTimeout(manualTimer);
      clearTimeout(patTimer);
      clearTimeout(typingTimer);
      clearTimeout(typingPeekTimer);
      clearTimeout(peekTimer);
      clearTimeout(buttTimer);
      clearTimeout(triggerTimer);
      host.innerHTML = '';
    }
  };
}
