# Greasy Fork 上架資料

規定依據（2026-12-23 查閱）：Greasy Fork 說明頁的 meta-keys、code-rules、external-scripts、cdns、antifeatures。

## 上架前檢查

| 規定 | 本腳本 | 結果 |
|---|---|---|
| 必須有 `@name`、`@description`、`@namespace`、`@version`、至少一個 `@match` | 都有 | 符合 |
| 程式碼不可混淆或壓縮 | 原始碼直接上架 | 符合 |
| `@require` 只能用允許的 CDN；jsDelivr 的 npm 路徑要帶版本號 | `cdn.jsdelivr.net/npm/opencc-js@1.4.2/...` | 符合 |
| 主要功能必須在上架的程式碼裡，不能只是載入外部腳本 | 是 | 符合 |
| 廣告、追蹤、推薦連結要用 `@antifeature` 標示 | 都沒有 | 不需標示 |
| `@match` 不可包含腳本實際上沒作用的網站 | 十個站都有功能 | 符合 |
| 說明必須寫出腳本做什麼 | 見 `additional-info.md` | 符合 |
| `@license` 非必填，但沒寫等同「保留所有權利」且對使用者不清楚 | `@license MIT` | 符合 |
| `@updateURL`、`@downloadURL` | Greasy Fork 會自動移除，從那裡安裝的人只會從 Greasy Fork 更新 | 不必改 |

## 上架步驟（從零開始）

畫面文字以 Greasy Fork 繁體中文介面為準（2026-12-23 對照網站登入頁與官方翻譯檔）。標「未核對」的是翻譯檔裡沒查到的文字，以實際畫面為準。

### 1. 登入（第一次登入就會建立帳號）

1. 開 https://greasyfork.org/zh-TW ，點右上角「登入」。
2. 在「透過外部帳號登入」底下點「以 GitHub 登入」。
3. 跳到 GitHub 的授權頁，按綠色的授權按鈕（Authorize）。回到 Greasy Fork 就已登入，不必另外設密碼。

### 2. 發佈腳本

1. 點右上角自己的帳號名稱，進入個人頁，點「發佈您撰寫的腳本」，會進到「發佈新腳本」。
2. 「代碼」：在「或上傳：」選 `amazon-tw-helper.user.js`（或把檔案內容整份貼進框裡）。
3. 「其他資訊」：把 `additional-info.md` 的內容整份貼上，格式選 Markdown（選項文字未核對）。可按「預覽」看結果。
4. 「擷圖」：在「新增：」選 `1-product.png` 和 `2-language.png`。
5. 「腳本類型」：選「公開的使用者腳本 - 所有人都能瀏覽與使用。」
6. 「成人內容」：不要勾。
7. 「語言設定」：維持「(自動偵測)」；發佈後如果顯示的語言不是繁體中文，再回來手動選。
8. 「更新紀錄」：第一次發佈留空。
9. 按「發佈腳本」。

如果送出後出現警告而不是直接發佈，先不要勾「仍要儲存」，把警告內容記下來處理。

### 3. 設定自動同步（之後推送到 GitHub 就自動更新）

1. 在腳本頁點分頁「管理」，找到「同步原始碼」。
2. 「提供一個網址：」填
   `https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/amazon-tw-helper.user.js`
3. 「此腳本將會被同步：」選「自動」（定時檢查更新）。
4. 「您還可以同步腳本的其他相關資訊（非必要）。」底下的「其他資訊」預設值填
   `https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/docs/greasyfork/additional-info.md`
5. 按「更新設定並同步腳本」，看到「腳本已成功同步。」就完成。

之後發新版只要提高 `@version` 並推送到 GitHub。

## 截圖

都在這個資料夾，未登入狀態下截的，已確認沒有姓名、地址、訂單編號；瀏覽器左下角的網址提示和捲軸已裁掉。

| 檔名 | 畫面 | 看得到的東西 |
|---|---|---|
| `1-product.png` | Amazon JP 商品頁（簡體中文介面） | 繁體中文介面、標題下方的日文原文、主價與購買框的台幣、句子裡的免運門檻換算 |
| `2-language.png` | Amazon JP 語言選單 | 網站語言選的是簡體中文，畫面已是繁體 |
| `3-home.png` | Amazon JP 首頁 | 整頁繁體中文介面（沒有價格，可不放） |

上傳時第一張放 `1-product.png`，它會成為列表上最先被看到的圖。之後想補的話，搜尋結果頁（一次看到很多台幣價格）和歐元區的站各一張最有幫助。

## 上架後

- README 的「安裝」段落加上 Greasy Fork 連結，放在 GitHub raw 連結前面。
- 使用量看 Greasy Fork 腳本頁的「統計」：每日安裝數與更新檢查數。更新檢查數大致等於實際還在用的人數。
- 已經從 GitHub 安裝的人會繼續從 GitHub 更新，兩邊互不影響。
