import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { describe, it, expect, vi } from 'vitest';
import { CoursesApiService } from '../../../apis/courses-api.service';
import { StudentsApiService } from '../../../apis/students-api.service';
import { StudentScheduleCourseFormPageComponent } from './student-schedule-course-form-page.component';

describe('從學生新增課程', () => {
  it('載入路由學生姓名並保留在科目切換後的儲存名單', () => {
    const student = new Subject<any>();
    const getStudent = vi.fn(() => student);
    TestBed.configureTestingModule({
      providers: [
        { provide: StudentsApiService, useValue: { getStudent } },
        {
          provide: CoursesApiService,
          useValue: {
            getSubjectSelections: () => of([]),
            getTeachingMethodSelections: () => of([]),
            getStudentSelections: () => of([]),
          },
        },
        { provide: Router, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { mode: 'create' },
              paramMap: convertToParamMap({ id: 'student-1' }),
            },
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(
      () => new StudentScheduleCourseFormPageComponent(),
    );
    student.next({ ok: true, data: { id: 'student-1', name: '王小明' } });
    expect(component['selectedStudents']()).toEqual([{ key: 'student-1', value: '王小明' }]);
    component['form'].patchValue({ subjectId: 'math', teachingMethodId: 'individual' });
    expect(component['selectedStudents']()).toEqual([{ key: 'student-1', value: '王小明' }]);
    expect(component['form'].getRawValue().studentIdList).toEqual(['student-1']);
    expect(getStudent).toHaveBeenCalledWith('student-1');
  });
});
