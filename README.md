# amazon-tw-helper（Amazon 台灣購物助手）

給台灣使用者的 Amazon 油猴腳本（Tampermonkey userscript），支援日本、美國、英國與歐元區七站：台幣換算、原文商品名、Amazon JP 簡體轉繁體（台灣用語）。

| 幣別 | 站 |
|---|---|
| 日圓 | amazon.co.jp |
| 美元 | amazon.com |
| 英鎊 | amazon.co.uk |
| 歐元 | amazon.de、amazon.fr、amazon.it、amazon.es、amazon.nl、amazon.com.be、amazon.ie |

> 本專案原名 `amazon-jp-twd-converter`，1.6.0 起改名。已安裝舊版的人會自動更新，不必重裝。

## 功能
- 商品頁主價、右側購買框、搜尋列表：價格旁顯示 `≈ NT$`（顯示在原幣別下方、貼著價格、與原幣別同字體大小、綠色，不撐寬版面）
- 購物車小計、結帳配送費、提交訂單明細（商品／配送費／進口費用／合計／禮品卡／總計）皆顯示台幣換算
  - 金額夾在一句話裡（例如「超過 JP¥12,000 免運」）時，台幣接在句尾，不另起一行
  - 價格區間（`¥1,000 - ¥2,000`）兩個金額都換算
- 幣別自動依站別判斷：JP¥（JPY）、$（USD）、€（EUR）、£（GBP）；千分位與小數點自動判斷，德式 `1.234,56 €`、英式 `€1,234.56`、法式 `1 234,56 €` 都能算
- 不是本站幣別的金額不換算：Amazon 改用台幣顯示（`TWD 448.92`）、`NT$`、`CA$`、`HK$`、`CN¥` 都會略過
- 匯率：open.er-api.com 即時匯率，1 小時快取；抓不到時先用上次的匯率，再沒有才用內建備用匯率（滑鼠移到台幣上會說明用的是哪一種）
- 商品標題下方顯示原文名稱（各站的當地語言，例如 JP 日文、DE 德文、FR 法文），快取 7 天
- **簡體中文 → 繁體中文（台灣用語）**（只限 Amazon JP，因為它的中文介面只有簡體）：網站語言選「中文（简体）」時，自動把頁面文字轉成繁體並換成台灣說法（軟體、滑鼠、記憶體、行動電源、加入購物車…）
  - 日文（商品原文、評論）不會被轉換
  - 容易換錯的詞保守處理：「质量：500g」保留為「質量」（指重量），「质量很好」才換成「品質」；「查看」保留不改成「檢視」
  - 可從 Tampermonkey 選單「簡體→繁體（台灣用語）」開關
  - 可從 Tampermonkey 選單「字體」切換：台灣字體（預設，Windows 是微軟正黑體）或日文版風格（和 Amazon JP 日文版同一套字體；少數日文字體沒有的繁體字會由其他字體補上）
  - 頁面一邊載入就一邊轉，晚載入的區塊也是出現當下就轉好，不會先看到簡體再跳成繁體
- 切換規格、晚載入區塊、購物車改數量都會自動更新（MutationObserver，只處理有變動的區塊）

## 安裝
1. 安裝 [Tampermonkey](https://www.tampermonkey.net/)
2. 開啟腳本 raw 連結，Tampermonkey 會跳出安裝頁：
   https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/amazon-tw-helper.user.js
3. 之後版本更新由 Tampermonkey 依 `@updateURL` 自動檢查

## 注意
- 換算為約估，未含信用卡海外交易手續費與匯率波動；實際刷卡金額以銀行帳單為準
- 簡轉繁使用 [opencc-js](https://github.com/nk2028/opencc-js) 1.4.2（由 jsDelivr 載入，`@require` 有固定版本與 SHA-256 檢查碼）。機器轉換難免有不自然的詞，可在腳本的 `TW_TERMS` 補詞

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

## 授權
[MIT](LICENSE)

## 版本紀錄
### 1.7.6
- 新增：Amazon JP 簡轉繁時可從 Tampermonkey 選單切換字體風格——「台灣字體」（預設，微軟正黑體）或「日文版風格」（和 Amazon JP 日文版同一套字體）
- 調整：原文標題用該語言的字體顯示（日文原文就和日文版頁面一樣）

### 1.7.5
- 調整：Amazon JP 簡轉繁時，漢字改用台灣的字體顯示（Windows 是微軟正黑體，原本是微軟雅黑體）；做法是把頁面語言標記改成 `zh-TW`
- 調整：台幣改成貼在價格下方（跟著價格所在區塊的對齊方式），不再固定靠右；商品頁主價的台幣不會再跑到欄位最右邊

### 1.7.4
- 新增：MIT 授權（`@license`、`LICENSE`）與問題回報連結（`@supportURL`）；功能沒有變動

### 1.7.3
- 調整：原文標題不再顯示「原文：」字樣，字體大小改成和商品標題一樣（靠左側直線區分）

### 1.7.2
- 調整：原文標題左側加一條灰色直線（引用樣式），和商品標題區隔得更清楚

### 1.7.1
- 調整：原文標題改成與商品標題同色、小一級（原本是小字灰色），「原文：」標示維持灰色

### 1.7.0
- 新增：歐元區六站——法國、義大利、西班牙、荷蘭、比利時、愛爾蘭（台幣換算與原文標題）
- 新增：支援法文介面的空白千分位（`1 234,56 €`）
- 注意：`@match` 增加了網域，Tampermonkey 更新時會請你確認一次

### 1.6.0
- 專案改名為 `amazon-tw-helper`，腳本顯示名稱改為「Amazon 台灣購物助手」，檔名改為 `amazon-tw-helper.user.js`
- 功能沒有變動；`@namespace` 不變，匯率與原文標題快取照舊

### 1.5.1
- 效能：簡轉繁改為頁面載入時就開始（`@run-at document-start`），新內容在畫到畫面之前轉好，不會先看到簡體再跳成繁體
- 修正：頁面邊下載邊顯示時，被切成兩段送來的詞（例如「充电」＋「宝」）也能正確轉成台灣用語
- 新增：`tools/bench-server.js`，用真實瀏覽器量效能

### 1.5.0
- 新增：Amazon JP 簡體中文頁面自動轉繁體中文（台灣用語），日文不動，可從選單開關
- 修正：抓原文標題時會把使用者的 Amazon 語言設定改成原文語系（改為不帶 cookie 抓取）
- 修正：Amazon 以台幣顯示價格時，被當成日圓／美元再換算一次
- 修正：`CA$`、`HK$`、`CN¥` 等其他幣別被當成本站幣別
- 修正：價格區間的第二個金額被當成負數
- 修正：amazon.de 英文介面（`€1,234.56`）金額算錯
- 修正：購物車改數量後台幣沒更新；網站重畫價格區塊後台幣消失不補回
- 修正：頁面最後一段文字剛好是金額時，其他文字金額可能漏標
- 修正：切換到另一個商品後，原文標題還停在上一個商品
- 修正：匯率請求沒有逾時，卡住時整頁都不會顯示台幣
- 修正：不在下拉選單、輸入框、隱藏的朗讀用文字裡插入台幣
- 效能：頁面變動時只處理有變動的區塊，不再每次整頁重掃；原文標題找到就停止下載；原文標題快取會自動清理
