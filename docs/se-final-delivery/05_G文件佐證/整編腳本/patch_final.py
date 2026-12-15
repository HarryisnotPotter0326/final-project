# 2026-11-18 最終修改：刪除 A 第 4 章與附錄 A、B 附錄 A／B、C 附錄 A、D 附錄 A／B；D 第 5 章改為「設計方法」（三層架構、BCE、採用之設計模式、非功能需求之細部設計）；
# B 泳道圖之橢圓區分業務規則與註記並補文字說明
# 用法：python3 -I patch_final.py <build 資料夾> <gen_newuc.py> <03_PlantUML/src>
import sys, pathlib, re
B = pathlib.Path(sys.argv[1]); GEN = pathlib.Path(sys.argv[2]); SRC = pathlib.Path(sys.argv[3])


def load(p): return p.read_text(encoding='utf-8')


def rep(s, old, new, cnt=1):
    c = s.count(old)
    if c != cnt: sys.exit(f'{c}: {old[:70]}')
    return s.replace(old, new)


def cut(s, start, end, insert=''):
    i = s.index(start); j = s.index(end, i)
    return s[:i] + insert + s[j:]


# ---------- A：刪除第 4 章「組織、限制與部署規劃」與附錄 A ----------
p = B / 'docA.js'; s = load(p)
s = cut(s, "d.h1('組織、限制與部署規劃');", "return d;", insert='// 原第 4 章「組織、限制與部署規劃」與附錄 A 已於 2026-11-18 依使用者要求刪除\n')
s = rep(s, '界定專案目的、需求範疇、利害關係人、時程、專案限制與部署規劃，', '界定專案目的、需求範疇、利害關係人與時程，')
p.write_text(s, encoding='utf-8'); print('A done')

# ---------- B：刪除附錄 A、B；第 3.3 節補業務規則與註記 ----------
p = B / 'docB.js'; s = load(p)
s = cut(s, "d.appendix('A', '範本章節對照表');", "return d;", insert='// 附錄 A（範本章節對照表）與附錄 B（跨文件追溯矩陣）已於 2026-11-18 依使用者要求刪除\n')
s = rep(s, "d.h3('整體流程摘要');", """d.h3('業務規則與註記');
d.p('圖中橢圓分為兩類：實線並標示「業務規則」者為系統強制執行之規則，虛線並標示「註記」者只補充說明，不影響流程。各項內容與對應之活動如{{ref:swimrule}}。');
d.table('swimrule', '泳道圖之業務規則與註記表', [{ h: '類型', w: 1.1 }, { h: '內容', w: 4.6 }, { h: '對應之活動', w: 2.8 }, { h: '使用案例', w: 1.5 }], [
  ['業務規則', '未繳費之繳費單不計入已購時數，須經收款確認才增加', '試算學費、存成「未繳費」', 'UC-01、UC-02'],
  ['業務規則', '可排時數＝已購時數 − 已消耗時數 − 已預約未點名時數，不足即拒絕排課', '可排時數足夠？', 'UC-03'],
  ['業務規則', '即將到期為繳費期限 3 天內之未繳費繳費單', '查詢未繳費或即將到期之繳費單', 'UC-15'],
  ['業務規則', '尚未通知分部之繳費單，不得標記已通知家長', '通知家長並標記已通知', 'UC-15'],
  ['業務規則', '學年轉換每年度只能成功執行一次', '學生升級至下一年級', 'UC-05'],
  ['註記', '系統排程每日 22:00 自動檢查', '找出剩餘時數 ≤ 已購 25% 的學生', '—（FR-7.3）'],
  ['註記', '查詢之繳費單包含行政人員手動開立與系統排程自動開立者', '查詢未繳費或即將到期之繳費單', 'UC-15'],
  ['註記', '學年轉換也可由系統排程在總部設定之時間自動執行', '設定或手動執行學年轉換', 'UC-05（FR-7.4）'],
], { fontSize: 18 });
d.h3('整體流程摘要');""")
p.write_text(s, encoding='utf-8'); print('B done')

# ---------- C：刪除附錄 A ----------
p = B / 'docC.js'; s = load(p)
s = cut(s, "d.appendix('A', '範本章節對照表');", "return d;", insert='// 附錄 A（範本章節對照表）已於 2026-11-18 依使用者要求刪除\n')
p.write_text(s, encoding='utf-8'); print('C done')

# ---------- D：刪除附錄 A、B；第 5 章改為設計方法 ----------
p = B / 'docD.js'; s = load(p)
s = rep(s, '訊息名稱取自實際方法（宣告位置見{{ref:methods}}）；', '訊息名稱取自實際方法；')
s = rep(s, '此為物件角色之分類，系統之設計層次判定見第 5.2 節。', '此為物件角色之分類，與三層架構之關係見第 5 章。')
pat = s[s.index("d.h2('採用之設計模式');"):s.index("d.h2('舊 J2EE pattern 之現代對應');")]
pat = rep(pat, "依簡報第 47 頁之「壞味道 → 重構手法 → pattern」對照表，本系統採用之 GRASP 與 GoF pattern 如{{ref:pat}}", "本系統採用之 GRASP 與 GoF 設計模式如{{ref:pat}}")
pat = rep(pat, "{ h: '本系統之類別與做法', w: 5.4 }, { h: '對應', w: 1.1 }]", "{ h: '本系統之類別與做法', w: 6.5 }]")
pat = rep(pat, '32 個 @RestController 接收系統操作並委派 Service', '31 個 Controller 接收系統操作並委派 Service')
pat, n = re.subn(r", '(?:C\d|—|\{\{ref:cpl\}\}第 1 項)'\],\n", "],\n", pat)
if n != 6: sys.exit(f'pat rows {n}')
new5 = """d.h1('設計方法');
d.p('本系統之物件設計採用兩種設計方法：以 Controller、Service、Repository 三層架構分配程式之責任（第 5.1 節），以 BCE（Boundary、Control、Entity）劃分細部循序圖中物件之角色（第 5.2 節）；並在其上使用數個設計模式（第 5.3 節）。非功能需求於細部設計之落實方式見第 5.4 節。');
d.h2('Controller、Service、Repository 三層架構');
d.p('後端每個模組皆分為 Controller、Service、Repository 三層，請求依 API → Service → Repository → 資料庫之方向處理，每層只呼叫下一層，各層之職責如{{ref:layer}}。');
d.table('layer', '三層架構職責表', [{ h: '層', w: 1.4 }, { h: '職責', w: 2.8 }, { h: '本系統之做法', w: 4.2 }, { h: '例子', w: 2.4 }], [
  ['Controller', '接收 HTTP 請求、驗證參數並委派 Service，不含業務邏輯', '31 個 Controller；以 @RequirePermission 註記所需權限，27 個 Controller 以 @Valid 驗證請求內容', 'BillController.create 只呼叫 BillService.create'],
  ['Service', '業務規則與交易邊界', '36 個類別以 @Transactional 標示交易邊界；排程器與 Controller 呼叫同一個 Service，不重寫流程', 'BillService.create 於同一交易內儲存繳費單、建立版本快照並同步課程額度'],
  ['Repository', '資料存取', '38 個 Spring Data JPA Repository 介面，資料庫查詢集中於此層，Service 只操作 JPA 實體', 'BillRepository.save、StudentRepository.lockById'],
], { fontSize: 18 });
d.p('唯一之例外為 BillController 為組出分部通知之投遞者姓名而直接查詢 UserRepository（UC-17）。');
d.h2('BCE 物件分類');
d.p('第 3、4 章之細部循序圖依 BCE 分類標示每個物件之角色，各類別在本系統中之對應如{{ref:bce}}。');
d.table('bce', 'BCE 物件分類對照表', [{ h: '類別', w: 2 }, { h: '本系統之類別', w: 5 }, { h: '職責', w: 3.8 }], [
  ['Boundary 邊界物件', '前端畫面元件（*Component）、後端 Controller、排程器（*Scheduler）、JwtAuthenticationFilter、GlobalExceptionHandler', '使用者或時間進入系統之入口：接收輸入、回傳結果'],
  ['Control 控制物件', '後端 Service、權限切面（PermissionAspect、DeptScopeAspect）、前端路由守衛與 FrontendAccessService', '協調一個使用案例之流程'],
  ['Entity 領域物件', 'Bill、Course、CourseAttend、Student 等 JPA 實體', '保存業務資料與少量自身規則，例如 Bill.prePersistBillDefaults 帶入繳費期限'],
], { fontSize: 18 });
d.p('本系統之 Entity 不自行讀寫資料庫，資料存取一律經 Repository；因此 BCE 用於劃分物件之角色，三層架構用於分配程式之責任，兩者並用。前端 API 服務、Repository、Mapper 等技術元件於循序圖中不標類別。');
""" + pat + """d.h2('非功能需求之細部設計');
d.p('A 文件表 2-8 之非功能需求中，與細部設計相關者之落實方式如{{ref:nfrd}}；NFR-02（壓力測試）、NFR-07（部署環境）、NFR-15（網路存取控制）與 NFR-16（資料備份）屬於測試與部署，見 C 文件第 2 章。');
const NFR_DESIGN = {
  'NFR-01': '查詢方法接收 Pageable 並回傳 Page，例如 BillService.list、StudentService.list；前端以分頁元件顯示。',
  'NFR-03': 'GradeService、SubjectService、TeachingMethodService、TeacherLevelService、NumbersOfWeekService 以 @Cacheable、@CacheEvict 經 RedisCacheConfig 快取於 Redis。',
  'NFR-04': 'BillService.create、update 與 CourseService.updateAttendance 標示 @Transactional，於同一交易內呼叫 StudentCourseBalanceService 與 StudentClassBalanceLedgerService。',
  'NFR-05': 'CourseService.requireSchedulingHours 依學生 ID 排序後，逐一以 StudentRepository.lockById（PESSIMISTIC_WRITE）鎖定再檢查額度。',
  'NFR-06': '表單頁於送出期間停用按鈕（isLoading、isSaving）；authInterceptor 於 401 時以同一個刷新請求更新 Token 後重送。',
  'NFR-08': 'PasswordHasher 以 BCrypt 雜湊與比對密碼；AuthService.isLoginLocked 與 incrementLoginFailAndRecordFailedTime 於 Redis 記錄失敗次數；AuthController.buildRefreshCookie 以 HttpOnly Cookie 傳遞 Refresh Token。',
  'NFR-09': 'OperationLogFilter（OncePerRequestFilter）於每個 /api/ 請求寫入 operation_log，並遮蔽密碼與 Token 欄位。',
  'NFR-10': 'PermissionAspect.checkPermission（@Before）比對權限代碼，DeptScopeAspect.applyDeptScope（@Around）設定可管理分部；缺少角色或分部時拋出 SecurityException。',
  'NFR-11': '每個功能以查詢頁與表單頁呈現，表單頁依路由 data.mode 切換新增、檢視與修改。',
  'NFR-12': '第 5.1 節之三層架構；後端依業務領域分模組，前端頁面以 loadComponent 延遲載入。',
  'NFR-13': 'Schema 之變更皆以 Liquibase 變更檔（db/changelogs）管理。',
  'NFR-14': 'Controller 方法以 @Operation 註記說明，由 springdoc 產生 Swagger UI。',
};
d.table('nfrd', '非功能需求之細部設計表', [{ h: '編號', w: 1.1 }, { h: '類別', w: 1 }, { h: '需求', w: 3.8 }, { h: '細部設計', w: 4.9 }],
  NFR.filter((r) => NFR_DESIGN[r[0]]).map((r) => [r[0], r[1], r[2], NFR_DESIGN[r[0]]]), { fontSize: 17, split: true });
"""
s = cut(s, "d.h1('設計層次與設計模式');", "d.appendix('A', '範本章節對照表');", insert=new5)
s = cut(s, "d.appendix('A', '範本章節對照表');", "d.lineOf = lineOf; d.METHODS = METHODS;", insert='// 附錄 A（範本章節對照表）與附錄 B（循序圖方法與原始碼對照表）已於 2026-11-18 依使用者要求刪除\n')
s = rep(s, "const { bump, base, ROOT, FR, MODULES, UC } = require('./common');", "const { bump, base, ROOT, FR, MODULES, UC, NFR } = require('./common');")
p.write_text(s, encoding='utf-8'); print('D done')

p = B / 'ucmore.js'; s = load(p)
s = rep(s, '投遞者姓名目前由 BillController 直接查詢 UserRepository 組出，列為重構候選第 5 項。', '投遞者姓名目前由 BillController 直接查詢 UserRepository 組出，為三層架構之唯一例外（第 5.1 節）。')
p.write_text(s, encoding='utf-8'); print('ucmore done')
p = SRC / 'D37_seq_fr64_branch_inbox.puml'; s = load(p)
s = rep(s, 'note over C : Controller 直接讀取實體並查詢使用者姓名，\\n列為重構候選第 5 項', 'note over C : Controller 直接讀取實體並查詢使用者姓名，\\n為三層架構之例外')
p.write_text(s, encoding='utf-8'); print('D37 done')

# ---------- 泳道圖：橢圓區分業務規則（實線）與註記（虛線），並補三條業務規則 ----------
s = load(GEN)
old_note = s[s.index("def note(col, row, t, target):"):s.index("note(2, 9, ")]
new_note = '''def note(col, row, t, target, kind='note'):
    # kind='rule'：業務規則（實線、淡黃底）；kind='note'：註記（虛線、白底）
    x, y = cx(col), cy(row)
    if kind == 'rule':
        add(f'<ellipse cx="{x}" cy="{y}" rx="98" ry="27" fill="#FFF8E1" stroke="#8A6D1F" stroke-width="1.3"/>')
    else:
        add(f'<ellipse cx="{x}" cy="{y}" rx="98" ry="27" fill="{NOTE}" stroke="#6B7785" stroke-width="1.2" stroke-dasharray="5,4"/>')
    lines = t.split('\\n')
    text(x, y - 7.5 * len(lines) - 1, '業務規則' if kind == 'rule' else '註記', 10.5, 'bold')
    text(x, y + 7.5, t, 11.5)
    k, c, r, _ = N[target]
    half = DW / 2 if k == 'dia' else BW / 2
    if col > c:   # 註記在右：由註記左緣連到節點右緣
        x1, x2 = x - 98, cx(c) + half
    else:         # 註記在左：由註記右緣連到節點左緣
        x1, x2 = x + 98, cx(c) - half
    add(f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{cy(r)}" stroke="#6B7785" stroke-width="1" stroke-dasharray="4,3"/>')
'''
s = s.replace(old_note, new_note)
i = s.index("note(2, 9, "); j = s.index("add('</svg>')", i)
s = s[:i] + """note(2, 9, '未繳費的繳費單\\n不計入已購時數', 'n4', 'rule')
note(2, 13, '可排時數＝已購 − 已消耗\\n− 已預約未點名', 'd1', 'rule')
note(3, 18, '每日 22:00\\n自動檢查', 'n12', 'note')
note(2, 20, '含手動開立與\\n自動開立之繳費單', 'q1', 'note')
note(2, 21, '即將到期＝繳費期限\\n3 天內之未繳費單', 'q1', 'rule')
note(1, 23, '須先通知分部\\n才可標記已通知家長', 'n15', 'rule')
note(2, 24, '也可由系統排程\\n在設定時間自動執行', 'n16', 'note')
note(2, 25, '每年度只能\\n成功執行一次', 'n17', 'rule')
""" + s[j:]
s = rep(s, "text(W - 14, TITLE_H / 2, '活動右上角標示對應之使用案例編號', 12, 'normal', 'end')",
        "text(W - 14, TITLE_H / 2, '活動右上角為使用案例編號；實線橢圓為業務規則，虛線橢圓為註記', 12, 'normal', 'end')")
GEN.write_text(s, encoding='utf-8'); print('swimlane generator done')
