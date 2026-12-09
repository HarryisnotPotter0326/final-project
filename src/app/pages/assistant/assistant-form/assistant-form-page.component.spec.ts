import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { UsersApiService } from '../../../apis/users-api.service';
import { AssistantFormPageComponent } from './assistant-form-page.component';

function setup() {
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
        },
      },
      { provide: Router, useValue: {} },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { data: { mode: 'create' }, paramMap: convertToParamMap({}) } },
      },
    ],
  });
  const fixture = TestBed.createComponent(AssistantFormPageComponent);
  fixture.detectChanges();
  return fixture;
}

describe('新增助理表單', () => {
  it('Q-30：分部與角色不預設清單第一筆，未選擇時不能儲存', () => {
    const fixture = setup();
    const form = fixture.componentInstance['form'];

    expect(form.get('roleId')?.value).toBe('');
    expect(form.get('deptId')?.value).toBe('');

    form.patchValue({ name: '測試助理', account: 'asst01', password: 'Secret#123' });
    fixture.componentInstance['save']();
    expect(fixture.componentInstance['errorMessage']()).toBe('請確認必填欄位是否完整');
  });

  it('Q-20：密碼欄為遮蔽輸入，可切換顯示', () => {
    const fixture = setup();
    const input: HTMLInputElement = fixture.nativeElement.querySelector(
      'input[placeholder="輸入密碼"]',
    );

    expect(input).not.toBeNull();
    expect(input.type).toBe('password');
    expect(input.getAttribute('autocomplete')).toBe('new-password');
    expect(fixture.nativeElement.querySelector('p-password svg, p-password i')).not.toBeNull();
  });
});
