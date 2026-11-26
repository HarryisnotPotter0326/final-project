import { CommonModule } from '@angular/common';
import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';
import { StudentTabsComponent } from '../../../../shared/ui/student-tabs/student-tabs.component';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

@Component({
  selector: 'app-student-schedule-template-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormPageShellComponent,
    // StudentTabsComponent,
    ButtonModule,
    InputTextModule,
    SelectModule,
  ],
  templateUrl: './student-schedule-template-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './student-schedule-template-form-page.component.scss',
})
export class StudentScheduleTemplateFormPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly studentId = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  protected readonly errorMessage = signal('');

  protected readonly sourceOptions = [
    { label: '使用全空模板', value: 'empty' },
    { label: '暑期課程模板', value: 'summer' },
    { label: '寒假課程模板', value: 'winter' },
    { label: '平日課程模板', value: 'weekday' },
  ];

  protected readonly form = this.fb.nonNullable.group({
    templateName: '',
    sourceTemplate: 'empty',
  });

  protected onBack(): void {
    const id = this.studentId();
    void this.router.navigateByUrl(id ? `/students/${id}/schedules` : '/students');
  }

  protected onSave(): void {
    const value = this.form.getRawValue();

    if (!value.templateName.trim()) {
      this.errorMessage.set('請輸入模板名稱。');
      return;
    }

    console.warn('[StudentScheduleTemplateForm] mock save only.', value);
    this.onBack();
  }
}
