import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BillsApiService, DepartmentNotification } from '../../../apis/bills-api.service';

@Component({
  selector: 'app-department-notification-inbox-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="inbox">
      <h1>分部繳費通知</h1>
      <button type="button" (click)="reload()">重新整理</button>
      @if (error()) {
        <p role="alert">{{ error() }}</p>
      }
      @for (notification of notifications(); track notification.id) {
        <article>
          <p>{{ notification.content }}</p>
          <small
            >{{ notification.sentAt }}｜{{ notification.status }}｜操作者
            {{ notification.sentBy }}</small
          >
          <p>
            <a [routerLink]="['/students', notification.studentId, 'bills', notification.billId]"
              >查看繳費單</a
            >
          </p>
        </article>
      } @empty {
        <p>目前沒有分部通知。</p>
      }
    </section>
  `,
  styles: [
    `
      .inbox {
        padding: 24px;
        display: grid;
        gap: 12px;
      }
      article {
        border: 1px solid #ddd;
        border-radius: 12px;
        padding: 16px;
      }
    `,
  ],
})
export class DepartmentNotificationInboxPageComponent {
  private readonly api = inject(BillsApiService);
  protected readonly notifications = signal<DepartmentNotification[]>([]);
  protected readonly error = signal('');

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.api.getDepartmentInbox().subscribe({
      next: (items) => {
        this.notifications.set(items);
        this.error.set('');
      },
      error: () => this.error.set('無法載入分部通知。'),
    });
  }
}
