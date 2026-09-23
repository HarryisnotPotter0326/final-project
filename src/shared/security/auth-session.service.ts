// src/shared/security/auth-session.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';

import { ApiEndpoints, buildApiUrl } from '../config/api.config';

type RefreshEnvelope = {
  code?: number;
  status: boolean;
  message: string;
  data?: {
    userId: string;
    accessToken: string;
    refreshToken?: string;
  };
  timestamp: number;
};

@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  private readonly accessTokenKey = 'access-token';
  private readonly refreshTokenKey = 'refresh-token';
  private readonly storageModeKey = 'auth-storage-mode';
  private readonly userNameKey = 'auth-user-name';
  private refreshInFlight$?: Observable<string | null>;
  private readonly sessionChangesSubject = new Subject<void>();

  readonly sessionChanges$ = this.sessionChangesSubject.asObservable();
  private getStorage(): Storage {
    const mode = localStorage.getItem(this.storageModeKey);

    if (mode === 'local') return localStorage;
    if (mode === 'session') return sessionStorage;

    // 相容舊資料：如果 localStorage 還有 token，就先沿用 localStorage
    if (localStorage.getItem(this.accessTokenKey) || localStorage.getItem(this.refreshTokenKey)) {
      return localStorage;
    }

    return sessionStorage;
  }
  private readonly refreshEndpoint = buildApiUrl(ApiEndpoints.auth.refresh());

  constructor(private readonly http: HttpClient) {}

  getAccessToken(): string | null {
    return this.getStorage().getItem(this.accessTokenKey);
  }

  getRefreshToken(): string | null {
    return this.getStorage().getItem(this.refreshTokenKey);
  }

  hasRefreshToken(): boolean {
    return Boolean(this.getRefreshToken());
  }

  setTokens(accessToken: string, refreshToken?: string): void {
    const storage = this.getStorage();

    storage.setItem(this.accessTokenKey, accessToken);

    if (refreshToken) {
      storage.setItem(this.refreshTokenKey, refreshToken);
    }

    this.sessionChangesSubject.next();
  }

  setUserName(name: string | null | undefined): void {
    const value = String(name ?? '').trim();
    if (value) {
      localStorage.setItem(this.userNameKey, value);
      return;
    }

    localStorage.removeItem(this.userNameKey);
  }

  getUserName(): string | null {
    const value = localStorage.getItem(this.userNameKey);
    return value?.trim() ? value.trim() : null;
  }

  setStorageMode(rememberMe: boolean): void {
    localStorage.removeItem(this.accessTokenKey);
    localStorage.removeItem(this.refreshTokenKey);
    sessionStorage.removeItem(this.accessTokenKey);
    sessionStorage.removeItem(this.refreshTokenKey);

    localStorage.setItem(this.storageModeKey, rememberMe ? 'local' : 'session');
    this.sessionChangesSubject.next();
  }

  clearTokens(): void {
    localStorage.removeItem(this.accessTokenKey);
    localStorage.removeItem(this.refreshTokenKey);
    localStorage.removeItem(this.userNameKey);
    sessionStorage.removeItem(this.accessTokenKey);
    sessionStorage.removeItem(this.refreshTokenKey);
    localStorage.removeItem(this.storageModeKey);
    this.sessionChangesSubject.next();
  }

  logoutAndRedirect(): void {
    this.clearTokens();
    window.location.assign(`${window.location.origin}/login`);
  }

  /**
   * 回傳「目前仍有效」的 access token；不存在或已過期都回 null。
   * 不在這裡主動刷新，交給 guard / interceptor 決定時機。
   */
  ensureValidAccessToken(): Observable<string | null> {
    const token = this.getAccessToken();
    if (!token) return of(null);
    if (this.isTokenExpired(token)) return of(null);
    return of(token);
  }

  /**
   * POST /api/auth/refresh
   * - 成功：回新的 access token，並更新 localStorage
   * - 失敗（例如 refresh token 無效或過期）：回 null，讓 caller 知道需要導向登入頁
   */
  refreshAccessToken(): Observable<string | null> {
    if (this.refreshInFlight$) return this.refreshInFlight$;

    this.refreshInFlight$ = this.http.post<RefreshEnvelope>(this.refreshEndpoint, {}).pipe(
      tap((res) => {
        const token = res?.status ? (res?.data?.accessToken ?? null) : null;
        if (token) {
          const rotatedRefreshToken = res?.data?.refreshToken;
          this.setTokens(token, rotatedRefreshToken ?? this.getRefreshToken() ?? undefined);
        } else {
          this.redirectToLogin();
        }
      }),
      map((res) => (res?.status ? (res?.data?.accessToken ?? null) : null)),
      catchError(() => {
        this.redirectToLogin();
        return of(null);
      }),
      finalize(() => {
        this.refreshInFlight$ = undefined;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

    return this.refreshInFlight$;
  }

  redirectToLogin(): void {
    this.clearTokens();
    window.location.assign(`${window.location.origin}/login`);
  }

  // 以下是一些 helper function，讓 caller 可以檢查 token 是否過期
  private isTokenExpired(token: string): boolean {
    const payload = this.decodeJwtPayload(token);
    if (!payload?.exp) return true;
    const skewMs = 30_000;
    const expiry = payload.exp * 1000;
    return Date.now() >= expiry - skewMs;
  }

  private decodeJwtPayload(token: string): { exp?: number } | null {
    const parts = token.split('.');
    if (parts.length < 2) return null;

    try {
      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = atob(normalized);
      return JSON.parse(payload) as { exp?: number };
    } catch {
      return null;
    }
  }
}
