# Amazon 台灣購物助手

逛 Amazon 時，直接看到台幣價格和商品原文名稱；日本站還能看繁體中文。

**[安裝腳本](https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/amazon-tw-helper.user.js)**（需先安裝 [Tampermonkey](https://www.tampermonkey.net/)）

![Amazon JP 商品頁：標題下方有日文原文，價格下方有約略台幣，介面是繁體中文](docs/greasyfork/1-product.png)

- **台幣換算**：價格下方顯示約略台幣（`≈ NT$`），搜尋結果、商品頁、購物車、結帳明細都有
- **原文商品名**：商品標題下方顯示當地語言的名稱，方便比價，也能確認機器翻譯有沒有翻錯
- **日本站繁體中文**：Amazon JP 的中文只有簡體，自動轉成繁體並換成台灣用語（軟體、行動電源、加入購物車…）

## 支援網站

| 國家 | 網站 | 幣別 |
|:---|:---|:---|
| 日本 | amazon.co.jp | 日圓 JPY |
| 美國 | amazon.com | 美元 USD |
| 英國 | amazon.co.uk | 英鎊 GBP |
| 德國 | amazon.de | 歐元 EUR |
| 法國 | amazon.fr | 歐元 EUR |
| 義大利 | amazon.it | 歐元 EUR |
| 西班牙 | amazon.es | 歐元 EUR |
| 荷蘭 | amazon.nl | 歐元 EUR |
| 比利時 | amazon.com.be | 歐元 EUR |
| 愛爾蘭 | amazon.ie | 歐元 EUR |

繁體中文功能只有日本站有，其他站提供台幣換算與原文商品名。

## 安裝

1. 在瀏覽器安裝 [Tampermonkey](https://www.tampermonkey.net/)。
2. 點 [安裝腳本](https://raw.githubusercontent.com/kulaLin/amazon-tw-helper/main/amazon-tw-helper.user.js)，在跳出的頁面按安裝。
3. 重新整理 Amazon 頁面，價格下方出現綠色的 `≈ NT$` 就完成了。

之後有新版本，Tampermonkey 會自動更新。

## 設定

**在日本站看繁體中文**：滑鼠移到 Amazon JP 右上角的語言選單，選「中文 (简体) - ZH」。腳本會把畫面轉成繁體。

**切換選項**：在 Amazon JP 頁面上點瀏覽器工具列的 Tampermonkey 圖示，這支腳本底下有兩個選項，點一下就切換並重新載入頁面。

| 選項 | 作用 | 預設 |
|:---|:---|:---|
| 簡體→繁體（台灣用語） | 開啟或關閉繁體轉換 | 開啟 |
| 字體 | 台灣字體（Windows 是微軟正黑體），或和 Amazon 日文版相同的字體 | 台灣字體 |

「字體」只在繁體轉換開啟時出現。

## 常見問題

**為什麼有些價格沒有顯示台幣？**
最常見的原因是 Amazon 的貨幣已經設成台幣（價格顯示 `TWD`），腳本就不再換算。想看到「原價＋台幣」，把 Amazon 的貨幣改回當地幣別即可。`CA$`、`HK$` 這類不屬於該站的幣別也不會換算。

**台幣金額為什麼和刷卡帳單不同？**
這裡是用即時匯率估算的，沒有包含信用卡海外交易手續費，銀行的入帳匯率也不同。實際金額以帳單為準。

**為什麼語言要選「中文 (简体)」？**
Amazon JP 只提供簡體中文，沒有繁體選項。腳本是把簡體畫面轉成繁體，所以要先選簡體。

**怎麼關掉繁體轉換，或換字體？**
見上面的「設定」。

**有些用詞翻得怪怪的？**
繁體是機器轉換，難免有不自然的地方。請到 [GitHub 回報](https://github.com/kulaLin/amazon-tw-helper/issues)，附上原句和你覺得對的說法。

## 注意事項

- 本腳本為個人作品，與 Amazon 無關，也未經其授權或背書；Amazon 名稱與圖示為其各自權利人所有
- 沒有廣告、沒有追蹤、沒有推薦連結
- 腳本只會連到三個地方：
  - `open.er-api.com`：取得匯率，不會送出個人資料
  - `cdn.jsdelivr.net`：載入簡轉繁用的 [opencc-js](https://github.com/nk2028/opencc-js)（固定版本，有檢查碼）
  - 你正在瀏覽的 Amazon 站：抓原文商品名，不帶登入資訊，不會更動你的帳號或語言設定

## 版本紀錄

最近三版如下，完整紀錄見 [CHANGELOG.md](CHANGELOG.md)。

### 1.7.11
- 修正：「結賬」「轉賬」等改成台灣用的「結帳」「轉帳」
- 修正：結帳頁的「髮卡公司」改為「發卡公司」，購物車的「選擇所有專案」改為「選擇所有商品」

### 1.7.10
- 調整：語言選單的說明改成接在同一行的「已轉繁體」，不再增加選單高度；完整說明移到滑鼠提示
- 修正：貨幣選單的說明沒有出現；改成同一行的「已加註台幣」

### 1.7.9
- 新增：Amazon JP 語言選單的「中文 (簡體) - ZH」下方註明「已由『Amazon 台灣購物助手』轉為繁體」（簡轉繁開啟時才顯示）
- 新增：貨幣選單的本站幣別（例如「JP¥ - JPY - 日元」）下方註明「已由『Amazon 台灣購物助手』加註約略台幣」；貨幣選成台幣時不換算，也不顯示

## 開發

技術細節、測試方式、維護時常改的地方，見 [docs/development.md](docs/development.md)。

## 授權

[MIT](LICENSE)
