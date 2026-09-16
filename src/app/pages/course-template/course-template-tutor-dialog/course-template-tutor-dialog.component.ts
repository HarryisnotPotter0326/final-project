import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { SelectionOptionDto } from '../../../apis/templates-api.service';
import {
  TemplateScheduleDialogMode,
  TemplateTutorDraft,
  TemplateTutorRow,
} from '../course-template-schedule/models/template-schedule-dialog.model';

@Component({
  selector: 'app-course-template-tutor-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './course-template-tutor-dialog.component.html',
  styleUrl: './course-template-tutor-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseTemplateTutorDialogComponent {
  @Input({ required: true }) mode: TemplateScheduleDialogMode = null;
  @Input({ required: true }) tutorDraft: TemplateTutorDraft | null = null;
  @Input() teachers: SelectionOptionDto[] = [];

  @Output() readonly modeChange = new EventEmitter<TemplateScheduleDialogMode>();
  @Output() readonly tutorDraftChange = new EventEmitter<TemplateTutorDraft>();
  @Output() readonly saveTutor = new EventEmitter<TemplateTutorDraft>();
  @Output() readonly deleteTutor = new EventEmitter<string>();
  @Output() readonly closeDialog = new EventEmitter<void>();

  protected openEdit(): void {
    this.modeChange.emit('tutor-edit');
  }

  protected backToView(): void {
    this.modeChange.emit('tutor-view');
  }

  protected addTutorRow(): void {
    if (!this.tutorDraft) return;

    this.tutorDraftChange.emit({
      ...this.tutorDraft,
      tutors: [
        ...this.tutorDraft.tutors,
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
  }

  protected removeTutorRow(row: TemplateTutorRow): void {
    if (!this.tutorDraft) return;

    if (row.tutorId) {
      this.deleteTutor.emit(row.tutorId);
      return;
    }

    if (this.tutorDraft.tutors.length <= 1) return;

    this.tutorDraftChange.emit({
      ...this.tutorDraft,
      tutors: this.tutorDraft.tutors.filter((item) => item.rowId !== row.rowId),
    });
  }

  protected updateTutorRow(rowId: string, field: keyof TemplateTutorRow, value: string): void {
    if (!this.tutorDraft) return;

    const tutors = this.tutorDraft.tutors.map((row) => {
      if (row.rowId !== rowId) return row;

      if (field === 'teacherId') {
        const selected = this.teachers.find((teacher) => teacher.key === value);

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

    this.tutorDraftChange.emit({
      ...this.tutorDraft,
      tutors,
    });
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

  protected hasInvalidTimeRange(draft: TemplateTutorDraft): boolean {
    return draft.tutors.some((row) => !this.isTimeRangeValid(row.startTime, row.endTime));
  }

  protected onSave(): void {
    if (!this.tutorDraft) return;
    if (this.hasInvalidTimeRange(this.tutorDraft)) return;
    this.saveTutor.emit(this.tutorDraft);
  }

  protected onClose(): void {
    this.closeDialog.emit();
  }

  private shiftMinute(time: string, offset: number): string {
    const [hours, minutes] = time.split(':').map(Number);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return '';
    const total = Math.min(23 * 60 + 59, Math.max(0, hours * 60 + minutes + offset));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
}
