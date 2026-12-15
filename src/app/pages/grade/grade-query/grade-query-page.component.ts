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

import { Direction, GradeItem, GradesApiService } from '../../../apis/grades-api.service';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';

type GradeRow = {
  id: string;
  name: string;
  comment: string;
};

type FilterState = {
  name?: string;
  comment?: string;
};

@Component({
  selector: 'app-grade-query-page',
  standalone: true,
  imports: [
    CommonModule,
    PageTitleComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
  ],
  templateUrl: './grade-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './grade-query-page.component.scss',
})
export class GradeQueryPageComponent {
  private readonly api = inject(GradesApiService);
  private readonly router = inject(Router);

  protected readonly filterFields: QueryFilterField[] = [
    { key: 'name', label: '年級名稱', type: 'text', placeholder: '輸入年級名稱' },
    { key: 'comment', label: '備註', type: 'text', placeholder: '輸入備註' },
  ];

  protected readonly sortOptions = [
    { label: '名稱（A→Z）', value: 'name:ASC' },
    { label: '名稱（Z→A）', value: 'name:DESC' },
  ];

  protected readonly sortBy = signal<string>('name');
  protected readonly direction = signal<Direction>('ASC');

  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(10);
  protected readonly totalElements = signal<number>(0);
  protected readonly totalPages = signal<number>(0);

  protected readonly isLoading = signal<boolean>(false);
  protected readonly errorMessage = signal<string>('');

  protected readonly rows = signal<GradeRow[]>([]);
  private readonly filters = signal<FilterState>({});

  protected readonly columns: DataListColumn<GradeRow>[] = [
    { header: '年級名稱', field: 'name', width: '180px' },
    { header: '備註', field: 'comment', width: '260px' },
  ];

  protected readonly actions: DataListAction<GradeRow>[] = [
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
    this.fetchGrades();

    effect(() => {
      this.sortBy();
      this.direction();
      this.pageIndex.set(0);
      this.fetchGrades();
    });
  }

  protected onAddGrade(): void {
    void this.router.navigateByUrl('/grades/new');
  }

  protected onSearch(filter: Record<string, any>): void {
    this.filters.set({
      name: (filter?.['name'] ?? '').trim() || undefined,
      comment: (filter?.['comment'] ?? '').trim() || undefined,
    });
    this.pageIndex.set(0);
    this.fetchGrades();
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
    this.fetchGrades();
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
    this.fetchGrades();
  }

  private onView(row: GradeRow): void {
    void this.router.navigateByUrl(`/grades/${row.id}`);
  }

  private onEdit(row: GradeRow): void {
    void this.router.navigateByUrl(`/grades/${row.id}/edit`);
  }

  private fetchGrades(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const filters = this.filters();

    this.api
      .listGrades({
        page: this.pageIndex(),
        size: this.pageSize(),
        sortBy: this.sortBy(),
        direction: this.direction(),
        name: filters.name,
        comment: filters.comment,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.page) {
          this.rows.set([]);
          this.totalElements.set(0);
          this.totalPages.set(0);
          this.errorMessage.set(res.message || '年級資料載入失敗');
          return;
        }

        const pageData = res.page;
        this.rows.set(pageData.content.map((item: GradeItem) => this.toRow(item)));
        this.totalElements.set(pageData.totalElements ?? 0);
        this.totalPages.set(pageData.totalPages ?? 0);
      });
  }

  private toRow(item: GradeItem): GradeRow {
    return {
      id: item.id,
      name: (item.name ?? '').trim() || '-',
      comment: (item.comment ?? '').trim() || '-',
    };
  }
}
