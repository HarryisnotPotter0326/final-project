import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { Select } from 'primeng/select';
import { of, Subject, throwError } from 'rxjs';
import { describe, it, expect, vi } from 'vitest';
import { CoursesApiService } from '../../../apis/courses-api.service';
import { StudentsApiService } from '../../../apis/students-api.service';
import { StudentScheduleCourseFormPageComponent } from './student-schedule-course-form-page.component';

describe('從學生新增課程', () => {
  it('說明學生名單僅包含所選組合尚有剩餘堂數者', () => {
    TestBed.configureTestingModule({
      imports: [StudentScheduleCourseFormPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: StudentsApiService,
          useValue: {
            getStudent: () => of({ ok: true, data: { id: 'student-1', name: '王小明' } }),
          },
        },
        {
          provide: CoursesApiService,
          useValue: {
            getSubjectSelections: () => of([]),
            getTeachingMethodSelections: () => of([]),
            getStudentSelections: () => of([]),
          },
        },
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

    const fixture = TestBed.createComponent(StudentScheduleCourseFormPageComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      '僅顯示所選科目與教學方式尚有剩餘堂數的學生',
    );
    const studentSelect = fixture.debugElement
      .query(By.css('p-select[formControlName="studentPicker"]'))
      .injector.get(Select);
    expect(studentSelect.emptyMessage()).toBe('請先選擇教學科目與教學方式');
    fixture.componentInstance['form'].patchValue({
      subjectId: 'math',
      teachingMethodId: 'individual',
    });
    fixture.detectChanges();
    expect(studentSelect.emptyMessage()).toBe('目前沒有該科目與教學方式尚有剩餘堂數的學生');
  });

  it('路由學生沒有該課程組合的剩餘堂數時不會被預選', () => {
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
    expect(component['selectedStudents']()).toEqual([]);
    component['form'].patchValue({ subjectId: 'math', teachingMethodId: 'individual' });
    expect(component['selectedStudents']()).toEqual([]);
    expect(component['form'].getRawValue().studentIdList).toEqual([]);
    expect(getStudent).toHaveBeenCalledWith('student-1');
  });

  it('路由學生符合剩餘堂數資格時才自動選入', () => {
    const getStudentSelections = vi
      .fn()
      .mockReturnValueOnce(of([{ key: 'student-1', value: '王小明' }]))
      .mockReturnValueOnce(of([]));
    TestBed.configureTestingModule({
      providers: [
        {
          provide: StudentsApiService,
          useValue: {
            getStudent: () => of({ ok: true, data: { id: 'student-1', name: '王小明' } }),
          },
        },
        {
          provide: CoursesApiService,
          useValue: {
            getSubjectSelections: () => of([]),
            getTeachingMethodSelections: () => of([]),
            getStudentSelections,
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

    expect(component['selectedStudents']()).toEqual([]);
    component['form'].patchValue({ subjectId: 'math', teachingMethodId: 'individual' });
    expect(component['selectedStudents']()).toEqual([{ key: 'student-1', value: '王小明' }]);
    expect(component['form'].getRawValue().studentIdList).toEqual(['student-1']);

    component['form'].patchValue({ subjectId: 'english' });
    expect(component['selectedStudents']()).toEqual([]);
    expect(component['form'].getRawValue().studentIdList).toEqual([]);
  });

  it('路由學生資料載入失敗時顯示中文錯誤訊息', () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: StudentsApiService,
          useValue: { getStudent: () => throwError(() => new Error('network')) },
        },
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

    expect(component['errorMessage']()).toBe('學生資料載入失敗，請重新載入頁面。');
  });
});
