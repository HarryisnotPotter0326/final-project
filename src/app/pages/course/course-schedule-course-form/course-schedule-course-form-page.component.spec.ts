import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Select } from 'primeng/select';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CourseQueryApiService } from '../../../apis/course-query-api.service';
import { CourseScheduleCourseFormPageComponent } from './course-schedule-course-form-page.component';

describe('課程管理新增課程', () => {
  it('說明學生名單僅包含所選組合尚有剩餘堂數者', () => {
    TestBed.configureTestingModule({
      imports: [CourseScheduleCourseFormPageComponent],
      providers: [
        {
          provide: CourseQueryApiService,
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
              paramMap: convertToParamMap({}),
            },
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(CourseScheduleCourseFormPageComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      '僅顯示所選科目與教學方式尚有剩餘堂數的學生',
    );
    const component = fixture.componentInstance;
    const studentSelect = fixture.debugElement
      .query(By.css('p-select[formControlName="studentPicker"]'))
      .injector.get(Select);
    expect(component['studentSelectionEmptyMessage']()).toBe('請先選擇教學科目與教學方式');
    expect(studentSelect.emptyMessage()).toBe('請先選擇教學科目與教學方式');
    component['form'].patchValue({ subjectId: 'math', teachingMethodId: 'individual' });
    fixture.detectChanges();
    expect(component['studentSelectionEmptyMessage']()).toBe(
      '目前沒有該科目與教學方式尚有剩餘堂數的學生',
    );
    expect(studentSelect.emptyMessage()).toBe('目前沒有該科目與教學方式尚有剩餘堂數的學生');
  });

  it('學生選項載入失敗時顯示中文錯誤訊息', () => {
    const getStudentSelections = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('network error')))
      .mockReturnValueOnce(of([{ key: 'student-1', value: '王小明' }]));
    TestBed.configureTestingModule({
      imports: [CourseScheduleCourseFormPageComponent],
      providers: [
        {
          provide: CourseQueryApiService,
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
              paramMap: convertToParamMap({}),
            },
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(
      () => new CourseScheduleCourseFormPageComponent(),
    );
    component['form'].patchValue({ subjectId: 'english' });
    component['students'].set([{ key: 'student-1', value: '王小明' }]);
    component['addStudent']('student-1');

    component['form'].patchValue({ teachingMethodId: 'individual' });

    expect(component['errorMessage']()).toBe('學生選項載入失敗，請稍後再試。');
    expect(component['form'].getRawValue().studentIdList).toEqual(['student-1']);

    component['form'].patchValue({ subjectId: 'science' });
    expect(component['errorMessage']()).toBe('');
    expect(component['form'].getRawValue().studentIdList).toEqual(['student-1']);
  });

  it('切換課程條件時移除不再符合資格的學生', () => {
    const getStudentSelections = vi
      .fn()
      .mockReturnValueOnce(of([{ key: 'student-1', value: '王小明' }]))
      .mockReturnValueOnce(of([]));
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CourseQueryApiService,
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
            snapshot: { data: { mode: 'create' }, paramMap: convertToParamMap({}) },
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(
      () => new CourseScheduleCourseFormPageComponent(),
    );
    component['form'].patchValue({ subjectId: 'math', teachingMethodId: 'individual' });
    component['addStudent']('student-1');

    component['form'].patchValue({ subjectId: 'english' });

    expect(component['form'].getRawValue().studentIdList).toEqual([]);
  });
});
