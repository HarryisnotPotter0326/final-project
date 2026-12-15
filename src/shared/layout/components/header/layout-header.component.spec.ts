// @vitest-environment jsdom

import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';

import { LayoutHeaderComponent } from './layout-header.component';
import { AuthSessionService } from '../../../security/auth-session.service';
import { AuthApiService } from '../../../security/auth-api.service';
import { FrontendAccessService } from '../../../security/frontend-access.service';

/** 角色名稱取自 /api/frontend-route-access 之 context.roleName */
const accessWithRole = (roleName: string | null) => ({ roleName: signal(roleName ?? '') });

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
        { provide: FrontendAccessService, useValue: accessWithRole('系統管理員') },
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
        { provide: FrontendAccessService, useValue: accessWithRole('系統管理員') },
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

  it.each([
    ['分部行政人員', '分部行政人員'],
    ['系統管理員', '系統管理員'],
  ])('使用者選單顯示登入帳號之實際角色（%s），不寫死「管理員」', (roleName, shown) => {
    TestBed.configureTestingModule({
      imports: [LayoutHeaderComponent],
      providers: [
        provideRouter([]),
        { provide: AuthSessionService, useValue: { getUserName: () => '測試者' } },
        { provide: AuthApiService, useValue: {} },
        { provide: FrontendAccessService, useValue: accessWithRole(roleName) },
      ],
    });
    const fixture = TestBed.createComponent(LayoutHeaderComponent);
    fixture.detectChanges();

    const role = fixture.nativeElement.querySelector('.user-trigger__role');
    expect(role?.textContent?.trim()).toBe(shown);
  });

  it('角色尚未載入時不顯示角色文字', () => {
    TestBed.configureTestingModule({
      imports: [LayoutHeaderComponent],
      providers: [
        provideRouter([]),
        { provide: AuthSessionService, useValue: { getUserName: () => '測試者' } },
        { provide: AuthApiService, useValue: {} },
        { provide: FrontendAccessService, useValue: accessWithRole(null) },
      ],
    });
    const fixture = TestBed.createComponent(LayoutHeaderComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.user-trigger__role')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('管理員');
  });
});
