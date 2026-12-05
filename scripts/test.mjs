import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import core from '../core/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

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
  // $0.30 in + $0.15 cache + $0.15 out = $0.60
  assert.ok(Math.abs(g4n.totalCostUsd - 0.60) < 1e-9, `Expected 0.60, got ${g4n.totalCostUsd}`);
  // Cache savings: 1M * ($3.00 - $0.15) = $2.85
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

  const c46o = core.calculateStepCost({
    model: 'claude-opus-4-6-thinking',
    inputTokens: 1_000_000,
    cacheReadTokens: 0,
    outputTokens: 0
  });
  assert.strictEqual(c46o.canonicalId, 'claude-opus-4-6');
  assert.ok(Math.abs(c46o.totalCostUsd - 5.00) < 1e-9);

  // 4. Tiered >200K context (Gemini 3.1 Pro)
  const g31Low = core.calculateStepCost({
    model: 'gemini-3.1-pro-preview',
    inputTokens: 100_000,
    cacheReadTokens: 90_000, // total 190K <= 200K
    outputTokens: 10_000
  });
  assert.strictEqual(g31Low.longContextTierApplied, false);
  const g31High = core.calculateStepCost({
    model: 'gemini-3.1-pro-preview',
    inputTokens: 100_000,
    cacheReadTokens: 150_000, // total 250K > 200K
    outputTokens: 10_000
  });
  assert.strictEqual(g31High.longContextTierApplied, true);
  assert.ok(g31High.totalCostUsd > g31Low.totalCostUsd);

  // 5. Comparator covers all models
  const cmp = core.compareModels({ inputTokens: 50_000, cacheReadTokens: 100_000, outputTokens: 5_000 });
  assert.ok(cmp.models.length >= 15);
  for (let i = 1; i < cmp.models.length; i++) {
    assert.ok(cmp.models[i].totalCostUsd >= cmp.models[i - 1].totalCostUsd);
  }

  // 6. Preferences save/load/reset in temp path (official model prices & FX stay locked)
  const tmpCfg = path.join(os.tmpdir(), `token-cost-test-${Date.now()}.json`);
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
    }, tmpCfg);
    assert.strictEqual(saved.settings.subscriptionPlan, 'ultra5x');
    assert.strictEqual(saved.settings.subscriptionMonthlyUsd, 99.99);
    assert.strictEqual(saved.settings.inlineHookBadge, true);
    assert.strictEqual(saved.settings.appearance.bgType, 'gradient');
    assert.strictEqual(saved.settings.appearance.presetId, 'obsidian-cobalt');
    assert.strictEqual(saved.settings.appearance.accentColor, '#7C3AED');
    assert.strictEqual(saved.settings.appearance.textTone, 'dark');
    assert.strictEqual(saved.settings.appearance.glassBlur, 32);
    assert.strictEqual(saved.settings.appearance.glassBorder, 45);
    assert.strictEqual(saved.settings.appearance.showRibbons, false);
    const reset = core.savePricingConfig({ resetDefaults: true }, tmpCfg);
    assert.strictEqual(reset.settings.subscriptionPlan, 'pro');
    assert.strictEqual(reset.settings.inlineHookBadge, false);
    assert.strictEqual(reset.settings.appearance.presetId, 'liquid-blue');
    assert.strictEqual(reset.settings.appearance.accentColor, '#1877F2');
    assert.strictEqual(reset.settings.appearance.textTone, 'auto');
    assert.strictEqual(reset.settings.appearance.glassBorder, 0);
    assert.strictEqual(reset.settings.appearance.showRibbons, true);
  } finally {
    if (fs.existsSync(tmpCfg)) fs.unlinkSync(tmpCfg);
  }

  console.log('[PASS] pricing engine tests');
}

function testScanner() {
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
  console.log(`[PASS] scanner tests (${summary.totals.sessions} sessions across ${summary.byProject.length} projects in 30d; skill-cost=${core.formatUsd(sc.totals.totalCostUsd)})`);
}

function testQuotaAndOptimizer() {
  // 1. Plan profiles & quota calculation
  const qPlus = core.getQuotaStatus({ plan: 'plus' });
  assert.strictEqual(qPlus.window5h.enabled, false);
  assert.strictEqual(qPlus.window7d.enabled, true);
  assert.strictEqual(qPlus.window7d.limitUsd, 25);

  const qUltra = core.getQuotaStatus({ plan: 'ultra5x' });
  assert.strictEqual(qUltra.window5h.enabled, true);
  assert.strictEqual(qUltra.window5h.limitUsd, 90);
  assert.strictEqual(qUltra.window7d.limitUsd, 600);

  // 2. Calibration & project budget in isolated temp file
  const tmpQ = path.join(os.tmpdir(), `token-cost-quota-test-${Date.now()}.json`);
  try {
    const cal = core.updateQuotaCalibration({
      action: 'mark_5h_limit',
      plan: 'ultra5x',
      customLimitUsd: 112.5,
      quotaStatePath: tmpQ
    });
    assert.strictEqual(cal.calibrated.fiveHour, true);
    assert.strictEqual(cal.window5h.limitUsd, 112.5);

    const bud = core.updateQuotaCalibration({
      action: 'set_project_budget',
      plan: 'ultra5x',
      projectId: 'skill-cost',
      budgetLimitUsd: 25,
      quotaStatePath: tmpQ
    });
    const scBud = bud.projectBudgets.find((p) => p.projectName === 'skill-cost' || p.projectId === 'skill-cost');
    if (scBud) assert.strictEqual(scBud.limitUsd, 25);

    const rst = core.updateQuotaCalibration({
      action: 'reset_calibration',
      plan: 'ultra5x',
      quotaStatePath: tmpQ
    });
    assert.strictEqual(rst.calibrated.fiveHour, false);
    assert.strictEqual(rst.window5h.limitUsd, 90);
  } finally {
    if (fs.existsSync(tmpQ)) fs.unlinkSync(tmpQ);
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
  assert.ok(optBroad.optimizedPrompt.length > 20);

  const optClean = core.analyzeAndOptimizePrompt({
    prompt: 'Sửa padding nút bấm trong ui/styles.css. Áp dụng sửa trực tiếp, ngắn gọn không giải thích dài.',
    plan: 'plus',
    currentModel: 'gemini-4-hydrogen',
    currentContextTokens: 20_000,
    lang: 'vi'
  });
  assert.strictEqual(optClean.findings.length, 0, `Expected 0 findings on clean prompt, got ${JSON.stringify(optClean.findings)}`);
  assert.strictEqual(optClean.score, 100);

  console.log(`[PASS] quota & optimizer tests (Ultra5x 5h=${qUltra.window5h.pct.toFixed(1)}%, broad prompt savings=${optBroad.estimate.savingsPct.toFixed(0)}%)`);
}

function testUiIntegrity() {
  const dashSrc = fs.readFileSync(path.join(ROOT, 'ui', 'dashboard.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'ui', 'styles.css'), 'utf8');
  const tplSrc = fs.readFileSync(path.join(ROOT, 'ui', 'template.html'), 'utf8');
  assert.ok(!/<select\b/i.test(dashSrc), 'ui/dashboard.js must not contain native <select> tags');
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.ok(!emojiRe.test(dashSrc), 'ui/dashboard.js must contain zero emojis');
  assert.ok(!emojiRe.test(cssSrc), 'ui/styles.css must contain zero emojis');
  assert.ok(tplSrc.includes('id="portal-root"') && tplSrc.includes('id="scene-img"'), 'template.html must define portal-root and scene-img');
  assert.ok(cssSrc.includes('::placeholder'), 'styles.css must explicitly style high-contrast placeholders');
  assert.ok(cssSrc.includes('--accent-fg') && cssSrc.includes('.studio-drawer'), 'styles.css must support dynamic custom accent & Quick Studio drawer');
  assert.ok(dashSrc.includes('deriveAccentPalette') && dashSrc.includes('renderStudioDrawer'), 'dashboard.js must include custom accent palette engine & Quick Studio drawer');
  assert.ok(fs.existsSync(path.join(ROOT, 'ide-extension', 'media', 'icon.svg')), 'IDE extension activitybar icon.svg missing');
  console.log('[PASS] UI integrity tests (0 native selects, 0 emojis, custom accent, placeholder contrast, glass popover & studio verified)');
}

function testHook() {
  const hookScript = path.join(ROOT, 'plugin', 'hooks', 'track-cost.cjs');
  const out = execFileSync(process.execPath, [hookScript], {
    input: JSON.stringify({
      hookEventName: 'Stop',
      conversationId: process.env.ANTIGRAVITY_CONVERSATION_ID || ''
    }),
    encoding: 'utf8'
  });
  const parsed = JSON.parse(out.trim());
  assert.strictEqual(typeof parsed, 'object');
  assert.ok(fs.existsSync(core.getLiveStatePath()), 'Live state file should exist after hook run');
  console.log('[PASS] hook test');
}

async function testMcpServer() {
  const serverBin = path.join(ROOT, 'plugin', 'dist', 'server.cjs');
  const child = spawn(process.execPath, [serverBin], { stdio: ['pipe', 'pipe', 'pipe'] });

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
      }, 8000).unref();
    });
  }

  try {
    const init = await rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test-harness', version: '1.0.0' }
    });
    assert.strictEqual(init.serverInfo.name, 'token-cost');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

    const tools = await rpc('tools/list');
    const names = tools.tools.map((t) => t.name);
    for (const req of ['open_dashboard', 'get_usage_summary', 'get_conversation_cost', 'calculate_cost', 'get_model_pricing', 'update_pricing', 'get_quota_status', 'calibrate_quota', 'optimize_prompt', 'get_live_stamp', 'get_wallpaper', 'save_wallpaper']) {
      assert.ok(names.includes(req), `Missing MCP tool ${req}`);
    }
    const stampCall = await rpc('tools/call', { name: 'get_live_stamp', arguments: {} });
    assert.ok(stampCall.structuredContent && typeof stampCall.structuredContent.liveMtime === 'number');
    const wpTool = tools.tools.find((t) => t.name === 'get_wallpaper');
    assert.deepStrictEqual(wpTool._meta?.ui?.visibility, ['app']);
    const wpCall = await rpc('tools/call', { name: 'get_wallpaper', arguments: {} });
    assert.ok(wpCall.structuredContent && Object.prototype.hasOwnProperty.call(wpCall.structuredContent, 'dataUrl'));
    const dashTool = tools.tools.find((t) => t.name === 'open_dashboard');
    assert.strictEqual(dashTool._meta?.ui?.resourceUri, 'ui://token-cost/app.html');
    assert.strictEqual(dashTool._meta?.['com.google.antigravity/ui']?.entrypoints?.length, 2);

    const resources = await rpc('resources/list');
    assert.ok(resources.resources.some((r) => r.uri === 'ui://token-cost/app.html' && r.mimeType === 'text/html;profile=mcp-app'));

    const uiRes = await rpc('resources/read', { uri: 'ui://token-cost/app.html' });
    const html = uiRes.contents[0].text;
    assert.ok(html.includes('<!doctype html>') && html.includes('Antigravity Token Cost') && html.length < 5_000_000);

    const dashCall = await rpc('tools/call', { name: 'open_dashboard', arguments: {} });
    assert.ok(dashCall.structuredContent?.summary?.totals);
    const bytes = Buffer.byteLength(JSON.stringify(dashCall), 'utf8');
    assert.ok(bytes < 1024 * 1024, `open_dashboard payload too large: ${bytes}`);

    const cmpCall = await rpc('tools/call', {
      name: 'calculate_cost',
      arguments: { inputTokens: 100_000, cacheReadTokens: 200_000, outputTokens: 10_000 }
    });
    assert.ok(cmpCall.structuredContent.models.length >= 15);

    const quotaCall = await rpc('tools/call', {
      name: 'get_quota_status',
      arguments: { plan: 'ultra5x' }
    });
    assert.strictEqual(quotaCall.structuredContent.plan.id, 'ultra5x');

    const optCall = await rpc('tools/call', {
      name: 'optimize_prompt',
      arguments: { prompt: 'Refactor toàn bộ dự án giúp mình', plan: 'pro', currentModel: 'gemini-4-carbon' }
    });
    assert.ok(optCall.structuredContent.findings.length >= 2);
    assert.ok(optCall.structuredContent.optimizedPrompt.length > 10);

    console.log(`[PASS] MCP server & MCP App tests (HTML=${(html.length / 1024).toFixed(1)}KB, dashboard payload=${(bytes / 1024).toFixed(1)}KB)`);
  } finally {
    child.kill();
  }
}

async function main() {
  testPricing();
  testScanner();
  testQuotaAndOptimizer();
  testUiIntegrity();
  testHook();
  await testMcpServer();
  console.log('\nALL TESTS PASSED.');
}

main().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
