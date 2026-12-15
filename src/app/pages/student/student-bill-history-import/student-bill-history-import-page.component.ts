import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';

import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { StudentTabsComponent } from '../../../../shared/ui/student-tabs/student-tabs.component';

import { BillsApiService, BillHistorySummary } from '../../../apis/bills-api.service';
import { StudentsApiService } from '../../../apis/students-api.service';

type HistoryRow = {
  id: string;
  version: number;
  createdAt: string;
  totalFee: string;
  comment: string;
};

@Component({
  selector: 'app-student-bill-history-import-page',
  standalone: true,
  imports: [CommonModule, PageTitleComponent, DataListComponent, StudentTabsComponent],
  templateUrl: './student-bill-history-import-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './student-bill-history-import-page.component.scss',
})
export class StudentBillHistoryImportPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly billsApi = inject(BillsApiService);
  private readonly studentsApi = inject(StudentsApiService);

  protected readonly studentId = signal<string | null>(
    this.route.snapshot.paramMap.get('studentId'),
  );
  protected readonly studentName = signal('學生');
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly rows = signal<HistoryRow[]>([]);

  protected readonly title = computed(() => `${this.studentName()} 匯入歷史繳費單`);

  protected readonly columns: DataListColumn<HistoryRow>[] = [
    { header: '版本', field: 'version', width: '100px' },
    { header: '建立時間', field: 'createdAt', width: '180px' },
    { header: '總金額', field: 'totalFee', width: '140px' },
    { header: '備註', field: 'comment', width: '260px' },
  ];

  protected readonly actions: DataListAction<HistoryRow>[] = [
    {
      label: '匯入',
      severity: 'success',
      onClick: (row) => this.importHistory(row),
    },
  ];

  constructor() {
    this.bootstrapStudent();
    this.fetchHistoryList();
  }

  protected onBack(): void {
    const studentId = this.studentId();
    if (!studentId) {
      void this.router.navigateByUrl('/students');
      return;
    }

    void this.router.navigate(['/students', studentId, 'bills', 'new']);
  }

  private bootstrapStudent(): void {
    const studentId = this.studentId();
    if (!studentId) return;

    this.studentsApi.getStudent(studentId).subscribe((res) => {
      if (res.ok && res.data?.name?.trim()) {
        this.studentName.set(res.data.name.trim());
      }
    });
  }

  private fetchHistoryList(): void {
    const studentId = this.studentId();
    if (!studentId) {
      this.errorMessage.set('缺少學生編號，無法載入歷史繳費單。');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.billsApi
      .getBillHistoryList(studentId)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.rows.set([]);
          this.errorMessage.set(this.toUserMessage(res.message) || '歷史繳費單載入失敗。');
          return;
        }

        this.rows.set((res.data ?? []).map((item) => this.mapToRow(item)));
      });
  }

  private importHistory(row: HistoryRow): void {
    const studentId = this.studentId();
    if (!studentId) return;

    void this.router.navigate([
      '/students',
      studentId,
      'bills',
      'new',
      'from-history',
      row.id,
      row.version,
    ]);
  }

  private mapToRow(item: BillHistorySummary): HistoryRow {
    return {
      id: item.id,
      version: item.version,
      createdAt: this.formatDateTime(item.createdAt),
      totalFee: String(item.totalFee ?? 0),
      comment: String(item.comment ?? '').trim() || '-',
    };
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

  private toUserMessage(message: string | null | undefined): string {
    const raw = String(message ?? '').trim();
    if (!raw) return '';

    const upper = raw.toUpperCase();
    if (upper.includes('REQUEST_FAILED')) return '連線失敗，請稍後再試。';
    if (upper.includes('UNAUTHORIZED') || upper.includes('401')) return '登入已過期，請重新登入。';
    if (upper.includes('FORBIDDEN') || upper.includes('403')) return '權限不足，無法執行此操作。';
    if (upper.includes('NOT_FOUND') || upper.includes('404')) return '找不到歷史資料。';

    return raw.length > 120 ? '系統發生錯誤，請稍後再試或聯繫管理員。' : raw;
  }
}
