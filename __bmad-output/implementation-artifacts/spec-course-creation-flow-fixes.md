---
title: '修正課程建立流程並更新登入背景'
type: 'bugfix'
created: '2026-09-24'
status: 'complete'
route: 'dispatch'
review_loop_iteration: 1
baseline_commit: '68019db6d232b6f1197459f3237d3b285a0830f7'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 登入頁未使用指定的中央大學校園照片；新增課程時學生下拉選單顯示不明確的 `No results found`，使用者無法判斷名單受剩餘堂數限制；課程模板某週只建立部分課程時卻被視為整週完成，無法補建缺少的課程。

**Approach:** 使用使用者提供的原始照片作為登入頁滿版背景；保留學生必須在所選科目與教學方式尚有剩餘堂數的資格規則，補上提示、中文空狀態與資料流測試；模板預覽區分未建立、部分建立與全部建立，允許部分建立週次再次執行，而既有逐堂防重複機制負責只補缺少的課程。

## Boundaries & Constraints

**Always:** 學生選項限於目前使用者可管理部門，且該科目與教學方式的剩餘堂數必須大於零；背景使用本次附件照片；模板補建保持冪等，不得產生重複課程。

**Never:** 不放寬學生資格為全部學生；不修改排課決策、費用、堂數、調薪或其他數值計算公式；不重製或改寫附件照片內容；不讓已完整建立的模板週次再次送出。

## I/O & Edge-Case Matrix

| Scenario     | Input / State                      | Expected Output / Behavior                    | Error Handling               |
| ------------ | ---------------------------------- | --------------------------------------------- | ---------------------------- |
| 學生選擇     | 已選科目與教學方式，存在正餘額學生 | 顯示符合資格學生與資格提示                    | API 失敗顯示中文載入錯誤     |
| 無合格學生   | 未選完整條件或沒有正餘額學生       | 顯示中文空狀態，不顯示英文 `No results found` | 說明需有該組合的剩餘堂數     |
| 模板部分建立 | 預期 3 堂、已建立 1 堂             | 標記「部分建立」，仍可勾選補建                | 既有課程跳過，只建立缺少項目 |
| 模板完整建立 | 已建立堂數涵蓋所有預期項目         | 標記「已建立」且禁止選取                      | 不送出生成請求               |

</frozen-after-approval>

## Code Map

- `src/shared/login/login.component.scss` -- 登入頁背景與登入卡片可讀性。
- `src/assets/images/central-university-campus.webp` -- 本次附件的專案內背景資產。
- `src/app/pages/course/course-schedule-course-form/*` -- 從課程管理新增／修改課程的學生選擇 UI 與資料流。
- `src/app/pages/student/student-schedule-course-form/*` -- 從學生課表新增課程的對應 UI；需保持兩入口一致。
- `src/app/apis/course-query-api.service.ts`、`src/app/apis/courses-api.service.ts` -- 既有 `/students/course/selection` API 呼叫，不變更資格契約。
- `FinalProject_backend/.../StudentCourseBalanceService.java` -- 正餘額學生的唯一資格來源；只驗證既有計算，不改公式。
- `FinalProject_backend/.../TemplateCourseGenerationService.java` -- 預覽狀態與補建流程；逐堂建立已由 `CourseService.createGeneratedCourseFromCurriculum` 防重複。
- `FinalProject_backend/src/test/.../TemplateCourseGenerationServiceTest.java` -- 新增部分／完整建立狀態回歸測試。

## Tasks & Acceptance

**Execution:**

- [x] `src/assets/images/central-university-campus.webp`、`src/shared/login/login.component.scss` -- 保存附件照片並設為滿版背景，維持卡片文字對比。
- [x] 兩個 `course-*-form` 頁面及測試 -- 共用一致的資格提示、條件未完整提示、中文無結果訊息和 API 錯誤狀態。
- [x] `TemplateCourseGenerationService.java` 與測試 -- 以預期課程項目是否全數存在判斷 NOT_GENERATED／PARTIAL／COMPLETED，保留逐堂防重複建立。
- [x] 課程模板查詢頁及測試 -- 顯示部分建立狀態並允許勾選補建，完成狀態不可重送。

**Acceptance Criteria:**

- Given 登入頁載入，when 使用桌面或窄螢幕檢視，then 指定照片滿版顯示且登入表單可讀。
- Given 使用者選擇科目與教學方式，when 開啟學生選單，then 頁面清楚說明只列出尚有剩餘堂數的學生，且無資料時使用中文說明。
- Given 模板週次只有部分課程已建立，when 使用者補建該週，then 僅缺少的課程被建立且週次之後成為已建立。
- Given 模板週次所有課程均已建立，when 查看建立課程對話框，then 該週不可勾選或重送。

## Implementation Notes

- 登入照片以內建 imagegen 高保真編輯模式保存，再轉為 WebP（約 436 KB）作為網頁資產；CSS 使用遮罩、`cover` 與半透明卡片確保文字可讀。
- 課程管理與學生課表兩個入口都使用既有正餘額 API；建立模式切換科目／教學方式時會移除不再合格的已選學生，學生路由入口只在該學生出現在合格名單時自動選入。
- 模板預覽以 curriculum、日期與起訖時間組成自然鍵，比對預期與現存課程；未更動 `CourseService` 的排課生成或任何費用／堂數公式。
- Chrome 已目視確認登入背景與卡片對比正常。
- 完整後端測試共 33 項，32 項通過；唯一錯誤為既有 `TemplateBackendApplicationTests.contextLoads` 無法在沙箱開啟 PostgreSQL socket。

## Spec Change Log

- 2026-09-24：完成三項需求、審查修正與回歸驗證；背景資產改採 WebP 降低載入量。

## Review Triage Log

| # | 審查發現 | 判定 | 處理／證據 |
| - | -------- | ---- | ----------- |
| 1 | 無預期課程時仍可選週次 | 不成立 | `generate()` 同時建立該週教師值班，零課程不等於無可執行工作。 |
| 2 | 預覽完成狀態未檢查教師值班 | 延後 | 本次問題與驗收只涵蓋缺少課程的補建；另列產品規則待確認。 |
| 3 | 模板時段修改後舊課程不再匹配 | 延後 | 是否補建新時段或沿用舊課程屬產品政策，不能在本次擅自更改排課行為。 |
| 4 | 學生選項 API 失敗會清除已選學生 | 成立並修正 | 失敗時保留目前選項，新增測試確認已選學生仍存在。 |
| 5 | API 成功後未清除舊錯誤訊息 | 成立並修正 | 成功回應會清除該載入錯誤，測試涵蓋失敗後成功重試。 |
| 6 | 路由學生資料載入缺少錯誤處理 | 成立並修正 | 新增中文錯誤訊息與測試。 |
| 7 | 背景 PNG 過大 | 成立並修正 | 改為約 436 KB WebP，並目視確認畫質。 |
| 8 | 未完整驗證部分建立的防重複與值班 | 低風險、不擴充 | 既有 `CourseService` 仍以 curriculum、日期、起訖時間防重複；本次未改生成公式，服務測試驗證生成週次與預覽狀態。 |
| 9 | 模板 UI 測試只呼叫私有方法 | 成立並補強 | 新增實際 DOM 渲染測試驗證「部分建立」標示與選取狀態。 |
| 10 | 未測試無關既有課程不影響狀態 | 成立並補強 | 後端新增無關課程案例，仍判定 `NOT_GENERATED`。 |
| 11 | 切換條件後淘汰不合格學生未驗證 | 成立並補強 | 兩個新增課程入口均加入條件切換回歸測試。 |
| 12 | 模板部分建立對話框未做渲染測試 | 成立並補強 | DOM 測試確認部分建立週次可選。 |
| 13 | PrimeNG 中文空狀態綁定未測試 | 成立並補強 | 兩個入口均直接檢查 `p-select` 的 `emptyMessage`。 |
| 14 | 後端殘留未使用的 `hasMatchingDate` | 成立並修正 | 已移除死碼。 |

## Deferred Work

- 確認「課程已完整但教師值班資料遺失」時，模板週次是否應重新開放補建。
- 定義已產生課程後修改模板時段的正式政策：保留舊課、搬移既有課，或補建新時段。

## Design Notes

模板完成狀態不能只比較「已建立數量是否大於零」。預覽應建立該週預期課程的自然鍵（curriculum、日期、起訖時間），與現存課程鍵比對；全部涵蓋才是 `COMPLETED`，部分涵蓋為 `PARTIAL`。生成仍走既有 `existsByCurriculumIdAndDateAndStartTimeAndEndTime`，因此補建不會複製已存在課程。

## Verification

**Commands:**

- `npm run test:once` -- 所有前端測試通過。
- `npm run build` -- production build 成功。
- `./mvnw -Dtest=TemplateCourseGenerationServiceTest,StudentServiceTest test` -- 6 項學生資格與模板狀態測試通過。
- `./mvnw test` -- 除已知受 PostgreSQL socket 限制的 context test 外，其餘測試通過。

**Manual checks (if no CLI):**

- Chrome 檢查登入背景、資格提示、中文空狀態及模板部分建立狀態。
