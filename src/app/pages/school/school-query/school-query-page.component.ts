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

import { Direction, SchoolItem, StudentsApiService } from '../../../apis/students-api.service';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';

type SchoolRow = {
  id: string;
  name: string;
  address: string;
  comment: string;
};

type FilterState = {
  name?: string;
  address?: string;
};

@Component({
  selector: 'app-school-query-page',
  standalone: true,
  imports: [
    CommonModule,
    PageTitleComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
  ],
  templateUrl: './school-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './school-query-page.component.scss',
})
export class SchoolQueryPageComponent {
  private readonly api = inject(StudentsApiService);
  private readonly router = inject(Router);

  protected readonly filterFields: QueryFilterField[] = [
    { key: 'name', label: '學校名稱', type: 'text', placeholder: '輸入學校名稱' },
    { key: 'address', label: '學校地址', type: 'text', placeholder: '請輸入地址' },
  ];

  protected readonly sortOptions = [
    { label: '名稱（A→Z）', value: 'name:ASC' },
    { label: '名稱（Z→A）', value: 'name:DESC' },
    { label: '地址（A→Z）', value: 'address:ASC' },
    { label: '地址（Z→A）', value: 'address:DESC' },
  ];

  protected readonly sortBy = signal<string>('name');
  protected readonly direction = signal<Direction>('ASC');

  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(10);
  protected readonly totalElements = signal<number>(0);
  protected readonly totalPages = signal<number>(0);

  protected readonly isLoading = signal<boolean>(false);
  protected readonly errorMessage = signal<string>('');

  protected readonly rows = signal<SchoolRow[]>([]);
  private readonly filters = signal<FilterState>({});

  protected readonly columns: DataListColumn<SchoolRow>[] = [
    { header: '名稱', field: 'name', width: '130px' },
    { header: '地址', field: 'address', width: '160px' },
    { header: '備註', field: 'comment', width: '200px' },
  ];

  protected readonly actions: DataListAction<SchoolRow>[] = [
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
    this.fetchSchools();

    effect(() => {
      this.sortBy();
      this.direction();
      this.pageIndex.set(0);
      this.fetchSchools();
    });
  }

  protected onAddSchool(): void {
    void this.router.navigateByUrl('/schools/new');
  }

  protected onSearch(filter: Record<string, any>): void {
    const next: FilterState = {
      name: (filter?.['name'] ?? '').trim() || undefined,
      address: (filter?.['address'] ?? '').trim() || undefined,
    };

    this.filters.set(next);
    this.pageIndex.set(0);
    this.fetchSchools();
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
    this.fetchSchools();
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
    this.fetchSchools();
  }

  private onView(row: SchoolRow): void {
    void this.router.navigateByUrl(`/schools/${row.id}`);
  }

  private onEdit(row: SchoolRow): void {
    void this.router.navigateByUrl(`/schools/${row.id}/edit`);
  }

  private fetchSchools(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.api
      .listSchools({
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
          this.errorMessage.set(res.message || '學校資料載入失敗');
          return;
        }

        const pageData = res.page;
        const mapped = this.applyClientFilter(
          pageData.content.map((item: SchoolItem) => this.toRow(item)),
          this.filters(),
        );

        this.rows.set(mapped);
        this.totalElements.set(pageData.totalElements ?? 0);
        this.totalPages.set(pageData.totalPages ?? 0);
      });
  }

  private applyClientFilter(rows: SchoolRow[], filters: FilterState): SchoolRow[] {
    const name = (filters.name ?? '').toLowerCase();
    const address = (filters.address ?? '').toLowerCase();

    return rows.filter((row) => {
      if (name && !row.name.toLowerCase().includes(name)) return false;
      if (address && !row.address.toLowerCase().includes(address)) return false;
      return true;
    });
  }

  private toRow(item: SchoolItem): SchoolRow {
    return {
      id: item.id,
      name: (item.name ?? '').trim() || '-',
      address: (item.address ?? '').trim() || '-',
      comment: (item.comment ?? '').trim() || '-',
    };
  }
}
