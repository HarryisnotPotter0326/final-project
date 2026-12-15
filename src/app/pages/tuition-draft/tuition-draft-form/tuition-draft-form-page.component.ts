import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';

import {
  TuitionFeeVersionMutationRequestDto,
  TuitionFeesApiService,
} from '../../../apis/tuition-fees-api.service';
import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';

type PageMode = 'create' | 'edit';

@Component({
  selector: 'app-tuition-draft-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    FormPageShellComponent,
  ],
  templateUrl: './tuition-draft-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './tuition-draft-form-page.component.scss',
})
export class TuitionDraftFormPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tuitionFeesApi = inject(TuitionFeesApiService);

  protected readonly mode = signal<PageMode>(
    (this.route.snapshot.data['mode'] as PageMode) ?? 'create',
  );
  protected readonly versionId = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  protected readonly isSaving = signal(false);
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    effectiveDate: ['', [Validators.required]],
    comment: [''],
  });

  protected readonly title = computed(() => {
    return this.mode() === 'edit' ? '修改學費工作底稿版本' : '新增學費工作底稿版本';
  });

  protected readonly subtitle = computed(() => {
    return this.mode() === 'edit' ? '修改版本名稱、生效日期與備註' : '建立新的學費工作底稿版本';
  });

  constructor() {
    if (this.mode() === 'edit') {
      this.loadVersion();
    }
  }

  protected onBack(): void {
    void this.router.navigateByUrl('/tuition-drafts');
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
      this.mode() === 'edit' && this.versionId()
        ? this.tuitionFeesApi.updateVersion(this.versionId()!, payload)
        : this.tuitionFeesApi.createVersion(payload);

    request$.subscribe({
      next: (version) => {
        this.isSaving.set(false);
        void this.router.navigate(['/tuition-drafts', version.id, 'content']);
      },
      error: (error) => {
        this.isSaving.set(false);
        this.errorMessage.set(error?.error?.message || '學費工作底稿版本儲存失敗。');
      },
    });
  }

  private loadVersion(): void {
    const id = this.versionId();

    if (!id) {
      this.errorMessage.set('找不到要修改的版本 ID。');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.tuitionFeesApi.getVersion(id).subscribe({
      next: (version) => {
        this.form.patchValue({
          name: version.name,
          effectiveDate: version.effectiveDate,
          comment: version.comment ?? '',
        });

        this.isLoading.set(false);
      },
      error: (error) => {
        this.isLoading.set(false);
        this.errorMessage.set(error?.error?.message || '學費工作底稿版本載入失敗。');
      },
    });
  }

  private buildPayload(): TuitionFeeVersionMutationRequestDto {
    const value = this.form.getRawValue();

    return {
      name: value.name.trim(),
      effectiveDate: value.effectiveDate,
      comment: value.comment.trim() || null,
    };
  }

  private validatePayload(payload: TuitionFeeVersionMutationRequestDto): string {
    if (!payload.name) return '請輸入版本名稱。';
    if (!payload.effectiveDate) return '請選擇生效日期。';

    return '';
  }
}
