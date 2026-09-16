import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export interface ApiResponse<T> {
  status: boolean;
  message: string;
  data: T;
  timestamp: number;
  code?: number;
}

export interface ApiVoidResponse {
  status: boolean;
  message: string;
  timestamp: number;
  code?: number;
}

export interface TuitionFeeVersionDto {
  id: string;
  name: string;
  effectiveDate: string;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TuitionFeeVersionPageDto {
  content: TuitionFeeVersionDto[];
  empty: boolean;
  first: boolean;
  last: boolean;
  number: number;
  numberOfElements: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface TuitionFeeVersionMutationRequestDto {
  name: string;
  effectiveDate: string;
  comment: string | null;
}

export type TuitionFeeCellValue = number | '-';

export type TuitionFeeMethodDataDto = Record<string, TuitionFeeCellValue>;

export interface TuitionFeeGradeContentDto {
  tuition_fee_id: string | null;
  tuition_fee_ids: Record<string, string>;
  version_id: string;
  grade_id: string;
  teaching_method_id: string;
  data: Record<string, TuitionFeeMethodDataDto>;
}

export interface TuitionFeeContentDto {
  ps1: Record<string, TuitionFeeGradeContentDto>;
  ps2: Record<string, TuitionFeeGradeContentDto>;
}

export interface TuitionFeeDto {
  id: string;
  versionId: string;
  versionName: string;
  gradeId: string;
  gradeName: string;
  teachingMethodId: string;
  teachingMethodName: string;
  teacherLevelId: string;
  teacherLevelName: string;
  fee: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TuitionFeeTeacherLevelUpdateDto {
  teacherLevelId: string;
  fee: number;
  comment: string | null;
}

export interface TuitionFeeUpdateRequestDto {
  fee: number;
  comment: string | null;
  teacherLevelFees?: TuitionFeeTeacherLevelUpdateDto[];
}

@Injectable({
  providedIn: 'root',
})
export class TuitionFeesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  getVersions(
    page = 0,
    size = 10,
    sortBy = 'effectiveDate',
    direction: 'ASC' | 'DESC' = 'DESC',
  ): Observable<TuitionFeeVersionPageDto> {
    const params = new HttpParams()
      .set('page', page)
      .set('size', size)
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http
      .get<ApiResponse<TuitionFeeVersionPageDto>>(`${this.baseUrl}/tuition-fee-versions`, {
        params,
      })
      .pipe(map((response) => response.data));
  }

  getVersion(id: string): Observable<TuitionFeeVersionDto> {
    return this.http
      .get<ApiResponse<TuitionFeeVersionDto>>(`${this.baseUrl}/tuition-fee-versions/${id}`)
      .pipe(map((response) => response.data));
  }

  createVersion(payload: TuitionFeeVersionMutationRequestDto): Observable<TuitionFeeVersionDto> {
    return this.http
      .post<ApiResponse<TuitionFeeVersionDto>>(`${this.baseUrl}/tuition-fee-versions`, payload)
      .pipe(map((response) => response.data));
  }

  updateVersion(
    id: string,
    payload: TuitionFeeVersionMutationRequestDto,
  ): Observable<TuitionFeeVersionDto> {
    return this.http
      .put<ApiResponse<TuitionFeeVersionDto>>(`${this.baseUrl}/tuition-fee-versions/${id}`, payload)
      .pipe(map((response) => response.data));
  }

  deleteVersion(id: string): Observable<void> {
    return this.http
      .delete<ApiVoidResponse>(`${this.baseUrl}/tuition-fee-versions/${id}`)
      .pipe(map(() => undefined));
  }

  getContent(versionId: string): Observable<TuitionFeeContentDto> {
    const params = new HttpParams().set('version_id', versionId);

    return this.http
      .get<ApiResponse<TuitionFeeContentDto>>(`${this.baseUrl}/tuition-fees/content`, { params })
      .pipe(map((response) => response.data));
  }

  getTuitionFee(id: string): Observable<TuitionFeeDto> {
    return this.http
      .get<ApiResponse<TuitionFeeDto>>(`${this.baseUrl}/tuition-fees/${id}`)
      .pipe(map((response) => response.data));
  }

  updateTuitionFee(
    id: string,
    payload: TuitionFeeUpdateRequestDto,
  ): Observable<TuitionFeeDto | TuitionFeeDto[]> {
    return this.http
      .put<
        ApiResponse<TuitionFeeDto | TuitionFeeDto[]>
      >(`${this.baseUrl}/tuition-fees/${id}`, payload)
      .pipe(map((response) => response.data));
  }

  deleteTuitionFee(id: string): Observable<void> {
    return this.http
      .delete<ApiVoidResponse>(`${this.baseUrl}/tuition-fees/${id}`)
      .pipe(map(() => undefined));
  }
}
