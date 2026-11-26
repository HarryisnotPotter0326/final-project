import { CommonModule } from '@angular/common';
import {
  Component,
  HostListener,
  computed,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';

import {
  CourseDto,
  CourseScheduleDayDto,
  CourseScheduleItemDto,
  CourseQueryApiService,
} from '../../../apis/course-query-api.service';

import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';

import { CourseScheduleSession } from './course-schedule.mock';
import { CourseScheduleExcelCalendarComponent } from '../course-schedule-excel-calendar/course-schedule-excel-calendar.component';

type ViewMode = 'list' | 'calendar';
type SortMode = 'date' | 'subject';

type FilterState = {
  classDateStart?: Date | null;
  classDateEnd?: Date | null;
};

type ScheduleRow = {
  id: string;
  category: string;
  classDate: string;
  teacherName: string;
  subjectName: string;
  teachingMethodName: string;
  startTime: string;
  endTime: string;
  comment: string;
};

type SortOption = {
  label: string;
  value: SortMode;
};

type CalendarSession = CourseScheduleSession & {
  studentIdList?: string[];
  psColumnIndex?: number;
};

@Component({
  selector: 'app-course-schedule-query-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    QueryFilterComponent,
    DataListComponent,
    SelectModule,
    ButtonModule,
    PaginatorModule,
    CourseScheduleExcelCalendarComponent,
  ],
  templateUrl: './course-schedule-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './course-schedule-query-page.component.scss',
})
export class CourseScheduleQueryPageComponent {
  private readonly router = inject(Router);
  private readonly courseQueryApi = inject(CourseQueryApiService);

  protected readonly pageTitle = signal('課程查詢');
  protected readonly errorMessage = signal('');
  protected readonly isLoading = signal(false);

  private readonly filters = signal<FilterState>({});

  private readonly sessions = signal<CalendarSession[]>([]);
  protected readonly scheduleDays = signal<CourseScheduleDayDto[]>([]);
  private readonly listCourses = signal<CourseDto[]>([]);

  protected readonly weekStart = signal<Date>(this.getMonday(new Date()));
  protected readonly weekOffset = computed(() => {
    const current = this.getMonday(new Date());
    const selected = this.getMonday(this.weekStart());
    return Math.round((selected.getTime() - current.getTime()) / (7 * 24 * 60 * 60 * 1000));
  });
  protected readonly viewMode = signal<ViewMode>('calendar');
  protected readonly sortMode = signal<SortMode>('date');
  protected readonly isCalendarFullscreen = signal(false);
  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(10);

  protected readonly sortOptions: SortOption[] = [
    { label: '按照日期順序', value: 'date' },
    { label: '按照科目排序', value: 'subject' },
  ];

  protected readonly filterFields = computed<QueryFilterField[]>(() => [
    {
      key: 'classDateStart',
      label: '上課時間(起)',
      type: 'date',
      placeholder: '選擇開始日期',
    },
    {
      key: 'classDateEnd',
      label: '上課時間(迄)',
      type: 'date',
      placeholder: '選擇結束日期',
    },
  ]);

  protected readonly filterValues = computed<Record<string, unknown>>(() => ({
    classDateStart: this.filters().classDateStart ?? null,
    classDateEnd: this.filters().classDateEnd ?? null,
  }));

  protected readonly columns: DataListColumn<ScheduleRow>[] = [
    { header: '課程類別', field: 'category', width: '110px' },
    { header: '上課日期', field: 'classDate', width: '130px' },
    { header: '老師', field: 'teacherName', width: '120px' },
    { header: '科目', field: 'subjectName', width: '110px' },
    { header: '教學方式', field: 'teachingMethodName', width: '120px' },
    { header: '開始時間', field: 'startTime', width: '100px' },
    { header: '結束時間', field: 'endTime', width: '100px' },
    { header: '備註', field: 'comment', width: '220px' },
  ];

  protected readonly actions: DataListAction<ScheduleRow>[] = [
    {
      label: '查看',
      severity: 'info',
      onClick: (row) => this.onViewCourse(row),
    },
  ];

  protected readonly filteredSessions = computed<CalendarSession[]>(() => {
    const { classDateStart, classDateEnd } = this.filters();
    const rows = [...this.sessions()];

    const filtered = rows.filter((item) => {
      const itemDate = new Date(`${item.classDate}T00:00:00`);
      if (Number.isNaN(itemDate.getTime())) return false;

      if (classDateStart) {
        const start = new Date(classDateStart);
        start.setHours(0, 0, 0, 0);
        if (itemDate < start) return false;
      }

      if (classDateEnd) {
        const end = new Date(classDateEnd);
        end.setHours(23, 59, 59, 999);
        if (itemDate > end) return false;
      }

      return true;
    });

    return this.sortSessions(filtered, this.sortMode()) as CalendarSession[];
  });

  private readonly filteredRows = computed<ScheduleRow[]>(() => {
    const { classDateStart, classDateEnd } = this.filters();

    return this.listCourses()
      .filter((course) => {
        const itemDate = new Date(`${course.date}T00:00:00`);
        if (Number.isNaN(itemDate.getTime())) return false;

        if (classDateStart) {
          const start = new Date(classDateStart);
          start.setHours(0, 0, 0, 0);
          if (itemDate < start) return false;
        }

        if (classDateEnd) {
          const end = new Date(classDateEnd);
          end.setHours(23, 59, 59, 999);
          if (itemDate > end) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (this.sortMode() === 'subject') {
          const subjectCompare = a.subjectName.localeCompare(b.subjectName, 'zh-Hant');
          if (subjectCompare !== 0) return subjectCompare;
        }

        const dateCompare = a.date.localeCompare(b.date);
        if (dateCompare !== 0) return dateCompare;

        return a.startTime.localeCompare(b.startTime);
      })
      .map((course) => ({
        id: course.id,
        category: course.type || '-',
        classDate: course.date,
        teacherName: course.teacherName || '-',
        subjectName: course.subjectName || '-',
        teachingMethodName: course.teachingMethodName || '-',
        startTime: this.normalizeTime(course.startTime),
        endTime: this.normalizeTime(course.endTime),
        comment: course.comment?.trim() || '-',
      }));
  });

  protected readonly totalElements = computed(() => this.filteredRows().length);

  protected readonly totalPages = computed(() => {
    const total = this.totalElements();
    return total ? Math.ceil(total / this.pageSize()) : 0;
  });

  protected readonly rows = computed<ScheduleRow[]>(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });

  protected readonly pageInfoText = computed(() => {
    const total = this.totalElements();
    if (!total) return '第 0 / 0 頁｜共 0 筆';
    return `第 ${this.pageIndex() + 1} / ${this.totalPages()} 頁｜共 ${total} 筆`;
  });

  protected readonly hasCalendarDays = computed(() => this.scheduleDays().length > 0);

  constructor() {
    this.loadCourseList();
    this.loadSchedule();
  }

  @HostListener('window:keydown.escape')
  protected onEscapeKey(): void {
    if (this.isCalendarFullscreen()) {
      this.onCloseCalendarFullscreen();
    }
  }

  protected onSearch(filter: Record<string, unknown>): void {
    const classDateStart = (filter['classDateStart'] ?? null) as Date | null;
    const classDateEnd = (filter['classDateEnd'] ?? null) as Date | null;

    this.filters.set({
      classDateStart,
      classDateEnd,
    });
    this.pageIndex.set(0);

    if (classDateStart) {
      this.weekStart.set(this.getMonday(classDateStart));
    }

    this.loadCourseList();
    this.loadSchedule();
  }

  protected onReset(): void {
    this.filters.set({});
    this.weekStart.set(this.getMonday(new Date()));
    this.pageIndex.set(0);

    this.loadCourseList();
    this.loadSchedule();
  }

  protected onPreviousWeek(): void {
    const next = new Date(this.weekStart());
    next.setDate(next.getDate() - 7);
    this.weekStart.set(next);
    this.filters.set({});
    this.loadSchedule();
  }

  protected onCurrentWeek(): void {
    this.weekStart.set(this.getMonday(new Date()));
    this.filters.set({});
    this.loadSchedule();
  }

  protected onNextWeek(): void {
    const next = new Date(this.weekStart());
    next.setDate(next.getDate() + 7);
    this.weekStart.set(next);
    this.filters.set({});
    this.loadSchedule();
  }

  protected onSwitchView(mode: ViewMode): void {
    this.viewMode.set(mode);
  }

  protected onChangeSort(value: string | null): void {
    const next = this.toSortMode(value);
    if (!next) return;
    this.sortMode.set(next);
    this.pageIndex.set(0);
  }

  protected onPageChange(ev: PaginatorState): void {
    this.pageIndex.set(ev.page ?? 0);
    this.pageSize.set(ev.rows ?? this.pageSize());
  }

  protected onOpenCalendarFullscreen(): void {
    this.isCalendarFullscreen.set(true);
  }

  protected onCloseCalendarFullscreen(): void {
    this.isCalendarFullscreen.set(false);
  }

  protected onScheduleSessionsChange(value: CourseScheduleSession[]): void {
    this.sessions.set(value as CalendarSession[]);
    this.loadCourseList();
    this.loadSchedule();
  }

  protected onExportHours(): void {
    console.warn('[CourseSchedule] export hours is mock only for now.');
  }

  protected onExportSchedule(): void {
    window.print();
  }

  protected calendarToneClass(): string {
    const offset = this.weekOffset();
    if (offset === 0) return 'calendar-tone--current';
    if (offset < 0) return `calendar-tone--past-${Math.min(Math.abs(offset), 3)}`;
    return `calendar-tone--future-${Math.min(offset, 3)}`;
  }

  protected onCreateCourse(): void {
    void this.router.navigate(['/courses/new']);
  }

  private onViewCourse(row: ScheduleRow): void {
    void this.router.navigate(['/courses', row.id]);
  }

  private loadCourseList(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.courseQueryApi.getCourses(0, 1000).subscribe({
      next: (page) => {
        this.listCourses.set(page.content ?? []);
        this.isLoading.set(false);
      },
      error: (error) => {
        this.isLoading.set(false);
        this.listCourses.set([]);
        this.errorMessage.set(error?.error?.message || '課程列表載入失敗，請稍後再試。');
      },
    });
  }

  private loadSchedule(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const range = this.resolveScheduleRange();

    this.courseQueryApi.getCourseSchedule(range.startDate, range.endDate).subscribe({
      next: (response) => {
        const days = response.courses ?? [];

        this.scheduleDays.set(days);
        this.sessions.set(this.toCalendarSessions(days));

        this.isLoading.set(false);
      },
      error: (error) => {
        this.isLoading.set(false);
        this.scheduleDays.set([]);
        this.sessions.set([]);
        this.errorMessage.set(error?.error?.message || '課表資料載入失敗，請稍後再試。');
      },
    });
  }

  private resolveScheduleRange(): { startDate: string; endDate: string } {
    const { classDateStart, classDateEnd } = this.filters();

    if (classDateStart && classDateEnd) {
      return {
        startDate: this.toApiDate(classDateStart),
        endDate: this.toApiDate(classDateEnd),
      };
    }

    const start = new Date(this.weekStart());
    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    return {
      startDate: this.toApiDate(start),
      endDate: this.toApiDate(end),
    };
  }

  private toCalendarSessions(days: CourseScheduleDayDto[]): CalendarSession[] {
    const grouped = new Map<string, CalendarSession>();

    for (const day of days) {
      for (const [periodText, period] of Object.entries(day.course ?? {})) {
        const ps1 = period.ps1 ?? [];
        const ps2 = period.ps2 ?? [];

        this.appendScheduleItems(grouped, day.date, periodText, ps1, 0);
        this.appendScheduleItems(grouped, day.date, periodText, ps2, 1);
      }
    }

    return Array.from(grouped.values());
  }

  private appendScheduleItems(
    grouped: Map<string, CalendarSession>,
    classDate: string,
    periodText: string,
    items: CourseScheduleItemDto[],
    psColumnIndex: number,
  ): void {
    for (const item of items) {
      const startTime = this.normalizeTime(item.start_time) || this.parsePeriodStart(periodText);
      const endTime = this.normalizeTime(item.end_time) || this.parsePeriodEnd(periodText);

      const key = [
        classDate,
        item.course_id,
        item.teacher_name,
        item.subject_name,
        startTime,
        endTime,
        psColumnIndex,
      ].join('__');

      const existed = grouped.get(key);

      if (existed) {
        existed.studentName = `${existed.studentName}、${item.student_name}`;
        continue;
      }

      grouped.set(key, {
        id: item.course_id,
        studentId: '',
        studentIdList: [],
        studentName: item.student_name,
        category: '正式',
        classDate,
        teacherName: item.teacher_name,
        subjectName: item.subject_name,
        teachingMethodName: '',
        startTime,
        endTime,
        comment: item.grade_name ? `年級：${item.grade_name}` : '',
        psColumnIndex,
      });
    }
  }

  private parsePeriodStart(periodText: string): string {
    return this.normalizeTime(periodText.split('~')[0]?.trim() ?? '');
  }

  private parsePeriodEnd(periodText: string): string {
    return this.normalizeTime(periodText.split('~')[1]?.trim() ?? '');
  }

  private normalizeTime(value: string | null | undefined): string {
    if (!value) return '';
    return value.slice(0, 5);
  }

  private toApiDate(value: Date): string {
    const yyyy = value.getFullYear();
    const mm = String(value.getMonth() + 1).padStart(2, '0');
    const dd = String(value.getDate()).padStart(2, '0');

    return `${yyyy}/${mm}/${dd}`;
  }

  private getMonday(value: Date): Date {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);

    const day = date.getDay();
    const diff = day === 0 ? -6 : 1 - day;

    date.setDate(date.getDate() + diff);
    return date;
  }

  private sortSessions(rows: CourseScheduleSession[], mode: SortMode): CourseScheduleSession[] {
    if (mode === 'subject') {
      return [...rows].sort((a, b) => {
        const subjectCompare = a.subjectName.localeCompare(b.subjectName, 'zh-Hant');
        if (subjectCompare !== 0) return subjectCompare;

        const dateCompare = a.classDate.localeCompare(b.classDate);
        if (dateCompare !== 0) return dateCompare;

        return a.startTime.localeCompare(b.startTime);
      });
    }

    return [...rows].sort((a, b) => {
      const dateCompare = a.classDate.localeCompare(b.classDate);
      if (dateCompare !== 0) return dateCompare;

      return a.startTime.localeCompare(b.startTime);
    });
  }

  private toSortMode(value: string | null): SortMode | null {
    if (value === 'date' || value === 'subject') return value;
    return null;
  }
}
