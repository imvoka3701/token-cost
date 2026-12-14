import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { spawn, execFileSync } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';
import core from '../core/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function testStorageAndMigration() {
  assert.strictEqual(core.SCHEMA_VERSION, 2, 'SCHEMA_VERSION must be 2');

  const tmpGemini = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-mig-v2-'));
  try {
    const legacyDir = path.join(tmpGemini, 'config');
    fs.mkdirSync(path.join(legacyDir, 'token-cost-petdex-cache'), { recursive: true });
    fs.writeFileSync(
      path.join(legacyDir, 'token-cost-pricing.json'),
      JSON.stringify({
        settings: {
          subscriptionPlan: 'ultra5x',
          appearance: { accentColor: '#7C3AED', bgType: 'image', hasCustomImage: true },
          pet: { skin: 'shin-pajama', mode: 'window', scale: 1.25 }
        }
      }),
      'utf8'
    );
    fs.writeFileSync(path.join(legacyDir, 'token-cost-wallpaper.txt'), 'data:image/jpeg;base64,/9j/4AAQSkZJRg==', 'utf8');
    for (let i = 0; i < 66; i++) {
      const fp = path.join(legacyDir, 'token-cost-petdex-cache', `pet-${i}.webp`);
      fs.writeFileSync(fp, Buffer.alloc(256, i));
      const t = new Date(Date.now() - (70 - i) * 1000);
      fs.utimesSync(fp, t, t);
    }

    // Pre-seed retired v2.0 Petdex / custom sprite files inside plugin_data/token-cost before first ensureDataDirMigrated
    const preDataDir = path.join(tmpGemini, 'plugin_data', 'token-cost');
    fs.mkdirSync(path.join(preDataDir, 'petdex-cache'), { recursive: true });
    fs.writeFileSync(path.join(preDataDir, 'petdex-cache', 'stale.webp'), Buffer.alloc(64, 1));
    fs.writeFileSync(path.join(preDataDir, 'petdex-manifest.json'), '{}', 'utf8');
    fs.writeFileSync(path.join(preDataDir, 'pet-sprite.txt'), 'data:image/png;base64,AA==', 'utf8');

    const dataDir = core.ensureDataDirMigrated(tmpGemini);
    assert.ok(dataDir.endsWith(path.join('plugin_data', 'token-cost')), `Unexpected dataDir: ${dataDir}`);
    assert.ok(fs.existsSync(path.join(dataDir, '.migrated-v2')), '.migrated-v2 marker missing');
    assert.ok(fs.existsSync(path.join(dataDir, 'pricing.json')), 'pricing.json not migrated');
    assert.ok(fs.existsSync(path.join(dataDir, 'wallpaper.txt')), 'wallpaper.txt not migrated');
    assert.ok(!fs.existsSync(path.join(dataDir, 'petdex-cache')), 'Retired petdex-cache must be purged');
    assert.ok(!fs.existsSync(path.join(dataDir, 'petdex-manifest.json')), 'Retired petdex-manifest.json must be purged');
    assert.ok(!fs.existsSync(path.join(dataDir, 'pet-sprite.txt')), 'Retired pet-sprite.txt must be purged');

    // Verify generic LRU directory eviction utility
    const genericCacheDir = path.join(dataDir, 'lru-test-cache');
    fs.mkdirSync(genericCacheDir, { recursive: true });
    for (let i = 0; i < 66; i++) {
      const fp = path.join(genericCacheDir, `item-${i}.bin`);
      fs.writeFileSync(fp, Buffer.alloc(256, i));
      const t = new Date(Date.now() - (70 - i) * 1000);
      fs.utimesSync(fp, t, t);
    }
    core.pruneDirectoryLru(genericCacheDir, { maxFiles: 60, maxBytes: 8 * 1024 * 1024, ext: '.bin' });
    const remaining = fs.readdirSync(genericCacheDir);
    assert.strictEqual(remaining.length, 60, 'pruneDirectoryLru must cap cache to 60 files');
    assert.ok(!remaining.includes('item-0.bin') && remaining.includes('item-65.bin'), 'Oldest files must be evicted first');

    // Backup recovery check on corrupted JSON
    const testJsonFp = path.join(dataDir, 'corrupt-test.json');
    core.writeJsonAtomic(testJsonFp, { hello: 'v1' }, { keepBackup: true });
    core.writeJsonAtomic(testJsonFp, { hello: 'v2' }, { keepBackup: true });
    fs.writeFileSync(testJsonFp, '{corrupted_json', 'utf8');
    const recovered = core.readJsonSafe(testJsonFp, { retries: 1, useBackup: true });
    assert.strictEqual(recovered.fromBackup, true, 'readJsonSafe must recover from .bak when primary is corrupted');
    assert.strictEqual(recovered.data.hello, 'v1', 'Backup should hold last valid snapshot');

    // UTF-8 BOM tolerance check (critical for .NET interop JSON files like overlay-alive.json)
    const bomJsonFp = path.join(dataDir, 'bom-test.json');
    fs.writeFileSync(bomJsonFp, Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from('{"pid":4242,"rev":255,"ramMb":64.5}', 'utf8')]));
    const bomRead = core.readJsonSafe(bomJsonFp, { retries: 1 });
    assert.strictEqual(bomRead.data?.pid, 4242, 'readJsonSafe must strip UTF-8 BOM cleanly');
    assert.strictEqual(bomRead.data?.rev, 255);
  } finally {
    fs.rmSync(tmpGemini, { recursive: true, force: true });
  }

  console.log('[PASS] storage v2, migration, backup recovery & LRU eviction tests');
}

function testPricing() {
  // 1. Variant resolution & Gemini 4 pricing
  const g4n = core.calculateStepCost({
    model: 'gemini-4-neon-xhigh',
    inputTokens: 100_000,
    cacheReadTokens: 1_000_000,
    outputTokens: 10_000
  });
  assert.strictEqual(g4n.canonicalId, 'gemini-4-neon');
  assert.strictEqual(g4n.effort, 'xhigh');
  assert.strictEqual(g4n.matched, true);
  assert.ok(Math.abs(g4n.totalCostUsd - 0.60) < 1e-9, `Expected 0.60, got ${g4n.totalCostUsd}`);
  assert.ok(Math.abs(g4n.cacheSavingsUsd - 2.85) < 1e-9, `Expected 2.85, got ${g4n.cacheSavingsUsd}`);

  // 2. Hydrogen tiered variant
  const g4h = core.calculateStepCost({
    model: 'gemini-4-hydrogen-tiered-high',
    inputTokens: 1_000_000,
    cacheReadTokens: 0,
    outputTokens: 1_000_000
  });
  assert.strictEqual(g4h.canonicalId, 'gemini-4-hydrogen');
  assert.ok(Math.abs(g4h.totalCostUsd - 9.00) < 1e-9);

  // 3. Claude variants
  const c55s = core.calculateStepCost({
    model: 'claude-sonnet-5-5-medium',
    inputTokens: 1_000_000,
    cacheReadTokens: 1_000_000,
    outputTokens: 1_000_000
  });
  assert.strictEqual(c55s.canonicalId, 'claude-sonnet-5-5');
  assert.ok(Math.abs(c55s.totalCostUsd - 12.10) < 1e-9);

  // 4. Resilient future model-family inference (never silently $0 on new Antigravity variants)
  const futureGem = core.calculateStepCost({
    model: 'gemini-4-titanium-high',
    inputTokens: 100_000,
    cacheReadTokens: 0,
    outputTokens: 10_000
  });
  assert.strictEqual(futureGem.matched, true, 'Future Gemini 4 variant must infer family pricing');
  assert.strictEqual(futureGem.inferredFamily, true);
  assert.ok(futureGem.totalCostUsd > 0);

  // 5. Tiered >200K context (Gemini 3.1 Pro + forceLongContext rollup flag)
  const g31Low = core.calculateStepCost({
    model: 'gemini-3.1-pro-preview',
    inputTokens: 100_000,
    cacheReadTokens: 90_000,
    outputTokens: 10_000
  });
  assert.strictEqual(g31Low.longContextTierApplied, false);
  const g31Forced = core.calculateStepCost({
    model: 'gemini-3.1-pro-preview',
    inputTokens: 100_000,
    cacheReadTokens: 90_000,
    outputTokens: 10_000,
    forceLongContext: true
  });
  assert.strictEqual(g31Forced.longContextTierApplied, true);
  assert.ok(g31Forced.totalCostUsd > g31Low.totalCostUsd);

  // 6. Comparator covers all models
  const cmp = core.compareModels({ inputTokens: 50_000, cacheReadTokens: 100_000, outputTokens: 5_000 });
  assert.ok(cmp.models.length >= 15);
  for (let i = 1; i < cmp.models.length; i++) {
    assert.ok(cmp.models[i].totalCostUsd >= cmp.models[i - 1].totalCostUsd);
  }

  // 7. Preferences save/load/reset + legacy plan normalization (zero invented monthly prices) + overlay-intent sync
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-data-test-'));
  const prevDataEnv = process.env.TOKEN_COST_DATA_DIR;
  process.env.TOKEN_COST_DATA_DIR = tmpDataDir;
  try {
    const saved = core.savePricingConfig({
      settings: {
        subscriptionPlan: 'ultra5x',
        inlineHookBadge: true,
        appearance: {
          bgType: 'gradient',
          presetId: 'obsidian-cobalt',
          color1: '#122344',
          color2: '#2d1b69',
          accentColor: '#7C3AED',
          textTone: 'dark',
          glassBlur: 32,
          glassOpacity: 60,
          glassBorder: 45,
          bgDim: 20,
          showRibbons: false
        }
      }
    });
    assert.strictEqual(saved.schemaVersion, 2);
    assert.strictEqual(saved.settings.subscriptionPlan, 'ultra', 'ultra5x must normalize cleanly to official ultra');
    assert.strictEqual(saved.settings.subscriptionMonthlyUsd, null, 'Must not hardcode invented USD plan prices');
    assert.strictEqual(saved.settings.inlineHookBadge, true);
    assert.strictEqual(saved.settings.appearance.accentColor, '#7C3AED');

    // Simulate C# overlay right-click menu writing overlay-intent.json without touching pricing.json
    fs.writeFileSync(
      path.join(tmpDataDir, 'overlay-intent.json'),
      JSON.stringify({ skin: 'shin-dino', roamEnabled: false, scale: 1.25, updatedAtMs: Date.now() }),
      'utf8'
    );
    const synced = core.loadPricingConfig();
    assert.strictEqual(synced.settings.pet.skin, 'shin-dino', 'overlay-intent.json must sync skin into pricing.json');
    assert.strictEqual(synced.settings.pet.roamEnabled, false, 'overlay-intent.json must sync roamEnabled');
    assert.strictEqual(synced.settings.pet.scale, 1.25, 'overlay-intent.json must sync scale');
    assert.strictEqual(synced.settings.subscriptionPlan, 'ultra', 'overlay-intent.json must preserve subscriptionPlan');
    assert.ok(!fs.existsSync(path.join(tmpDataDir, 'overlay-intent.json')), 'overlay-intent.json must be consumed once');

    fs.writeFileSync(path.join(tmpDataDir, 'wallpaper.txt'), 'data:image/jpeg;base64,/9j/4AAQSkZJRg==', 'utf8');
    const reset = core.savePricingConfig({ resetDefaults: true });
    assert.strictEqual(reset.settings.subscriptionPlan, 'pro');
    assert.strictEqual(reset.settings.inlineHookBadge, false);
    assert.strictEqual(reset.settings.appearance.presetId, 'liquid-blue');
    const rawOnDisk = JSON.parse(fs.readFileSync(path.join(tmpDataDir, 'pricing.json'), 'utf8'));
    assert.strictEqual(rawOnDisk.settings.appearance.presetId, 'liquid-blue', 'resetDefaults must write complete appearance defaults to pricing.json');
    assert.strictEqual(rawOnDisk.settings.appearance.hasCustomImage, true, 'pricing.json on disk must stay 1:1 synced with wallpaper.txt');
    assert.strictEqual(rawOnDisk.settings.pet.skin, 'shin-shiro', 'resetDefaults must write complete pet defaults to pricing.json');

    // Exact VND project budget round-trip (500,000 VND must NOT drift to 500,046 VND)
    const testVndRate = 25936;
    const tmpQuotaPath = path.join(tmpDataDir, 'quota.json');
    const qAfterBudget = core.updateQuotaCalibration({
      action: 'set_project_budget',
      projectId: 'skill-cost',
      budgetLimitUsd: 500000 / testVndRate,
      quotaStatePath: tmpQuotaPath
    });
    const savedBudgetDoc = JSON.parse(fs.readFileSync(tmpQuotaPath, 'utf8'));
    const savedKey = Object.keys(savedBudgetDoc.projectBudgets)[0];
    assert.strictEqual(Math.round(savedBudgetDoc.projectBudgets[savedKey].limitUsd * testVndRate), 500000, '500,000 VND budget must round-trip with zero drift');
    assert.ok(Array.isArray(qAfterBudget.projectBudgets));
  } finally {
    if (prevDataEnv === undefined) delete process.env.TOKEN_COST_DATA_DIR;
    else process.env.TOKEN_COST_DATA_DIR = prevDataEnv;
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }

  console.log('[PASS] pricing engine v2, plan normalization & overlay-intent sync tests');
}

function testScanner() {
  // 1. Live scanner + incremental index warm speed check
  const summary = core.getUsageSummary({ days: 30, surface: 'all', limitSessions: 20 });
  assert.ok(summary.totals.sessions >= 1, 'Expected at least 1 real transcript session');
  assert.ok(summary.totals.totalTokens > 0);
  assert.ok(Array.isArray(summary.byProject) && summary.byProject.length >= 1, 'Expected byProject breakdown');
  const sc = core.getUsageSummary({ days: 30, surface: 'all', project: 'skill-cost', limitSessions: 20 });
  assert.ok(sc.activeProject && sc.activeProject.name === 'skill-cost', 'Expected project filter to match skill-cost');
  assert.ok(sc.sessions.every((x) => x.projectName === 'skill-cost'), 'Every filtered session must belong to skill-cost');
  const current = core.getConversationCost({ includeSteps: true });
  assert.ok(current && current.stepCount > 0);
  assert.ok(!current.title.includes('<USER_REQUEST>'), `Title should strip wrapper tags: ${current.title}`);

  // 2. Deterministic byte-offset incremental append + array USER_INPUT title + local day key
  const tmpGemini = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-inc-idx-'));
  try {
    const logsDir = path.join(tmpGemini, 'antigravity', 'brain', 'inc-conv-1', '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    const tp = path.join(logsDir, 'transcript.jsonl');
    const nowIso = new Date().toISOString();
    const initialLines = [
      JSON.stringify({
        type: 'USER_INPUT',
        created_at: nowIso,
        content: [
          { type: 'image_url', image_url: 'file:///tmp/screenshot.png' },
          { type: 'text', text: '<USER_REQUEST>Phân tích ảnh đính kèm chuẩn xác</USER_REQUEST>' }
        ]
      }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        created_at: nowIso,
        model: 'gemini-4-neon',
        input_tokens: 100_000,
        cache_read_tokens: 200_000,
        output_tokens: 10_000
      })
    ];
    fs.writeFileSync(tp, initialLines.join('\n') + '\n', 'utf8');

    const s1 = core.getUsageSummary({ days: 1, surface: 'all', geminiHome: tmpGemini });
    assert.strictEqual(s1.totals.steps, 1);
    assert.strictEqual(s1.sessions[0].title, 'Phân tích ảnh đính kèm chuẩn xác', 'Must extract title from array USER_INPUT');
    assert.strictEqual(s1.daily[0].day, core.formatLocalDayKey(nowIso), 'Daily chart must bucket by local YYYY-MM-DD');
    const expectedStepCost = core.calculateStepCost({
      model: 'gemini-4-neon',
      inputTokens: 100_000,
      cacheReadTokens: 200_000,
      outputTokens: 10_000
    }).totalCostUsd;
    assert.ok(Math.abs(s1.totals.totalCostUsd - expectedStepCost) < 1e-9);

    // Append 2nd step and advance mtime to exercise incremental byte-offset delta read
    const appendLine = JSON.stringify({
      type: 'PLANNER_RESPONSE',
      created_at: new Date(Date.now() + 1000).toISOString(),
      model: 'gemini-4-neon',
      input_tokens: 50_000,
      cache_read_tokens: 300_000,
      output_tokens: 5_000
    }) + '\n';
    fs.appendFileSync(tp, appendLine, 'utf8');
    const futureDate = new Date(Date.now() + 3000);
    fs.utimesSync(tp, futureDate, futureDate);

    const s2 = core.getUsageSummary({ days: 1, surface: 'all', geminiHome: tmpGemini });
    const step2Cost = core.calculateStepCost({
      model: 'gemini-4-neon',
      inputTokens: 50_000,
      cacheReadTokens: 300_000,
      outputTokens: 5_000
    }).totalCostUsd;
    assert.strictEqual(s2.totals.steps, 2, 'Incremental append must advance step count to 2');
    assert.ok(Math.abs(s2.totals.totalCostUsd - (expectedStepCost + step2Cost)) < 1e-9, 'Incremental cost must match exact sum');

    // Simulate concurrent partial JSONL flush ending at a nested '}' without trailing newline — must NOT drop step!
    const partialA = '{"type":"PLANNER_RESPONSE","created_at":"' + new Date(Date.now() + 2000).toISOString() + '","tool_calls":[{"name":"read_file"}';
    fs.appendFileSync(tp, partialA, 'utf8');
    const t3a = new Date(Date.now() + 5000);
    fs.utimesSync(tp, t3a, t3a);
    const sMid = core.getUsageSummary({ days: 1, surface: 'all', geminiHome: tmpGemini });
    assert.strictEqual(sMid.totals.steps, 2, 'Incomplete partial line ending in nested } must wait for completion');

    const partialB = '],"model":"gemini-4-neon","input_tokens":20000,"cache_read_tokens":100000,"output_tokens":2000}\n';
    fs.appendFileSync(tp, partialB, 'utf8');
    const t3b = new Date(Date.now() + 7000);
    fs.utimesSync(tp, t3b, t3b);
    const s3 = core.getUsageSummary({ days: 1, surface: 'all', geminiHome: tmpGemini });
    assert.strictEqual(s3.totals.steps, 3, 'Completed line after partial flush must be indexed without loss');

    // Verify -tiered-high and -high merge cleanly into a single canonical+effort variant row with clean human labels!
    fs.appendFileSync(
      tp,
      [
        JSON.stringify({ type: 'PLANNER_RESPONSE', created_at: new Date(Date.now() + 8000).toISOString(), model: 'gemini-4-hydrogen-tiered-high', input_tokens: 10000, cache_read_tokens: 0, output_tokens: 500 }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', created_at: new Date(Date.now() + 9000).toISOString(), model: 'gemini-4-hydrogen-high', input_tokens: 10000, cache_read_tokens: 0, output_tokens: 500 }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', created_at: new Date(Date.now() + 9500).toISOString(), model: 'gemini-4-hydrogen-xhigh', input_tokens: 10000, cache_read_tokens: 0, output_tokens: 500 })
      ].join('\n') + '\n',
      'utf8'
    );
    const t4 = new Date(Date.now() + 11000);
    fs.utimesSync(tp, t4, t4);
    const s4 = core.getUsageSummary({ days: 1, surface: 'all', geminiHome: tmpGemini });
    const hHigh = s4.byRawModel.find((m) => m.id === 'gemini-4-hydrogen:high');
    const hXhigh = s4.byRawModel.find((m) => m.id === 'gemini-4-hydrogen:xhigh');
    assert.ok(hHigh && hHigh.steps === 2 && hHigh.baseLabel === 'Gemini 4 Hydrogen' && hHigh.effortLabel === 'High', 'Must merge -tiered-high and -high into single Gemini 4 Hydrogen · High variant');
    assert.ok(hXhigh && hXhigh.steps === 1 && hXhigh.effortLabel === 'Extra High', 'Must separate Extra High into its own clean effort variant');
  } finally {
    fs.rmSync(tmpGemini, { recursive: true, force: true });
  }

  console.log(`[PASS] incremental byte-offset scanner & timezone tests (${summary.totals.sessions} sessions across ${summary.byProject.length} projects in 30d; skill-cost=${core.formatUsd(sc.totals.totalCostUsd)})`);
}

function testQuotaAndOptimizer() {
  const tmpGemini = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-quota-empty-'));
  const tmpCfg = path.join(tmpGemini, 'pricing.json');
  const tmpQ = path.join(tmpGemini, 'quota.json');
  try {
    // 1. Official Google Antigravity plan profiles — ZERO invented USD caps when uncalibrated!
    const qPlus = core.getQuotaStatus({ plan: 'plus', geminiHome: tmpGemini, configPath: tmpCfg, quotaStatePath: tmpQ });
    assert.strictEqual(qPlus.plan.id, 'plus');
    assert.strictEqual(qPlus.window5h.enabled, false);
    assert.strictEqual(qPlus.window7d.enabled, true);
    assert.strictEqual(qPlus.window7d.limitUsd, null, 'Must NOT invent $25 weekly USD cap');
    assert.strictEqual(qPlus.window7d.pct, null, 'Uncalibrated offline quota pct must be null, never fake');

    const qUltra = core.getQuotaStatus({ plan: 'ultra5x', geminiHome: tmpGemini, configPath: tmpCfg, quotaStatePath: tmpQ });
    assert.strictEqual(qUltra.plan.id, 'ultra', 'ultra5x must normalize to official ultra');
    assert.strictEqual(qUltra.window5h.enabled, true);
    assert.strictEqual(qUltra.window5h.limitUsd, null, 'Must NOT invent $90 5h USD cap');
    assert.strictEqual(qUltra.window7d.limitUsd, null, 'Must NOT invent $600 weekly USD cap');

    // 2. Explicit user-recorded calibration & reset
    const cal = core.updateQuotaCalibration({
      action: 'mark_5h_limit',
      plan: 'ultra',
      customLimitUsd: 112.5,
      geminiHome: tmpGemini,
      configPath: tmpCfg,
      quotaStatePath: tmpQ
    });
    assert.strictEqual(cal.calibrated.fiveHour, true);
    assert.strictEqual(cal.window5h.limitUsd, 112.5);
    assert.strictEqual(cal.quotaSource, 'user_calibrated');

    const rst = core.updateQuotaCalibration({
      action: 'reset_calibration',
      plan: 'ultra',
      geminiHome: tmpGemini,
      configPath: tmpCfg,
      quotaStatePath: tmpQ
    });
    assert.strictEqual(rst.calibrated.fiveHour, false);
    assert.strictEqual(rst.window5h.limitUsd, null, 'Resetting calibration must restore null limitUsd (no fake fallback)');
  } finally {
    fs.rmSync(tmpGemini, { recursive: true, force: true });
  }

  // 3. Prompt optimizer detectors + rewriter
  const optBroad = core.analyzeAndOptimizePrompt({
    prompt: 'Xin chào giúp mình refactor toàn bộ dự án, fix hết lỗi và mở trình duyệt kiểm tra từng trang một giúp mình nhé',
    plan: 'pro',
    currentModel: 'gemini-4-carbon',
    currentContextTokens: 420_000,
    lang: 'vi'
  });
  const ids = optBroad.findings.map((f) => f.id);
  for (const want of ['broad_scope', 'missing_file_anchor', 'unbounded_output', 'heavy_model_overkill', 'subagent_cold_start', 'context_bloat_session']) {
    assert.ok(ids.includes(want), `Missing finding ${want}; got ${ids.join(',')}`);
  }
  assert.strictEqual(optBroad.recommendedModel.id, 'gemini-4-hydrogen');
  assert.ok(optBroad.estimate.savingsPct > 40, `Expected >40% savings, got ${optBroad.estimate.savingsPct}`);

  const optUltra = core.analyzeAndOptimizePrompt({
    prompt: 'Sửa padding nút bấm trong ui/styles.css. Áp dụng sửa trực tiếp, ngắn gọn không giải thích dài.',
    plan: 'ultra',
    currentModel: 'gemini-4-hydrogen',
    currentContextTokens: 20_000,
    lang: 'vi'
  });
  assert.strictEqual(optUltra.findings.length, 0);
  assert.strictEqual(optUltra.score, 100);

  // Zero-slop workspace-grounded optimizer checks (v2.2)
  assert.ok(!optBroad.optimizedPrompt.includes('điền tên file'), 'Must NEVER emit placeholder @[điền tên file...]');
  assert.ok(!optBroad.optimizedPrompt.includes('Phạm vi file:'), 'Must NEVER emit robotic template header Phạm vi file:');
  assert.ok(!optBroad.optimizedPrompt.includes('Ràng buộc tiết kiệm quota:'), 'Must NEVER emit robotic bullet wall');

  const optBrowser = core.analyzeAndOptimizePrompt({
    prompt: 'Mở trình duyệt kiểm tra từng trang một trên localhost:3000 (home, pricing, login, settings) và kiểm tra lỗi console từng trang riêng lẻ.',
    plan: 'pro',
    currentModel: 'gemini-4-carbon',
    workspacePath: ROOT,
    lang: 'vi'
  });
  assert.strictEqual(optBrowser.taskType, 'browser_qa');
  assert.strictEqual(optBrowser.recommendedModel.id, 'gemini-4-hydrogen');
  assert.ok(!optBrowser.findings.some((f) => f.id === 'missing_file_anchor'), 'Browser QA must not demand a code file anchor');
  assert.ok(!optBrowser.optimizedPrompt.includes('điền tên file') && !optBrowser.optimizedPrompt.includes('Phạm vi file:'));

  const optMatched = core.analyzeAndOptimizePrompt({
    prompt: 'Chỉnh lại giao diện bảng quota và đổi padding trong dashboard',
    plan: 'pro',
    currentModel: 'gemini-4-neon',
    workspacePath: ROOT,
    lang: 'vi'
  });
  assert.ok(optMatched.suggestedFiles.length >= 4, 'Must index real candidate files from workspace');
  assert.ok(
    optMatched.matchedFiles.some((f) => f.includes('dashboard.js') || f.includes('quota.js') || f.includes('styles.css')),
    `Expected real matched file from repo, got: ${JSON.stringify(optMatched.matchedFiles)}`
  );
  assert.ok(optMatched.optimizedPrompt.includes('@'), `Auto-matched repo file should be anchored with @ in: ${optMatched.optimizedPrompt}`);

  const optPinned = core.analyzeAndOptimizePrompt({
    prompt: 'Tối ưu logic tính toán rò rỉ cache',
    plan: 'ultra',
    currentModel: 'gemini-4-carbon',
    remaining5hPct: 11,
    workspacePath: ROOT,
    pinnedFiles: ['core/quota.js'],
    lang: 'vi'
  });
  assert.strictEqual(optPinned.recommendedModel.id, 'gemini-4-hydrogen', 'Critical <=15% live quota must downgrade to Hydrogen');
  assert.ok(optPinned.optimizedPrompt.includes('@core/quota.js'), 'Pinned file must appear in optimizedPrompt');

  // Dual-pool optimizer check: Claude weekly 15.4% vs Gemini 92% must pick Claude pool & recommend switching to Gemini
  const optClaudeLow = core.analyzeAndOptimizePrompt({
    prompt: 'Refactor module xử lý thanh toán phức tạp trong core/quota.js',
    plan: 'pro',
    currentModel: 'claude-opus-5-5',
    workspacePath: ROOT,
    liveGroups: [
      { id: 'gemini', name: 'Gemini Models', fiveHour: { remainingPct: 95 }, weekly: { remainingPct: 92 } },
      { id: 'claude_gpt', name: 'Claude and GPT models', fiveHour: { remainingPct: 100 }, weekly: { remainingPct: 15.4 } }
    ],
    lang: 'vi'
  });
  assert.strictEqual(optClaudeLow.minRemainingPct, 15.4, 'Claude model must bind to Claude weekly 15.4% pool');
  assert.strictEqual(optClaudeLow.recommendedModel.id, 'gemini-4-hydrogen', 'Critical <=20% Claude weekly must recommend Gemini 4 Hydrogen');
  assert.ok(optClaudeLow.recommendedModel.reasonVi.includes('Gemini Models') && optClaudeLow.recommendedModel.reasonVi.includes('92%'), `Must mention switching to Gemini Models (92%): ${optClaudeLow.recommendedModel.reasonVi}`);

  // Weekly bottleneck milestone alert must NOT attach 5h reset timer
  const weeklyAlert = core.checkMilestoneInlineAlert({
    conversationId: 'conv-weekly-bottleneck-test',
    peakContextTokens: 50000,
    quotaGuard: { mode: 'smart', inlineAlerts: true, compactWarnTokens: 180000 },
    quota: {
      minRemainingPct: 15,
      plan: { label: 'Google AI Pro' },
      window5h: { enabled: true, remainingPct: 100, nextReleaseInMinutes: 190 },
      window7d: { remainingPct: 15, nextReleaseInMinutes: 2880 }
    },
    lang: 'vi'
  });
  assert.ok(weeklyAlert.userMarkdown && weeklyAlert.userMarkdown.includes('15%'), 'Weekly bottleneck <=15% must emit alert');
  assert.ok(!weeklyAlert.userMarkdown.includes('3g 10p'), `Weekly bottleneck alert must NOT cite 5h 3g 10p reset: ${weeklyAlert.userMarkdown}`);
  assert.ok(weeklyAlert.userMarkdown.includes('48g'), `Weekly bottleneck alert should cite weekly 48g reset: ${weeklyAlert.userMarkdown}`);

  // SessionStart Quota Autopilot tests (v2.2)
  const injOff = core.buildSessionStartInjection({ workspaceDir: ROOT, planId: 'pro', quotaGuard: { mode: 'off' } });
  assert.strictEqual(injOff.injected, false);
  assert.strictEqual(injOff.systemMessage, '');

  const injSmart = core.buildSessionStartInjection({
    workspaceDir: ROOT,
    planId: 'plus',
    quotaGuard: { mode: 'smart', injectWorkspaceMap: true, autoTightenLowQuota: true, lowQuotaThresholdPct: 35 },
    minRemainingPct: 80,
    agyFastActive: false
  });
  assert.strictEqual(injSmart.injected, true);
  assert.strictEqual(injSmart.effectiveMode, 'smart');
  assert.ok(injSmart.byteLength <= core.MAX_INJECTION_BYTES, `Injection exceeded byte cap: ${injSmart.byteLength}`);
  assert.ok(injSmart.systemMessage.includes('[Workspace:') && injSmart.systemMessage.includes('plan=plus'));
  assert.strictEqual(injSmart.userMarkdown, '');

  const injEscalated = core.buildSessionStartInjection({
    workspaceDir: ROOT,
    planId: 'pro',
    quotaGuard: { mode: 'smart', autoTightenLowQuota: true, lowQuotaThresholdPct: 35, inlineAlerts: true },
    minRemainingPct: 22,
    agyFastActive: true
  });
  assert.strictEqual(injEscalated.effectiveMode, 'strict', 'Low live quota <=35% must auto-escalate smart -> strict');
  assert.strictEqual(injEscalated.autoEscalated, true);
  assert.ok(!injEscalated.systemMessage.includes('[Workspace:'), 'When agy-fast is active, must skip duplicate Workspace snapshot');
  assert.ok(injEscalated.userMarkdown.includes('22%'));

  // Forensics & Pacing verification on synthetic 7d session
  const tmpForensicsHome = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-forensics-'));
  try {
    const fLogs = path.join(tmpForensicsHome, 'antigravity', 'brain', 'conv-forensics-1', '.system_generated', 'logs');
    fs.mkdirSync(fLogs, { recursive: true });
    const t0 = Date.now() - 15 * 60_000;
    const t1 = t0 + 30_000;        // 30s later, well-aligned cache
    const t2 = t1 + 8 * 60_000;    // 8m idle gap -> cache break!
    const t3 = t2 + 25_000;        // Heavy Carbon short 0-tool turn
    fs.writeFileSync(
      path.join(fLogs, 'transcript.jsonl'),
      [
        JSON.stringify({ type: 'USER_INPUT', created_at: new Date(t0).toISOString(), content: 'Check module' }),
        JSON.stringify({
          type: 'PLANNER_RESPONSE',
          created_at: new Date(t0).toISOString(),
          model: 'gemini-4-neon',
          tool_calls: [{ name: 'read_file' }, { name: 'read_file' }],
          input_tokens: 35000,
          cache_read_tokens: 150000,
          output_tokens: 600
        }),
        JSON.stringify({
          type: 'PLANNER_RESPONSE',
          created_at: new Date(t1).toISOString(),
          model: 'gemini-4-neon',
          tool_calls: [{ name: 'edit_file' }],
          input_tokens: 4000,
          cache_read_tokens: 185000,
          output_tokens: 500
        }),
        JSON.stringify({
          type: 'PLANNER_RESPONSE',
          created_at: new Date(t2).toISOString(),
          model: 'gemini-4-neon',
          tool_calls: [{ name: 'read_file', args: { Path: 'd:/screen.png' } }],
          input_tokens: 190000,
          cache_read_tokens: 0,
          output_tokens: 450
        }),
        JSON.stringify({
          type: 'PLANNER_RESPONSE',
          created_at: new Date(t3).toISOString(),
          model: 'gemini-4-carbon',
          tool_calls: [],
          input_tokens: 2000,
          cache_read_tokens: 190000,
          output_tokens: 120
        })
      ].join('\n') + '\n',
      'utf8'
    );
    const fq = core.getQuotaStatus({
      plan: 'pro',
      geminiHome: tmpForensicsHome,
      quotaStatePath: path.join(tmpForensicsHome, 'quota.json'),
      configPath: path.join(tmpForensicsHome, 'pricing.json')
    });
    assert.ok(fq.forensics.cacheBreakCount >= 1, 'Must detect >5m idle KV cache break');
    assert.strictEqual(fq.forensics.idleGapBreaks, 1);
    assert.strictEqual(fq.forensics.multimodalHighCtxCount, 1, 'Must detect >150K direct image read_file');
    assert.strictEqual(fq.forensics.heavyShortTurns, 1, 'Must detect short 0-tool Carbon turn');
    assert.ok(fq.forensics.overCompactSteps >= 3, 'Must count steps above Pro 180K compact threshold');
    assert.ok(fq.forensics.recoverableTotalUsd > 0);
  } finally {
    fs.rmSync(tmpForensicsHome, { recursive: true, force: true });
  }

  console.log(`[PASS] quota v2.2 forensics, autopilot & zero-slop workspace optimizer tests (broad savings=${optBroad.estimate.savingsPct.toFixed(0)}%)`);
}

async function testRosterAndAssets() {
  const expectedStates = ['idle', 'walk1', 'walk2', 'typing', 'peek', 'thinking', 'working', 'happy', 'alert', 'sleep', 'butt', 'shy'];
  const expectedBots = ['shin-shiro', 'shin-dino', 'anime-yuki', 'anime-ren', 'anime-paimon', 'anime-elysia', 'anime-pompom'];

  const spritesMod = await import('../ui/pet-sprites.js');
  assert.deepStrictEqual(spritesMod.PET_STATES, expectedStates, 'PET_STATES must match canonical 12 poses');
  assert.strictEqual(spritesMod.PET_FRAME_SIZE, 224, 'PET_FRAME_SIZE must be 224');
  assert.deepStrictEqual(Object.keys(spritesMod.PET_SHEETS).sort(), [...expectedBots].sort());
  assert.ok(spritesMod.PET_SHEETS['anime-yuki'].startsWith('data:image/svg+xml'), 'anime-yuki must use pure Vector SVG strip');
  assert.ok(spritesMod.PET_SHEETS['anime-ren'].startsWith('data:image/svg+xml'), 'anime-ren must use pure Vector SVG strip');
  assert.ok(spritesMod.PET_SHEETS['anime-paimon'].startsWith('data:image/webp'), 'anime-paimon must use full-body studio WebP strip');
  assert.ok(spritesMod.PET_SHEETS['anime-elysia'].startsWith('data:image/webp'), 'anime-elysia must use full-body studio WebP strip');
  assert.ok(spritesMod.PET_SHEETS['anime-pompom'].startsWith('data:image/webp'), 'anime-pompom must use full-body studio WebP strip');

  const rosterMod = await import('../ui/pet-roster.js');
  assert.strictEqual(rosterMod.DEFAULT_PET_ID, 'shin-shiro');
  assert.strictEqual(rosterMod.PET_ROSTER.length, 7);

  for (const botId of expectedBots) {
    const ovalRes = rosterMod.getPetDialogue({
      botId,
      pose: 'idle',
      live: {
        todayCostUsd: 1.25,
        todayCostVnd: 32500,
        todaySteps: 18,
        sessionCostUsd: 0.42,
        sessionCostVnd: 10900,
        sessionSteps: 6,
        currentContextTokens: 240000,
        cacheHitRate: 91.5,
        cacheSavingsUsd: 4.8,
        cacheSavingsVnd: 125000,
        activeProjectName: 'skill-cost',
        quota5hPct: 12,
        quota5hRemainingPct: 88,
        quota5hResetIn: '3g 28p',
        quotaSource: 'antigravity_live'
      },
      lang: 'vi'
    });
    assert.strictEqual(ovalRes.bubbleStyle, 'oval');
    assert.ok(ovalRes.text && !/quota 5h 12%/i.test(ovalRes.text), `Dialogue must never emit ambiguous 'quota 5h 12%': ${ovalRes.text}`);

    const workingRes = rosterMod.getPetDialogue({
      botId,
      pose: 'working',
      live: {
        activeTool: 'edit_file',
        turnToolCount: 14,
        sessionSteps: 14,
        sessionCostVnd: 28000,
        currentContextTokens: 185000,
        cacheHitRate: 89.2,
        activeModelLabel: 'Gemini 4 Neon'
      },
      lang: 'vi'
    });
    assert.ok(workingRes.text.includes('edit_file') && workingRes.text.includes('#14'), `Working dialogue must ground in live tool & step: ${workingRes.text}`);

    const happyTurnRes = rosterMod.getPetDialogue({
      botId,
      pose: 'happy',
      live: {
        phase: 'done_happy',
        lastTurnSteps: 3,
        lastTurnCostUsd: 0.12,
        lastTurnCostVnd: 3120,
        sessionCostVnd: 19500,
        quota5hRemainingPct: 92,
        quotaSource: 'antigravity_live'
      },
      lang: 'vi'
    });
    assert.strictEqual(happyTurnRes.bubbleStyle, 'burst');
    assert.ok(happyTurnRes.text.includes('3 bước') && happyTurnRes.text.includes('còn 92%'), `Done-happy dialogue must cite turn steps and remaining quota: ${happyTurnRes.text}`);

    const jaggedRes = rosterMod.getPetDialogue({
      botId,
      pose: 'peek',
      live: {
        todayCostUsd: 4.5,
        todayCostVnd: 117000,
        quota5hPct: 88,
        quota5hRemainingPct: 12,
        promptPeek: { isLiveDraft: true, bubbleKind: 'jagged', burnLevel: 'high', topFindingId: 'broad_scope' }
      },
      lang: 'vi'
    });
    assert.strictEqual(jaggedRes.bubbleStyle, 'jagged');

    // Weekly low-quota bottleneck (e.g. Claude 5h=100%, weekly=15%) must cite weekly pool and NOT attach 5h reset timer!
    const weeklyLowAlert = rosterMod.getPetDialogue({
      botId,
      pose: 'alert',
      live: {
        quotaSource: 'antigravity_live',
        quotaGroupLabel: 'Claude',
        quota5hPct: 0,
        quota5hRemainingPct: 100,
        quota7dPct: 85,
        quota7dRemainingPct: 15,
        reset5hMinutes: 190,
        todayCostVnd: 120000,
        modelLabel: 'Claude Opus 5.5'
      },
      lang: 'vi'
    });
    assert.strictEqual(weeklyLowAlert.bubbleStyle, 'jagged');
    assert.ok(weeklyLowAlert.text.includes('tuần Claude') && weeklyLowAlert.text.includes('15%'), `Weekly low alert must name 'tuần Claude' and '15%': ${weeklyLowAlert.text}`);
    assert.ok(!weeklyLowAlert.text.includes('3g 10p'), `Weekly low alert must NOT attach 5h reset timer: ${weeklyLowAlert.text}`);

    // Stale promptPeek (> 20s old) must NEVER shout jagged warning during peek/typing!
    const stalePeekRes = rosterMod.getPetDialogue({
      botId,
      pose: 'peek',
      live: {
        todayCostUsd: 0.5,
        todayCostVnd: 13000,
        quota5hPct: 10,
        quota5hRemainingPct: 90,
        promptPeek: { hasPrompt: true, promptAgeSeconds: 180, bubbleKind: 'jagged', burnLevel: 'high', topFindingId: 'broad_scope' }
      },
      lang: 'vi'
    });
    assert.strictEqual(stalePeekRes.bubbleStyle, 'oval', `Stale promptPeek must NOT trigger jagged warning for ${botId}`);
  }

  const ovAssetsDir = path.join(ROOT, 'overlay', 'assets');
  assert.ok(fs.existsSync(path.join(ovAssetsDir, 'roster.json')), 'overlay/assets/roster.json missing');
  for (const botId of expectedBots) {
    for (const st of expectedStates) {
      assert.ok(fs.existsSync(path.join(ovAssetsDir, botId, `${st}.png`)), `overlay/assets/${botId}/${st}.png missing`);
    }
  }
  for (const removedId of ['shin-croc', 'shin-pajama', 'anime-hutao', 'anime-march7']) {
    assert.ok(!fs.existsSync(path.join(ovAssetsDir, removedId)), `Removed skin overlay/assets/${removedId} must be purged`);
  }

  console.log('[PASS] roster, stale-peek guard & asset integrity tests (7 built-in Studio Chibis x 12 poses)');
}

function testPetMigrationAndPromptPeek() {
  assert.strictEqual(core.DEFAULT_PET.skin, 'shin-shiro');
  assert.strictEqual(core.DEFAULT_PET.mode, 'panel');
  assert.ok(!('petdexSlug' in core.DEFAULT_PET) && !('hasCustomSprite' in core.DEFAULT_PET), 'DEFAULT_PET must have zero Petdex/custom fields');
  assert.strictEqual(core.sanitizePet({ skin: 'nyx' }).skin, 'shin-shiro');
  assert.strictEqual(core.sanitizePet({ skin: 'petdex', petdexSlug: 'kabi' }).skin, 'shin-shiro');
  assert.strictEqual(core.sanitizePet({ skin: 'custom' }).skin, 'shin-shiro');
  assert.strictEqual(core.sanitizePet({ skin: 'poco' }).skin, 'shin-shiro');
  assert.strictEqual(core.sanitizePet({ skin: 'shin-croc' }).skin, 'shin-shiro', 'Retired shin-croc must migrate cleanly to shin-shiro');
  assert.strictEqual(core.sanitizePet({ skin: 'shin-pajama' }).skin, 'shin-dino', 'Retired shin-pajama must migrate cleanly to shin-dino');
  assert.strictEqual(core.sanitizePet({ skin: 'bubu' }).skin, 'shin-dino');
  assert.strictEqual(core.sanitizePet({ skin: 'anime-hutao' }).skin, 'anime-paimon', 'Bust-only anime-hutao must migrate cleanly to full-body anime-paimon');
  assert.strictEqual(core.sanitizePet({ skin: 'anime-march7' }).skin, 'anime-elysia', 'Bust-only anime-march7 must migrate cleanly to full-body anime-elysia');
  assert.strictEqual(core.sanitizePet({ skin: 'anime-paimon' }).skin, 'anime-paimon');
  assert.strictEqual(core.sanitizePet({ skin: 'anime-elysia' }).skin, 'anime-elysia');
  assert.strictEqual(core.sanitizePet({ skin: 'anime-pompom' }).skin, 'anime-pompom');
  assert.strictEqual(core.sanitizePet({ mode: 'window' }).mode, 'window');

  const caps = core.getPlatformCapabilities();
  assert.strictEqual(caps.platform, process.platform);
  assert.strictEqual(typeof caps.windowOverlaySupported, 'boolean');

  // Synthetic fresh vs stale promptPeek verification
  const tmpGemini = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-pet-peek-'));
  try {
    const logsDir = path.join(tmpGemini, 'antigravity', 'brain', 'test-conv-1', '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    const tp = path.join(logsDir, 'transcript.jsonl');

    // 1. Fresh prompt (0s old) -> hasPrompt = true, jagged
    const nowIso = new Date().toISOString();
    fs.writeFileSync(
      tp,
      [
        JSON.stringify({
          type: 'USER_INPUT',
          created_at: nowIso,
          content: '<ADDITIONAL_METADATA>secret</ADDITIONAL_METADATA><USER_REQUEST>Giúp mình refactor toàn bộ dự án và fix tất cả lỗi ngay bây giờ</USER_REQUEST>'
        }),
        JSON.stringify({
          type: 'PLANNER_RESPONSE',
          created_at: nowIso,
          model: 'gemini-4-carbon',
          input_tokens: 50000,
          cache_read_tokens: 260000,
          output_tokens: 400
        })
      ].join('\n') + '\n',
      'utf8'
    );
    const freshLive = core.getLivePetState({ geminiHome: tmpGemini, includeQuota: false });
    assert.strictEqual(freshLive.currentContextTokens, 310000);
    assert.strictEqual(freshLive.promptPeek.hasPrompt, true, 'Fresh <=20s prompt must set hasPrompt = true');
    assert.strictEqual(freshLive.promptPeek.bubbleKind, 'jagged');

    // 2. Stale prompt (120s old) -> hasPrompt = false, oval
    const oldIso = new Date(Date.now() - 120_000).toISOString();
    fs.writeFileSync(
      tp,
      [
        JSON.stringify({
          type: 'USER_INPUT',
          created_at: oldIso,
          content: '<USER_REQUEST>Giúp mình refactor toàn bộ dự án và fix tất cả lỗi ngay bây giờ</USER_REQUEST>'
        }),
        JSON.stringify({
          type: 'PLANNER_RESPONSE',
          created_at: oldIso,
          model: 'gemini-4-carbon',
          input_tokens: 50000,
          cache_read_tokens: 260000,
          output_tokens: 400
        })
      ].join('\n') + '\n',
      'utf8'
    );
    const staleLive = core.getLivePetState({ geminiHome: tmpGemini, includeQuota: false });
    assert.strictEqual(staleLive.promptPeek.hasPrompt, false, 'Prompts >20s old must set promptPeek.hasPrompt = false');
    assert.strictEqual(staleLive.promptPeek.bubbleKind, 'oval', 'Stale prompts must reset bubbleKind to oval');
  } finally {
    fs.rmSync(tmpGemini, { recursive: true, force: true });
  }

  console.log('[PASS] pet capabilities & fresh/stale promptPeek contract tests');
}

function testUiIntegrity() {
  const dashSrc = fs.readFileSync(path.join(ROOT, 'ui', 'dashboard.js'), 'utf8');
  const petSrc = fs.readFileSync(path.join(ROOT, 'ui', 'pet-widget.js'), 'utf8');
  const rosterSrc = fs.readFileSync(path.join(ROOT, 'ui', 'pet-roster.js'), 'utf8');
  const spritesSrc = fs.readFileSync(path.join(ROOT, 'ui', 'pet-sprites.js'), 'utf8');
  const accSrc = fs.readFileSync(path.join(ROOT, 'ui', 'pet-accessories.js'), 'utf8');
  const studioSrc = fs.readFileSync(path.join(ROOT, 'ui', 'chibi-studio.js'), 'utf8');
  const makerSrc = fs.readFileSync(path.join(ROOT, 'ui', 'chibi-avatar-maker.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'ui', 'styles.css'), 'utf8');
  const tplSrc = fs.readFileSync(path.join(ROOT, 'ui', 'template.html'), 'utf8');
  const pkgSrc = fs.readFileSync(path.join(ROOT, 'ide-extension', 'package.json'), 'utf8');

  const serverSrc = fs.readFileSync(path.join(ROOT, 'plugin', 'src', 'server.mjs'), 'utf8');
  const extSrc = fs.readFileSync(path.join(ROOT, 'ide-extension', 'src', 'extension.js'), 'utf8');
  const petCoreSrc = fs.readFileSync(path.join(ROOT, 'core', 'pet.js'), 'utf8');

  const petdexRe = /petdex|browse_petdex|get_pet_sprite|save_pet_sprite/i;
  for (const [label, src] of [
    ['ui/dashboard.js', dashSrc],
    ['ui/pet-widget.js', petSrc],
    ['ui/pet-roster.js', rosterSrc],
    ['ui/pet-accessories.js', accSrc.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, '')],
    ['ui/chibi-studio.js', studioSrc],
    ['ui/chibi-avatar-maker.js', makerSrc],
    ['ui/styles.css', cssSrc],
    ['plugin/src/server.mjs', serverSrc],
    ['ide-extension/src/extension.js', extSrc],
    ['core/pet.js', petCoreSrc]
  ]) {
    assert.ok(!petdexRe.test(src), `${label} must have zero Petdex or custom sprite references`);
  }
  assert.ok(!dashSrc.includes('ultra5x') && !dashSrc.includes('ultra20x'), 'ui/dashboard.js must use official Google AI Ultra plan ID');
  assert.ok(!/persistPet\(\{\s*skin:\s*sk\s*,\s*enabled:\s*true\s*\}/.test(dashSrc), 'Changing skin must NEVER force enabled: true when Chibi is turned off');
  assert.ok(!/registerTool\(\s*'get_live_stamp'[\s\S]{0,500}launchAntigravityOverlay/.test(serverSrc), 'get_live_stamp must NEVER spawn AntigravityChibiOverlay.exe on 1.4s poll ticks');
  assert.ok(/\.pet-stage\.hidden\s*\{[\s\S]{0,120}display:\s*none\s*!important/.test(cssSrc), '.pet-stage.hidden must use display: none !important so hidden bubble never intercepts bottom-right clicks');
  assert.ok(!petSrc.includes('onOpenSettings()'), 'Speech bubble click must never hijack tab navigation to Settings');
  assert.ok(!/<select\b/i.test(dashSrc) && !/<select\b/i.test(petSrc) && !/<select\b/i.test(rosterSrc) && !/<select\b/i.test(makerSrc), 'Zero native <select> tags');

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.ok(!emojiRe.test(dashSrc) && !emojiRe.test(petSrc) && !emojiRe.test(rosterSrc) && !emojiRe.test(spritesSrc) && !emojiRe.test(accSrc) && !emojiRe.test(studioSrc) && !emojiRe.test(makerSrc) && !emojiRe.test(cssSrc), 'Zero emojis');

  const spritesNonBase64 = spritesSrc.replace(/data:image\/webp;base64,[A-Za-z0-9+/=]+/g, '');
  const nyxRe = /nyx/i;
  assert.ok(!nyxRe.test(dashSrc) && !nyxRe.test(petSrc) && !nyxRe.test(rosterSrc) && !nyxRe.test(makerSrc) && !nyxRe.test(cssSrc) && !nyxRe.test(pkgSrc) && !nyxRe.test(spritesNonBase64), 'Zero nyx references');

  const ovPath = path.join(ROOT, 'overlay', 'AntigravityChibiOverlay.cs');
  const ovSrc = fs.readFileSync(ovPath, 'utf8');
  assert.ok(!emojiRe.test(ovSrc) && !nyxRe.test(ovSrc) && !petdexRe.test(ovSrc));
  assert.ok(!/\b(SetWindowsHookEx|GetAsyncKeyState|GetKeyboardState)\b/.test(ovSrc), 'Zero OS keyboard hooks');
  assert.ok(ovSrc.includes('WS_EX_NOACTIVATE') && ovSrc.includes('DwmGetWindowAttribute') && ovSrc.includes('IsAntigravityHostWindow'));
  assert.ok(
    ovSrc.includes('GetAncestor') &&
    ovSrc.includes('ResolveForegroundAntigravityWindow') &&
    ovSrc.includes('AssertTopmostNoActivate') &&
    ovSrc.includes('SetWindowPos') &&
    ovSrc.includes('GetCursorInfo') &&
    ovSrc.includes('_scrollCooldownUntilUtc') &&
    ovSrc.includes('_transcriptWatcher') &&
    ovSrc.includes('NormalizeCompactTranscriptPath') &&
    ovSrc.includes('DecodePixelWidth') &&
    ovSrc.includes('EnsureBotSpritesLoaded') &&
    ovSrc.includes('WriteOverlayIntent'),
    'Overlay v2.1 must include WebView2 ancestor resolution, Win32 SetWindowPos topmost, anti-scroll typing guards, transcript watcher, lazy sprites, and WriteOverlayIntent'
  );
  assert.ok(!ovSrc.includes('File.WriteAllText(_pricingPath') && !ovSrc.includes('File.Copy(tmp, _pricingPath') && !ovSrc.includes('File.Replace(tmp, _pricingPath'), 'Overlay must be strictly read-only on pricing.json');

  // Preserve exact .quota-strip layout
  assert.ok(dashSrc.includes('quota-strip-bars') && cssSrc.includes('.quota-strip-bars'), 'Overview quota strip must preserve structured CSS grid bars');
  assert.ok(tplSrc.includes('id="portal-root"') && tplSrc.includes('id="pet-root"') && tplSrc.includes('id="scene-img"'));

  const appHtmlPath = path.join(ROOT, 'plugin', 'dist', 'app.html');
  assert.ok(fs.existsSync(appHtmlPath) && fs.statSync(appHtmlPath).size < 5_000_000);

  if (process.platform === 'win32') {
    assert.ok(fs.existsSync(path.join(ROOT, 'dist', 'AntigravityChibiOverlay', 'AntigravityChibiOverlay.exe')), 'dist overlay exe missing');
    assert.ok(fs.existsSync(path.join(ROOT, 'plugin', 'dist', 'overlay', 'AntigravityChibiOverlay.exe')), 'Self-contained plugin/dist/overlay/AntigravityChibiOverlay.exe missing');
    assert.ok(fs.existsSync(path.join(ROOT, 'plugin', 'dist', 'overlay', 'assets', 'roster.json')), 'Self-contained plugin/dist/overlay/assets/roster.json missing');
    assert.ok(fs.existsSync(path.join(ROOT, 'plugin', 'dist', 'overlay', 'assets', 'sockets.json')), 'Self-contained plugin/dist/overlay/assets/sockets.json missing');
    for (const accId of ['bit-drone', 'holo-hud', 'aether-ring', 'kitsune-flame', 'pixel-ghost', 'prism-crystal', 'mecha-wing', 'orbital-sat']) {
      assert.ok(fs.existsSync(path.join(ROOT, 'plugin', 'dist', 'overlay', 'assets', 'accessories', `${accId}.png`)), `Bundled overlay companion module ${accId}.png missing`);
    }
    for (const fontFile of ['Mali-SemiBold.ttf', 'Mali-Bold.ttf', 'Mali-SemiBoldItalic.ttf']) {
      assert.ok(fs.existsSync(path.join(ROOT, 'plugin', 'dist', 'overlay', 'assets', 'fonts', fontFile)), `Bundled overlay comic font ${fontFile} missing`);
    }
    for (const oldToy of ['duck', 'sprout', 'crown', 'wizard']) {
      assert.ok(!fs.existsSync(path.join(ROOT, 'plugin', 'dist', 'overlay', 'assets', 'accessories', `${oldToy}.png`)), `Legacy toy accessory ${oldToy}.png must be purged from plugin/dist/overlay`);
    }
  }

  const overlaySrcV255 = fs.readFileSync(path.join(ROOT, 'overlay', 'AntigravityChibiOverlay.cs'), 'utf8');
  assert.ok(overlaySrcV255.includes('UTF8_NO_BOM = new UTF8Encoding(false)'), 'Overlay must write UTF-8 without BOM');
  assert.ok(overlaySrcV255.includes('MoveFileEx'), 'Overlay must use atomic MoveFileEx for overlay JSON files');
  assert.ok(overlaySrcV255.includes('OVERLAY_REV = 266'), 'Overlay revision must match rev 266');
  const cbOrderIdx = overlaySrcV255.indexOf('cbMs > _lastCustomBotsMs');
  const prOrderIdx = overlaySrcV255.indexOf('prSyncMs > _lastPricingSyncMs');
  assert.ok(cbOrderIdx > 0 && prOrderIdx > cbOrderIdx, 'PollPhaseFile must reload custom bots BEFORE pricing sync so new u-* skins hot-load immediately');
  assert.ok(overlaySrcV255.includes('_lastSysRamPct >= 97 && ramMb > softLimit * 0.9'), 'RAM governor must not evict squad on host RAM pressure alone when overlay is within budget');

  // Verify packaged plugin ZIP uses strictly POSIX forward-slash paths (zero backslashes!)
  const pkgVer = JSON.parse(fs.readFileSync(path.join(ROOT, 'plugin', 'plugin.json'), 'utf8')).version;
  const pluginZipPath = path.join(ROOT, 'dist', `token-cost-plugin-${pkgVer}.zip`);
  if (fs.existsSync(pluginZipPath)) {
    const zbuf = fs.readFileSync(pluginZipPath);
    let eocdOff = -1;
    for (let i = zbuf.length - 22; i >= Math.max(0, zbuf.length - 65557); i--) {
      if (zbuf.readUInt32LE(i) === 0x06054b50) { eocdOff = i; break; }
    }
    assert.ok(eocdOff >= 0, 'Plugin ZIP must have valid EOCD');
    const cdSize = zbuf.readUInt32LE(eocdOff + 12);
    const cdOff = zbuf.readUInt32LE(eocdOff + 16);
    const zipNames = [];
    let p = cdOff;
    while (p < cdOff + cdSize) {
      assert.strictEqual(zbuf.readUInt32LE(p), 0x02014b50, 'Invalid ZIP central directory header');
      const nLen = zbuf.readUInt16LE(p + 28);
      const exLen = zbuf.readUInt16LE(p + 30);
      const cLen = zbuf.readUInt16LE(p + 32);
      zipNames.push(zbuf.slice(p + 46, p + 46 + nLen).toString('utf8'));
      p += 46 + nLen + exLen + cLen;
    }
    const backslashes = zipNames.filter((n) => n.includes('\\'));
    assert.strictEqual(backslashes.length, 0, `Plugin ZIP must contain 0 backslash paths, found: ${backslashes.slice(0, 5).join(', ')}`);
    for (const reqZipEntry of ['plugin.json', 'dist/server.cjs', 'dist/app.html', 'hooks/track-cost.cjs']) {
      assert.ok(zipNames.includes(reqZipEntry), `Plugin ZIP missing POSIX entry: ${reqZipEntry}`);
    }
  }
  assert.ok(
    overlaySrcV255.includes('class WindowProjectRouter') &&
    overlaySrcV255.includes('--self-test-routing') &&
    overlaySrcV255.includes('SelectQuotaGroupForModel') &&
    overlaySrcV255.includes('ShouldHideForOtherProjectWindow'),
    'Overlay rev 265 must include WindowProjectRouter (HWND binding), --self-test-routing, and per-model-group quota selection'
  );
  assert.ok(
    dashSrc.includes('applyDashboardProjectFilter') &&
    dashSrc.includes('setChibiProjectLock') &&
    dashSrc.includes('data-quota-group') &&
    dashSrc.includes('data-budget-clear') &&
    dashSrc.includes("state.tab !== 'chibi'"),
    'ui/dashboard.js must include decoupled filter, interactive quota pool switcher, budget clear button, and Chibi Studio panel-pet auto-hide'
  );
  assert.deepStrictEqual(
    core.sanitizePet({ skin: 'anime-paimon', squad: ['anime-paimon', 'anime-elysia', 'anime-elysia', 'shin-dino'] }).squad,
    ['anime-elysia', 'shin-dino'],
    'sanitizePet must deduplicate squad and exclude primary leader skin'
  );
  if (process.platform === 'win32') {
    const ovExe = path.join(ROOT, 'plugin', 'dist', 'overlay', 'AntigravityChibiOverlay.exe');
    const routingOut = execFileSync(ovExe, ['--self-test-routing'], { encoding: 'utf8', timeout: 10000 });
    assert.ok(routingOut.includes('SELF_TEST_ROUTING_PASS'), `Overlay --self-test-routing failed: ${routingOut}`);
  }
  assert.ok(overlaySrcV255.includes('GetDisplayDpiScale') && overlaySrcV255.includes('BitmapScalingMode.HighQuality'), 'Overlay must use DPI-aware HD decode and HighQuality Fant scaling');
  assert.ok(overlaySrcV255.includes('RenderMode.SoftwareOnly'), 'Overlay must disable DirectX 9 MILCore via SoftwareOnly to slash RAM');
  assert.ok(overlaySrcV255.includes('GlobalMemoryStatusEx') && overlaySrcV255.includes('SetProcessWorkingSetSize'), 'Overlay must sense host RAM load and compact WorkingSet');
  const mcpCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'plugin', 'mcp_config.json'), 'utf8'));
  assert.ok(mcpCfg.mcpServers.token_cost_mcp.args.includes('--max-old-space-size=96'), 'MCP server must cap V8 old-space to 96 MB');
  const studioSrcV255 = fs.readFileSync(path.join(ROOT, 'ui', 'chibi-studio.js'), 'utf8');
  assert.ok(studioSrcV255.includes('hasCleanGridSeparators'), 'chibi-studio.js must guard against false-positive 2x2 slicing on single images');
  const exprSrcV2 = fs.readFileSync(path.join(ROOT, 'ui', 'chibi-expression-engine.js'), 'utf8');
  assert.ok(exprSrcV2.includes('detectFaceLandmarksCV') && exprSrcV2.includes('paintSurgicalPatch') && exprSrcV2.includes('EYE_STYLES'), 'chibi-expression-engine.js must export CV eye-pair detector and surgical face patcher');

  console.log('[PASS] UI & Overlay v2.5 integrity tests (self-contained plugin/dist/overlay + 8 pure-RGBA companion modules verified)');
}

async function testChibiAtelier() {
  const accMod = await import(pathToFileURL(path.join(ROOT, 'ui', 'pet-accessories.js')).href);
  const makerMod = await import(pathToFileURL(path.join(ROOT, 'ui', 'chibi-avatar-maker.js')).href);
  assert.strictEqual(accMod.PET_ACCESSORIES.length, 9, 'Expected none + 8 orbital companion modules');
  assert.strictEqual(accMod.PET_BUBBLE_THEMES.length, 5, 'Expected 5 HUD bubble themes');
  assert.strictEqual(accMod.PET_FX_STYLES.length, 5, 'Expected 5 vector FX trails');
  assert.strictEqual(accMod.PET_AURA_STYLES.length, 4, 'Expected 4 ground aura styles');
  assert.strictEqual(makerMod.AVATAR_PRESETS.length, 6, 'Expected 6 curated modular presets');
  assert.strictEqual(makerMod.AVATAR_ARCHETYPES.length, 4, 'Expected 4 modular avatar archetypes');
  assert.strictEqual(makerMod.AVATAR_HEAD_STYLES.length, 6, 'Expected 6 modular head styles');
  assert.strictEqual(makerMod.AVATAR_OUTFITS.length, 5, 'Expected 5 modular outfit silhouettes');
  assert.strictEqual(makerMod.AVATAR_EYE_STYLES.length, 5, 'Expected 5 modular eye/visor styles');
  assert.strictEqual(makerMod.AVATAR_MOUTH_STYLES.length, 5, 'Expected 5 modular mouth styles');
  assert.strictEqual(makerMod.AVATAR_GEAR_PROPS.length, 5, 'Expected 5 modular signature props');
  assert.strictEqual(makerMod.AVATAR_COLOR_PRESETS.length, 6, 'Expected 6 designer color palettes');
  assert.strictEqual(makerMod.GENZ_VIBE_CHIPS.length, 6, 'Expected 6 Gen Z Vibe chips');
  const kitsuneVibe = makerMod.parseGenZVibeToSpec('hồ ly tóc trắng áo đỏ cầm kiếm katana');
  assert.strictEqual(kitsuneVibe.spec.headStyle, 'kitsune');
  assert.strictEqual(kitsuneVibe.spec.gearProp, 'katana');
  const yukiSvg = makerMod.renderAnimeChibiSvg(makerMod.ANIME_BUILTIN_SPECS['anime-yuki'], 'happy');
  assert.ok(yukiSvg.startsWith('<svg ') && yukiSvg.endsWith('</svg>'), 'Anime SVG engine must return valid SVG markup');
  const ssrfBlocked = await core.fetchRemoteChibiImage('https://127.0.0.1/secret.png');
  assert.strictEqual(ssrfBlocked.ok, false, 'SSRF loopback IP must be rejected');
  const httpBlocked = await core.fetchRemoteChibiImage('http://example.com/a.png');
  assert.strictEqual(httpBlocked.ok, false, 'Non-HTTPS URLs must be rejected');
  for (const botId of ['shin-shiro', 'shin-dino', 'anime-yuki', 'anime-ren', 'anime-paimon', 'anime-elysia', 'anime-pompom']) {
    assert.ok(accMod.BOT_CROWN_SOCKETS[botId]?.idle?.length === 2, `Missing measured socket for ${botId}`);
  }

  // Wardrobe, rigging offsets, legacy accessory migration & custom u-* skin sanitization
  const san = core.sanitizePet({
    skin: 'u-meo-dev',
    accessory: 'bit-drone',
    accOffsetX: -0.12,
    accOffsetY: 0.08,
    accScale: 1.25,
    fxStyle: 'sakura',
    bubbleTheme: 'cyber-frost',
    auraStyle: 'prism',
    squad: ['anime-paimon', 'anime-elysia', 'anime-pompom', 'anime-yuki', 'anime-ren', 'shin-dino', 'shin-shiro'],
    ramLimitMb: 999,
    customName: 'Zero-Day',
    customCatchphrase: 'Giữ chặt từng đồng quota!'
  });
  assert.strictEqual(san.skin, 'u-meo-dev');
  assert.strictEqual(san.squad.length, 4, 'Squad extra companions must be hard-capped to 4 (max 5 Chibis total)');
  assert.strictEqual(san.ramLimitMb, 180, 'ramLimitMb must clamp to safe upper bound 180 MB');
  assert.strictEqual(core.sanitizePet({ ramLimitMb: 20 }).ramLimitMb, 60, 'ramLimitMb must clamp to lower bound 60 MB');

  const exprMod = await import(pathToFileURL(path.join(ROOT, 'ui', 'chibi-expression-engine.js')).href);
  assert.strictEqual(exprMod.EXPRESSION_MODES.length, 3, 'Expected 3 expression modes');
  assert.strictEqual(exprMod.RIG_PRESETS.length, 3, 'Expected 3 character rig presets');
  assert.strictEqual(typeof exprMod.synthesizeExpressiveChibiPose, 'function');

  const ovCs = fs.readFileSync(path.join(ROOT, 'overlay', 'AntigravityChibiOverlay.cs'), 'utf8');
  assert.ok(ovCs.includes('#32770') && ovCs.includes('CabinetWClass') && ovCs.includes('IsSystemOrFileDialogWindow'), 'Overlay must reject File Explorer / #32770 dialogs');
  assert.ok(ovCs.includes('MAX_SPAWNED_CHIBIS = 5') && ovCs.includes('TickMemoryGovernor') && ovCs.includes('SquadCompanionWindow'), 'Overlay must include 5-Chibi Squad & RAM Governor');
  assert.strictEqual(san.accessory, 'bit-drone');
  assert.strictEqual(san.accOffsetX, -0.12);
  assert.strictEqual(san.accOffsetY, 0.08);
  assert.strictEqual(san.accScale, 1.25);
  assert.strictEqual(san.fxStyle, 'sakura');
  assert.strictEqual(san.bubbleTheme, 'cyber-frost');
  assert.strictEqual(san.auraStyle, 'prism');
  assert.strictEqual(san.customName, 'Zero-Day');
  assert.strictEqual(san.customCatchphrase, 'Giữ chặt từng đồng quota!');

  const legacyMigrated = core.sanitizePet({ accessory: 'halo' });
  assert.strictEqual(legacyMigrated.accessory, 'aether-ring', 'Legacy halo accessory must migrate cleanly to aether-ring');
  assert.strictEqual(core.sanitizePet({ accessory: 'ufo' }).accessory, 'bit-drone');
  assert.strictEqual(core.sanitizePet({ accessory: 'crown' }).accessory, 'prism-crystal');

  // Custom Chibi disk lifecycle + 12-pose overlay PNG materialization + .chibipack export
  const tmpGem = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-atelier-'));
  try {
    const samplePngB64 = fs.readFileSync(path.join(ROOT, 'overlay', 'assets', 'accessories', 'bit-drone.png')).toString('base64');
    const sampleDataUrl = `data:image/png;base64,${samplePngB64}`;
    const saved = core.saveCustomChibi(
      {
        name: 'Vịt Vàng Dev',
        subtitle: 'Trợ lý tự tạo',
        accent: '#F59E0B',
        catchphrase: 'Quạc quạc giữ chặt cache!',
        thumbDataUrl: sampleDataUrl,
        sheetDataUrl: sampleDataUrl,
        frames: { idle: sampleDataUrl },
        sockets: { idle: [0.51, 0.09] },
        modularSpec: { headStyle: 'twintail', hairColor: '#22D3EE', hairTipColor: '#EC4899', eyeColor: '#06B6D4' }
      },
      { geminiHome: tmpGem }
    );
    assert.ok(saved.ok && saved.item.id.startsWith('u-'), 'saveCustomChibi must generate u-* ID');
    const cid = saved.item.id;
    const loadedBack = core.getCustomChibi(cid, { geminiHome: tmpGem });
    assert.strictEqual(loadedBack?.modularSpec?.hairTipColor, '#EC4899', 'modularSpec.hairTipColor must survive save/load');
    // Verify ;utf8, SVG data URL is accepted (while XSS onload= is rejected)
    const svgOk = core.saveCustomChibi(
      {
        name: 'SVG Vector Test',
        sheetDataUrl: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#06B6D4"/></svg>'),
        frames: { idle: sampleDataUrl }
      },
      { geminiHome: tmpGem }
    );
    assert.ok(svgOk.ok && svgOk.item.id.startsWith('u-'), ';utf8, SVG sheetDataUrl must be accepted');
    core.deleteCustomChibi(svgOk.item.id, { geminiHome: tmpGem });

    // Verify zero-dependency browser ZIP extractor (STORED + DEFLATE + path-traversal & __MACOSX block)
    const studioMod = await import(pathToFileURL(path.join(ROOT, 'ui', 'chibi-studio.js')).href);
    const makeTestZip = (items) => {
      const crcTable = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        crcTable[i] = c >>> 0;
      }
      const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
      const locals = [];
      const centrals = [];
      let off = 0;
      for (const it of items) {
        const nb = Buffer.from(it.name, 'utf8');
        const raw = Buffer.isBuffer(it.data) ? it.data : Buffer.from(it.data, 'utf8');
        const comp = it.method === 8 ? zlib.deflateRawSync(raw) : raw;
        const crc = crc32(raw);
        const lh = Buffer.alloc(30);
        lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6);
        lh.writeUInt16LE(it.method, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18);
        lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nb.length, 26);
        locals.push(lh, nb, comp);
        const ch = Buffer.alloc(46);
        ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6);
        ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(it.method, 10); ch.writeUInt32LE(crc, 16);
        ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nb.length, 28);
        ch.writeUInt32LE(off, 42);
        centrals.push(ch, nb);
        off += lh.length + nb.length + comp.length;
      }
      const cdBuf = Buffer.concat(centrals);
      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(items.length, 8); eocd.writeUInt16LE(items.length, 10);
      eocd.writeUInt32LE(cdBuf.length, 12); eocd.writeUInt32LE(off, 16);
      const full = Buffer.concat([...locals, cdBuf, eocd]);
      return full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength);
    };
    const synthZipAb = makeTestZip([
      { name: 'pack/meta.json', data: '{"name":"Zip Bot"}', method: 0 },
      { name: 'pack/idle.png', data: Buffer.from(samplePngB64, 'base64'), method: 8 },
      { name: '../evil.txt', data: 'blocked', method: 0 },
      { name: '__MACOSX/._idle.png', data: 'junk', method: 0 }
    ]);
    const extracted = await studioMod.extractZipEntries(synthZipAb);
    assert.strictEqual(extracted.length, 2, `Expected 2 safe ZIP entries, got ${extracted.length}`);
    assert.strictEqual(new TextDecoder().decode(extracted[0].data), '{"name":"Zip Bot"}');
    assert.strictEqual(Buffer.from(extracted[1].data).toString('base64'), samplePngB64);
    const botFolder = path.join(tmpGem, 'plugin_data', 'token-cost', 'custom-bots', cid);
    for (const pose of ['idle', 'walk1', 'walk2', 'typing', 'peek', 'thinking', 'working', 'happy', 'alert', 'sleep', 'butt', 'shy']) {
      assert.ok(fs.existsSync(path.join(botFolder, `${pose}.png`)), `Custom bot ${pose}.png must exist on disk for Windows Overlay`);
    }

    const inactiveList = core.listCustomChibis({ geminiHome: tmpGem, includeActiveSheetFor: 'shin-shiro' });
    assert.strictEqual(inactiveList.length, 1);
    assert.strictEqual(inactiveList[0].sheetDataUrl, null, 'Inactive custom bots must omit heavy sheetDataUrl in listCustomChibis');

    const activeList = core.listCustomChibis({ geminiHome: tmpGem, includeActiveSheetFor: cid });
    assert.ok(activeList[0].sheetDataUrl && activeList[0].sheetDataUrl.startsWith('data:image/'), 'Active custom bot must include sheetDataUrl');

    const exported = core.exportCustomChibiPack(cid, { geminiHome: tmpGem });
    assert.ok(exported.ok && exported.pack.format === 'ag-token-cost-chibipack');
    assert.ok(exported.pack.frames && exported.pack.frames.idle && exported.pack.frames.happy);

    const delRes = core.deleteCustomChibi(cid, { geminiHome: tmpGem });
    assert.strictEqual(delRes.ok, true);
    assert.ok(!fs.existsSync(botFolder), 'Deleted custom bot directory must be removed');
  } finally {
    fs.rmSync(tmpGem, { recursive: true, force: true });
  }

  console.log('[PASS] Chibi Atelier wardrobe, 12-pose overlay sync & .chibipack tests');
}

function testHook() {
  const hooksCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'plugin', 'hooks.json'), 'utf8'));
  const tracker = hooksCfg['token-cost-tracker'];
  assert.ok(tracker && Array.isArray(tracker.SessionStart) && tracker.SessionStart.length > 0);
  assert.ok(Array.isArray(tracker.PreInvocation) && tracker.PreInvocation.length > 0);
  assert.ok(Array.isArray(tracker.PostToolUse) && tracker.PostToolUse[0]?.matcher === '*');
  assert.ok(Array.isArray(tracker.PostInvocation) && tracker.PostInvocation.length > 0);
  assert.ok(Array.isArray(tracker.Stop) && tracker.Stop.length > 0);

  const hookScript = path.join(ROOT, 'plugin', 'hooks', 'track-cost.cjs');
  const tmpHookDir = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-hook-v21-'));
  const tmpHookDataDir = path.join(tmpHookDir, 'plugin_data', 'token-cost');
  fs.mkdirSync(tmpHookDataDir, { recursive: true });
  const phasePath = path.join(tmpHookDataDir, 'phase.json');
  const logsDir = path.join(tmpHookDir, 'antigravity', 'brain', 'test-phase-conv-1', '.system_generated', 'logs');
  fs.mkdirSync(logsDir, { recursive: true });
  const compactTp = path.join(logsDir, 'transcript.jsonl');
  const fullTp = path.join(logsDir, 'transcript_full.jsonl');
  fs.writeFileSync(compactTp, '', 'utf8');
  fs.writeFileSync(fullTp, '', 'utf8');

  const prevEnvPhase = process.env.TOKEN_COST_PHASE_PATH;
  const prevEnvData = process.env.TOKEN_COST_DATA_DIR;
  process.env.TOKEN_COST_PHASE_PATH = phasePath;
  process.env.TOKEN_COST_DATA_DIR = tmpHookDataDir;
  const convId = 'test-phase-conv-1';

  const runHook = (payload) => {
    const out = execFileSync(process.execPath, [hookScript], {
      input: JSON.stringify(payload),
      encoding: 'utf8',
      env: {
        ...process.env,
        TOKEN_COST_DATA_DIR: tmpHookDataDir,
        TOKEN_COST_PHASE_PATH: phasePath,
        TOKEN_COST_NO_AUTO_OVERLAY: '1',
        TOKEN_COST_NO_BG_USAGE: '1'
      }
    });
    return JSON.parse(out.trim());
  };

  try {
    // Pass transcript_full.jsonl as Antigravity does in real hooks -> must normalize to sibling compact transcript.jsonl
    // AND emit once-per-session Quota Guard injection when default mode === 'smart'!
    const ssOut = runHook({ hookEventName: 'SessionStart', conversationId: convId, cwd: ROOT, transcriptPath: fullTp });
    assert.ok(Array.isArray(ssOut.injectSteps) && ssOut.injectSteps.length === 1, 'SessionStart in smart mode must inject Quota Guard once');
    assert.ok(ssOut.injectSteps[0].systemMessage.systemMessage.includes('[Quota Guard:'), 'Injected systemMessage must include Quota Guard rules');
    let ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.phase, 'idle');
    assert.strictEqual(ph.turnActive, false);
    assert.strictEqual(ph.transcriptPath, compactTp, 'SessionStart must normalize transcript_full.jsonl -> compact transcript.jsonl');

    // When quotaGuard.mode === 'off', SessionStart must return clean '{}'
    core.savePricingConfig({ settings: { quotaGuard: { mode: 'off' } } });
    assert.deepStrictEqual(runHook({ hookEventName: 'SessionStart', conversationId: convId, cwd: ROOT, transcriptPath: fullTp }), {});
    core.savePricingConfig({ settings: { quotaGuard: { mode: 'smart', inlineAlerts: true, compactWarnTokens: 150000 } } });

    assert.deepStrictEqual(runHook({ hookEventName: 'PreInvocation', invocationNum: 1, conversationId: convId, modelName: 'gemini-4-neon', transcriptPath: fullTp }), {});
    ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.phase, 'thinking');
    assert.strictEqual(ph.turnActive, true);
    assert.strictEqual(ph.transcriptPath, compactTp);

    // Simulate Antigravity flushing PLANNER_RESPONSE with tool_calls into compact transcript.jsonl before PostToolUse fires
    fs.writeFileSync(
      compactTp,
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        created_at: new Date().toISOString(),
        model: 'gemini-4-neon',
        tool_calls: [{ name: 'edit_file' }],
        input_tokens: 40000,
        cache_read_tokens: 120000,
        output_tokens: 800
      }) + '\n',
      'utf8'
    );
    const futureT = new Date(Date.now() + 500);
    fs.utimesSync(compactTp, futureT, futureT);
    const liveDuringTool = core.getLivePetState({ geminiHome: tmpHookDir, includeQuota: false });
    assert.strictEqual(liveDuringTool.state, 'working', 'Transcript tool_calls flush must promote thinking -> working immediately');
    assert.strictEqual(liveDuringTool.activeTool, 'edit_file');

    // PostInvocation fires right after LLM emits tool_calls (BEFORE PostToolUse) -> must promote phase.json directly to working
    // AND because peakContextTokens (160K) >= compactWarnTokens (150K), emits 0-token user_markdown ONCE!
    const piOut1 = runHook({ hookEventName: 'PostInvocation', conversationId: convId, transcriptPath: fullTp });
    assert.strictEqual(piOut1.injectSteps?.[0]?.systemMessage?.systemMessage, '', 'PostInvocation milestone alert must send 0 tokens to LLM');
    assert.ok(piOut1.injectSteps?.[0]?.systemMessage?.metadata?.user_markdown?.includes('160K'), 'Milestone alert must mention 160K context');
    // Second PostInvocation in same session must NOT repeat the 160K alert!
    assert.deepStrictEqual(runHook({ hookEventName: 'PostInvocation', conversationId: convId, transcriptPath: fullTp }), {});
    ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.phase, 'working', 'PostInvocation must promote phase to working when transcript has tool_calls');
    assert.strictEqual(ph.activeTool, 'edit_file');

    assert.deepStrictEqual(runHook({ hookEventName: 'PostToolUse', conversationId: convId, toolName: 'edit_file' }), {});
    ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.phase, 'working');
    assert.strictEqual(ph.activeTool, 'edit_file');
    assert.strictEqual(ph.turnToolCount, 1);

    assert.deepStrictEqual(runHook({ hookEventName: 'PreInvocation', invocationNum: 2, conversationId: convId }), {});
    ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.phase, 'thinking', 'Subsequent PreInvocation enters thinking while preserving turnToolCount');
    assert.strictEqual(ph.turnToolCount, 1);

    // Completed turn (NO_TOOL_CALL) enters 4.2s done_happy celebration window, then locks turnActive=false
    const stopRes = runHook({ hookEventName: 'Stop', terminationReason: 'NO_TOOL_CALL', conversationId: convId, transcriptPath: fullTp });
    assert.strictEqual(typeof stopRes, 'object');
    ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.phase, 'done_happy');
    assert.strictEqual(ph.turnActive, false);
    assert.ok(ph.lastTurnCostUsd > 0, 'First turn (startSteps=0) must compute positive lastTurnCostUsd');
    assert.ok(ph.happyUntilMs > Date.now(), 'Completed turn must set happyUntilMs window');
    const liveAfterDone = core.getLivePetState({ geminiHome: tmpHookDir, includeQuota: false });
    assert.strictEqual(liveAfterDone.state, 'happy', 'getLivePetState must report happy right after turn completion');

    // Next user turn in the SAME conversation has cumulative invocationNum = 5 -> must STILL reset turnToolCount to 0!
    assert.deepStrictEqual(runHook({ hookEventName: 'PreInvocation', invocationNum: 5, conversationId: convId, transcriptPath: fullTp }), {});
    ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.phase, 'thinking');
    assert.strictEqual(ph.turnToolCount, 0, 'New user turn after Stop must reset turnToolCount to 0 even when invocationNum > 1');
    assert.strictEqual(ph.turnStartSessionSteps, 1, 'New user turn must snapshot previous turn lastSessionSteps');

    const prevRes = core.triggerOverlayPreview('shy', 4000);
    assert.strictEqual(prevRes.ok, true, 'triggerOverlayPreview must succeed');
    ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.previewPose, 'shy');

    // Verify 1:1 SessionStart/PreInvocation live.json context binding + notifyOverlayTyping + overlay-intent quotaGuardMode
    const liveAfterStart = JSON.parse(fs.readFileSync(core.getLiveStatePath(), 'utf8'));
    assert.strictEqual(liveAfterStart.activeConversationId, convId, 'live.json must bind activeConversationId immediately on PreInvocation/SessionStart');

    // User-canceled turn settles cleanly to idle (not happy)
    runHook({ hookEventName: 'Stop', terminationReason: 'USER_CANCELED', conversationId: convId });
    ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.phase, 'idle');
    assert.strictEqual(ph.turnActive, false);

    const typRes = core.notifyOverlayTyping({ text: 'Sửa toàn bộ dự án giúp mình ngay bây giờ', modelId: 'gemini-4-carbon', lang: 'vi' });
    assert.strictEqual(typRes.ok, true, 'notifyOverlayTyping must sync draft warning into phase.json when idle');
    ph = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    assert.strictEqual(ph.typingDraft?.bubbleKind, 'jagged');

    // Verify overlay-intent.json 2-way sync of quotaGuardMode -> pricing.json
    fs.writeFileSync(core.getOverlayIntentPath(), JSON.stringify({ skin: 'anime-paimon', quotaGuardMode: 'strict' }), 'utf8');
    const syncedCfg = core.loadPricingConfig();
    assert.strictEqual(syncedCfg.settings.pet.skin, 'anime-paimon');
    assert.strictEqual(syncedCfg.settings.quotaGuard.mode, 'strict', 'overlay-intent.json must sync quotaGuardMode 1:1 into pricing.json');

    assert.ok(fs.existsSync(core.getLiveStatePath()), 'Live state file should exist in plugin_data after hook run');

    // Multi-window / multi-project isolation test:
    // Project A (skill-cost with gemini-4-neon) vs Project B (netflix with claude-opus-5-5) firing concurrently!
    const convA = 'conv-skill-cost-iso-a';
    const convB = 'conv-netflix-iso-b';
    const dirA = path.join(tmpHookDir, 'antigravity', 'brain', convA, '.system_generated', 'logs');
    const dirB = path.join(tmpHookDir, 'antigravity', 'brain', convB, '.system_generated', 'logs');
    fs.mkdirSync(dirA, { recursive: true });
    fs.mkdirSync(dirB, { recursive: true });
    const tpA = path.join(dirA, 'transcript.jsonl');
    const tpB = path.join(dirB, 'transcript.jsonl');
    fs.writeFileSync(tpA, JSON.stringify({
      type: 'PLANNER_RESPONSE',
      created_at: new Date().toISOString(),
      model: 'gemini-4-neon',
      tool_calls: [{ name: 'edit_file' }],
      input_tokens: 18000,
      cache_read_tokens: 96000,
      output_tokens: 450
    }) + '\n', 'utf8');
    fs.writeFileSync(tpB, JSON.stringify({
      type: 'USER_INPUT',
      created_at: new Date().toISOString(),
      content: 'fix netflix api'
    }) + '\n' + JSON.stringify({
      type: 'PLANNER_RESPONSE',
      created_at: new Date().toISOString(),
      model: 'claude-opus-5-5-high',
      input_tokens: 26000,
      cache_read_tokens: 800000,
      output_tokens: 900
    }) + '\n', 'utf8');

    const projDirA = path.join(tmpHookDir, 'ws-skill-cost');
    const projDirB = path.join(tmpHookDir, 'ws-netflix');
    fs.mkdirSync(projDirA, { recursive: true });
    fs.mkdirSync(projDirB, { recursive: true });

    runHook({ hookEventName: 'PreInvocation', invocationNum: 1, conversationId: convA, cwd: projDirA, modelName: 'gemini-4-neon', transcriptPath: tpA });
    runHook({ hookEventName: 'PostToolUse', conversationId: convA, cwd: projDirA, modelName: 'gemini-4-neon', toolName: 'edit_file', transcriptPath: tpA });
    // Now Project B (netflix) fires a NEWER PreInvocation with Claude Opus 5.5!
    runHook({ hookEventName: 'PreInvocation', invocationNum: 1, conversationId: convB, cwd: projDirB, modelName: 'claude-opus-5-5-high', transcriptPath: tpB });

    const phMulti = JSON.parse(fs.readFileSync(phasePath, 'utf8'));
    const liveMulti = JSON.parse(fs.readFileSync(core.getLiveStatePath(), 'utf8'));
    assert.ok(phMulti.projects && Object.keys(phMulti.projects).length >= 2, 'phase.json must retain separate per-project buckets');
    assert.ok(liveMulti.projects && Object.keys(liveMulti.projects).length >= 2, 'live.json must retain separate per-project buckets');

    const projAEntry = Object.values(phMulti.projects).find((p) => p.projectName === 'ws-skill-cost');
    const projBEntry = Object.values(phMulti.projects).find((p) => p.projectName === 'ws-netflix');
    assert.ok(projAEntry && projBEntry, 'Both ws-skill-cost and ws-netflix buckets must exist in phase.json');

    // Inject dual-pool Antigravity quota groups (Gemini 96% left vs Claude 59.2% left) into live.json
    // so scoped skill-cost (Gemini) vs netflix (Claude) prove 100% per-model-group quota isolation!
    const dualGroups = [
      {
        id: 'gemini',
        name: 'Gemini Models',
        fiveHour: { remainingPct: 96, usedPct: 4, resetAt: new Date(Date.now() + 95 * 60000).toISOString() },
        weekly: { remainingPct: 94, usedPct: 6 }
      },
      {
        id: 'claude_gpt',
        name: 'Claude and GPT models',
        fiveHour: { remainingPct: 59.2, usedPct: 40.8, resetAt: new Date(Date.now() + 140 * 60000).toISOString() },
        weekly: { remainingPct: 81.5, usedPct: 18.5 }
      }
    ];
    liveMulti.quota = {
      ...(liveMulti.quota || {}),
      quotaSource: 'antigravity_live',
      activeGroupId: 'gemini',
      pct5h: 4,
      rem5hPct: 96,
      groups: dualGroups
    };
    fs.writeFileSync(core.getLiveStatePath(), JSON.stringify(liveMulti, null, 2), 'utf8');

    const directGem = core.resolveModelQuotaFromGroups(dualGroups, 'gemini-4-neon');
    const directCla = core.resolveModelQuotaFromGroups(dualGroups, 'claude-opus-5-5-high');
    assert.strictEqual(directGem.quotaGroupLabel, 'Gemini');
    assert.strictEqual(directGem.quota5hRemainingPct, 96);
    assert.strictEqual(directCla.quotaGroupLabel, 'Claude');
    assert.strictEqual(directCla.quota5hRemainingPct, 59.2);

    const stateA = core.getLivePetState({ geminiHome: tmpHookDir, includeQuota: false, project: projAEntry.projectId });
    assert.strictEqual(stateA.projectName, 'ws-skill-cost', 'Scoped skill-cost state must NEVER show netflix');
    assert.strictEqual(stateA.modelLabel, 'Gemini 4 Neon', 'Scoped skill-cost state must stay on Gemini 4 Neon');
    assert.strictEqual(stateA.state, 'working', 'Scoped skill-cost state must preserve its own working state');
    assert.strictEqual(stateA.activeTool, 'edit_file', 'Scoped skill-cost tool must not be wiped by netflix');
    assert.strictEqual(stateA.currentContextTokens, 114000, 'Scoped skill-cost context must stay 114K (not 826K from netflix)');
    assert.strictEqual(stateA.quotaGroupId, 'gemini', 'Gemini project must bind to gemini quota group');
    assert.strictEqual(stateA.quotaGroupLabel, 'Gemini');
    assert.strictEqual(stateA.quota5hRemainingPct, 96, 'Gemini project must display 96% Gemini remaining quota');

    const stateB = core.getLivePetState({ geminiHome: tmpHookDir, includeQuota: false, project: projBEntry.projectId });
    assert.strictEqual(stateB.projectName, 'ws-netflix', 'Scoped netflix state must show ws-netflix');
    assert.strictEqual(stateB.modelLabel, 'Claude Opus 5.5', 'Scoped netflix state must show Claude Opus 5.5');
    assert.strictEqual(stateB.state, 'thinking', 'Scoped netflix state must show thinking');
    assert.strictEqual(stateB.quotaGroupId, 'claude_gpt', 'Claude project must bind to claude_gpt quota group (NEVER Gemini!)');
    assert.strictEqual(stateB.quotaGroupLabel, 'Claude');
    assert.strictEqual(stateB.quota5hRemainingPct, 59.2, 'Claude project must display 59.2% Claude remaining quota (not 96% Gemini!)');

    // Verify pricing.json persists pet.projectScope cleanly
    const savedScopeCfg = core.savePricingConfig({ settings: { pet: { projectScope: projAEntry.projectId, projectScopeName: 'ws-skill-cost' } } });
    assert.strictEqual(savedScopeCfg.settings.pet.projectScope, projAEntry.projectId);
    assert.strictEqual(savedScopeCfg.settings.pet.projectScopeName, 'ws-skill-cost');
  } finally {
    if (prevEnvPhase === undefined) delete process.env.TOKEN_COST_PHASE_PATH;
    else process.env.TOKEN_COST_PHASE_PATH = prevEnvPhase;
    if (prevEnvData === undefined) delete process.env.TOKEN_COST_DATA_DIR;
    else process.env.TOKEN_COST_DATA_DIR = prevEnvData;
    fs.rmSync(tmpHookDir, { recursive: true, force: true });
  }

  console.log('[PASS] deterministic hook FSM, transcript_full normalization & anti-bounce tests');
}

async function testMcpServer() {
  const serverBin = path.join(ROOT, 'plugin', 'dist', 'server.cjs');
  const tmpMcpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-mcp-data-'));
  const child = spawn(process.execPath, [serverBin], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, TOKEN_COST_DATA_DIR: tmpMcpDataDir, TOKEN_COST_NO_AUTO_OVERLAY: '1', TOKEN_COST_NO_BG_USAGE: '1' }
  });

  let buf = '';
  const pending = new Map();
  let nextId = 1;

  child.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id != null && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    }
  });

  function rpc(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          reject(new Error(`RPC timeout: ${method}`));
        }
      }, 15000).unref();
    });
  }

  try {
    const init = await rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test-harness', version: '2.0.0' }
    });
    assert.strictEqual(init.serverInfo.name, 'token-cost');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

    const tools = await rpc('tools/list');
    const names = tools.tools.map((t) => t.name);
    for (const req of ['open_dashboard', 'get_usage_summary', 'get_conversation_cost', 'calculate_cost', 'get_model_pricing', 'update_pricing', 'get_quota_status', 'calibrate_quota', 'optimize_prompt', 'get_live_stamp', 'notify_typing', 'get_wallpaper', 'save_wallpaper', 'control_ag_overlay']) {
      assert.ok(names.includes(req), `Missing MCP tool ${req}`);
    }
    for (const retired of ['browse_petdex', 'get_pet_sprite', 'save_pet_sprite']) {
      assert.ok(!names.includes(retired), `Retired tool ${retired} must NOT be registered`);
    }

    const dashCall = await rpc('tools/call', { name: 'open_dashboard', arguments: {} });
    assert.ok(dashCall.structuredContent?.summary?.totals);
    assert.strictEqual(typeof dashCall.structuredContent?.capabilities?.windowOverlaySupported, 'boolean', 'open_dashboard must return platform capabilities');
    const bytes = Buffer.byteLength(JSON.stringify(dashCall), 'utf8');
    assert.ok(bytes < 1024 * 1024, `open_dashboard payload too large: ${bytes}`);

    // Verify update_pricing accepts both 'ultra' and legacy 'ultra5x' + legacy 'petdex' without -32602 Zod enum failure!
    const updUltra = await rpc('tools/call', {
      name: 'update_pricing',
      arguments: { settings: { subscriptionPlan: 'ultra', pet: { skin: 'shin-dino' } } }
    });
    assert.strictEqual(updUltra.structuredContent.settings.subscriptionPlan, 'ultra');
    assert.strictEqual(updUltra.structuredContent.settings.pet.skin, 'shin-dino');

    const updLegacy = await rpc('tools/call', {
      name: 'update_pricing',
      arguments: { settings: { subscriptionPlan: 'ultra5x', pet: { skin: 'petdex' } } }
    });
    assert.strictEqual(updLegacy.structuredContent.settings.subscriptionPlan, 'ultra');
    assert.strictEqual(updLegacy.structuredContent.settings.pet.skin, 'shin-shiro');

    const updGuard = await rpc('tools/call', {
      name: 'update_pricing',
      arguments: { settings: { quotaGuard: { mode: 'strict', injectWorkspaceMap: true } } }
    });
    assert.strictEqual(updGuard.structuredContent.settings.quotaGuard.mode, 'strict');

    const optMcp = await rpc('tools/call', {
      name: 'optimize_prompt',
      arguments: {
        prompt: 'Sửa lại bảng quota trong dashboard',
        plan: 'pro',
        workspacePath: ROOT,
        pinnedFiles: ['ui/dashboard.js']
      }
    });
    assert.ok(optMcp.structuredContent.optimizedPrompt.includes('@ui/dashboard.js'));
    assert.ok(!optMcp.structuredContent.optimizedPrompt.includes('điền tên file'));

    const quotaCall = await rpc('tools/call', {
      name: 'get_quota_status',
      arguments: { plan: 'ultra' }
    });
    assert.strictEqual(quotaCall.structuredContent.plan.id, 'ultra');
    assert.strictEqual(quotaCall.structuredContent.plan.label, 'Google AI Ultra');
    assert.ok(quotaCall.structuredContent.pacing && fqShapeCheck(quotaCall.structuredContent.forensics));

    // Backwards-compatible legacy enum input also normalizes cleanly to ultra
    const quotaLegacyCall = await rpc('tools/call', {
      name: 'get_quota_status',
      arguments: { plan: 'ultra5x' }
    });
    assert.strictEqual(quotaLegacyCall.structuredContent.plan.id, 'ultra');

    const updWardrobe = await rpc('tools/call', {
      name: 'update_pricing',
      arguments: {
        settings: {
          pet: {
            accessory: 'bit-drone',
            accOffsetX: -0.05,
            accOffsetY: 0.04,
            accScale: 1.15,
            bubbleTheme: 'cyber-frost',
            fxStyle: 'bolts',
            auraStyle: 'prism',
            customName: 'Shin Drone MK-II',
            customCatchphrase: 'Canh chuẩn từng % quota!'
          }
        }
      }
    });
    assert.strictEqual(updWardrobe.structuredContent.settings.pet.accessory, 'bit-drone');
    assert.strictEqual(updWardrobe.structuredContent.settings.pet.accOffsetX, -0.05);
    assert.strictEqual(updWardrobe.structuredContent.settings.pet.accScale, 1.15);
    assert.strictEqual(updWardrobe.structuredContent.settings.pet.bubbleTheme, 'cyber-frost');
    assert.strictEqual(updWardrobe.structuredContent.settings.pet.customName, 'Shin Drone MK-II');

    const samplePng = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'overlay', 'assets', 'accessories', 'holo-hud.png')).toString('base64');
    const saveChibiRpc = await rpc('tools/call', {
      name: 'save_custom_chibi',
      arguments: {
        name: 'Mầm Nhỏ Siêu Cấp VIP Pro Chibi Pack Import',
        subtitle: 'Imported custom pack with extended description text',
        accent: '#10B981',
        catchphrase: 'Xanh mượt tiết kiệm quota trên từng bước chạy cùng Antigravity mỗi ngày siêu nhanh!',
        sheetDataUrl: samplePng,
        frames: { idle: samplePng }
      }
    });
    assert.ok(saveChibiRpc.structuredContent.ok && saveChibiRpc.structuredContent.item.id.startsWith('u-'));
    assert.ok(saveChibiRpc.structuredContent.item.name.length <= 24, 'MCP save_custom_chibi must accept & clamp long imported names without Zod -32602');
    const customId = saveChibiRpc.structuredContent.item.id;

    const expChibiRpc = await rpc('tools/call', {
      name: 'export_custom_chibi',
      arguments: { id: customId }
    });
    assert.strictEqual(expChibiRpc.structuredContent.pack.format, 'ag-token-cost-chibipack');

    const dashWithCustom = await rpc('tools/call', { name: 'open_dashboard', arguments: {} });
    assert.ok(Array.isArray(dashWithCustom.structuredContent.customChibis) && dashWithCustom.structuredContent.customChibis.length === 1);
    assert.ok(Buffer.byteLength(JSON.stringify(dashWithCustom), 'utf8') < 1_000_000, 'open_dashboard with custom Chibis must remain < 1MB');

    // Add custom Chibi into squad before deleting -> delete_custom_chibi must purge it from pet.squad too!
    await rpc('tools/call', {
      name: 'update_pricing',
      arguments: { settings: { pet: { skin: 'shin-shiro', squad: [customId, 'anime-paimon'] } } }
    });
    const delChibiRpc = await rpc('tools/call', {
      name: 'delete_custom_chibi',
      arguments: { id: customId }
    });
    assert.strictEqual(delChibiRpc.structuredContent.ok, true);
    assert.ok(!delChibiRpc.structuredContent.settings.pet.squad.includes(customId), 'delete_custom_chibi must purge deleted custom ID from pet.squad');

    // Verify bundled CLI helper `quota` command does not crash on a blank fresh user profile
    const freshCliHome = fs.mkdtempSync(path.join(os.tmpdir(), 'token-cost-cli-fresh-'));
    try {
      const cliOut = execFileSync(process.execPath, [path.join(ROOT, 'plugin', 'dist', 'cli.cjs'), 'quota'], {
        encoding: 'utf8',
        timeout: 10000,
        env: {
          ...process.env,
          USERPROFILE: freshCliHome,
          HOME: freshCliHome,
          TOKEN_COST_DATA_DIR: path.join(freshCliHome, '.gemini', 'plugin_data', 'token-cost'),
          TOKEN_COST_NO_BG_USAGE: '1'
        }
      });
      assert.ok(cliOut.includes('Antigravity Quota') && cliOut.includes('Weekly (7d):'), `CLI quota output malformed: ${cliOut}`);
    } finally {
      try { fs.rmSync(freshCliHome, { recursive: true, force: true }); } catch {}
    }

    const uiRes = await rpc('resources/read', { uri: 'ui://token-cost/app.html' });
    const html = uiRes.contents[0].text;
    assert.ok(html.includes('<!doctype html>') && html.includes('Antigravity Token Cost') && html.length < 5_000_000);

    console.log(`[PASS] MCP server v2 & MCP App tests (HTML=${(html.length / 1024).toFixed(1)}KB, dashboard payload=${(bytes / 1024).toFixed(1)}KB)`);
  } finally {
    child.kill();
    setTimeout(() => {
      try { fs.rmSync(tmpMcpDataDir, { recursive: true, force: true }); } catch {}
    }, 150).unref();
  }
}

function fqShapeCheck(f) {
  return Boolean(f && typeof f.cacheBreakCount === 'number' && typeof f.overCompactSteps === 'number' && typeof f.recoverableTotalUsd === 'number');
}

async function testLiveAntigravityUsage() {
  core.resetQuotaCircuitBreakerForTest();
  const sampleJson = JSON.stringify({
    status: 'SUCCESS',
    command: {
      name: 'usage',
      data: {
        groups: [
          {
            name: 'Gemini Models',
            buckets: [
              { id: 'gemini-weekly', window: 'weekly', remaining_fraction: 0.99, reset_time: '2026-12-13T00:49:34Z' },
              { id: 'gemini-5h', window: '5h', remaining_fraction: 0.98, reset_time: '2026-12-06T05:49:34Z' }
            ]
          },
          {
            name: 'Claude and GPT models',
            buckets: [
              { id: '3p-weekly', window: 'weekly', remaining_fraction: 1, reset_time: '1970-01-01T00:00:00Z' },
              { id: '3p-5h', window: '5h', remaining_fraction: 1, reset_time: '1970-01-01T00:00:00Z' }
            ]
          }
        ]
      }
    }
  });
  const parsed = core.parseAgyUsageOutput(sampleJson);
  assert.ok(parsed && parsed.groups.length === 2);
  assert.strictEqual(parsed.groups[0].fiveHour.remainingPct, 98);
  assert.strictEqual(parsed.groups[1].fiveHour.resetAt, null);

  if (core.findAgyExecutable()) {
    const live = await core.refreshLiveAntigravityUsage({ force: true, includeCredits: true });
    assert.ok(live && live.available, 'refreshLiveAntigravityUsage must succeed when agy CLI is installed');
    const q = core.getQuotaStatus();
    assert.strictEqual(q.quotaSource, 'antigravity_live');
    assert.ok(q.window5h.remainingPct >= 0 && q.window5h.remainingPct <= 100);
    assert.ok(q.window7d.remainingPct >= 0 && q.window7d.remainingPct <= 100);
    console.log(`[PASS] live Antigravity /usage sync (Gemini 5h=${q.window5h.remainingPct.toFixed(1)}% left, Weekly=${q.window7d.remainingPct.toFixed(1)}% left, credits=${live.remainingCredits ?? 'n/a'})`);
  } else {
    console.log('[PASS] Antigravity /usage parser tests (agy binary not on PATH)');
  }
}

async function main() {
  testStorageAndMigration();
  testPricing();
  testScanner();
  await testLiveAntigravityUsage();
  testQuotaAndOptimizer();
  await testRosterAndAssets();
  await testChibiAtelier();
  testPetMigrationAndPromptPeek();
  testUiIntegrity();
  testHook();
  await testMcpServer();
  console.log('\nALL V2 TESTS PASSED.');
}

main().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
