import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';

import { ApiEndpoints, buildApiUrl } from '../../shared/config/api.config';

type ApiEnvelope<T> = {
  code?: number;
  status: boolean;
  message: string;
  data?: T;
  timestamp: number;
};

export type SelectionItem = { key: string; value: string };

export type DepartmentItem = {
  id: string;
  name: string;
  status?: string;
  comment?: string | null;
  createdAt?: string | null;
  createdBy?: string | null;
  updatedAt?: string | null;
  updatedBy?: string | null;
};

export type DepartmentUpsert = {
  name: string;
  parentId?: string;
  comment?: string;
};

export type Page<T> = {
  content: T[];
  empty: boolean;
  first: boolean;
  last: boolean;
  number: number;
  numberOfElements: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type UserItem = {
  id: string;
  name: string;
  account: string;

  lastLoginAt: string | null;
  failedLoginCount: number;
  lastFailedLoginAt: string | null;

  status: string;
  currentRoleId: string;
  comment: string | null;

  roleName: string;
  deptNameList: string[];

  // detail 可能會有
  roleId?: string;
  deptIds?: string[];

  createdAt?: string | null;
};

export type UsersListQuery = {
  page: number;
  size: number;
  sortBy: string;
  direction: 'ASC' | 'DESC';
  /** 後端模糊比對；空值不送出 */
  name?: string;
  /** 後端模糊比對；空值不送出 */
  account?: string;
  /** 後端完全比對（active／locked／disabled）；空值不送出 */
  status?: string | null;
};

export type DepartmentsListQuery = UsersListQuery;

export type CreateUserBody = {
  name: string;
  account: string;
  password: string;
  comment?: string | null;
  roleId: string;
  deptIds: string[];
};

export type UpdateUserBody = {
  name: string;
  status: string;
  /** 新密碼；不送代表不變更 */
  password?: string;
  roleId: string;
  deptIds: string[];
  comment?: string | null;
};

@Injectable({ providedIn: 'root' })
export class UsersApiService {
  private readonly http = inject(HttpClient);

  private readonly listUrl = buildApiUrl(ApiEndpoints.users.list());
  private readonly createUrl = buildApiUrl(ApiEndpoints.users.create());
  private readonly deptListUrl = buildApiUrl(ApiEndpoints.depts.list());

  private byIdUrl(id: string) {
    return buildApiUrl(ApiEndpoints.users.get(id));
  }

  list(
    query: UsersListQuery,
  ): Observable<{ ok: boolean; message: string; page: Page<UserItem> | null }> {
    let params = new HttpParams()
      .set('page', String(query.page))
      .set('size', String(query.size))
      .set('sortBy', query.sortBy)
      .set('direction', query.direction);
    for (const key of ['name', 'account', 'status'] as const) {
      const value = query[key]?.trim();
      if (value) params = params.set(key, value);
    }

    return this.http.get<ApiEnvelope<Page<UserItem>>>(this.listUrl, { params }).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: res?.message ?? '',
        page: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), page: null })),
    );
  }

  getById(id: string): Observable<{ ok: boolean; message: string; data: UserItem | null }> {
    return this.http.get<ApiEnvelope<UserItem>>(this.byIdUrl(id)).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  create(
    body: CreateUserBody,
  ): Observable<{ ok: boolean; message: string; data: UserItem | null }> {
    return this.http.post<ApiEnvelope<UserItem>>(this.createUrl, body).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  update(
    id: string,
    body: UpdateUserBody,
  ): Observable<{ ok: boolean; message: string; data: UserItem | null }> {
    return this.http.put<ApiEnvelope<UserItem>>(this.byIdUrl(id), body).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  remove(id: string): Observable<{ ok: boolean; message: string }> {
    return this.http.delete<ApiEnvelope<unknown>>(this.byIdUrl(id)).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err) })),
    );
  }

  roleSelections(): Observable<{ ok: boolean; message: string; items: SelectionItem[] }> {
    const url = buildApiUrl(ApiEndpoints.roles.selections());
    return this.http.get<ApiEnvelope<unknown>>(url).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        items: res?.status ? this.normalizeSelectionItems(res.data) : [],
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), items: [] })),
    );
  }

  deptSelections(): Observable<{ ok: boolean; message: string; items: SelectionItem[] }> {
    const url = buildApiUrl(ApiEndpoints.depts.selections());
    return this.http.get<ApiEnvelope<unknown>>(url).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        items: res?.status ? this.normalizeSelectionItems(res.data) : [],
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), items: [] })),
    );
  }

  listDepartments(
    query: DepartmentsListQuery,
  ): Observable<{ ok: boolean; message: string; page: Page<DepartmentItem> | null }> {
    const params = new HttpParams()
      .set('page', String(query.page))
      .set('size', String(query.size))
      .set('sortBy', query.sortBy)
      .set('direction', query.direction);

    return this.http.get<ApiEnvelope<Page<DepartmentItem>>>(this.deptListUrl, { params }).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        page: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), page: null })),
    );
  }

  getDepartmentById(
    id: string,
  ): Observable<{ ok: boolean; message: string; data: DepartmentItem | null }> {
    return this.http.get<ApiEnvelope<DepartmentItem>>(buildApiUrl(ApiEndpoints.depts.get(id))).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  createDepartment(
    body: DepartmentUpsert,
  ): Observable<{ ok: boolean; message: string; data: DepartmentItem | null }> {
    return this.http
      .post<ApiEnvelope<DepartmentItem>>(buildApiUrl(ApiEndpoints.depts.create()), body)
      .pipe(
        map((res) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
          data: res?.status && res.data ? res.data : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  updateDepartment(
    id: string,
    body: DepartmentUpsert,
  ): Observable<{ ok: boolean; message: string; data: DepartmentItem | null }> {
    return this.http
      .put<ApiEnvelope<DepartmentItem>>(buildApiUrl(ApiEndpoints.depts.update(id)), body)
      .pipe(
        map((res) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
          data: res?.status && res.data ? res.data : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  deleteDepartment(id: string): Observable<{ ok: boolean; message: string }> {
    return this.http.delete<ApiEnvelope<unknown>>(buildApiUrl(ApiEndpoints.depts.remove(id))).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err) })),
    );
  }

  private normalizeSelectionItems(data: unknown): SelectionItem[] {
    const rows = this.pickSelectionRows(data);
    return rows
      .map((row) => this.toSelectionItem(row))
      .filter((x): x is SelectionItem => Boolean(x));
  }

  private pickSelectionRows(data: unknown): unknown[] {
    if (Array.isArray(data)) return data;
    if (!data || typeof data !== 'object') return [];

    const bag = data as Record<string, unknown>;
    const candidate =
      (Array.isArray(bag['items']) && bag['items']) ||
      (Array.isArray(bag['content']) && bag['content']) ||
      (Array.isArray(bag['list']) && bag['list']) ||
      (Array.isArray(bag['rows']) && bag['rows']) ||
      [];

    return candidate;
  }

  private toSelectionItem(row: unknown): SelectionItem | null {
    if (!row || typeof row !== 'object') return null;
    const o = row as Record<string, unknown>;

    const key = this.firstNonEmptyString(
      o['key'],
      o['id'],
      o['code'],
      o['value'],
      o['deptId'],
      o['roleId'],
    );
    const value = this.firstNonEmptyString(
      o['value'],
      o['name'],
      o['label'],
      o['title'],
      o['deptName'],
      o['roleName'],
      o['key'],
      o['id'],
    );

    if (!key || !value) return null;
    return { key, value };
  }

  private firstNonEmptyString(...values: unknown[]): string {
    for (const value of values) {
      const text = String(value ?? '').trim();
      if (text) return text;
    }
    return '';
  }

  // -----------------------
  // error message extractor
  // -----------------------
  private extractErrorMessage(err: unknown): string {
    const httpErr = err as HttpErrorResponse;

    console.error('[UsersApiService] HTTP error', {
      url: httpErr?.url,
      status: httpErr?.status,
      statusText: httpErr?.statusText,
      error: httpErr?.error,
      message: httpErr?.message,
    });

    const e = httpErr?.error;

    if (e && typeof e === 'object') {
      const code = (e as any).code;
      const msg = (e as any).message;
      const detail = (e as any).detail ?? (e as any).errors ?? (e as any).data ?? null;

      if (msg) {
        const base = code ? `${msg} (code: ${code})` : String(msg);
        return detail ? `${base} | detail: ${JSON.stringify(detail)}` : base;
      }
      return `HTTP ${httpErr.status} | ${JSON.stringify(e)}`;
    }

    if (typeof e === 'string' && e.trim()) {
      return `HTTP ${httpErr.status} | ${e}`;
    }

    if (httpErr?.status) return `HTTP ${httpErr.status} ${httpErr.statusText || ''}`.trim();
    return 'REQUEST_FAILED';
  }

  private decorateMessage<T>(res: ApiEnvelope<T>): string {
    const code = res?.code;
    const msg = res?.message ?? '';
    return code ? `${msg} (code: ${code})` : msg;
  }
}
