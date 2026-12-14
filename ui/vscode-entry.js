import { mountDashboard } from './dashboard.js';

const vscode = acquireVsCodeApi();
let seq = 1;
const pending = new Map();
let initialCb = null;
let livePushCb = null;
let receivedFirstInit = false;

function syncVsCodeTheme() {
  const isLight = document.body.classList.contains('vscode-light');
  const theme = isLight ? 'light' : 'dark';
  document.documentElement.dataset.hostTheme = theme;
  if (document.documentElement.dataset.customThemeLock !== '1') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}
syncVsCodeTheme();
new MutationObserver(syncVsCodeTheme).observe(document.body, { attributes: true, attributeFilter: ['class'] });

window.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'init') {
    if (!receivedFirstInit && initialCb) {
      receivedFirstInit = true;
      initialCb(msg.payload);
    } else if (livePushCb) {
      livePushCb(msg.payload);
    } else if (initialCb) {
      initialCb(msg.payload);
    }
  } else if (msg.type === 'toolResult') {
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.error) p.reject(new Error(msg.error));
    else p.resolve(msg.result);
  }
});

const bridge = {
  isLivePush: true,
  onInitialData(cb) {
    initialCb = cb;
    vscode.postMessage({ type: 'ready' });
  },
  onLivePush(cb) {
    livePushCb = cb;
  },
  callTool(name, args = {}) {
    return new Promise((resolve, reject) => {
      const id = seq++;
      pending.set(id, { resolve, reject });
      vscode.postMessage({ type: 'callTool', id, name, args });
    });
  },
  async downloadFile(filename, mimeType, textContent) {
    try {
      const res = await new Promise((resolve, reject) => {
        const id = seq++;
        pending.set(id, { resolve, reject });
        vscode.postMessage({ type: 'downloadFile', id, filename, mimeType, textContent });
      });
      return Boolean(res?.ok || res?.canceled);
    } catch {
      return false;
    }
  }
};

mountDashboard(document.getElementById('app'), bridge);
