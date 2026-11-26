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
import { ActivatedRoute, Router } from '@angular/router';

import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';
import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { StudentTabsComponent } from '../../../../shared/ui/student-tabs/student-tabs.component';
import { StudentsApiService } from '../../../apis/students-api.service';
import {
  CourseDto,
  CourseScheduleDayDto,
  CourseScheduleItemDto,
  CoursesApiService,
} from '../../../apis/courses-api.service';

import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';

import { StudentScheduleSession } from './student-schedule.mock';
import { StudentScheduleExcelCalendarComponent } from '../student-schedule-excel-calendar/student-schedule-excel-calendar.component';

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

type CalendarSession = StudentScheduleSession & {
  studentIdList?: string[];
  psColumnIndex?: number;
};

@Component({
  selector: 'app-student-schedule-query-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    QueryFilterComponent,
    DataListComponent,
    StudentTabsComponent,
    SelectModule,
    ButtonModule,
    StudentScheduleExcelCalendarComponent,
  ],
  templateUrl: './student-schedule-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './student-schedule-query-page.component.scss',
})
export class StudentScheduleQueryPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly studentsApi = inject(StudentsApiService);
  private readonly coursesApi = inject(CoursesApiService);

  protected readonly studentId = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  protected readonly studentName = signal('學生');
  protected readonly errorMessage = signal('');
  protected readonly isLoading = signal(false);

  private readonly filters = signal<FilterState>({});

  // 行事曆用：GET /api/course/schedule
  private readonly sessions = signal<CalendarSession[]>([]);
  protected readonly scheduleDays = signal<CourseScheduleDayDto[]>([]);

  // 列表用：GET /api/course
  private readonly listCourses = signal<CourseDto[]>([]);

  protected readonly weekStart = signal<Date>(this.getMonday(new Date()));

  protected readonly viewMode = signal<ViewMode>('list');
  protected readonly sortMode = signal<SortMode>('date');
  protected readonly isCalendarFullscreen = signal(false);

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

  // 行事曆資料：仍然吃 /api/course/schedule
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

  // 列表資料：改吃 /api/course
  protected readonly rows = computed<ScheduleRow[]>(() => {
    const studentId = this.studentId();
    const { classDateStart, classDateEnd } = this.filters();

    return this.listCourses()
      .filter((course) => {
        if (studentId && !course.studentIdList?.includes(studentId)) {
          return false;
        }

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

  protected readonly hasRows = computed(() => this.rows().length > 0);
  protected readonly hasCalendarDays = computed(() => this.scheduleDays().length > 0);

  constructor() {
    this.bootstrapStudent();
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

    if (classDateStart) {
      this.weekStart.set(this.getMonday(classDateStart));
    }

    this.loadCourseList();
    this.loadSchedule();
  }

  protected onReset(): void {
    this.filters.set({});
    this.weekStart.set(this.getMonday(new Date()));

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

  protected onChangeSort(value: SortMode | null): void {
    if (!value) return;
    this.sortMode.set(value);
  }

  protected onOpenCalendarFullscreen(): void {
    this.isCalendarFullscreen.set(true);
  }

  protected onCloseCalendarFullscreen(): void {
    this.isCalendarFullscreen.set(false);
  }

  protected onScheduleSessionsChange(value: StudentScheduleSession[]): void {
    this.sessions.set(value as CalendarSession[]);
    this.loadSchedule();
  }

  protected onExportHours(): void {
    console.warn('[StudentSchedule] export hours is mock only for now.');
  }

  protected onExportSchedule(): void {
    console.warn('[StudentSchedule] export schedule is mock only for now.');
  }

  protected onApplyTemplate(): void {
    const id = this.studentId();
    if (!id) return;

    void this.router.navigate(['/students', id, 'schedule-templates', 'new']);
  }

  protected onCreateCourse(): void {
    const id = this.studentId();
    if (!id) return;

    void this.router.navigate(['/students', id, 'schedules', 'new']);
  }

  private onViewCourse(row: ScheduleRow): void {
    const id = this.studentId();
    if (!id) return;

    void this.router.navigate(['/students', id, 'schedules', row.id]);
  }

  // 列表用 API：GET /api/course
  private loadCourseList(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.coursesApi.getCourses(0, 1000).subscribe({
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

  // 行事曆用 API：GET /api/course/schedule
  private loadSchedule(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const range = this.resolveScheduleRange();

    this.coursesApi.getCourseSchedule(range.startDate, range.endDate, this.studentId()).subscribe({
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

  private bootstrapStudent(): void {
    const id = this.studentId();
    if (!id) return;

    this.studentsApi.getStudent(id).subscribe((res) => {
      if (res.ok && res.data?.name?.trim()) {
        this.studentName.set(res.data.name.trim());
        return;
      }

      this.studentName.set('學生');
    });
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

  private sortSessions(rows: StudentScheduleSession[], mode: SortMode): StudentScheduleSession[] {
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
}
