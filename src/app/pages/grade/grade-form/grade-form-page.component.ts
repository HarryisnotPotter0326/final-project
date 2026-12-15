import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, of } from 'rxjs';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';
import { GradeItem, GradeUpsert, GradesApiService } from '../../../apis/grades-api.service';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';

type Mode = 'create' | 'view' | 'edit';

@Component({
  selector: 'app-grade-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormPageShellComponent,
    ButtonModule,
    InputTextModule,
    TextareaModule,
  ],
  templateUrl: './grade-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './grade-form-page.component.scss',
})
export class GradeFormPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(GradesApiService);
  private readonly fb = inject(FormBuilder);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly mode = signal<Mode>('view');
  protected readonly gradeId = signal<string | null>(null);

  protected readonly titleText = computed(() => {
    const mode = this.mode();
    if (mode === 'create') return '主檔維護 - 新增年級';
    if (mode === 'edit') return '主檔維護 - 修改年級';
    return '主檔維護 - 查看年級';
  });

  protected readonly subtitleText = computed(() => '年級資料維護');
  protected readonly canEdit = computed(() => this.mode() === 'create' || this.mode() === 'edit');
  protected readonly canDelete = computed(() => this.mode() !== 'create' && !!this.gradeId());

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    order: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(2147483647),
      Validators.pattern(/^\d+$/),
    ]),
    comment: [''],
  });

  constructor() {
    const mode = (this.route.snapshot.data?.['mode'] as Mode) ?? 'view';
    this.mode.set(mode);
    this.gradeId.set(this.route.snapshot.paramMap.get('id'));

    this.form.disable({ emitEvent: false });
    this.bootstrap();
  }

  protected backToList(): void {
    void this.router.navigateByUrl('/grades');
  }

  protected toEdit(): void {
    const id = this.gradeId();
    if (!id) return;
    void this.router.navigateByUrl(`/grades/${id}/edit`);
  }

  protected submit(): void {
    if (!this.canEdit() || this.isLoading()) return;

    this.errorMessage.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.errorMessage.set('請填寫年級名稱與升級排序（1 至 2147483647 的正整數）。');
      return;
    }

    const body = this.toUpsertBody();
    const mode = this.mode();
    const id = this.gradeId();

    this.isLoading.set(true);

    const req$ =
      mode === 'create'
        ? this.api.createGrade(body)
        : id
          ? this.api.updateGrade(id, body)
          : of({ ok: false, message: 'MISSING_ID', data: null });

    req$.pipe(finalize(() => this.isLoading.set(false))).subscribe((res) => {
      if (!res.ok) {
        this.errorMessage.set(this.toUserMessage(res.message) || '儲存失敗，請稍後再試。');
        return;
      }

      void this.router.navigate(['/grades'], {
        queryParams: { result: mode === 'create' ? 'created' : 'updated' },
      });
    });
  }

  protected onDeleteClick(): void {
    if (!this.canDelete() || this.isLoading()) return;

    const id = this.gradeId();
    if (!id) return;

    const ok = window.confirm('確定要刪除此年級嗎？此操作無法復原。');
    if (!ok) return;

    this.errorMessage.set('');
    this.isLoading.set(true);

    this.api
      .deleteGrade(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(this.toUserMessage(res.message) || '刪除失敗，請稍後再試。');
          return;
        }

        void this.router.navigate(['/grades'], {
          queryParams: { result: 'deleted' },
        });
      });
  }

  private bootstrap(): void {
    this.errorMessage.set('');

    if (this.mode() === 'create') {
      this.form.enable({ emitEvent: false });
      return;
    }

    const id = this.gradeId();
    if (!id) {
      this.errorMessage.set('缺少 id');
      return;
    }

    this.loadGrade(id);
  }

  private loadGrade(id: string): void {
    this.isLoading.set(true);

    this.api
      .getGrade(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.data) {
          this.errorMessage.set(
            this.toUserMessage(res.message) || '載入年級資料失敗，請稍後再試。',
          );
          return;
        }

        this.applyGradeToForm(res.data);

        if (this.mode() === 'view') {
          this.form.disable({ emitEvent: false });
        } else {
          this.form.enable({ emitEvent: false });
        }
      });
  }

  private applyGradeToForm(grade: GradeItem): void {
    this.form.patchValue(
      {
        name: grade.name ?? '',
        order: grade.order ?? null,
        comment: grade.comment ?? '',
      },
      { emitEvent: false },
    );
  }

  private toUpsertBody(): GradeUpsert {
    const value = this.form.getRawValue();

    return {
      name: String(value.name ?? '').trim(),
      order: value.order!,
      comment: String(value.comment ?? '').trim() || undefined,
    };
  }

  private toUserMessage(message: string | null | undefined): string {
    const raw = String(message ?? '').trim();
    if (!raw) return '';

    let normalized = raw
      .replace(/\(code:\s*\d+\)/gi, '')
      .replace(/\bcode\s*[:=]\s*\d+\b/gi, '')
      .replace(/\bHTTP\s*\d+\b/gi, '')
      .replace(/\|\s*detail:\s*.*$/gi, '')
      .trim();

    const upper = normalized.toUpperCase();

    if (upper.includes('SUCCESS')) return '';
    if (upper.includes('REQUEST_FAILED')) return '連線失敗，請稍後再試。';
    if (upper.includes('UNAUTHORIZED') || upper.includes('401')) return '登入已過期，請重新登入。';
    if (upper.includes('FORBIDDEN') || upper.includes('403')) return '權限不足，無法執行此操作。';
    if (upper.includes('NOT_FOUND') || upper.includes('404'))
      return '找不到該年級資料，可能已被刪除。';
    if (upper.includes('VALIDATION') || upper.includes('BAD_REQUEST') || upper.includes('400')) {
      return '資料格式不正確，請檢查必填欄位。';
    }
    if (normalized.length > 120) return '系統發生錯誤，請稍後再試或聯繫管理員。';

    return normalized;
  }
}
