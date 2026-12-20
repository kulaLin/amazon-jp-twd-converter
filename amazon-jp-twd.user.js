// ==UserScript==
// @name         Amazon 價格轉台幣顯示（JP/US/DE/UK）
// @namespace    lin.amazon-jp-twd
// @version      1.3.0
// @description  在 Amazon JP/US/DE/UK 的價格旁顯示約等於台幣多少（即時匯率，1 小時快取）。含購物車小計、結帳配送費與訂單明細。台幣顯示在原幣別下方、與原幣別同字體大小，不撐寬版面。
// @match        https://www.amazon.co.jp/*
// @match        https://www.amazon.com/*
// @match        https://www.amazon.de/*
// @match        https://www.amazon.co.uk/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @connect      open.er-api.com
// @updateURL    https://raw.githubusercontent.com/kulaLin/amazon-jp-twd-converter/main/amazon-jp-twd.user.js
// @downloadURL  https://raw.githubusercontent.com/kulaLin/amazon-jp-twd-converter/main/amazon-jp-twd.user.js
// ==/UserScript==

(function () {
  'use strict';

  // 各站幣別與金額文字格式
  const SITE = {
    'www.amazon.co.jp': { cur: 'JPY', fallback: 0.2047, re: /(-?)\s*JP¥\s*([0-9][0-9,]*)/g, parse: (s) => parseFloat(s.replace(/,/g, '')) },
    'www.amazon.com':   { cur: 'USD', fallback: 31.5,   re: /(-?)\s*\$\s*([0-9][0-9,]*\.[0-9]{2})/g, parse: (s) => parseFloat(s.replace(/,/g, '')) },
    'www.amazon.de':    { cur: 'EUR', fallback: 36.5,   re: /(-?)\s*([0-9][0-9.]*,[0-9]{2})\s*€/g, parse: (s) => parseFloat(s.replace(/\./g, '').replace(',', '.')) },
    'www.amazon.co.uk': { cur: 'GBP', fallback: 42.0,   re: /(-?)\s*£\s*([0-9][0-9,]*\.[0-9]{2})/g, parse: (s) => parseFloat(s.replace(/,/g, '')) },
  }[location.hostname];
  if (!SITE) return;

  const CACHE_KEY = 'amz_twd_rate_' + SITE.cur;
  const CACHE_TTL = 60 * 60 * 1000; // 1 小時

  function getRate() {
    return new Promise((resolve) => {
      try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        if (cached && Date.now() - cached.t < CACHE_TTL) return resolve(cached.r);
      } catch (e) { /* ignore */ }
      GM_xmlhttpRequest({
        method: 'GET',
        url: 'https://open.er-api.com/v6/latest/' + SITE.cur,
        onload: (res) => {
          try {
            const r = JSON.parse(res.responseText).rates.TWD;
            if (r > 0) {
              localStorage.setItem(CACHE_KEY, JSON.stringify({ r, t: Date.now() }));
              return resolve(r);
            }
          } catch (e) { /* ignore */ }
          resolve(SITE.fallback);
        },
        onerror: () => resolve(SITE.fallback),
      });
    });
  }

  const fmt = (n) => Math.round(n).toLocaleString('zh-TW');

  function makeTag(amount, rate, negative) {
    const tag = document.createElement('span');
    tag.className = 'amzjp-twd';
    tag.textContent = `≈ ${negative ? '-' : ''}NT$${fmt(Math.abs(amount) * rate)}`;
    tag.title = `匯率 1 ${SITE.cur} = ${rate.toFixed(4)} TWD（約估）`;
    // 顯示在原幣別下方、右對齊、與原幣別同字體大小，不撐寬版面
    tag.style.cssText =
      'display:block;font-size:1em;font-weight:inherit;color:#067d62;white-space:nowrap;text-align:right;';
    return tag;
  }

  // 1) 一般價格區塊（商品頁主價、購買框、搜尋列表）
  function annotatePrices(rate) {
    document.querySelectorAll('.a-price .a-offscreen').forEach((el) => {
      const host = el.closest('.a-price');
      if (!host || host.dataset.twdDone) return;
      const text = el.textContent || '';
      const matches = [...text.matchAll(SITE.re)];
      let amount = null;
      if (matches.length) amount = SITE.parse(matches[0][2]);
      else {
        const m = text.replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)/);
        if (m) amount = parseFloat(m[1]);
      }
      if (!amount || amount < 1) return;
      host.dataset.twdDone = '1';
      host.appendChild(makeTag(amount, rate, false));
    });
  }

  // 2) 純文字金額（購物車小計、結帳配送選項、訂單明細）
  function annotateText(rate) {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p || p.closest('.amzjp-twd, .a-price, script, style, textarea')) return NodeFilter.FILTER_REJECT;
        SITE.re.lastIndex = 0;
        return SITE.re.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const matches = [...node.nodeValue.matchAll(SITE.re)];
      if (!matches.length) return;
      const last = matches[matches.length - 1];
      const amount = SITE.parse(last[2]);
      if (isNaN(amount)) return;
      const next = node.nextSibling;
      if (next && next.classList && next.classList.contains('amzjp-twd')) return;
      node.parentNode.insertBefore(makeTag(amount, rate, last[1] === '-'), node.nextSibling);
    });
  }

  function annotate(rate) {
    annotatePrices(rate);
    annotateText(rate);
  }

  getRate().then((rate) => {
    annotate(rate);
    let timer = null;
    const obs = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => annotate(rate), 400);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
})();
