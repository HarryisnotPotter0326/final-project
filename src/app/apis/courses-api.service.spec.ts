// @vitest-environment jsdom

import '@angular/compiler';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { CoursesApiService } from './courses-api.service';

/**
 * T-04：CoursesApiService 的 HTTP 方法、網址與送出欄位。
 * 預期網址取自後端 CourseController（@RequestMapping("/api/course")）。
 */
describe('CoursesApiService（T-04、UC-03、UC-04、BR-07）', () => {
  let api: CoursesApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(CoursesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('UC04 點名：PUT /api/course/attendance，送出課程與每位學員時數', async () => {
    const result = firstValueFrom(
      api.updateCourseAttendance({
        courseId: 'course-1',
        updates: [{ type: 'Student', personId: 'student-1', status: '出席', hours: 1.5 }],
      }),
    );

    const req = http.expectOne('/api/course/attendance');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      courseId: 'course-1',
      updates: [{ type: 'Student', personId: 'student-1', status: '出席', hours: 1.5 }],
    });
    req.flush({ status: true, message: 'SUCCESS', data: [{ id: 'attend-1' }], timestamp: 1 });
    await expect(result).resolves.toEqual([{ id: 'attend-1' }]);
    http.verify();
  });

  it('UC03 排課：POST /api/course 新增、PUT /api/course/{id} 修改、DELETE /api/course/{id} 刪除', () => {
    const payload = { name: '測試-課程' } as never;
    api.createCourse(payload).subscribe();
    api.updateCourse('course-1', payload).subscribe();
    api.deleteCourse('course-1').subscribe();

    const create = http.expectOne((r) => r.method === 'POST' && r.url === '/api/course');
    expect(create.request.body).toEqual({ name: '測試-課程' });
    create.flush({ status: true, data: {} });
    const update = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/course/course-1');
    expect(update.request.body).toEqual({ name: '測試-課程' });
    update.flush({ status: true, data: {} });
    http
      .expectOne((r) => r.method === 'DELETE' && r.url === '/api/course/course-1')
      .flush({
        status: true,
        data: 'ok',
      });
    http.verify();
  });

  it('拆課：POST /api/course/{id}/split', () => {
    api.splitCourse('course-1', { parts: [] } as never).subscribe();

    const req = http.expectOne('/api/course/course-1/split');
    expect(req.request.method).toBe('POST');
    req.flush({ status: true, data: [] });
    http.verify();
  });
});
