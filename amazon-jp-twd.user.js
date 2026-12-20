// ==UserScript==
// @name         Amazon JP 日幣轉台幣顯示
// @namespace    lin.amazon-jp-twd
// @version      1.2.0
// @description  在 Amazon.co.jp 的 JP¥ 價格旁顯示約等於台幣多少（即時匯率，1 小時快取）。含購物車小計、結帳配送費與訂單明細。台幣字體與原幣別同大。
// @match        https://www.amazon.co.jp/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @connect      open.er-api.com
// @updateURL    https://raw.githubusercontent.com/kulaLin/amazon-jp-twd-converter/main/amazon-jp-twd.user.js
// @downloadURL  https://raw.githubusercontent.com/kulaLin/amazon-jp-twd-converter/main/amazon-jp-twd.user.js
// ==/UserScript==

(function () {
  'use strict';

  const CACHE_KEY = 'amzjp_twd_rate';
  const CACHE_TTL = 60 * 60 * 1000; // 1 小時
  const FALLBACK_RATE = 0.2047; // 抓不到匯率時的備用值（2026-12-20 匯率）

  function getRate() {
    return new Promise((resolve) => {
      try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        if (cached && Date.now() - cached.t < CACHE_TTL) return resolve(cached.r);
      } catch (e) { /* ignore */ }
      GM_xmlhttpRequest({
        method: 'GET',
        url: 'https://open.er-api.com/v6/latest/JPY',
        onload: (res) => {
          try {
            const r = JSON.parse(res.responseText).rates.TWD;
            if (r > 0) {
              localStorage.setItem(CACHE_KEY, JSON.stringify({ r, t: Date.now() }));
              return resolve(r);
            }
          } catch (e) { /* ignore */ }
          resolve(FALLBACK_RATE);
        },
        onerror: () => resolve(FALLBACK_RATE),
      });
    });
  }

  const fmt = (n) => Math.round(n).toLocaleString('zh-TW');

  function makeTag(jpy, rate, negative) {
    const tag = document.createElement('span');
    tag.className = 'amzjp-twd';
    tag.textContent = ` ≈ ${negative ? '-' : ''}NT$${fmt(Math.abs(jpy) * rate)}`;
    tag.title = `匯率 1 JPY = ${rate.toFixed(4)} TWD（約估）`;
    // 字體大小繼承原幣別元素（同大），只換顏色
    tag.style.cssText = 'display:block;font-size:1em;font-weight:inherit;color:#067d62;white-space:nowrap;text-align:right;';
    return tag;
  }

  // 1) 一般價格區塊（商品頁主價、購買框、搜尋列表）
  function annotatePrices(rate) {
    document.querySelectorAll('.a-price .a-offscreen').forEach((el) => {
      const host = el.closest('.a-price');
      if (!host || host.dataset.twdDone) return;
      const m = (el.textContent || '').replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)/);
      if (!m) return;
      const jpy = parseFloat(m[1]);
      if (!jpy || jpy < 10) return;
      host.dataset.twdDone = '1';
      host.appendChild(makeTag(jpy, rate, false));
    });
  }

  // 2) 純文字 JP¥ 金額（購物車小計、結帳配送選項、訂單明細：商品/配送費/進口費用/合計/禮品卡/總計）
  //    掃描文字節點，凡含 JP¥數字 的，在其後插入台幣（同字體大小）
  const AMOUNT_RE = /(-?)\s*JP¥\s*([0-9][0-9,]*)/g;
  function annotateText(rate) {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue.includes('JP¥')) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p || p.closest('.amzjp-twd, .a-price, script, style, textarea')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const text = node.nodeValue;
      const matches = [...text.matchAll(AMOUNT_RE)];
      if (!matches.length) return;
      // 只處理最後一個金額（明細列通常一個金額），插在該文字節點之後
      const last = matches[matches.length - 1];
      const jpy = parseInt(last[2].replace(/,/g, ''), 10);
      if (isNaN(jpy)) return;
      const parent = node.parentElement;
      if (parent.dataset && parent.dataset.twdDone) return;
      // 避免同一列重複標（MutationObserver 會再掃）
      const next = node.nextSibling;
      if (next && next.classList && next.classList.contains('amzjp-twd')) return;
      const tag = makeTag(jpy, rate, last[1] === '-');
      node.parentNode.insertBefore(tag, node.nextSibling);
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
