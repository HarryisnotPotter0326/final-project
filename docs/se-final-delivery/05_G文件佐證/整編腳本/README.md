# 整編腳本（本次實際使用，2026-11-04～11-09）

由生成式 AI（Claude Code）於本次整編撰寫並執行之腳本，供查核 Word 產生、圖形渲染與一致性檢核之方法。腳本內之絕對路徑為製作當時之本機路徑，移轉時需調整。

| 檔案                                          | 用途                                                                                                                                                                                                         |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| lib.js                                        | 以 docx 套件產生 Word：標題樣式、題注（STYLEREF＋SEQ＋書籤）、REF 交互參照、三線表（split 選項允許短表跨頁）、程式碼節錄（題注「程式 章-序」）與引用框、目錄及依題注種類產生之圖目錄／表目錄欄位、直橫向分節 |
| common.js                                     | 跨文件共用資料（FR、UC、BX、NFR、詞彙），A、B、D 由此單一來源產生                                                                                                                                            |
| tc.js                                         | 測試案例設計 TC-01～TC-20（05_G文件佐證/測試設計之來源；舊版 G 文件 v2.0 附錄亦由此產生）                                                                                                                    |
| docA.js～docD.js、docG.js                     | 五份文件之內容；docG.js 讀取 g_content.txt（組員修正版內容）                                                                                                                                                 |
| g_extract.py、g_content.txt                   | 將組員修正版 G 文件 PDF（pdftohtml -xml）轉為標記檔；g_content.txt 為核對後之內容來源                                                                                                                        |
| g_fix_code.py、g_add_sections.py              | G 文件程式碼節錄改為原始碼指定行號之逐字內容；補充第 2.1.6～2.1.9 節與用語更正（2026-11-13）                                                                                                                 |
| finalize_stage.sh、doctext.py、secret_scan.py | 以 Word 更新欄位並匯出至暫存資料夾（確認後再複製）、取出 docx 文字供比對、以設定檔實際值掃描交付資料夾（不輸出其值）                                                                                         |
| ucnarr.js                                     | 2026-11-15：B UC-01～UC-05 敘述式內容（主要／替代／例外流程、輔助說明、系統畫面、資料元素）                                                                                                                  |
| apply_uc_narrative.py                         | 2026-11-15：docB.js 改用 ucnarr.js、D 第 3 章引用、B10／B11／B50／B51／B52 訊息編號對應新主要流程                                                                                                            |
| gen_usecase_swimlane.py                       | 2026-11-17：產生 B01 使用案例圖總覽與 B04 泳道圖（SVG），及 UC-01～UC-05 使用案例圖之 PlantUML 原始碼                                                                                                        |
| patch_req.py                                  | 2026-11-18：依組員修正意見修改 docA.js、docB.js、docD.js                                                                                                                                                     |
| patch_req2.py                                 | 2026-11-18：修正 A～D 交叉檢核發現之 8 項問題（docA～docD、common.js、gen_usecase_swimlane.py）                                                                                                              |
| update_records14.py                           | 2026-11-18：第二輪修正後之交付索引、修訂清單與待確認事項更新                                                                                                                                                 |
| update_records13.py                           | 2026-11-18：組員修正意見處理後之交付索引、對照索引、修訂清單與待確認事項更新                                                                                                                                 |
| update_records12.py                           | 2026-11-17：換新版使用案例圖與泳道圖後之交付索引、截圖說明與修訂清單更新                                                                                                                                     |
| update_records11.py                           | 2026-11-17：移除 B 第 3.1.2 節各使用案例圖後之交付索引、截圖說明與修訂清單更新                                                                                                                               |
| update_records10.py                           | 2026-11-16：D 第 5 章（設計層次與設計模式）之交付索引、修訂清單與待確認事項更新                                                                                                                              |
| update_records9.py                            | 2026-11-15：本輪交付索引、修訂清單、待確認事項與截圖說明之更新                                                                                                                                               |
| apply_reset_removal.py                        | 2026-11-15：A～D 移除密碼重設敘述、PlantUML 標籤調整、G 第 2.1.6～2.1.9 節補情境示例 Prompt 與 AI 回覆                                                                                                       |
| docG\_舊版v2.js                               | 舊版 G 文件 v2.0 之內容（已不建置，保留供查核）                                                                                                                                                              |
| build_all.js                                  | 統一編號後建置各文件，並輸出圖表標籤登錄 labels.json                                                                                                                                                         |
| postprocess.py                                | 將多層次編號連結至標題樣式                                                                                                                                                                                   |
| word_update.applescript、finalize.sh          | 以 Microsoft Word 更新目錄與欄位並匯出 PDF                                                                                                                                                                   |
| render.sh                                     | PlantUML 渲染（PNG、SVG）                                                                                                                                                                                    |
| check_consistency.py                          | 一致性檢核 C1～C9（C9：循序圖方法屬於接收端類別；機密不輸出其值）                                                                                                                                            |
| c7_context.py                                 | 產生 C7 用語上下文檢視紀錄（每個需判讀用語前後 25 字）                                                                                                                                                       |
| gen_ucd.py                                    | 依 B 文件總覽使用案例圖之角色與關係，產生 33 張各使用案例圖（B12～B44）                                                                                                                                      |
| contact.py                                    | 將 PDF 轉為縮圖供逐頁檢視                                                                                                                                                                                    |

執行方式（於腳本所在之 build 目錄）：`NODE_PATH=<docx 套件所在 node_modules> node build_all.js <輸出目錄> A,B,C,D,G`，再以 `finalize.sh <文件名稱>` 更新欄位並匯出 PDF。

統一 WBS 與舊版 G 文件 v2.0 之內容來源（wbs.py、ai.py、export.py、gantt2.py）位於 06\_專案時程甘特圖/產生腳本；export.py 產生 docA.js（及舊版 docG\_舊版v2.js）讀取之 wbs.json。
