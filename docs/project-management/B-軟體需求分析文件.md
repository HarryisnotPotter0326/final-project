# 國立中央大學　資訊管理所

## 115 學年度資訊系統專案設計

# 軟體需求分析文件

### Software Requirements Specification

| 項目 | 內容 |
| --- | --- |
| 題　　目 | 中央補習班內部管理系統 |
| 指導教授 | 許智誠 教授 |
| 組　　長 | 羅傳勛 115423029 |
| 組　　員 | 洪緯承 115423030 |
|  | 陳薇珊 115423017 |
|  | 鄭宇涵 115423028 |
| 日　　期 | 中華民國 115 年 10 月 12 日 |

---

## 目錄

- [壹、系統整體概述](#壹系統整體概述)
  - [一、系統定位](#一系統定位)
  - [二、使用者類型](#二使用者類型)
  - [三、系統邊界](#三系統邊界)
    - （一）系統內部邊界
    - （二）系統外部邊界
- [貳、需求規格](#貳需求規格)
  - [一、功能需求分析](#一功能需求分析)
    - （一）Epic 1：帳號與權限模組
    - （二）Epic 2：主檔維護模組
    - （三）Epic 3：老師管理模組
    - （四）Epic 4：學生與繳費模組
    - （五）Epic 5：課程管理模組
    - （六）Epic 6：通知與警訊模組
    - （七）Epic 7：首頁與系統設定模組
  - [二、功能清單](#二功能清單)
  - [三、功能清單說明](#三功能清單說明)
- [參、系統分析](#參系統分析)
  - [一、使用案例圖](#一使用案例圖)
  - [二、核心 Use Case 規格說明](#二核心-use-case-規格說明)
    - （一）開立繳費單
    - （二）新增課程（排課額度檢查）
  - [三、泳道圖](#三泳道圖)
  - [四、實體關聯圖](#四實體關聯圖)
  - [五、類別圖](#五類別圖)
  - [六、循序圖](#六循序圖)
    - （一）開立繳費單
    - （二）新增課程（排課額度檢查）

---

# 壹、系統整體概述

本章旨在**界定「中央補習班內部管理系統」的定位、使用者構成與系統邊界**。內容不涉及專案目標、利害關係人分析或作業背景（見《軟體專案管理規劃文件》），而專注於系統本身涵蓋的範圍、提供的服務種類，以及與外部環境的分界，作為後續功能需求、流程設計與資料規格的基礎。

## 一、系統定位

「中央補習班內部管理系統」屬於**連鎖補習班總部與各分部的內部行政作業系統**，負責支援行政人員進行學生與老師資料維護、課表模板排課、點名與拆課、學費試算與繳費單開立、家長與分部繳費通知、教師時薪試算與學年轉換等作業。系統以「學生 + 科目 + 授課方式」的課程額度為核心，串起繳費與上課兩條資料流，確保**未繳費不能排課、繳費與點名後時數即時同步**。

本系統**只供補習班內部人員登入使用**，不提供學生或家長自行登入的介面；所有帳號由總部建立，並依角色與所屬分部決定可用功能與可見資料範圍。

## 二、使用者類型

本系統的使用者依其操作與權限，可分為以下三類：

1. **總部管理者**：所屬分部為「總部」的帳號，預設角色為「系統管理員」，可使用全部頁面。負責建立所有使用者帳號（新增助理）並在使用者忘記密碼時重設、維護分部組織與學費工作底稿、加薪規則，並**獨有學年轉換設定與執行權限**。透過分部階層，可存取所有下層分部的資料。
2. **分部行政人員與助理**：由總部建立帳號並指定角色與所屬分部，只能存取其可管理分部範圍內的資料。負責日常的學生與老師資料維護、課表模板排課、點名與拆課、開立繳費單、列印繳費單與收據，以及發送家長與分部繳費通知。可使用的頁面依資料庫 `frontend_route_access_rule` 對該角色與分部的設定開放。
3. **系統（排程）**：不需人員操作的背景程序，包括每日自動開立續費繳費單，以及到達設定時間時自動執行學年轉換。

教師、學生與家長**不直接登入系統**，為系統管理的資料主體。

## 三、系統邊界

本節界定「系統內部負責的功能」與「系統外部、不處理的範圍」，避免與金流、薪資發放或其他資訊平台產生責任混淆。

### （一）系統內部邊界

系統內部負責之範圍包含：

1. **帳號與權限**：總部建立帳號、登入與 Token 驗證、角色權限、分部資料範圍隔離與操作紀錄。
2. **主檔維護**：分部、學校、科目、年級、學生、老師、助理等資料的查詢、新增、檢視、修改與刪除。
3. **課表與排課**：課表模板、模板內容（學生課程與老師值班）、由模板批次建立課程、課程行事曆、排課額度檢查、點名與拆課。
4. **學費與繳費**：學費工作底稿版本與單價、學費試算、繳費單開立與版本快照、匯入歷史繳費單、列印繳費單與收據 Excel。
5. **課程額度**：依繳費與點名計算每位學生在各科目與授課方式下的已購、已消耗與剩餘時數，並保留流水帳。
6. **系統內通知**：產生家長繳費通知文字、標記已通知，以及將繳費資訊投遞至分部收件匣。
7. **教師時薪試算與學年轉換**：依基本費與加薪規則試算單堂時薪；依年級排序批次升級學生年級。

### （二）系統外部邊界

本系統不處理且不負責的範圍包含：

1. **實際收付款與金流**：系統只記錄繳費單與繳費狀態，不串接金流閘道、銀行或自動對帳。
2. **對家長的訊息傳送**：家長通知文字由系統產生，實際傳送（如 LINE、電話）由行政人員在系統外完成；系統不串接簡訊、Email 或 App 推播。
3. **教師薪資發放**：單堂時薪試算僅供參考，不代表歷史結薪，也不處理實際薪資發放。
4. **學生或家長自助服務**：不提供學生、家長登入查詢課表或繳費資訊的介面。
5. **外部教務或政府系統整合**：不與外部教務平台或其他第三方系統交換資料。

---

# 貳、需求規格

## 一、功能需求分析

本節將系統功能需求依系統實際的側邊選單與業務領域整理為 7 個 Epic，並以 User Story 描述各角色在系統中可執行的行為與系統回應，作為後續系統設計與實作的依據。各 Epic 與《軟體專案管理規劃文件》功能清單的分類一一對應。

### （一）Epic 1：帳號與權限模組

本 Epic 支援系統的帳號建立、登入驗證、角色權限與分部資料範圍控管，確保每位使用者只能使用被授權的功能、只能看到可管理分部的資料。

- **User Story 1.1：登入與登出。**
  **As a** 總部管理者／分部行政人員。
  **I want to** 以帳號密碼登入系統，並在使用完畢後登出。
  **So that** 我可以安全地使用系統，且登入狀態在 Token 到期時能自動延續。
- **User Story 1.2：帳號建立與密碼重設。**
  **As a** 總部管理者。
  **I want to** 在「助理管理」新增帳號並指定角色與所屬分部，並在使用者忘記密碼時替他重設。
  **So that** 系統不需開放自行註冊，所有帳號都由總部集中控管。
- **User Story 1.3：頁面存取控管。**
  **As a** 系統。
  **I want to** 依使用者目前的角色與分部載入可用的選單與頁面。
  **So that** 使用者只會看到被開放的功能，學年轉換頁也只有總部能進入。
- **User Story 1.4：API 權限與分部範圍。**
  **As a** 系統。
  **I want to** 在每支 API 執行前檢查功能權限，並將查詢限制在使用者可管理的分部內。
  **So that** 即使繞過前端畫面，也無法存取未授權的功能或其他分部的資料。

### （二）Epic 2：主檔維護模組

本 Epic 支援分部、學校、科目、年級與學費工作底稿等基礎資料的維護，提供排課與計費所需的基礎資料。

- **User Story 2.1：分部管理。**
  **As a** 總部管理者。
  **I want to** 新增、檢視、修改與刪除分部資料。
  **So that** 系統能正確區分各分部的學生、課程與繳費資料。
- **User Story 2.2：學校、科目與年級管理。**
  **As a** 行政人員。
  **I want to** 維護學生就讀學校、授課科目與年級（含年級排序）。
  **So that** 建立學生、課程與繳費單時有正確的選項，學年轉換也能依年級排序升級。
- **User Story 2.3：學費工作底稿。**
  **As a** 總部管理者。
  **I want to** 建立學費版本並設定生效日期，再於內容頁維護各年級、授課方式與教師等級的學費單價。
  **So that** 開立繳費單時系統能依學生適用的版本自動試算學費。

### （三）Epic 3：老師管理模組

本 Epic 支援老師資料、加薪規則與單堂時薪試算。

- **User Story 3.1：老師管理。**
  **As a** 行政人員。
  **I want to** 新增、檢視、修改與刪除老師資料（含正職／兼職、教師等級、身分證字號、銀行帳戶）。
  **So that** 排課與時薪試算時能取得正確的老師資訊。
- **User Story 3.2：加薪規則。**
  **As a** 總部管理者。
  **I want to** 依老師、教師等級、科目、學生或正職／兼職設定加薪金額。
  **So that** 時薪試算能套用符合條件的加薪。
- **User Story 3.3：單堂時薪試算。**
  **As a** 行政人員。
  **I want to** 選擇老師、科目與課程類別（一對二時可選第二位學生）試算一堂課的時薪。
  **So that** 我能看到基本費、適用加薪與合計。

### （四）Epic 4：學生與繳費模組

本 Epic 支援學生資料、學生課表與繳費單的完整作業。

- **User Story 4.1：學生管理。**
  **As a** 行政人員。
  **I want to** 新增、檢視、修改與刪除學生，設定學校、年級、所屬分部與聯絡人。
  **So that** 學生資料能作為排課與開立繳費單的基礎；新生會自動帶入目前生效的學費版本。
- **User Story 4.2：學生課表。**
  **As a** 行政人員。
  **I want to** 以行事曆檢視單一學生的課程，並為他新增、修改或刪除課程。
  **So that** 我能直接從學生角度安排課程。
- **User Story 4.3：開立繳費單與學費試算。**
  **As a** 行政人員。
  **I want to** 為學生開立繳費單，每列明細選定科目、授課方式、週堂數與教師等級後由系統自動試算學費，另可填補充費。
  **So that** 繳費金額由系統統一計算，並同步增加學生的已購時數。
- **User Story 4.4：匯入歷史繳費單。**
  **As a** 行政人員。
  **I want to** 選擇學生過去的繳費單版本作為範本建立新繳費單。
  **So that** 續費時不需重新輸入相同的明細。
- **User Story 4.5：列印繳費單與收據。**
  **As a** 行政人員。
  **I want to** 勾選多筆繳費單，批次產生繳費單與收據 Excel 檔。
  **So that** 我能一次列印多位學生的單據。

### （五）Epic 5：課程管理模組

本 Epic 支援以課表模板規劃每週課程、批次產生實際課程，以及排課、點名與拆課。

- **User Story 5.1：課表模板。**
  **As a** 行政人員。
  **I want to** 為分部建立課表模板並設定適用期間。
  **So that** 每週固定的課程只需規劃一次；同一分部的模板期間不可重疊。
- **User Story 5.2：模板內容設定。**
  **As a** 行政人員。
  **I want to** 在模板預覽頁安排學生課程（星期、時段、科目、授課方式、老師、學生）與老師值班時段。
  **So that** 模板能完整描述每週的課程安排。
- **User Story 5.3：複製模板。**
  **As a** 行政人員。
  **I want to** 選擇既有模板複製並編輯。
  **So that** 新學期能沿用舊模板快速調整。
- **User Story 5.4：由模板建立課程。**
  **As a** 行政人員。
  **I want to** 預覽各週的建立狀態，勾選週次後批次產生實際課程與值班。
  **So that** 我不需逐堂手動建立課程，已建立的週次也不會重複產生。
- **User Story 5.5：課表提醒。**
  **As a** 行政人員。
  **I want to** 在課表模板頁看到模板相關的提醒訊息。
  **So that** 我能及早發現需要處理的模板狀況。
- **User Story 5.6：課程查詢與行事曆。**
  **As a** 行政人員。
  **I want to** 以 Excel 樣式行事曆檢視課程與老師值班，並新增、修改、刪除課程。
  **So that** 我能掌握並調整每日課程。
- **User Story 5.7：排課額度檢查。**
  **As a** 系統。
  **I want to** 在新增或修改課程時，依學生在該科目與授課方式下「已購時數 − 已消耗時數 − 已預約時數」判斷，不足則拒絕排課。
  **So that** 未繳費或超出額度的學生無法被排課。
- **User Story 5.8：課程點名。**
  **As a** 行政人員。
  **I want to** 在課程視窗為學生與老師點名，記錄出席狀況與時數。
  **So that** 學生的已消耗時數能即時更新；點名時數不可超過課程長度，同一人不可重複點名。
- **User Story 5.9：拆課。**
  **As a** 行政人員。
  **I want to** 將一堂課拆成多堂。
  **So that** 課程能依實際情況調整；已登錄點名時數的課程則不可拆課。

### （六）Epic 6：通知與警訊模組

本 Epic 支援繳費狀況追蹤，以及家長與分部的繳費通知。

- **User Story 6.1：繳費狀況查詢（繳費儀表板）。**
  **As a** 行政人員。
  **I want to** 依尚未繳費、即將到期、已到期、已繳費分類檢視可管理分部內的繳費單，並批次列印繳費單與收據。
  **So that** 我能掌握需要追蹤的繳費單。
- **User Story 6.2：家長通知。**
  **As a** 行政人員。
  **I want to** 取得系統產生的家長繳費通知文字並複製，傳送後標記已通知。
  **So that** 我能清楚知道哪些家長已被通知。
- **User Story 6.3：通知分部。**
  **As a** 行政人員。
  **I want to** 將繳費資訊投遞給學生所屬分部，並查看投遞紀錄或重新投遞。
  **So that** 相關分部能即時得知繳費狀況。
- **User Story 6.4：分部繳費通知收件匣。**
  **As a** 分部行政人員。
  **I want to** 在收件匣檢視收到的繳費通知與操作者姓名。
  **So that** 我能得知其他分部轉來的繳費資訊。

### （七）Epic 7：首頁與系統設定模組

本 Epic 支援首頁營運統計、學年轉換與系統自動排程。

- **User Story 7.1：首頁營運統計。**
  **As a** 總部管理者／分部行政人員。
  **I want to** 在首頁看到本月學生數、本月收益、近 12 個月趨勢與分部待辦統計。
  **So that** 我能快速掌握營運狀況。
- **User Story 7.2：學年轉換設定。**
  **As a** 總部管理者。
  **I want to** 預覽升級規則與影響人數，設定每年自動執行的月、日、時間，或手動立即執行。
  **So that** 學生年級能在每學年一次性升級，且每年度只會成功執行一次。
- **User Story 7.3：自動開立續費繳費單。**
  **As a** 系統。
  **I want to** 每日 22:00 找出課程餘額低於門檻的學生並自動開立繳費單（由主檔參數 `AUTO_ADD_BILL` 控制是否啟用）。
  **So that** 行政人員不會遺漏需要續費的學生。
- **User Story 7.4：學年轉換自動執行。**
  **As a** 系統。
  **I want to** 每分鐘檢查是否到達總部設定的轉換時間，到期則自動執行。
  **So that** 學年轉換不必依賴人員記得手動操作。

## 二、功能清單

| 模組編號 | 模組名稱 | 功能編號 | 功能名稱 |
| --- | --- | --- | --- |
| 1.0 | 帳號與權限模組 | 1.1 | 登入與登出 |
|  |  | 1.2 | 帳號建立與密碼重設 |
|  |  | 1.3 | 頁面存取控管 |
|  |  | 1.4 | API 權限與分部範圍 |
| 2.0 | 主檔維護模組 | 2.1 | 分部管理 |
|  |  | 2.2 | 學校、科目與年級管理 |
|  |  | 2.3 | 學費工作底稿 |
| 3.0 | 老師管理模組 | 3.1 | 老師管理 |
|  |  | 3.2 | 加薪規則 |
|  |  | 3.3 | 單堂時薪試算 |
| 4.0 | 學生與繳費模組 | 4.1 | 學生管理 |
|  |  | 4.2 | 學生課表 |
|  |  | 4.3 | 開立繳費單與學費試算 |
|  |  | 4.4 | 匯入歷史繳費單 |
|  |  | 4.5 | 列印繳費單與收據 |
| 5.0 | 課程管理模組 | 5.1 | 課表模板 |
|  |  | 5.2 | 模板內容設定 |
|  |  | 5.3 | 複製模板 |
|  |  | 5.4 | 由模板建立課程 |
|  |  | 5.5 | 課表提醒 |
|  |  | 5.6 | 課程查詢與行事曆 |
|  |  | 5.7 | 排課額度檢查 |
|  |  | 5.8 | 課程點名 |
|  |  | 5.9 | 拆課 |
| 6.0 | 通知與警訊模組 | 6.1 | 繳費狀況查詢（繳費儀表板） |
|  |  | 6.2 | 家長通知 |
|  |  | 6.3 | 通知分部 |
|  |  | 6.4 | 分部繳費通知收件匣 |
| 7.0 | 首頁與系統設定模組 | 7.1 | 首頁營運統計 |
|  |  | 7.2 | 學年轉換設定 |
|  |  | 7.3 | 自動開立續費繳費單 |
|  |  | 7.4 | 學年轉換自動執行 |

> 註：退費、角色與權限管理、身份切換、操作紀錄查詢、忘記密碼 Email 驗證碼等功能，後端已有 API 但前端沒有操作畫面或入口已移除，不列入本版需求範圍，詳見《軟體專案管理規劃文件》功能清單第（十）項。

## 三、功能清單說明

### （一）1.0 模組：帳號與權限模組

帳號與權限模組**負責整個系統的進入點與授權管理，確保不同角色在登入後只能使用其職責範圍內的功能、只能看到可管理分部的資料**。系統不開放自行註冊，帳號一律由總部在「助理管理」建立，同時指定角色與所屬分部；使用者忘記密碼時也由總部重設。授權分為前端與後端兩層：前端依角色與分部載入可用選單，後端則在每支 API 檢查權限代碼與分部範圍，以後端判斷為準。

- **1.1 登入與登出**：以帳號密碼登入，取得 Access Token 與 Refresh Token；Access Token 到期時自動刷新，登出時作廢 Refresh Token。
- **1.2 帳號建立與密碼重設**：總部於「新增助理」設定姓名、帳號、密碼、角色、所屬分部與狀態；於「修改助理」重設密碼或停用帳號。
- **1.3 頁面存取控管**：「系統管理員」角色開放全部頁面；其他角色依 `frontend_route_access_rule` 的設定開放，未設定者只能看到首頁；學年轉換頁僅限總部。
- **1.4 API 權限與分部範圍**：每支業務 API 宣告所需權限代碼；持有分部資料的 API 會解析目前角色可管理的分部與其所有下層分部，並以此限制查詢。

### （二）2.0 模組：主檔維護模組

主檔維護模組**負責排課與計費所需的基礎資料**，所有主檔皆提供查詢頁與表單頁，表單頁以同一頁面切換新增、檢視、修改模式。其中學費工作底稿以生效日期區分版本，系統依學生適用的版本計算學費，因此修改單價不會影響已開立的繳費單。

- **2.1 分部管理**：維護分部名稱、狀態與備註。
- **2.2 學校、科目與年級管理**：維護學校、科目與年級；年級的排序決定學年轉換時「下一年級」為何。
- **2.3 學費工作底稿**：建立學費版本（名稱、生效日期），並於內容頁依「年級 + 授課方式 + 教師等級」維護學費單價。

### （三）3.0 模組：老師管理模組

老師管理模組**負責老師基本資料與薪資相關規則**。老師的教師等級會影響學費單價與時薪；加薪規則可針對特定老師、學生、教師等級、科目或正職／兼職設定。時薪試算結果只供參考，不寫回資料庫。

- **3.1 老師管理**：維護老師的正職／兼職、教師等級、身分證字號（不可重複）、銀行帳戶、聯絡方式、到職日與餐費等資料。
- **3.2 加薪規則**：依條件設定加薪金額。
- **3.3 單堂時薪試算**：依老師、科目、課程類別與學生計算基本費、適用加薪與合計。

### （四）4.0 模組：學生與繳費模組

學生與繳費模組**是補習班收費的核心**。開立繳費單時，系統依學生適用的學費版本與年級為每列明細試算學費，總額為「各列學費 + 補充費 + 代收款 − 訂金 − 額外折扣」；儲存時同時建立版本快照，並在同一交易內增加學生在該科目與授課方式下的已購時數、寫入流水帳。修改與刪除繳費單時也會同步回沖。

- **4.1 學生管理**：維護學生姓名、生日、學校、年級、所屬分部、電話、地址與聯絡人；新生自動帶入目前生效的學費版本。
- **4.2 學生課表**：以行事曆檢視單一學生課程，並新增、修改、刪除課程。
- **4.3 開立繳費單與學費試算**：每列明細選定科目、授課方式、週堂數、教師等級後自動試算學費；可修改、刪除繳費單。
- **4.4 匯入歷史繳費單**：選擇學生過去的繳費單版本作為範本建立新單。
- **4.5 列印繳費單與收據**：勾選多筆繳費單，批次產生繳費單與收據 Excel。

### （五）5.0 模組：課程管理模組

課程管理模組**負責從模板規劃到實際上課的完整流程**。課表模板描述每週固定的課程與值班，再依週次批次產生實際課程。新增或修改課程時，系統會先鎖定相關學生資料，再檢查學生在該科目與授課方式下的可排時數，不足即拒絕，避免多人同時排課造成超額。點名後系統會更新學生的已消耗時數。

- **5.1 課表模板**：建立模板並設定所屬分部與期間，同一分部的模板期間不可重疊。
- **5.2 模板內容設定**：安排學生課程（星期、時段、科目、授課方式、老師、學生）與老師值班時段。
- **5.3 複製模板**：選擇既有模板複製並編輯。
- **5.4 由模板建立課程**：預覽各週建立狀態，勾選週次後批次產生課程與值班，已建立者不重複產生。
- **5.5 課表提醒**：於模板頁顯示提醒訊息。
- **5.6 課程查詢與行事曆**：以 Excel 樣式行事曆檢視課程與老師值班，並新增、修改、刪除課程。
- **5.7 排課額度檢查**：可排時數 = 已購時數 − 已消耗時數 − 已預約未點名時數，不足時拒絕並顯示可排與所需時數。
- **5.8 課程點名**：記錄學生與老師的出席狀況與時數；時數不可超過課程長度、同一人不可重複點名；點名後同步課程餘額。
- **5.9 拆課**：將一堂課拆成多堂；已登錄點名時數的課程不可拆課。

### （六）6.0 模組：通知與警訊模組

通知與警訊模組**負責繳費狀況追蹤與系統內通知**。系統不串接簡訊或推播：家長通知由系統產生文字、由行政人員複製傳送後標記已通知；分部通知則寫入資料庫，由學生所屬分部在收件匣查看。

- **6.1 繳費狀況查詢**：依尚未繳費、即將到期、已到期、已繳費分類列出可管理分部內的繳費單，並支援批次列印。
- **6.2 家長通知**：產生家長繳費通知文字並標記已通知。
- **6.3 通知分部**：投遞繳費資訊至學生所屬分部，可查看投遞紀錄與重新投遞。
- **6.4 分部繳費通知收件匣**：分部檢視收到的通知，顯示操作者姓名與可讀內容。

### （七）7.0 模組：首頁與系統設定模組

首頁與系統設定模組**負責營運統計、學年轉換與系統自動排程**。學年轉換會依年級排序將所有學生升至下一年級，影響範圍大，因此限總部執行、每年度只能成功一次，並保留執行紀錄。

- **7.1 首頁營運統計**：本月學生數、本月收益、近 12 個月學生人數與收益折線圖、分部待辦統計與常用功能。
- **7.2 學年轉換設定**：預覽升級規則與影響人數、設定自動執行時間或手動執行、查看執行紀錄。
- **7.3 自動開立續費繳費單**：每日 22:00 為課程餘額低於門檻的學生自動開單。
- **7.4 學年轉換自動執行**：每分鐘檢查，到達設定時間且本年度尚未轉換時自動執行。

---

# 參、系統分析

## 一、使用案例圖

```mermaid
flowchart LR
    HQ(("總部管理者"))
    BR(("分部行政人員<br/>／助理"))
    SYS(("系統排程"))

    subgraph M1["1.0 帳號與權限模組"]
        U11(["1.1 登入與登出"])
        U12(["1.2 帳號建立與密碼重設"])
        U13(["1.3 頁面存取控管"])
        U14(["1.4 API 權限與分部範圍"])
    end
    subgraph M2["2.0 主檔維護模組"]
        U21(["2.1 分部管理"])
        U22(["2.2 學校、科目與年級管理"])
        U23(["2.3 學費工作底稿"])
    end
    subgraph M3["3.0 老師管理模組"]
        U31(["3.1 老師管理"])
        U32(["3.2 加薪規則"])
        U33(["3.3 單堂時薪試算"])
    end
    subgraph M4["4.0 學生與繳費模組"]
        U41(["4.1 學生管理"])
        U42(["4.2 學生課表"])
        U43(["4.3 開立繳費單與學費試算"])
        U44(["4.4 匯入歷史繳費單"])
        U45(["4.5 列印繳費單與收據"])
    end
    subgraph M5["5.0 課程管理模組"]
        U51(["5.1 課表模板"])
        U52(["5.2 模板內容設定"])
        U53(["5.3 複製模板"])
        U54(["5.4 由模板建立課程"])
        U55(["5.5 課表提醒"])
        U56(["5.6 課程查詢與行事曆"])
        U57(["5.7 排課額度檢查"])
        U58(["5.8 課程點名"])
        U59(["5.9 拆課"])
    end
    subgraph M6["6.0 通知與警訊模組"]
        U61(["6.1 繳費狀況查詢"])
        U62(["6.2 家長通知"])
        U63(["6.3 通知分部"])
        U64(["6.4 分部繳費通知收件匣"])
    end
    subgraph M7["7.0 首頁與系統設定模組"]
        U71(["7.1 首頁營運統計"])
        U72(["7.2 學年轉換設定"])
        U73(["7.3 自動開立續費繳費單"])
        U74(["7.4 學年轉換自動執行"])
    end

    HQ --- U11 & U12 & U21 & U23 & U32 & U71 & U72
    BR --- U11 & U22 & U31 & U33 & U41 & U42 & U43 & U44 & U45
    BR --- U51 & U52 & U53 & U54 & U55 & U56 & U58 & U59
    BR --- U61 & U62 & U63 & U64 & U71
    SYS --- U73 & U74
    U13 -.include.-> U11
    U14 -.include.-> U11
    U56 -.include.-> U57
    U42 -.include.-> U57
    U43 -.include.-> U23
```

> 說明：總部管理者同樣可使用分部行政人員的所有功能（圖中為避免連線過多僅畫出總部專屬或主要負責的功能）；「1.3 頁面存取控管」、「1.4 API 權限與分部範圍」由系統在使用者登入後自動套用；新增或修改課程時一律包含「5.7 排課額度檢查」。

### （一）1.0 模組：帳號與權限模組

本模組**負責所有帳號的建立、登入、驗證與權限套用，是整個系統運作的基礎入口**。總部管理者建立帳號並指定角色與分部；所有使用者登入後，系統自動套用頁面存取控管與 API 權限檢查，確保後續各模組的操作都在授權範圍內進行。

### （二）2.0 模組：主檔維護模組

此模組**負責分部、學校、科目、年級與學費工作底稿等基礎資料**。分部與學費工作底稿主要由總部管理者維護，學校、科目、年級則由行政人員日常維護；學費工作底稿是開立繳費單時試算學費的來源。

### （三）3.0 模組：老師管理模組

此模組**負責老師資料、加薪規則與單堂時薪試算**。行政人員維護老師資料並試算時薪，總部管理者負責設定加薪規則。

### （四）4.0 模組：學生與繳費模組

此模組**提供學生資料、學生課表與繳費單的完整作業**，是行政人員最常使用的模組。開立繳費單時會使用學費工作底稿試算學費，並同步增加學生的課程額度；在學生課表新增課程時則會觸發排課額度檢查。

### （五）5.0 模組：課程管理模組

此模組**負責課表模板、批次建立課程、課程行事曆、點名與拆課**。新增或修改課程時一律包含排課額度檢查；點名後系統同步學生的已消耗時數。

### （六）6.0 模組：通知與警訊模組

此模組**負責繳費狀況追蹤、家長通知與分部通知**。所有通知皆為系統內處理，家長通知文字由行政人員在系統外傳送。

### （七）7.0 模組：首頁與系統設定模組

此模組**負責首頁營運統計、學年轉換與系統排程**。學年轉換設定與手動執行限總部管理者；自動開立續費繳費單與學年轉換自動執行則由系統排程觸發。

## 二、核心 Use Case 規格說明

本節挑選系統中影響核心流程的關鍵 Use Case，針對其操作流程、例外狀況與系統回應進行詳細說明。以下兩個 Use Case 分別是「收費」與「上課」兩條資料流的起點，並透過課程額度互相串連。

### （一）開立繳費單

| 項目 | 說明 |
| --- | --- |
| Use Case 名稱 | 開立繳費單 |
| 主要角色 | 分部行政人員／助理 |
| 次要角色 | 系統 |
| 關聯模組 | 學生與繳費模組、主檔維護模組（學費工作底稿）、課程管理模組（課程額度） |
| 優先順序 | 高 |

- **前置條件**
  1. 行政人員已登入，且角色具有 `BILL:CREATE` 權限。
  2. 學生已存在、已設定年級，且屬於行政人員可管理的分部。
  3. 學費工作底稿中已有適用於該學生的學費版本與單價。
- **觸發事件（Trigger）**：行政人員在學生的繳費單列表點選「新增繳費單」。
- **主要流程**
  1. 行政人員進入新增繳費單頁面，系統載入學生資料與科目、授課方式、週堂數、教師等級選單。
  2. 行政人員新增一列明細，選定科目、授課方式、週堂數與教師等級。
  3. 系統依學生適用的學費版本與年級試算該列學費並帶入。
  4. 行政人員視需要填寫補充費、代收款、訂金、額外折扣、繳費期限與備註，並送出。
  5. 系統檢查功能權限，並確認學生屬於可管理的分部。
  6. 系統決定學費版本，計算總額（各列學費 + 補充費 + 代收款 − 訂金 − 額外折扣），儲存繳費單與明細。
  7. 系統建立繳費單版本快照（第 1 版）。
  8. 系統在同一交易內重新計算學生在各科目與授課方式下的已購時數，並寫入流水帳。
  9. 系統回傳繳費單資料，頁面顯示建立成功。
- **例外流程**
  - 5a. 無 `BILL:CREATE` 權限或學生不在可管理分部：
    - 5a-1. 系統回傳 403，拒絕建立。
    - 5a-2. 流程結束。
  - 3a. 學生未設定年級：
    - 3a-1. 系統回傳 404「學生未綁定年級」，無法試算學費。
    - 3a-2. 行政人員需先至學生資料設定年級。
  - 4a. 必填欄位缺漏或格式錯誤：
    - 4a-1. 系統回傳 400 並說明錯誤欄位。
    - 4a-2. 行政人員修正後重新送出。
  - 8a. 任一步驟失敗：
    - 8a-1. 整筆交易回滾，不留下部分資料。
    - 8a-2. 系統回傳錯誤訊息。
- **後置條件**
  1. 系統新增一筆狀態為「未繳費」的繳費單與其明細。
  2. 繳費單歷史中新增一筆版本快照。
  3. 學生的課程額度（已購時數）與流水帳已同步更新，可供後續排課使用。

### （二）新增課程（排課額度檢查）

| 項目 | 說明 |
| --- | --- |
| Use Case 名稱 | 新增課程（排課額度檢查） |
| 主要角色 | 分部行政人員／助理 |
| 次要角色 | 系統 |
| 關聯模組 | 課程管理模組、學生與繳費模組（課程額度） |
| 優先順序 | 高 |

- **前置條件**
  1. 行政人員已登入，且角色具有 `COURSE:CREATE` 權限。
  2. 學生已有對應科目與授課方式的繳費單，具備可排時數。
  3. 科目、授課方式與老師資料已存在。
- **觸發事件（Trigger）**：行政人員在課程行事曆或學生課表點選新增課程。
- **主要流程**
  1. 行政人員進入新增課程視窗，選擇日期、開始與結束時間、科目、授課方式與課程類別。
  2. 系統依科目與授課方式列出仍有額度的學生，並排除該時段已有課的老師。
  3. 行政人員選擇老師與學生後送出。
  4. 系統檢查功能權限，並驗證科目、授課方式、老師存在、學生屬於可管理分部、開始時間早於結束時間。
  5. 系統依學生 ID 排序逐一鎖定學生資料列。
  6. 系統計算每位學生的可排時數（已購 − 已消耗 − 已預約未點名），確認足以排入本堂課。
  7. 系統建立課程，並為老師與學生建立出席紀錄（狀態為未點名）。
  8. 系統回傳課程資料，行事曆顯示新課程。
- **例外流程**
  - 4a. 日期為空或開始時間不早於結束時間：
    - 4a-1. 系統回傳 400「開始時間必須早於結束時間」。
    - 4a-2. 行政人員修正後重新送出。
  - 4b. 老師不存在或學生不在可管理分部：
    - 4b-1. 系統回傳 404 或 403，拒絕建立。
  - 6a. 學生課程額度不足：
    - 6a-1. 系統回傳 400「已付款課程額度不足：可排 X 小時，需 Y 小時」。
    - 6a-2. 行政人員需先為學生開立繳費單，再重新排課。
- **後置條件**
  1. 系統新增一筆課程與其老師、學生出席紀錄。
  2. 新課程計入學生的「已預約未點名時數」，後續排課的可排時數相應減少。
  3. 課程點名後，學生的已消耗時數才會增加。

## 三、泳道圖

```mermaid
flowchart TB
    subgraph HQ["總部管理者"]
        H1["新增助理建立帳號<br/>指定角色與分部"]
        H2["維護學費工作底稿<br/>與加薪規則"]
        H3["設定學年轉換<br/>或手動執行"]
    end

    subgraph BR["分部行政人員／助理"]
        B1["登入系統"]
        B2["建立學生與老師資料"]
        B3["建立課表模板<br/>安排課程與值班"]
        B4["開立繳費單"]
        B5["由模板建立課程<br/>或於行事曆新增課程"]
        B6["上課後點名"]
        B7["查看繳費儀表板<br/>通知家長與分部"]
    end

    subgraph SYS["系統"]
        S1["驗證帳密並發 Token<br/>載入可用選單"]
        S2["依學費版本試算學費<br/>儲存繳費單與版本快照"]
        S3["增加已購時數<br/>寫入流水帳"]
        D1{"可排時數<br/>是否足夠？"}
        S4["鎖定學生並建立課程"]
        S5["拒絕排課<br/>顯示額度不足"]
        S6["增加已消耗時數"]
        S7["每日 22:00 為餘額不足者<br/>自動開立續費繳費單"]
        S8["依年級排序<br/>批次升級學生年級"]
    end

    H1 --> B1 --> S1 --> B2
    H2 -.學費單價.-> S2
    B2 --> B3 --> B4 --> S2 --> S3
    S3 --> B5 --> D1
    D1 -- 是 --> S4 --> B6 --> S6
    D1 -- 否 --> S5 -.先開立繳費單.-> B4
    S6 --> S7 -.產生新繳費單.-> B7
    S2 --> B7
    H3 --> S8
```

### （一）行政人員操作流程

1. 以總部建立的帳號登入系統，系統依角色與分部顯示可用功能。
2. 建立學生與老師資料，並建立課表模板、安排每週課程與老師值班。
3. 為學生開立繳費單，系統自動試算學費。
4. 由模板批次建立課程，或在行事曆、學生課表新增課程。
5. 上課後在課程視窗點名，記錄出席狀況與時數。
6. 透過繳費儀表板追蹤繳費狀況，通知家長並將繳費資訊投遞至分部。

### （二）系統端處理流程

1. 驗證帳號密碼並簽發 Token，依角色與分部載入可用選單。
2. 開立繳費單時依學費版本試算學費，儲存繳費單與版本快照，並增加學生的已購時數、寫入流水帳。
3. 新增課程時鎖定學生資料列並檢查可排時數，足夠才建立課程，否則拒絕。
4. 點名後增加學生的已消耗時數。
5. 每日 22:00 為課程餘額低於門檻的學生自動開立續費繳費單。
6. 到達學年轉換時間時，依年級排序批次升級學生年級。

### （三）總部管理者操作流程

1. 以「新增助理」建立所有使用者帳號，並在使用者忘記密碼時重設。
2. 維護分部、學費工作底稿與加薪規則，作為計費與時薪試算的依據。
3. 透過首頁營運統計掌握各分部狀況。
4. 預覽學年轉換的升級規則與影響人數，設定自動執行時間或手動執行。

### （四）整體流程摘要

1. 流程涵蓋「建檔 → 排課 → 點名 → 計費開單 → 繳費通知 → 學年轉換」。
2. 繳費與點名兩條資料流透過課程額度串連：繳費增加已購時數、點名增加已消耗時數，排課以兩者之差判斷是否可排。
3. 系統在流程中扮演規則執行者，包括權限與分部範圍檢查、學費試算、列鎖定與額度檢查、版本快照與流水帳記錄。
4. 所有 API 操作皆寫入操作紀錄，以利事後追溯。

## 四、實體關聯圖

本系統的資料模型以「學生、課程、繳費單、課程額度」為主軸，結合使用者權限、分部階層、課表模板、學費版本、通知與稽核紀錄，形成完整的補習班營運流程。以下 ERD 呈現核心資料表的關聯；完整屬性定義於後續各小節說明。

```mermaid
erDiagram
    USER ||--o{ USER_ROLE_DEPT : "擁有"
    ROLE ||--o{ USER_ROLE_DEPT : "指派"
    DEPT ||--o{ USER_ROLE_DEPT : "所屬"
    DEPT ||--o{ DEPT_CLOSURE : "階層"
    DEPT ||--o{ STUDENT : "所屬分部"
    DEPT ||--o{ TEMPLATE : "所屬分部"
    TUITION_FEE_VERSION ||--o{ TUITION_FEE : "包含單價"
    TUITION_FEE_VERSION ||--o{ STUDENT : "適用版本"
    STUDENT ||--o{ BILL : "開立"
    BILL ||--|{ BILL_ITEM : "明細"
    BILL ||--|{ BILL_HISTORY : "版本快照"
    BILL ||--o{ BILL_DEPARTMENT_NOTIFICATION : "分部通知"
    TEMPLATE ||--o{ CURRICULUM : "每週課程"
    CURRICULUM ||--|{ CURRICULUM_MEMBER : "老師與學生"
    TEMPLATE ||--o{ TUTOR_CURRICULUM : "每週值班"
    CURRICULUM ||--o{ COURSE : "產生"
    TUTOR_CURRICULUM ||--o{ TUTOR_DUTY : "產生"
    COURSE ||--o{ COURSE_ATTEND : "出席紀錄"
    STUDENT ||--o{ COURSE_ATTEND : "出席"
    TEACHER ||--o{ TUTOR_DUTY : "值班"
    STUDENT ||--o{ STUDENT_COURSE_BALANCE : "課程額度"
    STUDENT ||--o{ STUDENT_CLASS_BALANCE_LEDGER : "額度流水帳"
    TEACHER ||--o{ RAISE_RULE : "加薪規則"
    USER ||--o{ OPERATION_LOG : "操作者"

    USER {
        uuid id PK
        varchar account
        varchar password_hash
        user_status_enum status
    }
    DEPT {
        uuid id PK
        varchar name
    }
    STUDENT {
        uuid id PK
        uuid dept_id FK
        uuid grade_id FK
        uuid tuition_fee_version_id FK
    }
    TEACHER {
        uuid id PK
        uuid teacher_level_id FK
        varchar national_id
    }
    TEMPLATE {
        uuid id PK
        uuid dept_id FK
        date start_date
        date end_date
    }
    COURSE {
        uuid id PK
        uuid curriculum_id FK
        date date
        time start_time
        time end_time
    }
    BILL {
        uuid id PK
        uuid student FK
        numeric total_fee
        varchar status
    }
    STUDENT_COURSE_BALANCE {
        uuid student_id FK
        uuid subject_id FK
        uuid teaching_method_id FK
        numeric remaining_hours
    }
```

> 以下各表皆省略共同稽核欄位：`created_at`、`created_by`、`updated_at`、`updated_by`、`is_deleted`、`deleted_at`、`deleted_by`（由 `BaseEntity` 提供，刪除採軟刪除）。資料型別依 PostgreSQL 實際型別標示。

### （一）USER 使用者

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 使用者主鍵 |
| name | VARCHAR | | 姓名 |
| account | VARCHAR | UNIQUE | 登入帳號 |
| password_hash | VARCHAR | | BCrypt 雜湊後密碼 |
| email | VARCHAR | UNIQUE | 電子郵件 |
| status | user_status_enum | | 帳號狀態（啟用／停用） |
| current_role_id | UUID | FK → ROLE.id | 目前使用的角色 |
| last_login_at | TIMESTAMP | | 最後登入時間 |
| last_failed_login_at | TIMESTAMP | | 最後登入失敗時間 |
| comment | VARCHAR | | 備註 |

### （二）USER_ROLE_DEPT 使用者角色分部

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| user_id | UUID | PK, FK → USER.id | 使用者 |
| role_id | UUID | PK, FK → ROLE.id | 角色 |
| dept_id | UUID | PK, FK → DEPT.id | 所屬分部 |

### （三）DEPT 分部

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 分部主鍵 |
| name | VARCHAR | | 分部名稱（總部亦為一筆分部） |
| status | status_active_inactive | | 狀態 |
| comment | VARCHAR | | 備註 |

### （四）DEPT_CLOSURE 分部階層

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| ancestor_id | UUID | PK, FK → DEPT.id | 上層分部 |
| descendant_id | UUID | PK, FK → DEPT.id | 下層分部 |
| depth | INTEGER | | 上下層之間的層級距離 |

### （五）STUDENT 學生

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 學生主鍵 |
| name | VARCHAR | | 姓名 |
| birth_date | DATE | | 生日 |
| school_id | UUID | FK → SCHOOL.id | 就讀學校 |
| grade_id | UUID | FK → GRADE.id | 年級 |
| dept_id | UUID | FK → DEPT.id | 所屬分部 |
| tuition_fee_version_id | UUID | FK → TUITION_FEE_VERSION.id | 適用學費版本 |
| is_continuing | BOOLEAN | | 續讀狀態（新增學生時設為是） |
| register_date | DATE | | 註冊日期 |
| remaining_classes | NUMERIC(10,2) | | 學生總剩餘堂數 |
| other_fee | NUMERIC(10,2) | | 其他費用 |
| phone_number | VARCHAR | | 電話 |
| address | JSONB | | 地址 |
| contact_person_infos | JSONB | | 聯絡人清單 |
| comment | VARCHAR | | 備註 |

### （六）TEACHER 老師

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 老師主鍵 |
| name | VARCHAR | | 姓名 |
| formal | VARCHAR(10) | | 正職／兼職 |
| teacher_level_id | UUID | FK → TEACHER_LEVEL.id | 教師等級 |
| national_id | VARCHAR | UNIQUE | 身分證字號（未刪除者不可重複） |
| bank_code | VARCHAR | | 銀行代碼 |
| bank_account | VARCHAR | | 銀行帳號 |
| phone | VARCHAR | | 電話 |
| contact_address | JSONB | | 聯絡地址 |
| hire_date | DATE | | 到職日 |
| training_date | DATE | | 培訓日 |
| email | VARCHAR | | 電子郵件 |
| meal_fee | NUMERIC(10,2) | | 餐費 |
| comment | VARCHAR | | 備註 |

### （七）TEMPLATE 課表模板

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 模板主鍵 |
| name | VARCHAR | | 模板名稱 |
| dept_id | UUID | FK → DEPT.id | 所屬分部 |
| start_date | DATE | | 適用起日 |
| end_date | DATE | | 適用迄日（同分部期間不可重疊） |
| comment | VARCHAR | | 備註 |

### （八）CURRICULUM 模板課程

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 模板課程主鍵 |
| template_id | UUID | FK → TEMPLATE.id | 所屬模板 |
| subject_id | UUID | FK → SUBJECT.id | 科目 |
| teaching_method_id | UUID | FK → TEACHING_METHOD.id | 授課方式 |
| week | INTEGER | | 星期 |
| start_time | TIME | | 開始時間 |
| end_time | TIME | | 結束時間 |
| comment | VARCHAR | | 備註 |

### （九）CURRICULUM_MEMBER 模板課程成員

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 主鍵 |
| curriculum_id | UUID | FK → CURRICULUM.id | 模板課程 |
| role | VARCHAR | | 身分（老師／學生） |
| person_id | UUID | | 老師或學生 ID |
| grade_id | UUID | FK → GRADE.id | 學生年級 |

### （十）COURSE 課程

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 課程主鍵 |
| type | VARCHAR(20) | | 課程類別（如正式、試聽） |
| dept_id | UUID | FK → DEPT.id | 所屬分部 |
| template_id | UUID | FK → TEMPLATE.id | 來源模板（手動建立者為空） |
| curriculum_id | UUID | FK → CURRICULUM.id | 來源模板課程 |
| subject_id | UUID | FK → SUBJECT.id | 科目 |
| teaching_method_id | UUID | FK → TEACHING_METHOD.id | 授課方式 |
| date | DATE | | 上課日期 |
| start_time | TIME | | 開始時間 |
| end_time | TIME | | 結束時間 |
| comment | VARCHAR | | 備註 |

### （十一）COURSE_ATTEND 課程出席

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 主鍵 |
| course_id | UUID | FK → COURSE.id | 課程 |
| role | VARCHAR(20) | | 身分（Teacher／Student） |
| person_id | UUID | | 老師或學生 ID |
| grade_id | UUID | FK → GRADE.id | 學生年級 |
| date | TIMESTAMP | | 日期 |
| attend_status | VARCHAR(20) | | 出席狀況（出席、請假、曠課、未點名、早退晚到） |
| attend_hours | NUMERIC | | 出席時數 |
| registered_hours | NUMERIC(5,2) | | 已登錄時數 |
| is_registered | BOOLEAN | | 是否已點名登錄 |

### （十二）TUITION_FEE_VERSION 學費版本

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 版本主鍵 |
| name | VARCHAR | | 版本名稱 |
| effective_date | DATE | | 生效日期 |
| comment | VARCHAR | | 備註 |

### （十三）TUITION_FEE 學費單價

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 主鍵 |
| version_id | UUID | FK → TUITION_FEE_VERSION.id | 所屬版本 |
| grade_id | UUID | FK → GRADE.id | 年級 |
| teaching_method_id | UUID | FK → TEACHING_METHOD.id | 授課方式 |
| teacher_level_id | UUID | FK → TEACHER_LEVEL.id | 教師等級 |
| fee | NUMERIC | | 單價 |
| comment | VARCHAR | | 備註 |

### （十四）BILL 繳費單

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 繳費單主鍵 |
| student | UUID | FK → STUDENT.id | 學生 |
| grade | UUID | FK → GRADE.id | 開單時年級 |
| tuition_fee_version_id | UUID | FK → TUITION_FEE_VERSION.id | 使用的學費版本 |
| proxy_payment | NUMERIC | | 代收款 |
| deposit_paid | NUMERIC | | 已付訂金 |
| addtional_take_off | NUMERIC | | 額外折扣 |
| total_fee | NUMERIC | | 總額 |
| status | VARCHAR(20) | | 狀態（未繳費、已繳費、已通知、已退費） |
| payment_time | TIMESTAMP | | 繳費時間 |
| payment_deadline | TIMESTAMP | | 繳費期限 |
| branch_notified | BOOLEAN | | 是否已通知分部 |
| parent_notified | BOOLEAN | | 是否已通知家長 |
| comment | VARCHAR | | 備註 |

### （十五）BILL_ITEM 繳費單明細

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 明細主鍵 |
| bill_id | UUID | FK → BILL.id | 所屬繳費單 |
| subject | UUID | FK → SUBJECT.id | 科目 |
| teaching_method | UUID | FK → TEACHING_METHOD.id | 授課方式 |
| numbers_of_week | UUID | FK → NUMBERS_OF_WEEK.id | 週堂數 |
| teacher_level | JSONB | | 教師等級與堂數 |
| number_of_classes | INTEGER | | 堂數 |
| tuition_fee | NUMERIC | | 學費（系統試算） |
| supplement_fee | NUMERIC | | 補充費 |

### （十六）BILL_HISTORY 繳費單版本

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| bill_id | UUID | PK, FK → BILL.id | 繳費單 |
| version | INTEGER | PK | 版本號 |
| student | UUID | FK → STUDENT.id | 學生 |
| grade | UUID | FK → GRADE.id | 年級 |
| tuition_fee_version_id | UUID | FK → TUITION_FEE_VERSION.id | 學費版本 |
| proxy_payment | NUMERIC | | 代收款 |
| deposit_paid | NUMERIC | | 已付訂金 |
| addtional_take_off | NUMERIC | | 額外折扣 |
| total_fee | NUMERIC | | 總額 |
| comment | VARCHAR | | 備註 |
| created_at | TIMESTAMP | | 快照時間 |
| created_by | UUID | FK → USER.id | 操作者 |

> 每個版本的明細另存於 `bill_history_item`。

### （十七）BILL_DEPARTMENT_NOTIFICATION 分部繳費通知

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 通知主鍵 |
| bill_id | UUID | FK → BILL.id | 繳費單 |
| student_id | UUID | FK → STUDENT.id | 學生 |
| dept_id | UUID | FK → DEPT.id | 收件分部 |
| sent_at | TIMESTAMP | | 投遞時間 |
| sent_by | UUID | FK → USER.id | 操作者 |
| status | VARCHAR | | 投遞狀態 |
| content | VARCHAR | | 通知內容 |

### （十八）STUDENT_COURSE_BALANCE 學生課程額度

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 主鍵 |
| student_id | UUID | FK → STUDENT.id | 學生 |
| subject_id | UUID | FK → SUBJECT.id | 科目 |
| teaching_method_id | UUID | FK → TEACHING_METHOD.id | 授課方式 |
| latest_numbers_of_week_id | UUID | FK → NUMBERS_OF_WEEK.id | 最近一次繳費的週堂數 |
| purchased_hours | NUMERIC | | 已購時數（來自繳費單） |
| consumed_hours | NUMERIC | | 已消耗時數（來自點名） |
| remaining_hours | NUMERIC | | 剩餘時數 |

### （十九）STUDENT_CLASS_BALANCE_LEDGER 課程額度流水帳

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 主鍵 |
| student_id | UUID | FK → STUDENT.id | 學生 |
| source_type | VARCHAR(50) | | 來源類型（BILL、COURSE_ATTEND、REFUND） |
| source_id | UUID | | 來源資料 ID |
| source_version | INTEGER | | 來源版本 |
| delta_hours | NUMERIC | | 時數增減 |
| remark | VARCHAR | | 說明 |

### （二十）RAISE_RULE 加薪規則

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 主鍵 |
| teacher_id | UUID | FK → TEACHER.id | 適用老師 |
| student_id | UUID | FK → STUDENT.id | 適用學生 |
| formal | VARCHAR | | 適用正職／兼職 |
| teacher_level_id | UUID | FK → TEACHER_LEVEL.id | 適用教師等級 |
| subject_id | UUID | FK → SUBJECT.id | 適用科目 |
| amount | NUMERIC | | 加薪金額 |

### （二十一）SEMESTER_TRANSFER_HISTORY 學年轉換紀錄

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 主鍵 |
| transfer_year | INTEGER | | 轉換年度（每年度僅一筆） |
| trigger_type | VARCHAR(20) | | 觸發方式（手動／自動） |
| transferred_student_count | INTEGER | | 轉換人數 |

### （二十二）OPERATION_LOG 操作紀錄

| 欄位 | 資料型別 | PK / FK | 說明 |
| --- | --- | --- | --- |
| id | UUID | PK | 主鍵 |
| trace_id | VARCHAR | | 請求追蹤碼 |
| occurred_at | TIMESTAMP | | 發生時間 |
| actor_user_id | UUID | FK → USER.id | 操作者 |
| actor_user_name / actor_account | VARCHAR | | 操作者姓名與帳號快照 |
| actor_role_id / actor_role_name | UUID / VARCHAR | | 操作者角色快照 |
| actor_dept_ids / actor_dept_snapshot | JSONB | | 操作者分部快照 |
| http_method | VARCHAR | | HTTP 方法 |
| path / query_string | VARCHAR | | 請求路徑與參數 |
| action | VARCHAR | | 動作（READ、CREATE、UPDATE、DELETE、LOGIN、LOGOUT） |
| module / target_type / target_id | VARCHAR / VARCHAR / UUID | | 操作的模組與資料 |
| status_code | INTEGER | | 回應狀態碼 |
| success | BOOLEAN | | 是否成功 |
| error_code / error_message | VARCHAR | | 錯誤代碼與訊息 |
| client_ip / user_agent | VARCHAR | | 來源 IP 與瀏覽器 |
| latency_ms | INTEGER | | 耗時（毫秒） |

### （二十三）其他資料表

以下資料表結構較單純，僅列出用途：

| 資料表 | 用途 |
| --- | --- |
| `role`、`group`、`permission`、`group_permission`、`role_permission`、`permission_seed` | 角色、權限群組與權限代碼 |
| `frontend_route_access_rule` | 依分部與角色設定可見選單與頁面（JSONB） |
| `school`、`grade`、`subject` | 學校、年級（含排序）、科目主檔 |
| `teaching_method`、`teacher_level`、`numbers_of_week`、`master_data` | 授課方式、教師等級、週堂數與系統參數（如 `AUTO_ADD_BILL`、`CLASS_HOURS`） |
| `basic_guidance_fee` | 時薪試算的基本費設定 |
| `tutor_curriculum`、`tutor_duty`、`tutor_duty_attend` | 模板值班、實際值班與值班出席 |
| `bill_history_item` | 繳費單版本的明細 |
| `bill_refund`、`bill_refund_item` | 退費與退費明細（後端已實作，前端未提供畫面） |

## 五、類別圖

```mermaid
classDiagram
    direction TB
    class User {
        UUID id
        String account
        UserStatus status
    }
    class Role
    class Dept {
        UUID id
        String name
    }
    class Student {
        UUID id
        UUID deptId
        UUID gradeId
        UUID tuitionFeeVersionId
    }
    class Teacher {
        UUID id
        UUID teacherLevelId
    }
    class Template {
        UUID id
        UUID deptId
        LocalDate startDate
        LocalDate endDate
    }
    class Curriculum
    class TutorCurriculum
    class Course {
        UUID id
        UUID curriculumId
        LocalDate date
    }
    class CourseAttend
    class TutorDuty
    class TuitionFeeVersion
    class TuitionFee
    class Bill {
        UUID id
        BillStatus status
        BigDecimal totalFee
    }
    class BillItem
    class BillHistory
    class BillDepartmentNotification
    class StudentCourseBalance
    class StudentClassBalanceLedger
    class RaiseRule
    class SemesterTransferHistory
    class OperationLog

    User "1" --> "1..*" Role : 透過 user_role_dept
    User "1" --> "1..*" Dept : 透過 user_role_dept
    Dept "1" --> "0..*" Student : 所屬分部
    Dept "1" --> "0..*" Template : 所屬分部
    Template "1" --> "0..*" Curriculum
    Template "1" --> "0..*" TutorCurriculum
    Curriculum "1" --> "0..*" Course : 產生
    TutorCurriculum "1" --> "0..*" TutorDuty : 產生
    Course "1" --> "0..*" CourseAttend : 點名
    Teacher "1" --> "0..*" TutorDuty : 值班
    Student "1" --> "0..*" CourseAttend : 出席
    TuitionFeeVersion "1" --> "0..*" TuitionFee
    Student "0..*" --> "1" TuitionFeeVersion : 適用版本
    Student "1" --> "0..*" Bill
    Bill "1" *-- "1..*" BillItem
    Bill "1" --> "1..*" BillHistory
    Bill "1" --> "0..*" BillDepartmentNotification
    Student "1" --> "0..*" StudentCourseBalance
    Student "1" --> "0..*" StudentClassBalanceLedger
    Bill ..> StudentCourseBalance : 增加已購時數
    CourseAttend ..> StudentCourseBalance : 增加已消耗時數
    Teacher "1" --> "0..*" RaiseRule
    SemesterTransferHistory ..> Student : 批次升級年級
    User "1" --> "0..*" OperationLog : 操作者
```

此類別圖描述「中央補習班內部管理系統」的核心資料類別與彼此的關聯（與《物件設計文件》第八節一致），各主要流程對應的類別如下：

1. **帳號與權限**：User → Role、Dept（透過 user_role_dept）。
2. **排課流程**：Template → Curriculum → Course → CourseAttend；Template → TutorCurriculum → TutorDuty。
3. **繳費流程**：Student → Bill → BillItem、BillHistory；學費來源為 TuitionFeeVersion → TuitionFee。
4. **課程額度**：Bill 增加、CourseAttend 消耗 StudentCourseBalance，異動記錄於 StudentClassBalanceLedger。
5. **通知**：Bill → BillDepartmentNotification。
6. **薪資、學年轉換與稽核**：Teacher → RaiseRule；SemesterTransferHistory 批次升級 Student 年級；User → OperationLog。

## 六、循序圖

### （一）開立繳費單

```mermaid
sequenceDiagram
    actor A as 行政人員
    participant P as 前端<br/>StudentBillFormPage
    participant API as BillsApiService
    participant C as BillController
    participant AS as PermissionAspect<br/>DeptScopeAspect
    participant S as BillService
    participant V as TuitionFeeVersionService
    participant CB as StudentCourseBalanceService
    participant LG as StudentClassBalanceLedgerService
    participant DB as PostgreSQL

    rect rgb(240, 245, 255)
    Note over A,DB: 階段一：逐列試算學費
    A->>P: 新增明細並選定科目、授課方式、週堂數、教師等級
    P->>API: calculateTuitionFee(request)
    API->>C: POST /api/bills/fee/tuition
    C->>S: calculateTuitionFee(request)
    S->>DB: 查詢學生（限可管理分部）與年級
    S->>V: resolveBillVersion(student)
    S->>DB: 查詢該版本、年級、授課方式、教師等級的單價
    DB-->>S: 單價
    S-->>P: 試算學費，帶入該列
    end

    rect rgb(240, 255, 245)
    Note over A,DB: 階段二：送出繳費單
    A->>P: 填寫補充費、代收款、訂金、期限後送出
    P->>API: createBill(body)
    API->>C: POST /api/bills（附 JWT）
    C->>AS: 檢查 BILL:CREATE 與可管理分部
    alt 無權限或學生不在可管理分部
        AS-->>P: 403 FORBIDDEN
        P-->>A: 顯示錯誤訊息
    else 通過
        C->>S: create(request)
        S->>DB: 查詢學生（限可管理分部）
        S->>V: resolveBillVersion(student)
        S->>S: 計算總額（學費 + 補充費 + 代收款 − 訂金 − 折扣）
        S->>DB: INSERT bill、bill_item
        S->>DB: INSERT bill_history（第 1 版）
        S->>CB: syncForBill(null, savedBill)
        CB->>DB: 重新計算 student_course_balance
        S->>LG: syncBillBalance(savedBill, version)
        LG->>DB: INSERT student_class_balance_ledger
        S-->>C: BillViewModal（交易提交）
        C-->>P: 200 ApiResponse
        P-->>A: 顯示建立成功
    end
    end
```

上述循序圖描述行政人員**從逐列試算學費 → 送出繳費單 → 後端在同一交易內儲存繳費單、建立版本快照、同步課程額度與流水帳**的完整過程。任一步驟失敗時整筆交易回滾。

### （二）新增課程（排課額度檢查）

```mermaid
sequenceDiagram
    actor A as 行政人員
    participant P as 前端<br/>課程行事曆／課程視窗
    participant API as CoursesApiService
    participant C as CourseController
    participant AS as PermissionAspect<br/>DeptScopeAspect
    participant S as CourseService
    participant SR as StudentRepository
    participant CB as StudentCourseBalanceService
    participant DB as PostgreSQL

    rect rgb(240, 245, 255)
    Note over A,DB: 階段一：載入可選老師與學生
    A->>P: 選擇日期、時段、科目、授課方式
    P->>API: getStudentSelections / getTeacherSelections
    API-->>P: 仍有額度的學生、該時段未被佔用的老師
    end

    rect rgb(240, 255, 245)
    Note over A,DB: 階段二：送出並檢查額度
    A->>P: 選擇老師與學生後送出
    P->>API: createCourse(body)
    API->>C: POST /api/course（附 JWT）
    C->>AS: 檢查 COURSE:CREATE 與可管理分部
    C->>S: create(request)
    S->>DB: 驗證科目、授課方式、老師存在，學生屬於可管理分部
    alt 開始時間不早於結束時間
        S-->>P: 400「開始時間必須早於結束時間」
    else 驗證通過
        loop 依學生 ID 排序，逐一處理
            S->>SR: lockById(studentId)
            SR->>DB: SELECT ... FOR UPDATE
            S->>CB: requireSchedulingHours(...)
            CB->>DB: 計算已購 − 已消耗 − 已預約未點名時數
        end
        alt 任一學生額度不足
            CB-->>P: 400「已付款課程額度不足：可排 X 小時，需 Y 小時」
            P-->>A: 提示需先開立繳費單
        else 額度足夠
            S->>DB: INSERT course
            S->>DB: INSERT course_attend（老師與學生，未點名）
            S-->>C: CourseViewModal（交易提交、釋放鎖定）
            C-->>P: 200 ApiResponse
            P-->>A: 行事曆顯示新課程
        end
    end
    end
```

上述循序圖描述行政人員**新增課程時，後端先鎖定學生資料列、逐一檢查可排時數，全部通過才建立課程與出席紀錄**的過程。鎖定會持續到交易提交，避免兩位行政人員同時為同一位學生排課而超出額度；這也是《軟體設計文件》中「排課」跨表流程的具體實作。
