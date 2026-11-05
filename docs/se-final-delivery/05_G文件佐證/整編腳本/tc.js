// 測試案例設計（G 文件附錄 D 與 05_G文件佐證/測試設計 共用之單一來源）
// 狀態：「測試設計（未執行）」或註明既有自動化測試涵蓋且於 2026-11-04 執行通過者
const TODO = '測試設計（未執行）';
const TC = [
  ['TC-01', 'UC-01', '正常', '已綁定年級之學生；有效學費版本；一列明細（科目、授課方式、週堂數、教師等級、堂數）', '建立繳費單，狀態為「未繳費」並建立第一筆版本快照；已購時數不變（未繳費不計入）', 'BillService.create、StudentCourseBalanceService.calculateSnapshot', TODO],
  ['TC-02', 'UC-01', '異常', '學生未綁定年級', '404「學生未綁定年級，studentId=…」，不建立資料', 'BillService（EntityNotFoundException）', TODO],
  ['TC-03', 'UC-01', '邊界', 'teacherLevel 各等級次數總和為 0', '400「teacherLevel 的次數總和必須大於 0。」', 'BillService.calculateTuitionFee', TODO],
  ['TC-04', 'UC-01', '邊界', '試算月數分別為 2.9、3、5.9、6', '月數折扣率依序為 1、0.95、0.95、0.9（月數先取整數再查折扣表）', 'BillService.resolveMonthsDiscountRate', TODO],
  ['TC-05', 'UC-01', '權限', '角色無 BILL:CREATE；或學生不在可管理分部範圍', '403 拒絕（例如「您沒有此功能的權限: BILL:CREATE」），不建立資料', 'PermissionAspect、DeptScopeAspect', TODO],
  ['TC-06', 'UC-02', '正常', '具 BILL:UPDATE 權限；勾選一筆未繳費繳費單並列印收據', '狀態改為「已繳費」並寫入繳費時間；已購時數增加並寫入 BILL 流水帳', 'BillService.exportReceiptFile、markBillsPaidAfterReceiptExport', TODO],
  ['TC-07', 'UC-02', '邊界', '對已繳費之繳費單再次列印收據', '略過狀態更新，不重複計入時數、不新增版本快照', 'BillService.markBillsPaidAfterReceiptExport', TODO],
  ['TC-08', 'UC-02', '異常', '列印收據之帳單 ID 清單為空', '400「帳單 ID 清單不可為空。」', 'BillService.exportReceiptFile', TODO],
  ['TC-09', 'UC-03', '邊界', '同科目同授課方式已付款 4 堂，依序排課', '前 4 堂成功，第 5 堂拒絕', 'StudentCourseBalanceService.requireSchedulingHours', '既有測試涵蓋並通過：CourseSchedulingQuotaTest.fourPaidClassesAllowFourReservationsButRejectFifth'],
  ['TC-10', 'UC-03', '異常', '學生只有未繳費繳費單，直接呼叫建課', '拒絕，且不建立課程', 'CourseService.create、requireSchedulingHours', '既有測試涵蓋並通過：CourseServiceQuotaEntryPointTest.directCreateRejectsUnpaidStudentBeforeSavingCourse、CourseSchedulingQuotaTest.unpaidStudentCannotReserve'],
  ['TC-11', 'UC-03', '邊界', '課程開始時間等於結束時間', '400「開始時間必須早於結束時間」', 'CourseService', TODO],
  ['TC-12', 'UC-04', '邊界', '1 小時課程分別登錄 0、1、2 小時', '0 與 1 小時接受；2 小時拒絕，且不寫入點名與餘額', 'CourseService.updateAttendance', '既有測試涵蓋並通過：CourseAttendanceDurationTest（5 項）'],
  ['TC-13', 'UC-04', '異常', '同一人重複出現在點名清單', '400「簽到名單不可重複。…」，整批不寫入', 'CourseService.updateAttendance', TODO],
  ['TC-14', 'UC-05', '權限', '分部帳號手動執行學年轉換', '403「學年轉換僅限總部操作。」', 'SemesterTransferService.requireHeadquarters', '部分涵蓋：SemesterTransferServiceTest.getDashboard_rejectsBranchScope 僅測儀表板；觸發端點為測試設計（未執行）'],
  ['TC-15', 'UC-05', '異常', '同一年度第二次執行學年轉換', '400「本年度已執行過學生升級轉換。…」', 'SemesterTransferService（existsByTransferYear）', TODO],
  ['TC-16', 'FR-6.2', '異常', '對尚未通知分部之繳費單標記家長已通知', '400「繳費單尚未通知分部，無法通知家長。…」，不寫入（2026-11-04 修正前為 500）', 'BillService.markParentMessageSent、requireBranchNotified', '新增測試涵蓋並通過：BillServiceNotificationRuleTest.parentNoticeBeforeBranchNoticeIsRejectedWith400'],
  ['TC-17', 'FR-1.1', '安全', '15 分鐘內同帳號登入失敗 5 次後再次登入', '401「登入失敗次數過多，請稍後再試。」', 'AuthService.login（login-fail-max 預設 5、ttl 15 分鐘）', TODO],
  ['TC-18', 'FR-6.3', '權限', '分部帳號投遞分部繳費通知', '403「只有總部可以投遞分部通知。」，不建立通知紀錄', 'BillDepartmentNotificationService.deliver', '既有測試涵蓋並通過：BillDepartmentNotificationServiceTest.branchCannotSendHeadquartersNotification'],
  ['TC-19', 'FR-6.2', '異常', '修改繳費單：尚未通知分部之繳費單，將家長通知由未通知改為已通知', '400（訊息同 TC-16），不儲存；已標記「已通知」之舊資料仍可修改', 'BillService.update、requireBranchNotified', '新增測試涵蓋並通過：BillServiceNotificationRuleTest（修改繳費單 2 項）'],
  ['TC-20', 'FR-4.5', '權限', '角色只有 BILL:READ、沒有 BILL:UPDATE，列印收據', '403「您沒有此功能的權限: BILL:UPDATE」，繳費單狀態不變', 'BillController.exportReceiptFile（@RequirePermission）、PermissionAspect', '單元測試涵蓋並通過：BillServiceNotificationRuleTest（權限標註）、PermissionAspectTest（拒絕）'],
];
module.exports = { TC, TODO };
