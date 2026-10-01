import { describe, expect, it } from 'vitest';
import { StudentScheduleCourseDialogComponent } from './student-schedule-course-dialog.component';

describe('student attendance dialog', () => {
  it('keeps saved zero hours when reopened', () => {
    const dialog = new StudentScheduleCourseDialogComponent();
    dialog.draft = {
      id: 'course',
      category: '正式',
      studentIdList: ['student'],
      studentName: '',
      teacherId: 'teacher',
      teacherName: '',
      subjectId: '',
      subjectName: '',
      teachingMethodId: '',
      teachingMethodName: '',
      classDate: '2026-10-01',
      startTime: '10:00',
      endTime: '11:00',
      comment: '',
    };
    dialog.attends = ['Teacher', 'Student'].map((role) => ({
      id: role,
      role,
      date: '2026-10-01',
      personId: role.toLowerCase(),
      personName: '',
      gradeId: '',
      attendStatus: '出席',
      attendHours: 0,
      registeredHours: 0,
      isRegistered: false,
    }));

    dialog['openAttendance']();
    expect(dialog['attendanceRows']().map((row) => row.hours)).toEqual([0, 0]);
    dialog['openAttendance']();
    expect(dialog['attendanceRows']().map((row) => row.hours)).toEqual([0, 0]);
  });
});
