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

import { SelectionOptionDto } from '../../../apis/templates-api.service';
import {
  TemplateCurriculumDraft,
  TemplateScheduleDialogMode,
} from '../course-template-schedule/models/template-schedule-dialog.model';

@Component({
  selector: 'app-course-template-curriculum-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './course-template-curriculum-dialog.component.html',
  styleUrl: './course-template-curriculum-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseTemplateCurriculumDialogComponent {
  private readonly draftState = signal<TemplateCurriculumDraft | null>(null);

  @Input({ required: true }) mode: TemplateScheduleDialogMode = null;

  @Input({ required: true })
  set draft(value: TemplateCurriculumDraft | null) {
    this.draftState.set(value);
    this.studentPicker.set('');
  }

  get draft(): TemplateCurriculumDraft | null {
    return this.draftState();
  }

  @Input() students: SelectionOptionDto[] = [];
  @Input() teachers: SelectionOptionDto[] = [];
  @Input() subjects: SelectionOptionDto[] = [];
  @Input() teachingMethods: SelectionOptionDto[] = [];

  @Output() readonly modeChange = new EventEmitter<TemplateScheduleDialogMode>();
  @Output() readonly draftChange = new EventEmitter<TemplateCurriculumDraft>();
  @Output() readonly subjectChange = new EventEmitter<string>();
  @Output() readonly teachingMethodChange = new EventEmitter<string>();
  @Output() readonly timeChange = new EventEmitter<{
    week: number;
    startTime: string;
    endTime: string;
  }>();
  @Output() readonly saveCurriculum = new EventEmitter<TemplateCurriculumDraft>();
  @Output() readonly deleteCurriculum = new EventEmitter<string>();
  @Output() readonly closeDialog = new EventEmitter<void>();

  protected readonly studentPicker = signal('');

  protected readonly title = computed(() => {
    if (this.mode === 'curriculum-create') return '新增模板課程';
    if (this.mode === 'curriculum-edit') return '修改模板課程';
    return '查看模板課程';
  });

  protected selectedStudents(current: TemplateCurriculumDraft): SelectionOptionDto[] {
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

  protected openEdit(): void {
    this.studentPicker.set('');
    this.modeChange.emit('curriculum-edit');
  }

  protected backToView(): void {
    this.studentPicker.set('');
    this.modeChange.emit('curriculum-view');
  }

  protected updateDraft<K extends keyof TemplateCurriculumDraft>(
    field: K,
    value: TemplateCurriculumDraft[K],
  ): void {
    const current = this.draftState();
    if (!current) return;

    const next = {
      ...current,
      [field]: value,
    };

    this.draftChange.emit(next);

    if (field === 'startTime' || field === 'endTime') {
      this.emitTimeChange(next);
    }
  }

  protected updateSubject(subjectId: string): void {
    const current = this.draftState();
    if (!current) return;

    const selected = this.subjects.find((item) => item.key === subjectId);

    this.draftChange.emit({
      ...current,
      subjectId,
      subjectName: selected?.value ?? '',
      studentIdList: [],
      studentName: '',
    });

    this.subjectChange.emit(subjectId);
  }

  protected updateTeachingMethod(teachingMethodId: string): void {
    const current = this.draftState();
    if (!current) return;

    const selected = this.teachingMethods.find((item) => item.key === teachingMethodId);

    this.draftChange.emit({
      ...current,
      teachingMethodId,
      teachingMethodName: selected?.value ?? '',
      studentIdList: [],
      studentName: '',
    });

    this.teachingMethodChange.emit(teachingMethodId);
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

  protected addStudent(studentId: string): void {
    const current = this.draftState();
    this.studentPicker.set('');

    if (!current || !studentId) return;
    if (current.studentIdList.includes(studentId)) return;

    const studentIdList = [...current.studentIdList, studentId];

    this.draftChange.emit({
      ...current,
      studentIdList,
      studentName: this.buildStudentName(studentIdList),
    });
  }

  protected removeStudent(studentId: string): void {
    const current = this.draftState();
    if (!current) return;

    const studentIdList = current.studentIdList.filter((id) => id !== studentId);

    this.draftChange.emit({
      ...current,
      studentIdList,
      studentName: this.buildStudentName(studentIdList),
    });
  }

  protected onSave(): void {
    const current = this.draftState();
    if (!current) return;
    if (!this.isTimeRangeValid(current.startTime, current.endTime)) return;

    this.saveCurriculum.emit(current);
  }

  protected minuteBefore(time: string): string {
    return this.shiftMinute(time, -1);
  }

  protected minuteAfter(time: string): string {
    return this.shiftMinute(time, 1);
  }

  protected isTimeRangeValid(startTime: string, endTime: string): boolean {
    return Boolean(startTime && endTime && startTime < endTime);
  }

  protected onDelete(): void {
    const current = this.draftState();
    if (!current?.id) return;

    this.deleteCurriculum.emit(current.id);
  }

  protected onClose(): void {
    this.studentPicker.set('');
    this.closeDialog.emit();
  }

  private emitTimeChange(current: TemplateCurriculumDraft): void {
    if (!current.week || !current.startTime || !current.endTime) return;

    this.timeChange.emit({
      week: current.week,
      startTime: current.startTime,
      endTime: current.endTime,
    });
  }

  private buildStudentName(studentIdList: string[]): string {
    return studentIdList
      .map((id) => this.students.find((student) => student.key === id)?.value ?? id)
      .filter(Boolean)
      .join('、');
  }

  private shiftMinute(time: string, offset: number): string {
    const [hours, minutes] = time.split(':').map(Number);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return '';
    const total = Math.min(23 * 60 + 59, Math.max(0, hours * 60 + minutes + offset));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
}
