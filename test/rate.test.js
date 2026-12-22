const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, price } = require('./helpers');

const JP = 'www.amazon.co.jp';
const KEY = 'amz_twd_rate_JPY';
const body = price('JP¥1,000');

test('匯率：快取 1 小時內不發請求', async () => {
  const p = await load({ host: JP, body, storage: { [KEY]: { r: 0.25, t: Date.now() - 60000 } } });
  assert.equal(p.calls.rate.length, 0);
  assert.deepEqual(p.tags(), ['≈ NT$250']);
  p.close();
});

test('匯率：快取過期會重抓並寫回快取', async () => {
  const p = await load({ host: JP, body, rate: 0.21, storage: { [KEY]: { r: 0.25, t: Date.now() - 2 * 3600e3 } } });
  assert.equal(p.calls.rate.length, 1);
  assert.deepEqual(p.tags(), ['≈ NT$210']);
  assert.equal(JSON.parse(p.w.localStorage.getItem(KEY)).r, 0.21);
  p.close();
});

test('匯率：抓失敗時優先用過期快取，並在提示文字說明', async () => {
  const p = await load({ host: JP, body, rate: 'error', storage: { [KEY]: { r: 0.25, t: Date.now() - 2 * 3600e3 } } });
  assert.deepEqual(p.tags(), ['≈ NT$250']);
  assert.match(p.doc.querySelector('.amzjp-twd').title, /上次的匯率/);
  p.close();
});

test('匯率：抓失敗又沒快取時用內建備用匯率', async () => {
  for (const rate of ['error', 'bad', 0, -1]) {
    const p = await load({ host: JP, body, rate });
    assert.deepEqual(p.tags(), ['≈ NT$205'], String(rate));
    assert.match(p.doc.querySelector('.amzjp-twd').title, /備用匯率/);
    assert.equal(p.w.localStorage.getItem(KEY), null);
    p.close();
  }
});

test('匯率：快取內容壞掉不會讓腳本掛掉', async () => {
  const p = await load({ host: JP, body, storage: { [KEY]: '{oops' } });
  assert.deepEqual(p.tags(), ['≈ NT$200']);
  assert.deepEqual(p.errors, []);
  p.close();
});
