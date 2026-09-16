export type AttendanceStatus = '出席' | '曠課' | '早退';

export type ScheduleDialogMode =
  | null
  | 'course-view'
  | 'course-create'
  | 'course-edit'
  | 'course-attendance'
  | 'course-split'
  | 'teacher-view'
  | 'teacher-edit';

export type ScheduleDraft = {
  id: string;
  category: '正式' | '試聽';
  studentIdList: string[];
  studentName: string;
  teacherId: string;
  teacherName: string;
  subjectId: string;
  subjectName: string;
  teachingMethodId: string;
  teachingMethodName: string;
  classDate: string;
  startTime: string;
  endTime: string;
  comment: string;
};

export type AttendanceRow = {
  id: string;
  type: 'Teacher' | 'Student';
  personId: string;
  personName: string;
  status: AttendanceStatus;
  hours: number;
};

export type SplitCourseRow = {
  id: string;
  classDate: string;
  startTime: string;
  endTime: string;
};

export type TeacherRow = {
  id: string;
  teacherId: string;
  teacherName: string;
  startTime: string;
  endTime: string;
};

export type TeacherDraft = {
  classDate: string;
  comment: string;
  teachers: TeacherRow[];
};
