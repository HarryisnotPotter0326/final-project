export type TemplateScheduleDialogMode =
  | null
  | 'curriculum-view'
  | 'curriculum-create'
  | 'curriculum-edit'
  | 'tutor-view'
  | 'tutor-edit';

export interface TemplateCurriculumDraft {
  id: string;
  templateId: string;

  subjectId: string;
  subjectName: string;

  teachingMethodId: string;
  teachingMethodName: string;

  week: number;
  weekLabel: string;

  startTime: string;
  endTime: string;

  comment: string;

  teacherId: string;
  teacherName: string;

  studentIdList: string[];
  studentName: string;
}

export interface TemplateTutorRow {
  rowId: string;
  tutorId: string;
  teacherId: string;
  teacherName: string;
  startTime: string;
  endTime: string;
  comment: string;
}

export interface TemplateTutorDraft {
  templateId: string;
  week: number;
  weekLabel: string;
  tutors: TemplateTutorRow[];
}
