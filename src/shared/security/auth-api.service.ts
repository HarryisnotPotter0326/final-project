// src/shared/security/auth-api.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of, tap } from 'rxjs';

import { ApiEndpoints, buildApiUrl } from '../config/api.config';
import { AuthSessionService } from './auth-session.service';
import { FrontendAccessService } from './frontend-access.service';
import { SKIP_GLOBAL_LOADING } from './loading.interceptor';

type ApiEnvelope<T> = {
  code?: number;
  status: boolean;
  message: string;
  data?: T;
  timestamp: number;
};

type LoginData = {
  userId: string;
  name?: string;
  accessToken: string;
  refreshToken?: string;
};

type CaptchaData = {
  sessionId: string;
  imageBase64: string;
};

type CaptchaResult = {
  enabled: boolean;
  data: CaptchaData | null;
};

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly authSession = inject(AuthSessionService);
  private readonly frontendAccess = inject(FrontendAccessService);

  // Login / Captcha / Refresh
  private readonly loginEndpoint = buildApiUrl(ApiEndpoints.auth.login());
  private readonly captchaEndpoint = buildApiUrl(ApiEndpoints.auth.captcha());
  private readonly refreshEndpoint = buildApiUrl(ApiEndpoints.auth.refresh());
  private readonly logoutEndpoint = buildApiUrl(ApiEndpoints.auth.logout());
  // Forgot Password
  private readonly passwordChangeCodeEndpoint = buildApiUrl(ApiEndpoints.auth.passwordChangeCode());
  private readonly passwordChangeEndpoint = buildApiUrl(ApiEndpoints.auth.passwordChange());

  // GET /api/auth/captcha /
  captcha(): Observable<CaptchaResult> {
    return this.http
      .get<ApiEnvelope<CaptchaData>>(this.captchaEndpoint, {
        context: new HttpContext().set(SKIP_GLOBAL_LOADING, true),
      })
      .pipe(
        map((res) => ({
          enabled: true,
          data: res?.status && res.data ? res.data : null,
        })),
        catchError((err: HttpErrorResponse) =>
          of({
            enabled: !this.isCaptchaDisabledResponse(err),
            data: null,
          }),
        ),
      );
  }

  /**
   * POST /api/auth/login
   * body: { account, password, captchaCode, sessionId }
   * 成功：回 true，並更新 access token（refresh token 不動）
   * 失敗：回 false，讓 caller 顯示錯誤訊息
   */
  login(
    account: string,
    password: string,
    captchaCode: string,
    sessionId: string,
    rememberMe: boolean,
  ): Observable<boolean> {
    return this.http
      .post<
        ApiEnvelope<LoginData>
      >(this.loginEndpoint, { account, password, captchaCode, sessionId })
      .pipe(
        tap((res) => {
          const token = res?.status ? (res.data?.accessToken ?? null) : null;

          if (token) {
            this.authSession.setStorageMode(rememberMe); // ⭐ 這行才是關鍵
            this.authSession.setTokens(token, res.data?.refreshToken);
            this.authSession.setUserName(res.data?.name);
            this.frontendAccess.clear();
          }
        }),
        map((res) => Boolean(res?.status && res?.data?.accessToken)),
        catchError(() => of(false)),
      );
  }

  /**
   * POST /api/auth/refresh
   * - 成功：回新的 access token，並更新 localStorage
   * - 失敗（例如 refresh token 無效或過期）：回 false，讓 caller 知道需要導向登入頁
   */
  refresh(): Observable<boolean> {
    return this.http.post<ApiEnvelope<LoginData>>(this.refreshEndpoint, {}).pipe(
      tap((res) => {
        const token = res?.status ? (res.data?.accessToken ?? null) : null;
        if (token) {
          this.authSession.setTokens(
            token,
            res.data?.refreshToken ?? this.authSession.getRefreshToken() ?? undefined,
          );
          this.authSession.setUserName(res.data?.name);
        }
      }),
      map((res) => Boolean(res?.status && res?.data?.accessToken)),
      catchError(() => of(false)),
    );
  }

  /* =========================================================
   * Forgot Password
   * ========================================================= */

  /**
   * GET /api/auth/password/change/code?mail=xxx
   * 成功：回 { ok: true, message }，message 可顯示給使用者（例如 "驗證碼已寄出"）
   * 失敗：回 { ok: false, message }，讓 caller 顯示錯誤訊息
   */
  requestPasswordChangeCode(email: string): Observable<{ ok: boolean; message: string }> {
    const params = new HttpParams().set('mail', (email ?? '').trim());

    return this.http.get<ApiEnvelope<string>>(this.passwordChangeCodeEndpoint, { params }).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: res?.message ?? '',
      })),
      catchError(() => of({ ok: false, message: '寄送驗證碼失敗，請稍後再試' })),
    );
  }

  /**
   * POST /api/auth/password/change
   * body: { code, password }
   * - 成功：回 { ok: true }
   * - 失敗：回 { ok: false, message }，讓 caller 顯示錯誤訊息
   */
  changePasswordByCode(
    code: string,
    password: string,
  ): Observable<{ ok: boolean; message: string }> {
    return this.http
      .post<ApiEnvelope<string>>(this.passwordChangeEndpoint, {
        code: (code ?? '').trim(),
        password: password ?? '',
      })
      .pipe(
        map((res) => ({
          ok: Boolean(res?.status),
          message: res?.message ?? '',
        })),
        catchError(() => of({ ok: false, message: '修改失敗，請稍後再試' })),
      );
  }

  /**
   * POST /api/auth/logout
   * 成功：回 true，並清除 localStorage 的 token
   * 失敗：回 false，讓 caller 顯示錯誤訊息（但不清除 token，因為可能是網路問題導致 logout 失敗）
   */
  logout(): Observable<boolean> {
    return this.http.post<ApiEnvelope<string>>(this.logoutEndpoint, {}).pipe(
      map((res) => Boolean(res?.status)),
      catchError(() => of(false)),
      tap(() => this.frontendAccess.clear()),
    );
  }

  private isCaptchaDisabledResponse(err: HttpErrorResponse): boolean {
    const message = typeof err?.error?.message === 'string' ? err.error.message : '';
    return message.includes('驗證碼功能未啟用');
  }
}
