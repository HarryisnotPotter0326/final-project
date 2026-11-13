# G 文件內容修正：系統名稱、AI 工具、密碼雜湊敘述，並於 2.1 新增四個小節（程式碼節錄由原始碼行號逐字抽取）
# 用法：python3 -I g_add_sections.py <專案根目錄> <g_content.txt>
import sys, os, textwrap

ROOT, CONTENT = sys.argv[1], sys.argv[2]
J = 'FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/'
t = open(CONTENT, encoding='utf-8').read()

REPL = [
    ('本專案開發「連鎖補習班內部管理系統」', '本專案開發「中央補習班內部管理系統」'),
    ('我們要開發一套連鎖補習班內部管理系統', '我們要開發一套中央補習班內部管理系統'),
    ('我們的連鎖補習班系統具有總部及多個分部', '我們的中央補習班內部管理系統具有總部及多個分部'),
    ('團隊使用 Claude 為主、ChatGPT 為輔的生成式 AI（Generative Artificial Intelligence）討論初步功能與模組範圍。',
     '團隊使用 Claude Code 與 Codex 等生成式 AI（Generative Artificial Intelligence）工具討論初步功能與模組範圍。'),
    ('本組在程式撰寫階段以 Claude 為主、ChatGPT 為輔，先將', '本組在程式撰寫階段使用 Claude Code 與 Codex，先將'),
    ('團隊主要使用 Claude，輔以 ChatGPT，協助將', '團隊使用 Claude Code 與 Codex，協助將'),
    ('團隊使用 Claude 與 ChatGPT 輔助理解問題', '團隊使用 Claude Code 與 Codex 輔助理解問題'),
    ('並非逐字的 Claude 原始回答', '並非逐字的 Claude Code 原始回答'),
    ('R|登入 API¦`AuthController`、`AuthService`¦帳號查詢及權杖簽發\n',
     'R|登入 API¦`AuthController`、`AuthService`¦帳號查詢及權杖簽發\nR|密碼雜湊¦`PasswordHasher`¦密碼以 BCrypt 雜湊保存與比對\n'),
    ('P|程式現況補充：雖然安全設定中宣告了 `BCryptPasswordEncoder`，但 `AuthService.login()` 的既有密碼比對仍直接使用字串相等比較，因此本報告不將 BCrypt 密碼雜湊驗證列為已完成成果。正式部署前須進一步確認與修正密碼儲存及驗證方式。',
     'P|密碼以 BCrypt 雜湊保存：`UserService` 建立或修改帳號時以 `PasswordHasher.hash()` 雜湊密碼，`AuthService.login()` 以 `PasswordHasher.matches()` 比對輸入的密碼與保存的雜湊值。系統早期以明碼保存的舊資料，`matches()` 會以固定時間比較，該帳號下次登入成功時，`login()` 會改存為雜湊值。\n'
     'CODESRC|' + J + 'app/Auth/AuthService.java|133|136'),
]
for old, new in REPL:
    n = t.count(old)
    if n != 1:
        raise SystemExit(f'預期 1 次，實際 {n} 次：{old[:40]}')
    t = t.replace(old, new)

NEW = f'''H3|依照主檔需求實作分部、學校、科目、年級、老師與帳號管理
LBL|說明
P|學生、課程與繳費功能都會引用分部、學校、科目、年級、教師等級與老師等主檔資料；帳號則決定誰可以登入系統，以及在哪些分部執行哪些功能。這些管理功能沿用第 2.1.1 節的前後端分層：Angular 以查詢頁與表單頁提供列表、新增、檢視與修改，後端由 Controller、Service、Repository 處理，並以 `@RequirePermission` 標示各操作所需的權限。
TBL|主檔與帳號管理相關項目對照
R|功能¦前端路由¦後端服務¦主要規則
R|分部管理¦`/departments`¦`DeptService`¦新增時必須指定上層分部，且須在可管理範圍內；同時寫入分部階層
R|學校管理¦`/schools`¦`SchoolService`¦提供學生表單的學校選項
R|科目管理¦`/subjects`¦`SubjectService`¦提供排課、課表模板、繳費單、加薪規則與時薪試算的科目選項
R|年級管理¦`/grades`¦`GradeService`¦升級排序不可重複，學年轉換依排序決定下一年級
R|老師管理¦`/teachers`¦`TeacherService`¦身分證／居留證字號不可重複，教師等級必須存在
R|帳號管理¦`/assistants`¦`UserService`¦由總部新增帳號並指定角色與所屬分部
END
LBL|分部與分部階層
P|`DeptService.create()` 先以 `validateManageableParent()` 確認請求有指定上層分部，且該上層分部位於目前角色可管理的分部集合內；不符合時分別回傳「建立分部時必須指定上層分部。」與「無權在指定的上層分部下建立分部。」。分部建立後，`createClosure()` 寫入新分部對自己（距離 0）以及上層分部各祖先對新分部（距離加 1）的關係，使第 1.3 節所述的 `DeptClosure` 階層查詢可以立即涵蓋新分部。
CODESRC|{J}app/Dept/DeptService.java|184|192
LBL|學校、科目與年級
P|學校、科目與年級是其他功能共用的選項資料，各 Service 除新增、查詢、修改與刪除外，另提供 `listSelections()` 給前端下拉選單使用。年級另有「升級排序」：`GradeService` 儲存時若違反排序不可重複的資料庫限制，會轉換為「升級排序 N 已被其他年級使用，請輸入其他數字。」的提示。學年轉換時，`SemesterTransferService` 只對排序相鄰（下一年級的排序等於本年級加 1）的年級建立升級對應。
P|後端另以 `MasterData` 用名稱與值保存系統參數，例如自動開單設定 `AUTO_ADD_BILL`、課程時數 `CLASS_HOURS` 與學年轉換時間 `SEMESTER_TRANSFER_DATE`，由相關 Service 以名稱讀取，名稱不可重複。
LBL|老師管理
P|老師資料包含姓名、教師等級、身分證／居留證字號、銀行代碼與帳號、電話、聯絡地址、到職日、培訓日、電子郵件與餐費等欄位。`TeacherService.create()` 先檢查身分證／居留證字號是否已存在，並確認指定的教師等級存在，才建立老師資料；查詢可依到職日區間篩選。排課時的老師選單由 `listCourseSelections()` 提供，已在該日期、時段有課的老師不會出現在選單中。前端另提供老師授課紀錄（`/teachers/:id/teaching-records`）與時薪試算（`/teachers/:id/wage`）頁面。
CODESRC|{J}app/Teacher/TeacherService.java|120|131
LBL|帳號建立（由總部新增）
P|系統不開放使用者自行註冊，帳號由總部在助理管理頁（`/assistants/new`）新增，填寫姓名、帳號、密碼、角色與所屬分部，後端 API 需具備 `USER:CREATE` 權限。`UserService.create()` 確認角色與分部存在後，以 `PasswordHasher.hash()` 將密碼雜湊後保存，並為每個所屬分部建立一筆 `UserRoleDept`（使用者、角色、分部）指派；使用者登入後即依這些指派取得功能權限與資料範圍。
CODESRC|{J}app/User/UserService.java|87|104
LBL|階段成果
P|主檔與帳號管理提供其他業務功能共用的基礎資料。分部階層、年級排序與老師身分證字號唯一等規則由後端 Service 檢查，前端負責輸入與選單顯示；帳號與角色、分部的指派集中由總部處理，使第 2.1.2 節的功能權限與分部範圍有一致的資料來源。
H3|依照課務需求實作學生課表、課程行事曆、課表提醒與拆課
LBL|說明
P|除了第 2.1.3 節的模板批次建立與排課額度檢查，行政人員日常還需要以行事曆檢視全部課程與單一學生的課表、在課表模板期間出現空缺時收到提醒，並在臨時調整時將一堂課拆成多堂。這些功能共用 `CourseService` 與課表模板服務，並維持分部範圍與額度檢查。
LBL|課程查詢與行事曆
P|課程頁（`/courses`）以 `CourseScheduleExcelCalendarComponent` 呈現類似 Excel 的行事曆，資料來自 `GET /api/course/schedule`。`CourseService.getSchedule()` 依開始與結束日期查詢可管理分部內的課程、出席者與老師值班，並補上老師、學生、年級、科目與授課方式名稱。新增或修改課程時，老師選單由 `TeacherService.listCourseSelections()` 提供，排除該時段已有課的老師。
LBL|學生課表
P|學生課表頁（`/students/:id/schedules`）以 `StudentScheduleExcelCalendarComponent` 顯示單一學生的課程。後端沿用同一個 `getSchedule()`，傳入 `student_id` 時只保留該學生參與的課程，並只回傳其本人的學生出席資料。學生課表可以新增、修改課程，排課時同樣經過第 2.1.3 節的額度檢查。
CODESRC|{J}app/Course/CourseService.java|204|223
LBL|課表提醒
P|課表模板頁（`/course-templates`）載入時呼叫 `GET /api/template/alert`。`TemplateService.getAlert()` 逐日檢查今年 1 月 1 日至 12 月 31 日是否落在可管理分部任一課表模板的期間內，將沒有模板涵蓋的連續日期整理成區間並回傳提醒文字；全年都有模板涵蓋時回傳空字串，頁面不顯示提醒。
CODESRC|{J}app/Template/TemplateService.java|455|460
LBL|拆課
P|課程視窗提供拆課功能，呼叫 `POST /api/course/{{id}}/split`。`CourseService.split()` 先由 `validateSplitRequest()` 檢查：已登錄點名時數的課程不可拆課；每個子課程的開始時間必須早於結束時間；子課程的總分鐘數必須等於原課程。通過後，程式先沖回原課程對學生額度的占用，刪除原課程與出席資料，再以原課程的科目、授課方式、老師與學生逐一建立子課程，因此每個子課程仍經過一般新增課程的額度檢查。
CODESRC|{J}app/Course/CourseService.java|651|676
LBL|階段成果
P|行事曆、學生課表、課表提醒與拆課都建立在同一組課程資料與服務上：查詢一律限制在可管理分部內，課程異動仍經過額度檢查，拆課以總時數不變為前提，避免臨時調整造成學生額度計算錯誤。
H3|依照帳務需求實作學費工作底稿、歷史繳費單匯入與列印
LBL|說明
P|第 2.1.4 節說明學費版本與繳費單的計算方式。行政作業上，總部還需要以表格維護各版本的單價；開單時能沿用學生過去的繳費內容；並將繳費單與收據輸出為 Excel 列印。
LBL|學費工作底稿
P|學費工作底稿頁（`/tuition-drafts`）列出學費版本，可新增版本並設定名稱與生效日；`TuitionFeeVersionService.create()` 會拒絕重複的生效日，並以 `copyLatestTuitionFeesTo()` 複製既有版本的收費項目作為新版本的起點。內容頁（`/tuition-drafts/:id/content`）由 `TuitionFeeService.getContent()` 提供「年級 × 授課方式 × 教師等級」的單價表；修改時 `TuitionFeeService.update()` 可一次更新同一年級、授課方式下各教師等級的單價，並檢查教師等級存在且不重複。
CODESRC|{J}app/TuitionFee/TuitionFeeService.java|129|135
LBL|匯入歷史繳費單
P|學生繳費單頁可選擇以歷史繳費單建立新繳費單（`/students/:studentId/bills/new/history`）。`BillService.listStudentBillHistory()` 先確認學生位於可管理分部，再依建立時間由新到舊列出該學生繳費單的歷史版本，包含繳費單 ID、版本、建立時間、總額與備註；選定版本後，`getHistory()` 取得該版本的明細，前端以此預填新繳費單表單（`/students/:studentId/bills/new/from-history/:historyId/:version`）。儲存時仍經由 `BillService.create()` 重新計算金額並建立新的繳費單。
CODESRC|{J}app/Bill/BillService.java|548|560
LBL|列印繳費單與收據
P|繳費儀表板可勾選多筆繳費單批次輸出 Excel。列印繳費單呼叫 `POST /api/bills/file/tuition-fee`（`BILL:READ`），`BillService.exportTuitionFeeFile()` 讀取 `templates/file/tuition_fee.xlsm` 的「續班用」工作表，每個工作表放 3 張繳費單，超過時複製工作表，最後一頁未用到的區塊會清空。列印收據呼叫 `POST /api/bills/file/reciepts`，`exportReceiptFile()` 以 `templates/file/receipt_file.xlsx` 的「收據」工作表為範本，每張繳費單一個工作表；產生後呼叫 `markBillsPaidAfterReceiptExport()` 將尚未繳費者標記為已繳費並寫入繳費時間，因此需要 `BILL:UPDATE`（見第 2.2.2 節）。兩種匯出都只能選取可管理分部內的繳費單。
CODESRC|{J}app/Bill/BillService.java|454|478
LBL|階段成果
P|學費單價、歷史開單與列印都重用既有的學費版本、繳費單歷史與分部範圍檢查，金額一律由後端計算；列印收據會改變付款狀態，因此與一般列印分開授權。
H3|依照營運需求實作繳費儀表板、首頁統計、報表與操作紀錄
LBL|說明
P|總部與分部需要快速掌握繳費狀況與營運數字，系統也需要保存誰在何時做了哪些操作，以供事後追查。
LBL|繳費儀表板
P|繳費儀表板（`/payment-dashboard`）由 `PaymentDashboardPageComponent` 提供「全部、未繳費、即將到期、已到期、已繳費」快速篩選，並可依學生姓名、繳費狀態、通知狀態與繳費時間區間查詢。即將到期與已到期由後端 `BillService` 的查詢條件判斷：兩者都只計入未繳費的繳費單，即將到期為繳費期限在現在起 3 天內，已到期為繳費期限早於現在。總部以「是否已通知分部」篩選，分部則以「是否已通知家長」篩選；查詢結果限於可管理分部，並可勾選後批次列印繳費單或收據。
CODESRC|{J}app/Bill/BillService.java|1340|1366
LBL|首頁營運統計
P|首頁資料由 `GET /api/statistic`（`STATISTIC:READ`）提供。`StatisticService.get()` 計算本月摘要（本月已繳費收入、新進學生數、已繳費繳費單數，以及本月建立但尚未繳費的繳費單數），並產生近 12 個月每月月底前已登記的學生數與每月已繳費收入，供折線圖使用；所有數字都限於可管理分部。前端 `HomePageComponent` 依介面存取設定顯示總部版或分部版：總部版呈現統計卡片與折線圖，分部版呈現分部待辦統計與常用功能捷徑。
CODESRC|{J}app/Statistic/StatisticService.java|43|57
LBL|報表匯出服務
P|後端 `ReportService.export()` 提供通用的 Excel 範本填值方法：依指定的每頁筆數，將資料逐筆填入範本工作表的對應儲存格，超過一頁時複製工作表，最後重新計算公式並輸出檔案；資料、欄位對應或每頁筆數不合法時拋出參數錯誤。目前程式中尚無其他類別呼叫此方法，繳費單與收據的 Excel 由 `BillService` 直接讀取各自的範本產生。
CODESRC|{J}app/Report/ReportService.java|43|52
LBL|操作紀錄
P|`OperationLogFilter` 繼承 `OncePerRequestFilter`，對每個 `/api/` 請求（排除 actuator、Swagger 文件與 favicon）在處理完成後寫入一筆 `OperationLog`，內容包含操作者帳號、姓名、目前角色與可管理分部的快照、HTTP 方法、路徑與查詢字串、推斷的模組與目標 ID、請求標頭與內容、回應狀態碼、是否成功、錯誤碼、用戶端 IP、User-Agent 與處理毫秒數。密碼、權杖、Cookie、Authorization 與驗證碼等欄位以 `***MASKED***` 取代；請求內容超過設定上限（預設 65,536 位元組）或為檔案上傳時不保存內容，只記錄原因。`OperationLogService.save()` 使用 `REQUIRES_NEW` 交易，寫入失敗只記錄警告，不影響原本的 API 回應。
CODESRC|{J}app/OperationLog/OperationLogFilter.java|37|49
P|查詢由 `GET /api/operation-logs` 提供，需 `OPERATION_LOG:READ` 權限，可依操作者、角色、分部、HTTP 方法、路徑、動作、目標、成功與否及時間區間篩選並分頁；目前前端尚未提供操作紀錄頁面。
LBL|階段成果
P|繳費儀表板與首頁統計讓總部與分部依各自範圍掌握繳費與營運狀況；操作紀錄在不保存敏感欄位的前提下保留每個 API 操作的來龍去脈，報表服務則提供未來新增 Excel 報表時可共用的範本填值方法。
'''
anchor = 'H2|程式修改\n'
assert t.count(anchor) == 1
t = t.replace(anchor, NEW + anchor)

# 展開 CODESRC：原始碼指定行號逐字抽出，整段去除共同縮排
out = []
for l in t.split('\n'):
    if l.startswith('CODESRC|'):
        _, rel, a, b = l.split('|')
        src = open(os.path.join(ROOT, rel), encoding='utf-8').read().split('\n')[int(a) - 1:int(b)]
        body = textwrap.dedent('\n'.join(src)).split('\n')
        out.append(f'CODE|{os.path.basename(rel)} 原始碼節錄')
        out += ['C|' + x.rstrip() for x in body]
        out.append('END')
    else:
        out.append(l)
open(CONTENT, 'w', encoding='utf-8').write('\n'.join(out))
print('ok', sum(1 for l in out if l.startswith('CODE|')), 'code blocks;', sum(1 for l in out if l.startswith('TBL|')), 'tables;',
      sum(1 for l in out if l.startswith('H3|')), 'H3')
