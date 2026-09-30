---
title: '排課額度 通知紀錄 教師薪資查詢與繳費儀表板修正'
type: 'feature'
created: '2026-09-30'
status: 'done'
route: 'dispatch'
baseline_commit: 'f19ee64f70543157b2e111735be3de482671a92a'
review_loop_iteration: 0
context:
  - 'AGENTS.md'
  - 'FinalProject_backend/AGENTS.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 已繳費學生買四堂仍可排第五堂，且後端直接建課沒有繳費與額度防線。「通知分部」只切換布林值，教師加薪規則缺少可閱讀的薪資計算入口，繳費儀表板僅一筆資料時頁碼上移。

**Approach:** 後端在所有建課入口以已付款購買時數、已登錄時數和未登錄排課占用時數核定可排額度；建立可追蹤的分部通知與重送紀錄；提供教師薪資計算明細頁；修正儀表板容器高度與頁碼定位，並加入回歸測試。

## Boundaries & Constraints

**Always:** 保護學生與分部權限；排課時按科目及教學方式核定額度；更新課程不重複占用自身，刪除、拆課、點名及退款後餘額一致；拒絕訊息回傳可理解的 4xx；通知成功與失敗均可追蹤時間、操作者與結果；薪資頁顯示基本費、每條適用加薪規則及合計；分頁固定在列表區下方。

**Never:** 不把介面篩選當作後端授權；不把只更新狀態稱為實際發送；不在缺少資料時虛構歷史薪資。

**已決定的交付方式:** 「通知分部」建立系統內可供該分部查看的通知與投遞紀錄，不寄送電子郵件；試聽課暫沿用現行選生規則，須有已付款額度，並納入排課占用。

**教師薪資範圍:** 顯示單堂時薪試算與加薪明細，不建立指定期間的薪資總額或歷史結薪功能。

## I/O & Edge-Case Matrix

| 情境 | 輸入或狀態 | 預期行為 | 錯誤處理 |
| --- | --- | --- | --- |
| 正常排課 | 國文已付款四堂，未排未上 | 可建立四堂，同科目同教法第五堂拒絕 | 回傳 4xx 與不足堂數 |
| 未付款 | 只有未繳費帳單，直接呼叫建課 API | 不建立課程 | 回傳 4xx |
| 編修與拆課 | 修改既有課程、拆分一堂、刪除未上課課程 | 不重複扣除，釋放或保留相同占用量 | 防止超額及部分寫入 |
| 並發排課 | 最後一堂同時建立兩筆 | 只成功一筆 | 另一筆得到可理解的衝突或額度錯誤 |
| 分部通知 | 總部通知繳費單所屬分部 | 分部可看到通知，保存時間、操作者、狀態 | 失敗可查並重送，不假標成功 |
| 薪資計算 | 選老師與課程條件 | 顯示基本費、加薪明細與合計 | 無適用費率時清楚標示 |
| 少量列表 | 繳費儀表板只有零至一筆 | 頁碼維持頁面底部 | 畫面縮小可捲動 |

</frozen-after-approval>

## Review Triage Log

| Finding | Verdict and evidence | Route |
| --- | --- | --- |
| Registered course edit rejects unchanged quota | high: snapshot counts its own registered hours while exclusion covers only reservations. | patch |
| Partially registered class leaves uncounted remainder | high: reservation query excludes registered rows, while consumed uses only registered hours. | patch |
| Refund can reduce quota below existing future bookings | medium: bill recalculation does not reconcile bookings; existing bookings remain, but no new overbooking can be created. | defer: product policy needed for existing reservations |
| Selection with fewer hours than requested | medium: endpoint filters positive hours without requested duration; final create still rejects safely. | defer: UX improvement |
| Batch notification later failure rolls back prior success | medium: a single transaction covers all IDs but failure audit records only failing ID. | patch |
| Legacy notified bills have empty history | medium: no pre-migration rows exist for prior boolean flags. | patch |
| Branch sees send button | medium: frontend action is rendered without HQ guard, backend rejects. | patch |
| Teacher department visibility | maybe-false: teacher ownership/scope must be checked before concluding leak. | defer pending model verification |
| Inbox unbounded and missing index | medium: all scoped records returned and only bill ID indexed. | patch index; defer pagination |
| Wage result stale on form edits/errors | medium: previous result remains while controls change. | patch |
| History race on payment dashboard | medium: stale async result can overwrite selected bill history. | patch |
| History race on student bill page | medium: same race in second caller. | patch |
| Per-reservation rounding | medium: two-decimal rounding before summation can accumulate extra fractions. | patch |
| Empty teacher selection sends invalid UUID | low: Angular sends empty string; server conversion fails instead of clear form validation. | patch |
| Notification failure audit lacks real transactional test | medium: mock-based test only verifies invocation, not persisted failure after rollback. | defer: database runtime unavailable locally; add integration test when DB available |

## Code Map

- `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/Course/CourseService.java` -- create、update、模板產課、split 與 attend 建立入口；validateRequest 目前未查額度。
- `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/StudentCourseBalance/StudentCourseBalanceService.java` -- 已付款額度只扣已登錄課程；需含未登錄預約。
- `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/Bill/BillService.java`、`app/Bill/Domain/Bill.java` -- 分部與家長通知目前只設布林值。
- `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/HourlyWage/HourlyWageService.java` -- 現有時薪試算只回傳 BigDecimal；可擴充計算明細。
- `src/app/pages/student/student-schedule-course-form/`、`src/app/pages/course/course-schedule-course-form/` -- 學生選單僅過濾目前正餘額。
- `src/app/pages/dashboard/payment-dashboard/payment-dashboard-page.component.scss` -- 固定 grid row 數與條件式子元素不一致，頁碼可能落在伸縮列。
- `src/shared/ui/data-list/` -- 共用列表，不應為儀表板單頁問題修改其通用分頁行為。

## Tasks & Acceptance

**Execution:**
- [ ] `FinalProject_backend/src/test/java/com/neo_morpheus/template_backend/app/Course/` -- 先寫未付款、第五堂、更新、拆課、刪除、模板產課與並發案例。
- [ ] `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/Course/` 與 `app/StudentCourseBalance/` -- 建課前交易內核定可用時數，所有入口一致。
- [ ] `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/Bill/`、`src/main/resources/db/changelogs/` 與兩個繳費頁 -- 新增通知投遞與稽核、重送和分部可見狀態。
- [ ] `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/HourlyWage/`、`src/app/pages/teacher/`、`src/app/apis/` -- 顯示有來源的薪資計算明細，測試規則組合。
- [ ] `src/app/pages/dashboard/payment-dashboard/` -- 修正少量資料時的列表與頁碼版面，驗證桌面及窄螢幕。

**Acceptance Criteria:**
- Given 同科目同教法只購買四堂，when 第五堂由任一入口建立，then 後端拒絕且資料不增加。
- Given 通知已投遞，when 分部查看繳費通知，then 可見內容、時間及狀態；重送留下新紀錄。
- Given 教師及課程條件，when 查詢薪資，then 合計可由基本費與加薪明細重新相加得到。
- Given 繳費儀表板只有一筆，when 頁面填滿視窗，then 分頁維持在底部。

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Design Notes

排課額度是交易邊界。應以同一學生、科目、教學方式核定購買、退費、已登錄及未登錄占用，並避免並發讀到相同最後餘額。拆課要保留原占用總量；點名後同一時數從預約轉為已消耗，不能雙扣。

## Verification

**Commands:**
- `npm run test:once` -- 前端回歸測試通過。
- `npm run build` -- 前端建置成功。
- `cd FinalProject_backend && ./mvnw test` -- 後端測試通過。
- `cd FinalProject_backend && ./mvnw package -DskipTests` -- 後端可封裝。

**Manual checks:** 後端啟動後直接呼叫建課與通知 API，驗證成功、額度不足、權限不足和重送；於瀏覽器檢查一筆繳費資料的頁碼位置及薪資明細。
