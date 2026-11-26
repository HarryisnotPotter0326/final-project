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
import { finalize, forkJoin, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';

import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';

import {
  StudentsApiService,
  StudentItem,
  Direction,
  GradeItem,
  SchoolItem,
} from '../../../apis/students-api.service';

type GradeLevel = 'elementary' | 'junior' | 'senior' | 'unknown';
type Option = { label: string; value: string | null };

type StudentRow = {
  id: string;
  name: string;

  gradeLevel: GradeLevel;
  gradeText: string;
  schoolText: string;

  remainingClasses: string;
  otherFee: string;
  phoneNumber: string;
  addressText: string;
  comment: string;

  gradeId?: string;
  schoolId?: string;
};

type FilterState = {
  name?: string;
  gradeId?: string | null;
  schoolId?: string | null;
};

@Component({
  selector: 'app-student-query-page',
  standalone: true,
  imports: [
    CommonModule,
    PageTitleComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
  ],
  templateUrl: './student-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './student-query-page.component.scss',
})
export class StudentQueryPageComponent {
  private readonly router = inject(Router);
  private readonly api = inject(StudentsApiService);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(10);
  protected readonly totalElements = signal<number>(0);
  protected readonly totalPages = signal<number>(0);

  private readonly filters = signal<FilterState>({});
  protected readonly rows = signal<StudentRow[]>([]);

  protected readonly gradeOptions = signal<Option[]>([{ label: '全部', value: null }]);
  protected readonly schoolOptions = signal<Option[]>([{ label: '全部', value: null }]);

  private readonly gradeNameCache = new Map<string, string>();
  private readonly schoolNameCache = new Map<string, string>();

  protected readonly sortOptions = [
    { label: '建立時間（新→舊）', value: 'createdAt:DESC' },
    { label: '建立時間（舊→新）', value: 'createdAt:ASC' },
    { label: '姓名（A→Z）', value: 'name:ASC' },
    { label: '姓名（Z→A）', value: 'name:DESC' },
    { label: '年級（A→Z）', value: 'gradeId:ASC' },
    { label: '年級（Z→A）', value: 'gradeId:DESC' },
  ];

  protected readonly sortValue = signal<string>('createdAt:ASC');

  protected readonly filterFields = computed<QueryFilterField[]>(() => [
    { key: 'name', label: '姓名', type: 'text', placeholder: '輸入姓名' },
    {
      key: 'gradeId',
      label: '年級',
      type: 'select',
      placeholder: '全部',
      options: this.gradeOptions().map((o) => ({ label: o.label, value: o.value })),
    },
    {
      key: 'schoolId',
      label: '學校',
      type: 'select',
      placeholder: '全部',
      options: this.schoolOptions().map((o) => ({ label: o.label, value: o.value })),
    },
  ]);

  protected readonly columns: DataListColumn<StudentRow>[] = [
    {
      header: '',
      width: '56px',
      render: () => '',
      className: () => 'grade-dot-td',
      contentClassName: (r) => `grade-dot ${this.gradeDotClass(r.gradeLevel)}`,
    },
    { header: '姓名', field: 'name', width: '140px' },
    { header: '年級', field: 'gradeText', width: '140px' },
    { header: '學校', field: 'schoolText', width: '220px' },
    { header: '剩餘課堂', field: 'remainingClasses', width: '120px' },
    { header: '其他費用', field: 'otherFee', width: '120px' },
    { header: '電話', field: 'phoneNumber', width: '140px' },
    { header: '地址', field: 'addressText', width: '240px' },
    { header: '備註', field: 'comment', width: '200px' },
  ];

  protected readonly actions: DataListAction<StudentRow>[] = [
    { label: '查看', severity: 'info', onClick: (row) => this.onView(row) },
    { label: '繳費', severity: 'danger', onClick: (row) => this.onFee(row) },
    { label: '課表', severity: 'success', onClick: (row) => this.onSchedule(row) },
  ];

  protected readonly pageInfoText = computed(() => {
    const total = this.totalElements();
    const tp = this.totalPages();
    const p = this.pageIndex() + 1;
    if (!total) return '第 0 / 0 頁｜共 0 筆';
    return `第 ${p} / ${tp} 頁｜共 ${total} 筆`;
  });

  constructor() {
    this.bootstrapSelections();
    this.fetchStudents();
  }

  private bootstrapSelections(): void {
    forkJoin({
      grades: this.api.listGrades({ page: 0, size: 200, sortBy: 'createdAt', direction: 'ASC' }),
      schools: this.api.listSchools({ page: 0, size: 200, sortBy: 'createdAt', direction: 'ASC' }),
    }).subscribe(({ grades, schools }) => {
      if (grades.ok && grades.page) {
        const opts: Option[] = [
          { label: '全部', value: null },
          ...(grades.page.content ?? [])
            .filter((g) => g?.id && g?.name)
            .map((g) => ({ label: g.name, value: g.id })),
        ];
        this.gradeOptions.set(opts);

        for (const g of grades.page.content ?? []) {
          if (g?.id && g?.name) this.gradeNameCache.set(g.id, g.name);
        }
      }

      if (schools.ok && schools.page) {
        const opts: Option[] = [
          { label: '全部', value: null },
          ...(schools.page.content ?? [])
            .filter((s) => s?.id && s?.name)
            .map((s) => ({ label: s.name, value: s.id })),
        ];
        this.schoolOptions.set(opts);

        for (const s of schools.page.content ?? []) {
          if (s?.id && s?.name) this.schoolNameCache.set(s.id, s.name);
        }
      }

      const msgs: string[] = [];
      if (!grades.ok) msgs.push('年級清單載入失敗，請稍後再試。');
      if (!schools.ok) msgs.push('學校清單載入失敗，請稍後再試。');
      if (msgs.length) this.errorMessage.set(msgs.join(' '));
    });
  }

  protected onAddStudent(): void {
    void this.router.navigateByUrl('/students/new');
  }

  protected onSearch(filter: Record<string, any>): void {
    const next: FilterState = {
      name: (filter?.['name'] ?? '').trim() || undefined,
      gradeId: (filter?.['gradeId'] ?? null) as string | null,
      schoolId: (filter?.['schoolId'] ?? null) as string | null,
    };

    this.filters.set(next);
    this.pageIndex.set(0);
    this.fetchStudents();
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
    this.fetchStudents();
  }

  protected onSortChange(value: string): void {
    this.sortValue.set(value);
    this.pageIndex.set(0);
    this.fetchStudents();
  }

  protected onPageChange(ev: PaginatorState): void {
    const nextPage = ev.page ?? 0;
    const nextRows = ev.rows ?? this.pageSize();
    this.pageIndex.set(nextPage);
    this.pageSize.set(nextRows);
    this.fetchStudents();
  }

  private fetchStudents(): void {
    this.isLoading.set(true);

    const page = this.pageIndex();
    const size = this.pageSize();
    const { sortBy, direction } = this.parseSort(this.sortValue());

    this.api
      .list({ page, size, sortBy, direction })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.page) {
          this.rows.set([]);
          this.totalElements.set(0);
          this.totalPages.set(0);
          this.errorMessage.set(
            this.toUserMessage(res.message) || '學生資料載入失敗，請稍後再試。',
          );
          return;
        }

        const pageData = res.page;

        this.totalElements.set(pageData.totalElements ?? 0);
        this.totalPages.set(pageData.totalPages ?? 0);

        let mapped = (pageData.content ?? []).map((s) => this.mapToRow(s));

        const f = this.filters();

        if (f?.name) {
          const kw = f.name.toLowerCase();
          mapped = mapped.filter((r) => r.name.toLowerCase().includes(kw));
        }
        if (f?.gradeId) mapped = mapped.filter((r) => r.gradeId === f.gradeId);
        if (f?.schoolId) mapped = mapped.filter((r) => r.schoolId === f.schoolId);

        this.rows.set(mapped);

        this.prefetchLookupsForPage(pageData.content ?? []);
      });
  }

  private prefetchLookupsForPage(items: StudentItem[]): void {
    const gradeIds = Array.from(
      new Set(items.map((x) => x.gradeId).filter(Boolean) as string[]),
    ).filter((id) => !this.gradeNameCache.has(id));

    const schoolIds = Array.from(
      new Set(items.map((x) => x.schoolId).filter(Boolean) as string[]),
    ).filter((id) => !this.schoolNameCache.has(id));

    if (!gradeIds.length && !schoolIds.length) return;

    const gradeCalls = gradeIds.length
      ? forkJoin(
          gradeIds.map((id) =>
            this.api.getGradeById(id).pipe(
              map((res) => ({ id, res })),
              catchError(() =>
                of({ id, res: { ok: false, message: 'REQUEST_FAILED', data: null } }),
              ),
            ),
          ),
        )
      : of([]);

    const schoolCalls = schoolIds.length
      ? forkJoin(
          schoolIds.map((id) =>
            this.api.getSchoolById(id).pipe(
              map((res) => ({ id, res })),
              catchError(() =>
                of({ id, res: { ok: false, message: 'REQUEST_FAILED', data: null } }),
              ),
            ),
          ),
        )
      : of([]);

    forkJoin({ grades: gradeCalls, schools: schoolCalls }).subscribe(({ grades, schools }) => {
      for (const g of grades as Array<{
        id: string;
        res: { ok: boolean; data: GradeItem | null };
      }>) {
        const name = g?.res?.data?.name?.trim();
        if (name) this.gradeNameCache.set(g.id, name);
      }

      for (const s of schools as Array<{
        id: string;
        res: { ok: boolean; data: SchoolItem | null };
      }>) {
        const name = s?.res?.data?.name?.trim();
        if (name) this.schoolNameCache.set(s.id, name);
      }

      const current = this.rows();
      const next = current.map((r) => {
        const gradeName = r.gradeId ? this.gradeNameCache.get(r.gradeId) : '';
        const schoolName = r.schoolId ? this.schoolNameCache.get(r.schoolId) : '';

        const gradeText = gradeName || r.gradeText;
        const schoolText = schoolName || r.schoolText;
        const gradeLevel = this.detectGradeLevelFromGradeName(gradeText);

        return { ...r, gradeText, schoolText, gradeLevel };
      });

      this.rows.set(next);
    });
  }

  private mapToRow(s: StudentItem): StudentRow {
    const gradeText =
      s.gradeId && this.gradeNameCache.get(s.gradeId) ? this.gradeNameCache.get(s.gradeId)! : '-';
    const schoolText =
      s.schoolId && this.schoolNameCache.get(s.schoolId)
        ? this.schoolNameCache.get(s.schoolId)!
        : '-';
    const gradeLevel = this.detectGradeLevelFromGradeName(gradeText);

    const remainingClasses = s.remainingClasses == null ? '0' : String(s.remainingClasses);
    const otherFee = s.otherFee == null ? '0' : String(s.otherFee);

    return {
      id: s.id,
      name: s.name ?? '-',

      gradeId: s.gradeId,
      schoolId: s.schoolId,

      gradeLevel,
      gradeText,
      schoolText,

      remainingClasses,
      otherFee,

      phoneNumber: s.phoneNumber ?? '-',
      addressText: this.formatAddress(s.address),
      comment: (s.comment ?? '').trim() || '-',
    };
  }

  private formatAddress(addr: StudentItem['address']): string {
    if (!addr) return '-';
    const city = String(addr.city ?? '').trim();
    const district = String(addr.district ?? '').trim();
    const detail = String(addr.detail ?? '').trim();

    const head = [city, district].filter(Boolean).join('');
    if (head && detail) return `${head} ${detail}`;
    return (head || detail || '-').trim();
  }

  private detectGradeLevelFromGradeName(name: string): GradeLevel {
    const v = String(name ?? '').trim();
    if (!v || v === '-') return 'unknown';
    if (v.startsWith('小') || v.includes('小學')) return 'elementary';
    if (v.startsWith('國') || v.includes('國中')) return 'junior';
    if (v.startsWith('高') || v.includes('高中')) return 'senior';
    return 'unknown';
  }

  private gradeDotClass(level: GradeLevel): string {
    if (level === 'elementary') return 'dot-elementary';
    if (level === 'junior') return 'dot-junior';
    if (level === 'senior') return 'dot-senior';
    return 'dot-unknown';
  }

  private parseSort(value: string): { sortBy: string; direction: Direction } {
    const [sortByRaw, directionRaw] = (value ?? 'createdAt:ASC').split(':');
    const sortBy = sortByRaw || 'createdAt';
    const direction = (directionRaw?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC') as Direction;
    return { sortBy, direction };
  }

  private onView(row: StudentRow): void {
    void this.router.navigateByUrl(`/students/${row.id}`);
  }

  private onFee(row: StudentRow): void {
    void this.router.navigateByUrl(`/students/${row.id}/bills`);
  }

  private onSchedule(row: StudentRow): void {
    void this.router.navigateByUrl(`/students/${row.id}/schedules`);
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
    if (upper.includes('VALIDATION') || upper.includes('BAD_REQUEST') || upper.includes('400'))
      return '資料格式不正確，請檢查必填欄位。';

    if (m.length > 120) return '系統發生錯誤，請稍後再試或聯繫管理員。';
    return m;
  }
}
