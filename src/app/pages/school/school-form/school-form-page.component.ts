import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, of } from 'rxjs';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';
import { SchoolItem, SchoolUpsert, StudentsApiService } from '../../../apis/students-api.service';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';

type Mode = 'create' | 'view' | 'edit';

@Component({
  selector: 'app-school-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormPageShellComponent,
    ButtonModule,
    InputTextModule,
    TextareaModule,
  ],
  templateUrl: './school-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './school-form-page.component.scss',
})
export class SchoolFormPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(StudentsApiService);
  private readonly fb = inject(FormBuilder);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly mode = signal<Mode>('view');
  protected readonly schoolId = signal<string | null>(null);

  protected readonly titleText = computed(() => {
    const mode = this.mode();
    if (mode === 'create') return '主檔維護 - 新增學校';
    if (mode === 'edit') return '主檔維護 - 修改學校';
    return '主檔維護 - 查看學校';
  });

  protected readonly subtitleText = computed(() => '學校資料維護');
  protected readonly canEdit = computed(() => this.mode() === 'create' || this.mode() === 'edit');
  protected readonly canDelete = computed(() => this.mode() !== 'create' && !!this.schoolId());

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    address: ['', [Validators.required]],
    comment: [''],
  });

  constructor() {
    const mode = (this.route.snapshot.data?.['mode'] as Mode) ?? 'view';
    this.mode.set(mode);
    this.schoolId.set(this.route.snapshot.paramMap.get('id'));

    this.form.disable({ emitEvent: false });
    this.bootstrap();
  }

  protected backToList(): void {
    void this.router.navigateByUrl('/schools');
  }

  protected toEdit(): void {
    const id = this.schoolId();
    if (!id) return;
    void this.router.navigateByUrl(`/schools/${id}/edit`);
  }

  protected submit(): void {
    if (!this.canEdit() || this.isLoading()) return;

    this.errorMessage.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.errorMessage.set('請先完成必填欄位（學校名稱、學校地址）。');
      return;
    }

    const body = this.toUpsertBody();
    const mode = this.mode();
    const id = this.schoolId();

    this.isLoading.set(true);

    const req$ =
      mode === 'create'
        ? this.api.createSchool(body)
        : id
          ? this.api.updateSchool(id, body)
          : of({ ok: false, message: 'MISSING_ID', data: null });

    req$.pipe(finalize(() => this.isLoading.set(false))).subscribe((res) => {
      if (!res.ok) {
        this.errorMessage.set(this.toUserMessage(res.message) || '儲存失敗，請稍後再試。');
        return;
      }

      void this.router.navigate(['/schools'], {
        queryParams: { result: mode === 'create' ? 'created' : 'updated' },
      });
    });
  }

  protected onDeleteClick(): void {
    if (!this.canDelete() || this.isLoading()) return;

    const id = this.schoolId();
    if (!id) return;

    const ok = window.confirm('確定要刪除這所學校嗎？此操作無法復原。');
    if (!ok) return;

    this.errorMessage.set('');
    this.isLoading.set(true);

    this.api
      .deleteSchool(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(this.toUserMessage(res.message) || '刪除失敗，請稍後再試。');
          return;
        }

        void this.router.navigate(['/schools'], {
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

    const id = this.schoolId();
    if (!id) {
      this.errorMessage.set('缺少 id');
      return;
    }

    this.loadSchool(id);
  }

  private loadSchool(id: string): void {
    this.isLoading.set(true);

    this.api
      .getSchoolById(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.data) {
          this.errorMessage.set(
            this.toUserMessage(res.message) || '載入學校資料失敗，請稍後再試。',
          );
          return;
        }

        this.applySchoolToForm(res.data);

        if (this.mode() === 'view') {
          this.form.disable({ emitEvent: false });
        } else {
          this.form.enable({ emitEvent: false });
        }
      });
  }

  private applySchoolToForm(school: SchoolItem): void {
    this.form.patchValue(
      {
        name: school.name ?? '',
        address: school.address ?? '',
        comment: school.comment ?? '',
      },
      { emitEvent: false },
    );
  }

  private toUpsertBody(): SchoolUpsert {
    const value = this.form.getRawValue();

    return {
      name: String(value.name ?? '').trim(),
      address: String(value.address ?? '').trim() || undefined,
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
      return '找不到該學校資料，可能已被刪除。';
    if (upper.includes('VALIDATION') || upper.includes('BAD_REQUEST') || upper.includes('400')) {
      return '資料格式不正確，請檢查必填欄位。';
    }
    if (normalized.length > 120) return '系統發生錯誤，請稍後再試或聯繫管理員。';

    return normalized;
  }
}
