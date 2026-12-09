# 整編腳本（本次實際使用，2026-11-04～11-09）

由生成式 AI（Claude Code）於本次整編撰寫並執行之腳本，供查核 Word 產生、圖形渲染與一致性檢核之方法。腳本內之絕對路徑為製作當時之本機路徑，移轉時需調整。

| 檔案                                          | 用途                                                                                                                                                                                                                         |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| lib.js                                        | 以 docx 套件產生 Word：標題樣式、題注（STYLEREF＋SEQ＋書籤）、REF 交互參照、三線表（split 選項允許短表跨頁）、程式碼節錄（題注「程式 章-序」）與引用框、目錄及依題注種類產生之圖目錄／表目錄欄位、直橫向分節                 |
| common.js                                     | 跨文件共用資料（FR、UC、BX、NFR、詞彙），A、B、D 由此單一來源產生                                                                                                                                                            |
| tc.js                                         | 測試案例設計 TC-01～TC-20（05_G文件佐證/測試設計之來源；舊版 G 文件 v2.0 附錄亦由此產生）                                                                                                                                    |
| docA.js～docD.js、docG.js                     | 五份文件之內容；docG.js 讀取 g_content.txt（組員修正版內容）                                                                                                                                                                 |
| g_extract.py、g_content.txt                   | 將組員修正版 G 文件 PDF（pdftohtml -xml）轉為標記檔；g_content.txt 為核對後之內容來源                                                                                                                                        |
| g_fix_code.py、g_add_sections.py              | G 文件程式碼節錄改為原始碼指定行號之逐字內容；補充第 2.1.6～2.1.9 節與用語更正（2026-11-13）                                                                                                                                 |
| finalize_stage.sh、doctext.py、secret_scan.py | 以 Word 更新欄位並匯出至暫存資料夾（確認後再複製）、取出 docx 文字供比對、以設定檔實際值掃描交付資料夾（不輸出其值）                                                                                                         |
| ucnarr.js                                     | 2026-11-15：B UC-01～UC-05 敘述式內容（主要／替代／例外流程、輔助說明、系統畫面、資料元素）                                                                                                                                  |
| apply_uc_narrative.py                         | 2026-11-15：docB.js 改用 ucnarr.js、D 第 3 章引用、B10／B11／B50／B51／B52 訊息編號對應新主要流程                                                                                                                            |
| gen_usecase_swimlane.py                       | 2026-11-17：產生 B01 使用案例圖總覽與 B04 泳道圖（SVG），及 UC-01～UC-05 使用案例圖之 PlantUML 原始碼；2026-11-18 起使用案例圖依 7 個功能模組分組，泳道圖各活動標示使用案例編號並納入全部 18 個使用案例（含階段 0 系統設定） |
| gen_e2e_flow.py                               | 將 F 第 3.2～3.4 節的橫向文字流程另存為 SVG（F01～F03）。文件內採可編輯文字，獨立預覽用的 SVG 可用 `rsvg-convert -z 3` 轉為 PNG。                                                                                            |
| e2e-scenarios.js                              | E 第 1.3.4 節及 F 第 3 章共用的端對端情境、步驟、預期結果及既有證據。                                                                                                                                                        |
| patch_req.py                                  | 2026-11-18：依組員修正意見修改 docA.js、docB.js、docD.js                                                                                                                                                                     |
| patch_final.py                                | 2026-11-18：刪除 A～D 之附錄與 A 第 4 章、D 第 5 章改為設計方法、泳道圖區分業務規則與註記                                                                                                                                    |
| update_records23.py                           | 2026-11-18：最終修改後之交付索引、對照索引與修訂清單更新                                                                                                                                                                     |
| update_records22.py                           | 2026-11-18：泳道圖納入全部使用案例後之交付索引與修訂清單更新                                                                                                                                                                 |
| update_records21.py                           | 2026-11-18：泳道圖加上使用案例編號、D 同步使用者於 Word 之修改後之交付索引與修訂清單更新                                                                                                                                     |
| ucmore.js                                     | 2026-11-18：UC-06～UC-18 之使用案例敘述、資料元素（B）與情境表、細部循序圖、責任指派（D）                                                                                                                                    |
| gen_ssd_more.py                               | 2026-11-18：產生 UC-06～UC-18 之系統循序圖 B72～B84                                                                                                                                                                          |
| update_records20.py                           | 2026-11-18：使用案例擴充為 18 個後之交付索引（含重產圖號對照表）、對照索引、修訂清單與截圖說明更新                                                                                                                           |
| bce_convert.py                                | 2026-11-18：細部循序圖之參與者改為 boundary／control 並插入 entity 訊息之轉換函式；各圖修改後之內容以 03_PlantUML/src 為準                                                                                                   |
| update_records19.py                           | 2026-11-18：細部循序圖 BCE 標示後之交付索引、對照索引、修訂清單更新                                                                                                                                                          |
| patch_ucmod.py                                | 2026-11-18：使用案例圖總覽與 UC-01～UC-05 使用案例圖改為依 7 個功能模組分組（gen_usecase_swimlane.py）                                                                                                                       |
| update_records18.py                           | 2026-11-18：使用案例圖依模組分組後之交付索引、修訂清單更新                                                                                                                                                                   |
| patch_gloss.py                                | 2026-11-18：刪除 B 第 1.4 節詞彙表與第 1.5 節識別碼規則並修正引用處（docA.js、docB.js）                                                                                                                                      |
| update_records17.py                           | 2026-11-18：刪除 B 詞彙表與識別碼規則後之交付索引、對照索引、修訂清單更新                                                                                                                                                    |
| patch_c07.py                                  | 2026-11-18：C 圖 2-2 改依 7 個功能模組切割後，修改 docC.js 第 2.1 節說明                                                                                                                                                     |
| update_records16.py                           | 2026-11-18：C 圖 2-2 修正後之交付索引、修訂清單更新                                                                                                                                                                          |
| patch_swim3.py                                | 2026-11-18：泳道圖階段 4 改為「繳費追蹤與通知」後，修改 docB.js 第 3.3 節說明                                                                                                                                                |
| update_records15.py                           | 2026-11-18：泳道圖階段 4 調整後之交付索引、修訂清單更新                                                                                                                                                                      |
| patch_req2.py                                 | 2026-11-18：修正 A～D 交叉檢核發現之 8 項問題（docA～docD、common.js、gen_usecase_swimlane.py）                                                                                                                              |
| update_records14.py                           | 2026-11-18：第二輪修正後之交付索引、修訂清單與待確認事項更新                                                                                                                                                                 |
| update_records13.py                           | 2026-11-18：組員修正意見處理後之交付索引、對照索引、修訂清單與待確認事項更新                                                                                                                                                 |
| update_records12.py                           | 2026-11-17：換新版使用案例圖與泳道圖後之交付索引、截圖說明與修訂清單更新                                                                                                                                                     |
| update_records11.py                           | 2026-11-17：移除 B 第 3.1.2 節各使用案例圖後之交付索引、截圖說明與修訂清單更新                                                                                                                                               |
| update_records10.py                           | 2026-11-16：D 第 5 章（設計層次與設計模式）之交付索引、修訂清單與待確認事項更新                                                                                                                                              |
| update_records9.py                            | 2026-11-15：本輪交付索引、修訂清單、待確認事項與截圖說明之更新                                                                                                                                                               |
| apply_reset_removal.py                        | 2026-11-15：A～D 移除密碼重設敘述、PlantUML 標籤調整、G 第 2.1.6～2.1.9 節補情境示例 Prompt 與 AI 回覆                                                                                                                       |
| docG\_舊版v2.js                               | 舊版 G 文件 v2.0 之內容（已不建置，保留供查核）                                                                                                                                                                              |
| build_all.js                                  | 統一編號後建置各文件，並輸出圖表標籤登錄 labels.json                                                                                                                                                                         |
| postprocess.py                                | 將多層次編號連結至標題樣式                                                                                                                                                                                                   |
| word_update.applescript、finalize.sh          | 以 Microsoft Word 更新目錄與欄位並匯出 PDF                                                                                                                                                                                   |
| render.sh                                     | PlantUML 渲染（PNG、SVG）                                                                                                                                                                                                    |
| check_consistency.py                          | 一致性檢核 C1～C9（C9：循序圖方法屬於接收端類別，2026-11-18 起可辨識 boundary／control／entity 與 Lombok 產生之 getter／setter；機密不輸出其值）                                                                             |
| c7_context.py                                 | 產生 C7 用語上下文檢視紀錄（每個需判讀用語前後 25 字）                                                                                                                                                                       |
| gen_ucd.py                                    | 依 B 文件總覽使用案例圖之角色與關係，產生 33 張各使用案例圖（B12～B44）                                                                                                                                                      |
| contact.py                                    | 將 PDF 轉為縮圖供逐頁檢視                                                                                                                                                                                                    |

執行方式（於腳本所在之 build 目錄）：`NODE_PATH=<docx 套件所在 node_modules> node build_all.js <輸出目錄> A,B,C,D,G`，再以 `finalize.sh <文件名稱>` 更新欄位並匯出 PDF。

統一 WBS 與舊版 G 文件 v2.0 之內容來源（wbs.py、ai.py、export.py、gantt2.py）位於 06\_專案時程甘特圖/產生腳本；export.py 產生 docA.js（及舊版 docG\_舊版v2.js）讀取之 wbs.json。

## E、F 文件（2026-12-07，Windows）

E 測試計畫與 F 專案測試報告沿用 lib.js 與 A～D 相同之版面。本機為 Windows、沒有 Python，因此後處理改用 Node 版，Word 更新欄位與匯出 PDF 改用 PowerShell 呼叫 Word（COM）。

| 檔案                | 用途                                                                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| docE.js             | E 測試計畫之內容（測試目的、範圍、方法、執行原則、進入與完成準則、環境）；業務規則與缺陷嚴重度移至 F 文件                                                                      |
| docF.js             | F 專案測試報告之內容；大型表格直接解析 docs/quality/test-results/測試結果彙整.md、驗收測試矩陣.md 與 重跑結果-2026-12-08.md；第 4 章數字讀 raw/load/rerun-summary.json，不轉抄 |
| fcases.js           | F 第 1.1 節功能測試個案（TC_m.0-n）之程序、輸入與截圖；預期與結果由 docF.js 自驗收測試矩陣讀取，90 個情境列各對應一個步驟                                                      |
| build_ef.js         | 建置 E、F 之 .raw.docx（先編號、後輸出）                                                                                                                                       |
| postprocess.js      | postprocess.py 之 Node 版（標題樣式連結多層次編號）                                                                                                                            |
| word_update_win.ps1 | 以另一個隱藏之 Word 執行個體更新目錄與欄位、存檔並匯出 PDF（對應 word_update.applescript；不影響其他已開啟之文件）                                                             |
| gen_load_chart.mjs  | F 圖 5-1：讀取 raw/load/t17-rep*-vus*.json 之 p95，以本機 Playwright 繪製 PNG（docs/quality/test-results/charts/）                                                             |

執行方式（需 docx、jszip 套件；本次安裝於工作階段暫存資料夾，未加入專案依賴）：

```bash
NODE_PATH=<node_modules> node build_ef.js <輸出目錄> E,F
NODE_PATH=<node_modules> node postprocess.js <輸出目錄>/E-測試計畫.raw.docx <輸出目錄>/E-測試計畫.docx
powershell -NoProfile -ExecutionPolicy Bypass -File word_update_win.ps1 <輸出目錄>/E-測試計畫.docx <輸出目錄>/E-測試計畫.pdf
```
