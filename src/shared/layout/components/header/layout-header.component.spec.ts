// @vitest-environment jsdom

import '@angular/compiler';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';

import { LayoutHeaderComponent } from './layout-header.component';
import { AuthSessionService } from '../../../security/auth-session.service';
import { AuthApiService } from '../../../security/auth-api.service';

@Component({ template: '' })
class EmptyPageComponent {}

describe('LayoutHeaderComponent breadcrumbs', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('可從使用者選單找到登出動作', async () => {
    TestBed.configureTestingModule({
      imports: [LayoutHeaderComponent],
      providers: [
        provideRouter([]),
        { provide: AuthSessionService, useValue: { getUserName: () => '測試者' } },
        { provide: AuthApiService, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(LayoutHeaderComponent);
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector('[aria-label="使用者選單"]');
    expect(trigger).not.toBeNull();
    trigger.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.body.querySelector('[role="menu"]')?.textContent).toContain('登出');
  });

  it.each([
    ['/semester-transfer', '學年轉換設定'],
    ['/department-notifications', '分部繳費通知'],
    ['/teachers/123/wage', '單堂時薪試算'],
  ])('%s 顯示正確頁面名稱', async (url, label) => {
    TestBed.configureTestingModule({
      imports: [LayoutHeaderComponent],
      providers: [
        provideRouter([
          { path: 'semester-transfer', component: EmptyPageComponent },
          { path: 'department-notifications', component: EmptyPageComponent },
          { path: 'teachers/:id/wage', component: EmptyPageComponent },
        ]),
        { provide: AuthSessionService, useValue: { getUserName: () => '測試者' } },
        { provide: AuthApiService, useValue: {} },
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    const fixture = TestBed.createComponent(LayoutHeaderComponent);
    fixture.detectChanges();

    const breadcrumb = fixture.nativeElement.querySelector('[aria-label="頁面路徑"]');
    expect(breadcrumb.textContent).toContain(label);
    expect(breadcrumb.textContent).not.toContain('目前頁面');
  });
});
