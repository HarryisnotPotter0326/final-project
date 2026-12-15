// @vitest-environment jsdom

import '@angular/compiler';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { StudentsApiService } from './students-api.service';

/**
 * T-04：StudentsApiService 的 HTTP 方法、網址與送出欄位。
 * 預期網址取自後端 StudentController（@RequestMapping("/api/students")）。
 */
describe('StudentsApiService（T-04、UC-12、BR-12）', () => {
  let api: StudentsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(StudentsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  const body = {
    name: '測試-學生',
    birthDate: '2012-05-01',
    gradeId: 'grade-1',
    schoolId: 'school-1',
    phoneNumber: '0912345678',
    contactPersonInfos: [{ name: '測試-家長', relationship: '母', phoneNumber: '0912000000' }],
  };

  it('UC12 新增學生：POST /api/students，送出表單欄位', async () => {
    const result = firstValueFrom(api.createStudent(body));

    const req = http.expectOne('/api/students');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush({ status: true, message: 'SUCCESS', data: { id: 'student-1' }, timestamp: 1 });
    await expect(result).resolves.toMatchObject({ ok: true, data: { id: 'student-1' } });
    http.verify();
  });

  it('UC12 修改／查看／刪除：PUT、GET、DELETE /api/students/{id}', () => {
    api.updateStudent('student-1', body).subscribe();
    api.getStudent('student-1').subscribe();
    api.deleteStudent('student-1').subscribe();

    const update = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/students/student-1');
    expect(update.request.body).toEqual(body);
    update.flush({ status: true, data: {} });
    http
      .expectOne((r) => r.method === 'GET' && r.url === '/api/students/student-1')
      .flush({
        status: true,
        data: {},
      });
    http
      .expectOne((r) => r.method === 'DELETE' && r.url === '/api/students/student-1')
      .flush({
        status: true,
      });
    http.verify();
  });

  it('列表：GET /api/students，帶 page／size／sortBy／direction', () => {
    api.list({ page: 2, size: 25, sortBy: 'createdAt', direction: 'ASC' }).subscribe();

    const req = http.expectOne((r) => r.url === '/api/students');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('size')).toBe('25');
    expect(req.request.params.get('sortBy')).toBe('createdAt');
    expect(req.request.params.get('direction')).toBe('ASC');
    req.flush({ status: true, data: { content: [] } });
    http.verify();
  });

  it('DEF-06 列表：篩選條件（姓名、年級、學校）送到後端，空白之條件不送', () => {
    api
      .list({
        page: 0,
        size: 10,
        sortBy: 'createdAt',
        direction: 'ASC',
        name: ' 王 ',
        gradeId: 'g-1',
        schoolId: null,
      })
      .subscribe();

    const req = http.expectOne((r) => r.url === '/api/students');
    expect(req.request.params.get('name')).toBe('王');
    expect(req.request.params.get('gradeId')).toBe('g-1');
    expect(req.request.params.has('schoolId')).toBe(false);
    req.flush({ status: true, data: { content: [] } });
    http.verify();
  });

  it('BR12 讀取其他分部學生得到 403：前端得到 ok=false，不丟出例外', async () => {
    const result = firstValueFrom(api.getStudent('other-dept-student'));

    http
      .expectOne('/api/students/other-dept-student')
      .flush(
        { status: false, code: 403001, message: '無權限操作此學生資料。', timestamp: 1 },
        { status: 403, statusText: 'Forbidden' },
      );

    const res = await result;
    expect(res.ok).toBe(false);
    expect(res.data).toBeNull();
  });
});
