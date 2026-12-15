import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { FrontendAccessService } from '../../../../shared/security/frontend-access.service';

import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';

import {
  BillsApiService,
  BillItemSummary,
  BillListItem,
  DepartmentNotification,
} from '../../../apis/bills-api.service';

type QuickFilterKey = 'all' | 'unpaid' | 'soon' | 'overdue' | 'paid';

type PaymentDashboardRow = {
  id: string;
  studentId: string | null;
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
  studentName?: string | null;
  status?: string | null;
  notified?: boolean | null;
  paymentTimeStart?: Date | null;
  paymentTimeEnd?: Date | null;
};

@Component({
  selector: 'app-payment-dashboard-page',
  standalone: true,
  imports: [
    CommonModule,
    PageTitleComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
    DialogModule,
    ButtonModule,
    TextareaModule,
  ],
  templateUrl: './payment-dashboard-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './payment-dashboard-page.component.scss',
})
export class PaymentDashboardPageComponent {
  private readonly router = inject(Router);
  private readonly billsApi = inject(BillsApiService);
  private readonly frontendAccess = inject(FrontendAccessService);

  protected readonly isLoading = signal(false);
  protected readonly isPrinting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly printDialogVisible = signal(false);
  protected readonly selectedPrintRows = signal<PaymentDashboardRow[]>([]);
  protected readonly selectedBillIds = signal<string[]>([]);
  protected readonly notifyDialogVisible = signal(false);
  protected readonly selectedNotifyRow = signal<PaymentDashboardRow | null>(null);
  protected readonly parentMessage = signal('');
  protected readonly isLoadingParentMessage = signal(false);
  protected readonly isCopyingParentMessage = signal(false);
  protected readonly departmentNotifyDialogVisible = signal(false);
  protected readonly departmentNotifications = signal<DepartmentNotification[]>([]);
  protected readonly departmentHistoryLoaded = signal(false);
  protected readonly selectedDepartmentNotifyRow = signal<PaymentDashboardRow | null>(null);
  protected readonly updatingNotificationId = signal<string | null>(null);
  protected readonly isHeadquarters = this.frontendAccess.isHeadquarters;

  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly totalElements = signal(0);
  protected readonly totalPages = signal(0);

  private readonly sortBy = signal('createdAt');
  private readonly direction = signal<'ASC' | 'DESC'>('ASC');

  private readonly filters = signal<FilterState>({});
  protected readonly quickFilter = signal<QuickFilterKey>('all');

  protected readonly rows = signal<PaymentDashboardRow[]>([]);
  protected readonly summaryRows = signal<PaymentDashboardRow[]>([]);

  protected readonly filterFields = computed<QueryFilterField[]>(() => [
    {
      key: 'studentName',
      label: '學生',
      type: 'text',
      placeholder: '輸入學生姓名',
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
  ]);

  protected readonly columns = computed<DataListColumn<PaymentDashboardRow>[]>(() => [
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

  protected readonly actions = computed<DataListAction<PaymentDashboardRow>[]>(() => [
    {
      label: '查看',
      severity: 'info',
      onClick: (row) => this.onViewBill(row),
    },
    {
      label: '修改',
      severity: 'success',
      onClick: (row) => this.onEditBill(row),
    },
    {
      label: '列印',
      severity: 'warning',
      onClick: (row) => this.onOpenPrintDialog(row),
    },
    {
      label: this.isHeadquarters() ? '通知分部' : '通知家長',
      severity: 'help',
      onClick: (row) => this.onNotify(row),
      disabled: (row) =>
        this.updatingNotificationId() === row.id ||
        (this.isHeadquarters() ? row.isBranchNotified : !row.isBranchNotified),
      disabledReason: (row) => {
        if (this.isHeadquarters() && row.isBranchNotified) return '已通知分部';
        if (!this.isHeadquarters() && !row.isBranchNotified) return '總部尚未通知分部';
        return '';
      },
    },
    {
      label: '分部通知紀錄',
      severity: 'secondary',
      onClick: (row) => this.openDepartmentHistory(row),
      disabled: (row) => !row.isBranchNotified,
    },
  ]);

  protected readonly unpaidCount = computed(
    () => this.summaryRows().filter((x) => x.status === '未繳費').length,
  );

  protected readonly paidCount = computed(
    () => this.summaryRows().filter((x) => x.status === '已繳費').length,
  );

  protected readonly expiringSoonCount = computed(() => {
    const now = Date.now();
    const deadlineLimit = now + 3 * 24 * 60 * 60 * 1000;

    return this.summaryRows().filter((x) => {
      if (x.status === '已繳費') return false;
      const deadline = this.parseDateTime(x.paymentDeadline);
      if (!deadline) return false;
      const time = deadline.getTime();
      return time >= now && time <= deadlineLimit;
    }).length;
  });

  protected readonly overdueCount = computed(() => {
    const now = Date.now();

    return this.summaryRows().filter((x) => {
      if (x.status === '已繳費') return false;
      const deadline = this.parseDateTime(x.paymentDeadline);
      if (!deadline) return false;
      return deadline.getTime() < now;
    }).length;
  });

  protected readonly pageInfoText = computed(() => {
    const total = this.totalElements();
    const totalPages = this.totalPages();
    const page = this.pageIndex() + 1;
    if (!total) return '第 0 / 0 頁｜共 0 筆';
    return `第 ${page} / ${totalPages} 頁｜共 ${total} 筆`;
  });

  protected readonly selectedCount = computed(() => this.selectedBillIds().length);

  protected readonly printDialogTitle = computed(() => {
    const rows = this.selectedPrintRows();
    if (rows.length === 1) return rows[0].studentName || '-';
    return `已選取 ${rows.length} 筆繳費單`;
  });

  protected readonly printDialogSubtitle = computed(() => {
    const rows = this.selectedPrintRows();
    if (rows.length === 1) return `繳費期限：${rows[0].paymentDeadline || '-'}`;
    return '批次列印會將選取的繳費單合併匯出。';
  });

  constructor() {
    this.frontendAccess.load().subscribe(() => {
      this.fetchBills();
      this.fetchSummaryRows();
    });
  }

  protected onSearch(filter: Record<string, unknown>): void {
    this.filters.set({
      studentName: (filter['studentName'] ?? null) as string | null,
      status: (filter['status'] ?? null) as string | null,
      notified: (filter['notified'] ?? null) as boolean | null,
      paymentTimeStart: (filter['paymentTimeStart'] ?? null) as Date | null,
      paymentTimeEnd: (filter['paymentTimeEnd'] ?? null) as Date | null,
    });

    this.quickFilter.set('all');
    this.pageIndex.set(0);
    this.clearSelection();
    this.fetchBills();
  }

  protected onReset(): void {
    this.filters.set({});
    this.quickFilter.set('all');
    this.pageIndex.set(0);
    this.clearSelection();
    this.fetchBills();
  }

  protected onPageChange(ev: PaginatorState): void {
    this.pageIndex.set(ev.page ?? 0);
    this.pageSize.set(ev.rows ?? 10);
    this.clearSelection();
    this.fetchBills();
  }

  protected onQuickFilterChange(key: QuickFilterKey): void {
    this.quickFilter.set(key);
    this.pageIndex.set(0);
    this.clearSelection();

    const current = this.filters();

    if (key === 'paid') {
      this.filters.set({
        ...current,
        status: '已繳費',
      });
    } else if (key === 'unpaid') {
      this.filters.set({
        ...current,
        status: '未繳費',
      });
    } else {
      this.filters.set({
        ...current,
        status: null,
      });
    }

    this.fetchBills();
  }

  protected isQuickFilterActive(key: QuickFilterKey): boolean {
    return this.quickFilter() === key;
  }

  protected onPrintDialogVisibleChange(visible: boolean): void {
    this.printDialogVisible.set(visible);
    if (!visible && !this.isPrinting()) {
      this.selectedPrintRows.set([]);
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

  protected onSelectedBillIdsChange(ids: string[]): void {
    const visibleIds = new Set(this.rows().map((row) => row.id));
    this.selectedBillIds.set(ids.filter((id) => visibleIds.has(id)));
  }

  protected onOpenBatchPrintDialog(): void {
    const selectedRows = this.selectedRows();
    if (!selectedRows.length) {
      this.errorMessage.set('請先勾選要批次列印的繳費單。');
      return;
    }

    this.errorMessage.set('');
    this.selectedPrintRows.set(selectedRows);
    this.printDialogVisible.set(true);
  }

  protected onClearSelection(): void {
    this.clearSelection();
  }

  private onViewBill(row: PaymentDashboardRow): void {
    console.log('[PaymentDashboard] view row =', row);

    if (!row.studentId || !row.id) {
      this.errorMessage.set('缺少學生 ID 或繳費單 ID，無法前往查看頁。');
      return;
    }

    void this.router.navigate(['/students', row.studentId, 'bills', row.id]);
  }

  private onEditBill(row: PaymentDashboardRow): void {
    console.log('[PaymentDashboard] edit row =', row);

    if (!row.studentId || !row.id) {
      this.errorMessage.set('缺少學生 ID 或繳費單 ID，無法前往修改頁。');
      return;
    }

    void this.router.navigate(['/students', row.studentId, 'bills', row.id, 'edit']);
  }

  private onOpenPrintDialog(row: PaymentDashboardRow): void {
    if (!row.id) {
      this.errorMessage.set('缺少繳費單 ID，無法列印。');
      return;
    }

    this.errorMessage.set('');
    this.selectedPrintRows.set([row]);
    this.printDialogVisible.set(true);
  }

  private onNotify(row: PaymentDashboardRow): void {
    if (this.isHeadquarters()) {
      this.openDepartmentHistory(row);
      return;
    }

    if (!row.isBranchNotified) return;
    this.onOpenNotifyDialog(row);
  }

  private openDepartmentHistory(row: PaymentDashboardRow): void {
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

  private markDepartmentNotified(row: PaymentDashboardRow): void {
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

  private onOpenNotifyDialog(row: PaymentDashboardRow): void {
    if (!row.id) {
      this.errorMessage.set('缺少繳費單 ID，無法產生通知文字。');
      return;
    }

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
    const rows = this.selectedPrintRows();
    if (!rows.length || this.isPrinting()) return;

    this.errorMessage.set('');
    this.isPrinting.set(true);
    const idList = rows.map((row) => row.id);

    const request$ =
      type === 'receipt'
        ? this.billsApi.exportReceiptFile(idList)
        : this.billsApi.exportTuitionFeeFile(idList);

    request$.pipe(finalize(() => this.isPrinting.set(false))).subscribe((res) => {
      if (!res.ok || !res.blob) {
        this.errorMessage.set(this.toUserMessage(res.message) || '檔案產生失敗，請稍後再試。');
        return;
      }

      const prefix = type === 'receipt' ? '收據' : '繳費單';
      this.downloadBlob(res.blob, this.withRowsFileName(prefix, rows, res.fileName));
      this.printDialogVisible.set(false);
      this.selectedPrintRows.set([]);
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

  private withRowsFileName(prefix: string, rows: PaymentDashboardRow[], fallback: string): string {
    const ext = fallback.includes('.') ? fallback.slice(fallback.lastIndexOf('.')) : '';
    if (rows.length > 1) return `${prefix}-批次-${rows.length}筆${ext}`;

    const row = rows[0];
    const studentName = this.toSafeFilePart(row.studentName);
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

  private fetchBills(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const f = this.filters();

    this.billsApi
      .listBills({
        page: this.pageIndex(),
        size: this.pageSize(),
        sortBy: this.sortBy(),
        direction: this.direction(),
        studentName: f.studentName ?? null,
        status: this.normalizeApiStatus(f.status),
        branchNotified: this.isHeadquarters() ? (f.notified ?? null) : null,
        parentNotified: this.isHeadquarters() ? null : (f.notified ?? null),
        isExpired: this.quickFilter() === 'overdue' ? true : null,
        isExpiredSoon: this.quickFilter() === 'soon' ? true : null,
        paymentTimeStart: this.toApiDateTime(f.paymentTimeStart ?? null, false),
        paymentTimeEnd: this.toApiDateTime(f.paymentTimeEnd ?? null, true),
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.page) {
          this.rows.set([]);
          this.totalElements.set(0);
          this.totalPages.set(0);
          this.errorMessage.set(
            this.toUserMessage(res.message) || '繳費儀表板資料載入失敗，請稍後再試。',
          );
          return;
        }

        const mapped = (res.page.content ?? []).map((item) => this.mapToRow(item));

        this.rows.set(mapped);

        // 先保留 API 回傳的分頁資訊，不要用前端篩選後結果覆蓋
        this.totalElements.set(res.page.totalElements ?? 0);
        this.totalPages.set(res.page.totalPages ?? 0);

        this.fetchSummaryRows();
      });
  }

  private selectedRows(): PaymentDashboardRow[] {
    const selected = new Set(this.selectedBillIds());
    return this.rows().filter((row) => selected.has(row.id));
  }

  private clearSelection(): void {
    this.selectedBillIds.set([]);
    this.selectedPrintRows.set([]);
    this.printDialogVisible.set(false);
  }

  protected readonly filterValues = computed(() => ({
    studentName: this.filters().studentName ?? null,
    status: this.filters().status ?? null,
    notified: this.filters().notified ?? null,
    paymentTimeStart: this.filters().paymentTimeStart ?? null,
    paymentTimeEnd: this.filters().paymentTimeEnd ?? null,
  }));

  private fetchSummaryRows(): void {
    this.billsApi
      .listBills({
        page: 0,
        size: 999,
        sortBy: this.sortBy(),
        direction: this.direction(),
      })
      .subscribe((res) => {
        if (!res.ok || !res.page) {
          this.summaryRows.set([]);
          return;
        }

        this.summaryRows.set((res.page.content ?? []).map((item) => this.mapToRow(item)));
      });
  }

  private normalizeApiStatus(status: string | null | undefined): string | null {
    if (!status) return null;
    return status;
  }

  private mapToRow(item: BillListItem): PaymentDashboardRow {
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
      studentId: item.studentId ?? null,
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

  private parseDateTime(value?: string): Date | null {
    if (!value || value === '-') return null;
    const normalized = value.replace(/\//g, '-');
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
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
