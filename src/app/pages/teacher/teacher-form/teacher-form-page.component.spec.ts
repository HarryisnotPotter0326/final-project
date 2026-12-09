import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { TeachersApiService } from '../../../apis/teachers-api.service';
import { TeacherFormPageComponent } from './teacher-form-page.component';

/** 老師表單之銀行帳號：必填，須為 10～14 碼純數字（與後端 @ValidBankAccount 一致）。 */
describe('TeacherFormPage 銀行帳號規則', () => {
  function setup() {
    // 選單等查詢一律回空清單
    const api = new Proxy({} as Record<string, unknown>, {
      get: () => () => of({ ok: true, data: [] }),
    });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: TeachersApiService, useValue: api },
        { provide: Router, useValue: { navigate: vi.fn(), navigateByUrl: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { data: { mode: 'create' }, paramMap: convertToParamMap({}) } },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new TeacherFormPageComponent());
    return component['form'].controls.bankAccount;
  }

  it.each(['0001234567', '000123456789', '00012345678901'])('接受「%s」', (value) => {
    const control = setup();
    control.setValue(value);
    expect(control.valid).toBe(true);
  });

  it.each(['000123456', '000123456789012', '00012345678A', '0001-234567'])(
    '拒絕「%s」',
    (value) => {
      const control = setup();
      control.setValue(value);
      expect(control.hasError('bankAccount')).toBe(true);
    },
  );

  it.each(['', '   '])('未填（「%s」）時為必填錯誤', (value) => {
    const control = setup();
    control.setValue(value);
    expect(control.hasError('required')).toBe(true);
  });
});
