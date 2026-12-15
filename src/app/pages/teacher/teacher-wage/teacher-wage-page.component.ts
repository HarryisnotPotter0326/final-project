import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';
import {
  HourlyWagesApiService,
  WageDetail,
  WageSelection,
} from '../../../apis/hourly-wages-api.service';

@Component({
  selector: 'app-teacher-wage-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, SelectModule, FormPageShellComponent],
  templateUrl: './teacher-wage-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './teacher-wage-page.component.scss',
})
export class TeacherWagePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(HourlyWagesApiService);

  protected teacherId = this.route.snapshot.paramMap.get('id') ?? '';
  protected formal = '正式';
  protected subjectId = '';
  protected studentIds: string[] = [];
  protected readonly formalOptions = [
    { label: '正式', value: '正式' },
    { label: '儲備', value: '儲備' },
  ];
  protected readonly teachers = signal<WageSelection[]>([]);
  protected readonly subjects = signal<WageSelection[]>([]);
  protected readonly students = signal<WageSelection[]>([]);
  protected readonly teacherOptions = computed(() => this.toOptions(this.teachers()));
  protected readonly subjectOptions = computed(() => this.toOptions(this.subjects()));
  protected readonly studentOptions = computed(() => this.toOptions(this.students()));
  protected readonly detail = signal<WageDetail | null>(null);
  protected readonly error = signal('');
  protected readonly isCalculating = signal(false);
  private requestVersion = 0;

  constructor() {
    this.api.teachers().subscribe({
      next: (items) => this.teachers.set(items),
      error: () => this.error.set('無法載入老師選項。'),
    });
    this.api.subjects().subscribe({
      next: (items) => this.subjects.set(items),
      error: () => this.error.set('無法載入科目選項。'),
    });
    this.api.students().subscribe({
      next: (items) => this.students.set(items),
      error: () => this.error.set('無法載入學生選項。'),
    });
  }

  protected setStudent(index: number, id: string | null): void {
    if (index === 1 && !this.studentIds[0]) return;
    this.invalidate();
    const next = [...this.studentIds];
    if (id) next[index] = id;
    else next.splice(index, 1);
    this.studentIds = [...new Set(next.filter(Boolean))].slice(0, 2);
  }

  protected calculate(): void {
    this.invalidate();
    this.error.set('');
    if (!this.teacherId) {
      this.error.set('請先選擇老師。');
      return;
    }
    const requestVersion = this.requestVersion;
    this.isCalculating.set(true);
    this.api
      .calculateDetail({
        teacherId: this.teacherId,
        studentIds: this.studentIds,
        formal: this.formal,
        subjectId: this.subjectId || null,
      })
      .subscribe({
        next: (detail) => {
          if (requestVersion === this.requestVersion) {
            this.detail.set(detail);
            this.isCalculating.set(false);
          }
        },
        error: () => {
          if (requestVersion === this.requestVersion) {
            this.error.set('無法計算時薪，請確認課程條件與存取權限。');
            this.isCalculating.set(false);
          }
        },
      });
  }

  protected invalidate(): void {
    this.requestVersion++;
    this.detail.set(null);
    this.isCalculating.set(false);
    this.error.set('');
  }

  protected backToTeachers(): void {
    void this.router.navigate(['/teachers']);
  }

  private toOptions(items: WageSelection[]): { label: string; value: string }[] {
    return items.map((item) => ({ label: item.value, value: item.key }));
  }
}
