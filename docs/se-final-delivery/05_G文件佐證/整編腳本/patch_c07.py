# 2026-11-18：C 圖 2-2（C07）子系統改依 B 文件之 7 個功能模組切割；JPA 與 Redis 改由整個業務子系統連出（C 第 2.1 節說明同步）
# 用法：python3 -I patch_c07.py <docC.js>
import sys, pathlib
p = pathlib.Path(sys.argv[1]); t = p.read_text(encoding='utf-8')
a = ("d.p('子系統依使用案例圖切割，如{{ref:subsys}}：B 文件第 3.1.1 節使用案例圖總覽之 7 個套件，對應後端 7 個子系統，各子系統列出所屬之後端模組（app/ 下之資料夾；Report 僅有匯出服務且目前無呼叫端，未列入）。"
     "子系統之間只透過 Service 呼叫，依賴集中於「4.0 學生與繳費」（繳費單與課程額度）與「2.0 主檔維護」；每支 API 先經共用機制檢查權限與分部範圍。');")
b = ("d.p('子系統依 B 文件之 7 個功能模組（Epic 1～7）切割，如{{ref:subsys}}：7 個功能模組對應後端 7 個業務子系統，各子系統列出所屬之後端模組（app/ 下之資料夾；Report 僅有匯出服務且目前無呼叫端，未列入）。"
     "子系統之間只透過 Service 呼叫，依賴集中於「4.0 學生與繳費」（繳費單與課程額度）與「2.0 主檔維護」；每支 API 先經共用機制檢查權限與分部範圍。"
     "各子系統之 Repository 皆經 Spring Data JPA 存取 PostgreSQL，主檔與權限之快取、Refresh Token 則存於 Redis。');")
assert t.count(a) == 1
p.write_text(t.replace(a, b), encoding='utf-8'); print('docC.js 1')
