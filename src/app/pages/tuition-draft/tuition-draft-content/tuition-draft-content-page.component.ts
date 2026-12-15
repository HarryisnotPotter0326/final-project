import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';

import {
  TuitionFeeCellValue,
  TuitionFeeContentDto,
  TuitionFeeDto,
  TuitionFeeGradeContentDto,
  TuitionFeeUpdateRequestDto,
  TuitionFeesApiService,
  TuitionFeeVersionDto,
} from '../../../apis/tuition-fees-api.service';

type TuitionFeePanel = 'ps1' | 'ps2';
type TuitionFeeGradeGroup = 'elementary' | 'junior' | 'senior';
type InitialFeeMethod = '個別指導' | '專業指導';

type TuitionFeeGradeGroupOption = {
  label: string;
  value: TuitionFeeGradeGroup;
  grades: string[];
};

type InitialFeeEditRow = {
  methodName: InitialFeeMethod;
  tuitionFeeId: string | null;
  teacherLevelId: string | null;
  fee: number | null;
  comment: string | null;
};

type InitialFeeEditDraft = {
  panel: TuitionFeePanel;
  gradeName: string;
  rows: InitialFeeEditRow[];
};

@Component({
  selector: 'app-tuition-draft-content-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, DialogModule, InputTextModule],
  templateUrl: './tuition-draft-content-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './tuition-draft-content-page.component.scss',
})
export class TuitionDraftContentPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tuitionFeesApi = inject(TuitionFeesApiService);

  protected readonly versionId = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  protected readonly version = signal<TuitionFeeVersionDto | null>(null);
  protected readonly content = signal<TuitionFeeContentDto | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly isLoadingFeeDetails = signal(false);
  protected readonly isSavingInitialFee = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly editErrorMessage = signal('');
  protected readonly activeGroup = signal<TuitionFeeGradeGroup>('elementary');
  protected readonly initialFeeDialogVisible = signal(false);
  protected readonly initialFeeDraft = signal<InitialFeeEditDraft | null>(null);

  protected readonly gradeGroups: TuitionFeeGradeGroupOption[] = [
    {
      label: '小學',
      value: 'elementary',
      grades: ['小一', '小二', '小三', '小四', '小五', '小六'],
    },
    {
      label: '國中',
      value: 'junior',
      grades: ['國一', '國二', '國三'],
    },
    {
      label: '高中',
      value: 'senior',
      grades: ['高一', '高二', '高三'],
    },
  ];

  protected readonly methodRows = [
    '個別指導',
    '專業指導',
    '個指 & 專指',
    '2個指 &1專指',
    '1個指 &2專指',
    '3個指 &1專指',
    '1個指 &3專指',
  ];

  protected readonly frequencyColumns = ['週一回', '週二回', '週三回', '週四回'];
  protected readonly editableInitialFeeMethods: InitialFeeMethod[] = ['個別指導', '專業指導'];

  protected readonly activeGradeGroup = computed(() => {
    return (
      this.gradeGroups.find((group) => group.value === this.activeGroup()) ?? this.gradeGroups[0]
    );
  });

  protected readonly pageTitle = computed(() => {
    const currentVersion = this.version();

    return currentVersion ? `學費工作底稿：${currentVersion.name}` : '學費工作底稿';
  });

  protected readonly pageSubtitle = computed(() => {
    const currentVersion = this.version();

    if (!currentVersion) {
      return '查看 PS1 / PS2 收費底稿';
    }

    return `生效日期：${currentVersion.effectiveDate}`;
  });

  constructor() {
    this.loadData();
  }

  protected setActiveGroup(group: TuitionFeeGradeGroup): void {
    this.activeGroup.set(group);
  }

  protected onBack(): void {
    void this.router.navigateByUrl('/tuition-drafts');
  }

  protected onEditVersion(): void {
    const id = this.versionId();
    if (!id) return;

    void this.router.navigate(['/tuition-drafts', id, 'edit']);
  }

  protected onPrint(): void {
    const content = this.content();
    if (!content) {
      this.errorMessage.set('目前尚無學費工作底稿內容可以列印。');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.errorMessage.set('瀏覽器阻擋了列印視窗，請允許彈出式視窗後再試一次。');
      return;
    }

    printWindow.document.open();
    printWindow.document.write(this.buildPrintDocument(content));
    printWindow.document.close();

    printWindow.setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 250);
  }

  protected openInitialFeeDialog(panel: TuitionFeePanel, gradeName: string): void {
    const gradeContent = this.getGradeContent(panel, gradeName);

    if (!gradeContent) {
      this.errorMessage.set('找不到該年級的學費資料。');
      return;
    }

    const rows = this.editableInitialFeeMethods.map((methodName) =>
      this.buildInitialFeeEditRow(gradeContent, methodName),
    );

    if (rows.some((row) => !row.tuitionFeeId)) {
      this.errorMessage.set('找不到週一回初始價錢的學費 ID，無法修改。');
      return;
    }

    this.initialFeeDraft.set({
      panel,
      gradeName,
      rows,
    });
    this.editErrorMessage.set('');
    this.initialFeeDialogVisible.set(true);
    this.loadInitialFeeDetails(rows);
  }

  protected closeInitialFeeDialog(): void {
    if (this.isSavingInitialFee()) return;

    this.initialFeeDialogVisible.set(false);
    this.initialFeeDraft.set(null);
    this.editErrorMessage.set('');
  }

  protected onInitialFeeDialogVisibleChange(visible: boolean): void {
    if (visible) return;

    this.closeInitialFeeDialog();
  }

  protected updateInitialFee(methodName: InitialFeeMethod, value: string | number | null): void {
    const nextFee = this.toEditableFee(value);

    this.initialFeeDraft.update((draft) => {
      if (!draft) return draft;

      return {
        ...draft,
        rows: draft.rows.map((row) =>
          row.methodName === methodName ? { ...row, fee: nextFee } : row,
        ),
      };
    });
  }

  protected saveInitialFees(): void {
    const draft = this.initialFeeDraft();
    if (!draft || this.isLoadingFeeDetails() || this.isSavingInitialFee()) return;

    const validationMessage = this.validateInitialFeeDraft(draft);
    if (validationMessage) {
      this.editErrorMessage.set(validationMessage);
      return;
    }

    const requests = draft.rows.map((row) => {
      const payload = this.buildTuitionFeeUpdatePayload(row);

      return this.tuitionFeesApi.updateTuitionFee(row.tuitionFeeId!, payload);
    });

    this.isSavingInitialFee.set(true);
    this.editErrorMessage.set('');

    forkJoin(requests)
      .pipe(finalize(() => this.isSavingInitialFee.set(false)))
      .subscribe({
        next: () => {
          this.initialFeeDialogVisible.set(false);
          this.initialFeeDraft.set(null);
          this.loadData();
        },
        error: (error) => {
          this.editErrorMessage.set(error?.error?.message || '週一回初始價錢儲存失敗。');
        },
      });
  }

  protected getGradeContent(
    panel: TuitionFeePanel,
    gradeName: string,
  ): TuitionFeeGradeContentDto | null {
    return this.content()?.[panel]?.[gradeName] ?? null;
  }

  protected getFeeValue(
    panel: TuitionFeePanel,
    gradeName: string,
    methodName: string,
    frequencyName: string,
  ): string {
    const value =
      this.getGradeContent(panel, gradeName)?.data?.[methodName]?.[frequencyName] ?? '-';

    return this.formatFeeValue(value);
  }

  protected canEditInitialFee(
    panel: TuitionFeePanel,
    gradeName: string,
    methodName: string,
    frequencyName: string,
  ): methodName is InitialFeeMethod {
    return (
      frequencyName === '週一回' &&
      this.isEditableInitialFeeMethod(methodName) &&
      Boolean(this.getGradeContent(panel, gradeName)?.tuition_fee_ids?.[methodName])
    );
  }

  protected trackByText(_: number, value: string): string {
    return value;
  }

  private loadData(): void {
    const id = this.versionId();

    if (!id) {
      this.errorMessage.set('找不到學費工作底稿版本 ID。');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.tuitionFeesApi.getVersion(id).subscribe({
      next: (version) => {
        this.version.set(version);
      },
      error: (error) => {
        this.errorMessage.set(error?.error?.message || '學費工作底稿版本載入失敗。');
      },
    });

    this.tuitionFeesApi.getContent(id).subscribe({
      next: (content) => {
        this.content.set(content);
        this.isLoading.set(false);
      },
      error: (error) => {
        this.content.set(null);
        this.isLoading.set(false);
        this.errorMessage.set(error?.error?.message || '學費工作底稿內容載入失敗。');
      },
    });
  }

  private formatFeeValue(value: TuitionFeeCellValue): string {
    if (value === '-') return '-';

    return String(value);
  }

  private buildPrintDocument(content: TuitionFeeContentDto): string {
    const title = this.escapeHtml(this.pageTitle());
    const subtitle = this.escapeHtml(this.pageSubtitle());
    const pages = this.gradeGroups
      .flatMap((group) => group.grades)
      .map((gradeName) => this.buildPrintGradePage(content, gradeName))
      .join('');

    return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <link rel="icon" type="image/png" href="/assets/images/central-academy-logo.png" />
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #1f2937;
      font-family: "Times New Roman", "Microsoft JhengHei", serif;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    .grade-page {
      min-height: 281mm;
      break-after: page;
      page-break-after: always;
    }
    .grade-page:last-child {
      break-after: auto;
      page-break-after: auto;
    }
    .print-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 6mm;
      font-family: "Microsoft JhengHei", sans-serif;
    }
    .print-title {
      font-size: 16pt;
      font-weight: 900;
      line-height: 1.25;
    }
    .print-subtitle {
      margin-top: 2mm;
      font-size: 9pt;
      font-weight: 700;
    }
    .grade-label {
      font-size: 18pt;
      font-weight: 900;
    }
    .worksheet-panel {
      border: 2px solid #111827;
      background: #ffffff;
    }
    .worksheet-panel + .worksheet-panel {
      margin-top: 8mm;
    }
    .worksheet-panel--ps1 tbody {
      background: #fde7d7;
    }
    .worksheet-panel--ps2 tbody {
      background: #c7de9a;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      background: #ffffff;
    }
    th,
    td {
      border: 1px solid #111827;
      height: 9mm;
      padding: 1mm 2mm;
      white-space: nowrap;
    }
    thead th {
      height: 10mm;
      background: #f4eadf;
      text-align: center;
      font-size: 13pt;
      font-weight: 900;
    }
    .ps-label {
      width: 22mm;
      color: #ff0000;
      background: #ffff00 !important;
      font-size: 14pt;
    }
    .grade-cell {
      width: 22mm;
      text-align: center;
      vertical-align: middle;
      font-size: 14pt;
      font-weight: 500;
      background: inherit;
    }
    .method-header,
    .method-cell {
      width: 43mm;
    }
    .method-cell {
      text-align: left;
      font-size: 12pt;
      font-weight: 500;
    }
    .frequency-header,
    .value-cell {
      width: 31mm;
    }
    .value-cell {
      text-align: right;
      font-size: 12pt;
      font-weight: 500;
    }
    .grade-row-first > th,
    .grade-row-first > td {
      border-top-width: 2px;
    }
  </style>
</head>
<body>
  ${pages}
</body>
</html>`;
  }

  private buildPrintGradePage(content: TuitionFeeContentDto, gradeName: string): string {
    return `<section class="grade-page">
  <header class="print-header">
    <div>
      <div class="print-title">${this.escapeHtml(this.pageTitle())}</div>
      <div class="print-subtitle">${this.escapeHtml(this.pageSubtitle())}</div>
    </div>
    <div class="grade-label">${this.escapeHtml(gradeName)}</div>
  </header>
  ${this.buildPrintTable(content, 'ps1', gradeName)}
  ${this.buildPrintTable(content, 'ps2', gradeName)}
</section>`;
  }

  private buildPrintTable(
    content: TuitionFeeContentDto,
    panel: TuitionFeePanel,
    gradeName: string,
  ): string {
    const rows = this.methodRows
      .map((methodName, index) => {
        const gradeCell =
          index === 0
            ? `<th class="grade-cell" rowspan="${this.methodRows.length}">${this.escapeHtml(
                gradeName,
              )}</th>`
            : '';
        const values = this.frequencyColumns
          .map(
            (frequencyName) =>
              `<td class="value-cell">${this.escapeHtml(
                this.getPrintFeeValue(content, panel, gradeName, methodName, frequencyName),
              )}</td>`,
          )
          .join('');

        return `<tr class="${index === 0 ? 'grade-row-first' : ''}">
  ${gradeCell}
  <td class="method-cell">${this.escapeHtml(methodName)}</td>
  ${values}
</tr>`;
      })
      .join('');

    return `<section class="worksheet-panel worksheet-panel--${panel}">
  <table aria-label="${panel.toUpperCase()} ${this.escapeHtml(gradeName)} 學費工作底稿">
    <thead>
      <tr>
        <th class="ps-label">${panel.toUpperCase()}</th>
        <th class="method-header">師資別</th>
        ${this.frequencyColumns
          .map(
            (frequencyName) =>
              `<th class="frequency-header">${this.escapeHtml(frequencyName)}</th>`,
          )
          .join('')}
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</section>`;
  }

  private getPrintFeeValue(
    content: TuitionFeeContentDto,
    panel: TuitionFeePanel,
    gradeName: string,
    methodName: string,
    frequencyName: string,
  ): string {
    const value = content?.[panel]?.[gradeName]?.data?.[methodName]?.[frequencyName] ?? '-';

    return this.formatFeeValue(value);
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  private buildInitialFeeEditRow(
    gradeContent: TuitionFeeGradeContentDto,
    methodName: InitialFeeMethod,
  ): InitialFeeEditRow {
    return {
      methodName,
      tuitionFeeId: gradeContent.tuition_fee_ids?.[methodName] ?? null,
      teacherLevelId: null,
      fee: this.toFeeNumber(gradeContent.data?.[methodName]?.['週一回']),
      comment: null,
    };
  }

  private loadInitialFeeDetails(rows: InitialFeeEditRow[]): void {
    const rowsWithId = rows.filter((row): row is InitialFeeEditRow & { tuitionFeeId: string } =>
      Boolean(row.tuitionFeeId),
    );

    if (!rowsWithId.length) return;

    this.isLoadingFeeDetails.set(true);

    forkJoin(rowsWithId.map((row) => this.tuitionFeesApi.getTuitionFee(row.tuitionFeeId)))
      .pipe(finalize(() => this.isLoadingFeeDetails.set(false)))
      .subscribe({
        next: (items) => {
          this.patchInitialFeeDetails(items);
        },
        error: (error) => {
          this.editErrorMessage.set(
            error?.error?.message || '單筆學費資料載入失敗，仍可依目前底稿金額修改。',
          );
        },
      });
  }

  private patchInitialFeeDetails(items: TuitionFeeDto[]): void {
    const itemMap = new Map(items.map((item) => [item.id, item]));

    this.initialFeeDraft.update((draft) => {
      if (!draft) return draft;

      return {
        ...draft,
        rows: draft.rows.map((row) => {
          const item = row.tuitionFeeId ? itemMap.get(row.tuitionFeeId) : null;
          if (!item) return row;

          return {
            ...row,
            teacherLevelId: item.teacherLevelId,
            fee: item.fee,
            comment: item.comment,
          };
        }),
      };
    });
  }

  private validateInitialFeeDraft(draft: InitialFeeEditDraft): string {
    for (const row of draft.rows) {
      if (!row.tuitionFeeId) return `找不到${row.methodName}的學費 ID。`;
      if (row.fee === null || !Number.isInteger(row.fee) || row.fee <= 0) {
        return `${row.methodName}的週一回價錢需為大於 0 的整數。`;
      }
    }

    return '';
  }

  private buildTuitionFeeUpdatePayload(row: InitialFeeEditRow): TuitionFeeUpdateRequestDto {
    const payload: TuitionFeeUpdateRequestDto = {
      fee: row.fee!,
      comment: row.comment,
    };

    if (row.teacherLevelId) {
      payload.teacherLevelFees = [
        {
          teacherLevelId: row.teacherLevelId,
          fee: row.fee!,
          comment: row.comment,
        },
      ];
    }

    return payload;
  }

  private isEditableInitialFeeMethod(methodName: string): methodName is InitialFeeMethod {
    return this.editableInitialFeeMethods.includes(methodName as InitialFeeMethod);
  }

  private toFeeNumber(value: TuitionFeeCellValue | undefined): number | null {
    if (typeof value !== 'number') return null;

    return value;
  }

  private toEditableFee(value: string | number | null): number | null {
    if (value === null || value === '') return null;

    const nextValue = Number(value);

    return Number.isFinite(nextValue) ? nextValue : null;
  }
}
