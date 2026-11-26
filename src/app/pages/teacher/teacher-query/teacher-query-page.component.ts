import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { finalize } from 'rxjs';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';

import { TeachersApiService, TeacherItem, Direction } from '../../../apis/teachers-api.service';

import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';

type TeacherRow = {
  id: string;
  name: string;
  teacherLevelName: string;
  trainingDate: string;
  hireDate: string;
  nationalId: string;
  bankAccountText: string;
  phone: string;
  comment: string;
};

type FilterState = {
  name?: string;
  hireDateStart?: Date | null;
  hireDateEnd?: Date | null;
  trainingDateStart?: Date | null;
  trainingDateEnd?: Date | null;
};

@Component({
  selector: 'app-teacher-query-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageTitleComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
    SelectModule,
  ],
  templateUrl: './teacher-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './teacher-query-page.component.scss',
})
export class TeacherQueryPageComponent {
  private readonly api = inject(TeachersApiService);
  private readonly router = inject(Router);

  protected readonly filterFields: QueryFilterField[] = [
    { key: 'name', label: '姓名', type: 'text', placeholder: '輸入姓名' },
    { key: 'hireDateStart', label: '到職日(起)', type: 'date', placeholder: '選擇開始日期' },
    { key: 'hireDateEnd', label: '到職日(迄)', type: 'date', placeholder: '選擇結束日期' },
    {
      key: 'trainingDateStart',
      label: '研修日期(起)',
      type: 'date',
      placeholder: '選擇開始日期',
    },
    {
      key: 'trainingDateEnd',
      label: '研修日期(迄)',
      type: 'date',
      placeholder: '選擇結束日期',
    },
  ];

  protected readonly sortOptions = [
    { label: '建立時間（舊→新）', value: 'createdAt:ASC' },
    { label: '建立時間（新→舊）', value: 'createdAt:DESC' },
    { label: '姓名（A→Z）', value: 'name:ASC' },
    { label: '姓名（Z→A）', value: 'name:DESC' },
    { label: '到職日（舊→新）', value: 'hireDate:ASC' },
    { label: '到職日（新→舊）', value: 'hireDate:DESC' },
  ];

  protected readonly sortValue = signal<string>('createdAt:ASC');

  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(10);
  protected readonly totalElements = signal<number>(0);
  protected readonly totalPages = signal<number>(0);

  protected readonly isLoading = signal<boolean>(false);
  protected readonly errorMessage = signal<string>('');

  protected readonly rows = signal<TeacherRow[]>([]);
  private readonly filters = signal<FilterState>({});

  protected readonly columns: DataListColumn<TeacherRow>[] = [
    { header: '姓名', field: 'name', width: '120px' },
    { header: '講師級別', field: 'teacherLevelName', width: '120px' },
    { header: '研修日期', field: 'trainingDate', width: '130px' },
    { header: '到職日', field: 'hireDate', width: '130px' },
    { header: '身分證字號', field: 'nationalId', width: '150px' },
    { header: '銀行帳戶', field: 'bankAccountText', width: '220px' },
    { header: '聯絡電話', field: 'phone', width: '140px' },
    { header: '備註', field: 'comment', width: '180px' },
  ];

  protected readonly actions: DataListAction<TeacherRow>[] = [
    { label: '查看', severity: 'info', onClick: (row) => this.onView(row) },
    { label: '修改', severity: 'success', onClick: (row) => this.onEdit(row) },
    {
      label: '時薪試算',
      severity: 'help',
      onClick: (row) => void this.router.navigate(['/teachers', row.id, 'wage']),
    },
  ];

  protected readonly pageInfoText = computed(() => {
    const total = this.totalElements();
    const tp = this.totalPages();
    const p = this.pageIndex() + 1;
    if (!total) return '第 0 / 0 頁｜共 0 筆';
    return `第 ${p} / ${tp} 頁｜共 ${total} 筆`;
  });

  constructor() {
    this.fetchTeachers();
  }

  protected onAddTeacher(): void {
    void this.router.navigateByUrl('/teachers/new');
  }

  protected onSearch(filter: Record<string, any>): void {
    const next: FilterState = {
      name: (filter?.['name'] ?? '').trim() || undefined,
      hireDateStart: (filter?.['hireDateStart'] ?? null) as Date | null,
      hireDateEnd: (filter?.['hireDateEnd'] ?? null) as Date | null,
      trainingDateStart: (filter?.['trainingDateStart'] ?? null) as Date | null,
      trainingDateEnd: (filter?.['trainingDateEnd'] ?? null) as Date | null,
    };

    this.filters.set(next);
    this.pageIndex.set(0);
    this.fetchTeachers();
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
    this.fetchTeachers();
  }

  protected onSortChange(v: string): void {
    this.sortValue.set(v);
    this.pageIndex.set(0);
    this.fetchTeachers();
  }

  protected onPageChange(ev: PaginatorState): void {
    const nextPage = ev.page ?? 0;
    const nextRows = ev.rows ?? this.pageSize();

    this.pageIndex.set(nextPage);
    this.pageSize.set(nextRows);
    this.fetchTeachers();
  }

  private onView(row: TeacherRow): void {
    void this.router.navigateByUrl(`/teachers/${row.id}`);
  }

  private onEdit(row: TeacherRow): void {
    void this.router.navigateByUrl(`/teachers/${row.id}/edit`);
  }

  private fetchTeachers(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const { sortBy, direction } = this.parseSort(this.sortValue());
    const page = this.pageIndex();
    const size = this.pageSize();

    this.api
      .list({ page, size, sortBy, direction })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.page) {
          this.rows.set([]);
          this.totalElements.set(0);
          this.totalPages.set(0);
          this.errorMessage.set(
            this.toUserMessage(res.message) || '老師資料載入失敗，請稍後再試。',
          );
          return;
        }

        const pageData = res.page;

        let mapped = (pageData.content ?? []).map((t: TeacherItem) => this.mapToRow(t));
        mapped = this.applyClientFilter(mapped, this.filters());

        this.rows.set(mapped);
        this.totalElements.set(pageData.totalElements ?? 0);
        this.totalPages.set(pageData.totalPages ?? 0);
      });
  }

  private applyClientFilter(rows: TeacherRow[], f: FilterState): TeacherRow[] {
    const name = (f.name ?? '').toLowerCase();

    return rows.filter((r) => {
      if (name && !r.name.toLowerCase().includes(name)) return false;

      if (!this.inDateRange(r.hireDate, f.hireDateStart ?? null, f.hireDateEnd ?? null)) {
        return false;
      }

      if (
        !this.inDateRange(r.trainingDate, f.trainingDateStart ?? null, f.trainingDateEnd ?? null)
      ) {
        return false;
      }

      return true;
    });
  }

  private inDateRange(value: string, start: Date | null, end: Date | null): boolean {
    if (!value || value === '-') return !(start || end);

    const date = this.toDateOnly(value);
    if (!date) return true;

    if (start) {
      const startDate = new Date(start);
      startDate.setHours(0, 0, 0, 0);
      if (date < startDate) return false;
    }

    if (end) {
      const endDate = new Date(end);
      endDate.setHours(23, 59, 59, 999);
      if (date > endDate) return false;
    }

    return true;
  }

  private toDateOnly(value: string): Date | null {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d;
  }

  private mapToRow(t: TeacherItem): TeacherRow {
    return {
      id: t.id,
      name: t.name ?? '-',
      teacherLevelName: t.teacherLevelName ?? '-',
      trainingDate: this.formatDate(t.trainingDate),
      hireDate: this.formatDate(t.hireDate),
      nationalId: t.nationalId ?? '-',
      bankAccountText: this.formatBankAccount(t.bankCode, t.bankAccount),
      phone: t.phone ?? '-',
      comment: (t.comment ?? '').trim() || '-',
    };
  }

  private formatBankAccount(bankCode?: string, bankAccount?: string): string {
    const code = String(bankCode ?? '').trim();
    const account = String(bankAccount ?? '').trim();

    if (code && account) return `(${code})${account}`;
    return account || code || '-';
  }

  private formatDate(iso: string | null | undefined): string {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}/${mm}/${dd}`;
  }

  private parseSort(v: string): { sortBy: string; direction: Direction } {
    const [sortByRaw, dirRaw] = (v ?? 'createdAt:ASC').split(':');
    const sortBy = sortByRaw || 'createdAt';
    const direction = (dirRaw?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC') as Direction;
    return { sortBy, direction };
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
