const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT } = require('./helpers');

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

test('舊檔名副本與正式腳本內容相同（忘了同步就執行 npm run sync-legacy）', () => {
  assert.equal(read('amazon-jp-twd.user.js'), read('amazon-tw-helper.user.js'));
});

test('更新網址指向新專案名與新檔名，@namespace 維持不變', () => {
  const s = read('amazon-tw-helper.user.js');
  const url = 'https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/amazon-tw-helper.user.js';
  assert.match(s, new RegExp('@updateURL\\s+' + url.replace(/[.]/g, '\\.') + '\\n'));
  assert.match(s, new RegExp('@downloadURL\\s+' + url.replace(/[.]/g, '\\.') + '\\n'));
  assert.match(s, /@namespace\s+lin\.amazon-jp-twd\n/);
});
