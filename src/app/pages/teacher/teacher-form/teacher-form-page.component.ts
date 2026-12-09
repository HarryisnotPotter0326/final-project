import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  ReactiveFormsModule,
  Validators,
  FormBuilder,
  AbstractControl,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import { finalize, forkJoin, of } from 'rxjs';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';

import {
  TeachersApiService,
  TeacherDetail,
  TeacherUpsert,
} from '../../../apis/teachers-api.service';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';

type Mode = 'create' | 'view' | 'edit';
type Option = { label: string; value: string };

@Component({
  selector: 'app-teacher-form-page',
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
  templateUrl: './teacher-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './teacher-form-page.component.scss',
})
export class TeacherFormPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(TeachersApiService);
  private readonly fb = inject(FormBuilder);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly mode = signal<Mode>('view');
  protected readonly teacherId = signal<string | null>(null);
  protected readonly teacherLevelOptions = signal<Option[]>([]);

  protected readonly titleText = computed(() => {
    const m = this.mode();
    if (m === 'create') return '老師管理 - 新增老師';
    if (m === 'edit') return '老師管理 - 修改老師';
    return '老師管理 - 查看老師';
  });

  protected readonly subtitleText = computed(() => '老師資料維護');
  protected readonly canEdit = computed(() => this.mode() === 'create' || this.mode() === 'edit');
  protected readonly canDelete = computed(() => this.mode() !== 'create' && !!this.teacherId());

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    teacherLevelId: ['', [Validators.required]],
    nationalId: ['', [this.taiwanIdValidator]],
    bankCode: [''],
    bankAccount: ['', [this.bankAccountValidator]],
    phone: ['', [Validators.required, this.phoneValidator]],
    hireDate: ['', [Validators.required, this.notPastDateValidator]],
    trainingDate: ['', [this.notPastDateValidator]],
    email: ['', [Validators.email]],
    mealFee: [0],
    contactAddress: this.fb.group({
      city: [''],
      district: [''],
      detail: [''],
    }),
    comment: [''],
  });

  constructor() {
    const m = (this.route.snapshot.data?.['mode'] as Mode) ?? 'view';
    this.mode.set(m);

    const id = this.route.snapshot.paramMap.get('id');
    this.teacherId.set(id);

    this.form.disable({ emitEvent: false });
    this.bootstrap();
  }

  private taiwanIdValidator(control: AbstractControl): ValidationErrors | null {
    const value = String(control.value ?? '')
      .trim()
      .toUpperCase();
    if (!value) return null;

    const pattern = /^[A-Z][12]\d{8}$/;
    return pattern.test(value) ? null : { taiwanId: true };
  }

  private phoneValidator(control: AbstractControl): ValidationErrors | null {
    const value = String(control.value ?? '').trim();
    if (!value) return null;

    const mobilePattern = /^09\d{8}$/;
    return mobilePattern.test(value) ? null : { phone: true };
  }

  /** 銀行帳號必填（空白也視為未填），須為 10～14 碼純數字；與後端 @ValidBankAccount 一致 */
  private bankAccountValidator(control: AbstractControl): ValidationErrors | null {
    const value = String(control.value ?? '').trim();
    if (!value) return { required: true };

    const numericPattern = /^\d{10,14}$/;
    return numericPattern.test(value) ? null : { bankAccount: true };
  }

  private notPastDateValidator(control: AbstractControl): ValidationErrors | null {
    const value = String(control.value ?? '').trim();
    if (!value) return null;

    const inputDate = new Date(value);
    if (Number.isNaN(inputDate.getTime())) {
      return { invalidDate: true };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    inputDate.setHours(0, 0, 0, 0);

    return inputDate < today ? { pastDate: true } : null;
  }

  private bootstrap(): void {
    const id = this.teacherId();
    const m = this.mode();

    this.isLoading.set(true);
    this.errorMessage.set('');

    const teacherLevels$ = this.api.getTeacherLevelSelections();

    const teacher$ =
      m === 'create' || !id
        ? of({ ok: true, message: 'SKIP', data: null as TeacherDetail | null })
        : this.api.getTeacher(id);

    forkJoin({ teacherLevels: teacherLevels$, teacher: teacher$ })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe(
        ({
          teacherLevels,
          teacher,
        }: {
          teacherLevels: {
            ok: boolean;
            message: string;
            data: Array<{ key: string; value: string }>;
          };
          teacher: {
            ok: boolean;
            message: string;
            data: TeacherDetail | null;
          };
        }) => {
          if (teacherLevels.ok && teacherLevels.data.length) {
            this.teacherLevelOptions.set(
              teacherLevels.data
                .filter((x) => x?.key && x?.value)
                .map((x) => ({ label: x.value, value: x.key })),
            );
          } else {
            this.errorMessage.set('老師級別清單載入失敗，請稍後再試。');
          }

          if (m === 'create' || !id) {
            this.form.enable({ emitEvent: false });
            return;
          }

          if (!teacher.ok || !teacher.data) {
            this.errorMessage.set(
              this.toUserMessage(teacher.message) || '老師資料載入失敗，請稍後再試。',
            );
            return;
          }

          this.applyTeacherToForm(teacher.data);

          if (m === 'view') {
            this.form.disable({ emitEvent: false });
          } else {
            this.form.enable({ emitEvent: false });
          }
        },
      );
  }

  private applyTeacherToForm(t: TeacherDetail): void {
    const matchedTeacherLevel = this.teacherLevelOptions().find(
      (option) => option.label === (t.teacherLevelName ?? '').trim(),
    );

    this.form.patchValue(
      {
        name: t.name ?? '',
        teacherLevelId: matchedTeacherLevel?.value ?? '',
        nationalId: t.nationalId ?? '',
        bankCode: t.bankCode ?? '',
        bankAccount: t.bankAccount ?? '',
        phone: t.phone ?? '',
        hireDate: t.hireDate ?? '',
        trainingDate: t.trainingDate ?? '',
        email: t.email ?? '',
        mealFee: Number(t.mealFee ?? 0),
        contactAddress: {
          city: t.contactAddress?.city ?? '',
          district: t.contactAddress?.district ?? '',
          detail: t.contactAddress?.detail ?? '',
        },
        comment: t.comment ?? '',
      },
      { emitEvent: false },
    );
  }

  protected cancel(): void {
    void this.router.navigateByUrl('/teachers');
  }

  protected toEdit(): void {
    const id = this.teacherId();
    if (!id) return;
    void this.router.navigateByUrl(`/teachers/${id}/edit`);
  }

  protected submit(): void {
    if (!this.canEdit() || this.isLoading()) return;

    this.errorMessage.set('');
    this.form.markAllAsTouched();

    const validationMessages = this.collectValidationMessages();
    if (validationMessages.length > 0) {
      this.errorMessage.set(validationMessages.join('、'));
      return;
    }

    const body = this.toUpsertBody();
    const m = this.mode();
    const id = this.teacherId();

    this.isLoading.set(true);

    const req$ =
      m === 'create'
        ? this.api.createTeacher(body)
        : id
          ? this.api.updateTeacher(id, body)
          : of({ ok: false, message: 'MISSING_ID', data: null });

    req$.pipe(finalize(() => this.isLoading.set(false))).subscribe((res) => {
      if (!res.ok || !res.data) {
        this.errorMessage.set(this.toUserMessage(res.message) || '儲存失敗，請稍後再試。');
        return;
      }

      void this.router.navigate(['/teachers'], {
        queryParams: { result: m === 'create' ? 'created' : 'updated' },
      });
    });
  }

  protected onDeleteClick(): void {
    if (!this.canDelete() || this.isLoading()) return;

    const ok = window.confirm('確定要刪除這位老師嗎？此操作無法復原。');
    if (!ok) return;

    const id = this.teacherId();
    if (!id) return;

    this.errorMessage.set('');
    this.isLoading.set(true);

    this.api
      .deleteTeacher(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(this.toUserMessage(res.message) || '刪除失敗，請稍後再試。');
          return;
        }

        void this.router.navigate(['/teachers'], {
          queryParams: { result: 'deleted' },
        });
      });
  }

  private collectValidationMessages(): string[] {
    const messages: string[] = [];

    const { name, teacherLevelId, nationalId, bankAccount, phone, hireDate, trainingDate, email } =
      this.form.controls;

    if (name.hasError('required')) {
      messages.push('姓名為必填');
    }

    if (teacherLevelId.hasError('required')) {
      messages.push('老師級別為必填');
    }

    if (phone.hasError('required')) {
      messages.push('電話為必填');
    } else if (phone.hasError('phone')) {
      messages.push('電話格式不正確');
    }

    if (hireDate.hasError('required')) {
      messages.push('到職日為必填');
    } else if (hireDate.hasError('pastDate')) {
      messages.push('到職日不可為過去日期');
    } else if (hireDate.hasError('invalidDate')) {
      messages.push('到職日格式不正確');
    }

    if (trainingDate.hasError('pastDate')) {
      messages.push('研修日期不可為過去日期');
    } else if (trainingDate.hasError('invalidDate')) {
      messages.push('研修日期格式不正確');
    }

    if (nationalId.hasError('taiwanId')) {
      messages.push('身分證字號格式不正確');
    }

    if (bankAccount.hasError('required')) {
      messages.push('銀行帳號為必填');
    } else if (bankAccount.hasError('bankAccount')) {
      messages.push('銀行帳號需為 10 到 14 碼純數字');
    }

    if (email.hasError('email')) {
      messages.push('Email 格式不正確');
    }

    return messages;
  }

  private toUpsertBody(): TeacherUpsert {
    const v = this.form.getRawValue();

    return {
      name: String(v.name ?? '').trim(),
      teacherLevelId: String(v.teacherLevelId ?? '').trim(),
      nationalId: String(v.nationalId ?? '').trim() || undefined,
      bankCode: String(v.bankCode ?? '').trim() || undefined,
      bankAccount: String(v.bankAccount ?? '').trim() || undefined,
      phone: String(v.phone ?? '').trim() || undefined,
      hireDate: String(v.hireDate ?? '').trim() || undefined,
      trainingDate: String(v.trainingDate ?? '').trim() || undefined,
      email: String(v.email ?? '').trim() || undefined,
      mealFee: Number(v.mealFee ?? 0) || 0,
      contactAddress: {
        city: String(v.contactAddress?.city ?? '').trim() || undefined,
        district: String(v.contactAddress?.district ?? '').trim() || undefined,
        detail: String(v.contactAddress?.detail ?? '').trim() || undefined,
      },
      comment: String(v.comment ?? '').trim() || undefined,
    };
  }

  private toUserMessage(message: string | null | undefined): string {
    const raw = String(message ?? '').trim();
    if (!raw) return '';

    let m = raw
      .replace(/\(code:\s*\d+\)/gi, '')
      .replace(/\bcode\s*[:=]\s*\d+\b/gi, '')
      .replace(/\bHTTP\s*\d+\b/gi, '')
      .replace(/\|\s*detail:\s*.*$/gi, '')
      .trim();

    const upper = m.toUpperCase();

    if (upper.includes('SUCCESS')) return '';
    if (upper.includes('REQUEST_FAILED')) return '連線失敗，請稍後再試。';
    if (upper.includes('UNAUTHORIZED') || upper.includes('401')) return '登入已過期，請重新登入。';
    if (upper.includes('FORBIDDEN') || upper.includes('403')) return '權限不足，無法執行此操作。';
    if (upper.includes('NOT_FOUND') || upper.includes('404'))
      return '找不到該老師資料，可能已被刪除。';
    if (upper.includes('VALIDATION') || upper.includes('BAD_REQUEST') || upper.includes('400')) {
      return '資料格式不正確，請檢查必填欄位。';
    }
    if (m.length > 120) return '系統發生錯誤，請稍後再試或聯繫管理員。';

    return m;
  }
}
