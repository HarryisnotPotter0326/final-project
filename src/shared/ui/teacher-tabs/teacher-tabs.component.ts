import { CommonModule } from '@angular/common';
import { Component, Input, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterModule } from '@angular/router';

type TeacherTabItem = {
  label: string;
  route: string;
  active: boolean;
};

@Component({
  selector: 'app-teacher-tabs',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <nav class="teacher-tabs" aria-label="老師頁籤">
      @for (tab of tabs(); track tab.route) {
        <a class="teacher-tab" [class.active]="tab.active" [routerLink]="tab.route">
          {{ tab.label }}
        </a>
      }
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [
    `
      .teacher-tabs {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }

      .teacher-tab {
        flex: 0 0 auto;
        padding: 8px 12px;
        border-radius: 12px;
        text-decoration: none;
        font-size: 0.85rem;
        font-weight: 700;
        line-height: 1;
        color: var(--color-muted);
        border: 1px solid color-mix(in srgb, var(--color-text) 10%, transparent);
        background: color-mix(in srgb, var(--color-surface) 92%, transparent);
        white-space: nowrap;
        user-select: none;
      }

      .teacher-tab:hover {
        background: color-mix(in srgb, var(--color-surface) 86%, transparent);
      }

      .teacher-tab.active {
        color: var(--color-text);
        border-color: color-mix(in srgb, var(--color-primary) 30%, transparent);
        background: color-mix(in srgb, var(--color-primary) 12%, transparent);
      }
    `,
  ],
})
export class TeacherTabsComponent {
  private readonly router = inject(Router);

  @Input({ required: true }) teacherId!: string;

  protected readonly tabs = computed<TeacherTabItem[]>(() => {
    const id = this.teacherId;
    const currentUrl = this.router.url;

    const items: Omit<TeacherTabItem, 'active'>[] = [
      {
        label: '老師資料',
        route: `/teachers/${id}`,
      },
      {
        label: '授課紀錄',
        route: `/teachers/${id}/teaching-records`,
      },
    ];

    return items.map((item) => ({
      ...item,
      active: currentUrl === item.route || currentUrl.startsWith(`${item.route}/`),
    }));
  });
}
