import { inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { getRuntimeConfig } from './runtime-config';

/**
 * API base URL 由 runtime config 注入（容器啟動時寫入 app-config.json）。
 * 未設定時保持空字串，讓相對路徑（/api）可交給反向代理處理。
 */
export const API_BASE_URL: string = getRuntimeConfig().apiBaseUrl ?? '';

export function buildApiUrl(path: string): string {
  if (!API_BASE_URL) return path;

  const base = API_BASE_URL.endsWith('/') ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

type ApiOptions = {
  headers?: Record<string, string>;
  params?: Record<string, any>;
};

function toHttpParams(params?: Record<string, any>): HttpParams | undefined {
  if (!params) return undefined;

  let p = new HttpParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined) continue;
    if (typeof v === 'string' && v.trim() === '') continue;

    if (Array.isArray(v)) v.forEach((item) => (p = p.append(k, String(item))));
    else p = p.set(k, String(v));
  }
  return p;
}

function toHttpHeaders(headers?: Record<string, string>): HttpHeaders | undefined {
  if (!headers) return undefined;

  let h = new HttpHeaders();
  for (const [k, v] of Object.entries(headers)) h = h.set(k, v);
  return h;
}

export function apiGet<T>(path: string, options: ApiOptions = {}): Observable<T> {
  const http = inject(HttpClient);
  return http.get<T>(buildApiUrl(path), {
    params: toHttpParams(options.params),
    headers: toHttpHeaders(options.headers),
  });
}

export function apiPost<T>(path: string, body: unknown, options: ApiOptions = {}): Observable<T> {
  const http = inject(HttpClient);
  return http.post<T>(buildApiUrl(path), body, {
    params: toHttpParams(options.params),
    headers: toHttpHeaders(options.headers),
  });
}

export function apiPut<T>(path: string, body: unknown, options: ApiOptions = {}): Observable<T> {
  const http = inject(HttpClient);
  return http.put<T>(buildApiUrl(path), body, {
    params: toHttpParams(options.params),
    headers: toHttpHeaders(options.headers),
  });
}

export function apiDelete<T>(path: string, options: ApiOptions = {}): Observable<T> {
  const http = inject(HttpClient);
  return http.delete<T>(buildApiUrl(path), {
    params: toHttpParams(options.params),
    headers: toHttpHeaders(options.headers),
  });
}

export const ApiEndpoints = {
  auth: {
    captcha: () => '/api/auth/captcha',
    login: () => '/api/auth/login',
    refresh: () => '/api/auth/refresh',
    logout: () => '/api/auth/logout',
    passwordChangeCode: () => '/api/auth/password/change/code',
    passwordChange: () => '/api/auth/password/change',
  },

  frontendRouteAccess: {
    resolve: () => '/api/frontend-route-access',
  },

  semesterTransfer: {
    dashboard: () => '/api/semester-transfer',
    settings: () => '/api/semester-transfer/settings',
    trigger: () => '/api/semester-transfer/trigger',
  },

  users: {
    list: () => '/api/users',
    get: (id: string) => `/api/users/${encodeURIComponent(id)}`,
    create: () => '/api/users',
    update: (id: string) => `/api/users/${encodeURIComponent(id)}`,
    remove: (id: string) => `/api/users/${encodeURIComponent(id)}`,
  },

  roles: {
    selections: () => '/api/roles/selections',
  },
  depts: {
    list: () => '/api/depts',
    create: () => '/api/depts',
    get: (id: string) => `/api/depts/${encodeURIComponent(id)}`,
    update: (id: string) => `/api/depts/${encodeURIComponent(id)}`,
    remove: (id: string) => `/api/depts/${encodeURIComponent(id)}`,
    selections: () => '/api/depts/selections',
  },

  students: {
    list: () => '/api/students',
    get: (id: string) => `/api/students/${encodeURIComponent(id)}`,
    create: () => '/api/students',
    update: (id: string) => `/api/students/${encodeURIComponent(id)}`,
    remove: (id: string) => `/api/students/${encodeURIComponent(id)}`,
    selections: () => '/api/students/selections',
  },

  grades: {
    list: () => '/api/grades',
    get: (id: string) => `/api/grades/${encodeURIComponent(id)}`,
    create: () => '/api/grades',
    update: (id: string) => `/api/grades/${encodeURIComponent(id)}`,
    remove: (id: string) => `/api/grades/${encodeURIComponent(id)}`,
    selections: () => '/api/grades/selections',
  },

  schools: {
    list: () => '/api/schools',
    create: () => '/api/schools',
    get: (id: string) => `/api/schools/${encodeURIComponent(id)}`,
    update: (id: string) => `/api/schools/${encodeURIComponent(id)}`,
    remove: (id: string) => `/api/schools/${encodeURIComponent(id)}`,
    selections: () => '/api/schools/selections',
  },

  bills: {
    list: () => '/api/bills',
    get: (id: string) => `/api/bills/${encodeURIComponent(id)}`,
    create: () => '/api/bills',
    update: (id: string) => `/api/bills/${encodeURIComponent(id)}`,
    remove: (id: string) => `/api/bills/${encodeURIComponent(id)}`,
    tuitionFee: () => '/api/bills/fee/tuition',
    tuitionFeeFile: () => '/api/bills/file/tuition-fee',
    receiptsFile: () => '/api/bills/file/reciepts',

    historyListByStudent: (studentId: string) =>
      `/api/bills/students/${encodeURIComponent(studentId)}/history`,

    historyDetail: (historyId: string, version: number | string) =>
      `/api/bills/history/${encodeURIComponent(historyId)}/${encodeURIComponent(String(version))}`,

    stat: () => '/api/bills/stat',
    parentMessage: (id: string) => `/api/bills/${encodeURIComponent(id)}/message/parents`,
    markDepartmentMessageSent: () => '/api/bills/message/department',
    markParentMessageSent: () => '/api/bills/message/parents',
  },

  tuitionFeeVersions: {
    list: () => '/api/tuition-fee-versions',
    get: (id: string) => `/api/tuition-fee-versions/${encodeURIComponent(id)}`,
  },

  statistic: {
    dashboard: () => '/api/statistic',
  },

  subjects: {
    list: () => '/api/subjects',
    get: (id: string) => `/api/subjects/${encodeURIComponent(id)}`,
    create: () => '/api/subjects',
    update: (id: string) => `/api/subjects/${encodeURIComponent(id)}`,
    remove: (id: string) => `/api/subjects/${encodeURIComponent(id)}`,
    selections: () => '/api/subjects/selections',
  },

  teachingMethods: {
    selections: () => '/api/teaching-methods/selections',
  },

  numbersOfWeek: {
    selections: () => '/api/numbers-of-week/selections',
    value: () => '/api/numbers-of-week/value',
  },

  teachers: {
    list: () => '/api/teachers',
    get: (id: string) => `/api/teachers/${encodeURIComponent(id)}`,
    create: () => '/api/teachers',
    update: (id: string) => `/api/teachers/${encodeURIComponent(id)}`,
    remove: (id: string) => `/api/teachers/${encodeURIComponent(id)}`,
    selections: () => '/api/teachers/selections',
  },

  teacherLevels: {
    selections: () => '/api/teacher-levels/selections',
    byNumbersOfWeek: (id: string) =>
      `/api/teacher-levels/number_of_weeks/${encodeURIComponent(id)}`,
  },

  raiseRules: {
    list: () => '/api/raise-rules',
    get: (id: string) => `/api/raise-rules/${encodeURIComponent(id)}`,
    create: () => '/api/raise-rules',
    update: (id: string) => `/api/raise-rules/${encodeURIComponent(id)}`,
    remove: (id: string) => `/api/raise-rules/${encodeURIComponent(id)}`,
  },
} as const;
