import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { combineLatest, forkJoin, of } from 'rxjs';
import { catchError, startWith, switchMap, tap } from 'rxjs/operators';

import {
  CourseMutationRequestDto,
  CourseQueryApiService,
  SelectionOptionDto,
} from '../../../apis/course-query-api.service';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';

type Mode = 'create' | 'view' | 'edit';

@Component({
  selector: 'app-course-schedule-course-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormPageShellComponent,
    ButtonModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
  ],
  templateUrl: './course-schedule-course-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './course-schedule-course-form-page.component.scss',
})
export class CourseScheduleCourseFormPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly courseQueryApi = inject(CourseQueryApiService);

  protected readonly scheduleId = signal<string | null>(
    this.route.snapshot.paramMap.get('scheduleId'),
  );
  protected readonly mode = signal<Mode>((this.route.snapshot.data['mode'] as Mode) ?? 'create');
  protected readonly errorMessage = signal('');
  protected readonly isSaving = signal(false);

  protected readonly students = signal<SelectionOptionDto[]>([]);
  protected readonly teachers = signal<SelectionOptionDto[]>([]);
  protected readonly subjects = signal<SelectionOptionDto[]>([]);
  protected readonly teachingMethods = signal<SelectionOptionDto[]>([]);

  protected readonly categoryOptions = [
    { label: '正式', value: '正式' },
    { label: '試聽', value: '試聽' },
  ];

  protected readonly form = this.fb.nonNullable.group({
    category: '正式',
    subjectId: '',
    teachingMethodId: '',
    studentPicker: '',
    studentIdList: this.fb.nonNullable.control<string[]>([]),
    teacherId: '',
    classDate: '',
    startTime: '',
    endTime: '',
    comment: '',
  });

  protected readonly title = computed(() => {
    if (this.mode() === 'view') return '查看課程';
    if (this.mode() === 'edit') return '修改課程';
    return '新增課程';
  });

  protected readonly subtitle = computed(() => {
    if (this.mode() === 'view') return '查看課程與排課內容';
    if (this.mode() === 'edit') return '調整課程與排課內容';
    return '建立新的課程排程';
  });

  protected readonly selectedStudentIds = signal<string[]>([]);

  protected studentSelectionEmptyMessage(): string {
    return this.form.controls.subjectId.value && this.form.controls.teachingMethodId.value
      ? '目前沒有該科目與教學方式尚有剩餘堂數的學生'
      : '請先選擇教學科目與教學方式';
  }

  protected readonly selectedStudents = computed(() => {
    const selectedIds = this.selectedStudentIds();

    return selectedIds
      .map((id) => this.students().find((student) => student.key === id))
      .filter((student): student is SelectionOptionDto => Boolean(student));
  });

  constructor() {
    this.loadSelections();
    this.bindCourseSelectionChanges();

    this.form.controls.studentPicker.valueChanges.subscribe((studentId) => {
      if (!studentId) return;
      this.addStudent(studentId);
    });

    if (this.mode() !== 'create') {
      this.loadCourse();
    }

    if (this.mode() === 'view') {
      this.form.disable();
    }
  }

  protected addStudent(studentId: string | null): void {
    if (!studentId || this.mode() === 'view') return;

    const currentIds = this.selectedStudentIds();

    if (!currentIds.includes(studentId)) {
      const nextIds = [...currentIds, studentId];

      this.selectedStudentIds.set(nextIds);
      this.form.controls.studentIdList.setValue(nextIds);
    }

    this.form.controls.studentPicker.setValue('', {
      emitEvent: false,
    });
  }

  protected removeStudent(studentId: string): void {
    if (this.mode() === 'view') return;

    const nextIds = this.selectedStudentIds().filter((id) => id !== studentId);

    this.selectedStudentIds.set(nextIds);
    this.form.controls.studentIdList.setValue(nextIds);
  }

  protected onBack(): void {
    void this.router.navigateByUrl('/courses');
  }

  protected onEdit(): void {
    const scheduleId = this.scheduleId();

    if (!scheduleId) return;

    void this.router.navigateByUrl(`/courses/${scheduleId}/edit`);
  }

  protected onSave(): void {
    this.errorMessage.set('');

    const payload = this.buildPayload();
    const validationMessage = this.validatePayload(payload);

    if (validationMessage) {
      this.errorMessage.set(validationMessage);
      return;
    }

    this.isSaving.set(true);

    const request$ =
      this.mode() === 'edit' && this.scheduleId()
        ? this.courseQueryApi.updateCourse(this.scheduleId()!, payload)
        : this.courseQueryApi.createCourse(payload);

    request$.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.onBack();
      },
      error: (error) => {
        this.isSaving.set(false);
        this.errorMessage.set(error?.error?.message || '課程儲存失敗，請稍後再試。');
      },
    });
  }

  protected onDelete(): void {
    const id = this.scheduleId();

    if (!id) {
      this.errorMessage.set('找不到要刪除的課程 ID。');
      return;
    }

    this.courseQueryApi.deleteCourse(id).subscribe({
      next: () => this.onBack(),
      error: (error) => {
        this.errorMessage.set(error?.error?.message || '刪除課程失敗，請稍後再試。');
      },
    });
  }

  private loadSelections(): void {
    forkJoin({
      subjects: this.courseQueryApi.getSubjectSelections(),
      teachingMethods: this.courseQueryApi.getTeachingMethodSelections(),
    }).subscribe({
      next: ({ subjects, teachingMethods }) => {
        this.subjects.set(subjects);
        this.teachingMethods.set(teachingMethods);
      },
      error: () => {
        this.errorMessage.set('下拉選單資料載入失敗。');
      },
    });
  }

  private bindCourseSelectionChanges(): void {
    combineLatest([
      this.form.controls.subjectId.valueChanges.pipe(startWith(this.form.controls.subjectId.value)),
      this.form.controls.teachingMethodId.valueChanges.pipe(
        startWith(this.form.controls.teachingMethodId.value),
      ),
    ])
      .pipe(
        switchMap(([subjectId, teachingMethodId]) =>
          subjectId && teachingMethodId
            ? this.courseQueryApi.getStudentSelections(subjectId, teachingMethodId).pipe(
                tap(() => {
                  if (this.errorMessage() === '學生選項載入失敗，請稍後再試。') {
                    this.errorMessage.set('');
                  }
                }),
                catchError(() => {
                  this.errorMessage.set('學生選項載入失敗，請稍後再試。');
                  return of(this.students());
                }),
              )
            : of([]),
        ),
      )
      .subscribe((students) => this.applyAvailableStudentSelections(students));

    combineLatest([
      this.form.controls.classDate.valueChanges.pipe(startWith(this.form.controls.classDate.value)),
      this.form.controls.startTime.valueChanges.pipe(startWith(this.form.controls.startTime.value)),
      this.form.controls.endTime.valueChanges.pipe(startWith(this.form.controls.endTime.value)),
    ])
      .pipe(
        switchMap(([date, startTime, endTime]) =>
          date && startTime && endTime && startTime < endTime
            ? this.courseQueryApi.getTeacherSelections(date, startTime, endTime)
            : of([]),
        ),
      )
      .subscribe((teachers) => this.teachers.set(this.keepSelectedOptions(teachers, 'teacher')));
  }

  private keepSelectedOptions(
    options: SelectionOptionDto[],
    type: 'student' | 'teacher',
  ): SelectionOptionDto[] {
    const selectedIds =
      type === 'student'
        ? this.selectedStudentIds()
        : [this.form.controls.teacherId.value].filter(Boolean);

    const existing = (type === 'student' ? this.students() : this.teachers()).filter((option) =>
      selectedIds.includes(option.key),
    );

    const keys = new Set(options.map((option) => option.key));

    return [...existing.filter((option) => !keys.has(option.key)), ...options];
  }

  private applyAvailableStudentSelections(students: SelectionOptionDto[]): void {
    if (this.mode() !== 'create') {
      this.students.set(this.keepSelectedOptions(students, 'student'));
      return;
    }

    const eligibleIds = new Set(students.map((student) => student.key));
    const selectedIds = this.selectedStudentIds().filter((id) => eligibleIds.has(id));
    this.students.set(students);
    this.selectedStudentIds.set(selectedIds);
    this.form.controls.studentIdList.setValue(selectedIds);
  }

  private loadCourse(): void {
    const id = this.scheduleId();
    if (!id) return;

    this.courseQueryApi.getCourse(id).subscribe({
      next: (course) => {
        const studentIdList = course.studentIdList ?? [];

        this.students.set([
          ...studentIdList.map((key, index) => ({
            key,
            value: course.studentNames?.[index] ?? key,
          })),
          ...this.students().filter((option) => !studentIdList.includes(option.key)),
        ]);

        this.teachers.set([
          { key: course.teacherId, value: course.teacherName },
          ...this.teachers().filter((option) => option.key !== course.teacherId),
        ]);

        this.form.patchValue({
          category: course.type === '試聽' ? '試聽' : '正式',
          subjectId: course.subjectId,
          teachingMethodId: course.teachingMethodId,
          studentPicker: '',
          studentIdList: course.studentIdList ?? [],
          teacherId: course.teacherId,
          classDate: course.date,
          startTime: this.normalizeTimeForInput(course.startTime),
          endTime: this.normalizeTimeForInput(course.endTime),
          comment: course.comment ?? '',
        });

        this.selectedStudentIds.set(studentIdList);
      },
      error: (error) => {
        this.errorMessage.set(error?.error?.message || '課程資料載入失敗。');
      },
    });
  }

  private buildPayload(): CourseMutationRequestDto {
    const value = this.form.getRawValue();

    return {
      type: value.category,
      templateId: null,
      curriculumId: null,
      subjectId: value.subjectId,
      teachingMethodId: value.teachingMethodId,
      date: value.classDate,
      startTime: this.normalizeTimeForApi(value.startTime),
      endTime: this.normalizeTimeForApi(value.endTime),
      comment: value.comment.trim() || null,
      teacherId: value.teacherId,
      studentIdList: value.studentIdList,
    };
  }

  private validatePayload(payload: CourseMutationRequestDto): string {
    if (!payload.type) return '請選擇課程類別。';
    if (!payload.subjectId) return '請選擇教學科目。';
    if (!payload.teachingMethodId) return '請選擇教學方式。';
    if (!payload.studentIdList.length) return '請至少選擇一位學生。';
    if (!payload.teacherId) return '請選擇老師。';
    if (!payload.date) return '請選擇日期。';
    if (!payload.startTime) return '請選擇開始時間。';
    if (!payload.endTime) return '請選擇結束時間。';

    return '';
  }

  private normalizeTimeForApi(value: string): string {
    if (!value) return '';
    return value.slice(0, 5);
  }

  private normalizeTimeForInput(value: string): string {
    if (!value) return '';
    return value.slice(0, 5);
  }
}
