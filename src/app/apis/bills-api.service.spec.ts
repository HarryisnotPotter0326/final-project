// @vitest-environment jsdom

import '@angular/compiler';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { BillsApiService } from './bills-api.service';

/**
 * T-04：BillsApiService 的 HTTP 方法、網址與送出欄位。
 * 預期網址取自後端 BillController 的路由（@RequestMapping("/api/bills")），不是取自前端設定。
 */
describe('BillsApiService（T-04、UC-01、UC-02、BR-01、BR-08）', () => {
  let api: BillsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(BillsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('UC01 開立繳費單：POST /api/bills，送出學生與品項', async () => {
    const result = firstValueFrom(
      api.createBill({
        studentId: 'student-1',
        proxyPayment: 0,
        depositPaid: 0,
        addtionalTakeOff: 0,
        comment: '測試-開單',
        billItems: [
          {
            subjectId: 'subject-1',
            teachingMethodId: 'method-1',
            numbersOfWeekId: 'week-1',
            teacherLevel: { 'level-1': 2 },
            numberOfClassesId: 12,
            tuitionFee: 5415,
            supplementFee: 600,
          },
        ],
      }),
    );

    const req = http.expectOne('/api/bills');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({
      studentId: 'student-1',
      billItems: [
        expect.objectContaining({ subjectId: 'subject-1', teacherLevel: { 'level-1': 2 } }),
      ],
    });
    req.flush({ status: true, message: 'SUCCESS', data: { id: 'bill-1' }, timestamp: 1 });
    await expect(result).resolves.toMatchObject({ ok: true, data: { id: 'bill-1' } });
    http.verify();
  });

  it('UC02 確認收款：PUT /api/bills/{id}，送出狀態已繳費', async () => {
    const result = firstValueFrom(
      api.updateBill('bill-1', {
        studentId: 'student-1',
        proxyPayment: 0,
        depositPaid: 0,
        addtionalTakeOff: 0,
        status: '已繳費',
        billItems: [],
      }),
    );

    const req = http.expectOne('/api/bills/bill-1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toMatchObject({ status: '已繳費' });
    req.flush({ status: true, message: 'SUCCESS', data: { id: 'bill-1' }, timestamp: 1 });
    await expect(result).resolves.toMatchObject({ ok: true });
    http.verify();
  });

  it('BR01 學費試算：POST /api/bills/fee/tuition，送出老師級數次數與堂數', async () => {
    const result = firstValueFrom(
      api.calculateTuitionFee({
        studentId: 'student-1',
        teachingMethodId: 'method-1',
        numbersOfWeekId: 'week-1',
        teacherLevel: { 'level-1': 2 },
        numberOfClasses: 12,
      }),
    );

    const req = http.expectOne('/api/bills/fee/tuition');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      studentId: 'student-1',
      teachingMethodId: 'method-1',
      numbersOfWeekId: 'week-1',
      teacherLevel: { 'level-1': 2 },
      numberOfClasses: 12,
    });
    // BR-01 範例二：(2000 − 100) × 3 × 0.95 = 5415；雜費 600
    req.flush({
      status: true,
      message: 'SUCCESS',
      data: { tuitionFee: 5415, supplementFee: 600 },
      timestamp: 1,
    });
    await expect(result).resolves.toMatchObject({
      ok: true,
      data: { tuitionFee: 5415, supplementFee: 600 },
    });
    http.verify();
  });

  it('BR08 通知分部／通知家長：POST /api/bills/message/department 與 /message/parents，送出 idList', () => {
    api.markDepartmentMessageSent(['bill-1']).subscribe();
    api.markParentMessageSent(['bill-2']).subscribe();

    const department = http.expectOne('/api/bills/message/department');
    expect(department.request.method).toBe('POST');
    expect(department.request.body).toEqual({ idList: ['bill-1'] });
    department.flush({ status: true, message: 'SUCCESS', timestamp: 1 });

    const parents = http.expectOne('/api/bills/message/parents');
    expect(parents.request.method).toBe('POST');
    expect(parents.request.body).toEqual({ idList: ['bill-2'] });
    parents.flush({ status: true, message: 'SUCCESS', timestamp: 1 });
    http.verify();
  });

  it('BR08 尚未通知分部時後端回 400：前端得到 ok=false 與錯誤訊息，不視為成功', async () => {
    const result = firstValueFrom(api.markParentMessageSent(['bill-1']));

    http
      .expectOne('/api/bills/message/parents')
      .flush(
        {
          status: false,
          code: 400001,
          message: '繳費單尚未通知分部，無法通知家長。',
          timestamp: 1,
        },
        { status: 400, statusText: 'Bad Request' },
      );

    const res = await result;
    expect(res.ok).toBe(false);
    expect(res.message).toContain('尚未通知分部');
  });

  it('列表查詢：GET /api/bills，帶分頁與篩選參數', () => {
    api
      .listBills({
        page: 1,
        size: 20,
        sortBy: 'createdAt',
        direction: 'ASC',
        studentId: 'student-1',
        status: '未繳費',
        isExpiredSoon: true,
      })
      .subscribe();

    const req = http.expectOne((r) => r.url === '/api/bills');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('size')).toBe('20');
    expect(req.request.params.get('studentId')).toBe('student-1');
    expect(req.request.params.get('status')).toBe('未繳費');
    expect(req.request.params.get('isExpiredSoon')).toBe('true');
    expect(req.request.params.has('isExpired')).toBe(false);
    req.flush({ status: true, message: 'SUCCESS', data: { content: [] }, timestamp: 1 });
    http.verify();
  });

  it('列印收據：POST /api/bills/file/reciepts 以 Blob 接收，只驗證回傳檔案（不開列印視窗）', async () => {
    const result = firstValueFrom(api.exportReceiptFile(['bill-1']));

    const req = http.expectOne('/api/bills/file/reciepts');
    expect(req.request.method).toBe('POST');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.body).toEqual({ idList: ['bill-1'] });
    req.flush(new Blob(['xlsx'], { type: 'application/octet-stream' }));

    const res = await result;
    expect(res.ok).toBe(true);
    expect(res.blob).toBeInstanceOf(Blob);
  });
});
