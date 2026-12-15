import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { finalize } from 'rxjs';

import { BillsApiService, DepartmentNotification } from '../../../apis/bills-api.service';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';

@Component({
  selector: 'app-department-notification-inbox-page',
  standalone: true,
  imports: [CommonModule, DataListComponent, PageTitleComponent, PaginatorModule],
  templateUrl: './department-notification-inbox-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './department-notification-inbox-page.component.scss',
})
export class DepartmentNotificationInboxPageComponent {
  private readonly api = inject(BillsApiService);
  private readonly router = inject(Router);

  protected readonly notifications = signal<DepartmentNotification[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly error = signal('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  private requestVersion = 0;
  protected readonly rows = computed(() =>
    this.notifications().slice(
      this.pageIndex() * this.pageSize(),
      (this.pageIndex() + 1) * this.pageSize(),
    ),
  );
  protected readonly pageInfoText = computed(() => {
    const total = this.notifications().length;
    if (!total) return '共 0 筆';
    const first = this.pageIndex() * this.pageSize() + 1;
    const last = Math.min((this.pageIndex() + 1) * this.pageSize(), total);
    return `顯示 ${first}–${last} 筆，共 ${total} 筆`;
  });

  protected readonly columns: DataListColumn<DepartmentNotification>[] = [
    { header: '通知內容', field: 'content', className: () => 'notification-content' },
    {
      header: '投遞時間',
      render: (row) => this.formatSentAt(row.sentAt),
      width: '170px',
    },
    { header: '狀態', field: 'status', width: '90px' },
    { header: '操作者', field: 'sentByName', width: '200px' },
  ];
  protected readonly actions: DataListAction<DepartmentNotification>[] = [
    { label: '查看繳費單', severity: 'secondary', onClick: (row) => this.openBill(row) },
  ];

  constructor() {
    this.reload();
  }

  protected reload(): void {
    const requestVersion = ++this.requestVersion;
    this.isLoading.set(true);
    this.error.set('');
    this.api
      .getDepartmentInbox()
      .pipe(
        finalize(() => {
          if (requestVersion === this.requestVersion) this.isLoading.set(false);
        }),
      )
      .subscribe({
        next: (items) => {
          if (requestVersion !== this.requestVersion) return;
          this.notifications.set(items);
          this.pageIndex.set(0);
        },
        error: () => {
          if (requestVersion === this.requestVersion)
            this.error.set('無法載入分部通知，請稍後再試。');
        },
      });
  }

  protected onPageChange(event: PaginatorState): void {
    this.pageIndex.set(event.page ?? 0);
    this.pageSize.set(event.rows ?? 10);
  }

  private openBill(notification: DepartmentNotification): void {
    void this.router.navigate(['/students', notification.studentId, 'bills', notification.billId]);
  }

  private formatSentAt(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-TW');
  }
}
