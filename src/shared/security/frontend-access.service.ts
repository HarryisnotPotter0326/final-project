import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';

import { ApiEndpoints, buildApiUrl } from '../config/api.config';
import { AuthSessionService } from './auth-session.service';

type ApiEnvelope<T> = {
  code?: number;
  status: boolean;
  message: string;
  data?: T;
  timestamp: number;
};

export type FrontendAccessContext = {
  userId?: string | null;
  roleId?: string | null;
  roleName?: string | null;
  deptId?: string | null;
  deptName?: string | null;
  deptLevel?: number | null;
};

export type FrontendAccessConfig = {
  menus?: Record<string, boolean>;
  pages?: Record<
    string,
    {
      visible?: boolean;
      dashboard?: {
        variant?: 'HEADQUARTERS' | 'DEPT' | string;
      };
      actions?: Record<string, boolean>;
      sections?: Record<string, boolean>;
      fields?: Record<string, boolean>;
    }
  >;
};

export type FrontendAccess = {
  ruleId?: string | null;
  deptId?: string | null;
  roleId?: string | null;
  context?: FrontendAccessContext | null;
  config?: FrontendAccessConfig | null;
};

@Injectable({ providedIn: 'root' })
export class FrontendAccessService {
  private readonly http = inject(HttpClient);
  private readonly authSession = inject(AuthSessionService);
  private readonly endpoint = buildApiUrl(ApiEndpoints.frontendRouteAccess.resolve());
  private load$?: Observable<FrontendAccess | null>;
  private loadedForAccessToken: string | null = null;

  private readonly accessState = signal<FrontendAccess | null>(null);

  readonly access = this.accessState.asReadonly();
  /** 登入帳號之角色名稱（/api/frontend-route-access 之 context.roleName）；尚未載入時為空字串 */
  readonly roleName = computed(() => this.accessState()?.context?.roleName?.trim() ?? '');
  readonly dashboardVariant = computed(() => {
    const access = this.accessState();
    const variant = access?.config?.pages?.['home']?.dashboard?.variant;
    if (variant === 'HEADQUARTERS' || variant === 'DEPT') return variant;

    const context = access?.context;
    return context?.deptLevel === 1 || context?.deptName?.trim() === '總部'
      ? 'HEADQUARTERS'
      : 'DEPT';
  });
  readonly isHeadquarters = computed(() => this.dashboardVariant() === 'HEADQUARTERS');

  constructor() {
    this.authSession.sessionChanges$.subscribe(() => this.clear());
  }

  load(): Observable<FrontendAccess | null> {
    const accessToken = this.authSession.getAccessToken();
    if (this.load$ && this.loadedForAccessToken !== accessToken) {
      this.clear();
    }

    if (!this.load$) {
      this.loadedForAccessToken = accessToken;
      this.load$ = this.http.get<ApiEnvelope<FrontendAccess>>(this.endpoint).pipe(
        map((res) => (res?.status ? (res.data ?? null) : null)),
        tap((access) => {
          if (this.authSession.getAccessToken() === accessToken) {
            this.accessState.set(access);
          }
        }),
        catchError(() => {
          if (this.authSession.getAccessToken() === accessToken) {
            this.accessState.set(null);
          }
          return of(null);
        }),
        shareReplay({ bufferSize: 1, refCount: true }),
      );
    }

    return this.load$;
  }

  canShowMenu(key: string): boolean {
    const menus = this.accessState()?.config?.menus;
    if (!menus) return true;
    return menus[key] !== false;
  }

  clear(): void {
    this.load$ = undefined;
    this.loadedForAccessToken = null;
    this.accessState.set(null);
  }
}
