// src/shared/security/auth.interceptor.ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { EMPTY, catchError, switchMap, throwError } from 'rxjs';

import { ApiEndpoints } from '../config/api.config';
import { AuthSessionService } from './auth-session.service';

function isExcluded(url: string): boolean {
  return (
    url.includes(ApiEndpoints.auth.captcha()) ||
    url.includes(ApiEndpoints.auth.login()) ||
    url.includes(ApiEndpoints.auth.refresh())
  );
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (isExcluded(request.url)) {
    return next(request);
  }

  const authSession = inject(AuthSessionService);

  return authSession.ensureValidAccessToken().pipe(
    switchMap((accessToken) => {
      const reqWithAuth = accessToken
        ? request.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } })
        : request;

      return next(reqWithAuth).pipe(
        catchError((err: unknown) => {
          if (!(err instanceof HttpErrorResponse)) return throwError(() => err);
          if (err.status !== 401) return throwError(() => err);

          return authSession.refreshAccessToken().pipe(
            switchMap((newToken) => {
              if (!newToken) {
                authSession.redirectToLogin();
                return EMPTY;
              }

              const retryReq = request.clone({
                setHeaders: { Authorization: `Bearer ${newToken}` },
              });
              return next(retryReq);
            }),
          );
        }),
      );
    }),
  );
};
