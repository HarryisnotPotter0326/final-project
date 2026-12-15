import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { catchError, forkJoin, of } from 'rxjs';

import { ButtonModule } from 'primeng/button';

import {
  SelectionOptionDto,
  TemplateCurriculumDto,
  TemplateCurriculumMutationRequestDto,
  TemplateDto,
  TemplateScheduleDayDto,
  TemplateScheduleItemDto,
  TemplateTutorDto,
  TemplateTutorMutationRequestDto,
  TemplatesApiService,
} from '../../../apis/templates-api.service';
import { CourseTemplateCurriculumDialogComponent } from '../course-template-curriculum-dialog/course-template-curriculum-dialog.component';
import { CourseTemplateTutorDialogComponent } from '../course-template-tutor-dialog/course-template-tutor-dialog.component';
import {
  TemplateCurriculumDraft,
  TemplateScheduleDialogMode,
  TemplateTutorDraft,
} from './models/template-schedule-dialog.model';

type TemplateCalendarSession = {
  id: string;
  studentName: string;
  teacherName: string;
  subjectName: string;
  teachingMethodName: string;
  week: number;
  startTime: string;
  endTime: string;
  psColumnIndex: number;
};

type TemplateCalendarCell = {
  sessionId: string;
  studentName: string;
  teacherName: string;
  subjectName: string;
  teachingMethodName: string;
  startTime: string;
  endTime: string;
};

type TemplateCalendarColumn = {
  key: string;
  label: 'PS1' | 'PS2';
  indexInDay: number;
};

type TemplateCalendarPeriod = {
  key: string;
  extraRowKey: string;
  labelLines: string[];
  startMinutes: number;
  endMinutes: number;
  rowCount: number;
};

type TemplateCalendarDisplayRow = {
  key: string;
  period: TemplateCalendarPeriod;
  rowIndexInPeriod: number;
  isPeriodStart: boolean;
};

type TemplateCalendarDayBlock = {
  key: string;
  week: number;
  weekLabel: string;
  dateText: string;
  weekdayLabel: string;
  tutorNamesText: string;
  tutorTimesText: string;
  columns: TemplateCalendarColumn[];
  displayRows: TemplateCalendarDisplayRow[];
  matrix: (TemplateCalendarCell | null)[][];
};

const COLUMN_LABELS: Array<'PS1' | 'PS2'> = ['PS1', 'PS2', 'PS1', 'PS2'];

const DEFAULT_WEEKDAY_PERIOD_TEXTS = [
  { key: 'weekday-1510-1640', text: '15:10 ~ 16:40', rowCount: 6 },
  { key: 'weekday-1700-1830', text: '17:00 ~ 18:30', rowCount: 10 },
  { key: 'weekday-1830-2000', text: '18:30 ~ 20:00', rowCount: 18 },
  { key: 'weekday-2010-2140', text: '20:10 ~ 21:40', rowCount: 10 },
];

const DEFAULT_WEEKEND_PERIOD_TEXTS = [
  { key: 'weekend-0900-1030', text: '09:00 ~ 10:30', rowCount: 10 },
  { key: 'weekend-1040-1210', text: '10:40 ~ 12:10', rowCount: 14 },
  { key: 'weekend-1330-1500', text: '13:30 ~ 15:00', rowCount: 10 },
  { key: 'weekend-1510-1640', text: '15:10 ~ 16:40', rowCount: 8 },
  { key: 'weekend-1700-1830', text: '17:00 ~ 18:30', rowCount: 8 },
];

@Component({
  selector: 'app-course-template-schedule-page',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    CourseTemplateCurriculumDialogComponent,
    CourseTemplateTutorDialogComponent,
  ],
  templateUrl: './course-template-schedule-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './course-template-schedule-page.component.scss',
})
export class CourseTemplateSchedulePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly templatesApi = inject(TemplatesApiService);

  protected readonly templateId = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  protected readonly template = signal<TemplateDto | null>(null);
  protected readonly scheduleDays = signal<TemplateScheduleDayDto[]>([]);
  protected readonly curriculums = signal<TemplateCurriculumDto[]>([]);
  protected readonly tutors = signal<TemplateTutorDto[]>([]);
  protected readonly extraRows = signal<Record<string, number>>({});

  protected readonly dialogMode = signal<TemplateScheduleDialogMode>(null);
  protected readonly curriculumDraft = signal<TemplateCurriculumDraft | null>(null);
  protected readonly tutorDraft = signal<TemplateTutorDraft | null>(null);

  protected readonly students = signal<SelectionOptionDto[]>([]);
  protected readonly teachers = signal<SelectionOptionDto[]>([]);
  protected readonly subjects = signal<SelectionOptionDto[]>([]);
  protected readonly teachingMethods = signal<SelectionOptionDto[]>([]);

  protected readonly errorMessage = signal('');
  protected readonly isLoading = signal(false);

  protected readonly title = computed(() => {
    const current = this.template();
    return current ? `${current.name} 課表` : '課表模板預覽';
  });

  protected readonly vm = computed(() => ({
    dayBlocks: this.normalizeDayBlockHeights(
      this.buildTemplateWeekDays().map((day) => this.buildDayBlock(day)),
    ),
  }));

  protected readonly hasCalendarDays = computed(() => this.vm().dayBlocks.length > 0);

  constructor() {
    this.loadTemplate();
    this.loadSelections();
    this.loadSchedule();
  }

  protected onBack(): void {
    void this.router.navigateByUrl('/course-templates');
  }

  protected getCell(
    dayIndex: number,
    rowIndex: number,
    colIndex: number,
  ): TemplateCalendarCell | null {
    return this.vm().dayBlocks[dayIndex]?.matrix[rowIndex]?.[colIndex] ?? null;
  }

  protected addPeriodRow(extraRowKey: string): void {
    this.extraRows.update((state) => ({
      ...state,
      [extraRowKey]: (state[extraRowKey] ?? 0) + 1,
    }));
  }

  protected openCourseCreate(dayIndex: number, rowIndex: number): void {
    const day = this.vm().dayBlocks[dayIndex];
    const row = day?.displayRows[rowIndex];
    const templateId = this.templateId();

    if (!day || !row || !templateId) return;

    this.curriculumDraft.set({
      id: '',
      templateId,
      subjectId: '',
      subjectName: '',
      teachingMethodId: '',
      teachingMethodName: '',
      week: day.week,
      weekLabel: day.weekLabel,
      startTime: this.toTimeText(row.period.startMinutes),
      endTime: this.toTimeText(row.period.endMinutes),
      comment: '',
      teacherId: '',
      teacherName: '',
      studentIdList: [],
      studentName: '',
    });

    this.dialogMode.set('curriculum-create');
  }

  protected openCourseView(cell: TemplateCalendarCell): void {
    const current = this.curriculums().find((item) => item.id === cell.sessionId);

    if (!current) {
      this.errorMessage.set('找不到課程完整資料，請重新整理後再試。');
      return;
    }

    this.curriculumDraft.set(this.toCurriculumDraft(current));
    this.dialogMode.set('curriculum-view');
  }

  protected openTutorView(day: TemplateCalendarDayBlock): void {
    const templateId = this.templateId();
    if (!templateId) return;

    const rows = this.tutors()
      .filter((item) => item.week === day.week)
      .map((item) => ({
        rowId: item.id,
        tutorId: item.id,
        teacherId: item.teacher.id,
        teacherName: item.teacher.name,
        startTime: this.normalizeTime(item.startTime),
        endTime: this.normalizeTime(item.endTime),
        comment: item.comment ?? '',
      }));

    this.tutorDraft.set({
      templateId,
      week: day.week,
      weekLabel: day.weekLabel,
      tutors: rows.length
        ? rows
        : [
            {
              rowId: crypto.randomUUID(),
              tutorId: '',
              teacherId: '',
              teacherName: '',
              startTime: '09:00',
              endTime: '18:00',
              comment: '',
            },
          ],
    });

    this.dialogMode.set('tutor-view');
  }

  protected onDialogModeChange(mode: TemplateScheduleDialogMode): void {
    this.dialogMode.set(mode);
  }

  protected onCurriculumDraftChange(value: TemplateCurriculumDraft): void {
    this.curriculumDraft.set(value);
  }

  protected onTutorDraftChange(value: TemplateTutorDraft): void {
    this.tutorDraft.set(value);
  }

  protected closeDialog(): void {
    this.dialogMode.set(null);
    this.curriculumDraft.set(null);
    this.tutorDraft.set(null);
    this.errorMessage.set('');
  }

  protected saveCurriculum(draft: TemplateCurriculumDraft): void {
    if (!draft.startTime || !draft.endTime || draft.startTime >= draft.endTime) {
      this.errorMessage.set('開始時間必須早於結束時間。');
      return;
    }

    if (
      !draft.subjectId ||
      !draft.teachingMethodId ||
      !draft.teacherId ||
      !draft.studentIdList.length
    ) {
      this.errorMessage.set('請完整選擇教學科目、教學方式、老師與學生。');
      return;
    }

    const payload: TemplateCurriculumMutationRequestDto = {
      templateId: draft.templateId,
      subjectId: draft.subjectId,
      teachingMethodId: draft.teachingMethodId,
      week: draft.week,
      startTime: this.toApiTime(draft.startTime),
      endTime: this.toApiTime(draft.endTime),
      comment: draft.comment || null,
      teacherId: draft.teacherId,
      studentIdList: draft.studentIdList,
    };

    const request$ = draft.id
      ? this.templatesApi.updateTemplateCurriculum(draft.id, payload)
      : this.templatesApi.createTemplateCurriculum(payload);

    request$.subscribe({
      next: () => this.afterMutationSuccess(),
      error: (error) => {
        this.errorMessage.set(error?.error?.message || '模板課程儲存失敗。');
      },
    });
  }

  protected deleteCurriculum(id: string): void {
    this.templatesApi.deleteTemplateCurriculum(id).subscribe({
      next: () => this.afterMutationSuccess(),
      error: (error) => {
        this.errorMessage.set(error?.error?.message || '模板課程刪除失敗。');
      },
    });
  }

  protected saveTutor(draft: TemplateTutorDraft): void {
    const validRows = draft.tutors.filter((row) => row.teacherId && row.startTime && row.endTime);

    if (!validRows.length) {
      this.errorMessage.set('請至少選擇一位輔導老師。');
      return;
    }

    if (validRows.some((row) => row.startTime >= row.endTime)) {
      this.errorMessage.set('開始時間必須早於結束時間。');
      return;
    }

    const requests = validRows.map((row) => {
      const payload: TemplateTutorMutationRequestDto = {
        templateId: draft.templateId,
        teacherId: row.teacherId,
        week: draft.week,
        startTime: this.toApiTime(row.startTime),
        endTime: this.toApiTime(row.endTime),
        comment: row.comment || null,
      };

      return row.tutorId
        ? this.templatesApi.updateTemplateTutor(row.tutorId, payload)
        : this.templatesApi.createTemplateTutor(payload);
    });

    forkJoin(requests).subscribe({
      next: () => this.afterMutationSuccess(),
      error: (error) => {
        this.errorMessage.set(error?.error?.message || '輔導老師儲存失敗。');
      },
    });
  }

  protected deleteTutor(id: string): void {
    this.templatesApi.deleteTemplateTutor(id).subscribe({
      next: () => this.afterMutationSuccess(),
      error: (error) => {
        this.errorMessage.set(error?.error?.message || '輔導老師刪除失敗。');
      },
    });
  }

  private loadTemplate(): void {
    const id = this.templateId();
    if (!id) return;

    this.templatesApi.getTemplate(id).subscribe({
      next: (template) => this.template.set(template),
      error: () => this.template.set(null),
    });
  }

  private loadSelections(): void {
    forkJoin({
      students: this.templatesApi.getStudentSelections().pipe(catchError(() => of([]))),
      teachers: this.templatesApi.getTeacherSelections().pipe(catchError(() => of([]))),
      subjects: this.templatesApi.getSubjectSelections().pipe(catchError(() => of([]))),
      teachingMethods: this.templatesApi
        .getTeachingMethodSelections()
        .pipe(catchError(() => of([]))),
    }).subscribe(({ students, teachers, subjects, teachingMethods }) => {
      this.students.set(this.uniqueOptions(students));
      this.teachers.set(this.uniqueOptions(teachers));
      this.subjects.set(this.uniqueOptions(subjects));
      this.teachingMethods.set(this.uniqueOptions(teachingMethods));
    });
  }

  private loadSchedule(): void {
    const id = this.templateId();

    if (!id) {
      this.errorMessage.set('找不到模板 ID。');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      schedule: this.templatesApi.getTemplateSchedule(id),
      curriculums: this.templatesApi.getTemplateCurriculums(),
      tutors: this.templatesApi.getTemplateTutors(),
    }).subscribe({
      next: ({ schedule, curriculums, tutors }) => {
        this.scheduleDays.set(schedule.courses ?? []);
        this.curriculums.set(curriculums.filter((item) => item.template.id === id));
        this.tutors.set(tutors.filter((item) => item.template.id === id));
        this.isLoading.set(false);
      },
      error: (error) => {
        this.scheduleDays.set([]);
        this.curriculums.set([]);
        this.tutors.set([]);
        this.isLoading.set(false);
        this.errorMessage.set(error?.error?.message || '模板課表載入失敗，請稍後再試。');
      },
    });
  }

  private afterMutationSuccess(): void {
    this.closeDialog();
    this.loadSchedule();
  }

  private buildTemplateWeekDays(): TemplateScheduleDayDto[] {
    const existed = new Map<number, TemplateScheduleDayDto>();

    for (const day of this.scheduleDays()) {
      existed.set(day.week, day);
    }

    return [1, 2, 3, 4, 5, 6, 7].map(
      (week) =>
        existed.get(week) ?? {
          date: null,
          week,
          tutors: [],
          course: {},
        },
    );
  }

  private toTemplateTutorNamesText(tutors: TemplateTutorDto[]): string {
    const names = tutors.map((tutor) => tutor.teacher?.name?.trim() ?? '').filter(Boolean);

    return names.length ? names.join('/') : '';
  }

  private toTemplateTutorTimesText(tutors: TemplateTutorDto[]): string {
    const times = tutors
      .map((tutor) => {
        const start = this.normalizeTime(tutor.startTime);
        const end = this.normalizeTime(tutor.endTime);

        if (!start || !end) return '';

        return `${start.replace(':', '')}-${end.replace(':', '')}`;
      })
      .filter(Boolean);

    return times.length ? times.join('/') : '';
  }

  private buildDayBlock(day: TemplateScheduleDayDto): TemplateCalendarDayBlock {
    const periods = this.buildPeriods(day);
    const columns = this.buildColumns(day.week);
    const displayRows = this.buildDisplayRows(periods);
    const sessions = this.toCalendarSessions(day);
    const matrix = this.buildMatrix(displayRows, columns, sessions);

    const tutorRows = this.tutors().filter((item) => item.week === day.week);

    return {
      key: `template-week-${day.week}`,
      week: day.week,
      weekLabel: `星期${this.toWeekdayFromTemplateWeek(day.week)}`,
      dateText: `星期${this.toWeekdayFromTemplateWeek(day.week)}`,
      weekdayLabel: '',
      tutorNamesText: this.toTemplateTutorNamesText(tutorRows),
      tutorTimesText: this.toTemplateTutorTimesText(tutorRows),
      columns,
      displayRows,
      matrix,
    };
  }

  private buildPeriods(day: TemplateScheduleDayDto): TemplateCalendarPeriod[] {
    const periodTexts = Object.keys(day.course ?? {}).filter((key) => key !== 'others');

    const periods = periodTexts.length
      ? periodTexts.map((text, index) =>
          this.createPeriod(
            `api-week-${day.week}-${index}`,
            day.week,
            text,
            this.resolveRowCount(text),
          ),
        )
      : this.buildDefaultPeriods(day.week);

    return periods.map((period) => ({
      ...period,
      rowCount: period.rowCount + (this.extraRows()[period.extraRowKey] ?? 0),
    }));
  }

  private buildDefaultPeriods(week: number): TemplateCalendarPeriod[] {
    const source =
      week === 6 || week === 7 ? DEFAULT_WEEKEND_PERIOD_TEXTS : DEFAULT_WEEKDAY_PERIOD_TEXTS;
    return source.map((item) => this.createPeriod(item.key, week, item.text, item.rowCount));
  }

  private buildColumns(week: number): TemplateCalendarColumn[] {
    return COLUMN_LABELS.map((label, index) => ({
      key: `template-week-${week}__${index}`,
      label,
      indexInDay: index,
    }));
  }

  private buildDisplayRows(periods: TemplateCalendarPeriod[]): TemplateCalendarDisplayRow[] {
    return periods.flatMap((period) =>
      Array.from({ length: period.rowCount }).map((_, rowIndexInPeriod) => ({
        key: `${period.key}__${rowIndexInPeriod}`,
        period,
        rowIndexInPeriod,
        isPeriodStart: rowIndexInPeriod === 0,
      })),
    );
  }

  private toCalendarSessions(day: TemplateScheduleDayDto): TemplateCalendarSession[] {
    const grouped = new Map<string, TemplateCalendarSession>();

    for (const [periodText, groupMap] of Object.entries(day.course ?? {})) {
      this.appendScheduleItems(grouped, day.week, periodText, groupMap?.['ps1'] ?? [], 0);
      this.appendScheduleItems(grouped, day.week, periodText, groupMap?.['ps2'] ?? [], 1);
    }

    return Array.from(grouped.values());
  }

  private appendScheduleItems(
    grouped: Map<string, TemplateCalendarSession>,
    week: number,
    periodText: string,
    items: TemplateScheduleItemDto[],
    psColumnIndex: number,
  ): void {
    for (const item of items) {
      const startTime = this.normalizeTime(item.start_time) || this.parsePeriodStart(periodText);
      const endTime = this.normalizeTime(item.end_time) || this.parsePeriodEnd(periodText);

      const key = [
        week,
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
        studentName: item.student_name,
        teacherName: item.teacher_name,
        subjectName: item.subject_name,
        teachingMethodName: '',
        week,
        startTime,
        endTime,
        psColumnIndex,
      });
    }
  }

  private buildMatrix(
    displayRows: TemplateCalendarDisplayRow[],
    columns: TemplateCalendarColumn[],
    sessions: TemplateCalendarSession[],
  ): (TemplateCalendarCell | null)[][] {
    const matrix = displayRows.map(() => columns.map(() => null as TemplateCalendarCell | null));

    const sortedSessions = [...sessions].sort(
      (a, b) => this.timeToMinutes(a.startTime) - this.timeToMinutes(b.startTime),
    );

    for (const session of sortedSessions) {
      this.placeSession(matrix, displayRows, columns, session);
    }

    return matrix;
  }

  private placeSession(
    matrix: (TemplateCalendarCell | null)[][],
    displayRows: TemplateCalendarDisplayRow[],
    columns: TemplateCalendarColumn[],
    session: TemplateCalendarSession,
  ): void {
    const period = this.findPeriod(displayRows, session.startTime);
    if (!period) return;

    const periodStartRowIndex = displayRows.findIndex(
      (row) => row.period.key === period.key && row.rowIndexInPeriod === 0,
    );

    if (periodStartRowIndex < 0) return;

    const preferredRowIndex = this.findTargetRowIndex(
      displayRows,
      periodStartRowIndex,
      period,
      session.startTime,
    );
    if (preferredRowIndex < 0) return;

    const targetLabel = session.psColumnIndex === 1 ? 'PS2' : 'PS1';

    const candidateColumnIndexes = columns
      .map((column, index) => ({ column, index }))
      .filter((item) => item.column.label === targetLabel)
      .map((item) => item.index);

    const target = this.findAvailablePositionInSamePsColumns(
      matrix,
      displayRows,
      preferredRowIndex,
      period,
      candidateColumnIndexes,
    );

    if (!target) return;

    matrix[target.rowIndex][target.columnIndex] = {
      sessionId: session.id,
      studentName: session.studentName,
      teacherName: session.teacherName,
      subjectName: session.subjectName,
      teachingMethodName: session.teachingMethodName,
      startTime: session.startTime,
      endTime: session.endTime,
    };
  }

  private findTargetRowIndex(
    displayRows: TemplateCalendarDisplayRow[],
    periodStartRowIndex: number,
    period: TemplateCalendarPeriod,
    startTime: string,
  ): number {
    const startMinutes = this.timeToMinutes(startTime);
    const totalMinutes = Math.max(period.endMinutes - period.startMinutes, 1);
    const offsetMinutes = Math.max(startMinutes - period.startMinutes, 0);
    const estimatedOffset = Math.floor((offsetMinutes / totalMinutes) * period.rowCount);
    const safeOffset = Math.min(Math.max(estimatedOffset, 0), period.rowCount - 1);
    const rowIndex = periodStartRowIndex + safeOffset;

    return displayRows[rowIndex] ? rowIndex : -1;
  }

  private findAvailablePositionInSamePsColumns(
    matrix: (TemplateCalendarCell | null)[][],
    displayRows: TemplateCalendarDisplayRow[],
    preferredRowIndex: number,
    period: TemplateCalendarPeriod,
    candidateColumnIndexes: number[],
  ): { rowIndex: number; columnIndex: number } | null {
    const periodRows = displayRows
      .map((row, index) => ({ row, index }))
      .filter((item) => item.row.period.key === period.key);

    const startPosition = periodRows.findIndex((item) => item.index === preferredRowIndex);

    const orderedRows =
      startPosition >= 0
        ? [...periodRows.slice(startPosition), ...periodRows.slice(0, startPosition)]
        : periodRows;

    for (const item of orderedRows) {
      for (const columnIndex of candidateColumnIndexes) {
        if (!matrix[item.index]?.[columnIndex]) {
          return {
            rowIndex: item.index,
            columnIndex,
          };
        }
      }
    }

    return null;
  }

  private findPeriod(
    displayRows: TemplateCalendarDisplayRow[],
    startTime: string,
  ): TemplateCalendarPeriod | null {
    const minutes = this.timeToMinutes(startTime);
    const periods = displayRows.filter((row) => row.isPeriodStart).map((row) => row.period);

    return (
      periods.find((period) => minutes >= period.startMinutes && minutes < period.endMinutes) ??
      null
    );
  }

  private createPeriod(
    key: string,
    week: number,
    text: string,
    rowCount: number,
  ): TemplateCalendarPeriod {
    const [startTime, endTime] = this.parsePeriodText(text);

    return {
      key: `${key}-${week}`,
      extraRowKey: `template-week-${week}__${startTime}-${endTime}`,
      labelLines: [startTime, '~', endTime],
      startMinutes: this.timeToMinutes(startTime),
      endMinutes: this.timeToMinutes(endTime),
      rowCount,
    };
  }

  private normalizeDayBlockHeights(
    dayBlocks: TemplateCalendarDayBlock[],
  ): TemplateCalendarDayBlock[] {
    const maxRowCount = Math.max(...dayBlocks.map((day) => day.displayRows.length), 0);

    return dayBlocks.map((day) => {
      const missingRowCount = maxRowCount - day.displayRows.length;
      if (missingRowCount <= 0) return day;

      const fillerPeriod: TemplateCalendarPeriod = {
        key: `${day.key}__filler`,
        extraRowKey: `${day.key}__filler`,
        labelLines: [''],
        startMinutes: 0,
        endMinutes: 0,
        rowCount: missingRowCount,
      };

      const fillerRows = Array.from({ length: missingRowCount }).map((_, index) => ({
        key: `${fillerPeriod.key}__${index}`,
        period: fillerPeriod,
        rowIndexInPeriod: index,
        isPeriodStart: index === 0,
      }));

      const fillerMatrixRows = fillerRows.map(() =>
        day.columns.map(() => null as TemplateCalendarCell | null),
      );

      return {
        ...day,
        displayRows: [...day.displayRows, ...fillerRows],
        matrix: [...day.matrix, ...fillerMatrixRows],
      };
    });
  }

  private toCurriculumDraft(item: TemplateCurriculumDto): TemplateCurriculumDraft {
    return {
      id: item.id,
      templateId: item.template.id,
      subjectId: item.subject.id,
      subjectName: item.subject.name,
      teachingMethodId: item.teachingMethod.id,
      teachingMethodName: item.teachingMethod.name,
      week: item.week,
      weekLabel: `星期${this.toWeekdayFromTemplateWeek(item.week)}`,
      startTime: this.normalizeTime(item.startTime),
      endTime: this.normalizeTime(item.endTime),
      comment: item.comment ?? '',
      teacherId: item.teacher.id,
      teacherName: item.teacher.name,
      studentIdList: item.students.map((student) => student.id),
      studentName: item.students.map((student) => student.name).join('、'),
    };
  }

  private uniqueOptions(options: SelectionOptionDto[]): SelectionOptionDto[] {
    const map = new Map<string, SelectionOptionDto>();

    for (const option of options) {
      if (!option.key) continue;
      map.set(option.key, option);
    }

    return Array.from(map.values());
  }

  private resolveRowCount(text: string): number {
    const [startTime, endTime] = this.parsePeriodText(text);
    const minutes = this.timeToMinutes(endTime) - this.timeToMinutes(startTime);

    return Math.max(Math.ceil(minutes / 15), 4);
  }

  private parsePeriodText(text: string): [string, string] {
    const [start = '', end = ''] = text.split('~').map((item) => item.trim());
    return [this.normalizeTime(start), this.normalizeTime(end)];
  }

  private parsePeriodStart(periodText: string): string {
    return this.normalizeTime(periodText.split('~')[0]?.trim() ?? '');
  }

  private parsePeriodEnd(periodText: string): string {
    return this.normalizeTime(periodText.split('~')[1]?.trim() ?? '');
  }

  private toWeekdayFromTemplateWeek(week: number): string {
    return ['', '一', '二', '三', '四', '五', '六', '日'][week] ?? '';
  }

  private normalizeTime(value: string | null | undefined): string {
    if (!value) return '';
    return value.slice(0, 5);
  }

  private timeToMinutes(time: string): number {
    const [hour, minute] = time.split(':').map(Number);
    return (hour || 0) * 60 + (minute || 0);
  }

  private toTimeText(minutes: number): string {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;

    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  private toApiTime(value: string): string {
    if (!value) return '';
    return value.length === 5 ? `${value}:00` : value;
  }
}
