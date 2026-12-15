import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { StudentsApiService } from '../../../apis/students-api.service';
import { SchoolFormPageComponent } from './school-form-page.component';

/**
 * T-22 回歸：主檔維護頁標題。側欄與麵包屑的模組名稱是「主檔維護」，表單頁標題應一致。
 */
describe('SchoolFormPage 標題（UC-08）', () => {
  function setup(mode: 'create' | 'edit' | 'view') {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: StudentsApiService,
          useValue: {
            getSchoolById: () => of({ ok: true, data: { id: 'school-1', name: '測試學校' } }),
          },
        },
        { provide: Router, useValue: { navigate: vi.fn(), navigateByUrl: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { data: { mode }, paramMap: convertToParamMap({ id: 'school-1' }) },
          },
        },
      ],
    });
    return TestBed.runInInjectionContext(() => new SchoolFormPageComponent());
  }

  it('三種模式的標題都包含動作名稱', () => {
    expect(setup('create')['titleText']()).toContain('新增學校');
    expect(setup('edit')['titleText']()).toContain('修改學校');
    expect(setup('view')['titleText']()).toContain('查看學校');
  });

  it('DEF-07 標題的模組名稱是「主檔維護」（分部、年級、科目表單相同）', () => {
    expect(setup('create')['titleText']()).toBe('主檔維護 - 新增學校');
    expect(setup('edit')['titleText']()).toBe('主檔維護 - 修改學校');
    expect(setup('view')['titleText']()).toBe('主檔維護 - 查看學校');
  });
});
