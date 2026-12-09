import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { UpdateUserBody, UsersApiService } from '../../../apis/users-api.service';
import { AssistantFormPageComponent } from './assistant-form-page.component';

type Mode = 'create' | 'view' | 'edit';

const detail = {
  id: 'user-1',
  name: '王小明',
  account: 'asst01',
  status: 'active',
  roleId: 'role-branch',
  deptIds: ['dept-a'],
  comment: null,
};

function setup(mode: Mode = 'create') {
  const update = vi.fn((_id: string, _body: UpdateUserBody) => of({ ok: true, message: '' }));
  TestBed.configureTestingModule({
    imports: [AssistantFormPageComponent],
    providers: [
      {
        provide: UsersApiService,
        useValue: {
          roleSelections: () =>
            of({
              ok: true,
              items: [
                { key: 'role-admin', value: '系統管理員' },
                { key: 'role-branch', value: '分部行政人員' },
              ],
            }),
          deptSelections: () =>
            of({
              ok: true,
              items: [
                { key: 'dept-hq', value: '總部' },
                { key: 'dept-a', value: '分部 A' },
              ],
            }),
          getById: () => of({ ok: true, message: '', data: detail }),
          update,
        },
      },
      { provide: Router, useValue: { navigateByUrl: () => Promise.resolve(true) } },
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: {
            data: { mode },
            paramMap: convertToParamMap(mode === 'create' ? {} : { id: 'user-1' }),
          },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(AssistantFormPageComponent);
  fixture.detectChanges();
  return { fixture, update };
}

describe('新增助理表單', () => {
  it('Q-30：分部與角色不預設清單第一筆，未選擇時不能儲存', () => {
    const { fixture } = setup();
    const form = fixture.componentInstance['form'];

    expect(form.get('roleId')?.value).toBe('');
    expect(form.get('deptId')?.value).toBe('');

    form.patchValue({ name: '測試助理', account: 'asst01', password: 'Secret#123' });
    fixture.componentInstance['save']();
    expect(fixture.componentInstance['errorMessage']()).toBe('請確認必填欄位是否完整');
  });

  it('Q-20：密碼欄為遮蔽輸入，可切換顯示', () => {
    const { fixture } = setup();
    const input: HTMLInputElement = fixture.nativeElement.querySelector(
      'input[placeholder="輸入密碼"]',
    );

    expect(input).not.toBeNull();
    expect(input.type).toBe('password');
    expect(input.getAttribute('autocomplete')).toBe('new-password');
    expect(fixture.nativeElement.querySelector('p-password svg, p-password i')).not.toBeNull();
  });
});

describe('修改助理表單（後端不回傳密碼雜湊）', () => {
  it('密碼留空可儲存，送出時不帶密碼欄位', () => {
    const { fixture, update } = setup('edit');
    expect(fixture.componentInstance['form'].get('password')?.value).toBe('');

    fixture.componentInstance['save']();

    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0][1]).not.toHaveProperty('password');
  });

  it('輸入新密碼時才送出密碼', () => {
    const { fixture, update } = setup('edit');
    fixture.componentInstance['form'].patchValue({ password: 'NewSecret#456' });

    fixture.componentInstance['save']();

    expect(update.mock.calls[0][1].password).toBe('NewSecret#456');
  });

  it('查看模式不顯示密碼欄', () => {
    const { fixture } = setup('view');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('p-password')).toBeNull();
  });
});
