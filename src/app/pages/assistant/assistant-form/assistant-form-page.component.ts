import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';

import {
  UsersApiService,
  CreateUserBody,
  UpdateUserBody,
  SelectionItem,
} from '../../../apis/users-api.service';

import { FormPageShellComponent } from '../../../../shared/ui/form-page-shell/form-page-shell.component';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';

type Mode = 'create' | 'view' | 'edit';
type Option = { label: string; value: string };

type UserStatus = 'active' | 'locked';

@Component({
  selector: 'app-assistant-form-page',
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
  templateUrl: './assistant-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './assistant-form-page.component.scss',
})
export class AssistantFormPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(UsersApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly mode: Mode = (this.route.snapshot.data['mode'] ?? 'view') as Mode;
  protected readonly id: string | null = this.route.snapshot.paramMap.get('id');

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly roleOptions = signal<Option[]>([]);
  protected readonly deptOptions = signal<Option[]>([]);
  protected readonly statusOptions: Option[] = [
    { label: '啟用', value: 'active' },
    { label: '鎖定', value: 'locked' },
  ];

  protected readonly titleText = computed(() => {
    if (this.mode === 'create') return '主檔維護 - 新增助理';
    if (this.mode === 'edit') return '主檔維護 - 修改助理';
    return '主檔維護 - 查看助理';
  });

  protected readonly subtitleText = computed(() => '助理資料維護');
  protected readonly isReadOnly = computed(() => this.mode === 'view');

  protected readonly form = this.fb.group({
    name: ['', [Validators.required]],
    account: ['', [Validators.required]],
    password: ['', [Validators.required]],
    roleId: ['', [Validators.required]],
    deptId: ['', [Validators.required]],
    status: ['active' as UserStatus],
    comment: [''],
    lastLoginAt: [''],
    createdAt: [''],
  });

  constructor() {
    this.form.disable({ emitEvent: false });
    this.bootstrap();
  }

  private bootstrap(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      roles: this.api.roleSelections(),
      depts: this.api.deptSelections(),
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe(({ roles, depts }) => {
        if (!roles.ok) this.errorMessage.set(roles.message || '角色選單載入失敗');
        if (!depts.ok) this.errorMessage.set(depts.message || '部門選單載入失敗');

        this.roleOptions.set(this.toOptions(roles.items));
        this.deptOptions.set(this.toOptions(depts.items));

        if (this.mode === 'create') {
          const roleFirst = this.roleOptions()[0]?.value ?? '';
          const deptFirst = this.deptOptions()[0]?.value ?? '';

          if (!this.form.get('roleId')?.value && roleFirst) {
            this.form.patchValue({ roleId: roleFirst }, { emitEvent: false });
          }
          if (!this.form.get('deptId')?.value && deptFirst) {
            this.form.patchValue({ deptId: deptFirst }, { emitEvent: false });
          }

          this.form.enable({ emitEvent: false });
          this.form.patchValue({ status: 'active' }, { emitEvent: false });
          return;
        }

        if (!this.id) {
          this.errorMessage.set('缺少 id');
          return;
        }

        this.loadDetail(this.id);
      });
  }

  private toOptions(items: SelectionItem[]): Option[] {
    return (items ?? [])
      .filter((x) => x && x.key && x.value)
      .map((x) => ({ label: x.value, value: x.key }));
  }

  protected backToList(): void {
    void this.router.navigateByUrl('/assistants');
  }

  protected goEdit(): void {
    if (!this.id) return;
    void this.router.navigateByUrl(`/assistants/${this.id}/edit`);
  }

  protected save(): void {
    this.errorMessage.set('');

    if (this.isReadOnly()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorMessage.set('請確認必填欄位是否完整');
      return;
    }

    const v = this.form.getRawValue();
    const name = String(v.name ?? '').trim();
    const roleLabelHit = this.roleOptions().some((o) => o.label === name);
    if (roleLabelHit) {
      this.errorMessage.set('姓名欄位疑似被角色名稱覆蓋，請檢查表單綁定。');
      return;
    }

    if (this.mode === 'create') this.create();
    if (this.mode === 'edit') this.update();
  }

  protected remove(): void {
    if (!this.id) return;
    if (!window.confirm('確定要刪除此助理？')) return;

    this.isLoading.set(true);
    this.api
      .remove(this.id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(res.message || '刪除失敗');
          return;
        }
        void this.router.navigateByUrl('/assistants');
      });
  }

  private toNullableComment(v: unknown): string | null {
    const s = String(v ?? '').trim();
    return s ? s : null;
  }

  private normalizeStatus(v: unknown): UserStatus {
    const s = String(v ?? '')
      .trim()
      .toLowerCase();
    return s === 'locked' ? 'locked' : 'active';
  }

  private loadDetail(id: string): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.api
      .getById(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.data) {
          this.errorMessage.set(res.message || '讀取失敗');
          return;
        }

        const u: any = res.data;

        this.form.patchValue(
          {
            name: u.name ?? '',
            account: u.account ?? '',
            password: u.password ?? '',
            roleId: u.roleId ?? u.currentRoleId ?? '',
            deptId: Array.isArray(u.deptIds) && u.deptIds.length ? u.deptIds[0] : '',
            status: this.normalizeStatus(u.status),
            comment: u.comment ?? '',
            lastLoginAt: u.lastLoginAt ?? '',
            createdAt: u.createdAt ?? '',
          },
          { emitEvent: false },
        );

        if (this.mode === 'view') {
          this.form.disable({ emitEvent: false });
          return;
        }

        this.form.enable({ emitEvent: false });
        this.form.get('account')?.disable({ emitEvent: false });
        this.form.get('email')?.disable({ emitEvent: false });
      });
  }

  private create(): void {
    const v = this.form.getRawValue();

    const body: CreateUserBody = {
      name: String(v.name ?? '').trim(),
      account: String(v.account ?? '').trim(),
      password: String(v.password ?? '').trim(),
      roleId: String(v.roleId ?? '').trim(),
      deptIds: [String(v.deptId ?? '').trim()],
      comment: this.toNullableComment(v.comment),
    };

    this.isLoading.set(true);
    this.api
      .create(body)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.data?.id) {
          this.errorMessage.set(res.message || '新增失敗');
          return;
        }
        void this.router.navigateByUrl('/assistants');
      });
  }

  private update(): void {
    if (!this.id) return;

    const v = this.form.getRawValue();

    const body: UpdateUserBody = {
      name: String(v.name ?? '').trim(),
      status: this.normalizeStatus(v.status),
      roleId: String(v.roleId ?? '').trim(),
      deptIds: [String(v.deptId ?? '').trim()],
      comment: this.toNullableComment(v.comment),
      password: String(v.password ?? '').trim(),
    };

    this.isLoading.set(true);
    this.api
      .update(this.id, body)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok) {
          this.errorMessage.set(res.message || '更新失敗');
          return;
        }
        void this.router.navigateByUrl('/assistants');
      });
  }
}
