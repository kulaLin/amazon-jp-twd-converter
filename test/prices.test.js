const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, price } = require('./helpers');

const JP = 'www.amazon.co.jp';

test('JP：.a-price 區塊標上台幣', async () => {
  const p = await load({ host: JP, body: `<div id="a">${price('JP¥2,180')}</div><div id="b">${price('市场价: JP¥2,999')}</div>` });
  assert.deepEqual(p.tags('#a'), ['≈ NT$436']);
  assert.deepEqual(p.tags('#b'), ['≈ NT$600']);
  assert.deepEqual(p.errors, []);
  p.close();
});

test('JP：Amazon 已用台幣顯示（TWD 448.92）時不可當成日圓再換算', async () => {
  const p = await load({ host: JP, body: price('TWD 448.92', 'TWD448.92') + price('市场价: TWD&nbsp;632.25') + price('null', '') });
  assert.deepEqual(p.tags(), []);
  p.close();
});

test('JP：.a-offscreen 是空的或 null 時改讀畫面上的價格', async () => {
  const vis = '<span class="a-price-symbol">¥</span><span class="a-price-whole">1,599</span>';
  const p = await load({ host: JP, body: `<div id="a">${price('', vis)}</div><div id="b">${price('null', vis)}</div><div id="c">${price('', '2,000')}</div>` });
  assert.deepEqual(p.tags('#a'), ['≈ NT$320']);
  assert.deepEqual(p.tags('#b'), ['≈ NT$320']);
  assert.deepEqual(p.tags('#c'), ['≈ NT$400']);
  p.close();
});

test('JP：純文字金額、負數、區間、句子內金額', async () => {
  const p = await load({
    host: JP,
    body: `
      <table><tr><td id="sub">JP¥2,180</td><td id="neg">-JP¥500</td><td id="neg2">−￥1,000</td></tr></table>
      <div id="range">¥1,000 - ¥2,000</div>
      <div id="range2">¥1,000-¥2,000</div>
      <div id="sent">配送至台湾 超过 JP¥12000 的 符合条件的订单可以免费配送。</div>
      <div id="cny">CN¥100</div>
      <div id="none">没有价格 12000</div>`,
  });
  assert.deepEqual(p.tags('#sub'), ['≈ NT$436']);
  assert.deepEqual(p.tags('#neg'), ['≈ -NT$100']);
  assert.deepEqual(p.tags('#neg2'), ['≈ -NT$200']);
  assert.deepEqual(p.tags('#range'), ['≈ NT$200 / NT$400']);
  assert.deepEqual(p.tags('#range2'), ['≈ NT$200 / NT$400']);
  assert.deepEqual(p.tags('#sent'), ['≈ NT$2,400']);
  assert.match(p.doc.querySelector('#sent .amzjp-twd').style.display, /inline/);
  assert.match(p.doc.querySelector('#sub .amzjp-twd').style.display, /block/);
  assert.deepEqual(p.tags('#cny'), []);
  assert.deepEqual(p.tags('#none'), []);
  p.close();
});

test('JP：不在 select/option/textarea/script/隱藏朗讀文字裡插標籤', async () => {
  const p = await load({
    host: JP,
    body: `<select id="s"><option>¥1,000</option></select><textarea id="t">¥1,000</textarea>
      <script type="text/template">¥1,000</script><span class="aok-offscreen" id="o">¥1,000</span>
      <div contenteditable="true" id="e">¥1,000</div>`,
  });
  assert.deepEqual(p.tags(), []);
  assert.equal(p.doc.querySelector('#t').value, '¥1,000');
  p.close();
});

test('JP：切換規格（同一節點改價）會更新；標籤被網站清掉會補回', async () => {
  const p = await load({ host: JP, body: `<div id="a">${price('JP¥2,180')}</div>` });
  const host = p.doc.querySelector('.a-price');
  host.querySelector('.a-offscreen').textContent = 'JP¥3,000';
  await p.settle();
  assert.deepEqual(p.tags('#a'), ['≈ NT$600']);
  // Amazon 重畫內容但留著同一個 .a-price（data 屬性還在）
  host.innerHTML = '<span class="a-offscreen">JP¥3,000</span>';
  await p.settle();
  assert.deepEqual(p.tags('#a'), ['≈ NT$600']);
  // 改成台幣顯示 → 標籤要拿掉
  host.querySelector('.a-offscreen').textContent = 'TWD 600.00';
  await p.settle();
  assert.deepEqual(p.tags('#a'), []);
  p.close();
});

test('JP：購物車數量變更（文字節點原地改值）台幣跟著更新，金額消失就移除', async () => {
  const p = await load({ host: JP, body: `<span id="sub">JP¥2,180</span>` });
  const node = p.doc.querySelector('#sub').firstChild;
  node.nodeValue = 'JP¥4,360';
  await p.settle();
  assert.deepEqual(p.tags('#sub'), ['≈ NT$872']);
  node.nodeValue = '计算中…';
  await p.settle();
  assert.deepEqual(p.tags('#sub'), []);
  p.close();
});

test('JP：晚載入的區塊會補標，而且不會重複標', async () => {
  const p = await load({ host: JP, body: `<div id="list"></div>` });
  const list = p.doc.querySelector('#list');
  for (let i = 0; i < 5; i++) list.insertAdjacentHTML('beforeend', `<div class="item">${price('JP¥1,000')}<span>配送费 ¥500</span></div>`);
  await p.settle();
  assert.equal(p.tags('#list').length, 10);
  list.insertAdjacentHTML('beforeend', '<i>x</i>');
  await p.settle();
  await p.settle();
  assert.equal(p.tags('#list').length, 10);
  p.close();
});

test('JP：一次湧入大量變動（超過門檻）改整頁掃描，結果一樣正確', async () => {
  const p = await load({ host: JP, body: `<div id="list"></div>` });
  const list = p.doc.querySelector('#list');
  for (let i = 0; i < 150; i++) {
    const d = p.doc.createElement('div');
    d.innerHTML = price('JP¥1,000');
    list.appendChild(d);
  }
  await p.settle();
  assert.equal(p.tags('#list').length, 150);
  p.close();
});

test('US：$ / US$ 換算；NT$、CA$、HK$ 不換算', async () => {
  const p = await load({
    host: 'www.amazon.com', rate: 30, lang: 'en-us',
    body: `<div id="a">${price('$12.99')}</div><div id="b">Subtotal: $1,234.56</div><div id="c">US$10</div>
      <div id="d">NT$500</div><div id="e">CA$20.00</div><div id="f">HK$99</div><div id="g">-$5.00</div>
      <div id="h">${price('TWD 399.00')}</div>`,
  });
  assert.deepEqual(p.tags('#a'), ['≈ NT$390']);
  assert.deepEqual(p.tags('#b'), ['≈ NT$37,037']);
  assert.deepEqual(p.tags('#c'), ['≈ NT$300']);
  assert.deepEqual(p.tags('#d'), []);
  assert.deepEqual(p.tags('#e'), []);
  assert.deepEqual(p.tags('#f'), []);
  assert.deepEqual(p.tags('#g'), ['≈ -NT$150']);
  assert.deepEqual(p.tags('#h'), []);
  assert.match(p.calls.rate[0], /latest\/USD$/);
  p.close();
});

test('DE：德式 1.234,56 € 與英文介面 €1,234.56 都算對', async () => {
  const p = await load({
    host: 'www.amazon.de', rate: 35, lang: 'de-de',
    body: `<div id="a">${price('1.234,56&nbsp;€')}</div><div id="b">${price('€1,234.56')}</div>
      <div id="c">12,99 €</div><div id="d">Versand: 5 €</div><div id="e">€12.99</div><div id="f">1.234 €</div>`,
  });
  assert.deepEqual(p.tags('#a'), ['≈ NT$43,210']);
  assert.deepEqual(p.tags('#b'), ['≈ NT$43,210']);
  assert.deepEqual(p.tags('#c'), ['≈ NT$455']);
  assert.deepEqual(p.tags('#d'), ['≈ NT$175']);
  assert.deepEqual(p.tags('#e'), ['≈ NT$455']);
  assert.deepEqual(p.tags('#f'), ['≈ NT$43,190']);
  p.close();
});

test('UK：£ 換算', async () => {
  const p = await load({ host: 'www.amazon.co.uk', rate: 40, lang: 'en-gb', body: `<div id="a">${price('£1,099.00')}</div><div id="b">Delivery £3.49</div>` });
  assert.deepEqual(p.tags('#a'), ['≈ NT$43,960']);
  assert.deepEqual(p.tags('#b'), ['≈ NT$140']);
  p.close();
});

test('不支援的網域：腳本什麼都不做', async () => {
  const p = await load({ host: 'www.amazon.com.au', body: price('$1,000') });
  assert.deepEqual(p.tags(), []);
  assert.equal(p.calls.rate.length, 0);
  p.close();
});

test('歐元區各站：法、義、西、荷、比、愛爾蘭都換算，匯率抓 EUR', async () => {
  const cases = [
    ['www.amazon.fr', 'fr-fr', '12,99\u00a0€', '≈ NT$455'],
    ['www.amazon.it', 'it-it', '1.234,56\u00a0€', '≈ NT$43,210'],
    ['www.amazon.es', 'es-es', '12,99\u00a0€', '≈ NT$455'],
    ['www.amazon.nl', 'nl-nl', '€\u00a012,99', '≈ NT$455'],
    ['www.amazon.com.be', 'fr-be', '12,99\u00a0€', '≈ NT$455'],
    ['www.amazon.ie', 'en-ie', '€12.99', '≈ NT$455'],
  ];
  for (const [host, lang, shown, want] of cases) {
    const p = await load({ host, lang, rate: 35, body: `<div id="a">${price(shown)}</div><div id="b">Total: ${shown}</div><span id="c">添加到购物车</span>` });
    assert.deepEqual(p.tags('#a'), [want], host);
    assert.deepEqual(p.tags('#b'), [want], host);
    assert.match(p.calls.rate[0], /latest\/EUR$/, host);
    assert.equal(p.doc.querySelector('#c').textContent, '添加到购物车', host + ' 不做簡轉繁');
    assert.deepEqual(p.errors, []);
    p.close();
  }
});

test('法文介面：千分位是不換行空白（1 234,56 €）也算對；一般空白不會把兩個數字黏起來', async () => {
  const p = await load({
    host: 'www.amazon.fr', lang: 'fr-fr', rate: 35,
    body: `<div id="a">${price('1\u202f234,56\u00a0€')}</div><div id="b">Total : 1\u00a0234,56 €</div>
      <div id="c">12\u202f345\u202f678,90 €</div><div id="d">Lot de 2 100 €</div><div id="e">-1\u202f000,00 €</div>`,
  });
  assert.deepEqual(p.tags('#a'), ['≈ NT$43,210']);
  assert.deepEqual(p.tags('#b'), ['≈ NT$43,210']);
  assert.deepEqual(p.tags('#c'), ['≈ NT$432,098,762']);
  assert.deepEqual(p.tags('#d'), ['≈ NT$3,500']);
  assert.deepEqual(p.tags('#e'), ['≈ -NT$35,000']);
  p.close();
});

test('台幣標籤不寫死對齊方式，跟著價格所在區塊走（貼著價格）', async () => {
  const p = await load({ host: 'www.amazon.co.jp', body: '<div style="text-align:right">' + price('￥1,000') + '</div><div>' + price('￥2,000') + '</div>' });
  const tags = [...p.doc.querySelectorAll('.amzjp-twd')];
  assert.equal(tags.length, 2);
  for (const tag of tags) {
    assert.equal(tag.style.display, 'block');
    assert.equal(tag.style.textAlign, '');
  }
  p.close();
});

test('貨幣選單：本站幣別後面註明台幣是腳本加的，各種標記結構都認得，只加一次；選台幣時不加', async () => {
  const shapes = {
    單一節點: '<div><span>JP¥ - JPY - 日元</span><a>更改</a></div>',
    文字與連結同層且有換行: '<div>\n  JP¥ - JPY - 日元\n  <a>更改</a>\n</div>',
    拆成多個節點: '<div><span><span>JP¥</span> - <span>JPY</span> - <span>日元</span></span><a>更改</a></div>',
    含方向符號: '<a><span><bdi>\u200eJP¥\u200e</bdi>\n - JPY\n - 日元</span><span>更改</span></a>',
  };
  for (const [name, html] of Object.entries(shapes)) {
    const p = await load({ host: JP, body: '<div id="m"></div>' });
    p.doc.querySelector('#m').innerHTML = html;
    await p.settle();
    p.doc.querySelector('#m').appendChild(p.doc.createElement('p')).textContent = 'JP¥500';
    await p.settle();
    const notes = p.doc.querySelectorAll('.amz-tw-note');
    assert.equal(notes.length, 1, name);
    assert.equal(notes[0].textContent, '已加註台幣');
    assert.match(p.doc.querySelector('#m').textContent.replace(/[\s\u200e]+/g, ''), /^JP¥-JPY-日元已加註台幣更改/, name);
    assert.deepEqual(p.errors, []);
    p.close();
  }
  for (const body of ['<div><span>TWD - TWD - 新台幣</span></div>', '<p>付款以 JPY 計價</p>']) {
    const p = await load({ host: JP, body });
    assert.equal(p.doc.querySelectorAll('.amz-tw-note').length, 0);
    p.close();
  }
});

test('貨幣選單：其他站的本站幣別也會註明', async () => {
  const cases = [
    ['www.amazon.com', '$ - USD - US Dollar', '$ - USD - 美元'],
    ['www.amazon.co.uk', '£ - GBP - British Pound', '£ - GBP - Pounds'],
    ['www.amazon.de', '€ - EUR - Euro', '€ - EUR - Euro'],
    ['www.amazon.fr', '€ - EUR - Euro', '€ - EUR - Euro'],
    ['www.amazon.it', '€ - EUR - Euro', '€ - EUR - Euro'],
    ['www.amazon.es', '€ - EUR - Euro', '€ - EUR - Euro'],
    ['www.amazon.nl', '€ - EUR - Euro', '€ - EUR - Euro'],
    ['www.amazon.com.be', '€ - EUR - Euro', '€ - EUR - Euro'],
    ['www.amazon.ie', '€ - EUR - Euro', '€ - EUR - Euro'],
  ];
  await Promise.all(cases.map(async ([host, a, b]) => {
    const p = await load({ host, lang: 'en', rate: 35, body: `<div id="a"><span>${a}</span><a>Change</a></div><div id="b"><span>${b}</span><a>Change</a></div><div id="c"><span>TWD - TWD - New Taiwan Dollar</span></div>` });
    for (const id of ['a', 'b']) assert.equal(p.doc.querySelectorAll(`#${id} .amz-tw-note`).length, 1, host + ' ' + id);
    assert.equal(p.doc.querySelectorAll('#c .amz-tw-note').length, 0, host);
    assert.deepEqual(p.errors, []);
    p.close();
  }));
});

test('貨幣選單：用 Amazon 實際的標記，標題、連結、幣別同在一個區塊也認得', async () => {
  const sp = (x) => '<span style="unicode-bidi:isolate; direction:ltr;" dir="ltr">' + x + '</span>';
  const name = (sym, code, n) => sp(sym) + ' - ' + sp(code) + ' - ' + n;
  const wraps = [
    (c) => '<div>變更幣別 <a>了解更多</a><div>' + c + '<a>變更</a></div></div>',
    (c) => '<div><span>變更幣別</span><a>了解更多</a>' + c + '<a>變更</a></div>', // 全部同一層
    (c) => '<a><span class="nav-text">' + c + '</span></a>',
  ];
  const sites = [['www.amazon.com', 'US$', 'USD', '美元'], [JP, 'JP¥', 'JPY', '日元'], ['www.amazon.de', '€', 'EUR', 'Euro']];
  await Promise.all(sites.flatMap(([host, sym, code, n]) => wraps.map(async (wrap, i) => {
    const p = await load({ host, lang: 'zh-tw', body: '<div id="m"></div>' });
    p.doc.querySelector('#m').innerHTML = wrap(name(sym, code, n));
    await p.settle();
    const notes = p.doc.querySelectorAll('.amz-tw-note');
    assert.equal(notes.length, 1, host + ' 結構 ' + i);
    assert.ok(notes[0].previousSibling.nodeValue.endsWith(n), '接在幣別名稱後面');
    assert.deepEqual(p.errors, []);
    p.close();
  })));
});
