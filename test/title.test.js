const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers');

const JP = 'www.amazon.co.jp';
const ASIN = 'B07CVWTCD2';
const JA = 'タブレットホルダー 【トラック運転手の愛用者が多い】 車載 国内';
const page = (title) => `<html><body><div><span id="productTitle" class="a-size-large">   ${title}   </span></div></body></html>`;
const okFetch = (title) => () => Promise.resolve({ ok: true, text: () => Promise.resolve(page(title)) });
const body = '<h1><span id="productTitle"> GP‐PRO 平板电脑 支架 车载 </span></h1>';

test('原文標題：簡中頁面會抓日文原文顯示在標題下方，且不帶 cookie', async () => {
  const p = await load({ host: JP, path: `/dp/${ASIN}`, lang: 'zh-cn', body, fetch: okFetch(JA) });
  assert.equal(p.calls.fetch.length, 1);
  assert.equal(p.calls.fetch[0].url, `https://${JP}/dp/${ASIN}?language=ja_JP`);
  assert.equal(p.calls.fetch[0].init.credentials, 'omit', '帶 cookie 會把使用者的語言設定改成日文');
  const div = p.doc.querySelector('.amz-orig-title');
  assert.equal(div.textContent, '原文：' + JA, '原文不可被簡轉繁改動');
  assert.equal(div.previousElementSibling.id, 'productTitle');
  assert.equal(div.style.color, 'inherit', '原文與商品標題同色');
  assert.equal(div.style.fontSize, '18px', '比商品標題小一級');
  assert.match(div.style.borderLeft, /^3px solid/, '左側直線（引用樣式）');
  assert.equal(div.style.textDecoration, '', '不用底線，避免像連結');
  assert.equal(div.firstElementChild.textContent, '原文：');
  assert.notEqual(div.firstElementChild.style.color, '', '「原文：」標示維持灰色');
  assert.equal(p.doc.querySelector('#productTitle').textContent.trim(), 'GP‐PRO 平板電腦 支架 車載');
  assert.equal(JSON.parse(p.w.localStorage.getItem('amz_orig_title_' + ASIN)).v, JA);
  await p.settle();
  assert.equal(p.doc.querySelectorAll('.amz-orig-title').length, 1);
  assert.equal(p.calls.fetch.length, 1);
  p.close();
});

test('原文標題：有快取就不再抓', async () => {
  const p = await load({ host: JP, path: `/gp/product/${ASIN}`, lang: 'zh-cn', body, storage: { ['amz_orig_title_' + ASIN]: { v: JA, t: Date.now() - 1000 } } });
  assert.equal(p.calls.fetch.length, 0);
  assert.equal(p.doc.querySelector('.amz-orig-title').textContent, '原文：' + JA);
  p.close();
});

test('原文標題：頁面本來就是原文語系時不抓', async () => {
  const p = await load({ host: JP, path: `/dp/${ASIN}`, lang: 'ja-jp', body: `<span id="productTitle">${JA}</span>`, fetch: okFetch(JA) });
  assert.equal(p.calls.fetch.length, 0);
  assert.equal(p.doc.querySelector('.amz-orig-title'), null);
  p.close();
});

test('原文標題：抓失敗、被擋（非 200）、頁面沒有標題都不顯示也不快取', async () => {
  const cases = [
    () => Promise.reject(new Error('offline')),
    () => Promise.resolve({ ok: false, status: 503, text: () => Promise.resolve(page(JA)) }),
    () => Promise.resolve({ ok: true, text: () => Promise.resolve('<html><body>captcha</body></html>') }),
  ];
  for (const fetch of cases) {
    const p = await load({ host: JP, path: `/dp/${ASIN}`, lang: 'zh-cn', body, fetch });
    assert.equal(p.doc.querySelector('.amz-orig-title'), null);
    assert.equal(p.w.localStorage.getItem('amz_orig_title_' + ASIN), null);
    assert.deepEqual(p.errors, []);
    p.close();
  }
});

test('原文標題：切到另一個商品（規格切換）時換成新的原文', async () => {
  const titles = { [ASIN]: JA, B000000002: '別の商品 ホルダー' };
  const fetch = (url) => Promise.resolve({ ok: true, text: () => Promise.resolve(page(titles[url.match(/dp\/(\w+)/)[1]])) });
  const p = await load({ host: JP, path: `/dp/${ASIN}`, lang: 'zh-cn', body, fetch });
  p.w.history.pushState({}, '', '/dp/B000000002?th=1');
  p.doc.querySelector('#productTitle').textContent = ' 另一个商品 ';
  await p.settle();
  const divs = [...p.doc.querySelectorAll('.amz-orig-title')].map((d) => d.textContent);
  assert.deepEqual(divs, ['原文：別の商品 ホルダー']);
  p.close();
});

test('原文標題：過期與過多的快取會被清掉', async () => {
  const storage = { other_key: 'keep' };
  const now = Date.now();
  storage.amz_orig_title_OLD0000001 = { v: 'x', t: now - 8 * 24 * 3600e3 };
  for (let i = 0; i < 320; i++) storage['amz_orig_title_N' + String(i).padStart(9, '0')] = { v: 'x', t: now - i * 1000 };
  const p = await load({ host: JP, path: `/dp/${ASIN}`, lang: 'zh-cn', body, storage, fetch: okFetch(JA) });
  const keys = Object.keys(p.w.localStorage).filter((k) => k.startsWith('amz_orig_title_'));
  assert.ok(keys.length <= 301, 'count=' + keys.length);
  assert.equal(p.w.localStorage.getItem('amz_orig_title_OLD0000001'), null);
  assert.equal(p.w.localStorage.getItem('other_key'), 'keep');
  assert.ok(p.w.localStorage.getItem('amz_orig_title_' + ASIN));
  p.close();
});

test('原文標題：歐元區各站用各自的原文語系抓', async () => {
  for (const [host, want] of [['www.amazon.fr', 'fr_FR'], ['www.amazon.it', 'it_IT'], ['www.amazon.es', 'es_ES'], ['www.amazon.nl', 'nl_NL'], ['www.amazon.com.be', 'fr_BE'], ['www.amazon.ie', 'en_IE']]) {
    const lang = host.endsWith('.ie') ? 'zh-tw' : 'en-gb';
    const p = await load({ host, path: `/dp/${ASIN}`, lang, rate: 35, body: '<span id="productTitle">Tablet holder</span>', fetch: okFetch('Titre original') });
    assert.equal(p.calls.fetch[0].url, `https://${host}/dp/${ASIN}?language=${want}`);
    assert.equal(p.doc.querySelector('.amz-orig-title').textContent, '原文：Titre original');
    p.close();
  }
});
