import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';

import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { StudentTabsComponent } from '../../../../shared/ui/student-tabs/student-tabs.component';
import { FrontendAccessService } from '../../../../shared/security/frontend-access.service';

import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TextareaModule } from 'primeng/textarea';

import {
  BillsApiService,
  BillItemSummary,
  BillListItem,
  DepartmentNotification,
} from '../../../apis/bills-api.service';
import { StudentsApiService, Direction } from '../../../apis/students-api.service';

type BillRow = {
  id: string;
  studentName: string;
  studentGradeName: string;
  subjectCount: string;
  subjectSummary: string;
  totalNumberOfClasses: string;
  paymentTime: string;
  paymentDeadline: string;
  status: string;
  branchNotified: string;
  parentNotified: string;
  isBranchNotified: boolean;
};

type FilterState = {
  status?: string | null;
  notified?: boolean | null;
  paymentTimeStart?: Date | null;
  paymentTimeEnd?: Date | null;
};

@Component({
  selector: 'app-student-bill-query-page',
  standalone: true,
  imports: [
    CommonModule,
    StudentTabsComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
    ButtonModule,
    DialogModule,
    TextareaModule,
  ],
  templateUrl: './student-bill-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './student-bill-query-page.component.scss',
})
export class StudentBillQueryPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly billsApi = inject(BillsApiService);
  private readonly studentsApi = inject(StudentsApiService);
  private readonly frontendAccess = inject(FrontendAccessService);

  protected readonly studentId = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  protected readonly studentName = signal<string>('學生');
  protected readonly isLoading = signal(false);
  protected readonly isPrinting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly printDialogVisible = signal(false);
  protected readonly selectedPrintRow = signal<BillRow | null>(null);
  protected readonly notifyDialogVisible = signal(false);
  protected readonly selectedNotifyRow = signal<BillRow | null>(null);
  protected readonly parentMessage = signal('');
  protected readonly isLoadingParentMessage = signal(false);
  protected readonly isCopyingParentMessage = signal(false);
  protected readonly departmentNotifyDialogVisible = signal(false);
  protected readonly departmentNotifications = signal<DepartmentNotification[]>([]);
  protected readonly departmentHistoryLoaded = signal(false);
  protected readonly selectedDepartmentNotifyRow = signal<BillRow | null>(null);
  protected readonly updatingNotificationId = signal<string | null>(null);
  protected readonly isHeadquarters = this.frontendAccess.isHeadquarters;

  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(10);
  protected readonly totalElements = signal<number>(0);
  protected readonly totalPages = signal<number>(0);

  private readonly sortBy = signal<string>('createdAt');
  private readonly direction = signal<Direction>('ASC');
  private readonly filters = signal<FilterState>({});

  protected readonly rows = signal<BillRow[]>([]);

  protected readonly filterFields = computed<QueryFilterField[]>(() => [
    {
      key: 'paymentTimeStart',
      label: '繳費時間(起)',
      type: 'date',
      placeholder: '選擇開始日期',
    },
    {
      key: 'paymentTimeEnd',
      label: '繳費時間(迄)',
      type: 'date',
      placeholder: '選擇結束日期',
    },
    {
      key: 'status',
      label: '繳費狀態',
      type: 'select',
      placeholder: '全部',
      options: [
        { label: '全部', value: null },
        { label: '未繳費', value: '未繳費' },
        { label: '已繳費', value: '已繳費' },
      ],
    },
    {
      key: 'notified',
      label: this.isHeadquarters() ? '分部通知' : '家長通知',
      type: 'select',
      placeholder: '全部',
      options: [
        { label: '全部', value: null },
        { label: '未通知', value: false },
        { label: '已通知', value: true },
      ],
    },
  ]);

  protected readonly columns = computed<DataListColumn<BillRow>[]>(() => [
    { header: '學生', field: 'studentName', width: '120px' },
    { header: '年級', field: 'studentGradeName', width: '110px' },
    { header: '科目數', field: 'subjectCount', width: '90px' },
    { header: '科目內容', field: 'subjectSummary', width: '280px' },
    { header: '總堂數', field: 'totalNumberOfClasses', width: '100px' },
    { header: '繳費時間', field: 'paymentTime', width: '160px' },
    { header: '繳費期限', field: 'paymentDeadline', width: '160px' },
    { header: '狀態', field: 'status', width: '110px' },
    {
      header: this.isHeadquarters() ? '分部通知' : '家長通知',
      field: this.isHeadquarters() ? 'branchNotified' : 'parentNotified',
      width: '110px',
    },
  ]);

  protected readonly actions = computed<DataListAction<BillRow>[]>(() => [
    {
      label: '查看',
      severity: 'info',
      onClick: (row: BillRow) => this.onViewBill(row),
    },
    {
      label: '修改',
      severity: 'success',
      onClick: (row: BillRow) => this.onEditBill(row),
    },
    {
      label: '列印',
      severity: 'warning',
      onClick: (row: BillRow) => this.onOpenPrintDialog(row),
    },
    {
      label: this.isHeadquarters() ? '通知分部' : '通知家長',
      severity: 'help',
      onClick: (row: BillRow) => this.onNotify(row),
      disabled: (row: BillRow) =>
        this.updatingNotificationId() === row.id ||
        (this.isHeadquarters() ? row.isBranchNotified : !row.isBranchNotified),
      disabledReason: (row: BillRow) => {
        if (this.isHeadquarters() && row.isBranchNotified) return '已通知分部';
        if (!this.isHeadquarters() && !row.isBranchNotified) return '總部尚未通知分部';
        return '';
      },
    },
    {
      label: '分部通知紀錄',
      severity: 'secondary',
      onClick: (row: BillRow) => this.openDepartmentHistory(row),
      disabled: (row: BillRow) => !row.isBranchNotified,
    },
  ]);

  protected readonly pageInfoText = computed(() => {
    const total = this.totalElements();
    const totalPages = this.totalPages();
    const page = this.pageIndex() + 1;
    if (!total) return '第 0 / 0 頁｜共 0 筆';
    return `第 ${page} / ${totalPages} 頁｜共 ${total} 筆`;
  });

  constructor() {
    this.frontendAccess.load().subscribe(() => {
      this.bootstrapStudent();
      this.fetchBills();
    });
  }

  protected onSearch(filter: Record<string, unknown>): void {
    this.filters.set({
      status: (filter['status'] ?? null) as string | null,
      notified: (filter['notified'] ?? null) as boolean | null,
      paymentTimeStart: (filter['paymentTimeStart'] ?? null) as Date | null,
      paymentTimeEnd: (filter['paymentTimeEnd'] ?? null) as Date | null,
    });

    this.pageIndex.set(0);
    this.fetchBills();
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
    this.fetchBills();
  }

  protected onPageChange(ev: PaginatorState): void {
    this.pageIndex.set(ev.page ?? 0);
    this.pageSize.set(ev.rows ?? 10);
    this.fetchBills();
  }

  protected onCreateBill(): void {
    const studentId = this.studentId();
    if (!studentId) {
      console.warn('[StudentBillQueryPage] studentId is missing.');
      return;
    }

    void this.router.navigate(['/students', studentId, 'bills', 'new']);
  }

  protected onPrintDialogVisibleChange(visible: boolean): void {
    this.printDialogVisible.set(visible);
    if (!visible && !this.isPrinting()) {
      this.selectedPrintRow.set(null);
    }
  }

  protected onPrintReceipt(): void {
    this.exportSelectedBillFile('receipt');
  }

  protected onPrintTuitionFee(): void {
    this.exportSelectedBillFile('tuitionFee');
  }

  protected onNotifyDialogVisibleChange(visible: boolean): void {
    this.notifyDialogVisible.set(visible);
    if (!visible && !this.isCopyingParentMessage()) {
      this.selectedNotifyRow.set(null);
      this.parentMessage.set('');
    }
  }

  protected onDepartmentNotifyDialogVisibleChange(visible: boolean): void {
    if (this.updatingNotificationId()) return;
    this.departmentNotifyDialogVisible.set(visible);
    if (!visible) this.selectedDepartmentNotifyRow.set(null);
  }

  protected onConfirmDepartmentNotify(): void {
    const row = this.selectedDepartmentNotifyRow();
    if (!row) return;
    this.markDepartmentNotified(row);
  }

  protected onCopyParentMessage(): void {
    const row = this.selectedNotifyRow();
    const message = this.parentMessage();
    if (!row || !message.trim() || this.isCopyingParentMessage()) return;

    this.errorMessage.set('');
    this.isCopyingParentMessage.set(true);

    this.copyText(message)
      .then(() => {
        this.billsApi
          .markParentMessageSent([row.id])
          .pipe(finalize(() => this.isCopyingParentMessage.set(false)))
          .subscribe((res) => {
            if (!res.ok) {
              this.errorMessage.set(this.toUserMessage(res.message) || '家長通知狀態更新失敗。');
              return;
            }

            this.notifyDialogVisible.set(false);
            this.selectedNotifyRow.set(null);
            this.parentMessage.set('');
            this.fetchBills();
          });
      })
      .catch(() => {
        this.isCopyingParentMessage.set(false);
        this.errorMessage.set('複製失敗，請手動選取文字複製。');
      });
  }

  private onViewBill(row: BillRow): void {
    const studentId = this.studentId();
    if (!studentId) {
      console.warn('[StudentBillQueryPage] studentId is missing.');
      return;
    }

    void this.router.navigate(['/students', studentId, 'bills', row.id]);
  }

  private onEditBill(row: BillRow): void {
    const studentId = this.studentId();
    if (!studentId) {
      console.warn('[StudentBillQueryPage] studentId is missing.');
      return;
    }

    void this.router.navigate(['/students', studentId, 'bills', row.id, 'edit']);
  }

  private onOpenPrintDialog(row: BillRow): void {
    this.errorMessage.set('');
    this.selectedPrintRow.set(row);
    this.printDialogVisible.set(true);
  }

  private onNotify(row: BillRow): void {
    if (this.isHeadquarters()) {
      this.openDepartmentHistory(row);
      return;
    }

    if (!row.isBranchNotified) return;
    this.onOpenNotifyDialog(row);
  }

  private openDepartmentHistory(row: BillRow): void {
    this.selectedDepartmentNotifyRow.set(row);
    this.departmentNotifications.set([]);
    this.departmentHistoryLoaded.set(false);
    this.departmentNotifyDialogVisible.set(true);
    this.billsApi.getDepartmentNotifications(row.id).subscribe({
      next: (items) => {
        if (this.selectedDepartmentNotifyRow()?.id === row.id) {
          this.departmentNotifications.set(items);
          this.departmentHistoryLoaded.set(true);
        }
      },
      error: () => {
        if (this.selectedDepartmentNotifyRow()?.id === row.id)
          this.errorMessage.set('無法載入分部通知紀錄。');
      },
    });
  }

  private markDepartmentNotified(row: BillRow): void {
    if (!row.id || this.updatingNotificationId()) return;

    this.errorMessage.set('');
    this.updatingNotificationId.set(row.id);
    this.billsApi
      .markDepartmentMessageSent([row.id])
      .pipe(finalize(() => this.updatingNotificationId.set(null)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(this.toUserMessage(res.message) || '分部通知狀態更新失敗。');
          return;
        }

        this.departmentNotifyDialogVisible.set(false);
        this.selectedDepartmentNotifyRow.set(null);
        this.fetchBills();
      });
  }

  private onOpenNotifyDialog(row: BillRow): void {
    this.errorMessage.set('');
    this.selectedNotifyRow.set(row);
    this.parentMessage.set('');
    this.notifyDialogVisible.set(true);
    this.isLoadingParentMessage.set(true);

    this.billsApi
      .getParentPaymentMessage(row.id)
      .pipe(finalize(() => this.isLoadingParentMessage.set(false)))
      .subscribe((res) => {
        if (!res.ok || res.data == null) {
          this.errorMessage.set(this.toUserMessage(res.message) || '家長通知文字載入失敗。');
          return;
        }

        this.parentMessage.set(res.data);
      });
  }

  private exportSelectedBillFile(type: 'receipt' | 'tuitionFee'): void {
    const row = this.selectedPrintRow();
    if (!row || this.isPrinting()) return;

    this.errorMessage.set('');
    this.isPrinting.set(true);

    const request$ =
      type === 'receipt'
        ? this.billsApi.exportReceiptFile([row.id])
        : this.billsApi.exportTuitionFeeFile([row.id]);

    request$.pipe(finalize(() => this.isPrinting.set(false))).subscribe((res) => {
      if (!res.ok || !res.blob) {
        this.errorMessage.set(this.toUserMessage(res.message) || '檔案產生失敗，請稍後再試。');
        return;
      }

      const prefix = type === 'receipt' ? '收據' : '繳費單';
      this.downloadBlob(res.blob, this.withRowFileName(prefix, row, res.fileName));
      this.printDialogVisible.set(false);
      this.selectedPrintRow.set(null);
    });
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  private withRowFileName(prefix: string, row: BillRow, fallback: string): string {
    const ext = fallback.includes('.') ? fallback.slice(fallback.lastIndexOf('.')) : '';
    const studentName = this.toSafeFilePart(row.studentName || this.studentName());
    const deadline = this.toSafeFilePart(row.paymentDeadline.replace(/\s+/g, '-'));
    return `${prefix}-${studentName}-${deadline || row.id}${ext}`;
  }

  private toSafeFilePart(value: string): string {
    return value
      .trim()
      .replace(/[\\/?*[\]:"]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 80);
  }

  private bootstrapStudent(): void {
    const id = this.studentId();
    if (!id) return;

    this.studentsApi
      .getStudent(id)
      .subscribe((res: { ok: boolean; data: { name?: string } | null }) => {
        if (res.ok && res.data?.name?.trim()) {
          this.studentName.set(res.data.name.trim());
        }
      });
  }

  private fetchBills(): void {
    const studentId = this.studentId();
    if (!studentId) {
      this.rows.set([]);
      this.errorMessage.set('缺少學生 ID，無法查詢繳費單。');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    const f = this.filters();

    this.billsApi
      .listBills({
        page: this.pageIndex(),
        size: this.pageSize(),
        sortBy: this.sortBy(),
        direction: this.direction(),
        studentId,
        status: f.status ?? null,
        branchNotified: this.isHeadquarters() ? (f.notified ?? null) : null,
        parentNotified: this.isHeadquarters() ? null : (f.notified ?? null),
        paymentTimeStart: this.toApiDateTime(f.paymentTimeStart ?? null, false),
        paymentTimeEnd: this.toApiDateTime(f.paymentTimeEnd ?? null, true),
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe(
        (res: {
          ok: boolean;
          message: string;
          page: {
            totalElements: number;
            totalPages: number;
            content: BillListItem[];
          } | null;
        }) => {
          if (!res.ok || !res.page) {
            this.rows.set([]);
            this.totalElements.set(0);
            this.totalPages.set(0);
            this.errorMessage.set(
              this.toUserMessage(res.message) || '繳費單資料載入失敗，請稍後再試。',
            );
            return;
          }

          this.totalElements.set(res.page.totalElements ?? 0);
          this.totalPages.set(res.page.totalPages ?? 0);

          const mapped: BillRow[] = (res.page.content ?? []).map((item: BillListItem) =>
            this.mapToRow(item),
          );

          this.rows.set(mapped);
        },
      );
  }

  private mapToRow(item: BillListItem): BillRow {
    const subjectSummary = (item.billItems ?? [])
      .map((x: BillItemSummary) => {
        const subjectName = x.subjectName ?? '-';
        const methodName = x.teachingMethodName ?? '-';
        const numberOfClasses = x.numberOfClasses ?? 0;
        return `${subjectName}/${methodName}/${numberOfClasses}堂`;
      })
      .join('、');

    return {
      id: item.id,
      studentName: item.studentName ?? '-',
      studentGradeName: item.studentGradeName ?? '-',
      subjectCount: String(item.subjectCount ?? 0),
      subjectSummary: subjectSummary || '-',
      totalNumberOfClasses: String(item.totalNumberOfClasses ?? 0),
      paymentTime: this.formatDateTime(item.paymentTime),
      paymentDeadline: this.formatDateTime(item.paymentDeadline),
      status: item.status ?? '-',
      branchNotified: item.branchNotified ? '已通知' : '未通知',
      parentNotified: item.parentNotified ? '已通知' : '未通知',
      isBranchNotified: Boolean(item.branchNotified),
    };
  }

  private async copyText(value: string): Promise<void> {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }

    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();

    try {
      const ok = document.execCommand('copy');
      if (!ok) throw new Error('copy failed');
    } finally {
      document.body.removeChild(textarea);
    }
  }

  private formatDateTime(value?: string): string {
    if (!value) return '-';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const hh = String(date.getHours()).padStart(2, '0');
    const mi = String(date.getMinutes()).padStart(2, '0');

    return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
  }

  private toApiDateTime(value: Date | null, isEndOfDay: boolean): string | null {
    if (!value) return null;

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;

    if (isEndOfDay) {
      date.setHours(23, 59, 59, 999);
    } else {
      date.setHours(0, 0, 0, 0);
    }

    return date.toISOString();
  }

  private toUserMessage(message: string | null | undefined): string {
    const raw = String(message ?? '').trim();
    if (!raw) return '';

    let m = raw
      .replace(/\(code:\s*\d+\)/gi, '')
      .replace(/\bcode\s*[:=]\s*\d+\b/gi, '')
      .replace(/\bHTTP\s*\d+\b/gi, '')
      .replace(/\|\s*detail:\s*.*$/gi, '')
      .trim();

    const upper = m.toUpperCase();

    if (upper.includes('REQUEST_FAILED')) return '連線失敗，請稍後再試。';
    if (upper.includes('UNAUTHORIZED') || upper.includes('401')) return '登入已過期，請重新登入。';
    if (upper.includes('FORBIDDEN') || upper.includes('403')) return '權限不足，無法執行此操作。';
    if (upper.includes('NOT_FOUND') || upper.includes('404')) return '找不到資料，可能已被刪除。';
    if (upper.includes('VALIDATION') || upper.includes('BAD_REQUEST') || upper.includes('400')) {
      return '資料格式不正確，請檢查查詢條件。';
    }

    if (m.length > 120) return '系統發生錯誤，請稍後再試或聯繫管理員。';
    return m;
  }
}
