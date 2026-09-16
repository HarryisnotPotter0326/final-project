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

export type SubjectItem = {
  id: string;
  name: string;
  comment?: string | null;
};

export type SubjectListQuery = {
  page: number;
  size: number;
  sortBy: string;
  direction: Direction;
  name?: string | null;
  comment?: string | null;
};

export type SubjectUpsert = {
  name: string;
  comment?: string;
};

@Injectable({ providedIn: 'root' })
export class SubjectsApiService {
  private readonly http = inject(HttpClient);

  private readonly subjectsListUrl = buildApiUrl(ApiEndpoints.subjects.list());

  private subjectByIdUrl(id: string): string {
    return buildApiUrl(ApiEndpoints.subjects.get(id));
  }

  listSubjects(
    query: SubjectListQuery,
  ): Observable<{ ok: boolean; message: string; page: Page<SubjectItem> | null }> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 0))
      .set('size', String(query.size ?? 10))
      .set('sortBy', query.sortBy ?? 'name')
      .set('direction', query.direction ?? 'ASC');

    if (query.name) params = params.set('name', query.name);
    if (query.comment) params = params.set('comment', query.comment);

    return this.http.get<ApiEnvelope<Page<SubjectItem>>>(this.subjectsListUrl, { params }).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        page: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), page: null })),
    );
  }

  getSubject(id: string): Observable<{ ok: boolean; message: string; data: SubjectItem | null }> {
    return this.http.get<ApiEnvelope<SubjectItem>>(this.subjectByIdUrl(id)).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  createSubject(
    body: SubjectUpsert,
  ): Observable<{ ok: boolean; message: string; data: SubjectItem | null }> {
    return this.http
      .post<ApiEnvelope<SubjectItem>>(buildApiUrl(ApiEndpoints.subjects.create()), body)
      .pipe(
        map((res) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
          data: res?.status && res.data ? res.data : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  updateSubject(
    id: string,
    body: SubjectUpsert,
  ): Observable<{ ok: boolean; message: string; data: SubjectItem | null }> {
    return this.http.put<ApiEnvelope<SubjectItem>>(this.subjectByIdUrl(id), body).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  deleteSubject(id: string): Observable<{ ok: boolean; message: string }> {
    return this.http.delete<ApiEnvelope<void>>(this.subjectByIdUrl(id)).pipe(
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
