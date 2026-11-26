import { CommonModule } from '@angular/common';
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-student-tabs',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <nav class="tabs" aria-label="學生頁籤">
      <a
        class="tab"
        routerLink="/students"
        routerLinkActive="active"
        [routerLinkActiveOptions]="{ exact: true }"
      >
        學生列表
      </a>

      <ng-container *ngIf="studentId; else createOnly">
        <a
          class="tab"
          [routerLink]="['/students', studentId]"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: true }"
        >
          查看學生資料
        </a>

        <a class="tab" [routerLink]="['/students', studentId, 'edit']" routerLinkActive="active">
          修改學生資料
        </a>

        <a class="tab" [routerLink]="['/students', studentId, 'bills']" routerLinkActive="active">
          繳費單
        </a>

        <a
          class="tab"
          [routerLink]="['/students', studentId, 'schedules']"
          routerLinkActive="active"
        >
          課表
        </a>
      </ng-container>

      <ng-template #createOnly>
        <a class="tab" routerLink="/students/new" routerLinkActive="active">新增學生</a>
        <span class="tab disabled" aria-disabled="true">繳費單</span>
        <span class="tab disabled" aria-disabled="true">課表</span>
      </ng-template>
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [
    `
      .tabs {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }

      .tab {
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

      .tab:hover {
        background: color-mix(in srgb, var(--color-surface) 86%, transparent);
      }

      .tab.active {
        color: var(--color-text);
        border-color: color-mix(in srgb, var(--color-primary) 30%, transparent);
        background: color-mix(in srgb, var(--color-primary) 12%, transparent);
      }

      .tab.disabled {
        opacity: 0.5;
        cursor: not-allowed;
        pointer-events: none;
      }
    `,
  ],
})
export class StudentTabsComponent {
  @Input() studentId: string | null = null;
}
