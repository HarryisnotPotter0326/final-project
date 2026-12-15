import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';

import { ApiEndpoints, buildApiUrl } from '../../shared/config/api.config';

type ApiEnvelope<T> = {
  code?: number;
  status: boolean;
  message: string;
  data?: T;
  timestamp: number;
};

export type StatisticSummary = {
  monthlyRevenue: number;
  monthlyNewStudentCount: number;
  monthlyPaidBillCount: number;
  monthlyUnpaidBillCount: number;
  /** 堂課等待點名：已結束、尚未有學生登錄時數之課程數（UC-18） */
  pendingAttendanceCount: number;
  /** 繳費單過期尚未繳：未繳費且繳費期限已過之繳費單數（UC-18） */
  overdueUnpaidBillCount: number;
};

export type StatisticMonthlyStudentCount = {
  year: number;
  month: number;
  yearMonth: string;
  label: string;
  count: number;
};

export type StatisticMonthlyRevenue = {
  year: number;
  month: number;
  yearMonth: string;
  label: string;
  revenue: number;
};

export type StatisticDashboard = {
  rangeStart: string;
  rangeEnd: string;
  summary: StatisticSummary;
  monthlyStudentCounts: StatisticMonthlyStudentCount[];
  monthlyRevenues: StatisticMonthlyRevenue[];
};

@Injectable({ providedIn: 'root' })
export class StatisticsApiService {
  private readonly http = inject(HttpClient);
  private readonly statisticUrl = buildApiUrl(ApiEndpoints.statistic.dashboard());

  getDashboard(): Observable<{ ok: boolean; message: string; data: StatisticDashboard | null }> {
    return this.http.get<ApiEnvelope<StatisticDashboard>>(this.statisticUrl).pipe(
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

  private decorateMessage<T>(res: ApiEnvelope<T>): string {
    return res?.message || (res?.status ? '操作成功' : '操作失敗');
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const message = err.error?.message || err.message;
      return message || '伺服器連線失敗';
    }

    return '伺服器連線失敗';
  }
}
