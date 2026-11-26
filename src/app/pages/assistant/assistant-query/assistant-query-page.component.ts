// src/app/pages/assistant/assistant-query/assistant-query-page.component.ts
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
import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';

import { UsersApiService, UserItem } from '../../../apis/users-api.service';

import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';

type UserStatus = 'active' | 'locked' | string;

type AssistantRow = {
  id: string;
  name: string;
  account: string;
  roleName: string;
  deptNames: string;
  comment: string;
  status: UserStatus;
  lastLoginAt: string;
};

type FilterState = {
  name?: string;
  account?: string;
  password?: string;
  status?: UserStatus | null;
};

@Component({
  selector: 'app-assistant-query-page',
  standalone: true,
  imports: [
    CommonModule,
    PageTitleComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
  ],
  templateUrl: './assistant-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './assistant-query-page.component.scss',
})
export class AssistantQueryPageComponent {
  private readonly api = inject(UsersApiService);
  private readonly router = inject(Router);

  protected readonly filterFields: QueryFilterField[] = [
    { key: 'name', label: '姓名', type: 'text', placeholder: '輸入姓名' },
    { key: 'account', label: '帳號', type: 'text', placeholder: '輸入帳號' },
    {
      key: 'status',
      label: '狀態',
      type: 'select',
      placeholder: '全部',
      options: [
        { label: '全部', value: null },
        { label: '啟用', value: 'active' },
        { label: '鎖定', value: 'locked' },
      ],
    },
  ];

  protected readonly sortOptions = [
    { label: '建立時間（新→舊）', value: 'createdAt:DESC' },
    { label: '建立時間（舊→新）', value: 'createdAt:ASC' },
    { label: '姓名（A→Z）', value: 'name:ASC' },
    { label: '姓名（Z→A）', value: 'name:DESC' },
    { label: '上次登入（新→舊）', value: 'lastLoginAt:DESC' },
    { label: '上次登入（舊→新）', value: 'lastLoginAt:ASC' },
  ];
  protected readonly sortValue = signal<string>('createdAt:ASC');

  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(10);
  protected readonly totalElements = signal<number>(0);
  protected readonly totalPages = signal<number>(0);

  protected readonly isLoading = signal<boolean>(false);
  protected readonly errorMessage = signal<string>('');

  protected readonly rows = signal<AssistantRow[]>([]);
  private readonly filters = signal<FilterState>({});

  protected readonly columns: DataListColumn<AssistantRow>[] = [
    { header: '姓名', field: 'name', width: '130px' },
    { header: '帳號', field: 'account', width: '160px' },
    { header: '角色', field: 'roleName', width: '140px' },
    { header: '部門', field: 'deptNames', width: '180px' },
    { header: '備註', field: 'comment', width: '200px' },
    {
      header: '狀態',
      width: '110px',
      render: (r) => this.statusLabel(r.status),
      className: () => 'status-td',
      contentClassName: (r) => this.statusPillClass(r.status),
    },
    { header: '上次登入', field: 'lastLoginAt', width: '180px' },
  ];

  protected readonly actions: DataListAction<AssistantRow>[] = [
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
    this.fetchUsers();
  }

  protected onAddAssistant(): void {
    void this.router.navigateByUrl('/assistants/new');
  }

  protected onSearch(filter: Record<string, any>): void {
    const next: FilterState = {
      name: (filter?.['name'] ?? '').trim() || undefined,
      account: (filter?.['account'] ?? '').trim() || undefined,
      status: filter?.['status'] ?? null,
    };

    this.filters.set(next);
    this.pageIndex.set(0);
    this.fetchUsers();
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
    this.fetchUsers();
  }

  protected onSortChange(v: string): void {
    this.sortValue.set(v);
    this.pageIndex.set(0);
    this.fetchUsers();
  }

  protected onPageChange(ev: PaginatorState): void {
    const nextPage = ev.page ?? 0;
    const nextRows = ev.rows ?? this.pageSize();
    this.pageIndex.set(nextPage);
    this.pageSize.set(nextRows);
    this.fetchUsers();
  }

  private onEdit(row: AssistantRow): void {
    void this.router.navigateByUrl(`/assistants/${row.id}/edit`);
  }

  private onView(row: AssistantRow): void {
    void this.router.navigateByUrl(`/assistants/${row.id}`);
  }

  private fetchUsers(): void {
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
          this.errorMessage.set(res.message || '載入失敗');
          return;
        }

        const pageData = res.page;

        let mapped = pageData.content.map((u: UserItem) => ({
          id: u.id,
          name: u.name ?? '-',
          account: u.account ?? '-',
          roleName: u.roleName ?? '-',
          deptNames: Array.isArray(u.deptNameList) ? u.deptNameList.join('、') : '-',
          comment: (u.comment ?? '').trim() || '-',
          status: u.status ?? '-',
          lastLoginAt: this.formatDateTime(u.lastLoginAt),
        }));

        mapped = this.applyClientFilter(mapped, this.filters());

        this.rows.set(mapped);
        this.totalElements.set(pageData.totalElements ?? 0);
        this.totalPages.set(pageData.totalPages ?? 0);
      });
  }

  private applyClientFilter(rows: AssistantRow[], f: FilterState): AssistantRow[] {
    const name = (f.name ?? '').toLowerCase();
    const account = (f.account ?? '').toLowerCase();
    const status = f.status ?? null;

    return rows.filter((r) => {
      if (name && !r.name.toLowerCase().includes(name)) return false;
      if (account && !r.account.toLowerCase().includes(account)) return false;
      if (status && String(r.status).toLowerCase() !== String(status).toLowerCase()) return false;
      return true;
    });
  }

  private parseSort(v: string): { sortBy: string; direction: 'ASC' | 'DESC' } {
    const [sortByRaw, dirRaw] = (v ?? 'createdAt:ASC').split(':');
    const sortBy = sortByRaw || 'createdAt';
    const direction = (dirRaw?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC') as 'ASC' | 'DESC';
    return { sortBy, direction };
  }

  private formatDateTime(iso: string | null | undefined): string {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
  }

  private statusLabel(s: UserStatus): string {
    const v = String(s ?? '').toLowerCase();
    if (v === 'active') return '啟用';
    if (v === 'locked') return '鎖定';
    return s ? String(s) : '-';
  }

  private statusPillClass(s: UserStatus): string {
    const v = String(s ?? '').toLowerCase();
    if (v === 'active') return 'status-pill status-active';
    if (v === 'locked') return 'status-pill status-locked';
    return 'status-pill';
  }
}
