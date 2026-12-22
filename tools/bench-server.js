// 真實瀏覽器量測用：把另存的 Amazon 頁面（去掉它自己的 script）分段慢慢送出，
// 模擬網路載入，並依 userscript 的 @run-at 在對應時機注入腳本與假的油猴環境。
//
//   node tools/bench-server.js [port]
//   http://localhost:8787/?page=pj.html                 用目前的腳本
//   http://localhost:8787/?page=pj.html&script=<路徑>   換別的版本比較
//   其他參數：chunks=40（分幾段送）、delay=50（每段間隔毫秒）
//
// 開啟後等頁面載完，在主控台看 window.__bench：
//   cpuMs        腳本自己花掉的 CPU 時間
//   simplifiedMs 畫面上看得到簡體字的累計時間（每次頁面變動後取樣）
//   loadSimplifiedMs 其中屬於頁面載入期間的部分（其餘是晚載入區塊）
//   leftover     最後還殘留簡體字的文字節點數
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.argv[2]) || 8787;
const OPENCC = fs.readFileSync(path.join(ROOT, 'node_modules/opencc-js/dist/umd/cn2t.js'), 'utf8');

const HARNESS = `
(function () {
  const b = (window.__bench = { cpuMs: 0, simplifiedMs: 0, frames: 0, simplifiedFrames: 0, leftover: null, done: false, calls: 0 });
  const timed = (fn) => function () { const t = performance.now(); try { return fn.apply(this, arguments); } finally { b.cpuMs += performance.now() - t; b.calls++; } };
  window.__timed = timed;
  const MO = window.MutationObserver;
  window.MutationObserver = function (cb) { return new MO(timed(cb)); };
  const st = window.setTimeout;
  window.setTimeout = (fn, ms) => st(typeof fn === 'function' ? timed(fn) : fn, ms);
  const store = {};
  window.GM_getValue = (k, d) => (k in store ? store[k] : d);
  window.GM_setValue = (k, v) => { store[k] = v; };
  window.GM_registerMenuCommand = () => {};
  window.GM_xmlhttpRequest = (r) => st(() => r.onload({ responseText: JSON.stringify({ rates: { TWD: 0.2 } }) }), 30);
  window.fetch = () => Promise.reject(new Error('bench'));
  // 常見簡體字（繁體沒有這些字形）
  const SIMP = /[这为们说时过还会发现开关东车书长门问间给让选购买货单价装样务种带应网页优订评论图专号码线电讯资费视频显录]/;
  const KANA = /[\\u3041-\\u30ff]/;
  const hasSimplified = (leftoverCount) => {
    if (!document.body) return 0;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n, c = 0;
    while ((n = w.nextNode())) {
      const v = n.nodeValue;
      if (!SIMP.test(v) || KANA.test(v)) continue;
      const p = n.parentElement;
      if (!p || p.closest('script,style,noscript,textarea,.amz-orig-title')) continue;
      c++;
      if (!leftoverCount) return 1;
    }
    return c;
  };
  // 在每個工作結束後取樣（＝瀏覽器下一次可能畫到畫面上的狀態）
  let last = performance.now(), prev = 0, queued = false;
  const sample = () => {
    queued = false;
    const now = performance.now();
    b.frames++;
    if (prev) { b.simplifiedFrames++; b.simplifiedMs += now - last; }
    prev = hasSimplified(false);
    last = now;
  };
  const ch = new MessageChannel();
  ch.port1.onmessage = sample;
  new MO(() => { if (!queued && !b.done) { queued = true; ch.port2.postMessage(0); } }).observe(document, { childList: true, subtree: true, characterData: true });
  // 載入完成後再模擬 5 次晚載入的區塊（推薦商品、評論等）
  window.addEventListener('load', () => {
    b.loadSimplifiedMs = Math.round(b.simplifiedMs);
    for (let i = 0; i < 5; i++) st(() => {
      const d = document.createElement('div');
      d.innerHTML = '<span>为您推荐的商品 ' + i + '：这款充电宝质量很好</span><span class="a-price"><span class="a-offscreen">JP¥' + (1000 + i) + '</span></span>';
      document.body.appendChild(d);
    }, 200 + i * 300);
  });
  window.addEventListener('load', () => st(() => { sample(); b.done = true; b.leftover = hasSimplified(true); b.tags = document.querySelectorAll('.amzjp-twd').length; b.cpuMs = Math.round(b.cpuMs * 10) / 10; b.simplifiedMs = Math.round(b.simplifiedMs); }, 2500));
})();`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname !== '/') { res.writeHead(404); return res.end(); }
  try {
    const page = path.basename(u.searchParams.get('page') || 'pj.html');
    const scriptPath = u.searchParams.get('script') || path.join(ROOT, 'amazon-tw-helper.user.js');
    const chunks = Number(u.searchParams.get('chunks')) || 40;
    const delay = Number(u.searchParams.get('delay')) || 50;
    let html = fs.readFileSync(path.join(ROOT, 'test/fixtures-local', page), 'utf8');
    // 拿掉頁面自己的 script 與外部資源，只留靜態內容
    html = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '').replace(/<img\b[^>]*>/gi, '');
    // 腳本以 hostname 判斷站別，量測頁在 localhost，所以代換掉
    let script = fs.readFileSync(scriptPath, 'utf8').replace(/location\.hostname/g, '"www.amazon.co.jp"');
    const atStart = /@run-at\s+document-start/.test(script);
    const esc = (s) => s.replace(/<\/script/gi, '<\\/script');
    const inject = `<script>${esc(OPENCC)}</script><script>{const __t=performance.now();${esc(script)}\n;__bench.cpuMs+=performance.now()-__t;__bench.syncMs=Math.round((performance.now()-__t)*10)/10;__bench.runAt=${JSON.stringify(atStart ? 'document-start' : 'document-end')};}</script>`;
    html = html.replace(/<head[^>]*>/i, (m) => m + `<script>${HARNESS}</script>` + (atStart ? inject : ''));
    if (!atStart) html = html.replace(/<\/body>/i, () => inject + '</body>');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    const size = Math.ceil(html.length / chunks);
    for (let i = 0; i < html.length; i += size) {
      res.write(html.slice(i, i + size));
      await sleep(delay);
    }
    res.end();
  } catch (e) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(String(e.stack || e));
  }
}).listen(PORT, () => console.log('bench: http://localhost:' + PORT + '/?page=pj.html'));
