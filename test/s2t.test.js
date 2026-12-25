const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, price } = require('./helpers');

const JP = 'www.amazon.co.jp';
const text = (p, sel) => p.doc.querySelector(sel).textContent;

test('簡轉繁：簡體中文頁面轉成繁體並用台灣用語', async () => {
  const p = await load({
    host: JP, lang: 'zh-cn', title: '亚马逊：平板电脑支架',
    body: `
      <span id="a">添加到购物车</span><span id="b">软件 鼠标 内存 硬盘 打印机 视频 笔记本电脑</span>
      <span id="c">配送至台湾</span><span id="d">充电宝 质量很好，支持快充</span>
      <span id="e">登录您的账户</span><span id="f">头发干燥 皇后 面条 里面 一台电脑</span>
      <input id="q" placeholder="搜索 Amazon.co.jp" value="我输入的简体字">
      <input id="btn" type="submit" value="立即购买"><img id="img" alt="数码相机">
      <a id="lnk" title="查看购物车" aria-label="购物车">x</a>
      <textarea id="ta">用户输入的评论</textarea>`,
  });
  assert.equal(text(p, '#a'), '加入購物車');
  assert.equal(text(p, '#b'), '軟體 滑鼠 記憶體 硬碟 印表機 影片 筆記型電腦');
  assert.equal(text(p, '#c'), '配送至台灣');
  assert.equal(text(p, '#d'), '行動電源 品質很好，支援快充');
  assert.equal(text(p, '#e'), '登入您的帳戶');
  assert.equal(text(p, '#f'), '頭髮乾燥 皇后 麵條 裡面 一台電腦');
  assert.equal(p.doc.title, '亞馬遜：平板電腦支架');
  assert.equal(p.doc.querySelector('#q').placeholder, '搜尋 Amazon.co.jp');
  assert.equal(p.doc.querySelector('#q').value, '我输入的简体字', '使用者輸入的字不能動');
  assert.equal(p.doc.querySelector('#btn').value, '立即購買');
  assert.equal(p.doc.querySelector('#img').alt, '數位相機');
  assert.equal(p.doc.querySelector('#lnk').getAttribute('aria-label'), '購物車');
  assert.equal(p.doc.querySelector('#ta').value, '用户输入的评论');
  assert.deepEqual(p.errors, []);
  p.close();
});

test('簡轉繁：日文不能被改壞（国→國、学→學 之類）', async () => {
  const ja1 = 'タブレットホルダー 【トラック運転手の愛用者が多い】取れない！揺れない！ 車載 ホルダー';
  const ja2 = 'この商品は日本国内で発送されます。学校や会社でも使える';
  const ja3 = '国内 配送 について、当店の商品は全て国内倉庫から発送します';
  const p = await load({
    host: JP, lang: 'zh-cn',
    body: `<span id="j1">${ja1}</span><span id="j2">${ja2}</span><span id="j3">${ja3}</span>
      <span id="mix">适用于アンカー充电器，兼容多国电压</span>
      <span id="brand">Anker アンカー 充电器 国际版</span>
      <span id="ja" lang="ja">国内</span>`,
  });
  assert.equal(text(p, '#j1'), ja1);
  assert.equal(text(p, '#j2'), ja2);
  assert.equal(text(p, '#j3'), ja3);
  assert.equal(text(p, '#mix'), '適用於アンカー充電器，相容多國電壓');
  assert.equal(text(p, '#brand'), 'Anker アンカー 充電器 國際版');
  assert.equal(text(p, '#ja'), '国内');
  p.close();
});

test('簡轉繁：晚載入與原地改字的內容也會轉', async () => {
  const p = await load({ host: JP, lang: 'zh-cn', body: `<div id="box"><span id="s">订单</span></div>` });
  p.doc.querySelector('#box').insertAdjacentHTML('beforeend', '<p id="n">已添加到购物车</p>');
  p.doc.querySelector('#s').firstChild.nodeValue = '礼品卡余额';
  await p.settle();
  assert.equal(text(p, '#n'), '已加入購物車');
  assert.equal(text(p, '#s'), '禮品卡餘額');
  p.close();
});

test('簡轉繁：與台幣標籤並存，金額照樣換算', async () => {
  const p = await load({ host: JP, lang: 'zh-cn', body: `<div id="a">${price('市场价: JP¥2,999')}</div><div id="b">订单合计: JP¥2,180</div>` });
  assert.deepEqual(p.tags('#a'), ['≈ NT$600']);
  assert.deepEqual(p.tags('#b'), ['≈ NT$436']);
  assert.match(text(p, '#b'), /^訂單合計: JP¥2,180/);
  assert.equal(p.doc.querySelector('#a .a-offscreen').textContent, '市場價: JP¥2,999');
  p.close();
});

test('簡轉繁：繁體、日文、英文頁面不啟用', async () => {
  for (const lang of ['zh-tw', 'ja-jp', 'en-us']) {
    const p = await load({ host: JP, lang, body: `<span id="a">软件 国内</span>` });
    assert.equal(text(p, '#a'), '软件 国内', lang);
    p.close();
  }
});

test('簡轉繁：選單可關閉；關閉後不轉換', async () => {
  const on = await load({ host: JP, lang: 'zh-cn', body: `<span id="a">软件</span>` });
  assert.equal(on.calls.menu.length, 2);
  assert.match(on.calls.menu[0].label, /已開啟/);
  assert.match(on.calls.menu[1].label, /^字體：台灣字體/);
  on.close();
  const off = await load({ host: JP, lang: 'zh-cn', gm: { s2t_enabled: false }, body: `<span id="a">软件</span>${price('JP¥1,000')}` });
  assert.equal(text(off, '#a'), '软件');
  assert.match(off.calls.menu[0].label, /已關閉/);
  assert.equal(off.calls.menu.length, 1, '簡轉繁關閉時不顯示字體選項');
  assert.deepEqual(off.tags(), ['≈ NT$200']);
  off.close();
});

test('簡轉繁：字典沒載到（CDN 失敗）時不影響台幣換算', async () => {
  const p = await load({ host: JP, lang: 'zh-cn', opencc: false, body: `<span id="a">软件</span>${price('JP¥1,000')}` });
  assert.equal(text(p, '#a'), '软件');
  assert.deepEqual(p.tags(), ['≈ NT$200']);
  assert.deepEqual(p.errors, []);
  p.close();
});

test('簡轉繁：只限 Amazon JP，其他站的簡體中文介面不轉、也不出現選單', async () => {
  for (const [host, rate] of [['www.amazon.com', 30], ['www.amazon.de', 35], ['www.amazon.co.uk', 40]]) {
    const p = await load({ host, lang: 'zh-cn', rate, title: '购物车', body: `<span id="a">添加到购物车</span><input id="q" placeholder="搜索">` });
    assert.equal(text(p, '#a'), '添加到购物车', host);
    assert.equal(p.doc.title, '购物车', host);
    assert.equal(p.doc.querySelector('#q').placeholder, '搜索', host);
    assert.equal(p.calls.menu.length, 0, host);
    assert.deepEqual(p.errors, []);
    p.close();
  }
});

test('簡轉繁：「质量」指重量時保留，指好壞時換成「品質」', async () => {
  const p = await load({
    host: JP, lang: 'zh-cn',
    body: `<span id="a">质量很好，做工精细</span><span id="b">质量：500g</span><span id="c">质量 1.2 kg</span>
      <span id="d">商品质量: 约 300 克</span><table><tr><th id="e"> 质量 </th><td>500 g</td></tr></table>
      <span id="f">高质量材料，质量保证</span><span id="g">质量：优良</span>`,
  });
  assert.equal(text(p, '#a'), '品質很好，做工精細');
  assert.equal(text(p, '#b'), '質量：500g');
  assert.equal(text(p, '#c'), '質量 1.2 kg');
  assert.equal(text(p, '#d'), '商品質量: 約 300 克');
  assert.equal(text(p, '#e'), ' 質量 ');
  assert.equal(text(p, '#f'), '高品質材料，品質保證');
  assert.equal(text(p, '#g'), '品質：優良');
  p.close();
});

test('簡轉繁：「查看」保留，不變成「檢視」', async () => {
  const p = await load({ host: JP, lang: 'zh-cn', body: `<a id="a">查看更多</a><a id="b" title="查看购物车">查看商品详情</a>` });
  assert.equal(text(p, '#a'), '查看更多');
  assert.equal(text(p, '#b'), '查看商品詳情');
  assert.equal(p.doc.querySelector('#b').title, '查看購物車');
  p.close();
});

// 等變動通知送達（微任務），但不等任何計時器
const microtasks = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

test('簡轉繁：新內容在變動通知當下就轉好，不等計時器（畫面不會先閃簡體）', async () => {
  const p = await load({ host: JP, lang: 'zh-cn', body: `<div id="box"></div><input id="q" placeholder="x">` });
  p.doc.querySelector('#box').innerHTML = '<p id="n">为您推荐：<b>充电宝</b> 质量很好</p>';
  p.doc.querySelector('#q').setAttribute('placeholder', '搜索商品');
  await microtasks();
  assert.equal(text(p, '#n'), '為您推薦：行動電源 品質很好');
  assert.equal(p.doc.querySelector('#q').placeholder, '搜尋商品');
  p.close();
});

test('簡轉繁：頁面邊下載邊顯示，文字被一段一段接長時，跨段的詞不會轉錯', async () => {
  const p = await load({ host: JP, lang: 'zh-cn', body: `<p id="a">这款充电</p><p id="b">添加到</p><p id="c">软</p>` });
  assert.equal(text(p, '#a'), '這款充電');
  for (const [id, more] of [['#a', '宝质量'], ['#b', '购物车'], ['#c', '件']]) p.doc.querySelector(id).firstChild.appendData(more);
  await microtasks();
  p.doc.querySelector('#a').firstChild.appendData('很好');
  await microtasks();
  assert.equal(text(p, '#a'), '這款行動電源品質很好');
  assert.equal(text(p, '#b'), '加入購物車');
  assert.equal(text(p, '#c'), '軟體');
  p.close();
});

test('簡轉繁：腳本在頁面內容出現之前就啟動（document-start）也能完整轉換並標價', async () => {
  const p = await load({ host: JP, lang: 'zh-cn', body: '' });
  p.doc.querySelector('title').textContent = '亚马逊购物车';
  p.doc.body.insertAdjacentHTML('beforeend', `<div id="a">订单合计: JP¥2,180</div>`);
  await microtasks();
  assert.equal(p.doc.title, '亞馬遜購物車');
  assert.match(text(p, '#a'), /^訂單合計/);
  await p.settle();
  assert.deepEqual(p.tags('#a'), ['≈ NT$436']);
  p.close();
});

test('簡轉繁：自己改字不會造成無窮迴圈（處理次數有限）', async () => {
  const p = await load({ host: JP, lang: 'zh-cn', body: `<div id="box"></div>` });
  let writes = 0;
  const mo = new p.w.MutationObserver((rs) => { writes += rs.length; });
  mo.observe(p.doc.body, { childList: true, subtree: true, characterData: true });
  p.doc.querySelector('#box').innerHTML = '<p>软件</p><p>订单合计: JP¥1,000</p>';
  await p.settle(1500);
  assert.ok(writes <= 6, '變動次數：' + writes);
  mo.disconnect();
  p.close();
});

test('簡轉繁：開啟時把頁面語言標成 zh-TW（漢字改用台灣字體），關閉或非簡體頁面不動', async () => {
  const on = await load({ host: JP, lang: 'zh-cn', body: '<span id="a">软件</span>' });
  assert.equal(on.doc.documentElement.lang, 'zh-TW');
  const css = on.doc.querySelector('#amz-twd-font').textContent;
  assert.match(css, /Microsoft JhengHei/, '台灣字體要用樣式直接指定，只改 lang 蓋不過 Amazon 自己指定的日文字體');
  assert.match(css, /^body,body \*[^{]*\{font-family:"Amazon Ember",Arial,/, '英數仍用 Amazon 的字體');
  assert.equal(on.doc.querySelector('#a').textContent, '軟體');
  on.close();
  const off = await load({ host: JP, lang: 'zh-cn', gm: { s2t_enabled: false }, body: '<span>软件</span>' });
  assert.equal(off.doc.documentElement.lang, 'zh-cn');
  assert.equal(off.doc.querySelector('#amz-twd-font'), null);
  off.close();
  const ja = await load({ host: JP, lang: 'ja-jp', body: '<span>ソフト</span>' });
  assert.equal(ja.doc.documentElement.lang, 'ja-jp');
  ja.close();
});

test('字體風格：選「日文版風格」時頁面標成 ja，簡轉繁與原文標題照常運作', async () => {
  const JA = 'タブレット ホルダー 車載';
  const fetch = () => Promise.resolve({ ok: true, text: () => Promise.resolve('<span id="productTitle">' + JA + '</span>') });
  const p = await load({ host: JP, path: '/dp/B000000001', lang: 'zh-cn', gm: { font_style: 'ja' }, fetch,
    body: '<span id="productTitle">平板电脑 支架</span><span id="a">软件</span><span id="b" lang="ja">软件</span>' });
  assert.equal(p.doc.documentElement.lang, 'ja');
  assert.equal(p.doc.querySelector('#amz-twd-font'), null, '日文版風格不動 Amazon 的字體');
  assert.equal(p.doc.querySelector('#a').textContent, '軟體', '整頁標成 ja 不可讓簡轉繁停擺');
  assert.equal(p.doc.querySelector('#b').textContent, '软件', '頁面裡原本標成日文的區塊仍然不轉');
  const o = p.doc.querySelector('.amz-orig-title');
  assert.equal(o.textContent, JA, '整頁標成 ja 不可讓原文標題誤判成「本來就是原文」');
  assert.equal(o.lang, 'ja');
  p.close();
});

test('語言選單：「中文 (簡體)」後面註明是腳本轉的繁體，只加一次；關閉時不加', async () => {
  const menu = '<a href="#switch-lang=ja_JP"><span>日本語 - JA</span></a><a id="zh" href="#switch-lang=zh_CN"><span><i></i>中文 (简体) - ZH</span></a>';
  const p = await load({ host: JP, lang: 'zh-cn', body: '<div id="m"></div><p id="x">支持中文 (简体) 显示</p>' });
  // 選單是滑鼠移過去才載入的
  p.doc.querySelector('#m').innerHTML = menu;
  await p.settle();
  const notes = p.doc.querySelectorAll('.amz-tw-note');
  assert.equal(notes.length, 1);
  assert.ok(notes[0].closest('#zh'));
  assert.equal(notes[0].textContent, '已轉繁體');
  assert.equal(notes[0].title, '已由「Amazon 台灣購物助手」轉為繁體');
  assert.equal(notes[0].style.display, 'inline', '接在同一行，不增加選單高度');
  assert.match(text(p, '#zh'), /^中文 \(簡體\) - ZH/, '保留 Amazon 原本的選項文字');
  // 「ZH」另外包一層、整塊重畫
  p.doc.querySelector('#m').innerHTML = '<label id="zh"><span>中文 (简体) - <b>ZH</b></span></label>';
  await p.settle();
  assert.equal(p.doc.querySelectorAll('.amz-tw-note').length, 1);
  assert.deepEqual(p.errors, []);
  p.close();
  const off = await load({ host: JP, lang: 'zh-cn', gm: { s2t_enabled: false }, body: menu });
  assert.equal(off.doc.querySelectorAll('.amz-tw-note').length, 0);
  off.close();
});

test('簡轉繁：「账」一律轉成台灣用的「帳」；發卡公司、所有商品不轉錯', async () => {
  const p = await load({ host: JP, lang: 'zh-cn', body: '<span id="a">安全结账 结账时可用 转账 账单 账号 入账 蚊帐</span><span id="b">提供给发卡公司 理发卡</span><span id="c">选择所有项目</span>' });
  assert.equal(text(p, '#a'), '安全結帳 結帳時可用 轉帳 帳單 帳號 入帳 蚊帳');
  assert.match(text(p, '#b'), /^提供給發卡公司 /);
  assert.equal(text(p, '#c'), '選擇所有商品');
  p.close();
});
