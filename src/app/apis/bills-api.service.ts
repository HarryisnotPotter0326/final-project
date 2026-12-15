import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';

import { ApiEndpoints, buildApiUrl } from '../../shared/config/api.config';

export type Direction = 'ASC' | 'DESC';
export type NumbersOfWeekValueMap = Record<string, string>;

export type TeacherLevelSelection = {
  key: string;
  value: string;
};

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

export type BillHistorySummary = {
  id: string;
  version: number;
  createdAt: string;
  totalFee: number;
  comment?: string;
};

export type DepartmentNotification = {
  id: string;
  billId: string;
  studentId: string;
  deptId: string;
  sentAt: string;
  sentBy: string;
  sentByName: string;
  status: string;
  content: string;
};

export type BillHistoryDetail = {
  id: string;
  version: number;
  studentId: string;
  studentName?: string;
  studentGradeId?: string;
  studentGradeName?: string;
  proxyPayment?: number;
  depositPaid?: number;
  addtionalTakeOff?: number;
  totalFee?: number;
  totalNumberOfClasses?: number;
  comment?: string;
  createdAt?: string;
  billItems?: Array<{
    id?: string;
    subjectId?: string;
    subjectName?: string;
    teachingMethodId?: string;
    teachingMethodName?: string;
    numbersOfWeekId?: string;
    teacherLevel?: TeacherLevelMap;
    numberOfClasses?: number;
    tuitionFee?: number;
    supplementFee?: number;
  }>;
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

export type SelectionItem = {
  key: string;
  value: string;
};

export type TeacherLevelMap = Record<string, number>;

export type TeacherLevelSelectionItem = {
  key: string;
  value: TeacherLevelMap;
};

export type BillItemSummary = {
  subjectName?: string;
  teachingMethodName?: string;
  numberOfClasses?: number;
};

export type BillListItem = {
  id: string;
  studentId?: string;
  studentName: string;
  studentGradeName?: string;
  subjectCount?: number;
  billItems?: BillItemSummary[];
  totalNumberOfClasses?: number;
  paymentTime?: string;
  paymentDeadline?: string;
  status?: string;
  branchNotified?: boolean;
  parentNotified?: boolean;
};

export type BillsListQuery = {
  page: number;
  size: number;
  sortBy: string;
  direction: Direction;
  studentId?: string | null;
  studentName?: string | null;
  status?: string | null;
  isExpired?: boolean | null;
  isExpiredSoon?: boolean | null;
  branchNotified?: boolean | null;
  parentNotified?: boolean | null;
  paymentTimeStart?: string | null;
  paymentTimeEnd?: string | null;
};

export type BillDetailItem = {
  id: string;
  subjectId: string;
  subjectName?: string;
  teachingMethodId: string;
  teachingMethodName?: string;
  numbersOfWeekId: string;
  teacherLevel: TeacherLevelMap;
  numberOfClasses: number;
  tuitionFee: number;
  supplementFee: number;
};

export type BillDetail = {
  id: string;
  studentId: string;
  studentName?: string;
  studentGradeId?: string;
  studentGradeName?: string;
  proxyPayment?: number;
  depositPaid?: number;
  addtionalTakeOff?: number;
  totalFee?: number;
  totalNumberOfClasses?: number;
  paymentTime?: string;
  paymentDeadline?: string;
  status?: string;
  parentNotified?: boolean;
  branchNotified?: boolean;
  comment?: string;
  billItems: BillDetailItem[];
};

export type TuitionFeeRequest = {
  studentId: string;
  teachingMethodId: string;
  numbersOfWeekId: string;
  teacherLevel: TeacherLevelMap;
  numberOfClasses: number;
};

export type TuitionFeeResponse = {
  tuitionFee: number;
  supplementFee: number;
};

export type BillUpsertItem = {
  id?: string;
  subjectId: string;
  teachingMethodId: string;
  numbersOfWeekId: string;
  teacherLevel: TeacherLevelMap;
  numberOfClassesId: number;
  tuitionFee: number;
  supplementFee: number;
};

export type BillUpsert = {
  studentId: string;
  proxyPayment: number;
  depositPaid: number;
  addtionalTakeOff: number;
  status?: string;
  parentNotified?: boolean;
  comment?: string;
  billItems: BillUpsertItem[];
};

@Injectable({ providedIn: 'root' })
export class BillsApiService {
  private readonly http = inject(HttpClient);

  private readonly numbersOfWeekValueUrl = buildApiUrl(ApiEndpoints.numbersOfWeek.value());

  private readonly billsListUrl = buildApiUrl(ApiEndpoints.bills.list());
  private readonly subjectsSelectionsUrl = buildApiUrl(ApiEndpoints.subjects.selections());
  private readonly teachingMethodsSelectionsUrl = buildApiUrl(
    ApiEndpoints.teachingMethods.selections(),
  );
  private readonly numbersOfWeekSelectionsUrl = buildApiUrl(
    ApiEndpoints.numbersOfWeek.selections(),
  );
  private readonly tuitionFeeUrl = buildApiUrl(ApiEndpoints.bills.tuitionFee());
  private readonly tuitionFeeFileUrl = buildApiUrl(ApiEndpoints.bills.tuitionFeeFile());
  private readonly receiptsFileUrl = buildApiUrl(ApiEndpoints.bills.receiptsFile());

  private billByIdUrl(id: string): string {
    return buildApiUrl(ApiEndpoints.bills.get(id));
  }

  private billUpdateUrl(id: string): string {
    return buildApiUrl(ApiEndpoints.bills.update(id));
  }

  private teacherLevelsByNumbersOfWeekUrl(id: string): string {
    return buildApiUrl(ApiEndpoints.teacherLevels.byNumbersOfWeek(id));
  }

  getBillHistoryList(
    studentId: string,
  ): Observable<{ ok: boolean; message: string; data: BillHistorySummary[] }> {
    const url = buildApiUrl(ApiEndpoints.bills.historyListByStudent(studentId));

    return this.http.get<ApiEnvelope<BillHistorySummary[]>>(url).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && Array.isArray(res.data) ? res.data : [],
      })),
      catchError((err: unknown) =>
        of({
          ok: false,
          message: this.extractErrorMessage(err),
          data: [],
        }),
      ),
    );
  }

  getBillHistoryDetail(
    historyId: string,
    version: number,
  ): Observable<{ ok: boolean; message: string; data: BillHistoryDetail | null }> {
    const url = buildApiUrl(ApiEndpoints.bills.historyDetail(historyId, version));

    return this.http.get<ApiEnvelope<BillHistoryDetail>>(url).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err: unknown) =>
        of({
          ok: false,
          message: this.extractErrorMessage(err),
          data: null,
        }),
      ),
    );
  }

  getNumbersOfWeekValueMap(): Observable<{
    ok: boolean;
    message: string;
    data: NumbersOfWeekValueMap;
  }> {
    return this.http.get<ApiEnvelope<NumbersOfWeekValueMap>>(this.numbersOfWeekValueUrl).pipe(
      map((res: ApiEnvelope<NumbersOfWeekValueMap>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : {},
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), data: {} }),
      ),
    );
  }

  listBills(
    query: BillsListQuery,
  ): Observable<{ ok: boolean; message: string; page: Page<BillListItem> | null }> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 0))
      .set('size', String(query.size ?? 10))
      .set('sortBy', query.sortBy ?? 'createdAt')
      .set('direction', query.direction ?? 'ASC');

    if (query.studentId) {
      params = params.set('studentId', query.studentId);
    }

    if (query.studentName) {
      params = params.set('studentName', query.studentName);
    }

    if (query.status) {
      params = params.set('status', query.status);
    }

    if (query.isExpired != null) {
      params = params.set('isExpired', String(query.isExpired));
    }

    if (query.isExpiredSoon != null) {
      params = params.set('isExpiredSoon', String(query.isExpiredSoon));
    }

    if (query.branchNotified != null) {
      params = params.set('branchNotified', String(query.branchNotified));
    }

    if (query.parentNotified != null) {
      params = params.set('parentNotified', String(query.parentNotified));
    }

    if (query.paymentTimeStart) {
      params = params.set('paymentTimeStart', query.paymentTimeStart);
    }

    if (query.paymentTimeEnd) {
      params = params.set('paymentTimeEnd', query.paymentTimeEnd);
    }

    return this.http.get<ApiEnvelope<Page<BillListItem>>>(this.billsListUrl, { params }).pipe(
      map((res: ApiEnvelope<Page<BillListItem>>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        page: res?.status && res.data ? res.data : null,
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), page: null }),
      ),
    );
  }

  getBill(id: string): Observable<{ ok: boolean; message: string; data: BillDetail | null }> {
    return this.http.get<ApiEnvelope<BillDetail>>(this.billByIdUrl(id)).pipe(
      map((res: ApiEnvelope<BillDetail>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), data: null }),
      ),
    );
  }

  createBill(
    body: BillUpsert,
  ): Observable<{ ok: boolean; message: string; data: BillDetail | null }> {
    return this.http
      .post<ApiEnvelope<BillDetail>>(buildApiUrl(ApiEndpoints.bills.create()), body)
      .pipe(
        map((res: ApiEnvelope<BillDetail>) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
          data: res?.status && res.data ? res.data : null,
        })),
        catchError((err: unknown) =>
          of({ ok: false, message: this.extractErrorMessage(err), data: null }),
        ),
      );
  }

  updateBill(
    id: string,
    body: BillUpsert,
  ): Observable<{ ok: boolean; message: string; data: BillDetail | null }> {
    return this.http.put<ApiEnvelope<BillDetail>>(this.billUpdateUrl(id), body).pipe(
      map((res: ApiEnvelope<BillDetail>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), data: null }),
      ),
    );
  }

  deleteBill(id: string): Observable<{ ok: boolean; message: string; data: string | null }> {
    return this.http.delete<ApiEnvelope<string>>(this.billByIdUrl(id)).pipe(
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

  getParentPaymentMessage(
    id: string,
  ): Observable<{ ok: boolean; message: string; data: string | null }> {
    return this.http
      .get<ApiEnvelope<string>>(buildApiUrl(ApiEndpoints.bills.parentMessage(id)))
      .pipe(
        map((res: ApiEnvelope<string>) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
          data: res?.status ? (res.data ?? '') : null,
        })),
        catchError((err: unknown) =>
          of({ ok: false, message: this.extractErrorMessage(err), data: null }),
        ),
      );
  }

  markParentMessageSent(idList: string[]): Observable<{ ok: boolean; message: string }> {
    return this.http
      .post<ApiEnvelope<void>>(buildApiUrl(ApiEndpoints.bills.markParentMessageSent()), { idList })
      .pipe(
        map((res: ApiEnvelope<void>) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
        })),
        catchError((err: unknown) => of({ ok: false, message: this.extractErrorMessage(err) })),
      );
  }

  markDepartmentMessageSent(idList: string[]): Observable<{ ok: boolean; message: string }> {
    return this.http
      .post<ApiEnvelope<void>>(buildApiUrl(ApiEndpoints.bills.markDepartmentMessageSent()), {
        idList,
      })
      .pipe(
        map((res: ApiEnvelope<void>) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
        })),
        catchError((err: unknown) => of({ ok: false, message: this.extractErrorMessage(err) })),
      );
  }

  getDepartmentNotifications(id: string): Observable<DepartmentNotification[]> {
    return this.http
      .get<
        ApiEnvelope<DepartmentNotification[]>
      >(buildApiUrl(`/api/bills/${encodeURIComponent(id)}/message/department`))
      .pipe(map((response) => response.data ?? []));
  }

  getDepartmentInbox(): Observable<DepartmentNotification[]> {
    return this.http
      .get<
        ApiEnvelope<DepartmentNotification[]>
      >(buildApiUrl('/api/bills/message/department/inbox'))
      .pipe(map((response) => response.data ?? []));
  }

  getTeacherLevelSelections(): Observable<{
    ok: boolean;
    message: string;
    data: TeacherLevelSelection[];
  }> {
    const url = buildApiUrl('/api/teacher-levels/selections');

    return this.http.get<ApiEnvelope<TeacherLevelSelection[]>>(url).pipe(
      map((res) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && Array.isArray(res.data) ? res.data : [],
      })),
      catchError((err: unknown) =>
        of({
          ok: false,
          message: this.extractErrorMessage(err),
          data: [],
        }),
      ),
    );
  }

  getSubjectSelections(): Observable<{ ok: boolean; message: string; data: SelectionItem[] }> {
    return this.http.get<ApiEnvelope<SelectionItem[]>>(this.subjectsSelectionsUrl).pipe(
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

  getTeachingMethodSelections(): Observable<{
    ok: boolean;
    message: string;
    data: SelectionItem[];
  }> {
    return this.http.get<ApiEnvelope<SelectionItem[]>>(this.teachingMethodsSelectionsUrl).pipe(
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

  getNumbersOfWeekSelections(): Observable<{
    ok: boolean;
    message: string;
    data: SelectionItem[];
  }> {
    return this.http.get<ApiEnvelope<SelectionItem[]>>(this.numbersOfWeekSelectionsUrl).pipe(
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

  getTeacherLevelSelectionsByNumbersOfWeek(
    numbersOfWeekId: string,
  ): Observable<{ ok: boolean; message: string; data: TeacherLevelSelectionItem[] }> {
    return this.http
      .get<
        ApiEnvelope<TeacherLevelSelectionItem[]>
      >(this.teacherLevelsByNumbersOfWeekUrl(numbersOfWeekId))
      .pipe(
        map((res: ApiEnvelope<TeacherLevelSelectionItem[]>) => ({
          ok: Boolean(res?.status),
          message: this.decorateMessage(res),
          data: res?.status && Array.isArray(res.data) ? res.data : [],
        })),
        catchError((err: unknown) =>
          of({ ok: false, message: this.extractErrorMessage(err), data: [] }),
        ),
      );
  }

  calculateTuitionFee(
    body: TuitionFeeRequest,
  ): Observable<{ ok: boolean; message: string; data: TuitionFeeResponse | null }> {
    return this.http.post<ApiEnvelope<TuitionFeeResponse>>(this.tuitionFeeUrl, body).pipe(
      map((res: ApiEnvelope<TuitionFeeResponse>) => ({
        ok: Boolean(res?.status),
        message: this.decorateMessage(res),
        data: res?.status && res.data ? res.data : null,
      })),
      catchError((err: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(err), data: null }),
      ),
    );
  }

  exportTuitionFeeFile(
    idList: string[],
  ): Observable<{ ok: boolean; message: string; blob: Blob | null; fileName: string }> {
    return this.exportBillFile(this.tuitionFeeFileUrl, idList, '繳費單.xlsm');
  }

  exportReceiptFile(
    idList: string[],
  ): Observable<{ ok: boolean; message: string; blob: Blob | null; fileName: string }> {
    return this.exportBillFile(this.receiptsFileUrl, idList, '收據.xlsx');
  }

  private exportBillFile(
    url: string,
    idList: string[],
    fallbackFileName: string,
  ): Observable<{ ok: boolean; message: string; blob: Blob | null; fileName: string }> {
    return this.http.post(url, { idList }, { observe: 'response', responseType: 'blob' }).pipe(
      map((res) => ({
        ok: true,
        message: '',
        blob: res.body ?? null,
        fileName: this.getFileNameFromDisposition(
          res.headers.get('content-disposition'),
          fallbackFileName,
        ),
      })),
      catchError((err: unknown) =>
        of({
          ok: false,
          message: this.extractErrorMessage(err),
          blob: null,
          fileName: fallbackFileName,
        }),
      ),
    );
  }

  private getFileNameFromDisposition(value: string | null, fallback: string): string {
    if (!value) return fallback;

    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(value)?.[1];
    if (encoded) {
      try {
        return decodeURIComponent(encoded);
      } catch {
        return fallback;
      }
    }

    const quoted = /filename="([^"]+)"/i.exec(value)?.[1];
    if (quoted) return quoted;

    const plain = /filename=([^;]+)/i.exec(value)?.[1]?.trim();
    return plain || fallback;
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
