// @vitest-environment jsdom

import '@angular/compiler';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { Subject, of, shareReplay, tap } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { authInterceptor } from './auth.interceptor';
import { AuthSessionService } from './auth-session.service';

describe('authInterceptor refresh retry', () => {
  beforeAll(() => {
    TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  });

  beforeEach(() => TestBed.resetTestingModule());

  function setup() {
    const refreshResult = new Subject<string | null>();
    const redirectToLogin = vi.fn();
    let redirected = false;
    const sharedRefresh = refreshResult.pipe(
      tap((token) => {
        if (token === null && !redirected) {
          redirected = true;
          redirectToLogin();
        }
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    const authSession = {
      ensureValidAccessToken: () => of('expired-token'),
      refreshAccessToken: vi.fn(() => sharedRefresh),
      redirectToLogin,
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthSessionService, useValue: authSession },
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    return {
      client: TestBed.inject(HttpClient),
      http: TestBed.inject(HttpTestingController),
      refreshResult,
      authSession,
    };
  }

  it('兩個 401 在共享 refresh 成功後都以新 token 重試', () => {
    const { client, http, refreshResult } = setup();
    const results: string[] = [];
    client.get('/api/one', { responseType: 'text' }).subscribe((value) => results.push(value));
    client.get('/api/two', { responseType: 'text' }).subscribe((value) => results.push(value));

    const initial = [http.expectOne('/api/one'), http.expectOne('/api/two')];
    expect(
      initial.every(
        (request) => request.request.headers.get('Authorization') === 'Bearer expired-token',
      ),
    ).toBe(true);
    initial.forEach((request) => request.flush({}, { status: 401, statusText: 'Unauthorized' }));

    refreshResult.next('renewed-token');
    refreshResult.complete();

    const retries = [http.expectOne('/api/one'), http.expectOne('/api/two')];
    expect(
      retries.every(
        (request) => request.request.headers.get('Authorization') === 'Bearer renewed-token',
      ),
    ).toBe(true);
    retries[0].flush('one');
    retries[1].flush('two');
    expect(results).toEqual(['one', 'two']);
    http.verify();
  });

  it('共享 refresh 失敗時只導向登入一次且不重試', () => {
    const { client, http, refreshResult, authSession } = setup();
    client.get('/api/one').subscribe();
    client.get('/api/two').subscribe();

    http.expectOne('/api/one').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/api/two').flush({}, { status: 401, statusText: 'Unauthorized' });
    refreshResult.next(null);
    refreshResult.complete();

    expect(authSession.redirectToLogin).toHaveBeenCalledTimes(1);
    http.expectNone('/api/one');
    http.expectNone('/api/two');
    http.verify();
  });
});
