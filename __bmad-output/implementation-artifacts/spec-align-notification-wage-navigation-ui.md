---
title: '統一分部通知與時薪試算頁面設計並修正導覽'
type: 'bugfix'
created: '2026-09-30'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context:
  - 'AGENTS.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 分部繳費通知與單堂時薪試算頁面未沿用系統既有頁面設計；學年轉換設定、時薪試算、分部繳費通知的上方導覽顯示「目前頁面」。

**Approach:** 以專案既有的頁面標題、表單欄位、列表、操作按鈕、色彩與間距改造兩頁，並為三個路徑補齊正確的上方導覽標籤與層級。保留通知查閱與時薪試算的既有功能及權限。

</frozen-after-approval>

## Implementation Notes

- 上方導覽為學年轉換與分部通知新增專用標籤，老師時薪試算補入老師查詢／查看老師的麵包屑層級。
- 分部通知頁沿用 `PageTitleComponent`、`DataListComponent`、`p-paginator` 與既有查詢頁的區塊／提示樣式；原有通知 API 與查看繳費單路由保留。
- 時薪頁沿用 `FormPageShellComponent`、`p-select`、PrimeNG 按鈕與系統色彩變數，結果區維持基本費、加薪與合計；請求資料與舊結果失效保護保留。
- 新增三個導覽路徑及兩個頁面元件測試，皆先觀察修正前失敗，再完成實作。
- 審查後修正學生選擇順序、通知重整競態、空資料提示、長內容換行與錯誤提示的可讀性。

## Review Triage Log

- `medium`：先選學生二會因陣列壓縮跳到學生一；已停用未選第一位時的第二位欄位，並在方法中防護。
- `medium`：重疊的通知請求可讓舊回應覆寫新回應；已按請求版本忽略舊回應與舊 loading 結束事件。
- `low`：載入與失敗時空列表顯示「沒有通知」；已依狀態顯示對應文字。
- `medium`：列表原本不換行會使長通知在窄螢幕大量橫向延伸；已允許通知內容欄換行。
- `medium`：原先截斷時間字串可能忽略時區；已使用瀏覽器本地時間格式化有效時間。
- `medium`：時薪錯誤訊息失去警示語意；已讓共用表單頁錯誤區使用 `role="alert"`。
- `low`：改選條件後舊錯誤仍顯示；已在條件失效時清除。
