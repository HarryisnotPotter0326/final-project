---
title: '統一繳費儀表板標題與通知可讀文字'
type: 'bugfix'
created: '2026-10-01'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 學生繳費儀表板的標題細框沒有撐滿頁面；分部繳費通知的操作者及內容顯示 UUID，使用者無法直接辨識。

**Approach:** 讓標題沿用其他頁面的完整寬度。通知保留識別碼供連結使用，但畫面改顯示操作者姓名，並以學生與繳費資訊取代繳費單 UUID；既有歷史通知也須可讀。

</frozen-after-approval>

## Implementation Notes

- 儀表板的標題元件在 flex 容器中改為撐滿寬度。
- 通知 API 補上操作者姓名；舊紀錄的繳費單 UUID 只在顯示時移除，保留原始資料與供導航使用的 billId。
- 新通知與失敗通知不再把 UUID 寫進內容；失敗通知改附學生姓名。
- 後端通知測試、前端測試及正式建置皆通過。

## Review Triage Log

- medium：新失敗通知缺少可辨識資訊；已加入學生姓名。舊失敗紀錄仍只能顯示既有文字。
- medium：操作者改名後，歷史通知會顯示現名；確認目前沒有姓名快照欄位，需另行規劃資料欄位與遷移，列入後續工作。
- false：找不到操作者時顯示「未知操作者」而非 UUID，符合本次避免顯示代碼的明確需求；原 sentBy ID 仍在 API 資料中。
- low：舊內容轉換可能取代內文其他相同字串；已限制只轉換開頭。
