import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, forkJoin, of } from 'rxjs';

import { StudentTabsComponent } from '../../../../shared/ui/student-tabs/student-tabs.component';
import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';
import { StudentsApiService, StudentItem } from '../../../apis/students-api.service';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';

type Mode = 'create' | 'view' | 'edit';
type Option = { label: string; value: string };

type StudentUpsert = {
  name: string;
  birthDate: string;
  schoolId: string;
  gradeId: string;
  tuitionFeeVersionId?: string | null;
  phoneNumber?: string;
  address?: {
    city?: string;
    district?: string;
    detail?: string;
  };
  contactPersonInfos?: Array<{
    name?: string;
    relationship?: string;
    phoneNumber?: string;
  }>;
  comment?: string;
};

@Component({
  selector: 'app-student-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    StudentTabsComponent,
    FormPageShellComponent,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
  ],
  templateUrl: './student-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './student-form-page.component.scss',
})
export class StudentFormPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(StudentsApiService);
  private readonly fb = inject(FormBuilder);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly mode = signal<Mode>('view');
  protected readonly studentId = signal<string | null>(null);

  protected readonly gradeOptions = signal<Option[]>([]);
  protected readonly schoolOptions = signal<Option[]>([]);
  protected readonly tuitionFeeVersionOptions = signal<Option[]>([]);

  protected readonly titleText = computed(() => {
    const m = this.mode();
    if (m === 'create') return '學生管理 - 新增學生';
    if (m === 'edit') return '學生管理 - 修改學生';
    return '學生管理 - 查看學生';
  });

  protected readonly subtitleText = computed(() => '學生資料維護');
  protected readonly canEdit = computed(() => this.mode() === 'create' || this.mode() === 'edit');
  protected readonly canDelete = computed(() => this.mode() !== 'create' && !!this.studentId());

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    birthDate: ['', [Validators.required]],
    gradeId: ['', [Validators.required]],
    schoolId: ['', [Validators.required]],
    tuitionFeeVersionId: [''],
    phoneNumber: ['', [Validators.required]],

    address: this.fb.group({
      city: [''],
      district: [''],
      detail: [''],
    }),

    contactPersonInfos: this.fb.array([] as FormGroup[]),
    comment: [''],
  });

  constructor() {
    const m = (this.route.snapshot.data?.['mode'] as Mode) ?? 'view';
    this.mode.set(m);

    const id = this.route.snapshot.paramMap.get('id');
    this.studentId.set(id);

    this.form.disable({ emitEvent: false });
    this.bootstrap();
  }

  protected get contactArray(): FormArray<FormGroup> {
    return this.form.get('contactPersonInfos') as FormArray<FormGroup>;
  }

  private bootstrap(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const id = this.studentId();
    const m = this.mode();

    const selections$ = forkJoin({
      grades: this.api.listGradeSelections(),
      schools: this.api.listSchoolSelections(),
      tuitionFeeVersions: this.api.listTuitionFeeVersions(),
    });

    const student$ =
      m === 'create' || !id
        ? of({ ok: true, message: 'SKIP', data: null as StudentItem | null })
        : this.api.getStudent(id);

    forkJoin({ selections: selections$, student: student$ })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe(({ selections, student }) => {
        if (selections.grades.ok && selections.grades.data) {
          this.gradeOptions.set(
            selections.grades.data
              .filter((x) => x?.key && x?.value)
              .map((x) => ({ label: x.value, value: x.key })),
          );
        } else {
          this.errorMessage.set('年級清單載入失敗，請稍後再試。');
        }

        if (selections.schools.ok && selections.schools.data) {
          this.schoolOptions.set(
            selections.schools.data
              .filter((x) => x?.key && x?.value)
              .map((x) => ({ label: x.value, value: x.key })),
          );
        } else {
          const msg = '學校清單載入失敗，請稍後再試。';
          this.errorMessage.set(this.errorMessage() ? `${this.errorMessage()} ${msg}` : msg);
        }

        if (selections.tuitionFeeVersions.ok) {
          this.tuitionFeeVersionOptions.set(
            selections.tuitionFeeVersions.data
              .filter((x) => x?.id && x?.name)
              .map((x) => ({
                label: x.effectiveDate ? `${x.name}（${x.effectiveDate}）` : x.name,
                value: x.id,
              })),
          );
        } else {
          const msg = '學費版本清單載入失敗，請稍後再試。';
          this.errorMessage.set(this.errorMessage() ? `${this.errorMessage()} ${msg}` : msg);
        }

        if (m !== 'create') {
          if (!student.ok) {
            this.errorMessage.set(
              this.toUserMessage(student.message) || '載入學生資料失敗，請稍後再試。',
            );
            return;
          }

          if (!student.data) return;

          this.applyStudentToForm(student.data);

          if (m === 'view') {
            this.form.disable({ emitEvent: false });
          } else {
            this.form.enable({ emitEvent: false });
          }
        } else {
          this.form.enable({ emitEvent: false });
          if (this.contactArray.length === 0) {
            this.addContact();
          }
        }
      });
  }

  private applyStudentToForm(s: StudentItem): void {
    this.form.patchValue(
      {
        name: s.name ?? '',
        birthDate: s.birthDate ?? '',
        gradeId: s.gradeId ?? '',
        schoolId: s.schoolId ?? '',
        tuitionFeeVersionId: s.tuitionFeeVersionId ?? '',
        phoneNumber: s.phoneNumber ?? '',
        address: {
          city: s.address?.city ?? '',
          district: s.address?.district ?? '',
          detail: s.address?.detail ?? '',
        },
        comment: s.comment ?? '',
      },
      { emitEvent: false },
    );

    this.contactArray.clear({ emitEvent: false });

    const cps = s.contactPersonInfos ?? [];
    if (cps.length) {
      for (const c of cps) {
        this.contactArray.push(this.createContactGroup(c.name, c.relationship, c.phoneNumber));
      }
    } else {
      this.contactArray.push(this.createContactGroup());
    }
  }

  private createContactGroup(name = '', relationship = '', phoneNumber = ''): FormGroup {
    return this.fb.group({
      name: [name, [Validators.required]],
      relationship: [relationship],
      phoneNumber: [phoneNumber, [Validators.required]],
    });
  }

  protected addContact(): void {
    this.contactArray.push(this.createContactGroup());
  }

  protected removeContact(index: number): void {
    if (this.contactArray.length <= 1) return;
    this.contactArray.removeAt(index);
  }

  protected cancel(): void {
    void this.router.navigateByUrl('/students');
  }

  protected toEdit(): void {
    const id = this.studentId();
    if (!id) return;
    void this.router.navigateByUrl(`/students/${id}/edit`);
  }

  protected submit(): void {
    if (!this.canEdit() || this.isLoading()) return;

    this.errorMessage.set('');
    this.form.markAllAsTouched();
    this.contactArray.controls.forEach((group) => group.markAllAsTouched());

    const missingFields = this.collectMissingFieldLabels();

    if (missingFields.length > 0) {
      this.errorMessage.set(`請先完成以下必填欄位：${missingFields.join('、')}`);
      return;
    }

    const body = this.toUpsertBody();
    const m = this.mode();
    const id = this.studentId();

    this.isLoading.set(true);

    const req$ =
      m === 'create'
        ? this.api.createStudent(body)
        : id
          ? this.api.updateStudent(id, body)
          : of({ ok: false, message: 'MISSING_ID', data: null });

    req$.pipe(finalize(() => this.isLoading.set(false))).subscribe((res) => {
      if (!res.ok) {
        this.errorMessage.set(this.toUserMessage(res.message) || '儲存失敗，請稍後再試。');
        return;
      }

      void this.router.navigate(['/students'], {
        queryParams: { result: m === 'create' ? 'created' : 'updated' },
      });
    });
  }

  protected onDeleteClick(): void {
    if (!this.canDelete() || this.isLoading()) return;

    const ok = window.confirm('確定要刪除這位學生嗎？此操作無法復原。');
    if (!ok) return;

    const id = this.studentId();
    if (!id) return;

    this.errorMessage.set('');
    this.isLoading.set(true);

    this.api
      .deleteStudent(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(this.toUserMessage(res.message) || '刪除失敗，請稍後再試。');
          return;
        }

        void this.router.navigate(['/students'], {
          queryParams: { result: 'deleted' },
        });
      });
  }

  private collectMissingFieldLabels(): string[] {
    const missing: string[] = [];

    if (this.form.controls.name.invalid) {
      missing.push('姓名');
    }

    if (this.form.controls.birthDate.invalid) {
      missing.push('生日');
    }

    if (this.form.controls.gradeId.invalid) {
      missing.push('年級');
    }

    if (this.form.controls.schoolId.invalid) {
      missing.push('學校');
    }

    if (this.form.controls.phoneNumber.invalid) {
      missing.push('學生電話');
    }

    this.contactArray.controls.forEach((group, index) => {
      const rowNumber = index + 1;

      if (group.get('name')?.invalid) {
        missing.push(`聯絡人${rowNumber}姓名`);
      }

      if (group.get('phoneNumber')?.invalid) {
        missing.push(`聯絡人${rowNumber}電話`);
      }
    });

    return missing;
  }

  private toUpsertBody(): StudentUpsert {
    const v = this.form.getRawValue();

    return {
      name: String(v.name ?? '').trim(),
      birthDate: String(v.birthDate ?? '').trim(),
      gradeId: String(v.gradeId ?? '').trim(),
      schoolId: String(v.schoolId ?? '').trim(),
      tuitionFeeVersionId: String(v.tuitionFeeVersionId ?? '').trim() || null,
      phoneNumber: String(v.phoneNumber ?? '').trim() || undefined,
      address: {
        city: String(v.address?.city ?? '').trim() || undefined,
        district: String(v.address?.district ?? '').trim() || undefined,
        detail: String(v.address?.detail ?? '').trim() || undefined,
      },
      contactPersonInfos: (v.contactPersonInfos ?? []).map((c: any) => ({
        name: String(c?.name ?? '').trim() || undefined,
        relationship: String(c?.relationship ?? '').trim() || undefined,
        phoneNumber: String(c?.phoneNumber ?? '').trim() || undefined,
      })),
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
    if (upper.includes('NOT_FOUND') || upper.includes('404')) {
      return '找不到該學生資料，可能已被刪除。';
    }
    if (upper.includes('VALIDATION') || upper.includes('BAD_REQUEST') || upper.includes('400')) {
      return '資料格式不正確，請檢查必填欄位。';
    }
    if (m.length > 120) return '系統發生錯誤，請稍後再試或聯繫管理員。';

    return m;
  }
}
