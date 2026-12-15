import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { buildApiUrl } from '../../shared/config/api.config';

export interface WageDetail {
  baseFee: number;
  appliedRaises: { ruleId: string; description: string; amount: number }[];
  total: number;
  note: string | null;
}

export interface WageSelection {
  key: string;
  value: string;
}

@Injectable({ providedIn: 'root' })
export class HourlyWagesApiService {
  private readonly http = inject(HttpClient);

  teachers() {
    return this.selections('/api/teachers/selections');
  }
  subjects() {
    return this.selections('/api/subjects/selections');
  }
  students() {
    return this.selections('/api/students/selections');
  }

  private selections(path: string) {
    return this.http
      .get<{ data: WageSelection[] }>(buildApiUrl(path))
      .pipe(map((response) => response.data ?? []));
  }

  calculateDetail(request: {
    teacherId: string;
    studentIds: string[];
    formal: string;
    subjectId: string | null;
  }) {
    return this.http
      .post<{ data: WageDetail }>(buildApiUrl('/api/hourly-wages/calculate/detail'), request)
      .pipe(map((response) => response.data));
  }
}
