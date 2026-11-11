# 整編腳本（本次實際使用，2026-11-04～11-09）

由生成式 AI（Claude Code）於本次整編撰寫並執行之腳本，供查核 Word 產生、圖形渲染與一致性檢核之方法。腳本內之絕對路徑為製作當時之本機路徑，移轉時需調整。

| 檔案                                 | 用途                                                                                                                                               |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| lib.js                               | 以 docx 套件產生 Word：標題樣式、題注（STYLEREF＋SEQ＋書籤）、REF 交互參照、三線表（split 選項允許短表跨頁）、目錄／圖目錄／表目錄欄位、直橫向分節 |
| common.js                            | 跨文件共用資料（FR、UC、BX、NFR、詞彙），A、B、D 由此單一來源產生                                                                                  |
| tc.js                                | 測試案例設計 TC-01～TC-20（G 文件附錄 C 之來源）                                                                                                   |
| docA.js～docD.js、docG.js            | 五份文件之內容                                                                                                                                     |
| build_all.js                         | 統一編號後建置各文件，並輸出圖表標籤登錄 labels.json                                                                                               |
| postprocess.py                       | 將多層次編號連結至標題樣式                                                                                                                         |
| word_update.applescript、finalize.sh | 以 Microsoft Word 更新目錄與欄位並匯出 PDF                                                                                                         |
| render.sh                            | PlantUML 渲染（PNG、SVG）                                                                                                                          |
| check_consistency.py                 | 一致性檢核 C1～C9（C9：循序圖方法屬於接收端類別；機密不輸出其值）                                                                                  |
| c7_context.py                        | 產生 C7 用語上下文檢視紀錄（每個需判讀用語前後 25 字）                                                                                             |
| gen_ucd.py                           | 依 B 文件總覽使用案例圖之角色與關係，產生 33 張各使用案例圖（B12～B44）                                                                            |
| contact.py                           | 將 PDF 轉為縮圖供逐頁檢視                                                                                                                          |

執行方式（於腳本所在之 build 目錄）：`NODE_PATH=<docx 套件所在 node_modules> node build_all.js <輸出目錄> A,B,C,D,G`，再以 `finalize.sh <文件名稱>` 更新欄位並匯出 PDF。

統一 WBS 與 G 文件 v2.0 之內容來源（wbs.py、ai.py、export.py、gantt2.py）位於 06\_專案時程甘特圖/產生腳本；export.py 產生 docA.js、docG.js 讀取之 wbs.json。
