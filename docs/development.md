# 開發與維護

使用說明見 [README](../README.md)，版本紀錄見 [CHANGELOG](../CHANGELOG.md)。

> 本專案原名 `amazon-jp-twd-converter`，1.6.0 起改名。已安裝舊版的人會自動更新，不必重裝。

## 運作細節

### 台幣換算
- 台幣顯示在原幣別下方、貼著價格、與原幣別同字體大小、綠色，不撐寬版面
- 範圍：商品頁主價、右側購買框、搜尋列表、購物車小計、結帳配送費、提交訂單明細（商品／配送費／進口費用／合計／禮品卡／總計）
- 金額夾在一句話裡（例如「超過 JP¥12,000 免運」）時，台幣接在句尾，不另起一行
- 價格區間（`¥1,000 - ¥2,000`）兩個金額都換算
- 幣別依站別判斷：JP¥（JPY）、$（USD）、€（EUR）、£（GBP）
- 千分位與小數點自動判斷：德式 `1.234,56 €`、英式 `€1,234.56`、法式 `1 234,56 €` 都能算
- 不是本站幣別的金額不換算：`TWD 448.92`、`NT$`、`CA$`、`HK$`、`CN¥` 都會略過
- 匯率來自 open.er-api.com，快取 1 小時；抓不到時先用上次的匯率，再沒有才用內建備用匯率（滑鼠移到台幣上會說明用的是哪一種）

### 原文商品名
- 顯示各站的當地語言（例如 JP 日文、DE 德文、FR 法文），用該語言的字體，快取 7 天

### 簡體轉繁體（只限 Amazon JP）
- 使用 [opencc-js](https://github.com/nk2028/opencc-js) 1.4.2，由 jsDelivr 載入，`@require` 有固定版本與 SHA-256 檢查碼
- 日文（商品原文、評論）不會被轉換
- 容易換錯的詞保守處理：「质量：500g」保留為「質量」（指重量），「质量很好」才換成「品質」；「查看」保留不改成「檢視」
- 頁面一邊載入就一邊轉，晚載入的區塊也是出現當下就轉好，不會先看到簡體再跳成繁體
- 選「日文版風格」字體時，少數日文字體沒有的繁體字會由其他字體補上

### 更新時機
- 切換規格、晚載入區塊、購物車改數量都會自動更新（MutationObserver，只處理有變動的區塊）

## 開發與測試
需要 Node.js 20 以上。

```
npm install
npm test
```

- 測試用 jsdom 模擬 Amazon 頁面與油猴環境（`GM_xmlhttpRequest`、`fetch`、localStorage 都是假的，不會連到 Amazon）
- `test/prices.test.js` 價格換算、`test/rate.test.js` 匯率、`test/s2t.test.js` 簡轉繁、`test/title.test.js` 原文標題
- `test/realpage.test.js` 用真實的 Amazon 頁面驗證：把另存的頁面放到 `test/fixtures-local/`（不進版控）才會跑，沒有就自動跳過。檔名：
  - `pj.html`：簡中商品頁（日圓計價）、`sj.html`：簡中搜尋頁（日圓計價）
  - `p.html`：簡中商品頁（台幣計價）、`pja.html`：同商品的日文頁

### 用真實瀏覽器量效能
```
node tools/bench-server.js
```
開 `http://localhost:8787/?page=pj.html`（需要 `test/fixtures-local/` 裡的頁面），等頁面載完後在主控台看 `window.__bench`：`cpuMs` 是腳本花掉的 CPU 時間，`simplifiedMs` 是畫面上看得到簡體字的累計時間。加 `&script=<另一版腳本的路徑>` 可以比較兩個版本。

### 維護時常改的地方（都在 `amazon-tw-helper.user.js`）
| 要做的事 | 改哪裡 |
|---|---|
| 新增站別／幣別 | `SITE` 表（幣別符號、備用匯率、原文語系），並加 `@match`。歐元區的站只要一行 `EUR('語系前綴', '原文語系')` |
| 補台灣用語 | `TW_TERMS`（簡體詞 → 台灣說法） |
| 轉換後不自然、想改回來的詞 | `TW_FIXUPS`（轉換後的詞 → 想要的詞） |
| 讓其他站也能簡轉繁 | `SITE` 表該站加 `s2t: true` |
| 某區塊不想被換算或轉換 | `TEXT_SKIP`（台幣）、`S2T_SKIP`（簡轉繁）選擇器 |
| 更新 opencc-js 版本 | `@require` 的版本號與 `#sha256=`（`sha256sum node_modules/opencc-js/dist/umd/cn2t.js`），`package.json` 同步 |

發新版時記得改 `@version`，Tampermonkey 才會自動更新。

`amazon-jp-twd.user.js` 是改名前的舊檔名，內容必須與 `amazon-tw-helper.user.js` 完全相同（`npm test` 會檢查），讓還在用舊更新網址的安裝能升級。改完腳本後執行 `npm run sync-legacy` 同步；預計在 1.8.0 之後移除。
