import { CourseScheduleSession } from '../course-schedule.mock';
import {
  ExcelCalendarCell,
  ExcelCalendarColumn,
  ExcelCalendarDayBlock,
  ExcelCalendarDisplayRow,
  ExcelCalendarPeriod,
  ExcelCalendarSourceDay,
  ExcelCalendarViewModel,
} from '../models/course-schedule-calendar.model';

type CalendarSession = CourseScheduleSession & {
  psColumnIndex?: number;
};

const COLUMN_LABELS = ['PS1', 'PS2', 'PS1', 'PS2'];

const DEFAULT_WEEKDAY_PERIOD_TEXTS = [
  { key: 'weekday-1510-1640', text: '15:10 ~ 16:40', rowCount: 6 },
  { key: 'weekday-1700-1830', text: '17:00 ~ 18:30', rowCount: 10 },
  { key: 'weekday-1830-2000', text: '18:30 ~ 20:00', rowCount: 18 },
  { key: 'weekday-2010-2140', text: '20:10 ~ 21:40', rowCount: 10 },
];

const DEFAULT_WEEKEND_PERIOD_TEXTS = [
  { key: 'weekend-0900-1030', text: '09:00 ~ 10:30', rowCount: 10 },
  { key: 'weekend-1040-1210', text: '10:40 ~ 12:10', rowCount: 14 },
  { key: 'weekend-1330-1500', text: '13:30 ~ 15:00', rowCount: 10 },
  { key: 'weekend-1510-1640', text: '15:10 ~ 16:40', rowCount: 8 },
  { key: 'weekend-1700-1830', text: '17:00 ~ 18:30', rowCount: 8 },
];

export function buildExcelCalendarViewModel(
  sessions: CourseScheduleSession[],
  sourceDays: ExcelCalendarSourceDay[] = [],
  extraRows: Record<string, number> = {},
): ExcelCalendarViewModel {
  const calendarSessions = sessions as CalendarSession[];

  const dates = sourceDays.length
    ? sourceDays.map((day) => parseDate(day.date))
    : buildWeekDates(resolveBaseDate(sessions));

  const dayBlocks = dates.map((date) => {
    const fullDate = formatFullDate(date);
    const sourceDay = sourceDays.find((day) => day.date === fullDate) ?? null;

    return buildDayBlock(date, calendarSessions, sourceDay, extraRows);
  });

  return {
    dayBlocks: normalizeDayBlockHeights(dayBlocks),
  };
}

function buildDayBlock(
  date: Date,
  sessions: CalendarSession[],
  sourceDay: ExcelCalendarSourceDay | null,
  extraRows: Record<string, number>,
): ExcelCalendarDayBlock {
  const fullDate = formatFullDate(date);
  const daySessions = sessions.filter((session) => session.classDate === fullDate);
  const periods = buildPeriods(date, sourceDay, daySessions, extraRows);
  const columns = buildColumns(fullDate);
  const displayRows = buildDisplayRows(periods);
  const matrix = buildMatrix(displayRows, columns, daySessions);

  return {
    fullDate,
    dateText: `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`,
    weekdayLabel: getWeekdayLabel(date),
    tutorNamesText: buildTutorNamesText(sourceDay),
    tutorTimesText: buildTutorTimesText(sourceDay),
    columns,
    displayRows,
    matrix,
  };
}

function buildTutorNamesText(sourceDay: ExcelCalendarSourceDay | null): string {
  const names =
    sourceDay?.tutors
      ?.map((tutor) => tutor.teacher_name?.trim() || tutor.name?.trim())
      .filter((name): name is string => Boolean(name)) ?? [];

  return names.length ? names.join('/') : '';
}

function buildTutorTimesText(sourceDay: ExcelCalendarSourceDay | null): string {
  const times =
    sourceDay?.tutors
      ?.map((tutor) => {
        const start = normalizeTime(tutor.start_time ?? '');
        const end = normalizeTime(tutor.end_time ?? '');

        if (!start || !end) return '';
        return `${start.replace(':', '')}-${end.replace(':', '')}`;
      })
      .filter(Boolean) ?? [];

  return times.length ? times.join('/') : '';
}

function buildPeriods(
  date: Date,
  sourceDay: ExcelCalendarSourceDay | null,
  sessions: CalendarSession[],
  extraRows: Record<string, number>,
): ExcelCalendarPeriod[] {
  if (!sourceDay) {
    return buildDefaultPeriods(date).map((period) => applyExtraRows(period, extraRows));
  }

  const periodTexts = Object.keys(sourceDay.course ?? {}).filter((key) => key !== 'others');

  const normalPeriods = periodTexts.map((text, index) =>
    createPeriod(`api-${sourceDay.date}-${index}`, sourceDay.date, text, resolveRowCount(text)),
  );

  const otherPeriods = sessions
    .filter(
      (session) => !normalPeriods.some((period) => isTimeInsidePeriod(session.startTime, period)),
    )
    .map((session, index) =>
      createPeriod(
        `api-${sourceDay.date}-others-${index}`,
        sourceDay.date,
        `${session.startTime} ~ ${session.endTime}`,
        6,
      ),
    );

  const periods = [...normalPeriods, ...otherPeriods];

  if (periods.length) {
    return periods.map((period) => applyExtraRows(period, extraRows));
  }

  return buildDefaultPeriods(date).map((period) => applyExtraRows(period, extraRows));
}

function buildDefaultPeriods(date: Date): ExcelCalendarPeriod[] {
  const fullDate = formatFullDate(date);
  const source = isWeekend(date) ? DEFAULT_WEEKEND_PERIOD_TEXTS : DEFAULT_WEEKDAY_PERIOD_TEXTS;

  return source.map((item) => createPeriod(item.key, fullDate, item.text, item.rowCount));
}

function applyExtraRows(
  period: ExcelCalendarPeriod,
  extraRows: Record<string, number>,
): ExcelCalendarPeriod {
  return {
    ...period,
    rowCount: period.rowCount + (extraRows[period.extraRowKey] ?? 0),
  };
}

function buildColumns(fullDate: string): ExcelCalendarColumn[] {
  return COLUMN_LABELS.map((label, index) => ({
    key: `${fullDate}__${index}`,
    fullDate,
    label,
    indexInDay: index,
  }));
}

function buildDisplayRows(periods: ExcelCalendarPeriod[]): ExcelCalendarDisplayRow[] {
  return periods.flatMap((period) =>
    Array.from({ length: period.rowCount }).map((_, rowIndexInPeriod) => ({
      key: `${period.key}__${rowIndexInPeriod}`,
      period,
      rowIndexInPeriod,
      isPeriodStart: rowIndexInPeriod === 0,
    })),
  );
}

function buildMatrix(
  displayRows: ExcelCalendarDisplayRow[],
  columns: ExcelCalendarColumn[],
  sessions: CalendarSession[],
): (ExcelCalendarCell | null)[][] {
  const matrix: (ExcelCalendarCell | null)[][] = displayRows.map(() => columns.map(() => null));

  const sortedSessions = [...sessions].sort((a, b) => {
    const dateCompare = a.classDate.localeCompare(b.classDate);
    if (dateCompare !== 0) return dateCompare;

    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });

  for (const session of sortedSessions) {
    placeSession(matrix, displayRows, columns, session);
  }

  return matrix;
}

function placeSession(
  matrix: (ExcelCalendarCell | null)[][],
  displayRows: ExcelCalendarDisplayRow[],
  columns: ExcelCalendarColumn[],
  session: CalendarSession,
): void {
  const period = findPeriod(displayRows, session.startTime);
  if (!period) return;

  const periodStartRowIndex = displayRows.findIndex(
    (row) => row.period.key === period.key && row.rowIndexInPeriod === 0,
  );
  if (periodStartRowIndex < 0) return;

  const preferredRowIndex = findTargetRowIndex(
    displayRows,
    periodStartRowIndex,
    period,
    session.startTime,
  );
  if (preferredRowIndex < 0) return;

  const psIndex = session.psColumnIndex === 1 ? 1 : 0;
  const candidateColumnIndexes = columns
    .map((column, index) => ({ column, index }))
    .filter((item) => item.column.label === (psIndex === 0 ? 'PS1' : 'PS2'))
    .map((item) => item.index);

  const target = findAvailablePositionInSamePsColumns(
    matrix,
    displayRows,
    preferredRowIndex,
    period,
    candidateColumnIndexes,
  );

  if (!target) return;

  matrix[target.rowIndex][target.columnIndex] = {
    sessionId: session.id,
    studentName: session.studentName,
    subjectName: session.subjectName,
    teacherName: session.teacherName,
    teachingMethodName: session.teachingMethodName,
    category: session.category,
    startTime: session.startTime,
    endTime: session.endTime,
    comment: session.comment?.trim() || '',
    isStart: true,
  };
}

function findTargetRowIndex(
  displayRows: ExcelCalendarDisplayRow[],
  periodStartRowIndex: number,
  period: ExcelCalendarPeriod,
  startTime: string,
): number {
  const startMinutes = timeToMinutes(startTime);
  const totalMinutes = Math.max(period.endMinutes - period.startMinutes, 1);
  const offsetMinutes = Math.max(startMinutes - period.startMinutes, 0);
  const estimatedOffset = Math.floor((offsetMinutes / totalMinutes) * period.rowCount);
  const safeOffset = Math.min(Math.max(estimatedOffset, 0), period.rowCount - 1);
  const rowIndex = periodStartRowIndex + safeOffset;

  return displayRows[rowIndex] ? rowIndex : -1;
}

function findAvailablePositionInSamePsColumns(
  matrix: (ExcelCalendarCell | null)[][],
  displayRows: ExcelCalendarDisplayRow[],
  preferredRowIndex: number,
  period: ExcelCalendarPeriod,
  candidateColumnIndexes: number[],
): { rowIndex: number; columnIndex: number } | null {
  const periodRows = displayRows
    .map((row, index) => ({ row, index }))
    .filter((item) => item.row.period.key === period.key);

  const startPosition = periodRows.findIndex((item) => item.index === preferredRowIndex);

  const orderedRows =
    startPosition >= 0
      ? [...periodRows.slice(startPosition), ...periodRows.slice(0, startPosition)]
      : periodRows;

  for (const item of orderedRows) {
    for (const columnIndex of candidateColumnIndexes) {
      if (!matrix[item.index]?.[columnIndex]) {
        return {
          rowIndex: item.index,
          columnIndex,
        };
      }
    }
  }

  return null;
}

function findPeriod(
  displayRows: ExcelCalendarDisplayRow[],
  startTime: string,
): ExcelCalendarPeriod | null {
  const minutes = timeToMinutes(startTime);
  const periods = displayRows.filter((row) => row.isPeriodStart).map((row) => row.period);

  return (
    periods.find((period) => minutes >= period.startMinutes && minutes < period.endMinutes) ?? null
  );
}

function createPeriod(
  key: string,
  fullDate: string,
  text: string,
  rowCount: number,
): ExcelCalendarPeriod {
  const [startTime, endTime] = parsePeriodText(text);

  return {
    key,
    extraRowKey: `${fullDate}__${startTime}-${endTime}`,
    labelLines: [startTime, '~', endTime],
    startMinutes: timeToMinutes(startTime),
    endMinutes: timeToMinutes(endTime),
    rowCount,
  };
}

function parsePeriodText(text: string): [string, string] {
  const [start = '', end = ''] = text.split('~').map((item) => item.trim());
  return [normalizeTime(start), normalizeTime(end)];
}

function resolveRowCount(text: string): number {
  const [startTime, endTime] = parsePeriodText(text);
  const minutes = timeToMinutes(endTime) - timeToMinutes(startTime);

  return Math.max(Math.ceil(minutes / 15), 4);
}

function isTimeInsidePeriod(time: string, period: ExcelCalendarPeriod): boolean {
  const minutes = timeToMinutes(time);
  return minutes >= period.startMinutes && minutes < period.endMinutes;
}

function resolveBaseDate(sessions: CourseScheduleSession[]): Date {
  if (!sessions.length) return new Date();

  const sorted = [...sessions].sort((a, b) => a.classDate.localeCompare(b.classDate));
  const date = new Date(`${sorted[0].classDate}T00:00:00`);

  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function buildWeekDates(baseDate: Date): Date[] {
  const start = getWeekStart(baseDate);

  return Array.from({ length: 7 }).map((_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function getWeekStart(baseDate: Date): Date {
  const date = new Date(baseDate);
  date.setHours(0, 0, 0, 0);

  const day = date.getDay();
  const mondayOffset = day === 0 ? 6 : day - 1;

  date.setDate(date.getDate() - mondayOffset);
  return date;
}

function isWeekend(date: Date): boolean {
  return date.getDay() === 0 || date.getDay() === 6;
}

function getWeekdayLabel(date: Date): string {
  const labels = ['日', '一', '二', '三', '四', '五', '六'];
  return labels[date.getDay()] ?? '';
}

function formatFullDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function parseDate(value: string): Date {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function normalizeTime(value: string): string {
  if (!value) return '';
  return value.slice(0, 5);
}

function timeToMinutes(time: string): number {
  const [hour, minute] = time.split(':').map(Number);
  return (hour || 0) * 60 + (minute || 0);
}

function normalizeDayBlockHeights(dayBlocks: ExcelCalendarDayBlock[]): ExcelCalendarDayBlock[] {
  const maxRowCount = Math.max(...dayBlocks.map((day) => day.displayRows.length), 0);

  return dayBlocks.map((day) => {
    const missingRowCount = maxRowCount - day.displayRows.length;
    if (missingRowCount <= 0) return day;

    const fillerPeriod: ExcelCalendarPeriod = {
      key: `${day.fullDate}__filler`,
      extraRowKey: `${day.fullDate}__filler`,
      labelLines: [''],
      startMinutes: 0,
      endMinutes: 0,
      rowCount: missingRowCount,
    };

    const fillerRows: ExcelCalendarDisplayRow[] = Array.from({ length: missingRowCount }).map(
      (_, index) => ({
        key: `${fillerPeriod.key}__${index}`,
        period: fillerPeriod,
        rowIndexInPeriod: index,
        isPeriodStart: index === 0,
      }),
    );

    const fillerMatrixRows: (ExcelCalendarCell | null)[][] = fillerRows.map(() =>
      day.columns.map(() => null),
    );

    return {
      ...day,
      displayRows: [...day.displayRows, ...fillerRows],
      matrix: [...day.matrix, ...fillerMatrixRows],
    };
  });
}
