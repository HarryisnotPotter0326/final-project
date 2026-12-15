import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { CourseQueryApiService } from '../../../apis/course-query-api.service';
import { CourseScheduleExcelCalendarComponent } from './course-schedule-excel-calendar.component';

const draft = {
  id: 'course-1',
  category: '正式' as const,
  studentIdList: ['student-1'],
  studentName: '',
  teacherId: 'teacher-1',
  teacherName: '',
  subjectId: '',
  subjectName: '',
  teachingMethodId: '',
  teachingMethodName: '',
  classDate: '2026-12-10',
  startTime: '08:00',
  endTime: '09:30',
  comment: '',
};

function setup(updateCourseAttendance: () => unknown) {
  // 其他查詢一律回空清單；只有點名儲存依個案回應
  const api = new Proxy({ updateCourseAttendance } as Record<string, unknown>, {
    get: (target, key: string) => target[key] ?? (() => of([])),
  });
  TestBed.configureTestingModule({
    imports: [CourseScheduleExcelCalendarComponent],
    providers: [{ provide: CourseQueryApiService, useValue: api }],
  });
  const fixture = TestBed.createComponent(CourseScheduleExcelCalendarComponent);
  fixture.componentRef.setInput('sessions', []);
  const component = fixture.componentInstance;
  component['draft'].set(draft);
  component['dialogMode'].set('course-attendance');
  fixture.detectChanges();
  return { fixture, component };
}

const rows = [
  { id: 'r1', type: 'Student', personId: 'student-1', personName: '', status: '出席', hours: 2 },
];

describe('課表點名對話框之錯誤提示（Q-31）', () => {
  it('點名儲存被後端拒絕時，於對話框顯示後端訊息並維持點名畫面', () => {
    const { fixture, component } = setup(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { status: false, message: '點名時數不可超過課程長度' },
          }),
      ),
    );

    component['saveAttendance'](rows as never);
    fixture.detectChanges();

    expect(component['dialogMode']()).toBe('course-attendance');
    const alert: HTMLElement = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert.textContent).toContain('點名儲存失敗：點名時數不可超過課程長度');
  });

  it('沒有後端訊息時顯示預設文字；關閉對話框後清除訊息', () => {
    const { component } = setup(() => throwError(() => new HttpErrorResponse({ status: 0 })));

    component['saveAttendance'](rows as never);
    expect(component['dialogError']()).toBe('點名儲存失敗，請稍後再試');

    component['closeDialog']();
    expect(component['dialogError']()).toBe('');
  });

  it('儲存成功時不顯示錯誤', () => {
    const { component } = setup(() => of([]));

    component['saveAttendance'](rows as never);

    expect(component['dialogError']()).toBe('');
    expect(component['dialogMode']()).toBe('course-view');
  });
});
