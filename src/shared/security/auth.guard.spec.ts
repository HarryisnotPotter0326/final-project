// @vitest-environment jsdom

import '@angular/compiler';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { authGuard } from './auth.guard';
import { AuthSessionService } from './auth-session.service';

/**
 * T-04：authGuard。BR-12／BR-13：未登入（沒有有效 Token、刷新也失敗）時導向登入頁；
 * Token 過期但刷新成功時放行，而且只送一次刷新。
 */
describe('authGuard（T-04、BR-12、BR-13）', () => {
  let session: AuthSessionService;
  let http: HttpTestingController;
  let redirect: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [AuthSessionService, provideHttpClient(), provideHttpClientTesting()],
    });
    session = TestBed.inject(AuthSessionService);
    http = TestBed.inject(HttpTestingController);
    redirect = vi.spyOn(session, 'redirectToLogin').mockImplementation(() => session.clearTokens());
  });

  function runGuard(): Promise<boolean> {
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/students' } as RouterStateSnapshot),
    ) as Observable<boolean>;
    return firstValueFrom(result);
  }

  /** 產生 exp 為「現在 + offsetSeconds」的假 JWT（只有 payload 有意義）。 */
  function fakeJwt(offsetSeconds: number): string {
    const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + offsetSeconds }));
    return `e2e.${payload}.signature`;
  }

  it('未登入：沒有 Token 且刷新失敗 → 拒絕進入並導向登入頁', async () => {
    const decision = runGuard();
    http.expectOne('/api/auth/refresh').flush({}, { status: 401, statusText: 'Unauthorized' });

    await expect(decision).resolves.toBe(false);
    expect(redirect).toHaveBeenCalledTimes(1);
    http.verify();
  });

  it('Token 仍有效（距到期 1 小時）→ 放行且不刷新', async () => {
    session.setTokens(fakeJwt(3600), 'refresh-token');

    await expect(runGuard()).resolves.toBe(true);
    http.expectNone('/api/auth/refresh');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('Token 已過期（1 小時前）但刷新成功 → 放行，只送一次刷新', async () => {
    session.setTokens(fakeJwt(-3600), 'refresh-token');

    const decision = runGuard();
    const requests = http.match('/api/auth/refresh');
    expect(requests).toHaveLength(1);
    requests[0].flush({
      status: true,
      message: 'SUCCESS',
      data: { userId: 'user-1', accessToken: fakeJwt(3600), refreshToken: 'rotated' },
      timestamp: 1,
    });

    await expect(decision).resolves.toBe(true);
    expect(redirect).not.toHaveBeenCalled();
    http.verify();
  });
});
