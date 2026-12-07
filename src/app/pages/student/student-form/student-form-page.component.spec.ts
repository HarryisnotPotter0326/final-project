import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { StudentsApiService } from '../../../apis/students-api.service';
import { StudentFormPageComponent } from './student-form-page.component';

/**
 * T-04：表單頁依路由 data.mode 切換新增／檢視／修改；檢視模式不能編輯；
 * 送出期間表單鎖定，不會重複送出（NFR-06）。以 UC-12 學生資料為例。
 */
describe('StudentFormPage 模式切換（T-04、UC-12、NFR-06）', () => {
  const student = {
    id: 'student-1',
    name: '測試-學生',
    birthDate: '2012-05-01',
    gradeId: 'grade-1',
    schoolId: 'school-1',
    phoneNumber: '0912345678',
    contactPersonInfos: [{ name: '測試-家長', relationship: '母', phoneNumber: '0912000000' }],
  };

  function setup(mode: 'create' | 'view' | 'edit') {
    const api = {
      listGradeSelections: () => of({ ok: true, data: [{ key: 'grade-1', value: '國一' }] }),
      listSchoolSelections: () => of({ ok: true, data: [{ key: 'school-1', value: '測試-國中' }] }),
      listTuitionFeeVersions: () => of({ ok: true, data: [] }),
      getStudent: vi.fn(() => of({ ok: true, message: 'SUCCESS', data: student })),
      createStudent: vi.fn(() => of({ ok: true, message: 'SUCCESS', data: student })),
      updateStudent: vi.fn(() => of({ ok: true, message: 'SUCCESS', data: student })),
    };
    const router = { navigate: vi.fn(), navigateByUrl: vi.fn() };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: StudentsApiService, useValue: api },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { mode },
              paramMap: convertToParamMap(mode === 'create' ? {} : { id: 'student-1' }),
            },
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new StudentFormPageComponent());
    return { component, api, router, form: component['form'] };
  }

  it('新增模式：表單可編輯，送出呼叫 createStudent 而不是 updateStudent', () => {
    const { component, api, form } = setup('create');
    expect(component['canEdit']()).toBe(true);
    expect(form.enabled).toBe(true);
    expect(api.getStudent).not.toHaveBeenCalled();

    form.patchValue({
      name: '測試-新生',
      birthDate: '2013-01-01',
      gradeId: 'grade-1',
      schoolId: 'school-1',
      phoneNumber: '0911111111',
    });
    component['contactArray'].at(0).patchValue({ name: '測試-家長', phoneNumber: '0912000000' });
    component['submit']();

    expect(api.createStudent).toHaveBeenCalledWith(expect.objectContaining({ name: '測試-新生' }));
    expect(api.updateStudent).not.toHaveBeenCalled();
  });

  it('檢視模式：載入資料後表單停用，送出不會呼叫任何 API', () => {
    const { component, api, form } = setup('view');

    expect(api.getStudent).toHaveBeenCalledWith('student-1');
    expect(form.getRawValue().name).toBe('測試-學生');
    expect(component['canEdit']()).toBe(false);
    expect(form.disabled).toBe(true);

    component['submit']();
    expect(api.createStudent).not.toHaveBeenCalled();
    expect(api.updateStudent).not.toHaveBeenCalled();
  });

  it('修改模式：載入資料後表單可編輯，送出呼叫 updateStudent(id)', () => {
    const { component, api, form } = setup('edit');
    expect(form.enabled).toBe(true);

    form.patchValue({ name: '測試-改名' });
    component['submit']();

    expect(api.updateStudent).toHaveBeenCalledWith(
      'student-1',
      expect.objectContaining({ name: '測試-改名' }),
    );
    expect(api.createStudent).not.toHaveBeenCalled();
  });

  it('必填欄位缺漏時不送出，並列出缺少的欄位', () => {
    const { component, api } = setup('create');

    component['submit']();

    expect(api.createStudent).not.toHaveBeenCalled();
    expect(component['errorMessage']()).toContain('請先完成以下必填欄位');
  });

  it('NFR06 送出期間鎖定：儲存尚未完成時再次送出被忽略，完成後解除鎖定', () => {
    const { component, api, form } = setup('edit');
    const pending = new Subject<{ ok: boolean; message: string; data: null }>();
    api.updateStudent.mockReturnValue(pending as never);
    form.patchValue({ name: '測試-改名' });

    component['submit']();
    component['submit']();
    component['submit']();

    expect(api.updateStudent).toHaveBeenCalledTimes(1);
    expect(component['isLoading']()).toBe(true);

    pending.next({ ok: true, message: 'SUCCESS', data: null });
    pending.complete();
    expect(component['isLoading']()).toBe(false);
  });
});
