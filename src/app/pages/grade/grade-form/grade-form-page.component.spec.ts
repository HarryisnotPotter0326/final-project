import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { describe, it, expect, vi } from 'vitest';
import { GradesApiService } from '../../../apis/grades-api.service';
import { GradeFormPageComponent } from './grade-form-page.component';

describe('年級升級排序', () => {
  function setup(mode = 'create') {
    const api = {
      createGrade: vi.fn(() => of({ ok: true })),
      updateGrade: vi.fn(() => of({ ok: true })),
      getGrade: () => of({ ok: true, data: { id: 'grade-1', name: '國一', order: 7 } }),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: GradesApiService, useValue: api },
        { provide: Router, useValue: { navigate: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { mode },
              paramMap: convertToParamMap({ id: 'grade-1' }),
            },
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new GradeFormPageComponent());
    return { component, api, form: component['form'] };
  }

  it('未填排序時阻止新增', () => {
    const { component, api, form } = setup();
    form.patchValue({ name: '國一' });
    component['submit']();
    expect(api.createGrade).not.toHaveBeenCalled();
    expect(form.invalid).toBe(true);
  });

  it('新增送出正整數排序', () => {
    const { component, api, form } = setup();
    form.patchValue({ name: '國一', ...{ order: 7 } });
    component['submit']();
    expect(api.createGrade).toHaveBeenCalledWith(
      expect.objectContaining({ name: '國一', order: 7 }),
    );
  });

  it('修改保留已載入排序', () => {
    const { component, api } = setup('edit');
    component['submit']();
    expect(api.updateGrade).toHaveBeenCalledWith('grade-1', expect.objectContaining({ order: 7 }));
  });

  it('儲存尚未完成時忽略重複送出', () => {
    const { component, api, form } = setup();
    const pending = new Subject<{ ok: boolean }>();
    api.createGrade.mockReturnValue(pending);
    form.patchValue({ name: '國一', order: 7 });

    component['submit']();
    component['submit']();

    expect(api.createGrade).toHaveBeenCalledTimes(1);
  });
});
