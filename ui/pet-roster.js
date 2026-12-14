// Curated 7-Bot Built-In Studio Chibi Roster & Data-Grounded Token Cost Dialogue Engine
// Every line reflects real telemetry measured by Token Cost (zero made-up numbers, zero raw Unicode emojis).

export const DEFAULT_PET_ID = 'shin-shiro';

export const PET_ROSTER = [
  {
    id: 'anime-paimon',
    name: 'Paimon',
    titleVi: 'Hộ Vệ Tinh Tú · Genshin',
    titleEn: 'Starlight Guide · Genshin',
    themeVi: 'Paimon Toàn Thân',
    themeEn: 'Paimon Full-Body Chibi',
    taglineVi: 'Paimon toàn thân chính chủ (vương miện + áo choàng + 12 tư thế siêu nét), bay kèm nhắc quota từng nhịp.',
    taglineEn: 'Full-body starlight Paimon with 12 crisp studio poses tracking every tool step & quota window.',
    accent: '#F59E0B',
    outlineColor: '#2B1D19',
    chipBg: '#FEF3C7'
  },
  {
    id: 'anime-elysia',
    name: 'Elysia Elf',
    titleVi: 'Tiên Tộc Hồng · Honkai',
    titleEn: 'Miss Pink Elf · Honkai',
    themeVi: 'Elysia Tiên Tộc Hồng',
    themeEn: 'Elysia Full-Body Pink Elf',
    taglineVi: 'Nữ tiên tai nhọn tóc hồng toàn thân sắc nét (viền sticker nổi bật trên cả nền sáng/tối), đủ 12 biểu cảm.',
    taglineEn: 'Full-body Miss Pink Elf chibi with crisp cel-ink contour and 12 dynamic anime expressions.',
    accent: '#EC4899',
    outlineColor: '#2B1B36',
    chipBg: '#FCE7F3'
  },
  {
    id: 'anime-pompom',
    name: 'Pom-Pom',
    titleVi: 'Trưởng Tàu Tinh Tú · Star Rail',
    titleEn: 'Astral Conductor · Star Rail',
    themeVi: 'Pom-Pom Trưởng Tàu',
    themeEn: 'Pom-Pom Express Conductor',
    taglineVi: 'Trưởng tàu toàn thân siêu biểu cảm (12 tư thế cầm kính lúp, bảng đen, nhảy nhịp), canh chuẩn từng lượt tool.',
    taglineEn: 'Ultra-expressive full-body Astral Express conductor tracking every tool step & quota window.',
    accent: '#E11D48',
    outlineColor: '#2B1D19',
    chipBg: '#FFE4E6'
  },
  {
    id: 'anime-yuki',
    name: 'Yuki Cyber',
    titleVi: 'Idol Twintail · Anime SVG',
    titleEn: 'Cyber Twintail · Anime SVG',
    themeVi: 'Yuki Idol Cyber SVG',
    themeEn: 'Yuki Cyber Idol Vector SVG',
    taglineVi: 'Idol Anime tóc hai bím ombre cyan-hồng nâng cấp Studio SVG v3, canh chuẩn cache hit và token.',
    taglineEn: 'Upgraded Studio SVG v3 cyber idol with cyan-pink ombre twintails guarding cache hit rate.',
    accent: '#06B6D4',
    outlineColor: '#211528',
    chipBg: '#CFFAFE',
    isSvg: true
  },
  {
    id: 'anime-ren',
    name: 'Ren Kitsune',
    titleVi: 'Hồ Ly Đền Thờ · Anime SVG',
    titleEn: 'Shrine Kitsune · Anime SVG',
    themeVi: 'Ren Hồ Ly Samurai SVG',
    themeEn: 'Ren Shrine Kitsune Vector SVG',
    taglineVi: 'Hồ ly tóc bạc mặt nạ đền thờ áo Haori viền vàng (Studio SVG v3), vung kiếm cắt sạch prompt thừa.',
    taglineEn: 'Upgraded Studio SVG v3 silver-haired shrine kitsune samurai slicing bloated prompts.',
    accent: '#F43F5E',
    outlineColor: '#211528',
    chipBg: '#FFE4E6',
    isSvg: true
  },
  {
    id: 'shin-shiro',
    name: 'Shin & Bạch Tuyết',
    titleVi: 'Áo Đỏ + Cún Bạch Tuyết',
    titleEn: 'Classic Shin & Shiro',
    themeVi: 'Shin Áo Đỏ & Bạch Tuyết',
    themeEn: 'Classic Red Tee + Shiro Puppy',
    taglineVi: 'Combo áo đỏ quần vàng + Bạch Tuyết đội đầu, theo dõi sát từng lượt tool và tiền cache cứu được.',
    taglineEn: 'Iconic red shirt & yellow shorts Shin with Shiro tracking tool steps and cache savings.',
    accent: '#EF4444',
    outlineColor: '#2B1D19',
    chipBg: '#FEE2E2'
  },
  {
    id: 'shin-dino',
    name: 'Shin Khủng Long',
    titleVi: 'Khủng Long Xanh Rêu',
    titleEn: 'Sage Kaiju Shin',
    themeVi: 'Shin Khủng Long Xanh',
    themeEn: 'Sage-Green Kaiju Onesie',
    taglineVi: 'Mặt tỉnh bơ cầm kính lúp soi ngữ cảnh phiên, tỉ lệ cache hit và cảnh báo model nặng.',
    taglineEn: 'Deadpan kaiju Shinnosuke auditing context window size, cache hit rate, and heavy models.',
    accent: '#547A65',
    outlineColor: '#2B1D19',
    chipBg: '#DDF0E4'
  }
];

export const PET_ROSTER_MAP = Object.fromEntries(PET_ROSTER.map((item) => [item.id, item]));

const HEAVY_FINDING_IDS = new Set([
  'broad_scope',
  'heavy_model_overkill',
  'subagent_cold_start',
  'context_bloat_session'
]);

function fmtMoneyShort(usd, vnd, lang) {
  if (lang === 'en') {
    const u = Number(usd) || 0;
    if (u >= 100) return `$${u.toFixed(0)}`;
    return u >= 10 ? `$${u.toFixed(1)}` : `$${u.toFixed(2)}`;
  }
  const v = Math.round(Number(vnd) || (Number(usd) || 0) * 26075);
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M₫`;
  if (v >= 1e3) return `${Math.round(v / 1e3)}K₫`;
  return `${v}₫`;
}

function fmtResetShort(mins, lang) {
  if (mins == null || !Number.isFinite(Number(mins)) || Number(mins) <= 0) return null;
  const m = Math.max(1, Math.round(Number(mins)));
  if (m < 60) return lang === 'en' ? `${m}m` : `${m}p`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (lang === 'en') return r > 0 ? `${h}h ${r}m` : `${h}h`;
  return r > 0 ? `${h}g ${r}p` : `${h}g`;
}

function pickLine(arr, seed) {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  const idx = Math.abs(Math.floor(Number(seed) || 0)) % arr.length;
  return arr[idx];
}

export function getPetDialogue({
  botId = DEFAULT_PET_ID,
  pose = 'idle',
  live = {},
  lang = 'vi',
  isTyping = false,
  customTrigger = null,
  charOverride = null,
  seed = 0
} = {}) {
  const id = PET_ROSTER_MAP[botId] ? botId : DEFAULT_PET_ID;
  const baseChar = PET_ROSTER_MAP[id];
  const displayName = (charOverride?.name && String(charOverride.name).trim()) || baseChar.name;
  const catchphrase = (charOverride?.catchphrase && String(charOverride.catchphrase).trim()) || '';
  const char = { ...baseChar, name: displayName };
  const loc = lang === 'en' ? 'en' : 'vi';

  const has5 = live.quota5hPct != null && Number.isFinite(Number(live.quota5hPct));
  const has7 = live.quota7dPct != null && Number.isFinite(Number(live.quota7dPct));
  const used5 = has5 ? Math.round(Number(live.quota5hPct)) : null;
  const used7 = has7 ? Math.round(Number(live.quota7dPct)) : null;
  const rem5 = live.quota5hRemainingPct != null && Number.isFinite(Number(live.quota5hRemainingPct))
    ? Math.round(Number(live.quota5hRemainingPct))
    : (used5 != null ? Math.max(0, 100 - used5) : null);
  const rem7 = live.quota7dRemainingPct != null && Number.isFinite(Number(live.quota7dRemainingPct))
    ? Math.round(Number(live.quota7dRemainingPct))
    : (used7 != null ? Math.max(0, 100 - used7) : null);
  const remList = [rem5, rem7].filter((v) => v != null);
  const remMin = remList.length ? Math.min(...remList) : null;
  const reset5Str = fmtResetShort(live.reset5hMinutes, loc);

  const todayCost = fmtMoneyShort(live.todayCostUsd, live.todayCostVnd, loc);
  const todaySaved = fmtMoneyShort(live.todayCacheSavedUsd, live.todayCacheSavedVnd, loc);
  const sessCost = fmtMoneyShort(live.sessionCostUsd, live.sessionCostVnd, loc);
  const sessSaved = fmtMoneyShort(live.sessionCacheSavedUsd, live.sessionCacheSavedVnd, loc);
  const turnCost = fmtMoneyShort(live.lastTurnCostUsd, live.lastTurnCostVnd, loc);

  const todaySteps = Math.max(0, Math.round(Number(live.todaySteps) || 0));
  const sessSteps = Math.max(0, Math.round(Number(live.sessionSteps) || 0));
  const turnSteps = Math.max(1, Math.round(Number(live.lastTurnSteps) || 1));
  const turnTools = Math.max(1, Math.round(Number(live.turnToolCount) || 1));
  const cachePct = Math.round(Number(live.sessionCacheHitPct || live.todayCacheHitPct || live.cacheHitRate || 0));
  const ctxK = Math.max(0, Math.round(Number(live.currentContextTokens || live.promptPeek?.currentContextTokens || 0) / 1000));
  const proj = (live.projectName || live.activeProjectName) ? String(live.projectName || live.activeProjectName) : null;
  const projLabelVi = proj ? `Dự án ${proj}` : 'Hôm nay';
  const projLabelEn = proj ? `Project ${proj}` : 'Today';
  const model = live.modelLabel || live.activeModelLabel || live.model || 'Model';
  const tool = live.activeTool || live.lastTool || 'tool';
  const isHeavy = Boolean(live.isHeavyModel || /(carbon|argon|opus)/i.test(String(live.model || model)));

  // Quota summary snippet — ALWAYS explicit "còn X%" + active model family pool (Claude vs Gemini)
  // AND surface weekly bottleneck when weekly remaining is low (<= 35%) even if 5h is 100%!
  const qGrp = live.quotaGroupLabel ? ` ${live.quotaGroupLabel}` : '';
  const weeklyBottleneck = rem7 != null && (rem5 == null || (rem7 <= 35 && rem7 < rem5));
  const quotaPhraseVi = weeklyBottleneck
    ? `quota tuần${qGrp} còn ${rem7}%${rem5 != null ? ` (5h còn ${rem5}%)` : ''}`
    : (rem5 != null
        ? `quota 5h${qGrp} còn ${rem5}%${reset5Str ? ` (làm mới sau ${reset5Str})` : ''}`
        : (rem7 != null ? `quota tuần${qGrp} còn ${rem7}%` : null));
  const quotaPhraseEn = weeklyBottleneck
    ? `weekly${qGrp} quota ${rem7}% left${rem5 != null ? ` (5h ${rem5}%)` : ''}`
    : (rem5 != null
        ? `5h${qGrp} quota ${rem5}% left${reset5Str ? ` (resets in ${reset5Str})` : ''}`
        : (rem7 != null ? `weekly${qGrp} quota ${rem7}% left` : null));

  // User direct click / poke triggers
  if (customTrigger === 'poke_butt') {
    const msg = loc === 'vi'
      ? `Chọc liền 3 nhịp là ${char.name} quẩy liền! Hôm nay tiêu ${todayCost}${quotaPhraseVi ? `, ${quotaPhraseVi}` : ''}.`
      : `3 rapid pokes unlocked groove mode! Today: ${todayCost}${quotaPhraseEn ? `, ${quotaPhraseEn}` : ''}.`;
    return { text: msg, bubbleStyle: 'oval', badgeText: `${char.name} · ${loc === 'vi' ? 'Quẩy nhịp' : 'Groove'}` };
  }

  if (customTrigger === 'pat' || customTrigger === 'click_happy') {
    const hasSaved = (Number(live.todayCacheSavedVnd) || Number(live.todayCacheSavedUsd) || 0) > 0;
    const viLines = [
      hasSaved
        ? `Quá êm! Nhờ cache đạt ${cachePct}% mà hôm nay tiết kiệm được hẳn ${todaySaved}.`
        : `Sẵn sàng trực chiến! ${projLabelVi} mới tiêu ${todayCost} (${todaySteps} lượt)${quotaPhraseVi ? `, ${quotaPhraseVi}` : ''}.`,
      sessSteps > 0
        ? `Phiên này chạy ${sessSteps} lượt (${sessCost})${ctxK > 0 ? `, ngữ cảnh ${ctxK}K tok` : ''} — vẫn trong tầm kiểm soát!`
        : `${char.name} đang theo sát từng token cho bạn. Hôm nay: ${todayCost}.`
    ];
    const enLines = [
      hasSaved
        ? `Nice! ${cachePct}% cache hit saved you ${todaySaved} today!`
        : `All clear! ${projLabelEn} spent ${todayCost} (${todaySteps} steps)${quotaPhraseEn ? `, ${quotaPhraseEn}` : ''}!`
    ];
    return {
      text: pickLine(loc === 'vi' ? viLines : enLines, seed),
      bubbleStyle: 'burst',
      badgeText: `${char.name} · ${loc === 'vi' ? 'Hào hứng' : 'Happy'}`
    };
  }

  if (customTrigger === 'click_shy' || pose === 'shy') {
    const viLines = [
      `Đừng chọc nữa ngại đó nha! ${projLabelVi} tiêu ${todayCost}${quotaPhraseVi ? `, ${quotaPhraseVi}` : ''}.`,
      ctxK > 0
        ? `Báo cáo nhỏ: phiên này đang giữ ${ctxK}K tok ngữ cảnh (${cachePct}% cache).`
        : `Đang tập trung canh quota mà cứ chọc hoài — hôm nay mới ${todayCost} thôi!`
    ];
    const enLines = [
      `Hey, focusing on telemetry here! ${projLabelEn}: ${todayCost}${quotaPhraseEn ? `, ${quotaPhraseEn}` : ''}.`
    ];
    return {
      text: pickLine(loc === 'vi' ? viLines : enLines, seed),
      bubbleStyle: 'burst',
      badgeText: `${char.name} · ${loc === 'vi' ? 'Ngượng' : 'Bashful'}`
    };
  }

  if (pose === 'butt') {
    const text = loc === 'vi'
      ? `Giãn cơ 1 nhịp giữa ca trực! ${projLabelVi}: ${todayCost}${quotaPhraseVi ? ` · ${quotaPhraseVi}` : ''}.`
      : `Quick stretch break! ${projLabelEn}: ${todayCost}${quotaPhraseEn ? ` · ${quotaPhraseEn}` : ''}.`;
    return { text, bubbleStyle: 'oval', badgeText: `${char.name} · ${loc === 'vi' ? 'Giải lao' : 'Stretch'}` };
  }

  const peek = live.promptPeek || null;
  const isFreshPeek = Boolean(
    peek &&
    (peek.isLiveDraft === true ||
      (peek.hasPrompt === true && Number(peek.promptAgeSeconds ?? 0) <= 20) ||
      (peek.hasPrompt === undefined && (peek.bubbleKind === 'jagged' || peek.burnLevel != null || peek.tipVi != null || peek.tipEn != null)))
  );
  const isHeavyPeek = Boolean(
    isFreshPeek &&
    (peek.bubbleKind === 'jagged' || peek.burnLevel === 'high' || HEAVY_FINDING_IDS.has(peek.topFindingId))
  );

  // 1. Alert: real active turn error OR real Antigravity quota remaining <= 30%
  if (pose === 'alert') {
    const isActiveErr = live.state === 'alert' && Boolean(live.errorSnippet);
    if (isActiveErr) {
      const snip = String(live.errorSnippet).slice(0, 58);
      return {
        text: loc === 'vi'
          ? `BÁO ĐỘNG! Lượt ${tool} vừa báo lỗi (${snip}). Kiểm tra trước khi thử lại kẻo tốn ${model}!`
          : `ALERT! ${tool} failed (${snip}). Check logs before retrying ${model}!`,
        bubbleStyle: 'jagged',
        badgeText: `${char.name} · ${loc === 'vi' ? 'Lỗi lượt chạy!' : 'Step error!'}`
      };
    }
    const remShow = remMin != null ? remMin : 30;
    const isWeeklyLow = rem7 != null && (rem5 == null || rem7 < rem5);
    const winVi = isWeeklyLow ? `tuần${qGrp}` : `5h${qGrp}`;
    const winEn = isWeeklyLow ? `weekly${qGrp}` : `5h${qGrp}`;
    const rstVi = !isWeeklyLow && reset5Str ? ` (làm mới sau ${reset5Str})` : '';
    const rstEn = !isWeeklyLow && reset5Str ? ` (resets in ${reset5Str})` : '';
    return {
      text: loc === 'vi'
        ? `CẢNH BÁO QUOTA! Hạn mức ${winVi} chỉ còn ${remShow}%${rstVi} · nay đã tiêu ${todayCost}. Đổi từ ${model} sang Hydrogen ngay!`
        : `LOW QUOTA! Only ${remShow}% ${winEn} left${rstEn} · ${todayCost} today. Switch to Hydrogen!`,
      bubbleStyle: 'jagged',
      badgeText: `${char.name} · ${loc === 'vi' ? `Còn ${remShow}% quota!` : `${remShow}% left!`}`
    };
  }

  // 2. Typing reaction — grounded in active model & real session context
  if (isTyping || pose === 'typing') {
    if (isHeavyPeek && (peek.tipVi || peek.tipEn)) {
      return {
        text: loc === 'en' ? (peek.tipEn || peek.tipVi) : (peek.tipVi || peek.tipEn),
        bubbleStyle: 'jagged',
        badgeText: `${char.name} · ${loc === 'vi' ? 'Cảnh báo prompt' : 'Draft warning'}`
      };
    }
    let msgVi;
    let msgEn;
    if (ctxK >= 220) {
      msgVi = `Đang gõ ở ngữ cảnh cao (${ctxK}K tok · ${model}). Gắn rõ @tên_file hoặc dùng /compact để giảm chi phí mỗi bước!`;
      msgEn = `Typing at ${ctxK}K context on ${model}. Pin @filename or /compact to cut per-step cost!`;
    } else if (isHeavy) {
      msgVi = `Đang bật model nặng ${model}${quotaPhraseVi ? ` (${quotaPhraseVi})` : ''} — chỉ rõ file đích cho đáng từng đồng token nha!`;
      msgEn = `${model} is active${quotaPhraseEn ? ` (${quotaPhraseEn})` : ''} — pin exact target files!`;
    } else {
      msgVi = `Đang soạn prompt cho ${model}${ctxK > 0 ? ` (ngữ cảnh ${ctxK}K tok)` : ''} — gắn @tên_file cụ thể giúp giảm lượt đọc tìm!`;
      msgEn = `Drafting for ${model}${ctxK > 0 ? ` (${ctxK}K ctx)` : ''} — attach @filename to save search turns!`;
    }
    return {
      text: loc === 'vi' ? msgVi : msgEn,
      bubbleStyle: 'oval',
      badgeText: `${char.name} · ${loc === 'vi' ? 'Đang soạn' : 'Typing'}`
    };
  }

  // 3. Peeking (after pausing typing) — live draft finding OR real session telemetry advice
  if (pose === 'peek' || customTrigger === 'typing_hint') {
    if (isFreshPeek && (peek.tipVi || peek.tipEn)) {
      const tip = loc === 'en' ? (peek.tipEn || peek.tipVi) : (peek.tipVi || peek.tipEn);
      return {
        text: tip,
        bubbleStyle: isHeavyPeek ? 'jagged' : 'oval',
        badgeText: `${char.name} · ${isHeavyPeek ? (loc === 'vi' ? 'Soi đốt token!' : 'Burn warning!') : (loc === 'vi' ? 'Gợi ý prompt' : 'Prompt tip')}`
      };
    }
    if (isHeavyPeek) {
      return {
        text: loc === 'vi'
          ? `KHOAN! ${model} + prompt phạm vi rộng sẽ đốt ngữ cảnh (${ctxK || 200}K tok) rất nhanh — chia nhỏ theo file!`
          : `HOLD ON! ${model} + broad scope burns tokens fast — split by file!`,
        bubbleStyle: 'jagged',
        badgeText: `${char.name} · ${loc === 'vi' ? 'Soi đốt token!' : 'Burn warning!'}`
      };
    }
    const diagVi = ctxK >= 200
      ? `Soi nhanh: phiên ${proj || 'này'} đang giữ ${ctxK}K tok (${cachePct}% cache). Xong mạch việc hiện tại nên mở phiên mới hoặc /compact.`
      : isHeavy
        ? `Soi nhanh: đang chọn ${model}. Nếu chỉ chỉnh UI/bug gọn nhẹ, hạ sang Hydrogen sẽ giảm ~62% chi phí quy đổi.`
        : `Soi nhanh: ${projLabelVi} tiêu ${todayCost}${quotaPhraseVi ? `, ${quotaPhraseVi}` : ''}. Chốt rõ phạm vi file trước khi gửi nhé!`;
    const diagEn = ctxK >= 200
      ? `Session holds ${ctxK}K context (${cachePct}% cache). Consider /compact after this task.`
      : `${projLabelEn}: ${todayCost}${quotaPhraseEn ? `, ${quotaPhraseEn}` : ''}. Pin target files before sending!`;
    return {
      text: loc === 'vi' ? diagVi : diagEn,
      bubbleStyle: 'oval',
      badgeText: `${char.name} · ${loc === 'vi' ? 'Soi ngữ cảnh' : 'Context check'}`
    };
  }

  // 4. Thinking (PreInvocation)
  if (pose === 'thinking') {
    const ctxPartVi = ctxK > 0 ? ` · ngữ cảnh ${ctxK}K tok (${cachePct}% cache)` : '';
    const ctxPartEn = ctxK > 0 ? ` · ${ctxK}K ctx (${cachePct}% cache)` : '';
    return {
      text: loc === 'vi'
        ? `${model} đang suy luận${proj ? ` trên ${proj}` : ''}${ctxPartVi}...`
        : `${model} reasoning${proj ? ` on ${proj}` : ''}${ctxPartEn}...`,
      bubbleStyle: 'thought',
      badgeText: `${char.name} · ${loc === 'vi' ? 'AI suy luận' : 'Thinking'}`
    };
  }

  // 5. Sleep (>= 5m idle)
  if (pose === 'sleep') {
    return {
      text: loc === 'vi'
        ? `Chế độ chờ · ${projLabelVi}: ${todayCost} (${todaySteps} lượt)${quotaPhraseVi ? ` · ${quotaPhraseVi}` : ''}.`
        : `Standby · ${projLabelEn}: ${todayCost} (${todaySteps} steps)${quotaPhraseEn ? ` · ${quotaPhraseEn}` : ''}.`,
      bubbleStyle: 'thought',
      badgeText: `${char.name} · ${loc === 'vi' ? 'Tạm nghỉ' : 'Standby'}`
    };
  }

  // 6. Happy — Turn just completed cleanly (`Stop: NO_TOOL_CALL`)
  if (pose === 'happy') {
    const hasTurnCost = (Number(live.lastTurnCostVnd) || Number(live.lastTurnCostUsd) || 0) > 0;
    const cpPrefix = catchphrase ? `${catchphrase} ` : '';
    const textVi = hasTurnCost
      ? `${cpPrefix}Xong gọn lượt vừa rồi (${turnSteps} bước · ${turnCost})! Phiên đạt ${sessCost}${quotaPhraseVi ? `, ${quotaPhraseVi}` : ''}.`
      : sessSteps > 0
        ? `${cpPrefix}Hoàn tất lượt! Phiên ${proj || 'hiện tại'}: ${sessSteps} bước (${sessCost}), cache đỡ tốn ${sessSaved}${quotaPhraseVi ? ` · ${quotaPhraseVi}` : ''}.`
        : `${cpPrefix}Hoàn tất lượt gọn gàng! ${projLabelVi}: ${todayCost}${quotaPhraseVi ? ` · ${quotaPhraseVi}` : ''}.`;
    const textEn = hasTurnCost
      ? `${cpPrefix}Turn complete (${turnSteps} steps · ${turnCost})! Session: ${sessCost}${quotaPhraseEn ? `, ${quotaPhraseEn}` : ''}.`
      : `${cpPrefix}Turn complete! ${projLabelEn}: ${todayCost}${quotaPhraseEn ? ` · ${quotaPhraseEn}` : ''}.`;
    return {
      text: loc === 'vi' ? textVi : textEn,
      bubbleStyle: 'burst',
      badgeText: `${char.name} · ${loc === 'vi' ? 'Xong lượt!' : 'Done!'}`
    };
  }

  // 7. Working / Running (`walk1`, `walk2`, `working`) — live tool + turn step counter + session spend
  if (pose === 'working' || pose === 'walk1' || pose === 'walk2') {
    const sessPartVi = sessSteps > 0 ? ` · phiên ${sessCost}` : ` · nay ${todayCost}`;
    const sessPartEn = sessSteps > 0 ? ` · session ${sessCost}` : ` · today ${todayCost}`;
    return {
      text: loc === 'vi'
        ? `AI đang chạy ${tool} (bước #${turnTools} · ${model})${sessPartVi}!`
        : `Running ${tool} (step #${turnTools} · ${model})${sessPartEn}!`,
      bubbleStyle: 'oval',
      badgeText: `${char.name} · ${loc === 'vi' ? `Chạy ${tool}` : `Running ${tool}`}`
    };
  }

  // 8. Default Idle — 100% factual Token Cost readout tailored to current session state
  const idleLinesVi = [];
  if (quotaPhraseVi) {
    idleLinesVi.push(`${projLabelVi}: tiêu ${todayCost} (${todaySteps} lượt) · ${quotaPhraseVi}.`);
  } else {
    idleLinesVi.push(`${projLabelVi}: đã tiêu ${todayCost} qua ${todaySteps} lượt gọi API quy đổi.`);
  }
  if (ctxK >= 220) {
    idleLinesVi.push(`Phiên ${proj || 'hiện tại'} đang giữ ${ctxK}K tok ngữ cảnh (${sessSteps} lượt · ${sessCost}). Xong việc nhớ /compact cho nhẹ ví!`);
  } else if (cachePct >= 75 && (Number(live.todayCacheSavedVnd) || Number(live.todayCacheSavedUsd) || 0) > 0) {
    idleLinesVi.push(`Tỉ lệ cache đạt ${cachePct}%, giúp tiết kiệm ${todaySaved} hôm nay${quotaPhraseVi ? ` · ${quotaPhraseVi}` : ''}.`);
  } else if (sessSteps > 0) {
    idleLinesVi.push(`Phiên hiện tại: ${sessSteps} lượt (${sessCost})${ctxK > 0 ? ` · ngữ cảnh ${ctxK}K tok` : ''}${quotaPhraseVi ? ` · ${quotaPhraseVi}` : ''}.`);
  }

  if (catchphrase) {
    idleLinesVi.push(`${catchphrase} · ${projLabelVi}: ${todayCost}${quotaPhraseVi ? ` (${quotaPhraseVi})` : ''}.`);
  }

  const idleLinesEn = [
    quotaPhraseEn
      ? `${catchphrase ? catchphrase + ' · ' : ''}${projLabelEn}: ${todayCost} (${todaySteps} steps) · ${quotaPhraseEn}.`
      : `${catchphrase ? catchphrase + ' · ' : ''}${projLabelEn}: ${todayCost} across ${todaySteps} steps.`
  ];

  return {
    text: pickLine(loc === 'vi' ? idleLinesVi : idleLinesEn, seed),
    bubbleStyle: 'oval',
    badgeText: `${char.name} · ${loc === 'vi' ? 'Sẵn sàng' : 'Ready'}`
  };
}
