import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { combineLatest, forkJoin } from 'rxjs';
import { startWith } from 'rxjs/operators';
import { finalize } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';
import { StudentTabsComponent } from '../../../../shared/ui/student-tabs/student-tabs.component';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';

import {
  BillsApiService,
  BillDetail,
  BillHistoryDetail,
  BillUpsert,
  SelectionItem,
  TeacherLevelMap,
  TeacherLevelSelection,
  TeacherLevelSelectionItem,
} from '../../../apis/bills-api.service';
import { StudentsApiService } from '../../../apis/students-api.service';

type Mode = 'create' | 'view' | 'edit';

type SelectionOption = {
  label: string;
  value: string;
};

type TeacherLevelOption = {
  label: string;
  value: string;
  teacherLevelMap: TeacherLevelMap;
};

type BillItemFormGroup = FormGroup<{
  id: FormControl<string | null>;
  subjectId: FormControl<string | null>;
  teachingMethodId: FormControl<string | null>;
  numbersOfWeekId: FormControl<string | null>;
  teacherLevelKey: FormControl<string | null>;
  numberOfClasses: FormControl<number | null>;
  tuitionFee: FormControl<number | null>;
  supplementFee: FormControl<number | null>;
  isAutoCalculated: FormControl<boolean>;
}>;

type BillFormGroup = FormGroup<{
  status: FormControl<string>;
  parentNotified: FormControl<boolean>;
  proxyPayment: FormControl<number>;
  depositPaid: FormControl<number>;
  addtionalTakeOff: FormControl<number>;
  comment: FormControl<string>;
  billItems: FormArray<BillItemFormGroup>;
}>;

@Component({
  selector: 'app-student-bill-form-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormPageShellComponent,
    StudentTabsComponent,
    ButtonModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
    TooltipModule,
  ],
  templateUrl: './student-bill-form-page.component.html',
  styleUrl: './student-bill-form-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentBillFormPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly billsApi = inject(BillsApiService);
  private readonly studentsApi = inject(StudentsApiService);
  protected readonly numberOfWeekMultipleMap = signal<Record<string, number>>({});

  protected readonly isLoading = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly studentId = signal<string | null>(null);
  protected readonly billId = signal<string | null>(null);
  protected readonly historyId = signal<string | null>(null);
  protected readonly historyVersion = signal<number | null>(null);

  protected readonly mode = signal<Mode>('create');
  protected readonly amountVersion = signal(0);

  protected readonly studentName = signal('學生');

  protected readonly title = computed(() => {
    const name = this.studentName();
    const mode = this.mode();

    if (mode === 'create') return `${name} 新增繳費單`;
    if (mode === 'edit') return `${name} 修改繳費單`;
    return `${name} 查看繳費單`;
  });

  protected readonly subtitle = computed(() => {
    const mode = this.mode();
    if (mode === 'create') return '建立學生繳費單資料';
    if (mode === 'edit') return '調整學生繳費單內容';
    return '檢視學生繳費單內容';
  });

  protected readonly subjectOptions = signal<SelectionOption[]>([]);
  protected readonly teachingMethodOptions = signal<SelectionOption[]>([]);
  protected readonly numberOfWeekOptions = signal<SelectionOption[]>([]);
  protected readonly statusOptions: SelectionOption[] = [
    { label: '未繳費', value: '未繳費' },
    { label: '已繳費', value: '已繳費' },
  ];
  protected readonly notifiedOptions: Array<{ label: string; value: boolean }> = [
    { label: '未通知', value: false },
    { label: '已通知', value: true },
  ];

  protected readonly teacherLevelOptionsMap = signal<Record<number, TeacherLevelOption[]>>({});
  protected readonly teacherLevelNameMap = signal<Record<string, string>>({});

  protected readonly form: BillFormGroup = this.fb.group({
    status: this.fb.nonNullable.control('未繳費'),
    parentNotified: this.fb.nonNullable.control(false),
    proxyPayment: this.fb.nonNullable.control(0),
    depositPaid: this.fb.nonNullable.control(0),
    addtionalTakeOff: this.fb.nonNullable.control(0),
    comment: this.fb.nonNullable.control(''),
    billItems: this.fb.array<BillItemFormGroup>([]),
  });

  protected readonly totalTuitionAmount = computed(() => {
    this.amountVersion();

    return this.billItems.controls.reduce((sum, group) => {
      const tuitionFee = this.toSafeNumber(group.controls.tuitionFee.value);
      const supplementFee = this.toSafeNumber(group.controls.supplementFee.value);
      return sum + tuitionFee + supplementFee;
    }, 0);
  });

  protected readonly finalAmount = computed(() => {
    this.amountVersion();

    const total = this.totalTuitionAmount();
    const proxyPayment = this.toSafeNumber(this.form.controls.proxyPayment.value);
    const depositPaid = this.toSafeNumber(this.form.controls.depositPaid.value);
    const addtionalTakeOff = this.toSafeNumber(this.form.controls.addtionalTakeOff.value);

    return total + proxyPayment - depositPaid - addtionalTakeOff;
  });

  protected get billItems(): FormArray<BillItemFormGroup> {
    return this.form.controls.billItems;
  }

  protected readonly isViewMode = computed(() => this.mode() === 'view');
  protected readonly canEdit = computed(() => this.mode() !== 'view');

  constructor() {
    combineLatest([this.route.paramMap, this.route.data])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([params, data]) => {
        this.studentId.set(params.get('studentId'));
        this.billId.set(params.get('billId'));
        this.historyId.set(params.get('historyId'));

        const versionRaw = params.get('version');
        this.historyVersion.set(versionRaw ? Number(versionRaw) : null);

        const nextMode = (data['mode'] as Mode | undefined) ?? 'create';
        this.mode.set(nextMode);

        this.initializePage();
      });

    this.bindAmountWatchers();
  }
  private bindAmountWatchers(): void {
    this.form.controls.proxyPayment.valueChanges
      .pipe(startWith(this.form.controls.proxyPayment.value), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.bumpAmountVersion());

    this.form.controls.depositPaid.valueChanges
      .pipe(startWith(this.form.controls.depositPaid.value), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.bumpAmountVersion());

    this.form.controls.addtionalTakeOff.valueChanges
      .pipe(
        startWith(this.form.controls.addtionalTakeOff.value),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.bumpAmountVersion());

    this.billItems.valueChanges
      .pipe(startWith(this.billItems.getRawValue()), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.bumpAmountVersion());
  }

  private bumpAmountVersion(): void {
    this.amountVersion.update((value) => value + 1);
  }

  private toTeacherLevelNameMap(
    items: TeacherLevelSelection[] | null | undefined,
  ): Record<string, string> {
    const result: Record<string, string> = {};

    for (const item of items ?? []) {
      const id = String(item.key ?? '').trim();
      const name = String(item.value ?? '').trim();

      if (id && name) {
        result[id] = name;
      }
    }

    return result;
  }

  private initializePage(): void {
    const studentId = this.studentId();
    const mode = this.mode();
    const billId = this.billId();

    if (!studentId) return;

    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      student: this.studentsApi.getStudent(studentId),
      subjects: this.billsApi.getSubjectSelections(),
      teachingMethods: this.billsApi.getTeachingMethodSelections(),
      numbersOfWeeks: this.billsApi.getNumbersOfWeekSelections(),
      numbersOfWeekValues: this.billsApi.getNumbersOfWeekValueMap(),
      teacherLevels: this.billsApi.getTeacherLevelSelections(),
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe(
        ({
          student,
          subjects,
          teachingMethods,
          numbersOfWeeks,
          numbersOfWeekValues,
          teacherLevels,
        }) => {
          if (student.ok && student.data?.name?.trim()) {
            this.studentName.set(student.data.name.trim());
          }

          this.subjectOptions.set(this.toSelectionOptions(subjects.data));
          this.teachingMethodOptions.set(this.toSelectionOptions(teachingMethods.data));
          this.numberOfWeekOptions.set(this.toSelectionOptions(numbersOfWeeks.data));

          this.numberOfWeekMultipleMap.set(
            this.toNumbersOfWeekMultipleMap(numbersOfWeekValues.data),
          );
          this.teacherLevelNameMap.set(this.toTeacherLevelNameMap(teacherLevels.data));

          console.log('[numberOfWeekMultipleMap]', this.numberOfWeekMultipleMap());

          if (!student.ok) {
            this.errorMessage.set(this.toUserMessage(student.message) || '學生資料載入失敗。');
          }

          if (mode === 'create') {
            const historyId = this.historyId();
            const historyVersion = this.historyVersion();

            if (historyId && historyVersion) {
              this.loadBillHistoryDetail(historyId, historyVersion);
            } else {
              this.prepareCreateMode();
            }
            return;
          }

          if ((mode === 'view' || mode === 'edit') && billId) {
            this.loadBillDetail(billId, mode);
          }
        },
      );
  }

  private loadBillHistoryDetail(historyId: string, version: number): void {
    this.isLoading.set(true);

    this.billsApi
      .getBillHistoryDetail(historyId, version)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.data) {
          this.errorMessage.set(this.toUserMessage(res.message) || '歷史繳費單載入失敗。');
          return;
        }

        this.patchBillHistoryToCreateForm(res.data);
      });
  }
  private patchBillHistoryToCreateForm(detail: BillHistoryDetail): void {
    if (detail.studentName?.trim()) {
      this.studentName.set(detail.studentName.trim());
    }

    this.form.patchValue(
      {
        proxyPayment: this.toSafeNumber(detail.proxyPayment),
        depositPaid: this.toSafeNumber(detail.depositPaid),
        addtionalTakeOff: this.toSafeNumber(detail.addtionalTakeOff),
        status: '未繳費',
        parentNotified: false,
        comment: detail.comment ?? '',
      },
      { emitEvent: false },
    );

    this.billItems.clear();
    this.teacherLevelOptionsMap.set({});

    const items = detail.billItems ?? [];

    if (!items.length) {
      this.addBillItem();
    } else {
      items.forEach((item, index) => {
        const group = this.createBillItem(index);

        group.patchValue(
          {
            id: null,
            subjectId: item.subjectId ?? null,
            teachingMethodId: item.teachingMethodId ?? null,
            numbersOfWeekId: item.numbersOfWeekId ?? null,
            teacherLevelKey: null,
            numberOfClasses: this.toSafeNumber(item.numberOfClasses),
            tuitionFee: this.toSafeNumber(item.tuitionFee),
            supplementFee: this.toSafeNumber(item.supplementFee),
            isAutoCalculated: false,
          },
          { emitEvent: false },
        );

        this.billItems.push(group);

        if (item.numbersOfWeekId) {
          this.loadTeacherLevelOptions(index, item.numbersOfWeekId, item.teacherLevel ?? null);
        }
      });
    }

    this.form.enable({ emitEvent: false });
    this.bumpAmountVersion();
  }

  private toNumbersOfWeekMultipleMap(
    source: Record<string, string> | null | undefined,
  ): Record<string, number> {
    const result: Record<string, number> = {};

    for (const [key, value] of Object.entries(source ?? {})) {
      const parsed = Number(value);
      if (Number.isInteger(parsed) && parsed > 0) {
        result[key] = parsed;
      }
    }

    return result;
  }

  private buildNumberOfWeekMultipleMap(
    items: SelectionItem[] | null | undefined,
  ): Record<string, number> {
    const result: Record<string, number> = {};

    for (const item of items ?? []) {
      const multiple = this.parseNumberOfWeekMultiple(item);
      if (multiple > 0) {
        result[item.key] = multiple;
      }
    }

    return result;
  }

  private parseNumberOfWeekMultiple(item: SelectionItem): number {
    const label = String(item.value ?? '').trim();
    return this.extractPositiveInteger(label);
  }

  private extractPositiveInteger(text: string): number {
    const normalized = String(text ?? '').trim();

    const patterns = [
      /每週\s*(\d+)\s*堂/i,
      /每周\s*(\d+)\s*堂/i,
      /一週\s*(\d+)\s*堂/i,
      /一周\s*(\d+)\s*堂/i,
      /(\d+)\s*堂\s*\/\s*週/i,
      /(\d+)\s*堂\s*\/\s*周/i,
      /^(\d+)$/,
    ];

    for (const pattern of patterns) {
      const match = normalized.match(pattern);
      const parsed = Number(match?.[1] ?? 0);
      if (Number.isInteger(parsed) && parsed > 0) {
        return parsed;
      }
    }

    return 0;
  }

  private getWeekMultiple(numbersOfWeekId: string | null): number {
    if (!numbersOfWeekId) return 0;

    const multiple = this.numberOfWeekMultipleMap()[numbersOfWeekId] ?? 0;

    console.log('[getWeekMultiple]', {
      numbersOfWeekId,
      multiple,
      map: this.numberOfWeekMultipleMap(),
    });

    return multiple;
  }

  protected getNumberOfClassesMultipleError(group: BillItemFormGroup, rowIndex: number): string {
    const numbersOfWeekId = group.controls.numbersOfWeekId.value;
    const numberOfClasses = this.toSafeNumber(group.controls.numberOfClasses.value);

    if (!numbersOfWeekId || numberOfClasses <= 0) {
      return '';
    }

    const multiple = this.getWeekMultiple(numbersOfWeekId);

    if (multiple <= 0) {
      return '';
    }

    if (numberOfClasses % multiple !== 0) {
      return '購買堂數必須為周回數的倍數';
    }

    return '';
  }

  protected getNumberOfClassesStep(index: number): number {
    const group = this.billItems.at(index);
    if (!group) return 1;

    const numbersOfWeekId = group.controls.numbersOfWeekId.value;
    const multiple = this.getWeekMultiple(numbersOfWeekId);

    return multiple > 0 ? multiple : 1;
  }

  protected getNumberOfClassesHint(index: number): string {
    const group = this.billItems.at(index);
    if (!group) return '請先選擇周回數';

    const numbersOfWeekId = group.controls.numbersOfWeekId.value;
    if (!numbersOfWeekId) return '請先選擇周回數';

    const multiple = this.getWeekMultiple(numbersOfWeekId);
    if (multiple <= 0) return '購買堂數需符合周回數規則';

    return `周回數目前為每週 ${multiple} 堂，購買堂數請輸入其倍數`;
  }

  protected onNumberOfClassesBlur(index: number): void {
    const group = this.billItems.at(index);
    if (!group) return;

    const control = group.controls.numberOfClasses;
    const rawValue = this.toSafeNumber(control.value);
    const numbersOfWeekId = group.controls.numbersOfWeekId.value;
    const multiple = this.getWeekMultiple(numbersOfWeekId);

    if (rawValue <= 0 || multiple <= 0) {
      return;
    }

    if (rawValue % multiple === 0) {
      return;
    }

    const correctedValue = Math.ceil(rawValue / multiple) * multiple;

    control.setValue(correctedValue);
  }

  private prepareCreateMode(): void {
    this.form.reset(
      {
        proxyPayment: 0,
        depositPaid: 0,
        addtionalTakeOff: 0,
        status: '未繳費',
        parentNotified: false,
        comment: '',
      },
      { emitEvent: false },
    );

    this.billItems.clear();
    this.teacherLevelOptionsMap.set({});
    const group = this.createBillItem(0);

    group.controls.isAutoCalculated.setValue(true, { emitEvent: false });

    this.billItems.push(group);

    if (this.mode() === 'view') {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }

    this.bumpAmountVersion();
  }

  private loadBillDetail(billId: string, mode: Mode): void {
    this.isLoading.set(true);

    this.billsApi
      .getBill(billId)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.data) {
          this.errorMessage.set(this.toUserMessage(res.message) || '繳費單資料載入失敗。');
          return;
        }

        this.patchBillDetail(res.data, mode);
      });
  }

  private patchBillDetail(detail: BillDetail, mode: Mode): void {
    if (detail.studentName?.trim()) {
      this.studentName.set(detail.studentName.trim());
    }

    this.form.patchValue(
      {
        proxyPayment: this.toSafeNumber(detail.proxyPayment),
        depositPaid: this.toSafeNumber(detail.depositPaid),
        addtionalTakeOff: this.toSafeNumber(detail.addtionalTakeOff),
        status: detail.status ?? '未繳費',
        parentNotified: Boolean(detail.parentNotified),
        comment: detail.comment ?? '',
      },
      { emitEvent: false },
    );

    this.billItems.clear();
    this.teacherLevelOptionsMap.set({});

    const items = detail.billItems ?? [];
    if (!items.length) {
      this.addBillItem();
    } else {
      items.forEach((item, index) => {
        const group = this.createBillItem(index);

        group.patchValue(
          {
            id: item.id ?? null,
            subjectId: item.subjectId ?? null,
            teachingMethodId: item.teachingMethodId ?? null,
            numbersOfWeekId: item.numbersOfWeekId ?? null,
            teacherLevelKey: null,
            numberOfClasses: this.toSafeNumber(item.numberOfClasses),
            tuitionFee: this.toSafeNumber(item.tuitionFee),
            supplementFee: this.toSafeNumber(item.supplementFee),
          },
          { emitEvent: false },
        );

        this.billItems.push(group);

        if (item.numbersOfWeekId) {
          this.loadTeacherLevelOptions(index, item.numbersOfWeekId, item.teacherLevel ?? null);
        }
      });
    }

    if (mode === 'view') {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }
    this.bumpAmountVersion();
  }

  protected createBillItem(rowIndex: number): BillItemFormGroup {
    console.log('[createBillItem] rowIndex =', rowIndex);
    const group: BillItemFormGroup = this.fb.group({
      id: this.fb.control<string | null>(null),
      subjectId: this.fb.control<string | null>(null),
      teachingMethodId: this.fb.control<string | null>(null),
      numbersOfWeekId: this.fb.control<string | null>(null),
      teacherLevelKey: this.fb.control<string | null>(null),
      numberOfClasses: this.fb.control<number | null>(null),
      tuitionFee: this.fb.control<number | null>(null),
      supplementFee: this.fb.control<number | null>(null),
      isAutoCalculated: this.fb.nonNullable.control(true),
    });

    group.controls.subjectId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.resetAfterSubjectChange(group);
      });

    group.controls.teachingMethodId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.resetAfterTeachingMethodChange(group);
      });

    group.controls.numbersOfWeekId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((numbersOfWeekId) => {
        console.log('[numbersOfWeekId changed]', numbersOfWeekId, 'rowIndex=', rowIndex);

        this.resetAfterNumbersOfWeekChange(group);

        if (!numbersOfWeekId) {
          this.setTeacherLevelOptions(rowIndex, []);
          return;
        }

        this.loadTeacherLevelOptions(rowIndex, numbersOfWeekId, null);
        this.requestFeeCalculation(group, rowIndex);
      });

    group.controls.teacherLevelKey.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.resetAfterTeacherLevelChange(group);
        this.requestFeeCalculation(group, rowIndex);
      });

    group.controls.numberOfClasses.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        console.log('[numberOfClasses changed]', {
          rowIndex,
          value,
          subjectId: group.controls.subjectId.value,
          teachingMethodId: group.controls.teachingMethodId.value,
          numbersOfWeekId: group.controls.numbersOfWeekId.value,
          teacherLevelKey: group.controls.teacherLevelKey.value,
        });

        this.enableAutoCalculation(group);
        this.resetFeeFields(group);
        this.requestFeeCalculation(group, rowIndex);
      });

    combineLatest([
      group.controls.teachingMethodId.valueChanges.pipe(
        startWith(group.controls.teachingMethodId.value),
      ),
      group.controls.numbersOfWeekId.valueChanges.pipe(
        startWith(group.controls.numbersOfWeekId.value),
      ),
      group.controls.teacherLevelKey.valueChanges.pipe(
        startWith(group.controls.teacherLevelKey.value),
      ),
      group.controls.numberOfClasses.valueChanges.pipe(
        startWith(group.controls.numberOfClasses.value),
      ),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([teachingMethodId, numbersOfWeekId, teacherLevelKey, numberOfClasses]) => {
        console.log('[fee recalc trigger]', {
          rowIndex,
          teachingMethodId,
          numbersOfWeekId,
          teacherLevelKey,
          numberOfClasses,
        });

        this.tryCalculateFee(group, rowIndex);
      });

    return group;
  }

  protected addBillItem(): void {
    if (!this.canEdit() || this.isSubmitting()) return;

    const rowIndex = this.billItems.length;
    const group = this.createBillItem(rowIndex);

    group.controls.isAutoCalculated.setValue(true, { emitEvent: false });

    this.billItems.push(group);
    this.bumpAmountVersion();

    this.requestFeeCalculation(group, rowIndex);
  }

  protected removeBillItem(index: number): void {
    if (!this.canEdit() || this.isSubmitting()) return;
    if (this.billItems.length <= 1) return;

    this.billItems.removeAt(index);

    const rebuilt: Record<number, TeacherLevelOption[]> = {};
    this.billItems.controls.forEach((_, idx) => {
      rebuilt[idx] = this.teacherLevelOptionsMap()[idx] ?? [];
    });
    this.teacherLevelOptionsMap.set(rebuilt);

    this.bumpAmountVersion();
  }

  protected getTeacherLevelOptions(index: number): TeacherLevelOption[] {
    return this.teacherLevelOptionsMap()[index] ?? [];
  }

  protected getItemAmountByIndex(index: number): number {
    this.amountVersion();

    const group = this.billItems.at(index);
    if (!group) {
      console.log('[getItemAmountByIndex] no group', { index });
      return 0;
    }

    const tuitionFee = this.toSafeNumber(group.controls.tuitionFee.value);
    const supplementFee = this.toSafeNumber(group.controls.supplementFee.value);
    const total = tuitionFee + supplementFee;

    console.log('[getItemAmountByIndex]', {
      index,
      tuitionFee,
      supplementFee,
      total,
    });

    return total;
  }

  protected onLoadHistory(): void {
    const studentId = this.studentId();
    if (!studentId) return;

    void this.router.navigate(['/students', studentId, 'bills', 'new', 'history']);
  }

  protected onBack(): void {
    const studentId = this.studentId();
    if (!studentId) {
      void this.router.navigateByUrl('/students');
      return;
    }

    void this.router.navigateByUrl(`/students/${studentId}/bills`);
  }

  protected onEdit(): void {
    const studentId = this.studentId();
    const billId = this.billId();
    if (!studentId || !billId) return;

    void this.router.navigateByUrl(`/students/${studentId}/bills/${billId}/edit`);
  }

  protected onDelete(): void {
    const billId = this.billId();
    const studentId = this.studentId();

    if (!billId || !studentId) return;

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    this.billsApi
      .deleteBill(billId)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(this.toUserMessage(res.message) || '刪除繳費單失敗。');
          return;
        }

        void this.router.navigateByUrl(`/students/${studentId}/bills`);
      });
  }

  protected onSave(): void {
    if (!this.canEdit() || this.isSubmitting()) return;

    this.errorMessage.set('');

    const studentId = this.studentId();
    const billId = this.billId();

    if (!studentId) {
      this.errorMessage.set('找不到學生編號，無法儲存繳費單。');
      return;
    }

    if (this.billItems.length === 0) {
      this.errorMessage.set('請至少新增一筆繳費項目。');
      return;
    }

    for (let index = 0; index < this.billItems.length; index += 1) {
      const group = this.billItems.at(index);

      const hasMissingField =
        !group.controls.subjectId.value ||
        !group.controls.teachingMethodId.value ||
        !group.controls.numbersOfWeekId.value ||
        !group.controls.teacherLevelKey.value ||
        !this.getTeacherLevelMap(index, group.controls.teacherLevelKey.value) ||
        this.toSafeNumber(group.controls.numberOfClasses.value) <= 0;

      if (hasMissingField) {
        this.errorMessage.set(
          `請完整填寫第 ${index + 1} 筆的科目、教學方式、周回數、師資別與購買堂數。`,
        );
        return;
      }

      const multipleError = this.getNumberOfClassesMultipleError(group, index);
      if (multipleError) {
        this.errorMessage.set(multipleError);
        return;
      }
    }

    const payload: BillUpsert = {
      studentId,
      proxyPayment: this.toSafeNumber(this.form.controls.proxyPayment.value),
      depositPaid: this.toSafeNumber(this.form.controls.depositPaid.value),
      addtionalTakeOff: this.toSafeNumber(this.form.controls.addtionalTakeOff.value),
      comment: this.form.controls.comment.value.trim(),
      billItems: this.billItems.controls.map((group, index) => ({
        id: group.controls.id.value ?? undefined,
        subjectId: group.controls.subjectId.value!,
        teachingMethodId: group.controls.teachingMethodId.value!,
        numbersOfWeekId: group.controls.numbersOfWeekId.value!,
        teacherLevel: this.getTeacherLevelMap(index, group.controls.teacherLevelKey.value)!,
        numberOfClassesId: this.toSafeNumber(group.controls.numberOfClasses.value),
        tuitionFee: this.toSafeNumber(group.controls.tuitionFee.value),
        supplementFee: this.toSafeNumber(group.controls.supplementFee.value),
      })),
    };

    if (this.mode() === 'edit') {
      payload.status = this.form.controls.status.value;
      payload.parentNotified = this.form.controls.parentNotified.value;
    }

    this.isSubmitting.set(true);

    const request$ =
      this.mode() === 'edit' && billId
        ? this.billsApi.updateBill(billId, payload)
        : this.billsApi.createBill(payload);

    request$.pipe(finalize(() => this.isSubmitting.set(false))).subscribe((res) => {
      if (!res.ok || !res.data) {
        this.errorMessage.set(this.toUserMessage(res.message) || '儲存繳費單失敗。');
        return;
      }

      void this.router.navigateByUrl(`/students/${studentId}/bills`);
    });
  }

  protected trackByIndex(index: number): number {
    return index;
  }

  private loadTeacherLevelOptions(
    index: number,
    numbersOfWeekId: string,
    selectedMap: TeacherLevelMap | null,
  ): void {
    console.log('[loadTeacherLevelOptions start]', { index, numbersOfWeekId, selectedMap });

    this.billsApi.getTeacherLevelSelectionsByNumbersOfWeek(numbersOfWeekId).subscribe((res) => {
      console.log('[teacher level api result]', res);

      let options = res.ok ? this.toTeacherLevelOptions(res.data) : [];

      if (selectedMap) {
        const matched = options.find((option) =>
          this.isSameTeacherLevelMap(option.teacherLevelMap, selectedMap),
        );

        if (!matched) {
          const fallbackLabel = this.formatTeacherLevelMapLabel(selectedMap);

          options = [
            ...options,
            {
              label: fallbackLabel,
              value: fallbackLabel,
              teacherLevelMap: selectedMap,
            },
          ];
        }
      }

      this.setTeacherLevelOptions(index, options);

      console.log('[teacher level options set]', options);

      if (selectedMap) {
        const matched = options.find((option) =>
          this.isSameTeacherLevelMap(option.teacherLevelMap, selectedMap),
        );

        const group = this.billItems.at(index);
        if (group && matched) {
          group.controls.teacherLevelKey.setValue(matched.value, { emitEvent: false });
        }
      }

      this.bumpAmountVersion();
    });
  }
  private isSameTeacherLevelMap(
    a: TeacherLevelMap | null | undefined,
    b: TeacherLevelMap | null | undefined,
  ): boolean {
    if (!a || !b) return false;

    const aKeys = Object.keys(a).sort();
    const bKeys = Object.keys(b).sort();

    if (aKeys.length !== bKeys.length) return false;

    return aKeys.every((key, index) => {
      const bKey = bKeys[index];
      return key === bKey && Number(a[key]) === Number(b[bKey]);
    });
  }

  private formatTeacherLevelMapLabel(map: TeacherLevelMap): string {
    const nameMap = this.teacherLevelNameMap();

    const entries = Object.entries(map)
      .filter(([, count]) => Number(count) > 0)
      .map(([teacherLevelId, count]) => {
        const teacherLevelName = nameMap[teacherLevelId] ?? teacherLevelId;
        return `${teacherLevelName} x ${count}`;
      });

    return entries.length ? entries.join('、') : '未知師資別';
  }

  private setTeacherLevelOptions(index: number, options: TeacherLevelOption[]): void {
    this.teacherLevelOptionsMap.update((prev) => ({
      ...prev,
      [index]: options,
    }));
  }

  private getTeacherLevelMap(
    index: number,
    teacherLevelKey: string | null,
  ): TeacherLevelMap | null {
    if (!teacherLevelKey) return null;

    const options = this.getTeacherLevelOptions(index);
    const matched = options.find((option) => option.value === teacherLevelKey);

    console.log('[getTeacherLevelMap]', {
      index,
      teacherLevelKey,
      options,
      matched,
    });

    return matched?.teacherLevelMap ?? null;
  }

  private enableAutoCalculation(group: BillItemFormGroup): void {
    group.controls.isAutoCalculated.setValue(true, { emitEvent: false });
  }
  private requestFeeCalculation(group: BillItemFormGroup, rowIndex: number): void {
    queueMicrotask(() => {
      this.tryCalculateFee(group, rowIndex);
    });
  }

  protected onManualFeeChange(group: BillItemFormGroup): void {
    group.controls.isAutoCalculated.setValue(false, { emitEvent: false });
    this.bumpAmountVersion();
  }

  private tryCalculateFee(group: BillItemFormGroup, rowIndex: number): void {
    if (!group.controls.isAutoCalculated.value) {
      return;
    }

    const studentId = this.studentId();
    const teachingMethodId = group.controls.teachingMethodId.value;
    const numbersOfWeekId = group.controls.numbersOfWeekId.value;
    const numberOfClasses = this.toSafeNumber(group.controls.numberOfClasses.value);
    const teacherLevel = this.getTeacherLevelMap(rowIndex, group.controls.teacherLevelKey.value);
    const multiple = this.getWeekMultiple(numbersOfWeekId);

    console.log('[tryCalculateFee:before]', {
      rowIndex,
      studentId,
      teachingMethodId,
      numbersOfWeekId,
      numberOfClasses,
      teacherLevelKey: group.controls.teacherLevelKey.value,
      teacherLevel,
      multiple,
    });

    if (
      !studentId ||
      !teachingMethodId ||
      !numbersOfWeekId ||
      !teacherLevel ||
      numberOfClasses <= 0
    ) {
      console.log('[tryCalculateFee:skip]', {
        rowIndex,
        reason: 'missing required fields',
      });
      return;
    }

    if (multiple > 0 && numberOfClasses % multiple !== 0) {
      console.log('[tryCalculateFee:skip]', {
        rowIndex,
        reason: 'numberOfClasses is not multiple of numbersOfWeek',
        multiple,
        numberOfClasses,
      });
      return;
    }

    this.billsApi
      .calculateTuitionFee({
        studentId,
        teachingMethodId,
        numbersOfWeekId,
        teacherLevel,
        numberOfClasses,
      })
      .subscribe((res) => {
        if (!res.ok || !res.data) return;

        group.controls.tuitionFee.setValue(this.toSafeNumber(res.data.tuitionFee), {
          emitEvent: false,
        });
        group.controls.supplementFee.setValue(this.toSafeNumber(res.data.supplementFee), {
          emitEvent: false,
        });

        this.bumpAmountVersion();
      });
  }

  private resetAfterSubjectChange(group: BillItemFormGroup): void {
    this.enableAutoCalculation(group);

    group.controls.teachingMethodId.setValue(null, { emitEvent: false });
    group.controls.numbersOfWeekId.setValue(null, { emitEvent: false });
    group.controls.teacherLevelKey.setValue(null, { emitEvent: false });
    group.controls.numberOfClasses.setValue(null, { emitEvent: false });
    this.resetFeeFields(group);

    const index = this.billItems.controls.indexOf(group);
    if (index >= 0) {
      this.setTeacherLevelOptions(index, []);
    }
  }

  private resetAfterTeachingMethodChange(group: BillItemFormGroup): void {
    this.enableAutoCalculation(group);

    group.controls.numbersOfWeekId.setValue(null, { emitEvent: false });
    group.controls.teacherLevelKey.setValue(null, { emitEvent: false });
    group.controls.numberOfClasses.setValue(null, { emitEvent: false });
    this.resetFeeFields(group);

    const index = this.billItems.controls.indexOf(group);
    if (index >= 0) {
      this.setTeacherLevelOptions(index, []);
    }
  }

  private resetAfterNumbersOfWeekChange(group: BillItemFormGroup): void {
    this.enableAutoCalculation(group);

    group.controls.teacherLevelKey.setValue(null, { emitEvent: false });
    group.controls.numberOfClasses.setValue(null, { emitEvent: false });
    this.resetFeeFields(group);
  }

  private resetAfterTeacherLevelChange(group: BillItemFormGroup): void {
    this.enableAutoCalculation(group);

    group.controls.numberOfClasses.setValue(null, { emitEvent: false });
    this.resetFeeFields(group);
  }

  private resetFeeFields(group: BillItemFormGroup): void {
    group.controls.tuitionFee.setValue(null, { emitEvent: false });
    group.controls.supplementFee.setValue(null, { emitEvent: false });
    this.bumpAmountVersion();
  }

  private toSafeNumber(value: unknown): number {
    const num = Number(value ?? 0);
    return Number.isFinite(num) ? num : 0;
  }

  private toSelectionOptions(items: SelectionItem[] | null | undefined): SelectionOption[] {
    return (items ?? []).map((item) => ({
      label: item.value,
      value: item.key,
    }));
  }

  private toTeacherLevelOptions(
    items: TeacherLevelSelectionItem[] | null | undefined,
  ): TeacherLevelOption[] {
    return (items ?? []).map((item) => ({
      label: item.key,
      value: item.key,
      teacherLevelMap: item.value,
    }));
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

    if (upper.includes('REQUEST_FAILED')) return '連線失敗，請稍後再試。';
    if (upper.includes('UNAUTHORIZED') || upper.includes('401')) return '登入已過期，請重新登入。';
    if (upper.includes('FORBIDDEN') || upper.includes('403')) return '權限不足，無法執行此操作。';
    if (upper.includes('NOT_FOUND') || upper.includes('404')) return '找不到資料，可能已被刪除。';
    if (upper.includes('VALIDATION') || upper.includes('BAD_REQUEST') || upper.includes('400')) {
      return '資料格式不正確，請檢查輸入內容。';
    }

    if (m.length > 120) return '系統發生錯誤，請稍後再試或聯繫管理員。';
    return m;
  }
}
