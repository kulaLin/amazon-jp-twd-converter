# amazon-jp-twd-converter

Amazon.co.jp 日幣價格旁顯示台幣換算的油猴腳本（Tampermonkey userscript）。

## 功能
- 商品頁主價、右側購買框、搜尋列表：JP¥ 價格旁顯示 `≈ NT$`（與原幣別同字體大小，綠色）
- 購物車小計、結帳海外配送費、提交訂單明細（商品／配送費／進口費用／合計／禮品卡／總計）皆顯示台幣換算
- 匯率：open.er-api.com 即時 JPY→TWD，1 小時快取；抓不到時用備用匯率
- 切換規格、晚載入區塊自動補標（MutationObserver）

## 安裝
1. 安裝 [Tampermonkey](https://www.tampermonkey.net/)
2. 開啟腳本 raw 連結，Tampermonkey 會跳出安裝頁：
   https://raw.githubusercontent.com/kulaLin/amazon-jp-twd-converter/main/amazon-jp-twd.user.js
3. 之後版本更新由 Tampermonkey 依 `@updateURL` 自動檢查

## 注意
- 換算為約估，未含信用卡海外交易手續費與匯率波動；實際刷卡金額以銀行帳單為準
- 目前僅支援 Amazon.co.jp；Amazon US/DE/UK 之後再加
