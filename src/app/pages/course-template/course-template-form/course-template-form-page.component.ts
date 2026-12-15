import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';
import {
  TemplateMutationRequestDto,
  TemplatesApiService,
} from '../../../apis/templates-api.service';

type FormMode = 'create' | 'edit';

@Component({
  selector: 'app-course-template-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormPageShellComponent,
    ButtonModule,
    DatePickerModule,
    InputTextModule,
    TextareaModule,
  ],
  templateUrl: './course-template-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './course-template-form-page.component.scss',
})
export class CourseTemplateFormPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly templatesApi = inject(TemplatesApiService);

  protected readonly templateId = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  protected readonly mode = signal<FormMode>(
    (this.route.snapshot.data['mode'] as FormMode) ?? 'create',
  );
  protected readonly errorMessage = signal('');
  protected readonly isSaving = signal(false);

  protected readonly title = computed(() =>
    this.mode() === 'edit' ? '修改課表模板' : '新增課表模板',
  );

  protected readonly subtitle = computed(() =>
    this.mode() === 'edit' ? '修改模板日期與內容' : '建立新的課表模板',
  );

  protected readonly form = this.fb.group({
    name: this.fb.nonNullable.control(''),
    startDate: this.fb.control<Date | null>(null),
    endDate: this.fb.control<Date | null>(null),
    comment: this.fb.nonNullable.control(''),
  });

  constructor() {
    if (this.mode() === 'edit') {
      this.loadTemplate();
    }
  }

  protected onBack(): void {
    void this.router.navigateByUrl('/course-templates');
  }

  protected onSave(): void {
    const payload = this.buildPayload();
    const error = this.validatePayload(payload);

    if (error) {
      this.errorMessage.set(error);
      return;
    }

    this.errorMessage.set('');
    this.isSaving.set(true);

    const request$ =
      this.mode() === 'edit' && this.templateId()
        ? this.templatesApi.updateTemplate(this.templateId()!, payload)
        : this.templatesApi.createTemplate(payload);

    request$.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.onBack();
      },
      error: (response) => {
        this.isSaving.set(false);
        this.errorMessage.set(response?.error?.message || '課表模板儲存失敗，請稍後再試。');
      },
    });
  }

  protected onDelete(): void {
    const id = this.templateId();

    if (!id) {
      this.errorMessage.set('找不到要刪除的模板 ID。');
      return;
    }

    this.templatesApi.deleteTemplate(id).subscribe({
      next: () => this.onBack(),
      error: (response) => {
        this.errorMessage.set(response?.error?.message || '課表模板刪除失敗，請稍後再試。');
      },
    });
  }

  protected forceOverlayBelow(panel: HTMLElement, inputId: string): void {
    const input = document.getElementById(inputId);
    if (!input) return;
    const rect = input.getBoundingClientRect();
    panel.style.top = `${rect.bottom + window.scrollY + 2}px`;
    panel.style.transformOrigin = 'top';
  }

  protected isDateRangeValid(): boolean {
    const startDate = this.form.controls.startDate.value;
    const endDate = this.form.controls.endDate.value;
    return Boolean(startDate && endDate && startDate.getTime() < endDate.getTime());
  }

  protected onStartDateSelect(startDate: Date): void {
    const endDate = this.shiftDay(startDate, 1);
    this.form.controls.endDate.setValue(endDate);
    this.errorMessage.set('');
  }

  private loadTemplate(): void {
    const id = this.templateId();

    if (!id) return;

    this.templatesApi.getTemplate(id).subscribe({
      next: (template) => {
        this.form.patchValue({
          name: template.name,
          startDate: this.parseApiDate(template.startDate),
          endDate: this.parseApiDate(template.endDate),
          comment: template.comment ?? '',
        });
      },
      error: (response) => {
        this.errorMessage.set(response?.error?.message || '課表模板資料載入失敗。');
      },
    });
  }

  private buildPayload(): TemplateMutationRequestDto {
    const raw = this.form.getRawValue();

    return {
      name: raw.name.trim(),
      startDate: this.formatApiDate(raw.startDate),
      endDate: this.formatApiDate(raw.endDate),
      comment: raw.comment.trim() || null,
    };
  }

  private validatePayload(payload: TemplateMutationRequestDto): string {
    if (!payload.name) return '請輸入模板名稱。';
    if (!payload.startDate) return '請輸入開始日期。';
    if (!payload.endDate) return '請輸入結束日期。';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.startDate)) return '開始日期格式必須為 YYYY-MM-DD。';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.endDate)) return '結束日期格式必須為 YYYY-MM-DD。';
    if (payload.startDate >= payload.endDate) return '開始日期必須早於結束日期。';

    return '';
  }

  private shiftDay(date: Date | null, offset: number): Date | null {
    if (!date) return null;
    const shifted = new Date(date);
    shifted.setDate(shifted.getDate() + offset);
    return shifted;
  }

  private formatApiDate(date: Date | null): string {
    if (!date) return '';

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private parseApiDate(value: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;

    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return this.formatApiDate(date) === value ? date : null;
  }
}
