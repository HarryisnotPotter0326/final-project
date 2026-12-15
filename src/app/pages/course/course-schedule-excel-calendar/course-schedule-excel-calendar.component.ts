import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { forkJoin } from 'rxjs';

import {
  CourseAttendDto,
  CourseDto,
  CourseMutationRequestDto,
  CourseQueryApiService,
  CourseTutorDto,
  CourseTutorMutationRequestDto,
  SelectionOptionDto,
} from '../../../apis/course-query-api.service';

import { CourseScheduleSession } from '../course-schedule-query/course-schedule.mock';
import {
  ExcelCalendarCell,
  ExcelCalendarSourceDay,
} from '../course-schedule-query/models/course-schedule-calendar.model';
import { buildExcelCalendarViewModel } from '../course-schedule-query/utils/course-schedule-calendar.util';
import {
  AttendanceRow,
  ScheduleDialogMode,
  ScheduleDraft,
  SplitCourseRow,
  TeacherDraft,
} from '../course-schedule-course-dialog/models/course-schedule-dialog.model';

import { CourseScheduleCourseDialogComponent } from '../course-schedule-course-dialog/course-schedule-course-dialog.component';
import { CourseScheduleTeacherDialogComponent } from '../course-schedule-teacher-dialog/course-schedule-teacher-dialog.component';

type ScheduleSessionWithApiFields = CourseScheduleSession & {
  subjectId?: string;
  teachingMethodId?: string;
  teacherId?: string;
  studentIdList?: string[];
  psColumnIndex?: number;
};

@Component({
  selector: 'app-course-schedule-excel-calendar',
  standalone: true,
  imports: [
    CommonModule,
    CourseScheduleCourseDialogComponent,
    CourseScheduleTeacherDialogComponent,
  ],
  templateUrl: './course-schedule-excel-calendar.component.html',
  styleUrl: './course-schedule-excel-calendar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseScheduleExcelCalendarComponent {
  private readonly courseQueryApi = inject(CourseQueryApiService);

  private readonly sessionsState = signal<ScheduleSessionWithApiFields[]>([]);
  private readonly scheduleDaysState = signal<ExcelCalendarSourceDay[]>([]);
  private readonly courseTutors = signal<CourseTutorDto[]>([]);
  private readonly extraRows = signal<Record<string, number>>({});
  /** 課程對話框內之操作失敗訊息（Q-31：點名、拆課、儲存與刪除失敗時顯示於對話框，不只寫入 console） */
  protected readonly dialogError = signal('');

  private studentSelectionRequest = 0;
  private teacherSelectionRequest = 0;
  private tutorTeacherSelectionRequest = 0;

  @Input({ required: true })
  set sessions(value: CourseScheduleSession[] | null) {
    this.sessionsState.set((value ?? []) as ScheduleSessionWithApiFields[]);
  }

  @Input()
  set scheduleDays(value: ExcelCalendarSourceDay[] | null) {
    this.scheduleDaysState.set(this.mergeTutorsIntoScheduleDays(value ?? [], this.courseTutors()));
  }

  @Output()
  readonly sessionsChange = new EventEmitter<CourseScheduleSession[]>();

  protected readonly dialogMode = signal<ScheduleDialogMode>(null);
  protected readonly draft = signal<ScheduleDraft | null>(null);
  protected readonly teacherDraft = signal<TeacherDraft | null>(null);

  protected readonly students = signal<SelectionOptionDto[]>([]);
  protected readonly teachers = signal<SelectionOptionDto[]>([]);
  protected readonly subjects = signal<SelectionOptionDto[]>([]);
  protected readonly teachingMethods = signal<SelectionOptionDto[]>([]);
  protected readonly teacherOptionsByRow = signal<Record<string, SelectionOptionDto[]>>({});
  protected readonly courseAttends = signal<CourseAttendDto[]>([]);

  protected readonly vm = computed(() =>
    buildExcelCalendarViewModel(this.sessionsState(), this.scheduleDaysState(), this.extraRows()),
  );

  constructor() {
    this.loadSelections();
    this.loadTutorData();
  }

  protected addPeriodRow(extraRowKey: string): void {
    this.extraRows.update((state) => ({
      ...state,
      [extraRowKey]: (state[extraRowKey] ?? 0) + 1,
    }));
  }

  protected getCell(
    dayIndex: number,
    rowIndex: number,
    colIndex: number,
  ): ExcelCalendarCell | null {
    return this.vm().dayBlocks[dayIndex]?.matrix[rowIndex]?.[colIndex] ?? null;
  }

  protected openCourseView(cell: ExcelCalendarCell): void {
    const fallback = this.sessionsState().find((item) => item.id === cell.sessionId);

    this.courseQueryApi.getCourse(cell.sessionId).subscribe({
      next: (course) => {
        const hydrated = this.toSession(course);
        hydrated.psColumnIndex = fallback?.psColumnIndex;

        this.courseAttends.set(course.attends ?? []);
        this.upsertLocalOnly(hydrated);

        const draft = this.toDraft(hydrated);
        this.seedSelectedCourseOptions(draft);
        this.draft.set(draft);
        this.loadCourseSelectionOptions(draft);
        this.dialogMode.set('course-view');
      },
      error: () => {
        if (!fallback) return;

        this.draft.set(this.toDraft(fallback));
        this.dialogMode.set('course-view');
        this.courseAttends.set([]);
      },
    });
  }

  protected saveAttendance(rows: AttendanceRow[]): void {
    this.dialogError.set('');
    const current = this.draft();
    if (!current?.id) return;

    this.courseQueryApi
      .updateCourseAttendance({
        courseId: current.id,
        updates: rows.map((row) => ({
          type: row.type,
          personId: row.personId,
          status: row.status,
          hours: row.hours,
        })),
      })
      .subscribe({
        next: (attends) => {
          this.courseAttends.set(attends);
          this.dialogMode.set('course-view');
        },
        error: (error: unknown) => {
          console.error('[Attendance Save Failed]', error);
          this.dialogError.set(this.toErrorMessage(error, '點名儲存失敗'));
        },
      });
  }

  protected onSplitCourse(rows: SplitCourseRow[]): void {
    this.dialogError.set('');
    const current = this.draft();
    if (!current?.id) return;

    this.courseQueryApi
      .splitCourse(current.id, {
        subCourses: rows.map((row) => ({
          date: row.classDate,
          startTime: this.toApiTime(row.startTime),
          endTime: this.toApiTime(row.endTime),
        })),
      })
      .subscribe({
        next: (courses) => {
          const removedOriginal = this.sessionsState().filter(
            (session) => session.id !== current.id,
          );

          const nextItems = courses.map((course) => this.toSession(course));
          const next = [...removedOriginal, ...nextItems];

          this.sessionsState.set(next);
          this.sessionsChange.emit(next);

          this.courseAttends.set([]);
          this.closeDialog();
        },
        error: (error: unknown) => {
          console.error('[Course Split Failed]', error);
          this.dialogError.set(this.toErrorMessage(error, '拆課失敗'));
        },
      });
  }

  protected openCourseCreate(dayIndex: number, rowIndex: number): void {
    const day = this.vm().dayBlocks[dayIndex];
    const row = day?.displayRows[rowIndex];
    if (!day || !row) return;

    const draft: ScheduleDraft = {
      id: '',
      category: '正式',
      studentIdList: [],
      studentName: '',
      teacherId: '',
      teacherName: '',
      subjectId: '',
      subjectName: '',
      teachingMethodId: '',
      teachingMethodName: '',
      classDate: day.fullDate,
      startTime: this.toTimeText(row.period.startMinutes),
      endTime: this.toTimeText(row.period.endMinutes),
      comment: '',
    };

    this.draft.set(draft);
    this.loadCourseSelectionOptions(draft);
    this.dialogMode.set('course-create');
  }

  protected openTeacherView(classDate: string, teacherName: string): void {
    const tutors = this.courseTutors().filter((item) => item.date === classDate);
    const teacherId = this.teachers().find((item) => item.value === teacherName)?.key ?? '';

    const draft: TeacherDraft = {
      classDate,
      comment: '',
      teachers: tutors.length
        ? tutors.map((tutor) => ({
            id: tutor.id,
            teacherId: tutor.teacherId,
            teacherName: tutor.teacherName,
            startTime: this.normalizeTime(tutor.startTime),
            endTime: this.normalizeTime(tutor.endTime),
          }))
        : [
            {
              id: crypto.randomUUID(),
              teacherId,
              teacherName,
              startTime: '09:00',
              endTime: '18:00',
            },
          ],
    };

    this.teacherDraft.set(draft);
    this.loadTutorTeacherSelections(draft);
    this.dialogMode.set('teacher-view');
  }

  protected onDialogModeChange(mode: ScheduleDialogMode): void {
    this.dialogError.set('');
    this.dialogMode.set(mode);

    if (mode === 'course-edit' && this.draft()) {
      this.loadCourseSelectionOptions(this.draft()!);
    }

    if (mode === 'teacher-edit' && this.teacherDraft()) {
      this.loadTutorTeacherSelections(this.teacherDraft()!);
    }
  }

  protected onDraftChange(value: ScheduleDraft): void {
    this.draft.set(value);
    this.loadCourseSelectionOptions(value);
  }

  protected onTeacherDraftChange(value: TeacherDraft): void {
    this.teacherDraft.set(value);
    this.loadTutorTeacherSelections(value);
  }

  protected closeDialog(): void {
    this.dialogError.set('');
    this.dialogMode.set(null);
    this.draft.set(null);
    this.teacherDraft.set(null);
  }

  protected saveCourse(value: ScheduleDraft): void {
    this.dialogError.set('');
    const payload = this.toMutationRequest(value);

    const request$ = value.id
      ? this.courseQueryApi.updateCourse(value.id, payload)
      : this.courseQueryApi.createCourse(payload);

    request$.subscribe({
      next: (course) => {
        this.upsertCourseToCalendar(course);
        this.closeDialog();
      },
      error: (error: unknown) => {
        console.error('[Course Save Failed]', error);
        this.dialogError.set(this.toErrorMessage(error, '課程儲存失敗'));
      },
    });
  }

  protected saveTeacher(value: TeacherDraft): void {
    const validRows = value.teachers.filter((row) => row.teacherId && row.startTime && row.endTime);

    if (!validRows.length) return;

    const requests = validRows.map((row) => {
      const payload = {
        teacherId: row.teacherId,
        date: value.classDate,
        startTime: this.toApiTime(row.startTime),
        endTime: this.toApiTime(row.endTime),
        comment: value.comment || null,
      };

      return this.isPersistedTutorId(row.id)
        ? this.courseQueryApi.updateCourseTutor(row.id, payload)
        : this.courseQueryApi.createCourseTutor(payload);
    });

    forkJoin(requests).subscribe({
      next: () => {
        this.closeDialog();
        this.loadTutorData();
      },
      error: (error: unknown) => {
        console.error('[Tutor Save Failed]', error);
      },
    });
  }

  protected deleteCourse(id: string): void {
    this.dialogError.set('');
    if (!id) return;

    this.courseQueryApi.deleteCourse(id).subscribe({
      next: () => {
        const next = this.sessionsState().filter((session) => session.id !== id);
        this.sessionsState.set(next);
        this.sessionsChange.emit(next);
        this.closeDialog();
      },
      error: (error: unknown) => {
        console.error('[Course Delete Failed]', error);
        this.dialogError.set(this.toErrorMessage(error, '課程刪除失敗'));
      },
    });
  }

  private loadSelections(): void {
    this.courseQueryApi.getSubjectSelections().subscribe((data) => this.subjects.set(data));
    this.courseQueryApi
      .getTeachingMethodSelections()
      .subscribe((data) => this.teachingMethods.set(data));
  }

  private loadCourseSelectionOptions(draft: ScheduleDraft): void {
    const studentRequest = ++this.studentSelectionRequest;

    if (draft.subjectId && draft.teachingMethodId) {
      this.courseQueryApi
        .getStudentSelections(draft.subjectId, draft.teachingMethodId)
        .subscribe((options) => {
          if (studentRequest !== this.studentSelectionRequest) return;
          this.students.set(this.mergeSelectedCourseOptions(options, draft, 'student'));
        });
    } else {
      this.students.set(this.mergeSelectedCourseOptions([], draft, 'student'));
    }

    const teacherRequest = ++this.teacherSelectionRequest;

    if (draft.classDate && draft.startTime && draft.endTime && draft.startTime < draft.endTime) {
      this.courseQueryApi
        .getTeacherSelections(draft.classDate, draft.startTime, draft.endTime)
        .subscribe((options) => {
          if (teacherRequest !== this.teacherSelectionRequest) return;
          this.teachers.set(this.mergeSelectedCourseOptions(options, draft, 'teacher'));
        });
    } else {
      this.teachers.set(this.mergeSelectedCourseOptions([], draft, 'teacher'));
    }
  }

  private seedSelectedCourseOptions(draft: ScheduleDraft): void {
    const names = draft.studentName.split('、');

    this.students.set(
      draft.studentIdList.map((key, index) => ({
        key,
        value: names[index] ?? key,
      })),
    );

    this.teachers.set(
      draft.teacherId
        ? [
            {
              key: draft.teacherId,
              value: draft.teacherName || draft.teacherId,
            },
          ]
        : [],
    );
  }

  private mergeSelectedCourseOptions(
    options: SelectionOptionDto[],
    draft: ScheduleDraft,
    type: 'student' | 'teacher',
  ): SelectionOptionDto[] {
    const selectedIds =
      type === 'student' ? draft.studentIdList : [draft.teacherId].filter(Boolean);

    const current = type === 'student' ? this.students() : this.teachers();
    const keys = new Set(options.map((option) => option.key));

    return [
      ...current.filter((option) => selectedIds.includes(option.key) && !keys.has(option.key)),
      ...options,
    ];
  }

  private loadTutorTeacherSelections(draft: TeacherDraft): void {
    const request = ++this.tutorTeacherSelectionRequest;
    const rows = draft.teachers.filter(
      (row) => draft.classDate && row.startTime && row.endTime && row.startTime < row.endTime,
    );

    if (!rows.length) {
      this.teacherOptionsByRow.set({});
      return;
    }

    forkJoin(
      rows.map((row) =>
        this.courseQueryApi.getTeacherSelections(draft.classDate, row.startTime, row.endTime),
      ),
    ).subscribe((results) => {
      if (request !== this.tutorTeacherSelectionRequest) return;

      const optionsByRow: Record<string, SelectionOptionDto[]> = {};

      rows.forEach((row, index) => {
        const options = results[index];
        const selected = row.teacherId
          ? [{ key: row.teacherId, value: row.teacherName || row.teacherId }]
          : [];
        const keys = new Set(options.map((option) => option.key));

        optionsByRow[row.id] = [...selected.filter((option) => !keys.has(option.key)), ...options];
      });

      this.teacherOptionsByRow.set(optionsByRow);
    });
  }

  private upsertCourseToCalendar(course: CourseDto): void {
    const nextItem = this.toSession(course);
    this.upsertLocalOnly(nextItem);
    this.sessionsChange.emit(this.sessionsState());
  }

  private upsertLocalOnly(nextItem: ScheduleSessionWithApiFields): void {
    const exists = this.sessionsState().some((item) => item.id === nextItem.id);

    const next = exists
      ? this.sessionsState().map((item) => (item.id === nextItem.id ? nextItem : item))
      : [...this.sessionsState(), nextItem];

    this.sessionsState.set(next);
  }

  private toDraft(source: ScheduleSessionWithApiFields): ScheduleDraft {
    return {
      id: source.id,
      category: source.category === '試聽' ? '試聽' : '正式',
      studentIdList: source.studentIdList ?? [source.studentId].filter(Boolean),
      studentName: source.studentName,
      teacherId: source.teacherId ?? this.findOptionKey(this.teachers(), source.teacherName),
      teacherName: source.teacherName,
      subjectId: source.subjectId ?? this.findOptionKey(this.subjects(), source.subjectName),
      subjectName: source.subjectName,
      teachingMethodId:
        source.teachingMethodId ??
        this.findOptionKey(this.teachingMethods(), source.teachingMethodName),
      teachingMethodName: source.teachingMethodName,
      classDate: source.classDate,
      startTime: source.startTime,
      endTime: source.endTime,
      comment: source.comment ?? '',
    };
  }

  private findOptionKey(options: SelectionOptionDto[], value: string): string {
    return options.find((option) => option.value === value)?.key ?? '';
  }

  private toMutationRequest(value: ScheduleDraft): CourseMutationRequestDto {
    return {
      type: value.category,
      templateId: null,
      curriculumId: null,
      subjectId: value.subjectId,
      teachingMethodId: value.teachingMethodId,
      date: value.classDate,
      startTime: value.startTime,
      endTime: value.endTime,
      comment: value.comment || null,
      teacherId: value.teacherId,
      studentIdList: value.studentIdList,
    };
  }

  private toSession(course: CourseDto): ScheduleSessionWithApiFields {
    return {
      id: course.id,
      studentId: course.studentIdList[0] ?? '',
      studentIdList: course.studentIdList ?? [],
      studentName: course.studentNames?.join('、') ?? '',
      category: course.type === '試聽' ? '試聽' : '正式',
      classDate: course.date,
      teacherId: course.teacherId,
      teacherName: course.teacherName,
      subjectId: course.subjectId,
      subjectName: course.subjectName,
      teachingMethodId: course.teachingMethodId,
      teachingMethodName: course.teachingMethodName,
      startTime: this.normalizeTime(course.startTime),
      endTime: this.normalizeTime(course.endTime),
      comment: course.comment ?? '',
    };
  }

  private loadTutorData(): void {
    this.courseQueryApi.getCourseTutors(0, 1000).subscribe({
      next: (response) => {
        const tutors = response.content ?? [];

        this.courseTutors.set(tutors);

        this.scheduleDaysState.update((days) => this.mergeTutorsIntoScheduleDays(days, tutors));
      },
      error: (error: unknown) => {
        console.error('[Tutor Load Failed]', error);
        this.courseTutors.set([]);
      },
    });
  }

  private mergeTutorsIntoScheduleDays(
    days: ExcelCalendarSourceDay[],
    tutors: CourseTutorDto[],
  ): ExcelCalendarSourceDay[] {
    return days.map((day) => {
      const dayTutors = tutors.filter((tutor) => tutor.date === day.date);

      return {
        ...day,
        tutors: dayTutors.map((tutor) => ({
          id: tutor.id,
          tutor_id: tutor.teacherId,
          teacher_id: tutor.teacherId,
          teacher_name: tutor.teacherName,
          name: tutor.teacherName,
          start_time: tutor.startTime,
          end_time: tutor.endTime,
        })),
      };
    });
  }

  private toApiTime(value: string): string {
    return value.length === 5 ? `${value}:00` : value;
  }

  private isPersistedTutorId(value: string): boolean {
    return this.courseTutors().some((tutor) => tutor.id === value);
  }

  private normalizeTime(value: string | null | undefined): string {
    if (!value) return '';
    return value.slice(0, 5);
  }

  private toTimeText(minutes: number): string {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;

    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  /** 取出後端回傳之錯誤訊息（ApiResponse.message），沒有時使用預設文字 */
  private toErrorMessage(error: unknown, fallback: string): string {
    const body = (error as { error?: { message?: unknown } } | null)?.error;
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    return message ? `${fallback}：${message}` : `${fallback}，請稍後再試`;
  }
}
