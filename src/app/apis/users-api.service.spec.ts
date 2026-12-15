// @vitest-environment jsdom

import '@angular/compiler';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { UsersApiService } from './users-api.service';

/**
 * 助理列表查詢：篩選條件要送給後端 UserController.list（name、account 模糊比對，status 完全比對），
 * 分頁與總筆數才會對應篩選後的結果，而不是只篩目前這一頁。
 */
describe('UsersApiService.list 篩選參數', () => {
  let api: UsersApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(UsersApiService);
    http = TestBed.inject(HttpTestingController);
  });

  const base = { page: 1, size: 10, sortBy: 'createdAt', direction: 'DESC' as const };

  it('送出姓名、帳號、狀態（去除前後空白）與分頁排序', () => {
    api.list({ ...base, name: ' 王小明 ', account: 'itsw01', status: 'active' }).subscribe();

    const req = http.expectOne((r) => r.method === 'GET' && r.url === '/api/users');
    const p = req.request.params;
    expect(p.get('page')).toBe('1');
    expect(p.get('size')).toBe('10');
    expect(p.get('sortBy')).toBe('createdAt');
    expect(p.get('direction')).toBe('DESC');
    expect(p.get('name')).toBe('王小明');
    expect(p.get('account')).toBe('itsw01');
    expect(p.get('status')).toBe('active');
    req.flush({ status: true, data: { content: [], totalElements: 0, totalPages: 0 } });
    http.verify();
  });

  it('未填或空白的條件不送出', () => {
    api.list({ ...base, name: '  ', account: undefined, status: null }).subscribe();

    const req = http.expectOne((r) => r.url === '/api/users');
    expect(req.request.params.has('name')).toBe(false);
    expect(req.request.params.has('account')).toBe(false);
    expect(req.request.params.has('status')).toBe(false);
    req.flush({ status: true, data: { content: [], totalElements: 0, totalPages: 0 } });
    http.verify();
  });
});
