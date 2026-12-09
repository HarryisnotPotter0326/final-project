import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'primeng/tooltip';

import { CourseAttendDto, SelectionOptionDto } from '../../../apis/course-query-api.service';
import {
  AttendanceRow,
  AttendanceStatus,
  ScheduleDialogMode,
  ScheduleDraft,
  SplitCourseRow,
} from './models/course-schedule-dialog.model';

@Component({
  selector: 'app-course-schedule-course-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, TooltipModule],
  templateUrl: './course-schedule-course-dialog.component.html',
  styleUrl: './course-schedule-course-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseScheduleCourseDialogComponent {
  private readonly draftState = signal<ScheduleDraft | null>(null);

  @Input({ required: true }) mode: ScheduleDialogMode = null;

  @Input({ required: true })
  set draft(value: ScheduleDraft | null) {
    this.draftState.set(value);
  }

  get draft(): ScheduleDraft | null {
    return this.draftState();
  }

  @Input() students: SelectionOptionDto[] = [];
  @Input() teachers: SelectionOptionDto[] = [];
  @Input() subjects: SelectionOptionDto[] = [];
  @Input() teachingMethods: SelectionOptionDto[] = [];
  @Input() attends: CourseAttendDto[] = [];
  /** 送出失敗時由父元件傳入之錯誤訊息 */
  @Input() errorMessage = '';

  @Output() readonly modeChange = new EventEmitter<ScheduleDialogMode>();
  @Output() readonly draftChange = new EventEmitter<ScheduleDraft>();
  @Output() readonly saveCourse = new EventEmitter<ScheduleDraft>();
  @Output() readonly deleteCourse = new EventEmitter<string>();
  @Output() readonly saveAttendance = new EventEmitter<AttendanceRow[]>();
  @Output() readonly splitCourse = new EventEmitter<SplitCourseRow[]>();
  @Output() readonly closeDialog = new EventEmitter<void>();

  protected readonly attendanceRows = signal<AttendanceRow[]>([]);
  protected readonly splitRows = signal<SplitCourseRow[]>([]);
  protected readonly splitErrorMessage = signal('');
  protected readonly studentPicker = signal('');

  protected readonly categoryOptions: ScheduleDraft['category'][] = ['正式', '試聽'];
  protected readonly attendanceOptions: AttendanceStatus[] = ['出席', '曠課', '早退'];

  protected readonly splitOriginalMinutes = computed(() => {
    const current = this.draftState();
    if (!current) return 0;

    return this.calculateMinutes(current.startTime, current.endTime);
  });

  protected readonly splitUsedMinutes = computed(() =>
    this.splitRows().reduce((total, row) => {
      if (!row.startTime || !row.endTime) return total;
      return total + this.calculateMinutes(row.startTime, row.endTime);
    }, 0),
  );

  protected readonly splitRemainingMinutes = computed(
    () => this.splitOriginalMinutes() - this.splitUsedMinutes(),
  );

  protected readonly splitSummaryText = computed(() => {
    const original = this.splitOriginalMinutes();
    const used = this.splitUsedMinutes();
    const remaining = this.splitRemainingMinutes();

    if (remaining > 0) {
      return `原課程共 ${this.formatMinutes(original)}，目前已拆 ${this.formatMinutes(
        used,
      )}，尚可拆 ${this.formatMinutes(remaining)}。`;
    }

    if (remaining === 0) {
      return `原課程共 ${this.formatMinutes(original)}，目前已剛好拆滿，可以儲存拆課。`;
    }

    return `原課程共 ${this.formatMinutes(original)}，目前已拆 ${this.formatMinutes(
      used,
    )}，已超出 ${this.formatMinutes(Math.abs(remaining))}。`;
  });

  protected readonly isSplitValid = computed(
    () =>
      this.splitRows().length > 0 &&
      this.splitRows().every((row) => row.classDate && row.startTime && row.endTime) &&
      this.splitRemainingMinutes() === 0,
  );

  protected hasRegisteredAttendance(): boolean {
    return this.attends.some((attend) => attend.isRegistered);
  }

  protected openEdit(): void {
    this.studentPicker.set('');
    this.modeChange.emit('course-edit');
  }

  protected backToView(): void {
    this.studentPicker.set('');
    this.splitErrorMessage.set('');
    this.modeChange.emit('course-view');
  }

  protected openAttendance(): void {
    const current = this.draftState();
    if (!current) return;

    const defaultHours = this.calculateHours(current.startTime, current.endTime);

    const teacherRows: AttendanceRow[] = current.teacherId
      ? [
          {
            id: `Teacher_${current.teacherId}`,
            type: 'Teacher',
            personId: current.teacherId,
            personName: current.teacherName || this.getTeacherName(current.teacherId),
            status: this.findAttendStatus('Teacher', current.teacherId),
            hours: this.findAttendHours('Teacher', current.teacherId, defaultHours),
          },
        ]
      : [];

    const studentRows: AttendanceRow[] = current.studentIdList.map((studentId) => ({
      id: `Student_${studentId}`,
      type: 'Student',
      personId: studentId,
      personName: this.getStudentName(studentId),
      status: this.findAttendStatus('Student', studentId),
      hours: this.findAttendHours('Student', studentId, defaultHours),
    }));

    this.attendanceRows.set([...teacherRows, ...studentRows]);
    this.modeChange.emit('course-attendance');
  }

  protected openSplit(): void {
    const current = this.draftState();
    if (!current) return;
    if (this.hasRegisteredAttendance()) {
      this.splitErrorMessage.set('此課程已完成點名，無法拆課。');
      return;
    }

    this.splitErrorMessage.set('');
    this.splitRows.set([
      {
        id: crypto.randomUUID(),
        classDate: current.classDate,
        startTime: current.startTime,
        endTime: current.endTime,
      },
    ]);

    this.modeChange.emit('course-split');
  }

  protected selectedStudents(current: ScheduleDraft): SelectionOptionDto[] {
    const matched = current.studentIdList
      .map((id) => this.students.find((student) => student.key === id))
      .filter((student): student is SelectionOptionDto => Boolean(student));

    if (matched.length) return matched;

    return current.studentName
      .split('、')
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => ({ key: name, value: name }));
  }

  protected addStudent(studentId: string): void {
    const current = this.draftState();
    this.studentPicker.set('');

    if (!current || !studentId) return;
    if (current.studentIdList.includes(studentId)) return;

    const nextStudentIdList = [...current.studentIdList, studentId];

    this.draftChange.emit({
      ...current,
      studentIdList: nextStudentIdList,
      studentName: this.buildStudentName(nextStudentIdList),
    });
  }

  protected removeStudent(studentId: string): void {
    const current = this.draftState();
    if (!current) return;

    const nextStudentIdList = current.studentIdList.filter((id) => id !== studentId);

    this.draftChange.emit({
      ...current,
      studentIdList: nextStudentIdList,
      studentName: this.buildStudentName(nextStudentIdList),
    });
  }

  protected updateDraft<K extends keyof ScheduleDraft>(field: K, value: ScheduleDraft[K]): void {
    const current = this.draftState();
    if (!current) return;

    this.draftChange.emit({
      ...current,
      [field]: value,
    });
  }

  protected updateSubject(subjectId: string): void {
    const current = this.draftState();
    if (!current) return;

    const selected = this.subjects.find((item) => item.key === subjectId);

    this.draftChange.emit({
      ...current,
      subjectId,
      subjectName: selected?.value ?? '',
    });
  }

  protected updateTeachingMethod(teachingMethodId: string): void {
    const current = this.draftState();
    if (!current) return;

    const selected = this.teachingMethods.find((item) => item.key === teachingMethodId);

    this.draftChange.emit({
      ...current,
      teachingMethodId,
      teachingMethodName: selected?.value ?? '',
    });
  }

  protected updateTeacher(teacherId: string): void {
    const current = this.draftState();
    if (!current) return;

    const selected = this.teachers.find((item) => item.key === teacherId);

    this.draftChange.emit({
      ...current,
      teacherId,
      teacherName: selected?.value ?? '',
    });
  }

  protected updateAttendanceRow<K extends keyof AttendanceRow>(
    rowId: string,
    field: K,
    value: AttendanceRow[K],
  ): void {
    this.attendanceRows.update((rows) =>
      rows.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)),
    );
  }

  protected addSplitRow(): void {
    const current = this.draftState();
    if (!current) return;

    const rows = this.splitRows();
    const lastRow = rows.at(-1);
    const remainingMinutes = Math.max(this.splitRemainingMinutes(), 0);

    const startTime = lastRow?.endTime || current.startTime;
    const endTime = remainingMinutes > 0 ? this.addMinutes(startTime, remainingMinutes) : '';

    this.splitRows.set([
      ...rows,
      {
        id: crypto.randomUUID(),
        classDate: current.classDate,
        startTime,
        endTime,
      },
    ]);
  }

  protected removeSplitRow(rowId: string): void {
    this.splitErrorMessage.set('');
    this.splitRows.update((rows) => rows.filter((row) => row.id !== rowId));
  }

  protected updateSplitRow(
    rowId: string,
    field: 'classDate' | 'startTime' | 'endTime',
    value: string,
  ): void {
    this.splitErrorMessage.set('');
    this.splitRows.update((rows) =>
      rows.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)),
    );
  }

  protected onSaveAttendance(): void {
    this.saveAttendance.emit(this.attendanceRows());
  }

  protected onSaveSplit(): void {
    const rows = this.splitRows().filter((row) => row.classDate && row.startTime && row.endTime);

    if (!rows.length) {
      this.splitErrorMessage.set('請至少新增一筆拆課資料。');
      return;
    }

    if (this.splitRemainingMinutes() !== 0) {
      this.splitErrorMessage.set(this.splitSummaryText());
      return;
    }

    this.splitCourse.emit(rows);
  }

  protected onSaveCourse(): void {
    const current = this.draftState();
    if (!current) return;

    this.saveCourse.emit(current);
  }

  protected onDeleteCourse(): void {
    const current = this.draftState();
    if (!current?.id) return;

    this.deleteCourse.emit(current.id);
  }

  protected onClose(): void {
    this.studentPicker.set('');
    this.splitErrorMessage.set('');
    this.closeDialog.emit();
  }

  private buildStudentName(studentIdList: string[]): string {
    return studentIdList
      .map((id) => this.getStudentName(id))
      .filter(Boolean)
      .join('、');
  }

  private getStudentName(studentId: string): string {
    return this.students.find((student) => student.key === studentId)?.value ?? studentId;
  }

  private getTeacherName(teacherId: string): string {
    return this.teachers.find((teacher) => teacher.key === teacherId)?.value ?? teacherId;
  }

  private findAttendStatus(type: 'Teacher' | 'Student', personId: string): AttendanceStatus {
    const attend = this.attends.find((item) => item.role === type && item.personId === personId);
    return (attend?.attendStatus as AttendanceStatus | undefined) ?? '出席';
  }

  private findAttendHours(type: 'Teacher' | 'Student', personId: string, fallback: number): number {
    const attend = this.attends.find((item) => item.role === type && item.personId === personId);
    return attend?.attendHours ?? fallback;
  }

  private calculateHours(startTime: string, endTime: string): number {
    return this.calculateMinutes(startTime, endTime) / 60;
  }

  private calculateMinutes(startTime: string, endTime: string): number {
    const start = this.timeToMinutes(startTime);
    const end = this.timeToMinutes(endTime);
    return Math.max(end - start, 0);
  }

  private timeToMinutes(time: string): number {
    const [hour, minute] = time.split(':').map(Number);
    return (hour || 0) * 60 + (minute || 0);
  }

  private addMinutes(time: string, minutes: number): string {
    const totalMinutes = this.timeToMinutes(time) + minutes;
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;

    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  private formatMinutes(minutes: number): string {
    const safeMinutes = Math.max(minutes, 0);
    const hour = Math.floor(safeMinutes / 60);
    const minute = safeMinutes % 60;

    if (hour && minute) return `${hour} 小時 ${minute} 分鐘`;
    if (hour) return `${hour} 小時`;
    return `${minute} 分鐘`;
  }
}
