// @vitest-environment jsdom

import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { BillsApiService } from '../../../apis/bills-api.service';
import { DepartmentNotificationInboxPageComponent } from './department-notification-inbox-page.component';

describe('DepartmentNotificationInboxPageComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('在共用列表顯示通知內容與查看按鈕', () => {
    TestBed.configureTestingModule({
      imports: [DepartmentNotificationInboxPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: BillsApiService,
          useValue: {
            getDepartmentInbox: () =>
              of([{ id: 'notification-1', content: '測試繳費通知', status: '已投遞' }]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(DepartmentNotificationInboxPageComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-page-title')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('分部繳費通知');
    const row = fixture.nativeElement.querySelector('app-data-list tbody tr');
    expect(row?.textContent).toContain('測試繳費通知');
    expect(row?.querySelector('button')?.textContent).toContain('查看繳費單');
  });

  it('較舊的重新整理回應不會覆蓋較新的通知', () => {
    const first = new Subject<any[]>();
    const second = new Subject<any[]>();
    let calls = 0;
    TestBed.configureTestingModule({
      imports: [DepartmentNotificationInboxPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: BillsApiService,
          useValue: { getDepartmentInbox: () => (++calls === 1 ? first : second) },
        },
      ],
    });
    const fixture = TestBed.createComponent(DepartmentNotificationInboxPageComponent);
    const page = fixture.componentInstance as unknown as {
      reload: () => void;
      notifications: () => Array<{ id: string }>;
    };
    page.reload();
    second.next([{ id: 'new' }]);
    second.complete();
    first.next([{ id: 'old' }]);
    first.complete();

    expect(page.notifications()[0].id).toBe('new');
  });
});
