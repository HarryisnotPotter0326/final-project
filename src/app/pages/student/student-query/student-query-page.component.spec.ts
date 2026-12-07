import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { StudentsApiService } from '../../../apis/students-api.service';
import { StudentQueryPageComponent } from './student-query-page.component';

/**
 * T-04／T-22 回歸：UC-12 學生查詢。
 * 後端 GET /api/students 支援 name、gradeId、schoolId 參數；查詢條件應送到後端，才能找到不在第 1 頁的學生。
 */
describe('StudentQueryPage 查詢條件（UC-12）', () => {
  function setup() {
    const api = {
      list: vi.fn(() =>
        of({
          ok: true,
          message: 'SUCCESS',
          page: { content: [], totalElements: 0, totalPages: 0 },
        }),
      ),
      listGrades: () => of({ ok: true, page: { content: [] } }),
      listSchools: () => of({ ok: true, page: { content: [] } }),
      getGradeById: () => of({ ok: true, data: null }),
      getSchoolById: () => of({ ok: true, data: null }),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: StudentsApiService, useValue: api },
        { provide: Router, useValue: { navigateByUrl: vi.fn(), navigate: vi.fn() } },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new StudentQueryPageComponent());
    return { component, api };
  }

  it('搜尋時重新查詢第 1 頁', () => {
    const { component, api } = setup();
    api.list.mockClear();

    component['onSearch']({ name: '測試-王' });

    expect(api.list).toHaveBeenCalledTimes(1);
    expect(api.list).toHaveBeenCalledWith(expect.objectContaining({ page: 0 }));
  });

  it.skip('DEF-06 姓名條件要送到後端（目前只過濾當頁資料，學生不在第 1 頁時搜不到）', () => {
    const { component, api } = setup();
    api.list.mockClear();

    component['onSearch']({ name: '測試-王' });

    expect(api.list).toHaveBeenCalledWith(expect.objectContaining({ name: '測試-王' }));
  });
});
