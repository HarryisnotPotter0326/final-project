import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';

import { DepartmentItem, UsersApiService } from '../../../apis/users-api.service';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';

type DepartmentRow = {
  id: string;
  name: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
  comment: string;
};

type FilterState = {
  name?: string;
};

@Component({
  selector: 'app-department-query-page',
  standalone: true,
  imports: [
    CommonModule,
    PageTitleComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
  ],
  templateUrl: './department-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './department-query-page.component.scss',
})
export class DepartmentQueryPageComponent {
  private readonly api = inject(UsersApiService);
  private readonly router = inject(Router);

  protected readonly filterFields: QueryFilterField[] = [
    { key: 'name', label: '分部名稱', type: 'text', placeholder: '輸入分部名稱' },
  ];

  protected readonly sortOptions = [
    { label: '名稱（A→Z）', value: 'name:ASC' },
    { label: '名稱（Z→A）', value: 'name:DESC' },
  ];

  protected readonly sortBy = signal<string>('name');
  protected readonly direction = signal<'ASC' | 'DESC'>('ASC');

  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(10);
  protected readonly totalElements = signal<number>(0);
  protected readonly totalPages = signal<number>(0);

  protected readonly isLoading = signal<boolean>(false);
  protected readonly errorMessage = signal<string>('');

  protected readonly rows = signal<DepartmentRow[]>([]);
  private readonly filters = signal<FilterState>({});

  protected readonly columns: DataListColumn<DepartmentRow>[] = [
    { header: '分部名稱', field: 'name', width: '180px' },
    { header: '建立日期', field: 'createdAt', width: '180px' },
    { header: '建立人', field: 'createdBy', width: '220px' },
    { header: '修改日期', field: 'updatedAt', width: '180px' },
    { header: '修改人', field: 'updatedBy', width: '220px' },
    { header: '備註', field: 'comment', width: '220px' },
  ];

  protected readonly actions: DataListAction<DepartmentRow>[] = [
    { label: '查看', severity: 'info', onClick: (row) => this.onView(row) },
    { label: '修改', severity: 'success', onClick: (row) => this.onEdit(row) },
  ];

  protected readonly pageInfoText = computed(() => {
    const total = this.totalElements();
    const tp = this.totalPages();
    const p = this.pageIndex() + 1;
    if (!total) return '第 0 / 0 頁｜共 0 筆';
    return `第 ${p} / ${tp} 頁｜共 ${total} 筆`;
  });

  constructor() {
    this.fetchDepartments();

    effect(() => {
      this.sortBy();
      this.direction();
      this.pageIndex.set(0);
      this.fetchDepartments();
    });
  }

  protected onAddDepartment(): void {
    void this.router.navigateByUrl('/departments/new');
  }

  protected onSearch(filter: Record<string, any>): void {
    this.filters.set({
      name: (filter?.['name'] ?? '').trim() || undefined,
    });
    this.pageIndex.set(0);
    this.fetchDepartments();
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
    this.fetchDepartments();
  }

  protected onSortChange(value: string): void {
    const [sortByRaw, directionRaw] = (value ?? 'name:ASC').split(':');
    this.sortBy.set(sortByRaw || 'name');
    this.direction.set(directionRaw?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC');
  }

  protected onPageChange(ev: PaginatorState): void {
    const nextPage = ev.page ?? 0;
    const nextRows = ev.rows ?? this.pageSize();
    this.pageIndex.set(nextPage);
    this.pageSize.set(nextRows);
    this.fetchDepartments();
  }

  private onView(row: DepartmentRow): void {
    void this.router.navigateByUrl(`/departments/${row.id}`);
  }

  private onEdit(row: DepartmentRow): void {
    void this.router.navigateByUrl(`/departments/${row.id}/edit`);
  }

  private fetchDepartments(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.api
      .listDepartments({
        page: this.pageIndex(),
        size: this.pageSize(),
        sortBy: this.sortBy(),
        direction: this.direction(),
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.page) {
          this.rows.set([]);
          this.totalElements.set(0);
          this.totalPages.set(0);
          this.errorMessage.set(res.message || '分部資料載入失敗');
          return;
        }

        const pageData = res.page;
        const mapped = this.applyClientFilter(
          pageData.content.map((item: DepartmentItem) => this.toRow(item)),
          this.filters(),
        );

        this.rows.set(mapped);
        this.totalElements.set(pageData.totalElements ?? 0);
        this.totalPages.set(pageData.totalPages ?? 0);
      });
  }

  private applyClientFilter(rows: DepartmentRow[], filters: FilterState): DepartmentRow[] {
    const name = (filters.name ?? '').toLowerCase();

    return rows.filter((row) => {
      if (name && !row.name.toLowerCase().includes(name)) return false;
      return true;
    });
  }

  private toRow(item: DepartmentItem): DepartmentRow {
    return {
      id: item.id,
      name: (item.name ?? '').trim() || '-',
      createdAt: this.formatDateTime(item.createdAt),
      createdBy: (item.createdBy ?? '').trim() || '-',
      updatedAt: this.formatDateTime(item.updatedAt),
      updatedBy: (item.updatedBy ?? '').trim() || '-',
      comment: (item.comment ?? '').trim() || '-',
    };
  }

  private formatDateTime(iso: string | null | undefined): string {
    if (!iso) return '-';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '-';

    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const hh = String(date.getHours()).padStart(2, '0');
    const mi = String(date.getMinutes()).padStart(2, '0');

    return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
  }
}
