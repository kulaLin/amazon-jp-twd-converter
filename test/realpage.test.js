// 用真實的 Amazon 頁面驗證（頁面放在 test/fixtures-local/，不進版控；沒有就跳過）
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./helpers');

const dir = path.join(__dirname, 'fixtures-local');
const read = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : null);
const JP = 'www.amazon.co.jp';
const SIMPLIFIED_ONLY = /[这为们说时过还会发现开关东车书长门问间给让选购买货单价装样务种带应网页优订评论图专号码线电讯资费视频显录]/;

function visibleText(doc) {
  const out = [];
  const w = doc.createTreeWalker(doc.body, 4);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.parentElement.closest('script,style,noscript,textarea,code,pre,.amz-orig-title')) continue;
    out.push(n.nodeValue);
  }
  return out;
}

for (const [file, name, urlPath] of [['pj.html', '商品頁（日圓）', '/dp/B07CVWTCD2'], ['sj.html', '搜尋頁（日圓）', '/s?k=anker']]) {
  const html = read(file);
  test(`真實頁面：簡中${name}`, { skip: !html }, async () => {
    const ja = read('pja.html');
    const fetch = () => Promise.resolve({ ok: !!ja, text: () => Promise.resolve(ja) });
    const p = await load({ host: JP, path: urlPath, html, fetch, wait: 3000 });
    assert.deepEqual(p.errors, []);
    const tags = p.tags();
    assert.ok(tags.length >= 10, '台幣標籤數：' + tags.length);
    assert.ok(tags.every((t) => /^≈ -?NT\$[\d,]+( \/ -?NT\$[\d,]+)*$/.test(t)), tags.join(' '));
    // 每個有日圓價格的 .a-price 都要剛好一個標籤
    for (const host of p.doc.querySelectorAll('.a-price')) {
      const off = host.querySelector('.a-offscreen');
      const n = host.querySelectorAll(':scope > .amzjp-twd').length;
      if (off && /[¥￥]/.test(off.textContent)) assert.equal(n, 1, off.textContent);
      else assert.ok(n <= 1);
    }
    // 簡轉繁：剩下還帶簡體字的文字節點應該很少（日文段落除外）
    const texts = visibleText(p.doc).filter((t) => /[\u3400-\u9fff]/.test(t));
    const left = texts.filter((t) => SIMPLIFIED_ONLY.test(t) && !/[\u3041-\u30ff]/.test(t));
    console.log(`  ${name}：台幣標籤 ${tags.length} 個；中文文字節點 ${texts.length} 個，殘留簡體 ${left.length} 個；腳本啟動 ${p.initMs.toFixed(0)} ms`);
    if (left.length) console.log('  殘留範例：', left.slice(0, 5).map((s) => s.trim().slice(0, 40)));
    assert.ok(left.length <= texts.length * 0.01);
    if (file === 'pj.html') {
      const o = p.doc.querySelector('.amz-orig-title');
      assert.ok(o && /^原文：.*[\u3041-\u30ff]/.test(o.textContent), o && o.textContent);
      console.log('  標題：', p.doc.querySelector('#productTitle').textContent.trim());
      console.log('  ', o.textContent);
    }
    // 穩定性：再等一輪不應該再多出標籤
    const before = p.doc.querySelectorAll('.amzjp-twd').length;
    await p.settle(800);
    assert.equal(p.doc.querySelectorAll('.amzjp-twd').length, before);
    p.close();
  });
}

test('真實頁面：Amazon 以台幣顯示時不產生錯誤的換算', { skip: !read('p.html') }, async () => {
  const p = await load({ host: JP, path: '/dp/B07CVWTCD2', html: read('p.html'), wait: 3000 });
  assert.deepEqual(p.errors, []);
  let twdHosts = 0;
  for (const host of p.doc.querySelectorAll('.a-price')) {
    const off = host.querySelector('.a-offscreen');
    if (!off || !/TWD/.test(off.textContent)) continue;
    twdHosts++;
    assert.equal(host.querySelectorAll('.amzjp-twd').length, 0, off.textContent);
  }
  console.log(`  台幣顯示頁：${twdHosts} 個以 TWD 標價的區塊都沒有被誤換算；頁面上其餘日圓金額標籤 ${p.tags().length} 個`);
  assert.ok(twdHosts > 0);
  p.close();
});
