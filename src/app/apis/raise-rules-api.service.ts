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

export type RaiseRuleItem = {
  id: string;
  teacherId?: string | null;
  teacherName?: string | null;
  studentId?: string | null;
  studentName?: string | null;
  formal?: string | null;
  teacherLevelId?: string | null;
  teacherLevelName?: string | null;
  subjectId?: string | null;
  subjectName?: string | null;
  amount?: number | string | null;
};

export type RaiseRuleListQuery = {
  page: number;
  size: number;
  sortBy: string;
  direction: Direction;
  teacherId?: string | null;
  studentId?: string | null;
  formal?: string | null;
  teacherLevelId?: string | null;
  subjectId?: string | null;
};

export type RaiseRuleUpsert = {
  teacherId?: string | null;
  studentId?: string | null;
  formal?: string | null;
  teacherLevelId?: string | null;
  subjectId?: string | null;
  amount: number;
};

export type SelectionItem = {
  key: string;
  value: string;
};

@Injectable({ providedIn: 'root' })
export class RaiseRulesApiService {
  private readonly http = inject(HttpClient);
  private readonly raiseRulesListUrl = buildApiUrl(ApiEndpoints.raiseRules.list());

  private raiseRuleByIdUrl(id: string): string {
    return buildApiUrl(ApiEndpoints.raiseRules.get(id));
  }

  getTeacherSelections(): Observable<{ ok: boolean; message: string; data: SelectionItem[] }> {
    return this.getSelections(ApiEndpoints.teachers.selections());
  }

  getStudentSelections(): Observable<{ ok: boolean; message: string; data: SelectionItem[] }> {
    return this.getSelections(ApiEndpoints.students.selections());
  }

  getTeacherLevelSelections(): Observable<{ ok: boolean; message: string; data: SelectionItem[] }> {
    return this.getSelections(ApiEndpoints.teacherLevels.selections());
  }

  getSubjectSelections(): Observable<{ ok: boolean; message: string; data: SelectionItem[] }> {
    return this.getSelections(ApiEndpoints.subjects.selections());
  }

  list(
    query: RaiseRuleListQuery,
  ): Observable<{ ok: boolean; message: string; page: Page<RaiseRuleItem> | null }> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 0))
      .set('size', String(query.size ?? 10))
      .set('sortBy', query.sortBy ?? 'createdAt')
      .set('direction', query.direction ?? 'ASC');

    if (query.teacherId) {
      params = params.set('teacherId', query.teacherId);
    }

    if (query.studentId) {
      params = params.set('studentId', query.studentId);
    }

    if (query.formal) {
      params = params.set('formal', query.formal);
    }

    if (query.teacherLevelId) {
      params = params.set('teacherLevelId', query.teacherLevelId);
    }

    if (query.subjectId) {
      params = params.set('subjectId', query.subjectId);
    }

    return this.http.get<ApiEnvelope<Page<RaiseRuleItem>>>(this.raiseRulesListUrl, { params }).pipe(
      map((res: ApiEnvelope<Page<RaiseRuleItem>>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        page: res?.status && res.data ? res.data : null,
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), page: null }),
      ),
    );
  }

  getRaiseRule(
    id: string,
  ): Observable<{ ok: boolean; message: string; data: RaiseRuleItem | null }> {
    return this.http.get<ApiEnvelope<RaiseRuleItem>>(this.raiseRuleByIdUrl(id)).pipe(
      map((res: ApiEnvelope<RaiseRuleItem>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), data: null }),
      ),
    );
  }

  createRaiseRule(
    body: RaiseRuleUpsert,
  ): Observable<{ ok: boolean; message: string; data: RaiseRuleItem | null }> {
    return this.http
      .post<ApiEnvelope<RaiseRuleItem>>(buildApiUrl(ApiEndpoints.raiseRules.create()), body)
      .pipe(
        map((res: ApiEnvelope<RaiseRuleItem>) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
          data: res?.status && res.data ? res.data : null,
        })),
        catchError((err: unknown) =>
          of({ ok: false, message: this.extractErrorMessage(err), data: null }),
        ),
      );
  }

  updateRaiseRule(
    id: string,
    body: RaiseRuleUpsert,
  ): Observable<{ ok: boolean; message: string; data: RaiseRuleItem | null }> {
    return this.http.put<ApiEnvelope<RaiseRuleItem>>(this.raiseRuleByIdUrl(id), body).pipe(
      map((res: ApiEnvelope<RaiseRuleItem>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), data: null }),
      ),
    );
  }

  deleteRaiseRule(id: string): Observable<{ ok: boolean; message: string; data: string | null }> {
    return this.http.delete<ApiEnvelope<string>>(this.raiseRuleByIdUrl(id)).pipe(
      map((res: ApiEnvelope<string>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status ? (res.data ?? null) : null,
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), data: null }),
      ),
    );
  }

  private getSelections(
    path: string,
  ): Observable<{ ok: boolean; message: string; data: SelectionItem[] }> {
    return this.http.get<ApiEnvelope<SelectionItem[]>>(buildApiUrl(path)).pipe(
      map((res: ApiEnvelope<SelectionItem[]>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && Array.isArray(res.data) ? res.data : [],
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), data: [] }),
      ),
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
