# TODOLIST

## High Priority

- 補上正式的帳單繳費流程。
  目前 `Bill` 雖然有 `status` 與 `paymentTime`，但現有後端 API 的 create / update DTO 與 mapper 都沒有提供修改 `已繳費` 的正式入口。
  影響：
  `已繳費` 統計、按付款後才生效的剩餘課堂模型、提醒訊息，都缺少穩定同步點。

- 補上「學生在 subject + teachingMethod 維度的剩餘課堂 / 剩餘時數」正式資料模型。
  目前系統只有 `student.remaining_classes` 與 `student_class_balance_ledger`，屬於學生總量，不足以直接支援：
  `課程可選學生`
  `本週尚未排課提醒`
  `按科目/授課方式判斷剩餘量`

- 將課程提醒改為讀取正式 balance table，而不是每次即時計算帳單與上課紀錄。
  目標：
  `GET /api/template/curriculum/alert-message` 應只查：
  1. 尚有剩餘課堂的學生課程 balance
  2. 本週是否已有對應 course

## Medium Priority

- 定義按科目餘額的同步規則。
  需要明確規範下列事件如何同步：
  `帳單建立`
  `帳單修改`
  `帳單刪除`
  `帳單改為已繳費`
  `課程登錄時數`
  `課程回滾/刪除`
  `退費`

- 釐清 `numbers_of_week` 在餘額模型中的角色。
  現行提醒訊息格式需要顯示 `numbers_of_week`，但實際剩餘量更接近：
  `student + subject + teachingMethod`
  需要決定：
  是將 `numbers_of_week` 納入正式 balance key，還是只作為提醒顯示來源。

- 統一 `CLASS_HOURS` 的使用方式。
  目前 `StudentService`、`CurriculumService`、`StudentClassBalanceLedgerService` 都各自讀取 `CLASS_HOURS`。
  建議抽成共用 service，避免計算邏輯分散。

## Existing TODOs

- 補上繳費單檔案匯出流程。
  位置：
  `src/main/java/com/neo_morpheus/template_backend/app/Bill/BillController.java`

- 補上收據檔案流程。
  位置：
  `src/main/java/com/neo_morpheus/template_backend/app/Bill/BillController.java`

- 補上退費流程。
  位置：
  `src/main/java/com/neo_morpheus/template_backend/app/Bill/BillController.java`

- `BillCreateModal` 備註中的學費自動計算 TODO 需要落實。
  位置：
  `src/main/java/com/neo_morpheus/template_backend/app/Bill/Domain/Dto/BillCreateModal.java`
