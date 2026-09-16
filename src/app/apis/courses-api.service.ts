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

export interface CourseAttendDto {
  id: string;
  role: string;
  date: string;
  personId: string;
  personName: string;
  gradeId: string;
  attendStatus: string;
  attendHours: number;
  registeredHours: number;
  isRegistered: boolean;
}

export interface CourseDto {
  id: string;
  type: string;
  templateId: string | null;
  curriculumId: string | null;
  subjectId: string;
  subjectName: string;
  teachingMethodId: string;
  teachingMethodName: string;
  date: string;
  startTime: string;
  endTime: string;
  comment: string | null;
  teacherId: string;
  teacherName: string;
  studentIdList: string[];
  studentNames: string[];
  attends: CourseAttendDto[];
}

export interface CoursePageDto {
  content: CourseDto[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
  numberOfElements: number;
}

export interface CourseMutationRequestDto {
  type: string;
  templateId: string | null;
  curriculumId: string | null;
  subjectId: string;
  teachingMethodId: string;
  date: string;
  startTime: string;
  endTime: string;
  comment: string | null;
  teacherId: string;
  studentIdList: string[];
}

export interface CourseTutorDto {
  id: string;
  templateId: string | null;
  tutorCurriculumId: string | null;
  teacherId: string;
  teacherName: string;
  date: string;
  startTime: string;
  endTime: string;
  comment: string | null;
}

export interface CourseTutorPageDto {
  content: CourseTutorDto[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
  numberOfElements: number;
}

export interface CourseTutorMutationRequestDto {
  teacherId: string;
  date: string;
  startTime: string;
  endTime: string;
  comment: string | null;
  templateId?: string;
  tutorCurriculumId?: string;
}

export interface CourseScheduleResponseDto {
  courses: CourseScheduleDayDto[];
}

export interface CourseScheduleDayDto {
  date: string;
  week: number;
  tutors: CourseScheduleTutorDto[];
  course: Record<string, CourseSchedulePeriodDto>;
}

export interface CourseScheduleTutorDto {
  id?: string;
  teacher_id?: string;
  teacher_name?: string;
  start_time?: string;
  end_time?: string;
}

export interface CourseSchedulePeriodDto {
  ps1: CourseScheduleItemDto[];
  ps2: CourseScheduleItemDto[];
}

export interface CourseScheduleItemDto {
  course_id: string;
  student_name: string;
  start_time: string;
  end_time: string;
  teacher_name: string;
  grade_name: string;
  subject_name: string;
}

export interface CourseSplitSubCourseDto {
  date: string;
  startTime: string;
  endTime: string;
}

export interface CourseSplitRequestDto {
  subCourses: {
    date: string;
    startTime: string;
    endTime: string;
  }[];
}

export interface CourseAttendanceUpdateDto {
  type: 'Teacher' | 'Student';
  personId: string;
  status: AttendanceStatus;
  hours: number;
}

export interface CourseAttendanceRequestDto {
  courseId: string;
  updates: CourseAttendanceUpdateDto[];
}

export type AttendanceStatus = '出席' | '曠課' | '早退';

@Injectable({
  providedIn: 'root',
})
export class CoursesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  getCourses(page = 0, size = 50): Observable<CoursePageDto> {
    const params = new HttpParams()
      .set('page', page)
      .set('size', size)
      .set('sortBy', 'date')
      .set('direction', 'ASC');

    return this.http
      .get<ApiResponse<CoursePageDto>>(`${this.baseUrl}/course`, { params })
      .pipe(map((response) => response.data));
  }

  getCourse(id: string): Observable<CourseDto> {
    return this.http
      .get<ApiResponse<CourseDto>>(`${this.baseUrl}/course/${id}`)
      .pipe(map((response) => response.data));
  }

  getCourseSchedule(
    startDate: string,
    endDate: string,
    studentId?: string | null,
  ): Observable<CourseScheduleResponseDto> {
    let params = new HttpParams().set('start_date', startDate).set('end_date', endDate);

    if (studentId) {
      params = params.set('student_id', studentId);
    }

    return this.http
      .get<ApiResponse<CourseScheduleResponseDto>>(`${this.baseUrl}/course/schedule`, { params })
      .pipe(map((response) => response.data));
  }

  createCourse(payload: CourseMutationRequestDto): Observable<CourseDto> {
    return this.http
      .post<ApiResponse<CourseDto>>(`${this.baseUrl}/course`, payload)
      .pipe(map((response) => response.data));
  }

  updateCourse(id: string, payload: CourseMutationRequestDto): Observable<CourseDto> {
    return this.http
      .put<ApiResponse<CourseDto>>(`${this.baseUrl}/course/${id}`, payload)
      .pipe(map((response) => response.data));
  }

  deleteCourse(id: string): Observable<string> {
    return this.http
      .delete<ApiResponse<string>>(`${this.baseUrl}/course/${id}`)
      .pipe(map((response) => response.data));
  }

  getCourseTutors(page = 0, size = 1000): Observable<CourseTutorPageDto> {
    const params = new HttpParams()
      .set('page', page)
      .set('size', size)
      .set('sortBy', 'date')
      .set('direction', 'ASC');

    return this.http
      .get<ApiResponse<CourseTutorPageDto>>(`${this.baseUrl}/course/tutor`, { params })
      .pipe(map((response) => response.data));
  }

  getCourseTutor(id: string): Observable<CourseTutorDto> {
    return this.http
      .get<ApiResponse<CourseTutorDto>>(`${this.baseUrl}/course/tutor/${id}`)
      .pipe(map((response) => response.data));
  }

  createCourseTutor(payload: CourseTutorMutationRequestDto): Observable<CourseTutorDto> {
    return this.http
      .post<ApiResponse<CourseTutorDto>>(`${this.baseUrl}/course/tutor`, payload)
      .pipe(map((response) => response.data));
  }

  updateCourseTutor(
    id: string,
    payload: CourseTutorMutationRequestDto,
  ): Observable<CourseTutorDto> {
    return this.http
      .put<ApiResponse<CourseTutorDto>>(`${this.baseUrl}/course/tutor/${id}`, payload)
      .pipe(map((response) => response.data));
  }

  deleteCourseTutor(id: string): Observable<void> {
    return this.http
      .delete<ApiResponse<void>>(`${this.baseUrl}/course/tutor/${id}`)
      .pipe(map(() => undefined));
  }

  getStudentSelections(
    subjectId: string,
    teachingMethodId: string,
  ): Observable<SelectionOptionDto[]> {
    const params = new HttpParams()
      .set('subjectId', subjectId)
      .set('teachingMethodId', teachingMethodId);

    return this.getSelections('/students/course/selection', params);
  }

  getTeacherSelections(
    date: string,
    startTime: string,
    endTime: string,
  ): Observable<SelectionOptionDto[]> {
    const params = new HttpParams()
      .set('date', date)
      .set('startTime', startTime)
      .set('endTime', endTime);

    return this.getSelections('/teachers/course/selection', params);
  }

  getSubjectSelections(): Observable<SelectionOptionDto[]> {
    return this.getSelections('/subjects/selections');
  }

  getTeachingMethodSelections(): Observable<SelectionOptionDto[]> {
    return this.getSelections('/teaching-methods/selections');
  }

  private getSelections(path: string, params?: HttpParams): Observable<SelectionOptionDto[]> {
    return this.http
      .get<ApiResponse<SelectionOptionDto[]>>(`${this.baseUrl}${path}`, { params })
      .pipe(map((response) => response.data));
  }

  splitCourse(id: string, payload: CourseSplitRequestDto): Observable<CourseDto[]> {
    return this.http
      .post<ApiResponse<CourseDto[]>>(`${this.baseUrl}/course/${id}/split`, payload)
      .pipe(map((response) => response.data));
  }

  updateCourseAttendance(payload: CourseAttendanceRequestDto): Observable<CourseAttendDto[]> {
    return this.http
      .put<ApiResponse<CourseAttendDto[]>>(`${this.baseUrl}/course/attendance`, payload)
      .pipe(map((response) => response.data));
  }
}
