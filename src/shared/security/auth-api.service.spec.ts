// @vitest-environment jsdom

import '@angular/compiler';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthApiService } from './auth-api.service';
import { AuthSessionService } from './auth-session.service';
import { FrontendAccessService } from './frontend-access.service';

describe('AuthApiService login', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('只傳送帳號與密碼，不要求圖形驗證碼', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthSessionService,
          useValue: { setStorageMode: vi.fn(), setTokens: vi.fn(), setUserName: vi.fn() },
        },
        { provide: FrontendAccessService, useValue: { clear: vi.fn() } },
      ],
    });

    const api = TestBed.inject(AuthApiService);
    const http = TestBed.inject(HttpTestingController);
    let success = false;
    api.login('admin', 'secret', true).subscribe((value) => (success = value));

    const request = http.expectOne((req) => req.url.endsWith('/api/auth/login'));
    expect(request.request.body).toEqual({ account: 'admin', password: 'secret' });
    request.flush({
      status: true,
      message: 'ok',
      data: { userId: '1', accessToken: 'token' },
      timestamp: 0,
    });
    expect(success).toBe(true);
    http.verify();
  });
});
