// @vitest-environment jsdom

import '@angular/compiler';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GuardResult, Router, UrlTree, provideRouter } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { AuthSessionService } from './auth-session.service';
import { FrontendAccessService } from './frontend-access.service';
import { headquartersGuard } from './headquarters.guard';

describe('FrontendAccessService security-context cache', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthSessionService,
          useFactory: (http: HttpClient) => new AuthSessionService(http),
          deps: [HttpClient],
        },
      ],
    });
  });

  it('同 token 共用結果，token 替換後重新載入', () => {
    const authSession = TestBed.inject(AuthSessionService);
    const service = TestBed.runInInjectionContext(() => new FrontendAccessService());
    const http = TestBed.inject(HttpTestingController);
    authSession.setTokens('token-one', 'refresh-one');

    service.load().subscribe();
    http.expectOne('/api/frontend-route-access').flush({
      status: true,
      message: 'SUCCESS',
      data: { context: { roleId: 'role-one', deptLevel: 1 } },
      timestamp: 1,
    });
    service.load().subscribe();
    http.expectNone('/api/frontend-route-access');

    authSession.setTokens('token-two', 'refresh-two');
    service.load().subscribe();
    http.expectOne('/api/frontend-route-access').flush({
      status: true,
      message: 'SUCCESS',
      data: { context: { roleId: 'role-two', deptLevel: 2 } },
      timestamp: 2,
    });

    expect(service.access()?.context?.roleId).toBe('role-two');
    http.verify();
  });

  it('登出後立即清除已載入的前端存取狀態', () => {
    const authSession = TestBed.inject(AuthSessionService);
    const service = TestBed.runInInjectionContext(() => new FrontendAccessService());
    const http = TestBed.inject(HttpTestingController);
    authSession.setTokens('token-one', 'refresh-one');
    service.load().subscribe();
    http.expectOne('/api/frontend-route-access').flush({
      status: true,
      message: 'SUCCESS',
      data: { context: { roleId: 'role-one', deptLevel: 1 } },
      timestamp: 1,
    });

    authSession.clearTokens();

    expect(service.access()).toBeNull();
    http.verify();
  });

  it('token 切換後忽略舊請求延遲回傳的存取設定', () => {
    const authSession = TestBed.inject(AuthSessionService);
    const service = TestBed.runInInjectionContext(() => new FrontendAccessService());
    const http = TestBed.inject(HttpTestingController);
    authSession.setTokens('token-one', 'refresh-one');
    service.load().subscribe();
    const staleRequest = http.expectOne('/api/frontend-route-access');

    authSession.setTokens('token-two', 'refresh-two');
    staleRequest.flush({
      status: true,
      message: 'SUCCESS',
      data: { context: { roleId: 'stale-role', deptLevel: 1 } },
      timestamp: 1,
    });

    expect(service.access()).toBeNull();
    http.verify();
  });

  it('前端存取設定載入失敗時 headquarters guard 拒絕進入', async () => {
    const authSession = TestBed.inject(AuthSessionService);
    const http = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    authSession.setTokens('token-one', 'refresh-one');

    const resultPromise = firstValueFrom(
      TestBed.runInInjectionContext(
        () => headquartersGuard({} as never, {} as never) as Observable<GuardResult>,
      ),
    );
    http
      .expectOne('/api/frontend-route-access')
      .flush({}, { status: 500, statusText: 'Server Error' });

    const result = await resultPromise;
    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
    http.verify();
  });
});
