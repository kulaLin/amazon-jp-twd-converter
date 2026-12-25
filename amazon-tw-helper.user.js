// ==UserScript==
// @name         Amazon 台灣購物助手（台幣換算・繁體中文・原文標題）
// @namespace    lin.amazon-jp-twd
// @homepageURL  https://github.com/kulaLin/amazon-tw-helper
// @supportURL   https://github.com/kulaLin/amazon-tw-helper/issues
// @license      MIT
// @icon         data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAACXBIWXMAAAPoAAAD6AG1e1JrAAABYElEQVRo3u2a3Q2CMBDH/5OoG7CCA+gCJiZ+LOKDL+7BAk7gGzM4hhucRb14KRRKLMKRu+SCD5b+f70PCC0QMDogoyPO7lo4fzinP/vjNfdbQ4ZYcwPmbkA+gOA2z2mDeZv49UCrHR+VPVZN4kmF+xC0xWzkK1+NhEynkeZ8a018u40+8ewZPm1KJ4DTjk+f1xqBAsqKt1LMUCz+5QZgAAZgAAZgAOMUd1kSXU9E99v7WnoUAP+5vMEQwsu5Q1ajqT4CbAHq3gF4AWUUAnoQDB8bh3CIFOLfnQF8CB78D5ByXhbMEGydi9iHkDApa8RPFbnaXBPRRdy1sGSXaILinJZipWB5P3mfllpE5+Lq03yhnE7JnwMpQX5sEkjS8upSIUZ0gjpCL12E89zv6T08HO1dyAAMwAAMwADUf9xV/nl9AhscureY1G/yid15XdusOyyms9E9iaMGkzjsofG4zRPLk2p5OhYwSgAAAABJRU5ErkJggg==
// @version      1.7.9
// @description  給台灣使用者的 Amazon 輔助（日本、美國、英國與歐元區各站）：價格旁顯示約等於台幣多少（即時匯率，含購物車與結帳明細）；商品標題下方顯示原文名稱；Amazon JP 選簡體中文時自動轉成繁體中文（台灣用語）。
// @match        https://www.amazon.co.jp/*
// @match        https://www.amazon.com/*
// @match        https://www.amazon.de/*
// @match        https://www.amazon.co.uk/*
// @match        https://www.amazon.fr/*
// @match        https://www.amazon.it/*
// @match        https://www.amazon.es/*
// @match        https://www.amazon.nl/*
// @match        https://www.amazon.com.be/*
// @match        https://www.amazon.ie/*
// @run-at       document-start
// @noframes
// @require      https://cdn.jsdelivr.net/npm/opencc-js@1.4.2/dist/umd/cn2t.js#sha256=d66d920069ab526db08c6f2bc15fcf6feb7d07de3cf98e7e27c0aaf7d136baee
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      open.er-api.com
// @updateURL    https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/amazon-tw-helper.user.js
// @downloadURL  https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/amazon-tw-helper.user.js
// ==/UserScript==

/* global OpenCC, GM_xmlhttpRequest, GM_getValue, GM_setValue, GM_registerMenuCommand */

(function () {
  'use strict';

  // ───────────────────────── 站別設定 ─────────────────────────
  // pre：寫在金額前面的幣別符號；post：寫在金額後面的（德式 12,99 €）
  // 符號前不可緊接英文字母，避免把 CA$、HK$、NT$、CN¥ 當成本站幣別
  // s2t：是否提供簡體→繁體（只有 Amazon JP：它的中文介面只有簡體）
  // lang：該站原文語系（html lang 的前綴）；origLang：抓原文標題用的 language 參數
  // 歐元區各站共用同一組設定，只差原文語系
  const EUR = (lang, origLang) => ({ cur: 'EUR', fallback: 36.5, pre: '€', post: '€', quick: /€/, lang, origLang });
  const SITE = {
    'www.amazon.co.jp': { cur: 'JPY', fallback: 0.2047, pre: 'JP[¥￥]|(?<![A-Za-z])[¥￥]', post: '', quick: /[¥￥]/, lang: 'ja', origLang: 'ja_JP', s2t: true },
    'www.amazon.com':   { cur: 'USD', fallback: 31.5,   pre: 'US\\$|(?<![A-Za-z])\\$',     post: '', quick: /\$/,   lang: 'en', origLang: 'en_US' },
    'www.amazon.co.uk': { cur: 'GBP', fallback: 42.0,   pre: '£', post: '', quick: /£/, lang: 'en', origLang: 'en_GB' },
    'www.amazon.de':     EUR('de', 'de_DE'),
    'www.amazon.fr':     EUR('fr', 'fr_FR'),
    'www.amazon.it':     EUR('it', 'it_IT'),
    'www.amazon.es':     EUR('es', 'es_ES'),
    'www.amazon.nl':     EUR('nl', 'nl_NL'),
    'www.amazon.com.be': EUR('fr', 'fr_BE'), // 比利時站有法文、荷蘭文、英文，原文以法文為準
    'www.amazon.ie':     EUR('en', 'en_IE'),
  }[location.hostname];
  if (!SITE) return;

  // 金額：1,234 / 1,234.56 / 1.234,56 / 1234（結尾一定是數字，不吃句尾標點）
  // 法文介面的千分位是不換行空白（1 234,56 €），只認這幾種特殊空白，不認一般空白以免把兩個數字黏在一起
  const NBSP = '\\u00a0\\u202f\\u2009';
  const NUM = '[0-9]{1,3}(?:[' + NBSP + '][0-9]{3})+(?:[.,][0-9]{1,2})?|[0-9](?:[0-9.,]*[0-9])?';
  // 負號只在前面不是數字時才算（「¥1,000 - ¥2,000」是價格區間，不是負數）
  const NEG = '(?:(?<![0-9]\\s{0,3})([-−])\\s*)?';
  // 擷取群組：1=負號、2=符號在前的金額、3=符號在後的金額
  const PRICE_RE = new RegExp(
    NEG + '(?:(?:' + SITE.pre + ')\\s*(' + NUM + ')' + (SITE.post ? '|(' + NUM + ')\\s*(?:' + SITE.post + ')' : '') + ')',
    'g'
  );

  // 依「最後一個分隔符後面有幾位數」判斷小數點：1～2 位是小數，其餘都是千分位
  // 這樣 1,234.56（英式）與 1.234,56（德式）都能解析，amazon.de 切英文介面也不會算錯
  function parseAmount(raw) {
    const s = raw.replace(/[\u00a0\u202f\u2009]/g, '');
    const m = /^(.*)[.,](\d{1,2})$/.exec(s);
    const n = m ? parseFloat(m[1].replace(/[.,]/g, '') + '.' + m[2]) : parseFloat(s.replace(/[.,]/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  // 回傳文字中所有本站幣別的金額 [{ amount, negative }]
  function findPrices(text) {
    const out = [];
    if (!text || !SITE.quick.test(text)) return out;
    for (const m of text.matchAll(PRICE_RE)) {
      const amount = parseAmount(m[2] || m[3]);
      if (amount !== null) out.push({ amount, negative: !!m[1] });
    }
    return out;
  }

  // ───────────────────────── 匯率 ─────────────────────────
  const CACHE_KEY = 'amz_twd_rate_' + SITE.cur;
  const CACHE_TTL = 60 * 60 * 1000; // 1 小時
  const RATE_TIMEOUT = 8000;

  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 容量滿或被停用就算了 */ }
  }

  // 回傳 { rate, src }；src：live 即時 / cache 快取 / stale 過期快取 / fallback 內建備用
  function getRate() {
    return new Promise((resolve) => {
      const cached = readJSON(CACHE_KEY);
      const cacheOk = cached && cached.r > 0;
      if (cacheOk && Date.now() - cached.t < CACHE_TTL) return resolve({ rate: cached.r, src: 'cache' });
      let settled = false;
      const done = (v) => { if (!settled) { settled = true; resolve(v); } };
      // 抓不到時：有舊快取就用舊的（比寫死的備用值準），再沒有才用備用值
      const fail = () => done(cacheOk ? { rate: cached.r, src: 'stale' } : { rate: SITE.fallback, src: 'fallback' });
      try {
        GM_xmlhttpRequest({
          method: 'GET',
          url: 'https://open.er-api.com/v6/latest/' + SITE.cur,
          timeout: RATE_TIMEOUT,
          onload: (res) => {
            try {
              const r = JSON.parse(res.responseText).rates.TWD;
              if (Number.isFinite(r) && r > 0) {
                writeJSON(CACHE_KEY, { r, t: Date.now() });
                return done({ rate: r, src: 'live' });
              }
            } catch (e) { /* 落到 fail */ }
            fail();
          },
          onerror: fail,
          ontimeout: fail,
          onabort: fail,
        });
      } catch (e) { fail(); }
      // 保險：腳本管理器沒回呼時也不要卡住
      setTimeout(fail, RATE_TIMEOUT + 2000);
    });
  }

  // ───────────────────────── 語言／貨幣選單裡的說明 ─────────────────────────
  // 選單是滑鼠移過去才載入，結構可能會變，所以用文字辨認選項，不靠 Amazon 的 class。
  // 選項文字可能分成好幾層（例如「ZH」另外包一層），往上找幾層到整個選項
  function menuOption(node, re) {
    if (location.pathname.includes('/customer-preferences/')) return null; // 完整的設定頁不加
    let host = node.parentElement;
    for (let i = 0; host && i < 3 && !re.test(host.textContent); i++) host = host.parentElement;
    return host && re.test(host.textContent) && !host.closest('select,button') ? host : null;
  }

  function makeMenuNote(node, text) {
    const note = document.createElement('span');
    note.className = 'amz-tw-note';
    note.textContent = text;
    note.style.cssText = 'display:block;font-size:11px;line-height:1.4;color:#565959;white-space:normal;';
    // 選單打開、有了實際位置之後，再把說明對齊選項文字的左緣（避開前面的圓形選取鈕）
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        const box = note.getBoundingClientRect();
        if (!box.width) return;
        const range = document.createRange();
        range.selectNodeContents(node);
        const shift = range.getBoundingClientRect().left - box.left;
        if (shift > 1 && shift < 80) note.style.marginLeft = Math.round(shift) + 'px';
        ro.disconnect();
      });
      ro.observe(note);
    }
    return note;
  }

  // 「JP¥ - JPY - 日元」下方註明台幣是這支腳本加的。貨幣選成台幣時不換算，也就不會出現這行
  const CUR_OPTION = new RegExp('^\\s*\\S{1,4}\\s*-\\s*' + SITE.cur + '\\s*-\\s*\\S.{0,30}$');
  function addCurrencyNote(node) {
    const host = menuOption(node, CUR_OPTION);
    if (!host) return;
    // 同一列右邊還有「更改」連結，說明要放在整列下面才不會把它擠開
    let row = host;
    while (row.parentElement && /^inline/.test(getComputedStyle(row).display)) row = row.parentElement;
    if (row.parentElement && /flex|grid/.test(getComputedStyle(row.parentElement).display)) row = row.parentElement;
    const whole = row !== document.body && row.textContent.trim().length <= 50;
    const next = row.nextElementSibling;
    if (whole && next && next.classList.contains('amz-tw-note')) return;
    const note = makeMenuNote(node, '已由「Amazon 台灣購物助手」加註約略台幣');
    if (whole) row.insertAdjacentElement('afterend', note);
    else host.appendChild(note);
  }

  // ───────────────────────── 台幣標籤 ─────────────────────────
  let RATE = null; // { rate, src }
  const nf = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 });
  const TAG_CLASS = 'amzjp-twd';
  const MAX_PRICES_PER_TAG = 3;
  // 不指定 text-align：跟著所在區塊的對齊方式走，台幣才會貼在價格下方
  // （靠左的商品頁主價貼左邊，靠右的訂單明細貼右邊）。寫死靠右時，寬欄位裡的台幣會跑到最右邊、離價格很遠
  const STYLE_BLOCK = 'display:block;font-size:1em;font-weight:inherit;color:#067d62;white-space:nowrap;';
  const STYLE_INLINE = 'display:inline;font-size:1em;font-weight:inherit;color:#067d62;white-space:nowrap;margin-left:.3em;';

  const twdText = (prices) =>
    '≈ ' + prices.slice(0, MAX_PRICES_PER_TAG)
      .map((p) => (p.negative ? '-' : '') + 'NT$' + nf.format(Math.abs(p.amount) * RATE.rate))
      .join(' / ');
  const priceKey = (prices) => prices.map((p) => (p.negative ? '-' : '') + p.amount).join('|');

  function makeTag(prices, inline) {
    const tag = document.createElement('span');
    tag.className = TAG_CLASS;
    tag.textContent = twdText(prices);
    const note = { live: '', cache: '', stale: '，匯率來源暫時連不上，使用上次的匯率', fallback: '，匯率來源連不上，使用內建備用匯率' }[RATE.src] || '';
    tag.title = `匯率 1 ${SITE.cur} = ${RATE.rate.toFixed(4)} TWD（約估${note}）`;
    tag.style.cssText = inline ? STYLE_INLINE : STYLE_BLOCK;
    return tag;
  }

  // 1) 一般價格區塊（商品頁主價、購買框、搜尋列表）
  function annotatePriceHost(host) {
    const off = host.querySelector('.a-offscreen');
    let text = off ? off.textContent.trim() : '';
    // 新版版面有時 .a-offscreen 是空的，改讀畫面上顯示的那一段
    if (!text || text === 'null') {
      const vis = host.querySelector('[aria-hidden="true"]');
      text = vis ? vis.textContent.trim() : '';
    }
    let prices = findPrices(text);
    // 沒有幣別符號時只接受「純數字」；像「TWD 448.92」這種別的幣別一律不換算
    if (!prices.length && /^[0-9][0-9.,]*$/.test(text)) {
      const amount = parseAmount(text.replace(/[.,]+$/, ''));
      if (amount !== null) prices = [{ amount, negative: false }];
    }
    const old = host.querySelector(':scope > .' + TAG_CLASS);
    if (!prices.length) {
      if (old) old.remove();
      delete host.dataset.twdAmount;
      return;
    }
    const first = [prices[0]];
    const key = priceKey(first);
    // 切換規格時 Amazon 會重用同一個 .a-price 節點改價格：金額沒變且標籤還在才跳過
    if (old && host.dataset.twdAmount === key) return;
    if (old) old.remove();
    host.dataset.twdAmount = key;
    host.appendChild(makeTag(first, false));
  }

  function annotatePrices(root) {
    const up = root.closest('.a-price');
    if (up) return annotatePriceHost(up);
    if (root.matches('.a-price')) annotatePriceHost(root);
    const hosts = root.getElementsByClassName('a-price');
    // getElementsByClassName 是即時集合，先複製再處理
    for (const host of Array.from(hosts)) annotatePriceHost(host);
  }

  // 2) 純文字金額（購物車小計、結帳配送選項、訂單明細）
  const TEXT_SKIP = '.amzjp-twd,.a-price,.a-offscreen,.aok-offscreen,script,style,noscript,textarea,select,option,title,[contenteditable=""],[contenteditable="true"]';

  function annotateText(root) {
    if (root.closest(TEXT_SKIP)) return;
    // 先清掉失效的標籤（原本的金額文字被改掉或拿走了）
    for (const tag of Array.from(root.querySelectorAll('.' + TAG_CLASS + '[data-twd-text]'))) {
      const prev = tag.previousSibling;
      if (!prev || prev.nodeType !== 3 || priceKey(findPrices(prev.nodeValue)) !== tag.dataset.twdText) tag.remove();
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const hits = [];
    const curOptions = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      // 便宜的檢查放前面：絕大多數文字節點沒有幣別符號
      if (!SITE.quick.test(node.nodeValue)) continue;
      const p = node.parentElement;
      if (!p || p.closest(TEXT_SKIP)) continue;
      if (CUR_OPTION.test(p.textContent) || node.nodeValue.includes(SITE.cur)) curOptions.push(node);
      const prices = findPrices(node.nodeValue);
      if (prices.length) hits.push([node, prices]);
    }
    for (const node of curOptions) addCurrencyNote(node);
    for (const [node, prices] of hits) {
      const key = priceKey(prices);
      const next = node.nextSibling;
      if (next && next.nodeType === 1 && next.classList.contains(TAG_CLASS)) {
        if (next.dataset.twdText === key) continue;
        next.remove();
      }
      // 金額夾在一句話裡就接在句尾，不另起一行；單獨的金額則顯示在下方
      const rest = node.nodeValue.replace(PRICE_RE, '').replace(/[\s:：()（）]/g, '');
      const tag = makeTag(prices, rest.length > 12);
      tag.dataset.twdText = key;
      node.parentNode.insertBefore(tag, node.nextSibling);
    }
  }

  // ───────────────────────── 簡體 → 繁體（台灣用語）─────────────────────────
  // 只在 Amazon JP、且網站語言是簡體中文時啟用；可從油猴選單開關
  const S2T_PREF = 's2t_enabled';
  const gmGet = (k, d) => { try { return GM_getValue(k, d); } catch (e) { return d; } };
  // 網站原本的語言標記；腳本之後會為了換字體去改 <html lang>，判斷語言一律用這個
  let PAGE_LANG = '';
  const isSimplifiedPage = () => /^zh[-_](cn|hans|sg)/i.test(PAGE_LANG);
  // 字體風格：'tw' 台灣字體（預設）、'ja' 與 Amazon JP 日文版相同
  const FONT_PREF = 'font_style';
  const TW_FONTS = '"Microsoft JhengHei","微軟正黑體","PingFang TC","Noto Sans TC","Noto Sans CJK TC"';

  // OpenCC 沒涵蓋的購物常見詞（簡體詞 → 台灣說法），要補詞加在這裡
  const TW_TERMS = [
    ['添加到购物车', '加入購物車'], ['加入购物车', '加入購物車'], ['心愿单', '願望清單'],
    ['包邮', '免運費'], ['发货', '出貨'], ['保修', '保固'], ['当前', '目前'],
    ['账号', '帳號'], ['账户', '帳戶'], ['账单', '帳單'], ['邮箱', '信箱'], ['邮编', '郵遞區號'],
    ['积分', '點數'], ['返现', '現金回饋'], ['满减', '滿額折扣'], ['秒杀', '限時搶購'],
    ['充电宝', '行動電源'], ['移动电源', '行動電源'], ['适配器', '轉接器'], ['数据线', '傳輸線'],
    ['数码', '數位'], ['智能手机', '智慧型手機'], ['触摸屏', '觸控螢幕'], ['摄像头', '攝影鏡頭'],
    ['存储卡', '記憶卡'], ['内存卡', '記憶卡'], ['机顶盒', '機上盒'], ['音箱', '喇叭'], ['耳麦', '耳機麥克風'],
    ['便携式', '攜帶式'], ['便携', '便攜'], ['全局', '全域'], ['回收站', '資源回收筒'], ['博主', '部落客'],
    ['剃须刀', '刮鬍刀'], ['加湿器', '加濕器'], ['除湿机', '除濕機'], ['电饭煲', '電子鍋'], ['空调', '冷氣'],
    ['洗发水', '洗髮精'], ['护发素', '潤髮乳'], ['沐浴露', '沐浴乳'], ['尿不湿', '尿布'], ['创可贴', 'OK繃'],
    ['圆珠笔', '原子筆'], ['透明胶', '透明膠帶'], ['连衣裙', '洋裝'], ['文胸', '內衣'],
    ['猫粮', '貓飼料'], ['狗粮', '狗飼料'], ['宇航员', '太空人'],
    ['酸奶', '優格'], ['土豆', '馬鈴薯'], ['西红柿', '番茄'], ['三文鱼', '鮭魚'], ['金枪鱼', '鮪魚'],
    ['奶酪', '起司'], ['芝士', '起司'], ['冰激凌', '冰淇淋'], ['薯片', '洋芋片'], ['黄油', '奶油'],
    ['色拉', '沙拉'], ['西兰花', '花椰菜'], ['菠萝', '鳳梨'], ['猕猴桃', '奇異果'],
  ];
  // OpenCC 轉完之後再修的字：台灣日常寫「台」不寫「臺」
  //   「查看」在 OpenCC 會變成電腦用語「檢視」，購物網站用「查看」比較自然
  const TW_FIXUPS = [['臺', '台'], ['檢視', '查看']];
  // 「质量」一詞多義：後面接數字／單位（质量：500g）是指重量，保留為「質量」；其餘當作「品質」
  const QUALITY_RE = /质量(?!\s*[:：]?\s*(?:大?约)?\s*[0-9０-９])/g;
  const QUALITY_LABEL = '质量'; // 整格只有這兩個字＝規格表欄名，也保留

  let convertChunk = null; // 第一次用到才建立（建字典約數十毫秒）
  function getConverter() {
    if (convertChunk) return convertChunk;
    const pre = OpenCC.CustomConverter(TW_TERMS);
    const main = OpenCC.Converter({ from: 'cn', to: 'twp' });
    const post = OpenCC.CustomConverter(TW_FIXUPS);
    convertChunk = (s) => post(main(pre(s)));
    return convertChunk;
  }

  const HAN = /[\u3400-\u9fff]/;
  const HIRAGANA = /[\u3041-\u309f]/;
  const KATAKANA = /[\u30a1-\u30ff\uff66-\uff9f]/g;
  const HIRAGANA_G = /[\u3041-\u309f]/g;
  const HAN_G = /[\u3400-\u9fff]/g;
  // 以空白與標點切段，逐段判斷是不是日文
  const SEGMENT = /[^\s、。，,．！!？?（）()【】[\]「」『』:：;；/|]+/g;

  // 日文不能轉（国→國、学→學 會把日文改壞）：
  // 有平假名的一段視為日文；只有片假名的，片假名占一半以上才視為日文（中文句子裡夾品牌名仍要轉）
  function isJapanese(seg) {
    if (HIRAGANA.test(seg)) return true;
    const kata = (seg.match(KATAKANA) || []).length;
    if (!kata) return false;
    const han = (seg.match(HAN_G) || []).length;
    return kata / (kata + han) >= 0.5;
  }

  const memo = new Map();
  const MEMO_MAX = 4000;
  function toTW(text) {
    if (!text || !HAN.test(text)) return text;
    let out = memo.get(text);
    if (out !== undefined) return out;
    // 整段平假名很多＝日文句子（評論、原文說明），整段不動，連裡面用空白隔開的漢字詞也不轉
    const hira = (text.match(HIRAGANA_G) || []).length;
    if (hira && hira / (text.match(HAN_G) || []).length >= 0.2) {
      memo.set(text, text);
      return text;
    }
    const conv = getConverter();
    const src = text.trim() === QUALITY_LABEL ? text : text.replace(QUALITY_RE, '品質');
    out = src.replace(SEGMENT, (seg) => (HAN.test(seg) && !isJapanese(seg) ? conv(seg) : seg));
    if (memo.size >= MEMO_MAX) memo.clear();
    memo.set(text, out);
    return out;
  }

  const S2T_SKIP = 'script,style,noscript,textarea,code,pre,.amz-orig-title,.amz-tw-note,[contenteditable=""],[contenteditable="true"],:not(html)[lang|="ja"]';
  const S2T_ATTRS = ['placeholder', 'title', 'alt', 'aria-label'];
  const S2T_ATTR_SEL = S2T_ATTRS.map((a) => '[' + a + ']').join(',');
  // 文字節點 → { src: 轉換前的原文, out: 轉換後的內容 }；內容沒變就不再處理
  const seen = new WeakMap();

  function convertAttrs(el) {
    for (const a of S2T_ATTRS) {
      const v = el.getAttribute(a);
      if (v) { const t = toTW(v); if (t !== v) el.setAttribute(a, t); }
    }
    // 按鈕上的字（不動使用者自己輸入的文字欄位）
    if (el.tagName === 'INPUT' && /^(submit|button|reset)$/i.test(el.type) && el.value) {
      const t = toTW(el.value);
      if (t !== el.value) el.value = t;
    }
  }

  // 便宜的檢查放前面：已轉過、沒有漢字的節點直接略過，不去查祖先
  function convertTextNode(node) {
    const v = node.nodeValue;
    const rec = seen.get(node);
    if (rec && rec.out === v) return;
    if (!HAN.test(v)) return;
    const p = node.parentElement;
    if (!p || p.closest(S2T_SKIP)) return;
    // 頁面邊下載邊顯示時，同一個文字節點會被一段一段接長。
    // 用當初的簡體原文接上新增的部分重轉，詞才不會被切成兩半而轉錯。
    const src = rec && rec.out && v.startsWith(rec.out) ? rec.src + v.slice(rec.out.length) : v;
    const out = toTW(src);
    if (out !== v) node.nodeValue = out;
    seen.set(node, { src, out });
    if (LANG_OPTION_START.test(out)) addLangNote(node);
  }

  // 語言選單的「中文 (簡體) - ZH」下方註明畫面上的繁體是這支腳本轉的
  const LANG_OPTION_START = /^\s*中文\s*[(（]簡體[)）]/;
  const LANG_OPTION = /^\s*中文\s*[(（]簡體[)）]\s*-\s*ZH\s*$/;
  function addLangNote(node) {
    const host = menuOption(node, LANG_OPTION);
    if (!host) return;
    host.appendChild(makeMenuNote(node, '已由「Amazon 台灣購物助手」轉為繁體'));
  }

  function convertTree(root) {
    if (root.closest(S2T_SKIP)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node);
    for (const node of nodes) convertTextNode(node);
    if (root.matches(S2T_ATTR_SEL + ',input')) convertAttrs(root);
    for (const el of root.querySelectorAll(S2T_ATTR_SEL + ',input[type=submit],input[type=button]')) {
      if (!el.closest(S2T_SKIP)) convertAttrs(el);
    }
  }

  let s2tOn = false;
  function initS2T() {
    PAGE_LANG = document.documentElement.lang || '';
    if (!SITE.s2t) return;
    const enabled = gmGet(S2T_PREF, true) !== false;
    try {
      GM_registerMenuCommand('簡體→繁體（台灣用語）：' + (enabled ? '已開啟，點此關閉' : '已關閉，點此開啟'), () => {
        try { GM_setValue(S2T_PREF, !enabled); } catch (e) { /* ignore */ }
        location.reload();
      });
    } catch (e) { /* 沒有選單功能的管理器就略過 */ }
    s2tOn = enabled && isSimplifiedPage() && typeof OpenCC !== 'undefined';
    if (!s2tOn) return;
    // 字體風格。Amazon JP 的樣式自己指定了日文字體，所以只改 <html lang> 換不了字體（1.7.5、1.7.6 就是這樣沒作用）：
    // 「台灣字體」要用樣式直接蓋過去；「日文版風格」則不動 Amazon 的字體。
    // 英數仍排在最前面用 Amazon 自己的字體；圖示字體（<i>、影片播放器）與等寬字不動
    const ja = gmGet(FONT_PREF, 'tw') === 'ja';
    document.documentElement.lang = ja ? 'ja' : 'zh-TW';
    if (!ja) {
      const skip = ':not(i):not([class*="vjs"]):not(code):not(pre):not(kbd):not(samp):not(.amz-orig-title)';
      const style = document.createElement('style');
      style.id = 'amz-twd-font';
      style.textContent =
        'body,body *' + skip + '{font-family:"Amazon Ember",Arial,' + TW_FONTS + ',sans-serif!important}' +
        // 原文標題維持原文的字體（日文原文用日文字體）
        '.amz-orig-title{font-family:"Amazon Ember",Arial,"Hiragino Kaku Gothic ProN","Hiragino Sans",Meiryo,"Yu Gothic","Noto Sans JP",sans-serif!important}';
      document.documentElement.appendChild(style);
    }
    try {
      GM_registerMenuCommand('字體：' + (ja ? '日文版風格，點此改用台灣字體' : '台灣字體，點此改用日文版風格'), () => {
        try { GM_setValue(FONT_PREF, ja ? 'tw' : 'ja'); } catch (e) { /* ignore */ }
        location.reload();
      });
    } catch (e) { /* 沒有選單功能的管理器就略過 */ }
  }

  // ───────────────────────── 原文商品名 ─────────────────────────
  // 標題下方顯示原文（JP 日文、US/UK 英文、DE 德文）：以原文語系另外抓同一頁，快取 7 天
  const TITLE_PREFIX = 'amz_orig_title_';
  const TITLE_TTL = 7 * 24 * 3600 * 1000;
  const TITLE_MAX = 300;
  const TITLE_SCAN_LIMIT = 1500000; // 標題通常在前幾百 KB，最多讀這麼多字就放棄

  // 清掉過期的標題快取；太多筆時連最舊的一起清，避免 localStorage 越積越多
  function pruneTitleCache() {
    try {
      const items = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(TITLE_PREFIX)) items.push([k, (readJSON(k) || {}).t || 0]);
      }
      const now = Date.now();
      items.sort((a, b) => b[1] - a[1]);
      items.forEach(([k, t], i) => { if (now - t >= TITLE_TTL || i >= TITLE_MAX) localStorage.removeItem(k); });
    } catch (e) { /* ignore */ }
  }

  // 邊下載邊找標題，找到就中斷，不必把整頁（2～3 MB）抓完
  async function fetchOriginalTitle(asin) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    // credentials 一定要 omit：帶 cookie 抓 ?language= 會把使用者的網站語言設定改掉
    const res = await fetch(location.origin + '/dp/' + asin + '?language=' + SITE.origLang, {
      credentials: 'omit',
      signal: ctrl ? ctrl.signal : undefined,
    });
    if (!res.ok) return null;
    const pick = (html) => {
      const m = /<span[^>]*\bid="productTitle"[^>]*>([\s\S]*?)<\/span>/.exec(html);
      if (!m) return null;
      const doc = new DOMParser().parseFromString('<span>' + m[1] + '</span>', 'text/html');
      return doc.body.textContent.trim() || null;
    };
    if (!res.body || !res.body.getReader || typeof TextDecoder === 'undefined') return pick(await res.text());
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let html = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (value) html += dec.decode(value, { stream: true });
      const title = pick(html);
      if (title || done || html.length > TITLE_SCAN_LIMIT) {
        if (!done && ctrl) ctrl.abort();
        return title;
      }
    }
  }

  let prunedTitles = false;
  function showOriginalTitle() {
    const titleEl = document.querySelector('#productTitle');
    if (!titleEl) return;
    // 頁面本來就是原文語系，不用再抓一次
    if (PAGE_LANG.toLowerCase().startsWith(SITE.lang)) return;
    const asin = (location.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/) || [])[1];
    if (!asin || titleEl.dataset.origAsin === asin) return;
    titleEl.dataset.origAsin = asin;
    // 換成別的商品（規格切換）時，舊的原文要拿掉
    document.querySelectorAll('.amz-orig-title').forEach((d) => { if (d.dataset.asin !== asin) d.remove(); });
    const render = (orig) => {
      if (!orig || titleEl.dataset.origAsin !== asin || !titleEl.isConnected) return;
      if (orig.trim() === titleEl.textContent.trim()) return;
      if (document.querySelector('.amz-orig-title[data-asin="' + asin + '"]')) return;
      const div = document.createElement('div');
      div.className = 'amz-orig-title';
      div.dataset.asin = asin;
      // 左側一條灰色直線（引用樣式）就足以和商品標題區分，不另外加「原文：」字樣；
      // 不用底線或外框以免像連結、按鈕。字體大小、行高、顏色都跟商品標題一樣
      div.textContent = orig.trim();
      div.title = '原文標題';
      div.lang = SITE.lang; // 原文用該語言的字體顯示（日文原文就和日文版頁面同一套字體）
      const cs = getComputedStyle(titleEl);
      const px = parseFloat(cs.fontSize) || 24;
      const lh = parseFloat(cs.lineHeight) ? cs.lineHeight : '1.3';
      div.style.cssText = 'font-size:' + px + 'px;color:inherit;font-weight:400;margin-top:8px;line-height:' + lh + ';border-left:3px solid #BBBFBF;padding-left:10px;';
      titleEl.insertAdjacentElement('afterend', div);
    };
    const key = TITLE_PREFIX + asin;
    const c = readJSON(key);
    if (c && c.v && Date.now() - c.t < TITLE_TTL) return render(c.v);
    if (!prunedTitles) { prunedTitles = true; pruneTitleCache(); }
    fetchOriginalTitle(asin)
      .then((orig) => {
        if (!orig) return;
        writeJSON(key, { v: orig, t: Date.now() });
        render(orig);
      })
      .catch(() => { /* 抓不到就不顯示 */ });
  }

  // ───────────────────────── 排程：只處理有變動的區塊 ─────────────────────────
  // 簡轉繁：在變動通知裡「當場」轉。變動通知在瀏覽器畫出畫面之前送達，
  //         所以新出現的簡體字不會先閃一下才變繁體。只處理新增的節點，成本很低。
  // 台幣  ：要查樣式選擇器、插入節點，比較重，所以集中起來稍後一次處理。
  const pending = new Set();
  let timer = null;
  let firstQueuedAt = 0;
  let observer = null;
  const DEBOUNCE = 250;
  const MAX_WAIT = 1000; // 頁面一直在變動時，最慢也要 1 秒處理一次

  // 只留最上層的節點（其餘已被祖先涵蓋），避免同一棵子樹重複走
  function topMost(set) {
    const out = [];
    for (const n of set) {
      if (!n.isConnected) continue;
      let p = n.parentNode;
      while (p && !set.has(p)) p = p.parentNode;
      if (!p) out.push(n);
    }
    return out;
  }

  function flush() {
    timer = null;
    firstQueuedAt = 0;
    const roots = topMost(pending);
    pending.clear();
    if (RATE) {
      for (const root of roots) {
        try { annotatePrices(root); annotateText(root); } catch (e) { console.warn('[amazon-twd]', e); }
      }
    }
    try { showOriginalTitle(); } catch (e) { console.warn('[amazon-twd]', e); }
    // 丟掉自己剛剛造成的變動紀錄，避免白跑一輪
    if (observer) observer.takeRecords();
  }

  function schedule() {
    const now = Date.now();
    if (!firstQueuedAt) firstQueuedAt = now;
    clearTimeout(timer);
    timer = setTimeout(flush, Math.max(0, Math.min(DEBOUNCE, firstQueuedAt + MAX_WAIT - now)));
  }

  function onMutations(records) {
    const before = pending.size;
    const els = s2tOn ? new Set() : null;
    const texts = s2tOn ? new Set() : null;
    const attrs = s2tOn ? new Set() : null;
    for (const r of records) {
      if (r.type === 'attributes') {
        if (attrs) attrs.add(r.target);
      } else if (r.type === 'characterData') {
        const p = r.target.parentElement;
        if (!p || p.classList.contains(TAG_CLASS)) continue;
        pending.add(p);
        if (texts && r.target.nodeType === 3) texts.add(r.target);
      } else {
        for (const n of r.addedNodes) {
          if (n.nodeType === 1) {
            if (n.classList.contains(TAG_CLASS) || n.classList.contains('amz-orig-title')) continue;
            pending.add(n);
            if (els) els.add(n);
          } else if (n.nodeType === 3 && n.parentElement) {
            pending.add(n.parentElement);
            if (texts) texts.add(n);
          }
        }
      }
    }
    if (s2tOn) {
      try {
        for (const el of topMost(els)) convertTree(el);
        for (const t of texts) if (t.isConnected) convertTextNode(t);
        for (const el of attrs) if (el.isConnected && !el.closest(S2T_SKIP)) convertAttrs(el);
      } catch (e) { console.warn('[amazon-twd]', e); }
      // 自己改字造成的變動紀錄不用再看
      observer.takeRecords();
    }
    if (pending.size !== before || (pending.size && !timer)) schedule();
  }

  function start() {
    initS2T();
    observer = new MutationObserver(onMutations);
    const opts = { childList: true, subtree: true, characterData: true };
    if (s2tOn) { opts.attributes = true; opts.attributeFilter = S2T_ATTRS; }
    // 從 document 開始看，頁面還在下載時新進來的內容也接得到
    observer.observe(document, opts);
    // 腳本啟動時已經在頁面上的內容先處理一次；簡轉繁不必等匯率
    if (s2tOn) {
      try { convertTree(document.documentElement); } catch (e) { console.warn('[amazon-twd]', e); }
      observer.takeRecords();
    }
    getRate().then((r) => {
      RATE = r;
      pending.add(document.documentElement);
      schedule();
    });
  }

  // document-start 時 <html> 偶爾還沒建立，等它出現再開始（要靠它的 lang 判斷語言）
  if (document.documentElement) start();
  else {
    const wait = new MutationObserver(() => {
      if (!document.documentElement) return;
      wait.disconnect();
      start();
    });
    wait.observe(document, { childList: true });
  }
})();
