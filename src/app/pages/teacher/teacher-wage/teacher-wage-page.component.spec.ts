// @vitest-environment jsdom

import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HourlyWagesApiService } from '../../../apis/hourly-wages-api.service';
import { TeacherWagePageComponent } from './teacher-wage-page.component';

describe('TeacherWagePageComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('沿用系統表單頁並保留單堂時薪計算', () => {
    const calculateDetail = vi.fn(() =>
      of({
        baseFee: 600,
        appliedRaises: [{ ruleId: 'r1', description: '正式課', amount: 50 }],
        total: 650,
        note: null,
      }),
    );
    TestBed.configureTestingModule({
      imports: [TeacherWagePageComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'teacher-1' }) } },
        },
        {
          provide: HourlyWagesApiService,
          useValue: {
            teachers: () => of([{ key: 'teacher-1', value: '王老師' }]),
            subjects: () => of([{ key: 'subject-1', value: '國文' }]),
            students: () => of([{ key: 'student-1', value: '小明' }]),
            calculateDetail,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(TeacherWagePageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-form-page-shell')).not.toBeNull();

    (
      fixture.componentInstance as unknown as { studentIds: string[]; calculate: () => void }
    ).studentIds = ['student-1'];
    (fixture.componentInstance as unknown as { calculate: () => void }).calculate();
    fixture.detectChanges();
    expect(calculateDetail).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('650');
  });

  it('未選學生一時不可先選學生二', () => {
    TestBed.configureTestingModule({
      imports: [TeacherWagePageComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'teacher-1' }) } },
        },
        {
          provide: HourlyWagesApiService,
          useValue: {
            teachers: () => of([]),
            subjects: () => of([]),
            students: () => of([]),
            calculateDetail: () => of(null),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(TeacherWagePageComponent);
    fixture.detectChanges();
    const second = fixture.nativeElement.querySelector('[inputid="wage-student-two"]');
    expect(
      second?.hasAttribute('ng-reflect-disabled') || second?.className.includes('p-disabled'),
    ).toBe(true);
  });
});
