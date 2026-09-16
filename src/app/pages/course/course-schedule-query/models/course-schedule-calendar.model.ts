export type ExcelCalendarSourceTutor = {
  id?: string;
  tutor_id?: string;
  teacher_id?: string;
  teacher_name?: string;
  name?: string;
  start_time?: string;
  end_time?: string;
};

export type ExcelCalendarSourceDay = {
  date: string;
  week: number;
  tutors: ExcelCalendarSourceTutor[];
  course: Record<string, unknown>;
};

export type ExcelCalendarPeriod = {
  key: string;
  extraRowKey: string;
  labelLines: string[];
  startMinutes: number;
  endMinutes: number;
  rowCount: number;
};

export type ExcelCalendarColumn = {
  key: string;
  fullDate: string;
  label: string;
  indexInDay: number;
};

export type ExcelCalendarCell = {
  sessionId: string;
  studentName: string;
  subjectName: string;
  teacherName: string;
  teachingMethodName: string;
  category: string;
  startTime: string;
  endTime: string;
  comment: string;
  isStart: boolean;
};

export type ExcelCalendarDisplayRow = {
  key: string;
  period: ExcelCalendarPeriod;
  rowIndexInPeriod: number;
  isPeriodStart: boolean;
};

export type ExcelCalendarDayBlock = {
  fullDate: string;
  dateText: string;
  weekdayLabel: string;
  tutorNamesText: string;
  tutorTimesText: string;
  columns: ExcelCalendarColumn[];
  displayRows: ExcelCalendarDisplayRow[];
  matrix: (ExcelCalendarCell | null)[][];
};

export type ExcelCalendarViewModel = {
  dayBlocks: ExcelCalendarDayBlock[];
};
