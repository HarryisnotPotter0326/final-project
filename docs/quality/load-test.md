# 唯讀壓測紀錄

使用 Node.js 內建 `fetch` 執行 `GET /api/course?page=0&size=10`。需先在本機或明確授權的測試環境啟動服務，並透過環境變數提供測試 JWT。腳本不寫入 JWT。

```sh
LOAD_TEST_JWT='由測試環境取得' node scripts/read-only-load.mjs --base-url http://127.0.0.1:8080 --dataset-rows 2000 --requests 100 --concurrency 5
```

非本機測試主機須另加 `--allow-host 主機名稱`，且使用 HTTPS。逐級增加 `--concurrency` 並保存每次 JSON 輸出；`--dataset-rows` 應填實際資料筆數，未知時保持 `unknown`。
腳本拒絕轉址；延遲分位數與吞吐量只計成功請求，總請求、失敗數及成功率仍包含所有請求。`npm run test:quality` 同時執行前端與壓測 CLI 測試。

建議先以 5、10、50 個並行請求預熱與量測。若測試環境穩定，再以 `--requests 2000` 固定總量比較不同並行數；不應直接把 2,000 個並行請求作為預設。每次保存 JSON、服務版本、CPU／記憶體與實際資料筆數。

| 日期／環境 | 資料筆數 | 並行數 | 總請求 | 成功率 | 吞吐量 req/s | p50/p95/p99 ms | 限制／備註 |
|---|---:|---:|---:|---:|---:|---|---|
| 2026-10-01／未驗證 | 未知 | 未執行 | 未執行 | 未知 | 未知 | 未知 | 本機 Docker daemon 與測試 JWT 尚未可用；無實測基準。 |

此表僅記錄實測數據。效能優化須先記錄同資料量與並行數的前後結果。

## 核心路徑稽核

- 排課：`CourseService` 的新增、編輯及課表產生入口呼叫 `StudentCourseBalanceService.requireSchedulingHours`；該服務以已購減已耗時數計算可排分鐘數，再扣除已預約未登錄分鐘數。現有 `CourseServiceQuotaEntryPointTest` 涵蓋額度不足拒絕。預約迴圈逐筆查課程是候選瓶頸，尚無量測佐證。
- 點名：`CourseService.updateAttendance` 依分部範圍載入課程；本次新增課程時長上限，避免過長時數流入簽到及學生餘額同步。
- 繳費：`BillService.create` 保存帳單後同步 `StudentCourseBalanceService.syncForBill` 與班課餘額流水帳；退費保存後也同步兩者。本次未修改繳費公式或寫入流程；沒有量測資料，因此未修改查詢或索引。

## 2026-10-01 驗證紀錄

- `npm run test:quality`：前端 36 項、壓測 CLI 5 項，全部通過。
- `npm run build`：建置通過；首頁與課程查詢頁仍有既有 SCSS 大小警告。
- `./mvnw -Dtest='*Test,!TemplateBackendApplicationTests' test`：後端單元測試通過。
- `./mvnw test`：55 項中 0 failure、1 error；`TemplateBackendApplicationTests.contextLoads` 因此環境無法連接 PostgreSQL socket 而失敗，不是壓測結果。
- 真實 HTTP 壓測：未執行；Docker daemon 與測試 JWT 不可用。待本機服務可用後，需補上固定資料量的基準及優化前後比較。
