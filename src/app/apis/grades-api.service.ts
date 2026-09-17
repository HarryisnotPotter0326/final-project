import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';

import { ApiEndpoints, buildApiUrl } from '../../shared/config/api.config';

export type Direction = 'ASC' | 'DESC';

type ApiEnvelope<T> = {
  code?: number;
  status: boolean;
  message: string;
  data?: T;
  timestamp: number;
};

export type PageSort = {
  empty: boolean;
  sorted: boolean;
  unsorted: boolean;
};

export type Pageable = {
  offset: number;
  pageNumber: number;
  pageSize: number;
  paged: boolean;
  unpaged: boolean;
  sort: PageSort;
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
  pageable?: Pageable;
  sort?: PageSort;
};

export type GradeItem = {
  id: string;
  name: string;
  order: number;
  comment?: string | null;
};

export type GradeListQuery = {
  page: number;
  size: number;
  sortBy: string;
  direction: Direction;
  name?: string | null;
  comment?: string | null;
};

export type GradeUpsert = {
  name: string;
  order: number;
  comment?: string;
};

@Injectable({ providedIn: 'root' })
export class GradesApiService {
  private readonly http = inject(HttpClient);

  private readonly gradesListUrl = buildApiUrl(ApiEndpoints.grades.list());

  private gradeByIdUrl(id: string): string {
    return buildApiUrl(ApiEndpoints.grades.get(id));
  }

  listGrades(
    query: GradeListQuery,
  ): Observable<{ ok: boolean; message: string; page: Page<GradeItem> | null }> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 0))
      .set('size', String(query.size ?? 10))
      .set('sortBy', query.sortBy ?? 'name')
      .set('direction', query.direction ?? 'ASC');

    if (query.name) params = params.set('name', query.name);
    if (query.comment) params = params.set('comment', query.comment);

    return this.http.get<ApiEnvelope<Page<GradeItem>>>(this.gradesListUrl, { params }).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        page: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), page: null })),
    );
  }

  getGrade(id: string): Observable<{ ok: boolean; message: string; data: GradeItem | null }> {
    return this.http.get<ApiEnvelope<GradeItem>>(this.gradeByIdUrl(id)).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  createGrade(
    body: GradeUpsert,
  ): Observable<{ ok: boolean; message: string; data: GradeItem | null }> {
    return this.http
      .post<ApiEnvelope<GradeItem>>(buildApiUrl(ApiEndpoints.grades.create()), body)
      .pipe(
        map((res) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
          data: res?.status && res.data ? res.data : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  updateGrade(
    id: string,
    body: GradeUpsert,
  ): Observable<{ ok: boolean; message: string; data: GradeItem | null }> {
    return this.http.put<ApiEnvelope<GradeItem>>(this.gradeByIdUrl(id), body).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  deleteGrade(id: string): Observable<{ ok: boolean; message: string }> {
    return this.http.delete<ApiEnvelope<void>>(this.gradeByIdUrl(id)).pipe(
      map((res) => ({ ok: Boolean(res?.status), message: this.decorateMessage(res) })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err) })),
    );
  }

  private extractErrorMessage(err: unknown): string {
    const httpErr = err as HttpErrorResponse;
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
