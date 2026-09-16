import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { SelectionOptionDto } from '../../../apis/courses-api.service';
import {
  ScheduleDialogMode,
  TeacherDraft,
  TeacherRow,
} from '../student-schedule-course-dialog/models/student-schedule-dialog.model';

@Component({
  selector: 'app-student-schedule-teacher-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './student-schedule-teacher-dialog.component.html',
  styleUrl: './student-schedule-teacher-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentScheduleTeacherDialogComponent {
  @Input({ required: true }) mode: ScheduleDialogMode = null;
  @Input({ required: true }) teacherDraft: TeacherDraft | null = null;
  @Input() teachers: SelectionOptionDto[] = [];
  @Input() teacherOptionsByRow: Record<string, SelectionOptionDto[]> = {};

  @Output() readonly modeChange = new EventEmitter<ScheduleDialogMode>();
  @Output() readonly teacherDraftChange = new EventEmitter<TeacherDraft>();
  @Output() readonly saveTeacher = new EventEmitter<TeacherDraft>();
  @Output() readonly closeDialog = new EventEmitter<void>();

  protected openEdit(): void {
    this.modeChange.emit('teacher-edit');
  }

  protected backToView(): void {
    this.modeChange.emit('teacher-view');
  }

  protected updateTeacherDraft<K extends keyof TeacherDraft>(
    field: K,
    value: TeacherDraft[K],
  ): void {
    if (!this.teacherDraft) return;

    this.teacherDraftChange.emit({
      ...this.teacherDraft,
      [field]: value,
    });
  }

  protected addTeacherRow(): void {
    if (!this.teacherDraft) return;

    this.teacherDraftChange.emit({
      ...this.teacherDraft,
      teachers: [
        ...this.teacherDraft.teachers,
        {
          id: crypto.randomUUID(),
          teacherId: '',
          teacherName: '',
          startTime: '09:00',
          endTime: '18:00',
        },
      ],
    });
  }

  protected removeTeacherRow(rowId: string): void {
    if (!this.teacherDraft) return;

    if (this.teacherDraft.teachers.length <= 1) return;

    this.teacherDraftChange.emit({
      ...this.teacherDraft,
      teachers: this.teacherDraft.teachers.filter((row) => row.id !== rowId),
    });
  }

  protected updateTeacherRow(rowId: string, field: keyof TeacherRow, value: string): void {
    if (!this.teacherDraft) return;

    const nextTeachers = this.teacherDraft.teachers.map((row) => {
      if (row.id !== rowId) return row;

      if (field === 'teacherId') {
        const selected = this.getTeacherOptions(row).find((teacher) => teacher.key === value);

        return {
          ...row,
          teacherId: value,
          teacherName: selected?.value ?? '',
        };
      }

      return {
        ...row,
        [field]: value,
      };
    });

    this.teacherDraftChange.emit({
      ...this.teacherDraft,
      teachers: nextTeachers,
    });
  }

  protected getTeacherOptions(row: TeacherRow): SelectionOptionDto[] {
    return this.teacherOptionsByRow[row.id] ?? this.teachers;
  }

  protected onSave(): void {
    if (!this.teacherDraft) return;
    this.saveTeacher.emit(this.teacherDraft);
  }

  protected onClose(): void {
    this.closeDialog.emit();
  }
}
