# amazon-jp-twd-converter

Amazon 價格旁顯示台幣換算的油猴腳本（Tampermonkey userscript），支援 **Amazon JP / US / DE / UK**。

## 功能
- 商品頁主價、右側購買框、搜尋列表：價格旁顯示 `≈ NT$`（顯示在原幣別下方、右對齊、與原幣別同字體大小、綠色，不撐寬版面）
- 購物車小計、結帳配送費、提交訂單明細（商品／配送費／進口費用／合計／禮品卡／總計）皆顯示台幣換算
- 幣別自動依站別判斷：JP¥（JPY）、$（USD）、€（EUR，德式 1.234,56 格式）、£（GBP）
- 匯率：open.er-api.com 即時匯率，1 小時快取；抓不到時用備用匯率
- 切換規格、晚載入區塊自動補標（MutationObserver）

## 安裝
1. 安裝 [Tampermonkey](https://www.tampermonkey.net/)
2. 開啟腳本 raw 連結，Tampermonkey 會跳出安裝頁：
   https://raw.githubusercontent.com/kulaLin/amazon-jp-twd-converter/main/amazon-jp-twd.user.js
3. 之後版本更新由 Tampermonkey 依 `@updateURL` 自動檢查

## 注意
- 換算為約估，未含信用卡海外交易手續費與匯率波動；實際刷卡金額以銀行帳單為準
