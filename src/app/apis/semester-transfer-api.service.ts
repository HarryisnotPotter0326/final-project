import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';

import { ApiEndpoints, buildApiUrl } from '../../shared/config/api.config';

type ApiEnvelope<T> = {
  status: boolean;
  message: string;
  data?: T;
};

export type SemesterTransferRule = {
  currentGradeId: string;
  currentGradeName: string;
  nextGradeId: string | null;
  nextGradeName: string | null;
  affectedStudentCount: number;
};

export type SemesterTransferHistory = {
  transferYear: number;
  triggerType: 'MANUAL' | 'AUTOMATIC';
  transferredStudentCount: number;
  triggeredAt: string;
};

export type SemesterTransferDashboard = {
  currentYear: number;
  autoTriggerValue: string;
  nextAutoTriggerAt: string | null;
  executedThisYear: boolean;
  affectedStudentCount: number;
  gradeTransferRules: SemesterTransferRule[];
  histories: SemesterTransferHistory[];
};

export type SemesterTransferResult<T> = {
  ok: boolean;
  message: string;
  data: T | null;
};

@Injectable({ providedIn: 'root' })
export class SemesterTransferApiService {
  private readonly http = inject(HttpClient);

  getDashboard(): Observable<SemesterTransferResult<SemesterTransferDashboard>> {
    return this.handle(
      this.http.get<ApiEnvelope<SemesterTransferDashboard>>(
        buildApiUrl(ApiEndpoints.semesterTransfer.dashboard()),
      ),
    );
  }

  updateSettings(
    autoTriggerValue: string,
  ): Observable<SemesterTransferResult<SemesterTransferDashboard>> {
    return this.handle(
      this.http.put<ApiEnvelope<SemesterTransferDashboard>>(
        buildApiUrl(ApiEndpoints.semesterTransfer.settings()),
        { autoTriggerValue },
      ),
    );
  }

  trigger(): Observable<SemesterTransferResult<SemesterTransferHistory>> {
    return this.handle(
      this.http.post<ApiEnvelope<SemesterTransferHistory>>(
        buildApiUrl(ApiEndpoints.semesterTransfer.trigger()),
        {},
      ),
    );
  }

  private handle<T>(request: Observable<ApiEnvelope<T>>): Observable<SemesterTransferResult<T>> {
    return request.pipe(
      map((response) => ({
        ok: Boolean(response?.status),
        message: response?.message || (response?.status ? '操作成功' : '操作失敗'),
        data: response?.status ? (response.data ?? null) : null,
      })),
      catchError((error: unknown) =>
        of({ ok: false, message: this.extractErrorMessage(error), data: null }),
      ),
    );
  }

  private extractErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      return error.error?.message || error.message || '伺服器連線失敗';
    }
    return '伺服器連線失敗';
  }
}
