import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';

import {
  TuitionFeesApiService,
  TuitionFeeVersionDto,
} from '../../../apis/tuition-fees-api.service';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';

type FilterState = {
  name?: string;
  effectiveDateStart?: Date | null;
  effectiveDateEnd?: Date | null;
};

type SortKey = 'effectiveDate' | 'name' | 'createdAt' | 'updatedAt';
type SortDirection = 'ASC' | 'DESC';

type TuitionDraftVersionRow = {
  id: string;
  name: string;
  effectiveDate: string;
  comment: string;
  createdAt: string;
  updatedAt: string;
};

@Component({
  selector: 'app-tuition-draft-query-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    PaginatorModule,
    QueryFilterComponent,
    DataListComponent,
  ],
  templateUrl: './tuition-draft-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './tuition-draft-query-page.component.scss',
})
export class TuitionDraftQueryPageComponent {
  private readonly router = inject(Router);
  private readonly tuitionFeesApi = inject(TuitionFeesApiService);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  private readonly filters = signal<FilterState>({});
  private readonly versions = signal<TuitionFeeVersionDto[]>([]);

  protected readonly sortOptions = [
    { label: '生效日期（新→舊）', value: 'effectiveDate:DESC' },
    { label: '生效日期（舊→新）', value: 'effectiveDate:ASC' },
    { label: '版本名稱（A→Z）', value: 'name:ASC' },
    { label: '版本名稱（Z→A）', value: 'name:DESC' },
    { label: '建立時間（新→舊）', value: 'createdAt:DESC' },
    { label: '建立時間（舊→新）', value: 'createdAt:ASC' },
    { label: '修改時間（新→舊）', value: 'updatedAt:DESC' },
    { label: '修改時間（舊→新）', value: 'updatedAt:ASC' },
  ];

  protected readonly sortValue = signal<string>('effectiveDate:DESC');
  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(10);

  protected readonly filterFields = computed<QueryFilterField[]>(() => [
    {
      key: 'name',
      label: '版本名稱',
      type: 'text',
      placeholder: '請輸入版本名稱',
    },
    {
      key: 'effectiveDateStart',
      label: '生效日期(起)',
      type: 'date',
      placeholder: '選擇開始日期',
    },
    {
      key: 'effectiveDateEnd',
      label: '生效日期(迄)',
      type: 'date',
      placeholder: '選擇結束日期',
    },
  ]);

  protected readonly filterValues = computed<Record<string, unknown>>(() => ({
    name: this.filters().name ?? '',
    effectiveDateStart: this.filters().effectiveDateStart ?? null,
    effectiveDateEnd: this.filters().effectiveDateEnd ?? null,
  }));

  protected readonly columns: DataListColumn<TuitionDraftVersionRow>[] = [
    { header: '版本名稱', field: 'name', width: '180px' },
    { header: '生效日期', field: 'effectiveDate', width: '140px' },
    { header: '備註', field: 'comment', width: '260px' },
    { header: '建立時間', field: 'createdAt', width: '180px' },
    { header: '修改時間', field: 'updatedAt', width: '180px' },
  ];

  protected readonly actions: DataListAction<TuitionDraftVersionRow>[] = [
    {
      label: '查看工作底稿',
      severity: 'info',
      onClick: (row) => this.onViewContent(row),
    },
    {
      label: '修改',
      severity: 'success',
      onClick: (row) => this.onEdit(row),
    },
  ];

  private readonly filteredRows = computed<TuitionDraftVersionRow[]>(() => {
    const { name, effectiveDateStart, effectiveDateEnd } = this.filters();
    const keyword = name?.trim().toLowerCase() ?? '';
    const { sortBy, direction } = this.parseSort(this.sortValue());
    const factor = direction === 'DESC' ? -1 : 1;

    return this.versions()
      .filter((item) => {
        if (keyword && !item.name.toLowerCase().includes(keyword)) {
          return false;
        }

        const effectiveDate = new Date(`${item.effectiveDate}T00:00:00`);
        if (Number.isNaN(effectiveDate.getTime())) {
          return false;
        }

        if (effectiveDateStart) {
          const start = new Date(effectiveDateStart);
          start.setHours(0, 0, 0, 0);

          if (effectiveDate < start) {
            return false;
          }
        }

        if (effectiveDateEnd) {
          const end = new Date(effectiveDateEnd);
          end.setHours(23, 59, 59, 999);

          if (effectiveDate > end) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => this.compareVersions(a, b, sortBy) * factor)
      .map((item) => ({
        id: item.id,
        name: item.name,
        effectiveDate: item.effectiveDate,
        comment: item.comment?.trim() || '-',
        createdAt: this.formatDateTime(item.createdAt),
        updatedAt: this.formatDateTime(item.updatedAt),
      }));
  });

  protected readonly totalElements = computed(() => this.filteredRows().length);

  protected readonly totalPages = computed(() => {
    const total = this.totalElements();
    return total ? Math.ceil(total / this.pageSize()) : 0;
  });

  protected readonly rows = computed<TuitionDraftVersionRow[]>(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });

  protected readonly pageInfoText = computed(() => {
    const total = this.totalElements();
    const totalPages = this.totalPages();
    if (!total) return '第 0 / 0 頁｜共 0 筆';
    return `第 ${this.pageIndex() + 1} / ${totalPages} 頁｜共 ${total} 筆`;
  });

  constructor() {
    this.loadVersions();
  }

  protected onSearch(filter: Record<string, unknown>): void {
    this.filters.set({
      name: String(filter['name'] ?? ''),
      effectiveDateStart: (filter['effectiveDateStart'] ?? null) as Date | null,
      effectiveDateEnd: (filter['effectiveDateEnd'] ?? null) as Date | null,
    });
    this.pageIndex.set(0);
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
  }

  protected onSortChange(value: string): void {
    this.sortValue.set(value || 'effectiveDate:DESC');
    this.pageIndex.set(0);
  }

  protected onPageChange(ev: PaginatorState): void {
    this.pageIndex.set(ev.page ?? 0);
    this.pageSize.set(ev.rows ?? this.pageSize());
  }

  protected onCreate(): void {
    void this.router.navigateByUrl('/tuition-drafts/new');
  }

  protected reload(): void {
    this.loadVersions();
  }

  private onViewContent(row: TuitionDraftVersionRow): void {
    void this.router.navigate(['/tuition-drafts', row.id, 'content']);
  }

  private onEdit(row: TuitionDraftVersionRow): void {
    void this.router.navigate(['/tuition-drafts', row.id, 'edit']);
  }

  private loadVersions(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.tuitionFeesApi.getVersions(0, 1000).subscribe({
      next: (page) => {
        this.versions.set(page.content ?? []);
        this.isLoading.set(false);
      },
      error: (error) => {
        this.versions.set([]);
        this.isLoading.set(false);
        this.errorMessage.set(error?.error?.message || '學費工作底稿版本載入失敗。');
      },
    });
  }

  private formatDateTime(value: string): string {
    if (!value) return '-';

    const [date = '', time = ''] = value.split('T');
    const normalizedTime = time.slice(0, 8);

    return normalizedTime ? `${date} ${normalizedTime}` : date || '-';
  }

  private parseSort(value: string): { sortBy: SortKey; direction: SortDirection } {
    const [sortByRaw, directionRaw] = (value || 'effectiveDate:DESC').split(':');
    const sortBy = this.toSortKey(sortByRaw);
    const direction: SortDirection = directionRaw?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    return { sortBy, direction };
  }

  private toSortKey(value: string | undefined): SortKey {
    switch (value) {
      case 'name':
      case 'createdAt':
      case 'updatedAt':
      case 'effectiveDate':
        return value;
      default:
        return 'effectiveDate';
    }
  }

  private compareVersions(
    a: TuitionFeeVersionDto,
    b: TuitionFeeVersionDto,
    sortBy: SortKey,
  ): number {
    if (sortBy === 'name') {
      return a.name.localeCompare(b.name, 'zh-Hant');
    }

    return this.toDateTime(a[sortBy]) - this.toDateTime(b[sortBy]);
  }

  private toDateTime(value: string): number {
    const normalized = value.includes('T') ? value : `${value}T00:00:00`;
    const timestamp = Date.parse(normalized);

    return Number.isNaN(timestamp) ? 0 : timestamp;
  }
}
