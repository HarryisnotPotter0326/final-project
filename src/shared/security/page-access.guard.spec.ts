import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable, firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { FrontendAccessService } from './frontend-access.service';
import { pageAccessGuard } from './page-access.guard';

/**
 * Q-15、FR-1.3：直接輸入網址時，套用與側欄選單相同之頁面存取規則。
 * 分部角色輸入限總部之 /assistants 應導回首頁，而不是顯示頁面框架與「新增」按鈕；
 * 已設定前端路由規則之角色，選單不開放之頁面亦導回首頁。
 */
describe('pageAccessGuard（FR-1.3、Q-15）', () => {
  const home = {} as UrlTree;

  function run(
    url: string,
    menus: Record<string, boolean>,
    headquarters = false,
    ruleId: string | null = 'rule-1',
  ) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: FrontendAccessService,
          useValue: {
            load: () => of({}),
            access: () => ({ ruleId }),
            canShowMenu: (key: string) => menus[key] !== false,
            isHeadquarters: () => headquarters,
          },
        },
        { provide: Router, useValue: { createUrlTree: vi.fn(() => home) } },
      ],
    });
    const result = TestBed.runInInjectionContext(() =>
      pageAccessGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );
    return result instanceof Observable ? firstValueFrom(result) : Promise.resolve(result);
  }

  it('已設定規則時，選單不開放之頁面（含其新增、修改頁）導回首頁', async () => {
    expect(await run('/students', { students: false })).toBe(home);
    expect(await run('/students/new', { students: false })).toBe(home);
    expect(await run('/courses/abc?x=1', { courses: false }, true)).toBe(home);
  });

  it('選單開放之頁面放行；選單以外之網址不控管', async () => {
    expect(await run('/students', { assistants: false })).toBe(true);
    expect(await run('/students/s-1/bills/b-1', { students: true })).toBe(true);
    expect(await run('/profile', {})).toBe(true);
  });

  it('未設定規則之角色（預設設定只開放首頁選單）：業務頁面放行，由後端檢查資料權限', async () => {
    expect(await run('/students', { students: false }, false, null)).toBe(true);
    expect(await run('/courses', { courses: false }, false, null)).toBe(true);
  });

  it('限總部之頁面（助理、分部、學費工作底稿、加薪規則、學年轉換）：分部角色導回首頁，總部放行', async () => {
    for (const url of [
      '/assistants',
      '/assistants/new',
      '/departments/d-1/edit',
      '/tuition-drafts',
      '/raise-rules',
      '/semester-transfer',
    ]) {
      expect(await run(url, {}, false, null)).toBe(home);
      expect(await run(url, {}, true, null)).toBe(true);
    }
  });
});
