---
title: 'Angular 22 前端遷移'
type: 'chore'
created: '2026-11-25'
status: 'done'
route: 'dispatch'
review_loop_iteration: 1
baseline_commit: 'd74679528379468bae1aab4cf3a42e454a6f9693'
context: ['AGENTS.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

在獨立分支 `upgrade/angular-22` 評估並遷移至 Angular 22，處理 Angular CLI 21 的殘留開發依賴問題。同步調整 UI 函式庫、TypeScript 與 Docker 建置環境，驗證主要前端功能可正常運作後再考慮整合。

## Boundaries & Constraints

**Always:** 原分支保留 Angular 21 相容修補。升級必須符合套件相依範圍與適用授權，使用 Angular CLI 官方遷移並重新稽核，不把授權金鑰寫入 Git。

**Never:** 強制跳過相依限制、合併或部署遷移前的版本。此工作不調整後端或 Healthchecks.io。

**已確認的使用方式：** 以學生個人課程用途進行。使用者已取得 PrimeUI Community 授權並明確同意繼續升級。金鑰由使用者設定，不加入 Git 或聊天。

</frozen-after-approval>

## Code Map

- `package.json`、`package-lock.json`：基準為 Angular Core 21.2.26、CLI 21.2.31、PrimeNG 21.1.6、TypeScript 5.9。查到的相容目標為 Angular／CLI／Build 22.3.0、PrimeNG 22.1.5、TypeScript 6.0.3。Angular Build 22.3.0 使用 Vite 8.3.8，現有全域 Vite 7.3.8 鎖定需在遷移時移除。
- `Dockerfile`、`.github/workflows/deploy.yml`：正式前端由 Docker 建置；目前 Node 20 不符合 Angular 22 的要求。本機 Node 24.21.0 符合要求，Docker 建置階段可改用 Node 24。
- `src/app/app.config.ts`、`src/theme/`、`src/styles.scss`：PrimeNG 提供者、自訂主題、圖示位於這些路徑。依 PrimeNG 22 的 API 驗證資料表、表單、對話框及主題樣式。
- `src/shared/ui/data-list/data-list.component.html`、`src/shared/layout/components/header/layout-header.component.html` 與開發設定的主題／模擬切換：現有 `pTemplate` 已在 PrimeNG 22 移除，依各元件文件改成具名模板；另檢查被移除的 camelCase 選擇器及 host 元件的 `styleClass`。[PrimeNG 22 遷移指南](https://primeng.dev/migration/v22)
- `angular.json`、`tsconfig*.json`：保留既有 Angular 建置與 Vitest 入口，檢查官方遷移造成的 TypeScript 設定差異。
- `src/main.ts` 已先載入 runtime config。透過 `src/shared/config/runtime-config.ts` 的可選 `primeUiLicense` 欄位與 `docker-entrypoint.d/40-runtime-config.sh` 的 `PRIMEUI_LICENSE` 注入，確保在設定載入後再建立 PrimeNG provider。可用被 Git 忽略的本機設定或本機環境變數，不需要取得真實金鑰才能測試。
- 工作目錄為本規格上兩層的獨立 worktree 根目錄，所有修改與驗證都必須在該工作區。根目錄目前的 Angular 21 分支不動。不提交、不推送，交主代理執行審查。安裝依賴跳過安裝腳本；可略過官方遷移中的選用重構。前一輪已確認 Windows 本機負載測試有既有 ESM 路徑錯誤，驗證這次 Angular 測試即可。

## Tasks & Acceptance

- [x] `package.json`、`package-lock.json`：在授權條件確定後，使用 `ng update` 一次解析 Angular 22、PrimeNG 22、TypeScript 6，並重新安裝與稽核。
- [x] `Dockerfile`：將建置環境改為支援 Angular 22 的 Node 24，實際執行 Docker 建置。
- [x] `src/app/app.config.ts` 等必要檔案：採用經確認的授權設定注入方式，檢查主題與代表性頁面。
- [x] 執行正式建置、Angular 測試及依賴稽核；記錄任何保留的風險或測試限制。

在支援的 Node 版本進行乾淨安裝後，正式建置與 Angular 測試須通過。登入頁、列表及表單須能正常呈現。合併前比對原本正式依賴 0 筆、完整稽核 16 筆中度的結果，確認遷移是否達到目的。

## Implementation Notes

- 獨立分支已建立於 `d74679528379468bae1aab4cf3a42e454a6f9693`。目前 Angular 21 基準在新工作區乾淨安裝，36 項 Angular 測試通過。
- Angular 21 基準的正式依賴為 0 筆，完整稽核有 16 筆中度。升級至 Angular 和 CLI 22.3.0、PrimeNG 22.1.5、TypeScript 6.0.3 後，兩種稽核皆為 0 筆。
- 容器以 Node 24 建置。開發與容器使用方式記於 `DEV.md`，實際授權值由使用者設定。

## Spec Change Log

## Review Triage Log

- 修正兩個圖示按鈕的無障礙標籤，簡化重複的停用條件，保留 Angular 模板診斷。
- 擴充測試以涵蓋 PrimeNG 設定、共用資料表和使用者登出選單。既有分頁器及切換按鈕的樣式選擇器留待個別整理。

## Verification

- `npm ci --ignore-scripts` 與正式建置通過，`npm run test:once` 共 18 個檔案、44 項測試通過。建置報告保留首頁和課程排程兩項既有 SCSS 大小警告。
- `npm audit --omit=dev` 和 `npm audit --include=dev` 皆回報 0 筆漏洞。
- Docker 正式映像成功建置。無頭 Chrome 透過隔離的測試後端登入、顯示有資料的學生列表和新增表單，以及開啟複製課表模板對話框。容器以含引號、反斜線和定位字元的測試值驗證授權設定注入。實際授權金鑰與 Lab 後端未用於本次驗證。
