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

## 上架步驟

1. 登入 https://greasyfork.org （可用 GitHub 帳號登入）。
2. 右上角帳號 →「發布你編寫的腳本」。
3. 程式碼：貼上 `amazon-tw-helper.user.js` 的全部內容。
4. 附加資訊：格式選 Markdown，貼上 `additional-info.md` 的全部內容。
5. 語系：選「中文（台灣）」。規定要求名稱和說明標示正確的語言。
6. 腳本類型：選「公開」。
7. 上傳截圖（見下方清單）。
8. 發布。

### 發布後設定自動同步

腳本頁 →「管理」→「同步」（以下欄位名稱憑記憶，以實際頁面為準）：

- 同步來源網址：`https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/amazon-tw-helper.user.js`
- 同步方式：自動
- 附加資訊也可以填同步網址：`https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/docs/greasyfork/additional-info.md`

設好之後，只要推送到 GitHub 並提高 `@version`，Greasy Fork 會自己跟上，不必每次手動貼。

## 截圖清單

建議四張，寬度 1280 左右，檔名照下面取，放在 `docs/greasyfork/`。截圖前先把畫面上的姓名、地址、訂單編號遮掉或登出。

| 檔名 | 畫面 | 要看得到的東西 |
|---|---|---|
| `1-search.png` | Amazon JP 搜尋結果 | 多個商品價格下方的綠色 `≈ NT$` |
| `2-product.png` | Amazon JP 商品頁（簡體中文介面） | 繁體中文介面、標題下方的日文原文、價格旁的台幣 |
| `3-cart.png` | 購物車或結帳明細 | 小計、運費、合計都有台幣 |
| `4-euro.png` | amazon.de 或 amazon.fr 商品頁 | 歐元價格的台幣換算、當地語言的原文標題 |

第一張會成為列表上最先被看到的圖，選價格最多、最整齊的畫面。

## 上架後

- README 的「安裝」段落加上 Greasy Fork 連結，放在 GitHub raw 連結前面。
- 使用量看 Greasy Fork 腳本頁的「統計」：每日安裝數與更新檢查數。更新檢查數大致等於實際還在用的人數。
- 已經從 GitHub 安裝的人會繼續從 GitHub 更新，兩邊互不影響。
