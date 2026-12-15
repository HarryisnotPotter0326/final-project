import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';

import { PaginatorModule } from 'primeng/paginator';
import type { PaginatorState } from 'primeng/paginator';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';

import { DataListComponent } from '../../../../shared/ui/data-list/data-list.component';
import { DataListAction, DataListColumn } from '../../../../shared/ui/data-list/data-list.model';
import { PageTitleComponent } from '../../../../shared/ui/page-title/page-title.component';
import { QueryFilterComponent } from '../../../../shared/ui/query-filter/query-filter.component';
import { QueryFilterField } from '../../../../shared/ui/query-filter/query-filter.model';
import {
  SelectionOptionDto,
  TemplateDto,
  TemplateGenerationWeekDto,
  TemplatesApiService,
} from '../../../apis/templates-api.service';

type TemplateFilterState = {
  name?: string;
};

type TemplateRow = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  comment: string;
};

type SortDirection = 'ASC' | 'DESC';

@Component({
  selector: 'app-course-template-query-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageTitleComponent,
    QueryFilterComponent,
    DataListComponent,
    PaginatorModule,
    ButtonModule,
    DialogModule,
    DatePickerModule,
    SelectModule,
  ],
  templateUrl: './course-template-query-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './course-template-query-page.component.scss',
})
export class CourseTemplateQueryPageComponent {
  private readonly router = inject(Router);
  private readonly templatesApi = inject(TemplatesApiService);

  protected readonly templates = signal<TemplateDto[]>([]);
  protected readonly filters = signal<TemplateFilterState>({});
  protected readonly errorMessage = signal('');
  protected readonly alertMessage = signal('');
  protected readonly isLoading = signal(false);
  protected readonly duplicateDialogVisible = signal(false);
  protected readonly duplicateTemplateOptions = signal<SelectionOptionDto[]>([]);
  protected readonly selectedTemplateId = signal<string | null>(null);
  protected readonly duplicateStartDate = signal<Date | null>(null);
  protected readonly duplicateEndDate = signal<Date | null>(null);
  protected readonly duplicateErrorMessage = signal('');
  protected readonly isDuplicating = signal(false);
  protected readonly generateDialogVisible = signal(false);
  protected readonly generateTemplate = signal<TemplateRow | null>(null);
  protected readonly generationWeeks = signal<TemplateGenerationWeekDto[]>([]);
  protected readonly selectedGenerationWeeks = signal<number[]>([]);
  protected readonly isLoadingGenerationWeeks = signal(false);
  protected readonly generateErrorMessage = signal('');
  protected readonly isGenerating = signal(false);

  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly totalElements = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly sortValue = signal('createdAt:ASC');

  protected readonly sortOptions = [
    { label: '建立時間（舊→新）', value: 'createdAt:ASC' },
    { label: '建立時間（新→舊）', value: 'createdAt:DESC' },
    { label: '模板名稱（A→Z）', value: 'name:ASC' },
    { label: '模板名稱（Z→A）', value: 'name:DESC' },
    { label: '開始日期（舊→新）', value: 'startDate:ASC' },
    { label: '開始日期（新→舊）', value: 'startDate:DESC' },
    { label: '結束日期（舊→新）', value: 'endDate:ASC' },
    { label: '結束日期（新→舊）', value: 'endDate:DESC' },
  ];

  protected readonly filterFields = computed<QueryFilterField[]>(() => [
    {
      key: 'name',
      label: '模板名稱',
      type: 'text',
      placeholder: '請輸入模板名稱',
    },
  ]);

  protected readonly filterValues = computed<Record<string, unknown>>(() => ({
    name: this.filters().name ?? '',
  }));

  protected readonly columns: DataListColumn<TemplateRow>[] = [
    { header: '模板名稱', field: 'name', width: '260px' },
    { header: '開始日期', field: 'startDate', width: '180px' },
    { header: '結束日期', field: 'endDate', width: '180px' },
    { header: '備註', field: 'comment' },
  ];

  protected readonly actions: DataListAction<TemplateRow>[] = [
    {
      label: '修改',
      severity: 'success',
      onClick: (row) => this.onEditTemplate(row),
    },
    {
      label: '查看課表',
      severity: 'info',
      onClick: (row) => this.onOpenSchedule(row),
    },
    {
      label: '建立課程',
      severity: 'warning',
      onClick: (row) => this.onOpenGenerateDialog(row),
    },
  ];

  protected readonly rows = computed<TemplateRow[]>(() => {
    const name = this.filters().name?.trim() ?? '';

    return this.templates()
      .filter((template) => {
        if (!name) return true;
        return template.name.includes(name);
      })
      .map((template) => ({
        id: template.id,
        name: template.name,
        startDate: template.startDate,
        endDate: template.endDate,
        comment: template.comment?.trim() || '-',
      }));
  });

  protected readonly pageInfoText = computed(() => {
    const total = this.totalElements();
    const totalPages = this.totalPages();
    const page = this.pageIndex() + 1;

    if (!total) return '第 0 / 0 頁｜共 0 筆';
    return `第 ${page} / ${totalPages} 頁｜共 ${total} 筆`;
  });

  constructor() {
    this.loadTemplates();
    this.loadTemplateAlert();
  }

  protected onCreateTemplate(): void {
    void this.router.navigateByUrl('/course-templates/new');
  }

  protected onOpenDuplicateDialog(): void {
    this.selectedTemplateId.set(null);
    this.duplicateStartDate.set(null);
    this.duplicateEndDate.set(null);
    this.duplicateErrorMessage.set('');
    this.errorMessage.set('');
    this.duplicateDialogVisible.set(true);
    this.templatesApi.getTemplateSelections().subscribe({
      next: (options) => this.duplicateTemplateOptions.set(options),
      error: (error) => {
        this.duplicateTemplateOptions.set([]);
        this.duplicateErrorMessage.set(error?.error?.message || '模板選項載入失敗，請稍後再試。');
      },
    });
  }

  protected onDuplicateDialogVisibleChange(visible: boolean): void {
    if (this.isDuplicating()) return;
    this.duplicateDialogVisible.set(visible);
    if (!visible) this.selectedTemplateId.set(null);
  }

  protected onDuplicateTemplate(): void {
    const templateId = this.selectedTemplateId();
    const startDate = this.formatApiDate(this.duplicateStartDate());
    const endDate = this.formatApiDate(this.duplicateEndDate());
    if (!templateId || !startDate || !endDate || this.isDuplicating()) return;
    if (startDate === endDate) {
      this.duplicateErrorMessage.set('開始日期與結束日期不可相同。');
      return;
    }

    this.isDuplicating.set(true);
    this.duplicateErrorMessage.set('');
    this.templatesApi.duplicateTemplate(templateId, startDate, endDate).subscribe({
      next: (template) => {
        this.isDuplicating.set(false);
        this.duplicateDialogVisible.set(false);
        void this.router.navigateByUrl(`/course-templates/${template.id}/edit`);
      },
      error: (error) => {
        this.isDuplicating.set(false);
        this.duplicateErrorMessage.set(error?.error?.message || '模板複製失敗，請稍後再試。');
      },
    });
  }

  protected onOpenGenerateDialog(row: TemplateRow): void {
    this.generateTemplate.set(row);
    this.generationWeeks.set([]);
    this.selectedGenerationWeeks.set([]);
    this.generateErrorMessage.set('');
    this.generateDialogVisible.set(true);
    this.isLoadingGenerationWeeks.set(true);
    this.templatesApi.getGenerationPreview(row.id).subscribe({
      next: (weeks) => {
        this.generationWeeks.set(weeks);
        this.selectedGenerationWeeks.set([]);
        this.isLoadingGenerationWeeks.set(false);
      },
      error: (error) => {
        this.generateErrorMessage.set(error?.error?.message || '週次狀態載入失敗，請稍後再試。');
        this.isLoadingGenerationWeeks.set(false);
      },
    });
  }

  protected onGenerateDialogVisibleChange(visible: boolean): void {
    if (this.isGenerating()) return;
    this.generateDialogVisible.set(visible);
    if (!visible) this.generateTemplate.set(null);
  }

  protected toggleGenerationWeek(week: TemplateGenerationWeekDto): void {
    if (week.status === 'COMPLETED' || this.isGenerating()) return;
    this.selectedGenerationWeeks.update((selected) =>
      selected.includes(week.weekNumber)
        ? selected.filter((number) => number !== week.weekNumber)
        : [...selected, week.weekNumber],
    );
  }

  protected isGenerationWeekSelected(weekNumber: number): boolean {
    return this.selectedGenerationWeeks().includes(weekNumber);
  }

  protected generationStatusLabel(week: TemplateGenerationWeekDto): string {
    if (week.status === 'COMPLETED') return '已建立';
    if (week.status === 'PARTIAL') return '部分建立';
    return '未建立';
  }

  protected onGenerateCourses(): void {
    const template = this.generateTemplate();
    const selected = this.generationWeeks().filter((week) =>
      this.selectedGenerationWeeks().includes(week.weekNumber),
    );
    if (!template || !selected.length) return;

    this.isGenerating.set(true);
    this.generateErrorMessage.set('');
    forkJoin(
      selected.map((week) =>
        this.templatesApi.generateCourses(template.id, week.startDate, week.endDate),
      ),
    ).subscribe({
      next: () => {
        this.isGenerating.set(false);
        this.generateDialogVisible.set(false);
        this.generateTemplate.set(null);
      },
      error: (error) => {
        this.isGenerating.set(false);
        this.generateErrorMessage.set(error?.error?.message || '建立課程失敗，請稍後再試。');
      },
    });
  }

  protected forceOverlayBelow(panel: HTMLElement, inputId: string): void {
    const input = document.getElementById(inputId);
    if (!input) return;
    const rect = input.getBoundingClientRect();
    panel.style.top = `${rect.bottom + window.scrollY + 2}px`;
    panel.style.transformOrigin = 'top';
  }

  protected isDuplicateDateRangeValid(): boolean {
    const startDate = this.formatApiDate(this.duplicateStartDate());
    const endDate = this.formatApiDate(this.duplicateEndDate());
    return Boolean(startDate && endDate && startDate < endDate);
  }

  protected onDuplicateStartDateChange(startDate: Date | null): void {
    this.duplicateStartDate.set(startDate);
    if (!startDate) {
      this.duplicateEndDate.set(null);
      return;
    }

    const endDate = this.shiftDay(startDate, 1);
    this.duplicateEndDate.set(endDate);
    this.duplicateErrorMessage.set('');
  }

  private formatApiDate(date: Date | null): string {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private shiftDay(date: Date | null, offset: number): Date | null {
    if (!date) return null;
    const shifted = new Date(date);
    shifted.setDate(shifted.getDate() + offset);
    return shifted;
  }

  protected onSearch(filter: Record<string, unknown>): void {
    this.filters.set({
      name: String(filter['name'] ?? ''),
    });

    this.pageIndex.set(0);
  }

  protected onReset(): void {
    this.filters.set({});
    this.pageIndex.set(0);
    this.loadTemplates();
  }

  protected onSortChange(value: string): void {
    this.sortValue.set(value || 'createdAt:ASC');
    this.pageIndex.set(0);
    this.loadTemplates();
  }

  protected onPageChange(event: PaginatorState): void {
    this.pageIndex.set(event.page ?? 0);
    this.pageSize.set(event.rows ?? this.pageSize());
    this.loadTemplates();
  }

  private onEditTemplate(row: TemplateRow): void {
    void this.router.navigateByUrl(`/course-templates/${row.id}/edit`);
  }

  private onOpenSchedule(row: TemplateRow): void {
    void this.router.navigateByUrl(`/course-templates/${row.id}/schedule`);
  }

  private loadTemplates(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');
    const { sortBy, direction } = this.parseSort(this.sortValue());

    this.templatesApi.getTemplates(this.pageIndex(), this.pageSize(), sortBy, direction).subscribe({
      next: (page) => {
        this.templates.set(page.content ?? []);
        this.totalElements.set(page.totalElements ?? 0);
        this.totalPages.set(page.totalPages ?? 0);
        this.isLoading.set(false);
      },
      error: (error) => {
        this.templates.set([]);
        this.totalElements.set(0);
        this.totalPages.set(0);
        this.isLoading.set(false);
        this.errorMessage.set(error?.error?.message || '課表模板載入失敗，請稍後再試。');
      },
    });
  }

  private parseSort(value: string): { sortBy: string; direction: SortDirection } {
    const [sortByRaw, directionRaw] = (value || 'createdAt:ASC').split(':');

    return {
      sortBy: sortByRaw || 'createdAt',
      direction: directionRaw?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC',
    };
  }

  private loadTemplateAlert(): void {
    this.templatesApi.getTemplateAlert().subscribe({
      next: (data) => {
        this.alertMessage.set(data.message ?? '');
      },
      error: () => {
        this.alertMessage.set('');
      },
    });
  }
}
