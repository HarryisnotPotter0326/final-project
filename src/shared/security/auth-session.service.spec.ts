// @vitest-environment jsdom

import '@angular/compiler';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthSessionService } from './auth-session.service';

describe('AuthSessionService refresh lifecycle', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [AuthSessionService, provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('兩個同時訂閱的 refresh 共用同一個 HTTP 請求', () => {
    const service = new AuthSessionService(TestBed.inject(HttpClient));
    const http = TestBed.inject(HttpTestingController);
    const received: Array<string | null> = [];

    service.refreshAccessToken().subscribe((token) => received.push(token));
    service.refreshAccessToken().subscribe((token) => received.push(token));

    const requests = http.match('/api/auth/refresh');
    expect(requests).toHaveLength(1);
    requests[0].flush({
      status: true,
      message: 'SUCCESS',
      data: { userId: 'user-1', accessToken: 'renewed-token', refreshToken: 'rotated-token' },
      timestamp: 1,
    });

    expect(received).toEqual(['renewed-token', 'renewed-token']);
    expect(service.getAccessToken()).toBe('renewed-token');
    expect(service.getRefreshToken()).toBe('rotated-token');
    http.verify();
  });

  it('refresh 失敗時所有等待者收到 null 且清除憑證', () => {
    const service = new AuthSessionService(TestBed.inject(HttpClient));
    const http = TestBed.inject(HttpTestingController);
    const received: Array<string | null> = [];
    service.setTokens('expired-token', 'invalid-refresh-token');
    const redirect = vi
      .spyOn(service, 'redirectToLogin')
      .mockImplementation(() => service.clearTokens());

    service.refreshAccessToken().subscribe((token) => received.push(token));
    service.refreshAccessToken().subscribe((token) => received.push(token));

    const requests = http.match('/api/auth/refresh');
    expect(requests).toHaveLength(1);
    requests[0].flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(received).toEqual([null, null]);
    expect(service.getAccessToken()).toBeNull();
    expect(service.getRefreshToken()).toBeNull();
    expect(redirect).toHaveBeenCalledTimes(1);
    http.verify();
  });

  it('refresh 回傳失敗狀態時清除憑證並導向登入', () => {
    const service = new AuthSessionService(TestBed.inject(HttpClient));
    const http = TestBed.inject(HttpTestingController);
    service.setTokens('expired-token', 'invalid-refresh-token');
    const redirect = vi
      .spyOn(service, 'redirectToLogin')
      .mockImplementation(() => service.clearTokens());
    const received: Array<string | null> = [];

    service.refreshAccessToken().subscribe((token) => received.push(token));
    http.expectOne('/api/auth/refresh').flush({
      status: false,
      message: 'refresh token invalid',
      timestamp: 1,
    });

    expect(received).toEqual([null]);
    expect(redirect).toHaveBeenCalledTimes(1);
    expect(service.getAccessToken()).toBeNull();
    expect(service.getRefreshToken()).toBeNull();
    http.verify();
  });
});
