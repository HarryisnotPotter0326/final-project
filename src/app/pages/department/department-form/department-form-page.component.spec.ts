import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, it, expect, vi } from 'vitest';
import { UsersApiService } from '../../../apis/users-api.service';
import { DepartmentFormPageComponent } from './department-form-page.component';

describe('新增分部的上層歸屬', () => {
  function setup() {
    const api = {
      createDepartment: vi.fn(() => of({ ok: true })),
      listDepartments: vi.fn(({ page }: { page: number }) =>
        of({
          ok: true,
          page: {
            content: [{ id: `parent-${page}`, name: `分部${page}` }],
            number: page,
            totalPages: 2,
          },
        }),
      ),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: UsersApiService, useValue: api },
        { provide: Router, useValue: { navigate: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { mode: 'create' },
              paramMap: convertToParamMap({}),
            },
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new DepartmentFormPageComponent());
    return { component, api, form: component['form'] };
  }

  it('未選上層分部時不建立孤立分部', () => {
    const { component, api, form } = setup();
    form.patchValue({ name: '新分部' });
    component['submit']();
    expect(api.createDepartment).not.toHaveBeenCalled();
  });

  it('將選定上層分部傳入新增請求', () => {
    const { component, api, form } = setup();
    form.patchValue({ name: '新分部', ...{ parentId: 'parent-1' } });
    component['submit']();
    expect(api.createDepartment).toHaveBeenCalledWith(
      expect.objectContaining({ name: '新分部', parentId: 'parent-1' }),
    );
    expect(api.listDepartments).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }));
  });
});
