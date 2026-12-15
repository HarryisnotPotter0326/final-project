import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import {
  TemplatesApiService,
  TemplateGenerationWeekDto,
} from '../../../apis/templates-api.service';
import { CourseTemplateQueryPageComponent } from './course-template-query-page.component';

describe('課程模板建立課程', () => {
  it('部分建立的週次顯示部分建立且仍可選取', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: {} },
        {
          provide: TemplatesApiService,
          useValue: {
            getTemplates: () => of({ content: [], totalElements: 0, totalPages: 0 }),
            getTemplateAlert: () => of({ message: '' }),
          },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new CourseTemplateQueryPageComponent());
    const week = {
      weekNumber: 1,
      startDate: '2026-09-21',
      endDate: '2026-09-27',
      expectedCourseCount: 3,
      generatedCourseCount: 1,
      status: 'PARTIAL',
    } as TemplateGenerationWeekDto;

    expect(component['generationStatusLabel'](week)).toBe('部分建立');
    component['toggleGenerationWeek'](week);
    expect(component['selectedGenerationWeeks']()).toEqual([1]);

    component['selectedGenerationWeeks'].set([]);
    component['toggleGenerationWeek']({ ...week, status: 'COMPLETED' });
    expect(component['selectedGenerationWeeks']()).toEqual([]);
  });

  it('對話框讓部分建立週次可選並停用完整建立週次', () => {
    TestBed.configureTestingModule({
      imports: [CourseTemplateQueryPageComponent],
      providers: [
        { provide: Router, useValue: {} },
        {
          provide: TemplatesApiService,
          useValue: {
            getTemplates: () => of({ content: [], totalElements: 0, totalPages: 0 }),
            getTemplateAlert: () => of({ message: '' }),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(CourseTemplateQueryPageComponent);
    const component = fixture.componentInstance;
    component['generateDialogVisible'].set(true);
    component['generationWeeks'].set([
      {
        weekNumber: 1,
        startDate: '2026-09-21',
        endDate: '2026-09-27',
        expectedCourseCount: 3,
        generatedCourseCount: 1,
        status: 'PARTIAL',
      },
      {
        weekNumber: 2,
        startDate: '2026-09-28',
        endDate: '2026-10-04',
        expectedCourseCount: 2,
        generatedCourseCount: 2,
        status: 'COMPLETED',
      },
    ]);
    fixture.detectChanges();

    const buttons = Array.from(
      document.body.querySelectorAll<HTMLButtonElement>('.generation-week'),
    );
    expect(buttons[0].disabled).toBe(false);
    expect(buttons[0].textContent).toContain('已建立 1 / 3 堂');
    expect(buttons[1].disabled).toBe(true);
  });
});
