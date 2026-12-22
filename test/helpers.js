// 測試用：在 jsdom 裡模擬 Amazon 頁面與油猴環境，載入 userscript
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const SCRIPT = fs.readFileSync(process.env.USERSCRIPT || path.join(ROOT, 'amazon-tw-helper.user.js'), 'utf8');
const OPENCC = fs.readFileSync(path.join(ROOT, 'node_modules/opencc-js/dist/umd/cn2t.js'), 'utf8');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {object} o
 * @param {string} o.host      例如 www.amazon.co.jp
 * @param {string} [o.path]    網址路徑
 * @param {string} [o.lang]    <html lang>
 * @param {string} [o.body]    body 內容（或用 o.html 給整頁）
 * @param {number|'error'|'timeout'|'bad'} [o.rate] 匯率 API 的回應
 * @param {object} [o.storage] 預先放進 localStorage 的內容
 * @param {object} [o.gm]      GM_getValue 的內容
 * @param {boolean} [o.opencc] 是否載入 OpenCC（預設 true）
 * @param {Function} [o.fetch] 模擬 fetch
 */
async function load(o) {
  const html = o.html || `<!doctype html><html lang="${o.lang || 'zh-cn'}"><head><title>${o.title || ''}</title></head><body>${o.body || ''}</body></html>`;
  const dom = new JSDOM(html, { url: `https://${o.host}${o.path || '/'}`, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  const w = dom.window;
  const calls = { rate: [], fetch: [], menu: [], gmSet: [] };
  for (const [k, v] of Object.entries(o.storage || {})) w.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  const rate = o.rate === undefined ? 0.2 : o.rate;
  w.GM_xmlhttpRequest = (req) => {
    calls.rate.push(req.url);
    if (rate === 'timeout') return; // 永遠不回應
    setTimeout(() => {
      if (rate === 'error') return req.onerror && req.onerror({});
      if (rate === 'bad') return req.onload({ responseText: '<html>oops' });
      req.onload({ responseText: JSON.stringify({ result: 'success', rates: { TWD: rate } }) });
    }, 5);
  };
  const gm = Object.assign({}, o.gm);
  w.GM_getValue = (k, d) => (k in gm ? gm[k] : d);
  w.GM_setValue = (k, v) => { gm[k] = v; calls.gmSet.push([k, v]); };
  w.GM_registerMenuCommand = (label, fn) => calls.menu.push({ label, fn });
  w.fetch = (url, init) => {
    calls.fetch.push({ url: String(url), init });
    return o.fetch ? o.fetch(String(url), init) : Promise.reject(new Error('no fetch mock'));
  };
  const errors = [];
  w.addEventListener('error', (e) => errors.push(e.error || e.message));
  if (o.opencc !== false) w.eval(OPENCC);
  const t0 = performance.now();
  w.eval(SCRIPT);
  const initMs = performance.now() - t0;
  const settle = (ms = 450) => sleep(ms);
  await settle(o.wait);
  const doc = w.document;
  return {
    dom, w, doc, calls, errors, initMs, settle,
    tags: (sel) => [...doc.querySelectorAll((sel ? sel + ' ' : '') + '.amzjp-twd')].map((t) => t.textContent),
    close: () => w.close(),
  };
}

// 仿 Amazon 的價格區塊
const price = (offscreen, visible = offscreen) =>
  `<span class="a-price"><span class="a-offscreen">${offscreen}</span><span aria-hidden="true">${visible}</span></span>`;

module.exports = { load, price, sleep, ROOT };
