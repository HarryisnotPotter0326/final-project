import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';

import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import {
  QueryFilterField,
  QueryFilterOption,
} from '../../../../shared/ui/query-filter/query-filter.model';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';

import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';

import {
  Direction,
  RaiseRuleItem,
  RaiseRulesApiService,
  SelectionItem,
} from '../../../apis/raise-rules-api.service';

type RaiseRuleRow = {
  id: string;
  teacher: string;
  student: string;
  formal: string;
  teacherLevel: string;
  subject: string;
  amount: string;
};

type FilterState = {
  teacherId?: string | null;
  studentId?: string | null;
  formal?: string | null;
  teacherLevelId?: string | null;
  subjectId?: string | null;
};

@Component({
  selector: 'app-raise-rule-query-page',
  standalone: true,
  imports: [
    CommonModule,
    PageTitleComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
  ],
  templateUrl: './raise-rule-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './raise-rule-query-page.component.scss',
})
export class RaiseRuleQueryPageComponent {
  private readonly api = inject(RaiseRulesApiService);
  private readonly router = inject(Router);

  protected readonly teacherOptions = signal<QueryFilterOption[]>(this.withAllOption([]));
  protected readonly studentOptions = signal<QueryFilterOption[]>(this.withAllOption([]));
  protected readonly teacherLevelOptions = signal<QueryFilterOption[]>(this.withAllOption([]));
  protected readonly subjectOptions = signal<QueryFilterOption[]>(this.withAllOption([]));

  protected readonly filterFields = computed<QueryFilterField[]>(() => [
    {
      key: 'teacherId',
      label: '老師',
      type: 'select',
      placeholder: '全部',
      options: this.teacherOptions(),
    },
    {
      key: 'studentId',
      label: '學生',
      type: 'select',
      placeholder: '全部',
      options: this.studentOptions(),
    },
    {
      key: 'formal',
      label: '儲備/正式',
      type: 'select',
      placeholder: '全部',
      options: [
        { label: '全部', value: null },
        { label: '儲備', value: '儲備' },
        { label: '正式', value: '正式' },
      ],
    },
    {
      key: 'teacherLevelId',
      label: '老師等級',
      type: 'select',
      placeholder: '全部',
      options: this.teacherLevelOptions(),
    },
    {
      key: 'subjectId',
      label: '科目',
      type: 'select',
      placeholder: '全部',
      options: this.subjectOptions(),
    },
  ]);

  protected readonly sortOptions = [
    { label: '建立時間（舊→新）', value: 'createdAt:ASC' },
    { label: '建立時間（新→舊）', value: 'createdAt:DESC' },
    { label: '加薪金額（低→高）', value: 'amount:ASC' },
    { label: '加薪金額（高→低）', value: 'amount:DESC' },
  ];

  protected readonly sortBy = signal('createdAt');
  protected readonly direction = signal<Direction>('ASC');

  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly totalElements = signal(0);
  protected readonly totalPages = signal(0);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly rows = signal<RaiseRuleRow[]>([]);
  private readonly filters = signal<FilterState>({});

  protected readonly columns: DataListColumn<RaiseRuleRow>[] = [
    { header: '老師', field: 'teacher', width: '180px' },
    { header: '學生', field: 'student', width: '180px' },
    { header: '儲備/正式', field: 'formal', width: '110px' },
    { header: '老師等級', field: 'teacherLevel', width: '180px' },
    { header: '科目', field: 'subject', width: '180px' },
    { header: '加薪金額', field: 'amount', width: '120px' },
  ];

  protected readonly actions: DataListAction<RaiseRuleRow>[] = [
    { label: '查看', severity: 'info', onClick: (row) => this.onView(row) },
    { label: '修改', severity: 'success', onClick: (row) => this.onEdit(row) },
  ];

  protected readonly pageInfoText = computed(() => {
    const total = this.totalElements();
    const totalPages = this.totalPages();
    const page = this.pageIndex() + 1;
    if (!total) return '第 0 / 0 頁｜共 0 筆';
    return `第 ${page} / ${totalPages} 頁｜共 ${total} 筆`;
  });

  constructor() {
    this.loadSelections();
    this.fetchRaiseRules();
  }

  protected onAddRaiseRule(): void {
    void this.router.navigateByUrl('/raise-rules/new');
  }

  protected onSearch(filter: Record<string, unknown>): void {
    this.filters.set({
      teacherId: this.toNullableString(filter['teacherId']),
      studentId: this.toNullableString(filter['studentId']),
      formal: this.toNullableString(filter['formal']),
      teacherLevelId: this.toNullableString(filter['teacherLevelId']),
      subjectId: this.toNullableString(filter['subjectId']),
    });

    this.pageIndex.set(0);
    this.fetchRaiseRules();
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
    this.fetchRaiseRules();
  }

  protected onSortChange(value: string): void {
    const [sortBy, direction] = value.split(':');
    this.sortBy.set(sortBy || 'createdAt');
    this.direction.set(direction === 'DESC' ? 'DESC' : 'ASC');
    this.pageIndex.set(0);
    this.fetchRaiseRules();
  }

  protected onPageChange(ev: PaginatorState): void {
    this.pageIndex.set(ev.page ?? 0);
    this.pageSize.set(ev.rows ?? 10);
    this.fetchRaiseRules();
  }

  private onView(row: RaiseRuleRow): void {
    void this.router.navigateByUrl(`/raise-rules/${row.id}`);
  }

  private onEdit(row: RaiseRuleRow): void {
    void this.router.navigateByUrl(`/raise-rules/${row.id}/edit`);
  }

  private fetchRaiseRules(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const f = this.filters();

    this.api
      .list({
        page: this.pageIndex(),
        size: this.pageSize(),
        sortBy: this.sortBy(),
        direction: this.direction(),
        teacherId: f.teacherId ?? null,
        studentId: f.studentId ?? null,
        formal: f.formal ?? null,
        teacherLevelId: f.teacherLevelId ?? null,
        subjectId: f.subjectId ?? null,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.page) {
          this.rows.set([]);
          this.totalElements.set(0);
          this.totalPages.set(0);
          this.errorMessage.set(
            this.toUserMessage(res.message) || '加薪規則資料載入失敗，請稍後再試。',
          );
          return;
        }

        this.rows.set((res.page.content ?? []).map((item) => this.mapToRow(item)));
        this.totalElements.set(res.page.totalElements ?? 0);
        this.totalPages.set(res.page.totalPages ?? 0);
      });
  }

  private loadSelections(): void {
    forkJoin({
      teachers: this.api.getTeacherSelections(),
      students: this.api.getStudentSelections(),
      teacherLevels: this.api.getTeacherLevelSelections(),
      subjects: this.api.getSubjectSelections(),
    }).subscribe(({ teachers, students, teacherLevels, subjects }) => {
      this.teacherOptions.set(this.withAllOption(teachers.data));
      this.studentOptions.set(this.withAllOption(students.data));
      this.teacherLevelOptions.set(this.withAllOption(teacherLevels.data));
      this.subjectOptions.set(this.withAllOption(subjects.data));

      const firstError = [teachers, students, teacherLevels, subjects].find((res) => !res.ok);
      if (firstError && !this.errorMessage()) {
        this.errorMessage.set(
          this.toUserMessage(firstError.message) || '下拉選單載入失敗，請稍後再試。',
        );
      }
    });
  }

  private withAllOption(items: SelectionItem[]): QueryFilterOption[] {
    return [
      { label: '全部', value: null },
      ...items.map((item) => ({
        label: item.value,
        value: item.key,
      })),
    ];
  }

  private mapToRow(item: RaiseRuleItem): RaiseRuleRow {
    return {
      id: item.id,
      teacher: this.formatName(item.teacherName, item.teacherId),
      student: this.formatName(item.studentName, item.studentId),
      formal: this.formatNullable(item.formal),
      teacherLevel: this.formatName(item.teacherLevelName, item.teacherLevelId),
      subject: this.formatName(item.subjectName, item.subjectId),
      amount: this.formatAmount(item.amount),
    };
  }

  private toNullableString(value: unknown): string | null {
    const text = String(value ?? '').trim();
    return text || null;
  }

  private formatNullable(value: string | null | undefined): string {
    return value ? String(value) : '不限';
  }

  private formatName(name: string | null | undefined, id: string | null | undefined): string {
    if (name) return name;
    return this.formatNullable(id);
  }

  private formatAmount(value: number | string | null | undefined): string {
    if (value == null || value === '') return '-';
    const n = Number(value);
    if (Number.isNaN(n)) return String(value);
    return n.toLocaleString('zh-TW', {
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    });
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
