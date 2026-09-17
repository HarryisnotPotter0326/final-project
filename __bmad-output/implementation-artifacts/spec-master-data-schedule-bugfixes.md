---
title: '年級、分部、學生排課與學年轉換修復'
type: 'bugfix'
created: '2026-09-17'
status: 'done'
route: 'oneshot'
---

<frozen-after-approval>

## Intent

依使用者授權修復四項既有功能：年級建立送出必填升級排序；分部新增後落入可管理清單；由個別學生新增課程時預選該學生並顯示姓名；學年轉換設定可讀取快取資料，不再出現 JSON type id 錯誤。

</frozen-after-approval>

## Implementation Notes

- 前端年級表單與 GradeUpsert 缺少 order，依後端契約補正整數必填欄位並保留修改值。
- 學生排課建立時依路由 ID 讀取 StudentsApiService，初始化選取狀態；不覆寫既有課程名單。
- 分部表單缺少 parentId，導致新資料只有自身 closure，無法出現在角色分部及子分部範圍內。補可管理上層分部選擇，不修改既有孤立分部資料。
- 學年轉換使用 GradeService.listOrdered 快取；檢驗 Redis serializer 對 immutable list 與 record 的 round-trip，修復型別資訊並隔離舊格式快取。
- 無外部資料變更或部署。新增回歸測試並執行前端建置、後端測試與可用的本機 API 驗證。
- 年級新增與修改現在皆驗證並送出正整數 `order`；學生排課建立頁會載入路由學生並預選。
- 分部建立頁分頁載入可管理分部供選擇；後端拒絕缺少或越權的 parent，並驗證 closure 包含所有 ancestors。
- 年級排序快取改回可序列化的 `ArrayList`，且快取名稱升版以隔離舊資料。
- 驗證結果：前端 6 項測試通過且 production build 成功；後端相關與既有 service 測試 16 項通過。完整後端 context 測試與實際 API 啟動受本機 PostgreSQL 未執行阻擋。

## Review Triage Log

- `medium`：初版只在前端要求上層分部，API 仍可建立孤立或越權分部；已補後端必填、scope 驗證與 closure 回歸測試。
- `false`：學生選項 API 後續回應可能清除路由學生；`keepSelectedOptions` 會依已選 ID 保留現有選項，回歸測試涵蓋科目與教學方式變更。
- `false`：舊 Redis 資料可能繼續觸發反序列化錯誤；快取名稱已升版，部署後不會讀取舊 key。
