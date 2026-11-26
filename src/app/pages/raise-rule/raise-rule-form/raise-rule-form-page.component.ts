import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, forkJoin, of } from 'rxjs';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';
import {
  RaiseRuleItem,
  RaiseRulesApiService,
  RaiseRuleUpsert,
  SelectionItem,
} from '../../../apis/raise-rules-api.service';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

type Mode = 'create' | 'view' | 'edit';

@Component({
  selector: 'app-raise-rule-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormPageShellComponent,
    ButtonModule,
    InputTextModule,
    SelectModule,
  ],
  templateUrl: './raise-rule-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './raise-rule-form-page.component.scss',
})
export class RaiseRuleFormPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(RaiseRulesApiService);
  private readonly fb = inject(FormBuilder);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly mode = signal<Mode>('view');
  protected readonly raiseRuleId = signal<string | null>(null);
  protected readonly loadedRule = signal<RaiseRuleItem | null>(null);

  protected readonly teacherOptions = signal(this.withNoneOption([]));
  protected readonly studentOptions = signal(this.withNoneOption([]));
  protected readonly teacherLevelOptions = signal(this.withNoneOption([]));
  protected readonly subjectOptions = signal(this.withNoneOption([]));

  protected readonly formalOptions = [
    { label: '不限', value: null },
    { label: '儲備', value: '儲備' },
    { label: '正式', value: '正式' },
  ];

  protected readonly titleText = computed(() => {
    const mode = this.mode();
    if (mode === 'create') return '老師管理 - 新增加薪規則';
    if (mode === 'edit') return '老師管理 - 修改加薪規則';
    return '老師管理 - 查看加薪規則';
  });

  protected readonly subtitleText = computed(() => '加薪條件與金額維護');
  protected readonly canEdit = computed(() => this.mode() === 'create' || this.mode() === 'edit');
  protected readonly canDelete = computed(() => this.mode() !== 'create' && !!this.raiseRuleId());

  protected readonly teacherNameText = computed(() => this.loadedRule()?.teacherName ?? '不限');
  protected readonly studentNameText = computed(() => this.loadedRule()?.studentName ?? '不限');
  protected readonly teacherLevelNameText = computed(
    () => this.loadedRule()?.teacherLevelName ?? '不限',
  );
  protected readonly subjectNameText = computed(() => this.loadedRule()?.subjectName ?? '不限');

  protected readonly form = this.fb.nonNullable.group({
    teacherId: this.fb.control<string | null>(null),
    studentId: this.fb.control<string | null>(null),
    formal: this.fb.control<string | null>(null),
    teacherLevelId: this.fb.control<string | null>(null),
    subjectId: this.fb.control<string | null>(null),
    amount: this.fb.nonNullable.control<number | null>(null, [Validators.required]),
  });

  constructor() {
    const mode = (this.route.snapshot.data?.['mode'] as Mode) ?? 'view';
    this.mode.set(mode);
    this.raiseRuleId.set(this.route.snapshot.paramMap.get('id'));

    this.form.disable({ emitEvent: false });
    if (mode !== 'view') {
      this.loadSelections();
    }
    this.bootstrap();
  }

  protected backToList(): void {
    void this.router.navigateByUrl('/raise-rules');
  }

  protected toEdit(): void {
    const id = this.raiseRuleId();
    if (!id) return;
    void this.router.navigateByUrl(`/raise-rules/${id}/edit`);
  }

  protected submit(): void {
    if (!this.canEdit() || this.isLoading()) return;

    this.errorMessage.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.errorMessage.set('請先完成必填欄位（加薪金額）。');
      return;
    }

    const body = this.toUpsertBody();
    const mode = this.mode();
    const id = this.raiseRuleId();

    this.isLoading.set(true);

    const req$ =
      mode === 'create'
        ? this.api.createRaiseRule(body)
        : id
          ? this.api.updateRaiseRule(id, body)
          : of({ ok: false, message: 'MISSING_ID', data: null });

    req$.pipe(finalize(() => this.isLoading.set(false))).subscribe((res) => {
      if (!res.ok) {
        this.errorMessage.set(this.toUserMessage(res.message) || '儲存失敗，請稍後再試。');
        return;
      }

      void this.router.navigate(['/raise-rules'], {
        queryParams: { result: mode === 'create' ? 'created' : 'updated' },
      });
    });
  }

  protected onDeleteClick(): void {
    if (!this.canDelete() || this.isLoading()) return;

    const id = this.raiseRuleId();
    if (!id) return;

    const ok = window.confirm('確定要刪除此加薪規則嗎？此操作無法復原。');
    if (!ok) return;

    this.errorMessage.set('');
    this.isLoading.set(true);

    this.api
      .deleteRaiseRule(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(this.toUserMessage(res.message) || '刪除失敗，請稍後再試。');
          return;
        }

        void this.router.navigate(['/raise-rules'], {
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

    const id = this.raiseRuleId();
    if (!id) {
      this.errorMessage.set('缺少 id');
      return;
    }

    this.loadRaiseRule(id);
  }

  private loadRaiseRule(id: string): void {
    this.isLoading.set(true);

    this.api
      .getRaiseRule(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.data) {
          this.errorMessage.set(
            this.toUserMessage(res.message) || '載入加薪規則失敗，請稍後再試。',
          );
          return;
        }

        this.loadedRule.set(res.data);
        this.applyRaiseRuleToForm(res.data);

        if (this.mode() === 'view') {
          this.form.disable({ emitEvent: false });
        } else {
          this.form.enable({ emitEvent: false });
        }
      });
  }

  private applyRaiseRuleToForm(rule: RaiseRuleItem): void {
    this.form.patchValue(
      {
        teacherId: rule.teacherId ?? null,
        studentId: rule.studentId ?? null,
        formal: rule.formal ?? null,
        teacherLevelId: rule.teacherLevelId ?? null,
        subjectId: rule.subjectId ?? null,
        amount: this.toNumberOrNull(rule.amount),
      },
      { emitEvent: false },
    );
  }

  private toUpsertBody(): RaiseRuleUpsert {
    const value = this.form.getRawValue();

    return {
      teacherId: this.toNullableString(value.teacherId),
      studentId: this.toNullableString(value.studentId),
      formal: this.toNullableString(value.formal),
      teacherLevelId: this.toNullableString(value.teacherLevelId),
      subjectId: this.toNullableString(value.subjectId),
      amount: Number(value.amount ?? 0),
    };
  }

  private loadSelections(): void {
    forkJoin({
      teachers: this.api.getTeacherSelections(),
      students: this.api.getStudentSelections(),
      teacherLevels: this.api.getTeacherLevelSelections(),
      subjects: this.api.getSubjectSelections(),
    }).subscribe(({ teachers, students, teacherLevels, subjects }) => {
      this.teacherOptions.set(this.withNoneOption(teachers.data));
      this.studentOptions.set(this.withNoneOption(students.data));
      this.teacherLevelOptions.set(this.withNoneOption(teacherLevels.data));
      this.subjectOptions.set(this.withNoneOption(subjects.data));

      const firstError = [teachers, students, teacherLevels, subjects].find((res) => !res.ok);
      if (firstError && !this.errorMessage()) {
        this.errorMessage.set(
          this.toUserMessage(firstError.message) || '下拉選單載入失敗，請稍後再試。',
        );
      }
    });
  }

  private withNoneOption(items: SelectionItem[]): Array<{ label: string; value: string | null }> {
    return [
      { label: '不限', value: null },
      ...items.map((item) => ({
        label: item.value,
        value: item.key,
      })),
    ];
  }

  private toNullableString(value: unknown): string | null {
    const text = String(value ?? '').trim();
    return text || null;
  }

  private toNumberOrNull(value: number | string | null | undefined): number | null {
    if (value == null || value === '') return null;
    const n = Number(value);
    return Number.isNaN(n) ? null : n;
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
      return '找不到該加薪規則，可能已被刪除。';
    if (upper.includes('VALIDATION') || upper.includes('BAD_REQUEST') || upper.includes('400')) {
      return '資料格式不正確，請檢查必填欄位與 UUID 格式。';
    }
    if (normalized.length > 120) return '系統發生錯誤，請稍後再試或聯繫管理員。';

    return normalized;
  }
}
