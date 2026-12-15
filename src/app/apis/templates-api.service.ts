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

export interface SelectionOptionDto {
  key: string;
  value: string;
}

export interface TemplateDto {
  id: string;
  name: string;
  deptId: string;
  startDate: string;
  endDate: string;
  comment: string | null;
}

export interface TemplateMutationRequestDto {
  name: string;
  startDate: string;
  endDate: string;
  comment: string | null;
}

export type TemplateGenerationWeekStatus = 'NOT_GENERATED' | 'PARTIAL' | 'COMPLETED';

export interface TemplateGenerationWeekDto {
  weekNumber: number;
  startDate: string;
  endDate: string;
  expectedCourseCount: number;
  generatedCourseCount: number;
  status: TemplateGenerationWeekStatus;
}

export interface TemplatePageDto {
  content: TemplateDto[];
  empty: boolean;
  first: boolean;
  last: boolean;
  number: number;
  numberOfElements: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface TemplateAlertDto {
  message: string;
}

export interface TemplateScheduleResponseDto {
  courses: TemplateScheduleDayDto[];
}

export interface TemplateScheduleDayDto {
  date: string | null;
  week: number;
  tutors: TemplateScheduleTutorDto[];
  course: Record<string, Record<string, TemplateScheduleItemDto[]>>;
}

export interface TemplateScheduleTutorDto {
  id?: string;
  tutor_id?: string;
  teacher_id?: string;
  teacher_name?: string;
  name?: string;
  start_time?: string;
  end_time?: string;
}

export interface TemplateScheduleItemDto {
  course_id: string;
  student_name: string;
  start_time: string;
  end_time: string;
  teacher_name: string;
  grade_name: string;
  subject_name: string;
}

export interface TemplateTutorDto {
  id: string;
  template: {
    id: string;
    name: string;
  };
  teacher: {
    id: string;
    name: string;
  };
  week: number;
  startTime: string;
  endTime: string;
  comment: string | null;
}

export interface TemplateTutorMutationRequestDto {
  templateId: string;
  teacherId: string;
  week: number;
  startTime: string;
  endTime: string;
  comment: string | null;
}

export interface TemplateCurriculumDto {
  id: string;
  template: {
    id: string;
    name: string;
  };
  subject: {
    id: string;
    name: string;
  };
  teachingMethod: {
    id: string;
    name: string;
  };
  week: number;
  startTime: string;
  endTime: string;
  comment: string | null;
  teacher: {
    id: string;
    name: string;
  };
  students: {
    id: string;
    name: string;
  }[];
}

export interface TemplateCurriculumMutationRequestDto {
  templateId: string;
  subjectId: string;
  teachingMethodId: string;
  week: number;
  startTime: string;
  endTime: string;
  comment: string | null;
  teacherId: string;
  studentIdList: string[];
}

@Injectable({
  providedIn: 'root',
})
export class TemplatesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  getTemplates(
    page = 0,
    size = 10,
    sortBy = 'createdAt',
    direction: 'ASC' | 'DESC' = 'ASC',
  ): Observable<TemplatePageDto> {
    const params = new HttpParams()
      .set('page', page)
      .set('size', size)
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http
      .get<ApiResponse<TemplatePageDto>>(`${this.baseUrl}/template`, { params })
      .pipe(map((response) => response.data));
  }

  getTemplate(id: string): Observable<TemplateDto> {
    return this.http
      .get<ApiResponse<TemplateDto>>(`${this.baseUrl}/template/${id}`)
      .pipe(map((response) => response.data));
  }

  getTemplateSelections(): Observable<SelectionOptionDto[]> {
    return this.http
      .get<ApiResponse<SelectionOptionDto[]>>(`${this.baseUrl}/template/selections`)
      .pipe(map((response) => response.data ?? []));
  }

  createTemplate(payload: TemplateMutationRequestDto): Observable<TemplateDto> {
    return this.http
      .post<ApiResponse<TemplateDto>>(`${this.baseUrl}/template`, payload)
      .pipe(map((response) => response.data));
  }

  duplicateTemplate(
    templateId: string,
    startDate: string,
    endDate: string,
  ): Observable<TemplateDto> {
    return this.http
      .post<ApiResponse<TemplateDto>>(`${this.baseUrl}/template/duplicate`, {
        templateId,
        startDate,
        endDate,
      })
      .pipe(map((response) => response.data));
  }

  generateCourses(templateId: string, startDate: string, endDate: string): Observable<void> {
    return this.http
      .post<ApiResponse<void>>(`${this.baseUrl}/template/${templateId}/generate`, {
        startDate,
        endDate,
      })
      .pipe(map(() => undefined));
  }

  getGenerationPreview(templateId: string): Observable<TemplateGenerationWeekDto[]> {
    return this.http
      .get<
        ApiResponse<TemplateGenerationWeekDto[]>
      >(`${this.baseUrl}/template/${templateId}/generation-preview`)
      .pipe(map((response) => response.data ?? []));
  }

  updateTemplate(id: string, payload: TemplateMutationRequestDto): Observable<TemplateDto> {
    return this.http
      .put<ApiResponse<TemplateDto>>(`${this.baseUrl}/template/${id}`, payload)
      .pipe(map((response) => response.data));
  }

  deleteTemplate(id: string): Observable<void> {
    return this.http
      .delete<ApiResponse<void>>(`${this.baseUrl}/template/${id}`)
      .pipe(map(() => undefined));
  }

  getTemplateAlert(): Observable<TemplateAlertDto> {
    return this.http
      .get<ApiResponse<TemplateAlertDto>>(`${this.baseUrl}/template/alert`)
      .pipe(map((response) => response.data));
  }

  getTemplateSchedule(id: string): Observable<TemplateScheduleResponseDto> {
    return this.http
      .get<ApiResponse<TemplateScheduleResponseDto>>(`${this.baseUrl}/template/${id}/schedule`)
      .pipe(map((response) => response.data));
  }
  getStudentSelections(): Observable<SelectionOptionDto[]> {
    return this.http
      .get<ApiResponse<SelectionOptionDto[]>>(`${this.baseUrl}/students/selections`)
      .pipe(map((response) => response.data ?? []));
  }

  getSubjectSelections(): Observable<SelectionOptionDto[]> {
    return this.http
      .get<ApiResponse<SelectionOptionDto[]>>(`${this.baseUrl}/subjects/selections`)
      .pipe(map((response) => response.data ?? []));
  }

  getTeachingMethodSelections(): Observable<SelectionOptionDto[]> {
    return this.http
      .get<ApiResponse<SelectionOptionDto[]>>(`${this.baseUrl}/teaching-methods/selections`)
      .pipe(map((response) => response.data ?? []));
  }

  getTeacherSelections(): Observable<SelectionOptionDto[]> {
    return this.http
      .get<ApiResponse<SelectionOptionDto[]>>(`${this.baseUrl}/teachers/selections`)
      .pipe(map((response) => response.data ?? []));
  }

  getTeacherCourseSelections(
    date: string,
    startTime: string,
    endTime: string,
  ): Observable<SelectionOptionDto[]> {
    const params = new HttpParams()
      .set('date', date)
      .set('startTime', this.toApiTime(startTime))
      .set('endTime', this.toApiTime(endTime));

    return this.http
      .get<ApiResponse<SelectionOptionDto[]>>(`${this.baseUrl}/teachers/course/selection`, {
        params,
      })
      .pipe(map((response) => response.data ?? []));
  }

  getStudentCourseSelections(
    subjectId: string,
    teachingMethodId: string,
  ): Observable<SelectionOptionDto[]> {
    const params = new HttpParams()
      .set('subjectId', subjectId)
      .set('teachingMethodId', teachingMethodId);

    return this.http
      .get<ApiResponse<SelectionOptionDto[]>>(`${this.baseUrl}/students/course/selection`, {
        params,
      })
      .pipe(map((response) => response.data ?? []));
  }

  getTemplateTutors(): Observable<TemplateTutorDto[]> {
    return this.http
      .get<ApiResponse<TemplateTutorDto[]>>(`${this.baseUrl}/template/tutor`)
      .pipe(map((response) => response.data ?? []));
  }

  getTemplateTutor(id: string): Observable<TemplateTutorDto> {
    return this.http
      .get<ApiResponse<TemplateTutorDto>>(`${this.baseUrl}/template/tutor/${id}`)
      .pipe(map((response) => response.data));
  }

  createTemplateTutor(payload: TemplateTutorMutationRequestDto): Observable<TemplateTutorDto> {
    return this.http
      .post<ApiResponse<TemplateTutorDto>>(`${this.baseUrl}/template/tutor`, payload)
      .pipe(map((response) => response.data));
  }

  updateTemplateTutor(
    id: string,
    payload: TemplateTutorMutationRequestDto,
  ): Observable<TemplateTutorDto> {
    return this.http
      .put<ApiResponse<TemplateTutorDto>>(`${this.baseUrl}/template/tutor/${id}`, payload)
      .pipe(map((response) => response.data));
  }

  deleteTemplateTutor(id: string): Observable<void> {
    return this.http
      .delete<ApiResponse<void>>(`${this.baseUrl}/template/tutor/${id}`)
      .pipe(map(() => undefined));
  }

  getTemplateCurriculums(): Observable<TemplateCurriculumDto[]> {
    return this.http
      .get<ApiResponse<TemplateCurriculumDto[]>>(`${this.baseUrl}/template/curriculum`)
      .pipe(map((response) => response.data ?? []));
  }

  getTemplateCurriculum(id: string): Observable<TemplateCurriculumDto> {
    return this.http
      .get<ApiResponse<TemplateCurriculumDto>>(`${this.baseUrl}/template/curriculum/${id}`)
      .pipe(map((response) => response.data));
  }

  createTemplateCurriculum(
    payload: TemplateCurriculumMutationRequestDto,
  ): Observable<TemplateCurriculumDto> {
    return this.http
      .post<ApiResponse<TemplateCurriculumDto>>(`${this.baseUrl}/template/curriculum`, payload)
      .pipe(map((response) => response.data));
  }

  updateTemplateCurriculum(
    id: string,
    payload: TemplateCurriculumMutationRequestDto,
  ): Observable<TemplateCurriculumDto> {
    return this.http
      .put<ApiResponse<TemplateCurriculumDto>>(`${this.baseUrl}/template/curriculum/${id}`, payload)
      .pipe(map((response) => response.data));
  }

  deleteTemplateCurriculum(id: string): Observable<void> {
    return this.http
      .delete<ApiResponse<void>>(`${this.baseUrl}/template/curriculum/${id}`)
      .pipe(map(() => undefined));
  }

  private toApiTime(value: string): string {
    if (!value) return '';
    return value.length === 5 ? `${value}:00` : value;
  }
}
