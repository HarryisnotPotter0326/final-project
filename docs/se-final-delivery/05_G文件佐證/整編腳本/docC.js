const { Doc } = require('./lib');
const { bump, base } = require('./common');
module.exports = function () {
  const d = new Doc(
    bump(
      base(
        'C',
        '軟體設計文件',
        'Software Design Document',
        [],
        '繳費單規則修正後同步更新：例外對應表（家長通知前置條件改為 BusinessException，回應 400）與設計限制（列印收據改需 BILL:UPDATE）',
      ),
      'v1.2',
      '2026-11-09',
      '中華民國 115 年 11 月 9 日',
      '更新對應系統版本：繳費單規則修正已於 2026-11-05 提交（c21fd93）',
      '提交紀錄',
    ),
  );
  d.meta.revisions.push([
    'v1.3',
    '2026-11-09',
    '未認證之請求改回 401（ApiResponse UNAUTHORIZED）：更新圖 2-3（補上 Token 無效 → 401 → 前端刷新後重送之分支，及 DeptScopeAspect 無可管理之分部回 403 之分支）與表 2-1',
    '後端 SecurityConfig、ApiAuthenticationEntryPoint、DeptScopeAspect；測試紀錄 2026-11-09',
  ]);
  d.meta.info = d.meta.info.map((r) => (r[0] === '版本' ? ['版本', 'v1.3（Word 整編版）'] : r));
  d.h1('系統簡介');
  d.h2('專案動機與目的');
  d.p(
    '連鎖補習班之學生、老師、課程與帳務資料若分散於試算表與紙本，會造成重複輸入、排課與繳費狀態無法即時掌握，以及總部與分部資訊不同步。本系統以統一的主檔管理、課表模板批次排課、點名與課程額度同步、依學費工作底稿自動試算之繳費單、收款確認、家長與分部繳費通知及學年轉換，提升日常行政效率並確保金額與時數計算一致（需求見 B 文件第 2 章）。',
  );
  d.h2('系統特色');
  d.bullets([
    '**額度防線**：排課前以悲觀鎖鎖定學生資料列並檢查可排時數；只有已繳費之繳費單計入已購時數。',
    '**一致性**：繳費單建立、修改、收款確認與點名皆在同一交易內重算課程額度並寫入流水帳；繳費單每次異動保存版本快照。',
    '**權限與稽核**：API 以權限代碼與分部範圍切面集中檢查，缺漏時預設拒絕；所有 /api/ 請求寫入操作紀錄。',
    '**容器化部署**：前端 Nginx 與後端 JRE 各自建置映像，資料庫與快取以 Docker Compose 啟動。',
    '**網路存取控制與備份**：預定部署於總部機房伺服器，以 Tailscale 作為第一層網路存取控制，只有受信任之裝置可以連線；系統資料備份至兩台 NAS。',
  ]);
  d.h2('使用者定位');
  d.p(
    '系統只供總部管理者與分部行政人員（含助理）登入，帳號由總部建立；系統依「角色 → 權限」與「使用者 → 角色 → 分部」兩條關係決定可用頁面與資料範圍（角色定義見 {{xref:B:roles}}）。前端只負責畫面與操作流程，真正的權限判斷以後端為準。',
  );

  d.h1('系統架構');
  d.h2('系統架構圖');
  d.p(
    '系統採前後端分離之三層式架構：前端層（瀏覽器中的 Angular 單頁應用程式）、後端應用層（Spring Boot）與資料層（PostgreSQL、Redis）。{{ref:arch}}呈現各元件與通訊方式。',
  );
  d.fig('arch', '系統元件架構圖', 'C01_component_architecture.png', { maxHcm: 21 });
  d.p(
    '前端以 HTTPS 呼叫 RESTful API，攔截器附加 JWT 並在 401 時刷新 Token；Nginx 將 /api/ 轉送後端；後端請求先經 Security Filter Chain，再由 Controller、AOP 切面、Service 與 Repository 處理；排程器直接呼叫 Service；Service 經 Repository 存取 PostgreSQL，並以 Redis 作為快取與 Token 儲存。',
  );
  d.p(
    '子系統依 B 文件之 7 個功能模組（Epic 1～7）切割，如{{ref:subsys}}：7 個功能模組對應後端 7 個業務子系統，各子系統列出所屬之後端模組（app/ 下之資料夾；Report 僅有匯出服務且目前無呼叫端，未列入）。子系統之間只透過 Service 呼叫，依賴集中於「4.0 學生與繳費」（繳費單與課程額度）與「2.0 主檔維護」；每支 API 先經共用機制檢查權限與分部範圍。各子系統之 Repository 皆經 Spring Data JPA 存取 PostgreSQL，主檔與權限之快取、Refresh Token 則存於 Redis。',
  );
  d.p(
    '圖中淡黃色為直接採用之現成軟體（off-the-shelf）：Nginx、Tailscale、PrimeNG、Spring Security 與 jjwt、Spring Data JPA／Hibernate、Apache POI、PostgreSQL 與 Liquibase、Redis 及 NAS；淡藍色為本專案自行開發之部分。現成軟體只透過其公開介面使用，例如資料存取一律經 Repository（JPA），繳費單與收據 Excel 由 BillService 以 Apache POI 產生。',
    { keepNext: true },
  );
  d.landscape();
  d.fig('subsys', '子系統切割與現成軟體架構圖', 'C07_subsystem_ots.png');
  d.portrait();
  d.h3('Nginx 入口層');
  d.bullets([
    '提供 Angular 建置後之靜態檔案，並以 try_files … /index.html 支援前端路由。',
    '將 /api/ 以 proxy_pass http://backend:8080 轉送後端，附加 X-Real-IP、X-Forwarded-For、X-Forwarded-Proto 標頭。',
    '容器啟動時由 docker-entrypoint.d/40-runtime-config.sh 依環境變數 API_BASE_URL 產生 assets/app-config.json，同一映像可部署至不同環境。',
    '開發環境改由 Angular CLI 之 proxy.conf.json 代理 /api。',
  ]);
  d.h3('Controller 層');
  d.bullets([
    '以 @RestController 與各 HTTP 方法註記解析請求，路徑皆以 /api/ 開頭。',
    '以 @Valid 搭配 Request DTO 與 Jakarta Validation 驗證輸入，另有 @ValidNationId、@ValidPhoneNumber、@ValidBankAccount 等自訂驗證。',
    '以 @RequirePermission 宣告權限代碼（例如 BILL:CREATE、COURSE:CREATE、COURSE_ATTENDANCE:UPDATE、SEMESTER_TRANSFER:TRIGGER），持有分部資料者以 @DeptRequire 建立分部範圍。',
    '統一回傳 ApiResponse<T>（code、status、message、data、timestamp）；列表回傳分頁；檔案匯出直接回傳 Excel 位元組。',
    '不含資料庫查詢、金額計算與交易策略。',
  ]);
  d.h3('Service 層');
  d.p(
    'Service 層為商業邏輯核心，負責交易（@Transactional）、鎖定、驗證與跨表流程；受保護之計算公式（學費、繳費單、基本輔導費、加薪、排課生成）集中於此。Service 拋出之例外由 GlobalExceptionHandler 統一轉為 ApiResponse，對應如{{ref:exc}}。',
  );
  d.table(
    'exc',
    '例外類型與 HTTP 回應對照表',
    [
      { h: '例外', w: 3 },
      { h: 'HTTP', w: 1 },
      { h: '業務情境', w: 6 },
    ],
    [
      [
        'IllegalArgumentException',
        '400',
        '已付款課程額度不足、點名時數超過課程長度、已點名課程不可拆課、學年已轉換、時間順序錯誤',
      ],
      ['MethodArgumentNotValidException、ConstraintViolationException', '400', '請求欄位驗證失敗'],
      ['BadCredentialsException', '401', '帳號或密碼錯誤、登入失敗次數過多'],
      [
        '未認證（Spring Security 由 ApiAuthenticationEntryPoint 處理）',
        '401',
        '未登入、Access Token 無效或過期；回應 ApiResponse(UNAUTHORIZED) 並附 WWW-Authenticate: Bearer，前端攔截器據此刷新 Token 後重送',
      ],
      [
        'SecurityException、AccessDeniedException',
        '403',
        '無權限、非可管理分部、非總部執行學年轉換或分部通知投遞（SecurityException 訊息含 not authenticated 者回 401）',
      ],
      ['EntityNotFoundException', '404', '學生、課程、繳費單、學費設定不存在；學生未綁定年級'],
      [
        'BusinessException',
        '依 ErrorCode',
        'Refresh Token 無效（401）；未通知分部即通知家長或於修改繳費單標記家長已通知（INVALID_PARAMETER，400）；新增助理之帳號已存在（CONFLICT，409）',
      ],
      ['DataIntegrityViolationException', '500', '資料完整性衝突'],
      [
        '其他例外（含 IllegalStateException）',
        '500',
        '未預期之錯誤，例如範本缺少工作表、設定值無效',
      ],
    ],
    { fontSize: 18 },
  );
  d.p('主要跨表流程如下（細部循序圖見 D 文件第 3 章）：');
  d.bullets([
    '**開立繳費單**：試算學費 → 儲存 bill、bill_item（未繳費）→ 版本快照 → 重算額度（未繳費者不計入）。',
    '**收款確認**：列印收據或修改狀態 → 改為已繳費並寫入繳費時間 → 版本快照 → 已購時數增加並寫入 BILL 流水帳。',
    '**排課**：依學生 ID 排序鎖定學生 → 計算可排時數 → 足夠才建立 course 與 course_attend。',
    '**點名**：全部驗證通過才套用 → 寫入 COURSE_ATTEND 流水帳 → 同步已消耗時數。',
    '**學年轉換**：確認總部 → 檢查本年度未執行 → 依年級排序批次升級 → 寫入轉換紀錄。',
  ]);
  d.h3('Repository 層');
  d.bullets([
    '以 Spring Data JPA 實作，需動態條件者繼承 JpaSpecificationExecutor 並以 SpecUtils 組合條件。',
    '提供高層查詢方法，例如 StudentRepository.lockById（悲觀鎖）、DeptClosureRepository.findDescendantIdsByAncestorIds、StudentCourseBalanceRepository.findAutoBillCandidates。',
    '共用 BaseRepositoryImpl 將刪除改為軟刪除；實體繼承 BaseEntity，以 JPA Auditing 填入建立與修改之時間與人員。',
    '實體與 DTO 以 MapStruct 轉換；下拉選單以 JPQL 投影回傳 SelectionView。',
    '以 Liquibase 管理 41 張資料表之版本（資料表規格見 B 文件第 3.5 節）。',
  ]);
  d.p(
    '資料庫之實體關聯總覽分為兩張圖，依功能模組分組，合計列出全部 41 張資料表：{{ref:erd1}}為組織、帳號與基本資料（22 張），{{ref:erd2}}為課表、課程、學費與課程額度（19 張）。實線為資料庫實際之外鍵約束，虛線為程式中的邏輯參照（無外鍵約束）；灰底為另一張圖之實體，僅標示跨圖之關聯。{{ref:erd2}}各表對學校、年級、科目、授課方式、教師等級與週堂數等主檔之外鍵不繪出；各表之欄位與完整關聯見 B 文件第 3.4 節實體關聯圖與第 3.5 節資料表規格。',
  );
  d.fig('erd1', '組織、帳號與基本資料實體關聯總覽圖', 'C08_erd_overview_org.png');
  d.fig('erd2', '課表、課程、學費與課程額度實體關聯總覽圖', 'C09_erd_overview_ops.png');
  d.h3('背景排程與系統內通知');
  d.table(
    'sched',
    '背景排程設計表',
    [
      { h: '排程', w: 2.6 },
      { h: '觸發', w: 2.4 },
      { h: '處理內容', w: 6 },
    ],
    [
      [
        'BillAutoAddScheduler',
        '每日 22:00（app.bill-auto-add.schedule-cron）',
        '主檔參數 AUTO_ADD_BILL 啟用時，為續讀且剩餘時數不超過已購 25% 之學生自動開立未繳費之續費繳費單；已有同組合未繳費單或無前一筆已繳費明細者略過。',
      ],
      [
        'SemesterTransferScheduler',
        '每分鐘檢查（app.semester-transfer.schedule-cron）',
        '到達總部設定之時間且本年度未轉換時自動執行學年轉換。',
      ],
    ],
  );
  d.table(
    'notify',
    '系統內通知設計表',
    [
      { h: '通知', w: 2 },
      { h: '機制', w: 5 },
      { h: '實作', w: 3.4 },
    ],
    [
      [
        '分部繳費通知',
        '總部投遞至學生所屬分部收件匣；記錄時間、操作者、內容；批次失敗整批回滾並記錄失敗',
        'BillDepartmentNotificationService、bill_department_notification',
      ],
      [
        '家長繳費通知',
        '系統產生通知文字由行政人員複製傳送，標記已通知；須先通知分部',
        'BillService.getParentPaymentMessage、markParentMessageSent',
      ],
    ],
    {
      note: '註：系統不串接 Email、簡訊或推播。後端保留之忘記密碼 Email 驗證碼程式（MailUtils、SMTP）因登入頁入口已移除，不屬於目前使用流程。',
    },
  );
  d.h3('安全與橫切機制');
  d.p(
    '{{ref:pipeline}}呈現一個 API 請求經過之安全與橫切元件：未認證（Token 無效、過期或未提供）時回 401，前端刷新 Token 後重送原請求；已認證但權限不符或無可管理之分部時回 403。{{ref:auth}}呈現登入與 Token 刷新之細部流程。',
  );
  d.landscape();
  d.fig('pipeline', 'API 請求處理與橫切機制循序圖', 'C04_request_pipeline.png');
  d.fig('auth', '登入與 Access Token 刷新循序圖', 'C06_auth_login_refresh.png');
  d.portrait();
  d.table(
    'sec',
    '安全機制設計表',
    [
      { h: '面向', w: 1.6 },
      { h: '設計', w: 6 },
      { h: '實作與參數', w: 3 },
    ],
    [
      [
        '網路存取',
        '第一層：伺服器不對網際網路公開，只有經核准加入補習班 Tailscale 網路之受信任裝置可以連線，存取規則只開放 HTTPS（443）；以下各列為第二層之應用程式控制',
        '已建置（Tailscale，非程式碼）',
      ],
      [
        '帳號',
        '不開放註冊；帳號由總部新增助理建立並指定角色與分部',
        'UserService；POST /api/users',
      ],
      [
        '驗證',
        'Access Token 15 分鐘、Refresh Token 7 天；Refresh Token 存 Redis 並以 HttpOnly、SameSite=Strict Cookie 傳遞，刷新時輪替；密碼 BCrypt',
        'JwtUtils、AuthService、SecurityConfig、ApiAuthenticationEntryPoint（未認證回 401）',
      ],
      [
        '登入保護',
        '15 分鐘內失敗 5 次即暫時鎖定（自第一次失敗起 15 分鐘後解除）；圖形驗證碼已實作但預設關閉',
        'app.auth.login-fail-max、captcha-enabled: false',
      ],
      [
        '授權',
        '權限代碼比對與分部範圍切面；無可管理分部即拒絕；頁面依 frontend_route_access_rule 開放；直接輸入網址時前端 pageAccessGuard 套用相同規則，限總部之頁面非總部不可進入',
        'PermissionAspect、DeptScopeAspect、FrontendRouteAccessService、pageAccessGuard',
      ],
      [
        '網頁安全標頭',
        '前端之 Nginx 回應加上 X-Frame-Options、X-Content-Type-Options、Referrer-Policy、Permissions-Policy 與內容安全政策（CSP，script-src 只允許本站）；index.html 不含行內腳本',
        'nginx.conf；angular.json（inlineCritical: false）',
      ],
      [
        '快取降級',
        '權限與主檔之快取讀取在 Redis 無法連線時，2 秒逾時後改由資料庫讀取，避免每個請求都失敗；清除快取失敗仍回報錯誤，避免留下過期資料',
        'ResilientCacheErrorHandler、ReactiveJsonCache',
      ],
      [
        '稽核',
        '所有 /api/ 請求於回應後寫入 operation_log，遮蔽密碼與 Token，請求本文上限 64 KB',
        'OperationLogFilter',
      ],
      [
        '設定',
        '正式環境應以環境變數覆寫 JWT 密鑰與郵件帳號；Cookie 應於 HTTPS 下開啟 Secure',
        'application.yaml（值不列入文件）',
      ],
      [
        '資料備份',
        '每日備份至兩台 NAS，各保存最近 30 天，任一台故障時仍可由另一台還原',
        '部署規劃（NAS 兩台，非程式碼）',
      ],
    ],
    { fontSize: 18 },
  );
  d.landscape();
  d.h3('前端應用層');
  d.fig('fe', '前端模組架構圖', 'C05_frontend_architecture.png');
  d.portrait();
  d.p(
    '{{ref:fe}}中，頁面元件只做流程協調（路由參數、API 呼叫、狀態、導頁），可重用畫面放在 src/shared/ui；每個領域分為 *-query-page 與 *-form-page，表單頁以路由 data.mode（create、view、edit）切換。HTTP 攔截器依序為 loadingInterceptor、authInterceptor。專案另有開發用 Mock API 攔截器（src/shared/mock-api），僅供後端 API 未完成時測試前端，不屬於系統功能，不列入架構。',
  );
  d.h2('軟體設計架構');
  d.landscape();
  d.fig('layers', '後端分層與套件結構圖', 'C03_backend_layers.png');
  d.portrait();
  d.p(
    '{{ref:layers}}中，32 個業務模組依 D 文件歸納為 7 組，皆依循 Controller → Service → Repository → Domain 結構；common 提供回應格式、例外處理、基底類別與權限切面；config 為框架設定；utils 為工具類別。對照老師簡報（第 15 頁）之「層次 3：分層＋Repository」，本系統屬於此層次：API → Service → Repository → DB，交易由 Service 管理。',
  );
  d.h2('部署架構');
  d.p(
    '{{ref:deploy}}中之容器與服務依專案中之 Dockerfile、nginx.conf 與 docker-compose.yml 繪製；主機、網路與備份為預定之部署環境，不在程式碼中。',
  );
  d.bullets([
    '**主機與服務編排**：系統架設於補習班總部機房之伺服器（本機架設）。目前 docker-compose.yml 僅定義 PostgreSQL 與 Redis，前後端以各自的 Dockerfile 建置映像；部署時於 docker-compose.yml 補入前端與後端服務，以單一 compose 檔啟動四項服務。',
    '**網路存取控制（第一層）**：伺服器不對網際網路公開服務埠；總部與各分部之使用端裝置須經管理者核准加入補習班之 Tailscale 網路才能連線，連線以 WireGuard 加密。Tailscale 存取規則只允許補習班裝置連線伺服器之 HTTPS（443）埠；人員離職或裝置遺失時，立即將該裝置自 Tailscale 網路移除。',
    '**網址與憑證**：以 Tailscale 之 MagicDNS 名稱作為內部網址，由 Tailscale Serve 以自動取得之 HTTPS 憑證（*.ts.net 網域）提供 HTTPS，再轉送至前端容器之 80 埠；不申請公開網域。',
    '**應用程式存取控制（第二層）**：連線後仍須登入，後端再依 JWT、權限代碼與分部範圍檢查每支 API（第 2.1.6 節）。',
    '**資料備份**：每日以 pg_dump 將 PostgreSQL 資料庫備份至兩台 NAS，各保存最近 30 天，任一台故障時仍可由另一台之備份還原；每學期以備份檔執行一次還原演練。Redis 只存放快取、Refresh Token 與登入失敗次數，不納入備份，遺失時使用者重新登入即可。',
  ]);
  d.landscape();
  d.fig('deploy', '系統部署圖', 'C02_deployment.png');
  d.portrait();
  d.h2('設計決策與理由');
  d.table(
    'adr',
    '主要設計決策與理由表',
    [
      { h: '決策', w: 2.6 },
      { h: '理由', w: 3.8 },
      { h: '取捨與替代方案', w: 2.6 },
      { h: '證據', w: 2 },
    ],
    [
      [
        'Controller-Service-Repository 分層',
        '業務邏輯與資料存取分離，Service 可在模擬 Repository 下單元測試',
        '未採 Hexagonal（簡報第 19 頁），因規模與變化頻率不需完整 port／adapter',
        'D 文件第 2、5 章；後端單元測試',
      ],
      [
        '權限與分部範圍以註記＋切面集中處理',
        '避免每支 API 重複檢查，缺漏時預設拒絕',
        '切面依賴註記標示正確，需存取矩陣稽核',
        'docs/security/endpoint-access-matrix.md',
      ],
      [
        '排課以學生資料列悲觀鎖',
        '避免兩位行政人員同時排入最後時數',
        '鎖定期間同一學生排課需等待',
        'StudentRepository.lockById',
      ],
      [
        '已購時數只計已繳費繳費單',
        '未收款不得上課，收款確認即生效',
        '列印收據即標記已繳費，需確保操作者已收款',
        'calculateSnapshot',
      ],
      [
        '額度流水帳保存來源與版本',
        '可追溯每次時數增減',
        '資料量隨異動增加',
        'student_class_balance_ledger',
      ],
      ['繳費單版本快照', '保留金額異動軌跡並支援匯入歷史繳費單', '版本資料量增加', 'bill_history'],
      ['軟刪除', '保留歷史資料供追溯', '查詢需排除已刪除資料', 'BaseRepositoryImpl'],
      [
        '系統內通知取代外部推播',
        '補習班以人工傳送家長訊息，降低外部依賴',
        '無自動送達確認',
        'spec-course-billing-notification-wage-dashboard.md',
      ],
      [
        '以 Tailscale 作為第一層網路存取控制',
        '系統只供內部人員使用，無須對網際網路公開；未加入 Tailscale 之裝置無法連線，降低遭外部掃描與攻擊之風險',
        '使用端裝置須安裝 Tailscale 並經核准加入；未採「直接對外公開、只靠登入驗證」之方式',
        '已建置（第 2.3 節）',
      ],
      [
        '系統資料備份至兩台 NAS',
        '只有一份備份時，備份裝置故障即失去備份；兩台各保存一份，任一台故障仍可還原',
        '需維護兩台設備與備份排程',
        '部署規劃（第 2.3 節）',
      ],
    ],
    { fontSize: 18 },
  );
  d.h2('技術選型');
  d.table(
    'tech',
    '技術選型表',
    [
      { h: '層級', w: 1.6 },
      { h: '技術', w: 5.4 },
      { h: '用途', w: 3.4 },
    ],
    [
      [
        '前端',
        'Angular 22、TypeScript 6.0、PrimeNG 22、PrimeFlex、RxJS 7.8',
        '單頁應用程式與 UI 元件',
      ],
      ['前端測試', 'Vitest 4', '單元測試'],
      ['入口', 'Nginx（alpine）', '靜態檔案與 /api 反向代理'],
      [
        '後端',
        'Java 17、Spring Boot 4.0.7（Web MVC、Security、Data JPA、Validation、Actuator）',
        'REST API 與業務邏輯',
      ],
      ['驗證', 'jjwt、BCrypt、Hutool Captcha（預設關閉）', 'JWT、密碼雜湊、驗證碼'],
      ['資料轉換', 'MapStruct、Lombok', '實體與 DTO 轉換'],
      ['文件匯出', 'Apache POI（poi-ooxml）', '繳費單與收據 Excel'],
      ['API 文件', 'springdoc-openapi', 'Swagger UI'],
      ['資料庫', 'PostgreSQL 16、Liquibase', '主資料庫與 Schema 版本控管'],
      ['快取', 'Redis 7', '主檔快取、Refresh Token、登入失敗次數'],
      ['部署', 'Docker 多階段建置、Docker Compose', '容器化部署'],
      [
        '部署環境',
        '總部機房伺服器、Tailscale（WireGuard、MagicDNS、Serve）、NAS 兩台',
        '本機架設、第一層網路存取控制與 HTTPS、資料備份（Tailscale 已建置；伺服器架設與 NAS 備份為部署規劃）',
      ],
    ],
    { fontSize: 18 },
  );
  d.h2('設計限制');
  d.num([
    'pom.xml 含 spring-boot-starter-amqp，但程式中沒有使用 RabbitMQ，屬未使用之依賴。',
    'docker-compose.yml 目前未包含前後端服務，與後端 README 所述不一致；部署時依第 2.3 節補入前端與後端服務。',
    'Tailscale 與 NAS 備份屬部署環境，不在程式碼中；存取規則、HTTPS 憑證與備份排程依第 2.3 節於部署時設定，並以還原演練驗證備份可用。',
    'application.yaml 含 JWT 密鑰與郵件帳號之預設值，正式環境必須以環境變數覆寫（本文件不揭露其值）。',
    'Refresh Token Cookie 之 Secure 旗標目前為 false；部署啟用 HTTPS（第 2.3 節）後須改為開啟。',
    '列印收據會同時將繳費單改為已繳費，因此需 BILL:UPDATE 權限（2026-11-04 由 BILL:READ 調整）；原本只授予 BILL:READ 之權限群組，需於群組管理補上 BILL:UPDATE 才能列印收據。',
  ]);

  // 附錄 A（範本章節對照表）已於 2026-11-18 依使用者要求刪除
  return d;
};
