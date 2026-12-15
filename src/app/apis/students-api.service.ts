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

export type StudentsListQuery = {
  page: number;
  size: number;
  sortBy: string;
  direction: Direction;
  /** 篩選條件由後端查詢全部資料，不在前端只過濾目前頁面（DEF-06） */
  name?: string;
  gradeId?: string | null;
  schoolId?: string | null;
};

export type StudentAddress = {
  city?: string;
  district?: string;
  detail?: string;
};

export type StudentContactPerson = {
  name?: string;
  relationship?: string;
  phoneNumber?: string;
};

export type StudentItem = {
  id: string;
  name: string;
  birthDate?: string;
  schoolId?: string;
  gradeId?: string;
  tuitionFeeVersionId?: string | null;
  registerDate?: string | null;
  remainingClasses?: number | null;
  otherFee?: number | null;
  phoneNumber?: string;
  address?: StudentAddress;
  contactPersonInfos?: StudentContactPerson[];
  comment?: string;
};

export type GradeItem = {
  id: string;
  name: string;
  comment?: string | null;
};

export type SchoolItem = {
  id: string;
  name: string;
  address?: string | null;
  comment?: string | null;
};

export type SchoolUpsert = {
  name: string;
  address?: string;
  comment?: string;
};

export type StudentUpsert = {
  name: string;
  birthDate?: string;
  schoolId?: string;
  gradeId?: string;
  tuitionFeeVersionId?: string | null;
  phoneNumber?: string;
  address?: StudentAddress;
  contactPersonInfos?: StudentContactPerson[];
  comment?: string;
};

export type SelectionItem = {
  key: string; // id
  value: string; // 顯示文字
};

export type TuitionFeeVersionItem = {
  id: string;
  name: string;
  effectiveDate?: string | null;
  comment?: string | null;
};

@Injectable({ providedIn: 'root' })
export class StudentsApiService {
  private readonly http = inject(HttpClient);

  private readonly studentsListUrl = buildApiUrl(ApiEndpoints.students.list());

  private readonly gradesListUrl = buildApiUrl(ApiEndpoints.grades.list());
  private readonly schoolsListUrl = buildApiUrl(ApiEndpoints.schools.list());

  private readonly gradeSelectionsUrl = buildApiUrl(ApiEndpoints.grades.selections());
  private readonly schoolSelectionsUrl = buildApiUrl(ApiEndpoints.schools.selections());
  private readonly tuitionFeeVersionsUrl = buildApiUrl(ApiEndpoints.tuitionFeeVersions.list());

  private gradeByIdUrl(id: string) {
    return buildApiUrl(ApiEndpoints.grades.get(id));
  }

  private schoolByIdUrl(id: string) {
    return buildApiUrl(ApiEndpoints.schools.get(id));
  }

  list(
    query: StudentsListQuery,
  ): Observable<{ ok: boolean; message: string; page: Page<StudentItem> | null }> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 0))
      .set('size', String(query.size ?? 10))
      .set('sortBy', query.sortBy ?? 'createdAt')
      .set('direction', query.direction ?? 'ASC');
    if (query.name?.trim()) params = params.set('name', query.name.trim());
    if (query.gradeId) params = params.set('gradeId', query.gradeId);
    if (query.schoolId) params = params.set('schoolId', query.schoolId);

    return this.http.get<ApiEnvelope<Page<StudentItem>>>(this.studentsListUrl, { params }).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        page: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), page: null })),
    );
  }
  getStudent(id: string) {
    return this.http.get<ApiEnvelope<StudentItem>>(buildApiUrl(ApiEndpoints.students.get(id))).pipe(
      map((res) => ({
        ok: !!res?.status,
        message: this.decorateMessage(res),
        data: res?.status ? (res.data ?? null) : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  createStudent(body: StudentUpsert) {
    return this.http
      .post<ApiEnvelope<StudentItem>>(buildApiUrl(ApiEndpoints.students.create()), body)
      .pipe(
        map((res) => ({
          ok: !!res?.status,
          message: this.decorateMessage(res),
          data: res?.status ? (res.data ?? null) : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  updateStudent(id: string, body: StudentUpsert) {
    return this.http
      .put<ApiEnvelope<StudentItem>>(buildApiUrl(ApiEndpoints.students.update(id)), body)
      .pipe(
        map((res) => ({
          ok: !!res?.status,
          message: this.decorateMessage(res),
          data: res?.status ? (res.data ?? null) : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  deleteStudent(id: string) {
    return this.http
      .delete<ApiEnvelope<string>>(buildApiUrl(ApiEndpoints.students.remove(id)))
      .pipe(
        map((res) => ({ ok: !!res?.status, message: this.decorateMessage(res) })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err) })),
      );
  }

  gradeSelections(): Observable<{ ok: boolean; message: string; data: SelectionItem[] }> {
    return this.http.get<ApiEnvelope<SelectionItem[]>>(this.gradeSelectionsUrl).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && Array.isArray(res.data) ? res.data : [],
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: [] })),
    );
  }

  schoolSelections(): Observable<{ ok: boolean; message: string; data: SelectionItem[] }> {
    return this.http.get<ApiEnvelope<SelectionItem[]>>(this.schoolSelectionsUrl).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && Array.isArray(res.data) ? res.data : [],
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: [] })),
    );
  }

  listTuitionFeeVersions(): Observable<{
    ok: boolean;
    message: string;
    data: TuitionFeeVersionItem[];
  }> {
    const params = new HttpParams()
      .set('page', '0')
      .set('size', '200')
      .set('sortBy', 'effectiveDate')
      .set('direction', 'DESC');

    return this.http
      .get<ApiEnvelope<Page<TuitionFeeVersionItem>>>(this.tuitionFeeVersionsUrl, { params })
      .pipe(
        map((res) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
          data: res?.status && res.data ? (res.data.content ?? []) : [],
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: [] })),
      );
  }

  /** 用於下拉選單（年級） */
  listGrades(paramsIn?: Partial<StudentsListQuery>): Observable<{
    ok: boolean;
    message: string;
    page: Page<GradeItem> | null;
  }> {
    const params = new HttpParams()
      .set('page', String(paramsIn?.page ?? 0))
      .set('size', String(paramsIn?.size ?? 200))
      .set('sortBy', String(paramsIn?.sortBy ?? 'createdAt'))
      .set('direction', String(paramsIn?.direction ?? 'ASC'));

    return this.http.get<ApiEnvelope<Page<GradeItem>>>(this.gradesListUrl, { params }).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        page: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), page: null })),
    );
  }
  // endpoints 你也要補：ApiEndpoints.grades.selections / schools.selections
  listGradeSelections(): Observable<{
    ok: boolean;
    message: string;
    data: SelectionItem[] | null;
  }> {
    return this.http
      .get<ApiEnvelope<SelectionItem[]>>(buildApiUrl(ApiEndpoints.grades.selections()))
      .pipe(
        map((res) => ({
          ok: !!res?.status,
          message: this.decorateMessage(res),
          data: res?.status ? (res.data ?? []) : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  listSchoolSelections(): Observable<{
    ok: boolean;
    message: string;
    data: SelectionItem[] | null;
  }> {
    return this.http
      .get<ApiEnvelope<SelectionItem[]>>(buildApiUrl(ApiEndpoints.schools.selections()))
      .pipe(
        map((res) => ({
          ok: !!res?.status,
          message: this.decorateMessage(res),
          data: res?.status ? (res.data ?? []) : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  /** 用於下拉選單（學校） */
  listSchools(paramsIn?: Partial<StudentsListQuery>): Observable<{
    ok: boolean;
    message: string;
    page: Page<SchoolItem> | null;
  }> {
    const params = new HttpParams()
      .set('page', String(paramsIn?.page ?? 0))
      .set('size', String(paramsIn?.size ?? 200))
      .set('sortBy', String(paramsIn?.sortBy ?? 'createdAt'))
      .set('direction', String(paramsIn?.direction ?? 'ASC'));

    return this.http.get<ApiEnvelope<Page<SchoolItem>>>(this.schoolsListUrl, { params }).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        page: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), page: null })),
    );
  }

  /** 用於列表顯示（把 id 轉名稱） */
  getGradeById(id: string): Observable<{ ok: boolean; message: string; data: GradeItem | null }> {
    return this.http.get<ApiEnvelope<GradeItem>>(this.gradeByIdUrl(id)).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  /** 用於列表顯示（把 id 轉名稱） */
  getSchoolById(id: string): Observable<{ ok: boolean; message: string; data: SchoolItem | null }> {
    return this.http.get<ApiEnvelope<SchoolItem>>(this.schoolByIdUrl(id)).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
    );
  }

  createSchool(body: SchoolUpsert) {
    return this.http
      .post<ApiEnvelope<SchoolItem>>(buildApiUrl(ApiEndpoints.schools.create()), body)
      .pipe(
        map((res) => ({
          ok: !!res?.status,
          message: this.decorateMessage(res),
          data: res?.status ? (res.data ?? null) : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  updateSchool(id: string, body: SchoolUpsert) {
    return this.http
      .put<ApiEnvelope<SchoolItem>>(buildApiUrl(ApiEndpoints.schools.update(id)), body)
      .pipe(
        map((res) => ({
          ok: !!res?.status,
          message: this.decorateMessage(res),
          data: res?.status ? (res.data ?? null) : null,
        })),
        catchError((err) => of({ ok: false, message: this.extractErrorMessage(err), data: null })),
      );
  }

  deleteSchool(id: string) {
    return this.http.delete<ApiEnvelope<string>>(buildApiUrl(ApiEndpoints.schools.remove(id))).pipe(
      map((res) => ({ ok: !!res?.status, message: this.decorateMessage(res) })),
      catchError((err) => of({ ok: false, message: this.extractErrorMessage(err) })),
    );
  }

  // -----------------------
  // error message extractor
  // -----------------------
  private extractErrorMessage(err: unknown): string {
    const httpErr = err as HttpErrorResponse;

    console.error('[StudentsApiService] HTTP error', {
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
