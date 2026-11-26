import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, of } from 'rxjs';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';
import { DepartmentItem, DepartmentUpsert, UsersApiService } from '../../../apis/users-api.service';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
type Mode = 'create' | 'view' | 'edit';

@Component({
  selector: 'app-department-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormPageShellComponent,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
  ],
  templateUrl: './department-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './department-form-page.component.scss',
})
export class DepartmentFormPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(UsersApiService);
  private readonly fb = inject(FormBuilder);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly mode = signal<Mode>('view');
  protected readonly departmentId = signal<string | null>(null);
  protected readonly parentDepartments = signal<DepartmentItem[]>([]);

  protected readonly titleText = computed(() => {
    const mode = this.mode();
    if (mode === 'create') return '主黨維護 - 新增分部';
    if (mode === 'edit') return '主黨維護 - 修改分部';
    return '主黨維護 - 查看分部';
  });

  protected readonly subtitleText = computed(() => '分部資料維護');
  protected readonly canEdit = computed(() => this.mode() === 'create' || this.mode() === 'edit');
  protected readonly canDelete = computed(() => this.mode() !== 'create' && !!this.departmentId());

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    parentId: [''],
    comment: [''],
  });

  constructor() {
    const mode = (this.route.snapshot.data?.['mode'] as Mode) ?? 'view';
    this.mode.set(mode);
    this.departmentId.set(this.route.snapshot.paramMap.get('id'));

    this.form.disable({ emitEvent: false });
    this.bootstrap();
  }

  protected backToList(): void {
    void this.router.navigateByUrl('/departments');
  }

  protected toEdit(): void {
    const id = this.departmentId();
    if (!id) return;
    void this.router.navigateByUrl(`/departments/${id}/edit`);
  }

  protected submit(): void {
    if (!this.canEdit() || this.isLoading() || this.form.disabled) return;

    this.errorMessage.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.errorMessage.set('請先完成必填欄位（分部名稱、新增時需選擇上層分部）。');
      return;
    }

    const body = this.toUpsertBody();
    const mode = this.mode();
    const id = this.departmentId();

    this.isLoading.set(true);

    const req$ =
      mode === 'create'
        ? this.api.createDepartment(body)
        : id
          ? this.api.updateDepartment(id, body)
          : of({ ok: false, message: 'MISSING_ID', data: null });

    req$.pipe(finalize(() => this.isLoading.set(false))).subscribe((res) => {
      if (!res.ok) {
        this.errorMessage.set(this.toUserMessage(res.message) || '儲存失敗，請稍後再試。');
        return;
      }

      void this.router.navigate(['/departments'], {
        queryParams: { result: mode === 'create' ? 'created' : 'updated' },
      });
    });
  }

  protected onDeleteClick(): void {
    if (!this.canDelete() || this.isLoading()) return;

    const id = this.departmentId();
    if (!id) return;

    const ok = window.confirm('確定要刪除此分部嗎？此操作無法復原。');
    if (!ok) return;

    this.errorMessage.set('');
    this.isLoading.set(true);

    this.api
      .deleteDepartment(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(this.toUserMessage(res.message) || '刪除失敗，請稍後再試。');
          return;
        }

        void this.router.navigate(['/departments'], {
          queryParams: { result: 'deleted' },
        });
      });
  }

  private bootstrap(): void {
    this.errorMessage.set('');

    if (this.mode() === 'create') {
      this.form.controls.parentId.setValidators(Validators.required);
      this.loadParentDepartments();
      return;
    }

    const id = this.departmentId();
    if (!id) {
      this.errorMessage.set('缺少 id');
      return;
    }

    this.loadDepartment(id);
  }

  private loadParentDepartments(page = 0): void {
    this.isLoading.set(true);
    this.api
      .listDepartments({ page, size: 100, sortBy: 'id', direction: 'ASC' })
      .subscribe((res) => {
        if (!res.ok || !res.page) {
          this.isLoading.set(false);
          this.errorMessage.set('上層分部載入失敗，請重新載入頁面。');
          return;
        }

        this.parentDepartments.update((items) => [...items, ...res.page!.content]);
        if (page + 1 < res.page.totalPages) {
          this.loadParentDepartments(page + 1);
          return;
        }

        this.isLoading.set(false);
        if (!this.parentDepartments().length) {
          this.errorMessage.set('目前沒有可管理的上層分部，請聯繫管理員設定分部權限。');
          return;
        }
        this.form.enable({ emitEvent: false });
      });
  }

  private loadDepartment(id: string): void {
    this.isLoading.set(true);

    this.api
      .getDepartmentById(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.data) {
          this.errorMessage.set(
            this.toUserMessage(res.message) || '載入分部資料失敗，請稍後再試。',
          );
          return;
        }

        this.applyDepartmentToForm(res.data);

        if (this.mode() === 'view') {
          this.form.disable({ emitEvent: false });
        } else {
          this.form.enable({ emitEvent: false });
        }
      });
  }

  private applyDepartmentToForm(department: DepartmentItem): void {
    this.form.patchValue(
      {
        name: department.name ?? '',
        comment: department.comment ?? '',
      },
      { emitEvent: false },
    );
  }

  private toUpsertBody(): DepartmentUpsert {
    const value = this.form.getRawValue();

    return {
      name: String(value.name ?? '').trim(),
      ...(this.mode() === 'create' ? { parentId: value.parentId } : {}),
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
      return '找不到該分部資料，可能已被刪除。';
    if (upper.includes('VALIDATION') || upper.includes('BAD_REQUEST') || upper.includes('400')) {
      return '資料格式不正確，請檢查必填欄位。';
    }
    if (normalized.length > 120) return '系統發生錯誤，請稍後再試或聯繫管理員。';

    return normalized;
  }
}
