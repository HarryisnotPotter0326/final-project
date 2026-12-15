import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { BillsApiService } from '../../../apis/bills-api.service';
import { StudentsApiService } from '../../../apis/students-api.service';
import { StudentBillFormPageComponent } from './student-bill-form-page.component';

/** 任何未指定之 API 方法都回傳失敗，讓初始化不載入資料 */
function apiMock<T extends object>(overrides: T): T {
  return new Proxy(overrides, {
    get: (target, key) =>
      key in target
        ? (target as Record<string | symbol, unknown>)[key]
        : vi.fn(() => of({ ok: false, message: '', data: null })),
  });
}

/**
 * B 文件 UC-01 例外 3b（Q-19）：購買堂數不是周回數之倍數時「提示、不試算、不能儲存」，
 * 不可自動進位到下一個倍數。
 */
describe('StudentBillFormPage 購買堂數與周回數（UC-01 例外 3b）', () => {
  function setup() {
    const calculateTuitionFee = vi.fn(() =>
      of({ ok: true, data: { tuitionFee: 9999, supplementFee: 0 } }),
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: BillsApiService, useValue: apiMock({ calculateTuitionFee }) },
        { provide: StudentsApiService, useValue: apiMock({}) },
        { provide: Router, useValue: { navigate: vi.fn(), navigateByUrl: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ studentId: 'student-1' })),
            data: of({ mode: 'create' }),
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new StudentBillFormPageComponent());
    component['numberOfWeekMultipleMap'].set({ 'week-2': 2 });
    const group = component['createBillItem'](0);
    group.controls.numbersOfWeekId.setValue('week-2', { emitEvent: false });
    group.controls.numberOfClasses.setValue(5, { emitEvent: false });
    // 先前以合法堂數試算出之金額
    group.controls.tuitionFee.setValue(1000, { emitEvent: false });
    group.controls.supplementFee.setValue(200, { emitEvent: false });
    return { component, group, calculateTuitionFee };
  }

  it('Q-19 堂數 5（週二回）：顯示提示，不試算並清除先前之金額，堂數不自動進位', () => {
    const { component, group, calculateTuitionFee } = setup();

    expect(component['getNumberOfClassesMultipleError'](group, 0)).toBe(
      '購買堂數必須為周回數的倍數',
    );

    component['tryCalculateFee'](group, 0);

    expect(calculateTuitionFee).not.toHaveBeenCalled();
    expect(group.controls.tuitionFee.value).toBeNull();
    expect(group.controls.supplementFee.value).toBeNull();
    expect(group.controls.numberOfClasses.value).toBe(5);
    expect(
      (component as unknown as Record<string, unknown>)['onNumberOfClassesBlur'],
    ).toBeUndefined();
  });
});
