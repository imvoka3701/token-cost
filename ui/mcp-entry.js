import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables
} from '@modelcontextprotocol/ext-apps';
import { mountDashboard } from './dashboard.js';

const app = new App({ name: 'Antigravity Token Cost', version: '1.0.0' }, {});
let initialCb = null;
let pendingInitial = null;
let hasData = false;

let capsCb = null;

function applyTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) {
    document.documentElement.dataset.hostTheme = ctx.theme;
    if (document.documentElement.dataset.customThemeLock !== '1') {
      applyDocumentTheme(ctx.theme);
      document.documentElement.setAttribute('data-theme', ctx.theme);
    }
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
}

// Register handlers BEFORE connect() so no initial notification is missed.
app.ontoolinput = () => {};
app.ontoolresult = (result) => {
  const payload = result?.structuredContent || null;
  if (!payload) return;
  hasData = true;
  if (initialCb) initialCb(payload);
  else pendingInitial = payload;
};
app.onhostcontextchanged = (ctx) => applyTheme(ctx);

const bridge = {
  onInitialData(cb) {
    initialCb = cb;
    if (pendingInitial) {
      hasData = true;
      cb(pendingInitial);
      pendingInitial = null;
    }
  },
  async callTool(name, args = {}) {
    const res = await app.callServerTool({ name, arguments: args });
    if (res?.isError) {
      throw new Error(res.content?.[0]?.text || 'Tool call failed');
    }
    if (res?.structuredContent) return res.structuredContent;
    const txt = res?.content?.[0]?.text;
    if (!txt) return null;
    try {
      return JSON.parse(txt);
    } catch {
      return { text: txt };
    }
  },
  canSendMessage() {
    try {
      return Boolean(app.getHostCapabilities()?.message);
    } catch {
      return false;
    }
  },
  onCapabilitiesReady(cb) {
    capsCb = cb;
  },
  async sendMessage(text) {
    const res = await app.sendMessage({
      role: 'user',
      content: [{ type: 'text', text: String(text || '') }]
    });
    if (res?.isError) throw new Error('Host rejected message');
    return res;
  },
  async downloadFile(filename, mimeType, textContent) {
    try {
      if (app.getHostCapabilities()?.downloadFile && typeof app.downloadFile === 'function') {
        const res = await app.downloadFile({
          contents: [{
            uri: `file:///${encodeURIComponent(filename)}`,
            mimeType,
            text: String(textContent || '')
          }]
        });
        if (!res?.isError) return true;
      }
    } catch {}
    return false;
  }
};

const root = document.getElementById('app');
mountDashboard(root, bridge);

app.connect().then(async () => {
  applyTheme(app.getHostContext());
  if (capsCb) capsCb();
  // If opened directly without toolresult payload, self-bootstrap from server.
  setTimeout(async () => {
    if (!hasData) {
      try {
        const dash = await bridge.callTool('open_dashboard', {});
        if (dash && typeof dash === 'object' && dash.summary) {
          hasData = true;
          if (initialCb) initialCb(dash);
          return;
        }
        const [summary, today, catalog, quota] = await Promise.all([
          bridge.callTool('get_usage_summary', { days: 30, surface: 'all' }),
          bridge.callTool('get_usage_summary', { days: 1, surface: 'all', limitSessions: 5 }),
          bridge.callTool('get_model_pricing', {}),
          bridge.callTool('get_quota_status', {})
        ]);
        hasData = true;
        if (initialCb) {
          initialCb({
            initialTab: 'overview',
            summary,
            todayTotals: today?.totals || null,
            quota,
            catalog
          });
        }
      } catch {
        // Ignore if already populated.
      }
    }
  }, 350);
}).catch(() => {});
