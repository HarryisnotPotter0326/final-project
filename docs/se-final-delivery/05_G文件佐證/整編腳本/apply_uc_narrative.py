# B 文件 UC-01～UC-05 改為老師範例之敘述式（■ 項目：內容），附系統畫面與資料元素表；
# D 文件第 3 章引用改指向 B 第 3.2.n 節；B10、B11、B50、B51、B52 系統循序圖之訊息編號改對應新主要流程步驟
# 用法：python3 -I apply_uc_narrative.py <build 目錄> <03_PlantUML/src>
import sys, pathlib

BUILD, SRC = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])


def edit(path, pairs):
    t = path.read_text(encoding='utf-8')
    for old, new in pairs:
        n = t.count(old)
        if n != 1:
            raise SystemExit(f'{path.name}: 預期 1 次，實際 {n} 次：{old[:50]}')
        t = t.replace(old, new)
    path.write_text(t, encoding='utf-8')
    print(path.name, len(pairs))


SCREEN_DIR = '/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery/08_系統畫面截圖'

OLD_LOOP = """  const s = UCSPEC[u.id];
  d.h3(`${u.id} ${u.name}`);"""
NEW_LOOP = """  const n = UCNARR[u.id];
  d.h3(`${u.id} ${u.name}`);"""

OLD_TABLE = """  d.table(u.b, `${u.id} ${u.name}使用案例規格表`, [{ h: '項目', w: 1.6 }, { h: '說明', w: 8.4 }], [
    ['主要角色', s.main], ['次要角色', s.sub], ['關聯需求', s.fr], ['前置條件', s.pre], ['觸發事件', s.trig],
    ['主要流程', s.flow.map((x, i) => `${i + 1}. ${x}`).join('\\n')], ['替代流程', s.alt.join('\\n')], ['例外流程', s.exc.join('\\n')],
    ['後置條件', s.post.join('\\n')], ['實作依據', s.impl],
  ], { fontSize: 18 });
}
"""
NEW_TABLE = """  // 依課程範例：■ 項目：內容；例外流程與關聯需求為本文件另行保留之項目
  const seq = (arr) => arr.map((x, i) => `${i + 1}.${x}`);
  d.field('填表人', FILLER);
  d.field('商業流程編號', n.biz);
  d.field('行為者', n.actor);
  d.field('關聯需求', n.fr);
  d.field('內容概述', n.summary);
  d.field('先決條件', n.pre);
  d.field('後置條件', n.post);
  d.field('主要流程', seq(n.main));
  d.field('替代流程', seq(n.alt));
  d.field('例外流程', n.exc);
  d.field('輔助說明', seq(n.aux));
  d.field('系統畫面', '', { keepNext: true });
  d.fig(n.screen[0], n.screen[1], n.screen[2], { dir: SCREEN_DIR, maxWcm: 15.9, maxHcm: 13.6 });
  d.field('資料元素', '', { keepNext: true });
  d.table(`de${u.id.slice(3)}`, `${u.id} ${u.name}資料元素表`,
    [{ h: 'ID', w: 0.55 }, { h: '名稱', w: 1.75 }, { h: '類型（長度）', w: 1.55 }, { h: '說明', w: 4.45 }, { h: '統一編碼', w: 2.5 }],
    n.data.map((r, i) => [String(i + 1), ...r]), { fontSize: 18, split: true });
}
"""

edit(BUILD / 'docB.js', [
    ("const { bump, base, FR, MODULES, BX, UC, GLOSSARY } = require('./common');\n",
     "const { bump, base, FR, MODULES, BX, UC, GLOSSARY } = require('./common');\n"
     "const { FILLER, UCNARR } = require('./ucnarr');\n"
     f"const SCREEN_DIR = '{SCREEN_DIR}';\n"),
    ('每個核心使用案例先以使用案例圖呈現其角色與相關之使用案例，再以規格表描述流程；',
     '每個核心使用案例先以使用案例圖呈現其角色與相關之使用案例，再依課程範例格式以「■ 項目：內容」敘述流程，並附系統畫面與資料元素表；'),
    (OLD_LOOP, NEW_LOOP),
    (OLD_TABLE, NEW_TABLE),
    ('訊息前之編號對應第 3.2 節規格表之主要流程步驟。',
     '訊息前之編號對應第 3.2 節各使用案例主要流程之步驟編號，未編號之訊息為同一步驟內之處理。'),
    ("['參、核心 Use Case 規格', '2 個', '收款、點名、學年轉換；替代流程', '程式流程追蹤', '擴充為 UC-01～UC-05'],",
     "['參、核心 Use Case 規格', '2 個', '收款、點名、學年轉換；替代流程；系統畫面與資料元素', '程式流程追蹤、課程範例格式', '擴充為 UC-01～UC-05，改為敘述式並附系統畫面與資料元素表'],"),
])

edit(BUILD / 'docD.js', [
    ("d.p(`使用案例圖與使用案例規格見 {{xref:B:ucc${id.slice(3)}}} 與 {{xref:B:${UC[i].b}}}，系統循序圖見 {{xref:B:ssd${i + 1}}}。`);",
     "d.p(`使用案例圖見 {{xref:B:ucc${id.slice(3)}}}；使用案例描述、系統畫面（{{xref:B:scr${id.slice(3)}}}）與資料元素（{{xref:B:de${id.slice(3)}}}）見 B 文件第 3.2.${i + 1} 節；系統循序圖見 {{xref:B:ssd${i + 1}}}。`);"),
])

# UC-01：主要流程 2 新增繳費單、3 選擇欄位、4 試算、6 儲存、7 系統儲存並回到列表
edit(SRC / 'B10_ssd_uc01_create_bill.puml', [
    ('A -> UI : 1. 於學生繳費單列表點選「新增繳費單」', 'A -> UI : 2. 於學生繳費單頁點選「新增繳費單」'),
    ('A -> UI : 2. 選定科目、授課方式、週堂數、教師等級與堂數', 'A -> UI : 3. 選擇科目、教學方式、周回數、師資別並輸入購買堂數'),
    ('UI -> HC : 3. POST /api/bills/fee/tuition', 'UI -> HC : 4. POST /api/bills/fee/tuition'),
    ('A -> UI : 4. 填寫代收款、訂金、額外折扣與備註後按「儲存」', 'A -> UI : 6. 輸入代繳費、已付訂金、折扣與備註後點選「儲存」'),
    ('API -> SVC : 5. create(request)', 'API -> SVC : 7. create(request)'),
    ('SVC -> REPO : 6. save(history)', 'SVC -> REPO : 7. save(history)'),
    ('UI --> A : 7. 顯示建立成功並回到繳費單列表', 'UI --> A : 7. 回到學生繳費單頁'),
])

# UC-02：主要流程 4 勾選並批次列印、5 列印收據、6 系統產檔並標記已繳費、7 下載並清除選取；修改狀態為替代流程 3
edit(SRC / 'B50_ssd_uc02_confirm_payment.puml', [
    ('A -> UI : 1. 於繳費儀表板勾選繳費單，按「列印收據」',
     'A -> UI : 4. 勾選已收款之繳費單，點選「批次列印」\nUI --> A : 開啟「列印檔案」視窗\nA -> UI : 5. 點選「列印收據」'),
    ('SVC -> REPO : 2. findByIdAndStudentDeptIdIn(id, deptIds)', 'SVC -> REPO : 6. findByIdAndStudentDeptIdIn(id, deptIds)'),
    ('SVC -> SVC : 3. markBillsPaidAfterReceiptExport(bills)', 'SVC -> SVC : 6. markBillsPaidAfterReceiptExport(bills)'),
    ('UI --> A : 4. 下載收據；儀表板顯示「已繳費」', 'UI --> A : 7. 下載收據，關閉「列印檔案」視窗並清除選取'),
    ('== 修改繳費狀態（替代流程 1a） ==', '== 修改繳費狀態（替代流程 3） =='),
    ('A -> UI2 : 1a. 於修改繳費單頁將狀態改為「已繳費」並儲存', 'A -> UI2 : 替代 3. 於修改繳費單頁將「繳費狀態」改為「已繳費」並點選「儲存」'),
])

# UC-03：主要流程改以「新增課程」頁為準（行事曆新增鈕為替代流程 1，呼叫相同 API）
edit(SRC / 'B11_ssd_uc03_create_course.puml', [
    (r'participant "前端頁面\n«course-schedule-excel-\ncalendar.component.ts»" as UI',
     r'participant "前端頁面\n«course-schedule-course-\nform-page.component.ts»" as UI'),
    (r'A -> UI : 1. 於行事曆空白時段新增課程，\n選擇日期、時段、科目、授課方式與課程類別',
     'A -> UI : 1. 點選「課程管理」→「課程查詢」→「新增課程」\nUI --> A : 2. 顯示新增課程畫面（課程類別預設「正式」）\nA -> UI : 3. 選擇教學科目與教學方式'),
    ('UI -> HC : 2. GET /api/students/course/selection?subjectId&teachingMethodId',
     'UI -> HC : 4. GET /api/students/course/selection?subjectId&teachingMethodId'),
    ('HC --> UI : 學生選單\ndeactivate HC\n',
     'HC --> UI : 學生選單\ndeactivate HC\nUI --> A : 4. 顯示可選學生\nA -> UI : 5. 選擇學生並輸入日期、開始時間與結束時間\n'),
    ('UI -> HC : GET /api/teachers/course/selection?date&startTime&endTime',
     'UI -> HC : 6. GET /api/teachers/course/selection?date&startTime&endTime'),
    ('UI --> A : 顯示可選學生與老師', 'UI --> A : 6. 顯示可選老師'),
    ('A -> UI : 3. 選擇老師與學生後按「儲存」', 'A -> UI : 6. 選擇老師後點選「儲存」'),
    ('API -> SVC : 4. create(request)', 'API -> SVC : 7. create(request)'),
    ('loop 5. 依學生 ID 排序逐一處理', 'loop 7. 依學生 ID 排序逐一處理'),
    ('SVC -> DB : 6. INSERT course；', 'SVC -> DB : 7. INSERT course；'),
    ('UI --> A : 行事曆顯示新課程', 'UI --> A : 7. 回到「課程查詢」頁'),
])

# UC-04：主要流程 2 點選課程、3 點名、4 填寫並儲存、5 驗證與套用、6 寫入並回到查看課程
edit(SRC / 'B51_ssd_uc04_attendance.puml', [
    ('A -> UI : 於行事曆點選課程', 'A -> UI : 2. 於行事曆點選課程'),
    ('UI -> HC : 1. GET /api/course/{id}', 'UI -> HC : 2. GET /api/course/{id}'),
    ('UI --> A : 顯示課程視窗與點名表', 'UI --> A : 顯示「查看課程」視窗\nA -> UI : 3. 點選「點名」\nUI --> A : 開啟「課程點名」視窗'),
    ('A -> UI : 填寫各人出席狀況與時數，按「儲存」', 'A -> UI : 4. 選擇各人出席狀況並填寫時數，點選「儲存」'),
    ('loop 2. 逐筆驗證（全部通過才套用）', 'loop 5. 逐筆驗證（全部通過才套用）'),
    ('loop 3. 套用每筆點名', 'loop 5. 套用每筆點名'),
    ('SVC -> DB : 4. UPDATE course_attend', 'SVC -> DB : 6. UPDATE course_attend'),
    ('UI --> A : 更新課程視窗', 'UI --> A : 6. 回到「查看課程」視窗'),
])

# UC-05：主要流程 1 進入頁面、2 顯示、3 立即執行、4 確認執行、5 檢查與更新、6 寫入紀錄並重新載入
edit(SRC / 'B52_ssd_uc05_semester_transfer.puml', [
    ('A -> UI : 進入學年轉換設定頁（headquartersGuard 限總部）', 'A -> UI : 1. 點選「系統設定」→「學年轉換設定」（headquartersGuard 限總部）'),
    ('UI --> A : 顯示升級規則、影響人數與執行紀錄', 'UI --> A : 2. 顯示升級規則、影響人數與執行紀錄'),
    ('A -> UI : 確認後按「立即執行轉換」', 'A -> UI : 3. 確認後點選「立即執行轉換」\nUI --> A : 開啟「確認執行學年轉換」視窗\nA -> UI : 4. 點選「確認執行」'),
    ('SVC -> SVC : 1. requireHeadquarters()', 'SVC -> SVC : 5. requireHeadquarters()'),
    ('SVC -> DB : 2. SELECT semester_transfer_history', 'SVC -> DB : 5. SELECT semester_transfer_history'),
    ('SVC -> DB : 3. SELECT grade', 'SVC -> DB : 5. SELECT grade'),
    ('SVC -> DB : 4. SELECT student', 'SVC -> DB : 5. SELECT student'),
    ('SVC -> DB : 5. INSERT semester_transfer_history', 'SVC -> DB : 6. INSERT semester_transfer_history'),
    ('UI --> A : 顯示轉換人數與執行紀錄', 'UI --> A : 6. 顯示轉換完成訊息並重新載入執行紀錄'),
])
